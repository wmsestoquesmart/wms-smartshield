// @ts-nocheck
// WMS Smart Shield · Edge Function "wms" (gerado de server/core.js + server/wrapper.ts)
// WMS Smart Shield — servidor (Supabase Edge Function)
// Mesma lógica da Fase 1 (Apps Script), agora com Postgres no lugar da planilha.
// O Bling continua sendo o estoque oficial: o WMS só lê produtos/saldos e lança entradas e saídas.
//
// Este arquivo não depende de Deno nem de Node: recebe o banco, o fetch e o relógio por parâmetro.

export const BLING_API = 'https://api.bling.com.br/Api/v3';
export const BLING_OAUTH = 'https://www.bling.com.br/Api/v3/oauth';
export const ME_URL = 'https://melhorenvio.com.br';
export const MOTIVOS = ['Uso interno', 'Perda / quebra', 'Demonstração', 'Brinde avulso', 'Outro'];
export const MOTIVOS_ENTRADA = ['Compra / chegada de fornecedor', 'Devolução de cliente', 'Produção / montagem', 'Outro'];
const SESSAO_H = 6;

export function criarWms({ db, fetch, sleep = ms => new Promise(r => setTimeout(r, ms)), urlFuncao, agora = () => new Date(), uuid = () => crypto.randomUUID(), loteMs = 25000 }) {
  const q = db.q;               // q(sql, params) -> linhas
  const tx = db.tx;             // tx(async q => ...) -> transação
  const travar = (qq, n) => qq('select pg_advisory_xact_lock($1)', [n]);

  // ------------------------------------------------------------- utilidades
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
  const sku = s => String(s || '').replace(/\s+/g, '').toUpperCase();
  const r2 = v => Math.round(v * 100) / 100;
  const hoje = () => agora().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const erro = m => { const e = new Error(m); e.usuario = true; throw e; };

  async function cfgGet(k, qq = q) { const r = await qq('select valor from config where chave=$1', [k]); return r.length ? r[0].valor : null; }
  async function cfgSet(k, v, qq = q) {
    if (v === null || v === undefined) return qq('delete from config where chave=$1', [k]);
    return qq('insert into config(chave,valor) values($1,$2) on conflict (chave) do update set valor=excluded.valor', [k, String(v)]);
  }
  async function sha256(s) {
    const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
    return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  }
  async function hashPin(pin) {
    let salt = await cfgGet('SALT');
    if (!salt) { salt = uuid(); await cfgSet('SALT', salt); }
    return sha256(salt + '|' + pin);
  }
  const validarPin = pin => { if (!/^\d{4,6}$/.test(String(pin || ''))) erro('O PIN precisa ter de 4 a 6 números.'); };

  // ------------------------------------------------------------- usuários e sessão
  // Aparelhos conhecidos (03/12/2026, decisão 0023): o aparelho que entra com o PIN certo ganha um código guardado nele
  // (wms_aparelho). Só aparelho conhecido recebe a lista de nomes para tocar; os outros digitam o nome. O PIN errado trava
  // aquele usuário só naquele aparelho (aparelho desconhecido conta à parte), então quem tenta de fora não tranca a equipe.
  // devolve o aparelho ({ token, usuario_id = quem entrou por último nele }) ou null
  async function aparelhoConhecido(tok) {
    tok = String(tok || ''); if (!/^[a-f0-9]{32,64}$/.test(tok)) return null;
    return (await q('update aparelhos set visto_em=now() where token=$1 returning token, usuario_id', [tok]))[0] || null;
  }
  const APARELHOS_DIA = 10; // códigos novos por pessoa em 24 h (navegador que não guarda nada pediria um a cada abertura)
  async function novoAparelho(usuarioId) {
    const n = (await q("select count(*)::int n from aparelhos where usuario_id=$1 and criado_em > now() - interval '24 hours'", [usuarioId]))[0].n;
    if (n >= APARELHOS_DIA) return '';
    const tok = uuid().replace(/-/g, '') + uuid().replace(/-/g, '');
    await q('insert into aparelhos(token, usuario_id) values($1,$2)', [tok, usuarioId]);
    return tok;
  }
  // Tela antiga (antes de 03/12/2026) não manda o campo aparelho nem sabe digitar o nome: até esta data ainda recebe a lista,
  // para nenhum aparelho ficar preso na tela de entrar enquanto não recarrega a tela nova.
  const TELA_ANTIGA_ATE = '2026-12-31';
  async function estado(d, sessao) {
    d = d || {};
    const us = await q('select id, nome from usuarios where ativo order by nome');
    let conhecido = us.length > 0 && !!(await aparelhoConhecido(d.aparelho)), novo = null;
    // aparelho que já está com alguém logado (antes desta mudança) vira conhecido sem precisar digitar o nome
    if (us.length && !conhecido && sessao) { const u = await usuarioDaSessao(sessao); if (u) { novo = await novoAparelho(u.id); conhecido = true; } }
    if (us.length && !conhecido && d.aparelho === undefined && hoje() <= TELA_ANTIGA_ATE) conhecido = true;
    return { temUsuarios: us.length > 0, usuarios: conhecido ? us : [], listaFechada: us.length > 0 && !conhecido, ...(novo ? { aparelho: novo } : {}), bling: !!(await cfgGet('BLING_REFRESH')) };
  }
  // nome igual (sem diferenciar maiúsculas, acentos e espaços) não pode: o histórico é guardado pelo nome
  async function nomeLivre(qq, nome, id) {
    const n = norm(nome), outro = (await qq('select id, nome from usuarios')).find(x => x.id !== id && norm(x.nome) === n);
    if (outro) erro(`Já existe o usuário "${outro.nome}". Use outro nome, por exemplo com a inicial do sobrenome ("${nome} S.").`);
  }
  // colunas que guardam o nome de quem fez: ao renomear alguém, o histórico dele vai junto para o nome novo
  const RASTRO_NOME = [['movimentos', 'usuario'], ['movimentos', 'resolvido_por'], ['contagens', 'usuario'], ['contagens', 'decidido_por'], ['contagens', 'anterior_por'],
    ['produto_enderecos', 'usuario'], ['separacoes', 'usuario'], ['separacoes', 'conferido_por'], ['separacoes', 'aberto_por'], ['impressoes', 'usuario'],
    ['endereco_historico', 'usuario'], ['recebimentos', 'usuario'], ['recebimentos', 'concluido_por'], ['dispositivos', 'usuario'], ['envios', 'usuario'], ['medidas', 'atualizado_por']];
  async function primeiroAdmin(d) {
    validarPin(d.pin);
    const nome = String(d.nome || '').trim(); if (!nome) erro('Informe o nome.');
    const id = uuid().slice(0, 8), h = await hashPin(d.pin);
    await tx(async qq => {
      await travar(qq, 101);
      const n = await qq('select count(*)::int as n from usuarios');
      if (n[0].n) erro('Já existe usuário cadastrado.');
      await qq('insert into usuarios(id,nome,pin_hash,admin,ativo) values($1,$2,$3,true,true)', [id, nome, h]);
    });
    return login({ id, pin: d.pin, aparelho: d.aparelho });
  }
  // Entrar: pelo id (toque no nome, aparelho conhecido) ou pelo nome digitado (aparelho novo).
  async function login(d) {
    d = d || {};
    let u;
    if (d.id) u = (await q('select * from usuarios where id=$1', [String(d.id)]))[0];
    else {
      const n = norm(d.nome); if (!n) erro('Digite o seu nome.');
      const l = (await q('select * from usuarios where ativo')).filter(x => norm(x.nome) === n);
      if (l.length > 1) erro('Há mais de um usuário com esse nome. Peça a um administrador para diferenciar os nomes em Usuários.');
      if (!l.length) erro('Não achei esse nome. Digite como está no cadastro ou peça a um administrador.');
      u = l[0];
    }
    if (!u || !u.ativo) erro('Usuário não encontrado ou desativado.');
    const apx = await aparelhoConhecido(d.aparelho), ap = apx ? apx.token : '';
    // Conta própria dos erros só no aparelho da própria pessoa (foi ela quem entrou por último nele). Aparelho desconhecido ou
    // de outra pessoa usa a conta '' compartilhada: quem pega códigos novos para tentar o PIN de outro não escapa da escada.
    const conta = apx && apx.usuario_id === u.id ? ap : '';
    const t = (await q('select erros, ceil(extract(epoch from ate - now()) / 60)::int as min from tentativas_pin where usuario_id=$1 and aparelho=$2 and ate > now()', [u.id, conta]))[0];
    if (t && t.erros >= 5) erro(`Muitas tentativas erradas neste aparelho. Aguarde ${t.min >= 90 ? plural(Math.round(t.min / 60), 'hora', 'horas') : plural(t.min, 'minuto', 'minutos')} ou peça a um administrador para destravar em Administração › Usuários.`);
    if ((await hashPin(String(d.pin))) !== u.pin_hash) {
      // erros seguidos (sem acertar no meio), por usuário e aparelho: 5 -> 5 min; 10 -> 1 h; 20 -> 24 h
      await q(`insert into tentativas_pin(usuario_id, aparelho, erros, total, ate) values($1, $2, 1, 1, now() + interval '5 minutes')
               on conflict (usuario_id, aparelho) do update set
                 total = tentativas_pin.total + 1,
                 erros = case when tentativas_pin.total + 1 >= 10 and (tentativas_pin.total + 1) % 5 = 0 then 5 when tentativas_pin.ate > now() then tentativas_pin.erros + 1 else 1 end,
                 ate = now() + case when tentativas_pin.total + 1 >= 20 then interval '24 hours' when tentativas_pin.total + 1 >= 10 then interval '1 hour' else interval '5 minutes' end`, [u.id, conta]);
      erro('PIN incorreto.');
    }
    await q('delete from tentativas_pin where usuario_id=$1', [u.id]); // acertou: some o bloqueio dele em todos os aparelhos
    const token = uuid().replace(/-/g, '') + uuid().replace(/-/g, '');
    await q(`insert into sessoes(token, usuario_id, expira) values($1,$2, now() + interval '${SESSAO_H} hours')`, [token, u.id]);
    await q('delete from sessoes where expira < now()');
    let aparelho = ap;
    if (ap) await q('update aparelhos set usuario_id=$2, visto_em=now() where token=$1', [ap, u.id]); else aparelho = await novoAparelho(u.id); // '' se já ganhou muitos hoje
    return { sessao: token, aparelho, usuario: { id: u.id, nome: u.nome, admin: u.admin, perms: permsDe(u), transp: transpDe(u) } };
  }
  // ---- Permissões (admin pode tudo; para o operador, o admin liga e desliga em Administração › Usuários)
  // telas do menu e ações sensíveis. Sem escolha salva (null), vale o padrão do operador.
  const PERM_TELAS = ['separar', 'receb', 'saida', 'estoque', 'contagem', 'end', 'produtos', 'ritmo', 'indic', 'aprov'];
  const PERM_ACOES = ['direto', 'saldo', 'enderecos', 'criarEnd'];
  // Contagem e Recebimento saíram do padrão em 03/12/2026 (estavam sem uso): o admin liga para quem for usar
  const PERM_PADRAO = ['separar', 'saida', 'estoque', 'end', 'produtos'];
  const transpDe = r => Array.isArray(r.transportadoras) && r.transportadoras.length ? r.transportadoras.map(String) : null;
  const permsDe = r => r.admin ? [...PERM_TELAS, ...PERM_ACOES]
    : (Array.isArray(r.permissoes) ? r.permissoes.filter(k => PERM_TELAS.includes(k) || PERM_ACOES.includes(k)) : PERM_PADRAO.slice());
  const pode = (u, k) => !!u && (u.admin || (u.perms || []).includes(k));
  const exige = (u, k, oque) => { if (!pode(u, k)) erro(`Você não tem permissão para ${oque}. Peça a um administrador.`); };
  async function usuarioDaSessao(token) {
    if (!token) return null;
    const r = await q(`update sessoes s set expira = now() + interval '${SESSAO_H} hours'
                       from usuarios u where s.token=$1 and s.expira > now() and u.id = s.usuario_id and u.ativo
                       returning u.id, u.nome, u.admin, u.permissoes, u.transportadoras`, [token]);
    return r[0] ? { id: r[0].id, nome: r[0].nome, admin: r[0].admin, perms: permsDe(r[0]), transp: transpDe(r[0]) } : null;
  }
  // trava: 'novo' = só nos aparelhos desconhecidos (alguém errou o PIN fora dos aparelhos da empresa); 'aparelho' = num aparelho conhecido
  const listarUsuarios = async () => (await q(`select u.id, u.nome, u.admin, u.ativo, u.permissoes, u.transportadoras,
        (select case when count(*) = 0 then null when bool_or(t.aparelho <> '') then 'aparelho' else 'novo' end from tentativas_pin t where t.usuario_id = u.id and t.erros >= 5 and t.ate > now()) as trava
      from usuarios u order by u.criado_em`)).map(r => ({ id: r.id, nome: r.nome, admin: r.admin, ativo: r.ativo, perms: permsDe(r), padrao: !Array.isArray(r.permissoes), transp: transpDe(r), trava: r.trava || null }));
  async function destravarPin(d) {
    await q('delete from tentativas_pin where usuario_id=$1', [String(d.id || '')]);
    return listarUsuarios();
  }
  // Remover usuário: apaga o cadastro e derruba a sessão. O histórico (saídas, contagens, separações) guarda o nome e continua.
  async function removerUsuario(u, d) {
    await tx(async qq => {
      await travar(qq, 102);
      const x = (await qq('select * from usuarios where id=$1', [String(d.id || '')]))[0]; if (!x) erro('Usuário não encontrado.');
      if (x.id === u.id) erro('Você não pode remover o seu próprio usuário. Peça para outro administrador.');
      const outros = (await qq('select count(*)::int n from usuarios where id<>$1 and admin and ativo', [x.id]))[0].n;
      if (!outros) erro('Precisa existir pelo menos um administrador ativo.');
      await qq('delete from usuarios where id=$1', [x.id]); // as sessões dele saem junto (on delete cascade)
      await qq('delete from tentativas_pin where usuario_id=$1', [x.id]);
      await qq('delete from aparelhos where usuario_id=$1', [x.id]); // o aparelho em que ele entrou por último volta a pedir o nome
      await qq('delete from dispositivos where usuario_id=$1 or (usuario_id is null and usuario=$2)', [x.id, x.nome]); // o celular dele para de receber avisos
    });
    return listarUsuarios();
  }
  async function salvarUsuario(d) {
    await tx(async qq => {
      await travar(qq, 102);
      if (d.id) {
        const u = (await qq('select * from usuarios where id=$1', [d.id]))[0]; if (!u) erro('Usuário não encontrado.');
        const nome = d.nome !== undefined ? String(d.nome).trim() : u.nome;
        if (!nome) erro('Informe o nome.');
        if (nome !== u.nome) {
          await nomeLivre(qq, nome, u.id);
          // o histórico (saídas, contagens, separações, endereços…) acompanha a pessoa no nome novo; se outra pessoa ainda
          // usa o nome antigo (cadastro repetido de antes desta regra), não dá para saber de quem é cada registro: fica como está
          const dono = !(await qq('select id from usuarios where id<>$1 and nome=$2', [u.id, u.nome])).length;
          if (dono) for (const [t, c] of RASTRO_NOME) await qq(`update ${t} set ${c}=$2 where ${c}=$1`, [u.nome, nome]);
        }
        const admin = d.admin !== undefined ? !!d.admin : u.admin;
        const ativo = d.ativo !== undefined ? !!d.ativo : u.ativo;
        let h = u.pin_hash; if (d.pin) { validarPin(d.pin); h = await hashPin(d.pin); }
        const outros = (await qq('select count(*)::int n from usuarios where id<>$1 and admin and ativo', [d.id]))[0].n;
        if (!outros && !(admin && ativo)) erro('Precisa existir pelo menos um administrador ativo.');
        await qq('update usuarios set nome=$2, admin=$3, ativo=$4, pin_hash=$5 where id=$1', [d.id, nome, admin, ativo, h]);
        await qq('delete from tentativas_pin where usuario_id=$1', [d.id]); // salvar o usuário desbloqueia o PIN
        if (d.permissoes !== undefined) { // lista de telas/ações; null volta ao padrão do operador
          const ps = d.permissoes === null ? null : (Array.isArray(d.permissoes) ? d.permissoes : []).map(String).filter(k => PERM_TELAS.includes(k) || PERM_ACOES.includes(k));
          await qq('update usuarios set permissoes=$2::text::jsonb where id=$1', [d.id, ps === null ? null : JSON.stringify([...new Set(ps)])]);
        }
        if (d.transportadoras !== undefined) { // famílias de transportadora que a pessoa vê na separação; null ou [] = todas
          const ts = Array.isArray(d.transportadoras) ? [...new Set(d.transportadoras.map(x => String(x).trim().slice(0, 60)).filter(Boolean))].slice(0, 40) : [];
          await qq('update usuarios set transportadoras=$2::text::jsonb where id=$1', [d.id, ts.length ? JSON.stringify(ts) : null]);
        }
        if (!ativo || d.pin) await qq('delete from sessoes where usuario_id=$1', [d.id]);
        if (!ativo) await qq('delete from dispositivos where usuario_id=$1 or (usuario_id is null and usuario=$2)', [d.id, u.nome]); // desativado: o celular para de receber avisos
      } else {
        const nome = String(d.nome || '').trim(); if (!nome) erro('Informe o nome.');
        validarPin(d.pin);
        await nomeLivre(qq, nome, null);
        await qq('insert into usuarios(id,nome,pin_hash,admin,ativo) values($1,$2,$3,$4,true)', [uuid().slice(0, 8), nome, await hashPin(d.pin), !!d.admin]);
      }
    });
    return listarUsuarios();
  }

  // ------------------------------------------------------------- configuração
  async function cfg() {
    return {
      porDia: Number((await cfgGet('CONTAGEM_DIA')) ?? 8),
      sepDias: Number((await cfgGet('SEP_DIAS')) ?? 3),
      sepDiasAndamento: Number((await cfgGet('SEP_DIAS_ANDAMENTO')) ?? 15),
      atrasoHoras: Number((await cfgGet('ATRASO_HORAS')) ?? 24),
      deposito: (await cfgGet('BLING_DEPOSITO')) || '',
    };
  }
  async function tokenExtensao() {
    let t = await cfgGet('TOKEN_EXTENSAO');
    if (!t) { t = uuid().replace(/-/g, ''); await cfgSet('TOKEN_EXTENSAO', t); }
    return t;
  }
  async function configPublica() {
    return Object.assign(await cfg(), {
      clientId: (await cfgGet('BLING_CLIENT_ID')) || '',
      temSecret: !!(await cfgGet('BLING_CLIENT_SECRET')),
      blingConectado: !!(await cfgGet('BLING_REFRESH')),
      urlApp: urlFuncao,
      produtos: (await q('select count(*)::int n from produtos'))[0].n,
      produtosVisiveis: (await q('select count(*)::int n from produtos where visivel'))[0].n,
      ultimaSync: (await cfgGet('ULTIMA_SYNC')) || '',
      sitConferido: (await cfgGet('SIT_CONFERIDO')) || '',
      planilhaUrl: (await cfgGet('PLANILHA_URL')) || '',
      temPlanilhaToken: !!(await cfgGet('PLANILHA_TOKEN')),
      planilhaMaqUrl: (await cfgGet('PLANILHA_MAQ_URL')) || '',
      temPlanilhaMaqToken: !!(await cfgGet('PLANILHA_MAQ_TOKEN')),
      imprimirDanfe: (await cfgGet('IMPRIMIR_DANFE')) !== '0',
      meClientId: (await cfgGet('ME_CLIENT_ID')) || '', meTemSecret: !!(await cfgGet('ME_CLIENT_SECRET')), meEmail: (await cfgGet('ME_EMAIL')) || '',
      meConectado: !!(await cfgGet('ME_REFRESH')), meTokenPessoal: (await cfgGet('ME_REFRESH')) === 'PESSOAL', meValidade: (await cfgGet('ME_VALIDADE')) || '',
      fcmProjeto: await (async () => { try { return JSON.parse((await cfgGet('FCM_CONTA')) || '{}').project_id || ''; } catch (e) { return ''; } })(),
      celulares: (await q('select count(*)::int n from dispositivos'))[0].n,
      ultimaBuscaPedidos: (await cfgGet('SEP_SYNC')) || '',
      saude: await saudeIntegracoes(),
      coletas: await coletasCfg(), coletasMudou: !!(await cfgGet('COLETA_HORARIOS')), // horários de coleta (Ajustes da Separação)
      coletaAvisoMin: await coletaAvisoMin(), // quantos minutos antes do limite toca o alarme (05/12/2026)
    });
  }
  async function salvarConfig(d) {
    if (d.porDia !== undefined) await cfgSet('CONTAGEM_DIA', Math.min(50, Math.max(1, Number(d.porDia) || 8)));
    if (d.clientId) await cfgSet('BLING_CLIENT_ID', String(d.clientId).trim());
    if (d.clientSecret) await cfgSet('BLING_CLIENT_SECRET', String(d.clientSecret).trim());
    if (d.sitConferido !== undefined) await cfgSet('SIT_CONFERIDO', /^\d*$/.test(String(d.sitConferido)) ? String(d.sitConferido) : '');
    if (d.planilhaUrl !== undefined) await cfgSet('PLANILHA_URL', String(d.planilhaUrl).trim());
    if (d.planilhaToken) await cfgSet('PLANILHA_TOKEN', String(d.planilhaToken).trim());
    if (d.planilhaMaqUrl !== undefined) await cfgSet('PLANILHA_MAQ_URL', String(d.planilhaMaqUrl).trim());
    if (d.planilhaMaqToken) await cfgSet('PLANILHA_MAQ_TOKEN', String(d.planilhaMaqToken).trim());
    if (d.imprimirDanfe !== undefined) await cfgSet('IMPRIMIR_DANFE', d.imprimirDanfe ? '1' : '0');
    // horários de coleta (Ajustes da Separação): null volta ao padrão de 04/12/2026
    if (d.coletas !== undefined) await cfgSet('COLETA_HORARIOS', d.coletas === null ? '' : JSON.stringify(coletasValidas(d.coletas)));
    // minutos antes do limite em que o alarme da coleta toca (Ajustes da Separação, 05/12/2026); null volta ao padrão 30 e 10
    if (d.coletaAvisoMin !== undefined) await cfgSet('COLETA_AVISO_MIN', d.coletaAvisoMin === null ? '' : JSON.stringify(avisoMinValidos(d.coletaAvisoMin)));
    if (d.meClientId !== undefined) await cfgSet('ME_CLIENT_ID', String(d.meClientId).trim());
    if (d.meClientSecret) await cfgSet('ME_CLIENT_SECRET', String(d.meClientSecret).trim());
    // token pessoal (Melhor Envio › Integrações › Permissões de acesso › Gerar novo token): não renova, vale até a data que o painel mostrar
    // validade do token pessoal (o painel do Melhor Envio mostra; 30 dias a 1 ano): o Início avisa 7 dias antes. Vazio = sem data.
    // Conferida ANTES de gravar o token: data errada não deixa o token novo salvo junto com uma mensagem de erro (04/12/2026)
    const meTok = d.meToken ? String(d.meToken).trim().replace(/^Bearer\s+/i, '') : '';
    if (d.meToken && meTok.length < 20) erro('Token do Melhor Envio inválido.');
    const meVal = d.meValidade === undefined ? undefined : String(d.meValidade || '').trim();
    if (meVal) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(meVal) || (() => { try { return diaMais(meVal, 0); } catch (e) { return ''; } })() !== meVal) erro('Data de validade inválida.'); // 30/02 não existe
      if (meVal < hojeBR()) erro('Essa data já passou. Gere um token novo no Melhor Envio e cole aqui.');
      if (meVal > diaMais(hojeBR(), 3 * 366)) erro('Essa data está longe demais. Confira a validade no painel do Melhor Envio.');
      if (!meTok && (await cfgGet('ME_REFRESH')) !== 'PESSOAL') erro('A validade só vale para o token pessoal.');
    }
    if (meTok) { await cfgSet('ME_ACCESS', meTok); await cfgSet('ME_REFRESH', 'PESSOAL'); await cfgSet('ME_EXPIRA', Date.now() + 3650 * 86400000); await integracaoOk('ME');
      if (meVal === undefined) await cfgSet('ME_VALIDADE', ''); } // token novo sem data: não se sabe quando vence (sem aviso, como antes)
    if (meVal !== undefined) await cfgSet('ME_VALIDADE', meVal);
    if (d.meDesconectar) for (const k of ['ME_ACCESS', 'ME_REFRESH', 'ME_EXPIRA', 'ME_FALHA', 'ME_VALIDADE']) await cfgSet(k, '');
    // Firebase: o JSON da conta de serviço (Configurações do projeto › Contas de serviço › Gerar nova chave privada)
    if (d.fcmConta) { let c; try { c = JSON.parse(String(d.fcmConta)); } catch (e) { erro('Cole o conteúdo inteiro do arquivo .json da conta de serviço.'); }
      if (!c || c.type !== 'service_account' || !c.client_email || !c.private_key || !c.project_id) erro('Esse JSON não é de uma conta de serviço do Firebase.');
      await cfgSet('FCM_CONTA', JSON.stringify(c)); await cfgSet('FCM_ACCESS', ''); await cfgSet('FCM_EXPIRA', '0'); }
    if (d.fcmDesligar) for (const k of ['FCM_CONTA', 'FCM_ACCESS', 'FCM_EXPIRA']) await cfgSet(k, '');
    if (d.meEmail !== undefined) { const em = String(d.meEmail).trim(); if (em && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)) erro('E-mail inválido.'); await cfgSet('ME_EMAIL', em); }
    return configPublica();
  }

  // ------------------------------------------------------------- Bling: OAuth e chamadas
  async function urlAutorizacaoBling(d) {
    const id = await cfgGet('BLING_CLIENT_ID');
    if (!id || !(await cfgGet('BLING_CLIENT_SECRET'))) erro('Preencha Client ID e Client Secret primeiro.');
    const state = uuid().replace(/-/g, '');
    const volta = /^(https:\/\/|http:\/\/localhost[:/])[^\s"'<>]*$/.test(String(d && d.volta || '')) ? d.volta : '';
    await q('insert into oauth_states(state, volta) values($1,$2)', [state, volta]);
    await q("delete from oauth_states where criado < now() - interval '1 day'");
    return BLING_OAUTH + '/authorize?response_type=code&client_id=' + encodeURIComponent(id) + '&state=' + state;
  }
  // ------------------------------------------------------------- Melhor Envio: OAuth (aplicativo da conta) e chamadas
  // Token vale 30 dias e o refresh 45: renova sozinho. O Melhor Envio exige User-Agent com nome do app e e-mail de contato.
  const ME_ESCOPOS = 'orders-read shipping-generate shipping-print';
  async function urlAutorizacaoMe(d) {
    const id = await cfgGet('ME_CLIENT_ID');
    if (!id || !(await cfgGet('ME_CLIENT_SECRET'))) erro('Preencha o Client ID e o Secret do Melhor Envio primeiro.');
    if (!(await cfgGet('ME_EMAIL'))) erro('Preencha o e-mail de contato (o Melhor Envio exige).');
    const state = 'me' + uuid().replace(/-/g, '');
    const volta = /^(https:\/\/|http:\/\/localhost[:/])[^\s"'<>]*$/.test(String(d && d.volta || '')) ? d.volta : '';
    await q('insert into oauth_states(state, volta) values($1,$2)', [state, volta]);
    return ME_URL + '/oauth/authorize?' + new URLSearchParams({ client_id: id, redirect_uri: urlFuncao, response_type: 'code', state, scope: ME_ESCOPOS }).toString();
  }
  async function meCallback(code, state) {
    const ok = await q("delete from oauth_states where state=$1 and criado > now() - interval '15 minutes' returning volta", [state]);
    if (!ok.length) return { volta: '', me: 'erro', msg: 'Link expirado. Clique em "Conectar ao Melhor Envio" de novo.' };
    try { await meTokenRequest({ grant_type: 'authorization_code', code, redirect_uri: urlFuncao }); return { volta: ok[0].volta || '', me: 'ok', msg: '' }; }
    catch (e) { return { volta: ok[0].volta || '', me: 'erro', msg: String(e.message || e) }; }
  }
  const meAgente = async qq => `WMS Smart Shield (${(await cfgGet('ME_EMAIL', qq)) || 'sem e-mail'})`;
  async function meTokenRequest(form, qq = q) {
    const r = await fetch(ME_URL + '/oauth/token', { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': await meAgente(qq) },
      body: JSON.stringify({ ...form, client_id: await cfgGet('ME_CLIENT_ID', qq), client_secret: await cfgGet('ME_CLIENT_SECRET', qq) }) });
    const body = await r.json().catch(() => ({}));
    if (r.status >= 300 || !body.access_token) erro('Melhor Envio recusou a autorização: ' + (body.message || body.error_description || body.error || r.status));
    await cfgSet('ME_ACCESS', body.access_token, qq);
    if (body.refresh_token) await cfgSet('ME_REFRESH', body.refresh_token, qq);
    await cfgSet('ME_EXPIRA', Date.now() + (Number(body.expires_in || 2592000) - 3600) * 1000, qq);
    await integracaoOk('ME');
    return body.access_token;
  }
  // ---- Saúde das integrações: guarda a falha de verdade (renovação recusada, 401 depois de renovar, busca automática com erro)
  // em config <QUAL>_FALHA = {desde, em, msg, n}; o Início e Integrações mostram, e o cron avisa os admins no celular uma vez.
  const jsonDe = t => { try { const v = typeof t === 'string' ? JSON.parse(t || '{}') : t; return v && typeof v === 'object' ? v : {}; } catch (e) { return {}; } };
  async function falhaIntegracao(qual, msg) {
    try { const a = jsonDe(await cfgGet(qual + '_FALHA')), ag = agora().toISOString();
      await cfgSet(qual + '_FALHA', JSON.stringify({ desde: a.desde || ag, em: ag, msg: String(msg || '').slice(0, 300), n: (Number(a.n) || 0) + 1 })); } catch (e) { /* não atrapalha o erro original */ }
  }
  async function integracaoOk(qual) { try { if (await cfgGet(qual + '_FALHA')) await cfgSet(qual + '_FALHA', ''); } catch (e) { /* idem */ } }
  async function meToken() {
    const rf = await cfgGet('ME_REFRESH'); if (!rf) erro('Melhor Envio não conectado.');
    const exp = Number((await cfgGet('ME_EXPIRA')) || 0), at = await cfgGet('ME_ACCESS');
    if (rf === 'PESSOAL') return at;
    if (Date.now() < exp && at) return at;
    return tx(async qq => {
      await travar(qq, 202);
      if (Date.now() < Number((await cfgGet('ME_EXPIRA', qq)) || 0)) return cfgGet('ME_ACCESS', qq);
      return meTokenRequest({ grant_type: 'refresh_token', refresh_token: await cfgGet('ME_REFRESH', qq) }, qq);
    }).catch(async e => { if (/recusou/.test(e.message)) await falhaIntegracao('ME', e.message); throw e; });
  }
  async function me(metodo, caminho, corpo, tentativa = 0) {
    const opt = { method: metodo.toUpperCase(), headers: { Authorization: 'Bearer ' + (await meToken()), Accept: 'application/json', 'User-Agent': await meAgente() } };
    if (corpo) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(corpo); }
    const r = await fetch(ME_URL + '/api/v2/me' + caminho, opt), txt = await r.text();
    if (r.status === 401 && (await cfgGet('ME_REFRESH')) === 'PESSOAL') { await falhaIntegracao('ME', 'O token pessoal venceu ou foi revogado.');
      erro('o token do Melhor Envio venceu ou foi revogado. Gere outro no painel e cole em Administração › Integrações.'); }
    if (r.status === 401 && tentativa < 1) { await cfgSet('ME_EXPIRA', 0); return me(metodo, caminho, corpo, 1); }
    if (r.status === 401) await falhaIntegracao('ME', 'O Melhor Envio recusou o acesso mesmo depois de renovar (401).');
    if (r.status === 429 && tentativa < 3) { await sleep(1200 * (tentativa + 1)); return me(metodo, caminho, corpo, tentativa + 1); }
    let body = txt; try { body = txt ? JSON.parse(txt) : {}; } catch (e) { /* texto puro (ex.: link) */ }
    if (r.status >= 300) erro((body && (body.message || body.error)) || ('erro ' + r.status));
    await integracaoOk('ME'); // respondeu: a conexão está boa
    return body;
  }
  // Etiqueta do Melhor Envio deste pedido: busca pelo CPF/CNPJ do destinatário da nota e confere pela chave da NF-e.
  async function etiquetaMe(nf) {
    const doc = String(nf.dest && nf.dest.doc || '').replace(/\D/g, ''); if (!doc) return null;
    let l = await me('get', '/orders/search?q=' + doc); l = Array.isArray(l) ? l : (l && l.data) || [];
    const daNota = l.filter(o => String((o.invoice && o.invoice.key) || '').replace(/\D/g, '') === nf.chave);
    const o = daNota.find(o => o.status === 'released') || daNota.find(o => o.status === 'posted');
    if (!o) {
      if (daNota.some(o => o.status === 'pending')) erro('a etiqueta deste pedido ainda não foi paga no Melhor Envio.');
      return null; // não é envio do Melhor Envio (ou a nota não foi informada lá)
    }
    if (!o.generated_at) { // comprada mas não gerada: gera (é o mesmo que clicar em "Gerar" no painel)
      const g = await me('post', '/shipment/generate', { orders: [o.id] }), x = g && g[o.id];
      if (x && x.status === false) erro('o Melhor Envio não gerou a etiqueta: ' + (x.message || ''));
    }
    return { id: o.id, servico: [o.service && o.service.company && o.service.company.name, o.service && o.service.name].filter(Boolean).join(' '), rastreio: o.tracking || '' };
  }
  // O Supabase não serve página HTML pelas funções: o retorno do Bling volta para a tela do WMS com o resultado na URL
  async function blingCallback(code, state) {
    const ok = await q("delete from oauth_states where state=$1 and criado > now() - interval '15 minutes' returning volta", [state]);
    if (!ok.length) return { volta: '', bling: 'erro', msg: 'Link expirado. Clique em "Conectar ao Bling" de novo.' };
    const volta = ok[0].volta || '';
    try {
      await tokenRequest({ grant_type: 'authorization_code', code });
      await escolherDeposito();
      return { volta, bling: 'ok', msg: '' };
    } catch (e) { return { volta, bling: 'erro', msg: String(e.message || e) }; }
  }
  async function tokenRequest(form, qq = q) {
    const id = await cfgGet('BLING_CLIENT_ID', qq), sec = await cfgGet('BLING_CLIENT_SECRET', qq);
    const r = await fetch(BLING_OAUTH + '/token', {
      method: 'POST',
      headers: { Authorization: 'Basic ' + btoa(id + ':' + sec), 'enable-jwt': '1', Accept: '1.0', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(form).toString(),
    });
    const body = await r.json().catch(() => ({}));
    if (r.status >= 300 || !body.access_token) erro('Bling recusou a autorização: ' + ((body.error && (body.error.description || body.error.message || body.error)) || r.status));
    await cfgSet('BLING_ACCESS', body.access_token, qq);
    if (body.refresh_token) await cfgSet('BLING_REFRESH', body.refresh_token, qq);
    await cfgSet('BLING_EXPIRA', Date.now() + (Number(body.expires_in || 3600) - 120) * 1000, qq);
    await integracaoOk('BLING');
    return body.access_token;
  }
  async function accessToken() {
    if (!(await cfgGet('BLING_REFRESH'))) erro('Bling não conectado. Um administrador precisa clicar em "Conectar ao Bling".');
    const exp = Number((await cfgGet('BLING_EXPIRA')) || 0), at = await cfgGet('BLING_ACCESS');
    if (Date.now() < exp && at) return at;
    // renova com trava: o Bling troca o refresh token a cada uso, duas renovações juntas derrubariam a conexão
    return tx(async qq => {
      await travar(qq, 201);
      const exp2 = Number((await cfgGet('BLING_EXPIRA', qq)) || 0);
      if (Date.now() < exp2) return cfgGet('BLING_ACCESS', qq);
      return tokenRequest({ grant_type: 'refresh_token', refresh_token: await cfgGet('BLING_REFRESH', qq) }, qq);
    }).catch(async e => { if (/recusou/.test(e.message)) await falhaIntegracao('BLING', e.message); throw e; });
  }
  async function bling(metodo, caminho, corpo, tentativa = 0) {
    const opt = { method: metodo.toUpperCase(), headers: { Authorization: 'Bearer ' + (await accessToken()), 'enable-jwt': '1', Accept: 'application/json' } };
    if (corpo) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(corpo); }
    // sem resposta (a conexão caiu antes da volta): o Bling pode ter recebido; quem lança trata como incerto (29/12/2026)
    let r, txt;
    try { r = await fetch(BLING_API + caminho, opt); txt = await r.text(); }
    catch (e) { erro('Bling sem resposta (a conexão caiu; pode ter lançado): ' + String((e && e.message) || e).slice(0, 160)); }
    if (r.status === 401 && tentativa < 1) { await cfgSet('BLING_EXPIRA', 0); return bling(metodo, caminho, corpo, 1); }
    if (r.status === 401) await falhaIntegracao('BLING', 'O Bling recusou o acesso mesmo depois de renovar (401).');
    if (r.status === 429 && tentativa < 3) { await sleep(1200 * (tentativa + 1)); return bling(metodo, caminho, corpo, tentativa + 1); }
    let body = {}; try { body = txt ? JSON.parse(txt) : {}; } catch (e) { /* resposta não-JSON */ }
    if (r.status >= 300) {
      const er = body.error || {};
      const det = (er.fields || []).map(f => f.msg).filter(Boolean).join('; ');
      erro('Bling ' + r.status + ': ' + (er.description || er.message || txt.slice(0, 160)) + (det ? ' (' + det + ')' : ''));
    }
    await sleep(340); // limite do Bling: 3 requisições por segundo
    return body;
  }
  async function escolherDeposito() {
    const ds = (await bling('get', '/depositos?situacao=A')).data || [];
    const d = ds.find(x => x.padrao) || ds[0];
    if (d) await cfgSet('BLING_DEPOSITO', d.id);
  }
  async function deposito() {
    let d = await cfgGet('BLING_DEPOSITO');
    if (!d) { await escolherDeposito(); d = await cfgGet('BLING_DEPOSITO'); }
    if (!d) erro('Nenhum depósito encontrado no Bling.');
    return Number(d);
  }

  // ------------------------------------------------------------- produtos (cópia local)
  // Sincroniza em etapas: "inicio" lista os produtos, "lote" busca o detalhe de um pedaço por vez.
  // A tela repete "lote" até acabar (o servidor tem limite de tempo por chamada).
  async function sincronizar(d) {
    if ((d && d.etapa) !== 'lote') {
      const ids = [];
      for (let pg = 1; pg < 50; pg++) {
        const lst = (await bling('get', '/produtos?pagina=' + pg + '&limite=100')).data || [];
        lst.forEach(p => ids.push(String(p.id)));
        if (lst.length < 100) break;
      }
      await cfgSet('SYNC_TODOS', JSON.stringify(ids));
      await cfgSet('SYNC_FILA', JSON.stringify(ids));
      return { total: ids.length, feitos: 0, restantes: ids.length, fim: !ids.length };
    }
    const inicio = Date.now();
    const todos = JSON.parse((await cfgGet('SYNC_TODOS')) || '[]');
    let fila = JSON.parse((await cfgGet('SYNC_FILA')) || '[]');
    const anotar = !!(await cfgGet('ULTIMA_SYNC')); // na 1ª sincronização tudo é novo: não vira aviso
    let feitosAgora = 0; // cada lote avança pelo menos um produto, mesmo se o banco estiver lento
    while (fila.length && (feitosAgora++ === 0 || Date.now() - inicio < loteMs)) {
      const id = fila[0];
      const det = (await bling('get', '/produtos/' + id)).data;
      if (det) await gravarProduto(det, anotar);
      fila = fila.slice(1);
      await cfgSet('SYNC_FILA', JSON.stringify(fila));
    }
    if (!fila.length) {
      if (todos.length) await q('delete from produtos where not (id = any($1::text[]))', [todos]);
      await cfgSet('ULTIMA_SYNC', agora().toISOString());
    }
    return { total: todos.length, feitos: todos.length - fila.length, restantes: fila.length, fim: !fila.length };
  }
  // grava o cadastro do Bling (produto novo chega DESLIGADO: visivel = false por padrão; sincronizar não muda a escolha).
  // anotar: produto que não existia entra na lista "produtos novos" do Início do admin.
  async function gravarProduto(det, anotar = true) {
    const est = det.estrutura || null;
    const custo = (det.fornecedor && Number(det.fornecedor.precoCusto)) || 0;
    const r = await q(`insert into produtos(id,codigo,nome,gtin,gtin_embalagem,formato,tipo_estoque,componentes,valor,situacao,atualizado_em)
             values($1,$2,$3,$4,$5,$6,$7,$8::text::jsonb,$9,$10,now())
             on conflict (id) do update set codigo=excluded.codigo, nome=coalesce(nullif(produtos.nome_wms, ''), excluded.nome), nome_bling=excluded.nome, gtin=excluded.gtin, gtin_embalagem=excluded.gtin_embalagem,
               formato=excluded.formato, tipo_estoque=excluded.tipo_estoque, componentes=excluded.componentes, valor=excluded.valor,
               situacao=excluded.situacao, atualizado_em=now()
             returning (xmax::text = '0') as novo`,
      [String(det.id), String(det.codigo || '').trim(), String(det.nome || '').trim(), String(det.gtin || '').trim(), String(det.gtinEmbalagem || '').trim(),
       det.formato || 'S', est ? est.tipoEstoque || '' : '',
       JSON.stringify(est && est.componentes ? est.componentes.map(c => ({ id: String(c.produto.id), q: Number(c.quantidade) })) : []),
       custo > 0 ? custo : Number(det.preco || 0), det.situacao || 'A']);
    const novo = !!(r[0] && r[0].novo);
    if (novo && anotar) {
      const ids = listaIds(await cfgGet('PROD_NOVOS')).filter(x => x !== String(det.id)); ids.push(String(det.id));
      await cfgSet('PROD_NOVOS', JSON.stringify(ids.slice(-100)));
    }
    return novo;
  }
  const listaIds = t => { try { const v = JSON.parse(t || '[]'); return Array.isArray(v) ? v.map(String) : []; } catch (e) { return []; } };
  // Produto que o pedido traz e o WMS não conhece (cadastrado no Bling depois da última sincronização): busca só ele na hora,
  // pelo SKU (ou pelo id, no componente de kit "ID 123"). Poucos por vez e cada SKU no máximo a cada 6 h (SKU que não existe no Bling).
  async function buscarDesconhecidos(inicio = Date.now()) {
    const rs = await q(`select distinct trim(x->>'codigo') as codigo from separacoes s,
        jsonb_array_elements(case when jsonb_typeof(s.itens) = 'array' then s.itens else '[]'::jsonb end) x
      where s.status <> 'SEPARADO' and not s.saiu_sem_wms and coalesce(x->>'produtoId', '') = '' and coalesce(trim(x->>'codigo'), '') <> ''`);
    if (!rs.length) return 0;
    const tentados = jsonDe(await cfgGet('PROD_BUSCADOS')), ag = agora().getTime(), quando = c => Date.parse(tentados[c] || '') || 0;
    const fila = rs.map(r => r.codigo).filter(c => ag - quando(c) > 6 * 3600000).slice(0, 5);
    let achou = 0;
    try {
      for (const c of fila) {
        if (Date.now() - inicio > 18000) break;
        tentados[c] = agora().toISOString();
        // erro do Bling num SKU (404 de um id apagado, 400 de um código estranho): esse espera as 6 h e os outros seguem
        try {
          const mid = c.match(/^ID (\d+)$/);
          const ids = mid ? [mid[1]] : ((await bling('get', '/produtos?codigos[]=' + encodeURIComponent(c) + '&limite=100')).data || [])
            .filter(p => sku(p.codigo) === sku(c)).map(p => String(p.id));
          for (const id of ids.slice(0, 3)) {
            const det = (await bling('get', '/produtos/' + id)).data; if (!det) continue;
            await gravarProduto(det); achou++;
            // kit novo: os componentes que o WMS ainda não tem também
            for (const comp of (det.estrutura && det.estrutura.componentes) || []) {
              const cid = String(comp.produto && comp.produto.id || ''); if (!cid || (await q('select 1 from produtos where id=$1', [cid])).length) continue;
              const dc = (await bling('get', '/produtos/' + cid)).data; if (dc) { await gravarProduto(dc); achou++; }
            }
          }
        } catch (e) { /* segue para o próximo */ }
      }
    } finally {
      for (const k of Object.keys(tentados)) if (ag - quando(k) > 2 * 86400000) delete tentados[k];
      await cfgSet('PROD_BUSCADOS', JSON.stringify(tentados));
    }
    return achou;
  }
  // Sincronização completa sozinha: 1×/dia de madrugada (0h às 6h de Brasília), em pedaços. Pula o dia se alguém
  // sincronizou à mão nas últimas 20 h. Reveza com a busca de pedidos (as duas juntas passariam do limite de CPU do plano Free).
  const horaSP = () => Number(agora().toLocaleString('en-US', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false })) % 24;
  async function vezDosProdutos() {
    if (horaSP() >= 6) return false;
    if ((await cfgGet('PROD_AUTO_DIA')) === hoje()) return false;
    const ult = Date.parse((await cfgGet('ULTIMA_SYNC')) || '') || 0;
    if (!(await cfgGet('PROD_AUTO_FASE')) && agora().getTime() - ult < 20 * 3600000) { await cfgSet('PROD_AUTO_DIA', hoje()); return false; }
    const vez = (await cfgGet('PROD_AUTO_VEZ')) !== '1'; await cfgSet('PROD_AUTO_VEZ', vez ? '1' : '0');
    return vez;
  }
  async function produtosPasso() {
    if ((await cfgGet('PROD_AUTO_FASE')) !== 'lote') { // 1º pedaço: só a lista do Bling
      const r = await sincronizar({}); await cfgSet('PROD_AUTO_FASE', 'lote');
      if (r.total) return r;
    }
    const r = await sincronizar({ etapa: 'lote' });
    if (r.fim) { await cfgSet('PROD_AUTO_FASE', ''); await cfgSet('PROD_AUTO_DIA', hoje()); }
    return r;
  }
  async function produtos(where = '', params = []) {
    const rs = await q('select * from produtos ' + where, params);
    return rs.map(p => ({ ...p, componentes: Array.isArray(p.componentes) ? p.componentes : JSON.parse(p.componentes || '[]'), valor: Number(p.valor || 0) }));
  }
  const virtual = p => p.formato === 'E' && p.tipo_estoque === 'V' && p.componentes.length > 0;
  // ---- Produto principal (os anúncios da Shopee viram cópias no Bling: BASIC-FOSCO-V1, KIT-2-ESPG-V3…, sem padrão de nome).
  // Pela estrutura, não pelo nome:
  //  - filme = SKU que começa com FPR (filme para recorte); caixa de película = kit virtual de 1 filme.
  //    Entre caixas do mesmo filme com a mesma quantidade, a principal é a ligada no WMS (senão a mais antiga);
  //    as outras (cópias de anúncio) aparecem como a principal.
  //  - qualquer outro kit virtual (kit de acessórios, cópia de anúncio de acessório) aparece como o que tem dentro: KIT-2-ESPG-V1 = 2× ESP-G.
  const ehFilme = f => !f || !String(f.codigo || '').trim() || /^FPR/i.test(String(f.codigo).trim()); // filme sem SKU (MacBook) ou não sincronizado: continua caixa
  let CANON = null;
  async function canonMapa() {
    const ver = (await q("select count(*)::int as n, coalesce(max(atualizado_em)::text, '') as m from produtos"))[0], chave = ver.n + '|' + ver.m; // refaz quando os produtos mudam
    if (CANON && CANON.chave === chave) return CANON;
    const kits = (await produtos("where formato='E' and tipo_estoque='V'")).filter(virtual);
    const ids = new Set(); kits.forEach(k => k.componentes.forEach(c => ids.add(String(c.id))));
    const comps = new Map((ids.size ? await produtos('where id = any($1::text[])', [[...ids]]) : []).map(p => [p.id, p]));
    const grupos = new Map(), principal = new Map(), porSku = new Map(), ativo = k => k.situacao !== 'I' && k.situacao !== 'E';
    for (const k of kits) {
      if (k.componentes.length !== 1 || !ehFilme(comps.get(String(k.componentes[0].id)))) continue;
      const g = String(k.componentes[0].id) + '|' + Number(k.componentes[0].q || 1); if (!grupos.has(g)) grupos.set(g, []); grupos.get(g).push(k);
    }
    for (const ks of grupos.values()) {
      const ord = [...ks].sort((a, b) => (ativo(b) - ativo(a)) || (b.visivel - a.visivel) || (Number(a.id) - Number(b.id)));
      for (const k of ks) principal.set(k.id, k.visivel && ativo(k) ? k : ord[0]);
    }
    // filme -> a caixa dele (a principal; com duas principais, a ligada no WMS / a mais antiga): o filme aparece sempre como essa caixa
    const caixaDoFilme = new Map();
    const princ = [...new Set(principal.values())].sort((a, b) => (ativo(b) - ativo(a)) || (b.visivel - a.visivel) || (Number(a.id) - Number(b.id)));
    for (const k of princ) { const cid = String(k.componentes[0].id); if (!caixaDoFilme.has(cid)) caixaDoFilme.set(cid, { id: k.id, kit: k.codigo, nome: k.nome, qtd: Number(k.componentes[0].q || 1) }); }
    for (const [cid, c] of caixaDoFilme) { const f = comps.get(cid); if (f && f.codigo && !virtual(f)) porSku.set(sku(f.codigo), { codigo: c.kit, nome: c.nome, mult: 1 / c.qtd }); } // filme avulso vira caixa (30 filmes = 1,2 cx de 25)
    for (const k of kits) {
      if (principal.has(k.id)) { const pp = principal.get(k.id); porSku.set(sku(k.codigo), { codigo: pp.codigo, nome: pp.nome, mult: 1 }); continue; }
      porSku.set(sku(k.codigo), { comps: k.componentes.map(c => { const cp = comps.get(String(c.id)); return { codigo: cp ? cp.codigo : 'ID ' + c.id, nome: cp ? cp.nome : '(componente não sincronizado)', q: Number(c.q || 1) }; }) });
    }
    return (CANON = { chave, principal, porSku, comps, caixaDoFilme });
  }
  // itens vendidos com o produto principal (cópias de anúncio viram a principal; kit de acessórios vira os componentes)
  // m = canonMapa() já lido (listas com muitos pedidos leem o mapa uma vez só)
  async function vendidosCanon(v, m0) {
    const m = m0 || await canonMapa(), out = new Map();
    const soma = (codigo, nome, qtd) => { const k = sku(codigo), a = out.get(k); if (a) a.qtd = Math.round((a.qtd + qtd) * 1000) / 1000; else out.set(k, { codigo, nome, qtd: Math.round(qtd * 1000) / 1000 }); }; // 115 filmes / 25 = 4.6000000000000005 → 4.6
    for (const x of v || []) {
      const e = m.porSku.get(sku(x.codigo)), q0 = Number(x.qtd) || 0;
      if (!e) soma(x.codigo, x.nome, q0);
      else if (e.comps) e.comps.forEach(c => soma(c.codigo, c.nome, q0 * c.q));
      else soma(e.codigo, e.nome, q0 * (e.mult || 1));
    }
    return [...out.values()];
  }
  async function valorDe(p, ps) {
    if (!virtual(p)) return p.valor;
    const ids = p.componentes.map(c => String(c.id));
    const comps = ps || await produtos('where id = any($1::text[])', [ids]);
    return r2(p.componentes.reduce((s, c) => { const x = comps.find(y => y.id === String(c.id)); return s + (x ? x.valor * c.q : 0); }, 0));
  }
  // Filme (FPR…): sempre mostrado como a caixa principal dele (nome e quantidade em caixas); a baixa continua em filmes
  async function packDe(p) {
    if (!p || virtual(p)) return null;
    const c = (await canonMapa()).caixaDoFilme.get(String(p.id));
    return c ? { qtd: c.qtd, kit: c.kit, nome: c.nome, id: c.id } : null;
  }
  async function resumo(p) {
    const pack = await packDe(p);
    return { id: p.id, codigo: p.codigo, nome: pack ? pack.nome : p.nome, nomeFilme: pack ? p.nome : undefined, gtin: p.gtin, valor: await valorDe(p), kit: virtual(p),
      componentes: virtual(p) ? p.componentes.length : 0, itens: virtual(p) ? p.componentes.map(c => ({ id: String(c.id), q: Number(c.q) })) : [], pack, enderecos: (await enderecosDe([p.id]))[p.id] || [] };
  }
  async function buscarProduto(termo, comCaixas) {
    const t = String(termo || '').trim(); if (!t) return [];
    // ligado no WMS, ou componente (filme) de uma caixa ligada: a baixa da caixa cai no filme, então ele precisa ser achado mesmo desligado
    const ativos = `situacao not in ('I','E') and (visivel or id in (select c->>'id' from produtos k, jsonb_array_elements(k.componentes) c
                    where k.visivel and k.formato='E' and k.tipo_estoque='V' and k.situacao not in ('I','E')))`;
    let ps = await produtos(`where ${ativos} and (upper(replace(codigo,' ','')) = $1 or (gtin <> '' and gtin = $2) or (gtin_embalagem <> '' and gtin_embalagem = $2)) limit 5`, [sku(t), t]);
    // Caixa de película: a etiqueta colada na caixa é o código do FILME. Bipar o filme também acha as caixas (kits) feitas dele.
    const filmes = (await produtos(`where (upper(replace(codigo,' ','')) = $1 or (gtin <> '' and gtin = $2) or (gtin_embalagem <> '' and gtin_embalagem = $2)) limit 5`, [sku(t), t])).filter(p => !virtual(p));
    if (comCaixas && filmes.length) { // só em Endereços: na saída/entrada bipar o filme continua sendo o filme
      const ids = new Set(filmes.map(p => p.id));
      const caixas = (await produtos(`where ${ativos} and formato='E' and tipo_estoque='V'`)).filter(k => virtual(k) && k.componentes.length === 1 && ids.has(String(k.componentes[0].id)) && !ps.some(x => x.id === k.id));
      ps = [...caixas.sort((a, b) => a.nome.localeCompare(b.nome)), ...ps];
    }
    if (!ps.length) {
      const todos = await produtos(`where ${ativos}`);
      ps = todos.map(p => [p, pontuar(p, t)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1] || a[0].nome.localeCompare(b[0].nome)).slice(0, 12).map(x => x[0]);
    }
    if (!comCaixas) { // saída, entrada, acerto: a caixa de película é o filme dela (um item só; a baixa é em filmes)
      const cn = await canonMapa(), out = [], vistos = new Set();
      for (const p of ps) {
        let x = p;
        if (cn.principal.has(p.id)) { const f = (await produtos('where id=$1', [String(p.componentes[0].id)]))[0]; if (f && cn.caixaDoFilme.has(f.id)) x = f; }
        if (!vistos.has(x.id)) { vistos.add(x.id); out.push(x); }
      }
      ps = out;
    }
    return Promise.all(ps.map(resumo));
  }
  // Busca por palavras: ignora acento, maiúscula, hífen, barra e pontuação ("uv privacidade" acha "UV - PRIVACIDADE").
  // Cada palavra digitada tem que aparecer no SKU, no nome ou no GTIN (em qualquer ordem). Retorna -1 se não casa.
  const palavras = s => norm(s).replace(/[^A-Z0-9]+/g, ' ').trim();
  function pontuar(p, termo) {
    const ts = palavras(termo).split(' ').filter(Boolean); if (!ts.length) return -1;
    const hay = palavras(p.codigo + ' ' + p.nome + ' ' + (p.gtin || '')), junto = hay.replace(/ /g, ''), ws = hay.split(' ');
    let sc = 0;
    for (const x of ts) { if (ws.some(w => w.startsWith(x))) sc += 2; else if (junto.includes(x)) sc += 1; else return -1; }
    const cod = palavras(p.codigo).replace(/ /g, ''), tj = ts.join('');
    if (cod && cod === tj) sc += 20; else if (cod && cod.startsWith(tj)) sc += 6;
    if (palavras(p.nome).startsWith(ts.join(' '))) sc += 4;
    return sc;
  }
  // Lista leve dos produtos ligados: a tela filtra enquanto a pessoa digita, sem esperar o servidor
  const catalogo = () => q(`select id, codigo, nome, gtin from produtos where visivel and situacao not in ('I','E') order by nome`);

  // Admin escolhe quais produtos do Bling aparecem no WMS (busca da saída e contagem)
  const produtosAdmin = () => q(`select id, codigo, nome, gtin, visivel,
                                   (formato='E' and tipo_estoque='V' and jsonb_array_length(componentes) > 0) as kit
                                 from produtos where situacao not in ('I','E') order by visivel desc, codigo`);
  async function marcarProdutos(d) {
    const ids = (Array.isArray(d.ids) ? d.ids : []).map(String).slice(0, 2000);
    if (!ids.length) erro('Nenhum produto selecionado.');
    const r = await q('update produtos set visivel=$2 where id = any($1::text[]) returning id', [ids, !!d.visivel]);
    CANON = null; // a caixa principal depende de qual está ligada
    return { alterados: r.length, visiveis: (await q('select count(*)::int n from produtos where visivel'))[0].n };
  }

  // ------------------------------------------------------------- endereçamento (Fase 2)
  // Endereço = Rua, Lado (LA esquerda / LB direita), Profundidade, Nível. Forma oficial: R1-LA-P2-3.
  // O WMS guarda só ONDE o produto fica. A quantidade continua sendo a do Bling.
  // Prateleira dividida: posição A (1ª no caminho, mais perto da P1), B, C… logo depois do nível: R3-LA-P2-2A.
  // Padrão: 2 posições (A e B); o admin pode dar até 8 (A a H) a um endereço (enderecos.posicoes).
  // No banco (produto_enderecos.metade): a letra da posição ('' = a prateleira toda). Antes de 01/12/2026 era 'E' = A e 'D' = B.
  const END_RE = /^R\s*(\d{1,2})\s*[-.\s/]*\s*L\s*([AB])\s*[-.\s/]*\s*P\s*(\d{1,2}?)\s*[-.\s/]*\s*(\d)\s*([A-H])?$/i;
  const LETRAS = 'ABCDEFGH';
  const letrasAte = n => LETRAS.slice(0, Math.min(8, Math.max(2, Number(n) || 2))).split('');
  const comPosicao = (codigo, metade) => codigo + (metade || '');
  function lerEndereco(t) {
    const m = String(t || '').trim().match(END_RE); if (!m) return null;
    const rua = Number(m[1]), lado = 'L' + m[2].toUpperCase(), prof = Number(m[3]), nivel = Number(m[4]), posicao = (m[5] || '').toUpperCase();
    if (!rua || !prof || !nivel) return null;
    return { codigo: `R${rua}-${lado}-P${prof}-${nivel}`, rua, lado, prof, nivel, posicao, completo: `R${rua}-${lado}-P${prof}-${nivel}${posicao}` };
  }
  const ORDEM_END = 'e.rua, e.prof, e.lado, e.nivel'; // caminho: rua por rua, os dois lados em cada profundidade, de baixo para cima
  async function enderecosDe(ids) {
    const out = {}; if (!ids.length) return out;
    const rs = await q(`select pe.produto_id, pe.endereco as codigo, pe.principal, pe.metade, pe.quantidade, e.rua, e.prof, e.lado, e.nivel, e.posicoes,
                               (select count(*)::int from produto_enderecos x where x.endereco = pe.endereco) as no_endereco
                        from produto_enderecos pe join enderecos e on e.codigo = pe.endereco
                        where pe.produto_id = any($1::text[]) order by pe.principal desc, ${ORDEM_END}`, [ids.map(String)]);
    rs.forEach(r => (out[r.produto_id] = out[r.produto_id] || []).push({ codigo: r.codigo, completo: comPosicao(r.codigo, r.metade), principal: r.principal, metade: r.metade || '', dividido: Number(r.no_endereco) > 1,
      quantidade: r.quantidade === null || r.quantidade === undefined ? null : Number(r.quantidade), rua: r.rua, prof: r.prof, lado: r.lado, nivel: r.nivel, posicoes: Number(r.posicoes) || 2 }));
    return out;
  }
  // metades: as posições marcadas no endereço (as letras, ex.: 'AB'); posicoes: quantas o endereço tem. O mapa divide a prateleira por elas.
  const listarEnderecos = () => q(`select e.codigo, e.rua, e.lado, e.prof, e.nivel, e.posicoes, count(pe.produto_id)::int as produtos,
                                          coalesce(string_agg(nullif(pe.metade, ''), '' order by pe.metade), '') as metades
                                   from enderecos e left join produto_enderecos pe on pe.endereco = e.codigo
                                   group by e.codigo order by ${ORDEM_END}`);
  async function gerarEnderecos(u, d) {
    const rua = Math.round(Number(d.rua)), profs = Math.round(Number(d.profundidades)), niveis = Math.round(Number(d.niveis || 3));
    const lados = (Array.isArray(d.lados) && d.lados.length ? d.lados : ['LA', 'LB']).map(x => String(x).toUpperCase());
    if (!(rua >= 1 && rua <= 99)) erro('Rua precisa ser um número de 1 a 99.');
    if (!(profs >= 1 && profs <= 50)) erro('Profundidade precisa ser de 1 a 50 prateleiras.');
    if (!(niveis >= 1 && niveis <= 9)) erro('Níveis precisa ser de 1 a 9.');
    if (lados.some(l => l !== 'LA' && l !== 'LB')) erro('Lado precisa ser LA (esquerda) ou LB (direita).');
    let criados = 0;
    await tx(async qq => {
      for (const lado of lados) for (let p = 1; p <= profs; p++) for (let n = 1; n <= niveis; n++) {
        const r = await qq('insert into enderecos(codigo,rua,lado,prof,nivel) values($1,$2,$3,$4,$5) on conflict (codigo) do nothing returning codigo',
          [`R${rua}-${lado}-P${p}-${n}`, rua, lado, p, n]);
        criados += r.length; if (r.length) await logEnd(qq, u, 'CRIOU', r[0].codigo, null);
      }
    });
    return { criados, lista: await listarEnderecos() };
  }
  // ---- histórico por endereço: toda mudança fica registrada (quem, quando, o quê)
  async function logEnd(qq, u, acao, endereco, p, x = {}) {
    await qq(`insert into endereco_historico(usuario,acao,endereco,produto_id,codigo,nome,qtd_antes,qtd_depois,obs) values($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
      [typeof u === 'string' ? u : (u && u.nome) || '', acao, endereco, p ? String(p.id || p.produto_id || '') : '', p ? p.codigo || '' : '', p ? p.nome || '' : '',
       x.antes === undefined ? null : x.antes, x.depois === undefined ? null : x.depois, x.obs || '']);
  }
  const prodMin = async (qq, id) => (await qq('select id, codigo, nome from produtos where id=$1', [String(id)]))[0] || { id: String(id), codigo: '', nome: '' };
  async function historicoEndereco(d) {
    if (d && d.geral) return mudancasEnderecos(d);
    const e = lerEndereco(d.endereco), pid = d.produtoId ? String(d.produtoId) : null;
    if (!e && !pid) erro('Informe o endereço ou o produto.');
    return q(`select data, usuario, acao, endereco, codigo, nome, qtd_antes, qtd_depois, obs from endereco_historico
              where ($1::text is null or endereco=$1) and ($2::text is null or produto_id=$2) order by id desc limit $3`,
      [e ? e.codigo : null, pid, Math.min(300, Number(d.limite) || 100)]);
  }
  // "O que mudou" (03/12/2026): todas as mudanças nas prateleiras de um dia ou de uma faixa de dias (padrão: hoje), de todos os
  // endereços, com filtro por pessoa e por tipo (GUARDOU, TIROU, ZERADO = tirado porque o saldo zerou no Bling, SEPAROU, ACERTO =
  // quantidade/posição/principal, MAPA = criou/excluiu endereço). No máximo 500 linhas, as mais novas primeiro.
  const TIPOS_MUDANCA = { GUARDOU: "acao='GUARDOU'", TIROU: "acao='TIROU' and obs not like 'saldo zerado%'", ZERADO: "acao='TIROU' and obs like 'saldo zerado%'",
    SEPAROU: "acao in ('SEPAROU','DEVOLVEU')", ACERTO: "acao in ('QUANTIDADE','POSICAO','PRINCIPAL')", MAPA: "acao in ('CRIOU','EXCLUIU')" };
  async function mudancasEnderecos(d) {
    const fx = faixaDias(d) || { de: hojeBR(), ate: hojeBR() };
    const quem = String(d.usuario || '').trim(), tipo = TIPOS_MUDANCA[String(d.tipo || '')] || 'true';
    const linhas = await q(`select data, usuario, acao, endereco, codigo, nome, qtd_antes, qtd_depois, obs from endereco_historico
                          where ${sqlFaixa('data', 1, 2)} and ($3 = '' or usuario = $3) and ${tipo} order by id desc limit 501`, [fx.de, fx.ate, quem]);
    const pessoas = (await q(`select usuario, count(*)::int n from endereco_historico where ${sqlFaixa('data', 1, 2)} group by usuario order by n desc`, [fx.de, fx.ate]))
      .map(r => ({ nome: r.usuario || '', n: r.n }));
    return { de: fx.de, ate: fx.ate, linhas: linhas.slice(0, 500), mais: linhas.length > 500, pessoas };
  }
  // ---- faixa de dias escolhida no calendário dos filtros (de, ate): dias inteiros de Brasília, inclusive nas duas pontas.
  // Uma regra só para todas as telas: as duas datas no formato AAAA-MM-DD e de verdade (30/02 não passa), "ate" nunca depois de hoje,
  // "de" nunca depois de "ate" e no máximo 1 ano. Sem faixa devolve null (vale o período pronto). O texto que passa aqui é sempre só uma data.
  const FAIXA_MAX = 366;
  const hojeBR = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const diaMais = (x, n) => new Date(Date.parse(x + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const ehDia = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && x >= '2000-01-01' && !isNaN(Date.parse(x + 'T12:00:00Z')) && diaMais(x, 0) === x;
  function faixaDias(d, maxDias = FAIXA_MAX) {
    const vazio = x => x === undefined || x === null || x === '';
    if (!d || (vazio(d.de) && vazio(d.ate))) return null;
    if (!ehDia(d.de) || !ehDia(d.ate)) erro('Datas inválidas.');
    const hoje = hojeBR(); let de = d.de, ate = d.ate;
    if (ate > hoje) ate = hoje;
    if (de > hoje) de = hoje; // aparelho com o relógio adiantado na virada do dia: o "hoje" dele vira o hoje do servidor
    if (de > ate) erro('A data inicial não pode ser depois da final.');
    if (Math.round((Date.parse(ate) - Date.parse(de)) / 864e5) + 1 > maxDias) erro('Escolha uma faixa de até 1 ano.');
    return { de, ate };
  }
  // trecho de SQL da faixa: as datas vão como parâmetros ($a e $b, nulos quando não há faixa), nunca coladas no texto
  const sqlFaixa = (col, a, b) => `($${a}::text is null or (${col} >= ($${a}::date::timestamp at time zone 'America/Sao_Paulo') and ${col} < (($${b}::date + 1)::timestamp at time zone 'America/Sao_Paulo')))`;
  const perPronto = d => d.periodo === 'hoje' ? 'hoje' : [7, 30, 90].includes(Number(d.periodo)) ? String(Number(d.periodo)) : '';
  // ---- indicadores (admin): separação, acurácia das contagens, curva ABC, saídas e ocupação dos endereços
  async function indicadores(d) {
    // janela em dias inteiros de Brasília: os períodos prontos (hoje, 7, 30, 90 dias) terminam hoje; a faixa escolhida (de, ate) vai de um dia a outro, inclusive
    const fx = faixaDias(d);
    let de, ate;
    if (fx) { de = fx.de; ate = fx.ate; }
    else { const n = [1, 7, 30, 90].includes(Number(d && d.dias)) ? Number(d.dias) : 30; ate = hojeBR(); de = diaMais(ate, -(n - 1)); }
    const dias = Math.round((Date.parse(ate) - Date.parse(de)) / 864e5) + 1;
    const desde = `('${de}'::date::timestamp at time zone 'America/Sao_Paulo')`, fim = `(('${ate}'::date + 1)::timestamp at time zone 'America/Sao_Paulo')`;
    const jan = col => `${col} >= ${desde} and ${col} < ${fim}`;
    const seps = await q(`select pedido_id, numero, usuario, itens, lidos, sem_endereco, iniciado_em, separado_em from separacoes where status='SEPARADO' and ${jan('separado_em')}`);
    // 1º dia (Brasília) com pedido separado pelo WMS, de todos os tempos: a tela só diz "começou em" quando ele cai dentro do período
    const primeiroDia = (await q(`select to_char(min(separado_em) at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') d from separacoes where status='SEPARADO'`))[0].d || null;
    const porDia = {}, porPessoa = {}, qtdProd = new Map(); let tempos = [];
    // linhas confirmadas à mão porque o produto não tinha endereço
    const semEndP = new Map(); let semEndLinhas = 0, semEndPedidos = 0, totLinhas = 0;
    for (const s of seps) {
      // item sem cadastro no Bling (sem produtoId) é sempre conferido à mão e nunca conta como "sem prateleira": fica fora do total também
      const se = objeto(s.sem_endereco), ks = Object.keys(se); totLinhas += lista(s.itens).filter(l => l.produtoId).length;
      if (ks.length) { semEndPedidos++; semEndLinhas += ks.length;
        for (const l of lista(s.itens)) if (se[chaveLinha(l)] !== undefined) { const k = l.codigo || l.nome || '?';
          // caixa de película sem endereço próprio é pega no filme: o endereço que importa é o do filme
          const x = semEndP.get(k) || { produtoId: String(l.produtoId || ''), endProduto: String(l.endProduto || ''), codigo: l.codigo || '', busca: l.filme || l.codigo || '', nome: l.nome || '', vezes: 0 };
          x.vezes++; semEndP.set(k, x); } }
    }
    // lote: os pedidos da mesma viagem têm o mesmo início (cada um conta o tempo da viagem toda)
    const inicios = {}; seps.forEach(s => { if (s.iniciado_em) { const k = new Date(s.iniciado_em).getTime(); inicios[k] = (inicios[k] || 0) + 1; } });
    for (const s of seps) {
      const dia = new Date(s.separado_em).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }); porDia[dia] = (porDia[dia] || 0) + 1;
      const itens = lista(s.itens), un = itens.reduce((a, l) => a + Number(l.qtd || 0), 0);
      const pp = porPessoa[s.usuario || '—'] = porPessoa[s.usuario || '—'] || { pedidos: 0, unidades: 0, linhas: 0, tempos: [] };
      pp.pedidos++; pp.unidades += un; pp.linhas += itens.length;
      if (s.iniciado_em) { const min = (new Date(s.separado_em) - new Date(s.iniciado_em)) / 60000; if (min > 0 && min < 240) { tempos.push(min); pp.tempos.push(min); } }
      for (const l of itens) if (l.produtoId) { const x = qtdProd.get(l.produtoId) || { id: l.produtoId, codigo: l.codigo, nome: l.nome, qtd: 0, pedidos: 0, porCaixa: Number(l.porCaixa) > 1 ? Number(l.porCaixa) : 0, endProduto: String(l.endProduto || '') }; x.qtd += Number(l.qtd || 0); x.pedidos++; qtdProd.set(l.produtoId, x); }
    }
    const media = a => a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length * 10) / 10 : null;
    // curva ABC: A = até 80% do volume, B = até 95%, C = o resto. Desde 03/12/2026, pelas vendas do Bling já guardadas para o Comprar
    // (todos os pedidos, inclusive os que saíram por fora do WMS) quando o histórico cobre o período; senão, pelo que foi separado no WMS.
    const abcBling = await abcPelasVendas(de, ate);
    const rank = (abcBling || [...qtdProd.values()]).sort((a, b) => b.qtd - a.qtd), total = rank.reduce((a, x) => a + x.qtd, 0);
    // endereço de todos (não só dos 40 da lista): os quadros "A perto / longe / sem endereço" contam todos os A
    const ends = await enderecosDe([...new Set(rank.flatMap(x => [x.id, x.endProduto]).filter(Boolean))]); let acum = 0;
    // caixa de película sem endereço próprio é pega no endereço do filme
    const abc = rank.map(x => { acum += x.qtd; const pct = total ? acum / total : 1, le = ends[x.id] || ends[x.endProduto] || [], e = le.find(y => y.principal) || le[0];
      const { endProduto, ...y } = x; // eslint-disable-line no-unused-vars
      return { ...y, classe: pct <= .8 || x === rank[0] ? 'A' : pct <= .95 ? 'B' : 'C', endereco: e ? e.completo : '', prof: e ? e.prof : null, nivel: e ? e.nivel : null, rua: e ? e.rua : null }; });
    const abcResumo = { total }; ['A', 'B', 'C'].forEach(k => { const l = abc.filter(x => x.classe === k); abcResumo[k] = { produtos: l.length, qtd: l.reduce((a, x) => a + x.qtd, 0) }; });
    // Perto/longe pela distância andando da bancada (entrada da Rua 3), a mesma conta da rota da separação (04/12/2026; antes era
    // "até a P2, nível 1 ou 2" em qualquer rua). Perto = entre os N lugares mais perto da bancada, N = quantos produtos A há
    // (é onde todos os A caberiam). O resto dos A está longe e entra na lista "Trocar de lugar", com o lugar livre mais perto.
    const geo = await geoBancada(), lA = abc.filter(x => x.classe === 'A');
    const limite = geo.dists.length && lA.length ? geo.dists[Math.min(geo.dists.length, lA.length) - 1] : null;
    abc.forEach(x => { x.dist = x.endereco ? Math.round(geo.dist(x) * 10) / 10 : null; x.longe = !!(x.classe === 'A' && x.endereco && limite !== null && x.dist > limite + 0.05); delete x.rua; });
    Object.assign(abcResumo.A, { sem: lA.filter(x => !x.endereco).length, longe: lA.filter(x => x.longe).length, perto: lA.filter(x => x.endereco && !x.longe).length,
      limite: limite === null ? null : Math.round(limite * 10) / 10, lugares: Math.min(geo.dists.length, lA.length) });
    const trocar = await trocarDeLugar(lA.filter(x => x.longe), geo, limite);
    // contagem substituída por uma recontagem não entra (senão o mesmo produto conta duas vezes)
    const cont = await q(`select codigo, nome, diferenca, status from contagens where ${jan('data')} and status not in ('REJEITADO','SUBSTITUIDO')`);
    const div = {}, totC = {};
    cont.forEach(c => { totC[c.codigo] = (totC[c.codigo] || 0) + 1; });
    cont.filter(c => Number(c.diferenca)).forEach(c => { const x = div[c.codigo] = div[c.codigo] || { codigo: c.codigo, nome: c.nome, vezes: 0, soma: 0, pendentes: 0 };
      x.vezes++; x.soma += Number(c.diferenca); if (c.status === 'PENDENTE') x.pendentes++; });
    Object.values(div).forEach(x => { x.total = totC[x.codigo]; });
    const lstDiv = Object.values(div).sort((a, b) => b.vezes - a.vezes || Math.abs(b.soma) - Math.abs(a.soma));
    const saidas = await q(`select motivo, tipo, count(*)::int as vezes, sum(quantidade)::float as unidades, coalesce(sum(valor_total),0)::float as valor from movimentos
                            where ${jan('data')} and status='OK' and tipo in ('SAIDA','BRINDE') group by motivo, tipo order by unidades desc`);
    const entradas = (await q(`select count(*)::int n, coalesce(sum(quantidade),0)::float un, coalesce(sum(valor_total),0)::float valor from movimentos where ${jan('data')} and status='OK' and tipo='ENTRADA'`))[0];
    const totEnd = (await q('select count(*)::int n from enderecos'))[0].n, ocup = (await q('select count(distinct endereco)::int n from produto_enderecos'))[0].n;
    const semEnd = (await precisamEndereco()).filter(x => !x.semEstoque).length; // a mesma regra da lista "Sem endereço" (sem estoque não conta)
    // "tirou" separado pelo motivo que o histórico grava: à mão, zerou na separação, limpeza do saldo zerado, separação desfeita
    const movEnd = await q(`select case when acao='TIROU' and obs like 'saldo zerado%' then 'TIROU_ZERADO'
                                        when acao='TIROU' and obs like 'acabou na separação%' then 'TIROU_ACABOU'
                                        when acao='TIROU' and obs like 'a separação não foi confirmada%' then 'TIROU_DESFEZ'
                                        else acao end as acao, count(*)::int n
                            from endereco_historico where ${jan('data')} group by 1`);
    // itens pegos sem prateleira: o produto já foi guardado depois? (caixa sem endereço próprio vale pelo filme)
    const topSE = [...semEndP.values()].sort((a, b) => b.vezes - a.vezes);
    const endSE = await enderecosDe([...new Set(topSE.flatMap(x => [x.produtoId, x.endProduto]).filter(Boolean))]);
    topSE.forEach(x => { const l = endSE[x.produtoId] || endSE[x.endProduto] || [], e = l.find(y => y.principal) || l[0];
      x.temEndereco = !!e; x.endereco = e ? e.completo : ''; delete x.endProduto; });
    return { dias, de, ate, uso: await usoDoWms(desde, fim), prazo: await prazoDosPedidos(desde, fim),
      semEndereco: { linhas: semEndLinhas, pedidos: semEndPedidos, total: totLinhas, produtosTotal: topSE.length, aindaSem: topSE.filter(x => !x.temEndereco).length, produtos: topSE.slice(0, 8) },
      separacao: { pedidos: seps.length, primeiroDia, unidades: Object.values(porPessoa).reduce((a, p) => a + p.unidades, 0), tempoMedio: media(tempos),
        lote: Object.values(inicios).some(v => v > 1),
        porDia: Object.entries(porDia).sort().map(([dia, n]) => ({ dia, n })),
        porPessoa: Object.entries(porPessoa).map(([nome, p]) => ({ nome, pedidos: p.pedidos, unidades: p.unidades, linhas: p.linhas, tempoMedio: media(p.tempos) })).sort((a, b) => b.pedidos - a.pedidos) },
      contagem: { total: cont.length, certas: cont.filter(c => !Number(c.diferenca)).length,
        faltas: cont.filter(c => Number(c.diferenca) < 0).length, sobras: cont.filter(c => Number(c.diferenca) > 0).length,
        produtosComDiferenca: lstDiv.length, divergentes: await comCaixa(lstDiv.slice(0, 30)) },
      abc: abc.slice(0, 40), totalProdutos: rank.length, abcResumo, abcFonte: abcBling ? 'bling' : 'wms', trocar, saidas, entradas,
      enderecos: { total: totEnd, ocupados: ocup, produtosSemEndereco: semEnd, movimentos: movEnd } };
  }
  // ABC pelas vendas do Bling (tabela vendas, a mesma do Comprar): só quando o histórico lido cobre o período inteiro (de..ate).
  // Cancelado não conta. Kit virtual vira os componentes (a caixa de película vira filmes), como no Comprar; o filme volta a aparecer
  // como a caixa principal dele, em caixas (com o endereço da caixa ou, sem ele, o do filme). Sem vendas no período: null (usa o WMS).
  async function abcPelasVendas(de, ate) {
    const cob = await ritmoCobertura(); if (!cob.desde || cob.desde > de) return null;
    // a soma por item vendido é feita no banco (1 ano = dezenas de milhares de pedidos; somar no JS passaria do limite de CPU da função).
    // Chega uma linha por item (id + SKU): unidades e em quantos pedidos apareceu. Kit vira componentes e filme vira caixa aqui embaixo.
    const vs = await q(`select coalesce(i->>'id', '') as id, coalesce(i->>'codigo', '') as codigo, sum(n.qd) as un, count(distinct v.pedido_id)::int as pedidos
        from vendas v
        cross join lateral jsonb_array_elements(case when jsonb_typeof(v.itens) = 'array' then v.itens else '[]'::jsonb end) i
        cross join lateral (select case when jsonb_typeof(i->'q') = 'number' then (i->>'q')::numeric
                                        when (i->>'q') ~ '^[0-9]+([.][0-9]+)?$' then (i->>'q')::numeric else 0 end as qd) n
       where v.lido and v.situacao <> $1 and v.data >= $2::date and v.data <= $3::date and n.qd > 0
       group by 1, 2`, [CANCELADO, de, ate]);
    if (!vs.length) return null;
    const ps = await produtos(''), porId = new Map(ps.map(p => [p.id, p])), porSku = new Map(ps.map(p => [sku(p.codigo), p])), cn = await canonMapa();
    const tot = new Map();
    for (const r of vs) {
      const p = porId.get(String(r.id)) || porSku.get(sku(r.codigo)), qd = Number(r.un) || 0; if (!p || qd <= 0) continue;
      const partes = virtual(p) ? p.componentes.map(c => [String(c.id), qd * Number(c.q || 1)]) : [[p.id, qd]];
      for (const [id, n] of partes) {
        const f = porId.get(id); if (!f || virtual(f) || f.situacao === 'I' || f.situacao === 'E') continue;
        // pedidos: soma por item vendido (um pedido com o filme avulso e a caixa dele conta 2 vezes no filme; raro e só no "em quantos pedidos")
        const x = tot.get(id) || { f, un: 0, pedidos: 0 }; x.un += n; x.pedidos += r.pedidos; tot.set(id, x);
      }
    }
    return [...tot.entries()].map(([id, x]) => {
      const c = cn.caixaDoFilme.get(id), pc = c && c.qtd > 1 ? c.qtd : 0;
      return { id: c ? c.id : id, codigo: c ? c.kit : x.f.codigo, nome: c ? c.nome : x.f.nome, qtd: pc ? Math.round(x.un / pc * 10) / 10 : Math.round(x.un * 1000) / 1000,
        pedidos: x.pedidos, porCaixa: pc, endProduto: c ? id : '' };
    });
  }
  // Prazo (03/12/2026): dos pedidos que entraram na separação no período (pelo dia em que entraram, Brasília), quantos foram
  // conferidos na bancada dentro do limite de atraso (ATRASO_HORAS) e quantos passaram dele (conferidos depois do limite, ou ainda
  // não conferidos e já atrasados). Tempos em horas de expediente (seg–sex 8h–19h, sábado 8h–13h), como o aviso de atrasado:
  // entrou na separação → separado → conferido. Pedido que saiu pelo Bling sem passar pelo WMS não conta; separado que saiu
  // das situações "a separar" sem conferência no WMS também não (não se sabe quando foi conferido).
  async function prazoDosPedidos(desde, fim) {
    const lim = (await cfg()).atrasoHoras, agoraMs = agora().getTime();
    const rs = await q(`select numero, numero_loja, cliente, transportadora, status, criado_em, separado_em, conferido_em, fora_da_lista,
        to_char(criado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as dia
      from separacoes where not saiu_sem_wms and criado_em >= ${desde} and criado_em < ${fim}`);
    const zero = () => ({ entraram: 0, conferidos: 0, noPrazo: 0, atrasados: 0, abertosAtrasados: 0, hSep: [], hConf: [], hTotal: [] });
    const tot = zero(), porDia = new Map(), porTransp = new Map(), demorados = [];
    const h1 = x => Math.round(x * 10) / 10;
    for (const r of rs) {
      if (!r.conferido_em && r.fora_da_lista) continue;
      const t = grupoTransp(r.transportadora || "", r.cliente || ""), d = porDia.get(r.dia) || { dia: r.dia, ...zero() }, x = porTransp.get(t) || { transportadora: t, ...zero() };
      const hTot = horasExpediente(r.criado_em, r.conferido_em ? new Date(r.conferido_em).getTime() : agoraMs);
      const atrasado = hTot >= lim;
      for (const o of [tot, d, x]) {
        o.entraram++;
        if (r.conferido_em) { o.conferidos++; if (atrasado) o.atrasados++; else o.noPrazo++;
          o.hTotal.push(hTot); if (r.separado_em) { o.hSep.push(horasExpediente(r.criado_em, r.separado_em)); o.hConf.push(horasExpediente(r.separado_em, r.conferido_em)); } }
        else if (atrasado) { o.atrasados++; o.abertosAtrasados++; }
      }
      porDia.set(r.dia, d); porTransp.set(t, x);
      if (atrasado) demorados.push({ numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, transportadora: transpMarket(r.transportadora, r.numero_loja),
        horas: h1(hTot), conferido: !!r.conferido_em, etapa: r.conferido_em ? 'conferido' : r.status === 'SEPARADO' ? 'falta conferir' : r.status === 'SEPARANDO' ? 'separando' : 'falta separar' });
    }
    const med = a => a.length ? h1(a.reduce((s, v) => s + v, 0) / a.length) : null;
    const fecha = o => { const { hSep, hConf, hTotal, ...r } = o; return { ...r, horasSeparar: med(hSep), horasConferir: med(hConf), horasTotal: med(hTotal) }; };
    return { limiteHoras: lim, expediente: true, ...fecha(tot),
      porDia: [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia)).map(fecha),
      porTransp: [...porTransp.values()].sort((a, b) => b.entraram - a.entraram).map(fecha),
      demorados: demorados.sort((a, b) => b.horas - a.horas).slice(0, 10) };
  }
  // Uso do WMS: dos pedidos que entraram na separação em cada dia (horário de Brasília), quantos foram separados pelo WMS,
  // quantos saíram das situações "a separar" no Bling sem passar por ele e quantos ainda estão na lista. Por dia e por transportadora.
  async function usoDoWms(desde, fim) {
    // a mesma janela de dias inteiros de Brasília de indicadores()
    const jan = `criado_em >= ${desde} and criado_em < ${fim}`;
    const rs = await q(`select to_char(criado_em at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') as dia, coalesce(transportadora, '') as t,
        case when numero_loja ~ '^2000[0-9]{12}$' then 'ML' when numero_loja ~* '^[0-9]{6}[A-Z0-9]{8}$' then 'SH' else '' end as k, min(numero_loja) as loja,
        case when status = 'SEPARADO' then 'wms' when saiu_sem_wms and saiu_situacao is distinct from 'JANELA' then 'fora' else 'aberto' end as e, count(*)::int as n
      from separacoes where ${jan} group by 1, 2, 3, 5`);
    const primeiroDia = (await q(`select to_char(min(criado_em) at time zone 'America/Sao_Paulo', 'YYYY-MM-DD') d from separacoes`))[0].d || null;
    const zero = () => ({ total: 0, wms: 0, fora: 0, aberto: 0 }), porDia = new Map(), porTransp = new Map(), tot = zero();
    for (const r of rs) {
      const t = transpMarket(r.t, r.loja), d = porDia.get(r.dia) || { dia: r.dia, ...zero() }, x = porTransp.get(t) || { transportadora: t, ...zero() };
      for (const o of [d, x, tot]) { o[r.e] += r.n; o.total += r.n; }
      porDia.set(r.dia, d); porTransp.set(t, x);
    }
    const fora = await q(`select numero, numero_loja, cliente, transportadora, criado_em, saiu_em from separacoes
      where saiu_sem_wms and saiu_situacao is distinct from 'JANELA' and ${jan} order by saiu_em desc limit 20`);
    return { ...tot, primeiroDia, porDia: [...porDia.values()].sort((a, b) => a.dia.localeCompare(b.dia)), porTransp: [...porTransp.values()].sort((a, b) => b.total - a.total),
      foraLista: fora.map(r => ({ numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, transportadora: transpMarket(r.transportadora, r.numero_loja), entrouEm: r.criado_em, saiuEm: r.saiu_em })) };
  }
  async function excluirEndereco(u, d) {
    const e = lerEndereco(d.endereco); if (!e) erro('Endereço inválido.');
    const n = (await q('select count(*)::int n from produto_enderecos where endereco=$1', [e.codigo]))[0].n;
    if (n) erro(`Tire ${n === 1 ? 'o produto' : `os ${n} produtos`} de ${e.codigo} antes de excluir o endereço.`);
    await q('delete from enderecos where codigo=$1', [e.codigo]);
    await logEnd(q, u, 'EXCLUIU', e.codigo, null);
    return listarEnderecos();
  }
  async function enderecoExiste(t) {
    const e = lerEndereco(t); if (!e) erro('Endereço inválido. Use o formato R1-LA-P2-3 (rua, lado LA/LB, profundidade, nível).');
    if (!(await q('select 1 from enderecos where codigo=$1', [e.codigo])).length) erro(`O endereço ${e.codigo} não está cadastrado. Um administrador cria em Endereços › Ajustes (engrenagem no título da tela).`);
    return e;
  }
  async function conteudoEndereco(d) {
    const e = await enderecoExiste(d.endereco);
    const ps = await produtos(`where id in (select produto_id from produto_enderecos where endereco=$1) order by codigo`, [e.codigo]);
    const ends = await enderecosDe(ps.map(p => p.id));
    const posicoes = Number(((await q('select posicoes from enderecos where codigo=$1', [e.codigo]))[0] || {}).posicoes) || 2;
    return { endereco: e.codigo, posicoes, produtos: ps.map(p => ({ id: p.id, codigo: p.codigo, nome: p.nome,
      principal: (ends[p.id] || []).some(x => x.codigo === e.codigo && x.principal),
      metade: ((ends[p.id] || []).find(x => x.codigo === e.codigo) || {}).metade || '',
      quantidade: ((ends[p.id] || []).find(x => x.codigo === e.codigo) || { quantidade: null }).quantidade,
      outros: (ends[p.id] || []).filter(x => x.codigo !== e.codigo).map(x => ({ codigo: x.completo, principal: x.principal })) })) };
  }
  async function vincularEndereco(u, d) {
    const e = await enderecoExiste(d.endereco), qtd = d.quantidade === undefined || d.quantidade === '' || d.quantidade === null ? undefined : Number(d.quantidade);
    if (qtd !== undefined && !(qtd >= 0)) erro('Quantidade inválida.');
    const p = (await produtos('where id=$1', [String(d.produtoId)]))[0]; if (!p) erro('Produto não encontrado.');
    await tx(async qq => {
      await travar(qq, 501);
      const antes = (await qq('select quantidade, principal from produto_enderecos where produto_id=$1 and endereco=$2', [p.id, e.codigo]))[0];
      if (!antes) await posicaoAoGuardar(qq, u, e, p, d); // 2º produto na prateleira: a posição de cada um tem que estar escolhida
      const novo = (await qq('insert into produto_enderecos(produto_id,endereco,usuario) values($1,$2,$3) on conflict do nothing returning 1', [p.id, e.codigo, u.nome])).length;
      if (novo) await logEnd(qq, u, 'GUARDOU', e.codigo, p, { depois: qtd === undefined ? undefined : qtd, obs: d.obs ? String(d.obs).slice(0, 200) : '' });
      if (qtd !== undefined) {
        await qq('update produto_enderecos set quantidade=$3 where produto_id=$1 and endereco=$2', [p.id, e.codigo, qtd]);
        if (!novo && antes && Number(antes.quantidade) !== qtd) await logEnd(qq, u, 'QUANTIDADE', e.codigo, p, { antes: antes.quantidade, depois: qtd });
      }
      const temPrincipal = (await qq('select 1 from produto_enderecos where produto_id=$1 and principal', [p.id])).length;
      if (d.principal || !temPrincipal) { // o primeiro endereço do produto vira o principal
        await qq('update produto_enderecos set principal=false where produto_id=$1 and principal and endereco<>$2', [p.id, e.codigo]);
        await qq('update produto_enderecos set principal=true where produto_id=$1 and endereco=$2', [p.id, e.codigo]);
        if (!(antes && antes.principal) && (d.principal || !novo)) await logEnd(qq, u, 'PRINCIPAL', e.codigo, p, { obs: 'virou o endereço principal' });
      }
      // bipou a etiqueta 2A, 2B…: a posição é gravada aqui dentro, sob a mesma trava da conferência de posição livre
      // (duas pessoas guardando na mesma prateleira ao mesmo tempo não pegam a mesma letra)
      if (e.posicao) await aplicarPosicao(qq, u, e.codigo, p.id, e.posicao);
    });
    return { codigo: p.codigo, enderecos: (await enderecosDe([p.id]))[p.id] || [] };
  }
  // Guardar um produto numa prateleira que já tem outro (03/12/2026): nada de "inteira" calada, que só aparecia como erro na separação.
  // - prateleira cheia (um produto por posição): recusa na hora;
  // - o produto novo precisa da posição (etiqueta com letra, ex. R3-LA-P2-2A) e ela tem que estar livre;
  // - quem já estava lá sem posição: com 2 posições fica na outra sozinho (metadeEndereco); com mais, d.outrosPos { produtoId: letra }.
  async function posicaoAoGuardar(qq, u, e, p, d) {
    const no = await qq('select pe.produto_id, pe.metade, coalesce(pr.codigo, pe.produto_id) as codigo from produto_enderecos pe left join produtos pr on pr.id = pe.produto_id where pe.endereco=$1', [e.codigo]);
    if (!no.length) return;
    const posicoes = Number(((await qq('select posicoes from enderecos where codigo=$1', [e.codigo]))[0] || {}).posicoes) || 2, letras = letrasAte(posicoes);
    if (no.length >= letras.length) erro(`${e.codigo} está cheia: já tem ${no.length} produtos (${no.map(x => x.codigo).join(', ')}) e ${letras.length} posições. Guarde em outra prateleira ou aumente as posições dela em Endereços › Prateleiras (Posições nesta prateleira).`);
    const usadas = no.map(x => x.metade).filter(Boolean), livres = letras.filter(x => !usadas.includes(x));
    const nomes = no.map(x => x.codigo).join(', ');
    if (!e.posicao) erro(`${e.codigo} já tem ${nomes}: escolha em que posição ${p.codigo} fica (${livres.map(x => e.codigo + x).join(', ')}).`);
    if (!letras.includes(e.posicao)) erro(`${e.codigo} não tem a posição ${e.posicao}.`);
    const dono = no.find(x => x.metade === e.posicao);
    if (dono) erro(`A posição ${e.posicao} de ${e.codigo} já é de ${dono.codigo}.${livres.length ? ` Livre: ${livres.map(x => e.codigo + x).join(', ')}.` : ''}`);
    const sem = no.filter(x => !x.metade);
    if (!sem.length || posicoes === 2) return; // 2 posições: quem estava lá vai para a outra (metadeEndereco, depois de guardar)
    const op = objeto(d.outrosPos), tomadas = new Set([...usadas, e.posicao]);
    for (const x of sem) {
      const l = String(op[x.produto_id] || '').toUpperCase();
      if (!l) erro(`${x.codigo} já estava em ${e.codigo} sem posição: diga em que posição ele está antes de guardar ${p.codigo}.`);
      if (!letras.includes(l) || tomadas.has(l)) erro(`A posição ${l} de ${e.codigo} não está livre para ${x.codigo}.`);
      tomadas.add(l);
      await qq('update produto_enderecos set metade=$3 where produto_id=$1 and endereco=$2', [x.produto_id, e.codigo, l]);
      await logEnd(qq, u, 'POSICAO', e.codigo, await prodMin(qq, x.produto_id), { obs: `de inteira para posição ${l} (guardaram ${p.codigo} junto)` });
    }
  }
  async function quantidadeEndereco(u, d) {
    const e = await enderecoExiste(d.endereco), pid = String(d.produtoId);
    const v = d.quantidade === '' || d.quantidade === null || d.quantidade === undefined ? null : Number(d.quantidade);
    if (v !== null && !(v >= 0)) erro('Quantidade inválida.');
    const antes = (await q('select quantidade from produto_enderecos where produto_id=$1 and endereco=$2', [pid, e.codigo]))[0];
    const r = await q('update produto_enderecos set quantidade=$3 where produto_id=$1 and endereco=$2 returning 1', [pid, e.codigo, v]);
    if (!r.length) erro('Esse produto não está guardado em ' + e.codigo + '.');
    if (antes && (antes.quantidade === null ? null : Number(antes.quantidade)) !== v) await logEnd(q, u, 'QUANTIDADE', e.codigo, await prodMin(q, pid), { antes: antes.quantidade, depois: v });
    if (v === 0) await desvincularEndereco(u, { produtoId: pid, endereco: e.codigo, obs: 'quantidade zerou' }); // zerou: o endereço fica livre
    return conteudoEndereco({ endereco: e.codigo });
  }
  // Saldo do Bling zerado: o produto sai de todos os endereços. Kit virtual (caixa de película):
  // o saldo vem dos componentes. Só libera quando o Bling responde 0 de verdade.
  // d.simular (03/12/2026): só diz o que sairia, sem tirar nada (a tela mostra a lista e pede confirmação antes)
  async function liberarSemSaldo(u, d = {}) {
    const simular = !!(d && d.simular);
    // d.so (códigos da prévia que o admin confirmou): só tira esses, se continuarem com saldo 0. Outro que zerou depois
    // da prévia (venda no meio) fica para a próxima vez, porque não apareceu na confirmação.
    const so = !simular && Array.isArray(d && d.so) ? new Set(d.so.map(String)) : null;
    const ids = (await q('select distinct produto_id from produto_enderecos')).map(r => r.produto_id);
    if (!ids.length) return { liberados: [], simular };
    const ps = (await produtos('where id = any($1::text[])', [ids])).filter(p => !so || so.has(String(p.codigo)));
    if (!ps.length) return { liberados: [], simular };
    const precisa = new Set(); ps.forEach(p => virtual(p) ? p.componentes.forEach(c => precisa.add(String(c.id))) : precisa.add(p.id));
    // saldo físico TOTAL (todos os depósitos): só libera quando o produto acabou de verdade
    const saldo = new Map(), lst = [...precisa];
    for (let i = 0; i < lst.length; i += 50) {
      const rs = (await bling('get', '/estoques/saldos?' + lst.slice(i, i + 50).map(id => 'idsProdutos[]=' + id).join('&'))).data || [];
      rs.forEach(d => { if (d.produto && d.saldoFisicoTotal !== undefined && d.saldoFisicoTotal !== null) saldo.set(String(d.produto.id), Number(d.saldoFisicoTotal)); });
    }
    const liberados = [];
    const recentes = new Set((await q(`select distinct produto_id from endereco_historico where acao in ('GUARDOU','QUANTIDADE') and data > now() - interval '24 hours'`)).map(r => r.produto_id));
    for (const p of ps) {
      if (recentes.has(p.id)) continue; // acabou de ser guardado: o Bling pode ainda não ter recebido a entrada
      const s = virtual(p) ? (p.componentes.every(c => saldo.has(String(c.id))) ? Math.min(...p.componentes.map(c => Math.floor(saldo.get(String(c.id)) / c.q))) : null)
                           : (saldo.has(p.id) ? saldo.get(p.id) : null);
      if (s === null || s > 0) continue;
      if (simular) { const r = await q('select endereco, metade from produto_enderecos where produto_id=$1 order by endereco', [p.id]);
        if (r.length) liberados.push({ codigo: p.codigo, nome: p.nome, enderecos: r.map(x => comPosicao(x.endereco, x.metade)) }); continue; }
      const r = await q('delete from produto_enderecos where produto_id=$1 returning endereco, metade, quantidade', [p.id]);
      for (const x of r) await logEnd(q, u ? u.nome : 'Sistema', 'TIROU', x.endereco, p, { antes: x.quantidade, depois: 0, obs: 'saldo zerado no Bling' });
      if (r.length) liberados.push({ codigo: p.codigo, nome: p.nome, enderecos: r.map(x => comPosicao(x.endereco, x.metade)) });
    }
    return { liberados, simular };
  }
  async function desvincularEndereco(u, d) {
    const e = lerEndereco(d.endereco); if (!e) erro('Endereço inválido.');
    const pid = String(d.produtoId);
    await tx(async qq => {
      await travar(qq, 501);
      const r = await qq('delete from produto_enderecos where produto_id=$1 and endereco=$2 returning principal, quantidade', [pid, e.codigo]);
      if (r.length) await logEnd(qq, u, 'TIROU', e.codigo, await prodMin(qq, pid), { antes: r[0].quantidade, obs: d.obs || '' });
      if (r.length && r[0].principal) { // tirou o principal: o próximo no caminho assume
        await qq(`update produto_enderecos set principal=true where produto_id=$1 and endereco = (
                    select pe.endereco from produto_enderecos pe join enderecos e on e.codigo=pe.endereco where pe.produto_id=$1 order by ${ORDEM_END} limit 1)`, [pid]);
      }
    });
    return { enderecos: (await enderecosDe([pid]))[pid] || [] };
  }
  // Posição na prateleira: '' (inteira) ou a letra (A, B… até o número de posições do endereço).
  // Com 2 posições e 2 produtos, escolher a de um coloca o outro na oposta (nunca os dois do mesmo lado).
  // Com mais posições, a posição de um produto é só dele: quem estava nela troca com a posição antiga de quem chegou.
  // Aceita d.posicao (letra) ou d.metade da tela antiga ('E' = A, 'D' = B).
  async function metadeEndereco(u, d) {
    const e = await enderecoExiste(d.endereco), pid = String(d.produtoId);
    const m = d.posicao !== undefined ? String(d.posicao || '').toUpperCase() : ({ '': '', E: 'A', D: 'B' })[String(d.metade || '').toUpperCase()];
    const posicoes = Number(((await q('select posicoes from enderecos where codigo=$1', [e.codigo]))[0] || {}).posicoes) || 2, letras = letrasAte(posicoes);
    if (m === undefined || (m && !letras.includes(m))) erro(`Posição inválida: ${e.codigo} tem as posições ${letras.join(', ')}.`);
    await tx(async qq => { await travar(qq, 501); await aplicarPosicao(qq, u, e.codigo, pid, m); });
    return conteudoEndereco({ endereco: e.codigo });
  }
  // grava a posição (dentro de uma transação que já tem a trava 501)
  async function aplicarPosicao(qq, u, codigo, pid, m) {
    const posicoes = Number(((await qq('select posicoes from enderecos where codigo=$1', [codigo]))[0] || {}).posicoes) || 2;
    if (m && !letrasAte(posicoes).includes(m)) erro(`Posição inválida: ${codigo} tem as posições ${letrasAte(posicoes).join(', ')}.`);
    const no = await qq('select produto_id, metade from produto_enderecos where endereco=$1', [codigo]);
    if (!no.some(r => r.produto_id === pid)) erro('Esse produto não está guardado em ' + codigo + '.');
    const ant = no.find(r => r.produto_id === pid).metade || '';
    await qq('update produto_enderecos set metade=$3 where produto_id=$1 and endereco=$2', [pid, codigo, m]);
    const POSN = x => x ? 'posição ' + x : 'inteira';
    if (ant !== m) await logEnd(qq, u, 'POSICAO', codigo, await prodMin(qq, pid), { obs: `de ${POSN(ant)} para ${POSN(m)}` });
    const outros = no.filter(r => r.produto_id !== pid);
    if (posicoes === 2 && outros.length === 1) {
      if (m) await qq('update produto_enderecos set metade=$3 where produto_id=$1 and endereco=$2', [outros[0].produto_id, codigo, m === 'A' ? 'B' : 'A']);
      else await qq('update produto_enderecos set metade=$2 where endereco=$1', [codigo, '']);
    } else if (m) {
      for (const o of outros.filter(o => o.metade === m)) await qq('update produto_enderecos set metade=$3 where produto_id=$1 and endereco=$2', [o.produto_id, codigo, ant]);
    }
  }
  // Quantas posições o endereço tem (2 a 8). Não deixa tirar uma posição que tem produto.
  async function posicoesEndereco(u, d) {
    const e = await enderecoExiste(d.endereco), n = Math.round(Number(d.posicoes));
    if (!(n >= 2 && n <= 8)) erro('O endereço pode ter de 2 a 8 posições (A a H).');
    const fora = (await q(`select p.codigo, pe.metade from produto_enderecos pe join produtos p on p.id = pe.produto_id where pe.endereco=$1 and pe.metade <> '' and pe.metade > $2`, [e.codigo, LETRAS[n - 1]]));
    if (fora.length) erro(`Tire antes da posição: ${fora.map(x => `${x.codigo} (${x.metade})`).join(', ')}.`);
    const ant = Number(((await q('select posicoes from enderecos where codigo=$1', [e.codigo]))[0] || {}).posicoes) || 2;
    await q('update enderecos set posicoes=$2 where codigo=$1', [e.codigo, n]);
    if (ant !== n) await logEnd(q, u, 'POSICAO', e.codigo, null, { obs: `posições: de ${letrasAte(ant).join('')} para ${letrasAte(n).join('')}` });
    return conteudoEndereco({ endereco: e.codigo });
  }
  // Posições em vários endereços de uma vez (03/12/2026): uma rua inteira, ou só um lado, uma prateleira (P) e/ou um nível.
  // Endereço com produto numa posição que deixaria de existir fica como está (vem em "pulados"). Devolve os que mudaram
  // e, dos que ganharam posições, as letras novas (para imprimir só as etiquetas novas).
  async function posicoesEmLote(u, d) {
    const rua = Math.round(Number(d.rua)), n = Math.round(Number(d.posicoes));
    if (!(rua >= 1 && rua <= 99)) erro('Escolha a rua.');
    if (!(n >= 2 && n <= 8)) erro('O endereço pode ter de 2 a 8 posições (A a H).');
    const lado = d.lado ? String(d.lado).toUpperCase() : null; if (lado && lado !== 'LA' && lado !== 'LB') erro('Lado precisa ser LA ou LB.');
    const prof = d.prof ? Math.round(Number(d.prof)) : null, nivel = d.nivel ? Math.round(Number(d.nivel)) : null;
    const es = await q(`select codigo, posicoes from enderecos where rua=$1 and ($2::text is null or lado=$2) and ($3::int is null or prof=$3) and ($4::int is null or nivel=$4)
                       order by rua, prof, lado, nivel`, [rua, lado, prof, nivel]);
    if (!es.length) erro('Nenhum endereço com essa escolha.');
    const alterados = [], pulados = [], novas = [];
    await tx(async qq => {
      await travar(qq, 501);
      for (const e of es) {
        const ant = Number(e.posicoes) || 2; if (ant === n) continue;
        const fora = await qq(`select p.codigo, pe.metade from produto_enderecos pe join produtos p on p.id = pe.produto_id where pe.endereco=$1 and pe.metade <> '' and pe.metade > $2`, [e.codigo, LETRAS[n - 1]]);
        if (fora.length) { pulados.push({ codigo: e.codigo, motivo: 'tem produto em ' + fora.map(x => x.metade).join(', ') }); continue; }
        await qq('update enderecos set posicoes=$2 where codigo=$1', [e.codigo, n]);
        await logEnd(qq, u, 'POSICAO', e.codigo, null, { obs: `posições: de ${letrasAte(ant).join('')} para ${letrasAte(n).join('')}` });
        alterados.push(e.codigo);
        if (n > ant) novas.push({ codigo: e.codigo, letras: letrasAte(n).slice(ant) });
      }
    });
    return { total: es.length, alterados, pulados, novas, posicoes: n };
  }
  // Etiquetas: endereços (de uma rua ou todos) com os produtos e metades, na ordem do caminho.
  async function etiquetas(d) {
    const rua = d && d.rua ? Math.round(Number(d.rua)) : null;
    const rs = await q(`select e.codigo, e.rua, e.lado, e.prof, e.nivel, e.posicoes,
                          coalesce(json_agg(json_build_object('codigo', p.codigo, 'nome', p.nome, 'metade', pe.metade) order by (pe.metade = ''), pe.metade, p.codigo)
                                   filter (where p.id is not null), '[]') as produtos
                        from enderecos e left join produto_enderecos pe on pe.endereco = e.codigo left join produtos p on p.id = pe.produto_id
                        where ($1::int is null or e.rua = $1) group by e.codigo order by ${ORDEM_END}`, [rua]);
    return rs.map(r => ({ ...r, produtos: typeof r.produtos === 'string' ? JSON.parse(r.produtos) : r.produtos }));
  }
  // Precisa de endereço: o que a separação vai procurar numa prateleira (a mesma lógica de linhasDoPedido).
  //  - produto ligado com estoque próprio e SKU;
  //  - componente de um kit ligado sem endereço próprio (filme da caixa de película, acessório do kit), mesmo desligado:
  //    é nele que a separação pega;
  //  - caixa de película e outros kits virtuais nunca (são pegos no filme / nos componentes); cópia de anúncio vale pela caixa principal;
  //  - filme cuja caixa principal tem endereço próprio fica coberto por ela.
  // Usada pela lista "Sem endereço", pelo Início e pelos Indicadores (o número é sempre o mesmo).
  // Sem estoque (03/12/2026, decisão 0022): produto com saldo 0 (ou menos) no último cálculo do Comprar (tabela ritmo, a cada 30 min)
  // vem marcado semEstoque: a lista mostra à parte e o número do Início/Indicadores não conta (não há o que guardar). Sem saldo
  // guardado (produto sem venda em 12 meses), conta como com estoque. ultimo: de onde saiu quando o saldo zerou (para voltar ao mesmo lugar).
  async function precisamEndereco() {
    const ps = await produtos("where situacao not in ('I','E')"), cn = await canonMapa();
    const comEnd = new Set((await q('select distinct produto_id from produto_enderecos')).map(r => r.produto_id));
    const porId = new Map(ps.map(p => [p.id, p])), por = new Map(); // id -> kit ligado que leva ao produto (null = ligado ele mesmo)
    for (const p of ps) {
      if (virtual(p)) {
        if (!p.visivel) continue;
        const pp = cn.principal.get(p.id) || p; // cópia de anúncio: vale o endereço da caixa principal
        if (comEnd.has(pp.id)) continue; // kit guardado inteiro: a separação pega o kit
        for (const c of p.componentes) { const f = porId.get(String(c.id)); if (f && !virtual(f) && !por.has(f.id)) por.set(f.id, pp); }
      } else if (p.visivel) {
        const cx = cn.caixaDoFilme.get(p.id);
        if (!(cx && comEnd.has(cx.id))) por.set(p.id, null);
      }
    }
    const out = [];
    for (const [id, kit] of por) {
      const p = porId.get(id); if (!p || !String(p.codigo || '').trim() || comEnd.has(id)) continue;
      const c = virtual(p) ? null : cn.caixaDoFilme.get(String(p.id)), pk = c ? { qtd: c.qtd, kit: c.kit, nome: c.nome, id: c.id } : null; // = packDe, sem reler o mapa
      out.push({ id: p.id, codigo: p.codigo, nome: pk ? pk.nome : p.nome, nomeFilme: pk ? p.nome : undefined, pack: pk,
        ligado: !!p.visivel, kit: kit && !p.visivel ? kit.codigo : '' });
    }
    const saldo = new Map((await q('select produto_id, saldo from ritmo where saldo is not null')).map(r => [r.produto_id, Number(r.saldo)]));
    const ult = await ultimosLugares(q, out.map(x => x.id));
    out.forEach(x => { x.semEstoque = saldo.has(x.id) && saldo.get(x.id) <= 0; x.ultimo = (ult.get(x.id) || {}).endereco || ''; x.ultimoLivre = !!(ult.get(x.id) || {}).livre; });
    return out.sort((a, b) => a.codigo.localeCompare(b.codigo));
  }
  // Último lugar do produto, quando ele saiu da prateleira porque o saldo zerou no Bling (a última mudança dele foi essa):
  // { endereco, livre } (livre = a prateleira está vazia agora e pode ser sugerida de novo).
  async function ultimosLugares(qq, ids) {
    const out = new Map(); if (!ids.length) return out;
    const rs = await qq(`select * from (select distinct on (produto_id) produto_id, endereco, acao, obs from endereco_historico
                           where produto_id = any($1::text[]) and acao in ('GUARDOU','TIROU') order by produto_id, id desc) u
                         where acao='TIROU' and obs like 'saldo zerado%'`, [ids.map(String)]);
    if (!rs.length) return out;
    const livres = new Set((await qq(`select e.codigo from enderecos e where e.codigo = any($1::text[])
                                       and not exists (select 1 from produto_enderecos pe where pe.endereco = e.codigo)`, [rs.map(r => r.endereco)])).map(r => r.codigo));
    rs.forEach(r => out.set(r.produto_id, { endereco: r.endereco, livre: livres.has(r.endereco) }));
    return out;
  }
  // Lugares livres para guardar, do mais perto ao mais longe da bancada (03/12/2026). A distância é a mesma conta da rota da
  // separação (tela: RT/geoRota): as bancadas ficam na entrada da Rua 3; andar de uma rua para a outra pelo corredor da frente
  // (3,20 m por rua) e entrar na rua até a profundidade (1,80 m por prateleira).
  //  1º as prateleiras vazias (código sem letra, ex. R3-LA-P1-2);
  //  depois as posições livres de prateleiras divididas, já com a letra (ex. R3-LA-P1-2C). Prateleira com produto sem posição
  //  marcada não entra (não dá para saber que lado está livre).
  const ROTA_END = { BAIA: 1.8, PASSO: 0.8 * 2 + 1.6, RUA_BANC: 3 };
  // distância andando da bancada até a frente do endereço ({rua, prof}), em metros, pelas ruas que existem no mapa
  function distBancada(ruasDe) {
    const ruas = [...new Set(ruasDe.map(Number))].sort((a, b) => a - b);
    const rb = ruas.includes(ROTA_END.RUA_BANC) ? ROTA_END.RUA_BANC : ruas[Math.min(ruas.length - 1, 2)];
    const xr = r => { const i = ruas.indexOf(Number(r)); return (i < 0 ? ruas.length : i) * ROTA_END.PASSO; };
    return r => Math.abs(xr(r.rua) - xr(rb)) + (Number(r.prof) - 0.5) * ROTA_END.BAIA;
  }
  // dist: a conta acima; dists: a distância de cada endereço do mapa, do mais perto ao mais longe (Indicadores › curva ABC)
  async function geoBancada(qq = q) {
    const rs = await qq('select rua, prof from enderecos'), dist = distBancada(rs.map(r => r.rua));
    return { dist, dists: rs.map(dist).sort((a, b) => a - b) };
  }
  // "Trocar de lugar": cada produto A longe ganha o lugar livre mais perto da bancada (um diferente para cada um, quem mais sai
  // escolhe primeiro), só se ele ficar dentro do "perto" (limite dos A): um lugar só um pouco mais perto deixaria o produto longe
  // e ele voltaria para a lista (04/12/2026). Sem lugar livre perto: sem sugestão. Até 10 produtos.
  async function trocarDeLugar(longe, geo, limite) {
    if (!longe.length) return [];
    const livres = (await prateleirasVazias(q, 60)).map(c => ({ c, d: (e => e ? geo.dist(e) : Infinity)(lerEndereco(c)) }));
    return longe.slice(0, 10).map(x => {
      const i = livres.findIndex(l => l.d < x.dist - 0.05 && (limite === null || limite === undefined || l.d <= limite + 0.05)), l = i >= 0 ? livres.splice(i, 1)[0] : null;
      return { id: x.id, codigo: x.codigo, nome: x.nome, qtd: x.qtd, porCaixa: x.porCaixa || 0, endereco: x.endereco, dist: x.dist,
        sugestao: l ? l.c : '', distSugestao: l ? Math.round(l.d * 10) / 10 : null };
    });
  }
  async function prateleirasVazias(qq = q, n = 60) {
    const rs = await qq(`select e.codigo, e.rua, e.lado, e.prof, e.nivel, e.posicoes, count(pe.produto_id)::int as n,
                                count(pe.produto_id) filter (where pe.metade = '')::int as sem_pos,
                                coalesce(string_agg(nullif(pe.metade, ''), ''), '') as letras
                         from enderecos e left join produto_enderecos pe on pe.endereco = e.codigo group by e.codigo`);
    const dist = distBancada(rs.map(r => r.rua));
    const ord = (a, b) => dist(a) - dist(b) || Number(a.prof) - Number(b.prof) || String(a.lado).localeCompare(String(b.lado)) || Number(a.nivel) - Number(b.nivel);
    const vazias = rs.filter(r => !r.n).sort(ord).map(r => r.codigo);
    const posicoes = [];
    for (const r of rs.filter(r => r.n && !r.sem_pos).sort(ord))
      for (const l of letrasAte(r.posicoes)) if (!String(r.letras).includes(l)) posicoes.push(r.codigo + l);
    return [...vazias, ...posicoes].slice(0, Math.max(1, Math.min(500, Number(n) || 60)));
  }
  // lista "Sem endereço": cada produto com um lugar livre sugerido (um diferente para cada um). Quem mais sai (ritmo do Comprar)
  // fica com o lugar mais perto da bancada.
  // Produto que volta depois de zerar fica de novo no lugar de antes, se ele ainda estiver vazio. Sem estoque: sem sugestão (não há o que guardar).
  async function semEndereco() {
    const l = await precisamEndereco(), livres = await prateleirasVazias(q, l.length);
    const rit = new Map((await q('select produto_id, por_dia from ritmo')).map(r => [r.produto_id, Number(r.por_dia) || 0]));
    const sug = new Map(), tira = c => { const i = livres.indexOf(c); if (i >= 0) livres.splice(i, 1); };
    // volta ao lugar de antes; dois que dividiam a mesma prateleira: só o primeiro fica com ela, o outro vai para um lugar livre
    const usados = new Set();
    l.forEach(p => { if (!p.semEstoque && p.ultimoLivre && !usados.has(p.ultimo)) { usados.add(p.ultimo); sug.set(p.id, p.ultimo); tira(p.ultimo); } });
    [...l].filter(p => !p.semEstoque && !sug.has(p.id)).sort((a, b) => (rit.get(b.id) || 0) - (rit.get(a.id) || 0)).forEach(p => sug.set(p.id, livres.shift() || ''));
    return l.map(p => ({ ...p, sugestao: sug.get(p.id) || '' }));
  }

  // ------------------------------------------------------------- lançamentos de estoque
  async function lancar(produto, qtd, operacao, obs) {
    let alvos;
    if (virtual(produto)) {
      const comps = await produtos('where id = any($1::text[])', [produto.componentes.map(c => String(c.id))]);
      alvos = produto.componentes.map(c => ({ p: comps.find(x => x.id === String(c.id)) || { id: String(c.id) }, q: c.q * qtd }));
    } else alvos = [{ p: produto, q: qtd }];
    const dep = await deposito(), ids = [], feitos = [];
    const corpo = (a, op, o) => ({ produto: { id: Number(a.p.id) }, deposito: { id: dep }, operacao: op, quantidade: a.q, observacoes: String(o || '').slice(0, 250),
      preco: 0, custo: 0 }); // entrada e saída sempre com valor zerado no Bling (não contam valor)
    for (const a of alvos) {
      try { const r = await bling('post', '/estoques', corpo(a, operacao, obs)); ids.push(r.data && r.data.id); feitos.push(a); }
      catch (e) {
        // kit com 2 ou mais componentes: o que já foi lançado é desfeito, para repetir depois não lançar em dobro
        const nao = [];
        for (const f of feitos) { try { await bling('post', '/estoques', corpo(f, operacao === 'S' ? 'E' : 'S', 'WMS · desfaz lançamento que falhou no meio · ' + obs)); } catch (e2) { nao.push(`${f.p.codigo || f.p.id} (${f.q})`); } }
        if (nao.length) e.message = String(e.message || e) + ` ATENÇÃO: não consegui desfazer ${nao.join(', ')} no Bling; confira o saldo antes de repetir.`;
        throw e;
      }
    }
    return ids.join(',');
  }
  async function inserirMov(m, qq = q) {
    await qq(`insert into movimentos(usuario,tipo,motivo,codigo,nome,quantidade,valor_unit,valor_total,pedido,obs,chave,bling_ids,status,erro,produto_id)
              values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [m.usuario || '', m.tipo, m.motivo || '', m.codigo || '', m.nome || '', m.quantidade || 0, m.valorUnit || 0, m.valorTotal || 0,
       m.pedido || '', m.obs || '', m.chave || '', m.blingIds || '', m.status || '', m.erro || '', m.produtoId || '']);
  }
  // Lançamento direto (admin, ou entrada com "direto") gravado como LANCANDO antes de ir ao Bling (29/12/2026): se a função cair no
  // meio, ele aparece em Aprovações › Erros para resolver como interrompido. Erro em que o Bling pode ter lançado (5xx, sem resposta)
  // volta marcado como incerto: a tela guarda o código do envio e repetir não lança de novo.
  async function lancarRegistrado(mov, p, qtd, op, obsBling, explicar) {
    const id = (await q(`insert into movimentos(usuario,tipo,motivo,codigo,nome,quantidade,valor_unit,valor_total,pedido,obs,chave,bling_ids,status,erro,produto_id,lancando_em)
              values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,'','','LANCANDO','',$11,now()) returning id`,
      [mov.usuario || '', mov.tipo, mov.motivo || '', mov.codigo || '', mov.nome || '', mov.quantidade || 0, mov.valorUnit || 0, mov.valorTotal || 0, mov.pedido || '', mov.obs || '', mov.produtoId || '']))[0].id;
    try { const ids = await lancar(p, qtd, op, obsBling); await q("update movimentos set status='OK', bling_ids=$2 where id=$1", [id, ids]); return ids; }
    catch (e) {
      const msg = explicar ? await explicarSaldo(p, qtd, String(e.message || e)) : String(e.message || e);
      await q("update movimentos set status='ERRO', erro=$2 where id=$1", [id, msg]);
      throw comIncerto(msg);
    }
  }
  // Operador: saída e entrada ficam esperando um administrador aprovar (Aprovações); só então vão para o Bling.
  async function movPendente(u, mov) {
    await inserirMov({ ...mov, status: 'PENDENTE' });
    return { ok: true, pendente: true, codigo: mov.codigo, nome: mov.nome, quantidade: mov.quantidade };
  }
  // Bling recusou por "Saldo insuficiente": lê o saldo de novo e explica (quanto tem no depósito do WMS, quanto está
  // reservado para pedidos em aberto e quanto há em outros depósitos). Kit: olha os componentes.
  async function explicarSaldo(p, qtd, msg) {
    if (!/saldo insuficiente/i.test(String(msg))) return msg;
    try {
      const alvos = virtual(p) ? (await produtos('where id = any($1::text[])', [p.componentes.map(c => String(c.id))])).map(x => ({ p: x, q: qtd * Number((p.componentes.find(c => String(c.id) === x.id) || {}).q || 1) })) : [{ p, q: qtd }];
      const dep = await deposito(), partes = [];
      for (const a of alvos) {
        const d = ((await bling('get', '/estoques/saldos?idsProdutos[]=' + a.p.id)).data || [])[0] || {};
        const noDep = (d.depositos || []).find(x => Number(x.id) === dep) || {};
        const fis = Number(noDep.saldoFisico ?? d.saldoFisicoTotal ?? 0), vir = noDep.saldoVirtual ?? d.saldoVirtualTotal, tot = Number(d.saldoFisicoTotal ?? fis);
        let t = `tentou tirar ${a.q} de ${a.p.codigo}, mas o Bling tem agora ${fis} no depósito do WMS`;
        if (vir !== undefined && vir !== null && Number(vir) < fis) t += ` (${fis - Number(vir)} reservados para pedidos de venda em aberto; livres: ${Math.max(0, Number(vir))})`;
        if (tot !== fis) t += `; somando os outros depósitos, ${tot}`;
        partes.push(t);
      }
      // o aviso do kit que não conseguiu desfazer fica (é ele que marca o erro como incerto)
      return 'Saldo insuficiente no Bling: ' + partes.join(' · ') + '.' + ((String(msg).match(/ ATENÇÃO: não consegui desfazer.*$/) || [''])[0]);
    } catch (e) { return msg; }
  }
  async function saida(u, d) {
    const qtd = Math.round(Number(d.quantidade));
    if (!(qtd > 0 && qtd <= 10000)) erro('Quantidade inválida.');
    if (!MOTIVOS.includes(d.motivo)) erro('Escolha um motivo.');
    if (d.motivo === 'Outro' && !String(d.obs || '').trim()) erro('Explique o motivo em "Observação".');
    const p = (await produtos('where id=$1', [String(d.produtoId)]))[0];
    if (!p) erro('Produto não encontrado. Sincronize os produtos.');
    const obs = 'WMS · ' + d.motivo + ' · ' + u.nome + (d.obs ? ' · ' + d.obs : '');
    const vu = await valorDe(p);
    const mov = { usuario: u.nome, tipo: 'SAIDA', motivo: d.motivo, codigo: p.codigo, nome: p.nome, quantidade: qtd, valorUnit: vu, valorTotal: r2(vu * qtd), obs: d.obs || '', produtoId: p.id };
    await conferirLivre(u, p, qtd); // o Bling recusaria (saldo reservado para pedidos de venda): avisa já, antes de ir para Aprovações
    if (!u.admin) return movPendente(u, mov); // saída de operador vai SEMPRE para Aprovações, mesmo com "Lançar direto" (decisão 0017)
    await lancarRegistrado(mov, p, qtd, 'S', obs, true);
    return { ok: true, codigo: p.codigo, nome: p.nome, quantidade: qtd };
  }
  // ------------------------------------------------------------- estoque manual (admin): entrada e acerto de saldo
  // Saldo físico do produto no Bling (no depósito do WMS). Kit virtual não tem saldo próprio: o Bling calcula pelos componentes.
  async function saldoInfo(p) {
    const d = ((await bling('get', '/estoques/saldos?idsProdutos[]=' + p.id)).data || [])[0] || {};
    const dep = await deposito(), noDep = (d.depositos || []).find(x => Number(x.id) === dep);
    const fisico = noDep ? Number(noDep.saldoFisico) : Number(d.saldoFisicoTotal || 0);
    const v = noDep ? noDep.saldoVirtual : d.saldoVirtualTotal;
    return { fisico, livre: v === undefined || v === null ? fisico : Math.max(0, Math.min(fisico, Number(v))) };
  }
  const saldoDe = async p => (await saldoInfo(p)).fisico;
  // Saída: a quantidade cabe no saldo LIVRE do Bling (físico menos o reservado para pedidos de venda)? Se não, recusa na hora,
  // em vez de ir para Aprovações e o Bling recusar depois. Kit virtual: confere cada componente × quantidade.
  // Quem não tem a permissão "saldo" (contagem cega) recebe a mensagem sem números. Sem conseguir ler o Bling, segue (o Bling decide).
  async function conferirLivre(u, p, qtd) {
    let alvos;
    try {
      if (virtual(p)) {
        const comps = await produtos('where id = any($1::text[])', [p.componentes.map(c => String(c.id))]);
        alvos = p.componentes.map(c => ({ p: comps.find(y => y.id === String(c.id)) || { id: String(c.id), codigo: String(c.id) }, q: qtd * Number(c.q || 1) }));
      } else alvos = [{ p, q: qtd }];
      for (const a of alvos) a.si = await saldoInfo(a.p);
    } catch (e) { return; }
    const falta = alvos.filter(a => a.q > a.si.livre);
    if (!falta.length) return;
    const reservado = falta.some(a => a.si.fisico > a.si.livre);
    if (!pode(u, 'saldo')) erro(reservado ? 'O Bling não deixa tirar agora: há pedidos de venda reservando este produto.'
      : 'O Bling não tem essa quantidade deste produto agora. Confira com um administrador.');
    erro('O Bling não deixa tirar agora: ' + falta.map(a => `${a.p.codigo || a.p.id} tem ${a.si.livre} ${a.si.livre === 1 ? 'livre' : 'livres'}`
      + (a.si.fisico > a.si.livre ? ` (${a.si.fisico - a.si.livre} reservados para pedidos de venda)` : '') + ` e a saída pede ${a.q}`).join(' · ') + '.');
  }
  // Mensagem de erro do Bling para quem não pode ver o saldo: tira os números do "Saldo insuficiente" (contagem cega)
  const erroSemSaldo = (u, t) => !t || pode(u, 'saldo') || !/saldo insuficiente/i.test(t) ? t
    : 'Saldo insuficiente no Bling: ' + (/reservad/i.test(t) ? 'havia pedidos de venda reservando este produto.' : 'o Bling não tinha essa quantidade livre.');
  // Também diz à tela o caso do lançamento, para o X explicar o certo (03/12/2026): incerto = o Bling pode ter lançado mesmo com
  // o erro; preso = parado em LANCANDO há mais de 5 min (a função caiu no meio); caso = de onde veio (acerto, brinde, recebimento).
  const situacaoMov = m => ({
    ...(m.status === 'ERRO' ? { incerto: ERRO_INCERTO.test(String(m.erro || '')) } : {}),
    ...(m.status === 'LANCANDO' ? { preso: agora().getTime() - new Date(m.lancando_em || m.data).getTime() > PRESO_MIN * 60000 } : {}),
    caso: m.tipo === 'BRINDE' ? 'brinde' : m.tipo === 'ACERTO' ? 'acerto' : m.tipo === 'ENTRADA' && m.motivo === MOTIVOS_ENTRADA[0] && /^NF /.test(String(m.obs || '')) ? 'receb' : '' });
  const semSaldoNaLista = (u, l) => l.map(m => ({ ...m, ...situacaoMov(m), ...(m.erro ? { erro: erroSemSaldo(u, m.erro) } : {}) }));
  async function produtoPorId(id) {
    const p = (await produtos('where id=$1', [String(id || '')]))[0];
    if (!p) erro('Produto não encontrado. Sincronize os produtos.'); return p;
  }
  async function saldoProduto(d) {
    const p = await produtoPorId(d.produtoId);
    if (virtual(p)) {
      const comps = await produtos('where id = any($1::text[])', [p.componentes.map(c => String(c.id))]);
      // caixa de película: quantas caixas inteiras os componentes fecham (ex.: 600 filmes / 50 = 12 caixas)
      const cs = [];
      for (const c of p.componentes) { const x = comps.find(y => y.id === String(c.id)) || { id: String(c.id) };
        const si = await saldoInfo(x); cs.push({ id: String(c.id), codigo: x.codigo || '', nome: x.nome || String(c.id), q: Number(c.q), saldo: si.fisico, livre: si.livre }); }
      const cabe = k => Math.max(0, Math.min(...cs.map(c => c.q > 0 ? Math.floor(c[k] / c.q) : Infinity)));
      return { kit: true, saldo: cabe('saldo'), livre: cabe('livre'), componentes: cs };
    }
    const si = await saldoInfo(p);
    return { kit: false, saldo: si.fisico, livre: si.livre };
  }
  // Entrada: soma no Bling (kit virtual: entra nos componentes × quantidade, como a baixa)
  async function entrada(u, d) {
    const qtd = Math.round(Number(d.quantidade));
    if (!(qtd > 0 && qtd <= 100000)) erro('Quantidade inválida.');
    if (!MOTIVOS_ENTRADA.includes(d.motivo)) erro('Escolha um motivo.');
    if (d.motivo === 'Outro' && !String(d.obs || '').trim()) erro('Explique o motivo em "Observação".');
    const p = await produtoPorId(d.produtoId), vu = await valorDe(p);
    const obs = 'WMS · Entrada · ' + d.motivo + ' · ' + u.nome + (d.obs ? ' · ' + d.obs : '');
    const mov = { usuario: u.nome, tipo: 'ENTRADA', motivo: d.motivo, codigo: p.codigo, nome: p.nome, quantidade: qtd, valorUnit: vu, valorTotal: r2(vu * qtd), obs: d.obs || '', produtoId: p.id };
    if (!pode(u, 'direto')) return movPendente(u, mov);
    await lancarRegistrado(mov, p, qtd, 'E', obs, false);
    return { ok: true, codigo: p.codigo, quantidade: qtd };
  }
  // Acerto: a pessoa informa o total certo; o WMS lança só a diferença (entrada ou saída), como na contagem.
  // Se o saldo do Bling mudou desde que a tela mostrou (venda no meio), recusa para não apagar a venda.
  async function acertarSaldo(u, d) {
    const novo = Math.round(Number(d.saldo));
    if (!(novo >= 0 && novo <= 1000000) || String(d.saldo ?? '').trim() === '') erro('Informe o saldo certo (0 ou mais).');
    const p = await produtoPorId(d.produtoId);
    if (virtual(p)) erro('Esta caixa (ou conjunto) não tem saldo próprio: acerte o saldo dos filmes ou das peças que formam ela.');
    const atual = await saldoDe(p);
    if (d.saldoVisto !== undefined && d.saldoVisto !== null && Number(d.saldoVisto) !== atual)
      erro(`O saldo no Bling mudou de ${Number(d.saldoVisto)} para ${atual} enquanto você digitava (venda ou outra baixa). Confira e tente de novo.`);
    const dif = novo - atual;
    if (!dif) { await acertoComoContagem(u, p, atual, novo, ''); return { ok: true, codigo: p.codigo, diferenca: 0, saldo: atual }; }
    // o acerto muda o estoque oficial na hora: pede o motivo (depois dá para saber por que o saldo mudou)
    const motivo = MOTIVOS_ACERTO.includes(d.motivo) ? d.motivo : '', extra = String(d.obs || '').trim();
    if (!motivo) erro('Escolha o motivo do acerto.');
    if (motivo === 'Outro' && !extra) erro('Explique o motivo do acerto na observação.');
    const txt = (motivo === 'Outro' ? '' : motivo) + (extra ? (motivo === 'Outro' ? '' : ' · ') + extra : '');
    const obs = 'WMS · Acerto de saldo · ' + u.nome + ' · de ' + atual + ' para ' + novo + ' · ' + txt;
    const mov = { usuario: u.nome, tipo: 'ACERTO', motivo: dif > 0 ? 'Acerto de saldo (+)' : 'Acerto de saldo (-)', codigo: p.codigo, nome: p.nome,
      quantidade: dif, valorUnit: p.valor, valorTotal: r2(p.valor * dif), obs: 'de ' + atual + ' para ' + novo + ' · ' + txt };
    try { mov.blingIds = await lancar(p, Math.abs(dif), dif > 0 ? 'E' : 'S', obs); mov.status = 'OK'; }
    catch (e) { mov.status = 'ERRO'; mov.erro = String(e.message || e); }
    await inserirMov(mov);
    if (mov.status !== 'OK') erro(mov.erro);
    // o acerto já entrou no Bling: um erro aqui (banco) não pode virar "deu erro" na tela, senão a pessoa acha que não lançou
    try { await acertoComoContagem(u, p, atual, novo, txt); } catch (e) { console.error('acertoComoContagem', p.codigo, e); }
    return { ok: true, codigo: p.codigo, diferenca: dif, saldo: novo };
  }
  const MOTIVOS_ACERTO = ['Inventário / conferência', 'Avaria achada', 'Erro de lançamento', 'Outro'];
  // O acerto vale como contagem do produto: quem acerta conferiu a quantidade. Fica no histórico de contagens (status ACERTO,
  // já lançado; igual ao Bling = OK) e o produto vai para o fim da fila da contagem cíclica (sai da recontagem e do "faltou").
  // A contagem do produto que esperava aprovação sai de Aprovações (substituída pelo acerto): o saldo já foi acertado, e aprovar
  // depois daria "já foi acertado" (e mandar recontar não faria nada, porque o acerto é a contagem mais nova).
  async function acertoComoContagem(u, p, atual, novo, obs) {
    const dif = novo - atual;
    await tx(async qq => {
      await travar(qq, 401); // a mesma trava do decidir e da contagem
      await qq("update contagens set status='SUBSTITUIDO', decidido_por=$2, decidido_em=now(), obs=trim(both ' · ' from obs || ' · ' || $3) where codigo=$1 and status='PENDENTE'",
        [p.codigo, u.nome, 'substituída pelo acerto de saldo de ' + u.nome]);
      await qq(`insert into contagens(id,usuario,codigo,nome,saldo_bling,contado,diferenca,valor_dif,status,decidido_por,decidido_em,obs,origem)
               values($1,$2,$3,$4,$5,$6,$7,$8,$9,$2,now(),$10,'ACERTO')`,
        [hoje() + '-' + uuid().replace(/-/g, ''), u.nome, p.codigo, p.nome, atual, novo, dif, r2(dif * p.valor), dif ? 'ACERTO' : 'OK', obs]);
    });
    await q('update produtos set ultima_contagem=now() where id=$1', [p.id]);
  }
  // Históricos (entradas, saídas, contagens): "Ver mais" até HIST_MAX linhas; total_lista = quantas o período tem ao todo ("mostrando N de M")
  const HIST_MAX = 1000;
  // Busca por produto nos históricos de saídas e de entradas/acertos (04/12/2026): cada palavra digitada tem que aparecer no SKU
  // ou no nome, sem diferença de maiúscula nem de acento. Vazio = todos. O "mostrando N de M" conta só os achados.
  // (as maiúsculas com acento entram também: com o idioma "C" do banco, o lower() não mexe nelas)
  const SEM_ACENTO_SQL = c => `translate(lower(${c}), 'áàâãäéèêëíìîïóòôõöúùûüçñÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇÑ', 'aaaaaeeeeiiiiooooouuuucnaaaaaeeeeiiiiooooouuuucn')`;
  const palavrasBusca = t => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)
    .map(w => '%' + w.slice(0, 60).replace(/[\\%_]/g, m => '\\' + m) + '%');
  const sqlBuscaProduto = i => `${SEM_ACENTO_SQL(`coalesce(codigo, '') || ' ' || coalesce(nome, '')`)} like all($${i}::text[])`;
  const ultimosEstoque = async (u, d = {}) => semSaldoNaLista(u, await q(`select id, data, usuario, tipo, motivo, codigo, nome, quantidade, status, erro, obs, resolvido_por, resolvido_em, lancando_em, count(*) over() as total_lista from movimentos
                                  where tipo = any($1::text[]) and ($3::boolean or usuario=$4)
                                    and ($5::text = '' or data >= case when $5 = 'hoje' then date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
                                                                      else now() - make_interval(days => $5::int) end)
                                    and ${sqlFaixa('data', 6, 7)} and ${sqlBuscaProduto(8)}
                                  order by id desc limit $2`,
                                  (fx => [d.soEntradas ? ['ENTRADA'] : ['ENTRADA', 'ACERTO'], Math.min(HIST_MAX, Math.max(1, Number(d.limite) || 10)), !!u.admin, u.nome,
                                   fx ? '' : perPronto(d), fx ? fx.de : null, fx ? fx.ate : null, palavrasBusca(d.termo)])(faixaDias(d))));

  // Histórico de contagens: admin (ou quem aprova) vê de todos; operador, só as suas. Sem a permissão "saldo", vai sem o saldo do Bling e sem a diferença (contagem cega).
  async function historicoContagens(u, d = {}) {
    const fx = faixaDias(d), per = fx ? '' : perPronto(d); // a faixa escolhida vale mais que o período pronto
    const rs = await q(`select data, usuario, codigo, nome, saldo_bling, contado, diferenca, status, decidido_por, obs, motivo_decisao, ${ORIGEM_SQL} as origem, count(*) over() as total_lista from contagens
                        where ($1::boolean or usuario=$2)
                          and ($4::text = '' or data >= case when $4 = 'hoje' then date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
                                                            else now() - make_interval(days => $4::int) end)
                          and ${sqlFaixa('data', 5, 6)}
                        order by data desc limit $3`, [pode(u, 'aprov'), u.nome, Math.min(HIST_MAX, Math.max(1, Number(d.limite) || 15)), per, fx ? fx.de : null, fx ? fx.ate : null]);
    const ver = pode(u, 'saldo');
    // motivo: por que o admin mandou recontar (Aprovações › Recontar); origem: DIA, RECONTAGEM, FALTOU, PRODUTOS ou ACERTO
    return rs.map(r => ({ data: r.data, usuario: r.usuario, codigo: r.codigo, nome: r.nome, contado: Number(r.contado), status: r.status, decididoPor: r.decidido_por || '', obs: r.obs || '',
      motivo: r.motivo_decisao || '', origem: r.origem || '', total_lista: Number(r.total_lista) || 0,
      ...(ver ? { saldoBling: Number(r.saldo_bling), diferenca: Number(r.diferenca) } : {}) }));
  }
  // Histórico de saídas (saída rápida e brinde do Checkout). Admin vê as de todos; operador, só as suas.
  const minhasSaidas = async (u, d = {}) => semSaldoNaLista(u, await q(`select id, data, usuario, tipo, motivo, codigo, nome, quantidade, status, erro, obs, pedido, resolvido_por, resolvido_em, lancando_em, count(*) over() as total_lista from movimentos
                               where tipo in ('SAIDA','BRINDE') and ($1::boolean or usuario=$2)
                                 and ($4::text = '' or data >= case when $4 = 'hoje' then date_trunc('day', now() at time zone 'America/Sao_Paulo') at time zone 'America/Sao_Paulo'
                                                                   else now() - make_interval(days => $4::int) end)
                                 and ${sqlFaixa('data', 5, 6)} and ${sqlBuscaProduto(7)}
                               order by id desc limit $3`,
                               (fx => [!!u.admin && !d.minhas, u.nome, Math.min(HIST_MAX, Math.max(1, Number(d.limite) || 8)),
                                fx ? '' : perPronto(d), fx ? fx.de : null, fx ? fx.ate : null, palavrasBusca(d.termo)])(faixaDias(d))));

  // ------------------------------------------------------------- separação de pedidos (Fase 2)
  // O WMS puxa do Bling os pedidos nas situações que o admin marcou como "a separar".
  // Cada item vira uma linha por produto físico (kit virtual vira os componentes). Para separar uma linha
  // é preciso bipar a etiqueta de um endereço do produto e depois o próprio produto.
  // O Checkout (extensão) só libera a conferência de pedido SEPARADO.
  const plural = (n, um, varios) => `${n} ${Number(n) === 1 ? um : varios}`;
  const nomeCliente = c => String(c || '').replace(/\s+\(?[\d.\-\/]{11,18}\)?\s*$/, '').replace(/^\(?\d[\d.\-\/]{7,17}\)?\s+(?=\D)/, '').trim() || String(c || ''); // CPF/CNPJ no fim, ou o CNPJ do MEI na frente
  // transportadora curta para a notificação (a tela tem a mesma regra em transpCurta)
  function transpCurta(t, cliente) {
    const n = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    let ps = String(t || '').split(/\s*·\s*/).map(x => x.trim()).filter(Boolean);
    if (cliente) ps = ps.filter(x => n(x) !== n(cliente));
    if (!ps.length) return '';
    // Melhor Envio: o Bling manda "MELHOR ENVIO · <serviço>"; o serviço diz a transportadora (éFácil = Latam; PAC/SEDEX = Correios; e-commerce/Amanhã = Azul; .Package/.Com = Jadlog)
    if (ps.length === 1 && /^[eé]\s*f[aá]cil$/i.test(ps[0])) return 'Latam'; // o Bling às vezes manda só o serviço, sem 'MELHOR ENVIO ·' (18/12/2026)
    if (/melhor ?envio/i.test(ps[0]) && ps.length > 1) { const rest = ps.slice(1).join(' · ');
      if (/latam|[eé]\s*f[aá]cil/i.test(rest)) return 'Latam'; // só o nome (éFácil é o serviço, não interessa na tela)
      if (/correios|\bpac\b|sedex|mini ?envios?/i.test(rest)) return transpCurta('Correios · ' + rest);
      if (/azul|amanh[aã]|e-?commerce/i.test(rest)) return transpCurta('Azul · ' + rest.replace(/azul( cargo)?( express)?/i, '').trim());
      if (/\bstandard\b/i.test(rest)) return 'J&T'; // Melhor Envio: o serviço Standard é a J&T (08/12/2026)
      if (/jadlog|package|\.com\b/i.test(rest)) return 'Jadlog · ' + rest.replace(/jadlog/i, '').trim();
      if (/loggi/i.test(rest)) return 'Loggi';
      ps = ['Melhor Envio', ...ps.slice(1)]; }
    const tudo = ps.join(' ');
    // entrega na cidade / em mãos (05/12/2026): sem logística no Bling, vem da FORMA DE ENVIO da planilha ("cidade", "em mãos")
    const loc = transpLocalDe(tudo); if (loc) return loc;
    const servCorreios = s => /sedex\s*10/i.test(s) ? 'SEDEX 10' : /sedex\s*12/i.test(s) ? 'SEDEX 12' : /sedex/i.test(s) ? 'SEDEX' : /mini\s*envio/i.test(s) ? 'Mini Envios' : /\bpac\b/i.test(s) ? 'PAC' : '';
    // só o serviço dos Correios, sem o nome (ex.: "SEDEX CONTRATO AG", "PAC CONTRATO AG"): também é Correios
    if (/correios/i.test(ps[0]) || ps.every(x => /\b(pac|sedex|mini ?envios?)\b/i.test(x))) { const sv = servCorreios(tudo); return sv ? 'Correios · ' + sv : 'Correios'; }
    // J&T: o Bling manda "J&T EXPRESS BRAZIL LTDA. · Standard"; fica só "J&T"
    if (/\bj\s*&\s*t\b|\bj\s*and\s*t\b/i.test(tudo)) return 'J&T';
    // Expresso São Miguel: o Bling manda "EXPRESSO SAO MIGUEL S/A"; fica só "São Miguel"
    if (/s[ãa]o\s+miguel/i.test(tudo)) return 'São Miguel';
    if (/\bazul\b/i.test(ps[0])) { const rest = ps.slice(1).join(' '), sv = /e-?commerce/i.test(rest) ? 'e-commerce' : /express/i.test(rest) ? 'Express' : rest; return sv ? 'Azul · ' + sv : 'Azul'; }
    // resto: tira repetição e deixa em letras normais quando vem tudo em MAIÚSCULAS
    const bonito = x => x === x.toUpperCase() && /[A-Z]{4}/.test(x) ? x.toLowerCase().replace(/(^|\s)\S/g, c => c.toUpperCase()).replace(/\b(Pac|Sedex)\b/g, m => m.toUpperCase()) : x;
    return [...new Set(ps.map(bonito))].join(' · ');
  }
  // "Cidade" / "Em mãos" (a tela tem a mesma regra): não tem etiqueta de envio, DANFE nem horário de coleta
  function transpLocalDe(t) { const x = String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    return /\bem maos?\b|\bmaos\b/.test(x) ? 'Cidade' : /\bcidade\b/.test(x) ? 'Cidade' : ''; }
  const ehLocal = x => !!transpLocalDe(x && typeof x === 'object' ? x.transportadora : x);
  // família da transportadora (filtro da Separação e transportadoras de cada usuário). A tela tem a mesma regra em grupoTransp.
  const grupoTransp = (t, cli) => { const c = transpCurta(t, cli); if (!c) return 'Sem transportadora'; const g = c.split(' · ')[0].trim();
    return /shopee/i.test(g) ? 'Shopee' : /mercado/i.test(g) ? 'Mercado Livre' : /braspress/i.test(g) ? 'Braspress' : g; };
  // usuário com transportadoras escolhidas pelo admin vê só os pedidos delas (null = todas)
  const veTransp = (u, t, cli) => !u || !Array.isArray(u.transp) || !u.transp.length || u.transp.includes(grupoTransp(t, cli));
  const soDoUsuario = (u, ps) => ps.filter(p => veTransp(u, p.transportadora, p.cliente));
  const TRANSP_PADRAO = ['Correios', 'Azul', 'Shopee', 'Mercado Livre', 'Braspress', 'Sem transportadora'];
  async function gruposTransp() {
    const rs = await q("select distinct transportadora, numero_loja, cliente from separacoes where criado_em > now() - interval '180 days'");
    const g = new Set(TRANSP_PADRAO); for (const r of rs) g.add(grupoTransp(transpMarket(r.transportadora, r.numero_loja), r.cliente));
    return [...g].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }
  const SEM_PERMISSAO = 'O app do Bling ainda não pode ler pedidos de venda. Na Área do Integrador do Bling, ligue o escopo "Pedidos de Venda" no app "WMS Smart Shield" e depois toque em Reconectar ao Bling (Administração › Integrações).';
  const comPermissao = async fn => { try { return await fn(); } catch (e) { if (/^Bling 403/.test(String(e.message))) erro(SEM_PERMISSAO); throw e; } };
  const lista = v => Array.isArray(v) ? v : JSON.parse(v || '[]');
  const objeto = v => v && typeof v === 'object' ? v : JSON.parse(v || '{}');
  const chaveLinha = l => l.produtoId || 'X:' + l.codigo;
  // Situações padrão dos pedidos de venda no Bling. Usadas quando o app não pode ler a lista de situações
  // (o escopo que lê situações também permite alterá-las, e o WMS não precisa disso).
  const SITUACOES_PADRAO = { 6: 'Em aberto', 9: 'Atendido', 12: 'Cancelado', 15: 'Em andamento', 18: 'Venda Agenciada', 21: 'Em digitação', 24: 'Verificado' };
  async function situacoesVenda() {
    const escolhidas = JSON.parse((await cfgGet('SEP_SITUACOES')) || '[]').map(String);
    try { return await situacoesDoBling(escolhidas); }
    catch (e) {
      if (!/^Bling 40[134]/.test(String(e.message))) throw e;
      // sem acesso à lista: padrão do Bling + as situações que aparecem nos pedidos recentes
      // nomes das situações criadas na conta (config SEP_NOMES, {id: nome}), lidos uma vez da tela do Bling
      const ids = new Map(Object.entries({ ...SITUACOES_PADRAO, ...JSON.parse((await cfgGet('SEP_NOMES')) || '{}') }));
      const recentes = await comPermissao(async () => (await bling('get', '/pedidos/vendas?pagina=1&limite=100')).data || []);
      recentes.forEach(p => { const id = String((p.situacao && p.situacao.id) || ''); if (id && !ids.has(id)) ids.set(id, 'Situação ' + id); });
      escolhidas.forEach(id => { if (!ids.has(id)) ids.set(id, 'Situação ' + id); });
      return [...ids].map(([id, nome]) => ({ id, nome, cor: '', escolhida: escolhidas.includes(id), semNome: /^Situação \d/.test(nome) }));
    }
  }
  async function situacoesDoBling(escolhidas) {
    {
      const mods = (await bling('get', '/situacoes/modulos')).data || [];
      const m = mods.find(x => /^vendas$/i.test(String(x.nome || '').trim())) || mods.find(x => /venda/i.test(x.nome || '') && !/devolu|compra/i.test(x.nome || ''));
      if (!m) erro('Não achei o módulo de Vendas nas situações do Bling.');
      const ss = (await bling('get', '/situacoes/modulos/' + m.id)).data || [];
      return ss.map(x => ({ id: String(x.id), nome: String(x.nome || ''), cor: String(x.cor || ''), escolhida: escolhidas.includes(String(x.id)) }));
    }
  }
  async function salvarSituacoes(d) {
    const ids = (Array.isArray(d.ids) ? d.ids : []).map(String).filter(x => /^\d+$/.test(x)).slice(0, 20);
    await cfgSet('SEP_SITUACOES', JSON.stringify(ids));
    if (d.dias !== undefined) await cfgSet('SEP_DIAS', Math.min(60, Math.max(1, Math.round(Number(d.dias)) || 3)));
    if (d.diasAndamento !== undefined) await cfgSet('SEP_DIAS_ANDAMENTO', Math.min(120, Math.max(1, Math.round(Number(d.diasAndamento)) || 15)));
    if (d.atrasoHoras !== undefined) await cfgSet('ATRASO_HORAS', Math.min(240, Math.max(1, Math.round(Number(d.atrasoHoras)) || 24)));
    return situacoesVenda();
  }
  async function linhasDoPedido(det) {
    const linhas = new Map();
    const add = (p, codigo, nome, qtd, extra) => {
      const l = { produtoId: p ? p.id : '', codigo: p ? p.codigo : codigo, nome: p ? p.nome : nome, qtd: 0, ...(extra || {}) }, k = chaveLinha(l);
      const atual = linhas.get(k) || l; atual.qtd += qtd; linhas.set(k, atual);
    };
    for (const it of det.itens || []) {
      const qtd = Number(it.quantidade) || 0; if (qtd <= 0) continue;
      const pid = it.produto && it.produto.id ? String(it.produto.id) : '';
      let p = pid ? (await produtos('where id=$1', [pid]))[0] : null;
      if (!p && it.codigo) p = (await produtos("where upper(replace(codigo,' ','')) = $1 limit 1", [sku(it.codigo)]))[0];
      // Caixa de película (kit de um filme só): aparece SEMPRE como caixa (1, 2 caixas), com os filmes ao lado.
      // Sem endereço próprio, a caixa é pega no endereço do filme (endProduto) e lá desconta em filmes.
      const umSo = p && virtual(p) && p.componentes.length === 1, f1 = umSo ? (await produtos('where id=$1', [String(p.componentes[0].id)]))[0] : null;
      if (umSo && ehFilme(f1)) {
        const pp = (await canonMapa()).principal.get(p.id) || p; // cópia de anúncio (ex.: BASIC-FOSCO-V1) vira a caixa principal (BASIC-FOSCO)
        const propria = (await q('select 1 from produto_enderecos where produto_id=$1 limit 1', [pp.id])).length;
        add(pp, '', '', qtd, { porCaixa: Number(p.componentes[0].q) || 1, filme: f1 ? f1.codigo : '', endProduto: !propria && f1 ? f1.id : '' });
        continue;
      }
      // Filme avulso (FPR…): aparece como a caixa principal dele, em caixas com vírgula (30 filmes = 1,2 cx de 25)
      const cxf = p && !virtual(p) && ehFilme(p) ? (await canonMapa()).caixaDoFilme.get(p.id) : null;
      if (cxf) {
        const pp = (await produtos('where id=$1', [cxf.id]))[0] || p;
        const propria = (await q('select 1 from produto_enderecos where produto_id=$1 limit 1', [pp.id])).length;
        add(pp, '', '', qtd / cxf.qtd, { porCaixa: cxf.qtd, filme: p.codigo, endProduto: !propria ? p.id : '' });
        continue;
      }
      // Outro kit virtual: se o próprio kit tem endereço, separa o kit. Sem endereço próprio, separa os componentes.
      const kitGuardado = p && virtual(p) && (await q('select 1 from produto_enderecos where produto_id=$1 limit 1', [p.id])).length;
      if (p && virtual(p) && !kitGuardado) {
        const comps = await produtos('where id = any($1::text[])', [p.componentes.map(c => String(c.id))]);
        for (const c of p.componentes) { const cp = comps.find(x => x.id === String(c.id)); add(cp || null, cp ? cp.codigo : 'ID ' + c.id, cp ? cp.nome : '(componente não sincronizado)', c.q * qtd); }
      } else add(p || null, String(it.codigo || ''), String(it.descricao || ''), qtd);
    }
    return [...linhas.values()].map(l => ({ ...l, qtd: Math.round(l.qtd * 1000) / 1000 }));
  }
  // Itens como foram vendidos (kit = a caixa de película inteira): é com eles que se escolhe a caixa de envio.
  function vendidosDoPedido(det) {
    return (det.itens || []).filter(it => Number(it.quantidade) > 0).map(it => ({ codigo: String(it.codigo || ''), nome: String(it.descricao || ''), qtd: Number(it.quantidade) }));
  }
  // Transportadora do pedido: a do Bling (transportador e serviço de envio); sem ela, a FORMA DE ENVIO da planilha.
  // Marketplace pelo número do pedido na loja (o Bling não manda o nome): Mercado Livre = 2000 + 12 dígitos;
  // Shopee = 6 dígitos da data + 8 letras/números. O texto vira "Mercado Livre · Normal" / "Shopee Xpress"
  // (só o nome do marketplace: sem o serviço, o nome de quem recebe ou o código).
  const ehML = (loja, t) => /^2000\d{12}$/.test(String(loja || '').trim()) || /mercado ?(livre|envios?)/i.test(t || '');
  const ehShopee = (loja, t) => /shopee/i.test(t || '') || /^\d{6}[A-Z0-9]{8}$/i.test(String(loja || '').trim());
  function transpMarket(t, loja) {
    t = String(t || '');
    if (ehShopee(loja, t)) return 'Shopee'; // só o nome do marketplace
    if (ehML(loja, t)) return 'Mercado Livre';
    // "LOGGI · Econômico (Dropoff)" -> Loggi. Às vezes o Bling manda só o serviço ("Economico (Dropoff)"): Dropoff é da Loggi
    if (/loggi|\bdrop ?-?off\b/i.test(t)) return 'Loggi';
    return t;
  }
  async function transporteDe(det) {
    const t = det.transporte || {}, nome = String((t.contato && t.contato.nome) || (t.etiqueta && t.etiqueta.nome) || '').trim();
    // Shopee: o Bling manda o nome do cliente no lugar da transportadora; esse nome não serve
    const cli = String((det.contato && det.contato.nome) || '').trim().toLowerCase();
    if (nome && nome.toLowerCase() === cli) return transporteDe({ ...det, transporte: { ...t, contato: null, etiqueta: null } });
    const serv = [...new Set((t.volumes || []).map(v => String(v.servico || '').trim()).filter(x => x && !/^\d+$/.test(x)))].join(', ');
    let r = [nome, serv && serv.toUpperCase() !== nome.toUpperCase() ? serv : ''].filter(Boolean).join(' · ');
    if (!r) r = await transpDaPlanilha(String((det.contato && det.contato.nome) || ''));
    return r;
  }
  // FORMA DE ENVIO da planilha PEDIDOS pelo nome do cliente ('' = não achou ou planilha fora do ar)
  async function transpDaPlanilha(cliente) {
    try { const j = await planilha('lookup', String(cliente || ''));
      return j ? [...new Set((j.linhas || []).map(x => String(x.envio || '').trim()).filter(Boolean))].join(' / ') : ''; } catch (e) { return ''; }
  }
  // Pedido sem logística no Bling e ainda sem a linha na planilha quando chegou (ex.: entrega na cidade, Correa & Fabri #11081,
  // 04/12/2026): a busca automática lê a planilha de novo, até 4 pedidos por rodada e cada um no máximo a cada 20 min.
  async function completarTranspPlanilha(inicio) {
    const rs = await q(`select pedido_id, cliente from separacoes where transportadora = '' and conferido_em is null and not saiu_sem_wms and not fora_da_lista
                         order by criado_em desc limit 30`);
    if (!rs.length) return 0;
    const antes = jsonDe(await cfgGet('PLAN_TRANSP')), tent = {}, ag = Date.now(); let n = 0, ok = 0;
    for (const r of rs) {
      const ult = Number(antes[r.pedido_id] || 0); tent[r.pedido_id] = ult;
      if (ag - ult < 20 * 60e3 || n >= 4 || Date.now() - inicio > 20000) continue;
      n++; tent[r.pedido_id] = ag;
      const t = await transpDaPlanilha(r.cliente);
      if (t) { await q("update separacoes set transportadora=$2 where pedido_id=$1 and transportadora = ''", [r.pedido_id, t]); delete tent[r.pedido_id]; ok++; }
    }
    await cfgSet('PLAN_TRANSP', JSON.stringify(tent));
    return ok;
  }
  async function sincronizarPedidos() {
    const sits = JSON.parse((await cfgGet('SEP_SITUACOES')) || '[]');
    if (!sits.length) erro('Um administrador precisa escolher nos Ajustes da Separação (engrenagem no título da tela Separação) quais situações do Bling são "a separar".');
    return comPermissao(async () => {
      // Situação de pedido finalizado (Atendido, Verificado...) guarda o histórico inteiro: dela só vêm os pedidos
      // dos últimos N dias (padrão 3). As em andamento (ex.: "Em separação") vêm de um prazo maior (padrão 15),
      // porque no Bling há pedidos antigos esquecidos nelas.
      const c = await cfg(), dia = n => new Date(agora().getTime() - n * 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
      const nomes = { ...SITUACOES_PADRAO, ...JSON.parse((await cfgGet('SEP_NOMES')) || '{}') };
      const finalizada = id => String(id) === '9' || String(id) === '12' || /verificad|atendid|cancelad|devolvid/i.test(nomes[id] || '');
      const grupos = [sits.filter(x => !finalizada(x)), sits.filter(finalizada)].filter(g => g.length);
      const inicio = Date.now(), vistos = [];
      for (const g of grupos) {
        const qs = g.map(x => 'idsSituacoes[]=' + x).join('&') + '&dataInicial=' + dia(finalizada(g[0]) ? c.sepDias : c.sepDiasAndamento);
        for (let pg = 1; pg <= 10; pg++) {
          const lst = (await bling('get', `/pedidos/vendas?pagina=${pg}&limite=100&${qs}`)).data || [];
          lst.forEach(p => { if (!vistos.includes(String(p.id))) vistos.push(String(p.id)); });
          if (lst.length < 100) break;
        }
      }
      // saiu por fora e voltou para "a separar" sem nada separado (ex.: foi para "Em digitação" para trocar um item):
      // busca de novo no Bling (itens, cliente e transportadora de agora) e conta como pedido novo (aviso e atraso do zero)
      await q(`update separacoes set vendidos='[]'::jsonb, saiu_sem_wms=false, saiu_em=null, saiu_situacao=null, criado_em=now(), avisado=false,
                 status='ABERTO', lidos='{}'::jsonb, sem_endereco='{}'::jsonb
               where saiu_sem_wms and status <> 'SEPARADO' and pedido_id = any($1::text[])
                 and not exists (select 1 from jsonb_each_text(lidos) x where x.value::numeric > 0)`, [vistos]);
      // já completo (itens + transportadora): não busca de novo. Pedido antigo sem transportadora: busca para completar.
      const ja =new Set((await q("select pedido_id from separacoes where pedido_id = any($1::text[]) and vendidos <> '[]'::jsonb and transportadora is not null", [vistos])).map(r => r.pedido_id));
      let faltam = 0;
      for (const id of vistos.filter(x => !ja.has(x))) {
        if (Date.now() - inicio > 22000) { faltam++; continue; } // limite de tempo da função: o resto vem na próxima atualização
        const det = (await bling('get', '/pedidos/vendas/' + id)).data; if (!det) continue;
        await q(`insert into separacoes(pedido_id,numero,numero_loja,cliente,data,itens,vendidos,transportadora,cliente_doc,cliente_cidade) values($1,$2,$3,$4,$5,$6::text::jsonb,$7::text::jsonb,$8,$9,$10)
                 on conflict (pedido_id) do update set vendidos = excluded.vendidos, transportadora = excluded.transportadora,
                   cliente = excluded.cliente, numero_loja = excluded.numero_loja, cliente_doc = excluded.cliente_doc, cliente_cidade = excluded.cliente_cidade`, // pedido antigo (ou que voltou): completa
          [id, String(det.numero || ''), String(det.numeroLoja || ''), String((det.contato && det.contato.nome) || ''), det.data || null,
           JSON.stringify(await linhasDoPedido(det)), JSON.stringify(vendidosDoPedido(det)), transpMarket(await transporteDe(det), det.numeroLoja), docCliente(det), cidadeCliente(det)]);
      }
      // item que o WMS não conhece (produto cadastrado no Bling depois da última sincronização): busca só ele, já, e refaz as linhas
      try { if (Date.now() - inicio < 15000) await buscarDesconhecidos(inicio); } catch (e) { /* Bling fora: tenta na próxima */ }
      try { if (Date.now() - inicio < 18000) await completarTranspPlanilha(inicio); } catch (e) { /* planilha fora: tenta na próxima */ }
      for (const r of await q("select * from separacoes where status <> 'SEPARADO' and not saiu_sem_wms")) await refazerLinhas(r);
      if (!faltam) {
        // voltou para uma situação "a separar": volta para a lista
        await q('update separacoes set saiu_sem_wms=false, saiu_em=null, saiu_situacao=null where saiu_sem_wms and pedido_id = any($1::text[])', [vistos]);
        // saiu das situações "a separar" sem ter sido separado pelo WMS (ex.: conferido direto no Checkout): sai de todas
        // as listas, mas fica guardado (marcado) para o indicador "Uso do WMS". Cancelado é apagado logo abaixo.
        await q("update separacoes set saiu_sem_wms=true, saiu_em=now() where status <> 'SEPARADO' and not saiu_sem_wms and not (pedido_id = any($1::text[]))", [vistos]);
        // separado que saiu das situações "a separar" já andou no Bling (ex.: conferido no Checkout): não é atrasado
        // (grava só o que muda: o banco guarda 18 meses de separados e o cron roda a cada 2 min)
        // Separado e não conferido com a venda mais velha que a janela da busca não veio só por causa da data: não marca
        // (senão sumia da lista e dos atrasados esperando a conferência)
        await q(`update separacoes set fora_da_lista = not (pedido_id = any($1::text[])) where status = 'SEPARADO' and fora_da_lista is distinct from not (pedido_id = any($1::text[]))
                   and (pedido_id = any($1::text[]) or conferido_em is not null or data is null or data >= $2::date)`, [vistos, dia(c.sepDiasAndamento)]);
        try { await reconferirSituacao(inicio); } catch (e) { /* Bling fora: tenta na próxima */ }
      }
      try { await conferirSaidos(inicio, nomes, sits); } catch (e) { /* Bling fora: confere na próxima */ }
      await cfgSet('SEP_SYNC', agora().toISOString());
      try { if (Date.now() - inicio < 18000) await liberarSemSaldo(); } catch (e) { /* sem saldo agora: tenta na próxima */ }
      return { faltam };
    });
  }
  // Pedido que saiu da lista sem passar pelo WMS: confere a situação no Bling (poucos por vez, para não passar do tempo).
  // Cancelado (ou apagado no Bling) não conta como "saiu por fora": é apagado. Os outros guardam a situação.
  // Situação ainda "a separar" = o pedido só ficou mais velho que o prazo da busca (15 dias em andamento, 3 nas finalizadas):
  // não saiu por fora (saiu_situacao='JANELA', fica fora do indicador). Erro de um pedido só (400/403) não trava os outros.
  async function conferirSaidos(inicio, nomes, sits) {
    const cancelado = id => String(id) === '12' || /cancelad/i.test((nomes || {})[id] || '');
    const aSeparar = new Set((sits || []).map(String));
    for (const r of await q('select pedido_id from separacoes where saiu_sem_wms and saiu_situacao is null order by saiu_em desc limit 8')) {
      if (Date.now() - inicio > 20000) break;
      let sit;
      try { const det = (await bling('get', '/pedidos/vendas/' + r.pedido_id)).data; sit = String((det && det.situacao && det.situacao.id) ?? '?'); }
      catch (e) {
        const m = String(e.message);
        if (/^Bling 404/.test(m)) sit = 'APAGADO';
        else if (/^Bling 4\d\d/.test(m) && !/^Bling 429/.test(m)) sit = 'ERRO'; // só este pedido: anota e segue
        else break; // Bling fora (5xx, rede, limite): confere na próxima
      }
      if (sit === 'APAGADO' || cancelado(sit)) await q('delete from separacoes where pedido_id=$1 and saiu_sem_wms', [r.pedido_id]);
      else await q('update separacoes set saiu_situacao=$2 where pedido_id=$1', [r.pedido_id, aSeparar.has(sit) ? 'JANELA' : sit]);
    }
  }
  // Pedidos atrasados: ainda não conferidos na bancada e esperando há mais que o limite (Ajustes da Separação).
  // A espera conta de quando o pedido entrou na separação (chegou numa situação marcada), não da data da venda:
  // pedido de venda que fica aberto dias antes de ir para separar não nasce atrasado.
  // A espera conta só horas de expediente (03/12/2026; o mesmo horário da Bancada): seg–sex 8h–19h, sábado 8h–13h, domingo fechado,
  // horário de Brasília. Pedido que entra sexta às 17h tem 2 h na sexta, 5 h no sábado e volta a contar segunda às 8h.
  async function atrasados(lim = 50) {
    const h = (await cfg()).atrasoHoras;
    // horas corridas são sempre >= horas de expediente: o filtro do banco só tira quem com certeza não está atrasado
    const rs = await q(`select pedido_id, numero, numero_loja, cliente, status, transportadora, criado_em
      from separacoes where conferido_em is null and not fora_da_lista and not saiu_sem_wms
        and criado_em < now() - make_interval(hours => $1)
      order by criado_em limit 2000`, [h]);
    const agoraMs = agora().getTime();
    const out = rs.map(r => ({ r, horas: Math.floor(horasExpediente(r.criado_em, agoraMs)) })).filter(x => x.horas >= h).sort((a, b) => b.horas - a.horas).slice(0, lim);
    return { limiteHoras: h, expediente: true, pedidos: out.map(({ r, horas }) => ({ id: r.pedido_id, numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, transportadora: transpMarket(r.transportadora, r.numero_loja),
      etapa: r.status === 'SEPARADO' ? 'falta conferir' : r.status === 'SEPARANDO' ? 'separando' : 'falta separar', horas })) };
  }
  // horas de expediente entre duas datas (seg–sex 8h–19h, sábado 8h–13h, domingo fechado; Brasília, UTC−3 o ano todo)
  const EXPEDIENTE = [null, [8, 19], [8, 19], [8, 19], [8, 19], [8, 19], [8, 13]]; // domingo..sábado
  function horasExpediente(desde, ate = agora().getTime()) {
    const OFF = 3 * 3600e3, H = 3600e3, D = 864e5;
    const a = new Date(desde).getTime() - OFF, b = (typeof ate === 'number' ? ate : new Date(ate).getTime()) - OFF; // relógio de Brasília como se fosse UTC
    if (!(b > a)) return 0;
    let ms = 0;
    for (let dia = Math.floor(a / D) * D, i = 0; dia < b && i < 800; dia += D, i++) {
      const j = EXPEDIENTE[new Date(dia).getUTCDay()]; if (!j) continue;
      const ini = Math.max(a, dia + j[0] * H), fim = Math.min(b, dia + j[1] * H);
      if (fim > ini) ms += fim - ini;
    }
    return ms / H;
  }
  // está no expediente agora? (seg–sex 8h–19h, sábado 8h–13h, domingo fechado; Brasília)
  function noExpediente(ms = agora().getTime()) {
    const b = new Date(ms - 3 * 3600e3), j = EXPEDIENTE[b.getUTCDay()], h = b.getUTCHours() + b.getUTCMinutes() / 60;
    return !!j && h >= j[0] && h < j[1];
  }
  // ------------------------------------------------------------- horários de coleta (04/12/2026, decisão 0024)
  // Até que horas o pedido precisa estar conferido para sair na coleta de cada transportadora (horário de Brasília).
  // Cada grupo junta famílias de transportadora (as mesmas do filtro da Separação, grupoTransp) e tem os horários do dia:
  // seg–sex valem todos; no sábado só os marcados (sab); domingo nenhum; feriado conta como dia normal (como o atraso, decisão 0020).
  // "abre" (Braspress): a coleta só pode ser pedida a partir dessa hora; o limite é "ate".
  // Guardado em config COLETA_HORARIOS (JSON); vazio = o padrão abaixo (passado pelo Eduardo em 04/12/2026).
  const COLETAS_PADRAO = [
    { nome: 'Levar no ponto', fams: ['Shopee', 'Mercado Livre', 'J&T', 'Loggi'], horarios: [{ ate: '11:00', sab: true }] },
    { nome: 'Correios', fams: ['Correios'], horarios: [{ ate: '10:00', sab: true }, { ate: '14:30', sab: false }] },
    { nome: 'Melhor Envio', fams: ['Azul', 'Latam', 'Jadlog', 'Melhor Envio'], horarios: [{ ate: '10:30', sab: true }, { ate: '16:00', sab: false }] },
    { nome: 'Braspress', fams: ['Braspress'], horarios: [{ abre: '13:30', ate: '14:15', sab: false }] },
    { nome: 'Rodonaves', fams: ['Rodonaves'], horarios: [{ ate: '14:30', sab: false }] },
  ];
  const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
  const normTransp = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
  // confere e arruma a tabela que veio da tela (nome, transportadoras sem repetir entre grupos, horários HH:MM em ordem)
  function coletasValidas(v) {
    if (!Array.isArray(v)) erro('Horários de coleta inválidos.');
    const vistas = new Set(), nomes = new Set();
    return v.slice(0, 20).map(g => {
      g = g || {};
      // nome único (o aviso de cada coleta é guardado pelo nome do grupo): repetido ganha " 2", " 3"…
      const base = String(g.nome || '').trim().slice(0, 40) || 'Grupo'; let nome = base;
      for (let n = 2; nomes.has(normTransp(nome)); n++) nome = `${base.slice(0, 36).trim()} ${n}`;
      nomes.add(normTransp(nome));
      const fams = [...new Set((Array.isArray(g.fams) ? g.fams : []).map(x => String(x || '').trim().slice(0, 60)).filter(Boolean))]
        .filter(f => { const k = normTransp(f); if (vistas.has(k)) return false; vistas.add(k); return true; }).slice(0, 20);
      const horarios = (Array.isArray(g.horarios) ? g.horarios : []).slice(0, 6).map(h => {
        const ate = String((h && h.ate) || '').trim(), abre = String((h && h.abre) || '').trim();
        if (!HHMM.test(ate)) erro(`Horário inválido em ${nome}: use horas e minutos, por exemplo 14:30.`);
        if (abre && !HHMM.test(abre)) erro(`"Abre às" inválido em ${nome}: use horas e minutos, por exemplo 13:30.`);
        if (abre && abre >= ate) erro(`Em ${nome}, "abre às" tem que ser antes do limite (${ate}).`);
        return { ...(abre ? { abre } : {}), ate, sab: !!(h && h.sab) };
      }).sort((a, b) => a.ate.localeCompare(b.ate));
      return { nome, fams, horarios };
    });
  }
  async function coletasCfg() {
    try { const v = JSON.parse((await cfgGet('COLETA_HORARIOS')) || 'null'); return Array.isArray(v) ? coletasValidas(v) : COLETAS_PADRAO; }
    catch (e) { return COLETAS_PADRAO; } // guardado com defeito: vale o padrão
  }
  // grupo da família da transportadora: nome igual ou como palavra inteira ("Rodonaves Transportes…" cai em "Rodonaves")
  function grupoDaColeta(tab, fam) {
    const g = normTransp(fam); if (!g || g === 'sem transportadora') return null;
    return tab.find(x => x.horarios.length && x.fams.some(f => { const k = normTransp(f); return k && (g === k || (' ' + g + ' ').includes(' ' + k + ' ')); })) || null;
  }
  const OFF_BR = 3 * 3600e3, DIA_MS = 864e5; // Brasília = UTC−3 o ano todo
  const minutosDe = s => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
  const hhmmDe = ms => new Date(ms - OFF_BR).toISOString().slice(11, 16);
  // limites de um dia (diaBr = meia-noite de Brasília "como UTC"): seg–sex todos, sábado só os marcados, domingo nenhum
  function limitesDoDia(g, diaBr) {
    const dow = new Date(diaBr).getUTCDay(); if (dow === 0) return [];
    return g.horarios.filter(h => dow <= 5 || h.sab).map(h => ({ em: diaBr + minutosDe(h.ate) * 60e3 + OFF_BR, abre: h.abre ? diaBr + minutosDe(h.abre) * 60e3 + OFF_BR : null }));
  }
  // Próxima coleta do pedido: o próximo limite depois de agora (hoje ou no próximo dia com horário). Quem entra depois do
  // último limite do dia vai para o primeiro do próximo dia útil. passou = o último limite de HOJE que já passou depois que
  // o pedido entrou na separação (ele não foi conferido a tempo).
  function coletaDe(tab, fam, criadoEm, agoraMs) {
    const g = grupoDaColeta(tab, fam); if (!g) return { coleta: null, passou: null };
    const hojeBr = Math.floor((agoraMs - OFF_BR) / DIA_MS) * DIA_MS;
    let c = null;
    for (let i = 0; i < 8 && !c; i++) c = limitesDoDia(g, hojeBr + i * DIA_MS).find(x => x.em > agoraMs) || null;
    const cri = criadoEm ? new Date(criadoEm).getTime() : 0;
    const perdeu = limitesDoDia(g, hojeBr).filter(x => x.em <= agoraMs && x.em > cri).pop();
    return { coleta: c && { em: new Date(c.em).toISOString(), hora: hhmmDe(c.em), abre: c.abre ? hhmmDe(c.abre) : null, dia: new Date(c.em - OFF_BR).toISOString().slice(0, 10), grupo: g.nome },
      passou: perdeu ? hhmmDe(perdeu.em) : null };
  }
  // ---- aviso da coleta (04/12/2026, decisão 0025): alarme no celular e na tela antes de cada limite de HOJE.
  // Marcos: 30 e 10 min antes do limite; horário com "abre às" (Braspress): na abertura e 15 min antes do limite (13:30 e 14:00).
  // Cada marco vale do seu horário até o limite: o cron (a cada 2 min) manda o marco mais recente de cada grupo que ainda não
  // mandou (se o agendamento parou e perdeu o de 30 min, manda só o de 10). Chaves já mandadas hoje: config COLETA_AVISO.
  const COLETA_ANTES = [30, 10], COLETA_ANTES_JANELA = 15;
  // Minutos antes do limite (Ajustes da Separação, 05/12/2026): de 1 a 3 avisos, cada um de 1 a 180 min, sem repetir, do maior para o menor.
  // Vale para todos os grupos, menos os com "abre às" (Braspress), que avisam na abertura e 15 min antes do limite.
  function avisoMinValidos(v) {
    if (!Array.isArray(v)) erro('Avisos da coleta inválidos.');
    const ms = [...new Set(v.map(x => Math.round(Number(x))))];
    if (!ms.length) erro('Deixe pelo menos um aviso antes da coleta.');
    if (ms.length > 3) erro('No máximo 3 avisos antes da coleta.');
    if (ms.some(x => !(x >= 1 && x <= 180))) erro('Cada aviso tem que ser de 1 a 180 minutos antes do limite.');
    return ms.sort((a, b) => b - a);
  }
  async function coletaAvisoMin() {
    try { const v = JSON.parse((await cfgGet('COLETA_AVISO_MIN')) || 'null'); return Array.isArray(v) ? avisoMinValidos(v) : COLETA_ANTES; }
    catch (e) { return COLETA_ANTES; } // guardado com defeito: vale o padrão
  }
  function marcosColeta(tab, agoraMs, antes = COLETA_ANTES) {
    const hojeBr = Math.floor((agoraMs - OFF_BR) / DIA_MS) * DIA_MS, dia = new Date(hojeBr).toISOString().slice(0, 10), out = [];
    for (const g of tab) {
      const lims = limitesDoDia(g, hojeBr);
      lims.forEach((l, i) => {
        const hora = hhmmDe(l.em), abre = l.abre ? hhmmDe(l.abre) : null;
        // pedidos desta coleta: os que faltam conferir e os conferidos depois do limite anterior do grupo. No 1º horário do dia,
        // o anterior é o último limite do dia anterior com horário (conferido na sexta depois das 14:30 sai no sábado ou na
        // segunda de manhã); sem nenhum nos 7 dias antes, desde a meia-noite.
        let desde = i ? lims[i - 1].em : 0;
        for (let k = 1; !desde && k <= 7; k++) { const ant = limitesDoDia(g, hojeBr - k * DIA_MS); if (ant.length) desde = ant[ant.length - 1].em; }
        if (!desde) desde = hojeBr + OFF_BR;
        const ms = l.abre ? [['abre', l.abre], [String(COLETA_ANTES_JANELA), l.em - COLETA_ANTES_JANELA * 60e3]] : antes.map(m => [String(m), l.em - m * 60e3]);
        for (const [tipo, quando] of ms) if (quando < l.em) out.push({ chave: `${dia}|${g.nome}|${hora}|${tipo}`, grupo: g.nome, hora, abre, tipo, quando, em: l.em, desde, dia });
      });
    }
    return out.sort((a, b) => a.quando - b.quando);
  }
  // o marco de agora de cada grupo: o mais recente que já chegou, do limite mais próximo que ainda não passou
  function marcosAgora(tab, agoraMs, antes) {
    const por = new Map();
    for (const m of marcosColeta(tab, agoraMs, antes)) {
      if (m.quando > agoraMs || m.em <= agoraMs) continue;
      const x = por.get(m.grupo);
      if (!x || m.em < x.em || (m.em === x.em && m.quando > x.quando)) por.set(m.grupo, m);
    }
    return [...por.values()];
  }
  // pedidos de cada marco: só os ainda não conferidos (a separar e separados esperando a bancada); conferido não entra (Eduardo, 04/12/2026:
  // pedido já feito não avisa; sem nenhum pendente, nada de alarme). Uma consulta só, para não pesar no cron.
  async function pedidosDaColeta(tab, marcos) {
    const out = new Map(marcos.map(m => [m.chave, []])); if (!marcos.length) return out;
    const rs = await q(`select numero, numero_loja, cliente, transportadora, conferido_em from separacoes where not saiu_sem_wms
        and conferido_em is null and not fora_da_lista and (status <> 'SEPARADO' or separado_em > now() - interval '30 days')`);
    for (const r of rs) {
      const t = transpMarket(r.transportadora, r.numero_loja), g = grupoDaColeta(tab, grupoTransp(t, r.cliente)); if (!g) continue;
      for (const m of marcos) if (m.grupo === g.nome) out.get(m.chave).push({ transportadora: t, cliente: r.cliente, conferido: false });
    }
    return out;
  }
  // "Coleta Correios às 14:30" / "Faltam 30 min · 5 pedidos (3 sem conferir)"; Braspress na abertura: "Já pode pedir a coleta da Braspress"
  function msgColeta(m, ps, agoraMs) {
    const fs = [...new Set(ps.map(p => grupoTransp(p.transportadora, p.cliente)))], quem = fs.length > 1 ? fs.slice(0, -1).join(', ') + ' e ' + fs[fs.length - 1] : fs[0];
    const sem = ps.filter(p => !p.conferido).length, min = Math.max(1, Math.round((m.em - agoraMs) / 60000));
    const qtd = plural(ps.length, 'pedido', 'pedidos') + (sem ? ` (${sem} sem conferir)` : ps.length > 1 ? ' (todos conferidos)' : ' (conferido)');
    return { titulo: m.tipo === 'abre' ? `Já pode pedir a coleta da ${quem}` : `Coleta ${quem} às ${m.hora}`,
      texto: m.tipo === 'abre' ? `Pedir até as ${m.hora} · ${qtd}` : `Faltam ${min} min · ${qtd}`,
      tela: 'separar', canal: 'coleta', tag: 'coleta|' + m.chave, ttl: Math.max(1, Math.round((m.em - agoraMs) / 1000)), // tag: a tela do app vê se esta notificação já tocou
      dados: { tipo: 'coleta', chave: m.chave }, total: ps.length, semConferir: sem };
  }
  // cron: manda a notificação do marco de agora (uma vez por marco), a quem tem a tela Separação, respeitando as transportadoras
  // de cada pessoa e o "aviso de coleta" de cada celular (Configurações). Sem pedido dessa coleta para a pessoa: não manda.
  async function avisarColetas() {
    const tab = await coletasCfg(), ag = agora().getTime(), marcos = marcosAgora(tab, ag, await coletaAvisoMin());
    if (!marcos.length) return { marcos: 0, avisou: 0 }; // fora dos marcos: nem lê os pedidos
    let feito = jsonDe(await cfgGet('COLETA_AVISO')); if (feito.dia !== marcos[0].dia || !Array.isArray(feito.chaves)) feito = { dia: marcos[0].dia, chaves: [] };
    const novos = marcos.filter(m => !feito.chaves.includes(m.chave));
    if (!novos.length) return { marcos: marcos.length, avisou: 0 };
    if (!(await cfgGet('FCM_CONTA'))) return { marcos: marcos.length, avisou: 0, pulou: 'Firebase não configurado' }; // a tela aberta avisa sozinha
    feito.chaves.push(...novos.map(m => m.chave)); await cfgSet('COLETA_AVISO', JSON.stringify(feito)); // antes de mandar: o cron seguinte não repete
    let r;
    try {
      const peds = await pedidosDaColeta(tab, novos);
      const ur = (await q('select id, nome, admin, permissoes, transportadoras from usuarios where ativo')).filter(r => permsDe(r).includes('separar')), us = new Map(ur.map(r => [r.id, { transp: transpDe(r) }]));
      const porNome = new Map(); ur.forEach(r => porNome.set(r.nome, porNome.has(r.nome) ? null : { transp: transpDe(r) }));
      r = await notificarTodos(dev => {
        if (dev.coleta === 'false') return null; // desligado em Configurações neste celular
        const u = dev.usuario_id ? us.get(dev.usuario_id) : porNome.get(dev.usuario); if (!u) return null;
        return novos.map(m => { const ps = peds.get(m.chave).filter(p => veTransp(u, p.transportadora, p.cliente)); return ps.length ? msgColeta(m, ps, ag) : null; }).filter(Boolean);
      });
      if (!r.enviados && r.erros.length) throw new Error(r.erros[0]); // o Google recusou todos: tenta de novo no próximo cron
    } catch (e) {
      // não mandou (Google fora, token do Firebase recusado, erro no meio): libera as chaves para o cron seguinte tentar de novo.
      // Mandar de novo a quem já recebeu não duplica: a notificação tem a mesma tag e troca a anterior no celular.
      try { const f = jsonDe(await cfgGet('COLETA_AVISO')); if (Array.isArray(f.chaves)) { f.chaves = f.chaves.filter(k => !novos.some(m => m.chave === k)); await cfgSet('COLETA_AVISO', JSON.stringify(f)); } } catch (e2) { /* fica para amanhã */ }
      throw e;
    }
    return { marcos: marcos.length, chaves: novos.map(m => m.chave), avisou: r.enviados };
  }
  // tela (Separação, Bancada, Início…): os marcos de hoje para ela tocar o alarme sozinha (confere a cada minuto, sem perguntar ao
  // servidor) e, com contar: true, o aviso de cada marco de agora com os pedidos que a pessoa vê.
  async function coletaHoje(u, d) {
    const tab = await coletasCfg(), ag = agora().getTime(), antes = await coletaAvisoMin();
    const vejo = new Set(tab.filter(g => !Array.isArray(u.transp) || !u.transp.length || u.transp.some(t => grupoDaColeta(tab, t) === g)).map(g => g.nome));
    const r = { agora: new Date(ag).toISOString(), marcos: marcosColeta(tab, ag, antes).filter(m => vejo.has(m.grupo) && m.em > ag)
      .map(m => ({ chave: m.chave, grupo: m.grupo, hora: m.hora, quando: new Date(m.quando).toISOString(), em: new Date(m.em).toISOString() })) };
    if (d && d.contar) {
      const ms = marcosAgora(tab, ag, antes).filter(m => vejo.has(m.grupo)), peds = await pedidosDaColeta(tab, ms);
      r.alertas = ms.map(m => { const ps = peds.get(m.chave).filter(p => veTransp(u, p.transportadora, p.cliente)); if (!ps.length) return null;
        const x = msgColeta(m, ps, ag); return { chave: m.chave, grupo: m.grupo, hora: m.hora, abre: m.abre, tipo: m.tipo, em: new Date(m.em).toISOString(), tag: x.tag, titulo: x.titulo, texto: x.texto, total: x.total, semConferir: x.semConferir }; }).filter(Boolean);
    }
    return r;
  }
  async function listaSeparacao(d) {
    const sync = d && d.atualizar ? await sincronizarPedidos() : { faltam: 0 };
    // separado e ainda não conferido fica na lista até ser conferido (antes sumia depois de 24 h; limite de 30 dias para não ficar para sempre);
    // separado que saiu das situações "a separar" no Bling (fora_da_lista) foi conferido por fora: só as últimas 24 h
    const rs = await q(`select * from separacoes where not saiu_sem_wms
                          and (status <> 'SEPARADO' or separado_em > now() - interval '1 day' or (conferido_em is null and not fora_da_lista and separado_em > now() - interval '30 days'))
                        order by (status = 'SEPARADO'), separado_em desc nulls last, data nulls last, numero`);
    { const cn = await canonMapa(); for (const r of rs) r.vendidos = await vendidosCanon(lista(r.vendidos), cn); } // o mapa é lido uma vez só
    const lim = (await cfg()).atrasoHoras;
    const tabColeta = await coletasCfg(), agoraMs = agora().getTime();
    const pedidos = rs.map(r => {
      const it = lista(r.itens), li = objeto(r.lidos), horas = Math.floor(horasExpediente(r.criado_em)); // horas de expediente esperando
      const transportadora = transpMarket(r.transportadora, r.numero_loja);
      // próxima coleta: só de quem ainda não foi conferido (a separar e separado esperando a bancada)
      const col = r.conferido_em || r.fora_da_lista ? { coleta: null, passou: null } : coletaDe(tabColeta, grupoTransp(transportadora, r.cliente), r.criado_em, agoraMs);
      // faltou na prateleira e a linha ainda não foi completada: "Esperando produto"
      const faltando = r.status === 'SEPARADO' ? [] : [...new Set(lista(r.faltas).filter(f => !f.fechada).filter(f => { const l = it.find(x => chaveLinha(x) === f.chave); return l && Number(li[f.chave] || 0) < l.qtd; }).map(f => f.sku))];
      return { esperando: faltando.length > 0, faltando, id: r.pedido_id, numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, data: r.data, status: r.status, usuario: r.usuario,
        transportadora, separadoEm: r.separado_em, conferidoEm: r.conferido_em || null, linhas: it.length, feitas: it.filter(l => (li[chaveLinha(l)] || 0) >= l.qtd).length, unidades: it.reduce((s, l) => s + l.qtd, 0),
        vendidos: lista(r.vendidos), horas, atrasado: !r.conferido_em && !r.fora_da_lista && horas >= lim, coleta: col.coleta, passou: col.passou,
        abertoPor: r.status !== 'SEPARADO' && reservaValida(r) ? r.aberto_por : '', abertoMin: reservaValida(r) ? Math.floor((Date.now() - new Date(r.aberto_em).getTime()) / 60000) : null };
    });
    // "A separar" na ordem da próxima coleta (mais cedo primeiro); empate fica como antes (data, número).
    // Sem horário vem depois dos que têm coleta hoje e antes dos que só têm coleta em outro dia. Os separados ficam como estavam.
    const fimHoje = Math.floor((agoraMs - OFF_BR) / DIA_MS) * DIA_MS + DIA_MS + OFF_BR;
    const chaveCol = p => p.coleta ? Date.parse(p.coleta.em) : fimHoje;
    // Pedidos do mesmo cliente ainda não conferidos (mesmo CPF/CNPJ; ex.: a máquina com o frete e os acessórios sem transportadora)
    // vão na mesma caixa: ficam lado a lado na lista, com a coleta do pedido que tem o frete, e cada um diz com quem vai junto.
    // Shopee e Mercado Livre nunca juntam (cada um sai com a etiqueta dele).
    const grupoDe = new Map(), ordem = new Map(pedidos.map((p, i) => [p, i]));
    pedidos.forEach((p, i) => { const r = rs[i], doc = String(r.cliente_doc || '');
      if (!doc || p.conferidoEm || r.fora_da_lista || ehMarket(r)) return;
      if (!grupoDe.has(doc)) grupoDe.set(doc, []); grupoDe.get(doc).push(p); });
    for (const g of grupoDe.values()) {
      if (g.length < 2) continue;
      const comCol = g.filter(p => p.coleta).sort((a, b) => chaveCol(a) - chaveCol(b))[0];
      const lider = Math.min(...g.map(p => ordem.get(p)));
      for (const p of g) {
        p.junto = g.filter(x => x !== p).map(x => ({ id: x.id, numero: x.numero, transportadora: x.transportadora, maquina: soMaquina(x.vendidos) }));
        // máquina de recorte no grupo (05/12/2026): a tela mostra os pedidos num cartão só ("1 caixa · 2 pedidos") e a bancada confere juntos
        p.maquina = soMaquina(p.vendidos); p.grupoMaquina = g.some(x => soMaquina(x.vendidos));
        if (!p.coleta && comCol) { p.coleta = comCol.coleta; p.passou = p.passou || comCol.passou; p.coletaDoJunto = comCol.numero; }
        ordem.set(p, lider + ordem.get(p) / 1e6); // fica colado no primeiro do grupo
      }
    }
    pedidos.sort((a, b) => { const sa = a.status === 'SEPARADO' ? 1 : 0, sb = b.status === 'SEPARADO' ? 1 : 0;
      return sa - sb || (sa ? 0 : chaveCol(a) - chaveCol(b)) || ordem.get(a) - ordem.get(b); });
    return { ultimaSync: (await cfgGet('SEP_SYNC')) || '', faltam: sync.faltam, limiteHoras: lim, expediente: true, bancadas: await estadoBancadas(), pendencias: await listaPendencias(), pedidos };
  }
  // Pedidos já separados (o banco guarda 18 meses): os dos últimos N dias (até 90), os mais novos primeiro, com quem separou
  // e quem conferiu. Com d.termo (número do pedido, da loja ou cliente): procura em todo o histórico guardado.
  // Com d.de e d.ate (faixa de dias de Brasília, inclusive, até 1 ano): os separados naqueles dias, mesmo com mais de 90 dias.
  const GUARDA_SEPARADOS = 548; // dias (18 meses)
  const SEPARADOS_MAX = 5000; // teto de pedidos por resposta
  async function separados(d) {
    const termo = String((d && d.termo) || '').trim().replace(/^#/, '').slice(0, 60);
    const cols = `pedido_id, numero, numero_loja, cliente, data, usuario, transportadora, separado_em, conferido_em, conferido_por, itens, vendidos`;
    const fx = termo ? null : faixaDias(d);
    let rs, cortou = false;
    if (fx) {
      // pede um a mais que o teto: se vier, a faixa tem mais pedidos do que cabe e a resposta avisa (os mais antigos ficaram de fora)
      rs = await q(`select ${cols} from separacoes where status = 'SEPARADO' and ${sqlFaixa('coalesce(separado_em, conferido_em)', 1, 2)}
                    order by coalesce(separado_em, conferido_em) desc limit ${SEPARADOS_MAX + 1}`, [fx.de, fx.ate]);
      if (rs.length > SEPARADOS_MAX) { cortou = true; rs = rs.slice(0, SEPARADOS_MAX); }
    } else if (termo) {
      const like = '%' + termo.toLowerCase().replace(/[\\%_]/g, c => '\\' + c) + '%';
      rs = await q(`select ${cols} from separacoes where status = 'SEPARADO' and (numero = $1 or upper(numero_loja) = upper($1) or lower(cliente) like $2)
                    order by coalesce(separado_em, conferido_em) desc nulls last limit 100`, [termo, like]);
    } else {
      const dias = Math.min(90, Math.max(1, Number(d && d.dias) || 90));
      rs = await q(`select ${cols} from separacoes where status = 'SEPARADO' and coalesce(separado_em, conferido_em) > now() - make_interval(days => $1)
                    order by coalesce(separado_em, conferido_em) desc limit ${SEPARADOS_MAX + 1}`, [dias]);
      if (rs.length > SEPARADOS_MAX) { cortou = true; rs = rs.slice(0, SEPARADOS_MAX); } // antes cortava calado: agora a tela avisa
    }
    { const cn = await canonMapa(); for (const r of rs) r.vendidos = await vendidosCanon(lista(r.vendidos), cn); } // o mapa é lido uma vez só
    const l = rs.map(r => { const it = lista(r.itens);
      return { id: r.pedido_id, numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, data: r.data, usuario: r.usuario || '', transportadora: transpMarket(r.transportadora, r.numero_loja),
        separadoEm: r.separado_em || r.conferido_em, conferidoEm: r.conferido_em || null, conferidoPor: r.conferido_por || '', linhas: it.length, unidades: it.reduce((t, l) => t + l.qtd, 0), vendidos: lista(r.vendidos) }; });
    // faixa cortada no teto: em vez da lista pura, { lista, cortou, desde } (desde = o mais antigo que veio), para a tela avisar
    return cortou ? { lista: l, cortou: true, desde: l[l.length - 1].separadoEm } : l;
  }
  // Medidas cadastradas no WMS e os produtos vendidos nos pedidos dos últimos 30 dias (a tela mostra quais estão sem medida)
  const skuMed = x => String(x || '').replace(/\s+/g, '').toUpperCase();
  async function medidas() {
    const cad = await q('select sku, nome, c, l, a, peso, atualizado_em as "atualizadoEm", atualizado_por as "atualizadoPor" from medidas order by sku');
    const vend = await q(`select v->>'codigo' as codigo, max(v->>'nome') as nome, count(distinct s.pedido_id)::int as pedidos
                          from separacoes s, jsonb_array_elements(s.vendidos) v
                          where coalesce(s.data::timestamp, s.criado_em) > now() - interval '30 days' and coalesce(v->>'codigo','') <> ''
                          group by 1 order by 3 desc, 1`);
    const ag = new Map();
    const cn = await canonMapa();
    for (const v of vend) for (const c of await vendidosCanon([{ codigo: v.codigo, nome: v.nome, qtd: 1 }], cn)) { const k = skuMed(c.codigo), a = ag.get(k); if (a) a.pedidos += v.pedidos; else ag.set(k, { codigo: c.codigo, nome: c.nome, pedidos: v.pedidos }); }
    return { cadastradas: cad, vendidos: [...ag.values()].sort((a, b) => b.pedidos - a.pedidos || a.codigo.localeCompare(b.codigo)) };
  }
  async function salvarMedida(u, d) {
    const sku = skuMed(d.sku); if (!sku) erro('Informe o SKU.');
    if (d.apagar) { await q('delete from medidas where sku=$1', [sku]); return medidas(); }
    const n = (v, max) => { const x = Math.round(Number(String(v ?? '').replace(',', '.'))); if (!(x >= 0) || x > max) erro('Medida inválida.'); return x; };
    const c = n(d.c, 3000), l = n(d.l, 3000), a = n(d.a, 3000), peso = n(d.peso, 200000);
    if ([c, l, a].filter(x => x > 0).length < 2) erro('Preencha pelo menos duas medidas (comprimento, largura e altura, em mm).');
    const p = (await q('select nome from produtos where upper(replace(codigo, \' \', \'\'))=$1 limit 1', [sku]))[0];
    await q(`insert into medidas(sku, nome, c, l, a, peso, atualizado_por) values($1,$2,$3,$4,$5,$6,$7)
             on conflict (sku) do update set nome=excluded.nome, c=excluded.c, l=excluded.l, a=excluded.a, peso=excluded.peso, atualizado_em=now(), atualizado_por=excluded.atualizado_por`,
      [sku, String(d.nome || (p && p.nome) || '').slice(0, 200), c, l, a, peso, u.nome]);
    return medidas();
  }
  async function montarPedido(id, qq = q) {
    const r = (await qq('select * from separacoes where pedido_id=$1', [String(id)]))[0];
    if (!r) erro('Esse pedido não está na lista de separação. Atualize a lista.');
    if (r.saiu_sem_wms) erro(`O pedido #${r.numero || r.pedido_id} saiu da lista de separação no Bling (mudou de situação lá). Atualize a lista.`);
    const it = lista(r.itens), li = objeto(r.lidos);
    const ids = it.filter(l => l.produtoId).map(l => l.produtoId), ends = await enderecosDe([...ids, ...it.filter(l => l.endProduto).map(l => l.endProduto)]);
    const cods = new Map((await produtos('where id = any($1::text[])', [[...ids, ...it.filter(l => l.endProduto).map(l => l.endProduto)]])).map(p => [p.id, [p.codigo, p.gtin, p.gtin_embalagem].filter(Boolean)]));
    const fts = lista(r.faltas).filter(f => !f.fechada);
    const linhas = it.map((l, i) => { const e = ends[l.endProduto || l.produtoId] || [];
      // última falta registrada da linha, enquanto ela não for completada
      const ft = (li[chaveLinha(l)] || 0) < l.qtd ? fts.filter(f => f.chave === chaveLinha(l)).pop() : null;
      return { ...l, chave: chaveLinha(l), separado: li[chaveLinha(l)] || 0, enderecos: e, falta: ft ? { faltou: ft.faltou, por: ft.por, em: ft.em } : null, codigos: [...(cods.get(l.produtoId) || []), ...(l.endProduto ? cods.get(l.endProduto) || [] : [])], _k: e[0] ? [0, e[0].rua, e[0].prof, e[0].lado, e[0].nivel, i] : [1, 0, 0, '', 0, i] }; });
    linhas.sort((a, b) => { for (let i = 0; i < 6; i++) if (a._k[i] !== b._k[i]) return a._k[i] < b._k[i] ? -1 : 1; return 0; }); // ordem do caminho
    linhas.forEach(l => delete l._k);
    // conferência na bancada: cada item vendido com os códigos que valem para ele
    // (caixa de película: a etiqueta da caixa é o código do filme que tem dentro)
    const vend = await vendidosCanon(lista(r.vendidos)), pv = vend.length ? await produtos('where upper(replace(codigo,\' \',\'\')) = any($1::text[])', [vend.map(v => sku(v.codigo))]) : [];
    const filmes = new Map((await produtos('where id = any($1::text[])', [pv.filter(p => virtual(p) && p.componentes.length === 1).map(p => String(p.componentes[0].id))])).map(p => [p.id, p]));
    const confere = vend.map(v => { const p = pv.find(x => sku(x.codigo) === sku(v.codigo)), f = p && virtual(p) && p.componentes.length === 1 ? filmes.get(String(p.componentes[0].id)) : null;
      return { ...v, produtoId: p ? p.id : '', porCaixa: f ? Number(p.componentes[0].q) || 0 : 0, codigos: [v.codigo, p && p.gtin, p && p.gtin_embalagem, f && f.codigo, f && f.gtin, f && f.gtin_embalagem].filter(Boolean) }; });
    // outros pedidos do mesmo cliente ainda não conferidos: podem ir na mesma caixa (ex.: a máquina num pedido e os acessórios em outro).
    // Shopee e Mercado Livre nunca: cada pedido sai com a etiqueta dele, e "mesma caixa" imprime só a de um.
    // O nome igual só puxa os candidatos: o mesmo cliente de verdade é o mesmo CPF/CNPJ (ou, sem ele, a mesma cidade): ver mesmoCliente
    const juntos = r.conferido_em || !String(r.cliente || '').trim() || ehMarket(r) ? [] : (await qq(`select pedido_id, numero, numero_loja, status, transportadora, vendidos, cliente_doc, cliente_cidade from separacoes
        where pedido_id <> $1 and conferido_em is null and not fora_da_lista and not saiu_sem_wms and lower(trim(cliente)) = lower(trim($2)) order by numero`, [r.pedido_id, r.cliente]))
      .filter(x => !ehMarket(x) && mesmoCliente(r, x)).map(x => ({ id: x.pedido_id, numero: x.numero, status: x.status, itens: lista(x.vendidos), maquina: soMaquina(x.vendidos) }));
    for (const x of juntos) x.itens = (await vendidosCanon(x.itens)).map(v => ({ codigo: v.codigo, nome: v.nome, qtd: v.qtd }));
    return { id: r.pedido_id, numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, data: r.data, status: r.status, transportadora: transpMarket(r.transportadora, r.numero_loja),
      usuario: r.usuario, separadoEm: r.separado_em, conferidoEm: r.conferido_em, conferidoPor: r.conferido_por, linhas, vendidos: vend, confere, juntos,
      maquina: soMaquina(r.vendidos) }; // máquina de recorte: a bancada confere junto com os outros pedidos do cliente sem perguntar
  }
  // ---- expedição pelo celular (substitui o Checkout do Bling)
  // planilha PEDIDOS (a mesma ponte que a extensão usa): brinde e forma de envio do cliente, e marcar PEDIDO PRONTO
  // qual = 'maq': a planilha separada das máquinas de recorte (outro script, a FASE fica na coluna E); sem isso, a PEDIDOS
  async function planilha(acao, nome, qual, extra) {
    const maq = qual === 'maq', url = await cfgGet(maq ? 'PLANILHA_MAQ_URL' : 'PLANILHA_URL'), token = await cfgGet(maq ? 'PLANILHA_MAQ_TOKEN' : 'PLANILHA_TOKEN');
    if (!url || !token) return null;
    const nomeP = maq ? 'Planilha das máquinas' : 'Planilha';
    let r; try { r = await fetch(url + (url.includes('?') ? '&' : '?') + new URLSearchParams({ action: acao, token, nome, ...(extra || {}) }).toString(), { redirect: 'follow' }); }
    catch (e) { erro(nomeP + ' fora do ar: ' + String(e.message || e).replace(/token=[^&\s"']+/gi, 'token=***').slice(0, 160)); }
    const j = await r.json().catch(() => ({ ok: false, erro: 'A planilha não respondeu.' }));
    if (!j.ok) erro(nomeP + ': ' + (j.erro || 'erro'));
    return j;
  }
  // A nota da máquina de recorte não tem pedido de venda (15/12/2026): nas impressões e pendências ela usa o id 'N<id da nota>' no lugar
  // do id do pedido, com o número do pedido que foi conferido. idNota('N123') = 123; id de pedido = 0.
  const idNota = id => /^N\d+$/.test(String(id)) ? Number(String(id).slice(1)) : 0;
  // número da nota do pedido no Bling ('' se ainda não tem nota ou o Bling não respondeu). cache = notas já lidas no Concluir
  async function numeroNota(pedidoId, cache) {
    const n = x => /^\d+$/.test(String(x || '').trim()) ? String(Number(x)) : String(x || '').trim();
    const c = cache && cache.get(String(pedidoId)); if (c && c.numero) return n(c.numero);
    try {
      if (idNota(pedidoId)) return n(((await bling('get', '/nfe/' + idNota(pedidoId))).data || {}).numero);
      const ped = (await bling('get', '/pedidos/vendas/' + pedidoId)).data || {}, nid = ped.notaFiscal && Number(ped.notaFiscal.id);
      if (!nid) return '';
      return n(((await bling('get', '/nfe/' + nid)).data || {}).numero);
    } catch (e) { return ''; }
  }
  const planilhaMaqLigada = async () => !!(await cfgGet('PLANILHA_MAQ_URL')) && !!(await cfgGet('PLANILHA_MAQ_TOKEN'));
  // Máquina de recorte (02/12/2026): quem compra a máquina sai com duas notas feitas juntas, a da máquina (R$ 2.500 ou R$ 5.997, um item só:
  // "MAQUINA DE RECORTE") e a das películas/acessórios. Quem manda na caixa é sempre o pedido da máquina: a nota e a etiqueta de envio
  // são as dele, em qualquer transportadora. O pedido da máquina costuma estar "Atendido" com a venda mais velha que a janela da busca
  // (não entra na lista da separação): por isso é procurado direto no Bling, pelo cliente do pedido aberto.
  const VALOR_MAQUINA = [2500, 5997];
  const itemMaquina = i => String((i && i.codigo) || '').trim().toUpperCase() === 'MAQUINAREC' || /^m[aá]quina de recorte$/i.test(String((i && (i.nome || i.descricao)) || '').trim());
  const soMaquina = itens => lista(itens).length === 1 && itemMaquina(lista(itens)[0]);
  const valorMaquina = det => [det.total, det.totalProdutos, ...lista(det.itens).map(i => Number(i.valor) * Number(i.quantidade || 1))].some(v => VALOR_MAQUINA.some(m => Math.abs(Number(v) - m) < 0.01));
  // p = { id, numero, vendidos }. Devolve { id, numero, cliente, transportadora } do pedido da máquina do mesmo cliente, feito junto
  // (até 3 dias de diferença), ou null. Fica de fora: cancelado, já conferido ou já impresso pelo WMS (a máquina de uma compra anterior)
  // e o que está na lista da separação (esse aparece em "Mesma caixa?" e a pessoa escolhe).
  async function maquinaDoPedido(p, fora = []) {
    if (soMaquina(p.vendidos)) return null;
    const det = (await bling('get', '/pedidos/vendas/' + p.id)).data || {}, cid = det.contato && det.contato.id;
    if (!cid) return null;
    const dia = (b, n) => new Date(Date.parse(b + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
    const base = /^\d{4}-\d{2}-\d{2}/.test(String(det.data || '')) ? String(det.data).slice(0, 10) : agora().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    const lst = (await bling('get', `/pedidos/vendas?pagina=1&limite=100&idContato=${encodeURIComponent(cid)}&dataInicial=${dia(base, -3)}&dataFinal=${dia(base, 3)}`)).data || [];
    const pula = new Set([String(p.id), ...fora.map(String)]), perto = x => Math.abs(Number(x.numero || 0) - Number(det.numero || p.numero || 0));
    const cand = lst.filter(x => x && !pula.has(String(x.id)) && Number(x.situacao && x.situacao.id) !== 12 && (!x.contato || !x.contato.id || String(x.contato.id) === String(cid)))
      .sort((a, b) => (VALOR_MAQUINA.includes(Number(b.total)) - VALOR_MAQUINA.includes(Number(a.total))) || perto(a) - perto(b)).slice(0, 4);
    const achados = []; let temPedido = false; // temPedido: a máquina deste cliente tem pedido (mesmo já usado ou na lista): não procura a nota solta
    for (const c of cand) {
      let d2; try { d2 = (await bling('get', '/pedidos/vendas/' + c.id)).data; } catch (e) { continue; }
      if (!d2 || !soMaquina(d2.itens) || Number(d2.situacao && d2.situacao.id) === 12 || String((d2.contato && d2.contato.id) || '') !== String(cid)) continue;
      if (/^\d{4}-\d{2}-\d{2}/.test(String(d2.data || '')) && Math.abs(Date.parse(String(d2.data).slice(0, 10)) - Date.parse(base)) > 3 * 864e5) continue;
      const id = String(d2.id); temPedido = true;
      const s = (await q('select conferido_em, saiu_sem_wms, fora_da_lista from separacoes where pedido_id=$1', [id]))[0];
      if (s && (s.conferido_em || (!s.saiu_sem_wms && !s.fora_da_lista))) continue;
      if ((await q('select 1 from impressoes where pedido_id=$1 limit 1', [id])).length) continue;
      achados.push({ id, numero: String(d2.numero || ''), cliente: String((d2.contato && d2.contato.nome) || ''), transportadora: transpMarket(await transporteDe(d2), d2.numeroLoja), certo: valorMaquina(d2) });
    }
    const m = achados.find(x => x.certo) || achados[0] || null; // o valor (2.500 / 5.997) desempata; o item único "máquina de recorte" é o que decide
    if (m) delete m.certo;
    return m || temPedido ? m : notaDaMaquina(det, base);
  }
  // Nota da máquina sem pedido de venda (15/12/2026): é o normal na empresa. A máquina sai numa nota de remessa feita à parte, só com ela,
  // para o mesmo cliente (CPF/CNPJ ou cadastro). A busca de notas do Bling não filtra por cliente: lista por data de emissão, de 3 dias antes
  // da venda até hoje (no máximo 20 dias depois), e abre só as do cliente. Fica de fora a nota cancelada, recusada ou que já saiu pelo WMS.
  // Usada = foi para a fila ou um pedido já foi concluído com ela (separacoes.nota.maq: vale mesmo sem imprimir, ex.: Cidade ou nota não autorizada)
  const notaUsada = async nid => (await q("select 1 from impressoes where pedido_id=$1 or (tipo='DANFE' and dados->>'nfId'=$2) limit 1", ['N' + nid, String(nid)])).length > 0
    || (await q("select 1 from separacoes where nota->>'maq'=$1 limit 1", [String(nid)])).length > 0;
  const notaSerie = x => String(x || '').replace(/^0+(?=\d)/, '');
  // As máquinas com nota de antes desta data já foram enviadas (Eduardo, 15/12/2026): a busca automática não olha para elas.
  // Digitada na conferência, a nota antiga continua valendo. config MAQ_NOTAS_DESDE (AAAA-MM-DD) muda a data.
  const MAQ_DESDE = '2026-12-15';
  const NOTA_MORTA = [2, 4, 9]; // cancelada, rejeitada, denegada
  const maqDaNota = n => ({ id: 'N' + n.id, nota: true, numero: notaSerie(n.numero), cliente: String((n.contato && n.contato.nome) || ''),
    transportadora: String((n.transporte && n.transporte.transportador && n.transporte.transportador.nome) || '').trim() });
  async function notaDaMaquina(det, base) {
    const doc = docCliente(det), cid = String((det.contato && det.contato.id) || '');
    const dia = n => new Date(Date.parse(base + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), amanha = new Date(agora().getTime() + 864e5).toISOString().slice(0, 10);
    const ate = dia(20) < amanha ? dia(20) : amanha, minhas = new Map();
    const corte = (await cfgGet('MAQ_NOTAS_DESDE')) || MAQ_DESDE, desde = dia(-3) > corte ? dia(-3) : corte;
    if (desde > ate) return null;
    for (let pg = 1; pg <= 15; pg++) {
      const l = (await bling('get', `/nfe?pagina=${pg}&limite=100&tipo=1&dataEmissaoInicial=${encodeURIComponent(desde + ' 00:00:00')}&dataEmissaoFinal=${encodeURIComponent(ate + ' 23:59:59')}`)).data || [];
      for (const n of l) { const d = String((n.contato && n.contato.numeroDocumento) || '').replace(/\D/g, '');
        if (!NOTA_MORTA.includes(Number(n.situacao)) && ((doc && d === doc) || (cid && String((n.contato && n.contato.id) || '') === cid))) minhas.set(String(n.id), n); }
      if (l.length < 100) break;
      if (pg === 15) erro('notas demais no período');
    }
    const achadas = [];
    for (const id of [...minhas.keys()].sort((a, b) => Number(b) - Number(a)).slice(0, 8)) { // mais novas primeiro
      const n = (await bling('get', '/nfe/' + id)).data;
      if (n && soMaquina(n.itens) && !NOTA_MORTA.includes(Number(n.situacao)) && !(await notaUsada(id))) achadas.push(n);
    }
    // nota que é de um pedido (a exceção): quem imprime é o pedido dela
    if (achadas.length && cid) {
      const ls = (await bling('get', `/pedidos/vendas?pagina=1&limite=100&idContato=${encodeURIComponent(cid)}&dataInicial=${dia(-30)}&dataFinal=${ate}`)).data || [];
      for (const x of ls.filter(y => String(y.id) !== String(det.id) && Number(y.situacao && y.situacao.id) !== 12 && (!y.contato || !y.contato.id || String(y.contato.id) === cid)).slice(0, 10)) {
        const d2 = (await bling('get', '/pedidos/vendas/' + x.id)).data, nid = d2 && d2.notaFiscal && String(d2.notaFiscal.id), i = achadas.findIndex(y => String(y.id) === nid);
        if (i >= 0) achadas.splice(i, 1);
      }
    }
    const n = achadas.find(x => valorMaquina({ total: x.valorNota, itens: x.itens })) || achadas[0];
    return n ? { ...maqDaNota(n), outras: achadas.filter(x => x !== n).map(x => notaSerie(x.numero)) } : null;
  }
  // A máquina que a conferência mostrou (achada ou digitada), pelo id: o Concluir usa exatamente ela, sem procurar de novo
  async function maquinaPorId(id) {
    if (idNota(id)) {
      const n = (await bling('get', '/nfe/' + idNota(id))).data;
      if (!n || !soMaquina(n.itens) || NOTA_MORTA.includes(Number(n.situacao))) erro('A nota da máquina mudou no Bling. Volte e abra a conferência de novo.');
      if (await notaUsada(n.id)) erro(`A nota da máquina (${notaSerie(n.numero)}) já saiu com outro pedido. Volte e abra a conferência de novo.`);
      return maqDaNota(n);
    }
    const d2 = (await bling('get', '/pedidos/vendas/' + encodeURIComponent(id))).data;
    if (!d2 || Number(d2.situacao && d2.situacao.id) === 12) erro('O pedido da máquina mudou no Bling. Volte e abra a conferência de novo.');
    const s = (await q('select conferido_em from separacoes where pedido_id=$1', [String(d2.id)]))[0];
    if ((s && s.conferido_em) || (await q('select 1 from impressoes where pedido_id=$1 limit 1', [String(d2.id)])).length) erro(`O pedido da máquina (#${d2.numero}) já saiu pelo WMS. Volte e abra a conferência de novo.`);
    return { id: String(d2.id), numero: String(d2.numero || ''), cliente: String((d2.contato && d2.contato.nome) || ''), transportadora: transpMarket(await transporteDe(d2), d2.numeroLoja) };
  }
  // Pedido da máquina digitado na conferência (07/12/2026): quando a busca pelo cliente não acha (máquina lançada em outro cadastro,
  // ex.: K M DE LYRA), a pessoa informa o número e a etiqueta e a DANFE saem por ele. Não exige o mesmo cliente nem o item "máquina".
  async function maquinaPorNumero(numero, pedidoId) {
    const n = notaSerie(String(numero || '').replace(/\D/g, '')); if (!n) erro('Digite o número da nota da máquina.');
    // a máquina normalmente só tem nota, sem pedido (15/12/2026): primeiro a nota com esse número que seja só da máquina; senão, o pedido
    let notas = []; try { notas = (await bling('get', `/nfe?pagina=1&limite=100&tipo=1&numero=${n}`)).data || []; } catch (e) { if (!escopoNf(e.message)) throw e; /* sem o escopo de notas: segue pelo pedido */ }
    for (const y of notas.filter(z => notaSerie(z.numero) === n && !NOTA_MORTA.includes(Number(z.situacao))).slice(0, 3)) {
      const nf = (await bling('get', '/nfe/' + y.id)).data; if (!nf || !soMaquina(nf.itens)) continue;
      if (await notaUsada(nf.id)) erro(`A nota ${n} já saiu pelo WMS (já foi impressa).`);
      return { ...maqDaNota(nf), itens: lista(nf.itens).map(i => ({ codigo: String(i.codigo || ''), nome: String(i.descricao || ''), qtd: Number(i.quantidade || 1) })), ehMaquina: true };
    }
    const lst = (await bling('get', `/pedidos/vendas?pagina=1&limite=100&numero=${n}`)).data || [];
    const x = lst.find(y => String(y.numero) === n); if (!x) erro(`Nota da máquina ou pedido ${n} não encontrado no Bling.`);
    if (String(x.id) === String(pedidoId)) erro(`O #${n} é o próprio pedido que está sendo conferido.`);
    const d2 = (await bling('get', '/pedidos/vendas/' + x.id)).data || {};
    if (Number(d2.situacao && d2.situacao.id) === 12) erro(`O pedido #${n} está cancelado no Bling.`);
    const id = String(d2.id || x.id), s = (await q('select conferido_em from separacoes where pedido_id=$1', [id]))[0];
    if ((s && s.conferido_em) || (await q('select 1 from impressoes where pedido_id=$1 limit 1', [id])).length) erro(`O pedido #${n} já saiu pelo WMS (já foi conferido ou impresso).`);
    // nota e pedido têm numeração parecida: um pedido sem máquina com esse número é de outra venda
    if (!lista(d2.itens).some(itemMaquina)) erro(`O número ${n} não é de nota nem de pedido de máquina de recorte. Confira o número da nota.`);
    const itens = lista(d2.itens).map(i => ({ codigo: String(i.codigo || ''), nome: String(i.descricao || i.nome || ''), qtd: Number(i.quantidade || 1) }));
    return { id, numero: String(d2.numero || n), cliente: String((d2.contato && d2.contato.nome) || ''), transportadora: transpMarket(await transporteDe(d2), d2.numeroLoja),
      itens, ehMaquina: itens.some(itemMaquina) };
  }
  async function brindeDoPedido(d) {
    const p = (await q('select pedido_id, numero, numero_loja, cliente, transportadora, vendidos from separacoes where pedido_id=$1', [String(d.pedidoId)]))[0]; if (!p) erro('Pedido não encontrado.');
    // a conferência já avisa quando a nota e a etiqueta vão sair pelo pedido da máquina (o Bling fora do ar não trava: só não avisa)
    const maqP = ehMarket(p) ? Promise.resolve(null) : maquinaDoPedido({ id: p.pedido_id, numero: p.numero, vendidos: p.vendidos }).then(m => m && { id: m.id, numero: m.numero, transportadora: (m.nota && p.transportadora) || m.transportadora, ...(m.nota ? { nota: true, outras: m.outras } : {}) }, () => null);
    // Shopee e Mercado Livre não ficam na planilha PEDIDOS: não consulta (a busca é só pelo nome e poderia achar o brinde de um lojista com o mesmo nome)
    if (ehMarket(p)) return { configurada: true, marketplace: true, achou: false, brindes: '', envio: '', maquina: null };
    let j; try { j = await planilha('lookup', p.cliente); } catch (e) { return { configurada: true, erro: e.message, brindes: '', envio: '', maquina: await maqP }; }
    if (!j) return { configurada: false, brindes: '', envio: '', maquina: await maqP };
    const l = j.linhas || [];
    return { configurada: true, achou: l.length > 0, brindes: [...new Set(l.map(x => x.brindes).filter(Boolean))].join(', '), envio: [...new Set(l.map(x => x.envio).filter(Boolean))].join(', '), maquina: await maqP };
  }
  // Conferido na bancada: muda a situação no Bling, pede a etiqueta de envio e põe na fila da bancada,
  // dá baixa no brinde e marca PEDIDO PRONTO na planilha. O que falhar vira aviso (o pedido continua conferido).
  // Pedidos do mesmo cliente na mesma caixa (d.juntos = [{pedidoId, conferidos}]): todos são conferidos juntos.
  // Só o pedido que tem o frete (ex.: o da máquina) imprime: a etiqueta de envio e a DANFE dele. Os outros só vão junto na caixa.
  // Só estas transportadoras têm etiqueta de envio (Correios, Melhor Envio: Azul e Latam, Shopee, Mercado Livre).
  // As outras (Braspress, Rodonaves…) saem só com a DANFE. Sem transportadora no pedido: tenta a etiqueta como antes.
  const ETIQUETA_TRANSP = /correios|sedex|\bpac\b|mini ?envios?|melhor ?envio|\bazul\b|latam|[eé]\s*f[aá]cil|shopee|mercado ?(livre|envios?)|loggi|\bj\s*&\s*t\b/i; // Loggi e J&T: etiqueta + DANFE
  // Cidade / Em mãos (05/12/2026): nem etiqueta de envio nem DANFE
  const temEtiquetaEnvio = x => !ehLocal(x) && (!String(x.transportadora || '').trim() || ETIQUETA_TRANSP.test(x.transportadora));
  // Shopee e Mercado Livre: só a etiqueta de envio (a DANFE simplificada não é impressa)
  const SO_ETIQUETA = /shopee|mercado ?(livre|envios?)/i;
  const semDanfe = x => SO_ETIQUETA.test(String(x.transportadora || ''));
  // Shopee e Mercado Livre não ficam na planilha PEDIDOS: o Concluir não marca PEDIDO PRONTO (nem vira pendência)
  const semPlanilha = x => SO_ETIQUETA.test(transpMarket(x.transportadora, x.numeroLoja !== undefined ? x.numeroLoja : x.numero_loja));
  const ehMarket = semPlanilha; // Shopee / Mercado Livre: etiqueta própria por pedido
  // Cliente do pedido no Bling: CPF/CNPJ (só os números) e cidade/UF da entrega (etiqueta do transporte), para "Mesma caixa?"
  const docCliente = det => String((det && det.contato && det.contato.numeroDocumento) || '').replace(/\D/g, '');
  const cidadeCliente = det => { const e = (det && det.transporte && det.transporte.etiqueta) || {};
    return norm([e.municipio, e.uf].map(x => String(x || '').trim()).filter(Boolean).join('/')); };
  // Dois pedidos com o mesmo nome são do mesmo cliente? Os dois com CPF/CNPJ: compara o documento. Sem documento em
  // algum: compara a cidade (os dois precisam ter). Sem nada para comparar: não junta (homônimo não vira "mesma caixa").
  // Pedido antigo, buscado antes de existir a coluna (null): vale só o nome, como era.
  function mesmoCliente(a, b) {
    if (a.cliente_doc == null || b.cliente_doc == null) return true;
    if (a.cliente_doc && b.cliente_doc) return a.cliente_doc === b.cliente_doc;
    return !!a.cliente_cidade && a.cliente_cidade === b.cliente_cidade;
  }
  const escopoLog = m => /scope|escopo|403/i.test(m) ? ' (ligue o escopo "Logísticas" no app do Bling e reconecte)' : '';
  const escopoNf = m => /scope|escopo|403/i.test(m) ? ' (ligue o escopo "Notas Fiscais" no app do Bling e reconecte)' : '';
  // Cada passo do Concluir separado, para o "Tentar de novo" das pendências refazer só aquele passo.
  // Situação "conferido" no Bling (sem situação escolhida em Ajustes: nada a fazer)
  // Situação escolhida em Ajustes. O Bling só aceita as transições do fluxo de situações da conta: pedido de venda direta
  // em "Em separação" não vai para "Verificado" (erro "Não há transições definidas"), só para "Verificado Interno".
  // Nesse caso tenta as outras situações "Verificado…" (Interno primeiro para venda direta, Externo para loja virtual).
  const SEM_TRANSICAO = /transi[cç](?:[aã]o|[oõ]es) definid|n[aã]o h[aá] transi/i;
  async function situacaoConferido(x) {
    const sit = String((await cfgGet('SIT_CONFERIDO')) || ''); if (!sit) return;
    try { await bling('patch', `/pedidos/vendas/${x.id}/situacoes/${sit}`); return sit; }
    catch (e) {
      if (!SEM_TRANSICAO.test(e.message)) throw e;
      const nomes = { ...SITUACOES_PADRAO, ...JSON.parse((await cfgGet('SEP_NOMES')) || '{}') };
      const loja = !!String(x.numeroLoja || x.numero_loja || '').trim(), pref = n => /intern/i.test(n) ? (loja ? 1 : 0) : /extern/i.test(n) ? (loja ? 0 : 1) : 2;
      const alt = Object.keys(nomes).filter(id => id !== sit && /verificad/i.test(nomes[id])).sort((a, b) => pref(nomes[a]) - pref(nomes[b]));
      for (const id of alt) {
        try { await bling('patch', `/pedidos/vendas/${x.id}/situacoes/${id}`); return id; }
        catch (e2) { if (!SEM_TRANSICAO.test(e2.message)) throw e2; }
      }
      throw e;
    }
  }
  // Conferido no WMS e ainda numa situação "a separar" no Bling (a troca falhou no Concluir): a busca automática tenta de novo,
  // até 3 pedidos por rodada, cada um no máximo uma vez por hora e 3 vezes no total. Deu certo: some do Checkout do Bling.
  async function reconferirSituacao(inicio) {
    if (!(await cfgGet('SIT_CONFERIDO'))) return 0;
    const antes = JSON.parse((await cfgGet('SIT_RETENTA')) || '{}'), tent = {}, agoraMs = Date.now(); let n = 0, ok = 0;
    const rs = await q(`select pedido_id, numero_loja, pendencias from separacoes where status='SEPARADO' and conferido_em is not null
                         and conferido_em < now() - interval '5 minutes' and not fora_da_lista and not saiu_sem_wms order by conferido_em desc limit 30`);
    for (const r of rs) {
      const [vezes, ultima] = antes[r.pedido_id] || [0, 0]; tent[r.pedido_id] = [vezes, ultima];
      if (vezes >= 3 || agoraMs - ultima < 3600e3 || n >= 3 || Date.now() - inicio > 20000) continue;
      n++; tent[r.pedido_id] = [vezes + 1, agoraMs];
      try {
        await situacaoConferido({ id: r.pedido_id, numeroLoja: r.numero_loja }); ok++;
        const ps = lista(r.pendencias).map(p => p.tipo === 'situacao' && !p.resolvido ? { ...p, resolvido: agora().toISOString(), resolvidoPor: 'WMS', como: 'refeito' } : p);
        await q('update separacoes set fora_da_lista=true, pendencias=$2::text::jsonb where pedido_id=$1', [r.pedido_id, JSON.stringify(ps)]);
        delete tent[r.pedido_id];
      } catch (e) { /* tenta na próxima hora */ }
    }
    await cfgSet('SIT_RETENTA', JSON.stringify(tent));
    return ok;
  }
  // link da etiqueta (ZPL) de um envio feito direto na nota; '' = a nota não tem envio no Bling (404)
  async function etiquetaDaNota(nid) {
    try { const r = ((await bling('get', `/logisticas/etiquetas?formato=ZPL&idsVendas[]=${nid}`)).data || [])[0]; return (r && r.link) || ''; }
    catch (e) { if (/\b404\b/.test(e.message)) return ''; throw e; }
  }
  // etiqueta de envio: uma só, do primeiro pedido que tiver (Melhor Envio, senão Bling). nfDe(x) = nota do pedido (para o Melhor Envio) ou null
  async function etiquetaNaFila(peds, bancada, u, nfDe, tag) {
    const comMe = !!(await cfgGet('ME_REFRESH'));
    let etiqueta = false, envio = null, origem = ''; const semEtq = [], errosEtq = [], obs = [];
    for (const x of peds.filter(temEtiquetaEnvio)) {
      if (etiqueta) break;
      const nf = comMe ? await nfDe(x) : null;
      if (nf) {
        try { const m = await etiquetaMe(nf);
          if (m) { await q('insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario) values($1,$2,$3,$4,$5,$6)', [bancada, x.id, x.numero, x.cliente, 'melhorenvio:' + m.id, u.nome]);
            etiqueta = true; envio = x; origem = 'Melhor Envio' + (m.servico ? ' · ' + m.servico : ''); continue; } }
        catch (e) { errosEtq.push(tag(x) + 'Melhor Envio: ' + e.message); }
      }
      if (idNota(x.id)) { // envio feito na nota, sem pedido (Correios, #11203, 16/12/2026): o Bling entrega a etiqueta pelo id da nota, só em ZPL
        try {
          if (await etiquetaDaNota(idNota(x.id))) { // o link vence em 1 h: a fila guarda a nota e pede um novo ao imprimir
            await q('insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario) values($1,$2,$3,$4,$5,$6)', [bancada, x.id, x.numero, x.cliente, 'blingnota:' + idNota(x.id), u.nome]);
            etiqueta = true; envio = x; origem = 'Bling';
          } else semEtq.push('');
        } catch (e) { errosEtq.push(tag(x) + 'Etiqueta: ' + e.message + escopoLog(e.message)); }
        continue;
      }
      try {
        const r = ((await bling('get', `/logisticas/etiquetas?formato=PDF&idsVendas[]=${x.id}`)).data || [])[0];
        if (r && r.link) {
          await q('insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario) values($1,$2,$3,$4,$5,$6)', [bancada, x.id, x.numero, x.cliente, r.link, u.nome]);
          etiqueta = true; envio = x; origem = 'Bling'; if (r.observacao) obs.push(tag(x) + 'Bling: ' + r.observacao);
        } else semEtq.push(r && r.observacao ? tag(x) + r.observacao : '');
      } catch (e) { if (/\b404\b/.test(e.message)) semEtq.push(tag(x) + 'sem envio no Bling'); else errosEtq.push(tag(x) + 'Etiqueta: ' + e.message + escopoLog(e.message)); } // 404: pedido sem logística
    }
    return { etiqueta, envio, origem, semEtq, errosEtq, obs };
  }
  // DANFE simplificada de um pedido na fila (junto = pedidos na mesma caixa: a etiqueta mostra de qual pedido é)
  async function danfeNaFila(x, nf, bancada, u, junto) {
    const dados = junto ? { ...nf, junto: `${x.nota ? 'Máquina · ' : ''}Pedido #${x.numero}` } : nf;
    await q("insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario,tipo,dados) values($1,$2,$3,$4,'',$5,'DANFE',$6::text::jsonb)",
      [bancada, x.id, x.numero, x.cliente, u.nome, JSON.stringify(dados)]);
  }
  // brinde do pedido: devolve o que deu errado ('' = baixou tudo). A baixa é idempotente (repetir refaz só o que faltou)
  async function brindeDoConcluir(p, texto, u) {
    const b = await baixarBrinde({ pedido: p.numero, cliente: p.cliente, texto, usuario: u.nome });
    return [b.erro ? 'Brinde não baixou: ' + b.erro : '', b.semMapa && b.semMapa.length ? 'Brinde sem SKU na aba Brindes (não baixou): ' + b.semMapa.join(', ') : ''].filter(Boolean).join(' · ');
  }
  // PEDIDO PRONTO na planilha: devolve o que deu errado ('' = marcou ou a planilha não está configurada)
  // nf: número da nota do pedido (o script grava na coluna NF da linha, só se ela estiver vazia)
  async function planilhaPronto(p, qual, nf) {
    const j = await planilha('done', p.cliente, qual, nf ? { nf } : null);
    return j && !(j.atualizadas || []).length ? (qual === 'maq' ? 'Planilha das máquinas' : 'Planilha') + ': nenhuma linha em EXPEDIÇÃO com o nome ' + p.cliente + '.' : '';
  }
  async function finalizarPedido(u, d) {
    const bancada = [1, 2].includes(Number(d.bancada)) ? Number(d.bancada) : 1;
    const juntos = (Array.isArray(d.juntos) ? d.juntos : []).filter(j => j && j.pedidoId && String(j.pedidoId) !== String(d.pedidoId));
    const todos = [{ pedidoId: d.pedidoId, conferidos: d.conferidos }, ...juntos];
    // pedido da máquina digitado na conferência: confere antes de marcar o pedido como conferido (número errado não conclui)
    const jaConf = (await q('select 1 from separacoes where pedido_id=$1 and conferido_em is not null', [String(d.pedidoId)])).length > 0; // repetiu: cai no aviso de já conferido
    const maqDigitada = jaConf || d.semMaquina ? null : d.maquinaId ? await maquinaPorId(String(d.maquinaId)) : d.maquinaNumero ? await maquinaPorNumero(d.maquinaNumero, d.pedidoId) : null;
    const peds = await tx(async qq => {
      await travar(qq, 601);
      const out = [];
      let podeJuntar = null; // ids que o servidor aceita na mesma caixa (mesmo cliente: CPF/CNPJ ou cidade), do 1º pedido
      for (const j of todos) {
        const p = await montarPedido(j.pedidoId, qq);
        if (p.conferidoEm && j === todos[0]) return null; // já conferido (ex.: repetiu depois de cair a internet)
        if (j === todos[0]) podeJuntar = new Set((p.juntos || []).map(x => String(x.id)));
        // tela antiga ou chamada à mão não junta pedido de outro cliente (só um deles imprimiria etiqueta e DANFE)
        else if (!podeJuntar.has(String(p.id))) erro(`O pedido #${p.numero} não é do mesmo cliente do pedido #${out[0].numero} (ou já foi conferido): não vai na mesma caixa. Confira um de cada vez.`);
        if (p.conferidoEm) erro(`O pedido #${p.numero} já foi conferido.`);
        if (juntos.length && ehMarket(p)) erro(`O pedido #${p.numero} é de ${p.transportadora}: cada pedido sai com a etiqueta dele. Confira um de cada vez.`);
        if (p.status !== 'SEPARADO') {
          const falta = p.linhas.filter(l => l.separado < l.qtd);
          if (falta.length) erro(`${juntos.length ? `Pedido #${p.numero}: a` : 'A'}inda falta separar: ${falta.map(l => l.codigo).join(', ')}.`);
          await qq("update separacoes set status='SEPARADO', separado_em=now(), usuario=$2 where pedido_id=$1", [p.id, u.nome]);
        }
        const lidos = j.conferidos || {};
        const falta = p.confere.filter(v => Number(lidos[v.codigo] || 0) < v.qtd);
        if (falta.length) erro(`Confira todos os itens antes${juntos.length ? ` (pedido #${p.numero})` : ''}: falta ${falta.map(v => v.codigo).join(', ')}.`);
        await qq('update separacoes set conferido_em=now(), conferido_por=$2 where pedido_id=$1', [p.id, u.nome]);
        out.push(await montarPedido(p.id, qq));
      }
      return out;
    });
    if (!peds) { // não imprime de novo: para isso existe "Imprimir de novo"
      const p = await montarPedido(d.pedidoId);
      return { pedido: p, juntos: [], repetido: true, etiqueta: false, soDanfe: false, semDanfe: false, transportadora: p.transportadora || '', origem: '', danfe: false, danfes: 0, envio: '', envioId: '', bancada, pendencias: 0,
        avisos: ['Este pedido já estava conferido: nada foi impresso de novo. Se a etiqueta não saiu, use "Imprimir de novo".'] };
    }
    const p = peds[0], avisos = [];
    // sem transportadora: a planilha pode já ter a FORMA DE ENVIO (cidade, em mãos) que não tinha quando o pedido chegou
    for (const x of peds) if (!String(x.transportadora || '').trim()) {
      const t = await transpDaPlanilha(x.cliente); if (t) { x.transportadora = t; await q("update separacoes set transportadora=$2 where pedido_id=$1", [x.id, t]); }
    }
    // pedido da máquina de recorte: um dos conferidos juntos ou, fora da lista, achado no Bling pelo cliente. A nota e a etiqueta são sempre as dele
    let maq = peds.find(x => soMaquina(x.vendidos)) || null, maqFora = false;
    if (!maq && maqDigitada && !peds.some(x => String(x.id) === maqDigitada.id)) { maq = maqDigitada; maqFora = true; }
    if (!maq && !d.semMaquina && !ehMarket(p)) { try { maq = await maquinaDoPedido(p, peds.map(x => x.id)); maqFora = !!maq; } catch (e) { avisos.push(`Não consegui procurar a nota da máquina de recorte deste cliente (${e.message}). Se a máquina vai nesta caixa, imprima a nota dela pelo Bling.`); } }
    // nota da máquina sem pedido: na fila e nas pendências ela leva o número do pedido conferido; a transportadora é a da caixa
    const nfMaq = maq && maq.nota ? maq.numero : '';
    if (nfMaq) maq = { ...maq, numero: p.numero, transportadora: String(p.transportadora || '').trim() || maq.transportadora };
    if (nfMaq) await q("update separacoes set nota=coalesce(nota, '{}'::jsonb) || jsonb_build_object('maq', $2::text) where pedido_id=$1", [p.id, String(idNota(maq.id))]);
    // etiqueta: primeiro a do pedido da máquina; sem ela, a dos outros pedidos da caixa (05/12/2026: na A R PAIVA a etiqueta do Melhor Envio
    // estava na nota dos produtos, não na da máquina). A DANFE continua só a da máquina (escolha do Eduardo).
    const varios = peds.length > 1 || maqFora, alvo = maq ? (temEtiquetaEnvio(maq) ? [maq, ...peds.filter(x => x !== maq)] : [maq]) : peds; // máquina pela Braspress: só a DANFE (a etiqueta do outro pedido não vale)
    const tag = x => varios ? (x.nota ? `Nota da máquina (${nfMaq}): ` : `Pedido #${x.numero}: `) : '';
    // o que falhar fica guardado no pedido (Separação › Conferidos com pendência), com "Tentar de novo" e "Resolvido por fora"
    const pend = new Map(peds.map(x => [x.id, []]));
    const anota = (x, tipo, msg, extra) => pend.get(x.id).push({ id: uuid().replace(/-/g, '').slice(0, 12), tipo, msg: String(msg).slice(0, 500), em: agora().toISOString(), por: u.nome, bancada, ...(extra || {}) });
    if (d.brinde && String(d.brinde).trim()) {
      let m = ''; try { m = await brindeDoConcluir(p, d.brinde, u); } catch (e) { m = 'Brinde não baixou: ' + e.message; }
      if (m) { avisos.push(m); anota(p, 'brinde', m, { texto: String(d.brinde) }); } // texto inteiro: é a chave da baixa (cortar baixaria de novo o que já saiu)
    }
    // nota fiscal de cada pedido (DANFE simplificada e busca da etiqueta no Melhor Envio)
    const comDanfe = (await cfgGet('IMPRIMIR_DANFE')) !== '0', comMe = !!(await cfgGet('ME_REFRESH'));
    const nfs = new Map(), nfErros = new Map();
    if (comDanfe || comMe) for (const x of (maqFora ? [maq, ...peds] : peds)) { try { nfs.set(x.id, (await danfeGuardada(x.id)) || await danfeDoPedido(x.id)); } catch (e) { nfErros.set(x.id, e); } }
    for (const x of peds) { try { await situacaoConferido(x); } catch (e) { const m = 'Situação no Bling não mudou: ' + e.message; avisos.push(tag(x) + m); anota(x, 'situacao', m); } }
    const comEtq = alvo.filter(temEtiquetaEnvio), soDanfe = !comEtq.length; // ex.: Braspress: não tem etiqueta de envio, só a DANFE
    const et = await etiquetaNaFila(alvo, bancada, u, async x => nfs.get(x.id) || null, tag);
    const { etiqueta, envio, origem, semEtq, errosEtq } = et; avisos.push(...et.obs);
    // pedido sozinho: todo erro aparece; pedidos juntos: só se nenhum deu etiqueta (o pedido sem frete não tem etiqueta mesmo)
    if (alvo.length === 1 || !etiqueta) avisos.push(...errosEtq); else avisos.push(...errosEtq.filter(a => /Melhor Envio/.test(a) && a.startsWith(tag(envio))));
    if (!etiqueta && semEtq.length) avisos.push((maq && varios ? (nfMaq ? `Nem a nota da máquina (${nfMaq}) nem o pedido têm etiqueta` : `Nem o pedido da máquina (#${maq.numero}) nem o outro têm etiqueta`) : peds.length > 1 ? 'Nenhum dos pedidos tem etiqueta' : 'Nem o Bling nem o Melhor Envio têm etiqueta para este pedido') + (semEtq.filter(Boolean).length ? ': ' + semEtq.filter(Boolean).join('; ') : '.'));
    if (!etiqueta && !soDanfe) anota(p, 'etiqueta', [...errosEtq, ...semEtq.filter(Boolean)].join(' · ') || 'Nem o Bling nem o Melhor Envio têm etiqueta para este pedido.', { pedidos: comEtq.map(x => x.id), ...(maqFora ? { de: maq } : {}) });
    // DANFE: só a do pedido do envio (o que tem o frete); sem etiqueta nenhuma, a do pedido aberto na conferência
    const local = ehLocal(maq || p); // Cidade / Em mãos: nada vai para a impressora
    let danfe = 0; const pulaDanfe = semDanfe(maq || envio || p) || local;
    if (comDanfe && !pulaDanfe) {
      const x = maq || envio || p;
      try {
        const nf = nfs.get(x.id); if (!nf) throw nfErros.get(x.id) || new Error('nota não encontrada');
        await danfeNaFila(x, nf, bancada, u, varios); danfe++;
      } catch (e) { const m = 'DANFE simplificada: ' + e.message + escopoNf(e.message); avisos.push(tag(x) + m); anota(maqFora ? p : x, 'danfe', m, { junto: varios, ...(maqFora ? { de: maq } : {}) }); }
    }
    // planilha: o pedido da máquina de recorte fica na planilha das máquinas (se ela estiver ligada) e não na PEDIDOS; os outros pedidos, na PEDIDOS
    const maqPlan = !!maq && await planilhaMaqLigada();
    // e o número da nota de cada um vai junto, para a coluna NF da planilha
    if (maqPlan) { let m = ''; try { m = await planilhaPronto(maq, 'maq', await numeroNota(maq.id, nfs)); } catch (e) { m = e.message; } if (m) { avisos.push(tag(maq) + m); anota(maqFora ? p : maq, 'planilha', m, { maq: true, nome: maq.cliente || '', pedidoMaq: String(maq.id) }); } }
    if (!semPlanilha(p) && !(maqPlan && soMaquina(p.vendidos))) { let m = ''; try { m = await planilhaPronto(p, '', await numeroNota(p.id, nfs)); } catch (e) { m = e.message; } if (m) { avisos.push(m); anota(p, 'planilha', m); } }
    let nPend = 0;
    for (const x of peds) { const l = pend.get(x.id); nPend += l.length; await q('update separacoes set pendencias=$2::text::jsonb where pedido_id=$1', [x.id, JSON.stringify(l)]); }
    const env = envio || (maq && danfe ? maq : null); // de qual pedido saiu a impressão (para "Imprimir de novo" e o acompanhamento)
    // o que o Concluir não fez porque não se aplica ou não está configurado (a tela mostra em cinza, não com o visto verde)
    const naoSeAplica = {
      situacao: (await cfgGet('SIT_CONFERIDO')) ? '' : 'Não configurado: nenhuma situação escolhida nos Ajustes da Separação (a situação no Bling não mudou)',
      planilha: semPlanilha(p) ? 'Não se aplica: ' + transpMarket(p.transportadora, p.numero_loja) + ' não fica na planilha'
        : maqPlan && soMaquina(p.vendidos) ? '' : !((await cfgGet('PLANILHA_URL')) && (await cfgGet('PLANILHA_TOKEN'))) ? 'Não configurado: a planilha PEDIDOS não está ligada (nada foi marcado)' : '' };
    return { pedido: p, juntos: peds.slice(1), naoSeAplica, etiqueta, soDanfe, semDanfe: pulaDanfe, local: local ? transpLocalDe((maq || p).transportadora) : '', transportadora: (maq || p).transportadora || '', origem, danfe: danfe > 0, danfes: danfe, envio: env ? env.numero : '', envioId: env ? (env.nota ? p.id : env.id) : '',
      maquina: maq && varios ? { numero: nfMaq || maq.numero, fora: maqFora, ...(nfMaq ? { nota: true } : {}) } : null, bancada, avisos, pendencias: nPend };
  }
  // ---- pendências do Concluir: o que falhou fica no pedido até alguém refazer ou marcar "Resolvido por fora"
  async function listaPendencias() {
    const rs = await q(`select pedido_id, numero, numero_loja, cliente, transportadora, conferido_em, conferido_por, pendencias from separacoes
                        where pendencias <> '[]'::jsonb and exists (select 1 from jsonb_array_elements(pendencias) e where e->>'resolvido' is null)
                        order by conferido_em desc nulls last limit 100`);
    return rs.map(r => ({ id: r.pedido_id, numero: r.numero, numeroLoja: r.numero_loja, cliente: r.cliente, transportadora: transpMarket(r.transportadora, r.numero_loja),
      conferidoEm: r.conferido_em, conferidoPor: r.conferido_por, pendencias: lista(r.pendencias).filter(x => !x.resolvido && !(x.tipo === 'planilha' && semPlanilha(r)))
        .map(x => ({ id: x.id, tipo: x.tipo, msg: x.msg, em: x.em, tentativas: x.tentativas || 0 })) })).filter(r => r.pendencias.length);
  }
  // muda uma pendência (ainda não resolvida) com o pedido travado
  async function mudarPendencia(pedidoId, id, fn) {
    return tx(async qq => {
      const r = (await qq('select pendencias from separacoes where pedido_id=$1 for update', [pedidoId]))[0];
      if (!r) erro('Pedido não encontrado.');
      const l = lista(r.pendencias), i = l.findIndex(x => x.id === id && !x.resolvido);
      if (i < 0) erro('Essa pendência já foi resolvida. Atualize a lista.');
      l[i] = fn(l[i]);
      await qq('update separacoes set pendencias=$2::text::jsonb where pedido_id=$1', [pedidoId, JSON.stringify(l)]);
      return l[i];
    });
  }
  // refaz só o passo da pendência. Devolve o que ainda deu errado ('' = deu certo)
  async function refazerPasso(u, pedidoId, pe) {
    const ped = async id => { const s = (await q('select pedido_id, numero, numero_loja, cliente, transportadora from separacoes where pedido_id=$1', [id]))[0];
      return s && { id: s.pedido_id, numero: s.numero, cliente: s.cliente, transportadora: transpMarket(s.transportadora, s.numero_loja) }; };
    const x = await ped(pedidoId); if (!x) erro('Pedido não encontrado.');
    const bancada = [1, 2].includes(Number(pe.bancada)) ? Number(pe.bancada) : 1;
    if (pe.tipo === 'situacao') {
      // o pedido já andou no Bling (nota, Atendido, Enviado): mudar de novo voltaria a situação para trás
      const det = (await bling('get', '/pedidos/vendas/' + x.id)).data, sit = String((det && det.situacao && det.situacao.id) ?? '');
      const aSeparar = JSON.parse((await cfgGet('SEP_SITUACOES')) || '[]').map(String);
      if (sit && !aSeparar.includes(sit)) return ''; // já saiu de "a separar": nada a fazer
      await situacaoConferido(x); return '';
    }
    if (pe.tipo === 'brinde') return brindeDoConcluir(x, pe.texto || '', u);
    if (pe.tipo === 'planilha') {
      if (semPlanilha(x)) return ''; // Shopee / Mercado Livre: não ficam na planilha
      // a planilha acha a linha só pelo nome do cliente: dias depois, a linha em EXPEDIÇÃO pode ser de outro pedido dele
      const c = (await q('select conferido_em from separacoes where pedido_id=$1', [x.id]))[0];
      if (c && c.conferido_em && Date.now() - new Date(c.conferido_em).getTime() > 6 * 3600000)
        return 'Passaram mais de 6 horas: a planilha acha a linha só pelo nome do cliente e poderia marcar outro pedido dele. Marque PEDIDO PRONTO à mão e toque em "Resolvido por fora".';
      if (pe.maq) { if (!pe.nome) return 'Sem o nome do cliente da máquina: marque PEDIDO PRONTO à mão e toque em "Resolvido por fora".'; return planilhaPronto({ cliente: pe.nome }, 'maq', pe.pedidoMaq ? await numeroNota(pe.pedidoMaq) : ''); }
      return planilhaPronto(x, '', await numeroNota(x.id));
    }
    if (pe.tipo === 'danfe') {
      // já está na fila (ex.: refeito em outro aparelho): não vai em dobro
      const y = pe.de && pe.de.id ? pe.de : x; // a nota é do pedido da máquina (achado no Bling, fora da lista)
      if ((await q("select 1 from impressoes where pedido_id=$1 and tipo='DANFE' and status<>'DESCARTADA' limit 1", [String(y.id)])).length) return '';
      try { await danfeNaFila(y, await danfeDoPedido(y.id), bancada, u, !!pe.junto); return ''; } catch (e) { return 'DANFE simplificada: ' + e.message + escopoNf(e.message); }
    }
    if (pe.tipo === 'etiqueta') {
      const ids = (lista(pe.pedidos).length ? lista(pe.pedidos) : [x.id]).map(String);
      if ((await q("select 1 from impressoes where pedido_id = any($1::text[]) and tipo='ETIQUETA' and status<>'DESCARTADA' limit 1", [ids])).length) return '';
      const peds = (await Promise.all(ids.map(id => pe.de && String(pe.de.id) === id ? pe.de : ped(id)))).filter(Boolean);
      const r = await etiquetaNaFila(peds, bancada, u, async y => { try { return await danfeDoPedido(y.id); } catch (e) { return null; } }, y => peds.length > 1 ? (y.nota ? 'Nota da máquina: ' : `Pedido #${y.numero}: `) : '');
      return r.etiqueta ? '' : [...r.errosEtq, ...r.semEtq.filter(Boolean)].join(' · ') || 'Nem o Bling nem o Melhor Envio têm etiqueta para este pedido.';
    }
    erro('Pendência desconhecida.');
  }
  async function refazerPendencia(u, d) {
    const pedidoId = String(d.pedidoId || ''), id = String(d.id || '');
    // reserva: dois toques (ou dois aparelhos) não refazem o mesmo passo ao mesmo tempo
    const pe = await mudarPendencia(pedidoId, id, x => {
      if (x.fazendo && Date.parse(x.fazendo) > agora().getTime() - 120000) erro('Alguém já está tentando de novo esta pendência. Aguarde uns segundos.');
      return { ...x, fazendo: agora().toISOString() }; });
    let falha = ''; try { falha = await refazerPasso(u, pedidoId, pe); } catch (e) { falha = String(e.message || e); }
    await mudarPendencia(pedidoId, id, x => { const y = { ...x }; delete y.fazendo;
      if (falha) Object.assign(y, { msg: falha.slice(0, 500), tentativas: (y.tentativas || 0) + 1, tentadoEm: agora().toISOString() });
      else Object.assign(y, { resolvido: agora().toISOString(), resolvidoPor: u.nome, como: 'refeito' });
      return y; });
    return { resolvido: !falha, msg: falha, pendencias: await listaPendencias() };
  }
  async function resolverPendencia(u, d) {
    // brinde que não baixou: fechar sem baixar deixa o Bling com saldo a mais. Só quem aprova (como nos erros de saída e entrada)
    await mudarPendencia(String(d.pedidoId || ''), String(d.id || ''), x => {
      if (x.tipo === 'brinde' && !u.admin && !pode(u, 'aprov')) erro('Brinde que não baixou no Bling: só um administrador (ou quem aprova) marca como resolvido. Mapeie o brinde em Brindes e toque em "Tentar de novo".');
      return { ...x, resolvido: agora().toISOString(), resolvidoPor: u.nome, como: 'por fora' }; });
    return { pendencias: await listaPendencias() };
  }
  // ---- DANFE simplificada (etiqueta): o Bling não gera pela API; o WMS monta a partir do XML da nota autorizada
  async function gunzip64(b64) {
    const bin = atob(b64), u8 = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    if (!(u8[0] === 0x1f && u8[1] === 0x8b)) return new TextDecoder().decode(u8); // já veio sem compactar
    return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  }
  function lerNfe(xml) {
    const bloco = (tag, s = xml) => { const m = s.match(new RegExp(`<${tag}[\\s>][\\s\\S]*?</${tag}>`)); return m ? m[0] : ''; };
    const v = (tag, s = xml) => { const m = s.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)); return m ? m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCharCode(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim() : ''; };
    const id = (xml.match(/<infNFe[^>]*Id="NFe(\d{44})"/) || [])[1] || v('chNFe');
    if (!id) erro('XML da nota sem chave de acesso.');
    const ide = bloco('ide'), emit = bloco('emit'), dest = bloco('dest'), ee = bloco('enderEmit', emit), ed = bloco('enderDest', dest), prot = bloco('infProt');
    return { chave: id, numero: v('nNF', ide), serie: v('serie', ide), emissao: v('dhEmi', ide) || v('dEmi', ide), tipo: v('tpNF', ide) === '0' ? 'ENTRADA' : 'SAÍDA',
      protocolo: v('nProt', prot), autorizacao: v('dhRecbto', prot),
      emit: { nome: v('xNome', emit), doc: v('CNPJ', emit) || v('CPF', emit), ie: v('IE', emit), uf: v('UF', ee), mun: v('xMun', ee) },
      dest: { nome: v('xNome', dest), doc: v('CNPJ', dest) || v('CPF', dest) || v('idEstrangeiro', dest), ie: v('IE', dest), uf: v('UF', ed), mun: v('xMun', ed),
        end: [v('xLgr', ed), v('nro', ed)].filter(Boolean).join(', ') + (v('xCpl', ed) ? ' - ' + v('xCpl', ed) : ''), bairro: v('xBairro', ed), cep: v('CEP', ed) },
      valor: Number(v('vNF', bloco('ICMSTot'))) || 0 };
  }
  // Nota do pedido antes da bancada (03/12/2026): a conferência mostra "sem nota" / "nota ainda não autorizada" antes do 1º bipe.
  // Não bloqueia nada. O resultado fica em separacoes.nota: nota autorizada vale 30 min (e o Concluir usa a DANFE já lida,
  // sem ir de novo ao Bling); sem nota ou não autorizada, olha de novo depois de 1 min (forcar: 15 s). Bling fora: 'erro', sem aviso.
  const NOTA_OK_MS = 30 * 60e3;
  async function notaDoPedido(d) {
    const id = String(d.pedidoId || ''); if (!id) erro('Pedido não informado.');
    const r = (await q('select pedido_id, nota, conferido_em from separacoes where pedido_id=$1', [id]))[0];
    if (!r) erro('Esse pedido não está na lista de separação.');
    const c = objeto(r.nota), idade = c.em ? Date.now() - new Date(c.em).getTime() : Infinity;
    const vale = c.estado === 'ok' ? NOTA_OK_MS : d.forcar ? 15e3 : 60e3;
    const pub = x => ({ estado: x.estado, numero: x.numero || '', msg: x.msg || '', em: x.em });
    if (r.conferido_em || (c.estado && idade < vale)) return pub(c.estado ? c : { estado: 'erro' });
    if (!(await cfgGet('BLING_REFRESH'))) return pub({ estado: 'erro', msg: 'Bling não conectado.' });
    let n;
    try { const dados = await danfeDoPedido(id); n = { estado: 'ok', numero: dados.numero || '', dados }; }
    catch (e) {
      const m = String(e.message || '');
      n = /ainda não tem nota/.test(m) ? { estado: 'sem', msg: 'O pedido ainda não tem nota fiscal no Bling.' }
        : /não foi autorizada/.test(m) ? { estado: 'pendente', numero: (m.match(/a nota (\d+)/) || [])[1] || '', msg: 'A nota ainda não foi autorizada na SEFAZ.' }
        : { estado: 'erro', msg: m.slice(0, 200) }; // Bling fora, sem escopo, XML: o Concluir tenta de novo e avisa
    }
    n.em = agora().toISOString();
    await q('update separacoes set nota=$2::text::jsonb where pedido_id=$1', [id, JSON.stringify(n)]);
    return pub(n);
  }
  // DANFE já lida por notaDoPedido há pouco (nota autorizada): o Concluir não baixa o XML de novo, mas confere no pedido
  // (1 consulta) se a nota ainda é a mesma: nota cancelada e emitida outra nesse meio tempo = lê a nova.
  // Qualquer problema (coluna nota ainda não criada no banco, Bling fora): null, e o Concluir segue como antes.
  async function danfeGuardada(pedidoId) {
    try {
      const r = (await q('select nota from separacoes where pedido_id=$1', [String(pedidoId)]))[0], c = objeto(r && r.nota);
      if (!(c.estado === 'ok' && c.dados && c.dados.nfId && c.em && Date.now() - new Date(c.em).getTime() < NOTA_OK_MS)) return null;
      const ped = (await bling('get', '/pedidos/vendas/' + pedidoId)).data || {};
      return ped.notaFiscal && Number(ped.notaFiscal.id) === Number(c.dados.nfId) ? c.dados : null;
    } catch (e) { return null; }
  }
  async function danfeDoPedido(pedidoId) { // ou da nota solta da máquina ('N<id da nota>')
    const ped = idNota(pedidoId) ? null : (await bling('get', '/pedidos/vendas/' + pedidoId)).data || {};
    const nid = ped ? ped.notaFiscal && Number(ped.notaFiscal.id) : idNota(pedidoId);
    if (!nid) erro('o pedido ainda não tem nota fiscal no Bling.');
    const nf = (await bling('get', '/nfe/' + nid)).data || {};
    if (!nf.chaveAcesso || ![5, 6].includes(Number(nf.situacao))) erro(`a nota ${nf.numero || ''} ainda não foi autorizada na SEFAZ.`);
    let xml = '';
    try { const d = ((await bling('get', `/nfe/documento/${nf.chaveAcesso}?formato=xml`)).data || [])[0]; if (d && d.conteudo) xml = await gunzip64(d.conteudo); } catch (e) { /* tenta o link */ }
    if (!xml && /^https?:/.test(nf.xml || '')) { const r = await fetch(nf.xml); if (r.ok) xml = await r.text(); }
    if (!xml) erro('não consegui baixar o XML da nota no Bling.');
    return { ...lerNfe(xml), nfId: nid }; // nfId: o Concluir confere se a nota do pedido ainda é esta (danfeGuardada)
  }
  // ---- busca automática dos pedidos e aviso no celular (Firebase Cloud Messaging)
  // O Supabase (pg_cron) chama GET ?action=cron&token=CRON_TOKEN a cada 2 min. Pedido novo na lista vira
  // notificação em todos os celulares com o app (tabela dispositivos). A conta de serviço do Firebase
  // (JSON colado pelo admin) fica só em config FCM_CONTA.
  async function tokenCron() {
    let t = await cfgGet('CRON_TOKEN');
    if (!t) { t = uuid().replace(/-/g, '') + uuid().replace(/-/g, ''); await cfgSet('CRON_TOKEN', t); }
    return t;
  }
  async function cron() {
    await cfgSet('CRON_VISTO', agora().toISOString()); // sinal de vida do agendamento (Integrações mostra se parou)
    if (!(await cfgGet('BLING_REFRESH'))) {
      const r0 = { ok: true, pulou: 'Bling não conectado' };
      try { r0.saude = await avisarSaude(); } catch (e) { r0.saude = { erro: e.message }; }
      return r0;
    }
    let r;
    // de madrugada, a sincronização dos produtos reveza com a busca dos pedidos; nenhuma das duas roda junto com o Comprar
    // (o plano Free corta a função com ~2 s de CPU)
    if (await vezDosProdutos().catch(() => false)) {
      try { r = { ok: true, produtos: await produtosPasso() }; } catch (e) { r = { ok: true, produtos: { erro: e.message } }; }
    } else {
      try { r = await cronSeparacao(); } catch (e) { r = { ok: false, erro: e.message }; }
    }
    // aviso do horário de coleta antes do Comprar (leve: só lê os pedidos num marco); rodada que mandou aviso não roda o Comprar
    try { r.coleta = await avisarColetas(); } catch (e) { r.coleta = { erro: e.message }; }
    if (r.pulou && !(r.coleta && (r.coleta.chaves || r.coleta.erro))) { try { r.ritmo = await ritmoPasso(25000); } catch (e) { r.ritmo = { erro: e.message }; } }
    try { r.saude = await avisarSaude(); } catch (e) { r.saude = { erro: e.message }; }
    try { await limpezaDiaria(); } catch (e) { r.limpeza = e.message; }
    return r;
  }
  // Situação das integrações para o admin (Início, Integrações, Ajustes da Separação).
  // Bling "falha": renovação recusada ou 401 depois de renovar, sem busca bem-sucedida depois. Busca "parada": o agendamento
  // não chama o WMS há mais de 10 min; "falha": 3 erros seguidos ou 10 min sem conseguir buscar.
  const SAUDE_MIN = 10, ME_AVISO_DIAS = 7;
  async function saudeIntegracoes() {
    const ms = t => Date.parse(t || '') || 0, ag = agora().getTime(), lim = SAUDE_MIN * 60000;
    const conectado = !!(await cfgGet('BLING_REFRESH')), meCon = !!(await cfgGet('ME_REFRESH'));
    const sits = listaIds(await cfgGet('SEP_SITUACOES')).length;
    const sep = (await cfgGet('SEP_SYNC')) || '', visto = (await cfgGet('CRON_VISTO')) || '';
    const fb = jsonDe(await cfgGet('BLING_FALHA')), fs = jsonDe(await cfgGet('BUSCA_FALHA')), fm = jsonDe(await cfgGet('ME_FALHA'));
    const bling = !conectado ? { estado: 'desconectado' }
      : fb.em && ms(fb.em) > ms(sep) ? { estado: 'falha', desde: fb.desde, em: fb.em, msg: fb.msg || '', n: Number(fb.n) || 1 }
      : { estado: 'ok', ultima: sep };
    let busca;
    if (!conectado || !sits) busca = { estado: 'desligada', motivo: !conectado ? 'O Bling não está conectado.' : 'Faltam as situações "a separar".' };
    else if (!visto) busca = { estado: 'nunca', ultima: sep };
    else if (ag - ms(visto) > lim) busca = { estado: 'parada', desde: visto, ultima: sep };
    else if (fs.em && ms(fs.em) > ms(sep) && ((Number(fs.n) || 0) >= 3 || ag - ms(fs.desde) > lim)) busca = { estado: 'falha', desde: fs.desde, msg: fs.msg || '', n: Number(fs.n) || 1, ultima: sep };
    else busca = { estado: 'ok', ultima: sep };
    const me = !meCon ? { estado: 'desconectado' } : fm.em ? { estado: 'falha', desde: fm.desde, em: fm.em, msg: fm.msg || '' } : { estado: 'ok' };
    // token pessoal com a validade informada: quantos dias faltam; "vencendo" a partir de 7 dias antes (inclusive já vencido)
    const val = meCon && (await cfgGet('ME_REFRESH')) === 'PESSOAL' ? (await cfgGet('ME_VALIDADE')) || '' : '';
    if (val) { me.vence = val; me.venceEm = Math.round((Date.parse(val) - Date.parse(hojeBR())) / 864e5); me.vencendo = me.venceEm <= ME_AVISO_DIAS; }
    const idsNovos = listaIds(await cfgGet('PROD_NOVOS'));
    const novos = idsNovos.length ? (await q('select id, codigo, nome from produtos where id = any($1::text[]) and not visivel order by codigo', [idsNovos])) : [];
    return { bling, busca, me, produtos: { ultimaSync: (await cfgGet('ULTIMA_SYNC')) || '', novos: novos.map(p => ({ id: p.id, codigo: p.codigo, nome: p.nome })) } };
  }
  async function saudeVisto(d) {
    if (d && d.produtosNovos) await cfgSet('PROD_NOVOS', '[]');
    return saudeIntegracoes();
  }
  // Problema novo numa integração: notificação no celular dos admins, uma vez (volta a avisar só depois de resolver e cair de novo)
  async function avisarSaude() {
    const s = await saudeIntegracoes(), probs = [];
    const semBling = s.bling.estado === 'falha' && (s.bling.n >= 3 || s.busca.estado === 'falha');
    if (semBling) probs.push(['bling', 'O WMS perdeu a conexão com o Bling', 'Um administrador precisa reconectar em Administração › Integrações.']);
    else if (s.busca.estado === 'falha') probs.push(['busca', 'A busca de pedidos no Bling está falhando', s.busca.msg || 'Abra o WMS para ver o motivo.']);
    if (s.me.estado === 'falha') probs.push(['me', 'O Melhor Envio parou de responder', (s.me.msg ? s.me.msg + ' ' : '') + 'As etiquetas dele não vão sair até reconectar.']);
    // a chave leva a data: token novo com outra validade avisa de novo quando chegar perto dela
    else if (s.me.vencendo) probs.push(['mevence' + s.me.vence, s.me.venceEm < 0 ? 'O token do Melhor Envio venceu' : s.me.venceEm === 0 ? 'O token do Melhor Envio vence hoje'
      : `O token do Melhor Envio vence em ${plural(s.me.venceEm, 'dia', 'dias')}`, 'Gere um token novo no painel do Melhor Envio e cole em Administração › Integrações, com a data de validade.']);
    const chave = probs.map(p => p[0]).join(','), antes = (await cfgGet('SAUDE_AVISO')) || '';
    if (chave === antes) return { problemas: chave, avisou: 0 };
    // sem o Firebase não marca como avisado: quando o admin configurar, o problema que continua ainda avisa
    if (!(await cfgGet('FCM_CONTA'))) return { problemas: chave, avisou: 0 };
    await cfgSet('SAUDE_AVISO', chave);
    // o aviso de validade sai uma vez por data (ME_VENCE_AVISADO): uma falha passageira do Melhor Envio troca 'mevence…' por 'me'
    // na chave e, quando volta, o aviso de validade não é mandado de novo (04/12/2026)
    const venceAvisado = (await cfgGet('ME_VENCE_AVISADO')) || '';
    const novos = probs.filter(p => !antes.split(',').includes(p[0]) && !(p[0].startsWith('mevence') && p[0] === 'mevence' + venceAvisado));
    if (!novos.length) return { problemas: chave, avisou: 0 };
    if (novos.some(p => p[0].startsWith('mevence'))) await cfgSet('ME_VENCE_AVISADO', s.me.vence);
    const adms = await q('select id, nome from usuarios where ativo and admin'), ids = new Set(adms.map(a => a.id)), nomes = new Set(adms.map(a => a.nome));
    const msg = novos.length === 1 ? { titulo: novos[0][1], texto: novos[0][2], tela: 'home' }
      : { titulo: 'Problemas nas integrações do WMS', texto: novos.map(p => p[1]).join(' · '), tela: 'home' };
    const r = await notificarTodos(dev => (dev.usuario_id ? ids.has(dev.usuario_id) : nomes.has(dev.usuario)) ? msg : null);
    return { problemas: chave, avisou: r.enviados };
  }
  // uma vez por dia: apaga o que não serve mais (impressões antigas, envios repetidos, vendas de mais de 400 dias, sessões vencidas)
  async function limpezaDiaria() {
    const dia = hoje(); if ((await cfgGet('LIMPEZA')) === dia) return;
    await cfgSet('LIMPEZA', dia);
    await q("delete from impressoes where status in ('IMPRESSA','DESCARTADA') and criado_em < now() - interval '60 days'");
    await q("delete from envios where criado_em < now() - interval '7 days'");
    await q("delete from sessoes where expira < now() - interval '1 day'");
    await q("delete from vendas where data < (now() - interval '400 days')::date");
    await q("delete from aparelhos where visto_em < now() - interval '180 days'"); // aparelho sumido há 6 meses digita o nome de novo
    await q("delete from tentativas_pin where ate < now() - interval '2 days'");
    // separados e os que saíram da lista sem passar pelo WMS: guardados por 18 meses (histórico e indicador "Uso do WMS")
    await q(`delete from separacoes where (status = 'SEPARADO' and coalesce(separado_em, conferido_em, criado_em) < now() - make_interval(days => $1))
               or (saiu_sem_wms and saiu_em < now() - make_interval(days => $1))`, [GUARDA_SEPARADOS]);
  }
  // O Comprar tem vez própria (15/12/2026): antes só rodava quando a busca dos pedidos era pulada por acaso, e as vendas pararam em 24/11.
  // A cada 10 min no expediente (4 min fora dele) uma rodada é dele, e sempre com uma busca de pedidos boa entre duas vezes.
  async function vezDoComprar() {
    const vez = Date.parse((await cfgGet('RITMO_VEZ')) || '') || 0, ag = agora().getTime();
    if (vez) {
      if (ag - vez < (noExpediente(ag) ? 10 : 4) * 60000 - 5000) return false; // 5 s: o agendamento não chega no segundo exato
      if ((Date.parse((await cfgGet('SEP_SYNC')) || '') || 0) <= vez) return false;
    }
    await cfgSet('RITMO_VEZ', agora().toISOString());
    return !!vez; // 1ª vez: só marca
  }
  async function cronSeparacao() {
    if (!JSON.parse((await cfgGet('SEP_SITUACOES')) || '[]').length) return { ok: true, pulou: 'situações da separação não escolhidas' };
    // alguém acabou de atualizar (ou o agendamento anterior ainda roda): não repete
    const ult = Date.parse((await cfgGet('SEP_SYNC')) || '') || 0;
    if (agora().getTime() - ult < 60000) return { ok: true, pulou: 'atualizado há menos de 1 min', avisos: await avisarNovos() };
    if (await vezDoComprar()) return { ok: true, pulou: 'vez do Comprar' };
    let s;
    try { s = await sincronizarPedidos(); } catch (e) { await falhaIntegracao('BUSCA', e.message); throw e; }
    await integracaoOk('BUSCA'); await integracaoOk('BLING'); // buscou no Bling: a conexão está boa
    return { ok: true, faltam: s.faltam, avisos: await avisarNovos() };
  }
  // ---- Comprar (antes "Vai acabar"): ritmo de saída pelos pedidos de venda do Bling (12 meses, para pegar a sazonalidade),
  // dias de estoque, o que já está a caminho (pedidos de compra em aberto) e a quantidade sugerida para o fornecedor (China: ~6 meses de entrega).
  // A cada agendamento: 1) lista os pedidos de venda (12 meses na 1ª vez; depois os últimos 15 dias a cada 6 h, para pegar cancelamentos),
  // 2) busca os itens dos que faltam, do mais novo para o mais antigo, 3) a cada 30 min recalcula a tabela ritmo.
  const RITMO_JANELA = 365, CANCELADO = 12;
  const diaMenos = n => new Date(agora().getTime() - n * 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  async function compraCfg() {
    const n = async (k, p) => { const v = Number(await cfgGet(k)); return Number.isFinite(v) && v > 0 ? v : p; };
    return { prazo: await n('COMPRA_PRAZO', 180), folga: await n('COMPRA_FOLGA', 45), intervalo: await n('COMPRA_INTERVALO', 90) };
  }
  // O plano Free do Supabase corta a função com ~2 s de CPU: cada rodada faz pouco (no máximo 4 páginas da lista OU 40 pedidos lidos,
  // ou só o recálculo) e grava o progresso a cada página, para nunca recomeçar do mesmo ponto.
  async function ritmoPasso(orcamento = 20000) {
    const t0 = Date.now(), tempo = () => Date.now() - t0 < orcamento;
    const out = { listados: 0, lidos: 0 };
    // recálculo a cada 30 min (sozinho nesta rodada: é a parte que mais usa CPU)
    const calc = Date.parse((await cfgGet('RITMO_CALC')) || '') || 0;
    if (agora().getTime() - calc > 30 * 60000) { out.calculo = await ritmoCalcular(); return out; }
    // 1) lista (por páginas; continua de onde parou). Janela nova (ex.: 90 -> 365 dias): lista tudo de novo.
    const completo = (await cfgGet('RITMO_INICIO')) && Number(await cfgGet('RITMO_JAN')) === RITMO_JANELA;
    const listado = Date.parse((await cfgGet('RITMO_LISTADO')) || '') || 0;
    let pag = Number(await cfgGet('RITMO_PAG')) || 0;
    if (pag || !completo || agora().getTime() - listado > 6 * 3600000) {
      // 15 dias antes da última lista completa: se a carga ficou parada, não deixa buraco nas vendas
      const desde = diaMenos(completo ? Math.min(RITMO_JANELA, 15 + Math.max(0, Math.floor((agora().getTime() - listado) / 86400000))) : RITMO_JANELA);
      if (!pag) pag = 1;
      for (let n = 0; n < 4 && tempo(); n++) {
        const lst = (await bling('get', `/pedidos/vendas?pagina=${pag}&limite=100&dataInicial=${desde}&dataFinal=${hoje()}`)).data || [];
        if (lst.length) await q(`insert into vendas(pedido_id, data, situacao)
            select * from unnest($1::text[], $2::date[], $3::int[])
            on conflict (pedido_id) do update set situacao=excluded.situacao, data=coalesce(excluded.data, vendas.data)`,
          [lst.map(p => String(p.id)), lst.map(p => p.data || null), lst.map(p => Number(p.situacao && p.situacao.id) || 0)]);
        out.listados += lst.length;
        if (lst.length < 100 || pag >= 1000) {
          await cfgSet('RITMO_PAG', 0); await cfgSet('RITMO_LISTADO', agora().toISOString());
          if (!completo) { await cfgSet('RITMO_INICIO', diaMenos(RITMO_JANELA)); await cfgSet('RITMO_JAN', RITMO_JANELA); }
          return out;
        }
        await cfgSet('RITMO_PAG', ++pag);
      }
      return out;
    }
    // 2) itens dos pedidos ainda não lidos (mais novos primeiro)
    const fila = await q(`select pedido_id from vendas where not lido and situacao <> $1 order by data desc nulls last, pedido_id desc limit 40`, [CANCELADO]);
    for (const { pedido_id } of fila) {
      if (!tempo()) break;
      let det = null;
      try { det = (await bling('get', '/pedidos/vendas/' + pedido_id)).data; } catch (e) { if (!/404/.test(e.message)) throw e; }
      const itens = det ? (det.itens || []).map(i => ({ id: String((i.produto && i.produto.id) || ''), codigo: String(i.codigo || ''), q: Number(i.quantidade) || 0 })).filter(i => i.q > 0) : [];
      await q('update vendas set itens=$2::text::jsonb, lido=true, data=coalesce(data, $3::date) where pedido_id=$1', [pedido_id, JSON.stringify(itens), (det && det.data) || null]);
      out.lidos++;
    }
    return out;
  }
  // histórico completo: do dia seguinte ao pedido mais novo ainda não lido até hoje (só conta depois de listar a janela inteira)
  async function ritmoCobertura() {
    const inicio = await cfgGet('RITMO_INICIO'); if (!inicio || Number(await cfgGet('RITMO_JAN')) !== RITMO_JANELA) return { dias: 0, desde: null };
    const r = (await q(`select max(data)::text m from vendas where not lido and situacao <> $1`, [CANCELADO]))[0];
    const desde = r.m ? new Date(Date.parse(r.m + 'T12:00:00Z') + 86400000).toISOString().slice(0, 10) : inicio;
    const dias = Math.min(RITMO_JANELA, Math.round((Date.parse(hoje() + 'T12:00:00Z') - Date.parse(desde + 'T12:00:00Z')) / 86400000) + 1);
    return { dias: Math.max(0, dias), desde };
  }
  // pedidos de compra em aberto no Bling (a caminho do fornecedor). Precisa do escopo "Pedidos de Compra".
  async function aCaminho(porId, porSku) {
    const tot = new Map(); let n = 0;
    try {
      for (const sit of [0, 3]) { // 0 = em aberto, 3 = em andamento
        for (let pg = 1; pg <= 20; pg++) {
          const lst = (await bling('get', `/pedidos/compras?pagina=${pg}&limite=100&valorSituacao=${sit}`)).data || [];
          for (const pc of lst) {
            const det = (await bling('get', '/pedidos/compras/' + pc.id)).data || {}; n++;
            for (const i of det.itens || []) {
              const p = porId.get(String((i.produto && i.produto.id) || '')) || porSku.get(sku((i.produto && i.produto.codigo) || i.codigo)), qd = Number(i.quantidade) || 0;
              if (!p || qd <= 0) continue;
              if (virtual(p)) p.componentes.forEach(c => tot.set(String(c.id), (tot.get(String(c.id)) || 0) + qd * Number(c.q || 1)));
              else tot.set(p.id, (tot.get(p.id) || 0) + qd);
            }
          }
          if (lst.length < 100) break;
        }
      }
      await cfgSet('COMPRA_CAMINHO_ERRO', '');
    } catch (e) {
      await cfgSet('COMPRA_CAMINHO_ERRO', /403|scope|escopo|permiss/i.test(e.message) ? 'ESCOPO' : String(e.message).slice(0, 200));
      return { tot: new Map(), pedidos: 0, erro: true };
    }
    return { tot, pedidos: n };
  }
  async function ritmoCalcular() {
    const cob = await ritmoCobertura();
    await cfgSet('RITMO_CALC', agora().toISOString());
    if (cob.dias < 7) return { pronto: false, dias: cob.dias };
    const cf = await compraCfg(), d90 = Math.min(90, cob.dias), d365 = cob.dias, ini90 = diaMenos(d90 - 1), ini365 = diaMenos(d365 - 1);
    // sazonalidade: o que saiu, um ano atrás, no período que esta compra vai cobrir (até ela chegar, com a folga)
    const hz = cf.prazo + cf.folga, temAno = cob.dias >= RITMO_JANELA, sazIni = diaMenos(365), sazFim = diaMenos(365 - hz);
    const vs = await q(`select data::text d, itens from vendas where lido and situacao <> $1 and data >= $2`, [CANCELADO, ini365]);
    const ps = await produtos(''), porId = new Map(ps.map(p => [p.id, p])), porSku = new Map(ps.map(p => [sku(p.codigo), p]));
    const soma = new Map(); // produto físico -> [q90, q365, qSazonal]
    const add = (id, n, d) => { const a = soma.get(id) || [0, 0, 0]; a[1] += n; if (d >= ini90) a[0] += n; if (temAno && d >= sazIni && d < sazFim) a[2] += n; soma.set(id, a); };
    for (const v of vs) {
      for (const i of lista(v.itens)) {
        const p = porId.get(i.id) || porSku.get(sku(i.codigo)); if (!p) continue;
        if (virtual(p)) p.componentes.forEach(c => add(String(c.id), i.q * Number(c.q || 1), v.d)); else add(p.id, i.q, v.d);
      }
    }
    const cam = await aCaminho(porId, porSku);
    // saldo físico total no Bling dos produtos que saíram (ou que estão a caminho)
    const ids = [...new Set([...soma.keys(), ...cam.tot.keys()])].filter(id => porId.has(id) && !virtual(porId.get(id)));
    const saldo = new Map();
    for (let i = 0; i < ids.length; i += 50) {
      const rs = (await bling('get', '/estoques/saldos?' + ids.slice(i, i + 50).map(id => 'idsProdutos[]=' + id).join('&'))).data || [];
      rs.forEach(x => { if (x.produto) saldo.set(String(x.produto.id), Number(x.saldoFisicoTotal || 0)); });
    }
    await tx(async qq => {
      await qq('delete from ritmo');
      for (const id of ids) {
        const p = porId.get(id), [a, b, z] = soma.get(id) || [0, 0, 0];
        // ritmo/dia: o maior entre a média de 90 dias, a de 12 meses e a do mesmo período do ano passado (sazonalidade)
        const dia = Math.max(a / d90, b / d365, temAno ? z / hz : 0), s = saldo.has(id) ? saldo.get(id) : null;
        await qq(`insert into ritmo(produto_id, codigo, nome, q30, q90, q365, qsaz, por_dia, saldo, dias, caminho, atualizado) values($1,$2,$3,0,$4,$5,$6,$7,$8,$9,$10,now())`,
          [id, p.codigo, p.nome, a, b, z, dia, s, s === null || !dia ? null : Math.max(0, s) / dia, cam.tot.get(id) || 0]);
      }
    });
    return { pronto: true, dias: cob.dias, produtos: ids.length, compras: cam.pedidos, semEscopoCompras: !!cam.erro };
  }
  // classifica e sugere: comprar agora (acaba antes da compra chegar, com folga), em breve (até 30 dias depois) ou ok
  function sugestaoCompra(x, cf) {
    const lead = cf.prazo + cf.folga, cobre = lead + cf.intervalo;
    // saldo não lido no Bling (03/12/2026): sem conta nenhuma. Não vira "comprar agora" nem entra na lista para o fornecedor.
    if (x.porDia && (x.saldo === null || x.saldo === undefined)) return { ...x, sugestao: 0, status: 'semSaldo', pedirAte: null, diasComCaminho: null, diasSemCaminho: null };
    const dias = x.dias, comCaminho = x.porDia ? (Math.max(0, x.saldo || 0) + x.caminho) / x.porDia : null;
    const falta = x.porDia ? Math.max(0, x.porDia * cobre - Math.max(0, x.saldo || 0) - x.caminho) : 0;
    const sug = x.porCaixa ? Math.ceil(falta / x.porCaixa - 1e-9) * x.porCaixa : Math.ceil(falta - 1e-9); // filme: em caixas inteiras
    const base = comCaminho === null ? null : comCaminho; // o que já está a caminho conta para não pedir de novo
    const status = base === null ? 'ok' : base < lead ? 'agora' : base < lead + 30 ? 'breve' : 'ok';
    const limite = base === null ? null : new Date(agora().getTime() + (base - lead) * 86400000).toISOString().slice(0, 10);
    return { ...x, sugestao: sug, status, pedirAte: limite, diasComCaminho: base, diasSemCaminho: dias };
  }
  async function vaiAcabar(d = {}) {
    if (d.limite !== undefined) await cfgSet('RITMO_DIAS', Math.min(120, Math.max(1, Math.round(Number(d.limite)) || 15)));
    const ajusta = async (k, v, max) => { if (v !== undefined) await cfgSet(k, Math.min(max, Math.max(1, Math.round(Number(v)) || 1))); };
    await ajusta('COMPRA_PRAZO', d.prazo, 720); await ajusta('COMPRA_FOLGA', d.folga, 365); await ajusta('COMPRA_INTERVALO', d.intervalo, 365);
    if (d.recalcular) await ritmoCalcular();
    const cf = await compraCfg(), cob = await ritmoCobertura();
    const total = (await q('select count(*)::int n, count(*) filter (where lido)::int l from vendas where situacao <> $1', [CANCELADO]))[0];
    const l = await q(`select r.produto_id id, r.codigo, r.nome, r.q90, r.q365, r.qsaz, r.por_dia, r.saldo, r.dias, r.caminho, r.atualizado from ritmo r
                       join produtos p on p.id = r.produto_id where p.situacao not in ('I','E') and p.codigo <> ''
                         and (p.visivel or (p.codigo ~* '^FPR' and p.id in (${FILMES_DE_CAIXA_LIGADA})))`); // só o que está ligado no WMS (e o filme de caixa ligada)
    const ordem = { agora: 0, breve: 1, semSaldo: 2, ok: 3 }, cxs = await caixasDosFilmes();
    // de onde veio o ritmo (03/12/2026): as três médias por dia e qual delas foi a maior (a usada), com os mesmos divisores do ritmoCalcular
    const d90 = Math.min(90, cob.dias) || 1, d365 = cob.dias || 1, hz = cf.prazo + cf.folga, temAno = cob.dias >= RITMO_JANELA;
    const medias = x => { const m90 = Number(x.q90) / d90, m365 = Number(x.q365) / d365, mSaz = temAno ? Number(x.qsaz) / hz : null;
      const fonte = !Number(x.por_dia) ? '' : [['saz', mSaz], ['365', m365], ['90', m90]].filter(([, v]) => v !== null).sort((a, b) => b[1] - a[1])[0][0];
      return { m90, m365, mSaz, fonte }; };
    const produtos_ = l.map(x => sugestaoCompra({ id: x.id, codigo: x.codigo, nome: x.nome, q90: Number(x.q90), q365: Number(x.q365), qSazonal: Number(x.qsaz), ...medias(x),
        porDia: Number(x.por_dia), saldo: x.saldo === null ? null : Number(x.saldo), dias: x.dias === null ? null : Number(x.dias), caminho: Number(x.caminho || 0), ...(cxs.get(String(x.id)) || {}) }, cf))
      .sort((a, b) => ordem[a.status] - ordem[b.status] || (a.diasComCaminho ?? 1e9) - (b.diasComCaminho ?? 1e9));
    const erroCam = (await cfgGet('COMPRA_CAMINHO_ERRO')) || '';
    return { ...cf, limite: Number((await cfgGet('RITMO_DIAS')) ?? 15), diasHistorico: cob.dias, janela: RITMO_JANELA, desde: cob.desde, pedidos: total.n, lidos: total.l,
      calculado: (await cfgGet('RITMO_CALC')) || '', saldosEm: l.reduce((m, x) => !m || new Date(x.atualizado) > new Date(m) ? x.atualizado : m, null), semEscopoCompras: erroCam === 'ESCOPO', erroCompras: erroCam && erroCam !== 'ESCOPO' ? erroCam : '',
      comprarAgora: produtos_.filter(x => x.status === 'agora').length, produtos: produtos_ };
  }
  // filme -> a caixa dele (kit virtual de um componente só; com 25 e 50, vale a maior): a compra é falada em caixas
  async function comCaixa(rows) {
    const cods = [...new Set((rows || []).map(r => sku(r.codigo)).filter(Boolean))]; if (!cods.length) return rows;
    const cn = await canonMapa(), m = new Map();
    for (const p of await produtos("where upper(replace(codigo,' ','')) = any($1::text[])", [cods])) { const c = !virtual(p) && cn.caixaDoFilme.get(p.id); if (c) m.set(sku(p.codigo), c); }
    return rows.map(r => { const c = m.get(sku(r.codigo)); return c ? { ...r, porCaixa: c.qtd, caixa: c.kit, nome: c.nome, nomeFilme: r.nome } : r; });
  }
  async function caixasDosFilmes() {
    const m = new Map(), cn = await canonMapa();
    for (const [cid, c] of cn.caixaDoFilme) if (c.qtd > 1) m.set(cid, { porCaixa: c.qtd, caixa: c.kit, caixaNome: c.nome });
    return m;
  }
  // ---- aba Produtos: todos os produtos ativos com a quantidade do Bling (saldo físico total), como a lista do Bling.
  // Kit virtual não aparece (a caixa de película aparece pelo filme, decisão 0014; outro kit pelas peças). Filme: também em caixas.
  async function listarProdutos(u) {
    const verSaldo = !u || pode(u, 'saldo');
    const ps = (await produtos("where situacao not in ('I','E') order by nome")).filter(p => !virtual(p));
    const ids = verSaldo ? ps.map(p => p.id) : [], saldo = new Map();
    for (let i = 0; i < ids.length; i += 50) {
      const rs = (await bling('get', '/estoques/saldos?' + ids.slice(i, i + 50).map(id => 'idsProdutos[]=' + id).join('&'))).data || [];
      rs.forEach(x => { if (x.produto) saldo.set(String(x.produto.id), Number(x.saldoFisicoTotal || 0)); });
    }
    const ends = await enderecosDe(ps.map(p => p.id)), cxs = await caixasDosFilmes();
    const rit = new Map((await q('select produto_id, dias from ritmo')).map(r => [r.produto_id, r.dias === null ? null : Number(r.dias)]));
    return { lido: agora().toISOString(), semSaldo: !verSaldo, produtos: ps.map(p => {
      const qtd = saldo.has(p.id) ? saldo.get(p.id) : null;
      const e = (ends[p.id] || [])[0], cx = cxs.get(p.id);
      return { id: p.id, codigo: p.codigo, nome: cx ? cx.caixaNome : p.nome, nomeFilme: cx ? p.nome : undefined,
        saldo: qtd, endereco: e ? e.completo : '', enderecos: (ends[p.id] || []).map(x => ({ codigo: x.completo, principal: x.principal, quantidade: x.quantidade })),
        dias: rit.has(p.id) ? rit.get(p.id) : null, visivel: p.visivel, nomeWms: p.nome_wms || '', nomeBling: p.nome_bling || p.nome, ...(cx ? { porCaixa: cx.porCaixa, caixa: cx.caixa } : {}) };
    }) };
  }
  // Nome no WMS (só admin): troca o nome que aparece nas telas; vazio volta ao nome do Bling. O cadastro do Bling não muda.
  async function nomeWms(u, d) {
    const p = (await produtos('where id=$1', [String(d.produtoId)]))[0]; if (!p) erro('Produto não encontrado.');
    const novo = String(d.nome || '').replace(/\s+/g, ' ').trim().slice(0, 120);
    const bling = p.nome_bling || (p.nome_wms ? '' : p.nome);
    if (!novo && !bling) erro('Não sei o nome do Bling deste produto: sincronize os produtos antes de voltar ao nome do Bling.');
    await q(`update produtos set nome_wms=$2, nome_bling=$3, nome=coalesce($2, $3), atualizado_em=now() where id=$1`, [p.id, novo || null, bling || p.nome]);
    return { id: p.id, nome: novo || bling, nomeWms: novo, nomeBling: bling || p.nome };
  }
  // correção de quantidade pela aba Produtos: vira uma contagem e vai para Aprovações (o admin lança só a diferença no Bling)
  async function corrigirQuantidade(u, d) {
    const p = (await produtos('where id=$1', [String(d.produtoId)]))[0]; if (!p) erro('Produto não encontrado.');
    if (!p.codigo) erro('Produto sem SKU no Bling: cadastre o SKU antes de corrigir.');
    const obs = ['Correção pela aba Produtos', String(d.obs || '').trim()].filter(Boolean).join(' · ');
    return registrarContagem(u, { codigo: p.codigo, contado: d.quantidade, obs }, 'PRODUTOS');
  }
  async function ritmoDoProduto(id) {
    const r = (await q('select por_dia, saldo, dias, caminho from ritmo where produto_id=$1', [String(id)]))[0];
    return r ? { porDia: Number(r.por_dia), saldo: r.saldo === null ? null : Number(r.saldo), dias: r.dias === null ? null : Number(r.dias), caminho: Number(r.caminho || 0), ...((await caixasDosFilmes()).get(String(id)) || {}) } : null;
  }
  // pedido que entrou na lista e ainda não foi avisado: manda a notificação (agrupa se forem muitos)
  // Fora do expediente (o mesmo horário da Bancada) não toca: os pedidos ficam guardados como "não avisados" e,
  // na primeira busca do expediente, saem num aviso só ("N pedidos novos para separar"), sem perder nenhum.
  async function avisarNovos() {
    if (!noExpediente()) return 0;
    const novos = await q("select pedido_id, numero, numero_loja, cliente, transportadora, itens from separacoes where not avisado and status <> 'SEPARADO' and not saiu_sem_wms order by numero");
    if (!novos.length) return 0;
    await q('update separacoes set avisado=true where pedido_id = any($1::text[])', [novos.map(r => r.pedido_id)]);
    if (!(await cfgGet('FCM_CONTA'))) return 0;
    // só quem tem a tela Separação recebe o aviso de pedido novo (03/12/2026)
    const ur = (await q('select id, nome, admin, permissoes, transportadoras from usuarios where ativo')).filter(r => permsDe(r).includes('separar')), us = new Map(ur.map(r => [r.id, { transp: transpDe(r) }]));
    const porNome = new Map(); ur.forEach(r => porNome.set(r.nome, porNome.has(r.nome) ? null : { transp: transpDe(r) })); // celular antigo, sem o id: pelo nome (nome repetido não vale)
    const msgDe = novos => novos.length === 1
      ? { titulo: `Pedido novo #${novos[0].numero}`, texto: [nomeCliente(novos[0].cliente), transpCurta(transpMarket(novos[0].transportadora, novos[0].numero_loja), novos[0].cliente), plural(lista(novos[0].itens).length, 'item', 'itens')].filter(Boolean).join(' · '), pedidoId: novos[0].pedido_id }
      : { titulo: `${novos.length} pedidos novos para separar`, texto: novos.slice(0, 5).map(r => `#${r.numero} ${nomeCliente(r.cliente)}`).join(' · ') + (novos.length > 5 ? ' …' : ''), pedidoId: '' };
    const r = await notificarTodos(dev => { const u = dev.usuario_id ? us.get(dev.usuario_id) : porNome.get(dev.usuario); if (!u) return null; // usuário removido/desativado (ou nome repetido): não recebe
      const meus = novos.filter(x => veTransp(u, transpMarket(x.transportadora, x.numero_loja), x.cliente)); return meus.length ? msgDe(meus) : null; });
    return r.enviados;
  }
  // ---- Firebase: token de acesso pela conta de serviço (JWT assinado RS256) e envio para cada celular
  const b64url = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64urlTxt = s => b64url(new TextEncoder().encode(s));
  async function contaFcm() {
    const t = await cfgGet('FCM_CONTA'); if (!t) erro('Firebase ainda não configurado (Ajustes da Separação › Pedidos e bancada).');
    return JSON.parse(t);
  }
  async function tokenFcm() {
    const exp = Number(await cfgGet('FCM_EXPIRA')) || 0, tok = await cfgGet('FCM_ACCESS');
    if (tok && exp - 60000 > agora().getTime()) return tok;
    const c = await contaFcm(), ag = Math.floor(agora().getTime() / 1000);
    const corpo = b64urlTxt(JSON.stringify({ alg: 'RS256', typ: 'JWT' })) + '.' + b64urlTxt(JSON.stringify({
      iss: c.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: c.token_uri || 'https://oauth2.googleapis.com/token', iat: ag, exp: ag + 3600 }));
    const der = Uint8Array.from(atob(String(c.private_key).replace(/-----[^-]+-----/g, '').replace(/\s+/g, '')), ch => ch.charCodeAt(0));
    const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    const jwt = corpo + '.' + b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(corpo)));
    const r = await fetch(c.token_uri || 'https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + jwt });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) erro('Firebase recusou a conta de serviço: ' + (j.error_description || j.error || r.status));
    await cfgSet('FCM_ACCESS', j.access_token); await cfgSet('FCM_EXPIRA', String(agora().getTime() + (Number(j.expires_in) || 3600) * 1000));
    return j.access_token;
  }
  // A mensagem do Firebase. Aviso de coleta (canal 'coleta', 04/12/2026): o app novo cria esse canal com som próprio (res/raw/coleta)
  // e vibração forte; no app antigo o canal não existe e o Android mostra no canal padrão, com o som comum.
  function mensagemFcm(token, msg) {
    const col = msg.canal === 'coleta';
    return { token, notification: { title: msg.titulo, body: msg.texto },
      data: { tela: msg.tela || 'separar', pedidoId: String(msg.pedidoId || ''), ...(msg.dados || {}) },
      android: { priority: 'high', ...(msg.ttl ? { ttl: msg.ttl + 's' } : {}), // aviso de coleta não chega depois do limite
        notification: col ? { channel_id: 'coleta', sound: 'coleta', tag: msg.tag, default_vibrate_timings: false, vibrate_timings: ['0s', '0.9s', '0.25s', '0.9s', '0.25s', '0.9s'],
          notification_priority: 'PRIORITY_MAX', visibility: 'PUBLIC', icon: 'ic_stat_wms', color: '#FF4E00' }
          : { channel_id: 'pedidos', sound: 'default', default_vibrate_timings: true, icon: 'ic_stat_wms', color: '#FF4E00' } } };
  }
  // m: a mensagem, ou uma função (celular) => mensagem, lista de mensagens ou null (null = esse celular não recebe)
  async function notificarTodos(m) {
    // só celulares de quem ainda está ativo no WMS (removido ou desativado não recebe pedido nem nome de cliente).
    // coleta: 'false' = aviso de coleta desligado neste celular (lido pelo jsonb: funciona antes de criar a coluna no banco)
    const c = await contaFcm(), tok = await tokenFcm(), devs = await q(`select d.token, d.usuario, d.usuario_id, (to_jsonb(d)->>'coleta') as coleta from dispositivos d
      where exists (select 1 from usuarios u where u.ativo and (u.id = d.usuario_id or (d.usuario_id is null and u.nome = d.usuario)))`);
    let enviados = 0, celulares = 0; const erros = [];
    for (const d of devs) {
      const msgs = [].concat((typeof m === 'function' ? m(d) : m) || []).filter(Boolean); if (!msgs.length) continue; celulares++;
      for (const msg of msgs) {
        const r = await fetch(`https://fcm.googleapis.com/v1/projects/${c.project_id}/messages:send`, { method: 'POST',
          headers: { Authorization: 'Bearer ' + tok, 'Content-Type': 'application/json' }, body: JSON.stringify({ message: mensagemFcm(d.token, msg) }) });
        if (r.ok) { enviados++; continue; }
        const j = await r.json().catch(() => ({})), st = (j.error && j.error.status) || '';
        // celular que desinstalou o app ou trocou de token: sai da lista
        if (r.status === 404 || st === 'NOT_FOUND' || st === 'UNREGISTERED' || /registration token/i.test((j.error && j.error.message) || '')) { await q('delete from dispositivos where token=$1', [d.token]); break; }
        erros.push((j.error && j.error.message) || String(r.status));
      }
    }
    return { enviados, celulares, erros };
  }
  async function registrarDispositivo(u, d) {
    const t = String(d.token || '').trim(); if (t.length < 20 || t.length > 4096) erro('Token do aparelho inválido.');
    const ps = [t, u.nome, u.id, String(d.aparelho || '').slice(0, 80)];
    // coleta: o aviso de horário de coleta neste celular (Configurações; tela antiga não manda = ligado)
    try { await q(`insert into dispositivos(token, usuario, usuario_id, aparelho, coleta) values($1,$2,$3,$4,$5) on conflict (token) do update set usuario=excluded.usuario, usuario_id=excluded.usuario_id, aparelho=excluded.aparelho, coleta=excluded.coleta, visto_em=now()`,
      [...ps, d.coleta !== false]); }
    catch (e) { // banco ainda sem a coluna coleta (SQL de 04/12/2026 não rodado): registra como antes
      if (!/coleta/.test(e.message)) throw e;
      await q(`insert into dispositivos(token, usuario, usuario_id, aparelho) values($1,$2,$3,$4) on conflict (token) do update set usuario=excluded.usuario, usuario_id=excluded.usuario_id, aparelho=excluded.aparelho, visto_em=now()`, ps);
    }
    return { ok: true };
  }
  // Sair do WMS no celular (03/12/2026): o aparelho sai da lista de avisos até alguém entrar de novo nele
  async function sairDispositivo(u, d) {
    const t = String(d.token || '').trim(); if (!t) return { ok: true, removidos: 0 };
    const r = await q('delete from dispositivos where token=$1 and (usuario_id=$2 or (usuario_id is null and usuario=$3)) returning token', [t, u.id, u.nome]);
    return { ok: true, removidos: r.length };
  }
  async function testarNotificacao(u) {
    const r = await notificarTodos({ titulo: 'Teste do WMS', texto: `Notificação de teste mandada por ${u.nome}. Os pedidos novos chegam assim.`, pedidoId: '' });
    if (!r.celulares) erro('Nenhum celular com o app registrado ainda. Abra o app WMS no celular e permita as notificações.');
    if (!r.enviados) erro('Não chegou em nenhum celular: ' + (r.erros[0] || 'os celulares saíram da lista (app desinstalado?)'));
    return r;
  }
  // ---- recebimento conferido pela nota do fornecedor (XML da NF-e)
  // 1) lê o XML e liga cada item a um produto (pelo que o WMS já aprendeu deste fornecedor, pelo código de barras ou pelo SKU);
  // 2) a pessoa bipa o que chegou (falta/sobra aparecem); 3) guarda no endereço sugerido; 4) o admin dá entrada no Bling do que foi contado.
  function itensDaNfe(xml) {
    const v = (tag, x) => { const m = x.match(new RegExp(`<${tag}>([^<]*)</${tag}>`)); return m ? m[1].replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).trim() : ''; };
    return [...xml.matchAll(/<det[^>]*nItem="(\d+)"[^>]*>([\s\S]*?)<\/det>/g)].map(m => {
      const pr = (m[2].match(/<prod>([\s\S]*?)<\/prod>/) || [])[1] || '', ean = [v('cEAN', pr), v('cEANTrib', pr)].find(x => /^\d{8,14}$/.test(x)) || '';
      return { n: Number(m[1]), cprod: v('cProd', pr), ean, desc: v('xProd', pr), un: v('uCom', pr), qtdNota: Number(v('qCom', pr)) || 0, produtoId: '', fator: 1, contado: 0, guardado: [], lancado: false, erro: '', ignorar: false };
    });
  }
  const caixaFilme = p => p && virtual(p) && p.componentes.length === 1;
  async function novoRecebimento(u, d) {
    const xml = String(d.xml || '');
    if (!/<infNFe/.test(xml)) erro('Esse arquivo não é o XML de uma NF-e. Use o arquivo .xml que o fornecedor manda (não o PDF da DANFE).');
    const nf = lerNfe(xml), itens = itensDaNfe(xml);
    if (!itens.length) erro('Não achei itens nesse XML.');
    const ja = (await q('select id from recebimentos where chave=$1', [nf.chave]))[0];
    if (ja) return montarRecebimento(ja.id);
    const cnpj = String(nf.emit.doc || '').replace(/\D/g, '');
    const mapa = new Map((await q('select cprod, produto_id, fator from fornecedor_itens where cnpj=$1', [cnpj])).map(r => [r.cprod, r]));
    for (const it of itens) {
      const m = mapa.get(it.cprod);
      if (m) { it.produtoId = m.produto_id; it.fator = Number(m.fator) || 1; continue; }
      const p = (it.ean && (await produtos('where gtin=$1 or gtin_embalagem=$1 limit 1', [it.ean]))[0]) || (await produtos("where upper(replace(codigo,' ','')) = $1 limit 1", [sku(it.cprod)]))[0];
      if (p) it.produtoId = p.id;
    }
    const r = await q(`insert into recebimentos(chave,numero,serie,fornecedor,cnpj,emissao,valor,itens,usuario) values($1,$2,$3,$4,$5,$6,$7,$8::text::jsonb,$9)
                       on conflict (chave) do update set chave=excluded.chave returning id`,
      [nf.chave, nf.numero, nf.serie, nf.emit.nome, cnpj, nf.emissao, nf.valor, JSON.stringify(itens), u.nome]);
    return montarRecebimento(r[0].id);
  }
  // Entrega parcial (03/12/2026): "entrou" = quanto do item já foi lançado no Bling (soma das entradas). O item pode ter entrada
  // em mais de uma vez (o resto chegou depois); cada vez entra só o que foi contado a mais. Nota antiga: lancado = entrou tudo.
  const entrouDe = i => i.entrou !== undefined ? Number(i.entrou) || 0 : i.lancado ? Number(i.contado) || 0 : 0;
  const esperadoDe = i => Math.round((Number(i.qtdNota) || 0) * (i.fator || 1) * 1000) / 1000;
  const pendenteDe = i => Math.max(0, Math.round(((Number(i.contado) || 0) - entrouDe(i)) * 1000) / 1000);
  // nota aberta com entrada parcial: quantos itens ainda faltam chegar
  const faltaChegarDe = (status, itens) => status === 'CONCLUIDO' || !itens.some(i => entrouDe(i) > 0) ? 0
    : itens.filter(i => !i.ignorar && !i.lancado && entrouDe(i) < esperadoDe(i) - 1e-9).length;
  const listarRecebimentos = async () => (await q(`select id, numero, fornecedor, emissao, status, usuario, criado_em, concluido_em, concluido_por, sem_lancar, itens
      from recebimentos order by (status='CONCLUIDO'), id desc limit 40`)).map(r => { const l = lista(r.itens);
        return { ...r, itens: l.length, faltaChegar: faltaChegarDe(r.status, l) }; });
  async function lerRecebimento(qq, id) {
    const r = (await qq('select * from recebimentos where id=$1', [Number(id)]))[0];
    if (!r) erro('Recebimento não encontrado.'); r.itens = lista(r.itens); return r;
  }
  async function montarRecebimento(id, qq = q) {
    const r = await lerRecebimento(qq, id);
    const ps = await produtos('where id = any($1::text[])', [r.itens.map(i => i.produtoId).filter(Boolean)]);
    const filmes = await produtos('where id = any($1::text[])', [ps.filter(caixaFilme).map(p => String(p.componentes[0].id))]);
    // onde guardar: no próprio produto; caixa de película sem endereço próprio vai para o endereço do filme (em filmes)
    const alvos = {};
    for (const i of r.itens) { const p = ps.find(x => x.id === i.produtoId); if (!p) continue;
      const f = caixaFilme(p) ? filmes.find(x => x.id === String(p.componentes[0].id)) : null;
      alvos[i.n] = { p, f, alvo: p.id, mult: 1 };
    }
    const ends = await enderecosDe([...new Set(Object.values(alvos).flatMap(a => [a.p.id, a.f && a.f.id]).filter(Boolean))]);
    for (const a of Object.values(alvos)) if (a.f && !(ends[a.p.id] || []).length) { a.alvo = a.f.id; a.mult = Number(a.p.componentes[0].q) || 1; }
    const vazios = await prateleirasVazias(qq, 60);
    // produto que volta depois de zerar no Bling: o lugar de antes, se ainda estiver vazio
    const ult = await ultimosLugares(qq, [...new Set(Object.values(alvos).flatMap(a => [a.alvo, a.p.id]))]);
    const ultDe = a => { const u = ult.get(a.alvo) || ult.get(a.p.id); return u && u.livre && !(ends[a.alvo] || []).length ? u.endereco : ''; };
    Object.values(alvos).forEach(a => { const u = ultDe(a); if (u) { const k = vazios.indexOf(u); if (k >= 0) vazios.splice(k, 1); } });
    const usados = new Set();
    const itens = r.itens.map(i => {
      const a = alvos[i.n], esperado = Math.round(i.qtdNota * (i.fator || 1) * 1000) / 1000;
      const e = a ? ends[a.alvo] || [] : [], guardou = (i.guardado || []).reduce((s, g) => s + Number(g.qtd), 0);
      // sem endereço: sugere a primeira prateleira vazia no caminho (uma diferente para cada item)
      const volta = a && !e.length && !usados.has(ultDe(a)) ? ultDe(a) : ''; if (volta) usados.add(volta);
      const sugestao = !a ? '' : e.length ? (e.find(x => x.principal) || e[0]).completo : (volta || vazios.shift() || '');
      return { ...i, esperado, entrou: entrouDe(i), pendente: pendenteDe(i), preso: itemPreso(i), codigo: a ? a.p.codigo : '', nome: a ? a.p.nome : '', kit: a ? virtual(a.p) : false, porCaixa: a && a.mult > 1 ? a.mult : 0, filme: a && a.mult > 1 ? a.f.codigo : '',
        codigos: a ? [a.p.codigo, a.p.gtin, a.p.gtin_embalagem, a.f && a.f.codigo, a.f && a.f.gtin, a.f && a.f.gtin_embalagem, i.ean, i.cprod].filter(Boolean) : [i.ean, i.cprod].filter(Boolean),
        enderecos: e, sugestao, sugestaoVazia: !!a && !e.length && !!sugestao, ficava: volta || '', guardou };
    });
    return { id: r.id, chave: r.chave, numero: r.numero, serie: r.serie, fornecedor: r.fornecedor, cnpj: r.cnpj, emissao: r.emissao, valor: Number(r.valor),
      status: r.status, usuario: r.usuario, criadoEm: r.criado_em, concluidoEm: r.concluido_em, concluidoPor: r.concluido_por, semLancar: !!r.sem_lancar, obs: r.obs || '',
      faltaChegar: faltaChegarDe(r.status, r.itens), itens };
  }
  // fechada = concluída; aceitaSoConferida: guardar nas prateleiras continua valendo na nota fechada com "Só conferi e guardei"
  async function mexerItem(id, n, fn, aceitaSoConferida = false) {
    return tx(async qq => {
      await travar(qq, 701);
      const r = await lerRecebimento(qq, id);
      if (r.status === 'CONCLUIDO' && !(aceitaSoConferida && r.sem_lancar)) erro('Esse recebimento já foi concluído.');
      const it = r.itens.find(x => x.n === Number(n)); if (!it) erro('Item não encontrado na nota.');
      await fn(it, r, qq);
      await qq('update recebimentos set itens=$2::text::jsonb where id=$1', [r.id, JSON.stringify(r.itens)]);
      return montarRecebimento(r.id, qq);
    });
  }
  // liga o item da nota a um produto (o WMS lembra para as próximas notas deste fornecedor) ou marca para ignorar (ex.: frete, brinde do fornecedor)
  async function ligarItem(u, d) {
    return mexerItem(d.id, d.n, async (it, r, qq) => {
      if (it.lancado || entrouDe(it) > 0) erro('Esse item já entrou no Bling.');
      if (d.ignorar) { it.ignorar = true; it.produtoId = ''; return; }
      const p = (await produtos('where id=$1', [String(d.produtoId || '')]))[0]; if (!p) erro('Produto não encontrado.');
      const fator = Number(d.fator) || 1; if (!(fator > 0 && fator <= 10000)) erro('Unidades por unidade da nota: de 1 a 10000.');
      it.produtoId = p.id; it.fator = fator; it.ignorar = false;
      if (r.cnpj && it.cprod) await qq(`insert into fornecedor_itens(cnpj,cprod,produto_id,fator) values($1,$2,$3,$4)
          on conflict (cnpj,cprod) do update set produto_id=excluded.produto_id, fator=excluded.fator`, [r.cnpj, it.cprod, p.id, fator]);
    });
  }
  // o que já entrou no Bling (entrega parcial) não pode ser "descontado": a contagem do item fica no mínimo nisso
  const naoMenosQueEntrou = (x, v) => { const e = entrouDe(x); if (v < e - 1e-9) erro(`Já entraram ${e.toLocaleString('pt-BR')} deste item no Bling: a contagem não pode ficar menor que isso.`); return v; };
  // item indo para o Bling agora (concluirRecebimento marcou "lancando"): a contagem dele não muda até terminar, senão o Bling
  // recebe mais do que foi contado (diminuiu) ou o acréscimo nunca entra (aumentou e a nota fechou)
  const naoLancando = x => { if (x.lancado) erro('Esse item já entrou no Bling.');
    if (x.lancando) erro(itemPreso(x) ? 'A entrada deste item foi interrompida no meio. Um administrador precisa conferir no Bling se entrou (no próprio item) antes de mudar a contagem.'
      : 'Esse item está entrando no Bling agora. Espere uns segundos e tente de novo.'); };
  // conferência: bipar soma 1; ou informar a quantidade contada do item
  async function contarRecebimento(u, d) {
    if (d.codigo !== undefined) {
      const t = String(d.codigo || '').trim(); if (!t) erro('Bipe o produto.');
      const m = await montarRecebimento(d.id);
      const bate = m.itens.filter(i => !i.ignorar && !i.lancado && i.codigos.some(c => sku(c) === sku(t)));
      if (!bate.length) erro(`O código ${t} não é de nenhum item desta nota. Confira o produto (ou ligue o item ao produto certo).`);
      const it = bate.find(i => !i.lancando && i.contado < i.esperado) || bate.find(i => !i.lancando) || bate[0];
      return mexerItem(d.id, it.n, async x => { naoLancando(x); x.contado = Math.round((Number(x.contado) || 0) * 1000 + 1000) / 1000; });
    }
    if (d.mais !== undefined) { // botões − e +: soma aqui dentro da trava (dois toques rápidos contam dois)
      const m = Number(d.mais); if (!(Math.abs(m) > 0 && Math.abs(m) <= 1000)) erro('Quantidade inválida.');
      return mexerItem(d.id, d.n, async x => { naoLancando(x); x.contado = naoMenosQueEntrou(x, Math.max(0, Math.round(((Number(x.contado) || 0) + m) * 1000) / 1000)); });
    }
    const v = Number(d.contado); if (!(v >= 0 && v <= 1000000)) erro('Quantidade inválida.');
    return mexerItem(d.id, d.n, async x => { naoLancando(x); x.contado = naoMenosQueEntrou(x, v); });
  }
  // Entrada interrompida (a função caiu entre o Bling e a gravação; "lancando" há mais de 5 min): o item não relança sozinho.
  // O admin confere no histórico de estoque do Bling e diz: entrou (soma em "entrou", registra a entrada) ou não entrou (volta a
  // poder dar entrada). Sem isso a nota ficava presa em "Falta chegar" para sempre.
  const itemPreso = i => !!(i && i.lancando && !i.lancado && agora().getTime() - new Date(i.lancando).getTime() > PRESO_MIN * 60000);
  async function destravarRecebimento(u, d) {
    if (d.conferi !== true) erro('Confira no Bling (histórico de estoque do produto) se a entrada entrou antes de escolher.');
    let mov = null;
    const out = await mexerItem(d.id, d.n, async (x, r, qq) => {
      if (!itemPreso(x)) erro('Esse item não está interrompido (pode estar entrando agora). Abra a nota de novo.');
      const qtd = x.lancandoQtd !== undefined ? Number(x.lancandoQtd) : pendenteDe(x);
      if (d.entrou === true) {
        x.entrou = Math.round((entrouDe(x) + qtd) * 1000) / 1000; x.erro = '';
        x.lancado = x.entrou >= esperadoDe(x) - 1e-9 && !(pendenteDe(x) > 0);
        const p = (await produtos('where id=$1', [x.produtoId]))[0];
        mov = { usuario: u.nome, tipo: 'ENTRADA', motivo: MOTIVOS_ENTRADA[0], codigo: p ? p.codigo : '', nome: p ? p.nome : x.desc, quantidade: qtd, produtoId: x.produtoId, status: 'OK',
          valorUnit: p ? await valorDe(p) : 0,
          obs: `NF ${r.numero} · ${r.fornecedor} · entrada interrompida; ${u.nome} conferiu no Bling que entrou` };
        mov.valorTotal = r2(mov.valorUnit * qtd);
        await inserirMov(mov, qq);
      } else if (d.entrou !== false) erro('Diga se a entrada entrou no Bling ou não.');
      delete x.lancando; delete x.lancandoQtd;
      // tudo que chegou já entrou e não falta nada: a nota fecha
      if (r.itens.every(i => i.ignorar || i.lancado || (!i.lancando && !(pendenteDe(i) > 0) && entrouDe(i) >= esperadoDe(i) - 1e-9)) && r.itens.some(i => !i.ignorar))
        await qq(`update recebimentos set status='CONCLUIDO', concluido_em=now(), concluido_por=$2 where id=$1`, [r.id, u.nome]);
    });
    return out;
  }
  // guardar: bipa a etiqueta do endereço (o sugerido ou outro) e quanto foi para lá; soma na quantidade do endereço
  async function guardarRecebimento(u, d) {
    const m = await montarRecebimento(d.id), it = m.itens.find(i => i.n === Number(d.n));
    if (!it) erro('Item não encontrado na nota.'); if (!it.produtoId) erro('Ligue o item a um produto antes de guardar.');
    if (m.status === 'CONCLUIDO' && !m.semLancar) erro('Esse recebimento já foi concluído.');
    const e = lerEndereco(d.endereco); if (!e) erro('Bipe a etiqueta do endereço.');
    const qtd = Number(d.qtd); if (!(qtd > 0)) erro('Quantidade inválida.');
    if (it.guardou + qtd > it.contado + 1e-9) erro(`Falta guardar só ${Math.max(0, it.contado - it.guardou)} de ${it.codigo} do que foi conferido. Confira antes de guardar mais.`);
    const alvo = it.porCaixa ? (await produtos("where upper(replace(codigo,' ','')) = $1 limit 1", [sku(it.filme)]))[0].id : it.produtoId, mult = it.porCaixa || 1;
    const atual = (await q('select quantidade from produto_enderecos where produto_id=$1 and endereco=$2', [alvo, e.codigo]))[0];
    const nova = atual ? (atual.quantidade === null ? undefined : Number(atual.quantidade) + qtd * mult) : qtd * mult;
    await vincularEndereco(u, { produtoId: alvo, endereco: e.completo, quantidade: nova, outrosPos: d.outrosPos });
    return mexerItem(d.id, d.n, async x => { x.guardado = [...(x.guardado || []), { endereco: e.completo, qtd, em: agora().toISOString(), por: u.nome }]; }, true);
  }
  const quandoBR = () => agora().toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  // "Só conferi e guardei" (04/12/2026): a nota já entrou no Bling como nota de entrada (com estoque). O WMS fecha a nota
  // sem lançar nada no Bling e sem movimento de estoque; guarda quem fechou e quando. Guardar nas prateleiras continua.
  async function fecharSemLancar(u, d) {
    return tx(async qq => {
      await travar(qq, 701);
      const r = await lerRecebimento(qq, d.id);
      if (r.status === 'CONCLUIDO') { if (r.sem_lancar) return montarRecebimento(r.id, qq); erro('Esse recebimento já foi concluído.'); }
      if (r.itens.some(i => i.lancando && !i.lancado)) erro('Tem item entrando no Bling agora (ou com a entrada interrompida). Resolva esse item antes de fechar a nota.');
      const ja = r.itens.some(i => i.lancado || entrouDe(i) > 0);
      const obs = (r.obs ? r.obs + '\n' : '') + `Fechada sem lançar no Bling ("só conferi e guardei") por ${u.nome} em ${quandoBR()}${ja ? ' (parte já tinha entrado pelo WMS)' : ''}.`;
      await qq(`update recebimentos set status='CONCLUIDO', sem_lancar=true, concluido_em=now(), concluido_por=$2, obs=$3 where id=$1`, [r.id, u.nome, obs]);
      return montarRecebimento(r.id, qq);
    });
  }
  // admin: dá entrada no Bling do que foi CONTADO (não do que diz a nota); falta e sobra ficam registradas
  // deixarAberto (entrega parcial, 03/12/2026): entra o que chegou e a nota continua aberta ("Falta chegar N") para contar e
  // dar entrada do resto quando chegar; cada vez entra só o contado a mais (entrou). Sem ele, fecha com falta (como antes).
  async function concluirRecebimento(u, d) {
    const t0 = Date.now(), avisos = [], aberto = d.deixarAberto === true;
    // nota fechada com "Só conferi e guardei": só lança com confirmação forte (risco de estoque em dobro com a nota de entrada do Bling)
    await tx(async qq => {
      await travar(qq, 701);
      const r = await lerRecebimento(qq, d.id);
      if (r.status !== 'CONCLUIDO' || !r.sem_lancar) return;
      if (String(d.confirmoDobro || '').trim().toUpperCase() !== 'LANCAR')
        erro('Esta nota foi fechada sem lançar no Bling (alguém disse que ela já tinha entrado lá como nota de entrada). Para lançar mesmo assim, confirme que conferiu no Bling e digite LANCAR.');
      const obs = (r.obs ? r.obs + '\n' : '') + `Reaberta para dar entrada no Bling por ${u.nome} em ${quandoBR()} (confirmou que a nota não tinha entrado no Bling).`;
      await qq(`update recebimentos set status='CONFERINDO', sem_lancar=false, concluido_em=null, concluido_por='', obs=$2 where id=$1`, [r.id, obs]);
    });
    // confere e "reserva" os itens: cada um é marcado LANCANDO antes de ir ao Bling e gravado logo depois
    const proximo = async () => tx(async qq => {
      await travar(qq, 701);
      const r = await lerRecebimento(qq, d.id);
      if (r.status === 'CONCLUIDO') return { r };
      const soltos = r.itens.filter(i => !i.ignorar && !i.produtoId);
      if (soltos.length) erro(`Ligue a um produto (ou marque "não é estoque") o item: ${soltos.map(i => i.desc).join(', ')}.`);
      const i = r.itens.find(x => !x.ignorar && !x.lancado && !x.lancando && !x.falhou && pendenteDe(x) > 0);
      if (i) { i.lancando = agora().toISOString(); i.lancandoQtd = pendenteDe(i); await qq('update recebimentos set itens=$2::text::jsonb where id=$1', [r.id, JSON.stringify(r.itens)]); }
      return { r, i };
    });
    const grava = async (n, fn, mov) => tx(async qq => {
      await travar(qq, 701);
      const r = await lerRecebimento(qq, d.id), it = r.itens.find(x => x.n === n); fn(it);
      await qq('update recebimentos set itens=$2::text::jsonb where id=$1', [r.id, JSON.stringify(r.itens)]);
      if (mov) await inserirMov(mov, qq);
    });
    // um item que ficou "no meio" numa vez anterior (a função caiu): não relança sozinho, pede para conferir no Bling
    { const r0 = await lerRecebimento(q, d.id), presos = r0.itens.filter(itemPreso);
      if (presos.length) avisos.push(`Confira no Bling se já entrou: ${presos.map(x => x.codigo || x.desc).join(', ')} (a conexão caiu no meio). Depois, no item, toque em "Entrou no Bling" ou "Não entrou".`); }
    let r, falta = false;
    for (;;) {
      if (Date.now() - t0 > 60000) { falta = true; break; } // o resto vai na próxima chamada (a tela repete)
      const x = await proximo(); r = x.r; const i = x.i; if (!i) break;
      const p = (await produtos('where id=$1', [i.produtoId]))[0], esperado = esperadoDe(i), dif = Math.round((i.contado - esperado) * 1000) / 1000;
      const ja = entrouDe(i), qtd = pendenteDe(i); // entra só o que ainda não entrou (entrega parcial)
      const txt = `NF ${r.numero} · ${r.fornecedor}` + (ja ? ` · resto que chegou depois (já tinham entrado ${ja})` : '')
        + (dif ? ` · ${dif > 0 ? 'sobra' : aberto ? 'falta chegar' : 'falta'} ${Math.abs(dif)} (nota ${esperado})` : '');
      const mov = { usuario: u.nome, tipo: 'ENTRADA', motivo: MOTIVOS_ENTRADA[0], codigo: p ? p.codigo : '', nome: p ? p.nome : i.desc, quantidade: qtd, obs: txt, produtoId: i.produtoId };
      let lancou = false;
      try {
        if (!p) erro('Produto não existe mais. Sincronize os produtos.');
        mov.valorUnit = await valorDe(p); mov.valorTotal = r2(mov.valorUnit * qtd);
        mov.blingIds = await lancar(p, qtd, 'E', 'WMS · Recebimento · ' + txt + ' · ' + u.nome); mov.status = 'OK'; lancou = true;
        await grava(i.n, it => { it.entrou = Math.round((entrouDe(it) + qtd) * 1000) / 1000; it.erro = ''; delete it.lancando; delete it.lancandoQtd;
          // completo (ou a nota vai fechar): o item não aceita mais contagem; parcial com a nota aberta continua aberto
          it.lancado = !aberto || it.entrou >= esperadoDe(it) - 1e-9; }, mov);
      } catch (e) {
        mov.status = 'ERRO'; mov.erro = String(e.message || e);
        // o Bling pode ter lançado (erro incerto, ou lançou e a gravação falhou): o item fica interrompido e espera "Entrou no Bling" /
        // "Não entrou" de um administrador; antes ele voltava sozinho para a fila e entrava em dobro (29/12/2026)
        const incerto = lancou || ERRO_INCERTO.test(mov.erro);
        avisos.push(`${mov.codigo}: ${mov.erro}` + (incerto ? ' Pode ter entrado no Bling: confira e, no item, toque em "Entrou no Bling" ou "Não entrou".' : ''));
        await grava(i.n, it => { it.erro = mov.erro;
          if (incerto) it.lancando = new Date(agora().getTime() - (PRESO_MIN + 1) * 60000).toISOString(); // já conta como interrompido
          else { it.falhou = true; delete it.lancando; delete it.lancandoQtd; } }, mov);
      }
    }
    // fim desta vez: quem falhou pode tentar de novo na próxima; conclui se tudo entrou
    return tx(async qq => {
      await travar(qq, 701);
      const r2_ = await lerRecebimento(qq, d.id);
      r2_.itens.forEach(x => delete x.falhou);
      // outro aparelho fechou a nota no meio (ex.: "Só conferi e guardei" entre um item e outro): grava só os itens, sem reabrir
      // nem apagar quem fechou; senão a nota voltaria aberta marcada "já entrou no Bling" e o resto entraria sem a confirmação (04/12/2026)
      if (r2_.status === 'CONCLUIDO') {
        await qq('update recebimentos set itens=$2::text::jsonb where id=$1', [r2_.id, JSON.stringify(r2_.itens)]);
        if (r2_.sem_lancar) avisos.push('Alguém fechou esta nota com "Só conferi e guardei" enquanto ela entrava no Bling: o resto não foi lançado. Confira no Bling.');
        return { ...(await montarRecebimento(r2_.id, qq)), avisos, falta: false };
      }
      // fecha quando tudo que foi contado entrou; com "deixar aberto", só fecha se não falta chegar nada
      const fim = r2_.itens.every(i => i.ignorar || i.lancado || !(pendenteDe(i) > 0))
        && (!aberto || r2_.itens.every(i => i.ignorar || entrouDe(i) >= esperadoDe(i) - 1e-9));
      await qq(`update recebimentos set itens=$2::text::jsonb, status=$3, concluido_em=case when $3='CONCLUIDO' then now() else null end, concluido_por=$4, sem_lancar=false where id=$1`,
        [r2_.id, JSON.stringify(r2_.itens), fim ? 'CONCLUIDO' : 'CONFERINDO', fim ? u.nome : '']);
      return { ...(await montarRecebimento(r2_.id, qq)), avisos, falta };
    });
  }
  async function excluirRecebimento(d) {
    const r = await lerRecebimento(q, d.id);
    if (r.itens.some(i => i.lancado || entrouDe(i) > 0)) erro('Já entrou item no Bling: o recebimento não pode ser apagado.');
    // nota fechada (inclusive "Só conferi e guardei"): fica o registro de quem fechou e a trava de nota repetida (04/12/2026)
    if (r.status === 'CONCLUIDO' || r.sem_lancar) erro('Nota fechada não pode ser apagada.');
    await q('delete from recebimentos where id=$1', [r.id]); return listarRecebimentos();
  }
  // fila de impressão do PC da bancada
  // cada consulta da tela Bancada é o "batimento" daquela bancada: grava quando ela foi vista (uma escrita)
  async function filaImpressao(d) {
    const b = Number(d.bancada) || 1;
    if (b === 1 || b === 2) await q("insert into config(chave, valor) values($1, now()::text) on conflict (chave) do update set valor=excluded.valor", ['BANC_VISTO_' + b]);
    // Toda impressão PENDENTE vem sempre (é o que a bancada imprime). As outras são a lista da tela: das últimas 12 horas,
    // d.limite por vez (30 a 600, "Ver mais"); com d.busca (número do pedido ou nome do cliente), dos últimos 7 dias.
    // total = quantas a lista tem ao todo (para "mostrando N de M").
    const lim = Math.min(600, Math.max(30, Number(d.limite) || 30)), busca = String(d.busca || '').trim().replace(/^#/, '').slice(0, 60);
    const like = '%' + busca.toLowerCase().replace(/[\\%_]/g, c => '\\' + c) + '%';
    return q(`with lista as (select id, count(*) over() as total from impressoes
                where bancada=$1 and criado_em > now() - case when $3 = '' then interval '12 hours' else interval '7 days' end
                  and ($3 = '' or numero = $3 or lower(cliente) like $4)
                order by id desc limit $2)
              select i.id, i.pedido_id, i.criado_em, i.numero, i.cliente, i.usuario, i.status, i.impresso_em, i.tipo, i.erro, i.tentativas,
                     l.id is not null as na_lista, coalesce((select max(total) from lista), 0)::int as total
              from impressoes i left join lista l on l.id = i.id
              where i.bancada=$1 and (i.status='PENDENTE' or l.id is not null) order by i.id desc`, [b, lim, busca, like]);
  }
  // Estado das bancadas: visto há quanto tempo (s), quantas impressões esperando e há quanto tempo a mais antiga espera (s).
  // problema = tem o que imprimir e (espera há mais de 2 min, a bancada está sem sinal há mais de 2 min ou parou de tentar).
  const SEM_SINAL_S = 120;
  async function estadoBancadas() {
    const vis = await q(`select chave, valor::timestamptz as visto, extract(epoch from now() - valor::timestamptz)::int as seg from config where chave in ('BANC_VISTO_1','BANC_VISTO_2')`);
    const pend = await q(`select bancada, count(*)::int as n, min(coalesce(na_fila_em, criado_em)) as antiga, extract(epoch from now() - min(coalesce(na_fila_em, criado_em)))::int as espera,
                                 (count(*) filter (where tentativas >= 3))::int as paradas
                          from impressoes where status='PENDENTE' and criado_em > now() - interval '3 days' group by bancada`);
    const par = await q(`select id, bancada, numero, cliente, tipo, erro from impressoes where status='PENDENTE' and tentativas >= 3 and criado_em > now() - interval '3 days' order by id`);
    return [1, 2].map(b => { const v = vis.find(x => x.chave === 'BANC_VISTO_' + b), p = pend.find(x => Number(x.bancada) === b) || { n: 0 };
      const semSinal = v ? Number(v.seg) : null, espera = p.n ? Number(p.espera) : 0;
      return { bancada: b, vistoEm: v ? v.visto : null, semSinalSeg: semSinal, pendentes: p.n, maisAntiga: p.n ? p.antiga : null, esperaSeg: espera, paradas: p.paradas || 0, paradasLista: par.filter(x => Number(x.bancada) === b).map(x => ({ id: x.id, numero: x.numero, cliente: x.cliente, tipo: x.tipo, erro: x.erro })),
        semSinal: semSinal === null || semSinal > SEM_SINAL_S, problema: p.n > 0 && (espera > SEM_SINAL_S || semSinal === null || semSinal > SEM_SINAL_S || p.paradas > 0) }; });
  }
  // impressões de um pedido: as dele e as da nota da máquina que saiu com ele ('N<id da nota>', com o número do pedido)
  const IMP_DO_PEDIDO = "(pedido_id=$1 or (pedido_id ~ '^N[0-9]+$' and numero=(select numero from separacoes where pedido_id=$1 and numero<>'')))";
  // a tela de pedido concluído acompanha a impressão dele (a última etiqueta e a última DANFE)
  async function impressaoDoPedido(d) {
    const id = String(d.pedidoId || '');
    const itens = await q(`select id, tipo, bancada, status, impresso_em as "impressoEm", erro, tentativas from impressoes
                           where id in (select max(id) from impressoes where ${IMP_DO_PEDIDO} group by tipo) order by id`, [id]);
    return { itens, bancadas: await estadoBancadas() };
  }
  // manda tudo o que espera numa bancada para a outra (ex.: o PC da bancada 1 está desligado)
  async function moverFila(d) {
    const de = Number(d.de), para = de === 1 ? 2 : 1; if (de !== 1 && de !== 2) erro('Bancada inválida.');
    const r = await q(`update impressoes set bancada=$2, tentativas=0, erro='', reservado_em=null, na_fila_em=now()
                       where bancada=$1 and status='PENDENTE' and criado_em > now() - interval '3 days'
                         and (reservado_em is null or reservado_em < now() - interval '3 minutes') returning id`, [de, para]); // a que a bancada está imprimindo agora fica
    return { movidas: r.length, para, bancadas: await estadoBancadas() };
  }
  async function arquivoEtiqueta(d) {
    const r = (await q(`select i.link, i.tipo, i.dados, s.transportadora, s.numero_loja from impressoes i left join separacoes s on s.pedido_id=i.pedido_id where i.id=$1`, [Number(d.id)]))[0]; if (!r) erro('Etiqueta não encontrada.');
    if (r.tipo === 'DANFE') return { tipo: 'danfe', dados: r.dados };
    // Mercado Livre e Shopee: o PDF do Bling traz junto a DANFE e a declaração de conteúdo; a bancada imprime só a etiqueta de envio
    const soEtiqueta = semDanfe({ transportadora: transpMarket(r.transportadora, r.numero_loja) });
    let link = r.link;
    if (link.startsWith('blingnota:')) { link = await etiquetaDaNota(Number(link.slice(10))); if (!link) erro('O Bling não tem mais a etiqueta desta nota. Imprima pelo Bling.'); }
    if (link.startsWith('melhorenvio:')) { // o link do PDF do Melhor Envio vence: pede um novo a cada impressão
      // a resposta pode ser o próprio PDF ou um link para ele
      const rr = await fetch(ME_URL + '/api/v2/me/imprimir/pdf/' + encodeURIComponent(link.slice(12)), { headers: { Authorization: 'Bearer ' + (await meToken()), Accept: 'application/json', 'User-Agent': await meAgente() } });
      if (rr.status >= 300) { const t = await rr.text(); let m = t; try { m = JSON.parse(t).message || t; } catch (e) { /* texto */ } erro('Melhor Envio não devolveu a etiqueta (' + rr.status + '): ' + String(m).slice(0, 200)); }
      const ct = rr.headers.get('content-type') || '';
      if (/pdf|octet-stream/i.test(ct)) { const b = new Uint8Array(await rr.arrayBuffer()); let s2 = ''; for (let i = 0; i < b.length; i += 32768) s2 += String.fromCharCode(...b.subarray(i, i + 32768)); return { tipo: 'application/pdf', base64: btoa(s2), soEtiqueta }; }
      let x = await rr.text(); try { x = JSON.parse(x); } catch (e) { /* texto puro */ }
      const m = (typeof x === 'string' ? x : JSON.stringify(x)).replace(/\\\//g, '/').match(/https?:\/\/[^"\s}]+/);
      link = m ? m[0] : '';
      if (!link) erro('O Melhor Envio não devolveu o PDF da etiqueta.');
    }
    const f = await fetch(link); if (!f.ok) erro('Não foi possível baixar a etiqueta (' + f.status + '). O link do Bling pode ter vencido: confira o pedido de novo.');
    const b = new Uint8Array(await f.arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode(...b.subarray(i, i + 32768));
    return { tipo: f.headers.get('content-type') || 'application/pdf', base64: btoa(s), soEtiqueta };
  }
  // manda a etiqueta do pedido (a última) para a bancada escolhida e imprime de novo
  async function reimprimirEtiqueta(u, d) {
    const bancada = [1, 2].includes(Number(d.bancada)) ? Number(d.bancada) : 1;
    // sem etiqueta na fila (ex.: o envio foi comprado no Melhor Envio depois da conferência, pedido do Fabrício, 08/12/2026): procura de novo
    const pid = String(d.pedidoId), s0 = (await q('select pedido_id, numero, numero_loja, cliente, transportadora, nota from separacoes where pedido_id=$1', [pid]))[0];
    let nova = false;
    if (s0 && !(await q(`select 1 from impressoes where ${IMP_DO_PEDIDO} and tipo='ETIQUETA' limit 1`, [pid])).length) {
      const x = { id: s0.pedido_id, numero: s0.numero, cliente: s0.cliente, transportadora: transpMarket(s0.transportadora, s0.numero_loja) };
      if (temEtiquetaEnvio(x)) { try { const nm = objeto(s0.nota).maq; // saiu com a nota da máquina: o envio pode ter sido comprado com ela
        const r = await etiquetaNaFila([...(nm ? [{ ...x, id: 'N' + nm, nota: true }] : []), x], bancada, u, async y => { try { return (await danfeGuardada(y.id)) || await danfeDoPedido(y.id); } catch (e) { return null; } }, () => ''); nova = r.etiqueta; } catch (e) { /* segue: reimprime o que já tem */ } }
    }
    // Shopee e Mercado Livre: só a etiqueta (a DANFE gravada antes da regra não sai de novo)
    const sp = (await q('select transportadora, numero_loja from separacoes where pedido_id=$1', [String(d.pedidoId)]))[0], soEtq = !!sp && semDanfe({ transportadora: transpMarket(sp.transportadora, sp.numero_loja) });
    const r = await q(`update impressoes set bancada=$2, status='PENDENTE', impresso_em=null, tentativas=0, erro='', reservado_em=null, na_fila_em=now()
                       where id in (select max(id) from impressoes where ${IMP_DO_PEDIDO} group by tipo) and not ($3 and tipo='DANFE') returning id`, [String(d.pedidoId), bancada, soEtq]);
    if (!r.length && !nova) erro('Este pedido não tem etiqueta do Bling para imprimir. Imprima pelo Bling.');
    return { ok: true, bancada, etiquetaNova: nova };
  }
  // a bancada avisa quando não conseguiu imprimir: guarda o motivo (aparece na tela Bancada); depois de 3 falhas ela para de tentar
  async function reservarImpressao(d) {
    const dev = String(d.dev || '').slice(0, 60) || 'x';
    const r = await q(`update impressoes set reservado_por=$2, reservado_em=now() where id=$1 and status='PENDENTE'
                       and (reservado_em is null or reservado_em < now() - interval '3 minutes' or reservado_por=$2) returning id`, [Number(d.id), dev]);
    return { ok: r.length > 0 };
  }
  async function falhaImpressao(d) {
    await q("update impressoes set tentativas=tentativas+1, erro=$2, reservado_em=null where id=$1 and status='PENDENTE'", [Number(d.id), String(d.erro || 'erro').slice(0, 300)]);
    return { ok: true };
  }
  // impressão que não vai sair nunca (link do Bling vencido, envio não gerado no Melhor Envio...): sai da fila e vira
  // pendência do pedido (Conferidos com pendência), para não sumir: lá dá para refazer ou marcar "Resolvido por fora"
  async function tirarDaFila(u, d) {
    const id = Number(d.id);
    await tx(async qq => {
      const x = (await qq("select * from impressoes where id=$1 and status='PENDENTE' for update", [id]))[0];
      if (!x) erro('Essa impressão já saiu da fila. Atualize a tela.');
      await qq("update impressoes set status='DESCARTADA', reservado_em=null, erro=$2 where id=$1", [id, (`Tirada da fila por ${u.nome}` + (x.erro ? ': ' + x.erro : '')).slice(0, 300)]);
      // nota da máquina: a pendência fica no pedido que saiu com ela
      const nm = idNota(x.pedido_id), alvo = nm ? ((await qq("select pedido_id from separacoes where nota->>'maq'=$1 limit 1", [String(nm)]))[0] || {}).pedido_id : x.pedido_id;
      const sp = alvo && (await qq('select pendencias, transportadora from separacoes where pedido_id=$1 for update', [alvo]))[0];
      if (sp) {
        const tipo = x.tipo === 'DANFE' ? 'danfe' : 'etiqueta', l = lista(sp.pendencias);
        l.push({ id: uuid().replace(/-/g, '').slice(0, 12), tipo, msg: (`Não imprimiu na bancada ${x.bancada} e foi tirada da fila` + (x.erro ? ': ' + x.erro : '')).slice(0, 500), em: agora().toISOString(), por: u.nome, bancada: x.bancada,
          ...(nm ? { junto: true, pedidos: [x.pedido_id, alvo], de: { id: x.pedido_id, nota: true, numero: x.numero, cliente: x.cliente, transportadora: sp.transportadora || '' } } : {}) });
        await qq('update separacoes set pendencias=$2::text::jsonb where pedido_id=$1', [alvo, JSON.stringify(l)]);
      }
    });
    return { ok: true, bancadas: await estadoBancadas() };
  }
  async function marcarImpressa(d) {
    await q("update impressoes set status=$2, impresso_em=case when $2='IMPRESSA' then now() else null end, tentativas=0, erro='', reservado_em=null, na_fila_em=case when $2='PENDENTE' then now() else na_fila_em end where id=$1", [Number(d.id), d.reimprimir ? 'PENDENTE' : 'IMPRESSA']);
    return { ok: true };
  }
  // Pedido que ainda não começou a ser separado: refaz as linhas com os endereços de agora
  // (ex.: a caixa de película ganhou endereço depois que o pedido veio do Bling).
  async function refazerLinhas(r) {
    // só se nenhum item foi separado ainda (aberto ou "separando" sem nada marcado)
    const vend = lista(r.vendidos), nada = !Object.values(objeto(r.lidos)).some(x => Number(x) > 0);
    if (!vend.length || r.status === 'SEPARADO' || !nada) return;
    const itens = await linhasDoPedido({ itens: vend.map(v => ({ codigo: v.codigo, descricao: v.nome, quantidade: v.qtd })) });
    await q("update separacoes set itens=$2::text::jsonb where pedido_id=$1 and status <> 'SEPARADO' and lidos = '{}'::jsonb", [r.pedido_id, JSON.stringify(itens)]);
  }
  async function abrirSeparacao(u, d) {
    const r = (await q('select * from separacoes where pedido_id=$1', [String(d.pedidoId)]))[0];
    if (r && !r.saiu_sem_wms) await refazerLinhas(r);
    // abrir só para olhar não prende o pedido (03/12/2026): ele passa para "separando", no nome de quem separa, na 1ª linha separada.
    // d.reservar (a tela, ao abrir para separar): reserva leve de 10 min (aberto_por/aberto_em), renovada a cada linha separada.
    // Reservado por outra pessoa: não toma a reserva e devolve reservadoPor (a tela pergunta e, se assumir, chama reservarSeparacao).
    const outros = d.reservar ? await reservarPedidos(u, [String(d.pedidoId)], !!d.assumir) : [];
    const P = await montarPedido(d.pedidoId);
    return outros.length ? { ...P, reservadoPor: outros[0].por, reservadoMin: outros[0].min } : P;
  }
  // Reserva leve ao abrir (03/12/2026): quem abre um pedido para separar fica com ele por 10 min (renova a cada linha separada).
  // A lista mostra "Fulano abriu há N min" e o lote não marca sozinho os pedidos reservados por outra pessoa. Não muda o status.
  const RESERVA_MIN = 10;
  async function reservarPedidos(u, ids, assumir) {
    if (!ids.length) return [];
    const ok = new Set((await q(`update separacoes set aberto_por=$2, aberto_em=now() where pedido_id = any($1::text[]) and status <> 'SEPARADO' and not saiu_sem_wms
        and ($3 or coalesce(aberto_por, '') in ('', $2) or aberto_em is null or aberto_em < now() - make_interval(mins => $4)) returning pedido_id`,
      [ids, u.nome, !!assumir, RESERVA_MIN])).map(r => r.pedido_id));
    const fora = ids.filter(id => !ok.has(id)); if (!fora.length) return [];
    return (await q(`select pedido_id, numero, aberto_por, aberto_em from separacoes where pedido_id = any($1::text[]) and status <> 'SEPARADO' and not saiu_sem_wms and coalesce(aberto_por, '') <> ''`, [fora]))
      .map(r => ({ id: r.pedido_id, numero: r.numero, por: r.aberto_por, min: Math.max(0, Math.floor((Date.now() - new Date(r.aberto_em).getTime()) / 60000)) }));
  }
  async function reservarSeparacao(u, d) {
    const ids = (Array.isArray(d.pedidoIds) ? d.pedidoIds : [d.pedidoId]).filter(Boolean).map(String).slice(0, 40);
    await reservarPedidos(u, ids, true);
    return { ok: true };
  }
  const reservaValida = r => r.aberto_por && r.aberto_em && Date.now() - new Date(r.aberto_em).getTime() < RESERVA_MIN * 60e3;
  // Uma linha: confere a etiqueta do endereço e o produto bipado; só então grava a quantidade separada.
  // Confere a etiqueta do endereço e (se bipado) o produto de uma linha. Devolve o endereço de onde sai.
  async function validarLinha(l, d) {
      const dono = l.endProduto || l.produtoId; // caixa sem endereço próprio: o endereço é o do filme
      const ends = dono ? (await enderecosDe([dono]))[dono] || [] : [];
      let onde = null;
      if (ends.length) {
        const e = lerEndereco(d.endereco);
        if (!e) erro('Bipe a etiqueta do endereço da prateleira.');
        onde = ends.find(x => x.codigo === e.codigo);
        if (!onde) erro(`${e.completo} não é o endereço de ${l.codigo}. Ele fica em ${ends.map(x => x.completo).join(', ')}.`);
        // Prateleira com 2 ou mais produtos: tem que ser a etiqueta exata da posição. Com 1 produto só, vale qualquer
        // etiqueta da prateleira (sem letra, A, B…): as etiquetas das posições podem ficar coladas em todo lugar.
        if (onde.dividido && (onde.metade || '') !== e.posicao)
          erro(onde.metade ? `Essa prateleira é dividida: bipe a etiqueta ${onde.completo} (posição ${onde.metade}).` : `Essa prateleira tem mais de um produto: marque a posição de ${l.codigo} em Endereços.`);
      } else if (l.produtoId && !d.semEndereco) erro(`${l.codigo} ainda não tem endereço. Guarde ele numa prateleira em Endereços.`);
      // A separação confere a ETIQUETA do endereço. Se alguém bipar também o produto, ele é conferido.
      const t = String(d.produto || '').trim();
      if (l.produtoId && t) {
        const p = (await produtos('where id=$1', [l.produtoId]))[0];
        const bate = x => x && t && (sku(t) === sku(x.codigo) || (x.gtin && t === x.gtin) || (x.gtin_embalagem && t === x.gtin_embalagem));
        // caixa de película: a etiqueta da caixa é o código do filme que tem dentro
        const filme = p && virtual(p) && p.componentes.length === 1 ? (await produtos('where id=$1', [String(p.componentes[0].id)]))[0] : null;
        if (!bate(p) && !bate(filme)) {
          const outro = (await produtos(`where upper(replace(codigo,' ','')) = $1 or (gtin <> '' and gtin = $2) or (gtin_embalagem <> '' and gtin_embalagem = $2) limit 1`, [sku(t), t]))[0];
          const meu = ends.find(x => x.codigo === (lerEndereco(d.endereco) || {}).codigo);
          erro(outro ? `Esse é o ${outro.codigo}. O pedido pede ${l.codigo}${meu && meu.metade ? `, que fica na posição ${meu.completo}` : ''}.` : `Esse código não é do ${l.codigo}. Confira o produto.`);
        }
      } else if (!l.produtoId && !d.conferido) erro('Confira esse item à mão e confirme.');
      return onde;
  }
  // linha confirmada à mão porque o produto não tem endereço (para o indicador): chave -> quantidade confirmada
  function marcarSemEndereco(r, l, onde, qtd) {
    const m = objeto(r.sem_endereco), k = chaveLinha(l);
    if (l.produtoId && !onde && qtd > 0) m[k] = qtd; else delete m[k]; // item sem cadastro ("confira à mão") não é falta de endereço
    return m;
  }
  // desconta do endereço o que saiu dele; zerou, o endereço fica livre (devolve o endereço liberado)
  async function descontarEndereco(qq, u, l, onde, saiu, ped) {
    if (!onde || onde.quantidade === null || !saiu) return null;
    // caixa pega no endereço do filme: lá a quantidade é em filmes
    if (l.endProduto) { const f = (await produtos('where id=$1', [l.endProduto]))[0]; saiu = saiu * (l.porCaixa || 1); l = { produtoId: l.endProduto, codigo: f ? f.codigo : l.filme, nome: f ? f.nome : l.nome }; }
    const resta = Math.max(0, onde.quantidade - saiu);
    await qq('update produto_enderecos set quantidade=$3 where produto_id=$1 and endereco=$2', [l.produtoId, onde.codigo, resta]);
    const pl = { id: l.produtoId, codigo: l.codigo, nome: l.nome };
    await logEnd(qq, u, 'SEPAROU', onde.codigo, pl, { antes: onde.quantidade, depois: resta, obs: ped });
    if (resta > 0) return null;
    const del = await qq('delete from produto_enderecos where produto_id=$1 and endereco=$2 returning principal, metade', [l.produtoId, onde.codigo]);
    // a posição fica anotada: reabrir a separação devolve o produto para o mesmo lugar
    await logEnd(qq, u, 'TIROU', onde.codigo, pl, { antes: 0, depois: 0, obs: 'acabou na separação (' + ped + ')' + (del.length && del[0].metade ? ' · posição ' + del[0].metade : '') });
    if (del.length && del[0].principal) await qq(`update produto_enderecos set principal=true where produto_id=$1 and endereco = (
        select pe.endereco from produto_enderecos pe join enderecos e on e.codigo=pe.endereco where pe.produto_id=$1 order by ${ORDEM_END} limit 1)`, [l.produtoId]);
    return onde.completo;
  }
  // Produto sem endereço na separação: a pessoa bipa a etiqueta da prateleira de onde pegou e ele passa a ficar lá
  // (principal se não tiver outro; etiqueta com letra = posição A/B). Depois a linha segue como as outras.
  async function guardarNaSeparacao(u, l, d, ped) {
    if (!d.guardar || !l || !l.produtoId) return;
    const dono = l.endProduto || l.produtoId; // caixa sem endereço próprio: guarda o filme (é lá que ela é pega)
    if (((await enderecosDe([dono]))[dono] || []).length) return; // alguém guardou nesse meio tempo: segue a regra normal
    const e = await enderecoExiste(d.endereco);
    const qtd = Number(d.qtd); if (!(qtd >= 0 && qtd <= l.qtd + 1e-9)) erro(`Quantidade precisa ser de 0 a ${l.qtd}.`);
    const no = await q('select produto_id, metade from produto_enderecos where endereco=$1', [e.codigo]);
    const letras = letrasAte(((await q('select posicoes from enderecos where codigo=$1', [e.codigo]))[0] || {}).posicoes);
    if (no.length >= letras.length) erro(`${e.codigo} já está cheia (${no.length} produtos). Bipe a etiqueta de outra prateleira ou toque em "Não está em prateleira".`);
    if (no.length >= 1 && !e.posicao) erro(`${e.codigo} já tem outro produto: bipe a etiqueta da posição de onde você pegou (${letras.map(x => e.codigo + x).join(', ')}).`);
    if (e.posicao && !letras.includes(e.posicao)) erro(`${e.codigo} não tem a posição ${e.posicao}.`);
    const livres = letras.filter(x => !no.some(o => o.metade === x));
    if (no.some(o => o.metade && o.metade === e.posicao)) erro(`A posição ${e.posicao} de ${e.codigo} já é de outro produto.${livres.length ? ` Livre: ${livres.map(x => e.codigo + x).join(', ')}.` : ''}`);
    // prateleira de 3+ posições com produto sem posição marcada: a separação não tem como dizer onde ele está (Endereços tem)
    const semPos = no.filter(o => !o.metade);
    if (semPos.length && letras.length > 2) {
      const cods = (await produtos('where id = any($1::text[])', [semPos.map(o => o.produto_id)])).map(x => x.codigo).join(', ') || 'outro produto';
      erro(`${e.codigo} tem ${cods} sem posição marcada. Marque antes a posição dele em Endereços › Prateleiras, bipe outra prateleira ou toque em "Não está em prateleira".`);
    }
    // confere o produto bipado antes de guardar: bipe errado não deixa o produto morando na prateleira
    await validarLinha(l, { ...d, endereco: '', semEndereco: true });
    await vincularEndereco(u, { produtoId: dono, endereco: e.completo, obs: 'na separação (' + ped + ')' });
    return { dono, codigo: e.codigo, outro: no[0] || null, ped };
  }
  // a linha falhou depois de guardar (pedido concluído em outro aparelho, quantidade, etiqueta): desfaz o "guardar"
  async function desfazerGuardar(u, g) {
    if (!g) return;
    try {
      const del = await q('delete from produto_enderecos where produto_id=$1 and endereco=$2 returning 1', [g.dono, g.codigo]);
      if (g.outro) await q('update produto_enderecos set metade=$3 where produto_id=$1 and endereco=$2', [g.outro.produto_id, g.codigo, g.outro.metade || '']);
      const p = (await produtos('where id=$1', [g.dono]))[0];
      if (del.length && p) await logEnd(q, u, 'TIROU', g.codigo, p, { obs: 'a separação não foi confirmada (' + g.ped + ')' });
    } catch (e) { /* fica guardado: dá para tirar em Endereços */ }
  }
  async function separarLinha(u, d) {
    let g = null;
    if (d.guardar) {
      const r = (await q('select * from separacoes where pedido_id=$1', [String(d.pedidoId)]))[0];
      if (r && !r.saiu_sem_wms && r.status !== 'SEPARADO') g = await guardarNaSeparacao(u, lista(r.itens).find(x => chaveLinha(x) === d.chave), d, 'pedido ' + (r.numero || r.pedido_id));
    }
    try { return await separarLinhaTx(u, d); } catch (e) { await desfazerGuardar(u, g); throw e; }
  }
  async function separarLinhaTx(u, d) {
    return tx(async qq => {
      await travar(qq, 601);
      const r = (await qq('select * from separacoes where pedido_id=$1', [String(d.pedidoId)]))[0];
      if (!r || r.saiu_sem_wms) erro('Esse pedido não está na lista de separação.');
      if (r.status === 'SEPARADO') erro('Este pedido já foi separado.');
      const it = lista(r.itens), li = objeto(r.lidos), l = it.find(x => chaveLinha(x) === d.chave);
      if (!l) erro('Item não encontrado no pedido.');
      const onde = await validarLinha(l, d);
      const qtd = Number(d.qtd);
      if (!(qtd >= 0 && qtd <= l.qtd)) erro(`Quantidade precisa ser de 0 a ${l.qtd}.`);
      const antes = Number(li[chaveLinha(l)] || 0);
      li[chaveLinha(l)] = qtd;
      // 1ª linha separada: o pedido passa para "separando" e o tempo de separação começa a contar (iniciado_em, Indicadores)
      await qq('update separacoes set lidos=$2::text::jsonb, usuario=$3, status=$4, sem_endereco=$5::text::jsonb, iniciado_em=coalesce(iniciado_em, now()), aberto_por=$3, aberto_em=now() where pedido_id=$1',
        [r.pedido_id, JSON.stringify(li), u.nome, 'SEPARANDO', JSON.stringify(marcarSemEndereco(r, l, onde, qtd))]);
      const liberado = await descontarEndereco(qq, u, l, onde, qtd - antes, 'pedido ' + (r.numero || r.pedido_id));
      return { ...(await montarPedido(r.pedido_id, qq)), liberado };
    });
  }
  // ---- separação em lote: vários pedidos numa viagem só. As linhas iguais (mesmo produto) viram uma só,
  // com a soma; ao confirmar, a quantidade é dividida entre os pedidos na ordem da lista. Na bancada,
  // cada pedido é conferido sozinho (bipa os produtos dele) e sai com a sua etiqueta.
  const idsLote = d => { const l = [...new Set((d.pedidoIds || []).map(String).filter(Boolean))]; if (!l.length) erro('Escolha pelo menos um pedido.'); if (l.length > 40) erro('No máximo 40 pedidos por lote.'); return l; };
  async function montarLote(ids, qq = q) {
    const peds = []; for (const id of ids) peds.push(await montarPedido(id, qq));
    const m = new Map();
    for (const p of peds) for (const l of p.linhas) {
      const a = m.get(l.chave) || { ...l, qtd: 0, separado: 0, falta: null, por: [] };
      a.qtd += l.qtd; a.separado += l.separado;
      // a falta da linha do lote é a soma das faltas de cada pedido (não só a do primeiro)
      if (l.falta) a.falta = a.falta ? { ...a.falta, faltou: Math.round((Number(a.falta.faltou) + Number(l.falta.faltou)) * 1000) / 1000 } : { ...l.falta };
      a.por.push({ id: p.id, numero: p.numero, cliente: p.cliente, qtd: l.qtd, separado: l.separado, falta: l.falta ? Number(l.falta.faltou) : 0 }); m.set(l.chave, a);
    }
    const linhas = [...m.values()].map(l => ({ ...l, qtd: Math.round(l.qtd * 1000) / 1000, separado: Math.round(l.separado * 1000) / 1000 }));
    const k = l => { const e = l.enderecos[0]; return e ? [0, e.rua, e.prof, e.lado, e.nivel] : [1, 0, 0, '', 0]; };
    linhas.sort((a, b) => { const x = k(a), y = k(b); for (let i = 0; i < 5; i++) if (x[i] !== y[i]) return x[i] < y[i] ? -1 : 1; return 0; });
    const separado = peds.every(p => p.status === 'SEPARADO');
    return { lote: true, id: 'LOTE', ids, numero: `${peds.length} pedidos`, cliente: peds.map(p => p.cliente).filter(Boolean).join(', '),
      status: separado ? 'SEPARADO' : 'SEPARANDO', usuario: peds.map(p => p.usuario).find(Boolean) || '', separadoEm: peds.map(p => p.separadoEm).filter(Boolean).sort().pop() || null,
      linhas, vendidos: [], pedidos: peds.map(p => ({ id: p.id, numero: p.numero, numeroLoja: p.numeroLoja, cliente: p.cliente, status: p.status, usuario: p.usuario || '', transportadora: p.transportadora,
        conferidoEm: p.conferidoEm, conferidoPor: p.conferidoPor, vendidos: p.vendidos })) };
  }
  async function abrirLote(u, d) {
    // abrir o lote não prende os pedidos (03/12/2026): cada um passa para "separando" quando a 1ª linha dele é separada.
    // inicio: o mesmo em todos os pedidos da viagem (o indicador reconhece o lote por ele); a tela devolve em separarLote
    const ids = idsLote(d), inicio = inicioLote(d.inicio) || new Date().toISOString();
    for (const id of ids) {
      const r = (await q('select * from separacoes where pedido_id=$1', [id]))[0]; if (!r || r.saiu_sem_wms) erro(`O pedido ${r ? '#' + r.numero : id} saiu da lista de separação. Atualize a lista.`);
      await refazerLinhas(r);
    }
    const reservados = d.reservar ? await reservarPedidos(u, ids, !!d.assumir) : []; // reserva leve (ver abrirSeparacao)
    return { ...(await montarLote(ids)), inicio, reservados };
  }
  // início do lote vindo da tela: só vale uma data das últimas 12 h (senão, agora)
  const inicioLote = x => { const t = Date.parse(x || ''); return t && t <= Date.now() + 60e3 && t > Date.now() - 12 * 3600e3 ? new Date(t).toISOString() : null; };
  async function separarLote(u, d) {
    const ids = idsLote(d); let g = null;
    if (d.guardar) {
      const rs = (await q("select * from separacoes where pedido_id = any($1::text[]) and not saiu_sem_wms and status <> 'SEPARADO'", [ids])).sort((a, b) => ids.indexOf(a.pedido_id) - ids.indexOf(b.pedido_id));
      const x = rs.map(r => ({ r, l: lista(r.itens).find(y => chaveLinha(y) === d.chave) })).find(y => y.l);
      if (x) g = await guardarNaSeparacao(u, { ...x.l, qtd: Infinity }, d, 'lote: pedido ' + (x.r.numero || x.r.pedido_id));
    }
    try { return await separarLoteTx(u, d, ids); } catch (e) { await desfazerGuardar(u, g); throw e; }
  }
  async function separarLoteTx(u, d, ids) {
    return tx(async qq => {
      await travar(qq, 601);
      const rs = (await qq('select * from separacoes where pedido_id = any($1::text[]) and not saiu_sem_wms', [ids])).sort((a, b) => ids.indexOf(a.pedido_id) - ids.indexOf(b.pedido_id));
      const comLinha = rs.map(r => ({ r, li: objeto(r.lidos), l: lista(r.itens).find(x => chaveLinha(x) === d.chave) })).filter(x => x.l);
      if (!comLinha.length) erro('Item não encontrado nos pedidos do lote.');
      const onde = await validarLinha(comLinha[0].l, d);
      const abertos = comLinha.filter(x => x.r.status !== 'SEPARADO');
      const fixo = comLinha.filter(x => x.r.status === 'SEPARADO').reduce((s, x) => s + Number(x.li[d.chave] || 0), 0);
      const total = comLinha.reduce((s, x) => s + x.l.qtd, 0), qtd = Number(d.qtd);
      if (!(qtd >= fixo && qtd <= total + 1e-9)) erro(`Quantidade precisa ser de ${fixo} a ${total}.`);
      // divide entre os pedidos ainda não separados, na ordem do lote
      let resto = qtd - fixo, saiu = 0; const mexidos = [], peds = [];
      for (const x of abertos) {
        const novo = Math.min(x.l.qtd, Math.max(0, Math.round(resto * 1000) / 1000)); resto -= novo;
        const antes = Number(x.li[d.chave] || 0); if (novo === antes) continue;
        x.li[d.chave] = novo; saiu += novo - antes; mexidos.push(x.r.pedido_id); peds.push(x.r.numero || x.r.pedido_id);
        await qq('update separacoes set lidos=$2::text::jsonb, usuario=$3, status=$4, sem_endereco=$5::text::jsonb, iniciado_em=coalesce(iniciado_em, $6::timestamptz), aberto_por=$3, aberto_em=now() where pedido_id=$1',
          [x.r.pedido_id, JSON.stringify(x.li), u.nome, 'SEPARANDO', JSON.stringify(marcarSemEndereco(x.r, x.l, onde, novo)), inicioLote(d.inicio) || new Date().toISOString()]);
      }
      const liberado = await descontarEndereco(qq, u, comLinha[0].l, onde, saiu, (peds.length === 1 ? 'lote: pedido ' : 'lote: pedidos ') + peds.join(', '));
      // pedido com tudo separado já fica SEPARADO (libera a conferência)
      for (const id of mexidos) {
        const p = await montarPedido(id, qq);
        if (p.status !== 'SEPARADO' && p.linhas.every(l => l.separado >= l.qtd)) await qq("update separacoes set status='SEPARADO', separado_em=now(), usuario=$2 where pedido_id=$1", [id, u.nome]);
      }
      return { ...(await montarLote(ids, qq)), liberado };
    });
  }
  // ---- Faltou na prateleira: a pessoa pegou menos do que o pedido pede (ou nada). O que pegou é gravado como numa separação
  // normal (d.qtd = total separado da linha, como em separarLinha/separarLote); a linha fica aberta com o que falta, a falta
  // fica registrada no pedido (separacoes.faltas: "Esperando produto" na lista) e o produto vai para a contagem do dia.
  // Caixa de película (kit de um filme) e outros kits: conta o filme / os componentes (a contagem nunca tem kit virtual).
  async function produtosParaContar(l) {
    const id = l.endProduto || l.produtoId; if (!id) return [];
    const p = (await produtos('where id=$1', [String(id)]))[0]; if (!p) return [];
    if (virtual(p) && p.componentes.length) return (await produtos('where id = any($1::text[])', [p.componentes.map(c => String(c.id))])).map(c => c.codigo).filter(Boolean);
    return p.codigo ? [p.codigo] : [];
  }
  // põe na lista de hoje (se já foi montada); a de amanhã em diante já sai com eles no começo (FALTOU_NA_SEPARACAO)
  // (lê e grava travando a linha da lista: duas faltas ao mesmo tempo não apagam uma à outra)
  async function porNaContagemDoDia(codigos) {
    if (!codigos.length) return;
    const k = 'CONTAGEM_' + hoje();
    await tx(async qq => {
      const r = await qq('select valor from config where chave=$1 for update', [k]);
      const atual = r.length ? r[0].valor : null;
      if (!atual || atual === '[]') return;
      const l = JSON.parse(atual), novos = codigos.filter(c => !l.includes(c));
      if (novos.length) await qq('update config set valor=$2 where chave=$1', [k, JSON.stringify([...novos, ...l])]);
    });
  }
  async function faltouNaSeparacao(u, d) {
    const lote = Array.isArray(d.pedidoIds) && d.pedidoIds.length > 0;
    const ids = lote ? idsLote(d) : [String(d.pedidoId || '')];
    if (!ids[0]) erro('Pedido não informado.');
    const rs0 = (await q('select * from separacoes where pedido_id = any($1::text[]) and not saiu_sem_wms', [ids]));
    const com0 = rs0.map(r => ({ r, l: lista(r.itens).find(x => chaveLinha(x) === d.chave) })).filter(x => x.l);
    if (!com0.length) erro('Item não encontrado no pedido.');
    if (com0.every(x => x.r.status === 'SEPARADO')) erro('Este pedido já foi separado.');
    const total = com0.reduce((s, x) => s + x.l.qtd, 0), ja = com0.reduce((s, x) => s + Number(objeto(x.r.lidos)[d.chave] || 0), 0);
    // a parte que a pessoa pegou: mesma conferência de etiqueta/quantidade da separação normal
    if (d.qtd !== undefined && d.qtd !== null && d.qtd !== '') {
      const qtd = Number(d.qtd);
      if (!(qtd >= 0)) erro('Quantidade inválida.');
      if (qtd >= total - 1e-9) erro('Você pegou tudo: toque em "Separei" em vez de "Faltou".');
      if (qtd > ja + 1e-9) await (lote ? separarLote(u, { ...d, qtd }) : separarLinha(u, { ...d, qtd }));
    }
    const contar = await produtosParaContar(com0[0].l);
    const end = lerEndereco(d.endereco), agora = new Date().toISOString();
    let registrou = 0;
    const out = await tx(async qq => {
      await travar(qq, 601);
      const rs = (await qq('select * from separacoes where pedido_id = any($1::text[]) and not saiu_sem_wms', [ids])).sort((a, b) => ids.indexOf(a.pedido_id) - ids.indexOf(b.pedido_id));
      for (const r of rs) {
        if (r.status === 'SEPARADO') continue;
        const l = lista(r.itens).find(x => chaveLinha(x) === d.chave); if (!l) continue;
        const sep = Number(objeto(r.lidos)[d.chave] || 0), faltou = Math.round((l.qtd - sep) * 1000) / 1000;
        if (faltou <= 0) continue; // no lote, o pedido que ficou com a parte dele completa não fica esperando
        const fs = lista(r.faltas);
        // o mesmo envio repetido (internet caiu e tocou de novo): não grava outra vez
        if (fs.some(f => !f.fechada && f.chave === d.chave && Number(f.faltou) === faltou && f.por === u.nome && Date.now() - new Date(f.em).getTime() < 10 * 60e3)) continue;
        fs.push({ chave: d.chave, produto_id: l.produtoId || '', sku: l.codigo || '', nome: l.nome || '', pedido: r.numero || r.pedido_id,
          endereco: end ? end.completo : '', pegou: sep, faltou, por: u.nome, em: agora, contar });
        await qq('update separacoes set faltas=$2::text::jsonb where pedido_id=$1', [r.pedido_id, JSON.stringify(fs)]);
        registrou++;
      }
      return lote ? montarLote(ids, qq) : montarPedido(ids[0], qq);
    });
    if (registrou) await porNaContagemDoDia(contar);
    return { ...out, faltaRegistrada: registrou, contar };
  }
  async function concluirSeparacao(u, d) {
    return tx(async qq => {
      await travar(qq, 601);
      const p = await montarPedido(d.pedidoId, qq);
      if (p.status === 'SEPARADO') return p;
      const falta = p.linhas.filter(l => l.separado < l.qtd);
      if (falta.length) erro(`Ainda falta separar ${plural(falta.length, 'item', 'itens')}: ${falta.map(l => l.codigo).join(', ')}.`);
      await qq("update separacoes set status='SEPARADO', separado_em=now(), usuario=$2 where pedido_id=$1", [p.id, u.nome]);
      return montarPedido(p.id, qq);
    });
  }
  // Reabrir: os itens voltam a "não separados" e o que a separação descontou das prateleiras volta para elas
  // (separar de novo desconta outra vez; sem devolver, a prateleira ficava com menos e podia perder o produto).
  // Vale tanto se os produtos voltaram para a prateleira quanto se ficaram na bancada: na 2ª separação a pessoa
  // bipa de novo e o desconto acontece uma vez só.
  async function reabrirSeparacao(u, d) {
    const id = String(d.pedidoId || '');
    const avisos = await tx(async qq => {
      await travar(qq, 601);
      const r = (await qq('select * from separacoes where pedido_id=$1', [id]))[0]; if (!r) erro('Esse pedido não está na lista de separação.');
      const num = String(r.numero || r.pedido_id), tag = 'pedido ' + num, marca = 'reabriu o ' + tag, av = [];
      // quanto deste pedido saiu de cada produto (na unidade da prateleira: caixa pega no endereço do filme = filmes)
      const resta = {}, li = objeto(r.lidos);
      for (const l of lista(r.itens)) { const pid = String(l.endProduto || l.produtoId || ''); if (pid) resta[pid] = (resta[pid] || 0) + Number(li[chaveLinha(l)] || 0) * (l.endProduto ? (l.porCaixa || 1) : 1); }
      const desde = Number((await qq("select coalesce(max(id), 0) as id from endereco_historico where acao='DEVOLVEU' and obs=$1", [marca]))[0].id);
      const hs = (await qq(`select * from endereco_historico where acao='SEPAROU' and id > $1 and data >= $2::timestamptz - interval '1 day'
                              and (obs = $3 or obs = $4 or obs like 'lote: pedidos %') order by id`, [desde, r.criado_em, tag, 'lote: ' + tag]))
        .filter(h => h.obs === tag || h.obs === 'lote: ' + tag || h.obs.replace(/^lote: pedidos /, '').split(', ').includes(num));
      let devolvidos = 0;
      // pedido já conferido: os produtos foram embora com ele; a prateleira não ganha nada de volta
      if (r.conferido_em) { if (hs.length) av.push('Pedido já conferido: as quantidades das prateleiras não foram devolvidas.'); hs.length = 0; }
      // junta por produto + prateleira: uma correção para menos na mesma linha (registro negativo) desconta do que volta
      const grupos = new Map();
      for (const h of hs) {
        const pid = String(h.produto_id), k = pid + '|' + h.endereco;
        let saiu = Number(h.qtd_antes) - Number(h.qtd_depois);
        if (h.obs.startsWith('lote: pedidos ') && saiu > 0) { // lote de vários pedidos: o que os outros pedidos do lote já devolveram não volta de novo
          const marcas = h.obs.replace(/^lote: pedidos /, '').split(', ').filter(n => n !== num).map(n => 'reabriu o pedido ' + n);
          const ja = Number((await qq("select coalesce(sum(qtd_depois - qtd_antes), 0) as n from endereco_historico where acao='DEVOLVEU' and produto_id=$1 and endereco=$2 and id > $3 and obs = any($4::text[])", [pid, h.endereco, h.id, marcas]))[0].n);
          saiu = Math.max(0, saiu - ja);
        }
        const g = grupos.get(k) || { pid, endereco: h.endereco, codigo: h.codigo, nome: h.nome, net: 0, primeiro: Number(h.id) };
        g.net += saiu; grupos.set(k, g);
      }
      for (const g of grupos.values()) {
        const volta = Math.min(g.net, Math.max(0, resta[g.pid] || 0)); // nunca mais do que este pedido levou
        if (!(volta > 0)) continue;
        resta[g.pid] -= volta;
        const pl = { id: g.pid, codigo: g.codigo, nome: g.nome };
        // alguém acertou a quantidade desse endereço depois (contagem, Prateleiras, guardou de novo): o número de agora já vale, não soma
        if ((await qq("select 1 from endereco_historico where acao in ('QUANTIDADE','GUARDOU') and produto_id=$1 and endereco=$2 and id > $3 limit 1", [g.pid, g.endereco, g.primeiro])).length) continue;
        const v = (await qq('select quantidade from produto_enderecos where produto_id=$1 and endereco=$2', [g.pid, g.endereco]))[0];
        if (v) {
          if (v.quantidade === null) continue; // a quantidade do endereço foi apagada depois: não inventa número
          await qq('update produto_enderecos set quantidade=quantidade + $3 where produto_id=$1 and endereco=$2', [g.pid, g.endereco, volta]);
          await logEnd(qq, u, 'DEVOLVEU', g.endereco, pl, { antes: Number(v.quantidade), depois: Number(v.quantidade) + volta, obs: marca });
        } else { // saiu do endereço: só volta se foi a própria separação que esvaziou (tirado à mão ou por saldo zerado: fica onde está)
          const t = (await qq("select obs from endereco_historico where acao='TIROU' and produto_id=$1 and endereco=$2 and id > $3 order by id limit 1", [g.pid, g.endereco, g.primeiro]))[0];
          if (!t || !t.obs.startsWith('acabou na separação')) { av.push(`${g.codigo}: saiu de ${g.endereco} depois da separação; as ${volta} unidades não voltaram para lá (guarde onde ele está agora).`); continue; }
          if (!(await qq('select 1 from enderecos where codigo=$1', [g.endereco])).length) { av.push(`${g.codigo}: o endereço ${g.endereco} não existe mais; guarde o produto de novo.`); continue; }
          if (!(await qq('select 1 from produtos where id=$1', [g.pid])).length) continue;
          let pos = (t.obs.match(/posição ([A-H])$/) || [])[1] || '';
          if (pos && (await qq('select 1 from produto_enderecos where endereco=$1 and metade=$2', [g.endereco, pos])).length) pos = '';
          const principal = !(await qq('select 1 from produto_enderecos where produto_id=$1', [g.pid])).length;
          await qq('insert into produto_enderecos(produto_id, endereco, principal, usuario, quantidade, metade) values($1,$2,$3,$4,$5,$6)', [g.pid, g.endereco, principal, u.nome, volta, pos]);
          await logEnd(qq, u, 'DEVOLVEU', g.endereco, pl, { antes: 0, depois: volta, obs: marca });
          if (!pos && (await qq('select count(*)::int n from produto_enderecos where endereco=$1', [g.endereco]))[0].n > 1)
            av.push(`${g.codigo} voltou para ${g.endereco}, que tem outro produto: marque a posição dele em Endereços.`);
        }
        devolvidos++;
      }
      await qq(`update separacoes set status='SEPARANDO', separado_em=null, lidos='{}'::jsonb, sem_endereco='{}'::jsonb,
        faltas=(select coalesce(jsonb_agg(f || '{"fechada":true}'::jsonb), '[]'::jsonb) from jsonb_array_elements(faltas) f) where pedido_id=$1`, [id]); // falta antiga não deixa o pedido "esperando produto" de novo
      if (devolvidos) av.unshift(`${plural(devolvidos, 'quantidade voltou', 'quantidades voltaram')} para as prateleiras.`);
      return av;
    });
    const r = (await q('select * from separacoes where pedido_id=$1', [id]))[0]; if (r) await refazerLinhas(r);
    return { ...(await montarPedido(id)), avisos };
  }
  // Para a extensão do Checkout: o pedido aberto na conferência já foi separado?
  async function statusSeparacao(p) {
    const k = String(p.pedido || '').trim(), id = String(p.pedidoId || '').trim();
    if (!k && !id) return { ok: false, erro: 'Informe o pedido.' };
    const r = (await q('select pedido_id, numero, status, usuario, separado_em from separacoes where not saiu_sem_wms and (pedido_id = any($1::text[]) or numero = any($1::text[]) or (numero_loja <> \'\' and numero_loja = any($1::text[]))) order by (status = \'SEPARADO\') desc limit 1', [[k, id].filter(Boolean)]))[0];
    if (!r) return { ok: true, encontrado: false, separado: false };
    return { ok: true, encontrado: true, separado: r.status === 'SEPARADO', status: r.status, numero: r.numero, usuario: r.usuario, separadoEm: r.separado_em };
  }

  // ------------------------------------------------------------- brinde vindo da extensão do Checkout
  async function apiExterna(p) {
    try {
      if (p.action === 'cron') { if (!p.token || p.token !== (await tokenCron())) return { ok: false, erro: 'Token inválido.' }; return await cron(); }
      // A extensão do Checkout foi aposentada (decisão 0019): a porta fica fechada, a menos que um admin ligue EXTENSAO_LIGADA=1 em config
      // (para um PC que ainda use a extensão). Fechada, ninguém baixa brinde nem vê pedido só com o token (29/12/2026).
      if ((await cfgGet('EXTENSAO_LIGADA')) !== '1') return { ok: false, erro: 'A extensão do Checkout foi aposentada: a conferência é pelo celular.' };
      if (!p.token || p.token !== (await tokenExtensao())) return { ok: false, erro: 'Token inválido.' };
      if (p.action === 'ping') return { ok: true, app: 'wms' };
      if (p.action === 'brinde') return await baixarBrinde(p);
      if (p.action === 'separacao') return await statusSeparacao(p);
      return { ok: false, erro: 'Ação desconhecida.' };
    } catch (e) { return { ok: false, erro: String(e.message || e) }; }
  }
  const mapaBrindes = async () => (await q('select texto, codigo, quantidade from brindes')).map(b => ({ chave: norm(b.texto), codigo: String(b.codigo).trim(), q: Number(b.quantidade) || 1 }));
  // mapa (opcional): o cadastro da aba Brindes já lido, para quem interpreta muitos textos de uma vez
  async function interpretarBrinde(texto, mapa) {
    mapa = mapa || await mapaBrindes();
    const partes = String(texto || '').split(/\s*(?:,|;|\+|\/|\n|\be\b)\s*/i).map(s => s.trim()).filter(Boolean);
    const itens = [], semMapa = [];
    for (const parte of partes) {
      // "2x Plaquinha", "2 Plaquinha", "Plaquinha x2", "Plaquinha 2un"
      let qn = 1, nome = parte, m;
      if ((m = parte.match(/^(\d+)\s*(?:x|un\.?|unid\.?)?\s+(.+)$/i))) { qn = Number(m[1]); nome = m[2]; }
      else if ((m = parte.match(/^(.+?)\s+(?:x\s*(\d+)|(\d+)\s*(?:un\.?|unid\.?))$/i))) { nome = m[1]; qn = Number(m[2] || m[3]); }
      const k = norm(nome);
      // 1º o texto exato; senão o cadastro mais longo que aparece no texto ("limpa tela 500" ganha de "limpa tela"); texto com menos de 4 letras só exato
      const hit = mapa.find(b => b.chave === k) || (k.length >= 4 ? mapa.filter(b => b.chave.length >= 4 && k.includes(b.chave)).sort((a, b) => b.chave.length - a.chave.length)[0] : null);
      if (hit && qn * hit.q > 20) semMapa.push(parte + ' (quantidade alta: confira e lance pela Saída rápida)');
      else if (hit) itens.push({ codigo: hit.codigo, quantidade: qn * hit.q, texto: parte }); else semMapa.push(parte);
    }
    return { itens, semMapa };
  }
  async function baixarBrinde(p) {
    const chave = 'BRINDE|' + String(p.pedido || '') + '|' + norm(p.cliente) + '|' + norm(p.texto);
    // 1) com a trava: vê o que falta e reserva cada item (LANCANDO) antes de ir ao Bling. Antes tudo ia ao Bling dentro da transação:
    //    se a função caísse no meio, o registro do que já tinha baixado sumia e "Tentar de novo" baixava de novo (29/12/2026).
    const reservar = esperar => tx(async qq => {
      await travar(qq, 301); // um brinde por vez: o mesmo clique duas vezes não baixa em dobro
      const ja = await qq("select 1 from movimentos where chave=$1 and status='OK' limit 1", [chave]); // brinde baixado antes (chave do pedido todo)
      if (ja.length) return { repetido: true, semMapa: [] };
      const it = await interpretarBrinde(p.texto);
      if (it.semMapa.length) await anotarBrindeSemProduto(qq, it.semMapa, p.pedido);
      // último registro de cada item (cada item tem a sua chave): OK = feito; LANCANDO ou erro incerto = pode ter baixado, não repete sozinho
      const regs = new Map((await qq("select distinct on (chave) chave, status, erro, coalesce(lancando_em > now() - interval '2 minutes', false) as recente from movimentos where chave like $1 order by chave, id desc", [chave + '|%'])).map(r => [r.chave, r]));
      const chaveDe = i => chave + '|' + sku(i.codigo) + '|' + norm(i.texto);
      // outro clique do mesmo brinde está lançando agora: espera ele terminar (em vez de dizer que pode ter baixado)
      if (esperar && it.itens.some(i => { const r = regs.get(chaveDe(i)); return r && r.status === 'LANCANDO' && r.recente; })) return { aguardar: true };
      if (it.itens.length && it.itens.every(i => (regs.get(chaveDe(i)) || {}).status === 'OK')) return { repetido: true, semMapa: it.semMapa };
      const fazer = [], duvida = [], erros = [];
      for (const i of it.itens) {
        const ck = chaveDe(i), r = regs.get(ck);
        if (r && r.status === 'OK') continue;
        if (r && (r.status === 'LANCANDO' || (r.status === 'ERRO' && ERRO_INCERTO.test(r.erro || '')))) { duvida.push(i.quantidade + '× ' + i.codigo); continue; }
        const prod = (await produtos('where upper(replace(codigo,\' \',\'\')) = $1 limit 1', [sku(i.codigo)]))[0];
        const vu = prod ? await valorDe(prod) : 0;
        const m = { usuario: p.usuario || 'Checkout (extensão)', tipo: 'BRINDE', motivo: 'Brinde de pedido', codigo: i.codigo, nome: prod ? prod.nome : i.texto,
          quantidade: i.quantidade, valorUnit: vu, valorTotal: r2(vu * i.quantidade), pedido: p.pedido || '', obs: p.cliente || '', chave: ck };
        if (!prod) { const msg = 'SKU ' + i.codigo + ' não existe nos produtos sincronizados.'; await inserirMov({ ...m, status: 'ERRO', erro: msg }, qq); erros.push(msg); continue; }
        const id = (await qq(`insert into movimentos(usuario,tipo,motivo,codigo,nome,quantidade,valor_unit,valor_total,pedido,obs,chave,status,produto_id,lancando_em)
                              values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'LANCANDO',$12,now()) returning id`,
          [m.usuario, m.tipo, m.motivo, m.codigo, m.nome, m.quantidade, m.valorUnit, m.valorTotal, m.pedido, m.obs, m.chave, prod.id]))[0].id;
        fazer.push({ id, i, prod });
      }
      return { fazer, duvida, erros, semMapa: it.semMapa };
    });
    let plano = await reservar(true);
    for (let k = 0; plano.aguardar && k < 20; k++) { await new Promise(r => setTimeout(r, 500)); plano = await reservar(k < 19); }
    if (plano.repetido) return { ok: true, repetido: true, baixados: [], semMapa: plano.semMapa };
    // 2) cada item vai ao Bling fora da transação e é gravado logo depois
    const feitos = [], erros = plano.erros;
    for (const { id, i, prod } of plano.fazer) {
      try {
        const ids = await lancar(prod, i.quantidade, 'S', 'WMS · Brinde do pedido ' + (p.pedido || '') + ' · ' + (p.cliente || ''));
        await q("update movimentos set status='OK', bling_ids=$2 where id=$1", [id, ids]); feitos.push(i.quantidade + '× ' + i.codigo);
      } catch (e) { const msg = String(e.message || e); await q("update movimentos set status='ERRO', erro=$2 where id=$1", [id, msg]); erros.push(msg); }
    }
    if (plano.duvida.length) erros.push(plano.duvida.join(', ') + ': pode já ter baixado no Bling (a conexão caiu numa tentativa anterior). Confira o saldo no Bling; se baixou, marque como resolvido por fora');
    return { ok: !erros.length, baixados: feitos, semMapa: plano.semMapa, erro: erros.join(' | ') };
  }
  // nome do produto de cada SKU (para a tela mostrar ao lado; '' = o SKU não existe nos produtos sincronizados)
  const listarBrindes = async () => {
    const l = await q('select texto, codigo, quantidade from brindes order by id');
    const ps = l.length ? await produtos('where upper(replace(codigo,\' \',\'\')) = any($1::text[])', [l.map(b => sku(b.codigo))]) : [];
    return l.map(b => { const p = ps.find(x => sku(x.codigo) === sku(b.codigo)); return { ...b, nome: p ? p.nome : '' }; });
  };
  async function salvarBrindes(lista) {
    const rows = (lista || []).filter(b => String(b.texto || '').trim() && String(b.codigo || '').trim())
      .map(b => [String(b.texto).trim(), String(b.codigo).trim(), Math.max(1, Number(b.quantidade) || 1)]);
    // SKU que não existe só aparecia dias depois, como pendência num pedido já conferido: recusa na hora de salvar
    const achados = new Set((rows.length ? await produtos('where upper(replace(codigo,\' \',\'\')) = any($1::text[])', [rows.map(r => sku(r[1]))]) : []).map(p => sku(p.codigo)));
    const faltam = [...new Set(rows.filter(r => !achados.has(sku(r[1]))).map(r => r[1]))];
    if (faltam.length) erro(`${faltam.length === 1 ? 'O SKU' : 'Os SKUs'} ${faltam.join(', ')} não ${faltam.length === 1 ? 'existe' : 'existem'} nos produtos do Bling. Escolha o produto na lista (ou sincronize os produtos, se ele é novo).`);
    await tx(async qq => {
      await qq('delete from brindes');
      for (const r of rows) await qq('insert into brindes(texto,codigo,quantidade) values($1,$2,$3)', r);
    });
    return listarBrindes();
  }
  // Texto de brinde que chegou sem produto ligado: guarda (um por texto; vezes = em quantos pedidos) para o admin ligar na aba Brindes
  async function anotarBrindeSemProduto(qq, partes, pedido) {
    for (const t of partes) {
      if (/quantidade alta/.test(t)) continue; // tem produto: só a quantidade é que não baixa sozinha
      const k = norm(t); if (!k) continue;
      await qq(`insert into brindes_sem_produto(chave, texto, ultimo_pedido) values($1,$2,$3)
                on conflict (chave) do update set texto=excluded.texto, ultimo_em=now(), ultimo_pedido=excluded.ultimo_pedido,
                  vezes = brindes_sem_produto.vezes + case when brindes_sem_produto.ultimo_pedido = excluded.ultimo_pedido then 0 else 1 end`, [k, t.slice(0, 200), String(pedido || '')]);
    }
  }
  // Os que continuam sem produto (o que já foi ligado na aba Brindes sai da lista), do mais frequente para o menos
  async function brindesSemProduto() {
    const rs = await q('select chave, texto, vezes, ultimo_pedido, ultimo_em from brindes_sem_produto order by vezes desc, ultimo_em desc limit 200');
    const out = [], ligados = [], mapa = await mapaBrindes(); // o cadastro é lido uma vez só (antes, uma vez por texto)
    for (const r of rs) {
      if ((await interpretarBrinde(r.texto, mapa)).semMapa.length) out.push({ texto: r.texto, vezes: r.vezes, ultimoPedido: r.ultimo_pedido, ultimoEm: r.ultimo_em });
      else ligados.push(r.chave);
    }
    if (ligados.length) await q('delete from brindes_sem_produto where chave = any($1::text[])', [ligados]);
    return out;
  }
  const esquecerBrindeSemProduto = async d => { await q('delete from brindes_sem_produto where chave=$1', [norm(d.texto)]); return brindesSemProduto(); };

  // ------------------------------------------------------------- contagem cíclica
  // filme (componente) de uma caixa de película ligada no WMS: entra na contagem mesmo desligado (é ele que tem o estoque)
  const FILMES_DE_CAIXA_LIGADA = `select k.componentes->0->>'id' from produtos k where k.visivel and k.formato='E' and k.tipo_estoque='V'
                                    and k.situacao not in ('I','E') and jsonb_array_length(k.componentes)=1`;
  // produto que o admin mandou recontar: a última contagem dele foi recusada e não houve outra depois.
  // Vai para o topo da lista do dia seguinte e fica lá até ser contado de novo (antes ia para o fim da fila).
  const PARA_RECONTAR = `select c.codigo from contagens c where c.status='REJEITADO'
                           and not exists (select 1 from contagens c2 where c2.codigo=c.codigo and c2.data > c.data)`;
  // produto que faltou na prateleira durante a separação (últimos 30 dias) e ainda não foi contado depois: também vai para o topo
  const FALTOU_NA_SEPARACAO = `select c.v from separacoes s cross join lateral jsonb_array_elements(s.faltas) f
                                 cross join lateral jsonb_array_elements_text(coalesce(f->'contar', '[]'::jsonb)) c(v)
                               where s.faltas <> '[]'::jsonb and (f->>'em')::timestamptz > now() - interval '30 days'
                                 and not exists (select 1 from contagens k where k.codigo = c.v and k.data > (f->>'em')::timestamptz)`;
  async function contagemDoDia() {
    const dia = hoje();
    let lista = await cfgGet('CONTAGEM_' + dia);
    if (!lista || lista === '[]') { // lista vazia (ex.: antes da 1ª sincronização) é refeita
      // quem está há mais tempo sem contar vai primeiro; empate: o de maior valor. Kits virtuais nunca (o estoque está nos componentes)
      const ord = await q(`select codigo from produtos
                           where (visivel or (codigo ~* '^FPR' and id in (${FILMES_DE_CAIXA_LIGADA})) or codigo in (${FALTOU_NA_SEPARACAO})) and codigo <> '' and situacao not in ('I','E') and formato <> 'V'
                             and not (formato='E' and tipo_estoque='V' and jsonb_array_length(componentes) > 0)
                           order by (codigo in (${PARA_RECONTAR}) or codigo in (${FALTOU_NA_SEPARACAO})) desc, ultima_contagem asc nulls first, valor desc, codigo
                           limit $1`, [(await cfg()).porDia]);
      lista = JSON.stringify(ord.map(x => x.codigo));
      await cfgSet('CONTAGEM_' + dia, lista);
      await q("delete from config where chave like 'CONTAGEM_2%' and chave <> $1", ['CONTAGEM_' + dia]);
    }
    // produto desligado no WMS depois que a lista do dia foi montada sai da lista (menos o que faltou na separação:
    // componente de kit desligado, como ESP-G, também é conferido quando falta na prateleira)
    const vis = new Set((await q(`select codigo from produtos where visivel or (codigo ~* '^FPR' and id in (${FILMES_DE_CAIXA_LIGADA})) or codigo in (${FALTOU_NA_SEPARACAO})`)).map(x => x.codigo));
    const feitasHoje = new Set((await q("select codigo from contagens where id like $1", [dia + '-%'])).map(x => x.codigo));
    const cods = JSON.parse(lista).filter(c => c && (vis.has(c) || feitasHoje.has(c))); // sem SKU não entra: a contagem identifica pelo SKU
    const feitas = await q("select codigo, status, diferenca from contagens where id like $1 order by data", [dia + '-%']);
    const out = [], recont = new Set((await q(PARA_RECONTAR)).map(x => x.codigo)), faltou = new Set((await q(FALTOU_NA_SEPARACAO)).map(x => x.v));
    // motivo de quem mandou recontar (aparece na linha da recontagem)
    const motRec = new Map((await q(`select distinct on (codigo) codigo, motivo_decisao from contagens where status='REJEITADO' and motivo_decisao <> '' and codigo in (${PARA_RECONTAR}) order by codigo, data desc`)).map(x => [x.codigo, x.motivo_decisao]));
    for (const cod of cods) {
      const prod = (await produtos('where codigo=$1 limit 1', [cod]))[0] || { codigo: cod, nome: '(removido)' };
      const c = faltou.has(cod) ? null : feitas.filter(x => x.codigo === cod).pop(); // faltou na separação depois da contagem de hoje: conta de novo
      const pk = prod.id ? await packDe(prod) : null;
      out.push({ codigo: cod, nome: pk ? pk.nome : prod.nome, id: prod.id, pack: pk,
        // a diferença só vai depois que o admin decidiu (ou foi acerto de saldo): em aprovação a contagem continua cega
        feito: !!c, status: c ? c.status : '', diferenca: c && ['APROVADO', 'ACERTO', 'OK'].includes(c.status) ? Number(c.diferenca) : null,
        recontar: !c && recont.has(cod), motivoRecontar: recont.has(cod) ? motRec.get(cod) || '' : '', faltou: faltou.has(cod) });
    }
    // Fase 2: mostra onde está cada item e põe a lista na ordem do caminho (pelo endereço principal).
    // Quem ainda não tem endereço fica no fim, na ordem de prioridade.
    const ends = await enderecosDe(out.filter(x => x.id).map(x => x.id));
    out.forEach((x, i) => { const l = ends[x.id] || []; x.enderecos = l.map(e => ({ codigo: e.codigo, completo: e.completo, principal: e.principal, metade: e.metade, dividido: e.dividido })); /* sem a quantidade: a contagem é cega */ x._k = l[0] ? [0, l[0].rua, l[0].prof, l[0].lado, l[0].nivel, i] : [1, 0, 0, '', 0, i]; });
    out.sort((a, b) => { for (let j = 0; j < 6; j++) { if (a._k[j] < b._k[j]) return -1; if (a._k[j] > b._k[j]) return 1; } return 0; });
    out.forEach(x => delete x._k);
    return out;
  }
  async function saldoAgora(codigo) {
    const p = (await produtos('where codigo=$1 limit 1', [codigo]))[0]; if (!p) erro('Produto não encontrado.');
    const d = ((await bling('get', '/estoques/saldos?idsProdutos[]=' + p.id)).data || [])[0] || {};
    const dep = await deposito();
    const noDep = (d.depositos || []).find(x => Number(x.id) === dep);
    return { fisico: noDep ? Number(noDep.saldoFisico) : Number(d.saldoFisicoTotal || 0) };
  }
  async function registrarContagem(u, d, origemFixa) {
    const contado = Math.round(Number(d.contado));
    if (!(contado >= 0)) erro('Informe a quantidade contada.');
    const p = (await produtos('where codigo=$1 limit 1', [d.codigo]))[0]; if (!p) erro('Produto não encontrado.');
    if (virtual(p)) erro('Esta caixa não tem estoque próprio: conte os filmes (ou as peças), não a caixa.');
    // produto em vários endereços: o que foi contado em cada um (a soma tem que bater com o total)
    const porEnd = (Array.isArray(d.porEndereco) ? d.porEndereco : []).slice(0, 50).map(x => ({ e: lerEndereco(x && x.endereco), qtd: Math.round(Number(x && x.quantidade)) }));
    if (porEnd.length) {
      if (porEnd.some(x => !x.e || !(x.qtd >= 0))) erro('Quantidade por endereço inválida.');
      if (porEnd.reduce((s, x) => s + x.qtd, 0) !== contado) erro('A soma dos endereços não bate com o total contado.');
    }
    const obsC = String(d.obs || '').trim().slice(0, 300);
    // Tudo na trava 401 (a mesma do decidir): ler o saldo, substituir a pendente e gravar a nova. Assim uma aprovação da contagem
    // anterior não acontece no meio (o ajuste já lançado não volta como diferença na contagem nova, nem é lançado duas vezes).
    // ajuste de uma aprovação indo ao Bling agora (29/12/2026: a aprovação lança fora da trava): espera ele terminar antes de ler o saldo,
    // senão a contagem nova veria o saldo de antes e acusaria a mesma diferença de novo
    const emAndamento = qq => qq("select 1 from movimentos where tipo='AJUSTE' and codigo=$1 and status='LANCANDO' and lancando_em > now() - interval '2 minutes' limit 1", [p.codigo]);
    for (let k = 0; k < 20 && (await emAndamento(q)).length; k++) await new Promise(r => setTimeout(r, 500));
    const g = await tx(async qq => {
      await travar(qq, 401);
      if ((await emAndamento(qq)).length) erro('Uma aprovação deste produto está indo para o Bling agora. Espere uns segundos e confirme de novo.');
      const saldo = (await saldoAgora(p.codigo)).fisico; // saldo lido na hora da contagem
      const dif = contado - saldo, valor = r2(dif * p.valor);
      // de onde veio (aparece no cartão de Aprovações): lido antes de gravar, porque a contagem nova tira o produto da recontagem
      const pend = (await qq("select contado, origem, usuario from contagens where codigo=$1 and status='PENDENTE' order by data desc limit 1", [p.codigo]))[0];
      const recont = !!(await qq(`select 1 from (${PARA_RECONTAR}) r where r.codigo=$1 limit 1`, [p.codigo])).length;
      const minha = !!pend && pend.usuario === u.nome; // "contar de novo" da própria contagem (a de outra pessoa é só substituída)
      const origem = origemFixa || (minha && pend.origem) || (recont ? 'RECONTAGEM'
        : (await qq(`select 1 from (${FALTOU_NA_SEPARACAO}) f where f.v=$1 limit 1`, [p.codigo])).length ? 'FALTOU' : 'DIA');
      // Toda diferença, pequena ou grande, vai para Aprovações: nada é ajustado no Bling sem um admin confirmar.
      // Quem não é admin e conta de novo um produto com contagem esperando o admin (ou que o admin mandou recontar) também vai
      // para Aprovações quando bate: essa pessoa já pode ter visto o saldo do Bling e digitado ele. Assim nenhuma contagem em
      // aprovação (com a falta ou sobra dela) some sem um admin olhar. Aprovar uma que bate não lança nada.
      const status = dif !== 0 || (!u.admin && (pend || recont)) ? 'PENDENTE' : 'OK';
      // uma contagem nova do mesmo produto substitui a que ainda esperava aprovação (aprovar as duas lançaria a diferença duas vezes)
      await qq("update contagens set status='SUBSTITUIDO', decidido_por=$2, decidido_em=now(), obs=trim(both ' · ' from obs || ' · ' || $3) where codigo=$1 and status='PENDENTE'",
        [p.codigo, u.nome, minha ? 'substituída por uma contagem nova' : 'substituída pela contagem de ' + u.nome]);
      await qq(`insert into contagens(id,usuario,codigo,nome,saldo_bling,contado,diferenca,valor_dif,status,decidido_por,decidido_em,obs,origem,anterior,anterior_por)
               values($1,$2,$3,$4,$5,$6,$7,$8,$9,'',null,$10,$11,$12,$13)`,
        [hoje() + '-' + uuid().replace(/-/g, ''), u.nome, p.codigo, p.nome, saldo, contado, dif, valor, status, obsC, origem, pend ? Number(pend.contado) : null, pend ? pend.usuario : '']);
      return { saldo, dif, valor, status, recont, minha };
    });
    await q('update produtos set ultima_contagem=now() where id=$1', [p.id]);
    // quantidade auxiliar de cada endereço: vira o que foi contado lá (0 não tira o produto da prateleira: isso é em Endereços)
    for (const x of porEnd) { // contou 0 num endereço: a quantidade de lá vira 0 (a separação deixa de mandar pegar lá)
      const antes = (await q('select quantidade from produto_enderecos where produto_id=$1 and endereco=$2', [p.id, x.e.codigo]))[0];
      if (!antes || (antes.quantidade !== null && Number(antes.quantidade) === x.qtd)) continue;
      await q('update produto_enderecos set quantidade=$3 where produto_id=$1 and endereco=$2', [p.id, x.e.codigo, x.qtd]);
      await logEnd(q, u, 'QUANTIDADE', x.e.codigo, p, { antes: antes.quantidade, depois: x.qtd, obs: 'contagem' });
    }
    // Recontagem e "contar de novo" da própria contagem continuam cegas para quem não tem a permissão "saldo": sem o saldo do Bling
    // nem a diferença na resposta, até um admin decidir. O admin (e quem vê o saldo) recebe o resultado completo.
    if ((g.recont || g.minha) && !pode(u, 'saldo')) return { status: g.status, contado, cega: true };
    return { status: g.status, saldoBling: g.saldo, contado, diferenca: g.dif, valorDif: g.valor, confirmar: g.status === 'PENDENTE' && !g.dif };
  }
  // origem da contagem: contagens antigas (sem a coluna) que vieram da aba Produtos têm isso só na observação
  const ORIGEM_SQL = `case when origem <> '' then origem when obs like 'Correção pela aba Produtos%' then 'PRODUTOS' else '' end`;
  const OBS_SEM_ORIGEM = `trim(both ' · ' from regexp_replace(obs, '^Correção pela aba Produtos', ''))`;
  // Aprovações: o cartão da contagem mostra a observação de quem contou, de onde veio (contagem do dia, recontagem, faltou na
  // separação, aba Produtos), a contagem que foi refeita, a última contagem do produto e (com a permissão "saldo") a diferença em R$.
  const pendentes = async u => [
    ...(await q(`select 'CONTAGEM' as tipo, id, data, usuario, codigo, nome, saldo_bling as "saldoBling", contado, diferenca, valor_dif as "valorDif",
                        ${OBS_SEM_ORIGEM} as obs, ${ORIGEM_SQL} as origem, anterior, anterior_por as "anteriorPor",
                        (select json_build_object('data', c2.data, 'contado', c2.contado, 'status', c2.status, 'usuario', c2.usuario)
                           from contagens c2 where c2.codigo = c.codigo and c2.data < c.data and c2.status <> 'SUBSTITUIDO' order by c2.data desc limit 1) as ultima
                 from contagens c where status='PENDENTE' order by data`))
      .map(c => { const x = { ...c, anterior: c.anterior === null ? null : Number(c.anterior) }; if (!u || !pode(u, 'saldo')) delete x.valorDif;
        // o cartão da própria pessoa (que não é admin) vai sem o saldo do Bling e sem a diferença: ela não pode aprovar e, com o
        // número do Bling, bastaria "contar de novo" digitando ele
        if (u && (proprio(u, x.usuario) || proprio(u, x.anteriorPor))) { delete x.saldoBling; delete x.diferenca; delete x.valorDif; x.cega = true; }
        return x; }),
    ...marcarRepetidas(await q(`select tipo, 'M' || id as id, data, usuario, codigo, nome, quantidade, motivo, obs from movimentos
                 where status='PENDENTE' and tipo in ('SAIDA','ENTRADA') order by id`))];
  // Quem não é admin não aprova nem recusa o que ele mesmo lançou ou contou: outra pessoa precisa olhar (a saída do operador
  // sempre passa por outra pessoa, decisão 0017). O admin continua podendo.
  const PROPRIO = 'Outra pessoa precisa aprovar o que você lançou ou contou. Se estiver errado, cancele (ou conte de novo).';
  const proprio = (u, quem) => !u.admin && String(quem || '') === u.nome;
  // Duas saídas (ou entradas) pendentes do mesmo produto, da mesma pessoa, no mesmo dia: provável lançamento repetido
  // (a pessoa errou e lançou de novo). Aprovações mostra o aviso "parece repetida" para não baixar em dobro.
  function marcarRepetidas(l) {
    const dia = x => new Date(x).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const k = m => [m.tipo, m.codigo, m.usuario, dia(m.data)].join('|'), n = {};
    for (const m of l) n[k(m)] = (n[k(m)] || 0) + 1;
    return l.map(m => n[k(m)] > 1 ? { ...m, repetida: true } : m);
  }
  // Quem lançou (ou um admin) cancela uma saída/entrada que ainda espera aprovação: vira CANCELADO, com quem e quando,
  // e sai de Aprovações. Já aprovada (LANCANDO/OK) ou recusada não dá mais.
  async function cancelarMov(u, d) {
    const id = idMov(d);
    const r = await q(`update movimentos set status='CANCELADO', resolvido_por=$2, resolvido_em=now()
                       where id=$1 and status='PENDENTE' and tipo in ('SAIDA','ENTRADA') and ($3::boolean or usuario=$2) returning id`, [id, u.nome, !!u.admin]);
    if (r.length) return { ok: true, id };
    const m = (await q('select usuario, status from movimentos where id=$1', [id]))[0];
    if (!m) erro('Lançamento não encontrado.');
    if (m.status === 'PENDENTE') erro('Só quem lançou ou um administrador pode cancelar.');
    if (m.status === 'CANCELADO') erro('Esse lançamento já foi cancelado.');
    if (m.status === 'RECUSADO') erro('Esse lançamento já foi recusado: nada foi lançado no Bling.');
    erro('Não dá para cancelar: esse lançamento já foi aprovado e foi para o Bling.');
  }
  async function decidirMov(u, d) {
    const id = Number(String(d.id).slice(1));
    const m0 = (await q('select usuario from movimentos where id=$1', [id]))[0];
    if (m0 && proprio(u, m0.usuario)) erro(PROPRIO);
    if (!d.aprovar) { // o motivo fica no lançamento: quem lançou vê no histórico dele (tocar em "recusado")
      const r = await q("update movimentos set status='RECUSADO', erro=$2 where id=$1 and status='PENDENTE' returning id", [id, 'recusado por ' + u.nome + (motivoDe(d) ? ' · ' + motivoDe(d) : '')]);
      if (!r.length) erro('Esse lançamento já foi decidido.');
      return pendentes(u);
    }
    // reserva: só um aparelho consegue passar de PENDENTE para LANCANDO
    const m = (await q("update movimentos set status='LANCANDO', lancando_em=now() where id=$1 and status='PENDENTE' returning *", [id]))[0];
    if (!m) erro('Esse lançamento já foi decidido.');
    await lancarMov(u, m, 'aprovado por ');
    return pendentes(u);
  }
  // Lança no Bling um movimento já reservado (status LANCANDO): vira OK ou ERRO (com o motivo explicado).
  async function lancarMov(u, m, quem) {
    const p = (m.produto_id && (await produtos('where id=$1', [m.produto_id]))[0]) || (await produtos('where codigo=$1 limit 1', [m.codigo]))[0];
    if (!p) { const msg = 'Produto não existe mais no Bling. Sincronize os produtos.'; await q("update movimentos set status='ERRO', erro=$2 where id=$1", [m.id, msg]); erro(msg); }
    // ajuste da contagem interrompido (29/12/2026): a quantidade tem sinal (falta = saída)
    const qtdL = Math.abs(Number(m.quantidade)), op = m.tipo === 'AJUSTE' ? (Number(m.quantidade) < 0 ? 'S' : 'E') : m.tipo === 'SAIDA' ? 'S' : 'E';
    const obs = 'WMS · ' + (op === 'E' && m.tipo !== 'AJUSTE' ? 'Entrada · ' : '') + m.motivo + ' · ' + m.usuario + ' · ' + quem + u.nome + (m.obs ? ' · ' + m.obs : '');
    try { const ids = await lancar(p, qtdL, op, obs); await q("update movimentos set status='OK', bling_ids=$2, erro='' where id=$1", [m.id, ids]); }
    catch (e) { const msg = op === 'S' ? await explicarSaldo(p, qtdL, String(e.message || e)) : String(e.message || e);
      await q("update movimentos set status='ERRO', erro=$2 where id=$1", [m.id, msg]);
      const e2 = comIncerto(erroSemSaldo(u, msg)); if (ERRO_INCERTO.test(msg)) e2.incerto = true; throw e2; }
  }
  // ---- Erros para resolver (Aprovações): saída ou entrada que o Bling recusou nos últimos 30 dias.
  // Fica de fora o que veio do Recebimento (tem o próprio "tentar de novo" na nota) e o brinde do Checkout.
  // Interrompido (03/12/2026): aprovada (ou "tentar de novo") e parada em LANCANDO há mais de 5 min: a função caiu no meio e
  // ninguém sabe se o Bling lançou. Entra na lista como incerto; nunca é relançada sozinha.
  const PRESO_MIN = 5;
  const PRESO = `status='LANCANDO' and coalesce(lancando_em, data) < now() - interval '${PRESO_MIN} minutes'`;
  const DE_ERROS = n => `tipo in ('SAIDA','ENTRADA','AJUSTE') and chave = '' and not (tipo='ENTRADA' and motivo=$${n} and obs like 'NF %')
                    and ((status='ERRO' and data > now() - interval '30 days') or (${PRESO}))`;
  const errosMov = async u => semSaldoNaLista(u, (await q(`select tipo, 'M' || id as id, data, usuario, codigo, nome, quantidade, motivo, obs, erro, status, lancando_em
                                                        from movimentos where ${DE_ERROS(1)} order by id desc limit 100`, [MOTIVOS_ENTRADA[0]]))
                                                          // ajuste da contagem (quantidade com sinal) aparece como a saída ou entrada que ele é
                                                          .map(m => m.tipo === 'AJUSTE' ? { ...m, tipo: Number(m.quantidade) < 0 ? 'SAIDA' : 'ENTRADA', quantidade: Math.abs(Number(m.quantidade)), ajuste: true } : m).map(m => m.status === 'LANCANDO'
                                                          ? { ...m, preso: true, incerto: true, erro: 'Interrompido: a conexão caiu no meio do lançamento e o WMS não sabe se o Bling lançou.' }
                                                          : { ...m, incerto: ERRO_INCERTO.test(String(m.erro || '')) }));
  const idMov = d => { const id = Number(String((d && d.id) || '').replace(/^M/, '')); if (!(id > 0)) erro('Lançamento inválido.'); return id; };
  // Tentar de novo: mesma proteção da aprovação (só um aparelho passa de ERRO para LANCANDO)
  // Erro em que o Bling pode ter lançado mesmo assim (ou o kit ficou pela metade): repetir pode lançar em dobro
  const ERRO_INCERTO = /não consegui desfazer|^Bling 5\d\d|Bling sem resposta|error sending request|connection (closed|reset)|timed? ?out|tempo (esgotado|limite)|abort|network|fetch failed|conex(ão|ao) (caiu|recusada|encerrada)|ECONN/i;
  // erro de lançamento com a marca "incerto" (o Bling pode ter lançado): a tela guarda o código do envio e o servidor não repete
  const comIncerto = msg => { const e = new Error(msg); e.usuario = true; if (ERRO_INCERTO.test(msg)) e.incerto = true; return e; };
  async function tentarDeNovo(u, d) {
    const id = idMov(d);
    const m0 = (await q(`select * from movimentos where id=$1 and ${DE_ERROS(2)}`, [id, MOTIVOS_ENTRADA[0]]))[0];
    if (!m0) erro('Esse lançamento já foi resolvido.');
    // interrompido: só um administrador, depois de conferir no Bling que não entrou (a tela pede essa confirmação)
    if (m0.status === 'LANCANDO') {
      if (!u.admin) erro('Só um administrador pode lançar de novo um lançamento interrompido.');
      if (d.conferi !== true) erro('Lançamento interrompido: confira no Bling se ele entrou antes de lançar de novo. Se entrou, toque em "Resolvido por fora".');
    } else if (ERRO_INCERTO.test(String(m0.erro || ''))) erro('Não dá para tentar de novo: o Bling pode ter lançado uma parte (ou tudo) mesmo com o erro. Confira o saldo no Bling, acerte por lá se precisar e toque em "Resolvido por fora".');
    // já refeito depois do erro (ex.: a pessoa lançou de novo pela Saída rápida): repetir lançaria em dobro
    const depois = (await q(`select data, quantidade, usuario from movimentos where tipo=$1 and codigo=$2 and status='OK' and id > $3
                              and data > $4::timestamptz - interval '1 minute' order by id limit 1`, [m0.tipo, m0.codigo, m0.id, m0.data]))[0];
    if (depois) erro(`Já houve ${m0.tipo === 'SAIDA' ? 'uma saída' : 'uma entrada'} de ${Number(depois.quantidade).toLocaleString('pt-BR')} de ${m0.codigo} depois deste erro (${new Date(depois.data).toLocaleString('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}, ${depois.usuario}), provavelmente a mesma. Se for a mesma, toque em "Resolvido por fora"; se for outra, lance de novo pela tela de ${m0.tipo === 'SAIDA' ? 'Saída' : 'Entrada'}.`);
    const m = (await q(`update movimentos set status='LANCANDO', lancando_em=now() where id=$1 and ${DE_ERROS(2)} returning *`, [id, MOTIVOS_ENTRADA[0]]))[0];
    if (!m) erro('Esse lançamento já foi resolvido.');
    await lancarMov(u, m, 'tentado de novo por ');
    return errosMov(u);
  }
  // Resolvido por fora (alguém acertou no Bling à mão, ou não precisa mais): sai da lista, com quem e quando
  async function resolverErro(u, d) {
    const r = await q(`update movimentos set status='RESOLVIDO', resolvido_por=$3, resolvido_em=now() where id=$1 and ${DE_ERROS(2)} returning id`, [idMov(d), MOTIVOS_ENTRADA[0], u.nome]);
    if (!r.length) erro('Esse lançamento já foi resolvido.');
    return errosMov(u);
  }
  const motivoDe = d => String((d && d.obs) || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  async function decidir(u, d) {
    if (String(d.id).startsWith('M')) return decidirMov(u, d);
    // Aprovar com diferença (29/12/2026): a aprovação e o ajuste (LANCANDO) são gravados com a trava e só depois vão ao Bling, fora da
    // transação. Antes o Bling era chamado dentro dela: se ele lançasse e respondesse erro (ou a função caísse), tudo era desfeito, a
    // contagem voltava a "pendente" sem registro e uma 2ª aprovação lançava a diferença duas vezes.
    let aLancar = null;
    await tx(async qq => {
      await travar(qq, 401);
      const c = (await qq('select * from contagens where id=$1 for update', [d.id]))[0];
      if (!c || c.status !== 'PENDENTE') erro('Essa contagem já foi decidida.');
      // quem contou (ou fez a contagem que esta substituiu) não decide: outra pessoa precisa olhar
      if (proprio(u, c.usuario) || proprio(u, c.anterior_por)) erro(PROPRIO);
      if (d.aprovar) {
        const p = (await produtos('where codigo=$1 limit 1', [c.codigo]))[0];
        if (!p) erro('Produto não existe mais no Bling. Sincronize os produtos.');
        const depois = (await qq(`select 1 from movimentos where codigo=$1 and tipo in ('ACERTO','AJUSTE') and status in ('OK','LANCANDO') and data > $2
                                  union all select 1 from contagens where codigo=$1 and (status='APROVADO' or origem='ACERTO') and data > $2 limit 1`, [c.codigo, c.data]))[0];
        if (depois && Number(c.diferenca)) erro('O saldo deste produto já foi acertado depois desta contagem. Recuse e conte de novo, para não lançar a diferença duas vezes.');
        const ok = await qq("update contagens set status='APROVADO', decidido_por=$2, decidido_em=now() where id=$1 and status='PENDENTE' returning id", [d.id, u.nome]);
        if (!ok.length) erro('Essa contagem já foi decidida.');
        const dif = Number(c.diferenca);
        if (dif) { // o ajuste lança a diferença, nunca o saldo absoluto: vendas entre a contagem e a aprovação não são apagadas
          const obs = 'WMS · Contagem de ' + c.usuario + ' · aprovado por ' + u.nome;
          const mid = (await qq(`insert into movimentos(usuario,tipo,motivo,codigo,nome,quantidade,valor_unit,valor_total,obs,status,produto_id,lancando_em)
                                 values($1,'AJUSTE',$2,$3,$4,$5,$6,$7,$8,'LANCANDO',$9,now()) returning id`,
            [c.usuario || '', dif > 0 ? 'Contagem (sobra)' : 'Contagem (falta)', p.codigo, p.nome, dif, p.valor || 0, r2((p.valor || 0) * dif), obs, p.id]))[0].id;
          aLancar = { p, dif, obs, mid, cid: c.id };
        }
      } else {
        // o motivo de quem mandou recontar fica guardado: aparece no histórico de contagens e na recontagem do dia seguinte
        await qq("update contagens set status='REJEITADO', decidido_por=$2, decidido_em=now(), motivo_decisao=$3, obs = trim(both ' · ' from obs || ' · ' || $4) where id=$1",
          [d.id, u.nome, motivoDe(d), motivoDe(d) || 'recontar']);
      }
    });
    if (aLancar) {
      const { p, dif, obs, mid, cid } = aLancar;
      try { const ids = await lancar(p, Math.abs(dif), dif > 0 ? 'E' : 'S', obs); await q("update movimentos set status='OK', bling_ids=$2 where id=$1", [mid, ids]); }
      catch (e) {
        const msg = String(e.message || e);
        if (ERRO_INCERTO.test(msg)) { // pode ter lançado: a contagem fica aprovada e o ajuste aparece em Erros para resolver
          await q("update movimentos set status='ERRO', erro=$2 where id=$1", [mid, msg]);
          throw comIncerto(msg + ' A contagem ficou aprovada. Confira o saldo no Bling: se o ajuste não entrou, acerte o saldo; depois toque em "Resolvido por fora" em Aprovações › Erros para resolver.');
        }
        // o Bling recusou (certo que não lançou): a contagem volta a esperar aprovação, como antes
        await tx(async qq => {
          await travar(qq, 401);
          await qq("delete from movimentos where id=$1 and status='LANCANDO'", [mid]);
          await qq("update contagens set status='PENDENTE', decidido_por='', decidido_em=null where id=$1 and status='APROVADO'", [cid]);
        });
        erro(msg);
      }
    }
    return pendentes(u);
  }


  // ------------------------------------------------------------- relatório de perdas

  // ------------------------------------------------------------- entrada: a tela chama api(acao, dados, sessao)
  // Envio único: a tela manda um código por confirmação (_envio). Se a internet cair depois que o servidor recebeu e a pessoa
  // repetir, o servidor devolve o resultado da primeira vez em vez de lançar de novo no Bling.
  const UMA_VEZ = ['saida', 'entrada', 'registrarContagem', 'corrigirQuantidade', 'finalizarPedido', 'acertarSaldo', 'concluirRecebimento', 'decidir', 'tentarDeNovo'];
  async function umaVez(chave, acao, u, fn) {
    const k = chave.slice(0, 100);
    const novo = await q('insert into envios(chave, acao, usuario) values($1,$2,$3) on conflict (chave) do nothing returning chave', [k, acao, u.nome]);
    if (!novo.length) {
      const r = (await q('select resposta from envios where chave=$1', [k]))[0];
      if (r && r.resposta) { const v = typeof r.resposta === 'string' ? JSON.parse(r.resposta) : r.resposta;
        if (v.incerto) return { ok: false, erro: 'Esse lançamento já foi tentado e pode ter entrado no Bling: ' + v.erro, incerto: true };
        return { ok: true, r: v.v, repetido: true }; }
      return { ok: false, erro: 'Esse envio ainda está sendo processado. Aguarde uns segundos e confira antes de repetir.' };
    }
    try { const r = await fn(); await q('update envios set resposta=$2::text::jsonb where chave=$1', [k, JSON.stringify({ v: r === undefined ? null : r })]); return { ok: true, r }; }
    catch (e) {
      // pode ter lançado: guarda o erro no envio, para a mesma confirmação não lançar de novo (29/12/2026)
      if (e && e.incerto) { await q('update envios set resposta=$2::text::jsonb where chave=$1', [k, JSON.stringify({ erro: String(e.message || e), incerto: true })]); throw e; }
      await q('delete from envios where chave=$1', [k]); throw e; } // deu erro: nada foi feito, pode repetir
  }
  // ações de tela e a tela (permissão) que liberam cada uma; admin pode tudo
  const TELA_DE_ACAO = {
    recebimentos: ['receb'], novoRecebimento: ['receb'], abrirRecebimento: ['receb'], ligarItem: ['receb'], contarRecebimento: ['receb'], guardarRecebimento: ['receb'],
    vincularEndereco: ['end', 'receb', 'separar', 'contagem'], desvincularEndereco: ['end', 'separar', 'contagem'], metadeEndereco: ['end', 'separar'],
    quantidadeEndereco: ['end', 'separar', 'contagem'], historicoEndereco: ['end'], semEndereco: ['end'], etiquetas: ['end'],
    listarProdutos: ['produtos'], corrigirQuantidade: ['produtos'], historicoContagens: ['contagem', 'aprov'],
    abrirSeparacao: ['separar'], reservarSeparacao: ['separar'], separarLinha: ['separar'], concluirSeparacao: ['separar'], abrirLote: ['separar'], separarLote: ['separar'], faltouNaSeparacao: ['separar'],
    finalizarPedido: ['separar'], brindeDoPedido: ['separar'], pedidoMaquina: ['separar'], notaDoPedido: ['separar'], reimprimirEtiqueta: ['separar'],
    impressaoDoPedido: ['separar'], estadoBancadas: ['separar'], moverFila: ['separar'], tirarDaFila: ['separar'], refazerPendencia: ['separar'], resolverPendencia: ['separar'],
    // consultas com dados de pedidos e clientes (03/12/2026): a Bancada (PC que imprime) é de quem separa
    separacao: ['separar'], separados: ['separar'], atrasados: ['separar'], coletaHoje: ['separar'], filaImpressao: ['separar'], arquivoEtiqueta: ['separar'], marcarImpressa: ['separar'],
    falhaImpressao: ['separar'], reservarImpressao: ['separar'], contagemDoDia: ['contagem'], ritmoProduto: ['end', 'produtos', 'ritmo'],
  };
  async function api(acao, dados, sessao) {
    try {
      dados = dados || {};
      const publicas = { estado, primeiroAdmin, login };
      if (publicas[acao]) return { ok: true, r: await publicas[acao](dados, sessao) };
      const u = await usuarioDaSessao(sessao);
      if (!u) return { ok: false, erro: 'SESSAO' };
      const acoes = {
        eu: () => u,
        buscarProduto: d => buscarProduto(d.termo, !!d.caixas),
        catalogo: () => catalogo(),
        produtoResumo: async d => resumo(await produtoPorId(d.id)),
        saida: d => (exige(u, 'saida', 'dar saída'), saida(u, d)),
        entrada: d => (exige(u, 'estoque', 'lançar entrada'), entrada(u, d)),
        ultimosEstoque: async d => comCaixa(await ultimosEstoque(u, d)),
        minhasSaidas: async d => comCaixa(await minhasSaidas(u, d)),
        cancelarMov: d => cancelarMov(u, d),
        contagemDoDia: () => contagemDoDia(),
        historicoContagens: async d => comCaixa(await historicoContagens(u, d)),
        registrarContagem: d => (exige(u, 'contagem', 'contar'), registrarContagem(u, d)),
        enderecos: () => listarEnderecos(),
        conteudoEndereco: d => conteudoEndereco(d),
        vincularEndereco: d => vincularEndereco(u, d),
        desvincularEndereco: d => desvincularEndereco(u, d),
        historicoEndereco: d => historicoEndereco(d),
        semEndereco: () => semEndereco(),
        metadeEndereco: d => metadeEndereco(u, d),
        atrasados: async () => { const r = await atrasados(u.transp ? 2000 : 50); return { ...r, pedidos: soDoUsuario(u, r.pedidos).slice(0, 50) }; },
        recebimentos: () => listarRecebimentos(),
        registrarDispositivo: d => registrarDispositivo(u, d),
        coletaHoje: d => coletaHoje(u, d),
        sairDispositivo: d => sairDispositivo(u, d),
        novoRecebimento: d => novoRecebimento(u, d),
        abrirRecebimento: d => montarRecebimento(d.id),
        ligarItem: d => ligarItem(u, d),
        contarRecebimento: d => contarRecebimento(u, d),
        guardarRecebimento: d => guardarRecebimento(u, d),
        quantidadeEndereco: d => quantidadeEndereco(u, d),
        etiquetas: d => etiquetas(d),
        separados: async d => { const r = await separados(d); return Array.isArray(r) ? soDoUsuario(u, r) : { ...r, lista: soDoUsuario(u, r.lista) }; },
        medidas: () => medidas(),
        separacao: async d => { const r = await listaSeparacao(d); return { ...r, pedidos: soDoUsuario(u, r.pedidos), pendencias: soDoUsuario(u, r.pendencias || []), soTransp: u.transp || null }; },
        abrirSeparacao: d => abrirSeparacao(u, d),
        ritmoProduto: d => ritmoDoProduto(d.produtoId),
        listarProdutos: () => listarProdutos(u),
        corrigirQuantidade: d => corrigirQuantidade(u, d),
        nomeWms: d => { if (!u.admin) erro('Só o administrador muda o nome do produto.'); return nomeWms(u, d); },
        separarLinha: d => separarLinha(u, d),
        concluirSeparacao: d => concluirSeparacao(u, d),
        abrirLote: d => abrirLote(u, d),
        reservarSeparacao: d => reservarSeparacao(u, d),
        separarLote: d => separarLote(u, d),
        faltouNaSeparacao: d => faltouNaSeparacao(u, d),
        brindeDoPedido: d => brindeDoPedido(d),
        pedidoMaquina: d => maquinaPorNumero(d.numero, d.pedidoId),
        notaDoPedido: d => notaDoPedido(d),
        finalizarPedido: d => finalizarPedido(u, d),
        filaImpressao: d => filaImpressao(d),
        arquivoEtiqueta: d => arquivoEtiqueta(d),
        marcarImpressa: d => marcarImpressa(d),
        falhaImpressao: d => falhaImpressao(d),
        reservarImpressao: d => reservarImpressao(d),
        reimprimirEtiqueta: d => reimprimirEtiqueta(u, d),
        impressaoDoPedido: d => impressaoDoPedido(d),
        estadoBancadas: () => estadoBancadas(),
        moverFila: d => moverFila(d),
        tirarDaFila: d => tirarDaFila(u, d),
        refazerPendencia: async d => { const r = await refazerPendencia(u, d); return { ...r, pendencias: soDoUsuario(u, r.pendencias || []) }; },
        resolverPendencia: async d => { const r = await resolverPendencia(u, d); return { ...r, pendencias: soDoUsuario(u, r.pendencias || []) }; },
      };
      const PERM_DE_ACAO = { pendentes: 'aprov', decidir: 'aprov', errosMov: 'aprov', tentarDeNovo: 'aprov', resolverErro: 'aprov', vaiAcabar: 'ritmo', indicadores: 'indic', gerarEnderecos: 'criarEnd', posicoesEndereco: 'criarEnd', posicoesEmLote: 'criarEnd', excluirEndereco: 'enderecos',
        saldoProduto: 'saldo', acertarSaldo: 'direto', concluirRecebimento: 'direto', fecharSemLancar: 'direto', destravarRecebimento: 'direto', liberarSemSaldo: 'enderecos' };
      const admin = {
        pendentes: async () => comCaixa(await pendentes(u)),
        decidir: async d => comCaixa(await decidir(u, d)),
        errosMov: async () => comCaixa(await errosMov(u)),
        tentarDeNovo: async d => comCaixa(await tentarDeNovo(u, d)),
        resolverErro: async d => comCaixa(await resolverErro(u, d)),
        usuarios: () => listarUsuarios(),
        gruposTransp: () => gruposTransp(),
        salvarUsuario: d => salvarUsuario(d),
        removerUsuario: d => removerUsuario(u, d),
        destravarPin: d => destravarPin(d),
        brindes: () => listarBrindes(),
        brindesSemProduto: () => brindesSemProduto(),
        esquecerBrindeSemProduto: d => esquecerBrindeSemProduto(d),
        salvarMedida: d => salvarMedida(u, d),
        salvarBrindes: d => salvarBrindes(d.lista),
        config: () => configPublica(),
        produtosAdmin: () => produtosAdmin(),
        marcarProdutos: d => marcarProdutos(d),
        salvarConfig: d => salvarConfig(d),
        urlBling: d => urlAutorizacaoBling(d),
        urlMe: d => urlAutorizacaoMe(d),
        sincronizar: d => sincronizar(d),
        gerarEnderecos: d => gerarEnderecos(u, d),
        posicoesEndereco: d => posicoesEndereco(u, d),
        posicoesEmLote: d => posicoesEmLote(u, d),
        excluirEndereco: d => excluirEndereco(u, d),
        situacoesVenda: () => situacoesVenda(),
        salvarSituacoes: d => salvarSituacoes(d),
        reabrirSeparacao: d => reabrirSeparacao(u, d),
        liberarSemSaldo: d => liberarSemSaldo(u, d),
        saldoProduto: d => saldoProduto(d),
        acertarSaldo: d => acertarSaldo(u, d),
        indicadores: d => indicadores(d),
        vaiAcabar: d => vaiAcabar(d),
        concluirRecebimento: d => concluirRecebimento(u, d),
        fecharSemLancar: d => fecharSemLancar(u, d),
        destravarRecebimento: d => destravarRecebimento(u, d),
        testarNotificacao: () => testarNotificacao(u),
        saude: () => saudeIntegracoes(),
        saudeVisto: d => saudeVisto(d),
        excluirRecebimento: d => excluirRecebimento(d),
      };
      let fn = null;
      if (acoes[acao]) {
        const ts = TELA_DE_ACAO[acao]; // a tela que a pessoa precisa ter liberada (qualquer uma da lista)
        if (ts && !ts.some(k => pode(u, k))) return { ok: false, erro: 'Você não tem acesso a essa tela. Peça a um administrador.' };
        fn = acoes[acao];
      } else if (admin[acao]) {
        const k = PERM_DE_ACAO[acao]; // algumas funções de admin ficam liberadas para quem tem a permissão
        if (!u.admin && !(k && pode(u, k))) return { ok: false, erro: k ? 'Só administradores ou quem tem permissão podem fazer isso. Peça a um administrador.' : 'Só administradores.' };
        fn = admin[acao];
      } else return { ok: false, erro: 'Ação desconhecida: ' + acao };
      if (UMA_VEZ.includes(acao) && dados._envio) return await umaVez(String(dados._envio), acao, u, () => fn(dados));
      return { ok: true, r: await fn(dados) };
    } catch (e) {
      if (!e.usuario) console.error(acao, e);
      return { ok: false, erro: String((e && e.message) || e), ...(e && e.incerto ? { incerto: true } : {}) };
    }
  }

  return { api, apiExterna, blingCallback, meCallback, interpretarBrinde, lerEndereco };
}

// ------------------------------------------------------------- HTTP (mesmo para Deno e Node)
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS' };
export async function tratar(wms, req) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const json = o => new Response(JSON.stringify(o), { headers: { ...CORS, 'Content-Type': 'application/json; charset=utf-8' } });
  if (req.method === 'POST') {
    let b = {}; try { b = await req.json(); } catch (e) { return json({ ok: false, erro: 'Pedido inválido.' }); }
    return json(await wms.api(b.acao, b.dados, b.sessao));
  }
  const p = Object.fromEntries(url.searchParams);
  if (p.code && p.state && p.state.startsWith('me')) {
    const r = await wms.meCallback(p.code, p.state);
    if (r.volta) { const v = new URL(r.volta); v.searchParams.set('me', r.me); if (r.msg) v.searchParams.set('msg', r.msg.slice(0, 300)); return new Response(null, { status: 302, headers: { Location: v.toString() } }); }
    return json({ ok: r.me === 'ok', erro: r.msg || undefined });
  }
  if (p.code && p.state) {
    const r = await wms.blingCallback(p.code, p.state);
    if (r.volta) {
      const v = new URL(r.volta); v.searchParams.set('bling', r.bling); if (r.msg) v.searchParams.set('msg', r.msg.slice(0, 300));
      return new Response(null, { status: 302, headers: { Location: v.toString() } });
    }
    return json({ ok: r.bling === 'ok', erro: r.msg || undefined, mensagem: r.bling === 'ok' ? 'Bling conectado. Volte ao WMS e sincronize os produtos.' : undefined });
  }
  // botão "Baixar o app" de dentro do app: o app abre este endereço no Chrome do celular, que segue para o APK e baixa
  if (p.baixar === 'apk') return new Response(null, { status: 302, headers: { Location: 'https://wms-smartshield.vercel.app/WMS-Smart-Shield.apk' } });
  if (p.action) return json(await wms.apiExterna(p));
  return json({ ok: true, app: 'wms-smart-shield' });
}

// ===================================================================== Supabase Edge Function
// Conecta direto no Postgres do projeto (variável SUPABASE_DB_URL, criada pelo próprio Supabase).
import postgres from 'npm:postgres@3.4.5';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 5, prepare: false, idle_timeout: 20 });
const db = {
  q: (texto: string, params: unknown[] = []) => sql.unsafe(texto, params as never[]),
  tx: <T>(fn: (q: (t: string, p?: unknown[]) => Promise<any>) => Promise<T>) =>
    sql.begin(t => fn((texto: string, params: unknown[] = []) => t.unsafe(texto, params as never[]))) as Promise<T>,
};
const wms = criarWms({ db, fetch, urlFuncao: Deno.env.get('SUPABASE_URL') + '/functions/v1/wms' });
Deno.serve(req => tratar(wms, req));

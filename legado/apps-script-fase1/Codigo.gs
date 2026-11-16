/**
 * WMS Smart Shield — Fase 1
 * Servidor (Google Apps Script) + banco de dados (abas desta planilha).
 *
 * Módulos: login individual · saída rápida (uso interno, perda, brinde…) · baixa de brinde vinda do Checkout
 *          · contagem cíclica com aprovação · relatório de perdas · conexão com a API v3 do Bling.
 *
 * O Bling continua sendo o estoque oficial: o WMS só lê produtos/saldos e lança entradas e saídas.
 */

const BLING_API = 'https://api.bling.com.br/Api/v3';
const BLING_OAUTH = 'https://www.bling.com.br/Api/v3/oauth';

const ABAS = {
  usuarios:   ['id', 'nome', 'pinHash', 'admin', 'ativo', 'criadoEm'],
  produtos:   ['id', 'codigo', 'nome', 'gtin', 'gtinEmbalagem', 'formato', 'tipoEstoque', 'componentes', 'valor', 'situacao', 'ultimaContagem', 'atualizadoEm'],
  movimentos: ['data', 'usuario', 'tipo', 'motivo', 'codigo', 'nome', 'quantidade', 'valorUnit', 'valorTotal', 'pedido', 'obs', 'chave', 'blingIds', 'status', 'erro'],
  contagens:  ['id', 'data', 'usuario', 'codigo', 'nome', 'saldoBling', 'contado', 'diferenca', 'valorDif', 'status', 'decididoPor', 'decididoEm', 'obs'],
  brindes:    ['texto', 'codigo', 'quantidade'],
};
const MOTIVOS = ['Uso interno', 'Perda / quebra', 'Demonstração', 'Brinde avulso', 'Outro'];

// =====================================================================
// Entrada web
// =====================================================================
function doGet(e) {
  const p = (e && e.parameter) || {};
  // retorno do Bling depois de autorizar o app
  if (p.code && p.state) return HtmlService.createHtmlOutput(blingCallback_(p.code, p.state));
  // API para a extensão do Chrome (baixa de brinde)
  if (p.action) return json_(apiExterna_(p));
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('WMS Smart Shield')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

/** Chamado pela tela: google.script.run.api(acao, dados, sessao) */
function api(acao, dados, sessao) {
  try {
    dados = dados || {};
    const publicas = { estado: estado_, primeiroAdmin: primeiroAdmin_, login: login_ };
    if (publicas[acao]) return { ok: true, r: limpo_(publicas[acao](dados)) };
    const u = usuarioDaSessao_(sessao);
    if (!u) return { ok: false, erro: 'SESSAO' };
    const acoes = {
      eu: () => ({ id: u.id, nome: u.nome, admin: u.admin }),
      buscarProduto: d => buscarProduto_(d.termo),
      saida: d => saida_(u, d),
      minhasSaidas: () => minhasSaidas_(u),
      contagemDoDia: () => contagemDoDia_(),
      saldoAgora: d => saldoAgora_(d.codigo),
      registrarContagem: d => registrarContagem_(u, d),
    };
    const admin = {
      pendentes: () => pendentes_(),
      decidir: d => decidir_(u, d),
      relatorio: d => relatorio_(d),
      usuarios: () => listarUsuarios_(),
      salvarUsuario: d => salvarUsuario_(d),
      brindes: () => tabela_('brindes').linhas,
      salvarBrindes: d => salvarBrindes_(d.lista),
      config: () => configPublica_(),
      salvarConfig: d => salvarConfig_(d),
      urlBling: () => urlAutorizacaoBling_(),
      sincronizar: () => sincronizarProdutos_(),
    };
    if (acoes[acao]) return { ok: true, r: limpo_(acoes[acao](dados)) };
    if (admin[acao]) { if (!u.admin) return { ok: false, erro: 'Só administradores.' }; return { ok: true, r: limpo_(admin[acao](dados)) }; }
    return { ok: false, erro: 'Ação desconhecida: ' + acao };
  } catch (err) {
    return { ok: false, erro: String(err && err.message || err) };
  }
}

// =====================================================================
// Planilha como banco de dados
// =====================================================================
function aba_(nome) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, ABAS[nome].length).setValues([ABAS[nome]]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function tabela_(nome) {
  const sh = aba_(nome);
  const v = sh.getDataRange().getValues();
  const cab = v[0].map(String);
  const linhas = v.slice(1).filter(r => r.some(c => c !== '' && c !== null)).map((r, i) => {
    const o = { _linha: i + 2 };
    cab.forEach((c, j) => { o[c] = r[j]; });
    return o;
  });
  return { sh, cab, linhas };
}
function inserir_(nome, obj) {
  const sh = aba_(nome);
  sh.appendRow(ABAS[nome].map(c => (obj[c] === undefined ? '' : obj[c])));
}
function atualizar_(nome, linha, obj) {
  const t = tabela_(nome);
  Object.keys(obj).forEach(k => {
    const j = t.cab.indexOf(k);
    if (j >= 0) t.sh.getRange(linha, j + 1).setValue(obj[k]);
  });
}
// google.script.run não transporta Date: converte tudo para texto/JSON simples
const limpo_ = o => (o === undefined ? null : JSON.parse(JSON.stringify(o)));
const props_ = () => PropertiesService.getScriptProperties();
const agora_ = () => new Date();
const norm_ = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\s+/g, ' ').trim();
const sku_ = s => String(s || '').replace(/\s+/g, '').toUpperCase();
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function comTrava_(fn) {
  const l = LockService.getScriptLock(); l.waitLock(20000);
  try { return fn(); } finally { l.releaseLock(); }
}

// =====================================================================
// Usuários e sessão
// =====================================================================
function hash_(pin) {
  let salt = props_().getProperty('SALT');
  if (!salt) { salt = Utilities.getUuid(); props_().setProperty('SALT', salt); }
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pin)
    .map(b => ('0' + (b & 255).toString(16)).slice(-2)).join('');
}
function estado_() {
  const us = tabela_('usuarios').linhas.filter(u => u.ativo === true || u.ativo === 'TRUE');
  return { temUsuarios: us.length > 0, usuarios: us.map(u => ({ id: u.id, nome: u.nome })), bling: !!props_().getProperty('BLING_REFRESH') };
}
function primeiroAdmin_(d) {
  return comTrava_(() => {
    if (tabela_('usuarios').linhas.length) throw new Error('Já existe usuário cadastrado.');
    validarPin_(d.pin);
    if (!String(d.nome || '').trim()) throw new Error('Informe o nome.');
    const id = Utilities.getUuid().slice(0, 8);
    inserir_('usuarios', { id, nome: String(d.nome).trim(), pinHash: hash_(d.pin), admin: true, ativo: true, criadoEm: agora_() });
    return login_({ id, pin: d.pin });
  });
}
function validarPin_(pin) { if (!/^\d{4,6}$/.test(String(pin || ''))) throw new Error('O PIN precisa ter de 4 a 6 números.'); }
function login_(d) {
  const u = tabela_('usuarios').linhas.find(x => x.id === d.id);
  if (!u || !(u.ativo === true || u.ativo === 'TRUE')) throw new Error('Usuário não encontrado ou desativado.');
  // trava simples contra tentativa de PIN: 5 erros = 5 minutos bloqueado
  const c = CacheService.getScriptCache(), kErr = 'err_' + u.id;
  const erros = Number(c.get(kErr) || 0);
  if (erros >= 5) throw new Error('Muitas tentativas. Aguarde 5 minutos.');
  if (hash_(String(d.pin)) !== u.pinHash) { c.put(kErr, String(erros + 1), 300); throw new Error('PIN incorreto.'); }
  c.remove(kErr);
  const token = Utilities.getUuid().replace(/-/g, '');
  c.put('s_' + token, u.id, 21600);
  return { sessao: token, usuario: { id: u.id, nome: u.nome, admin: u.admin === true || u.admin === 'TRUE' } };
}
function usuarioDaSessao_(token) {
  if (!token) return null;
  const c = CacheService.getScriptCache(), id = c.get('s_' + token);
  if (!id) return null;
  const u = tabela_('usuarios').linhas.find(x => x.id === id);
  if (!u || !(u.ativo === true || u.ativo === 'TRUE')) return null;
  c.put('s_' + token, id, 21600); // renova a sessão a cada uso (6 h de inatividade)
  return { id: u.id, nome: u.nome, admin: u.admin === true || u.admin === 'TRUE' };
}
function listarUsuarios_() {
  return tabela_('usuarios').linhas.map(u => ({ id: u.id, nome: u.nome, admin: u.admin === true || u.admin === 'TRUE', ativo: u.ativo === true || u.ativo === 'TRUE' }));
}
function salvarUsuario_(d) {
  return comTrava_(() => {
    const t = tabela_('usuarios');
    if (d.id) {
      const u = t.linhas.find(x => x.id === d.id); if (!u) throw new Error('Usuário não encontrado.');
      const up = {};
      if (d.nome !== undefined) up.nome = String(d.nome).trim();
      if (d.admin !== undefined) up.admin = !!d.admin;
      if (d.ativo !== undefined) up.ativo = !!d.ativo;
      if (d.pin) { validarPin_(d.pin); up.pinHash = hash_(d.pin); }
      // nunca deixar o sistema sem administrador ativo
      const restam = t.linhas.filter(x => x.id !== d.id && (x.admin === true || x.admin === 'TRUE') && (x.ativo === true || x.ativo === 'TRUE')).length;
      const ficaAdmin = (up.admin !== undefined ? up.admin : (u.admin === true || u.admin === 'TRUE')) && (up.ativo !== undefined ? up.ativo : (u.ativo === true || u.ativo === 'TRUE'));
      if (!restam && !ficaAdmin) throw new Error('Precisa existir pelo menos um administrador ativo.');
      atualizar_('usuarios', u._linha, up);
    } else {
      if (!String(d.nome || '').trim()) throw new Error('Informe o nome.');
      validarPin_(d.pin);
      inserir_('usuarios', { id: Utilities.getUuid().slice(0, 8), nome: String(d.nome).trim(), pinHash: hash_(d.pin), admin: !!d.admin, ativo: true, criadoEm: agora_() });
    }
    return listarUsuarios_();
  });
}

// =====================================================================
// Configuração
// =====================================================================
function cfg_() {
  const p = props_();
  return {
    limiteUn: Number(p.getProperty('LIMITE_UN') || 2),
    limiteRs: Number(p.getProperty('LIMITE_RS') || 50),
    porDia: Number(p.getProperty('CONTAGEM_DIA') || 8),
    deposito: p.getProperty('BLING_DEPOSITO') || '',
  };
}
function configPublica_() {
  const p = props_(), c = cfg_();
  return Object.assign(c, {
    clientId: p.getProperty('BLING_CLIENT_ID') || '',
    temSecret: !!p.getProperty('BLING_CLIENT_SECRET'),
    blingConectado: !!p.getProperty('BLING_REFRESH'),
    urlApp: ScriptApp.getService().getUrl(),
    tokenExtensao: tokenExtensao_(),
    produtos: tabela_('produtos').linhas.length,
    ultimaSync: p.getProperty('ULTIMA_SYNC') || '',
  });
}
function salvarConfig_(d) {
  const p = props_();
  if (d.limiteUn !== undefined) p.setProperty('LIMITE_UN', String(Math.max(0, Number(d.limiteUn) || 0)));
  if (d.limiteRs !== undefined) p.setProperty('LIMITE_RS', String(Math.max(0, Number(d.limiteRs) || 0)));
  if (d.porDia !== undefined) p.setProperty('CONTAGEM_DIA', String(Math.min(50, Math.max(1, Number(d.porDia) || 8))));
  if (d.clientId) p.setProperty('BLING_CLIENT_ID', String(d.clientId).trim());
  if (d.clientSecret) p.setProperty('BLING_CLIENT_SECRET', String(d.clientSecret).trim());
  return configPublica_();
}
function tokenExtensao_() {
  let t = props_().getProperty('TOKEN_EXTENSAO');
  if (!t) { t = Utilities.getUuid().replace(/-/g, ''); props_().setProperty('TOKEN_EXTENSAO', t); }
  return t;
}

// =====================================================================
// Bling: OAuth e chamadas
// =====================================================================
function urlAutorizacaoBling_() {
  const p = props_();
  const id = p.getProperty('BLING_CLIENT_ID');
  if (!id || !p.getProperty('BLING_CLIENT_SECRET')) throw new Error('Preencha Client ID e Client Secret primeiro.');
  const state = Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('oauth_' + state, '1', 900);
  return BLING_OAUTH + '/authorize?response_type=code&client_id=' + encodeURIComponent(id) + '&state=' + state;
}
function blingCallback_(code, state) {
  const c = CacheService.getScriptCache();
  if (!c.get('oauth_' + state)) return pagina_('Link expirado', 'Volte ao WMS e clique em "Conectar ao Bling" de novo.');
  c.remove('oauth_' + state);
  try {
    tokenRequest_({ grant_type: 'authorization_code', code: code });
    escolherDeposito_();
    return pagina_('Bling conectado ✓', 'Pode fechar esta aba e voltar ao WMS. Depois clique em "Sincronizar produtos".');
  } catch (err) {
    return pagina_('Não conectou', String(err.message || err));
  }
}
function pagina_(t, m) {
  return '<meta name="viewport" content="width=device-width,initial-scale=1"><div style="font-family:system-ui;padding:40px;text-align:center"><h2>' + t + '</h2><p>' + m + '</p></div>';
}
function tokenRequest_(form) {
  const p = props_();
  const basic = Utilities.base64Encode(p.getProperty('BLING_CLIENT_ID') + ':' + p.getProperty('BLING_CLIENT_SECRET'));
  const r = UrlFetchApp.fetch(BLING_OAUTH + '/token', {
    method: 'post', muteHttpExceptions: true, payload: form,
    headers: { Authorization: 'Basic ' + basic, 'enable-jwt': '1', Accept: '1.0' },
  });
  const body = JSON.parse(r.getContentText() || '{}');
  if (r.getResponseCode() >= 300 || !body.access_token) throw new Error('Bling recusou a autorização: ' + (body.error && (body.error.description || body.error.message || body.error) || r.getResponseCode()));
  p.setProperty('BLING_ACCESS', body.access_token);
  if (body.refresh_token) p.setProperty('BLING_REFRESH', body.refresh_token);
  p.setProperty('BLING_EXPIRA', String(Date.now() + (Number(body.expires_in || 3600) - 120) * 1000));
  return body.access_token;
}
function accessToken_() {
  const p = props_();
  if (!p.getProperty('BLING_REFRESH')) throw new Error('Bling não conectado. Um administrador precisa clicar em "Conectar ao Bling".');
  if (Date.now() < Number(p.getProperty('BLING_EXPIRA') || 0) && p.getProperty('BLING_ACCESS')) return p.getProperty('BLING_ACCESS');
  return comTrava_(() => {
    if (Date.now() < Number(p.getProperty('BLING_EXPIRA') || 0)) return p.getProperty('BLING_ACCESS');
    return tokenRequest_({ grant_type: 'refresh_token', refresh_token: p.getProperty('BLING_REFRESH') });
  });
}
function bling_(metodo, caminho, corpo, tentativa) {
  tentativa = tentativa || 0;
  const opt = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + accessToken_(), 'enable-jwt': '1', Accept: 'application/json' } };
  if (corpo) { opt.contentType = 'application/json'; opt.payload = JSON.stringify(corpo); }
  const r = UrlFetchApp.fetch(BLING_API + caminho, opt);
  const code = r.getResponseCode(), txt = r.getContentText();
  if (code === 401 && tentativa < 1) { props_().deleteProperty('BLING_EXPIRA'); return bling_(metodo, caminho, corpo, 1); }
  if (code === 429 && tentativa < 3) { Utilities.sleep(1200 * (tentativa + 1)); return bling_(metodo, caminho, corpo, tentativa + 1); }
  let body = {}; try { body = txt ? JSON.parse(txt) : {}; } catch (e) {}
  if (code >= 300) {
    const er = body.error || {};
    const det = (er.fields || []).map(f => f.msg).filter(Boolean).join('; ');
    throw new Error('Bling ' + code + ': ' + (er.description || er.message || txt.slice(0, 160)) + (det ? ' (' + det + ')' : ''));
  }
  Utilities.sleep(340); // limite do Bling: 3 requisições por segundo
  return body;
}
function escolherDeposito_() {
  const r = bling_('get', '/depositos?situacao=A');
  const ds = r.data || [];
  const d = ds.find(x => x.padrao) || ds[0];
  if (d) props_().setProperty('BLING_DEPOSITO', String(d.id));
}
function deposito_() {
  let d = props_().getProperty('BLING_DEPOSITO');
  if (!d) { escolherDeposito_(); d = props_().getProperty('BLING_DEPOSITO'); }
  if (!d) throw new Error('Nenhum depósito encontrado no Bling.');
  return Number(d);
}

// =====================================================================
// Produtos (cópia local para busca rápida por SKU/GTIN)
// =====================================================================
function sincronizarProdutos_() {
  const lista = [];
  for (let pg = 1; pg < 50; pg++) {
    const r = bling_('get', '/produtos?pagina=' + pg + '&limite=100');
    const d = r.data || [];
    lista.push.apply(lista, d);
    if (d.length < 100) break;
  }
  const atuais = {};
  tabela_('produtos').linhas.forEach(p => { atuais[String(p.id)] = p; });
  const linhas = [];
  lista.forEach(item => {
    const det = (bling_('get', '/produtos/' + item.id).data) || item;
    const est = det.estrutura || null;
    const custo = det.fornecedor && Number(det.fornecedor.precoCusto) || 0;
    const ant = atuais[String(det.id)] || {};
    linhas.push([
      String(det.id), String(det.codigo || '').trim(), String(det.nome || '').trim(),
      String(det.gtin || '').trim(), String(det.gtinEmbalagem || '').trim(), det.formato || 'S',
      est ? est.tipoEstoque || '' : '',
      est && est.componentes ? JSON.stringify(est.componentes.map(c => ({ id: c.produto.id, q: c.quantidade }))) : '',
      custo > 0 ? custo : Number(det.preco || 0), det.situacao || 'A', ant.ultimaContagem || '', agora_(),
    ]);
  });
  const sh = aba_('produtos');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, ABAS.produtos.length).clearContent();
  if (linhas.length) sh.getRange(2, 1, linhas.length, ABAS.produtos.length).setValues(linhas);
  props_().setProperty('ULTIMA_SYNC', new Date().toISOString());
  return { total: linhas.length };
}
function produtos_() {
  return tabela_('produtos').linhas.map(p => Object.assign(p, {
    id: String(p.id), codigo: String(p.codigo), gtin: String(p.gtin || ''), gtinEmbalagem: String(p.gtinEmbalagem || ''),
    componentes: p.componentes ? JSON.parse(p.componentes) : [], valor: Number(p.valor || 0),
  }));
}
// Kit com estoque virtual: o estoque está nos componentes
const virtual_ = p => p.formato === 'E' && p.tipoEstoque === 'V' && p.componentes.length > 0;
// Valor de 1 unidade (kit = soma do custo dos componentes)
function valorDe_(p, ps) {
  if (!virtual_(p)) return p.valor;
  ps = ps || produtos_();
  return Math.round(p.componentes.reduce((s, c) => { const x = ps.find(y => y.id === String(c.id)); return s + (x ? x.valor * c.q : 0); }, 0) * 100) / 100;
}

function buscarProduto_(termo) {
  const t = String(termo || '').trim(); if (!t) return [];
  const ps = produtos_().filter(p => p.situacao !== 'I' && p.situacao !== 'E');
  const s = sku_(t), n = norm_(t);
  const exato = ps.filter(p => sku_(p.codigo) === s || (p.gtin && p.gtin === t) || (p.gtinEmbalagem && p.gtinEmbalagem === t));
  if (exato.length) return exato.slice(0, 5).map(resumo_);
  return ps.filter(p => sku_(p.codigo).indexOf(s) >= 0 || norm_(p.nome).indexOf(n) >= 0).slice(0, 12).map(resumo_);
}
function resumo_(p) {
  return { id: p.id, codigo: p.codigo, nome: p.nome, gtin: p.gtin, valor: valorDe_(p), kit: virtual_(p),
    componentes: virtual_(p) ? p.componentes.length : 0, pack: packDe_(p) };
}
// Para filmes: quantos vão por caixa de película (do kit que usa só esse componente)
function packDe_(p) {
  const kit = produtos_().find(k => virtual_(k) && k.componentes.length === 1 && String(k.componentes[0].id) === String(p.id));
  return kit ? { qtd: kit.componentes[0].q, kit: kit.codigo } : null;
}

// =====================================================================
// Lançamentos de estoque
// =====================================================================
/** Lança saída (ou entrada) de um produto; kit virtual vira lançamento nos componentes. */
function lancar_(produto, qtd, operacao, obs) {
  const ps = produtos_(), porId = {};
  ps.forEach(p => { porId[p.id] = p; });
  const alvos = virtual_(produto)
    ? produto.componentes.map(c => ({ p: porId[String(c.id)] || { id: String(c.id), codigo: '#' + c.id, valor: 0 }, q: c.q * qtd }))
    : [{ p: produto, q: qtd }];
  const dep = deposito_(), ids = [];
  alvos.forEach(a => {
    const r = bling_('post', '/estoques', {
      produto: { id: Number(a.p.id) }, deposito: { id: dep }, operacao: operacao,
      quantidade: a.q, observacoes: String(obs || '').slice(0, 250),
    });
    ids.push(r.data && r.data.id);
  });
  return ids.join(',');
}
function saida_(u, d) {
  const qtd = Math.round(Number(d.quantidade));
  if (!(qtd > 0 && qtd <= 10000)) throw new Error('Quantidade inválida.');
  if (MOTIVOS.indexOf(d.motivo) < 0) throw new Error('Escolha um motivo.');
  if (d.motivo === 'Outro' && !String(d.obs || '').trim()) throw new Error('Explique o motivo em "Observação".');
  const p = produtos_().find(x => x.id === String(d.produtoId));
  if (!p) throw new Error('Produto não encontrado. Sincronize os produtos.');
  const obs = 'WMS · ' + d.motivo + ' · ' + u.nome + (d.obs ? ' · ' + d.obs : '');
  const vu = valorDe_(p);
  const mov = { data: agora_(), usuario: u.nome, tipo: 'SAIDA', motivo: d.motivo, codigo: p.codigo, nome: p.nome, quantidade: qtd,
    valorUnit: vu, valorTotal: Math.round(vu * qtd * 100) / 100, obs: d.obs || '' };
  try {
    mov.blingIds = lancar_(p, qtd, 'S', obs); mov.status = 'OK';
  } catch (err) { mov.status = 'ERRO'; mov.erro = String(err.message || err); }
  inserir_('movimentos', mov);
  if (mov.status !== 'OK') throw new Error(mov.erro);
  return { ok: true, codigo: p.codigo, nome: p.nome, quantidade: qtd };
}
function minhasSaidas_(u) {
  return tabela_('movimentos').linhas.filter(m => m.usuario === u.nome).slice(-8).reverse()
    .map(m => ({ data: m.data, motivo: m.motivo, codigo: m.codigo, nome: m.nome, quantidade: m.quantidade, status: m.status, erro: m.erro }));
}

// =====================================================================
// Brinde vindo da extensão do Checkout
// =====================================================================
function apiExterna_(p) {
  try {
    if (p.token !== tokenExtensao_()) return { ok: false, erro: 'Token inválido.' };
    if (p.action === 'ping') return { ok: true, app: 'wms' };
    if (p.action === 'brinde') return baixarBrinde_(p);
    return { ok: false, erro: 'Ação desconhecida.' };
  } catch (err) { return { ok: false, erro: String(err.message || err) }; }
}
/** Texto "2x Plaquinha, Kit carregador" -> itens com SKU pela aba Brindes */
function interpretarBrinde_(texto) {
  const mapa = tabela_('brindes').linhas.map(b => ({ chave: norm_(b.texto), codigo: String(b.codigo).trim(), q: Number(b.quantidade) || 1 }));
  const partes = String(texto || '').split(/\s*(?:,|;|\+|\/|\n|\be\b)\s*/i).map(s => s.trim()).filter(Boolean);
  const itens = [], semMapa = [];
  partes.forEach(parte => {
    // "2x Plaquinha", "2 Plaquinha", "Plaquinha x2", "Plaquinha 2un"
    let q = 1, nome = parte, m;
    if ((m = parte.match(/^(\d+)\s*(?:x|un\.?|unid\.?)?\s+(.+)$/i))) { q = Number(m[1]); nome = m[2]; }
    else if ((m = parte.match(/^(.+?)\s+(?:x\s*(\d+)|(\d+)\s*(?:un\.?|unid\.?))$/i))) { nome = m[1]; q = Number(m[2] || m[3]); }
    const k = norm_(nome);
    const hit = mapa.find(b => b.chave === k) || mapa.find(b => k.indexOf(b.chave) >= 0 || b.chave.indexOf(k) >= 0);
    if (hit) itens.push({ codigo: hit.codigo, quantidade: q * hit.q, texto: parte }); else semMapa.push(parte);
  });
  return { itens, semMapa };
}
function baixarBrinde_(p) {
  return comTrava_(() => {
    const chave = 'BRINDE|' + String(p.pedido || '') + '|' + norm_(p.cliente) + '|' + norm_(p.texto);
    const mov = tabela_('movimentos').linhas;
    if (mov.some(m => m.chave === chave && m.status === 'OK')) return { ok: true, repetido: true, itens: [], semMapa: [] };
    const it = interpretarBrinde_(p.texto);
    const ps = produtos_(), feitos = [], erros = [];
    it.itens.forEach(i => {
      const prod = ps.find(x => sku_(x.codigo) === sku_(i.codigo));
      const m = { data: agora_(), usuario: 'Checkout (extensão)', tipo: 'BRINDE', motivo: 'Brinde de pedido', codigo: i.codigo, nome: prod ? prod.nome : i.texto,
        quantidade: i.quantidade, valorUnit: prod ? valorDe_(prod, ps) : 0, valorTotal: prod ? Math.round(valorDe_(prod, ps) * i.quantidade * 100) / 100 : 0,
        pedido: p.pedido || '', obs: p.cliente || '', chave };
      try {
        if (!prod) throw new Error('SKU ' + i.codigo + ' não existe nos produtos sincronizados.');
        m.blingIds = lancar_(prod, i.quantidade, 'S', 'WMS · Brinde do pedido ' + (p.pedido || '') + ' · ' + (p.cliente || ''));
        m.status = 'OK'; feitos.push(i.quantidade + '× ' + i.codigo);
      } catch (err) { m.status = 'ERRO'; m.erro = String(err.message || err); erros.push(m.erro); }
      inserir_('movimentos', m);
    });
    return { ok: !erros.length, baixados: feitos, semMapa: it.semMapa, erro: erros.join(' | ') };
  });
}
function salvarBrindes_(lista) {
  const sh = aba_('brindes');
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 3).clearContent();
  const rows = (lista || []).filter(b => String(b.texto || '').trim() && String(b.codigo || '').trim())
    .map(b => [String(b.texto).trim(), String(b.codigo).trim(), Math.max(1, Number(b.quantidade) || 1)]);
  if (rows.length) sh.getRange(2, 1, rows.length, 3).setValues(rows);
  return tabela_('brindes').linhas;
}

// =====================================================================
// Contagem cíclica
// =====================================================================
const hoje_ = () => Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'America/Sao_Paulo', 'yyyy-MM-dd');
/** Produtos com estoque próprio (filmes, acessórios), nunca os kits virtuais */
function contaveis_() {
  return produtos_().filter(p => !virtual_(p) && p.situacao !== 'I' && p.situacao !== 'E' && p.formato !== 'V');
}
function contagemDoDia_() {
  const dia = hoje_(), p = props_();
  let lista = p.getProperty('CONTAGEM_' + dia);
  if (!lista || lista === '[]') {   // lista vazia (ex.: antes da 1ª sincronização) é refeita
    // quem está há mais tempo sem contar vai primeiro; empate: o de maior valor
    const ord = contaveis_().sort((a, b) => {
      const ta = a.ultimaContagem ? new Date(a.ultimaContagem).getTime() : 0, tb = b.ultimaContagem ? new Date(b.ultimaContagem).getTime() : 0;
      return ta - tb || b.valor - a.valor;
    }).slice(0, cfg_().porDia).map(x => x.codigo);
    lista = JSON.stringify(ord);
    p.setProperty('CONTAGEM_' + dia, lista);
    Object.keys(p.getProperties()).filter(k => k.indexOf('CONTAGEM_2') === 0 && k !== 'CONTAGEM_' + dia).forEach(k => p.deleteProperty(k));
  }
  const cods = JSON.parse(lista);
  const feitas = tabela_('contagens').linhas.filter(c => String(c.id).indexOf(dia) === 0);
  const ps = produtos_();
  return cods.map(cod => {
    const prod = ps.find(x => x.codigo === cod) || { codigo: cod, nome: '(removido)' };
    const c = feitas.filter(x => x.codigo === cod).pop();
    return { codigo: cod, nome: prod.nome, id: prod.id, pack: prod.id ? packDe_(prod) : null,
      feito: !!c, status: c ? c.status : '', diferenca: c ? Number(c.diferenca) : null };
  });
}
function saldoAgora_(codigo) {
  const p = produtos_().find(x => x.codigo === codigo); if (!p) throw new Error('Produto não encontrado.');
  const r = bling_('get', '/estoques/saldos?idsProdutos[]=' + p.id);
  const d = (r.data || [])[0] || {}, dep = deposito_();
  const noDep = (d.depositos || []).find(x => Number(x.id) === dep);
  return { fisico: noDep ? Number(noDep.saldoFisico) : Number(d.saldoFisicoTotal || 0) };
}
function registrarContagem_(u, d) {
  const contado = Math.round(Number(d.contado));
  if (!(contado >= 0)) throw new Error('Informe a quantidade contada.');
  const p = produtos_().find(x => x.codigo === d.codigo); if (!p) throw new Error('Produto não encontrado.');
  if (virtual_(p)) throw new Error('Kit: conte os componentes (filmes), não a caixa.');
  const saldo = saldoAgora_(p.codigo).fisico;     // saldo lido na hora da contagem
  const dif = contado - saldo, valor = Math.round(dif * p.valor * 100) / 100;
  const c = cfg_();
  const dentro = Math.abs(dif) <= c.limiteUn && Math.abs(valor) <= c.limiteRs;
  const reg = { id: hoje_() + '-' + Utilities.getUuid().replace(/-/g, ''), data: agora_(), usuario: u.nome, codigo: p.codigo, nome: p.nome,
    saldoBling: saldo, contado, diferenca: dif, valorDif: valor, obs: d.obs || '' };
  if (dif === 0) reg.status = 'OK';
  else if (dentro) {
    ajustar_(p, dif, 'WMS · Contagem · ' + u.nome + ' · ajuste automático (' + (dif > 0 ? '+' : '') + dif + ')', u.nome);
    reg.status = 'AJUSTADO AUTOMÁTICO'; reg.decididoPor = 'automático'; reg.decididoEm = agora_();
  } else reg.status = 'PENDENTE';
  inserir_('contagens', reg);
  const prodLinha = tabela_('produtos').linhas.find(x => String(x.id) === p.id);
  if (prodLinha) atualizar_('produtos', prodLinha._linha, { ultimaContagem: agora_() });
  return { status: reg.status, saldoBling: saldo, contado, diferenca: dif, valorDif: valor };
}
/** Aplica a diferença (não o valor absoluto): vendas entre a contagem e a aprovação não são apagadas */
function ajustar_(p, dif, obs, usuario) {
  if (!dif) return '';
  const ids = lancar_(p, Math.abs(dif), dif > 0 ? 'E' : 'S', obs);
  inserir_('movimentos', { data: agora_(), usuario: usuario || '', tipo: 'AJUSTE', motivo: dif > 0 ? 'Contagem (sobra)' : 'Contagem (falta)',
    codigo: p.codigo, nome: p.nome, quantidade: dif, valorUnit: p.valor, valorTotal: Math.round(p.valor * dif * 100) / 100, obs, blingIds: ids, status: 'OK' });
  return ids;
}
function pendentes_() {
  return tabela_('contagens').linhas.filter(c => c.status === 'PENDENTE')
    .map(c => ({ id: c.id, data: c.data, usuario: c.usuario, codigo: c.codigo, nome: c.nome, saldoBling: c.saldoBling, contado: c.contado, diferenca: Number(c.diferenca), valorDif: Number(c.valorDif) }));
}
function decidir_(u, d) {
  return comTrava_(() => {
    const c = tabela_('contagens').linhas.find(x => x.id === d.id);
    if (!c || c.status !== 'PENDENTE') throw new Error('Essa contagem já foi decidida.');
    if (d.aprovar) {
      const p = produtos_().find(x => x.codigo === String(c.codigo));
      ajustar_(p, Number(c.diferenca), 'WMS · Contagem de ' + c.usuario + ' · aprovado por ' + u.nome, c.usuario);
      atualizar_('contagens', c._linha, { status: 'APROVADO', decididoPor: u.nome, decididoEm: agora_() });
    } else {
      atualizar_('contagens', c._linha, { status: 'REJEITADO', decididoPor: u.nome, decididoEm: agora_(), obs: (c.obs ? c.obs + ' · ' : '') + (d.obs || 'recontar') });
    }
    return pendentes_();
  });
}

// =====================================================================
// Relatório de perdas
// =====================================================================
function relatorio_(d) {
  const dias = Math.min(365, Math.max(1, Number(d.dias) || 30));
  const desde = Date.now() - dias * 86400000;
  const movs = tabela_('movimentos').linhas.filter(m => m.status === 'OK' && new Date(m.data).getTime() >= desde);
  const soma = (arr, chave) => {
    const o = {};
    arr.forEach(m => { const k = m[chave] || '—'; o[k] = o[k] || { q: 0, v: 0 }; o[k].q += Math.abs(Number(m.quantidade)); o[k].v += Math.abs(Number(m.valorTotal)); });
    return Object.keys(o).map(k => ({ nome: k, quantidade: o[k].q, valor: Math.round(o[k].v * 100) / 100 })).sort((a, b) => b.valor - a.valor);
  };
  const saidas = movs.filter(m => m.tipo === 'SAIDA' || m.tipo === 'BRINDE');
  const faltas = movs.filter(m => m.tipo === 'AJUSTE' && Number(m.quantidade) < 0);
  const sobras = movs.filter(m => m.tipo === 'AJUSTE' && Number(m.quantidade) > 0);
  const tot = arr => Math.round(arr.reduce((s, m) => s + Math.abs(Number(m.valorTotal)), 0) * 100) / 100;
  const conts = tabela_('contagens').linhas.filter(c => new Date(c.data).getTime() >= desde);
  return {
    dias, totalSaidas: tot(saidas), totalFaltas: tot(faltas), totalSobras: tot(sobras),
    porMotivo: soma(saidas.concat(faltas.map(m => Object.assign({}, m, { motivo: 'Falta na contagem (sem explicação)' }))), 'motivo'),
    porProduto: soma(saidas.concat(faltas), 'nome').slice(0, 10),
    porPessoa: soma(saidas.filter(m => m.tipo === 'SAIDA'), 'usuario'),
    contagens: { total: conts.length, bateram: conts.filter(c => c.status === 'OK').length, pendentes: conts.filter(c => c.status === 'PENDENTE').length },
  };
}

/** Rode uma vez pelo editor: cria as abas e mostra o endereço do app. */
function configurar() {
  Object.keys(ABAS).forEach(aba_);
  tokenExtensao_();
  Logger.log('Pronto. Agora implante como App da Web e abra a URL /exec.');
}

// Testa o servidor novo (Supabase) de ponta a ponta: Postgres de verdade + Bling simulado.
import postgres from 'postgres';
import assert from 'node:assert';
import fs from 'node:fs';
import { criarWms, tratar } from '../supabase/functions/wms/core.js';

const ADMIN_URL = `postgres://postgres@localhost:${process.env.WMS_PG_PORTA || 5433}/postgres`;
const adm0 = postgres(ADMIN_URL, { onnotice: () => {} });
await adm0.unsafe('drop database if exists wms_teste');
await adm0.unsafe('create database wms_teste');
await adm0.end();
const sql = postgres(`postgres://postgres@localhost:${process.env.WMS_PG_PORTA || 5433}/wms_teste`, { max: 6, onnotice: () => {} });
await sql.unsafe(fs.readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8'));
await sql.unsafe(fs.readFileSync(new URL('../sql/schema.sql', import.meta.url), 'utf8')); // rodar 2x não quebra
const db = {
  q: (t, p = []) => sql.unsafe(t, p),
  tx: fn => sql.begin(t => fn((tt, p = []) => t.unsafe(tt, p))),
};

import { B, CHAVE, fakeFetch } from './fakebling.mjs';
// relógio do WMS: normalmente o de verdade; RELOGIO.f troca nos testes que dependem do horário (ex.: aviso só no expediente)
const RELOGIO = { f: null };
const wms = criarWms({ db, fetch: fakeFetch, sleep: async () => {}, urlFuncao: 'https://x.supabase.co/functions/v1/wms', loteMs: 1, agora: () => RELOGIO.f ? RELOGIO.f() : new Date() });
// o último instante (agora ou antes) dentro do expediente (seg–sex 8h–19h, sábado 8h–13h; Brasília): o relógio anda junto com o de verdade
const noExpTeste = ms => { const b = new Date(ms - 3 * 3600e3), d = b.getUTCDay(), h = b.getUTCHours(); return d >= 1 && d <= 5 ? h >= 8 && h < 19 : d === 6 ? h >= 8 && h < 13 : false; };
const relogioNoExpediente = () => { let ms = Date.now(); while (!noExpTeste(ms)) ms -= 15 * 60e3; const desl = ms - Date.now(); return () => new Date(Date.now() + desl); };
const http = async (method, qs, body) => {
  const res = await tratar(wms, new Request('https://x.supabase.co/functions/v1/wms' + (qs || ''), { method, body: body ? JSON.stringify(body) : undefined }));
  return res;
};
// a tela fala com o servidor só por HTTP POST: testa por esse caminho (pega Date, número como texto etc.)
// os testes conferem os mesmos pedidos várias vezes: antes de cada "concluir", o pedido volta a "não conferido"
// (concluir de novo um pedido conferido não imprime de novo: testado à parte com repete: true)
const api = async (acao, dados, sessao) => {
  if (acao === 'finalizarPedido' && dados && !dados.repete) await sql.unsafe('update separacoes set conferido_em=null where pedido_id = any($1::text[])', [[String(dados.pedidoId), ...(dados.juntos || []).map(j => String(j.pedidoId))]]);
  return (await http('POST', '', { acao, dados, sessao })).json();
};
const OP_PERMS = ['separar', 'receb', 'saida', 'estoque', 'contagem', 'end', 'produtos']; // acesso do operador nos testes
const ok = (r, msg) => { if (!r.ok) throw new Error((msg || '') + ' -> ' + r.erro); return r.r; };
const cfg = async k => ((await sql`select valor from config where chave=${k}`)[0] || {}).valor;
let passo = 0; const t = async (nome, fn) => { passo++; await fn(); console.log(`✓ ${passo}. ${nome}`); };

let adm, op;
await t('estado inicial sem usuários', async () => { assert.equal(ok(await api('estado')).temUsuarios, false); });
await t('cria primeiro admin e entra', async () => { adm = ok(await api('primeiroAdmin', { nome: 'Danilo', pin: '1234' })); assert.ok(adm.sessao); assert.equal(adm.usuario.admin, true); });
await t('não deixa criar segundo "primeiro admin"', async () => { assert.match((await api('primeiroAdmin', { nome: 'X', pin: '1111' })).erro, /Já existe/); });
await t('sem sessão = SESSAO', async () => { assert.equal((await api('eu', {}, 'xxx')).erro, 'SESSAO'); });
await t('admin cadastra operador; PIN errado bloqueia após 5', async () => {
  const l = ok(await api('salvarUsuario', { nome: 'Eduardo', pin: '4321' }, adm.sessao));
  const ed = l.find(u => u.nome === 'Eduardo');
  for (let i = 0; i < 5; i++) assert.match((await api('login', { id: ed.id, pin: '0000' })).erro, /PIN incorreto/);
  assert.match((await api('login', { id: ed.id, pin: '4321' })).erro, /Muitas tentativas/);
  await sql`delete from tentativas_pin`;
  op = ok(await api('login', { id: ed.id, pin: '4321' })); assert.equal(op.usuario.admin, false);
  // padrão do operador (03/12/2026): sem Contagem e sem Recebimento; os testes ligam as duas, como o admin faria
  assert.deepEqual(ok(await api('eu', {}, op.sessao)).perms.sort(), ['end', 'estoque', 'produtos', 'saida', 'separar'], 'padrão sem contagem e recebimento');
  ok(await api('salvarUsuario', { id: ed.id, permissoes: OP_PERMS }, adm.sessao));
  assert.deepEqual(ok(await api('estado', { aparelho: adm.aparelho })).usuarios.map(u => u.nome), ['Danilo', 'Eduardo']);
});
await t('entrar: lista de nomes só para aparelho conhecido; PIN errado de fora não trava quem usa aparelho conhecido', async () => {
  // aparelho novo (sem código): não recebe a lista de nomes, entra digitando o nome
  const e0 = ok(await api('estado', { aparelho: '' }));
  assert.equal(e0.temUsuarios, true); assert.deepEqual(e0.usuarios, []); assert.equal(e0.listaFechada, true);
  assert.ok(adm.aparelho, 'o primeiro admin ganhou o código do aparelho');
  assert.equal(ok(await api('estado', { aparelho: adm.aparelho })).listaFechada, false);
  assert.deepEqual(ok(await api('estado', { aparelho: 'a'.repeat(64) })).usuarios, [], 'código inventado não vale');
  // aparelho com alguém logado (de antes desta mudança) vira conhecido e recebe o código
  const e2 = ok(await api('estado', {}, op.sessao)); assert.ok(e2.aparelho); assert.equal(e2.usuarios.length, 2);
  // entrar digitando o nome (sem diferenciar maiúsculas, acentos e espaços)
  const s1 = ok(await api('login', { nome: '  eduardo ', pin: '4321' })); assert.equal(s1.usuario.nome, 'Eduardo'); assert.ok(s1.aparelho);
  assert.match((await api('login', { nome: 'Fulano', pin: '4321' })).erro, /Não achei/);
  // alguém de fora erra 5 vezes: o Eduardo fica travado só em aparelho novo
  for (let i = 0; i < 5; i++) assert.match((await api('login', { nome: 'Eduardo', pin: '0000' })).erro, /PIN incorreto/);
  assert.match((await api('login', { nome: 'Eduardo', pin: '4321' })).erro, /Muitas tentativas/);
  assert.match((await api('login', { nome: 'Eduardo', pin: '4321', aparelho: 'b'.repeat(64) })).erro, /Muitas tentativas/, 'código inventado conta como aparelho novo');
  assert.equal(ok(await api('usuarios', {}, adm.sessao)).find(u => u.nome === 'Eduardo').trava, 'novo');
  // no aparelho conhecido ele entra normal; acertou, o bloqueio some
  ok(await api('login', { nome: 'Eduardo', pin: '4321', aparelho: s1.aparelho }));
  assert.equal(ok(await api('usuarios', {}, adm.sessao)).find(u => u.nome === 'Eduardo').trava, null);
  // travou num aparelho conhecido: o admin destrava com um toque (operador não)
  for (let i = 0; i < 5; i++) await api('login', { id: s1.usuario.id, pin: '0000', aparelho: s1.aparelho });
  assert.match((await api('login', { id: s1.usuario.id, pin: '4321', aparelho: s1.aparelho })).erro, /Muitas tentativas/);
  assert.equal(ok(await api('usuarios', {}, adm.sessao)).find(u => u.nome === 'Eduardo').trava, 'aparelho');
  assert.ok(ok(await api('login', { id: adm.usuario.id, pin: '1234', aparelho: s1.aparelho })), 'o admin entra no mesmo aparelho');
  assert.match((await api('destravarPin', { id: s1.usuario.id }, op.sessao)).erro, /administradores/);
  ok(await api('destravarPin', { id: s1.usuario.id }, adm.sessao));
  ok(await api('login', { id: s1.usuario.id, pin: '4321', aparelho: s1.aparelho }));
});
await t('entrar: código novo de aparelho não zera a escada do PIN de outra pessoa; tela antiga ainda vê os nomes; limpeza', async () => {
  await sql`delete from tentativas_pin`;
  // o operador, logado, pega um código novo a cada 5 tentativas do PIN do admin: os erros caem todos na mesma conta e a escada sobe
  const codigo = async () => { await sql`update aparelhos set criado_em = now() - interval '2 days' where usuario_id=${op.usuario.id}`; return ok(await api('estado', { aparelho: '' }, op.sessao)).aparelho; };
  const espera = []; // minutos de bloqueio em cada rodada
  for (let r = 0; r < 2; r++) { const c = await codigo(); assert.ok(c);
    for (let i = 0; i < 5; i++) assert.match((await api('login', { id: adm.usuario.id, pin: '0000', aparelho: c })).erro, /PIN incorreto/);
    const er = (await api('login', { id: adm.usuario.id, pin: '1234', aparelho: c })).erro; assert.match(er, /Muitas tentativas/);
    espera.push(Number((er.match(/Aguarde (\d+) minuto/) || [])[1]));
    await sql`update tentativas_pin set ate = now() - interval '1 second' where usuario_id=${adm.usuario.id}`; } // passou o bloqueio
  assert.ok(espera[0] <= 5 && espera[1] >= 55, '10 erros: 1 hora, mesmo com código novo (' + espera + ')');
  assert.equal((await sql`select count(*)::int n from tentativas_pin where usuario_id=${adm.usuario.id}`)[0].n, 1, 'uma conta só (a compartilhada)');
  // no aparelho do próprio admin (foi ele quem entrou por último nele) entra normal
  ok(await api('login', { id: adm.usuario.id, pin: '1234', aparelho: adm.aparelho }));
  // códigos novos por pessoa: no máximo 10 em 24 h
  await sql`update aparelhos set criado_em = now() where usuario_id=${op.usuario.id}`;
  const n = (await sql`select count(*)::int n from aparelhos where usuario_id=${op.usuario.id}`)[0].n;
  for (let i = n; i < 10; i++) ok(await api('estado', { aparelho: '' }, op.sessao));
  const e = ok(await api('estado', { aparelho: '' }, op.sessao)); assert.equal(e.aparelho, undefined, 'passou de 10 no dia: não cria mais'); assert.ok(e.usuarios.length, 'mas a lista vem (sessão válida)');
  // tela antiga (não manda o campo aparelho) ainda recebe a lista até 31/12/2026, para não ficar presa na tela de entrar
  const antes = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }) <= '2026-12-31';
  assert.equal(ok(await api('estado', {})).usuarios.length > 0, antes);
  await sql`delete from tentativas_pin`;
});
await t('nome repetido não pode; trocar o nome leva o histórico junto', async () => {
  assert.match((await api('salvarUsuario', { nome: 'EDUARDO', pin: '5555' }, adm.sessao)).erro, /Já existe o usuário "Eduardo"/);
  assert.match((await api('salvarUsuario', { nome: 'Dánilo ', pin: '5555' }, adm.sessao)).erro, /Já existe/);
  const m = ok(await api('salvarUsuario', { nome: 'Mari', pin: '5555' }, adm.sessao)).find(u => u.nome === 'Mari');
  assert.match((await api('salvarUsuario', { id: m.id, nome: 'eduardo' }, adm.sessao)).erro, /Já existe/);
  const sm = ok(await api('login', { id: m.id, pin: '5555' }));
  await sql`insert into movimentos(usuario, tipo, motivo, codigo, nome, quantidade, status) values('Mari', 'SAIDA', 'Uso interno', 'X-1', 'Teste', 1, 'OK')`;
  await sql`insert into endereco_historico(usuario, acao, endereco) values('Mari', 'GUARDOU', 'R9-LA-P1-1')`;
  ok(await api('salvarUsuario', { id: m.id, nome: 'Mariana' }, adm.sessao));
  assert.equal((await sql`select count(*)::int n from movimentos where usuario='Mari'`)[0].n, 0);
  assert.equal((await sql`select count(*)::int n from movimentos where usuario='Mariana'`)[0].n, 1);
  assert.equal((await sql`select count(*)::int n from endereco_historico where usuario='Mariana'`)[0].n, 1);
  const sm2 = ok(await api('login', { id: m.id, pin: '5555' }));
  assert.ok(ok(await api('minhasSaidas', {}, sm2.sessao)).some(x => x.codigo === 'X-1'), 'continua vendo as próprias saídas');
  assert.ok(sm);
  await sql`delete from movimentos where codigo='X-1'`; await sql`delete from endereco_historico where endereco='R9-LA-P1-1'`;
  ok(await api('removerUsuario', { id: m.id }, adm.sessao));
});
await t('operador não acessa funções de admin', async () => { assert.match((await api('pendentes', {}, op.sessao)).erro, /administradores/); });
await t('não deixa ficar sem admin', async () => { assert.match((await api('salvarUsuario', { id: adm.usuario.id, admin: false }, adm.sessao)).erro, /administrador ativo/); });
await t('desativar usuário derruba a sessão dele', async () => {
  const l = ok(await api('salvarUsuario', { nome: 'Temp', pin: '9999' }, adm.sessao));
  const tmp = l.find(u => u.nome === 'Temp'); const s = ok(await api('login', { id: tmp.id, pin: '9999' }));
  ok(await api('registrarDispositivo', { token: 'CELULAR-DO-TEMP-abcdefghijkl' }, s.sessao));
  ok(await api('salvarUsuario', { id: tmp.id, ativo: false }, adm.sessao));
  assert.equal((await api('eu', {}, s.sessao)).erro, 'SESSAO');
  assert.equal((await sql`select count(*)::int n from dispositivos where token like 'CELULAR-DO-TEMP%'`)[0].n, 0, 'o celular dele para de receber avisos');
  assert.match((await api('login', { id: tmp.id, pin: '9999' })).erro, /desativado/);
});
await t('remover usuário: apaga o cadastro e a sessão; não remove a si mesmo nem o último admin', async () => {
  const l = ok(await api('salvarUsuario', { nome: 'Sai', pin: '8888' }, adm.sessao));
  const x = l.find(u => u.nome === 'Sai'); const s = ok(await api('login', { id: x.id, pin: '8888' }));
  assert.match((await api('removerUsuario', { id: x.id }, op.sessao)).erro, /administradores/);
  ok(await api('registrarDispositivo', { token: 'CELULAR-DO-SAI-abcdefghijkl' }, s.sessao));
  const depois = ok(await api('removerUsuario', { id: x.id }, adm.sessao));
  assert.ok(!depois.some(u => u.id === x.id)); assert.equal((await api('eu', {}, s.sessao)).erro, 'SESSAO');
  assert.equal((await sql`select count(*)::int n from dispositivos where token like 'CELULAR-DO-SAI%'`)[0].n, 0, 'removido: o celular sai da lista de avisos');
  assert.match((await api('removerUsuario', { id: adm.usuario.id }, adm.sessao)).erro, /próprio usuário/);
  assert.match((await api('removerUsuario', { id: 'nao-existe' }, adm.sessao)).erro, /não encontrado/);
});
await t('Bling: exige credenciais antes de conectar', async () => { assert.match((await api('urlBling', {}, adm.sessao)).erro, /Client ID/); });
await t('Bling: conecta e volta para a tela com o resultado', async () => {
  ok(await api('salvarConfig', { clientId: 'CID', clientSecret: 'SEC' }, adm.sessao));
  const url = ok(await api('urlBling', { volta: 'https://wms.vercel.app/' }, adm.sessao));
  assert.match(url, /^https:\/\/www\.bling\.com\.br\/Api\/v3\/oauth\/authorize\?response_type=code&client_id=CID&state=/);
  const state = url.split('state=')[1];
  const r = await http('GET', '?code=CODE&state=' + state);
  assert.equal(r.status, 302); assert.equal(r.headers.get('Location'), 'https://wms.vercel.app/?bling=ok');
  assert.equal(await cfg('BLING_DEPOSITO'), '9');
  const again = await http('GET', '?code=CODE&state=' + state);
  assert.match((await again.json()).erro, /expirado/, 'state não pode ser reutilizado');
  assert.equal(ok(await api('config', {}, adm.sessao)).blingConectado, true);
});
await t('sincroniza produtos em lotes (com GTIN e estrutura do kit)', async () => {
  let r = ok(await api('sincronizar', {}, adm.sessao)); assert.equal(r.total, 6); assert.equal(r.restantes, 6);
  let voltas = 0; while (!r.fim) { r = ok(await api('sincronizar', { etapa: 'lote' }, adm.sessao)); voltas++; }
  assert.ok(voltas >= 2, 'precisa ter dividido em mais de um lote'); assert.equal(r.feitos, 6);
  const kit = (await sql`select * from produtos where codigo='CXCELHD50'`)[0];
  assert.equal(kit.tipo_estoque, 'V'); assert.deepEqual(kit.componentes, [{ id: '2', q: 50 }]);
  assert.equal((await sql`select valor from produtos where codigo='FPRCEL-HD'`)[0].valor, 2.1, 'usa preço de custo');
  assert.ok(await cfg('ULTIMA_SYNC'));
});
await t('produto novo chega DESLIGADO: não aparece na busca nem na contagem até o admin ligar', async () => {
  assert.equal(ok(await api('buscarProduto', { termo: 'CB-1-CC' }, op.sessao)).length, 0);
  assert.equal(ok(await api('contagemDoDia', {}, op.sessao)).length, 0);
  await sql`delete from config where chave like 'CONTAGEM_%'`;
  assert.match((await api('produtosAdmin', {}, op.sessao)).erro, /administradores/);
  const l = ok(await api('produtosAdmin', {}, adm.sessao)); assert.equal(l.length, 6); assert.ok(l.find(p => p.codigo === 'CXCELHD50').kit);
  const r = ok(await api('marcarProdutos', { ids: l.map(p => p.id), visivel: true }, adm.sessao)); assert.equal(r.visiveis, 6);
  assert.equal(ok(await api('config', {}, adm.sessao)).produtosVisiveis, 6);
});
await t('busca por GTIN bipado, por SKU e por nome', async () => {
  assert.equal(ok(await api('buscarProduto', { termo: '7898976428323' }, op.sessao))[0].codigo, 'CB-1-CC');
  assert.equal(ok(await api('buscarProduto', { termo: 'fprcel-hd' }, op.sessao))[0].codigo, 'FPRCEL-HD');
  assert.equal(ok(await api('buscarProduto', { termo: 'limpa' }, op.sessao)).length, 1);
  const f = ok(await api('buscarProduto', { termo: 'FPRCEL-HD' }, op.sessao))[0]; assert.equal(f.pack.qtd, 50); assert.equal(f.pack.kit, 'CXCELHD50');
  assert.equal(f.nome, 'CAIXA DE PELÍCULA PARA CELULAR TRANSPARENTE 50UN', 'o filme aparece com o nome da caixa');
  // Endereços: a etiqueta da caixa é o código do filme; bipar o filme acha a caixa (e o filme continua na lista)
  assert.deepEqual(ok(await api('buscarProduto', { termo: 'FPRCEL-HD', caixas: true }, op.sessao)).map(x => x.codigo), ['CXCELHD50', 'FPRCEL-HD']);
  // saída/entrada: bipar a caixa acha o filme (um item só, com o nome da caixa); a baixa é em filmes
  const u = ok(await api('buscarProduto', { termo: 'CXCELHD50' }, op.sessao)); assert.deepEqual(u.map(x => x.codigo), ['FPRCEL-HD']);
  const k = ok(await api('buscarProduto', { termo: 'CXCELHD50', caixas: true }, op.sessao))[0]; assert.equal(k.kit, true); assert.equal(k.valor, 105, 'kit vale 50 × custo do filme');
});
const idDe = async c => (await sql`select id from produtos where codigo=${c}`)[0].id;
await t('saída do operador espera aprovação; aprovada, baixa no Bling', async () => {
  const r = ok(await api('saida', { produtoId: await idDe('CB-1-CC'), quantidade: 2, motivo: 'Uso interno' }, op.sessao));
  assert.equal(r.pendente, true); assert.equal(B.saldo[3], 21, 'ainda não mexeu no Bling');
  const p = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'SAIDA'); assert.equal(p.quantidade, 2); assert.equal(p.usuario, 'Eduardo');
  ok(await api('decidir', { id: p.id, aprovar: true }, adm.sessao));
  assert.equal(ok(await api('pendentes', {}, adm.sessao)).filter(x => x.tipo !== 'CONTAGEM').length, 0);
  assert.equal(B.saldo[3], 19); const l = B.lancamentos.at(-1);
  assert.equal(l.operacao, 'S'); assert.match(l.observacoes, /Uso interno · Eduardo/);
});
await t('saída de KIT cai nos componentes (2 caixas = 100 filmes)', async () => {
  ok(await api('saida', { produtoId: await idDe('CXCELHD50'), quantidade: 2, motivo: 'Demonstração' }, adm.sessao));
  assert.equal(B.saldo[2], 23530);
  const r = ok(await api('saida', { produtoId: await idDe('CB-1-CC'), quantidade: 1, motivo: 'Uso interno' }, op.sessao));
  const p = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'SAIDA'); ok(await api('decidir', { id: p.id, aprovar: false }, adm.sessao));
  assert.equal(B.saldo[3], 19, 'recusada não baixa'); void r;
});
await t('motivo "Outro" exige observação; quantidade inválida barrada', async () => {
  const id = await idDe('CB-1-CC');
  assert.match((await api('saida', { produtoId: id, quantidade: 1, motivo: 'Outro' }, op.sessao)).erro, /Explique/);
  assert.match((await api('saida', { produtoId: id, quantidade: 0, motivo: 'Uso interno' }, op.sessao)).erro, /inválida/);
});
await t('histórico do operador (com data)', async () => {
  const h = ok(await api('minhasSaidas', {}, op.sessao)); assert.equal(h.length, 2); assert.equal(h[0].status, 'RECUSADO'); assert.equal(h[1].status, 'OK');
  assert.ok(!isNaN(new Date(h[0].data)), 'data chega como texto válido'); assert.equal(typeof h[0].quantidade, 'number');
});
await t('quem lançou cancela a saída/entrada que espera aprovação; repetida ganha aviso; aprovada não cancela', async () => {
  const id = await idDe('CB-1-CC'), saldo0 = B.saldo[3];
  await sql`update movimentos set status='RECUSADO' where status='PENDENTE'`; // começa sem nada esperando
  ok(await api('saida', { produtoId: id, quantidade: 3, motivo: 'Uso interno' }, op.sessao));
  ok(await api('saida', { produtoId: id, quantidade: 1, motivo: 'Uso interno' }, op.sessao)); // errou e lançou de novo
  let pend = ok(await api('pendentes', {}, adm.sessao)).filter(x => x.tipo === 'SAIDA');
  assert.equal(pend.length, 2); assert.ok(pend.every(x => x.repetida), 'duas do mesmo produto, mesma pessoa, mesmo dia: "parece repetida"');
  const h = ok(await api('minhasSaidas', { limite: 5 }, op.sessao)), errada = h.find(m => m.status === 'PENDENTE' && Number(m.quantidade) === 3);
  assert.ok(errada && errada.id, 'o histórico traz o id para cancelar');
  ok(await api('cancelarMov', { id: errada.id }, op.sessao));
  assert.match((await api('cancelarMov', { id: errada.id }, op.sessao)).erro, /já foi cancelado/);
  const m = (await sql`select status, resolvido_por, resolvido_em from movimentos where id=${errada.id}`)[0];
  assert.equal(m.status, 'CANCELADO'); assert.equal(m.resolvido_por, 'Eduardo'); assert.ok(m.resolvido_em, 'com quem e quando');
  pend = ok(await api('pendentes', {}, adm.sessao)).filter(x => x.tipo === 'SAIDA');
  assert.equal(pend.length, 1, 'cancelada sai de Aprovações'); assert.ok(!pend[0].repetida);
  assert.match((await api('decidir', { id: 'M' + errada.id, aprovar: true }, adm.sessao)).erro, /já foi decidido/, 'cancelada não pode ser aprovada');
  assert.equal(ok(await api('minhasSaidas', { limite: 5 }, op.sessao)).find(x => x.id === errada.id).status, 'CANCELADO', 'aparece no histórico como cancelada');
  // aprovada (foi para o Bling): não cancela mais
  ok(await api('decidir', { id: pend[0].id, aprovar: true }, adm.sessao)); assert.equal(B.saldo[3], saldo0 - 1);
  assert.match((await api('cancelarMov', { id: pend[0].id }, op.sessao)).erro, /já foi aprovado/);
  // a pendente de outra pessoa: só um administrador cancela
  ok(await api('saida', { produtoId: id, quantidade: 1, motivo: 'Uso interno' }, adm.sessao)); // admin lança direto (não fica pendente)
  assert.equal(ok(await api('entrada', { produtoId: id, quantidade: 2, motivo: 'Devolução de cliente' }, op.sessao)).pendente, true);
  const ent = (await sql`select id from movimentos where tipo='ENTRADA' and status='PENDENTE' and usuario='Eduardo' order by id desc limit 1`)[0];
  await sql`update movimentos set usuario='Outro' where id=${ent.id}`;
  assert.match((await api('cancelarMov', { id: ent.id }, op.sessao)).erro, /Só quem lançou/);
  ok(await api('cancelarMov', { id: 'M' + ent.id }, adm.sessao));
  assert.equal(B.saldo[3], saldo0 - 2, 'cancelar não mexe no Bling');
  B.saldo[3] = saldo0; await sql`update movimentos set status='RECUSADO' where status='PENDENTE'`; // volta o Bling simulado como estava (os testes seguintes contam com ele)
});
await t('brinde do Checkout: token, mapa, quantidade, idempotente', async () => {
  await sql`insert into config(chave, valor) values('EXTENSAO_LIGADA', '1') on conflict (chave) do update set valor='1'`; // a porta da extensão (aposentada) fica fechada por padrão
  ok(await api('salvarBrindes', { lista: [{ texto: 'Plaquinha', codigo: 'PLAQUINHA', quantidade: 1 }, { texto: 'Kit carregador', codigo: 'CB-1-CC', quantidade: 1 }] }, adm.sessao));
  assert.equal((await (await http('GET', '?action=brinde&token=errado')).json()).ok, false);
  const tok = await cfg('TOKEN_EXTENSAO'); // criado na 1ª chamada externa (a tela não mostra mais)
  assert.equal((await (await http('GET', '?action=ping&token=' + tok)).json()).app, 'wms');
  const qs = '?' + new URLSearchParams({ action: 'brinde', token: tok, pedido: '10321', cliente: 'CBA LTDA', texto: '2x Plaquinha, Kit carregador + Caneta' });
  const [r, r2] = await Promise.all([http('GET', qs).then(x => x.json()), http('GET', qs).then(x => x.json())]); // clique duplo
  const real = r.repetido ? r2 : r, dup = r.repetido ? r : r2;
  assert.equal(real.ok, true); assert.deepEqual(real.baixados, ['2× PLAQUINHA', '1× CB-1-CC']); assert.deepEqual(real.semMapa, ['Caneta']);
  assert.equal(dup.repetido, true, 'dois cliques ao mesmo tempo baixam uma vez só');
  assert.equal(B.saldo[4], 298); assert.equal(B.saldo[3], 18);
  const q = await wms.interpretarBrinde('Plaquinha x3; Kit carregador 2un');
  assert.deepEqual(q.itens.map(i => i.quantidade), [3, 2]);
});
await t('extensão aposentada (29/12/2026): sem EXTENSAO_LIGADA a porta não responde, nem com o token certo', async () => {
  const tok = await cfg('TOKEN_EXTENSAO'), antes = (await sql`select count(*)::int n from movimentos where tipo='BRINDE'`)[0].n;
  await sql`delete from config where chave='EXTENSAO_LIGADA'`;
  try {
    for (const a of ['ping', 'brinde', 'separacao']) {
      const r = await (await http('GET', '?' + new URLSearchParams({ action: a, token: tok, pedido: '77001', cliente: 'Fulano', texto: '1x Plaquinha' }))).json();
      assert.equal(r.ok, false, a); assert.match(r.erro, /aposentada/, a);
    }
    assert.equal((await sql`select count(*)::int n from movimentos where tipo='BRINDE'`)[0].n, antes, 'nada foi baixado');
  } finally { await sql`insert into config(chave, valor) values('EXTENSAO_LIGADA', '1') on conflict (chave) do update set valor='1'`; }
  assert.equal((await (await http('GET', '?action=ping&token=' + tok)).json()).app, 'wms', 'ligada de novo, responde');
});
await t('contagem do dia: só produtos com estoque próprio, nunca kit', async () => {
  const l = ok(await api('contagemDoDia', {}, op.sessao));
  assert.ok(l.length >= 3 && !l.some(x => x.codigo === 'CXCELHD50'));
  assert.ok(!l.some(x => !x.codigo), 'produto sem SKU não entra na contagem');
  assert.deepEqual(ok(await api('contagemDoDia', {}, adm.sessao)).map(x => x.codigo), l.map(x => x.codigo), 'mesma lista para todos');
  const fh = l.find(x => x.codigo === 'FPRCEL-HD'); assert.equal(fh.pack.qtd, 50); assert.equal(fh.pack.kit, 'CXCELHD50');
  assert.equal(fh.nome, 'CAIXA DE PELÍCULA PARA CELULAR TRANSPARENTE 50UN', 'na contagem o filme aparece como a caixa (conta em caixas)');
});
await t('contagem que bate', async () => { assert.equal(ok(await api('registrarContagem', { codigo: 'LIMPATELA250', contado: 125 }, op.sessao)).status, 'OK'); });
await t('diferença pequena também vai para aprovação (nada é ajustado sozinho)', async () => {
  const r = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: 17 }, op.sessao));
  assert.equal(r.status, 'PENDENTE'); assert.equal(r.diferenca, -1); assert.equal(B.saldo[3], 18, 'Bling não muda antes da aprovação');
  const p = ok(await api('pendentes', {}, adm.sessao)); assert.equal(p.length, 1);
  ok(await api('decidir', { id: p[0].id, aprovar: true }, adm.sessao)); assert.equal(B.saldo[3], 17);
});
await t('diferença grande = pendente; tela de aprovações abre; aprovação aplica a DIFERENÇA', async () => {
  const r = ok(await api('registrarContagem', { codigo: 'FPRCEL-HD', contado: 23400 }, op.sessao));
  assert.equal(r.status, 'PENDENTE'); assert.equal(r.diferenca, -130);
  B.saldo[2] -= 50; // venda acontece antes da aprovação
  const pend = ok(await api('pendentes', {}, adm.sessao)); assert.equal(pend.length, 1);
  assert.ok(pend[0].data && pend[0].saldoBling === 23530 && pend[0].valorDif === -273, 'campos da tela de aprovação');
  ok(await api('decidir', { id: pend[0].id, aprovar: true }, adm.sessao));
  assert.equal(B.saldo[2], 23530 - 50 - 130, 'venda no meio do caminho não é apagada');
  assert.match((await api('decidir', { id: pend[0].id, aprovar: true }, adm.sessao)).erro, /já foi decidida/);
  const l = ok(await api('contagemDoDia', {}, op.sessao)); assert.equal(l.find(x => x.codigo === 'FPRCEL-HD').feito, true);
});
await t('rejeitar contagem', async () => {
  ok(await api('registrarContagem', { codigo: 'PLAQUINHA', contado: 100 }, op.sessao));
  const p = ok(await api('pendentes', {}, adm.sessao)); ok(await api('decidir', { id: p[0].id, aprovar: false }, adm.sessao));
  assert.equal(B.saldo[4], 298); assert.equal(ok(await api('pendentes', {}, adm.sessao)).length, 0);
  assert.equal((await sql`select status from contagens where id=${p[0].id}`)[0].status, 'REJEITADO');
});
await t('recontar: o produto recusado vai para o topo da lista do dia seguinte até ser contado de novo', async () => {
  // PLAQUINHA foi recusada no teste anterior; os outros estão há mais tempo sem contar (iriam antes dela)
  await sql`update produtos set ultima_contagem=now() - interval '30 days' where codigo<>'PLAQUINHA'`;
  await sql`update config set valor='1' where chave='CONTAGEM_DIA'`; await sql`insert into config(chave, valor) values('CONTAGEM_DIA','1') on conflict (chave) do update set valor='1'`;
  await sql`update contagens set id='2000-01-01-' || substr(id, 12), data=data - interval '1 day' where codigo='PLAQUINHA'`; // "ontem"
  await sql`delete from config where chave like 'CONTAGEM_2%'`;
  let l = ok(await api('contagemDoDia', {}, op.sessao));
  assert.deepEqual(l.map(x => [x.codigo, x.recontar]), [['PLAQUINHA', true]], 'recusado entra primeiro, marcado como recontagem');
  ok(await api('registrarContagem', { codigo: 'PLAQUINHA', contado: 298 }, op.sessao));
  await sql`delete from config where chave like 'CONTAGEM_2%'`;
  l = ok(await api('contagemDoDia', {}, op.sessao));
  assert.ok(!l.some(x => x.codigo === 'PLAQUINHA'), 'contado de novo: volta para a fila normal');
  await sql`delete from config where chave in ('CONTAGEM_DIA') or chave like 'CONTAGEM_2%'`;
});
await t('histórico de saídas: admin vê de todos, operador só as suas, sem ajustes de contagem', async () => {
  const h = ok(await api('minhasSaidas', { limite: 50 }, adm.sessao));
  assert.ok(h.length >= 2 && h.every(m => ['SAIDA', 'BRINDE'].includes(m.tipo)) && h.some(m => m.usuario === 'Eduardo'));
  assert.ok(ok(await api('minhasSaidas', { minhas: true }, adm.sessao)).every(m => m.usuario === adm.usuario.nome));
  assert.ok(ok(await api('minhasSaidas', {}, op.sessao)).every(m => m.usuario === 'Eduardo'));
});
await t('token do Bling expirado é renovado uma vez só (chamadas simultâneas)', async () => {
  await sql`update config set valor='0' where chave='BLING_EXPIRA'`; const antes = await cfg('BLING_ACCESS');
  const tokensAntes = B.calls;
  await Promise.all([1, 2, 3].map(() => api('registrarContagem', { codigo: 'LIMPATELA250', contado: 125 }, op.sessao)));
  assert.notEqual(await cfg('BLING_ACCESS'), antes);
  assert.ok(B.calls - tokensAntes < 12, 'não renovou várias vezes');
});
await t('erro do Bling vira mensagem e fica registrado', async () => {
  B.falharEstoque = true;
  const r = await api('saida', { produtoId: await idDe('CB-1-CC'), quantidade: 1, motivo: 'Uso interno' }, adm.sessao);
  B.falharEstoque = false;
  assert.match(r.erro, /Saldo insuficiente no Bling: tentou tirar 1 de CB-1-CC, mas o Bling tem agora \d+ no depósito do WMS/, 'explica o saldo de agora');
  assert.equal((await sql`select status from movimentos order by id desc limit 1`)[0].status, 'ERRO');
  // unidades reservadas para pedidos de venda em aberto: a mensagem mostra quantas estão livres
  B.falharEstoque = true; B.reservado = { 3: 5 };
  const r2 = await api('saida', { produtoId: await idDe('CB-1-CC'), quantidade: 2, motivo: 'Uso interno' }, adm.sessao);
  B.falharEstoque = false; B.reservado = {};
  assert.match(r2.erro, /5 reservados para pedidos de venda em aberto; livres: \d+/);
});
await t('produto apagado no Bling some da cópia local na próxima sincronização', async () => {
  delete B.produtos[5];
  let r = ok(await api('sincronizar', {}, adm.sessao)); while (!r.fim) r = ok(await api('sincronizar', { etapa: 'lote' }, adm.sessao));
  assert.equal((await sql`select count(*)::int n from produtos`)[0].n, 5);
  assert.ok((await sql`select ultima_contagem from produtos where codigo='CB-1-CC'`)[0].ultima_contagem, 'mantém a data da última contagem');
});
await t('sincronizar de novo mantém o que está ligado; desligar tira da lista do dia', async () => {
  let r = ok(await api('sincronizar', {}, adm.sessao)); while (!r.fim) r = ok(await api('sincronizar', { etapa: 'lote' }, adm.sessao));
  assert.equal(ok(await api('config', {}, adm.sessao)).produtosVisiveis, 5);
  await sql`delete from config where chave like 'CONTAGEM_%'`;
  const antes = ok(await api('contagemDoDia', {}, op.sessao)).map(x => x.codigo);
  const pl = (await sql`select id from produtos where codigo='PLAQUINHA'`)[0].id;
  ok(await api('marcarProdutos', { ids: [pl], visivel: false }, adm.sessao));
  const depois = ok(await api('contagemDoDia', {}, op.sessao)).map(x => x.codigo);
  assert.ok(antes.includes('PLAQUINHA') && depois.includes('PLAQUINHA'), 'já contado hoje continua aparecendo como feito');
  assert.equal(ok(await api('buscarProduto', { termo: 'PLAQUINHA' }, op.sessao)).length, 0);
  const brinde = await wms.interpretarBrinde('Plaquinha'); assert.equal(brinde.itens[0].codigo, 'PLAQUINHA', 'brinde continua funcionando mesmo desligado');
});
// ----------------------------------------------------------------- Fase 2: endereçamento
const pid = async c => (await sql`select id from produtos where codigo=${c}`)[0].id;
await t('endereço: entende vários jeitos de escrever', async () => {
  for (const s of ['R1-LA-P2-3', 'r1 la p2 3', 'R1LAP23', 'R1.LA.P2.3', ' R01-LA-P02-3 ']) assert.equal(wms.lerEndereco(s).codigo, 'R1-LA-P2-3', s);
  assert.equal(wms.lerEndereco('R2-LB-P12-1').codigo, 'R2-LB-P12-1');
  for (const s of ['R1-LC-P2-3', 'R0-LA-P1-1', 'R1-LA-P1', 'FPRCEL-HD', '7898996378868']) assert.equal(wms.lerEndereco(s), null, s);
});
await t('endereço: só admin cria; criar de novo não duplica', async () => {
  assert.match((await api('gerarEnderecos', { rua: 1, profundidades: 2, niveis: 3 }, op.sessao)).erro, /administradores/);
  assert.equal(ok(await api('gerarEnderecos', { rua: 1, profundidades: 2, niveis: 3 }, adm.sessao)).criados, 12);
  const r = ok(await api('gerarEnderecos', { rua: 1, profundidades: 3, niveis: 3, lados: ['LA'] }, adm.sessao));
  assert.equal(r.criados, 3, 'só a prateleira 3 do lado A é nova'); assert.equal(r.lista.length, 15);
  assert.deepEqual(r.lista.slice(0, 4).map(e => e.codigo), ['R1-LA-P1-1', 'R1-LA-P1-2', 'R1-LA-P1-3', 'R1-LB-P1-1'], 'ordem do caminho');
  assert.match((await api('gerarEnderecos', { rua: 1, profundidades: 2, niveis: 3, lados: ['LC'] }, adm.sessao)).erro, /LA .*LB/);
});
await t('endereço: operador guarda produto; o primeiro vira principal, os outros são reserva', async () => {
  const hd = await pid('FPRCEL-HD');
  let r = ok(await api('vincularEndereco', { produtoId: hd, endereco: 'r1 lb p2 3' }, op.sessao));
  assert.deepEqual(r.enderecos.map(e => [e.codigo, e.principal]), [['R1-LB-P2-3', true]]);
  r = ok(await api('vincularEndereco', { produtoId: hd, endereco: 'R1-LA-P1-1' }, op.sessao));
  assert.deepEqual(r.enderecos.map(e => [e.codigo, e.principal]), [['R1-LB-P2-3', true], ['R1-LA-P1-1', false]]);
  r = ok(await api('vincularEndereco', { produtoId: hd, endereco: 'R1-LA-P1-1', principal: true }, op.sessao));
  assert.deepEqual(r.enderecos.map(e => [e.codigo, e.principal]), [['R1-LA-P1-1', true], ['R1-LB-P2-3', false]], 'troca o principal, nunca fica com dois');
  const b = ok(await api('buscarProduto', { termo: '7898996378868' }, op.sessao));
  assert.equal(b[0].enderecos[0].codigo, 'R1-LA-P1-1', 'a busca mostra onde fica');
  assert.match((await api('vincularEndereco', { produtoId: hd, endereco: 'R9-LA-P1-1' }, op.sessao)).erro, /não está cadastrado/);
  assert.match((await api('vincularEndereco', { produtoId: hd, endereco: 'prateleira 3' }, op.sessao)).erro, /inválido/);
});
await t('endereço: conteúdo, excluir só vazio e tirar o principal promove o próximo', async () => {
  const hd = await pid('FPRCEL-HD'), cb = await pid('CB-1-CC');
  // 2º produto na prateleira: sem a posição, recusa na hora (antes guardava "inteira" e a separação travava depois)
  assert.match((await api('vincularEndereco', { produtoId: cb, endereco: 'R1-LA-P1-1' }, op.sessao)).erro, /já tem FPRCEL-HD: escolha em que posição CB-1-CC fica .R1-LA-P1-1A, R1-LA-P1-1B./);
  ok(await api('vincularEndereco', { produtoId: cb, endereco: 'R1-LA-P1-1A' }, op.sessao));
  assert.deepEqual(ok(await api('conteudoEndereco', { endereco: 'R1-LA-P1-1' }, op.sessao)).produtos.map(p => [p.codigo, p.metade]), [['CB-1-CC', 'A'], ['FPRCEL-HD', 'B']], 'quem já estava lá foi para a outra metade');
  const c = ok(await api('conteudoEndereco', { endereco: 'R1-LA-P1-1' }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.principal]), [['CB-1-CC', true], ['FPRCEL-HD', true]]);
  assert.deepEqual(c.produtos.find(p => p.codigo === 'FPRCEL-HD').outros.map(o => o.codigo), ['R1-LB-P2-3']);
  assert.match((await api('excluirEndereco', { endereco: 'R1-LA-P1-1' }, adm.sessao)).erro, /Tire os 2/);
  const r = ok(await api('desvincularEndereco', { produtoId: hd, endereco: 'R1-LA-P1-1' }, op.sessao));
  assert.deepEqual(r.enderecos.map(e => [e.codigo, e.principal]), [['R1-LB-P2-3', true]]);
  assert.equal(ok(await api('excluirEndereco', { endereco: 'R1-LA-P3-3' }, adm.sessao)).length, 14);
  assert.deepEqual(ok(await api('semEndereco', {}, op.sessao)).map(p => p.codigo).includes('CB-1-CC'), false);
});
await t('contagem do dia segue o caminho pelos endereços; sem endereço fica no fim', async () => {
  await sql`delete from config where chave like 'CONTAGEM_%'`;
  const l = ok(await api('contagemDoDia', {}, op.sessao));
  const comEnd = l.filter(x => x.enderecos.length).map(x => [x.codigo, x.enderecos[0].codigo]);
  assert.deepEqual(comEnd, [['CB-1-CC', 'R1-LA-P1-1'], ['FPRCEL-HD', 'R1-LB-P2-3']]);
  // tira o endereço do CB-1-CC: ele passa para o fim da lista
  const cb = await pid('CB-1-CC');
  ok(await api('desvincularEndereco', { produtoId: cb, endereco: 'R1-LA-P1-1' }, op.sessao));
  assert.deepEqual(ok(await api('contagemDoDia', {}, op.sessao)).map(x => x.codigo), ['FPRCEL-HD', 'CB-1-CC'], 'sem endereço vai para o fim');
  ok(await api('vincularEndereco', { produtoId: cb, endereco: 'R1-LA-P1-1' }, op.sessao));
});
await t('endereço: metade esquerda/direita; o outro produto vai para a metade oposta', async () => {
  const cb = await pid('CB-1-CC'), lp = await pid('PLAQUINHA');
  ok(await api('vincularEndereco', { produtoId: lp, endereco: 'R1-LA-P1-1B' }, op.sessao));
  let c = ok(await api('metadeEndereco', { produtoId: cb, endereco: 'R1-LA-P1-1', metade: 'E' }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.metade]).sort(), [['CB-1-CC', 'A'], ['PLAQUINHA', 'B']]);
  c = ok(await api('metadeEndereco', { produtoId: lp, endereco: 'R1-LA-P1-1', metade: 'E' }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.metade]).sort(), [['CB-1-CC', 'B'], ['PLAQUINHA', 'A']], 'troca de lado');
  const l = ok(await api('contagemDoDia', {}, op.sessao)).find(x => x.codigo === 'CB-1-CC');
  assert.equal(l.enderecos[0].metade, 'B', 'a metade aparece junto do endereço');
  const et = ok(await api('etiquetas', { rua: 1 }, op.sessao)).find(x => x.codigo === 'R1-LA-P1-1');
  assert.deepEqual(et.produtos.map(p => [p.codigo, p.metade]), [['PLAQUINHA', 'A'], ['CB-1-CC', 'B']], 'A antes da B');
  assert.match((await api('metadeEndereco', { produtoId: lp, endereco: 'R1-LA-P2-1', metade: 'E' }, op.sessao)).erro, /não está guardado/);
  c = ok(await api('metadeEndereco', { produtoId: lp, endereco: 'R1-LA-P1-1', metade: '' }, op.sessao));
  assert.deepEqual(c.produtos.map(p => p.metade), ['', ''], 'inteira de novo: os dois voltam a ocupar tudo');
  ok(await api('desvincularEndereco', { produtoId: lp, endereco: 'R1-LA-P1-1' }, op.sessao));
  // histórico do endereço: guardou, posições e tirou, com quem fez (mais novo primeiro)
  const h = ok(await api('historicoEndereco', { endereco: 'R1-LA-P1-1' }, op.sessao));
  assert.equal(h[0].acao, 'TIROU'); assert.equal(h[0].codigo, 'PLAQUINHA'); assert.ok(h[0].usuario);
  assert.ok(h.some(x => x.acao === 'POSICAO' && /posição A/.test(x.obs)), 'a troca de posição fica registrada');
  assert.ok(h.some(x => x.acao === 'GUARDOU'), 'o guardar fica registrado');
  assert.ok(ok(await api('historicoEndereco', { produtoId: lp }, op.sessao)).every(x => x.codigo === 'PLAQUINHA'), 'filtra pelo produto');
});
await t('endereço com até 8 posições (A a H): só o admin muda, cada posição é de um produto só', async () => {
  const cb = await pid('CB-1-CC'), lp = await pid('PLAQUINHA'), lt = await pid('FPRCEL-HD');
  const X = (await sql`select e.codigo from enderecos e where not exists (select 1 from produto_enderecos pe where pe.endereco = e.codigo) order by e.codigo limit 1`)[0].codigo;
  assert.match((await api('posicoesEndereco', { endereco: X, posicoes: 8 }, op.sessao)).erro, /administrador|permiss/i);
  assert.match((await api('metadeEndereco', { produtoId: cb, endereco: 'R1-LA-P1-1', posicao: 'C' }, op.sessao)).erro, /Posição inválida|não está guardado/);
  assert.equal(ok(await api('posicoesEndereco', { endereco: X, posicoes: 8 }, adm.sessao)).posicoes, 8);
  ok(await api('vincularEndereco', { produtoId: cb, endereco: X + 'G' }, op.sessao));
  ok(await api('vincularEndereco', { produtoId: lp, endereco: X + 'C' }, op.sessao));
  let c = ok(await api('conteudoEndereco', { endereco: X }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.metade]).sort(), [['CB-1-CC', 'G'], ['PLAQUINHA', 'C']], 'a etiqueta com letra guarda na posição');
  assert.match((await api('vincularEndereco', { produtoId: lt, endereco: X }, op.sessao)).erro, /escolha em que posição FPRCEL-HD fica/, 'sem posição: recusa');
  assert.match((await api('vincularEndereco', { produtoId: lt, endereco: X + 'C' }, op.sessao)).erro, /posição C .* já é de PLAQUINHA/, 'posição ocupada: recusa');
  ok(await api('vincularEndereco', { produtoId: lt, endereco: X + 'A' }, op.sessao));
  c = ok(await api('metadeEndereco', { produtoId: lt, endereco: X, posicao: 'G' }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.metade]).sort(), [['CB-1-CC', 'A'], ['FPRCEL-HD', 'G'], ['PLAQUINHA', 'C']], 'quem estava na G troca com a antiga posição de quem chegou');
  assert.match((await api('metadeEndereco', { produtoId: cb, endereco: X, posicao: 'Z' }, op.sessao)).erro, /inválida|Posição/);
  assert.match((await api('posicoesEndereco', { endereco: X, posicoes: 2 }, adm.sessao)).erro, /Tire antes da posição/);
  assert.equal(ok(await api('etiquetas', { rua: 1 }, op.sessao)).find(x => x.codigo === X).posicoes, 8, 'as etiquetas sabem quantas posições imprimir');
  const e = ok(await api('enderecos', {}, op.sessao)).find(x => x.codigo === X);
  assert.equal(e.posicoes, 8); assert.equal(e.metades, 'ACG');
  for (const id of [cb, lp, lt]) ok(await api('desvincularEndereco', { produtoId: id, endereco: X }, op.sessao));
  assert.equal(ok(await api('posicoesEndereco', { endereco: X, posicoes: 2 }, adm.sessao)).posicoes, 2);
});
await t('guardar o 2º produto: escolhe a posição dele e a de quem já estava lá; prateleira cheia recusa na hora', async () => {
  const cb = await pid('CB-1-CC'), lp = await pid('PLAQUINHA'), lt = await pid('FPRCEL-HD'), lm = await pid('CXCELHD50');
  const Y = (await sql`select e.codigo from enderecos e where not exists (select 1 from produto_enderecos pe where pe.endereco = e.codigo) order by e.codigo desc limit 1`)[0].codigo;
  ok(await api('posicoesEndereco', { endereco: Y, posicoes: 3 }, adm.sessao));
  ok(await api('vincularEndereco', { produtoId: cb, endereco: Y }, op.sessao)); // vazia: guarda inteira
  // 3 posições e quem estava lá sem posição: precisa dizer onde ele está
  assert.match((await api('vincularEndereco', { produtoId: lp, endereco: Y + 'A' }, op.sessao)).erro, /CB-1-CC já estava em .* sem posição/);
  assert.match((await api('vincularEndereco', { produtoId: lp, endereco: Y + 'A', outrosPos: { [cb]: 'A' } }, op.sessao)).erro, /não está livre/);
  ok(await api('vincularEndereco', { produtoId: lp, endereco: Y + 'A', outrosPos: { [cb]: 'C' } }, op.sessao));
  let c = ok(await api('conteudoEndereco', { endereco: Y }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.metade]).sort(), [['CB-1-CC', 'C'], ['PLAQUINHA', 'A']]);
  assert.ok(ok(await api('historicoEndereco', { endereco: Y }, op.sessao)).some(x => x.acao === 'POSICAO' && x.codigo === 'CB-1-CC' && /posição C/.test(x.obs)), 'a posição de quem já estava fica registrada');
  ok(await api('vincularEndereco', { produtoId: lt, endereco: Y + 'B' }, op.sessao));
  assert.match((await api('vincularEndereco', { produtoId: lm, endereco: Y + 'B' }, op.sessao)).erro, /está cheia: já tem 3 produtos/, 'cheia: recusa na hora');
  // o mesmo produto de novo (mudar quantidade, principal) não pergunta nada
  ok(await api('vincularEndereco', { produtoId: lt, endereco: Y, quantidade: 5 }, op.sessao));
  // 2 posições: quem estava lá sem posição vai para a outra sozinho
  ok(await api('posicoesEndereco', { endereco: Y, posicoes: 3 }, adm.sessao));
  for (const id of [cb, lp, lt]) ok(await api('desvincularEndereco', { produtoId: id, endereco: Y }, op.sessao));
  ok(await api('posicoesEndereco', { endereco: Y, posicoes: 2 }, adm.sessao));
  ok(await api('vincularEndereco', { produtoId: cb, endereco: Y }, op.sessao));
  ok(await api('vincularEndereco', { produtoId: lp, endereco: Y + 'B' }, op.sessao));
  c = ok(await api('conteudoEndereco', { endereco: Y }, op.sessao));
  assert.deepEqual(c.produtos.map(p => [p.codigo, p.metade]).sort(), [['CB-1-CC', 'A'], ['PLAQUINHA', 'B']]);
  assert.match((await api('vincularEndereco', { produtoId: lt, endereco: Y + 'A' }, op.sessao)).erro, /está cheia/);
  for (const id of [cb, lp]) ok(await api('desvincularEndereco', { produtoId: id, endereco: Y }, op.sessao));
});
await t('separação: sem permissão de pedidos no Bling, explica o que fazer', async () => {
  B.semPermissaoPedidos = true;
  assert.match((await api('situacoesVenda', {}, adm.sessao)).erro, /Pedidos de Venda/);
  B.semPermissaoPedidos = false;
  assert.match((await api('separacao', { atualizar: true }, op.sessao)).erro, /situações do Bling/, 'sem situação escolhida ainda');
  B.semPermissaoSituacoes = true; // só o escopo de ler pedidos: usa as situações padrão + as dos pedidos recentes
  const ss = ok(await api('situacoesVenda', {}, adm.sessao));
  assert.deepEqual(ss.map(x => x.nome), ['Em aberto', 'Atendido', 'Cancelado', 'Em andamento', 'Venda Agenciada', 'Em digitação', 'Verificado']);
  await sql`insert into config(chave, valor) values ('SEP_NOMES', '{"382716": "Em separação"}')`;
  assert.ok(ok(await api('situacoesVenda', {}, adm.sessao)).some(x => x.id === '382716' && x.nome === 'Em separação'), 'nomes da conta');
  B.semPermissaoSituacoes = false;
});
await t('separação: admin escolhe as situações; puxa só os pedidos delas e abre o kit em componentes', async () => {
  assert.match((await api('salvarSituacoes', { ids: ['6'] }, op.sessao)).erro, /administradores/);
  const ss = ok(await api('salvarSituacoes', { ids: ['6'] }, adm.sessao));
  assert.deepEqual(ss.filter(x => x.escolhida).map(x => x.nome), ['Em aberto']);
  const l = ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.deepEqual(l.pedidos.map(p => p.numero).sort(), ['1001', '1002'], 'o pedido atendido não entra');
  assert.match(B.ultimaListaPedidos, /idsSituacoes\[\]=6&dataInicial=/, '"Em aberto" (em andamento) também tem prazo, maior');
  B.listasPedidos = [];
  ok(await api('salvarSituacoes', { ids: ['6', '9'] }, adm.sessao)); ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.ok(B.listasPedidos.some(p => /idsSituacoes\[\]=9&dataInicial=\d{4}-\d{2}-\d{2}/.test(p)), '"Atendido" só dos últimos dias');
  const d15 = new Date(Date.now() - 15 * 86400000).toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  assert.ok(B.listasPedidos.some(p => p.endsWith('idsSituacoes[]=6&dataInicial=' + d15)), 'em andamento: 15 dias, em consulta separada');
  ok(await api('salvarSituacoes', { ids: ['6'] }, adm.sessao));
  const p = ok(await api('abrirSeparacao', { pedidoId: '501' }, op.sessao));
  assert.equal(p.status, 'ABERTO', 'abrir só para olhar não prende o pedido');
  assert.deepEqual((await sql`select usuario, iniciado_em from separacoes where pedido_id='501'`).map(r => [r.usuario, r.iniciado_em]), [['', null]]);
  assert.equal(p.transportadora, 'Correios · SEDEX', 'transportadora e serviço do Bling');
  assert.equal(l.pedidos.find(x => x.id === '502').transportadora, '', 'sem transporte no Bling e sem planilha: vazio');
  assert.deepEqual(p.linhas.map(x => [x.codigo, x.qtd]), [['CB-1-CC', 2], ['CXCELHD50', 1]], 'caixa de película aparece como caixa (não vira 50 filmes); ordem do caminho');
  const cx = p.linhas.find(x => x.codigo === 'CXCELHD50');
  assert.equal(cx.porCaixa, 50); assert.equal(cx.filme, 'FPRCEL-HD');
  assert.ok(cx.enderecos.length && cx.endProduto, 'caixa sem endereço próprio usa o endereço do filme');
  assert.deepEqual(p.vendidos.map(x => [x.codigo, x.qtd]), [['CXCELHD50', 1], ['CB-1-CC', 2]], 'guarda os itens como vendidos (para a caixa de envio)');
});
await t('separação: só aceita a etiqueta do endereço certo e o produto certo (metade avisada)', async () => {
  const p = ok(await api('abrirSeparacao', { pedidoId: '501' }, op.sessao)), cabo = p.linhas.find(x => x.codigo === 'CB-1-CC');
  const plq = await pid('PLAQUINHA');
  ok(await api('vincularEndereco', { produtoId: plq, endereco: 'R1-LA-P1-1B' }, op.sessao));
  ok(await api('metadeEndereco', { produtoId: cabo.produtoId, endereco: 'R1-LA-P1-1', metade: 'E' }, op.sessao));
  const sep = d => api('separarLinha', { pedidoId: '501', chave: cabo.chave, qtd: 2, ...d }, op.sessao);
  assert.match((await sep({ endereco: '', produto: 'CB-1-CC' })).erro, /Bipe a etiqueta/);
  assert.match((await sep({ endereco: 'R1-LB-P2-3', produto: 'CB-1-CC' })).erro, /não é o endereço de CB-1-CC.*R1-LA-P1-1/);
  assert.match((await sep({ endereco: 'R1-LA-P1-1' })).erro, /dividida: bipe a etiqueta R1-LA-P1-1A/, 'prateleira dividida exige a etiqueta da posição');
  assert.match((await sep({ endereco: 'R1-LA-P1-1B' })).erro, /dividida: bipe a etiqueta R1-LA-P1-1A/, 'a outra posição não serve');
  assert.match((await sep({ endereco: 'R1-LA-P1-1A', produto: 'PLAQUINHA' })).erro, /Esse é o PLAQUINHA.*posição R1-LA-P1-1A/);
  assert.match((await sep({ endereco: 'R1-LA-P1-1A', produto: 'CB-1-CC', qtd: 3 })).erro, /de 0 a 2/);
  const r = ok(await sep({ endereco: 'r1 la p1 1a' }));
  assert.equal(r.linhas.find(x => x.codigo === 'CB-1-CC').separado, 2, 'basta a etiqueta da posição (escrita de outro jeito também vale)');
  ok(await sep({ endereco: 'R1-LA-P1-1A', produto: '7898976428323' })); // se bipar o produto também, confere (GTIN vale)
  ok(await api('desvincularEndereco', { produtoId: plq, endereco: 'R1-LA-P1-1' }, op.sessao));
  ok(await api('metadeEndereco', { produtoId: cabo.produtoId, endereco: 'R1-LA-P1-1', metade: '' }, op.sessao));
});
await t('separação: concluir só com tudo separado; a extensão consulta pelo número', async () => {
  const tok = await cfg('TOKEN_EXTENSAO');
  const st = async n => (await (await http('GET', `?action=separacao&token=${tok}&pedido=${n}`)).json());
  assert.deepEqual([(await st('1001')).encontrado, (await st('1001')).separado], [true, false]);
  assert.match((await api('concluirSeparacao', { pedidoId: '501' }, op.sessao)).erro, /falta separar 1 item.*CXCELHD50/);
  const p = ok(await api('abrirSeparacao', { pedidoId: '501' }, op.sessao)), f = p.linhas.find(x => x.codigo === 'CXCELHD50');
  assert.match((await api('separarLinha', { pedidoId: '501', chave: f.chave, endereco: f.enderecos[0].codigo, qtd: 50 }, op.sessao)).erro, /de 0 a 1/, 'conta em caixas');
  ok(await api('quantidadeEndereco', { produtoId: f.endProduto, endereco: f.enderecos[0].codigo, quantidade: 120 }, op.sessao));
  ok(await api('separarLinha', { pedidoId: '501', chave: f.chave, endereco: f.enderecos[0].codigo, produto: 'FPRCEL-HD', qtd: 1 }, op.sessao)); // a etiqueta da caixa é a do filme
  assert.equal(ok(await api('abrirSeparacao', { pedidoId: '501' }, op.sessao)).linhas.find(x => x.codigo === 'CXCELHD50').enderecos[0].quantidade, 70, '1 caixa tira 50 filmes do endereço do filme');
  assert.equal(ok(await api('concluirSeparacao', { pedidoId: '501' }, op.sessao)).status, 'SEPARADO');
  const s = await st('1001'); assert.equal(s.separado, true); assert.equal(s.usuario, 'Eduardo');
  assert.equal((await st('501')).separado, true, 'também acha pelo id do Bling');
  assert.equal((await st('ML-77')).separado, true, 'e pelo número da loja');
  assert.deepEqual((await st('9999')), { ok: true, encontrado: false, separado: false });
  assert.match((await api('separarLinha', { pedidoId: '501', chave: f.chave, endereco: f.enderecos[0].codigo, produto: 'FPRCEL-HD', qtd: 1 }, op.sessao)).erro, /já foi separado/);
  assert.equal((await (await http('GET', '?action=separacao&token=errado&pedido=1001')).json()).ok, false);
});
await t('separação: produto sem endereço exige confirmar; pedido que saiu da situação some da lista', async () => {
  const p = ok(await api('abrirSeparacao', { pedidoId: '502' }, op.sessao)), l = p.linhas[0];
  assert.match((await api('separarLinha', { pedidoId: '502', chave: l.chave, produto: 'PLAQUINHA', qtd: 1 }, op.sessao)).erro, /ainda não tem endereço/);
  assert.equal(ok(await api('separarLinha', { pedidoId: '502', chave: l.chave, semEndereco: true, produto: 'PLAQUINHA', qtd: 1 }, op.sessao)).linhas[0].separado, 1);
  B.pedidos[502].situacao.id = 12; // cancelado no Bling antes de terminar
  const lst = ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.deepEqual(lst.pedidos.map(x => [x.numero, x.status]), [['1001', 'SEPARADO']], 'separado continua (o Checkout ainda consulta)');
  assert.match((await api('reabrirSeparacao', { pedidoId: '501' }, op.sessao)).erro, /administradores/);
  const ra = ok(await api('reabrirSeparacao', { pedidoId: '501' }, adm.sessao)); assert.equal(ra.status, 'SEPARANDO');
  assert.equal(ra.linhas.find(x => x.codigo === 'CXCELHD50').enderecos[0].quantidade, 120, 'reabrir devolve os 50 filmes ao endereço');
  assert.ok(ra.avisos.some(a => /1 quantidade voltou/.test(a)));
  const rb = ok(await api('reabrirSeparacao', { pedidoId: '501' }, adm.sessao));
  assert.equal(rb.linhas.find(x => x.codigo === 'CXCELHD50').enderecos[0].quantidade, 120, 'reabrir de novo não devolve duas vezes');
});
await t('separação: caixa de película com endereço próprio é separada inteira (não vira filmes)', async () => {
  const kit = await pid('CXCELHD50');
  B.pedidos[504].situacao.id = 6;
  let p = ok(await api('separacao', { atualizar: true }, op.sessao)).pedidos.find(x => x.numero === '1004');
  ok(await api('vincularEndereco', { produtoId: kit, endereco: 'R1-LA-P2-1' }, op.sessao)); // a caixa ganha endereço depois do pedido chegar
  p = ok(await api('abrirSeparacao', { pedidoId: '504' }, op.sessao));
  assert.deepEqual(p.linhas.map(l => [l.codigo, l.qtd, l.enderecos.map(e => e.codigo).join()]), [['CXCELHD50', 2, 'R1-LA-P2-1']]);
  ok(await api('separarLinha', { pedidoId: '504', chave: p.linhas[0].chave, endereco: 'R1-LA-P2-1', qtd: 2 }, op.sessao));
  assert.equal(ok(await api('concluirSeparacao', { pedidoId: '504' }, op.sessao)).status, 'SEPARADO');
  ok(await api('desvincularEndereco', { produtoId: kit, endereco: 'R1-LA-P2-1' }, op.sessao));
  B.pedidos[504].situacao.id = 0;
});
await t('endereço: posição A/B no código, quantidade no endereço e desconto na separação', async () => {
  const cb = await pid('CB-1-CC'), plq = await pid('PLAQUINHA');
  // guardar bipando a etiqueta da posição: R1-LA-P2-2A já põe o produto na metade A (esquerda)
  let r = ok(await api('vincularEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2B', quantidade: 3 }, op.sessao));
  assert.deepEqual(r.enderecos.map(e => [e.completo, e.quantidade]), [['R1-LA-P2-2B', 3]]);
  const c = ok(await api('quantidadeEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2', quantidade: 2 }, op.sessao));
  assert.equal(c.produtos[0].quantidade, 2);
  // pedido com 2 plaquinhas: separar pela etiqueta 2B desconta 2 -> zera -> o endereço fica livre
  B.pedidos[505] = { id: 505, numero: 1005, data: '2026-11-16', contato: { nome: 'Qtd' }, situacao: { id: 6 }, itens: [{ codigo: 'PLAQUINHA', quantidade: 2, produto: { id: 4 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const p = ok(await api('abrirSeparacao', { pedidoId: '505' }, op.sessao));
  assert.equal(p.linhas[0].enderecos[0].completo, 'R1-LA-P2-2B');
  const s = ok(await api('separarLinha', { pedidoId: '505', chave: p.linhas[0].chave, endereco: 'R1-LA-P2-2B', qtd: 2 }, op.sessao));
  assert.equal(s.liberado, 'R1-LA-P2-2B', 'acabou no endereço: liberado');
  assert.deepEqual(ok(await api('conteudoEndereco', { endereco: 'R1-LA-P2-2' }, op.sessao)).produtos, []);
  // quantidade 0 digitada também libera
  ok(await api('vincularEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2', quantidade: 5 }, op.sessao));
  ok(await api('quantidadeEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2', quantidade: 0 }, op.sessao));
  assert.deepEqual(ok(await api('conteudoEndereco', { endereco: 'R1-LA-P2-2' }, op.sessao)).produtos, []);
  delete B.pedidos[505];
});
await t('prateleira com 1 produto aceita a etiqueta A ou B (etiquetas A e B coladas em todo lugar)', async () => {
  const plq = await pid('PLAQUINHA');
  ok(await api('vincularEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2A' }, op.sessao)); // guardou bipando a A
  B.pedidos[506] = { id: 506, numero: 1006, data: '2026-11-16', contato: { nome: 'AB' }, situacao: { id: 6 }, itens: [{ codigo: 'PLAQUINHA', quantidade: 2, produto: { id: 4 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const p = ok(await api('abrirSeparacao', { pedidoId: '506' }, op.sessao)), ch = p.linhas[0].chave;
  assert.equal(p.linhas[0].enderecos[0].dividido, false);
  ok(await api('separarLinha', { pedidoId: '506', chave: ch, endereco: 'R1-LA-P2-2B', qtd: 1 }, op.sessao)); // a B também vale
  ok(await api('separarLinha', { pedidoId: '506', chave: ch, endereco: 'R1-LA-P2-2', qtd: 2 }, op.sessao));  // e a sem letra
  assert.match((await api('separarLinha', { pedidoId: '506', chave: ch, endereco: 'R1-LA-P2-3A', qtd: 2 }, op.sessao)).erro, /não é o endereço/);
  ok(await api('desvincularEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2' }, op.sessao));
  delete B.pedidos[506];
});
await t('saldo do Bling zerado tira o produto de todos os endereços (kit pelo saldo dos componentes)', async () => {
  const plq = await pid('PLAQUINHA'), kit = await pid('CXCELHD50');
  ok(await api('vincularEndereco', { produtoId: plq, endereco: 'R1-LA-P2-2' }, op.sessao));
  ok(await api('vincularEndereco', { produtoId: kit, endereco: 'R1-LA-P2-3' }, op.sessao));
  const antes = { 4: B.saldo[4], 2: B.saldo[2] };
  B.saldo[4] = 0; B.saldo[2] = 49; // filmes: 49 não fecham uma caixa de 50
  assert.match((await api('liberarSemSaldo', {}, op.sessao)).erro, /administradores/);
  assert.equal(ok(await api('liberarSemSaldo', {}, adm.sessao)).liberados.length, 0, 'guardado há pouco (ex.: recebimento antes da entrada no Bling) não sai');
  await sql.unsafe("update endereco_historico set data = data - interval '2 days'");
  // prévia (a tela mostra a lista antes de confirmar): diz o que sairia e não tira nada
  const pv = ok(await api('liberarSemSaldo', { simular: true }, adm.sessao));
  assert.equal(pv.simular, true); assert.deepEqual(pv.liberados.map(x => x.codigo).sort(), ['CXCELHD50', 'PLAQUINHA']);
  assert.ok(pv.liberados.every(x => x.nome && x.enderecos.length), 'com nome e endereços');
  assert.ok(ok(await api('conteudoEndereco', { endereco: 'R1-LA-P2-2' }, op.sessao)).produtos.some(p => String(p.id) === String(plq)), 'a prévia não tirou');
  // confirmação com a lista da prévia: só tira o que o admin viu (outro que zerou depois fica para a próxima vez)
  const r0 = ok(await api('liberarSemSaldo', { so: ['PLAQUINHA'] }, adm.sessao));
  assert.deepEqual(r0.liberados.map(x => x.codigo), ['PLAQUINHA'], 'só o que estava na prévia confirmada');
  const r = ok(await api('liberarSemSaldo', {}, adm.sessao));
  assert.deepEqual(r.liberados.map(x => x.codigo).sort(), ['CXCELHD50']);
  assert.ok(ok(await api('conteudoEndereco', { endereco: 'R1-LB-P2-3' }, op.sessao)).produtos.length, 'FPRCEL-HD (49 em saldo) continua');
  B.saldo[4] = antes[4]; B.saldo[2] = antes[2];
});
await t('entrada e acerto de saldo (admin): lança no Bling e registra; kit entra nos componentes', async () => {
  const cb = await pid('CB-1-CC'), kit = await pid('CXCELHD50');
  const pe = ok(await api('entrada', { produtoId: cb, quantidade: 5, motivo: 'Devolução de cliente' }, op.sessao)); assert.equal(pe.pendente, true, 'entrada do operador vai para aprovação');
  const pm = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'ENTRADA'); ok(await api('decidir', { id: pm.id, aprovar: false }, adm.sessao));
  assert.match((await api('entrada', { produtoId: cb, quantidade: 5, motivo: 'Outro' }, adm.sessao)).erro, /Observação/);
  const s0 = B.saldo[3];
  assert.equal(ok(await api('saldoProduto', { produtoId: cb }, adm.sessao)).saldo, s0);
  ok(await api('entrada', { produtoId: cb, quantidade: 5, motivo: 'Compra / chegada de fornecedor' }, adm.sessao));
  assert.equal(B.saldo[3], s0 + 5);
  assert.equal(B.lancamentos.at(-1).operacao, 'E');
  // acerto: informa o total; lança só a diferença
  assert.match((await api('acertarSaldo', { produtoId: cb, saldo: s0 + 2, saldoVisto: s0 + 5 }, adm.sessao)).erro, /motivo/, 'acerto pede o motivo');
  assert.match((await api('acertarSaldo', { produtoId: cb, saldo: s0 + 2, saldoVisto: s0 + 5, motivo: 'Outro' }, adm.sessao)).erro, /observação/, '"Outro" pede a explicação');
  assert.equal(B.saldo[3], s0 + 5, 'sem motivo não lança');
  let r = ok(await api('acertarSaldo', { produtoId: cb, saldo: s0 + 2, saldoVisto: s0 + 5, motivo: 'Avaria achada', obs: 'caixa molhada' }, adm.sessao));
  assert.equal(r.diferenca, -3); assert.match(B.lancamentos.at(-1).observacoes, /Avaria achada · caixa molhada/); assert.equal(B.saldo[3], s0 + 2); assert.equal(B.lancamentos.at(-1).operacao, 'S');
  assert.equal(B.lancamentos.at(-1).preco, 0); assert.equal(B.lancamentos.at(-1).custo, 0); // baixa vai com valor zerado
  assert.ok(B.lancamentos.every(l => l.preco === 0 && l.custo === 0), 'toda baixa e toda entrada (saída, brinde, contagem, entrada, acerto) vai com R$ 0,00');
  r = ok(await api('acertarSaldo', { produtoId: cb, saldo: s0 + 2, saldoVisto: s0 + 2 }, adm.sessao));
  assert.equal(r.diferenca, 0);
  // saldo mudou no meio (venda): recusa para não apagar a venda
  B.saldo[3] -= 1;
  assert.match((await api('acertarSaldo', { produtoId: cb, saldo: 10, saldoVisto: s0 + 2 }, adm.sessao)).erro, /mudou/);
  assert.match((await api('acertarSaldo', { produtoId: cb, saldo: '', saldoVisto: s0 + 1 }, adm.sessao)).erro, /saldo certo/);
  B.saldo[3] = s0;
  // kit virtual: sem acerto; entrada cai nos componentes
  const sk = ok(await api('saldoProduto', { produtoId: kit }, adm.sessao));
  assert.equal(sk.kit, true); assert.equal(sk.saldo, Math.floor(B.saldo[2] / 50)); assert.equal(sk.componentes[0].saldo, B.saldo[2]); assert.equal(sk.componentes[0].id, '2');
  assert.match((await api('acertarSaldo', { produtoId: kit, saldo: 3 }, adm.sessao)).erro, /não tem saldo próprio/);
  const f0 = B.saldo[2];
  ok(await api('entrada', { produtoId: kit, quantidade: 2, motivo: 'Produção / montagem' }, adm.sessao));
  assert.equal(B.saldo[2], f0 + 100);
  B.saldo[2] = f0;
  const h = ok(await api('ultimosEstoque', {}, adm.sessao));
  assert.deepEqual(h.slice(0, 3).map(m => m.tipo), ['ENTRADA', 'ACERTO', 'ENTRADA']);
  assert.ok(ok(await api('ultimosEstoque', { soEntradas: true, limite: 6 }, adm.sessao)).every(m => m.tipo === 'ENTRADA'), 'Início mostra só as entradas');
  assert.ok(!ok(await api('minhasSaidas', { limite: 100 }, adm.sessao)).some(m => /Acerto|Compra|Produção/.test(m.motivo)), 'entrada/acerto não entram no histórico de saídas');
});
await t('busca por palavras ignora hífen, acento e ordem; catálogo e resumo', async () => {
  const nomes = async termo => ok(await api('buscarProduto', { termo }, op.sessao)).map(p => p.codigo);
  assert.deepEqual(await nomes('filme transparente'), ['FPRCEL-HD']);           // "FILME PARA RECORTE - CELULAR TIPO:TRANSPARENTE"
  assert.deepEqual(await nomes('celular - tipo transparente'), ['FPRCEL-HD']);
  assert.deepEqual(await nomes('transparente recorte'), ['FPRCEL-HD']);          // ordem não importa
  assert.deepEqual(await nomes('cb1cc'), ['CB-1-CC']);                           // SKU sem os hífens
  assert.deepEqual(await nomes('cabo usb c'), ['CB-1-CC']);                      // "CABO USB-C 60W"
  assert.deepEqual(await nomes('pelicula xyz'), []);
  const cat = ok(await api('catalogo', {}, op.sessao));
  assert.ok(cat.some(p => p.codigo === 'CB-1-CC') && !cat.some(p => p.codigo === 'PLAQUINHA'), 'só os ligados'); assert.ok(!('valor' in cat[0]));
  const r = ok(await api('produtoResumo', { id: await pid('CB-1-CC') }, op.sessao));
  assert.equal(r.codigo, 'CB-1-CC'); assert.ok(Array.isArray(r.enderecos));
  assert.deepEqual(ok(await api('produtoResumo', { id: await pid('CXCELHD50') }, op.sessao)).itens, [{ id: '2', q: 50 }], 'caixa diz qual é o filme dela (operador também)');
});
await t('sincronizar não apaga os endereços', async () => {
  let r = ok(await api('sincronizar', {}, adm.sessao)); while (!r.fim) r = ok(await api('sincronizar', { etapa: 'lote' }, adm.sessao));
  assert.equal((await sql`select count(*)::int n from produto_enderecos`)[0].n, 2);
});
await t('API pública do banco fica fechada (RLS ligado em todas as tabelas)', async () => {
  const semRls = await sql`select relname from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and not c.relrowsecurity`;
  assert.deepEqual(semRls, []);
});
await t('expedição no celular: brinde da planilha, conferir, etiqueta na bancada e situação no Bling', async () => {
  ok(await api('salvarConfig', { sitConferido: '9', planilhaUrl: 'https://planilha.example/exec', planilhaToken: 'TKP' }, adm.sessao));
  // a busca antiga "Bipar o pedido" (acharPedido) saiu do servidor em 03/12/2026: a tela não chamava mais
  assert.ok((await api('acharPedido', { termo: '1001' }, op.sessao)).erro, 'acharPedido não existe mais');
  const br = ok(await api('brindeDoPedido', { pedidoId: '501' }, op.sessao));
  assert.equal(br.brindes, '2x limpa telas'); assert.equal(br.envio, 'SEDEX');
  // pedido 504 (já separado): 2 caixas; a etiqueta da caixa é o código do filme
  const p = ok(await api('abrirSeparacao', { pedidoId: '504' }, op.sessao));
  const cx = p.confere.find(v => v.codigo === 'CXCELHD50');
  assert.ok(cx.codigos.includes('FPRCEL-HD') && cx.codigos.includes('7898996378868'), 'o código do filme vale para a caixa');
  assert.equal(cx.porCaixa, 50, 'a conferência sabe quantos filmes tem cada caixa (campo "Quantas tem na mão?" em caixas)');
  assert.match((await api('finalizarPedido', { pedidoId: '504', conferidos: { CXCELHD50: 1 } }, op.sessao)).erro, /Confira todos/);
  const f = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 2, conferidos: { CXCELHD50: 2 } }, op.sessao));
  assert.equal(f.etiqueta, true); assert.equal(f.bancada, 2); assert.ok(f.pedido.conferidoEm);
  assert.equal(B.pedidos[504].situacao.id, 9, 'situação "conferido" lançada no Bling');
  assert.ok(f.avisos.some(a => /Planilha/.test(a)), 'avisa quando a planilha não tem a linha');
  assert.equal(f.danfe, true, 'DANFE simplificada também vai para a fila');
  const fila = ok(await api('filaImpressao', { bancada: 2 }, op.sessao));
  assert.deepEqual(fila.filter(x => x.numero === '1004').map(x => x.tipo).sort(), ['DANFE', 'ETIQUETA']);
  const fd = fila.find(x => x.tipo === 'DANFE'), dn = ok(await api('arquivoEtiqueta', { id: fd.id }, op.sessao));
  assert.equal(dn.tipo, 'danfe'); assert.equal(dn.dados.chave, '35261112345678000199550010000001231000001230');
  assert.equal(dn.dados.protocolo, '135260000123456'); assert.equal(dn.dados.valor, 189.9); assert.equal(dn.dados.dest.doc, '12345678909'); assert.equal(dn.dados.emit.uf, 'SP'); assert.equal(dn.dados.dest.nome, 'Loja do João & Cia');
  ok(await api('marcarImpressa', { id: fd.id }, op.sessao));
  fila.splice(0, fila.length, ...fila.filter(x => x.tipo === 'ETIQUETA'));
  assert.equal(fila[0].status, 'PENDENTE'); assert.equal(fila[0].numero, '1004');
  assert.equal(ok(await api('filaImpressao', { bancada: 1 }, op.sessao)).filter(x => x.numero === '1004').length, 0, 'só na bancada escolhida');
  const arq = ok(await api('arquivoEtiqueta', { id: fila[0].id }, op.sessao));
  assert.equal(arq.base64, 'JVBERg=='); assert.equal(arq.tipo, 'application/pdf');
  ok(await api('falhaImpressao', { id: fila[0].id, erro: 'impressora sem papel' }, op.sessao));
  let fx = ok(await api('filaImpressao', { bancada: 2 }, op.sessao)).find(x => x.id === fila[0].id);
  assert.equal(fx.tentativas, 1); assert.equal(fx.erro, 'impressora sem papel');
  ok(await api('marcarImpressa', { id: fila[0].id }, op.sessao));
  assert.equal(ok(await api('filaImpressao', { bancada: 2 }, op.sessao))[0].status, 'IMPRESSA');
  fx = ok(await api('filaImpressao', { bancada: 2 }, op.sessao)).find(x => x.id === fila[0].id); assert.equal(fx.tentativas, 0); assert.equal(fx.erro, '');
  // mandar para a outra bancada: volta para a fila, agora na bancada 1
  assert.equal(ok(await api('reimprimirEtiqueta', { pedidoId: '504', bancada: 1 }, op.sessao)).bancada, 1);
  const f1 = ok(await api('filaImpressao', { bancada: 1 }, op.sessao)).find(x => x.numero === '1004');
  assert.equal(f1.status, 'PENDENTE');
  assert.match((await api('reimprimirEtiqueta', { pedidoId: '502', bancada: 2 }, op.sessao)).erro, /não tem etiqueta/);
  // concluir de novo um pedido já conferido (ex.: repetiu depois de cair a internet) não imprime de novo
  const nFila = (await sql.unsafe("select count(*)::int n from impressoes"))[0].n;
  const rep = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 1, conferidos: { CXCELHD50: 2 }, repete: true }, op.sessao));
  assert.equal(rep.repetido, true); assert.equal((await sql.unsafe("select count(*)::int n from impressoes"))[0].n, nFila, 'nada novo na fila');
  // sem escopo de logística: confere mesmo assim e explica o que fazer
  await sql.unsafe("update separacoes set conferido_em=null where pedido_id='504'");
  B.semEscopoLogistica = true;
  const g = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 1, conferidos: { CXCELHD50: 2 } }, op.sessao));
  B.semEscopoLogistica = false;
  assert.equal(g.etiqueta, false); assert.ok(g.avisos.some(a => /Logísticas/.test(a)));
  B.semEscopoNfe = true;
  await sql.unsafe("update separacoes set conferido_em=null where pedido_id='504'");
  const h = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 1, conferidos: { CXCELHD50: 2 } }, op.sessao));
  B.semEscopoNfe = false;
  assert.equal(h.danfe, false); assert.ok(h.avisos.some(a => /Notas Fiscais/.test(a)), 'avisa para ligar o escopo de notas');
});
await t('separação em lote: soma os pedidos, divide a quantidade e cada pedido fica separado', async () => {
  B.pedidos[507] = { id: 507, numero: 1007, numeroLoja: '', data: '2026-11-17', contato: { nome: 'Lote A' }, situacao: { id: 6 },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  B.pedidos[508] = { id: 508, numero: 1008, numeroLoja: '', data: '2026-11-17', contato: { nome: 'Lote B' }, situacao: { id: 6 },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 3, produto: { id: 3 } }, { codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const cb = await pid('CB-1-CC');
  let L = ok(await api('abrirLote', { pedidoIds: ['507', '508'] }, op.sessao));
  assert.equal(L.lote, true); assert.equal(L.pedidos.length, 2);
  const ini = await sql`select distinct iniciado_em from separacoes where pedido_id in ('507','508')`;
  assert.equal(ini.length, 1, 'os pedidos do lote têm o mesmo início (o indicador reconhece a viagem)');
  let cabo = L.linhas.find(l => l.codigo === 'CB-1-CC');
  assert.equal(cabo.qtd, 4, '1 + 3 cabos numa linha só'); assert.deepEqual(cabo.por.map(x => [x.numero, x.qtd]), [['1007', 1], ['1008', 3]]);
  if (!cabo.enderecos.length) { ok(await api('vincularEndereco', { produtoId: cb, endereco: 'R1-LB-P1-3' }, op.sessao)); L = ok(await api('abrirLote', { pedidoIds: ['507', '508'] }, op.sessao)); cabo = L.linhas.find(l => l.codigo === 'CB-1-CC'); }
  const e = cabo.enderecos[0];
  ok(await api('vincularEndereco', { produtoId: cb, endereco: e.codigo, quantidade: 10 }, op.sessao));
  assert.match((await api('separarLote', { pedidoIds: ['507', '508'], chave: cabo.chave, endereco: 'R9-LA-P9-1', qtd: 4 }, op.sessao)).erro, /não é o endereço|inválido|etiqueta/);
  L = ok(await api('separarLote', { pedidoIds: ['507', '508'], chave: cabo.chave, endereco: e.completo || e.codigo, qtd: 2 }, op.sessao));
  cabo = L.linhas.find(l => l.codigo === 'CB-1-CC');
  assert.deepEqual(cabo.por.map(x => x.separado), [1, 1], 'divide na ordem: completa o 1º pedido e o resto vai para o 2º');
  assert.equal(L.pedidos.find(x => x.id === '507').status, 'SEPARADO', 'pedido com tudo pego já fica separado');
  L = ok(await api('separarLote', { pedidoIds: ['507', '508'], chave: cabo.chave, endereco: e.completo || e.codigo, qtd: 4 }, op.sessao));
  const end = ok(await api('conteudoEndereco', { endereco: e.codigo }, op.sessao));
  const q = (end.produtos || end.itens || []).find(x => x.codigo === 'CB-1-CC');
  if (q && q.quantidade !== undefined && q.quantidade !== null) assert.equal(Number(q.quantidade), 6, 'desconta 4 do endereço uma vez só');
  const plq = L.linhas.find(l => l.codigo === 'PLAQUINHA');
  L = ok(await api('separarLote', { pedidoIds: ['507', '508'], chave: plq.chave, endereco: plq.enderecos[0] ? (plq.enderecos[0].completo || plq.enderecos[0].codigo) : '', semEndereco: !plq.enderecos.length, qtd: 1 }, op.sessao));
  assert.equal(L.status, 'SEPARADO'); assert.ok(L.pedidos.every(x => x.status === 'SEPARADO'));
  assert.match((await api('separarLote', { pedidoIds: ['507', '508'], chave: cabo.chave, endereco: e.codigo, qtd: 1 }, op.sessao)).erro, /Quantidade/, 'não desfaz pedido já separado');
  // na bancada cada pedido é conferido sozinho
  const f = ok(await api('finalizarPedido', { pedidoId: '508', bancada: 1, conferidos: { 'CB-1-CC': 3, PLAQUINHA: 1 } }, op.sessao));
  assert.ok(f.pedido.conferidoEm); assert.ok(f.avisos.some(a => /não tem nota fiscal/.test(a)), 'pedido sem nota: avisa e confere mesmo assim');
  assert.match((await api('abrirLote', { pedidoIds: [] }, op.sessao)).erro, /pelo menos um/);
});
await t('mesmo cliente em dois pedidos (máquina com frete + acessórios): mesma caixa, só a etiqueta e a DANFE da máquina', async () => {
  B.pedidos[511] = { id: 511, numero: 1011, numeroLoja: '', data: '2026-11-20', contato: { nome: 'G L Celulares', numeroDocumento: '12.345.678/0001-90' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 3, servico: 'PAC' }] }, itens: [{ codigo: 'PLAQUINHA', descricao: 'MAQUINA', quantidade: 1, produto: { id: 4 } }] };
  B.pedidos[512] = { id: 512, numero: 1012, numeroLoja: '', data: '2026-11-20', contato: { nome: 'G L Celulares', numeroDocumento: '12345678000190' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }] };
  B.semEtiqueta = [512]; // os acessórios não têm frete
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO' where pedido_id in ('511','512')`;
  const m = ok(await api('abrirSeparacao', { pedidoId: '512' }, op.sessao));
  assert.deepEqual(m.juntos.map(x => x.id), ['511'], 'mostra o outro pedido do mesmo cliente');
  assert.match((await api('finalizarPedido', { pedidoId: '512', conferidos: { 'CB-1-CC': 2 }, juntos: [{ pedidoId: '511', conferidos: {} }] }, op.sessao)).erro, /pedido #1011.*PLAQUINHA/);
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id in ('511','512') and conferido_em is not null`)[0].n, 0, 'erro: nenhum dos dois fica conferido');
  const antes = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  // conferência aberta pelo pedido dos acessórios (sem frete): a etiqueta e a DANFE saem do pedido da máquina
  const f = ok(await api('finalizarPedido', { pedidoId: '512', bancada: 1, conferidos: { 'CB-1-CC': 2 }, juntos: [{ pedidoId: '511', conferidos: { PLAQUINHA: 1 } }] }, op.sessao));
  assert.equal(f.etiqueta, true); assert.equal(f.envio, '1011', 'a etiqueta vem do pedido com frete (máquina)');
  assert.equal(f.danfes, 1); assert.deepEqual(f.juntos.map(x => x.numero), ['1011']);
  assert.deepEqual(f.naoSeAplica, { situacao: '', planilha: '' }, 'situação escolhida e planilha ligada: nada em cinza');
  assert.ok(!f.avisos.some(a => /1012/.test(a)), 'pedido sem frete não gera aviso de etiqueta');
  const imp = await sql`select pedido_id, numero, tipo, dados from impressoes where id > ${antes} order by id`;
  assert.deepEqual(imp.map(x => x.tipo), ['ETIQUETA', 'DANFE'], 'uma etiqueta e uma DANFE');
  assert.ok(imp.every(x => x.pedido_id === '511' && x.numero === '1011'), 'as duas são do pedido da máquina');
  assert.equal(imp[1].dados.junto, 'Pedido #1011', 'só o número do pedido da máquina');
  assert.equal(B.pedidos[511].situacao.id, B.pedidos[512].situacao.id, 'os dois mudam de situação no Bling');
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id in ('511','512') and conferido_em is not null`)[0].n, 2);
  assert.deepEqual(ok(await api('abrirSeparacao', { pedidoId: '512' }, op.sessao)).juntos, [], 'conferidos: não aparecem mais juntos');
  ok(await api('reimprimirEtiqueta', { pedidoId: f.envioId, bancada: 2 }, op.sessao));
  B.semEtiqueta = []; delete B.pedidos[511]; delete B.pedidos[512];
});
await t('máquina de recorte fora da lista: a nota e a etiqueta saem sempre pelo pedido da máquina do mesmo cliente', async () => {
  // a máquina está "Atendido" (9), fora das situações "a separar": nunca entra na lista. As películas (situação 6) entram.
  const cli = { id: 77, nome: 'Loja da Elis' }, maqItem = [{ codigo: 'MAQUINAREC', descricao: 'MAQUINA DE RECORTE', quantidade: 1, valor: 2500, produto: { id: 99 } }];
  B.pedidos[722] = { id: 722, numero: 1722, numeroLoja: '', data: '2026-11-28', total: 2500, contato: cli, situacao: { id: 9 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 3, servico: 'PAC' }] }, itens: maqItem };
  B.pedidos[721] = { id: 721, numero: 1721, numeroLoja: '', data: '2026-11-28', total: 310, contato: cli, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }] };
  // de outro cliente, com máquina e tudo: não pode ser pego
  B.pedidos[723] = { id: 723, numero: 1723, numeroLoja: '', data: '2026-11-28', total: 5997, contato: { id: 78, nome: 'Outra Loja' }, situacao: { id: 9 }, notaFiscal: { id: 9001 }, itens: maqItem };
  // do mesmo cliente, mas cancelado e com outros itens: também não
  B.pedidos[724] = { id: 724, numero: 1724, numeroLoja: '', data: '2026-11-28', total: 2500, contato: cli, situacao: { id: 12 }, itens: maqItem };
  B.pedidos[725] = { id: 725, numero: 1725, numeroLoja: '', data: '2026-11-28', total: 2500, contato: cli, situacao: { id: 9 }, itens: [...maqItem, { codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id in ('722','723','724','725')`)[0].n, 0, 'a máquina não está na lista da separação');
  await sql`update separacoes set status='SEPARADO' where pedido_id='721'`;
  assert.deepEqual(ok(await api('abrirSeparacao', { pedidoId: '721' }, op.sessao)).juntos, []);
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '721' }, op.sessao)).maquina.numero, '1722', 'a conferência já avisa da máquina');
  const antes = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  // planilha separada das máquinas: o pedido da máquina é marcado lá (pelo nome do cliente dele), depois de imprimir
  const cfgM = ok(await api('salvarConfig', { planilhaMaqUrl: 'https://planilha-maq.example/exec', planilhaMaqToken: 'TKM' }, adm.sessao));
  assert.equal(cfgM.planilhaMaqUrl, 'https://planilha-maq.example/exec'); assert.equal(cfgM.temPlanilhaMaqToken, true); assert.ok(!JSON.stringify(cfgM).includes('TKM'), 'o token não volta para a tela');
  const f = ok(await api('finalizarPedido', { pedidoId: '721', bancada: 1, conferidos: { 'CB-1-CC': 2 } }, op.sessao));
  assert.ok((B.planilhaMaq || []).includes('done:Loja da Elis'), 'marcou PEDIDO PRONTO na planilha das máquinas');
  assert.ok((B.planilhaNf || []).includes('M:Loja da Elis:123'), 'manda o número da nota da máquina (000123 do Bling vira 123)');
  assert.ok((B.planilhaNf || []).includes('P:Loja da Elis:123'), 'e o da nota do pedido das películas para a PEDIDOS');
  assert.ok(!f.avisos.some(a => /Planilha das máquinas/.test(a)), 'a planilha das máquinas achou a linha');
  assert.equal(f.etiqueta, true); assert.equal(f.envio, '1722'); assert.equal(f.envioId, '722'); assert.deepEqual(f.maquina, { numero: '1722', fora: true });
  const imp = await sql`select pedido_id, numero, tipo, dados from impressoes where id > ${antes} order by id`;
  assert.deepEqual(imp.map(x => x.tipo), ['ETIQUETA', 'DANFE'], 'uma etiqueta e uma DANFE');
  assert.ok(imp.every(x => x.pedido_id === '722' && x.numero === '1722'), 'as duas são do pedido da máquina, não do das películas');
  assert.equal(imp[1].dados.junto, 'Pedido #1722');
  assert.equal(B.pedidos[722].situacao.id, 9, 'a situação do pedido da máquina no Bling não é mexida');
  assert.notEqual(B.pedidos[721].situacao.id, 6, 'o pedido conferido muda de situação');
  ok(await api('reimprimirEtiqueta', { pedidoId: f.envioId, bancada: 2 }, op.sessao));
  // outra compra do mesmo cliente dias depois: a máquina já saiu, não é usada de novo
  B.pedidos[726] = { id: 726, numero: 1726, numeroLoja: '', data: '2026-11-29', total: 90, contato: cli, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao)); await sql`update separacoes set status='SEPARADO' where pedido_id='726'`;
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '726' }, op.sessao)).maquina, null);
  const f2 = ok(await api('finalizarPedido', { pedidoId: '726', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.equal(f2.envio, '1726'); assert.equal(f2.maquina, null, 'pedido sem máquina junto segue como antes');
  // máquina por transportadora sem etiqueta de envio (Braspress): sai só a DANFE, e é a da máquina
  const cli2 = { id: 79, nome: 'Loja Braspress' };
  B.pedidos[728] = { id: 728, numero: 1728, numeroLoja: '', data: '2026-11-28', total: 5997, contato: cli2, situacao: { id: 9 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'BRASPRESS TRANSPORTES' } }, itens: [{ ...maqItem[0], valor: 5997 }] };
  B.pedidos[727] = { id: 727, numero: 1727, numeroLoja: '', data: '2026-11-28', total: 120, contato: cli2, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 3, servico: 'PAC' }] }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao)); await sql`update separacoes set status='SEPARADO' where pedido_id='727'`;
  const antes3 = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  const f3 = ok(await api('finalizarPedido', { pedidoId: '727', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  const imp3 = await sql`select pedido_id, tipo from impressoes where id > ${antes3} order by id`;
  assert.deepEqual(imp3.map(x => x.tipo + ':' + x.pedido_id), ['DANFE:728'], 'Braspress: só a DANFE, da máquina (a etiqueta dos Correios do outro pedido não sai)');
  assert.equal(f3.soDanfe, true); assert.equal(f3.envio, '1728');
  assert.ok(f3.avisos.some(a => /Planilha das máquinas: nenhuma linha em EXPEDIÇÃO com o nome Loja Braspress/.test(a)), 'cliente fora da planilha das máquinas: avisa');
  { const pd = (await sql`select pendencias from separacoes where pedido_id='727'`)[0].pendencias.find(x => x.tipo === 'planilha');
    assert.ok(pd && pd.maq === true && pd.nome === 'Loja Braspress', 'vira pendência da planilha das máquinas, com o nome do cliente da máquina');
    B.planilhaMaq = []; const rr = ok(await api('refazerPendencia', { pedidoId: '727', id: pd.id }, op.sessao));
    assert.equal(rr.resolvido, false); assert.deepEqual(B.planilhaMaq, ['done:Loja Braspress'], '"Tentar de novo" chama a planilha das máquinas, não a PEDIDOS'); }
  // máquina pela Azul sem etiqueta no Bling e a etiqueta na nota dos produtos (A R PAIVA, 05/12/2026): sai a etiqueta dos produtos e a DANFE da máquina
  const cli3 = { id: 80, nome: 'Loja Azul' };
  B.pedidos[730] = { id: 730, numero: 1730, numeroLoja: '', data: '2026-11-28', total: 5997, contato: cli3, situacao: { id: 9 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'AZUL CARGO' } }, itens: [{ ...maqItem[0], valor: 5997 }] };
  B.pedidos[729] = { id: 729, numero: 1729, numeroLoja: '', data: '2026-11-28', total: 120, contato: cli3, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'AZUL CARGO' } }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  B.semEtiqueta = [730];
  ok(await api('separacao', { atualizar: true }, op.sessao)); await sql`update separacoes set status='SEPARADO' where pedido_id='729'`;
  const antes4 = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  const f4 = ok(await api('finalizarPedido', { pedidoId: '729', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  const imp4 = await sql`select pedido_id, tipo from impressoes where id > ${antes4} order by id`;
  assert.deepEqual(imp4.map(x => x.tipo + ':' + x.pedido_id), ['ETIQUETA:729', 'DANFE:730'], 'etiqueta do pedido dos produtos e DANFE da máquina');
  assert.equal(f4.etiqueta, true); assert.ok(!f4.avisos.some(a => /não tem etiqueta|nem o outro/.test(a)), 'sem aviso de etiqueta: o outro pedido tinha');
  B.semEtiqueta = [];
  // máquina lançada em outro cadastro (K M DE LYRA, 07/12/2026): a busca pelo cliente não acha; a pessoa digita o número na conferência
  B.pedidos[732] = { id: 732, numero: 1732, numeroLoja: '', data: '2026-11-28', total: 5997, contato: { id: 91, nome: 'Dono da Loja Lyra' }, situacao: { id: 9 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 5, servico: 'SEDEX' }] }, itens: [{ ...maqItem[0], valor: 5997 }] };
  B.pedidos[731] = { id: 731, numero: 1731, numeroLoja: '', data: '2026-11-28', total: 120, contato: { id: 90, nome: 'Loja Lyra' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 4, servico: 'SEDEX' }] }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao)); await sql`update separacoes set status='SEPARADO' where pedido_id='731'`;
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '731' }, op.sessao)).maquina, null, 'outro cadastro: a busca automática não acha');
  { const r = await api('pedidoMaquina', { numero: '99999', pedidoId: '731' }, op.sessao); assert.ok(!r.ok && /não encontrado/.test(r.erro || r.error || ''), 'número que não existe: avisa'); }
  { const r = await api('pedidoMaquina', { numero: '1731', pedidoId: '731' }, op.sessao); assert.ok(!r.ok && /próprio pedido/.test(r.erro || r.error || ''), 'o próprio pedido não vale'); }
  const pm = ok(await api('pedidoMaquina', { numero: '#1732', pedidoId: '731' }, op.sessao));
  assert.equal(pm.id, '732'); assert.equal(pm.ehMaquina, true); assert.equal(pm.cliente, 'Dono da Loja Lyra');
  const antes5 = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  const f5 = ok(await api('finalizarPedido', { pedidoId: '731', bancada: 1, conferidos: { 'CB-1-CC': 1 }, maquinaNumero: '1732' }, op.sessao));
  const imp5 = await sql`select pedido_id, tipo from impressoes where id > ${antes5} order by id`;
  assert.deepEqual(imp5.map(x => x.tipo + ':' + x.pedido_id), ['ETIQUETA:732', 'DANFE:732'], 'etiqueta e DANFE do pedido da máquina digitado');
  assert.deepEqual(f5.maquina, { numero: '1732', fora: true });
  { const r = await api('pedidoMaquina', { numero: '1732', pedidoId: '731' }, op.sessao); assert.ok(!r.ok && /já saiu pelo WMS/.test(r.erro || r.error || ''), 'máquina já impressa não é usada de novo'); }
  ok(await api('salvarConfig', { planilhaMaqUrl: '' }, adm.sessao));
  for (const id of [721, 722, 723, 724, 725, 726, 727, 728, 729, 730, 731, 732]) delete B.pedidos[id];
});
await t('máquina de recorte sem pedido: acha a nota da máquina do mesmo cliente e imprime a DANFE dela', async () => {
  const dia = n => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), maq = [{ codigo: 'MAQUINAREC', descricao: 'MÁQUINA DE RECORTE', quantidade: 1, valor: 2500 }];
  const cli = { id: 301, nome: 'Loja da Nota', numeroDocumento: '55.237.485/0001-00' }, cabo = [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }];
  const ped = (id, contato, tr) => { B.pedidos[id] = { id, numero: 1000 + id, numeroLoja: '', data: dia(-4), total: 120, contato, situacao: { id: 6 }, notaFiscal: { id: 9001 }, transporte: tr ? { contato: { nome: tr } } : undefined, itens: cabo }; };
  const nota = (id, numero, contato, x) => ({ id, numero, situacao: 6, chaveAcesso: CHAVE, dataEmissao: dia(-1) + ' 16:40:55', contato, itens: maq, valorNota: 2500, ...x });
  const pronto = async id => { ok(await api('separacao', { atualizar: true }, op.sessao)); await sql`update separacoes set status='SEPARADO' where pedido_id=${String(id)}`; };
  const desde = async () => (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m, saiu = async a => (await sql`select pedido_id, tipo from impressoes where id > ${a} order by id`).map(x => x.tipo + ':' + x.pedido_id);
  // a nota certa fica na 2ª página (a busca do Bling não filtra por cliente); as outras do cliente não servem
  B.notas = [...Array.from({ length: 105 }, (_, i) => nota(20000 + i, String(21000 + i), { id: 900, nome: 'Outros', numeroDocumento: '1' })),
    nota(9110, '011590', { ...cli, id: 999 }, { situacao: 2 }), nota(9111, '011591', cli, { dataEmissao: dia(-9) + ' 10:00:00' }),
    nota(9112, '011592', cli, { itens: [...maq, { codigo: 'ESP-P', descricao: 'ESPÁTULA', quantidade: 1, valor: 1 }] }),
    nota(9113, '011593', { id: 302, nome: 'Loja da Nota', numeroDocumento: '55237485000100' })];
  ped(751, cli, 'BRASPRESS TRANSPORTES'); await pronto(751);
  // nota de antes da data de corte: a máquina já foi enviada, não aparece
  await sql`insert into config(chave, valor) values('MAQ_NOTAS_DESDE', ${dia(0)}) on conflict (chave) do update set valor=excluded.valor`;
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '751' }, op.sessao)).maquina, null, 'nota emitida antes do corte não é puxada');
  await sql`update config set valor=${dia(-1)} where chave='MAQ_NOTAS_DESDE'`;
  assert.deepEqual(ok(await api('brindeDoPedido', { pedidoId: '751' }, op.sessao)).maquina, { id: 'N9113', numero: '11593', transportadora: 'BRASPRESS TRANSPORTES', nota: true, outras: [] }, 'a conferência avisa da nota da máquina');
  let a = await desde();
  const f = ok(await api('finalizarPedido', { pedidoId: '751', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.deepEqual(await saiu(a), ['DANFE:N9113'], 'Braspress: só a DANFE, e é a da máquina');
  assert.deepEqual(f.maquina, { numero: '11593', fora: true, nota: true }); assert.equal(f.soDanfe, true); assert.equal(f.danfe, true);
  const im = (await sql`select numero, dados from impressoes where pedido_id='N9113'`)[0];
  assert.equal(im.numero, '1751', 'na bancada aparece o pedido conferido'); assert.equal(im.dados.junto, 'Máquina · Pedido #1751'); assert.equal(im.dados.nfId, 9113);
  // Imprimir de novo e o acompanhamento pelo número do pedido acham a DANFE da máquina
  await sql`update impressoes set status='IMPRESSA' where pedido_id='N9113'`;
  ok(await api('reimprimirEtiqueta', { pedidoId: '751', bancada: 2 }, op.sessao));
  assert.deepEqual((await sql`select status, bancada from impressoes where pedido_id='N9113'`).map(x => x.status + x.bancada), ['PENDENTE2']);
  assert.equal(ok(await api('impressaoDoPedido', { pedidoId: '751' }, op.sessao)).itens.length, 1);
  assert.equal(ok(await api('impressaoDoPedido', { pedidoId: f.envioId }, op.sessao)).itens.length, 1);
  // outro pedido do mesmo cliente: a nota já saiu, não é usada de novo (nem digitada)
  ped(752, cli, 'BRASPRESS TRANSPORTES'); await pronto(752);
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '752' }, op.sessao)).maquina, null);
  assert.match((await api('pedidoMaquina', { numero: '11593', pedidoId: '752' }, op.sessao)).erro, /já saiu pelo WMS/);
  assert.match((await api('pedidoMaquina', { numero: '1753', pedidoId: '752' }, op.sessao)).erro, /não encontrado/);
  assert.match((await api('pedidoMaquina', { numero: '1003', pedidoId: '752' }, op.sessao)).erro, /não é de nota nem de pedido de máquina/, 'pedido comum com esse número não serve');
  // tirada da fila: vira pendência no pedido, e "Tentar de novo" imprime a da máquina de novo
  { const i = (await sql`select id from impressoes where pedido_id='N9113'`)[0].id; ok(await api('tirarDaFila', { id: i }, op.sessao));
    const pe = (await sql`select pendencias from separacoes where pedido_id='751'`)[0].pendencias.find(x => x.tipo === 'danfe'); assert.ok(pe, 'virou pendência');
    const b4 = await desde(); assert.equal(ok(await api('refazerPendencia', { pedidoId: '751', id: pe.id }, op.sessao)).resolvido, true); assert.deepEqual(await saiu(b4), ['DANFE:N9113']); }
  // duas notas de máquina livres: avisa da outra. A pessoa diz que a máquina não vai: sai a DANFE do próprio pedido e a nota continua livre
  B.notas.push(nota(9115, '011601', cli), nota(9116, '011602', cli));
  const m2 = ok(await api('brindeDoPedido', { pedidoId: '752' }, op.sessao)).maquina; assert.equal(m2.id, 'N9116'); assert.deepEqual(m2.outras, ['11601']);
  { const b5 = await desde(); const f2 = ok(await api('finalizarPedido', { pedidoId: '752', bancada: 1, conferidos: { 'CB-1-CC': 1 }, semMaquina: true }, op.sessao));
    assert.deepEqual(await saiu(b5), ['DANFE:752']); assert.equal(f2.maquina, null); }
  // Cidade: nada imprime, mas a nota fica usada; a outra, com pedido próprio no Bling, não é pega
  ped(755, cli, ''); await pronto(755); await sql`update separacoes set transportadora='Cidade' where pedido_id='755'`;
  { const b6 = await desde(); const f5 = ok(await api('finalizarPedido', { pedidoId: '755', bancada: 1, conferidos: { 'CB-1-CC': 1 }, maquinaId: 'N9116' }, op.sessao));
    assert.deepEqual(await saiu(b6), []); assert.equal(f5.maquina.numero, '11602'); }
  ped(756, cli, 'BRASPRESS TRANSPORTES'); await pronto(756);
  assert.match((await api('finalizarPedido', { pedidoId: '756', bancada: 1, conferidos: { 'CB-1-CC': 1 }, maquinaId: 'N9116' }, op.sessao)).erro, /já saiu com outro pedido/);
  assert.equal((await sql`select conferido_em from separacoes where pedido_id='756'`)[0].conferido_em, null, 'não concluiu com a nota errada');
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '756' }, op.sessao)).maquina.id, 'N9115');
  B.respeitarContato = true; B.pedidos[757] = { id: 757, numero: 1757, numeroLoja: '', data: dia(-12), total: 2500, contato: cli, situacao: { id: 9 }, notaFiscal: { id: 9115 }, itens: maq };
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '756' }, op.sessao)).maquina, null, 'nota que é de um pedido: quem imprime é ele');
  B.respeitarContato = false;
  // com etiqueta de envio: a do pedido conferido, com a DANFE da máquina; a nota de outro cadastro é digitada pelo número da nota
  B.notas.push(nota(9114, '011600', { id: 303, nome: 'Dono da Loja', numeroDocumento: '99' }, { situacao: 1, chaveAcesso: '' }));
  ped(753, { id: 304, nome: 'Loja CNPJ', numeroDocumento: '77' }, 'Correios'); await pronto(753);
  assert.equal(ok(await api('brindeDoPedido', { pedidoId: '753' }, op.sessao)).maquina, null, 'outro CNPJ: não acha sozinho');
  const pm = ok(await api('pedidoMaquina', { numero: '011600', pedidoId: '753' }, op.sessao));
  assert.equal(pm.nota, true); assert.equal(pm.numero, '11600'); assert.equal(pm.ehMaquina, true); assert.equal(pm.cliente, 'Dono da Loja');
  a = await desde();
  const f3 = ok(await api('finalizarPedido', { pedidoId: '753', bancada: 1, conferidos: { 'CB-1-CC': 1 }, maquinaNumero: '11600' }, op.sessao));
  assert.deepEqual(await saiu(a), ['ETIQUETA:753'], 'nota da máquina ainda não autorizada: a etiqueta sai, a DANFE errada não');
  assert.ok(f3.avisos.some(x => /Nota da máquina \(11600\): DANFE simplificada: .*não foi autorizada/.test(x)), JSON.stringify(f3.avisos));
  Object.assign(B.notas.find(n => n.id === 9114), { situacao: 5, chaveAcesso: CHAVE });
  const pd = (await sql`select pendencias from separacoes where pedido_id='753'`)[0].pendencias.find(x => x.tipo === 'danfe');
  assert.equal(ok(await api('refazerPendencia', { pedidoId: '753', id: pd.id }, op.sessao)).resolvido, true);
  assert.deepEqual(await saiu(a), ['ETIQUETA:753', 'DANFE:N9114'], '"Tentar de novo" imprime a DANFE da máquina');
  // envio dos Correios feito na nota da máquina, e não no pedido (#11203): a etiqueta vem pela nota, em ZPL, e a DANFE junto
  B.notas.push(nota(9120, '011638', { id: 306, nome: 'Loja Correios', numeroDocumento: '55' })); B.etqNota = [9120]; B.etq404 = [758, 759];
  ped(758, { id: 306, nome: 'Loja Correios', numeroDocumento: '55' }, 'Correios'); await pronto(758); a = await desde();
  const f8 = ok(await api('finalizarPedido', { pedidoId: '758', bancada: 1, conferidos: { 'CB-1-CC': 1 }, maquinaId: 'N9120' }, op.sessao));
  assert.deepEqual(await saiu(a), ['ETIQUETA:N9120', 'DANFE:N9120']); assert.equal(f8.etiqueta, true); assert.ok(!f8.avisos.some(x => /tiqueta|DANFE/.test(x)), JSON.stringify(f8.avisos));
  { const e = (await sql`select id, link from impressoes where pedido_id='N9120' and tipo='ETIQUETA'`)[0]; assert.equal(e.link, 'blingnota:9120');
    const arq = ok(await api('arquivoEtiqueta', { id: e.id }, op.sessao)); assert.equal(arq.tipo, 'text/plain'); assert.match(atob(arq.base64), /^\^XA/); }
  // sem envio nem na nota nem no pedido: diz isso, sem "404"; feito depois na nota, "Imprimir de novo" acha
  B.notas.push(nota(9121, '011639', { id: 307, nome: 'Loja Sem Envio', numeroDocumento: '44' }));
  ped(759, { id: 307, nome: 'Loja Sem Envio', numeroDocumento: '44' }, 'Correios'); await pronto(759); a = await desde();
  const f9 = ok(await api('finalizarPedido', { pedidoId: '759', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.deepEqual(await saiu(a), ['DANFE:N9121']); assert.ok(f9.avisos.some(x => /sem envio no Bling/.test(x)) && !f9.avisos.some(x => /404/.test(x)), JSON.stringify(f9.avisos));
  B.etqNota = [9120, 9121]; a = await desde();
  ok(await api('reimprimirEtiqueta', { pedidoId: '759', bancada: 1 }, op.sessao)); assert.deepEqual(await saiu(a), ['ETIQUETA:N9121']);
  B.etqNota = []; B.etq404 = [];
  // Bling sem responder às notas: conclui, mas avisa que não conseguiu procurar a da máquina
  ped(754, { id: 305, nome: 'Loja Fora', numeroDocumento: '66' }, 'BRASPRESS TRANSPORTES'); await pronto(754); B.erroNotas = true; a = await desde();
  const f4 = ok(await api('finalizarPedido', { pedidoId: '754', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao)); B.erroNotas = false;
  assert.ok(f4.avisos.some(x => /Não consegui procurar a nota da máquina/.test(x))); assert.deepEqual(await saiu(a), ['DANFE:754']);
  await sql`delete from config where chave='MAQ_NOTAS_DESDE'`;
  B.notas = []; for (const id of [751, 752, 753, 754, 755, 756, 757, 758, 759]) delete B.pedidos[id];
});
await t('Imprimir de novo procura a etiqueta quando a conferência não achou (envio comprado depois, 08/12/2026)', async () => {
  B.pedidos[741] = { id: 741, numero: 1741, numeroLoja: '', data: '2026-12-08', total: 90, contato: { id: 95, nome: 'Loja Depois' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'MELHOR ENVIO' }, volumes: [{ id: 7, servico: 'Standard' }] }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  B.semEtiqueta = [741];
  ok(await api('separacao', { atualizar: true }, op.sessao)); await sql`update separacoes set status='SEPARADO' where pedido_id='741'`;
  const f = ok(await api('finalizarPedido', { pedidoId: '741', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.equal(f.etiqueta, false, 'na conferência ainda não tinha etiqueta');
  B.semEtiqueta = []; // comprou a etiqueta depois
  const r = ok(await api('reimprimirEtiqueta', { pedidoId: '741', bancada: 2 }, op.sessao));
  assert.equal(r.etiquetaNova, true);
  const imp = await sql`select tipo, bancada from impressoes where pedido_id='741' and tipo='ETIQUETA'`;
  assert.equal(imp.length, 1, 'a etiqueta foi para a fila'); assert.equal(imp[0].bancada, 2);
  const r2 = ok(await api('reimprimirEtiqueta', { pedidoId: '741', bancada: 1 }, op.sessao));
  assert.equal(r2.etiquetaNova, false, 'já tem etiqueta: só reimprime');
  assert.equal((await sql`select count(*)::int n from impressoes where pedido_id='741' and tipo='ETIQUETA'`)[0].n, 1, 'não duplica');
  delete B.pedidos[741];
});

await t('Melhor Envio · Standard é a J&T (pedido do Fabrício, 08/12/2026)', async () => {
  await sql`insert into separacoes(pedido_id, numero, cliente, status, transportadora, criado_em) values ('JT1','9901','Fabricio Teste','ABERTO','MELHOR ENVIO · Standard', now()) on conflict (pedido_id) do nothing`;
  const g = ok(await api('gruposTransp', {}, adm.sessao));
  assert.ok(g.includes('J&T'), 'o grupo J&T aparece'); assert.ok(!g.some(x => /melhor ?envio/i.test(x)), 'e não sobra "Melhor Envio" solto');
  await sql`delete from separacoes where pedido_id='JT1'`;
});

await t('mesma caixa: só o mesmo cliente de verdade (CPF/CNPJ; sem ele, a cidade), não só o mesmo nome', async () => {
  const ped = (n, contato, cidade) => ({ id: n, numero: n + 1000, numeroLoja: '', data: '2026-11-20', contato: { nome: 'Maria Celulares', ...contato }, situacao: { id: 6 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 3, servico: 'PAC' }], ...(cidade ? { etiqueta: { municipio: cidade, uf: 'PR' } } : {}) },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] });
  B.pedidos[531] = ped(531, { numeroDocumento: '111.111.111-11' }, 'Cianorte');
  B.pedidos[532] = ped(532, { numeroDocumento: '222.222.222-22' }, 'Cianorte'); // homônima, outro CPF
  B.pedidos[533] = ped(533, {}, 'Maringá');   // sem CPF: compara a cidade
  B.pedidos[534] = ped(534, {}, 'Maringá');
  B.pedidos[535] = ped(535, {}, 'Londrina');
  B.pedidos[536] = ped(536, { numeroDocumento: '11111111111' }, 'Curitiba'); // mesmo CPF da 531, outra cidade: é a mesma pessoa
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const ids = [531, 532, 533, 534, 535, 536].map(String);
  assert.equal((await sql`select cliente_doc from separacoes where pedido_id='531'`)[0].cliente_doc, '11111111111', 'guarda o CPF só com os números');
  assert.equal((await sql`select cliente_cidade from separacoes where pedido_id='533'`)[0].cliente_cidade, 'MARINGA/PR');
  const jn = async id => ok(await api('abrirSeparacao', { pedidoId: id }, op.sessao)).juntos.map(x => x.id).sort();
  assert.deepEqual(await jn('531'), ['536'], 'CPF igual junta (mesmo em outra cidade); CPF diferente (homônima) não');
  assert.deepEqual(await jn('532'), [], 'homônima com outro CPF: não pergunta "mesma caixa"');
  assert.deepEqual(await jn('533'), ['534'], 'sem CPF: mesma cidade junta, outra cidade não');
  assert.deepEqual(await jn('535'), [], 'sem CPF e outra cidade: não junta');
  // o servidor confere a lista da tela: pedido de outro cliente não entra na mesma caixa (tela antiga ou chamada à mão)
  await sql`update separacoes set status='SEPARADO' where pedido_id in ('531','532')`;
  assert.match((await api('finalizarPedido', { pedidoId: '532', bancada: 1, conferidos: { 'CB-1-CC': 1 }, juntos: [{ pedidoId: '531', conferidos: { 'CB-1-CC': 1 } }] }, op.sessao)).erro, /não é do mesmo cliente/);
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id in ('531','532') and conferido_em is not null`)[0].n, 0, 'nada ficou conferido');
  await sql`update separacoes set status='ABERTO' where pedido_id in ('531','532')`;
  // pedido antigo, buscado antes das colunas novas (null): vale só o nome, como era
  await sql`update separacoes set cliente_doc=null where pedido_id='532'`;
  assert.deepEqual(await jn('532'), ['531', '533', '534', '535', '536']);
  for (const n of ids) delete B.pedidos[n]; await sql`delete from separacoes where pedido_id = any(${ids})`;
});
await t('pedido conferido: situação não escolhida e planilha não ligada aparecem como "não configurado", não como feito', async () => {
  const guard = await sql`select chave, valor from config where chave in ('SIT_CONFERIDO','PLANILHA_URL')`;
  await sql`delete from config where chave in ('SIT_CONFERIDO','PLANILHA_URL')`;
  try {
    B.pedidos[541] = { id: 541, numero: 1541, numeroLoja: '', data: '2026-11-20', contato: { nome: 'Cliente Sem Config' }, situacao: { id: 6 },
      transporte: { contato: { nome: 'Braspress' } }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
    ok(await api('separacao', { atualizar: true }, op.sessao));
    await sql`update separacoes set status='SEPARADO' where pedido_id='541'`;
    const f = ok(await api('finalizarPedido', { pedidoId: '541', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
    assert.match(f.naoSeAplica.situacao, /nenhuma situação escolhida/);
    assert.match(f.naoSeAplica.planilha, /não está ligada/);
    assert.equal(B.pedidos[541].situacao.id, 6, 'sem situação escolhida: nada muda no Bling');
  } finally {
    for (const g of guard) await sql`insert into config(chave, valor) values(${g.chave}, ${g.valor}) on conflict (chave) do update set valor=excluded.valor`;
    delete B.pedidos[541]; await sql`delete from separacoes where pedido_id='541'`;
  }
});
await t('mesma caixa: pedidos de Shopee e Mercado Livre nunca vão juntos (cada um sai com a etiqueta dele)', async () => {
  const ml = n => ({ id: n, numero: n + 500, numeroLoja: '2000' + String(n).padStart(12, '0'), data: '2026-11-20', contato: { nome: 'Comprador do ML' }, situacao: { id: 6 },
    itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] });
  B.pedidos[513] = ml(513); B.pedidos[514] = ml(514);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO' where pedido_id in ('513','514')`;
  const m = ok(await api('abrirSeparacao', { pedidoId: '513' }, op.sessao));
  assert.equal(m.transportadora, 'Mercado Livre'); assert.deepEqual(m.juntos, [], 'não oferece mesma caixa');
  assert.match((await api('finalizarPedido', { pedidoId: '513', conferidos: { 'CB-1-CC': 1 }, juntos: [{ pedidoId: '514', conferidos: { 'CB-1-CC': 1 } }] }, op.sessao)).erro, /Mercado Livre.*um de cada vez/);
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id in ('513','514') and conferido_em is not null`)[0].n, 0);
  delete B.pedidos[513]; delete B.pedidos[514]; await sql`delete from separacoes where pedido_id in ('513','514')`;
});
await t('situação no Bling: sem transição para a escolhida, vai para "Verificado Interno"; a busca refaz a que falhou', async () => {
  await sql`insert into config(chave, valor) values('SEP_NOMES', '{"461541":"Verificado Externo","461542":"Verificado Interno"}') on conflict (chave) do update set valor=excluded.valor`;
  const ped = n => ({ id: n, numero: n + 500, numeroLoja: '', data: '2026-11-20', contato: { nome: 'Venda Direta ' + n }, situacao: { id: 6 }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] });
  B.pedidos[517] = ped(517); B.pedidos[518] = ped(518);
  B.transicoes = { 517: [461542], 518: [] }; // 518: o Bling recusa tudo na hora do Concluir
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO' where pedido_id in ('517','518')`;
  const f1 = ok(await api('finalizarPedido', { pedidoId: '517', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.equal(B.pedidos[517].situacao.id, 461542, 'foi para Verificado Interno'); assert.ok(!f1.avisos.some(a => /Situação/.test(a)), JSON.stringify(f1.avisos));
  const f2 = ok(await api('finalizarPedido', { pedidoId: '518', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.ok(f2.avisos.some(a => /Não há transições/.test(a))); assert.equal(B.pedidos[518].situacao.id, 6);
  B.transicoes = { 518: [461542] }; await sql`update separacoes set conferido_em=now() - interval '10 minutes' where pedido_id='518'`;
  ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.equal(B.pedidos[518].situacao.id, 461542, 'a busca automática refez a troca de situação');
  const r = (await sql`select fora_da_lista, pendencias from separacoes where pedido_id='518'`)[0];
  assert.equal(r.fora_da_lista, true); assert.ok(r.pendencias.filter(p => p.tipo === 'situacao').every(p => p.resolvido), 'pendência resolvida sozinha');
  delete B.transicoes; delete B.pedidos[517]; delete B.pedidos[518]; await sql`delete from separacoes where pedido_id in ('517','518')`; await sql`delete from config where chave in ('SEP_NOMES','SIT_RETENTA')`;
});
await t('separado e não conferido fica na Separação depois de 24 h, marcado como atrasado', async () => {
  B.pedidos[515] = { id: 515, numero: 1015, numeroLoja: '', data: '2026-11-20', contato: { nome: 'Loja Esquecida' }, situacao: { id: 6 }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO', separado_em=now() - interval '10 days', criado_em=now() - interval '10 days' where pedido_id='515'`;
  const p = ok(await api('separacao', {}, op.sessao)).pedidos.find(x => x.id === '515');
  assert.ok(p, 'continua na lista'); assert.equal(p.atrasado, true); assert.ok(p.horas >= 60 && p.horas < 100, 'horas de expediente (10 dias corridos = uns 8 dias úteis): ' + p.horas);
  await sql`update separacoes set conferido_em=now() where pedido_id='515'`;
  assert.ok(!ok(await api('separacao', {}, op.sessao)).pedidos.some(x => x.id === '515'), 'conferido (separado há mais de 24 h): sai do bloco');
  delete B.pedidos[515]; await sql`delete from separacoes where pedido_id='515'`;
});
await t('atraso conta só horas de expediente (seg–sex 8h–19h, sábado 8h–13h, domingo não)', async () => {
  // "agora" = segunda 30/11/2026 às 9h de Brasília (12h UTC)
  const wms3 = criarWms({ db, fetch: fakeFetch, sleep: async () => {}, urlFuncao: 'https://x.supabase.co/functions/v1/wms', agora: () => new Date('2026-11-30T12:00:00Z') });
  const api3 = async (acao, dados) => (await (await tratar(wms3, new Request('https://x.supabase.co/functions/v1/wms', { method: 'POST', body: JSON.stringify({ acao, dados, sessao: op.sessao }) }))).json());
  const it = [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }];
  B.pedidos[591] = { id: 591, numero: 1091, numeroLoja: '', data: '2026-11-27', contato: { nome: 'Loja da Sexta' }, situacao: { id: 6 }, itens: it };
  B.pedidos[592] = { id: 592, numero: 1092, numeroLoja: '', data: '2026-11-25', contato: { nome: 'Loja da Quarta' }, situacao: { id: 6 }, itens: it };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update config set valor='24' where chave='ATRASO_HORAS'`; await sql`insert into config(chave, valor) select 'ATRASO_HORAS', '24' where not exists (select 1 from config where chave='ATRASO_HORAS')`;
  // sexta 17h: 2 h na sexta + 5 h no sábado + 0 no domingo + 1 h na segunda = 8 h (61 h corridas): não está atrasado
  await sql`update separacoes set criado_em='2026-11-27T20:00:00Z' where pedido_id='591'`;
  // quarta 8h: 11 + 11 + 11 + 5 + 0 + 1 = 39 h de expediente
  await sql`update separacoes set criado_em='2026-11-25T11:00:00Z' where pedido_id='592'`;
  const l = ok(await api3('separacao', {})).pedidos;
  const sx = l.find(x => x.id === '591'), qa = l.find(x => x.id === '592');
  assert.equal(sx.horas, 8); assert.equal(sx.atrasado, false, 'sexta à tarde não vira atrasado no fim de semana');
  assert.equal(qa.horas, 39); assert.equal(qa.atrasado, true);
  const a = ok(await api3('atrasados', {}));
  assert.ok(a.pedidos.some(x => x.id === '592' && x.horas === 39)); assert.ok(!a.pedidos.some(x => x.id === '591'), 'atrasados: só quem passou do limite em horas de expediente');
  for (const id of [591, 592]) delete B.pedidos[id]; await sql`delete from separacoes where pedido_id in ('591','592')`;
});
await t('horários de coleta: próxima coleta por transportadora, "passou das", sábado só de manhã, ordem da lista e Ajustes', async () => {
  // relógio parado (Brasília = UTC−3): sexta 04/12/2026
  let AG = '2026-12-04T12:45:00Z'; // sexta 9h45
  const wms4 = criarWms({ db, fetch: fakeFetch, sleep: async () => {}, urlFuncao: 'https://x.supabase.co/functions/v1/wms', agora: () => new Date(AG) });
  const api4 = async (acao, dados) => (await (await tratar(wms4, new Request('https://x.supabase.co/functions/v1/wms', { method: 'POST', body: JSON.stringify({ acao, dados, sessao: op.sessao }) }))).json());
  const it = [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }];
  const TR = { 601: 'CORREIOS · PAC CONTRATO AG', 602: 'Shopee Xpress', 603: 'BRASPRESS TRANSPORTES URGENTES LTDA', 604: 'TRANSPORTADORA QUALQUER LTDA',
    605: 'MELHOR ENVIO · Azul Cargo Express e-commerce', 606: 'RODONAVES TRANSPORTES E ENCOMENDAS LTDA', 607: 'CORREIOS · SEDEX' };
  for (const id of Object.keys(TR)) B.pedidos[id] = { id: +id, numero: 1000 + +id, numeroLoja: '', data: '2026-12-04', contato: { nome: 'Loja Coleta ' + id }, situacao: { id: 6 }, itens: it };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  for (const [id, tr] of Object.entries(TR)) await sql`update separacoes set transportadora=${tr}, criado_em='2026-12-04T10:00:00Z', status='ABERTO', separado_em=null, conferido_em=null where pedido_id=${id}`;
  await sql`update separacoes set criado_em='2026-12-04T17:45:00Z' where pedido_id='607'`; // entrou às 14h45, depois do limite das 14h30
  const meus = async () => ok(await api4('separacao', {})).pedidos.filter(p => TR[p.id]);
  const por = l => Object.fromEntries(l.map(p => [p.id, p]));
  // 9h45: cada um na coleta de hoje; Braspress com "abre às"; sem horário fica sem coleta e vai para depois
  let l = await meus(), m = por(l);
  assert.deepEqual([m[601].coleta.hora, m[605].coleta.hora, m[602].coleta.hora, m[603].coleta.hora, m[606].coleta.hora], ['10:00', '10:30', '11:00', '14:15', '14:30']);
  assert.equal(m[603].coleta.abre, '13:30'); assert.equal(m[601].coleta.dia, '2026-12-04'); assert.equal(m[601].coleta.grupo, 'Correios'); assert.equal(m[605].coleta.grupo, 'Melhor Envio');
  assert.equal(m[604].coleta, null, 'transportadora sem horário'); assert.ok(l.every(p => p.passou === null));
  assert.equal(m[601].coleta.em, '2026-12-04T13:00:00.000Z', '10h de Brasília');
  assert.deepEqual(l.filter(p => p.id !== '607').map(p => p.id), ['601', '605', '602', '603', '606', '604'], 'ordem da próxima coleta; sem horário no fim');
  // 15h: o limite do dia passou sem conferir; a próxima é a de amanhã (sábado só os da manhã) ou a de segunda
  AG = '2026-12-04T18:00:00Z'; l = await meus(); m = por(l);
  assert.equal(m[605].coleta.hora, '16:00'); assert.equal(m[605].coleta.dia, '2026-12-04'); assert.equal(m[605].passou, '10:30');
  assert.equal(m[601].passou, '14:30'); assert.deepEqual([m[601].coleta.dia, m[601].coleta.hora], ['2026-12-05', '10:00'], 'sábado: só o horário da manhã');
  assert.deepEqual([m[602].coleta.dia, m[602].coleta.hora, m[602].passou], ['2026-12-05', '11:00', '11:00']);
  assert.deepEqual([m[603].coleta.dia, m[603].coleta.hora, m[603].passou], ['2026-12-07', '14:15', '14:15'], 'Braspress não tem sábado: segunda');
  assert.deepEqual([m[606].coleta.dia, m[606].passou], ['2026-12-07', '14:30']);
  assert.deepEqual([m[607].coleta.dia, m[607].coleta.hora, m[607].passou], ['2026-12-05', '10:00', null], 'entrou depois do último limite: vai para o primeiro do próximo dia, sem "passou"');
  assert.deepEqual(l.map(p => p.id), ['605', '604', '601', '607', '602', '603', '606'], 'coleta de hoje, depois sem horário, depois os dos próximos dias');
  // separado esperando a bancada também tem coleta; conferido não
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id='607'`;
  assert.equal(por(await meus())[607].coleta.hora, '10:00');
  await sql`update separacoes set conferido_em=now() where pedido_id='607'`;
  assert.equal(por(await meus())[607].coleta, null, 'conferido não tem mais coleta');
  // sábado 12h: Correios passou das 10h e vai para segunda; Braspress não tinha coleta no sábado (não "passou")
  AG = '2026-12-05T15:00:00Z'; m = por(await meus());
  assert.deepEqual([m[601].coleta.dia, m[601].coleta.hora, m[601].passou], ['2026-12-07', '10:00', '10:00']);
  assert.equal(m[603].passou, null);
  // domingo: nada passa; tudo para segunda
  AG = '2026-12-06T15:00:00Z'; m = por(await meus());
  assert.deepEqual([m[601].coleta.dia, m[601].passou, m[602].coleta.hora], ['2026-12-07', null, '11:00']);
  // Ajustes da Separação: o admin troca os horários (salva na hora); horário inválido é recusado; só admin; null volta ao padrão
  const c0 = ok(await api('config', {}, adm.sessao)); assert.equal(c0.coletasMudou, false); assert.equal(c0.coletas.length, 5);
  const novo = JSON.parse(JSON.stringify(c0.coletas)); novo[1].horarios = [{ ate: '09:00', sab: true }]; novo[0].fams.push('Correios'); // Correios repetido: fica só no 1º grupo
  const c1 = ok(await api('salvarConfig', { coletas: novo }, adm.sessao));
  assert.equal(c1.coletasMudou, true); assert.ok(c1.coletas[0].fams.includes('Correios')); assert.ok(!c1.coletas[1].fams.includes('Correios'), 'transportadora só num grupo');
  AG = '2026-12-04T12:45:00Z'; m = por(await meus());
  assert.equal(m[601].coleta.hora, '11:00', 'Correios passou para o grupo "Levar no ponto"');
  novo[0].fams.pop(); ok(await api('salvarConfig', { coletas: novo }, adm.sessao)); m = por(await meus());
  assert.deepEqual([m[601].coleta.dia, m[601].coleta.hora, m[601].passou], ['2026-12-05', '09:00', '09:00'], 'novo horário vale na hora');
  assert.match((await api('salvarConfig', { coletas: [{ nome: 'X', fams: ['Correios'], horarios: [{ ate: '25:00' }] }] }, adm.sessao)).erro, /Horário inválido em X/);
  assert.match((await api('salvarConfig', { coletas: [{ nome: 'B', fams: ['Braspress'], horarios: [{ abre: '15:00', ate: '14:15' }] }] }, adm.sessao)).erro, /abre às" tem que ser antes/);
  assert.match((await api('salvarConfig', { coletas: [] }, op.sessao)).erro, /administrador|Só administradores/);
  const c2 = ok(await api('salvarConfig', { coletas: null }, adm.sessao)); assert.equal(c2.coletasMudou, false); assert.equal(c2.coletas[1].horarios[1].ate, '14:30');
  // mesmo cliente (mesmo CNPJ), ex.: a máquina com o frete (Azul) e os acessórios sem horário: ficam juntos, com a coleta de quem tem o frete
  await sql`update separacoes set cliente_doc = pedido_id where pedido_id = any(${Object.keys(TR)})`;
  await sql`update separacoes set cliente_doc = '34761096000122' where pedido_id in ('604', '605')`;
  await sql`update separacoes set cliente_doc = '' where pedido_id = '602'`;
  AG = '2026-12-04T12:45:00Z'; l = await meus(); m = por(l);
  assert.deepEqual([m[604].coleta.hora, m[604].coletaDoJunto], ['10:30', m[605].numero], 'sem horário pega a coleta do pedido com frete');
  assert.deepEqual(m[604].junto.map(j => j.numero), [m[605].numero]); assert.deepEqual(m[605].junto.map(j => j.numero), [m[604].numero]);
  assert.equal(m[601].junto, undefined, 'cliente diferente não junta');
  const ids = l.filter(p => p.id !== '607').map(p => p.id); assert.equal(Math.abs(ids.indexOf('604') - ids.indexOf('605')), 1, 'lado a lado na lista');
  for (const id of Object.keys(TR)) delete B.pedidos[id]; await sql`delete from separacoes where pedido_id = any(${Object.keys(TR)})`;
});
await t('abrir pedido ou lote só para olhar não prende; a 1ª linha separada passa para o nome de quem separa', async () => {
  const it = [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }];
  B.pedidos[593] = { id: 593, numero: 1093, numeroLoja: '', data: '2026-11-30', contato: { nome: 'Loja Olhada A' }, situacao: { id: 6 }, itens: it };
  B.pedidos[594] = { id: 594, numero: 1094, numeroLoja: '', data: '2026-11-30', contato: { nome: 'Loja Olhada B' }, situacao: { id: 6 }, itens: it };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const st = async () => (await sql`select pedido_id, status, usuario, iniciado_em from separacoes where pedido_id in ('593','594') order by pedido_id`).map(r => [r.pedido_id, r.status, r.usuario, r.iniciado_em ? new Date(r.iniciado_em).toISOString() : null]);
  const p = ok(await api('abrirSeparacao', { pedidoId: '593' }, op.sessao));
  assert.equal(p.status, 'ABERTO');
  const L = ok(await api('abrirLote', { pedidoIds: ['593', '594'] }, op.sessao));
  assert.ok(L.inicio, 'o lote devolve o início da viagem');
  assert.deepEqual(await st(), [['593', 'ABERTO', '', null], ['594', 'ABERTO', '', null]], 'abrir o lote e desistir não prende nenhum pedido');
  const l0 = L.linhas[0], end = l0.enderecos.length ? { endereco: l0.enderecos[0].completo } : { semEndereco: true };
  ok(await api('separarLote', { pedidoIds: ['593', '594'], chave: l0.chave, qtd: 1, inicio: L.inicio, ...end }, op.sessao));
  let s1 = await st();
  assert.deepEqual(s1.map(x => x.slice(0, 3)), [['593', 'SEPARADO', 'Eduardo'], ['594', 'ABERTO', '']], 'só o pedido que recebeu a parte passa a ser de quem separa');
  assert.equal(s1[0][3], new Date(L.inicio).toISOString());
  const L2 = ok(await api('separarLote', { pedidoIds: ['593', '594'], chave: l0.chave, qtd: 2, inicio: L.inicio, ...end }, op.sessao));
  s1 = await st();
  assert.equal(s1[1][3], s1[0][3], 'o mesmo início em todos os pedidos da viagem (o indicador reconhece o lote)');
  assert.ok(L2.pedidos.every(x => 'usuario' in x), 'o lote diz quem está com cada pedido (a tela pergunta antes de assumir)');
  // pedido de outra pessoa: abrir não muda o dono (a tela pergunta "Fulano está separando. Assumir?")
  await sql`update separacoes set status='SEPARANDO', usuario='Eduardo', lidos='{}'::jsonb where pedido_id='594'`;
  const pa = ok(await api('abrirSeparacao', { pedidoId: '594' }, adm.sessao));
  assert.equal(pa.status, 'SEPARANDO'); assert.equal(pa.usuario, 'Eduardo', 'abrir não troca o dono');
  // reserva leve ao abrir: quem abre para separar fica com o pedido por 10 min; o outro é avisado e o lote não toma a reserva
  await sql`update separacoes set status='ABERTO', usuario='', aberto_por='', aberto_em=null where pedido_id='594'`;
  const aberto = async () => (await sql`select aberto_por from separacoes where pedido_id='594'`)[0].aberto_por;
  assert.ok(!ok(await api('abrirSeparacao', { pedidoId: '594', reservar: true }, op.sessao)).reservadoPor, 'ninguém tinha aberto');
  assert.equal(await aberto(), 'Eduardo');
  const r2 = ok(await api('abrirSeparacao', { pedidoId: '594', reservar: true }, adm.sessao));
  assert.equal(r2.reservadoPor, 'Eduardo'); assert.equal(r2.reservadoMin, 0); assert.equal(r2.status, 'ABERTO', 'o status não muda');
  assert.equal(await aberto(), 'Eduardo', 'o segundo não toma a reserva sem assumir');
  assert.equal(ok(await api('separacao', {}, adm.sessao)).pedidos.find(x => x.id === '594').abertoPor, 'Eduardo', 'a lista mostra quem abriu');
  assert.deepEqual(ok(await api('abrirLote', { pedidoIds: ['594'], reservar: true }, adm.sessao)).reservados.map(x => x.por), ['Eduardo'], 'o lote avisa');
  ok(await api('reservarSeparacao', { pedidoIds: ['594'] }, adm.sessao));
  assert.notEqual(await aberto(), 'Eduardo', 'assumiu');
  await sql`update separacoes set aberto_em = now() - interval '11 minutes' where pedido_id='594'`;
  assert.equal(ok(await api('separacao', {}, op.sessao)).pedidos.find(x => x.id === '594').abertoPor, '', 'depois de 10 min a reserva vence');
  assert.ok(!ok(await api('abrirSeparacao', { pedidoId: '594', reservar: true }, op.sessao)).reservadoPor);
  assert.equal(await aberto(), 'Eduardo');
  for (const id of [593, 594]) delete B.pedidos[id]; await sql`delete from separacoes where pedido_id in ('593','594')`;
});
await t('nota do pedido olhada antes da bancada: sem nota, não autorizada e autorizada (a DANFE fica guardada para o Concluir)', async () => {
  B.pedidos[595] = { id: 595, numero: 1095, numeroLoja: '', data: '2026-11-30', contato: { nome: 'Loja da Nota' }, situacao: { id: 6 }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const velho = s => sql`update separacoes set nota = jsonb_set(nota, '{em}', to_jsonb((now() - make_interval(secs => ${s}))::text)) where pedido_id='595'`;
  let n = ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao));
  assert.equal(n.estado, 'sem');
  let c0 = B.calls; n = ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao));
  assert.equal(n.estado, 'sem'); assert.equal(B.calls, c0, 'guardado no pedido: não pergunta ao Bling de novo antes de 1 min');
  B.pedidos[595].notaFiscal = { id: 9002 };
  await velho(20); c0 = B.calls; ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao)); assert.equal(B.calls, c0, 'sem forçar: espera 1 min');
  n = ok(await api('notaDoPedido', { pedidoId: '595', forcar: true }, op.sessao));
  assert.equal(n.estado, 'pendente'); assert.equal(n.numero, '000124'); assert.match(n.msg, /não foi autorizada/);
  B.pedidos[595].notaFiscal = { id: 9001 }; await velho(120);
  n = ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao));
  assert.equal(n.estado, 'ok'); assert.equal(n.numero, '123'); assert.ok(!('dados' in n), 'a tela não recebe a DANFE inteira');
  // Bling fora do ar: não vira aviso de nota (estado erro, a tela não mostra nada)
  await velho(3600); B.semEscopoNfe = true;
  assert.equal(ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao)).estado, 'erro');
  // nota autorizada olhada há pouco: o Concluir usa a DANFE guardada (aqui o Bling recusaria as notas)
  B.semEscopoNfe = false; await velho(120); ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao)); B.semEscopoNfe = true;
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id='595'`;
  const f = ok(await api('finalizarPedido', { pedidoId: '595', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.equal(f.danfe, true, 'DANFE saiu com o que já estava guardado: ' + f.avisos.join(' | '));
  // a nota do pedido mudou depois de olhada (cancelada e emitida outra): o Concluir não usa a DANFE guardada
  await sql`delete from impressoes where pedido_id='595'`;
  await sql`update separacoes set conferido_em=null, conferido_por='', pendencias='[]'::jsonb where pedido_id='595'`;
  await velho(120); B.semEscopoNfe = false; ok(await api('notaDoPedido', { pedidoId: '595' }, op.sessao)); B.semEscopoNfe = true;
  B.pedidos[595].notaFiscal = { id: 9002 };
  const f2 = ok(await api('finalizarPedido', { pedidoId: '595', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.notEqual(f2.danfe, true, 'nota trocada: não imprime a DANFE da nota antiga');
  B.semEscopoNfe = false;
  await sql`delete from impressoes where pedido_id='595'`; delete B.pedidos[595]; await sql`delete from separacoes where pedido_id='595'`;
});
await t('reabrir: devolve só o que o pedido levou; pedido conferido e produto tirado à mão não voltam', async () => {
  const cb = await pid('CB-1-CC');
  const X = (await sql`select e.codigo from enderecos e where not exists (select 1 from produto_enderecos pe where pe.endereco=e.codigo) order by e.codigo limit 1`)[0].codigo;
  ok(await api('vincularEndereco', { produtoId: cb, endereco: X }, op.sessao));
  ok(await api('quantidadeEndereco', { produtoId: cb, endereco: X, quantidade: 10 }, op.sessao));
  B.pedidos[516] = { id: 516, numero: 1016, numeroLoja: '', data: '2026-11-20', contato: { nome: 'Loja Reaberta' }, situacao: { id: 6 }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const qtd = async () => { const r = (await sql`select quantidade from produto_enderecos where produto_id=${cb} and endereco=${X}`)[0]; return r ? Number(r.quantidade) : null; };
  const chave = ok(await api('abrirSeparacao', { pedidoId: '516' }, op.sessao)).linhas[0].chave;
  const sep = n => api('separarLinha', { pedidoId: '516', chave, endereco: X, qtd: n }, op.sessao);
  ok(await sep(2)); assert.equal(await qtd(), 8);
  ok(await sep(1)); assert.equal(await qtd(), 9, 'corrigiu para 1: volta 1 para a prateleira');
  ok(await api('reabrirSeparacao', { pedidoId: '516' }, adm.sessao));
  assert.equal(await qtd(), 10, 'reabrir devolve só o que o pedido levou (1), não 2');
  ok(await sep(2)); assert.equal(await qtd(), 8);
  await sql`update separacoes set conferido_em=now() where pedido_id='516'`;
  const rc = ok(await api('reabrirSeparacao', { pedidoId: '516' }, adm.sessao));
  assert.equal(await qtd(), 8, 'pedido já conferido foi embora: a prateleira não ganha nada');
  assert.ok(rc.avisos.some(a => /já conferido/.test(a)));
  await sql`update separacoes set conferido_em=null where pedido_id='516'`;
  ok(await sep(2)); assert.equal(await qtd(), 6);
  ok(await api('desvincularEndereco', { produtoId: cb, endereco: X }, op.sessao)); // tirado à mão da prateleira
  const rt = ok(await api('reabrirSeparacao', { pedidoId: '516' }, adm.sessao));
  assert.equal(await qtd(), null, 'não volta para a prateleira de onde foi tirado à mão');
  assert.ok(rt.avisos.some(a => /não voltaram/.test(a)));
  delete B.pedidos[516]; await sql`delete from separacoes where pedido_id='516'`;
});
await t('Braspress (sem etiqueta de envio): sai só a DANFE, sem aviso de etiqueta', async () => {
  B.pedidos[513] = { id: 513, numero: 1013, numeroLoja: '', data: '2026-11-23', contato: { nome: 'Jonas Gabriel' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'BRASPRESS TRANSPORTES URGENTES LTDA' } }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO' where pedido_id='513'`;
  const antes = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  const f = ok(await api('finalizarPedido', { pedidoId: '513', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.equal(f.etiqueta, false); assert.equal(f.soDanfe, true); assert.equal(f.danfe, true);
  assert.ok(!f.avisos.some(a => /etiqueta/i.test(a)), 'sem aviso de etiqueta de envio: ' + f.avisos.join(' | '));
  const imp = await sql`select tipo from impressoes where id > ${antes} order by id`;
  assert.deepEqual(imp.map(x => x.tipo), ['DANFE'], 'só a DANFE vai para a bancada');
  const sp = ok(await api('separados', { dias: 30 }, op.sessao)), x = sp.find(y => y.id === '513');
  assert.ok(x && x.conferidoEm && x.conferidoPor, 'lista de separados traz o pedido com quem conferiu'); assert.ok(sp.every(y => y.separadoEm), 'só separados');
  delete B.pedidos[513];
});
await t('entrega na cidade / em mãos (planilha): sem logística no Bling, a planilha é lida de novo; o Concluir não pede etiqueta nem DANFE', async () => {
  for (const [id, nome] of [[596, 'Correa Fabri Teste'], [597, 'Em Maos Teste']])
    B.pedidos[id] = { id, numero: 1000 + id, numeroLoja: '', data: '2026-11-23', contato: { nome }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
      transporte: {}, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  B.planilhaEnvio = {}; await sql`delete from config where chave='PLAN_TRANSP'`;
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const tr = async id => (await sql`select transportadora from separacoes where pedido_id=${id}`)[0].transportadora;
  assert.equal(await tr('596'), '', 'chegou sem a linha na planilha: fica sem transportadora');
  // a planilha ganhou a FORMA DE ENVIO depois: a busca lê de novo (a cada 20 min por pedido)
  B.planilhaEnvio['Correa Fabri Teste'] = 'cidade'; await sql`delete from config where chave='PLAN_TRANSP'`;
  ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.equal(await tr('596'), 'cidade');
  const ls = ok(await api('separacao', {}, op.sessao)).pedidos, p596 = ls.find(x => x.id === '596');
  assert.ok(p596 && !p596.coleta, 'cidade não tem horário de coleta');
  // o 597 só ganhou a linha da planilha depois da busca: o Concluir lê de novo
  B.planilhaEnvio['Em Maos Teste'] = 'EM MÃOS'; await sql`update config set valor='{"597":' || (extract(epoch from now())*1000)::bigint || '}' where chave='PLAN_TRANSP'`;
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id in ('596','597')`;
  for (const [id, local] of [['596', 'Cidade'], ['597', 'Cidade']]) {
    const antes = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
    const f = ok(await api('finalizarPedido', { pedidoId: id, bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
    assert.equal(f.local, local); assert.equal(f.etiqueta, false); assert.equal(f.danfe, false);
    assert.ok(!f.avisos.some(a => /etiqueta|DANFE/i.test(a)), 'sem aviso de etiqueta nem DANFE: ' + f.avisos.join(' | '));
    assert.deepEqual(await sql`select tipo from impressoes where id > ${antes}`, [], 'nada vai para a bancada');
    const pend = (await sql`select pendencias from separacoes where pedido_id=${id}`)[0].pendencias;
    assert.ok(!pend.some(x => ['etiqueta', 'danfe'].includes(x.tipo)), 'sem pendência de etiqueta/DANFE');
  }
  assert.equal(await tr('597'), 'EM MÃOS', 'o Concluir guardou a forma de envio da planilha');
  delete B.pedidos[596]; delete B.pedidos[597]; B.planilhaEnvio = {};
});
await t('Shopee e Mercado Livre: só a etiqueta de envio, sem DANFE', async () => {
  // como o Bling manda de verdade: Mercado Livre só com o serviço (e o nome de quem recebe), Shopee só pelo número da loja
  for (const [id, tr, loja] of [[514, '', '26112458W6UHUK'], [515, 'Ayrton Garcia Dias', '2000016167201123']]) {
    B.pedidos[id] = { id, numero: 1000 + id, numeroLoja: loja, data: '2026-11-23', contato: { nome: 'Cliente ' + id }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
      transporte: { contato: { nome: tr }, volumes: id === 515 ? [{ id: 9, servico: 'Normal (100009)' }] : [] }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  }
  const ls = ok(await api('separacao', { atualizar: true }, op.sessao)).pedidos;
  assert.equal(ls.find(x => x.id === '514').transportadora, 'Shopee', 'Shopee pelo número da loja');
  assert.equal(ls.find(x => x.id === '515').transportadora, 'Mercado Livre', 'Mercado Livre pelo número da loja, só o nome');
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id in ('514','515')`;
  for (const id of ['514', '515']) {
    const antes = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
    const f = ok(await api('finalizarPedido', { pedidoId: id, bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
    assert.equal(f.etiqueta, true); assert.equal(f.danfe, false); assert.equal(f.semDanfe, true);
    assert.ok(!f.avisos.some(a => /DANFE/i.test(a)), 'sem aviso de DANFE');
    assert.deepEqual((await sql`select tipo from impressoes where id > ${antes} order by id`).map(x => x.tipo), ['ETIQUETA'], id + ': só a etiqueta');
    // DANFE antiga (de antes da regra) não sai no "Imprimir de novo"
    await sql`insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario,tipo,dados,status) values(1,${id},${'1' + id},'x','','teste','DANFE','{}'::jsonb,'IMPRESSA')`;
    ok(await api('reimprimirEtiqueta', { pedidoId: id, bancada: 2 }, op.sessao));
    assert.deepEqual((await sql`select tipo from impressoes where pedido_id=${id} and status='PENDENTE' order by id`).map(x => x.tipo), ['ETIQUETA'], id + ': reimprime só a etiqueta');
  }
  delete B.pedidos[514]; delete B.pedidos[515];
});
await t('cópias de anúncio da Shopee: caixa vira a principal e kit de acessórios vira os componentes, em todo lugar', async () => {
  await sql`insert into produtos(id,codigo,nome,formato,tipo_estoque,componentes,situacao,visivel) values
    ('21','CXCELHD50-V1','Caixa de Película Transparente 50un Anúncio Shopee','E','V','[{"id":"2","q":50}]','A',false),
    ('22','KIT-2-PLAQ-V1','Kit 2 Plaquinhas Anúncio Shopee','E','V','[{"id":"4","q":2}]','A',false)
    on conflict (id) do nothing`;
  B.pedidos[516] = { id: 516, numero: 1016, numeroLoja: 'SHP-1', data: '2026-11-23', contato: { nome: 'Cliente Shopee' }, situacao: { id: 6 }, transporte: { contato: { nome: 'Shopee Xpress' } },
    itens: [{ codigo: 'CXCELHD50-V1', descricao: 'Caixa de Película Transparente 50un Anúncio Shopee', quantidade: 2, produto: { id: 21 } },
            { codigo: 'KIT-2-PLAQ-V1', descricao: 'Kit 2 Plaquinhas Anúncio Shopee', quantidade: 1, produto: { id: 22 } },
            { codigo: 'FPRCEL-HD', descricao: 'FILME AVULSO', quantidade: 30, produto: { id: 2 } }] }; // 30 filmes = 0,6 cx de 50
  const lsep = ok(await api('separacao', { atualizar: true }, op.sessao)), ped = lsep.pedidos.find(x => x.id === '516');
  assert.deepEqual(ped.vendidos.map(v => [v.codigo, v.qtd]).sort(), [['CXCELHD50', 2.6], ['PLAQUINHA', 2]], 'na lista: a caixa principal (com o filme avulso: 2 + 0,6 cx) e os componentes do kit');
  const P = ok(await api('abrirSeparacao', { pedidoId: '516' }, op.sessao));
  const cx = P.linhas.find(l => l.porCaixa), lp = P.linhas.find(l => l.codigo === 'PLAQUINHA');
  assert.equal(cx.codigo, 'CXCELHD50', 'linha da caixa com o SKU principal'); assert.equal(cx.qtd, 2.6, 'filme avulso entra na linha da caixa, em caixas com vírgula'); assert.equal(cx.porCaixa, 50);
  assert.equal(P.linhas.filter(l => l.porCaixa).length, 1, 'uma linha só para a caixa');
  assert.ok(lp && lp.qtd === 2, 'kit de acessórios vira 2 plaquinhas'); assert.ok(!P.linhas.some(l => /-V1$/.test(l.codigo)), 'nenhuma cópia de anúncio nas linhas');
  assert.ok(P.confere.find(v => v.codigo === 'CXCELHD50').codigos.includes('FPRCEL-HD'), 'na conferência a caixa principal aceita o código do filme');
  const prods = ok(await api('listarProdutos', {}, op.sessao)).produtos;
  assert.ok(!prods.some(p => /-V1$/.test(p.codigo)), 'aba Produtos sem cópias de anúncio'); assert.ok(!prods.some(p => p.codigo === 'KIT-2-PLAQ-V1'));
  assert.equal(prods.find(p => p.codigo === 'FPRCEL-HD').caixa, 'CXCELHD50', 'filme em caixas pela caixa principal');
  // contagem: filme de caixa ligada entra mesmo desligado (com o nome da caixa); saídas e aprovações marcam a caixa
  const vis = await sql`select id, visivel from produtos where id in ('1','2')`;
  await sql`update produtos set visivel=true where id='1'`; await sql`update produtos set visivel=false where id='2'`;
  await sql`delete from config where chave like 'CONTAGEM_%'`;
  const cont = ok(await api('contagemDoDia', {}, op.sessao)), fl = cont.find(x => x.codigo === 'FPRCEL-HD');
  assert.ok(fl, 'filme de caixa ligada entra na contagem'); assert.equal(fl.pack.qtd, 50);
  for (const r of vis) await sql`update produtos set visivel=${r.visivel} where id=${r.id}`;
  await sql`delete from config where chave like 'CONTAGEM_%'`;
  ok(await api('saida', { produtoId: '2', quantidade: 10, motivo: 'Uso interno' }, op.sessao));
  const pd = ok(await api('pendentes', {}, adm.sessao)).find(x => x.codigo === 'FPRCEL-HD' && x.tipo === 'SAIDA');
  assert.equal(pd.porCaixa, 50); assert.equal(pd.quantidade, 10, 'a quantidade continua em filmes (a tela mostra 0,2 cx)');
  assert.equal(ok(await api('minhasSaidas', {}, op.sessao)).find(x => x.codigo === 'FPRCEL-HD').porCaixa, 50);
  ok(await api('decidir', { id: pd.id, aprovar: false }, adm.sessao));
  delete B.pedidos[516];
});
await t('Loggi: aparece só como Loggi e imprime etiqueta + DANFE', async () => {
  B.pedidos[518] = { id: 518, numero: 1018, numeroLoja: '', data: '2026-11-24', contato: { nome: 'Cliente Loggi' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'LOGGI' }, volumes: [{ id: 11, servico: 'Econômico (Dropoff)' }] }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  assert.equal(ok(await api('separacao', { atualizar: true }, op.sessao)).pedidos.find(x => x.id === '518').transportadora, 'Loggi');
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id='518'`;
  const antes = (await sql`select coalesce(max(id),0)::int m from impressoes`)[0].m;
  const f = ok(await api('finalizarPedido', { pedidoId: '518', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  assert.equal(f.etiqueta, true); assert.equal(f.danfe, true);
  assert.deepEqual((await sql`select tipo from impressoes where id > ${antes} order by id`).map(x => x.tipo), ['ETIQUETA', 'DANFE']);
  delete B.pedidos[518];
});
await t('permissões por usuário: telas e ações que o admin liga e desliga (o servidor confere)', async () => {
  const opId = op.usuario.id, id = await idDe('CB-1-CC');
  let us = ok(await api('usuarios', {}, adm.sessao)), eu = us.find(x => x.id === opId);
  assert.ok(eu.perms.includes('saida') && !eu.perms.includes('aprov') && !eu.perms.includes('direto'), 'operador começa sem Aprovações e sem lançar direto');
  assert.ok(ok(await api('eu', {}, op.sessao)).perms.includes('saida'));
  assert.match((await api('pendentes', {}, op.sessao)).erro, /permissão/);
  // tira a Saída e dá Aprovações + lançar direto
  us = ok(await api('salvarUsuario', { id: opId, permissoes: ['separar', 'contagem', 'aprov', 'direto', 'xyz'] }, adm.sessao)); eu = us.find(x => x.id === opId);
  assert.deepEqual(eu.perms.sort(), ['aprov', 'contagem', 'direto', 'separar'], 'guarda só as chaves conhecidas'); assert.equal(eu.padrao, false);
  assert.match((await api('saida', { produtoId: id, quantidade: 1, motivo: 'Uso interno' }, op.sessao)).erro, /permissão para dar saída/);
  assert.ok(Array.isArray(ok(await api('pendentes', {}, op.sessao))), 'com Aprovações, vê as pendências');
  assert.match((await api('salvarConfig', { porDia: 3 }, op.sessao)).erro, /administradores/, 'o resto do admin continua fechado');
  // "Criar endereços" é separado de "Excluir endereços e imprimir etiquetas"
  const rCria = { rua: 97, profundidades: 1, niveis: 1, lados: ['LA'] };
  ok(await api('salvarUsuario', { id: opId, permissoes: ['end', 'enderecos'] }, adm.sessao));
  assert.match((await api('gerarEnderecos', rCria, op.sessao)).erro, /permissão/, 'só "enderecos" não cria');
  ok(await api('salvarUsuario', { id: opId, permissoes: ['end', 'criarEnd'] }, adm.sessao));
  assert.equal(ok(await api('gerarEnderecos', rCria, op.sessao)).criados, 1, 'com "criarEnd" cria');
  assert.match((await api('excluirEndereco', { endereco: 'R97-LA-P1-1' }, op.sessao)).erro, /permissão/, '"criarEnd" não exclui');
  assert.match((await api('liberarSemSaldo', {}, op.sessao)).erro, /permissão/, '"criarEnd" não libera');
  ok(await api('excluirEndereco', { endereco: 'R97-LA-P1-1' }, adm.sessao));
  // com Saída + direto: a saída do operador vai mesmo assim para Aprovações (decisão 0017); a entrada vai direto
  ok(await api('salvarUsuario', { id: opId, permissoes: ['saida', 'estoque', 'direto'] }, adm.sessao));
  const antes = B.saldo[3], r = ok(await api('saida', { produtoId: id, quantidade: 1, motivo: 'Uso interno' }, op.sessao));
  assert.ok(r.pendente, 'saída do operador sempre pendente'); assert.equal(B.saldo[3], antes, 'não mexeu no Bling antes da aprovação');
  await sql`delete from movimentos where id = (select max(id) from movimentos where tipo='SAIDA' and status='PENDENTE')`; // não atrapalha os testes de Aprovações
  const re = ok(await api('entrada', { produtoId: id, quantidade: 1, motivo: 'Compra / chegada de fornecedor' }, op.sessao));
  assert.ok(!re.pendente); assert.equal(B.saldo[3], antes + 1, 'entrada com "direto" lança no Bling');
  ok(await api('saida', { produtoId: id, quantidade: 2, motivo: 'Uso interno' }, adm.sessao)); assert.equal(B.saldo[3], antes - 1, 'admin dá baixa direto');
  // volta ao padrão
  eu = ok(await api('salvarUsuario', { id: opId, permissoes: null }, adm.sessao)).find(x => x.id === opId);
  assert.ok(eu.padrao && !eu.perms.includes('direto'));
  assert.ok(!eu.perms.includes('contagem') && !eu.perms.includes('receb'), 'padrão: Contagem e Recebimento desligados');
  assert.match((await api('recebimentos', {}, op.sessao)).erro, /não tem acesso/, 'padrão: não abre o Recebimento');
  assert.equal(ok(await api('saida', { produtoId: id, quantidade: 1, motivo: 'Uso interno' }, op.sessao)).pendente, true, 'padrão: saída espera aprovação');
  const p = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'SAIDA'); ok(await api('decidir', { id: p.id, aprovar: false }, adm.sessao));
  ok(await api('salvarUsuario', { id: opId, permissoes: OP_PERMS }, adm.sessao));
});
await t('medidas: admin cadastra medida e peso; vendidos sem medida aparecem; operador não altera', async () => {
  let m = ok(await api('medidas', {}, op.sessao));
  assert.ok(m.vendidos.some(v => v.codigo === 'CB-1-CC'), 'produtos vendidos nos pedidos dos últimos 30 dias');
  assert.match((await api('salvarMedida', { sku: 'cb-1-cc', c: 100, l: 50, a: 20, peso: 80 }, op.sessao)).erro, /administradores/);
  assert.match((await api('salvarMedida', { sku: 'CB-1-CC', c: 100, l: 0, a: 0 }, adm.sessao)).erro, /duas medidas/);
  m = ok(await api('salvarMedida', { sku: ' cb-1-cc ', c: '100', l: 50, a: 20, peso: '80' }, adm.sessao));
  const x = m.cadastradas.find(y => y.sku === 'CB-1-CC');
  assert.deepEqual([x.c, x.l, x.a, x.peso], [100, 50, 20, 80]); assert.ok(x.nome, 'pega o nome do produto'); assert.equal(x.atualizadoPor, 'Danilo');
  m = ok(await api('salvarMedida', { sku: 'CB-1-CC', c: 110, l: 50, a: 0, peso: 80 }, adm.sessao));
  assert.equal(m.cadastradas.find(y => y.sku === 'CB-1-CC').c, 110, 'atualiza (e aceita objeto redondo)');
  m = ok(await api('salvarMedida', { sku: 'CB-1-CC', apagar: true }, adm.sessao));
  assert.ok(!m.cadastradas.some(y => y.sku === 'CB-1-CC'));
});
await t('Melhor Envio: conecta pelo app, acha a etiqueta pela chave da nota, gera e imprime na bancada', async () => {
  assert.match((await api('urlMe', {}, adm.sessao)).erro, /Client ID/);
  ok(await api('salvarConfig', { meClientId: 'MECID', meClientSecret: 'MESEC' }, adm.sessao));
  assert.match((await api('urlMe', {}, adm.sessao)).erro, /e-mail/);
  assert.match((await api('salvarConfig', { meEmail: 'sem arroba' }, adm.sessao)).erro, /inválido/);
  ok(await api('salvarConfig', { meEmail: 'ti@exemplo.com' }, adm.sessao));
  const url = new URL(ok(await api('urlMe', { volta: 'https://wms.example/' }, adm.sessao)));
  assert.equal(url.origin + url.pathname, 'https://melhorenvio.com.br/oauth/authorize');
  assert.equal(url.searchParams.get('scope'), 'orders-read shipping-generate shipping-print');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://x.supabase.co/functions/v1/wms');
  const volta = await http('GET', '?code=C1&state=' + url.searchParams.get('state'));
  assert.equal(volta.status, 302); assert.match(volta.headers.get('Location'), /me=ok/);
  assert.equal(ok(await api('config', {}, adm.sessao)).meConectado, true);
  // pedido 504: a nota tem etiqueta no Melhor Envio (comprada, ainda não gerada)
  const f = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 2, conferidos: { CXCELHD50: 2 } }, op.sessao));
  assert.equal(f.etiqueta, true); assert.match(f.origem, /Melhor Envio · Jadlog .Package/); assert.equal(f.danfe, true);
  assert.ok(B.me.includes('POST /api/v2/me/shipment/generate'), 'gera a etiqueta comprada antes de imprimir');
  const fila = ok(await api('filaImpressao', { bancada: 2 }, op.sessao)).filter(x => x.numero === '1004' && x.status === 'PENDENTE');
  assert.deepEqual(fila.map(x => x.tipo), ['DANFE', 'ETIQUETA'], 'etiqueta primeiro, DANFE depois (fila vem do mais novo)');
  const arq = ok(await api('arquivoEtiqueta', { id: fila[1].id }, op.sessao));
  assert.equal(arq.base64, Buffer.from([37, 80, 68, 70, 77, 69]).toString('base64'), 'PDF da etiqueta do Melhor Envio');
  // a mesma nota com o Melhor Envio fora do ar: avisa e usa a etiqueta do Bling
  await sql`update config set valor='OUTRO' where chave='ME_ACCESS'`; await sql`update config set valor='0' where chave='ME_EXPIRA'`; await sql`update config set valor='X' where chave='ME_CLIENT_SECRET'`;
  const g = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 1, conferidos: { CXCELHD50: 2 } }, op.sessao));
  assert.equal(g.origem, 'Bling'); assert.ok(g.avisos.some(a => /^Melhor Envio:/.test(a)));
  // token pessoal colado no WMS (sem o app)
  await sql`delete from config where chave like 'ME_%'`;
  ok(await api('salvarConfig', { meEmail: 'ti@exemplo.com', meToken: 'Bearer MEAT-0123456789abcdef' }, adm.sessao));
  const cf = ok(await api('config', {}, adm.sessao)); assert.equal(cf.meConectado, true); assert.equal(cf.meTokenPessoal, true);
  B.me = []; const h = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 1, conferidos: { CXCELHD50: 2 } }, op.sessao));
  assert.match(h.origem, /Melhor Envio/); assert.ok(!B.me.some(x => x.includes('oauth')), 'token pessoal não renova');
  ok(await api('salvarConfig', { meToken: 'TOKEN-ERRADO-0123456789' }, adm.sessao));
  const i = ok(await api('finalizarPedido', { pedidoId: '504', bancada: 1, conferidos: { CXCELHD50: 2 } }, op.sessao));
  assert.ok(i.avisos.some(a => /venceu ou foi revogado/.test(a))); assert.equal(i.origem, 'Bling');
  ok(await api('salvarConfig', { meDesconectar: true }, adm.sessao)); assert.equal(ok(await api('config', {}, adm.sessao)).meConectado, false);
  await sql`delete from config where chave like 'ME_%'`;
});
await t('recebimento pela nota do fornecedor: liga, confere bipando, guarda no endereço sugerido e dá entrada do contado', async () => {
  const nfe = (chave, itens) => `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide><nNF>777</nNF><serie>1</serie><dhEmi>2026-11-17T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide>
    <emit><CNPJ>11222333000144</CNPJ><xNome>FORNECEDOR &amp; CIA</xNome><enderEmit><UF>SP</UF></enderEmit></emit><dest><CNPJ>99888777000166</CNPJ><xNome>SMART</xNome></dest>
    ${itens.map((x, i) => `<det nItem="${i + 1}"><prod><cProd>${x[0]}</cProd><cEAN>${x[1]}</cEAN><xProd>${x[2]}</xProd><uCom>UN</uCom><qCom>${x[3]}.0000</qCom></prod></det>`).join('')}
    <total><ICMSTot><vNF>500.00</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;
  const CH1 = '35261111222333000144550010000007771000007770', CH2 = '35261111222333000144550010000007781000007781';
  const xml = nfe(CH1, [['C60', '7898976428323', 'CABO USB C 60W', 3], ['FORN-XYZ', 'SEM GTIN', 'PELICULA HD CX 50', 2], ['FRETE', '', 'FRETE', 1]]);
  assert.match((await api('novoRecebimento', { xml: '<html>pdf</html>' }, op.sessao)).erro, /não é o XML de uma NF-e/);
  let r = ok(await api('novoRecebimento', { xml }, op.sessao));
  assert.equal(r.fornecedor, 'FORNECEDOR & CIA'); assert.equal(r.numero, '777'); assert.equal(r.itens.length, 3);
  assert.equal(r.itens[0].codigo, 'CB-1-CC', 'liga pelo código de barras da nota');
  assert.equal(r.itens[1].produtoId, '', 'item sem código conhecido fica para ligar');
  assert.equal(ok(await api('novoRecebimento', { xml }, op.sessao)).id, r.id, 'a mesma nota não vira outro recebimento');
  r = ok(await api('ligarItem', { id: r.id, n: 2, produtoId: await pid('CXCELHD50'), fator: 1 }, op.sessao));
  assert.equal(r.itens[1].codigo, 'CXCELHD50'); assert.equal(r.itens[1].porCaixa, 50, 'caixa sem endereço próprio guarda no endereço do filme');
  r = ok(await api('ligarItem', { id: r.id, n: 3, ignorar: true }, op.sessao)); assert.equal(r.itens[2].ignorar, true);
  // conferência bipando
  ok(await api('contarRecebimento', { id: r.id, codigo: '7898976428323' }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, codigo: 'CB-1-CC' }, op.sessao));
  assert.equal(r.itens[0].contado, 2, 'bipe soma 1 (código de barras ou SKU)');
  assert.match((await api('contarRecebimento', { id: r.id, codigo: 'PLAQUINHA' }, op.sessao)).erro, /não é de nenhum item desta nota/);
  r = ok(await api('contarRecebimento', { id: r.id, codigo: 'FPRCEL-HD' }, op.sessao)); assert.equal(r.itens[1].contado, 1, 'a etiqueta da caixa é o código do filme');
  r = ok(await api('contarRecebimento', { id: r.id, n: 2, contado: 2 }, op.sessao)); assert.equal(r.itens[1].contado, 2);
  // guardar no endereço sugerido
  const cabo = r.itens[0]; assert.ok(cabo.sugestao, 'sugere o endereço do produto');
  assert.match((await api('guardarRecebimento', { id: r.id, n: 1, endereco: cabo.sugestao, qtd: 5 }, op.sessao)).erro, /conferido/);
  const antes = ((await sql`select quantidade from produto_enderecos where produto_id=${cabo.produtoId} and endereco=${cabo.sugestao.replace(/[AB]$/, '')}`)[0] || {}).quantidade;
  r = ok(await api('guardarRecebimento', { id: r.id, n: 1, endereco: cabo.sugestao, qtd: 2 }, op.sessao));
  assert.equal(r.itens[0].guardou, 2);
  const depois = (await sql`select quantidade from produto_enderecos where produto_id=${cabo.produtoId} and endereco=${cabo.sugestao.replace(/[AB]$/, '')}`)[0].quantidade;
  if (antes !== null && antes !== undefined) assert.equal(Number(depois), Number(antes) + 2, 'soma na quantidade do endereço');
  // entrada no Bling: só admin, do que foi CONTADO
  assert.match((await api('concluirRecebimento', { id: r.id }, op.sessao)).erro, /administradores/);
  const n0 = B.lancamentos.length, s3 = B.saldo[3], s2 = B.saldo[2];
  r = ok(await api('concluirRecebimento', { id: r.id }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO'); assert.deepEqual(r.avisos, []);
  assert.equal(B.saldo[3], s3 + 2, 'entra 2 cabos (contados), não os 3 da nota');
  assert.equal(B.saldo[2], s2 + 100, 'caixa de película entra nos filmes (2 × 50)');
  assert.ok(B.lancamentos.slice(n0).every(l => l.operacao === 'E' && l.preco === 0 && l.custo === 0));
  const mv = (await sql`select obs from movimentos where tipo='ENTRADA' and codigo='CB-1-CC' order by id desc limit 1`)[0];
  assert.match(mv.obs, /NF 777 · FORNECEDOR & CIA · falta 1 \(nota 3\)/);
  assert.match((await api('contarRecebimento', { id: r.id, n: 1, contado: 9 }, op.sessao)).erro, /já foi concluído/);
  assert.match((await api('excluirRecebimento', { id: r.id }, adm.sessao)).erro, /não pode ser apagado/);
  // próxima nota do mesmo fornecedor: o WMS lembra o item ligado à mão
  const r2 = ok(await api('novoRecebimento', { xml: nfe(CH2, [['FORN-XYZ', 'SEM GTIN', 'PELICULA HD CX 50', 1]]) }, op.sessao));
  assert.equal(r2.itens[0].codigo, 'CXCELHD50', 'lembra o produto deste item do fornecedor');
  assert.equal(ok(await api('recebimentos', {}, op.sessao)).length, 2);
  ok(await api('excluirRecebimento', { id: r2.id }, adm.sessao));
});
await t('entrega parcial: entra o que chegou, a nota fica aberta (falta chegar) e o resto entra depois, sem dobrar', async () => {
  const nfe = (chave, n, itens) => `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide><nNF>${n}</nNF><serie>1</serie><dhEmi>2026-12-01T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide>
    <emit><CNPJ>11222333000144</CNPJ><xNome>FORNECEDOR &amp; CIA</xNome><enderEmit><UF>SP</UF></enderEmit></emit><dest><CNPJ>99888777000166</CNPJ><xNome>SMART</xNome></dest>
    ${itens.map((x, i) => `<det nItem="${i + 1}"><prod><cProd>${x[0]}</cProd><cEAN>${x[1]}</cEAN><xProd>${x[2]}</xProd><uCom>UN</uCom><qCom>${x[3]}.0000</qCom></prod></det>`).join('')}
    <total><ICMSTot><vNF>500.00</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;
  let r = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000008011000008011', 801, [['C60', '7898976428323', 'CABO USB C 60W', 5]]) }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, n: 1, contado: 3 }, op.sessao));
  const s3 = B.saldo[3];
  r = ok(await api('concluirRecebimento', { id: r.id, deixarAberto: true }, adm.sessao));
  assert.equal(r.status, 'CONFERINDO', 'a nota fica aberta'); assert.equal(r.faltaChegar, 1);
  assert.equal(r.itens[0].entrou, 3); assert.equal(r.itens[0].lancado, false); assert.equal(B.saldo[3], s3 + 3, 'entra só o que chegou');
  assert.equal(ok(await api('recebimentos', {}, op.sessao)).find(x => x.id === r.id).faltaChegar, 1, 'a lista mostra "falta chegar"');
  assert.match((await api('contarRecebimento', { id: r.id, n: 1, contado: 2 }, op.sessao)).erro, /não pode ficar menor/);
  assert.match((await api('excluirRecebimento', { id: r.id }, adm.sessao)).erro, /não pode ser apagado/);
  assert.match((await api('ligarItem', { id: r.id, n: 1, ignorar: true }, op.sessao)).erro, /já entrou/);
  r = ok(await api('concluirRecebimento', { id: r.id, deixarAberto: true }, adm.sessao));
  assert.equal(B.saldo[3], s3 + 3, 'dar entrada de novo sem nada novo não lança em dobro'); assert.equal(r.status, 'CONFERINDO');
  // o resto chegou: bipa e dá entrada; entra só o contado a mais
  ok(await api('contarRecebimento', { id: r.id, codigo: 'CB-1-CC' }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, codigo: '7898976428323' }, op.sessao)); assert.equal(r.itens[0].contado, 5);
  r = ok(await api('concluirRecebimento', { id: r.id, deixarAberto: true }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO', 'chegou tudo: fecha'); assert.equal(B.saldo[3], s3 + 5, 'entra só o resto (2)');
  const mv = (await sql`select quantidade, obs from movimentos where tipo='ENTRADA' and obs like 'NF 801 %' order by id`).map(x => [Number(x.quantidade), x.obs]);
  assert.deepEqual(mv.map(x => x[0]), [3, 2]); assert.match(mv[0][1], /falta chegar 2/); assert.match(mv[1][1], /resto que chegou depois \(já tinham entrado 3\)/);
  // o resto não vem: fecha a nota com falta sem lançar nada
  r = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000008021000008022', 802, [['C60', '7898976428323', 'CABO USB C 60W', 4]]) }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, n: 1, contado: 1 }, op.sessao));
  r = ok(await api('concluirRecebimento', { id: r.id, deixarAberto: true }, adm.sessao)); assert.equal(r.status, 'CONFERINDO');
  const n0 = B.lancamentos.length;
  r = ok(await api('concluirRecebimento', { id: r.id }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO', 'fechar com falta'); assert.equal(B.lancamentos.length, n0, 'fechar não lança nada'); assert.equal(B.saldo[3], s3 + 6);
});
await t('"Só conferi e guardei": fecha a nota sem lançar no Bling; guardar continua; lançar depois só com confirmação forte', async () => {
  const nfe = (chave, n, itens) => `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide><nNF>${n}</nNF><serie>1</serie><dhEmi>2026-12-04T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide>
    <emit><CNPJ>11222333000144</CNPJ><xNome>FORNECEDOR &amp; CIA</xNome><enderEmit><UF>SP</UF></enderEmit></emit><dest><CNPJ>99888777000166</CNPJ><xNome>SMART</xNome></dest>
    ${itens.map((x, i) => `<det nItem="${i + 1}"><prod><cProd>${x[0]}</cProd><cEAN>${x[1]}</cEAN><xProd>${x[2]}</xProd><uCom>UN</uCom><qCom>${x[3]}.0000</qCom></prod></det>`).join('')}
    <total><ICMSTot><vNF>500.00</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;
  let r = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000008111000008111', 811, [['C60', '7898976428323', 'CABO USB C 60W', 3]]) }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, n: 1, contado: 3 }, op.sessao));
  const n0 = B.lancamentos.length, s3 = B.saldo[3], m0 = Number((await sql`select count(*)::int c from movimentos`)[0].c);
  assert.match((await api('fecharSemLancar', { id: r.id }, op.sessao)).erro, /administradores/, 'operador sem "direto" não fecha');
  r = ok(await api('fecharSemLancar', { id: r.id }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO'); assert.equal(r.semLancar, true); assert.ok(r.concluidoPor && r.concluidoEm, 'guarda quem fechou e quando');
  assert.match(r.obs, /Fechada sem lançar no Bling/);
  assert.equal(B.lancamentos.length, n0, 'nada vai para o Bling'); assert.equal(B.saldo[3], s3);
  assert.equal(Number((await sql`select count(*)::int c from movimentos`)[0].c), m0, 'não gera movimento de estoque');
  assert.equal(ok(await api('fecharSemLancar', { id: r.id }, adm.sessao)).semLancar, true, 'repetir não dá erro');
  assert.equal(ok(await api('recebimentos', {}, op.sessao)).find(x => x.id === r.id).sem_lancar, true);
  // nota fechada não se apaga (some o registro de quem fechou e a trava de nota repetida, 04/12/2026)
  assert.match((await api('excluirRecebimento', { id: r.id }, adm.sessao)).erro, /Nota fechada não pode ser apagada/);
  // guardar nas prateleiras continua valendo
  const cabo = r.itens[0];
  r = ok(await api('guardarRecebimento', { id: r.id, n: 1, endereco: cabo.sugestao, qtd: 1 }, op.sessao)); assert.equal(r.itens[0].guardou, 1);
  assert.match((await api('contarRecebimento', { id: r.id, n: 1, contado: 9 }, op.sessao)).erro, /já foi concluído/, 'contar não');
  // lançar depois: só com a confirmação forte
  assert.match((await api('concluirRecebimento', { id: r.id }, adm.sessao)).erro, /digite LANCAR/);
  assert.match((await api('concluirRecebimento', { id: r.id, confirmoDobro: 'sim' }, adm.sessao)).erro, /digite LANCAR/);
  assert.equal(B.lancamentos.length, n0);
  r = ok(await api('concluirRecebimento', { id: r.id, confirmoDobro: 'lancar' }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO'); assert.equal(r.semLancar, false); assert.equal(B.saldo[3], s3 + 3, 'entra o contado uma vez');
  assert.match(r.obs, /Reaberta para dar entrada no Bling/);
  r = ok(await api('concluirRecebimento', { id: r.id, confirmoDobro: 'LANCAR' }, adm.sessao)); assert.equal(B.saldo[3], s3 + 3, 'não lança de novo');
  // disputa (04/12/2026): "Só conferi e guardei" em outro aparelho entre um item e outro do "Dar entrada no Bling":
  // a nota continua fechada (com quem fechou) e o resto só entra com a confirmação LANCAR
  let r3 = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000008121000008121', 812, [['C60', '7898976428323', 'CABO USB C 60W', 2], ['FORN-XYZ', 'SEM GTIN', 'PELICULA HD CX 50', 1]]) }, op.sessao));
  assert.ok(r3.itens.every(i => i.produtoId), 'os dois itens ligados');
  r3 = ok(await api('contarRecebimento', { id: r3.id, n: 1, contado: 2 }, op.sessao));
  r3 = ok(await api('contarRecebimento', { id: r3.id, n: 2, contado: 1 }, op.sessao));
  B.aoLancar = async () => { await sql`update recebimentos set status='CONCLUIDO', sem_lancar=true, concluido_por='Outro aparelho', concluido_em=now() where id=${r3.id}`; };
  const l0 = B.lancamentos.length;
  r3 = ok(await api('concluirRecebimento', { id: r3.id }, adm.sessao)); B.aoLancar = null;
  assert.equal(B.lancamentos.length, l0 + 1, 'o resto não entra');
  assert.equal(r3.status, 'CONCLUIDO', 'não reabre'); assert.equal(r3.semLancar, true); assert.equal(r3.concluidoPor, 'Outro aparelho', 'guarda quem fechou');
  assert.ok(r3.avisos.some(a => /Só conferi e guardei/.test(a)), JSON.stringify(r3.avisos));
  assert.match((await api('concluirRecebimento', { id: r3.id }, adm.sessao)).erro, /digite LANCAR/, 'o resto só com a confirmação');
  assert.equal(B.lancamentos.length, l0 + 1);
});
await t('busca automática (cron) e aviso de pedido novo no celular pelo Firebase', async () => {
  const cron = async tok => (await (await http('GET', `?action=cron&token=${tok}`)).json());
  assert.equal((await cron('errado')).ok, false, 'sem o token certo não roda');
  ok(await api('config', {}, adm.sessao)); // garante o token do cron
  await sql`insert into config(chave, valor) values('CRON_TOKEN', 'TOKEN-DO-CRON-0123456789') on conflict (chave) do update set valor=excluded.valor`;
  // celulares: registra pelo app; sem Firebase configurado a busca roda e só marca como avisado
  assert.match((await api('registrarDispositivo', { token: 'curto' }, op.sessao)).erro, /inválido/);
  ok(await api('registrarDispositivo', { token: 'TOKEN-CELULAR-1-abcdefghijkl', aparelho: 'Android' }, op.sessao));
  ok(await api('registrarDispositivo', { token: 'MORTO-CELULAR-2-abcdefghijkl' }, adm.sessao));
  ok(await api('salvarSituacoes', { ids: ['6'] }, adm.sessao));
  await sql`update separacoes set avisado=true`;
  await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  // conta de serviço de teste (chave RSA gerada aqui)
  const { generateKeyPairSync, createPublicKey } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const pem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  B.fcmPublica = await crypto.subtle.importKey('spki', createPublicKey(privateKey).export({ type: 'spki', format: 'der' }), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  assert.match((await api('salvarConfig', { fcmConta: '{"type":"user"}' }, adm.sessao)).erro, /não é de uma conta de serviço/);
  const cf = ok(await api('salvarConfig', { fcmConta: JSON.stringify({ type: 'service_account', project_id: 'wms-smart', client_email: 'fcm@wms-smart.iam.gserviceaccount.com', private_key: pem, token_uri: 'https://oauth2.googleapis.com/token' }) }, adm.sessao));
  assert.equal(cf.fcmProjeto, 'wms-smart'); assert.equal(cf.celulares, 2); assert.ok(!JSON.stringify(cf).includes('PRIVATE KEY'), 'a chave não volta para a tela');
  // pedido novo no Bling: a busca automática acha e avisa uma vez só
  await sql`delete from separacoes where pedido_id='502'`; B.pedidos[502].situacao.id = 6; // volta para "Em aberto" no Bling
  B.pedidos[502].transporte = { contato: { nome: 'Cell Center' }, volumes: [{ id: 9, servico: 'Shopee Xpress' }] }; // Shopee: cliente no lugar da transportadora
  B.fcm = [];
  await sql`insert into dispositivos(token, usuario, usuario_id) values('CELULAR-DE-QUEM-SAIU-abcdefghijkl', 'Saiu da empresa', 'nao-existe')`; // ficou de antes da correção
  // fora do expediente (domingo 10h de Brasília): não toca e não perde o pedido
  RELOGIO.f = () => new Date('2026-11-29T13:00:00Z');
  const rDom = await cron('TOKEN-DO-CRON-0123456789');
  assert.equal(rDom.avisos, 0, 'domingo não avisa'); assert.equal(B.fcm.length, 0);
  assert.equal((await sql`select avisado from separacoes where pedido_id='502'`)[0].avisado, false, 'fica guardado para avisar no expediente');
  await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  RELOGIO.f = relogioNoExpediente();
  const r = await cron('TOKEN-DO-CRON-0123456789');
  assert.equal(r.ok, true); assert.equal(r.avisos, 1, 'avisou o pedido novo: ' + JSON.stringify(r));
  assert.equal(B.fcm.length, 1); const m = B.fcm[0];
  assert.equal(m.projeto, 'wms-smart'); assert.equal(m.token, 'TOKEN-CELULAR-1-abcdefghijkl');
  // Shopee não fica na planilha PEDIDOS: o brinde não é procurado lá (mesmo com o nome de um lojista que tem brinde)
  { const cli = (await sql`select cliente from separacoes where pedido_id='502'`)[0].cliente;
    await sql`update separacoes set cliente='Loja do João' where pedido_id='502'`;
    const bp = ok(await api('brindeDoPedido', { pedidoId: '502' }, op.sessao));
    assert.equal(bp.marketplace, true); assert.equal(bp.brindes, ''); assert.equal(bp.maquina, null);
    await sql`update separacoes set cliente=${cli} where pedido_id='502'`; }
  assert.match(m.notification.title, /Pedido novo #1002/); assert.match(m.notification.body, /Cell Center/);
  assert.equal(m.data.tela, 'separar'); assert.equal(m.data.pedidoId, '502', 'tocar abre o pedido');
  assert.equal((await sql`select transportadora from separacoes where pedido_id='502'`)[0].transportadora, 'Shopee', 'o nome do cliente não vira transportadora (e a Shopee aparece só como Shopee)'); assert.equal(m.android.notification.channel_id, 'pedidos');
  assert.equal((await sql`select count(*)::int n from dispositivos where token like 'MORTO%'`)[0].n, 0, 'celular que desinstalou sai da lista');
  const r2 = await cron('TOKEN-DO-CRON-0123456789');
  assert.equal(r2.avisos, 0, 'não avisa de novo'); assert.equal(B.fcm.length, 1);
  assert.match(r2.pulou || '', /menos de 1 min/, 'acabou de buscar: não chama o Bling de novo');
  // vários pedidos guardados fora do expediente saem num aviso só, sem pedido (abre a lista)
  await sql`update separacoes set avisado=false where pedido_id in ('502', (select pedido_id from separacoes where pedido_id<>'502' and status<>'SEPARADO' and not saiu_sem_wms order by numero limit 1))`;
  const nAvisar = (await sql`select count(*)::int n from separacoes where not avisado and status<>'SEPARADO' and not saiu_sem_wms`)[0].n;
  RELOGIO.f = () => new Date('2026-11-29T13:00:00Z'); assert.equal((await cron('TOKEN-DO-CRON-0123456789')).avisos, 0);
  RELOGIO.f = relogioNoExpediente(); await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  B.fcm = []; const r3 = await cron('TOKEN-DO-CRON-0123456789');
  assert.equal(r3.avisos, 1, 'um aviso só'); assert.equal(B.fcm[0].data.pedidoId, '');
  if (nAvisar > 1) assert.match(B.fcm[0].notification.title, new RegExp(nAvisar + ' pedidos novos'));
  assert.equal((await sql`select count(*)::int n from separacoes where not avisado and status<>'SEPARADO' and not saiu_sem_wms`)[0].n, 0, 'nenhum ficou sem aviso');
  // quem não tem a tela Separação não recebe o aviso de pedido novo (03/12/2026)
  { const opId = op.usuario.id, permAntes = (await sql`select permissoes from usuarios where id=${opId}`)[0].permissoes;
    await sql`update usuarios set permissoes='["saida"]'::jsonb where id=${opId}`;
    await sql`update separacoes set avisado=false where pedido_id='502'`; await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
    B.fcm = []; await cron('TOKEN-DO-CRON-0123456789');
    assert.equal(B.fcm.length, 0, 'sem a tela Separação: não toca no celular dele');
    assert.equal((await sql`select avisado from separacoes where pedido_id='502'`)[0].avisado, true);
    await sql`update usuarios set permissoes=${permAntes === null ? null : sql.json(permAntes)} where id=${opId}`; }
  RELOGIO.f = null;
  // teste pela Administração
  const tt = ok(await api('testarNotificacao', {}, adm.sessao)); assert.equal(tt.enviados, 1);
  assert.match((await api('testarNotificacao', {}, op.sessao)).erro, /administradores/);
  // Sair no celular: o aparelho sai da lista (só o de quem está saindo)
  assert.equal(ok(await api('sairDispositivo', { token: 'TOKEN-CELULAR-1-abcdefghijkl' }, adm.sessao)).removidos, 0, 'o admin não tira o celular de outra pessoa por aqui');
  assert.equal(ok(await api('sairDispositivo', { token: 'TOKEN-CELULAR-1-abcdefghijkl' }, op.sessao)).removidos, 1);
  assert.equal((await sql`select count(*)::int n from dispositivos where token='TOKEN-CELULAR-1-abcdefghijkl'`)[0].n, 0, 'saiu: não recebe mais');
  assert.match((await api('testarNotificacao', {}, adm.sessao)).erro, /Nenhum celular/);
  ok(await api('registrarDispositivo', { token: 'TOKEN-CELULAR-1-abcdefghijkl', aparelho: 'Android' }, op.sessao)); // entrou de novo: volta
  ok(await api('salvarConfig', { fcmDesligar: true }, adm.sessao));
  assert.equal(ok(await api('config', {}, adm.sessao)).fcmProjeto, '');
});
await t('indicadores: separação, contagens, ABC e endereços', async () => {
  const r = ok(await api('indicadores', { dias: 30 }, adm.sessao));
  assert.equal(r.dias, 30); assert.ok(r.separacao.pedidos >= 1, 'conta os pedidos separados');
  assert.ok(r.abc.length && r.abc[0].classe === 'A', 'o que mais sai é A');
  const A = r.abcResumo.A; assert.equal(A.perto + A.longe + A.sem, A.produtos, 'perto + longe + sem endereço = todos os A');
  assert.match(r.separacao.primeiroDia, /^\d{4}-\d{2}-\d{2}$/, '1º dia com pedido separado (para o "começou em")');
  if (r.abc.length === r.totalProdutos) assert.equal(r.semEndereco.total, r.abc.reduce((a, x) => a + x.pedidos, 0), 'total de itens: só os com cadastro (item sem cadastro não conta)');
  assert.ok(r.contagem.total >= 1); assert.ok(r.enderecos.total >= 1);
  assert.match((await api('indicadores', {}, op.sessao)).erro, /administradores/);
});
await t('indicadores: faixa de dias escolhida (de, ate), inclusive, sem passar de hoje', async () => {
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const dia = n => new Date(Date.parse(hoje + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const todos = ok(await api('indicadores', { dias: 30 }, adm.sessao));
  const f = ok(await api('indicadores', { de: dia(-29), ate: hoje }, adm.sessao));
  assert.equal(f.dias, 30); assert.equal(f.de, dia(-29)); assert.equal(f.ate, hoje);
  assert.equal(f.separacao.pedidos, todos.separacao.pedidos, 'a mesma janela dá o mesmo resultado dos 30 dias');
  const um = ok(await api('indicadores', { de: hoje, ate: hoje }, adm.sessao)); assert.equal(um.dias, 1);
  const fut = ok(await api('indicadores', { de: dia(-2), ate: dia(40) }, adm.sessao)); assert.equal(fut.ate, hoje); assert.equal(fut.dias, 3);
  const velho = ok(await api('indicadores', { de: dia(-200), ate: dia(-100) }, adm.sessao));
  assert.equal(velho.separacao.pedidos, 0, 'faixa no passado sem pedidos'); assert.equal(velho.uso.total, 0); assert.equal(velho.dias, 101);
  assert.match((await api('indicadores', { de: hoje, ate: dia(-3) }, adm.sessao)).erro, /inicial/);
  assert.match((await api('indicadores', { de: '2026-13-45', ate: hoje }, adm.sessao)).erro, /inválidas/);
  assert.match((await api('indicadores', { de: dia(-400), ate: hoje }, adm.sessao)).erro, /1 ano/);
  assert.match((await api('indicadores', { de: "2026-01-01'; drop table x;--", ate: hoje }, adm.sessao)).erro, /inválidas/);
});
await t('indicadores: prazo (no prazo × atrasados em horas de expediente, tempo da entrada à conferência)', async () => {
  const lim0 = await cfg('ATRASO_HORAS');
  ok(await api('salvarSituacoes', { ids: JSON.parse((await cfg('SEP_SITUACOES')) || '[]'), atrasoHoras: 24 }, adm.sessao));
  // uma segunda-feira de uns 2 meses atrás (dia de Brasília)
  let seg = new Date(Date.now() - 60 * 864e5); while (seg.getUTCDay() !== 1) seg = new Date(seg.getTime() - 864e5);
  const d0 = seg.toISOString().slice(0, 10), d2 = new Date(seg.getTime() + 2 * 864e5).toISOString().slice(0, 10), h = (d, hh) => `${d}T${hh}:00:00-03:00`;
  await sql`insert into separacoes(pedido_id, numero, cliente, status, transportadora, criado_em, separado_em, conferido_em) values
    ('PZ1', '9901', 'Cliente A', 'SEPARADO', 'Correios · PAC', ${h(d0, '09')}, ${h(d0, '10')}, ${h(d0, '11')}),
    ('PZ2', '9902', 'Cliente B', 'SEPARADO', 'Correios · PAC', ${h(d0, '09')}, ${h(d0, '12')}, ${h(d2, '15')})`;
  const pz = ok(await api('indicadores', { de: d0, ate: d0 }, adm.sessao)).prazo;
  assert.equal(pz.limiteHoras, 24); assert.equal(pz.entraram, 2); assert.equal(pz.conferidos, 2);
  assert.equal(pz.noPrazo, 1, 'conferido em 2 h'); assert.equal(pz.atrasados, 1, '10 h na segunda + 11 h na terça + 7 h na quarta = 28 h de expediente');
  assert.equal(pz.horasTotal, 15, 'média de 2 h e 28 h'); assert.equal(pz.horasSeparar, 2, 'entrada → separado: 1 h e 3 h');
  assert.equal(pz.porDia.length, 1); assert.equal(pz.porDia[0].dia, d0); assert.equal(pz.porTransp[0].transportadora, 'Correios');
  assert.deepEqual(pz.demorados.map(x => x.numero), ['9902']); assert.equal(pz.demorados[0].horas, 28);
  await sql`delete from separacoes where pedido_id in ('PZ1','PZ2')`;
  if (lim0) await sql`update config set valor=${lim0} where chave='ATRASO_HORAS'`;
});
await t('pedidos atrasados: não conferidos há mais que o limite; o que saiu da lista no Bling não conta', async () => {
  await sql`insert into separacoes(pedido_id, numero, cliente, data, status, criado_em) values
    ('A1','9001','Atrasado Um', (now() - interval '6 days')::date, 'ABERTO', now() - interval '6 days'),
    ('A2','9002','Separado Velho', (now() - interval '5 days')::date, 'SEPARADO', now() - interval '5 days'), -- 5 dias corridos: sempre mais de 24 h de expediente
    ('A3','9003','Já foi no Bling', (now() - interval '2 days')::date, 'SEPARADO', now() - interval '2 days'),
    ('A4','9004','Novo', now()::date, 'ABERTO', now()),
    ('A5','9005','Venda antiga que acabou de entrar', (now() - interval '10 days')::date, 'ABERTO', now() - interval '2 hours')`;
  await sql`update separacoes set fora_da_lista=true where pedido_id='A3'`;
  ok(await api('salvarSituacoes', { ids: ['6'], atrasoHoras: 24 }, adm.sessao));
  const r = ok(await api('atrasados', {}, op.sessao));
  assert.equal(r.limiteHoras, 24);
  const ids = r.pedidos.map(p => p.id);
  assert.ok(ids.includes('A1') && ids.includes('A2'), 'aberto e separado sem conferir, velhos');
  assert.ok(!ids.includes('A3'), 'saiu das situações a separar: já tratado no Bling');
  assert.ok(!ids.includes('A4'), 'pedido de hoje não está atrasado');
  assert.ok(!ids.includes('A5'), 'conta de quando entrou na separação, não da data da venda');
  assert.equal(r.pedidos.find(p => p.id === 'A2').etapa, 'falta conferir');
  assert.ok(r.pedidos[0].horas >= r.pedidos[r.pedidos.length - 1].horas, 'mais velho primeiro');
  await sql`delete from separacoes where pedido_id in ('A1','A2','A3','A4')`;
});
await t('comprar: 12 meses de vendas (kit vira filmes, cancelado não conta), a caminho, prazos da China e quantidade sugerida', async () => {
  await sql`delete from vendas`; await sql`delete from ritmo`; await sql`delete from config where chave like 'RITMO_%' or chave like 'COMPRA_%'`;
  await sql`insert into config(chave, valor) values('CRON_TOKEN', 'TOKEN-DO-CRON-0123456789') on conflict (chave) do update set valor=excluded.valor`;
  const cron = async () => (await (await http('GET', `?action=cron&token=TOKEN-DO-CRON-0123456789`)).json());
  B.semEscopoCompras = true;
  let r = null;
  for (let i = 0; i < 5; i++) { await cron(); r = ok(await api('vaiAcabar', {}, adm.sessao)); if (r.pedidos && r.lidos === r.pedidos) break; }
  const vivos = Object.values(B.pedidos).filter(p => p.situacao.id !== 12);
  assert.equal(r.pedidos, vivos.length, 'lista todos os pedidos (menos cancelados)'); assert.equal(r.lidos, r.pedidos, 'lê os itens de todos');
  assert.equal(r.janela, 365); assert.equal(r.diasHistorico, 365, '12 meses de histórico');
  assert.deepEqual([r.prazo, r.folga, r.intervalo], [180, 45, 90], 'prazos padrão (China)');
  r = ok(await api('vaiAcabar', { recalcular: true }, adm.sessao));
  assert.equal(r.semEscopoCompras, true, 'sem o escopo de compras: avisa e a caminho = 0');
  const soma = cod => Object.values(B.pedidos).filter(p => p.situacao.id !== 12).flatMap(p => p.itens || []).filter(i => i.codigo === cod).reduce((s, i) => s + i.quantidade, 0);
  const cabo = r.produtos.find(x => x.codigo === 'CB-1-CC');
  assert.ok(Math.abs(cabo.porDia - soma('CB-1-CC') / 90) < 1e-9, 'ritmo = maior média (90 dias)');
  // a tela mostra de onde veio o ritmo: as três médias e qual foi a usada, e de quando são os saldos
  assert.equal(cabo.fonte, '90'); assert.ok(Math.abs(cabo.m90 - cabo.porDia) < 1e-9); assert.ok(cabo.m365 <= cabo.m90);
  assert.ok(cabo.mSaz === null || cabo.mSaz <= cabo.m90, 'sazonal só com 12 meses completos');
  assert.ok(r.saldosEm && Date.now() - new Date(r.saldosEm) < 60e3, 'hora em que os saldos foram lidos do Bling');
  assert.equal(cabo.saldo, B.saldo[3]); assert.ok(Math.abs(cabo.dias - B.saldo[3] / cabo.porDia) < 1e-6);
  assert.equal(cabo.caminho, 0);
  assert.equal(cabo.sugestao, Math.max(0, Math.ceil(cabo.porDia * (180 + 45 + 90) - B.saldo[3])), 'sugestão = ritmo × (prazo + folga + intervalo) − saldo');
  assert.equal(cabo.status, cabo.dias < 225 ? 'agora' : cabo.dias < 255 ? 'breve' : 'ok');
  assert.ok(!r.produtos.some(x => x.codigo === 'CXCELHD50'), 'kit virtual não aparece');
  const filme = r.produtos.find(x => x.codigo === 'FPRCEL-HD');
  assert.ok(Math.abs(filme.q90 - soma('CXCELHD50') * 50) < 1e-9, 'caixa de película conta nos filmes (× 50)');
  assert.equal(filme.porCaixa, 50); assert.equal(filme.caixa, 'CXCELHD50'); assert.equal(filme.sugestao % 50, 0, 'filme: sugestão em caixas inteiras');
  assert.equal(cabo.porCaixa, undefined, 'cabo não tem caixa');
  // pedido de compra em aberto: entra como "a caminho" e reduz a sugestão (kit no pedido vira filmes)
  B.semEscopoCompras = false;
  B.compras = [{ id: 71, situacao: { valor: 0 }, itens: [{ produto: { id: 3, codigo: 'CB-1-CC' }, quantidade: 4 }, { produto: { id: 1, codigo: 'CXCELHD50' }, quantidade: 2 }] },
               { id: 72, situacao: { valor: 1 }, itens: [{ produto: { id: 3, codigo: 'CB-1-CC' }, quantidade: 999 }] }]; // atendido: não conta
  r = ok(await api('vaiAcabar', { recalcular: true }, adm.sessao));
  assert.equal(r.semEscopoCompras, false);
  const cabo2 = r.produtos.find(x => x.codigo === 'CB-1-CC'), filme2 = r.produtos.find(x => x.codigo === 'FPRCEL-HD');
  assert.equal(cabo2.caminho, 4, 'só o pedido de compra em aberto conta'); assert.equal(filme2.caminho, 100, 'caixa no pedido de compra vira filmes');
  assert.equal(cabo2.sugestao, Math.max(0, Math.ceil(cabo2.porDia * 315 - B.saldo[3] - 4)));
  // prazos mudam a conta
  r = ok(await api('vaiAcabar', { prazo: 30, folga: 10, intervalo: 20 }, adm.sessao));
  assert.deepEqual([r.prazo, r.folga, r.intervalo], [30, 10, 20]);
  const cabo3 = r.produtos.find(x => x.codigo === 'CB-1-CC');
  assert.equal(cabo3.sugestao, Math.max(0, Math.ceil(cabo3.porDia * 60 - B.saldo[3] - 4)));
  assert.equal(r.comprarAgora, r.produtos.filter(x => x.status === 'agora').length);
  // cancelado no Bling: some na próxima listagem
  const algum = vivos.find(p => (p.itens || []).some(i => i.codigo === 'CB-1-CC'));
  algum.situacao.id = 12; await sql`update config set valor='2000-01-01T00:00:00Z' where chave='RITMO_LISTADO'`;
  await cron(); r = ok(await api('vaiAcabar', { recalcular: true }, adm.sessao));
  const cabo4 = r.produtos.find(x => x.codigo === 'CB-1-CC'), resto = soma('CB-1-CC');
  assert.ok(Math.abs(cabo4.porDia - resto / 90) < 1e-9, 'pedido cancelado deixa de contar');
  algum.situacao.id = 6; B.compras = [];
  await sql`delete from config where chave like 'COMPRA_%'`;
  // vez própria no agendamento: roda mesmo quando a busca dos pedidos não é pulada, sem tomar duas vezes seguidas
  const poe = (k, min) => sql`insert into config(chave, valor) values(${k}, ${new Date(Date.now() - min * 60000).toISOString()}) on conflict (chave) do update set valor=excluded.valor`;
  const perdido = vivos.find(p => p.id !== algum.id);
  await sql`delete from vendas where pedido_id=${String(perdido.id)}`;
  const dataAntes = perdido.data; perdido.data = new Date(Date.now() - 20 * 86400000).toISOString().slice(0, 10);
  await poe('RITMO_CALC', 1); await poe('RITMO_LISTADO', 21 * 1440); await poe('RITMO_VEZ', 11); await poe('SEP_SYNC', 2);
  const c1 = await cron();
  assert.equal(c1.pulou, 'vez do Comprar'); assert.ok(c1.ritmo.listados > 0, JSON.stringify(c1));
  assert.equal((await sql`select count(*)::int n from vendas where pedido_id=${String(perdido.id)}`)[0].n, 1, 'carga parada há 21 dias: traz também as vendas do buraco');
  perdido.data = dataAntes;
  const c2 = await cron(); assert.equal(c2.pulou, undefined, 'na rodada seguinte, a busca dos pedidos'); assert.ok('faltam' in c2);
  await poe('RITMO_VEZ', 11); await poe('SEP_SYNC', 12);
  assert.notEqual((await cron()).pulou, 'vez do Comprar', 'sem busca de pedidos desde a última vez: a busca vai primeiro');
  await sql`delete from config where chave='RITMO_VEZ'`;
  assert.match((await api('vaiAcabar', {}, op.sessao)).erro, /administradores/);
  const pr = ok(await api('ritmoProduto', { produtoId: cabo.id }, op.sessao)); assert.ok(pr.porDia > 0);
  // produto desligado no WMS não aparece na Comprar
  const vis = (await sql`select visivel from produtos where codigo='CB-1-CC'`)[0].visivel;
  await sql`update produtos set visivel=false where codigo='CB-1-CC'`;
  assert.ok(!ok(await api('vaiAcabar', {}, adm.sessao)).produtos.some(x => x.codigo === 'CB-1-CC'), 'desligado no WMS: fora da Comprar');
  await sql`update produtos set visivel=${vis} where codigo='CB-1-CC'`;
  assert.equal(ok(await api('ritmoProduto', { produtoId: '999' }, op.sessao)), null);
});
await t('aba Produtos: quantidade do Bling (kit pelo componente) e correção vai para Aprovações', async () => {
  const lo = ok(await api('listarProdutos', {}, op.sessao));
  assert.equal(lo.semSaldo, true, 'operador sem "ver saldo" não vê o saldo do Bling (contagem cega)'); assert.ok(lo.produtos.every(x => x.saldo === null));
  const l = ok(await api('listarProdutos', {}, adm.sessao)).produtos;
  const cabo = l.find(x => x.codigo === 'CB-1-CC'), kit = l.find(x => x.codigo === 'CXCELHD50'), filme = l.find(x => x.codigo === 'FPRCEL-HD');
  assert.equal(cabo.saldo, B.saldo[3]); assert.equal(kit, undefined, 'a caixa não aparece separada: aparece pelo filme');
  assert.equal(filme.porCaixa, 50); assert.equal(filme.nome, 'CAIXA DE PELÍCULA PARA CELULAR TRANSPARENTE 50UN', 'filme com o nome da caixa'); assert.equal(filme.saldo, B.saldo[2], 'saldo em filmes (a tela mostra em caixas)');
  const antes = (await sql`select count(*)::int n from contagens where status='PENDENTE'`)[0].n;
  const r = ok(await api('corrigirQuantidade', { produtoId: cabo.id, quantidade: B.saldo[3] + 1, obs: 'contei na prateleira' }, op.sessao));
  assert.equal(r.status, 'PENDENTE'); assert.equal(r.diferenca, 1);
  const c = (await sql`select * from contagens order by data desc limit 1`)[0];
  assert.equal(c.codigo, 'CB-1-CC'); assert.match(c.obs, /aba Produtos · contei/); assert.equal((await sql`select count(*)::int n from contagens where status='PENDENTE'`)[0].n, antes + 1);
  assert.ok(ok(await api('pendentes', {}, adm.sessao)).some(x => x.id === c.id), 'aparece em Aprovações');
  // igual ao Bling, mas substitui uma que esperava aprovação: o administrador confirma (aprovar não lança nada)
  assert.equal(ok(await api('corrigirQuantidade', { produtoId: cabo.id, quantidade: B.saldo[3] }, op.sessao)).status, 'PENDENTE', 'substituiu uma em aprovação');
  assert.match((await api('corrigirQuantidade', { produtoId: '1', quantidade: 3 }, op.sessao)).erro, /não tem estoque próprio/);
  await sql`delete from contagens where id=${c.id} or (codigo='CB-1-CC' and status='PENDENTE' and data > ${c.data})`;
});
await t('nome no WMS: admin troca, a sincronização não desfaz, vazio volta ao nome do Bling', async () => {
  const cabo = ok(await api('listarProdutos', {}, adm.sessao)).produtos.find(x => x.codigo === 'CB-1-CC'), doBling = cabo.nome;
  assert.match((await api('nomeWms', { produtoId: cabo.id, nome: 'Cabo X' }, op.sessao)).erro, /administrador/);
  const r = ok(await api('nomeWms', { produtoId: cabo.id, nome: '  Cabo   - Curto ' }, adm.sessao));
  assert.equal(r.nome, 'Cabo - Curto'); assert.equal(r.nomeBling, doBling);
  let s = ok(await api('sincronizar', {}, adm.sessao)); while (!s.fim) s = ok(await api('sincronizar', { etapa: 'lote' }, adm.sessao));
  let p = ok(await api('listarProdutos', {}, adm.sessao)).produtos.find(x => x.id === cabo.id);
  assert.equal(p.nome, 'Cabo - Curto', 'sincronizar mantém o nome do WMS'); assert.equal(p.nomeWms, 'Cabo - Curto'); assert.equal(p.nomeBling, doBling);
  ok(await api('nomeWms', { produtoId: cabo.id, nome: '' }, adm.sessao));
  p = ok(await api('listarProdutos', {}, adm.sessao)).produtos.find(x => x.id === cabo.id);
  assert.equal(p.nome, doBling); assert.equal(p.nomeWms, '');
});
await t('filme desligado de uma caixa ligada aparece na busca (a baixa da caixa cai nele)', async () => {
  const antes = await sql`select id, visivel from produtos where id in ('1','2','3')`;
  await sql`update produtos set visivel=false where id in ('2','3')`; await sql`update produtos set visivel=true where id='1'`;
  const f = ok(await api('buscarProduto', { termo: 'FPRCEL-HD' }, op.sessao));
  assert.ok(f.some(x => x.codigo === 'FPRCEL-HD'), 'filme da caixa ligada é achado mesmo desligado');
  assert.ok(!ok(await api('buscarProduto', { termo: 'CB-1-CC' }, op.sessao)).some(x => x.codigo === 'CB-1-CC'), 'produto desligado comum continua escondido');
  await sql`update produtos set visivel=false where id='1'`;
  assert.ok(!ok(await api('buscarProduto', { termo: 'FPRCEL-HD' }, op.sessao)).some(x => x.codigo === 'FPRCEL-HD'), 'caixa desligada: o filme volta a ficar escondido');
  for (const r of antes) await sql`update produtos set visivel=${r.visivel} where id=${r.id}`;
});
await t('revisão: envio único, aprovação em dois aparelhos, contagem substituída, PIN, impressão reservada, permissão por tela', async () => {
  const cabo = await pid('CB-1-CC'), s0 = B.saldo[3];
  // 1) mesma confirmação chega duas vezes (internet caiu e a pessoa repetiu): baixa uma vez só
  const env = { produtoId: cabo, quantidade: 1, motivo: 'Uso interno', _envio: 'teste-envio-1' };
  const [a1, a2] = await Promise.all([api('saida', env, adm.sessao), api('saida', env, adm.sessao)]);
  const a3 = await api('saida', env, adm.sessao);
  assert.equal(B.saldo[3], s0 - 1, 'baixou 1 só'); assert.ok([a1, a2, a3].some(x => x.repetido), 'a repetição devolve o resultado da 1ª');
  // 2) a mesma saída de operador aprovada em dois aparelhos ao mesmo tempo: uma baixa
  ok(await api('saida', { produtoId: cabo, quantidade: 2, motivo: 'Uso interno' }, op.sessao));
  const m = (await sql`select id from movimentos where status='PENDENTE' order by id desc limit 1`)[0];
  const [d1, d2] = await Promise.all([api('decidir', { id: 'M' + m.id, aprovar: true }, adm.sessao), api('decidir', { id: 'M' + m.id, aprovar: true }, adm.sessao)]);
  assert.equal(B.saldo[3], s0 - 3, 'aprovou uma vez'); assert.ok([d1, d2].some(x => /já foi decidido/.test(x.erro || '')));
  // 3) contagem nova substitui a pendente; aprovar contagem depois de um acerto é recusado
  const c1 = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: B.saldo[3] + 5 }, op.sessao));
  const c2 = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: B.saldo[3] + 4 }, op.sessao));
  assert.equal(c1.status, 'PENDENTE'); assert.equal(c2.status, 'PENDENTE');
  const pend = (await sql`select id, status from contagens where codigo='CB-1-CC' order by data`).slice(-2);
  assert.deepEqual(pend.map(x => x.status), ['SUBSTITUIDO', 'PENDENTE']);
  ok(await api('acertarSaldo', { produtoId: cabo, saldo: B.saldo[3] + 1, saldoVisto: B.saldo[3], motivo: 'Inventário / conferência' }, adm.sessao));
  // o acerto tira a contagem pendente de Aprovações (substituída): aprovar depois não lança a diferença de novo
  assert.equal((await sql`select status from contagens where id=${pend[1].id}`)[0].status, 'SUBSTITUIDO');
  assert.match((await api('decidir', { id: pend[1].id, aprovar: true }, adm.sessao)).erro, /já foi decidida/);
  // 4) PIN: 10 erros seguidos bloqueiam por 1 hora; salvar o usuário desbloqueia
  ok(await api('salvarUsuario', { nome: 'Teste PIN', pin: '7777' }, adm.sessao));
  const tu = (await sql`select id from usuarios where nome='Teste PIN'`)[0].id;
  for (let i = 0; i < 9; i++) { await api('login', { id: tu, pin: '0000' }); await sql`update tentativas_pin set ate = now() - interval '1 second' where usuario_id=${tu} and erros >= 5 and total < 10`; }
  await api('login', { id: tu, pin: '0000' });
  assert.match((await api('login', { id: tu, pin: '7777' })).erro, /Aguarde (1 hora|60 minutos)/, 'bloqueio cresce');
  ok(await api('salvarUsuario', { id: tu, nome: 'Teste PIN', pin: '7777', ativo: true }, adm.sessao));
  ok(await api('login', { id: tu, pin: '7777' }));
  // 5) impressão: um aparelho reserva; o outro não pega a mesma etiqueta
  const imp = (await sql`insert into impressoes(bancada,pedido_id,numero,link) values(2,'999','9','http://x') returning id`)[0].id;
  assert.equal(ok(await api('reservarImpressao', { id: imp, dev: 'pc-a' }, op.sessao)).ok, true);
  assert.equal(ok(await api('reservarImpressao', { id: imp, dev: 'pc-b' }, op.sessao)).ok, false, 'outro PC não imprime a mesma');
  assert.equal(ok(await api('reservarImpressao', { id: imp, dev: 'pc-a' }, op.sessao)).ok, true);
  await sql`delete from impressoes where id=${imp}`;
  // 6) permissão por tela conferida no servidor
  const eu = (await sql`select id from usuarios where nome='Eduardo'`)[0].id;
  ok(await api('salvarUsuario', { id: eu, nome: 'Eduardo', ativo: true, permissoes: ['separar', 'contagem'] }, adm.sessao));
  const op2 = ok(await api('login', { id: eu, pin: '4321' }));
  assert.match((await api('recebimentos', {}, op2.sessao)).erro, /não tem acesso/);
  assert.match((await api('listarProdutos', {}, op2.sessao)).erro, /não tem acesso/);
  ok(await api('contagemDoDia', {}, op2.sessao));
  // consultas que antes saíam para qualquer um (03/12/2026): ritmo do produto, separação, fila de etiquetas, contagem do dia
  assert.match((await api('ritmoProduto', { produtoId: cabo }, op2.sessao)).erro, /não tem acesso/);
  ok(await api('salvarUsuario', { nome: 'So Enderecos', pin: '6060', permissoes: [] }, adm.sessao));
  const se = (await sql`select id from usuarios where nome='So Enderecos'`)[0].id;
  ok(await api('salvarUsuario', { id: se, permissoes: ['end'] }, adm.sessao));
  const ose = ok(await api('login', { id: se, pin: '6060' }));
  for (const a of ['separacao', 'separados', 'atrasados', 'filaImpressao', 'arquivoEtiqueta', 'contagemDoDia']) assert.match((await api(a, { bancada: 1, id: 1 }, ose.sessao)).erro, /não tem acesso/, a);
  ok(await api('ritmoProduto', { produtoId: cabo }, ose.sessao));
  ok(await api('removerUsuario', { id: se }, adm.sessao));
  ok(await api('salvarUsuario', { id: eu, nome: 'Eduardo', ativo: true, permissoes: OP_PERMS }, adm.sessao));
  // 7) recebimento: + e − somam no servidor
  // 8) brinde: texto mais longo ganha; texto curto não liga; quantidade alta não baixa
  ok(await api('salvarBrindes', { lista: [{ texto: 'Limpa tela', codigo: 'PLAQUINHA', quantidade: 1 }, { texto: 'Limpa tela 500', codigo: 'CB-1-CC', quantidade: 1 }, { texto: 'UV', codigo: 'PLAQUINHA', quantidade: 1 }] }, adm.sessao)); // (o LIMPATELA250 saiu do Bling no teste da sincronização: SKU que não existe é recusado)
  const ib = await wms.interpretarBrinde('Limpa tela 500ml, Estufa UV, 30x Limpa tela');
  assert.deepEqual(ib.itens.map(i => i.codigo), ['CB-1-CC']); assert.equal(ib.semMapa.length, 2);
});
await t('uso do WMS: pedido que sai da lista sem passar pelo WMS fica marcado (fora das listas); cancelado é apagado', async () => {
  ok(await api('salvarSituacoes', { ids: ['6'] }, adm.sessao));
  await sql`delete from produto_enderecos where produto_id=${await pid('PLAQUINHA')}`; // sem endereço: confirma à mão
  const cfgSync =async () => sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  B.pedidos[521] = { id: 521, numero: 1021, numeroLoja: '2000123456789012', data: '2026-11-24', contato: { nome: 'Fora Um' }, situacao: { id: 6 }, itens: [{ codigo: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] };
  B.pedidos[522] = { id: 522, numero: 1022, data: '2026-11-24', contato: { nome: 'Cancela' }, situacao: { id: 6 }, itens: [{ codigo: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] };
  B.pedidos[523] = { id: 523, numero: 1023, data: '2026-11-24', contato: { nome: 'Pelo WMS' }, situacao: { id: 6 }, itens: [{ codigo: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] };
  await cfgSync(); ok(await api('separacao', { atualizar: true }, op.sessao));
  // 523 separado pelo WMS (sem endereço: confirmado à mão, fica registrado)
  const p = ok(await api('abrirSeparacao', { pedidoId: '523' }, op.sessao));
  ok(await api('separarLinha', { pedidoId: '523', chave: p.linhas[0].chave, semEndereco: true, qtd: 1 }, op.sessao));
  assert.deepEqual(Object.keys((await sql`select sem_endereco from separacoes where pedido_id='523'`)[0].sem_endereco), [p.linhas[0].chave], 'linha sem endereço registrada');
  assert.equal(ok(await api('concluirSeparacao', { pedidoId: '523' }, op.sessao)).status, 'SEPARADO');
  // 521 conferido direto no Checkout do Bling (saiu da situação "Em aberto"); 522 cancelado
  B.pedidos[521].situacao.id = 9; B.pedidos[522].situacao.id = 12;
  await cfgSync(); const l = ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.ok(!l.pedidos.some(x => ['521', '522'].includes(x.id)), 'os dois saem da lista de separação');
  const r521 = (await sql`select saiu_sem_wms, saiu_em, saiu_situacao from separacoes where pedido_id='521'`)[0];
  assert.ok(r521 && r521.saiu_sem_wms && r521.saiu_em, 'saiu por fora: fica guardado e marcado');
  assert.equal(r521.saiu_situacao, '9', 'guarda a situação do Bling');
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id='522'`)[0].n, 0, 'cancelado é apagado (não conta como "saiu por fora")');
  // fora de todas as listas: abrir, atrasados, lote, mesma caixa, extensão
  assert.match((await api('abrirSeparacao', { pedidoId: '521' }, op.sessao)).erro, /saiu da lista/);
  assert.match((await api('abrirLote', { pedidoIds: ['521'] }, op.sessao)).erro, /saiu da lista/);
  await sql`update separacoes set criado_em = now() - interval '3 days' where pedido_id='521'`;
  assert.ok(!ok(await api('atrasados', {}, op.sessao)).pedidos.some(x => x.id === '521'), 'não vira atrasado');
  const tok = await cfg('TOKEN_EXTENSAO');
  assert.equal((await (await http('GET', `?action=separacao&token=${tok}&pedido=1021`)).json()).encontrado, false, 'a extensão não acha (como antes)');
  await sql`update separacoes set criado_em = now() where pedido_id='521'`;
  // indicador
  const u = ok(await api('indicadores', { dias: 7 }, adm.sessao)).uso;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' }), dh = u.porDia.find(x => x.dia === hoje);
  assert.ok(dh && dh.wms >= 1 && dh.fora >= 1, 'por dia: separados pelo WMS e saídos por fora');
  assert.equal(dh.total, dh.wms + dh.fora + dh.aberto);
  const ml = u.porTransp.find(x => x.transportadora === 'Mercado Livre');
  assert.ok(ml && ml.fora === 1, 'por transportadora (Mercado Livre reconhecido pelo número da loja)');
  assert.equal(u.foraLista[0].numero, '1021'); assert.equal(u.foraLista[0].transportadora, 'Mercado Livre');
  const se = ok(await api('indicadores', { dias: 7 }, adm.sessao)).semEndereco;
  assert.ok(se.linhas >= 1 && se.produtos.some(x => x.codigo === 'PLAQUINHA'), 'linhas confirmadas sem endereço no indicador');
  // voltou para "a separar" no Bling (trocaram o item): volta para a lista com os itens de agora, como pedido novo
  await sql`update separacoes set criado_em = now() - interval '3 days', avisado = true where pedido_id='521'`;
  B.pedidos[521].situacao.id = 6; B.pedidos[521].itens = [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }]; await cfgSync();
  const volta = ok(await api('separacao', { atualizar: true }, op.sessao)).pedidos.find(x => x.id === '521');
  assert.ok(volta, 'voltou para a lista');
  assert.deepEqual(volta.vendidos.map(v => [v.codigo, v.qtd]), [['CB-1-CC', 2]], 'busca de novo os itens no Bling');
  const rv = (await sql`select saiu_sem_wms, avisado, itens, extract(epoch from now() - criado_em)::int s from separacoes where pedido_id='521'`)[0];
  assert.equal(rv.saiu_sem_wms, false); assert.equal(rv.avisado, false, 'avisa de novo'); assert.ok(rv.s < 60, 'o atraso conta de novo');
  assert.deepEqual(rv.itens.map(l => l.codigo), ['CB-1-CC'], 'linhas refeitas');
  delete B.pedidos[521]; delete B.pedidos[522]; delete B.pedidos[523];
  await cfgSync(); ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id='521'`)[0].n, 0, 'apagado no Bling (404): apagado aqui');
});
await t('separados: guardados por 18 meses; lista de 90 dias e busca no histórico por número ou cliente', async () => {
  await sql`insert into separacoes(pedido_id, numero, cliente, status, separado_em, criado_em) values
    ('V1','8001','Cliente Antigo Ltda','SEPARADO', now() - interval '200 days', now() - interval '200 days'),
    ('V2','8002','Cliente Recente','SEPARADO', now() - interval '60 days', now() - interval '60 days'),
    ('V3','8003','Velho Demais','SEPARADO', now() - interval '600 days', now() - interval '600 days'),
    ('V4','8004','Saiu Velho','ABERTO', null, now() - interval '600 days')`;
  await sql`update separacoes set saiu_sem_wms=true, saiu_em=now() - interval '600 days' where pedido_id='V4'`;
  const l = ok(await api('separados', {}, op.sessao)).map(x => x.id);
  assert.ok(l.includes('V2') && !l.includes('V1'), 'sem termo: últimos 90 dias');
  assert.deepEqual(ok(await api('separados', { termo: 'antigo' }, op.sessao)).map(x => x.id), ['V1'], 'busca pelo cliente em todo o histórico');
  assert.deepEqual(ok(await api('separados', { termo: '#8001' }, op.sessao)).map(x => x.id), ['V1'], 'busca pelo número');
  assert.deepEqual(ok(await api('separados', { termo: '100%' }, op.sessao)), [], '% não vira curinga');
  // limpeza diária também tira aparelho sumido há 6 meses e tentativas de PIN velhas
  await sql`insert into aparelhos(token, usuario_id, visto_em) values(${'f'.repeat(64)}, 'x', now() - interval '200 days')`;
  await sql`insert into tentativas_pin(usuario_id, aparelho, erros, total, ate) values('velho', '', 5, 5, now() - interval '3 days')`;
  await sql`delete from config where chave='LIMPEZA'`; // o cron roda a limpeza uma vez por dia
  assert.equal((await (await http('GET', '?action=cron&token=TOKEN-DO-CRON-0123456789')).json()).ok, true);
  const ficou = (await sql`select pedido_id from separacoes where pedido_id in ('V1','V2','V3','V4') order by 1`).map(x => x.pedido_id);
  assert.deepEqual(ficou, ['V1', 'V2'], 'a limpeza do dia apaga só o que passou de 18 meses');
  assert.equal((await sql`select count(*)::int n from aparelhos where token=${'f'.repeat(64)}`)[0].n, 0, 'aparelho sumido há 200 dias sai');
  assert.equal((await sql`select count(*)::int n from tentativas_pin where usuario_id='velho'`)[0].n, 0, 'tentativa velha sai');
  await sql`delete from separacoes where pedido_id in ('V1','V2')`;
});
await t('saída: confere o saldo livre do Bling na hora (reservado para pedidos de venda); operador sem números', async () => {
  const opId = op.usuario.id, cabo = await idDe('CB-1-CC'), kit = await idDe('CXCELHD50');
  ok(await api('salvarUsuario', { id: opId, permissoes: ['saida'] }, adm.sessao));
  const n0 = (await sql`select count(*)::int n from movimentos`)[0].n, s3 = B.saldo[3], s2 = B.saldo[2];
  B.reservado = { 3: s3 - 1 }; // só 1 livre
  const r1 = await api('saida', { produtoId: cabo, quantidade: 2, motivo: 'Uso interno' }, op.sessao);
  assert.equal(r1.erro, 'O Bling não deixa tirar agora: há pedidos de venda reservando este produto.');
  const r2 = await api('saida', { produtoId: cabo, quantidade: 2, motivo: 'Uso interno' }, adm.sessao);
  assert.match(r2.erro, /CB-1-CC tem 1 livre \(\d+ reservados para pedidos de venda\) e a saída pede 2/, 'admin vê quantos estão livres');
  assert.equal(ok(await api('saida', { produtoId: cabo, quantidade: 1, motivo: 'Uso interno' }, op.sessao)).pendente, true, 'dentro do livre: vai para aprovação');
  // kit virtual: confere os componentes (2 caixas = 100 filmes, só 60 livres)
  B.reservado = { 2: s2 - 60 };
  assert.match((await api('saida', { produtoId: kit, quantidade: 2, motivo: 'Demonstração' }, adm.sessao)).erro, /FPRCEL-HD tem 60 livres .* pede 100/);
  assert.equal((await api('saida', { produtoId: kit, quantidade: 2, motivo: 'Demonstração' }, op.sessao)).erro, 'O Bling não deixa tirar agora: há pedidos de venda reservando este produto.');
  B.reservado = {};
  assert.match((await api('saida', { produtoId: cabo, quantidade: s3 + 5, motivo: 'Uso interno' }, op.sessao)).erro, /^O Bling não tem essa quantidade deste produto agora\. Confira com um administrador\.$/);
  assert.equal(B.saldo[3], s3); assert.equal(B.saldo[2], s2, 'nada foi lançado');
  assert.equal((await sql`select count(*)::int n from movimentos`)[0].n, n0 + 1, 'recusadas não viram movimento (só a que coube)');
});
await t('Erros para resolver: aprovação que o Bling recusou fica na lista; tentar de novo (uma vez só) e resolvido por fora', async () => {
  const opId = op.usuario.id, cabo = await idDe('CB-1-CC');
  const pend = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'SAIDA');
  B.falharEstoque = true;
  assert.match((await api('decidir', { id: pend.id, aprovar: true }, adm.sessao)).erro, /Saldo insuficiente no Bling/);
  assert.ok(!ok(await api('pendentes', {}, adm.sessao)).some(x => x.id === pend.id), 'saiu das pendentes');
  let er = ok(await api('errosMov', {}, adm.sessao)); const e1 = er.find(x => x.id === pend.id);
  assert.ok(e1 && e1.usuario === 'Eduardo' && e1.tipo === 'SAIDA' && /tentou tirar 1 de CB-1-CC/.test(e1.erro), 'admin vê o motivo com números');
  // o operador vê a saída com erro no histórico, sem números (contagem cega)
  const h = ok(await api('minhasSaidas', {}, op.sessao))[0];
  assert.equal(h.status, 'ERRO'); assert.match(h.erro, /^Saldo insuficiente no Bling/); assert.ok(!/\d/.test(h.erro), 'sem números: ' + h.erro);
  // permissão: sem "aprov" não vê; com "aprov" vê, mas sem números se não tem "saldo"
  assert.match((await api('errosMov', {}, op.sessao)).erro, /permissão/);
  ok(await api('salvarUsuario', { id: opId, permissoes: ['saida', 'aprov'] }, adm.sessao));
  assert.ok(!/\d/.test(ok(await api('errosMov', {}, op.sessao)).find(x => x.id === pend.id).erro));
  // tentar de novo com o Bling ainda recusando: continua na lista
  assert.match((await api('tentarDeNovo', { id: pend.id }, adm.sessao)).erro, /Saldo insuficiente/);
  assert.equal((await sql`select status from movimentos where id=${Number(pend.id.slice(1))}`)[0].status, 'ERRO');
  B.falharEstoque = false;
  const antes = B.saldo[3];
  const [a, b] = await Promise.all([api('tentarDeNovo', { id: pend.id }, adm.sessao), api('tentarDeNovo', { id: pend.id }, op.sessao)]);
  assert.equal([a, b].filter(x => x.ok).length, 1, 'dois toques ao mesmo tempo lançam uma vez só');
  assert.match([a, b].find(x => !x.ok).erro, /já foi resolvido/);
  assert.equal(B.saldo[3], antes - 1); assert.match(B.lancamentos.at(-1).observacoes, /tentado de novo por/);
  assert.equal((await sql`select status from movimentos where id=${Number(pend.id.slice(1))}`)[0].status, 'OK');
  assert.ok(!ok(await api('errosMov', {}, adm.sessao)).some(x => x.id === pend.id));
  // entrada de operador que falhou: resolvido por fora
  ok(await api('salvarUsuario', { id: opId, permissoes: ['saida', 'estoque'] }, adm.sessao));
  ok(await api('entrada', { produtoId: cabo, quantidade: 3, motivo: 'Devolução de cliente' }, op.sessao));
  const pe = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'ENTRADA');
  B.falharEstoque = true; assert.equal((await api('decidir', { id: pe.id, aprovar: true }, adm.sessao)).ok, false); B.falharEstoque = false;
  assert.ok(ok(await api('errosMov', {}, adm.sessao)).some(x => x.id === pe.id && x.tipo === 'ENTRADA'));
  const s = B.saldo[3]; ok(await api('resolverErro', { id: pe.id }, adm.sessao));
  assert.equal(B.saldo[3], s, 'resolvido por fora não mexe no Bling');
  const rr = (await sql`select status, resolvido_por, resolvido_em from movimentos where id=${Number(pe.id.slice(1))}`)[0];
  assert.equal(rr.status, 'RESOLVIDO'); assert.equal(rr.resolvido_por, 'Danilo'); assert.ok(rr.resolvido_em);
  assert.match((await api('resolverErro', { id: pe.id }, adm.sessao)).erro, /já foi resolvido/);
  assert.match((await api('tentarDeNovo', { id: pe.id }, adm.sessao)).erro, /já foi resolvido/);
  // fora da lista: erro do Recebimento (tem o próprio "tentar de novo"), brinde e erro com mais de 30 dias
  await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,obs,status,erro,data) values
    ('Danilo','ENTRADA','Compra / chegada de fornecedor','CB-1-CC',2,'NF 12 · Fornecedor','ERRO','x',now()),
    ('Danilo','SAIDA','Uso interno','CB-1-CC',2,'','ERRO','x',now() - interval '40 days')`;
  await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,chave,status,erro) values ('Checkout','BRINDE','Brinde de pedido','CB-1-CC',1,'k1','ERRO','x')`;
  er = ok(await api('errosMov', {}, adm.sessao));
  assert.ok(er.length >= 2 && er.every(x => ['SAIDA', 'ENTRADA'].includes(x.tipo) && !/^NF /.test(x.obs) && Date.now() - new Date(x.data) < 31 * 864e5), 'só saídas e entradas avulsas dos últimos 30 dias');
  ok(await api('salvarUsuario', { id: opId, permissoes: OP_PERMS }, adm.sessao));
});
await t('lançamento interrompido (preso em "lançando"): aparece em Erros como incerto, nunca relança sozinho; só admin relança, confirmando que conferiu', async () => {
  const opId = op.usuario.id, cabo = await idDe('CB-1-CC');
  ok(await api('saida', { produtoId: cabo, quantidade: 1, motivo: 'Uso interno' }, op.sessao));
  const id = Number((await sql`select id from movimentos where status='PENDENTE' and tipo='SAIDA' order by id desc limit 1`)[0].id), pend = { id: 'M' + id };
  // a função caiu no meio da aprovação: ficou em LANCANDO
  await sql`update movimentos set status='LANCANDO', lancando_em=now() where id=${id}`;
  assert.ok(!ok(await api('errosMov', {}, adm.sessao)).some(x => x.id === pend.id), 'lançando há pouco: ainda não é erro');
  let h = ok(await api('minhasSaidas', {}, op.sessao)).find(x => String(x.id) === String(id)); assert.equal(h.preso, false);
  await sql`update movimentos set lancando_em=now() - interval '6 minutes' where id=${id}`;
  const e = ok(await api('errosMov', {}, adm.sessao)).find(x => x.id === pend.id);
  assert.ok(e && e.preso && e.incerto, 'interrompido aparece em Erros para resolver como incerto'); assert.match(e.erro, /Interrompido/);
  h = ok(await api('minhasSaidas', {}, op.sessao)).find(x => String(x.id) === String(id)); assert.equal(h.preso, true, 'no histórico: não confirmado');
  const s = B.saldo[3], n = B.lancamentos.length;
  assert.match((await api('tentarDeNovo', { id: pend.id }, adm.sessao)).erro, /confira no Bling/, 'sem dizer que conferiu, não relança');
  ok(await api('salvarUsuario', { id: opId, permissoes: ['saida', 'aprov'] }, adm.sessao));
  assert.match((await api('tentarDeNovo', { id: pend.id, conferi: true }, op.sessao)).erro, /administrador/, 'operador com "aprov" não relança interrompido');
  ok(await api('salvarUsuario', { id: opId, permissoes: OP_PERMS }, adm.sessao));
  assert.equal(B.lancamentos.length, n, 'nada foi para o Bling');
  const [a, b] = await Promise.all([api('tentarDeNovo', { id: pend.id, conferi: true }, adm.sessao), api('tentarDeNovo', { id: pend.id, conferi: true }, adm.sessao)]);
  assert.equal([a, b].filter(x => x.ok).length, 1, 'dois toques: lança uma vez só');
  assert.equal(B.saldo[3], s - 1); assert.equal((await sql`select status from movimentos where id=${id}`)[0].status, 'OK');
  // outro interrompido: resolvido por fora
  ok(await api('saida', { produtoId: cabo, quantidade: 2, motivo: 'Uso interno' }, op.sessao));
  const id2 = Number((await sql`select id from movimentos where status='PENDENTE' and tipo='SAIDA' order by id desc limit 1`)[0].id), p2 = { id: 'M' + id2 };
  await sql`update movimentos set status='LANCANDO', lancando_em=now() - interval '1 hour' where id=${id2}`;
  ok(await api('resolverErro', { id: p2.id }, adm.sessao));
  assert.equal((await sql`select status from movimentos where id=${id2}`)[0].status, 'RESOLVIDO'); assert.equal(B.saldo[3], s - 1);
  // caso do erro no histórico: acerto, recebimento e incerto
  const mm = await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,obs,status,erro) values
    ('Danilo','ENTRADA','Compra / chegada de fornecedor','CB-1-CC',2,'NF 12 · Fornecedor','ERRO','Bling 400: x'),
    ('Danilo','ACERTO','Acerto de saldo','CB-1-CC',2,'','ERRO','Bling 400: x'),
    ('Danilo','ENTRADA','Outro','CB-1-CC',1,'','ERRO','Bling 503: fora do ar') returning id`;
  const ue = ok(await api('ultimosEstoque', { limite: 20 }, adm.sessao)), caso = i => ue.find(x => String(x.id) === String(mm[i].id));
  assert.equal(caso(0).caso, 'receb'); assert.equal(caso(1).caso, 'acerto'); assert.equal(caso(2).incerto, true); assert.equal(caso(0).incerto, false);
  await sql`update movimentos set status='RESOLVIDO' where id = any(${mm.map(x => x.id)})`;
});
await t('nada some depois do Concluir: pendências guardadas no pedido, tentar de novo (sem impressão em dobro), resolvido por fora', async () => {
  B.pedidos[530] = { id: 530, numero: 1030, numeroLoja: '', data: '2026-11-26', contato: { nome: 'Cliente Pendente' }, situacao: { id: 6 },
    transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 30, servico: 'SEDEX' }] }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id='530'`;
  // tudo falha: situação no Bling, etiqueta (sem escopo), DANFE (sem nota), brinde (sem SKU) e planilha (cliente não está lá)
  B.falharSituacao = true; B.semEscopoLogistica = true;
  const f = ok(await api('finalizarPedido', { pedidoId: '530', bancada: 1, conferidos: { 'CB-1-CC': 1 }, brinde: 'brinde misterioso' }, op.sessao));
  B.falharSituacao = false;
  assert.equal(f.pendencias, 5); assert.ok(f.pedido.conferidoEm, 'o pedido fica conferido');
  let lp = ok(await api('separacao', {}, op.sessao));
  assert.equal(lp.bancadas.length, 2);
  let pp = lp.pendencias.find(x => x.id === '530');
  assert.deepEqual(pp.pendencias.map(x => x.tipo).sort(), ['brinde', 'danfe', 'etiqueta', 'planilha', 'situacao']);
  assert.match(pp.pendencias.find(x => x.tipo === 'etiqueta').msg, /Logísticas/);
  const pid_ = tp => pp.pendencias.find(x => x.tipo === tp).id;
  // etiqueta: o Bling ainda recusa -> continua, com o motivo novo; depois dá certo e vai para a fila uma vez só
  let r = ok(await api('refazerPendencia', { pedidoId: '530', id: pid_('etiqueta') }, op.sessao));
  assert.equal(r.resolvido, false); assert.match(r.msg, /Logísticas/);
  assert.equal(r.pendencias.find(x => x.id === '530').pendencias.find(x => x.tipo === 'etiqueta').tentativas, 1);
  B.semEscopoLogistica = false;
  r = ok(await api('refazerPendencia', { pedidoId: '530', id: pid_('etiqueta') }, op.sessao));
  assert.equal(r.resolvido, true); assert.ok(!r.pendencias.find(x => x.id === '530').pendencias.some(x => x.tipo === 'etiqueta'), 'resolvida sai da lista');
  assert.match((await api('refazerPendencia', { pedidoId: '530', id: pid_('etiqueta') }, op.sessao)).erro, /já foi resolvida/);
  assert.equal((await sql`select count(*)::int n from impressoes where pedido_id='530' and tipo='ETIQUETA'`)[0].n, 1);
  // DANFE: a nota saiu; dois toques ao mesmo tempo põem uma DANFE só na fila
  B.pedidos[530].notaFiscal = { id: 9001 };
  const [a, b] = await Promise.all([api('refazerPendencia', { pedidoId: '530', id: pid_('danfe') }, op.sessao), api('refazerPendencia', { pedidoId: '530', id: pid_('danfe') }, adm.sessao)]);
  assert.ok([a, b].some(x => x.ok && x.r.resolvido), 'uma das duas resolve');
  assert.equal((await sql`select count(*)::int n from impressoes where pedido_id='530' and tipo='DANFE'`)[0].n, 1, 'DANFE não vai em dobro');
  // situação: o Bling aceita agora
  r = ok(await api('refazerPendencia', { pedidoId: '530', id: pid_('situacao') }, op.sessao)); assert.equal(r.resolvido, true);
  assert.equal(B.pedidos[530].situacao.id, 9);
  // brinde sem SKU continua pendente; resolvido por fora
  r = ok(await api('refazerPendencia', { pedidoId: '530', id: pid_('brinde') }, op.sessao)); assert.equal(r.resolvido, false); assert.match(r.msg, /sem SKU/);
  assert.match((await api('resolverPendencia', { pedidoId: '530', id: pid_('brinde') }, op.sessao)).erro, /só um administrador/, 'brinde que não baixou: operador não fecha');
  r = ok(await api('resolverPendencia', { pedidoId: '530', id: pid_('brinde') }, adm.sessao));
  assert.deepEqual(r.pendencias.find(x => x.id === '530').pendencias.map(x => x.tipo), ['planilha']);
  { // Shopee / Mercado Livre não ficam na planilha: a pendência de planilha some da lista, e "Tentar de novo" resolve sem chamar a planilha
    const [orig] = await sql`select transportadora from separacoes where pedido_id='530'`;
    await sql`update separacoes set transportadora='Shopee Xpress' where pedido_id='530'`;
    assert.ok(!ok(await api('separacao', {}, op.sessao)).pendencias.some(x => x.id === '530'), 'Shopee: pendência de planilha não aparece');
    const rr = ok(await api('refazerPendencia', { pedidoId: '530', id: pid_('planilha') }, op.sessao)); assert.equal(rr.resolvido, true, 'Shopee: planilha resolvida sem tentar');
    await sql`update separacoes set transportadora=${orig.transportadora} where pedido_id='530'`;
  }
  assert.ok(!ok(await api('separacao', {}, op.sessao)).pendencias.some(x => x.id === '530'), 'sem pendência, sai do bloco');
  const guard = lista => (typeof lista === 'string' ? JSON.parse(lista) : lista);
  const hist = guard((await sql`select pendencias from separacoes where pedido_id='530'`)[0].pendencias);
  assert.ok(hist.every(x => x.resolvido) && hist.find(x => x.tipo === 'brinde').como === 'por fora' && hist.find(x => x.tipo === 'etiqueta').como === 'refeito', 'o histórico fica guardado no pedido');
  // por regra não é pendência: Braspress sem etiqueta de envio e Shopee sem DANFE
  B.pedidos[531] = { id: 531, numero: 1031, numeroLoja: '', data: '2026-11-26', contato: { nome: 'Loja do João' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: 'BRASPRESS TRANSPORTES URGENTES LTDA' } }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  B.pedidos[532] = { id: 532, numero: 1032, numeroLoja: '26112458W6UHUZ', data: '2026-11-26', contato: { nome: 'Loja do João' }, situacao: { id: 6 }, notaFiscal: { id: 9001 },
    transporte: { contato: { nome: '' } }, itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id in ('531','532')`;
  for (const id of ['531', '532']) {
    const g = ok(await api('finalizarPedido', { pedidoId: id, bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
    assert.equal(g.pendencias, 0, id + ': ' + g.avisos.join(' | '));
  }
  // sobras de testes anteriores na bancada 2 não contam: o teste mede a espera do que for mandado para ela
  await sql`update impressoes set na_fila_em=now() where status='PENDENTE' and bancada=2`;
  // batimento da bancada: a tela Bancada consultando a fila grava quando foi vista
  ok(await api('filaImpressao', { bancada: 2 }, op.sessao));
  await sql`update config set valor=(now() - interval '6 minutes')::text where chave='BANC_VISTO_1'`;
  let est = ok(await api('estadoBancadas', {}, op.sessao));
  const b2 = est.find(x => x.bancada === 2), b1 = est.find(x => x.bancada === 1);
  assert.ok(b2.semSinalSeg <= 5 && !b2.semSinal, 'bancada 2 acabou de ser vista');
  assert.ok(b1.pendentes >= 2 && b1.semSinalSeg >= 355 && b1.semSinal && b1.problema, 'bancada 1 com etiquetas e sem sinal há 6 min');
  let ip = ok(await api('impressaoDoPedido', { pedidoId: '530' }, op.sessao));
  assert.deepEqual(ip.itens.map(x => [x.tipo, x.status, x.bancada]), [['ETIQUETA', 'PENDENTE', 1], ['DANFE', 'PENDENTE', 1]]);
  // manda a fila da bancada 1 para a 2: a espera conta de novo
  const mv = ok(await api('moverFila', { de: 1 }, op.sessao));
  assert.ok(mv.movidas >= 2); assert.equal(mv.para, 2);
  est = mv.bancadas; assert.equal(est.find(x => x.bancada === 1).pendentes, 0); assert.ok(est.find(x => x.bancada === 2).esperaSeg <= 5);
  ip = ok(await api('impressaoDoPedido', { pedidoId: '530' }, op.sessao));
  for (const x of ip.itens) ok(await api('marcarImpressa', { id: x.id }, op.sessao));
  ip = ok(await api('impressaoDoPedido', { pedidoId: '530' }, op.sessao));
  assert.ok(ip.itens.every(x => x.status === 'IMPRESSA' && x.impressoEm && x.bancada === 2));
  // limpa: o que sobrou na fila não atrapalha os outros testes
  await sql`update impressoes set status='IMPRESSA', impresso_em=now() where status='PENDENTE'`;
  delete B.pedidos[530]; delete B.pedidos[531]; delete B.pedidos[532];
});
await t('endereçar sem tarefa extra: regra "precisa de endereço", sugestão, guardar na separação e contagem por endereço', async () => {
  const guardados = await sql`select * from produto_enderecos`;
  await sql`delete from produto_enderecos`;
  // cópia de anúncio da caixa (desligada) e um kit de acessórios ligado (2 plaquinhas)
  await sql`insert into produtos(id,codigo,nome,formato,tipo_estoque,componentes,situacao,visivel) values
    ('9101','CXCELHD50-V1','CAIXA DE PELÍCULA HD 50UN (anúncio)','E','V','[{"id":"2","q":50}]','A',false),
    ('9102','KIT-2-PLQ','KIT 2 PLAQUINHAS','E','V','[{"id":"4","q":2}]','A',true),
    ('9103','TAPETE-01','TAPETE DE CORTE','S','','[]','A',true) on conflict (id) do nothing`;
  await sql`update produtos set visivel = codigo in ('CXCELHD50','CB-1-CC','TAPETE-01','KIT-2-PLQ') or id='6'`;
  const sem = async () => ok(await api('semEndereco', {}, op.sessao));
  let l = await sem();
  // filme desligado da caixa ligada entra (e aparece como a caixa); kits, cópia de anúncio e produto sem SKU não
  assert.deepEqual(l.map(p => p.codigo), ['CB-1-CC', 'FPRCEL-HD', 'PLAQUINHA', 'TAPETE-01']);
  assert.equal(l.find(p => p.codigo === 'FPRCEL-HD').nome, 'CAIXA DE PELÍCULA PARA CELULAR TRANSPARENTE 50UN', 'filme aparece como a caixa');
  assert.equal(l.find(p => p.codigo === 'PLAQUINHA').kit, 'KIT-2-PLQ', 'componente desligado: diz de qual kit');
  // a sugestão é a prateleira vazia mais perto da bancada (aqui só há a Rua 1: a ordem do caminho), uma diferente para cada produto;
  // quem mais sai (ritmo do Comprar) fica com a mais perto
  // (produto que saiu de uma prateleira porque o saldo zerou volta para ela, se estiver vazia: decisão 0022)
  const voltou = l.filter(p => p.ultimo && p.sugestao === p.ultimo), resto = l.filter(p => !voltou.includes(p));
  const vazios = (await sql`select e.codigo from enderecos e order by e.rua, e.prof, e.lado, e.nivel limit 10`).map(x => x.codigo).filter(c => !voltou.some(p => p.sugestao === c)).slice(0, resto.length);
  const rit = new Map((await sql`select produto_id, por_dia from ritmo`).map(r => [r.produto_id, Number(r.por_dia) || 0]));
  assert.deepEqual([...resto].sort((a, b) => (rit.get(b.id) || 0) - (rit.get(a.id) || 0)).map(p => p.sugestao), vazios);
  // o Início e os Indicadores contam com a mesma regra
  assert.equal(ok(await api('indicadores', { dias: 7 }, adm.sessao)).enderecos.produtosSemEndereco, 4);
  // caixa principal guardada inteira cobre o filme
  const cx = await pid('CXCELHD50');
  ok(await api('vincularEndereco', { produtoId: cx, endereco: 'R1-LB-P2-3' }, op.sessao));
  assert.equal((await sem()).some(p => p.codigo === 'FPRCEL-HD'), false);
  ok(await api('desvincularEndereco', { produtoId: cx, endereco: 'R1-LB-P2-3' }, op.sessao));
  // "Guardar aqui": guarda na sugestão e sai da lista
  const cb = l.find(p => p.codigo === 'CB-1-CC'), X = cb.sugestao;
  ok(await api('vincularEndereco', { produtoId: cb.id, endereco: X }, op.sessao));
  l = await sem(); assert.equal(l.length, 3); assert.ok(!l.some(p => p.sugestao === X), 'a prateleira ocupada não é mais sugerida');

  // separação: produto sem endereço vira endereçado bipando a etiqueta de onde foi pego
  B.pedidos[540] = { id: 540, numero: 1040, numeroLoja: '', data: '2026-11-26', contato: { nome: 'Sem endereço' }, situacao: { id: 6 },
    itens: [{ codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }, { codigo: 'TAPETE-01', descricao: 'LIMPA', quantidade: 2, produto: { id: 9103 } }] };
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const p = ok(await api('abrirSeparacao', { pedidoId: '540' }, op.sessao));
  const plq = p.linhas.find(x => x.codigo === 'PLAQUINHA'), lmp = p.linhas.find(x => x.codigo === 'TAPETE-01');
  assert.equal(plq.enderecos.length, 0);
  const sep = (ln, d) => api('separarLinha', { pedidoId: '540', chave: ln.chave, qtd: ln.qtd, guardar: true, ...d }, op.sessao);
  assert.match((await sep(plq, { endereco: 'R9-LA-P1-1' })).erro, /não está cadastrado/);
  assert.ok((await sep(plq, { endereco: X })).erro.includes(`já tem outro produto: bipe a etiqueta da posição de onde você pegou (${X}A, ${X}B)`), 'prateleira com outro produto: precisa da posição');
  let r = ok(await sep(plq, { endereco: X + 'B' }));
  assert.equal(r.linhas.find(x => x.codigo === 'PLAQUINHA').separado, 1, 'a linha segue normalmente');
  assert.deepEqual(r.linhas.find(x => x.codigo === 'PLAQUINHA').enderecos.map(e => [e.completo, e.principal]), [[X + 'B', true]], 'guardou na posição B, como principal');
  assert.equal(ok(await api('conteudoEndereco', { endereco: X }, op.sessao)).produtos.find(x => x.codigo === 'CB-1-CC').metade, 'A', 'o outro produto foi para a posição A');
  assert.equal(JSON.stringify((await sql`select sem_endereco from separacoes where pedido_id='540'`)[0].sem_endereco), '{}', 'não conta como confirmado sem endereço');
  const h = ok(await api('historicoEndereco', { endereco: X }, op.sessao));
  assert.ok(h.some(x => x.acao === 'GUARDOU' && x.codigo === 'PLAQUINHA' && /na separação \(pedido 1040\)/.test(x.obs)), 'o histórico diz que foi na separação');
  // prateleira de 4 posições com um produto sem posição marcada: a separação não tem como dizer onde ele está, então recusa claro
  const Z = l.find(x => x.codigo === 'TAPETE-01').sugestao;
  ok(await api('posicoesEndereco', { endereco: Z, posicoes: 4 }, adm.sessao));
  ok(await api('vincularEndereco', { produtoId: cb.id, endereco: Z }, op.sessao));
  assert.match((await sep(lmp, { endereco: Z + 'C' })).erro, /CB-1-CC sem posição marcada.*Não está em prateleira/);
  ok(await api('desvincularEndereco', { produtoId: cb.id, endereco: Z }, op.sessao));
  ok(await api('posicoesEndereco', { endereco: Z, posicoes: 2 }, adm.sessao));
  r = ok(await sep(lmp, { endereco: l.find(x => x.codigo === 'TAPETE-01').sugestao }));
  assert.equal(r.linhas.find(x => x.codigo === 'TAPETE-01').separado, 2);
  assert.equal(r.linhas.find(x => x.codigo === 'TAPETE-01').enderecos.length, 1, 'prateleira vazia: guarda direto');
  assert.equal((await sem()).length, 1, 'só falta o filme');
  delete B.pedidos[540];

  // contagem de produto em 2 endereços: a quantidade de cada um, o total vai para a contagem
  const Y = (await sem())[0].sugestao;
  ok(await api('vincularEndereco', { produtoId: cb.id, endereco: Y }, op.sessao));
  await sql`delete from config where chave like 'CONTAGEM_%'`; await sql`update contagens set status='OK' where codigo='CB-1-CC' and status='PENDENTE'`;
  const it = ok(await api('contagemDoDia', {}, op.sessao)).find(x => x.codigo === 'CB-1-CC');
  assert.equal(it.enderecos.length, 2); assert.ok(it.enderecos.every(e => e.completo && e.quantidade === undefined), 'contagem cega: sem quantidade');
  assert.match((await api('registrarContagem', { codigo: 'CB-1-CC', contado: 8, porEndereco: [{ endereco: X, quantidade: 3 }, { endereco: Y, quantidade: 4 }] }, op.sessao)).erro, /soma dos endereços/);
  const c = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: 7, porEndereco: [{ endereco: X, quantidade: 3 }, { endereco: Y, quantidade: 4 }] }, op.sessao));
  assert.equal(c.contado, 7);
  const q2 = Object.fromEntries((await sql`select endereco, quantidade from produto_enderecos where produto_id=${cb.id}`).map(x => [x.endereco, Number(x.quantidade)]));
  assert.deepEqual(q2, { [X]: 3, [Y]: 4 }, 'cada endereço fica com o que foi contado nele');
  // limpa
  await sql`update contagens set status='OK' where codigo='CB-1-CC' and status='PENDENTE'`;
  await sql`delete from produto_enderecos`; await sql`delete from produtos where id in ('9101','9102','9103')`;
  for (const g of guardados) await sql`insert into produto_enderecos ${sql(g)}`;
});
await t('revisão: janela da busca, erro de um pedido, item sem cadastro, guardar desfeito, contagem 0, tentar de novo, fila reservada, situação e planilha', async () => {
  ok(await api('salvarSituacoes', { ids: ['6'] }, adm.sessao));
  const cfgSync = async () => sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const ped = (id, nome, itens) => { B.pedidos[id] = { id, numero: 1000 + id - 500, numeroLoja: '', data: hoje, contato: { nome }, situacao: { id: 6 }, itens: itens || [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] }; };
  // 1) ainda "Em aberto", mas mais velho que a janela da busca: não "saiu por fora". Erro (400) de um pedido não trava os outros
  ped(550, 'Janela'); ped(551, 'Erro 400'); ped(552, 'Depois do erro');
  await cfgSync(); ok(await api('separacao', { atualizar: true }, op.sessao));
  B.respeitarData = true; B.pedidos[550].data = '2020-01-01'; B.pedidos[551].situacao.id = 9; B.pedidos[552].situacao.id = 9; B.erroPedido = [551];
  await cfgSync(); ok(await api('separacao', { atualizar: true }, op.sessao));
  B.respeitarData = false; B.erroPedido = [];
  const s = Object.fromEntries((await sql`select pedido_id, saiu_sem_wms, saiu_situacao from separacoes where pedido_id in ('550','551','552')`).map(x => [x.pedido_id, x]));
  assert.equal(s['550'].saiu_situacao, 'JANELA', 'fora da janela, não saiu por fora');
  assert.equal(s['551'].saiu_situacao, 'ERRO'); assert.equal(s['552'].saiu_situacao, '9', 'erro de um pedido não trava os outros');
  const uso = ok(await api('indicadores', { dias: 7 }, adm.sessao)).uso;
  assert.ok(!uso.foraLista.some(x => x.numero === '1050') && uso.foraLista.some(x => x.numero === '1052'), 'o indicador não conta o fora da janela');
  // 2) item sem cadastro confirmado à mão não conta como "sem endereço"
  ped(553, 'Avulso', [{ codigo: 'AVULSO-X', descricao: 'ITEM AVULSO', quantidade: 1 }]);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const pa = ok(await api('abrirSeparacao', { pedidoId: '553' }, op.sessao));
  ok(await api('separarLinha', { pedidoId: '553', chave: pa.linhas[0].chave, conferido: true, semEndereco: true, qtd: 1 }, op.sessao));
  assert.equal(JSON.stringify((await sql`select sem_endereco from separacoes where pedido_id='553'`)[0].sem_endereco), '{}');
  // 3) guardar na separação: produto bipado errado não guarda; linha que falha depois desfaz o guardar
  const plqId = await pid('PLAQUINHA'), cboId = await pid('CB-1-CC');
  await sql`delete from produto_enderecos where produto_id=${plqId}`;
  const vazias = (await sql`select codigo from enderecos e where not exists (select 1 from produto_enderecos pe where pe.endereco=e.codigo) order by codigo limit 3`).map(x => x.codigo);
  const [E, X, Y] = vazias;
  ped(554, 'Guardar', [{ codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }]);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const lt = ok(await api('abrirLote', { pedidoIds: ['554'] }, op.sessao)), ch = lt.linhas[0].chave;
  const vinc = async () => (await sql`select count(*)::int n from produto_enderecos where produto_id=${plqId}`)[0].n;
  assert.match((await api('separarLote', { pedidoIds: ['554'], chave: ch, endereco: E, qtd: 1, guardar: true, produto: 'CB-1-CC' }, op.sessao)).erro, /Esse é o CB-1-CC/);
  assert.equal(await vinc(), 0, 'bipou o produto errado: não guardou');
  assert.match((await api('separarLote', { pedidoIds: ['554'], chave: ch, endereco: E, qtd: 5, guardar: true }, op.sessao)).erro, /Quantidade precisa/);
  assert.equal(await vinc(), 0, 'a linha falhou: o guardar foi desfeito');
  ok(await api('separarLote', { pedidoIds: ['554'], chave: ch, endereco: E, qtd: 1, guardar: true }, op.sessao));
  assert.equal(await vinc(), 1, 'deu certo: fica guardado');
  // 4) contagem por endereço com 0 num deles: a quantidade de lá vira 0
  ok(await api('vincularEndereco', { produtoId: cboId, endereco: X, quantidade: 10 }, op.sessao));
  ok(await api('vincularEndereco', { produtoId: cboId, endereco: Y, quantidade: 3 }, op.sessao));
  ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: 12, porEndereco: [{ endereco: X, quantidade: 0 }, { endereco: Y, quantidade: 12 }] }, op.sessao));
  const qe = Object.fromEntries((await sql`select endereco, quantidade from produto_enderecos where produto_id=${cboId} and endereco in (${X}, ${Y})`).map(x => [x.endereco, Number(x.quantidade)]));
  assert.deepEqual(qe, { [X]: 0, [Y]: 12 });
  await sql`update contagens set status='OK' where codigo='CB-1-CC' and status='PENDENTE'`;
  await sql`delete from produto_enderecos where endereco in (${E}, ${X}, ${Y})`;
  // 5) tentar de novo: recusa se já foi refeito depois do erro, ou se o erro é incerto (o Bling pode ter lançado)
  const [m1] = await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,obs,status,erro,data) values ('Danilo','SAIDA','Uso interno','CB-1-CC',2,'','ERRO','Bling 400: Saldo insuficiente',now() - interval '10 minutes') returning id`;
  await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,obs,status,data) values ('Danilo','SAIDA','Uso interno','CB-1-CC',2,'','OK',now())`;
  const [m2] = await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,obs,status,erro) values ('Danilo','ENTRADA','Devolução de cliente','PLAQUINHA',1,'','ERRO','Bling 500: erro interno') returning id`;
  const [m3] = await sql`insert into movimentos(usuario,tipo,motivo,codigo,quantidade,obs,status,erro) values ('Danilo','SAIDA','Uso interno','CXCELHD50',1,'','ERRO','Bling 400: x ATENÇÃO: não consegui desfazer FPRCEL-HD (50) no Bling; confira o saldo antes de repetir.') returning id`;
  const l0 = B.lancamentos.length;
  assert.match((await api('tentarDeNovo', { id: 'M' + m1.id }, adm.sessao)).erro, /Já houve uma saída de 2 de CB-1-CC depois deste erro/);
  assert.match((await api('tentarDeNovo', { id: 'M' + m2.id }, adm.sessao)).erro, /pode ter lançado/);
  assert.match((await api('tentarDeNovo', { id: 'M' + m3.id }, adm.sessao)).erro, /pode ter lançado/);
  assert.equal(B.lancamentos.length, l0, 'nada foi lançado');
  const em = ok(await api('errosMov', {}, adm.sessao));
  assert.equal(em.find(x => x.id === 'M' + m2.id).incerto, true); assert.equal(em.find(x => x.id === 'M' + m1.id).incerto, false);
  await sql`update movimentos set status='RESOLVIDO' where id in (${m1.id}, ${m2.id}, ${m3.id})`;
  // 6) mandar a fila para a outra bancada não leva a impressão que a bancada está imprimindo agora
  await sql`update impressoes set status='IMPRESSA', impresso_em=now() where status='PENDENTE'`;
  const [i1] = await sql`insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario,reservado_em,reservado_por) values (1,'R1','1','A','https://etq.example/r1.pdf','x',now(),'pc1') returning id`;
  const [i2] = await sql`insert into impressoes(bancada,pedido_id,numero,cliente,link,usuario) values (1,'R2','2','B','https://etq.example/r2.pdf','x') returning id`;
  const mv = ok(await api('moverFila', { de: 1 }, op.sessao)); assert.equal(mv.movidas, 1);
  const bb = Object.fromEntries((await sql`select id, bancada from impressoes where id in (${i1.id}, ${i2.id})`).map(x => [x.id, x.bancada]));
  assert.equal(bb[i1.id], 1, 'a reservada fica'); assert.equal(bb[i2.id], 2);
  await sql`update impressoes set status='IMPRESSA', impresso_em=now() where status='PENDENTE'`;
  // 7) pendências: situação que já andou no Bling não volta para trás; planilha depois de 6 h não marca pelo nome
  ped(555, 'Cliente Seis Horas');
  ok(await api('separacao', { atualizar: true }, op.sessao));
  await sql`update separacoes set status='SEPARADO', separado_em=now() where pedido_id='555'`;
  B.falharSituacao = true;
  ok(await api('finalizarPedido', { pedidoId: '555', bancada: 1, conferidos: { 'CB-1-CC': 1 } }, op.sessao));
  B.falharSituacao = false;
  const pp = ok(await api('separacao', {}, op.sessao)).pendencias.find(x => x.id === '555'), pe = tp => (pp.pendencias.find(x => x.tipo === tp) || {}).id;
  B.pedidos[555].situacao.id = 15; // a equipe emitiu a nota: "Em andamento"
  let r = ok(await api('refazerPendencia', { pedidoId: '555', id: pe('situacao') }, op.sessao));
  assert.equal(r.resolvido, true); assert.equal(B.pedidos[555].situacao.id, 15, 'não voltou a situação');
  if (pe('planilha')) {
    await sql`update separacoes set conferido_em = now() - interval '7 hours' where pedido_id='555'`;
    r = ok(await api('refazerPendencia', { pedidoId: '555', id: pe('planilha') }, op.sessao));
    assert.equal(r.resolvido, false); assert.match(r.msg, /6 horas/);
  }
  await sql`update impressoes set status='IMPRESSA', impresso_em=now() where status='PENDENTE'`;
  for (const id of [550, 551, 552, 553, 554, 555]) delete B.pedidos[id];
  await sql`delete from separacoes where pedido_id in ('550','551','552','553','554','555')`;
});
await t('histórico de contagens: período, de quem é e sem saldo para quem não vê', async () => {
  const ha = ok(await api('historicoContagens', { limite: 100 }, adm.sessao));
  assert.ok(ha.length > 0 && ha.every(x => x.saldoBling !== undefined), 'admin vê as contagens com o saldo do Bling');
  assert.ok(ha.some(x => x.status === 'SUBSTITUIDO'), 'a contagem substituída aparece (o número de antes não se perde)');
  const ho = ok(await api('historicoContagens', { limite: 100 }, op.sessao));
  assert.ok(ho.length > 0 && ho.every(x => x.usuario === ha.find(y => y.usuario === x.usuario).usuario && x.saldoBling === undefined && x.diferenca === undefined), 'operador sem "saldo": sem saldo nem diferença');
  await sql`update contagens set data = now() - interval '40 days' where id in (select id from contagens order by data limit 1)`;
  const h30 = ok(await api('historicoContagens', { limite: 100, periodo: '30' }, adm.sessao)), h90 = ok(await api('historicoContagens', { limite: 100, periodo: '90' }, adm.sessao));
  assert.equal(h90.length - h30.length, 1, 'a de 40 dias fica fora dos 30 e dentro dos 90');
  assert.ok(ok(await api('historicoContagens', { periodo: 'hoje', limite: 100 }, adm.sessao)).length <= h30.length);
});
await t('transportadoras por usuário: a pessoa vê só as escolhidas', async () => {
  const opId = op.usuario.id;
  const todos = ok(await api('separacao', {}, adm.sessao)).pedidos;
  const grupo = x => (x.transportadora || '').split(' · ')[0] || 'Sem transportadora';
  const alvo = todos.find(x => grupo(x) === 'Correios') || todos.find(x => x.transportadora);
  assert.ok(alvo, 'tem pedido com transportadora na lista');
  const g = grupo(alvo);
  assert.ok(ok(await api('gruposTransp', {}, adm.sessao)).includes(g), 'a família aparece para escolher');
  assert.match((await api('gruposTransp', {}, op.sessao)).erro, /administradores/, 'só admin lista as famílias');
  let us = ok(await api('salvarUsuario', { id: opId, transportadoras: [g, g, ' '] }, adm.sessao));
  assert.deepEqual(us.find(x => x.id === opId).transp, [g], 'guarda sem repetir e sem vazio');
  assert.deepEqual(ok(await api('eu', {}, op.sessao)).transp, [g], 'a sessão leva as transportadoras');
  const meu = ok(await api('separacao', {}, op.sessao));
  assert.deepEqual(meu.soTransp, [g]);
  assert.ok(meu.pedidos.length > 0 && meu.pedidos.every(x => grupo(x) === g), 'só pedidos da família escolhida');
  assert.equal(meu.pedidos.length, todos.filter(x => grupo(x) === g).length, 'todos os da família continuam');
  const outro = todos.find(x => grupo(x) !== g);
  if (outro) assert.ok(!meu.pedidos.some(x => x.id === outro.id), 'o de outra transportadora some');
  const atr = ok(await api('atrasados', {}, op.sessao)); assert.ok(atr.pedidos.every(x => grupo(x) === g), 'atrasados também');
  assert.ok((meu.pendencias || []).every(x => grupo(x) === g), 'pendências do Concluir também');
  ok(await api('registrarDispositivo', { token: 'tok-transp-'.padEnd(40, 'x'), aparelho: 'teste' }, op.sessao));
  assert.equal((await sql`select usuario_id from dispositivos where token like 'tok-transp-%'`)[0].usuario_id, opId, 'celular ligado pelo id do usuário');
  await sql`delete from dispositivos where token like 'tok-transp-%'`;
  assert.ok(ok(await api('separados', { dias: 90 }, op.sessao)).every(x => grupo(x) === g), 'separados também');
  assert.equal(ok(await api('separacao', {}, adm.sessao)).pedidos.length, todos.length, 'quem não tem escolha vê tudo');
  // vazio volta a ver todas
  us = ok(await api('salvarUsuario', { id: opId, transportadoras: [] }, adm.sessao));
  assert.equal(us.find(x => x.id === opId).transp, null);
  const vol = ok(await api('separacao', {}, op.sessao)); assert.equal(vol.soTransp, null); assert.equal(vol.pedidos.length, todos.length);
});
await t('impressão que parou de tentar: aparece no aviso e pode ser tirada da fila (vira pendência)', async () => {
  await sql`update impressoes set status='IMPRESSA' where status='PENDENTE'`;
  const sp = (await sql`select pedido_id, numero from separacoes order by pedido_id limit 1`)[0];
  await sql`update separacoes set pendencias='[]'::jsonb where pedido_id=${sp.pedido_id}`;
  const [im] = await sql`insert into impressoes(bancada, pedido_id, numero, cliente, link, status, tentativas, erro) values(2, ${sp.pedido_id}, ${sp.numero}, 'Cliente X', 'x', 'PENDENTE', 3, 'link vencido (403)') returning id`;
  let b2 = ok(await api('separacao', {}, adm.sessao)).bancadas.find(x => x.bancada === 2);
  assert.ok(b2.problema && b2.paradas === 1, 'parada vira aviso');
  assert.deepEqual(b2.paradasLista.map(x => [x.id, x.erro]), [[Number(im.id), 'link vencido (403)']], 'o aviso lista a impressão e o motivo');
  b2 = ok(await api('tirarDaFila', { id: im.id }, op.sessao)).bancadas.find(x => x.bancada === 2);
  assert.ok(!b2.problema && !b2.paradasLista.length, 'tirada da fila: o aviso some');
  const x = (await sql`select status, erro from impressoes where id=${im.id}`)[0];
  assert.equal(x.status, 'DESCARTADA'); assert.match(x.erro, /Tirada da fila/);
  const pd = (await sql`select pendencias from separacoes where pedido_id=${sp.pedido_id}`)[0].pendencias;
  assert.ok(pd.some(y => y.tipo === 'etiqueta' && /tirada da fila/.test(y.msg) && !y.resolvido), 'vira pendência do pedido');
  assert.match((await api('tirarDaFila', { id: im.id }, op.sessao)).erro, /já saiu da fila/, 'não tira duas vezes');
  await sql`update separacoes set pendencias='[]'::jsonb where pedido_id=${sp.pedido_id}`;
});
await t('faltou na prateleira: grava o que pegou, registra a falta, põe na contagem do dia e marca "esperando produto"', async () => {
  const hj = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const ped = (id, nome, itens) => { B.pedidos[id] = { id, numero: 1000 + id - 500, numeroLoja: '', data: hj, contato: { nome }, situacao: { id: 6 }, itens }; };
  ped(560, 'Falta Cabo', [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 3, produto: { id: 3 } }]);
  ped(561, 'Falta Caixa', [{ codigo: 'CXCELHD50', descricao: 'CAIXA', quantidade: 2, produto: { id: 1 } }]);
  ped(562, 'Lote Falta A', [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }]);
  ped(563, 'Lote Falta B', [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }]);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const cb = await pid('CB-1-CC');
  await sql`delete from produto_enderecos where produto_id=${cb}`;
  const [E] = (await sql`select codigo from enderecos e where not exists (select 1 from produto_enderecos pe where pe.endereco=e.codigo) order by codigo limit 1`).map(x => x.codigo);
  ok(await api('vincularEndereco', { produtoId: cb, endereco: E, quantidade: 2 }, op.sessao));
  // a lista de hoje já estava montada (sem o cabo)
  await sql`delete from config where chave like 'CONTAGEM_2%'`;
  await sql`insert into config(chave, valor) values(${'CONTAGEM_' + hj}, '["PLAQUINHA"]') on conflict (chave) do update set valor=excluded.valor`;
  let p = ok(await api('abrirSeparacao', { pedidoId: '560' }, op.sessao)); const ch = p.linhas[0].chave;
  assert.match((await api('faltouNaSeparacao', { pedidoId: '560', chave: ch, endereco: E, qtd: 3 }, op.sessao)).erro, /pegou tudo/);
  assert.match((await api('faltouNaSeparacao', { pedidoId: '560', chave: ch, endereco: 'R9-LA-P9-1', qtd: 2 }, op.sessao)).erro, /não é o endereço/, 'a parte pega confere a etiqueta como a separação');
  assert.equal(JSON.stringify((await sql`select faltas from separacoes where pedido_id='560'`)[0].faltas), '[]', 'etiqueta errada: nada registrado');
  // pegou 2 de 3: grava os 2, a linha fica aberta com 1 e a falta fica registrada
  p = ok(await api('faltouNaSeparacao', { pedidoId: '560', chave: ch, endereco: E, qtd: 2 }, op.sessao));
  assert.equal(p.linhas[0].separado, 2); assert.equal(p.status, 'SEPARANDO'); assert.equal(p.faltaRegistrada, 1);
  assert.deepEqual(p.contar, ['CB-1-CC']); assert.equal(p.linhas[0].falta.faltou, 1);
  assert.equal((await sql`select count(*)::int n from produto_enderecos where produto_id=${cb} and endereco=${E}`)[0].n, 0, 'a prateleira chegou a 0: o produto sai do endereço');
  p = ok(await api('faltouNaSeparacao', { pedidoId: '560', chave: ch, endereco: E, qtd: 2 }, op.sessao)); // o mesmo envio de novo (internet caiu)
  assert.equal(p.faltaRegistrada, 0, 'não registra duas vezes'); assert.equal(p.linhas[0].separado, 2, 'nem separa de novo');
  const [f1] = (await sql`select faltas from separacoes where pedido_id='560'`)[0].faltas;
  assert.deepEqual([f1.pegou, f1.faltou, f1.endereco, f1.por, f1.sku, f1.pedido], [2, 1, E, 'Eduardo', 'CB-1-CC', '1060']);
  let ls = ok(await api('separacao', {}, adm.sessao)).pedidos.find(x => x.id === '560');
  assert.equal(ls.esperando, true, 'na lista: esperando produto'); assert.deepEqual(ls.faltando, ['CB-1-CC']);
  // contagem do dia: entra no começo da lista de hoje e aparece marcada (mesmo já contado hoje antes da falta)
  assert.equal(JSON.parse(await cfg('CONTAGEM_' + hj))[0], 'CB-1-CC');
  let cd = ok(await api('contagemDoDia', {}, op.sessao)).find(x => x.codigo === 'CB-1-CC');
  assert.equal(cd.faltou, true); assert.equal(cd.feito, false, 'precisa contar de novo');
  // nos próximos dias: entra antes dos outros (como o "recontar") até ser contado
  const nRec = (await sql`select count(distinct c.codigo)::int n from contagens c where c.status='REJEITADO' and not exists (select 1 from contagens c2 where c2.codigo=c.codigo and c2.data > c.data)`)[0].n;
  await sql`update produtos set ultima_contagem = now() - interval '60 days' where codigo <> 'CB-1-CC'`; await sql`update produtos set ultima_contagem = now() where codigo = 'CB-1-CC'`;
  await sql`insert into config(chave, valor) values('CONTAGEM_DIA', ${String(nRec + 1)}) on conflict (chave) do update set valor=excluded.valor`;
  await sql`delete from config where chave like 'CONTAGEM_2%'`;
  assert.ok(ok(await api('contagemDoDia', {}, op.sessao)).some(x => x.codigo === 'CB-1-CC'), 'o que faltou vai na frente dos que estão há mais tempo sem contar');
  await sql`delete from config where chave in ('CONTAGEM_DIA') or chave like 'CONTAGEM_2%'`;
  // pegou o resto (em outra prateleira): a linha completa e o pedido deixa de esperar
  ok(await api('vincularEndereco', { produtoId: cb, endereco: E, quantidade: 5 }, op.sessao));
  ok(await api('separarLinha', { pedidoId: '560', chave: ch, endereco: E, qtd: 3 }, op.sessao));
  ls = ok(await api('separacao', {}, op.sessao)).pedidos.find(x => x.id === '560');
  assert.equal(ls.esperando, false); assert.equal(ok(await api('abrirSeparacao', { pedidoId: '560' }, op.sessao)).linhas[0].falta, null);
  // caixa de película: a falta vai para a contagem do filme (a contagem nunca tem kit)
  await sql`insert into config(chave, valor) values(${'CONTAGEM_' + hj}, '["PLAQUINHA"]') on conflict (chave) do update set valor=excluded.valor`;
  p = ok(await api('abrirSeparacao', { pedidoId: '561' }, op.sessao)); const cx = p.linhas.find(x => x.codigo === 'CXCELHD50');
  p = ok(await api('faltouNaSeparacao', { pedidoId: '561', chave: cx.chave, qtd: 0 }, op.sessao)); // não pegou nada (sem bipar etiqueta)
  assert.deepEqual(p.contar, ['FPRCEL-HD']); assert.equal(p.linhas.find(x => x.codigo === 'CXCELHD50').falta.faltou, 2);
  assert.equal(JSON.parse(await cfg('CONTAGEM_' + hj))[0], 'FPRCEL-HD');
  const cdf = ok(await api('contagemDoDia', {}, op.sessao)); assert.ok(cdf.find(x => x.codigo === 'FPRCEL-HD').faltou); assert.ok(!cdf.some(x => x.codigo === 'CXCELHD50'));
  // lote: a parte pega completa o 1º pedido; a falta fica só no pedido que ficou sem a parte dele
  let L = ok(await api('abrirLote', { pedidoIds: ['562', '563'] }, op.sessao)); const lc = L.linhas.find(x => x.codigo === 'CB-1-CC');
  assert.equal(lc.qtd, 3);
  L = ok(await api('faltouNaSeparacao', { pedidoIds: ['562', '563'], chave: lc.chave, endereco: E, qtd: 1 }, op.sessao));
  assert.equal(L.lote, true); assert.equal(L.faltaRegistrada, 1);
  assert.equal(L.pedidos.find(x => x.id === '562').status, 'SEPARADO', 'o 1º pedido ficou completo');
  const fl = Object.fromEntries((await sql`select pedido_id, faltas from separacoes where pedido_id in ('562','563')`).map(x => [x.pedido_id, x.faltas]));
  assert.equal(fl['562'].length, 0); assert.deepEqual([fl['563'][0].pegou, fl['563'][0].faltou], [0, 2]);
  const lst = ok(await api('separacao', {}, op.sessao)).pedidos;
  assert.equal(lst.find(x => x.id === '563').esperando, true); assert.equal(lst.find(x => x.id === '562').esperando, false);
  // lote em que não achou nada: a linha mostra a soma das faltas dos pedidos (não só a do primeiro)
  ped(564, 'Lote Soma A', [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }]);
  ped(565, 'Lote Soma B', [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 3, produto: { id: 3 } }]);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  L = ok(await api('abrirLote', { pedidoIds: ['564', '565'] }, op.sessao)); const ls2 = L.linhas.find(x => x.codigo === 'CB-1-CC');
  L = ok(await api('faltouNaSeparacao', { pedidoIds: ['564', '565'], chave: ls2.chave, qtd: 0 }, op.sessao));
  assert.equal(L.faltaRegistrada, 2); const lf = L.linhas.find(x => x.codigo === 'CB-1-CC');
  assert.equal(lf.falta.faltou, 5, 'faltam 2 + 3'); assert.deepEqual(lf.por.map(x => x.falta), [2, 3]);
  // produto desligado no WMS (ex.: componente de kit) que faltou: entra na contagem mesmo assim
  await sql`update produtos set visivel=false where codigo='CB-1-CC'`;
  await sql`delete from config where chave like 'CONTAGEM_2%'`;
  assert.ok(ok(await api('contagemDoDia', {}, op.sessao)).some(x => x.codigo === 'CB-1-CC' && x.faltou), 'desligado que faltou entra na lista nova');
  await sql`insert into config(chave, valor) values(${'CONTAGEM_' + hj}, '["CB-1-CC"]') on conflict (chave) do update set valor=excluded.valor`;
  assert.ok(ok(await api('contagemDoDia', {}, op.sessao)).some(x => x.codigo === 'CB-1-CC'), 'e não sai da lista já montada');
  await sql`update produtos set visivel=true where codigo='CB-1-CC'`;
  // duas faltas ao mesmo tempo: as duas entram na lista de hoje
  await sql`insert into config(chave, valor) values(${'CONTAGEM_' + hj}, '["PLAQUINHA"]') on conflict (chave) do update set valor=excluded.valor`;
  ped(566, 'Paralelo A', [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }]);
  ped(567, 'Paralelo B', [{ codigo: 'FPRCEL-HD', descricao: 'FILME', quantidade: 1, produto: { id: 2 } }]);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  const pa = ok(await api('abrirSeparacao', { pedidoId: '566' }, op.sessao)), pb = ok(await api('abrirSeparacao', { pedidoId: '567' }, op.sessao));
  await Promise.all([api('faltouNaSeparacao', { pedidoId: '566', chave: pa.linhas[0].chave, qtd: 0 }, op.sessao), api('faltouNaSeparacao', { pedidoId: '567', chave: pb.linhas[0].chave, qtd: 0 }, adm.sessao)]);
  const hojeL = JSON.parse(await cfg('CONTAGEM_' + hj)); assert.ok(hojeL.includes('CB-1-CC') && hojeL.includes('FPRCEL-HD'), 'nenhuma falta se perde');
  // filme avulso que vira caixa: quantidade sem resto de conta (115 filmes = 2,3 cx de 50, não 2.3000000000000003)
  ped(568, 'Filme Quebrado', [{ codigo: 'FPRCEL-HD', descricao: 'FILME', quantidade: 115, produto: { id: 2 } }]);
  ok(await api('separacao', { atualizar: true }, op.sessao));
  assert.equal(ok(await api('abrirSeparacao', { pedidoId: '568' }, op.sessao)).confere[0].qtd, 2.3);
  for (const id of [564, 565, 566, 567, 568]) delete B.pedidos[id];
  await sql`delete from separacoes where pedido_id in ('564','565','566','567','568')`;
  // operador sem a tela Separação não registra falta
  ok(await api('salvarUsuario', { id: op.usuario.id, permissoes: ['saida'] }, adm.sessao));
  assert.match((await api('faltouNaSeparacao', { pedidoId: '563', chave: lc.chave, qtd: 0 }, op.sessao)).erro, /não tem acesso/);
  ok(await api('salvarUsuario', { id: op.usuario.id, permissoes: OP_PERMS }, adm.sessao));
  for (const id of [560, 561, 562, 563]) delete B.pedidos[id];
  await sql`delete from separacoes where pedido_id in ('560','561','562','563')`;
  await sql`delete from produto_enderecos where endereco=${E}`;
  await sql`delete from config where chave like 'CONTAGEM_2%'`;
});
await t('faixa de dias (de, ate) nos históricos e nos separados: as duas pontas contam e data ruim é recusada', async () => {
  const hoje = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const dia = n => new Date(Date.parse(hoje + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const de = dia(-120), ate = dia(-118), nome = adm.usuario.nome;
  // 4 momentos em volta da faixa (horário de Brasília): 1 s antes do 1º dia, o 1º instante dele, o último segundo do último dia e o 1º instante do dia seguinte
  const [b] = await sql`select (${de}::date::timestamp at time zone 'America/Sao_Paulo') as i, ((${ate}::date + 1)::timestamp at time zone 'America/Sao_Paulo') as f`;
  const T = [['FX-ANTES', new Date(b.i.getTime() - 1000)], ['FX-INI', b.i], ['FX-FIM', new Date(b.f.getTime() - 1000)], ['FX-DEPOIS', b.f]];
  for (const [cod, quando] of T) {
    await sql`insert into movimentos(data, usuario, tipo, motivo, codigo, nome, quantidade, status) values (${quando}, ${nome}, 'SAIDA', 'Uso interno', ${cod}, ${cod}, 1, 'OK'), (${quando}, ${nome}, 'ENTRADA', 'Compra', ${cod}, ${cod}, 1, 'OK')`;
    await sql`insert into contagens(id, data, usuario, codigo, nome, status) values (${cod}, ${quando}, ${nome}, ${cod}, ${cod}, 'OK')`;
    await sql`insert into separacoes(pedido_id, numero, cliente, status, separado_em, criado_em) values (${cod}, ${cod}, 'Cliente da faixa', 'SEPARADO', ${quando}, ${quando})`;
  }
  const cods = (l, k = 'codigo') => l.map(x => x[k]).filter(x => String(x).startsWith('FX-')).sort();
  const dentro = ['FX-FIM', 'FX-INI'];
  for (const acao of ['minhasSaidas', 'ultimosEstoque', 'historicoContagens']) {
    const l = ok(await api(acao, { de, ate, limite: 100 }, adm.sessao), acao);
    assert.deepEqual(cods(l), dentro, acao + ': o primeiro e o último dia contam; a véspera e o dia seguinte não');
    assert.equal(l.length, 2, acao + ': só o que é da faixa');
    assert.deepEqual(cods(ok(await api(acao, { de, ate, periodo: 'hoje', limite: 100 }, adm.sessao))), dentro, acao + ': a faixa vale mais que o período pronto');
    assert.deepEqual(cods(ok(await api(acao, { de: ate, ate, limite: 100 }, adm.sessao))), ['FX-FIM'], acao + ': um dia só');
    assert.deepEqual(cods(ok(await api(acao, { de, ate, limite: 100 }, op.sessao))), [], acao + ': operador continua vendo só o que é dele');
    assert.equal(cods(ok(await api(acao, { limite: 100, periodo: '30' }, adm.sessao))).length, 0, acao + ': sem faixa, o período pronto continua valendo');
    ok(await api(acao, { de: dia(-2), ate: dia(40), limite: 5 }, adm.sessao), acao + ': "até" no futuro vira hoje');
    assert.match((await api(acao, { de: ate, ate: de }, adm.sessao)).erro, /inicial/, acao);
    assert.match((await api(acao, { de: dia(-400), ate: hoje }, adm.sessao)).erro, /1 ano/, acao);
    for (const ruim of ['2026-13-45', '2026-02-30', '02/12/2026', 20261202, "2026-01-01'; drop table movimentos;--", "2026-01-01' or '1'='1", { x: 1 }])
      assert.match((await api(acao, { de: ruim, ate: hoje }, adm.sessao)).erro, /inválidas/, acao + ': ' + JSON.stringify(ruim));
    assert.match((await api(acao, { de }, adm.sessao)).erro, /inválidas/, acao + ': só uma ponta não vale');
    assert.match((await api(acao, { ate: "'; delete from contagens;--" }, adm.sessao)).erro, /inválidas/, acao);
    // a borda do limite: 366 dias (1 ano) passa, 367 não
    ok(await api(acao, { de: dia(-365), ate: hoje, limite: 5 }, adm.sessao), acao + ': 366 dias passa');
    assert.match((await api(acao, { de: dia(-366), ate: hoje }, adm.sessao)).erro, /1 ano/, acao + ': 367 dias recusa');
    // ano que o banco não aceita (0000) é recusado antes de chegar nele
    for (const ruim of ['0000-01-01', '1999-12-31'])
      assert.match((await api(acao, { de: ruim, ate: ruim }, adm.sessao)).erro, /inválidas/, acao + ': ' + ruim);
    // aparelho adiantado na virada do dia: "hoje" dele (amanhã aqui) vira o hoje do servidor, sem erro
    ok(await api(acao, { de: dia(1), ate: dia(1), limite: 5 }, adm.sessao), acao + ': dia de amanhã vira hoje');
    // faixa + limite: vêm as mais novas da faixa
    assert.deepEqual(cods(ok(await api(acao, { de, ate, limite: 1 }, adm.sessao))), ['FX-FIM'], acao + ': com limite, a mais nova da faixa');
  }
  // o operador vê, dentro da faixa, só o que é dele
  { const meio = new Date(b.i.getTime() + 3600e3), nop = op.usuario.nome;
    await sql`insert into movimentos(data, usuario, tipo, motivo, codigo, nome, quantidade, status) values (${meio}, ${nop}, 'SAIDA', 'Uso interno', 'FX-OP', 'FX-OP', 1, 'OK'), (${meio}, ${nop}, 'ENTRADA', 'Compra', 'FX-OP', 'FX-OP', 1, 'OK')`;
    await sql`insert into contagens(id, data, usuario, codigo, nome, status) values ('FX-OP', ${meio}, ${nop}, 'FX-OP', 'FX-OP', 'OK')`;
    for (const acao of ['minhasSaidas', 'ultimosEstoque', 'historicoContagens']) {
      assert.deepEqual(cods(ok(await api(acao, { de, ate, limite: 100 }, op.sessao))), ['FX-OP'], acao + ': operador vê só o dele na faixa');
      assert.deepEqual(cods(ok(await api(acao, { de, ate, limite: 100 }, adm.sessao))), ['FX-FIM', 'FX-INI', 'FX-OP'], acao + ': admin vê de todos');
    }
    await sql`delete from movimentos where codigo = 'FX-OP'`; await sql`delete from contagens where codigo = 'FX-OP'`; }
  // indicadores usa a mesma regra
  { const bi = ok(await api('indicadores', { de: dia(-365), ate: hoje }, adm.sessao)); assert.equal(bi.dias, 366);
    assert.match((await api('indicadores', { de: dia(-366), ate: hoje }, adm.sessao)).erro, /1 ano/);
    assert.match((await api('indicadores', { de: hoje }, adm.sessao)).erro, /inválidas/, 'indicadores: só uma ponta não vale');
    assert.match((await api('indicadores', { de: '0000-01-01', ate: '0000-01-01' }, adm.sessao)).erro, /inválidas/);
    assert.equal(ok(await api('indicadores', { de: dia(1), ate: dia(1) }, adm.sessao)).dias, 1, 'indicadores: amanhã vira hoje'); }
  // separados: a faixa traz o que foi separado naqueles dias, mesmo com mais de 90 dias
  assert.deepEqual(cods(ok(await api('separados', { de, ate }, adm.sessao)), 'id'), dentro, 'separados: as duas pontas contam');
  assert.equal(ok(await api('separados', { de, ate }, adm.sessao)).length, 2, 'separados: só os da faixa');
  assert.deepEqual(cods(ok(await api('separados', { de: ate, ate }, adm.sessao)), 'id'), ['FX-FIM']);
  assert.equal(cods(ok(await api('separados', {}, adm.sessao)), 'id').length, 0, 'sem faixa: só os últimos 90 dias');
  assert.equal(cods(ok(await api('separados', { termo: 'Cliente da faixa', de: hoje, ate: hoje }, adm.sessao)), 'id').length, 4, 'com busca, vale a busca');
  assert.match((await api('separados', { de: ate, ate: de }, adm.sessao)).erro, /inicial/);
  assert.match((await api('separados', { de: dia(-400), ate: hoje }, adm.sessao)).erro, /1 ano/);
  for (const ruim of ['2026-13-45', '2026-02-30', "2026-01-01'; drop table separacoes;--", "2026-01-01') or (1=1"])
    assert.match((await api('separados', { de: ruim, ate: hoje }, adm.sessao)).erro, /inválidas/, 'separados: ' + ruim);
  ok(await api('separados', { de: dia(-365), ate: hoje }, adm.sessao), 'separados: 366 dias passa');
  assert.match((await api('separados', { de: dia(-366), ate: hoje }, adm.sessao)).erro, /1 ano/, 'separados: 367 dias recusa');
  assert.match((await api('separados', { de: '0000-01-01', ate: '0000-01-01' }, adm.sessao)).erro, /inválidas/);
  // teto de 5.000 pedidos: com 5.000 vem a lista inteira; com 5.001 a resposta avisa que cortou e desde quando (ficam os mais novos)
  { const dc = dia(-200);
    await sql`insert into separacoes(pedido_id, numero, cliente, status, separado_em, criado_em)
      select 'FXC-' || g, 'FXC-' || g, 'Cliente do corte', 'SEPARADO', t.t + g * interval '1 second', t.t from generate_series(1, 5000) g, (select (${dc}::date::timestamp at time zone 'America/Sao_Paulo') + interval '6 hours' as t) t`;
    const cheia = ok(await api('separados', { de: dc, ate: dc }, adm.sessao));
    assert.ok(Array.isArray(cheia) && cheia.length === 5000, '5.000 pedidos: lista inteira, sem aviso');
    await sql`insert into separacoes(pedido_id, numero, cliente, status, separado_em, criado_em)
      select 'FXC-0', 'FXC-0', 'Cliente do corte', 'SEPARADO', (${dc}::date::timestamp at time zone 'America/Sao_Paulo') + interval '6 hours', now()`;
    const c = ok(await api('separados', { de: dc, ate: dc }, adm.sessao));
    assert.equal(c.cortou, true, '5.001 pedidos: avisa que cortou'); assert.equal(c.lista.length, 5000);
    assert.ok(!c.lista.some(x => x.id === 'FXC-0'), 'o mais antigo ficou de fora'); assert.equal(c.lista[0].id, 'FXC-5000');
    assert.equal(new Date(c.desde).getTime(), new Date(c.lista[4999].separadoEm).getTime(), 'desde = o mais antigo que veio');
    // usuário com transportadoras restritas: a resposta cortada continua filtrada e com o aviso
    ok(await api('salvarUsuario', { id: op.usuario.id, transportadoras: ['Correios'] }, adm.sessao));
    const co = ok(await api('separados', { de: dc, ate: dc }, op.sessao)); assert.equal(co.cortou, true); assert.equal(co.lista.length, 0);
    ok(await api('salvarUsuario', { id: op.usuario.id, transportadoras: null }, adm.sessao));
    await sql`delete from separacoes where pedido_id like 'FXC-%'`; }
  // nada foi apagado pelas tentativas
  assert.equal((await sql`select count(*)::int n from movimentos where codigo like 'FX-%'`)[0].n, 8);
  assert.equal((await sql`select count(*)::int n from contagens where codigo like 'FX-%'`)[0].n, 4);
  assert.equal((await sql`select count(*)::int n from separacoes where pedido_id like 'FX-%'`)[0].n, 4);
  await sql`delete from movimentos where codigo like 'FX-%'`; await sql`delete from contagens where codigo like 'FX-%'`; await sql`delete from separacoes where pedido_id like 'FX-%'`;
});
await t('saúde das integrações: Bling recusado e busca falhando viram aviso (uma notificação só, para os admins)', async () => {
  const cron = async () => (await (await http('GET', '?action=cron&token=TOKEN-DO-CRON-0123456789')).json());
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  await sql`insert into config(chave, valor) values('PROD_AUTO_DIA', ${hojeSP}) on conflict (chave) do update set valor=excluded.valor`; // sem a sincronização da madrugada aqui
  const velho = () => sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  // Firebase de novo (o teste do cron desligou) e um celular do admin
  const { generateKeyPairSync, createPublicKey } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  B.fcmPublica = await crypto.subtle.importKey('spki', createPublicKey(privateKey).export({ type: 'spki', format: 'der' }), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  ok(await api('salvarConfig', { fcmConta: JSON.stringify({ type: 'service_account', project_id: 'wms-smart', client_email: 'fcm@wms-smart.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'https://oauth2.googleapis.com/token' }) }, adm.sessao));
  ok(await api('registrarDispositivo', { token: 'TOKEN-CELULAR-ADMIN-abcdefghijkl' }, adm.sessao));
  assert.equal(ok(await api('saude', {}, adm.sessao)).bling.estado, 'ok');
  assert.match((await api('saude', {}, op.sessao)).erro, /administradores/);
  // o Bling recusa a renovação (ex.: app mexido no Bling): 3 rodadas da busca automática falham
  await sql`update config set valor='ERRADO' where chave='BLING_CLIENT_SECRET'`; await sql`update config set valor='0' where chave='BLING_EXPIRA'`;
  B.fcm = [];
  for (let i = 0; i < 3; i++) { await velho(); const r = await cron(); assert.equal(r.ok, false, 'a busca falhou'); assert.match(r.erro, /recusou/); }
  const s = ok(await api('saude', {}, adm.sessao));
  assert.equal(s.bling.estado, 'falha'); assert.match(s.bling.msg, /recusou/); assert.equal(s.busca.estado, 'falha');
  assert.equal(ok(await api('config', {}, adm.sessao)).saude.bling.estado, 'falha', 'Integrações também recebe');
  assert.equal(B.fcm.length, 1, 'avisou uma vez: ' + JSON.stringify(B.fcm.map(m => m.notification)));
  assert.equal(B.fcm[0].token, 'TOKEN-CELULAR-ADMIN-abcdefghijkl', 'só o celular do admin'); assert.equal(B.fcm[0].data.tela, 'home');
  await velho(); await cron(); await velho(); await cron();
  assert.equal(B.fcm.length, 1, 'não repete a cada 2 min');
  // reconectou (credencial certa): a próxima busca funciona e o aviso some
  await sql`update config set valor='SEC' where chave='BLING_CLIENT_SECRET'`;
  await velho(); const r = await cron(); assert.equal(r.ok, true, JSON.stringify(r));
  const s2 = ok(await api('saude', {}, adm.sessao));
  assert.equal(s2.bling.estado, 'ok'); assert.equal(s2.busca.estado, 'ok'); assert.equal(await cfg('SAUDE_AVISO'), '');
  // o agendamento parou de chamar o WMS
  await sql`update config set valor='2000-01-01T00:00:00Z' where chave='CRON_VISTO'`;
  assert.equal(ok(await api('saude', {}, adm.sessao)).busca.estado, 'parada');
  await sql`update config set valor=${new Date().toISOString()} where chave='CRON_VISTO'`;
  // Melhor Envio: falha guardada aparece; token novo limpa
  await sql`insert into config(chave, valor) values('ME_FALHA', '{"desde":"2026-12-01T10:00:00Z","em":"2026-12-01T10:00:00Z","msg":"O token pessoal venceu","n":1}') on conflict (chave) do update set valor=excluded.valor`;
  await sql`insert into config(chave, valor) values('ME_REFRESH', 'PESSOAL') on conflict (chave) do update set valor=excluded.valor`;
  assert.equal(ok(await api('saude', {}, adm.sessao)).me.estado, 'falha');
  ok(await api('salvarConfig', { meEmail: 'a@b.com', meToken: 'MEAT-0123456789abcdef' }, adm.sessao));
  assert.equal(ok(await api('saude', {}, adm.sessao)).me.estado, 'ok');
  ok(await api('salvarConfig', { meDesconectar: true, fcmDesligar: true }, adm.sessao));
  await sql`delete from dispositivos where token='TOKEN-CELULAR-ADMIN-abcdefghijkl'`;
  // sem o Firebase o problema não fica marcado como avisado (avisa quando o admin configurar)
  await sql`insert into config(chave, valor) values('ME_REFRESH', 'PESSOAL') on conflict (chave) do update set valor=excluded.valor`;
  await sql`insert into config(chave, valor) values('ME_FALHA', '{"desde":"2026-12-01T10:00:00Z","em":"2026-12-01T10:00:00Z","msg":"venceu","n":1}') on conflict (chave) do update set valor=excluded.valor`;
  await sql`delete from config where chave='SAUDE_AVISO'`;
  await velho(); const r3 = await cron(); assert.equal(r3.saude.problemas, 'me', JSON.stringify(r3));
  assert.equal((await cfg('SAUDE_AVISO')) || '', '', 'não gravou SAUDE_AVISO sem Firebase');
  // Bling desconectado: o cron sai cedo, mas ainda confere a saúde
  const refr = await cfg('BLING_REFRESH'); await sql`delete from config where chave='BLING_REFRESH'`;
  const r4 = await cron(); assert.equal(r4.pulou, 'Bling não conectado'); assert.equal(r4.saude.problemas, 'me', JSON.stringify(r4));
  await sql`insert into config(chave, valor) values('BLING_REFRESH', ${refr}) on conflict (chave) do update set valor=excluded.valor`;
  await sql`delete from config where chave in ('ME_REFRESH', 'ME_FALHA', 'SAUDE_AVISO')`;
});
await t('aviso do horário de coleta: 30 e 10 min antes (Braspress na abertura e 15 min antes), uma vez por marco, só com pedido, transportadoras de cada um e celular que desligou', async () => {
  const cron = async () => (await (await http('GET', '?action=cron&token=TOKEN-DO-CRON-0123456789')).json());
  let AG = '2026-12-04T12:00:00Z'; RELOGIO.f = () => new Date(AG); // sexta 04/12/2026, 9h de Brasília
  const syncAntes = await cfg('SEP_SYNC'), transpAntes = (await sql`select transportadoras from usuarios where id=${op.usuario.id}`)[0].transportadoras;
  const permAntes = (await sql`select permissoes from usuarios where id=${op.usuario.id}`)[0].permissoes;
  await sql`update usuarios set permissoes=${sql.json(OP_PERMS)} where id=${op.usuario.id}`;
  // 1) os marcos do padrão (coletaHoje: a tela confere sozinha a cada minuto)
  let h = ok(await api('coletaHoje', {}, adm.sessao)), mk = Object.fromEntries(h.marcos.map(m => [m.chave, m]));
  assert.equal(mk['2026-12-04|Correios|10:00|30'].quando, '2026-12-04T12:30:00.000Z', '30 min antes das 10h'); assert.equal(mk['2026-12-04|Correios|10:00|30'].em, '2026-12-04T13:00:00.000Z');
  assert.ok(mk['2026-12-04|Correios|10:00|10'] && mk['2026-12-04|Correios|14:30|30'] && mk['2026-12-04|Rodonaves|14:30|10']);
  assert.equal(mk['2026-12-04|Braspress|14:15|abre'].quando, '2026-12-04T16:30:00.000Z', 'Braspress: às 13h30 (abre)');
  assert.equal(mk['2026-12-04|Braspress|14:15|15'].quando, '2026-12-04T17:00:00.000Z', 'Braspress: às 14h (limite 14h15)');
  assert.ok(!mk['2026-12-04|Braspress|14:15|30'], 'Braspress não tem o de 30 min');
  await sql`update usuarios set transportadoras='["Braspress"]'::jsonb where id=${op.usuario.id}`;
  assert.deepEqual([...new Set(ok(await api('coletaHoje', {}, op.sessao)).marcos.map(m => m.grupo))], ['Braspress'], 'cada um vê só as coletas das transportadoras dele');
  AG = '2026-12-05T12:00:00Z'; h = ok(await api('coletaHoje', {}, adm.sessao)); // sábado: só os da manhã
  assert.ok(h.marcos.some(m => m.chave === '2026-12-05|Correios|10:00|30')); assert.ok(!h.marcos.some(m => /14:30|Braspress|16:00/.test(m.chave)), 'sábado: só a manhã');
  AG = '2026-12-06T12:00:00Z'; assert.equal(ok(await api('coletaHoje', {}, adm.sessao)).marcos.length, 0, 'domingo: nada');
  // nome de grupo repetido (o aviso é guardado pelo nome): o segundo ganha um número
  ok(await api('salvarConfig', { coletas: [{ nome: 'Novo grupo', fams: ['A1'], horarios: [{ ate: '10:00' }] }, { nome: 'novo grupo', fams: ['A2'], horarios: [{ ate: '11:00' }] }, { nome: 'Novo grupo', fams: ['A3'], horarios: [{ ate: '12:00' }] }] }, adm.sessao));
  assert.deepEqual(JSON.parse(await cfg('COLETA_HORARIOS')).map(g => g.nome), ['Novo grupo', 'novo grupo 2', 'Novo grupo 3']);
  // 2) horários de teste com transportadoras que só este teste usa (os pedidos dos outros testes não entram na conta)
  ok(await api('salvarConfig', { coletas: [{ nome: 'Coleta Zeta', fams: ['Zeta Cargas'], horarios: [{ ate: '10:00', sab: true }, { ate: '14:30' }] },
    { nome: 'Coleta Omega', fams: ['Omega Log'], horarios: [{ abre: '13:30', ate: '14:15' }] }] }, adm.sessao));
  await sql`update usuarios set transportadoras='["Omega Log"]'::jsonb where id=${op.usuario.id}`;
  const ped = (id, tr, extra = {}) => ({ pedido_id: id, numero: id.replace(/\D/g, ''), cliente: 'Loja ' + id, transportadora: tr, status: 'ABERTO', avisado: true, ...extra });
  const linhas = [ped('COL-Z1', 'ZETA CARGAS'), ped('COL-Z2', 'ZETA CARGAS', { status: 'SEPARADO', separado_em: '2026-12-04T12:00:00Z', conferido_em: '2026-12-04T12:20:00Z' }),
    ped('COL-Z3', 'ZETA CARGAS', { status: 'SEPARADO', separado_em: '2026-12-04T13:50:00Z', conferido_em: '2026-12-04T14:00:00Z' }),
    ped('COL-Z4', 'ZETA CARGAS', { status: 'SEPARADO', separado_em: '2026-12-03T12:00:00Z', conferido_em: '2026-12-03T13:00:00Z' }),
    ped('COL-Z5', 'ZETA CARGAS', { saiu_sem_wms: true }), ped('COL-O1', 'OMEGA LOG')];
  for (const l of linhas) await sql`insert into separacoes ${sql(l)}`;
  // Firebase e celulares: do admin (vê tudo), do operador (só Omega) e um do admin com o aviso de coleta desligado
  const { generateKeyPairSync, createPublicKey } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  B.fcmPublica = await crypto.subtle.importKey('spki', createPublicKey(privateKey).export({ type: 'spki', format: 'der' }), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  ok(await api('salvarConfig', { fcmConta: JSON.stringify({ type: 'service_account', project_id: 'wms-smart', client_email: 'fcm@wms-smart.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'https://oauth2.googleapis.com/token' }) }, adm.sessao));
  ok(await api('registrarDispositivo', { token: 'COL-ADMIN-abcdefghijklmnop' }, adm.sessao));
  ok(await api('registrarDispositivo', { token: 'COL-OPER-abcdefghijklmnopq' }, op.sessao));
  ok(await api('registrarDispositivo', { token: 'COL-SEMCOLETA-abcdefghijkl', coleta: false }, adm.sessao));
  assert.deepEqual((await sql`select token, coleta from dispositivos where token like 'COL-%' order by token`).map(r => [r.token.slice(0, 8), r.coleta]), [['COL-ADMI', true], ['COL-OPER', true], ['COL-SEMC', false]]);
  await sql`delete from config where chave='COLETA_AVISO'`;
  const rodar = async quando => { AG = quando; B.fcmColeta = []; await sql`update config set valor=${AG} where chave='SEP_SYNC'`; const r = await cron(); assert.ok(r.ok !== false, JSON.stringify(r)); return { r: r.coleta, m: (B.fcmColeta || []).filter(y => y.token.startsWith('COL-')) }; }; // só os celulares deste teste
  const de = (ms, tok) => ms.filter(x => x.token.startsWith(tok));
  // 9h25: nenhum marco ainda (nem lê os pedidos)
  let x = await rodar('2026-12-04T12:25:00Z'); assert.equal(x.r.marcos, 0); assert.equal(x.m.length, 0);
  // 9h31: 30 min antes das 10h. Só Z1 falta conferir; Z2 e Z3 já conferidos NÃO contam (pedido feito não avisa, 04/12/2026); Z4 de ontem e Z5 (saiu por fora) não contam
  x = await rodar('2026-12-04T12:31:00Z');
  assert.equal(x.m.length, 1, 'só o celular do admin: o operador não vê a Zeta e o outro desligou o aviso: ' + JSON.stringify(x.m.map(m => m.token)));
  let m = x.m[0]; assert.equal(m.token, 'COL-ADMIN-abcdefghijklmnop');
  assert.equal(m.notification.title, 'Coleta Zeta Cargas às 10:00'); assert.equal(m.notification.body, 'Faltam 29 min · 1 pedido (1 sem conferir)');
  assert.equal(m.android.notification.channel_id, 'coleta', 'canal com som próprio'); assert.equal(m.android.notification.sound, 'coleta');
  assert.equal(m.android.notification.default_vibrate_timings, false); assert.equal(m.android.ttl, '1740s', 'não chega depois do limite');
  assert.deepEqual([m.data.tipo, m.data.chave, m.data.tela], ['coleta', '2026-12-04|Coleta Zeta|10:00|30', 'separar']); assert.equal(m.android.notification.tag, 'coleta|2026-12-04|Coleta Zeta|10:00|30');
  // 2 min depois: o mesmo marco não repete
  x = await rodar('2026-12-04T12:33:00Z'); assert.equal(x.m.length, 0, 'uma vez só por marco');
  // 9h52: 10 min antes
  x = await rodar('2026-12-04T12:52:00Z'); assert.equal(x.m.length, 1); assert.equal(x.m[0].notification.body, 'Faltam 8 min · 1 pedido (1 sem conferir)');
  assert.equal(x.m[0].data.chave, '2026-12-04|Coleta Zeta|10:00|10');
  // a tela pergunta com contar: o aviso de agora, só com os pedidos que a pessoa vê
  AG = '2026-12-04T12:53:00Z'; const al = ok(await api('coletaHoje', { contar: true }, adm.sessao)).alertas;
  assert.deepEqual(al.map(a => [a.chave, a.total, a.semConferir, a.titulo]), [['2026-12-04|Coleta Zeta|10:00|10', 1, 1, 'Coleta Zeta Cargas às 10:00']]);
  assert.deepEqual(ok(await api('coletaHoje', { contar: true }, op.sessao)).alertas, [], 'o operador não vê a Zeta');
  // 13h31: a Braspress de teste (Omega) abre: "já pode pedir a coleta"; operador (só Omega) e admin recebem
  x = await rodar('2026-12-04T16:31:00Z');
  assert.deepEqual(x.m.map(y => y.token.slice(0, 8)).sort(), ['COL-ADMI', 'COL-OPER']);
  assert.equal(de(x.m, 'COL-OPER')[0].notification.title, 'Já pode pedir a coleta da Omega Log'); assert.equal(de(x.m, 'COL-OPER')[0].notification.body, 'Pedir até as 14:15 · 1 pedido (1 sem conferir)');
  // 14h21 (o agendamento parou entre 13h31 e 14h21): da Zeta 14h30 sai só o de 10 min (o de 30 não vem atrasado); a Omega já passou das 14h15: nada.
  // Na conta das 14h30: Z1 (falta conferir) e Z3 (conferido às 11h, depois da coleta das 10h); Z2 foi na coleta das 10h
  x = await rodar('2026-12-04T17:21:00Z');
  assert.equal(x.m.length, 1, JSON.stringify(x.m.map(y => y.notification))); assert.equal(x.m[0].data.chave, '2026-12-04|Coleta Zeta|14:30|10');
  assert.equal(x.m[0].notification.body, 'Faltam 9 min · 1 pedido (1 sem conferir)');
  assert.ok(!JSON.parse(await cfg('COLETA_AVISO')).chaves.includes('2026-12-04|Coleta Zeta|14:30|30'));
  // sábado 9h31: nenhum pedido dessa coleta (Z1 conferido na sexta às 14h, foi na coleta das 14h30): não avisa, mas o marco fica feito
  await sql`update separacoes set status='SEPARADO', separado_em='2026-12-04T17:00:00Z', conferido_em='2026-12-04T17:00:00Z' where pedido_id='COL-Z1'`;
  x = await rodar('2026-12-05T12:31:00Z'); assert.equal(x.m.length, 0, 'sem pedido: não avisa'); assert.deepEqual(x.r.chaves, ['2026-12-05|Coleta Zeta|10:00|30']);
  assert.equal(JSON.parse(await cfg('COLETA_AVISO')).dia, '2026-12-05', 'a lista de marcos feitos recomeça a cada dia');
  // o celular religou o aviso: volta a receber
  ok(await api('registrarDispositivo', { token: 'COL-SEMCOLETA-abcdefghijkl', coleta: true }, adm.sessao));
  assert.equal((await sql`select coleta from dispositivos where token='COL-SEMCOLETA-abcdefghijkl'`)[0].coleta, true);
  // pedido já conferido não avisa; Z1 volta a faltar conferir para testar o Google fora do ar
  await sql`update separacoes set status='ABERTO', separado_em=null, conferido_em=null where pedido_id='COL-Z1'`;
  // 9h51 com o Google fora do ar: nada sai e o marco não fica como feito (o cron seguinte tenta de novo)
  B.fcmFora = true;
  x = await rodar('2026-12-05T12:51:00Z'); assert.equal(x.m.length, 0); assert.ok(x.r.erro, JSON.stringify(x.r));
  assert.ok(!JSON.parse(await cfg('COLETA_AVISO')).chaves.includes('2026-12-05|Coleta Zeta|10:00|10'), 'falhou: tenta de novo');
  // 9h59m30: voltou. Manda, e a notificação vale só os 30 s que faltam para o limite
  B.fcmFora = false;
  x = await rodar('2026-12-05T12:59:30Z'); assert.deepEqual(x.m.map(y => y.token.slice(0, 8)).sort(), ['COL-ADMI', 'COL-SEMC']);
  assert.equal(x.m[0].notification.body, 'Faltam 1 min · 1 pedido (1 sem conferir)'); assert.equal(x.m[0].android.ttl, '30s', 'não chega depois do limite');
  assert.ok(JSON.parse(await cfg('COLETA_AVISO')).chaves.includes('2026-12-05|Coleta Zeta|10:00|10'));
  // minutos do alarme nos Ajustes (05/12/2026): 45 e 15 min antes; vazio/0/repetido/4 avisos recusam; null volta a 30 e 10
  assert.deepEqual(ok(await api('config', {}, adm.sessao)).coletaAvisoMin, [30, 10]);
  assert.deepEqual(ok(await api('salvarConfig', { coletaAvisoMin: [15, 45, 15] }, adm.sessao)).coletaAvisoMin, [45, 15], 'sem repetir, do maior para o menor');
  for (const ruim of [[], [0], [200], [5, 10, 15, 20]]) assert.equal((await api('salvarConfig', { coletaAvisoMin: ruim }, adm.sessao)).ok, false, JSON.stringify(ruim));
  AG = '2026-12-05T11:00:00Z'; // sábado 8h: Zeta 10:00 vale no sábado
  assert.deepEqual(ok(await api('coletaHoje', {}, adm.sessao)).marcos.filter(m => m.grupo === 'Coleta Zeta').map(m => m.chave.split('|').pop()), ['45', '15']);
  assert.deepEqual(ok(await api('salvarConfig', { coletaAvisoMin: null }, adm.sessao)).coletaAvisoMin, [30, 10]);
  assert.deepEqual(ok(await api('coletaHoje', {}, adm.sessao)).marcos.filter(m => m.grupo === 'Coleta Zeta').map(m => m.chave.split('|').pop()), ['30', '10']);
  // domingo: nenhum marco
  x = await rodar('2026-12-06T12:31:00Z'); assert.equal(x.r.marcos, 0);
  RELOGIO.f = null;
  await sql`delete from separacoes where pedido_id like 'COL-%'`; await sql`delete from dispositivos where token like 'COL-%'`;
  await sql`update usuarios set transportadoras=${transpAntes === null ? null : sql.json(transpAntes)}, permissoes=${permAntes === null ? null : sql.json(permAntes)} where id=${op.usuario.id}`;
  await sql`update config set valor=${syncAntes || ''} where chave='SEP_SYNC'`; await sql`delete from config where chave='COLETA_AVISO'`;
  ok(await api('salvarConfig', { coletas: null, fcmDesligar: true }, adm.sessao));
});
await t('produto novo no Bling: o pedido que traz ele busca o cadastro na hora (chega desligado)', async () => {
  const cron = async () => (await (await http('GET', '?action=cron&token=TOKEN-DO-CRON-0123456789')).json());
  B.produtos[7] = { id: 7, codigo: 'TAPETE-NOVO', nome: 'TAPETE DE CORTE NOVO', formato: 'S', situacao: 'A', preco: 40 };
  B.pedidos[509] = { id: 509, numero: 1009, numeroLoja: '', data: '2026-11-18', contato: { nome: 'Produto novo' }, situacao: { id: 6 },
    itens: [{ codigo: 'TAPETE-NOVO', descricao: 'TAPETE', quantidade: 1, produto: { id: 7 } }] };
  await sql`delete from produtos where id='7'`; await sql`delete from config where chave in ('PROD_BUSCADOS', 'PROD_NOVOS')`;
  await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  const r = await cron(); assert.equal(r.ok, true, JSON.stringify(r));
  const p = (await sql`select visivel from produtos where id='7'`)[0]; assert.ok(p, 'buscou o produto no Bling'); assert.equal(p.visivel, false, 'chega desligado');
  const it = (await sql`select itens from separacoes where pedido_id='509'`)[0].itens; assert.equal(it[0].produtoId, '7', 'a linha do pedido já tem o cadastro');
  const s = ok(await api('saude', {}, adm.sessao)); assert.deepEqual(s.produtos.novos.map(x => x.codigo), ['TAPETE-NOVO'], 'aparece no Início do admin');
  assert.deepEqual(ok(await api('saudeVisto', { produtosNovos: true }, adm.sessao)).produtos.novos, []);
  // SKU que não existe no Bling: tenta uma vez e espera 6 h
  B.pedidos[509].itens[0] = { codigo: 'NAO-EXISTE', descricao: 'SEM CADASTRO', quantidade: 1, produto: { id: 999 } }; await sql`delete from separacoes where pedido_id='509'`;
  await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`; await cron();
  const busc = JSON.parse(await cfg('PROD_BUSCADOS')); assert.ok(busc['NAO-EXISTE'], 'anotou a tentativa');
  // erro do Bling num SKU (componente "ID 998" apagado: 404) não trava os outros e também espera as 6 h
  B.prod404 = ['998']; B.produtos[11] = { id: 11, codigo: 'ESPATULA-NOVA', nome: 'ESPATULA NOVA', formato: 'S', situacao: 'A', preco: 5 };
  await sql`delete from produtos where id='11'`; await sql`delete from config where chave='PROD_BUSCADOS'`;
  B.pedidos[509].itens = [{ codigo: 'ID 998', descricao: 'COMPONENTE APAGADO', quantidade: 1, produto: { id: 998 } }, { codigo: 'ESPATULA-NOVA', descricao: 'ESPATULA', quantidade: 1, produto: { id: 11 } }];
  await sql`delete from separacoes where pedido_id='509'`; await sql`update config set valor='2000-01-01T00:00:00Z' where chave='SEP_SYNC'`;
  assert.equal((await cron()).ok, true);
  const busc2 = JSON.parse(await cfg('PROD_BUSCADOS'));
  assert.ok(busc2['ID 998'], 'anotou a tentativa que deu erro: ' + JSON.stringify(busc2)); assert.ok(busc2['ESPATULA-NOVA'], 'seguiu para o próximo');
  assert.ok((await sql`select 1 from produtos where id='11'`).length, 'buscou o outro produto mesmo com o erro');
  delete B.prod404; delete B.produtos[11]; await sql`delete from produtos where id='11'`;
  delete B.pedidos[509]; await sql`delete from separacoes where pedido_id='509'`;
});
await t('sincronização dos produtos sozinha, de madrugada, em pedaços revezando com a busca', async () => {
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const wms2 = criarWms({ db, fetch: fakeFetch, sleep: async () => {}, urlFuncao: 'https://x.supabase.co/functions/v1/wms', loteMs: 60000, agora: () => new Date(hojeSP + 'T07:00:00Z') }); // 4h em Brasília
  const cron2 = async () => (await (await tratar(wms2, new Request('https://x.supabase.co/functions/v1/wms?action=cron&token=TOKEN-DO-CRON-0123456789'))).json());
  B.produtos[8] = { id: 8, codigo: 'ESTILETE-NOVO', nome: 'ESTILETE NOVO', formato: 'S', situacao: 'A', preco: 9 };
  await sql`delete from produtos where id='8'`; await sql`update produtos set visivel=true where id='3'`;
  await sql`update config set valor='2000-01-01T00:00:00Z' where chave='ULTIMA_SYNC'`;
  await sql`delete from config where chave in ('PROD_AUTO_DIA', 'PROD_AUTO_FASE', 'PROD_AUTO_VEZ', 'PROD_NOVOS')`;
  const rodadas = [];
  for (let i = 0; i < 8 && (await cfg('PROD_AUTO_DIA')) !== hojeSP; i++) rodadas.push(await cron2());
  assert.equal(await cfg('PROD_AUTO_DIA'), hojeSP, 'terminou: ' + JSON.stringify(rodadas));
  assert.ok(rodadas.some(r => !r.produtos), 'a busca dos pedidos rodou no meio (reveza)');
  assert.equal((await sql`select visivel from produtos where id='8'`)[0].visivel, false, 'produto novo chega desligado');
  assert.equal((await sql`select visivel from produtos where id='3'`)[0].visivel, true, 'sincronizar não muda a escolha');
  assert.ok(JSON.parse(await cfg('PROD_NOVOS')).includes('8'), 'avisa o produto novo');
  for (let i = 0; i < 3; i++) assert.ok(!(await cron2()).produtos, 'no mesmo dia não sincroniza de novo');
});
await t('pedido inválido e GET simples', async () => {
  const r = await tratar(wms, new Request('https://x/wms', { method: 'POST', body: 'lixo' })); assert.equal((await r.json()).ok, false);
  assert.equal((await (await http('GET', '')).json()).app, 'wms-smart-shield');
  assert.equal((await http('OPTIONS', '')).headers.get('Access-Control-Allow-Origin'), '*');
});
await t('lugar livre sugerido: o mais perto da bancada (Rua 3) primeiro; depois as posições livres de prateleiras divididas', async () => {
  const guardados = await sql`select * from produto_enderecos`, posAntes = await sql`select codigo, posicoes from enderecos`;
  const tinhaR3 = posAntes.some(e => e.codigo === 'R3-LA-P1-1');
  await sql`delete from produto_enderecos`;
  ok(await api('gerarEnderecos', { rua: 3, profundidades: 1, niveis: 1, lados: ['LA'] }, adm.sessao));
  let l = ok(await api('semEndereco', {}, op.sessao)); assert.ok(l.length >= 2);
  const rit = new Map((await sql`select produto_id, por_dia from ritmo`).map(r => [r.produto_id, Number(r.por_dia) || 0]));
  const ord = () => [...l].sort((a, b) => (rit.get(b.id) || 0) - (rit.get(a.id) || 0));
  assert.equal(ord()[0].sugestao, 'R3-LA-P1-1', 'a Rua 3 (bancada) vem antes da Rua 1');
  // todas as prateleiras com um produto na posição A: sugere as posições livres, com a letra (a da Rua 3 tem 3 posições: B e C)
  await sql`insert into produtos(id,codigo,nome,situacao,visivel) values ('9199','OCUPA-A','Ocupa a posição A','A',false) on conflict (id) do nothing`;
  await sql`insert into produto_enderecos(produto_id, endereco, metade) select '9199', codigo, 'A' from enderecos`;
  await sql`update enderecos set posicoes=3 where codigo='R3-LA-P1-1'`;
  await sql`update produto_enderecos set metade='' where endereco='R1-LA-P1-1'`; // produto sem posição marcada: não dá para saber o que está livre
  l = ok(await api('semEndereco', {}, op.sessao));
  assert.deepEqual(ord().slice(0, 2).map(p => p.sugestao), ['R3-LA-P1-1B', 'R3-LA-P1-1C']);
  assert.ok(l.every(p => /[B-H]$/.test(p.sugestao) || !p.sugestao), 'só posições livres');
  assert.ok(!l.some(p => p.sugestao.startsWith('R1-LA-P1-1')), 'prateleira com produto sem posição não é sugerida');
  // guardar na posição sugerida funciona ("Já guardei")
  const p0 = ord()[0]; ok(await api('vincularEndereco', { produtoId: p0.id, endereco: p0.sugestao }, op.sessao));
  assert.equal((await sql`select metade from produto_enderecos where produto_id=${p0.id} and endereco='R3-LA-P1-1'`)[0].metade, 'B');
  // volta como estava
  await sql`delete from produto_enderecos`;
  for (const g of guardados) await sql`insert into produto_enderecos ${sql(g)}`;
  for (const e of posAntes) await sql`update enderecos set posicoes=${e.posicoes} where codigo=${e.codigo}`;
  if (!tinhaR3) { await sql`delete from endereco_historico where endereco='R3-LA-P1-1'`; await sql`delete from enderecos where codigo='R3-LA-P1-1'`; }
  await sql`delete from produtos where id='9199'`;
});
await t('aprovações com contexto: origem, observação, contar de novo (cega), R$ só com "saldo", motivo da recontagem, ninguém aprova o próprio, acerto vale como contagem', async () => {
  const opId = op.usuario.id, permAntes = (await sql`select permissoes from usuarios where id=${opId}`)[0].permissoes;
  const t0 = (await sql`select now() as n`)[0].n, cabo = await idDe('CB-1-CC'), s3 = B.saldo[3];
  await sql`update contagens set status='SUBSTITUIDO' where status='PENDENTE'`; // começa sem nada em aprovação
  await sql`update contagens set status='APROVADO' where codigo='CB-1-CC' and status='REJEITADO'`; // e sem recontagem de testes anteriores
  await sql`delete from movimentos where status='PENDENTE'`;
  // 1) contagem do dia com observação: o card traz a origem e a observação; o valor em R$ só para quem vê o saldo
  const c1 = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s3 + 2, obs: 'achei atrás da caixa' }, op.sessao));
  assert.equal(c1.status, 'PENDENTE'); assert.equal(c1.diferenca, 2, 'contagem normal: o Bling aparece depois de confirmar');
  let p = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC');
  assert.equal(p.origem, 'DIA'); assert.equal(p.obs, 'achei atrás da caixa'); assert.equal(p.anterior, null); assert.ok('valorDif' in p, 'admin vê o valor em R$');
  assert.ok(p.ultima && p.ultima.contado !== undefined, 'última contagem do produto');
  // 2) contar de novo com a anterior em aprovação: substitui, guarda o número de antes e responde sem o saldo do Bling
  const c2 = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s3 + 1 }, op.sessao));
  assert.equal(c2.status, 'PENDENTE'); assert.equal(c2.cega, true); assert.equal(c2.saldoBling, undefined); assert.equal(c2.diferenca, undefined);
  p = ok(await api('pendentes', {}, adm.sessao)).filter(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC');
  assert.equal(p.length, 1); assert.equal(p[0].anterior, s3 + 2, 'o admin vê o número de antes'); assert.equal(p[0].origem, 'DIA', 'mantém a origem');
  const nd = ok(await api('contagemDoDia', {}, op.sessao)).find(x => x.codigo === 'CB-1-CC');
  if (nd) assert.equal(nd.diferenca, null, 'na lista do dia, a diferença em aprovação não vai');
  // 3) operador com Aprovações (sem "saldo"): não vê o R$ e não decide o que ele mesmo contou ou lançou
  ok(await api('salvarUsuario', { id: opId, permissoes: [...OP_PERMS, 'aprov'] }, adm.sessao));
  const po = ok(await api('pendentes', {}, op.sessao)).find(x => x.id === p[0].id);
  assert.ok(po && !('valorDif' in po), 'sem "saldo", sem o valor em R$');
  assert.match((await api('decidir', { id: p[0].id, aprovar: true }, op.sessao)).erro, /Outra pessoa precisa aprovar/);
  assert.match((await api('decidir', { id: p[0].id, aprovar: false, obs: 'x' }, op.sessao)).erro, /Outra pessoa precisa aprovar/);
  assert.equal(ok(await api('saida', { produtoId: cabo, quantidade: 1, motivo: 'Uso interno' }, op.sessao)).pendente, true);
  const ms = ok(await api('pendentes', {}, op.sessao)).find(x => x.tipo === 'SAIDA' && x.usuario === op.usuario.nome);
  assert.match((await api('decidir', { id: ms.id, aprovar: true }, op.sessao)).erro, /Outra pessoa precisa aprovar/);
  assert.equal(B.saldo[3], s3, 'nada foi para o Bling');
  // admin recusa com motivo: fica no lançamento e o operador vê no histórico dele
  ok(await api('decidir', { id: ms.id, aprovar: false, obs: 'Quantidade errada · era 2' }, adm.sessao));
  const hs = ok(await api('minhasSaidas', {}, op.sessao)).find(x => 'M' + x.id === ms.id);
  assert.equal(hs.status, 'RECUSADO'); assert.equal(hs.erro, 'recusado por Danilo · Quantidade errada · era 2');
  // 4) admin manda recontar com motivo: guardado e no histórico; a recontagem continua cega e chega como RECONTAGEM
  ok(await api('decidir', { id: p[0].id, aprovar: false, obs: 'Pode ter produto em outro lugar' }, adm.sessao));
  assert.deepEqual({ ...(await sql`select status, motivo_decisao from contagens where id=${p[0].id}`)[0] }, { status: 'REJEITADO', motivo_decisao: 'Pode ter produto em outro lugar' });
  const hc = ok(await api('historicoContagens', { limite: 5 }, op.sessao)).find(x => x.status === 'REJEITADO' && x.codigo === 'CB-1-CC');
  assert.equal(hc.motivo, 'Pode ter produto em outro lugar'); assert.equal(hc.origem, 'DIA');
  const rl = ok(await api('contagemDoDia', {}, op.sessao)).find(x => x.codigo === 'CB-1-CC');
  if (rl) assert.equal(rl.motivoRecontar, 'Pode ter produto em outro lugar', 'quem reconta vê o motivo');
  const r3 = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s3 + 3 }, op.sessao));
  assert.equal(r3.cega, true, 'recontagem é cega'); assert.equal(r3.saldoBling, undefined);
  const p3 = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC');
  assert.equal(p3.origem, 'RECONTAGEM'); assert.equal(p3.anterior, null); assert.equal(p3.ultima.status, 'REJEITADO');
  ok(await api('decidir', { id: p3.id, aprovar: false }, adm.sessao)); // sem motivo (chamada antiga) continua valendo
  // 5) acerto de saldo vale como contagem: pede motivo, sai da recontagem, entra no histórico e marca a data da contagem
  await sql`update produtos set ultima_contagem=now() - interval '40 days' where id=${cabo}`;
  const paraRecontar = async () => (await sql`select 1 from contagens c where c.codigo='CB-1-CC' and c.status='REJEITADO' and not exists (select 1 from contagens c2 where c2.codigo=c.codigo and c2.data > c.data)`).length > 0;
  assert.ok(await paraRecontar(), 'estava para recontar');
  assert.match((await api('acertarSaldo', { produtoId: cabo, saldo: s3 + 4, saldoVisto: s3 }, adm.sessao)).erro, /motivo/);
  ok(await api('acertarSaldo', { produtoId: cabo, saldo: s3 + 4, saldoVisto: s3, motivo: 'Inventário / conferência' }, adm.sessao));
  assert.equal(B.saldo[3], s3 + 4);
  const ac = (await sql`select status, origem, diferenca, obs from contagens where codigo='CB-1-CC' order by data desc limit 1`)[0];
  assert.deepEqual([ac.status, ac.origem, Number(ac.diferenca)], ['ACERTO', 'ACERTO', 4]); assert.match(ac.obs, /Inventário/);
  assert.ok((await sql`select 1 from produtos where id=${cabo} and ultima_contagem > now() - interval '1 minute'`).length, 'conta como contado hoje');
  assert.ok(!(await paraRecontar()), 'saiu da recontagem');
  assert.ok(ok(await api('historicoContagens', { limite: 3 }, adm.sessao)).some(x => x.status === 'ACERTO' && x.codigo === 'CB-1-CC'), 'no histórico de contagens');
  // 6) correção pela aba Produtos: origem PRODUTOS, observação sem o prefixo; acerto depois (mesmo igual ao Bling) tira de Aprovações
  ok(await api('corrigirQuantidade', { produtoId: cabo, quantidade: B.saldo[3] + 1, obs: 'contei' }, op.sessao));
  const p6 = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC');
  assert.equal(p6.origem, 'PRODUTOS'); assert.equal(p6.obs, 'contei');
  ok(await api('acertarSaldo', { produtoId: cabo, saldo: B.saldo[3], saldoVisto: B.saldo[3] }, adm.sessao)); // conferiu: igual ao Bling, sem motivo
  assert.equal((await sql`select status from contagens where codigo='CB-1-CC' order by data desc limit 1`)[0].status, 'OK', 'igual ao Bling também conta');
  assert.match((await api('decidir', { id: p6.id, aprovar: true }, adm.sessao)).erro, /já foi decidida/);
  assert.ok(!ok(await api('pendentes', {}, adm.sessao)).some(x => x.id === p6.id), 'saiu de Aprovações');
  // 7) admin pode decidir o que ele mesmo contou
  ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: B.saldo[3] + 1 }, adm.sessao));
  const pa = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC');
  ok(await api('decidir', { id: pa.id, aprovar: false, obs: 'teste' }, adm.sessao));
  // volta como estava
  ok(await api('salvarUsuario', { id: opId, permissoes: permAntes ?? OP_PERMS }, adm.sessao));
  await sql`delete from contagens where data >= ${t0}`;
});
await t('contar de novo passa pelo administrador mesmo batendo; aprovar no meio de uma contagem nova não dobra; acerto tira a pendente; quem foi substituído não aprova', async () => {
  const opId = op.usuario.id, permAntes = (await sql`select permissoes from usuarios where id=${opId}`)[0].permissoes;
  const t0 = (await sql`select now() as n`)[0].n, cabo = await idDe('CB-1-CC'), s = B.saldo[3];
  await sql`update contagens set status='SUBSTITUIDO' where status='PENDENTE'`; // começa sem nada em aprovação
  await sql`update contagens set status='APROVADO' where codigo='CB-1-CC' and status='REJEITADO'`;
  const pend = async () => ok(await api('pendentes', {}, adm.sessao)).filter(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC');
  // 1) o operador conta 2 a menos (vê o Bling) e conta de novo digitando o número do Bling: não fecha sozinho como OK
  const a = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s - 2 }, op.sessao));
  assert.equal(a.status, 'PENDENTE'); assert.equal(a.saldoBling, s);
  const b = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s }, op.sessao));
  assert.equal(b.status, 'PENDENTE', 'bateu, mas substituiu uma em aprovação: vai para o administrador'); assert.equal(b.cega, true);
  let p = await pend();
  assert.equal(p.length, 1); assert.equal(Number(p[0].diferenca), 0); assert.equal(p[0].anterior, s - 2); assert.equal(p[0].anteriorPor, op.usuario.nome);
  // o cartão da própria pessoa (com Aprovações, sem "saldo") vem sem o número do Bling e sem a diferença
  ok(await api('salvarUsuario', { id: opId, permissoes: [...OP_PERMS, 'aprov'] }, adm.sessao));
  const po = ok(await api('pendentes', {}, op.sessao)).find(x => x.id === p[0].id);
  assert.equal(po.cega, true); assert.equal(po.saldoBling, undefined); assert.equal(po.diferenca, undefined);
  const ha = ok(await api('historicoContagens', { limite: 10 }, adm.sessao)).filter(x => x.codigo === 'CB-1-CC');
  assert.ok(ha.some(x => x.status === 'SUBSTITUIDO' && x.contado === s - 2), 'a substituída aparece no histórico');
  // aprovar uma que bate não lança nada
  let n0 = B.lancamentos.length;
  ok(await api('decidir', { id: p[0].id, aprovar: true }, adm.sessao));
  assert.equal(B.lancamentos.length, n0, 'nada foi para o Bling'); assert.equal(B.saldo[3], s);
  // 2) o admin contando de novo a própria contagem: bateu = OK, com o resultado completo
  assert.equal(ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s + 1 }, adm.sessao)).status, 'PENDENTE');
  const d = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s }, adm.sessao));
  assert.equal(d.status, 'OK'); assert.equal(d.cega, undefined); assert.equal(d.saldoBling, s);
  assert.equal((await pend()).length, 0);
  // 3) contagem por cima da de outra pessoa: não herda a origem, não é cega e mostra de quem era a anterior
  ok(await api('corrigirQuantidade', { produtoId: cabo, quantidade: s + 3, obs: 'conferi' }, adm.sessao));
  const e = ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s + 2 }, op.sessao));
  assert.equal(e.cega, undefined, 'contagem normal do dia: mostra o Bling'); assert.equal(e.saldoBling, s);
  p = await pend();
  assert.equal(p.length, 1); assert.notEqual(p[0].origem, 'PRODUTOS', 'não herda a origem de outra pessoa');
  assert.equal(p[0].anterior, s + 3); assert.equal(p[0].anteriorPor, adm.usuario.nome);
  // quem teve a contagem substituída não aprova a nova
  ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s + 2 }, adm.sessao));
  p = await pend(); assert.equal(p[0].usuario, adm.usuario.nome); assert.equal(p[0].anteriorPor, op.usuario.nome);
  assert.match((await api('decidir', { id: p[0].id, aprovar: true }, op.sessao)).erro, /Outra pessoa precisa aprovar/);
  // 4) acerto de saldo (mesmo igual ao Bling) tira a contagem em aprovação de Aprovações
  ok(await api('acertarSaldo', { produtoId: cabo, saldo: s, saldoVisto: s }, adm.sessao));
  assert.equal((await pend()).length, 0, 'saiu de Aprovações');
  const sub = (await sql`select status, obs from contagens where id=${p[0].id}`)[0];
  assert.equal(sub.status, 'SUBSTITUIDO'); assert.match(sub.obs, /acerto de saldo/);
  // 5) aprovar e contar de novo ao mesmo tempo: a diferença entra uma vez só (a trava 401 vale para os dois)
  ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s + 3 }, op.sessao));
  const pp = (await pend())[0];
  await Promise.all([api('decidir', { id: pp.id, aprovar: true }, adm.sessao), api('registrarContagem', { codigo: 'CB-1-CC', contado: s + 3 }, op.sessao)]);
  const resto = (await pend()).reduce((t, x) => t + Number(x.diferenca), 0);
  assert.equal(B.saldo[3] - s + resto, 3, 'Bling + o que espera aprovação = a diferença uma vez só');
  // volta como estava
  for (const x of await pend()) ok(await api('decidir', { id: x.id, aprovar: false, obs: 'teste' }, adm.sessao));
  ok(await api('salvarUsuario', { id: opId, permissoes: permAntes ?? OP_PERMS }, adm.sessao));
  await sql`delete from contagens where data >= ${t0}`;
});
await t('recebimento: item entrando no Bling não muda a contagem; entrada interrompida o admin resolve (entrou / não entrou)', async () => {
  const nfe = (chave, n, itens) => `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide><nNF>${n}</nNF><serie>1</serie><dhEmi>2026-12-01T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide>
    <emit><CNPJ>11222333000144</CNPJ><xNome>FORNECEDOR &amp; CIA</xNome><enderEmit><UF>SP</UF></enderEmit></emit><dest><CNPJ>99888777000166</CNPJ><xNome>SMART</xNome></dest>
    ${itens.map((x, i) => `<det nItem="${i + 1}"><prod><cProd>${x[0]}</cProd><cEAN>${x[1]}</cEAN><xProd>${x[2]}</xProd><uCom>UN</uCom><qCom>${x[3]}.0000</qCom></prod></det>`).join('')}
    <total><ICMSTot><vNF>500.00</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;
  const marca = async (id, minutos, qtd) => sql`update recebimentos set itens = jsonb_set(jsonb_set(itens, '{0,lancando}', to_jsonb(${new Date((RELOGIO.f ? RELOGIO.f() : new Date()).getTime() - minutos * 60000).toISOString()}::text)), '{0,lancandoQtd}', to_jsonb(${qtd}::int)) where id=${id}`;
  const s3 = B.saldo[3];
  let r = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000008031000008033', 803, [['C60', '7898976428323', 'CABO USB C 60W', 4]]) }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, n: 1, contado: 4 }, op.sessao));
  // indo para o Bling agora: −, +, o campo e o bipe esperam
  await marca(r.id, 0, 4);
  assert.match((await api('contarRecebimento', { id: r.id, n: 1, mais: -1 }, op.sessao)).erro, /entrando no Bling agora/);
  assert.match((await api('contarRecebimento', { id: r.id, n: 1, contado: 9 }, op.sessao)).erro, /entrando no Bling agora/);
  assert.match((await api('contarRecebimento', { id: r.id, codigo: '7898976428323' }, op.sessao)).erro, /entrando no Bling agora/);
  assert.match((await api('destravarRecebimento', { id: r.id, n: 1, entrou: false, conferi: true }, adm.sessao)).erro, /não está interrompido/);
  // parado há mais de 5 min: interrompido. Dar entrada não relança sozinho; só o admin, conferindo no Bling, destrava
  await marca(r.id, 6, 4);
  r = ok(await api('abrirRecebimento', { id: r.id }, adm.sessao)); assert.equal(r.itens[0].preso, true);
  assert.match((await api('contarRecebimento', { id: r.id, n: 1, contado: 3 }, op.sessao)).erro, /interrompida/);
  r = ok(await api('concluirRecebimento', { id: r.id }, adm.sessao));
  assert.equal(B.saldo[3], s3, 'não relança sozinho'); assert.ok(r.avisos.some(a => /Confira no Bling/.test(a)));
  assert.ok((await api('destravarRecebimento', { id: r.id, n: 1, entrou: false, conferi: true }, op.sessao)).erro, 'operador sem "direto" não destrava');
  assert.match((await api('destravarRecebimento', { id: r.id, n: 1, entrou: false }, adm.sessao)).erro, /Confira no Bling/);
  // não entrou: volta a poder dar entrada, e a entrada lança
  r = ok(await api('destravarRecebimento', { id: r.id, n: 1, entrou: false, conferi: true }, adm.sessao));
  assert.equal(r.itens[0].preso, false); assert.equal(r.itens[0].lancando, undefined);
  r = ok(await api('concluirRecebimento', { id: r.id }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO'); assert.equal(B.saldo[3], s3 + 4);
  // entrou: só registra (nada vai de novo para o Bling) e a nota fecha
  r = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000008041000008044', 804, [['C60', '7898976428323', 'CABO USB C 60W', 2]]) }, op.sessao));
  r = ok(await api('contarRecebimento', { id: r.id, n: 1, contado: 2 }, op.sessao));
  await marca(r.id, 6, 2);
  const n0 = B.lancamentos.length;
  r = ok(await api('destravarRecebimento', { id: r.id, n: 1, entrou: true, conferi: true }, adm.sessao));
  assert.equal(r.status, 'CONCLUIDO'); assert.equal(r.itens[0].entrou, 2); assert.equal(B.lancamentos.length, n0); assert.equal(B.saldo[3], s3 + 4);
  const mv = (await sql`select quantidade, status, obs from movimentos where tipo='ENTRADA' and obs like 'NF 804 %' order by id`);
  assert.equal(mv.length, 1); assert.equal(Number(mv[0].quantidade), 2); assert.equal(mv[0].status, 'OK'); assert.match(mv[0].obs, /interrompida/);
});
await t('bancada: lista com "Ver mais" (total) e busca por pedido ou cliente; a fila pendente vem sempre', async () => {
  const ins = (numero, cliente, status, horas) => sql`insert into impressoes(pedido_id, numero, cliente, usuario, link, bancada, status, criado_em)
    values(${'B' + numero}, ${numero}, ${cliente}, 'Teste', '', 2, ${status}, now() - make_interval(hours => ${horas}))`;
  await sql`delete from impressoes where bancada=2`;
  for (let i = 0; i < 35; i++) await ins(String(9000 + i), 'Cliente ' + i, 'IMPRESSA', 1);
  await ins('9100', 'Loja Antiga do Zé', 'IMPRESSA', 30);   // mais de 12 h: só pela busca
  await ins('9200', 'Pendente Velha', 'PENDENTE', 48);       // pendente sempre vem (é o que a bancada imprime)
  let f = ok(await api('filaImpressao', { bancada: 2 }, op.sessao));
  assert.equal(f.filter(x => x.na_lista).length, 30, '30 por vez'); assert.equal(f[0].total, 35, 'sabe quantas são ao todo');
  assert.ok(f.some(x => x.numero === '9200' && x.status === 'PENDENTE'), 'a pendente antiga vem para imprimir');
  f = ok(await api('filaImpressao', { bancada: 2, limite: 60 }, op.sessao)); assert.equal(f.filter(x => x.na_lista).length, 35, 'Ver mais');
  f = ok(await api('filaImpressao', { bancada: 2, busca: 'zé' }, op.sessao));
  assert.deepEqual(f.filter(x => x.na_lista).map(x => x.numero), ['9100'], 'acha pelo cliente, até 7 dias'); assert.equal(f[0].total, 1);
  f = ok(await api('filaImpressao', { bancada: 2, busca: '#9007' }, op.sessao)); assert.deepEqual(f.filter(x => x.na_lista).map(x => x.numero), ['9007'], 'acha pelo número');
  assert.ok(f.some(x => x.numero === '9200'), 'a busca não tira a pendente da fila de impressão');
  await sql`delete from impressoes where bancada=2 and pedido_id like 'B9%'`;
});
await t('brindes: SKU que não existe é recusado ao salvar; texto sem produto fica guardado até ser ligado', async () => {
  assert.match((await api('salvarBrindes', { lista: [{ texto: 'Espátula', codigo: 'NAOEXISTE-9', quantidade: 1 }] }, adm.sessao)).erro, /NAOEXISTE-9 não existe/);
  const antes = ok(await api('brindes', {}, adm.sessao));
  ok(await api('salvarBrindes', { lista: [...antes, { texto: 'Cabo extra', codigo: 'cb-1-cc', quantidade: 1 }] }, adm.sessao));
  assert.equal(ok(await api('brindes', {}, adm.sessao)).find(b => b.texto === 'Cabo extra').nome !== '', true, 'mostra o nome do produto do SKU');
  await sql`delete from brindes_sem_produto`;
  // dois pedidos com "Chaveiro" sem produto ligado (o mesmo pedido de novo não conta duas vezes)
  const tok = await cfg('TOKEN_EXTENSAO');
  for (const [ped, txt] of [['7001', 'Chaveiro + Cabo extra'], ['7002', 'Chaveiro + Cabo extra'], ['7002', 'Chaveiro']]) {
    const r = await (await http('GET', '?' + new URLSearchParams({ action: 'brinde', token: tok, pedido: ped, cliente: 'Cliente ' + ped, texto: txt }))).json();
    assert.deepEqual(r.semMapa, ['Chaveiro']);
  }
  const l = ok(await api('brindesSemProduto', {}, adm.sessao));
  assert.deepEqual(l.map(x => [x.texto, x.vezes, x.ultimoPedido]), [['Chaveiro', 2, '7002']]);
  ok(await api('salvarBrindes', { lista: [...ok(await api('brindes', {}, adm.sessao)), { texto: 'Chaveiro', codigo: 'PLAQUINHA', quantidade: 1 }] }, adm.sessao));
  assert.deepEqual(ok(await api('brindesSemProduto', {}, adm.sessao)), [], 'ligado: sai da lista');
  await sql`insert into brindes_sem_produto(chave, texto) values('ADESIVO', 'Adesivo')`;
  assert.deepEqual(ok(await api('esquecerBrindeSemProduto', { texto: 'adesivo' }, adm.sessao)), [], 'tirar da lista');
});
await t('históricos: cada linha diz quantas o período tem ao todo (mostrando N de M) e passa de 100 com "Ver mais"', async () => {
  const s = ok(await api('minhasSaidas', { limite: 1, periodo: '90' }, adm.sessao));
  const n = (await sql`select count(*)::int n from movimentos where tipo in ('SAIDA','BRINDE') and data > now() - interval '90 days'`)[0].n;
  assert.equal(s.length, Math.min(1, n)); if (n) assert.equal(Number(s[0].total_lista), n);
  const c = ok(await api('historicoContagens', { limite: 2, periodo: '90' }, adm.sessao)); if (c.length) assert.ok(c[0].total_lista >= c.length);
  const e = ok(await api('ultimosEstoque', { limite: 500, periodo: '90' }, adm.sessao)); if (e.length) assert.equal(Number(e[0].total_lista), e.length, 'limite acima de 100 vale');
});
await t('endereços, Comprar e ABC (03/12/2026): sem estoque fora do "faltam", volta ao lugar de antes, posições em lote, o que mudou, saldo não lido, ABC pelas vendas', async () => {
  const guardados = await sql`select * from produto_enderecos`, posAntes = await sql`select codigo, posicoes from enderecos`, ritAntes = await sql`select * from ritmo`;
  try {
    await sql`delete from produto_enderecos`;
    // sem estoque (saldo 0 no último cálculo do Comprar): fica na lista marcado, sem sugestão, e não conta no Início/Indicadores
    let l = ok(await api('semEndereco', {}, op.sessao)); assert.ok(l.length >= 2);
    const alvo = l[0], n0 = ok(await api('indicadores', { dias: 7 }, adm.sessao)).enderecos.produtosSemEndereco;
    await sql`delete from ritmo where produto_id=${alvo.id}`;
    await sql`insert into ritmo(produto_id, codigo, nome, q30, q90, q365, qsaz, por_dia, saldo, dias, caminho, atualizado) values(${alvo.id}, ${alvo.codigo}, 'x', 0, 0, 0, 0, 1, 0, 0, 0, now())`;
    l = ok(await api('semEndereco', {}, op.sessao));
    const a2 = l.find(p => p.id === alvo.id); assert.equal(a2.semEstoque, true); assert.equal(a2.sugestao, '', 'sem estoque: nada para guardar');
    assert.equal(ok(await api('indicadores', { dias: 7 }, adm.sessao)).enderecos.produtosSemEndereco, n0 - 1, 'não conta no número do Início/Indicadores');
    // voltou a ter estoque: sugere o lugar de onde saiu quando zerou (se está vazio)
    await sql`update ritmo set saldo=5 where produto_id=${alvo.id}`;
    const velho = (await sql`select codigo from enderecos order by rua desc, prof desc, nivel desc limit 1`)[0].codigo;
    await sql`insert into endereco_historico(usuario, acao, endereco, produto_id, codigo, nome, obs) values('Sistema', 'TIROU', ${velho}, ${alvo.id}, ${alvo.codigo}, 'x', 'saldo zerado no Bling')`;
    l = ok(await api('semEndereco', {}, op.sessao));
    const a3 = l.find(p => p.id === alvo.id); assert.equal(a3.semEstoque, false); assert.equal(a3.ultimo, velho); assert.equal(a3.sugestao, velho, 'volta ao lugar de antes');
    assert.equal(l.filter(p => p.sugestao === velho).length, 1, 'o lugar não é sugerido para outro');
    // dois que dividiam a prateleira e saíram quando zerou: só um ganha a volta ao lugar, o outro vai para um lugar livre
    const b2 = l.find(p => p.id !== alvo.id && !p.semEstoque);
    if (b2) { await sql`insert into endereco_historico(usuario, acao, endereco, produto_id, codigo, nome, obs) values('Sistema', 'TIROU', ${velho}, ${b2.id}, ${b2.codigo}, 'x', 'saldo zerado no Bling')`;
      l = ok(await api('semEndereco', {}, op.sessao)); assert.equal(l.find(p => p.id === b2.id).ultimo, velho);
      assert.equal(l.filter(p => p.sugestao === velho).length, 1, 'a mesma prateleira não é sugerida para os dois'); }
    // ocupado por outro: não sugere, mas ainda diz onde ficava
    const outro = l.find(p => p.id !== alvo.id); ok(await api('vincularEndereco', { produtoId: outro.id, endereco: velho }, adm.sessao));
    l = ok(await api('semEndereco', {}, op.sessao)); const a4 = l.find(p => p.id === alvo.id);
    assert.equal(a4.ultimo, velho); assert.notEqual(a4.sugestao, velho);
    await sql`delete from produto_enderecos`;

    // posições em lote: uma rua/nível inteiro; quem tem produto numa posição que sumiria fica como está; devolve as letras novas
    const rua = (await sql`select min(rua)::int r from enderecos`)[0].r;
    const doNivel = await sql`select codigo from enderecos where rua=${rua} and nivel=1 order by prof, lado`;
    assert.match((await api('posicoesEmLote', { rua, nivel: 1, posicoes: 4 }, op.sessao)).erro, /administrador|permiss/i);
    let r = ok(await api('posicoesEmLote', { rua, nivel: 1, posicoes: 4 }, adm.sessao));
    assert.equal(r.total, doNivel.length); assert.equal(r.alterados.length, doNivel.length);
    assert.deepEqual(r.novas[0].letras, ['C', 'D'], 'etiquetas novas: só C e D');
    assert.ok((await sql`select posicoes from enderecos where rua=${rua} and nivel=1`).every(e => e.posicoes === 4));
    const X = doNivel[0].codigo; ok(await api('vincularEndereco', { produtoId: alvo.id, endereco: X + 'D' }, adm.sessao));
    r = ok(await api('posicoesEmLote', { rua, nivel: 1, posicoes: 2 }, adm.sessao));
    assert.deepEqual(r.pulados.map(x => x.codigo), [X], 'com produto na D: fica como está'); assert.equal(r.novas.length, 0);
    assert.match((await api('posicoesEmLote', { rua, posicoes: 9 }, adm.sessao)).erro, /2 a 8/);

    // o que mudou: todas as mudanças do dia, de todos os endereços, com filtro por pessoa e tipo
    const h = ok(await api('historicoEndereco', { geral: true }, op.sessao));
    assert.ok(h.linhas.some(x => x.acao === 'POSICAO' && x.endereco === X), 'mudança de posição de hoje'); assert.ok(h.linhas.some(x => x.acao === 'GUARDOU'));
    assert.ok(h.pessoas.some(p => p.nome === adm.usuario.nome || p.n > 0));
    const hz = ok(await api('historicoEndereco', { geral: true, tipo: 'ZERADO' }, op.sessao)); assert.ok(hz.linhas.length && hz.linhas.every(x => /saldo zerado/.test(x.obs)));
    const hp = ok(await api('historicoEndereco', { geral: true, usuario: 'ninguém-com-esse-nome' }, op.sessao)); assert.equal(hp.linhas.length, 0);
    assert.match((await api('historicoEndereco', { geral: true, de: '2026-02-30', ate: '2026-03-01' }, op.sessao)).erro, /Datas inválidas/);
  } finally {
    await sql`delete from produto_enderecos`; for (const g of guardados) await sql`insert into produto_enderecos ${sql(g)}`;
    for (const e of posAntes) await sql`update enderecos set posicoes=${e.posicoes} where codigo=${e.codigo}`;
    await sql`delete from ritmo`; for (const x of ritAntes) await sql`insert into ritmo ${sql(x)}`;
  }

  // Comprar: saldo não lido no Bling não vira "comprar agora" nem entra na lista
  const c0 = ok(await api('vaiAcabar', {}, adm.sessao)), um = c0.produtos.find(x => x.porDia > 0);
  if (um) {
    await sql`update ritmo set saldo=null, dias=null where produto_id=${um.id}`;
    const c1 = ok(await api('vaiAcabar', {}, adm.sessao)), x = c1.produtos.find(y => y.id === um.id);
    assert.equal(x.status, 'semSaldo'); assert.equal(x.sugestao, 0); assert.equal(x.pedirAte, null);
    assert.equal(c1.comprarAgora, c1.produtos.filter(y => y.status === 'agora').length);
    await sql`delete from ritmo`; for (const y of ritAntes) await sql`insert into ritmo ${sql(y)}`;
  }
  // ABC pelas vendas do Bling (as mesmas do Comprar) quando o histórico cobre o período: filme aparece como a caixa, em caixas
  const ind = ok(await api('indicadores', { dias: 30 }, adm.sessao));
  if ((await sql`select count(*)::int n from vendas where lido and data >= current_date - 29`)[0].n) {
    assert.equal(ind.abcFonte, 'bling');
    const cx = ind.abc.find(x => x.codigo === 'CXCELHD50'); if (cx) assert.equal(cx.porCaixa, 50, 'filme em caixas de 50');
    assert.ok(!ind.abc.some(x => x.codigo === 'FPRCEL-HD'), 'o filme aparece pela caixa');
    const A = ind.abcResumo.A; assert.equal(A.perto + A.longe + A.sem, A.produtos);
  }
  const ini = await sql`select * from config where chave='RITMO_INICIO'`;
  await sql`delete from config where chave='RITMO_INICIO'`; // sem histórico completo: volta a contar o que o WMS separou
  assert.equal(ok(await api('indicadores', { dias: 30 }, adm.sessao)).abcFonte, 'wms');
  for (const x of ini) await sql`insert into config ${sql(x)}`;
});
await t('curva ABC (04/12/2026): A perto/longe pela distância andando da bancada (Rua 3) e "Trocar de lugar" com o lugar livre mais perto', async () => {
  const guardados = await sql`select * from produto_enderecos`, criados = [];
  try {
    await sql`delete from produto_enderecos`;
    // Rua 3 (a da bancada) na frente e um lugar bem longe (Rua 9, P6)
    for (const [codigo, rua, lado, prof, nivel] of [['R3-LA-P1-1', 3, 'LA', 1, 1], ['R3-LB-P1-1', 3, 'LB', 1, 1], ['R3-LA-P2-1', 3, 'LA', 2, 1], ['R9-LA-P6-1', 9, 'LA', 6, 1]]) {
      const r = await sql`insert into enderecos(codigo, rua, lado, prof, nivel) values(${codigo}, ${rua}, ${lado}, ${prof}, ${nivel}) on conflict (codigo) do nothing returning codigo`;
      if (r.length) criados.push(codigo); }
    let r = ok(await api('indicadores', { dias: 30 }, adm.sessao));
    const x = r.abc.find(y => y.classe === 'A'); assert.ok(x, 'algum produto A');
    const nEnd = (await sql`select count(*)::int n from enderecos`)[0].n; assert.ok(nEnd > r.abcResumo.A.produtos, 'mais lugares que produtos A');
    // o A que mais sai guardado lá no fundo da Rua 9: longe, e a lista sugere o lugar livre mais perto da bancada (Rua 3, P1)
    await sql`insert into produto_enderecos(produto_id, endereco, principal) values(${x.id}, 'R9-LA-P6-1', true)`;
    r = ok(await api('indicadores', { dias: 30 }, adm.sessao));
    let y = r.abc.find(z => z.id === x.id), A = r.abcResumo.A;
    assert.equal(y.endereco, 'R9-LA-P6-1'); assert.equal(typeof y.dist, 'number'); assert.equal(typeof A.limite, 'number');
    assert.ok(y.dist > A.limite, `longe: ${y.dist} m > ${A.limite} m`); assert.equal(y.longe, true); assert.equal(A.longe, 1); assert.equal(A.perto + A.longe + A.sem, A.produtos);
    const tr = r.trocar.find(z => z.id === x.id); assert.ok(tr, 'entra em "Trocar de lugar"');
    assert.equal(tr.endereco, 'R9-LA-P6-1'); assert.equal(tr.sugestao, 'R3-LA-P1-1', 'o lugar livre mais perto da bancada'); assert.ok(tr.distSugestao < tr.dist);
    assert.ok(tr.distSugestao <= A.limite, 'a sugestão fica dentro do "perto" (senão o produto continuaria longe)');
    // na frente da Rua 3: perto, fora da lista
    await sql`update produto_enderecos set endereco='R3-LA-P1-1' where produto_id=${x.id}`;
    r = ok(await api('indicadores', { dias: 30 }, adm.sessao)); y = r.abc.find(z => z.id === x.id);
    assert.equal(y.longe, false); assert.ok(y.dist <= r.abcResumo.A.limite); assert.equal(r.abcResumo.A.longe, 0); assert.equal(r.trocar.length, 0);
    // B e C nunca ficam "longe" (só os A importam)
    assert.ok(r.abc.filter(z => z.classe !== 'A').every(z => !z.longe));
  } finally {
    await sql`delete from produto_enderecos`; for (const g of guardados) await sql`insert into produto_enderecos ${sql(g)}`;
    for (const c of criados) await sql`delete from enderecos where codigo=${c}`;
  }
});
await t('históricos: procurar produto por nome ou SKU (sem acento, cada palavra) nas saídas e nas entradas/acertos', async () => {
  const nome = adm.usuario.nome;
  await sql`insert into movimentos(usuario, tipo, motivo, codigo, nome, quantidade, status) values
    (${nome}, 'SAIDA', 'Uso interno', 'ESPATULA-TST', 'ESPÁTULA ZÉBRICA AZUL', 1, 'OK'),
    (${nome}, 'SAIDA', 'Perda', 'ESPATULA-TST', 'ESPÁTULA ZÉBRICA AZUL', 2, 'OK'),
    (${nome}, 'SAIDA', 'Perda', 'OUTRO-TST', 'LENÇO QUÍNTUPLO', 1, 'OK'),
    (${nome}, 'ENTRADA', 'Compra', 'ESPATULA-TST', 'ESPÁTULA ZÉBRICA AZUL', 5, 'OK'),
    (${nome}, 'ACERTO', 'Inventário', 'OUTRO-TST', 'LENÇO QUÍNTUPLO', 1, 'OK')`;
  try {
    let h = ok(await api('minhasSaidas', { termo: 'espatula zebrica', limite: 50 }, adm.sessao));
    assert.equal(h.length, 2, 'acha sem acento'); assert.ok(h.every(x => x.codigo === 'ESPATULA-TST')); assert.equal(Number(h[0].total_lista), 2, '"mostrando N de M" conta só os achados');
    h = ok(await api('minhasSaidas', { termo: 'zebrica  AZUL', limite: 1 }, adm.sessao)); assert.equal(h.length, 1); assert.equal(Number(h[0].total_lista), 2, 'cada palavra; o total passa do limite');
    assert.equal(ok(await api('minhasSaidas', { termo: 'outro-tst', limite: 50 }, adm.sessao)).length, 1, 'pelo SKU');
    assert.equal(ok(await api('minhasSaidas', { termo: 'lenco quintuplo', limite: 50 }, adm.sessao)).length, 1, 'ç vira c');
    assert.equal(ok(await api('minhasSaidas', { termo: 'zebrica quíntuplo', limite: 50 }, adm.sessao)).length, 0, 'todas as palavras precisam aparecer');
    assert.equal(ok(await api('minhasSaidas', { termo: '100%_', limite: 50 }, adm.sessao)).length, 0, '% e _ são letras, não curinga');
    assert.ok(ok(await api('minhasSaidas', { termo: '', limite: 50 }, adm.sessao)).length >= 3, 'vazio = todas');
    const e = ok(await api('ultimosEstoque', { termo: 'ZÉBRICA', limite: 50 }, adm.sessao));
    assert.equal(e.length, 1); assert.equal(e[0].tipo, 'ENTRADA');
    assert.equal(ok(await api('ultimosEstoque', { termo: 'quintuplo', limite: 50, periodo: '7' }, adm.sessao))[0].tipo, 'ACERTO', 'com o período junto');
  } finally { await sql`delete from movimentos where codigo in ('ESPATULA-TST', 'OUTRO-TST')`; }
});
await t('Melhor Envio: validade do token pessoal; avisa 7 dias antes (Início, Integrações e uma notificação)', async () => {
  const hojeSP = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const dia = n => new Date(Date.parse(hojeSP + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
  const cron = async () => (await (await http('GET', '?action=cron&token=TOKEN-DO-CRON-0123456789')).json());
  await sql`insert into config(chave, valor) values('PROD_AUTO_DIA', ${hojeSP}) on conflict (chave) do update set valor=excluded.valor`;
  try {
    // sem data: como antes (sem aviso, sem "vence")
    ok(await api('salvarConfig', { meEmail: 'a@b.com', meToken: 'MEAT-0123456789abcdef' }, adm.sessao));
    let s = ok(await api('saude', {}, adm.sessao)); assert.equal(s.me.estado, 'ok'); assert.equal(s.me.vence, undefined); assert.equal(ok(await api('config', {}, adm.sessao)).meValidade, '');
    // datas recusadas
    assert.match((await api('salvarConfig', { meValidade: '2026-02-30' }, adm.sessao)).erro, /inválida/);
    assert.match((await api('salvarConfig', { meValidade: dia(-1) }, adm.sessao)).erro, /já passou/);
    assert.match((await api('salvarConfig', { meValidade: dia(2000) }, adm.sessao)).erro, /longe demais/);
    assert.match((await api('salvarConfig', { meValidade: dia(30) }, op.sessao)).erro, /administradores/);
    // token com validade de 40 dias: "vence em 40 dias", sem aviso
    ok(await api('salvarConfig', { meToken: 'MEAT-0123456789abcdef', meValidade: dia(40) }, adm.sessao));
    s = ok(await api('saude', {}, adm.sessao)); assert.equal(s.me.vence, dia(40)); assert.equal(s.me.venceEm, 40); assert.equal(s.me.vencendo, false);
    assert.equal(ok(await api('config', {}, adm.sessao)).meValidade, dia(40));
    // só a data (sem colar o token de novo): faltam 5 dias, avisa no Início e manda UMA notificação aos admins
    const { generateKeyPairSync, createPublicKey } = await import('node:crypto');
    const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
    B.fcmPublica = await crypto.subtle.importKey('spki', createPublicKey(privateKey).export({ type: 'spki', format: 'der' }), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    ok(await api('salvarConfig', { fcmConta: JSON.stringify({ type: 'service_account', project_id: 'wms-smart', client_email: 'fcm@wms-smart.iam.gserviceaccount.com', private_key: privateKey.export({ type: 'pkcs8', format: 'pem' }), token_uri: 'https://oauth2.googleapis.com/token' }) }, adm.sessao));
    ok(await api('registrarDispositivo', { token: 'TOKEN-CELULAR-ADMIN-abcdefghijkl' }, adm.sessao));
    await sql`delete from config where chave='SAUDE_AVISO'`;
    ok(await api('salvarConfig', { meValidade: dia(5) }, adm.sessao));
    s = ok(await api('saude', {}, adm.sessao)); assert.equal(s.me.estado, 'ok', 'ainda funciona'); assert.equal(s.me.venceEm, 5); assert.equal(s.me.vencendo, true);
    B.fcm = []; await cron(); await cron();
    const avisos = B.fcm.filter(m => /Melhor Envio vence em 5 dias/.test(m.notification.title));
    assert.equal(avisos.length, 1, 'uma notificação só: ' + JSON.stringify(B.fcm.map(m => m.notification)));
    // falha passageira do Melhor Envio perto de vencer: avisa a falha; quando volta, o aviso de validade não sai de novo (04/12/2026)
    await sql`insert into config(chave, valor) values('ME_FALHA', '{"desde":"2026-12-01T10:00:00Z","em":"2026-12-01T10:00:00Z","msg":"caiu","n":1}') on conflict (chave) do update set valor=excluded.valor`;
    B.fcm = []; await cron();
    assert.ok(B.fcm.some(m => /parou de responder/.test(m.notification.title)), 'avisa a falha: ' + JSON.stringify(B.fcm.map(m => m.notification)));
    await sql`delete from config where chave='ME_FALHA'`;
    B.fcm = []; await cron();
    assert.equal(B.fcm.filter(m => /vence/.test(m.notification.title)).length, 0, 'o aviso de validade não repete: ' + JSON.stringify(B.fcm.map(m => m.notification)));
    // token novo com data que já passou: recusa ANTES de gravar (o token novo não fica salvo junto com o erro)
    const acc0 = (await sql`select valor from config where chave='ME_ACCESS'`)[0].valor;
    assert.match((await api('salvarConfig', { meToken: 'MEAT-NOVO-0123456789abcdef', meValidade: dia(-3) }, adm.sessao)).erro, /já passou/);
    assert.equal((await sql`select valor from config where chave='ME_ACCESS'`)[0].valor, acc0, 'o token novo não foi gravado');
    assert.equal(ok(await api('config', {}, adm.sessao)).meValidade, dia(5), 'a data também não mudou');
    // token novo com a data nova: o aviso some
    ok(await api('salvarConfig', { meToken: 'MEAT-NOVO-0123456789abcdef', meValidade: dia(365) }, adm.sessao));
    s = ok(await api('saude', {}, adm.sessao)); assert.equal(s.me.vencendo, false); assert.equal(s.me.venceEm, 365);
    // token novo sem data: a data antiga não vale para ele
    ok(await api('salvarConfig', { meToken: 'MEAT-OUTRO-0123456789abcdef' }, adm.sessao));
    assert.equal(ok(await api('saude', {}, adm.sessao)).me.vence, undefined);
    // desconectar apaga a data; validade sem token pessoal é recusada
    ok(await api('salvarConfig', { meValidade: dia(10) }, adm.sessao));
    ok(await api('salvarConfig', { meDesconectar: true }, adm.sessao)); assert.equal(ok(await api('config', {}, adm.sessao)).meValidade, '');
    assert.match((await api('salvarConfig', { meValidade: dia(10) }, adm.sessao)).erro, /token pessoal/);
  } finally {
    ok(await api('salvarConfig', { meDesconectar: true, fcmDesligar: true }, adm.sessao));
    await sql`delete from dispositivos where token='TOKEN-CELULAR-ADMIN-abcdefghijkl'`; await sql`delete from config where chave in ('SAUDE_AVISO', 'ME_VALIDADE', 'ME_VENCE_AVISADO', 'ME_FALHA')`;
  }
});
await t('erro incerto do Bling (29/12/2026): lançou e respondeu 502, ou a conexão caiu: nada é lançado duas vezes', async () => {
  const cabo = await idDe('CB-1-CC');
  // saída do admin: o Bling baixa e responde 502
  let s0 = B.saldo[3]; B.cairDepois = 'http';
  const env = { produtoId: cabo, quantidade: 1, motivo: 'Uso interno', _envio: 'incerto-saida-1' };
  let r = await api('saida', env, adm.sessao);
  assert.equal(r.ok, false); assert.equal(r.incerto, true); assert.equal(B.saldo[3], s0 - 1, 'o Bling baixou uma vez');
  r = await api('saida', env, adm.sessao); // a tela repete com o mesmo código (ela guarda o código quando o erro é incerto)
  assert.equal(r.ok, false); assert.match(r.erro, /já foi tentado/); assert.equal(B.saldo[3], s0 - 1, 'repetir não baixa de novo');
  let er = ok(await api('errosMov', {}, adm.sessao)).find(x => x.codigo === 'CB-1-CC' && x.tipo === 'SAIDA' && x.incerto);
  assert.ok(er, 'aparece em Erros para resolver como incerto');
  assert.match((await api('tentarDeNovo', { id: er.id }, adm.sessao)).erro, /pode ter lançado/);
  ok(await api('resolverErro', { id: er.id }, adm.sessao));
  // entrada do admin: a conexão cai depois de o Bling lançar (o texto que o Deno dá)
  s0 = B.saldo[3]; B.cairDepois = 'rede';
  r = await api('entrada', { produtoId: cabo, quantidade: 2, motivo: 'Devolução de cliente', _envio: 'incerto-entrada-1' }, adm.sessao);
  assert.equal(r.incerto, true); assert.match(r.erro, /sem resposta/); assert.equal(B.saldo[3], s0 + 2);
  er = ok(await api('errosMov', {}, adm.sessao)).find(x => x.codigo === 'CB-1-CC' && x.tipo === 'ENTRADA' && x.incerto); assert.ok(er);
  ok(await api('resolverErro', { id: er.id }, adm.sessao));
  // aprovação de contagem: o Bling lança o ajuste e responde 502
  s0 = B.saldo[3];
  ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s0 - 2 }, adm.sessao));
  const c = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC'); assert.ok(c);
  B.cairDepois = 'http';
  r = await api('decidir', { id: c.id, aprovar: true }, adm.sessao);
  assert.equal(r.ok, false); assert.equal(r.incerto, true); assert.equal(B.saldo[3], s0 - 2, 'o ajuste entrou uma vez');
  assert.match((await api('decidir', { id: c.id, aprovar: true }, adm.sessao)).erro, /já foi decidida/, 'a contagem ficou aprovada: não dá para aprovar de novo');
  assert.equal(B.saldo[3], s0 - 2);
  er = ok(await api('errosMov', {}, adm.sessao)).find(x => x.ajuste && x.codigo === 'CB-1-CC');
  assert.ok(er, 'o ajuste incerto aparece em Erros para resolver'); assert.equal(er.tipo, 'SAIDA'); assert.equal(Number(er.quantidade), 2);
  ok(await api('resolverErro', { id: er.id }, adm.sessao));
  // aprovação que o Bling recusa (certo que não lançou): volta a esperar aprovação, sem ajuste gravado
  s0 = B.saldo[3];
  ok(await api('registrarContagem', { codigo: 'CB-1-CC', contado: s0 - 1 }, adm.sessao));
  const c2 = ok(await api('pendentes', {}, adm.sessao)).find(x => x.tipo === 'CONTAGEM' && x.codigo === 'CB-1-CC'); assert.ok(c2);
  B.falharEstoque = true; r = await api('decidir', { id: c2.id, aprovar: true }, adm.sessao); B.falharEstoque = false;
  assert.equal(r.ok, false); assert.ok(!r.incerto); assert.equal(B.saldo[3], s0);
  assert.ok(ok(await api('pendentes', {}, adm.sessao)).some(x => x.id === c2.id), 'a contagem volta a esperar aprovação');
  assert.equal((await sql`select count(*)::int n from movimentos where tipo='AJUSTE' and codigo='CB-1-CC' and status='LANCANDO'`)[0].n, 0);
  ok(await api('decidir', { id: c2.id, aprovar: false, obs: 'teste' }, adm.sessao));
  // brinde: o Bling baixa e responde 502; repetir não baixa de novo
  ok(await api('salvarBrindes', { lista: [{ texto: 'Plaquinha', codigo: 'PLAQUINHA', quantidade: 1 }] }, adm.sessao));
  const tok = await cfg('TOKEN_EXTENSAO'), s4 = B.saldo[4]; B.cairDepois = 'http';
  const qs = '?' + new URLSearchParams({ action: 'brinde', token: tok, pedido: '90001', cliente: 'Cliente Incerto', texto: '1x Plaquinha' });
  let b = await (await http('GET', qs)).json(); assert.equal(b.ok, false, JSON.stringify(b)); assert.equal(B.saldo[4], s4 - 1);
  b = await (await http('GET', qs)).json(); assert.equal(b.ok, false); assert.match(b.erro, /pode já ter baixado/); assert.equal(B.saldo[4], s4 - 1, 'repetir não baixa de novo');
  // recebimento: o item que deu erro incerto não entra de novo sozinho (fica interrompido: Entrou / Não entrou)
  const nfe = (chave, n, itens) => `<?xml version="1.0"?><nfeProc><NFe><infNFe Id="NFe${chave}" versao="4.00"><ide><nNF>${n}</nNF><serie>1</serie><dhEmi>2026-12-01T10:00:00-03:00</dhEmi><tpNF>1</tpNF></ide>
    <emit><CNPJ>11222333000144</CNPJ><xNome>FORNECEDOR &amp; CIA</xNome><enderEmit><UF>SP</UF></enderEmit></emit><dest><CNPJ>99888777000166</CNPJ><xNome>SMART</xNome></dest>
    ${itens.map((x, i) => `<det nItem="${i + 1}"><prod><cProd>${x[0]}</cProd><cEAN>${x[1]}</cEAN><xProd>${x[2]}</xProd><uCom>UN</uCom><qCom>${x[3]}.0000</qCom></prod></det>`).join('')}
    <total><ICMSTot><vNF>50.00</vNF></ICMSTot></total></infNFe></NFe></nfeProc>`;
  let rc = ok(await api('novoRecebimento', { xml: nfe('35261211222333000144550010000009011000009011', 901, [['C60', '7898976428323', 'CABO USB C 60W', 2]]) }, adm.sessao));
  rc = ok(await api('contarRecebimento', { id: rc.id, n: 1, contado: 2 }, adm.sessao));
  s0 = B.saldo[3]; B.cairDepois = 'http';
  rc = ok(await api('concluirRecebimento', { id: rc.id }, adm.sessao));
  assert.equal(B.saldo[3], s0 + 2);
  rc = ok(await api('concluirRecebimento', { id: rc.id }, adm.sessao));
  assert.equal(B.saldo[3], s0 + 2, 'repetir não lança o item de novo');
  assert.equal(rc.itens[0].preso, true, 'o item fica interrompido, esperando "Entrou no Bling" / "Não entrou"');
});
console.log('\nTodos os testes passaram. Chamadas ao Bling simulado:', B.calls);
await sql.end();

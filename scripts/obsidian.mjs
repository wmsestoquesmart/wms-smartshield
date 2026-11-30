// Monta (ou atualiza) o mapa do WMS no Obsidian: uma pasta "WMS Smart Shield" dentro do cofre, com
//  - "Mapa do WMS" (nota índice) e "Mapa do WMS.canvas" (mapa visual);
//  - uma nota por tela, integração e tabela do banco, ligadas entre si com [[links]];
//  - cópias do manual, da documentação técnica e das decisões (docs/), para ler e buscar no Obsidian.
// Uso: node scripts/obsidian.mjs [caminho do cofre]   (sem caminho: o 1º cofre do Obsidian deste computador)
// A pasta "WMS Smart Shield" é refeita a cada vez: notas suas, escreva FORA dela.
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { fileURLToPath } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function cofre() {
  if (process.argv[2]) return process.argv[2];
  const cfg = path.join(process.env.APPDATA || path.join(os.homedir(), '.config'), 'obsidian', 'obsidian.json');
  const v = Object.values(JSON.parse(fs.readFileSync(cfg, 'utf8')).vaults || {});
  if (!v.length) throw new Error('Nenhum cofre do Obsidian encontrado. Passe o caminho: node scripts/obsidian.mjs "C:\\...\\Meu cofre"');
  return (v.find(x => x.open) || v[0]).path;
}
const VAULT = cofre(), BASE = 'WMS Smart Shield', DEST = path.join(VAULT, BASE);

// ------------------------------------------------------------------ o que existe no WMS
const TELAS = [
  { n: 'Início', quem: 'todos', o: 'Painel do dia: pedidos para separar, aprovações, contagem de hoje e últimas movimentações. O admin vê também "comprar agora".', t: ['separacoes', 'movimentos', 'contagens'], i: [], m: '01-primeiros-passos' },
  { n: 'Separação', quem: 'todos', o: 'Lista dos pedidos do Bling a separar (atualiza sozinha), filtro por transportadora, lote (vários pedidos numa viagem) e separados das últimas 24 h.', t: ['separacoes'], i: ['Bling', 'Supabase (cron)'], m: '02-separacao-e-expedicao', d: ['0008-separacao-pela-etiqueta-do-endereco', '0009-expedicao-pelo-celular'] },
  { n: 'Separar pedido', quem: 'todos', o: 'Um pedido (ou lote) com a rota no mapa: bipa a etiqueta do endereço e confirma a quantidade de cada linha. Mostra a caixa de envio em 3D.', t: ['separacoes', 'produto_enderecos', 'endereco_historico'], i: [], m: '02-separacao-e-expedicao', l: ['Caixa de envio 3D'] },
  { n: 'Conferir na bancada', quem: 'todos', o: 'Bipa cada produto, confirma o brinde da planilha e conclui: muda a situação no Bling, pede etiqueta e DANFE, baixa o brinde e marca PEDIDO PRONTO. Mostra o que deu certo em cada parte.', t: ['separacoes', 'impressoes', 'movimentos', 'envios'], i: ['Bling', 'Melhor Envio', 'Planilha PEDIDOS'], m: '02-separacao-e-expedicao', d: ['0012-mesma-caixa', '0015-protecoes-contra-lancamento-em-dobro'], l: ['Bancada (impressão)', 'Caixa de envio 3D'] },
  { n: 'Bancada (impressão)', quem: 'PC da bancada', o: 'Imprime a fila de etiquetas de envio e DANFE simplificadas (PDF e ZPL da Shopee). Cada etiqueta é reservada pelo PC que imprime.', t: ['impressoes'], i: ['Bling', 'Melhor Envio'], m: '02-separacao-e-expedicao' },
  { n: 'Caixa de envio 3D', quem: 'todos', o: 'Escolhe a menor caixa (11 a 55) onde cabe o pedido e mostra a montagem passo a passo; dá para ver o pedido nas outras caixas e o que ficaria de fora.', t: ['medidas'], i: ['Extensão do Chrome'], m: '02-separacao-e-expedicao' },
  { n: 'Recebimento', quem: 'todos (dar entrada: admin)', o: 'Lê o XML da nota do fornecedor, confere o que chegou (falta/sobra), sugere onde guardar e dá entrada no Bling da quantidade contada.', t: ['recebimentos', 'fornecedor_itens', 'movimentos', 'produto_enderecos'], i: ['Bling'], m: '06-recebimento' },
  { n: 'Saída rápida', quem: 'todos (operador vai para aprovação)', o: 'Saída sem nota no Bling: uso interno, perda, demonstração, brinde avulso. Mostra quanto está livre no Bling.', t: ['movimentos'], i: ['Bling'], m: '03-estoque-no-dia-a-dia', d: ['0004-operador-nao-lanca-direto', '0006-lancamentos-com-valor-zero'] },
  { n: 'Entrada e saldo', quem: 'admin', o: 'Entrada no Bling (compra, devolução…) e acerto de saldo, que lança só a diferença.', t: ['movimentos'], i: ['Bling'], m: '03-estoque-no-dia-a-dia' },
  { n: 'Contagem do dia', quem: 'todos', o: 'Contagem cíclica cega: N produtos por dia, na ordem do caminho. Toda diferença vai para Aprovações.', t: ['contagens', 'produtos'], i: ['Bling'], m: '04-contagem-e-aprovacoes', d: ['0005-contagem-cega-e-aprovacao'] },
  { n: 'Aprovações', quem: 'admin (ou quem tem permissão)', o: 'Diferenças de contagem e saídas/entradas de operadores esperando um administrador. Aprovar lança no Bling.', t: ['contagens', 'movimentos'], i: ['Bling'], m: '04-contagem-e-aprovacoes' },
  { n: 'Endereços', quem: 'todos (criar e etiquetas: admin)', o: 'Onde fica cada produto, guardar e tirar, mapa das ruas, produtos sem endereço e etiquetas Code 128 das prateleiras.', t: ['enderecos', 'produto_enderecos', 'endereco_historico'], i: [], m: '05-enderecos', d: ['0007-enderecamento'] },
  { n: 'Produtos', quem: 'todos', o: 'Lista dos produtos com o saldo do Bling (só para quem pode ver o saldo), endereço e "Corrigir quantidade", que vira contagem.', t: ['produtos', 'contagens', 'medidas'], i: ['Bling'], m: '03-estoque-no-dia-a-dia', d: ['0013-produto-principal', '0014-filme-sempre-em-caixa'] },
  { n: 'Comprar', quem: 'admin', o: 'Agente de compra: ritmo de saída de 12 meses, o que está a caminho, quando pedir e quanto (fornecedor na China, ~7 meses).', t: ['vendas', 'ritmo'], i: ['Bling', 'Supabase (cron)'], m: '07-comprar-e-indicadores' },
  { n: 'Indicadores', quem: 'admin', o: 'Pedidos por dia de trabalho, tempo médio, contagens certas, endereços ocupados, curva ABC e saídas sem nota.', t: ['separacoes', 'contagens', 'movimentos', 'endereco_historico'], i: [], m: '07-comprar-e-indicadores' },
  { n: 'Administração', quem: 'admin', o: 'Integrações (Bling, Melhor Envio, extensão) e Usuários com as permissões de cada um.', t: ['usuarios', 'config', 'oauth_states'], i: ['Bling', 'Melhor Envio', 'Extensão do Chrome'], m: '08-administracao' },
  { n: 'Ajustes', quem: 'admin', o: 'Engrenagem no título de cada tela: Separação (situações, bancada, brindes), Contagem (produtos por dia), Produtos (sincronizar, ligar/desligar, medidas) e Comprar (prazos).', t: ['config', 'brindes', 'medidas', 'produtos'], i: ['Bling', 'Firebase'], m: '08-administracao' },
  { n: 'Configurações', quem: 'todos', o: 'Tema, cor dos botões, bancada deste aparelho, notificações e baixar o app.', t: ['dispositivos'], i: ['App Android', 'Firebase'], m: '01-primeiros-passos' },
];
const INTEG = [
  { n: 'Bling', o: 'ERP e estoque oficial (API v3). O WMS lê produtos, saldos e pedidos e lança entradas e saídas (sempre com valor zero).', d: ['0001-bling-e-o-estoque-oficial', '0006-lancamentos-com-valor-zero'] },
  { n: 'Supabase (função wms)', o: 'Servidor do WMS: uma Edge Function (core.js + wrapper.ts) na região us-east-1, plano gratuito.', d: ['0002-supabase-e-vercel', '0003-core-sem-dependencia-de-plataforma'] },
  { n: 'Supabase (banco)', o: 'Postgres com RLS ligado e sem políticas: só a função lê e grava. Backup semanal pelo GitHub.' },
  { n: 'Supabase (cron)', o: 'A cada 2 min busca os pedidos no Bling, avisa pedido novo, carrega o histórico do Comprar e faz a limpeza diária.' },
  { n: 'Vercel', o: 'Publica a tela (index.html) a cada push na main.', d: ['0002-supabase-e-vercel'] },
  { n: 'GitHub', o: 'Código, app Android (Actions monta o APK) e backup semanal do banco (Actions).' },
  { n: 'Melhor Envio', o: 'Etiquetas de Azul, Latam e outras compradas no Melhor Envio (token pessoal).', d: ['0011-melhor-envio-por-token-pessoal'] },
  { n: 'Firebase', o: 'Notificação de pedido novo e de pedido atrasado nos celulares com o app.' },
  { n: 'Planilha PEDIDOS', o: 'Planilha Google com a fase de cada pedido, brindes e forma de envio (Apps Script).' },
  { n: 'Extensão do Chrome', o: 'Calculadora de caixa no Checkout do Bling: caixa em 3D, brinde, trava de pedido não separado. O cálculo de caixa é o mesmo da tela.' },
  { n: 'App Android', o: 'App WMS (Capacitor) que abre a tela da Vercel, com câmera e notificações; atualiza sozinho.', d: ['0010-app-android-capacitor'] },
];
const LIGA = { 'Supabase (função wms)': ['Bling', 'Supabase (banco)', 'Melhor Envio', 'Firebase', 'Planilha PEDIDOS'], 'Supabase (cron)': ['Supabase (função wms)'], 'Vercel': ['Supabase (função wms)'], 'App Android': ['Vercel'], 'GitHub': ['Vercel', 'App Android', 'Supabase (banco)'], 'Extensão do Chrome': ['Supabase (função wms)', 'Planilha PEDIDOS', 'Bling'] };
const TABELAS = {
  usuarios: 'Pessoas, PIN (com hash), admin e permissões.', sessoes: 'Sessões abertas (6 h sem uso).', tentativas: 'Erros de PIN e bloqueio que cresce.',
  produtos: 'Cópia dos produtos do Bling (nome, SKU, GTIN, kit, ligado no WMS). O saldo NÃO fica aqui.', movimentos: 'Saídas, entradas, acertos, ajustes e brindes (com status e ids do Bling).',
  contagens: 'Contagens (pendente, aprovada, recusada, substituída).', brindes: 'Texto do brinde → SKU.', config: 'Configurações e tokens (Bling, Melhor Envio, Firebase).',
  enderecos: 'Endereços das prateleiras (rua, lado, profundidade, nível).', produto_enderecos: 'Qual produto fica em qual endereço, metade A/B e quantidade.',
  separacoes: 'Pedidos a separar: linhas, o que já foi separado, quem, quando, conferência e transportadora.', impressoes: 'Fila de etiquetas e DANFEs de cada bancada.',
  endereco_historico: 'Tudo o que entrou e saiu de cada endereço.', oauth_states: 'Retorno da autorização do Bling e do Melhor Envio.', recebimentos: 'Notas de fornecedor e a conferência de cada item.',
  fornecedor_itens: 'Código do fornecedor → produto (o WMS aprende).', dispositivos: 'Celulares que recebem notificação.', vendas: 'Pedidos de venda dos últimos 12 meses (para o Comprar).',
  ritmo: 'Ritmo de saída e dias de estoque por produto.', medidas: 'Medidas e peso cadastrados no WMS (caixa 3D).', envios: 'Envio único: evita lançar em dobro quando a internet cai.',
};

// ------------------------------------------------------------------ escrever
const arq = (rel, txt) => { const f = path.join(DEST, rel); fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, txt, 'utf8'); };
const L = n => `[[${n}]]`;
const decNome = f => f.replace(/\.md$/, '');
const titulo = f => { const t = fs.readFileSync(f, 'utf8').match(/^#\s+(.+)$/m); return t ? t[1].trim() : path.basename(f, '.md'); };

fs.rmSync(DEST, { recursive: true, force: true }); fs.mkdirSync(DEST, { recursive: true });

// cópias da documentação (links relativos continuam funcionando)
for (const [de, para] of [['docs/manual', 'Manual'], ['docs/tecnico', 'Técnico'], ['docs/decisoes', 'Decisões']]) {
  for (const f of fs.readdirSync(path.join(RAIZ, de)).filter(x => x.endsWith('.md'))) arq(path.join(para, f), fs.readFileSync(path.join(RAIZ, de, f), 'utf8'));
}
// as regras completas ficam num arquivo local (fora do repositório); entram no cofre só se existir
const REGRAS = path.join(RAIZ, 'CLAUDE.md'), temRegras = fs.existsSync(REGRAS);
if (temRegras) arq('Regras do projeto.md', fs.readFileSync(REGRAS, 'utf8'));
const MAN = Object.fromEntries(fs.readdirSync(path.join(RAIZ, 'docs/manual')).filter(x => x.endsWith('.md')).map(f => [decNome(f), titulo(path.join(RAIZ, 'docs/manual', f))]));
const DEC = Object.fromEntries(fs.readdirSync(path.join(RAIZ, 'docs/decisoes')).filter(x => /^\d{4}/.test(x)).map(f => [decNome(f), titulo(path.join(RAIZ, 'docs/decisoes', f))]));

const usaTab = {}, usaInt = {};
for (const t of TELAS) { (t.t || []).forEach(x => (usaTab[x] = usaTab[x] || []).push(t.n)); (t.i || []).forEach(x => (usaInt[x] = usaInt[x] || []).push(t.n)); }
const linhaLista = (tit, l) => l && l.length ? `\n## ${tit}\n${l.map(x => `- ${x}`).join('\n')}\n` : '';
for (const t of TELAS) arq(`Telas/${t.n}.md`, `---\ntipo: tela\nquem: ${t.quem}\ntags: [wms/tela]\n---\n# ${t.n}\n\n${t.o}\n\n**Quem usa:** ${t.quem}\n`
  + linhaLista('Dados (tabelas)', (t.t || []).map(x => L(x)))
  + linhaLista('Fala com', (t.i || []).map(L))
  + linhaLista('Ligado a', (t.l || []).map(L))
  + linhaLista('Decisões', (t.d || []).map(d => `[[${d}|${DEC[d] || d}]]`))
  + `\n## Manual\n- [[${t.m}|${MAN[t.m] || t.m}]]\n\n← ${L('Mapa do WMS')}\n`);
for (const x of INTEG) arq(`Integrações/${x.n}.md`, `---\ntipo: integração\ntags: [wms/integracao]\n---\n# ${x.n}\n\n${x.o}\n`
  + linhaLista('Telas que usam', (usaInt[x.n] || []).map(L))
  + linhaLista('Fala com', (LIGA[x.n] || []).map(L))
  + linhaLista('Decisões', (x.d || []).map(d => `[[${d}|${DEC[d] || d}]]`)) + `\n← ${L('Mapa do WMS')}\n`);
for (const [tb, o] of Object.entries(TABELAS)) arq(`Banco/${tb}.md`, `---\ntipo: tabela\ntags: [wms/banco]\n---\n# ${tb}\n\n${o}\n`
  + linhaLista('Usada por', (usaTab[tb] || []).map(L)) + `\nFica no ${L('Supabase (banco)')}. Detalhes: [[banco|Banco (técnico)]].\n\n← ${L('Mapa do WMS')}\n`);

arq('Mapa do WMS.md', `---\ntags: [wms]\n---\n# Mapa do WMS Smart Shield\n\nGerado de \`docs/\` e do código em ${new Date().toLocaleString('pt-BR')}. Para atualizar: \`node scripts/obsidian.mjs\` no projeto. Abra também o **[[Mapa do WMS.canvas|mapa visual]]** e a visão de grafo.\n\n**Como funciona:** o ${L('Bling')} é o estoque oficial. A tela (${L('Vercel')}, no navegador e no ${L('App Android')}) fala com o servidor (${L('Supabase (função wms)')}), que guarda tudo do WMS no ${L('Supabase (banco)')} e lança entradas e saídas no Bling.\n`
  + `\n## Telas\n${TELAS.map(t => `- ${L(t.n)}: ${t.o.split('.')[0]}.`).join('\n')}\n`
  + `\n## Integrações\n${INTEG.map(x => `- ${L(x.n)}`).join('\n')}\n`
  + `\n## Banco\n${Object.keys(TABELAS).map(L).join(' · ')}\n`
  + `\n## Manual da equipe\n${Object.entries(MAN).map(([f, t]) => `- [[${f}|${t}]]`).join('\n')}\n`
  + `\n## Decisões\n${Object.entries(DEC).map(([f, t]) => `- [[${f}|${t}]]`).join('\n')}\n`
  + `\n## Técnico\n- [[arquitetura|Arquitetura]] · [[api|API]] · [[banco|Banco]] · [[integracoes|Integrações]] · [[publicar-e-testar|Publicar e testar]]${temRegras ? '\n- [[Regras do projeto]]' : ''}\n`);

// ------------------------------------------------------------------ mapa visual (Canvas)
const nodes = [], edges = [], W = 260, H = 70, GAP = 18;
const grupo = (id, label, x, y, w, h, color) => nodes.push({ id, type: 'group', label, x, y, width: w, height: h, color });
const nota = (id, file, x, y, color) => nodes.push({ id, type: 'file', file: `${BASE}/${file}`, x, y, width: W, height: H, color });
const col = (lista, x0, y0, cols) => lista.map((v, i) => ({ v, x: x0 + (i % cols) * (W + GAP), y: y0 + Math.floor(i / cols) * (H + GAP) }));
const id = s => 'n' + Buffer.from(s).toString('hex').slice(0, 24);
// centro: tela → servidor → Bling; esquerda: telas; direita: integrações; embaixo: banco; topo: manual e decisões
const tl = col(TELAS, 0, 0, 3), gh = (n, c) => Math.ceil(n / c) * (H + GAP) + 40;
grupo('gTelas', 'Telas', -30, -50, 3 * (W + GAP) + 40, gh(TELAS.length, 3) + 20, '4');
tl.forEach(({ v, x, y }) => nota(id('t' + v.n), `Telas/${v.n}.md`, x, y));
const ix = 3 * (W + GAP) + 120, il = col(INTEG, ix, 0, 2);
grupo('gInt', 'Integrações', ix - 30, -50, 2 * (W + GAP) + 40, gh(INTEG.length, 2) + 20, '5');
il.forEach(({ v, x, y }) => nota(id('i' + v.n), `Integrações/${v.n}.md`, x, y, v.n === 'Bling' ? '1' : undefined));
const by = gh(TELAS.length, 3) + 120, bl = col(Object.keys(TABELAS), 0, by, 5);
grupo('gBanco', 'Banco (Supabase)', -30, by - 50, 5 * (W + GAP) + 40, gh(Object.keys(TABELAS).length, 5) + 20, '6');
bl.forEach(({ v, x, y }) => nota(id('b' + v), `Banco/${v}.md`, x, y));
const my = -60 - gh(Math.max(Object.keys(MAN).length, Object.keys(DEC).length), 2) - 80;
grupo('gMan', 'Manual da equipe', -30, my - 50, 2 * (W + GAP) + 40, gh(Object.keys(MAN).length, 2) + 20, '3');
col(Object.keys(MAN), 0, my, 2).forEach(({ v, x, y }) => nota(id('m' + v), `Manual/${v}.md`, x, y));
const dx = 2 * (W + GAP) + 90;
grupo('gDec', 'Decisões', dx - 30, my - 50, 3 * (W + GAP) + 40, gh(Object.keys(DEC).length, 3) + 20, '2');
col(Object.keys(DEC), dx, my, 3).forEach(({ v, x, y }) => nota(id('d' + v), `Decisões/${v}.md`, x, y));
nodes.push({ id: 'centro', type: 'file', file: `${BASE}/Mapa do WMS.md`, x: ix + 2 * (W + GAP) + 80, y: -50, width: 360, height: 420, color: '1' });
let e = 0; const liga = (a, b, label) => edges.push({ id: 'e' + (e++), fromNode: a, toNode: b, fromSide: 'right', toSide: 'left', ...(label ? { label } : {}) });
TELAS.forEach(t => (t.i || []).forEach(i => liga(id('t' + t.n), id('i' + i))));
Object.entries(LIGA).forEach(([a, bs]) => bs.forEach(b => liga(id('i' + a), id('i' + b))));
arq('Mapa do WMS.canvas', JSON.stringify({ nodes, edges }, null, 1));

console.log(`Mapa do WMS gravado em: ${DEST}`);
console.log(`${TELAS.length} telas, ${INTEG.length} integrações, ${Object.keys(TABELAS).length} tabelas, ${Object.keys(MAN).length} páginas do manual, ${Object.keys(DEC).length} decisões.`);

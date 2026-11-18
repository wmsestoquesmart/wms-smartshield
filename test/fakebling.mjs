// ----------------------------------------------------------------- Bling falso
export const B = {
  produtos: {
    1: { id: 1, codigo: 'CXCELHD50', nome: 'CAIXA DE PELÍCULA PARA CELULAR TRANSPARENTE 50UN', formato: 'E', situacao: 'A', preco: 307, estrutura: { tipoEstoque: 'V', componentes: [{ produto: { id: 2 }, quantidade: 50 }] } },
    2: { id: 2, codigo: 'FPRCEL-HD', nome: 'FILME PARA RECORTE - CELULAR TIPO:TRANSPARENTE', formato: 'S', situacao: 'A', preco: 6.5, gtin: '7898996378868', fornecedor: { precoCusto: 2.1 } },
    3: { id: 3, codigo: 'CB-1-CC', nome: 'CABO USB-C 60W 1 METRO', formato: 'S', situacao: 'A', preco: 25.51, gtin: '7898976428323' },
    4: { id: 4, codigo: 'PLAQUINHA', nome: 'PLAQUINHA SMART SHIELD', formato: 'S', situacao: 'A', preco: 5 },
    6: { id: 6, codigo: '', nome: 'FILME MACBOOK SEM SKU', formato: 'S', situacao: 'A', preco: 30 },
    5: { id: 5, codigo: 'LIMPATELA250', nome: 'LIMPA TELAS 250ML', formato: 'S', situacao: 'A', preco: 13.2, gtin: '2504283241498' },
  },
  saldo: { 2: 23630, 3: 21, 4: 300, 5: 125 }, lancamentos: [], calls: 0, falharEstoque: false,
  semPermissaoPedidos: false, semPermissaoSituacoes: false,
  // pedidos de venda: situação 6 = Em aberto, 15 = Em andamento, 9 = Atendido
  pedidos: {
    501: { id: 501, numero: 1001, numeroLoja: 'ML-77', data: '2026-11-16', contato: { nome: 'Loja do João' }, situacao: { id: 6 },
      itens: [{ codigo: 'CXCELHD50', descricao: 'CAIXA DE PELÍCULA 50UN', quantidade: 1, produto: { id: 1 } }, { codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }] },
    502: { id: 502, numero: 1002, numeroLoja: '', data: '2026-11-16', contato: { nome: 'Cell Center' }, situacao: { id: 6 },
      itens: [{ codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] },
    504: { id: 504, numero: 1004, numeroLoja: '', data: '2026-11-16', contato: { nome: 'Kit guardado' }, situacao: { id: 0 },
      itens: [{ codigo: 'CXCELHD50', descricao: 'CAIXA DE PELÍCULA 50UN', quantidade: 2, produto: { id: 1 } }] },
    507: { id: 507, numero: 1007, numeroLoja: '', data: '2026-11-17', contato: { nome: 'Lote A' }, situacao: { id: 15 },
      itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] },
    508: { id: 508, numero: 1008, numeroLoja: '', data: '2026-11-17', contato: { nome: 'Lote B' }, situacao: { id: 15 },
      itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 3, produto: { id: 3 } }, { codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] },
    503: { id: 503, numero: 1003, numeroLoja: '', data: '2026-11-15', contato: { nome: 'Já atendido' }, situacao: { id: 9 }, itens: [] },
  },
};
const R = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
export async function fakeFetch(url, opt = {}) {
  B.calls++;
  const h = opt.headers || {};
  if (url.endsWith('/oauth/token')) {
    if (!(h.Authorization || '').startsWith('Basic ')) return R(401, { error: { description: 'sem basic' } });
    if (atob(h.Authorization.slice(6)) !== 'CID:SEC') return R(401, { error: { description: 'credencial' } });
    return R(200, { access_token: 'AT' + B.calls, refresh_token: 'RT' + B.calls, expires_in: 21600 });
  }
  // fora do Bling: arquivo da etiqueta e a planilha PEDIDOS (Apps Script)
  if (url.startsWith('https://etq.example/')) return new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  if (url.startsWith('https://planilha.example/')) {
    const u = new URL(url), nome = u.searchParams.get('nome'), acao = u.searchParams.get('action');
    if (u.searchParams.get('token') !== 'TKP') return R(200, { ok: false, erro: 'Token inválido.' });
    (B.planilha = B.planilha || []).push(acao + ':' + nome);
    if (acao === 'lookup') return R(200, { ok: true, linhas: nome === 'Loja do João' ? [{ linha: 5, nome, brindes: '2x limpa telas', envio: 'SEDEX' }] : [] });
    if (acao === 'done') return R(200, { ok: true, atualizadas: nome === 'Loja do João' ? [5] : [] });
  }
  if (!(h.Authorization || '').startsWith('Bearer AT')) return R(401, { error: { description: 'token' } });
  const path = url.replace('https://api.bling.com.br/Api/v3', ''), m = (opt.method || 'GET').toLowerCase();
  if (m === 'get' && path.startsWith('/depositos')) return R(200, { data: [{ id: 8, padrao: false }, { id: 9, padrao: true }] });
  if (m === 'get' && path.startsWith('/produtos?')) {
    const pg = Number((path.match(/pagina=(\d+)/) || [])[1] || 1);
    return R(200, { data: pg === 1 ? Object.values(B.produtos).map(p => ({ id: p.id, codigo: p.codigo })) : [] });
  }
  let mm;
  if (m === 'get' && (path.startsWith('/pedidos/vendas') || path.startsWith('/situacoes')) && B.semPermissaoPedidos) return R(403, { error: { description: 'insufficient_scope' } });
  if (m === 'get' && path.startsWith('/situacoes') && B.semPermissaoSituacoes) return R(403, { error: { description: 'insufficient_scope' } });
  if (m === 'get' && path === '/situacoes/modulos') return R(200, { data: [{ id: 98310, nome: 'Vendas' }, { id: 98311, nome: 'Compras' }] });
  if (m === 'get' && path === '/situacoes/modulos/98310') return R(200, { data: [{ id: 6, nome: 'Em aberto', cor: '#E9DC40' }, { id: 15, nome: 'Em andamento', cor: '#3FB57A' }, { id: 9, nome: 'Atendido', cor: '#3FB57A' }] });
  if (m === 'get' && path.startsWith('/pedidos/vendas?')) {
    B.ultimaListaPedidos = path; (B.listasPedidos = B.listasPedidos || []).push(path);
    const sits = [...path.matchAll(/idsSituacoes\[\]=(\d+)/g)].map(x => +x[1]);
    return R(200, { data: Object.values(B.pedidos).filter(p => !sits.length || sits.includes(p.situacao.id)).map(p => ({ id: p.id, numero: p.numero, situacao: p.situacao })) });
  }
  if (m === 'patch' && (mm = path.match(/^\/pedidos\/vendas\/(\d+)\/situacoes\/(\d+)$/))) { if (B.pedidos[mm[1]]) B.pedidos[mm[1]].situacao = { id: +mm[2] }; return new Response(null, { status: 204 }); }
  if (m === 'get' && path.startsWith('/logisticas/etiquetas')) {
    if (B.semEscopoLogistica) return R(403, { error: { description: 'insufficient_scope' } });
    const id = (path.match(/idsVendas\[\]=(\d+)/) || [])[1];
    return R(200, { data: [{ id: +id, link: 'https://etq.example/' + id + '.pdf', observacao: '' }] });
  }
  if (m === 'get' && (mm = path.match(/^\/pedidos\/vendas\/(\d+)$/))) return B.pedidos[mm[1]] ? R(200, { data: B.pedidos[mm[1]] }) : R(404, { error: { description: 'pedido' } });
  if (m === 'get' && (mm = path.match(/^\/produtos\/(\d+)$/))) return R(200, { data: B.produtos[mm[1]] });
  if (m === 'get' && path.startsWith('/estoques/saldos')) {
    const ids = [...path.matchAll(/idsProdutos\[\]=(\d+)/g)].map(x => x[1]);
    return R(200, { data: ids.map(id => ({ produto: { id: +id }, saldoFisicoTotal: B.saldo[id] || 0, depositos: [{ id: 9, saldoFisico: B.saldo[id] || 0 }] })) });
  }
  if (m === 'post' && path === '/estoques') {
    if (B.falharEstoque) return R(400, { error: { description: 'Saldo insuficiente', fields: [{ msg: 'quantidade' }] } });
    const b = JSON.parse(opt.body), p = B.produtos[b.produto.id];
    if (!p) return R(400, { error: { description: 'Produto inexistente' } });
    if (p.formato === 'E' && p.estrutura.tipoEstoque === 'V') return R(400, { error: { description: 'estoque virtual' } });
    if (b.deposito.id !== 9) return R(400, { error: { description: 'depósito errado' } });
    const s = B.saldo[b.produto.id] || 0;
    B.saldo[b.produto.id] = b.operacao === 'E' ? s + b.quantidade : s - b.quantidade;
    B.lancamentos.push(b);
    return R(201, { data: { id: 1000 + B.lancamentos.length } });
  }
  return R(404, { error: { description: 'rota ' + m + ' ' + path } });
}


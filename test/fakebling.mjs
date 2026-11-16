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
  if (!(h.Authorization || '').startsWith('Bearer AT')) return R(401, { error: { description: 'token' } });
  const path = url.replace('https://api.bling.com.br/Api/v3', ''), m = (opt.method || 'GET').toLowerCase();
  if (m === 'get' && path.startsWith('/depositos')) return R(200, { data: [{ id: 8, padrao: false }, { id: 9, padrao: true }] });
  if (m === 'get' && path.startsWith('/produtos?')) {
    const pg = Number((path.match(/pagina=(\d+)/) || [])[1] || 1);
    return R(200, { data: pg === 1 ? Object.values(B.produtos).map(p => ({ id: p.id, codigo: p.codigo })) : [] });
  }
  let mm;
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


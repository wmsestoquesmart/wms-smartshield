import { gzipSync } from 'node:zlib';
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
    501: { id: 501, numero: 1001, numeroLoja: 'ML-77', data: '2026-11-16', contato: { nome: 'Loja do João' }, situacao: { id: 6 }, notaFiscal: { id: 9001 }, transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 1, servico: 'SEDEX' }] },
      itens: [{ codigo: 'CXCELHD50', descricao: 'CAIXA DE PELÍCULA 50UN', quantidade: 1, produto: { id: 1 } }, { codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 2, produto: { id: 3 } }] },
    502: { id: 502, numero: 1002, numeroLoja: '', data: '2026-11-16', contato: { nome: 'Cell Center' }, situacao: { id: 6 },
      itens: [{ codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] },
    504: { id: 504, numero: 1004, numeroLoja: '', data: '2026-11-16', contato: { nome: 'Kit guardado' }, situacao: { id: 0 }, notaFiscal: { id: 9001 },
      itens: [{ codigo: 'CXCELHD50', descricao: 'CAIXA DE PELÍCULA 50UN', quantidade: 2, produto: { id: 1 } }] },
    507: { id: 507, numero: 1007, numeroLoja: '', data: '2026-11-17', contato: { nome: 'Lote A' }, situacao: { id: 15 }, transporte: { contato: { nome: 'Jadlog' } },
      itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 1, produto: { id: 3 } }] },
    508: { id: 508, numero: 1008, numeroLoja: '', data: '2026-11-17', contato: { nome: 'Lote B' }, situacao: { id: 15 }, transporte: { contato: { nome: 'Correios' }, volumes: [{ id: 2, servico: 'SEDEX' }] },
      itens: [{ codigo: 'CB-1-CC', descricao: 'CABO', quantidade: 3, produto: { id: 3 } }, { codigo: 'PLAQUINHA', descricao: 'PLAQUINHA', quantidade: 1, produto: { id: 4 } }] },
    503: { id: 503, numero: 1003, numeroLoja: '', data: '2026-11-15', contato: { nome: 'Já atendido' }, situacao: { id: 9 }, itens: [] },
  },
};
export const CHAVE = '35261112345678000199550010000001231000001230';
const XML_NFE = `<?xml version="1.0" encoding="UTF-8"?><nfeProc><NFe><infNFe Id="NFe${CHAVE}" versao="4.00"><ide><serie>1</serie><nNF>123</nNF><dhEmi>2026-11-18T09:10:00-03:00</dhEmi><tpNF>1</tpNF></ide>
<emit><CNPJ>12345678000199</CNPJ><xNome>SMART SHIELD COMERCIO LTDA</xNome><enderEmit><xLgr>Rua Exemplo</xLgr><nro>10</nro><xMun>SAO PAULO</xMun><UF>SP</UF></enderEmit><IE>123456789110</IE></emit>
<dest><CPF>12345678909</CPF><xNome>Loja do Jo&#227;o &amp; Cia</xNome><enderDest><xLgr>Av. Brasil</xLgr><nro>500</nro><xBairro>Centro</xBairro><xMun>CAMPINAS</xMun><UF>SP</UF><CEP>13010000</CEP></enderDest></dest>
<total><ICMSTot><vNF>189.90</vNF></ICMSTot></total></infNFe></NFe><protNFe><infProt><dhRecbto>2026-11-18T09:11:02-03:00</dhRecbto><nProt>135260000123456</nProt></infProt></protNFe></nfeProc>`;
const R = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
export async function fakeFetch(url, opt = {}) {
  B.calls++;
  const h = opt.headers || {};
  if (url.includes('bling.com.br') && url.endsWith('/oauth/token')) {
    if (!(h.Authorization || '').startsWith('Basic ')) return R(401, { error: { description: 'sem basic' } });
    if (atob(h.Authorization.slice(6)) !== 'CID:SEC') return R(401, { error: { description: 'credencial' } });
    return R(200, { access_token: 'AT' + B.calls, refresh_token: 'RT' + B.calls, expires_in: 21600 });
  }
  // Firebase (simulado): confere a assinatura do JWT com a chave pública da conta de teste e guarda as mensagens
  if (url === 'https://oauth2.googleapis.com/token') {
    const jwt = new URLSearchParams(opt.body).get('assertion') || '', [c, p, sg] = jwt.split('.');
    const bin = x => Uint8Array.from(atob(x.replace(/-/g, '+').replace(/_/g, '/')), ch => ch.charCodeAt(0));
    const ok = B.fcmPublica && await crypto.subtle.verify('RSASSA-PKCS1-v1_5', B.fcmPublica, bin(sg), new TextEncoder().encode(c + '.' + p));
    const claims = JSON.parse(new TextDecoder().decode(bin(p)));
    if (!ok || claims.scope !== 'https://www.googleapis.com/auth/firebase.messaging') return R(400, { error: 'invalid_grant', error_description: 'Invalid JWT Signature.' });
    B.fcmTokens = (B.fcmTokens || 0) + 1;
    return R(200, { access_token: 'FCM-AT-' + B.fcmTokens, expires_in: 3599 });
  }
  if (url.startsWith('https://fcm.googleapis.com/v1/projects/')) {
    if (!(h.Authorization || '').startsWith('Bearer FCM-AT-')) return R(401, { error: { status: 'UNAUTHENTICATED' } });
    const m = JSON.parse(opt.body).message;
    if (B.fcmFora) return R(503, { error: { code: 503, status: 'UNAVAILABLE', message: 'The service is currently unavailable.' } }); // Google fora do ar
    if (m.token.startsWith('MORTO')) return R(404, { error: { code: 404, status: 'NOT_FOUND', message: 'Requested entity was not found.' } });
    // aviso do horário de coleta à parte: o cron dos outros testes roda no relógio de verdade e pode cair num marco
    if (m.data && m.data.tipo === 'coleta') (B.fcmColeta = B.fcmColeta || []).push({ projeto: url.split('/')[5], ...m });
    else (B.fcm = B.fcm || []).push({ projeto: url.split('/')[5], ...m });
    return R(200, { name: 'projects/x/messages/1' });
  }
  // Melhor Envio (simulado): pedido 504 (nota CHAVE, destinatário CPF 12345678909) tem etiqueta comprada e não gerada
  if (url.startsWith('https://melhorenvio.com.br/') || url.startsWith('https://me-s3.example/')) {
    if (url.startsWith('https://me-s3.example/')) return new Response(new Uint8Array([37, 80, 68, 70, 77, 69]), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
    const u = new URL(url), mt = (opt.method || 'GET').toUpperCase(); (B.me = B.me || []).push(mt + ' ' + u.pathname + u.search);
    if (u.pathname === '/oauth/token') { const b = JSON.parse(opt.body); if (b.client_id !== 'MECID' || b.client_secret !== 'MESEC') return R(401, { message: 'Client invalid' });
      if (!(h['User-Agent'] || '').includes('@')) return R(400, { message: 'User-Agent sem e-mail' });
      return R(200, { access_token: 'MEAT-0123456789abcdef', refresh_token: 'MERT', expires_in: 2592000 }); }
    if (h.Authorization !== 'Bearer MEAT-0123456789abcdef') return R(401, { message: 'Unauthenticated.' });
    if (u.pathname === '/api/v2/me/orders/search') return R(200, u.searchParams.get('q') === '12345678909' ? [
      { id: 'me-0001', status: 'canceled', invoice: { key: CHAVE } },
      { id: 'me-0002', status: 'released', generated_at: B.meGerado ? '2026-11-18 10:00:00' : null, tracking: 'ME123BR', invoice: { key: CHAVE }, service: { name: '.Package', company: { name: 'Jadlog' } } },
      { id: 'me-0003', status: 'released', generated_at: '2026-11-18 10:00:00', invoice: { key: '0'.repeat(44) } }] : []);
    if (u.pathname === '/api/v2/me/shipment/generate' && mt === 'POST') { B.meGerado = true; return R(200, { 'me-0002': { status: true, message: 'Envio gerado com sucesso' } }); }
    if (u.pathname === '/api/v2/me/imprimir/pdf/me-0002') return B.meGerado ? R(200, ['https:\/\/me-s3.example\/etq-me-0002.pdf']) : R(422, { message: 'Etiqueta não gerada' });
    return R(404, { message: 'rota ' + u.pathname });
  }
  // fora do Bling: arquivo da etiqueta e a planilha PEDIDOS (Apps Script)
  if (/^https:\/\/etq\.example\/.*\.zpl$/.test(url)) return new Response('^XA^FO10,10^A0N,28,28^FDTESTE^FS^XZ', { status: 200, headers: { 'Content-Type': 'text/plain' } });
  if (url.startsWith('https://etq.example/')) return new Response(new Uint8Array([37, 80, 68, 70]), { status: 200, headers: { 'Content-Type': 'application/pdf' } });
  if (url.startsWith('https://planilha.example/')) {
    const u = new URL(url), nome = u.searchParams.get('nome'), acao = u.searchParams.get('action');
    if (u.searchParams.get('token') !== 'TKP') return R(200, { ok: false, erro: 'Token inválido.' });
    (B.planilha = B.planilha || []).push(acao + ':' + nome); if (u.searchParams.get('nf')) (B.planilhaNf = B.planilhaNf || []).push('P:' + nome + ':' + u.searchParams.get('nf'));
    if (acao === 'lookup') return R(200, { ok: true, linhas: nome === 'Loja do João' ? [{ linha: 5, nome, brindes: '2x limpa telas', envio: 'SEDEX' }] : B.planilhaEnvio && B.planilhaEnvio[nome] ? [{ linha: 7, nome, brindes: '', envio: B.planilhaEnvio[nome] }] : [] });
    if (acao === 'done') return R(200, { ok: true, atualizadas: nome === 'Loja do João' ? [5] : [] });
  }
  if (url.startsWith('https://planilha-maq.example/')) { // planilha separada das máquinas (FASE na coluna E)
    const u = new URL(url), nome = u.searchParams.get('nome'), acao = u.searchParams.get('action');
    if (u.searchParams.get('token') !== 'TKM') return R(200, { ok: false, erro: 'Token inválido.' });
    (B.planilhaMaq = B.planilhaMaq || []).push(acao + ':' + nome); if (u.searchParams.get('nf')) (B.planilhaNf = B.planilhaNf || []).push('M:' + nome + ':' + u.searchParams.get('nf'));
    if (acao === 'done') return R(200, { ok: true, atualizadas: nome === 'Loja da Elis' ? [3] : [] });
  }
  if (!(h.Authorization || '').startsWith('Bearer AT')) return R(401, { error: { description: 'token' } });
  const path = url.replace('https://api.bling.com.br/Api/v3', ''), m = (opt.method || 'GET').toLowerCase();
  if (m === 'get' && path.startsWith('/depositos')) return R(200, { data: [{ id: 8, padrao: false }, { id: 9, padrao: true }] });
  if (m === 'get' && path.startsWith('/produtos?')) {
    const pg = Number((path.match(/pagina=(\d+)/) || [])[1] || 1), cods = [...path.matchAll(/codigos\[\]=([^&]*)/g)].map(x => decodeURIComponent(x[1]));
    return R(200, { data: pg === 1 ? Object.values(B.produtos).filter(p => !cods.length || cods.includes(p.codigo)).map(p => ({ id: p.id, codigo: p.codigo })) : [] });
  }
  let mm;
  if (m === 'get' && (path.startsWith('/pedidos/vendas') || path.startsWith('/situacoes')) && B.semPermissaoPedidos) return R(403, { error: { description: 'insufficient_scope' } });
  if (m === 'get' && path.startsWith('/situacoes') && B.semPermissaoSituacoes) return R(403, { error: { description: 'insufficient_scope' } });
  if (m === 'get' && path === '/situacoes/modulos') return R(200, { data: [{ id: 98310, nome: 'Vendas' }, { id: 98311, nome: 'Compras' }] });
  if (m === 'get' && path === '/situacoes/modulos/98310') return R(200, { data: [{ id: 6, nome: 'Em aberto', cor: '#E9DC40' }, { id: 15, nome: 'Em andamento', cor: '#3FB57A' }, { id: 9, nome: 'Atendido', cor: '#3FB57A' }] });
  if (m === 'get' && path.startsWith('/pedidos/vendas?')) {
    B.ultimaListaPedidos = path; (B.listasPedidos = B.listasPedidos || []).push(path);
    const sits = [...path.matchAll(/idsSituacoes\[\]=(\d+)/g)].map(x => +x[1]), di = (path.match(/dataInicial=([\d-]+)/) || [])[1];
    const cid = B.respeitarContato && (path.match(/idContato=(\d+)/) || [])[1];
    return R(200, { data: Object.values(B.pedidos).filter(p => !cid || String(p.contato && p.contato.id) === cid).filter(p => !sits.length || sits.includes(p.situacao.id)).filter(p => !B.respeitarData || !di || !p.data || p.data >= di).filter(p => !path.includes('numero=') || String(p.numero) === (path.match(/[?&]numero=(\d+)/) || [])[1]).map(p => ({ id: p.id, numero: p.numero, situacao: p.situacao })) });
  }
  if (m === 'patch' && (mm = path.match(/^\/pedidos\/vendas\/(\d+)\/situacoes\/(\d+)$/))) { if (B.falharSituacao) return R(400, { error: { description: 'Situação inválida para o pedido' } }); const pode = B.transicoes && B.transicoes[mm[1]]; if (pode && !pode.includes(+mm[2])) return R(400, { error: { description: 'A venda não pôde ser atualizada, pois houveram erros de validação.', fields: [{ msg: `Pedido ${mm[1]}: Atendido - Verificado: Não há transições definidas para esta entidade` }] } }); if (B.pedidos[mm[1]]) B.pedidos[mm[1]].situacao = { id: +mm[2] }; return new Response(null, { status: 204 }); }
  if (m === 'get' && path.startsWith('/logisticas/etiquetas')) {
    if (B.semEscopoLogistica) return R(403, { error: { description: 'insufficient_scope' } });
    const id = (path.match(/idsVendas\[\]=(\d+)/) || [])[1];
    if ((B.notas || []).some(n => String(n.id) === id)) return (B.etqNota || []).includes(+id) && path.includes('formato=ZPL') ? R(200, { data: [{ id: +id, link: 'https://etq.example/' + id + '.zpl', observacao: '' }] }) : R(404, { error: { description: 'sem logística' } });
    if ((B.etq404 || []).includes(+id)) return R(404, { error: { description: 'O recurso requisitado não foi encontrado.' } });
    if ((B.semEtiqueta || []).includes(+id)) return R(200, { data: [] }); // pedido sem frete (ex.: a máquina que vai junto com outro)
    return R(200, { data: [{ id: +id, link: 'https://etq.example/' + id + '.pdf', observacao: '' }] });
  }
  // nota fiscal do pedido (para a DANFE simplificada): pedido 501 e 504 têm a nota 9001, autorizada
  if (m === 'get' && path.startsWith('/nfe') && B.semEscopoNfe) return R(403, { error: { description: 'insufficient_scope' } });
  // notas soltas (a da máquina de recorte não tem pedido): B.notas = [{ id, numero, situacao, dataEmissao, contato, itens, valorNota }]
  if (m === 'get' && path.startsWith('/nfe?')) {
    if (B.erroNotas) return R(400, { error: { description: 'notas fora do ar' } });
    const u = new URLSearchParams(path.slice(5)), pg = Number(u.get('pagina') || 1), lim = Number(u.get('limite') || 100), num = u.get('numero'), de = u.get('dataEmissaoInicial'), ate = u.get('dataEmissaoFinal');
    const l = (B.notas || []).filter(n => (!num || Number(n.numero) === Number(num)) && (!de || n.dataEmissao >= de) && (!ate || n.dataEmissao <= ate));
    return R(200, { data: l.slice((pg - 1) * lim, pg * lim).map(({ itens, valorNota, transporte, ...n }) => n) });
  }
  if (m === 'get' && (mm = path.match(/^\/nfe\/(\d+)$/)) && (B.notas || []).some(n => n.id === +mm[1])) return R(200, { data: B.notas.find(n => n.id === +mm[1]) });
  if (m === 'get' && path === '/nfe/9002') return R(200, { data: { id: 9002, numero: '000124', situacao: 1, chaveAcesso: '', xml: '' } }); // emitida, ainda não autorizada
  if (m === 'get' && path === '/nfe/9001') return R(200, { data: { id: 9001, numero: '000123', situacao: 5, chaveAcesso: CHAVE, xml: '' } });
  if (m === 'get' && path.startsWith('/nfe/documento/' + CHAVE)) return R(200, { data: [{ nome: 'nfe.xml', conteudo: gzipSync(Buffer.from(XML_NFE)).toString('base64') }] });
  // pedidos de compra (a caminho do fornecedor): B.compras = [{id, situacao, itens}] ; B.semEscopoCompras = true -> 403
  if (m === 'get' && path.startsWith('/pedidos/compras')) {
    if (B.semEscopoCompras) return R(403, { error: { description: 'insufficient_scope' } });
    const cs = B.compras || [];
    if ((mm = path.match(/^\/pedidos\/compras\/(\d+)$/))) { const c = cs.find(x => String(x.id) === mm[1]); return c ? R(200, { data: c }) : R(404, { error: { description: 'compra' } }); }
    const sit = +(path.match(/valorSituacao=(\d+)/) || [])[1];
    return R(200, { data: cs.filter(c => c.situacao.valor === sit).map(c => ({ id: c.id, situacao: c.situacao })) });
  }
  if (m === 'get' && (mm = path.match(/^\/pedidos\/vendas\/(\d+)$/)) && (B.erroPedido || []).includes(+mm[1])) return R(400, { error: { description: 'pedido com problema' } });
  if (m === 'get' && (mm = path.match(/^\/pedidos\/vendas\/(\d+)$/))) return B.pedidos[mm[1]] ? R(200, { data: B.pedidos[mm[1]] }) : R(404, { error: { description: 'pedido' } });
  if (m === 'get' && (mm = path.match(/^\/produtos\/(\d+)$/)) && (B.prod404 || []).includes(mm[1])) return R(404, { error: { description: 'Produto não encontrado' } });
  if (m === 'get' && (mm = path.match(/^\/produtos\/(\d+)$/))) return R(200, { data: B.produtos[mm[1]] });
  if (m === 'get' && path.startsWith('/estoques/saldos')) {
    const ids = [...path.matchAll(/idsProdutos\[\]=(\d+)/g)].map(x => x[1]);
    return R(200, { data: ids.map(id => { const s = B.saldo[id] || 0, v = s - ((B.reservado || {})[id] || 0); return { produto: { id: +id }, saldoFisicoTotal: s, saldoVirtualTotal: v, depositos: [{ id: 9, saldoFisico: s, saldoVirtual: v }] }; }) });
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
    // lançou, mas a resposta não volta direito (29/12/2026): 'http' = o Bling responde 502; 'rede' = a conexão cai (texto do Deno). Uma vez.
    if (B.cairDepois) { const c = B.cairDepois; B.cairDepois = null; if (c === 'rede') throw new TypeError('error sending request for url (https://api.bling.com.br/Api/v3/estoques): connection closed before message completed'); return R(502, { error: { description: 'Bad Gateway' } }); }
    if (B.aoLancar) { const f = B.aoLancar; B.aoLancar = null; await f(b); } // uma vez: simula algo que acontece no meio (outro aparelho)
    return R(201, { data: { id: 1000 + B.lancamentos.length } });
  }
  return R(404, { error: { description: 'rota ' + m + ' ' + path } });
}


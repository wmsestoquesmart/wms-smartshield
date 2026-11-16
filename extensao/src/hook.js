// Roda no contexto da página do Checkout (world: MAIN). Só lê respostas; não altera nada.
(() => {
  const RX = /\/pedidos\/checkout\/obter-venda/;
  // gravações do Checkout (qualquer POST/PUT/PATCH em /checkout que não seja leitura conhecida)
  const SAVE_RX = /checkout/i, READ_RX = /obter-venda|orders-in-progress|listar|obter|search|relatorio/i;
  const saved = (url, method, status) => {
    if (!method || /^GET$/i.test(method) || status >= 300) return;
    if (!SAVE_RX.test(url) || READ_RX.test(url)) return;
    window.postMessage({ source: 'ss-calc-caixa', saved: { url: String(url).split('?')[0], method: String(method).toUpperCase() } }, location.origin);
  };
  const send = text => {
    try {
      const d = JSON.parse(text).data;
      if (!d || !Array.isArray(d.items)) return;
      const lines = d.items
        .filter(i => !i.parentId && i.productCode)           // só o item vendido (kit), não os componentes
        .map(i => ({ sku: String(i.productCode), desc: String(i.description || ''), qty: Math.round(Number(i.quantity) || 0) }))
        .filter(i => i.qty > 0);
      // aprende a composição: filme (componente) -> caixa de película (kit) e quantos filmes por kit
      const byId = new Map(d.items.map(i => [i.productId, i]));
      const structure = d.items.filter(i => i.parentId && byId.has(i.parentId)).map(i => {
        const k = byId.get(i.parentId);
        return { comp: String(i.productCode), kit: String(k.productCode), per: Number(i.quantity) / Math.max(1, Number(k.quantity)) };
      }).filter(x => x.comp && x.kit && x.per > 0 && Number.isInteger(x.per));
      // para o WMS achar o pedido na separação: id do pedido no Bling e o número, se vierem
      const pedidoId = String(d.orderId || ''), numero = String(d.number || d.orderNumber || d.numero || '');
      window.postMessage({ source: 'ss-calc-caixa', order: { num: String(d.trackingCode || d.orderId || ''), pedidoId, numero, customer: String(d.customerName || ''), lines, structure } }, location.origin);
    } catch (e) { /* resposta inesperada: ignora */ }
  };
  const of = window.fetch;
  window.fetch = async function (...a) {
    const res = await of.apply(this, a);
    try {
      const u = String((a[0] && a[0].url) || a[0]);
      if (RX.test(u) && res.ok) res.clone().text().then(send).catch(() => {});
      saved(u, (a[1] && a[1].method) || (a[0] && a[0].method) || 'GET', res.status);
    } catch (e) {}
    return res;
  };
  const oo = XMLHttpRequest.prototype.open, os = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.open = function (m, u) { this.__ssu = String(u); this.__ssm = String(m); return oo.apply(this, arguments); };
  XMLHttpRequest.prototype.send = function () {
    if (RX.test(this.__ssu || '')) this.addEventListener('load', () => { if (this.status < 300) send(this.responseText); });
    this.addEventListener('load', () => saved(this.__ssu || '', this.__ssm, this.status));
    return os.apply(this, arguments);
  };
})();

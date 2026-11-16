chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

// Conversa com o Apps Script da planilha (o content script não acessa o Google direto)
chrome.runtime.onMessage.addListener((m, sender, send) => {
  if (!m || (m.type !== 'sheet' && m.type !== 'wms')) return;
  (async () => {
    const keys = m.type === 'wms' ? ['wmsUrl', 'wmsToken'] : ['sheetUrl', 'sheetToken'];
    const d = await chrome.storage.local.get(keys);
    const sheetUrl = d[keys[0]], sheetToken = d[keys[1]];
    if (!sheetUrl || !sheetToken) return send({ ok: false, erro: 'nao-configurado' });
    try {
      const u = new URL(sheetUrl);
      u.searchParams.set('action', m.action);
      u.searchParams.set('token', sheetToken);
      if (m.nome) u.searchParams.set('nome', m.nome);
      ['pedido', 'pedidoId', 'cliente', 'texto'].forEach(k => { if (m[k]) u.searchParams.set(k, m[k]); });
      const r = await fetch(u.toString(), { redirect: 'follow', cache: 'no-store' });
      const t = await r.text();
      try { send(JSON.parse(t)); }
      catch (e) { send({ ok: false, erro: (m.type === 'wms' ? 'resposta inesperada do WMS (confira a URL e o token em ⚙ › WMS)' : 'resposta inesperada do Google (confira a URL e se o script foi implantado para "Qualquer pessoa")') }); }
    } catch (e) { send({ ok: false, erro: m.type === 'wms' ? 'sem conexão com o WMS' : 'sem conexão com a planilha' }); }
  })();
  return true;
});

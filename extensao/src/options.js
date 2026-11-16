import { loadConfig, saveConfig, DEFAULT_BOXES, DEFAULT_CATALOG, normSku, parseBR, toPackDims } from './config.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let boxes = [], catalog = [], stRows = [];

function flash(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(flash.t); flash.t = setTimeout(() => t.classList.remove('on'), 2600); }
const cm = v => +(v / 10).toFixed(1);

// ---------- caixas ----------
function renderBoxes() {
  $('#boxes').innerHTML = boxes.map((b, i) => `<tr style="${b.active === false ? 'opacity:.45' : ''}">
    <td><input type="checkbox" class="act" data-i="${i}" ${b.active === false ? '' : 'checked'} title="Caixa disponível"></td>
    <td><input class="id" data-i="${i}" data-k="id" value="${esc(b.id)}"></td>
    ${b.dims.map((v, j) => `<td><input type="number" step="0.1" min="0" data-i="${i}" data-j="${j}" value="${cm(v)}"></td>`).join('')}
    <td class="vol">${(b.dims[0] * b.dims[1] * b.dims[2] / 1e6).toFixed(1)} L</td>
    <td><button class="del" data-del-box="${i}" title="Remover">×</button></td></tr>`).join('');
}
$('#boxes').addEventListener('input', e => {
  const t = e.target, i = +t.dataset.i;
  if (t.classList.contains('act')) { boxes[i].active = t.checked; t.closest('tr').style.opacity = t.checked ? '' : '.45'; return; }
  if (t.dataset.k === 'id') boxes[i].id = t.value.trim();
  else if (t.dataset.k === 'weight') boxes[i].weight = Math.max(0, parseInt(t.value) || 0);
  else { const v = parseBR(t.value); if (v > 0) boxes[i].dims[+t.dataset.j] = Math.round(v * 10 * 10) / 10; }
});
$('#boxes').addEventListener('click', e => { const i = e.target.dataset.delBox; if (i !== undefined) { boxes.splice(+i, 1); renderBoxes(); } });
$('#addBox').onclick = () => { boxes.push({ id: 'Nova', dims: [100, 100, 100] }); renderBoxes(); };
$('#saveBoxes').onclick = async () => {
  if (boxes.some(b => !b.id || b.dims.some(v => !(v > 0)))) return flash('Toda caixa precisa de nome e das 3 medidas.');
  if (!boxes.some(b => b.active !== false)) return flash('Deixe pelo menos uma caixa ativa.');
  await saveConfig({ boxesV2: boxes }); renderBoxes(); flash('Caixas salvas.');
};
$('#resetBoxes').onclick = async () => { boxes = structuredClone(DEFAULT_BOXES); await saveConfig({ boxesV2: boxes }); renderBoxes(); flash('Caixas restauradas.'); };

// ---------- produtos ----------
function renderCatalog() {
  const q = $('#q').value.trim().toLowerCase();
  const rows = catalog.map((c, i) => ({ c, i })).filter(({ c }) => !q || c.sku.toLowerCase().includes(q) || (c.name || '').toLowerCase().includes(q));
  $('#nCat').textContent = catalog.length;
  $('#cat').innerHTML = rows.map(({ c, i }) => `<tr>
    <td><input class="sku" data-i="${i}" data-k="sku" value="${esc(c.sku)}"></td>
    <td><input class="nm" data-i="${i}" data-k="name" value="${esc(c.name || '')}"></td>
    ${c.dims.map((v, j) => `<td><input type="number" step="0.1" min="0" data-i="${i}" data-j="${j}" value="${cm(v)}"></td>`).join('')}
    <td><input type="number" step="1" min="0" data-i="${i}" data-k="weight" value="${c.weight || ''}" placeholder="—" title="Peso (g)"></td>
    <td class="vol">${toPackDims(c.dims)?.shape === 'cyl' ? 'cilindro' : ''}</td><td><button class="del" data-del="${i}" title="Remover">×</button></td></tr>`).join('');
}
$('#q').addEventListener('input', renderCatalog);
$('#cat').addEventListener('input', e => {
  const t = e.target, i = +t.dataset.i;
  if (t.dataset.k === 'weight') { const w = parseInt(t.value); if (w > 0) catalog[i].weight = w; else delete catalog[i].weight; }
  else if (t.dataset.k) catalog[i][t.dataset.k] = t.value.trim();
  else { const v = parseBR(t.value); if (v >= 0) catalog[i].dims[+t.dataset.j] = Math.round(v * 10 * 10) / 10; }
});
$('#cat').addEventListener('click', e => { const i = e.target.dataset.del; if (i !== undefined) { catalog.splice(+i, 1); renderCatalog(); } });
$('#addProd').onclick = () => { catalog.unshift({ sku: '', name: '', dims: [10, 10, 10] }); $('#q').value = ''; renderCatalog(); $('#cat input.sku').focus(); };
$('#saveCat').onclick = async () => {
  const bad = catalog.filter(c => !c.sku || !toPackDims(c.dims));
  if (bad.length) return flash('Todo produto precisa de SKU e das 3 medidas (ou 2, se for cilindro): ' + (bad[0].sku || 'sem SKU'));
  const seen = new Set(); const dup = catalog.find(c => { const k = normSku(c.sku); if (seen.has(k)) return true; seen.add(k); });
  if (dup) return flash('SKU repetido: ' + dup.sku);
  await saveConfig({ catalog }); flash('Produtos salvos.');
};
$('#resetCat').onclick = async () => { catalog = structuredClone(DEFAULT_CATALOG); await saveConfig({ catalog }); renderCatalog(); flash('Produtos restaurados.'); };

// ---------- importar CSV exportado do Bling ----------
function parseCSV(text, sep = ';') {
  const rows = []; let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}
const pretty = s => s.replace(/^CAIXA DE PEL[IÍ]CULA PARA /i, '').toLowerCase().replace(/(^|\s|-)(\S)/g, (m, a, b) => a + b.toUpperCase());

$('#csv').addEventListener('change', async e => {
  const f = e.target.files[0]; if (!f) return;
  const buf = await f.arrayBuffer();
  let text = new TextDecoder('utf-8').decode(buf);
  if (text.includes('�')) text = new TextDecoder('windows-1252').decode(buf);
  const rows = parseCSV(text);
  const head = rows.shift().map(h => h.trim().toLowerCase());
  const col = name => head.findIndex(h => h === name.toLowerCase());
  const iSku = col('Código'), iDesc = col('Descrição'), iW = col('Largura do produto'), iH = col('Altura do Produto'), iD = col('Profundidade do produto'), iU = col('Unidade de Medida'), iSit = col('Situação'), iPeso = col('Peso bruto (Kg)'), iPesoL = col('Peso líquido (Kg)');
  if ([iSku, iW, iH, iD].some(i => i < 0)) { e.target.value = ''; return flash('Esse CSV não parece a exportação de produtos do Bling (faltam colunas de medida).'); }
  const bySku = new Map(catalog.map(c => [normSku(c.sku), c]));
  let added = 0, updated = 0; const noDims = [], unitFix = [];
  for (const r of rows) {
    const sku = (r[iSku] || '').trim(); if (!sku) continue;
    if (iSit >= 0 && /inativo|exclu/i.test(r[iSit] || '')) continue;
    let mult = iU >= 0 && /cent/i.test(r[iU] || '') ? 10 : 1;
    let dims = [r[iW], r[iH], r[iD]].map(v => parseBR(v) * mult);
    // Marcado como centímetro mas com valores de milímetro (ex.: 150 x 247 x 100 "cm"):
    // passaria de 1 m, então trata como mm e avisa.
    if (mult === 10 && Math.max(...dims) > 1000) { dims = dims.map(v => v / 10); unitFix.push(sku); }
    if (!toPackDims(dims)) { noDims.push(sku); continue; }
    const k = normSku(sku);
    // peso do Bling só entra se for plausível (5 g a 30 kg) e o produto ainda não tiver peso
    let kg = iPeso >= 0 ? parseBR(r[iPeso]) : 0; if (!(kg >= 0.005 && kg <= 30) && iPesoL >= 0) kg = parseBR(r[iPesoL]);
    const w = kg >= 0.005 && kg <= 30 ? Math.round(kg * 1000) : 0;
    if (bySku.has(k)) { const c = bySku.get(k); c.dims = dims; if (!c.weight && w) c.weight = w; updated++; }
    else { const c = { sku, name: pretty((r[iDesc] || sku).trim()), dims }; if (w) c.weight = w; catalog.push(c); bySku.set(k, c); added++; }
  }
  e.target.value = '';
  await saveConfig({ catalog }); renderCatalog();
  $('#importInfo').innerHTML = `<b>${added}</b> produtos novos, <b>${updated}</b> atualizados.` +
    (unitFix.length ? `<br>⚠ Unidade "Centímetro" com valores em mm, lidos como mm: ${unitFix.map(esc).join(', ')}. Corrija a unidade no Bling.` : '') +
    (noDims.length ? `<br>${noDims.length} sem medida no Bling (ignorados): ${noDims.slice(0, 25).map(esc).join(', ')}${noDims.length > 25 ? '…' : ''}` : '');
  flash('Importação concluída e salva.');
});

// ---------- filmes -> kits ----------
function renderSt() {
  $('#st').innerHTML = stRows.map((r, i) => `<tr>
    <td><input class="sku" data-i="${i}" data-k="comp" value="${esc(r.comp)}"></td>
    <td><input class="sku" data-i="${i}" data-k="kit" value="${esc(r.kit)}"></td>
    <td><input type="number" min="1" step="1" data-i="${i}" data-k="per" value="${r.per}"></td>
    <td><button class="del" data-del-st="${i}">×</button></td></tr>`).join('');
}
$('#st').addEventListener('input', e => { const t = e.target, i = +t.dataset.i; stRows[i][t.dataset.k] = t.dataset.k === 'per' ? parseInt(t.value) || 0 : t.value.trim(); });
$('#st').addEventListener('click', e => { const i = e.target.dataset.delSt; if (i !== undefined) { stRows.splice(+i, 1); renderSt(); } });
$('#addSt').onclick = () => { stRows.push({ comp: '', kit: '', per: 50 }); renderSt(); };
$('#saveSt').onclick = async () => {
  if (stRows.some(r => !r.comp || !r.kit || !(r.per > 0))) return flash('Preencha filme, caixa e filmes por caixa em todas as linhas.');
  const structure = {}; stRows.forEach(r => structure[normSku(r.comp)] = { kit: r.kit, per: r.per });
  await saveConfig({ structure }); flash('Tabela salva.');
};

// ---------- WMS ----------
$('#saveWms').onclick = async () => {
  const url = $('#wmsUrl').value.trim(), token = $('#wmsToken').value.trim();
  if (url && !/^https:\/\/\S+$/.test(url)) return flash('A URL do WMS precisa começar com https://');
  await chrome.storage.local.set({ wmsUrl: url, wmsToken: token, exigirSep: $('#exigirSep').checked }); flash(url ? 'WMS salvo.' : 'Integração com o WMS desligada.');
};
$('#testWms').onclick = async () => {
  $('#wmsInfo').textContent = 'Testando…';
  const r = await new Promise(res => chrome.runtime.sendMessage({ type: 'wms', action: 'ping' }, x => res(x || { ok: false, erro: 'sem resposta' })));
  $('#wmsInfo').innerHTML = r.ok && r.app === 'wms' ? '<span style="color:#15803d">✓ Conectado ao WMS.</span>'
    : `<span style="color:#b45309">✗ ${esc(r.erro === 'nao-configurado' ? 'Preencha URL e token e clique em Salvar.' : (r.erro || 'Essa URL não é do WMS.'))}</span>`;
};
(async () => { const d = await chrome.storage.local.get(['wmsUrl', 'wmsToken', 'exigirSep']); $('#wmsUrl').value = d.wmsUrl || ''; $('#wmsToken').value = d.wmsToken || ''; $('#exigirSep').checked = d.exigirSep !== false; })();

// ---------- planilha ----------
const ask = (action, nome) => new Promise(res => chrome.runtime.sendMessage({ type: 'sheet', action, nome }, r => res(r || { ok: false, erro: 'sem resposta' })));
$('#saveSheet').onclick = async () => {
  const url = $('#sheetUrl').value.trim(), token = $('#sheetToken').value.trim();
  if (url && !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(url)) return flash('A URL precisa terminar em /exec (URL do app da Web).');
  await chrome.storage.local.set({ sheetUrl: url, sheetToken: token }); flash(url ? 'Planilha salva.' : 'Integração com a planilha desligada.');
};
$('#testSheet').onclick = async () => {
  $('#sheetInfo').textContent = 'Testando…';
  const p = await ask('ping');
  if (!p.ok) { $('#sheetInfo').innerHTML = `<span style="color:#b45309">✗ ${esc(p.erro === 'nao-configurado' ? 'Preencha URL e token e clique em Salvar.' : p.erro)}</span>`; return; }
  let msg = `<span style="color:#15803d">✓ Conectado à aba ${esc(p.aba)}.</span>` + (p.versao >= 2 ? '' : ' <b style="color:#b45309">Script antigo: atualize o código na planilha para mostrar a forma de envio.</b>');
  const n = $('#testName').value.trim();
  if (n) {
    const r = await ask('lookup', n);
    msg += r.ok ? (r.linhas.length ? ` ${r.linhas.length} linha(s) em EXPEDIÇÃO para esse cliente. Brinde: ${esc(r.linhas.map(l => l.brindes || '—').join(' | '))}. Envio: ${esc(r.linhas.map(l => l.envio || '—').join(' | '))}` : ' Esse cliente não tem linha em EXPEDIÇÃO.') : ` Erro: ${esc(r.erro)}`;
  }
  $('#sheetInfo').innerHTML = msg;
};
(async () => {
  const d = await chrome.storage.local.get(['sheetUrl', 'sheetToken', 'saveLog']);
  $('#sheetUrl').value = d.sheetUrl || ''; $('#sheetToken').value = d.sheetToken || '';
  $('#saveLog').innerHTML = (d.saveLog || []).map(l => `${esc(l.quando)} · pedido ${esc(l.pedido)} · ${esc(l.origem)}`).join('<br>') || 'Nenhum ainda.';
})();

(async () => { const c = await loadConfig(); boxes = structuredClone(c.boxes); catalog = structuredClone(c.catalog);
  stRows = Object.entries(c.structure).map(([comp, v]) => ({ comp, kit: v.kit, per: v.per }));
  renderBoxes(); renderCatalog(); renderSt();
  // veio do popup "Cadastrar medidas agora": já cria as linhas com o SKU, só falta medir
  const qs = new URLSearchParams(location.search);
  const add = (qs.get('add') || '').split('|').filter(Boolean), nomes = (qs.get('nomes') || '').split('|');
  if (add.length) {
    const have = new Set(catalog.map(c => normSku(c.sku)));
    const novos = add.map((sku, i) => ({ sku, name: nomes[i] || '', dims: [0, 0, 0] })).filter(c => !have.has(normSku(c.sku)));
    catalog.unshift(...novos); renderCatalog();
    document.getElementById('cat').closest('section').scrollIntoView({ behavior: 'smooth' });
    $('#importInfo').innerHTML = `<b style="color:#b91c1c">Preencha largura, altura e profundidade (cm) de ${novos.length} produto(s) no topo da lista e clique em Salvar produtos.</b> Frasco/cilindro: deixe uma medida em 0.`;
    const first = document.querySelector('#cat input[type=number]'); if (first) first.focus();
  }
})();

// Smart Shield · Calculadora de caixa — Checkout e Nota Fiscal do Bling
import Packer from './packer.js';
import { loadConfig, saveConfig, normSku, toPackDims } from './config.js';
import { Viewer } from './viewer.js';

const PALETTE = ['#2563eb','#f59e0b','#10b981','#ef4444','#8b5cf6','#06b6d4','#ec4899','#84cc16','#f97316','#14b8a6','#6366f1','#a16207'];
const fmt = d => d.map(v => +(v / 10).toFixed(1)).join(' × ') + ' cm';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const IS_NF = /notas\.fiscais/.test(location.pathname);

let current = null;        // pedido/nota na tela: { num, customer, lines, nf?, calc?, sheet?, ... }

// =====================================================================
// 1. Captura do pedido
// =====================================================================
window.addEventListener('message', e => {
  if (IS_NF || e.source !== window || !e.data || e.data.source !== 'ss-calc-caixa') return;
  if (e.data.saved) { onSaveSignal('rede ' + e.data.saved.method + ' ' + e.data.saved.url); return; }
  const o = e.data.order; if (!o) return;
  if (current && current.customer !== o.customer) orderLeft(current);
  learnStructure(o.structure);
  setOrder(o);
  sheetLookup(o);
  checarSeparacao(o);
});

function readNF() {
  if (!/^#(edit|add|duplicate)/.test(location.hash)) return null;
  const map = new Map();
  document.querySelectorAll('#tItensNota tbody tr').forEach(tr => {
    const td = tr.children; if (td.length < 4) return;
    const sku = td[1].innerText.trim(); if (!sku) return;
    let q = td[3].innerText.trim(); q = q.includes(',') ? q.replace(/\./g, '').replace(',', '.') : q;
    const qty = Math.round(parseFloat(q) || 0); if (qty <= 0) return;
    const k = normSku(sku); const cur = map.get(k) || { sku, desc: td[0].innerText.trim(), qty: 0 };
    cur.qty += qty; map.set(k, cur);
  });
  if (!map.size) return null;
  const num = document.getElementById('numero'), cli = document.getElementById('contato');
  return { num: 'NF ' + (num ? num.value : ''), customer: cli ? cli.value : '', lines: [...map.values()], nf: true };
}
let nfSig = null;
function pollNF() {
  const o = readNF();
  const sig = o ? JSON.stringify(o.lines) + o.num : '';
  if (sig !== nfSig) { nfSig = sig; setOrder(o); }
}

async function learnStructure(list) {
  if (!list || !list.length) return;
  const { structure } = await loadConfig();
  let changed = false;
  for (const x of list) {
    const k = normSku(x.comp), cur = structure[k];
    if (!cur || cur.kit !== x.kit || cur.per !== x.per) { structure[k] = { kit: x.kit, per: x.per }; changed = true; }
  }
  if (changed) await saveConfig({ structure });
}

// Pedido continua na tela do Checkout? (depois de salvar/reiniciar o Bling limpa o formulário)
function onScreen(o) {
  if (!o) return false;
  if (IS_NF || !o.customer) return true;
  const want = o.customer.trim().toUpperCase().slice(0, 20);
  return [...document.querySelectorAll('input')].some(i => i.value && i.value.trim().toUpperCase().startsWith(want));
}

// =====================================================================
// 2. Cálculo
// =====================================================================
function expand(lines0, catalog, structure = {}) {
  const bySku = new Map(catalog.map(c => [normSku(c.sku), c]));
  const kitQty = new Map(), lines = [];
  for (const l of lines0) {   // filmes da nota -> caixas de película (kits)
    const k = normSku(l.sku), st = structure[k];
    if (!bySku.has(k) && st && bySku.has(normSku(st.kit))) {
      const kk = normSku(st.kit); kitQty.set(kk, (kitQty.get(kk) || 0) + l.qty / st.per);
    } else lines.push(l);
  }
  for (const [kk, q] of kitQty) { const c = bySku.get(kk); lines.push({ sku: c.sku, desc: c.name, qty: Math.ceil(q - 1e-9) }); }
  const items = [], missing = [];
  let grams = 0; const noWeight = [];
  for (const l of lines) {
    const c = bySku.get(normSku(l.sku));
    if (c && c.weight > 0) grams += c.weight * l.qty; else noWeight.push(l);
    const pd = c && toPackDims(c.dims);
    if (!pd) { missing.push(l); continue; }
    for (let i = 0; i < l.qty; i++) items.push({ sku: c.sku, name: c.name || l.desc, dims: pd.dims.slice(), shape: pd.shape });
  }
  return { items, missing, grams, noWeight };
}

async function compute(o) {
  const cfg = await loadConfig();
  const { items, missing, grams, noWeight } = expand(o.lines, cfg.catalog, cfg.structure);
  const act = cfg.boxes.filter(b => b.active !== false);
  const colorMap = {}; [...new Set(items.map(i => i.sku))].forEach((s, i) => colorMap[s] = PALETTE[i % PALETTE.length]);
  const result = items.length && act.length ? Packer.chooseBox(items, act, 0) : null;
  const tare = result && result.box && result.box.weight > 0 ? result.box.weight : 0;
  o.calc = { items, missing, result, colorMap, boxes: cfg.boxes, act, key: Math.random(), weight: { products: grams, tare, total: grams + tare, noWeight } };
}

async function setOrder(o) {
  current = o;
  if (o) { o.t0 = Date.now(); await compute(o); }
  if (current === o) render();
}

async function toggleBox(i) {
  const { boxes } = await loadConfig();
  await saveConfig({ boxesV2: boxes.map((b, j) => j === i ? { ...b, active: b.active === false } : b) });
  if (current) { await compute(current); render(); if (modal) openModal(current); }
}

// =====================================================================
// 3. Planilha (Google Sheets via Apps Script) e brinde
// =====================================================================
const sheetCall = (action, nome) => new Promise(res => {
  try {
    chrome.runtime.sendMessage({ type: 'sheet', action, nome }, r => {
      const err = chrome.runtime.lastError;
      res(r || { ok: false, erro: err ? err.message : 'sem resposta da extensão' });
    });
  } catch (e) { res({ ok: false, erro: String(e) }); }
});
const envioOf = o => (o && o.sheet && o.sheet.ok ? [...new Set(o.sheet.linhas.map(l => (l.envio || '').trim()).filter(Boolean))] : []);
const brindesOf = o => (o && o.sheet && o.sheet.ok ? o.sheet.linhas.map(l => l.brindes).filter(Boolean) : []);
const brindeConfirmado = new Set();
const brindeKey = o => o.num + '|' + o.customer;
const brindePendente = o => !!o && brindesOf(o).length > 0 && !brindeConfirmado.has(brindeKey(o));

async function sheetLookup(o) {
  const r = await sheetCall('lookup', o.customer);
  o.sheet = r;
  if (o !== current) return;
  render();
  if (brindePendente(o)) showBrinde(o);
}

async function markDone(o, manual) {
  if (o.sheetDone || o.marking) return;
  if (!o.sheet) await sheetLookup(o);
  const s = o.sheet;
  if (!s || (!s.ok && s.erro === 'nao-configurado')) return;
  if (!s.ok) return toast(`Planilha: ${s.erro}`, 'bad');
  if (!s.linhas.length) return toast(`Planilha: ${o.customer} não está em EXPEDIÇÃO. Nada alterado.`, 'bad');
  o.marking = true;
  const r = await sheetCall('done', o.customer);
  o.marking = false;
  if (r.ok && r.atualizadas.length) { o.sheetDone = true; toast(`Planilha: ${o.customer} → PEDIDO PRONTO ✓`, 'ok'); }
  else toast(`Planilha: não atualizou (${r.erro || 'nenhuma linha em EXPEDIÇÃO'}).`, 'bad');
  if (manual || o === current) render();
}

// O Checkout salva sozinho no último bip. Gatilho: conferência 100% (ou sinal de salvar) e o pedido sair da tela.
let progEl = null;
function readProgress() {
  if (!progEl || !progEl.isConnected) {
    progEl = [...document.querySelectorAll('div,span,p,strong,h3,h4')]
      .find(e => e.textContent.length < 120 && /Total de produtos conferidos/i.test(e.textContent) && /\d\s*\/\s*\d/.test(e.textContent)) || null;
  }
  if (!progEl) return null;
  const m = progEl.textContent.match(/([\d.,]+)\s*\/\s*([\d.,]+)/);
  if (!m) return null;
  const n = s => parseFloat(s.replace(/\./g, '').replace(',', '.')) || 0;
  return { done: n(m[1]), total: n(m[2]) };
}
function onSaveSignal(origem) {
  if (IS_NF || !current) return;
  current.saveSignal = Date.now();
  try {
    chrome.storage.local.get('saveLog').then(({ saveLog = [] }) => {
      saveLog.unshift({ quando: new Date().toLocaleString('pt-BR'), origem: String(origem).slice(0, 160), pedido: current ? current.num : '' });
      chrome.storage.local.set({ saveLog: saveLog.slice(0, 15) });
    });
  } catch (e) {}
}
function orderLeft(o) {
  if (o.left) return; o.left = true;
  fecharSep();
  if (o.completed || (o.saveSignal && Date.now() - o.saveSignal < 20000)) markDone(o, false);
}

// Trava: com brinde pendente, Salvar/Alt+S não passam e o aviso volta
document.addEventListener('click', e => {
  if (IS_NF) return;
  const b = e.target.closest && e.target.closest('button');
  if (!b || /^ss-/.test(b.id) || !/^salvar\b/i.test((b.innerText || '').trim())) return;
  if (brindePendente(current)) { e.preventDefault(); e.stopImmediatePropagation(); showBrinde(current); return; }
  onSaveSignal('botão Salvar');
}, true);

// =====================================================================
// 4. Aviso de brinde (só fecha com clique; bloqueia o leitor enquanto aberto)
// =====================================================================
let brindeHost = null;
const swallow = e => { if (!brindeHost && !sepHost) return; e.preventDefault(); e.stopImmediatePropagation(); };
['keydown', 'keypress', 'keyup'].forEach(t => window.addEventListener(t, e => {
  if (brindeHost || sepHost) return swallow(e);
  if (!IS_NF && t === 'keydown' && e.altKey && (e.key === 's' || e.key === 'S')) {
    if (brindePendente(current)) { e.preventDefault(); e.stopImmediatePropagation(); showBrinde(current); }
    else onSaveSignal('atalho Alt+S');
  }
}, true));

function showBrinde(o) {
  if (brindeHost) return;
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  brindeHost = document.createElement('div'); brindeHost.id = 'ss-brinde';
  document.body.appendChild(brindeHost);
  const r = brindeHost.attachShadow({ mode: 'open' });
  r.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .ov{position:fixed;inset:0;background:rgba(10,12,16,.6);display:flex;align-items:center;justify-content:center;z-index:2147483647}
  .card{background:#facc15;color:#111;border-radius:18px;padding:28px 32px;width:min(540px,92vw);box-shadow:0 20px 60px rgba(0,0,0,.5);text-align:center}
  .ic{font-size:56px;line-height:1}.t{font-size:13px;font-weight:800;letter-spacing:.08em;margin-top:8px}
  .c{font-size:14px;margin-top:4px;opacity:.75}.b{font-size:26px;font-weight:800;margin:16px 0 8px;line-height:1.3}
  .h{font-size:12px;opacity:.7;margin-bottom:18px}
  button{font:inherit;font-size:17px;font-weight:800;border:0;border-radius:10px;padding:14px 26px;background:#111;color:#fff;cursor:pointer}</style>
  <div class="ov"><div class="card" role="alertdialog">
    <div class="ic">🎁</div><div class="t">ESTE PEDIDO TEM BRINDE</div><div class="c">${esc(o.customer)} · Pedido ${esc(o.num)}</div>
    <div class="b">${brindesOf(o).map(esc).join('<br>')}</div>
    <div class="h">A conferência fica travada até você confirmar. O leitor não funciona com este aviso aberto.</div>
    <button type="button">🎁 Brinde colocado</button></div></div>`;
  r.querySelector('button').addEventListener('click', () => {
    brindeConfirmado.add(brindeKey(o));
    brindeHost.remove(); brindeHost = null; render();
    baixarBrindeWMS(o);
  });
}

// 5. Separação no WMS: pedido ainda não separado (etiqueta da prateleira + produto bipados no WMS)
//    trava o leitor do Checkout até separar. WMS fora do ar ou não configurado: não trava, só avisa.
// =====================================================================
let sepHost = null;
const wmsCall = m => new Promise(res => {
  try { chrome.runtime.sendMessage({ type: 'wms', ...m }, x => res(x || { ok: false, erro: 'sem resposta' })); }
  catch (e) { res({ ok: false, erro: String(e) }); }
});
function fecharSep() { if (sepHost) { sepHost.remove(); sepHost = null; } }
async function checarSeparacao(o) {
  if (IS_NF || !o) return;
  let exigir = true;
  try { exigir = (await chrome.storage.local.get(['exigirSep'])).exigirSep !== false; } catch (e) {}
  if (!exigir) return;
  const r = await wmsCall({ action: 'separacao', pedido: o.numero || o.num, pedidoId: o.pedidoId || o.num });
  if (current !== o) return;
  if (!r.ok) { if (r.erro !== 'nao-configurado') toast(`WMS: não consegui conferir a separação (${r.erro || 'erro'}). A conferência não foi travada.`, 'bad'); return; }
  if (r.separado) { fecharSep(); toast(`Separado no WMS por ${r.usuario || '—'}`, 'ok'); return; }
  mostrarSep(o, r);
}
function mostrarSep(o, r) {
  fecharSep();
  if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  sepHost = document.createElement('div'); sepHost.id = 'ss-separacao';
  document.body.appendChild(sepHost);
  const sh = sepHost.attachShadow({ mode: 'open' });
  const num = o.numero || o.num;
  sh.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
  .ov{position:fixed;inset:0;background:rgba(10,12,16,.65);display:flex;align-items:center;justify-content:center;z-index:2147483647}
  .card{background:#fff;color:#111;border-top:8px solid #dc2626;border-radius:18px;padding:28px 32px;width:min(560px,92vw);box-shadow:0 20px 60px rgba(0,0,0,.5);text-align:center}
  .t{font-size:13px;font-weight:800;letter-spacing:.08em;color:#b91c1c}.c{font-size:14px;margin-top:4px;opacity:.75}
  .b{font-size:24px;font-weight:800;margin:14px 0 8px;line-height:1.3}.h{font-size:14px;line-height:1.5;opacity:.8;margin-bottom:18px}
  button{font:inherit;font-size:17px;font-weight:800;border:0;border-radius:10px;padding:14px 26px;background:#111;color:#fff;cursor:pointer}
  .card{position:relative}.x{position:absolute;top:10px;right:12px;width:40px;height:40px;padding:0;border-radius:50%;background:#f1f1f1;color:#111;font-size:22px;line-height:1}
  .sair{display:block;margin:12px auto 0;background:none;color:#555;font-size:14px;font-weight:600;padding:8px;text-decoration:underline}</style>
  <div class="ov"><div class="card" role="alertdialog">
    <button type="button" class="x" title="Fechar e sair do pedido" aria-label="Fechar e sair do pedido">×</button>
    <div class="t">CONFERÊNCIA TRAVADA</div><div class="c">${esc(o.customer || '')} · Pedido ${esc(num)}</div>
    <div class="b">${r.encontrado ? (r.status === 'SEPARANDO' ? `Separação em andamento${r.usuario ? ' (' + esc(r.usuario) + ')' : ''}` : 'Pedido ainda não separado') : 'Pedido fora da lista de separação'}</div>
    <div class="h">${r.encontrado ? 'Separe o pedido no WMS (bipando a etiqueta da prateleira e o produto) e conclua. O leitor não funciona com este aviso aberto.'
      : 'O WMS não achou este pedido. Abra Separação no WMS e toque em "Atualizar do Bling". Se continuar fora, confira em Administração › Separação as situações escolhidas.'}</div>
    <button type="button" class="ver">Já separei, verificar de novo</button>
    <button type="button" class="sair">Fechar e sair do pedido</button></div></div>`;
  // Fechar não libera a conferência: tira o aviso e recarrega o Checkout vazio, sem o pedido aberto.
  const sair = () => { fecharSep(); current = null; location.assign(location.origin + location.pathname); };
  sh.querySelector('.x').addEventListener('click', sair);
  sh.querySelector('.sair').addEventListener('click', sair);
  sh.querySelector('.ver').addEventListener('click', async e => { e.target.textContent = 'Verificando…'; await checarSeparacao(o); if (sepHost) e.target.textContent = 'Já separei, verificar de novo'; });
}

// WMS: "Brinde colocado" dá baixa do brinde no estoque do Bling (se o WMS estiver configurado em ⚙)
async function baixarBrindeWMS(o) {
  const texto = brindesOf(o).join(' + ');
  if (!texto) return;
  const r = await new Promise(res => {
    try { chrome.runtime.sendMessage({ type: 'wms', action: 'brinde', pedido: o.num, cliente: o.customer, texto }, x => res(x || { ok: false, erro: 'sem resposta' })); }
    catch (e) { res({ ok: false, erro: String(e) }); }
  });
  if (!r.ok && r.erro === 'nao-configurado') return;
  if (r.repetido) return;
  if (r.ok && r.baixados && r.baixados.length) toast(`Estoque: brinde baixado no Bling (${r.baixados.join(', ')})`, 'ok');
  if (r.semMapa && r.semMapa.length) toast(`Brinde sem SKU no WMS, baixe à mão: ${r.semMapa.join(', ')}`, 'bad');
  if (!r.ok && r.erro) toast(`WMS: ${r.erro}`, 'bad');
}

function toast(msg, kind) {
  const t = document.createElement('div');
  Object.assign(t.style, { position: 'fixed', left: '50%', top: '18px', transform: 'translateX(-50%)', zIndex: 2147483647,
    background: kind === 'ok' ? '#15803d' : '#b45309', color: '#fff', padding: '12px 18px', borderRadius: '10px',
    font: '600 14px/1.35 system-ui,sans-serif', boxShadow: '0 8px 24px rgba(0,0,0,.4)', maxWidth: '90vw' });
  t.textContent = msg; document.body.appendChild(t);
  setTimeout(() => t.remove(), kind === 'ok' ? 4000 : 9000);
}

// =====================================================================
// 5. Interface: blocos compartilhados
// =====================================================================
const BASE_CSS = `:host{all:initial}*{box-sizing:border-box;font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
.note{font-size:12px;color:var(--mute);line-height:1.45}
.kpi{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:10px 0}
.kpi div{background:var(--soft);border-radius:8px;padding:8px 10px}
.kpi small{display:block;color:var(--mute);font-size:11px}.kpi b{font-size:15px}
.leg{display:flex;gap:8px;align-items:flex-start;padding:6px 0;border-bottom:1px solid var(--line);font-size:13px}
.sw{width:13px;height:13px;border-radius:3px;flex:none;margin-top:2px}
.warn{background:#fff7ed;color:#9a3412;border-radius:8px;padding:9px 10px;font-size:12.5px;margin:8px 0;line-height:1.45}
.miss{background:#fef2f2;border:1.5px solid #ef4444;color:#7f1d1d;border-radius:10px;padding:10px 12px;margin:0 0 12px;font-size:13px;line-height:1.45}
.miss b.h{display:block;font-size:14px;color:#b91c1c;margin-bottom:4px}
.miss ul{margin:6px 0 8px;padding-left:18px}.miss li{margin:2px 0}
.miss .sku{font-family:ui-monospace,Consolas,monospace;font-size:12px;background:#fee2e2;border-radius:4px;padding:0 4px}
.miss button{border:0;border-radius:7px;padding:7px 11px;background:#b91c1c;color:#fff;font-weight:700;cursor:pointer;font-size:12px}
.badge{display:inline-block;background:#ef4444;color:#fff;font-size:12px;font-weight:700;border-radius:999px;padding:3px 10px;margin-left:10px;vertical-align:middle}
.wt{background:#f5f3ff;border:1px solid #ddd6fe;color:#4c1d95;border-radius:10px;padding:8px 12px;margin:0 0 10px;display:flex;gap:10px;align-items:center;font-size:20px}
.wt small{display:block;font-size:11px;color:#7c3aed;font-weight:600}.wt b{font-size:16px;display:block}.wt span{display:block;font-size:11px;color:#6d28d9}.wt .nw{color:#b45309;font-weight:600}
.ship{background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;border-radius:10px;padding:8px 12px;margin:0 0 10px;display:flex;gap:10px;align-items:center;font-size:20px}
.ship small{display:block;font-size:11px;color:#3b82f6;font-weight:600}.ship b{font-size:16px}
.gift{background:#facc15;color:#111;border-radius:10px;padding:10px 12px;font-weight:700;margin:10px 0;display:flex;gap:8px;align-items:center}
.gift.ok{background:#dcfce7;color:#166534;font-weight:600}
.sheet{font-size:12px;margin:8px 0;color:var(--mute)}.sheet.ok{color:#16a34a}.sheet.bad{color:#d97706}
.chips{display:flex;gap:5px;align-items:center;flex-wrap:wrap}.chips span{font-size:11px;color:var(--mute);margin-right:2px}
.chip{border:1px solid var(--ink);background:var(--ink);color:var(--bg);border-radius:999px;padding:3px 9px;font-size:12px;font-weight:600;cursor:pointer}
.chip.off{background:transparent;color:var(--mute);border-color:var(--line);text-decoration:line-through}
.stage{position:relative;background:linear-gradient(#fafbfc,#e9ecf1);border-radius:10px;overflow:hidden}
.stage canvas{display:block;width:100%!important;height:100%!important}
.ctrl{display:flex;align-items:center;gap:8px;margin-top:8px}
.ctrl input{flex:1;accent-color:#16a34a}
.ctrl button{border:0;background:var(--ink);color:var(--bg);border-radius:6px;width:34px;height:30px;cursor:pointer;font-size:13px}
.stepbox{background:var(--soft);border-radius:8px;padding:9px 11px;margin-top:8px;font-size:13px;line-height:1.4;min-height:54px}
.stepbox b{display:block;font-size:14px}.stepbox span{color:var(--mute)}
.mark{margin-top:6px;width:100%;border:0;border-radius:8px;padding:9px;background:#15803d;color:#fff;font-weight:600;cursor:pointer}
`;

function headline(o) {
  const c = o && o.calc;
  if (!c) return { title: '…', bad: false };
  if (!c.items.length) return { title: o.lines.length ? 'Sem medidas' : 'Sem itens', bad: true };
  if (!c.act.length) return { title: 'Nenhuma caixa ativa', bad: true };
  return c.result.ok ? { title: 'Caixa ' + c.result.box.id, bad: false } : { title: 'Não cabe em uma caixa', bad: true };
}

const fmtW = g => g >= 1000 ? (g / 1000).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' kg' : Math.round(g) + ' g';
function weightHTML(o) {
  const w = o.calc && o.calc.weight; if (!w || !w.total) return '';
  const nw = w.noWeight;
  return `<div class="wt">⚖️ <div><small>Peso total do pedido${nw.length ? ' (parcial)' : ''}</small><b>${fmtW(w.total)}</b>
    <span>produtos ${fmtW(w.products)}${w.tare ? ' + caixa ' + fmtW(w.tare) : ''}</span>
    ${nw.length ? `<span class="nw">sem peso cadastrado: ${nw.map(x => `${x.qty}× ${esc(x.sku)}`).join(', ')}</span>` : ''}</div></div>`;
}
function envioHTML(o) {
  if (o.nf) return '';
  const e = envioOf(o); if (!e.length) return '';
  return `<div class="ship">🚚 <div><small>Forma de envio</small><b>${e.map(esc).join(' / ')}</b></div></div>`;
}
function giftHTML(o) {
  if (o.nf) return '';
  const b = brindesOf(o);
  if (!b.length) return '';
  return brindePendente(o)
    ? `<div class="gift">🎁 <div>Brinde: ${b.map(esc).join(' + ')}<br><small style="font-weight:500">confirme no aviso para liberar a conferência</small></div></div>`
    : `<div class="gift ok">✓ Brinde colocado: ${b.map(esc).join(' + ')}</div>`;
}
function sheetHTML(o) {
  if (o.nf || !o.sheet) return '';
  const s = o.sheet;
  if (o.sheetDone) return '<div class="sheet ok">Planilha: PEDIDO PRONTO ✓</div>';
  if (s.ok && s.linhas.length) return `<div class="sheet">Planilha: em EXPEDIÇÃO · muda para PEDIDO PRONTO ao concluir a conferência</div><button class="mark" data-act="mark">✓ Marcar PEDIDO PRONTO agora</button>`;
  if (s.ok) return '<div class="sheet bad">Planilha: cliente não está em EXPEDIÇÃO</div>';
  if (s.erro !== 'nao-configurado') return `<div class="sheet bad">Planilha: ${esc(s.erro)}</div>`;
  return '';
}
function chipsHTML(o) {
  return '<div class="chips"><span>Caixas:</span>' + o.calc.boxes.map((b, i) =>
    `<button class="chip${b.active === false ? ' off' : ''}" data-chip="${i}" title="Clique para ${b.active === false ? 'ativar' : 'desativar'}">${esc(b.id)}</button>`).join('') + '</div>';
}
function detailsHTML(o) {
  const c = o.calc; if (!c) return '';
  const r = c.result;
  let h = '';
  if (r && !r.ok) h += `<div class="warn"><b>Não cabe inteiro nem na caixa ${esc(r.box.id)}.</b> Mostrando o máximo que entra (${r.placed.length} de ${c.items.length}).</div>`;
  if (!c.act.length) h += '<div class="warn">Todas as caixas estão desativadas. Ative pelo menos uma.</div>';
  if (r) {
    h += `<div class="kpi"><div><small>Itens</small><b>${r.placed.length}${r.ok ? '' : ' de ' + c.items.length}</b></div>
      <div><small>Ocupação</small><b>${Math.round(r.fill * 100)}%</b></div>
      <div><small>Altura usada</small><b>${(r.usedHeight / 10).toFixed(1)} de ${(r.inner[2] / 10).toFixed(1)} cm</b></div>
      <div><small>Medida interna</small><b style="font-size:12px">${fmt(r.inner)}</b></div></div>`;
    const count = {}; r.placed.forEach(p => { (count[p.item.sku] = count[p.item.sku] || { n: 0, it: p.item }).n++; });
    h += Object.entries(count).map(([s, { n, it }]) => `<div class="leg"><span class="sw" style="background:${c.colorMap[s]}"></span><div><b>${n}×</b> ${esc(it.name)}<br><small style="color:var(--mute)">${esc(s)} · ${it.shape === 'cyl' ? `cilindro Ø ${+(it.dims[0] / 10).toFixed(1)} × ${+(it.dims[2] / 10).toFixed(1)} cm` : fmt(it.dims)}</small></div></div>`).join('');
    const out = {}; (r.left || []).forEach(i => { (out[i.sku] = out[i.sku] || { n: 0, it: i }).n++; });
    if (Object.keys(out).length) h += '<div class="warn"><b>Ficou de fora:</b><br>' + Object.values(out).map(({ n, it }) => `${n}× ${esc(it.name)}`).join('<br>') + '</div>';
  }
  return h;
}
function missingHTML(o) {
  const m = o.calc && o.calc.missing; if (!m || !m.length) return '';
  const n = m.reduce((a, x) => a + x.qty, 0);
  return `<div class="miss"><b class="h">⚠️ ${m.length} produto${m.length > 1 ? 's' : ''} sem medida (${n} un.) ficaram FORA do cálculo</b>
    A caixa indicada pode ser pequena demais: confira antes de fechar.
    <ul>${m.map(x => `<li><b>${x.qty}×</b> <span class="sku">${esc(x.sku)}</span> ${esc(x.desc && x.desc !== x.sku ? '· ' + x.desc : '')}</li>`).join('')}</ul>
    <button data-act="addmissing">Cadastrar medidas agora</button></div>`;
}
function stepHTML(v, n, p) {
  if (!v || !v.total) return '';
  if (!n) return '<b>Caixa vazia</b><span>Aperte ▶ para montar item por item.</span>';
  return `<b>Passo ${n}/${v.total} · ${esc(p.item.name)}</b><span>${esc(v.sentence(n))}</span>`;
}
function wireActions(root, o) {
  root.querySelectorAll('[data-chip]').forEach(b => b.onclick = () => toggleBox(+b.dataset.chip));
  root.querySelectorAll('[data-act="addmissing"]').forEach(b => b.onclick = () => {
    const m = o.calc.missing;
    const q = new URLSearchParams({ add: m.map(x => x.sku).join('|'), nomes: m.map(x => x.desc || '').join('|') });
    window.open(chrome.runtime.getURL('options.html') + '?' + q.toString(), '_blank');
  });
  root.querySelectorAll('[data-act="mark"]').forEach(b => b.onclick = () => { b.disabled = true; b.textContent = 'Atualizando…'; markDone(o, true); });
}

// =====================================================================
// 6. Cartão compacto, ancorado na linha do título da lista de itens
// =====================================================================
let card = null, anchorEl = null, qtyEl = null, headEl = null;
const ANCHOR_RX = IS_NF ? /^Itens da nota fiscal$/i : /^Itens do pedido para separa/i;
const leaf = rx => [...document.querySelectorAll('label,h1,h2,h3,h4,h5,div,span,p,strong,th')]
  .find(e => e.children.length === 0 && rx.test(e.textContent.trim())) || null;
function findAnchor() {
  if (anchorEl && anchorEl.isConnected) return anchorEl;
  return (anchorEl = leaf(ANCHOR_RX));
}
// Checkout: campo "Quantidade de itens" (o cartão copia largura, altura e posição dele)
function findQty() {
  if (IS_NF) return null;
  if (qtyEl && qtyEl.isConnected) return qtyEl;
  const lb = leaf(/^Quantidade de itens$/i); if (!lb) return null;
  let box = lb.parentElement;
  for (let i = 0; i < 4 && box; i++, box = box.parentElement) { const inp = box.querySelector('input'); if (inp) return (qtyEl = inp); }
  return null;
}
// Cabeçalho da tabela de itens (Localização/Conferidos/Total) — o cartão fica centralizado no vão até ele
function findHead() {
  if (headEl && headEl.isConnected) return headEl;
  const t = leaf(/^Localiza[cç][aã]o$/i) || leaf(/^Produto$/i); if (!t) return null;
  // usa a faixa do cabeçalho (thead / bloco com fundo próprio), não o texto dentro dela
  let e = t.closest('thead, table');
  if (!e) { e = t; for (let i = 0; i < 4 && e.parentElement; i++) { if (getComputedStyle(e).backgroundColor !== 'rgba(0, 0, 0, 0)') break; e = e.parentElement; } }
  return (headEl = e);
}
function placeCard() {
  if (!card) return;
  const q = findQty();
  if (q) {
    const qr = q.getBoundingClientRect();
    const hd = findHead(); const hh = findAnchor();
    const below = hd ? hd.getBoundingClientRect().top : hh ? hh.getBoundingClientRect().bottom + 20 : qr.bottom + qr.height + 20;
    const top = (qr.bottom + below) / 2 - qr.height / 2;
    Object.assign(card.style, { left: qr.left + 'px', top: top + 'px', width: qr.width + 'px', height: qr.height + 'px', right: '', bottom: '' });
    card.style.visibility = top < 0 || top > innerHeight - 10 || !qr.width ? 'hidden' : 'visible';
    card.dataset.mode = 'qty';
    return;
  }
  card.dataset.mode = 'head';
  const h = findAnchor();
  if (!h) { Object.assign(card.style, { top: '', left: '', width: '', height: '', bottom: '24px', right: '24px' }); card.style.visibility = 'visible'; return; }
  const r = h.getBoundingClientRect();
  let blk = h;
  while (blk && blk.parentElement && /^inline/.test(getComputedStyle(blk).display)) blk = blk.parentElement;
  const right = blk.getBoundingClientRect().right;
  const ch = card.offsetHeight || 40;
  const top = r.top + r.height / 2 - ch / 2;
  Object.assign(card.style, { top: Math.max(4, top) + 'px', bottom: '', left: '', width: '', height: '', right: Math.max(8, innerWidth - right) + 'px' });
  card.style.visibility = top < 0 || top > innerHeight - 20 ? 'hidden' : 'visible';
}
window.addEventListener('scroll', placeCard, true);
window.addEventListener('resize', placeCard);

function renderCard() {
  const o = current;
  if (!o || !o.calc) { if (card) { card.remove(); card = null; } return; }
  if (!card) {
    card = document.createElement('div'); card.id = 'ss-calc-caixa';
    Object.assign(card.style, { position: 'fixed', zIndex: 2147483000, visibility: 'hidden' });
    document.body.appendChild(card);
    card.attachShadow({ mode: 'open' });
  }
  // visual copiado do campo do Bling ao lado (fundo, borda, cantos, fonte)
  const q = findQty(), cs = q ? getComputedStyle(q) : null;
  const bg = cs ? cs.backgroundColor : '#16181d', bd = cs ? cs.borderColor : '#3f444d', rad = cs ? cs.borderRadius : '10px', ff = cs ? cs.fontFamily : 'system-ui,sans-serif';
  const hl = headline(o);
  const b = brindesOf(o);
  const pend = brindePendente(o);
  const sh = o.sheet;
  const sheetTag = o.nf || !sh || (!sh.ok && sh.erro === 'nao-configurado') ? '' :
    o.sheetDone ? '<span class="s ok" title="Planilha: PEDIDO PRONTO">✓ planilha</span>' :
    sh.ok && sh.linhas.length ? '' : '<span class="s bad" title="Cliente não está em EXPEDIÇÃO na planilha">⚠ planilha</span>';
  const miss = o.calc.missing;
  const env = envioOf(o);
  const wt = o.calc.weight;
  card.shadowRoot.innerHTML = `<style>:host{all:initial}*{box-sizing:border-box;font-family:${ff}}
  .c{width:100%;height:100%;display:flex;align-items:center;gap:8px;padding:0 4px 0 12px;cursor:pointer;
     background:${pend ? '#facc15' : bg};color:${pend ? '#111' : '#fff'};border:1px solid ${pend ? '#facc15' : '#2fb45a'};border-radius:${rad};
     box-shadow:0 0 0 0 rgba(47,180,90,0);transition:box-shadow .15s, border-color .15s;white-space:nowrap;overflow:hidden}
  .c:hover{box-shadow:0 0 0 3px rgba(47,180,90,.25)}
  .t{font-size:14px;font-weight:700;flex:none}.t.bad{color:${pend ? '#7c2d12' : '#fbbf24'}}
  .m{font-size:11px;font-weight:700;color:${pend ? '#7c2d12' : '#fb923c'};overflow:hidden;text-overflow:ellipsis;min-width:0}
  .g{font-size:12px;font-weight:700;overflow:hidden;text-overflow:ellipsis;min-width:0}
  .gok{font-size:11px;color:#86efac}
  .s{font-size:11px;font-weight:600;overflow:hidden;text-overflow:ellipsis;min-width:0}.s.ok{color:#86efac}.s.bad{color:#fdba74}
  .e{font-size:13px;font-weight:700;color:${pend ? "#111" : "#93c5fd"};overflow:hidden;text-overflow:ellipsis;min-width:0;flex-shrink:0;max-width:42%}
  .w{font-size:12px;font-weight:700;color:${pend ? '#111' : '#c4b5fd'};flex-shrink:0;white-space:nowrap}
  .sp{flex:1}
  .v{font-size:12px;font-weight:700;color:${pend ? '#111' : '#fff'};background:${pend ? 'rgba(0,0,0,.12)' : '#2fb45a'};border-radius:6px;padding:4px 8px;flex:none}</style>
  <div class="c" id="c" role="button" tabindex="-1" title="${esc(miss.length ? 'Sem medida: ' + miss.map(m => m.qty + '× ' + m.sku).join(', ') : 'Ver a caixa e a montagem em 3D')}">
    <span class="t${hl.bad ? ' bad' : ''}" title="${esc(hl.title)}">${hl.bad ? '⚠️ ' + esc(hl.title) : '📦 ' + esc(o.calc.result.box.id)}</span>
    ${env.length ? `<span class="e" title="Forma de envio (planilha)">🚚 ${esc(env.join(' / '))}</span>` : ''}
    ${wt && wt.total ? `<span class="w" title="Peso total${wt.noWeight.length ? ' (parcial: ' + wt.noWeight.length + ' sem peso)' : ''}">⚖ ${fmtW(wt.total)}${wt.noWeight.length ? '*' : ''}</span>` : ''}
    ${pend ? `<span class="g">🎁 ${esc(b.join(' + '))}</span>` : ''}
    ${miss.length ? `<span class="m" title="${miss.length} produto(s) sem medida">⚠ ${miss.length} s/ medida</span>` : ''}
    ${sheetTag}
    <span class="sp"></span><span class="v">3D</span>
  </div>`;
  card.shadowRoot.getElementById('c').onclick = () => openModal(o);
  placeCard(); requestAnimationFrame(placeCard);
}

// =====================================================================
// 8. 3D grande (modal)
// =====================================================================
let modal = null, mViewer = null;
function closeModal() {
  if (mViewer) { mViewer.dispose(); mViewer = null; }
  if (modal) { modal.remove(); modal = null; }
  document.removeEventListener('keydown', modalKey, true);
}
function modalKey(e) { if (e.key === 'Escape' && !brindeHost) { e.stopPropagation(); closeModal(); } }
function openModal(o) {
  closeModal();
  if (!o.calc) return;
  modal = document.createElement('div'); modal.id = 'ss-calc-caixa-modal';
  document.body.appendChild(modal);
  const root = modal.attachShadow({ mode: 'open' });
  const hl = headline(o);
  root.innerHTML = `<style>${BASE_CSS}
  .ov{--bg:#fff;--ink:#16181d;--mute:#6b7280;--line:#eceef1;--soft:#f4f5f7;position:fixed;inset:0;background:rgba(10,12,16,.6);display:flex;align-items:center;justify-content:center;padding:16px;z-index:2147483646}
  .modal{background:#fff;color:#16181d;border-radius:14px;width:min(1120px,100%);height:min(760px,100%);display:grid;grid-template-rows:auto 1fr;overflow:hidden;box-shadow:0 20px 60px rgba(0,0,0,.4);font-size:14px}
  .mh{display:flex;align-items:center;gap:14px;padding:12px 18px;border-bottom:1px solid #e5e7eb}
  .mh small{color:#6b7280;font-size:12px}.big{font-size:22px;font-weight:800}.big.bad{color:#b45309}
  .x{margin-left:auto;border:0;background:none;font-size:24px;cursor:pointer;color:#6b7280}
  .mb{display:grid;grid-template-columns:minmax(0,1fr) 320px;min-height:0}
  .left{display:flex;flex-direction:column;padding:12px;min-height:0}.stage{flex:1;min-height:0}
  .side{border-left:1px solid #e5e7eb;padding:14px 16px;overflow:auto}</style>
  <div class="ov"><div class="modal" role="dialog" aria-modal="true">
    <div class="mh"><div><small>${o.nf ? '' : 'Pedido '}${esc(o.num)} · ${esc(o.customer || '')}${envioOf(o).length ? ' · 🚚 ' + esc(envioOf(o).join(' / ')) : ''}</small><div class="big${hl.bad ? ' bad' : ''}">${esc(hl.title)}${o.calc.missing.length ? `<span class="badge">⚠ ${o.calc.missing.length} sem medida</span>` : ''}</div></div>
      <div id="chips"></div><button class="x" id="close" aria-label="Fechar">×</button></div>
    <div class="mb">
      <div class="left"><div class="stage" id="stage"></div>
        <div class="ctrl"><button id="play">▶</button><input type="range" id="step" min="0" max="0" value="0"></div>
        <div class="stepbox" id="stepbox"></div></div>
      <div class="side">${envioHTML(o)}${weightHTML(o)}${missingHTML(o)}${giftHTML(o)}${detailsHTML(o)}${sheetHTML(o)}</div>
    </div></div></div>`;
  const $ = s => root.querySelector(s);
  $('#chips').innerHTML = chipsHTML(o);
  wireActions(root, o);
  $('#close').onclick = closeModal;
  $('.ov').addEventListener('click', e => { if (e.target.classList.contains('ov')) closeModal(); });
  document.addEventListener('keydown', modalKey, true);
  const r = o.calc.result;
  if (!r || !r.placed.length) { $('.left').style.display = 'none'; return; }
  mViewer = new Viewer($('#stage'), { onStep: (n, p) => { $('#step').value = n; $('#stepbox').innerHTML = stepHTML(mViewer, n, p); } });
  mViewer.build(r, s => o.calc.colorMap[s]);
  $('#step').max = mViewer.total; $('#step').value = mViewer.total;
  $('#step').addEventListener('input', () => { mViewer.pause(); $('#play').textContent = '▶'; mViewer.show(+$('#step').value, true); });
  $('#play').onclick = () => { const on = mViewer.play(() => ($('#play').textContent = '▶')); $('#play').textContent = on ? '❚❚' : '▶'; };
}

// =====================================================================
// 9. Ciclo
// =====================================================================
const relevant = () => !IS_NF || /^#(edit|add|duplicate)/.test(location.hash);
function render() {
  if (!relevant()) { if (card) { card.remove(); card = null; } return; }
  renderCard();
}

function tick() {
  placeCard();
  if (IS_NF) { if (/^#(edit|add|duplicate)/.test(location.hash)) pollNF(); else if (current || nfSig) { nfSig = null; setOrder(null); } return; }
  const o = current; if (!o) return;
  if (onScreen(o)) {
    o.seen = true;
    const pr = readProgress();
    if (pr && pr.total > 0 && pr.done >= pr.total) o.completed = true;
  } else if (o.seen || Date.now() - o.t0 > 15000) {
    orderLeft(o); current = null; render();
  }
}

// Extensão atualizada/recarregada com a página aberta: este script fica "órfão" e não consegue
// mais falar com o Chrome. Limpa tudo da tela e pede F5, em vez de deixar um botão morto.
const VERSION = (() => { try { return chrome.runtime.getManifest().version; } catch (e) { return '?'; } })();
let timer = null, dead = false;
function alive() { try { return !!(chrome.runtime && chrome.runtime.id); } catch (e) { return false; } }
function die() {
  if (dead) return; dead = true; clearInterval(timer);
  try { closeModal(); if (card) card.remove(); card = null; if (brindeHost) brindeHost.remove(); brindeHost = null; } catch (e) {}
  toast('Calculadora de caixa foi atualizada. Aperte F5 para recarregar esta página.', 'bad');
}
function safeTick() { if (!alive()) return die(); try { tick(); } catch (e) { if (!alive()) die(); else console.warn('[ss-caixa]', e); } }

(async () => {
  if (IS_NF) window.addEventListener('hashchange', () => { if (!alive()) return die(); tick(); render(); });
  render();
  timer = setInterval(safeTick, 1000);
})();

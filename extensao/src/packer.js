// Smart Shield — escolha de caixa + encaixe 3D (heurística de extreme points)
// Unidades: milímetros. Eixos: x = comprimento, y = largura, z = altura (vertical).
(function (root) {
  const EPS = 1e-6;

  function perms(d) {
    const [a, b, c] = d;
    const all = [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]];
    const seen = new Set(); const out = [];
    for (const p of all) { const k = p.join(','); if (!seen.has(k)) { seen.add(k); out.push(p); } }
    return out;
  }

  function overlap(a, b) {
    return a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS &&
           a.y < b.y + b.l - EPS && b.y < a.y + a.l - EPS &&
           a.z < b.z + b.h - EPS && b.z < a.z + a.h - EPS;
  }

  // Película/caixa fina: a menor medida é bem menor que a do meio. Deve ir deitada sempre que der.
  function isThin(d) { const s = [...d].sort((a, b) => a - b); return s[0] <= 0.35 * s[1]; }
  function standing(item, h) { return isThin(item.dims) && h > Math.min(...item.dims) + EPS ? 1 : 0; }
  function bboxVol(placed, extra) {
    let X = 0, Y = 0, Z = 0;
    for (const p of placed) { X = Math.max(X, p.x + p.w); Y = Math.max(Y, p.y + p.l); Z = Math.max(Z, p.z + p.h); }
    if (extra) { X = Math.max(X, extra.x + extra.w); Y = Math.max(Y, extra.y + extra.l); Z = Math.max(Z, extra.z + extra.h); }
    return X * Y * Z;
  }
  function supported(b, placed) {
    if (b.z <= EPS) return true;
    let area = 0;
    for (const p of placed) {
      if (Math.abs(p.z + p.h - b.z) > EPS) continue;
      const ox = Math.min(b.x + b.w, p.x + p.w) - Math.max(b.x, p.x);
      const oy = Math.min(b.y + b.l, p.y + p.l) - Math.max(b.y, p.y);
      if (ox > 0 && oy > 0) area += ox * oy;
    }
    return area >= 0.6 * b.w * b.l;
  }

  // Tenta encaixar a lista de itens num container [X, Y, Z]. Retorna {placed, left}.
  function packOnce(items, C, opt) {
    const placed = []; const left = [];
    let eps = [{ x: 0, y: 0, z: 0 }];
    const sortEP = (a, b) => opt.epOrder === 'zyx'
      ? (a.z - b.z) || (a.y - b.y) || (a.x - b.x)
      : (a.z - b.z) || (a.x - b.x) || (a.y - b.y);

    for (const it of items) {
      let orients = perms(it.dims);
      if (opt.orient === 'flat') orients.sort((p, q) => p[2] - q[2]);
      else if (opt.orient === 'stand') orients.sort((p, q) => q[2] - p[2]);
      eps.sort(sortEP);
      let done = null;
      if (opt.tight) {
        // avalia todas as posições/orientações: deitado > bloco mais compacto > mais baixo > mais ao fundo
        let best = null, bestKey = null;
        for (const ep of eps) for (const o of orients) {
          const b = { x: ep.x, y: ep.y, z: ep.z, w: o[0], l: o[1], h: o[2] };
          if (b.x + b.w > C[0] + EPS || b.y + b.l > C[1] + EPS || b.z + b.h > C[2] + EPS) continue;
          if (placed.some(p => overlap(p, b))) continue;
          if (!supported(b, placed)) continue;
          const key = [standing(it, b.h), bboxVol(placed, b), b.z, b.y, b.x];
          if (!bestKey || key.some((v, k) => { for (let j = 0; j < k; j++) if (Math.abs(key[j] - bestKey[j]) > EPS) return false; return v < bestKey[k] - EPS; })) { best = b; bestKey = key; }
        }
        done = best;
      } else
      for (const ep of eps) {
        for (const o of orients) {
          const b = { x: ep.x, y: ep.y, z: ep.z, w: o[0], l: o[1], h: o[2] };
          if (b.x + b.w > C[0] + EPS || b.y + b.l > C[1] + EPS || b.z + b.h > C[2] + EPS) continue;
          if (placed.some(p => overlap(p, b))) continue;
          // apoio: precisa estar no chão ou com a base apoiada em algo (sem item flutuando)
          if (!supported(b, placed)) continue;
          done = b; break;
        }
        if (done) break;
      }
      if (!done) { left.push(it); continue; }
      done.item = it; placed.push(done);
      eps.push({ x: done.x + done.w, y: done.y, z: done.z },
               { x: done.x, y: done.y + done.l, z: done.z },
               { x: done.x, y: done.y, z: done.z + done.h });
      // remove pontos que caíram dentro de um item
      eps = eps.filter(e => !placed.some(p =>
        e.x >= p.x - EPS && e.x < p.x + p.w - EPS &&
        e.y >= p.y - EPS && e.y < p.y + p.l - EPS &&
        e.z >= p.z - EPS && e.z < p.z + p.h - EPS));
    }
    return { placed, left };
  }

  const STRATEGIES = [];
  for (const sort of ['area', 'vol', 'long']) STRATEGIES.push({ sort, orient: 'flat', epOrder: 'zyx', tight: true });
  for (const sort of ['vol', 'area', 'long'])
    for (const orient of ['flat', 'stand', 'any'])
      for (const epOrder of ['zyx', 'zxy']) STRATEGIES.push({ sort, orient, epOrder });

  function sortItems(items, how) {
    const v = d => d[0] * d[1] * d[2];
    const s = d => [...d].sort((a, b) => b - a);
    const arr = items.slice();
    if (how === 'vol') arr.sort((a, b) => v(b.dims) - v(a.dims) || a.sku.localeCompare(b.sku));
    if (how === 'area') arr.sort((a, b) => { const A = s(a.dims), B = s(b.dims); return B[0]*B[1] - A[0]*A[1] || a.sku.localeCompare(b.sku); });
    if (how === 'long') arr.sort((a, b) => s(b.dims)[0] - s(a.dims)[0] || a.sku.localeCompare(b.sku));
    return arr;
  }

  // Melhor tentativa num container: tudo dentro, ou o máximo de volume.
  function score(r) {
    return {
      left: r.left.length,
      stand: r.placed.reduce((s, p) => s + standing(p.item, p.h), 0),
      bbox: bboxVol(r.placed),
      vol: r.placed.reduce((s, p) => s + p.w * p.l * p.h, 0),
      height: r.placed.reduce((m, p) => Math.max(m, p.z + p.h), 0),
    };
  }
  // menos itens de fora > menos películas em pé > bloco mais compacto (menos vão) > mais baixo
  function better(a, b) {
    if (a.left !== b.left) return a.left < b.left;
    if (a.left > 0 && Math.abs(a.vol - b.vol) > EPS) return a.vol > b.vol;
    if (a.stand !== b.stand) return a.stand < b.stand;
    if (Math.abs(a.bbox - b.bbox) > EPS) return a.bbox < b.bbox;
    return a.height < b.height - EPS;
  }
  // Melhor tentativa num container.
  function packBest(items, C) {
    let best = null, bestS = null;
    for (const st of STRATEGIES) {
      const r = packOnce(sortItems(items, st.sort), C, st);
      const sc = score(r);
      if (!best || better(sc, bestS)) { best = { ...r, vol: sc.vol, height: sc.height, strategy: st }; bestS = sc; }
    }
    return best;
  }

  // Medidas fixas da caixa: [comprimento, largura, altura]. A altura é sempre o eixo vertical.
  function boxDims(box, folga) {
    const d = box.dims;
    return [d[0] - 2 * folga, d[1] - 2 * folga, d[2] - 2 * folga];
  }

  // Tentativas extras (ordens aleatórias, agrupando por SKU) para não dar falso "não cabe"
  function packHard(items, C, tries) {
    let best = packBest(items, C);
    if (best.left.length === 0) return best;
    const vol = d => d[0] * d[1] * d[2];
    const total = items.reduce((s, i) => s + vol(i.dims), 0);
    if (total > C[0] * C[1] * C[2] + EPS) return best; // volume não fecha, nem tenta
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const groups = {}; items.forEach(i => (groups[i.sku] = groups[i.sku] || []).push(i));
    const keys = Object.keys(groups);
    for (let t = 0; t < tries; t++) {
      const ks = keys.slice().sort(() => rnd() - 0.5);
      const arr = ks.flatMap(k => groups[k]);
      for (const orient of ['flat', 'stand', 'any']) for (const epOrder of ['zyx', 'zxy']) {
        const r = packOnce(arr, C, { orient, epOrder });
        if (r.left.length < best.left.length) {
          const v = r.placed.reduce((s, p) => s + p.w * p.l * p.h, 0);
          const h = r.placed.reduce((m, p) => Math.max(m, p.z + p.h), 0);
          best = { ...r, vol: v, height: h };
          if (!r.left.length) return best;
        }
      }
    }
    return best;
  }

  // items: [{sku, name, dims:[mm,mm,mm]}] (uma entrada por unidade)
  // boxes: [{id, dims:[mm,mm,mm]}]
  // Regra Smart Shield: o pedido inteiro vai numa caixa só. Escolhe a menor (em volume) onde tudo cabe.
  function chooseBox(items, boxes, folga = 0) {
    // ordem de preferência: `ordem` da caixa (menor primeiro); sem ela, o menor volume. A 44 é baixa (60 mm) e por volume vinha antes
    // da 22: fica depois dela, para a película de celular ir na 22 e a 44 sobrar para o tablet (07/12/2026).
    const byVol = boxes.slice().sort((a, b) =>
      (a.ordem ?? a.dims[0]*a.dims[1]*a.dims[2]) - (b.ordem ?? b.dims[0]*b.dims[1]*b.dims[2]));
    for (const b of byVol) {
      const C = boxDims(b, folga);
      const r = packHard(items, C, 40);
      if (r.left.length === 0)
        return { ok: true, box: b, inner: C, placed: r.placed,
                 fill: r.vol / (C[0]*C[1]*C[2]), usedHeight: r.height };
    }
    // não cabe em nenhuma: mostra a maior caixa com o máximo que entra e o que sobrou
    const big = byVol[byVol.length - 1]; const C = boxDims(big, folga);
    const r = packHard(items, C, 40);
    return { ok: false, box: big, inner: C, placed: r.placed, left: r.left,
             fill: r.vol / (C[0]*C[1]*C[2]), usedHeight: r.height };
  }

  const api = { chooseBox, packBest, packHard, boxDims };
  if (typeof module !== 'undefined') module.exports = api; else root.Packer = api;
})(typeof window !== 'undefined' ? window : globalThis);

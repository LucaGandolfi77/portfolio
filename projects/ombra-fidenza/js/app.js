// Ombra di Fidenza — map, scatter and tables over the files built by pipeline/build.py.
// World coordinates are local metres: x east, y north. The city base keeps the
// x/z (z south) of projects/fidenza-3d, so its points are drawn with y = -z.

const $ = (s) => document.querySelector(s);
const fmt = (v, d = 1) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
const signed = (v, d = 1) => (v > 0 ? '+' : v < 0 ? '−' : '') + fmt(Math.abs(v), d);
const pct = (v) => `${Math.round(v * 100)}%`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

async function load() {
  const get = (f) => fetch(`./data/${f}`).then((r) => { if (!r.ok) throw new Error(f); return r.json(); });
  const img = (f) => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = `./data/${f}`; });
  const [stats, cells, streets, places, base, heatImg, canopyImg] = await Promise.all([
    get('stats.json'), get('cells.json'), get('streets.json'), get('places.json'), get('base.json'),
    img('heat.png'), img('canopy.png'),
  ]);
  return { stats, cells, streets, places, base, heatImg, canopyImg };
}

function heatColor(stops, v) {
  if (v <= stops[0][0]) return `rgb(${stops[0][1]})`;
  for (let i = 1; i < stops.length; i++) {
    const [b, cb] = stops[i];
    const [a, ca] = stops[i - 1];
    if (v <= b) {
      const f = (v - a) / (b - a);
      return `rgb(${ca.map((c, k) => Math.round(c + (cb[k] - c) * f)).join(',')})`;
    }
  }
  return `rgb(${stops[stops.length - 1][1]})`;
}

function css(name) { return getComputedStyle(document.documentElement).getPropertyValue(name).trim(); }

/* ------------------------------------------------------------------ tiles */
function renderTiles({ stats }) {
  const u = stats.urban;
  const t = stats.town;
  const tiles = [
    [`${signed(u.least_canopy_q)} °C`, `il quarto di zone costruite con meno chioma, rispetto alla mediana dell'area (le più alberate: ${signed(u.most_canopy_q)} °C)`],
    [`${signed(u.slope_per_10pct)} °C`, `ogni 10 punti di chioma in più, nelle zone costruite (${signed(u.slope_per_10pct_given_built)} °C a parità di cemento)`],
    [`${fmt(t.median_c, 0)} °C`, `temperatura tipica del suolo a mezzogiorno d'estate; il 5% più caldo supera i ${fmt(t.p95_c, 0)} °C`],
    [`${t.osm_trees}`, `alberi singoli mappati su OpenStreetMap nell'area: la chioma ne mostra molti di più`],
  ];
  $('#tiles').innerHTML = tiles.map(([b, s]) => `<div class="tile"><b>${b}</b><span>${s}</span></div>`).join('');
  $('#method-numbers').textContent =
    `Numeri: ${u.cells} riquadri urbani da 250 m; correlazione chioma–calore r = ${fmt(u.pearson, 2)} ` +
    `(Spearman ${fmt(u.spearman, 2)}). Una correlazione moderata: la chioma spiega una parte del calore, non tutto. ` +
    `A parità di chioma, 10 punti di suolo costruito in più valgono ${signed(u.built_per_10pct_given_canopy)} °C. ` +
    `Chioma ≥ 3 m su tutta l'area: ${pct(t.canopy_share)}. Dati elaborati il ${new Date(stats.built).toLocaleDateString('it-IT')}.`;
  $('#scene-list').textContent = `Passaggi usati: ${stats.landsat.map((s) => new Date(s.date).toLocaleDateString('it-IT')).join(', ')}.`;
}

/* -------------------------------------------------------------------- map */
function makeMap(data) {
  const { stats, cells, base, heatImg, canopyImg } = data;
  const canvas = $('#map');
  const ctx = canvas.getContext('2d');
  const tip = $('#tip');
  const ext = stats.extent;
  const layers = { heat: true, canopy: true, trees: true, cells: false };
  const cellIndex = new Map(cells.cells.map((c) => [`${c.i},${c.j}`, c]));
  let highlight = null; // { ways } | { x, y, r } | { cell }
  let W = 0; let H = 0; let dpr = 1;
  const view = { cx: 0, cy: -400, s: 0.25 };

  function home() {
    // The historic centre and the first ring of neighbourhoods.
    view.cx = -30; view.cy = -400;
    view.s = Math.min(W / 3400, H / 2600);
  }
  function resize() {
    const r = canvas.getBoundingClientRect();
    dpr = Math.min(devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    if (!resize.done) { home(); resize.done = true; }
    draw();
  }
  const sx = (x) => (x - view.cx) * view.s + W / 2;
  const sy = (y) => (view.cy - y) * view.s + H / 2;
  const wx = (px) => (px - W / 2) / view.s + view.cx;
  const wy = (py) => view.cy - (py - H / 2) / view.s;

  function path(pts, close) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) {
      const X = sx(pts[i]); const Y = sy(-pts[i + 1]);
      if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y);
    }
    if (close) ctx.closePath();
  }

  function draw() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = css('--pf-bg-2') || '#111';
    ctx.fillRect(0, 0, W, H);
    const left = sx(ext.x0); const top = sy(ext.y1);
    if (layers.heat) {
      const im = stats.images.heat;
      ctx.globalAlpha = 0.78;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(heatImg, left, top, im.w * im.res * view.s, im.h * im.res * view.s);
      ctx.globalAlpha = 1;
    }
    // Water and streets under the canopy, buildings on top.
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(70,140,200,.8)';
    for (const w of base.water) { ctx.lineWidth = Math.max(1, w.w * view.s); path(w.p); ctx.stroke(); }
    const road = css('--pf-text') || '#ddd';
    ctx.strokeStyle = road; ctx.globalAlpha = layers.heat ? 0.35 : 0.5;
    for (const r of base.roads) {
      ctx.lineWidth = Math.max(0.6, Math.min(r.w, 14) * view.s * 0.6);
      path(r.p); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    if (layers.canopy) {
      const im = stats.images.canopy;
      ctx.imageSmoothingEnabled = view.s < 0.5;
      ctx.drawImage(canopyImg, left, top, im.w * im.res * view.s, im.h * im.res * view.s);
    }
    if (view.s > 0.12) {
      ctx.fillStyle = layers.heat ? 'rgba(20,24,28,.38)' : (css('--pf-surface-3') || '#333');
      ctx.strokeStyle = 'rgba(20,24,28,.5)'; ctx.lineWidth = 0.5;
      for (const b of base.buildings) { path(b, true); ctx.fill(); if (view.s > 0.6) ctx.stroke(); }
    }
    ctx.setLineDash([6, 5]); ctx.strokeStyle = road; ctx.globalAlpha = 0.45; ctx.lineWidth = 1.2;
    for (const r of base.rail) { path(r); ctx.stroke(); }
    ctx.setLineDash([]); ctx.globalAlpha = 1;
    if (layers.cells) {
      ctx.strokeStyle = road; ctx.globalAlpha = 0.25; ctx.lineWidth = 1;
      const c = cells.cell;
      for (const cell of cells.cells) {
        ctx.strokeRect(sx(cells.x0 + cell.i * c), sy(cells.y1 - cell.j * c), c * view.s, c * view.s);
      }
      ctx.globalAlpha = 1;
    }
    if (layers.trees) {
      ctx.strokeStyle = '#2f9e5a'; ctx.lineWidth = 2;
      for (const row of base.treeRows) {
        ctx.beginPath();
        for (let i = 0; i < row.length; i += 2) { const X = sx(row[i]); const Y = sy(row[i + 1]); if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
        ctx.stroke();
      }
      const r = Math.max(3, Math.min(6, view.s * 6));
      for (const t of base.trees) {
        ctx.beginPath(); ctx.arc(sx(t.x), sy(t.y), r, 0, Math.PI * 2);
        ctx.fillStyle = '#3cc46e'; ctx.fill();
        ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
      }
    }
    if (highlight) {
      ctx.strokeStyle = css('--pf-gold') || '#fc0'; ctx.lineWidth = 4;
      if (highlight.ways) for (const w of highlight.ways) { path(w); ctx.stroke(); }
      if (highlight.r) { ctx.beginPath(); ctx.arc(sx(highlight.x), sy(highlight.y), highlight.r * view.s, 0, Math.PI * 2); ctx.stroke(); }
      if (highlight.cell) {
        const c = cells.cell; const h = highlight.cell;
        ctx.strokeRect(sx(cells.x0 + h.i * c), sy(cells.y1 - h.j * c), c * view.s, c * view.s);
      }
    }
  }

  function cellAt(x, y) {
    const i = Math.floor((x - cells.x0) / cells.cell);
    const j = Math.floor((cells.y1 - y) / cells.cell);
    return cellIndex.get(`${i},${j}`);
  }
  function showTip(px, py) {
    const x = wx(px); const y = wy(py);
    let near = null; let best = 10 / view.s;
    for (const t of base.trees) { const d = Math.hypot(t.x - x, t.y - y); if (d < best) { best = d; near = t; } }
    const c = cellAt(x, y);
    if (!c && !near) { tip.hidden = true; return; }
    let html = '';
    if (near) html += `<div><b>Albero OSM</b>${near.species ? ` · ${esc(near.species)}` : ''}${near.h ? ` · ${esc(near.h)} m` : ''}</div>`;
    if (c) {
      html += `<div>Suolo <b>${signed(c.heat)} °C</b> rispetto alla mediana (tipico ${fmt(c.abs, 0)} °C)</div>` +
        `<div>Chioma <b>${pct(c.canopy)}</b> · costruito ${pct(c.built)} · NDVI ${fmt(c.ndvi, 2)}</div>` +
        `<div class="pf-muted">riquadro da 250 m · ${c.trees} alberi OSM</div>`;
    }
    tip.innerHTML = html;
    tip.hidden = false;
    const tw = tip.offsetWidth; const th = tip.offsetHeight;
    tip.style.left = `${Math.min(px + 14, W - tw - 6)}px`;
    tip.style.top = `${Math.max(6, py - th - 12)}px`;
  }

  // Pan, wheel and pinch zoom.
  const pointers = new Map();
  let pinch = null;
  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
    canvas.classList.add('dragging');
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y), s: view.s };
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (!p) { showTip(e.offsetX, e.offsetY); return; }
    if (pointers.size === 1) {
      view.cx -= (e.offsetX - p.x) / view.s; view.cy += (e.offsetY - p.y) / view.s;
    }
    p.x = e.offsetX; p.y = e.offsetY;
    if (pointers.size === 2 && pinch) {
      const [a, b] = [...pointers.values()];
      zoomAt((a.x + b.x) / 2, (a.y + b.y) / 2, (pinch.s * Math.hypot(a.x - b.x, a.y - b.y) / pinch.d) / view.s);
    }
    tip.hidden = true;
    draw();
  });
  const up = (e) => {
    pointers.delete(e.pointerId);
    if (pointers.size < 2) pinch = null;
    if (!pointers.size) canvas.classList.remove('dragging');
    if (e.pointerType !== 'mouse') showTip(e.offsetX, e.offsetY);
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('pointerleave', () => { tip.hidden = true; });
  function zoomAt(px, py, k) {
    const x = wx(px); const y = wy(py);
    view.s = Math.max(0.05, Math.min(6, view.s * k));
    view.cx = x - (px - W / 2) / view.s; view.cy = y + (py - H / 2) / view.s;
  }
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015));
    draw();
  }, { passive: false });
  $('#zin').onclick = () => { zoomAt(W / 2, H / 2, 1.5); draw(); };
  $('#zout').onclick = () => { zoomAt(W / 2, H / 2, 1 / 1.5); draw(); };
  $('#zreset').onclick = () => { home(); draw(); };
  for (const b of document.querySelectorAll('[data-layer]')) {
    b.onclick = () => {
      const k = b.dataset.layer; layers[k] = !layers[k];
      b.setAttribute('aria-pressed', String(layers[k])); draw();
    };
  }
  new ResizeObserver(resize).observe(canvas);
  new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-skin'] });

  return {
    focus(h, x, y, s) {
      highlight = h;
      if (x != null) { view.cx = x; view.cy = y; view.s = Math.max(view.s, s || 0.6); }
      draw();
      canvas.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
    },
    mark(h) { highlight = h; draw(); },
  };
}

function renderLegend({ stats }) {
  const stops = stats.heatStops;
  const grad = stops.map(([v, c]) => `rgb(${c}) ${((v - stops[0][0]) / (stops.at(-1)[0] - stops[0][0])) * 100}%`).join(',');
  $('#legend').innerHTML =
    `<div><div class="bar" style="background:linear-gradient(90deg,${grad})"></div>` +
    `<div class="scale"><span>${signed(stops[0][0], 0)} °C</span><span>mediana</span><span>${signed(stops.at(-1)[0], 0)} °C</span></div></div>` +
    '<span><span class="sw" style="background:rgb(34,120,60)"></span>chioma ≥ 3 m</span>' +
    '<span><span class="dot" style="background:#3cc46e"></span>albero OSM</span>';
}

/* ---------------------------------------------------------------- scatter */
function renderScatter(data, map) {
  const { cells, stats } = data;
  const pts = cells.cells.filter((c) => c.built >= stats.urban.min_built);
  const svg = $('#scatter');
  const tip = $('#stip');
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.canopy, 0) / n;
  const my = pts.reduce((a, p) => a + p.heat, 0) / n;
  const b = pts.reduce((a, p) => a + (p.canopy - mx) * (p.heat - my), 0) / pts.reduce((a, p) => a + (p.canopy - mx) ** 2, 0);
  const a0 = my - b * mx;
  $('#scatter-lede').textContent =
    `Ogni punto è un riquadro da 250 m con almeno il 40% di suolo costruito (${n} in tutto). ` +
    `La linea tratteggiata è la tendenza: circa ${signed(b * 0.1)} °C ogni 10 punti di chioma in più. ` +
    'I punti sparsi intorno alla linea dicono che la chioma non spiega tutto.';

  function draw() {
    const r = svg.getBoundingClientRect();
    const W = r.width; const H = r.height;
    const m = { l: 52, r: 14, t: 12, b: 42 };
    const xMax = Math.max(0.3, Math.ceil(Math.max(...pts.map((p) => p.canopy)) * 10) / 10);
    const yMin = Math.floor(Math.min(...pts.map((p) => p.heat))); const yMax = Math.ceil(Math.max(...pts.map((p) => p.heat)));
    const X = (v) => m.l + (v / xMax) * (W - m.l - m.r);
    const Y = (v) => m.t + ((yMax - v) / (yMax - yMin)) * (H - m.t - m.b);
    let s = '<g class="grid axis">';
    for (let v = yMin; v <= yMax; v += 1) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${m.l - 8}" y="${Y(v) + 4}" text-anchor="end">${signed(v, 0)}</text>`;
    for (let v = 0; v <= xMax + 1e-9; v += 0.1) s += `<text x="${X(v)}" y="${H - m.b + 18}" text-anchor="middle">${Math.round(v * 100)}%</text>`;
    s += '</g>';
    s += `<text class="lab" x="${(m.l + W - m.r) / 2}" y="${H - 4}" text-anchor="middle">chioma ≥ 3 m nel riquadro</text>`;
    s += `<text class="lab" transform="translate(13 ${(m.t + H - m.b) / 2}) rotate(-90)" text-anchor="middle">°C rispetto alla mediana</text>`;
    s += `<line class="fit" x1="${X(0)}" y1="${Y(a0)}" x2="${X(xMax)}" y2="${Y(a0 + b * xMax)}"/>`;
    s += pts.map((p, k) => `<circle class="pt" r="5" cx="${X(p.canopy)}" cy="${Y(p.heat)}" data-k="${k}"><title>chioma ${pct(p.canopy)}, ${signed(p.heat)} °C</title></circle>`).join('');
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.innerHTML = s;
  }
  svg.addEventListener('pointermove', (e) => {
    const k = e.target.dataset?.k;
    svg.querySelectorAll('.pt.on').forEach((el) => el.classList.remove('on'));
    if (k == null) { tip.hidden = true; return; }
    e.target.classList.add('on');
    const p = pts[k];
    tip.innerHTML = `Chioma <b>${pct(p.canopy)}</b><br>Suolo <b>${signed(p.heat)} °C</b> (tipico ${fmt(p.abs, 0)} °C)<br>Costruito ${pct(p.built)}`;
    tip.hidden = false;
    tip.style.left = `${e.offsetX + 14}px`; tip.style.top = `${e.offsetY - 10}px`;
  });
  svg.addEventListener('pointerleave', () => { tip.hidden = true; });
  svg.addEventListener('click', (e) => {
    const k = e.target.dataset?.k; if (k == null) return;
    const p = pts[k]; const c = cells.cell;
    map.focus({ cell: p }, cells.x0 + (p.i + 0.5) * c, cells.y1 - (p.j + 0.5) * c, 0.5);
  });
  new ResizeObserver(draw).observe(svg);

  const sorted = [...pts].sort((p, q) => q.heat - p.heat);
  $('#cells-table').innerHTML = '<thead><tr><th>Riquadro</th><th class="num">°C vs mediana</th><th class="num">Tipico °C</th><th class="num">Chioma</th><th class="num">Costruito</th><th class="num">NDVI</th></tr></thead><tbody>' +
    sorted.map((p) => `<tr><td>${p.i}·${p.j}</td><td class="num"><span class="heatcell" style="background:${heatColor(stats.heatStops, p.heat)}"></span>${signed(p.heat)}</td><td class="num">${fmt(p.abs, 1)}</td><td class="num">${pct(p.canopy)}</td><td class="num">${pct(p.built)}</td><td class="num">${fmt(p.ndvi, 2)}</td></tr>`).join('') + '</tbody>';
}

/* ----------------------------------------------------------------- tables */
function renderStreets({ streets, stats }, map) {
  const top = streets.filter((s) => s.heat > 0).slice(0, 25);
  const t = $('#streets-table');
  t.innerHTML = '<thead><tr><th>Strada</th><th class="num">°C vs mediana</th><th class="num">Chioma sulla strada</th><th class="num">Lunghezza</th></tr></thead><tbody>' +
    top.map((s, k) => `<tr tabindex="0" data-k="${k}"><td>${esc(s.name)}</td><td class="num"><span class="heatcell" style="background:${heatColor(stats.heatStops, s.heat)}"></span>${signed(s.heat)}</td><td class="num">${pct(s.canopy)}</td><td class="num">${fmt(s.len / 1000, 2)} km</td></tr>`).join('') + '</tbody>';
  const pick = (row) => {
    const s = top[row.dataset.k];
    t.querySelectorAll('tr.on').forEach((r) => r.classList.remove('on')); row.classList.add('on');
    const xs = s.ways.flatMap((w) => w.filter((_, i) => i % 2 === 0));
    const zs = s.ways.flatMap((w) => w.filter((_, i) => i % 2 === 1));
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2; const cy = -(Math.min(...zs) + Math.max(...zs)) / 2;
    map.focus({ ways: s.ways }, cx, cy, 0.5);
  };
  t.addEventListener('click', (e) => { const r = e.target.closest('tbody tr'); if (r) pick(r); });
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const r = e.target.closest('tbody tr'); if (r) { e.preventDefault(); pick(r); } } });
}

function renderSchools({ places, stats }, map) {
  const t = $('#schools-table');
  t.innerHTML = '<thead><tr><th>Scuola</th><th class="num">°C vs mediana</th><th class="num">Chioma entro 150 m</th></tr></thead><tbody>' +
    places.map((p, k) => `<tr tabindex="0" data-k="${k}"><td>${esc(p.name)}</td><td class="num"><span class="heatcell" style="background:${heatColor(stats.heatStops, p.heat)}"></span>${signed(p.heat)}</td><td class="num">${pct(p.canopy)}</td></tr>`).join('') + '</tbody>';
  const pick = (row) => {
    const p = places[row.dataset.k];
    t.querySelectorAll('tr.on').forEach((r) => r.classList.remove('on')); row.classList.add('on');
    map.focus({ x: p.x, y: p.y, r: 150 }, p.x, p.y, 0.7);
  };
  t.addEventListener('click', (e) => { const r = e.target.closest('tbody tr'); if (r) pick(r); });
  t.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const r = e.target.closest('tbody tr'); if (r) { e.preventDefault(); pick(r); } } });
}

load().then((data) => {
  renderTiles(data);
  renderLegend(data);
  const map = makeMap(data);
  renderScatter(data, map);
  renderStreets(data, map);
  renderSchools(data, map);
}).catch((err) => {
  console.error(err);
  $('#tiles').innerHTML = '<p class="pf-muted">Non riesco a caricare i dati. Ricarica la pagina quando sei online.</p>';
});

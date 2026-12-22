/* Lab activities: one short hands-on step, then a comparison the player decides.
   render(root, lab, ctx) -> builds the UI and calls ctx.submit(answer). ctx: { lang, tr, sfx, reducedMotion } */
import { oilIndex } from './labs.js';

const el = (tag, attrs = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') e.className = v; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (v != null) e.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k != null) e.append(k.nodeType ? k : document.createTextNode(k));
  return e;
};

const L = {
  it: {
    prints: ['Spolvera l\'impronta: passa il pennello finché non si vede bene.', 'Confronta figura e minuzie con le schede.', 'Figura', { loop: 'ansa', whorl: 'vortice', arch: 'arco' }, { ending: 'fine linea', fork: 'biforcazione', dot: 'isolotto' }],
    sole: ['Misura il calco: porta il calibro alla punta.', 'Confronta disegno e misura con le calzature sequestrate.', 'Lunghezza', 'misura', { diamond: 'rombi', wave: 'onde', smooth: 'liscia', lug: 'tasselli', grid: 'griglia' }],
    fibre: ['Metti a fuoco la fibra.', 'Confronta colore e sezione con i campioni.', 'Fuoco', { round: 'tonda', trilobal: 'trilobata', flat: 'piatta', bean: 'a fagiolo' }],
    ink: ['Sviluppa la lastrina: il solvente separa i coloranti.', 'Quale penna dà le stesse bande?', 'Sviluppa', 'campione'],
    glass: ['Scalda l\'olio finché il bordo del frammento scompare.', 'Confronta l\'indice con i vetri di riferimento.', 'Temperatura', 'indice dell\'olio'],
    clock: ['L\'orologio della telecamera non è esatto. Usa l\'evento noto per trovare lo scarto.', 'A che ora reale corrisponde il fotogramma?', 'Evento noto', 'ora reale', 'ora della telecamera', 'Fotogramma da datare', 'Conferma'],
    tox: ['Aggiungi una goccia di ciascun reagente.', 'Quale classe di sostanza dà questi colori?', 'reagente'],
    choose: 'Scegli', confirm: 'Conferma'
  },
  en: {
    prints: ['Dust the print: brush until it shows clearly.', 'Compare pattern and minutiae with the cards.', 'Pattern', { loop: 'loop', whorl: 'whorl', arch: 'arch' }, { ending: 'ridge ending', fork: 'bifurcation', dot: 'dot' }],
    sole: ['Measure the cast: bring the calliper to the toe.', 'Compare tread and size with the seized footwear.', 'Length', 'size', { diamond: 'diamond', wave: 'wave', smooth: 'smooth', lug: 'lug', grid: 'grid' }],
    fibre: ['Bring the fibre into focus.', 'Compare colour and cross-section with the samples.', 'Focus', { round: 'round', trilobal: 'trilobal', flat: 'flat', bean: 'bean' }],
    ink: ['Develop the plate: the solvent separates the dyes.', 'Which pen gives the same bands?', 'Develop', 'sample'],
    glass: ['Warm the oil until the fragment\'s edge disappears.', 'Compare the index with the reference glass.', 'Temperature', 'oil index'],
    clock: ['The camera clock is off. Use the known event to find the offset.', 'What real time is this frame?', 'Known event', 'real time', 'camera time', 'Frame to date', 'Confirm'],
    tox: ['Add one drop of each reagent.', 'Which substance class gives these colours?', 'reagent'],
    choose: 'Choose', confirm: 'Confirm'
  }
};

const hhmm = (m) => { m = ((m % 1440) + 1440) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

/* ---- drawing helpers ---- */
function drawPrint(ctx, w, h, pattern, minutiae, { marks = true } = {}) {
  ctx.save(); ctx.fillStyle = '#efe6d2'; ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#2b2622'; ctx.lineWidth = Math.max(1.3, w / 80); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.ellipse(w / 2, h / 2, w * 0.4, h * 0.47, 0, 0, Math.PI * 2); ctx.clip();
  const cx = w / 2, cy = h * 0.52, g = w / 26;
  // outer ridges: gentle arches across the whole pad (every pattern has them)
  for (let i = 0; i < 14; i++) {
    ctx.beginPath(); const y0 = h * 0.98 - i * g * 0.75;
    ctx.moveTo(0, y0); ctx.quadraticCurveTo(cx, y0 - h * 0.25 - i * 0.6, w, y0); ctx.stroke();
  }
  ctx.fillStyle = '#efe6d2';
  if (pattern === 'whorl') {
    ctx.beginPath(); ctx.ellipse(cx, cy, w * 0.3, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 1; i < 8; i++) { ctx.beginPath(); ctx.ellipse(cx, cy, i * g * 0.95, i * g * 1.15, 0.2, 0.3, Math.PI * 2 + 0.1); ctx.stroke(); }
  } else if (pattern === 'loop') {
    ctx.beginPath(); ctx.ellipse(cx - g, cy + g, w * 0.3, h * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    for (let i = 1; i < 8; i++) {
      const r = i * g * 0.95; ctx.beginPath();
      ctx.moveTo(cx - r - g * 1.5, cy + h * 0.3); ctx.lineTo(cx - r, cy); ctx.arc(cx, cy, r, Math.PI, 0); ctx.lineTo(cx + r - g * 2.5, cy + h * 0.32); ctx.stroke();
    }
  } else {
    for (let i = 0; i < 9; i++) { ctx.beginPath(); const y0 = cy + h * 0.16 - i * g; ctx.moveTo(0, y0 + g * 2); ctx.quadraticCurveTo(cx, y0 - g * 3, w, y0 + g * 2); ctx.stroke(); }
  }
  ctx.restore();
  if (marks) for (const [mx, my, kind] of minutiae) {
    const x = mx * w, y = my * h; ctx.strokeStyle = { ending: '#d7263d', fork: '#1b6ca8', dot: '#2a9d4b' }[kind]; ctx.lineWidth = 3;
    ctx.beginPath();
    if (kind === 'ending') ctx.arc(x, y, w * 0.055, 0, Math.PI * 2);
    else if (kind === 'fork') ctx.rect(x - w * 0.05, y - w * 0.05, w * 0.1, w * 0.1);
    else { ctx.moveTo(x, y - w * 0.06); ctx.lineTo(x + w * 0.055, y + w * 0.045); ctx.lineTo(x - w * 0.055, y + w * 0.045); ctx.closePath(); }
    ctx.stroke();
  }
}

function legend(lang) {
  const k = L[lang].prints[4];
  return el('div', { class: 'lab-legend' },
    el('span', {}, el('i', { class: 'lg lg-ending' }), k.ending), el('span', {}, el('i', { class: 'lg lg-fork' }), k.fork), el('span', {}, el('i', { class: 'lg lg-dot' }), k.dot));
}

function treadSvg(tread, size = 70) {
  const pat = {
    diamond: '<pattern id="p" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#c9b79a"/><rect x="1" y="1" width="7" height="7" fill="#5b4a3a"/></pattern>',
    wave: '<pattern id="p" width="16" height="8" patternUnits="userSpaceOnUse"><rect width="16" height="8" fill="#c9b79a"/><path d="M0 4 Q4 0 8 4 T16 4" stroke="#5b4a3a" stroke-width="2.5" fill="none"/></pattern>',
    smooth: '<pattern id="p" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#8a7660"/></pattern>',
    lug: '<pattern id="p" width="14" height="12" patternUnits="userSpaceOnUse"><rect width="14" height="12" fill="#c9b79a"/><rect x="2" y="2" width="10" height="5" rx="1" fill="#5b4a3a"/></pattern>',
    grid: '<pattern id="p" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#5b4a3a"/><rect x="1" y="1" width="6" height="6" fill="#c9b79a"/></pattern>'
  }[tread];
  const id = 'p' + Math.random().toString(36).slice(2, 7);
  return `<svg viewBox="0 0 40 100" width="${size * 0.4}" height="${size}" aria-hidden="true"><defs>${pat.replace('id="p"', `id="${id}"`)}</defs><path d="M20 3 C33 3 37 22 35 40 C33 55 30 60 31 72 C32 88 27 97 20 97 C13 97 9 88 10 72 C11 60 6 52 6 38 C6 18 9 3 20 3Z" fill="url(#${id})" stroke="#2b2622" stroke-width="1.5"/></svg>`;
}
const svgEl = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.firstElementChild; };

function choiceList(items, render, onPick) {
  const wrap = el('div', { class: 'lab-choices', role: 'list' });
  for (const it of items) {
    const b = el('button', { class: 'lab-choice', type: 'button', role: 'listitem' }, render(it));
    b.addEventListener('click', () => onPick(it, b));
    wrap.append(b);
  }
  return wrap;
}

/* ---- the activities ---- */
const UI = {
  prints(root, p, ctx) {
    const T = L[ctx.lang].prints;
    const step = el('p', { class: 'lab-step' }, T[0]);
    const size = 220;
    const cv = el('canvas', { width: size, height: size, class: 'lab-canvas brushable', 'aria-label': T[0] });
    const g = cv.getContext('2d');
    drawPrint(g, size, size, p.latent.pattern, p.latent.minutiae, { marks: false });
    const mask = document.createElement('canvas'); mask.width = size; mask.height = size;
    const m = mask.getContext('2d'); m.fillStyle = '#6d6a66'; m.fillRect(0, 0, size, size);
    const base = document.createElement('canvas'); base.width = size; base.height = size; drawPrint(base.getContext('2d'), size, size, p.latent.pattern, p.latent.minutiae, { marks: false });
    const paint = () => { g.drawImage(base, 0, 0); g.drawImage(mask, 0, 0); };
    paint();
    let revealed = false, lastSfx = 0;
    const brush = (x, y) => {
      m.globalCompositeOperation = 'destination-out'; m.beginPath(); m.arc(x, y, 22, 0, Math.PI * 2); m.fill();
      paint(); if (performance.now() - lastSfx > 120) { ctx.sfx('brush'); lastSfx = performance.now(); }
      if (!revealed) {
        const d = m.getImageData(0, 0, size, size).data; let clear = 0;
        for (let i = 3; i < d.length; i += 16) if (d[i] < 40) clear++;
        if (clear / (d.length / 16) > 0.55) done();
      }
    };
    const pos = (e) => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * size / r.width, (e.clientY - r.top) * size / r.height]; };
    let down = false;
    cv.addEventListener('pointerdown', (e) => { down = true; cv.setPointerCapture(e.pointerId); brush(...pos(e)); });
    cv.addEventListener('pointermove', (e) => { if (down) brush(...pos(e)); });
    cv.addEventListener('pointerup', () => { down = false; });
    const skipBtn = el('button', { class: 'btn ghost small', type: 'button', 'data-auto': 'reveal' }, ctx.lang === 'it' ? 'Spolvera tutto' : 'Dust it all');
    skipBtn.addEventListener('click', () => done());
    const after = el('div', { class: 'lab-after hidden' });
    function done() {
      if (revealed) return; revealed = true;
      m.clearRect(0, 0, size, size); g.drawImage(base, 0, 0); drawPrint(g, size, size, p.latent.pattern, p.latent.minutiae, { marks: true }); skipBtn.remove();
      step.textContent = T[1];
      after.classList.remove('hidden');
      after.append(el('p', { class: 'lab-read' }, `${T[2]}: ${T[3][p.latent.pattern]}`), legend(ctx.lang),
        choiceList(p.cards, (c) => {
          const cc = el('canvas', { width: 110, height: 110, class: 'lab-mini' }); drawPrint(cc.getContext('2d'), 110, 110, c.pattern, c.minutiae, { marks: true });
          return [cc, el('span', {}, ctx.tr(c.label)), el('small', {}, T[3][c.pattern])];
        }, (c, b) => ctx.submit(c.id, b)));
    }
    root.append(step, el('div', { class: 'lab-stage' }, cv), skipBtn, after);
  },

  sole(root, p, ctx) {
    const T = L[ctx.lang].sole;
    const step = el('p', { class: 'lab-step' }, T[0]);
    const target = +(p.print.size / 1.5).toFixed(1); // Paris points: size ≈ sole length in cm × 1.5
    const cast = svgEl(treadSvg(p.print.tread, 180)); cast.classList.add('lab-cast');
    const slider = el('input', { type: 'range', min: '18', max: '34', step: '0.1', value: '22', class: 'lab-range', 'aria-label': T[2] });
    const read = el('output', { class: 'lab-read' });
    const after = el('div', { class: 'lab-after hidden' });
    const bar = el('div', { class: 'caliper' });
    const upd = () => {
      const v = +slider.value; read.textContent = `${T[2]}: ${v.toFixed(1)} cm`;
      bar.style.setProperty('--pos', Math.min(1, v / target));
      if (Math.abs(v - target) <= 0.25 && after.classList.contains('hidden')) {
        const size = Math.round(v * 1.5);
        read.textContent = `${T[2]}: ${v.toFixed(1)} cm → ${T[3]} ${size}`;
        step.textContent = T[1]; after.classList.remove('hidden'); slider.disabled = true;
        after.append(el('p', { class: 'lab-read' }, `${T[4][p.print.tread]} · ${T[3]} ${size}`),
          choiceList(p.shoes, (s) => [svgEl(treadSvg(s.tread, 60)), el('span', {}, ctx.tr(s.label)), el('small', {}, `${T[4][s.tread]} · ${T[3]} ${s.size}`)], (s, b) => ctx.submit(s.id, b)));
      }
    };
    slider.addEventListener('input', upd); upd();
    slider.dataset.auto = String(target);
    root.append(step, el('div', { class: 'lab-stage sole-stage' }, cast, bar), slider, read, after);
  },

  fibre(root, p, ctx) {
    const T = L[ctx.lang].fibre;
    const step = el('p', { class: 'lab-step' }, T[0]);
    const view = el('div', { class: 'scope' }, el('div', { class: `fibre fibre-${p.sample.section}`, style: `--c:${p.sample.color}` }));
    const slider = el('input', { type: 'range', min: '0', max: '1', step: '0.01', value: '0.05', class: 'lab-range', 'aria-label': T[2] });
    slider.dataset.auto = String(p.focus);
    const after = el('div', { class: 'lab-after hidden' });
    const upd = () => {
      const d = Math.abs(+slider.value - p.focus);
      view.style.setProperty('--blur', `${(d * 18).toFixed(1)}px`);
      if (d <= 0.06 && after.classList.contains('hidden')) {
        step.textContent = T[1]; after.classList.remove('hidden');
        after.append(choiceList(p.refs, (r) => [el('div', { class: `swatch fibre-${r.section}`, style: `--c:${r.color}` }), el('span', {}, ctx.tr(r.label)), el('small', {}, T[3][r.section])],
          (r, b) => ctx.submit({ focus: +slider.value, ref: r.id }, b)));
      }
    };
    slider.addEventListener('input', upd); upd();
    root.append(step, view, el('label', { class: 'lab-label' }, T[2], slider), after);
  },

  ink(root, p, ctx) {
    const T = L[ctx.lang].ink;
    const step = el('p', { class: 'lab-step' }, T[0]);
    const plate = (bands, label, live) => {
      const s = el('div', { class: 'tlc' + (live ? ' live' : '') });
      for (const b of bands) s.append(el('i', { style: `--rf:${b}` }));
      return el('div', { class: 'tlc-wrap' }, s, el('small', {}, label));
    };
    const sample = plate(p.bands, T[3], true);
    const dev = el('button', { class: 'btn', type: 'button', 'data-auto': 'develop' }, T[2]);
    const after = el('div', { class: 'lab-after hidden' });
    dev.addEventListener('click', () => {
      ctx.sfx('page'); sample.querySelector('.tlc').classList.add('developed'); dev.remove();
      setTimeout(() => {
        step.textContent = T[1]; after.classList.remove('hidden');
        after.append(choiceList(p.refs, (r) => [plate(r.bands, '', false), el('span', {}, ctx.tr(r.label))], (r, b) => ctx.submit(r.id, b)));
      }, ctx.reducedMotion ? 50 : 1300);
    });
    root.append(step, el('div', { class: 'lab-stage' }, sample), dev, after);
  },

  glass(root, p, ctx) {
    const T = L[ctx.lang].glass;
    const step = el('p', { class: 'lab-step' }, T[0]);
    const frag = el('div', { class: 'frag' });
    const view = el('div', { class: 'scope glass-scope' }, frag);
    const slider = el('input', { type: 'range', min: '20', max: '80', step: '0.1', value: '25', class: 'lab-range', 'aria-label': T[2] });
    const read = el('output', { class: 'lab-read' });
    const after = el('div', { class: 'lab-after hidden' });
    slider.dataset.auto = String(20 + (1.53 - p.fragment) / 0.0004);
    const upd = () => {
      const n = oilIndex(+slider.value), d = Math.abs(n - p.fragment);
      frag.style.setProperty('--edge', Math.min(1, d / 0.006).toFixed(3));
      read.textContent = `${T[2]}: ${(+slider.value).toFixed(1)} °C · ${T[3]} ${n.toFixed(4)}`;
      if (d <= 0.0006 && after.classList.contains('hidden')) {
        step.textContent = T[1]; after.classList.remove('hidden');
        after.append(el('p', { class: 'lab-read strong' }, `n = ${n.toFixed(4)}`),
          choiceList(p.refs, (r) => [el('span', {}, ctx.tr(r.label)), el('small', {}, `n = ${r.ri.toFixed(4)}`)], (r, b) => ctx.submit({ temp: +slider.value, ref: r.id }, b)));
      }
    };
    slider.addEventListener('input', upd); upd();
    root.append(step, view, slider, read, after);
  },

  clock(root, p, ctx) {
    const T = L[ctx.lang].clock;
    const frame = (title, cam, real, caption) => el('div', { class: 'cctv' },
      el('div', { class: 'cctv-screen' }, el('span', { class: 'cctv-ts' }, hhmm(cam)), el('span', { class: 'cctv-cap' }, ctx.tr(caption))),
      el('small', {}, `${title} · ${T[4]} ${hhmm(cam)}` + (real != null ? ` · ${T[3]} ${hhmm(real)}` : '')));
    let val = p.eventCam;
    const out = el('output', { class: 'lab-read strong' }, hhmm(val));
    const stepBtn = (d, lbl) => { const b = el('button', { class: 'btn ghost small', type: 'button' }, lbl); b.addEventListener('click', () => { val += d; out.textContent = hhmm(val); ctx.sfx('tap'); }); return b; };
    const ok = el('button', { class: 'btn', type: 'button' }, T[6]);
    ok.dataset.auto = String(p.eventCam - (p.knownCam - p.knownReal));
    ok.addEventListener('click', () => ctx.submit(val, ok));
    root.append(el('p', { class: 'lab-step' }, T[0]),
      frame(T[2], p.knownCam, p.knownReal, p.knownCaption), frame(T[5], p.eventCam, null, p.eventCaption),
      el('p', { class: 'lab-step' }, T[1]),
      el('div', { class: 'stepper' }, stepBtn(-10, '−10'), stepBtn(-1, '−1'), out, stepBtn(1, '+1'), stepBtn(10, '+10')), ok);
    root.__setClock = (v) => { val = v; out.textContent = hhmm(val); };
  },

  tox(root, p, ctx) {
    const T = L[ctx.lang].tox;
    const step = el('p', { class: 'lab-step' }, T[0]);
    const wells = el('div', { class: 'wells' });
    const after = el('div', { class: 'lab-after hidden' });
    let added = 0;
    for (const r of p.reagents) {
      const w = el('button', { class: 'well', type: 'button', 'aria-label': `${T[2]} ${ctx.tr(r.label)}` }, el('i'), el('small', {}, ctx.tr(r.label)));
      w.addEventListener('click', () => {
        if (w.classList.contains('done')) return;
        w.classList.add('done'); w.style.setProperty('--c', p.results[r.id]); ctx.sfx('tap');
        if (++added === p.reagents.length) {
          step.textContent = T[1]; after.classList.remove('hidden');
          after.append(choiceList(p.table, (row) => [el('span', {}, ctx.tr(row.label)), el('span', { class: 'dots' }, p.reagents.map((rr) => el('i', { style: `--c:${row.colors[rr.id]}` })))], (row, b) => ctx.submit(row.id, b)));
        }
      });
      wells.append(w);
    }
    root.append(step, wells, after);
  }
};

export function renderLab(root, lab, ctx) {
  root.innerHTML = '';
  root.dataset.labType = lab.type;
  UI[lab.type](root, lab.params, ctx);
}

/** Drives a lab UI to its correct answer (used by the automated browser run). */
export function autoLab(root, lab) {
  const p = lab.params;
  const fire = (inp, v) => { inp.value = v; inp.dispatchEvent(new Event('input')); };
  const clickMatch = (i) => root.querySelectorAll('.lab-choice')[i]?.click();
  if (lab.type === 'prints') { root.querySelector('[data-auto=reveal]')?.click(); clickMatch(p.cards.findIndex((c) => c.id === p.match)); }
  if (lab.type === 'sole') { const s = root.querySelector('input'); fire(s, s.dataset.auto); clickMatch(p.shoes.findIndex((c) => c.id === p.match)); }
  if (lab.type === 'fibre') { const s = root.querySelector('input'); fire(s, s.dataset.auto); clickMatch(p.refs.findIndex((c) => c.id === p.match)); }
  if (lab.type === 'glass') { const s = root.querySelector('input'); fire(s, s.dataset.auto); clickMatch(p.refs.findIndex((c) => c.id === p.match)); }
  if (lab.type === 'tox') { root.querySelectorAll('.well').forEach((w) => w.click()); clickMatch(p.table.findIndex((c) => c.id === p.match)); }
  if (lab.type === 'clock') { root.__setClock(p.eventCam - (p.knownCam - p.knownReal)); root.querySelector('[data-auto]').click(); }
  if (lab.type === 'ink') { root.querySelector('[data-auto=develop]')?.click(); return new Promise((r) => setTimeout(() => { clickMatch(p.refs.findIndex((c) => c.id === p.match)); r(); }, 1500)); }
  return Promise.resolve();
}

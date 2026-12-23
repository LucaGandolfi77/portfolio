/* The test bench: one small hands-on activity per method. Each type has
     valid(params) -> error text or null   (used by the validator, no DOM)
     mount(el, params, ctx) -> { solve() }  (ctx: t, lang, tr, sfx, done, fail, still)
   Everything works with one thumb, with the keyboard, and with the sound off. */
const h = (tag, attrs = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(attrs)) { if (k.startsWith('on')) e.addEventListener(k.slice(2), v); else if (k === 'html') e.innerHTML = v; else if (v === true) e.setAttribute(k, ''); else if (v !== false && v != null) e.setAttribute(k, v); } for (const c of kids.flat()) if (c != null) e.append(c); return e; };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const fmt = (m) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
function canvas(el, ratio, draw) {
  const c = h('canvas', { class: 'lab-canvas' }); el.append(c); const x = c.getContext('2d'); let W = 0, H = 0;
  const fit = () => { const r = Math.min(devicePixelRatio || 1, 2); W = el.clientWidth || 340; H = W * ratio; c.style.height = H + 'px'; c.width = W * r; c.height = H * r; x.setTransform(r, 0, 0, r, 0, 0); draw(x, W, H); };
  requestAnimationFrame(fit); addEventListener('resize', fit); return { c, x, redraw: () => W && draw(x, W, H), pos: (e) => { const b = c.getBoundingClientRect(); return [(e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height]; } };
}
function drag(c, pos, fn) { c.style.touchAction = 'pinch-zoom'; let on = false; c.addEventListener('pointerdown', (e) => { on = true; c.setPointerCapture?.(e.pointerId); fn(...pos(e), true); }); c.addEventListener('pointermove', (e) => on && fn(...pos(e), false)); for (const t of ['pointerup', 'pointercancel']) c.addEventListener(t, () => { on = false; }); }
const rng = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

/* ---- reagents on several samples, then a verdict on each ---- */
const bench = (cfg) => ({
  valid: (p) => p.samples?.length >= 2 && p.samples.some((s) => s[cfg.key]) && p.samples.some((s) => !s[cfg.key]) ? null : 'needs at least one sample of each kind',
  mount(el, p, ctx) {
    const { t, tr } = ctx, st = p.samples.map(() => ({ seq: [], v: null })); let cur = 0;
    const tabs = h('div', { class: 'samples' }), dish = h('div', { class: 'dish' }), acts = h('div', { class: 'row' }), ver = h('div', { class: 'row' }), note = h('p', { class: 'lab-note', role: 'status' }); el.append(tabs, dish, acts, note, ver);
    const okSeq = (s) => s.seq.length === 2 && s.seq[0] === 0 && s.seq[1] === 1;
    function draw() {
      const s = st[cur], P = p.samples[cur], ready = okSeq(s), bad = s.seq.length === 2 && !ready;
      tabs.replaceChildren(...p.samples.map((q, i) => h('button', { type: 'button', class: 'sample' + (i === cur ? ' cur' : '') + (st[i].v != null ? ' set' : ''), 'aria-pressed': String(i === cur), onclick: () => { cur = i; draw(); } }, tr(q.label), st[i].v != null ? h('small', {}, t(st[i].v ? cfg.yes : cfg.no)) : null)));
      dish.className = `dish ${cfg.cls} s${s.seq.length} ${ready ? (P[cfg.key] ? 'pos' : 'neg') : ''} ${bad ? 'bad' : ''}`; dish.innerHTML = cfg.art(ready ? P[cfg.key] : null, s.seq);
      acts.replaceChildren(...cfg.steps.map((k, i) => h('button', { type: 'button', class: 'btn', 'data-step': i, disabled: s.seq.includes(i) || s.seq.length === 2, onclick: () => { s.seq.push(i); ctx.sfx('drop'); draw(); } }, t(k))), h('button', { type: 'button', class: 'btn ghost', disabled: !s.seq.length, onclick: () => { s.seq = []; draw(); } }, t('redo')));
      note.textContent = t(bad ? cfg.spoiled : ready ? (P[cfg.key] ? cfg.posT : cfg.negT) : s.seq.length ? cfg.halfT : cfg.startT);
      ver.replaceChildren(...(ready ? [[true, cfg.yes], [false, cfg.no]].map(([v, k]) => h('button', { type: 'button', class: 'btn' + (s.v === v ? ' on' : ''), 'data-v': String(v), onclick: () => { s.v = v; const nx = st.findIndex((q) => q.v == null); if (nx >= 0) cur = nx; draw(); check(); } }, t(k))) : []));
    }
    function check() { if (st.some((s) => s.v == null)) return; if (st.every((s, i) => s.v === !!p.samples[i][cfg.key])) ctx.done(); else { ctx.fail(t(cfg.wrong)); st.forEach((s, i) => { if (s.v !== !!p.samples[i][cfg.key]) { s.v = null; s.seq = []; cur = i; } }); draw(); } }
    draw(); return { solve() { st.forEach((s, i) => { cur = i; s.seq = [0, 1]; draw(); ver.querySelector(`[data-v="${!!p.samples[i][cfg.key]}"]`).click(); }); } };
  }
});
const swab = (r, seq) => `<svg viewBox="0 0 200 130" aria-hidden="true"><ellipse cx="100" cy="104" rx="88" ry="17" fill="#0004"/><ellipse cx="100" cy="92" rx="84" ry="22" fill="#dfe9e6"/><ellipse cx="100" cy="87" rx="76" ry="17" fill="#f7faf6"/><g transform="rotate(-14 100 80)"><rect x="24" y="73" width="116" height="7" rx="3" fill="#d9b987"/><ellipse class="tip" cx="146" cy="76" rx="21" ry="12" fill="${r === true ? '#e0407c' : '#f4efe4'}"/><ellipse cx="150" cy="76" rx="11" ry="7" fill="#7d2a1f" opacity=".75"/></g>${seq.length ? '<circle class="drip" cx="150" cy="30" r="5" fill="#9fd0d8"/>' : ''}</svg>`;
const shardArt = (r, seq) => `<svg viewBox="0 0 200 130" aria-hidden="true"><ellipse cx="100" cy="108" rx="88" ry="16" fill="#0004"/><rect x="16" y="88" width="168" height="18" rx="6" fill="#5b6a66"/><path d="${r === true ? 'M60 88 q-6 -22 18 -30 q30 -12 48 4 q18 12 14 26z' : 'M52 88 L70 40 L104 26 L142 44 L150 88z'}" fill="${r === true ? '#e6e2b0' : '#bcd6dc'}" stroke="#fff" stroke-width="2" opacity=".92"/>${r === true ? '<path d="M44 90 q54 -12 112 0" stroke="#efe9b8" stroke-width="7" fill="none" stroke-linecap="round"/>' : ''}${seq.length ? '<circle class="drip" cx="104" cy="14" r="5" fill="#9fd0d8"/>' : ''}</svg>`;

export const LABS = {
  blood: bench({ key: 'blood', cls: 'swab', steps: ['kmReagent', 'kmPeroxide'], yes: 'isBlood', no: 'isStage', startT: 'kmStart', halfT: 'kmHalf', posT: 'kmPos', negT: 'kmNeg', spoiled: 'kmSpoiled', wrong: 'kmWrong', art: swab }),
  glass: bench({ key: 'sugar', cls: 'glassy', steps: ['glCold', 'glHot'], yes: 'isSugar', no: 'isGlass', startT: 'glStart', halfT: 'glHalf', posT: 'glPos', negT: 'glNeg', spoiled: 'glSpoiled', wrong: 'glWrong', art: shardArt }),

  /* ---- moviola: scrub frames, compare takes, circle what is wrong ---- */
  rush: {
    valid: (p) => { const r = p.reels?.find((x) => x.id === p.answer?.reel); return !r ? 'answer reel missing' : p.answer.from > p.answer.to || p.answer.to >= r.frames ? 'answer frames out of range' : p.reels.length < 2 ? 'needs two reels' : null; },
    mount(el, p, ctx) {
      const { t, tr } = ctx, base = new URL(`../art/rush/${p.dir}/`, import.meta.url).href; let reel = 0, f = 0, spot = null, timer = 0;
      const img = h('img', { alt: '', draggable: 'false' }), ring = h('i', { class: 'grease', hidden: true }), slate = h('b', { class: 'slate' }), cnt = h('span', { class: 'count' });
      const gate = h('div', { class: 'gate', role: 'img' }, img, ring, slate, cnt), range = h('input', { type: 'range', min: 0, max: 5, value: 0, class: 'scrub', 'aria-label': t('frame') });
      const tabs = h('div', { class: 'samples' }), play = h('button', { type: 'button', class: 'btn round', 'aria-label': t('playReel'), onclick: toggle }, '▶'), go = h('button', { type: 'button', class: 'btn main', disabled: true, onclick: check }, t('circleIt')), ask = h('p', { class: 'lab-ask' }, tr(p.ask));
      el.append(ask, tabs, gate, h('div', { class: 'row scrubrow' }, h('button', { type: 'button', class: 'btn round', 'aria-label': t('prevFrame'), onclick: () => set(f - 1) }, '◀'), range, h('button', { type: 'button', class: 'btn round', 'aria-label': t('nextFrame'), onclick: () => set(f + 1) }, '▶|'), play), h('p', { class: 'lab-note' }, t('rushHow')), go);
      for (const r of p.reels) for (let i = 0; i < r.frames; i++) { const im = new Image(); im.src = `${base}${r.id}_${i}.webp`; }
      function set(n) { const R = p.reels[reel]; f = clamp(n, 0, R.frames - 1); range.max = R.frames - 1; range.value = f; img.src = `${base}${R.id}_${f}.webp`; img.alt = `${tr(R.slate)}, ${t('frame')} ${f + 1}`; slate.textContent = tr(R.slate); cnt.textContent = `${f + 1}/${R.frames}`; const on = spot && spot.reel === reel && spot.f === f; ring.hidden = !on; if (on) { ring.style.left = spot.x * 100 + '%'; ring.style.top = spot.y * 100 + '%'; } go.disabled = !spot; tabs.querySelectorAll('button').forEach((b, i) => { b.classList.toggle('cur', i === reel); b.setAttribute('aria-pressed', String(i === reel)); }); }
      tabs.append(...p.reels.map((r, i) => h('button', { type: 'button', class: 'sample', onclick: () => { reel = i; ctx.sfx('reel'); set(f); } }, `${t('takeWord')} ${tr(r.slate)}`)));
      range.addEventListener('input', () => { ctx.sfx('tick'); set(+range.value); });
      function toggle() { if (timer) { clearInterval(timer); timer = 0; play.textContent = '▶'; return; } play.textContent = '❚❚'; if (f >= p.reels[reel].frames - 1) set(0); timer = setInterval(() => { if (!el.isConnected || f >= p.reels[reel].frames - 1) { clearInterval(timer); timer = 0; play.textContent = '▶'; return; } ctx.sfx('tick'); set(f + 1); }, 420); }
      const mark = (e) => { const b = img.getBoundingClientRect(); spot = { reel, f, x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height }; ctx.sfx('chalk'); set(f); }; gate.addEventListener('click', mark);
      function check() { const a = p.answer, R = p.reels[spot.reel]; const ok = R.id === a.reel && spot.f >= a.from && spot.f <= a.to && Math.hypot(spot.x - a.x, (spot.y - a.y) * .75) <= a.r; if (ok) ctx.done(); else { ctx.fail(tr(p.wrong)); } }
      set(0); return { solve() { reel = p.reels.findIndex((r) => r.id === p.answer.reel); f = p.answer.from; spot = { reel, f, x: p.answer.x, y: p.answer.y }; set(f); go.click(); } };
    }
  },

  /* ---- sun position from a shadow: real solar geometry for Rome on 20 October ---- */
  sun: {
    elev(m, dec = -10.3, noon = 715) { const r = Math.PI / 180, H = (m - noon) / 4 * r, f = 41.86 * r, d = dec * r; return Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)) / r; },
    valid(p) { const e = LABS.sun.elev(p.target); return e < 3 ? 'sun too low at the target time' : Math.abs(LABS.sun.elev(p.declared) - e) < 4 ? 'declared and true time cast nearly the same shadow' : null; },
    mount(el, p, ctx) {
      const { t } = ctx; let m = p.declared; const L = (x) => Math.min(9, 1 / Math.tan(LABS.sun.elev(x) * Math.PI / 180)), goal = L(p.target); el.append(h('p', { class: 'lab-ask' }, t('sunAsk')));
      const cv = canvas(el, .74, (x, W, H) => {
        const g = x.createLinearGradient(0, 0, 0, H * .72); const low = clamp(1 - (LABS.sun.elev(m) - 3) / 25, 0, 1); g.addColorStop(0, `rgb(${90 + 50 * low},${140 - 10 * low},${165 - 50 * low})`); g.addColorStop(1, `rgb(${220 + 25 * low},${200 - 30 * low},${150 - 40 * low})`); x.fillStyle = g; x.fillRect(0, 0, W, H);
        const gy = H * .72, cx = W * .2, u = W * .078, ch = u * 1.55, a = LABS.sun.elev(m) * Math.PI / 180; const sx = cx - Math.cos(a) * W * .16, sy = gy - ch - Math.sin(a) * W * 1.05; x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(sx, sy, 15, 0, 7); x.fill(); x.globalAlpha = .25; x.beginPath(); x.arc(sx, sy, 27, 0, 7); x.fill(); x.globalAlpha = 1;
        x.fillStyle = '#c7ab7c'; x.fillRect(0, gy, W, H - gy); x.strokeStyle = '#8f7650'; x.lineWidth = 1.5; for (let i = 0; i <= 10; i++) { const q = cx + i * u * 1.02; x.beginPath(); x.moveTo(q, gy); x.lineTo(q + (q - cx) * .12, gy + H * .16); x.stroke(); } x.beginPath(); x.moveTo(0, gy + H * .16); x.lineTo(W, gy + H * .16); x.stroke();
        const sh = (len, fill, dash) => { x.beginPath(); x.moveTo(cx - 9, gy + 8); x.lineTo(cx + len * u, gy + H * .075); x.lineTo(cx + len * u, gy + H * .125); x.lineTo(cx - 9, gy + 18); x.closePath(); if (dash) { x.setLineDash([7, 5]); x.strokeStyle = '#f7f0dc'; x.lineWidth = 3; x.stroke(); x.setLineDash([]); } else { x.fillStyle = fill; x.fill(); } };
        sh(L(m), 'rgba(40,24,18,.62)'); sh(goal, '', true); x.fillStyle = '#efe3c6'; x.fillRect(cx - 11, gy - ch, 22, ch + 12); x.fillStyle = '#d2bf98'; x.fillRect(cx + 3, gy - ch, 8, ch + 12); x.fillStyle = '#efe3c6'; x.fillRect(cx - 17, gy - ch - 8, 34, 10); x.fillRect(cx - 17, gy + 6, 34, 9);
        x.fillStyle = '#14110f'; x.fillRect(W - 104, 12, 92, 40); x.fillStyle = '#e9a12b'; x.font = '700 26px Futura, "Avenir Next Condensed", sans-serif'; x.textAlign = 'center'; x.fillText(fmt(m), W - 58, 41);
        x.font = '600 13px "Avenir Next", system-ui'; x.fillStyle = '#2a1d14'; x.textAlign = 'left'; x.fillText(t('sunChalk'), 12, H - 12);
      });
      const r = h('input', { type: 'range', min: p.from, max: p.to, step: 1, value: m, class: 'scrub', 'aria-label': t('time') }); r.addEventListener('input', () => { m = +r.value; cv.redraw(); out(); }); const lab = h('p', { class: 'lab-note' }); const out = () => { lab.textContent = `${t('sunDecl')} ${fmt(p.declared)} · ${t('sunNow')} ${fmt(m)}`; }; out();
      el.append(r, lab, h('button', { type: 'button', class: 'btn main', onclick: () => Math.abs(m - p.target) <= p.tol ? ctx.done() : ctx.fail(t(m < p.target ? 'sunShort' : 'sunLong')) }, t('sunGo')));
      return { solve() { r.value = p.target; r.dispatchEvent(new Event('input')); el.querySelector('.main').click(); } };
    }
  },

  /* ---- paper chromatography: which reference separates into the same bands? ---- */
  chroma: {
    valid(p) { const k = (r) => JSON.stringify(r.bands), a = p.refs?.find((r) => r.id === p.match); return !a ? 'match missing' : k(a) !== JSON.stringify(p.bands) ? 'the matching reference has different bands' : p.refs.filter((r) => k(r) === k(a)).length !== 1 ? 'two references match' : null; },
    mount(el, p, ctx) {
      const { t, tr } = ctx; let k = 0, pick = -1, run = false; el.append(h('p', { class: 'lab-ask' }, tr(p.ask) || t('chAsk')));
      const all = [{ label: { it: 'Reperto', en: 'Exhibit' }, bands: p.bands, ink: p.ink }, ...p.refs];
      const cv = canvas(el, .92, (x, W, H) => {
        x.fillStyle = '#26312f'; x.fillRect(0, 0, W, H); const n = all.length, w = W / n, bot = H * .84, top = H * .06; x.fillStyle = '#7fb4bf55'; x.fillRect(0, bot - 14, W, H * .09); x.fillStyle = '#cfe7ea88'; x.fillRect(0, bot - 14, W, 2);
        all.forEach((s, i) => { const X = i * w + w * .17, ww = w * .66; x.fillStyle = i === pick ? '#fff6dc' : '#ece4d0'; x.fillRect(X, top, ww, bot - top); if (i === pick) { x.strokeStyle = '#e9a12b'; x.lineWidth = 4; x.strokeRect(X, top, ww, bot - top); } x.fillStyle = '#7fa9b033'; const fr = bot - 34 - (bot - top - 50) * k; x.fillRect(X, fr, ww, bot - fr); x.strokeStyle = '#5a5044'; x.lineWidth = 1; x.setLineDash([3, 3]); x.beginPath(); x.moveTo(X, bot - 34); x.lineTo(X + ww, bot - 34); x.stroke(); x.setLineDash([]);
          if (k < .04) { x.fillStyle = s.ink || '#1c1a22'; x.beginPath(); x.ellipse(X + ww / 2, bot - 34, ww * .24, 6, 0, 0, 7); x.fill(); } else for (const [rf, c] of s.bands) { const y = bot - 34 - (bot - top - 50) * k * rf; const g = x.createRadialGradient(X + ww / 2, y, 1, X + ww / 2, y, ww * .42); g.addColorStop(0, c); g.addColorStop(1, c + '00'); x.save(); x.translate(0, y * .55); x.scale(1, .45); x.fillStyle = g; x.beginPath(); x.arc(X + ww / 2, y, ww * .42, 0, 7); x.fill(); x.restore(); }
          x.fillStyle = i ? '#e8dcc0' : '#e9a12b'; x.font = '600 13px "Avenir Next", system-ui'; x.textAlign = 'center'; const words = tr(s.label).split(' '); words.forEach((q, j) => x.fillText(q, i * w + w / 2, H * .9 + j * 14)); });
      });
      cv.c.addEventListener('click', (e) => { const i = Math.floor(cv.pos(e)[0] * all.length); if (i > 0 && k >= 1) choose(i); }); const row = h('div', { class: 'row wrap' }), go = h('button', { type: 'button', class: 'btn main', onclick: start }, t('chRun')); el.append(h('p', { class: 'lab-note' }, t('chHow')), row, go);
      function choose(i) { pick = i; ctx.sfx('tick'); row.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i - 1)); cv.redraw(); go.disabled = false; }
      function ready() { row.append(...p.refs.map((r, i) => h('button', { type: 'button', class: 'btn', onclick: () => choose(i + 1) }, tr(r.label)))); go.textContent = t('confirm'); go.disabled = true; go.onclick = () => p.refs[pick - 1].id === p.match ? ctx.done() : ctx.fail(t('chWrong')); }
      function start() { if (run) return; run = true; go.disabled = true; ctx.sfx('drop'); const t0 = performance.now(), D = ctx.still ? 1 : 2600; (function step() { k = clamp((performance.now() - t0) / D, 0, 1); cv.redraw(); if (k < 1) requestAnimationFrame(step); else ready(); })(); }
      go.removeEventListener('click', start); go.onclick = start;
      return { async solve() { start(); while (k < 1 || !row.children.length) await new Promise((r) => setTimeout(r, 60)); choose(p.refs.findIndex((r) => r.id === p.match) + 1); go.click(); } };
    }
  },

  /* ---- comparison microscope: line up the marks ---- */
  compare: {
    valid: (p) => p.samples?.filter((s) => s.id === p.match).length === 1 && p.samples.length > 2 ? null : 'needs three samples and one match',
    mount(el, p, ctx) {
      const { t, tr } = ctx; let cur = 0; const home = p.samples.map((_, i) => .3 + ((i * 17 + p.seed) % 41) / 100), off = p.samples.map((_, i) => (home[i] + .28 + i * .11) % 1);  // where each case lines up is never at the end of the slider
      el.append(h('p', { class: 'lab-ask' }, tr(p.ask)));
      const pat = (seed) => { const r = rng(seed), o = []; let q = 0; while (q < 1) { const w = .006 + r() * .035; o.push([q, w, r()]); q += w + .004 + r() * .03; } return o; }, A = pat(p.seed), B = p.samples.map((s, i) => s.id === p.match ? A : pat(p.seed * 7 + i * 1013 + 5));
      const cv = canvas(el, .86, (x, W, H) => {
        x.fillStyle = '#0e1110'; x.fillRect(0, 0, W, H); const R = H * .46, cx = W / 2, cy = H / 2; x.save(); x.beginPath(); x.arc(cx, cy, R, 0, 7); x.clip();
        for (const [side, P, o] of [[0, A, 0], [1, B[cur], (off[cur] - home[cur] + 1) % 1]]) { x.save(); x.beginPath(); x.rect(side ? cx : cx - R, cy - R, R, 2 * R); x.clip(); const g = x.createLinearGradient(cx - R, 0, cx + R, 0); g.addColorStop(0, '#6a5a36'); g.addColorStop(.5, '#d8b56a'); g.addColorStop(1, '#6a5a36'); x.fillStyle = g; x.fillRect(cx - R, cy - R, 2 * R, 2 * R); for (const [q, w, v] of P) { const y = cy - R + (((q + o) % 1) * 2 * R); x.fillStyle = v > .5 ? `rgba(38,24,8,${.35 + v * .5})` : `rgba(255,240,196,${.2 + v * .5})`; x.fillRect(cx - R, y, 2 * R, w * 2 * R); } x.restore(); }
        x.strokeStyle = '#14110f'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy - R); x.lineTo(cx, cy + R); x.stroke(); const v = x.createRadialGradient(cx, cy, R * .6, cx, cy, R); v.addColorStop(0, '#0000'); v.addColorStop(1, '#000b'); x.fillStyle = v; x.fillRect(cx - R, cy - R, 2 * R, 2 * R); x.restore();
      });
      let y0 = 0; drag(cv.c, cv.pos, (x, y, first) => { if (!first) { off[cur] = (off[cur] + (y - y0) + 1) % 1; sl.value = off[cur] * 200; cv.redraw(); } y0 = y; });
      const row = h('div', { class: 'row wrap' }), sl = h('input', { type: 'range', min: 0, max: 200, class: 'scrub', 'aria-label': t('slide') }); sl.addEventListener('input', () => { off[cur] = sl.value / 200 % 1; cv.redraw(); });
      const sel = (i) => { cur = i; sl.value = off[i] * 200; row.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i)); cv.redraw(); }; row.append(...p.samples.map((s, i) => h('button', { type: 'button', class: 'btn', onclick: () => sel(i) }, tr(s.label)))); 
      el.append(row, sl, h('p', { class: 'lab-note' }, t('cmpHow')), h('button', { type: 'button', class: 'btn main', onclick: () => { const d = Math.abs(off[cur] - home[cur]); if (p.samples[cur].id !== p.match) ctx.fail(t('cmpWrong')); else if (d > .02) ctx.fail(t('cmpClose')); else ctx.done(); } }, t('cmpGo'))); sel(0);
      return { at: () => [home[cur], off[cur]], solve() { sel(p.samples.findIndex((s) => s.id === p.match)); off[cur] = home[cur]; cv.redraw(); el.querySelector('.main').click(); } };
    }
  },

  /* ---- sound track: one bang is not like the others ---- */
  sound: {
    valid: (p) => p.count > 4 && p.odd > 0 && p.odd < p.count - 1 ? null : 'bad track',
    mount(el, p, ctx) {
      const { t, tr } = ctx, r = rng(p.seed || 91), at = Array.from({ length: p.count }, (_, i) => (i + .6 + r() * .35) / (p.count + .6)), amp = at.map(() => .55 + r() * .35); let pick = -1, head = -1; el.append(h('p', { class: 'lab-ask' }, tr(p.ask)));
      const cv = canvas(el, .56, (x, W, H) => {
        x.fillStyle = '#1d2624'; x.fillRect(0, 0, W, H); x.strokeStyle = '#3d4d49'; x.lineWidth = 1; for (let i = 0; i < 12; i++) { x.beginPath(); x.moveTo(i * W / 12, 0); x.lineTo(i * W / 12, H); x.stroke(); } const m = H * .46; x.lineWidth = 1.6;
        at.forEach((a, i) => { const X = a * W, odd = i === p.odd; if (i === pick) { x.fillStyle = '#e9a12b44'; x.fillRect(X - 9, 0, W / p.count * .8, H * .92); } x.strokeStyle = i === pick ? '#ffcf6a' : '#8fd0c6'; const tail = odd ? 5 : W / p.count * .62, pk = m * .9 * (odd ? 1 : amp[i]); for (let q = 0; q < tail; q += 1.5) { const e = odd ? Math.exp(-q / 1.6) : Math.exp(-q / (tail * .3)) + .42 * Math.exp(-(((q - tail * .55) / (tail * .16)) ** 2)); const v = pk * e * (.7 + .3 * Math.sin(q * 5 + i)); x.beginPath(); x.moveTo(X + q, m - v); x.lineTo(X + q, m + v); x.stroke(); } x.fillStyle = '#9db0aa'; x.font = '600 12px "Avenir Next",system-ui'; x.textAlign = 'center'; x.fillText(i + 1, X + 4, H - 7); });
        if (head >= 0) { x.fillStyle = '#f0503c'; x.fillRect(head * W, 0, 2, H); }
      });
      const go = h('button', { type: 'button', class: 'btn main', disabled: true, onclick: () => pick === p.odd ? ctx.done() : ctx.fail(t('sndWrong')) }, t('sndGo')), sel = (i) => { pick = clamp(i, 0, p.count - 1); go.disabled = false; ctx.sfx(pick === p.odd ? 'live' : 'blank'); cv.redraw(); out.textContent = `${t('bang')} ${pick + 1} · ${t(pick === p.odd ? 'sndDry' : 'sndEcho')}`; };
      cv.c.addEventListener('click', (e) => { const x = cv.pos(e)[0]; let b = 0; at.forEach((a, i) => { if (Math.abs(a + .02 - x) < Math.abs(at[b] + .02 - x)) b = i; }); sel(b); }); const out = h('p', { class: 'lab-note', role: 'status' }, t('sndHow'));
      let playing = false; const play = () => { if (playing) return; playing = true; const t0 = performance.now(), D = 7000; let n = 0; (function f() { const k = (performance.now() - t0) / D; if (!el.isConnected || k > 1.02) { head = -1; playing = false; cv.redraw(); return; } head = k; while (n < at.length && at[n] <= k) { ctx.sfx(n === p.odd ? 'live' : 'blank'); n++; } cv.redraw(); requestAnimationFrame(f); })(); };
      el.append(h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn round', 'aria-label': '−1', onclick: () => sel(pick - 1) }, '◀'), h('button', { type: 'button', class: 'btn', onclick: play }, t('sndPlay')), h('button', { type: 'button', class: 'btn round', 'aria-label': '+1', onclick: () => sel(pick + 1) }, '▶')), out, go);
      return { at, solve() { sel(p.odd); go.click(); } };
    }
  },

  /* ---- torn letter: swap the pieces ---- */
  torn: {
    valid: (p) => p.lines?.it?.length >= 6 && p.lines.it.length === p.lines.en.length ? null : 'needs at least six lines in both languages',
    mount(el, p, ctx) {
      const { t, lang } = ctx, L = p.lines[lang], cols = 2, rows = 3, ord = [3, 0, 5, 1, 4, 2]; let sel = -1; el.append(h('p', { class: 'lab-ask' }, t('tornAsk')));
      const sheet = document.createElement('canvas'); sheet.width = 640; sheet.height = 720; { const x = sheet.getContext('2d'); x.fillStyle = '#efe4c6'; x.fillRect(0, 0, 640, 720); x.fillStyle = '#00000010'; for (let i = 0; i < 60; i++) x.fillRect((i * 97) % 640, (i * 53) % 720, 60, 2); x.fillStyle = '#2b2622'; x.font = '27px "American Typewriter", "Courier New", monospace'; L.forEach((s, i) => x.fillText(s, 34, 66 + i * (640 / L.length))); }
      const grid = h('div', { class: 'torn' }); el.append(grid, h('p', { class: 'lab-note' }, t('tornHow')));
      const edge = (i) => { const r = rng(i * 77 + 9), pts = []; for (let k = 0; k <= 8; k++) pts.push(`${k * 12.5}% ${r() * 3}%`); for (let k = 1; k <= 8; k++) pts.push(`${100 - r() * 3}% ${k * 12.5}%`); for (let k = 7; k >= 0; k--) pts.push(`${k * 12.5}% ${100 - r() * 3}%`); for (let k = 7; k > 0; k--) pts.push(`${r() * 3}% ${k * 12.5}%`); return `polygon(${pts.join(',')})`; };
      const url = sheet.toDataURL('image/jpeg', .85); const draw = () => { grid.replaceChildren(...ord.map((q, i) => h('button', { type: 'button', class: i === sel ? 'sel' : '', 'aria-label': `${t('piece')} ${i + 1}`, style: `background-image:url(${url});background-position:${(q % cols) * 100}% ${Math.floor(q / cols) * 50}%;clip-path:${edge(q)}`, onclick: () => tap(i) }))); if (ord.every((q, i) => q === i)) ctx.done(); };
      const tap = (i) => { if (sel < 0) sel = i; else { [ord[sel], ord[i]] = [ord[i], ord[sel]]; sel = -1; ctx.sfx('paper'); } draw(); }; draw();
      return { order: () => ord.slice(), solve() { ord.sort((a, b) => a - b); draw(); } };
    }
  },

  /* ---- where the fire started: slide the cone until it fills the soot mark ---- */
  smoke: {
    valid: (p) => p.x > .08 && p.x < .92 && Math.abs(p.x - p.official) > .2 ? null : 'origin too close to the official one',
    mount(el, p, ctx) {
      const { t, tr } = ctx; let q = p.official; el.append(h('p', { class: 'lab-ask' }, t('smAsk')));
      const cone = (x, W, H, c, w0, fill) => { const b = H * .84, tp = H * .1, s = W * .21; x.beginPath(); x.moveTo(c * W - w0, b); x.quadraticCurveTo(c * W - w0 - 4, H * .5, c * W - s, tp); x.lineTo(c * W + s, tp); x.quadraticCurveTo(c * W + w0 + 4, H * .5, c * W + w0, b); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } };
      const cv = canvas(el, .7, (x, W, H) => {
        x.fillStyle = '#b9a584'; x.fillRect(0, 0, W, H); x.fillStyle = '#a89271'; for (let i = 0; i < 9; i++) x.fillRect(i * W / 9, 0, 2, H * .84); x.filter = 'none'; const g = x.createLinearGradient(0, 0, 0, H * .84); g.addColorStop(0, '#1a1512'); g.addColorStop(.55, '#2e241d'); g.addColorStop(1, '#4a3626'); x.fillStyle = '#1a151255'; x.fillRect(0, 0, W, H * .14); cone(x, W, H, p.x, 16, g); const r = rng(5); x.fillStyle = '#1a151230'; for (let i = 0; i < 90; i++) { const yy = r() * H * .7, sp = W * .25 * (1 - yy / H * .9); x.beginPath(); x.arc(p.x * W + (r() - .5) * 2 * sp, yy, 5 + r() * 12, 0, 7); x.fill(); }
        x.fillStyle = '#3a2e26'; x.fillRect(0, H * .84, W, H * .16);
        for (const o of p.objects) { const X = o.x * W; x.fillStyle = o.c; if (o.k === 'altar') { x.fillRect(X - 26, H * .7, 52, H * .14); x.fillRect(X - 32, H * .68, 64, 7); } if (o.k === 'bins') { x.fillRect(X - 26, H * .73, 22, H * .11); x.fillRect(X + 3, H * .75, 22, H * .09); } if (o.k === 'panel') x.fillRect(X - 13, H * .5, 26, 36); x.fillStyle = '#f0e2c0'; x.font = '600 12px "Avenir Next",system-ui'; x.textAlign = 'center'; x.fillText(tr(o.label), X, H * .95); }
        cone(x, W, H, q, 16); x.strokeStyle = '#ffcf6a'; x.lineWidth = 3; x.setLineDash([8, 6]); x.stroke(); x.setLineDash([]); x.fillStyle = '#f0503c'; x.beginPath(); x.arc(q * W, H * .84, 9, 0, 7); x.fill();
      });
      const s = h('input', { type: 'range', min: 5, max: 95, step: 1, value: q * 100, class: 'scrub', 'aria-label': t('smOrigin') }); s.addEventListener('input', () => { q = s.value / 100; cv.redraw(); }); drag(cv.c, cv.pos, (x) => { q = clamp(x, .05, .95); s.value = q * 100; cv.redraw(); });
      el.append(s, h('p', { class: 'lab-note' }, t('smHow')), h('button', { type: 'button', class: 'btn main', onclick: () => Math.abs(q - p.x) <= .035 ? ctx.done() : ctx.fail(t('smWrong')) }, t('smGo')));
      return { solve() { q = p.x; cv.redraw(); el.querySelector('.main').click(); } };
    }
  },

  /* ---- the clean mark left in the soot: what was there during the fire? ---- */
  soot: {
    valid: (p) => p.shapes?.filter((s) => s.id === p.match).length === 1 ? null : 'one shape must match',
    mount(el, p, ctx) {
      const { t, tr } = ctx; let cur = 0, q = [.5, .2]; const goal = [.5, .56]; el.append(h('p', { class: 'lab-ask' }, t('sootAsk')));
      const shape = (x, k, cx, cy, W, col, line) => { x.strokeStyle = col; x.fillStyle = col; x.lineWidth = line; const u = W * .06; if (k === 'chain') { for (let i = -4; i <= 4; i++) { x.beginPath(); x.ellipse(cx + i * u * 1.32, cy + (i * i) * 1.5, i % 2 ? u * .84 : u * .9, i % 2 ? u * .22 : u * .46, 0, 0, 7); x.stroke(); } x.fillRect(cx - u * .6, cy + 10, u * 1.2, u * 1.4); } if (k === 'bar') x.fillRect(cx - u * 5.6, cy - u * .3, u * 11.2, u * .75); if (k === 'rope') { x.lineWidth = line * 1.5; x.beginPath(); for (let i = -30; i <= 30; i++) x.lineTo(cx + i * u * .19, cy + 8 + Math.sin(i * .5) * 5 + i * i * .02); x.stroke(); } };
      const cv = canvas(el, .8, (x, W, H) => { x.fillStyle = '#2a211b'; x.fillRect(0, 0, W, H); const r = rng(3); for (let i = 0; i < 260; i++) { x.fillStyle = r() > .5 ? '#00000026' : '#5a463426'; x.beginPath(); x.arc(r() * W, r() * H, 6 + r() * 20, 0, 7); x.fill(); } x.fillStyle = '#14100d'; x.fillRect(W / 2 - 2, 0, 4, H); for (const s of [-1, 1]) { x.fillStyle = '#5f564a'; x.fillRect(W / 2 + s * W * .1 - 5, H * .44, 10, H * .2); } shape(x, p.match, goal[0] * W, goal[1] * H, W, '#8d6f4c', 7); shape(x, p.shapes[cur].id, q[0] * W, q[1] * H, W, 'rgba(255,207,106,.8)', 4); });
      drag(cv.c, cv.pos, (x, y) => { q = [x, y]; cv.redraw(); }); const row = h('div', { class: 'row wrap' }, ...p.shapes.map((s, i) => h('button', { type: 'button', class: 'btn' + (i ? '' : ' on'), onclick: () => { cur = i; q = [.5, .2]; row.querySelectorAll('button').forEach((b, j) => b.classList.toggle('on', j === i)); cv.redraw(); } }, tr(s.label)))); const nudge = h('input', { type: 'range', min: 0, max: 100, value: 20, class: 'scrub', 'aria-label': t('sootMove') }); nudge.addEventListener('input', () => { q = [.5, nudge.value / 100]; cv.redraw(); });
      el.append(row, nudge, h('p', { class: 'lab-note' }, t('sootHow')), h('button', { type: 'button', class: 'btn main', onclick: () => p.shapes[cur].id !== p.match ? ctx.fail(t('sootWrong')) : Math.hypot(q[0] - goal[0], q[1] - goal[1]) > .035 ? ctx.fail(t('sootClose')) : ctx.done() }, t('sootGo')));
      return { solve() { cur = p.shapes.findIndex((s) => s.id === p.match); q = goal.slice(); cv.redraw(); el.querySelector('.main').click(); } };
    }
  },

  /* ---- a photograph printed from the wrong side ---- */
  photo: {
    valid: (p) => p.clues?.length >= 3 && p.times.includes(p.answer) && p.times.length > 2 ? null : 'needs three clues and the answer among the times',
    mount(el, p, ctx) {
      const { t, tr } = ctx, seen = new Set(); let fl = false; const img = h('img', { alt: tr(p.alt), src: new URL(`../art/${p.img}`, import.meta.url).href, draggable: 'false' }), gate = h('div', { class: 'photo' }, img), note = h('p', { class: 'lab-note', role: 'status' }, t('phHow')), row = h('div', { class: 'row wrap' }), flip = h('button', { type: 'button', class: 'btn main', disabled: true, onclick: () => { fl = !fl; gate.classList.toggle('flip', fl); ctx.sfx('paper'); if (fl) { note.textContent = t('phRead'); row.replaceChildren(...p.times.map((m) => h('button', { type: 'button', class: 'btn', 'data-m': m, onclick: () => m === p.answer ? ctx.done() : ctx.fail(t('phWrong')) }, fmt(m)))); } else row.replaceChildren(); } }, t('phFlip'));
      el.append(h('p', { class: 'lab-ask' }, t('phAsk')), gate, note, row, flip);
      p.clues.forEach((c, i) => gate.append(h('button', { type: 'button', class: 'clue', 'aria-label': `${t('detail')} ${i + 1}`, style: `left:${c.x * 100}%;top:${c.y * 100}%`, onclick: (e) => { seen.add(i); e.currentTarget.classList.add('seen'); note.textContent = tr(c); ctx.sfx('tick'); if (seen.size >= 2) flip.disabled = false; } })));
      return { solve() { gate.querySelectorAll('.clue').forEach((b) => b.click()); if (!fl) flip.click(); row.querySelector(`[data-m="${p.answer}"]`).click(); } };
    }
  }
};
export { h, fmt, clamp };

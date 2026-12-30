/* One garment: check the cut-out, correct it with taps and brush, say what it is. */
import { fill, ask, btn, chips, dropUrl, h, icon, say, sheet, slider, toast } from './ui.js';
import { t, date } from './i18n.js';
import { S, emit, item, pic, removeItems, savePics, saveItem, title, unsure } from './state.js';
import { CATS, OCCASIONS, SEASONS, lastWorn } from './data/model.js';
import { putOn } from './view-dress.js';
import { forget, garment } from './stage.js';
import { choices, finish, free, fromRgba, readMask, rgbaOf, tapped, toCanvas } from './photo.js';
import { mainColours } from './data/colour.js';
import { brushDab } from '../../peel/js/matte.js';
import { queue } from './importer.js';

let open = null;
/** `list` = ids still to check, when several are reviewed in a row. */
export async function edit(id, list = null) {
  let i = item(id); if (!i) return; open?.close(); let draft = { ...i }, dirty = false, E = null; const rest = list ? list.filter((x) => x !== id && item(x)) : null;
  const canvas = h('canvas', { class: 'cut', tabindex: '0', role: 'img', 'aria-label': t('cutSection') }), msg = h('p', { class: 'say', role: 'status' }), tools = h('div', { class: 'tools' }), box = h('div', { class: 'form' });
  const done = async (next) => {
    try { let pics = null; if (E?.changed) { say(t('thinking')); const f = await finish(E.rgba, E.alpha); pics = f.pics; draft = { ...draft, ...f.size, colours: f.guess.colours, rev: (draft.rev || 0) + 1, cutSure: 1, points: null }; } draft.ok = true; draft.catSure = 1; if (pics) { dropUrl(`${id}/thumb`); await savePics(draft, pics); forget(id); } else await saveItem(draft); } catch (e) { return toast(e?.name === 'QuotaExceededError' ? t('e.full') : e?.message === 'nothing-found' ? t('e.nothing-found') : t('e.other')); }
    if (S.worn.some((w) => w.id === id && w.cat !== draft.cat)) S.worn = S.worn.map((w) => (w.id === id ? { ...w, cat: draft.cat } : w)); emit('worn'); dirty = false; if (next) { const [n, ...r] = rest; s.close(); edit(n, [n, ...r]); } else { s.close(); if (!list) toast(t('saved')); }
  };
  const s = open = sheet(title(i), [h('div', { class: 'editor' }, h('div', { class: 'photo' }, canvas, msg), tools), box], { full: true, foot: [rest?.length ? btn('btn main wide', 'check', t('confirmNext'), () => done(true), { id: 'itemOk' }) : btn('btn main wide', 'check', t('confirm'), () => done(false), { id: 'itemOk' })], onclose: () => { if (open === s) open = null; } });
  const paint = () => { if (!E) return; const g = canvas.getContext('2d'), { w, h: hh } = E.rgba; if (canvas.width !== w) { canvas.width = w; canvas.height = hh; } const o = new Uint8ClampedArray(E.rgba.d); for (let k = 0; k < E.alpha.length; k++) { const a = E.alpha[k] / 255; if (a > 0.99) continue; const j = k * 4, v = 1 - a, grey = (o[j] + o[j + 1] + o[j + 2]) / 3; o[j] = o[j] * a + (grey * 0.3 + 158) * v; o[j + 1] = o[j + 1] * a + (grey * 0.3 + 166) * v; o[j + 2] = o[j + 2] * a + (grey * 0.3 + 160) * v; } g.putImageData(new ImageData(o, w, hh), 0, 0); for (const p of E.points) { g.beginPath(); g.arc(p.x * w, p.y * hh, 13, 0, 7); g.fillStyle = p.l ? '#2f6b4f' : '#9a3b2b'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#fff'; g.stroke(); } };
  const note = (x) => { msg.textContent = x || ''; msg.hidden = !x; };

  async function photo() {
    const [ph, mk] = await Promise.all([pic(id, 'photo'), pic(id, 'mask')]); if (!ph || !mk) return note(t('e.gone')); const c = await toCanvas(ph), rgba = rgbaOf(c), m = await readMask(mk); E = { c, rgba, alpha: m.a, points: [], steps: [], size: 0.06, mode: 'tap' }; note(unsure(i) && i.cutSure < 0.5 ? t('unsureCut') : t('cutHelp')); toolsDraw(); paint();
  }
  const step = () => { E.steps.push({ a: E.alpha.slice(), p: [...E.points] }); if (E.steps.length > 12) E.steps.shift(); E.changed = dirty = true; };
  function toolsDraw() {
    const mode = chips(t('cutSection'), [['tap', t('modeTap')], ['not', t('modeNot')], ['add', t('modeAdd')], ['erase', t('modeErase')]], E.mode, (v) => { E.mode = v; toolsDraw(); tools.querySelector(`[data-k=${v}]`).focus(); }, { none: false });
    fill(tools, mode, (E.mode === 'add' || E.mode === 'erase') && slider(t('brush'), { min: 0.015, max: 0.16, step: 0.005, value: E.size, oninput: (v) => { E.size = v; } }), h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip', id: 'another', onclick: other }, t('another')), h('button', { type: 'button', class: 'chip', onclick: () => { const u = E.steps.pop(); if (!u) return; E.alpha = u.a; E.points = u.p; paint(); } }, t('undo'))));
  }
  const work = async (f) => { if (E.busy) return; E.busy = true; const was = msg.textContent; note(t('thinking')); canvas.classList.add('busy'); try { await f(); note(t('cutHelp')); } catch (e) { console.warn(e); note(/model|fetch|net/i.test(e.message) ? t('e.net') : t('e.other')); setTimeout(() => note(was), 4000); } E.busy = false; canvas.classList.remove('busy'); paint(); };
  // the cut-out tool handles one photo at a time: hold the import while a garment is being corrected
  const alone = async (f) => { const run = queue.running && !queue.paused; if (run) { queue.pause(); await queue.loop; } try { return await f(); } finally { if (run) queue.resume(); } };
  const other = () => work(async () => { if (!E.list) { E.list = (await alone(async () => choices(await pic(id, 'photo'), `${id}#`))).list; E.at = 0; } if (E.list.length < 2) throw new Error('none'); step(); E.at = (E.at + 1) % E.list.length; E.alpha = E.list[E.at].slice(); E.points = []; });
  const spot = (e) => { const r = canvas.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
  const tapAt = (x, y) => work(async () => { const l = E.mode === 'not' ? 0 : 1, pts = [...E.points, { x, y, l }]; if (!l && !E.points.some((p) => p.l)) { const c0 = centre(E.alpha, E.rgba.w, E.rgba.h); if (c0) pts.unshift({ ...c0, l: 1 }); } const a = await alone(() => tapped(E.c, E.rgba, id, pts)); step(); E.alpha = a; E.points = pts; });
  let last = null; const dab = (x, y) => { const { w, h: hh } = E.rgba, r = (E.size * Math.min(w, hh)) / 2, [a, b] = last || [x, y], n = Math.max(1, Math.ceil(Math.hypot((x - a) * w, (y - b) * hh) / (r * 0.3))); for (let k = 1; k <= n; k++) brushDab(E.alpha, w, hh, (a + ((x - a) * k) / n) * w, (b + ((y - b) * k) / n) * hh, r, E.mode === 'erase' ? 'erase' : 'restore'); last = [x, y]; if (!E.raf) E.raf = requestAnimationFrame(() => { E.raf = 0; paint(); }); };
  canvas.addEventListener('pointerdown', (e) => { if (!E || E.busy) return; const [x, y] = spot(e); if (E.mode === 'tap' || E.mode === 'not') { canvas.at = [e.clientX, e.clientY, x, y]; return; } e.preventDefault(); canvas.setPointerCapture(e.pointerId); step(); last = null; dab(x, y); });
  canvas.addEventListener('pointermove', (e) => { if (last) dab(...spot(e)); }); const up = (e) => { if (last) { last = null; return; } const a = canvas.at; canvas.at = null; if (a && e.type === 'pointerup' && Math.hypot(e.clientX - a[0], e.clientY - a[1]) < 12) tapAt(a[2], a[3]); }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('touchstart', (e) => { if (E && (E.mode === 'add' || E.mode === 'erase')) e.preventDefault(); }, { passive: false });
  // keyboard: arrows move a cross, Enter taps
  let k = [0.5, 0.5]; canvas.addEventListener('keydown', (e) => { if (!E) return; const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); k = k.map((v, n) => Math.max(0.01, Math.min(0.99, v + m[n] * 0.03))); paint(); const g = canvas.getContext('2d'), X = k[0] * canvas.width, Y = k[1] * canvas.height; g.strokeStyle = '#fff'; g.lineWidth = 6; for (const c of ['#fff', '#2a2430']) { g.strokeStyle = c; g.beginPath(); g.moveTo(X - 26, Y); g.lineTo(X + 26, Y); g.moveTo(X, Y - 26); g.lineTo(X, Y + 26); g.stroke(); g.lineWidth = 2; } } else if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (E.mode === 'tap' || E.mode === 'not') tapAt(...k); else { step(); last = null; dab(...k); last = null; } } });

  form(); if (i.sample) { const g = await toCanvas(await pic(id, 'cut')); canvas.width = g.width; canvas.height = g.height; canvas.getContext('2d').drawImage(g, 0, 0); free(g); note(t('sampleNoPhoto')); } else await photo();

  function form() {
    const lw = lastWorn(S.diary).get(id), nm = h('input', { type: 'text', maxlength: '60', value: draft.name || '', placeholder: title({ ...draft, name: '' }), 'aria-label': t('name'), enterkeyhint: 'done', onchange: () => { draft.name = nm.value.trim(); } }), subs = h('div'); const guessed = !i.ok && !i.sample && i.catSure < 0.95;
    const order = guessed ? [draft.cat, ...(i.also || []), ...CATS.filter((c) => c !== draft.cat && !(i.also || []).includes(c))] : CATS;
    const sub = () => fill(subs, ...(draft.cat === 'shoes' ? [h('h3', {}, t('shoesView')), chips(t('shoesView'), [['', t('viewAuto')], ['top', t('viewTop')], ['side', t('viewSide')]], draft.sub || '', (v) => { draft.sub = v; }, { none: false })] : draft.cat === 'top' ? [chips(t('category'), [['', t('kindAuto')], ['knit', t('kindKnit')]], draft.sub || '', (v) => { draft.sub = v; }, { none: false })] : [])); sub();
    fill(box, h('h3', {}, t('category')), guessed && h('p', { class: 'hint ask1' }, t('looksLike', { x: t(`1.${draft.cat}`) })), chips(t('category'), order.map((c) => [c, t(`c.${c}`)]), draft.cat, (v) => { draft.cat = v; draft.sub = ''; draft.points = null; nm.placeholder = title({ ...draft, name: '' }); sub(); }, { none: false, cls: 'cats' }), subs,
      h('h3', {}, t('seasons')), chips(t('seasons'), SEASONS.map((x) => [x, t(`s.${x}`)]), draft.seasons, (v) => { draft.seasons = v; }, { many: true }), h('p', { class: 'hint' }, t('anyseason'), ': ∅'), h('h3', {}, t('occasions')), chips(t('occasions'), OCCASIONS.map((x) => [x, t(`o.${x}`)]), draft.occasions, (v) => { draft.occasions = v; }, { many: true }),
      h('h3', {}, t('colours')), h('div', { class: 'swatches' }, (draft.colours || []).map((c) => h('span', {}, h('i', { style: { background: /^#[0-9a-f]{6}$/i.test(c.hex) ? c.hex : '#888' } }), t(`k.${c.name}`)))), h('label', {}, h('span', {}, t('name')), nm), h('p', { class: 'hint' }, lw ? t('worn1', { d: date(lw) }) : t('wornNever')),
      h('div', { class: 'row' }, btn('btn', 'person', t('tryOn'), async () => { await done(false); putOn(item(id)); emit('go:dress'); }, { id: 'tryOn' }), btn('btn', 'edit', t('points'), async () => { if (E?.changed || draft.cat !== i.cat) { await done(false); } points(id); }), btn('btn danger', 'trash', t('deleteItem'), async () => { if (await ask(t('deleteItemQ'), t('delete'))) { s.close(); await removeItems([id]); emit('worn'); } })));
  }
}
function centre(a, w, h) { let x = 0, y = 0, n = 0; for (let k = 0; k < a.length; k += 5) if (a[k] > 200) { x += k % w; y += Math.floor(k / w); n++; } if (!n) return null; x /= n; y /= n; if (a[Math.round(y) * w + Math.round(x)] > 200) return { x: x / w, y: y / h }; let b = null, v = 1e9; for (let k = 0; k < a.length; k += 5) if (a[k] > 200) { const d = Math.hypot((k % w) - x, Math.floor(k / w) - y); if (d < v) { v = d; b = k; } } return { x: (b % w) / w, y: Math.floor(b / w) / h }; }

export function review() { const l = S.items.filter(unsure).map((i) => i.id); if (l.length) edit(l[0], l); }

/** Moving the anchor points by hand, on the straightened cut-out. */
export async function points(id) {
  let i = item(id); const g = await garment(i); if (!g) return; const base = { ...g.p, ...(g.points || {}) }, names = Object.keys(g.p || {}).filter((k) => g.p[k]?.x !== undefined); if (!names.length) return toast(t('noPoints')); const P = Object.fromEntries(names.map((k) => [k, [base[k].x / g.tex.w, base[k].y / g.tex.h]])), c = fromRgba({ w: g.tex.w, h: g.tex.h, d: new Uint8ClampedArray(g.tex.d) }); c.className = 'cut'; c.setAttribute('aria-hidden', 'true'); const wrap = h('div', { class: 'anchors' }, c); let moved = false;
  for (const k of names) { const b = h('button', { type: 'button', class: 'pt', 'aria-label': t(`p.${k}`), title: t(`p.${k}`) }), put = () => { b.style.left = `${P[k][0] * 100}%`; b.style.top = `${P[k][1] * 100}%`; }, to = (x, y) => { P[k] = [Math.max(0, Math.min(1, x)), Math.max(0, Math.min(1, y))]; moved = true; put(); }; put(); b.addEventListener('pointerdown', (e) => { b.setPointerCapture(e.pointerId); b.on = true; hint.textContent = t(`p.${k}`); e.preventDefault(); b.focus(); }); b.addEventListener('pointermove', (e) => { if (!b.on) return; const r = c.getBoundingClientRect(); to((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { b.on = false; }); b.addEventListener('keydown', (e) => { const m = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (m) { e.preventDefault(); to(P[k][0] + m[0] * 0.01, P[k][1] + m[1] * 0.01); } }); wrap.append(b); }
  const hint = h('p', { class: 'hint', role: 'status' }, t('pointsHelp')), store = async (p) => { i = { ...item(id), points: p, pv: (item(id).pv || 0) + 1 }; const gg = await garment(i); if (gg) gg.layer = null; await saveItem(i); emit('worn'); s.close(); toast(t('saved')); }; const s = sheet(t('points'), [wrap, hint], { full: true, foot: [btn('btn', null, t('reset'), () => store(null)), btn('btn main', 'check', t('save'), () => (moved ? store(P) : s.close()))] });
}
export { mainColours, icon };

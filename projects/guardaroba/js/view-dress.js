/* Dressing: the avatar in the open wardrobe, a drawer of clothes under the thumb. */
import { fill, btn, calm, chips, h, icb, icon, say, sheet, slider, thumb, toast, shareOrSave } from './ui.js';
import { t } from './i18n.js';
import { S, emit, item, lookTitle, on, pic, saveLook, setAvatar, setPrefs, title, today, unsure } from './state.js';
import { CATS, SEASONS, OCCASIONS, fits, lastWorn, toggle, uid } from './data/model.js';
import { keyOf, suggest } from './data/shuffle.js';
import { H, NO_ADJ, PXCM, Stage, W, adjust, picture, wornChanged } from './stage.js';
import { BODIES, DEFAULT, HAIRS, SKINS, STYLES } from './avatar.js';
import { free, fromRgba, toBlob, alphaBlob } from './photo.js';

let stage, root, strip, tabs, panel, bar, cat = 'top', sel = null, layerNext = false, undo = [], editing = null, seen = new Set();
const names = () => S.worn.map((w) => item(w.id)).filter(Boolean).map(title).join(', ') || t('nothing');
const remember = () => { undo.push(JSON.stringify(S.worn)); if (undo.length > 40) undo.shift(); };
export function wear(worn, quiet) { remember(); S.worn = worn; if (sel && !worn.some((w) => w.id === sel)) select(null); wornChanged(); if (!quiet) say(t('wearing', { x: names() })); }
/** Puts a garment on (used from the wardrobe too). */
export function putOn(i) { if (!S.worn.some((w) => w.id === i.id)) tap(i); cat = i.cat; }
function tap(i) { const start = i.cat === 'outer' ? { open: 0.5 } : {}; wear(toggle(S.worn, { id: i.id, cat: i.cat, ...start, ...(layerNext && i.cat === 'top' ? { layer: true } : {}) })); layerNext = false; }

export function render(el) {
  root = el; const canvas = h('canvas', { id: 'stage', role: 'img', tabindex: '0', 'aria-label': t('stage') }), ghost = h('canvas', { class: 'ghost', 'aria-hidden': 'true', hidden: true });
  bar = h('div', { class: 'stage-bar' }, icb('person', t('avatar'), avatarSheet), icb('shuffle', t('shuffle'), shuffle, { id: 'shuffle' }), icb('undo', t('undo'), () => { const u = undo.pop(); if (u) { S.worn = JSON.parse(u).filter((w) => item(w.id)); select(null); wornChanged(); } }, { id: 'undo' }), icb('share', t('share'), share), icb('x', t('undress'), () => S.worn.length && wear([])));
  tabs = h('div', { class: 'tabs', role: 'group', 'aria-label': t('category') }); strip = h('div', { class: 'strip' }); panel = h('div', { class: 'panel', hidden: true });
  fill(el, h('div', { class: 'closet' }, h('div', { class: 'rail', 'aria-hidden': 'true' }), h('div', { class: 'figure' }, canvas, ghost), bar, h('p', { class: 'wait', id: 'wait' }, t('preparing')), btn('btn main save-look', 'check', t('saveLook'), save, { id: 'saveLook' })), h('section', { class: 'drawer' }, tabs, strip, panel));
  stage = new Stage(canvas, ghost); gestures(canvas); tabsDraw(); stripDraw(); stage.draw();
}
export const leave = () => select(null);
on((w) => {
  if (!root?.isConnected) return; const wait = document.getElementById('wait');
  if (w === 'worn' || w === 'items') { stripDraw(); tabsDraw(); if (!dragging) stage.draw(); document.getElementById('undo').disabled = !undo.length; }
  if (w === 'avatar') stage.draw(); if (w === 'drawing' && wait) { clearTimeout(wait.t); wait.t = setTimeout(() => { wait.textContent = stage.ready ? t('drawing') : t('preparing'); wait.hidden = false; }, stage.ready ? 350 : 0); } if ((w === 'drawn' || w === 'draw-failed') && wait) { clearTimeout(wait.t); if (w === 'drawn' && stage.ready) wait.hidden = true; else wait.textContent = t('e.other'); root.dataset.drawn = String((+root.dataset.drawn || 0) + 1); }
});

function tabsDraw() { const has = new Set(S.items.map((i) => i.cat)), x = tabs.scrollLeft; fill(tabs, ...CATS.map((c) => h('button', { type: 'button', class: 'tab', 'data-c': c, 'aria-pressed': String(c === cat), onclick: () => { cat = c; select(null); tabsDraw(); stripDraw(); strip.scrollLeft = 0; } }, t(`c.${c}`), S.worn.some((w) => w.cat === c) && h('i', { class: 'on', 'aria-hidden': 'true' }), !has.has(c) && h('span', { class: 'sr' }, ` (0)`)))); tabs.scrollLeft = x; if (!tabs.moved) { tabs.moved = true; requestAnimationFrame(() => tabs.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'center' })); } }
function stripDraw() {
  const list = S.items.filter((i) => i.cat === cat && fits(i, S.prefs)), on1 = new Set(S.worn.map((w) => w.id)), x = strip.scrollLeft;
  fill(strip, ...(list.length ? [] : [h('p', { class: 'none' }, t('noneIn'))]), ...list.map((i) => card(i, on1.has(i.id), () => { tap(i); if (S.worn.some((w) => w.id === i.id)) requestAnimationFrame(() => strip.querySelector(`[data-id="${i.id}"]`)?.focus({ preventScroll: true })); }))); strip.scrollLeft = x;
  if (cat === 'top' && S.worn.filter((w) => w.cat === 'top').length === 1) strip.append(h('button', { type: 'button', class: 'card more', 'aria-pressed': String(layerNext), onclick: () => { layerNext = !layerNext; stripDraw(); if (layerNext) toast(t('layering')); } }, icon('plus'), h('span', {}, t('addLayer'))));
}
function card(i, worn, onclick) { return h('button', { type: 'button', class: 'card', 'data-id': i.id, 'aria-pressed': String(worn), 'aria-label': `${title(i)}${i.sample ? `, ${t('sample')}` : ''}${unsure(i) ? `, ${t('notSure')}` : ''}`, onclick }, thumb(`${i.id}/thumb`, () => pic(i.id, 'thumb')), i.sample && h('em', {}, t('sample')), unsure(i) && h('em', { class: 'q' }, '?')); }

/* ---------- adjusting one garment ---------- */
export function select(id) { sel = id; if (!panel) return; const w = S.worn.find((x) => x.id === id), i = w && item(id); panel.hidden = !i; strip.hidden = tabs.hidden = !!i; root.classList.toggle('adjusting', !!i); if (i) { panelDraw(i, w); say(t('adjust', { x: title(i) })); } }
function option(id, k, v) { remember(); S.worn = S.worn.map((w) => (w.id === id ? { ...w, [k]: v } : w)); wornChanged(); }
function panelDraw(i, w) {
  const a = { ...NO_ADJ, ...i.adj }, cloth = ['top', 'outer', 'dress', 'bottom', 'skirt', 'scarf', 'shoes', 'belt'].includes(i.cat), pc = (v) => `${Math.round(v * 100)}%`, S1 = (k, l, o = {}) => slider(l, { min: 0.6, max: 1.5, step: 0.01, value: a[k], fmt: pc, onchange: (v) => adjust(i.id, { [k]: v }), ...o });
  const sw = (k, l, inv) => h('button', { type: 'button', class: 'chip', 'aria-pressed': String(inv ? !w[k] : !!w[k]), onclick: (e) => { const v = !(S.worn.find((x) => x.id === i.id) || {})[k]; option(i.id, k, v); e.currentTarget.setAttribute('aria-pressed', String(inv ? !v : v)); } }, l);
  fill(panel, h('header', {}, h('h2', {}, t('adjust', { x: title(i) })), btn('btn small main', null, t('done'), () => select(null))), h('div', { class: 'opts' },
    h('div', { class: 'chips' }, i.cat === 'top' && sw('tuck', t('tuck')), i.cat === 'shoes' && sw('over', t('over')), i.cat === 'belt' && sw('over', t('beltOver')), i.cat === 'scarf' && sw('under', t('under')), h('button', { type: 'button', class: 'chip', onclick: () => { adjust(i.id, NO_ADJ).then(() => panelDraw(item(i.id), S.worn.find((x) => x.id === i.id))); } }, t('reset')), h('button', { type: 'button', class: 'chip', onclick: () => emit(`edit:${i.id}`) }, t('editItem')), h('button', { type: 'button', class: 'chip', onclick: () => wear(S.worn.filter((x) => x.id !== i.id)) }, t('takeOff'))),
    i.cat === 'outer' && slider(t('openFront'), { min: 0, max: 1, step: 0.05, value: w.open || 0, fmt: pc, onchange: (v) => option(i.id, 'open', v) }),
    cloth ? [S1('wide', t('wide')), i.cat !== 'belt' && S1('long', t('long'))] : slider(t('size'), { min: 0.5, max: 1.8, step: 0.01, value: a.wide, fmt: pc, onchange: (v) => adjust(i.id, { wide: v, long: v }) }), ['top', 'outer', 'dress'].includes(i.cat) && S1('sleeve', t('sleeve'), { min: 0.3 }), !cloth && slider(t('rot'), { min: -45, max: 45, step: 1, value: Math.round((-a.rot * 180) / Math.PI), fmt: (v) => `${v}°`, onchange: (v) => adjust(i.id, { rot: (-v * Math.PI) / 180 }) })), h('p', { class: 'hint' }, t('dragHint'), ' ', t('honest')));
}

let dragging = false;
function gestures(c) {
  const P = new Map(); let from = null, moved = false, d0 = 0, dx = 0, dy = 0, k = 1, lifted = false;
  const two = () => { const [a, b] = [...P.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]); }, mid = () => { const v = [...P.values()]; return [v.reduce((s, p) => s + p[0], 0) / v.length, v.reduce((s, p) => s + p[1], 0) / v.length]; };
  const restart = () => { from = mid().map((v, i) => v - [dx, dy][i]); if (P.size === 2) d0 = two() / k; };
  c.addEventListener('pointerdown', (e) => { if (P.size > 1) return; const p = stage.point(e); if (!P.size) { moved = false; dx = dy = 0; k = 1; lifted = false; const id = stage.hit(e); if (id !== sel && (id || !sel)) c.next = id; else c.next = sel; } P.set(e.pointerId, p); restart(); if (sel) { c.setPointerCapture(e.pointerId); e.preventDefault(); } });
  c.addEventListener('pointermove', (e) => { if (!P.has(e.pointerId)) return; P.set(e.pointerId, stage.point(e)); const m = mid(), X = m[0] - from[0], Y = m[1] - from[1]; if (!moved && Math.hypot(X, Y) < 10 && P.size < 2) return; moved = true; if (!sel) return; if (!lifted) { if (stage.busy) return; lifted = dragging = stage.lift(sel); if (!lifted) return; } dx = X; dy = Y; if (P.size === 2) k = Math.max(0.5, Math.min(2, two() / d0)); stage.move(dx, dy, k); });
  const up = (e) => {
    if (!P.delete(e.pointerId)) return; if (P.size) { restart(); return; }
    if (lifted) { const i = item(sel), a = { ...NO_ADJ, ...i.adj }; dragging = false; adjust(sel, { dx: a.dx + dx / PXCM, dy: a.dy - dy / PXCM, wide: a.wide * k, long: a.long * k }).then(() => sel && panelDraw(item(sel), S.worn.find((x) => x.id === sel))); lifted = false; return; }
    if (!moved && e.type === 'pointerup') { if (c.next) { cat = S.worn.find((w) => w.id === c.next)?.cat || cat; tabsDraw(); stripDraw(); } select(c.next || null); }
  }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  // keyboard: arrows walk through worn clothes, Enter adjusts, arrows then move the garment
  let at = 0; c.addEventListener('keydown', (e) => {
    const arrow = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key];
    if (sel && arrow) { e.preventDefault(); const a = { ...NO_ADJ, ...item(sel).adj }, s = e.shiftKey ? 3 : 0.7; adjust(sel, { dx: a.dx + arrow[0] * s, dy: a.dy + arrow[1] * s }); } else if (sel && e.key === 'Escape') { select(null); } else if (!sel && arrow && S.worn.length) { e.preventDefault(); at = (at + arrow[0] - arrow[1] + S.worn.length) % S.worn.length; say(title(item(S.worn[at].id))); } else if (!sel && (e.key === 'Enter' || e.key === ' ') && S.worn.length) { e.preventDefault(); select(S.worn[Math.min(at, S.worn.length - 1)].id); }
  });
}

/* ---------- ideas, saving, sharing ---------- */
export function shuffle() {
  const day = today(), last = lastWorn(S.diary), recent = new Set(S.diary.slice(-5).flatMap((d) => d.items)), l = suggest(S.items.filter((i) => !unsure(i)), { ...S.prefs, today: day, last, recent, seen }); if (l.length < 2) return toast(t('nothingToSuggest')); seen.add(keyOf(l)); if (seen.size > 60) seen = new Set();
  dressIn(l); if (!calm()) { root.classList.remove('swish'); void root.offsetWidth; root.classList.add('swish'); } return true;
}
export const asWorn = (l) => l.map((i) => ({ id: i.id, cat: i.cat, ...(i.cat === 'outer' ? { open: 0.5 } : {}), ...(i.cat === 'top' && l.some((x) => x.cat === 'skirt' || x.cat === 'belt') ? { tuck: true } : {}) }));
export function dressIn(l) { select(null); editing = null; wear(asWorn(l)); }
export function openLook(l) { select(null); editing = l.id; wear(l.worn.filter((w) => item(w.id)).map((w) => ({ ...w }))); }

const frame = ({ d }) => { let x0 = W, y0 = H, x1 = 0, y1 = 0; for (let y = 0; y < H; y += 2) for (let x = 0; x < W; x += 2) if (d[(y * W + x) * 4 + 3] > 20) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1 - x0, y1 - y0]; };
export async function lookThumb(worn) { const { img } = await picture(worn), [x, y, w, k] = frame(img), full = fromRgba(img), f = 460 / k, c = h('canvas', { width: Math.max(150, Math.round(w * f)) + 16, height: 476 }), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(full, x, y, w, k, (c.width - w * f) / 2, 8, w * f, 460); const b = await alphaBlob(c, 0.85); free(full); free(c); return b; }
async function save() {
  if (!S.worn.length) return toast(t('tapToWear')); const old = editing && S.looks.find((l) => l.id === editing), n = Math.max(0, ...S.looks.map((l) => l.n || 0)) + 1, input = h('input', { type: 'text', maxlength: '60', value: old?.name || '', placeholder: old ? lookTitle(old) : t('lookN', { n }), 'aria-label': t('lookName'), enterkeyhint: 'done' }); let seasons = old?.seasons || [], occ = old?.occasions || []; const worn = S.worn.map((w) => ({ ...w })), th = lookThumb(worn); th.catch(() => {});
  const go = async () => { const b = await th.catch(() => null), l = { id: old?.id || uid(), n: old?.n || n, name: input.value.trim(), seasons, occasions: occ, worn, at: Date.now(), added: old?.added || today() }; try { await saveLook(l, b); } catch { return toast(t('e.full')); } editing = l.id; s.close(); emit(`thumb:${l.id}`); toast(t('lookSaved'), [t('looks'), () => emit('go:looks')]); };
  const s = sheet(t('saveLook'), h('form', { class: 'form', onsubmit: (e) => { e.preventDefault(); go(); } }, h('label', {}, h('span', {}, t('lookName')), input), h('h3', {}, t('seasons')), chips(t('seasons'), SEASONS.map((x) => [x, t(`s.${x}`)]), seasons, (v) => { seasons = v; }, { many: true }), h('h3', {}, t('occasions')), chips(t('occasions'), OCCASIONS.map((x) => [x, t(`o.${x}`)]), occ, (v) => { occ = v; }, { many: true })), { foot: btn('btn main wide', 'check', t('save'), go, { id: 'lookGo' }) });
}
/** A shareable card: the avatar on the wardrobe lining. No photo of the user is involved. */
export async function lookImage(worn, label) {
  const { img } = await picture(worn), full = fromRgba(img), [x, y, w, k] = frame(img), c = h('canvas', { width: 1080, height: 1350 }), g = c.getContext('2d'), css = getComputedStyle(document.documentElement), v = (n) => css.getPropertyValue(n).trim(); g.fillStyle = v('--lining'); g.fillRect(0, 0, 1080, 1350); g.strokeStyle = v('--weave'); g.lineWidth = 2; for (let i = 0; i < 1080; i += 27) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 1350); g.stroke(); }
  const f = Math.min(1090 / k, 900 / w), X = 540 - (w * f) / 2, Y = 110; g.fillStyle = v('--brass'); g.fillRect(0, 46, 1080, 10); g.save(); g.translate(540, Y + k * f - 12); g.scale(1, 0.1); const s = g.createRadialGradient(0, 0, 10, 0, 0, 330); s.addColorStop(0, 'rgba(30,22,34,.42)'); s.addColorStop(1, 'rgba(30,22,34,0)'); g.fillStyle = s; g.fillRect(-340, -340, 680, 680); g.restore(); g.imageSmoothingQuality = 'high'; g.drawImage(full, x, y, w, k, X, Y, w * f, k * f); free(full);
  g.fillStyle = v('--ink'); g.font = '600 38px "Avenir Next", system-ui, sans-serif'; g.textAlign = 'center'; if (label) g.fillText(label, 540, 1290, 980); const b = await toBlob(c, 'image/jpeg', 0.92); free(c); return b;
}
async function share() { if (!S.worn.length) return toast(t('tapToWear')); const l = editing && S.looks.find((x) => x.id === editing); shareReady(await lookImage(S.worn, l?.name || '')); }
/** Safari only opens the share menu right after a tap, and drawing takes a moment: so the picture is shown first. */
export function shareReady(b) { const u = URL.createObjectURL(b); const s = sheet(t('pictureReady'), h('img', { class: 'shot', src: u, alt: t('pictureReady') }), { onclose: () => URL.revokeObjectURL(u), foot: btn('btn main wide', 'share', t('share'), () => { shareOrSave(b, 'look.jpg'); s.close(); }) }); }

/* ---------- avatar ---------- */
export function avatarSheet() {
  select(null); let a = { ...DEFAULT, ...S.avatar }; const set = (c) => { a = { ...a, ...c }; setAvatar(a); emit('avatar'); }, box = h('div', { class: 'form' }), pc = (v) => (v > 0 ? '+' : '') + Math.round(v * 10);
  const paint = () => fill(box, h('h3', {}, t('figure')), h('div', { class: 'bodies', role: 'group', 'aria-label': t('figure') }, BODIES.map((b) => h('button', { type: 'button', 'aria-pressed': String(b === a.body), onclick: (e) => { const y = box.parentNode.scrollTop; set({ body: b }); paint(); box.parentNode.scrollTop = y; box.querySelector('.bodies [aria-pressed=true]').focus(); } }, h('img', { src: `./assets/avatar/body-${b}.webp`, alt: '' }), h('span', {}, t(`b.${b}`))))),
    a.body !== 'manichino' && [h('h3', {}, t('skin')), chips(t('skin'), SKINS.map((c, i) => [String(i), t('skinN', { n: i + 1 }), c]), String(a.skin), (v) => set({ skin: +v }), { none: false, cls: 'dots' }), h('h3', {}, t('hair')), chips(t('hair'), STYLES.map((s) => [s, t(`h.${s}`)]), a.hair, (v) => set({ hair: v }), { none: false }), h('h3', {}, t('hairTone')), chips(t('hairTone'), HAIRS.map((c, i) => [String(i), t(`t.${i}`), c]), String(a.tone), (v) => set({ tone: +v }), { none: false, cls: 'dots' }), h('div', { class: 'chips' }, h('button', { type: 'button', class: 'chip', 'aria-pressed': String(!!a.beard), onclick: (e) => { set({ beard: !a.beard }); e.currentTarget.setAttribute('aria-pressed', String(a.beard)); } }, t('beard')))],
    h('h3', {}, t('shape')), ['height', 'width', 'shoulders', 'hips', 'legs'].map((k) => slider(t(k), { value: a[k], step: 0.1, fmt: pc, onchange: (v) => set({ [k]: v }) })), btn('btn', null, t('reset'), () => { set({ height: 0, width: 0, shoulders: 0, hips: 0, legs: 0 }); paint(); }));
  paint(); sheet(t('avatar'), box, { cls: 'side', soft: true });
}
export function filters(onset) { return h('div', { class: 'filters' }, chips(t('filterSeason'), SEASONS.map((x) => [x, t(`s.${x}`)]), S.prefs.season, (v) => { setPrefs({ season: v }); onset(); }), chips(t('filterOccasion'), OCCASIONS.map((x) => [x, t(`o.${x}`)]), S.prefs.occasion, (v) => { setPrefs({ occasion: v }); onset(); })); }

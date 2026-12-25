// Our liquid glass. One look, two ways of bending light:
//  - Chromium can push the live backdrop through a displacement map (technique
//    first written for projects/file-manager/js/lens.js);
//  - Safari and Firefox cannot, so the rim shows an enlarged, shifted copy of
//    the same scene picture that lies behind the page. Over the moving pitch,
//    where there is no picture to copy, the rim is drawn light only.
// On both, a highlight follows the finger.
let maps = 0, ro = null, on = false, raf = 0;
const seen = new Map(), root = globalThis.document?.documentElement;
const mq = (q) => globalThis.matchMedia?.(q).matches;
export function canRefract() { const b = navigator.userAgentData?.brands?.map((x) => x.brand).join() || ''; return /Chromium|Google Chrome|Microsoft Edge/.test(b) && CSS.supports('backdrop-filter', 'url(#x) blur(1px)'); }
function map(w, h, r) {
  const k = 0.5, W = Math.max(2, Math.round(w * k)), H = Math.max(2, Math.round(h * k)), c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H), R = Math.min(r * k, W / 2, H / 2), E = Math.max(5, Math.min(15, Math.min(W, H) * 0.42));
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const px = i + 0.5, py = j + 0.5, cx = Math.min(Math.max(px, R), W - R), cy = Math.min(Math.max(py, R), H - R); let dx = px - cx, dy = py - cy, d; const l = Math.hypot(dx, dy);
    if (l > 0) { d = R - l; dx /= l; dy /= l; } else { const a = [px, W - px, py, H - py]; d = Math.min(...a); const q = a.indexOf(d); dx = q === 0 ? -1 : q === 1 ? 1 : 0; dy = q === 2 ? -1 : q === 3 ? 1 : 0; }
    const t = Math.max(0, Math.min(1, 1 - d / E)), m = t * t * t, o = (j * W + i) * 4; im.data[o] = 128 - dx * m * 127; im.data[o + 1] = 128 - dy * m * 127; im.data[o + 2] = 128; im.data[o + 3] = 255;
  }
  x.putImageData(im, 0, 0); return c.toDataURL();
}
function build(el) {
  const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight); if (w < 8 || h < 8 || w * h > 420000) return; const key = w + 'x' + h; if (el.dataset.lk === key) return; el.dataset.lk = key;
  let host = document.getElementById('lensDefs'); if (!host) { host = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); host.id = 'lensDefs'; host.setAttribute('aria-hidden', 'true'); host.style.cssText = 'position:absolute;width:0;height:0'; document.body.append(host); }
  const id = (el.dataset.li ||= 'lens' + ++maps); let f = document.getElementById(id); if (!f) { f = document.createElementNS('http://www.w3.org/2000/svg', 'filter'); f.id = id; host.append(f); }
  for (const [a, v] of Object.entries({ x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', primitiveUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' })) f.setAttribute(a, v);
  f.innerHTML = `<feImage href="${map(w, h, parseFloat(getComputedStyle(el).borderTopLeftRadius) || 20)}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${Math.min(46, h * 0.55) | 0}" xChannelSelector="R" yChannelSelector="G"/>`; el.style.setProperty('--lens', `url(#${id})`);
}
function place() { raf = 0; for (const el of seen.keys()) { if (!el.isConnected) { seen.delete(el); ro?.unobserve(el); document.getElementById(el.dataset.li)?.remove(); continue; } if (!on) { const r = el.getBoundingClientRect(); if (r.bottom > -40 && r.top < innerHeight + 40) { el.style.setProperty('--gx', -r.left + 'px'); el.style.setProperty('--gy', -r.top + 'px'); } } } }
export const nudge = () => { raf ||= requestAnimationFrame(place); };
/** Call after new glass enters the page. */
export function polish(scope = document) { if (!root || root.dataset.glass === 'solid') return; for (const el of scope.querySelectorAll('.glass.lens')) { if (seen.has(el)) continue; seen.set(el, 1); ro?.observe(el); if (on) build(el); } nudge(); }
export function setGlass(mode = 'auto') {
  const less = mode === 'solid' || (mode === 'auto' && (mq('(prefers-reduced-transparency: reduce)') || mq('(prefers-contrast: more)'))); root.dataset.glass = less ? 'solid' : 'full'; on = !less && canRefract(); root.classList.toggle('refract', on);
  ro ??= globalThis.ResizeObserver && new ResizeObserver((l) => { for (const e of l) if (on) build(e.target); nudge(); }); polish();
}
export function followLight() {
  const move = (e) => { const el = e.target.closest?.('.glass, .btn'); if (!el) return; const r = el.getBoundingClientRect(); el.style.setProperty('--lx', ((e.clientX - r.left) / r.width) * 100 + '%'); el.style.setProperty('--ly', ((e.clientY - r.top) / r.height) * 100 + '%'); };
  addEventListener('pointerdown', (e) => { move(e); const b = e.target.closest?.('.btn, .glass.press'); if (b) { b.classList.add('lit'); setTimeout(() => b.classList.remove('lit'), 420); } }, { passive: true }); addEventListener('pointermove', move, { passive: true }); addEventListener('scroll', nudge, { passive: true, capture: true }); addEventListener('resize', nudge, { passive: true });
}

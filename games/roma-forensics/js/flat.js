/* The set without WebGL: photographs of every shot in both lights, the same hotspots, the same rules.
   Same surface as world.js, so the screens never need to know. Images come from tools/stills.mjs. */
const art = (p) => new URL(`../art/${p}`, import.meta.url).href, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
/** Moves a hotspot off its neighbours, so each one can be tapped (up to a few rounds: a push may land it on another). */
export function apart(put, X, Y, W, H, gap = 50) {
  for (let n = 0; n < 6; n++) { let hit = false; for (const [a, b] of put) { const dx = X - a, dy = Y - b, d = Math.hypot(dx, dy); if (d < gap - .5) { hit = true; const g = gap + n * 6; X = clamp(a + (d < 1 ? g : dx / d * g), 30, W - 30); Y = clamp(b + (d < 1 ? n * 14 : dy / d * g), 92, H - 154); } } if (!hit) break; }
  return [X, Y];
}
export function createFlat(box) {
  const el = (t, c) => { const e = document.createElement(t); e.className = c; return e; };
  const wrap = el('div', 'flat'), img = el('img', 'flat-img'), who = el('img', 'flat-who'), prop = el('img', 'flat-prop'), layer = el('div', 'hotspots'); for (const i of [img, who, prop]) { i.alt = ''; i.draggable = false; } who.hidden = prop.hidden = true; wrap.append(img, who); box.append(wrap, layer, prop);
  let map = null, set = '', shot = 0, mode = 'scena', shots = 0, quiet = false, talk = false, open = false, pick = () => {}, shotCb = () => {}, propCb = () => {}, sx = null, turned = false, replaying = false; const pts = new Map();
  const place = () => {
    const W = box.clientWidth, H = box.clientHeight, a = map ? map.w / map.h : .5, k = Math.max(H / 1, W / a > H * 1.5 ? H : W / a), w = k * a, x0 = (W - w) / 2, y0 = (H - k) / 2; Object.assign(img.style, { width: `${w}px`, height: `${k}px`, left: `${x0}px`, top: `${y0}px` });
    const put = []; for (const [, p] of pts) { const at = p.pos?.[shot], on = !!at && !quiet && !talk && !open && !replaying && p.on && p.shots.includes(shot + 1) && (!p.light || p.light === mode); if (at) { const [X, Y] = apart(put, clamp(x0 + at[0] * w, 30, W - 30), clamp(y0 + at[1] * k, 92, H - 154), W, H); if (on) put.push([X, Y]); p.btn.style.transform = `translate3d(${X}px,${Y}px,0)`; } p.btn.classList.toggle('on', on); p.btn.tabIndex = on ? 0 : -1; p.btn.setAttribute('aria-hidden', String(!on)); }
  };
  const draw = () => { if (set) img.src = art(`stills/${set}_${shot + 1}_${mode}.webp`); place(); };
  wrap.addEventListener('pointerdown', (e) => { sx = e.clientX; }); wrap.addEventListener('pointerup', (e) => { if (sx != null && !talk && !open && Math.abs(e.clientX - sx) > 60) api.nextShot(e.clientX < sx ? 1 : -1); sx = null; });
  prop.addEventListener('click', () => { if (!turned) { api.revealProp(); propCb('detail'); } }); addEventListener('resize', place);
  const api = {
    kind: '2d', stats: { fps: 60, calls: 0, tris: 0 }, get shot() { return shot; }, get shots() { return shots; }, get mode() { return mode; },
    async load(name, { finds = [], light = 'scena' } = {}) { api.clear(); map ||= await (await fetch(art('stills/map.json'))).json(); set = name; mode = light; shot = 0; shots = map.sets[name].shots; for (const f of finds) { const b = el('button', 'hot'); b.type = 'button'; b.dataset.find = f.id; b.innerHTML = '<i></i>'; b.addEventListener('click', () => pick(f.id)); layer.append(b); pts.set(f.id, { btn: b, on: true, shots: [].concat(f.shot), light: f.light, pos: map.sets[name].poi[f.poi || f.id] }); } draw(); },
    clear() { pts.clear(); layer.replaceChildren(); talk = open = quiet = replaying = false; who.hidden = prop.hidden = true; },
    onPick(f) { pick = f; }, onShot(f) { shotCb = f; }, goShot(i) { shot = clamp(i, 0, shots - 1); talk = false; who.hidden = true; draw(); shotCb(shot); }, nextShot(d) { api.goShot((shot + d + shots) % shots); },
    setMode(m) { mode = m; draw(); }, setStill() {}, quiet(v) { quiet = v; place(); }, focus() {}, back() { talk = false; who.hidden = true; place(); }, act() {}, has: () => false, stopLoop() {}, resume() {}, skipBeat() {},
    mark(id, { on = true, done = false, label = '', hl = true } = {}) { const p = pts.get(id); if (!p) return; p.on = on; p.btn.classList.toggle('done', done); p.btn.classList.toggle('faint', !hl); p.btn.setAttribute('aria-label', label); place(); },
    async talk(id) { talk = true; who.src = art(`portraits/${id}.webp`); who.hidden = false; place(); },
    async prop(id, cb) { propCb = cb || (() => {}); open = true; turned = false; prop.dataset.id = id; prop.src = art(`props/${id}.webp`); prop.hidden = false; place(); return true; },
    revealProp() { turned = true; prop.src = art(`props/${prop.dataset.id}_b.webp`); }, closeProp() { open = false; prop.hidden = true; place(); },
    async replay(beats, onBeat) { replaying = true; place(); let go; api.skipBeat = () => go?.(); for (const [i, b] of beats.entries()) { mode = b.light || mode; const a = (b.actors || [])[0]; if (a) { who.src = art(`portraits/${a.id}.webp`); who.hidden = false; } else who.hidden = true; draw(); onBeat?.(i, b); await new Promise((r) => { go = r; setTimeout(r, b.ms); }); } who.hidden = true; replaying = false; api.skipBeat = () => {}; place(); },
    dispose() { removeEventListener('resize', place); wrap.remove(); layer.remove(); prop.remove(); }
  };
  return api;
}

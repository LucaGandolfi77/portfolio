/** Ties everything together: boot, the loop, the few buttons. The rules live in js/sim, the picture in js/render. */
import { store, load, save } from './save.js';
import { T as WORDS } from '../data/strings.js';
import { PLACES, RIDES, SQUARES } from '../data/places.js';
import { World, inflate } from '../sim/world.js';
import { Ride } from '../sim/ride.js';
import { AutoRide } from '../sim/auto.js';
import { furnish } from '../sim/furnish.js';
import { Life } from '../sim/life.js';
import { Listen } from '../sim/listen.js';
import { Engine } from '../render/engine.js';
import { City } from '../render/city.js';
import { Rider } from '../render/rider.js';
import { Props, Air } from '../render/props.js';
import { Signs } from '../render/signs.js';
import { Landmarks } from '../render/landmarks.js';
import { U } from '../render/shade.js';
import { Sound } from '../audio/sound.js';
import { Input } from './input.js';
import { Folded } from './map.js';
const SIGHTS = [[-284, 5, 48], [-308, -58, 34], [-27, 52, 50], [-75, 97, 42], [178, -118, 60], [-13.5, 32.7, 26]];
const $ = (id) => document.getElementById(id), base = new URL('../../', import.meta.url).href, HOURS = ['dawn', 'morning', 'noon', 'golden', 'dusk', 'night'], SEAS = ['spring', 'summer', 'autumn', 'winter'], WEA = ['clear', 'veiled', 'fog', 'rain'];
const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`, ICON = { map: svg('<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14"/>'), photo: svg('<path d="M3 6h18v13H3zM15 9.5h3.5v4H15zM6 11h6M6 14h6"/>'), menu: svg('<path d="M5 8h14M5 16h14"/><circle cx="9" cy="8" r="2.2" fill="#f1e9d6"/><circle cx="15" cy="16" r="2.2" fill="#f1e9d6"/>'), bell: svg('<path d="M4 15a8 8 0 0116 0zM12 7V4M2.5 15h19M10 19h4"/>'), auto: svg('<circle cx="6" cy="16" r="4"/><circle cx="18" cy="16" r="4"/><path d="M6 16l4-8h5l3 8M10 8l4 8H6M9 5.5h3"/>') };
load(); const q = new URLSearchParams(location.search); for (const [k, v, L] of [['season', 's', SEAS], ['hour', 't', HOURS], ['weather', 'w', WEA], ['lang', 'lang', ['it', 'en']]]) if (L.includes(q.get(v))) store[k] = q.get(v);
let L = WORDS[store.lang], A = null, state = 'boot', eng, world, city, bike, rider, props, air, life, listen, sound, input, auto, map, lm, signs;
const say = (() => { let t; return (s, ms = 5200) => { const h = $('hint'); h.textContent = s; h.hidden = !s; clearTimeout(t); if (s) t = setTimeout(() => { h.hidden = true; }, ms); }; })();
function words() {
  L = WORDS[store.lang]; document.documentElement.lang = store.lang; document.title = `Sottovoce · ${L.sub}`; $('cSub').textContent = L.sub; $('cIdea').textContent = L.idea; $('cFromL').textContent = L.from; $('go').textContent = L.go; $('cLang').textContent = store.lang === 'it' ? 'English' : 'Italiano'; $('cLang').lang = store.lang === 'it' ? 'en' : 'it';
  const s = $('cFrom'), v = s.value || (store.at ? 'at' : PLACES.some((p) => p.id === q.get('p')) ? q.get('p') : 'duomo'); s.replaceChildren(...[...(store.at ? [['at', L.again]] : []), ...PLACES.map((p) => [p.id, L.places[p.id]])].map(([k, n]) => new Option(n, k, false, k === v)));
  for (const [id, i, n] of [['bMap', 'map', L.map], ['bPhoto', 'photo', L.photo], ['bMenu', 'menu', L.menu], ['bBell', 'bell', L.bell], ['bAuto', 'auto', L.auto]]) { $(id).innerHTML = ICON[i]; $(id).setAttribute('aria-label', n); $(id).title = n; } $('sClose').textContent = $('mClose').textContent = L.close; $('pHint').textContent = L.photoHint; $('pShoot').textContent = L.shoot; $('pBike').innerHTML = ICON.auto; $('pBike').setAttribute('aria-label', L.bikeShow); $('pBack').innerHTML = svg('<path d="M6 6l12 12M18 6L6 18"/>'); $('pBack').setAttribute('aria-label', L.back); $('cardX').textContent = L.close; $('mapV').setAttribute('aria-label', L.map); if (map) map.names = L.places; if (state === 'ride') stub(true);
}
const step = (s, k) => { $('cStep').textContent = s; if (k !== undefined) { $('cBar').firstElementChild.style.width = `${k * 100}%`; $('cBar').setAttribute('aria-valuenow', Math.round(k * 100)); } };
function broken(m) { step(m); $('cBar').hidden = true; const b = document.createElement('button'); b.className = 'stamp'; b.type = 'button'; b.textContent = L.retry; b.onclick = () => location.reload(); $('cStep').after(b); }
/* ---- light and weather */
function day() { eng.setDay(store.season, store.hour, store.weather); props.season(store.season, store.hour, store.weather); air.mood(store.season, store.hour, store.weather); life.mood(store); life.full = false; listen.mood(store); rider.dress(store.season); stub(true); save(); }
let shown = ''; function stub(force) { let s = SQUARES.find((p) => Math.hypot(p[1] - bike.x, p[2] - bike.z) < p[3])?.[0] || world.streetName(bike.x, bike.z); if (!s) { let d = 420; s = L.street; for (const p of PLACES) { const k = Math.hypot(p.x - bike.x, p.z - bike.z); if (k < d) { d = k; s = L.places[p.id]; } } } if (s !== shown || force) { shown = s; $('street').textContent = s; $('mood').textContent = `${L.hours[store.hour]}, ${L.seasons[store.season].toLowerCase()}, ${L.weathers[store.weather].toLowerCase()}`; } }
/* ---- moving about */
function put(p) { bike.place(p); auto.guide = false; auto.line = null; setAuto(false, true); map.ride = null; life.a = []; life.full = false; props.last = null; listen.line = null; store.ink.push(NaN, NaN); lm.near(p.x, p.z, 700).catch(() => {}); }
function setAuto(on, quiet) { A.auto = on; A.rejoin = 0; if (on && !auto.guide) auto.join(bike); if (!on) { auto.guide = false; map.ride = null; } $('bAuto').setAttribute('aria-pressed', on); if (!quiet) say(on ? L.autoOn : L.autoOff); }
function guided(id) { const r = RIDES.find((v) => v.id === id); put({ x: r.via[0][0], z: r.via[0][1], h: 0 }); if (!auto.follow(r.via)) return; const p = auto.line.p; bike.place({ x: p[0], z: p[1], h: Math.atan2(p[4] - p[0], -(p[5] - p[1])) }); A.auto = true; $('bAuto').setAttribute('aria-pressed', true); map.ride = p; A.tour = id; closeAll(); say(L.ridesT[id].join('. ')); }
const ring = () => { sound.once('bell', 0.5, 0.98 + Math.random() * 0.04); bike.bell = 0.5; };
/* ---- panels */
const modal = () => $('sheet').open || $('card').open || !$('mapV').hidden || state === 'photo' || state !== 'ride' && state !== 'photo';
function closeAll() { $('sheet').close(); $('mapV').hidden = true; $('hud').hidden = state !== 'ride'; }
const el = (t, o = {}, ...c) => { const e = document.createElement(t); for (const k in o) k in e ? e[k] = o[k] : e.setAttribute(k, o[k]); e.append(...c); return e; };
function pick(title, list, cur, on) { const box = el('div', { className: 'pick', role: 'group', ariaLabel: title }); for (const [k, n] of list) { const b = el('button', { type: 'button', textContent: n, onclick: () => { for (const x of box.children) x.setAttribute('aria-pressed', x === b); on(k); } }); b.setAttribute('aria-pressed', k === cur); box.append(b); } return [el('h3', { textContent: title }), box]; }
function sheet(title, ...body) { $('sTitle').textContent = title; $('sBody').replaceChildren(...body.flat()); if (!$('sheet').open) $('sheet').showModal(); $('sheet').scrollTop = 0; }
const names = (o, l) => l.map((k) => [k, o[k]]);
function lightSheet() { sheet(L.change, pick(L.hour, names(L.hours, HOURS), store.hour, (k) => { store.hour = k; day(); }), pick(L.season, names(L.seasons, SEAS), store.season, (k) => { store.season = k; day(); }), pick(L.weather, names(L.weathers, WEA), store.weather, (k) => { store.weather = k; day(); })); }
function menuSheet() {
  const row = (n, i) => el('label', { className: 'row' }, el('span', { textContent: n }), i), tick = (n, k) => row(n, el('input', { type: 'checkbox', checked: store[k], onchange: (e) => { store[k] = e.target.checked; apply(); } })), slide = (n, k, a, b, s) => row(n, el('input', { type: 'range', min: a, max: b, step: s, value: store[k], oninput: (e) => { store[k] = +e.target.value; apply(); } }));
  const ctl = [['one', L.one], ['two', L.two]]; if ('DeviceOrientationEvent' in globalThis && matchMedia('(pointer: coarse)').matches) ctl.push(['tilt', L.tilt]);
  sheet(L.settings, pick(L.control, ctl, store.control, async (k) => { if (k === 'tilt' && !await input.askTilt()) { say(L.tiltNo); store.control = 'one'; menuSheet(); } else store.control = k; save(); }), tick(L.left, 'left'), tick(L.assist, 'assist'), tick(L.calm, 'calm'), tick(L.bob, 'bob'), slide(L.fov, 'fov', 58, 88, 1), slide(L.sound, 'vol', 0, 1, 0.05), slide(L.town, 'town', 0, 1.4, 0.05), pick(L.gfx, [['auto', L.gfxAuto], ['low', L.gfxLow], ['high', L.gfxHigh]], store.gfx, (k) => { store.gfx = k; save(); say(L.reload); }), pick(L.lang, [['it', 'Italiano'], ['en', 'English']], store.lang, (k) => { store.lang = k; words(); save(); menuSheet(); }), el('h3', { textContent: L.about }), ...L.aboutBody.map(([a, b]) => el('p', {}, el('b', { textContent: a + '. ' }), b)), el('h3', { textContent: L.credits }), el('p', { textContent: L.creditsBody }));
}
function apply() { save(); document.body.classList.toggle('left', store.left); sound?.set(store.vol, store.town); lens(); }
function lens(zoom = 1) { const land = innerWidth > innerHeight; eng.cam.fov = Math.max(18, (land ? store.fov * 0.80 : store.fov) / zoom); eng.cam.updateProjectionMatrix(); }
function openMap() { $('mapV').hidden = false; $('hud').hidden = true; map.names = L.places; map.open(bike); mapCard(null); $('mClose').focus({ preventScroll: true }); }
function mapCard(sel) {
  const c = $('mCard'); if (sel) { c.replaceChildren(el('h2', { textContent: sel.id ? L.places[sel.id] : sel.name || L.street }), el('p', { textContent: sel.id ? L.placeNotes[sel.id] : '' }), el('button', { className: 'stamp', type: 'button', textContent: L.start, onclick: () => { put(sel); closeAll(); stub(true); } })); return; }
  c.replaceChildren(el('h2', { textContent: L.rides }), el('div', { className: 'list' }, ...RIDES.map((r) => el('button', { type: 'button', onclick: () => guided(r.id) }, el('b', { textContent: L.ridesT[r.id][0] }), el('span', { textContent: L.ridesT[r.id][1] })))), el('p', { textContent: L.ink }), el('button', { className: 'plain', type: 'button', textContent: L.erase, onclick: () => { store.ink.length = 0; save(); map.draw(); } }));
}
/* ---- postcards */
const ph = { yaw: 0, pitch: 0, zoom: 1, bike: true };
function photo(on) { state = on ? 'photo' : 'ride'; $('photoV').hidden = !on; $('hud').hidden = on; Object.assign(ph, { yaw: 0, pitch: 0.04, zoom: 1, bike: true }); rider.root.visible = true; $('pBike').setAttribute('aria-pressed', true); input.on.look = on ? (dx, dy, n) => { if (n > 1) { ph.zoom = Math.max(1, Math.min(3.4, ph.zoom * (1 - dy * 0.004))); } else { ph.yaw -= dx * 0.0042 / ph.zoom; ph.pitch = Math.max(-0.9, Math.min(1.1, ph.pitch + dy * 0.0036 / ph.zoom)); } } : null; if (!on) lens(); }
async function shoot() {
  frame(0); const s = eng.r.domElement, W = 1500, H = 1050, port = innerHeight > innerWidth, w = port ? H : W, h = port ? W : H, c = el('canvas', { width: w, height: h }), g = c.getContext('2d'), m = 44, foot = 128, iw = w - m * 2, ih = h - m - foot; g.fillStyle = '#f1e9d6'; g.fillRect(0, 0, w, h); const k = Math.max(iw / s.width, ih / s.height), sw = iw / k, sh = ih / k; g.imageSmoothingQuality = 'high'; g.drawImage(s, (s.width - sw) / 2, (s.height - sh) / 2, sw, sh, m, m, iw, ih);
  g.fillStyle = '#2b2a26'; g.font = 'italic 44px Georgia, serif'; g.textBaseline = 'middle'; g.fillText(shown, m, h - foot + 48, iw * 0.62); g.font = '24px Georgia, serif'; g.fillStyle = '#6a604c'; g.fillText(`${L.hours[store.hour]}, ${L.seasons[store.season].toLowerCase()}`, m, h - foot + 92); g.textAlign = 'right'; g.fillText('Sottovoce', w - m, h - foot + 48); g.font = '17px Georgia, serif'; g.fillText('© OpenStreetMap · Regione Emilia-Romagna', w - m, h - foot + 92);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.92)), file = new File([blob], 'sottovoce-fidenza.jpg', { type: 'image/jpeg' }), url = URL.createObjectURL(blob), can = navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches; $('cardI').src = url; $('cardI').alt = `${L.photo}: ${shown}`; $('cardS').textContent = can ? L.share : L.save; $('cardS').onclick = async () => { if (can) { try { await navigator.share({ files: [file] }); } catch { /* changed their mind */ } } else el('a', { href: url, download: 'sottovoce-fidenza.jpg' }).click(); }; $('card').onclose = () => URL.revokeObjectURL(url); $('card').showModal();
}
/* ---- the loop */
const still = { steer: 0, pedal: 0, brake: 0.5 }; let last = 0, tick = 0;
function helped(i) { // a hand on the handlebar: off the walls, along the street
  if (!store.assist || bike.v < 0.8) return i; const fx = Math.sin(bike.h), fz = -Math.cos(bike.h), a = 1.6 + bike.v * 0.7, p = { x: bike.x + fx * a, z: bike.z + fz * a }, x = p.x, z = p.z; let s = i.steer; if (world.push(p, 0.85)) { const side = (p.x - x) * -fz + (p.z - z) * fx; s += Math.max(-0.45, Math.min(0.45, side * 0.9)); }
  else if (Math.abs(i.steer) < 0.04 && tick % 6 === 0) { const n = world.nearestEdge(bike.x, bike.z); A.along = 0; if (n && n.d < 7) { const q = n.e.p, h = Math.atan2(q[n.i + 2] - q[n.i], -(q[n.i + 3] - q[n.i + 1])); let e = Math.atan2(Math.sin(h - bike.h), Math.cos(h - bike.h)); if (Math.abs(e) > Math.PI / 2) e -= Math.sign(e) * Math.PI; if (Math.abs(e) < 0.45) A.along = e * 0.55; } }
  if (Math.abs(i.steer) < 0.04) s += A.along || 0; return { ...i, steer: Math.max(-1, Math.min(1, s)) };
}
function frame(dt) {
  tick++; let i = state === 'ride' && !modal() ? input.read(dt) : still;
  if (A.auto && state === 'ride' && !modal()) { if (i.any && (Math.abs(i.steer) > 0.12 || i.brake || !auto.guide)) A.rejoin = 1.1; if (A.rejoin > 0) { A.rejoin -= dt; if (A.rejoin <= 0 && !auto.guide) auto.join(bike); } else { const d = auto.drive(bike, { dt }); if (d.done) { setAuto(false, true); say(L.done); } i = d; } } else i = helped(i);
  if (state === 'cover') i = still; bike.bell = Math.max(0, (bike.bell || 0) - dt); if (dt > 0) bike.update(dt, i); U.uTime.value = (U.uTime.value + dt) % 3600;
  const open = !modal() || state === 'photo' || state === 'cover'; if (dt > 0) life.update(dt, bike); const e = listen.update(dt, bike), fx = Math.sin(bike.h), fz = -Math.cos(bike.h);
  if (tick % 20 === 0) { let tree = 0; for (const k of ['lime', 'plane', 'poplar', 'fir']) for (const t of props.set.trees[k]) { const d = Math.abs(t.x - bike.x) + Math.abs(t.z - bike.z); if (d < 26) tree += (26 - d) / 60; } A.tree = Math.min(1, tree); stub(); A.town = Math.hypot(bike.x + 150, bike.z - 10) < 420; let c = null; for (const a of life.a) if (a.kind === 'car') { const d = Math.hypot(a.x - bike.x, a.z - bike.z); if (d < 38 && (!c || d < c.d)) c = { d, a }; } A.car = c && { g: Math.pow(1 - c.d / 38, 1.6) * Math.min(1, 0.3 + c.a.v / 6), v: c.a.v, pan: side(c.a) }; if (life.train) life.train.pan = side(life.train.cars?.[2] || bike); }
  sound.update(dt || 0.016, bike, e, { hour: store.hour, season: store.season, weather: store.weather, train: life.train, car: A.car, tree: A.tree || 0, town: A.town, water: Math.max(0, 1 - world.riverDist(bike.x, bike.z) / 40) }); if (props.flap) { props.flap = false; sound.once('gravel', 0.10, 2.2, 0, sound.city); }
  gaze(dt); rider.update(bike, dt || 0.001, { calm: store.calm, bob: store.bob, back: innerHeight > innerWidth ? 0.26 : 0.10, yaw: state === 'photo' ? ph.yaw : A.gy, pitch: state === 'photo' ? ph.pitch : A.gu + (innerWidth > innerHeight ? -0.05 : 0) }); if (state === 'photo') { eng.cam.rotation.z = 0; rider.root.visible = ph.bike; lens(ph.zoom); }
  const lh = bike.h + (state === 'photo' ? ph.yaw : 0); props.refill(bike.x, bike.z, lh); props.live(life, bike, dt); air.update(eng.cam.position.x, eng.cam.position.y, eng.cam.position.z, !A.town || bike.surf === 10); signs.update(); A.near = city.update(bike.x, bike.z, fx, fz); if (open || $('sheet').open) eng.render(bike.x, bike.z, lh);
  const s = $('story'), l = state === 'ride' ? listen.line : null; if (l !== A.line) { A.line = l; s.hidden = !l; if (l) s.textContent = l.text[store.lang]; }
  if (state === 'ride' && dt > 0) { A.t += dt; if (A.t > 5) { A.t = 0; store.at = { x: +bike.x.toFixed(1), z: +bike.z.toFixed(1), h: +bike.h.toFixed(2) }; save(); lm.near(bike.x, bike.z, 700).catch(() => {}); } const k = store.ink, n = k.length; if (!n || !(Math.hypot(k[n - 2] - bike.x, k[n - 1] - bike.z) < 6)) { k.push(+bike.x.toFixed(1), +bike.z.toFixed(1)); if (k.length > 8000) k.splice(0, 1000); } if (store.hints < 2 && bike.dist > 60 && !A.hint) { A.hint = 1; store.hints++; say(L.hintSlow, 7000); } }
}
/** When the bicycle rides itself, the eyes are free: they drift towards what is worth a look. */
function gaze(dt) {
  let y = 0, u = 0; if (A.auto && !A.rejoin && !store.calm && state === 'ride') { let b = 0; for (const [x, z, r] of SIGHTS) { const dx = x - bike.x, dz = z - bike.z, d = Math.hypot(dx, dz); if (d > r) continue; const a = Math.atan2(Math.sin(Math.atan2(dx, -dz) - bike.h), Math.cos(Math.atan2(dx, -dz) - bike.h)), w = (1 - d / r) * Math.max(0, 1 - Math.max(0, Math.abs(a) - 1.0) / 0.9); if (w > b) { b = w; y = Math.max(-0.75, Math.min(0.75, a * 0.8)) * Math.min(1, w * 3); u = 0.10 * Math.min(1, w * 3); } } y *= Math.max(0.15, 1 - Math.abs(bike.yawRate) * 1.3); }
  A.gy = (A.gy || 0) + (y - (A.gy || 0)) * Math.min(1, dt * 0.9); A.gu = (A.gu || 0) + (u - (A.gu || 0)) * Math.min(1, dt * 0.9);
}
const side = (o) => Math.sin(Math.atan2(o.x - bike.x, -(o.z - bike.z)) - bike.h) * 0.8;
function loop(t) { A.raf = requestAnimationFrame(loop); const dt = (t - last) / 1000; last = t; if (dt <= 0) return; const t0 = performance.now(); try { frame(Math.min(dt, 0.1)); A.cpu = (A.cpu || 0) + (performance.now() - t0 - (A.cpu || 0)) * 0.05; } catch (e) { cancelAnimationFrame(A.raf); console.error(e); throw e; } eng.pace(dt); if (store.gfx === 'auto' && eng.tier && eng.scale <= eng.min + 0.01 && eng.ms > 27 && !eng.capped && !eng.hold) { A.slow = (A.slow || 0) + dt; if (A.slow > 5) { eng.tier = 0; city.far = [60, 190, 700]; eng.shR = 24; U.uShR.value = 24; props.last = null; } } else A.slow = 0; }
function pause(p) { if (!A || state === 'lost') return; if (p) { cancelAnimationFrame(A.raf); A.raf = 0; sound.pause(true); save(); } else if (!A.raf) { last = performance.now(); A.raf = requestAnimationFrame(loop); sound.pause(false); } }
/* ---- boot */
async function get(p, kind, n) { const r = await fetch(base + p); if (!r.ok) throw new Error(`${p}: ${r.status}`); const d = kind === 'json' ? await r.json() : new Uint8Array(await inflate(await r.arrayBuffer())); n(); return d; }
async function boot() {
  words(); const cv = $('view'); if (!globalThis.WebGL2RenderingContext) { broken(L.portalErr); return; } let done = 0; const all = 34, one = () => step(L.loading, Math.min(0.75, ++done / all)); step(L.loading, 0.02);
  const [town, surf, sky] = await Promise.all([get('data/town.json', 'json', one), get('data/surface.bin', 0, one), get('data/sky.bin', 0, one)]); world = new World(town, surf, sky);
  const small = store.gfx === 'low' || store.gfx === 'auto' && ((navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 4) < 4); try { eng = new Engine(cv, world, { tier: store.gfx === 'high' ? 2 : small ? 0 : 1 }); } catch { broken(L.portalErr); return; }
  cv.addEventListener('webglcontextlost', (e) => { e.preventDefault(); clearTimeout(A?.off); pause(true); state = 'lost'; $('hud').hidden = true; $('photoV').hidden = $('mapV').hidden = true; $('sheet').close(); $('cover').hidden = false; $('cover').className = ''; $('cGo').hidden = true; broken(L.lost); });
  city = new City(eng.scene, base, { workers: small ? 1 : 2, ground: small ? 256 : 512 }); city.aniso = eng.aniso; if (small) city.far = [60, 190, 700]; eng.depthFor = (o) => o.material === city.mats.wall ? city.mats.depth : null; lm = new Landmarks(eng.scene, city.mats, base); signs = new Signs(eng, city); rider = new Rider(eng); props = new Props(eng, base); air = new Air(eng); bike = new Ride(world); auto = new AutoRide(world); listen = new Listen(); sound = new Sound((k) => city.sound(k)); const set = furnish(world); life = new Life(world, set.seats); eng.setLamps(set.lamps);
  A = { auto: false, t: 0, raf: 0 }; map = new Folded($('mapC'), world, mapCard); map.names = L.places;
  const at = $('cFrom').value === 'at' ? store.at : PLACES.find((p) => p.id === $('cFrom').value); await Promise.all([city.ready.then(() => city.textures(() => one())), rider.load(base).then(one), props.load(set).then(one), lm.near(at.x, at.z, 450).then(one)]);
  input = new Input(cv, { wake: () => { if (state === 'ride') sound.start(); }, modal, key, look: null }); cv.addEventListener('wheel', (e) => { if (state === 'photo') { ph.zoom = Math.max(1, Math.min(3.4, ph.zoom * Math.exp(-e.deltaY * 0.001))); e.preventDefault(); } }, { passive: false });
  const go = (p) => { bike.place(p); life.a = []; life.full = false; props.last = null; }; go(at); $('cFrom').onchange = (e) => { const p = e.target.value === 'at' ? store.at : PLACES.find((v) => v.id === e.target.value); go(p); lm.near(p.x, p.z, 700).catch(() => {}); };
  state = 'cover'; day(); apply(); const t0 = performance.now(); let k = 0; while (k < 0.75 && performance.now() - t0 < 20000) { k = city.update(bike.x, bike.z, Math.sin(bike.h), -Math.cos(bike.h)); step(L.building, 0.75 + 0.25 * Math.min(1, k / 0.75)); await new Promise((r) => setTimeout(r, 16)); }
  step('', 1); $('cBar').hidden = true; $('cGo').hidden = false; $('cover').classList.add('seen'); last = performance.now(); A.raf = requestAnimationFrame(loop); document.body.dataset.ready = '1';
  $('go').onclick = () => { state = 'ride'; $('cover').classList.add('off'); A.off = setTimeout(() => { $('cover').hidden = true; }, 900); $('hud').hidden = false; sound.start(); stub(true); if (store.control === 'tilt') input.askTilt(); if (store.hints < 3) say(matchMedia('(pointer: coarse)').matches ? { one: L.hintTouch, two: L.hintTwo, tilt: L.hintTilt }[store.control] : L.hintKeys, 8000); offline(); };
}
function key(c) {
  if (state === 'photo') { if (c === 'Escape' || c === 'KeyP') { if (!$('card').open) photo(false); } else if (c === 'Enter' && !$('card').open) shoot(); return; } if (state !== 'ride') return; if (!$('mapV').hidden) { if (c === 'KeyM' || c === 'Escape') closeAll(); return; } if (modal()) return;
  if (c === 'Space') ring(); else if (c === 'KeyM') openMap(); else if (c === 'KeyP') photo(true); else if (c === 'KeyE') setAuto(!A.auto); else if (c === 'Escape') menuSheet();
}
$('cLang').onclick = () => { store.lang = store.lang === 'it' ? 'en' : 'it'; save(); words(); }; $('bMap').onclick = openMap; $('bMenu').onclick = menuSheet; $('stub').onclick = lightSheet; $('bPhoto').onclick = () => photo(true); $('bBell').onclick = ring; $('bAuto').onclick = () => setAuto(!A.auto); $('mClose').onclick = closeAll; $('pBack').onclick = () => photo(false); $('pShoot').onclick = shoot; $('pBike').onclick = () => { ph.bike = !ph.bike; $('pBike').setAttribute('aria-pressed', ph.bike); }; $('cardX').onclick = () => $('card').close();
$('sheet').addEventListener('click', (e) => { if (e.target === $('sheet')) $('sheet').close(); });
document.addEventListener('visibilitychange', () => pause(document.hidden)); addEventListener('pagehide', () => save()); let rs; addEventListener('resize', () => { clearTimeout(rs); rs = setTimeout(() => { if (eng) { eng.resize(innerWidth, innerHeight); lens(); if (!$('mapV').hidden) map.draw(); } }, 80); });
/* ---- offline */
const web = 'serviceWorker' in navigator && location.protocol.startsWith('http');
async function offline() { if (!web) return; try { const r = await navigator.serviceWorker.ready; const fresh = () => { if (r.waiting && navigator.serviceWorker.controller) say(L.update, 7000); }; fresh(); r.addEventListener('updatefound', () => r.installing?.addEventListener('statechange', fresh)); navigator.serviceWorker.addEventListener('message', (e) => { if (e.data === 'whole') document.body.dataset.offline = '1'; }); r.active.postMessage('whole'); } catch { /* online only */ } }
globalThis.sottovoce = { get s() { return { state, x: bike?.x, z: bike?.z, h: bike?.h, v: bike?.v, near: A?.near, att: listen?.att, line: listen?.line?.id, auto: A?.auto, ms: eng?.ms, scale: eng?.scale, cpu: A?.cpu, capped: eng?.capped, tier: eng?.tier, calls: eng?.r.info.render.calls, tris: eng?.r.info.render.triangles, errors: city?.errors, audio: sound?.ctx?.state }; }, put: (p) => put(p), mood: (m) => { Object.assign(store, m); day(); }, get eng() { return eng; }, get sound() { return sound; }, ride: (id) => guided(id), get bike() { return bike; }, get life() { return life; } };
boot().catch((e) => { console.error(e); broken(L.loadErr); });

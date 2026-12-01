/**
 * Everything drawn over the 3D view: status, minimap and full map, prompts,
 * toasts, speech bubbles, dialogues, menus and the phone.
 */
import { Vector3 } from '../vendor/three.js';
import { euro, clockText, dayText, rankOf } from './logic.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export class Hud {
  constructor(game) {
    this.game = game;
    this.el = {
      money: $('#money'), fame: $('#fame'), clock: $('#clock'), day: $('#day'), energy: $('#energy i'), coffee: $('#coffee'),
      heat: $('#heat'), street: $('#street'), objective: $('#objective'), prompt: $('#prompt'), toasts: $('#toasts'),
      ticker: $('#ticker'), dialog: $('#dialog'), menu: $('#menu'), map: $('#map'), phone: $('#phone'), timer: $('#timer'),
      speed: $('#speed'), bubbles: $('#bubbles'), fade: $('#fade'), place: $('#place'),
    };
    this.mini = $('#mini');
    this.mctx = this.mini.getContext('2d');
    this.bubbleList = [];
    this.open = null;
    this.mapView = { x: 0, z: 0, s: 1.2 };
    this.drawBase();
    this.bindMap();
  }

  /* ----------------------------------------------------------- base map image */
  drawBase() {
    const W = this.game.world, B = W.data.meta.bounds;
    const pad = 60;
    this.B = { x0: B.minX - pad, z0: B.minZ - pad, x1: B.maxX + pad, z1: B.maxZ + pad };
    const mpp = 2.6;                       // metres per pixel
    const w = Math.ceil((this.B.x1 - this.B.x0) / mpp), h = Math.ceil((this.B.z1 - this.B.z0) / mpp);
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#dfe6d2';
    x.fillRect(0, 0, w, h);
    const P = (px, pz) => [(px - this.B.x0) / mpp, (pz - this.B.z0) / mpp];
    x.fillStyle = '#c8c0ae';
    for (const b of W.bld) {
      x.beginPath();
      for (let k = 0; k < b.pts.length; k += 2) { const [a, d] = P(b.pts[k], b.pts[k + 1]); k ? x.lineTo(a, d) : x.moveTo(a, d); }
      x.fill();
    }
    x.lineCap = 'round';
    x.lineJoin = 'round';
    const draw = (filter, color, wf) => {
      x.strokeStyle = color;
      for (const r of W.roads) {
        if (!filter(r)) continue;
        x.lineWidth = Math.max(1, wf(r) / mpp);
        x.beginPath();
        r.slice(4).forEach((id, k) => { const [a, d] = P(...W.nodes[id]); k ? x.lineTo(a, d) : x.moveTo(a, d); });
        x.stroke();
      }
    };
    draw((r) => r[2] === 0, '#e9e2cf', (r) => r[1] + 1);
    draw((r) => r[2] >= 1, '#8d8f96', (r) => r[1] + 3);
    draw((r) => r[2] >= 1, '#fbfaf6', (r) => r[1] + 1);
    draw((r) => r[2] >= 1 && r[0] >= 4, '#ffd88a', (r) => r[1] + 1);
    this.base = c;
    this.mpp = mpp;
  }
  toMap(x, z) { return [(x - this.B.x0) / this.mpp, (z - this.B.z0) / this.mpp]; }

  /* ----------------------------------------------------------- every frame */
  update(dt) {
    const g = this.game, s = g.save;
    this.el.money.textContent = euro(s.money);
    this.el.fame.textContent = `${rankOf(s.fame)} · ${Math.floor(s.fame)}`;
    this.el.clock.textContent = clockText(s.clock);
    this.el.day.textContent = dayText(s.clock);
    this.el.energy.style.width = `${s.energy}%`;
    this.el.coffee.textContent = '☕'.repeat(s.coffee) || '—';
    const heat = g.traffic.heat;
    this.el.heat.hidden = !heat;
    this.el.heat.textContent = '🚨'.repeat(heat);
    const v = g.player.vehicle;
    this.el.speed.hidden = !v;
    if (v) {
      const kmh = Math.round(Math.abs(v.speed) * 3.6);
      this.el.speed.innerHTML = v.kind === 'plane' || v.kind === 'balloon'
        ? `${kmh} km/h · <b>${Math.round(v.pos.y)} m</b>${v.kind === 'plane' ? ` · gas ${Math.round(v.throttle * 100)}%` : ''}${v.stall ? ' · <em>STALLO</em>' : ''}`
        : `${kmh} <small>km/h</small>`;
    }
    this.streetTimer = (this.streetTimer || 0) - dt;
    if (g.interior) this.el.street.textContent = '';
    else if (this.streetTimer <= 0) {
      this.streetTimer = 1;
      const p = g.focus;
      this.el.street.textContent = g.world.streetAt(p.x, p.z);
    }
    // the minimap is redrawn 15 times a second: plenty, and cheaper on phones
    this.miniTimer = (this.miniTimer || 0) - dt;
    if (this.miniTimer <= 0) { this.miniTimer = 1 / 15; this.drawMini(); }
    this.updateBubbles(dt);
    if (this.open === 'map') this.drawMap();
  }

  drawMini() {
    const g = this.game, c = this.mctx, S = this.mini.width;
    if (g.interior) { c.fillStyle = '#2a241e'; c.fillRect(0, 0, S, S); c.fillStyle = '#f3e7d3'; c.font = '600 13px system-ui'; c.textAlign = 'center'; c.fillText('Al chiuso', S / 2, S / 2); return; }
    const p = g.focus;
    const zoom = g.player.vehicle?.airborne ? 0.35 : g.player.vehicle ? 0.9 : 1.5;  // px per map px
    const rot = g.rig.yaw;   // the way the camera looks is up
    c.save();
    c.fillStyle = '#dfe6d2';
    c.fillRect(0, 0, S, S);
    c.translate(S / 2, S / 2);
    c.rotate(rot);
    c.scale(zoom, zoom);
    const [mx, mz] = this.toMap(p.x, p.z);
    c.drawImage(this.base, -mx, -mz);
    // route
    const route = g.gps?.line;
    if (route?.length > 1) {
      c.strokeStyle = '#7b4dff';
      c.lineWidth = 4 / zoom;
      c.lineCap = 'round';
      c.beginPath();
      route.forEach(([x, z], k) => { const [a, b] = this.toMap(x, z); k ? c.lineTo(a - mx, b - mz) : c.moveTo(a - mx, b - mz); });
      c.stroke();
    }
    // markers
    for (const m of g.markers()) {
      const [a, b] = this.toMap(m.x, m.z);
      let dx = (a - mx), dz = (b - mz);
      const lim = (S / 2 - 8) / zoom;
      const L = Math.hypot(dx, dz);
      if (L > lim) { if (!m.edge) continue; dx *= lim / L; dz *= lim / L; }
      c.save();
      c.translate(dx, dz);
      c.rotate(-rot);
      c.scale(1 / zoom, 1 / zoom);
      dot(c, m);
      c.restore();
    }
    c.restore();
    // the player at the centre, pointing where he faces
    c.save();
    c.translate(S / 2, S / 2);
    const yaw = g.player.vehicle ? g.player.vehicle.yaw : g.player.yaw;
    c.rotate(rot - yaw + Math.PI);
    c.fillStyle = '#ff7a1a';
    c.strokeStyle = '#fff';
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(0, -8); c.lineTo(6, 6); c.lineTo(0, 3); c.lineTo(-6, 6); c.closePath();
    c.fill(); c.stroke();
    c.restore();
    // north
    c.save();
    c.translate(S / 2 + Math.sin(rot) * (S / 2 - 10), S / 2 - Math.cos(rot) * (S / 2 - 10));
    c.fillStyle = '#fff'; c.font = '700 11px system-ui'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('N', 0, 0);
    c.restore();
  }

  /* ----------------------------------------------------------- full map */
  bindMap() {
    const cv = $('#bigmap');
    this.bctx = cv.getContext('2d');
    let drag = null, pinch = null, moved = false;
    cv.addEventListener('pointerdown', (e) => { drag = { x: e.clientX, y: e.clientY }; moved = false; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', (e) => {
      if (!drag || pinch) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) moved = true;
      this.mapView.x -= (dx / this.mapView.s) * this.mpp;
      this.mapView.z -= (dy / this.mapView.s) * this.mpp;
      drag = { x: e.clientX, y: e.clientY };
    });
    cv.addEventListener('pointerup', (e) => {
      if (drag && !moved && !pinch) {
        const r = cv.getBoundingClientRect();
        const x = this.mapView.x + ((e.clientX - r.left - r.width / 2) / this.mapView.s) * this.mpp;
        const z = this.mapView.z + ((e.clientY - r.top - r.height / 2) / this.mapView.s) * this.mpp;
        this.game.setWaypoint(x, z);
      }
      drag = null;
    });
    cv.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomMap(e.deltaY < 0 ? 1.2 : 1 / 1.2); }, { passive: false });
    cv.addEventListener('touchstart', (e) => { if (e.touches.length === 2) pinch = dist2(e.touches); }, { passive: true });
    cv.addEventListener('touchmove', (e) => {
      if (e.touches.length === 2 && pinch) { const d = dist2(e.touches); this.zoomMap(d / pinch); pinch = d; }
    }, { passive: true });
    cv.addEventListener('touchend', () => { setTimeout(() => { pinch = null; }, 50); });
    $('#map [data-zoom="in"]').addEventListener('click', () => this.zoomMap(1.4));
    $('#map [data-zoom="out"]').addEventListener('click', () => this.zoomMap(1 / 1.4));
    $('#map [data-zoom="me"]').addEventListener('click', () => { const p = this.game.focus; this.mapView.x = p.x; this.mapView.z = p.z; });
  }
  zoomMap(k) { this.mapView.s = Math.max(0.35, Math.min(6, this.mapView.s * k)); }
  drawMap() {
    const cv = $('#bigmap'), c = this.bctx, g = this.game;
    const w = (cv.width = cv.clientWidth * Math.min(2, devicePixelRatio)), h = (cv.height = cv.clientHeight * Math.min(2, devicePixelRatio));
    const k = Math.min(2, devicePixelRatio);
    const V = this.mapView;
    c.fillStyle = '#cfd8bf';
    c.fillRect(0, 0, w, h);
    c.save();
    c.translate(w / 2, h / 2);
    c.scale(V.s * k, V.s * k);
    const [cx, cz] = this.toMap(V.x, V.z);
    c.imageSmoothingEnabled = V.s < 2;
    c.drawImage(this.base, -cx, -cz);
    const route = g.gps?.line;
    if (route?.length > 1) {
      c.strokeStyle = '#7b4dff'; c.lineWidth = 3 / V.s; c.beginPath();
      route.forEach(([x, z], i) => { const [a, b] = this.toMap(x, z); i ? c.lineTo(a - cx, b - cz) : c.moveTo(a - cx, b - cz); });
      c.stroke();
    }
    c.restore();
    const labels = [];
    const toScreen = (x, z) => { const [a, b] = this.toMap(x, z); return [w / 2 + (a - cx) * V.s * k, h / 2 + (b - cz) * V.s * k]; };
    for (const m of g.markers(true)) {
      const [sx, sy] = toScreen(m.x, m.z);
      if (sx < -20 || sy < -20 || sx > w + 20 || sy > h + 20) continue;
      c.save(); c.translate(sx, sy); c.scale(k, k); dot(c, m); c.restore();
      if (m.label && (m.big || V.s > 1.6)) labels.push([sx, sy, m.label]);
    }
    c.font = `600 ${12 * k}px system-ui`;
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    const taken = [];
    for (const [sx, sy, t] of labels) {
      const tw = c.measureText(t).width;
      const box = [sx + 10 * k, sy - 8 * k, tw + 8 * k, 16 * k];
      if (taken.some((b) => !(box[0] > b[0] + b[2] || box[0] + box[2] < b[0] || box[1] > b[1] + b[3] || box[1] + box[3] < b[1]))) continue;
      taken.push(box);
      c.fillStyle = 'rgba(20,24,30,.72)';
      c.fillRect(...box);
      c.fillStyle = '#fff';
      c.fillText(t, box[0] + 4 * k, sy);
    }
    const [px, py] = toScreen(g.focus.x, g.focus.z);
    c.fillStyle = '#ff7a1a'; c.strokeStyle = '#fff'; c.lineWidth = 2 * k;
    c.beginPath(); c.arc(px, py, 7 * k, 0, Math.PI * 2); c.fill(); c.stroke();
  }

  /* ----------------------------------------------------------- overlays */
  toggle(name) {
    if (this.open === name) return this.close();
    this.close();
    this.open = name;
    const el = name === 'map' ? this.el.map : this.el.phone;
    el.hidden = false;
    if (name === 'map') { const p = this.game.focus; this.mapView.x = p.x; this.mapView.z = p.z; }
    if (name === 'phone') this.game.phone.render();
    this.game.paused = true;
  }
  close() {
    if (!this.open) return;
    this.el.map.hidden = true;
    this.el.phone.hidden = true;
    this.open = null;
    this.game.paused = false;
  }

  prompt(text) {
    if (this.lastPrompt === text) return;
    this.lastPrompt = text;
    this.el.prompt.hidden = !text;
    this.el.prompt.innerHTML = text ? `<kbd>${matchMedia('(pointer: coarse)').matches ? 'AZIONE' : 'E'}</kbd> ${esc(text)}` : '';
  }
  objective(text, extra = '') {
    this.el.objective.hidden = !text;
    this.el.objective.innerHTML = text ? `<b>${esc(text)}</b>${extra ? `<span>${esc(extra)}</span>` : ''}` : '';
  }
  timer(sec) {
    this.el.timer.hidden = sec == null;
    if (sec != null) {
      this.el.timer.textContent = `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
      this.el.timer.classList.toggle('low', sec < 15);
    }
  }
  toast(text, kind = '') {
    const d = document.createElement('div');
    d.className = `toast ${kind}`;
    d.textContent = text;
    this.el.toasts.append(d);
    while (this.el.toasts.children.length > 4) this.el.toasts.firstChild.remove();
    setTimeout(() => d.classList.add('out'), 3600);
    setTimeout(() => d.remove(), 4200);
  }
  ticker(text) {
    this.el.ticker.textContent = `📻 ${text}`;
    this.el.ticker.classList.remove('run');
    void this.el.ticker.offsetWidth;
    this.el.ticker.classList.add('run');
  }
  setPlace(place, type) {
    this.el.place.hidden = !place;
    if (!place) return;
    const g = this.game;
    const note = place.week ? g.openText(place) : '';
    this.el.place.innerHTML = `<b>${esc(place.name)}</b>${note ? `<span>${esc(note)}</span>` : ''}`;
  }
  fade(on) { this.el.fade.classList.toggle('on', on); }

  /** A speech bubble over a point of the world for a few seconds. */
  bubble(pos, text, sec = 2.8) {
    const d = document.createElement('div');
    d.className = 'bubble';
    d.textContent = text;
    this.el.bubbles.append(d);
    this.bubbleList.push({ d, pos: pos.clone ? pos.clone() : new Vector3(pos.x, pos.y || 0, pos.z), t: sec, follow: pos.isVector3 ? pos : null });
  }
  updateBubbles(dt) {
    const cam = this.game.engine.camera;
    for (let i = this.bubbleList.length - 1; i >= 0; i--) {
      const b = this.bubbleList[i];
      b.t -= dt;
      if (b.follow) b.pos.copy(b.follow);
      const p = b.pos.clone().setY(b.pos.y + 2.3).project(cam);
      const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
      b.d.style.display = vis ? '' : 'none';
      b.d.style.transform = `translate(${(p.x * 0.5 + 0.5) * innerWidth}px, ${(-p.y * 0.5 + 0.5) * innerHeight}px) translate(-50%, -100%)`;
      if (b.t <= 0) { b.d.remove(); this.bubbleList.splice(i, 1); }
    }
  }

  /**
   * A dialogue line: speaker, text and optional choices. Resolves with the
   * index of the choice (0 when there are none) once the player answers.
   */
  say(who, text, choices = []) {
    const g = this.game;
    return new Promise((ok) => {
      const d = this.el.dialog;
      d.hidden = false;
      g.talking = true;
      d.innerHTML = `<div class="who">${esc(who)}</div><p>${esc(text)}</p><div class="choices">${(choices.length ? choices : ['Avanti']).map((c, i) => `<button data-i="${i}">${esc(c)}</button>`).join('')}</div>`;
      const done = (i) => { d.hidden = true; g.talking = false; removeEventListener('keydown', key); ok(i); };
      d.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => done(Number(b.dataset.i))));
      const key = (e) => {
        if (e.repeat) return;
        if (!choices.length && (e.code === 'KeyE' || e.code === 'Enter' || e.code === 'Space')) { e.preventDefault(); done(0); }
        const n = Number(e.key);
        if (choices.length && n >= 1 && n <= choices.length) done(n - 1);
      };
      setTimeout(() => addEventListener('keydown', key), 150);
      d.querySelector('button').focus({ preventScroll: true });
    });
  }
  /** A list to pick from (a bar's menu, the garage). Resolves with the item or null. */
  menu(title, subtitle, items) {
    const g = this.game;
    return new Promise((ok) => {
      const m = this.el.menu;
      m.hidden = false;
      g.talking = true;
      m.innerHTML = `<header><b>${esc(title)}</b>${subtitle ? `<span>${esc(subtitle)}</span>` : ''}</header><ul>${items.map((it, i) =>
        `<li><button data-i="${i}" ${it.disabled ? 'disabled' : ''}><span>${esc(it.label)}${it.note ? `<small>${esc(it.note)}</small>` : ''}</span>${it.price != null ? `<em>${euro(it.price)}</em>` : ''}</button></li>`).join('')}</ul><button class="close">Chiudi</button>`;
      const done = (v) => { m.hidden = true; g.talking = false; removeEventListener('keydown', key); ok(v); };
      m.querySelectorAll('li button').forEach((b) => b.addEventListener('click', () => done(items[Number(b.dataset.i)])));
      m.querySelector('.close').addEventListener('click', () => done(null));
      const key = (e) => { if (e.code === 'Escape') done(null); const n = Number(e.key); if (n >= 1 && n <= items.length && !items[n - 1].disabled) done(items[n - 1]); };
      setTimeout(() => addEventListener('keydown', key), 150);
    });
  }
}

function dist2(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }

/** A marker on the maps: colour, glyph, pulse for the current target. */
function dot(c, m) {
  const r = m.r || 6;
  c.fillStyle = m.color || '#fff';
  c.strokeStyle = m.stroke || 'rgba(0,0,0,.55)';
  c.lineWidth = 1.5;
  c.beginPath();
  if (m.shape === 'square') c.rect(-r, -r, r * 2, r * 2);
  else c.arc(0, 0, r, 0, Math.PI * 2);
  c.fill();
  c.stroke();
  if (m.glyph) {
    c.fillStyle = m.glyphColor || '#111';
    c.font = `700 ${r * 1.3}px system-ui`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(m.glyph, 0, 0.5);
  }
  if (m.pulse) {
    c.strokeStyle = m.color;
    c.lineWidth = 2;
    c.beginPath();
    c.arc(0, 0, r + 3 + (performance.now() / 120) % 6, 0, Math.PI * 2);
    c.stroke();
  }
}

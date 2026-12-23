/* Miraggio Hotel — disegno della stanza su canvas. Legge lo stato (Game + attori di main.js), non lo cambia.
   Coordinate: px "asset" (immagini 2x). L'origine della griglia nella stanza è (ox, oy) di rooms.json. */
import { ROOMS, PROPS } from '../content/rooms.js';
import { Camera, zoomFor, edgePoint } from './camera.js';
import { TW, TH, toScreen, toGrid, rectOfProp, rectOfPoint, depthSort } from './iso.js';

const NIGHT = { mattina: 0, pomeriggio: 0.12, sera: 0.55, notte: 1 };
const ORDER = ['mattina', 'pomeriggio', 'sera', 'notte'];

export class View {
  constructor(canvas, chars) {
    this.cv = canvas;
    this.g = canvas.getContext('2d');
    this.chars = chars;
    this.rooms = {};          // id -> { day, night, meta }
    this.roomMeta = null;
    this.props = null;        // { img, meta }
    this.layer = document.createElement('canvas');
    this.lg = this.layer.getContext('2d');
    this.cam = new Camera();
    this.dpr = 1;
    this.quality = 1;         // 1 pieno, 0.75 ridotto (qualità automatica)
    this.reduced = false;
    this.insets = { top: 70, bottom: 96 };
    this.hits = [];
    this.t = 0;
  }
  async init() {
    const [rm, pm] = await Promise.all([fetch('assets/v2/rooms/rooms.json').then((r) => r.json()), fetch('assets/v2/props/props.json').then((r) => r.json())]);
    this.roomMeta = rm;
    this.props = { img: await loadImg('assets/v2/props/props.webp'), meta: pm };
  }
  async loadRoom(id) {
    if (this.rooms[id]) return this.rooms[id];
    const [day, night] = await Promise.all([loadImg('assets/v2/rooms/' + id + '_day.webp'), loadImg('assets/v2/rooms/' + id + '_night.webp')]);
    this.rooms[id] = { day, night, meta: { ...this.roomMeta[id], outdoor: !!ROOMS[id].outdoor } };
    // memoria: al massimo 3 stanze e circa 16 Mpx decodificati (i luoghi all'aperto sono grandi)
    const px = (k) => this.roomMeta[k].w * this.roomMeta[k].h * 2;
    const keys = Object.keys(this.rooms);
    while (keys.length > 1 && (keys.length > 3 || keys.reduce((a, k) => a + px(k), 0) > 16e6)) {
      const old = keys.find((k) => k !== id && this.rooms[k] !== this.cur) || keys.find((k) => k !== id);
      keys.splice(keys.indexOf(old), 1);
      delete this.rooms[old];
    }
    return this.rooms[id];
  }
  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, this.quality < 1 ? 1.5 : 2.5);
    this.dpr = dpr;
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    this.cv.width = Math.round(w * dpr);
    this.cv.height = Math.round(h * dpr);
    this.layer.width = this.cv.width;
    this.layer.height = this.cv.height;
    this.vw = w; this.vh = h;
    // lo spazio libero comincia sotto la barra vera (cambia con la safe area del telefono)
    const hud = document.querySelector('#objective');
    const hb = hud ? hud.getBoundingClientRect().bottom : 0;
    this.insets.top = w < 600 && hb > 70 ? Math.min(hb + 4, h * 0.25) : 76;
    this.fitZoom();
  }

  /* da px CSS dello schermo a px asset della stanza */
  screenToRoom(x, y) {
    const s = this.cam.z / 2;
    return [(x - this.cam.x) / s, (y - this.cam.y) / s];
  }
  setRoom(id) {
    this.cur = this.rooms[id];
    this.cam.reset();
    this.fitZoom();
  }
  fitZoom() {
    if (!this.cur || !this.vw) return;
    this.cam.z = zoomFor(this.cur.meta, this.vw, this.vh);
  }
  roomToGrid(rx, ry) {
    const m = this.cur.meta;
    return toGrid(rx - m.ox, ry - m.oy);
  }
  /* segue il protagonista (px asset); opts: { snap, moving, dragging } */
  follow(rx, ry, dt, opts = {}) {
    if (!this.cur) return;
    this.cam.update(this.cur.meta, this, [rx, ry], dt, { ...opts, reduced: this.reduced });
  }

  /* fattore notte 0..1, con passaggio morbido verso la fase successiva negli ultimi 40 secondi */
  nightness(phase, t, len) {
    const a = NIGHT[phase];
    const b = NIGHT[ORDER[(ORDER.indexOf(phase) + 1) % 4]];
    const k = Math.max(0, (t - (len - 40)) / 40);
    return a + (b - a) * k;
  }

  /* scene: { room, phase, t, len, props:[{id,c,r,dir,i}], actors:[...], glints, changes, flicker, water, dance, highlight } */
  draw(scene, dt) {
    this.t += dt;
    const g = this.g;
    const room = this.rooms[scene.room];
    if (!room) return;
    this.cur = room;
    const m = room.meta;
    const R = ROOMS[scene.room];
    const n = this.nightness(scene.phase, scene.t, scene.len);
    const s = this.cam.z / 2 * this.dpr;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, this.cv.width, this.cv.height);
    // il "miraggio" sfarfalla finché le chiavi non lo fissano
    let fx = 0, falpha = 1;
    if (scene.flicker > 0 && !this.reduced) {
      const ph = (this.t * 0.7) % 7;
      if (ph < 0.18 * scene.flicker) { fx = Math.sin(this.t * 90) * 3 * scene.flicker; falpha = 1 - 0.25 * scene.flicker; }
    }
    g.setTransform(s, 0, 0, s, this.cam.x * this.dpr + fx * this.dpr, this.cam.y * this.dpr);
    g.globalAlpha = falpha;
    g.drawImage(room.day, 0, 0);
    if (n > 0.01) { g.globalAlpha = falpha * Math.min(1, n); g.drawImage(room.night, 0, 0); }
    g.globalAlpha = 1;

    // acqua e pista: animazioni a terra
    if (R.water && !R.water.sea) this.drawWater(g, m, R.water, n, scene);
    if (R.dance) this.drawDance(g, m, R.dance, n, scene);

    this.drawDoors(g, m, R, scene, true);
    if (R.pond) this.drawPond(g, m, R.pond);
    if (R.land === 'mare' || R.land === 'isola') this.drawSea(g, m, R, n);

    // solo ciò che si vede (px asset, con margine per lo sprite)
    const vx0 = -this.cam.x / (this.cam.z / 2) - 40, vy0 = -this.cam.y / (this.cam.z / 2) - 40;
    const vx1 = vx0 + this.vw / (this.cam.z / 2) + 80, vy1 = vy0 + this.vh / (this.cam.z / 2) + 80;
    const seen = (x, y, w, h) => x < vx1 && x + w > vx0 && y < vy1 && y + h > vy0;
    // oggetti e persone, ordinati per profondità, su un livello che di notte si scurisce
    const items = [];
    for (const p of scene.props) {
      const def = PROPS[p.id];
      if (!def) continue;
      const f = this.propFrame(p.id, p.dir || 0);
      if (f) { const [x, y] = toScreen(p.c, p.r); if (!seen(m.ox + x - f[4], m.oy + y - f[5], f[2], f[3])) continue; }
      items.push({ kind: 'prop', p, def, rect: rectOfProp(p, def.foot), layer: def.flat ? 0 : 1 });
    }
    for (const a of scene.actors) items.push({ kind: 'actor', a, rect: a.sitOn ? a.sitRect : rectOfPoint(a.c, a.r), tie: 1 });
    const sorted = depthSort(items);
    const lg = this.lg;
    lg.setTransform(1, 0, 0, 1, 0, 0);
    lg.clearRect(0, 0, this.layer.width, this.layer.height);
    lg.setTransform(s, 0, 0, s, this.cam.x * this.dpr + fx * this.dpr, this.cam.y * this.dpr);
    this.hits = [];
    for (const it of sorted) {
      if (it.kind === 'prop') this.drawProp(lg, m, it.p, it.def, scene);
      else this.drawActor(lg, m, it.a, scene);
    }
    for (const gl of scene.glints) this.drawGlint(lg, m, gl);
    if (n > 0.02) {
      lg.setTransform(1, 0, 0, 1, 0, 0);
      // solo dove ci sono sprite: un velo blu notte
      lg.globalCompositeOperation = 'source-atop';
      lg.fillStyle = R.outdoor ? 'rgba(12,24,52,' + (0.62 * n).toFixed(3) + ')' : 'rgba(22,26,74,' + (0.5 * n).toFixed(3) + ')';
      lg.fillRect(0, 0, this.layer.width, this.layer.height);
      lg.globalCompositeOperation = 'source-over';
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.drawImage(this.layer, 0, 0);
    g.setTransform(s, 0, 0, s, this.cam.x * this.dpr + fx * this.dpr, this.cam.y * this.dpr);
    // luci additive: lampade, schermi, lucciole
    if (n > 0.05) this.drawLights(g, m, scene, n);
    this.drawFx(g, m, scene, n);
    if (scene.highlight) this.drawTileMark(g, m, scene.highlight);
    // tramonto: fuori, la sera è dorata
    const dusk = R.outdoor ? this.dusk(scene.phase, scene.t, scene.len) : 0;
    if (dusk > 0.01) {
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.fillStyle = 'rgba(255,128,64,' + (0.13 * dusk).toFixed(3) + ')';
      g.fillRect(0, 0, this.cv.width, this.cv.height);
    }
    g.setTransform(s, 0, 0, s, this.cam.x * this.dpr, this.cam.y * this.dpr);
    this.drawDoors(g, m, R, scene, false);
    this.drawPointers(g, m, scene);
  }
  dusk(phase, t, len) {
    const k = Math.max(0, (t - (len - 40)) / 40);
    return phase === 'pomeriggio' ? k : phase === 'sera' ? 1 - k : 0;
  }

  /* nomi delle uscite: quelle a terra hanno sempre una freccia, le porte il nome quando sei vicino */
  drawDoors(g, m, R, scene, ground) {
    const me = scene.actors[0];
    for (const d of R.doors) {
      const [c, r] = d.spawn;
      const dist = Math.hypot(me.c - c - 0.5, me.r - r - 0.5);
      let a = Math.max(0, Math.min(1, (6 - dist) / 1.5));
      let x, y;
      if (d.wall === 'G') {
        const [W, H] = R.size;
        const [dc, dr] = c === 0 ? [-1, 0] : c === W - 1 ? [1, 0] : r === H - 1 ? [0, 1] : [0, -1];
        const [ax, ay] = toScreen(c + 0.5, r + 0.5);
        if (ground) {
          const [ux, uy] = toScreen(dc, dr);
          const push = this.reduced ? 0.1 : 0.1 + 0.12 * Math.sin(this.t * 3);
          const px = m.ox + ax + ux * push, py = m.oy + ay + uy * push;
          g.fillStyle = 'rgba(255,255,255,0.92)';
          g.strokeStyle = 'rgba(43,30,94,0.55)';
          g.lineWidth = 3;
          const P = (f, s) => { const [sx, sy] = toScreen(dc * f - dr * s, dr * f + dc * s); return [px + sx, py + sy]; };
          g.beginPath();
          [[0.42, 0], [0, 0.36], [0, 0.14], [-0.36, 0.14], [-0.36, -0.14], [0, -0.14], [0, -0.36]].forEach(([f, q], i) => { const [sx, sy] = P(f, q); (i ? g.lineTo : g.moveTo).call(g, sx, sy); });
          g.closePath();
          g.fill(); g.stroke();
        }
        a = Math.max(a, 0.85);
        x = m.ox + ax; y = m.oy + ay - 56;
      } else {
        const [ax, ay] = d.wall === 'R' ? toScreen(d.at + 0.5, 0) : toScreen(0, d.at + 0.5);
        x = m.ox + ax; y = m.oy + ay - 176;
      }
      if (ground || a <= 0.02) continue;
      const text = (d.lock && !scene.open(d.to) ? '🔒 ' : '') + ROOMS[d.to].name;
      g.save();
      g.globalAlpha = a;
      g.font = '700 24px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      const w = g.measureText(text).width + 28;
      // la porta è appena fuori vista: il nome resta intero sul bordo
      const q = this.cam.z / 2, x0 = (8 - this.cam.x) / q + w / 2, x1 = (this.vw - 8 - this.cam.x) / q - w / 2;
      if (x < x0 - w || x > x1 + w) { g.restore(); continue; }
      x = Math.max(x0, Math.min(x1, x));
      g.fillStyle = 'rgba(43,30,94,0.82)';
      roundRect(g, x - w / 2, y - 26, w, 36, 18);
      g.fill();
      g.fillStyle = '#fff';
      g.fillText(text, x, y);
      g.restore();
    }
  }

  /* ospiti con qualcosa da dire fuori dallo schermo: un segnale toccabile sul bordo, nella loro direzione */
  drawPointers(g, m, scene) {
    this.pointers = [];
    const s = this.cam.z / 2;
    const box = { x0: 34, x1: this.vw - 34, y0: Math.max(this.insets.top, 112) + 34, y1: this.vh - this.insets.bottom - 34 };
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    for (const a of scene.actors) {
      if (!a.marker) continue;
      const [sx, sy] = toScreen(a.c, a.r);
      const e = edgePoint(this.cam.x + (m.ox + sx) * s, this.cam.y + (m.oy + sy - 70) * s, box, 14);
      if (!e) continue;
      for (const q of this.pointers) if (Math.hypot(q.x - e.x, q.y - e.y) < 50) e.y = q.y + (q.y > this.vh / 2 ? -52 : 52);
      g.save();
      g.translate(e.x, e.y);
      g.fillStyle = a.marker === 'ready' ? '#3ddc97' : '#ffd166';
      g.strokeStyle = '#2b1e5e';
      g.lineWidth = 2.5;
      g.save();
      g.rotate(e.a);
      g.beginPath();
      g.moveTo(30, 0); g.lineTo(16, -11); g.lineTo(16, 11); g.closePath();
      g.fill(); g.stroke();
      g.restore();
      g.beginPath(); g.arc(0, 0, 20, 0, Math.PI * 2); g.fill(); g.stroke();
      g.fillStyle = '#2b1e5e';
      g.textAlign = 'center';
      g.font = '800 11px system-ui, -apple-system, sans-serif';
      g.fillText(a.name || '', 0, 13, 34);
      g.font = '900 17px system-ui, -apple-system, sans-serif';
      g.fillText(a.marker === 'ready' ? '✓' : '!', 0, 2);
      g.restore();
      this.pointers.push({ kind: 'actor', ref: a, x: e.x, y: e.y });
    }
  }

  /* onde: brevi tratti chiari che scivolano, più la risacca sulla riva */
  drawSea(g, m, R, n) {
    const [W, H] = R.size;
    const t = this.reduced ? 0 : this.t;
    g.save();
    g.lineCap = 'round';
    g.lineWidth = 3;
    const isle = R.land === 'isola';
    const span = isle ? [-14, W + 14, -14, H + 14] : [-12, W + 12, R.water.r0 + 1.6, R.water.r0 + 18];
    for (let k = 0; k < (isle ? 70 : 60); k++) {
      const u = (k * 0.61803) % 1, v = (k * 0.75488) % 1;
      const ph = (t * 0.09 + k * 0.37) % 1;
      const c = span[0] + u * (span[1] - span[0]) + ph * 1.4, r = span[2] + v * (span[3] - span[2]);
      if (isle && c > -2.6 && c < W + 2.8 && r > -2.6 && r < H + 2.8) continue;
      if (R.deck && c > R.deck.c0 - 1 && c < R.deck.c1 + 2 && r < R.deck.r1 + 2) continue;
      const [x, y] = toScreen(c, r);
      g.strokeStyle = 'rgba(235,250,255,' + (Math.sin((this.reduced ? 0.5 : ph) * Math.PI) * (0.5 - 0.25 * n)).toFixed(3) + ')';
      g.beginPath();
      g.moveTo(m.ox + x - 20, m.oy + y);
      g.quadraticCurveTo(m.ox + x - 8, m.oy + y - 9, m.ox + x + 3, m.oy + y);
      g.quadraticCurveTo(m.ox + x + 12, m.oy + y - 7, m.ox + x + 22, m.oy + y);
      g.stroke();
    }
    if (!isle) {
      const wob = (q) => Math.sin(q * 1.7 + 1) * 0.5 + Math.sin(q * 0.73 + 2.1) * 0.35 + Math.sin(q * 3.9 + 1) * 0.15;
      for (let k = 0; k < 2; k++) {
        const ph = (t * 0.16 + k / 2) % 1;
        g.strokeStyle = 'rgba(255,255,255,' + (0.65 * Math.sin(ph * Math.PI) * (1 - 0.45 * n)).toFixed(3) + ')';
        g.lineWidth = 5;
        g.beginPath();
        for (let i = -20; i <= (W + 20) * 2; i++) {
          const [x, y] = toScreen(i / 2, 13 - ph * 1.75 + 0.28 * wob(i / 2));
          (i > -20 ? g.lineTo : g.moveTo).call(g, m.ox + x, m.oy + y);
        }
        g.stroke();
      }
    }
    g.restore();
  }
  drawPond(g, m, w) {
    g.save();
    g.lineWidth = 2;
    const [x, y] = toScreen((w.c0 + w.c1 + 1) / 2, (w.r0 + w.r1 + 1) / 2);
    for (let k = 0; k < 3; k++) {
      const ph = this.reduced ? 0.4 : (this.t * 0.25 + k / 3) % 1;
      g.strokeStyle = 'rgba(255,255,255,' + (0.4 * (1 - ph)).toFixed(3) + ')';
      g.beginPath();
      g.ellipse(m.ox + x + (k - 1) * 60, m.oy + y + (k - 1) * 14, 6 + ph * 34, 3 + ph * 15, 0, 0, Math.PI * 2);
      g.stroke();
    }
    g.restore();
  }

  drawWater(g, m, w, n, scene) {
    const t = this.t;
    g.save();
    g.beginPath();
    const corners = [[w.c0, w.r0], [w.c1 + 1, w.r0], [w.c1 + 1, w.r1 + 1], [w.c0, w.r1 + 1]];
    corners.forEach(([c, r], i) => { const [x, y] = toScreen(c, r); (i ? g.lineTo : g.moveTo).call(g, m.ox + x, m.oy + y); });
    g.closePath();
    g.clip();
    g.globalCompositeOperation = 'lighter';
    g.strokeStyle = 'rgba(255,255,255,' + (0.12 + (scene.changes.piscina_luci ? n * 0.18 : 0)) + ')';
    g.lineWidth = 2;
    for (let k = 0; k < 14; k++) {
      const c = w.c0 + ((k * 0.37 + t * 0.12) % (w.c1 - w.c0 + 1));
      const r = w.r0 + ((k * 0.61) % (w.r1 - w.r0 + 1));
      const [x, y] = toScreen(c, r);
      g.beginPath();
      g.ellipse(m.ox + x, m.oy + y, 18 + 6 * Math.sin(t * 2 + k), 5, 0, 0, Math.PI * 2);
      g.stroke();
    }
    if (scene.changes.piscina_luci && n > 0.3) {
      for (let k = 0; k < 4; k++) {
        const [x, y] = toScreen(w.c0 + (k + 0.5) * (w.c1 - w.c0 + 1) / 4, w.r0 + (k % 2 ? 0.7 : 0.3) * (w.r1 - w.r0 + 1));
        const gr = g.createRadialGradient(m.ox + x, m.oy + y, 0, m.ox + x, m.oy + y, 95);
        gr.addColorStop(0, 'rgba(120,230,255,' + 0.35 * n + ')');
        gr.addColorStop(1, 'rgba(120,230,255,0)');
        g.fillStyle = gr;
        g.fillRect(m.ox + x - 95, m.oy + y - 95, 190, 190);
      }
    }
    g.restore();
  }
  drawDance(g, m, d, n) {
    if (this.reduced) return;
    const beat = Math.floor(this.t * 2);
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (let c = d.c0; c <= d.c1; c++) for (let r = d.r0; r <= d.r1; r++) {
      if ((c * 7 + r * 3 + beat) % 5) continue;
      const [x, y] = toScreen(c + 0.5, r + 0.5);
      g.fillStyle = 'rgba(255,255,255,' + (0.08 + 0.18 * n) + ')';
      diamond(g, m.ox + x, m.oy + y, TW * 0.46, TH * 0.46);
      g.fill();
    }
    g.restore();
  }
  propFrame(id, dir) {
    const f = this.props.meta.frames[id + '_' + dir] || this.props.meta.frames[id + '_0'];
    return f;
  }
  drawProp(g, m, p, def, scene) {
    const f = this.propFrame(def.litBy && scene.changes[def.litBy] ? p.id + '_on' : p.id, p.dir || 0);
    if (!f) return;
    const [x, y, w, h, ax, ay] = f;
    const [sx, sy] = toScreen(p.c, p.r);
    let px = m.ox + sx - ax, py = m.oy + sy - ay;
    if (def.actor) return; // Tino è un attore
    // ombra morbida sotto l'impronta
    if (!def.flat && !def.wall) {
      const [fc, fr] = p.dir === 1 ? [def.foot[1], def.foot[0]] : def.foot;
      const [cx, cy] = toScreen(p.c + fc / 2, p.r + fr / 2);
      g.fillStyle = 'rgba(40,20,60,0.16)';
      g.beginPath();
      g.ellipse(m.ox + cx, m.oy + cy, (fc + fr) * 22, (fc + fr) * 10, 0, 0, Math.PI * 2);
      g.fill();
    }
    if (def.sway && !this.reduced) {
      const k = Math.sin(this.t * 1.3 + p.c * 1.7 + p.r) * 0.025;
      g.save();
      g.translate(px + ax, py + ay);
      g.transform(1, 0, k, 1, 0, 0);
      g.drawImage(this.props.img, x, y, w, h, -ax, -ay, w, h);
      g.restore();
    } else if (def.pulse && !this.reduced) {
      const k = 1 + Math.max(0, Math.sin(this.t * Math.PI * 2 * 2)) * 0.025;
      g.save();
      g.translate(px + ax, py + ay);
      g.scale(k, k);
      g.drawImage(this.props.img, x, y, w, h, -ax, -ay, w, h);
      g.restore();
    } else g.drawImage(this.props.img, x, y, w, h, px, py, w, h);
    if (def.fire && scene.changes[def.fire]) this.drawFlame(g, m.ox + sx, m.oy + sy + TH / 2 - 12, scene);
    if (p.dim) { g.fillStyle = 'rgba(30,20,60,0.25)'; g.fillRect(px, py, w, h); }
    this.hits.push({ kind: 'prop', ref: p, x: px, y: py, w, h });
  }
  drawFlame(g, x, y, scene) {
    if (this.nightness(scene.phase, scene.t, scene.len) < 0.4) return;
    const t = this.reduced ? 0 : this.t;
    for (const [col, k, q] of [['#ff7a2e', 1, 0], ['#ffb23e', 0.7, 1.3], ['#fff0a8', 0.4, 2.1]]) {
      const hh = 78 * k * (1 + 0.12 * Math.sin(t * 9 + q)), w = 26 * k, dx = Math.sin(t * 7 + q) * 6;
      g.fillStyle = col;
      g.beginPath();
      g.moveTo(x + dx, y - hh);
      g.bezierCurveTo(x + w * 0.5, y - hh * 0.6, x + w * 1.3, y - hh * 0.2, x, y);
      g.bezierCurveTo(x - w * 1.3, y - hh * 0.2, x - w * 0.6, y - hh * 0.55, x + dx, y - hh);
      g.fill();
    }
  }
  drawActor(g, m, a, scene) {
    const [sx, sy] = toScreen(a.c, a.r);
    const fx = m.ox + sx, fy = m.oy + sy - (a.lift || 0);
    // ombra
    if (!a.swim) {
      g.fillStyle = 'rgba(40,20,60,0.22)';
      g.beginPath();
      g.ellipse(fx, m.oy + sy, 22, 9, 0, 0, Math.PI * 2);
      g.fill();
    }
    let box;
    if (a.gull) {
      const f = this.propFrame('gabbiano', a.mirror ? 1 : 0);
      if (!f) return;
      const hop = this.reduced ? 0 : Math.abs(Math.sin(this.t * (a.moving ? 10 : 2))) * (a.moving ? 8 : 2);
      g.drawImage(this.props.img, f[0], f[1], f[2], f[3], fx - f[4] + 0, fy - f[5] - hop + 30, f[2], f[3]);
      box = { x: fx - 40, y: fy - 90, w: 80, h: 100 };
    } else {
      const an = this.chars.anim(a.anim);
      const fi = an.loop ? Math.floor((this.t + (a.phase || 0)) * an.fps) : Math.min(an.frames - 1, Math.floor((a.animT || 0) * an.fps));
      const cell = this.chars.cell(a.look, a.view || 'f', a.anim, fi);
      if (cell) {
        g.save();
        if (a.swim) {
          g.beginPath();
          g.rect(fx - 200, fy - 400, 400, 400 - 26);
          g.clip();
        }
        if (a.mirror) {
          g.translate(fx, fy);
          g.scale(-1, 1);
          g.drawImage(cell.canvas, cell.dx, cell.dy);
        } else g.drawImage(cell.canvas, fx + cell.dx, fy + cell.dy);
        g.restore();
        if (a.swim) {
          g.strokeStyle = 'rgba(255,255,255,0.55)';
          g.lineWidth = 2.5;
          g.beginPath();
          g.ellipse(fx, fy - 26, 30 + Math.sin(this.t * 3) * 3, 9, 0, 0, Math.PI * 2);
          g.stroke();
        }
        box = { x: fx + (a.mirror ? -cell.dx - cell.w : cell.dx), y: fy + cell.dy, w: cell.w, h: cell.h };
      } else {
        // strati in arrivo: una sagoma morbida
        g.fillStyle = 'rgba(255,255,255,0.35)';
        g.beginPath();
        g.ellipse(fx, fy - 60, 22, 56, 0, 0, Math.PI * 2);
        g.fill();
        box = { x: fx - 30, y: fy - 120, w: 60, h: 120 };
      }
    }
    // emote / fumetto sopra la testa
    if (a.bubble) {
      const by = box.y - 18;
      g.font = '600 30px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.fillStyle = '#fff';
      g.strokeStyle = 'rgba(40,20,80,0.5)';
      g.lineWidth = 2;
      const w = Math.max(56, g.measureText(a.bubble).width + 26);
      roundRect(g, fx - w / 2, by - 40, w, 44, 18);
      g.fill(); g.stroke();
      g.fillStyle = '#2b1e5e';
      g.fillText(a.bubble, fx, by - 9);
    }
    if (a.marker) {
      const bob = this.reduced ? 0 : Math.sin(this.t * 4) * 5;
      g.fillStyle = a.marker === 'ready' ? '#3ddc97' : '#ffd166';
      g.strokeStyle = '#2b1e5e';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(fx, box.y - 30 + bob, 15, 0, Math.PI * 2);
      g.fill(); g.stroke();
      g.fillStyle = '#2b1e5e';
      g.font = '900 22px system-ui, -apple-system, sans-serif';
      g.textAlign = 'center';
      g.fillText(a.marker === 'ready' ? '✓' : '!', fx, box.y - 22 + bob);
    }
    this.hits.push({ kind: 'actor', ref: a, x: box.x, y: box.y, w: box.w, h: box.h });
  }
  drawGlint(g, m, gl) {
    const [sx, sy] = toScreen(gl.c + 0.5, gl.r + 0.5);
    const x = m.ox + sx, y = m.oy + sy - 24 - (this.reduced ? 0 : Math.sin(this.t * 3) * 5);
    const k = 0.75 + 0.25 * Math.sin(this.t * 6);
    g.save();
    g.globalCompositeOperation = 'lighter';
    const gr = g.createRadialGradient(x, y, 0, x, y, 36);
    gr.addColorStop(0, 'rgba(255,240,170,0.9)');
    gr.addColorStop(1, 'rgba(255,240,170,0)');
    g.fillStyle = gr;
    g.fillRect(x - 36, y - 36, 72, 72);
    g.fillStyle = '#fff';
    star(g, x, y, 16 * k, 4 * k);
    g.restore();
    this.hits.push({ kind: 'glint', ref: gl, x: x - 40, y: y - 40, w: 80, h: 80 });
  }
  drawLights(g, m, scene, n) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    for (const p of scene.props) {
      const def = PROPS[p.id];
      if (!def || !(def.light || def.screen)) continue;
      if (def.screen && p.id === 'cabinato' && !scene.changes.cabinato_acceso && scene.room === 'sala_giochi') continue;
      const [sx, sy] = toScreen(p.c + 0.5, p.r + 0.5);
      const x = m.ox + sx, y = m.oy + sy - (def.screen ? 110 : def.lh || 120);
      const col = def.screen ? '120,200,255' : '255,200,120';
      const rad = def.screen ? 80 : 150;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(' + col + ',' + 0.42 * n + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    const glow = (x, y, rad, col, a) => {
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(' + col + ',' + a.toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    };
    for (const p of scene.props) {
      const def = PROPS[p.id];
      if (!def) continue;
      const [fc, fr] = p.dir === 1 ? [def.foot[1], def.foot[0]] : def.foot;
      const [sx, sy] = toScreen(p.c + fc / 2, p.r + fr / 2);
      const x = m.ox + sx, y = m.oy + sy;
      if (def.litBy && scene.changes[def.litBy]) glow(x, y - 120, 230, '255,120,190', 0.5 * n);
      if (def.fire && scene.changes[def.fire] && n > 0.3) glow(x, y - 20, 330 + (this.reduced ? 0 : Math.sin(this.t * 8) * 10), '255,150,60', 0.55 * n);
      if (def.beam && scene.changes[def.beam]) {
        // il fascio gira sul piano del mare: due lati opposti, schiacciati dalla prospettiva
        const ly = y - 388, th = this.reduced ? 0.6 : this.t * 0.45;
        for (const side of [0, Math.PI]) {
          const dx = Math.cos(th + side), dy = Math.sin(th + side) * 0.5;
          const L = 1500, wd = 150;
          const gr = g.createLinearGradient(x, ly, x + dx * L, ly + dy * L);
          gr.addColorStop(0, 'rgba(255,240,180,' + (0.55 * n).toFixed(3) + ')');
          gr.addColorStop(1, 'rgba(255,240,180,0)');
          g.fillStyle = gr;
          const ex = -Math.sin(th + side) * wd, ey = Math.cos(th + side) * wd * 0.5 + wd * 0.2;
          g.beginPath();
          g.moveTo(x, ly - 8); g.lineTo(x + dx * L + ex, ly + dy * L + ey); g.lineTo(x + dx * L - ex, ly + dy * L - ey); g.lineTo(x, ly + 8);
          g.closePath();
          g.fill();
        }
        glow(x, ly, 120, '255,235,170', 0.9 * n);
      }
    }
    if (scene.changes.lucciole && scene.room === 'giardino' && !this.reduced) {
      for (let k = 0; k < 34; k++) {
        const [gx, gy] = toScreen(((k * 0.618) % 1) * 18, ((k * 0.7549) % 1) * 16);
        const x = m.ox + gx + Math.sin(this.t * 0.4 + k * 2.1) * 60;
        const y = m.oy + gy - 50 + Math.sin(this.t * 0.9 + k) * 24;
        const a = (0.5 + 0.5 * Math.sin(this.t * 3 + k)) * n;
        const gr = g.createRadialGradient(x, y, 0, x, y, 14);
        gr.addColorStop(0, 'rgba(230,255,140,' + a + ')');
        gr.addColorStop(1, 'rgba(230,255,140,0)');
        g.fillStyle = gr;
        g.fillRect(x - 14, y - 14, 28, 28);
      }
    }
    g.restore();
  }
  drawFx(g, m, scene, n) {
    if (this.reduced) return;
    for (const p of scene.props) {
      const def = PROPS[p.id];
      if (def && def.steam) {
        const [sx, sy] = toScreen(p.c + 0.7, p.r + 0.4);
        for (let k = 0; k < 4; k++) {
          const ph = (this.t * 0.5 + k / 4) % 1;
          g.fillStyle = 'rgba(255,255,255,' + 0.35 * (1 - ph) + ')';
          g.beginPath();
          g.arc(m.ox + sx + Math.sin(ph * 6 + k) * 8, m.oy + sy - 100 - ph * 90, 8 + ph * 14, 0, Math.PI * 2);
          g.fill();
        }
      }
    }
    for (const p of scene.props) {
      if (!PROPS[p.id] || !PROPS[p.id].splash) continue;
      const [sx, sy] = toScreen(p.c + 1.5, p.r + 1.5);
      g.fillStyle = 'rgba(235,252,255,0.8)';
      for (let k = 0; k < 14; k++) {
        const ph = (this.t * 0.9 + k * 0.137) % 1, a = k * 2.4;
        g.beginPath();
        g.arc(m.ox + sx + Math.cos(a) * 58 * ph, m.oy + sy + Math.sin(a) * 26 * ph - 165 - 60 * ph + 175 * ph * ph, 3.2 * (1 - ph * 0.4), 0, Math.PI * 2);
        g.fill();
      }
    }
    if (scene.changes.bar_musica && scene.room === 'bar') {
      g.fillStyle = 'rgba(255,255,255,0.8)';
      g.font = '700 30px system-ui, sans-serif';
      for (let k = 0; k < 3; k++) {
        const ph = (this.t * 0.35 + k / 3) % 1;
        const p = scene.props.find((x) => x.id === 'giradischi');
        if (!p) break;
        const [sx, sy] = toScreen(p.c + 0.5, p.r + 0.5);
        g.globalAlpha = 1 - ph;
        g.fillText(k % 2 ? '♪' : '♫', m.ox + sx + Math.sin(ph * 5 + k) * 20, m.oy + sy - 80 - ph * 100);
      }
      g.globalAlpha = 1;
    }
    if (scene.changes.riflettore && scene.room === 'discoteca' && n > 0.2) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      const [sx, sy] = toScreen(6.5, 6.5);
      const a = 0.18 * n;
      const gr = g.createRadialGradient(m.ox + sx, m.oy + sy, 0, m.ox + sx, m.oy + sy, 160);
      gr.addColorStop(0, 'rgba(255,240,200,' + a + ')');
      gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr;
      g.fillRect(m.ox + sx - 160, m.oy + sy - 160, 320, 320);
      g.restore();
    }
  }
  drawTileMark(g, m, [c, r]) {
    const [x, y] = toScreen(c + 0.5, r + 0.5);
    g.strokeStyle = 'rgba(255,255,255,0.85)';
    g.lineWidth = 3;
    diamond(g, m.ox + x, m.oy + y, TW * 0.5, TH * 0.5);
    g.stroke();
  }

  /* cosa c'è sotto un tocco (px CSS): attori e luccichii hanno almeno 44 px CSS (88 asset) di bersaglio */
  hitTest(x, y) {
    for (const q of this.pointers || []) if (Math.hypot(q.x - x, q.y - y) <= 26) return q;
    const [rx, ry] = this.screenToRoom(x, y);
    const min = 88 / this.cam.z;
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (h.kind === 'prop') continue;
      const w = Math.max(h.w, min), hh = Math.max(h.h, min);
      const x0 = h.x + h.w / 2 - w / 2, y0 = h.y + h.h - hh;
      if (rx >= x0 && rx <= x0 + w && ry >= y0 - (hh - h.h > 0 ? 0 : 0) && ry <= y0 + hh) return h;
    }
    for (let i = this.hits.length - 1; i >= 0; i--) {
      const h = this.hits[i];
      if (h.kind !== 'prop') continue;
      if (rx >= h.x && rx <= h.x + h.w && ry >= h.y && ry <= h.y + h.h && this.opaqueAt(h, rx, ry)) return h;
    }
    const [c, r] = this.roomToGrid(rx, ry);
    return { kind: 'tile', c, r };
  }
  opaqueAt(h, rx, ry) {
    // bersaglio generoso: il rettangolo dello sprite ristretto del 15%
    const ix = h.w * 0.15, iy = h.h * 0.1;
    return rx >= h.x + ix && rx <= h.x + h.w - ix && ry >= h.y + iy;
  }
}

function diamond(g, x, y, hw, hh) {
  g.beginPath();
  g.moveTo(x, y - hh); g.lineTo(x + hw, y); g.lineTo(x, y + hh); g.lineTo(x - hw, y);
  g.closePath();
}
function star(g, x, y, R, r) {
  g.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4 - Math.PI / 2;
    const d = i % 2 ? r : R;
    (i ? g.lineTo : g.moveTo).call(g, x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  g.closePath();
  g.fill();
}
function roundRect(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
export function loadImg(src) {
  return new Promise((res, rej) => {
    const im = new Image();
    im.decoding = 'async';
    im.onload = () => res(im);
    im.onerror = () => rej(new Error('img ' + src));
    im.src = src;
  });
}

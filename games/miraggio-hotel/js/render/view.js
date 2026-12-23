/* Miraggio Hotel — disegno della stanza su canvas. Legge lo stato (Game + attori di main.js), non lo cambia.
   Coordinate: px "asset" (immagini 2x). L'origine della griglia nella stanza è (ox, oy) di rooms.json. */
import { ROOMS, PROPS } from '../content/rooms.js';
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
    this.cam = { x: 0, y: 0, z: 1, tx: 0, ty: 0 };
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
    this.rooms[id] = { day, night, meta: this.roomMeta[id] };
    // tieni al massimo 3 stanze in memoria
    const keys = Object.keys(this.rooms);
    if (keys.length > 3) delete this.rooms[keys.find((k) => k !== id)];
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
    // sui telefoni la stanza si ingrandisce e la camera segue il giocatore (caselle più facili da toccare)
    this.fitZoom();
  }

  /* da px CSS dello schermo a px asset della stanza */
  screenToRoom(x, y) {
    const s = this.cam.z / 2;
    return [(x - this.cam.x) / s, (y - this.cam.y) / s];
  }
  setRoom(id) {
    this.cur = this.rooms[id];
    this.fitZoom();
  }
  /* telefoni: stanza ingrandita e camera che segue; schermi grandi: la stanza riempie lo spazio libero */
  fitZoom() {
    if (!this.cur || !this.vw) return;
    const m = this.cur.meta;
    if (this.vw < 600) { this.cam.z = 1.3; return; }
    const availH = this.vh - this.insets.top - this.insets.bottom;
    this.cam.z = Math.max(0.8, Math.min(1.7, Math.min(this.vw * 0.92 / (m.w / 2), availH * 0.98 / (m.h / 2))));
  }
  roomToGrid(rx, ry) {
    const m = this.cur.meta;
    return toGrid(rx - m.ox, ry - m.oy);
  }
  /* segue un punto della stanza (px asset); fisso al centro se la stanza entra nello schermo */
  follow(rx, ry, snap) {
    if (!this.cur) return;
    const m = this.cur.meta;
    const s = this.cam.z / 2;
    const availH = this.vh - this.insets.top - this.insets.bottom;
    const midY = this.insets.top + availH / 2;
    let tx, ty;
    if (m.w * s <= this.vw) tx = (this.vw - m.w * s) / 2;
    else tx = Math.min(0, Math.max(this.vw - m.w * s, this.vw / 2 - rx * s));
    if (m.h * s <= availH) ty = this.insets.top + (availH - m.h * s) / 2;
    else ty = Math.min(this.insets.top, Math.max(this.vh - this.insets.bottom - m.h * s, midY - ry * s));
    if (snap) { this.cam.x = tx; this.cam.y = ty; }
    else { const k = this.reduced ? 1 : 0.12; this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k; }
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
    if (R.water) this.drawWater(g, m, R.water, n, scene);
    if (R.dance) this.drawDance(g, m, R.dance, n, scene);

    // oggetti e persone, ordinati per profondità, su un livello che di notte si scurisce
    const items = [];
    for (const p of scene.props) {
      const def = PROPS[p.id];
      if (!def) continue;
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
      lg.fillStyle = 'rgba(22,26,74,' + (0.5 * n).toFixed(3) + ')';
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
        const [x, y] = toScreen(w.c0 + 0.7 + k * 1.1, w.r0 + 1 + (k % 2) * 1.6);
        const gr = g.createRadialGradient(m.ox + x, m.oy + y, 0, m.ox + x, m.oy + y, 70);
        gr.addColorStop(0, 'rgba(120,230,255,' + 0.35 * n + ')');
        gr.addColorStop(1, 'rgba(120,230,255,0)');
        g.fillStyle = gr;
        g.fillRect(m.ox + x - 70, m.oy + y - 70, 140, 140);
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
    const f = this.propFrame(p.id, p.dir || 0);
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
    if (p.dim) { g.fillStyle = 'rgba(30,20,60,0.25)'; g.fillRect(px, py, w, h); }
    this.hits.push({ kind: 'prop', ref: p, x: px, y: py, w, h });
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
      const x = m.ox + sx, y = m.oy + sy - (def.screen ? 110 : 120);
      const col = def.screen ? '120,200,255' : '255,200,120';
      const rad = def.screen ? 80 : 150;
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(' + col + ',' + 0.42 * n + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    if (scene.changes.lucciole && scene.room === 'giardino' && !this.reduced) {
      for (let k = 0; k < 16; k++) {
        const x = m.ox + Math.sin(this.t * 0.4 + k * 2.1) * 300 + (k % 4 - 2) * 80;
        const y = m.oy + 160 + ((k * 53) % 380) + Math.sin(this.t * 0.9 + k) * 20;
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
      const [sx, sy] = toScreen(4.5, 4.5);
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

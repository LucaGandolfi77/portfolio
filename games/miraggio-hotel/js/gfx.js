/* ============================================================
   MIRAGGIO HOTEL — gfx.js
   Loader + compositor for the Blender-rendered assets
   (assets/generated/chars | props | rooms, see tools/blender/MIRAGGIO_ASSETS.md).

   Everything here is OPTIONAL: when an asset is missing or still
   loading every draw call returns false and core.js falls back to
   the original procedural canvas / emoji drawing.
   ============================================================ */
(function () {
  'use strict';
  const BASE = 'assets/generated/';
  const NUM_HAIR = ['short', 'curly', 'long', 'puff']; // NPC data uses numeric hair styles
  const FRAME_CACHE_MAX = 900;

  const G = { chars: null, props: null, atlas: null, ready: { chars: false, props: false } };
  const imgs = {};      // url -> {img, ok}
  const plates = {};    // roomId -> {img, ok}
  const frames = new Map(); // composited frames (LRU)
  let tmp = null, tctx = null;

  function loadImg(url) {
    let e = imgs[url];
    if (e) return e;
    e = imgs[url] = { img: new Image(), ok: false, failed: false };
    e.img.onload = () => { e.ok = true; };
    e.img.onerror = () => { e.failed = true; };
    e.img.decoding = 'async';
    e.img.src = url;
    return e;
  }
  function fetchJSON(url) {
    return fetch(url).then(r => (r.ok ? r.json() : null)).catch(() => null);
  }

  /* ---------- init ---------- */
  G.init = function () {
    if (G._started) return G._p;
    G._started = true;
    const pChars = fetchJSON(BASE + 'chars/meta.json').then(meta => {
      if (!meta || !meta.layers || !meta.anims) return;
      G.chars = meta;
      tmp = document.createElement('canvas');
      tmp.width = meta.cell[0]; tmp.height = meta.cell[1];
      tctx = tmp.getContext('2d');
      // body layers are always needed: preload; hair / accessories load on demand
      ['skin', 'pants', 'top', 'fixed'].forEach(n => { if (meta.layers[n]) loadImg(BASE + 'chars/' + meta.layers[n].file); });
      G.ready.chars = true;
    });
    const pProps = fetchJSON(BASE + 'props/props.json').then(meta => {
      if (!meta || !meta.props) return;
      G.props = meta;
      const e = loadImg(BASE + 'props/' + (meta.atlas || 'props.webp'));
      G.atlas = e;
      G.ready.props = true;
    });
    G._p = Promise.all([pChars, pProps]);
    return G._p;
  };

  /* ---------- helpers ---------- */
  function normColor(c, dflt) {
    if (!c || typeof c !== 'string') return dflt;
    if (c[0] === '#' && c.length === 4) return '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
    return c;
  }
  function hairId(h) {
    if (typeof h === 'number') return NUM_HAIR[h] || 'short';
    return h || 'short';
  }
  // Normalises both player outfits and NPC definitions
  function outfitOf(o) {
    return {
      skin: normColor(o.skin, '#f2c9a0'),
      hair: normColor(o.hairColor || o.hair, '#4a2a14'),
      top: normColor(o.top, '#5b3bd6'),
      pants: normColor(o.pants, '#3a2a8f'),
      hs: hairId(o.hairStyle),
      acc: o.acc || 'none'
    };
  }
  function layersFor(of) {
    const m = G.chars;
    const out = [];
    m.order.forEach(name => {
      const L = m.layers[name];
      if (!L) return;
      if (name.indexOf('hair_') === 0) { if (name !== 'hair_' + of.hs) return; }
      else if (name.indexOf('acc_') === 0) { if (name !== 'acc_' + of.acc) return; }
      out.push(name);
    });
    return out;
  }
  function tintColor(L, of) {
    switch (L.tint) {
      case 'skin': return of.skin;
      case 'hair': return of.hair;
      case 'top': return of.top;
      case 'pants': return of.pants;
      default: return null;
    }
  }

  /* ---------- characters ---------- */
  function composeFrame(of, key, names, sx, sy) {
    const m = G.chars, cw = m.cell[0], ch = m.cell[1];
    const cv = document.createElement('canvas');
    cv.width = cw; cv.height = ch;
    const c = cv.getContext('2d');
    for (let i = 0; i < names.length; i++) {
      const L = m.layers[names[i]];
      const e = imgs[BASE + 'chars/' + L.file];
      const col = tintColor(L, of);
      if (!col) { c.drawImage(e.img, sx, sy, cw, ch, 0, 0, cw, ch); continue; }
      tctx.globalCompositeOperation = 'source-over';
      tctx.clearRect(0, 0, cw, ch);
      tctx.drawImage(e.img, sx, sy, cw, ch, 0, 0, cw, ch);
      tctx.globalCompositeOperation = 'multiply';
      tctx.fillStyle = col;
      tctx.fillRect(0, 0, cw, ch);
      tctx.globalCompositeOperation = 'destination-in';
      tctx.drawImage(e.img, sx, sy, cw, ch, 0, 0, cw, ch);
      tctx.globalCompositeOperation = 'source-over';
      c.drawImage(tmp, 0, 0);
    }
    frames.set(key, cv);
    if (frames.size > FRAME_CACHE_MAX) frames.delete(frames.keys().next().value);
    return cv;
  }

  function animFrameIndex(a, seconds, startSec) {
    if (a.loop === false) return Math.min(a.frames - 1, Math.floor(Math.max(0, seconds - (startSec || 0)) * a.fps));
    return Math.floor(seconds * a.fps) % a.frames;
  }

  // Returns a ready (composited) frame canvas or null
  G.frame = function (o, animName, seconds, startSec) {
    const m = G.chars;
    if (!m) return null;
    const a = m.anims[animName] || m.anims.idle;
    if (!a) return null;
    const fi = animFrameIndex(a, seconds, startSec);
    const of = outfitOf(o);
    const key = [of.skin, of.hair, of.top, of.pants, of.hs, of.acc, animName, fi].join('|');
    const hit = frames.get(key);
    if (hit) return hit;
    const names = layersFor(of);
    for (let i = 0; i < names.length; i++) {
      const e = loadImg(BASE + 'chars/' + m.layers[names[i]].file);
      if (!e.ok) return null; // still loading
    }
    const sx = (fi % m.cols) * m.cell[0];
    const sy = a.row * m.cell[1];
    return composeFrame(of, key, names, sx, sy);
  };

  /**
   * Draw a character with its feet at (x, y).
   * o: outfit / NPC def; anim: idle|walk|wave|dance|jump|clap|laugh|angry|heart
   * seconds: animation clock; face: 1 = right, -1 = left; scale: extra scale (1 = default)
   */
  G.drawChar = function (ctx, x, y, o, anim, seconds, face, scale, startSec) {
    const cv = G.frame(o, anim, seconds, startSec);
    if (!cv) return false;
    const m = G.chars;
    const k = 0.5 * (scale || 1) * (m.drawScale || 1);
    const ax = m.anchor[0], ay = m.anchor[1];
    ctx.save();
    ctx.translate(x, y);
    if (face < 0) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(cv, -ax * k, -ay * k, m.cell[0] * k, m.cell[1] * k);
    ctx.restore();
    return true;
  };

  // Height of the sprite above the feet in game px (for labels / bubbles)
  G.charHeight = function () {
    const m = G.chars;
    return m ? (m.anchor[1] - (m.headTop || 20)) * 0.5 * (m.drawScale || 1) : 0;
  };

  // Portrait: draws head+shoulders of the idle pose into a canvas element
  G.drawPortrait = function (canvasEl, o) {
    const cv = G.frame(o, 'idle', 0);
    if (!cv || !canvasEl) return false;
    const m = G.chars;
    const c = canvasEl.getContext('2d');
    c.clearRect(0, 0, canvasEl.width, canvasEl.height);
    const crop = m.portrait || [18, 22, 92, 92]; // x,y,w,h inside the cell
    c.imageSmoothingQuality = 'high';
    c.drawImage(cv, crop[0], crop[1], crop[2], crop[3], 0, 0, canvasEl.width, canvasEl.height);
    return true;
  };

  /* ---------- props ---------- */
  G.hasProp = function (emoji) { return !!(G.props && G.props.props[emoji]); };
  G.propFoot = function (f) { return f.y + (f.s || 34) * 0.3; };
  G.drawProp = function (ctx, f, nowMs, tint) {
    if (!G.props || !G.atlas || !G.atlas.ok) return false;
    const p = G.props.props[f.e];
    if (!p) return false;
    const ppu = G.props.ppu || 100;
    const k = ((f.s || p.s) / p.s) * (50 / ppu);
    const fi = p.frames > 1 ? Math.floor((nowMs / 1000) * p.fps + (f.x * 0.013)) % p.frames : 0;
    const sx = p.x + fi * p.w;
    const fx = f.x, fy = G.propFoot(f);
    ctx.drawImage(G.atlas.img, sx, p.y, p.w, p.h, fx - p.ax * k, fy - p.ay * k, p.w * k, p.h * k);
    return true;
  };

  /* ---------- room plates ---------- */
  G.plate = function (roomId) {
    let e = plates[roomId];
    if (!e) {
      e = plates[roomId] = loadImg(BASE + 'rooms/' + roomId + '.webp');
    }
    return e.ok ? e.img : null;
  };
  G.preloadPlates = function (ids) { (ids || []).forEach(id => G.plate(id)); };

  window.MIRAGGIO_GFX = G;
})();

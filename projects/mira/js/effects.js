/**
 * effects.js — MIRA's classic face lenses: pixel warps of the face and
 * vector overlays (animals, creatures, emoji, retro frames).
 *
 * Since 0.7.0 everything is drawn in the face's own frame (metrics.faceFrame):
 * it moves, scales, turns and mirrors with the head. Warps cut an upright,
 * feathered oval of the face, distort it and put it back rotated, so no hard
 * rectangle shows and a tilted head stays tilted. Sizes are in face widths
 * (W), never in screen pixels, so a face far away gets a small overlay.
 */

import { M68, CHAINS, EYE_L, EYE_R, clamp, faceFrame } from './metrics.js';

const TAU = Math.PI * 2;
const isDom = typeof document !== 'undefined';
const eyeCanvas = isDom ? document.createElement('canvas') : null;

export function lensFilter(lens) {
  return (lens && lens.params && lens.params.filter) || 'none';
}

function neededWarp(params) {
  return !!(params.fish || params.swirl || params.chroma || params.pixel || params.kaleido ||
    params.glitch || params.melt || params.xray || params.crt || params.polaroid ||
    params.bit8 || params.stretchX || params.squash || params.triple);
}

/** Face-local coordinates (in face widths) of a screen point. */
function local(F, p) {
  const dx = p.x - F.x, dy = p.y - F.y;
  return { a: (dx * F.ux + dy * F.uy) / F.W, b: (dx * F.vx + dy * F.vy) / F.W };
}

/** Upright face region used by the warps, in face-local units. */
export function warpRegion(F) {
  const top = local(F, F.P(10));
  const chin = local(F, F.P(152));
  const cb = (top.b + chin.b) / 2;
  return { ca: 0, cb, w: 1.3, h: Math.max(1.2, (chin.b - top.b) * 1.32) };
}

/** Apply the effect to one face. */
export function applyLens(ctx, orig, region, lm, layout, lens, metrics, time) {
  if (!lens || lens.kind === 'none' || lens.kind === 'reaction') return;
  const F = faceFrame(lm, layout);
  if (!F) return;
  const params = lens.params || {};
  if (neededWarp(params)) drawWarp(ctx, orig, region, F, params, metrics || {}, time);
  drawExtras(ctx, orig, F, lens, metrics || {}, time);
}

function drawWarp(ctx, orig, region, F, params, metrics, time) {
  const R = warpRegion(F);
  const RW = R.w * F.W, RH = R.h * F.W;
  const k = Math.min(1, 300 / Math.max(RW, RH));
  const w = Math.max(16, Math.round(RW * k));
  const h = Math.max(16, Math.round(RH * k));
  if (region.width !== w || region.height !== h) { region.width = w; region.height = h; }
  const rctx = region.getContext('2d', { willReadFrequently: true });
  const centre = F.at(R.ca, R.cb);
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  rctx.globalCompositeOperation = 'source-over';
  rctx.clearRect(0, 0, w, h);
  rctx.setTransform(w / RW, 0, 0, h / RH, w / 2, h / 2);
  rctx.rotate(-F.angle);
  rctx.translate(-centre.x, -centre.y);
  rctx.drawImage(orig, 0, 0, orig.width, orig.height, 0, 0, layoutW(orig), layoutH(orig));
  rctx.setTransform(1, 0, 0, 1, 0, 0);
  const image = rctx.getImageData(0, 0, w, h);
  warpPixels(image, params, metrics, time);
  rctx.putImageData(image, 0, 0);
  // Feather into an oval so the warp blends into the face.
  rctx.globalCompositeOperation = 'destination-in';
  rctx.save();
  rctx.translate(w / 2, h / 2);
  rctx.scale(1, h / w);
  const g = rctx.createRadialGradient(0, 0, w * 0.36, 0, 0, w * 0.5);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  rctx.fillStyle = g;
  rctx.fillRect(-w / 2, -w / 2, w, w);
  rctx.restore();
  rctx.globalCompositeOperation = 'source-over';

  let sx = 1, sy = 1;
  if (params.stretchX) sx = params.stretchX;
  if (params.squash) {
    sy = 1 - (metrics.jawOpen || 0) * 0.18 - 0.12;
    sx = 1.1 + (metrics.smile || 0) * 0.22;
  }
  ctx.save();
  ctx.translate(centre.x, centre.y);
  ctx.rotate(F.angle);
  if (params.triple) {
    ctx.save();
    ctx.globalAlpha = 0.72;
    ctx.drawImage(region, -RW / 2 - RW * 0.78, -RH / 2 + RH * 0.04, RW, RH);
    ctx.drawImage(region, -RW / 2 + RW * 0.78, -RH / 2 + RH * 0.04, RW, RH);
    ctx.restore();
  }
  ctx.drawImage(region, (-RW * sx) / 2, (-RH * sy) / 2, RW * sx, RH * sy);
  ctx.restore();
}

// orig is sized in device pixels for the CSS viewport; these helpers keep
// the drawImage call in CSS pixels whatever the canvas backing size is.
function layoutW(orig) { return orig.cssWidth || orig.width; }
function layoutH(orig) { return orig.cssHeight || orig.height; }

/** Transformation of the region pixels: every warp shares this loop. */
function warpPixels(image, p, metrics, time) {
  const { data } = image;
  const w = image.width, h = image.height;
  const out = new Uint8ClampedArray(data.length);
  const cx = w / 2, cy = h / 2, Rmax = Math.hypot(cx, cy) || 1;
  const kaleidoSegments = p.kaleido || 0;
  const segmentAngle = kaleidoSegments ? TAU / kaleidoSegments : 0;
  const pixelSize = p.pixel ? Math.max(3, Math.round(p.pixel * w / 260)) : 0;
  const chroma = p.chroma || 0;
  const flicker = Math.floor(time / 90);

  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = x - cx, dy = y - cy;
      const r = Math.hypot(dx, dy), t = r / Rmax;
      let sx = x, sy = y;

      if (p.fish || p.swirl || p.melt || kaleidoSegments) {
        let angle = Math.atan2(dy, dx);
        let radius = r;
        if (kaleidoSegments) {
          const a = ((angle % segmentAngle) + segmentAngle) % segmentAngle;
          angle = a > segmentAngle / 2 ? segmentAngle - a : a;
        }
        if (p.fish) radius = r / (1 + p.fish * t * t);
        sx = cx + Math.cos(angle) * radius;
        sy = cy + Math.sin(angle) * radius;
        if (p.swirl) {
          const a = p.swirl * (1 - t) * (1 - t) * 0.9;
          const rx = sx - cx, ry = sy - cy;
          const ca = Math.cos(a), sa = Math.sin(a);
          sx = cx + rx * ca - ry * sa;
          sy = cy + rx * sa + ry * ca;
        }
        if (p.melt) {
          sx += Math.sin(y / (h / 26) + time / 400) * w * 0.02 * t;
          sy = cy + (sy - cy) * (1 - 0.3 * Math.max(0, (y - cy) / cy));
        }
      }
      if (p.glitch) {
        const block = Math.floor(y / Math.max(4, h / 40));
        const noise = Math.sin(block * 12.9898 + flicker * 0.7) * 43758.5453;
        const jump = ((noise - Math.floor(noise)) - 0.5) * w * 0.16;
        sx += jump;
      }
      if (pixelSize) {
        sx = Math.floor(sx / pixelSize) * pixelSize + pixelSize / 2;
        sy = Math.floor(sy / pixelSize) * pixelSize + pixelSize / 2;
      }
      const ix = clamp(Math.round(sx), 0, w - 1);
      const iy = clamp(Math.round(sy), 0, h - 1);
      const si = (iy * w + ix) * 4;
      const di = (y * w + x) * 4;
      let R = data[si], G = data[si + 1], B = data[si + 2];
      const A = data[si + 3];

      if (chroma) {
        const shift = Math.round(chroma * w);
        const sr = clamp(ix + shift, 0, w - 1), sb = clamp(ix - shift, 0, w - 1);
        R = data[(iy * w + sr) * 4];
        B = data[(iy * w + sb) * 4 + 2];
      }
      if (p.xray) {
        const lum = R * 0.3 + G * 0.59 + B * 0.11;
        const v = 255 - lum;
        R = v * 0.55; G = v * 0.85; B = v;
      }
      if (p.bit8) {
        R = Math.round(R / 48) * 48; G = Math.round(G / 48) * 48; B = Math.round(B / 48) * 48;
      }
      if (p.crt && y % 3 === 0) { R *= 0.72; G *= 0.82; B *= 0.72; }
      if (p.polaroid) { R = R * 0.9 + 22; G = G * 0.88 + 15; B = B * 0.82 + 10; }
      out[di] = R; out[di + 1] = G; out[di + 2] = B; out[di + 3] = A;
    }
  }
  image.data.set(out);
}

function eyeOf(F, eye) {
  const a = F.P(eye[0]);
  const b = F.P(eye[1]);
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, w: Math.hypot(a.x - b.x, a.y - b.y) };
}

function mouthOf(F) {
  const t = F.P(13), b = F.P(14), l = F.P(61), r = F.P(291);
  return { x: (t.x + b.x) / 2, y: (t.y + b.y) / 2, w: Math.hypot(l.x - r.x, l.y - r.y), open: Math.hypot(t.x - b.x, t.y - b.y) };
}

/** Draw with the context rotated into the face frame at screen point p. */
function at(ctx, p, angle, draw) {
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(angle);
  draw();
  ctx.restore();
}

function chain(ctx, F, key) {
  ctx.beginPath();
  CHAINS[key].forEach((idx, i) => {
    const q = F.P(M68[idx]);
    if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y);
  });
  ctx.stroke();
}

function drawExtras(ctx, orig, F, lens, metrics, time) {
  const p = lens.params || {};
  const W = F.W;

  if (lens.id === 'giant') {
    for (const eye of [EYE_L, EYE_R]) {
      const e = eyeOf(F, eye);
      const R = e.w * 0.95 * ((p.eyes || 2.1) / 2.1);
      const rs = R / 1.9;
      const size = Math.max(8, Math.ceil(R * 2));
      if (eyeCanvas.width !== size) { eyeCanvas.width = size; eyeCanvas.height = size; }
      const c = eyeCanvas.getContext('2d');
      c.globalCompositeOperation = 'source-over';
      c.clearRect(0, 0, size, size);
      const sx = (orig.width / layoutW(orig));
      c.drawImage(orig, (e.x - rs) * sx, (e.y - rs) * sx, rs * 2 * sx, rs * 2 * sx, 0, 0, size, size);
      c.globalCompositeOperation = 'destination-in';
      const g = c.createRadialGradient(size / 2, size / 2, size * 0.36, size / 2, size / 2, size / 2);
      g.addColorStop(0, 'rgba(0,0,0,1)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
      c.globalCompositeOperation = 'source-over';
      ctx.drawImage(eyeCanvas, e.x - R, e.y - R, R * 2, R * 2);
    }
  }

  if (lens.id === 'emoji') {
    const eyes = ['😳', '👁️', '👀', '🔥', '✨'];
    const glyph = eyes[Math.floor(time / 700) % eyes.length];
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const eye of [EYE_L, EYE_R]) {
      const e = eyeOf(F, eye);
      at(ctx, e, F.angle, () => {
        ctx.font = Math.round(W * 0.27) + 'px serif';
        ctx.fillText(glyph, 0, 0);
      });
    }
    const m = mouthOf(F);
    at(ctx, m, F.angle, () => {
      ctx.font = Math.round(W * 0.36) + 'px serif';
      ctx.fillText('😮', 0, 0);
    });
    ctx.restore();
  }

  if (lens.id === 'cartoon') {
    ctx.save();
    ctx.strokeStyle = 'rgba(12,12,30,.85)';
    ctx.lineWidth = Math.max(1.5, W * 0.014);
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    for (const key of ['jaw', 'browL', 'browR', 'nose', 'noseL', 'eyeL', 'eyeR', 'mouthOuter', 'mouthInner']) chain(ctx, F, key);
    ctx.restore();
  }

  if (p.animal) drawAnimal(ctx, F, p.animal, metrics);
  if (p.creature) drawCreature(ctx, F, p.creature);

  if (p.xray) {
    ctx.save();
    ctx.shadowColor = '#00e5ff';
    ctx.shadowBlur = W * 0.06;
    ctx.strokeStyle = 'rgba(220,255,255,.9)';
    ctx.lineWidth = Math.max(1.2, W * 0.01);
    for (const key of ['jaw', 'eyeL', 'eyeR', 'mouthOuter']) chain(ctx, F, key);
    ctx.restore();
  }

  if (p.crt) {
    const R = warpRegion(F);
    at(ctx, F.at(-R.w / 2 + 0.06, R.cb - R.h / 2 + 0.02), F.angle, () => {
      ctx.fillStyle = 'rgba(52,255,160,.9)';
      ctx.font = '700 ' + Math.max(9, Math.round(W * 0.07)) + 'px ui-monospace,monospace';
      ctx.textBaseline = 'top';
      ctx.fillText('● REC  1994', 0, 0);
    });
  }
  if (p.polaroid) {
    const R = warpRegion(F);
    const c = F.at(0, R.cb);
    at(ctx, c, F.angle, () => {
      const fw = R.w * W * 0.92, fh = R.h * W * 0.86;
      ctx.strokeStyle = 'rgba(255,255,255,.94)';
      ctx.lineWidth = Math.max(4, W * 0.05);
      ctx.shadowColor = 'rgba(0,0,0,.25)';
      ctx.shadowBlur = W * 0.04;
      ctx.strokeRect(-fw / 2, -fh / 2, fw, fh);
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(255,255,255,.94)';
      ctx.fillRect(-fw / 2 - ctx.lineWidth / 2, fh / 2, fw + ctx.lineWidth, W * 0.2);
      ctx.fillStyle = '#3a3340';
      ctx.font = Math.max(9, Math.round(W * 0.075)) + 'px "Segoe Print", "Bradley Hand", cursive';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('✧ wish you were here ✧', 0, fh / 2 + W * 0.1);
    });
  }
}

function drawAnimal(ctx, F, kind, metrics) {
  const W = F.W;
  const top = local(F, F.P(10));
  const nose = F.P(4);
  const m = mouthOf(F);
  const jaw = metrics.jawOpen || 0;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  if (kind === 'dog') {
    for (const side of [-1, 1]) {
      at(ctx, F.at(side * 0.5, top.b + 0.32), F.angle + side * 0.32, () => {
        const g = ctx.createLinearGradient(0, -W * 0.3, 0, W * 0.3);
        g.addColorStop(0, '#9a6532');
        g.addColorStop(1, '#6b4220');
        ctx.fillStyle = g;
        ctx.strokeStyle = '#4a2c12';
        ctx.lineWidth = Math.max(1.5, W * 0.012);
        ctx.beginPath(); ctx.ellipse(0, 0, W * 0.13, W * 0.3, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(217,139,131,.85)';
        ctx.beginPath(); ctx.ellipse(0, W * 0.03, W * 0.06, W * 0.19, 0, 0, TAU); ctx.fill();
      });
    }
    if (jaw > 0.15) {
      at(ctx, m, F.angle, () => {
        ctx.fillStyle = '#ff7a9c';
        ctx.strokeStyle = '#d64f74';
        ctx.lineWidth = Math.max(1, W * 0.008);
        const len = W * (0.1 + jaw * 0.2);
        ctx.beginPath(); ctx.ellipse(0, len * 0.55, W * 0.075, len * 0.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, len * 0.15); ctx.lineTo(0, len * 0.9); ctx.stroke();
      });
    }
    at(ctx, nose, F.angle, () => {
      const g = ctx.createRadialGradient(-W * 0.02, -W * 0.02, W * 0.005, 0, 0, W * 0.08);
      g.addColorStop(0, '#5a4a44');
      g.addColorStop(1, '#16100e');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, 0, W * 0.08, W * 0.055, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      ctx.beginPath(); ctx.ellipse(-W * 0.025, -W * 0.02, W * 0.02, W * 0.01, -0.3, 0, TAU); ctx.fill();
    });
  }

  if (kind === 'cat') {
    for (const side of [-1, 1]) {
      at(ctx, F.at(side * 0.33, top.b + 0.06), F.angle + side * 0.18, () => {
        ctx.fillStyle = '#3b3036';
        ctx.strokeStyle = '#231b20';
        ctx.lineWidth = Math.max(1.5, W * 0.012);
        ctx.beginPath();
        ctx.moveTo(-W * 0.15, W * 0.05);
        ctx.quadraticCurveTo(-W * 0.06, -W * 0.22, 0, -W * 0.3);
        ctx.quadraticCurveTo(W * 0.06, -W * 0.22, W * 0.15, W * 0.05);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f0a5c0';
        ctx.beginPath();
        ctx.moveTo(-W * 0.08, W * 0.02);
        ctx.quadraticCurveTo(-W * 0.03, -W * 0.15, 0, -W * 0.2);
        ctx.quadraticCurveTo(W * 0.03, -W * 0.15, W * 0.08, W * 0.02);
        ctx.closePath(); ctx.fill();
      });
    }
    at(ctx, nose, F.angle, () => {
      ctx.strokeStyle = 'rgba(255,255,255,.88)';
      ctx.lineWidth = Math.max(1, W * 0.007);
      for (const side of [-1, 1]) for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(side * W * 0.1, W * 0.05);
        ctx.quadraticCurveTo(side * W * 0.25, W * 0.04 + i * W * 0.03, side * W * 0.38, W * 0.03 + i * W * 0.06);
        ctx.stroke();
      }
      ctx.fillStyle = '#ff7a9c';
      ctx.beginPath();
      ctx.moveTo(0, W * 0.04); ctx.lineTo(-W * 0.045, -W * 0.01); ctx.lineTo(W * 0.045, -W * 0.01);
      ctx.closePath(); ctx.fill();
    });
  }

  if (kind === 'bunny') {
    for (const side of [-1, 1]) {
      at(ctx, F.at(side * 0.2, top.b - 0.3), F.angle + side * 0.14, () => {
        ctx.fillStyle = '#fbf7f5';
        ctx.strokeStyle = '#e6c3d2';
        ctx.lineWidth = Math.max(1.5, W * 0.012);
        ctx.beginPath(); ctx.ellipse(0, 0, W * 0.1, W * 0.34, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ffc7da';
        ctx.beginPath(); ctx.ellipse(0, W * 0.02, W * 0.045, W * 0.26, 0, 0, TAU); ctx.fill();
      });
    }
    at(ctx, F.P(13), F.angle, () => {
      ctx.fillStyle = '#fffdf8';
      ctx.strokeStyle = '#cdbfb4';
      ctx.lineWidth = Math.max(1, W * 0.006);
      const tw = W * 0.055, th = W * 0.09;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.rect(side > 0 ? 0 : -tw, 0, tw, th);
        ctx.fill(); ctx.stroke();
      }
    });
    at(ctx, nose, F.angle, () => {
      ctx.fillStyle = '#ff9fbf';
      ctx.beginPath(); ctx.ellipse(0, 0, W * 0.04, W * 0.028, 0, 0, TAU); ctx.fill();
    });
  }

  if (kind === 'frog') {
    for (const eye of [EYE_L, EYE_R]) {
      const e = eyeOf(F, eye);
      at(ctx, e, F.angle, () => {
        const r = e.w * 0.85;
        ctx.fillStyle = '#7cc33c';
        ctx.strokeStyle = '#3d7a1d';
        ctx.lineWidth = Math.max(1.5, W * 0.01);
        ctx.beginPath(); ctx.arc(0, -r * 0.7, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(0, -r * 0.7, r * 0.66, 0, TAU); ctx.fill();
        ctx.fillStyle = '#111';
        ctx.beginPath(); ctx.ellipse(0, -r * 0.7, r * 0.34, r * 0.22, 0, 0, TAU); ctx.fill();
      });
    }
    const l = F.P(61), r = F.P(291);
    at(ctx, m, F.angle, () => {
      const half = Math.hypot(l.x - r.x, l.y - r.y) * 0.85;
      ctx.strokeStyle = '#2f6b20';
      ctx.lineWidth = Math.max(2, W * 0.022);
      ctx.beginPath();
      ctx.moveTo(-half, -W * 0.03);
      ctx.quadraticCurveTo(0, W * 0.12, half, -W * 0.03);
      ctx.stroke();
    });
  }
  ctx.restore();
}

function drawCreature(ctx, F, kind) {
  const W = F.W;
  ctx.save();
  for (const eye of [EYE_L, EYE_R]) {
    const e = eyeOf(F, eye);
    const tilt = (eye === EYE_L ? 1 : -1) * 0.25 * (F.P(EYE_L[0]).x < F.P(EYE_R[0]).x ? 1 : -1);
    at(ctx, e, F.angle, () => {
      const r = e.w * 0.62;
      if (kind === 'alien') {
        ctx.fillStyle = '#07070c';
        ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r * 0.72, tilt, 0, TAU); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.8)';
        ctx.beginPath(); ctx.arc(-r * 0.35, -r * 0.22, r * 0.17, 0, TAU); ctx.fill();
      } else if (kind === 'zombie') {
        const g = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r * 1.3);
        g.addColorStop(0, 'rgba(10,20,10,.85)');
        g.addColorStop(1, 'rgba(10,20,10,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.ellipse(0, 0, r * 1.3, r * 0.95, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ff3b3b';
        ctx.shadowColor = '#ff3b3b';
        ctx.shadowBlur = r * 0.6;
        ctx.beginPath(); ctx.arc(0, 0, r * 0.24, 0, TAU); ctx.fill();
      } else if (kind === 'robot') {
        const size = r * 1.9;
        ctx.fillStyle = '#101820';
        ctx.strokeStyle = '#22d3ee';
        ctx.lineWidth = Math.max(1.2, W * 0.01);
        ctx.fillRect(-size / 2, -size / 3, size, size * 0.66);
        ctx.strokeRect(-size / 2, -size / 3, size, size * 0.66);
        ctx.fillStyle = '#22d3ee';
        for (let i = 0; i < 4; i += 1) ctx.fillRect(-size / 2 + size * 0.1, -size / 5 + i * size * 0.12, size * 0.8, size * 0.04);
      }
    });
  }
  if (kind === 'alien' || kind === 'robot') {
    const top = local(F, F.P(10));
    const color = kind === 'alien' ? '#8ef07a' : '#22d3ee';
    for (const side of [-1, 1]) {
      const a = F.at(side * 0.18, top.b + 0.04);
      const b = F.at(side * 0.32, top.b - 0.24);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.5, W * 0.016);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = W * 0.05;
      ctx.beginPath(); ctx.arc(b.x, b.y, W * 0.04, 0, TAU); ctx.fill();
      ctx.shadowBlur = 0;
    }
  }
  if (kind === 'zombie') {
    at(ctx, F.P(50), F.angle, () => {
      ctx.strokeStyle = '#5a1515';
      ctx.lineWidth = Math.max(1.2, W * 0.01);
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-W * 0.08, -W * 0.05); ctx.lineTo(W * 0.06, W * 0.07); ctx.stroke();
      for (let i = -1; i <= 1; i += 1) {
        const x = i * W * 0.035;
        ctx.beginPath(); ctx.moveTo(x - W * 0.03, x * 0.85 - W * 0.015 + W * 0.03); ctx.lineTo(x + W * 0.03, x * 0.85 + W * 0.015 - W * 0.03); ctx.stroke();
      }
    });
  }
  ctx.restore();
}

export function isWarpLens(lens) {
  return !!(lens && lens.kind === 'warp');
}

export function reactionOf(lens) {
  return (lens && lens.params && lens.params.reaction) || null;
}


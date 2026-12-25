#!/usr/bin/env node
/* Draws the wall, floor and ceiling surfaces: sixteen square layers in one colour atlas and one
 * height atlas (4 x 4). Everything is drawn here in code: figures in the Egyptian canon and short
 * hieroglyphic words set with a system font (Noto Sans Egyptian Hieroglyphs, OFL), rasterised.
 *   PLAYWRIGHT=/path/to/tools/quality node games/duat/scripts/make-textures.mjs [preview.png] */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const Q = process.env.PLAYWRIGHT || path.resolve(ROOT, '../../tools/quality');
const { chromium } = createRequire(path.join(Q, 'package.json'))('playwright');

function draw(S) {
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646, R = (a, b) => a + rnd() * (b - a);
  const lerp = (a, b, t) => a + (b - a) * t, sm = t => t * t * (3 - 2 * t), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  /* tileable noise */
  const grid = {}; const lat = n => (grid[n] ??= Float32Array.from({ length: n * n }, rnd));
  const vn = (u, v, n, k = 0) => { const g = lat(n + k * 1000 > 1000 ? n : n), x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y), a = sm(x - i), b = sm(y - j), w = q => ((q % n) + n) % n; return lerp(lerp(g[w(j) * n + w(i)], g[w(j) * n + w(i + 1)], a), lerp(g[w(j + 1) * n + w(i)], g[w(j + 1) * n + w(i + 1)], a), b); };
  const fbm = (u, v, n, o = 4) => { let s = 0, a = 0.5, t = 0; for (let i = 0; i < o; i++) { s += a * vn(u + i * 0.37, v + i * 0.71, n << i); t += a; a *= 0.55; } return s / t; };
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
  const K = S / 512, hx = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  /* a layer: C = colour, H = height; `both` draws the same shape on each */
  function layer(base, h0 = 150) { const C = mk(), H = mk(); C.fillStyle = base; C.fillRect(0, 0, S, S); H.fillStyle = `rgb(${h0},${h0},${h0})`; H.fillRect(0, 0, S, S); C.scale(K, K); H.scale(K, K); return { C, H }; }
  const g = v => `rgb(${v | 0},${v | 0},${v | 0})`;
  /* finish: noise on both, cavities darkened by the height */
  function finish(L, { grain = 0.12, big = 0.14, hn = 18, n = 8, cav = 0.5, tint = null, fn = null } = {}) {
    const c = L.C.getImageData(0, 0, S, S), h = L.H.getImageData(0, 0, S, S), hv = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y * S + x, u = x / S, v = y / S; hv[i] = h.data[i * 4] + (fbm(u, v, n, 5) - 0.5) * hn * 2 + (rnd() - 0.5) * 6; }
    const at = (x, y) => hv[((y + S) % S) * S + ((x + S) % S)];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = y * S + x, u = x / S, v = y / S;
      const blur = (at(x - 4, y) + at(x + 4, y) + at(x, y - 4) + at(x, y + 4) + at(x - 9, y) + at(x + 9, y) + at(x, y - 9) + at(x, y + 9)) / 8;
      let k = 1 + (fbm(u, v, 3, 3) - 0.5) * big * 2 + (fbm(u + 0.3, v, 32, 3) - 0.5) * grain * 2 + clamp((hv[i] - blur) / 60, -1, 0.35) * cav;
      let p = [c.data[i * 4], c.data[i * 4 + 1], c.data[i * 4 + 2]];
      if (tint) { const t = clamp((fbm(u + 0.6, v + 0.2, 4, 4) - 0.45) * 2.4); p = p.map((q, j) => lerp(q, q * tint[j], t)); }
      if (fn) p = fn(p, u, v, hv[i]);
      for (let j = 0; j < 3; j++) c.data[i * 4 + j] = clamp(p[j] * k, 0, 255);
      c.data[i * 4 + 3] = 255; const q = clamp(hv[i], 0, 255); h.data[i * 4] = h.data[i * 4 + 1] = h.data[i * 4 + 2] = q; h.data[i * 4 + 3] = 255;
    }
    L.C.setTransform(1, 0, 0, 1, 0, 0); L.H.setTransform(1, 0, 0, 1, 0, 0); L.C.putImageData(c, 0, 0); L.H.putImageData(h, 0, 0); return L;
  }
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  function masonry(L, rows, joint, shade = 0.1, hj = 95) {
    const rh = 512 / rows; let y = 0;
    for (let r = 0; r < rows; r++) {
      const n = 2 + (r % 2), off = (r % 2 ? 60 : 0) + r * 37 % 90, cuts = []; for (let i = 0; i < n; i++) cuts.push((off + i * 512 / n + R(-22, 22) + 512) % 512); cuts.sort((a, b) => a - b);
      cuts.forEach((x0, i) => { const x1 = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + 512, d = R(-shade, shade), dh = R(-9, 9); for (const o of [0, -512]) { L.C.fillStyle = d > 0 ? `rgba(255,240,210,${d})` : `rgba(60,30,10,${-d})`; L.C.fillRect(x0 + o, y, x1 - x0, rh); L.H.fillStyle = g(150 + dh); L.H.fillRect(x0 + o, y, x1 - x0, rh); L.H.fillStyle = g(hj); L.H.fillRect(x0 + o - 1.5, y, 3, rh); L.C.fillStyle = joint; L.C.fillRect(x0 + o - 1, y, 2, rh); } });
      L.H.fillStyle = g(hj); L.H.fillRect(0, y - 1.5, 512, 3); L.C.fillStyle = joint; L.C.fillRect(0, y - 1, 512, 2); y += rh;
    }
  }
  /* ------------------------------------------------ figures in the canon: head and legs in profile, shoulders frontal */
  function figure(x, y, h, o = {}) {           // feet at (x, y), returns list of [colour role, path2d]
    const P = [], s = h / 18, f = o.flip ? -1 : 1, X = a => x + a * s * f, Y = b => y - b * s;
    const poly = (role, pts, close = true) => { const p = new Path2D(); pts.forEach((q, i) => (i ? (q.length === 4 ? p.quadraticCurveTo(X(q[0]), Y(q[1]), X(q[2]), Y(q[3])) : p.lineTo(X(q[0]), Y(q[1]))) : p.moveTo(X(q[0]), Y(q[1])))); if (close) p.closePath(); P.push([role, p]); };
    const limb = (role, a, b, w0, w1) => { const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l; poly(role, [[a[0] + nx * w0, a[1] + ny * w0], [b[0] + nx * w1, b[1] + ny * w1], [b[0] - nx * w1, b[1] - ny * w1], [a[0] - nx * w0, a[1] - ny * w0]]); const p = new Path2D(); p.arc(X(b[0]), Y(b[1]), w1 * s, 0, 7); P.push([role, p]); };
    const skin = 'skin';
    if (o.dress) { poly('white', [[-1.5, 13], [1.4, 13], [1.2, 10.5], [1.7, 8.6], [1.3, 1.2], [-1.2, 1.2], [-1.6, 8.6], [-1.0, 10.5]]); poly(skin, [[-1, 1.2], [1.9, 0], [-1, 0]]); poly(skin, [[.3, 1.2], [3, 0], [.3, 0]]); } else {
      limb(skin, [-.7, 8.6], [-1.3, 4.6], .85, .55); limb(skin, [-1.3, 4.6], [-1.5, .6], .55, .32); poly(skin, [[-1.9, .9], [-1.2, .9], [.6, .2], [.6, 0], [-1.9, 0]]);
      limb(skin, [.6, 8.6], [1.8, 4.8], .85, .55); limb(skin, [1.8, 4.8], [2.0, .6], .55, .32); poly(skin, [[1.6, .9], [2.3, .9], [4.1, .2], [4.1, 0], [1.6, 0]]);
    }
    poly(skin, [[-2.6, 14.4], [2.6, 14.4], [2.2, 13.2], [1.2, 10.4], [1.1, 9.2], [-1.1, 9.2], [-1.0, 10.4], [-1.9, 13.2]]);
    if (!o.dress) poly('white', [[-1.15, 9.9], [1.15, 9.9], [1.6, 8.3], [3.0, 5.6], [-1.5, 5.8], [-1.5, 8.3]]);
    if (o.dress) poly('white', [[-1.3, 13.4], [1.3, 13.4], [1.1, 9.4], [-1.1, 9.4]]);
    poly('gold', [[-1.2, 10.1], [1.2, 10.1], [1.25, 9.5], [-1.2, 9.5]]); poly('blue', [[-1.9, 14.6], [1.9, 14.6], [1.3, 13.3], [0, 12.9], [-1.3, 13.3]]);
    /* arms */
    if (o.arms === 'adore') { limb(skin, [2.3, 14], [3.6, 12.2], .55, .4); limb(skin, [3.6, 12.2], [5.2, 15.2], .4, .28); limb(skin, [-2.3, 14], [1.2, 11.6], .5, .4); limb(skin, [1.2, 11.6], [4.4, 14.4], .4, .28); }
    else if (o.arms === 'offer') { limb(skin, [2.3, 14], [3.3, 11.6], .55, .4); limb(skin, [3.3, 11.6], [5.8, 12.6], .4, .3); limb(skin, [-2.3, 14], [-1.0, 11.3], .5, .4); limb(skin, [-1.0, 11.3], [5.0, 12.1], .4, .3); poly('gold', [[4.6, 13.0], [7.8, 13.0], [7.4, 12.6], [5.0, 12.6]]); poly('red', [[5.2, 13], [7.2, 13], [6.9, 14.3], [6.2, 14.8], [5.5, 14.3]]); }
    else { limb(skin, [2.3, 14], [4.2, 12.2], .55, .4); limb(skin, [4.2, 12.2], [5.4, 13.4], .4, .3); poly('gold', [[5.3, 17.2], [5.7, 17.2], [5.7, .0], [5.3, 0]]); poly('gold', [[4.6, 17.0], [5.9, 18.0], [6.6, 17.2], [5.7, 16.8]]); limb(skin, [-2.3, 14], [-2.7, 11.2], .5, .4); limb(skin, [-2.7, 11.2], [-2.4, 8.4], .4, .3); poly('gold', [[-2.65, 8.2], [-2.15, 8.2], [-2.2, 6.4], [-2.6, 6.4]]); poly('gold', [[-3.2, 7.7], [-1.6, 7.7], [-1.6, 7.3], [-3.2, 7.3]]); const p = new Path2D(); p.ellipse(X(-2.4), Y(8.9), .45 * s, .75 * s, 0, 0, 7); P.push(['gold', p]); }
    /* head */
    const k = o.head || 'man';
    limb(skin, [0, 14.2], [.1, 15.4], .6, .55);
    if (k === 'man') { poly('black', [[-.9, 18], [.7, 18.1], [1.05, 17.2], [.3, 17], [-.0, 15.8], [-.3, 14.3], [-1.7, 14.3], [-1.6, 16.6]]); poly(skin, [[.1, 17.3], [1.0, 17.3], [1.05, 16.7], [1.5, 16.2], [1.05, 16.0], [1.1, 15.5], [.6, 15.1], [-.1, 15.4]]); }
    else if (k === 'falcon') { poly('blue', [[-1.0, 18], [.6, 18], [.8, 16.6], [-.1, 15.2], [-.3, 14.2], [-1.6, 14.2], [-1.5, 16.6]]); poly(skin, [[.0, 17.9], [.9, 17.6], [2.0, 16.7], [1.75, 16.1], [1.3, 16.5], [.3, 16.0]]); const p = new Path2D(); p.arc(X(-.1), Y(19.2), 1.2 * s, 0, 7); P.push(['red', p]); }
    else if (k === 'jackal') { poly('black', [[-1.2, 17.2], [-.7, 20.4], [-.1, 18.2], [.3, 20.2], [.6, 17.6], [3.0, 16.5], [2.9, 16.0], [.6, 15.7], [0, 14.4], [-1.6, 14.3], [-1.5, 16.4]]); }
    else if (k === 'ibis') { poly('black', [[-1.1, 17.9], [.6, 17.9], [.6, 16.2], [-.1, 15.2], [-.3, 14.2], [-1.6, 14.2], [-1.5, 16.6]]); poly('white', [[-.2, 17.8], [.9, 17.6], [.8, 16.6], [0, 16.5]]); const p = new Path2D(); p.moveTo(X(.8), Y(17.3)); p.quadraticCurveTo(X(3.2), Y(17.2), X(3.8), Y(14.6)); p.quadraticCurveTo(X(2.8), Y(16.5), X(.8), Y(16.7)); P.push(['black', p]); }
    else if (k === 'feather') { poly('black', [[-.9, 18], [.7, 18.1], [1.05, 17.2], [.3, 17], [-.0, 15.8], [-.3, 13.6], [-1.7, 13.6], [-1.6, 16.6]]); poly(skin, [[.1, 17.3], [1.0, 17.3], [1.05, 16.7], [1.5, 16.2], [1.05, 16.0], [1.1, 15.5], [.6, 15.1], [-.1, 15.4]]); poly('white', [[-.6, 18], [-.2, 18], [.1, 20.4], [-.2, 21.6], [-.9, 21.2], [-1, 19.6]]); poly('gold', [[-1.6, 17.6], [1, 17.6], [1, 17.2], [-1.6, 17.2]]); }
    return P;
  }
  const PAINT = { skin: '#a8512a', white: '#efe2c4', gold: '#d99a26', blue: '#1f4f9e', red: '#b13a1e', black: '#1c1714', green: '#2c7a5c' };
  function carve(L, P, paint = null, depth = 92) {
    for (const [, p] of P) { L.H.fillStyle = g(depth); L.H.lineWidth = 5; L.H.strokeStyle = g(depth); L.H.stroke(p); }
    for (const [role, p] of P) { L.H.fillStyle = g(role === 'skin' ? 168 : 182); L.H.fill(p); }
    /* parts of one colour melt together: outline the run first, then fill it */
    for (let i = 0; i < P.length;) {
      let j = i; while (j < P.length && P[j][0] === P[i][0]) j++;
      for (let k = i; k < j; k++) { L.C.lineWidth = paint ? 2.4 : 3; L.C.strokeStyle = paint ? 'rgba(40,18,8,.8)' : 'rgba(84,46,18,.6)'; L.C.stroke(P[k][1]); }
      for (let k = i; k < j; k++) { L.C.fillStyle = paint ? paint[P[i][0]] : '#cda873'; L.C.fill(P[k][1]); }
      i = j;
    }
  }
  const FONT = '"Noto Sans Egyptian Hieroglyphs"';
  function glyphs(L, text, x, y, size, col, vertical = false) {
    for (const [c, kind] of [[L.H, 0], [L.C, 1]]) { c.font = `${size}px ${FONT}`; c.textBaseline = 'middle'; c.textAlign = 'center'; let q = vertical ? y : x; for (const ch of text) { const w = c.measureText(ch).width, m = c.measureText(ch), hh = Math.min(size * 1.15, (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) + size * .16); const px = vertical ? x : q + w / 2, py = vertical ? q + hh / 2 : y, dy = vertical ? (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2 : 0; if (kind) { c.fillStyle = col; c.fillText(ch, px, py + dy); } else { c.fillStyle = g(84); c.fillText(ch, px, py + dy); } q += vertical ? hh : w * 1.06; } }
  }
  const W = { ra: '𓇳𓏤', duat: '𓇼𓏏𓉐', aus: '𓋹𓍑𓋴', osiris: '𓊨𓁹𓀭', maat: '𓌴𓐙𓂝𓏏𓁦', offer: '𓇓𓏏𓊵𓏙', west: '𓋀𓏏𓈉', life: '𓏙𓋹𓆓𓏏𓇿', god: '𓊹𓄤', thoth: '𓅝𓏏𓏭', khepri: '𓆣𓂋𓇋', anubis: '𓇋𓈖𓊪𓅱𓃣', nut: '𓏌𓏏𓇯', sokar: '𓊃𓎡𓂋', horizon: '𓈌𓏏𓉐' };
  const band = (L, y, h, cols, hh = 150) => { const w = 512 / (cols.length * 4); for (let i = 0; i < cols.length * 4; i++) { L.C.fillStyle = cols[i % cols.length]; L.C.fillRect(i * w, y, w - 2, h); } L.C.fillStyle = '#2a1a10'; L.C.fillRect(0, y - 2, 512, 2); L.C.fillRect(0, y + h, 512, 2); L.H.fillStyle = g(hh - 45); L.H.fillRect(0, y - 3, 512, 4); L.H.fillRect(0, y + h - 1, 512, 4); };
  const kheker = (L, y, h, a, b) => { const n = 16, w = 512 / n; for (let i = 0; i < n; i++) { const x = i * w + w / 2; for (const c of [L.C, L.H]) { c.fillStyle = c === L.C ? (i % 2 ? a : b) : g(185); c.beginPath(); c.moveTo(x - w * .32, y + h); c.quadraticCurveTo(x - w * .1, y + h * .6, x - w * .16, y + h * .45); c.quadraticCurveTo(x - w * .42, y + h * .2, x, y); c.quadraticCurveTo(x + w * .42, y + h * .2, x + w * .16, y + h * .45); c.quadraticCurveTo(x + w * .1, y + h * .6, x + w * .32, y + h); c.fill(); } } };
  const out = [];
  let L;
  /* 0 sandstone */ L = layer('#c9a068'); masonry(L, 5, 'rgba(92,56,24,.8)'); out.push(finish(L, { tint: [1.02, .9, .78], hn: 14 }));
  /* 1 sand */ L = layer('#d9b27a'); { const h = L.H.getImageData(0, 0, S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, w = fbm(u, v, 3, 3) * 3.2; const r = Math.sin((v * 11 + w + Math.sin(u * 6.283) * .18) * 6.283); h.data[(y * S + x) * 4] = 140 + r * 20 + r * r * r * 12; } L.H.putImageData(h, 0, 0); } out.push(finish(L, { hn: 10, cav: .45, grain: .16, tint: [1.05, .93, .82] }));
  /* 2 relief wall, bare stone */ L = layer('#cda873'); masonry(L, 4, 'rgba(110,70,34,.35)', .05, 128); for (const y of [30, 40, 470, 480]) { L.H.fillStyle = g(95); L.H.fillRect(0, y, 512, 3); L.C.fillStyle = 'rgba(90,50,20,.5)'; L.C.fillRect(0, y, 512, 1.5); }
  carve(L, figure(78, 462, 330, { arms: 'offer' })); carve(L, figure(238, 462, 330, { arms: 'adore', dress: true })); carve(L, figure(440, 462, 330, { flip: true, head: 'falcon' })); [W.offer, W.osiris].forEach((w, i) => glyphs(L, w, 60 + i * 190, 76, 44, 'rgba(96,52,20,.8)')); glyphs(L, W.life, 330, 60, 34, 'rgba(96,52,20,.8)', true); out.push(finish(L, { tint: [1.03, .9, .78], hn: 10, cav: .75 }));
  /* 3 painted tomb wall */ L = layer('#e6d3a4'); kheker(L, 8, 58, '#1f4f9e', '#b13a1e'); band(L, 72, 14, ['#1f4f9e', '#d99a26', '#b13a1e', '#2c7a5c']); band(L, 476, 26, ['#b13a1e', '#e6d3a4', '#1c1714', '#d99a26']);
  carve(L, figure(70, 462, 300, { arms: 'was', head: 'jackal' }), PAINT, 118); carve(L, figure(236, 462, 300, { arms: 'adore', dress: true, head: 'feather' }), PAINT, 118); carve(L, figure(440, 462, 300, { flip: true, arms: 'was', head: 'ibis' }), PAINT, 118); glyphs(L, W.anubis, 24, 112, 34, '#1c1714'); glyphs(L, W.maat, 196, 112, 34, '#1c1714'); glyphs(L, W.thoth, 400, 112, 36, '#1c1714'); out.push(finish(L, { hn: 8, cav: .5, grain: .08, tint: [.96, .88, .76] }));
  /* 4 granite */ L = layer('#7d5247'); masonry(L, 3, 'rgba(30,16,12,.9)', .06, 100); out.push(finish(L, { hn: 6, grain: .1, fn: (p, u, v) => { const s = vn(u, v, 128), t = vn(u + .4, v, 96); return s > .72 ? p.map(q => q * .45) : t > .74 ? [p[0] * 1.35, p[1] * 1.3, p[2] * 1.28] : p; } }));
  /* 5 alabaster and salt */ L = layer('#e9dfcd'); masonry(L, 3, 'rgba(150,120,90,.6)', .04, 118); out.push(finish(L, { hn: 8, grain: .05, cav: .35, fn: (p, u, v) => { const w = Math.sin((u * 2 + v * 5 + fbm(u, v, 3, 4) * 5) * 6.283); return w > .55 ? [p[0], p[1] * .93, p[2] * .84] : p; } }));
  /* 6 black basalt, gold seams */ L = layer('#2a2b33'); for (const c of [L.C, L.H]) { for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { c.fillStyle = c === L.C ? ((i + j) % 2 ? '#25262e' : '#30323c') : g(150 + ((i * 3 + j) % 4) * 4); c.fillRect(i * 128, j * 128, 128, 128); } c.fillStyle = c === L.C ? '#b8842e' : g(105); for (let i = 0; i < 4; i++) { c.fillRect(i * 128 - 2, 0, 4, 512); c.fillRect(0, i * 128 - 2, 512, 4); } } out.push(finish(L, { hn: 5, grain: .12, cav: .3 }));
  /* 7 planks */ L = layer('#8c5c30'); for (let i = 0; i < 8; i++) { L.C.fillStyle = `rgba(${i % 2 ? '255,210,150' : '40,20,5'},${R(.04, .16)})`; L.C.fillRect(0, i * 64, 512, 64); L.C.fillStyle = 'rgba(25,12,4,.9)'; L.C.fillRect(0, i * 64 - 1.5, 512, 3); L.H.fillStyle = g(70); L.H.fillRect(0, i * 64 - 2.5, 512, 5); for (const x of [40 + i * 53 % 300, 300 + i * 91 % 200]) { L.C.beginPath(); L.C.arc(x, i * 64 + 14, 4, 0, 7); L.C.arc(x, i * 64 + 50, 4, 0, 7); L.C.fillStyle = '#3a2412'; L.C.fill(); } } out.push(finish(L, { hn: 6, grain: .08, fn: (p, u, v) => { const w = .86 + .28 * vn(u * .25, v, 128) * (.7 + .6 * vn(u, v, 24)); return p.map(q => q * w); } }));
  /* 8 star ceiling */ L = layer('#173a78'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = i * 64 + 32, y = j * 64 + 32; for (const c of [L.C, L.H]) { c.strokeStyle = c === L.C ? '#e8b444' : g(188); c.lineWidth = 6; c.lineCap = 'round'; c.beginPath(); for (let k = 0; k < 5; k++) { const a = k * 1.2566 - 1.571; c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 21, y + Math.sin(a) * 21); } c.stroke(); } L.C.fillStyle = '#b13a1e'; L.C.beginPath(); L.C.arc(x, y, 4, 0, 7); L.C.fill(); } out.push(finish(L, { hn: 7, grain: .1, tint: [.8, .85, .95] }));
  /* 9 gold leaf over carved panels */ L = layer('#d99a2e'); for (let i = 0; i < 4; i++) { for (const c of [L.C, L.H]) { c.fillStyle = c === L.C ? 'rgba(120,64,10,.55)' : g(90); c.fillRect(i * 128, 0, 5, 512); c.fillRect(0, i * 128, 512, 5); } } [[W.aus, 0], [W.ra, 1], [W.life, 2], [W.khepri, 3]].forEach(([w, i]) => { for (let j = 0; j < 2; j++) glyphs(L, w, 64 + i * 128, 20 + j * 256, i === 2 ? 40 : 54, 'rgba(110,52,8,.85)', true); }); out.push(finish(L, { hn: 8, grain: .1, cav: .7, tint: [1, .88, .7] }));
  /* 10 mud brick */ L = layer('#9c6b42'); for (let r = 0; r < 16; r++) for (let i = -1; i < 6; i++) { const x = i * 96 + (r % 2) * 48, y = r * 32, d = R(-.16, .16); L.C.fillStyle = d > 0 ? `rgba(255,225,180,${d})` : `rgba(40,18,4,${-d})`; L.C.fillRect(x + 3, y + 3, 90, 26); L.H.fillStyle = g(150 + d * 80); rr(L.H, x + 3, y + 3, 90, 26, 6); L.C.strokeStyle = 'rgba(66,38,18,.8)'; L.C.lineWidth = 4; L.C.strokeRect(x, y, 96, 32); L.H.strokeStyle = g(95); L.H.lineWidth = 5; L.H.strokeRect(x, y, 96, 32); } out.push(finish(L, { hn: 16, grain: .2 }));
  /* 11 cliff */ L = layer('#c08a55'); { const h = L.H.getImageData(0, 0, S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, w = v * 9 + fbm(u, v, 4, 4) * 2.2, f = w - Math.floor(w); h.data[(y * S + x) * 4] = 90 + (f < .82 ? f * 70 : (1 - f) * 320) + (Math.abs(fbm(u, v, 6, 4) - .5) < .02 ? -40 : 0); } L.H.putImageData(h, 0, 0); } out.push(finish(L, { hn: 26, cav: .8, big: .25, tint: [1.05, .82, .7] }));
  /* 12 faience tiles */ L = layer('#0d3f45'); for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const d = R(-.2, .2), q = hx((i + j) % 7 === 3 ? '#d99a2e' : (i * 3 + j) % 5 === 0 ? '#1f4f9e' : '#2c9a92'); L.C.fillStyle = `rgb(${q.map(v => clamp(v * (1 + d), 0, 255) | 0)})`; rr(L.C, i * 64 + 3, j * 64 + 3, 58, 58, 7); L.H.fillStyle = g(176 + d * 50); rr(L.H, i * 64 + 3, j * 64 + 3, 58, 58, 9); } L.H.globalAlpha = 1; out.push(finish(L, { hn: 5, grain: .06, cav: .6 }));
  /* 13 written wall: columns of short real words */ L = layer('#ead9b0'); { const cols = [W.offer, W.duat, W.thoth, W.life, W.maat, W.horizon, W.aus, W.west]; for (let i = 0; i < 8; i++) { L.C.fillStyle = 'rgba(60,30,14,.8)'; L.C.fillRect(i * 64, 0, 2.5, 512); L.H.fillStyle = g(110); L.H.fillRect(i * 64, 0, 3, 512); let y = 14, k = i; while (y < 440) { const w = cols[k++ % 8]; glyphs(L, w, i * 64 + 33, y, 36, i % 3 === 1 && k % 2 ? '#a5361c' : '#241812', true); y += [...w].length * 36 + 14; } } } out.push(finish(L, { hn: 7, grain: .08, cav: .45, tint: [.95, .86, .72] }));
  /* 14 cavern */ L = layer('#6b5566'); { const h = L.H.getImageData(0, 0, S, S); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, a = Math.abs(fbm(u, v, 5, 4) - .5), b = Math.abs(fbm(u + .5, v + .3, 9, 3) - .5); h.data[(y * S + x) * 4] = 190 - Math.exp(-a * 34) * 90 - Math.exp(-b * 40) * 40; } L.H.putImageData(h, 0, 0); } out.push(finish(L, { hn: 24, cav: .85, big: .25, tint: [.8, .85, 1.1] }));
  /* 15 marsh earth and grass */ L = layer('#5d5a2c'); { const N = 2600; for (let i = 0; i < N; i++) { const x = R(0, 512), y = R(0, 512), a = R(0, 6.28), l = R(6, 20), t = rnd(); for (const [ox, oy] of [[0, 0], [512, 0], [-512, 0], [0, 512], [0, -512]]) { if (x + ox < -20 || x + ox > 532 || y + oy < -20 || y + oy > 532) continue; L.C.strokeStyle = `rgb(${lerp(58, 150, t) | 0},${lerp(80, 142, t) | 0},${lerp(26, 60, t) | 0})`; L.C.lineWidth = 1.8; L.C.beginPath(); L.C.moveTo(x + ox, y + oy); L.C.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); L.C.stroke(); L.H.strokeStyle = g(130 + t * 70); L.H.lineWidth = 2; L.H.beginPath(); L.H.moveTo(x + ox, y + oy); L.H.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); L.H.stroke(); } } } out.push(finish(L, { hn: 22, big: .3, grain: .12, fn: (p, u, v) => { const t = clamp((fbm(u, v, 4, 4) - .5) * 5); return [lerp(p[0], 92, t), lerp(p[1], 66, t), lerp(p[2], 38, t)]; } }));
  const A = document.createElement('canvas'), B = document.createElement('canvas'); A.width = A.height = B.width = B.height = S * 4;
  out.forEach((l, i) => { A.getContext('2d').drawImage(l.C.canvas, (i % 4) * S, Math.floor(i / 4) * S); B.getContext('2d').drawImage(l.H.canvas, (i % 4) * S, Math.floor(i / 4) * S); });
  return { n: out.length, color: A.toDataURL('image/webp', 0.8), height: B.toDataURL('image/webp', 0.62), png: A.toDataURL('image/png') };
}
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent('<p style="font-family:\'Noto Sans Egyptian Hieroglyphs\'">𓇳𓏤</p>');
const r = await page.evaluate(draw, Number(process.env.SIZE || 512));
await browser.close();
const buf = u => Buffer.from(u.split(',')[1], 'base64');
fs.mkdirSync(path.join(ROOT, 'assets/tex'), { recursive: true });
for (const k of ['color', 'height']) { const b = buf(r[k]); fs.writeFileSync(path.join(ROOT, `assets/tex/${k}.webp`), b); console.log(`${k}.webp ${(b.length / 1024).toFixed(0)} KB, ${r.n} layers`); }
if (process.argv[2]) fs.writeFileSync(process.argv[2], buf(r.png));

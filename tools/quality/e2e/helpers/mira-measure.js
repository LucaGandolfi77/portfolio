/*
 * mira-measure.js — anchoring measurements for the MIRA tests, evaluated in
 * the page. Needs only the fake camera (window.__cam) and the overlay canvas,
 * so the same code measures any MIRA version.
 *
 * window.__measure.moments()  alpha moments of #fxCanvas in CSS px:
 *                             { n, cx, cy, angle, elong }
 * window.__measure.truth(i)   ground truth of face i on screen:
 *                             { x, y, angle, scale } (tile centre, roll as
 *                             seen on screen, face size in px)
 */
(() => {
  function layout() {
    const video = document.querySelector('#camera');
    const VW = video.videoWidth || 1, VH = video.videoHeight || 1;
    const zoom = Number(getComputedStyle(document.documentElement).getPropertyValue('--zoom')) || 1;
    const k = Math.max(innerWidth / VW, innerHeight / VH) * zoom;
    const drawW = VW * k, drawH = VH * k;
    const mirrored = video.classList.contains('mirrored');
    return { VW, VH, drawW, drawH, offX: (innerWidth - drawW) / 2, offY: (innerHeight - drawH) / 2, mirrored };
  }
  function toScreen(p, L) {
    const u = p.x / L.VW, v = p.y / L.VH;
    return { x: L.offX + (L.mirrored ? 1 - u : u) * L.drawW, y: L.offY + v * L.drawH };
  }
  window.__measure = {
    layout,
    truth(i = 0) {
      const L = layout();
      const cam = window.__cam.get();
      const f = cam.faces[i];
      const c = toScreen({ x: f.x * cam.width, y: f.y * cam.height }, L);
      return { x: c.x, y: c.y, angle: L.mirrored ? -(f.roll || 0) : (f.roll || 0), scale: f.s * cam.height * (L.drawH / L.VH), mirrored: L.mirrored };
    },
    /** Map a camera-tile point (u, v in -0.5..0.5) of face i to the screen. */
    tileToScreen(u, v, i = 0) { return toScreen(window.__cam.toFrame(u, v, i), layout()); },
    moments(selector = '#fxCanvas', threshold = 24) {
      const canvas = document.querySelector(selector);
      const ctx = canvas.getContext('2d');
      const { width: w, height: h } = canvas;
      const data = ctx.getImageData(0, 0, w, h).data;
      const k = w / innerWidth;
      let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0, sxy = 0;
      const step = 2;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const a = data[(y * w + x) * 4 + 3];
          if (a < threshold) continue;
          const X = x / k, Y = y / k;
          n += 1; sx += X; sy += Y; sxx += X * X; syy += Y * Y; sxy += X * Y;
        }
      }
      if (!n) return { n: 0 };
      const cx = sx / n, cy = sy / n;
      const a = sxx / n - cx * cx, b = sxy / n - cx * cy, c = syy / n - cy * cy;
      const angle = 0.5 * Math.atan2(2 * b, a - c);
      const d = Math.sqrt(((a - c) / 2) ** 2 + b * b);
      const l1 = (a + c) / 2 + d, l2 = Math.max(1e-6, (a + c) / 2 - d);
      return { n: n * step * step / (k * k), cx, cy, angle, elong: Math.sqrt(l1 / l2), spread: Math.sqrt(l1 + l2) };
    }
  };
})();

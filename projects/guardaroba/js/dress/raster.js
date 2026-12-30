/* Small software rasteriser: textured triangles into RGBA buffers. No DOM, same result everywhere, testable in Node. */

export const image = (w, h) => ({ w, h, d: new Uint8ClampedArray(w * h * 4) });

/** Bilinear sample with premultiplied weights, so transparent pixels never bleed their colour. */
function sample(s, x, y, out) {
  x -= 0.5; y -= 0.5; let x0 = Math.floor(x), y0 = Math.floor(y); const fx = x - x0, fy = y - y0; let r = 0, g = 0, b = 0, a = 0;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const px = x0 + i, py = y0 + j; if (px < 0 || py < 0 || px >= s.w || py >= s.h) continue;
    const o = (py * s.w + px) * 4, w = (i ? fx : 1 - fx) * (j ? fy : 1 - fy) * s.d[o + 3];
    r += s.d[o] * w; g += s.d[o + 1] * w; b += s.d[o + 2] * w; a += w;
  }
  if (a > 0) { out[0] = r / a; out[1] = g / a; out[2] = b / a; } out[3] = a;
}

/**
 * Draw a grid of vertices {x,y,u,v,k}: rows × cols, (x,y) in target pixels, (u,v) in texture pixels, k = shade factor.
 * Later cells overwrite only where they are more opaque, so overlapping cells of one strip never show a seam.
 */
export function drawGrid(dst, tex, P, rows, cols) {
  const c = [0, 0, 0, 0];
  const tri = (a, b, e) => {
    const area = (b.x - a.x) * (e.y - a.y) - (e.x - a.x) * (b.y - a.y); if (Math.abs(area) < 1e-6) return;
    const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x, e.x) - 0.5)), x1 = Math.min(dst.w - 1, Math.ceil(Math.max(a.x, b.x, e.x))), y0 = Math.max(0, Math.floor(Math.min(a.y, b.y, e.y) - 0.5)), y1 = Math.min(dst.h - 1, Math.ceil(Math.max(a.y, b.y, e.y))), inv = 1 / area;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const px = x + 0.5, py = y + 0.5, w1 = ((px - a.x) * (e.y - a.y) - (e.x - a.x) * (py - a.y)) * inv, w2 = ((b.x - a.x) * (py - a.y) - (px - a.x) * (b.y - a.y)) * inv, w0 = 1 - w1 - w2;
      if (w0 < -0.001 || w1 < -0.001 || w2 < -0.001) continue;
      sample(tex, a.u * w0 + b.u * w1 + e.u * w2, a.v * w0 + b.v * w1 + e.v * w2, c); if (c[3] <= 0.5) continue;
      const o = (y * dst.w + x) * 4; if (c[3] < dst.d[o + 3]) continue;
      const k = a.k * w0 + b.k * w1 + e.k * w2; dst.d[o] = c[0] * k; dst.d[o + 1] = c[1] * k; dst.d[o + 2] = c[2] * k; dst.d[o + 3] = c[3];
    }
  };
  for (let r = 0; r < rows - 1; r++) for (let q = 0; q < cols - 1; q++) { const i = r * cols + q; tri(P[i], P[i + 1], P[i + cols + 1]); tri(P[i], P[i + cols + 1], P[i + cols]); }
  return dst;
}

/** Source-over of `src` on `dst`, same size. */
export function over(dst, src) {
  const a = dst.d, b = src.d;
  for (let i = 0; i < b.length; i += 4) {
    const sa = b[i + 3]; if (!sa) continue; if (sa === 255 || !a[i + 3]) { a[i] = b[i]; a[i + 1] = b[i + 1]; a[i + 2] = b[i + 2]; a[i + 3] = sa; continue; }
    const s = sa / 255, d = (a[i + 3] / 255) * (1 - s), t = s + d; for (let c = 0; c < 3; c++) a[i + c] = (b[i + c] * s + a[i + c] * d) / t; a[i + 3] = t * 255;
  }
  return dst;
}

/** Blurred, shifted alpha of `src`, used as a contact shadow; darkens `dst` only where dst is already painted. */
export function castShadow(dst, src, dx, dy, r, strength) {
  const { w, h } = src, q = 2, sw = Math.ceil(w / q), sh = Math.ceil(h / q); let a = new Float32Array(sw * sh), b = new Float32Array(sw * sh);
  for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) a[y * sw + x] = src.d[(Math.min(h - 1, y * q) * w + Math.min(w - 1, x * q)) * 4 + 3] / 255;
  const R = Math.max(1, Math.round(r / q));
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < sh; y++) { let s = 0; for (let x = -R; x < sw; x++) { if (x + R < sw) s += a[y * sw + x + R]; if (x - R - 1 >= 0) s -= a[y * sw + x - R - 1]; if (x >= 0) b[y * sw + x] = s / (2 * R + 1); } }
    for (let x = 0; x < sw; x++) { let s = 0; for (let y = -R; y < sh; y++) { if (y + R < sh) s += b[(y + R) * sw + x]; if (y - R - 1 >= 0) s -= b[(y - R - 1) * sw + x]; if (y >= 0) a[y * sw + x] = s / (2 * R + 1); } }
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; if (!dst.d[o + 3]) continue; const X = Math.round((x - dx) / q), Y = Math.round((y - dy) / q); if (X < 0 || Y < 0 || X >= sw || Y >= sh) continue;
    const k = 1 - strength * a[Y * sw + X]; if (k > 0.999) continue; dst.d[o] *= k; dst.d[o + 1] *= k; dst.d[o + 2] *= k * 1.0;
  }
}

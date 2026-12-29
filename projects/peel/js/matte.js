/*
 * Peel — pure matte and image-math helpers.
 * No DOM, no dependencies: everything here runs in Node for tests and in the
 * browser (main thread and worker) for the actual cutout pipeline.
 */

export const clamp = (value, min = 0, max = 1) => (value < min ? min : value > max ? max : value);

export function smoothstep(edge0, edge1, value) {
  if (edge0 === edge1) return value < edge0 ? 0 : 1;
  const t = clamp((value - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Model input dimensions: shortest edge around `shortest`, both edges
 * multiples of `divisor` (MODNet's graph pads/needs multiples of 32).
 */
export function targetDimensions(width, height, shortest = 512, divisor = 32) {
  if (!(width > 0) || !(height > 0)) throw new Error('Invalid image dimensions');
  const scale = shortest / Math.min(width, height);
  const snap = (side) => Math.max(divisor, Math.round((side * scale) / divisor) * divisor);
  return { width: snap(width), height: snap(height) };
}

/** Working (export) dimensions: same aspect ratio, long edge capped. */
export function fitLongEdge(width, height, maxLongEdge) {
  if (!(width > 0) || !(height > 0)) throw new Error('Invalid image dimensions');
  const scale = Math.min(1, maxLongEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
    scale
  };
}

/** Area-average resample of RGBA pixels (box filter) to the model input size. */
export function resizeRgbaBox(rgba, sw, sh, dw, dh) {
  if (!(sw > 0 && sh > 0 && dw > 0 && dh > 0)) throw new Error('Invalid resize');
  if (sw === dw && sh === dh) return new Uint8ClampedArray(rgba);
  const out = new Uint8ClampedArray(dw * dh * 4);
  const x0s = new Int32Array(dw);
  const x1s = new Int32Array(dw);
  const y0s = new Int32Array(dh);
  const y1s = new Int32Array(dh);
  for (let x = 0; x < dw; x++) {
    x0s[x] = Math.floor((x * sw) / dw);
    x1s[x] = Math.max(x0s[x] + 1, Math.min(sw, Math.ceil(((x + 1) * sw) / dw)));
  }
  for (let y = 0; y < dh; y++) {
    y0s[y] = Math.floor((y * sh) / dh);
    y1s[y] = Math.max(y0s[y] + 1, Math.min(sh, Math.ceil(((y + 1) * sh) / dh)));
  }
  for (let y = 0; y < dh; y++) {
    const sy0 = y0s[y];
    const sy1 = y1s[y];
    for (let x = 0; x < dw; x++) {
      const sx0 = x0s[x];
      const sx1 = x1s[x];
      let r = 0, g = 0, b = 0, a = 0, count = 0;
      for (let sy = sy0; sy < sy1; sy++) {
        let i = (sy * sw + sx0) * 4;
        for (let sx = sx0; sx < sx1; sx++, i += 4) {
          r += rgba[i];
          g += rgba[i + 1];
          b += rgba[i + 2];
          a += rgba[i + 3];
          count++;
        }
      }
      const o = (y * dw + x) * 4;
      const inv = 1 / count;
      out[o] = Math.round(r * inv);
      out[o + 1] = Math.round(g * inv);
      out[o + 2] = Math.round(b * inv);
      out[o + 3] = Math.round(a * inv);
    }
  }
  return out;
}

/** RGBA Uint8ClampedArray -> Float32 NCHW, normalized with mean 0.5 / std 0.5. */
export function rgbaToNchw(rgba, width, height) {
  const plane = width * height;
  const out = new Float32Array(plane * 3);
  for (let i = 0, p = 0; i < rgba.length; i += 4, p++) {
    out[p] = (rgba[i] / 255 - 0.5) / 0.5;
    out[plane + p] = (rgba[i + 1] / 255 - 0.5) / 0.5;
    out[2 * plane + p] = (rgba[i + 2] / 255 - 0.5) / 0.5;
  }
  return out;
}

/** Convert a raw 0..1 matte into an 8-bit alpha map with cleanable tails. */
export function matteToAlpha(matte, { lo = 0.035, hi = 0.965 } = {}) {
  const span = Math.max(1e-6, hi - lo);
  const out = new Uint8ClampedArray(matte.length);
  for (let i = 0; i < matte.length; i++) {
    out[i] = Math.round(clamp((matte[i] - lo) / span) * 255);
  }
  return out;
}

/** Bilinear resample of a single-channel alpha map. */
export function resizeAlphaBilinear(src, sw, sh, dw, dh) {
  if (!(sw > 0 && sh > 0 && dw > 0 && dh > 0)) throw new Error('Invalid resize');
  const out = new Uint8ClampedArray(dw * dh);
  const xRatio = sw / dw;
  const yRatio = sh / dh;
  const x0s = new Int32Array(dw);
  const x1s = new Int32Array(dw);
  const xfs = new Float32Array(dw);
  for (let x = 0; x < dw; x++) {
    const fx = Math.min(sw - 1, Math.max(0, (x + 0.5) * xRatio - 0.5));
    const x0 = Math.floor(fx);
    x0s[x] = x0;
    x1s[x] = Math.min(sw - 1, x0 + 1);
    xfs[x] = fx - x0;
  }
  for (let y = 0; y < dh; y++) {
    const fy = Math.min(sh - 1, Math.max(0, (y + 0.5) * yRatio - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(sh - 1, y0 + 1);
    const wy = fy - y0;
    const row0 = y0 * sw;
    const row1 = y1 * sw;
    const dest = y * dw;
    for (let x = 0; x < dw; x++) {
      const x0 = x0s[x];
      const x1 = x1s[x];
      const wx = xfs[x];
      const a = src[row0 + x0] * (1 - wx) + src[row0 + x1] * wx;
      const b = src[row1 + x0] * (1 - wx) + src[row1 + x1] * wx;
      out[dest + x] = a * (1 - wy) + b * wy;
    }
  }
  return out;
}

/** Perceptual brightness (sRGB luma) as Float32 0..1, used as guide image. */
export function lumaGuide(rgba, pixelCount) {
  const out = new Float32Array(pixelCount);
  for (let i = 0, p = 0; p < pixelCount; i += 4, p++) {
    out[p] = (0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2]) / 255;
  }
  return out;
}

/** Align alpha edges with the photo's real edges (fast guided filter, He & Sun). */
export function guidedFilter(guide, p, width, height, { radius = 8, eps = 0.0025, subsample = 4, strength = 0.85 } = {}) {
  const n = width * height;
  if (guide.length !== n || p.length !== n) throw new Error('Guided filter size mismatch');
  const factor = Math.max(1, Math.round(subsample));
  const lw = Math.max(1, Math.ceil(width / factor));
  const lh = Math.max(1, Math.ceil(height / factor));
  const lowGuide = new Float32Array(lw * lh);
  const lowP = new Float32Array(lw * lh);
  const counts = new Float32Array(lw * lh);
  for (let y = 0; y < height; y++) {
    const ly = Math.min(lh - 1, Math.floor(y / factor));
    for (let x = 0; x < width; x++) {
      const lx = Math.min(lw - 1, Math.floor(x / factor));
      const li = ly * lw + lx;
      const i = y * width + x;
      lowGuide[li] += guide[i];
      lowP[li] += p[i];
      counts[li] += 1;
    }
  }
  for (let i = 0; i < lw * lh; i++) {
    const inv = counts[i] ? 1 / counts[i] : 0;
    lowGuide[i] *= inv;
    lowP[i] *= inv;
  }

  const r = Math.max(1, Math.round(radius / factor));
  const box = (arr) => boxMean(arr, lw, lh, r).mean;
  const meanI = box(lowGuide);
  const meanP = box(lowP);
  const corrI = box(lowGuide.map((v) => v * v));
  const corrIp = box(lowGuide.map((v, i) => v * lowP[i]));
  const a = new Float32Array(lw * lh);
  const b = new Float32Array(lw * lh);
  for (let i = 0; i < a.length; i++) {
    const varI = Math.max(0, corrI[i] - meanI[i] * meanI[i]);
    const covIp = corrIp[i] - meanI[i] * meanP[i];
    a[i] = covIp / (varI + eps);
    b[i] = meanP[i] - a[i] * meanI[i];
  }
  const meanA = box(a);
  const meanB = box(b);
  const out = new Float32Array(n);
  for (let y = 0; y < height; y++) {
    const fy = Math.min(lh - 1, Math.max(0, (y + 0.5) / factor - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(lh - 1, y0 + 1);
    const wy = fy - y0;
    for (let x = 0; x < width; x++) {
      const fx = Math.min(lw - 1, Math.max(0, (x + 0.5) / factor - 0.5));
      const x0 = Math.floor(fx);
      const x1 = Math.min(lw - 1, x0 + 1);
      const wx = fx - x0;
      const i00 = y0 * lw + x0;
      const i01 = y0 * lw + x1;
      const i10 = y1 * lw + x0;
      const i11 = y1 * lw + x1;
      const aVal = (meanA[i00] * (1 - wx) + meanA[i01] * wx) * (1 - wy) + (meanA[i10] * (1 - wx) + meanA[i11] * wx) * wy;
      const bVal = (meanB[i00] * (1 - wx) + meanB[i01] * wx) * (1 - wy) + (meanB[i10] * (1 - wx) + meanB[i11] * wx) * wy;
      const i = y * width + x;
      const q = clamp(aVal * guide[i] + bVal);
      out[i] = clamp(p[i] + (q - p[i]) * strength);
    }
  }
  return out;
}

/** Box mean with renormalised borders (window truncated at the image edge). */
export function boxMean(src, width, height, r) {
  const n = width * height;
  const temp = new Float32Array(n);
  const out = new Float32Array(n);
  const prefix = new Float64Array(Math.max(width, height) + 1);

  for (let y = 0; y < height; y++) {
    const row = y * width;
    prefix[0] = 0;
    for (let x = 0; x < width; x++) prefix[x + 1] = prefix[x] + src[row + x];
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - r);
      const right = Math.min(width - 1, x + r);
      temp[row + x] = (prefix[right + 1] - prefix[left]) / (right - left + 1);
    }
  }
  for (let x = 0; x < width; x++) {
    prefix[0] = 0;
    for (let y = 0; y < height; y++) prefix[y + 1] = prefix[y] + temp[y * width + x];
    for (let y = 0; y < height; y++) {
      const top = Math.max(0, y - r);
      const bottom = Math.min(height - 1, y + r);
      out[y * width + x] = (prefix[bottom + 1] - prefix[top]) / (bottom - top + 1);
    }
  }
  return { mean: out, temp };
}

/**
 * Remove the old background's colour from semi-transparent pixels. Each edge
 * pixel borrows colour from the nearest fully opaque pixels in 8 directions,
 * so hair and shoulders keep clean colours over any new backdrop.
 * Modifies `rgba` in place and returns it.
 */
export function decontaminateRgba(rgba, alpha, width, height, { opaque = 240, reach = null } = {}) {
  const minSide = Math.min(width, height);
  const maxReach = reach || Math.max(6, Math.round(minSide * 0.006));
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = y * width + x;
      const a = alpha[idx];
      if (a >= opaque || a === 0) continue;
      let sumR = 0, sumG = 0, sumB = 0, hits = 0;
      for (let d = 0; d < dirs.length; d++) {
        const dx = dirs[d][0];
        const dy = dirs[d][1];
        const reach = dx !== 0 && dy !== 0 ? Math.ceil(maxReach * 0.7) : maxReach;
        for (let step = 1; step <= reach; step++) {
          const nx = x + dx * step;
          const ny = y + dy * step;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) break;
          const ni = ny * width + nx;
          if (alpha[ni] >= opaque) {
            const c = ni * 4;
            sumR += rgba[c];
            sumG += rgba[c + 1];
            sumB += rgba[c + 2];
            hits++;
            break;
          }
        }
      }
      if (!hits) continue;
      const o = idx * 4;
      const inner = smoothstep(0.72, 0.98, a / 255);
      const mix = 1 - inner;
      rgba[o] = Math.round(rgba[o] * (1 - mix) + (sumR / hits) * mix);
      rgba[o + 1] = Math.round(rgba[o + 1] * (1 - mix) + (sumG / hits) * mix);
      rgba[o + 2] = Math.round(rgba[o + 2] * (1 - mix) + (sumB / hits) * mix);
    }
  }
  return rgba;
}

/** Separable sliding maximum (monotonic deque), O(N). */
function maxFilter1D(src, width, height, r, horizontal) {
  const out = new Uint8Array(src.length);
  const len = horizontal ? width : height;
  const lines = horizontal ? height : width;
  const deque = new Int32Array(len);
  for (let line = 0; line < lines; line++) {
    let head = 0, tail = 0;
    let next = 0;
    for (let pos = 0; pos < len; pos++) {
      const reach = Math.min(len - 1, pos + r);
      while (next <= reach) {
        const idx = horizontal ? line * width + next : next * width + line;
        const val = src[idx];
        while (tail > head) {
          const backPos = deque[tail - 1];
          const backIdx = horizontal ? line * width + backPos : backPos * width + line;
          if (src[backIdx] > val) break;
          tail--;
        }
        deque[tail++] = next;
        next++;
      }
      const left = pos - r;
      while (deque[head] < left) head++;
      const bestPos = deque[head];
      out[horizontal ? line * width + pos : pos * width + line] = src[horizontal ? line * width + bestPos : bestPos * width + line];
    }
  }
  return out;
}

/**
 * White sticker outline around the subject: dilate the silhouette with a
 * rounded footprint, then soften the rim. Returns 8-bit alpha.
 */
export function stickerOutline(alpha, width, height, radius) {
  const r = Math.max(1, Math.round(radius));
  const n = width * height;
  const binary = new Uint8Array(n);
  for (let i = 0; i < n; i++) binary[i] = alpha[i] >= 112 ? 255 : 0;
  const horizontal = maxFilter1D(binary, width, height, r, true);
  const dilated = maxFilter1D(horizontal, width, height, r, false);
  const floatMask = new Float32Array(n);
  for (let i = 0; i < n; i++) floatMask[i] = dilated[i] / 255;
  const blurRadius = Math.max(1, Math.round(r * 0.32));
  const { mean } = boxMean(floatMask, width, height, blurRadius);
  const out = new Uint8ClampedArray(n);
  for (let i = 0; i < n; i++) out[i] = Math.round(clamp(mean[i]) * 255);
  return out;
}

/** Default outline radius for a given image size. */
export function outlineRadius(width, height) {
  return Math.max(4, Math.round(Math.min(width, height) * 0.018));
}

/**
 * Build an RGBA cutout buffer from decontaminated RGB + an alpha map.
 * Writes into `target` when supplied (reused for exports and previews).
 */
export function applyAlphaToRgba(rgbRgba, alpha, target = new Uint8ClampedArray(rgbRgba.length)) {
  for (let i = 0, p = 0; i < alpha.length; i++, p += 4) {
    target[p] = rgbRgba[p];
    target[p + 1] = rgbRgba[p + 1];
    target[p + 2] = rgbRgba[p + 2];
    target[p + 3] = alpha[i];
  }
  return target;
}

/** Share of pixels that are meaningfully foreground (0..1), for sanity checks. */
export function coverage(alpha) {
  if (!alpha.length) return 0;
  let sum = 0;
  for (let i = 0; i < alpha.length; i++) if (alpha[i] > 24) sum++;
  return sum / alpha.length;
}

/** Tiny pure distance helper used by tests and the refine brush. */
export function brushDab(alpha, width, height, cx, cy, radius, mode, strength = 1) {
  const r = Math.max(0.5, radius);
  const x0 = Math.max(0, Math.floor(cx - r));
  const y0 = Math.max(0, Math.floor(cy - r));
  const x1 = Math.min(width - 1, Math.ceil(cx + r));
  const y1 = Math.min(height - 1, Math.ceil(cy + r));
  const r2 = r * r;
  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const t = (1 - Math.sqrt(d2) / r) * strength;
      // A soft core: full effect inside ~55% of the radius, feathered rim.
      const w = smoothstep(0, 0.55, t);
      const i = y * width + x;
      if (mode === 'erase') alpha[i] = Math.round(alpha[i] * (1 - w));
      else alpha[i] = Math.round(alpha[i] + (255 - alpha[i]) * w);
    }
  }
}

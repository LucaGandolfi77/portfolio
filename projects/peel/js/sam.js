/*
 * Peel — pure helpers for the "Tap" module (MobileSAM).
 * Promptable segmentation: one tap gives three candidate masks; we keep the
 * best-scoring plausible object, crop the padding and turn it into alpha for
 * the same guided-filter / decontamination pipeline used by MODNet.
 */

export const SAM_SIZE = 1024;
export const SAM_MASK_SIZE = 256;
export const SAM_MEAN = [0.485, 0.456, 0.406];
export const SAM_STD = [0.229, 0.224, 0.225];

/** Dimensions after MobileSAM's longest-edge-1024 resize (floored like HF). */
export function samInputDimensions(width, height, target = SAM_SIZE) {
  if (!(width > 0 && height > 0)) throw new Error('Invalid image dimensions');
  const scale = target / Math.max(width, height);
  return {
    width: Math.max(1, Math.floor(width * scale)),
    height: Math.max(1, Math.floor(height * scale))
  };
}

/**
 * Resized RGBA (rw x rh) -> normalized NCHW Float32 at 1024x1024.
 * The resized image sits top-left; the rest is zero padding after normalization,
 * matching the Hugging Face SAM image processor (pad after normalize).
 */
export function rgbaToSamNchw(rgba, rw, rh, target = SAM_SIZE) {
  if (!(rw > 0 && rh > 0 && rw <= target && rh <= target)) throw new Error('Invalid SAM input size');
  if (rgba.length < rw * rh * 4) throw new Error('RGBA buffer too small');
  const plane = target * target;
  const out = new Float32Array(plane * 3);
  for (let y = 0; y < rh; y++) {
    const dstRow = y * target;
    const srcRow = y * rw * 4;
    for (let x = 0; x < rw; x++) {
      const si = srcRow + x * 4;
      const di = dstRow + x;
      out[di] = (rgba[si] / 255 - SAM_MEAN[0]) / SAM_STD[0];
      out[plane + di] = (rgba[si + 1] / 255 - SAM_MEAN[1]) / SAM_STD[1];
      out[2 * plane + di] = (rgba[si + 2] / 255 - SAM_MEAN[2]) / SAM_STD[2];
    }
  }
  return out;
}

/** Prompt point: normalised [0..1] image coordinates -> resized SAM coordinates. */
export function samPoint(nx, ny, rw, rh) {
  return {
    x: Math.min(rw - 0.001, Math.max(0.001, nx * rw)),
    y: Math.min(rh - 0.001, Math.max(0.001, ny * rh))
  };
}

export function sigmoid(value) {
  if (value >= 0) {
    const z = Math.exp(-value);
    return 1 / (1 + z);
  }
  const z = Math.exp(value);
  return z / (1 + z);
}

function validMaskRegion(rw, rh) {
  return {
    w: Math.max(1, Math.min(SAM_MASK_SIZE, Math.round((SAM_MASK_SIZE * rw) / SAM_SIZE))),
    h: Math.max(1, Math.min(SAM_MASK_SIZE, Math.round((SAM_MASK_SIZE * rh) / SAM_SIZE)))
  };
}

/** Coverage of the object inside the non-padded part of a 256x256 mask. */
export function samMaskCoverage(logits, rw, rh, threshold = 0) {
  const region = validMaskRegion(rw, rh);
  let hits = 0;
  for (let y = 0; y < region.h; y++) {
    const row = y * SAM_MASK_SIZE;
    for (let x = 0; x < region.w; x++) {
      if (logits[row + x] > threshold) hits++;
    }
  }
  return hits / (region.w * region.h);
}

/**
 * Pick among SAM's three multimasks. The highest predicted IoU wins, but
 * whole-image / microscopic masks are rejected so a tap on the background
 * cannot silently select the entire photo.
 */
export function chooseSamCandidate(logitsList, scores, rw, rh, { minCoverage = 0.0015, maxCoverage = 0.98 } = {}) {
  if (!Array.isArray(logitsList) || !scores || scores.length < logitsList.length) return null;
  const candidates = logitsList.map((logits, index) => ({
    index,
    score: Number(scores[index]),
    coverage: samMaskCoverage(logits, rw, rh)
  }));
  const valid = candidates
    .filter((item) => item.coverage >= minCoverage && item.coverage <= maxCoverage)
    .sort((a, b) => b.score - a.score);
  if (valid.length) return valid[0];
  return null;
}

/**
 * Crop the padded part of a 256x256 SAM mask and upsample it straight to the
 * working resolution as 8-bit alpha. `logits` are the raw mask logits.
 */
export function decodeSamMask(logits, rw, rh, targetWidth, targetHeight) {
  if (!(targetWidth > 0 && targetHeight > 0)) throw new Error('Invalid target size');
  if (logits.length < SAM_MASK_SIZE * SAM_MASK_SIZE) throw new Error('Mask buffer too small');
  const probs = new Float32Array(SAM_MASK_SIZE * SAM_MASK_SIZE);
  for (let i = 0; i < probs.length; i++) probs[i] = sigmoid(logits[i]);

  const validW = (SAM_MASK_SIZE * rw) / SAM_SIZE;
  const validH = (SAM_MASK_SIZE * rh) / SAM_SIZE;
  const sx = validW / targetWidth;
  const sy = validH / targetHeight;

  const x0s = new Int32Array(targetWidth);
  const x1s = new Int32Array(targetWidth);
  const xfs = new Float32Array(targetWidth);
  for (let x = 0; x < targetWidth; x++) {
    const fx = Math.min(validW - 1, Math.max(0, (x + 0.5) * sx - 0.5));
    const x0 = Math.floor(fx);
    x0s[x] = x0;
    x1s[x] = Math.min(SAM_MASK_SIZE - 1, x0 + 1);
    xfs[x] = fx - x0;
  }
  const out = new Uint8ClampedArray(targetWidth * targetHeight);
  for (let y = 0; y < targetHeight; y++) {
    const fy = Math.min(validH - 1, Math.max(0, (y + 0.5) * sy - 0.5));
    const y0 = Math.floor(fy);
    const y1 = Math.min(SAM_MASK_SIZE - 1, y0 + 1);
    const wy = fy - y0;
    const row0 = y0 * SAM_MASK_SIZE;
    const row1 = y1 * SAM_MASK_SIZE;
    const dest = y * targetWidth;
    for (let x = 0; x < targetWidth; x++) {
      const x0 = x0s[x];
      const x1 = x1s[x];
      const wx = xfs[x];
      const a = probs[row0 + x0] * (1 - wx) + probs[row0 + x1] * wx;
      const b = probs[row1 + x0] * (1 - wx) + probs[row1 + x1] * wx;
      out[dest + x] = Math.round((a * (1 - wy) + b * wy) * 255);
    }
  }
  return out;
}

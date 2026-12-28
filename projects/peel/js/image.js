/*
 * Peel — image decoding, backdrop painting, compositing and export helpers.
 * DOM/canvas code lives here; pure matte math stays in matte.js.
 */

import { applyAlphaToRgba, fitLongEdge, outlineRadius, resizeAlphaBilinear, stickerOutline } from './matte.js';
import { samInputDimensions } from './sam.js';

export const MAX_FILE_BYTES = 60 * 1024 * 1024;
export const PREVIEW_EDGE = 1600;

export function maxWorkingEdge() {
  try {
    return window.matchMedia('(pointer: coarse)').matches ? 3072 : 4096;
  } catch {
    return 3072;
  }
}

/** Decode a File/Blob into a drawable bitmap, honouring EXIF orientation. */
export async function loadBitmap(file) {
  if (file.size > MAX_FILE_BYTES) throw new Error('too-large');
  if (file.type && !file.type.startsWith('image/')) throw new Error('not-image');
  if ('createImageBitmap' in window) {
    try {
      const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
      if (!bitmap.width || !bitmap.height) throw new Error('empty-image');
      if (bitmap.width * bitmap.height > 120e6) {
        bitmap.close && bitmap.close();
        throw new Error('too-many-pixels');
      }
      return {
        source: bitmap,
        width: bitmap.width,
        height: bitmap.height,
        close() { if (bitmap.close) bitmap.close(); }
      };
    } catch (error) {
      if (error && /^(too-many-pixels|empty-image)$/.test(error.message)) throw error;
      // fall through to <img> for browsers with partial createImageBitmap support
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    if (img.decode) await img.decode();
    else await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; });
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty-image');
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close() { URL.revokeObjectURL(url); }
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw new Error('decode-failed');
  }
}

/**
 * Decode + scale to working resolution, with optional progress hook for the
 * slow part (decoding a 12 MP HEIC can take a moment on older phones).
 */
export async function prepareWorkingImage(file, maxEdge) {
  const loaded = await loadBitmap(file);
  try {
    const target = fitLongEdge(loaded.width, loaded.height, maxEdge);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(loaded.source, 0, 0, target.width, target.height);
    const rgba = ctx.getImageData(0, 0, target.width, target.height).data;
    return {
      width: target.width,
      height: target.height,
      sourceWidth: loaded.width,
      sourceHeight: loaded.height,
      rgba
    };
  } finally {
    loaded.close();
  }
}

export function previewSize(width, height, maxEdge = PREVIEW_EDGE) {
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

export function canvasFromRgba(rgba, width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), width, height), 0, 0);
  return canvas;
}

/** Smooth preview of the original photo (before decontamination) for compare mode. */
export function originalPreviewCanvas(rgba, width, height, maxEdge = PREVIEW_EDGE) {
  const dims = previewSize(width, height, maxEdge);
  const full = canvasFromRgba(rgba, width, height);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(full, 0, 0, dims.width, dims.height);
  return { canvas, width: dims.width, height: dims.height };
}

export function buildCutoutCanvas(preparedRgba, alpha, width, height, target = null) {
  const canvas = target || document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  const rgba = applyAlphaToRgba(preparedRgba, alpha);
  ctx.putImageData(new ImageData(rgba, width, height), 0, 0);
  return canvas;
}

/** Patch only a dirty rectangle of the working cutout canvas after a brush dab. */
export function updateCutoutRect(canvas, preparedRgba, alpha, width, height, x0, y0, x1, y1) {
  const left = Math.max(0, x0);
  const top = Math.max(0, y0);
  const right = Math.min(width, x1);
  const bottom = Math.min(height, y1);
  const rw = right - left;
  const rh = bottom - top;
  if (rw <= 0 || rh <= 0) return;
  const patch = new Uint8ClampedArray(rw * rh * 4);
  for (let y = 0; y < rh; y++) {
    let src = ((top + y) * width + left) * 4;
    let ai = (top + y) * width + left;
    let dst = y * rw * 4;
    for (let x = 0; x < rw; x++, src += 4, dst += 4, ai++) {
      patch[dst] = preparedRgba[src];
      patch[dst + 1] = preparedRgba[src + 1];
      patch[dst + 2] = preparedRgba[src + 2];
      patch[dst + 3] = alpha[ai];
    }
  }
  canvas.getContext('2d').putImageData(new ImageData(patch, rw, rh), left, top);
}

/* ── Backdrops ─────────────────────────────────────────────────────────── */

export const BACKDROPS = [
  { id: 'transparent', mime: 'image/png' },
  { id: 'night', mime: 'image/jpeg' },
  { id: 'ivory', mime: 'image/jpeg' },
  { id: 'dusk', mime: 'image/jpeg' },
  { id: 'aurora', mime: 'image/jpeg' }
];

function radial(ctx, w, h, cx, cy, radius, stops) {
  const gradient = ctx.createRadialGradient(w * cx, h * cy, 0, w * cx, h * cy, Math.max(w, h) * radius);
  for (const [offset, color] of stops) gradient.addColorStop(offset, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, w, h);
}

/** Paint one of the built-in backdrops; transparent leaves the canvas clear. */
export function paintBackdrop(ctx, w, h, id) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (id === 'transparent') {
    ctx.restore();
    return;
  }
  if (id === 'night') {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#080d24');
    base.addColorStop(0.55, '#1b1246');
    base.addColorStop(1, '#3b1a4f');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    radial(ctx, w, h, 0.18, 0.78, 0.62, [[0, 'rgba(78, 217, 255, .42)'], [0.55, 'rgba(78, 217, 255, .08)'], [1, 'rgba(78, 217, 255, 0)']]);
    radial(ctx, w, h, 0.88, 0.16, 0.52, [[0, 'rgba(255, 143, 196, .36)'], [1, 'rgba(255, 143, 196, 0)']]);
  } else if (id === 'ivory') {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#fdfaf3');
    base.addColorStop(0.55, '#f3ead9');
    base.addColorStop(1, '#e7d8c1');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    radial(ctx, w, h, 0.2, 0.15, 0.75, [[0, 'rgba(255, 255, 255, .85)'], [1, 'rgba(255, 255, 255, 0)']]);
    radial(ctx, w, h, 0.92, 0.95, 0.6, [[0, 'rgba(214, 177, 132, .3)'], [1, 'rgba(214, 177, 132, 0)']]);
  } else if (id === 'dusk') {
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#ff8f7b');
    base.addColorStop(0.42, '#ffb480');
    base.addColorStop(0.72, '#b86ba8');
    base.addColorStop(1, '#43397f');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    radial(ctx, w, h, 0.2, 0.22, 0.55, [[0, 'rgba(255, 231, 170, .72)'], [1, 'rgba(255, 231, 170, 0)']]);
    radial(ctx, w, h, 0.88, 0.88, 0.65, [[0, 'rgba(53, 42, 122, .55)'], [1, 'rgba(53, 42, 122, 0)']]);
  } else {
    // aurora
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, '#071428');
    base.addColorStop(0.5, '#0c2a43');
    base.addColorStop(1, '#1d1548');
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    radial(ctx, w, h, 0.24, 0.22, 0.62, [[0, 'rgba(82, 245, 210, .55)'], [0.5, 'rgba(82, 245, 210, .12)'], [1, 'rgba(82, 245, 210, 0)']]);
    radial(ctx, w, h, 0.82, 0.34, 0.6, [[0, 'rgba(125, 159, 255, .5)'], [1, 'rgba(125, 159, 255, 0)']]);
    radial(ctx, w, h, 0.58, 0.92, 0.62, [[0, 'rgba(194, 120, 255, .45)'], [1, 'rgba(194, 120, 255, 0)']]);
    radial(ctx, w, h, 0.12, 0.86, 0.4, [[0, 'rgba(255, 170, 142, .22)'], [1, 'rgba(255, 170, 142, 0)']]);
  }
  ctx.restore();
}

/**
 * Resize the smooth original preview to MobileSAM's longest-edge 1024 input.
 * Returns a fresh RGBA buffer that can be transferred to the worker.
 */
export function samInputRgba(originalPreview, width, height) {
  const dims = samInputDimensions(width, height);
  const canvas = document.createElement('canvas');
  canvas.width = dims.width;
  canvas.height = dims.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(originalPreview.canvas, 0, 0, dims.width, dims.height);
  const rgba = ctx.getImageData(0, 0, dims.width, dims.height).data;
  return { rgba, width: dims.width, height: dims.height };
}

/** White sticker outline canvas built from an alpha map (same size as source). */
export function outlineCanvasFromAlpha(alpha, width, height) {
  const radius = outlineRadius(width, height);
  const outline = stickerOutline(alpha, width, height, radius);
  const rgba = new Uint8ClampedArray(width * height * 4);
  for (let i = 0, p = 0; i < outline.length; i++, p += 4) {
    rgba[p] = 255;
    rgba[p + 1] = 255;
    rgba[p + 2] = 255;
    rgba[p + 3] = outline[i];
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  canvas.getContext('2d').putImageData(new ImageData(rgba, width, height), 0, 0);
  return canvas;
}

/** Downsample an alpha map so preview outlines match the export geometry. */
export function downsampleAlpha(alpha, sw, sh, dw, dh) {
  return resizeAlphaBilinear(alpha, sw, sh, dw, dh);
}

/* ── Export ────────────────────────────────────────────────────────────── */

export function exportSpec(backdrop, sticker) {
  const opaque = backdrop !== 'transparent';
  const mime = opaque ? 'image/jpeg' : 'image/png';
  return {
    mime,
    extension: opaque ? 'jpg' : 'png',
    quality: opaque ? 0.92 : undefined,
    fileName: `peel-${dateStamp()}.${opaque ? 'jpg' : 'png'}`
  };
}

function dateStamp() {
  const d = new Date();
  const pad = (v) => String(v).padStart(2, '0');
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`;
}

export function canvasToBlob(canvas, mime, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('encode-failed'));
    }, mime, quality);
  });
}

/**
 * Compose the final deliverable at working resolution.
 * `cutoutCanvas` already holds the subject with alpha; the outline is computed
 * from the final work alpha so manual refine strokes are included.
 */
export function composeFinal({ cutoutCanvas, workAlpha, width, height, backdrop, sticker }) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  paintBackdrop(ctx, width, height, backdrop);
  if (sticker) {
    const outline = outlineCanvasFromAlpha(workAlpha, width, height);
    ctx.drawImage(outline, 0, 0);
  }
  ctx.drawImage(cutoutCanvas, 0, 0);
  return canvas;
}

export async function buildExportBlob(options) {
  const spec = exportSpec(options.backdrop, options.sticker);
  const canvas = composeFinal(options);
  const blob = await canvasToBlob(canvas, spec.mime, spec.quality);
  // Let the large backing canvas be collected immediately.
  canvas.width = 0;
  canvas.height = 0;
  return { blob, ...spec };
}

export function downloadBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

export async function shareBlob(blob, fileName) {
  if (!navigator.share) return 'unsupported';
  let file;
  try {
    file = new File([blob], fileName, { type: blob.type });
  } catch {
    return 'unsupported';
  }
  if (navigator.canShare && !navigator.canShare({ files: [file] })) return 'unsupported';
  try {
    await navigator.share({ files: [file], title: 'Peel' });
    return 'shared';
  } catch (error) {
    if (error && error.name === 'AbortError') return 'cancelled';
    return 'failed';
  }
}


/* Payamazadi — local QR rendering (qrcode-generator) and lazy jsQR loading */

const JSQR_SRC = './vendor/jsQR.js';
let jsqrPromise = null;

export function qrTooLargeError() {
  const err = new Error('QR payload too large');
  err.code = 'qr-too-large';
  return err;
}

export function renderQr(canvas, text, options = {}) {
  const factory = globalThis.qrcode;
  if (!canvas || typeof factory !== 'function') throw new Error('QR generator unavailable');
  const errorCorrection = options.ecc || 'L';
  const qr = factory(0, errorCorrection);
  qr.addData(String(text || ''), 'Byte');
  qr.make();
  const count = qr.getModuleCount();
  if (count > 177) throw qrTooLargeError();
  const margin = options.margin == null ? 4 : options.margin;
  const target = options.size || 280;
  const scale = Math.max(2, Math.floor(target / (count + margin * 2)));
  const size = (count + margin * 2) * scale;
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = options.light || '#fbf8f0';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = options.dark || '#07182c';
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) {
        ctx.fillRect((col + margin) * scale, (row + margin) * scale, scale, scale);
      }
    }
  }
  return { modules: count, size, scale };
}

export function loadJsQR() {
  if (typeof globalThis.jsQR === 'function') return Promise.resolve(globalThis.jsQR);
  if (jsqrPromise) return jsqrPromise;
  jsqrPromise = new Promise((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('jsQR unavailable'));
      return;
    }
    const script = document.createElement('script');
    script.src = JSQR_SRC;
    script.async = true;
    script.onload = () => {
      if (typeof globalThis.jsQR === 'function') resolve(globalThis.jsQR);
      else reject(new Error('jsQR unavailable'));
    };
    script.onerror = () => {
      jsqrPromise = null;
      reject(new Error('jsQR load failed'));
    };
    document.head.append(script);
  });
  return jsqrPromise;
}

export function decodeCanvasQr(canvas, jsQR) {
  if (!canvas || typeof jsQR !== 'function') return null;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let result = jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' });
  if (!result) result = jsQR(image.data, image.width, image.height, { inversionAttempts: 'attemptBoth' });
  return result && result.data ? result.data : null;
}

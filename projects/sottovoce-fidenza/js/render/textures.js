/** Surfaces arrive as grey pictures with three planes (brightness, height, mask) and become brightness, normal x, normal y, mask. */
export async function unpack(url, size, bump) {
  const img = await createImageBitmap(await (await fetch(url)).blob()), n = size, c = typeof OffscreenCanvas === 'undefined' ? Object.assign(document.createElement('canvas'), { width: n, height: n * 3 }) : new OffscreenCanvas(n, n * 3), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; const s = img.width; for (let i = 0; i < 3; i++) g.drawImage(img, 0, i * s, s, s, 0, i * n, n, n);
  const d = g.getImageData(0, 0, n, n * 3).data, o = new Uint8Array(n * n * 4), H = (x, y) => d[((((y + n) % n) + n) * n + (x + n) % n) * 4], k = bump * n / 512 / 40; img.close?.();
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { // row 0 of the array is the bottom of the picture
    const q = (n - 1 - y) * n + x, a = (H(x - 1, y) - H(x + 1, y)) * k, b = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(a, b, 1); o[q * 4] = d[(y * n + x) * 4]; o[q * 4 + 1] = (a / l * 0.5 + 0.5) * 255; o[q * 4 + 2] = (b / l * 0.5 + 0.5) * 255; o[q * 4 + 3] = d[((y + 2 * n) * n + x) * 4];
  }
  return o;
}

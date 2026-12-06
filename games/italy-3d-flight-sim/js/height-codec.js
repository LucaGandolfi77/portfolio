/* Italy 3D Flight Sim — elevation grid file format (pure)
 *
 * The grid is stored row by row as 16-bit metres, each sample as the difference from the
 * one before it (the first of a row from the row above), the low bytes of all samples first and
 * then the high bytes, and the whole thing gzip-compressed. Smooth terrain compresses well that way.
 */

export function encodeHeights(values, cols, rows) {
  const count = cols * rows;
  const out = new Uint8Array(count * 2);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const before = i > 0 ? values[k - 1] : j > 0 ? values[k - cols] : 0;
      const d = (values[k] - before) & 0xffff;
      out[k] = d & 255;
      out[count + k] = d >> 8;
    }
  }
  return out;
}

export function decodeHeights(bytes, cols, rows) {
  const count = cols * rows;
  if (bytes.length !== count * 2) throw new Error(`elevation grid has ${bytes.length} bytes, expected ${count * 2}`);
  const values = new Int16Array(count);
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const k = j * cols + i;
      const before = i > 0 ? values[k - 1] : j > 0 ? values[k - cols] : 0;
      values[k] = before + ((bytes[k] | bytes[count + k] << 8) << 16 >> 16);
    }
  }
  return values;
}

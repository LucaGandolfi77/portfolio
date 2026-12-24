/* Period films for photo mode. One 4x5 colour matrix per film drives both the live preview (an SVG
 * filter) and the saved picture (plain arithmetic), so what you see is what you keep.
 */
export const FILMS = {
  none: null,
  sepia: [0.40, 0.58, 0.20, 0, 0.03, 0.31, 0.50, 0.17, 0, 0.015, 0.21, 0.36, 0.13, 0, 0, 0, 0, 0, 1, 0],
  silver: [0.40, 0.72, 0.22, 0, -0.06, 0.40, 0.72, 0.22, 0, -0.05, 0.40, 0.72, 0.23, 0, -0.03, 0, 0, 0, 1, 0],
  autochrome: [0.98, 0.22, 0.02, 0, 0.03, 0.12, 0.90, 0.08, 0, 0.015, 0.08, 0.20, 0.72, 0, 0.03, 0, 0, 0, 1, 0],
  cyan: [0.14, 0.26, 0.08, 0, 0.0, 0.24, 0.50, 0.16, 0, 0.05, 0.30, 0.58, 0.24, 0, 0.16, 0, 0, 0, 1, 0],
};
export const FILM_KEYS = Object.keys(FILMS);

/** Applies a film to RGBA bytes in place. */
export function applyFilm(data, film) {
  const m = FILMS[film];
  if (!m) return data;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2];
    data[i] = m[0] * r + m[1] * g + m[2] * b + m[4] * 255;
    data[i + 1] = m[5] * r + m[6] * g + m[7] * b + m[9] * 255;
    data[i + 2] = m[10] * r + m[11] * g + m[12] * b + m[14] * 255;
  }
  return data;
}

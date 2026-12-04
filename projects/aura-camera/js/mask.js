/** Funzioni pure: maschera di confidenza, inquadratura "cover" e colori dell'aura. */

export function smoothstep(lo, hi, x) {
  const t = Math.min(1, Math.max(0, (x - lo) / (hi - lo)));
  return t * t * (3 - 2 * t);
}

/**
 * Converte la confidenza (0..1) in alpha 0..255 dentro `out`, mediando col
 * frame precedente per ridurre lo sfarfallio. Restituisce la copertura (0..1).
 */
export function maskToAlpha(confidence, out, { lo = 0.3, hi = 0.7, keep = 0.35 } = {}) {
  let sum = 0;
  for (let i = 0; i < confidence.length; i++) {
    const now = smoothstep(lo, hi, confidence[i]) * 255;
    const value = now * (1 - keep) + out[i] * keep;
    out[i] = value;
    sum += out[i];
  }
  return confidence.length ? sum / (confidence.length * 255) : 0;
}

/** Scala UV per riempire la destinazione senza deformare la sorgente. */
export function coverScale(srcW, srcH, dstW, dstH) {
  if (!srcW || !srcH || !dstW || !dstH) return [1, 1];
  const src = srcW / srcH;
  const dst = dstW / dstH;
  return src > dst ? [dst / src, 1] : [1, src / dst];
}

/** Coppie [interno, esterno] in RGB 0..1. */
export const PALETTES = {
  lagoon: [[0.35, 1.0, 0.86], [0.0, 0.66, 1.0]],
  emerald: [[0.72, 1.0, 0.66], [0.02, 0.8, 0.5]],
  electric: [[0.55, 0.85, 1.0], [0.2, 0.3, 1.0]],
  violet: [[1.0, 0.65, 0.95], [0.45, 0.25, 1.0]]
};
export const PALETTE_IDS = [...Object.keys(PALETTES), 'cycle'];

export function auraColors(id, seconds) {
  if (id !== 'cycle') return PALETTES[id] || PALETTES.lagoon;
  const list = Object.values(PALETTES);
  const pos = (Math.max(0, seconds) / 6) % list.length;
  const a = list[Math.floor(pos)];
  const b = list[(Math.floor(pos) + 1) % list.length];
  const f = pos - Math.floor(pos);
  return [0, 1].map((k) => a[k].map((v, c) => v + (b[k][c] - v) * f));
}

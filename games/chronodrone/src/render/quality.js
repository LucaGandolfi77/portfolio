/* A first guess at what the device can draw; adaptive resolution comes in P1. */
export function pickQuality({ width, height, dpr, coarse, cores = 4 }) {
  const small = Math.min(width, height) < 600;
  if (cores <= 2) return { tier: 'low', pixelRatio: Math.min(dpr, 0.8), antialias: false };
  if (coarse || small) return { tier: 'medium', pixelRatio: Math.min(dpr, 1.25), antialias: false };
  return { tier: 'high', pixelRatio: Math.min(dpr, 2), antialias: true };
}

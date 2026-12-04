/* A first guess at what the device can draw; adaptive resolution comes in P1. */
export function pickQuality({ width, height, dpr, coarse, cores = 4 }) {
  const small = Math.min(width, height) < 600;
  if (cores <= 2) return { tier: 'low', pixelRatio: Math.min(dpr, 0.8), antialias: false };
  if (coarse || small) return { tier: 'medium', pixelRatio: Math.min(dpr, 1.25), antialias: false };
  return { tier: 'high', pixelRatio: Math.min(dpr, 2), antialias: true };
}

/* a tier the player picked by hand overrides the guess (anti-aliasing needs a reload) */
export const pixelRatioFor = (tier, dpr) => Math.min(dpr, { low: 0.8, medium: 1.25, high: 2 }[tier] ?? 1.25);

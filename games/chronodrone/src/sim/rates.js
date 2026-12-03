/* Betaflight-style rates: stick (-1..1) -> degrees per second. */
export function rate(stick, { rc, sup, expo }) {
  const x = Math.max(-1, Math.min(1, stick));
  const abs = Math.abs(x);
  const curved = x * abs ** 3 * expo + x * (1 - expo);
  const rcRate = rc > 2 ? rc + 14.54 * (rc - 2) : rc;
  const boost = 1 / Math.max(0.01, 1 - abs * sup);
  return Math.max(-1998, Math.min(1998, 200 * rcRate * curved * boost));
}

export const PRESETS = {
  beginner: { rc: 0.8, sup: 0.5, expo: 0.2, yawScale: 0.8 },
  freestyle: { rc: 1.0, sup: 0.7, expo: 0.1, yawScale: 0.8 },
  race: { rc: 1.2, sup: 0.7, expo: 0.0, yawScale: 0.75 },
  cinematic: { rc: 0.7, sup: 0.4, expo: 0.35, yawScale: 0.7 }
};

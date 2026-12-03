/* Opponents. PURE. A personality is a table of numbers; planShot turns it into a target + speed + spin,
   and the physics decides whether the ball goes in. Errors are not scripted: `sigma` is the aiming noise in metres,
   so a risky target (near the lines) with a big sigma goes out more often. */
export const PERSONALITIES = {
  wall: { id: 'wall', name: 'The Wall', run: 8.2, speed: [23, 28], serve: [24, 29], sigma: 0.42, wide: 0.3, depth: 0.5, top: 60, slice: 0.45 },
  tito: { id: 'tito', name: 'Turbo Tito', run: 7.0, speed: [28, 35], serve: [30, 38], sigma: 0.7, wide: 0.75, depth: 0.8, top: 110, slice: 0.05 }
};
export const lerp = (a, b, t) => a + (b - a) * t;
export function gauss(rng) { let u = 0, v = 0; while (u === 0) u = rng(); while (v === 0) v = rng(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

/** @param p personality  @param o {playerX, box?:{x0,x1,z0,z1}, second?:boolean}  box = the service box to hit (serve) */
export function planShot(p, rng, o) {
  if (o.box) {
    const { x0, x1, z0, z1 } = o.box;
    const m = 0.45;
    const tx = lerp(x0 + m, x1 - m, rng()), tz = lerp(z0, z1, 0.3 + 0.5 * rng()) ;
    const speed = lerp(p.serve[0], p.serve[1], rng()) * (o.second ? 0.8 : 1);
    return { target: { x: tx, z: tz }, speed, top: o.second ? 120 : 60, sigma: p.sigma * (o.second ? 0.55 : 0.9) };
  }
  const away = (o.playerX > 0 ? -1 : 1) * (rng() < 0.7 ? 1 : -1);
  const tx = away * (0.4 + rng() * p.wide * 3.2);
  const tz = lerp(4.2, 11.2, p.depth * (0.55 + 0.45 * rng()));          // on the player's side: z > 0
  const slice = rng() < p.slice;
  return { target: { x: Math.max(-3.6, Math.min(3.6, tx)), z: tz }, speed: lerp(p.speed[0], p.speed[1], rng()) * (slice ? 0.85 : 1), top: slice ? -100 : p.top, sigma: p.sigma };
}

/* Opponents. PURE. A personality is a table of numbers; planShot turns it into a target + speed + spin,
   and the physics decides whether the ball goes in. Errors are not scripted: `sigma` is the aiming noise in metres,
   so a risky target (near the lines) with a big sigma goes out more often. */
export const PERSONALITIES = {
  wall:   { id: 'wall',   name: 'The Wall',     rating: 1000, run: 8.2, speed: [23, 28], serve: [24, 29], sigma: 0.42, wide: 0.3,  depth: 0.5,  top: 60,  slice: 0.45, lob: 0,    drop: 0,    tire: 1, blurb: 'Returns everything. Slowly. Tires in long rallies.' },
  tito:   { id: 'tito',   name: 'Turbo Tito',   rating: 1060, run: 7.0, speed: [28, 35], serve: [30, 38], sigma: 0.7,  wide: 0.75, depth: 0.8,  top: 110, slice: 0.05, lob: 0,    drop: 0,    tire: 1, blurb: 'Full power, lots of mistakes.' },
  nonna:  { id: 'nonna',  name: 'Nonna Pina',   rating: 1120, run: 6.6, speed: [23, 27], serve: [22, 27], sigma: 0.5,  wide: 0.5,  depth: 0.45, top: 70,  slice: 0.3,  lob: 0.28, drop: 0.24, tire: 0.7, blurb: 'Lobs and drop shots. Never in a hurry.' },
  spin:   { id: 'spin',   name: 'Captain Spin', rating: 1190, run: 7.4, speed: [25, 31], serve: [27, 33], sigma: 0.55, wide: 1.0,  depth: 0.75, top: 230, slice: 0,    lob: 0.04, drop: 0,    tire: 0.6, blurb: 'Heavy topspin and wide angles.' },
  mirror: { id:'mirror',  name: 'Mirror',       rating: 1260, run: 7.8, speed: [24, 30], serve: [26, 32], sigma: 0.4,  wide: 0.6,  depth: 0.65, top: 110, slice: 0.1,  lob: 0,    drop: 0,    mirror: true, tire: 0.4, blurb: 'Copies the kind of shot you just hit.' },
  boss:   { id: 'boss',   name: 'The Boss',     rating: 1400, run: 8.6, speed: [27, 34], serve: [30, 38], sigma: 0.36, wide: 0.9,  depth: 0.85, top: 130, slice: 0.15, lob: 0.08, drop: 0.08, tire: 0.3, blurb: 'The final boss. Does everything well.' }
};
export const OPPONENT_ORDER = ['wall', 'tito', 'nonna', 'spin', 'mirror', 'boss'];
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
  const tx = Math.max(-3.6, Math.min(3.6, away * (0.4 + rng() * p.wide * 3.2)));
  // what kind of shot: a mirror copies the player's last kind, everybody else rolls their own habits
  let kind = 'drive';
  if (p.mirror && o.last) kind = o.last.kind === 'smash' ? 'drive' : (o.last.kind || 'drive');
  else { const r = rng(); if (r < p.lob) kind = 'lob'; else if (r < p.lob + p.drop) kind = 'drop'; }
  if (kind === 'lob') return { target: { x: tx * 0.6, z: lerp(9.5, 11.2, rng()) }, speed: lerp(19.5, 22, rng()), top: 90, sigma: p.sigma * 0.8, prefer: 'high', kind };
  if (kind === 'drop') return { target: { x: tx * 0.7, z: lerp(1.8, 3.3, rng()) }, speed: lerp(11, 13, rng()), top: -170, sigma: p.sigma * 1.1, prefer: 'flat', kind };
  const tz = lerp(4.2, 11.2, p.depth * (0.55 + 0.45 * rng()));          // on the player's side: z > 0
  const copy = p.mirror && o.last;
  const slice = copy ? o.last.top < 0 : rng() < p.slice;
  const speed = copy ? Math.max(p.speed[0], Math.min(p.speed[1], o.last.speed)) : lerp(p.speed[0], p.speed[1], rng()) * (slice ? 0.85 : 1);
  return { target: { x: tx, z: tz }, speed, top: copy ? o.last.top : slice ? -100 : p.top, sigma: p.sigma, prefer: 'flat', kind };
}

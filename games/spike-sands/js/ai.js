/* The computer team: how well it times its touches, what it tries to do, how fast it runs. Seeded, so tests are repeatable.
   M2 has one level ('base'); M3 splits it into Rookie / Pro / Legend. */
export const LEVELS = {
  base: { weights: [['perfect', 0.3], ['good', 0.45], ['weak', 0.2], ['miss', 0.05]], shot: 0.25, read: 0.8, speed: 1, react: 0.3 },
};
export const levelOf = (name) => LEVELS[name] || LEVELS.base;
const pick = (w, r) => { let x = r(), acc = 0; for (const [k, p] of w) { acc += p; if (x < acc) return k; } return w[w.length - 1][0]; };
/** Decides one touch: its quality band and the gesture (a world-x direction, soft or hard). `bot` forces the band (tests, ?bot=). */
export function decide(level, kind, rand, bot = null, read = null) {
  const L = levelOf(level), band = bot || pick(L.weights, rand), dirs = ['left', 'center', 'right'];
  const dir = read && rand() < L.read ? read : dirs[Math.floor(rand() * 3)];            // `read`: the open side, when the athlete spots it
  return { band, dir, short: kind === 'attack' && rand() < L.shot };
}

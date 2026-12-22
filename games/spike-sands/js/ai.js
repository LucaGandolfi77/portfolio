/* The computer team: how well it times its touches, what it tries to do, how fast it runs. Seeded, so tests are repeatable.
   M2 has one level ('base'); Three levels: rookie, pro (= base) and legend. */
export const LEVELS = {
  rookie: { weights: [['perfect', 0.15], ['good', 0.4], ['weak', 0.3], ['miss', 0.15]], shot: 0.35, read: 0.35, speed: 0.95, react: 0.4, block: 0.2, jump: 0 },
  pro: { weights: [['perfect', 0.3], ['good', 0.45], ['weak', 0.2], ['miss', 0.05]], shot: 0.25, read: 0.8, speed: 1, react: 0.3, block: 0.5, jump: 0 },
  legend: { weights: [['perfect', 0.5], ['good', 0.4], ['weak', 0.09], ['miss', 0.01]], shot: 0.2, read: 0.95, speed: 1.1, react: 0.2, block: 0.8, jump: 0.5 },
};
LEVELS.base = LEVELS.pro;                       // the M2 name
export const LEVEL_IDS = ['rookie', 'pro', 'legend'];
export const levelOf = (name) => LEVELS[name] || LEVELS.pro;
/** What makes each athlete play differently (roster.js gives everyone a style): added to the level's numbers. */
export const STYLES = {
  allround: {}, power: { shot: -0.17 }, placer: { shot: 0.22, read: 0.12 }, wall: { block: 0.3 }, wind: { react: 0.62 }, server: { jump: 0.4 },
};
export const styleOf = (stats) => STYLES[stats?.style] || STYLES.allround;
const pick = (w, r) => { let x = r(), acc = 0; for (const [k, p] of w) { acc += p; if (x < acc) return k; } return w[w.length - 1][0]; };
/** Decides one touch: its quality band and the gesture (a world-x direction, soft or hard). `bot` forces the band (tests, ?bot=). */
export function decide(level, kind, rand, bot = null, read = null, style = STYLES.allround) {
  const L = levelOf(level), band = bot || pick(L.weights, rand), dirs = ['left', 'center', 'right'];
  const dir = read && rand() < L.read + (style.read || 0) ? read : dirs[Math.floor(rand() * 3)];            // `read`: the open side, when the athlete spots it
  return { band, dir, short: kind === 'attack' && rand() < L.shot + (style.shot || 0) };
}

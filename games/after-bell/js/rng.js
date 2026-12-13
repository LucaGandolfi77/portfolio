/* Small seeded RNG. Everything random in the simulation goes through this so runs are reproducible and testable. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  const f = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return f;
}
export function hashStr(s) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return h >>> 0;
}
/** A stateful RNG whose position can be saved: { next(), int(a,b), pick(arr), chance(p), state }. */
export function makeRng(seed) {
  const r = { n: 0, seed: seed >>> 0 };
  let f = mulberry32(seed);
  r.next = () => { r.n++; return f(); };
  r.int = (a, b) => a + Math.floor(r.next() * (b - a + 1));
  r.pick = (arr) => arr[Math.floor(r.next() * arr.length)];
  r.chance = (p) => r.next() < p;
  r.shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r.next() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  r.restore = (n) => { f = mulberry32(seed); for (let i = 0; i < n; i++) f(); r.n = n; };
  return r;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

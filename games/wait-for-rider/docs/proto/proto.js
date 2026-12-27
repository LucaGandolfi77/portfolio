// Grey-box comparison of two core mechanics on the same three minutes. Not part of the game.
const R = seed => { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
export const SPOTS = { door: 0, intercom: 35, wardrobe: 90, sofa: 150, window: 180, fridge: 235, stove: 280, phone: null };
const diff = (a, b) => Math.abs((a - b + 540) % 360 - 180);
/** A: the app makes a claim, you check it at the right place, you believe it or not. */
export function modeA(seed) {
  const r = R(seed), kinds = [['downstairs', 'window'], ['stairs', 'door'], ['rings', 'intercom'], ['next door', 'wardrobe']];
  const s = { t: 0, yaw: 0, look: null, claim: null, next: 4, score: 0, wrong: 0, log: [], over: false };
  s.step = (dt, input) => { s.t += dt; s.look = input.phone ? 'phone' : Object.keys(SPOTS).find(k => SPOTS[k] !== null && diff(SPOTS[k], input.yaw) < 20) || null;
    if (s.claim) { if (s.look === s.claim.at) s.claim.seen += dt; if (input.answer !== undefined && s.claim) { const ok = input.answer === s.claim.true; s.log.push([s.t, 'decide', s.claim.seen > 1, ok]); ok ? s.score++ : s.wrong++; s.claim = null; s.next = 7 + r() * 8; } else if ((s.claim.left -= dt) < 0) { s.log.push([s.t, 'late']); s.wrong++; s.claim = null; s.next = 6; } }
    else if ((s.next -= dt) < 0) { const k = kinds[r() * 4 | 0]; s.claim = { text: k[0], at: k[1], true: r() < .45, seen: 0, left: 14 }; s.log.push([s.t, 'claim']); }
    if (s.t > 180) s.over = true; }; return s; }
/** B: nothing happens while you look at it. Good things and bad things both need you to look away. */
export function modeB(seed) {
  const r = R(seed), P = (at, dur, good) => ({ at, dur: dur * (.8 + r() * .4), p: 0, good, done: 0 });
  const s = { t: 0, look: null, proc: { eta: P('phone', 150, 1), pot: P('stove', 38, 1), charge: P('fridge', 60, 1), chair: P('sofa', 26, 0), ward: P('wardrobe', 34, 0), fog: P('window', 45, 0) }, ring: null, next: 14 + r() * 10, fear: 0, log: [], over: false };
  s.step = (dt, input) => { s.t += dt; s.look = input.phone ? 'phone' : null; const seen = k => k === 'phone' ? input.phone : !input.phone && diff(SPOTS[k], input.yaw) < 34;
    for (const [n, p] of Object.entries(s.proc)) { const w = seen(p.at); if (!w && p.p < 1) { p.p += dt / p.dur; if (p.p >= 1) { s.log.push([s.t, 'ready', n]); p.over = 0; } } else if (!w && p.p >= 1) { p.over += dt; if (n === 'pot' && p.over > 14) { s.log.push([s.t, 'boilover']); s.fear += 6; p.p = 0; } if (!p.good && p.over > 9) { s.fear += 9; p.p = 0; s.log.push([s.t, 'scare', n]); } }
      if (w && p.p > .25 && !p.good && !p.told) { p.told = 1; s.log.push([s.t, 'notice', n]); } if (w && input.act === n && p.p > .25) { s.log.push([s.t, 'decide', n, p.p >= 1 ? 'let' : 'reset']); if (p.p >= 1) p.done++; p.p = 0; p.told = 0; } }
    if (s.ring) { if (input.act === 'ring' && seen('intercom')) { s.log.push([s.t, 'decide', 'ring']); s.ring = null; s.next = 24 + r() * 22; } else if ((s.ring -= dt) < 0) { s.log.push([s.t, 'missed']); s.ring = null; s.next = 24; } } else if ((s.next -= dt) < 0) { s.ring = 9; s.log.push([s.t, 'ring']); }
    if (s.proc.eta.p >= 1 || s.t > 300) s.over = true; }; return s; }

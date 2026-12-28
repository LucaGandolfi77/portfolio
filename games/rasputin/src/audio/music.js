/** Original music, written as numbers. Four layers that enter with the fight: 0 air, 1 pulse, 2 brass and drums, 3 tune.
 *  Degrees are steps of the scale, 0 = the root; a tune is a list of [beat, degree, beats]. */
const HARM = [0, 2, 3, 5, 7, 8, 11], NAT = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 4, 5, 7, 8, 10];
export const SONGS = {
  titolo:  { bpm: 72, bar: 3, root: 45, scale: HARM, ch: [0, 5, 3, 4], lead: 'celesta', pluck: 'harp', tune: [[0, 7, 2], [2, 8, 1], [3, 9, 1.5], [4.5, 8, .5], [5, 7, 1], [6, 5, 2], [8, 6, 1], [9, 7, 3]], base: 1 },
  palazzo: { bpm: 108, bar: 3, root: 45, scale: HARM, ch: [0, 0, 3, 4, 0, 5, 4, 0], lead: 'celesta', pluck: 'oom', tune: [[0, 4, 1], [1, 7, 1], [2, 9, 1], [3, 8, 2], [5, 7, 1], [6, 5, 1], [7, 7, 1], [8, 8, 1], [9, 6, 3], [12, 7, 1], [13, 9, 1], [14, 11, 1], [15, 10, 1.5], [16.5, 9, .5], [17, 7, 1], [18, 6, 1], [19, 8, 1], [20, 4, 1], [21, 7, 3]] },
  canali:  { bpm: 126, bar: 4, root: 43, scale: NAT, ch: [0, 5, 2, 6], lead: 'horn', pluck: 'tremolo', tune: [[0, 4, 1.5], [1.5, 4, .5], [2, 7, 2], [4, 5, 1.5], [5.5, 4, .5], [6, 2, 2], [8, 4, 1], [9, 6, 1], [10, 8, 1], [11, 9, 1], [12, 8, 3], [15, 6, 1]] },
  treno:   { bpm: 152, bar: 4, root: 40, scale: PHR, ch: [0, 0, 1, 0, 3, 3, 1, 0], lead: 'fiddle', pluck: 'chug', tune: [[0, 7, .5], [.5, 8, .5], [1, 7, .5], [1.5, 6, .5], [2, 7, 1], [3, 4, 1], [4, 7, .5], [4.5, 8, .5], [5, 9, .5], [5.5, 8, .5], [6, 7, 2], [8, 9, 1], [9, 8, 1], [10, 7, .5], [10.5, 6, .5], [11, 4, 1], [12, 5, .5], [12.5, 4, .5], [13, 1, 1], [14, 0, 2]] },
  torre:   { bpm: 96, bar: 4, root: 38, scale: HARM, ch: [0, 3, 5, 4], lead: 'bell', pluck: 'clock', tune: [[0, 7, 2], [2, 4, 2], [4, 5, 2], [6, 2, 2], [8, 9, 2], [10, 7, 1], [11, 6, 1], [12, 4, 4]] },
  caldaia: { bpm: 138, bar: 4, root: 36, scale: PHR, ch: [0, 1, 0, 3, 0, 1, 5, 4], lead: 'choir', pluck: 'chug', tune: [[0, 7, 3], [3, 8, 1], [4, 7, 2], [6, 5, 2], [8, 4, 1], [9, 5, 1], [10, 7, 2], [12, 8, 1], [13, 7, 1], [14, 4, 2]] },
  finale:  { bpm: 84, bar: 3, root: 48, scale: NAT, ch: [0, 5, 2, 6], lead: 'celesta', pluck: 'harp', tune: [[0, 4, 1], [1, 7, 2], [3, 9, 1], [4, 8, 2], [6, 7, 1], [7, 4, 2], [9, 6, 3]], base: 1 },
};
export const note = (s, deg) => { const n = s.scale.length; return s.root + 12 * Math.floor(deg / n) + s.scale[((deg % n) + n) % n]; };
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** calls play(name, midi, time, length, loudness) for every note of one beat */
export function beat(s, k, lvl, play, rnd = Math.random) {
  const bar = Math.floor(k / s.bar), b = k % s.bar, c = s.ch[bar % s.ch.length], B = 60 / s.bpm, N = (d) => note(s, d);
  if (b === 0) { for (const d of [0, 2, 4]) play('pad', N(c + d) + 12, 0, s.bar * B * 1.04, .5); if (lvl >= 1) play('sub', N(c), 0, B * (s.bar === 3 ? .9 : 1.4), 1); }
  const p = s.pluck; if (p === 'harp') for (let i = 0; i < 2; i++) play('harp', N(c + [0, 4, 7, 9, 7, 4][(b * 2 + i) % 6]) + 12, i * B / 2, B, .5);
  if (p === 'oom') { if (b && (lvl >= 1 || bar % 2 === 0)) for (const d of [2, 4]) play('harp', N(c + d) + 12, 0, B * .5, .42); }
  if (p === 'tremolo') for (let i = 0; i < (lvl >= 1 ? 4 : 2); i++) play('balalaika', N(c + (b % 2 ? 4 : 2) + (i % 2) * 2) + 12, i * B / (lvl >= 1 ? 4 : 2), B / 4, .34 + .16 * (i === 0));
  if (p === 'chug' && lvl >= 1) for (let i = 0; i < 4; i++) play(i % 2 ? 'chuffs' : 'chuff', 60, i * B / 4, .06, i ? .35 : .7);
  if (p === 'chug') for (let i = 0; i < 2; i++) play('balalaika', N(c + (i ? 4 : 0)), i * B / 2, B / 3, .5); if (p === 'clock') { play('tick', b % 2 ? 76 : 72, 0, .05, .5); if (lvl >= 1) for (let i = 0; i < 2; i++) play('harp', N(c + [0, 4, 2, 4, 7, 4, 2, 4][(b * 2 + i) % 8]) + 12, i * B / 2, B * .7, .4); }
  if (lvl >= 1) { if (s.bar === 4) { if (b === 2) play('sub', N(c + 4) - 12, 0, B, .8); if (b === 3 && bar % 2) play('sub', N(c + 2), B / 2, B * .5, .7); } play('hat', 60, B / 2, .05, .4); }
  if (lvl >= 2) { if (b === 0 || (s.bar === 4 && b === 2 && s.bpm > 120)) play('kick', 40, 0, .3, 1); if (s.bar === 3 ? b === 2 && bar % 2 : b % 2 === 1) play('snare', 60, 0, .2, .7); if (bar % 4 === 3 && b === s.bar - 1) for (let i = 0; i < 4; i++) play('snare', 60, i * B / 4, .1, .3 + i * .12); for (let i = 0; i < 2; i++) play('hat', 60, i * B / 2, .04, .5); if (b === 0) for (const d of [0, 2, 4]) play('brass', N(c + d), 0, B * .9, .6); if (s.bar === 4 && b === 2) play('brass', N(c + 4), B / 2, B * .4, .5); }
  const L = Math.max(...s.tune.map((t) => t[0] + t[2])), bars = Math.ceil(L / s.bar), rest = lvl >= 3 ? 0 : bars; if (lvl >= 3 || s.base || (lvl === 0 && bar % (bars * 3) < bars)) { const at = k % ((bars + (s.base ? rest / 2 | 0 : 0)) * s.bar); for (const [t, d, l] of s.tune) if (t >= at && t < at + 1) { play(s.lead, N(d) + 12, (t - at) * B, l * B, lvl >= 3 ? .85 : .45); if (lvl >= 3 && s.lead !== 'choir') play('low', N(d), (t - at) * B, l * B, .35); } }
  void rnd;
}

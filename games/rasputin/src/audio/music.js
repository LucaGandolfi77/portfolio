/** Original music in the manner of Russian and Moscow songs of the early 1900s: urban romance, salon waltz, barge chorus, trepak, bell ringing, workers' march, chastushka.
 *  No existing melody is quoted. A tune is written as notes and beats ('a4:2 b4 c5:.5', no number = one beat), one chord to a bar ('Dm', 'A7', 'C/G' = half and half).
 *  The arrangement grows with the fight: 0 a soloist and a quiet accompaniment, 1 bass and afterbeats, 2 drums and the whole band, 3 second voices, brass and choir. */
const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
export const midi = (s) => { const m = /^([a-g])(#|b)?(\d)$/.exec(s); return 12 * (+m[3] + 1) + SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
export const chord = (s) => { const m = /^([A-G])(#|b)?(m)?(7)?$/.exec(s), r = (SEMI[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + 12) % 12; return [r, (r + (m[3] ? 3 : 4)) % 12, (r + 7) % 12, ...(m[4] ? [(r + 10) % 12] : [])]; };
const part = (ch, tune) => { let t = 0; const T = tune.replace(/\|/g, ' ').trim().split(/\s+/).map((x) => { const [n, l = '1'] = x.split(':'), o = [t, midi(n), +l]; t += +l; return o; }); return { ch: ch.trim().split(/\s+/).map((c) => c.split('/').map(chord)), tune: T, beats: t }; };
export const SONGS = {
  // an urban romance: seven-string guitar, a violin that has had a drink
  titolo: { bpm: 80, vol: 1.7, voice: [1, 1], bar: 3, lead: 'skripka', second: 'bajan', style: 'romans', form: 'ABAB', base: 1,
    A: part('Am Am Dm Dm E7 E7 Am E7', 'a4:2 b4 | c5:2 e5 | f5:2 d5 | a4:2 d5 | c5:1.5 b4:.5 g#4 | b4:2 e4 | c5 b4 a4 | b4:2 g#4'),
    B: part('Dm G7 C C Dm Am E7 Am', 'd5 f5 a5 | g5:2 f5 | e5:1.5 d5:.5 e5 | c5:2 g4 | f5:2 e5 | e5 c5 a4 | b4:1.5 c5:.5 g#4 | a4:3') },
  // a salon waltz for a ballroom that runs on springs
  palazzo: { bpm: 162, voice: [1.75, 1], bar: 3, lead: 'skripka', solo: 'celesta', second: 'klarnet', style: 'vals', form: 'AABB',
    A: part('Dm Dm A7 A7 A7 A7 Dm Dm Dm D7 Gm Gm Gm Dm A7 Dm', 'a4 d5 f5 | e5:2 d5 | c#5:2 e5 | g5:2 e5 | g5 f5 e5 | c#5:2 a4 | f5:2 e5 | d5:3 | a4 d5 f5 | a5:2 f#5 | g5:2 a5 | bb5:3 | g5 a5 bb5 | a5:2 f5 | e5 f5 c#5 | d5:3'),
    B: part('F F C7 C7 C7 C7 F F Gm Gm Dm Dm A7 A7 A7 Dm', 'c5 f5 a5 | a5:2 g5 | bb5 a5 g5 | e5:3 | c5 e5 g5 | g5:2 e5 | a5 g5 f5 | c5:3 | d5 g5 bb5 | bb5:2 a5 | a5 g5 f5 | d5:3 | c#5 e5 g5 | bb5:2 g5 | g5 e5 c#5 | d5:3') },
  // men hauling something heavy out of the ice, and singing about it
  canali: { bpm: 118, voice: [2.6, 1], bar: 4, lead: 'hor', solo: 'domras', second: 'domras', style: 'artel', form: 'AABB',
    A: part('Gm Gm Cm Gm Bb F D7 Gm', 'd4 g4 bb4 a4 | g4:3 d4 | eb5:2 d5 c5 | bb4:3 g4 | d5:1.5 c5:.5 bb4 d5 | c5:2 a4 f4 | a4 bb4:.5 a4:.5 f#4 d4 | g4:4'),
    B: part('Eb Bb Cm Gm Eb F D7 Gm', 'g4 bb4 eb5:2 | d5:3 bb4 | c5 d5 eb5 c5 | d5:2 g4:2 | bb4 eb5 g5:2 | f5:2 c5 a4 | d5:1.5 c5:.5 a4 f#4 | g4:4') },
  // a trepak on rails: two balalaikas, a bayan, wooden spoons
  treno: { bpm: 156, duo: 'bajan', voice: [2.5, 1.7], bar: 4, lead: 'balalaika', second: 'bajan', style: 'trepak', form: 'AABB',
    A: part('Em Am B7 Em Em Am B7 Em', 'e5:.5 f#5:.5 g5:.5 e5:.5 b4 b4 | c5:.5 d5:.5 e5:.5 c5:.5 a4 a4 | b4:.5 c5:.5 d#5:.5 f#5:.5 a5:.5 f#5:.5 d#5:.5 b4:.5 | g5:.5 f#5:.5 e5 e5 b4 | e5:.5 g5:.5 b5:.5 g5:.5 e5 g5 | a5:.5 g5:.5 e5:.5 d5:.5 c5 e5 | d#5:.5 e5:.5 f#5:.5 a5:.5 f#5:.5 e5:.5 d#5:.5 f#5:.5 | e5 b4 e5:2'),
    B: part('G D7 D7 G Am Em B7 Em', 'd5:.5 b4:.5 d5:.5 g5:.5 b5 g5 | a5:.5 f#5:.5 d5:.5 f#5:.5 a5 a5 | c5:.5 d5:.5 f#5:.5 a5:.5 c6 a5 | b5:.5 a5:.5 g5 g5:2 | c6:.5 b5:.5 a5:.5 e5:.5 c5 e5 | b5:.5 a5:.5 g5:.5 e5:.5 b4 e5 | f#5:.5 g5:.5 a5:.5 f#5:.5 d#5:.5 f#5:.5 b4 | e5 e5 e5:2') },
  // Moscow on a holiday: great bells below, small bells chattering above
  torre: { bpm: 108, voice: [2.3, 1.9], bar: 4, lead: 'pianino', solo: 'gusli', second: 'kolokol', style: 'zvon', form: 'AABB',
    A: part('Dm C Bb A7 Dm Gm A7 Dm', 'd5:2 f5 e5 | c5:2 g4:2 | d5:2 bb4 d5 | c#5:3 a4 | f5:2 a5 f5 | g5:1.5 f5:.5 d5:2 | e5 c#5 a4 c#5 | d5:4'),
    B: part('F C Gm Dm Bb Gm A7 A7', 'a5:2 f5:2 | g5:2 e5:2 | bb5 a5 g5:2 | f5:3 d5 | f5 d5 bb4:2 | d5 g5 bb5:2 | a5:2 g5 e5 | c#5:4') },
  // a workers' march with a boiler for a drum
  caldaia: { bpm: 132, voice: [1, 1], bar: 4, lead: 'hor', solo: 'klarnet', second: 'truba', style: 'marsh', form: 'AABB',
    A: part('Cm Cm Fm G7 Cm Ab G7 Cm', 'g4:1.5 g4:.5 c5 d5 | eb5:3 c5 | f5:1.5 eb5:.5 c5 ab4 | b4:2 g4:2 | c5:1.5 d5:.5 eb5 g5 | ab5:2 eb5 c5 | d5 f5:.5 eb5:.5 d5 b4 | c5:4'),
    B: part('Eb Bb Fm Cm Ab Fm G7 G7', 'g5:1.5 f5:.5 eb5 bb4 | d5:1.5 eb5:.5 f5:2 | ab5 g5 f5 c5 | eb5:3 g4 | ab4 c5 eb5:2 | f5:1.5 eb5:.5 c5 ab4 | b4 d5 g5 f5 | d5:2 b4:2') },
  // a chastushka from Dunja's gramophone
  bottega: { bpm: 122, vol: 1.6, voice: [1.25, 1], bar: 4, lead: 'bajan', second: 'balalaika', style: 'chastushka', form: 'AABA', base: 1, disc: 1,
    A: part('G C/G D7 G G C D7 G', 'd5:.5 d5:.5 e5:.5 d5:.5 b4 g4 | e5:.5 e5:.5 g5:.5 e5:.5 d5:2 | c5:.5 c5:.5 d5:.5 c5:.5 a4 f#4 | b4:.5 a4:.5 g4 g4:2 | g5:.5 g5:.5 a5:.5 g5:.5 d5 b4 | c5:.5 e5:.5 g5:.5 e5:.5 c5:2 | d5:.5 c5:.5 a4:.5 c5:.5 f#4 a4 | g4 b4 g4:2'),
    B: part('Em B7 Em Am D7 G D7 G', 'e5 g5:.5 f#5:.5 e5 b4 | d#5 f#5:.5 e5:.5 d#5 b4 | e5:.5 f#5:.5 g5:.5 a5:.5 b5 g5 | a5 e5 c5:2 | a5:.5 f#5:.5 d5:.5 f#5:.5 a5 c5 | b4:.5 d5:.5 g5 d5 b4 | c5:.5 a4:.5 f#4:.5 a4:.5 d5 f#4 | g4 d5 g4:2') },
  // morning in a Moscow courtyard, upright piano, windows open
  finale: { bpm: 96, vol: 1.7, voice: [2, 1], bar: 3, lead: 'skripka', solo: 'pianino', second: 'bajan', style: 'romans', form: 'ABAB', base: 1,
    A: part('Am Dm G7 C F Dm E7 Am', 'e5:2 c5 | d5 f5 a5 | g5:2 f5 | e5:3 | f5 a5 c6 | a5:2 f5 | e5:1.5 d5:.5 b4 | c5 b4 a4'),
    B: part('C C G7 C Dm Am E7 Am', 'g5:2 e5 | c5 e5 g5 | f5:2 d5 | e5:3 | f5 e5 d5 | c5:2 a4 | g#4 b4 d5 | a4:3') },
};
export const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** pitch class to a real note at or above `from` */
const up = (pc, from) => from + ((pc - from) % 12 + 12) % 12;
/** the voice a singer beside you would find: a chord note, a third or more below */
export const under = (m, ch) => { for (let k = m - 3; k > m - 13; k--) if (ch.includes(((k % 12) + 12) % 12)) return k; return m - 12; };
const TREM = { balalaika: 'balalaikas', domra: 'domras' };
/** calls play(name, midi, time, length, loudness, is it the tune?) for every note of one beat */
export function beat(s, k, lvl, play) {
  const secs = [...s.form]; let at = k, i = 0; const total = secs.reduce((n, q) => n + s[q].beats, 0), round = Math.floor(k / total); at %= total; while (at >= s[secs[i]].beats) at -= s[secs[i++]].beats;
  const P = s[secs[i]], bar = Math.floor(at / s.bar), b = at % s.bar, cs = P.ch[bar], ch = cs[Math.min(cs.length - 1, Math.floor(b / s.bar * cs.length))], B = 60 / s.bpm, st = s.style, last = bar === P.ch.length - 1, full = lvl >= 2, bass = up(ch[0], 28), fifth = up(ch[2], 28), v3 = [ch[1], ch[2], ch[0]].map((p) => up(p, 57)), D = (n, m, t, d, v, tune) => play(n, m, t * B, d * B, v * (s.vol || 1), tune);
  // accompaniment, each dance with its own habit
  if (st === 'romans') {
    if (b === 0) D('gitara', up(ch[0], 40), 0, 2.6, .80); const f = [up(ch[0], 52), ...v3].sort((x, y) => x - y); if (b === 0) D('gitara', f[1], .5, 1.5, .40); else { D('gitara', f[b + 1], 0, 1.6, .48); D('gitara', f[b === 1 ? 2 : 1], .5, 1.2, .36); } if (b === 0) for (const m of v3.slice(0, 2)) D('bajan', m, 0, s.bar, .16); if (b === 0 && bar % 2 === 0) D('basso', bass, 0, 1.5, .55);
    if (last && b === 2) [0, 1, 2].forEach((q) => D('gitara', up(ch[2 - q], 64 - q * 4), q / 3, .8, .4));
  }
  if (st === 'vals') { if (b === 0) { D(lvl ? 'basso' : 'pianino', bar % 2 && ch.length < 4 ? fifth : bass, 0, 1.1, lvl ? .95 : .55); D('pianino', up(ch[0], 40), 0, 1, .5); } else for (const m of v3) D('pianino', m, 0, .55, b === 1 ? .34 : .28); if (lvl && b === 0) for (const m of v3.slice(0, 2)) D('bajan', m, 0, 2.8, .16); }
  if (st === 'artel') {
    if (b === 0) { for (const m of [up(ch[0], 43), up(ch[2], 43)]) D('hor', m, 0, 3.9, lvl ? .24 : .17); } if (lvl && (b === 0 || b === 2)) D('basso', b ? fifth : bass, 0, 1.7, 1); for (let q = 0; q < 2; q++) D('domra', up(ch[(b * 2 + q) % 3], 55), q / 2, .5, lvl ? .30 : .22);
    if (lvl && b === 3) D('tuba', up(ch[2], 36), .5, .45, .5);
  }
  if (st === 'trepak') { D(lvl ? 'basso' : 'gitara', b % 2 ? (lvl ? fifth : fifth + 12) : (lvl ? bass : bass + 12), 0, .6, lvl ? .72 : .5); for (const m of v3) D('balalaika', m, .5, .35, .30); if (lvl) { D('balalaika', v3[2], .75, .2, .22); for (const m of v3.slice(0, 2)) D('bajan', m, .5, .32, .22); } }
  if (st === 'zvon') {
    if (b === 0) D('kolokol', up(ch[0], 38), 0, 4, bar % 2 ? .6 : 1); if (lvl) for (let q = 0; q < 2; q++) D('kolokol', up(ch[[0, 2, 1, 2, 0, 1, 2, 1][b * 2 + q]], 74), q / 2, .5, .15 + (q ? 0 : .05)); for (let q = 0; q < 2; q++) D('gusli', up(ch[[0, 1, 2, 1][(b * 2 + q) % 4]], b < 2 ? 50 : 57), q / 2, 1.4, .28); D('tick', b % 2 ? 76 : 72, 0, .05, .32); if (lvl && b % 2 === 0) D('basso', b ? fifth : bass, 0, 1.5, .9);
  }
  if (st === 'marsh') { if (b % 2 === 0) { D('tuba', b ? up(ch[2], 31) : up(ch[0], 31), 0, .8, .85); if (lvl) D('basso', b ? fifth : bass, 0, 1, .7); } else for (const m of v3) D(lvl ? 'truba' : 'bajan', m, 0, .4, .20); if (lvl) for (let q = 0; q < 4; q++) D(q % 2 ? 'chuffs' : 'chuff', 60, q / 4, .06, q ? .16 : .34); }
  if (st === 'chastushka') { D('basso', b % 2 ? fifth : bass, 0, .7, .8); for (const m of v3) D('balalaika', m, .5, .3, .26); if (b % 2) D('lozhki', 60, .5, .1, .3); }
  // wood, skin and jingles
  if (lvl >= 1 && st === 'trepak') { D('lozhki', 60, .5, .1, .40); if (b === 3) D('lozhki', 60, .75, .1, .3); } if (lvl === 1 && st !== 'trepak' && b === s.bar - 1) D('buben', 60, 0, .2, .22);
  if (full) {
    if (b === 0 || (s.bar === 4 && b === 2)) D('bolshoj', 40, 0, .5, .85); if (s.bar === 4 ? b % 2 === 1 : b > 0) D('malyj', 60, 0, .2, s.bar === 3 ? .20 : .42); D('buben', 60, .5, .2, .20); if (st === 'trepak' && b % 2) D('treshotka', 60, 0, .2, .22); if (last && b === s.bar - 1) for (let q = 0; q < 4; q++) D('malyj', 60, q / 4, .1, .22 + q * .09);
    if (st === 'marsh' && b === 0) for (let q = 1; q < 3; q++) D('malyj', 60, .5 + q / 4, .1, .24);
  }
  // the song itself. While nobody shoots it comes and goes, as from another room.
  const sing = lvl >= 2 || s.base || (i + round) % 2 === 0, soft = lvl < 2, who = soft && s.solo ? s.solo : s.lead;
  if (sing) for (const [t, m, l] of P.tune) if (t >= at && t < at + 1) {
    const x = t - at, long = l >= 1.5, v = (soft ? .62 * s.voice[0] : .92 * s.voice[1]) * (t % s.bar === 0 ? 1.05 : .95), nm = long && TREM[who] ? TREM[who] : who; D(nm, who === 'hor' ? m - 12 : m, x, l * .98, v, true); if (who === 'balalaika' && !long && l === 1) D(who, m, x + .5, .45, v * .55);
    if (s.duo && !soft) D(s.duo, m, x, l * .92, .8, true);
    if (lvl >= 3 || (s.base && secs[i] === 'B')) { const u = under(m, ch); D(TREM[s.second] && long ? TREM[s.second] : s.second, s.second === 'kolokol' ? u + 12 : u, x, l * .96, lvl >= 3 ? .5 : .3); } if (lvl >= 3 && st !== 'romans') { if (who !== 'hor') D('hor', m - 12, x, l, .34); else D('truba', m, x, l * .9, .34); }
  }
  if (lvl >= 3 && b === 0) for (const m of [up(ch[0], 48), up(ch[2], 48)]) D('truba', m, 0, s.bar * .5, .22);
}
/** every (instrument, note) a song can ask for, so that they can be prepared before they are heard */
export function needs(s) { const total = [...s.form].reduce((n, q) => n + s[q].beats, 0), out = new Map(); for (const l of [0, 1, 2, 3]) for (let k = 0; k < total * 2; k++) beat(s, k, l, (n, m) => out.set(`${n}:${m}`, [n, m])); return [...out.values()]; }

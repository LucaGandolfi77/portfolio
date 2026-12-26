// Fixtures, table and cup draw. Pure functions over plain data.
/** Double round robin by the circle method; returns rounds of [home, away]. */
export function roundRobin(ids, rng) {
  const t = rng.shuffle(ids.slice()), n = t.length, first = [];
  for (let r = 0; r < n - 1; r++) { const m = []; for (let i = 0; i < n / 2; i++) { const a = t[i], b = t[n - 1 - i]; m.push((i === 0 ? r % 2 : i % 2) ? [b, a] : [a, b]); } first.push(m); t.splice(1, 0, t.pop()); }
  return [...first, ...first.map((m) => m.map(([a, b]) => [b, a]))];
}
/** The season week by week: 14 league rounds with the four cup rounds between them. */
export const WEEKS = []; for (let r = 0; r < 14; r++) { WEEKS.push({ type: 'L', r }); if (r % 3 === 2 && r < 12) WEEKS.push({ type: 'C', r: (r - 2) / 3 }); }
export const CUP_ROUNDS = 4;
export function table(ids, results) {
  const T = new Map(ids.map((id) => [id, { id, p: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, pts: 0, form: [] }]));
  for (const { h, a, s } of results) { const H = T.get(h), A = T.get(a); if (!H || !A) continue; H.p++; A.p++; H.gf += s[0]; H.ga += s[1]; A.gf += s[1]; A.ga += s[0]; const k = Math.sign(s[0] - s[1]); if (k > 0) { H.w++; A.l++; H.pts += 3; } else if (k < 0) { A.w++; H.l++; A.pts += 3; } else { H.d++; A.d++; H.pts++; A.pts++; } H.form.push(k > 0 ? 'w' : k ? 'l' : 'd'); A.form.push(k < 0 ? 'w' : k ? 'l' : 'd'); }
  const between = (x, y) => { let k = 0; for (const { h, a, s } of results) { if (h === x && a === y) k += Math.sign(s[0] - s[1]) * 3 + (s[0] - s[1]) * 0.01; if (h === y && a === x) k -= Math.sign(s[0] - s[1]) * 3 + (s[0] - s[1]) * 0.01; } return k; };
  // points, goal difference, goals scored, the matches between them, then the alphabet
  return [...T.values()].sort((x, y) => y.pts - x.pts || (y.gf - y.ga) - (x.gf - x.ga) || y.gf - x.gf || between(y.id, x.id) || (x.id < y.id ? -1 : 1));
}
/** Cup: the first round pairs a top club with a lower one, played at the smaller ground. */
export function cupDraw(top, low, rng) { const a = rng.shuffle(top.slice()), b = rng.shuffle(low.slice()); return a.map((t, i) => [b[i], t]); }
export function cupNext(winners, rng) { const w = rng.shuffle(winners.slice()), out = []; for (let i = 0; i < w.length; i += 2) out.push([w[i], w[i + 1]]); return out; }

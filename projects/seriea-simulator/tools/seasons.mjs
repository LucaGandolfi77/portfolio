// Whole careers without a screen. node tools/seasons.mjs [careers] [seasons] [club] [style]
import { newGame, myFixture, applyMatch, delegate, otherMatches, closeWeek, choose, seasonOver, finishSeason, nextSeason, standings, strength, mine, buy, sell, offer, division, sideFor } from '../js/season/season.js';
import { overall } from '../js/engine/people.js';
import { PLANS, PLAN_IDS, planEdge } from '../js/engine/tactics.js';
import { Rng } from '../js/engine/rng.js';
const [N = 6, Y = 3, who = 'borgorivo', style = 'sensato'] = process.argv.slice(2); const R = { sc: {}, g: 0, m: 0, d: 0, pts1: [], pts8: [], pos: [], fate: {}, cash: [], str: [], hurt: 0, ban: 0, big: 0, ch: {} };
for (let i = 0; i < +N; i++) {
  const g = newGame({ seed: 100 + i, me: who }), rng = new Rng(i + 9); for (let y = 0; y < +Y; y++) {
    while (!seasonOver(g)) {
      const f = myFixture(g); if (g.event) choose(g, style === 'caso' ? 1 : 0); if (style === 'sensato') { g.train = mine(g).squad.reduce((s, p) => s + p.energy, 0) / mine(g).squad.length < 84 ? 'riposo' : 'tecnica'; if (f) { const o = f.h === g.me ? f.a : f.h, op = sideFor(g, o).plan; mine(g).plan = PLAN_IDS.filter((p) => PLANS[p].beats.includes(op))[0]; } const w = mine(g).squad.filter((p) => p.role !== 'GK').sort((a, b) => overall(a) - overall(b))[0]; const b = g.market.filter((p) => p.ask < g.cash && p.role !== 'GK' && overall(p) > strength(g, g.me) + 1).sort((a, b) => overall(b) - overall(a))[0]; if (b) { if (mine(g).squad.length > 21) sell(g, w.id); buy(g, b.id); } } else if (style === 'caso') { mine(g).plan = rng.pick(PLAN_IDS); g.mentality = rng.pick(['prudente', 'offensiva', 'equilibrata']); g.intensity = rng.pick(['alta', 'bassa']); g.train = 'fisico'; g.lineup = rng.shuffle(mine(g).squad.slice()).slice(0, 11).map((p) => p.id); }
      if (f) applyMatch(g, f, delegate(g)); for (const _ of otherMatches(g)); closeWeek(g); R.hurt += mine(g).squad.filter((p) => p.hurt).length; R.ban += mine(g).squad.filter((p) => p.ban).length;
    }
    for (const r of g.results) if (r.comp === 'L') { const k = r.s.slice().sort((a, b) => b - a).join('-'); R.sc[k] = (R.sc[k] || 0) + 1; R.g += r.s[0] + r.s[1]; R.m++; R.d += r.s[0] === r.s[1]; R.big += Math.abs(r.s[0] - r.s[1]) > 3; }
    for (const d of [1, 2]) { const T = standings(g, d); R.pts1.push(T[0].pts); R.pts8.push(T[7].pts); } const s = finishSeason(g); R.pos.push(`${s.d}:${s.pos}`); (R.mine ??= []).push(s.pts + (s.d === 1 ? 0 : 0)); (R.first ??= []); if (y === 0) R.first.push(s.pts); R.fate[s.fate] = (R.fate[s.fate] || 0) + 1; R.cash.push(g.cash); R.str.push(+strength(g, g.me).toFixed(1)); R.ch[s.champion] = (R.ch[s.champion] || 0) + 1; nextSeason(g);
  }
}
const avg = (l) => (l.reduce((a, b) => a + b, 0) / l.length).toFixed(1);
console.log(`${who} ${style} | punti medi`, avg(R.mine), 'prima stagione', avg(R.first), `| partite ${R.m} gol ${(R.g / R.m).toFixed(2)} pari ${Math.round((R.d / R.m) * 100)}% scarti>3 ${(R.big / R.m * 100).toFixed(1)}%`, '| primi', avg(R.pts1), 'ultimi', avg(R.pts8), '| esiti', JSON.stringify(R.fate), '| posizioni', R.pos.join(' '), '| cassa', R.cash.join(','), '| forza', R.str.join(','), '| campioni', JSON.stringify(R.ch), '| risultati', Object.entries(R.sc).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([k, v]) => `${k} ${Math.round((v / R.m) * 100)}%`).join(' '));

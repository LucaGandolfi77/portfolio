/* Economy simulation: runs the REAL meta functions (applyMatch, upgrades, stakes, league settle)
 * with a fast match-outcome model instead of rendering matches. Used by test/economy.test.mjs
 * and by `node tools/economy-sim.mjs --write` which regenerates docs/ECONOMIA.md. */

import { writeFileSync } from 'node:fs';
import { defaults } from '../js/meta/save.js';
import { applyMatch, ensureSeason, nextOpponent, draftOffer, chooseDraft, claimSeasonGoals, arenaIndex } from '../js/meta/progression.js';
import { canUpgrade, doUpgrade, maxStake, oddsFor, ownMatchProbability, deckLevel, levelCap, FLOOR } from '../js/meta/economy.js';
import { ensureLeague, pick } from '../js/meta/league.js';
import { LEAGUE_P } from '../js/data/league-odds.js';
import { makeRng } from '../js/core/rng.js';
import { settleStake } from '../js/meta/economy.js';

export const PROFILES = {
  nostake: { label: 'Pronostici spenti', staking: false },
  prudente: { label: 'Prudente (10% del tetto, solo favoriti)', staking: true, own: 0.1, league: 0.1, side: 'fav' },
  massimo: { label: 'Sempre al tetto', staking: true, own: 1, league: 1, side: 'fav' },
  azzardo: { label: 'Sempre al tetto sugli sfavoriti', staking: true, own: 1, league: 1, side: 'dog' }
};

const BASE_P = { facile: 0.7, normale: 0.55, difficile: 0.42 }; // measured vs bots (see README)

/** Fast league settle that mirrors meta/league.advance() money flow without running the engine. */
function fastLeague(state, rng) {
  const L = ensureLeague(state);
  L.progress++;
  if (L.progress < 2) return 0;
  let net = 0;
  L.fixtures.forEach((f, i) => {
    const p = LEAGUE_P[`${f.a}|${f.b}`] ?? (1 - (LEAGUE_P[`${f.b}|${f.a}`] ?? 0.5));
    const outcome = rng() < 0.03 ? 'draw' : rng() < p ? 'a' : 'b';
    const pk = L.picks[i];
    if (pk) { const res = outcome === 'draw' ? 'draw' : outcome === pk.side ? 'win' : 'loss'; const n = settleStake(pk.stake, pk.odds, res); state.coins += pk.stake + n; net += n; }
  });
  L.round++; L.fixtures = null; L.picks = {}; state.league = { ...L, fixtures: null };
  ensureLeague(state);
  return net;
}

export function simulate(profileId, seed = 1, matches = 400, difficulty = 'normale') {
  const P = PROFILES[profileId]; const rng = makeRng(`eco-${profileId}-${seed}`);
  const s = defaults('it'); s.settings.staking = P.staking; s.settings.difficulty = difficulty; s.tutorial.done = true;
  const start = new Date('2027-01-01T10:00:00Z');
  ensureSeason(s, start);
  const trace = []; let belowFloor = 0, minCoins = s.coins, upgrades = 0, firstCapAt = null;
  for (let i = 0; i < matches; i++) {
    const now = new Date(start.getTime() + i * 3 * 3600e3); // ~8 matches a day
    const opp = nextOpponent(s);
    // league picks
    if (P.staking) {
      const L = ensureLeague(s);
      L.fixtures.forEach((f, k) => {
        const favA = f.p >= 0.5; const side = (P.side === 'fav') === favA ? 'a' : 'b';
        const budget = maxStake(s.coins + Object.values(L.picks).reduce((a, x) => a + x.stake, 0));
        if (k === 0) pick(s, k, side, Math.round(budget * P.league));
      });
    }
    // own match
    const pModel = ownMatchProbability(s, opp.level, opp.difficulty);
    let stake = 0, odds = 0;
    if (P.staking) {
      const want = P.side === 'fav' ? pModel >= 0.5 : pModel < 0.5;
      if (want || P.own === 1) stake = Math.max(0, Math.round(maxStake(s.coins) * P.own));
      if (stake < 10) stake = 0;
      odds = oddsFor(pModel);
      s.coins -= stake;
    }
    const lvlGap = deckLevel(s) - opp.level;
    const pTrue = Math.min(0.92, Math.max(0.08, BASE_P[difficulty] + 0.08 * lvlGap));
    const roll = rng(); const result = roll < 0.03 ? 'draw' : roll < 0.03 + pTrue * 0.97 ? 'win' : 'loss';
    const cardUse = Object.fromEntries(s.deck.map(id => [id, 1 + Math.floor(rng() * 3)]));
    s.coins += stake;
    applyMatch(s, { result, score: [12, 10], stats: { cardUse }, difficulty, coachId: opp.coach.id, stake, odds, fires: rng() < 0.3 ? 1 : 0 }, now);
    if (P.staking) fastLeague(s, rng); else ensureLeague(s).progress++;
    claimSeasonGoals(s);
    while (s.drafts > 0) { const o = draftOffer(s); if (!o) break; chooseDraft(s, o[0]); if (!s.deck.includes(o[0]) && s.owned[o[0]]) { /* keep deck stable */ } }
    // upgrade policy: cheapest available upgrade on deck cards
    let did = true;
    while (did) {
      did = false;
      const arena = arenaIndex(s.trophies);
      const options = s.deck.filter(id => canUpgrade(s, id, arena).ok).sort((a, b) => s.owned[a].level - s.owned[b].level);
      if (options.length) { doUpgrade(s, options[0], arena); upgrades++; did = true; }
    }
    if (firstCapAt == null && s.deck.every(id => s.owned[id].level >= levelCap(arenaIndex(s.trophies))) && arenaIndex(s.trophies) >= 1) firstCapAt = i + 1;
    if (s.coins < FLOOR) belowFloor++;
    minCoins = Math.min(minCoins, s.coins);
    trace.push({ coins: s.coins, trophies: s.trophies, arena: arenaIndex(s.trophies), deckLevel: deckLevel(s) });
  }
  return { trace, belowFloor, minCoins, upgrades, firstCapAt, final: s };
}

function median(a) { const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; }
function q(a, k) { const b = a.slice().sort((x, y) => x - y); return b[Math.min(b.length - 1, Math.floor(b.length * k))]; }

export function report(seeds = 100, matches = 400) {
  const rows = {};
  for (const id of Object.keys(PROFILES)) {
    const runs = Array.from({ length: seeds }, (_, i) => simulate(id, i + 1, matches));
    const at = n => runs.map(r => r.trace[n - 1].coins);
    rows[id] = {
      c50: median(at(50)), c100: median(at(100)), c200: median(at(200)), c400: median(at(matches)),
      p90_400: q(at(matches), 0.9), p10_400: q(at(matches), 0.1),
      min: Math.min(...runs.map(r => r.minCoins)), below: median(runs.map(r => r.belowFloor)),
      trophies400: median(runs.map(r => r.trace[matches - 1].trophies)), deck400: median(runs.map(r => r.trace[matches - 1].deckLevel)),
      arena100: median(runs.map(r => r.trace[99].arena)), deck100: median(runs.map(r => r.trace[99].deckLevel))
    };
  }
  return rows;
}

if (process.argv[1] && process.argv[1].endsWith('economy-sim.mjs')) {
  const seeds = 100, matches = 400;
  const r = report(seeds, matches);
  const lines = Object.entries(r).map(([id, x]) => `| ${PROFILES[id].label} | ${x.c50} | ${x.c100} | ${x.c200} | ${x.c400} | ${x.p10_400}–${x.p90_400} | ${x.min} | ${x.below} | ${x.trophies400} | ${x.deck100.toFixed(1)} / ${x.deck400.toFixed(1)} |`);
  const md = `# Simulazione economica

Generato da \`node tools/economy-sim.mjs --write\`: ${seeds} giocatori simulati per profilo, ${matches} partite ciascuno a difficoltà Normale (circa 8 partite al giorno).
La simulazione usa le **vere** funzioni del gioco (\`applyMatch\`, potenziamenti, tetto alle puntate, quote, saldo della Lega). Solo l'esito delle partite è estratto da un modello di probabilità (55% a Normale, +8 punti per livello di vantaggio) invece di giocarle.
Ogni giocatore simulato fa sempre il potenziamento più economico disponibile per il proprio mazzo.

| Profilo | Monete a 50 | a 100 | a 200 | a 400 | 10°–90° perc. a 400 | Minimo visto | Partite sotto 50 (mediana) | Coppe a 400 | Livello mazzo a 100 / 400 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
${lines.join('\n')}

## Come leggerla

- **Nessuna corsa al rialzo**:
  - Le monete servono ai potenziamenti, il cui costo cresce col livello (\`40 × livello^1,7\`).
  - Il tetto di livello per campo impedisce di accumulare un vantaggio enorme.
  - Puntare ha valore atteso negativo: il margine del 5% è dichiarato.
  - Per questo chi punta molto **non** guadagna più di chi gioca senza puntare.
- **Niente obbligo di "grind"**:
  - Il mazzo sale di livello giocando normalmente.
  - Chi non punta mai ha lo stesso percorso di coppe e di carte: le coppe dipendono solo dalle partite.
- **Ritorno gratuito**:
  - Sotto 50 monete ogni partita porta il saldo ad almeno 60 (il "Rimbalzo").
  - Il saldo minimo non è mai negativo e nessun profilo resta bloccato.
`;
  if (process.argv.includes('--write')) writeFileSync(new URL('../docs/ECONOMIA.md', import.meta.url), md);
  console.log(md);
}

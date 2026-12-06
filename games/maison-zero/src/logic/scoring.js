/* The show engine: a collection + staging + seating (+ crisis) → scores, KPIs and a review.
 * Pure and deterministic given `seed`. */
import { coherence } from './coherence.js';
import { SEASONS } from './calendar.js';
import { evaluateSeating, resolveDrama } from './frontrow.js';
import { resolveCrisis } from './crisis.js';
import { stagingFit, VENUE, TRACK } from './staging.js';
import { HOUSES, dnaAffinity } from './houses.js';
import { editorPerfectEligible, splitToeUnlocked, upcycled, pureCraftsmanship, finaleMatchesColourOfYear, ANONYMITY } from './eggs.js';
import { writeReview } from './critic.js';
import { rng, clamp } from './rng.js';

export const HYPE_COOL = 0.8;
const avg = xs => xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
const half = v => Math.round(v * 2) / 2;

/* input: { state, event, looks, setup, seating, crisis, crisisChoice } */
export function evaluateShow(input) {
  const { state, event, looks, setup, seating = [], crisis = null, crisisChoice = null } = input;
  const season = event.season;
  const S = SEASONS[season];
  const random = rng(`${state.seed}:show:${event.n}`);
  const coh = coherence(looks, season);
  const stats = coh.stats;
  const tags = stats.flatMap(s => s.tags);
  const staging = stagingFit(setup, tags);
  const seatEval = evaluateSeating(seating);
  const drama = resolveDrama(seatEval, random);
  const crisisFx = crisis && crisisChoice ? resolveCrisis(crisis, crisisChoice, { season, seating }) : null;
  const bpm = TRACK[setup.track]?.bpm ?? 128;

  const tagCount = {};
  for (const t of tags) tagCount[t] = (tagCount[t] || 0) + 1;
  const dominant = Object.entries(tagCount).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] || 'minimal';

  const craftAvg = avg(stats.map(s => s.craft));
  const avantAvg = avg(stats.map(s => s.avant));
  const anonymity = (state.traits || []).includes(ANONYMITY.trait);

  // novelty: repeating last show's dominant idea, or echoing a rival too closely, is penalised
  const last = (state.history || [])[state.history?.length - 1];
  let novelty = last && last.dominant === dominant ? -0.6 : 0.2;
  const echoes = HOUSES.map(h => ({ h, a: dnaAffinity(h, looks, stats) })).sort((a, b) => b.a - a.a);
  const rivalEcho = echoes[0].a > 0.72 ? echoes[0].h.name : null;
  if (rivalEcho) novelty -= 0.5;

  const eggs = {
    pureCraft: pureCraftsmanship(season, bpm),
    coty: finaleMatchesColourOfYear(looks, state.seed, event.year),
    upcycled: upcycled(looks, state.deadstock).badge,
    splitToe: splitToeUnlocked(stats),
    editor: editorPerfectEligible(looks, stats, seating)
  };

  let critic = 0.9 + coh.total * 0.062 + Math.min(1, craftAvg / 6) * 1.1 + staging.score * 1.4 + novelty
    + Math.min(1, avantAvg / 8) * (season === 'HC' ? 0.4 : 0.6) * (anonymity ? 1.3 : 1);
  if (season === 'HC') critic += Math.min(1, craftAvg / 7) * 0.6 - 0.3;
  if (eggs.pureCraft) critic += 0.6;
  if (crisisFx) critic += crisisFx.critic;
  if (looks.length < 4) critic -= (4 - looks.length) * 0.8;
  critic = Math.max(0, Math.min(10, half(critic)));

  let editor = critic - seatEval.editorPenalty + (crisisFx?.editor || 0) + (seatEval.editorSeat === 0 ? 0.3 : -0.3);
  editor = half(Math.max(0, editor));
  eggs.editorTen = eggs.editor.eligible && editor >= 8.5;
  editor = eggs.editorTen ? 10 : Math.min(9, editor);

  // best look: the one with the most statement and craft, in season
  const bad = new Set(coh.seasonal.issues.map(i => i.look));
  const bestLook = stats.map((s, i) => ({ i, v: s.statement * 1.4 + s.craft * 0.6 + (bad.has(i) ? -5 : 0) })).sort((a, b) => b.v - a.v)[0]?.i ?? null;

  // KPIs
  // the bar rises with the house: a 7 lifts a newcomer and barely holds a house at the top
  const bar = 4.5 + (state.prestige ?? 40) / 30;
  const prestigeGain = ((critic - bar) * 3 + (editor - bar) * 1.0) * S.prestigeX + drama.prestige + (crisisFx?.prestige || 0) + (eggs.pureCraft ? 4 : 0);
  const avantShare = stats.filter(s => s.avantGarde).length / (stats.length || 1);
  const hypeGain = seatEval.buzz * 0.7 + staging.score * 4 + avantAvg * 0.4 + drama.hype + (crisisFx?.hype || 0)
    + (seating.includes('popstar') ? 3 : 0) + (eggs.coty ? 14 : 0) + (setup.rain ? 2 : 0) + (critic >= 8 ? 4 : critic < 4.5 ? -4 : 0);
  const hype = clamp((state.hype ?? 30) * HYPE_COOL + hypeGain);   // hype cools between seasons
  const prestige = clamp((state.prestige ?? 40) + Math.max(-12, Math.min(12, prestigeGain)));   // one show moves a house, it does not make it

  const buyerBoost = seating.includes('buyer') ? 1 + avantShare * 0.35 : 1;
  const investorBoost = seating.includes('investor') && coh.total >= 65 ? 1.1 : 1;
  const ordersPerLook = stats.map(s => s.commercial * 14000 * (0.6 + hype / 250) * (0.6 + prestige / 250));
  const orders = Math.round(ordersPerLook.reduce((a, b) => a + b, 0) * S.ordersX * buyerBoost * investorBoost * (0.75 + critic / 20) / 100) * 100;
  const production = Math.round(stats.reduce((n, s) => n + s.cost, 0) * 4 * S.costX);
  const overhead = 60000 + 9000 * looks.length;   // casting, hair and make-up, PR, invitations
  const venueCost = VENUE[setup.venue]?.cost || 30000;
  const fxCost = (setup.fog ? 6000 : 0) + (setup.rain ? 14000 : 0) + (setup.lights === 'strobe' ? 5000 : 0);
  const costs = production + overhead + venueCost + fxCost;
  const archiveGain = Math.round((craftAvg * 2 + avantAvg * 1.3 + Math.max(...stats.map(s => s.statement), 0) + coh.total / 20) * (season === 'HC' ? 2 : 1)
    + (eggs.pureCraft ? 10 : 0) + (eggs.upcycled ? 5 : 0) + (critic >= 9 ? 8 : 0));

  // the season's ranking against the rivals
  const rivals = HOUSES.map(h => ({ id: h.id, name: h.name, score: half(Math.max(3, Math.min(9.5, h.strength / 10 + (random() - 0.5) * 2.4 + (season === 'HC' && h.dna.includes('couture') ? 0.6 : 0)))) }));
  const ranking = [...rivals, { id: 'player', name: state.house?.name || 'MAISON ZERO', score: critic }].sort((a, b) => b.score - a.score || (a.id === 'player' ? -1 : 1));
  const beaten = rivals.filter(r => r.score < critic).map(r => r.id);

  const facts = { score: critic, editorScore: editor, season, event, looks, stats, coherence: coh, setup, staging, seating, seatEval, drama, crisis, crisisFx, eggs, dominant, bestLook, rivalEcho };
  const review = writeReview(facts, random);

  return {
    event, season, critic, editor, coherence: coh.total, coh, staging, seatEval, drama, crisisFx, eggs, dominant, bestLook, rivalEcho,
    kpis: {
      prestige: Math.round(prestige), hype: Math.round(hype), orders, costs, cashDelta: orders - costs,
      archive: archiveGain, prestigeDelta: Math.round(prestige - (state.prestige ?? 40)), hypeDelta: Math.round(hype - (state.hype ?? 30))
    },
    ranking, beaten, review
  };
}

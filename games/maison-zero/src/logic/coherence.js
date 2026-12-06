/* The Collection Coherence meter: colour story, silhouette progression, seasonal alignment.
 * Pure: (looks, season) → scores 0..100 and notes in the critic's vocabulary. */
import { COLOUR, FABRIC, lookStats } from './data.js';
import { SEASONS } from './calendar.js';
import { clamp } from './rng.js';

export const MIN_LOOKS = 4;
export const MAX_LOOKS = 8;

/* Colour story: few tones, repeated, in the season's moods. */
export function colourStory(looks, season) {
  const S = SEASONS[season];
  const counts = {};
  for (const l of looks) for (const c of [l.colour, l.colour2]) counts[c] = (counts[c] || 0) + 1;
  const tones = Object.keys(counts).length;
  let score = 100;
  if (tones > 3) score -= (tones - 3) * 14;
  if (tones === 1) score -= 6;
  const moodHits = Object.entries(counts).reduce((n, [c, k]) => n + k * (COLOUR[c].moods.some(m => S.moods.includes(m)) ? 1 : 0), 0);
  const offHits = Object.entries(counts).reduce((n, [c, k]) => n + k * (COLOUR[c].moods.some(m => S.offMoods.includes(m)) && !COLOUR[c].moods.some(m => S.moods.includes(m)) ? 1 : 0), 0);
  const total = looks.length * 2 || 1;
  score += (moodHits / total - 0.6) * 30 - offHits / total * 35;
  // a recurring colour threads the story; the opening colour coming back at the finale is a plus
  const lead = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  if (lead && lead[1] / total >= 0.4) score += 6;
  if (looks.length > 1 && looks[0].colour === looks[looks.length - 1].colour) score += 4;
  return { score: clamp(Math.round(score)), tones, counts, lead: lead ? lead[0] : null };
}

/* Silhouette progression: a strong opening, a statement peak in the middle, a finale (or bridal). */
export function silhouette(looks, stats) {
  const n = looks.length;
  if (!n) return { score: 0, peak: -1 };
  const st = stats.map(s => s.statement);
  let score = 34;
  score += Math.min(st[0], 3) * 5 + (stats[0].coat ? 6 : 0);                 // the opening
  const mid = st.slice(1, n - 1);
  const peakMid = mid.length ? Math.max(...mid) : 0;
  const peak = st.indexOf(Math.max(...st));
  score += peakMid >= 3 ? 12 : peakMid >= 2 ? 6 : -6;                       // the statement middle
  const last = stats[n - 1];
  score += last.bridal ? 18 : st[n - 1] >= 3 ? 14 : st[n - 1] >= 2 ? 6 : -10; // the finale
  // rhythm: penalise a flat line, reward variation that is not chaos
  const diffs = st.slice(1).map((v, i) => Math.abs(v - st[i]));
  const avgDiff = diffs.length ? diffs.reduce((a, b) => a + b, 0) / diffs.length : 0;
  score += avgDiff < 0.3 ? -10 : avgDiff > 2.2 ? -8 : 5;
  // a shared silhouette language: tags that recur across looks
  const tagCount = {};
  for (const s of stats) for (const t of s.tags) tagCount[t] = (tagCount[t] || 0) + 1;
  const shared = Object.values(tagCount).filter(k => k >= Math.ceil(n / 2)).length;
  score += shared >= 3 ? 9 : shared === 2 ? 4 : shared === 1 ? -4 : -14;
  // a material story: a collection reads as one when its main cloths repeat
  const cloths = new Set(looks.map(l => l.fabric)).size;
  score -= Math.max(0, cloths - Math.max(2, Math.ceil(n / 2))) * 7;
  return { score: clamp(Math.round(score)), peak, finaleBridal: last.bridal };
}

/* Seasonal alignment: weight against the season's target, with named mismatches. */
export function seasonal(looks, stats, season) {
  const S = SEASONS[season];
  const issues = [];
  let score = 100;
  stats.forEach((s, i) => {
    const off = Math.abs(s.weight - S.targetWeight) - S.tolerance;
    if (off > 0) score -= off * 15;
    const f = FABRIC[looks[i].fabric];
    if (season === 'FW' && s.lightest <= 1 && !s.coat && !s.avantGarde) {
      score -= 16;
      issues.push({ look: i, kind: 'sheer-in-winter', fabric: f.weight <= 1 ? looks[i].fabric : looks[i].fabric2 });
    }
    if (season === 'SS' && s.heaviest >= 5 && !s.avantGarde) {
      score -= 16;
      issues.push({ look: i, kind: 'fur-in-summer', fabric: f.weight >= 5 ? looks[i].fabric : looks[i].fabric2 });
    }
    if (season === 'HC' && s.craft < 3) {
      score -= 12;
      issues.push({ look: i, kind: 'thin-craft' });
    }
    if (season === 'CR' && s.statement >= 4 && s.weight > 4) {
      score -= 10;
      issues.push({ look: i, kind: 'too-heavy-for-resort' });
    }
  });
  if (S.layering) {
    const layered = stats.filter(s => s.coat || s.weight >= 4).length / (stats.length || 1);
    score += (layered - 0.5) * 16;
  }
  return { score: clamp(Math.round(score)), issues };
}

export function coherence(looks, season) {
  const stats = looks.map(lookStats);
  const colour = colourStory(looks, season);
  const sil = silhouette(looks, stats);
  const sea = seasonal(looks, stats, season);
  const sizePenalty = looks.length < MIN_LOOKS ? (MIN_LOOKS - looks.length) * 12 : 0;
  const total = clamp(Math.round(colour.score * 0.32 + sil.score * 0.33 + sea.score * 0.35 - sizePenalty));
  const notes = [];
  if (colour.tones > 4) notes.push(`${colour.tones} tones: the colour story is fraying.`);
  else if (colour.tones <= 3) notes.push(`${colour.tones}-tone discipline.`);
  if (sil.score < 55) notes.push('The running order is flat: open strong, peak in the middle, close with a finale.');
  for (const is of sea.issues.slice(0, 2)) {
    if (is.kind === 'sheer-in-winter') notes.push(`Look ${is.look + 1}: ${FABRIC[is.fabric].name.toLowerCase()} in winter needs a reason.`);
    if (is.kind === 'fur-in-summer') notes.push(`Look ${is.look + 1}: ${FABRIC[is.fabric].name.toLowerCase()} in summer is a sweat sentence.`);
    if (is.kind === 'thin-craft') notes.push(`Look ${is.look + 1} is light on craft for couture.`);
    if (is.kind === 'too-heavy-for-resort') notes.push(`Look ${is.look + 1} is too heavy for a resort crowd.`);
  }
  return { total, colour, silhouette: sil, seasonal: sea, stats, notes };
}

/* Hidden rules. None of these is explained in the tutorial. */
import { COLOURS, GARMENT, FABRIC } from './data.js';
import { rng } from './rng.js';

/* 1. The editor in 1A only gives 10 for strict colour discipline (≤ 3 tones) and a killer opening coat. */
export function editorPerfectEligible(looks, stats, seating) {
  const tones = new Set(looks.flatMap(l => [l.colour, l.colour2])).size;
  const opener = stats[0];
  const killer = !!opener && opener.coat && opener.statement >= 3;
  return { eligible: seating[0] === 'editor' && tones <= 3 && killer, tones, killer, inSeat: seating[0] === 'editor' };
}

/* 2. The hidden back-collar detail on ENVERS pieces. The renderer reports the click; this is the reward. */
export const ANONYMITY = {
  trait: 'anonymity', avantBonus: 15,
  detail: 'Inside the back collar, a hand-sewn slip pocket holds a folded square of pattern paper. Pencilled on it, in capitals: NOBODY. The pocket is stitched shut on every other side.'
};
export const hasCollarSecret = id => !!GARMENT[id]?.collarSecret;

/* 3. Three consecutive avant-garde looks unlock the split-toe boot. */
export function splitToeUnlocked(stats) {
  let run = 0;
  for (const s of stats) {
    run = s.avantGarde ? run + 1 : 0;
    if (run >= 3) return true;
  }
  return false;
}

/* 5. Leftover fabric: any fabric left over from an earlier collection and used again. */
export function upcycled(looks, deadstock) {
  const used = new Set(looks.flatMap(l => [l.fabric, l.fabric2]));
  const hits = Object.keys(deadstock || {}).filter(f => deadstock[f] > 0 && used.has(f));
  return { badge: hits.length > 0, fabrics: hits };
}
/* What a collection leaves behind: a fraction of the metres bought for its two top fabrics. */
export function leftovers(looks, stats) {
  const left = {};
  looks.forEach((l, i) => {
    left[l.fabric] = Math.round(((left[l.fabric] || 0) + stats[i].metres * 0.12) * 10) / 10;
  });
  return left;
}

/* 6. A silent runway at a couture show. */
export const pureCraftsmanship = (season, bpm) => season === 'HC' && bpm === 0;

/* 7. The Colour of the Year: rolled from the save's seed and the year, never shown. */
export function colourOfYear(seed, year) {
  const r = rng(`${seed}:coty:${year}`);
  const pool = COLOURS.filter(c => !c.moods.includes('metal'));
  return pool[Math.floor(r() * pool.length)].id;
}
export const finaleMatchesColourOfYear = (looks, seed, year) =>
  looks.length > 0 && looks[looks.length - 1].colour === colourOfYear(seed, year);

/* 3½. Whether a fabric name exists — guards save data from hand edits. */
export const knownFabric = id => !!FABRIC[id];

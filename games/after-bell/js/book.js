/* Yearbook bookkeeping (pure): which pages are filled in, and the rewards for filling them. */
import * as P from './party.js';
import * as SIM from './sim.js';
import { SPECIES } from './data/echoes.js';

export const MILESTONES = [[8, 'pin'], [16, 'glasses'], [24, 'headphones'], [32, 'charm'], [41, 'highTops']];
export const pageState = (s, id) => {
  const pg = P.bookOf(s)[id], owned = s.roster.some((e) => e.sp === id), met = (pg?.seen || 0) > 0 || owned;
  return { met, signed: !!pg?.signed || owned, weak: !!pg && (pg.def > 0 || pg.scan) || owned, seen: pg?.seen || 0, def: pg?.def || 0 };
};
export const pagesFound = (s) => Object.keys(SPECIES).filter((id) => pageState(s, id).met).length;
export function claimMilestones(s) {
  s.flags.book_claimed = s.flags.book_claimed || 0; const have = pagesFound(s), got = [];
  MILESTONES.forEach(([n, item], i) => { if (have >= n && (s.flags.book_claimed & (1 << i)) === 0) { s.flags.book_claimed |= 1 << i; SIM.addItem(s, item, 1); got.push(item); } });
  return got;
}

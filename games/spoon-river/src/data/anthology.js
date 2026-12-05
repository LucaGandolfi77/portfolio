/* Complete Edgar Lee Masters' Spoon River Anthology (1915/1916, public domain)
 * All 246 entries (The Hill + 243 epitaphs + The Spooniad + Epilogue) with lookup maps,
 * narrative threads, and Pilgrimage Mission chapters.
 */
import { BENCHES, DISTRICTS, LANDMARKS, MONUMENTS, PATHS } from './poems-data.js';

export { BENCHES, DISTRICTS, LANDMARKS, MONUMENTS, PATHS };

export const MONUMENT_BY_ID = Object.fromEntries(MONUMENTS.map(m => [m.id, m]));
export const MONUMENT_BY_INDEX = Object.fromEntries(MONUMENTS.map(m => [m.index, m]));
export const DISTRICT_BY_ID = Object.fromEntries(DISTRICTS.map(d => [d.id, d]));
export const BENCH_BY_ID = Object.fromEntries(BENCHES.map(b => [b.id, b]));

export const THREADS = [
  {
    id: 'mcgee-marriage',
    title: 'The Haunting of the McGees',
    members: ['ollie-mcgee', 'fletcher-mcgee'],
    summary: 'Husband and wife lie side by side, each blaming the other for a face carved by silent cruelty.',
  },
  {
    id: 'irony-in-marble',
    title: 'An Urn and an Unmarked Stone',
    members: ['chase-henry', 'judge-somers'],
    summary: 'The town drunkard rests under marble and a flowering weed while the erudite judge lies unmarked beside him.',
  },
  {
    id: 'minerva-tragedy',
    title: 'The Fall of Minerva Jones',
    members: ['minerva-jones', 'doctor-meyers', 'mrs-meyers'],
    summary: 'Three graves tell the tragic chain from a mocked village poetess to a ruined physician and his unforgiving wife.',
  },
  {
    id: 'greene-secret',
    title: 'The Secret of Hamilton Greene',
    members: ['hamilton-greene', 'elsa-wertman'],
    summary: 'A proud statesman praises his noble pedigree while his true mother weeps quietly behind the obelisk.',
  },
  {
    id: 'pantier-chemistry',
    title: 'Oxygen and Hydrogen',
    members: ['trainor-the-druggist', 'benjamin-pantier', 'mrs-benjamin-pantier', 'reuben-pantier'],
    summary: 'The town druggist observes how two decent souls compounded into mutual ruin—and a loyal dog named Nig.',
  },
  {
    id: 'false-chronicles',
    title: 'False Chronicles of the Stones',
    members: ['richard-bone', 'knowlt-hoheimer', 'lydia-puckett', 'george-gray'],
    summary: 'The stonecutter chiseled whatever the living paid for—"Pro Patria" and a furled sail—while the dead confess the truth.',
  },
  {
    id: 'heart-of-spoon-river',
    title: 'Music of the Illinois Prairie',
    members: ['the-hill', 'anne-rutledge', 'fiddler-jones', 'lucinda-matlock', 'davis-matlock', 'hare-drummer'],
    summary: 'Voices that loved life, laughter, autumn cider, and the enduring republic rising from the prairie dust.',
  },
  {
    id: 'closing-chorus',
    title: 'The Last Pages of Spoon River',
    members: ['webster-ford', 'the-spooniad', 'epilogue'],
    summary: 'The final epitaph, the mock-epic fragment of Spoon River, and the eerie chorus behind the screen of leaves.',
  },
];

export const PILGRIMAGE_ACTS = [
  { id: 'act-1', title: 'Act I · The Gate & First Voices', start: 1, end: 40 },
  { id: 'act-2', title: 'Act II · Secrets of the Village', start: 41, end: 90 },
  { id: 'act-3', title: 'Act III · Lovers, Poets & Pioneers', start: 91, end: 150 },
  { id: 'act-4', title: 'Act IV · Reckoning on the Terrace', start: 151, end: 205 },
  { id: 'act-5', title: 'Act V · The Crest & Epilogue', start: 206, end: MONUMENTS.length },
];

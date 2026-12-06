/* The house's life across fashion years: state, drafts, applying a show, capsule drops. */
import { eventAt, invited, START_INDEX, destinationFor, SEASONS } from './calendar.js';
import { GARMENTS, ARCHIVE_PIECES, GARMENT, blankLook } from './data.js';
import { HOUSE } from './houses.js';
import { defaultSetup } from './staging.js';
import { defaultSeating } from './frontrow.js';
import { leftovers, ANONYMITY } from './eggs.js';
import { rng, clamp } from './rng.js';
import { MIN_LOOKS, MAX_LOOKS } from './coherence.js';

export const SAVE_VERSION = 2;

export function newGame(name = 'MAISON ZERO', seed = Date.now() % 1e9) {
  return {
    v: SAVE_VERSION, seed: String(seed), house: { name: (name || 'MAISON ZERO').toUpperCase().slice(0, 24) },
    n: START_INDEX, prestige: 40, hype: 30, cash: 450000, archive: 0,
    traits: [], badges: [], unlocked: [], secrets: {}, deadstock: {}, history: [], capsuleAt: -1,
    draft: null, tutorialSeen: false, settings: { quality: 'auto', sound: true }
  };
}

/* The event the house shows next: couture slots are skipped without an invitation. */
export function currentEvent(state) {
  let n = state.n;
  for (let i = 0; i < 6; i++) {
    const e = eventAt(n + i);
    if (invited(e, state.prestige)) return { ...e, destination: e.season === 'CR' ? destinationFor(e.year) : null };
  }
  return eventAt(n);
}

/* Couture slots passed over because the house was not invited, for the calendar view. */
export function skippedBefore(state) {
  const e = currentEvent(state);
  const out = [];
  for (let i = state.n; i < e.n; i++) out.push(eventAt(i));
  return out;
}

export function ensureDraft(state) {
  const e = currentEvent(state);
  if (!state.draft || state.draft.n !== e.n) {
    const looks = Array.from({ length: MIN_LOOKS }, (_, i) => blankLook(i));
    if (e.season === 'SS' || e.season === 'CR') looks.forEach(l => { l.fabric = 'linen'; l.fabric2 = 'charmeuse'; l.colour = 'bone'; l.colour2 = 'lemon'; l.base = 'tank'; l.outerwear = 'no_outer'; l.footwear = 'sandal'; });
    if (e.season === 'HC') looks.forEach(l => { l.fabric = 'duchess'; l.fabric2 = 'charmeuse'; l.base = 'corset'; l.bottoms = 'maxi'; l.footwear = 'pump'; });
    state.draft = { n: e.n, looks, setup: defaultSetup(e.season, e.destination), seating: defaultSeating() };
  }
  return state.draft;
}

export function addLook(draft) {
  if (draft.looks.length >= MAX_LOOKS) return false;
  const copy = { ...draft.looks[draft.looks.length - 1] };
  draft.looks.push(copy);
  return true;
}
export function removeLook(draft, i) {
  if (draft.looks.length <= MIN_LOOKS) return false;
  draft.looks.splice(i, 1);
  return true;
}
export function moveLook(draft, i, d) {
  const j = i + d;
  if (j < 0 || j >= draft.looks.length) return false;
  [draft.looks[i], draft.looks[j]] = [draft.looks[j], draft.looks[i]];
  return true;
}

/* What the drawer shows for a slot: the base wardrobe, unlocked archive pieces, secrets found. */
export function wardrobe(state, slot) {
  const own = GARMENTS.filter(g => g.slot === slot && (!g.secret || state.secrets?.[g.secret]));
  const archive = ARCHIVE_PIECES.filter(g => g.slot === slot && state.unlocked.includes(g.id));
  return [...own, ...archive];
}

/* Apply an evaluated show to the state; returns what changed for the review screen. */
export function applyShow(state, result, looks, setup) {
  const changes = { unlocked: [], badges: [], traits: [], secrets: [], bailout: false };
  state.prestige = result.kpis.prestige;
  state.hype = result.kpis.hype;
  state.cash += result.kpis.cashDelta;
  state.archive += result.kpis.archive;

  // unlock one archive piece: from the strongest house beaten that still has a locked piece
  const beaten = result.beaten.map(id => HOUSE[id]).sort((a, b) => b.strength - a.strength);
  for (const h of beaten) {
    const piece = h.archive.find(id => !state.unlocked.includes(id));
    if (piece) { state.unlocked.push(piece); changes.unlocked.push(piece); break; }
  }

  // eggs
  const badge = id => { if (!state.badges.includes(id)) { state.badges.push(id); changes.badges.push(id); } };
  if (result.eggs.splitToe && !state.secrets.splittoe) { state.secrets.splittoe = true; changes.secrets.push('splittoe'); }
  if (result.eggs.upcycled) badge('upcycled');
  if (result.eggs.pureCraft) badge('purecraft');
  if (result.eggs.coty) badge('coty');
  if (result.eggs.editorTen) badge('editor10');
  if (result.crisisFx?.trait && !state.traits.includes(result.crisisFx.trait)) { state.traits.push(result.crisisFx.trait); changes.traits.push(result.crisisFx.trait); }

  // deadstock: last season's leftovers are used up if reused, the new collection leaves its own
  for (const l of looks) for (const f of [l.fabric, l.fabric2]) if (state.deadstock[f]) delete state.deadstock[f];
  const left = leftovers(looks, result.coh.stats);
  for (const [f, m] of Object.entries(left)) state.deadstock[f] = Math.round(((state.deadstock[f] || 0) + m) * 10) / 10;

  state.history.push({
    n: result.event.n, code: result.event.code, season: result.season, year: result.event.year, month: result.event.month,
    critic: result.critic, editor: result.editor, coherence: result.coherence, dominant: result.dominant,
    headline: result.review.headline, kpis: result.kpis, venue: setup.venue, looks: looks.map(l => ({ ...l })), rank: result.ranking.findIndex(r => r.id === 'player') + 1
  });
  if (state.history.length > 40) state.history.shift();

  // move on: the calendar advances
  state.n = result.event.n + 1;
  state.draft = null;
  if (state.cash < -50000) {
    state.cash += 250000;
    state.prestige = clamp(state.prestige - 8);
    if (!state.traits.includes('investor-backed')) state.traits.push('investor-backed');
    changes.bailout = true;
  }
  return changes;
}

/* The secret Anonymity trait, from the hidden back-collar detail. */
export function revealCollar(state) {
  if (state.traits.includes(ANONYMITY.trait)) return false;
  state.traits.push(ANONYMITY.trait);
  return true;
}

/* Capsule / drop: once per gap between shows, for emergency cash. */
export const PARTNERS = [
  { id: 'kerbstone', name: 'KERBSTONE', what: 'a skate label from a car-park scene', kind: 'street' },
  { id: 'unit9', name: 'UNIT 9 ATHLETIC', what: 'a running-shoe maker with a cult sole', kind: 'street' },
  { id: 'reissue', name: 'Your own archive', what: 'a numbered reissue of past pieces', kind: 'archive' }
];
export function capsuleAvailable(state) {
  return state.capsuleAt !== currentEvent(state).n && state.history.length > 0;
}
export function capsuleDrop(state, partnerId) {
  const p = PARTNERS.find(x => x.id === partnerId) || PARTNERS[0];
  const r = rng(`${state.seed}:capsule:${state.n}:${p.id}`);
  const fx = p.kind === 'street'
    ? { cash: Math.round((90000 + state.hype * 2600) * (0.85 + r() * 0.3) / 1000) * 1000, hype: 8, prestige: -3, archive: 0 }
    : { cash: Math.round((60000 + state.archive * 900) * (0.85 + r() * 0.3) / 1000) * 1000, hype: 3, prestige: 1, archive: -4 };
  state.cash += fx.cash;
  state.hype = clamp(state.hype + fx.hype);
  state.prestige = clamp(state.prestige + fx.prestige);
  state.archive = Math.max(0, state.archive + fx.archive);
  state.capsuleAt = currentEvent(state).n;
  return { partner: p, ...fx };
}

export const seasonBrief = e => SEASONS[e.season].brief;
export const garmentName = id => GARMENT[id]?.name || id;

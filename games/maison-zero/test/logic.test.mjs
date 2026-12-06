import test from 'node:test';
import assert from 'node:assert/strict';
import { GARMENTS, ARCHIVE_PIECES, FABRICS, COLOURS, GARMENT, FABRIC, COLOUR, blankLook, lookStats, SLOTS } from '../src/logic/data.js';
import { HOUSES } from '../src/logic/houses.js';
import { eventAt, nextShow, invited, yearEvents, START_INDEX, COUTURE_INVITE, destinationFor } from '../src/logic/calendar.js';
import { coherence, colourStory } from '../src/logic/coherence.js';
import { evaluateSeating, resolveDrama, SEATS, VIPS } from '../src/logic/frontrow.js';
import { rollCrisis, resolveCrisis, CRISIS_CHANCE } from '../src/logic/crisis.js';
import { rng } from '../src/logic/rng.js';
import { stagingFit, VENUES, LIGHTS, TRACKS } from '../src/logic/staging.js';

const look = (o = {}) => ({ ...blankLook(1), ...o });

test('every garment, fabric and colour id is unique and well-formed', () => {
  const ids = [...GARMENTS, ...ARCHIVE_PIECES].map(g => g.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const g of [...GARMENTS, ...ARCHIVE_PIECES]) {
    assert.ok(SLOTS.includes(g.slot), g.id);
    if (!g.id.startsWith('no_')) assert.ok(g.shape?.kind, `${g.id} has a shape`);
  }
  assert.equal(new Set(FABRICS.map(f => f.id)).size, FABRICS.length);
  for (const c of COLOURS) assert.match(c.hex, /^#[0-9a-f]{6}$/);
});

test('eight original rival houses, each with two archive pieces that exist', () => {
  assert.equal(HOUSES.length, 8);
  for (const h of HOUSES) {
    assert.equal(h.archive.length, 2);
    for (const id of h.archive) assert.equal(GARMENT[id].house, h.id);
    for (const k of ['base', 'outerwear', 'bottoms', 'footwear', 'accessory']) assert.ok(GARMENT[h.look[k]], `${h.id}.${k}`);
    assert.ok(FABRIC[h.look.fabric] && COLOUR[h.look.colour]);
  }
});

test('calendar: FW27 in February is the first show, couture needs an invitation', () => {
  const first = eventAt(START_INDEX);
  assert.equal(first.season, 'FW');
  assert.equal(first.code, 'FW27');
  assert.equal(first.monthName, 'February');
  const year = yearEvents(2027).map(e => `${e.monthName}:${e.season}`);
  assert.deepEqual(year, ['January:HC', 'February:FW', 'May:CR', 'July:HC', 'September:SS']);
  assert.equal(eventAt(2).code, 'RESORT 28');
  assert.equal(eventAt(4).code, 'SS28');
  assert.equal(eventAt(5).year, 2028);
  assert.ok(!invited(eventAt(3), COUTURE_INVITE - 1));
  assert.ok(invited(eventAt(3), COUTURE_INVITE));
  assert.equal(nextShow(3, 20).season, 'SS');
  assert.equal(nextShow(3, 80).season, 'HC');
  assert.notEqual(destinationFor(2027), destinationFor(2028));
});

test('look stats: oversized coats are heavy statements, linen is light', () => {
  const coat = lookStats(look({ outerwear: 'opera', fabric: 'melton', fit: 'sculptural' }));
  const summer = lookStats(look({ outerwear: 'no_outer', base: 'tank', fabric: 'linen', fabric2: 'linen', bottoms: 'shorts' }));
  assert.ok(coat.weight > summer.weight + 2);
  assert.ok(coat.statement >= 3);
  assert.ok(coat.coat);
  assert.ok(summer.sheer);
});

test('colour story rewards ≤ 3 tones and punishes a rainbow', () => {
  const tight = [0, 1, 2, 3].map(() => look({ colour: 'black', colour2: 'bone' }));
  const rainbow = ['red', 'cobalt', 'lime', 'blush'].map((c, i) => look({ colour: c, colour2: ['sage', 'petrol', 'gold', 'camel'][i] }));
  assert.ok(colourStory(tight, 'FW').score > colourStory(rainbow, 'FW').score + 30);
  assert.equal(colourStory(rainbow, 'FW').tones, 8);
});

test('seasonal alignment: linen in a February show is flagged, unless it is avant-garde', () => {
  const looks = [look(), look(), look({ outerwear: 'no_outer', fabric: 'linen', fabric2: 'linen', base: 'tank' }), look()];
  const c = coherence(looks, 'FW');
  assert.equal(c.seasonal.issues[0].kind, 'sheer-in-winter');
  assert.equal(c.seasonal.issues[0].look, 2);
  const avant = [...looks];
  avant[2] = look({ outerwear: 'no_outer', fabric: 'linen', fabric2: 'latex', base: 'splice', fit: 'sculptural', tweak: 'decon', footwear: 'platform', accessory: 'harness' });
  assert.ok(lookStats(avant[2]).avantGarde);
  assert.ok(!coherence(avant, 'FW').seasonal.issues.some(i => i.kind === 'sheer-in-winter'));
  // the same linen sits well in SS
  assert.ok(coherence(looks.map(() => look({ outerwear: 'no_outer', fabric: 'linen', fabric2: 'charmeuse', colour: 'bone', colour2: 'lemon' })), 'SS').seasonal.score
    > coherence(looks.map(() => look({ outerwear: 'no_outer', fabric: 'linen', fabric2: 'charmeuse', colour: 'bone', colour2: 'lemon' })), 'FW').seasonal.score);
});

test('silhouette progression: opening coat, statement middle and bridal finale beat a flat line', () => {
  const flat = [0, 1, 2, 3, 4].map(() => look({ outerwear: 'no_outer' }));
  const shaped = [
    look({ outerwear: 'opera', fabric: 'melton' }), look(), look({ outerwear: 'parka', fit: 'sculptural' }), look(),
    look({ bottoms: 'train', accessory: 'veil', colour: 'ivory', colour2: 'bone', fabric: 'duchess' })
  ];
  assert.ok(coherence(shaped, 'FW').silhouette.score > coherence(flat, 'FW').silhouette.score + 25);
  assert.ok(coherence(shaped, 'FW').silhouette.finaleBridal);
});

test('front row: rivals give buzz and drama risk, the editor hates influencers', () => {
  const calm = evaluateSeating(['editor', 'buyer', 'rival', 'photographer', 'popstar', 'investor']);
  const spicy = evaluateSeating(['popstar', 'editor', 'rival', 'investor', 'buyer', 'photographer']);
  assert.equal(SEATS.length, 6);
  assert.equal(VIPS.length, 6);
  assert.ok(spicy.buzz > calm.buzz);
  assert.ok(spicy.dramaRisk > 0.5);
  assert.ok(spicy.editorPenalty > 0);
  assert.equal(calm.editorPenalty, 0);
  const d = resolveDrama(spicy, () => 0);
  assert.ok(d.happened && d.prestige < 0 && d.line);
  assert.ok(!resolveDrama(calm, () => 0).happened || calm.dramaRisk > 0);
});

test('backstage crisis: about 15% of shows, three resolutions', () => {
  const r = rng(42);
  let hits = 0;
  for (let i = 0; i < 4000; i++) if (rollCrisis(r)) hits++;
  assert.ok(Math.abs(hits / 4000 - CRISIS_CHANCE) < 0.025, `${hits / 4000}`);
  const c = { id: 'zipper' };
  assert.equal(resolveCrisis(c, 'pin', { season: 'FW' }).trait, 'punk');
  assert.ok(resolveCrisis(c, 'delay', { season: 'HC' }).prestige > 0);
  assert.ok(resolveCrisis(c, 'delay', { season: 'FW' }).hype < 0);
  assert.ok(resolveCrisis(c, 'early', { season: 'FW', seating: ['popstar'] }).hype > resolveCrisis(c, 'early', { season: 'FW', seating: [] }).hype);
});

test('staging fit prefers moods that match the collection', () => {
  const street = Array(8).fill('streetwear').concat(Array(4).fill('dystopian'));
  const good = stagingFit({ venue: 'warehouse', lights: 'strobe', track: 'techno' }, street);
  const bad = stagingFit({ venue: 'villa', lights: 'golden', track: 'strings' }, street);
  assert.ok(good.score > bad.score + 0.4);
  assert.equal(VENUES.length, 5);
  assert.equal(LIGHTS.length, 4);
  assert.equal(TRACKS.length, 4);
});

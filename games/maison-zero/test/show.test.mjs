import test from 'node:test';
import assert from 'node:assert/strict';
import { blankLook, lookStats, GARMENTS, FABRICS, COLOURS, FITS, SLOTS } from '../src/logic/data.js';
import { newGame, currentEvent, ensureDraft, applyShow, wardrobe, capsuleDrop, capsuleAvailable, revealCollar, addLook, removeLook } from '../src/logic/season.js';
import { evaluateShow } from '../src/logic/scoring.js';
import { colourOfYear, splitToeUnlocked, upcycled, editorPerfectEligible, pureCraftsmanship, ANONYMITY } from '../src/logic/eggs.js';
import { migrate, load, save, SAVE_KEY } from '../src/logic/save.js';
import { eventAt } from '../src/logic/calendar.js';

const look = (o = {}) => ({ ...blankLook(1), ...o });
const memory = () => { const m = new Map(); return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) }; };

const strongFW = () => [
  look({ outerwear: 'opera', fabric: 'melton', colour: 'black', colour2: 'bone', fit: 'sculptural', footwear: 'platform' }),
  look({ outerwear: 'cocoon', fabric: 'melton', colour: 'black', colour2: 'bone' }),
  look({ outerwear: 'parka', fabric: 'leather', colour: 'oxblood', colour2: 'black', fit: 'oversized' }),
  look({ outerwear: 'trench', fabric: 'deadstock', colour: 'black', colour2: 'bone' }),
  look({ outerwear: 'cape', fabric: 'melton', colour: 'oxblood', colour2: 'black', fit: 'sculptural' })
];

test('a full first season: FW27 show, review, KPIs, calendar advances', () => {
  const s = newGame('Test House', 7);
  const e = currentEvent(s);
  assert.equal(e.code, 'FW27');
  const d = ensureDraft(s);
  d.looks = strongFW();
  const res = evaluateShow({ state: s, event: e, looks: d.looks, setup: { venue: 'warehouse', lights: 'noir', track: 'drone', fog: true, rain: false }, seating: d.seating });
  assert.ok(res.critic >= 0 && res.critic <= 10);
  assert.ok(res.editor <= 10);
  assert.ok(res.review.headline.length > 20);
  assert.match(res.review.headline, /\.$/);
  assert.equal(res.ranking.length, 9);
  const cash = s.cash;
  applyShow(s, res, d.looks, d.setup);
  assert.equal(s.cash, cash + res.kpis.cashDelta);
  assert.equal(s.history.length, 1);
  assert.equal(s.n, e.n + 1);
  assert.equal(currentEvent(s).season, s.prestige >= 55 ? 'CR' : 'CR');   // May follows February
  assert.ok(Object.keys(s.deadstock).length > 0, 'the collection leaves leftovers');
});

test('the critic names a sheer look in a February show', () => {
  const s = newGame('X', 1);
  const looks = strongFW();
  looks[2] = look({ outerwear: 'no_outer', base: 'tank', fabric: 'linen', fabric2: 'linen', colour: 'black', colour2: 'bone' });
  const res = evaluateShow({ state: s, event: currentEvent(s), looks, setup: { venue: 'warehouse', lights: 'noir', track: 'drone' }, seating: [] });
  assert.match(res.review.headline, /Look 3's raw linen felt confused in a/);
});

test('a strong collection outscores a chaotic one', () => {
  const s = newGame('X', 3);
  const e = currentEvent(s);
  const setup = { venue: 'warehouse', lights: 'noir', track: 'drone' };
  const good = evaluateShow({ state: s, event: e, looks: strongFW(), setup, seating: ['editor', 'buyer', 'investor', 'photographer', 'popstar', 'rival'] });
  const chaos = ['red', 'lime', 'cobalt', 'blush', 'lemon'].map(c => look({ outerwear: 'no_outer', base: 'tank', fabric: 'linen', fabric2: 'organza', colour: c, colour2: 'sage', bottoms: 'shorts', footwear: 'sandal' }));
  const bad = evaluateShow({ state: s, event: e, looks: chaos, setup: { venue: 'brutvilla', lights: 'golden', track: 'techno' }, seating: ['popstar', 'editor', 'photographer'] });
  assert.ok(good.critic > bad.critic + 1.5, `${good.critic} vs ${bad.critic}`);
  assert.ok(good.coherence > bad.coherence);
});

test('easter egg 1: the editor in 1A gives 10 only with ≤ 3 tones and a killer opening coat', () => {
  const looks = strongFW();
  const stats = looks.map(lookStats);
  assert.ok(editorPerfectEligible(looks, stats, ['editor']).eligible);
  assert.ok(!editorPerfectEligible(looks, stats, ['buyer', 'editor']).eligible, 'must sit in 1A');
  const rainbow = looks.map((l, i) => ({ ...l, colour: ['red', 'cobalt', 'lime', 'blush', 'lemon'][i] }));
  assert.ok(!editorPerfectEligible(rainbow, rainbow.map(lookStats), ['editor']).eligible);
  // and without eligibility she never reaches 10, however good the show
  const s = newGame('X', 11);
  s.prestige = 90;
  for (let k = 0; k < 20; k++) {
    s.seed = `cap${k}`;
    const r = evaluateShow({ state: s, event: currentEvent(s), looks: rainbow, setup: { venue: 'warehouse', lights: 'noir', track: 'drone' }, seating: ['editor'] });
    assert.ok(r.editor <= 9);
  }
});

test('easter egg 2: the back-collar detail grants Anonymity once', () => {
  const s = newGame('X', 1);
  assert.ok(revealCollar(s));
  assert.ok(!revealCollar(s));
  assert.ok(s.traits.includes(ANONYMITY.trait));
  assert.equal(ANONYMITY.avantBonus, 15);
});

test('easter egg 3: three consecutive avant-garde looks unlock the split-toe boot', () => {
  const av = look({ base: 'splice', outerwear: 'parka', fabric: 'latex', fit: 'sculptural', tweak: 'decon', accessory: 'harness' });
  const plain = look();
  assert.ok(lookStats(av).avantGarde);
  assert.ok(!splitToeUnlocked([av, plain, av, av, plain].map(lookStats)));
  assert.ok(splitToeUnlocked([plain, av, av, av].map(lookStats)));
  const s = newGame('X', 2);
  assert.ok(!wardrobe(s, 'footwear').some(g => g.id === 'splittoe'));
  const looks = [plain, av, av, av];
  const res = evaluateShow({ state: s, event: currentEvent(s), looks, setup: { venue: 'metro', lights: 'strobe', track: 'techno' }, seating: [] });
  applyShow(s, res, looks, { venue: 'metro' });
  assert.ok(wardrobe(s, 'footwear').some(g => g.id === 'splittoe'));
});

test('easter egg 5: reusing last season’s leftover fabric earns Upcycled Archive', () => {
  assert.ok(upcycled([look({ fabric: 'leather' })], { leather: 2.1 }).badge);
  assert.ok(!upcycled([look({ fabric: 'melton' })], { leather: 2.1 }).badge);
  const s = newGame('X', 5);
  const first = strongFW();
  applyShow(s, evaluateShow({ state: s, event: currentEvent(s), looks: first, setup: { venue: 'warehouse', lights: 'noir', track: 'drone' }, seating: [] }), first, { venue: 'warehouse' });
  const second = [0, 1, 2, 3].map(() => look({ fabric: 'melton', fabric2: 'jersey' }));
  const res = evaluateShow({ state: s, event: currentEvent(s), looks: second, setup: { venue: 'villa', lights: 'golden', track: 'strings' }, seating: [] });
  assert.ok(res.eggs.upcycled);
  applyShow(s, res, second, { venue: 'villa' });
  assert.ok(s.badges.includes('upcycled'));
});

test('easter egg 6: a silent couture runway earns Pure Craftsmanship', () => {
  assert.ok(pureCraftsmanship('HC', 0));
  assert.ok(!pureCraftsmanship('FW', 0));
  const s = newGame('X', 9);
  s.prestige = 70;
  s.n = 3;   // July couture
  const e = currentEvent(s);
  assert.equal(e.season, 'HC');
  const looks = [0, 1, 2, 3].map(() => look({ base: 'corset', fabric: 'beaded', fabric2: 'duchess', bottoms: 'dome', colour: 'ivory', colour2: 'gold' }));
  const silent = evaluateShow({ state: s, event: e, looks, setup: { venue: 'nave', lights: 'golden', track: 'silent' }, seating: [] });
  const loud = evaluateShow({ state: s, event: e, looks, setup: { venue: 'nave', lights: 'golden', track: 'techno' }, seating: [] });
  assert.ok(silent.eggs.pureCraft && !loud.eggs.pureCraft);
  assert.ok(silent.review.body.some(l => /no music/.test(l)));
  assert.ok(silent.kpis.archive > loud.kpis.archive);
});

test('easter egg 7: the hidden Colour of the Year is stable per year and goes viral at the finale', () => {
  const s = newGame('X', 'seedy');
  const c = colourOfYear(s.seed, 2027);
  assert.equal(c, colourOfYear(s.seed, 2027));
  const years = new Set([2027, 2028, 2029, 2030, 2031, 2032].map(y => colourOfYear(s.seed, y)));
  assert.ok(years.size > 1);
  const looks = strongFW();
  looks[looks.length - 1] = { ...looks[looks.length - 1], colour: c };
  const res = evaluateShow({ state: s, event: currentEvent(s), looks, setup: { venue: 'warehouse', lights: 'noir', track: 'drone' }, seating: [] });
  assert.ok(res.eggs.coty);
  assert.match(res.review.viral, /GOING VIRAL/);
});

test('couture is skipped without an invitation; capsule drops raise cash once per gap', () => {
  const s = newGame('X', 4);
  s.n = 3;
  s.prestige = 30;
  assert.equal(currentEvent(s).season, 'SS');
  assert.ok(!capsuleAvailable(s), 'no capsule before the first show');
  s.history.push({});
  assert.ok(capsuleAvailable(s));
  const cash = s.cash;
  const r = capsuleDrop(s, 'kerbstone');
  assert.ok(r.cash > 0 && s.cash === cash + r.cash);
  assert.ok(!capsuleAvailable(s));
});

test('drafts hold 4–8 looks', () => {
  const s = newGame('X', 4);
  const d = ensureDraft(s);
  assert.equal(d.looks.length, 4);
  assert.ok(!removeLook(d, 0));
  for (let i = 0; i < 4; i++) assert.ok(addLook(d));
  assert.ok(!addLook(d));
  assert.equal(d.looks.length, 8);
});

test('a legacy across years: twelve shows in a row keep the state valid', () => {
  const s = newGame('Legacy', 77);
  for (let i = 0; i < 12; i++) {
    const e = currentEvent(s);
    const d = ensureDraft(s);
    const res = evaluateShow({ state: s, event: e, looks: d.looks, setup: d.setup, seating: d.seating });
    applyShow(s, res, d.looks, d.setup);
  }
  assert.equal(s.history.length, 12);
  assert.ok(s.history.at(-1).year >= 2029);
  for (const k of ['prestige', 'hype']) assert.ok(s[k] >= 0 && s[k] <= 100);
  assert.ok(Number.isFinite(s.cash));
});

test('saves: round trip, v1 migration, newer versions refused, junk tolerated', () => {
  const store = memory();
  const s = newGame('Saved', 3);
  ensureDraft(s);
  assert.ok(save(store, s));
  assert.deepEqual(load(store), s);
  const v1 = { v: 1, seed: '9', house: { name: 'OLD' }, n: 2, prestige: 50, hype: 20, money: 123, looks: [1, 2], unlocked: ['ash_cargo', 'nope'] };
  const m = migrate(v1);
  assert.equal(m.v, 2);
  assert.equal(m.cash, 123);
  assert.equal(m.draft, null);
  assert.deepEqual(m.unlocked, ['ash_cargo']);
  assert.equal(migrate({ v: 99 }), null);
  store.setItem(SAVE_KEY, '{nope');
  assert.equal(load(store), null);
  assert.equal(eventAt(m.n).season, 'CR');
});

test('balance: chance does not make a collection, and standing still loses ground', () => {
  const r = (() => { let x = 12345; return () => (x = (x * 16807) % 2147483647) / 2147483647; })();
  const pick = a => a[Math.floor(r() * a.length)];
  let total = 0;
  for (let k = 0; k < 200; k++) {
    const looks = Array.from({ length: 5 }, () => ({
      ...Object.fromEntries(SLOTS.map(sl => [sl, pick(GARMENTS.filter(g => g.slot === sl && !g.secret)).id])),
      fabric: pick(FABRICS).id, fabric2: pick(FABRICS).id, colour: pick(COLOURS).id, colour2: pick(COLOURS).id, fit: pick(FITS).id, tweak: 'none'
    }));
    total += evaluateShow({ state: newGame('X', k), event: eventAt(1), looks, setup: { venue: 'warehouse', lights: 'cold', track: 'techno' }, seating: [] }).coherence;
  }
  assert.ok(total / 200 < 65, `random collections average ${total / 200}`);
  const s = newGame('X', 5);
  assert.ok(evaluateShow({ state: s, event: currentEvent(s), looks: strongFW(), setup: { venue: 'warehouse', lights: 'noir', track: 'drone' }, seating: [] }).coherence >= 80);
  // the default draft, shown again and again, slowly loses prestige
  for (let k = 0; k < 9; k++) {
    const e = currentEvent(s), d = ensureDraft(s);
    applyShow(s, evaluateShow({ state: s, event: e, looks: d.looks, setup: d.setup, seating: d.seating }), d.looks, d.setup);
  }
  assert.ok(s.prestige < 40, `prestige ${s.prestige}`);
});

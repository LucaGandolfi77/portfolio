import test from 'node:test';
import assert from 'node:assert/strict';

const store = new Map();
globalThis.localStorage = {
  getItem: (k) => (store.has(k) ? store.get(k) : null),
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: (k) => store.delete(k)
};
const storage = await import('../js/storage.js');
const { DEFAULT_SETTINGS, STATES } = await import('../js/config.js');

test('storage: state key and defaults follow convention', () => {
  assert.equal(storage.STATE_KEY, 'pf.people.save.v1');
  assert.equal(storage.MAX_FAVORITES, 20);
  assert.equal(storage.MAX_SCENARIOS, 12);
  const d = storage.defaults();
  assert.equal(d.version, 2);
  assert.deepEqual(d.settings, { ...DEFAULT_SETTINGS });
  assert.deepEqual(d.favorites, []);
  assert.deepEqual(d.scenarios, []);
  assert.equal(d.lastState, null);
  assert.deepEqual(storage.parseProfile(null), d);
  assert.deepEqual(storage.parseProfile('{broken'), d);
  assert.deepEqual(storage.parseProfile('[]'), d);
});

test('storage: normalizeProfile sanitizes settings, favorites and state', () => {
  const raw = {
    settings: { speed: 20, event: 'snow', theme: 'light', lang: 'it', wpm: -4 },
    favorites: ['Nevada', 'Nevada', 'Atlantis', 'Texas'],
    lastState: 'Atlantis',
    scenarios: [
      { event: 'holiday', state: 'Texas', time: '2026-01-15T10:00:00.000Z', t: 123 },
      { event: 'bogus', state: 'Nowhere', time: 'not-a-date', t: 'x' },
      'bad'
    ]
  };
  const p = storage.normalizeProfile(raw);
  assert.equal(p.settings.speed, 20);
  assert.equal(p.settings.event, 'snow');
  assert.equal(p.settings.theme, 'light');
  assert.equal(p.settings.lang, 'it');
  assert.equal(p.settings.wpm, 0);
  assert.deepEqual(p.favorites, ['Nevada', 'Texas']);
  assert.equal(p.lastState, null);
  assert.equal(p.scenarios.length, 2);
  assert.equal(p.scenarios[0].event, 'holiday');
  assert.equal(p.scenarios[0].state, 'Texas');
  assert.equal(p.scenarios[0].t, 123);
  assert.equal(p.scenarios[1].event, 'none');
  assert.equal(p.scenarios[1].state, null);
  assert.equal(Number.isFinite(p.scenarios[1].t), true);
  assert.equal('bad' in p.scenarios, false);

  const bad = storage.normalizeProfile({
    settings: { speed: 999, event: 'warp', theme: 'neon', lang: 'fr', wpm: 'x' },
    favorites: 'nope',
    lastState: 'California',
    scenarios: 'nope'
  });
  assert.equal(bad.settings.speed, DEFAULT_SETTINGS.speed);
  assert.equal(bad.settings.event, 'none');
  assert.equal(bad.settings.theme, 'dark');
  assert.equal(bad.settings.lang, 'en');
  assert.deepEqual(bad.favorites, []);
  assert.deepEqual(bad.scenarios, []);
  assert.equal(bad.lastState, 'California');
  for (const state of STATES) assert.equal(typeof state[0], 'string');
});

test('storage: normalizeProfile caps favorites and scenarios', () => {
  const many = STATES.map((s) => s[0]);
  const p = storage.normalizeProfile({
    favorites: many.concat(many, many),
    scenarios: Array.from({ length: 30 }, (_, i) => ({ event: 'none', state: 'Texas', t: i }))
  });
  assert.equal(p.favorites.length, 20);
  assert.equal(new Set(p.favorites).size, 20);
  assert.equal(p.scenarios.length, 12);
  assert.equal(p.scenarios[0].t, 0);
  assert.equal(p.scenarios[11].t, 11);
});

test('storage: settings and favorites persist through save/parse', () => {
  store.clear();
  storage.resetProfile();
  const settings = storage.setSetting({ speed: 20 });
  assert.equal(settings.speed, 20);
  assert.equal(storage.profile.settings.speed, 20);
  assert.equal(storage.profile.settings.theme, 'dark');
  assert.equal(storage.toggleFavorite('Nevada'), true);
  assert.ok(storage.profile.favorites.includes('Nevada'));
  assert.equal(storage.toggleFavorite('NotAState'), false);
  assert.equal(storage.toggleFavorite('Nevada'), false);
  assert.equal(storage.profile.favorites.includes('Nevada'), false);
  const raw = JSON.parse(store.get(storage.STATE_KEY));
  assert.equal(raw.version, 2);
  assert.equal(raw.settings.speed, 20);
  assert.deepEqual(raw.favorites, []);
});

test('storage: favorites toggle to front and keep insertion order', () => {
  store.clear();
  storage.resetProfile();
  storage.toggleFavorite('Texas');
  storage.toggleFavorite('Maine');
  storage.toggleFavorite('Ohio');
  assert.deepEqual(storage.profile.favorites, ['Ohio', 'Maine', 'Texas']);
  storage.toggleFavorite('Maine');
  assert.deepEqual(storage.profile.favorites, ['Ohio', 'Texas']);
  storage.toggleFavorite('Maine');
  assert.deepEqual(storage.profile.favorites, ['Maine', 'Ohio', 'Texas']);
  for (let i = 0; i < 25; i += 1) storage.toggleFavorite(STATES[i + 1][0]);
  assert.equal(storage.profile.favorites.length, 20);
});

test('storage: saveScenario sanitizes, prepends and caps; lastState validates', () => {
  store.clear();
  storage.resetProfile();
  const saved = storage.saveScenario({ event: 'holiday', state: 'Texas', time: '2026-01-15T10:00:00.000Z' });
  assert.equal(saved.event, 'holiday');
  assert.equal(saved.state, 'Texas');
  assert.equal(saved.time, '2026-01-15T10:00:00.000Z');
  assert.equal(typeof saved.t, 'number');
  const bad = storage.saveScenario({ event: 'warp', state: 'Nowhere', time: 'nope' });
  assert.equal(bad.event, 'none');
  assert.equal(bad.state, null);
  assert.equal(storage.saveScenario(null), null);
  for (let i = 0; i < 20; i += 1) storage.saveScenario({ event: 'snow', state: 'Maine' });
  assert.equal(storage.profile.scenarios.length, 12);
  assert.equal(storage.profile.scenarios[0].event, 'snow');

  assert.equal(storage.setLastState('California'), 'California');
  assert.equal(storage.profile.lastState, 'California');
  assert.equal(storage.setLastState('Nowhere'), null);
  assert.equal(storage.profile.lastState, null);
});

test('storage: save tolerates denied storage and resetProfile restores defaults', () => {
  const prev = globalThis.localStorage;
  try {
    globalThis.localStorage = {
      getItem: () => { throw new Error('denied'); },
      setItem: () => { throw new Error('denied'); },
      removeItem: () => { throw new Error('denied'); }
    };
    assert.equal(storage.parseProfile('{"lastState":"Texas"}').lastState, 'Texas');
    assert.equal(storage.save(), false);
  } finally {
    globalThis.localStorage = prev;
  }
  const reset = storage.resetProfile();
  assert.deepEqual(reset.favorites, []);
  assert.deepEqual(reset.settings, { ...DEFAULT_SETTINGS });
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, caseById } from '../js/cases/index.js';
import { newRun, perform, available, accuse, rumourStatus, hint, lockedByTrust, clone, DIFFICULTIES } from '../js/engine/run.js';
import { validateCase, autoplay, solve } from '../js/engine/validate.js';
import { newCampaign, startCase, campaignAccuse, ending } from '../js/engine/campaign.js';
import { loadSettings, saveCampaign, loadCampaign, LEGACY_KEY, SAVE_KEY } from '../js/engine/save.js';

const forma = caseById('forma');

function mem() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) };
}

test('every case passes the validator', () => {
  for (const cd of CASES) {
    const r = validateCase(cd, { walks: 200, seed: 7 });
    assert.deepEqual(r.errors, [], `${cd.id}: ${r.errors.join('; ')}`);
  }
});

test('automated run solves every case on every difficulty', () => {
  for (const cd of CASES) for (const d of DIFFICULTIES) {
    const r = autoplay(cd, d);
    assert.ok(r.ok, `${cd.id} ${d}`);
    assert.ok(r.s.timeLeft >= 0);
  }
});

test('actions cost time and move the clock', () => {
  const s = newRun(forma, { difficulty: 'normal' });
  const t0 = s.timeLeft;
  perform(forma, s, 's_door');
  assert.equal(s.timeLeft, t0 - 30);
  assert.equal(s.clock, forma.start + 30);
  assert.ok(s.facts.f_time);
  assert.throws(() => perform(forma, s, 's_door'), /not available/);
});

test('samples gate lab tests; facts resolve rumours', () => {
  const s = newRun(forma, { difficulty: 'normal' });
  assert.ok(!available(forma, s).some((a) => a.id === 't_class'));
  perform(forma, s, 's_yard');
  assert.ok(available(forma, s).some((a) => a.id === 't_class'));
  perform(forma, s, 'a_gino_night');
  assert.equal(rumourStatus(forma, s, 'r_tractor'), 'open');
  const ev = perform(forma, s, 't_class');
  assert.ok(ev.some((e) => e.type === 'refute' && e.id === 'r_tractor'));
  assert.equal(rumourStatus(forma, s, 'r_tractor'), 'refuted');
});

test('repeating rumours lowers trust, raises buzz and loses fragile evidence', () => {
  const s = newRun(forma, { difficulty: 'normal' });
  perform(forma, s, 'a_zel_news');
  const ev = perform(forma, s, 'a_mic_rumour');
  assert.equal(s.trust.michele, 0);
  assert.equal(s.buzz, 1);
  assert.ok(ev.some((e) => e.type === 'trust' && e.delta < 0));
  // Michele si è chiuso: le domande gentili sono bloccate, quelle con prova no
  assert.ok(lockedByTrust(forma, s).some((a) => a.id === 'a_mic_night'));
  perform(forma, s, 'a_lor_michele');
  assert.equal(s.buzz, 2);
  assert.ok(s.lost.smp_bed, 'pickup crumbs washed away');
  // la soluzione resta raggiungibile
  assert.ok(solve(forma, s));
});

test('a closed witness reopens in front of a fact', () => {
  const s = newRun(forma, { difficulty: 'normal' });
  perform(forma, s, 'a_zel_news');
  perform(forma, s, 'a_mic_rumour');
  perform(forma, s, 's_door');
  perform(forma, s, 'a_ern_code');
  perform(forma, s, 'a_mic_proof');
  assert.equal(s.trust.michele, 1);
  assert.ok(s.rumours.r_pickup_light);
});

test('hard mode punishes direct questions more', () => {
  const n = newRun(forma, { difficulty: 'normal' });
  const h = newRun(forma, { difficulty: 'hard' });
  for (const s of [n, h]) { perform(forma, s, 'a_zel_news'); perform(forma, s, 'a_ern_loris'); }
  assert.equal(n.trust.ernesto, 1);
  assert.equal(h.trust.ernesto, 0);
});

test('hints: free on easy, cost on normal, none on hard', () => {
  const e = newRun(forma, { difficulty: 'easy' });
  const t = e.timeLeft;
  assert.ok(hint(forma, e));
  assert.equal(e.timeLeft, t);
  const n = newRun(forma, { difficulty: 'normal' });
  hint(forma, n);
  assert.equal(n.timeLeft, n.budget - 30);
  assert.equal(hint(forma, newRun(forma, { difficulty: 'hard' })), null);
});

test('hints follow progress', () => {
  const s = newRun(forma, { difficulty: 'easy' });
  const h1 = hint(forma, s);
  perform(forma, s, 's_yard'); perform(forma, s, 't_class');
  const h2 = hint(forma, s);
  assert.notEqual(h1.t.it, h2.t.it);
});

test('accusation needs the right person and a fact for every question', () => {
  const r = autoplay(forma, 'normal');
  const s = r.s;
  const wrong = accuse(forma, clone(s), { ...r.pick, culprit: 'michele' });
  assert.equal(wrong.correct, false);
  assert.equal(wrong.wrongPerson, 'michele');
  const missing = accuse(forma, clone(s), { ...r.pick, motive: null });
  assert.equal(missing.correct, false);
  assert.equal(missing.wrongPerson, undefined);
  const right = accuse(forma, s, r.pick);
  assert.ok(right.correct);
  assert.ok(right.stars >= 1 && right.stars <= 3);
});

test('campaign: wrong accusations cost credibility and mark the innocent', () => {
  const camp = newCampaign(CASES.map((c) => c.id), { difficulty: 'normal' });
  startCase(camp, forma);
  const r = autoplay(forma, 'normal');
  camp.current = r.s;
  const before = camp.current.timeLeft;
  const v = campaignAccuse(camp, forma, { ...r.pick, culprit: 'michele' });
  assert.equal(v.correct, false);
  assert.equal(camp.credibility, 2);
  assert.ok(camp.current.timeLeft < before);
  assert.equal(camp.current.trust.michele, 0);
  const ok = campaignAccuse(camp, forma, r.pick);
  assert.ok(ok.correct);
  assert.equal(camp.cases.forma.status, 'solved');
  assert.equal(camp.town.michele.trust, 0);
  assert.equal(camp.current, null);
});

test('campaign: losing all credibility archives the case and the story goes on', () => {
  const camp = newCampaign(CASES.map((c) => c.id));
  startCase(camp, forma);
  camp.current = autoplay(forma, 'normal').s;
  for (const who of ['michele', 'gino', 'ernesto']) campaignAccuse(camp, forma, { culprit: who });
  assert.equal(camp.credibility, 0);
  assert.equal(camp.cases.forma.status, 'archived');
  const next = CASES[1];
  if (next) assert.equal(camp.cases[next.id].status, 'open');
  assert.equal(ending(camp).kind, 'bitter');
});

test('full campaign played automatically reaches the clear ending', () => {
  const camp = newCampaign(CASES.map((c) => c.id), { difficulty: 'hard' });
  for (const cd of CASES) {
    startCase(camp, cd);
    const r = autoplay(cd, 'hard', camp.town);
    assert.ok(r.ok, cd.id);
    camp.current = r.s;
    assert.ok(campaignAccuse(camp, cd, r.pick).correct, cd.id);
  }
  assert.ok(camp.finished);
  assert.equal(ending(camp).kind, 'clear');
});

test('saves round-trip; legacy save only carries the mute setting', () => {
  const st = mem();
  st.setItem(LEGACY_KEY, JSON.stringify({ unlocked: ['conchiglia'], stars: { conchiglia: 3 }, muted: true }));
  const s = loadSettings(st);
  assert.equal(s.veteran, true);
  assert.equal(s.muted, true);
  assert.equal(loadCampaign(st), null);
  const camp = newCampaign(CASES.map((c) => c.id));
  startCase(camp, forma);
  perform(forma, camp.current, 's_door');
  saveCampaign(st, camp);
  const back = loadCampaign(st);
  assert.deepEqual(back, JSON.parse(st.getItem(SAVE_KEY)));
  assert.ok(back.current.facts.f_time);
});

/* ---- il validatore deve accorgersi dei casi rotti ---- */

test('validator catches a dead end', () => {
  const cd = clone(forma);
  // il pick-up si apre solo col permesso di Loris, e Loris si può chiudere per sempre
  const pick = cd.actions.find((a) => a.id === 's_pickup');
  pick.needs = { done: ['a_lor_look'] };
  cd.actions = cd.actions.filter((a) => a.id !== 'x_warrant' && a.id !== 't_rind');
  cd.actions.push({ id: 'a_lor_insult', type: 'ask', who: 'loris', style: 'direct', trust: -3, q: { it: 'x', en: 'x' }, a: { it: 'x', en: 'x' } });
  cd.solution.means = ['f_tyre'];
  const r = validateCase(cd, { walks: 300, seed: 3 });
  assert.ok(r.errors.some((e) => e.startsWith('dead end')), r.errors.join('; '));
});

test('validator catches contradictory evidence', () => {
  const cd = clone(forma);
  cd.facts.f_boots.confirms = ['r_tractor'];
  const r = validateCase(cd, { walks: 10 });
  assert.ok(r.errors.some((e) => e.includes('contradiction')));
});

test('validator catches an ambiguous solution', () => {
  const cd = clone(forma);
  cd.facts.f_alibi.clears = ['ernesto'];
  const r = validateCase(cd, { walks: 10 });
  assert.ok(r.errors.some((e) => e.includes('innocent gino has no clearing fact')));
});

test('validator catches missing translations and unsolvable budgets', () => {
  const cd = clone(forma);
  cd.facts.f_time.t.en = '';
  cd.hours.hard = 3;
  const r = validateCase(cd, { walks: 10 });
  assert.ok(r.errors.some((e) => e.includes('missing en')));
  const cd2 = clone(forma);
  cd2.hours.hard = 3;
  const r2 = validateCase(cd2, { walks: 10 });
  assert.ok(r2.errors.some((e) => e.includes('hard budget')));
});

test('town memory: kindness in earlier cases opens shortcuts later, coldness never blocks', async () => {
  const { CASES } = await import('../js/cases/index.js');
  const { newRun, available } = await import('../js/engine/run.js');
  const { solve } = await import('../js/engine/validate.js');
  const fin = CASES.find((c) => c.id === 'nebbia');
  const warm = newRun(fin, { difficulty: 'normal', town: { michele: { trust: 3 }, zelinda: { trust: 3 } } });
  const cold = newRun(fin, { difficulty: 'hard', town: { michele: { trust: 0 }, zelinda: { trust: 0 }, loris: { trust: 0, scarred: true } } });
  const ids = (s) => available(fin, s).map((a) => a.id);
  assert.ok(ids(warm).includes('a_mic_call'));
  assert.ok(!ids(cold).includes('a_mic_call'));
  assert.ok(solve(fin, cold), 'finale stays solvable with a hostile town');
});

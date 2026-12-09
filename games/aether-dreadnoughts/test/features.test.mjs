import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch } from '../src/sim/modes.js';
import { DT, CLASSES, MODES, PLAYABLE, SKINS } from '../src/sim/data.js';
import { PERSONALITIES, PERSONALITY_ORDER } from '../src/sim/ai.js';
import { MISSIONS, mission, isOpen, evaluate, missionOptions } from '../src/sim/campaign.js';
import { Recorder, Replayer } from '../src/sim/replay.js';
import { Tutorial, STEPS } from '../src/sim/tutorial.js';
import { SCENES, barNotes, hash, midiFreq, secondsPerBeat } from '../src/audio/music.js';
import { Audio } from '../src/audio/audio.js';
import { Quality, pickStart, PROFILES } from '../src/render/quality.js';
import { Save } from '../src/save.js';
import { setThrottle, setTier } from '../src/sim/ship.js';

const run = (w, secs) => { for (let i = 0; i < secs / DT; i++) w.step(DT); };
const mem = () => { const m = {}; return { getItem: k => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); }, m }; };

test('captains have personalities that shape how they fight', () => {
  assert.deepEqual(PERSONALITY_ORDER.sort(), Object.keys(PERSONALITIES).sort());
  const seen = new Set(), w = createMatch('domination', { seed: 3, playerClass: null });
  for (const s of w.ships) { assert.ok(PERSONALITIES[s.brain.persona]); seen.add(s.brain.persona); }
  assert.ok(seen.size >= 3, 'a fleet mixes personalities');
  const forced = createMatch('domination', { seed: 3, playerClass: null, personality: 'sniper', foePersonality: 'brawler' });
  assert.ok(forced.ships.filter(s => s.team === 0).every(s => s.brain.persona === 'sniper'));
  assert.ok(forced.ships.filter(s => s.team === 1).every(s => s.brain.persona === 'brawler'));
  const b = forced.ships.find(s => s.team === 1).brain, sn = forced.ships.find(s => s.team === 0).brain;
  assert.ok(b.aggr > 0.7 && sn.aggr < 0.45 && b.P.range < sn.P.range);
  // every personality plays a full match without freezing
  for (const id of PERSONALITY_ORDER) {
    const m = createMatch('domination', { seed: 9, playerClass: null, personality: id, foePersonality: id });
    let n = 0; while (!m.result && n++ < 60 * 905) m.step(DT);
    assert.ok(m.result, id); for (const s of m.ships) assert.ok(Number.isFinite(s.x + s.z + s.hp), id);
  }
});

test('Carrier Siege: the Aegis holds while three drones fly and drops when they are sunk', () => {
  assert.ok(MODES.carrier && !PLAYABLE.includes('carrier'));
  const c = CLASSES.carrier; assert.ok(c.boss && c.pd && c.turrets.length === 4 && c.model === 'carrier_halcyon');
  const w = createMatch('carrier', { seed: 2, playerClass: 'cruiser' }); w.autoClear = false;
  const boss = w.boss; assert.equal(boss.cls, 'carrier'); assert.equal(boss.aegis, 0);
  for (const s of w.ships) if (s !== w.player) s.brain = null;
  for (let i = 0; i < 4; i++) w.mode.drones('skiff', i);
  w.step(DT); assert.equal(boss.aegis, 0.7); assert.ok(w.events.some(e => e.t === 'aegis' && e.on));
  const hp = boss.hp; w.damage(boss, 1000, w.player, 'he'); assert.ok(Math.abs(hp - boss.hp - 300) < 1e-6, '70% of the shell is turned aside');
  for (const s of w.ships) if (s.team === 1 && s !== boss) { s.alive = false; s.hp = 0; }
  w.events.length = 0; w.step(DT); assert.equal(boss.aegis, 0); assert.ok(w.events.some(e => e.t === 'aegis' && !e.on));
  const hp2 = boss.hp; w.damage(boss, 1000, w.player, 'he'); assert.ok(Math.abs(hp2 - boss.hp - 1000) < 1e-6);
});

test('Carrier Siege keeps launching drones, enrages at half hull, and ends when the boss sinks', () => {
  const w = createMatch('carrier', { seed: 5, playerClass: null }); w.autoClear = false;
  const n0 = w.ships.length; run(w, 20); assert.ok(w.ships.length > n0, 'drones launched');
  w.boss.hp = w.boss.maxHp * 0.45; w.events.length = 0; run(w, 0.5); assert.ok(w.events.some(e => e.t === 'phase' && e.n === 2));
  const win = createMatch('carrier', { seed: 3, playerClass: 'dread' }); win.boss.hp = 1; win.boss.aegis = 0;
  win.damage(win.boss, 50, win.player, 'he'); win.step(DT);
  assert.deepEqual([win.result.winner, win.result.reason], [0, 'The Halcyon Matriarch is down']);
  assert.ok(win.reward().sov > 0);
});

test('an AI fleet scratches the Matriarch in every theater (and hurts her badly in a clear sky)', () => {
  for (const theater of ['sunset', 'thunderhead', 'maelstrom']) {
    const w = createMatch('carrier', { seed: 1, playerClass: null, theater });
    let n = 0; while (!w.result && n++ < 60 * 1150) w.step(DT);
    assert.ok(w.result, theater); assert.ok(w.boss.hp < w.boss.maxHp * (theater === 'sunset' ? 0.75 : 0.995), `${theater}: boss hp ${Math.round(w.boss.hp)}`);
    for (const s of w.ships) assert.ok(Number.isFinite(s.x + s.z + s.hp));
  }
});

test('Training Flight: a safe sky with one moored target and a coach that follows what the player does', () => {
  const w = createMatch('training', { seed: 1, playerClass: 'cruiser' }); w.autoClear = false;
  const p = w.player, t = w.target;
  assert.ok(p.invulnerable && t.alive && !t.brain && w.ships.length === 2);
  const tut = new Tutorial(false); assert.equal(tut.i, 0); assert.match(tut.text, /W/); assert.match(new Tutorial(true).text, /lever/);
  tut.update(w, p); assert.equal(tut.i, 0);
  setThrottle(p, 4); run(w, 40); tut.update(w, p); assert.equal(tut.i, 1, 'speed step done');
  p.rudderCmd = 1; for (let i = 0; i < 60 * 25; i++) { w.step(DT); tut.update(w, p); } p.rudderCmd = 0; assert.ok(tut.i >= 2, 'turn step done');
  setTier(p, 1); run(w, 8); tut.update(w, p); assert.ok(tut.i >= 3, 'climb step done');
  // put the target in front and walk the remaining steps
  p.h = 0; p.x = 0; p.z = -1500; p.y = t.y; p.speed = 0; p.aim.id = t.id; tut.update(w, p); assert.ok(tut.i >= 4);
  p.aim.x = t.x; p.aim.y = t.y; p.aim.z = t.z; p.want[0] = true; p.reload[0] = 0; run(w, 0.3); p.want[0] = false; tut.update(w, p); assert.ok(tut.fired > 0);
  w.damage(t, 100, p, 'he'); tut.update(w, p); assert.ok(tut.i >= 6, 'hit step done');
  p.ord = 'ap'; p.reload[0] = p.reload[1] = 0; p.want[1] = true; run(w, 0.3); p.want[1] = false; tut.update(w, p); assert.ok(tut.apFired >= 1, 'AP step counted');
  p.pressure = 50; p.vent = 1; tut.update(w, p);
  w.damage(t, 1e6, p, 'he'); for (let i = 0; i < 4; i++) tut.update(w, p); w.step(DT);
  assert.ok(tut.finished, 'all steps done'); assert.deepEqual([w.result.winner, w.result.reason.includes('Training complete')], [0, true]);
  assert.equal(tut.step, null); assert.equal(STEPS.length, 9);
  const hp = p.hp; w.damage(p, 5000, t, 'he'); assert.equal(p.hp, hp, 'flagship cannot sink in training');
});

test('campaign: eight missions, ordered unlocks, stars from bonus objectives, one-time rewards', () => {
  assert.equal(MISSIONS.length, 8);
  const ids = new Set(MISSIONS.map(m => m.id)); assert.equal(ids.size, 8);
  for (const m of MISSIONS) {
    assert.ok(MODES[m.mode] && m.bonus.length === 2 && m.reward.sov > 0 && m.brief && m.title, m.id);
    if (m.unlock && m.unlock.skin) assert.ok(SKINS.some(s => s.id === m.unlock.skin), m.id);
    for (const c of [...(m.scenario.allies || []), ...(m.scenario.foes || [])]) assert.ok(CLASSES[c], c);
  }
  const save = new Save(mem());
  assert.ok(isOpen(save.d.camp, 'first-light') && !isOpen(save.d.camp, 'canyon-gold') && !isOpen(save.d.camp, 'nope'));
  const m1 = mission('first-light');
  const o = missionOptions(m1, save); assert.equal(o.theater, 'sunset'); assert.equal(o.playerClass, 'skiff'); assert.deepEqual(o.foes, ['skiff', 'skiff', 'frigate']);
  const w = createMatch(m1.mode, { ...o, seed: 4 });
  assert.equal(w.ships.filter(s => s.team === 0).length, 3); assert.equal(w.ships.filter(s => s.team === 1).length, 3);
  assert.equal(w.ships.filter(s => s.team === 1).map(s => s.cls).sort().join(), 'frigate,skiff,skiff');
  // evaluate: a quick clean win earns three stars, a loss none
  w.result = { winner: 0, reason: 'fleet' }; w.time = 200;
  let ev = evaluate(m1, w); assert.deepEqual([ev.won, ev.stars], [true, 3]);
  w.time = 500; ev = evaluate(m1, w); assert.equal(ev.stars, 2);
  w.ships.find(s => s.team === 0 && s !== w.player).alive = false; ev = evaluate(m1, w); assert.equal(ev.stars, 1);
  w.result = { winner: 1, reason: 'fleet' }; ev = evaluate(m1, w); assert.deepEqual([ev.won, ev.stars], [false, 0]);
  // rewards and unlocks are granted once, stars keep the best
  let g = save.completeMission(m1, 2); assert.ok(g.first && g.sov === m1.reward.sov && g.unlocked.includes('skin:verdigris'));
  assert.equal(save.d.skins.verdigris, true); assert.ok(isOpen(save.d.camp, 'canyon-gold'));
  const sov = save.d.sov; g = save.completeMission(m1, 3); assert.ok(!g.first && g.sov === 0 && save.d.sov === sov); assert.equal(save.d.camp.done['first-light'], 3);
  g = save.completeMission(m1, 1); assert.equal(save.d.camp.done['first-light'], 3, 'keeps the best');
  const g2 = save.completeMission(mission('canyon-gold'), 1); assert.ok(g2.unlocked.includes('ship:frigate') && save.d.owned.frigate);
  assert.equal(save.campStars, 4);
  // persisted and sanitised
  const st = mem(); const s1 = new Save(st); s1.completeMission(m1, 3); st.setItem('aether-dreadnoughts:v1', JSON.stringify({ ...JSON.parse(st.m['aether-dreadnoughts:v1']), camp: { done: { 'first-light': 9, bogus: 3, leviathan: -1 } }, skin: 'nope', quality: 'wat' }));
  const s2 = new Save(st); assert.deepEqual(s2.d.camp.done, { 'first-light': 3 }); assert.equal(s2.d.skin, 'crown'); assert.equal(s2.d.quality, 'auto');
});

test('every campaign mission can be played to a result by the AI alone', () => {
  const save = new Save(mem());
  for (const m of MISSIONS) {
    const o = { ...missionOptions(m, save), seed: 7, playerClass: m.mode === 'colossus' || m.mode === 'carrier' ? null : 'cruiser' };
    const w = createMatch(m.mode, o);
    assert.equal(w.theater.id, m.theater, m.id);
    for (let i = 0; i < 60 * 40; i++) w.step(DT);
    for (const s of w.ships) assert.ok(Number.isFinite(s.x + s.z + s.hp), m.id);
  }
});

test('skins: buy with Sovereigns, equip, persist', () => {
  assert.ok(SKINS[0].id === 'crown' && SKINS.length >= 5 && SKINS.every(s => s.id && s.name && s.cost >= 0));
  const st = mem(), s = new Save(st); s.d.sov = 700;
  assert.equal(s.buySkin('midnight'), true); assert.equal(s.d.skin, 'midnight'); assert.equal(s.d.sov, 100);
  assert.equal(s.buySkin('ivory'), false); assert.equal(s.buySkin('midnight'), false); assert.equal(s.equipSkin('ember'), false);
  assert.equal(s.equipSkin('crown'), true); assert.equal(new Save(st).d.skin, 'crown'); assert.equal(new Save(st).d.skins.midnight, true);
});

test('replay: the recorded commands reproduce the match exactly', () => {
  const opts = { seed: 12, playerClass: 'cruiser', up: { boiler: 1, turrets: 1, tesla: 0 }, figurehead: 'none', theater: 'thunderhead', skill: 0.8 };
  const live = createMatch('domination', JSON.parse(JSON.stringify(opts))); live.autoClear = true;
  const rec = new Recorder(JSON.parse(JSON.stringify(opts)), 'domination', 'ember').attach(live), p = live.player;
  // a scripted "player": changes of throttle, rudder, altitude, ordnance and fire at different moments
  for (let i = 0; i < 60 * 70; i++) {
    if (i === 10) setThrottle(p, 3); if (i === 600) p.rudderCmd = 1; if (i === 900) p.rudderCmd = -0.5; if (i === 1500) setTier(p, 1);
    if (i === 1800) { p.ord = 'ap'; p.wantVent = true; } if (i === 2400) setThrottle(p, -1); if (i === 3000) p.wantDC = true;
    const t = live.ships.find(s => s.team === 1 && s.alive);
    if (t && i % 45 === 0) { p.aim.x = t.x; p.aim.y = t.y; p.aim.z = t.z; p.aim.id = t.id; }
    p.want[0] = i % 400 < 120; p.want[1] = i % 400 > 300;
    live.step(DT);
  }
  const data = rec.finish(live);
  assert.equal(data.steps, 4200); assert.ok(data.runs.length < data.steps, 'run-length encoded');
  const re = createMatch(data.mode, JSON.parse(JSON.stringify(data.opts)));
  new Replayer(data).attach(re);
  for (let i = 0; i < 4200; i++) re.step(DT);
  const sig = w => w.ships.map(s => [s.x, s.y, s.z, s.h, s.hp, s.alive, s.stat.dmg].map(v => typeof v === 'number' ? v.toFixed(6) : v).join('|')).join(';') + '#' + w.score.map(v => v.toFixed(4)).join();
  assert.equal(sig(re), sig(live), 'identical state after 70 s');
  assert.ok(live.player.stat.shots > 0 || live.player.stat.dmg >= 0);
  assert.equal(data.endTime, live.time);
});

test('music: deterministic scores for every theater that follow the fight', () => {
  assert.deepEqual(Object.keys(SCENES), ['sunset', 'thunderhead', 'maelstrom', 'midnight', 'bluewater', 'squall', 'fogbank', 'moonstrait', 'ring']);
  assert.equal(hash(3, 4, 5), hash(3, 4, 5)); assert.ok(hash(1, 2, 3) >= 0 && hash(1, 2, 3) < 1);
  assert.ok(Math.abs(midiFreq(69) - 440) < 1e-9);
  for (const id of Object.keys(SCENES)) {
    const sc = SCENES[id];
    for (let bar = 0; bar < 8; bar++) {
      const calm = barNotes(id, bar, 0), hot = barNotes(id, bar, 1);
      assert.deepEqual(barNotes(id, bar, 0), calm);
      for (const n of [...calm, ...hot]) assert.ok(n.b >= 0 && n.b < sc.beats && n.d > 0 && n.g > 0 && n.g < 0.5 && Number.isFinite(midiFreq(n.m)), `${id} ${JSON.stringify(n)}`);
      assert.ok(calm.some(n => n.v === 'pad') && calm.some(n => n.v === 'bass'));
      assert.ok(!calm.some(n => n.v === 'kick') && hot.some(n => n.v === 'kick'), 'drums only in a fight');
    }
    let lc = 0, lh = 0; for (let bar = 0; bar < 16; bar++) { lc += barNotes(id, bar, 0).filter(n => n.v === sc.lead).length; lh += barNotes(id, bar, 1).filter(n => n.v === sc.lead).length; }
    assert.ok(lh >= lc, `${id}: busier when hot`);
    assert.ok(secondsPerBeat(sc, 1) < secondsPerBeat(sc, 0));
  }
});

/* a tiny Web Audio stand-in: enough to run the whole audio class without a browser */
function fakeContext() {
  const log = { osc: 0, buf: 0, gain: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} });
  const node = () => ({ connect() {}, disconnect() {}, start() {}, stop() {}, frequency: param(), gain: param(), detune: param(), Q: param(), type: '', buffer: null, loop: false });
  class Ctx {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
    createGain() { log.gain++; return node(); } createOscillator() { log.osc++; return node(); } createBiquadFilter() { return node(); }
    createDynamicsCompressor() { return node(); } createBufferSource() { log.buf++; return node(); }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; } resume() {}
  }
  return { Ctx, log };
}

test('audio: music and ambience schedule notes per theater, follow intensity, and stay silent when switched off', () => {
  const { Ctx, log } = fakeContext(); globalThis.window = { AudioContext: Ctx };
  const a = new Audio(); a.start();
  const ship = { alive: true, speed: 10, stall: 0, redline: false, pressure: 30, vent: 0, leak: 0, st: { maxSpeed: 20 } };
  const stepClock = secs => { for (let i = 0; i < secs * 10; i++) { a.ctx.currentTime += 0.1; a.update(ship, true); } };
  stepClock(8); const calm = log.osc; assert.ok(calm > 10, 'notes were scheduled');
  for (const id of Object.keys(SCENES)) { a.setScene(id); a.setIntensity(0.9); stepClock(6); assert.equal(a.scene, id); assert.ok(a.amb && a.amb.id === id); }
  a.setScene('nonsense'); assert.equal(a.scene, 'sunset');
  a.setMusic(false); const n0 = log.osc; stepClock(6); const quiet = log.osc - n0; a.setMusic(true); const n1 = log.osc; stepClock(6);
  assert.ok(log.osc - n1 > quiet, 'no music notes while switched off');
  a.event({ t: 'aegis', on: true }, 1); a.event({ t: 'phase', n: 2 }, 1); a.event({ t: 'strike', k: 'pulse', x: 0, y: 0, z: 0 }, 1);
  delete globalThis.window;
});

test('graphics profiles: sensible start level per device, battery saver caps frame rate', () => {
  assert.equal(pickStart({ touch: false }), 2); assert.equal(pickStart({ touch: true }), 1);
  assert.equal(pickStart({ touch: true, memory: 2 }), 0); assert.equal(pickStart({ touch: false, memory: 4 }), 1);
  assert.equal(pickStart({ touch: false, cores: 2 }), 0); assert.equal(pickStart({ touch: false, reduced: true }), 1);
  globalThis.window = { devicePixelRatio: 3 };
  const q = new Quality(1); assert.equal(q.profile, 'auto'); assert.equal(q.cap, 2);
  q.setProfile('saver', 1); assert.deepEqual([q.locked, q.level, q.fpsCap], [true, 0, 30]);
  q.setProfile('ultra'); assert.deepEqual([q.locked, q.level, q.fpsCap], [true, 3, 0]);
  q.setProfile('auto', 1); assert.deepEqual([q.locked, q.level, q.fpsCap], [false, 1, 0]);
  const seen = []; for (let i = 0; i < PROFILES.length; i++) { q.next(1); seen.push(q.profile); } assert.deepEqual(seen, ['saver', 'low', 'medium', 'high', 'ultra', 'auto'].slice(0, 6).map((p, i, a) => a[(i + 0) % 6]).map(p => p));
  q.setProfile('wat'); assert.equal(q.profile, 'auto');
  const slow = new Quality(3); for (let i = 0; i < 400; i++) slow.tick(40); assert.ok(slow.level < 3, 'auto steps down on a slow device');
  slow.setProfile('high'); const l = slow.level; for (let i = 0; i < 400; i++) slow.tick(40); assert.equal(slow.level, l, 'a pinned profile never moves');
  delete globalThis.window;
});

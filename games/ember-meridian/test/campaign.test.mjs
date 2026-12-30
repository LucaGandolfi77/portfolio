import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GameEngine } from '../src/engine.js';
import { ALIENS, MAPS, SHIPS } from '../src/data.js';
import { CHAPTERS, GUIDE } from '../src/story.js';
import { MODS } from '../src/mods.js';
import { THEMES, musicState, notesAt } from '../src/music.js';

const FACTIONS = ['mmo', 'eic', 'vru'];
const seeded = (a = 7) => () => { a = (a * 16807) % 2147483647; return a / 2147483647; };
const run = (e, secs, input = {}) => { for (let i = 0; i < secs * 20; i++) { e.step(0.05, input, i * 50); e.drainEvents(); } };
/** A pilot who stands on the mark of a given step, with the step running. */
function at(f, ch, step, level = 6) {
  const e = new GameEngine(seeded());
  e.createPilot('T', f);
  e.startCampaign(false);
  Object.assign(e.state, { level, immortalMode: true });
  Object.assign(e.state.campaign, { ch, step });
  e.buildMapEntities(e.missionMap());
  const m = e._point(e.currentStep().at);
  Object.assign(e.state.player, { x: m.x, y: m.y });
  run(e, 0.1);
  assert.equal(e.state.mission.phase, 'live');
  return e;
}
const find = (type) => { for (const f of FACTIONS) for (const [c, ch] of CHAPTERS[f].entries()) for (const [i, s] of ch.steps.entries()) if (s.type === type) return [f, c, i]; return null; };
const texts = (o, out = []) => { if (o && typeof o === 'object') { if ('en' in o || 'it' in o) out.push(o); else Object.values(o).forEach((v) => texts(v, out)); } return out; };

test('chapters are well formed, reachable at their level and clear of safe zones', () => {
  const steps = [];
  for (const f of FACTIONS) {
    assert.equal(CHAPTERS[f].length, 6);
    let last = 0;
    for (const ch of CHAPTERS[f]) {
      assert.ok(MAPS[ch.map].reqLevel <= ch.level && ch.level >= last, ch.id);
      last = ch.level;
      if (ch.module) assert.ok(MODS[ch.module]);
      for (const s of ch.steps) steps.push([ch.map, s]);
    }
    assert.equal(CHAPTERS[f][5].steps.at(-1).type, 'boss');
  }
  for (const [map, s] of steps) {
    const e = new GameEngine(seeded());
    e.createPilot('T', MAPS[map].faction);
    const b = e.getMapBounds(map);
    for (const p of [s.at, s.to, ...(s.path || [])].filter(Boolean)) {
      const [x, y] = [p[0] * b.width, p[1] * b.height];
      const spots = [...MAPS[map].portals, ...(MAPS[map].station ? [MAPS[map].station] : [])];
      for (const q of spots) assert.ok(Math.hypot(q.x - x, q.y - y) > 600, `${map} ${s.type} is too close to a safe zone`);
    }
    for (const id of [...(s.pack || []), ...(s.guard || []), ...(s.waves || []).flat(3), s.unit].filter((x) => typeof x === 'string')) assert.ok(ALIENS[id], id);
  }
});

test('every story text exists in both languages', () => {
  const all = [...texts(GUIDE), ...texts(CHAPTERS)];
  assert.ok(all.length > 70);
  for (const f of FACTIONS) for (const ch of CHAPTERS[f]) for (const s of ch.steps) if (s.name) assert.ok(s.name.en && s.name.it, `${ch.title.en}: untranslated name`);
  for (const o of all) assert.ok(o.en?.length > 1 && o.it?.length > 1, JSON.stringify(o));
  const src = readFileSync(new URL('../src/i18n.js', import.meta.url), 'utf8');
  const [en, it] = src.split(/^  it: \{/m).map((p) => new Set([...p.matchAll(/^ {4}(\w+): /gm)].map((m) => m[1])));
  assert.deepEqual([...en].filter((k) => !it.has(k)), []);
  assert.deepEqual([...it].filter((k) => !en.has(k)), []);
});

test('new pilots get the lessons, can skip them once, and older saves start at chapter one', () => {
  const e = new GameEngine(seeded());
  e.createPilot('T', 'eic');
  assert.equal(e.missionInfo(), null);
  e.startCampaign(true);
  assert.equal(e.missionInfo().guide, true);
  e.skipGuide();
  assert.equal(e.missionInfo().number, 1);
  assert.equal(e.state.mods.owned.prism, 1);
  e.skipGuide();
  assert.equal(e.state.mods.owned.prism, 1);

  const old = JSON.parse(e.serialize());
  delete old.campaign;
  delete old.mods;
  e.loadSerialized(JSON.stringify(old));
  assert.equal(e.missionInfo().guide, false);
  assert.equal(e.missionInfo().number, 1);
  assert.deepEqual(e.state.mods, { owned: {}, fit: [] });
});

for (const type of ['kill', 'collect', 'escort', 'defend', 'chase', 'boss']) {
  test(`${type}: death, leaving and reloading restart the step cleanly`, () => {
    const pos = find(type);
    const e = at(...pos);
    run(e, 3);
    const where = { ...e.state.campaign };
    const clean = () => {
      assert.deepEqual({ ...e.state.campaign }, where);
      assert.equal(e.state.aliens.filter((a) => a.mission).length, 0);
      assert.equal(e.state.pilots.filter((p) => p.ward).length, 0);
      assert.equal(e.state.boxes.filter((b) => b.kind === 'missionBox').length, 0);
      assert.equal(e.state.mission.phase, 'go');
    };
    e.state.immortalMode = false;
    e.damagePlayer(1e9);
    run(e, 1);
    e.respawnPlayer();
    assert.equal(e.state.mapId, e.missionMap(), 'back in the sector of the chapter');
    clean();
    e.buildMapEntities('4-1');
    clean();
    run(e, 0.2);
    assert.ok(e.state.mission.mark, 'points to a gate that leads back');
    const f = new GameEngine(seeded());
    f.loadSerialized(e.serialize());
    assert.equal(f.currentStep().type, type);
    assert.equal(f.state.mission.phase, 'go');
  });
}

test('losing the convoy, the site or the runner gives another try', () => {
  for (const type of ['escort', 'defend', 'chase']) {
    const e = at(...find(type));
    if (type === 'chase') e.state.aliens.find((a) => a.runner).leg = 99;
    else e._damageAiVsAi(e._ward(), 1e9, { id: 'x' });
    run(e, 0.1);
    assert.equal(e.state.mission.phase, 'wait', type);
    assert.equal(e.state.aliens.some((a) => a.mission), false);
    run(e, 5);
    assert.equal(e.state.mission.phase, 'live', type);
  }
});

test('targets shot down by allies count, and raiders hunt the convoy until provoked', () => {
  const e = at(...find('kill'));
  const c = { ...e.state.campaign };
  for (const a of e.state.aliens.filter((x) => x.mission)) e.damageAlien(a, 1e9, 'laser', 0, { id: 'plt_x' });
  run(e, 0.1);
  assert.notDeepEqual({ ...e.state.campaign }, c);

  const d = at(...find('defend'));
  Object.assign(d.state.player, { x: 400, y: 400 });
  run(d, 12);
  assert.ok(d._ward().hp < d._ward().maxHp, 'the site is under fire while the pilot is away');
});

test('a chapter pays once and moves on; the last one ends the campaign', () => {
  const e = at('vru', 5, 0);
  const { credits } = e.state;
  for (const a of e.state.aliens.filter((x) => x.mission)) e.damageAlien(a, 1e9);
  run(e, 0.1);
  assert.ok(e.state.credits >= credits + 120000);
  assert.equal(e.missionInfo(), null);
  run(e, 2);
  const f = new GameEngine(seeded());
  f.loadSerialized(e.serialize());
  assert.equal(f.missionInfo(), null);
});

function fighter(mods, rank = 1) {
  const e = new GameEngine(seeded());
  e.createPilot('T', 'mmo');
  const s = e.state;
  s.aliens = []; s.pilots = [];
  s.director.cd = 999;
  Object.assign(s.player, { x: 3600, y: 1500 });
  for (const id of mods) s.mods.owned[id] = rank;
  s.mods.fit = mods;
  return e;
}

test('modules: ranks, slots and duplicates', () => {
  const e = fighter([]);
  for (let i = 0; i < 3; i++) e.gainModule('coil');
  const lum = e.state.uridium;
  e.gainModule('coil');
  assert.equal(e.state.mods.owned.coil, 3);
  assert.equal(e.state.uridium, lum + 500);
  e.gainModule('wake');
  e.toggleModule('coil'); e.toggleModule('wake');
  assert.deepEqual(e.state.mods.fit, ['wake'], 'one slot before level 4');
  e.state.level = 4;
  e.toggleModule('coil');
  assert.deepEqual(e.state.mods.fit, ['wake', 'coil']);
  assert.equal(e.toggleModule('nest'), false);
});

test('modules change the fight: bounce, coil, veil, wake, heart, relay, nest, anchor', () => {
  let e = fighter(['prism']);
  const spawn = (x, y, mode = 'fight') => e.spawnAlien('sibelon', x, y, { mode });
  let a = spawn(3750, 1500);
  const awake = spawn(3800, 1600);
  const asleep = spawn(3750, 1620, 'idle');
  const total = (u) => u.hp + u.shield;
  const [t1, t2] = [total(awake), total(asleep)];
  e.fireLaserAtAlien(a, e.getComputedStats());
  assert.ok(total(awake) < t1);
  assert.equal(total(asleep), t2, 'sleeping packs are left alone');

  e = fighter(['coil']);
  const shots = Array.from({ length: 6 }, () => e._modShot(100, 0));
  assert.deepEqual(shots.map((x) => x.dmg), [100, 100, 100, 100, 100, 250]);
  assert.ok(shots[5].bypass > 0);

  // A shield that breaks while a marked area goes off must not disturb the loop over the areas
  e = fighter(['veil']);
  a = spawn(3700, 1500);
  const weak = e.spawnAlien('streuner', 3560, 1500, { mode: 'fight' });
  weak.hp = 1; weak.shield = 0;
  for (let i = 0; i < 4; i++) e.addHazard({ kind: 'circle', x: 3600, y: 1500, r: 200, dur: 0.01, dmg: 2500, color: '#fff', ownerId: weak.id });
  e.state.immortalMode = true;
  const before = total(a);
  run(e, 0.15);
  assert.ok(total(a) < before && !e.state.aliens.includes(weak));
  assert.ok(e.state.modVeilCd > 11);

  e = fighter(['wake']);
  run(e, 1, { moveX: 1, boost: true });
  assert.ok(e.state.wake.length > 3);
  a = spawn(e.state.wake[2].x, e.state.wake[2].y);
  const w0 = total(a);
  run(e, 0.4);
  assert.ok(total(a) < w0);

  e = fighter(['heart', 'nest']);
  e.state.player.hp = 1000;
  a = e.spawnAlien('streuner', 3700, 1500, { mode: 'fight' });
  spawn(3900, 1500);
  e.damageAlien(a, 1e6);
  assert.equal(e.state.player.hp, 1200);
  assert.equal(e.state.projectiles.length, 2);

  e = fighter(['skip', 'anchor']);
  assert.equal(e._modShot(100, 0).dmg, 100);
  const { maxRange } = e.getComputedStats();
  run(e, 1.2);
  assert.equal(e.getComputedStats().maxRange, maxRange + 80);
  assert.equal(e._modShot(100, 0).dmg, 125);
  e.state.modRush = 5;
  assert.equal(e._modShot(100, 0).dmg, 175);
});

test('music: every theme plays, stays in range, and follows the danger near the ship', () => {
  for (const [name, th] of Object.entries(THEMES)) {
    for (const p of ['bass', 'arp', 'kick', 'snare', 'hat', 'tom']) if (th[p]) assert.equal(th[p].length, 16, `${name}.${p}`);
    for (let bar = 0; bar < 16; bar++) {
      const notes = Array.from({ length: 16 }, (_, i) => notesAt(name, bar, i, 3)).flat();
      assert.ok(notes.length >= 5, `${name} bar ${bar}`);
      for (const [, midi, dur, level] of notes) assert.ok(midi >= 0 && midi < 100 && dur > 0 && level > 0 && level < 1);
    }
  }
  const e = fighter([]);
  assert.equal(musicState(e.state), 'explore');
  const far = e.spawnAlien('streuner', 6500, 4800, { mode: 'fight' });
  assert.equal(musicState(e.state), 'explore', 'a distant fight is somebody else’s');
  far.x = 3700; far.y = 1500;
  assert.equal(musicState(e.state), 'combat');
  e.spawnAlien('slag_colossus', 3900, 1500, { mode: 'fight' });
  assert.equal(musicState(e.state), 'boss');
});

test('the slowest and the fastest hull can both catch a runner', () => {
  for (const ship of [SHIPS.at(-1).id, 'spearhead']) {
    const e = at(...find('chase'));
    e.state.shipId = ship;
    const a = e.state.aliens.find((x) => x.runner);
    run(e, 1);
    assert.ok(Math.hypot(a.vx, a.vy) < e.getComputedStats().speed, `${ship} can catch the runner`);
  }
});

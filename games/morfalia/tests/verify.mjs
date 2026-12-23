/* ===== MORFALIA · Automated Integrity & Full-Campaign Simulation Test ===== */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Minimal mocks for browser globals used by audio/storage during headless Node test
globalThis.window = { AudioContext: null };
const memStorage = new Map();
globalThis.localStorage = {
  getItem: (k) => (memStorage.has(k) ? memStorage.get(k) : null),
  setItem: (k, v) => memStorage.set(k, String(v)),
  removeItem: (k) => memStorage.delete(k)
};

import { TILES, POWERS, REGIONS } from '../src/data/config.js';
import { ITEMS, CROPS, RECIPES } from '../src/data/items.js';
import { BIOMINI, BIOMINI_BY_ID, RARITIES } from '../src/data/biomini.js';
import { HABITATS } from '../src/data/habitats.js';
import { CHAPTERS, QUESTS, LORE_LOGS } from '../src/data/story.js';
import { VISITORS } from '../src/data/visitors.js';
import { createInitialState, GameSimulation, WALK_SPEED } from '../src/engine/simulation.js';
import { guideFor, dockFor } from '../src/engine/guide.js';
import { saveGame, loadGame } from '../src/engine/storage.js';
import { createMimoMesh, createProfessorMesh, createBiominoMesh, createObjectMesh } from '../src/engine/models3d.js';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// 1. Verify PWA manifest & Service Worker asset list
const manifest = JSON.parse(fs.readFileSync(path.join(rootDir, 'manifest.webmanifest'), 'utf8'));
assert.equal(manifest.display, 'standalone');
for (const icon of manifest.icons) {
  assert.ok(fs.existsSync(path.join(rootDir, icon.src)), `Missing icon: ${icon.src}`);
}
const swSrc = fs.readFileSync(path.join(rootDir, 'sw.js'), 'utf8');
const swMatches = [...swSrc.matchAll(/'\.\/([^']+)'/g)].map((m) => m[1]);
assert.ok(swMatches.length >= 15, 'SW should precache all modules');
for (const rel of swMatches) {
  assert.ok(fs.existsSync(path.join(rootDir, rel)), `SW missing asset: ${rel}`);
}

for (const sub of ['src', 'src/data', 'src/engine', 'src/ui', 'models']) {
  for (const f of fs.readdirSync(path.join(rootDir, sub))) {
    if (/\.(js|glb)$/.test(f)) assert.ok(swMatches.includes(`${sub}/${f}`), `Not precached by the SW: ${sub}/${f}`);
  }
}

// 2. Verify IP cleanliness (zero copyrighted terms in games/morfalia)
const forbidden = ['pokemon', 'pokémon', 'pokopia', 'ditto', 'tangrowth', 'bulbasaur', 'squirtle', 'pikachu', 'pokeball', 'nintendo', 'game freak'];
function walkFiles(dir) {
  const out = [];
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'tests' || ent.name === 'vendor') continue;
    const p = path.join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walkFiles(p));
    else out.push(p);
  }
  return out;
}
for (const f of walkFiles(rootDir)) {
  const txt = fs.readFileSync(f, 'utf8').toLowerCase();
  for (const word of forbidden) {
    assert.ok(!txt.includes(word), `Forbidden copyrighted word "${word}" found in ${f}`);
  }
}

// 3. Data integrity checks
assert.equal(REGIONS.length, 5, 'Should have 5 regions');
assert.equal(BIOMINI.length, 56, 'Should have 56 original Biomini');
assert.equal(HABITATS.length, 50, 'Should have 50 habitats');
assert.equal(CHAPTERS.length, 6, 'Should have 6 chapters');
assert.equal(LORE_LOGS.length, 10, 'Should have 10 lore logs');

for (const bio of BIOMINI) {
  assert.ok(bio.num >= 1 && bio.num <= 56, `Invalid Quaderno num for ${bio.id}`);
  assert.ok(RARITIES[bio.rarity], `Missing rarity for ${bio.id}`);
  assert.ok(bio.trait && bio.curiosity, `Missing Quaderno lore for ${bio.id}`);
}

for (const rec of RECIPES) {
  assert.ok(ITEMS[rec.out], `Recipe output missing item: ${rec.out}`);
  for (const k of Object.keys(rec.cost)) {
    assert.ok(ITEMS[k], `Recipe cost missing item: ${k}`);
  }
}

// ids are save keys and never change; the shown names must not go back to the old cast
{
  const shown = JSON.stringify([BIOMINI, HABITATS, CHAPTERS, QUESTS, LORE_LOGS, VISITORS, ITEMS, POWERS, REGIONS], (k, v) => (['id', 'attracts', 'taughtBy', 'objType'].includes(k) ? undefined : v));
  for (const old of ['Mimo', 'Intreccio', 'Professore', 'Voltacchio', 'Scintillino', 'Fornacino', 'Ciotolino', 'Astralio', 'Nubolino', 'Morfomimosi', 'Santuario']) assert.ok(!shown.includes(old), `Old name still shown: ${old}`);
  assert.equal(new Set(BIOMINI.map((b) => b.name)).size, 56, 'Biomini names must be unique');
}

for (const hab of HABITATS) {
  assert.ok(BIOMINI_BY_ID[hab.attracts], `Habitat ${hab.id} attracts unknown Biomino ${hab.attracts}`);
  if (hab.reqs.tiles) {
    for (const t of Object.keys(hab.reqs.tiles)) {
      assert.ok(TILES[t], `Habitat ${hab.id} uses unknown tile ${t}`);
    }
  }
  if (hab.reqs.objs) {
    for (const o of Object.keys(hab.reqs.objs)) {
      assert.ok(ITEMS[o], `Habitat ${hab.id} uses unknown object ${o}`);
    }
  }
}

// 4. Full End-to-End Gameplay & Story Progression Simulation
const state = createInitialState();
const toasts = [];
const dialogs = [];
const sim = new GameSimulation(state, {
  onToast: (m) => toasts.push(m),
  onDialog: (d) => dialogs.push(d)
});

// Chapter 1: Meet Fogliolo -> learn sprout!
const fogliolo = sim.region.residents.find((r) => r.id === 'fogliolo');
assert.ok(fogliolo, 'Fogliolo should start in Landa');
sim.interactWithResident(fogliolo);
assert.ok(sim.state.unlockedPowers.includes('sprout'), 'Fogliolo should teach sprout');
assert.ok(sim.state.befriended.includes('fogliolo'));

// Gather materials -> completes q1_gather
sim.addItem('wood', 6, true);
sim.addItem('stone', 6, true);
sim.addItem('clay', 4, true);
assert.ok(sim.state.completedQuests.includes('q1_gather'), 'q1_gather should complete');

// Craft & place campfire + log_bench -> triggers hab_focolare -> attracts Bracino -> learns flame!
assert.ok(sim.craftRecipe('r_campfire'));
assert.ok(sim.craftRecipe('r_log_bench'));
sim.setBuildItem('campfire');
sim.region.tiles[14][10] = 'withered';
delete sim.region.objects['10,14'];
sim.placeSelectedItem(10, 14);
sim.setBuildItem('log_bench');
sim.region.tiles[14][11] = 'withered';
delete sim.region.objects['11,14'];
sim.placeSelectedItem(11, 14);

assert.ok(sim.state.discoveredHabitats.includes('hab_focolare'), 'Focolare habitat should be detected');
assert.ok(sim.state.befriended.includes('bracino'), 'Bracino should join');
assert.ok(sim.state.unlockedPowers.includes('flame'), 'Bracino should teach flame');
assert.ok(sim.state.completedQuests.includes('q1_first_friend'), 'q1_first_friend should complete');

// Use sprout near pond to trigger hab_stagno_vivo -> Gocciolino -> splash!
sim.setActivePower('sprout');
sim.region.tiles[12][15] = 'withered';
delete sim.region.objects['15,12'];
sim.interactAtTile(15, 12);
assert.ok(sim.state.discoveredHabitats.includes('hab_stagno_vivo') || sim.region.tiles[12][15] === 'grass');

// Repair Landa Sanctuary -> completes q1_sanctuary & q1_harmony -> unlocks Costa & Chapter 2!
sim.addItem('wood', 6);
sim.addItem('stone', 4);
sim.addItem('clay', 3);
const sp = REGIONS[0].sanctuaryPos;
sim.repairSanctuary(sim.region.objects[`${sp.x},${sp.y}`]);
assert.ok(sim.region.sanctuaryRepaired);
assert.ok(sim.state.unlockedRegions.includes('costa'), 'Costa should unlock after Chapter 1');
assert.equal(sim.state.chapter, 2, 'Should advance to Chapter 2');

// Test fast travel to Costa + Save/Load roundtrip
assert.ok(sim.travelToRegion('costa'));
assert.equal(sim.state.currentRegion, 'costa');
assert.ok(saveGame(sim.state));
const reloaded = loadGame();
assert.equal(reloaded.currentRegion, 'costa');
assert.equal(reloaded.chapter, 2);

// Fast-forward verify remaining chapters through Finale (Serra delle Campane -> Lanterna Madre!)
for (const regId of ['costa', 'creste', 'foresta', 'isole']) {
  if (!sim.state.unlockedRegions.includes(regId)) sim.state.unlockedRegions.push(regId);
  sim.travelToRegion(regId);
  const meta = REGIONS.find((r) => r.id === regId);
  for (const [k, v] of Object.entries(meta.sanctuaryCost)) sim.addItem(k, v);
  sim.repairSanctuary(sim.region.objects[`${meta.sanctuaryPos.x},${meta.sanctuaryPos.y}`]);
  sim.addHarmony(120);
}
// Build Professor's Greenhouse Finale Habitat
sim.addItem('prof_greenhouse', 1);
sim.addItem('botanic_shelf', 1);
sim.addItem('fountain', 1);
sim.addItem('flower_bed', 1);
for (let i = 0; i < 4; i++) {
  sim.region.tiles[10][8 + i] = 'grass';
  delete sim.region.objects[`${8 + i},10`];
}
['prof_greenhouse', 'botanic_shelf', 'fountain', 'flower_bed'].forEach((id, i) => {
  sim.setBuildItem(id);
  sim.placeSelectedItem(8 + i, 10);
});
assert.ok(sim.state.discoveredHabitats.includes('hab_serra_professore'), 'Finale habitat must register');
assert.ok(sim.state.befriended.includes('astralio'), 'Astralio must arrive for the finale');

// 4b. The returning Custodi: 7 subplots of 3 steps, all reachable to the Biblioteca delle Vele
assert.equal(VISITORS.length, 7, 'Should have 7 returning Custodi');
for (const v of VISITORS) {
  assert.ok(REGIONS.some((r) => r.id === v.region), `Custode ${v.id} in unknown region`);
  assert.ok(v.book?.title && v.book?.author && v.page, `Custode ${v.id} without book or page`);
  assert.equal(v.steps.length, 3, `Custode ${v.id} should have 3 steps`);
  for (const st of v.steps) {
    assert.ok(st.intro?.length && st.thanks?.length && st.goal, `Custode ${v.id}: incomplete step`);
    assert.ok(st.need || st.cond, `Custode ${v.id}: a step needs items or a condition`);
    for (const k of Object.keys({ ...(st.need || {}), ...(st.reward || {}) })) assert.ok(ITEMS[k], `Custode ${v.id}: unknown item ${k}`);
  }
}
{
  const st = createInitialState();
  const sim = new GameSimulation(st);
  for (const r of REGIONS) st.regions[r.id].sanctuaryRepaired = true;
  sim.checkArrivals();
  assert.equal(Object.keys(st.visitors).length, 7, 'Every repaired Sanctuary calls its Custode back');
  // everything the stories ask for
  for (const k of Object.keys(ITEMS)) st.inventory[k] = 50;
  st.befriended = BIOMINI.slice(0, 5).map((b) => b.id);
  st.unlockedPowers = ['hand', 'sprout'];
  st.discoveredHabitats = HABITATS.slice(0, 5).map((h) => h.id);
  st.readLogs = LORE_LOGS.map((l) => l.id);
  st.visitedRegions = REGIONS.map((r) => r.id);
  for (const rid of ['costa', 'creste']) st.regions[rid].residents.push({ id: 'x1', x: 1, y: 1 }, { id: 'x2', x: 1, y: 1 });
  st.regions.foresta.habitatsFound = ['a', 'b'];
  for (let round = 0; round < 12 && st.library.length < 7; round++) {
    for (const v of VISITORS) sim.talkToVisitor(v.id);
  }
  assert.equal(st.library.length, 7, 'All 7 Pages reach the Biblioteca delle Vele');
  assert.ok(VISITORS.every((v) => st.visitors[v.id].done));
  // Nives waits for Marco's letter: her last step depends on his story
  const st2 = createInitialState();
  const sim2 = new GameSimulation(st2);
  st2.regions.costa.sanctuaryRepaired = true;
  sim2.checkArrivals();
  st2.visitors.nives = { step: 2, seen: 3, done: false };
  assert.equal(sim2.visitorStatus('nives').ready, false, 'Nives must wait for Marco');
}

// 4c. A tap on the tile right behind a solid object, in the same row, must not leave Mimo
// pressing against it forever: the walk ends and the tile is used from within reach.
{
  const st = createInitialState();
  const sim = new GameSimulation(st);
  for (let x = 8; x <= 16; x++) { sim.region.tiles[20][x] = 'withered'; delete sim.region.objects[`${x},20`]; }
  for (let x = 8; x <= 16; x++) for (const y of [19, 21]) { sim.region.tiles[y][x] = 'withered'; delete sim.region.objects[`${x},${y}`]; }
  sim.region.objects['12,20'] = { type: 'boulder', x: 12, y: 20, solid: true };
  st.player.x = 9.5; st.player.y = 20.5;
  st.inventory.log_bench = 1;
  sim.setBuildItem('log_bench');
  sim.setTapTarget(13.5, 20.5);
  for (let i = 0; i < 120 && sim.walkTarget; i++) sim.update(1 / 60);
  assert.equal(sim.walkTarget, null, 'walk against an obstacle must end');
  assert.equal(sim.region.objects['13,20']?.type, 'log_bench', 'the tile behind the obstacle is used from within reach');

  // the same for a Biomino standing just behind an obstacle: Mimo talks to it from there
  sim.setBuildItem(null);
  st.player.x = 9.5; st.player.y = 20.5;
  sim.region.objects['10,20'] = { type: 'boulder', x: 10, y: 20, solid: true };
  const fog = sim.region.residents.find((r) => r.id === 'fogliolo');
  fog.x = 11.0; fog.y = 20.5;
  let talked = false;
  const orig = sim.interactWithResident.bind(sim);
  sim.interactWithResident = (r) => { talked = r.id === 'fogliolo'; orig(r); };
  sim.setTapTarget(11.0, 20.5);
  for (let i = 0; i < 120 && sim.walkTarget; i++) { fog.x = 11.0; fog.y = 20.5; sim.update(1 / 60); }
  assert.equal(sim.walkTarget, null, 'walk to a Biomino behind an obstacle must end');
  assert.ok(talked, 'Mimo talks to a Biomino within reach behind an obstacle');
}

// 4d. Mimo must never be walled in: no solid object or pond on a tile his body overlaps,
// and if he is stuck anyway (an old save) he can still step out.
{
  const st = createInitialState();
  const sim = new GameSimulation(st);
  for (let x = 8; x <= 14; x++) for (let y = 18; y <= 22; y++) { sim.region.tiles[y][x] = 'withered'; delete sim.region.objects[`${x},${y}`]; }
  st.player.x = 10.85; st.player.y = 20.5;          // the body reaches into tile 11
  st.inventory.campfire = 1;
  sim.setBuildItem('campfire');
  sim.placeSelectedItem(11, 20);
  assert.equal(sim.region.objects['11,20'], undefined, 'no solid object on a tile Mimo overlaps');
  sim.setBuildItem(null);
  st.unlockedPowers.push('splash');
  sim.setActivePower('splash');
  sim.interactAtTile(11, 20);
  assert.equal(sim.region.tiles[20][11], 'withered', 'no pond dug under Mimo\'s feet');
  // already stuck (an object placed before this fix): he can walk out
  sim.region.objects['11,20'] = { type: 'boulder', x: 11, y: 20, solid: true };
  const x0 = st.player.x;
  for (let i = 0; i < 20; i++) sim.movePlayerBy(-1, 0, 1 / 60);
  assert.ok(st.player.x < x0 - 0.2, 'a stuck Mimo can step out');
}

// 4d-bis. Stopping where you mean: a light tilt is slow, a short press is a short step, letting go stops at once
{
  const st = createInitialState();
  const sim = new GameSimulation(st);
  for (let x = 5; x <= 25; x++) for (let y = 12; y <= 28; y++) { sim.region.tiles[y][x] = 'withered'; delete sim.region.objects[`${x},${y}`]; }
  sim.region.residents = [];
  const run = (tilt, frames) => {
    st.player.x = 10.5; st.player.y = 20.5;
    sim.update(1 / 60);                              // a frame without input: the pace starts again
    for (let i = 0; i < frames; i++) { sim.movePlayerBy(tilt, 0, 1 / 60); sim.update(1 / 60); }
    return st.player.x - 10.5;
  };
  const full = run(1, 60), light = run(0.35, 60), tap = run(1, 6);
  assert.ok(full > WALK_SPEED * 0.85 && full <= WALK_SPEED, `full tilt runs at walking speed (${full})`);
  assert.ok(light < full * 0.45 && light > 0.5, `a light tilt is slow (${light})`);
  assert.ok(tap < 0.3, `a tenth of a second moves less than a third of a tile (${tap})`);
  const x = st.player.x;
  for (let i = 0; i < 30; i++) sim.update(1 / 60);
  assert.equal(st.player.x, x, 'letting go stops at once');
  // a tap on the free tile next to her is one step, to its centre
  st.player.x = 10.5;
  sim.setTapTarget(11.4, 20.6);
  for (let i = 0; i < 120 && sim.walkTarget; i++) sim.update(1 / 60);
  assert.ok(Math.hypot(st.player.x - 11.5, st.player.y - 20.5) < 0.11, 'a tap next to her is one small step');
  console.log('pace: full', full.toFixed(2), 'light', light.toFixed(2), 'short press', tap.toFixed(2));
}

// 4e. Walks go around obstacles, stop next to what cannot be stood on, and say so when the way is closed
{
  const st = createInitialState();
  const said = [];
  const sim = new GameSimulation(st, { onToast: (t) => said.push(t) });
  const reset = () => { for (let x = 5; x <= 25; x++) for (let y = 12; y <= 28; y++) { sim.region.tiles[y][x] = 'withered'; delete sim.region.objects[`${x},${y}`]; } };
  const walk = () => { for (let i = 0; i < 1200 && sim.walkTarget; i++) sim.update(1 / 60); };
  reset();
  sim.region.residents = [];
  // a U-shaped wall open on the far side: a straight walk would get stuck in it
  for (let y = 16; y <= 24; y++) sim.region.objects[`15,${y}`] = { type: 'boulder', x: 15, y, solid: true };
  for (let x = 10; x <= 15; x++) for (const y of [16, 24]) sim.region.objects[`${x},${y}`] = { type: 'boulder', x, y, solid: true };
  st.player.x = 13.5; st.player.y = 20.5;
  sim.setTapTarget(18.5, 20.5);
  walk();
  assert.ok(Math.hypot(st.player.x - 18.5, st.player.y - 20.5) < 0.2, 'Gemma walks around a wall');
  // a node behind the wall is gathered by one tap
  sim.region.objects['12,20'] = { type: 'node_wood', x: 12, y: 20, solid: false };
  const wood = st.inventory.wood;
  sim.setTapTarget(12.5, 20.5);
  walk();
  assert.equal(st.inventory.wood, wood + 2, 'one tap gathers what is behind a wall');
  // a closed ring: she stops outside and says why
  reset();
  for (let x = 17; x <= 23; x++) for (let y = 17; y <= 23; y++) if (Math.max(Math.abs(x - 20), Math.abs(y - 20)) === 3) sim.region.tiles[y][x] = 'water';
  st.player.x = 8.5; st.player.y = 20.5;
  sim.region.objects['20,20'] = { type: 'node_wood', x: 20, y: 20, solid: false };
  sim.setTapTarget(20.5, 20.5);
  walk();
  assert.equal(sim.walkTarget, null);
  assert.ok(sim.region.objects['20,20'], 'nothing is taken through a moat');
  assert.ok(said.some((t) => t.includes('non si passa')), 'a closed way is explained');
  // nobody is walked through
  reset();
  sim.region.residents = [{ id: 'fogliolo', x: 12.5, y: 20.5, targetX: 12.5, targetY: 20.5, hearts: 1, giftTimer: 99 }];
  st.player.x = 8.5; st.player.y = 20.5;
  let closest = 9;
  sim.setTapTarget(16.5, 20.5);
  for (let i = 0; i < 400 && sim.walkTarget; i++) { sim.update(1 / 60); const f = sim.region.residents[0]; closest = Math.min(closest, Math.hypot(f.x - st.player.x, f.y - st.player.y)); }
  assert.ok(closest > 0.5, `Gemma keeps off a Biomino (${closest.toFixed(2)})`);
}

// 4f. The guide always has something to say, from the first step to the last quest
{
  const st = createInitialState();
  const sim = new GameSimulation(st);
  assert.match(guideFor(sim).hint, /camminare/);
  assert.equal(dockFor(sim).craft, false);
  st.tutWalk = true;
  assert.ok(guideFor(sim).x !== undefined, 'the first gathering has a place');
  for (const q of QUESTS) {
    st.chapter = 6;
    st.completedQuests = QUESTS.slice(0, QUESTS.indexOf(q)).map((x) => x.id);
    if (q.check(st)) continue;
    assert.ok(guideFor(sim)?.hint, `No guide for ${q.id}`);
  }
  assert.ok(Object.values(dockFor(sim)).every(Boolean), 'an advanced save sees every button');
}

// 5. Verify 3D procedural sculpture builders (Mimo, Prof, all 56 Biomini, all object types)
assert.ok(createMimoMesh().children.length > 0);
assert.ok(createProfessorMesh().children.length > 0);
for (const bio of BIOMINI) {
  assert.ok(createBiominoMesh(bio).children.length > 0, `3D Biomino mesh failed: ${bio.id}`);
}
const sampleObjs = [
  { type: 'sanctuary', repaired: false }, { type: 'sanctuary', repaired: true },
  { type: 'lore_capsule', read: false }, { type: 'terrarium' },
  { type: 'crop', cropId: 'strawberry', stage: 2 },
  { type: 'dead_tree' }, { type: 'boulder' }, { type: 'bramble' },
  { type: 'campfire', lit: true }, { type: 'windmill' }, { type: 'fountain' },
  { type: 'wood_house' }, { type: 'prof_greenhouse' }, { type: 'crystal_pillar' },
  { type: 'mushroom_lamp' }, { type: 'generator', powered: true }, { type: 'street_lamp', powered: true },
  { type: 'node_wood' }, { type: 'node_crystal' }, { type: 'node_berry' }
];
for (const o of sampleObjs) {
  assert.ok(createObjectMesh(o).children.length > 0, `3D Object mesh failed: ${o.type}`);
}

console.log('ALL MORFALIA 3D VERIFICATION CHECKS PASSED!');
console.log({
  regions: REGIONS.length,
  biomini: BIOMINI.length,
  habitats: HABITATS.length,
  recipes: RECIPES.length,
  quests: QUESTS.length,
  loreLogs: LORE_LOGS.length,
  swCachedAssets: swMatches.length
});

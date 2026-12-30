import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WEAPON_KEYS, ARCHETYPE_IDS } from '../js/config.js';
import { SECRETS } from '../js/secrets.js';
import { MISSIONS } from '../js/missions.js';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(APP, rel), 'utf8');
const size = (rel) => statSync(join(APP, rel)).size;

function readGlb(rel) {
  const buf = readFileSync(join(APP, rel));
  assert.equal(buf.toString('utf8', 0, 4), 'glTF', `${rel} magic`);
  assert.equal(buf.readUInt32LE(4), 2, `${rel} version`);
  const jsonLen = buf.readUInt32LE(12);
  assert.equal(buf.toString('utf8', 16, 20), 'JSON');
  const json = JSON.parse(buf.toString('utf8', 20, 20 + jsonLen));
  return { buf, json };
}

function nodeNames(json) {
  return new Set(json.nodes.map((n) => n.name));
}

function rootNames(json) {
  const scene = json.scenes[json.scene ?? 0];
  return scene.nodes.map((i) => json.nodes[i]);
}

function pngSize(rel) {
  const buf = readFileSync(join(APP, rel));
  assert.equal(buf.toString('hex', 0, 8), '89504e470d0a1a0a', `${rel} PNG signature`);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function webpOk(rel) {
  const buf = readFileSync(join(APP, rel));
  return buf.toString('utf8', 0, 4) === 'RIFF' && buf.toString('utf8', 8, 12) === 'WEBP';
}

/* ---------------------------------------------------------------- Blender GLBs */

test('hero.glb contains the rigged hero with animation pivots', () => {
  const { buf, json } = readGlb('models/hero.glb');
  assert.ok(buf.length > 20_000, 'hero.glb has geometry');
  const roots = rootNames(json).map((n) => n.name);
  assert.deepEqual(roots, ['Hero']);
  const names = nodeNames(json);
  for (const suffix of ['legL', 'legR', 'armL', 'armR', 'torso', 'head', 'weaponAnchor']) {
    assert.ok(names.has('Hero_' + suffix), `Hero_${suffix} pivot`);
  }
  assert.ok((json.meshes || []).length >= 5, 'hero has meshes');
  assert.ok((json.materials || []).length >= 5, 'hero has materials');
});

test('enemies.glb contains all six archetypes with pivots', () => {
  const { json } = readGlb('models/enemies.glb');
  const roots = rootNames(json);
  const names = nodeNames(json);
  const byName = Object.fromEntries(roots.map((n) => [n.name, n]));
  const expected = { runner: 'Enemy_Runner', bruiser: 'Enemy_Bruiser', sniper: 'Enemy_Sniper', bomber: 'Enemy_Bomber', warden: 'Enemy_Warden', captain: 'Enemy_Captain' };
  for (const arch of ARCHETYPE_IDS) {
    const rootName = expected[arch];
    assert.ok(byName[rootName], `root ${rootName}`);
    for (const suffix of ['legL', 'legR', 'armL', 'armR', 'torso', 'head', 'weaponAnchor']) {
      assert.ok(names.has(`${rootName}_${suffix}`), `${rootName}_${suffix} pivot`);
    }
  }
  // Captain is visibly bigger through its root scale.
  assert.ok(byName.Enemy_Captain.scale && byName.Enemy_Captain.scale[0] > 1.2, 'captain scale');
  assert.ok(byName.Enemy_Bruiser.scale[0] > 1, 'bruiser scale');
  assert.ok(size('models/enemies.glb') > 100_000);
});

test('weapons.glb contains all 20 weapons with muzzle anchors', () => {
  const { json } = readGlb('models/weapons.glb');
  const roots = new Set(rootNames(json).map((n) => n.name));
  const names = nodeNames(json);
  for (const key of WEAPON_KEYS) {
    assert.ok(roots.has(`Weapon_${key}`), `Weapon_${key} root`);
    assert.ok(names.has(`W_${key}_Muzzle`), `W_${key}_Muzzle anchor`);
  }
  assert.equal(roots.size, 20);
});

test('props.glb contains every arena prop, pickup and tree variant', () => {
  const { json } = readGlb('models/props.glb');
  const roots = new Set(rootNames(json).map((n) => n.name));
  const required = [
    'Prop_Crate', 'Prop_Barrel', 'Prop_ArenaPillar', 'Prop_SupplyCrate',
    'Prop_AmmoBox', 'Prop_Medkit', 'Prop_ShieldCell', 'Prop_Adrenaline',
    'Prop_Overclock', 'Prop_Grenade', 'Prop_Monolith42', 'Prop_GoldenDuck',
    'Rock_A', 'Rock_B', 'Tree_Pine_A', 'Tree_Pine_B', 'Tree_Pine_C'
  ];
  for (const name of required) assert.ok(roots.has(name), `prop ${name}`);
});

/* ---------------------------------------------------------------- art & icons */

test('Blender renders exist for hero, OG, enemies and all weapons', () => {
  for (const file of ['art/hero.webp', 'art/og.webp', 'art/duck.webp', 'art/icon-hero.webp']) {
    assert.ok(existsSync(join(APP, file)), `${file} exists`);
    assert.ok(size(file) > 1000, `${file} non-empty`);
    if (file.endsWith('.webp')) assert.equal(webpOk(file), true, `${file} webp header`);
  }
  for (const arch of ARCHETYPE_IDS) {
    const file = `art/enemies/${arch}.webp`;
    assert.ok(existsSync(join(APP, file)), `${file} exists`);
    assert.equal(webpOk(file), true, `${file} webp header`);
  }
  for (const key of WEAPON_KEYS) {
    const file = `art/weapons/${key}.webp`;
    assert.ok(existsSync(join(APP, file)), `${file} exists`);
    assert.equal(webpOk(file), true, `${file} webp header`);
  }
  assert.deepEqual(pngSize('art/icon-hero.png'), { width: 512, height: 512 });
});

test('PWA icons are rendered from the Blender hero at the right sizes', () => {
  assert.deepEqual(pngSize('icons/icon-192.png'), { width: 192, height: 192 });
  assert.deepEqual(pngSize('icons/icon-512.png'), { width: 512, height: 512 });
  assert.deepEqual(pngSize('icons/apple-touch-icon.png'), { width: 180, height: 180 });
  const script = read('icons/make_icons.py');
  assert.match(script, /art.*icon-hero\.png/);
  assert.match(script, /icon-512\.png/);
});

test('Blender pipeline scripts are shipped with the game', () => {
  for (const file of ['blender/common.py', 'blender/make_models.py', 'blender/render_art.py']) {
    const src = read(file);
    assert.ok(src.length > 500, `${file} is a real script`);
  }
  const models = read('blender/make_models.py');
  assert.match(models, /hero\.glb/);
  assert.match(models, /enemies\.glb/);
  assert.match(models, /weapons\.glb/);
  assert.match(models, /props\.glb/);
  const art = read('blender/render_art.py');
  assert.match(art, /hero\.webp/);
  assert.match(art, /og\.webp/);
  assert.match(art, /duck\.webp/);
});

/* ---------------------------------------------------------------- offline / PWA */

test('service worker precaches every local asset and vendor dependency', () => {
  const sw = read('sw.js');
  for (const marker of ['// versioning:start', '// versioning:end', '// versioning:cleanup']) {
    assert.ok(sw.includes(marker), `sw keeps ${marker}`);
  }
  const assets = [...sw.matchAll(/"\.\/(.*?)"/g)].map((m) => m[1]);
  for (const asset of assets) assert.ok(existsSync(join(APP, asset)), `precached asset exists: ${asset}`);
  const set = new Set(assets);

  const jsFiles = readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'));
  for (const file of jsFiles) assert.ok(set.has(`js/${file}`), `js/${file} precached`);

  for (const key of WEAPON_KEYS) assert.ok(set.has(`art/weapons/${key}.webp`), `weapon art ${key} precached`);
  for (const arch of ARCHETYPE_IDS) assert.ok(set.has(`art/enemies/${arch}.webp`), `enemy art ${arch} precached`);
  for (const model of ['hero.glb', 'enemies.glb', 'weapons.glb', 'props.glb']) {
    assert.ok(set.has(`models/${model}`), `${model} precached`);
  }
  assert.ok(set.has('art/hero.webp'));
  assert.ok(set.has('art/og.webp'));
  assert.ok(set.has('art/duck.webp'));
  assert.ok(set.has('icons/icon-192.png'));
  assert.ok(set.has('icons/icon-512.png'));
  assert.ok(set.has('icons/apple-touch-icon.png'));

  assert.ok(sw.includes('"../_vendor/three.module.js"'));
  assert.ok(sw.includes('"../_vendor/three-addons/GLTFLoader.js"'));
  assert.ok(sw.includes('"../_vendor/three-addons/BufferGeometryUtils.js"'));
  assert.ok(existsSync(join(APP, '../_vendor/three.module.js')));
  assert.ok(existsSync(join(APP, '../_vendor/three-addons/GLTFLoader.js')));
  assert.ok(existsSync(join(APP, '../_vendor/three-addons/BufferGeometryUtils.js')));

  const loader = readFileSync(join(APP, '../_vendor/three-addons/GLTFLoader.js'), 'utf8');
  assert.ok(loader.includes('./BufferGeometryUtils.js'), 'GLTFLoader depends on BufferGeometryUtils');
});

test('manifest describes the arena shooter PWA', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.ok(manifest.name.includes('Arena Royale 2'));
  assert.equal(manifest.short_name, 'Arena Royale 2');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'landscape-primary');
  assert.equal(manifest.start_url, './');
  assert.ok(manifest.description.length > 40);
  const iconSizes = manifest.icons.map((i) => i.sizes);
  assert.ok(iconSizes.includes('192x192'));
  assert.ok(iconSizes.includes('512x512'));
  for (const icon of manifest.icons) assert.ok(existsSync(join(APP, icon.src)), `icon ${icon.src}`);
  assert.deepEqual(manifest.categories, ['games', 'action']);
});

test('no remote CDN, fonts or scripts are referenced', () => {
  const html = read('index.html');
  const refs = [...html.matchAll(/\b(?:src|href)="([^"]+)"/g)].map((m) => m[1]);
  for (const ref of refs) {
    assert.ok(!/^(?:https?:)?\/\//i.test(ref), `remote resource in index.html: ${ref}`);
  }
  assert.ok(html.includes('<script type="importmap">'));
  assert.ok(html.includes('"three":"../_vendor/three.module.js"'));
  assert.ok(!/fonts\.googleapis|unpkg|jsdelivr|cdnjs|cdn\./i.test(html + read('style.css')));
  for (const file of readdirSync(join(APP, 'js')).filter((f) => f.endsWith('.js'))) {
    const src = read('js/' + file);
    assert.ok(!/https?:\/\//.test(src), `js/${file} has no remote URL`);
    assert.ok(!/@import\s+url|fonts\.googleapis/i.test(src));
  }
  assert.ok(!/url\(\s*['"]?https?:/i.test(read('style.css')));
});

/* ---------------------------------------------------------------- wiring / structure */

test('index.html exposes the menu, HUD and overlay hooks', () => {
  const html = read('index.html');
  const ids = [
    'gameCanvas', 'hud', 'hpFill', 'shieldFill', 'bossBox', 'bossHpFill', 'buffs',
    'missionTracker', 'missionFill', 'dailyMini', 'dashBtn', 'grenadeBtn', 'medkitBtn',
    'switchBtn', 'slot0', 'slot1', 'weaponImg', 'startOverlay', 'tabPlay', 'tabMissions',
    'tabSecrets', 'panelPlay', 'panelMissions', 'panelSecrets', 'diffRow', 'skinRow',
    'dailyCard', 'missionsList', 'secretsGrid', 'startBtn', 'pausedOverlay', 'endOverlay',
    'endXp', 'endMission', 'restartBtn', 'endMenuBtn', 'confettiCanvas', 'toast'
  ];
  for (const id of ids) assert.ok(html.includes(`id="${id}"`), `#${id}`);
  assert.ok(html.includes('art/hero.webp'));
  assert.ok(html.includes('art/og.webp'));
  assert.ok(html.includes('art/duck.webp'));
  assert.ok(html.includes('type="module" src="js/main.js"'));
});

test('runtime modules are wired to models, events, missions and secrets', () => {
  const models = read('js/models.js');
  assert.ok(models.includes("from '../../_vendor/three-addons/GLTFLoader.js'"));
  assert.ok(models.includes("from '../../_vendor/three-addons/BufferGeometryUtils.js'"));
  assert.ok(models.includes('export async function loadModels'));
  assert.ok(models.includes('applySkinMaterial'));
  assert.ok(models.includes('animateCharacter'));

  const main = read('js/main.js');
  for (const token of ['loadModels', 'discoverSecret', 'applyEventToProfile', 'recordMissionCompletion', 'DIFFICULTY_IDS', 'spawnSecrets', 'window.__ar2', 'toggleChaos', 'refreshPauseInfo']) {
    assert.ok(main.includes(token), `main.js uses ${token}`);
  }
  const entities = read('js/entities.js');
  for (const token of ['createCharacter', 'attachWeapon', 'animateCharacter', 'updateLootPickup', 'hasLineOfSight', 'throwGrenade', 'cycleWeapon']) {
    assert.ok(entities.includes(token), `entities.js uses ${token}`);
  }
  const world = read('js/world.js');
  for (const token of ['createProp', 'treeGeometry', 'spawnSecrets', 'hasLineOfSight', 'Prop_GoldenDuck', 'Prop_Monolith42', 'Prop_Barrel']) {
    assert.ok(world.includes(token), `world.js uses ${token}`);
  }
  const combat = read('js/combat.js');
  for (const token of ["emit('bossKill'", "emit('secret'", "emit('kill'", "emit('win'", 'blastRadius', 'pierce', 'burn', 'slow']) {
    assert.ok(combat.includes(token), `combat.js uses ${token}`);
  }
  const input = read('js/input.js');
  for (const token of ['KONAMI', "'chaos'", "callbacks.onChaos", 'dashBtn', 'grenadeBtn', 'medkitBtn', 'selectSlot']) {
    assert.ok(input.includes(token), `input.js uses ${token}`);
  }
  const ui = read('js/ui.js');
  for (const token of ['bossBox', 'missionTracker', 'buffs', 'tabMissions', 'renderSecrets', 'dailyCard', 'updateMissionTracker', 'xpProgress']) {
    assert.ok(ui.includes(token), `ui.js uses ${token}`);
  }
  const dispose = read('js/dispose.js');
  assert.ok(dispose.includes('userData.shared'), 'dispose skips shared template resources');
  const storm = read('js/storm.js');
  assert.ok(storm.includes("emit('stormSurvived'"));
  assert.ok(storm.includes('diff.storm'));
});

test('mission and secret definitions stay in sync with UI badges', () => {
  assert.equal(MISSIONS.length, 10);
  assert.equal(SECRETS.length, 6);
  const html = read('index.html');
  assert.ok(html.includes('0/10'));
  assert.ok(html.includes('0/6'));
});

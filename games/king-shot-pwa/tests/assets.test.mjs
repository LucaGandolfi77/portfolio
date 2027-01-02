import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(dirname(fileURLToPath(import.meta.url)));
const read = (file) => readFileSync(join(here, file), 'utf8');

function pngSize(file) {
  const bytes = readFileSync(join(here, file));
  assert.equal(bytes.toString('hex', 0, 8), '89504e470d0a1a0a', `${file} is a PNG`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

test('the manifest describes an installable English game', () => {
  const manifest = JSON.parse(read('manifest.json'));
  assert.equal(manifest.lang, 'en');
  assert.equal(manifest.display, 'standalone');
  assert.equal(manifest.orientation, 'any');
  assert.equal(manifest.start_url, './');
  assert.ok(manifest.name.includes('KING SHOT'));
  assert.ok(manifest.shortcuts.length >= 2);
  assert.ok(manifest.icons.some((icon) => icon.purpose === 'maskable'));
  assert.ok(manifest.icons.some((icon) => icon.sizes === '192x192' && icon.type === 'image/png'));
  assert.ok(manifest.icons.some((icon) => icon.sizes === '512x512' && icon.type === 'image/png'));
  assert.ok(manifest.screenshots.length >= 2);
  for (const screenshot of manifest.screenshots) {
    const [width, height] = screenshot.sizes.split('x').map(Number);
    assert.deepEqual(pngSize(screenshot.src), { width, height }, screenshot.src);
  }
});

test('the committed PNG assets have the sizes they claim', () => {
  const expected = [
    ['icons/icon-192.png', 192],
    ['icons/icon-512.png', 512],
    ['icons/icon-maskable-512.png', 512],
    ['icons/apple-touch-icon.png', 180]
  ];
  for (const [file, size] of expected) {
    const dimensions = pngSize(file);
    assert.deepEqual(dimensions, { width: size, height: size }, file);
  }
  assert.deepEqual(pngSize('og-cover.png'), { width: 1200, height: 630 });
});

test('every service-worker precache asset exists and the module graph is complete', () => {
  const sw = read('service-worker.js');
  const block = sw.match(/const ASSETS = \[([\s\S]*?)\];/);
  assert.ok(block, 'ASSETS block exists');
  const assets = [...block[1].matchAll(/'([^']+)'/g)].map((match) => match[1]);
  assert.ok(assets.includes('./src/main.js'));
  for (const file of readdirSync(join(here, 'src')).filter((name) => name.endsWith('.js'))) {
    assert.ok(assets.includes(`./src/${file}`), `src/${file} is precached`);
  }
  for (const asset of assets) {
    if (asset === './') continue;
    const target = resolve(here, asset);
    assert.ok(existsSync(target), `${asset} exists`);
  }
  for (const folder of ['models', 'textures', 'vendor']) {
    for (const file of readdirSync(join(here, folder)).filter((name) => /\.(glb|webp|js)$/.test(name))) {
      assert.ok(assets.includes(`./${folder}/${file}`), `${folder}/${file} is precached`);
    }
  }
  assert.ok(sw.includes("king-shot-pwa-v6"));
  assert.ok(!sw.includes('game.js'), 'the old single-file game is not precached');
});

test('the HTML shell is module-based, accessible and social-ready', () => {
  const html = read('index.html');
  assert.ok(html.includes('viewport-fit=cover'));
  assert.ok(!html.includes('user-scalable=no'));
  assert.ok(html.includes('rel="manifest" href="manifest.json"'));
  assert.ok(html.includes('type="module" src="src/main.js"'));
  assert.ok(html.includes('property="og:image"'));
  assert.ok(html.includes('name="twitter:card"'));
  assert.ok(html.includes('"@type": "VideoGame"'));
  assert.ok(html.includes('apple-touch-icon.png'));
  assert.ok(!html.includes('src="game.js"'));
});

test('the package is ESM and the screen ids the UI drives exist', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.type, 'module');
  const html = read('index.html');
  for (const id of [
    'screen-menu',
    'screen-oath',
    'screen-daily',
    'screen-how',
    'screen-settings',
    'screen-achievements',
    'screen-pause',
    'screen-draft',
    'screen-over',
    'hearts',
    'boss-chip',
    'volley-btn',
    'reset-dialog'
  ]) {
    assert.ok(html.includes(`id="${id}"`), `${id} exists`);
  }
});

test('the README screenshots are present', () => {
  for (const file of ['shots/title.png', 'shots/play.png', 'shots/draft.png', 'shots/over.png', 'shots/desktop.png']) {
    assert.ok(existsSync(join(here, file)), file);
  }
});

/** JSON chunk of a binary glTF. */
function glb(file) {
  const bytes = readFileSync(join(here, 'models', file));
  assert.equal(bytes.toString('latin1', 0, 4), 'glTF', `${file} is a GLB`);
  assert.equal(bytes.readUInt32LE(8), bytes.length, `${file} is complete`);
  return JSON.parse(bytes.toString('utf8', 20, 20 + bytes.readUInt32LE(12)));
}

test('every model the scene asks for is in the GLBs, with its slots and clips', () => {
  const clips = {
    king: ['idle', 'shoot', 'hurt', 'fall'], guard: ['idle', 'block'], slime: ['move'], bat: ['move'],
    imp: ['move'], brute: ['move'], warlord: ['move', 'throw', 'roar'], bow: []
  };
  for (const [name, wanted] of Object.entries(clips)) {
    const doc = glb(`${name}.glb`);
    const have = (doc.animations || []).map((clip) => clip.name);
    for (const clip of wanted) assert.ok(have.includes(clip), `${name} has the "${clip}" clip (${have})`);
    for (const mesh of doc.meshes) assert.ok('COLOR_0' in mesh.primitives[0].attributes, `${name}/${mesh.name} has slots`);
  }
  const names = (file) => glb(file).nodes.map((node) => node.name);
  const castle = names('castle.glb');
  for (const part of ['wall_stone', 'wall_trim', 'gate_stone', 'gate_trim', 'turret_stone', 'turret_trim', 'castle_stone', 'castle_trim', 'banner']) {
    assert.ok(castle.includes(part), `castle has ${part}`);
  }
  const stage = read('src/stage.js');
  const plants = stage.match(/const PLANTS = \{([\s\S]*?)\n\};/)[1];
  for (const theme of ['royal', 'neon', 'forest', 'ocean']) {
    const have = names(`scene_${theme}.glb`);
    const block = plants.match(new RegExp(`${theme}: \\[([\\s\\S]*?)\\]\\]`))[1];
    const asked = [...block.matchAll(/\['(\w+)'/g)].map((match) => match[1]);
    assert.ok(asked.length > 5, `${theme} plants were found`);
    for (const part of ['hill', 'ridgeFar', 'ridgeNear', 'moon', 'cloud', 'tent', 'stakes', 'totem', ...asked]) {
      assert.ok(have.includes(part), `scene_${theme} has ${part}`);
    }
  }
});

test('the offline download stays modest', () => {
  const size = (folder) => readdirSync(join(here, folder)).reduce((sum, file) => sum + statSync(join(here, folder, file)).size, 0);
  const total = size('models') + size('textures') + size('vendor');
  assert.ok(total < 7.5 * 1024 * 1024, `${(total / 1048576).toFixed(1)} MB of models, textures and engine`);
});

test('the 3D modules load nothing from other sites', () => {
  for (const file of readdirSync(join(here, 'src'))) {
    assert.ok(!/(from|import\()\s*'https?:/.test(read(`src/${file}`)), file);
  }
});

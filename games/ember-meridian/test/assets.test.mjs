import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { ALIENS, SHIPS } from '../src/data.js';

const at = (p) => new URL(`../${p}`, import.meta.url);
const src = readFileSync(at('src/renderer.js'), 'utf8');

test('every model path in the renderer exists', () => {
  const paths = [...src.matchAll(/'\.\/(assets\/[^']+\.glb)'/g)].map((m) => m[1]);
  assert.ok(paths.length > 40);
  for (const p of paths) assert.ok(existsSync(at(p)), p);
});

test('every alien and ship has a registered model and a 2D sprite', () => {
  const sprites = src.slice(src.indexOf('SPRITE_2D_KEYS'), src.indexOf('SPINNING_ALIEN_MODELS'));
  for (const u of [...Object.values(ALIENS), ...SHIPS]) {
    assert.match(src, new RegExp(`\\n\\s+${u.model}:\\s+'\\./assets`), `${u.id} model ${u.model}`);
    assert.ok(sprites.includes(`'${u.model}'`) && existsSync(at(`assets/sprites2d/${u.model}.png`)), `${u.id} sprite`);
  }
});

test('page and offline cache list only files that exist', () => {
  for (const f of ['index.html', 'sw.js']) {
    const text = readFileSync(at(f), 'utf8');
    for (const [, p] of text.matchAll(/['"](\.{1,2}\/[\w./-]+\.\w+)['"]/g)) assert.ok(existsSync(at(p)), `${f}: ${p}`);
  }
});

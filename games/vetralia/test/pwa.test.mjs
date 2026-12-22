import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, statSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const read = (f) => readFileSync(root + f, 'utf8');
const sw = read('sw.js');
const ASSETS = JSON.parse(sw.match(/const ASSETS = (\[[\s\S]*?\]);/)[1].replace(/'/g, '"'));

test('la cache offline contiene solo file esistenti, e tutti quelli del gioco', () => {
  for (const a of ASSETS) if (a !== './') assert.ok(existsSync(resolve(root, a)), a);
  for (const d of ['js', 'models', 'icons']) for (const f of readdirSync(root + d)) assert.ok(ASSETS.includes(`./${d}/${f}`), `${d}/${f}`);
  const bytes = ASSETS.filter((a) => a !== './').reduce((n, a) => n + statSync(resolve(root, a)).size, 0);
  assert.ok(bytes < 3 * 1024 * 1024, `${bytes} byte`);
});
test('stessa versione in sw.js, version.json, README e CHANGELOG', () => {
  const v = JSON.parse(read('version.json')).version;
  assert.equal(sw.match(/__VERSIONED_APP_VERSION = "([^"]+)"/)[1], v);
  assert.equal(read('README.md').match(/\*\*Versione:\*\* `([^`]+)`/)[1], v);
  assert.equal(read('CHANGELOG.md').match(/^## \[(\d[^\]]*)\]/m)[1], v);
});
test('manifest installabile', () => {
  const m = JSON.parse(read('manifest.webmanifest'));
  assert.equal(m.scope, './');
  for (const i of m.icons) assert.ok(existsSync(root + i.src));
  assert.ok(m.icons.some((i) => i.purpose === 'maskable'));
});

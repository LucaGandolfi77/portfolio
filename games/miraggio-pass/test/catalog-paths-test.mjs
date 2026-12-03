import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';
import { test } from 'node:test';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const catalogFile = join(ROOT, 'games', 'miraggio-pass', 'js', 'catalog.js');

function loadCatalog() {
  const sandbox = {
    document: {},
    localStorage: { length: 0, getItem: () => null, key: () => null, setItem() {} },
    console,
  };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  vm.runInContext(readFileSync(catalogFile, 'utf8'), sandbox);
  return sandbox.MIRAGGIO_CATALOG;
}

// Keep this in sync with href() in games/miraggio-pass/js/app.js.
function targetPath(game) {
  if (game.root === 'projects') {
    return join(ROOT, 'projects', game.path.replace(/^\.\.\/projects\//, ''));
  }
  return join(ROOT, 'games', game.path);
}

test('every Miraggio Pass catalog entry exists on disk', () => {
  const catalog = loadCatalog();
  assert.ok(Array.isArray(catalog) && catalog.length > 0);
  const missing = catalog
    .filter((game) => !existsSync(targetPath(game)))
    .map((game) => `${game.id}: ${game.path}`);
  assert.equal(missing.length, 0, missing.join('\n'));
});

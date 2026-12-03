import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { buildCatalog } from '../lib/catalog-build.mjs';
import { cleanup, makeFixture, read, runScript } from './fixture.mjs';

test('generates a catalog from authoritative sources', () => {
  const root = makeFixture();
  try {
    const result = runScript(root, 'generate-catalog.js');
    assert.equal(result.status, 0, result.stderr);
    const catalog = read(root, 'data/catalog.json');
    assert.equal(catalog.website.version, '0.1.0');
    assert.equal(catalog.items.length, 1);
    assert.equal(catalog.items[0].id, 'fixture-project');
    assert.equal(catalog.items[0].source, 'projects/fixture-project/version.json');
    assert.equal(catalog.items[0].preRelease, true);
    assert.equal(catalog.items[0].pwa.serviceWorker, 'projects/fixture-project/sw.js');
  } finally {
    cleanup(root);
  }
});

test('--check fails when a version source changes and passes after regeneration', () => {
  const root = makeFixture();
  try {
    assert.equal(runScript(root, 'generate-catalog.js').status, 0);
    assert.equal(runScript(root, 'generate-catalog.js', ['--check']).status, 0);

    const versionFile = path.join(root, 'projects/fixture-project/version.json');
    const item = JSON.parse(fs.readFileSync(versionFile, 'utf8'));
    item.version = '0.2.0';
    fs.writeFileSync(versionFile, `${JSON.stringify(item, null, 2)}\n`);

    const stale = runScript(root, 'generate-catalog.js', ['--check']);
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /not up to date/);

    assert.equal(runScript(root, 'generate-catalog.js').status, 0);
    assert.equal(runScript(root, 'generate-catalog.js', ['--check']).status, 0);
    assert.equal(read(root, 'data/catalog.json').items[0].version, '0.2.0');
  } finally {
    cleanup(root);
  }
});

test('buildCatalog fails when the source is missing', () => {
  const root = makeFixture();
  try {
    fs.rmSync(path.join(root, 'projects/fixture-project/version.json'));
    assert.throws(() => buildCatalog(root), /source missing/);
  } finally {
    cleanup(root);
  }
});

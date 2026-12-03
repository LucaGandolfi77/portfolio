import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { cleanup, makeFixture, read, runScript } from './fixture.mjs';

test('validate fails when film metadata is missing', () => {
  const root = makeFixture({ film: true });
  try {
    assert.equal(runScript(root, 'migrate.js').status, 0);
    assert.equal(runScript(root, 'generate-catalog.js').status, 0);
    fs.rmSync(path.join(root, 'projects/fixture-project/metadata.json'));
    const result = runScript(root, 'validate-versions.js');
    assert.equal(result.status, 1);
    assert.match(result.stderr, /film metadata missing/);
  } finally {
    cleanup(root);
  }
});

test('migrate creates version blocks, film metadata and versioned workers', () => {
  const root = makeFixture({ film: true });
  try {
    const result = runScript(root, 'migrate.js');
    assert.equal(result.status, 0, result.stderr);

    const pkg = read(root, 'projects/fixture-project/package.json');
    assert.equal(pkg.version, '0.1.0');
    assert.equal(pkg.versioning.id, 'fixture-project');
    assert.equal(pkg.versioning.status, 'rough-cut');

    const metadata = read(root, 'projects/fixture-project/metadata.json');
    assert.equal(metadata.type, 'film');
    assert.equal(metadata.status, 'rough-cut');
    assert.equal(metadata.durationSeconds, null);
    assert.deepEqual(metadata.subtitles, []);
    assert.equal(metadata.aiDisclosure.generatedVisuals, null);
    assert.match(metadata.aiDisclosure.notes, /TODO/);

    const readme = fs.readFileSync(path.join(root, 'projects/fixture-project/README.md'), 'utf8');
    assert.match(readme, /versioning:start/);
    assert.match(readme, /Original content that must be preserved/);
    assert.match(fs.readFileSync(path.join(root, 'README.md'), 'utf8'), /versioning:start/);

    const sw = fs.readFileSync(path.join(root, 'projects/fixture-project/sw.js'), 'utf8');
    assert.match(sw, /__VERSIONED_CACHE_NAME/);
    assert.match(sw, /__BUILD_ID__/);
    assert.match(fs.readFileSync(path.join(root, 'sw.js'), 'utf8'), /__VERSIONED_APP_ID = "website"/);

    assert.equal(runScript(root, 'generate-catalog.js').status, 0);
    const validation = runScript(root, 'validate-versions.js');
    assert.equal(validation.status, 0, validation.stderr + validation.stdout);
    const caches = runScript(root, 'check-pwa-caches.js');
    assert.equal(caches.status, 0, caches.stderr + caches.stdout);
  } finally {
    cleanup(root);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { discoverItems } from '../lib/discovery.mjs';
import { cleanup, makeFixture } from './fixture.mjs';

test('discovers a canonical item with its PWA and source', () => {
  const root = makeFixture();
  try {
    const discovery = discoverItems(root);
    assert.deepEqual(discovery.errors, []);
    assert.equal(discovery.items.length, 1);
    const item = discovery.items[0];
    assert.equal(item.id, 'fixture-project');
    assert.equal(item.dir, 'projects/fixture-project');
    assert.equal(item.source, 'projects/fixture-project/version.json');
    assert.equal(item.pwa, true);
    assert.equal(item.serviceWorker, 'projects/fixture-project/sw.js');
  } finally {
    cleanup(root);
  }
});

test('reports duplicate canonical ids', () => {
  const root = makeFixture({ duplicate: true });
  try {
    const discovery = discoverItems(root);
    assert.ok(discovery.errors.some((message) => message.includes('Duplicate item id')), discovery.errors.join('\n'));
  } finally {
    cleanup(root);
  }
});

test('classifies films and assigns rough-cut status', () => {
  const root = makeFixture({ film: true });
  try {
    const discovery = discoverItems(root);
    const item = discovery.items[0];
    assert.equal(item.type, 'film');
    assert.equal(item.status, 'rough-cut');
    assert.equal(item.packageJson, 'projects/fixture-project/package.json');
  } finally {
    cleanup(root);
  }
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readServiceWorkerVersion, transformServiceWorker, validateServiceWorker } from '../lib/pwa.mjs';

const source = `
const CACHE = 'demo-v1';
self.addEventListener('install', (event) => event.waitUntil(caches.open(CACHE).then(() => self.skipWaiting())));
self.addEventListener('activate', (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key !== CACHE && key.startsWith('demo-')).map((key) => caches.delete(key))))));
`;

test('transforms a service worker into a versioned cache', () => {
  const result = transformServiceWorker(source, { id: 'demo', version: '0.3.1' });
  assert.equal(result.changed, true);
  assert.match(result.output, /const __VERSIONED_APP_VERSION = "0\.3\.1";/);
  assert.match(result.output, /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--/);
  assert.match(result.output, /__BUILD_ID__/);
  assert.match(result.output, /versioning:cleanup/);
  assert.deepEqual(validateServiceWorker(result.output, { id: 'demo', version: '0.3.1' }), []);
  assert.equal(readServiceWorkerVersion(result.output), '0.3.1');
});

test('updates the version of an already transformed worker', () => {
  const first = transformServiceWorker(source, { id: 'demo', version: '0.3.1' }).output;
  const second = transformServiceWorker(first, { id: 'demo', version: '0.4.0' }).output;
  assert.equal(readServiceWorkerVersion(second), '0.4.0');
  assert.equal((second.match(/versioning:start/g) || []).length, 1);
  assert.deepEqual(validateServiceWorker(second, { id: 'demo', version: '0.4.0' }), []);
});

test('rejects a worker whose activate deletes every cache', () => {
  const unscoped = `
const CACHE = 'demo-v1';
self.addEventListener('activate', (event) => event.waitUntil(caches.keys().then((keys) => Promise.all(keys.map((key) => caches.delete(key))))));
`;
  const transformed = transformServiceWorker(unscoped, { id: 'demo', version: '0.1.0' }).output;
  const errors = validateServiceWorker(transformed, { id: 'demo', version: '0.1.0' });
  assert.ok(errors.some((message) => message.includes('without an app scoped filter')), errors.join('\n'));
});

test('detects a version mismatch', () => {
  const transformed = transformServiceWorker(source, { id: 'demo', version: '0.1.0' }).output;
  const errors = validateServiceWorker(transformed, { id: 'demo', version: '0.2.0' });
  assert.ok(errors.some((message) => message.includes('APP_VERSION')));
});

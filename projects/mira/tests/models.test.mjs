import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { ModelManager, FILES, PACKS, MODEL_CACHE, expandPacks, fileKeys, formatBytes } from '../js/models.js';
import { LENSES, packsFor, findLens } from '../js/lenses.js';

const BASE = new URL('../js/models.js', import.meta.url).href;

function fakeCaches() {
  const store = new Map();
  return {
    store,
    async open(name) {
      if (!store.has(name)) store.set(name, new Map());
      const bucket = store.get(name);
      return {
        async match(url) { return bucket.has(url) ? new Response(bucket.get(url)) : undefined; },
        async put(url, response) { bucket.set(url, new Uint8Array(await response.arrayBuffer())); }
      };
    },
    async delete(name) { return store.delete(name); }
  };
}

/** fetch that streams `size` bytes per file in chunks and can be aborted. */
function fakeFetch({ chunk = 65536, gate = null } = {}) {
  const calls = [];
  const fetchImpl = async (url, { signal } = {}) => {
    calls.push(url);
    const key = Object.keys(FILES).find((k) => url.endsWith(FILES[k].path.replace(/^(\.\.\/)+/, '')));
    const size = Math.min(FILES[key].bytes, 300000);
    let sent = 0;
    const body = new ReadableStream({
      async pull(controller) {
        if (gate) await gate();
        if (signal && signal.aborted) { controller.error(Object.assign(new Error('aborted'), { name: 'AbortError' })); return; }
        const n = Math.min(chunk, size - sent);
        if (n <= 0) { controller.close(); return; }
        controller.enqueue(new Uint8Array(n));
        sent += n;
      }
    });
    return new Response(body, { status: 200 });
  };
  return { fetchImpl, calls };
}

test('declared sizes match the files on disk', () => {
  for (const [key, file] of Object.entries(FILES)) {
    const path = fileURLToPath(new URL(file.path.split('?')[0], BASE));
    assert.equal(statSync(path).size, file.bytes, key + ' size drifted: update js/models.js');
  }
});

test('packs expand dependencies once and pick the SIMD runtime', () => {
  assert.deepEqual(expandPacks(['face', 'hands']), ['engine', 'face', 'hands']);
  assert.deepEqual(expandPacks(['props']), ['props']);
  assert.deepEqual(fileKeys('engine', true), ['bundle', 'loaderSimd', 'wasmSimd']);
  assert.deepEqual(fileKeys('engine', false), ['bundle', 'loaderPlain', 'wasmPlain']);
  assert.equal(formatBytes(3758596), '3.6 MB');
  assert.equal(formatBytes(249537), '244 KB');
});

test('every lens maps to known packs; no effect needs nothing', () => {
  for (const lens of LENSES) for (const id of packsFor(lens)) assert.ok(PACKS[id], lens.id + ' -> ' + id);
  assert.deepEqual(packsFor(findLens('none')), []);
  assert.deepEqual(packsFor(findLens('vangogh')), [], 'colour filters need no model');
  assert.deepEqual(packsFor(findLens('crown')), ['face'], 'stickers need the face model');
  assert.deepEqual(packsFor(findLens('quack')), ['face', 'props']);
  assert.deepEqual(packsFor(findLens('bloom')), ['face']);
  assert.deepEqual(packsFor(findLens('space')), ['segment']);
  assert.deepEqual(packsFor(findLens('puppet')), ['hands']);
  assert.deepEqual(packsFor(findLens('snack'), { handGame: true }), ['hands']);
});

test('creating the manager and probing never touches the network', async () => {
  const { fetchImpl, calls } = fakeFetch();
  const m = new ModelManager({ base: BASE, fetchImpl, cachesImpl: fakeCaches(), simd: true });
  await m.probe();
  assert.equal(calls.length, 0);
  assert.ok(m.missingBytes(['face']) > 13000000);
});

test('download reports progress, caches, and the next request is offline', async () => {
  const caches = fakeCaches();
  const { fetchImpl, calls } = fakeFetch();
  const m = new ModelManager({ base: BASE, fetchImpl, cachesImpl: caches, simd: true });
  const seen = [];
  const files = await m.request(['segment'], { onProgress: (p) => seen.push(p.loaded) }).promise;
  assert.ok(files.segment instanceof Uint8Array && files.wasmSimd instanceof Uint8Array);
  assert.equal(calls.length, 4);
  assert.ok(seen.length > 3 && seen.at(-1) > seen[0]);
  assert.ok(caches.store.get(MODEL_CACHE).size === 4);

  const offline = new ModelManager({ base: BASE, fetchImpl: () => { throw new Error('offline'); }, cachesImpl: caches, simd: true });
  await offline.probe();
  assert.equal(offline.missingBytes(['segment']), 0);
  const again = await offline.request(['segment']).promise;
  assert.equal(again.segment.byteLength, files.segment.byteLength);
});

test('effects that share a pack share one download', async () => {
  const { fetchImpl, calls } = fakeFetch();
  const m = new ModelManager({ base: BASE, fetchImpl, cachesImpl: fakeCaches(), simd: true });
  const a = m.request(['face']);
  const b = m.request(['face', 'props']);
  await Promise.all([a.promise, b.promise]);
  const faceCalls = calls.filter((url) => url.includes('face_landmarker'));
  assert.equal(faceCalls.length, 1);
  assert.equal(calls.length, 5);
});

test('cancel aborts only files nobody else still needs', async () => {
  let release;
  let gateOpen = new Promise((resolve) => { release = resolve; });
  const { fetchImpl } = fakeFetch({ gate: () => gateOpen });
  const m = new ModelManager({ base: BASE, fetchImpl, cachesImpl: fakeCaches(), simd: true });
  const hands = m.request(['hands']);
  const face = m.request(['face']);
  await new Promise((resolve) => setTimeout(resolve, 10));
  face.cancel();
  await assert.rejects(face.promise, (error) => error.name === 'AbortError');
  assert.ok(!m.inflight.has('face'), 'face download aborted');
  assert.ok(m.inflight.has('wasmSimd'), 'shared engine keeps downloading for hands');
  release();
  const files = await hands.promise;
  assert.ok(files.hands && files.wasmSimd);
  assert.equal(m.missingBytes(['face']), FILES.face.bytes);
});

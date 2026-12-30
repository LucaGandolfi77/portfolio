import test from 'node:test';
import assert from 'node:assert/strict';

import { Crypto, SilentCrypto, bytesToB64, b64ToBytes } from '../js/crypto.js';
import { CRYPTO, META_KEY } from '../js/config.js';

function stubLocalStorage() {
  const map = new Map();
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); },
    clear: () => { map.clear(); }
  };
}

async function withStorage(fn) {
  const prev = globalThis.localStorage;
  const store = stubLocalStorage();
  globalThis.localStorage = store;
  try {
    await fn(store);
  } finally {
    if (prev === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev;
  }
}

/* Independent re-implementation of the 0.1 format to prove compatibility. */
async function legacyDerive(pw, salt) {
  const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), { name: 'PBKDF2' }, false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
  );
}
async function legacyEncrypt(key, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const buf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
  const combined = new Uint8Array(12 + buf.byteLength);
  combined.set(iv, 0);
  combined.set(new Uint8Array(buf), 12);
  return bytesToB64(combined);
}
async function legacyDecrypt(key, b64) {
  const raw = b64ToBytes(b64);
  const dec = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: raw.slice(0, 12) }, key, raw.slice(12));
  return new TextDecoder().decode(dec);
}

test('crypto: constants keep the Silent Journal 0.1 format', () => {
  assert.equal(META_KEY, 'sj_meta_v1');
  assert.equal(CRYPTO.ITERATIONS, 100000);
  assert.equal(CRYPTO.SALT_BYTES, 16);
  assert.equal(CRYPTO.IV_BYTES, 12);
  assert.equal(CRYPTO.CHECK_TEXT, 'silent-journal-ok');
  assert.equal(CRYPTO.KEY_ALGO, 'AES-GCM');
  assert.equal(CRYPTO.KEY_BITS, 256);
  assert.equal(CRYPTO.HASH, 'SHA-256');
});

test('crypto: base64 helpers round-trip binary data including long buffers', () => {
  const small = new Uint8Array([0, 1, 2, 253, 254, 255]);
  assert.deepEqual(b64ToBytes(bytesToB64(small)), small);
  const big = new Uint8Array(90000);
  for (let i = 0; i < big.length; i += 1) big[i] = i % 251;
  const b64 = bytesToB64(big);
  assert.equal(b64ToBytes(b64).length, big.length);
  assert.deepEqual(b64ToBytes(b64).slice(89990), big.slice(89990));
  assert.equal(bytesToB64(new Uint8Array(0)), '');
  assert.equal(b64ToBytes(bytesToB64(new Uint8Array(0))).length, 0);
});

test('crypto: first unlock creates sj_meta_v1 with a 16-byte salt and AES verifier', async () => {
  await withStorage(async (store) => {
    const vault = new SilentCrypto();
    assert.equal(vault.hasMeta(), false);
    assert.equal(vault.readMeta(), null);
    assert.equal(vault.isUnlocked(), false);
    await assert.rejects(() => vault.unlock('short'), (err) => err.code === 'weak_passphrase');
    assert.equal(vault.hasMeta(), false);

    const result = await vault.unlock('quiet-moon-42');
    assert.equal(result, 'created');
    assert.equal(vault.isUnlocked(), true);
    assert.equal(vault.hasMeta(), true);
    assert.ok(store.map.has(META_KEY));
    const meta = vault.readMeta();
    assert.deepEqual(Object.keys(meta), ['salt', 'check']);
    const salt = b64ToBytes(meta.salt);
    assert.equal(salt.length, 16);
    const rawCheck = b64ToBytes(meta.check);
    assert.ok(rawCheck.length > 12 + 16);

    // Independently derive the 0.1 key from the stored salt and verify the check token.
    const key = await legacyDerive('quiet-moon-42', salt);
    assert.equal(await legacyDecrypt(key, meta.check), 'silent-journal-ok');
    // And the check token must not be readable with a different passphrase.
    const wrongKey = await legacyDerive('another-pass-99', salt);
    await assert.rejects(() => legacyDecrypt(wrongKey, meta.check));
  });
});

test('crypto: existing vault rejects wrong passphrases and unlocks with the right one', async () => {
  await withStorage(async (store) => {
    const first = new SilentCrypto();
    await first.unlock('quiet-moon-42');
    const metaBefore = store.map.get(META_KEY);
    first.lock();
    assert.equal(first.isUnlocked(), false);

    const second = new SilentCrypto();
    await assert.rejects(() => second.unlock('wrong-pass-99'), (err) => err.code === 'wrong_passphrase');
    assert.equal(second.isUnlocked(), false);
    assert.equal(store.map.get(META_KEY), metaBefore, 'meta is untouched by failed unlocks');
    await assert.rejects(() => second.decrypt('anything'), (err) => err.code === 'locked');

    const result = await second.unlock('quiet-moon-42');
    assert.equal(result, 'unlocked');
    assert.equal(second.isUnlocked(), true);
    assert.equal(store.map.get(META_KEY), metaBefore, 'salt and verifier stay stable');
  });
});

test('crypto: AES-256-GCM round-trip uses a fresh 12-byte IV per encryption and detects tampering', async () => {
  await withStorage(async () => {
    const vault = new SilentCrypto();
    await vault.unlock('quiet-moon-42');
    const text = 'Line one\nLine two — caffè ☕ 日本語';
    const c1 = await vault.encrypt(text);
    const c2 = await vault.encrypt(text);
    assert.notEqual(c1, c2, 'same plaintext encrypts differently');
    const r1 = b64ToBytes(c1);
    const r2 = b64ToBytes(c2);
    assert.notEqual(bytesToB64(r1.slice(0, 12)), bytesToB64(r2.slice(0, 12)));
    assert.equal(await vault.decrypt(c1), text);
    assert.equal(await vault.decrypt(c2), text);

    const tampered = r1.slice();
    tampered[tampered.length - 1] ^= 0x01;
    await assert.rejects(() => vault.decrypt(bytesToB64(tampered)));
    await assert.rejects(() => vault.decrypt(bytesToB64(new Uint8Array(8))), (err) => err.code === 'bad_ciphertext');

    vault.lock();
    await assert.rejects(() => vault.encrypt('x'), (err) => err.code === 'locked');
    await assert.rejects(() => vault.decrypt(c1), (err) => err.code === 'locked');
  });
});

test('crypto: entries and metadata are mutually readable with the legacy 0.1 implementation', async () => {
  await withStorage(async (store) => {
    // Legacy app creates the meta and one encrypted entry.
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const legacyKey = await legacyDerive('legacy-pass-77', salt);
    const check = await legacyEncrypt(legacyKey, 'silent-journal-ok');
    const payload = JSON.stringify({ title: 'From 0.1', text: 'Old encrypted entry' });
    const legacyCipher = await legacyEncrypt(legacyKey, payload);
    store.map.set(META_KEY, JSON.stringify({ salt: bytesToB64(salt), check }));

    // New 0.2 code unlocks it and reads the old entry.
    const vault = new SilentCrypto();
    assert.equal(await vault.unlock('legacy-pass-77'), 'unlocked');
    assert.equal(await vault.decrypt(legacyCipher), payload);

    // New code writes an entry; legacy code can decrypt it with the same derived key.
    const newCipher = await vault.encrypt(JSON.stringify({ title: 'From 0.2', text: 'New entry' }));
    assert.equal(await legacyDecrypt(legacyKey, newCipher), JSON.stringify({ title: 'From 0.2', text: 'New entry' }));
    // Encrypt/decrypt through the singleton instance as well.
    Crypto.lock();
    assert.equal(Crypto.isUnlocked(), false);
    assert.equal(await Crypto.unlock('legacy-pass-77'), 'unlocked');
    const viaSingleton = await Crypto.encrypt('singleton');
    assert.equal(await Crypto.decrypt(viaSingleton), 'singleton');
    Crypto.lock();
  });
});

test('crypto: corrupt or missing salt metadata fails safely without overwriting it', async () => {
  await withStorage(async (store) => {
    const vault = new SilentCrypto();
    store.map.set(META_KEY, '{broken json');
    assert.equal(vault.hasMeta(), true);
    assert.equal(vault.readMeta(), null);
    await assert.rejects(() => vault.unlock('quiet-moon-42'), (err) => err.code === 'corrupt_meta');
    assert.equal(store.map.get(META_KEY), '{broken json');

    store.map.set(META_KEY, JSON.stringify({ salt: '', check: 'abc' }));
    await assert.rejects(() => vault.unlock('quiet-moon-42'), (err) => err.code === 'corrupt_meta');

    store.map.set(META_KEY, JSON.stringify({ salt: '%%%not-base64%%%', check: 'abc' }));
    await assert.rejects(() => vault.unlock('quiet-moon-42'), (err) => err.code === 'corrupt_meta');

    // Valid base64 salt but wrong check token => wrong passphrase, never creates a new vault.
    store.map.set(META_KEY, JSON.stringify({ salt: bytesToB64(new Uint8Array(16)), check: bytesToB64(new Uint8Array(40)) }));
    await assert.rejects(() => vault.unlock('quiet-moon-42'), (err) => err.code === 'wrong_passphrase');
    assert.equal(vault.hasMeta(), true);
  });
});

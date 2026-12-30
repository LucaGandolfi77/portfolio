import test from 'node:test';
import assert from 'node:assert/strict';
import {
  b64UrlToBytes,
  bytesToB64Url,
  canonicalJson,
  decryptJson,
  deriveNodeId,
  encryptJson,
  generateIdentity,
  isEncryptedPayload,
  randomId,
  shortNodeId,
  signText,
  verifyIdentity,
  verifyText
} from '../js/crypto.js';

test('base64url roundtrip e canonicalJson stabile', () => {
  const bytes = new Uint8Array([0, 1, 2, 250, 255, 128, 64, 63]);
  const encoded = bytesToB64Url(bytes);
  assert.match(encoded, /^[A-Za-z0-9_-]+$/);
  assert.deepEqual(Array.from(b64UrlToBytes(encoded)), Array.from(bytes));
  assert.equal(canonicalJson({ b: 1, a: { z: 2, y: [3, { d: 4, c: 5 }] } }), '{"a":{"y":[3,{"c":5,"d":4}],"z":2},"b":1}');
  assert.equal(canonicalJson({ a: 1, skip: undefined }), '{"a":1}');
  assert.match(randomId('env', 8), /^env_[A-Za-z0-9]+$/);
  assert.equal(shortNodeId('abcdef0123456789'), 'ABCD-EF01-2345');
});

test('identità ECDSA P-256: node id derivato e firma verificabile', async () => {
  const id = await generateIdentity();
  assert.match(id.id, /^[0-9a-f]{24}$/);
  assert.equal(id.shortId, shortNodeId(id.id));
  assert.equal(await deriveNodeId(id.publicJwk), id.id);
  assert.equal(await verifyIdentity(id), true);
  assert.equal(await verifyIdentity({ id: '0'.repeat(24), publicJwk: id.publicJwk }), false);
  assert.equal(await verifyIdentity(null), false);

  const text = canonicalJson({ hello: 'دنیا', n: 42 });
  const sig = await signText(id.privateJwk, text);
  assert.equal(await verifyText(id.publicJwk, text, sig), true);
  assert.equal(await verifyText(id.publicJwk, `${text}!`, sig), false);
  const other = await generateIdentity();
  assert.equal(await verifyText(other.publicJwk, text, sig), false);
  assert.notEqual(other.id, id.id);
});

test('E2EE AES-GCM con passphrase: roundtrip, passphrase errata, payload corrotto', async () => {
  const payload = await encryptJson({ text: 'پیام محرمانه', ts: 123 }, 'saffron42', 'room:TEST');
  assert.equal(isEncryptedPayload(payload), true);
  assert.notEqual(payload.ct, 'پیام محرمانه');
  const decoded = await decryptJson(payload, 'saffron42', 'room:TEST');
  assert.deepEqual(decoded, { text: 'پیام محرمانه', ts: 123 });

  await assert.rejects(() => decryptJson(payload, 'wrongpass', 'room:TEST'));
  await assert.rejects(() => decryptJson(payload, 'saffron42', 'room:OTHER'));
  await assert.rejects(() => decryptJson({ ...payload, ct: 'abc' }, 'saffron42', 'room:TEST'));
  assert.equal(isEncryptedPayload({ v: 1 }), false);
  await assert.rejects(() => decryptJson({ v: 1, alg: 'nope' }, 'x', 'y'));
});

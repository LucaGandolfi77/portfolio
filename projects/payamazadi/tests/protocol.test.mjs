import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createDirectLinkId,
  conversationIdForDirect,
  conversationIdForRoom,
  createDirectLinkId as makeLinkId,
  formatIceServers,
  normalizeRoomCode,
  normalizeSettings,
  parseIceServers,
  peerIdForRoom,
  randomRoomCode
} from '../js/config.js';
import { canonicalJson } from '../js/crypto.js';
import {
  createAckPayload,
  createByePayload,
  createEnvelope,
  createMessagePayload,
  createSyncRequestPayload,
  createSyncResponsePayload,
  envelopeSigningText,
  envelopeSize,
  helloPayload,
  normalizeText,
  signedPart,
  validateEnvelope,
  validateMessagePayload
} from '../js/protocol.js';
import { MeshRouter } from '../js/router.js';
import { computeMissingIds, countUnread, mergeMessageLists, pickMessagesById, sortMessages } from '../js/sync.js';

const FROM = 'a'.repeat(24);
const TO = 'b'.repeat(24);

test('config: codici stanza, conversazioni e impostazioni', () => {
  const code = randomRoomCode();
  assert.equal(code.length, 4);
  assert.match(code, /^[A-Z2-9]+$/);
  assert.equal(normalizeRoomCode(' pam-ab12 '), 'AB12');
  assert.equal(normalizeRoomCode('PAM-7K2Q'), '7K2Q');
  assert.equal(normalizeRoomCode('ab'), '');
  assert.equal(normalizeRoomCode('AB12!'), 'AB12');
  assert.equal(peerIdForRoom('7k2q'), 'pam-7K2Q');
  assert.equal(peerIdForRoom('x'), '');
  assert.equal(conversationIdForRoom('7k2q'), 'room:7K2Q');
  assert.equal(conversationIdForRoom(''), '');
  const link = createDirectLinkId();
  assert.match(link, /^[0-9a-f]{12}$/);
  assert.equal(conversationIdForDirect(link), `direct:${link}`);

  const s = normalizeSettings({ mode: 'classic', signaling: { enabled: true, host: 'signal.local', port: '9000', secure: false, path: 'peerjs' } });
  assert.equal(s.mode, 'classic');
  assert.equal(s.signaling.enabled, true);
  assert.equal(s.signaling.host, 'signal.local');
  assert.equal(s.signaling.port, 9000);
  assert.equal(s.signaling.secure, false);
  assert.equal(s.signaling.path, '/peerjs');
  const d = normalizeSettings({});
  assert.equal(d.mode, 'iranian');
  assert.equal(d.signaling.enabled, false);
  assert.equal(d.signaling.port, 443);
});

test('config: parsing STUN/TURN e roundtrip', () => {
  const list = parseIceServers('# comment\nstun:stun.example.org:3478\nturn:turn.example.org:3478 | alice | s3cret\nbad line\nturns:t2:5349|bob|pw');
  assert.equal(list.length, 3);
  assert.deepEqual(list[0], { urls: 'stun:stun.example.org:3478' });
  assert.deepEqual(list[1], { urls: 'turn:turn.example.org:3478', username: 'alice', credential: 's3cret' });
  assert.equal(list[2].urls, 'turns:t2:5349');
  assert.match(formatIceServers(list), /turn:turn\.example\.org:3478 \| alice \| s3cret/);
  assert.match(formatIceServers(list), /stun:stun\.example\.org:3478/);
  assert.deepEqual(parseIceServers(''), []);
});

test('protocol: envelope, firma e validazione', () => {
  const identity = { id: FROM, shortId: 'AAAA-AAAA-AAAA', publicJwk: null };
  const env = createEnvelope({ kind: 'hello', conv: 'room:TEST', from: FROM, payload: helloPayload(identity, 'Ali', 1), ts: 1000, id: 'env_1' });
  assert.equal(env.v, 1);
  assert.equal(env.app, 'payamazadi-mesh-p2p');
  assert.equal(env.kind, 'hello');
  assert.equal(env.to, '*');
  assert.equal(env.ttl, 4);
  assert.equal(env.hops, 0);
  assert.equal(env.payload.name, 'Ali');
  assert.deepEqual(signedPart(env), { v: 1, app: 'payamazadi-mesh-p2p', kind: 'hello', conv: 'room:TEST', from: FROM, to: '*', ts: 1000, id: 'env_1', payload: env.payload });
  assert.equal(envelopeSigningText(env), canonicalJson(signedPart(env)));
  assert.ok(envelopeSize(env) > 20);

  const unsigned = validateEnvelope({ ...env });
  assert.equal(unsigned.ok, false);
  assert.equal(unsigned.error, 'sig');
  const signed = { ...env, sig: 'x'.repeat(90) };
  assert.equal(validateEnvelope(signed).ok, true);
  // ttl/hops non fanno parte della firma: il relay può modificarli
  const relayed = { ...signed, ttl: 3, hops: 1 };
  assert.equal(envelopeSigningText(relayed), envelopeSigningText(signed));
  assert.equal(validateEnvelope(relayed).ok, true);

  for (const [patch, error] of [
    [{ v: 2 }, 'version'],
    [{ app: 'other' }, 'app'],
    [{ kind: 'evil' }, 'kind'],
    [{ conv: '' }, 'conv'],
    [{ from: 'bad' }, 'from'],
    [{ to: 'bad' }, 'to'],
    [{ ts: -1 }, 'ts'],
    [{ id: '' }, 'id'],
    [{ ttl: 99 }, 'ttl'],
    [{ hops: -1 }, 'hops'],
    [{ payload: [] }, 'payload']
  ]) {
    const res = validateEnvelope({ ...signed, ...patch });
    assert.equal(res.ok, false, error);
    assert.equal(res.error, error);
  }
  assert.equal(validateEnvelope(null).error, 'shape');
});

test('protocol: messaggi, normalizzazione testo e payload di controllo', () => {
  assert.equal(normalizeText('  ciao\r\nmondo\u0000  '), 'ciao\nmondo');
  assert.equal(normalizeText(null), '');
  assert.equal(normalizeText('x'.repeat(6000)).length, 4096);

  const plain = createMessagePayload({ id: 'msg_1', fromName: 'Ali', ts: 10, encrypted: false, body: 'سلام' });
  assert.equal(validateMessagePayload(plain).ok, true);
  assert.equal(validateMessagePayload(plain).msg.body, 'سلام');
  assert.equal(validateMessagePayload({ msg: { id: 'x', ts: 1, encrypted: false, body: 42 } }).error, 'body');
  assert.equal(validateMessagePayload({ msg: { id: 'x', ts: 1, encrypted: false, body: 'x'.repeat(5000) } }).error, 'size');

  const enc = createMessagePayload({ id: 'msg_2', fromName: 'Ali', ts: 11, encrypted: true, body: { v: 1, alg: 'A256GCM', iv: 'abc', ct: 'def' } });
  assert.equal(validateMessagePayload(enc).ok, true);
  assert.equal(validateMessagePayload({ msg: { id: 'msg_2', ts: 1, encrypted: true, body: { v: 1 } } }).error, 'cipher');

  assert.deepEqual(createAckPayload(['a', 'b', 3]), { ids: ['a', 'b'] });
  assert.equal(createSyncRequestPayload(['x']).ids[0], 'x');
  assert.equal(createSyncResponsePayload([{ id: 'e' }]).envelopes.length, 1);
  assert.deepEqual(createByePayload(TO), { peerId: TO });
  assert.deepEqual(createByePayload(null), { peerId: '' });
});

test('router: dedupe, delivery locale, broadcast e TTL/hop', () => {
  const router = new MeshRouter({ selfId: FROM, maxSeen: 3 });
  const broadcast = createEnvelope({ kind: 'msg', conv: 'c', from: TO, payload: {}, id: 'e1', ttl: 4, hops: 0 });
  const first = router.handle(broadcast);
  assert.equal(first.duplicate, false);
  assert.equal(first.deliver, true);
  assert.equal(first.forward, true);
  assert.equal(first.envelope.ttl, 3);
  assert.equal(first.envelope.hops, 1);
  const second = router.handle(broadcast);
  assert.equal(second.duplicate, true);
  assert.equal(second.deliver, false);

  const directOther = createEnvelope({ kind: 'msg', conv: 'c', from: TO, to: 'c'.repeat(24), payload: {}, id: 'e2', ttl: 2, hops: 1 });
  const relayed = router.handle(directOther);
  assert.equal(relayed.deliver, false);
  assert.equal(relayed.forward, true);
  assert.equal(relayed.envelope.ttl, 1);
  assert.equal(relayed.envelope.hops, 2);

  const directSelf = createEnvelope({ kind: 'msg', conv: 'c', from: TO, to: FROM, payload: {}, id: 'e3', ttl: 2, hops: 1 });
  const delivered = router.handle(directSelf);
  assert.equal(delivered.deliver, true);
  assert.equal(delivered.forward, false, 'un messaggio per sé non viene ritrasmesso');

  const expired = createEnvelope({ kind: 'msg', conv: 'c', from: TO, payload: {}, id: 'e4', ttl: 1, hops: 2 });
  const dropped = router.handle(expired);
  assert.equal(dropped.deliver, true);
  assert.equal(dropped.forward, false);

  const own = createEnvelope({ kind: 'msg', conv: 'c', from: FROM, payload: {}, id: 'e5' });
  const ownResult = router.handle(own);
  assert.equal(ownResult.deliver, false);
  assert.equal(ownResult.forward, false);

  // LRU: con maxSeen 3, e1 viene dimenticato dopo altri 3 id
  for (let i = 0; i < 3; i += 1) {
    router.handle(createEnvelope({ kind: 'ack', conv: 'c', from: TO, payload: {}, id: `ack${i}` }));
  }
  assert.equal(router.handle(broadcast).duplicate, false);
});

test('sync: merge, missing ids, selezione, ordinamento e unread', () => {
  const local = [
    { id: 'a', ts: 1, status: 'queued', from: 'me', text: 'A' },
    { id: 'b', ts: 3, status: 'received', from: 'peer', text: 'B' }
  ];
  const remote = [
    { id: 'a', ts: 1, status: 'delivered', from: 'me', text: '' },
    { id: 'c', ts: 2, status: 'received', from: 'peer', text: 'C' }
  ];
  const merged = mergeMessageLists(local, remote);
  assert.deepEqual(merged.map(m => m.id), ['a', 'c', 'b']);
  assert.equal(merged.find(m => m.id === 'a').status, 'delivered');
  assert.equal(merged.length, 3);
  assert.equal(mergeMessageLists([{ id: '1', ts: 1 }], [], 1).length, 1);

  assert.deepEqual(computeMissingIds(['a', 'b', 'c', 'd'], ['b', 'x'], 2), ['c', 'd']);
  assert.deepEqual(computeMissingIds(['a'], ['a']), []);
  assert.deepEqual(pickMessagesById(merged, ['a', 'b']).map(m => m.id), ['a', 'b']);
  assert.deepEqual(sortMessages([{ id: '2', ts: 20 }, { id: '1', ts: 10 }]).map(m => m.id), ['1', '2']);
  assert.equal(countUnread([{ from: 'peer', ts: 5, read: false }, { from: 'me', ts: 6 }, { from: 'peer', ts: 7, read: true }, { from: 'peer', ts: 8, read: false }], 'me', 6), 1);
});

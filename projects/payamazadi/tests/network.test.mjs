import test from 'node:test';
import assert from 'node:assert/strict';
import { generateIdentity, signText } from '../js/crypto.js';
import { BaseLink } from '../js/link.js';
import { PayamNetwork } from '../js/network.js';
import { createMessagePayload, envelopeSigningText, validateMessagePayload } from '../js/protocol.js';

function linkPair(a, b, transport = 'local') {
  const nameA = typeof a === 'string' ? a : a.identity.id;
  const nameB = typeof b === 'string' ? b : b.identity.id;
  let la;
  let lb;
  la = new BaseLink({
    id: `${nameA}->${nameB}`,
    transport,
    sendFn: raw => { lb._data(raw); return true; },
    closeFn: () => { lb._closed(); }
  });
  lb = new BaseLink({
    id: `${nameB}->${nameA}`,
    transport,
    sendFn: raw => { la._data(raw); return true; },
    closeFn: () => { la._closed(); }
  });
  return [la, lb];
}

async function waitFor(predicate, timeout = 1500, label = 'condition') {
  const start = Date.now();
  while (Date.now() - start < timeout) {
    if (await predicate()) return;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  throw new Error(`timeout waiting for ${label}`);
}

function makeNet(identity, name, events) {
  const net = new PayamNetwork({
    identity,
    name,
    conv: 'room:TEST',
    onEvent: event => events.push(event)
  });
  return net;
}

test('network: handshake firmato, messaggio, ack e firma manomessa', async () => {
  const idA = await generateIdentity();
  const idB = await generateIdentity();
  const eventsA = [];
  const eventsB = [];
  const netA = makeNet(idA, 'Alice', eventsA);
  const netB = makeNet(idB, 'Babak', eventsB);
  const [la, lb] = linkPair(netA, netB);
  netA.attachLink(la);
  netB.attachLink(lb);
  await waitFor(() => netA.onlinePeers().length === 1 && netB.onlinePeers().length === 1, 2000, 'hello');
  assert.equal(netA.getPeers()[0].id, idB.id);
  assert.equal(netA.getPeers()[0].name, 'Babak');
  assert.equal(netB.getPeers()[0].name, 'Alice');
  assert.ok(eventsA.some(e => e.type === 'peer'));
  assert.ok(eventsB.some(e => e.type === 'peer'));

  const payload = createMessagePayload({ id: 'msg_1', fromName: 'Alice', ts: Date.now(), encrypted: false, body: 'سلام' });
  const env = await netA.createSignedEnvelope('msg', { payload });
  assert.equal(validateMessagePayload(env.payload).ok, true);
  await netA.sendEnvelope(env);
  await waitFor(() => eventsB.some(e => e.type === 'message'), 2000, 'message');
  const received = eventsB.find(e => e.type === 'message');
  assert.equal(received.envelope.from, idA.id);
  assert.equal(received.envelope.payload.msg.body, 'سلام');

  await netB.sendAck(['msg_1']);
  await waitFor(() => eventsA.some(e => e.type === 'ack'), 2000, 'ack');
  assert.deepEqual(eventsA.find(e => e.type === 'ack').ids, ['msg_1']);

  // Firma manomessa: il payload viene alterato dopo la firma
  const tampered = JSON.parse(JSON.stringify(env));
  tampered.id = 'env_tampered';
  tampered.payload.msg.body = 'evil';
  await netA.sendEnvelope(tampered);
  await new Promise(resolve => setTimeout(resolve, 80));
  assert.equal(eventsB.filter(e => e.type === 'message').length, 1);
  assert.ok(eventsB.some(e => e.type === 'log' && /signature/i.test(e.text || '')));

  // Envelope non valido / JSON rotto non manda in crash
  la._data('not json');
  la._data(JSON.stringify({ v: 1, kind: 'msg' }));
  await new Promise(resolve => setTimeout(resolve, 30));

  netA.stop();
  netB.stop();
  assert.equal(netA.openLinks().length, 0);
});

test('network: relay a stella A → H → B con hops e peer appreso via relay', async () => {
  const idA = await generateIdentity();
  const idB = await generateIdentity();
  const idH = await generateIdentity();
  const events = { A: [], B: [], H: [] };
  const netA = makeNet(idA, 'Alice', events.A);
  const netB = makeNet(idB, 'Babak', events.B);
  const netH = makeNet(idH, 'Host', events.H);

  const [hA, aH] = linkPair('H', 'A', 'peerjs');
  const [hB, bH] = linkPair('H', 'B', 'peerjs');
  netH.attachLink(hA);
  netH.attachLink(hB);
  netA.attachLink(aH);
  netB.attachLink(bH);

  await waitFor(() => netA.onlinePeers().length === 2 && netB.onlinePeers().length === 2 && netH.onlinePeers().length === 2, 2500, 'roster');
  const peerBFromA = netA.getPeers().find(p => p.id === idB.id);
  assert.ok(peerBFromA);
  assert.equal(peerBFromA.transport, 'relay');
  assert.equal(peerBFromA.hops, 1);

  // Broadcast A → tutti, H rilancia verso B, B riceve una sola volta
  const payload = createMessagePayload({ id: 'msg_relay', fromName: 'Alice', ts: Date.now(), encrypted: false, body: 'پیام از راه دور' });
  const env = await netA.createSignedEnvelope('msg', { payload });
  await netA.sendEnvelope(env);
  await waitFor(() => events.B.some(e => e.type === 'message' && e.envelope.id === env.id), 2000, 'relayed broadcast');
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(events.B.filter(e => e.type === 'message' && e.envelope.id === env.id).length, 1, 'dedupe');

  // Messaggio diretto A → B instradato da H senza che H lo consegni a sé
  const direct = await netA.createSignedEnvelope('msg', {
    to: idB.id,
    payload: createMessagePayload({ id: 'msg_direct', fromName: 'Alice', ts: Date.now(), encrypted: false, body: 'diretto' })
  });
  await netA.sendEnvelope(direct);
  await waitFor(() => events.B.some(e => e.type === 'message' && e.envelope.id === direct.id), 2000, 'direct relay');
  assert.equal(events.H.filter(e => e.type === 'message' && e.envelope.id === direct.id).length, 0);

  // Sync request/response instradati
  await netB.sendSyncRequest(idA.id, ['msg_1']);
  await waitFor(() => events.A.some(e => e.type === 'sync-request'), 2000, 'sync-req');
  const req = events.A.find(e => e.type === 'sync-request');
  assert.equal(req.from, idB.id);
  assert.deepEqual(req.ids, ['msg_1']);
  await netA.sendSyncResponse(idB.id, [env]);
  await waitFor(() => events.B.some(e => e.type === 'sync-response'), 2000, 'sync-resp');
  assert.equal(events.B.find(e => e.type === 'sync-response').envelopes[0].id, env.id);

  // Chiusura link host→B: B va offline e H lo annuncia agli altri
  netH.stop();
  await new Promise(resolve => setTimeout(resolve, 40));
  netB.stop();
  netA.stop();
});

test('network: hello con identità falsa o firma errata viene rifiutato', async () => {
  const idA = await generateIdentity();
  const idB = await generateIdentity();
  const eventsA = [];
  const eventsB = [];
  const netA = makeNet(idA, 'Alice', eventsA);
  const netB = makeNet(idB, 'Babak', eventsB);
  const [la, lb] = linkPair(netA, netB);
  netA.attachLink(la);
  netB.attachLink(lb);
  await waitFor(() => netA.onlinePeers().length === 1, 1500, 'initial hello');
  netA.stop();
  netB.stop();

  // hello forgiato: id di A ma chiave di B e firma di B, verso un terzo nodo C
  const idC = await generateIdentity();
  const events = [];
  const netC = makeNet(idC, 'Carol', events);
  const lc = new BaseLink({ id: 'forged-link', transport: 'local', sendFn: () => true, closeFn: () => {} });
  netC.attachLink(lc);
  const forged = {
    v: 1,
    app: 'payamazadi-mesh-p2p',
    kind: 'hello',
    conv: 'room:TEST',
    from: idA.id,
    to: '*',
    ts: Date.now(),
    id: 'env_forged',
    ttl: 4,
    hops: 0,
    payload: { proto: 1, name: 'Mallory', publicJwk: idB.publicJwk },
    sig: 'x'.repeat(90)
  };
  forged.sig = await signText(idB.privateJwk, envelopeSigningText(forged));
  lc._data(JSON.stringify(forged));
  await new Promise(resolve => setTimeout(resolve, 60));
  assert.equal(netC.onlinePeers().length, 0);
  assert.ok(events.some(e => e.type === 'log'));
  netC.stop();
});

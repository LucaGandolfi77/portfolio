import test from 'node:test';
import assert from 'node:assert/strict';
import { BaseLink } from '../js/link.js';
import { BroadcastTransport } from '../js/transport-broadcast.js';
import {
  RTC_TOKEN_PREFIX,
  createManualRtc,
  decodeRtcToken,
  encodeRtcToken,
  parseRtcInput
} from '../js/transport-rtc.js';
import { PeerRoomTransport, peerOptions } from '../js/transport-peer.js';

test('BaseLink: buffering, dati, chiusura', () => {
  const sent = [];
  let closed = 0;
  const link = new BaseLink({ id: 'l1', transport: 'local', sendFn: raw => { sent.push(raw); return true; }, closeFn: () => { closed += 1; } });
  link._data('early');
  const got = [];
  link.onData(raw => got.push(raw));
  assert.deepEqual(got, ['early']);
  assert.equal(link.send('ciao'), true);
  assert.deepEqual(sent, ['ciao']);
  const closedEvents = [];
  link.onClose(() => closedEvents.push('closed'));
  link.close();
  assert.equal(closed, 1);
  assert.equal(link.closed, true);
  assert.deepEqual(closedEvents, ['closed']);
  assert.equal(link.send('nope'), false);
  link.close();
  assert.equal(closed, 1);
});

class FakeBroadcastChannel {
  constructor(name) {
    this.name = name;
    this.onmessage = null;
    this.closed = false;
    FakeBroadcastChannel.channels.set(name, [...(FakeBroadcastChannel.channels.get(name) || []), this]);
  }
  postMessage(data) {
    if (this.closed) return;
    const copy = JSON.parse(JSON.stringify(data));
    for (const channel of FakeBroadcastChannel.channels.get(this.name) || []) {
      if (channel !== this && !channel.closed && channel.onmessage) channel.onmessage({ data: JSON.parse(JSON.stringify(copy)) });
    }
  }
  close() { this.closed = true; }
}
FakeBroadcastChannel.channels = new Map();

test('BroadcastTransport: presenza, link e dati fra due tab', async () => {
  const previous = globalThis.BroadcastChannel;
  globalThis.BroadcastChannel = FakeBroadcastChannel;
  try {
    const linksA = [];
    const linksB = [];
    const a = new BroadcastTransport({ convId: 'room:TEST', selfId: 'a'.repeat(24), name: 'A', onLink: link => linksA.push(link) });
    const b = new BroadcastTransport({ convId: 'room:TEST', selfId: 'b'.repeat(24), name: 'B', onLink: link => linksB.push(link) });
    a.start();
    // A announces before B exists: start B and let its hi reach A and hi-ack reach B
    b.start();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(linksA.length, 1);
    assert.equal(linksB.length, 1);
    assert.equal(linksA[0].transport, 'local');
    assert.equal(linksA[0].remoteId, 'b'.repeat(24));
    const gotB = [];
    linksB[0].onData(raw => gotB.push(raw));
    linksA[0].send('hello-b');
    assert.deepEqual(gotB, ['hello-b']);
    // A different room is isolated
    const other = [];
    const c = new BroadcastTransport({ convId: 'room:OTHER', selfId: 'c'.repeat(24), name: 'C', onLink: link => other.push(link) });
    c.start();
    await new Promise(resolve => setTimeout(resolve, 10));
    assert.equal(other.length, 0);
    let closedB = 0;
    linksB[0].onClose(() => { closedB += 1; });
    a.stop();
    assert.equal(closedB, 1);
    b.stop();
    c.stop();
    await new Promise(resolve => setTimeout(resolve, 500));
  } finally {
    globalThis.BroadcastChannel = previous;
  }
});

test('RTC token: encode/decode, validazione e input raw JSON', () => {
  const sdp = `v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\ns=-\r\nt=0 0\r\nm=application 9 UDP/DTLS/SCTP webrtc-datachannel\r\n${'a=x:y\r\n'.repeat(20)}`;
  const token = encodeRtcToken({ v: 1, t: 'offer', c: 'direct:abc123', s: sdp });
  assert.ok(token.startsWith(RTC_TOKEN_PREFIX));
  assert.deepEqual(decodeRtcToken(token), { v: 1, t: 'offer', c: 'direct:abc123', s: sdp });
  assert.deepEqual(parseRtcInput(token), { v: 1, t: 'offer', c: 'direct:abc123', s: sdp });
  const raw = JSON.stringify({ v: 1, t: 'answer', c: 'direct:abc123', s: sdp });
  assert.equal(parseRtcInput(raw).t, 'answer');
  assert.equal(decodeRtcToken('PAYAM1:not-base64'), null);
  assert.equal(decodeRtcToken(encodeRtcToken({ v: 1, t: 'other', c: 'direct:abc123', s: sdp })), null);
  assert.equal(decodeRtcToken(encodeRtcToken({ v: 1, t: 'offer', c: 'room:X', s: sdp })), null);
  assert.equal(decodeRtcToken(encodeRtcToken({ v: 1, t: 'offer', c: 'direct:abc123', s: 'bad' })), null);
  assert.equal(parseRtcInput('garbage'), null);
});

class FakeDataChannel {
  constructor() { this.readyState = 'connecting'; this.sent = []; this.onopen = null; this.onmessage = null; this.onclose = null; this.onerror = null; }
  send(data) { this.sent.push(data); }
  close() { this.readyState = 'closed'; if (this.onclose) this.onclose(); }
  open() { this.readyState = 'open'; if (this.onopen) this.onopen(); }
  message(data) { if (this.onmessage) this.onmessage({ data }); }
}

class FakeRTCPeerConnection {
  constructor(config) {
    this.config = config;
    this.iceGatheringState = 'complete';
    this.connectionState = 'new';
    this.localDescription = null;
    this.remoteDescription = null;
    this.listeners = {};
    this.channel = new FakeDataChannel();
    this.ondatachannel = null;
    this.closed = false;
  }
  addEventListener(name, fn) { (this.listeners[name] = this.listeners[name] || []).push(fn); }
  removeEventListener(name, fn) { this.listeners[name] = (this.listeners[name] || []).filter(f => f !== fn); }
  createDataChannel() { return this.channel; }
  async createOffer() { return { type: 'offer', sdp: `v=0\r\no=fake-offer\r\n${'a=fake:1\r\n'.repeat(12)}` }; }
  async createAnswer() { return { type: 'answer', sdp: `v=0\r\no=fake-answer\r\n${'a=fake:2\r\n'.repeat(12)}` }; }
  async setLocalDescription(desc) { this.localDescription = desc; }
  async setRemoteDescription(desc) { this.remoteDescription = desc; }
  close() { this.closed = true; this.connectionState = 'closed'; }
}

test('WebRTC manuale: offer/answer con peer connection finta e link dati', async () => {
  const links = [];
  const states = [];
  const errors = [];
  const offerer = createManualRtc({
    convId: 'direct:abc123',
    iceServers: [{ urls: 'stun:test:3478' }],
    RTCPeerConnection: FakeRTCPeerConnection,
    onLink: link => links.push(link),
    onState: state => states.push(state),
    onError: err => errors.push(err)
  });
  const offerToken = await offerer.createOffer();
  assert.ok(offerToken.startsWith(RTC_TOKEN_PREFIX));
  const pkg = decodeRtcToken(offerToken);
  assert.equal(pkg.t, 'offer');
  assert.equal(pkg.c, 'direct:abc123');
  assert.match(pkg.s, /fake-offer/);

  const answererLinks = [];
  const answerer = createManualRtc({
    RTCPeerConnection: FakeRTCPeerConnection,
    onLink: link => answererLinks.push(link)
  });
  const answerToken = await answerer.acceptOffer(offerToken);
  assert.equal(decodeRtcToken(answerToken).c, 'direct:abc123');
  assert.equal(decodeRtcToken(answerToken).t, 'answer');
  assert.equal(answerer.getConvId(), 'direct:abc123');

  await offerer.acceptAnswer(answerToken);
  await assert.rejects(() => offerer.acceptAnswer('garbage'), err => err.code === 'bad-package');
  await assert.rejects(() => answerer.acceptOffer(answerToken), err => err.code === 'bad-package');

  offerer._pc().channel.open();
  assert.equal(links.length, 1);
  assert.equal(links[0].transport, 'webrtc');
  assert.deepEqual(states.slice(-1), ['connected']);
  assert.equal(errors.length, 0);

  // answerer receives datachannel when remote description is set
  const fakePcAnswerer = answerer._pc();
  fakePcAnswerer.ondatachannel({ channel: fakePcAnswerer.channel });
  fakePcAnswerer.channel.open();
  assert.equal(answererLinks.length, 1);

  const got = [];
  links[0].onData(raw => got.push(raw));
  answererLinks[0].send('from-answerer');
  links[0]._data('from-offerer');
  assert.deepEqual(got, ['from-offerer']);
  offerer.close();
  assert.equal(offerer.isOpen(), false);
  assert.ok(states.includes('closed'));
});

test('PeerRoomTransport: opzioni signaling e gestione errori/fake Peer', async () => {
  const opts = peerOptions({ signaling: { host: 'signal.example', port: 8443, secure: false, path: '/peerjs' }, iceText: 'stun:stun.example:3478' });
  assert.equal(opts.host, 'signal.example');
  assert.equal(opts.port, 8443);
  assert.equal(opts.secure, false);
  assert.equal(opts.path, '/peerjs');
  assert.deepEqual(opts.config.iceServers, [{ urls: 'stun:stun.example:3478' }]);

  const links = [];
  const events = [];
  class FakePeer {
    constructor(id, options) {
      if (id && typeof id === 'object') { options = id; id = undefined; }
      this.id = id;
      this.options = options;
      this.handlers = {};
      FakePeer.instances.push(this);
    }
    on(name, fn) { (this.handlers[name] = this.handlers[name] || []).push(fn); return this; }
    emit(name, ...args) { (this.handlers[name] || []).forEach(fn => fn(...args)); }
    connect(peerId) {
      const conn = {
        peer: peerId,
        open: true,
        connectionId: 'dc1',
        handlers: {},
        on(name, fn) { (this.handlers[name] = this.handlers[name] || []).push(fn); return this; },
        emit(name, ...args) { (this.handlers[name] || []).forEach(fn => fn(...args)); },
        send(data) { this.lastSent = data; },
        close() { this.closed = true; this.open = false; this.emit('close'); }
      };
      this.lastConn = conn;
      return conn;
    }
    reconnect() { this.reconnected = true; }
    destroy() { this.destroyed = true; }
  }
  FakePeer.instances = [];
  const settings = { signaling: { enabled: true, host: 'signal.example', port: 8443, secure: false, path: '/peerjs' }, iceText: '' };
  const transport = new PeerRoomTransport({
    code: 'ABCD',
    mode: 'join',
    settings,
    PeerCtor: FakePeer,
    onLink: link => links.push(link),
    onStatus: status => events.push(status),
    onError: err => events.push(`error:${err.code}`)
  });
  transport.start();
  const peer = FakePeer.instances[0];
  assert.equal(peer.options.host, 'signal.example');
  assert.equal(peer.options.port, 8443);
  assert.equal(peer.options.secure, false);
  assert.equal(peer.options.path, '/peerjs');
  peer.emit('open', 'guest-id');
  assert.ok(peer.lastConn, 'connessione verso host pam-ABCD');
  assert.equal(peer.lastConn.peer, 'pam-ABCD');
  peer.lastConn.emit('open');
  assert.equal(links.length, 1);
  assert.equal(links[0].transport, 'peerjs');
  const got = [];
  links[0].onData(raw => got.push(raw));
  peer.lastConn.emit('data', 'payload-1');
  assert.deepEqual(got, ['payload-1']);
  links[0].send('out');
  assert.equal(peer.lastConn.lastSent, 'out');
  peer.emit('error', { type: 'peer-unavailable', message: 'nope' });
  peer.destroyed = true;

  const hostTransport = new PeerRoomTransport({
    code: 'ABCD',
    mode: 'create',
    settings,
    PeerCtor: FakePeer,
    onLink: () => {},
    onStatus: status => events.push(`host:${status}`),
    onError: err => events.push(`host-error:${err.code}`)
  });
  hostTransport.start();
  const hostPeer = FakePeer.instances[1];
  assert.equal(hostPeer.id, 'pam-ABCD');
  hostPeer.emit('error', { type: 'unavailable-id', message: 'ID is taken' });
  assert.ok(events.includes('host-error:id-taken'));
  hostTransport.stop();
  assert.equal(hostPeer.destroyed, true);
  transport.stop();
});

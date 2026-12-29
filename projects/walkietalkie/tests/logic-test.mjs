import { test, eq, ok, summary } from '../../../games/_kit/test-harness.js';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const store = new Map();
globalThis.localStorage = {
  getItem: k => store.has(k) ? store.get(k) : null,
  setItem: (k, v) => store.set(k, String(v)),
  removeItem: k => store.delete(k)
};
globalThis.window = { addEventListener() {}, dispatchEvent() {}, isSecureContext: true };

const { STR, DEFAULT_SETTINGS, QUICK_MSGS } = await import(join(ROOT, 'js/config.js'));
const {
  randomChannel, normalizeChannel, peerIdForChannel, PEER_PREFIX, WalkieNetwork
} = await import(join(ROOT, 'js/network.js'));
const { AudioEngine } = await import(join(ROOT, 'js/audio.js'));
const storage = await import(join(ROOT, 'js/storage.js'));

let passed = 0, total = 0;
const cases = [];
const run = (n, fn) => cases.push([n, fn]);
const sleep = ms => new Promise(r => setTimeout(r, ms));

run('i18n dictionaries are aligned and complete', () => {
  eq(Object.keys(STR.en).sort().join(','), Object.keys(STR.it).sort().join(','));
  ok(Object.values(STR.en).every(v => typeof v === 'string' && v.length));
  ok(Object.values(STR.it).every(v => typeof v === 'string' && v.length));
});
run('quick messages cover both languages', () => {
  ok(QUICK_MSGS.length >= 5);
  QUICK_MSGS.forEach(m => { ok(m.en && m.it, m.id); });
});
run('defaults include audio, signaling and TURN settings', () => {
  eq(DEFAULT_SETTINGS.volume, 0.8);
  eq(DEFAULT_SETTINGS.signalingHost, '0.peerjs.com');
  eq(DEFAULT_SETTINGS.signalingPort, 443);
  ok(DEFAULT_SETTINGS.echoCancel && DEFAULT_SETTINGS.noiseSuppression && DEFAULT_SETTINGS.autoGain);
  ok(DEFAULT_SETTINGS.muted === false);
  eq(DEFAULT_SETTINGS.turnUrl, '');
});
run('channel IDs are unambiguous, normalized and namespaced', () => {
  for (let i = 0; i < 200; i++) {
    const id = randomChannel();
    eq(id.length, 4);
    ok(/^[A-HJ-KM-NP-Z2-9]{4}$/.test(id), id);
    ok(!/[01ILO]/.test(id));
  }
  eq(normalizeChannel(' k7-q2 '), 'K7Q2');
  eq(normalizeChannel('ab'), '');
  eq(normalizeChannel('ABCDEFGHI'), '');
  eq(peerIdForChannel('k7q2'), PEER_PREFIX + 'K7Q2');
  ok(peerIdForChannel('K7Q2').startsWith('wt2-'));
});
run('audio constraints reflect settings', () => {
  const s = { ...DEFAULT_SETTINGS, deviceId:'abc', echoCancel:false, noiseSuppression:true, autoGain:false };
  const a = new AudioEngine(s);
  const c = a.constraints();
  eq(c.audio.deviceId.exact, 'abc');
  eq(c.audio.echoCancellation, false);
  eq(c.audio.noiseSuppression, true);
  eq(c.audio.autoGainControl, false);
});
run('settings mutate in place and recent channels persist', () => {
  store.clear(); storage.resetAll();
  const ref = storage.profile.settings;
  storage.setSettings({ volume: 0.3, echoCancel: false });
  eq(ref.volume, 0.3);
  eq(ref.echoCancel, false);
  ok(ref === storage.profile.settings, 'settings object identity must survive so AudioEngine stays in sync');
  storage.addRecent('K7Q2'); storage.addRecent('M4X9'); storage.addRecent('K7Q2');
  eq(storage.profile.recent.length, 2);
  eq(storage.profile.recent[0], 'K7Q2');
  eq(JSON.parse(store.get('pf.walkie.save.v1')).settings.volume, 0.3);
});
run('messages keep mine/name metadata and stay bounded/clearable', () => {
  storage.resetAll();
  for (let i = 0; i < 80; i++) storage.pushMessage('P' + i, 'msg' + i);
  eq(storage.profile.messages.length, 60);
  eq(storage.pushMessage('', ''), null);
  const own = storage.pushMessage('self', 'ciao', { mine: true, name: 'You' });
  eq(own.mine, true);
  eq(own.name, 'You');
  eq(storage.profile.messages.at(-1).text, 'ciao');
  storage.clearMessages();
  eq(storage.profile.messages.length, 0);
});
run('audio reconfiguration replaces the source without breaking the analyser', async () => {
  const calls = { constraints: [], disconnect: [], stopped: 0, sources: 0 };
  const oldNavigator = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const oldAudioContext = globalThis.window.AudioContext;
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    writable: true,
    value: {
      mediaDevices: {
        getUserMedia: async c => {
          calls.constraints.push(c);
          const tracks = [{ enabled: false, stop: () => { calls.stopped++; } }];
          return { getAudioTracks: () => tracks, getTracks: () => tracks };
        }
      }
    }
  });
  globalThis.window.AudioContext = class {
    constructor() { this.state = 'running'; }
    createMediaStreamSource(stream) {
      const id = ++calls.sources;
      return { id, connect() {}, disconnect() { calls.disconnect.push(id); } };
    }
    createAnalyser() { return { fftSize: 0, smoothingTimeConstant: 0, connect() {}, getByteTimeDomainData(arr) { arr.fill(128); } }; }
    resume() { return Promise.resolve(); }
    close() { return Promise.resolve(); }
  };
  try {
    storage.resetAll();
    const a = new AudioEngine(storage.profile.settings);
    const s1 = await a.init();
    eq(calls.sources, 1);
    eq(a.constraints().audio.echoCancellation, true);
    storage.setSettings({ echoCancel: false, deviceId: 'mic-2' });
    // Since storage mutates the same object, AudioEngine sees the new settings.
    const s2 = await a.reconfigure(false);
    ok(s2 !== s1);
    eq(calls.sources, 2);
    eq(calls.constraints[1].audio.echoCancellation, false);
    eq(calls.constraints[1].audio.deviceId.exact, 'mic-2');
    eq(calls.stopped, 1, 'old track stopped once');
    eq(calls.disconnect.join(','), '1', 'only the old source is disconnected');
    eq(a.source.id, 2, 'the new source stays attached to the analyser');
    eq(a.level(), 0);
    a.dispose();
    eq(calls.disconnect.join(','), '1,2');
  } finally {
    if (oldNavigator) Object.defineProperty(globalThis, 'navigator', oldNavigator);
    else delete globalThis.navigator;
    globalThis.window.AudioContext = oldAudioContext;
  }
});
run('network options add STUN and optional TURN servers', () => {
  const base = new WalkieNetwork({}, { ...DEFAULT_SETTINGS }).options();
  ok(base.config.iceServers.length >= 2);
  ok(base.config.iceServers.every(s => String(s.urls).startsWith('stun:')));
  const withTurn = new WalkieNetwork({}, {
    ...DEFAULT_SETTINGS, turnUrl: 'turn:turn.example.org:3478', turnUser: 'u', turnCred: 'p'
  }).options();
  const turn = withTurn.config.iceServers.find(s => String(s.urls).startsWith('turn:'));
  ok(!!turn);
  eq(turn.username, 'u');
  eq(turn.credential, 'p');
  const local = new WalkieNetwork({}, { ...DEFAULT_SETTINGS, signalingHost: 'localhost', signalingPort: 9000, signalingSecure: false }).options();
  eq(local.host, 'localhost');
  eq(local.port, 9000);
  eq(local.secure, false);
});
run('all modules, Blender model, renders, PWA assets and README exist', () => {
  ['config','i18n','storage','glass','audio','network','ui','stage','main'].forEach(n =>
    ok(existsSync(join(ROOT, 'js', n + '.js')), 'js/' + n));
  ['vendor/peerjs.min.js','css/app.css','manifest.webmanifest','icon.svg',
   'icons/icon-192.png','icons/icon-512.png','icons/icon-maskable-512.png','icons/apple-touch-icon.png',
   'blender/build_walkie.py','models3d/walkietalkie.glb',
   'assets/walkie/hero.webp','assets/walkie/og.webp','assets/walkie/state-listening.webp',
   'assets/walkie/state-tx.webp','assets/walkie/state-rx.webp','README.md'].forEach(p =>
    ok(existsSync(join(ROOT, p)), p));
  const dir = join(ROOT, 'assets', 'walkie', 'turntable');
  const frames = readdirSync(dir).filter(f => /^walkie-\d{2}\.webp$/.test(f));
  eq(frames.length, 24, '24 turntable frames');
  const glb = readFileSync(join(ROOT, 'models3d', 'walkietalkie.glb'));
  eq(glb.subarray(0, 4).toString('ascii'), 'glTF');
  eq(glb.readUInt32LE(4), 2, 'glTF 2.0 binary');
});
run('HTML is offline-ready, accessible and exposes the first-run CTAs', () => {
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  ok(html.includes('rel="canonical"'));
  ok(html.includes('data-project-shell'));
  ok(html.includes('./vendor/peerjs.min.js'));
  ok(!html.includes('unpkg.com') && !html.includes('jsdelivr'));
  ok(!html.includes('fonts.googleapis.com'));
  ok(html.indexOf('<script src="../_shared/shell.js"') < html.indexOf('</body>'));
  ok(html.indexOf('<script type="module"') < html.indexOf('</body>'));
  ok(html.includes('aria-live="polite"'));
  ok(html.includes('serviceWorker') && html.includes("register('./sw.js')"), 'service worker registration is in the page');
  ok(html.includes('id="btnCreateHero"') && html.includes('id="btnJoinHero"'), 'visible first-run CTAs');
  ok(html.includes('id="menu-join" class="menu-panel hidden"'), 'join panel hidden initially');
  ok(html.includes('src="./assets/walkie/state-listening.webp"'));
  ok(html.includes('data-i18n-aria="modelAlt"'));
  ok((html.match(/data-i18n="/g) || []).length > 60);
  ok((html.match(/data-i18n="/g) || []).length === (html.match(/<[^>]+data-i18n="/g) || []).length);
  ok(!/[\u{1F300}-\u{1FAFF}]/u.test(html), 'no emoji as interface icons');
});
run('SW precaches every local module, Blender asset and frame', () => {
  const sw = readFileSync(join(ROOT, 'sw.js'), 'utf8');
  ok(sw.includes('__VERSIONED_APP_ID'));
  ok(sw.includes('pf-walkie-shell-v1'));
  ['css/app.css','js/config.js','js/stage.js','js/main.js','vendor/peerjs.min.js',
   'models3d/walkietalkie.glb','assets/walkie/state-tx.webp','assets/walkie/state-rx.webp',
   'assets/walkie/state-listening.webp','assets/walkie/hero.webp','assets/walkie/turntable/walkie-','icons/icon-maskable-512.png'].forEach(f =>
    ok(sw.includes(f), f));
  const match = sw.match(/const TURNTABLE = Array\.from\(\{ length: 24 \}/);
  ok(!!match, 'turntable glob covers 00..23');
});
run('manifest declares icons, maskable purpose and standalone display', () => {
  const m = JSON.parse(readFileSync(join(ROOT, 'manifest.webmanifest'), 'utf8'));
  eq(m.display, 'standalone');
  eq(m.theme_color, '#070a1f');
  ok(m.icons.length >= 4);
  ok(m.icons.some(i => i.purpose === 'maskable' && i.sizes === '512x512'));
  ok(m.icons.some(i => i.type === 'image/svg+xml'));
});
run('catalog and root SW are updated', () => {
  const data = readFileSync(join(ROOT, '..', '..', 'assets/js/projects-data.js'), 'utf8');
  ok(data.includes('"id": "p2p-walkie-talkie"'));
  ok(data.includes('"badge": "P2P Voice"'));
  const root = readFileSync(join(ROOT, '..', '..', 'sw.js'), 'utf8');
  ok(root.includes("name.startsWith('portfolio-')") && root.includes('isNestedApp'));
});
run('i18n keys used in JS and HTML all exist', () => {
  for (const f of ['main.js','ui.js']) {
    const src = readFileSync(join(ROOT, 'js', f), 'utf8');
    [...src.matchAll(/\bt\('([a-zA-Z0-9]+)'/g)].forEach(m => ok(STR.en[m[1]], f + ': ' + m[1]));
  }
  const html = readFileSync(join(ROOT, 'index.html'), 'utf8');
  for (const m of html.matchAll(/data-i18n(?:-aria|-title|-placeholder)?="([a-zA-Z0-9]+)"/g)) {
    ok(STR.en[m[1]], 'index.html: ' + m[1]);
  }
});

/* ------------------------------------------------------------ fake PeerJS */

const registry = new Map();
let peerSeq = 0;
const peerBehavior = new Map();

class FakePeer {
  constructor(id, opts) {
    this.id = id || ('GUEST' + (++peerSeq));
    this.opts = opts;
    this.ev = {};
    this.destroyed = false;
    registry.set(this.id, this);
    const behavior = peerBehavior.get(id) || peerBehavior.get('*');
    setTimeout(() => {
      if (this.destroyed) return;
      if (behavior === 'taken') this.emit('error', { type: 'unavailable-id', message: 'ID is taken' });
      else if (behavior === 'timeout') { /* never opens */ }
      else if (behavior === 'signaling') this.emit('error', { type: 'network', message: 'Lost connection to server' });
      else this.emit('open', this.id);
    }, 0);
  }
  on(k, f) { (this.ev[k] ||= []).push(f); return this; }
  off(k, f) { if (this.ev[k]) this.ev[k] = this.ev[k].filter(x => x !== f); return this; }
  emit(k, ...a) { (this.ev[k] || []).forEach(f => f(...a)); }
  connect(id) {
    const a = new FakeData(this.id, id);
    if (peerBehavior.get('join-missing')) {
      setTimeout(() => a.emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + id }), 0);
      setTimeout(() => this.emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + id }), 0);
      return a;
    }
    const target = registry.get(id);
    if (!target || target.destroyed) {
      setTimeout(() => this.emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + id }), 0);
      return a;
    }
    const b = new FakeData(id, this.id);
    a.pair = b; b.pair = a;
    setTimeout(() => {
      target.emit('connection', b);
      a.open = b.open = true;
      a.emit('open'); b.emit('open');
    }, 0);
    return a;
  }
  call(id) {
    const a = new FakeCall(this.id, id);
    const target = registry.get(id);
    if (!target || target.destroyed) {
      setTimeout(() => this.emit('error', { type: 'peer-unavailable', message: 'Could not connect to peer ' + id }), 0);
      return a;
    }
    const b = new FakeCall(id, this.id);
    a.pair = b; b.pair = a;
    setTimeout(() => {
      target.emit('call', b);
      a.emit('stream', {});
      b.emit('stream', {});
    }, 0);
    return a;
  }
  destroy() { this.destroyed = true; registry.delete(this.id); }
  reconnect() {}
}
class FakeData {
  constructor(from, to) { this.peer = to; this.from = from; this.open = false; this.ev = {}; }
  on(k, f) { (this.ev[k] ||= []).push(f); return this; }
  emit(k, ...a) { (this.ev[k] || []).forEach(f => f(...a)); }
  send(m) { setTimeout(() => this.pair?.emit('data', { ...m }), 0); }
  close() {
    if (!this.open) return;
    this.open = false;
    this.emit('close');
    if (this.pair?.open) { this.pair.open = false; this.pair.emit('close'); }
  }
}
class FakeCall {
  constructor(from, to) { this.peer = to; this.from = from; this.ev = {}; }
  on(k, f) { (this.ev[k] ||= []).push(f); return this; }
  emit(k, ...a) { (this.ev[k] || []).forEach(f => f(...a)); }
  answer() { setTimeout(() => this.pair?.emit('stream', {}), 0); }
  close() { this.emit('close'); }
}

function makeHandlers(log = {}) {
  return {
    onChat: (id, text) => (log.chat ||= []).push(id + ':' + text),
    onTalking: () => {}, onStream: () => {}, onCallEnd: () => {}, onLeave: () => {},
    onPeers: () => {}, onStatus: k => (log.status ||= []).push(k),
    onHostLeft: () => (log.hostLeft = (log.hostLeft || 0) + 1),
    onError: e => (log.errors ||= []).push(e.code || String(e)),
    onAudioError: () => {}
  };
}
const stream = { getAudioTracks: () => [] };
const until = async (cond, timeout = 2000) => {
  const start = Date.now();
  while (!cond()) {
    if (Date.now() - start > timeout) throw new Error('timed out');
    await sleep(4);
  }
};

run('mesh forms full peer graph and broadcasts chat', async () => {
  registry.clear(); peerBehavior.clear(); peerSeq = 0;
  globalThis.Peer = FakePeer;
  const seen = [];
  const h = { onChat: (id, text) => seen.push(id + ':' + text), onTalking: () => {},
    onStream: () => {}, onLeave: () => {}, onPeers: () => {}, onStatus: () => {}, onError: e => { throw new Error(e); } };
  const host = new WalkieNetwork(h, {});
  const channel = await host.startHost(stream);
  const a = new WalkieNetwork(h, {}), b = new WalkieNetwork(h, {});
  await a.join(channel, stream); await b.join(channel, stream);
  await until(() => host.records.size === 2 && a.records.size === 2 && b.records.size === 2);
  eq(host.records.size, 2); eq(a.records.size, 2); eq(b.records.size, 2);
  ok([...b.records.keys()].includes(a.selfId) && [...a.records.keys()].includes(b.selfId));
  a.sendChat('ping');
  await until(() => seen.length === 2);
  eq(seen.length, 2);
  ok(seen.every(s => s.endsWith(':ping')));
  const replacement = { getAudioTracks: () => [] };
  a.setLocalStream(replacement);
  ok(a.localStream === replacement, 'device switch updates the stream used by future calls');
  host.close(); a.close(); b.close();
});
run('host retries when PeerJS reports an unavailable id', async () => {
  registry.clear(); peerBehavior.clear(); peerSeq = 0;
  globalThis.Peer = FakePeer;
  const original = FakePeer.prototype.constructor;
  // First candidate host id is taken; all following attempts succeed.
  let hostCalls = 0;
  let firstId = null;
  class FlakyPeer extends FakePeer {
    constructor(id, opts) {
      if (id && firstId === null) { firstId = id; peerBehavior.set(id, 'taken'); }
      super(id, opts);
      if (id) hostCalls++;
    }
  }
  globalThis.Peer = FlakyPeer;
  const net = new WalkieNetwork(makeHandlers(), {}, { Peer: FlakyPeer });
  const channel = await net.startHost(stream);
  ok(hostCalls >= 2, 'retried at least once');
  ok(net.peer.id.endsWith(channel));
  ok(net.ready && !net.closed);
  eq(net.close(), undefined);
});
run('host fails cleanly if every candidate id is taken', async () => {
  peerBehavior.clear(); peerBehavior.set('*', 'taken'); registry.clear();
  const net = new WalkieNetwork(makeHandlers(), {}, { Peer: FakePeer, maxHostAttempts: 3 });
  let error = null;
  try { await net.startHost(stream); } catch (e) { error = e; }
  eq(error?.code, 'id-taken');
  eq(net.ready, false);
  eq(net.closed, true);
});
run('join rejects with no-peer when the channel does not exist', async () => {
  registry.clear(); peerBehavior.clear();
  peerBehavior.set('join-missing', true);
  const net = new WalkieNetwork(makeHandlers(), {}, { Peer: FakePeer, connectTimeoutMs: 300 });
  let error = null;
  try { await net.join('ZZZZ', stream); } catch (e) { error = e; }
  eq(error?.code, 'no-peer');
  eq(net.closed, true);
  eq(net.ready, false);
});
run('join times out instead of staying on connecting forever', async () => {
  registry.clear(); peerBehavior.clear();
  globalThis.Peer = class NoPeer extends FakePeer {
    connect() {
      const a = new FakeData('X', 'Y');
      return a; // never opens, never errors
    }
    call() { return new FakeCall('X', 'Y'); }
  };
  const net = new WalkieNetwork(makeHandlers(), {}, { Peer: globalThis.Peer, connectTimeoutMs: 40, signalingTimeoutMs: 200 });
  let error = null;
  try { await net.join('ZZZZ', stream); } catch (e) { error = e; }
  eq(error?.code, 'timeout');
  eq(net.closed, true);
  eq(net.ready, false);
});
run('signaling errors reject instead of hanging', async () => {
  registry.clear(); peerBehavior.clear(); peerBehavior.set('*', 'timeout');
  const net = new WalkieNetwork(makeHandlers(), {}, { Peer: FakePeer, signalingTimeoutMs: 30, maxHostAttempts: 1 });
  let error = null;
  try { await net.startHost(stream); } catch (e) { error = e; }
  eq(error?.code, 'signaling');
  eq(net.closed, true);
});
run('host leaving notifies remaining peers while their mesh survives', async () => {
  registry.clear(); peerBehavior.clear(); peerSeq = 0;
  const hostSeen = {}, aSeen = {}, bSeen = {};
  const h = new WalkieNetwork(makeHandlers(hostSeen), {}, { Peer: FakePeer });
  const channel = await h.startHost(stream);
  const a = new WalkieNetwork(makeHandlers(aSeen), {}, { Peer: FakePeer });
  const b = new WalkieNetwork(makeHandlers(bSeen), {}, { Peer: FakePeer });
  await a.join(channel, stream); await b.join(channel, stream);
  await until(() => h.records.size === 2 && a.records.size === 2 && b.records.size === 2);
  h.close();
  await until(() => aSeen.hostLeft === 1 && bSeen.hostLeft === 1);
  ok(a.records.size >= 1 && b.records.size >= 1, 'direct peer link stays in the mesh');
  ok(a.ready && b.ready);
  a.close(); b.close();
});

for (const [n, fn] of cases) {
  total++;
  try { await fn(); console.log(`  ✓ ${n}`); passed++; }
  catch (e) { console.error(`  ✗ ${n}: ${e.message}`); }
}
summary(passed, total);

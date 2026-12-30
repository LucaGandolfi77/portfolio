import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../project.js');
const Engine = require('../audio.js');

function param() {
  const calls = [];
  return {
    calls,
    setValueAtTime(v, t) { calls.push(['set', v, t]); },
    linearRampToValueAtTime(v, t) { calls.push(['ramp', v, t]); },
    cancelScheduledValues(t) { calls.push(['cancel', t]); },
  };
}

function makeGraphStub(project, assets, processed) {
  const ctx = { currentTime: 0, sampleRate: 10 };
  const g = { ctx, nodes: {}, tracks: {}, clips: {} };
  for (const track of project.tracks) {
    g.tracks[track.id] = {
      trackGain: { gain: param() },
      pan: { pan: param() },
      eq: { low: { gain: param() }, mid: { gain: param() }, high: { gain: param() } },
      hp: { frequency: param() },
      lp: { frequency: param() },
      reverbSend: { gain: param() },
    };
    for (const clip of track.clips) {
      const asset = assets.get(clip.assetId);
      const processedForClip = processed && typeof processed.get === 'function' ? processed.get(clip.id) : processed && processed[clip.id];
      g.clips[clip.id] = {
        source: { buffer: processedForClip || (asset && asset.buffer) || null, starts: [], start(...args) { this.starts.push(args); } },
        clipGain: { gain: param() },
        processed: Boolean(processedForClip),
      };
    }
  }
  return g;
}

test('applyTrackParams: solo e mute effettivi nel grafo live', () => {
  const p = P.createProject();
  const a = P.createTrack(p, 'A');
  const b = P.createTrack(p, 'B');
  const c = P.createTrack(p, 'C');
  b.muted = true;
  a.solo = true;
  const g = makeGraphStub(p, new Map());
  Engine.applyTrackParams(g, p, a.id);
  Engine.applyTrackParams(g, p, b.id);
  Engine.applyTrackParams(g, p, c.id);
  assert.equal(g.tracks[a.id].trackGain.gain.calls.at(-1)[1], 1);
  assert.equal(g.tracks[b.id].trackGain.gain.calls.at(-1)[1], 0);
  assert.equal(g.tracks[c.id].trackGain.gain.calls.at(-1)[1], 0);
  assert.equal(c.muted, false, 'solo non altera muted utente');
  assert.equal(a.solo, true);

  a.solo = false;
  b.muted = false;
  c.muted = true;
  Engine.applyTrackParams(g, p, a.id);
  Engine.applyTrackParams(g, p, b.id);
  Engine.applyTrackParams(g, p, c.id);
  assert.equal(g.tracks[a.id].trackGain.gain.calls.at(-1)[1], 1);
  assert.equal(g.tracks[b.id].trackGain.gain.calls.at(-1)[1], 1);
  assert.equal(g.tracks[c.id].trackGain.gain.calls.at(-1)[1], 0);
});

test('applyTrackParams: volume, pan, EQ, filtri, riverbero', () => {
  const p = P.createProject();
  const t = P.createTrack(p, 'T');
  t.volume = 0.5;
  t.pan = -0.25;
  t.low = 3;
  t.mid = -2;
  t.high = 4;
  t.hp = 120;
  t.lp = 8000;
  t.reverb = 0.4;
  const g = makeGraphStub(p, new Map());
  Engine.applyTrackParams(g, p, t.id);
  const n = g.tracks[t.id];
  assert.equal(n.trackGain.gain.calls.at(-1)[1], 0.5);
  assert.equal(n.pan.pan.calls.at(-1)[1], -0.25);
  assert.equal(n.eq.low.gain.calls.at(-1)[1], 3);
  assert.equal(n.eq.mid.gain.calls.at(-1)[1], -2);
  assert.equal(n.eq.high.gain.calls.at(-1)[1], 4);
  assert.equal(n.hp.frequency.calls.at(-1)[1], 120);
  assert.equal(n.lp.frequency.calls.at(-1)[1], 8000);
  assert.equal(n.reverbSend.gain.calls.at(-1)[1], 0.4);
});

test('scheduleClips: offset/durata corretti sui buffer processati da SoundTouch', () => {
  const p = P.createProject();
  const t = P.createTrack(p, 'T');
  const clip = P.defaultClip(p, 'a', { offset: 1, trimStart: 1, trimEnd: 5, tempo: 2, fadeIn: 0.2, fadeOut: 0.3, volume: 0.8 });
  P.addClip(p, t.id, clip);
  const buf = { duration: 6 };
  const processedBuf = { duration: 3 }; // asset 6s / tempo 2
  const assets = new Map([['a', { buffer: buf }]]);
  const processed = new Map([[clip.id, processedBuf]]);
  const g = makeGraphStub(p, assets, processed);
  Engine.scheduleClips(g, p, 1.5, P);
  const node = g.clips[clip.id];
  assert.equal(node.source.starts.length, 1);
  const [when, offset, dur] = node.source.starts[0];
  // playhead 1.5 - clip offset 1 => 0.5s timeline; sourceOffset = 1 + 0.5*2 = 2
  // buffer processato: offset = 2/2 = 1; dur = (5-2)/2 = 1.5
  assert.ok(Math.abs(when - 0) < 1e-9);
  assert.ok(Math.abs(offset - 1) < 1e-9);
  assert.ok(Math.abs(dur - 1.5) < 1e-9);
  assert.equal(node.processed, true);

  const gains = node.clipGain.gain.calls;
  assert.equal(gains[0][0], 'cancel');
  assert.deepEqual(gains[1], ['set', 0, 0]);
  assert.ok(Math.abs(gains[2][1] - 0.8) < 1e-9);
  const ramps = gains.filter(c => c[0] === 'ramp');
  assert.ok(Math.abs(ramps.at(-1)[1]) < 1e-9, 'fade out a zero');
  assert.ok(Math.abs(ramps.at(-1)[2] - 1.5) < 1e-9, 'fine clip a 1.5s timeline');
});

test('scheduleClips: clip non processata, futura, già passata e senza buffer', () => {
  const p = P.createProject();
  const t = P.createTrack(p, 'T');
  const past = P.defaultClip(p, 'a', { offset: 0, trimStart: 0, trimEnd: 1 });
  const future = P.defaultClip(p, 'a', { offset: 3, trimStart: 0.5, trimEnd: 2.5 });
  const asc = P.defaultClip(p, 'a', { offset: 0, trimStart: 1, trimEnd: 4 });
  P.addClip(p, t.id, past);
  P.addClip(p, t.id, future);
  P.addClip(p, t.id, asc);
  const assets = new Map([['a', { buffer: { duration: 4 } }]]);
  const g = makeGraphStub(p, assets, new Map());
  const gPast = g.clips[past.id];
  // rimuovi il buffer solo per il clip passato: viene comunque saltato per tempo
  gPast.source.buffer = { duration: 4 };
  Engine.scheduleClips(g, p, 2, P);
  assert.equal(g.clips[past.id].source.starts.length, 0);
  const [wF, oF, dF] = g.clips[future.id].source.starts[0];
  assert.ok(Math.abs(wF - 1) < 1e-9);
  assert.equal(oF, 0.5);
  assert.equal(dF, 2);
  const [wA, oA, dA] = g.clips[asc.id].source.starts[0];
  assert.ok(Math.abs(wA - 0) < 1e-9);
  assert.equal(oA, 3);
  assert.equal(dA, 1);

  const g2 = makeGraphStub(p, new Map(), new Map());
  g2.clips[future.id].source.buffer = null;
  Engine.scheduleClips(g2, p, 0, P);
  assert.equal(g2.clips[future.id].source.starts.length, 0);
});

test('applyMasterParams: volume, EQ, reverb, compressore on/off', () => {
  const p = P.createProject();
  p.master.volume = 0.6;
  p.master.low = 2;
  p.master.reverbOn = false;
  p.master.reverbWet = 0.5;
  p.master.compOn = false;
  p.master.compThreshold = -20;
  const g = makeGraphStub(p, new Map());
  g.nodes = {
    masterGain: { gain: param() },
    eq: { low: { gain: param() }, mid: { gain: param() }, high: { gain: param() } },
    hp: { frequency: param() },
    lp: { frequency: param() },
    reverbWet: { gain: param() },
    comp: { threshold: param(), knee: param(), ratio: param(), attack: param(), release: param() },
  };
  Engine.applyMasterParams(g, p);
  assert.equal(g.nodes.masterGain.gain.calls.at(-1)[1], 0.6);
  assert.equal(g.nodes.eq.low.gain.calls.at(-1)[1], 2);
  assert.equal(g.nodes.reverbWet.gain.calls.at(-1)[1], 0);
  assert.equal(g.nodes.comp.threshold.calls.at(-1)[1], 0);
  assert.equal(g.nodes.comp.ratio.calls.at(-1)[1], 1);
});

test('sliceBuffer e makeImpulse', () => {
  const data = new Float32Array(100);
  for (let i = 0; i < data.length; i++) data[i] = i;
  const buffer = {
    sampleRate: 10,
    length: 100,
    numberOfChannels: 1,
    getChannelData: () => data,
  };
  const sliced = Engine.sliceBuffer(buffer, 1, 3);
  assert.equal(sliced.sampleRate, 10);
  assert.equal(sliced.length, 20);
  assert.equal(sliced.channels.length, 1);
  assert.equal(sliced.channels[0][0], 10);
  assert.equal(sliced.channels[0][19], 29);
  const tail = Engine.sliceBuffer(buffer, 9.9, 20);
  assert.equal(tail.length, 1);

  let created = null;
  const ctx = {
    sampleRate: 100,
    createBuffer(channels, len, rate) {
      const chans = Array.from({ length: channels }, () => new Float32Array(len));
      created = { channels, len, rate, chans };
      return { numberOfChannels: channels, length: len, sampleRate: rate, getChannelData: i => chans[i] };
    },
  };
  const impulse = Engine.makeImpulse(ctx, 0.5, 2);
  assert.equal(created.channels, 2);
  assert.equal(created.len, 50);
  assert.equal(created.rate, 100);
  assert.ok(Math.abs(impulse.getChannelData(0)[0]) <= 1);
  assert.ok(Math.abs(impulse.getChannelData(0)[49]) < Math.abs(impulse.getChannelData(0)[0]) + 1e-6);
});

test('buildGraph: analizzatore live solo per AudioContext, non per il render offline', () => {
  function makeCtx(offline = false) {
    const edges = [];
    const mk = (kind) => {
      const node = {
        kind,
        gain: param(), frequency: param(), Q: param(), detune: param(),
        pan: param(), threshold: param(), knee: param(), ratio: param(),
        attack: param(), release: param(), buffer: null, type: '', fftSize: 0,
        smoothingTimeConstant: 0,
        connect(dest) { edges.push([kind, dest && dest.kind ? dest.kind : 'destination']); return dest; }
      };
      return node;
    };
    const ctx = {
      currentTime: 0, sampleRate: 20,
      destination: { kind: 'destination' },
      createConvolver: () => mk('convolver'),
      createGain: () => mk('gain'),
      createBiquadFilter: () => mk('filter'),
      createDynamicsCompressor: () => mk('compressor'),
      createStereoPanner: () => mk('panner'),
      createBufferSource: () => mk('source'),
      createAnalyser: () => mk('analyser'),
      createBuffer: (channels, len) => ({ numberOfChannels: channels, length: len, sampleRate: 20, getChannelData: () => new Float32Array(len) })
    };
    if (offline) ctx.startRendering = () => Promise.resolve();
    return { ctx, edges };
  }
  const p = P.createProject();
  const t = P.createTrack(p, 'T');
  P.addClip(p, t.id, P.defaultClip(p, 'a', { trimStart: 0, trimEnd: 1 }));
  const live = makeCtx(false);
  const g = Engine.buildGraph(live.ctx, p, new Map(), new Map());
  assert.ok(g.nodes.analyser, 'analyser esposto nel grafo live');
  assert.equal(g.nodes.analyser.fftSize, 128);
  assert.ok(live.edges.some(([a, b]) => a === 'analyser' && b === 'destination'));
  assert.ok(!live.edges.some(([a, b]) => a === 'gain' && b === 'destination'), 'masterGain passa dall’analyser');

  const offline = makeCtx(true);
  const gOff = Engine.buildGraph(offline.ctx, p, new Map(), new Map());
  assert.equal(gOff.nodes.analyser, null);
  assert.ok(offline.edges.some(([a, b]) => a === 'gain' && b === 'destination'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('../project.js');

test('createProject: default completi e nome progetto', () => {
  const p = P.createProject();
  assert.equal(p.version, P.VERSION);
  assert.equal(p.name, '');
  assert.deepEqual(p.counters, { track: 0, clip: 0 });
  assert.deepEqual(p.tracks, []);
  assert.equal(p.snap, true);
  assert.equal(p.grid, P.DEFAULT_GRID);
  assert.equal(p.master.volume, 0.9);
  assert.equal(p.master.reverbOn, true);
  assert.equal(p.master.compOn, true);
});

test('createTrack + defaultClip + addClip: id, colori e ordinamento', () => {
  const p = P.createProject();
  const t1 = P.createTrack(p);
  const t2 = P.createTrack(p, 'Voce');
  assert.equal(t1.id, 'track_1');
  assert.equal(t1.name, 'Track 1');
  assert.equal(t2.name, 'Voce');
  assert.equal(t1.color, P.TRACK_COLORS[0]);
  assert.equal(t2.color, P.TRACK_COLORS[1]);

  const c1 = P.defaultClip(p, 'a1', { name: 'B', offset: 4, trimStart: 0, trimEnd: 2 });
  const c2 = P.defaultClip(p, 'a2', { name: 'A', offset: 1, trimStart: 0, trimEnd: 2 });
  P.addClip(p, t1.id, c1);
  P.addClip(p, t1.id, c2);
  assert.deepEqual(t1.clips.map(c => c.id), ['clip_2', 'clip_1']);
  assert.equal(c1.volume, 1);
  assert.equal(c1.tempo, 1);
  assert.equal(c1.pitch, 0);
});

test('durate, split, trim e snap rispettano tempo e limiti', () => {
  const p = P.createProject();
  const t = P.createTrack(p);
  const clip = P.defaultClip(p, 'a', { offset: 2, trimStart: 1, trimEnd: 5, tempo: 2 });
  P.addClip(p, t.id, clip);
  assert.equal(P.clipSourceLength(clip), 4);
  assert.ok(Math.abs(P.clipEffectiveDuration(clip) - 2) < 1e-9);
  assert.ok(Math.abs(P.projectDuration(p) - 4) < 1e-9);

  const right = P.splitClip(p, clip.id, 3);
  assert.ok(right);
  P.addClip(p, t.id, right);
  assert.equal(right.trimStart, 3);
  assert.equal(clip.trimEnd, 3);
  assert.ok(Math.abs(clip.offset - 2) < 1e-9);
  assert.ok(Math.abs(right.offset - 3) < 1e-9);
  assert.ok(Math.abs(P.projectDuration(p) - 4) < 1e-9);
  assert.equal(P.splitClip(p, clip.id, 2.01), null, 'split troppo vicino al bordo');

  const clamped = P.clampTrim(-2, 1, 4);
  assert.equal(clamped.trimStart, 0);
  assert.ok(clamped.trimEnd - clamped.trimStart >= P.MIN_CLIP);
  assert.deepEqual(P.clampTrim(3, 3.001, 4), { trimStart: 3, trimEnd: 3.05 });

  assert.equal(P.snapValue(1.27, 0.5), 1.5);
  assert.equal(P.snapValue(1.2, 0.5), 1);
  assert.equal(P.MIN_CLIP, 0.05);
});

test('effectiveMuted: solo e mute non si sovrascrivono', () => {
  const p = P.createProject();
  const a = P.createTrack(p, 'A');
  const b = P.createTrack(p, 'B');
  const c = P.createTrack(p, 'C');
  b.muted = true;

  assert.equal(P.effectiveMuted(a, p), false);
  assert.equal(P.effectiveMuted(b, p), true);
  assert.equal(P.effectiveMuted(c, p), false);

  a.solo = true;
  assert.equal(P.effectiveMuted(a, p), false, 'la traccia in solo suona');
  assert.equal(P.effectiveMuted(b, p), true, 'B resta mutata');
  assert.equal(P.effectiveMuted(c, p), true, 'C è silenziata dal solo');
  assert.equal(b.muted, true, 'il mute utente non viene toccato');
  assert.equal(c.muted, false, 'il mute utente non viene toccato');

  a.solo = false;
  assert.equal(P.effectiveMuted(a, p), false);
  assert.equal(P.effectiveMuted(b, p), true);
  assert.equal(P.effectiveMuted(c, p), false);
});

test('normalizeProject: default, clamp, id rigenerati e campi sporchi', () => {
  const raw = {
    version: 0,
    name: '  Demo  ',
    counters: { track: 1 },
    snap: false,
    grid: -3,
    master: { volume: 9, low: 'x', reverbOn: false, compRatio: 80 },
    tracks: [
      {
        id: 'track_7',
        name: '  ',
        muted: 1,
        solo: 'yes',
        volume: 99,
        pan: -4,
        hp: 50000,
        lp: 1,
        color: 'not-a-color',
        clips: [
          { id: 'clip_4', assetId: 'a1', name: 'Voice', offset: -5, trimStart: 2, trimEnd: 2.01, volume: -1, fadeIn: 100, fadeOut: -1, tempo: 5, pitch: 30.2 },
          { assetId: '', name: 'skip' },
          null,
        ],
      },
      { id: 'dup', clips: 'nope' },
    ],
  };
  const p = P.normalizeProject(raw);
  assert.equal(p.name, 'Demo');
  assert.equal(p.snap, false);
  assert.equal(p.grid, P.DEFAULT_GRID);
  assert.equal(p.master.volume, 2);
  assert.equal(p.master.low, 0);
  assert.equal(p.master.reverbOn, false);
  assert.equal(p.master.compRatio, 20);
  assert.equal(p.tracks.length, 2);
  const t = p.tracks[0];
  assert.equal(t.id, 'track_7');
  assert.equal(t.name, 'Track 1');
  assert.equal(t.muted, true);
  assert.equal(t.solo, true);
  assert.equal(t.volume, 2);
  assert.equal(t.pan, -1);
  assert.equal(t.hp, 20000);
  assert.equal(t.lp, 100);
  assert.equal(t.color, P.TRACK_COLORS[0]);
  assert.equal(t.clips.length, 1);
  const c = t.clips[0];
  assert.equal(c.trimStart, 2);
  assert.ok(c.trimEnd - c.trimStart >= P.MIN_CLIP - 1e-9);
  assert.equal(c.offset, 0);
  assert.equal(c.volume, 0);
  assert.equal(c.fadeIn, 60);
  assert.equal(c.fadeOut, 0);
  assert.equal(c.tempo, 2);
  assert.equal(c.pitch, 12);
  assert.ok(p.counters.track >= 7);
  assert.ok(p.counters.clip >= 4);
  const t2 = p.tracks[1];
  assert.ok(t2.id && t2.id !== 'track_7');
  assert.deepEqual(t2.clips, []);
});

test('serialize/deserialize: roundtrip, audio e file non validi', () => {
  const p = P.createProject();
  p.name = 'Mix';
  const t = P.createTrack(p, 'Voce');
  const c = P.defaultClip(p, 'asset_1', { trimEnd: 2 });
  P.addClip(p, t.id, c);
  const payload = P.serialize(p, [{ id: 'asset_1', name: 'voce.wav', mime: 'audio/wav', size: 100, duration: 2, sampleRate: 44100, channels: 1 }]);
  assert.equal(payload.app, 'audio-editor-pwa');
  assert.equal(payload.project.name, 'Mix');
  assert.equal(payload.assets.length, 1);

  const withAudio = { ...payload, audio: { asset_1: 'AAAA' } };
  const back = P.deserialize(withAudio);
  assert.equal(back.project.name, 'Mix');
  assert.equal(back.project.tracks[0].clips.length, 1);
  assert.equal(back.audio.asset_1, 'AAAA');

  assert.throws(() => P.deserialize(null));
  assert.throws(() => P.deserialize({}));
  assert.throws(() => P.deserialize({ project: {}, assets: [] }));
  assert.throws(() => P.normalizeProject({ tracks: 'bad' }));
});

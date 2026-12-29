import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Wav = require('../wav.js');
const Waveform = require('../waveform.js');
const Mp3 = require('../mp3.js');

function parseWav(buffer) {
  const dv = new DataView(buffer);
  const text = (o, n) => String.fromCharCode(...new Uint8Array(buffer, o, n));
  return {
    riff: text(0, 4),
    riffSize: dv.getUint32(4, true),
    wave: text(8, 4),
    fmt: text(12, 4),
    fmtSize: dv.getUint32(16, true),
    audioFormat: dv.getUint16(20, true),
    channels: dv.getUint16(22, true),
    sampleRate: dv.getUint32(24, true),
    byteRate: dv.getUint32(28, true),
    blockAlign: dv.getUint16(32, true),
    bits: dv.getUint16(34, true),
    data: text(36, 4),
    dataSize: dv.getUint32(40, true),
    dv,
  };
}

test('encodeWav 16-bit: header RIFF/WAVE, stereo, campioni clampati', () => {
  const l = new Float32Array([0, 1, -1, 0.5]);
  const r = new Float32Array([0, -1, 1, 0]);
  const buf = Wav.encodeWav([l, r], 44100, 16);
  const w = parseWav(buf);
  assert.equal(w.riff, 'RIFF');
  assert.equal(w.wave, 'WAVE');
  assert.equal(w.fmt, 'fmt ');
  assert.equal(w.data, 'data');
  assert.equal(w.audioFormat, 1);
  assert.equal(w.channels, 2);
  assert.equal(w.sampleRate, 44100);
  assert.equal(w.bits, 16);
  assert.equal(w.blockAlign, 4);
  assert.equal(w.byteRate, 44100 * 4);
  assert.equal(w.dataSize, 4 * 4);
  assert.equal(w.riffSize, 36 + w.dataSize);
  assert.equal(buf.byteLength, 44 + w.dataSize);
  assert.equal(w.dv.getInt16(44, true), 0);
  assert.equal(w.dv.getInt16(46, true), 0);
  assert.equal(w.dv.getInt16(48, true), 32767);
  assert.equal(w.dv.getInt16(50, true), -32767);
  assert.equal(w.dv.getInt16(52, true), -32767);
  assert.equal(w.dv.getInt16(54, true), 32767);
  assert.equal(w.dv.getInt16(56, true), Math.round(0.5 * 32767));
  assert.equal(w.dv.getInt16(58, true), 0);
});

test('encodeWav 24-bit: 3 byte per campione e clamping', () => {
  const ch = new Float32Array([0, 1, -1]);
  const buf = Wav.encodeWav([ch], 48000, 24);
  const w = parseWav(buf);
  assert.equal(w.bits, 24);
  assert.equal(w.channels, 1);
  assert.equal(w.blockAlign, 3);
  assert.equal(w.dataSize, 9);
  assert.equal(buf.byteLength, 44 + 9);
  // 0
  assert.equal(w.dv.getUint8(44), 0);
  assert.equal(w.dv.getUint8(45), 0);
  assert.equal(w.dv.getUint8(46), 0);
  // 1 -> 8388607 = 0x7fffff
  assert.equal(w.dv.getUint8(47), 0xff);
  assert.equal(w.dv.getUint8(48), 0xff);
  assert.equal(w.dv.getUint8(49), 0x7f);
  // -1 -> -8388607 = 0x800001 -> little endian 01 00 80
  assert.equal(w.dv.getUint8(50), 0x01);
  assert.equal(w.dv.getUint8(51), 0x00);
  assert.equal(w.dv.getUint8(52), 0x80);
});

test('encodeWavBlob: tipo MIME, default audio/wav e custom', async () => {
  const channels = [new Float32Array([0.1, 0.2])];
  const blob = Wav.encodeWavBlob(channels, 8000, 16);
  assert.equal(blob.type, 'audio/wav');
  assert.equal(blob.size, 44 + 2 * 2);
  const custom = Wav.encodeWavBlob(channels, 8000, 16, 'audio/x-wav');
  assert.equal(custom.type, 'audio/x-wav');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  assert.equal(String.fromCharCode(...bytes.subarray(0, 4)), 'RIFF');
});

test('computePeaks e renderWaveform', () => {
  const data = new Float32Array([0, 0.2, -0.8, 0.4, 0.1, -0.3, 0.9, 0]);
  const peaks = Waveform.computePeaks(data, 0, 8, 4);
  assert.equal(peaks.length, 4);
  assert.ok(Math.abs(peaks[0] - 0.2) < 1e-6);
  assert.ok(Math.abs(peaks[1] - 0.8) < 1e-6);
  assert.ok(Math.abs(peaks[2] - 0.3) < 1e-6);
  assert.ok(Math.abs(peaks[3] - 0.9) < 1e-6);
  const clipped = Waveform.computePeaks(data, 5, 99, 2);
  assert.equal(clipped.length, 2);
  const empty = Waveform.computePeaks(data, 99, 200, 3);
  assert.equal(empty.length, 3);
  assert.ok(empty.every(v => v === 0));

  const rects = [];
  const ctx = {
    save() {}, restore() {}, beginPath() {}, fill() {}, clip() {},
    rect(x, y, w, h) { rects.push([x, y, w, h]); },
    fillRect() {},
  };
  Waveform.renderWaveform(ctx, peaks, { x: 0, y: 0, w: 40, h: 20, color: '#6ee7ff' });
  assert.ok(rects.length >= 4);
  // le barre hanno un piccolo spazio fra loro (step 10 -> barW ~6.8)
  assert.ok(rects[1][2] < 10);
});

test('mp3 toInt16 e encoder non disponibile', async () => {
  const out = Mp3.toInt16(new Float32Array([-2, -0.5, 0, 0.5, 2]));
  assert.ok(out instanceof Int16Array);
  assert.equal(out[0], -32768);
  assert.equal(out[1], Math.round(-0.5 * 32767));
  assert.equal(out[2], 0);
  assert.equal(out[3], Math.round(0.5 * 32767));
  assert.equal(out[4], 32767);
  await assert.rejects(() => Mp3.encodeMp3Async([new Float32Array(4)], 44100, 128), /lamejs/);
});

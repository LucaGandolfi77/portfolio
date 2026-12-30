import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { EXERCISES, EXERCISE_DATASET, EXERCISE_MAP, filterExercises, exerciseById, stepsFor } from '../js/exercises.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel));
const text = (rel) => read(rel).toString('utf8');

function gifSize(buffer) {
  const sig = buffer.subarray(0, 6).toString('ascii');
  assert.ok(sig === 'GIF87a' || sig === 'GIF89a', 'GIF signature');
  return { width: buffer.readUInt16LE(6), height: buffer.readUInt16LE(8) };
}

function jpegSize(buffer) {
  assert.equal(buffer[0], 0xff);
  assert.equal(buffer[1], 0xd8);
  let i = 2;
  while (i < buffer.length) {
    if (buffer[i] !== 0xff) { i += 1; continue; }
    const marker = buffer[i + 1];
    if (marker === 0xd8 || marker === 0xd9) { i += 2; continue; }
    const length = buffer.readUInt16BE(i + 2);
    if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
      return { width: buffer.readUInt16BE(i + 7), height: buffer.readUInt16BE(i + 5) };
    }
    i += 2 + length;
  }
  throw new Error('no SOF marker');
}

test('dataset curato: 30 esercizi, 6 per categoria, metadati IT/EN', () => {
  assert.equal(EXERCISES.length, 30);
  const counts = {};
  for (const ex of EXERCISES) counts[ex.category] = (counts[ex.category] || 0) + 1;
  assert.deepEqual(counts, { chest: 6, legs: 6, core: 6, back: 6, cardio: 6 });
  assert.equal(new Set(EXERCISES.map((e) => e.id)).size, 30);
  assert.equal(EXERCISE_MAP.size, 30);
  assert.equal(exerciseById('0662').name, 'Push-up');
  assert.equal(exerciseById('nope'), null);
  for (const ex of EXERCISES) {
    assert.ok(ex.name && ex.datasetName && ex.target && ex.equipment, ex.id);
    assert.equal(ex.attribution, '© Gym visual — https://gymvisual.com/');
    assert.ok(ex.steps.en.length >= 2, `${ex.id} EN steps`);
    assert.ok(ex.steps.it.length >= 2, `${ex.id} IT steps`);
    assert.ok(ex.instructions.en.length > 20 && ex.instructions.it.length > 20, `${ex.id} instructions`);
    assert.ok(ex.sourceUrl.includes('hasaneyldrm/exercises-dataset'), `${ex.id} source`);
    assert.ok(ex.gif.startsWith('assets/exercises/gifs/'));
    assert.ok(ex.thumb.startsWith('assets/exercises/thumbs/'));
  }
  assert.equal(EXERCISE_DATASET.commit, '7455efae41b330c265e7cd4b78dfa848e7ce5ebd');
  assert.equal(stepsFor(exerciseById('0662'), 'it').length, exerciseById('0662').steps.it.length);
  assert.equal(stepsFor(exerciseById('0662'), 'fr').length, exerciseById('0662').steps.en.length);
});

test('media locale: GIF e JPG 180×180, integri e con hash verificato', () => {
  let total = 0;
  for (const ex of EXERCISES) {
    const gif = read(ex.gif);
    const jpg = read(ex.thumb);
    assert.deepEqual(gifSize(gif), { width: 180, height: 180 }, `${ex.id} GIF size`);
    assert.deepEqual(jpegSize(jpg), { width: 180, height: 180 }, `${ex.id} JPG size`);
    assert.equal(crypto.createHash('sha256').update(gif).digest('hex'), ex.sha256.gif, `${ex.id} gif hash`);
    assert.equal(crypto.createHash('sha256').update(jpg).digest('hex'), ex.sha256.thumb, `${ex.id} jpg hash`);
    assert.ok(gif.length > 10 * 1024 && gif.length < 300 * 1024, `${ex.id} gif size ${gif.length}`);
    assert.ok(jpg.length > 2 * 1024 && jpg.length < 60 * 1024, `${ex.id} jpg size ${jpg.length}`);
    total += gif.length + jpg.length;
  }
  assert.ok(total < 5 * 1024 * 1024, `media total ${total}`);
});

test('exercises.json e modulo JS sono allineati', () => {
  const payload = JSON.parse(text('assets/exercises/exercises.json'));
  assert.equal(payload.exercises.length, EXERCISES.length);
  assert.equal(payload.commit, EXERCISE_DATASET.commit);
  assert.equal(payload.mediaAttribution, '© Gym visual — https://gymvisual.com/');
  assert.match(payload.license, /MIT/);
  assert.match(payload.license, /Gym visual/);
  assert.deepEqual(payload.exercises.map((e) => e.id), EXERCISES.map((e) => e.id));
  assert.deepEqual(payload.exercises.map((e) => e.name), EXERCISES.map((e) => e.name));
  assert.deepEqual(payload.exercises.map((e) => e.sha256), EXERCISES.map((e) => e.sha256));
  assert.match(text('assets/exercises/NOTICE.md'), /© Gym visual — https:\/\/gymvisual\.com\//);
  assert.match(text('assets/exercises/NOTICE.md'), /180×180/);
  assert.match(text('assets/exercises/LICENSE-dataset.txt'), /MIT License/);
  assert.match(text('assets/exercises/SOURCES.md'), /Gym visual/);
  assert.match(text('assets/exercises/SOURCES.md'), /7455efae41b330c265e7cd4b78dfa848e7ce5ebd/);
});

test('filtri per categoria e ricerca testuale', () => {
  assert.equal(filterExercises({ category: 'all' }).length, 30);
  assert.equal(filterExercises({ category: 'chest' }).length, 6);
  assert.ok(filterExercises({ category: 'chest' }).every((e) => e.category === 'chest'));
  assert.equal(filterExercises({ category: 'core', query: 'plank' }).length, 2);
  assert.ok(filterExercises({ query: 'push' }).length >= 6);
  assert.equal(filterExercises({ query: 'zzzz' }).length, 0);
  assert.ok(filterExercises({ query: 'BURPEE' }).some((e) => e.id === '1160'));
  assert.ok(filterExercises({ query: 'glutes' }).some((e) => e.id === '3013'));
});

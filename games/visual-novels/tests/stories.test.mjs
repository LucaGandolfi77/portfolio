import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { STORIES, STORY_BY_ID } from '../js/stories/index.js';
import { tr } from '../js/engine.js';
import { SCENE_CONFIG } from '../js/stage-config.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DIR = path.resolve(HERE, '..');
const read = (rel) => fs.readFileSync(path.join(DIR, rel), 'utf8');

function glbJson(rel) {
  const buf = fs.readFileSync(path.join(DIR, rel));
  assert.equal(buf.toString('utf8', 0, 4), 'glTF', 'not a GLB: ' + rel);
  const length = buf.readUInt32LE(12);
  assert.equal(buf.readUInt32LE(16), 0x4e4f534a, 'missing JSON chunk in ' + rel);
  return JSON.parse(buf.subarray(20, 20 + length).toString('utf8'));
}

function pngSize(file) {
  const buf = fs.readFileSync(file);
  assert.equal(buf.toString('hex', 0, 8), '89504e470d0a1a0a');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

test('every story has bilingual metadata, cover, scenes and distinct ordering', () => {
  const orders = new Set();
  for (const story of STORIES) {
    assert.ok(story.order && !orders.has(story.order), story.id + ' order unique');
    orders.add(story.order);
    for (const key of ['title', 'subtitle', 'blurb', 'kind', 'duration']) {
      assert.equal(typeof story[key].it, 'string', story.id + '.' + key + '.it');
      assert.equal(typeof story[key].en, 'string', story.id + '.' + key + '.en');
      assert.ok(story[key].it.trim().length > 0 && story[key].en.trim().length > 0, story.id + '.' + key);
    }
    assert.ok(fs.existsSync(path.join(DIR, story.cover)), 'cover exists: ' + story.cover);
    const size = pngSize(path.join(DIR, story.cover));
    assert.deepEqual(size, { width: 960, height: 600 }, 'cover size: ' + story.cover);
    for (const scene of story.scenes) {
      assert.ok(SCENE_CONFIG[scene], story.id + ' scene config missing: ' + scene);
      const model = SCENE_CONFIG[scene].model;
      assert.ok(fs.existsSync(path.join(DIR, 'models', 'sets', model + '.glb')), 'set GLB missing: ' + model);
    }
  }
});

test('every story keeps a clean, original, local text (no placeholders, remote URLs or emoji names)', () => {
  for (const story of STORIES) {
    const json = JSON.stringify(story);
    assert.doesNotMatch(json, /https?:\/\//, story.id + ' must not contain remote URLs');
    assert.doesNotMatch(json, /placehold\.co|TODO|FIXME/i, story.id + ' placeholders');
    for (const [id, character] of Object.entries(story.characters)) {
      assert.doesNotMatch(character.name.it + character.name.en, /\p{Extended_Pictographic}/u, story.id + ' character name emoji: ' + id);
      assert.ok(character.color && /^#[0-9a-f]{6}$/i.test(character.color), story.id + ' character color: ' + id);
    }
    for (const [id, memory] of Object.entries(story.memories)) {
      assert.ok(tr(memory.title, 'it') && tr(memory.title, 'en'), story.id + ' memory title ' + id);
      assert.ok(tr(memory.text, 'it') && tr(memory.text, 'en'), story.id + ' memory text ' + id);
    }
    for (const [id, ending] of Object.entries(story.endings)) {
      assert.ok(tr(ending.title, 'it') && tr(ending.title, 'en'), story.id + ' ending title ' + id);
      assert.ok(tr(ending.text, 'it').length > 80 && tr(ending.text, 'en').length > 80, story.id + ' ending text ' + id);
    }
  }
});

test('stage config covers all scenes, sets and named animation nodes exist in GLBs', () => {
  for (const [sceneId, conf] of Object.entries(SCENE_CONFIG)) {
    const glb = path.join(DIR, 'models', 'sets', conf.model + '.glb');
    assert.ok(fs.existsSync(glb), 'missing set file for ' + sceneId + ': ' + conf.model);
    const json = glbJson(path.join('models', 'sets', conf.model + '.glb'));
    const names = new Set((json.nodes || []).map((node) => node.name).filter(Boolean));
    for (const spec of conf.spin || []) assert.ok(names.has(spec.name), `${conf.model} is missing spin node ${spec.name}`);
    for (const spec of conf.oscillate || []) assert.ok(names.has(spec.name), `${conf.model} is missing oscillate node ${spec.name}`);
    if (conf.pulse) assert.ok(names.has(conf.pulse.name), `${conf.model} is missing pulse node ${conf.pulse.name}`);
    if (conf.floatPrefix) {
      assert.ok([...names].some((name) => name.startsWith(conf.floatPrefix)), `${conf.model} is missing ${conf.floatPrefix}* nodes`);
    }
  }
  const usedScenes = new Set(STORIES.flatMap((story) => story.scenes));
  for (const scene of usedScenes) assert.ok(SCENE_CONFIG[scene], 'story scene without config: ' + scene);
});

test('every shown character has a cast GLB with the animation hierarchy', () => {
  const shown = new Set();
  for (const story of STORIES) {
    for (const block of Object.values(story.labels)) {
      for (const node of block) {
        if (node && node.show) (Array.isArray(node.show) ? node.show : [node.show]).forEach((id) => shown.add(id));
      }
    }
  }
  for (const id of shown) {
    const file = path.join(DIR, 'models', 'cast', `${id}.glb`);
    assert.ok(fs.existsSync(file), 'missing cast model for shown character ' + id);
    const json = glbJson(path.join('models', 'cast', `${id}.glb`));
    const names = new Set((json.nodes || []).map((node) => node.name).filter(Boolean));
    for (const required of ['Root', 'Body', 'HeadPivot', 'ArmLPivot', 'ArmRPivot']) {
      assert.ok(names.has(required), `${id}.glb missing node ${required}`);
    }
  }
  // Character ids without a model are voice-only and must never be shown on stage.
  const voiceOnly = STORIES.flatMap((story) => Object.keys(story.characters))
    .filter((id) => !fs.existsSync(path.join(DIR, 'models', 'cast', `${id}.glb`)));
  for (const id of voiceOnly) assert.equal(shown.has(id), false, 'voice-only character is shown: ' + id);
});

test('Blender assets stay within a mobile-friendly budget', () => {
  const sets = fs.readdirSync(path.join(DIR, 'models', 'sets')).filter((f) => f.endsWith('.glb'));
  const cast = fs.readdirSync(path.join(DIR, 'models', 'cast')).filter((f) => f.endsWith('.glb'));
  assert.equal(sets.length, 21);
  assert.equal(cast.length, 23);
  let setBytes = 0;
  let castBytes = 0;
  for (const file of sets) {
    const size = fs.statSync(path.join(DIR, 'models', 'sets', file)).size;
    setBytes += size;
    assert.ok(size < 320 * 1024, 'set too heavy: ' + file + ' ' + size);
  }
  for (const file of cast) {
    const size = fs.statSync(path.join(DIR, 'models', 'cast', file)).size;
    castBytes += size;
    assert.ok(size < 100 * 1024, 'cast too heavy: ' + file + ' ' + size);
  }
  assert.ok(setBytes < 4 * 1024 * 1024, 'sets budget exceeded: ' + setBytes);
  assert.ok(castBytes < 2.5 * 1024 * 1024, 'cast budget exceeded: ' + castBytes);
  const covers = fs.readdirSync(path.join(DIR, 'covers')).filter((f) => f.endsWith('.png'));
  assert.equal(covers.length, 5);
  const coversBytes = covers.reduce((sum, file) => sum + fs.statSync(path.join(DIR, 'covers', file)).size, 0);
  assert.ok(coversBytes < 4 * 1024 * 1024, 'covers budget exceeded: ' + coversBytes);
  for (const font of ['fonts/cormorant-garamond-latin.woff2', 'fonts/inter-latin.woff2', 'fonts/OFL-Cormorant-Garamond.txt', 'fonts/OFL-Inter.txt']) {
    assert.ok(fs.existsSync(path.join(DIR, font)), 'missing font asset: ' + font);
  }
});

test('story-specific beats, choices and tone are present', () => {
  const fidenza = STORY_BY_ID.fidenza;
  assert.equal(fidenza.labels.fine_uscita.at(-1).ending, 'uscita');
  assert.ok(Object.keys(fidenza.labels).includes('giro'));
  assert.ok(Object.keys(STORY_BY_ID.aitale.endings).includes('awakening'));
  assert.ok(Object.keys(STORY_BY_ID.proust.endings).includes('cattleya'));
  assert.ok(Object.keys(STORY_BY_ID.karamazov.endings).includes('deserto'));
  assert.ok(Object.keys(STORY_BY_ID.luca.endings).includes('accordo'));
  for (const story of STORIES) {
    const counts = Object.values(story.endings).length;
    assert.equal(counts, 3, story.id + ' has three endings');
  }
  // Proust previously had a broken jump; the flow must now reach Swann's story from both tea choices.
  const proust = STORY_BY_ID.proust;
  for (const label of ['swann_parigi', 'swann_amore']) assert.ok(proust.labels[label], label);
  assert.ok(proust.labels.swann_parigi.at(-1).goto === 'salone');
  assert.ok(proust.labels.swann_amore.at(-1).goto === 'salone');
});

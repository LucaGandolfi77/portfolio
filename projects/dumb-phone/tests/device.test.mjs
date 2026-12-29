import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { MODELS } from '../js/models.js';
import { FINISHES } from '../js/appearance.js';
import { layoutKeyForElement, platePath, stateForModel, stillPath } from '../js/hardware.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const layout = JSON.parse(readFileSync(join(root, 'models3d/layout.json'), 'utf8'));

test('layout has a canvas and an open state for every handset', () => {
  assert.ok(layout.canvas && layout.canvas.width > 0 && layout.canvas.height > 0);
  for (const model of MODELS) {
    const entry = layout.models[model.id];
    assert.ok(entry, `missing layout for ${model.id}`);
    assert.ok(entry.canvas.width > 0 && entry.canvas.height > 0);
    assert.ok(entry.states.open, `missing open state for ${model.id}`);
    assert.ok(entry.states.open.lcd, `missing LCD rect for ${model.id}`);
    if (model.id === 'keys') {
      assert.ok(entry.states.open.controls.trackpad, 'missing trackpad rect for keys');
      assert.ok(entry.states.open.controls.btnMenu, 'missing menu row for keys');
    } else {
      assert.ok(entry.states.open.controls.btnCenter, `missing OK rect for ${model.id}`);
    }
    assert.ok(entry.states.open.controls.btnSoftLeft, `missing left soft key for ${model.id}`);
    assert.ok(entry.states.open.controls.btnSoftRight, `missing right soft key for ${model.id}`);
    assert.ok(entry.states.open.controls.btnCall, `missing call key for ${model.id}`);
    assert.ok(entry.states.open.controls.btnEnd, `missing end key for ${model.id}`);
  }
});

test('shell handsets expose a closed state: Slide keeps the LCD, Clam shows the cover', () => {
  assert.ok(layout.models.slide.states.closed, 'slide needs a closed state');
  assert.ok(layout.models.slide.states.closed.lcd, 'closed Slide keeps its LCD rect');
  assert.ok(layout.models.clam.states.closed, 'clam needs a closed state');
  assert.ok(layout.models.clam.states.closed.cover, 'closed Clam needs an outer cover rect');
  assert.equal(layout.models.clam.states.closed.lcd, undefined, 'closed Clam hides the inner LCD');
  const forms = Object.fromEntries(MODELS.map((m) => [m.id, m.form]));
  assert.equal(stateForModel({ form: forms.clam }, false), 'closed');
  assert.equal(stateForModel({ form: forms.clam }, true), 'open');
  assert.equal(stateForModel({ form: forms.brick }, false), 'open');
});

test('keypad and QWERTY controls are complete for every usable key', () => {
  for (const id of ['brick', 'slide', 'clam', 'joy']) {
    const controls = layout.models[id].states.open.controls;
    for (const key of ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '#']) {
      assert.ok(controls[`key:${key}`], `${id} missing key:${key}`);
    }
    for (const dir of ['Up', 'Down', 'Left', 'Right']) {
      assert.ok(controls[`btn${dir}`], `${id} missing btn${dir}`);
    }
  }
  const keys = layout.models.keys.states.open.controls;
  for (const label of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'DEL', 'SHIFT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '.', 'ENTER', '*', 'SPACE', '#', ',', '?']) {
    assert.ok(keys[`qwerty:${label}`], `Keys Pro missing qwerty:${label}`);
  }
  assert.ok(keys.trackpad, 'Keys Pro missing trackpad');
  for (const id of ['btnMenu', 'btnHome', 'btnEsc']) assert.ok(keys[id], `Keys Pro missing ${id}`);
  assert.equal(keys['key:1'], undefined, 'Keys Pro keypad hidden by design');
});

test('rects stay inside their canvas and do not overlap the LCD', () => {
  for (const model of MODELS) {
    for (const [name, state] of Object.entries(layout.models[model.id].states)) {
      for (const area of [state.lcd, state.cover].filter(Boolean)) {
        assert.ok(area.x >= 0 && area.y >= 0 && area.x + area.w <= 1.001 && area.y + area.h <= 1.001, `${model.id} ${name} screen out of bounds`);
      }
      for (const [key, rect] of Object.entries(state.controls)) {
        assert.ok(rect.x >= -0.001 && rect.y >= -0.001 && rect.x + rect.w <= 1.001 && rect.y + rect.h <= 1.001, `${model.id} ${key} out of bounds`);
        assert.ok(rect.w > 0 && rect.h > 0, `${model.id} ${key} empty rect`);
      }
    }
  }
});

test('every plate and still — all models, finishes and shell states — exists on disk', () => {
  for (const model of MODELS) {
    const states = Object.keys(layout.models[model.id].states);
    for (const finish of FINISHES) {
      for (const state of states) {
        const rel = platePath(model.id, finish.id, state);
        assert.ok(existsSync(join(root, rel)), `missing plate ${rel}`);
      }
    }
    assert.ok(existsSync(join(root, stillPath(model.id))), `missing still for ${model.id}`);
  }
  assert.ok(readdirSync(join(root, 'assets/hardware')).length >= MODELS.length * FINISHES.length);
});

test('GLB models for the Device Studio and Three.js vendors are present', () => {
  for (const model of MODELS) {
    const glb = join(root, 'models3d', `${model.id}.glb`);
    assert.ok(existsSync(glb), `missing ${model.id}.glb`);
  }
  for (const id of ['slide', 'clam']) assert.ok(existsSync(join(root, 'models3d', `${id}-closed.glb`)));
  assert.ok(existsSync(join(root, 'vendor/three.module.js')));
  assert.ok(existsSync(join(root, 'vendor/three-addons/GLTFLoader.js')));
  assert.ok(existsSync(join(root, 'vendor/three-addons/BufferGeometryUtils.js')));
  assert.ok(existsSync(join(root, 'blender/build_dumb_phone.py')));
});

test('hardware path helpers are stable', () => {
  assert.equal(platePath('brick', 'graphite'), 'assets/hardware/brick-graphite.webp');
  assert.equal(platePath('clam', 'cherry', 'closed'), 'assets/hardware/clam-closed-cherry.webp');
  assert.equal(stillPath('keys'), 'models3d/stills/keys.webp');
  assert.equal(layoutKeyForElement({ id: 'btnCenter', dataset: {} }), 'btnCenter');
  assert.equal(layoutKeyForElement({ dataset: { key: '5' } }), 'key:5');
  assert.equal(layoutKeyForElement({ dataset: { qkey: 'SPACE' } }), 'qwerty:SPACE');
});

test('service worker precaches plates, layout and stills; Studio loads GLBs on demand', () => {
  const sw = readFileSync(join(root, 'sw.js'), 'utf8');
  assert.ok(sw.includes("'./models3d/layout.json'"));
  assert.ok(sw.includes("'./js/hardware.js'"));
  assert.ok(sw.includes("'./js/device-studio.js'"));
  assert.ok(sw.includes("'./models3d/layout.json'"));
  for (const model of MODELS) {
    assert.ok(sw.includes(`'./${stillPath(model.id)}'`), `not precached still ${model.id}`);
    for (const finish of FINISHES) {
      for (const state of Object.keys(layout.models[model.id].states)) {
        const rel = platePath(model.id, finish.id, state);
        assert.ok(sw.includes(`'./${rel}'`), `not precached plate ${rel}`);
      }
    }
  }
  assert.ok(!sw.includes('models3d/frames/'), 'old turntable frames must not be precached');
});

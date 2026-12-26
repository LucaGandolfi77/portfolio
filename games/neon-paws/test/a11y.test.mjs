import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT, ACTIONS, sanitize, rebind, actionOf, label } from '../js/keymap.js';
import { createGovernor, defaultReduce, isSoftware, softwareGL } from '../js/perf.js';

test('keymap: defaults cover every action and never share a key', () => {
  const all = ACTIONS.flatMap((a) => DEFAULT[a]); assert.equal(new Set(all).size, all.length);
  assert.equal(actionOf(DEFAULT, 'Space'), 'jump'); assert.equal(actionOf(DEFAULT, 'KeyM'), 'meow'); assert.equal(actionOf(DEFAULT, 'KeyZ'), null);
});
test('keymap: rebind moves the main key, keeps the extras and does not touch the original', () => {
  const m = rebind(DEFAULT, 'jump', 'KeyJ'); assert.deepEqual(m.jump, ['KeyJ']); assert.deepEqual(DEFAULT.jump, ['Space']);
  const m2 = rebind(DEFAULT, 'meow', 'KeyZ'); assert.deepEqual(m2.meow, ['KeyZ', 'KeyM']);
});
test('keymap: a key used by another action is swapped, not duplicated', () => {
  const m = rebind(DEFAULT, 'jump', 'KeyE'); assert.deepEqual(m.jump, ['KeyE']); assert.deepEqual(m.act, ['Space']);
  const all = ACTIONS.flatMap((a) => m[a]); assert.equal(new Set(all).size, all.length);
  assert.deepEqual(rebind(DEFAULT, 'meow', 'KeyM').meow, ['KeyM', 'KeyQ']);
});
test('keymap: movement keys and unknown actions are refused', () => {
  for (const c of ['KeyW', 'ArrowLeft', 'ShiftLeft', 'Enter']) assert.equal(rebind(DEFAULT, 'jump', c), null);
  assert.equal(rebind(DEFAULT, 'fly', 'KeyJ'), null);
});
test('keymap: sanitize repairs bad or conflicting stored data', () => {
  assert.deepEqual(sanitize(null), DEFAULT); assert.deepEqual(sanitize({ jump: 'x' }), DEFAULT);
  assert.deepEqual(sanitize({ jump: ['KeyW'] }), DEFAULT);
  assert.deepEqual(sanitize({ ...DEFAULT, jump: ['KeyE'] }), DEFAULT);           // duplicates -> defaults
  assert.deepEqual(sanitize({ jump: ['KeyJ'] }).jump, ['KeyJ']);
  assert.equal(label('KeyJ'), 'J'); assert.equal(label('Space'), 'Space'); assert.equal(label('Escape'), 'Esc');
});
test('governor: sustained slow frames step quality down one level at a time, never up', () => {
  const g = createGovernor({ target: 50, window: 1, strikes: 3 }); let q = 'high'; const log = [];
  for (let i = 0; i < 400; i++) { const nq = g.frame(1 / 25, q); if (nq) { q = nq; log.push(nq); } }
  assert.deepEqual(log, ['medium', 'low']); assert.equal(q, 'low');
  for (let i = 0; i < 400; i++) assert.equal(g.frame(1 / 25, 'low'), null);       // nothing below low
});
test('governor: a healthy device keeps its quality, a single stall or short dip is ignored', () => {
  const g = createGovernor({ target: 50, window: 1, strikes: 3 });
  for (let i = 0; i < 600; i++) assert.equal(g.frame(1 / 60, 'high'), null);
  for (let i = 0; i < 100; i++) g.frame(0.5, 'high');                              // stalls are discarded
  for (let i = 0; i < 40; i++) assert.equal(g.frame(1 / 25, 'high'), null);        // one slow window is not enough
  for (let i = 0; i < 120; i++) g.frame(1 / 60, 'high');                           // recovery resets the strikes
  for (let i = 0; i < 40; i++) assert.equal(g.frame(1 / 25, 'high'), null);
});
test('a browser that draws with the processor is recognised, a graphics chip is not', () => {
  for (const n of ['ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)', 'llvmpipe (LLVM 15.0.7, 256 bits)', 'ANGLE (Microsoft, Microsoft Basic Render Driver Direct3D11)', 'Apple Software Renderer']) assert.equal(isSoftware(n), true, n);
  for (const n of ['Apple GPU', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M1, Unspecified Version)', 'Adreno (TM) 640', 'Mali-G78', 'WebKit WebGL', '', null]) assert.equal(isSoftware(n), false, String(n));
  assert.equal(softwareGL(() => null), false);                                     // no WebGL to ask: the usual choice
});
test('reduce motion follows the system preference when asked', () => {
  assert.equal(defaultReduce(() => ({ matches: true })), true); assert.equal(defaultReduce(() => ({ matches: false })), false); assert.equal(defaultReduce(null), false);
});

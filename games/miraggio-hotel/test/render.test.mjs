import test from 'node:test';
import assert from 'node:assert/strict';
import { depthSort, rectOfProp, rectOfPoint, toScreen, toGrid, tileAt } from '../js/render/iso.js';

const names = (list) => list.map((x) => x.name);
const prop = (name, c, r, foot, dir = 0, layer = 1) => ({ name, rect: rectOfProp({ c, r, dir }, foot), layer });
const char = (name, c, r) => ({ name, rect: rectOfPoint(c + 0.5, r + 0.5) });

test('grid and screen round-trip', () => {
  const [x, y] = toScreen(3, 2);
  assert.deepEqual([x, y], [56, 140]);
  assert.deepEqual(toGrid(x, y), [3, 2]);
  assert.deepEqual(tileAt(...toScreen(3.5, 2.5)), [3, 2]);
});

test('a character beside the long bar is drawn on the correct side', () => {
  const bar = prop('bar', 1, 0, [3, 1]);           // c 1..3, r 0
  const front = char('front', 2, 1);               // in front of the bar (r larger)
  const end = char('end', 4, 0);                   // past its right end
  const back = char('back', 0, 0);                 // past its left end, still behind along c
  assert.deepEqual(names(depthSort([front, end, bar, back])), ['back', 'bar', 'front', 'end']);
});

test('the 2x2 bed: someone at its foot is in front, someone behind its left side is behind', () => {
  const bed = prop('bed', 0, 0, [2, 2]);
  assert.deepEqual(names(depthSort([char('foot', 1, 2), bed])), ['bed', 'foot']);
  assert.deepEqual(names(depthSort([char('right', 2, 0), bed])), ['bed', 'right']);
  const bed2 = prop('bed2', 2, 2, [2, 2]);
  assert.deepEqual(names(depthSort([bed2, char('nw', 1, 3)])), ['nw', 'bed2']);
});

test('sofa turned (dir 1) and a person sitting on it draws after it; rugs always first', () => {
  const sofa = prop('sofa', 0, 4, [2, 1], 1);      // c 0, r 4..5
  const rug = prop('rug', 1, 4, [2, 2], 0, 0);
  const sitter = char('sitter', 0, 4);
  const walker = char('walker', 1, 5);
  assert.deepEqual(names(depthSort([walker, sitter, sofa, rug])), ['rug', 'sofa', 'sitter', 'walker']);
});

test('a row of props and people stays stable', () => {
  const items = [];
  for (let c = 0; c < 6; c++) items.push(prop('p' + c, c, 3 - (c % 3), [1, 1]), char('k' + c, c, 5));
  const out = names(depthSort(items));
  for (let c = 0; c < 6; c++) assert.ok(out.indexOf('p' + c) < out.indexOf('k' + c), 'prop ' + c + ' behind person');
});

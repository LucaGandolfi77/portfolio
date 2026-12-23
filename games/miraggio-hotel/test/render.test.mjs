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

test('camera: follows the player, never shows past the landscape, same feel at any frame rate', async () => {
  const { Camera, zoomFor, targetFor, edgePoint } = await import('../js/render/camera.js');
  const { ROOMS } = await import('../js/content/rooms.js');
  const { readFileSync } = await import('node:fs');
  const metas = JSON.parse(readFileSync(new URL('../assets/v2/rooms/rooms.json', import.meta.url)));
  const insets = { top: 70, bottom: 96 };
  for (const [vw, vh] of [[375, 667], [390, 844], [768, 1024], [1280, 800], [1920, 1080], [2560, 1300]]) {
    for (const [id, m] of Object.entries(metas)) {
      const room = { ...m, outdoor: !!ROOMS[id].outdoor };
      const z = zoomFor(room, vw, vh), s = z / 2;
      const [W, H] = ROOMS[id].size;
      for (const [c, r] of [[0.5, 0.5], [W - 0.5, 0.5], [0.5, H - 0.5], [W - 0.5, H - 0.5], [W / 2, H / 2]]) {
        const [gx, gy] = toScreen(c, r);
        const fx = m.ox + gx, fy = m.oy + gy;
        const t = targetFor(room, z, vw, vh, insets, fx, fy);
        const x = t.x + fx * s, y = t.y + fy * s;
        assert.ok(x > 20 && x < vw - 20, `${id} ${vw}: player x ${x}`);
        assert.ok(y > insets.top + 30 && y < vh - insets.bottom + 1, `${id} ${vw}x${vh}: player y ${y}`);
        if (room.outdoor) assert.ok(t.x <= 0.01 && t.y <= 0.01 && t.x + m.w * s >= vw - 0.01 && t.y + m.h * s >= vh - 0.01, `${id} ${vw}: gap beyond the landscape`);
      }
    }
  }
  // stesso movimento a 30 e 120 fps
  const run = (fps) => {
    const cam = new Camera(); cam.z = 1.3;
    const room = { w: 2300, h: 1660, outdoor: true };
    const view = { vw: 390, vh: 844, insets };
    cam.update(room, view, [900, 800], 0, { snap: true });
    for (let i = 0; i < fps; i++) cam.update(room, view, [900 + 300 * (i + 1) / fps, 800], 1 / fps, { moving: true });
    return cam.x;
  };
  assert.ok(Math.abs(run(30) - run(120)) < 8);
  // guardare in giro e tornare camminando
  const cam = new Camera(); cam.z = 1.3;
  const room = { w: 2300, h: 1660, outdoor: true }, view = { vw: 390, vh: 844, insets };
  cam.update(room, view, [1100, 800], 0, { snap: true });
  const home = cam.x;
  cam.drag(120, 0); cam.update(room, view, [1100, 800], 0.016, { dragging: true });
  assert.ok(cam.x > home + 100);
  for (let i = 0; i < 240; i++) cam.update(room, view, [1100, 800], 0.016, { moving: true });
  assert.ok(Math.abs(cam.x - home) < 2);
  // al bordo del paesaggio il trascinamento risponde subito, senza zona morta
  cam.reset(); cam.update(room, view, [2290, 800], 0, { snap: true });
  const edge = cam.x;
  cam.drag(80, 0); cam.update(room, view, [2290, 800], 0.016, { dragging: true });
  assert.ok(Math.abs(cam.x - edge - 80) < 1);
  assert.equal(edgePoint(50, 50, { x0: 0, y0: 0, x1: 100, y1: 100 }), null);
  assert.equal(edgePoint(300, 50, { x0: 0, y0: 0, x1: 100, y1: 100 }).x, 100);
});

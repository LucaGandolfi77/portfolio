import test from 'node:test';
import assert from 'node:assert/strict';

import { createEmptyProject } from '../src/core/schema.js';
import {
  addRectRoomWalls,
  addWallWithSplits,
  buildNodeMap,
  snapItemToWall,
  snapPoint,
  wallLength
} from '../src/core/geometry.js';
import { detectRooms } from '../src/core/rooms.js';

test('single rectangular room is detected with accurate gross and net area', () => {
  const proj = createEmptyProject('Test');
  const lvl = proj.levels[0];
  addRectRoomWalls(lvl, 0, 0, 5000, 4000, { thicknessMm: 200 });
  const rooms = detectRooms(lvl);

  assert.equal(rooms.length, 1);
  assert.equal(rooms[0].grossAreaSqm, 20);
  // Perimeter = 18m, half thickness = 0.1m -> wall half area = 1.8m² -> net ~ 18.2m²
  assert.ok(rooms[0].areaSqm > 17.8 && rooms[0].areaSqm < 18.6, `Unexpected net area: ${rooms[0].areaSqm}`);
  assert.equal(rooms[0].perimeterM, 18);
});

test('T-junction wall splits existing wall and detects two adjacent rooms', () => {
  const proj = createEmptyProject('Two Rooms');
  const lvl = proj.levels[0];
  addRectRoomWalls(lvl, 0, 0, 8000, 4000, { thicknessMm: 200 });
  // Vertical partition splitting the 8x4 box into 5x4 and 3x4
  addWallWithSplits(lvl, 5000, 0, 5000, 4000, { thicknessMm: 140 });
  const rooms = detectRooms(lvl);

  assert.equal(rooms.length, 2);
  const areas = rooms.map((r) => r.grossAreaSqm).sort((a, b) => a - b);
  assert.deepEqual(areas, [12, 20]);
});

test('X-junction crossing walls split cleanly into four quadrants', () => {
  const proj = createEmptyProject('Four Quadrants');
  const lvl = proj.levels[0];
  addRectRoomWalls(lvl, 0, 0, 6000, 6000, { thicknessMm: 180 });
  addWallWithSplits(lvl, 3000, 0, 3000, 6000, { thicknessMm: 120 });
  addWallWithSplits(lvl, 0, 3000, 6000, 3000, { thicknessMm: 120 });
  const rooms = detectRooms(lvl);

  assert.equal(rooms.length, 4);
  for (const r of rooms) {
    assert.equal(r.grossAreaSqm, 9);
  }
});

test('room metadata persists when another wall is added elsewhere', () => {
  const proj = createEmptyProject('Preserve Meta');
  const lvl = proj.levels[0];
  addRectRoomWalls(lvl, 0, 0, 4000, 4000, { thicknessMm: 200 });
  detectRooms(lvl);
  lvl.rooms[0].name = 'Salotto Principale';
  lvl.rooms[0].floorMaterial = 'marble_carrara';

  // Attach second room to the right
  addRectRoomWalls(lvl, 4000, 0, 7500, 4000, { thicknessMm: 200 });
  detectRooms(lvl);

  assert.equal(lvl.rooms.length, 2);
  const kept = lvl.rooms.find((r) => r.name === 'Salotto Principale');
  assert.ok(kept, 'Original room name should be preserved');
  assert.equal(kept.floorMaterial, 'marble_carrara');
});

test('dangling interior partition wall does not break surrounding room detection', () => {
  const proj = createEmptyProject('Spur Wall');
  const lvl = proj.levels[0];
  addRectRoomWalls(lvl, 0, 0, 6000, 4000, { thicknessMm: 200 });
  // Half-length open partition sticking inside the room
  addWallWithSplits(lvl, 3000, 0, 3000, 2000, { thicknessMm: 120 });
  const rooms = detectRooms(lvl);

  assert.equal(rooms.length, 1);
  assert.equal(rooms[0].grossAreaSqm, 24);
});

test('magnetic snap catches nearby nodes, walls and orthogonal angles', () => {
  const proj = createEmptyProject('Snap');
  const lvl = proj.levels[0];
  addWallWithSplits(lvl, 0, 0, 4000, 0, { thicknessMm: 200 });

  const nearNode = snapPoint(4060, 40, lvl, { snapEnabled: true });
  assert.equal(nearNode.x, 4000);
  assert.equal(nearNode.y, 0);
  assert.ok(nearNode.snappedNodeId);

  const nearWall = snapPoint(2000, 70, lvl, { snapEnabled: true });
  assert.equal(nearWall.y, 0);
  assert.ok(nearWall.snappedWallId);

  const itemSnap = snapItemToWall(2000, 620, 900, lvl, 260);
  assert.ok(itemSnap, 'Item should snap flush against wall');
  assert.equal(itemSnap.rotationDeg, 0);
});

test('splitting a wall preserves existing openings on the matching half', () => {
  const proj = createEmptyProject('Opening Split');
  const lvl = proj.levels[0];
  const [wall] = addWallWithSplits(lvl, 0, 0, 6000, 0, { thicknessMm: 200 });
  wall.openings.push({
    id: 'op_test',
    type: 'window_single',
    offsetMm: 600,
    widthMm: 900,
    heightMm: 1300,
    sillHeightMm: 900,
    swing: 'inward_left',
    frameMaterial: 'wood_oak'
  });

  // Add T-junction at x = 3500
  addWallWithSplits(lvl, 3500, 0, 3500, 3000, { thicknessMm: 140 });
  const nm = buildNodeMap(lvl);
  const kept = lvl.walls.flatMap((w) => w.openings).find((o) => o.id === 'op_test');
  assert.ok(kept, 'Window on unaffected half must survive split');
  const host = lvl.walls.find((w) => w.openings.some((o) => o.id === 'op_test'));
  assert.ok(wallLength(host, nm) >= 3400);
});

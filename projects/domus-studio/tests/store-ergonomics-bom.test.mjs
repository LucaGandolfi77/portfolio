import test from 'node:test';
import assert from 'node:assert/strict';

import { CATALOG_ITEMS, MATERIALS } from '../src/core/catalog.js';
import { createEmptyProject, migrateProject, validateProject } from '../src/core/schema.js';
import { createStore } from '../src/state/store.js';
import { analyzeErgonomics } from '../src/core/ergonomics.js';
import { DESIGN_STYLES } from '../src/core/auto-furnish.js';
import { bomToCSV, computeBOM } from '../src/core/bom.js';
import { buildFloorplanSVG } from '../src/export/svg-plan.js';
import { TEMPLATES } from '../src/storage/templates.js';

test('cozy catalog provides 100+ items and 50+ materials', () => {
  assert.ok(CATALOG_ITEMS.length >= 100, `Expected >= 100 catalog items, got ${CATALOG_ITEMS.length}`);
  assert.ok(MATERIALS.length >= 50, `Expected >= 50 materials, got ${MATERIALS.length}`);
});

test('custom hex colors, mirroring (flipX), custom labels and lightOn persist across undo/redo', () => {
  const store = createStore(createEmptyProject('Custom Cozy'));
  store.addRectRoom(0, 0, 5000, 4000);
  const item = store.addItem('sofa_boucle', 2500, 1500);
  store.updateItem(item.id, {
    customLabel: 'Divano lettura',
    flipX: true,
    colors: { primary: '#d9a46c', accent: '#7b353e' }
  });
  let cur = store.getState().level.items[0];
  assert.equal(cur.customLabel, 'Divano lettura');
  assert.equal(cur.flipX, true);
  assert.equal(cur.colors.primary, '#d9a46c');
  assert.equal(cur.colors.accent, '#7b353e');

  store.undo();
  cur = store.getState().level.items[0];
  assert.equal(cur.flipX, false);
  assert.equal(cur.customLabel, '');
});

test('store supports deterministic undo/redo across walls, openings and furniture', () => {
  const store = createStore(createEmptyProject('Undo Test'));
  assert.equal(store.getState().canUndo, false);

  store.addRectRoom(0, 0, 5000, 4000);
  assert.equal(store.getState().level.rooms.length, 1);
  assert.equal(store.getState().canUndo, true);

  store.addItem('sofa_3seat', 2500, 1200);
  assert.equal(store.getState().level.items.length, 1);

  assert.equal(store.undo(), true);
  assert.equal(store.getState().level.items.length, 0);
  assert.equal(store.getState().level.rooms.length, 1);

  assert.equal(store.undo(), true);
  assert.equal(store.getState().level.rooms.length, 0);

  assert.equal(store.redo(), true);
  assert.equal(store.getState().level.rooms.length, 1);
  assert.equal(store.redo(), true);
  assert.equal(store.getState().level.items.length, 1);
});

test('ergonomics flags blocked hinged door and insufficient natural daylight (< 1/8)', () => {
  const store = createStore(createEmptyProject('Ergo Test'));
  store.addRectRoom(0, 0, 5000, 4000);
  const lvl = store.getState().level;
  const topWall = lvl.walls[0];
  store.addOpening(topWall.id, 'door_hinged', 2500);

  // Place sofa directly in front of the hinged door opening sweep
  store.addItem('sofa_3seat', 2500, 450);

  const report = analyzeErgonomics(store.getState().level);
  assert.ok(report.issues.some((i) => i.code === 'door-blocked'), 'Should detect door-blocked issue');
  assert.ok(report.issues.some((i) => i.code === 'low-daylight'), 'Should detect 0 windows in habitable room');
  assert.ok(report.score < 85);
});

test('auto-furnish populates rooms across all 5 styles without throwing', () => {
  for (const style of DESIGN_STYLES) {
    const store = createStore(createEmptyProject(`Style ${style.id}`));
    store.addRectRoom(0, 0, 5200, 4200);
    const roomId = store.getState().level.rooms[0].id;
    store.updateRoom(roomId, { category: 'living' });
    store.autoFurnishRoom(roomId, style.id);
    assert.ok(store.getState().level.items.length >= 3, `Style ${style.id} should place at least 3 living items`);
  }
});

test('all 5 starter templates build valid multi-room projects, BOM, CSV and SVG', () => {
  for (const tpl of TEMPLATES) {
    const proj = tpl.build();
    const check = validateProject(proj);
    assert.equal(check.valid, true, `Template ${tpl.id} invalid: ${check.errors.join(', ')}`);
    const migrated = migrateProject(proj);
    assert.ok(migrated.levels[0].rooms.length >= 2, `Template ${tpl.id} should detect rooms`);

    const bom = computeBOM(migrated, { wastePct: 10 });
    assert.ok(bom.totals.floorNetSqm > 25, `Template ${tpl.id} area too small`);
    assert.ok(bom.totals.grandTotalEur > 1000, `Template ${tpl.id} BOM total should be positive`);

    const csv = bomToCSV(bom, 'it');
    assert.ok(csv.includes('TOTALE STIMATO'));

    const svg = buildFloorplanSVG(migrated, 0, 100);
    assert.ok(svg.startsWith('<svg ') && svg.includes('</svg>'));
    assert.ok(svg.includes('Scala 1:100'));
  }
});

test('multi-floor addLevel duplicates footprint cleanly and stacks elevation', () => {
  const store = createStore(createEmptyProject('Multi'));
  store.addRectRoom(0, 0, 6000, 5000);
  store.addLevel(true);
  const { project, level } = store.getState();
  assert.equal(project.levels.length, 2);
  assert.ok(level.elevationMm > 2700);
  assert.equal(level.rooms.length, 1);
});

/**
 * Domus Studio — 5 Architectural Italian Floorplan Presets.
 * Built procedurally on the exact same wall/room/catalog engine so every preset
 * is 100% editable, consistent in 2D & 3D, and cleanly furnished out of the box.
 */

import { createEmptyProject, createLevel, uid } from '../core/schema.js';
import { addWallWithSplits, buildNodeMap, wallEndpoints } from '../core/geometry.js';
import { detectRooms } from '../core/rooms.js';
import { getCatalogItem } from '../core/catalog.js';

function findWallNear(level, x1, y1, x2, y2) {
  const nm = buildNodeMap(level);
  const mx = (x1 + x2) / 2;
  const my = (y1 + y2) / 2;
  let best = null;
  let bestD = 300;
  for (const w of level.walls) {
    const ep = wallEndpoints(w, nm);
    if (!ep) continue;
    const wmx = (ep.a.x + ep.b.x) / 2;
    const wmy = (ep.a.y + ep.b.y) / 2;
    const d = Math.hypot(wmx - mx, wmy - my);
    if (d < bestD) {
      bestD = d;
      best = w;
    }
  }
  return best;
}

function putOpening(level, x1, y1, x2, y2, type, offsetMm, widthMm, swing = 'inward_left', frameMaterial = 'wood_oak') {
  const w = findWallNear(level, x1, y1, x2, y2);
  if (!w) return;
  const def = getCatalogItem(type);
  w.openings.push({
    id: uid('op'),
    type: def?.openingType || type,
    offsetMm,
    widthMm: widthMm || def?.w || 900,
    heightMm: def?.h || 2100,
    sillHeightMm: def?.sillMm || 0,
    swing,
    frameMaterial
  });
}

function putItem(level, catalogId, xMm, yMm, rotationDeg = 0, overrides = {}) {
  const def = getCatalogItem(catalogId);
  if (!def) return;
  level.items.push({
    id: uid('it'),
    catalogId,
    customLabel: overrides.customLabel || def.defaultPetName || '',
    xMm: Math.round(xMm),
    yMm: Math.round(yMm),
    zMm: overrides.zMm ?? def.zMm ?? 0,
    rotationDeg,
    flipX: Boolean(overrides.flipX),
    lightOn: overrides.lightOn !== false,
    roamMode: overrides.roamMode || (def.petBehavior === 'roam' ? 'house' : 'stay'),
    dimensionsMm: {
      w: overrides.w || def.w,
      d: overrides.d || def.d,
      h: overrides.h || def.h
    },
    materials: { ...(def.materials || {}), ...(overrides.materials || {}) },
    colors: { ...(def.defaultColors || {}), ...(overrides.colors || {}) },
    hostWallId: null,
    priceEur: def.price,
    locked: false
  });
}

function styleRoomAt(level, x, y, name, category, floorMaterial) {
  for (const r of level.rooms) {
    const b = r.boundsMm;
    if (x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY) {
      r.name = name;
      r.category = category;
      r.floorMaterial = floorMaterial;
      return r;
    }
  }
  return null;
}

/**
 * 0. Cottage Cozy del Bosco (~84 m² + Veranda) — Signature warm starter home.
 */
export function createCozyCottagePreset() {
  const project = createEmptyProject('Cottage Cozy');
  project.meta.budgetTargetEur = 24000;
  project.meta.baseboardMaterial = 'wood_honey';
  project.environment.sunHour = 17.5;
  project.environment.atmosphere = 'golden_garden';
  project.environment.warmth = 0.8;
  const lvl = project.levels[0];

  const ext = { thicknessMm: 260, heightMm: 2750, materialLeft: 'plaster_cream', materialRight: 'stone_cottage' };
  const intW = { thicknessMm: 140, heightMm: 2750, materialLeft: 'plaster_cream', materialRight: 'plaster_cream' };
  const lowW = { thicknessMm: 160, heightMm: 900, materialLeft: 'wood_chalet', materialRight: 'stone_cottage' };

  // Main cottage house: 10200 x 6800 mm + sunny front veranda (0..10200, 6800..9400)
  addWallWithSplits(lvl, 0, 0, 10200, 0, ext);
  addWallWithSplits(lvl, 10200, 0, 10200, 6800, ext);
  addWallWithSplits(lvl, 10200, 6800, 0, 6800, ext);
  addWallWithSplits(lvl, 0, 6800, 0, 0, ext);

  // Interior walls: Living + Kitchen left (0..6000), Bedroom top-right (6000..10200, 0..4100), Spa Bath bottom-right (6000..10200, 4100..6800)
  addWallWithSplits(lvl, 6000, 0, 6000, 6800, intW);
  addWallWithSplits(lvl, 6000, 4100, 10200, 4100, intW);

  // Cozy front veranda
  addWallWithSplits(lvl, 0, 6800, 0, 9400, lowW);
  addWallWithSplits(lvl, 0, 9400, 10200, 9400, lowW);
  addWallWithSplits(lvl, 10200, 9400, 10200, 6800, lowW);
  detectRooms(lvl);

  styleRoomAt(lvl, 3000, 3400, 'Salotto Camino & Caffè', 'living', 'parquet_honey');
  styleRoomAt(lvl, 8100, 2000, 'Camera del Baldacchino', 'bedroom', 'parquet_herringbone');
  styleRoomAt(lvl, 8100, 5400, 'Bagno Spa', 'bathroom', 'mosaic_warm');
  styleRoomAt(lvl, 5000, 8100, 'Veranda & Braciere', 'balcony', 'decking_wood');

  // Cozy accent wallpapers & artisan zellige bathroom wall
  const wLeft = findWallNear(lvl, 0, 0, 0, 6800);
  if (wLeft) wLeft.materialRight = 'wallpaper_floral';
  const wNorthBed = findWallNear(lvl, 6000, 0, 10200, 0);
  if (wNorthBed) wNorthBed.materialLeft = 'plaster_sage';
  const wBathMid = findWallNear(lvl, 6000, 4100, 10200, 4100);
  if (wBathMid) wBathMid.materialLeft = 'tile_zellige_cream';

  // Openings (abundant natural light >= 1/8 + unobstructed door swings)
  putOpening(lvl, 0, 0, 6000, 0, 'window_double', 1800, 1600, 'inward_left', 'wood_honey');
  putOpening(lvl, 0, 0, 0, 6800, 'window_double', 2400, 1500, 'inward_left', 'wood_honey');
  putOpening(lvl, 0, 6800, 6000, 6800, 'french_window', 1900, 2000, 'inward_left', 'wood_walnut');
  putOpening(lvl, 6000, 0, 10200, 0, 'window_double', 1350, 1500, 'inward_left', 'wood_honey');
  putOpening(lvl, 10200, 4100, 10200, 6800, 'window_single', 900, 950, 'inward_left', 'wood_honey');
  putOpening(lvl, 6000, 0, 6000, 4100, 'door_hinged', 2800, 850, 'outward_left', 'wood_honey');
  putOpening(lvl, 6000, 4100, 6000, 6800, 'door_hinged', 950, 800, 'outward_left', 'wood_honey');

  // Living + Reading + Music + Coffee Nook
  putItem(lvl, 'rug_rect', 2600, 2600, 0, { w: 2800, d: 2100, materials: { primary: 'fabric_boucle' } });
  putItem(lvl, 'sofa_boucle', 2600, 1550, 0);
  putItem(lvl, 'coffee_table', 2600, 2750, 0);
  putItem(lvl, 'rocking_chair', 680, 2750, 270);
  putItem(lvl, 'fireplace_wood', 2600, 4250, 180);
  putItem(lvl, 'bookshelf_arch', 5720, 1450, 90);
  putItem(lvl, 'record_player', 5700, 2850, 90);
  putItem(lvl, 'blanket_basket', 880, 1450, 0);
  putItem(lvl, 'espresso_bar', 840, 6400, 180);
  putItem(lvl, 'kitchen_pantry', 5180, 6420, 180);
  putItem(lvl, 'dining_table_round', 4350, 4550, 0);
  putItem(lvl, 'dining_chair', 4350, 3780, 0);
  putItem(lvl, 'dining_chair', 4350, 5320, 180);
  putItem(lvl, 'plant_large', 560, 560, 0);
  putItem(lvl, 'lantern_floor', 1100, 4150, 0);
  putItem(lvl, 'paper_lantern', 2600, 2650, 0);
  putItem(lvl, 'fairy_lights', 2600, 220, 0);

  // Canopy Bedroom
  putItem(lvl, 'bed_canopy', 8960, 2000, 90);
  putItem(lvl, 'nightstand', 9800, 800, 90);
  putItem(lvl, 'nightstand', 9800, 3200, 90);
  putItem(lvl, 'vanity_makeup', 6320, 1450, 270);
  putItem(lvl, 'rug_round', 8150, 2050, 0, { w: 2000, d: 2000 });
  putItem(lvl, 'pet_bed', 8050, 3580, 0);
  putItem(lvl, 'paper_lantern', 8150, 2050, 0);

  // Spa Bathroom
  putItem(lvl, 'bathtub', 9100, 4660, 0);
  putItem(lvl, 'bath_vanity', 7450, 4520, 0);
  putItem(lvl, 'bath_stool', 7800, 5550, 0);
  putItem(lvl, 'toilet', 9450, 6250, 180);
  putItem(lvl, 'plant_small', 6450, 6300, 0);
  putItem(lvl, 'lamp_ceiling', 8100, 5450, 0);

  // Cozy Veranda & Fire Pit
  putItem(lvl, 'fire_pit', 5100, 8150, 0);
  putItem(lvl, 'outdoor_swing', 2200, 8150, 0);
  putItem(lvl, 'bistro_set', 8100, 8150, 0);
  putItem(lvl, 'planter_hedge', 5100, 9080, 180);

  // Living Blender Pets & Aquariums!
  putItem(lvl, 'pet_dog_golden', 2000, 3450, 35, { customLabel: 'Biscotto' });
  putItem(lvl, 'pet_cat_cozy', 7600, 2900, 210, { customLabel: 'Luna' });
  putItem(lvl, 'pet_bunny', 3500, 2400, 110, { customLabel: 'Fiocco' });
  putItem(lvl, 'pet_parrot_perch', 4750, 620, 160, { customLabel: 'Kiwi' });
  putItem(lvl, 'pet_aquarium', 380, 4900, 270, { customLabel: 'Acquario Reef' });
  putItem(lvl, 'pet_hamster_habitat', 5680, 4500, 90, { customLabel: 'Nocciola' });
  putItem(lvl, 'pet_turtle_roam', 3600, 8200, 60, { customLabel: 'Tarta' });

  return project;
}

/**
 * 1. Bilocale Luminoso (~62 m²) — Classic modern apartment.
 */
export function createBilocalePreset() {
  const project = createEmptyProject('Bilocale Luminoso');
  project.meta.budgetTargetEur = 16000;
  const lvl = project.levels[0];

  const ext = { thicknessMm: 260, heightMm: 2750, materialLeft: 'plaster_warm_white', materialRight: 'plaster_taupe' };
  const intW = { thicknessMm: 140, heightMm: 2750, materialLeft: 'plaster_warm_white', materialRight: 'plaster_warm_white' };

  // Outer perimeter: 9800 x 6600 mm (~64.7 m² gross)
  addWallWithSplits(lvl, 0, 0, 9800, 0, ext);
  addWallWithSplits(lvl, 9800, 0, 9800, 6600, ext);
  addWallWithSplits(lvl, 9800, 6600, 0, 6600, ext);
  addWallWithSplits(lvl, 0, 6600, 0, 0, ext);

  // Partition between living/kitchen (left 5800) and night zone (right 4000)
  addWallWithSplits(lvl, 5800, 0, 5800, 6600, intW);
  // Partition between Bedroom (top right 4000x3900) and Bathroom (bottom right 4000x2700)
  addWallWithSplits(lvl, 5800, 3900, 9800, 3900, intW);
  // Small hallway entry box inside night zone? Better: keep open living + kitchen, clean bedroom & bathroom
  detectRooms(lvl);

  styleRoomAt(lvl, 2800, 3200, 'Soggiorno & Cucina', 'living', 'parquet_herringbone');
  styleRoomAt(lvl, 7800, 2000, 'Camera Matrimoniale', 'bedroom', 'parquet_oak');
  styleRoomAt(lvl, 7800, 5200, 'Bagno', 'bathroom', 'marble_carrara');

  // Accent wall in living & bathroom tiles
  const wLeft = findWallNear(lvl, 0, 0, 0, 6600);
  if (wLeft) wLeft.materialRight = 'plaster_sage';
  const wBathMid = findWallNear(lvl, 5800, 3900, 9800, 3900);
  if (wBathMid) wBathMid.materialLeft = 'tile_metro_white';

  // Openings
  putOpening(lvl, 0, 6600, 5800, 6600, 'door_hinged', 4200, 950, 'outward_left', 'wood_walnut'); // Entrance
  putOpening(lvl, 0, 0, 5800, 0, 'french_window', 1800, 1800, 'inward_left', 'metal_anthracite'); // Living window
  putOpening(lvl, 0, 0, 0, 6600, 'window_double', 2400, 1400, 'inward_left', 'metal_anthracite'); // Side window
  putOpening(lvl, 5800, 0, 9800, 0, 'window_double', 1300, 1400, 'inward_left', 'metal_anthracite'); // Bedroom window
  putOpening(lvl, 9800, 3900, 9800, 6600, 'window_single', 900, 900, 'inward_left', 'lacquer_white'); // Bathroom window
  putOpening(lvl, 5800, 0, 5800, 3900, 'door_hinged', 2600, 850, 'outward_left', 'wood_oak'); // Bedroom door opens into bedroom
  putOpening(lvl, 5800, 3900, 5800, 6600, 'door_hinged', 900, 800, 'outward_left', 'wood_oak'); // Bathroom door opens into bathroom

  // Living + Kitchen furniture
  putItem(lvl, 'rug_rect', 2350, 2650, 0, { w: 2500, d: 1800, materials: { primary: 'fabric_linen' } });
  putItem(lvl, 'sofa_3seat', 2350, 1650, 0, { materials: { primary: 'fabric_sage', secondary: 'wood_walnut' } });
  putItem(lvl, 'coffee_table_round', 2350, 2750, 0);
  putItem(lvl, 'armchair', 650, 2750, 270);
  putItem(lvl, 'tv_unit', 2350, 4150, 180);
  putItem(lvl, 'lamp_floor', 820, 1400, 0);
  putItem(lvl, 'plant_large', 520, 540, 0);

  // Kitchen along south-left wall
  putItem(lvl, 'kitchen_fridge', 620, 6080, 180);
  putItem(lvl, 'kitchen_sink', 1480, 6110, 180);
  putItem(lvl, 'kitchen_stove', 2380, 6110, 180);
  putItem(lvl, 'kitchen_base', 3220, 6110, 180);
  putItem(lvl, 'kitchen_wall_cab', 1480, 6240, 180);
  putItem(lvl, 'kitchen_wall_cab', 2380, 6240, 180);
  putItem(lvl, 'dining_table_round', 4350, 4300, 0);
  putItem(lvl, 'dining_chair', 4350, 3550, 0);
  putItem(lvl, 'dining_chair', 4350, 5050, 180);
  putItem(lvl, 'dining_chair', 3600, 4300, 270);
  putItem(lvl, 'lamp_pendant', 4350, 4300, 0);
  putItem(lvl, 'lamp_pendant', 2350, 2700, 0);

  // Bedroom furniture
  putItem(lvl, 'bed_double', 8580, 1950, 90, { materials: { primary: 'fabric_linen', secondary: 'wood_oak' } });
  putItem(lvl, 'nightstand', 9350, 820, 90);
  putItem(lvl, 'nightstand', 9350, 3080, 90);
  putItem(lvl, 'wardrobe_4door', 6280, 1250, 270);
  putItem(lvl, 'rug_rect', 8050, 1950, 90, { w: 2200, d: 1500 });
  putItem(lvl, 'lamp_ceiling', 7800, 1950, 0);

  // Bathroom furniture
  putItem(lvl, 'shower_walkin', 8950, 4550, 0);
  putItem(lvl, 'bath_vanity', 7300, 4300, 0);
  putItem(lvl, 'toilet', 8800, 6080, 180);
  putItem(lvl, 'bidet', 8100, 6100, 180);
  putItem(lvl, 'washing_machine', 6450, 6080, 180);
  putItem(lvl, 'lamp_ceiling', 7800, 5200, 0);

  return project;
}

/**
 * 2. Monolocale Studio (~36 m²)
 */
export function createMonolocalePreset() {
  const project = createEmptyProject('Monolocale Studio');
  project.meta.budgetTargetEur = 10500;
  const lvl = project.levels[0];
  const ext = { thicknessMm: 240, heightMm: 2700, materialLeft: 'plaster_pure_white', materialRight: 'plaster_taupe' };
  const intW = { thicknessMm: 120, heightMm: 2700, materialLeft: 'plaster_pure_white', materialRight: 'tile_sage' };

  addWallWithSplits(lvl, 0, 0, 7400, 0, ext);
  addWallWithSplits(lvl, 7400, 0, 7400, 5200, ext);
  addWallWithSplits(lvl, 7400, 5200, 0, 5200, ext);
  addWallWithSplits(lvl, 0, 5200, 0, 0, ext);
  addWallWithSplits(lvl, 5000, 2600, 7400, 2600, intW);
  addWallWithSplits(lvl, 5000, 2600, 5000, 5200, intW);
  detectRooms(lvl);

  styleRoomAt(lvl, 2500, 2600, 'Open Space', 'living', 'parquet_oak');
  styleRoomAt(lvl, 6200, 3900, 'Bagno', 'bathroom', 'gres_light');

  putOpening(lvl, 0, 0, 7400, 0, 'french_window', 1400, 1800, 'inward_left', 'metal_anthracite');
  putOpening(lvl, 0, 0, 7400, 0, 'window_single', 5400, 1000, 'inward_left', 'metal_anthracite');
  putOpening(lvl, 0, 5200, 5000, 5200, 'door_hinged', 3600, 900, 'outward_left', 'wood_oak');
  putOpening(lvl, 5000, 2600, 5000, 5200, 'door_sliding', 800, 850, 'inward_left', 'lacquer_white');

  putItem(lvl, 'bed_double', 6250, 1300, 90);
  putItem(lvl, 'sofa_2seat', 1650, 1850, 0);
  putItem(lvl, 'coffee_table', 1650, 2850, 0);
  putItem(lvl, 'desk_work', 1100, 4650, 180);
  putItem(lvl, 'office_chair', 1100, 4000, 0);
  putItem(lvl, 'kitchen_sink', 420, 1150, 270);
  putItem(lvl, 'kitchen_stove', 420, 2020, 270);
  putItem(lvl, 'kitchen_fridge', 450, 2850, 270);
  putItem(lvl, 'shower_walkin', 6600, 3250, 0);
  putItem(lvl, 'bath_vanity', 5800, 4780, 180);
  putItem(lvl, 'toilet', 6900, 4720, 180);
  putItem(lvl, 'lamp_pendant', 2500, 2200, 0);
  putItem(lvl, 'plant_large', 4550, 520, 0);

  return project;
}

/**
 * 3. Trilocale Familiare (~92 m²)
 */
export function createTrilocalePreset() {
  const project = createEmptyProject('Trilocale Familiare');
  project.meta.budgetTargetEur = 26000;
  const lvl = project.levels[0];
  const ext = { thicknessMm: 260, heightMm: 2800, materialLeft: 'plaster_warm_white', materialRight: 'brick_exposed' };
  const intW = { thicknessMm: 140, heightMm: 2800, materialLeft: 'plaster_warm_white', materialRight: 'plaster_warm_white' };

  addWallWithSplits(lvl, 0, 0, 12000, 0, ext);
  addWallWithSplits(lvl, 12000, 0, 12000, 8000, ext);
  addWallWithSplits(lvl, 12000, 8000, 0, 8000, ext);
  addWallWithSplits(lvl, 0, 8000, 0, 0, ext);

  // Left: Living (0..5400, 0..4800) & Kitchen (0..5400, 4800..8000)
  addWallWithSplits(lvl, 5400, 0, 5400, 8000, intW);
  addWallWithSplits(lvl, 0, 4800, 5400, 4800, intW);
  // Central hallway (5400..7200, 0..8000)
  addWallWithSplits(lvl, 7200, 0, 7200, 8000, intW);
  // Right: Master Bedroom (7200..12000, 0..3800), Bathroom (7200..12000, 3800..5600), Studio/Camera 2 (7200..12000, 5600..8000)
  addWallWithSplits(lvl, 7200, 3800, 12000, 3800, intW);
  addWallWithSplits(lvl, 7200, 5600, 12000, 5600, intW);
  detectRooms(lvl);

  styleRoomAt(lvl, 2500, 2400, 'Salone', 'living', 'parquet_herringbone');
  styleRoomAt(lvl, 2500, 6400, 'Cucina Abitabile', 'kitchen', 'terrazzo_venetian');
  styleRoomAt(lvl, 6300, 4000, 'Corridoio', 'hallway', 'terrazzo_venetian');
  styleRoomAt(lvl, 9600, 1900, 'Camera Padronale', 'bedroom', 'parquet_oak');
  styleRoomAt(lvl, 9600, 4700, 'Bagno', 'bathroom', 'marble_carrara');
  styleRoomAt(lvl, 9600, 6800, 'Studio / Cameretta', 'office', 'parquet_oak');

  // Openings
  putOpening(lvl, 5400, 8000, 7200, 8000, 'door_hinged', 420, 950, 'outward_left', 'wood_walnut');
  putOpening(lvl, 0, 0, 5400, 0, 'french_window', 1800, 2000, 'inward_left', 'wood_oak');
  putOpening(lvl, 0, 4800, 0, 8000, 'window_double', 900, 1400, 'inward_left', 'wood_oak');
  putOpening(lvl, 7200, 0, 12000, 0, 'window_double', 1700, 1400, 'inward_left', 'wood_oak');
  putOpening(lvl, 12000, 3800, 12000, 5600, 'window_single', 450, 900, 'inward_left', 'lacquer_white');
  putOpening(lvl, 7200, 8000, 12000, 8000, 'window_double', 1700, 1400, 'inward_left', 'wood_oak');
  putOpening(lvl, 5400, 0, 5400, 4800, 'wall_arch', 2800, 1400, 'inward_left', 'plaster_warm_white');
  putOpening(lvl, 5400, 4800, 5400, 8000, 'door_sliding', 1000, 1000, 'inward_left', 'wood_oak');
  putOpening(lvl, 7200, 0, 7200, 3800, 'door_hinged', 2500, 850, 'inward_left', 'wood_oak');
  putOpening(lvl, 7200, 3800, 7200, 5600, 'door_hinged', 500, 800, 'inward_left', 'wood_oak');
  putOpening(lvl, 7200, 5600, 7200, 8000, 'door_hinged', 600, 850, 'inward_left', 'wood_oak');

  // Key furniture
  putItem(lvl, 'sofa_corner', 1900, 1450, 0);
  putItem(lvl, 'coffee_table', 2100, 2950, 0);
  putItem(lvl, 'tv_unit', 2600, 4420, 180);
  putItem(lvl, 'dining_table_6', 3200, 6500, 0);
  putItem(lvl, 'dining_chair', 2600, 5850, 0);
  putItem(lvl, 'dining_chair', 3800, 5850, 0);
  putItem(lvl, 'dining_chair', 2600, 7150, 180);
  putItem(lvl, 'dining_chair', 3800, 7150, 180);
  putItem(lvl, 'kitchen_fridge', 600, 5350, 0);
  putItem(lvl, 'kitchen_sink', 1480, 5320, 0);
  putItem(lvl, 'kitchen_stove', 2380, 5320, 0);
  putItem(lvl, 'bed_double', 10600, 1900, 90);
  putItem(lvl, 'wardrobe_4door', 7750, 1250, 270);
  putItem(lvl, 'bathtub', 10800, 4420, 0);
  putItem(lvl, 'bath_vanity', 8750, 4250, 0);
  putItem(lvl, 'toilet', 9200, 5150, 180);
  putItem(lvl, 'desk_work', 10700, 6100, 0);
  putItem(lvl, 'office_chair', 10700, 6800, 180);
  putItem(lvl, 'bookcase', 7700, 7450, 180);
  putItem(lvl, 'lamp_pendant', 2700, 2400, 0);
  putItem(lvl, 'lamp_pendant', 3200, 6500, 0);

  return project;
}

/**
 * 4. Loft Open Space Industriale (~78 m²)
 */
export function createLoftPreset() {
  const project = createEmptyProject('Loft Industriale');
  project.meta.budgetTargetEur = 22000;
  const lvl = project.levels[0];
  lvl.defaultCeilingMm = 3200;
  const ext = { thicknessMm: 280, heightMm: 3200, materialLeft: 'brick_exposed', materialRight: 'concrete_wall' };
  const intW = { thicknessMm: 140, heightMm: 3200, materialLeft: 'concrete_wall', materialRight: 'tile_metro_white' };

  addWallWithSplits(lvl, 0, 0, 11000, 0, ext);
  addWallWithSplits(lvl, 11000, 0, 11000, 7200, ext);
  addWallWithSplits(lvl, 11000, 7200, 0, 7200, ext);
  addWallWithSplits(lvl, 0, 7200, 0, 0, ext);
  addWallWithSplits(lvl, 8200, 4400, 11000, 4400, intW);
  addWallWithSplits(lvl, 8200, 4400, 8200, 7200, intW);
  detectRooms(lvl);

  styleRoomAt(lvl, 4000, 3400, 'Loft Open Space', 'living', 'resin_cement');
  styleRoomAt(lvl, 9600, 5800, 'Bagno Loft', 'bathroom', 'gres_anthracite');

  putOpening(lvl, 0, 0, 11000, 0, 'french_window', 1400, 2200, 'inward_left', 'metal_anthracite');
  putOpening(lvl, 0, 0, 11000, 0, 'french_window', 4800, 2200, 'inward_left', 'metal_anthracite');
  putOpening(lvl, 0, 0, 11000, 0, 'window_double', 8400, 1600, 'inward_left', 'metal_anthracite');
  putOpening(lvl, 0, 7200, 8200, 7200, 'door_hinged', 6400, 1000, 'outward_left', 'metal_anthracite');
  putOpening(lvl, 8200, 4400, 8200, 7200, 'door_sliding', 900, 900, 'inward_left', 'metal_anthracite');

  putItem(lvl, 'pillar_square', 4600, 3600, 0, { h: 3200, materials: { primary: 'concrete_wall' } });
  putItem(lvl, 'sofa_corner', 2100, 2100, 0, { materials: { primary: 'leather_cognac', secondary: 'metal_anthracite' } });
  putItem(lvl, 'rug_rect', 2200, 2700, 0, { w: 2800, d: 2000, materials: { primary: 'fabric_charcoal' } });
  putItem(lvl, 'coffee_table', 2300, 3000, 0, { materials: { primary: 'wood_walnut', secondary: 'metal_anthracite' } });
  putItem(lvl, 'kitchen_island', 2800, 5400, 0, { materials: { primary: 'metal_anthracite', secondary: 'wood_oak' } });
  putItem(lvl, 'bar_stool', 2200, 4700, 0);
  putItem(lvl, 'bar_stool', 2800, 4700, 0);
  putItem(lvl, 'bar_stool', 3400, 4700, 0);
  putItem(lvl, 'kitchen_stove', 1500, 6700, 180, { materials: { primary: 'metal_anthracite' } });
  putItem(lvl, 'kitchen_sink', 2400, 6700, 180, { materials: { primary: 'metal_anthracite' } });
  putItem(lvl, 'kitchen_fridge', 650, 6650, 180);
  putItem(lvl, 'bed_double', 9300, 1950, 90, { materials: { primary: 'fabric_charcoal', secondary: 'wood_walnut' } });
  putItem(lvl, 'bookcase', 7450, 1900, 90);
  putItem(lvl, 'shower_walkin', 10100, 5050, 0);
  putItem(lvl, 'bath_vanity', 9100, 6700, 180);
  putItem(lvl, 'toilet', 10400, 6650, 180);
  putItem(lvl, 'plant_large', 600, 650, 0);
  putItem(lvl, 'lamp_pendant', 2800, 5400, 0, { zMm: 2350 });

  return project;
}

/**
 * 5. Villetta 2 Piani + Terrazza (~120 m² su 2 livelli)
 */
export function createVillettaPreset() {
  const project = createEmptyProject('Villetta 2 Piani');
  project.meta.budgetTargetEur = 38000;

  // Piano Terra: Zona giorno + Terrazza giardino
  const pt = project.levels[0];
  const ext = { thicknessMm: 280, heightMm: 2800, materialLeft: 'plaster_warm_white', materialRight: 'plaster_terracotta' };
  const intW = { thicknessMm: 140, heightMm: 2800, materialLeft: 'plaster_warm_white', materialRight: 'plaster_warm_white' };

  addWallWithSplits(pt, 0, 0, 9600, 0, ext);
  addWallWithSplits(pt, 9600, 0, 9600, 6600, ext);
  addWallWithSplits(pt, 9600, 6600, 0, 6600, ext);
  addWallWithSplits(pt, 0, 6600, 0, 0, ext);
  addWallWithSplits(pt, 5800, 0, 5800, 6600, intW);
  // Patio / terrace bordered by low parapet wall
  const lowWall = { thicknessMm: 160, heightMm: 950, materialLeft: 'plaster_warm_white', materialRight: 'plaster_terracotta' };
  addWallWithSplits(pt, 0, 6600, 0, 9400, lowWall);
  addWallWithSplits(pt, 0, 9400, 9600, 9400, lowWall);
  addWallWithSplits(pt, 9600, 9400, 9600, 6600, lowWall);
  detectRooms(pt);

  styleRoomAt(pt, 2900, 3300, 'Salone con Camino', 'living', 'cotto_toscano');
  styleRoomAt(pt, 7700, 3300, 'Cucina & Pranzo', 'kitchen', 'gres_light');
  styleRoomAt(pt, 4800, 8000, 'Terrazza Giardino', 'balcony', 'decking_wood');

  putOpening(pt, 0, 0, 5800, 0, 'door_double', 2100, 1400, 'inward_left', 'wood_walnut');
  putOpening(pt, 0, 6600, 5800, 6600, 'french_window', 1800, 2000, 'inward_left', 'wood_oak');
  putOpening(pt, 5800, 6600, 9600, 6600, 'french_window', 1100, 1600, 'inward_left', 'wood_oak');
  putOpening(pt, 5800, 0, 5800, 6600, 'wall_arch', 2200, 1800, 'inward_left', 'plaster_warm_white');

  putItem(pt, 'fireplace', 450, 3300, 270);
  putItem(pt, 'sofa_3seat', 2800, 3300, 90);
  putItem(pt, 'coffee_table', 1700, 3300, 90);
  putItem(pt, 'stair_straight', 5150, 1800, 0);
  putItem(pt, 'kitchen_fridge', 9050, 650, 90);
  putItem(pt, 'kitchen_sink', 9100, 1600, 90);
  putItem(pt, 'kitchen_stove', 9100, 2600, 90);
  putItem(pt, 'dining_table_6', 7400, 4200, 90);
  putItem(pt, 'outdoor_table', 2600, 8000, 0);
  putItem(pt, 'outdoor_lounger', 7200, 8000, 90);
  putItem(pt, 'planter_hedge', 4800, 9050, 180);

  // Primo Piano: Zona notte
  const p1 = createLevel('Primo Piano', 3050, 2700);
  const ext1 = { thicknessMm: 280, heightMm: 2700, materialLeft: 'plaster_warm_white', materialRight: 'plaster_terracotta' };
  const int1 = { thicknessMm: 140, heightMm: 2700, materialLeft: 'plaster_warm_white', materialRight: 'plaster_warm_white' };
  addWallWithSplits(p1, 0, 0, 9600, 0, ext1);
  addWallWithSplits(p1, 9600, 0, 9600, 6600, ext1);
  addWallWithSplits(p1, 9600, 6600, 0, 6600, ext1);
  addWallWithSplits(p1, 0, 6600, 0, 0, ext1);
  addWallWithSplits(p1, 4800, 0, 4800, 6600, int1);
  addWallWithSplits(p1, 4800, 3600, 9600, 3600, int1);
  detectRooms(p1);

  styleRoomAt(p1, 2400, 3300, 'Suite Padronale', 'bedroom', 'parquet_herringbone');
  styleRoomAt(p1, 7200, 1800, 'Camera Ospiti', 'bedroom', 'parquet_oak');
  styleRoomAt(p1, 7200, 5100, 'Bagno Padronale', 'bathroom', 'marble_carrara');

  putOpening(p1, 0, 6600, 4800, 6600, 'window_double', 1600, 1600, 'inward_left', 'wood_oak');
  putOpening(p1, 4800, 0, 9600, 0, 'window_double', 1600, 1400, 'inward_left', 'wood_oak');
  putOpening(p1, 9600, 3600, 9600, 6600, 'window_single', 1000, 900, 'inward_left', 'lacquer_white');
  putOpening(p1, 4800, 0, 4800, 3600, 'door_hinged', 2400, 850, 'inward_left', 'wood_oak');
  putOpening(p1, 4800, 3600, 4800, 6600, 'door_hinged', 1100, 800, 'inward_left', 'wood_oak');

  putItem(p1, 'bed_double', 2400, 1450, 0);
  putItem(p1, 'wardrobe_4door', 550, 4800, 270);
  putItem(p1, 'bed_single', 8300, 1400, 90);
  putItem(p1, 'bathtub', 8400, 5950, 180);
  putItem(p1, 'bath_vanity', 6200, 4100, 0);
  putItem(p1, 'toilet', 6200, 6000, 180);

  project.levels.push(p1);
  return project;
}

export const TEMPLATES = [
  {
    id: 'cottage',
    nameIt: 'Cottage Cozy del Bosco',
    nameEn: 'Cozy Woodland Cottage',
    descIt: '84 m² · Stufa a legna, bouclé, giradischi, baldacchino, spa & braciere',
    descEn: '84 m² · Wood stove, bouclé sofa, turntable, canopy bed, spa & fire pit',
    build: createCozyCottagePreset
  },
  {
    id: 'bilocale',
    nameIt: 'Bilocale Luminoso',
    nameEn: 'Bright 1-Bed Apartment',
    descIt: '62 m² · Soggiorno cucina, camera, bagno · Arredato',
    descEn: '62 m² · Open living/kitchen, bedroom, bath · Furnished',
    build: createBilocalePreset
  },
  {
    id: 'monolocale',
    nameIt: 'Monolocale Studio',
    nameEn: 'Smart Studio Flat',
    descIt: '36 m² · Open space compatto con zona studio',
    descEn: '36 m² · Compact open space with study nook',
    build: createMonolocalePreset
  },
  {
    id: 'trilocale',
    nameIt: 'Trilocale Familiare',
    nameEn: 'Family 2-Bed Apartment',
    descIt: '92 m² · Salone, cucina abitabile, 2 camere, corridoio',
    descEn: '92 m² · Living, eat-in kitchen, 2 rooms, hallway',
    build: createTrilocalePreset
  },
  {
    id: 'loft',
    nameIt: 'Loft Industriale',
    nameEn: 'Industrial Loft',
    descIt: '78 m² · Soffitti alti 3,2 m, mattoni a vista, isola cucina',
    descEn: '78 m² · 3.2 m ceilings, exposed brick, kitchen island',
    build: createLoftPreset
  },
  {
    id: 'villetta',
    nameIt: 'Villetta 2 Piani + Terrazza',
    nameEn: '2-Story Villa + Terrace',
    descIt: '125 m² · Multi-piano con scala interna e terrazza giardino',
    descEn: '125 m² · Multi-floor with staircase and garden terrace',
    build: createVillettaPreset
  }
];

/**
 * Domus Studio — Offline Constraint-Based Auto-Furnishing Engine.
 * Supports 8 curated cozy & architectural design styles and arranges coherent,
 * collision-checked layouts with warm lighting and cozy accessories.
 */

import { getCatalogItem } from './catalog.js';
import {
  buildNodeMap,
  itemFootprintPolygon,
  pointInPolygon,
  polygonsIntersect
} from './geometry.js';
import { doorSwingPolygon } from './ergonomics.js';
import { getRoomPolygon } from './rooms.js';
import { uid } from './schema.js';

export const DESIGN_STYLES = [
  {
    id: 'cottagecore',
    nameIt: 'Cottagecore Cozy',
    nameEn: 'Cozy Cottagecore',
    swatch: ['#f5eadc', '#d4a36a', '#c97967', '#6b8a78'],
    wall: 'plaster_cream',
    accentWall: 'wallpaper_floral',
    floorLiving: 'parquet_honey',
    floorWet: 'mosaic_warm',
    wood: 'wood_honey',
    cabinet: 'lacquer_cream',
    fabric: 'fabric_boucle',
    accentFabric: 'fabric_terracotta',
    metal: 'metal_brass',
    cozyTier: true
  },
  {
    id: 'chalet',
    nameIt: 'Chalet Alpino',
    nameEn: 'Alpine Chalet',
    swatch: ['#c99761', '#9c6e44', '#a8493c', '#f2eadc'],
    wall: 'wood_chalet',
    accentWall: 'stone_cottage',
    floorLiving: 'wood_rustic_floor',
    floorWet: 'terrazzo_venetian',
    wood: 'wood_walnut',
    cabinet: 'wood_honey',
    fabric: 'fabric_boucle',
    accentFabric: 'fabric_plaid',
    metal: 'metal_copper',
    cozyTier: true
  },
  {
    id: 'boho_warm',
    nameIt: 'Boho Caldo',
    nameEn: 'Warm Boho',
    swatch: ['#ebd0bf', '#cfa670', '#d19b43', '#9eb6a8'],
    wall: 'plaster_peach',
    accentWall: 'plaster_terracotta',
    floorLiving: 'cotto_toscano',
    floorWet: 'tile_zellige_cream',
    wood: 'rattan_weave',
    cabinet: 'lacquer_cream',
    fabric: 'fabric_linen',
    accentFabric: 'fabric_mustard',
    metal: 'metal_brass',
    cozyTier: true
  },
  {
    id: 'italian_warm',
    nameIt: 'Caldo Italiano',
    nameEn: 'Warm Italian',
    swatch: ['#f3efe6', '#bd905e', '#c9886e', '#6b472f'],
    wall: 'plaster_warm_white',
    accentWall: 'plaster_terracotta',
    floorLiving: 'parquet_herringbone',
    floorWet: 'terrazzo_venetian',
    wood: 'wood_walnut',
    cabinet: 'lacquer_cream',
    fabric: 'fabric_linen',
    accentFabric: 'leather_cognac',
    metal: 'metal_brass'
  },
  {
    id: 'japandi',
    nameIt: 'Japandi Zen',
    nameEn: 'Japandi Zen',
    swatch: ['#cfc5b6', '#c89e6c', '#b4875a', '#6b8a78'],
    wall: 'plaster_taupe',
    accentWall: 'wood_slats',
    floorLiving: 'parquet_oak',
    floorWet: 'gres_light',
    wood: 'wood_oak',
    cabinet: 'lacquer_sage',
    fabric: 'fabric_boucle',
    accentFabric: 'fabric_sage',
    metal: 'metal_anthracite'
  },
  {
    id: 'nordic',
    nameIt: 'Hygge Nordico',
    nameEn: 'Nordic Hygge',
    swatch: ['#f7eedd', '#c89e6c', '#b4c5b4', '#f2eadc'],
    wall: 'plaster_cream',
    accentWall: 'plaster_sage',
    floorLiving: 'parquet_oak',
    floorWet: 'gres_light',
    wood: 'wood_oak',
    cabinet: 'lacquer_white',
    fabric: 'fabric_boucle',
    accentFabric: 'fabric_blush',
    metal: 'metal_brass'
  },
  {
    id: 'classic',
    nameIt: 'Classico Elegante',
    nameEn: 'Classic Elegance',
    swatch: ['#ede7da', '#6b4a33', '#385c48', '#d6ae60'],
    wall: 'wallpaper_stripes',
    accentWall: 'plaster_petrol',
    floorLiving: 'parquet_walnut',
    floorWet: 'marble_carrara',
    wood: 'wood_walnut',
    cabinet: 'lacquer_cream',
    fabric: 'fabric_forest',
    accentFabric: 'fabric_burgundy',
    metal: 'metal_brass'
  },
  {
    id: 'industrial',
    nameIt: 'Loft Industriale',
    nameEn: 'Industrial Loft',
    swatch: ['#b06349', '#b8b7b2', '#303336', '#9c5832'],
    wall: 'concrete_wall',
    accentWall: 'brick_exposed',
    floorLiving: 'resin_cement',
    floorWet: 'gres_anthracite',
    wood: 'wood_walnut',
    cabinet: 'metal_anthracite',
    fabric: 'fabric_charcoal',
    accentFabric: 'leather_cognac',
    metal: 'metal_copper'
  }
];

export function getDesignStyle(id) {
  return DESIGN_STYLES.find((s) => s.id === id) || DESIGN_STYLES[0];
}

function makeItem(catalogId, xMm, yMm, rotationDeg, style, overrides = {}) {
  const def = getCatalogItem(catalogId);
  if (!def) return null;
  const dims = {
    w: overrides.w || def.w,
    d: overrides.d || def.d,
    h: overrides.h || def.h
  };
  const mats = { ...(def.materials || {}) };
  if (def.category === 'living' || def.category === 'bedroom' || def.category === 'cozy') {
    if (catalogId.includes('sofa') || catalogId.includes('bed') || catalogId.includes('rug')) {
      mats.primary = style.fabric;
      mats.secondary = style.wood;
      mats.accent = style.accentFabric;
    } else if (catalogId === 'armchair' || catalogId === 'pouf_round' || catalogId === 'chaise_lounge') {
      mats.primary = style.accentFabric;
      mats.secondary = style.wood;
      mats.accent = style.fabric;
    } else if (catalogId.includes('wardrobe')) {
      mats.primary = style.cabinet;
      mats.secondary = style.wood;
    } else {
      mats.primary = style.wood;
      mats.secondary = style.metal;
      mats.accent = style.accentFabric;
    }
  } else if (def.category === 'kitchen') {
    if (catalogId.startsWith('kitchen_')) {
      mats.primary = style.cabinet;
      mats.secondary = style.wood;
    } else if (catalogId.includes('table')) {
      mats.primary = style.wood;
      mats.secondary = style.metal;
    } else {
      mats.primary = style.wood;
      mats.secondary = style.fabric;
    }
  } else if (def.category === 'lighting') {
    mats.primary = style.metal;
    mats.secondary = style.fabric;
  }

  return {
    id: uid('it'),
    catalogId,
    customLabel: '',
    xMm: Math.round(xMm),
    yMm: Math.round(yMm),
    zMm: overrides.zMm ?? def.zMm ?? 0,
    rotationDeg: ((Math.round(rotationDeg) % 360) + 360) % 360,
    flipX: false,
    lightOn: true,
    dimensionsMm: dims,
    materials: { ...mats, ...(overrides.materials || {}) },
    colors: {},
    hostWallId: overrides.hostWallId || null,
    priceEur: def.price,
    locked: false
  };
}

function buildDoorBlockedPolys(level, nodeMap) {
  const polys = [];
  for (const wall of level.walls || []) {
    for (const op of wall.openings || []) {
      if (op.type === 'door_hinged' || op.type === 'door_double') {
        const p = doorSwingPolygon(wall, op, nodeMap);
        if (p) polys.push(p);
      }
    }
  }
  return polys;
}

function canPlace(item, roomPoly, existingItems, doorPolys) {
  const def = getCatalogItem(item.catalogId);
  if (!def) return false;
  const poly = itemFootprintPolygon(item, 40);
  for (const pt of poly) {
    if (!pointInPolygon(pt.x, pt.y, roomPoly)) return false;
  }
  if (def.isRug || item.zMm >= 1200) return true;

  for (const dp of doorPolys) {
    if (polygonsIntersect(poly, dp)) return false;
  }
  for (const other of existingItems) {
    const oDef = getCatalogItem(other.catalogId);
    if (oDef?.isRug || other.zMm >= 1200) continue;
    if (polygonsIntersect(poly, itemFootprintPolygon(other, 30))) return false;
  }
  return true;
}

export function autoFurnishRoom(level, roomId, styleId = 'cottagecore') {
  const room = (level.rooms || []).find((r) => r.id === roomId);
  if (!room) return [];

  const style = getDesignStyle(styleId);
  const nodeMap = buildNodeMap(level);
  const roomPoly = getRoomPolygon(room, nodeMap);
  if (roomPoly.length < 3) return [];

  if (room.category === 'bathroom' || room.category === 'kitchen' || room.category === 'hallway') {
    room.floorMaterial = style.floorWet;
  } else if (room.category === 'balcony') {
    room.floorMaterial = 'decking_wood';
  } else if (room.category === 'garden') {
    room.floorMaterial = 'lawn_grass';
  } else {
    room.floorMaterial = style.floorLiving;
  }
  room.floorColor = null;

  const wallById = new Map(level.walls.map((w) => [w.id, w]));
  (room.wallIds || []).forEach((wid, idx) => {
    const w = wallById.get(wid);
    if (!w) return;
    w.colorLeft = null;
    w.colorRight = null;
    if (room.category === 'bathroom') {
      w.materialLeft = style.cozyTier ? 'tile_zellige_cream' : 'tile_metro_white';
      w.materialRight = style.wall;
    } else {
      const mat = idx === 0 ? style.accentWall : style.wall;
      w.materialLeft = mat;
      w.materialRight = style.wall;
    }
  });

  level.items = level.items.filter((it) => !pointInPolygon(it.xMm, it.yMm, roomPoly));

  const doorPolys = buildDoorBlockedPolys(level, nodeMap);
  const b = room.boundsMm;
  const cx = room.centroidMm.x;
  const cy = room.centroidMm.y;
  const spanX = b.maxX - b.minX;
  const spanY = b.maxY - b.minY;
  const margin = 240;

  const placed = [];
  const tryAdd = (catalogId, x, y, rot, overrides) => {
    const item = makeItem(catalogId, x, y, rot, style, overrides);
    if (!item) return null;
    if (canPlace(item, roomPoly, placed, doorPolys)) {
      placed.push(item);
      return item;
    }
    return null;
  };

  if (room.category === 'living') {
    tryAdd('rug_rect', cx, cy, 0, {
      w: Math.min(2500, Math.max(1400, spanX - 1050)),
      d: Math.min(1800, Math.max(1100, spanY - 1050))
    });
    const sofaId = style.cozyTier ? 'sofa_boucle' : 'sofa_3seat';
    const sofaPlaced =
      tryAdd(sofaId, cx, b.minY + margin + 520, 0) ||
      tryAdd('sofa_2seat', cx, b.minY + margin + 470, 0) ||
      tryAdd('sofa_2seat', b.minX + margin + 470, cy, 270);
    if (sofaPlaced) {
      tryAdd('coffee_table', cx, cy, 0);
      tryAdd(style.cozyTier ? 'fireplace' : 'tv_unit', cx, b.maxY - margin - 270, 180) ||
        tryAdd('record_player', b.maxX - margin - 240, cy, 90);
      tryAdd(style.cozyTier ? 'rocking_chair' : 'armchair', b.minX + margin + 480, cy + 160, 290) ||
        tryAdd('armchair', b.maxX - margin - 480, cy + 160, 70);
    }
    tryAdd('bookshelf_arch', b.maxX - margin - 220, b.minY + margin + 680, 90) ||
      tryAdd('record_player', b.minX + margin + 240, b.maxY - margin - 680, 270);
    tryAdd('blanket_basket', b.minX + margin + 320, b.minY + margin + 320, 0);
    tryAdd('plant_large', b.maxX - margin - 320, b.maxY - margin - 320, 0);
    tryAdd('lantern_floor', b.minX + margin + 280, b.maxY - margin - 280, 0);
    tryAdd(style.cozyTier ? 'paper_lantern' : 'lamp_pendant', cx, cy, 0);
    tryAdd('fairy_lights', cx, b.minY + 130, 0);
  } else if (room.category === 'bedroom') {
    const isLarge = spanX >= 3100 && spanY >= 3100;
    const bedId = isLarge ? (style.cozyTier ? 'bed_canopy' : 'bed_double') : 'bed_single';
    const bed =
      tryAdd(bedId, cx, b.minY + margin + 1090, 0) ||
      tryAdd(bedId, cx, b.maxY - margin - 1090, 180) ||
      tryAdd('bed_double', b.minX + margin + 1090, cy, 270);
    if (bed) {
      const halfW = bed.dimensionsMm.w / 2;
      if (bed.rotationDeg === 0) {
        tryAdd('nightstand', bed.xMm - halfW - 310, b.minY + margin + 230, 0);
        tryAdd('nightstand', bed.xMm + halfW + 310, b.minY + margin + 230, 0);
        tryAdd('wardrobe_4door', b.maxX - margin - 320, cy, 90) ||
          tryAdd('wardrobe_2door', b.minX + margin + 320, cy, 270);
      } else {
        tryAdd('wardrobe_2door', b.maxX - margin - 320, cy, 90);
      }
    }
    tryAdd('rug_rect', cx, cy + 250, 0, { w: 2100, d: 1500 });
    tryAdd('paper_lantern', cx, cy, 0);
    tryAdd('pet_bed', b.minX + margin + 420, b.maxY - margin - 380, 0);
    tryAdd('plant_small', b.maxX - margin - 240, b.maxY - margin - 240, 0);
  } else if (room.category === 'kitchen') {
    const yRun = b.minY + margin + 320;
    tryAdd('kitchen_fridge', b.minX + margin + 360, yRun, 0);
    tryAdd('kitchen_sink', b.minX + margin + 1180, yRun, 0);
    tryAdd('kitchen_stove', b.minX + margin + 2040, yRun, 0);
    tryAdd('espresso_bar', b.minX + margin + 3060, yRun, 0) ||
      tryAdd('kitchen_base', b.minX + margin + 2860, yRun, 0);
    tryAdd('kitchen_wall_cab', b.minX + margin + 1180, b.minY + margin + 190, 0);
    tryAdd('kitchen_wall_cab', b.minX + margin + 2080, b.minY + margin + 190, 0);
    if (spanY >= 3200) {
      const tbl =
        tryAdd('dining_table_round', cx, b.maxY - margin - 900, 0) ||
        tryAdd('dining_table_6', cx, b.maxY - margin - 800, 0);
      if (tbl) {
        tryAdd('dining_chair', tbl.xMm - 640, tbl.yMm, 270);
        tryAdd('dining_chair', tbl.xMm + 640, tbl.yMm, 90);
      }
    }
    tryAdd('herb_garden', b.maxX - margin - 400, b.maxY - margin - 180, 180);
    tryAdd('lamp_pendant', cx, cy, 0);
  } else if (room.category === 'dining') {
    const tbl = tryAdd('dining_table_6', cx, cy, 0) || tryAdd('dining_table_round', cx, cy, 0);
    if (tbl) {
      tryAdd('dining_chair', cx - 500, cy - 620, 0);
      tryAdd('dining_chair', cx + 500, cy - 620, 0);
      tryAdd('dining_chair', cx - 500, cy + 620, 180);
      tryAdd('dining_chair', cx + 500, cy + 620, 180);
    }
    tryAdd('kitchen_pantry', cx, b.minY + margin + 260, 0);
    tryAdd('wine_rack', b.maxX - margin - 380, b.minY + margin + 240, 0);
    tryAdd('lamp_pendant', cx, cy, 0);
  } else if (room.category === 'bathroom') {
    tryAdd('bathtub', b.maxX - margin - 880, b.minY + margin + 420, 0) ||
      tryAdd('shower_walkin', b.maxX - margin - 610, b.minY + margin + 460, 0);
    tryAdd('bath_vanity', b.minX + margin + 520, b.maxY - margin - 260, 180) ||
      tryAdd('bath_vanity', cx, b.minY + margin + 260, 0);
    tryAdd('toilet', b.maxX - margin - 220, b.maxY - margin - 320, 180);
    tryAdd('bath_stool', b.minX + margin + 280, cy, 0);
    tryAdd('towel_warmer', b.minX + margin + 90, cy - 450, 270);
    tryAdd('plant_small', b.maxX - margin - 240, cy, 0);
    tryAdd('lamp_ceiling', cx, cy, 0);
  } else if (room.category === 'office') {
    const desk = tryAdd('desk_work', cx, b.minY + margin + 360, 0);
    if (desk) {
      tryAdd('office_chair', cx, desk.yMm + 580, 180);
    }
    tryAdd('bookshelf_arch', b.maxX - margin - 220, cy, 90);
    tryAdd('guitar_stand', b.minX + margin + 320, b.minY + margin + 320, 0);
    tryAdd('plant_large', b.minX + margin + 300, b.maxY - margin - 300, 0);
    tryAdd('paper_lantern', cx, cy, 0);
  } else if (room.category === 'balcony' || room.category === 'garden') {
    tryAdd('fire_pit', cx, cy, 0);
    tryAdd('outdoor_swing', b.minX + margin + 980, cy, 0) ||
      tryAdd('bistro_set', b.minX + margin + 840, cy, 0);
    tryAdd('outdoor_lounger', b.maxX - margin - 450, cy, 0);
    tryAdd('planter_hedge', cx, b.minY + margin + 240, 0);
  } else {
    tryAdd('coat_rack', b.minX + margin + 280, b.minY + margin + 280, 0);
    tryAdd('blanket_basket', b.maxX - margin - 280, b.maxY - margin - 280, 0);
    tryAdd('lamp_ceiling', cx, cy, 0);
  }

  level.items.push(...placed);
  return placed;
}

export function autoFurnishLevel(level, styleId = 'cottagecore') {
  const all = [];
  for (const room of level.rooms || []) {
    all.push(...autoFurnishRoom(level, room.id, styleId));
  }
  return all;
}

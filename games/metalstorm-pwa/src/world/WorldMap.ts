import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MapId, MapLandmarkInfo, SphereCollider } from '../types/game';

export interface AirbaseSpec {
  name: string;
  x: number;
  z: number;
  yaw: number;
}

export interface CityClusterSpec {
  name: string;
  x: number;
  z: number;
  count: number;
  spread: number;
}

export interface MapMetadata {
  id: MapId;
  name: string;
  subtitle: string;
  halfSize: number;
  maxCeiling: number;
  skyZenith: number;
  skyHorizon: number;
  fogColor: number;
  fogDensity: number;
  waterColor: number;
  waterSpecular: number;
  repairRingSpecs: Array<{ x: number; z: number; altAboveGround: number; yaw: number }>;
  captureZoneSpecs: Array<{ id: string; label: string; x: number; z: number; altAboveGround: number }>;
  blueSpawn: { x: number; z: number };
  redSpawn: { x: number; z: number };
  landmarks: MapLandmarkInfo[];
  cities: CityClusterSpec[];
  airbases: AirbaseSpec[];
}

export const MAP_CATALOG: Record<MapId, MapMetadata> = {
  italy: {
    id: 'italy',
    name: 'ITALY — Alps to Sicily (11×11 km)',
    subtitle: 'Massive Real Peninsula: Alps, Dolomites, Po Valley, Lakes, Apennines, Rome, Venice, Pisa, Milan, Vesuvius, Etna & Messina Bridge',
    halfSize: 5500, // 11.0 km x 11.0 km huge arena!
    maxCeiling: 1650,
    skyZenith: 0x083e7c,
    skyHorizon: 0x90d3f2,
    fogColor: 0x92cee8,
    fogDensity: 0.000072,
    waterColor: 0x0a5f88,
    waterSpecular: 0x96e8ff,
    repairRingSpecs: [
      { x: -650,  z: -2900, altAboveGround: 145, yaw: 0.25 }, // Po Valley / Milan-Lake Garda
      { x:  620,  z: -2650, altAboveGround: 135, yaw: -0.3 }, // Venice Lagoon
      { x: -380,  z:  -650, altAboveGround: 145, yaw: 0.4  }, // Tuscany / Florence-Pisa
      { x:  180,  z:   820, altAboveGround: 145, yaw: -0.5 }, // Rome / Lazio Coast
      { x: 1320,  z:  3680, altAboveGround: 155, yaw: 0.6  }  // Strait of Messina / Etna
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • ALPS / PO',    x: -550, z: -2850, altAboveGround: 195 },
      { id: 'B', label: 'B • ROME / LAZIO', x: -160, z:   580, altAboveGround: 180 },
      { id: 'C', label: 'C • NAPLES / ETNA', x: 820, z:  2450, altAboveGround: 195 }
    ],
    // Action-ready engagement spawns (~3.4 km separation across central/northern Italy) while entire 11 km map surrounds you!
    blueSpawn: { x: -720, z: -1550 },
    redSpawn:  { x:  620, z:  1650 },
    landmarks: [
      { id: 'rome',    name: 'ROME • COLOSSEUM',      x: -165, z:   620, modelUrl: './models/landmarks/colosseum.glb',        scale: 5.0, yaw: 0.3  },
      { id: 'venice',  name: 'VENICE • SAN MARCO',    x:  620, z: -2620, modelUrl: './models/landmarks/venice_campanile.glb', scale: 4.5, yaw: -0.2 },
      { id: 'pisa',    name: 'PISA • LEANING TOWER',  x: -880, z: -1160, modelUrl: './models/landmarks/leaning_tower.glb',    scale: 4.5, yaw: 0.4  },
      { id: 'milan',   name: 'MILAN • DUOMO',         x: -1120, z: -3080, modelUrl: './models/landmarks/duomo_milan.glb',     scale: 4.6, yaw: 0.1  },
      { id: 'messina', name: 'MESSINA BRIDGE',        x: 1380, z:  3960, modelUrl: './models/landmarks/messina_bridge.glb',   scale: 3.4, yaw: 0.45, yOffset: 2 },
      { id: 'alps',    name: 'DOLOMITES RADAR',       x:  280, z: -4050, modelUrl: './models/landmarks/radar_bastion.glb',    scale: 4.6, yaw: 0.4  }
    ],
    cities: [
      { name: 'MILAN',    x: -1120, z: -3080, count: 44, spread: 240 },
      { name: 'TURIN',    x: -2040, z: -2950, count: 30, spread: 190 },
      { name: 'GENOA',    x: -1580, z: -2220, count: 28, spread: 170 },
      { name: 'VENICE',   x:   620, z: -2620, count: 34, spread: 200 },
      { name: 'BOLOGNA',  x:  -340, z: -2060, count: 28, spread: 180 },
      { name: 'FLORENCE', x:  -520, z: -1180, count: 32, spread: 190 },
      { name: 'PISA',     x:  -880, z: -1160, count: 20, spread: 140 },
      { name: 'ROME',     x:  -165, z:   620, count: 52, spread: 280 },
      { name: 'NAPLES',   x:   620, z:  1360, count: 40, spread: 230 },
      { name: 'BARI',     x:  2180, z:  1650, count: 26, spread: 175 },
      { name: 'PALERMO',  x:   180, z:  4180, count: 28, spread: 185 },
      { name: 'CATANIA',  x:  1080, z:  4650, count: 26, spread: 175 },
      { name: 'CAGLIARI', x: -2620, z:  2150, count: 24, spread: 165 }
    ],
    airbases: [
      { name: 'AVIANO AB',        x:   320, z: -3150, yaw:  0.35 },
      { name: 'PRATICA DI MARE',  x:  -210, z:   880, yaw: -0.45 },
      { name: 'SIGONELLA AB',     x:   880, z:  4720, yaw:  0.15 }
    ]
  },

  europe: {
    id: 'europe',
    name: 'EUROPE — Continental (14×14 km)',
    subtitle: 'Colossal Real Continent: UK, France, Iberia, Alps, Germany, Italy, Greece, Nordics, Rivers & 7 Iconic Monuments',
    halfSize: 7000, // 14.0 km x 14.0 km colossal continental theater!
    maxCeiling: 1900,
    skyZenith: 0x0c3462,
    skyHorizon: 0x89bfd9,
    fogColor: 0x8dbcd4,
    fogDensity: 0.000058,
    waterColor: 0x094468,
    waterSpecular: 0x77c9ed,
    repairRingSpecs: [
      { x: -2450, z: -1750, altAboveGround: 145, yaw: 0.5  }, // English Channel
      { x: -1650, z:  -320, altAboveGround: 155, yaw: 0.1  }, // Paris Basin
      { x:   680, z: -1850, altAboveGround: 155, yaw: -0.3 }, // Germany / Berlin-Rhine
      { x:   640, z:  1050, altAboveGround: 175, yaw: 0.4  }, // Swiss Alps Pass
      { x: -3350, z:  2950, altAboveGround: 155, yaw: -0.6 }, // Iberia / Pyrenees-Barcelona
      { x:  2150, z:  3150, altAboveGround: 155, yaw: 0.2  }  // Mediterranean / Rome-Adriatic
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • ENGLISH CHANNEL', x: -2450, z: -1850, altAboveGround: 185 },
      { id: 'B', label: 'B • PARIS / RHINE',   x:  -980, z:  -280, altAboveGround: 195 },
      { id: 'C', label: 'C • SWISS ALPS',      x:   680, z:  1120, altAboveGround: 225 }
    ],
    // Action-ready engagement spawns across Western/Central Europe (~3.8 km apart) surrounded by the entire 14 km continent!
    blueSpawn: { x: -1850, z: -1250 },
    redSpawn:  { x:  1450, z:  1150 },
    landmarks: [
      { id: 'paris',     name: 'PARIS • EIFFEL TOWER',     x: -1650, z:  -280, modelUrl: './models/landmarks/eiffel_tower.glb',     scale: 5.2, yaw: 0.2 },
      { id: 'london',    name: 'LONDON • BIG BEN',         x: -2680, z: -2150, modelUrl: './models/landmarks/big_ben.glb',          scale: 5.2, yaw: 0.5 },
      { id: 'berlin',    name: 'BERLIN • BRANDENBURG',     x:  1120, z: -2050, modelUrl: './models/landmarks/brandenburg_gate.glb', scale: 5.2, yaw: 0.0 },
      { id: 'barcelona', name: 'BARCELONA • SAGRADA',      x: -2550, z:  2850, modelUrl: './models/landmarks/sagrada_familia.glb',  scale: 4.8, yaw: 0.3 },
      { id: 'rome_e',    name: 'ROME • COLOSSEUM',         x:  1520, z:  3420, modelUrl: './models/landmarks/colosseum.glb',        scale: 4.8, yaw: 0.1 },
      { id: 'athens',    name: 'ATHENS • PARTHENON',       x:  4480, z:  4620, modelUrl: './models/landmarks/parthenon.glb',        scale: 5.2, yaw: -0.3 },
      { id: 'alps_e',    name: 'SWISS ALPS RADAR',         x:   660, z:  1080, modelUrl: './models/landmarks/radar_bastion.glb',    scale: 5.0, yaw: 0.0 }
    ],
    cities: [
      { name: 'LONDON',    x: -2680, z: -2150, count: 48, spread: 270 },
      { name: 'PARIS',     x: -1650, z:  -280, count: 52, spread: 290 },
      { name: 'BRUSSELS',  x: -1150, z: -1450, count: 28, spread: 185 },
      { name: 'AMSTERDAM', x: -1020, z: -2120, count: 28, spread: 185 },
      { name: 'MADRID',    x: -4350, z:  3420, count: 38, spread: 230 },
      { name: 'LISBON',    x: -5550, z:  3920, count: 24, spread: 170 },
      { name: 'BARCELONA', x: -2550, z:  2850, count: 34, spread: 210 },
      { name: 'BERLIN',    x:  1120, z: -2050, count: 44, spread: 260 },
      { name: 'MUNICH',    x:   920, z:  -120, count: 32, spread: 200 },
      { name: 'ZURICH',    x:   180, z:   580, count: 26, spread: 180 },
      { name: 'VIENNA',    x:  2150, z:  -180, count: 34, spread: 210 },
      { name: 'WARSAW',    x:  3150, z: -2150, count: 32, spread: 210 },
      { name: 'MILAN',     x:   840, z:  1920, count: 32, spread: 200 },
      { name: 'ROME',      x:  1520, z:  3420, count: 42, spread: 245 },
      { name: 'ATHENS',    x:  4480, z:  4620, count: 32, spread: 210 }
    ],
    airbases: [
      { name: 'RAF LAKENHEATH', x: -2520, z: -2580, yaw:  0.2 },
      { name: 'RAMSTEIN AB',    x:  -180, z: -1120, yaw: -0.3 },
      { name: 'ORLY / PARIS',   x: -1620, z:    80, yaw:  0.4 },
      { name: 'AVIANO EU',      x:  1320, z:  1880, yaw:  0.1 }
    ]
  },

  canyon: {
    id: 'canyon',
    name: 'CRIMSON CANYON (3.6×3.6 km)',
    subtitle: 'Red-Rock Archipelago with 3 Fly-Through Natural Arches & Deep Gorges',
    halfSize: 1800,
    maxCeiling: 680,
    skyZenith: 0x0b3a6e,
    skyHorizon: 0x88c9e8,
    fogColor: 0x88c2df,
    fogDensity: 0.00024,
    waterColor: 0x0d5c78,
    waterSpecular: 0x7dd8ff,
    repairRingSpecs: [
      { x: 0,    z: 60,   altAboveGround: 95,  yaw: 0.0 },
      { x: -340, z: -280, altAboveGround: 105, yaw: 0.7 },
      { x: 350,  z: 300,  altAboveGround: 105, yaw: -0.6 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • NORTH ARCH',   x: 18,   z: -240, altAboveGround: 135 },
      { id: 'B', label: 'B • GORGE CENTER', x: 0,    z:  120, altAboveGround: 115 },
      { id: 'C', label: 'C • SOUTH SPIRE',  x: -165, z:  460, altAboveGround: 140 }
    ],
    blueSpawn: { x: 0, z: 980 },
    redSpawn:  { x: 0, z: -980 },
    landmarks: [],
    cities: [],
    airbases: []
  }
};

export const MAP_LIST: MapMetadata[] = [MAP_CATALOG.italy, MAP_CATALOG.europe, MAP_CATALOG.canyon];

type Poly2D = ReadonlyArray<readonly [number, number]>;
interface BoundedPoly {
  pts: Poly2D;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

function makeBoundedPolys(polys: Poly2D[]): BoundedPoly[] {
  return polys.map((pts) => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
    return { pts, minX, maxX, minY, maxY };
  });
}

// ---------------------------------------------------------------------------
// HIGH-DETAIL REAL GEOGRAPHIC COASTLINE POLYGONS ([-1, 1] x [-1, 1], -Z=North)
// ---------------------------------------------------------------------------

const ITALY_BOUNDED = makeBoundedPolys([
  // High-detail Mainland Italy: Alps arc, Friuli/Trieste, Venice Lagoon, Po Delta, Romagna,
  // Conero, Abruzzo, Gargano spur, Puglia heel, Taranto Gulf, Calabria toe, Naples Bay,
  // Lazio, Tuscany/Argentario, Ligurian Gulf of Genoa, Piedmont!
  [
    [-0.56, -0.76], [-0.46, -0.84], [-0.30, -0.89], [-0.10, -0.92], [0.12, -0.90],
    [0.32,  -0.84], [0.45,  -0.72], [0.46,  -0.58], [0.34,  -0.54], [0.22, -0.52],
    [0.14,  -0.48], [0.12,  -0.40], [0.06,  -0.32], [0.12,  -0.20], [0.22, -0.06],
    [0.32,   0.08], [0.42,   0.18], [0.51,   0.22], [0.45,   0.28], [0.54,  0.34],
    [0.68,   0.44], [0.76,   0.52], [0.72,   0.59], [0.62,   0.54], [0.52,  0.46],
    [0.44,   0.45], [0.42,   0.54], [0.47,   0.62], [0.41,   0.74], [0.32,  0.80],
    [0.25,   0.73], [0.29,   0.62], [0.26,   0.48], [0.19,   0.36], [0.12,  0.26],
    [0.02,   0.18], [-0.08,  0.10], [-0.16, -0.02], [-0.24, -0.16], [-0.27,-0.32],
    [-0.34, -0.45], [-0.46, -0.46], [-0.56, -0.56], [-0.60, -0.66]
  ],
  // Sicily (detailed coastline: Messina, Taormina/Etna, Syracuse, Agrigento, Trapani, Palermo)
  [
    [0.24, 0.77], [0.24, 0.86], [0.21, 0.94], [0.10, 0.92], [0.00, 0.88],
    [-0.12, 0.82], [-0.11, 0.76], [0.02, 0.75], [0.14, 0.74]
  ],
  // Sardinia (Costa Smeralda, Olbia, Gulf of Cagliari, Oristano, Alghero)
  [
    [-0.56, 0.08], [-0.44, 0.05], [-0.39, 0.14], [-0.38, 0.28], [-0.42, 0.42],
    [-0.50, 0.45], [-0.58, 0.41], [-0.61, 0.28], [-0.59, 0.16]
  ],
  // Corsica (across Strait of Bonifacio)
  [
    [-0.52, -0.25], [-0.46, -0.24], [-0.43, -0.10], [-0.45, -0.02], [-0.54, -0.02], [-0.55, -0.14]
  ],
  // Elba Island (off Tuscany)
  [
    [-0.31, -0.16], [-0.27, -0.16], [-0.27, -0.12], [-0.31, -0.12]
  ],
  // Stromboli (smoking Aeolian island north of Sicily)
  [
    [0.14, 0.64], [0.17, 0.64], [0.17, 0.67], [0.14, 0.67]
  ]
]);

const EUROPE_BOUNDED = makeBoundedPolys([
  // High-detail Continental Europe: Iberia, France (Brittany/Normandy), Benelux, Germany,
  // Denmark Jutland, Poland/Baltic, Balkans, Greece/Peloponnese, Adriatic, full Italian Boot!
  [
    [-0.86,  0.34], [-0.88,  0.54], [-0.82,  0.74], [-0.62,  0.80], [-0.44,  0.66],
    [-0.34,  0.46], [-0.28,  0.38], [-0.14,  0.37], [-0.04,  0.33], [ 0.06,  0.34],
    [ 0.14,  0.42], [ 0.22,  0.58], [ 0.29,  0.72], [ 0.36,  0.72], [ 0.36,  0.62],
    [ 0.30,  0.52], [ 0.22,  0.40], [ 0.18,  0.30], [ 0.24,  0.24], [ 0.34,  0.34],
    [ 0.44,  0.48], [ 0.52,  0.62], [ 0.56,  0.76], [ 0.65,  0.78], [ 0.71,  0.68],
    [ 0.68,  0.58], [ 0.76,  0.54], [ 0.86,  0.44], [ 0.90,  0.14], [ 0.88, -0.22],
    [ 0.78, -0.52], [ 0.52, -0.54], [ 0.28, -0.46], [ 0.12, -0.46], [ 0.00, -0.50],
    [-0.06, -0.64], [-0.13, -0.62], [-0.14, -0.45], [-0.26, -0.34], [-0.42, -0.24],
    [-0.58, -0.18], [-0.67, -0.11], [-0.56, -0.02], [-0.54,  0.12], [-0.57,  0.26],
    [-0.74,  0.28]
  ],
  // Great Britain (Scotland, Wales, Cornwall, Dover)
  [
    [-0.52, -0.68], [-0.42, -0.64], [-0.36, -0.48], [-0.33, -0.34], [-0.38, -0.24],
    [-0.56, -0.22], [-0.60, -0.28], [-0.54, -0.36], [-0.58, -0.46], [-0.59, -0.58]
  ],
  // Ireland
  [
    [-0.74, -0.50], [-0.64, -0.48], [-0.63, -0.30], [-0.75, -0.29], [-0.77, -0.40]
  ],
  // Sicily
  [
    [0.24, 0.75], [0.34, 0.76], [0.31, 0.85], [0.20, 0.81]
  ],
  // Sardinia & Corsica
  [
    [0.02, 0.45], [0.09, 0.45], [0.09, 0.68], [0.01, 0.67]
  ],
  // Balearic Islands (Mallorca)
  [
    [-0.36, 0.54], [-0.30, 0.53], [-0.31, 0.58], [-0.36, 0.58]
  ],
  // Crete (Mediterranean south of Greece)
  [
    [0.58, 0.86], [0.74, 0.87], [0.73, 0.91], [0.58, 0.90]
  ],
  // Scandinavia (Norway fjords & Sweden)
  [
    [-0.18, -0.95], [0.24, -0.95], [0.32, -0.74], [0.26, -0.60], [0.08, -0.57],
    [-0.02, -0.66], [-0.14, -0.66], [-0.24, -0.80]
  ]
]);

// River centerlines in normalized coordinates [-1, 1] x [-1, 1]
const ITALY_RIVERS: Poly2D[] = [
  // Po River (Piedmont -> Turin -> Milan south -> Po Delta into Adriatic)
  [[-0.44, -0.54], [-0.30, -0.56], [-0.14, -0.55], [0.04, -0.52], [0.16, -0.50]],
  // Tiber River (Apennines -> Rome -> Tyrrhenian Sea)
  [[0.02, -0.18], [0.00, -0.02], [-0.03, 0.11], [-0.09, 0.14]],
  // Arno River (Apennines -> Florence -> Pisa -> Sea)
  [[-0.04, -0.24], [-0.10, -0.22], [-0.18, -0.21], [-0.25, -0.21]]
];

const EUROPE_RIVERS: Poly2D[] = [
  // Rhine (Alps -> Basel -> Cologne -> Rotterdam / North Sea)
  [[0.06, 0.14], [0.01, 0.00], [-0.06, -0.14], [-0.15, -0.28]],
  // Danube (Southern Germany -> Vienna -> Budapest -> Black Sea)
  [[0.04, -0.04], [0.24, -0.02], [0.46, 0.06], [0.72, 0.14], [0.88, 0.16]],
  // Seine (Burgundy -> Paris -> English Channel)
  [[-0.14, 0.06], [-0.24, -0.04], [-0.36, -0.14]],
  // Thames (Southern England -> London -> North Sea)
  [[-0.48, -0.32], [-0.38, -0.31], [-0.34, -0.31]]
];

function pointInPolygon(px: number, py: number, poly: Poly2D): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], yi = poly[i][1];
    const xj = poly[j][0], yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegmentSq(px: number, py: number, ax: number, ay: number, bx: number, by: number): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq > 1e-9 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
  t = Math.max(0, Math.min(1, t));
  const cx = ax + t * dx;
  const cy = ay + t * dy;
  return (px - cx) * (px - cx) + (py - cy) * (py - cy);
}

/** Fast AABB-pruned signed distance to coastline polygons (> 0 inside land, < 0 ocean) */
function signedDistanceToPolys(nx: number, nz: number, polys: BoundedPoly[]): number {
  let insideAny = false;
  let minDistSq = Infinity;
  for (let p = 0; p < polys.length; p++) {
    const bp = polys[p];
    // Quick AABB rejection if this polygon cannot beat current minDistSq
    const dxBox = nx < bp.minX ? bp.minX - nx : nx > bp.maxX ? nx - bp.maxX : 0;
    const dyBox = nz < bp.minY ? bp.minY - nz : nz > bp.maxY ? nz - bp.maxY : 0;
    const boxDistSq = dxBox * dxBox + dyBox * dyBox;
    if (boxDistSq === 0 && pointInPolygon(nx, nz, bp.pts)) {
      insideAny = true;
    }
    if (boxDistSq >= minDistSq) continue;

    const poly = bp.pts;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const dSq = distToSegmentSq(nx, nz, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
      if (dSq < minDistSq) minDistSq = dSq;
    }
  }
  const d = Math.sqrt(minDistSq);
  return insideAny ? d : -d;
}

/** Distance to nearest river centerline in normalized coordinates */
function distToRivers(nx: number, nz: number, rivers: Poly2D[]): number {
  let minSq = Infinity;
  for (let r = 0; r < rivers.length; r++) {
    const line = rivers[r];
    for (let i = 0; i < line.length - 1; i++) {
      const dSq = distToSegmentSq(nx, nz, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
      if (dSq < minSq) minSq = dSq;
    }
  }
  return Math.sqrt(minSq);
}

/**
 * Huge Multi-Theater 3D World Map
 * - Italy: 11x11 km (224x224 grid = 100k tris) with Alps, Dolomites, Po Valley, Lakes, Rivers, Volcanoes, 13 Cities, 3 Airbases & 6 Blender Landmarks
 * - Europe: 14x14 km (240x240 grid = 115k tris) with UK, France, Iberia, Alps, Germany, Italy, Greece, Nordics, 15 Cities, 4 Airbases & 7 Blender Landmarks
 * - Crimson Canyon: 3.6x3.6 km red-rock archipelago with 3 fly-through arches
 */
export class WorldMap {
  public readonly group = new THREE.Group();
  public readonly meta: MapMetadata;
  public readonly mapHalfSize: number;
  public readonly seaLevel = 0;
  public readonly maxCeiling: number;
  public readonly solidColliders: SphereCollider[] = [];
  public readonly volcanoVents: THREE.Vector3[] = [];

  private readonly gridSegments: number;
  private readonly gridStride: number;
  private readonly heightField: Float32Array;
  private readonly cellSize: number;
  private readonly tmpSample = new THREE.Vector3();

  constructor(mapId: MapId) {
    this.meta = MAP_CATALOG[mapId];
    this.mapHalfSize = this.meta.halfSize;
    this.maxCeiling = this.meta.maxCeiling;
    this.gridSegments = mapId === 'europe' ? 240 : mapId === 'italy' ? 224 : 84;
    this.gridStride = this.gridSegments + 1;
    this.heightField = new Float32Array(this.gridStride * this.gridStride);
    this.cellSize = (this.mapHalfSize * 2) / this.gridSegments;

    this.buildSkyDome();
    this.buildTerrain();
    this.buildOcean();
    this.buildBillboardClouds();

    if (mapId === 'canyon') {
      this.buildCanyonRockArches();
    } else {
      this.buildUrbanClusters();
      this.buildAirbaseRunways();
      this.buildInstancedForests();
      this.buildVolcanoDetails();
      void this.loadBlenderLandmarks();
    }
  }

  private evaluateHeightAndBiome(
    x: number,
    z: number
  ): {
    h: number;
    biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano' | 'canyon';
  } {
    const id = this.meta.id;
    const nx = x / this.mapHalfSize;
    const nz = z / this.mapHalfSize;

    // Multi-frequency topographic ridge & micro-relief noise scaled for huge 11–14 km landscapes
    const n1 = Math.sin(x * 0.0017 + 0.5) * Math.cos(z * 0.0015 - 0.3);
    const n2 = Math.sin(x * 0.0044 - z * 0.0037) * 0.55;
    const n3 = Math.cos(x * 0.0098 + z * 0.0089) * 0.25;
    const n4 = Math.sin(x * 0.022 - z * 0.019) * 0.12;
    const ridge = 1.0 - Math.abs(Math.sin(x * 0.0024 - z * 0.0021 + n1 * 0.4));
    const sharpRidge = Math.pow(ridge, 2.0);

    if (id === 'italy') {
      const sd = signedDistanceToPolys(nx, nz, ITALY_BOUNDED);
      if (sd < -0.02) return { h: -24, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.02, 0.036);
      let h = (12 + (n1 * 0.5 + 0.5) * 32 + n2 * 14 + n3 * 7 + n4 * 4) * coastFade - (1 - coastFade) * 18;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano' =
        coastFade < 0.52 ? 'coast' : 'plain';

      if (sd > 0) {
        // 1. Po Valley emerald agricultural plain
        const poMask =
          Math.exp(-Math.pow((nz + 0.56) / 0.11, 2)) *
          Math.exp(-Math.pow((nx + 0.14) / 0.30, 2));

        // 2. Northern Alps Arc (Mont Blanc NW, Monte Rosa/Matterhorn N, Dolomites NE)
        const alpsDist = Math.max(0, (-0.61 - nz) / 0.29);
        let alpsPeak = Math.pow(alpsDist, 1.25) * (390 + sharpRidge * 210 + n2 * 55) * (1 - poMask * 0.7);
        // Mont Blanc / Monte Bianco towering peak (NW Alps)
        alpsPeak += Math.exp(-Math.pow((nx + 0.48) / 0.085, 2) - Math.pow((nz + 0.78) / 0.075, 2)) * 280;
        // Dolomites jagged spires (NE Alps)
        const doloFactor = Math.exp(-Math.pow((nx - 0.14) / 0.13, 2) - Math.pow((nz + 0.78) / 0.085, 2));
        alpsPeak += doloFactor * (220 + sharpRidge * 140);

        // 3. Apennine Mountain Spine curving down the peninsula + Gran Sasso + Aspromonte
        const apennineCurveX =
          nz < -0.35
            ? -0.26 + (nz + 0.46) * 0.92
            : nz < 0.25
              ? -0.06 + (nz + 0.35) * 0.45
              : 0.22 + (nz - 0.25) * 0.34;
        const apennineMask = nz > -0.46 && nz < 0.75 ? Math.exp(-Math.pow((nx - apennineCurveX) / 0.095, 2)) : 0;
        let apennineH = apennineMask * (220 + sharpRidge * 150 + n1 * 45);
        // Gran Sasso massif (Abruzzo)
        apennineH += Math.exp(-Math.pow((nx - 0.14) / 0.065, 2) - Math.pow((nz - 0.06) / 0.065, 2)) * 180;

        // 4. Sardinia (Gennargentu) & Corsica rugged peaks
        const islandPeaks =
          Math.exp(-Math.pow((nx + 0.47) / 0.10, 2) - Math.pow((nz - 0.23) / 0.15, 2)) * (210 + sharpRidge * 95) +
          Math.exp(-Math.pow((nx + 0.48) / 0.075, 2) - Math.pow((nz + 0.12) / 0.095, 2)) * (240 + sharpRidge * 90);

        // 5. Iconic Volcanoes: Mount Etna (Sicily), Mount Vesuvius (Naples), Stromboli
        const etnaD = Math.hypot(nx - 0.17, nz - 0.82);
        const vesuvD = Math.hypot(nx - 0.13, nz - 0.25);
        const stromD = Math.hypot(nx - 0.155, nz - 0.655);
        let volcanoH = 0;
        if (etnaD < 0.095) {
          const t = 1 - etnaD / 0.095;
          volcanoH = Math.max(volcanoH, t * t * 540 - (etnaD < 0.015 ? 75 : 0));
        }
        if (vesuvD < 0.058) {
          const t = 1 - vesuvD / 0.058;
          volcanoH = Math.max(volcanoH, t * t * 340 - (vesuvD < 0.011 ? 48 : 0));
        }
        if (stromD < 0.025) {
          const t = 1 - stromD / 0.025;
          volcanoH = Math.max(volcanoH, t * t * 195);
        }

        h += (alpsPeak + apennineH + islandPeaks + volcanoH) * coastFade;
        h = THREE.MathUtils.lerp(h, 16 + n3 * 5, poMask * 0.78);

        // 6. Real Alpine Lakes (Garda, Como, Maggiore) & Rivers (Po, Tiber, Arno)
        const lakeGarda = Math.hypot((nx + 0.06) * 2.2, nz + 0.66) < 0.042;
        const lakeComo = Math.hypot((nx + 0.20) * 2.4, nz + 0.70) < 0.032;
        const lakeMaggiore = Math.hypot((nx + 0.29) * 2.3, nz + 0.69) < 0.030;
        const rDist = distToRivers(nx, nz, ITALY_RIVERS);
        if (lakeGarda || lakeComo || lakeMaggiore || (rDist < 0.011 && h < 120)) {
          h = Math.min(h, 3.5);
          biome = 'river';
        } else if (volcanoH > 125) {
          biome = 'volcano';
        } else if (h > 365) {
          biome = 'snow';
        } else if (doloFactor > 0.35 && h > 195) {
          biome = 'dolomite';
        } else if (h > 175) {
          biome = 'mountain';
        } else if (h > 58) {
          biome = 'hill';
        } else if (sd < 0.022) {
          biome = 'coast';
        } else {
          biome = 'plain';
        }
      }
      return { h, biome };
    }

    if (id === 'europe') {
      const sd = signedDistanceToPolys(nx, nz, EUROPE_BOUNDED);
      if (sd < -0.018) return { h: -24, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.018, 0.034);
      let h = (14 + (n1 * 0.5 + 0.5) * 30 + n2 * 14 + n3 * 7 + n4 * 4) * coastFade - (1 - coastFade) * 18;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano' =
        coastFade < 0.52 ? 'coast' : 'plain';

      if (sd > 0) {
        // 1. The Alps (Switzerland / Austria / France / N. Italy — colossal 680m barrier!)
        const alps = Math.exp(-Math.pow((nx - 0.09) / 0.19, 2) - Math.pow((nz - 0.16) / 0.085, 2)) * (460 + sharpRidge * 225);
        // 2. Pyrenees (Spain / France)
        const pyrenees = Math.exp(-Math.pow((nx + 0.49) / 0.14, 2) - Math.pow((nz - 0.34) / 0.048, 2)) * (320 + sharpRidge * 140);
        // 3. Carpathian Arc & Transylvanian Alps
        const carpathians = Math.exp(-Math.pow((nx - 0.55) / 0.15, 2) - Math.pow((nz - 0.16) / 0.13, 2)) * (295 + sharpRidge * 120);
        // 4. Scandinavian Kjolen Mountains & Norwegian Fjords
        const nordic = Math.exp(-Math.pow((nx - 0.00) / 0.22, 2) - Math.pow((nz + 0.80) / 0.12, 2)) * (325 + sharpRidge * 135);
        // 5. Dinaric Alps & Mount Olympus (Balkans / Greece)
        const balkans = Math.exp(-Math.pow((nx - 0.48) / 0.12, 2) - Math.pow((nz - 0.46) / 0.16, 2)) * (255 + sharpRidge * 110);
        const olympus = Math.exp(-Math.pow((nx - 0.62) / 0.06, 2) - Math.pow((nz - 0.62) / 0.06, 2)) * 270;
        // 6. Italian Apennines, Scottish Highlands, Massif Central, Iberian Meseta & Sierra Nevada
        const apennines = Math.exp(-Math.pow((nx - 0.23) / 0.055, 2) - Math.pow((nz - 0.52) / 0.17, 2)) * (225 + sharpRidge * 90);
        const highlands = Math.exp(-Math.pow((nx + 0.50) / 0.085, 2) - Math.pow((nz + 0.56) / 0.085, 2)) * (215 + sharpRidge * 85);
        const massif = Math.exp(-Math.pow((nx + 0.22) / 0.085, 2) - Math.pow((nz - 0.19) / 0.075, 2)) * (165 + sharpRidge * 55);
        const iberia = Math.exp(-Math.pow((nx + 0.65) / 0.18, 2) - Math.pow((nz - 0.55) / 0.16, 2)) * (105 + n1 * 34);
        const sierraNevada = Math.exp(-Math.pow((nx + 0.62) / 0.07, 2) - Math.pow((nz - 0.72) / 0.05, 2)) * 225;

        h += (alps + pyrenees + carpathians + nordic + balkans + olympus + apennines + highlands + massif + iberia + sierraNevada) * coastFade;

        const rDist = distToRivers(nx, nz, EUROPE_RIVERS);
        if (rDist < 0.010 && h < 135) {
          h = Math.min(h, 4.0);
          biome = 'river';
        } else if (h > 360) {
          biome = 'snow';
        } else if (h > 180) {
          biome = 'mountain';
        } else if (h > 65 || iberia > 48) {
          biome = 'hill';
        } else if (sd < 0.020) {
          biome = 'coast';
        } else {
          biome = 'plain';
        }
      }
      return { h, biome };
    }

    // Crimson Canyon Archipelago
    const canyonCenter = Math.sin(z * 0.0022) * 340 + Math.cos(z * 0.0011) * 140;
    const distFromCanyon = Math.abs(x - canyonCenter);
    const crossCenter = Math.cos(x * 0.0021) * 260;
    const distFromCross = Math.abs(z - crossCenter);
    const corridorFactor = Math.min(
      THREE.MathUtils.smoothstep(distFromCanyon, 115, 360),
      THREE.MathUtils.smoothstep(distFromCross, 130, 380)
    );
    const cRidge = 1.0 - Math.abs(Math.sin(x * 0.0024 - z * 0.0019));
    let height = (n1 * 0.5 + 0.5) * 195 + n2 * 70 + n3 * 34 + Math.pow(cRidge, 2.2) * 170;
    const terrace = Math.floor(height / 58) * 58 + (height % 58) * 0.42;
    height = THREE.MathUtils.lerp(height, terrace, 0.48);
    height *= 0.14 + 0.86 * corridorFactor;

    const spires = [
      { x: -480, z: -420, r: 290, h: 310 },
      { x:  520, z:  360, r: 310, h: 335 },
      { x: -560, z:  540, r: 270, h: 280 },
      { x:  490, z: -560, r: 285, h: 295 }
    ];
    for (const s of spires) {
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.r) {
        const t = 1 - d / s.r;
        height += t * t * s.h;
      }
    }
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    const islandMask = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 1280, 1740);
    height = height * islandMask - (1.0 - islandMask) * 26;
    if (distFromCanyon < 110) height = Math.min(height, -6);

    return { h: height, biome: 'canyon' };
  }

  /** Creates a crisp seamless 512x512 procedural terrain micro-detail map (rock grain + field patchwork) */
  private createTerrainDetailTexture(): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, size, size);

    // Subtle agricultural/geological patchwork squares & rock striations
    for (let i = 0; i < 180; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      const w = 18 + (i % 5) * 14;
      const h = 16 + ((i * 3) % 5) * 12;
      const shade = 212 + ((i * 29) % 34);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, w, h);
    }
    // Fine terrain noise speckles for sharp low-altitude speed sensation
    for (let i = 0; i < 3200; i++) {
      const x = (i * 193 + (i % 17) * 11) % size;
      const y = (i * 97 + (i % 13) * 23) % size;
      const v = i % 2 === 0 ? 248 : 196;
      ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(this.meta.id === 'canyon' ? 18 : 54, this.meta.id === 'canyon' ? 18 : 54);
    tex.needsUpdate = true;
    return tex;
  }

  private buildTerrain(): void {
    const size = this.mapHalfSize * 2;
    const geom = new THREE.PlaneGeometry(size, size, this.gridSegments, this.gridSegments);
    geom.rotateX(-Math.PI / 2);

    const pos = geom.attributes.position as THREE.BufferAttribute;
    const colors = new Float32Array(pos.count * 3);
    const color = new THREE.Color();

    for (let iz = 0; iz <= this.gridSegments; iz++) {
      for (let ix = 0; ix <= this.gridSegments; ix++) {
        const idx = iz * this.gridStride + ix;
        const x = pos.getX(idx);
        const z = pos.getZ(idx);
        const { h, biome } = this.evaluateHeightAndBiome(x, z);

        this.heightField[idx] = h;
        pos.setY(idx, h);

        if (biome === 'canyon') {
          if (h < 4) color.setRGB(0.68, 0.58, 0.42);
          else if (h < 80) color.setRGB(0.65, 0.42, 0.28);
          else if (h < 220) color.setRGB(0.54, 0.32, 0.25);
          else color.setRGB(0.55, 0.50, 0.48);
        } else {
          switch (biome) {
            case 'sea':
              color.setRGB(0.11, 0.34, 0.45);
              break;
            case 'river':
              color.setRGB(0.12, 0.54, 0.72); // Bright alpine/Mediterranean turquoise rivers & lakes
              break;
            case 'coast':
              color.setRGB(0.79, 0.71, 0.51); // Warm golden beaches & limestone cliffs
              break;
            case 'plain':
              color.setRGB(0.28, 0.54, 0.27); // Rich green valleys & agricultural basins
              break;
            case 'hill':
              color.setRGB(0.45, 0.52, 0.28); // Tuscan / Iberian rolling olive & oak hills
              break;
            case 'mountain':
              color.setRGB(0.45, 0.43, 0.41); // Granite Alps & Apennines
              break;
            case 'dolomite':
              color.setRGB(0.76, 0.73, 0.70); // Iconic pale pink-white Dolomite limestone
              break;
            case 'snow':
              color.setRGB(0.93, 0.96, 1.00); // High alpine snowcaps & glaciers
              break;
            case 'volcano':
              color.setRGB(0.22, 0.19, 0.19); // Dark Etna / Vesuvius basalt slopes
              break;
          }
        }

        const jitter = ((ix * 17 + iz * 31) % 7 - 3) * 0.007;
        colors[idx * 3] = THREE.MathUtils.clamp(color.r + jitter, 0, 1);
        colors[idx * 3 + 1] = THREE.MathUtils.clamp(color.g + jitter, 0, 1);
        colors[idx * 3 + 2] = THREE.MathUtils.clamp(color.b + jitter, 0, 1);
      }
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const detailTex = this.createTerrainDetailTexture();
    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: detailTex,
      flatShading: true
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.group.add(mesh);
  }

  private buildOcean(): void {
    const waterGeom = new THREE.PlaneGeometry(this.mapHalfSize * 4.5, this.mapHalfSize * 4.5, 1, 1);
    waterGeom.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshPhongMaterial({
      color: this.meta.waterColor,
      emissive: 0x031826,
      specular: this.meta.waterSpecular,
      shininess: 68,
      transparent: true,
      opacity: 0.93
    });

    const water = new THREE.Mesh(waterGeom, waterMat);
    water.position.y = this.seaLevel;
    water.matrixAutoUpdate = false;
    water.updateMatrix();
    this.group.add(water);
  }

  /** Dense European & Italian urban skylines (single InstancedMesh draw call!) */
  private buildUrbanClusters(): void {
    const cities = this.meta.cities;
    if (cities.length === 0) return;

    const total = cities.reduce((acc, c) => acc + c.count, 0);
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xebe2d0 });
    const inst = new THREE.InstancedMesh(geom, mat, total);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    let cursor = 0;
    for (const city of cities) {
      for (let i = 0; i < city.count; i++) {
        const angle = (i / city.count) * Math.PI * 2 + i * 0.47;
        const dist = 34 + ((i * 53) % city.spread);
        const bx = city.x + Math.cos(angle) * dist;
        const bz = city.z + Math.sin(angle) * dist;
        const groundY = this.getTerrainHeight(bx, bz);
        if (groundY < 3) {
          dummy.scale.set(0, 0, 0);
        } else {
          const isCenterTower = i < 5;
          const w = (isCenterTower ? 18 : 13) + (i % 4) * 5;
          const h = (isCenterTower ? 28 : 11) + (i % 5) * 6;
          dummy.position.set(bx, groundY + h * 0.42, bz);
          dummy.rotation.set(0, angle, 0);
          dummy.scale.set(w, h, w);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(cursor, dummy.matrix);
        tint.setHex(i % 3 === 0 ? 0xd98e68 : i % 3 === 1 ? 0xebe3d3 : 0xc5ccd4);
        inst.setColorAt(cursor, tint);
        cursor++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    this.group.add(inst);
  }

  /** Builds realistic military airbase runways with white markings & glowing approach beacons */
  private buildAirbaseRunways(): void {
    if (this.meta.airbases.length === 0) return;

    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x2b3036 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x39ff88 });
    const hangarMat = new THREE.MeshLambertMaterial({ color: 0x5c6670 });

    for (const ab of this.meta.airbases) {
      const groundY = Math.max(4, this.getTerrainHeight(ab.x, ab.z));
      const g = new THREE.Group();
      g.position.set(ab.x, groundY + 2.5, ab.z);
      g.rotation.y = ab.yaw;

      // 460m x 36m runway tarmac slab
      const tarmac = new THREE.Mesh(new THREE.BoxGeometry(38, 3, 460), asphaltMat);
      g.add(tarmac);

      // Painted dashed centerline
      for (let z = -190; z <= 190; z += 42) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.4, 18), stripeMat);
        dash.position.set(0, 0.2, z);
        g.add(dash);
      }

      // Twin hardened aircraft shelters beside runway
      for (const z of [-90, 20, 110]) {
        const shelter = new THREE.Mesh(new THREE.BoxGeometry(28, 12, 34), hangarMat);
        shelter.position.set(42, 6, z);
        g.add(shelter);
      }

      // Glowing green approach threshold beacons at both ends
      for (const z of [-232, 232]) {
        for (const x of [-18, 18]) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(2.8, 6, 4), beaconMat);
          b.position.set(x, 3.5, z);
          g.add(b);
        }
      }

      this.group.add(g);
    }
  }

  /** Populates Tuscan, Alpine, and European hills/plains with ~1,000 low-poly pine/cypress trees (1 draw call!) */
  private buildInstancedForests(): void {
    const count = this.meta.id === 'europe' ? 1100 : 900;
    const coneGeom = new THREE.ConeGeometry(10, 32, 5);
    coneGeom.translate(0, 16, 0);
    const treeMat = new THREE.MeshLambertMaterial({ color: 0x265429, flatShading: true });
    const inst = new THREE.InstancedMesh(coneGeom, treeMat, count);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    let placed = 0;
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const limit = this.mapHalfSize * 0.88;
    for (let attempts = 0; attempts < count * 5 && placed < count; attempts++) {
      const tx = (rand() * 2 - 1) * limit;
      const tz = (rand() * 2 - 1) * limit;
      const h = this.getTerrainHeight(tx, tz);
      // Trees grow on fertile plains, hills, and lower alpine slopes (12m .. 220m)
      if (h > 14 && h < 235) {
        const sc = 0.8 + rand() * 0.9;
        dummy.position.set(tx, h - 1.5, tz);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.set(sc, sc * (0.9 + rand() * 0.4), sc);
        dummy.updateMatrix();
        inst.setMatrixAt(placed, dummy.matrix);
        tint.setRGB(0.14 + rand() * 0.12, 0.34 + rand() * 0.18, 0.14 + rand() * 0.08);
        inst.setColorAt(placed, tint);
        placed++;
      }
    }

    inst.count = placed;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    this.group.add(inst);
  }

  /** Glowing magma vents & rising ash plumes on Mount Etna, Mount Vesuvius & Stromboli */
  private buildVolcanoDetails(): void {
    if (this.meta.id !== 'italy') return;

    const vents = [
      { x: 0.17 * this.mapHalfSize,  z: 0.82 * this.mapHalfSize,  r: 52 }, // Mt. Etna
      { x: 0.13 * this.mapHalfSize,  z: 0.25 * this.mapHalfSize,  r: 34 }, // Mt. Vesuvius
      { x: 0.155 * this.mapHalfSize, z: 0.655 * this.mapHalfSize, r: 18 }  // Stromboli
    ];
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    for (const v of vents) {
      const y = this.getTerrainHeight(v.x, v.z) + 6;
      const disk = new THREE.Mesh(new THREE.CircleGeometry(v.r, 14), lavaMat);
      disk.rotation.x = -Math.PI / 2;
      disk.position.set(v.x, y, v.z);
      this.group.add(disk);
      this.volcanoVents.push(new THREE.Vector3(v.x, y + 8, v.z));
    }
  }

  /** Loads all Blender-exported 3D Landmarks for Italy (6) and Europe (7) */
  private async loadBlenderLandmarks(): Promise<void> {
    if (this.meta.landmarks.length === 0) return;

    const loader = new GLTFLoader();
    const draco = new DRACOLoader();
    draco.setDecoderPath('./draco/');
    loader.setDRACOLoader(draco);

    await Promise.all(
      this.meta.landmarks.map(async (lm) => {
        try {
          const gltf = await loader.loadAsync(lm.modelUrl);
          const obj = gltf.scene;
          const groundY = Math.max(0, this.getTerrainHeight(lm.x, lm.z));
          obj.position.set(lm.x, groundY + (lm.yOffset ?? -2), lm.z);
          obj.scale.setScalar(lm.scale);
          obj.rotation.y = lm.yaw ?? 0;
          this.group.add(obj);

          // Leave Messina Bridge center clear so players can fly straight UNDER the suspension span!
          if (lm.id !== 'messina') {
            this.solidColliders.push({
              center: new THREE.Vector3(lm.x, groundY + 42, lm.z),
              radius: 42
            });
          }
        } catch {
          // Non-fatal fallback
        }
      })
    );

    draco.dispose();
  }

  private buildCanyonRockArches(): void {
    const specs = [
      { x: 18,   z: -240, yaw: 0.15,  span: 95,  height: 112, thick: 22 },
      { x: -165, z:  460, yaw: -0.45, span: 105, height: 125, thick: 24 },
      { x: 265,  z:  110, yaw: 1.25,  span: 88,  height: 104, thick: 20 }
    ];

    const archMat = new THREE.MeshLambertMaterial({ color: 0x9c553b, flatShading: true });
    for (const spec of specs) {
      const baseY = Math.max(-5, this.getTerrainHeight(spec.x, spec.z) - 8);
      const archGroup = new THREE.Group();
      archGroup.position.set(spec.x, baseY, spec.z);
      archGroup.rotation.y = spec.yaw;

      const torusGeom = new THREE.TorusGeometry(spec.span, spec.thick, 7, 14, Math.PI);
      torusGeom.scale(1.0, spec.height / spec.span, 1.15);
      archGroup.add(new THREE.Mesh(torusGeom, archMat));

      const pillarGeom = new THREE.CylinderGeometry(spec.thick * 0.95, spec.thick * 1.45, 50, 7);
      const lp = new THREE.Mesh(pillarGeom, archMat);
      lp.position.set(-spec.span, -22, 0);
      const rp = new THREE.Mesh(pillarGeom, archMat);
      rp.position.set(spec.span, -22, 0);
      archGroup.add(lp, rp);

      archGroup.updateMatrixWorld(true);
      this.group.add(archGroup);

      const steps = 11;
      for (let i = 0; i <= steps; i++) {
        const theta = (i / steps) * Math.PI;
        const localPos = new THREE.Vector3(Math.cos(theta) * spec.span, Math.sin(theta) * spec.height, 0);
        localPos.applyAxisAngle(new THREE.Vector3(0, 1, 0), spec.yaw);
        localPos.add(new THREE.Vector3(spec.x, baseY, spec.z));
        this.solidColliders.push({ center: localPos, radius: spec.thick * 0.92 });
      }
    }
  }

  private buildSkyDome(): void {
    const skyGeom = new THREE.SphereGeometry(18000, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.58, 0.44, -0.68).normalize() },
        uZenithColor: { value: new THREE.Color(this.meta.skyZenith) },
        uHorizonColor: { value: new THREE.Color(this.meta.skyHorizon) },
        uGroundHaze: { value: new THREE.Color(0xc8d8e4) }
      },
      vertexShader: /* glsl */ `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(wp.xyz);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uSunDir;
        uniform vec3 uZenithColor;
        uniform vec3 uHorizonColor;
        uniform vec3 uGroundHaze;
        varying vec3 vWorldDir;

        void main() {
          vec3 dir = normalize(vWorldDir);
          float h = dir.y;
          vec3 col = mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), 0.56));
          if (h < 0.0) {
            col = mix(uHorizonColor, uGroundHaze, clamp(-h * 4.0, 0.0, 1.0));
          }
          float sunDot = max(dot(dir, uSunDir), 0.0);
          col += vec3(1.0, 0.90, 0.72) * pow(sunDot, 12.0) * 0.35;
          col += vec3(1.0, 0.97, 0.88) * smoothstep(0.9965, 0.9994, sunDot) * 1.4;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    const sky = new THREE.Mesh(skyGeom, skyMat);
    sky.frustumCulled = false;
    this.group.add(sky);
  }

  private buildBillboardClouds(): void {
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
      grad.addColorStop(0, 'rgba(255, 253, 248, 0.68)');
      grad.addColorStop(0.55, 'rgba(235, 244, 255, 0.30)');
      grad.addColorStop(1, 'rgba(235, 244, 255, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 128, 128);
    }

    const tex = new THREE.CanvasTexture(canvas);
    const cloudGeom = new THREE.PlaneGeometry(1, 1);
    const cloudMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide
    });

    const isHuge = this.mapHalfSize > 3000;
    const count = isHuge ? 92 : 48;
    const clouds = new THREE.InstancedMesh(cloudGeom, cloudMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 7) * 0.41;
      const radius = (isHuge ? 650 : 380) + ((i * 571) % Math.round(this.mapHalfSize * 0.92));
      const y = (isHuge ? 820 : 450) + ((i * 113) % (isHuge ? 520 : 210));
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.rotation.set(Math.PI / 2, 0, angle);
      const scaleMult = isHuge ? 2.1 : 1.0;
      dummy.scale.set((260 + ((i * 47) % 260)) * scaleMult, (150 + ((i * 31) % 150)) * scaleMult, 1);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }

    clouds.instanceMatrix.needsUpdate = true;
    clouds.frustumCulled = false;
    this.group.add(clouds);
  }

  /** Fast O(1) bilinear heightmap lookup */
  public getTerrainHeight(x: number, z: number): number {
    const half = this.mapHalfSize;
    const fx = THREE.MathUtils.clamp((x + half) / this.cellSize, 0, this.gridSegments - 0.001);
    const fz = THREE.MathUtils.clamp((z + half) / this.cellSize, 0, this.gridSegments - 0.001);

    const ix = Math.floor(fx);
    const iz = Math.floor(fz);
    const tx = fx - ix;
    const tz = fz - iz;

    const i00 = iz * this.gridStride + ix;
    const i10 = i00 + 1;
    const i01 = i00 + this.gridStride;
    const i11 = i01 + 1;

    const h0 = this.heightField[i00] * (1 - tx) + this.heightField[i10] * tx;
    const h1 = this.heightField[i01] * (1 - tx) + this.heightField[i11] * tx;
    return h0 * (1 - tz) + h1 * tz;
  }

  public checkCollision(pos: THREE.Vector3, radius: number): boolean {
    const floor = Math.max(this.seaLevel, this.getTerrainHeight(pos.x, pos.z));
    if (pos.y - radius <= floor) return true;

    for (let i = 0; i < this.solidColliders.length; i++) {
      const s = this.solidColliders[i];
      const r = s.radius + radius;
      if (pos.distanceToSquared(s.center) <= r * r) return true;
    }
    return false;
  }

  /** Terrain Masking raymarch against Alps/Apennines/Pyrenees/Canyon peaks & landmarks */
  public hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dist = from.distanceTo(to);
    if (dist < 15) return true;

    const steps = Math.min(28, Math.max(6, Math.ceil(dist / 65)));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      this.tmpSample.lerpVectors(from, to, t);
      const groundH = this.getTerrainHeight(this.tmpSample.x, this.tmpSample.z);
      if (this.tmpSample.y < groundH + 3.0) return false;

      for (let s = 0; s < this.solidColliders.length; s++) {
        const sph = this.solidColliders[s];
        if (this.tmpSample.distanceToSquared(sph.center) <= sph.radius * sph.radius) return false;
      }
    }
    return true;
  }
}

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MapId, MapLandmarkInfo, SphereCollider } from '../types/game';

export interface MapMetadata {
  id: MapId;
  name: string;
  subtitle: string;
  halfSize: number;
  maxCeiling: number;
  skyZenith: number;
  skyHorizon: number;
  fogColor: number;
  waterColor: number;
  waterSpecular: number;
  repairRingSpecs: Array<{ x: number; z: number; altAboveGround: number; yaw: number }>;
  captureZoneSpecs: Array<{ id: string; label: string; x: number; z: number; altAboveGround: number }>;
  blueSpawn: { x: number; z: number };
  redSpawn: { x: number; z: number };
  landmarks: MapLandmarkInfo[];
}

export const MAP_CATALOG: Record<MapId, MapMetadata> = {
  italy: {
    id: 'italy',
    name: 'ITALY — Alps to Sicily',
    subtitle: 'Real Italian Peninsula, Alps, Apennines, Rome, Venice, Vesuvius & Mt. Etna',
    halfSize: 1950,
    maxCeiling: 740,
    skyZenith: 0x0a4482,
    skyHorizon: 0x90d2f0,
    fogColor: 0x92cde8,
    waterColor: 0x0b648c,
    waterSpecular: 0x90e4ff,
    repairRingSpecs: [
      { x: -160, z: -760, altAboveGround: 115, yaw: 0.25 }, // Po Valley / Milan-Venice corridor
      { x: -120, z:  120, altAboveGround: 115, yaw: -0.4 }, // Central Apennines / Rome approach
      { x:  420, z: 1040, altAboveGround: 120, yaw: 0.6 }   // Strait of Messina / Sicily
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • ALPS / PO', x: -180, z: -880, altAboveGround: 155 },
      { id: 'B', label: 'B • ROME',      x: -40,  z:  170, altAboveGround: 145 },
      { id: 'C', label: 'C • ETNA',      x:  340, z: 1090, altAboveGround: 165 }
    ],
    blueSpawn: { x: -460, z: -1120 }, // Northern Italy / Alpine airbase
    redSpawn:  { x:  480, z:  1180 }, // Southern Italy / Sicilian approaches
    landmarks: [
      { id: 'rome',   name: 'ROME (COLOSSEUM)',   x: -55,  z:  180, modelUrl: './models/landmarks/colosseum.glb',        scale: 3.1, yaw: 0.3 },
      { id: 'venice', name: 'VENICE (SAN MARCO)', x:  135, z: -780, modelUrl: './models/landmarks/venice_campanile.glb', scale: 2.8, yaw: -0.2 },
      { id: 'alps',   name: 'DOLOMITES RADAR',    x:  55,  z: -1180, modelUrl: './models/landmarks/radar_bastion.glb',   scale: 3.0, yaw: 0.4 }
    ]
  },
  europe: {
    id: 'europe',
    name: 'EUROPE — Atlantic to Alps',
    subtitle: 'Continental Theater: UK, English Channel, France, Iberia, Alps, Italy & Nordics',
    halfSize: 2100,
    maxCeiling: 780,
    skyZenith: 0x0e3866,
    skyHorizon: 0x89bfd9,
    fogColor: 0x8dbcd4,
    waterColor: 0x0a496e,
    waterSpecular: 0x77c9ed,
    repairRingSpecs: [
      { x: -640, z: -380, altAboveGround: 120, yaw: 0.5 }, // English Channel
      { x: -160, z:   90, altAboveGround: 125, yaw: 0.0 }, // Central France / Rhine
      { x:  290, z:  520, altAboveGround: 135, yaw: -0.5 } // Alpine Pass / Northern Italy
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • LONDON', x: -690, z: -480, altAboveGround: 150 },
      { id: 'B', label: 'B • PARIS',  x: -440, z:  -60, altAboveGround: 150 },
      { id: 'C', label: 'C • ALPS',   x:  190, z:  310, altAboveGround: 185 }
    ],
    blueSpawn: { x: -820, z: -640 },
    redSpawn:  { x:  720, z:  640 },
    landmarks: [
      { id: 'paris',  name: 'PARIS (EIFFEL TOWER)', x: -450, z:  -55, modelUrl: './models/landmarks/eiffel_tower.glb',  scale: 2.6, yaw: 0.2 },
      { id: 'london', name: 'LONDON (BIG BEN)',     x: -690, z: -480, modelUrl: './models/landmarks/big_ben.glb',       scale: 2.7, yaw: 0.5 },
      { id: 'rome_e', name: 'ROME (COLOSSEUM)',     x:  445, z:  845, modelUrl: './models/landmarks/colosseum.glb',     scale: 2.6, yaw: 0.1 },
      { id: 'alps_e', name: 'SWISS ALPS RADAR',     x:  185, z:  280, modelUrl: './models/landmarks/radar_bastion.glb', scale: 2.8, yaw: 0.0 }
    ]
  },
  canyon: {
    id: 'canyon',
    name: 'CRIMSON CANYON',
    subtitle: 'Red-Rock Archipelago with 3 Fly-Through Natural Arches & Deep Gorges',
    halfSize: 1800,
    maxCeiling: 680,
    skyZenith: 0x0b3a6e,
    skyHorizon: 0x88c9e8,
    fogColor: 0x88c2df,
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
    landmarks: []
  }
};

export const MAP_LIST: MapMetadata[] = [MAP_CATALOG.italy, MAP_CATALOG.europe, MAP_CATALOG.canyon];

type Poly2D = ReadonlyArray<readonly [number, number]>;

// ---------------------------------------------------------------------------
// REAL GEOGRAPHIC COASTLINE POLYGONS (Normalized [-1, 1] x [-1, 1], -Y = North)
// ---------------------------------------------------------------------------

/** Accurate Italian Peninsula Boot + Sicily + Sardinia + Corsica + Alpine North */
const ITALY_POLYGONS: Poly2D[] = [
  // Mainland Italy (Alps arc, Liguria, Tuscany, Lazio, Campania, Calabria toe, Puglia heel, Gargano, Veneto/Trieste)
  [
    [-0.56, -0.78], [-0.38, -0.88], [-0.14, -0.92], [0.16, -0.90], [0.38, -0.80],
    [0.44, -0.64],  [0.24, -0.56],  [0.14, -0.48],  [0.06, -0.34], [0.14, -0.18],
    [0.24, -0.02],  [0.36,  0.14],  [0.48,  0.22],  [0.43,  0.29], [0.56,  0.38],
    [0.72,  0.48],  [0.74,  0.56],  [0.64,  0.57],  [0.54,  0.46], [0.44,  0.44],
    [0.46,  0.58],  [0.40,  0.74],  [0.32,  0.80],  [0.26,  0.72], [0.30,  0.56],
    [0.22,  0.40],  [0.10,  0.28],  [-0.02, 0.16],  [-0.14, 0.04], [-0.24,-0.12],
    [-0.28,-0.32],  [-0.36,-0.46],  [-0.50,-0.46],  [-0.60,-0.58]
  ],
  // Sicily (distinct triangular island across Strait of Messina)
  [
    [0.24, 0.78], [0.22, 0.94], [0.06, 0.90], [-0.12, 0.80], [0.04, 0.74]
  ],
  // Sardinia (Tyrrhenian island west of Rome)
  [
    [-0.56, 0.08], [-0.40, 0.06], [-0.38, 0.34], [-0.46, 0.44], [-0.58, 0.40], [-0.60, 0.22]
  ],
  // Corsica (just north of Sardinia across Bonifacio Strait)
  [
    [-0.52, -0.24], [-0.44, -0.22], [-0.42, -0.02], [-0.54, -0.02]
  ]
];

/** Accurate Continental Europe: Iberia, France, UK, Ireland, Central Europe, Italy, Balkans, Scandinavia */
const EUROPE_POLYGONS: Poly2D[] = [
  // Mainland Europe (Iberia -> France -> Benelux/Germany -> Denmark -> Poland/Carpathians -> Balkans -> Italy boot)
  [
    [-0.86,  0.34], [-0.84,  0.72], [-0.56,  0.78], [-0.38,  0.54], [-0.34,  0.38],
    [-0.16,  0.36], [-0.04,  0.32], [ 0.04,  0.34], [ 0.16,  0.46], [ 0.26,  0.66],
    [ 0.34,  0.74], [ 0.36,  0.62], [ 0.28,  0.46], [ 0.18,  0.34], [ 0.20,  0.24],
    [ 0.30,  0.30], [ 0.44,  0.52], [ 0.56,  0.74], [ 0.72,  0.68], [ 0.86,  0.48],
    [ 0.88, -0.18], [ 0.76, -0.52], [ 0.42, -0.52], [ 0.18, -0.44], [ 0.02, -0.50],
    [-0.08, -0.62], [-0.14, -0.46], [-0.28, -0.34], [-0.48, -0.24], [-0.66, -0.14],
    [-0.54,  0.04], [-0.56,  0.24], [-0.74,  0.26]
  ],
  // Great Britain
  [
    [-0.52, -0.66], [-0.38, -0.60], [-0.34, -0.34], [-0.40, -0.24], [-0.58, -0.24],
    [-0.56, -0.40], [-0.60, -0.52]
  ],
  // Ireland
  [
    [-0.74, -0.50], [-0.64, -0.48], [-0.64, -0.30], [-0.76, -0.32]
  ],
  // Sicily
  [
    [0.24, 0.75], [0.34, 0.76], [0.30, 0.85], [0.20, 0.80]
  ],
  // Sardinia & Corsica
  [
    [0.02, 0.48], [0.09, 0.48], [0.09, 0.68], [0.01, 0.66]
  ],
  // Southern Scandinavia (Norway / Sweden fjords across North Sea)
  [
    [-0.14, -0.94], [0.24, -0.94], [0.30, -0.64], [0.10, -0.58], [-0.12, -0.68], [-0.22, -0.82]
  ]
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

/** Signed distance in normalized coords: > 0 inside land, < 0 in ocean */
function signedDistanceToPolys(nx: number, nz: number, polys: Poly2D[]): number {
  let insideAny = false;
  let minDistSq = Infinity;
  for (let p = 0; p < polys.length; p++) {
    const poly = polys[p];
    if (pointInPolygon(nx, nz, poly)) insideAny = true;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const dSq = distToSegmentSq(nx, nz, poly[j][0], poly[j][1], poly[i][0], poly[i][1]);
      if (dSq < minDistSq) minDistSq = dSq;
    }
  }
  const d = Math.sqrt(minDistSq);
  return insideAny ? d : -d;
}

/**
 * Multi-Theater 3D World Map
 * Supports Detailed Italy, Continental Europe, and Crimson Canyon Archipelago
 * with O(1) bilinear heightmap collision, analytic colliders, Terrain Masking LoS,
 * volcanic plumes, urban blocks, and Blender 3D Landmarks.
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
    // 116x116 for Italy/Europe geographic precision (~26.9k tris), 84x84 for Canyon
    this.gridSegments = mapId === 'canyon' ? 84 : 116;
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
      this.buildVolcanoDetails();
      void this.loadBlenderLandmarks();
    }
  }

  private evaluateHeightAndBiome(x: number, z: number): { h: number; biome: 'sea' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'volcano' | 'canyon' } {
    const id = this.meta.id;
    const nx = x / this.mapHalfSize;
    const nz = z / this.mapHalfSize;

    // Shared multi-octave micro-detail noise
    const n1 = Math.sin(x * 0.0042 + 0.5) * Math.cos(z * 0.0038 - 0.3);
    const n2 = Math.sin(x * 0.0105 - z * 0.0088) * 0.5;
    const n3 = Math.cos(x * 0.021 + z * 0.019) * 0.24;
    const ridgeNoise = 1.0 - Math.abs(Math.sin(x * 0.0055 - z * 0.0048));

    if (id === 'italy') {
      const sd = signedDistanceToPolys(nx, nz, ITALY_POLYGONS);
      if (sd < -0.025) {
        return { h: -18, biome: 'sea' };
      }

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.025, 0.045);
      let h = (8 + (n1 * 0.5 + 0.5) * 26 + n2 * 10 + n3 * 5) * coastFade - (1 - coastFade) * 14;
      let biome: 'sea' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'volcano' = coastFade < 0.55 ? 'coast' : 'plain';

      if (sd > 0) {
        // 1. Po Valley flat basin (North-Central Italy: z in [-0.72, -0.48], x in [-0.46, 0.16])
        const poMask =
          Math.exp(-Math.pow((nz + 0.61) / 0.12, 2)) *
          Math.exp(-Math.pow((nx + 0.14) / 0.32, 2));

        // 2. Northern Alps & Dolomites mountain arc (nz < -0.66)
        const alpsDist = Math.max(0, (-0.64 - nz) / 0.28);
        const alpsPeak = Math.pow(alpsDist, 1.35) * (250 + ridgeNoise * 135 + n2 * 38) * (1 - poMask * 0.65);

        // 3. Apennine Spine curving along the peninsula from Liguria -> Abruzzo -> Calabria
        const apennineCurveX =
          nz < -0.35
            ? -0.25 + (nz + 0.45) * 0.9
            : nz < 0.25
              ? -0.05 + (nz + 0.35) * 0.45
              : 0.22 + (nz - 0.25) * 0.35;
        const apennineRange = nz > -0.48 && nz < 0.74 ? 1 : 0;
        const apennineFactor = apennineRange * Math.exp(-Math.pow((nx - apennineCurveX) / 0.11, 2));
        const apennineH = apennineFactor * (135 + ridgeNoise * 85 + n1 * 28);

        // 4. Gennargentu Mountains in Sardinia & Corsica peaks
        const sardPeak =
          Math.exp(-Math.pow((nx + 0.48) / 0.11, 2) - Math.pow((nz - 0.22) / 0.16, 2)) * (130 + ridgeNoise * 55) +
          Math.exp(-Math.pow((nx + 0.48) / 0.08, 2) - Math.pow((nz + 0.12) / 0.10, 2)) * (145 + ridgeNoise * 50);

        // 5. Iconic Volcanoes: Mount Etna (Sicily) & Mount Vesuvius (Bay of Naples)
        const etnaD = Math.hypot(nx - 0.18, nz - 0.81);
        const vesuvD = Math.hypot(nx - 0.14, nz - 0.24);
        let volcanoH = 0;
        if (etnaD < 0.11) {
          const t = 1 - etnaD / 0.11;
          volcanoH = Math.max(volcanoH, t * t * 320 - (etnaD < 0.018 ? 45 : 0)); // Crater dip!
        }
        if (vesuvD < 0.075) {
          const t = 1 - vesuvD / 0.075;
          volcanoH = Math.max(volcanoH, t * t * 215 - (vesuvD < 0.013 ? 30 : 0));
        }

        h += (alpsPeak + apennineH + sardPeak + volcanoH) * coastFade;
        h = THREE.MathUtils.lerp(h, 14 + n3 * 4, poMask * 0.72);

        if (volcanoH > 85) biome = 'volcano';
        else if (h > 225) biome = 'snow';
        else if (h > 115) biome = 'mountain';
        else if (h > 42) biome = 'hill';
        else if (sd < 0.032) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'europe') {
      const sd = signedDistanceToPolys(nx, nz, EUROPE_POLYGONS);
      if (sd < -0.02) {
        return { h: -18, biome: 'sea' };
      }

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.02, 0.045);
      let h = (10 + (n1 * 0.5 + 0.5) * 24 + n2 * 10 + n3 * 4) * coastFade - (1 - coastFade) * 14;
      let biome: 'sea' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'volcano' = coastFade < 0.55 ? 'coast' : 'plain';

      if (sd > 0) {
        // 1. The Alps (Switzerland / Austria / N. Italy / SE France)
        const alps = Math.exp(-Math.pow((nx - 0.10) / 0.20, 2) - Math.pow((nz - 0.17) / 0.095, 2)) * (295 + ridgeNoise * 115);
        // 2. Pyrenees (Spain / France border)
        const pyrenees = Math.exp(-Math.pow((nx + 0.50) / 0.14, 2) - Math.pow((nz - 0.33) / 0.055, 2)) * (215 + ridgeNoise * 75);
        // 3. Carpathians & Balkans (Eastern Europe)
        const carpathians = Math.exp(-Math.pow((nx - 0.56) / 0.16, 2) - Math.pow((nz - 0.18) / 0.14, 2)) * (195 + ridgeNoise * 70);
        // 4. Scandinavian Kjolen Mountains (Far North)
        const nordic = Math.exp(-Math.pow((nx - 0.02) / 0.22, 2) - Math.pow((nz + 0.80) / 0.12, 2)) * (210 + ridgeNoise * 75);
        // 5. Scottish Highlands & Iberian Meseta plateau
        const highlands = Math.exp(-Math.pow((nx + 0.50) / 0.09, 2) - Math.pow((nz + 0.56) / 0.09, 2)) * (135 + ridgeNoise * 45);
        const iberia = Math.exp(-Math.pow((nx + 0.66) / 0.18, 2) - Math.pow((nz - 0.55) / 0.16, 2)) * (78 + n1 * 24);
        // 6. Italian Apennines spine
        const apennines = Math.exp(-Math.pow((nx - 0.22) / 0.06, 2) - Math.pow((nz - 0.50) / 0.18, 2)) * (145 + ridgeNoise * 45);

        h += (alps + pyrenees + carpathians + nordic + highlands + iberia + apennines) * coastFade;

        if (h > 225) biome = 'snow';
        else if (h > 120) biome = 'mountain';
        else if (h > 50 || iberia > 35) biome = 'hill';
        else if (sd < 0.026) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    // Default: Crimson Canyon Archipelago
    const canyonCenter = Math.sin(z * 0.0022) * 340 + Math.cos(z * 0.0011) * 140;
    const distFromCanyon = Math.abs(x - canyonCenter);
    const crossCenter = Math.cos(x * 0.0021) * 260;
    const distFromCross = Math.abs(z - crossCenter);
    const corridorFactor = Math.min(
      THREE.MathUtils.smoothstep(distFromCanyon, 115, 360),
      THREE.MathUtils.smoothstep(distFromCross, 130, 380)
    );

    const ridge = 1.0 - Math.abs(Math.sin(x * 0.0024 - z * 0.0019));
    let height = (n1 * 0.5 + 0.5) * 195 + n2 * 70 + n3 * 34 + Math.pow(ridge, 2.2) * 170;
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
              color.setRGB(0.14, 0.36, 0.44);
              break;
            case 'coast':
              color.setRGB(0.76, 0.69, 0.49); // Mediterranean golden beach
              break;
            case 'plain':
              color.setRGB(0.30, 0.55, 0.28); // Lush green valleys & plains
              break;
            case 'hill':
              color.setRGB(0.46, 0.53, 0.29); // Tuscan / Iberian rolling hills
              break;
            case 'mountain':
              color.setRGB(0.46, 0.44, 0.42); // Alpine granite & rock
              break;
            case 'snow':
              color.setRGB(0.91, 0.94, 0.98); // Snow-capped Alpine peaks
              break;
            case 'volcano':
              color.setRGB(0.24, 0.20, 0.20); // Dark Etna / Vesuvius volcanic basalt
              break;
          }
        }

        const jitter = ((ix * 17 + iz * 31) % 7 - 3) * 0.008;
        colors[idx * 3] = THREE.MathUtils.clamp(color.r + jitter, 0, 1);
        colors[idx * 3 + 1] = THREE.MathUtils.clamp(color.g + jitter, 0, 1);
        colors[idx * 3 + 2] = THREE.MathUtils.clamp(color.b + jitter, 0, 1);
      }
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      flatShading: true
    });

    const mesh = new THREE.Mesh(geom, mat);
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    this.group.add(mesh);
  }

  private buildOcean(): void {
    const waterGeom = new THREE.PlaneGeometry(this.mapHalfSize * 3.6, this.mapHalfSize * 3.6, 1, 1);
    waterGeom.rotateX(-Math.PI / 2);

    const waterMat = new THREE.MeshPhongMaterial({
      color: this.meta.waterColor,
      emissive: 0x031826,
      specular: this.meta.waterSpecular,
      shininess: 60,
      transparent: true,
      opacity: 0.92
    });

    const water = new THREE.Mesh(waterGeom, waterMat);
    water.position.y = this.seaLevel;
    water.matrixAutoUpdate = false;
    water.updateMatrix();
    this.group.add(water);
  }

  /** Lightweight Mediterranean / European urban block clusters around major cities (1 InstancedMesh draw call!) */
  private buildUrbanClusters(): void {
    const cities =
      this.meta.id === 'italy'
        ? [
            { x: -340, z: -840, count: 28 }, // Milan
            { x: -55,  z:  180, count: 32 }, // Rome
            { x:  135, z: -780, count: 22 }, // Venice
            { x: -165, z: -320, count: 22 }, // Florence
            { x:  195, z:  420, count: 26 }, // Naples
            { x:   70, z: 1460, count: 18 }  // Palermo
          ]
        : [
            { x: -690, z: -480, count: 28 }, // London
            { x: -450, z:  -55, count: 32 }, // Paris
            { x: -1300, z: 1080, count: 22 }, // Madrid
            { x:  240, z: -560, count: 26 }, // Berlin
            { x:  445, z:  845, count: 24 }  // Rome
          ];

    const total = cities.reduce((acc, c) => acc + c.count, 0);
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xe6dcc8 });
    const inst = new THREE.InstancedMesh(geom, mat, total);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    let cursor = 0;
    for (const city of cities) {
      for (let i = 0; i < city.count; i++) {
        const angle = (i / city.count) * Math.PI * 2 + i * 0.4;
        const dist = 26 + ((i * 37) % 115);
        const bx = city.x + Math.cos(angle) * dist;
        const bz = city.z + Math.sin(angle) * dist;
        const groundY = this.getTerrainHeight(bx, bz);
        if (groundY < 2) {
          dummy.scale.set(0, 0, 0);
        } else {
          const w = 10 + (i % 4) * 4;
          const h = 8 + (i % 5) * 4.5;
          dummy.position.set(bx, groundY + h * 0.45, bz);
          dummy.rotation.set(0, angle, 0);
          dummy.scale.set(w, h, w);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(cursor, dummy.matrix);
        tint.setHex(i % 3 === 0 ? 0xd99673 : 0xe5dfd1); // Terracotta roofs + stone walls
        inst.setColorAt(cursor, tint);
        cursor++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    this.group.add(inst);
  }

  /** Adds glowing magma vents to Mount Etna & Mount Vesuvius on the Italy map */
  private buildVolcanoDetails(): void {
    if (this.meta.id !== 'italy') return;

    const vents = [
      { x: 0.18 * this.mapHalfSize, z: 0.81 * this.mapHalfSize, r: 24 }, // Mt. Etna
      { x: 0.14 * this.mapHalfSize, z: 0.24 * this.mapHalfSize, r: 16 }  // Mt. Vesuvius
    ];
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    for (const v of vents) {
      const y = this.getTerrainHeight(v.x, v.z) + 4;
      const disk = new THREE.Mesh(new THREE.CircleGeometry(v.r, 12), lavaMat);
      disk.rotation.x = -Math.PI / 2;
      disk.position.set(v.x, y, v.z);
      this.group.add(disk);
      this.volcanoVents.push(new THREE.Vector3(v.x, y + 6, v.z));
    }
  }

  /** Loads Blender-exported 3D Landmarks (Colosseum, Eiffel Tower, Big Ben, Venice, Alps Radar) */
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

          // Add collision sphere around landmark structure
          this.solidColliders.push({
            center: new THREE.Vector3(lm.x, groundY + 35, lm.z),
            radius: 34
          });
        } catch {
          // Non-fatal if a landmark file is unavailable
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
    const skyGeom = new THREE.SphereGeometry(4400, 24, 16);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.58, 0.46, -0.66).normalize() },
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
          vec3 col = mix(uHorizonColor, uZenithColor, pow(clamp(h, 0.0, 1.0), 0.58));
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
      grad.addColorStop(0, 'rgba(255, 253, 248, 0.65)');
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

    const count = 48;
    const clouds = new THREE.InstancedMesh(cloudGeom, cloudMat, count);
    const dummy = new THREE.Object3D();

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 5) * 0.37;
      const radius = 380 + ((i * 271) % 1550);
      const y = 450 + ((i * 83) % 210);
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.rotation.set(Math.PI / 2, 0, angle);
      dummy.scale.set(260 + ((i * 47) % 240), 150 + ((i * 31) % 130), 1);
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

  /** Terrain Masking raymarch against Alps/Apennines/Canyon peaks & landmarks */
  public hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dist = from.distanceTo(to);
    if (dist < 15) return true;

    const steps = Math.min(24, Math.max(6, Math.ceil(dist / 55)));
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

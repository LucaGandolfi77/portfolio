import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js';
import { MapId, MapLandmarkInfo, MapSizeId, SphereCollider } from '../types/game';
import { AFRICA_POLY, EUROPE_POLY, EUROPE_ISLANDS_POLY, ITALY_POLY, WORLD_POLY } from './MapPolygons';
import {
  AFRICA_CITIES,
  ASTEROID_OUTPOSTS,
  CitySeed,
  EUROPE_CITIES,
  ITALY_CITIES,
  JAPAN_PACIFIC_CITIES,
  MARS_OUTPOSTS,
  MOON_OUTPOSTS,
  WORLD_CITIES
} from './CityData';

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
  tier?: 'major' | 'city' | 'town';
  /** World Y used by the HUD label overlay, filled once the heightfield exists. */
  labelY?: number;
}

export interface SoloWaypointSpec {
  label: string;
  x: number;
  z: number;
  altAboveGround: number;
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
  /** Keep this map's own sky/fog palette instead of the weather preset sky. */
  mapSkyOverride?: boolean;
  repairRingSpecs: Array<{ x: number; z: number; altAboveGround: number; yaw: number }>;
  captureZoneSpecs: Array<{ id: string; label: string; x: number; z: number; altAboveGround: number }>;
  soloWaypoints: SoloWaypointSpec[];
  blueSpawn: { x: number; z: number };
  redSpawn: { x: number; z: number };
  landmarks: MapLandmarkInfo[];
  cities: CityClusterSpec[];
  airbases: AirbaseSpec[];
}

export interface MapSizeOption {
  id: MapSizeId;
  name: string;
  scale: number;
  desc: string;
}

export const MAP_SIZE_OPTIONS: MapSizeOption[] = [
  { id: 'standard', name: 'STANDARD 4×', scale: 1, desc: 'The new 4× original theatre (200 km Italy, 360 km World)' },
  { id: 'large', name: 'LARGE 5×', scale: 1.25, desc: '5× original theatre' },
  { id: 'huge', name: 'HUGE 6×', scale: 1.5, desc: '6× original theatre' },
  { id: 'colossal', name: 'COLOSSAL 7×', scale: 1.75, desc: '7× original theatre' },
  { id: 'insane', name: 'INSANE 8×', scale: 2, desc: '8× original theatre' }
];

export function getMapSizeOption(id: MapSizeId): MapSizeOption {
  return MAP_SIZE_OPTIONS.find((option) => option.id === id) ?? MAP_SIZE_OPTIONS[0];
}

function cloneCitySeeds(seeds: CitySeed[]): CityClusterSpec[] {
  return seeds.map((seed) => ({ ...seed }));
}

export const MAP_CATALOG: Record<MapId, MapMetadata> = {
  italy: {
    id: 'italy',
    name: 'ITALY (200×200 km)',
    subtitle: '4× Detailed Peninsula: Alps, Po Valley, Lakes, Apennines, 114 Labelled Cities & Towns, Roads, Vesuvius, Etna & Messina Bridge',
    halfSize: 10000, // authored compact frame, scaled to the 200 km theatre by WORLD_SCALE
    maxCeiling: 2600,
    skyZenith: 0x083e7c,
    skyHorizon: 0x90d3f2,
    fogColor: 0x92cee8,
    fogDensity: 0.000040,
    waterColor: 0x0a5f88,
    waterSpecular: 0x96e8ff,
    repairRingSpecs: [
      { x: -1200, z: -5200, altAboveGround: 175, yaw: 0.25 },
      { x:  1150, z: -4800, altAboveGround: 165, yaw: -0.3 },
      { x:  -700, z: -1200, altAboveGround: 175, yaw: 0.4  },
      { x:   300, z:  1450, altAboveGround: 175, yaw: -0.5 },
      { x:  2450, z:  6750, altAboveGround: 185, yaw: 0.6  }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • ALPS / PO',     x: -1000, z: -5100, altAboveGround: 225 },
      { id: 'B', label: 'B • ROME / LAZIO',  x:  -300, z:  1050, altAboveGround: 210 },
      { id: 'C', label: 'C • NAPLES / ETNA', x:  1500, z:  4400, altAboveGround: 225 }
    ],
    soloWaypoints: [
      { label: 'MONT BLANC PASS', x: -3400, z: -7200, altAboveGround: 220 },
      { label: 'MILAN DUOMO',     x: -2040, z: -5600, altAboveGround: 185 },
      { label: 'LAKE GARDA',      x:  -550, z: -6100, altAboveGround: 165 },
      { label: 'DOLOMITES PEAKS', x:   850, z: -7250, altAboveGround: 240 },
      { label: 'VENICE LAGOON',   x:  1140, z: -4780, altAboveGround: 160 },
      { label: 'BOLOGNA HILLS',   x:  -620, z: -3750, altAboveGround: 170 },
      { label: 'FLORENCE ARNO',   x:  -950, z: -2150, altAboveGround: 170 },
      { label: 'PISA TOWER',      x: -1620, z: -2100, altAboveGround: 165 },
      { label: 'ROME COLOSSEUM',  x:  -300, z:  1120, altAboveGround: 170 },
      { label: 'VESUVIUS CRATER', x:  1280, z:  2480, altAboveGround: 230 },
      { label: 'GARGANO COAST',   x:  3800, z:  2600, altAboveGround: 180 },
      { label: 'MESSINA BRIDGE',  x:  2520, z:  7200, altAboveGround: 120 },
      { label: 'MT. ETNA SUMMIT', x:  1720, z:  8150, altAboveGround: 260 },
      { label: 'PALERMO BAY',     x:   320, z:  7620, altAboveGround: 175 }
    ],
    blueSpawn: { x: -1150, z: -1950 },
    redSpawn:  { x:  1050, z:  2050 },
    landmarks: [
      { id: 'rome',    name: 'ROME • COLOSSEUM',     x:  -300, z:  1120, modelUrl: './models/landmarks/colosseum.glb',        scale: 7.5, yaw: 0.3  },
      { id: 'venice',  name: 'VENICE • SAN MARCO',   x:  1140, z: -4780, modelUrl: './models/landmarks/venice_campanile.glb', scale: 7.0, yaw: -0.2 },
      { id: 'pisa',    name: 'PISA • LEANING TOWER', x: -1620, z: -2100, modelUrl: './models/landmarks/leaning_tower.glb',    scale: 6.8, yaw: 0.4  },
      { id: 'milan',   name: 'MILAN • DUOMO',        x: -2040, z: -5600, modelUrl: './models/landmarks/duomo_milan.glb',      scale: 7.2, yaw: 0.1  },
      { id: 'messina', name: 'MESSINA BRIDGE',       x:  2520, z:  7200, modelUrl: './models/landmarks/messina_bridge.glb',   scale: 5.4, yaw: 0.45, yOffset: 3 },
      { id: 'alps',    name: 'DOLOMITES RADAR',      x:   520, z: -7350, modelUrl: './models/landmarks/radar_bastion.glb',    scale: 7.0, yaw: 0.4  }
    ],
    cities: cloneCitySeeds(ITALY_CITIES),
    airbases: [
      { name: 'AVIANO AB',       x:   580, z: -5720, yaw:  0.35 },
      { name: 'PRATICA DI MARE', x:  -380, z:  1620, yaw: -0.45 },
      { name: 'SIGONELLA AB',    x:  1600, z:  8580, yaw:  0.15 }
    ]
  },

  europe: {
    id: 'europe',
    name: 'EUROPE (280×280 km)',
    subtitle: '4× Detailed Continent: UK, Ireland, France, Iberia, Alps, Germany, Italy, Greece, 194 Labelled Cities & Towns, Roads & 7 Monuments',
    halfSize: 14000, // authored compact frame, scaled to the 280 km theatre by WORLD_SCALE
    maxCeiling: 3200,
    skyZenith: 0x0c3462,
    skyHorizon: 0x89bfd9,
    fogColor: 0x8dbcd4,
    fogDensity: 0.000030,
    waterColor: 0x094468,
    waterSpecular: 0x77c9ed,
    repairRingSpecs: [
      { x: -4900, z: -3500, altAboveGround: 185, yaw: 0.5  },
      { x: -3300, z:  -640, altAboveGround: 185, yaw: 0.1  },
      { x:  1360, z: -3700, altAboveGround: 185, yaw: -0.3 },
      { x:  1280, z:  2100, altAboveGround: 215, yaw: 0.4  },
      { x: -6700, z:  5900, altAboveGround: 185, yaw: -0.6 },
      { x:  4300, z:  6300, altAboveGround: 185, yaw: 0.2  }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • ENGLISH CHANNEL', x: -4900, z: -3700, altAboveGround: 220 },
      { id: 'B', label: 'B • PARIS / RHINE',   x: -1960, z:  -560, altAboveGround: 220 },
      { id: 'C', label: 'C • SWISS ALPS',      x:  1360, z:  2240, altAboveGround: 260 }
    ],
    soloWaypoints: [
      { label: 'LONDON BIG BEN',     x: -5360, z: -4300, altAboveGround: 195 },
      { label: 'ENGLISH CHANNEL',    x: -4400, z: -2600, altAboveGround: 160 },
      { label: 'PARIS EIFFEL',       x: -3300, z:  -560, altAboveGround: 195 },
      { label: 'AMSTERDAM COAST',    x: -2040, z: -4240, altAboveGround: 170 },
      { label: 'BERLIN GATE',        x:  2240, z: -4100, altAboveGround: 195 },
      { label: 'WARSAW PLAINS',      x:  6300, z: -4300, altAboveGround: 180 },
      { label: 'VIENNA DANUBE',      x:  4300, z:  -360, altAboveGround: 185 },
      { label: 'SWISS ALPS PASS',    x:  1320, z:  2160, altAboveGround: 280 },
      { label: 'MILAN PO VALLEY',    x:  1680, z:  3840, altAboveGround: 180 },
      { label: 'ROME COLOSSEUM',     x:  3040, z:  6840, altAboveGround: 195 },
      { label: 'ATHENS PARTHENON',   x:  8960, z:  9240, altAboveGround: 210 },
      { label: 'BARCELONA SAGRADA',  x: -5100, z:  5700, altAboveGround: 195 },
      { label: 'MADRID MESETA',      x: -8700, z:  6840, altAboveGround: 210 },
      { label: 'PYRENEES RIDGE',     x: -6600, z:  4600, altAboveGround: 270 }
    ],
    blueSpawn: { x: -2400, z: -1650 },
    redSpawn:  { x:  1950, z:  1550 },
    landmarks: [
      { id: 'paris',     name: 'PARIS • EIFFEL TOWER', x: -3300, z:  -560, modelUrl: './models/landmarks/eiffel_tower.glb',     scale: 8.5, yaw: 0.2 },
      { id: 'london',    name: 'LONDON • BIG BEN',     x: -5360, z: -4300, modelUrl: './models/landmarks/big_ben.glb',          scale: 8.5, yaw: 0.5 },
      { id: 'berlin',    name: 'BERLIN • BRANDENBURG', x:  2240, z: -4100, modelUrl: './models/landmarks/brandenburg_gate.glb', scale: 8.2, yaw: 0.0 },
      { id: 'barcelona', name: 'BARCELONA • SAGRADA',  x: -5100, z:  5700, modelUrl: './models/landmarks/sagrada_familia.glb',  scale: 7.8, yaw: 0.3 },
      { id: 'rome_e',    name: 'ROME • COLOSSEUM',     x:  3040, z:  6840, modelUrl: './models/landmarks/colosseum.glb',        scale: 7.8, yaw: 0.1 },
      { id: 'athens',    name: 'ATHENS • PARTHENON',   x:  8960, z:  9240, modelUrl: './models/landmarks/parthenon.glb',        scale: 8.2, yaw: -0.3 },
      { id: 'alps_e',    name: 'SWISS ALPS RADAR',     x:  1320, z:  2160, modelUrl: './models/landmarks/radar_bastion.glb',    scale: 8.0, yaw: 0.0 }
    ],
    cities: cloneCitySeeds(EUROPE_CITIES),
    airbases: [
      { name: 'RAF LAKENHEATH', x: -5040, z: -5160, yaw:  0.2 },
      { name: 'RAMSTEIN AB',    x:  -360, z: -2240, yaw: -0.3 },
      { name: 'ORLY / PARIS',   x: -3240, z:   160, yaw:  0.4 },
      { name: 'AVIANO EU',      x:  2640, z:  3760, yaw:  0.1 }
    ]
  },

  africa: {
    id: 'africa',
    name: 'AFRICA (280×280 km)',
    subtitle: '4× Detailed Continent: Sahara, Nile Delta, Giza Pyramids, Atlas, Congo Basin, Kilimanjaro, Lake Victoria, 91 Labelled Cities & Cape Town',
    halfSize: 14000, // authored compact frame, scaled to the 280 km theatre by WORLD_SCALE
    maxCeiling: 3200,
    skyZenith: 0x0b4b8a,
    skyHorizon: 0xead09e,
    fogColor: 0xdecb9f,
    fogDensity: 0.000030,
    waterColor: 0x085a82,
    waterSpecular: 0xa3ecff,
    repairRingSpecs: [
      { x:  4100, z: -9200, altAboveGround: 185, yaw: 0.2  }, // Cairo / Giza
      { x: -6200, z: -8400, altAboveGround: 195, yaw: -0.4 }, // Atlas / Morocco
      { x: -2100, z:  -800, altAboveGround: 185, yaw: 0.1  }, // Congo Basin
      { x:  5600, z:  1650, altAboveGround: 225, yaw: 0.5  }, // Kilimanjaro / Rift Valley
      { x:  1200, z: 10800, altAboveGround: 185, yaw: -0.3 }  // Cape Town / Table Mountain
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • GIZA / NILE',    x:  4200, z: -9100, altAboveGround: 210 },
      { id: 'B', label: 'B • CONGO HEART',    x:  -400, z:  -400, altAboveGround: 205 },
      { id: 'C', label: 'C • KILIMANJARO',    x:  5700, z:  1750, altAboveGround: 270 }
    ],
    soloWaypoints: [
      { label: 'GIZA PYRAMIDS',      x:  4250, z: -9250, altAboveGround: 195 },
      { label: 'NILE VALLEY',        x:  4450, z: -6100, altAboveGround: 165 },
      { label: 'ATLAS MOUNTAINS',    x: -6400, z: -8800, altAboveGround: 245 },
      { label: 'SAHARA DUNES',       x: -3600, z: -5400, altAboveGround: 175 },
      { label: 'LAGOS COAST',        x: -4400, z: -1500, altAboveGround: 165 },
      { label: 'CONGO RAINFOREST',   x:  -300, z:  -350, altAboveGround: 170 },
      { label: 'LAKE VICTORIA',      x:  4350, z:   700, altAboveGround: 165 },
      { label: 'MT. KILIMANJARO',    x:  5750, z:  1750, altAboveGround: 290 },
      { label: 'ETHIOPIAN PEAKS',    x:  6950, z: -2800, altAboveGround: 255 },
      { label: 'MADAGASCAR STRAIT',  x:  8650, z:  6400, altAboveGround: 175 },
      { label: 'JOHANNESBURG',       x:  2850, z:  8850, altAboveGround: 190 },
      { label: 'CAPE OF GOOD HOPE',  x:   650, z: 11450, altAboveGround: 180 }
    ],
    blueSpawn: { x:  1800, z: -2600 },
    redSpawn:  { x:  -950, z:  1450 },
    landmarks: [
      { id: 'giza',      name: 'CAIRO • GIZA PYRAMIDS', x:  4250, z: -9250, modelUrl: './models/landmarks/pyramids_giza.glb',  scale: 10.0, yaw: 0.2 },
      { id: 'kili_rad',  name: 'KILIMANJARO OUTPOST',   x:  5550, z:  1620, modelUrl: './models/landmarks/radar_bastion.glb',  scale: 8.5, yaw: -0.4 },
      { id: 'cape_rad',  name: 'CAPE TOWN RADAR',       x:   650, z: 11350, modelUrl: './models/landmarks/radar_bastion.glb',  scale: 8.5, yaw: 0.5 }
    ],
    cities: cloneCitySeeds(AFRICA_CITIES),
    airbases: [
      { name: 'CAIRO WEST AB', x:  3800, z: -8850, yaw:  0.15 },
      { name: 'NAIROBI AB',    x:  5300, z:   780, yaw: -0.45 },
      { name: 'CAPE AIRBASE',  x:   950, z: 10950, yaw:  0.30 }
    ]
  },

  world: {
    id: 'world',
    name: 'WORLD MAP (90×90 km)',
    subtitle: '4× Detailed Global Theater: Americas, Europe, Africa, Asia, Australia, Himalayas, 161 Labelled Cities & 7 World Wonders!',
    halfSize: 18000, // authored compact frame, scaled to the 360 km theatre by WORLD_SCALE
    maxCeiling: 3800,
    skyZenith: 0x062958,
    skyHorizon: 0x7bc2e8,
    fogColor: 0x82c0e0,
    fogDensity: 0.000024,
    waterColor: 0x07426b,
    waterSpecular: 0x8ae0ff,
    repairRingSpecs: [
      { x: -8200, z: -3800, altAboveGround: 205, yaw: 0.2  }, // New York / Atlantic
      { x:  -100, z: -4900, altAboveGround: 205, yaw: 0.0  }, // Europe / Paris
      { x:  1850, z: -1350, altAboveGround: 205, yaw: -0.4 }, // Africa / Giza
      { x:  8100, z: -2800, altAboveGround: 260, yaw: 0.3  }, // Himalayas
      { x: 13200, z: -3400, altAboveGround: 195, yaw: -0.5 }, // Tokyo / Japan
      { x: 12600, z:  7200, altAboveGround: 195, yaw: 0.4  }, // Sydney / Australia
      { x: -5600, z:  5400, altAboveGround: 205, yaw: 0.1  }  // South America / Rio
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • NEW YORK', x: -8200, z: -3800, altAboveGround: 230 },
      { id: 'B', label: 'B • EUROPE',   x:   250, z: -4800, altAboveGround: 230 },
      { id: 'C', label: 'C • AFRICA',   x:  1850, z: -1250, altAboveGround: 230 }
    ],
    soloWaypoints: [
      { label: 'NEW YORK • LIBERTY',  x: -8200, z: -3800, altAboveGround: 200 },
      { label: 'NORTH ATLANTIC',      x: -4200, z: -4600, altAboveGround: 175 },
      { label: 'PARIS • EIFFEL',      x:  -120, z: -5050, altAboveGround: 205 },
      { label: 'ROME • COLOSSEUM',    x:   950, z: -3800, altAboveGround: 195 },
      { label: 'CAIRO • PYRAMIDS',    x:  1950, z: -1450, altAboveGround: 200 },
      { label: 'KILIMANJARO AFRICA',  x:  2450, z:  2800, altAboveGround: 260 },
      { label: 'ARABIAN GULF',        x:  5200, z: -1800, altAboveGround: 185 },
      { label: 'MT. EVEREST PEAK',    x:  8200, z: -2650, altAboveGround: 320 },
      { label: 'TOKYO • TORII GATE',  x: 13450, z: -3550, altAboveGround: 200 },
      { label: 'SYDNEY OPERA HOUSE',  x: 13200, z:  7650, altAboveGround: 195 },
      { label: 'ANTARCTIC ICE SHELF', x:  2500, z: 14600, altAboveGround: 220 },
      { label: 'ANDES & RIO',         x: -5400, z:  6400, altAboveGround: 235 },
      { label: 'AMAZON BASIN',        x: -6600, z:  2200, altAboveGround: 180 },
      { label: 'ROCKY MOUNTAINS',     x: -12600, z: -4200, altAboveGround: 265 }
    ],
    // Action spawns across North Atlantic / Europe / Africa crossroads so combat starts fast while the whole globe awaits!
    blueSpawn: { x: -2400, z: -3800 },
    redSpawn:  { x:  1800, z: -2600 },
    landmarks: [
      { id: 'liberty', name: 'NEW YORK • LIBERTY',  x: -8200, z: -3800, modelUrl: './models/landmarks/statue_liberty.glb', scale: 9.5, yaw: 0.4 },
      { id: 'paris_w', name: 'PARIS • EIFFEL',      x:  -120, z: -5050, modelUrl: './models/landmarks/eiffel_tower.glb',   scale: 9.2, yaw: 0.2 },
      { id: 'rome_w',  name: 'ROME • COLOSSEUM',    x:   950, z: -3800, modelUrl: './models/landmarks/colosseum.glb',      scale: 8.5, yaw: 0.1 },
      { id: 'giza_w',  name: 'GIZA • PYRAMIDS',     x:  1950, z: -1450, modelUrl: './models/landmarks/pyramids_giza.glb',  scale: 10.5, yaw: 0.2 },
      { id: 'torii_w', name: 'JAPAN • TORII GATE',  x: 13450, z: -3550, modelUrl: './models/landmarks/japan_torii.glb',    scale: 9.5, yaw: -0.3 },
      { id: 'sydney',  name: 'SYDNEY • OPERA',      x: 13200, z:  7650, modelUrl: './models/landmarks/sydney_opera.glb',   scale: 9.5, yaw: 0.5 },
      { id: 'everest', name: 'HIMALAYA RADAR',      x:  8200, z: -2650, modelUrl: './models/landmarks/radar_bastion.glb',  scale: 9.0, yaw: 0.0 }
    ],
    cities: cloneCitySeeds(WORLD_CITIES),
    airbases: [
      { name: 'ATLANTIC BASE', x: -7900, z: -3400, yaw:  0.2 },
      { name: 'EURO COMMAND',  x:   150, z: -4700, yaw: -0.3 },
      { name: 'PACIFIC BASE',  x: 13000, z: -3200, yaw:  0.4 }
    ]
  },

  japan_pacific: {
    id: 'japan_pacific',
    name: 'JAPAN & MT. FUJI (64×64 km)',
    subtitle: '4× Pacific Archipelago: Snow-Capped Mt. Fuji, Honshu, Hokkaido, Kyushu, 51 Labelled Cities & Fly-Through Giant Torii Gate',
    halfSize: 8000,
    maxCeiling: 2400,
    skyZenith: 0x103c76,
    skyHorizon: 0xf4c4b4, // Dramatic Pacific golden-sakura horizon!
    fogColor: 0xd9c2c6,
    fogDensity: 0.000046,
    waterColor: 0x0b4c75,
    waterSpecular: 0xffd7c2,
    repairRingSpecs: [
      { x:  1200, z:   350, altAboveGround: 165, yaw: 0.2 },
      { x:  -450, z:  1450, altAboveGround: 195, yaw: -0.4 },
      { x:  2950, z: -4200, altAboveGround: 175, yaw: 0.5 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • HOKKAIDO',  x:  2850, z: -4250, altAboveGround: 205 },
      { id: 'B', label: 'B • MT. FUJI',  x:   350, z:   950, altAboveGround: 260 },
      { id: 'C', label: 'C • TOKYO BAY', x:  1650, z:   420, altAboveGround: 185 }
    ],
    soloWaypoints: [
      { label: 'TOKYO BAY',       x:  1750, z:   450, altAboveGround: 165 },
      { label: 'GIANT TORII',     x:  1350, z:  1250, altAboveGround: 120 },
      { label: 'MT. FUJI SUMMIT', x:   350, z:   950, altAboveGround: 265 },
      { label: 'JAPANESE ALPS',   x:  -650, z:   150, altAboveGround: 245 },
      { label: 'KYOTO VALLEY',    x: -1650, z:  1650, altAboveGround: 175 },
      { label: 'OSAKA BAY',       x: -1850, z:  2450, altAboveGround: 165 },
      { label: 'HIROSHIMA SEA',   x: -3650, z:  2850, altAboveGround: 165 },
      { label: 'KYUSHU VOLCANO',  x: -4850, z:  4450, altAboveGround: 225 },
      { label: 'SEA OF JAPAN',    x: -1200, z: -1800, altAboveGround: 165 },
      { label: 'SAPPORO NORTH',   x:  3150, z: -4450, altAboveGround: 185 }
    ],
    blueSpawn: { x: -1200, z:  1800 },
    redSpawn:  { x:  1950, z: -1650 },
    landmarks: [
      { id: 'torii_j', name: 'TOKYO BAY • TORII', x: 1350, z:  1250, modelUrl: './models/landmarks/japan_torii.glb',  scale: 5.5, yaw: 0.3, yOffset: 0 },
      { id: 'fuji_r',  name: 'HOKKAIDO RADAR',    x: 2850, z: -4250, modelUrl: './models/landmarks/radar_bastion.glb', scale: 6.5, yaw: 0.1 }
    ],
    cities: cloneCitySeeds(JAPAN_PACIFIC_CITIES),
    airbases: [
      { name: 'YOKOTA AB', x: 1450, z: 250, yaw: -0.2 },
      { name: 'MISAWA AB', x: 2450, z: -2650, yaw: 0.3 }
    ]
  },

  arctic_fjords: {
    id: 'arctic_fjords',
    name: 'ARCTIC FJORDS (64×64 km)',
    subtitle: 'Polar Glacial Fjords, Frozen Sea Channels, Towering Ice Cliffs, Aurora Sky & High-Altitude Radar Outposts',
    halfSize: 8000,
    maxCeiling: 2400,
    skyZenith: 0x051a36,
    skyHorizon: 0x62d6c8, // Polar aurora cyan-emerald horizon!
    fogColor: 0x7cb8cc,
    fogDensity: 0.000048,
    waterColor: 0x082e4a,
    waterSpecular: 0xb8f3ff,
    repairRingSpecs: [
      { x:     0, z: -2600, altAboveGround: 165, yaw: 0.0  },
      { x: -2400, z:  1200, altAboveGround: 175, yaw: 0.6  },
      { x:  2500, z:  1600, altAboveGround: 175, yaw: -0.5 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • NORTH GLACIER', x:     0, z: -2800, altAboveGround: 205 },
      { id: 'B', label: 'B • FROZEN FJORD',  x:     0, z:   200, altAboveGround: 185 },
      { id: 'C', label: 'C • ICE SPIRE',     x:  2100, z:  2600, altAboveGround: 215 }
    ],
    soloWaypoints: [
      { label: 'GLACIER GATE',    x:     0, z: -4200, altAboveGround: 165 },
      { label: 'NORTH FJORD',     x: -1400, z: -2200, altAboveGround: 145 },
      { label: 'ICEBERG STRAIT',  x:  -600, z:   100, altAboveGround: 135 },
      { label: 'AURORA PEAK',     x:  1900, z:  -900, altAboveGround: 250 },
      { label: 'EAST GLACIER',    x:  3400, z:  1400, altAboveGround: 180 },
      { label: 'POLAR OUTPOST',   x:  1800, z:  3400, altAboveGround: 195 },
      { label: 'SOUTH SOUND',     x: -1800, z:  3800, altAboveGround: 155 },
      { label: 'WEST CLIFFS',     x: -3600, z:  1200, altAboveGround: 210 },
      { label: 'FROZEN VALLEY',   x: -2800, z: -1800, altAboveGround: 175 },
      { label: 'ARCTIC SUMMIT',   x:   800, z: -3600, altAboveGround: 240 }
    ],
    blueSpawn: { x: -1650, z:  1950 },
    redSpawn:  { x:  1650, z: -1950 },
    landmarks: [
      { id: 'arctic_n', name: 'THULE NORTH RADAR', x:  1800, z:  3400, modelUrl: './models/landmarks/radar_bastion.glb', scale: 6.5, yaw: 0.4 },
      { id: 'arctic_s', name: 'FJORD COMMAND',     x: -2400, z: -2600, modelUrl: './models/landmarks/radar_bastion.glb', scale: 6.5, yaw: -0.3 }
    ],
    cities: [],
    airbases: [
      { name: 'ARCTIC STRIP', x: -1800, z: 2400, yaw: 0.25 }
    ]
  },

  canyon: {
    id: 'canyon',
    name: 'CRIMSON CANYON (21.6×21.6 km)',
    subtitle: 'Red-Rock Archipelago with 3 Giant Fly-Through Natural Arches & Deep Gorges',
    halfSize: 2700,
    maxCeiling: 1100,
    skyZenith: 0x0b3a6e,
    skyHorizon: 0x88c9e8,
    fogColor: 0x88c2df,
    fogDensity: 0.00016,
    waterColor: 0x0d5c78,
    waterSpecular: 0x7dd8ff,
    repairRingSpecs: [
      { x:    0, z:   90, altAboveGround: 110, yaw: 0.0 },
      { x: -510, z: -420, altAboveGround: 120, yaw: 0.7 },
      { x:  525, z:  450, altAboveGround: 120, yaw: -0.6 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • NORTH ARCH',   x:   25, z: -360, altAboveGround: 145 },
      { id: 'B', label: 'B • GORGE CENTER', x:    0, z:  180, altAboveGround: 125 },
      { id: 'C', label: 'C • SOUTH SPIRE',  x: -245, z:  690, altAboveGround: 150 }
    ],
    soloWaypoints: [
      { label: 'NORTH ARCH',    x:   25, z: -360, altAboveGround: 72 },
      { label: 'RED MESA',      x:  750, z: -720, altAboveGround: 165 },
      { label: 'EAST ARCH',     x:  395, z:  165, altAboveGround: 72 },
      { label: 'RIVER GORGE',   x:    0, z:  620, altAboveGround: 95 },
      { label: 'SOUTH ARCH',    x: -245, z:  690, altAboveGround: 76 },
      { label: 'WEST VOLCANO',  x: -880, z:  280, altAboveGround: 195 },
      { label: 'CANYON BEND',   x: -680, z: -640, altAboveGround: 140 },
      { label: 'HIGH PASS',     x:  -80, z: -1150, altAboveGround: 170 }
    ],
    blueSpawn: { x: 0, z:  1350 },
    redSpawn:  { x: 0, z: -1350 },
    landmarks: [],
    cities: [],
    airbases: []
  },

  mars: {
    id: 'mars',
    name: 'MARS (240×240 km)',
    subtitle: '4× Detailed Red Planet: Olympus Mons, Valles Marineris, Tharsis, Elysium, Hellas & Gale Basins, 32 Labelled Outposts & Starfield Sky',
    halfSize: 12000,
    maxCeiling: 3400,
    skyZenith: 0x2a130e,
    skyHorizon: 0xd98a5a,
    fogColor: 0xb56a4a,
    fogDensity: 0.000022,
    waterColor: 0x240d09,
    waterSpecular: 0x7a3c2a,
    mapSkyOverride: true,
    repairRingSpecs: [
      { x:  -600, z:   720, altAboveGround: 185, yaw:  0.2 },
      { x: -4560, z: -5040, altAboveGround: 195, yaw: -0.3 },
      { x:  6000, z: -4200, altAboveGround: 190, yaw:  0.4 },
      { x: -1440, z:  3600, altAboveGround: 185, yaw: -0.2 },
      { x:  3000, z:  6600, altAboveGround: 185, yaw:  0.3 },
      { x:  3360, z: -6600, altAboveGround: 185, yaw:  0.1 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • OLYMPUS / THARSIS', x: -4560, z: -5040, altAboveGround: 250 },
      { id: 'B', label: 'B • VALLES MARINERIS', x:  -240, z:   960, altAboveGround: 205 },
      { id: 'C', label: 'C • ELYSIUM / UTOPIA', x:  5400, z: -3360, altAboveGround: 235 }
    ],
    soloWaypoints: [
      { label: 'OLYMPUS MONS',       x: -4560, z: -5040, altAboveGround: 480 },
      { label: 'THARSIS RIDGE',      x: -2640, z: -6240, altAboveGround: 300 },
      { label: 'ASCRAEUS MONS',      x: -2160, z: -8640, altAboveGround: 350 },
      { label: 'VALLES MARINERIS',   x:  -600, z:   720, altAboveGround: 190 },
      { label: 'NOCTIS LABYRINTHUS', x: -4200, z:  -240, altAboveGround: 220 },
      { label: 'MELAS CHASMA',       x:   600, z:  1920, altAboveGround: 205 },
      { label: 'GALE CRATER',        x: -1440, z:  3600, altAboveGround: 185 },
      { label: 'JEZERO CRATER',      x:  1680, z:  3120, altAboveGround: 190 },
      { label: 'ELYSIUM MONS',       x:  6000, z: -4200, altAboveGround: 440 },
      { label: 'HELLAS PLANITIA',    x:  3000, z:  6600, altAboveGround: 180 },
      { label: 'ARGYRE PLANITIA',    x: -2160, z:  6600, altAboveGround: 180 },
      { label: 'UTOPIA PLANITIA',    x:  3360, z: -6600, altAboveGround: 200 },
      { label: 'NORTH POLE CAP',     x:  -240, z: -10080, altAboveGround: 210 },
      { label: 'SOUTH POLE CAP',     x:   600, z:  9840, altAboveGround: 220 }
    ],
    blueSpawn: { x: -2160, z:   240 },
    redSpawn:  { x:  2640, z:  2160 },
    landmarks: [],
    cities: cloneCitySeeds(MARS_OUTPOSTS),
    airbases: [
      { name: 'ARES PAD',     x: -2640, z:  1440, yaw:  0.20 },
      { name: 'OLYMPUS PAD',  x: -3600, z: -3840, yaw: -0.30 },
      { name: 'GALE PAD',     x:  -720, z:  3840, yaw:  0.40 },
      { name: 'ELYSIUM PAD',  x:  5400, z: -3360, yaw: -0.20 }
    ]
  },

  moon: {
    id: 'moon',
    name: 'MOON (200×200 km)',
    subtitle: '4× Lunar Surface: Mare Imbrium, Serenitatis, Tranquillitatis, Tycho, Copernicus, Plato, Shackleton & 27 Labelled Lunar Stations',
    halfSize: 10000,
    maxCeiling: 3000,
    skyZenith: 0x000004,
    skyHorizon: 0x0b1018,
    fogColor: 0x060810,
    fogDensity: 0.000004,
    waterColor: 0x020204,
    waterSpecular: 0x101622,
    mapSkyOverride: true,
    repairRingSpecs: [
      { x:  3100, z:   300, altAboveGround: 180, yaw:  0.2 },
      { x: -2500, z:  5200, altAboveGround: 185, yaw: -0.3 },
      { x:  -200, z:  8800, altAboveGround: 185, yaw:  0.4 },
      { x:  -800, z: -8800, altAboveGround: 185, yaw: -0.2 },
      { x: -2500, z: -1200, altAboveGround: 180, yaw:  0.1 },
      { x:  6200, z: -1800, altAboveGround: 180, yaw: -0.4 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • SERENITATIS / TRANQUILITY', x:  1500, z: -2000, altAboveGround: 215 },
      { id: 'B', label: 'B • TYCHO / NUBIUM',           x: -2500, z:  5200, altAboveGround: 225 },
      { id: 'C', label: 'C • CRISIUM / NECTARIS',       x:  5000, z:  1800, altAboveGround: 215 }
    ],
    soloWaypoints: [
      { label: 'TRANQUILITY BASE',   x:  3100, z:   300, altAboveGround: 175 },
      { label: 'TYCHO CRATER',       x: -2500, z:  5200, altAboveGround: 230 },
      { label: 'COPERNICUS CRATER',  x: -2200, z:   800, altAboveGround: 220 },
      { label: 'ARISTARCHUS',        x: -4600, z: -1200, altAboveGround: 205 },
      { label: 'PLATO CRATER',       x: -1800, z: -3600, altAboveGround: 215 },
      { label: 'MARE IMBRIUM',       x: -2500, z: -1500, altAboveGround: 175 },
      { label: 'MARE SERENITATIS',   x:  1500, z: -2000, altAboveGround: 175 },
      { label: 'SHACKLETON CRATER',  x:  -200, z:  8800, altAboveGround: 205 },
      { label: 'PEARY CRATER',       x:  -800, z: -8800, altAboveGround: 205 },
      { label: 'MARE CRISIUM',       x:  6200, z: -1800, altAboveGround: 175 },
      { label: 'MARE NECTARIS',      x:  4200, z:  2800, altAboveGround: 175 },
      { label: 'CLAVIUS CRATER',     x: -2800, z:  6000, altAboveGround: 220 },
      { label: 'GRIMALDI BASIN',     x: -6200, z:  2200, altAboveGround: 195 },
      { label: 'MARE HUMBOLDT',      x:  5800, z:  5000, altAboveGround: 215 }
    ],
    blueSpawn: { x: -2800, z:  1000 },
    redSpawn:  { x:  3000, z:     0 },
    landmarks: [],
    cities: cloneCitySeeds(MOON_OUTPOSTS),
    airbases: [
      { name: 'TRANQUILITY PAD', x: 2400, z:   600, yaw:  0.10 },
      { name: 'TYCHO PAD',       x: -3000, z: 4400, yaw: -0.35 },
      { name: 'SHACKLETON PAD',  x:   200, z: 8200, yaw:  0.25 },
      { name: 'CRISIUM PAD',     x:  6000, z: -2400, yaw:  0.40 }
    ]
  },

  asteroid_belt: {
    id: 'asteroid_belt',
    name: 'ASTEROID BELT (120×120 km)',
    subtitle: '4× Deep-Space Belt: Ceres, Vesta, Pallas, Eros & Psyche Stations, Floating Asteroid Field, Starfield & 18 Labelled Outposts',
    halfSize: 6000,
    maxCeiling: 3600,
    skyZenith: 0x030212,
    skyHorizon: 0x1a1638,
    fogColor: 0x080616,
    fogDensity: 0.000008,
    waterColor: 0x04030c,
    waterSpecular: 0x2b2550,
    mapSkyOverride: true,
    repairRingSpecs: [
      { x: -1080, z:   300, altAboveGround: 180, yaw:  0.1 },
      { x:  1680, z: -1320, altAboveGround: 185, yaw: -0.3 },
      { x:   720, z:  2040, altAboveGround: 185, yaw:  0.4 },
      { x: -2520, z:  1800, altAboveGround: 180, yaw: -0.2 },
      { x:   600, z: -3300, altAboveGround: 185, yaw:  0.2 }
    ],
    captureZoneSpecs: [
      { id: 'A', label: 'A • CERES STATION', x: -1080, z:   300, altAboveGround: 215 },
      { id: 'B', label: 'B • VESTA DOCK',    x:  1680, z: -1320, altAboveGround: 235 },
      { id: 'C', label: 'C • PALLAS GATE',   x:   720, z:  2040, altAboveGround: 225 }
    ],
    soloWaypoints: [
      { label: 'CERES CORE',     x: -1080, z:   300, altAboveGround: 170 },
      { label: 'VESTA MASSIF',   x:  1680, z: -1320, altAboveGround: 200 },
      { label: 'PALLAS RIDGE',   x:   720, z:  2040, altAboveGround: 190 },
      { label: 'EROS CRATER',    x: -2520, z:  1800, altAboveGround: 190 },
      { label: 'PSYCHE CORE',    x:  2700, z:  1680, altAboveGround: 200 },
      { label: 'JUNO REEF',      x: -3300, z: -1500, altAboveGround: 190 },
      { label: 'HYGIEA ICE',     x:   600, z: -3300, altAboveGround: 200 },
      { label: 'DEEP BELT',      x:     0, z: -1800, altAboveGround: 240 },
      { label: 'OUTER RING',     x: -3600, z: -3000, altAboveGround: 250 },
      { label: 'INNER GATE',     x:  3000, z:     0, altAboveGround: 210 }
    ],
    blueSpawn: { x: -1500, z:  -300 },
    redSpawn:  { x:  1680, z:   720 },
    landmarks: [],
    cities: cloneCitySeeds(ASTEROID_OUTPOSTS),
    airbases: [
      { name: 'CERES PAD', x:  -720, z:   600, yaw:  0.15 },
      { name: 'VESTA PAD', x:  2040, z:  -960, yaw: -0.40 },
      { name: 'PALLAS PAD', x:   360, z:  2400, yaw:  0.30 }
    ]
  }
};

/**
 * The four real-world theatres are deliberately much larger than the fantasy
 * maps. All absolute positions below are authored for the compact frame and
 * scaled once here, so the geographic layout and the terrain masks stay in
 * sync while the playable area grows.
 */
const WORLD_SCALE: Partial<Record<MapId, number>> = {
  italy: 10,
  europe: 10,
  africa: 10,
  world: 10,
  japan_pacific: 4,
  arctic_fjords: 4,
  canyon: 4,
  mars: 10,
  moon: 10,
  asteroid_belt: 10
};

function scalePoint(point: { x: number; z: number }, scale: number): void {
  point.x = Math.round(point.x * scale);
  point.z = Math.round(point.z * scale);
}

function scaleMapMetadata(meta: MapMetadata, scale: number): void {
  if (scale === 1) return;
  meta.halfSize = Math.round(meta.halfSize * scale);
  meta.fogDensity /= scale;
  meta.maxCeiling = Math.round(meta.maxCeiling * 0.9);
  for (const spec of meta.repairRingSpecs) scalePoint(spec, scale);
  for (const spec of meta.captureZoneSpecs) scalePoint(spec, scale);
  for (const spec of meta.soloWaypoints) scalePoint(spec, scale);
  for (const spec of meta.landmarks) scalePoint(spec, scale);
  for (const city of meta.cities) {
    scalePoint(city, scale);
    city.spread = Math.round(city.spread * Math.pow(scale, 0.55));
  }
  for (const spec of meta.airbases) scalePoint(spec, scale);
  scalePoint(meta.blueSpawn, scale);
  scalePoint(meta.redSpawn, scale);
  for (const city of meta.cities) snapToLand(meta, city);
  for (const landmark of meta.landmarks) snapToLand(meta, landmark);
  for (const airbase of meta.airbases) snapToLand(meta, airbase);
}

export const MAP_LIST: MapMetadata[] = [
  MAP_CATALOG.italy,
  MAP_CATALOG.europe,
  MAP_CATALOG.africa,
  MAP_CATALOG.world,
  MAP_CATALOG.japan_pacific,
  MAP_CATALOG.arctic_fjords,
  MAP_CATALOG.canyon,
  MAP_CATALOG.mars,
  MAP_CATALOG.moon,
  MAP_CATALOG.asteroid_belt
];

export type Poly2D = ReadonlyArray<readonly [number, number]>;
interface BoundedPoly {
  pts: Poly2D;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}

/**
 * Cached signed-distance raster for a coastline set. Computing the distance
 * once lets the higher-resolution 4× terrain grids build quickly on desktop
 * and mobile without re-walking thousands of coastline edges per vertex.
 */
interface LandField {
  data: Float32Array;
  res: number;
  extent: number;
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
// REAL GEOGRAPHIC COASTLINE POLYGONS (Normalized [-1, 1] x [-1, 1], -Z=North)
// ---------------------------------------------------------------------------

const ITALY_BOUNDED = makeBoundedPolys(ITALY_POLY);
const EUROPE_BOUNDED = makeBoundedPolys([...EUROPE_POLY, ...EUROPE_ISLANDS_POLY]);
const AFRICA_BOUNDED = makeBoundedPolys(AFRICA_POLY);
const WORLD_BOUNDED = makeBoundedPolys(WORLD_POLY);

const MAP_POLYS: Partial<Record<MapId, BoundedPoly[]>> = {
  italy: ITALY_BOUNDED,
  europe: EUROPE_BOUNDED,
  africa: AFRICA_BOUNDED,
  world: WORLD_BOUNDED
};

/** Nudge coastal cities, airbases and landmarks a little inland when the
 *  simplified coastline cuts through their exact coordinates. */
function snapToLand(meta: MapMetadata, point: { x: number; z: number }): void {
  const polys = MAP_POLYS[meta.id];
  if (!polys) return;
  const nx = point.x / meta.halfSize;
  const nz = point.z / meta.halfSize;
  if (signedDistanceToPolys(nx, nz, polys) > 0.004) return;
  for (let radius = 0.006; radius <= 0.12; radius += 0.006) {
    for (let step = 0; step < 24; step++) {
      const angle = (step / 24) * Math.PI * 2;
      const tx = nx + Math.cos(angle) * radius;
      const tz = nz + Math.sin(angle) * radius;
      if (signedDistanceToPolys(tx, tz, polys) > 0.008) {
        point.x = Math.round(tx * meta.halfSize);
        point.z = Math.round(tz * meta.halfSize);
        return;
      }
    }
  }
}

for (const map of MAP_LIST) scaleMapMetadata(map, WORLD_SCALE[map.id] ?? 1);

export function getMapSizeKm(mapId: MapId, sizeId: MapSizeId): number {
  const option = getMapSizeOption(sizeId);
  return Math.round((MAP_CATALOG[mapId].halfSize * 2 * option.scale) / 100) / 10;
}

/**
 * Build a per-sortie copy of a theatre. The catalog itself stays untouched so
 * the menu can switch between sizes without accumulating scale operations.
 */
export function createSizedMapMetadata(mapId: MapId, sizeId: MapSizeId = 'standard'): MapMetadata {
  const base = MAP_CATALOG[mapId];
  const option = getMapSizeOption(sizeId);
  const meta = structuredClone(base);
  if (option.scale !== 1) {
    const maxCeiling = meta.maxCeiling;
    scaleMapMetadata(meta, option.scale);
    // The ceiling is a gameplay limit, not part of the geography.
    meta.maxCeiling = maxCeiling;
  }
  const km = Math.round((meta.halfSize * 2) / 100) / 10;
  meta.name = meta.name.replace(/\([^)]*\)/, `(${km}×${km} km)`);
  return meta;
}

/** Japan Archipelago (Honshu, Hokkaido, Kyushu, Shikoku) */
const JAPAN_LAND_POLY: Poly2D[] = [
  // Honshu main island
  [[0.18, -0.32], [0.30, -0.26], [0.32, 0.02], [0.22, 0.18], [-0.04, 0.28], [-0.30, 0.36], [-0.52, 0.42], [-0.54, 0.32], [-0.26, 0.20], [-0.06, 0.02], [0.10, -0.18]],
  // Hokkaido
  [[0.22, -0.68], [0.52, -0.64], [0.56, -0.44], [0.34, -0.38], [0.18, -0.46]],
  // Kyushu
  [[-0.72, 0.46], [-0.54, 0.44], [-0.56, 0.72], [-0.74, 0.68]],
  // Shikoku
  [[-0.44, 0.38], [-0.22, 0.36], [-0.24, 0.50], [-0.46, 0.48]]
];
const JAPAN_BOUNDED = makeBoundedPolys(JAPAN_LAND_POLY);

const ITALY_RIVERS: Poly2D[] = [
  [[-0.44, -0.54], [-0.30, -0.56], [-0.14, -0.55], [0.04, -0.52], [0.16, -0.50]],
  [[0.02, -0.18], [0.00, -0.02], [-0.03, 0.11], [-0.09, 0.14]],
  [[-0.04, -0.24], [-0.10, -0.22], [-0.18, -0.21], [-0.25, -0.21]]
];

const EUROPE_RIVERS: Poly2D[] = [
  [[0.06, 0.14], [0.01, 0.00], [-0.06, -0.14], [-0.15, -0.28]],
  [[0.04, -0.04], [0.24, -0.02], [0.46, 0.06], [0.72, 0.14], [0.88, 0.16]],
  [[-0.14, 0.06], [-0.24, -0.04], [-0.36, -0.14]],
  [[-0.48, -0.32], [-0.38, -0.31], [-0.34, -0.31]]
];

const AFRICA_RIVERS: Poly2D[] = [
  // Nile River (Lake Victoria -> Sudan -> Egypt -> Mediterranean Delta!)
  [[0.31, 0.05], [0.34, -0.22], [0.32, -0.46], [0.30, -0.68]],
  // Congo River
  [[0.22, 0.08], [0.04, -0.06], [-0.10, 0.06], [-0.18, 0.12]]
];

const MARS_CRATERS: Array<{ x: number; z: number; r: number; depth: number; rim: number }> = [
  { x: -0.12, z: 0.30, r: 0.075, depth: 24, rim: 18 }, // Gale
  { x:  0.14, z: 0.26, r: 0.055, depth: 20, rim: 15 }, // Jezero
  { x: -0.02, z: 0.34, r: 0.060, depth: 18, rim: 14 }, // Gusev
  { x:  0.25, z: 0.55, r: 0.170, depth: 44, rim: 26 }, // Hellas
  { x: -0.18, z: 0.55, r: 0.130, depth: 34, rim: 22 }, // Argyre
  { x:  0.56, z:  0.10, r: 0.070, depth: 18, rim: 14 },
  { x: -0.60, z:  0.30, r: 0.080, depth: 22, rim: 16 },
  { x:  0.08, z: -0.10, r: 0.060, depth: 16, rim: 12 },
  { x:  0.22, z: -0.72, r: 0.090, depth: 18, rim: 16 }, // Utopia
  { x: -0.18, z: -0.25, r: 0.050, depth: 14, rim: 12 },
  { x:  0.46, z:  0.36, r: 0.050, depth: 16, rim: 13 }
];

const MOON_MARIA: Array<{ x: number; z: number; r: number; depth: number }> = [
  { x: -0.25, z: -0.15, r: 0.30, depth: 34 }, // Imbrium
  { x:  0.15, z: -0.20, r: 0.20, depth: 30 }, // Serenitatis
  { x:  0.32, z:  0.02, r: 0.22, depth: 30 }, // Tranquillitatis
  { x:  0.62, z: -0.18, r: 0.15, depth: 30 }, // Crisium
  { x: -0.55, z: -0.05, r: 0.34, depth: 28 }, // Procellarum
  { x:  0.55, z:  0.22, r: 0.16, depth: 26 }, // Fecunditatis
  { x:  0.42, z:  0.28, r: 0.13, depth: 24 }, // Nectaris
  { x: -0.22, z:  0.38, r: 0.17, depth: 26 }, // Nubium
  { x: -0.40, z:  0.36, r: 0.12, depth: 24 }  // Humorum
];

const MOON_CRATERS: Array<{ x: number; z: number; r: number; depth: number; rim: number }> = [
  { x: -0.25, z: 0.52, r: 0.085, depth: 40, rim: 34 }, // Tycho
  { x: -0.22, z: 0.08, r: 0.070, depth: 34, rim: 30 }, // Copernicus
  { x: -0.42, z: 0.12, r: 0.045, depth: 24, rim: 22 }, // Kepler
  { x: -0.46, z: -0.12, r: 0.040, depth: 22, rim: 22 }, // Aristarchus
  { x: -0.18, z: -0.36, r: 0.055, depth: 26, rim: 26 }, // Plato
  { x: -0.28, z: 0.60, r: 0.090, depth: 34, rim: 30 }, // Clavius
  { x: -0.10, z: 0.22, r: 0.075, depth: 28, rim: 24 }, // Ptolemaeus
  { x: -0.12, z: 0.30, r: 0.050, depth: 22, rim: 20 }, // Alphonsus
  { x: -0.18, z: -0.08, r: 0.050, depth: 22, rim: 20 }, // Archimedes
  { x: -0.02, z: -0.48, r: 0.055, depth: 24, rim: 22 }, // Aristoteles
  { x:  0.02, z: -0.42, r: 0.035, depth: 18, rim: 17 }, // Eudoxus
  { x:  0.62, z: 0.18, r: 0.065, depth: 26, rim: 24 }, // Langrenus
  { x:  0.68, z: 0.26, r: 0.070, depth: 28, rim: 25 }, // Petavius
  { x:  0.54, z: 0.04, r: 0.050, depth: 22, rim: 24 }, // Theophilus
  { x:  0.52, z: 0.09, r: 0.045, depth: 20, rim: 22 }, // Cyrillus
  { x:  0.54, z: 0.14, r: 0.045, depth: 20, rim: 22 }, // Catharina
  { x:  0.46, z: 0.16, r: 0.040, depth: 18, rim: 19 }, // Piccolomini
  { x:  0.42, z: -0.36, r: 0.060, depth: 24, rim: 22 }, // Posidonius
  { x:  0.36, z: -0.30, r: 0.045, depth: 20, rim: 20 }, // Atlas
  { x:  0.32, z: -0.26, r: 0.030, depth: 14, rim: 15 }, // Hercules
  { x:  0.58, z: 0.50, r: 0.070, depth: 26, rim: 24 }, // Humboldt
  { x:  0.66, z: 0.34, r: 0.050, depth: 22, rim: 21 }, // Furnerius
  { x: -0.48, z: 0.18, r: 0.055, depth: 24, rim: 22 }, // Gassendi
  { x: -0.62, z: 0.22, r: 0.060, depth: 24, rim: 24 }, // Grimaldi
  { x: -0.48, z: 0.68, r: 0.080, depth: 30, rim: 28 }, // Bailly
  { x: -0.46, z: 0.62, r: 0.060, depth: 24, rim: 24 }, // Schickard
  { x: -0.56, z: 0.34, r: 0.070, depth: 26, rim: 24 }, // Riccioli
  { x: -0.52, z: 0.28, r: 0.045, depth: 20, rim: 20 }, // Hevelius
  { x: -0.06, z: -0.84, r: 0.075, depth: 24, rim: 26 }, // Peary
  { x:  0.02, z: 0.86, r: 0.085, depth: 28, rim: 30 }  // Shackleton
];

const ASTEROID_CRATERS: Array<{ x: number; z: number; r: number; depth: number; rim: number }> = [
  { x: -0.18, z: 0.05, r: 0.13, depth: 26, rim: 28 }, // Ceres
  { x:  0.28, z: -0.22, r: 0.11, depth: 26, rim: 32 }, // Vesta
  { x:  0.12, z: 0.34, r: 0.10, depth: 22, rim: 25 }, // Pallas
  { x: -0.42, z: 0.30, r: 0.09, depth: 22, rim: 24 }, // Eros
  { x:  0.45, z: 0.28, r: 0.09, depth: 22, rim: 26 }, // Psyche
  { x: -0.55, z: -0.25, r: 0.08, depth: 20, rim: 22 }, // Juno
  { x:  0.10, z: -0.55, r: 0.10, depth: 24, rim: 24 }, // Hygiea
  { x:  0.68, z: 0.05, r: 0.07, depth: 18, rim: 22 },
  { x: -0.68, z: 0.42, r: 0.07, depth: 18, rim: 20 },
  { x:  0.55, z: -0.48, r: 0.08, depth: 20, rim: 22 },
  { x: -0.28, z: -0.48, r: 0.07, depth: 18, rim: 20 },
  { x:  0.38, z: 0.56, r: 0.08, depth: 20, rim: 22 },
  { x: -0.02, z: 0.62, r: 0.06, depth: 16, rim: 18 },
  { x: -0.45, z: -0.05, r: 0.06, depth: 16, rim: 18 }
];

export interface TacticalMapOverlay {
  land: Poly2D[];
  rivers: Poly2D[];
}

/** Normalized coastline / river vectors used by the in-flight tactical map. */
export function getTacticalMapOverlay(mapId: MapId): TacticalMapOverlay {
  switch (mapId) {
    case 'italy':
      return { land: ITALY_POLY, rivers: ITALY_RIVERS };
    case 'europe':
      return { land: [...EUROPE_POLY, ...EUROPE_ISLANDS_POLY], rivers: EUROPE_RIVERS };
    case 'africa':
      return { land: AFRICA_POLY, rivers: AFRICA_RIVERS };
    case 'world':
      return { land: WORLD_POLY, rivers: [] };
    case 'japan_pacific':
      return { land: JAPAN_LAND_POLY, rivers: [] };
    case 'mars':
      return {
        land: [[[-1, -1], [1, -1], [1, 1], [-1, 1]]],
        rivers: [
          [[-0.45, 0.02], [-0.32, 0.03], [-0.18, 0.05], [-0.05, 0.06], [0.10, 0.09], [0.24, 0.13], [0.36, 0.15]],
          [[-0.38, -0.42], [-0.34, -0.39], [-0.31, -0.34]],
          [[0.50, -0.35], [0.46, -0.30], [0.44, -0.25]]
        ]
      };
    case 'moon':
      return {
        land: [[[-1, -1], [1, -1], [1, 1], [-1, 1]]],
        rivers: []
      };
    case 'asteroid_belt':
      return {
        land: [[[-1, -1], [1, -1], [1, 1], [-1, 1]]],
        rivers: [
          [[-0.5, -0.15], [-0.25, 0.02], [0.0, 0.1], [0.26, 0.02], [0.48, -0.12]],
          [[0.1, -0.55], [0.04, -0.3], [0.02, -0.05], [0.08, 0.22], [0.18, 0.5]]
        ]
      };
    default:
      return { land: [], rivers: [] };
  }
}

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

function signedDistanceToPolys(nx: number, nz: number, polys: BoundedPoly[]): number {
  let insideAny = false;
  let minDistSq = Infinity;
  for (let p = 0; p < polys.length; p++) {
    const bp = polys[p];
    const dxBox = nx < bp.minX ? bp.minX - nx : nx > bp.maxX ? nx - bp.maxX : 0;
    const dyBox = nz < bp.minY ? bp.minY - nz : nz > bp.maxY ? nz - bp.maxY : 0;
    const boxDistSq = dxBox * dxBox + dyBox * dyBox;
    if (boxDistSq === 0 && pointInPolygon(nx, nz, bp.pts)) insideAny = true;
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

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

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
  private skyMaterial: THREE.ShaderMaterial | null = null;
  private landField: LandField | null = null;
  private cityLights: THREE.Points | null = null;
  private cityLightsMat: THREE.PointsMaterial | null = null;
  private cloudMat: THREE.MeshBasicMaterial | null = null;
  private starBase = 0;

  constructor(mapId: MapId, sizeId: MapSizeId = 'standard') {
    this.meta = createSizedMapMetadata(mapId, sizeId);
    this.mapHalfSize = this.meta.halfSize;
    this.maxCeiling = this.meta.maxCeiling;

    // Cap grid resolution gracefully on iOS Safari for rock-solid memory & 60 FPS.
    // The 4× base theatres get significantly denser terrain meshes on desktop.
    const ios = isIOSDevice();
    const baseSegments =
      mapId === 'canyon'
        ? 110
        : ios
          ? 256
          : mapId === 'world'
            ? 768
            : mapId === 'europe' || mapId === 'africa'
              ? 736
              : mapId === 'italy'
                ? 704
                : mapId === 'mars' || mapId === 'moon'
                  ? 640
                  : mapId === 'asteroid_belt'
                    ? 512
                    : 512;
    const sizeFactor = Math.max(1, this.meta.halfSize / MAP_CATALOG[mapId].halfSize);
    this.gridSegments = Math.min(
      ios ? 448 : 1024,
      Math.round(baseSegments * Math.min(1.6, Math.pow(sizeFactor, 0.55)))
    );
    this.gridStride = this.gridSegments + 1;
    this.heightField = new Float32Array(this.gridStride * this.gridStride);
    this.cellSize = (this.mapHalfSize * 2) / this.gridSegments;

    const coastline = MAP_POLYS[mapId];
    if (coastline) {
      this.landField = this.buildLandField(coastline);
    }

    this.buildSkyDome();
    this.buildTerrain();
    this.buildOcean();
    this.buildBillboardClouds();

    for (const city of this.meta.cities) {
      const ground = Math.max(0, this.getTerrainHeight(city.x, city.z));
      city.labelY = ground + Math.max(18, this.mapHalfSize * 0.00045);
    }

    if (mapId === 'canyon') {
      this.buildCanyonRockArches();
    } else {
      this.buildUrbanClusters();
      this.buildCityLights();
      this.buildRoadNetwork();
      this.buildAirbaseRunways();
      if (mapId === 'asteroid_belt') this.buildAsteroidField();
      this.buildInstancedForests();
      this.buildVolcanoDetails();
      void this.loadBlenderLandmarks();
    }
  }

  /** Rasterize coastlines once and run a chamfer distance transform. */
  private buildLandField(polys: BoundedPoly[]): LandField | null {
    if (typeof document === 'undefined') return null;
    const res = isIOSDevice() ? 1024 : 1280;
    const extent = 1.25;
    const canvas = document.createElement('canvas');
    canvas.width = res;
    canvas.height = res;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, res, res);
    ctx.fillStyle = '#fff';
    const scale = res / (extent * 2);
    const toPx = (v: number) => (v + extent) * scale;
    for (const bp of polys) {
      const pts = bp.pts;
      if (pts.length < 3) continue;
      ctx.beginPath();
      ctx.moveTo(toPx(pts[0][0]), toPx(pts[0][1]));
      for (let i = 1; i < pts.length; i++) ctx.lineTo(toPx(pts[i][0]), toPx(pts[i][1]));
      ctx.closePath();
      ctx.fill();
    }

    const pixels = ctx.getImageData(0, 0, res, res).data;
    const total = res * res;
    const landDist = new Float32Array(total);
    const seaDist = new Float32Array(total);
    const INF = 1e6;
    for (let i = 0; i < total; i++) {
      const land = pixels[i * 4] > 127;
      landDist[i] = land ? INF : 0;
      seaDist[i] = land ? 0 : INF;
    }

    const diag = 1.41421356;
    for (let y = 0; y < res; y++) {
      const row = y * res;
      for (let x = 0; x < res; x++) {
        const i = row + x;
        let dl = landDist[i];
        let ds = seaDist[i];
        if (x > 0) {
          const j = i - 1;
          if (dl > 0) { const v = landDist[j] + 1; if (v < dl) dl = v; }
          if (ds > 0) { const v = seaDist[j] + 1; if (v < ds) ds = v; }
        }
        if (y > 0) {
          const j = i - res;
          if (dl > 0) { const v = landDist[j] + 1; if (v < dl) dl = v; }
          if (ds > 0) { const v = seaDist[j] + 1; if (v < ds) ds = v; }
          if (x > 0) {
            const vd = landDist[j - 1] + diag;
            if (dl > 0 && vd < dl) dl = vd;
            const vs = seaDist[j - 1] + diag;
            if (ds > 0 && vs < ds) ds = vs;
          }
          if (x < res - 1) {
            const vd = landDist[j + 1] + diag;
            if (dl > 0 && vd < dl) dl = vd;
            const vs = seaDist[j + 1] + diag;
            if (ds > 0 && vs < ds) ds = vs;
          }
        }
        landDist[i] = dl;
        seaDist[i] = ds;
      }
    }
    for (let y = res - 1; y >= 0; y--) {
      const row = y * res;
      for (let x = res - 1; x >= 0; x--) {
        const i = row + x;
        let dl = landDist[i];
        let ds = seaDist[i];
        if (x < res - 1) {
          const j = i + 1;
          if (dl > 0) { const v = landDist[j] + 1; if (v < dl) dl = v; }
          if (ds > 0) { const v = seaDist[j] + 1; if (v < ds) ds = v; }
        }
        if (y < res - 1) {
          const j = i + res;
          if (dl > 0) { const v = landDist[j] + 1; if (v < dl) dl = v; }
          if (ds > 0) { const v = seaDist[j] + 1; if (v < ds) ds = v; }
          if (x > 0) {
            const vd = landDist[j - 1] + diag;
            if (dl > 0 && vd < dl) dl = vd;
            const vs = seaDist[j - 1] + diag;
            if (ds > 0 && vs < ds) ds = vs;
          }
          if (x < res - 1) {
            const vd = landDist[j + 1] + diag;
            if (dl > 0 && vd < dl) dl = vd;
            const vs = seaDist[j + 1] + diag;
            if (ds > 0 && vs < ds) ds = vs;
          }
        }
        landDist[i] = dl;
        seaDist[i] = ds;
      }
    }

    const pixelSize = (extent * 2) / res;
    const field = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      if (seaDist[i] === 0) field[i] = (landDist[i] - 0.5) * pixelSize;
      else field[i] = -(seaDist[i] - 0.5) * pixelSize;
    }
    return { data: field, res, extent };
  }

  private sampleLandField(nx: number, nz: number): number {
    const field = this.landField;
    if (!field) return 0;
    const scale = field.res / (field.extent * 2);
    const fx = THREE.MathUtils.clamp((nx + field.extent) * scale - 0.5, 0, field.res - 1.001);
    const fz = THREE.MathUtils.clamp((nz + field.extent) * scale - 0.5, 0, field.res - 1.001);
    const x0 = Math.floor(fx);
    const z0 = Math.floor(fz);
    const tx = fx - x0;
    const tz = fz - z0;
    const i = z0 * field.res + x0;
    const data = field.data;
    const v0 = data[i] * (1 - tx) + data[i + 1] * tx;
    const v1 = data[i + field.res] * (1 - tx) + data[i + field.res + 1] * tx;
    return v0 * (1 - tz) + v1 * tz;
  }

  private mapSignedDistance(id: MapId, nx: number, nz: number): number {
    if (this.landField) return this.sampleLandField(nx, nz);
    if (id === 'italy') return signedDistanceToPolys(nx, nz, ITALY_BOUNDED);
    if (id === 'europe') return signedDistanceToPolys(nx, nz, EUROPE_BOUNDED);
    if (id === 'africa') return signedDistanceToPolys(nx, nz, AFRICA_BOUNDED);
    if (id === 'world') return signedDistanceToPolys(nx, nz, WORLD_BOUNDED);
    if (id === 'japan_pacific') return signedDistanceToPolys(nx, nz, JAPAN_BOUNDED);
    return 0;
  }

  private evaluateHeightAndBiome(
    x: number,
    z: number
  ): {
    h: number;
    biome:
      | 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano'
      | 'desert' | 'savannah' | 'jungle' | 'canyon'
      | 'mars' | 'mars_highland' | 'mars_canyon' | 'mars_ice' | 'mars_volcano'
      | 'lunar' | 'lunar_maria' | 'lunar_crater'
      | 'asteroid' | 'asteroid_ridge';
  } {
    const id = this.meta.id;
    const nx = x / this.mapHalfSize;
    const nz = z / this.mapHalfSize;

    const scaleFreq = 5500 / this.mapHalfSize;
    const n1 = Math.sin(x * 0.0017 * scaleFreq + 0.5) * Math.cos(z * 0.0015 * scaleFreq - 0.3);
    const n2 = Math.sin(x * 0.0044 * scaleFreq - z * 0.0037 * scaleFreq) * 0.55;
    const n3 = Math.cos(x * 0.0098 * scaleFreq + z * 0.0089 * scaleFreq) * 0.25;
    const ridge = 1.0 - Math.abs(Math.sin(x * 0.0024 * scaleFreq - z * 0.0021 * scaleFreq + n1 * 0.4));
    const sharpRidge = Math.pow(ridge, 2.0);

    if (id === 'italy') {
      const sd = this.mapSignedDistance('italy', nx, nz);
      if (sd < -0.02) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.02, 0.036);
      let h = (12 + (n1 * 0.5 + 0.5) * 28 + n2 * 10 + n3 * 5) * coastFade - (1 - coastFade) * 20;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano' =
        coastFade < 0.52 ? 'coast' : 'plain';

      if (sd > 0) {
        const poMask = Math.exp(-Math.pow((nz + 0.56) / 0.11, 2)) * Math.exp(-Math.pow((nx + 0.14) / 0.30, 2));
        const alpsDist = Math.max(0, (-0.61 - nz) / 0.29);
        let alpsPeak = Math.pow(alpsDist, 1.25) * (135 + sharpRidge * 55 + n2 * 20) * (1 - poMask * 0.7);
        alpsPeak += Math.exp(-Math.pow((nx + 0.48) / 0.085, 2) - Math.pow((nz + 0.78) / 0.075, 2)) * 75;
        const doloFactor = Math.exp(-Math.pow((nx - 0.14) / 0.13, 2) - Math.pow((nz + 0.78) / 0.085, 2));
        alpsPeak += doloFactor * (55 + sharpRidge * 30);

        const apennineCurveX =
          nz < -0.35 ? -0.26 + (nz + 0.46) * 0.92 : nz < 0.25 ? -0.06 + (nz + 0.35) * 0.45 : 0.22 + (nz - 0.25) * 0.34;
        const apennineMask = nz > -0.46 && nz < 0.75 ? Math.exp(-Math.pow((nx - apennineCurveX) / 0.095, 2)) : 0;
        let apennineH = apennineMask * (85 + sharpRidge * 45 + n1 * 20);
        apennineH += Math.exp(-Math.pow((nx - 0.14) / 0.065, 2) - Math.pow((nz - 0.06) / 0.065, 2)) * 65;

        const islandPeaks =
          Math.exp(-Math.pow((nx + 0.47) / 0.10, 2) - Math.pow((nz - 0.23) / 0.15, 2)) * (80 + sharpRidge * 35) +
          Math.exp(-Math.pow((nx + 0.48) / 0.075, 2) - Math.pow((nz + 0.12) / 0.095, 2)) * (90 + sharpRidge * 35);

        const etnaD = Math.hypot(nx - 0.17, nz - 0.82);
        const vesuvD = Math.hypot(nx - 0.13, nz - 0.25);
        const stromD = Math.hypot(nx - 0.155, nz - 0.655);
        let volcanoH = 0;
        if (etnaD < 0.095) {
          const t = 1 - etnaD / 0.095;
          volcanoH = Math.max(volcanoH, t * t * 240 - (etnaD < 0.015 ? 35 : 0));
        }
        if (vesuvD < 0.058) {
          const t = 1 - vesuvD / 0.058;
          volcanoH = Math.max(volcanoH, t * t * 150 - (vesuvD < 0.011 ? 22 : 0));
        }
        if (stromD < 0.025) {
          const t = 1 - stromD / 0.025;
          volcanoH = Math.max(volcanoH, t * t * 80);
        }

        h += (alpsPeak + apennineH + islandPeaks + volcanoH) * coastFade;
        h = THREE.MathUtils.lerp(h, 12 + n3 * 4, poMask * 0.78);

        const lakeGarda = Math.hypot((nx + 0.06) * 2.2, nz + 0.66) < 0.042;
        const lakeComo = Math.hypot((nx + 0.20) * 2.4, nz + 0.70) < 0.032;
        const lakeMaggiore = Math.hypot((nx + 0.29) * 2.3, nz + 0.69) < 0.030;
        const rDist = distToRivers(nx, nz, ITALY_RIVERS);
        if (lakeGarda || lakeComo || lakeMaggiore || (rDist < 0.011 && h < 120)) {
          h = Math.min(h, 4.0);
          biome = 'river';
        } else if (volcanoH > 60) biome = 'volcano';
        else if (h > 250) biome = 'snow';
        else if (doloFactor > 0.35 && h > 170) biome = 'dolomite';
        else if (h > 130) biome = 'mountain';
        else if (h > 50) biome = 'hill';
        else if (sd < 0.022) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'europe') {
      const sd = this.mapSignedDistance('europe', nx, nz);
      if (sd < -0.018) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.018, 0.034);
      let h = (14 + (n1 * 0.5 + 0.5) * 24 + n2 * 10 + n3 * 5) * coastFade - (1 - coastFade) * 20;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' =
        coastFade < 0.52 ? 'coast' : 'plain';

      if (sd > 0) {
        const alps = Math.exp(-Math.pow((nx - 0.09) / 0.19, 2) - Math.pow((nz - 0.16) / 0.085, 2)) * (180 + sharpRidge * 75);
        const pyrenees = Math.exp(-Math.pow((nx + 0.49) / 0.14, 2) - Math.pow((nz - 0.34) / 0.048, 2)) * (115 + sharpRidge * 45);
        const carpathians = Math.exp(-Math.pow((nx - 0.55) / 0.15, 2) - Math.pow((nz - 0.16) / 0.13, 2)) * (105 + sharpRidge * 40);
        const nordic = Math.exp(-Math.pow((nx - 0.00) / 0.22, 2) - Math.pow((nz + 0.80) / 0.12, 2)) * (120 + sharpRidge * 45);
        const balkans = Math.exp(-Math.pow((nx - 0.48) / 0.12, 2) - Math.pow((nz - 0.46) / 0.16, 2)) * (85 + sharpRidge * 35);
        const highlands = Math.exp(-Math.pow((nx + 0.50) / 0.085, 2) - Math.pow((nz + 0.56) / 0.085, 2)) * (55 + sharpRidge * 20);
        const iberia = Math.exp(-Math.pow((nx + 0.65) / 0.18, 2) - Math.pow((nz - 0.55) / 0.16, 2)) * (45 + n1 * 15);

        h += (alps + pyrenees + carpathians + nordic + balkans + highlands + iberia) * coastFade;

        const rDist = distToRivers(nx, nz, EUROPE_RIVERS);
        if (rDist < 0.010 && h < 100) {
          h = Math.min(h, 4.5);
          biome = 'river';
        } else if (h > 260) biome = 'snow';
        else if (h > 145) biome = 'mountain';
        else if (h > 55 || iberia > 22) biome = 'hill';
        else if (sd < 0.020) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'africa') {
      const sd = this.mapSignedDistance('africa', nx, nz);
      if (sd < -0.018) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.018, 0.036);
      let h = (16 + (n1 * 0.5 + 0.5) * 26 + n2 * 12 + n3 * 6) * coastFade - (1 - coastFade) * 20;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'desert' | 'savannah' | 'jungle' = 'desert';

      if (sd > 0) {
        // A handful of low ranges: Atlas, Ethiopian Highlands, Kilimanjaro, Drakensberg.
        const atlas = Math.exp(-Math.pow((nx + 0.44) / 0.18, 2) - Math.pow((nz + 0.66) / 0.08, 2)) * (125 + sharpRidge * 55);
        const ethiopia = Math.exp(-Math.pow((nx - 0.48) / 0.14, 2) - Math.pow((nz + 0.18) / 0.14, 2)) * (140 + sharpRidge * 55);
        const kiliD = Math.hypot(nx - 0.41, nz - 0.125);
        const kili = kiliD < 0.10 ? Math.pow(1 - kiliD / 0.10, 1.8) * 260 : 0;
        const draken = Math.exp(-Math.pow((nx - 0.20) / 0.12, 2) - Math.pow((nz - 0.66) / 0.14, 2)) * (90 + sharpRidge * 35);

        h += (atlas + ethiopia + kili + draken) * coastFade;

        const lakeVic = Math.hypot(nx - 0.31, nz - 0.05) < 0.052;
        const rDist = distToRivers(nx, nz, AFRICA_RIVERS);
        if (lakeVic || (rDist < 0.012 && h < 120)) {
          h = Math.min(h, 5.0);
          biome = 'river';
        } else if (rDist < 0.042 && nz < -0.15) {
          biome = 'plain'; // Fertile lush green Nile River Valley cutting through the Sahara!
        } else if (h > 240) {
          biome = 'snow'; // Snow-capped Mount Kilimanjaro crown!
        } else if (h > 130) {
          biome = 'mountain';
        } else if (nz < -0.22) {
          biome = 'desert'; // Golden Sahara dunes
        } else if (nz < 0.16 && nx < 0.25) {
          biome = 'jungle'; // Deep emerald Congo rainforest
        } else if (nz > 0.42 && nx < 0.05) {
          biome = 'desert'; // Namib / Kalahari desert
        } else {
          biome = 'savannah'; // Golden-green Serengeti & Southern African plateau
        }
      }
      return { h, biome };
    }

    if (id === 'world') {
      const sd = this.mapSignedDistance('world', nx, nz);
      if (sd < -0.015) return { h: -36, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.015, 0.028);
      let h = (14 + (n1 * 0.5 + 0.5) * 26 + n2 * 10 + n3 * 5) * coastFade - (1 - coastFade) * 22;
      let biome: 'sea' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'desert' | 'savannah' | 'jungle' = 'plain';

      if (sd > 0) {
        // Only the three great chains survive at a much lower scale.
        const everest = Math.exp(-Math.pow((nx - 0.45) / 0.12, 2) - Math.pow((nz + 0.15) / 0.075, 2)) * (240 + sharpRidge * 90);
        const rockies = Math.exp(-Math.pow((nx + 0.72) / 0.08, 2) - Math.pow((nz + 0.34) / 0.24, 2)) * (140 + sharpRidge * 55);
        const andes = Math.exp(-Math.pow((nx + 0.54) / 0.045, 2) - Math.pow((nz - 0.42) / 0.28, 2)) * (160 + sharpRidge * 60);

        h += (everest + rockies + andes) * coastFade;

        if (nz > 0.78 || nz < -0.62 || h > 270) biome = 'snow'; // Antarctica, Greenland, Arctic & Everest snow!
        else if (h > 150) biome = 'mountain';
        else if (h > 70) biome = 'hill';
        else if ((nx > -0.14 && nx < 0.34 && nz > -0.18 && nz < 0.02) || (nx > 0.56 && nx < 0.76 && nz > 0.32 && nz < 0.52)) biome = 'desert'; // Sahara, Arabia & Australian Outback
        else if ((nx > -0.52 && nx < -0.28 && nz > 0.12 && nz < 0.38) || (nx > -0.02 && nx < 0.16 && nz > 0.02 && nz < 0.18)) biome = 'jungle'; // Amazon & Congo
        else if (nx > -0.02 && nx < 0.24 && nz > 0.14 && nz < 0.52) biome = 'savannah';
        else if (sd < 0.015) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'japan_pacific') {
      const sd = this.mapSignedDistance('japan_pacific', nx, nz);
      if (sd < -0.02) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.02, 0.036);
      let h = (18 + (n1 * 0.5 + 0.5) * 48 + n2 * 22 + n3 * 10) * coastFade - (1 - coastFade) * 24;
      let biome: 'sea' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'volcano' = 'plain';

      if (sd > 0) {
        // Iconic Mount Fuji symmetrical volcanic cone!
        const fujiD = Math.hypot(nx - 0.044, nz - 0.118);
        const fuji = fujiD < 0.11 ? Math.pow(1 - fujiD / 0.11, 1.55) * 920 - (fujiD < 0.014 ? 70 : 0) : 0;
        const jAlps = Math.exp(-Math.pow((nx + 0.08) / 0.16, 2) - Math.pow((nz - 0.06) / 0.14, 2)) * (420 + sharpRidge * 210);
        const hokPeaks = Math.exp(-Math.pow((nx - 0.36) / 0.14, 2) - Math.pow((nz + 0.52) / 0.12, 2)) * (360 + sharpRidge * 160);
        h += (fuji + jAlps + hokPeaks) * coastFade;

        if (h > 460) biome = 'snow';
        else if (fuji > 180) biome = 'volcano';
        else if (h > 220) biome = 'mountain';
        else if (h > 75) biome = 'hill';
        else if (sd < 0.02) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'mars') {
      let h = 64 + (n1 * 0.5 + 0.5) * 30 + n2 * 22 + n3 * 11 + sharpRidge * 20;
      const tharsis = Math.exp(-Math.pow((nx + 0.40) / 0.32, 2) - Math.pow((nz + 0.42) / 0.30, 2));
      h += tharsis * 65;

      // Olympus Mons: giant shield volcano with a summit caldera.
      const olympusD = Math.hypot(nx + 0.38, nz + 0.42);
      let volcanoMask = 0;
      if (olympusD < 0.21) {
        const t = 1 - olympusD / 0.21;
        const olympus = Math.pow(t, 1.45) * 430;
        h += olympus;
        volcanoMask = Math.max(volcanoMask, olympus);
        if (olympusD < 0.026) h -= (1 - olympusD / 0.026) * 48;
      }

      // Tharsis Montes: Arsia, Pavonis and Ascraeus.
      const arsia = Math.exp(-Math.pow((nx + 0.56) / 0.075, 2) - Math.pow((nz + 0.18) / 0.075, 2)) * 190;
      const pavonis = Math.exp(-Math.pow((nx + 0.36) / 0.070, 2) - Math.pow((nz + 0.64) / 0.070, 2)) * 175;
      const ascraeus = Math.exp(-Math.pow((nx + 0.18) / 0.075, 2) - Math.pow((nz + 0.72) / 0.075, 2)) * 205;
      h += arsia + pavonis + ascraeus;
      volcanoMask = Math.max(volcanoMask, arsia, pavonis, ascraeus);

      // Elysium Mons.
      const elysiumD = Math.hypot(nx - 0.50, nz + 0.35);
      if (elysiumD < 0.13) {
        const t = 1 - elysiumD / 0.13;
        const elysium = Math.pow(t, 1.5) * 250;
        h += elysium;
        volcanoMask = Math.max(volcanoMask, elysium);
      }

      // Valles Marineris: deep winding canyon system.
      let canyonCut = 0;
      if (nx > -0.47 && nx < 0.39) {
        const vmCurve = 0.02 + (nx + 0.46) * 0.15 - Math.sin((nx + 0.46) * 5.2) * 0.035;
        const cv = Math.abs(nz - vmCurve);
        const width = 0.042 + 0.012 * Math.sin(nx * 17 + 0.6);
        if (cv < width) {
          const cut = Math.cos((cv / Math.max(0.01, width)) * Math.PI * 0.5);
          canyonCut = cut * 88;
          h -= canyonCut;
        } else if (cv < width + 0.035) {
          h += (1 - (cv - width) / 0.035) * 14;
        }
      }

      // Basins and impact craters.
      for (const c of MARS_CRATERS) {
        const d = Math.hypot(nx - c.x, nz - c.z) / c.r;
        if (d < 1.4) {
          if (d < 0.9) {
            const q = d / 0.9;
            h -= c.depth * (1 - q * q);
          }
          h += c.rim * Math.exp(-Math.pow((d - 1) / 0.16, 2));
        }
      }

      // Polar ice caps.
      const northCap = THREE.MathUtils.smoothstep(-nz, 0.72, 0.90);
      const southCap = THREE.MathUtils.smoothstep(nz, 0.78, 0.93);
      h += northCap * 46 + southCap * 32 + northCap * Math.abs(n1) * 10;
      if (h < 8) h = 8;

      let biome: 'mars' | 'mars_highland' | 'mars_canyon' | 'mars_ice' | 'mars_volcano' = 'mars';
      if (northCap > 0.45 || southCap > 0.45) biome = 'mars_ice';
      else if (volcanoMask > 92) biome = 'mars_volcano';
      else if (canyonCut > 20) biome = 'mars_canyon';
      else if (h > 185) biome = 'mars_highland';
      return { h, biome };
    }

    if (id === 'moon') {
      let h = 108 + (n1 * 0.5 + 0.5) * 58 + n2 * 26 + n3 * 12 + sharpRidge * 36;

      let maria = 0;
      for (const m of MOON_MARIA) {
        const d = Math.hypot(nx - m.x, nz - m.z) / m.r;
        if (d < 1) {
          const t = THREE.MathUtils.smoothstep(1 - d, 0, 0.55);
          h -= t * m.depth;
          if (t > maria) maria = t;
        }
      }

      let rimMax = 0;
      for (const c of MOON_CRATERS) {
        const d = Math.hypot(nx - c.x, nz - c.z) / c.r;
        if (d < 1.45) {
          if (d < 0.9) {
            const q = d / 0.9;
            h -= c.depth * (1 - q * q);
          }
          const rim = Math.exp(-Math.pow((d - 1) / 0.14, 2));
          h += c.rim * rim;
          if (rim > rimMax) rimMax = rim;
        }
      }
      if (h < 14) h = 14;
      let biome: 'lunar' | 'lunar_maria' | 'lunar_crater' = 'lunar';
      if (rimMax > 0.55) biome = 'lunar_crater';
      else if (maria > 0.5) biome = 'lunar_maria';
      return { h, biome };
    }

    if (id === 'asteroid_belt') {
      let h = 48 + (n1 * 0.5 + 0.5) * 56 + n2 * 30 + n3 * 16 + Math.pow(sharpRidge, 1.35) * 125;
      h += Math.pow(Math.abs(Math.sin(nx * 13.7 + nz * 9.3 + n1 * 2.1)), 5) * 52;
      let rimMax = 0;
      for (const c of ASTEROID_CRATERS) {
        const d = Math.hypot(nx - c.x, nz - c.z) / c.r;
        if (d < 1.45) {
          if (d < 0.9) {
            const q = d / 0.9;
            h -= c.depth * (1 - q * q);
          }
          const rim = Math.exp(-Math.pow((d - 1) / 0.14, 2));
          h += c.rim * rim;
          if (rim > rimMax) rimMax = rim;
        }
      }
      if (h < 22) h = 22;
      const biome = rimMax > 0.55 ? 'asteroid_ridge' : 'asteroid';
      return { h, biome };
    }

    if (id === 'arctic_fjords') {
      // Deep glacial fjord water channels carved through towering snowy cliff peninsulas.
      // Local coordinates keep the authored silhouette when the theatre is scaled up.
      const arcticScale = 8000 / this.mapHalfSize;
      const ax = x * arcticScale;
      const az = z * arcticScale;
      const fjordMain = Math.abs(nx - Math.sin(nz * 2.8) * 0.24);
      const fjordBranch = Math.abs(nz - Math.cos(nx * 2.4) * 0.26);
      const waterCut = Math.min(
        THREE.MathUtils.smoothstep(fjordMain, 0.08, 0.24),
        THREE.MathUtils.smoothstep(fjordBranch, 0.09, 0.26)
      );
      const edgeMask = 1.0 - THREE.MathUtils.smoothstep(Math.max(Math.abs(nx), Math.abs(nz)), 0.72, 0.94);
      let h = (260 + sharpRidge * 380 + n1 * 120 + n2 * 60) * waterCut * edgeMask - (1 - waterCut * edgeMask) * 28;
      // Floating glacial icebergs in the fjord waters
      const iceberg = Math.sin(ax * 0.0028) * Math.cos(az * 0.0026);
      if (h < 0 && iceberg > 0.86) h = 28 + (iceberg - 0.86) * 240;

      const biome = h <= 0 ? 'sea' : h > 160 ? 'snow' : h > 55 ? 'mountain' : 'snow';
      return { h, biome };
    }

    // Crimson Canyon Archipelago (authored at 5.4 x 5.4 km, scalable to the new 4× base).
    const canyonScale = 2700 / this.mapHalfSize;
    const cx = x * canyonScale;
    const cz = z * canyonScale;
    const canyonCenter = Math.sin(cz * 0.0015) * 510 + Math.cos(cz * 0.00075) * 210;
    const distFromCanyon = Math.abs(cx - canyonCenter);
    const crossCenter = Math.cos(cx * 0.0014) * 390;
    const distFromCross = Math.abs(cz - crossCenter);
    const corridorFactor = Math.min(
      THREE.MathUtils.smoothstep(distFromCanyon, 165, 540),
      THREE.MathUtils.smoothstep(distFromCross, 195, 570)
    );
    const cRidge = 1.0 - Math.abs(Math.sin(cx * 0.0016 - cz * 0.0013));
    let height = (n1 * 0.5 + 0.5) * 270 + n2 * 95 + n3 * 45 + Math.pow(cRidge, 2.2) * 240;
    const terrace = Math.floor(height / 76) * 76 + (height % 76) * 0.42;
    height = THREE.MathUtils.lerp(height, terrace, 0.48);
    height *= 0.14 + 0.86 * corridorFactor;

    const spires = [
      { x: -720, z: -630, r: 420, h: 410 },
      { x:  780, z:  540, r: 450, h: 440 },
      { x: -840, z:  810, r: 400, h: 380 },
      { x:  735, z: -840, r: 420, h: 400 }
    ];
    for (const s of spires) {
      const d = Math.hypot(cx - s.x, cz - s.z);
      if (d < s.r) {
        const t = 1 - d / s.r;
        height += t * t * s.h;
      }
    }
    const edgeDist = Math.max(Math.abs(cx), Math.abs(cz));
    const islandMask = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 1920, 2610);
    height = height * islandMask - (1.0 - islandMask) * 28;
    if (distFromCanyon < 165) height = Math.min(height, -6);

    return { h: height, biome: 'canyon' };
  }

  private createTerrainDetailTexture(): THREE.CanvasTexture {
    const size = 1024;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#ececec';
    ctx.fillRect(0, 0, size, size);

    // Soft field / plateau patches at two scales for richer ground from altitude.
    for (let i = 0; i < 360; i++) {
      const x = (i * 137 + (i % 7) * 43) % size;
      const y = (i * 263 + (i % 11) * 29) % size;
      const w = 22 + (i % 6) * 26;
      const h = 18 + ((i * 3) % 6) * 22;
      const shade = 204 + ((i * 37) % 44);
      ctx.fillStyle = `rgba(${shade},${shade},${shade},0.5)`;
      ctx.fillRect(x, y, w, h);
    }
    for (let i = 0; i < 900; i++) {
      const x = (i * 71 + (i % 13) * 19) % size;
      const y = (i * 113 + (i % 17) * 31) % size;
      const w = 8 + (i % 4) * 7;
      const h = 6 + ((i * 5) % 4) * 6;
      const v = i % 2 === 0 ? 250 : 188;
      ctx.fillStyle = `rgba(${v},${v},${v},0.3)`;
      ctx.fillRect(x, y, w, h);
    }
    // Fine crop / soil speckle.
    for (let i = 0; i < 14000; i++) {
      const x = (i * 193 + (i % 17) * 11) % size;
      const y = (i * 97 + (i % 13) * 23) % size;
      const v = i % 2 === 0 ? 252 : 186;
      ctx.fillStyle = `rgba(${v},${v},${v},0.28)`;
      ctx.fillRect(x, y, 2, 2);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    const tiles = Math.round(Math.max(28, this.mapHalfSize / 170));
    tex.repeat.set(tiles, tiles);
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
          else if (h < 105) color.setRGB(0.65, 0.42, 0.28);
          else if (h < 290) color.setRGB(0.54, 0.32, 0.25);
          else color.setRGB(0.55, 0.50, 0.48);
        } else {
          switch (biome) {
            case 'sea':       color.setRGB(0.11, 0.34, 0.45); break;
            case 'river':     color.setRGB(0.12, 0.55, 0.74); break;
            case 'coast':     color.setRGB(0.80, 0.72, 0.52); break;
            case 'plain':     color.setRGB(0.28, 0.54, 0.27); break;
            case 'hill':      color.setRGB(0.45, 0.52, 0.28); break;
            case 'mountain':  color.setRGB(0.45, 0.43, 0.41); break;
            case 'dolomite':  color.setRGB(0.76, 0.73, 0.70); break;
            case 'snow':      color.setRGB(0.93, 0.96, 1.00); break;
            case 'volcano':   color.setRGB(0.22, 0.19, 0.19); break;
            case 'desert':    color.setRGB(0.86, 0.73, 0.47); break;
            case 'savannah':  color.setRGB(0.64, 0.62, 0.31); break;
            case 'jungle':    color.setRGB(0.16, 0.42, 0.20); break;
            case 'mars':          color.setRGB(0.66, 0.30, 0.18); break;
            case 'mars_highland': color.setRGB(0.77, 0.45, 0.29); break;
            case 'mars_canyon':   color.setRGB(0.41, 0.17, 0.12); break;
            case 'mars_ice':      color.setRGB(0.90, 0.88, 0.83); break;
            case 'mars_volcano':  color.setRGB(0.36, 0.18, 0.14); break;
            case 'lunar':         color.setRGB(0.62, 0.64, 0.67); break;
            case 'lunar_maria':   color.setRGB(0.31, 0.33, 0.38); break;
            case 'lunar_crater':  color.setRGB(0.78, 0.80, 0.84); break;
            case 'asteroid':      color.setRGB(0.34, 0.30, 0.33); break;
            case 'asteroid_ridge':color.setRGB(0.54, 0.46, 0.43); break;
          }
        }

        const jitter =
          (((ix * 17 + iz * 31) % 9) - 4) * 0.007 +
          Math.sin(ix * 0.37 + iz * 0.23) * 0.005;
        colors[idx * 3] = THREE.MathUtils.clamp(color.r + jitter, 0, 1);
        colors[idx * 3 + 1] = THREE.MathUtils.clamp(color.g + jitter, 0, 1);
        colors[idx * 3 + 2] = THREE.MathUtils.clamp(color.b + jitter, 0, 1);
      }
    }

    geom.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geom.computeVertexNormals();

    const mat = new THREE.MeshLambertMaterial({
      vertexColors: true,
      map: this.createTerrainDetailTexture(),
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

  private buildUrbanClusters(): void {
    const cities = this.meta.cities;
    if (cities.length === 0) return;

    const total = cities.reduce((acc, c) => acc + c.count, 0);
    if (total === 0) return;
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xebe2d0 });
    const inst = new THREE.InstancedMesh(geom, mat, total);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    const palette =
      this.meta.id === 'mars'
        ? [0xc56a4a, 0xe0b08a, 0x9a4f3a, 0xd8c2a8]
        : this.meta.id === 'moon'
          ? [0xd8dde4, 0xb8c0cc, 0x8f98a6, 0xe8edf2]
          : this.meta.id === 'asteroid_belt'
            ? [0x9aa6b5, 0xb9c2cf, 0x6f7b8a, 0xd4a26a]
            : [0xd98e68, 0xebe3d3, 0xc5ccd4, 0xbfae92];

    let cursor = 0;
    for (let cityIndex = 0; cityIndex < cities.length; cityIndex++) {
      const city = cities[cityIndex];
      const tier = city.tier ?? 'city';
      const urbanScale = THREE.MathUtils.clamp(Math.pow(city.spread / 900, 0.42), 0.9, 2.2);
      const coreCount = Math.max(
        3,
        Math.floor(city.count * (tier === 'major' ? 0.2 : tier === 'city' ? 0.12 : 0.04))
      );
      let seed = (cityIndex * 2654435761 + city.count * 977) >>> 0;
      const rand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };

      for (let i = 0; i < city.count; i++) {
        // Golden-angle spiral fills the urban footprint evenly with an organic scatter.
        const rNorm = Math.sqrt((i + 0.3 + rand() * 0.55) / city.count) * 0.96;
        const angle = i * 2.3999632 + (rand() - 0.5) * 0.35;
        const dist = Math.max(24, rNorm * city.spread);
        const bx = city.x + Math.cos(angle) * dist;
        const bz = city.z + Math.sin(angle) * dist;
        const groundY = this.getTerrainHeight(bx, bz);
        const isTower = i < coreCount;
        if (groundY < 3) {
          dummy.scale.set(0, 0, 0);
        } else {
          const w = ((isTower ? 22 : 14) + rand() * (isTower ? 14 : 13)) * urbanScale;
          const h = ((isTower ? 50 : 14) + rand() * (isTower ? 70 : 26)) * urbanScale;
          dummy.position.set(bx, groundY + h * 0.45, bz);
          dummy.rotation.set(0, rand() * Math.PI, 0);
          dummy.scale.set(w, h, w);
        }
        dummy.updateMatrix();
        inst.setMatrixAt(cursor, dummy.matrix);
        if (isTower && i % 3 === 0) tint.setHex(0x9ab0bf);
        else tint.setHex(palette[(i + cityIndex) % palette.length]);
        inst.setColorAt(cursor, tint);
        cursor++;
      }
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    this.group.add(inst);
  }

  /** Warm city-light clusters, faded in by the weather system after dusk. */
  private buildCityLights(): void {
    const cities = this.meta.cities;
    if (cities.length === 0) return;

    const positions: number[] = [];
    const colors: number[] = [];
    for (let cityIndex = 0; cityIndex < cities.length; cityIndex++) {
      const city = cities[cityIndex];
      const lightCount = Math.max(6, Math.min(56, Math.round(city.count * 0.4)));
      let seed = (cityIndex * 2246822519 + 3266489917) >>> 0;
      const rand = () => {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        return seed / 4294967296;
      };
      for (let i = 0; i < lightCount; i++) {
        const r = Math.sqrt(rand()) * city.spread * 0.94;
        const angle = rand() * Math.PI * 2;
        const x = city.x + Math.cos(angle) * r;
        const z = city.z + Math.sin(angle) * r;
        const ground = this.getTerrainHeight(x, z);
        if (ground < 3) continue;
        positions.push(x, ground + 16 + rand() * 42, z);
        const warm = rand();
        colors.push(1.0, 0.72 + warm * 0.22, 0.36 + warm * 0.34);
      }
    }
    if (positions.length === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = 64;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.25, 'rgba(255,244,205,0.92)');
      grad.addColorStop(0.6, 'rgba(255,205,120,0.35)');
      grad.addColorStop(1, 'rgba(255,190,90,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
    }
    const sprite = new THREE.CanvasTexture(canvas);

    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: Math.max(26, Math.min(82, this.mapHalfSize * 0.00042)),
      map: sprite,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexColors: true,
      sizeAttenuation: true
    });
    this.cityLightsMat = mat;
    this.cityLights = new THREE.Points(geom, mat);
    this.cityLights.visible = false;
    this.cityLights.frustumCulled = false;
    this.group.add(this.cityLights);
  }

  public setCityLights(factor: number): void {
    const f = THREE.MathUtils.clamp(factor, 0, 1);
    if (this.cityLights && this.cityLightsMat) {
      this.cityLights.visible = f > 0.015;
      this.cityLightsMat.opacity = f;
    }
    if (this.cloudMat) {
      // Cloud billboards are unlit, so dim them manually for believable nights.
      this.cloudMat.color.setRGB(1 - f * 0.68, 1 - f * 0.63, 1 - f * 0.52);
    }
    if (this.skyMaterial) {
      const id = this.meta.id;
      const stars =
        id === 'moon'
          ? 0.86 + f * 0.14
          : id === 'asteroid_belt'
            ? 0.92 + f * 0.08
            : id === 'mars'
              ? 0.18 + f * 0.74
              : 0.55 * f;
      this.skyMaterial.uniforms.uStars.value = stars;
    }
  }

  /** Connect neighbouring cities with subtle terrain-hugging road ribbons. */
  private buildRoadNetwork(): void {
    const cities = this.meta.cities;
    if (cities.length < 2) return;

    const positions: number[] = [];
    const maxLen = this.mapHalfSize * 0.42;
    const stepLen = Math.max(240, this.mapHalfSize * 0.0065);
    const roadLift = Math.max(2.0, this.mapHalfSize * 0.00004);
    const seen = new Set<string>();
    const MAX_FLOATS = 90000;

    for (let i = 0; i < cities.length && positions.length < MAX_FLOATS; i++) {
      const a = cities[i];
      const nearest: Array<{ j: number; d: number }> = [];
      for (let j = 0; j < cities.length; j++) {
        if (j === i) continue;
        const d = Math.hypot(cities[j].x - a.x, cities[j].z - a.z);
        if (d > 1 && d < maxLen) nearest.push({ j, d });
      }
      nearest.sort((p, q) => p.d - q.d);
      for (const { j, d } of nearest.slice(0, 2)) {
        if (positions.length >= MAX_FLOATS) break;
        const key = i < j ? `${i}:${j}` : `${j}:${i}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const b = cities[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const len = Math.hypot(dx, dz) || 1;
        const bow = Math.sin((i * 1.7 + j) * 1.3) * Math.min(d * 0.045, this.mapHalfSize * 0.012);
        const steps = Math.max(2, Math.ceil(d / stepLen));
        let prevOk = false;
        let prevX = 0;
        let prevY = 0;
        let prevZ = 0;
        for (let s = 0; s <= steps; s++) {
          const t = s / steps;
          const curve = Math.sin(t * Math.PI) * bow;
          const px = a.x + dx * t - (dz / len) * curve;
          const pz = a.z + dz * t + (dx / len) * curve;
          const h = this.getTerrainHeight(px, pz);
          const ok = h > 2.5;
          if (ok) {
            const py = h + roadLift;
            if (prevOk && s > 0) positions.push(prevX, prevY, prevZ, px, py, pz);
            prevX = px;
            prevY = py;
            prevZ = pz;
            prevOk = true;
          } else {
            prevOk = false;
          }
        }
      }
    }

    if (positions.length === 0) return;
    const geom = new THREE.BufferGeometry();
    geom.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xd9c79e,
      transparent: true,
      opacity: 0.3,
      depthWrite: false
    });
    const lines = new THREE.LineSegments(geom, mat);
    lines.frustumCulled = false;
    this.group.add(lines);
  }

  private buildAirbaseRunways(): void {
    if (this.meta.airbases.length === 0) return;

    const asphaltMat = new THREE.MeshLambertMaterial({ color: 0x2b3036 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const beaconMat = new THREE.MeshBasicMaterial({ color: 0x39ff88 });
    const hangarMat = new THREE.MeshLambertMaterial({ color: 0x5c6670 });

    for (const ab of this.meta.airbases) {
      const groundY = Math.max(4, this.getTerrainHeight(ab.x, ab.z));
      const g = new THREE.Group();
      g.position.set(ab.x, groundY + 3.0, ab.z);
      g.rotation.y = ab.yaw;

      g.add(new THREE.Mesh(new THREE.BoxGeometry(46, 3.5, 620), asphaltMat));
      for (let z = -260; z <= 260; z += 52) {
        const dash = new THREE.Mesh(new THREE.BoxGeometry(3.0, 4.0, 24), stripeMat);
        dash.position.set(0, 0.2, z);
        g.add(dash);
      }
      for (const z of [-130, 30, 150]) {
        const shelter = new THREE.Mesh(new THREE.BoxGeometry(36, 15, 44), hangarMat);
        shelter.position.set(54, 7.5, z);
        g.add(shelter);
      }
      for (const z of [-312, 312]) {
        for (const x of [-22, 22]) {
          const b = new THREE.Mesh(new THREE.SphereGeometry(3.5, 6, 4), beaconMat);
          b.position.set(x, 4.2, z);
          g.add(b);
        }
      }
      this.group.add(g);
    }
  }

  private buildInstancedForests(): void {
    if (
      this.meta.id === 'arctic_fjords' ||
      this.meta.id === 'mars' ||
      this.meta.id === 'moon' ||
      this.meta.id === 'asteroid_belt'
    ) {
      return;
    }
    const ios = isIOSDevice();
    const referenceHalf: Record<MapId, number> = {
      italy: 25000,
      europe: 35000,
      africa: 35000,
      world: 45000,
      japan_pacific: 8000,
      arctic_fjords: 8000,
      canyon: 2700,
      mars: 30000,
      moon: 25000,
      asteroid_belt: 15000
    };
    const grow = Math.max(1, this.mapHalfSize / (referenceHalf[this.meta.id] ?? 25000));
    const treeScale = Math.pow(grow, 0.36);
    const count = ios
      ? Math.min(900, Math.round(600 * Math.pow(grow, 0.3)))
      : Math.min(2800, Math.round(1200 * Math.pow(grow, 0.38)));
    const coneGeom = new THREE.ConeGeometry(14 * treeScale, 46 * treeScale, 5);
    coneGeom.translate(0, 23 * treeScale, 0);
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
      // Skip Sahara north in Africa so trees grow in Congo / Rift / Cape / Europe / Italy / Japan
      if (this.meta.id === 'africa' && tz < -this.mapHalfSize * 0.20) continue;
      if (h > 18 && h < 310) {
        const sc = 0.9 + rand() * 1.1;
        dummy.position.set(tx, h - 2.0, tz);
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

  /** Floating asteroid field above the belt surface. */
  private buildAsteroidField(): void {
    const ios = isIOSDevice();
    const count = ios ? 150 : 270;
    const geom = new THREE.IcosahedronGeometry(1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0x9b8778, flatShading: true });
    const inst = new THREE.InstancedMesh(geom, mat, count);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();
    let seed = 0x5eed1234;
    const rand = () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
    const limit = this.mapHalfSize * 0.92;
    for (let i = 0; i < count; i++) {
      const x = (rand() * 2 - 1) * limit;
      const z = (rand() * 2 - 1) * limit;
      const ground = this.getTerrainHeight(x, z);
      const y = ground + 260 + rand() * 1550;
      const big = i < 16;
      const radius = big ? 90 + rand() * 130 : 16 + rand() * 74;
      dummy.position.set(x, y, z);
      dummy.rotation.set(rand() * Math.PI * 2, rand() * Math.PI * 2, rand() * Math.PI * 2);
      dummy.scale.set(
        radius * (0.7 + rand() * 0.7),
        radius * (0.55 + rand() * 0.75),
        radius * (0.7 + rand() * 0.7)
      );
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
      tint.setRGB(0.42 + rand() * 0.22, 0.34 + rand() * 0.18, 0.30 + rand() * 0.18);
      inst.setColorAt(i, tint);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    this.group.add(inst);
  }

  private buildVolcanoDetails(): void {
    const ventScale = this.mapHalfSize / 10000;
    const vents =
      this.meta.id === 'italy'
        ? [
            { x: 0.17 * this.mapHalfSize,  z: 0.82 * this.mapHalfSize,  r: 85 * ventScale },
            { x: 0.13 * this.mapHalfSize,  z: 0.25 * this.mapHalfSize,  r: 55 * ventScale },
            { x: 0.155 * this.mapHalfSize, z: 0.655 * this.mapHalfSize, r: 28 * ventScale }
          ]
        : this.meta.id === 'japan_pacific'
          ? [{ x: 0.044 * this.mapHalfSize, z: 0.118 * this.mapHalfSize, r: 65 }]
          : [];

    if (vents.length === 0) return;
    const lavaMat = new THREE.MeshBasicMaterial({ color: 0xff5a1f });
    for (const v of vents) {
      const y = this.getTerrainHeight(v.x, v.z) + 8;
      const disk = new THREE.Mesh(new THREE.CircleGeometry(v.r, 14), lavaMat);
      disk.rotation.x = -Math.PI / 2;
      disk.position.set(v.x, y, v.z);
      this.group.add(disk);
      this.volcanoVents.push(new THREE.Vector3(v.x, y + 10, v.z));
    }
  }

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
          obj.position.set(lm.x, groundY + (lm.yOffset ?? -3), lm.z);
          obj.scale.setScalar(lm.scale);
          obj.rotation.y = lm.yaw ?? 0;
          this.group.add(obj);

          // Leave Messina Bridge & Giant Torii Gate open to fly straight through!
          if (lm.id !== 'messina' && lm.id !== 'torii_j' && lm.id !== 'torii_w') {
            this.solidColliders.push({
              center: new THREE.Vector3(lm.x, groundY + 55, lm.z),
              radius: 52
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
    const archScale = this.mapHalfSize / 2700;
    const specs = [
      { x:   25, z: -360, yaw:  0.15, span: 135, height: 155, thick: 28 },
      { x: -245, z:  690, yaw: -0.45, span: 145, height: 170, thick: 30 },
      { x:  395, z:  165, yaw:  1.25, span: 125, height: 145, thick: 26 }
    ];

    const archMat = new THREE.MeshLambertMaterial({ color: 0x9c553b, flatShading: true });
    for (const rawSpec of specs) {
      const spec = {
        x: rawSpec.x * archScale,
        z: rawSpec.z * archScale,
        yaw: rawSpec.yaw,
        span: rawSpec.span * archScale,
        height: rawSpec.height * archScale,
        thick: rawSpec.thick * archScale
      };
      const baseY = Math.max(-5, this.getTerrainHeight(spec.x, spec.z) - 10 * archScale);
      const archGroup = new THREE.Group();
      archGroup.position.set(spec.x, baseY, spec.z);
      archGroup.rotation.y = spec.yaw;

      const torusGeom = new THREE.TorusGeometry(spec.span, spec.thick, 7, 14, Math.PI);
      torusGeom.scale(1.0, spec.height / spec.span, 1.15);
      archGroup.add(new THREE.Mesh(torusGeom, archMat));

      const pillarGeom = new THREE.CylinderGeometry(spec.thick * 0.95, spec.thick * 1.45, 70 * archScale, 7);
      const lp = new THREE.Mesh(pillarGeom, archMat);
      lp.position.set(-spec.span, -30 * archScale, 0);
      const rp = new THREE.Mesh(pillarGeom, archMat);
      rp.position.set(spec.span, -30 * archScale, 0);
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
    const skyGeom = new THREE.SphereGeometry(Math.max(38000, this.mapHalfSize * 4), 24, 16);
    const skyId = this.meta.id;
    this.starBase =
      skyId === 'moon' ? 0.86 : skyId === 'asteroid_belt' ? 0.92 : skyId === 'mars' ? 0.18 : 0;
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        uSunDir: { value: new THREE.Vector3(0.58, 0.44, -0.68).normalize() },
        uZenithColor: { value: new THREE.Color(this.meta.skyZenith) },
        uHorizonColor: { value: new THREE.Color(this.meta.skyHorizon) },
        uGroundHaze: { value: new THREE.Color(this.meta.mapSkyOverride ? this.meta.fogColor : 0xc8d8e4) },
        uStars: { value: this.starBase }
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
        uniform float uStars;
        varying vec3 vWorldDir;

        float starField(vec3 dir) {
          vec3 cell = floor(dir * 240.0);
          float h = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
          float star = smoothstep(0.9978, 0.9999, h);
          return star * (0.55 + 0.45 * sin(h * 90.0 + 1.3));
        }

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
          col += vec3(0.84, 0.92, 1.0) * starField(dir) * uStars;
          gl_FragColor = vec4(col, 1.0);
        }
      `
    });
    this.skyMaterial = skyMat;
    const sky = new THREE.Mesh(skyGeom, skyMat);
    sky.frustumCulled = false;
    this.group.add(sky);
  }

  public setSkyColors(zenith: number, horizon: number): void {
    if (!this.skyMaterial) return;
    (this.skyMaterial.uniforms.uZenithColor.value as THREE.Color).setHex(zenith);
    (this.skyMaterial.uniforms.uHorizonColor.value as THREE.Color).setHex(horizon);
  }

  private buildBillboardClouds(): void {
    if (this.meta.id === 'moon' || this.meta.id === 'asteroid_belt') return;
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
    this.cloudMat = cloudMat;

    const count = this.meta.id === 'mars' ? (isIOSDevice() ? 18 : 34) : isIOSDevice() ? 70 : 120;
    const clouds = new THREE.InstancedMesh(cloudGeom, cloudMat, count);
    const dummy = new THREE.Object3D();
    const scaleMult = Math.max(1.2, this.mapHalfSize / 3500);

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (i % 7) * 0.41;
      const radius = 900 + ((i * 887) % Math.round(this.mapHalfSize * 0.94));
      const y = 1150 + ((i * 157) % 950);
      dummy.position.set(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
      dummy.rotation.set(Math.PI / 2, 0, angle);
      dummy.scale.set((260 + ((i * 47) % 280)) * scaleMult, (150 + ((i * 31) % 160)) * scaleMult, 1);
      dummy.updateMatrix();
      clouds.setMatrixAt(i, dummy.matrix);
    }

    clouds.instanceMatrix.needsUpdate = true;
    clouds.frustumCulled = false;
    this.group.add(clouds);
  }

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

  public hasLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    const dist = from.distanceTo(to);
    if (dist < 15) return true;

    const steps = Math.min(28, Math.max(6, Math.ceil(dist / 75)));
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

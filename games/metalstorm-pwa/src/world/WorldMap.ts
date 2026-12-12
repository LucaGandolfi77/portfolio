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
  repairRingSpecs: Array<{ x: number; z: number; altAboveGround: number; yaw: number }>;
  captureZoneSpecs: Array<{ id: string; label: string; x: number; z: number; altAboveGround: number }>;
  soloWaypoints: SoloWaypointSpec[];
  blueSpawn: { x: number; z: number };
  redSpawn: { x: number; z: number };
  landmarks: MapLandmarkInfo[];
  cities: CityClusterSpec[];
  airbases: AirbaseSpec[];
}

export const MAP_CATALOG: Record<MapId, MapMetadata> = {
  italy: {
    id: 'italy',
    name: 'ITALY (20×20 km)',
    subtitle: 'Ultra-Massive Real Peninsula: Alps, Dolomites, Po Valley, Lakes, Apennines, Rome, Venice, Pisa, Milan, Vesuvius, Etna & Messina Bridge',
    halfSize: 10000, // 20.0 km x 20.0 km!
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
    cities: [
      { name: 'MILAN',    x: -2040, z: -5600, count: 48, spread: 420 },
      { name: 'TURIN',    x: -3700, z: -5350, count: 32, spread: 340 },
      { name: 'GENOA',    x: -2880, z: -4040, count: 30, spread: 300 },
      { name: 'VENICE',   x:  1140, z: -4780, count: 38, spread: 350 },
      { name: 'BOLOGNA',  x:  -620, z: -3750, count: 30, spread: 320 },
      { name: 'FLORENCE', x:  -950, z: -2150, count: 34, spread: 340 },
      { name: 'PISA',     x: -1620, z: -2100, count: 24, spread: 260 },
      { name: 'ROME',     x:  -300, z:  1120, count: 56, spread: 480 },
      { name: 'NAPLES',   x:  1140, z:  2460, count: 44, spread: 390 },
      { name: 'BARI',     x:  3960, z:  3020, count: 28, spread: 310 },
      { name: 'PALERMO',  x:   320, z:  7620, count: 30, spread: 320 },
      { name: 'CATANIA',  x:  1960, z:  8450, count: 28, spread: 300 },
      { name: 'CAGLIARI', x: -4750, z:  3900, count: 26, spread: 290 }
    ],
    airbases: [
      { name: 'AVIANO AB',       x:   580, z: -5720, yaw:  0.35 },
      { name: 'PRATICA DI MARE', x:  -380, z:  1620, yaw: -0.45 },
      { name: 'SIGONELLA AB',    x:  1600, z:  8580, yaw:  0.15 }
    ]
  },

  europe: {
    id: 'europe',
    name: 'EUROPE (28×28 km)',
    subtitle: 'Colossal Continent: UK, France, Iberia, Alps, Germany, Italy, Greece, Nordics, Rivers & 7 Iconic Blender Monuments',
    halfSize: 14000, // 28.0 km x 28.0 km!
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
    cities: [
      { name: 'LONDON',    x: -5360, z: -4300, count: 48, spread: 480 },
      { name: 'PARIS',     x: -3300, z:  -560, count: 52, spread: 500 },
      { name: 'BRUSSELS',  x: -2300, z: -2900, count: 28, spread: 340 },
      { name: 'AMSTERDAM', x: -2040, z: -4240, count: 28, spread: 340 },
      { name: 'MADRID',    x: -8700, z:  6840, count: 38, spread: 420 },
      { name: 'LISBON',    x: -11100, z: 7840, count: 24, spread: 310 },
      { name: 'BARCELONA', x: -5100, z:  5700, count: 34, spread: 380 },
      { name: 'BERLIN',    x:  2240, z: -4100, count: 44, spread: 460 },
      { name: 'MUNICH',    x:  1840, z:  -240, count: 32, spread: 360 },
      { name: 'ZURICH',    x:   360, z:  1160, count: 26, spread: 320 },
      { name: 'VIENNA',    x:  4300, z:  -360, count: 34, spread: 380 },
      { name: 'WARSAW',    x:  6300, z: -4300, count: 32, spread: 380 },
      { name: 'MILAN',     x:  1680, z:  3840, count: 32, spread: 360 },
      { name: 'ROME',      x:  3040, z:  6840, count: 42, spread: 430 },
      { name: 'ATHENS',    x:  8960, z:  9240, count: 32, spread: 380 }
    ],
    airbases: [
      { name: 'RAF LAKENHEATH', x: -5040, z: -5160, yaw:  0.2 },
      { name: 'RAMSTEIN AB',    x:  -360, z: -2240, yaw: -0.3 },
      { name: 'ORLY / PARIS',   x: -3240, z:   160, yaw:  0.4 },
      { name: 'AVIANO EU',      x:  2640, z:  3760, yaw:  0.1 }
    ]
  },

  africa: {
    id: 'africa',
    name: 'AFRICA (28×28 km)',
    subtitle: 'Sahara Desert, Nile Delta, Giza Pyramids, Atlas Mountains, Congo Basin, Kilimanjaro, Lake Victoria, Madagascar & Cape Town',
    halfSize: 14000, // 28.0 km x 28.0 km!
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
    cities: [
      { name: 'CAIRO',        x:  4250, z: -9250, count: 52, spread: 480 },
      { name: 'CASABLANCA',   x: -7400, z: -8700, count: 36, spread: 380 },
      { name: 'ALGIERS',      x: -2900, z: -9900, count: 32, spread: 360 },
      { name: 'LAGOS',        x: -4400, z: -1500, count: 44, spread: 430 },
      { name: 'KINSHASA',     x:  -650, z:   550, count: 36, spread: 390 },
      { name: 'ADDIS ABABA',  x:  6950, z: -2800, count: 32, spread: 360 },
      { name: 'NAIROBI',      x:  5600, z:   550, count: 38, spread: 390 },
      { name: 'JOHANNESBURG', x:  2850, z:  8850, count: 44, spread: 440 },
      { name: 'CAPE TOWN',    x:   650, z: 11350, count: 38, spread: 400 }
    ],
    airbases: [
      { name: 'CAIRO WEST AB', x:  3800, z: -8850, yaw:  0.15 },
      { name: 'NAIROBI AB',    x:  5300, z:   780, yaw: -0.45 },
      { name: 'CAPE AIRBASE',  x:   950, z: 10950, yaw:  0.30 }
    ]
  },

  world: {
    id: 'world',
    name: 'WORLD MAP (36×36 km)',
    subtitle: 'Global Earth Theater: Americas, Europe, Africa, Himalayas/Everest, Japan, Australia & 7 World Wonders!',
    halfSize: 18000, // 36.0 km x 36.0 km epic global theater!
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
    cities: [
      { name: 'NEW YORK',   x: -8200, z: -3800, count: 44, spread: 480 },
      { name: 'LOS ANGELES', x: -13400, z: -2800, count: 32, spread: 420 },
      { name: 'RIO',        x: -5400, z:  6400, count: 34, spread: 420 },
      { name: 'LONDON',     x:  -700, z: -5900, count: 34, spread: 400 },
      { name: 'PARIS',      x:  -120, z: -5050, count: 38, spread: 420 },
      { name: 'ROME',       x:   950, z: -3800, count: 32, spread: 380 },
      { name: 'CAIRO',      x:  1950, z: -1450, count: 36, spread: 400 },
      { name: 'CAPE TOWN',  x:  1450, z:  8450, count: 28, spread: 360 },
      { name: 'MUMBAI',     x:  6950, z:  -550, count: 34, spread: 400 },
      { name: 'TOKYO',      x: 13450, z: -3550, count: 44, spread: 460 },
      { name: 'SYDNEY',     x: 13200, z:  7650, count: 34, spread: 420 }
    ],
    airbases: [
      { name: 'ATLANTIC BASE', x: -7900, z: -3400, yaw:  0.2 },
      { name: 'EURO COMMAND',  x:   150, z: -4700, yaw: -0.3 },
      { name: 'PACIFIC BASE',  x: 13000, z: -3200, yaw:  0.4 }
    ]
  },

  japan_pacific: {
    id: 'japan_pacific',
    name: 'JAPAN & MT. FUJI (16×16 km)',
    subtitle: 'Pacific Archipelago: Towering Snow-Capped Mt. Fuji, Honshu, Hokkaido, Tokyo Bay & Fly-Through Giant Torii Gate',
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
    cities: [
      { name: 'TOKYO',   x:  1750, z:   450, count: 52, spread: 420 },
      { name: 'OSAKA',   x: -1850, z:  2450, count: 40, spread: 360 },
      { name: 'KYOTO',   x: -1650, z:  1650, count: 28, spread: 300 },
      { name: 'SAPPORO', x:  3150, z: -4450, count: 32, spread: 340 }
    ],
    airbases: [
      { name: 'YOKOTA AB', x: 1450, z: 250, yaw: -0.2 },
      { name: 'MISAWA AB', x: 2450, z: -2650, yaw: 0.3 }
    ]
  },

  arctic_fjords: {
    id: 'arctic_fjords',
    name: 'ARCTIC FJORDS (16×16 km)',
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
    name: 'CRIMSON CANYON (5.4×5.4 km)',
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
  }
};

export const MAP_LIST: MapMetadata[] = [
  MAP_CATALOG.italy,
  MAP_CATALOG.europe,
  MAP_CATALOG.africa,
  MAP_CATALOG.world,
  MAP_CATALOG.japan_pacific,
  MAP_CATALOG.arctic_fjords,
  MAP_CATALOG.canyon
];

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
// REAL GEOGRAPHIC COASTLINE POLYGONS (Normalized [-1, 1] x [-1, 1], -Z=North)
// ---------------------------------------------------------------------------

const ITALY_BOUNDED = makeBoundedPolys([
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
  [[0.24, 0.77], [0.24, 0.86], [0.21, 0.94], [0.10, 0.92], [0.00, 0.88], [-0.12, 0.82], [-0.11, 0.76], [0.02, 0.75], [0.14, 0.74]],
  [[-0.56, 0.08], [-0.44, 0.05], [-0.39, 0.14], [-0.38, 0.28], [-0.42, 0.42], [-0.50, 0.45], [-0.58, 0.41], [-0.61, 0.28], [-0.59, 0.16]],
  [[-0.52, -0.25], [-0.46, -0.24], [-0.43, -0.10], [-0.45, -0.02], [-0.54, -0.02], [-0.55, -0.14]],
  [[-0.31, -0.16], [-0.27, -0.16], [-0.27, -0.12], [-0.31, -0.12]],
  [[0.14, 0.64], [0.17, 0.64], [0.17, 0.67], [0.14, 0.67]]
]);

const EUROPE_BOUNDED = makeBoundedPolys([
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
  [[-0.52, -0.68], [-0.42, -0.64], [-0.36, -0.48], [-0.33, -0.34], [-0.38, -0.24], [-0.56, -0.22], [-0.60, -0.28], [-0.54, -0.36], [-0.58, -0.46], [-0.59, -0.58]],
  [[-0.74, -0.50], [-0.64, -0.48], [-0.63, -0.30], [-0.75, -0.29], [-0.77, -0.40]],
  [[0.24, 0.75], [0.34, 0.76], [0.31, 0.85], [0.20, 0.81]],
  [[0.02, 0.45], [0.09, 0.45], [0.09, 0.68], [0.01, 0.67]],
  [[-0.36, 0.54], [-0.30, 0.53], [-0.31, 0.58], [-0.36, 0.58]],
  [[0.58, 0.86], [0.74, 0.87], [0.73, 0.91], [0.58, 0.90]],
  [[-0.18, -0.95], [0.24, -0.95], [0.32, -0.74], [0.26, -0.60], [0.08, -0.57], [-0.02, -0.66], [-0.14, -0.66], [-0.24, -0.80]]
]);

/** Real African Continent + Madagascar + Sinai */
const AFRICA_BOUNDED = makeBoundedPolys([
  [
    [-0.48, -0.78], [-0.24, -0.82], [-0.02, -0.76], [ 0.14, -0.68], [ 0.34, -0.70],
    [ 0.44, -0.62], [ 0.50, -0.42], [ 0.62, -0.24], [ 0.76, -0.20], [ 0.72, -0.02],
    [ 0.56,  0.14], [ 0.48,  0.34], [ 0.42,  0.54], [ 0.28,  0.76], [ 0.08,  0.86],
    [-0.04,  0.82], [-0.08,  0.62], [-0.16,  0.38], [-0.18,  0.14], [-0.26, -0.06],
    [-0.44, -0.10], [-0.66, -0.12], [-0.78, -0.28], [-0.76, -0.48], [-0.62, -0.66]
  ],
  // Madagascar
  [[0.62, 0.34], [0.72, 0.32], [0.70, 0.64], [0.59, 0.66], [0.56, 0.48]]
]);

/** Global World Map: All Major Continents in Classic Mercator Projection! */
const WORLD_BOUNDED = makeBoundedPolys([
  // North America
  [[-0.92, -0.72], [-0.62, -0.74], [-0.40, -0.52], [-0.42, -0.26], [-0.52, -0.10], [-0.62, -0.14], [-0.64, -0.02], [-0.56, 0.08], [-0.64, 0.10], [-0.74, -0.08], [-0.84, -0.32], [-0.90, -0.52]],
  // Greenland
  [[-0.36, -0.86], [-0.16, -0.86], [-0.20, -0.62], [-0.34, -0.64]],
  // South America
  [[-0.56, 0.10], [-0.36, 0.16], [-0.24, 0.34], [-0.34, 0.58], [-0.44, 0.76], [-0.50, 0.72], [-0.54, 0.46], [-0.60, 0.24]],
  // Europe
  [[-0.12, -0.26], [-0.10, -0.44], [-0.02, -0.66], [0.16, -0.68], [0.22, -0.44], [0.16, -0.24], [0.06, -0.20], [0.02, -0.24], [-0.04, -0.22]],
  // Africa
  [[-0.10, -0.16], [0.06, -0.16], [0.16, -0.12], [0.24, 0.06], [0.20, 0.32], [0.10, 0.54], [0.02, 0.50], [-0.02, 0.22], [-0.14, 0.06], [-0.14, -0.06]],
  // Madagascar
  [[0.23, 0.32], [0.27, 0.32], [0.26, 0.44], [0.22, 0.44]],
  // Asia + Middle East + India + SE Asia
  [[0.18, -0.66], [0.54, -0.68], [0.84, -0.62], [0.86, -0.38], [0.72, -0.22], [0.64, -0.04], [0.54, 0.06], [0.46, -0.06], [0.40, 0.04], [0.34, -0.10], [0.24, -0.08], [0.18, -0.18], [0.20, -0.42]],
  // Japan Archipelago
  [[0.73, -0.28], [0.80, -0.28], [0.78, -0.14], [0.71, -0.16]],
  // Australia
  [[0.58, 0.30], [0.78, 0.30], [0.82, 0.48], [0.72, 0.58], [0.56, 0.50]],
  // Antarctica Ice Shelf (South Border)
  [[-0.92, 0.80], [0.92, 0.80], [0.92, 0.96], [-0.92, 0.96]]
]);

/** Japan Archipelago (Honshu, Hokkaido, Kyushu, Shikoku) */
const JAPAN_BOUNDED = makeBoundedPolys([
  // Honshu main island
  [[0.18, -0.32], [0.30, -0.26], [0.32, 0.02], [0.22, 0.18], [-0.04, 0.28], [-0.30, 0.36], [-0.52, 0.42], [-0.54, 0.32], [-0.26, 0.20], [-0.06, 0.02], [0.10, -0.18]],
  // Hokkaido
  [[0.22, -0.68], [0.52, -0.64], [0.56, -0.44], [0.34, -0.38], [0.18, -0.46]],
  // Kyushu
  [[-0.72, 0.46], [-0.54, 0.44], [-0.56, 0.72], [-0.74, 0.68]],
  // Shikoku
  [[-0.44, 0.38], [-0.22, 0.36], [-0.24, 0.50], [-0.46, 0.48]]
]);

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

  constructor(mapId: MapId) {
    this.meta = MAP_CATALOG[mapId];
    this.mapHalfSize = this.meta.halfSize;
    this.maxCeiling = this.meta.maxCeiling;

    // Cap grid resolution gracefully on iOS Safari for rock-solid memory & 60 FPS
    const ios = isIOSDevice();
    this.gridSegments =
      mapId === 'canyon'
        ? 84
        : ios
          ? 168
          : mapId === 'world' || mapId === 'europe' || mapId === 'africa'
            ? 232
            : 216;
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
    biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano' | 'desert' | 'savannah' | 'jungle' | 'canyon';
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
      const sd = signedDistanceToPolys(nx, nz, ITALY_BOUNDED);
      if (sd < -0.02) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.02, 0.036);
      let h = (16 + (n1 * 0.5 + 0.5) * 44 + n2 * 18 + n3 * 9) * coastFade - (1 - coastFade) * 24;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'dolomite' | 'snow' | 'volcano' =
        coastFade < 0.52 ? 'coast' : 'plain';

      if (sd > 0) {
        const poMask = Math.exp(-Math.pow((nz + 0.56) / 0.11, 2)) * Math.exp(-Math.pow((nx + 0.14) / 0.30, 2));
        const alpsDist = Math.max(0, (-0.61 - nz) / 0.29);
        let alpsPeak = Math.pow(alpsDist, 1.25) * (540 + sharpRidge * 310 + n2 * 70) * (1 - poMask * 0.7);
        alpsPeak += Math.exp(-Math.pow((nx + 0.48) / 0.085, 2) - Math.pow((nz + 0.78) / 0.075, 2)) * 390;
        const doloFactor = Math.exp(-Math.pow((nx - 0.14) / 0.13, 2) - Math.pow((nz + 0.78) / 0.085, 2));
        alpsPeak += doloFactor * (310 + sharpRidge * 190);

        const apennineCurveX =
          nz < -0.35 ? -0.26 + (nz + 0.46) * 0.92 : nz < 0.25 ? -0.06 + (nz + 0.35) * 0.45 : 0.22 + (nz - 0.25) * 0.34;
        const apennineMask = nz > -0.46 && nz < 0.75 ? Math.exp(-Math.pow((nx - apennineCurveX) / 0.095, 2)) : 0;
        let apennineH = apennineMask * (310 + sharpRidge * 210 + n1 * 60);
        apennineH += Math.exp(-Math.pow((nx - 0.14) / 0.065, 2) - Math.pow((nz - 0.06) / 0.065, 2)) * 240;

        const islandPeaks =
          Math.exp(-Math.pow((nx + 0.47) / 0.10, 2) - Math.pow((nz - 0.23) / 0.15, 2)) * (290 + sharpRidge * 130) +
          Math.exp(-Math.pow((nx + 0.48) / 0.075, 2) - Math.pow((nz + 0.12) / 0.095, 2)) * (320 + sharpRidge * 120);

        const etnaD = Math.hypot(nx - 0.17, nz - 0.82);
        const vesuvD = Math.hypot(nx - 0.13, nz - 0.25);
        const stromD = Math.hypot(nx - 0.155, nz - 0.655);
        let volcanoH = 0;
        if (etnaD < 0.095) {
          const t = 1 - etnaD / 0.095;
          volcanoH = Math.max(volcanoH, t * t * 760 - (etnaD < 0.015 ? 105 : 0));
        }
        if (vesuvD < 0.058) {
          const t = 1 - vesuvD / 0.058;
          volcanoH = Math.max(volcanoH, t * t * 470 - (vesuvD < 0.011 ? 65 : 0));
        }
        if (stromD < 0.025) {
          const t = 1 - stromD / 0.025;
          volcanoH = Math.max(volcanoH, t * t * 260);
        }

        h += (alpsPeak + apennineH + islandPeaks + volcanoH) * coastFade;
        h = THREE.MathUtils.lerp(h, 20 + n3 * 6, poMask * 0.78);

        const lakeGarda = Math.hypot((nx + 0.06) * 2.2, nz + 0.66) < 0.042;
        const lakeComo = Math.hypot((nx + 0.20) * 2.4, nz + 0.70) < 0.032;
        const lakeMaggiore = Math.hypot((nx + 0.29) * 2.3, nz + 0.69) < 0.030;
        const rDist = distToRivers(nx, nz, ITALY_RIVERS);
        if (lakeGarda || lakeComo || lakeMaggiore || (rDist < 0.011 && h < 155)) {
          h = Math.min(h, 4.0);
          biome = 'river';
        } else if (volcanoH > 165) biome = 'volcano';
        else if (h > 500) biome = 'snow';
        else if (doloFactor > 0.35 && h > 260) biome = 'dolomite';
        else if (h > 240) biome = 'mountain';
        else if (h > 82) biome = 'hill';
        else if (sd < 0.022) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'europe') {
      const sd = signedDistanceToPolys(nx, nz, EUROPE_BOUNDED);
      if (sd < -0.018) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.018, 0.034);
      let h = (18 + (n1 * 0.5 + 0.5) * 40 + n2 * 18 + n3 * 9) * coastFade - (1 - coastFade) * 24;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' =
        coastFade < 0.52 ? 'coast' : 'plain';

      if (sd > 0) {
        const alps = Math.exp(-Math.pow((nx - 0.09) / 0.19, 2) - Math.pow((nz - 0.16) / 0.085, 2)) * (660 + sharpRidge * 340);
        const pyrenees = Math.exp(-Math.pow((nx + 0.49) / 0.14, 2) - Math.pow((nz - 0.34) / 0.048, 2)) * (450 + sharpRidge * 195);
        const carpathians = Math.exp(-Math.pow((nx - 0.55) / 0.15, 2) - Math.pow((nz - 0.16) / 0.13, 2)) * (410 + sharpRidge * 170);
        const nordic = Math.exp(-Math.pow((nx - 0.00) / 0.22, 2) - Math.pow((nz + 0.80) / 0.12, 2)) * (460 + sharpRidge * 190);
        const balkans = Math.exp(-Math.pow((nx - 0.48) / 0.12, 2) - Math.pow((nz - 0.46) / 0.16, 2)) * (360 + sharpRidge * 150);
        const olympus = Math.exp(-Math.pow((nx - 0.62) / 0.06, 2) - Math.pow((nz - 0.62) / 0.06, 2)) * 390;
        const apennines = Math.exp(-Math.pow((nx - 0.23) / 0.055, 2) - Math.pow((nz - 0.52) / 0.17, 2)) * (310 + sharpRidge * 125);
        const highlands = Math.exp(-Math.pow((nx + 0.50) / 0.085, 2) - Math.pow((nz + 0.56) / 0.085, 2)) * (290 + sharpRidge * 115);
        const massif = Math.exp(-Math.pow((nx + 0.22) / 0.085, 2) - Math.pow((nz - 0.19) / 0.075, 2)) * (230 + sharpRidge * 75);
        const iberia = Math.exp(-Math.pow((nx + 0.65) / 0.18, 2) - Math.pow((nz - 0.55) / 0.16, 2)) * (145 + n1 * 45);
        const sierraNevada = Math.exp(-Math.pow((nx + 0.62) / 0.07, 2) - Math.pow((nz - 0.72) / 0.05, 2)) * 310;

        h += (alps + pyrenees + carpathians + nordic + balkans + olympus + apennines + highlands + massif + iberia + sierraNevada) * coastFade;

        const rDist = distToRivers(nx, nz, EUROPE_RIVERS);
        if (rDist < 0.010 && h < 175) {
          h = Math.min(h, 4.5);
          biome = 'river';
        } else if (h > 510) biome = 'snow';
        else if (h > 250) biome = 'mountain';
        else if (h > 90 || iberia > 62) biome = 'hill';
        else if (sd < 0.020) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'africa') {
      const sd = signedDistanceToPolys(nx, nz, AFRICA_BOUNDED);
      if (sd < -0.018) return { h: -32, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.018, 0.036);
      let h = (24 + (n1 * 0.5 + 0.5) * 46 + n2 * 22 + n3 * 10) * coastFade - (1 - coastFade) * 24;
      let biome: 'sea' | 'river' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'desert' | 'savannah' | 'jungle' = 'desert';

      if (sd > 0) {
        // Atlas Mountains (NW), Ethiopian Highlands (E), Mt. Kilimanjaro (E Rift), Drakensberg & Table Mt (S)
        const atlas = Math.exp(-Math.pow((nx + 0.44) / 0.18, 2) - Math.pow((nz + 0.66) / 0.08, 2)) * (440 + sharpRidge * 210);
        const ethiopia = Math.exp(-Math.pow((nx - 0.48) / 0.14, 2) - Math.pow((nz + 0.18) / 0.14, 2)) * (520 + sharpRidge * 220);
        const kiliD = Math.hypot(nx - 0.41, nz - 0.125);
        const kili = kiliD < 0.10 ? Math.pow(1 - kiliD / 0.10, 1.8) * 1020 : 0;
        const draken = Math.exp(-Math.pow((nx - 0.20) / 0.12, 2) - Math.pow((nz - 0.66) / 0.14, 2)) * (380 + sharpRidge * 160);
        const madag = Math.exp(-Math.pow((nx - 0.64) / 0.08, 2) - Math.pow((nz - 0.48) / 0.15, 2)) * (320 + sharpRidge * 120);

        h += (atlas + ethiopia + kili + draken + madag) * coastFade;

        const lakeVic = Math.hypot(nx - 0.31, nz - 0.05) < 0.052;
        const rDist = distToRivers(nx, nz, AFRICA_RIVERS);
        if (lakeVic || (rDist < 0.012 && h < 190)) {
          h = Math.min(h, 5.0);
          biome = 'river';
        } else if (rDist < 0.042 && nz < -0.15) {
          biome = 'plain'; // Fertile lush green Nile River Valley cutting through the Sahara!
        } else if (h > 700) {
          biome = 'snow'; // Snow-capped Mount Kilimanjaro crown!
        } else if (h > 310) {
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
      const sd = signedDistanceToPolys(nx, nz, WORLD_BOUNDED);
      if (sd < -0.015) return { h: -36, biome: 'sea' };

      const coastFade = THREE.MathUtils.smoothstep(sd, -0.015, 0.028);
      let h = (20 + (n1 * 0.5 + 0.5) * 44 + n2 * 18 + n3 * 9) * coastFade - (1 - coastFade) * 26;
      let biome: 'sea' | 'coast' | 'plain' | 'hill' | 'mountain' | 'snow' | 'desert' | 'savannah' | 'jungle' = 'plain';

      if (sd > 0) {
        // Global Mountain Chains: Himalayas/Everest, Rockies, Andes, Alps, Kilimanjaro!
        const everest = Math.exp(-Math.pow((nx - 0.45) / 0.12, 2) - Math.pow((nz + 0.15) / 0.075, 2)) * (850 + sharpRidge * 480);
        const rockies = Math.exp(-Math.pow((nx + 0.72) / 0.08, 2) - Math.pow((nz + 0.34) / 0.24, 2)) * (540 + sharpRidge * 240);
        const andes = Math.exp(-Math.pow((nx + 0.54) / 0.045, 2) - Math.pow((nz - 0.42) / 0.28, 2)) * (620 + sharpRidge * 260);
        const alps = Math.exp(-Math.pow((nx - 0.04) / 0.07, 2) - Math.pow((nz + 0.32) / 0.045, 2)) * (520 + sharpRidge * 220);
        const kili = Math.exp(-Math.pow((nx - 0.14) / 0.045, 2) - Math.pow((nz - 0.14) / 0.045, 2)) * 560;

        h += (everest + rockies + andes + alps + kili) * coastFade;

        if (nz > 0.78 || nz < -0.62 || h > 540) biome = 'snow'; // Antarctica, Greenland, Arctic & Everest/Alps snow!
        else if (h > 250) biome = 'mountain';
        else if ((nx > -0.14 && nx < 0.34 && nz > -0.18 && nz < 0.02) || (nx > 0.56 && nx < 0.76 && nz > 0.32 && nz < 0.52)) biome = 'desert'; // Sahara, Arabia & Australian Outback
        else if ((nx > -0.52 && nx < -0.28 && nz > 0.12 && nz < 0.38) || (nx > -0.02 && nx < 0.16 && nz > 0.02 && nz < 0.18)) biome = 'jungle'; // Amazon & Congo
        else if (nx > -0.02 && nx < 0.24 && nz > 0.14 && nz < 0.52) biome = 'savannah';
        else if (sd < 0.015) biome = 'coast';
        else biome = 'plain';
      }
      return { h, biome };
    }

    if (id === 'japan_pacific') {
      const sd = signedDistanceToPolys(nx, nz, JAPAN_BOUNDED);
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

    if (id === 'arctic_fjords') {
      // Deep glacial fjord water channels carved through towering snowy cliff peninsulas
      const fjordMain = Math.abs(nx - Math.sin(nz * 2.8) * 0.24);
      const fjordBranch = Math.abs(nz - Math.cos(nx * 2.4) * 0.26);
      const waterCut = Math.min(
        THREE.MathUtils.smoothstep(fjordMain, 0.08, 0.24),
        THREE.MathUtils.smoothstep(fjordBranch, 0.09, 0.26)
      );
      const edgeMask = 1.0 - THREE.MathUtils.smoothstep(Math.max(Math.abs(nx), Math.abs(nz)), 0.72, 0.94);
      let h = (260 + sharpRidge * 380 + n1 * 120 + n2 * 60) * waterCut * edgeMask - (1 - waterCut * edgeMask) * 28;
      // Floating glacial icebergs in the fjord waters
      const iceberg = Math.sin(x * 0.0028) * Math.cos(z * 0.0026);
      if (h < 0 && iceberg > 0.86) h = 28 + (iceberg - 0.86) * 240;

      const biome = h <= 0 ? 'sea' : h > 160 ? 'snow' : h > 55 ? 'mountain' : 'snow';
      return { h, biome };
    }

    // Crimson Canyon Archipelago (expanded 5.4 x 5.4 km)
    const canyonCenter = Math.sin(z * 0.0015) * 510 + Math.cos(z * 0.00075) * 210;
    const distFromCanyon = Math.abs(x - canyonCenter);
    const crossCenter = Math.cos(x * 0.0014) * 390;
    const distFromCross = Math.abs(z - crossCenter);
    const corridorFactor = Math.min(
      THREE.MathUtils.smoothstep(distFromCanyon, 165, 540),
      THREE.MathUtils.smoothstep(distFromCross, 195, 570)
    );
    const cRidge = 1.0 - Math.abs(Math.sin(x * 0.0016 - z * 0.0013));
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
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.r) {
        const t = 1 - d / s.r;
        height += t * t * s.h;
      }
    }
    const edgeDist = Math.max(Math.abs(x), Math.abs(z));
    const islandMask = 1.0 - THREE.MathUtils.smoothstep(edgeDist, 1920, 2610);
    height = height * islandMask - (1.0 - islandMask) * 28;
    if (distFromCanyon < 165) height = Math.min(height, -6);

    return { h: height, biome: 'canyon' };
  }

  private createTerrainDetailTexture(): THREE.CanvasTexture {
    const size = 512;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d')!;
    ctx.fillStyle = '#e8e8e8';
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 180; i++) {
      const x = (i * 73) % size;
      const y = (i * 137) % size;
      const w = 18 + (i % 5) * 14;
      const h = 16 + ((i * 3) % 5) * 12;
      const shade = 212 + ((i * 29) % 34);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, w, h);
    }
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
    const tiles = Math.round(Math.max(24, this.mapHalfSize / 150));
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
    const geom = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xebe2d0 });
    const inst = new THREE.InstancedMesh(geom, mat, total);
    const dummy = new THREE.Object3D();
    const tint = new THREE.Color();

    let cursor = 0;
    for (const city of cities) {
      for (let i = 0; i < city.count; i++) {
        const angle = (i / city.count) * Math.PI * 2 + i * 0.47;
        const dist = 48 + ((i * 67) % city.spread);
        const bx = city.x + Math.cos(angle) * dist;
        const bz = city.z + Math.sin(angle) * dist;
        const groundY = this.getTerrainHeight(bx, bz);
        if (groundY < 3) {
          dummy.scale.set(0, 0, 0);
        } else {
          const isTower = i < 6;
          const w = (isTower ? 26 : 18) + (i % 4) * 6;
          const h = (isTower ? 44 : 16) + (i % 5) * 8;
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
    if (this.meta.id === 'arctic_fjords') return;
    const ios = isIOSDevice();
    const count = ios ? 650 : 1200;
    const coneGeom = new THREE.ConeGeometry(14, 46, 5);
    coneGeom.translate(0, 23, 0);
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

  private buildVolcanoDetails(): void {
    const vents =
      this.meta.id === 'italy'
        ? [
            { x: 0.17 * this.mapHalfSize,  z: 0.82 * this.mapHalfSize,  r: 85 },
            { x: 0.13 * this.mapHalfSize,  z: 0.25 * this.mapHalfSize,  r: 55 },
            { x: 0.155 * this.mapHalfSize, z: 0.655 * this.mapHalfSize, r: 28 }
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
    const specs = [
      { x:   25, z: -360, yaw:  0.15, span: 135, height: 155, thick: 28 },
      { x: -245, z:  690, yaw: -0.45, span: 145, height: 170, thick: 30 },
      { x:  395, z:  165, yaw:  1.25, span: 125, height: 145, thick: 26 }
    ];

    const archMat = new THREE.MeshLambertMaterial({ color: 0x9c553b, flatShading: true });
    for (const spec of specs) {
      const baseY = Math.max(-5, this.getTerrainHeight(spec.x, spec.z) - 10);
      const archGroup = new THREE.Group();
      archGroup.position.set(spec.x, baseY, spec.z);
      archGroup.rotation.y = spec.yaw;

      const torusGeom = new THREE.TorusGeometry(spec.span, spec.thick, 7, 14, Math.PI);
      torusGeom.scale(1.0, spec.height / spec.span, 1.15);
      archGroup.add(new THREE.Mesh(torusGeom, archMat));

      const pillarGeom = new THREE.CylinderGeometry(spec.thick * 0.95, spec.thick * 1.45, 70, 7);
      const lp = new THREE.Mesh(pillarGeom, archMat);
      lp.position.set(-spec.span, -30, 0);
      const rp = new THREE.Mesh(pillarGeom, archMat);
      rp.position.set(spec.span, -30, 0);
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
    const skyGeom = new THREE.SphereGeometry(38000, 24, 16);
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

    const count = isIOSDevice() ? 70 : 120;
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

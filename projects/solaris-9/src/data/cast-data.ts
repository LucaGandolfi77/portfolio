export type CharacterId = 'bramble-7' | 'pip' | 'sentinel-0' | 'aether-manta' | 'seed-core';

export interface LocalizedText {
  en: string;
  it: string;
}

export interface CalloutPin {
  id: string;
  partName: string; // matches mesh/group name in Blender/Three.js rig
  localPos: [number, number, number];
  explodeVec: [number, number, number];
  label: LocalizedText;
}

export interface CharacterSpec {
  id: CharacterId;
  name: LocalizedText;
  role: LocalizedText;
  bio: LocalizedText;
  polyCount: string;
  rigJoints: number;
  shaderNotes: LocalizedText;
  accentColor: string;
  callouts: CalloutPin[];
}

export const CAST_CHARACTERS: CharacterSpec[] = [
  {
    id: 'bramble-7',
    name: { en: 'Bramble-7', it: 'Bramble-7' },
    role: { en: 'Botanical Rover · Unit 07', it: 'Rover Botanico · Unità 07' },
    bio: {
      en: 'A 300-year-old brass-and-porcelain greenhouse custodian powered by a cracked solar leaf. Communicates via aperture clicks and warm chimes.',
      it: 'Un custode di serra in ottone e porcellana vecchio di 300 anni, alimentato da una foglia solare incrinata. Comunica con scatti d’otturatore e rintocchi.',
    },
    polyCount: '42,800 tris',
    rigJoints: 64,
    shaderNotes: {
      en: 'Anisotropic brushed brass + subsurface porcelain shell + glass terrarium refraction',
      it: 'Ottone spazzolato anisotropo + porcellana subsurface + rifrazione terrario in vetro',
    },
    accentColor: '#e5a94c',
    callouts: [
      {
        id: 'solar-leaf',
        partName: 'SolarLeaf',
        localPos: [0, 1.48, -0.18],
        explodeVec: [0, 0.75, -0.45],
        label: { en: 'Cracked Solar Leaf', it: 'Foglia Solare Incrinata' },
      },
      {
        id: 'memory-cyl',
        partName: 'MemoryCylinder',
        localPos: [-0.28, 0.92, -0.25],
        explodeVec: [-0.65, 0.2, -0.4],
        label: { en: 'Memory Cylinder 2184', it: 'Cilindro Memoria 2184' },
      },
      {
        id: 'watering-gimbal',
        partName: 'WateringArm',
        localPos: [0.58, 0.85, 0.2],
        explodeVec: [0.85, 0.1, 0.25],
        label: { en: 'Brass Watering Gimbal', it: 'Ugello Irrigazione Ottone' },
      },
      {
        id: 'terrarium-core',
        partName: 'TerrariumCore',
        localPos: [0, 0.95, 0.05],
        explodeVec: [0, 0.35, 0.6],
        label: { en: 'Terrarium Core', it: 'Nucleo Terrario' },
      },
      {
        id: 'shutter-eyes',
        partName: 'HeadUnit',
        localPos: [0, 1.32, 0.22],
        explodeVec: [0, 0.6, 0.45],
        label: { en: 'Dual Shutter Optics', it: 'Ottiche a Doppio Otturatore' },
      },
      {
        id: 'pruning-claw',
        partName: 'PruningArm',
        localPos: [-0.58, 0.85, 0.2],
        explodeVec: [-0.85, 0.1, 0.25],
        label: { en: 'Precision Pruning Claw', it: 'Pinza Potatura di Precisione' },
      },
      {
        id: 'porcelain-hull',
        partName: 'ChassisHull',
        localPos: [0, 0.68, 0],
        explodeVec: [0, -0.15, 0],
        label: { en: 'Porcelain Thermal Hull', it: 'Scafo Termico in Porcellana' },
      },
      {
        id: 'tread-base',
        partName: 'TreadBase',
        localPos: [0, 0.22, 0],
        explodeVec: [0, -0.55, 0],
        label: { en: 'All-Terrain Basalt Treads', it: 'Cingoli da Basalto' },
      },
    ],
  },
  {
    id: 'pip',
    name: { en: 'Pip', it: 'Pip' },
    role: { en: 'Bioluminescent Sporeling', it: 'Germoglio Bioluminescente' },
    bio: {
      en: 'A translucent glass-flora sprout discovered beneath Crater 04. Hums in Lydian harmonics that awaken dormant seeds.',
      it: 'Un germoglio di flora vitrea traslucida scoperto sotto il Cratere 04. Canta in armoniche lidie che risvegliano i semi dormienti.',
    },
    polyCount: '18,400 tris',
    rigJoints: 28,
    shaderNotes: {
      en: 'Thin-walled glass transmission + internal bioluminescent pulse ramp',
      it: 'Trasmissione vetro sottile + rampa impulso bioluminescente interno',
    },
    accentColor: '#14e8b4',
    callouts: [
      {
        id: 'glass-bulb',
        partName: 'GlassBulb',
        localPos: [0, 0.95, 0],
        explodeVec: [0, 0.45, 0],
        label: { en: 'Resonant Glass Bulb', it: 'Bulbo Vitreo Risonante' },
      },
      {
        id: 'petal-fins',
        partName: 'PetalFins',
        localPos: [0.35, 0.85, 0],
        explodeVec: [0.65, 0.25, 0.2],
        label: { en: '4 Floating Petal Fins', it: '4 Pinne Petalo Fluttuanti' },
      },
      {
        id: 'spore-heart',
        partName: 'SporeHeart',
        localPos: [0, 0.65, 0],
        explodeVec: [0, -0.25, 0.4],
        label: { en: 'Lydian Lumina Heart', it: 'Cuore Lumina Lidio' },
      },
    ],
  },
  {
    id: 'sentinel-0',
    name: { en: 'Sentinel-0', it: 'Sentinella-0' },
    role: { en: 'Orbital Quarantine Custodian', it: 'Custode Orbitale di Quarantena' },
    bio: {
      en: 'An ancient concentric gyroscope AI tasked with keeping Solaris-9 sterile until humanity returns—viewing Pip as an unauthorized anomaly.',
      it: 'Un’antica IA giroscopica incaricata di mantenere sterile Solaris-9 fino al ritorno umano: vede Pip come un’anomalia.',
    },
    polyCount: '31,200 tris',
    rigJoints: 36,
    shaderNotes: {
      en: 'Obsidian carbon ceramic + brushed gold trim + volumetric crimson iris',
      it: 'Ceramica ossidiana + finiture oro spazzolato + iride cremisi volumetrica',
    },
    accentColor: '#ff4769',
    callouts: [
      {
        id: 'outer-gyro',
        partName: 'OuterGyro',
        localPos: [0.75, 1.0, 0],
        explodeVec: [0.75, 0.35, 0],
        label: { en: 'Outer Gimbal Ring', it: 'Anello Cardanico Esterno' },
      },
      {
        id: 'inner-gyro',
        partName: 'InnerGyro',
        localPos: [-0.45, 1.0, 0.25],
        explodeVec: [-0.6, 0.2, 0.35],
        label: { en: 'Telemetry Ring', it: 'Anello Telemetrico' },
      },
      {
        id: 'crimson-core',
        partName: 'CrimsonCore',
        localPos: [0, 1.0, 0],
        explodeVec: [0, 0, 0.65],
        label: { en: 'Sterilization Optical Core', it: 'Nucleo Ottico di Sterilizzazione' },
      },
    ],
  },
  {
    id: 'aether-manta',
    name: { en: 'Aether-Manta', it: 'Manta dell’Etere' },
    role: { en: 'Twilight Belt Sky-Ray', it: 'Razza Celeste del Crepuscolo' },
    bio: {
      en: 'Translucent atmospheric drifters that ride thermal updrafts along the Terminator, grazing on luminous spores.',
      it: 'Creature atmosferiche traslucide che cavalcano le correnti termiche lungo il Terminatore, nutrendosi di spore luminose.',
    },
    polyCount: '14,600 tris',
    rigJoints: 22,
    shaderNotes: {
      en: 'Vertex-wave wing undulation + iridescent Fresnel rim',
      it: 'Ondulazione alare via vertex shader + bordo Fresnel iridescente',
    },
    accentColor: '#8b6cff',
    callouts: [
      {
        id: 'wing-membrane',
        partName: 'WingMembrane',
        localPos: [0.7, 0.95, 0],
        explodeVec: [0.75, 0.25, 0],
        label: { en: 'Iridescent Wing Membrane', it: 'Membrana Alare Iridescente' },
      },
      {
        id: 'filament-tail',
        partName: 'FilamentTail',
        localPos: [0, 0.85, -0.85],
        explodeVec: [0, -0.2, -0.75],
        label: { en: 'Bioluminescent Tail', it: 'Coda Bioluminescente' },
      },
    ],
  },
  {
    id: 'seed-core',
    name: { en: 'Genesis Seed Core', it: 'Nucleo Seme Genesi' },
    role: { en: 'Planetary Flora Relic', it: 'Reliquia Botanica Planetaria' },
    bio: {
      en: 'Nested crystalline icosahedrons holding the primordial genetic symphony of Solaris-9’s Night-Sea biome.',
      it: 'Icosaedri cristallini concentrici che custodiscono la sinfonia genetica primordiale del Mare Notturno di Solaris-9.',
    },
    polyCount: '9,800 tris',
    rigJoints: 12,
    shaderNotes: {
      en: 'Chromatic crystal dispersion + counter-rotating brass containment rings',
      it: 'Dispersione cristallina cromatica + anelli di contenimento controrotanti',
    },
    accentColor: '#38bdf8',
    callouts: [
      {
        id: 'crystal-heart',
        partName: 'CrystalHeart',
        localPos: [0, 1.0, 0],
        explodeVec: [0, 0.55, 0],
        label: { en: 'Refractive Crystal Heart', it: 'Cuore Cristallino Rifrattivo' },
      },
      {
        id: 'containment-ring',
        partName: 'ContainmentRing',
        localPos: [0.55, 1.0, 0],
        explodeVec: [0.65, -0.2, 0.3],
        label: { en: 'Harmonic Containment Ring', it: 'Anello di Contenimento Armonico' },
      },
    ],
  },
];

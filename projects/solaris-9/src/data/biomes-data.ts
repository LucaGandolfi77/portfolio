import type { LocalizedText } from './cast-data';

export type BiomeId =
  | 'greenhouse-04'
  | 'meteor-fissure'
  | 'basalt-organ'
  | 'twilight-canopy'
  | 'orbital-ruin'
  | 'night-sea-bloom';

export interface BotanicalScanSpot {
  id: string;
  name: LocalizedText;
  speciesCode: string;
  frequencyHz: number;
  unlocksCardId: string;
  localPos: [number, number, number];
  color: string;
}

export interface BiomeChapter {
  id: BiomeId;
  act: string;
  title: LocalizedText;
  subtitle: LocalizedText;
  storyBeat: LocalizedText;
  lat: number; // -90..90 on tidally-locked globe
  lon: number; // -180..180 (0 = sub-solar day, +-90 = twilight terminator, 180 = midnight)
  skyTop: string;
  skyBottom: string;
  accentColor: string;
  scanSpots: BotanicalScanSpot[];
}

export const SOLARIS_BIOMES: BiomeChapter[] = [
  {
    id: 'greenhouse-04',
    act: 'ACT I',
    title: { en: 'Greenhouse Crater 04', it: 'Cratere Serra 04' },
    subtitle: { en: 'Sub-Solar Day Fringe · +42°C', it: 'Margine Giorno Sub-Solare · +42°C' },
    storyBeat: {
      en: 'Bramble-7’s brass dome shelters 312 terracotta pots beneath fractured amber glass, watered on a 10,000-day clock.',
      it: 'La cupola in ottone di Bramble-7 protegge 312 vasi in terracotta sotto vetro ambrato, irrigati da diecimila giorni.',
    },
    lat: 14,
    lon: -28,
    skyTop: '#241409',
    skyBottom: '#6a3814',
    accentColor: '#e5a94c',
    scanSpots: [
      {
        id: 'scan-terracotta-fern',
        name: { en: 'Clockwork Terracotta Fern', it: 'Felce Meccanica in Terracotta' },
        speciesCode: 'SOL-014',
        frequencyHz: 523.25, // C5
        unlocksCardId: 'card-05',
        localPos: [-1.1, 0.55, 0.7],
        color: '#14e8b4',
      },
      {
        id: 'scan-solar-condenser',
        name: { en: 'Dew Condenser Bell', it: 'Campana Condensatore Rugiada' },
        speciesCode: 'SOL-019',
        frequencyHz: 659.25, // E5
        unlocksCardId: 'card-06',
        localPos: [1.0, 0.7, -0.5],
        color: '#f7d788',
      },
    ],
  },
  {
    id: 'meteor-fissure',
    act: 'ACT I',
    title: { en: 'The Meteor Fissure', it: 'La Fenditura del Meteoro' },
    subtitle: { en: 'Subterranean Glass Vein · +18°C', it: 'Vena Vitrea Sotterranea · +18°C' },
    storyBeat: {
      en: 'A micrometeorite cracks the basalt floor, revealing Pip—a living glass-flora sprout pulsing in turquoise harmony.',
      it: 'Un micrometeorite spacca il basalto rivelando Pip: un germoglio di flora vitrea che pulsa in armonia turchese.',
    },
    lat: -18,
    lon: -52,
    skyTop: '#0b1426',
    skyBottom: '#1c3a47',
    accentColor: '#14e8b4',
    scanSpots: [
      {
        id: 'scan-pip-cradle',
        name: { en: 'Pip’s Silica Cradle', it: 'Culla Silicea di Pip' },
        speciesCode: 'SOL-001',
        frequencyHz: 587.33, // D5
        unlocksCardId: 'card-07',
        localPos: [0, 0.65, 0],
        color: '#14e8b4',
      },
      {
        id: 'scan-quartz-moss',
        name: { en: 'Phosphor Quartz Moss', it: 'Muschio Quarzo Fosforescente' },
        speciesCode: 'SOL-027',
        frequencyHz: 783.99, // G5
        unlocksCardId: 'card-08',
        localPos: [-1.2, 0.4, -0.6],
        color: '#38bdf8',
      },
    ],
  },
  {
    id: 'basalt-organ',
    act: 'ACT II',
    title: { en: 'Singing Basalt Organ', it: 'Organo di Basalto Cantante' },
    subtitle: { en: 'Twilight Terminator · +6°C', it: 'Terminatore Crepuscolare · +6°C' },
    storyBeat: {
      en: 'Hexagonal volcanic columns hollow-carved by eternal terminator winds. Tap each pillar to sound its resonant chord!',
      it: 'Colonne vulcaniche esagonali scavate dai venti eterni del terminatore. Tocca ogni pilastro per suonarne l’accordo!',
    },
    lat: 26,
    lon: 88,
    skyTop: '#160d2e',
    skyBottom: '#432158',
    accentColor: '#a78bfa',
    scanSpots: [
      {
        id: 'scan-organ-alto',
        name: { en: 'Alto Resonance Pillar', it: 'Pilastro di Risonanza Alto' },
        speciesCode: 'SOL-041',
        frequencyHz: 440.0, // A4
        unlocksCardId: 'card-09',
        localPos: [-0.9, 1.35, 0.3],
        color: '#a78bfa',
      },
      {
        id: 'scan-organ-soprano',
        name: { en: 'Soprano Wind Flute', it: 'Flauto del Vento Soprano' },
        speciesCode: 'SOL-042',
        frequencyHz: 880.0, // A5
        unlocksCardId: 'card-10',
        localPos: [0.85, 1.65, -0.25],
        color: '#14e8b4',
      },
    ],
  },
  {
    id: 'twilight-canopy',
    act: 'ACT II',
    title: { en: 'Twilight Glass Canopy', it: 'Volta Vitrea del Crepuscolo' },
    subtitle: { en: 'Terminator Mist Forest · +2°C', it: 'Foresta Nebbiosa · +2°C' },
    storyBeat: {
      en: 'Towering translucent crystal mushrooms filter eternal sunset rays while Aether-Mantas glide between spore lanterns.',
      it: 'Enormi funghi di cristallo traslucidi filtrano i raggi del tramonto eterno mentre le Mante planano tra le lanterne.',
    },
    lat: -12,
    lon: 95,
    skyTop: '#0d1833',
    skyBottom: '#164e63',
    accentColor: '#2dd4bf',
    scanSpots: [
      {
        id: 'scan-crystal-cap',
        name: { en: 'Prism Canopy Cap', it: 'Cappello Prisma della Volta' },
        speciesCode: 'SOL-063',
        frequencyHz: 698.46, // F5
        unlocksCardId: 'card-11',
        localPos: [-0.7, 1.4, 0.5],
        color: '#2dd4bf',
      },
      {
        id: 'scan-manta-spore',
        name: { en: 'Aether-Manta Spore Sac', it: 'Sacca Spora di Manta' },
        speciesCode: 'SOL-068',
        frequencyHz: 987.77, // B5
        unlocksCardId: 'card-12',
        localPos: [1.1, 1.2, -0.4],
        color: '#8b6cff',
      },
    ],
  },
  {
    id: 'orbital-ruin',
    act: 'ACT III',
    title: { en: 'Orbital Elevator Ruin', it: 'Rovine dell’Ascensore Orbitale' },
    subtitle: { en: 'Night-Side Rim · -38°C', it: 'Margine Notturno · -38°C' },
    storyBeat: {
      en: 'Sentinel-0 descends through fractured carbon-tether rings, initiating sterilization protocol as Bramble-7 shields Pip.',
      it: 'Sentinella-0 scende tra gli anelli spezzati del cavo orbitale, avviando la sterilizzazione mentre Bramble-7 protegge Pip.',
    },
    lat: 34,
    lon: 138,
    skyTop: '#16060d',
    skyBottom: '#3b0c1e',
    accentColor: '#ff4769',
    scanSpots: [
      {
        id: 'scan-tether-beacon',
        name: { en: 'Severed Tether Beacon', it: 'Faro del Cavo Spezzato' },
        speciesCode: 'SOL-084',
        frequencyHz: 329.63, // E4
        unlocksCardId: 'card-13',
        localPos: [0.0, 1.45, 0.0],
        color: '#ff4769',
      },
      {
        id: 'scan-frost-lichen',
        name: { en: 'Cryo-Brass Lichen', it: 'Lichene Crio-Ottone' },
        speciesCode: 'SOL-089',
        frequencyHz: 493.88, // B4
        unlocksCardId: 'card-14',
        localPos: [-1.1, 0.45, 0.6],
        color: '#38bdf8',
      },
    ],
  },
  {
    id: 'night-sea-bloom',
    act: 'FINALE',
    title: { en: 'Night-Sea Bloom', it: 'Fioritura del Mare Notturno' },
    subtitle: { en: 'Anti-Solar Ocean · -4°C Geothermal', it: 'Oceano Anti-Solare · -4°C Geotermico' },
    storyBeat: {
      en: 'Pip sings to the Genesis Seed Core, igniting a planetary bioluminescent tide across the dark hemisphere of Solaris-9.',
      it: 'Pip canta al Nucleo Seme Genesi, accendendo una marea bioluminescente planetaria sull’emisfero oscuro di Solaris-9.',
    },
    lat: -8,
    lon: 175,
    skyTop: '#030817',
    skyBottom: '#083344',
    accentColor: '#38bdf8',
    scanSpots: [
      {
        id: 'scan-genesis-bloom',
        name: { en: 'Genesis Tidal Lotus', it: 'Loto Mareale Genesi' },
        speciesCode: 'SOL-099',
        frequencyHz: 1046.5, // C6
        unlocksCardId: 'card-15',
        localPos: [0.0, 0.85, 0.0],
        color: '#14e8b4',
      },
      {
        id: 'scan-abyssal-kelp',
        name: { en: 'Lumina Glass Kelp', it: 'Alga Vitrea Lumina' },
        speciesCode: 'SOL-100',
        frequencyHz: 783.99, // G5
        unlocksCardId: 'card-16',
        localPos: [1.05, 0.55, 0.65],
        color: '#38bdf8',
      },
    ],
  },
];

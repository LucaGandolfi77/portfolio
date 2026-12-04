import type { LocalizedText } from './cast-data';

export interface LoreCard {
  id: string;
  number: string;
  title: LocalizedText;
  category: LocalizedText;
  caption: LocalizedText;
  unlockedByDefault: boolean;
  palette: [string, string, string]; // primary, secondary, glow
  motif: 'bramble' | 'pip' | 'sentinel' | 'manta' | 'seed' | 'biome';
}

export const LENTICULAR_CARDS: LoreCard[] = [
  {
    id: 'card-01',
    number: '01/16',
    title: { en: 'Bramble-7 Chassis Study', it: 'Studio Scafo Bramble-7' },
    category: { en: 'Character Concept', it: 'Concept Personaggio' },
    caption: {
      en: 'Early brass-kettle proportions evolved into the articulated porcelain dome & dual shutter eyes.',
      it: 'Le prime proporzioni a bollitore in ottone evolsero nella cupola in porcellana con otturatori.',
    },
    unlockedByDefault: true,
    palette: ['#c98a3b', '#f7d788', '#14e8b4'],
    motif: 'bramble',
  },
  {
    id: 'card-02',
    number: '02/16',
    title: { en: 'Pip: Glass-Flora Anatomy', it: 'Pip: Anatomia Flora Vitrea' },
    category: { en: 'Character Concept', it: 'Concept Personaggio' },
    caption: {
      en: 'Four buoyant petal fins balance Pip’s silica bulb as it resonates at 587 Hz.',
      it: 'Quattro pinne petalo bilanciano il bulbo siliceo di Pip mentre risuona a 587 Hz.',
    },
    unlockedByDefault: true,
    palette: ['#14e8b4', '#38bdf8', '#9fffe5'],
    motif: 'pip',
  },
  {
    id: 'card-03',
    number: '03/16',
    title: { en: 'Sentinel-0 Gyro Protocol', it: 'Protocollo Giro Sentinella-0' },
    category: { en: 'Antagonist Rig', it: 'Rig Antagonista' },
    caption: {
      en: 'Three nested obsidian rings unfold into a triangulation array during quarantine sweeps.',
      it: 'Tre anelli d’ossidiana concentrici si dispiegano in matrice di triangolazione durante le scansioni.',
    },
    unlockedByDefault: true,
    palette: ['#ff4769', '#8b1d3b', '#fbbf24'],
    motif: 'sentinel',
  },
  {
    id: 'card-04',
    number: '04/16',
    title: { en: 'Tidally-Locked Hemisphere', it: 'Emisfero in Rotazione Sincrona' },
    category: { en: 'Worldbuilding', it: 'Costruzione Mondo' },
    caption: {
      en: 'Scorched amber day-side, emerald twilight belt, and eternal bioluminescent night ocean.',
      it: 'Lato diurno ambrato, fascia crepuscolare smeraldo e oceano notturno bioluminescente.',
    },
    unlockedByDefault: true,
    palette: ['#e5a94c', '#14e8b4', '#8b6cff'],
    motif: 'biome',
  },
  {
    id: 'card-05',
    number: '05/16',
    title: { en: 'Clockwork Terracotta Fern', it: 'Felce Meccanica Terracotta' },
    category: { en: 'Crater 04 Flora', it: 'Flora Cratere 04' },
    caption: {
      en: 'The last surviving potted fern tended by Bramble-7 for three centuries.',
      it: 'L’ultima felce in vaso curata da Bramble-7 per tre secoli.',
    },
    unlockedByDefault: false,
    palette: ['#14e8b4', '#c98a3b', '#9fffe5'],
    motif: 'biome',
  },
  {
    id: 'card-06',
    number: '06/16',
    title: { en: 'Dew Condenser Bell', it: 'Campana Condensatore' },
    category: { en: 'Crater 04 Prop', it: 'Oggetto Cratere 04' },
    caption: {
      en: 'Hammered copper bells harvest trace atmospheric vapor at dawn.',
      it: 'Campane in rame battuto raccolgono il vapore atmosferico all’alba.',
    },
    unlockedByDefault: false,
    palette: ['#f7d788', '#7c4b18', '#38bdf8'],
    motif: 'bramble',
  },
  {
    id: 'card-07',
    number: '07/16',
    title: { en: 'The Silica Cradle', it: 'La Culla Silicea' },
    category: { en: 'Act I Keyframe', it: 'Keyframe Atto I' },
    caption: {
      en: 'First contact: Bramble-7’s watering nozzle pauses inches above Pip’s glowing sprout.',
      it: 'Primo contatto: l’ugello di Bramble-7 si ferma a pochi centimetri dal germoglio di Pip.',
    },
    unlockedByDefault: false,
    palette: ['#14e8b4', '#0ea5e9', '#fef08a'],
    motif: 'pip',
  },
  {
    id: 'card-08',
    number: '08/16',
    title: { en: 'Phosphor Quartz Moss', it: 'Muschio Quarzo Fosforescente' },
    category: { en: 'Botanical Scan', it: 'Scansione Botanica' },
    caption: {
      en: 'Crystalline moss colonies store solar photons for up to forty years.',
      it: 'Colonie di muschio cristallino immagazzinano fotoni solari fino a quarant’anni.',
    },
    unlockedByDefault: false,
    palette: ['#38bdf8', '#14e8b4', '#a78bfa'],
    motif: 'seed',
  },
  {
    id: 'card-09',
    number: '09/16',
    title: { en: 'Basalt Organ Acoustics', it: 'Acustica Organo di Basalto' },
    category: { en: 'Act II Environment', it: 'Ambiente Atto II' },
    caption: {
      en: 'Natural hexagonal columns tuned by terminator winds into a giant stone pipe organ.',
      it: 'Colonne esagonali naturali accordate dai venti del terminatore come un organo gigante.',
    },
    unlockedByDefault: false,
    palette: ['#8b6cff', '#4c1d95', '#14e8b4'],
    motif: 'biome',
  },
  {
    id: 'card-10',
    number: '10/16',
    title: { en: 'Wind Flute Resonance', it: 'Risonanza Flauto del Vento' },
    category: { en: 'Sound Design', it: 'Sound Design' },
    caption: {
      en: 'Pip’s soprano overtones unlock hidden stone harmonics across the canyon.',
      it: 'Gli armonici soprani di Pip sbloccano risonanze nascoste lungo il canyon.',
    },
    unlockedByDefault: false,
    palette: ['#a78bfa', '#14e8b4', '#f472b6'],
    motif: 'pip',
  },
  {
    id: 'card-11',
    number: '11/16',
    title: { en: 'Prism Canopy Fungi', it: 'Funghi Prisma della Volta' },
    category: { en: 'Twilight Flora', it: 'Flora Crepuscolare' },
    caption: {
      en: 'Refractive crystal caps split eternal twilight into emerald and indigo caustics.',
      it: 'Cappelli cristallini rifrattivi scompongono il crepuscolo in caustiche smeraldo e indaco.',
    },
    unlockedByDefault: false,
    palette: ['#2dd4bf', '#0f766e', '#8b6cff'],
    motif: 'biome',
  },
  {
    id: 'card-12',
    number: '12/16',
    title: { en: 'Aether-Manta Migration', it: 'Migrazione Mante dell’Etere' },
    category: { en: 'Creature Rig', it: 'Rig Creatura' },
    caption: {
      en: 'Vertex-wave wing shaders simulate weightless atmospheric swimming.',
      it: 'Shader ad onda sui vertici simulano un nuoto atmosferico senza peso.',
    },
    unlockedByDefault: false,
    palette: ['#8b6cff', '#38bdf8', '#e879f9'],
    motif: 'manta',
  },
  {
    id: 'card-13',
    number: '13/16',
    title: { en: 'Severed Tether Ring', it: 'Anello del Cavo Spezzato' },
    category: { en: 'Act III Setpiece', it: 'Scenografia Atto III' },
    caption: {
      en: 'Frozen carbon-fiber elevator debris suspended above the Night-Side cliffs.',
      it: 'Detriti congelati dell’ascensore orbitale sospesi sopra le scogliere notturne.',
    },
    unlockedByDefault: false,
    palette: ['#ff4769', '#475569', '#fb7185'],
    motif: 'sentinel',
  },
  {
    id: 'card-14',
    number: '14/16',
    title: { en: 'Cryo-Brass Lichen', it: 'Lichene Crio-Ottone' },
    category: { en: 'Botanical Scan', it: 'Scansione Botanica' },
    caption: {
      en: 'Microscopic flora thriving on oxidized evacuation hull plating.',
      it: 'Flora microscopica che prospera sulle piastre ossidate delle navi d’evacuazione.',
    },
    unlockedByDefault: false,
    palette: ['#38bdf8', '#e5a94c', '#14e8b4'],
    motif: 'bramble',
  },
  {
    id: 'card-15',
    number: '15/16',
    title: { en: 'Genesis Seed Core', it: 'Nucleo Seme Genesi' },
    category: { en: 'Finale Relic', it: 'Reliquia Finale' },
    caption: {
      en: 'Nested icosahedral crystal heart awakened by Pip’s final chord.',
      it: 'Cuore cristallino icosaedrico risvegliato dall’accordo finale di Pip.',
    },
    unlockedByDefault: false,
    palette: ['#14e8b4', '#38bdf8', '#fef08a'],
    motif: 'seed',
  },
  {
    id: 'card-16',
    number: '16/16',
    title: { en: 'The Night-Sea Bloom', it: 'La Fioritura del Mare Notturno' },
    category: { en: 'Final Frame', it: 'Fotogramma Finale' },
    caption: {
      en: 'Ten thousand years of patience culminate in a planetary wave of living light.',
      it: 'Diecimila anni di pazienza culminano in un’onda planetaria di luce vivente.',
    },
    unlockedByDefault: false,
    palette: ['#14e8b4', '#8b6cff', '#fef08a'],
    motif: 'biome',
  },
];

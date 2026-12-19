import { styleShops } from './styleShops';
import { catalogRooms } from './interiorCatalog';
import { shopRooms } from './shops';
import { FIDENZA_WORLD } from './fidenza';
import { FRANCIGENA_STONES } from './francigena';
import { BELVEDERE_SPOTS } from './belvedere';
import { SQUARE_BARS } from './squareBars';
import type {
  DiscoverySpec,
  DeliverySpec,
  NpcSpec,
  PropSpec,
  Spot,
  VehicleSpec,
  ZoneSpec
} from './types';

export const WORLD = FIDENZA_WORLD;

/** Piazza Duomo, looking east at the cathedral. */
export const SPAWN = {
  x: -300,
  z: 2,
  rot: Math.PI / 2,
  yaw: -Math.PI / 2
};

export const TITLE_VIEW = {
  x: -255,
  z: 0,
  radius: 60,
  height: 36
};

export const NPCS: NpcSpec[] = [
  { id: 'ada', x: -296, z: 8, facing: Math.PI },
  { id: 'elio', x: -6, z: 26, facing: 2.6 },
  { id: 'marta', x: -30, z: 92, facing: Math.PI },
  { id: 'nino', x: -240, z: 25, facing: 0.1 },
  { id: 'beppe', x: -20, z: 0, facing: 0.9 },
  { id: 'lidia', x: -60, z: 80, facing: -0.8 },
  { id: 'sara', x: 160, z: -100, facing: 0.3 }
];

export const TILES: Spot[] = [
  { id: 'tile-duomo', x: -250, z: 15 },
  { id: 'tile-porta', x: -320, z: -60 },
  { id: 'tile-teatro', x: -82.1, z: 62.1 },
  { id: 'tile-comunale', x: -45, z: 60 },
  { id: 'tile-garibaldi', x: -2, z: 40 },
  { id: 'tile-stazione', x: 186.5, z: -112.4 },
  { id: 'tile-sanpietro', x: -275, z: 185 },
  { id: 'tile-oratorio', x: -228, z: 90 },
  { id: 'tile-verdi', x: -30, z: 120 },
  { id: 'tile-parco', x: 40, z: 140 },
  { id: 'tile-emilia', x: -150, z: 10 },
  { id: 'tile-repubblica', x: 210, z: -90 }
];

export const LETTERS: Spot[] = [
  { id: 'letter-porta', x: -300, z: -30 },
  { id: 'letter-garibaldi', x: 0, z: -30 },
  { id: 'letter-stazione', x: 200, z: -95 }
];

export const FLOWERS: Spot[] = [
  { id: 'flower-parco-1', x: 20, z: 125 },
  { id: 'flower-parco-2', x: 35, z: 140 },
  { id: 'flower-parco-3', x: 15, z: 145 },
  { id: 'flower-verdi-1', x: -25, z: 95 },
  { id: 'flower-verdi-2', x: -40, z: 110 }
];

export const DELIVERIES: DeliverySpec[] = [
  {
    id: 'delivery-bread',
    quest: 'bread',
    label: { it: 'Teatro Magnani', en: 'Teatro Magnani' },
    x: -67.5,
    z: 89.5,
    radius: 2.5
  },
  {
    id: 'delivery-newspaper',
    quest: 'newspaper',
    label: { it: 'Stazione di Fidenza', en: 'Fidenza station' },
    x: 175,
    z: -100,
    radius: 2.5
  },
  {
    id: 'delivery-book',
    quest: 'book',
    label: { it: 'Chiesa di San Pietro', en: 'San Pietro church' },
    x: -267,
    z: 182,
    radius: 2.5
  },
  {
    id: 'delivery-coffee',
    quest: 'coffee',
    label: { it: 'Palazzo Comunale', en: 'Town Hall' },
    x: -15.5,
    z: 40.5,
    radius: 2.5
  }
];

export const BELL_SPOT = { x: -235, z: 34.5 };
export const BELL_TOWER = { x: -235, z: 30, w: 4, d: 4, h: 20 };
export const OBELISK = { x: -13.4, z: 32.7 };

export const STIRONE_BRIDGE = { x: -1231.6, z: -40, halfWidth: 15, halfDepth: 11.5 };
export const STIRONE_CENTER = { x: -1230, z: -40 };

export const VEHICLES: VehicleSpec[] = [
  {
    id: 'car-station',
    kind: 'car',
    name: { it: 'Auto crema', en: 'Cream car' },
    x: 150,
    z: -95,
    heading: Math.PI / 2,
    color: 0xd8c9a8
  },
  {
    id: 'car-garibaldi',
    kind: 'car',
    name: { it: 'Auto blu', en: 'Blue car' },
    x: -2,
    z: -48,
    heading: 0.15,
    color: 0x557387
  },
  {
    id: 'car-emilia',
    kind: 'car',
    name: { it: 'Auto verde', en: 'Green car' },
    x: -140,
    z: 20,
    heading: Math.PI / 2,
    color: 0x6f7f58
  },
  {
    id: 'bike-duomo',
    kind: 'bike',
    name: { it: 'Bici del Duomo', en: 'Cathedral bike' },
    x: -305,
    z: 10,
    heading: Math.PI / 2,
    color: 0x428477
  },
  {
    id: 'bike-teatro',
    kind: 'bike',
    name: { it: 'Bici gialla', en: 'Yellow bike' },
    x: -45,
    z: 100,
    heading: -Math.PI / 2,
    color: 0xc2a23f
  },
  {
    id: 'bike-station',
    kind: 'bike',
    name: { it: 'Bici blu', en: 'Blue bike' },
    x: 155,
    z: -105,
    heading: Math.PI / 2,
    color: 0x4f7e93
  },
  {
    id: 'car-sanlazzaro',
    kind: 'car',
    name: { it: 'Auto di San Lazzaro', en: 'San Lazzaro car' },
    x: 540,
    z: 150,
    heading: Math.PI / 2,
    color: 0x8a6f55
  },
  {
    id: 'car-corea',
    kind: 'car',
    name: { it: 'Auto di Corea', en: 'Corea car' },
    x: 600,
    z: 860,
    heading: 0,
    color: 0x5f766a
  },
  {
    id: 'bike-pace',
    kind: 'bike',
    name: { it: 'Bici del Parco', en: 'Park bike' },
    x: 260,
    z: 780,
    heading: -Math.PI / 2,
    color: 0xc2a23f
  },
  {
    id: 'bike-monica',
    kind: 'bike',
    name: { it: 'Bici di Monica', en: 'Monica bike' },
    x: 300,
    z: -150,
    heading: Math.PI,
    color: 0x4f7e93
  },
  {
    id: 'car-luce',
    kind: 'car',
    name: { it: 'Auto di Luce', en: 'Luce car' },
    x: -760,
    z: 240,
    heading: Math.PI / 2,
    color: 0x8a7b61
  },
  {
    id: 'car-santantonio',
    kind: 'car',
    name: { it: "Auto di Sant'Antonio", en: "Sant'Antonio car" },
    x: -660,
    z: -250,
    heading: 0,
    color: 0x5f766a
  },
  {
    id: 'bike-sanpaolo',
    kind: 'bike',
    name: { it: 'Bici di San Paolo', en: 'San Paolo bike' },
    x: -680,
    z: 370,
    heading: -Math.PI / 2,
    color: 0xb9553b
  },
  {
    id: 'bike-luce',
    kind: 'bike',
    name: { it: 'Bici di Luce', en: 'Luce bike' },
    x: -730,
    z: 300,
    heading: Math.PI / 2,
    color: 0xc2a23f
  },
  {
    id: 'car-stirone',
    kind: 'car',
    name: { it: 'Auto del Parco', en: 'Park car' },
    x: -1150,
    z: -20,
    heading: Math.PI / 2,
    color: 0x6f7a5f
  },
  {
    id: 'bike-stirone',
    kind: 'bike',
    name: { it: 'Bici dello Stirone', en: 'Stirone bike' },
    x: -1120,
    z: -30,
    heading: -Math.PI / 2,
    color: 0xb9553b
  },
  {
    id: 'car-azalee',
    kind: 'car',
    name: { it: 'Auto delle Azalee', en: 'Azalee car' },
    x: 930,
    z: 860,
    heading: Math.PI,
    color: 0x8e5b45
  },
  {
    id: 'bike-azalee',
    kind: 'bike',
    name: { it: 'Bici delle Azalee', en: 'Azalee bike' },
    x: 870,
    z: 440,
    heading: Math.PI / 2,
    color: 0x4f8a8b
  },
  {
    id: 'car-cigala',
    kind: 'car',
    name: { it: 'Auto del Cigala', en: 'Cigala car' },
    x: 1010,
    z: 1000,
    heading: -Math.PI / 2,
    color: 0x6b7d8c
  },
  {
    id: 'bike-skate',
    kind: 'bike',
    name: { it: 'Bici dello Skatepark', en: 'Skatepark bike' },
    x: 1020,
    z: 650,
    heading: 0,
    color: 0xc2603f
  },
  {
    id: 'car-stadio',
    kind: 'car',
    name: { it: 'Auto dello Stadio', en: 'Stadium car' },
    x: -270,
    z: 1200,
    heading: 0,
    color: 0x8e6b4a
  },
  {
    id: 'bike-piazzalapira',
    kind: 'bike',
    name: { it: 'Bici di Piazza La Pira', en: 'Piazza La Pira bike' },
    x: 240,
    z: 1180,
    heading: -Math.PI / 2,
    color: 0x4f8a8b
  },
  {
    id: 'car-agrario',
    kind: 'car',
    name: { it: 'Auto dell’Istituto Agrario', en: 'Agricultural Institute car' },
    x: -50,
    z: -380,
    heading: 0,
    color: 0x6f7a5f
  },
  {
    id: 'bike-parco-nord',
    kind: 'bike',
    name: { it: 'Bici del Parco Nord', en: 'North Park bike' },
    x: 0,
    z: -435,
    heading: Math.PI / 2,
    color: 0xc2a23f
  },
  { id: 'transport-scooter60', model: 'scooter60', kind: 'bike', name: { it: "Scooter anni 60", en: "1960s scooter" }, x: 158, z: -95, heading: Math.PI/2, color: 0xc65136 },
  { id: 'transport-moped80', model: 'moped80', kind: 'bike', name: { it: "Ciclomotore anni 80", en: "1980s moped" }, x: -0.8, z: -40.1, heading: .15, color: 0x457a88 },
  { id: 'transport-motocarro', model: 'motocarro', kind: 'car', name: { it: "Motocarro", en: "Three-wheeler" }, x: -120, z: 20, heading: Math.PI/2, color: 0x718054 },
  { id: 'transport-bus', model: 'bus', kind: 'car', name: { it: "Autobus urbano", en: "City bus" }, x: 532, z: 150, heading: Math.PI/2, color: 0x718054 },
  { id: 'transport-taxi', model: 'taxi', kind: 'car', name: { it: "Taxi", en: "Taxi" }, x: 600, z: 868, heading: 0, color: 0xe3d7bd },
  { id: 'transport-van', model: 'van', kind: 'car', name: { it: "Furgone consegne", en: "Delivery van" }, x: -752, z: 240, heading: Math.PI/2, color: 0xe3bd64 },
  { id: 'transport-garbage', model: 'garbage', kind: 'car', name: { it: "Camion raccolta", en: "Refuse truck" }, x: -660, z: -242, heading: 0, color: 0x718054 },
  { id: 'transport-tractor', model: 'tractor', kind: 'car', name: { it: "Trattore", en: "Tractor" }, x: -1142, z: -20, heading: Math.PI/2, color: 0xc65136 },
  { id: 'transport-roadbike', model: 'roadbike', kind: 'bike', name: { it: "Bici da corsa", en: "Road bike" }, x: -297, z: 10, heading: Math.PI/2, color: 0x457a88 },
  { id: 'transport-tandem', model: 'tandem', kind: 'bike', name: { it: "Tandem", en: "Tandem" }, x: -53, z: 100, heading: -Math.PI/2, color: 0xe3bd64 },
  { id: 'transport-skateboard', model: 'skateboard', kind: 'bike', name: { it: "Skateboard", en: "Skateboard" }, x: 252, z: 780, heading: -Math.PI/2, color: 0x554967 },
  { id: 'transport-kick', model: 'kick', kind: 'bike', name: { it: "Monopattino", en: "Kick scooter" }, x: 163, z: -105, heading: Math.PI/2, color: 0xc65136 }
];

export const PROPS: PropSpec[] = [];

export const DISCOVERIES: DiscoverySpec[] = [
  ...styleShops.map(shop => ({
    id: shop.id + '-interno', name: { it: shop.name, en: shop.name },
    description: { it: 'Una visita a ' + shop.name + '.', en: 'A visit to ' + shop.name + '.' },
    x: shop.roomX, z: 0, radius: 4, interior: shop.id
  })),
  ...catalogRooms.map(room => ({
    id: room.id + '-interno', name: room.name,
    description: { it: 'Una visita a ' + room.name.it + '.', en: 'A visit to ' + room.name.en + '.' },
    x: room.x, z: 0, radius: 5, interior: room.id
  })),
  ...shopRooms.map(shop => ({
    id: shop.discoveryId, name: { it: shop.name, en: shop.name },
    description: { it: shop.address, en: shop.address },
    x: shop.roomX, z: 0, radius: 7, interior: shop.id
  })),
  {
    id: 'arcade-interno',
    name: { it: 'Sala giochi anni ’80', en: 'Eighties Arcade' },
    description: { it: 'Tre cabinati accesi dietro il Teatro Magnani.', en: 'Three cabinets light up a room near the Magnani Theatre.' },
    x: 5600, z: 0, radius: 6, interior: 'arcade'
  },
  {
    id: 'casa-interno',
    name: { it: 'Casa tua', en: 'Your home' },
    description: { it: 'Un posto dove tornare, a due passi dal Duomo.', en: 'A place to return to, a few steps from the cathedral.' },
    x: 5500, z: 0, radius: 6, interior: 'casa'
  },
  {
    id: 'duomo',
    name: { it: 'Duomo di San Donnino', en: 'Cathedral of San Donnino' },
    description: {
      it: 'La facciata romanica guarda Piazza Duomo. La pietra racconta secoli di pellegrini sulla Via Francigena.',
      en: 'The Romanesque façade faces Piazza Duomo. Its stone tells centuries of pilgrims on the Via Francigena.'
    },
    x: -267.5,
    z: 2.7,
    radius: 34
  },
  {
    id: 'porta',
    name: { it: 'Porta San Donnino', en: 'Porta San Donnino' },
    description: {
      it: 'La porta medievale segnava l’ingresso al borgo lungo la Via Emilia. Oggi è il confine simbolico del centro.',
      en: 'The medieval gate marked the entrance to the town along the Via Emilia. Today it is the symbolic edge of the centre.'
    },
    x: -305.2,
    z: -47.9,
    radius: 18
  },
  {
    id: 'teatro',
    name: { it: 'Teatro Girolamo Magnani', en: 'Teatro Girolamo Magnani' },
    description: {
      it: 'Il teatro ottocentesco è il salotto della città: colonne, velluto e una platea che sa ancora applaudire.',
      en: 'The nineteenth-century theatre is the town’s drawing room: columns, velvet and an audience that still knows how to applaud.'
    },
    x: -94,
    z: 72.1,
    radius: 26
  },
  {
    id: 'comunale',
    name: { it: 'Palazzo Comunale', en: 'Town Hall' },
    description: {
      it: 'Il palazzo neogotico in mattoni rossi chiude il lato sud di Piazza Garibaldi, con cinque archi ogivali, bifore, merli ghibellini e l’orologio civico.',
      en: 'The red-brick Neo-Gothic town hall closes the south side of Piazza Garibaldi, with five pointed arches, bifore windows, Ghibelline merlons and the civic clock.'
    },
    x: -27.8,
    z: 66.2,
    radius: 32
  },
  {
    id: 'stazione',
    name: { it: 'Stazione di Fidenza', en: 'Fidenza Station' },
    description: {
      it: 'La stazione sulla linea Milano–Bologna è la porta della città: binari, valigie e partenze.',
      en: 'The station on the Milan–Bologna line is the town’s door: tracks, suitcases and departures.'
    },
    x: 175.4,
    z: -124.8,
    radius: 28
  },
  {
    id: 'sanpietro',
    name: { it: 'Chiesa di San Pietro', en: 'Church of San Pietro' },
    description: {
      it: 'Una delle chiese più antiche del centro, appartata rispetto alla Via Emilia e ancora piena di silenzio.',
      en: 'One of the oldest churches in the centre, tucked away from the Via Emilia and still full of silence.'
    },
    x: -267,
    z: 198.8,
    radius: 22
  },
  {
    id: 'garibaldi',
    name: { it: 'Piazza Garibaldi', en: 'Piazza Garibaldi' },
    description: {
      it: 'Il salotto buono di Fidenza, con l’Obelisco a Garibaldi del 1884, il Palazzo Comunale, i portici e i tavolini del Caffè Nuovo.',
      en: 'Fidenza’s civic drawing room, with the 1884 Garibaldi Obelisk, the Town Hall, the arcades and the outdoor tables of Caffè Nuovo.'
    },
    x: -13.4,
    z: 26,
    radius: 34
  },
  {
    id: 'oratorio',
    name: { it: 'Oratorio di San Giorgio', en: 'Oratory of San Giorgio' },
    description: {
      it: 'Una chiesa minore tra le case, con la facciata stretta e un campanile che sembra guardare i tetti.',
      en: 'A smaller church among the houses, with a narrow façade and a bell tower that seems to watch the roofs.'
    },
    x: -215.6,
    z: 97.5,
    radius: 20
  },
  {
    id: 'monica',
    name: { it: 'Monica e la stazione est', en: 'Monica and the east station' },
    description: {
      it: 'Oltre i binari, Fidenza cambia passo: valigie, officine e le prime case del quartiere Monica.',
      en: 'Beyond the tracks, Fidenza changes pace: suitcases, workshops and the first houses of Monica.'
    },
    x: 300,
    z: -160,
    radius: 34
  },
  {
    id: 'sanlazzaro',
    name: { it: 'San Lazzaro', en: 'San Lazzaro' },
    description: {
      it: 'Villette con giardino, la scuola e i negozi di quartiere: la periferia est che sembra un paese.',
      en: 'Houses with gardens, the school and local shops: the eastern outskirts that feel like a village.'
    },
    x: 560,
    z: 160,
    radius: 34
  },
  {
    id: 'granmadre',
    name: { it: 'Santuario della Gran Madre', en: 'Sanctuary of the Gran Madre' },
    description: {
      it: 'La cupola del santuario si alza sopra il quartiere. Qui la città si raccoglie e guarda verso est.',
      en: 'The sanctuary dome rises above the neighbourhood. Here the town gathers and looks east.'
    },
    x: 415.6,
    z: 148.1,
    radius: 24
  },
  {
    id: 'musini',
    name: { it: 'Museo civico Musini', en: 'Musini Civic Museum' },
    description: {
      it: 'Una stanza della memoria fidentina, tra Risorgimento, fotografie e storie di famiglia.',
      en: 'A room of Fidenza’s memory, between the Risorgimento, photographs and family stories.'
    },
    x: 379.6,
    z: 185.9,
    radius: 20
  },
  {
    id: 'parco-vittorio',
    name: { it: 'Parco Vittorio Veneto', en: 'Vittorio Veneto Park' },
    description: {
      it: 'Un polmone verde a sud del centro, con vialetti, panchine e il rumore lontano della città.',
      en: 'A green lung south of the centre, with paths, benches and the distant sound of the town.'
    },
    x: -234.1,
    z: 614.4,
    radius: 36
  },
  {
    id: 'parco-pace',
    name: { it: 'Parco della Pace', en: 'Peace Park' },
    description: {
      it: 'Prato, giochi e filari: il parco largo della periferia sud-est, dove il cielo sembra più grande.',
      en: 'Lawns, play areas and tree rows: the wide south-eastern park where the sky seems larger.'
    },
    x: 278.5,
    z: 798.1,
    radius: 40
  },
  {
    id: 'corea',
    name: { it: 'Corea', en: 'Corea' },
    description: {
      it: 'Viali alberati e case basse ai margini della pianura. La fermata della corriera è il centro del quartiere.',
      en: 'Tree-lined avenues and low houses at the edge of the plain. The bus stop is the heart of the neighbourhood.'
    },
    x: 600,
    z: 880,
    radius: 34
  },
  {
    id: 'luce',
    name: { it: 'Luce', en: 'Luce' },
    description: {
      it: 'Il quartiere a ovest, tra viali larghi, scuole, negozi e piccoli giardini. La città qui rallenta.',
      en: 'The western neighbourhood, among wide avenues, schools, shops and small gardens. The town slows down here.'
    },
    x: -800,
    z: 260,
    radius: 62
  },
  {
    id: 'sanpaolo',
    name: { it: 'San Paolo', en: 'San Paolo' },
    description: {
      it: 'La chiesa di San Paolo e il suo sagrato, punto di ritrovo del quartiere sud-ovest.',
      en: 'The church of San Paolo and its parvis, the meeting point of the south-western neighbourhood.'
    },
    x: -694.2,
    z: 390.5,
    radius: 26
  },
  {
    id: 'santantonio',
    name: { it: "Sant'Antonio Abate", en: "Sant'Antonio Abate" },
    description: {
      it: 'Una chiesa raccolta a nord-ovest, tra le case e i campi che portano verso lo Stirone.',
      en: 'A small church in the north-west, among houses and fields leading towards the Stirone.'
    },
    x: -676.1,
    z: -239.6,
    radius: 24
  },
  {
    id: 'stirone',
    name: { it: 'Parco dello Stirone', en: 'Stirone Park' },
    description: {
      it: 'Il torrente scorre tra argini, pioppi e sentieri. Un ponte di legno collega le due rive e il rumore dell’acqua accompagna il cammino.',
      en: 'The stream runs between banks, poplars and paths. A wooden bridge links the two banks and the sound of water follows the walk.'
    },
    x: -1270,
    z: -40,
    radius: 58
  },
  {
    id: 'pioppi',
    name: { it: 'Bosco dei Pioppi', en: 'Poplar Grove' },
    description: {
      it: 'Un bosco leggero di pioppi e salici, con radure, panche e una piccola torretta per guardare la pianura.',
      en: 'A light wood of poplars and willows, with clearings, benches and a small outlook over the plain.'
    },
    x: -1320,
    z: 110,
    radius: 56
  },
  {
    id: 'azalee',
    name: { it: 'Le Azalee', en: 'Le Azalee' },
    description: {
      it: 'Il quartiere residenziale a est: viali larghi, villette con giardino, negozi di vicinato e una piazza nuova.',
      en: 'The residential district to the east: wide avenues, villas with gardens, local shops and a new square.'
    },
    x: 900,
    z: 420,
    radius: 52
  },
  {
    id: 'centro-commerciale',
    name: { it: 'Centro Commerciale Fidenza', en: 'Fidenza Shopping Centre' },
    description: {
      it: 'Il grande centro commerciale della periferia est, con parcheggi, vetrine e il viavai dei sabati.',
      en: 'The large shopping centre on the eastern edge, with car parks, shop windows and Saturday bustle.'
    },
    x: 980,
    z: 850,
    radius: 60
  },
  {
    id: 'parco-azalee',
    name: { it: 'Parco delle Azalee', en: 'Azalee Park' },
    description: {
      it: 'Un giardino di quartiere tra il centro commerciale e le case: prato, giochi, panchine e aiuole fiorite.',
      en: 'A neighbourhood garden between the shopping centre and the houses: lawn, playground, benches and flower beds.'
    },
    x: 900,
    z: 790,
    radius: 50
  },
  {
    id: 'skatepark',
    name: { it: 'Skatepark Fidenza', en: 'Fidenza Skatepark' },
    description: {
      it: 'Rampa, bowl e graffiti: il punto di ritrovo dei ragazzi della periferia est.',
      en: 'Ramps, bowls and graffiti: the meeting point for the kids of the eastern edge.'
    },
    x: 1045,
    z: 676,
    radius: 42
  },
  {
    id: 'aermacchi',
    name: { it: 'Aermacchi MB-326', en: 'Aermacchi MB-326' },
    description: {
      it: 'Un jet militare su un piedistallo, memoria dell’industria aeronautica fidentina, accanto allo skatepark.',
      en: 'A military jet on a pedestal, remembering Fidenza’s aeronautical industry, beside the skatepark.'
    },
    x: 978,
    z: 672,
    radius: 30
  },
  {
    id: 'cigala',
    name: { it: 'Centro Sportivo “Cigala Andrea”', en: 'Cigala Andrea Sports Centre' },
    description: {
      it: 'Campi da calcio, spogliatoi e famiglie sui bordi: lo sport di quartiere al margine sud-est della città.',
      en: 'Football pitches, changing rooms and families on the sidelines: local sport at the south-eastern edge of town.'
    },
    x: 1053,
    z: 1040,
    radius: 50
  },
  {
    id: 'stadio',
    name: { it: 'Stadio Dario Ballotta', en: 'Dario Ballotta Stadium' },
    description: {
      it: 'Il campo sportivo della città, con tribune, torri faro e il rumore delle partite della domenica.',
      en: 'The town’s stadium, with stands, floodlights and the noise of Sunday matches.'
    },
    x: -362,
    z: 1220,
    radius: 90
  },
  {
    id: 'centro-ballotta',
    name: { it: 'Centro Sportivo Ballotta', en: 'Ballotta Sports Centre' },
    description: {
      it: 'Campi di allenamento, spogliatoi e parcheggi: il cuore sportivo del sud di Fidenza.',
      en: 'Training pitches, changing rooms and parking: the sporting heart of southern Fidenza.'
    },
    x: -500,
    z: 1200,
    radius: 82
  },
  {
    id: 'pala',
    name: { it: 'PalaPratizzoli', en: 'PalaPratizzoli' },
    description: {
      it: 'Il palazzetto dello sport, con il tetto basso e le luci accese anche nelle sere d’inverno.',
      en: 'The indoor sports hall, with its low roof and lights on even on winter evenings.'
    },
    x: -540,
    z: 1290,
    radius: 70
  },
  {
    id: 'piscina',
    name: { it: 'Piscina coperta', en: 'Indoor Swimming Pool' },
    description: {
      it: 'La piscina coperta del quartiere sud, tra corsie, cuffie colorate e il vapore sulle vetrate.',
      en: 'The indoor pool of the southern district, with lanes, coloured caps and steam on the windows.'
    },
    x: -442,
    z: 1275,
    radius: 60
  },
  {
    id: 'piazza-la-pira',
    name: { it: 'Piazza La Pira', en: 'Piazza La Pira' },
    description: {
      it: 'Una piazza di quartiere con alberi, panchine e negozi, punto di incontro tra il centro e lo stadio.',
      en: 'A neighbourhood square with trees, benches and shops, a meeting point between the centre and the stadium.'
    },
    x: 261,
    z: 1205,
    radius: 42
  },
  {
    id: 'giardino-charlie',
    name: { it: 'Il giardino di Charlie', en: 'Charlie’s Garden' },
    description: {
      it: 'Un giardino pubblico con giochi, prato e panchine, dove le famiglie portano i bambini nel pomeriggio.',
      en: 'A public garden with play equipment, lawn and benches, where families bring children in the afternoon.'
    },
    x: 46,
    z: 1190,
    radius: 50
  },
  {
    id: 'istituto-agrario',
    name: { it: 'Istituto Agrario “S.Solari”', en: 'S.Solari Agricultural Institute' },
    description: {
      it: 'Aule, serre, campi sperimentali e frutteti: la scuola agraria che forma i contadini del domani.',
      en: 'Classrooms, greenhouses, experimental fields and orchards: the agricultural school training tomorrow’s farmers.'
    },
    x: -5,
    z: -290,
    radius: 58
  },
  {
    id: 'scalo',
    name: { it: 'Scalo di Fidenza', en: 'Fidenza Goods Yard' },
    description: {
      it: 'Vecchi binari, carri merci, il piano caricatore e il magazzino: il lato ferroviario della città.',
      en: 'Old tracks, freight wagons, the loading dock and the warehouse: the railway side of town.'
    },
    x: -350,
    z: -430,
    radius: 62
  },
  {
    id: 'parco-nord',
    name: { it: 'Parco Nord', en: 'North Park' },
    description: {
      it: 'Orti urbani, filari, canale irriguo e pista ciclabile: la campagna entra in città.',
      en: 'Community gardens, tree rows, an irrigation channel and a cycle path: the countryside enters the town.'
    },
    x: 0,
    z: -470,
    radius: 62
  },
  {
    id: 'sacro-cuore',
    name: { it: 'Chiesa del Sacro Cuore', en: 'Sacred Heart Church' },
    description: {
      it: 'Una chiesa del sud-ovest tra il quartiere Luce e i giardini, con un sagrato raccolto e alberi intorno.',
      en: 'A south-western church between the Luce district and the gardens, with a small parvis and trees around it.'
    },
    x: -648,
    z: 892,
    radius: 45
  },
  {
    id: 'parco-olmi',
    name: { it: 'Parco gli Olmi', en: 'Elm Park' },
    description: {
      it: 'Il grande parco a ovest, con sentieri larghi, ombra e panchine lontane dal traffico.',
      en: 'The large western park, with wide paths, shade and benches far from the traffic.'
    },
    x: -870,
    z: 940,
    radius: 58
  },
  {
    id: 'santa-maria',
    name: { it: 'Chiesa di Santa Maria Annunziata', en: 'Church of Santa Maria Annunziata' },
    description: {
      it: 'Una chiesa del centro, stretta tra le case e vicina al viavai di Piazza Garibaldi.',
      en: 'A church in the centre, tucked between the houses and close to the bustle of Piazza Garibaldi.'
    },
    x: 108,
    z: 43,
    radius: 30
  },
  {
    id: 'san-michele',
    name: { it: 'Ex Chiesa di San Michele Arcangelo', en: 'Former Church of San Michele Arcangelo' },
    description: {
      it: 'Una chiesa sconsacrata vicino alla Gran Madre, con la facciata stretta e il campanile che guarda il quartiere.',
      en: 'A deconsecrated church near the Gran Madre, with a narrow façade and a bell tower overlooking the district.'
    },
    x: 359,
    z: 148,
    radius: 38
  },
  {
    id: 'parco-degasperi',
    name: { it: 'Parco De Gasperi', en: 'De Gasperi Park' },
    description: {
      it: 'Un parco di quartiere a sud, con prato, giochi e panchine sotto gli alberi.',
      en: 'A neighbourhood park to the south, with lawn, play equipment and benches under the trees.'
    },
    x: 30,
    z: 900,
    radius: 58
  },
  {
    id: 'parcobaleno',
    name: { it: 'Parcobaleno', en: 'Rainbow Park' },
    description: {
      it: 'Il parco colorato del sud-ovest, con giochi vivaci e prato aperto verso la campagna.',
      en: 'The colourful south-western park, with bright play equipment and open lawn towards the countryside.'
    },
    x: -451,
    z: 947,
    radius: 70
  },
  {
    id: 'coduro',
    name: { it: 'Coduro', en: 'Coduro' },
    description: {
      it: 'La frazione a est, lungo la Via Emilia verso Parma: le fermate dell’autobus «Coduro», le case di Via Kennedy e Via Giovanni XXIII e il fronte dei negozi di Via Galileo Ferraris.',
      en: 'The eastern hamlet on the Via Emilia towards Parma: the «Coduro» bus stops, the houses of Via Kennedy and Via Giovanni XXIII and the shop front of Via Galileo Ferraris.'
    },
    x: 1752,
    z: 724,
    radius: 60
  },
  {
    id: 'casella',
    name: { it: 'Casella Vecchia', en: 'Casella Vecchia' },
    description: {
      it: 'In fondo a Via Coduro, tra i campi: le case coloniche di Casella Vecchia e, più a est, Casella Nuova.',
      en: 'At the end of Via Coduro, among the fields: the farmhouses of Casella Vecchia and, further east, Casella Nuova.'
    },
    x: 2226,
    z: 1900,
    radius: 60
  },
  {
    id: 'museo-interno',
    name: { it: 'Sale del Museo Musini', en: 'Musini Museum Galleries' },
    description: {
      it: 'Le sale del museo: quadri, teche, reperti del Risorgimento e il tavolo del curatore.',
      en: 'The museum galleries: paintings, display cases, Risorgimento relics and the curator’s desk.'
    },
    x: 4000,
    z: -3.5,
    radius: 5,
    interior: 'museo'
  },
  {
    id: 'centro-interno',
    name: { it: 'Galleria del Centro', en: 'Shopping Centre Gallery' },
    description: {
      it: 'La galleria interna del centro commerciale, con negozi, food court e vetrine.',
      en: 'The shopping centre’s indoor gallery, with shops, food court and shop windows.'
    },
    x: 4100,
    z: -6,
    radius: 6,
    interior: 'centro'
  },
  {
    id: 'stazione-interno',
    name: { it: 'Atrio della Stazione', en: 'Station Hall' },
    description: {
      it: 'L’atrio della stazione: biglietteria, tabellone, panchine e il bar dei viaggiatori.',
      en: 'The station hall: ticket office, departure board, benches and the travellers’ bar.'
    },
    x: 4200,
    z: -5,
    radius: 5,
    interior: 'stazione'
  },
  {
    id: 'pala-interno',
    name: { it: 'Campo del PalaPratizzoli', en: 'PalaPratizzoli Court' },
    description: {
      it: 'Il campo del palazzetto, con canestri, tribune e il tabellone acceso.',
      en: 'The sports hall court, with baskets, stands and the scoreboard lit.'
    },
    x: 4300,
    z: -3.5,
    radius: 5,
    interior: 'pala'
  },
  {
    id: 'piscina-interno',
    name: { it: 'Corsie della Piscina', en: 'Pool Lanes' },
    description: {
      it: 'Le corsie della piscina coperta, tra blocchetti di partenza e vapore sulle vetrate.',
      en: 'The indoor pool lanes, among starting blocks and steam on the windows.'
    },
    x: 4400,
    z: -5.5,
    radius: 5,
    interior: 'piscina'
  },
  {
    id: 'teatro-interno',
    name: { it: 'Sala del Teatro Magnani', en: 'Teatro Magnani Auditorium' },
    description: {
      it: 'La sala del teatro: palco, sipario, platea e il lampadario che si accende.',
      en: 'The theatre auditorium: stage, curtain, stalls and the chandelier coming on.'
    },
    x: 4500,
    z: -4,
    radius: 5,
    interior: 'teatro'
  },
  {
    id: 'comunale-interno',
    name: { it: 'Sala del Consiglio', en: 'Council Hall' },
    description: {
      it: 'L’aula civica del Comune: banchi del consiglio, stendardi e la sala delle nozze.',
      en: 'The civic council chamber: council benches, banners and the wedding room.'
    },
    x: 4600,
    z: -3.2,
    radius: 5,
    interior: 'comunale'
  },
  {
    id: 'taverna-interno',
    name: { it: 'Tavola del Pellegrino', en: 'Pilgrim’s Table' },
    description: {
      it: 'La taverna dei pellegrini: camino acceso, tavole di legno e il gatto che dorme vicino al fuoco.',
      en: 'The pilgrims’ tavern: a lit fireplace, wooden tables and the cat asleep by the fire.'
    },
    x: 4700,
    z: -3,
    radius: 5,
    interior: 'taverna'
  },
  {
    id: 'bar-interno',
    name: { it: 'Bancone del Bar Diana', en: 'Bar Diana Counter' },
    description: {
      it: 'Il bar del quartiere: tazzine, paste fresche e il bancone di marmo sotto le vetrate.',
      en: 'The neighbourhood bar: espresso cups, fresh pastries and the marble counter under the windows.'
    },
    x: 4800,
    z: -2.8,
    radius: 4.8,
    interior: 'bar'
  },
  {
    id: 'duomo-interno',
    name: { it: 'Navata del Duomo', en: 'Cathedral Nave' },
    description: {
      it: 'Le tre navate romaniche della Cattedrale di San Donnino, l’altare rialzato e la luce calda delle vetrate.',
      en: 'The three Romanesque aisles of San Donnino Cathedral, its raised sanctuary and warm stained glass.'
    },
    x: 4900,
    z: -3,
    radius: 7,
    interior: 'duomo'
  },
  {
    id: 'cripta-interno',
    name: { it: 'Cripta di San Donnino', en: 'Crypt of San Donnino' },
    description: { it: 'Le due file di colonne e l’altare sotto il presbiterio.', en: 'Two rows of columns and the altar beneath the presbytery.' },
    x: 12000, z: 0, radius: 3, interior: 'cripta'
  },
  {
    id: 'granmadre-interno',
    name: { it: 'Cupola della Gran Madre', en: 'Gran Madre Sanctuary' },
    description: {
      it: 'L’interno barocco del Santuario della Gran Madre di Dio, sotto il grande tiburio luminoso.',
      en: 'The Baroque interior of the Gran Madre Sanctuary, beneath its towering lit dome drum.'
    },
    x: 5000,
    z: -2,
    radius: 6,
    interior: 'granmadre'
  },
  {
    id: 'sanpietro-interno',
    name: { it: 'Navata di San Pietro', en: 'San Pietro Nave' },
    description: {
      it: 'Gli stucchi seicenteschi e l’altare dorato della Chiesa di San Pietro Apostolo.',
      en: 'The 17th-century stucco work and gilded altar of the Church of San Pietro Apostolo.'
    },
    x: 5100,
    z: -1.5,
    radius: 5.5,
    interior: 'sanpietro'
  },
  {
    id: 'caffenuovo-interno',
    name: { it: 'Salotto del Caffè Nuovo', en: 'Caffè Nuovo Parlour' },
    description: {
      it: 'Il caffè storico di Piazza Garibaldi dal 1949: boiserie in noce, lampadario e profumo di espresso.',
      en: 'Piazza Garibaldi’s historic 1949 café: walnut panelling, crystal chandelier and fresh espresso.'
    },
    x: 5200,
    z: -2.2,
    radius: 4.8,
    interior: 'caffenuovo'
  },
  {
    id: 'madeleine-interno',
    name: { it: 'Pasticceria Madeleine', en: 'Madeleine Patisserie' },
    description: {
      it: 'Vetrine luminose di brioche calde, torte e cappuccini lungo Via Berenini.',
      en: 'Bright display cases of warm brioches, tarts and cappuccinos along Via Berenini.'
    },
    x: 5300,
    z: -2.2,
    radius: 4.8,
    interior: 'madeleine'
  },
  {
    id: 'barcavour-interno',
    name: { it: 'Bancone del Bar Cavour', en: 'Bar Cavour Counter' },
    description: {
      it: 'Il ritrovo dell’aperitivo su Via Cavour, tra mattoni a vista, giornali e calici tintinnanti.',
      en: 'The aperitivo meeting place on Via Cavour, with exposed brick, newspapers and clinking glasses.'
    },
    x: 5400,
    z: -2.2,
    radius: 4.8,
    interior: 'barcavour'
  },
  ...SQUARE_BARS.map((bar): DiscoverySpec => ({
    id: bar.id + '-interno',
    name: { it: bar.name.it, en: bar.name.en },
    description: bar.place,
    x: bar.roomX,
    z: -2.2,
    radius: 4.8,
    interior: bar.id
  })),
  ...FRANCIGENA_STONES,
  ...BELVEDERE_SPOTS.map((spot) => ({
    id: spot.id,
    name: spot.name,
    description: spot.description,
    x: spot.x,
    z: spot.z,
    radius: spot.radius
  }))
];

export const ZONES: ZoneSpec[] = [
  {
    id: 'piazza-duomo',
    name: { it: 'Piazza Duomo', en: 'Piazza Duomo' },
    x: -297,
    z: -4,
    r: 42
  },
  {
    id: 'via-emilia',
    name: { it: 'Via Emilia', en: 'Via Emilia' },
    x: -140,
    z: 10,
    r: 70
  },
  {
    id: 'garibaldi',
    name: { it: 'Piazza Garibaldi', en: 'Piazza Garibaldi' },
    x: -4,
    z: 12,
    r: 52
  },
  {
    id: 'teatro',
    name: { it: 'Piazza Verdi e Teatro Magnani', en: 'Piazza Verdi and Teatro Magnani' },
    x: -62,
    z: 84,
    r: 46
  },
  {
    id: 'stazione',
    name: { it: 'Stazione', en: 'Station' },
    x: 175,
    z: -110,
    r: 54
  },
  {
    id: 'porta',
    name: { it: 'Porta San Donnino', en: 'Porta San Donnino' },
    x: -305,
    z: -52,
    r: 40
  },
  {
    id: 'sanpietro',
    name: { it: 'San Pietro', en: 'San Pietro' },
    x: -267,
    z: 190,
    r: 34
  },
  {
    id: 'parco',
    name: { it: "Parco all'aperto", en: 'Open-air Park' },
    x: 26,
    z: 132,
    r: 38
  },
  {
    id: 'oratorio',
    name: { it: 'San Giorgio', en: 'San Giorgio' },
    x: -215,
    z: 97,
    r: 30
  },
  {
    id: 'monica',
    name: { it: 'Monica e Stazione Est', en: 'Monica and East Station' },
    x: 300,
    z: -165,
    r: 72
  },
  {
    id: 'san-lazzaro',
    name: { it: 'San Lazzaro', en: 'San Lazzaro' },
    x: 560,
    z: 160,
    r: 72
  },
  {
    id: 'gran-madre',
    name: { it: 'Gran Madre e Museo', en: 'Gran Madre and Museum' },
    x: 405,
    z: 165,
    r: 54
  },
  {
    id: 'parco-vittorio',
    name: { it: 'Parco Vittorio Veneto', en: 'Vittorio Veneto Park' },
    x: -234,
    z: 614,
    r: 62
  },
  {
    id: 'parco-pace',
    name: { it: 'Parco della Pace', en: 'Peace Park' },
    x: 278,
    z: 798,
    r: 66
  },
  {
    id: 'corea',
    name: { it: 'Corea', en: 'Corea' },
    x: 600,
    z: 880,
    r: 72
  },
  {
    id: 'luce',
    name: { it: 'Luce', en: 'Luce' },
    x: -780,
    z: 260,
    r: 105
  },
  {
    id: 'san-paolo',
    name: { it: 'San Paolo', en: 'San Paolo' },
    x: -694,
    z: 390,
    r: 58
  },
  {
    id: 'sant-antonio',
    name: { it: "Sant'Antonio", en: "Sant'Antonio" },
    x: -676,
    z: -240,
    r: 52
  },
  {
    id: 'stirone',
    name: { it: 'Parco dello Stirone', en: 'Stirone Park' },
    x: -1250,
    z: -30,
    r: 120
  },
  {
    id: 'pioppi',
    name: { it: 'Bosco dei Pioppi', en: 'Poplar Grove' },
    x: -1320,
    z: 110,
    r: 72
  },
  {
    id: 'azalee',
    name: { it: 'Le Azalee', en: 'Le Azalee' },
    x: 900,
    z: 470,
    r: 110
  },
  {
    id: 'fidenza-est',
    name: { it: 'Fidenza Est', en: 'East Fidenza' },
    x: 1030,
    z: 800,
    r: 210
  },
  {
    id: 'cigala',
    name: { it: 'Cigala', en: 'Cigala' },
    x: 1053,
    z: 1020,
    r: 82
  },
  {
    id: 'stadio',
    name: { it: 'Stadio Ballotta', en: 'Ballotta Stadium' },
    x: -362,
    z: 1220,
    r: 160
  },
  {
    id: 'centro-ballotta',
    name: { it: 'Centro Sportivo Ballotta', en: 'Ballotta Sports Centre' },
    x: -520,
    z: 1200,
    r: 92
  },
  {
    id: 'pala',
    name: { it: 'Pala e Piscina', en: 'Sports Hall and Pool' },
    x: -490,
    z: 1295,
    r: 78
  },
  {
    id: 'piazza-la-pira',
    name: { it: 'Piazza La Pira', en: 'Piazza La Pira' },
    x: 261,
    z: 1205,
    r: 76
  },
  {
    id: 'giardino-charlie',
    name: { it: 'Giardino di Charlie', en: 'Charlie’s Garden' },
    x: 46,
    z: 1190,
    r: 60
  },
  {
    id: 'istituto-agrario',
    name: { it: 'Istituto Agrario', en: 'Agricultural Institute' },
    x: -5,
    z: -340,
    r: 120
  },
  {
    id: 'scalo',
    name: { it: 'Scalo di Fidenza', en: 'Fidenza Goods Yard' },
    x: -350,
    z: -430,
    r: 120
  },
  {
    id: 'parco-nord',
    name: { it: 'Parco Nord', en: 'North Park' },
    x: 0,
    z: -470,
    r: 110
  },
  {
    id: 'sacro-cuore',
    name: { it: 'Sacro Cuore', en: 'Sacred Heart' },
    x: -648,
    z: 882,
    r: 76
  },
  {
    id: 'parco-olmi',
    name: { it: 'Parco gli Olmi', en: 'Elm Park' },
    x: -870,
    z: 940,
    r: 105
  },
  {
    id: 'santa-maria',
    name: { it: 'Santa Maria Annunziata', en: 'Santa Maria Annunziata' },
    x: 108,
    z: 43,
    r: 48
  },
  {
    id: 'san-michele',
    name: { it: 'San Michele', en: 'San Michele' },
    x: 359,
    z: 148,
    r: 48
  },
  {
    id: 'parco-degasperi',
    name: { it: 'Parco De Gasperi', en: 'De Gasperi Park' },
    x: 30,
    z: 900,
    r: 78
  },
  {
    id: 'parcobaleno',
    name: { it: 'Parcobaleno', en: 'Rainbow Park' },
    x: -451,
    z: 947,
    r: 82
  },
  {
    id: 'coduro',
    name: { it: 'Coduro', en: 'Coduro' },
    x: 1850,
    z: 820,
    r: 240
  },
  {
    id: 'casella',
    name: { it: 'Casella', en: 'Casella' },
    x: 2260,
    z: 1930,
    r: 190
  }
];

export const STREET_LABELS: Array<{ name: string; x: number; z: number }> = [
  { name: 'Via Camillo Benso di Cavour', x: -135, z: -36 },
  { name: 'Via Agostino Berenini', x: 145, z: 78 },
  { name: 'Via Antonio Gramsci', x: 118, z: 2 },
  { name: 'Via del Teatro', x: -104, z: 51 },
  { name: 'Piazza Duomo', x: -297, z: -4 },
  { name: 'Piazza Garibaldi', x: -13, z: 24 },
  { name: 'Piazza Verdi', x: -45, z: 96 },
  { name: 'Piazza Matteotti', x: 38, z: 112 },
  { name: 'Piazza della Repubblica', x: 175, z: -96 }
];


/** Platform beside the OSM siding east of the station. */
export const TRAIN_PLATFORM = { x: 230.1, z: -161.9, radius: 58 };

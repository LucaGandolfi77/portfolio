import { styleShops } from './styleShops';
import { catalogRooms, catalogActivityId, type CatalogInteriorId } from './interiorCatalog';
import { shopRooms } from './shops';
import { cabinets } from '../gameplay/MinigameSystem';
import { SQUARE_BARS, squareBarDoor, type SquareBar } from './squareBars';
import type { Localized } from './types';

export type InteriorId = CatalogInteriorId
  | (typeof shopRooms)[number]['id']
  | 'museo'
  | 'centro'
  | 'stazione'
  | 'pala'
  | 'piscina'
  | 'teatro'
  | 'comunale'
  | 'taverna'
  | 'bar'
  | 'duomo'
  | 'cripta'
  | 'granmadre'
  | 'sanpietro'
  | 'caffenuovo'
  | 'madeleine'
  | 'barcavour'
  | SquareBar['id']
  | 'casa'
  | 'arcade'
  | 'salone'
  | 'boutique';

export type ActivityKind =
  | 'tasting'
  | 'organ'
  | 'candle'
  | 'piano'
  | 'overture'
  | 'guestbook'
  | 'swim'
  | 'hoop'
  | 'exhibit'
  | 'home'
  | 'arcade'
  | 'catalog'
  | 'directory'
  | 'salon-service'
  | 'clothing-service'
  | 'cathedral-link'
  | 'donnino';

export interface InteriorActivitySpec {
  id: string;
  interiorId: InteriorId;
  kind: ActivityKind;
  x: number;
  z: number;
  radius: number;
  prompt: Localized;
  feedback: Localized;
  tip?: Localized;
  /** True for bar drinks & Emilian tastings that grant the Caffeine Sprint Boost. */
  grantsBoost?: boolean;
}

export interface InteriorSpec {
  id: InteriorId;
  name: Localized;
  discoveryId: string;
  exterior: { x: number; z: number };
  room: { x: number; z: number; w: number; d: number; h: number };
  spawn: { x: number; z: number; rot: number; yaw: number };
  exit: { x: number; z: number; radius: number };
  /** True for bars, cafés, pastry shops and taverns highlighted on the map. */
  isBar?: boolean;
  indoorOnly?: boolean;
}

export const INTERIORS: InteriorSpec[] = [
  ...styleShops.map(shop => ({
    id: shop.id, name: { it: shop.name, en: shop.name }, discoveryId: shop.id + '-interno',
    exterior: { x: shop.x, z: shop.z },
    room: { x: shop.roomX, z: 0, w: 14, d: 10, h: 3.8 },
    spawn: { x: shop.roomX, z: 2, rot: 0, yaw: 0 },
    exit: { x: shop.roomX, z: 4.3, radius: 1.5 }
  })),
  ...catalogRooms.map(room => ({
    id: room.id, name: room.name, discoveryId: room.id + '-interno',
    exterior: { x: 950, z: 855 }, indoorOnly: true,
    room: { x: room.x, z: 0, w: 18, d: 14, h: 4.2 },
    spawn: { x: room.x, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: room.x, z: 6, radius: 1.7 }
  })),
  ...shopRooms.map(({ id, name, discoveryId, x, z, roomX }) => ({
    id, name: { it: name, en: name }, discoveryId, exterior: { x, z },
    room: { x: roomX, z: 0, w: 18, d: 14, h: 4 },
    spawn: { x: roomX, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: roomX, z: 6, radius: 1.7 },
    isBar: id !== 'giacomazzi'
  })),
  {
    id: 'arcade',
    name: { it: 'Sala giochi anni ’80', en: 'Eighties Arcade' },
    discoveryId: 'arcade-interno',
    exterior: { x: -55, z: 101 },
    room: { x: 5600, z: 0, w: 14, d: 10, h: 3.8 },
    spawn: { x: 5600, z: 2, rot: 0, yaw: 0 },
    exit: { x: 5600, z: 4.3, radius: 1.5 }
  },
  {
    id: 'casa',
    name: { it: 'Casa tua', en: 'Your home' },
    discoveryId: 'casa-interno',
    exterior: { x: -300, z: 8 },
    room: { x: 5504, z: 0, w: 20, d: 10, h: 3.6 },
    spawn: { x: 5500, z: 2, rot: 0, yaw: 0 },
    exit: { x: 5500, z: 4.3, radius: 1.5 }
  },
  {
    id: 'museo',
    name: { it: 'Museo Musini', en: 'Musini Museum' },
    discoveryId: 'museo-interno',
    exterior: { x: 370, z: 185 },
    room: { x: 4000, z: 0, w: 22, d: 14, h: 4.4 },
    spawn: { x: 4000, z: 2.5, rot: 0, yaw: 0 },
    exit: { x: 4000, z: 6.1, radius: 1.8 }
  },
  {
    id: 'centro',
    name: { it: 'Centro Commerciale', en: 'Shopping Centre' },
    discoveryId: 'centro-interno',
    exterior: { x: 950, z: 855 },
    room: { x: 4100, z: 0, w: 34, d: 22, h: 5.2 },
    spawn: { x: 4100, z: 7.0, rot: 0, yaw: 0 },
    exit: { x: 4100, z: 10.2, radius: 2.0 }
  },
  {
    id: 'stazione',
    name: { it: 'Stazione di Fidenza', en: 'Fidenza Station' },
    discoveryId: 'stazione-interno',
    exterior: { x: 172.1, z: -116.2 },
    room: { x: 4200, z: 0, w: 30, d: 16, h: 4.6 },
    spawn: { x: 4200, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: 4200, z: 7.3, radius: 1.8 },
    isBar: true
  },
  {
    id: 'pala',
    name: { it: 'PalaPratizzoli', en: 'PalaPratizzoli' },
    discoveryId: 'pala-interno',
    exterior: { x: -492, z: 1306 },
    room: { x: 4300, z: 0, w: 30, d: 20, h: 7.0 },
    spawn: { x: 4300, z: 6.2, rot: 0, yaw: 0 },
    exit: { x: 4300, z: 9.3, radius: 1.9 }
  },
  {
    id: 'piscina',
    name: { it: 'Piscina coperta', en: 'Indoor Swimming Pool' },
    discoveryId: 'piscina-interno',
    exterior: { x: -478, z: 1292 },
    room: { x: 4400, z: 0, w: 28, d: 18, h: 6.0 },
    spawn: { x: 4400, z: 5.8, rot: 0, yaw: 0 },
    exit: { x: 4400, z: 8.2, radius: 1.8 }
  },
  {
    id: 'teatro',
    name: { it: 'Teatro Girolamo Magnani', en: 'Teatro Girolamo Magnani' },
    discoveryId: 'teatro-interno',
    exterior: { x: -71.8, z: 86.6 },
    room: { x: 4500, z: 0, w: 26, d: 22, h: 8.0 },
    spawn: { x: 4500, z: 7.8, rot: 0, yaw: 0 },
    exit: { x: 4500, z: 10.2, radius: 1.9 }
  },
  {
    id: 'comunale',
    name: { it: 'Palazzo Comunale', en: 'Town Hall' },
    discoveryId: 'comunale-interno',
    exterior: { x: -18.7, z: 43.8 },
    room: { x: 4600, z: 0, w: 30, d: 22, h: 6.4 },
    spawn: { x: 4600, z: 7.6, rot: 0, yaw: 0 },
    exit: { x: 4600, z: 10.0, radius: 1.9 }
  },
  {
    id: 'taverna',
    name: { it: 'Taverna del Pellegrino', en: 'Pilgrim Tavern' },
    discoveryId: 'taverna-interno',
    exterior: { x: 74, z: 104 },
    room: { x: 4700, z: 0, w: 24, d: 18, h: 4.4 },
    spawn: { x: 4700, z: 5.9, rot: 0, yaw: 0 },
    exit: { x: 4700, z: 8.2, radius: 1.8 },
    isBar: true
  },
  {
    id: 'bar',
    name: { it: 'Bar Diana', en: 'Bar Diana' },
    discoveryId: 'bar-interno',
    exterior: { x: 38.7, z: 177 },
    room: { x: 4800, z: 0, w: 18, d: 14, h: 3.6 },
    spawn: { x: 4800, z: 3.6, rot: 0, yaw: 0 },
    exit: { x: 4800, z: 6.0, radius: 1.7 },
    isBar: true
  },
  {
    id: 'duomo',
    name: { it: 'Duomo di San Donnino', en: 'Cathedral of San Donnino' },
    discoveryId: 'duomo-interno',
    exterior: { x: -295.5, z: 2.0 },
    room: { x: 4900, z: 0, w: 23, d: 56, h: 25 },
    spawn: { x: 4900, z: 24, rot: 0, yaw: 0 },
    exit: { x: 4900, z: 26, radius: 1.7 }
  },
  {
    id: 'cripta',
    name: { it: 'Cripta di San Donnino', en: 'Crypt of San Donnino' },
    discoveryId: 'cripta-interno',
    exterior: { x: -295.5, z: 2 }, indoorOnly: true,
    room: { x: 12000, z: 0, w: 11.5, d: 24, h: 3.8 },
    spawn: { x: 12000, z: 8.5, rot: 0, yaw: 0 },
    exit: { x: 12000, z: 10.5, radius: 1.2 }
  },
  {
    id: 'granmadre',
    name: { it: 'Santuario della Gran Madre', en: 'Sanctuary of the Great Mother' },
    discoveryId: 'granmadre-interno',
    exterior: { x: 420.0, z: 120.2 },
    room: { x: 5000, z: 0, w: 22, d: 28, h: 9.8 },
    spawn: { x: 5000, z: 10.2, rot: 0, yaw: 0 },
    exit: { x: 5000, z: 12.8, radius: 2.0 }
  },
  {
    id: 'sanpietro',
    name: { it: 'Chiesa di San Pietro', en: 'Church of San Pietro' },
    discoveryId: 'sanpietro-interno',
    exterior: { x: -255.6, z: 188.2 },
    room: { x: 5100, z: 0, w: 20, d: 22, h: 7.8 },
    spawn: { x: 5100, z: 7.6, rot: 0, yaw: 0 },
    exit: { x: 5100, z: 9.8, radius: 1.9 }
  },
  {
    id: 'caffenuovo',
    name: { it: 'Caffè Nuovo', en: 'Caffè Nuovo' },
    discoveryId: 'caffenuovo-interno',
    exterior: { x: -32.8, z: 26.8 },
    room: { x: 5200, z: 0, w: 18, d: 14, h: 4.0 },
    spawn: { x: 5200, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: 5200, z: 6.0, radius: 1.7 },
    isBar: true
  },
  {
    id: 'madeleine',
    name: { it: 'Caffè Pasticceria Madeleine', en: 'Madeleine Patisserie Café' },
    discoveryId: 'madeleine-interno',
    exterior: { x: 139.5, z: 72.7 },
    room: { x: 5300, z: 0, w: 18, d: 14, h: 3.8 },
    spawn: { x: 5300, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: 5300, z: 6.0, radius: 1.7 },
    isBar: true
  },
  {
    id: 'barcavour',
    name: { it: 'Bar Cavour', en: 'Bar Cavour' },
    discoveryId: 'barcavour-interno',
    exterior: { x: -96.5, z: -24.1 },
    room: { x: 5400, z: 0, w: 18, d: 14, h: 3.8 },
    spawn: { x: 5400, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: 5400, z: 6.0, radius: 1.7 },
    isBar: true
  },
  ...SQUARE_BARS.map((bar): InteriorSpec => ({
    id: bar.id,
    name: bar.name,
    discoveryId: bar.id + '-interno',
    exterior: squareBarDoor(bar),
    room: { x: bar.roomX, z: 0, w: 18, d: 14, h: 3.8 },
    spawn: { x: bar.roomX, z: 3.8, rot: 0, yaw: 0 },
    exit: { x: bar.roomX, z: 6.0, radius: 1.7 },
    isBar: true
  }))
];

export const INTERIOR_BY_ID = new Map(INTERIORS.map((interior) => [interior.id, interior]));

export const INTERIOR_ACTIVITIES: InteriorActivitySpec[] = [
  {
    id: 'salone-stile', interiorId: 'salone', kind: 'salon-service', x: 9200, z: -1.4, radius: 1.5,
    prompt: { it: 'Scegli un taglio dal parrucchiere', en: 'Choose a hairstyle at the salon' },
    feedback: { it: 'Salone Gelsomino', en: 'Gelsomino Salon' }
  },
  {
    id: 'boutique-stile', interiorId: 'boutique', kind: 'clothing-service', x: 9300, z: -1.4, radius: 1.5,
    prompt: { it: 'Prova gli abiti in boutique', en: 'Try on clothes in the boutique' },
    feedback: { it: 'L’Armadio del Borgo', en: 'The Borgo Wardrobe' }
  },
  {
    id: 'catalog-directory', interiorId: 'centro', kind: 'directory',
    x: 4100, z: -1.65, radius: 1.1,
    prompt: { it: 'Consulta l’indice dei locali', en: 'Browse the interior directory' },
    feedback: { it: 'Indice dei locali', en: 'Interior directory' }
  },
  ...catalogRooms.map((room): InteriorActivitySpec => ({
    id: catalogActivityId(room.id), interiorId: room.id, kind: 'catalog',
    x: room.x, z: -1.75, radius: 1.25, prompt: room.action,
    feedback: room.story[room.story.length - 1]
  })),
  ...shopRooms.map((shop): InteriorActivitySpec => ({
    id: 'tasting-' + shop.id, interiorId: shop.id, kind: 'tasting',
    x: shop.roomX, z: -2.7, radius: 2.4, grantsBoost: true,
    prompt: { it: shop.order[0], en: shop.order[1] },
    feedback: { it: shop.flavor[0] + ' · Passo veloce per 60 s', en: shop.flavor[1] + ' · Speed boost for 60 s' }
  })),
  ...cabinets.map((cabinet, index): InteriorActivitySpec => ({
    id: cabinet.id, interiorId: 'arcade', kind: 'arcade',
    x: 5600 + (index - 1) * 3.3, z: -2.05, radius: 1.45,
    prompt: cabinet.name, feedback: cabinet.hint
  })),
  ...([
    ['wardrobe', -4.25, 2.5, 'Apri l’armadio', 'Open wardrobe'],
    ['library', -2.7, 3.25, 'Sfoglia la libreria', 'Browse the bookshelf'],
    ['balcony', -4.65, 0, 'Esci sul balcone', 'Step onto the balcony'],
    ['calendar', 4.65, -2, 'Consulta il calendario', 'Check the calendar'],
    ['pet', 2.65, 2.6, 'La cesta di Rame', 'Copper’s basket'],
    ['garage', 8, 1.2, 'Apri il garage', 'Open garage']
  ] as const).map(([name, x, z, it, en]): InteriorActivitySpec => ({
    id: 'home-' + name, interiorId: 'casa', kind: 'home', x: 5500+x, z,
    radius: 1.18, prompt: {it,en}, feedback: {it,en}
  })),
  {
    id: 'home-rug', interiorId: 'casa', kind: 'home', x: 5500, z: 0.3, radius: 1.15,
    prompt: { it: 'Arreda casa', en: 'Furnish your home' },
    feedback: { it: 'Hai cambiato il tappeto.', en: 'You changed the rug.' }
  },
  {
    id: 'home-bed', interiorId: 'casa', kind: 'home', x: 5497, z: -1, radius: 1.5,
    prompt: { it: 'Scegli quando svegliarti', en: 'Choose a wake-up time' },
    feedback: { it: 'È mattina. Il borgo si sveglia.', en: 'Morning. The town is waking up.' }
  },
  {
    id: 'home-radio', interiorId: 'casa', kind: 'home', x: 5503, z: -1, radius: 1.5,
    prompt: { it: 'Accendi o spegni Radio Borgo FM', en: 'Toggle Radio Borgo FM' },
    feedback: { it: 'Radio Borgo FM', en: 'Radio Borgo FM' }
  },
  {
    id: 'home-album', interiorId: 'casa', kind: 'home', x: 5500, z: -3, radius: 1.5,
    prompt: { it: 'Apri il diario dei ricordi', en: 'Open your memory journal' },
    feedback: { it: 'I tuoi ricordi', en: 'Your memories' }
  },
  {
    id: 'tasting-caffenuovo',
    interiorId: 'caffenuovo',
    kind: 'tasting',
    x: 5200,
    z: -3.0,
    radius: 3.0,
    grantsBoost: true,
    prompt: { it: 'Ordina un espresso al Caffè Nuovo', en: 'Order an espresso at Caffè Nuovo' },
    feedback: {
      it: 'Espresso fumante dal 1949! Passo più svelto per 60 secondi.',
      en: 'Steaming espresso since 1949! Faster stride for 60 seconds.'
    },
    tip: {
      it: 'Il barista racconta: «Dal porticato qui davanti vedi insieme l’Obelisco e le bifore del Palazzo Comunale.»',
      en: 'The barista says: “From the portico right outside you can frame both the Obelisk and the Town Hall bifore.”'
    }
  },
  {
    id: 'tasting-madeleine',
    interiorId: 'madeleine',
    kind: 'tasting',
    x: 5300,
    z: -3.0,
    radius: 3.0,
    grantsBoost: true,
    prompt: { it: 'Gusta brioche calda e cappuccino', en: 'Enjoy warm brioche & cappuccino' },
    feedback: {
      it: 'Brioche alla crema appena sfornata! Carica di caffè attiva.',
      en: 'Fresh custard brioche right out of the oven! Coffee boost active.'
    },
    tip: {
      it: 'La pasticcera sorride: «Scendendo lungo Via Berenini arrivi dritto al Museo Musini e alla Gran Madre.»',
      en: 'The pastry chef smiles: “Head east along Via Berenini to reach the Musini Museum and the Gran Madre.”'
    }
  },
  {
    id: 'tasting-barcavour',
    interiorId: 'barcavour',
    kind: 'tasting',
    x: 5400,
    z: -3.0,
    radius: 3.0,
    grantsBoost: true,
    prompt: { it: 'Ordina un aperitivo al Bar Cavour', en: 'Order an aperitivo at Bar Cavour' },
    feedback: {
      it: 'Spritz fidentino con scaglie di Parmigiano! Energia extra per 60s.',
      en: 'Fidenza spritz with Parmigiano flakes! Extra energy for 60s.'
    },
    tip: {
      it: 'Al bancone si dice: «Segui Via Cavour verso ovest e passi proprio sotto l’arco della Porta di San Donnino.»',
      en: 'Word at the bar: “Walk west down Via Cavour and pass right under the Gothic arch of Porta San Donnino.”'
    }
  },
  ...SQUARE_BARS.map((bar): InteriorActivitySpec => ({
    id: 'tasting-' + bar.id,
    interiorId: bar.id,
    kind: 'tasting',
    x: bar.roomX,
    z: -3.0,
    radius: 3.0,
    grantsBoost: true,
    prompt: bar.order,
    feedback: {
      it: bar.flavor.it + ' · Passo veloce per 60 s',
      en: bar.flavor.en + ' · Speed boost for 60 s'
    },
    tip: bar.tip
  })),
  {
    id: 'tasting-diana',
    interiorId: 'bar',
    kind: 'tasting',
    x: 4800,
    z: -3.0,
    radius: 3.0,
    grantsBoost: true,
    prompt: { it: 'Ordina un caffè macchiato al Bar Diana', en: 'Order a macchiato at Bar Diana' },
    feedback: {
      it: 'Macchiato perfetto al Bar Diana! Passo leggero per 60 secondi.',
      en: 'Perfect macchiato at Bar Diana! Light feet for 60 seconds.'
    },
    tip: {
      it: '«Sapevi che puoi avviare il Giro del Centro da Piazza Garibaldi o viaggiare veloce dalla mappa?»',
      en: '“Did you know you can start the Centre Circuit from Piazza Garibaldi or fast-travel from the map?”'
    }
  },
  {
    id: 'tasting-taverna',
    interiorId: 'taverna',
    kind: 'tasting',
    x: 4707.2,
    z: 0.8,
    radius: 3.0,
    grantsBoost: true,
    prompt: { it: 'Assaggia anolini in brodo e Lambrusco', en: 'Taste anolini in broth & Lambrusco' },
    feedback: {
      it: 'Anolini fidentini fumanti davanti al camino! Forza del pellegrino attiva.',
      en: 'Steaming Fidenza anolini by the hearth! Pilgrim vigour active.'
    },
    tip: {
      it: 'L’oste indica il camino: «Ogni pellegrino della Via Francigena si scalda qui prima del Duomo.»',
      en: 'The innkeeper nods at the fire: “Every Via Francigena pilgrim warms up here before the Cathedral.”'
    }
  },
  {
    id: 'tasting-stazione',
    interiorId: 'stazione',
    kind: 'tasting',
    x: 4208.5,
    z: -2.0,
    radius: 3.0,
    grantsBoost: true,
    prompt: { it: 'Prendi un caffè al Bar dei Viaggiatori', en: 'Grab a coffee at the Travellers’ Bar' },
    feedback: {
      it: 'Caffè al volo prima del regionale! Carica di caffè attiva.',
      en: 'Quick espresso before the regional train! Coffee boost active.'
    }
  },
  {
    id: 'tasting-centro',
    interiorId: 'centro',
    kind: 'tasting',
    x: 4100,
    z: -7.8,
    radius: 2.8,
    grantsBoost: true,
    prompt: { it: 'Prendi un gelato artigianale', en: 'Order an artisan gelato' },
    feedback: {
      it: 'Coppetta crema e nocciola! Passo sprint per 60 secondi.',
      en: 'Custard and hazelnut gelato! Sprint boost for 60 seconds.'
    }
  },
  { id: 'donnino-inizio', interiorId: 'duomo', kind: 'donnino', x: 4893.2, z: 20, radius: 1.7,
    prompt: { it: 'Segui la storia di San Donnino', en: 'Follow the story of Saint Donnino' },
    feedback: { it: 'Inizia il percorso della memoria.', en: 'Begin the memory trail.' } },
  { id: 'donnino-rilievo', interiorId: 'duomo', kind: 'donnino', x: 4908.8, z: 8, radius: 1.7,
    prompt: { it: 'Leggi i rilievi della facciata', en: 'Read the façade reliefs' },
    feedback: { it: 'Osserva il racconto scolpito.', en: 'Explore the carved story.' } },
  { id: 'donnino-urna', interiorId: 'cripta', kind: 'donnino', x: 12000, z: -6.7, radius: 1.5,
    prompt: { it: 'Osserva l’altare della cripta', en: 'Observe the crypt altar' },
    feedback: { it: 'Scopri la memoria delle reliquie.', en: 'Discover the memory of the relics.' } },
  { id: 'donnino-fine', interiorId: 'duomo', kind: 'donnino', x: 4900, z: -14, radius: 1.7,
    prompt: { it: 'Concludi il percorso di San Donnino', en: 'Complete the Saint Donnino trail' },
    feedback: { it: 'Scegli una memoria del viaggio.', en: 'Choose a memory of the journey.' } },
  { id: 'duomo-cripta', interiorId: 'duomo', kind: 'cathedral-link', x: 4908.1, z: -13.5, radius: 1.7,
    prompt: { it: 'Scendi nella cripta', en: 'Enter the crypt' },
    feedback: { it: 'Cripta', en: 'Crypt' } },
  { id: 'duomo-cripta-sinistra', interiorId: 'duomo', kind: 'cathedral-link', x: 4891.9, z: -13.5, radius: 1.7,
    prompt: { it: 'Scendi nella cripta', en: 'Enter the crypt' },
    feedback: { it: 'Cripta', en: 'Crypt' } },
  {
    id: 'duomo-candle',
    interiorId: 'duomo',
    kind: 'candle',
    x: 4893.5,
    z: 2.5,
    radius: 2.8,
    prompt: { it: 'Accendi una candela a San Donnino', en: 'Light a candle to San Donnino' },
    feedback: {
      it: 'Una fiammella calda si aggiunge alle altre nella navata romanica.',
      en: 'A warm flame joins the others in the Romanesque aisle.'
    }
  },
  {
    id: 'duomo-organ',
    interiorId: 'duomo',
    kind: 'organ',
    x: 4900,
    z: -9.8,
    radius: 3.2,
    prompt: { it: 'Ascolta l’organo della Cattedrale', en: 'Play the Cathedral pipe organ' },
    feedback: {
      it: 'Un accordo solenne risuona tra gli archi di Benedetto Antelami.',
      en: 'A solemn chord resonates beneath Benedetto Antelami’s arches.'
    }
  },
  {
    id: 'granmadre-candle',
    interiorId: 'granmadre',
    kind: 'candle',
    x: 5000,
    z: -7.6,
    radius: 3.0,
    prompt: { it: 'Accendi un cero sotto la cupola', en: 'Light a candle beneath the dome' },
    feedback: {
      it: 'La luce scende dall’alto tiburio barocco sul marmo del presbiterio.',
      en: 'Light pours down from the Baroque dome drum onto the marble sanctuary.'
    }
  },
  {
    id: 'sanpietro-candle',
    interiorId: 'sanpietro',
    kind: 'candle',
    x: 5100,
    z: -5.6,
    radius: 2.8,
    prompt: { it: 'Ammira l’altare barocco di San Pietro', en: 'Admire San Pietro’s Baroque altar' },
    feedback: {
      it: 'Stucchi dorati e silenzio raccolto nel cuore antico del borgo.',
      en: 'Gilded stucco and quiet stillness in the historic quarter.'
    }
  },
  {
    id: 'teatro-piano',
    interiorId: 'teatro',
    kind: 'piano',
    x: 4505,
    z: -3,
    radius: 1.7,
    prompt: { it: 'Suona il pianoforte', en: 'Play the piano' },
    feedback: { it: 'Una melodia al Magnani', en: 'A melody at the Magnani' }
  },
  {
    id: 'teatro-overture',
    interiorId: 'teatro',
    kind: 'overture',
    x: 4500,
    z: -4.6,
    radius: 3.0,
    prompt: { it: 'Suona il segnale d’ouverture', en: 'Cue the Verdi overture' },
    feedback: {
      it: 'Il sipario di velluto rosso vibra sulle note dell’ouverture verdiana!',
      en: 'The red velvet curtain shimmers to the notes of a Verdi overture!'
    }
  },
  {
    id: 'comunale-guestbook',
    interiorId: 'comunale',
    kind: 'guestbook',
    x: 4600,
    z: -4.3,
    radius: 3.0,
    prompt: { it: 'Firma il registro civico di Fidenza', en: 'Sign Fidenza’s civic guestbook' },
    feedback: {
      it: 'Hai lasciato la tua firma nell’albo d’onore del Palazzo Comunale!',
      en: 'You signed the honour roll of Fidenza’s Town Hall!'
    }
  },
  {
    id: 'museo-exhibit',
    interiorId: 'museo',
    kind: 'exhibit',
    x: 4000,
    z: -0.4,
    radius: 2.8,
    prompt: { it: 'Esamina i cimeli del Risorgimento', en: 'Inspect Risorgimento relics' },
    feedback: {
      it: 'Lettere garibaldine e stampe dell’Ottocento fidentino raccontano la città.',
      en: 'Garibaldi-era letters and 19th-century Fidenza prints tell the town’s story.'
    }
  },
  {
    id:'piscina-swim',interiorId:'piscina',kind:'swim',
    x:4400,z:4.7,radius:1.75,
    prompt:{it:'Nuota una vasca',en:'Swim a length'},
    feedback:{it:'Una vasca, dieci bracciate!',en:'One length, ten strokes!'}
  },
  {
    id: 'pala-hoop',
    interiorId: 'pala',
    kind: 'hoop',
    x: 4300,
    z: -1.5,
    radius: 3.2,
    prompt: { it: 'Tira da tre punti!', en: 'Shoot a three-pointer!' },
    feedback: {
      it: 'Ciuff! Canestro perfetto al PalaPratizzoli tra gli applausi!',
      en: 'Swish! Clean three-pointer at PalaPratizzoli to local cheers!'
    }
  }
];

export const BAR_TASTING_IDS = INTERIOR_ACTIVITIES.filter((a) => a.kind === 'tasting').map((a) => a.id);

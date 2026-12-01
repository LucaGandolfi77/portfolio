/**
 * Words for the places marked in the Blender scene (empties named poi_<id>).
 * `y` lifts the pin above the roof; `main` places stay labelled from afar;
 * `from` is the compass bearing (0 = north, 90 = east) the camera looks from
 * when flying there, so façades are seen from the front.
 */
export const CATEGORY = {
  church: { label: 'Chiesa', icon: '⛪' },
  square: { label: 'Piazza', icon: '◻️' },
  monument: { label: 'Monumento', icon: '🏛️' },
  theatre: { label: 'Teatro', icon: '🎭' },
  civic: { label: 'Edificio pubblico', icon: '🏛️' },
  museum: { label: 'Museo', icon: '🖼️' },
  station: { label: 'Stazione', icon: '🚉' },
  nature: { label: 'Natura', icon: '🌿' },
  park: { label: 'Parco', icon: '🌳' },
  service: { label: 'Servizi', icon: '➕' },
  shop: { label: 'Negozio', icon: '🛍️' },
  food: { label: 'Mangiare e bere', icon: '🍽️' },
  hotel: { label: 'Dormire', icon: '🛏️' },
  school: { label: 'Scuola', icon: '🎓' },
  culture: { label: 'Cultura', icon: '🎭' },
  sport: { label: 'Sport', icon: '⚽' },
  district: { label: 'Quartiere', icon: '🏘️' },
};

/** The filters of the map and of the list. */
export const GROUPS = [
  { id: 'vedere', label: 'Da vedere', cats: ['church', 'square', 'monument', 'theatre', 'civic', 'museum', 'station', 'nature', 'park', 'culture', 'district'] },
  { id: 'negozi', label: 'Negozi', cats: ['shop'] },
  { id: 'mangiare', label: 'Mangiare e bere', cats: ['food'] },
  { id: 'servizi', label: 'Servizi', cats: ['service', 'school', 'hotel', 'sport'] },
  { id: 'tutti', label: 'Tutto', cats: null },
];

/** OpenStreetMap kinds (shop=*, amenity=*, …) in Italian. */
export const KIND = {
  supermarket: 'Supermercato', convenience: 'Alimentari', bakery: 'Panificio', pastry: 'Pasticceria', butcher: 'Macelleria',
  greengrocer: 'Frutta e verdura', deli: 'Gastronomia', cheese: 'Formaggi', wine: 'Enoteca', alcohol: 'Vini e liquori',
  beverages: 'Bevande', coffee: 'Caffè e torrefazione', confectionery: 'Dolciumi', seafood: 'Pescheria', frozen_food: 'Surgelati',
  clothes: 'Abbigliamento', shoes: 'Calzature', bag: 'Borse e pelletteria', jewelry: 'Gioielleria', watches: 'Orologi',
  boutique: 'Boutique', fashion_accessories: 'Accessori moda', fabric: 'Tessuti', tailor: 'Sartoria',
  hairdresser: 'Parrucchiere', beauty: 'Centro estetico', cosmetics: 'Cosmetici', perfumery: 'Profumeria', chemist: 'Drogheria',
  optician: 'Ottica', hearing_aids: 'Apparecchi acustici', medical_supply: 'Articoli sanitari', massage: 'Massaggi', tattoo: 'Tatuaggi',
  florist: 'Fiorista', garden_centre: 'Garden center', books: 'Libreria', newsagent: 'Edicola', kiosk: 'Chiosco',
  stationery: 'Cartoleria', copyshop: 'Copisteria', photo: 'Fotografo', music: 'Musica', musical_instrument: 'Strumenti musicali',
  tobacco: 'Tabaccheria', 'e-cigarette': 'Sigarette elettroniche', lottery: 'Lotterie', gift: 'Regali', toys: 'Giocattoli',
  mobile_phone: 'Telefonia', electronics: 'Elettronica', computer: 'Informatica', appliance: 'Elettrodomestici',
  hardware: 'Ferramenta', doityourself: 'Fai da te', paint: 'Colori e vernici', furniture: 'Arredamento',
  interior_decoration: 'Arredo casa', kitchen: 'Cucine', bed: 'Materassi', houseware: 'Casalinghi', lighting: 'Illuminazione',
  car: 'Auto', car_repair: 'Officina', car_parts: 'Ricambi auto', tyres: 'Gommista', motorcycle: 'Moto', bicycle: 'Biciclette',
  pet: 'Animali', sports: 'Articoli sportivi', outdoor: 'Outdoor', travel_agency: 'Agenzia viaggi', laundry: 'Lavanderia',
  dry_cleaning: 'Tintoria', mall: 'Centro commerciale', department_store: 'Grande magazzino', variety_store: 'Bazar',
  second_hand: 'Usato', charity: 'Mercatino solidale', funeral_directors: 'Onoranze funebri', estate_agent: 'Agenzia immobiliare',
  insurance: 'Assicurazioni', trade: 'Ingrosso', agrarian: 'Prodotti agricoli', farm: 'Vendita diretta', erotic: 'Negozio',
  restaurant: 'Ristorante', cafe: 'Caffè', bar: 'Bar', pub: 'Pub', fast_food: 'Cibo veloce', ice_cream: 'Gelateria',
  pharmacy: 'Farmacia', bank: 'Banca', post_office: 'Ufficio postale', fuel: 'Distributore', clinic: 'Ambulatorio',
  hospital: 'Ospedale', police: 'Polizia', fire_station: 'Vigili del fuoco', townhall: 'Municipio', library: 'Biblioteca',
  marketplace: 'Mercato', cinema: 'Cinema', theatre: 'Teatro', arts_centre: 'Centro d’arte', community_centre: 'Centro civico',
  school: 'Scuola', university: 'Università', place_of_worship: 'Luogo di culto', hotel: 'Hotel', guest_house: 'B&B e affittacamere',
  museum: 'Museo', attraction: 'Attrazione', artwork: 'Opera d’arte', viewpoint: 'Panorama', information: 'Informazioni',
  gallery: 'Galleria', memorial: 'Monumento commemorativo', monument: 'Monumento', wayside_shrine: 'Edicola votiva',
  wayside_cross: 'Croce votiva', castle: 'Castello', ruins: 'Rovine', building: 'Edificio storico', church: 'Chiesa storica',
  archaeological_site: 'Sito archeologico', park: 'Parco', sports_centre: 'Centro sportivo', stadium: 'Stadio',
  swimming_pool: 'Piscina', suburb: 'Quartiere', quarter: 'Quartiere', neighbourhood: 'Zona', hamlet: 'Frazione', village: 'Frazione',
};

const DAYS = { Mo: 'lun', Tu: 'mar', We: 'mer', Th: 'gio', Fr: 'ven', Sa: 'sab', Su: 'dom', PH: 'festivi', off: 'chiuso' };
/** OSM opening_hours, made readable: "Mo-Fr 08:00-19:30; Sa 09:00-12:30" → "lun-ven 08:00-19:30 · sab 09:00-12:30". */
export const hours = (s) => s.replace(/\b(Mo|Tu|We|Th|Fr|Sa|Su|PH|off)\b/g, (d) => DAYS[d]).replace(/\s*;\s*/g, ' · ');

export const PLACES = {
  duomo: {
    y: 34, main: true, from: 255,
    text: 'La cattedrale romanica dedicata a San Donnino, il martire da cui la città prese il nome di Borgo San Donnino. La facciata, con i portali e le sculture della scuola di Benedetto Antelami, è una tappa storica della Via Francigena.',
  },
  'piazza-duomo': { y: 4, text: 'La piazza davanti alla facciata del Duomo, dove arrivavano i pellegrini della Via Francigena.' },
  porta: {
    y: 22, main: true, from: 320,
    text: 'L’ultima porta rimasta delle mura medievali. La torre in mattoni con i merli segna ancora uno degli ingressi al centro storico.',
  },
  ponte: { y: 4, text: 'I resti del ponte romano che attraversava lo Stirone, a pochi passi dalla Porta di San Donnino.' },
  teatro: {
    y: 24, main: true, from: 70,
    text: 'Il teatro della città, intitolato a Girolamo Magnani, scenografo nato a Borgo San Donnino nell’Ottocento.',
  },
  comunale: {
    y: 22, main: true,
    text: 'Il Palazzo Comunale, sede del Comune, affacciato su Piazza Garibaldi nel cuore del centro storico.',
  },
  granmadre: { y: 30, main: true, text: 'Il Santuario della Gran Madre di Dio, uno dei luoghi di culto più grandi della città.' },
  sanpietro: { y: 20, text: 'Una delle chiese del centro storico, a sud del Duomo.' },
  musini: { y: 14, text: 'Il museo dedicato al Risorgimento e a Luigi Musini, garibaldino nato a Borgo San Donnino.' },
  stazione: { y: 20, main: true, text: 'La stazione sulla linea Milano–Bologna, nodo anche per Salsomaggiore, Cremona e Fornovo.' },
  stirone: { y: 6, main: true, text: 'Il torrente a ovest della città, che dà il nome al Parco regionale dello Stirone e del Piacenziano.' },
  obelisco: { y: 14, text: 'L’obelisco nella zona di Piazza Garibaldi.' },
  'piazza-garibaldi': { y: 4, main: true, text: 'La piazza principale, con il Palazzo Comunale: il salotto della città.' },
  'piazza-verdi': { y: 4, text: 'La piazza dedicata a Giuseppe Verdi, vicino al Teatro Magnani.' },
  'piazza-matteotti': { y: 4, text: 'Una delle piazze del centro, a sud di Piazza Garibaldi.' },
  'piazza-repubblica': { y: 4, text: 'La piazza davanti alla stazione.' },
  'chiesa-santa-maria': { y: 20, text: 'La chiesa di Santa Maria Annunziata, nel centro storico.' },
  'chiesa-san-paolo': { y: 18, text: 'La chiesa di San Paolo, nei quartieri a sud-ovest.' },
  'chiesa-sant-antonio': { y: 14, text: 'La chiesa di Sant’Antonio Abate, a ovest del centro.' },
  'parco-vittorio-veneto': { y: 8, main: true, text: 'Il Parco Vittorio Veneto, il verde a sud del centro.' },
  'parco-della-pace': { y: 8, text: 'Il Parco della Pace, nei quartieri a sud-est.' },
  'farmacia-cavour': { y: 12, text: 'Una farmacia nel centro storico.' },
};

/** Duplicates in the data: same spot as another place. */
export const HIDDEN = new Set(['comune-uffici']);

/* Miraggio Hotel — gli ospiti. Personaggi scritti, non persone reali.
   Gli id restano quelli della 0.1.0 (guest1 = Ugo, guest2 = Bibi) per la storia e i salvataggi.

   day: dove sta e cosa fa in ogni fase [mattina, pomeriggio, sera, notte] -> [stanza, posto]
   closedSpot: dove va quando la sua stanza è ancora chiusa
   likes: regali (love = +3, like = +1, nope = 0 e una battuta)
   emote: emote che lo rallegrano
*/
export const PHASES = ['mattina', 'pomeriggio', 'sera', 'notte'];

export const GUESTS = {
  lola: {
    name: 'Lola', role: 'receptionist', look: { skin: '#eab98a', hair: '#ff5d9e', hairStyle: 'curly', top: '#5b3bd6', pants: '#1f3b73', acc: 'none' },
    day: [['atrio', 'desk'], ['atrio', 'desk'], ['atrio', 'desk'], ['atrio', 'armchair']],
    likes: { love: ['quaderno', 'caffe'], like: ['fiore', 'cornetto'], nope: ['patatine'] },
    emote: ['wave', 'heart'], voice: 'ding'
  },
  pino: {
    name: 'Pino', role: 'ospite in attesa', look: { skin: '#f2c9a0', hair: '#7f8c8d', hairStyle: 'long', top: '#37474f', pants: '#37474f', acc: 'glasses' },
    day: [['atrio', 'sofa'], ['bar', 'table'], ['atrio', 'sofa'], ['atrio', 'sofa']],
    likes: { love: ['cuscino', 'caffe'], like: ['quaderno', 'cornetto'], nope: ['vinile'] },
    emote: ['wave'], voice: 'eh'
  },
  leo: {
    name: 'Leo', role: 'game master', look: { skin: '#ffd9b3', hair: '#2c3e50', hairStyle: 'short', top: '#3ddc97', pants: '#2c3e50', acc: 'headphones' },
    day: [['piazzale', 'bench'], ['sala_giochi', 'cabinet'], ['sala_giochi', 'table'], ['sala_giochi', 'cabinet']],
    likes: { love: ['patatine', 'spremuta'], like: ['vinile', 'caffe'], nope: ['fiore'] },
    emote: ['jump', 'clap'], voice: 'gg'
  },
  guest2: {
    name: 'Bibi', role: 'attrice senza pubblico', look: { skin: '#ffe0bd', hair: '#d9a441', hairStyle: 'puff', top: '#ff8f3c', pants: '#c2185b', acc: 'crown' },
    day: [['piscina', 'deck'], ['sala_giochi', 'corner'], ['discoteca', 'floor2'], ['bar', 'lounge']],
    likes: { love: ['fiore', 'bolle'], like: ['spremuta', 'vinile'], nope: ['quaderno'] },
    emote: ['clap', 'dance'], voice: 'sipario'
  },
  rigo: {
    name: 'Rigo', role: 'bagnino', look: { skin: '#c68b59', hair: '#2b1b0e', hairStyle: 'short', top: '#ff5d5d', pants: '#1f3b73', acc: 'cap' },
    day: [['piscina', 'water'], ['spiaggia', 'tower'], ['piscina', 'lounger'], ['bar', 'stool2']],
    likes: { love: ['spremuta', 'cornetto'], like: ['patatine', 'bolle'], nope: ['cuscino'] },
    emote: ['wave', 'jump'], voice: 'fischio'
  },
  max: {
    name: 'Max', role: 'dj', look: { skin: '#f2c9a0', hair: '#8e44ad', hairStyle: 'long', top: '#2c3e50', pants: '#7b2d8b', acc: 'headphones' },
    day: [['bar', 'stool2'], ['discoteca', 'booth'], ['discoteca', 'booth'], ['discoteca', 'floor']],
    likes: { love: ['vinile', 'caffe'], like: ['patatine', 'spremuta'], nope: ['quaderno'] },
    emote: ['dance', 'clap'], voice: 'drop'
  },
  nina: {
    name: 'Nina', role: 'giardiniera', look: { skin: '#ffe0bd', hair: '#ecf0f1', hairStyle: 'curly', top: '#7ed957', pants: '#0b7285', acc: 'none' },
    day: [['giardino', 'beds'], ['giardino', 'fountain'], ['giardino', 'beds'], ['terrazza', 'bench']], closedSpot: ['piazzale', 'bench'],
    likes: { love: ['fiore', 'quaderno'], like: ['spremuta', 'cornetto'], nope: ['patatine'] },
    emote: ['heart'], voice: 'shh'
  },
  guest1: {
    name: 'Ugo', role: 'il dormiglione del giardino', look: { skin: '#eab98a', hair: '#4a2a14', hairStyle: 'long', top: '#ffd166', pants: '#6d4c41', acc: 'none' },
    day: [['giardino', 'bench'], ['giardino', 'bench'], ['giardino', 'bench'], ['giardino', 'bench']],
    likes: { love: ['cuscino', 'cornetto'], like: ['pasta', 'caffe'], nope: ['bolle'] },
    emote: [], voice: 'zzz'
  },
  gigi: {
    name: 'Gigi', role: 'barman', look: { skin: '#c68b59', hair: '#4a2a14', hairStyle: 'long', top: '#ffffff', pants: '#1f3b73', acc: 'bowtie' },
    day: [['bar', 'counter'], ['bar', 'counter'], ['bar', 'counter'], ['bar', 'counter']],
    likes: { love: ['vinile', 'fiore'], like: ['quaderno', 'cornetto'], nope: ['spremuta'] },
    emote: ['wave', 'laugh'], voice: 'spritz'
  },
  stella: {
    name: 'Stella', role: 'astronoma', look: { skin: '#ffe0bd', hair: '#ecf0f1', hairStyle: 'curly', top: '#4a3f9e', pants: '#2a2a5e', acc: 'glasses' },
    day: [['bar', 'table2'], ['faro', 'rocks'], ['terrazza', 'scope'], ['terrazza', 'scope']], closedSpot: ['faro', 'bench'],
    likes: { love: ['quaderno', 'caffe'], like: ['cornetto', 'bolle'], nope: ['patatine'] },
    emote: ['wave'], voice: 'fascinante'
  },
  tino: {
    name: 'Tino', role: 'gabbiano capo', gull: true,
    day: [['terrazza', 'rail'], ['spiaggia', 'shore'], ['terrazza', 'rail'], ['terrazza', 'rail']], closedSpot: ['spiaggia', 'shore'],
    likes: { love: ['patatine', 'pasta'], like: ['cornetto', 'caffe'], nope: ['fiore'] },
    emote: ['jump'], voice: 'squaw'
  },
  sergio: {
    name: 'Sergio', role: 'chef', look: { skin: '#c68b59', hair: '#7f8c8d', hairStyle: 'short', top: '#ffffff', pants: '#37474f', acc: 'hat' },
    day: [['cucina', 'stove'], ['cucina', 'stove'], ['cucina', 'stove'], ['bar', 'stool']],
    closedDay: [['bar', 'table'], ['bar', 'stool'], ['bar', 'lounge'], ['bar', 'stool']],
    likes: { love: ['fiore', 'spremuta'], like: ['vinile', 'quaderno'], nope: ['pasta'] },
    emote: ['clap', 'heart'], voice: 'mammamia'
  }
};

export const GUEST_ORDER = ['lola', 'pino', 'leo', 'guest2', 'rigo', 'max', 'nina', 'guest1', 'gigi', 'stella', 'tino', 'sergio'];

/* Battute per i regali (indice per tipo). {nick} = nome del giocatore. */
export const GIFT_LINES = {
  love: {
    lola: '*ding* Annoto alla voce «giornate memorabili». Con la penna blu.',
    pino: 'Eh. Questo sì che si chiama aspettare bene.',
    leo: 'GG! Bonus raccolto, barra della felicità al massimo.',
    guest2: 'Sipario! Un regalo vero, davanti a tutti! Grazie, {nick}!',
    rigo: 'Fischio! Questo me lo porto pure in acqua. Scherzo. Forse.',
    max: 'Drop! Questo va dritto nella mia collezione segreta.',
    nina: 'Shh, ascolta… anche Mario dice grazie.',
    guest1: '…zzz… profuma di sogno buono… grazie… zzz…',
    gigi: 'Spritzettino! Questo lo metto dietro il bancone, accanto a Oliviero.',
    stella: 'Fascinante. Statisticamente sei il regalo migliore della settimana.',
    tino: 'SQUAW! Il gabbiano capo è commosso. Non dirlo a nessuno.',
    sergio: 'Mamma mia! Mi hai preso per il cuore, che è vicino allo stomaco!'
  },
  like: 'Che pensiero gentile, {nick}. Grazie davvero.',
  nope: 'Oh… grazie, {nick}. È il pensiero che conta. Davvero. Credo.'
};

/* Linee di memoria: dette una volta, quando l'ospite ricorda qualcosa che hai fatto. */
export const MEMORY_LINES = [
  { who: 'pino', mem: 'wish:pino_lampada', text: 'Eh. Da quando la lampada sta ferma, leggo pure il giornale. Di ieri. Ma lo leggo.' },
  { who: 'pino', mem: 'gift:cuscino', text: 'Il cuscino che mi hai portato l\'ho messo a destra. Così il posto vuoto sembra prenotato.' },
  { who: 'lola', mem: 'choice:c1_intro.0:0', text: '*ding* Ancora scettico sul Registro? Annoto: «sta cambiando idea». A matita.' },
  { who: 'leo', mem: 'wish:leo_cabinato', text: 'Space Blaster va che è una meraviglia. Mi hai sbloccato un pezzo di infanzia, GG.' },
  { who: 'guest2', mem: 'choice:c2_bibi.0:0', text: 'Cinquantatré. Me lo ripeto prima di ogni entrata in scena. Il numero cinquantatré sei tu.' },
  { who: 'rigo', mem: 'wish:rigo_luci', text: 'Di notte la piscina è un acquario di luce. E nessuno ha più paura del fondo. Fischio piano.' },
  { who: 'nina', mem: 'wish:nina_aiuole', text: 'Le aiuole ti salutano quando passi. Non è una metafora: si girano.' },
  { who: 'guest1', mem: 'gift:cuscino', text: '…zzz… cuscino… margherita… il sogno più comodo della mia vita… zzz…' },
  { who: 'gigi', mem: 'wish:gigi_giradischi', text: 'Il giradischi gira, Oliviero balla dentro il vasetto. Bar salvato, Spritzettino.' },
  { who: 'stella', mem: 'wish:stella_telescopio', text: 'Fascinante. Ho già riempito tre quaderni con quello che vedo dal telescopio che hai sistemato.' },
  { who: 'tino', mem: 'gift:patatine', text: 'Squaw. Quelle patatine… ci penso ancora. Le ho anche sognate. Erano croccanti anche nel sogno.' },
  { who: 'sergio', mem: 'choice:c4_sergio.0:2', text: 'Quel giorno hai detto che il sapore di casa è questo posto. Ci ho fatto un sugo. Si chiama come te.' },
  { who: 'max', mem: 'wish:max_palla', text: 'La palla a specchi gira e io non devo più spingerla col manico della scopa. Drop di gratitudine.' }
];

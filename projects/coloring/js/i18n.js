/**
 * i18n.js — English and Italian strings for Coloring Studio.
 */

const DICT = {
  en: {
    skip: 'Skip to content',
    kicker: 'Liquid glass · Blender studio · Offline',
    title: 'Coloring Studio',
    subtitle: 'Pick a drawing or upload a photo, then fill, paint and experiment. Everything stays on this device.',
    uploadPhoto: 'Upload photo',
    savePng: 'Save PNG',
    saved: 'Drawing saved',
    cleared: 'Canvas cleared',
    undo: 'Undo',
    redo: 'Redo',
    clear: 'Clear',
    toolsTitle: 'Tools',
    toolFill: 'Fill',
    toolBrush: 'Brush',
    toolRainbow: 'Rainbow',
    toolSpray: 'Spray',
    toolEraser: 'Eraser',
    sizeLabel: 'Brush size',
    toleranceLabel: 'Fill tolerance',
    photoModeTitle: 'Photo mode',
    photoColor: 'Color',
    photoGray: 'B&W',
    photoOutlines: 'Outlines',
    photoLoaded: 'Photo loaded — start coloring',
    photoType: 'Choose an image file (PNG, JPEG or WebP).',
    photoSize: 'This image is larger than 25 MB.',
    photoEmpty: 'The selected file is empty.',
    photoError: 'Could not load that image',
    colorsTitle: 'Colors',
    paletteLabel: 'Color palette',
    customColor: 'Custom color',
    recentColors: 'Recent colors',
    actionsTitle: 'Actions',
    templatesTitle: 'Drawings',
    templatesHint: '72 original line-art pages ready to color.',
    searchPlaceholder: 'Search drawings…',
    categoryLabel: 'Drawing category',
    randomTpl: 'Random',
    randomEmpty: 'No drawings match this filter',
    templateCount: '{n} drawings',
    templateCountOne: '1 drawing',
    noDrawings: 'No drawings found',
    favorites: 'Favorites',
    recent: 'Recent',
    categoryAll: 'All',
    categoryAnimals: 'Animals',
    categoryNature: 'Nature',
    categoryFood: 'Food',
    categoryVehicles: 'Vehicles',
    categoryOcean: 'Ocean',
    categoryFantasy: 'Fantasy',
    categorySpace: 'Space',
    categoryCelebrations: 'Celebrations',
    categoryPatterns: 'Patterns',
    categoryBuildings: 'Buildings',
    favoriteAdd: 'Add to favorites',
    favoriteRemove: 'Remove from favorites',
    favoriteOn: 'Added to favorites',
    favoriteOff: 'Removed from favorites',
    mandalaNew: 'New mandala generated',
    currentTemplate: 'Current page',
    photoLabel: 'Photo',
    canvasAlt: 'Coloring canvas',
    canvasHint: 'Fill closed areas with a click, or paint with brush, rainbow, spray and eraser.',
    stageLabel: 'Coloring workspace',
    sceneTitle: 'Blender glass studio',
    sceneAlt: 'Liquid-glass palette, paintbrush and pencil on a colorful art desk, modelled with Blender',
    sceneStateIdle: 'Ready',
    sceneStateActive: 'Painting…',
    sceneStateSaved: 'Saved',
    sceneStateError: 'Image error',
    dragRotate: 'Drag to rotate',
    shortcuts: 'Ctrl/⌘+Z undo · Ctrl/⌘+Shift+Z redo',
    privacyTitle: 'Local and private',
    privacyText: 'Drawings, colors and favorites stay in your browser. Photos are loaded locally and never uploaded.',
    footer: 'A Project Kit 2026 app · Art stays on-device',
    footerProjects: 'All projects',
    noscriptTitle: 'JavaScript is required',
    noscriptText: 'Coloring Studio needs JavaScript to draw and export your artwork.',
    errorGeneric: 'Something went wrong. Try again.',
    templateApplied: '{name} ready to color'
  },
  it: {
    skip: 'Vai al contenuto',
    kicker: 'Vetro liquido · Studio Blender · Offline',
    title: 'Coloring Studio',
    subtitle: 'Scegli un disegno o carica una foto, poi riempi, dipingi e sperimenta. Tutto resta su questo dispositivo.',
    uploadPhoto: 'Carica foto',
    savePng: 'Salva PNG',
    saved: 'Disegno salvato',
    cleared: 'Tela svuotata',
    undo: 'Annulla',
    redo: 'Ripeti',
    clear: 'Svuota',
    toolsTitle: 'Strumenti',
    toolFill: 'Riempimento',
    toolBrush: 'Pennello',
    toolRainbow: 'Arcobaleno',
    toolSpray: 'Spray',
    toolEraser: 'Gomma',
    sizeLabel: 'Dimensione pennello',
    toleranceLabel: 'Tolleranza riempimento',
    photoModeTitle: 'Modalità foto',
    photoColor: 'Colore',
    photoGray: 'B/N',
    photoOutlines: 'Contorni',
    photoLoaded: 'Foto caricata — inizia a colorare',
    photoType: 'Scegli un file immagine (PNG, JPEG o WebP).',
    photoSize: 'Questa immagine supera i 25 MB.',
    photoEmpty: 'Il file selezionato è vuoto.',
    photoError: 'Impossibile caricare questa immagine',
    colorsTitle: 'Colori',
    paletteLabel: 'Palette colori',
    customColor: 'Colore personalizzato',
    recentColors: 'Colori recenti',
    actionsTitle: 'Azioni',
    templatesTitle: 'Disegni',
    templatesHint: '72 disegni originali da colorare.',
    searchPlaceholder: 'Cerca disegni…',
    categoryLabel: 'Categoria disegni',
    randomTpl: 'Casuale',
    randomEmpty: 'Nessun disegno corrisponde al filtro',
    templateCount: '{n} disegni',
    templateCountOne: '1 disegno',
    noDrawings: 'Nessun disegno trovato',
    favorites: 'Preferiti',
    recent: 'Recenti',
    categoryAll: 'Tutti',
    categoryAnimals: 'Animali',
    categoryNature: 'Natura',
    categoryFood: 'Cibo',
    categoryVehicles: 'Veicoli',
    categoryOcean: 'Oceano',
    categoryFantasy: 'Fantasia',
    categorySpace: 'Spazio',
    categoryCelebrations: 'Feste',
    categoryPatterns: 'Pattern',
    categoryBuildings: 'Edifici',
    favoriteAdd: 'Aggiungi ai preferiti',
    favoriteRemove: 'Rimuovi dai preferiti',
    favoriteOn: 'Aggiunto ai preferiti',
    favoriteOff: 'Rimosso dai preferiti',
    mandalaNew: 'Nuovo mandala generato',
    currentTemplate: 'Pagina corrente',
    photoLabel: 'Foto',
    canvasAlt: 'Tela da colorare',
    canvasHint: 'Riempi le aree chiuse con un clic oppure dipingi con pennello, arcobaleno, spray e gomma.',
    stageLabel: 'Area di colorazione',
    sceneTitle: 'Studio in vetro Blender',
    sceneAlt: 'Tavolozza in vetro liquido, pennello e matita su una scrivania colorata, modellata con Blender',
    sceneStateIdle: 'Pronto',
    sceneStateActive: 'Disegno…',
    sceneStateSaved: 'Salvato',
    sceneStateError: 'Errore immagine',
    dragRotate: 'Trascina per ruotare',
    shortcuts: 'Ctrl/⌘+Z annulla · Ctrl/⌘+Shift+Z ripeti',
    privacyTitle: 'Locale e privato',
    privacyText: 'Disegni, colori e preferiti restano nel browser. Le foto vengono caricate in locale e mai inviate.',
    footer: 'Un’app Project Kit 2026 · L’arte resta sul dispositivo',
    footerProjects: 'Tutti i progetti',
    noscriptTitle: 'JavaScript è necessario',
    noscriptText: 'Coloring Studio richiede JavaScript per disegnare ed esportare le opere.',
    errorGeneric: 'Qualcosa è andato storto. Riprova.',
    templateApplied: '{name} pronto da colorare'
  }
};

const TEMPLATE_NAMES_IT = {
  smiley: 'Sorriso',
  cat: 'Gatto',
  butterfly: 'Farfalla',
  flower: 'Fiore',
  heart: 'Cuore',
  star: 'Stella',
  fish: 'Pesce',
  house: 'Casa',
  rocket: 'Razzo',
  icecream: 'Gelato',
  car: 'Auto',
  mandala: 'Mandala',
  dog: 'Cane',
  rabbit: 'Coniglio',
  lion: 'Leone',
  elephant: 'Elefante',
  giraffe: 'Giraffa',
  zebra: 'Zebra',
  monkey: 'Scimmia',
  owl: 'Gufo',
  eagle: 'Aquila',
  penguin: 'Pinguino',
  turtle: 'Tartaruga',
  snail: 'Lumaca',
  bee: 'Ape',
  ladybug: 'Coccinella',
  tree: 'Albero',
  pine_tree: 'Pino',
  cactus: 'Cactus',
  mushroom: 'Fungo',
  leaf: 'Foglia',
  acorn: 'Ghianda',
  snowflake: 'Fiocco di neve',
  rainbow_cloud: 'Nuvola arcobaleno',
  apple: 'Mela',
  banana: 'Banana',
  orange: 'Arancia',
  strawberry: 'Fragola',
  grapes: 'Uva',
  carrot: 'Carota',
  corn: 'Mais',
  cupcake: 'Cupcake',
  bicycle: 'Bicicletta',
  bus: 'Autobus',
  truck: 'Camion',
  train: 'Treno',
  airplane: 'Aereo',
  helicopter: 'Elicottero',
  boat: 'Barca',
  submarine: 'Sottomarino',
  whale: 'Balena',
  dolphin: 'Delfino',
  octopus: 'Polpo',
  seahorse: 'Cavalluccio marino',
  jellyfish: 'Medusa',
  crab: 'Granchio',
  dragon: 'Drago',
  unicorn: 'Unicorno',
  castle: 'Castello',
  crown: 'Corona',
  wizard_hat: 'Cappello da mago',
  magic_lamp: 'Lampada magica',
  astronaut: 'Astronauta',
  ufo: 'Ufo',
  satellite: 'Satellite',
  planet: 'Pianeta',
  meteor: 'Meteora',
  pumpkin: 'Zucca',
  ghost: 'Fantasma',
  christmas_tree: 'Albero di Natale',
  snowman: 'Pupazzo di neve',
  birthday_cake: 'Torta di compleanno'
};

let current = 'en';

function normalize(value) {
  return String(value || '').toLowerCase().slice(0, 2) === 'it' ? 'it' : 'en';
}

export function initLang(value) {
  current = normalize(value);
  return current;
}

export function getLang() {
  return current;
}

export function setLang(value) {
  current = normalize(value);
  return current;
}

export function t(key, vars) {
  const dict = DICT[current] || DICT.en;
  let text = dict[key] ?? DICT.en[key] ?? key;
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replaceAll(`{${name}}`, String(value));
    }
  }
  return text;
}

export function templateName(key, fallback) {
  const name = fallback || key;
  if (current === 'it' && TEMPLATE_NAMES_IT[key]) return TEMPLATE_NAMES_IT[key];
  return name;
}

export function dictKeys(lang = current) {
  return Object.keys(DICT[normalize(lang)] || DICT.en);
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.getAttribute('data-i18n'));
  });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
    el.setAttribute('placeholder', t(el.getAttribute('data-i18n-placeholder')));
  });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => {
    el.setAttribute('aria-label', t(el.getAttribute('data-i18n-aria')));
  });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => {
    el.setAttribute('title', t(el.getAttribute('data-i18n-title')));
  });
}

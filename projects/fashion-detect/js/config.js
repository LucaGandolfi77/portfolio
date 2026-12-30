/* Fashion Detect — constants, labels, demo catalog and bilingual strings */

export const MODEL_ID = 'Xenova/clip-vit-base-patch32';
export const MODEL_NAME = 'CLIP ViT-B/32';
export const MODEL_APPROX_MB = 153;
export const TRANSFORMERS_VERSION = '3.3.1';

export const TURNTABLE_COUNT = 36;
export const TURNTABLE_PATH = 'assets/fashion/turntable/fashion-';

export const STATE_ART = {
  idle: 'assets/fashion/state-idle.webp',
  scanning: 'assets/fashion/state-scanning.webp',
  analyzing: 'assets/fashion/state-analyzing.webp',
  result: 'assets/fashion/state-result.webp',
  error: 'assets/fashion/state-error.webp'
};
export const DETAIL_ART = {
  form: 'assets/fashion/detail-form.webp',
  swatches: 'assets/fashion/detail-swatches.webp',
  focus: 'assets/fashion/detail-focus.webp'
};
export const PRODUCT_ART = 'assets/fashion/products/';

export const DEFAULT_LABELS = [
  'dress', 'shirt', 't-shirt', 'jacket', 'coat', 'pants', 'jeans', 'skirt',
  'shorts', 'sneakers', 'boots', 'heels', 'sandals', 'handbag', 'hat'
];

export const LABEL_PRESETS = [
  { id: 'all', en: 'All garments', it: 'Tutti i capi', labels: DEFAULT_LABELS },
  { id: 'tops', en: 'Tops & outerwear', it: 'Sopra e giacche', labels: ['shirt', 't-shirt', 'blouse', 'sweater', 'jacket', 'coat', 'hoodie'] },
  { id: 'bottoms', en: 'Bottoms', it: 'Parti inferiori', labels: ['pants', 'jeans', 'skirt', 'shorts', 'dress'] },
  { id: 'shoes', en: 'Shoes', it: 'Calzature', labels: ['sneakers', 'boots', 'heels', 'sandals', 'loafers'] },
  { id: 'accessories', en: 'Accessories', it: 'Accessori', labels: ['handbag', 'backpack', 'hat', 'cap', 'scarf', 'sunglasses', 'belt'] }
];

export const GARMENT_NAMES = {
  en: {
    dress: 'Dress', shirt: 'Shirt', 't-shirt': 'T-shirt', blouse: 'Blouse', sweater: 'Sweater',
    jacket: 'Jacket', coat: 'Coat', hoodie: 'Hoodie', pants: 'Pants', jeans: 'Jeans',
    skirt: 'Skirt', shorts: 'Shorts', sneakers: 'Sneakers', boots: 'Boots', heels: 'Heels',
    sandals: 'Sandals', loafers: 'Loafers', handbag: 'Handbag', backpack: 'Backpack',
    hat: 'Hat', cap: 'Cap', scarf: 'Scarf', sunglasses: 'Sunglasses', belt: 'Belt'
  },
  it: {
    dress: 'Vestito', shirt: 'Camicia', 't-shirt': 'T-shirt', blouse: 'Blusa', sweater: 'Maglione',
    jacket: 'Giacca', coat: 'Cappotto', hoodie: 'Felpa', pants: 'Pantaloni', jeans: 'Jeans',
    skirt: 'Gonna', shorts: 'Shorts', sneakers: 'Sneakers', boots: 'Stivali', heels: 'Tacchi',
    sandals: 'Sandali', loafers: 'Mocassini', handbag: 'Borsa', backpack: 'Zaino',
    hat: 'Cappello', cap: 'Berretto', scarf: 'Sciarpa', sunglasses: 'Occhiali da sole', belt: 'Cintura'
  }
};

export const PRODUCTS = [
  {
    id: 'p-sneakers', key: 'sneakers', label: 'white casual sneakers',
    en: 'White Sneakers', it: 'Sneakers bianche',
    descEn: 'white casual sneakers', descIt: 'sneakers bianche casual',
    img: PRODUCT_ART + 'sneakers.webp'
  },
  {
    id: 'p-boots', key: 'boots', label: 'black ankle boots',
    en: 'Black Leather Boots', it: 'Stivali in pelle nera',
    descEn: 'black ankle leather boots', descIt: 'stivaletti in pelle neri',
    img: PRODUCT_ART + 'boots.webp'
  },
  {
    id: 'p-dress', key: 'dress', label: 'red evening dress',
    en: 'Red Dress', it: 'Vestito rosso',
    descEn: 'red evening dress', descIt: 'vestito rosso da sera',
    img: PRODUCT_ART + 'dress.webp'
  },
  {
    id: 'p-jeans', key: 'jeans', label: 'blue denim jeans',
    en: 'Blue Jeans', it: 'Jeans blu',
    descEn: 'blue denim jeans', descIt: 'jeans in denim blu',
    img: PRODUCT_ART + 'jeans.webp'
  },
  {
    id: 'p-jacket', key: 'jacket', label: 'brown leather jacket',
    en: 'Brown Leather Jacket', it: 'Giacca in pelle marrone',
    descEn: 'brown leather biker jacket', descIt: 'giacca in pelle marrone',
    img: PRODUCT_ART + 'jacket.webp'
  },
  {
    id: 'p-heels', key: 'heels', label: 'black high heels',
    en: 'Black Heels', it: 'Tacchi neri',
    descEn: 'black high heel shoes', descIt: 'scarpe con tacco nere',
    img: PRODUCT_ART + 'heels.webp'
  }
];

export const PRODUCT_BY_ID = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));

export const STR = {
  en: {
    skip: 'Skip to content',
    title: 'FASHION DETECT',
    heroEyebrow: 'LIQUID GLASS ATELIER',
    tagline: 'Point at a garment. Read its style, colours and confidence — right in your browser.',
    heroNote: 'Zero-shot CLIP runs locally in a Web Worker. The first scan downloads about 150 MB of weights; then they stay cached. Your photos never leave the device.',
    badgeModel: 'CLIP ViT-B/32 · local',
    badgePrivate: 'On-device',
    badgeOffline: 'Offline PWA',
    stageAlt: 'Atelier Prism, a liquid-glass tailor mannequin modelled in Blender',
    stageHint: 'Drag or use ← → to rotate',
    scanTitle: 'Analyse a garment',
    scanSub: 'Upload a photo, use the camera or try a demo illustration.',
    dropTitle: 'Drop a photo here',
    dropHint: 'JPG, PNG or WebP · up to 8 MB',
    uploadBtn: 'Choose photo',
    cameraBtn: 'Take photo',
    demoBtn: 'Try a demo',
    clearPhoto: 'Remove',
    labelsLabel: 'Candidate labels (comma separated)',
    labelsHint: 'Write labels in English for best CLIP results. Max 24.',
    presetsLabel: 'Quick presets',
    analyzeBtn: 'Analyse garment',
    analyzingBtn: 'Analysing…',
    loadingModel: 'Loading model…',
    modelPill: 'Model',
    modelIdle: 'Not downloaded',
    modelLoading: 'Downloading…',
    modelReady: 'Ready',
    modelError: 'Load failed',
    modelNote: 'First run downloads {mb} MB once and caches it.',
    modelCached: 'Model ready · cached in your browser',
    modelProgress: 'Downloading model {pct}%',
    modelWarming: 'Warming up the vision encoder…',
    paletteQuick: 'Estimated palette',
    photoTooBig: 'Photo too large: maximum 8 MB.',
    photoInvalid: 'Choose a valid image file.',
    noPhoto: 'Add a photo first.',
    noLabels: 'Add at least one candidate label.',
    resultEmptyTitle: 'Your style scan appears here',
    resultEmptyHint: 'Add a photo and press “Analyse garment”. You will get top categories, confidence, palette and demo product matches.',
    resultsTitle: 'Style scan',
    topMatch: 'Best match',
    confidenceHigh: 'High confidence',
    confidenceMedium: 'Medium confidence',
    confidenceLow: 'Low confidence',
    lowConfidenceHint: 'Low confidence: try better light, a closer crop or more specific labels.',
    alternatives: 'Alternatives',
    paletteTitle: 'Colour palette',
    paletteHint: 'Estimated from the photo pixels in LAB-inspired clusters — approximate.',
    productsTitle: 'Demo product matches',
    productsHint: 'Zero-shot similarity against the local demo catalog. Not real shop availability.',
    match: 'match',
    historyTitle: 'Scan history',
    historyEmpty: 'No scans yet. Your latest analyses stay on this device.',
    historyCount: '{n} scans',
    historyView: 'View result',
    historyRemoved: 'Removed',
    historyCleared: 'History cleared',
    clear: 'Clear',
    clearAll: 'Clear',
    confirmClearHistory: 'Clear scan history?',
    cancel: 'Cancel',
    confirm: 'Confirm',
    saved: 'Saved',
    offlineNotice: 'Offline — the model and history stay available if already cached.',
    offlineError: 'You are offline and the model is not cached yet.',
    modelErrorTitle: 'The vision model could not be loaded',
    modelErrorHint: 'Check your connection, then retry. Shell, Blender art and palettes still work offline.',
    retry: 'Retry',
    analyzeError: 'Analysis failed. Try again.',
    analyzeErrorEmpty: 'The model returned no labels. Try a different photo or labels.',
    workerError: 'Vision worker error.',
    demoLabel: 'demo illustration',
    photoLabel: 'photo',
    dimensions: '{w} × {h} px',
    footerNote: 'Local vision · no upload · no tracking',
    footerSource: 'CLIP ViT-B/32 (MIT) via Transformers.js · Blender Atelier Prism',
    scanDone: 'Scan complete',
    noModel: 'Model not loaded',
    tryAgain: 'Try again',
    remove: 'Remove',
    removeScan: 'Remove scan',
    labelsUpdated: 'Labels updated',
    imageReady: 'Photo ready'
  },
  it: {
    skip: 'Vai al contenuto',
    title: 'FASHION DETECT',
    heroEyebrow: 'ATELIER IN VETRO LIQUIDO',
    tagline: 'Inquadra un capo. Leggi stile, colori e confidenza — direttamente nel browser.',
    heroNote: 'CLIP zero-shot gira in locale in un Web Worker. Al primo scan scarica circa 150 MB di pesi, poi restano in cache. Le tue foto non lasciano mai il dispositivo.',
    badgeModel: 'CLIP ViT-B/32 · locale',
    badgePrivate: 'Sul dispositivo',
    badgeOffline: 'PWA offline',
    stageAlt: 'Atelier Prism, manichino sartoriale in vetro liquido modellato in Blender',
    stageHint: 'Trascina o usa ← → per ruotare',
    scanTitle: 'Analizza un capo',
    scanSub: 'Carica una foto, usa la fotocamera o prova un’illustrazione demo.',
    dropTitle: 'Trascina una foto qui',
    dropHint: 'JPG, PNG o WebP · max 8 MB',
    uploadBtn: 'Scegli foto',
    cameraBtn: 'Scatta foto',
    demoBtn: 'Prova un esempio',
    clearPhoto: 'Rimuovi',
    labelsLabel: 'Etichette candidate (separate da virgola)',
    labelsHint: 'Scrivi le etichette in inglese per risultati CLIP migliori. Max 24.',
    presetsLabel: 'Preset rapidi',
    analyzeBtn: 'Analizza capo',
    analyzingBtn: 'Analizzo…',
    loadingModel: 'Carico il modello…',
    modelPill: 'Modello',
    modelIdle: 'Non scaricato',
    modelLoading: 'Download…',
    modelReady: 'Pronto',
    modelError: 'Errore di caricamento',
    modelNote: 'Al primo uso scarica {mb} MB una volta e li mette in cache.',
    modelCached: 'Modello pronto · in cache nel browser',
    modelProgress: 'Scarico il modello {pct}%',
    modelWarming: 'Preparo l’encoder visivo…',
    paletteQuick: 'Palette stimata',
    photoTooBig: 'Foto troppo grande: massimo 8 MB.',
    photoInvalid: 'Scegli un file immagine valido.',
    noPhoto: 'Aggiungi prima una foto.',
    noLabels: 'Aggiungi almeno un’etichetta candidata.',
    resultEmptyTitle: 'Il tuo scan di stile apparirà qui',
    resultEmptyHint: 'Aggiungi una foto e premi “Analizza capo”. Otterrai categorie, confidenza, palette e abbinamenti al catalogo demo.',
    resultsTitle: 'Scan di stile',
    topMatch: 'Corrispondenza migliore',
    confidenceHigh: 'Confidenza alta',
    confidenceMedium: 'Confidenza media',
    confidenceLow: 'Confidenza bassa',
    lowConfidenceHint: 'Confidenza bassa: prova più luce, un ritaglio più vicino o etichette più specifiche.',
    alternatives: 'Alternative',
    paletteTitle: 'Palette colori',
    paletteHint: 'Stimata dai pixel della foto con cluster ispirati allo spazio LAB — approssimativa.',
    productsTitle: 'Abbinamenti catalogo demo',
    productsHint: 'Similarità zero-shot sul catalogo demo locale. Non è disponibilità reale di un negozio.',
    match: 'affinità',
    historyTitle: 'Cronologia scan',
    historyEmpty: 'Nessuno scan. Le ultime analisi restano su questo dispositivo.',
    historyCount: '{n} scan',
    historyView: 'Rivedi risultato',
    historyRemoved: 'Rimosso',
    historyCleared: 'Cronologia svuotata',
    clear: 'Svuota',
    clearAll: 'Svuota',
    confirmClearHistory: 'Svuotare la cronologia scan?',
    cancel: 'Annulla',
    confirm: 'Conferma',
    saved: 'Salvato',
    offlineNotice: 'Offline — modello e cronologia restano disponibili se già in cache.',
    offlineError: 'Sei offline e il modello non è ancora in cache.',
    modelErrorTitle: 'Non è stato possibile caricare il modello di visione',
    modelErrorHint: 'Controlla la connessione e riprova. Shell, modelli Blender e palette funzionano anche offline.',
    retry: 'Riprova',
    analyzeError: 'Analisi fallita. Riprova.',
    analyzeErrorEmpty: 'Il modello non ha restituito etichette. Prova un’altra foto o etichette.',
    workerError: 'Errore del worker di visione.',
    demoLabel: 'illustrazione demo',
    photoLabel: 'foto',
    dimensions: '{w} × {h} px',
    footerNote: 'Visione locale · nessun upload · nessun tracking',
    footerSource: 'CLIP ViT-B/32 (MIT) via Transformers.js · Blender Atelier Prism',
    scanDone: 'Scan completato',
    noModel: 'Modello non caricato',
    tryAgain: 'Riprova',
    remove: 'Rimuovi',
    removeScan: 'Rimuovi scan',
    labelsUpdated: 'Etichette aggiornate',
    imageReady: 'Foto pronta'
  }
};

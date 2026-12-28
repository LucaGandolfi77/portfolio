import type { EnvironmentKind } from './data/types';

export type Lang = 'it' | 'en';

/**
 * Interfaccia bilingue IT/EN del film. I sottotitoli vivono in
 * captions.it.json / captions.en.json; qui ci sono testi UI, toast e pannelli.
 */
const IT = {
  'app.title': "L'INVENTARIO DELLA LUNA — Il viaggio di Astolfo in sei atti",
  'app.description':
    "L'INVENTARIO DELLA LUNA — Il viaggio di Astolfo sulla Luna in sei atti. Cortometraggio animato 3D con modelli Blender, effetti speciali e sottotitoli.",
  'app.shareTitle': "L'INVENTARIO DELLA LUNA — Il viaggio di Astolfo in sei atti",
  'app.shareText':
    'Cortometraggio animato 3D nel browser: 14 minuti, sei atti, 32 modelli Blender e una colonna sonora procedurale.',

  'menu.over': 'Cortometraggio animato 3D · Sei atti',
  'menu.subtitle': 'Il viaggio di Astolfo in sei atti (e un ritorno).',
  'menu.meta': 'Un cortometraggio · Italia · 14 minuti circa',
  'menu.watch': 'Guarda il film',
  'menu.resume': 'Riprendi',
  'menu.settings': 'Impostazioni',
  'menu.acts': 'Atti',
  'menu.extras': 'Dietro le quinte',
  'menu.share': 'Condividi',
  'menu.language': 'English',
  'menu.languageAria': 'Passa all’interfaccia in inglese',
  'menu.progressNone': 'Sei atti. Un viaggio. Nessuna fretta.',
  'menu.progressDone': 'Il viaggio è concluso. La Luna vi aspetta ancora.',
  'menu.progressInfo': '{act} — {time} di {total}',
  'menu.resumeAt': 'Riprendi da {time}',
  'menu.footer1': 'Scritto, animato e sonorizzato proceduralmente · Modelli 3D creati in Blender',
  'menu.footer2': 'Audio consigliato · voci sintetiche del browser · sottotitoli sempre disponibili',
  'menu.photosensitivity':
    'Avviso: luci intense, lampi e variazioni di luminosità. In Impostazioni puoi attivare «Riduci effetti visivi».',

  'loading.kicker': "L'INVENTARIO DELLA LUNA",
  'loading.label': 'Preparazione della scena',
  'loading.status': 'Costruzione del diorama…',
  'loading.compile': 'Compilazione della sceneggiatura…',
  'loading.building': 'Costruzione: {label}…',
  'loading.finishing': 'Ultimi ritocchi…',
  'loading.act': 'Preparazione {act}…',
  'loading.error':
    'La proiezione non può iniziare: si è verificato un errore durante la costruzione della scena.',
  'loading.unavailable':
    'Questo atto non è ancora disponibile senza rete: torna online e tocca qui per riprovare.',
  'loading.webgl':
    "Impossibile avviare WebGL. Prova un browser recente con l'accelerazione grafica attiva.",

  'env.valley': 'La valle di Orlando',
  'env.ascent': 'Il cielo del carro',
  'env.archive': "L'archivio lunare",
  'env.shore': "Il porto dell'Oblio",
  'env.sea': "Il Mare dell'Oblio",
  'env.carnival': 'Il carnevale dei perduti',
  'env.dawn': "L'alba del ritorno",

  'act.atto1.number': 'ATTO I',
  'act.atto1.title': 'IL PAESE DOVE SI PERDE IL SENNO',
  'act.atto2.number': 'ATTO II',
  'act.atto2.title': 'IL CARRO DI FUOCO',
  'act.atto3.number': 'ATTO III',
  'act.atto3.title': "L'INVENTARIO DELLA LUNA",
  'act.atto4.number': 'ATTO IV',
  'act.atto4.title': "IL MARE DELL'OBLIO",
  'act.atto5.number': 'ATTO V',
  'act.atto5.title': 'IL CARNEVALE DEI PERDUTI',
  'act.atto6.number': 'ATTO VI',
  'act.atto6.title': 'IL RITORNO E IL VASO APERTO',

  'hud.controls': 'Controlli del film',
  'hud.cinema': 'Cinema',
  'hud.menu': 'Menu',
  'hud.prevAct': 'Atto precedente',
  'hud.nextAct': 'Atto successivo',
  'hud.restart': 'Ricomincia',
  'hud.play': 'Riproduci',
  'hud.pause': 'Metti in pausa',
  'hud.playTitle': 'Riproduci (Spazio)',
  'hud.pauseTitle': 'Pausa (Spazio)',
  'hud.timeline': 'Posizione nel film',
  'hud.time': 'Tempo',
  'hud.subtitles': 'Sottotitoli',
  'hud.subtitlesTitle': 'Sottotitoli (C)',
  'hud.voices': 'Voci',
  'hud.voicesTitle': 'Voci sintetiche (V)',
  'hud.muteOff': 'Disattiva audio',
  'hud.muteOn': 'Attiva audio',
  'hud.muteTitleOff': 'Muto (M)',
  'hud.muteTitleOn': 'Audio disattivato (M)',
  'hud.volume': 'Volume',
  'hud.speed': 'Velocità',
  'hud.speedAria': 'Velocità di riproduzione',
  'hud.settings': 'Impostazioni',
  'hud.fullscreen': 'Schermo intero',
  'hud.fullscreenTitle': 'Schermo intero (F)',
  'hud.cinemaHint': 'Muovi il mouse per i controlli · Esc per uscire',
  'hud.subtitlesRegion': 'Sottotitoli',

  'settings.title': 'Impostazioni',
  'settings.close': 'Chiudi impostazioni',
  'settings.quality': 'Qualità grafica',
  'settings.qualityAuto': 'Automatica',
  'settings.qualityHigh': 'Alta',
  'settings.qualityLow': 'Bassa',
  'settings.subtitleSize': 'Dimensione sottotitoli',
  'settings.sizeSmall': 'Piccola',
  'settings.sizeMedium': 'Media',
  'settings.sizeLarge': 'Grande',
  'settings.subtitles': 'Sottotitoli',
  'settings.voices': 'Voci sintetiche',
  'settings.cinema': 'Modalità cinema',
  'settings.reducedEffects': 'Riduci effetti visivi',
  'settings.language': 'Lingua',
  'settings.langIt': 'Italiano',
  'settings.langEn': 'English',
  'settings.downloadSrt': 'Scarica sottotitoli .srt',
  'settings.transcript': 'Leggi il copione',
  'settings.backToMenu': 'Torna al menu',

  'voice.unavailable': 'Sintesi vocale non disponibile: i sottotitoli restano attivi.',
  'voice.disabled': 'Voci disattivate.',
  'voice.selected': 'Voce: {name}',
  'voice.system': 'Voce di sistema selezionata.',

  'toast.audioOff': 'Audio disattivato',
  'toast.audioOn': 'Audio attivato',
  'toast.subsOn': 'Sottotitoli attivi',
  'toast.subsOff': 'Sottotitoli disattivati',
  'toast.voicesOn': 'Voci attive',
  'toast.voicesUnavailable': 'Voci non disponibili: restano i sottotitoli',
  'toast.voicesOff': 'Voci disattivate',
  'toast.qualityLow': 'Qualità bassa attiva',
  'toast.qualityHigh': 'Qualità alta attiva',
  'toast.reducedOn': 'Effetti visivi ridotti',
  'toast.reducedOff': 'Effetti visivi completi',
  'toast.cinemaOn': 'Modalità cinema',
  'toast.cinemaOff': 'Modalità cinema disattivata',
  'toast.fullscreenUnavailable': 'Schermo intero non disponibile',
  'toast.contextLost': 'Contesto grafico interrotto. Ricarica la pagina per riprendere.',
  'toast.contextRestored': 'Contesto grafico ripristinato',
  'toast.linkCopied': 'Link copiato negli appunti',
  'toast.shareUnavailable': 'Condivisione non disponibile su questo browser',
  'toast.language': 'Lingua: Italiano',
  'toast.seekBack': '−5 secondi',
  'toast.seekForward': '+5 secondi',

  'end.over': 'Fine',
  'end.sub': 'Il viaggio di Astolfo in sei atti (e un ritorno).',
  'end.quote': '«Il senno non si ritrova, amici miei. Si dona.»',
  'end.replay': 'Rivedi il film',
  'end.menu': 'Torna al menu',
  'end.share': 'Condividi',
  'end.poster': 'Scarica il poster',
  'end.extras': 'Dietro le quinte',
  'end.transcript': 'Leggi il copione',
  'end.credit': 'Scritto, animato e sonorizzato proceduralmente · Modelli 3D in Blender · Three.js',
  'end.more': 'Altri film del portfolio',
  'end.filmCorona': 'La Corona e la Testa 3D',
  'end.filmLesmis': "Les Misérables — Le Fil d'Or",
  'end.filmNeve': 'NEVE E FERRO',

  'acts.title': 'Atti',
  'acts.note': 'Scegli un atto per iniziare la proiezione da lì.',
  'acts.close': 'Chiudi atti',
  'acts.current': 'In riproduzione',
  'acts.jump': 'Vai a {act}',
  'acts.duration': '{time}',

  'transcript.title': 'Copione',
  'transcript.note': 'Testo completo del film, diviso per atti.',
  'transcript.close': 'Chiudi il copione',

  'extras.title': 'Dietro le quinte',
  'extras.close': 'Chiudi dietro le quinte',
  'extras.tabGallery': 'Galleria',
  'extras.tabModels': 'Modelli 3D',
  'extras.tabMusic': 'Colonna sonora',
  'extras.galleryNote':
    'Immagini dal film: sei atti tra diorami Blender, cieli e specchi di Luna.',
  'extras.still1': 'La valle di Orlando',
  'extras.still2': 'Il carro di fuoco',
  'extras.still3': "L'archivio lunare",
  'extras.still4': "Il porto dell'Oblio",
  'extras.still5': "Il Mare dell'Oblio",
  'extras.still6': 'Il carnevale dei perduti',
  'extras.still7': "L'alba del ritorno",
  'extras.still8': 'Il finale, tra le mani',
  'extras.modelsNote':
    '32 modelli GLB creati in Blender 5.3: personaggi, creature, props e diorami. Trascina per ruotare, scorri per lo zoom.',
  'extras.modelSelect': 'Modello',
  'extras.modelLoading': 'Caricamento modello…',
  'extras.modelError': 'Impossibile caricare il modello 3D.',
  'extras.modelsCanvasAria': 'Anteprima 3D del modello selezionato',
  'extras.musicNote':
    'Temi originali sintetizzati in tempo reale con Web Audio: un estratto di 22 secondi per ogni atto.',
  'extras.musicPlay': 'Ascolta',
  'extras.musicStop': 'Ferma',
  'extras.musicPlaying': 'In ascolto: {act}',
  'extras.noWebgl': 'WebGL non disponibile: anteprima 3D non attiva.',

  'rotate.title': 'Ruota il dispositivo',
  'rotate.body': 'Il film è pensato per lo schermo orizzontale.',
  'rotate.continue': 'Continua così'
} as const;

export type MessageKey = keyof typeof IT;

const EN: Record<MessageKey, string> = {
  'app.title': "L'INVENTARIO DELLA LUNA — Astolfo's journey in six acts",
  'app.description':
    "L'INVENTARIO DELLA LUNA — Astolfo's journey to the Moon in six acts. An animated 3D short film with Blender models, special effects and subtitles.",
  'app.shareTitle': "L'INVENTARIO DELLA LUNA — Astolfo's journey in six acts",
  'app.shareText':
    'An animated 3D short film in your browser: 14 minutes, six acts, 32 Blender models and a procedural score.',

  'menu.over': 'Animated 3D short film · Six acts',
  'menu.subtitle': "Astolfo's journey in six acts (and a return).",
  'menu.meta': 'A short film · Italy · about 14 minutes',
  'menu.watch': 'Watch the film',
  'menu.resume': 'Resume',
  'menu.settings': 'Settings',
  'menu.acts': 'Acts',
  'menu.extras': 'Behind the scenes',
  'menu.share': 'Share',
  'menu.language': 'Italiano',
  'menu.languageAria': 'Switch the interface to Italian',
  'menu.progressNone': 'Six acts. One journey. No hurry.',
  'menu.progressDone': 'The journey is over. The Moon still waits for you.',
  'menu.progressInfo': '{act} — {time} of {total}',
  'menu.resumeAt': 'Resume at {time}',
  'menu.footer1': 'Written, animated and scored procedurally · 3D models created in Blender',
  'menu.footer2': 'Audio recommended · browser synthetic voices · subtitles always available',
  'menu.photosensitivity':
    'Notice: intense lights, flashes and brightness changes. In Settings you can enable “Reduce visual effects”.',

  'loading.kicker': "L'INVENTARIO DELLA LUNA",
  'loading.label': 'Preparing the scene',
  'loading.status': 'Building the diorama…',
  'loading.compile': 'Compiling the screenplay…',
  'loading.building': 'Building: {label}…',
  'loading.finishing': 'Final touches…',
  'loading.act': 'Preparing {act}…',
  'loading.error': 'The screening cannot begin: an error occurred while building the scene.',
  'loading.unavailable': 'This act is not available offline yet: go back online and tap here to try again.',
  'loading.webgl': 'WebGL could not start. Try a recent browser with graphics acceleration enabled.',

  'env.valley': "Orlando's valley",
  'env.ascent': "The chariot's sky",
  'env.archive': 'The lunar archive',
  'env.shore': 'The Harbour of Oblivion',
  'env.sea': 'The Sea of Oblivion',
  'env.carnival': 'The carnival of the lost',
  'env.dawn': 'The dawn of return',

  'act.atto1.number': 'ACT I',
  'act.atto1.title': 'THE LAND WHERE WITS ARE LOST',
  'act.atto2.number': 'ACT II',
  'act.atto2.title': 'THE CHARIOT OF FIRE',
  'act.atto3.number': 'ACT III',
  'act.atto3.title': 'THE INVENTORY OF THE MOON',
  'act.atto4.number': 'ACT IV',
  'act.atto4.title': 'THE SEA OF OBLIVION',
  'act.atto5.number': 'ACT V',
  'act.atto5.title': 'THE CARNIVAL OF THE LOST',
  'act.atto6.number': 'ACT VI',
  'act.atto6.title': 'THE RETURN AND THE OPENED JAR',

  'hud.controls': 'Film controls',
  'hud.cinema': 'Cinema',
  'hud.menu': 'Menu',
  'hud.prevAct': 'Previous act',
  'hud.nextAct': 'Next act',
  'hud.restart': 'Restart',
  'hud.play': 'Play',
  'hud.pause': 'Pause',
  'hud.playTitle': 'Play (Space)',
  'hud.pauseTitle': 'Pause (Space)',
  'hud.timeline': 'Position in film',
  'hud.time': 'Time',
  'hud.subtitles': 'Subtitles',
  'hud.subtitlesTitle': 'Subtitles (C)',
  'hud.voices': 'Voices',
  'hud.voicesTitle': 'Synthetic voices (V)',
  'hud.muteOff': 'Mute audio',
  'hud.muteOn': 'Unmute audio',
  'hud.muteTitleOff': 'Mute (M)',
  'hud.muteTitleOn': 'Audio muted (M)',
  'hud.volume': 'Volume',
  'hud.speed': 'Speed',
  'hud.speedAria': 'Playback speed',
  'hud.settings': 'Settings',
  'hud.fullscreen': 'Fullscreen',
  'hud.fullscreenTitle': 'Fullscreen (F)',
  'hud.cinemaHint': 'Move the mouse for controls · Esc to exit',
  'hud.subtitlesRegion': 'Subtitles',

  'settings.title': 'Settings',
  'settings.close': 'Close settings',
  'settings.quality': 'Graphics quality',
  'settings.qualityAuto': 'Automatic',
  'settings.qualityHigh': 'High',
  'settings.qualityLow': 'Low',
  'settings.subtitleSize': 'Subtitle size',
  'settings.sizeSmall': 'Small',
  'settings.sizeMedium': 'Medium',
  'settings.sizeLarge': 'Large',
  'settings.subtitles': 'Subtitles',
  'settings.voices': 'Synthetic voices',
  'settings.cinema': 'Cinema mode',
  'settings.reducedEffects': 'Reduce visual effects',
  'settings.language': 'Language',
  'settings.langIt': 'Italiano',
  'settings.langEn': 'English',
  'settings.downloadSrt': 'Download .srt subtitles',
  'settings.transcript': 'Read the script',
  'settings.backToMenu': 'Back to menu',

  'voice.unavailable': 'Speech synthesis unavailable: subtitles remain active.',
  'voice.disabled': 'Voices off.',
  'voice.selected': 'Voice: {name}',
  'voice.system': 'System voice selected.',

  'toast.audioOff': 'Audio muted',
  'toast.audioOn': 'Audio on',
  'toast.subsOn': 'Subtitles on',
  'toast.subsOff': 'Subtitles off',
  'toast.voicesOn': 'Voices on',
  'toast.voicesUnavailable': 'Voices unavailable: subtitles remain',
  'toast.voicesOff': 'Voices off',
  'toast.qualityLow': 'Low quality on',
  'toast.qualityHigh': 'High quality on',
  'toast.reducedOn': 'Reduced visual effects on',
  'toast.reducedOff': 'Full visual effects',
  'toast.cinemaOn': 'Cinema mode',
  'toast.cinemaOff': 'Cinema mode off',
  'toast.fullscreenUnavailable': 'Fullscreen unavailable',
  'toast.contextLost': 'Graphics context lost. Reload the page to resume.',
  'toast.contextRestored': 'Graphics context restored',
  'toast.linkCopied': 'Link copied to clipboard',
  'toast.shareUnavailable': 'Sharing unavailable in this browser',
  'toast.language': 'Language: English',
  'toast.seekBack': '−5 seconds',
  'toast.seekForward': '+5 seconds',

  'end.over': 'The End',
  'end.sub': "Astolfo's journey in six acts (and a return).",
  'end.quote': '“Wits aren’t found again, my friends. They’re given.”',
  'end.replay': 'Watch again',
  'end.menu': 'Back to menu',
  'end.share': 'Share',
  'end.poster': 'Download the poster',
  'end.extras': 'Behind the scenes',
  'end.transcript': 'Read the script',
  'end.credit': 'Written, animated and scored procedurally · 3D models in Blender · Three.js',
  'end.more': 'More films from the portfolio',
  'end.filmCorona': 'La Corona e la Testa 3D',
  'end.filmLesmis': "Les Misérables — Le Fil d'Or",
  'end.filmNeve': 'NEVE E FERRO',

  'acts.title': 'Acts',
  'acts.note': 'Pick an act to start the screening from there.',
  'acts.close': 'Close acts',
  'acts.current': 'Now playing',
  'acts.jump': 'Jump to {act}',
  'acts.duration': '{time}',

  'transcript.title': 'Script',
  'transcript.note': 'Full film text, divided by acts.',
  'transcript.close': 'Close script',

  'extras.title': 'Behind the scenes',
  'extras.close': 'Close behind the scenes',
  'extras.tabGallery': 'Gallery',
  'extras.tabModels': '3D models',
  'extras.tabMusic': 'Soundtrack',
  'extras.galleryNote':
    'Stills from the film: six acts among Blender dioramas, skies and Moon mirrors.',
  'extras.still1': "Orlando's valley",
  'extras.still2': 'The chariot of fire',
  'extras.still3': 'The lunar archive',
  'extras.still4': 'The Harbour of Oblivion',
  'extras.still5': 'The Sea of Oblivion',
  'extras.still6': 'The carnival of the lost',
  'extras.still7': 'The dawn of return',
  'extras.still8': 'The finale, in your hands',
  'extras.modelsNote':
    '32 GLB models created in Blender 5.3: characters, creatures, props and dioramas. Drag to rotate, scroll to zoom.',
  'extras.modelSelect': 'Model',
  'extras.modelLoading': 'Loading model…',
  'extras.modelError': 'Could not load the 3D model.',
  'extras.modelsCanvasAria': '3D preview of the selected model',
  'extras.musicNote':
    'Original themes synthesised in real time with Web Audio: a 22-second excerpt for each act.',
  'extras.musicPlay': 'Play',
  'extras.musicStop': 'Stop',
  'extras.musicPlaying': 'Playing: {act}',
  'extras.noWebgl': 'WebGL unavailable: 3D preview disabled.',

  'rotate.title': 'Rotate your device',
  'rotate.body': 'The film is made for landscape screens.',
  'rotate.continue': 'Continue anyway'
};

const DICTIONARIES: Record<Lang, Record<MessageKey, string>> = { it: IT, en: EN };

let current: Lang = 'it';

export function getLanguage(): Lang {
  return current;
}

export function setLanguage(lang: Lang): void {
  current = lang;
  if (typeof document !== 'undefined') document.documentElement.lang = lang;
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  const dict = DICTIONARIES[current] ?? IT;
  let text: string = dict[key] ?? IT[key] ?? key;
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, (match, name: string) =>
      name in vars ? String(vars[name]) : match,
    );
  }
  return text;
}

export function environmentLabel(kind: EnvironmentKind): string {
  return t(`env.${kind}` as MessageKey);
}

/** Traduce numero e titolo di un atto (fallback ai dati del film). */
export function localizeAct(act: { id: string; number: string; title: string }): {
  number: string;
  title: string;
} {
  const numberKey = `act.${act.id}.number` as MessageKey;
  const titleKey = `act.${act.id}.title` as MessageKey;
  return {
    number: numberKey in IT ? t(numberKey) : act.number,
    title: titleKey in IT ? t(titleKey) : act.title,
  };
}

export function applyI18n(root: ParentNode = document): void {
  if (typeof document === 'undefined') return;
  root.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    const key = el.dataset.i18n as MessageKey | undefined;
    if (key && key in IT) el.textContent = t(key);
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-aria-label]').forEach((el) => {
    const key = el.dataset.i18nAriaLabel as MessageKey | undefined;
    if (key && key in IT) el.setAttribute('aria-label', t(key));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => {
    const key = el.dataset.i18nTitle as MessageKey | undefined;
    if (key && key in IT) el.setAttribute('title', t(key));
  });
  root.querySelectorAll<HTMLElement>('[data-i18n-placeholder]').forEach((el) => {
    const key = el.dataset.i18nPlaceholder as MessageKey | undefined;
    if (key && key in IT) el.setAttribute('placeholder', t(key));
  });
  document.title = t('app.title');
  document.documentElement.lang = current;
  document
    .querySelector('meta[name="description"]')
    ?.setAttribute('content', t('app.description'));
  document.querySelector('meta[property="og:title"]')?.setAttribute('content', t('app.title'));
  document
    .querySelector('meta[property="og:description"]')
    ?.setAttribute('content', t('app.description'));
  document
    .querySelector('meta[name="twitter:title"]')
    ?.setAttribute('content', t('app.title'));
  document
    .querySelector('meta[name="twitter:description"]')
    ?.setAttribute('content', t('app.description'));
}

/** Solo per i test: verifica parità delle chiavi e dei placeholder. */
export const UI_DICTIONARIES = DICTIONARIES;

/**
 * i18n.js — English / Italian strings for Rock Paper Scissors.
 */

const DICT = {
  en: {
    skip: 'Skip to content',
    kicker: 'Gesture AI · Local model · Offline ready',
    title: 'Rock Paper Scissors',
    subtitle: 'Show your hand to the camera. The local vision model reads your gesture and plays against you — nothing leaves this device.',
    scoreYou: 'You',
    scoreAI: 'AI',
    gestureLabel: 'Gesture',
    gestureNone: 'No hand',
    gestureUnknown: 'Unclear',
    gestureRock: 'Rock',
    gesturePaper: 'Paper',
    gestureScissors: 'Scissors',
    statusReady: 'Ready?',
    statusCameraWait: 'Starting camera…',
    statusModelWait: 'Loading hand model…',
    statusShoot: 'SHOOT!',
    statusNoMove: 'No gesture detected',
    statusDraw: 'DRAW!',
    statusYouWin: 'YOU WIN!',
    statusAiWin: 'AI WINS!',
    startRound: 'Start round',
    playAgain: 'Play again',
    controlsHint: 'Show rock, paper or scissors and hold the gesture through the countdown.',
    engineError: 'Vision error',
    loaderTitle: 'Warming up the studio',
    loaderSubtitle: 'Local MediaPipe vision · first run downloads ~17 MB, then cached for instant offline start.',
    phaseEngine: 'Loading vision engine…',
    phaseWasm: 'Loading WebAssembly runtime…',
    phaseModel: 'Loading hand landmark model…',
    phaseInit: 'Starting GPU/CPU recognizer…',
    phaseDone: 'Ready',
    loaderCached: 'Cached · instant start',
    loaderLoading: 'Downloading',
    loaderBytes: '{loaded} / {total} MB',
    loaderErrorTitle: 'Could not load the hand model',
    loaderErrorBody: 'Check that the local vision assets are available, then retry.',
    retry: 'Retry',
    cameraDenied: 'Camera permission denied. Allow camera access in browser settings, then retry.',
    cameraNotFound: 'No camera found on this device.',
    cameraBusy: 'The camera is busy in another app.',
    cameraUnsupported: 'Camera access is not supported in this browser.',
    cameraInsecure: 'Camera access requires HTTPS or localhost.',
    cameraError: 'Could not start the camera.',
    cameraRetry: 'Retry camera',
    aiMoveAlt: 'AI move',
    privacyTitle: 'Private by design',
    privacyText: 'The hand model and WebAssembly runtime are served locally and cached on this device. Camera frames are processed in the browser and never uploaded.',
    footer: 'A Project Kit 2026 app · Vision stays on-device',
    footerProjects: 'All projects',
    noscriptTitle: 'JavaScript is required',
    noscriptText: 'Rock Paper Scissors needs JavaScript for the camera and the local vision model.'
  },
  it: {
    skip: 'Vai al contenuto',
    kicker: 'AI gesti · Modello locale · Pronto offline',
    title: 'Sasso Carta Forbici',
    subtitle: 'Mostra la mano alla fotocamera. Il modello di visione locale legge il gesto e gioca contro di te — nulla lascia questo dispositivo.',
    scoreYou: 'Tu',
    scoreAI: 'AI',
    gestureLabel: 'Gesto',
    gestureNone: 'Nessuna mano',
    gestureUnknown: 'Non chiaro',
    gestureRock: 'Sasso',
    gesturePaper: 'Carta',
    gestureScissors: 'Forbici',
    statusReady: 'Pronto?',
    statusCameraWait: 'Avvio fotocamera…',
    statusModelWait: 'Caricamento modello mano…',
    statusShoot: 'VIA!',
    statusNoMove: 'Nessun gesto rilevato',
    statusDraw: 'PAREGGIO!',
    statusYouWin: 'HAI VINTO!',
    statusAiWin: 'VINCE L’AI!',
    startRound: 'Inizia round',
    playAgain: 'Gioca ancora',
    controlsHint: 'Mostra sasso, carta o forbici e mantieni il gesto durante il conto alla rovescia.',
    engineError: 'Errore visione',
    loaderTitle: 'Prepariamo lo studio',
    loaderSubtitle: 'Visione MediaPipe locale · al primo avvio scarica ~17 MB, poi resta in cache per partire subito anche offline.',
    phaseEngine: 'Caricamento motore di visione…',
    phaseWasm: 'Caricamento runtime WebAssembly…',
    phaseModel: 'Caricamento modello mano…',
    phaseInit: 'Avvio riconoscitore GPU/CPU…',
    phaseDone: 'Pronto',
    loaderCached: 'In cache · avvio istantaneo',
    loaderLoading: 'Download',
    loaderBytes: '{loaded} / {total} MB',
    loaderErrorTitle: 'Impossibile caricare il modello mano',
    loaderErrorBody: 'Verifica che gli asset locali di visione siano disponibili e riprova.',
    retry: 'Riprova',
    cameraDenied: 'Permesso fotocamera negato. Abilitalo nelle impostazioni del browser e riprova.',
    cameraNotFound: 'Nessuna fotocamera trovata su questo dispositivo.',
    cameraBusy: 'La fotocamera è occupata da un’altra app.',
    cameraUnsupported: 'Accesso alla fotocamera non supportato in questo browser.',
    cameraInsecure: 'La fotocamera richiede HTTPS o localhost.',
    cameraError: 'Impossibile avviare la fotocamera.',
    cameraRetry: 'Riprova fotocamera',
    aiMoveAlt: 'Mossa AI',
    privacyTitle: 'Privato per design',
    privacyText: 'Il modello mano e il runtime WebAssembly sono serviti localmente e messi in cache su questo dispositivo. I fotogrammi vengono elaborati nel browser e mai inviati.',
    footer: 'Un’app Project Kit 2026 · La visione resta sul dispositivo',
    footerProjects: 'Tutti i progetti',
    noscriptTitle: 'JavaScript è necessario',
    noscriptText: 'Sasso Carta Forbici richiede JavaScript per la fotocamera e il modello di visione locale.'
  }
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

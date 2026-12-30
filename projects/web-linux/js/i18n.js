/* WebLinux — EN / IT strings with Project Shell sync */

const DICT = {
  en: {
    skip: 'Skip to content',
    title: 'WebLinux',
    tagline: 'Linux x86 in WebAssembly · local-first',
    bootEyebrow: 'Boot manager',
    bootTitle: 'Choose your kernel',
    bootLead: 'Five boot profiles: from an instant BusyBox shell to a graphical OS. Everything runs on this device, and supported profiles work offline.',
    kernelGroupAria: 'Kernel profiles',
    optionsTitle: 'Boot options',
    ramLabel: 'RAM',
    ramHint: 'Allowed range {min}–{max} MB',
    networkLabel: 'Network relay',
    networkHint: 'WebSocket relay for wget/curl inside the guest',
    customSourceTitle: 'Custom image',
    customSourceHint: 'Upload a bootable x86 ISO, IMG or bzImage, or paste a CORS-enabled URL.',
    customUrlLabel: 'Image URL',
    customUrlPlaceholder: 'https://example.com/image.iso',
    customChooseFile: 'Choose file',
    customNoFile: 'No file selected',
    customFileSelected: 'File: {name}',
    customDeviceLabel: 'Boot device',
    deviceCdrom: 'CD-ROM',
    deviceHda: 'Hard disk',
    deviceFda: 'Floppy',
    deviceBzimage: 'bzImage (kernel)',
    customDisplayLabel: 'Display',
    displaySerial: 'Serial terminal',
    displayVga: 'VGA screen',
    customCmdlineLabel: 'Kernel cmdline',
    customCmdlinePlaceholder: 'optional kernel parameters',
    bootButton: 'Boot {name}',
    badgeRecommended: 'Recommended',
    badgeLightweight: 'Lightweight',
    badgeGui: 'Graphical',
    badgeRetro: 'Retro',
    badgeExperimental: 'Advanced',
    bundledBadge: 'Offline ready',
    customBadge: 'Your image',
    displayShortSerial: 'Serial',
    displayShortVga: 'VGA',
    commandsLabel: 'Commands & tools',
    profileDevDesc: 'Linux 6.8 Buildroot: the recommended balance of speed and tools.',
    profileDevFeat1: 'BusyBox shell + Lua 5.4 scripting',
    profileDevFeat2: 'curl, wget, telnet, ping, tcpdump, socat, links, joe',
    profileDevFeat3: 'Optional network relay and shared /mnt (9p)',
    profileDevFeat4: 'Fast boot, bundled and offline-ready',
    profileNanoDesc: 'Classic Linux 4 Buildroot: lean, simple and predictable.',
    profileNanoFeat1: 'Core BusyBox utilities',
    profileNanoFeat2: 'wget, ping, telnet and host9p /mnt',
    profileNanoFeat3: 'Smallest Linux profile with a serial shell',
    profileNanoFeat4: 'Bundled, offline-ready',
    profileKolibriDesc: 'KolibriOS: an assembly-written graphical OS that boots in seconds.',
    profileKolibriFeat1: 'VGA desktop with mouse support',
    profileKolibriFeat2: 'Built-in apps and games',
    profileKolibriFeat3: 'Tiny 1.4 MB image',
    profileKolibriFeat4: 'No serial terminal (VGA only)',
    profileFreedosDesc: 'FreeDOS 7.22 with DOS tools, editor and retro games.',
    profileFreedosFeat1: 'Classic DOS prompt',
    profileFreedosFeat2: 'nasm, debug, vim, Rogue and demos',
    profileFreedosFeat3: 'Invaders, snake and tetris',
    profileFreedosFeat4: 'Instant boot from a 720 KB floppy',
    profileCustomName: 'Custom / Heavy',
    profileCustomDesc: 'Boot your own x86 image: heavier distros, more commands and libraries.',
    profileCustomFeat1: 'Local file upload or CORS URL',
    profileCustomFeat2: '64–1024 MB RAM, CD/HDD/Floppy/bzImage',
    profileCustomFeat3: 'Serial or VGA display, optional network relay',
    profileCustomFeat4: 'Desktop recommended for heavy images',
    loaderAria: 'Starting virtual machine',
    loadingTitle: 'Preparing {name}',
    stageImage: 'Fetching image',
    stageVerify: 'Verifying integrity',
    stageEngine: 'Loading v86 engine',
    stageBoot: 'Booting kernel',
    stageReady: 'Ready',
    cancelBtn: 'Cancel',
    retryBtn: 'Try again',
    backBtn: 'Back to kernels',
    errorTitle: 'Boot failed',
    errorDownload: 'Download failed. Check your connection and try again.',
    errorHash: 'Image integrity check failed.',
    errorNetwork: 'Network error while fetching the image.',
    errorConfig: 'Could not start the emulator: {message}',
    errorUnsupported: 'This browser does not support WebAssembly.',
    errorCustomMissing: 'Choose a file or enter an image URL.',
    errorCustomBoth: 'Choose either a file or a URL, not both.',
    errorCustomUrl: 'Enter a valid http(s) URL.',
    errorTooLarge: 'Image is larger than 512 MB.',
    errorTooSmall: 'Image is too small to be bootable.',
    errorAborted: 'Boot cancelled.',
    statusLoading: 'Loading',
    statusBooting: 'Booting',
    statusReady: 'Online',
    statusError: 'Error',
    statusStopped: 'Stopped',
    changeKernel: 'Change kernel',
    restart: 'Restart',
    showVga: 'VGA',
    showTerminal: 'Terminal',
    infoBtn: 'Info',
    infoTitle: 'Kernel info',
    infoMemory: 'Memory',
    infoDisplay: 'Display',
    infoSource: 'Source',
    infoFeatures: 'Features',
    infoCommands: 'Commands & tools',
    infoShortcuts: 'Shortcuts',
    shortcutsText: 'Esc: back to chooser · F9: toggle soft keys · Enter: boot selected',
    close: 'Close',
    softkeysAria: 'Special keys',
    keyCtrl: 'Ctrl',
    keyEsc: 'Esc',
    keyTab: 'Tab',
    keyKeyboard: 'Keyboard',
    terminalAria: 'Serial terminal',
    vgaAria: 'VGA screen',
    toastRestart: 'Restarting virtual machine',
    footer: 'Images are cached on this device after download.',
    privacyNote: 'No account, no tracking, no external fonts. xterm.js, v86 and BIOS are bundled locally.'
  },
  it: {
    skip: 'Vai al contenuto',
    title: 'WebLinux',
    tagline: 'Linux x86 in WebAssembly · local-first',
    bootEyebrow: 'Boot manager',
    bootTitle: 'Scegli il tuo kernel',
    bootLead: 'Cinque profili di avvio: dalla shell BusyBox istantanea al sistema grafico. Tutto gira su questo dispositivo e i profili inclusi funzionano offline.',
    kernelGroupAria: 'Profili kernel',
    optionsTitle: 'Opzioni di avvio',
    ramLabel: 'RAM',
    ramHint: 'Intervallo consentito {min}–{max} MB',
    networkLabel: 'Rete via relay',
    networkHint: 'Relay WebSocket per wget/curl dentro il guest',
    customSourceTitle: 'Immagine personalizzata',
    customSourceHint: 'Carica un ISO, IMG o bzImage x86 avviabile, oppure incolla un URL con CORS.',
    customUrlLabel: 'URL immagine',
    customUrlPlaceholder: 'https://esempio.it/immagine.iso',
    customChooseFile: 'Scegli file',
    customNoFile: 'Nessun file selezionato',
    customFileSelected: 'File: {name}',
    customDeviceLabel: 'Dispositivo di boot',
    deviceCdrom: 'CD-ROM',
    deviceHda: 'Disco fisso',
    deviceFda: 'Floppy',
    deviceBzimage: 'bzImage (kernel)',
    customDisplayLabel: 'Display',
    displaySerial: 'Terminale seriale',
    displayVga: 'Schermo VGA',
    customCmdlineLabel: 'Cmdline kernel',
    customCmdlinePlaceholder: 'parametri kernel opzionali',
    bootButton: 'Avvia {name}',
    badgeRecommended: 'Consigliato',
    badgeLightweight: 'Leggero',
    badgeGui: 'Grafico',
    badgeRetro: 'Retrò',
    badgeExperimental: 'Avanzato',
    bundledBadge: 'Offline',
    customBadge: 'Tua immagine',
    displayShortSerial: 'Seriale',
    displayShortVga: 'VGA',
    commandsLabel: 'Comandi e strumenti',
    profileDevDesc: 'Linux 6.8 Buildroot: il compromesso consigliato tra velocità e strumenti.',
    profileDevFeat1: 'Shell BusyBox + scripting Lua 5.4',
    profileDevFeat2: 'curl, wget, telnet, ping, tcpdump, socat, links, joe',
    profileDevFeat3: 'Rete via relay opzionale e /mnt condiviso (9p)',
    profileDevFeat4: 'Avvio rapido, incluso e pronto offline',
    profileNanoDesc: 'Linux 4 Buildroot classico: essenziale, semplice e prevedibile.',
    profileNanoFeat1: 'Utility BusyBox essenziali',
    profileNanoFeat2: 'wget, ping, telnet e /mnt host9p',
    profileNanoFeat3: 'Profilo Linux più piccolo con shell seriale',
    profileNanoFeat4: 'Incluso, pronto offline',
    profileKolibriDesc: 'KolibriOS: sistema grafico scritto in assembly che si avvia in pochi secondi.',
    profileKolibriFeat1: 'Desktop VGA con supporto mouse',
    profileKolibriFeat2: 'App e giochi inclusi',
    profileKolibriFeat3: 'Immagine minuscola da 1,4 MB',
    profileKolibriFeat4: 'Nessun terminale seriale (solo VGA)',
    profileFreedosDesc: 'FreeDOS 7.22 con tool DOS, editor e giochi retrò.',
    profileFreedosFeat1: 'Prompt DOS classico',
    profileFreedosFeat2: 'nasm, debug, vim, Rogue e demo',
    profileFreedosFeat3: 'Invaders, snake e tetris',
    profileFreedosFeat4: 'Avvio istantaneo da floppy da 720 KB',
    profileCustomName: 'Personalizzato / Pesante',
    profileCustomDesc: 'Avvia la tua immagine x86: distro più pesanti, più comandi e librerie.',
    profileCustomFeat1: 'Upload file locale o URL con CORS',
    profileCustomFeat2: '64–1024 MB RAM, CD/HDD/Floppy/bzImage',
    profileCustomFeat3: 'Display seriale o VGA, relay di rete opzionale',
    profileCustomFeat4: 'Desktop consigliato per immagini pesanti',
    loaderAria: 'Avvio macchina virtuale',
    loadingTitle: 'Preparazione {name}',
    stageImage: 'Scaricamento immagine',
    stageVerify: 'Verifica integrità',
    stageEngine: 'Caricamento motore v86',
    stageBoot: 'Avvio del kernel',
    stageReady: 'Pronto',
    cancelBtn: 'Annulla',
    retryBtn: 'Riprova',
    backBtn: 'Torna ai kernel',
    errorTitle: 'Avvio non riuscito',
    errorDownload: 'Download non riuscito. Controlla la connessione e riprova.',
    errorHash: 'Verifica integrità immagine non riuscita.',
    errorNetwork: 'Errore di rete durante il recupero dell’immagine.',
    errorConfig: 'Impossibile avviare l’emulatore: {message}',
    errorUnsupported: 'Questo browser non supporta WebAssembly.',
    errorCustomMissing: 'Scegli un file o inserisci l’URL di un’immagine.',
    errorCustomBoth: 'Scegli un file oppure un URL, non entrambi.',
    errorCustomUrl: 'Inserisci un URL http(s) valido.',
    errorTooLarge: 'L’immagine supera i 512 MB.',
    errorTooSmall: 'L’immagine è troppo piccola per essere avviabile.',
    errorAborted: 'Avvio annullato.',
    statusLoading: 'Caricamento',
    statusBooting: 'Avvio',
    statusReady: 'Online',
    statusError: 'Errore',
    statusStopped: 'Fermo',
    changeKernel: 'Cambia kernel',
    restart: 'Riavvia',
    showVga: 'VGA',
    showTerminal: 'Terminale',
    infoBtn: 'Info',
    infoTitle: 'Info kernel',
    infoMemory: 'Memoria',
    infoDisplay: 'Display',
    infoSource: 'Origine',
    infoFeatures: 'Funzionalità',
    infoCommands: 'Comandi e strumenti',
    infoShortcuts: 'Scorciatoie',
    shortcutsText: 'Esc: torna alla scelta · F9: mostra/nasconde i tasti · Invio: avvia il profilo selezionato',
    close: 'Chiudi',
    softkeysAria: 'Tasti speciali',
    keyCtrl: 'Ctrl',
    keyEsc: 'Esc',
    keyTab: 'Tab',
    keyKeyboard: 'Tastiera',
    terminalAria: 'Terminale seriale',
    vgaAria: 'Schermo VGA',
    toastRestart: 'Riavvio macchina virtuale',
    footer: 'Le immagini vengono salvate su questo dispositivo dopo il download.',
    privacyNote: 'Nessun account, nessun tracciamento, nessun font esterno. xterm.js, v86 e BIOS sono inclusi localmente.'
  }
};

let current = 'en';

function normalizeLang(value) {
  return String(value || '').toLowerCase().slice(0, 2) === 'it' ? 'it' : 'en';
}

export function detectLang() {
  try {
    const stored = (localStorage.getItem('pf.lang') || localStorage.getItem('site_lang') || localStorage.getItem('lang') || '').toLowerCase().slice(0, 2);
    if (DICT[stored]) return stored;
  } catch (err) { /* ignore */ }
  const nav = (typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en').slice(0, 2).toLowerCase();
  return nav === 'it' ? 'it' : 'en';
}

export function initLang(value) {
  current = normalizeLang(value);
  if (typeof document !== 'undefined') document.documentElement.lang = current;
}

export function getLang() {
  return current;
}

export function localeFor(lang) {
  return normalizeLang(lang || current) === 'it' ? 'it-IT' : 'en-US';
}

export function setLang(value) {
  const next = normalizeLang(value);
  const changed = next !== current;
  current = next;
  if (typeof document !== 'undefined') {
    document.documentElement.lang = current;
    applyStatic(document);
  }
  try {
    localStorage.setItem('pf.lang', current);
    localStorage.setItem('site_lang', current);
  } catch (err) { /* ignore */ }
  if (changed && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('wl:langchange', { detail: { lang: current } }));
  }
}

export function t(key, vars, lang) {
  const code = normalizeLang(lang || current);
  let text = (DICT[code] && DICT[code][key]) ?? DICT.en[key] ?? key;
  if (vars && typeof text === 'string') {
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll(`{${name}}`, String(value));
  }
  return text;
}

export function applyStatic(root) {
  if (!root || !root.querySelectorAll) return;
  root.querySelectorAll('[data-i18n]').forEach((node) => { node.textContent = t(node.dataset.i18n); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((node) => { node.placeholder = t(node.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((node) => { node.setAttribute('aria-label', t(node.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach((node) => { node.title = t(node.dataset.i18nTitle); });
}

if (typeof window !== 'undefined') {
  window.addEventListener('project:langchange', (event) => {
    if (event && event.detail && event.detail.lang) setLang(event.detail.lang);
  });
}

export function dictKeys() {
  return { en: Object.keys(DICT.en).sort(), it: Object.keys(DICT.it).sort() };
}

/* Casa Meridiana — IT/EN dictionary. */
const LANG_KEY = 'casameridiana.lang';

const IT = {
  skip: 'Vai al contenuto',
  'app.eyebrow': 'ATELIER DI OROLOGI · COLLEZIONE 01',
  'app.title': 'CASA MERIDIANA',
  'app.subtitle': 'Gabinetto degli orologi · undici pezzi originali',
  'header.clock': 'Ora dell’atelier',
  'header.sound': 'Audio',
  'header.time': 'Time Machine',
  'cabinet.title': 'Il gabinetto',
  'cabinet.count': '{n} pezzi',
  'cabinet.locked': 'Pezzo segreto',
  'cabinet.lockedHint': 'Qualcosa si muove nel Quarzo 84…',
  'stage.front': 'Fronte',
  'stage.back': 'Dorso',
  'stage.explode': 'Esploso',
  'stage.lume': 'Lume',
  'stage.reset': 'Centra',
  'stage.hint': 'Trascina per ruotare · rotella o pizzica per lo zoom',
  'stage.loading': 'Carico il movimento…',
  'stage.error': 'Modello 3D non disponibile',
  'stage.blender': 'GLB Blender',
  'panel.functions': 'Funzioni',
  'panel.tags': 'Complicazioni',
  'panel.readout': 'Lettura',
  'panel.secret': 'Edizione segreta',
  'panel.number': 'N° {n}',
  'panel.original': 'Produzione immaginaria · nessun marchio reale',
  'time.title': 'Time Machine',
  'time.note': 'Sposta data e ora per provare calendario, lune, fusi e sveglie.',
  'time.apply': 'Applica',
  'time.real': 'Ora reale',
  'time.fixed': 'Ora simulata',
  'time.invalid': 'Data non valida',
  'tag.dive': 'Subacqueo', 'tag.steel': 'Acciaio', 'tag.lume': 'Lume', 'tag.300m': '300 m',
  'tag.chrono': 'Cronografo', 'tag.tachymeter': 'Tachimetro', 'tag.leather': 'Pelle',
  'tag.gmt': 'GMT', 'tag.world': 'Fusi orari', 'tag.bracelet': 'Bracciale',
  'tag.moon': 'Fase lunare', 'tag.gold': 'Oro', 'tag.dress': 'Elegante', 'tag.secret': 'Segreto',
  'tag.perpetual': 'Calendario perpetuo', 'tag.calendar': 'Calendario',
  'tag.skeleton': 'Scheletrato', 'tag.tourbillon': 'Tourbillon', 'tag.regulator': 'Regolatore', 'tag.rubber': 'Gomma',
  'tag.pilot': 'Pilota', 'tag.slide-rule': 'Regolo circolare', 'tag.utc': 'UTC',
  'tag.digital': 'Digitale', 'tag.lcd': 'LCD', 'tag.chord': 'Multi-pulsante', 'tag.resin': 'Resina',
  'tag.field': 'Campo', 'tag.compass': 'Bussola', 'tag.bronze': 'Bronzo', 'tag.nato': 'NATO',
  'tag.solar': 'Solare', 'tag.power': 'Riserva',
  'tag.pocket': 'Da taschino', 'tag.astral': 'Astronomico',
  'watch.abisso-300.desc': 'Subacqueo da spedizione con lunetta unidirezionale a 60 scatti, indici al Lume e data a ore 3. Ruotala per misurare il tempo di immersione.',
  'watch.pista-62.desc': 'Cronografo meccanico a tre contatori con scala tachimetrica, pulsanti a pistone e flyback segreto. Ideale per chi conta anche i decimi.',
  'watch.meridiano-24.desc': 'Orologio da viaggio con lancetta GMT a freccia, lunetta 24 ore e dodici città del mondo. L’ora di casa resta al suo posto.',
  'watch.selene.desc': 'Calendario lunare in cassa d’oro con finestra a ore 6. La fase lunare segue il cielo reale e si aggiorna con la Time Machine.',
  'watch.annuario.desc': 'Calendario perpetuo gregoriano con giorno, data, mese e luna. Conosce gli anni bisestili, compreso il 2100 che non lo è.',
  'watch.regolatore-60.desc': 'Quadrante scheletrato con ore e minuti su assi separati, bilanciere visibile e tourbillon da 60 secondi. Carica il movimento e ammira la gabbia.',
  'watch.rotta-9.desc': 'Cronometro da pilota con regolo circolare girevole, scala 24 ore UTC e corona maggiorata. Calcola moltiplicazioni e divisioni come in cabina.',
  'watch.quarzo-84.desc': 'Digitale retrò con schermo LCD, quattro pulsanti laterali, sveglia, crono e timer. Premi più pulsanti insieme: succede qualcosa.',
  'watch.esploratore-43.desc': 'Orologio da campo in bronzo con ghiera bussola, secondi hacking e data. La corona ferma il tempo per una lettura precisa del sole.',
  'watch.solare.desc': 'Quarzo solare in cassa sottile: esponilo alla luce per caricare la riserva, poi lascialo lavorare al buio. Elegante e paziente.',
  'watch.notturno-00.desc': 'Pezzo segreto da taschino: cielo sidereo rotante, fase lunare e ora siderale. Si sblocca solo con il codice dei quattro pulsanti.',
  'ctrl.lumeOn': 'Lume acceso', 'ctrl.lumeOff': 'Lume spento',
  'ctrl.bezelMinus': '− 1 min', 'ctrl.bezelPlus': '+ 1 min', 'ctrl.bezel': 'Lunetta',
  'ctrl.diveElapsed': 'Tempo sull’anello: {n} min', 'ctrl.bezelHint': 'Ruota la lunetta o usa i pulsanti: lo zero segue il minuto corrente.',
  'ctrl.start': 'Start', 'ctrl.stop': 'Stop', 'ctrl.reset': 'Reset', 'ctrl.chrono': 'Cronografo',
  'ctrl.elapsed': 'Tempo trascorso', 'ctrl.tach': 'Tachimetro', 'ctrl.tachValue': '{v} km/h su 1 km',
  'ctrl.tachHint': 'Avvia il crono, fermalo e leggi la velocità media su un chilometro.',
  'ctrl.flybackHint': 'Tieni premuti entrambi i pulsanti per il flyback show.',
  'ctrl.city': 'Città', 'ctrl.local': 'Ora locale', 'ctrl.home': 'Ora della città', 'ctrl.gmtHint': 'La lancetta arancione segue la città scelta; la lunetta compie un giro in 24 ore.',
  'ctrl.phase': 'Fase', 'ctrl.illum': 'Illuminazione', 'ctrl.nextFull': 'Prossima luna piena', 'ctrl.nextNew': 'Prossima luna nuova',
  'ctrl.blueMoon': 'Luna blu', 'ctrl.blueMoonYes': 'Due lune piene questo mese', 'ctrl.blueMoonNo': 'Una sola luna piena questo mese',
  'ctrl.prevDay': '− 1 giorno', 'ctrl.nextDay': '+ 1 giorno', 'ctrl.nextMonth': '+ 1 mese', 'ctrl.nextYear': '+ 1 anno',
  'ctrl.prevMonth': '− 1 mese', 'ctrl.prevYear': '− 1 anno',
  'ctrl.perpetualDate': 'Data', 'ctrl.weekday': 'Giorno', 'ctrl.leap': 'Anno bisestile', 'ctrl.yes': 'Sì', 'ctrl.no': 'No',
  'ctrl.gregorian2100': '2100 non è bisestile: il calendario lo sa.', 'ctrl.perpetual': 'Calendario',
  'ctrl.power': 'Riserva di carica', 'ctrl.wind': 'Carica +12%', 'ctrl.showcase': 'Vetrina accelerata', 'ctrl.showcaseOn': 'Vetrina: movimento accelerato', 'ctrl.balanceHint': 'Tocca tre volte il bilanciere nel modello per la vetrina.', 'ctrl.normal': 'Normale',
  'ctrl.solarSun': 'Al sole', 'ctrl.solarShadeStatus': 'In ombra',
  'ctrl.slide': 'Regolo circolare', 'ctrl.multiply': 'Moltiplica', 'ctrl.divide': 'Dividi', 'ctrl.valueA': 'Valore A', 'ctrl.valueB': 'Valore B', 'ctrl.compute': 'Calcola', 'ctrl.result': 'Risultato', 'ctrl.utc': 'Ora UTC', 'ctrl.slideHint': 'Come sul regolo: ruota la ghiera e moltiplica o dividi due valori.',
  'ctrl.mode': 'Modalità', 'ctrl.alarm': 'Sveglia', 'ctrl.timer': 'Timer', 'ctrl.alarmOn': 'Sveglia attiva', 'ctrl.alarmOff': 'Sveglia spenta',
  'ctrl.btnMode': 'MODE', 'ctrl.btnLight': 'LIGHT', 'ctrl.btnStart': 'START', 'ctrl.btnReset': 'RESET',
  'ctrl.digitalHint': 'Tieni premuti più pulsanti (o tasti M L S R) per gli easter egg.',
  'ctrl.modeTime': 'Ora', 'ctrl.modeDate': 'Data', 'ctrl.modeAlarm': 'Sveglia', 'ctrl.modeChrono': 'Crono', 'ctrl.modeTimer': 'Timer',
  'ctrl.sunBearing': 'Azimut del sole', 'ctrl.compassHint': 'Metodo dell’orologio: metti la lancetta delle ore verso il sole; la bisettrice fra ore e 12 indica il Sud.',
  'ctrl.hacking': 'Corona', 'ctrl.crownPulled': 'Corona estratta: secondi fermati', 'ctrl.crownIn': 'Corona a riposo',
  'ctrl.solarExpose': 'Esponi alla luce', 'ctrl.solarDark': 'Metti al buio', 'ctrl.solarLight': 'Luce intensa', 'ctrl.solarCharge': 'Carica', 'ctrl.solarSleep': 'Risparmio: quadrante in attesa', 'ctrl.solarHint': 'Ogni esposizione aggiunge carica; al buio il quarzo consuma lentamente la riserva.',
  'ctrl.astral': 'Cielo sidereo', 'ctrl.sidereal': 'Tempo siderale', 'ctrl.starRotation': 'Rotazione del cielo', 'ctrl.astralHint': 'Il cielo compie un giro siderale in 23 h 56 m 04 s.',
  'chord.rainbow': 'Onda arcobaleno', 'chord.pixel-rain': 'Pioggia di pixel', 'chord.glitch': 'Glitch countdown', 'chord.wormhole': 'Wormhole',
  'chord.found': 'Easter egg: {name}', 'chord.unlocked': 'Pezzo segreto sbloccato: Notturno 00',
  'toast.favorite': 'Aggiunto ai preferiti', 'toast.unfavorite': 'Rimosso dai preferiti', 'toast.lumeOn': 'Lume acceso', 'toast.lumeOff': 'Lume spento',
  'toast.showcase': 'Vetrina accelerata', 'toast.showcaseOff': 'Vetrina normale', 'toast.flyback': 'Flyback show!', 'toast.saved': 'Preferenza salvata',
  'toast.secretLocked': 'Pezzo segreto ancora sigillato', 'toast.modelError': 'Impossibile caricare il modello 3D',
  'moon.new': 'Luna nuova', 'moon.waxing-crescent': 'Luna crescente', 'moon.first-quarter': 'Primo quarto', 'moon.waxing-gibbous': 'Gibbosa crescente',
  'moon.full': 'Luna piena', 'moon.waning-gibbous': 'Gibbosa calante', 'moon.last-quarter': 'Ultimo quarto', 'moon.waning-crescent': 'Luna calante',
  'weekday.0': 'Domenica', 'weekday.1': 'Lunedì', 'weekday.2': 'Martedì', 'weekday.3': 'Mercoledì', 'weekday.4': 'Giovedì', 'weekday.5': 'Venerdì', 'weekday.6': 'Sabato',
  'month.0': 'gennaio', 'month.1': 'febbraio', 'month.2': 'marzo', 'month.3': 'aprile', 'month.4': 'maggio', 'month.5': 'giugno',
  'month.6': 'luglio', 'month.7': 'agosto', 'month.8': 'settembre', 'month.9': 'ottobre', 'month.10': 'novembre', 'month.11': 'dicembre'
};

const EN = {
  skip: 'Skip to content',
  'app.eyebrow': 'WATCH ATELIER · COLLECTION 01',
  'app.title': 'CASA MERIDIANA',
  'app.subtitle': 'Cabinet of watches · eleven original pieces',
  'header.clock': 'Atelier time',
  'header.sound': 'Sound',
  'header.time': 'Time Machine',
  'cabinet.title': 'The cabinet',
  'cabinet.count': '{n} pieces',
  'cabinet.locked': 'Secret piece',
  'cabinet.lockedHint': 'Something stirs inside Quarzo 84…',
  'stage.front': 'Front',
  'stage.back': 'Back',
  'stage.explode': 'Exploded',
  'stage.lume': 'Lume',
  'stage.reset': 'Centre',
  'stage.hint': 'Drag to turn · wheel or pinch to zoom',
  'stage.loading': 'Loading the movement…',
  'stage.error': '3D model unavailable',
  'stage.blender': 'Blender GLB',
  'panel.functions': 'Functions',
  'panel.tags': 'Complications',
  'panel.readout': 'Readout',
  'panel.secret': 'Secret edition',
  'panel.number': 'No. {n}',
  'panel.original': 'Imaginary manufacture · no real brands',
  'time.title': 'Time Machine',
  'time.note': 'Move the date and time to test calendar, moons, time zones and alarms.',
  'time.apply': 'Apply',
  'time.real': 'Real time',
  'time.fixed': 'Simulated time',
  'time.invalid': 'Invalid date',
  'tag.dive': 'Diver', 'tag.steel': 'Steel', 'tag.lume': 'Lume', 'tag.300m': '300 m',
  'tag.chrono': 'Chronograph', 'tag.tachymeter': 'Tachymeter', 'tag.leather': 'Leather',
  'tag.gmt': 'GMT', 'tag.world': 'World time', 'tag.bracelet': 'Bracelet',
  'tag.moon': 'Moon phase', 'tag.gold': 'Gold', 'tag.dress': 'Dress', 'tag.secret': 'Secret',
  'tag.perpetual': 'Perpetual calendar', 'tag.calendar': 'Calendar',
  'tag.skeleton': 'Skeleton', 'tag.tourbillon': 'Tourbillon', 'tag.regulator': 'Regulator', 'tag.rubber': 'Rubber',
  'tag.pilot': 'Pilot', 'tag.slide-rule': 'Slide rule', 'tag.utc': 'UTC',
  'tag.digital': 'Digital', 'tag.lcd': 'LCD', 'tag.chord': 'Multi-button', 'tag.resin': 'Resin',
  'tag.field': 'Field', 'tag.compass': 'Compass', 'tag.bronze': 'Bronze', 'tag.nato': 'NATO',
  'tag.solar': 'Solar', 'tag.power': 'Power reserve',
  'tag.pocket': 'Pocket watch', 'tag.astral': 'Astronomical',
  'watch.abisso-300.desc': 'Expedition diver with a 60-click unidirectional bezel, Lume markers and a date at 3. Turn the bezel to measure bottom time.',
  'watch.pista-62.desc': 'Three-counter mechanical chronograph with a tachymeter scale, piston pushers and a secret flyback show. For those who count tenths.',
  'watch.meridiano-24.desc': 'Traveller’s watch with an arrow GMT hand, 24-hour bezel and twelve world cities. Home time never leaves its place.',
  'watch.selene.desc': 'Gold-cased moon calendar with an aperture at 6. The moon phase follows the real sky and updates with the Time Machine.',
  'watch.annuario.desc': 'Gregorian perpetual calendar showing day, date, month and moon. It knows leap years, including 2100 which is not one.',
  'watch.regolatore-60.desc': 'Skeleton dial with separate hour and minute axes, a visible balance wheel and a 60-second tourbillon. Wind it and watch the cage turn.',
  'watch.rotta-9.desc': 'Pilot’s chronometer with a rotating circular slide rule, 24-hour UTC scale and oversized crown. Multiply and divide like in a cockpit.',
  'watch.quarzo-84.desc': 'Retro digital with LCD screen, four side buttons, alarm, chrono and timer. Press several buttons together: something happens.',
  'watch.esploratore-43.desc': 'Bronze field watch with compass bezel, hacking seconds and date. Pull the crown to stop time for a precise sun reading.',
  'watch.solare.desc': 'Solar quartz in a slim case: expose it to light to charge the reserve, then let it work in the dark. Elegant and patient.',
  'watch.notturno-00.desc': 'Secret pocket piece: rotating sidereal sky, moon phase and sidereal time. Unlocked only with the four-button chord.',
  'ctrl.lumeOn': 'Lume on', 'ctrl.lumeOff': 'Lume off',
  'ctrl.bezelMinus': '− 1 min', 'ctrl.bezelPlus': '+ 1 min', 'ctrl.bezel': 'Bezel',
  'ctrl.diveElapsed': 'Bezel elapsed: {n} min', 'ctrl.bezelHint': 'Turn the bezel or use the buttons: zero follows the current minute.',
  'ctrl.start': 'Start', 'ctrl.stop': 'Stop', 'ctrl.reset': 'Reset', 'ctrl.chrono': 'Chronograph',
  'ctrl.elapsed': 'Elapsed', 'ctrl.tach': 'Tachymeter', 'ctrl.tachValue': '{v} km/h over 1 km',
  'ctrl.tachHint': 'Start the chrono, stop it and read average speed over one kilometre.',
  'ctrl.flybackHint': 'Hold both pushers for the flyback show.',
  'ctrl.city': 'City', 'ctrl.local': 'Local time', 'ctrl.home': 'City time', 'ctrl.gmtHint': 'The orange hand follows the chosen city; the bezel turns once in 24 hours.',
  'ctrl.phase': 'Phase', 'ctrl.illum': 'Illumination', 'ctrl.nextFull': 'Next full moon', 'ctrl.nextNew': 'Next new moon',
  'ctrl.blueMoon': 'Blue moon', 'ctrl.blueMoonYes': 'Two full moons this month', 'ctrl.blueMoonNo': 'Only one full moon this month',
  'ctrl.prevDay': '− 1 day', 'ctrl.nextDay': '+ 1 day', 'ctrl.nextMonth': '+ 1 month', 'ctrl.nextYear': '+ 1 year',
  'ctrl.prevMonth': '− 1 month', 'ctrl.prevYear': '− 1 year',
  'ctrl.perpetualDate': 'Date', 'ctrl.weekday': 'Weekday', 'ctrl.leap': 'Leap year', 'ctrl.yes': 'Yes', 'ctrl.no': 'No',
  'ctrl.gregorian2100': '2100 is not a leap year: the calendar knows.', 'ctrl.perpetual': 'Calendar',
  'ctrl.power': 'Power reserve', 'ctrl.wind': 'Wind +12%', 'ctrl.showcase': 'Accelerated showcase', 'ctrl.showcaseOn': 'Showcase: movement accelerated', 'ctrl.balanceHint': 'Tap the balance wheel three times on the model for the showcase.', 'ctrl.normal': 'Normal',
  'ctrl.solarSun': 'In sunlight', 'ctrl.solarShadeStatus': 'In shade',
  'ctrl.slide': 'Circular slide rule', 'ctrl.multiply': 'Multiply', 'ctrl.divide': 'Divide', 'ctrl.valueA': 'Value A', 'ctrl.valueB': 'Value B', 'ctrl.compute': 'Compute', 'ctrl.result': 'Result', 'ctrl.utc': 'UTC time', 'ctrl.slideHint': 'Like a slide rule: turn the bezel, multiply or divide two values.',
  'ctrl.mode': 'Mode', 'ctrl.alarm': 'Alarm', 'ctrl.timer': 'Timer', 'ctrl.alarmOn': 'Alarm on', 'ctrl.alarmOff': 'Alarm off',
  'ctrl.btnMode': 'MODE', 'ctrl.btnLight': 'LIGHT', 'ctrl.btnStart': 'START', 'ctrl.btnReset': 'RESET',
  'ctrl.digitalHint': 'Hold several buttons together (or keys M L S R) for easter eggs.',
  'ctrl.modeTime': 'Time', 'ctrl.modeDate': 'Date', 'ctrl.modeAlarm': 'Alarm', 'ctrl.modeChrono': 'Chrono', 'ctrl.modeTimer': 'Timer',
  'ctrl.sunBearing': 'Sun bearing', 'ctrl.compassHint': 'Watch method: point the hour hand at the sun; the bisector between hour hand and 12 is South.',
  'ctrl.hacking': 'Crown', 'ctrl.crownPulled': 'Crown pulled: seconds stopped', 'ctrl.crownIn': 'Crown home',
  'ctrl.solarExpose': 'Expose to light', 'ctrl.solarDark': 'Move to shade', 'ctrl.solarLight': 'Bright light', 'ctrl.solarCharge': 'Charge', 'ctrl.solarSleep': 'Power save: dial asleep', 'ctrl.solarHint': 'Each exposure adds charge; in the dark the quartz slowly drains the reserve.',
  'ctrl.astral': 'Sidereal sky', 'ctrl.sidereal': 'Sidereal time', 'ctrl.starRotation': 'Sky rotation', 'ctrl.astralHint': 'The sky completes a sidereal turn in 23 h 56 m 04 s.',
  'chord.rainbow': 'Rainbow wave', 'chord.pixel-rain': 'Pixel rain', 'chord.glitch': 'Glitch countdown', 'chord.wormhole': 'Wormhole',
  'chord.found': 'Easter egg: {name}', 'chord.unlocked': 'Secret piece unlocked: Notturno 00',
  'toast.favorite': 'Added to favourites', 'toast.unfavorite': 'Removed from favourites', 'toast.lumeOn': 'Lume on', 'toast.lumeOff': 'Lume off',
  'toast.showcase': 'Accelerated showcase', 'toast.showcaseOff': 'Normal showcase', 'toast.flyback': 'Flyback show!', 'toast.saved': 'Preference saved',
  'toast.secretLocked': 'Secret piece still sealed', 'toast.modelError': 'Could not load the 3D model',
  'moon.new': 'New moon', 'moon.waxing-crescent': 'Waxing crescent', 'moon.first-quarter': 'First quarter', 'moon.waxing-gibbous': 'Waxing gibbous',
  'moon.full': 'Full moon', 'moon.waning-gibbous': 'Waning gibbous', 'moon.last-quarter': 'Last quarter', 'moon.waning-crescent': 'Waning crescent',
  'weekday.0': 'Sunday', 'weekday.1': 'Monday', 'weekday.2': 'Tuesday', 'weekday.3': 'Wednesday', 'weekday.4': 'Thursday', 'weekday.5': 'Friday', 'weekday.6': 'Saturday',
  'month.0': 'January', 'month.1': 'February', 'month.2': 'March', 'month.3': 'April', 'month.4': 'May', 'month.5': 'June',
  'month.6': 'July', 'month.7': 'August', 'month.8': 'September', 'month.9': 'October', 'month.10': 'November', 'month.11': 'December'
};

export const DICTS = { it: IT, en: EN };
let current = 'it';
const listeners = [];

function supported(lang) {
  const v = String(lang || '').toLowerCase();
  if (v.startsWith('it')) return 'it';
  if (v.startsWith('en')) return 'en';
  return null;
}

export function getLang() { return current; }

export function initLang() {
  let stored = null;
  try {
    if (window.ProjectShell && typeof window.ProjectShell.getLang === 'function') stored = window.ProjectShell.getLang();
    if (!stored) stored = window.__PROJECT_LANG__ || localStorage.getItem('pf.lang') || localStorage.getItem(LANG_KEY) || localStorage.getItem('site_lang');
  } catch (e) {}
  current = supported(stored) || (navigator.language && supported(navigator.language)) || 'it';
  document.documentElement.lang = current;
  return current;
}

export function setLang(lang) {
  const next = supported(lang);
  if (!next) return current;
  current = next;
  try {
    localStorage.setItem(LANG_KEY, next);
    localStorage.setItem('site_lang', next);
  } catch (e) {}
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn(next));
  return next;
}

export function t(key, vars) {
  let text = (DICTS[current] && DICTS[current][key]) || EN[key] || IT[key] || key;
  if (vars) Object.keys(vars).forEach((name) => {
    text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
  });
  return text;
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
}

export function onLanguageChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.push(fn);
  return () => listeners.splice(listeners.indexOf(fn), 1);
}

export function weekdayName(index, short = false) {
  const full = t('weekday.' + index);
  return short ? full.slice(0, 3) : full;
}

export function monthName(index) {
  return t('month.' + index);
}

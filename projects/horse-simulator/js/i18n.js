/**
 * i18n.js — dizionari IT/EN per The Royal Derby — Liquid Glass Meeting.
 */

import { LANG_KEY } from './config.js';

const IT = {
  skip: 'Vai al contenuto',
  'app.eyebrow': 'EST. 1780 · BRITISH TURF',
  'app.title': 'THE ROYAL DERBY',
  'app.subtitle': 'LIQUID GLASS MEETING · SIMULATORE DI CORSE',

  'hero.tagline': 'Scommetti, guarda la corsa e rivivi il fotofinish in 3D.',
  'hero.lead': 'Otto cavalli e fantini modellati in Blender, quattro ippodromi britannici, quote dinamiche e un replay cinematografico con camera libera. Tutto locale, anche offline.',
  'hero.pillBlender': 'Cavalli Blender 3D',
  'hero.pillBets': '4 tipi di scommessa',
  'hero.pillOffline': 'PWA offline',
  'hero.start': 'Entra nel meeting',
  'hero.continue': 'Continua la carriera',
  'hero.guide': 'Come si gioca',
  'hero.hint': 'Trascina per ruotare il cavallo · frecce tastiera · tema e lingua dalla barra del portfolio',
  'hero.rotateHint': 'Trascina per ruotare · frecce per i frame',
  'hero.resume': 'Carriera salvata · {wallet} · leader {leader} ({points} pt)',
  'hero.fresh': 'Una nuova riunione sta per iniziare con €500 in tesoreria.',
  'hero.badge': 'BLENDER 5.3 · 24 FRAME',

  'header.meeting': 'Meeting',
  'header.weather': 'Meteo',
  'header.ground': 'Terreno',
  'header.wallet': 'Tesoreria',
  'header.help': 'Guida',
  'header.newMeeting': 'Nuova riunione',
  'header.sound': 'Audio',
  'header.soundOn': 'Disattiva audio',
  'header.soundOff': 'Attiva audio',

  'nav.racing': 'CORSA',
  'nav.paddock': 'PADDOCK',
  'nav.results': 'RISULTATI',
  'nav.season': 'STAGIONE',
  'nav.label': 'Sezioni del meeting',

  'course.kicker': 'THE LIQUID GLASS MEETING',
  'course.title': 'Il percorso',
  'course.foot': 'Ascot · Epsom · Newmarket',
  'course.turf': 'Turf · 8 concorrenti · Fotofinish 3D',
  'course.lap': 'Giro {lap}/{laps}',
  'course.clock': 'Tempo',
  'course.bannerHome': 'RETTILINEO FINALE',
  'course.photo': 'FOTOFINISH!',
  'course.trackLabel': 'Pista della corsa ippica',

  'bet.title': 'Scheda scommesse',
  'bet.win': 'Vittoria',
  'bet.place': 'Piazzato',
  'bet.eachway': 'Each-way',
  'bet.forecast': 'Forecast',
  'bet.stake': 'Puntata',
  'bet.back': 'Punta',
  'bet.placed': 'Scommessa accettata',
  'bet.noFunds': 'Saldo insufficiente',
  'bet.clear': 'Azzera puntate',
  'bet.cleared': 'Puntate azzerate',
  'bet.hint': 'Scegli tipo e puntata, poi tocca “+” su un cavallo. Avvia la corsa quando sei pronto.',
  'bet.slip': 'Scheda scommesse',
  'bet.none': 'Nessuna puntata',
  'bet.forecastFirst': 'Forecast: scegli il primo cavallo',
  'bet.forecastSecond': 'Forecast: ora scegli il secondo cavallo',
  'bet.forecastPicked': 'Forecast: {name} è il primo. Scegli il secondo.',
  'bet.statusOpen': '@ {odds}',
  'bet.accepted': '{name} · €{stake} · @ {odds}',

  'board.title': 'Classifica',
  'board.odds': '@ {odds}',
  'board.finished': '{time}s',
  'board.lap': 'Giro {lap} · {time}s',
  'board.rating': 'Val. {rating}',
  'board.betTag': '€{stake} {type}',
  'feed.title': 'Telecronaca live',

  'paddock.title': 'Il paddock',
  'paddock.hint': 'Rinomina i cavalli, scegli i colori delle silks e studia la forma.',
  'horse.portraitAlt': 'Ritratto di {name}',
  'horse.portrait': 'Ritratto di {name}',
  'horse.jockey': 'Fantino',
  'horse.silk': 'Colori',
  'horse.silkLabel': 'Silk {color}',
  'horse.rating': 'Valutazione',
  'horse.speed': 'Velocità',
  'horse.accel': 'Scatto',
  'horse.stamina': 'Resistenza',
  'horse.form': 'Forma',
  'horse.career': 'Corse / Vinte',
  'horse.podiums': 'Podi',
  'horse.best': 'Record',
  'horse.earned': 'Vinto',
  'horse.nameLabel': 'Nome del cavallo',

  'race.start': 'AVVIA LA CORSA',
  'race.reset': 'Azzera',
  'race.countdown': 'Partenza tra',
  'race.go': 'VIA!',
  'race.off': 'E si partono! Via alla Royal Derby!',
  'race.turning': 'Stanno per entrare nel rettilineo finale!',
  'race.photo': 'FOTOFINISH!',
  'race.winner': 'vince la corsa!',
  'race.banner': 'RETTILINEO FINALE',
  'race.newMeeting': 'Nuova riunione',
  'race.inProgress': 'Corsa in corso…',

  'coat.bay': 'Baio',
  'coat.chestnut': 'Castano',
  'coat.black': 'Morello',
  'coat.grey': 'Grigio',

  'result.title': 'IL VERDETTO',
  'result.certificate': 'ROYAL MEETING · VERDETTO UFFICIALE',
  'result.time': 'Tempo del vincitore',
  'result.net': 'Risultato portafoglio',
  'result.noBets': 'Nessuna puntata effettuata.',
  'result.again': 'Nuova corsa',
  'result.stewards': 'Verdetto dei giudici',
  'result.margin': 'Distacco',
  'result.replay': 'Rivedi il fotofinish',
  'result.export': 'Esporta PNG',
  'result.close': 'Chiudi verdetto',
  'result.won': 'Vincente',
  'result.lost': 'Perdente',

  'season.title': 'Classifica stagionale',
  'season.points': 'Punti',
  'season.wins': 'Vinte',
  'season.podiums': 'Podi',
  'season.races': 'Corse',
  'season.trophy': 'Trofei',
  'season.empty': 'Nessuna corsa disputata: la stagione inizia con la prossima partenza.',

  'weather.sun': 'Sole',
  'weather.cloud': 'Nuvoloso',
  'weather.rain': 'Pioggia',
  'weather.wind': 'Vento',
  'ground.firm': 'Fermo',
  'ground.good': 'Buono',
  'ground.soft': 'Morbido',
  'ground.heavy': 'Pesante',
  'course.ascot': 'Ascot',
  'course.epsom': 'Epsom',
  'course.newmarket': 'Newmarket',

  'ui.lang': 'Lingua',
  'ui.sound': 'Audio',
  'ui.export': 'Esporta PNG',
  'ui.replay': 'Replay',
  'ui.play': 'Riproduci',
  'ui.pause': 'Pausa',
  'ui.speed': 'Velocità',
  'ui.camera': 'Camera',
  'ui.angle.front': 'Tribuna',
  'ui.angle.low': 'Bassa',
  'ui.angle.trackside': 'Bordo pista',
  'ui.angle.aerial': 'Aerea',
  'ui.photoFinish': 'PHOTO FINISH',
  'ui.close': 'Chiudi',
  'ui.loading': 'Caricamento del fotofinish Blender…',
  'ui.dragOrbit': 'Trascina per orbitare · rotella o pinch per zoom',
  'ui.modelBlender': 'GLB Blender',
  'ui.modelFallback': 'Modello di riserva',
  'ui.progressLabel': 'Posizione del replay',

  'finish.kicker': 'CAVALLI BLENDER · SLOW MOTION',
  'finish.badge': 'TRIBUNE TARTAN',
  'finish.title': 'FOTOFINISH 3D',
  'finish.sub': 'Trascina per orbitare · cambia camera e velocità',

  'comment.off': 'E si partono! Che partenza, che slancio!',
  'comment.lead': 'è in testa e detta il ritmo!',
  'comment.chase': 'prova a chiudere il gap!',
  'comment.home': 'Stanno per entrare nel rettilineo finale!',
  'comment.photo': 'Che fotofinish! I giudici dovranno decidere!',
  'comment.surge': 'scatta con una falcata poderosa!',
  'comment.lull': 'perde un po’ di ritmo.',
  'comment.overtake': 'supera',
  'comment.lap': 'completa il giro in',

  'help.title': 'Guida al meeting',
  'help.lead': 'Sei pronto per il Royal Derby: scegli una puntata, avvia la corsa e gustati il fotofinish in 3D.',
  'help.betTitle': 'Scommesse',
  'help.betText': 'Vittoria paga se il cavallo arriva primo; Piazzato se entra nei primi tre; Each-way divide la puntata tra vittoria e piazzamento; Forecast richiede i primi due nell’ordine esatto.',
  'help.paddockTitle': 'Paddock',
  'help.paddockText': 'Rinomina i cavalli, cambia i colori delle silks e osserva forma, velocità, scatto e resistenza. I ritratti sono render Blender.',
  'help.replayTitle': 'Fotofinish 3D',
  'help.replayText': 'Dopo il verdetto apri il replay: quattro camere, velocità 0.25×/0.5×/1×, scrub e orbita libera con mouse o dito.',
  'help.shortcutsTitle': 'Tastiera',
  'help.shortcutsText': '1–4 cambia sezione, H apre la guida, Esc chiude dialoghi e replay, frecce sinistra/destra ruotano il cavallo nella schermata iniziale.',
  'help.close': 'Torna al meeting',

  'confirm.title': 'Iniziare una nuova riunione?',
  'confirm.text': 'Le puntate non ancora giocate e la corsa corrente verranno azzerate. Tesoreria, carriera e classifica stagionale restano salvate.',
  'confirm.cancel': 'Annulla',
  'confirm.ok': 'Nuova riunione',

  'toast.betPlaced': 'Scommessa: {name} · €{stake} @ {odds}',
  'toast.betRemoved': 'Puntata rimossa',
  'toast.betsCleared': 'Puntate azzerate',
  'toast.newMeeting': 'Nuova riunione: {course}',
  'toast.exported': 'Verdetto esportato in PNG',
  'toast.resetDone': 'Riunione azzerata',
  'toast.raceStarted': 'Partenza imminente…',
  'toast.raceFinished': 'Corsa conclusa: {name} vince!'
};

const EN = {
  skip: 'Skip to content',
  'app.eyebrow': 'EST. 1780 · BRITISH TURF',
  'app.title': 'THE ROYAL DERBY',
  'app.subtitle': 'LIQUID GLASS MEETING · HORSERACING SIMULATOR',

  'hero.tagline': 'Bet on the meeting, watch the race and replay the 3D photo finish.',
  'hero.lead': 'Eight horses and jockeys modelled in Blender, four British racecourses, live odds and a cinematic replay with free orbit camera. Everything local, even offline.',
  'hero.pillBlender': 'Blender 3D horses',
  'hero.pillBets': '4 bet types',
  'hero.pillOffline': 'Offline PWA',
  'hero.start': 'Enter the meeting',
  'hero.continue': 'Continue career',
  'hero.guide': 'How to play',
  'hero.hint': 'Drag to rotate the horse · arrow keys · theme and language from the portfolio bar',
  'hero.rotateHint': 'Drag to rotate · arrow keys step frames',
  'hero.resume': 'Saved career · {wallet} · leader {leader} ({points} pts)',
  'hero.fresh': 'A fresh meeting is about to begin with €500 in the treasury.',
  'hero.badge': 'BLENDER 5.3 · 24 FRAMES',

  'header.meeting': 'Meeting',
  'header.weather': 'Weather',
  'header.ground': 'Going',
  'header.wallet': 'Treasury',
  'header.help': 'Guide',
  'header.newMeeting': 'New meeting',
  'header.sound': 'Sound',
  'header.soundOn': 'Mute sound',
  'header.soundOff': 'Unmute sound',

  'nav.racing': 'RACING',
  'nav.paddock': 'PADDOCK',
  'nav.results': 'RESULTS',
  'nav.season': 'SEASON',
  'nav.label': 'Meeting sections',

  'course.kicker': 'THE LIQUID GLASS MEETING',
  'course.title': 'The Course',
  'course.foot': 'Ascot · Epsom · Newmarket',
  'course.turf': 'Turf · 8 runners · 3D photo finish',
  'course.lap': 'Lap {lap}/{laps}',
  'course.clock': 'Time',
  'course.bannerHome': 'FINAL FURLONG',
  'course.photo': 'PHOTO FINISH!',
  'course.trackLabel': 'Horse race track',

  'bet.title': 'Betting Slip',
  'bet.win': 'Win',
  'bet.place': 'Place',
  'bet.eachway': 'Each-way',
  'bet.forecast': 'Forecast',
  'bet.stake': 'Stake',
  'bet.back': 'Back',
  'bet.placed': 'Bet accepted',
  'bet.noFunds': 'Insufficient funds',
  'bet.clear': 'Clear bets',
  'bet.cleared': 'Bets cleared',
  'bet.hint': 'Pick a type and stake, then tap “+” on a horse. Start the race when ready.',
  'bet.slip': 'Betting slip',
  'bet.none': 'No bets placed',
  'bet.forecastFirst': 'Forecast: pick the first horse',
  'bet.forecastSecond': 'Forecast: now pick the second horse',
  'bet.forecastPicked': 'Forecast: {name} is first. Pick the second.',
  'bet.statusOpen': '@ {odds}',
  'bet.accepted': '{name} · €{stake} · @ {odds}',

  'board.title': 'Leaderboard',
  'board.odds': '@ {odds}',
  'board.finished': '{time}s',
  'board.lap': 'Lap {lap} · {time}s',
  'board.rating': 'Rating {rating}',
  'board.betTag': '€{stake} {type}',
  'feed.title': 'Live commentary',

  'paddock.title': 'The Paddock',
  'paddock.hint': 'Rename horses, pick silks colours and study their form.',
  'horse.portraitAlt': 'Portrait of {name}',
  'horse.portrait': 'Portrait of {name}',
  'horse.jockey': 'Jockey',
  'horse.silk': 'Silks',
  'horse.silkLabel': 'Silk {color}',
  'horse.rating': 'Rating',
  'horse.speed': 'Speed',
  'horse.accel': 'Acceleration',
  'horse.stamina': 'Stamina',
  'horse.form': 'Form',
  'horse.career': 'Races / Wins',
  'horse.podiums': 'Podiums',
  'horse.best': 'Best',
  'horse.earned': 'Earned',
  'horse.nameLabel': 'Horse name',

  'race.start': 'START RACE',
  'race.reset': 'Reset',
  'race.countdown': 'Off in',
  'race.go': 'GO!',
  'race.off': "And they're off! The Royal Derby is underway!",
  'race.turning': 'They are turning for home!',
  'race.photo': 'A PHOTO FINISH!',
  'race.winner': 'wins the race!',
  'race.banner': 'FINAL FURLONG',
  'race.newMeeting': 'New meeting',
  'race.inProgress': 'Race in progress…',

  'coat.bay': 'Bay',
  'coat.chestnut': 'Chestnut',
  'coat.black': 'Black',
  'coat.grey': 'Grey',

  'result.title': 'THE VERDICT',
  'result.certificate': 'ROYAL MEETING · OFFICIAL VERDICT',
  'result.time': 'Winning time',
  'result.net': 'Wallet result',
  'result.noBets': 'No bets were placed.',
  'result.again': 'Another race',
  'result.stewards': "Stewards' verdict",
  'result.margin': 'Margin',
  'result.replay': 'Replay the photo finish',
  'result.export': 'Export PNG',
  'result.close': 'Close verdict',
  'result.won': 'Winner',
  'result.lost': 'Lost',

  'season.title': 'Season standings',
  'season.points': 'Points',
  'season.wins': 'Wins',
  'season.podiums': 'Podiums',
  'season.races': 'Races',
  'season.trophy': 'Trophies',
  'season.empty': 'No races yet: the season starts with the next off.',

  'weather.sun': 'Sunshine',
  'weather.cloud': 'Cloudy',
  'weather.rain': 'Rain',
  'weather.wind': 'Windy',
  'ground.firm': 'Firm',
  'ground.good': 'Good',
  'ground.soft': 'Soft',
  'ground.heavy': 'Heavy',
  'course.ascot': 'Ascot',
  'course.epsom': 'Epsom',
  'course.newmarket': 'Newmarket',

  'ui.lang': 'Language',
  'ui.sound': 'Sound',
  'ui.export': 'Export PNG',
  'ui.replay': 'Replay',
  'ui.play': 'Play',
  'ui.pause': 'Pause',
  'ui.speed': 'Speed',
  'ui.camera': 'Camera',
  'ui.angle.front': 'Grandstand',
  'ui.angle.low': 'Low',
  'ui.angle.trackside': 'Trackside',
  'ui.angle.aerial': 'Aerial',
  'ui.photoFinish': 'PHOTO FINISH',
  'ui.close': 'Close',
  'ui.loading': 'Loading the Blender photo finish…',
  'ui.dragOrbit': 'Drag to orbit · wheel or pinch to zoom',
  'ui.modelBlender': 'Blender GLB',
  'ui.modelFallback': 'Fallback model',
  'ui.progressLabel': 'Replay position',

  'finish.kicker': 'BLENDER HORSES · SLOW MOTION',
  'finish.badge': 'TARTAN GRANDSTAND',
  'finish.title': '3D PHOTO FINISH',
  'finish.sub': 'Drag to orbit · change camera and speed',

  'comment.off': "And they're off! What a start for the Royal Derby!",
  'comment.lead': 'is in front and dictating the pace!',
  'comment.chase': 'is closing the gap beautifully!',
  'comment.home': 'They are turning for home!',
  'comment.photo': 'What a photo finish! The stewards will decide!',
  'comment.surge': 'surges forward with a mighty stride!',
  'comment.lull': 'loses a little ground.',
  'comment.overtake': 'overtakes',
  'comment.lap': 'completes the lap in',

  'help.title': 'Meeting guide',
  'help.lead': 'Welcome to the Royal Derby: place a bet, start the race and enjoy the 3D photo finish.',
  'help.betTitle': 'Bets',
  'help.betText': 'Win pays if the horse finishes first; Place if it lands in the top three; Each-way splits the stake between win and place; Forecast needs the first two in exact order.',
  'help.paddockTitle': 'Paddock',
  'help.paddockText': 'Rename horses, change silks colours and check form, speed, acceleration and stamina. Portraits are Blender renders.',
  'help.replayTitle': '3D photo finish',
  'help.replayText': 'After the verdict open the replay: four cameras, 0.25×/0.5×/1× speeds, scrubbing and free orbit with mouse or touch.',
  'help.shortcutsTitle': 'Keyboard',
  'help.shortcutsText': '1–4 switch section, H opens the guide, Esc closes dialogs and the replay, left/right arrows rotate the horse on the start screen.',
  'help.close': 'Back to the meeting',

  'confirm.title': 'Start a new meeting?',
  'confirm.text': 'Open bets and the current race will be cleared. Treasury, career and season standings are kept.',
  'confirm.cancel': 'Cancel',
  'confirm.ok': 'New meeting',

  'toast.betPlaced': 'Bet: {name} · €{stake} @ {odds}',
  'toast.betRemoved': 'Bet removed',
  'toast.betsCleared': 'Bets cleared',
  'toast.newMeeting': 'New meeting: {course}',
  'toast.exported': 'Verdict exported as PNG',
  'toast.resetDone': 'Meeting reset',
  'toast.raceStarted': 'Off in a moment…',
  'toast.raceFinished': 'Race over: {name} wins!'
};

const DICTS = { it: IT, en: EN };
let current = 'it';
const listeners = [];

function supported(lang) {
  const value = String(lang || '').toLowerCase();
  if (value.startsWith('it')) return 'it';
  if (value.startsWith('en')) return 'en';
  return null;
}

export function getLang() { return current; }

export function initLang() {
  let stored = null;
  try {
    if (window.ProjectShell && typeof window.ProjectShell.getLang === 'function') stored = window.ProjectShell.getLang();
    if (!stored) stored = window.__PROJECT_LANG__ || localStorage.getItem('pf.lang') || localStorage.getItem(LANG_KEY) || localStorage.getItem('site_lang') || localStorage.getItem('lang');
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
    localStorage.setItem('lang', next);
  } catch (e) {}
  document.documentElement.lang = next;
  listeners.forEach((fn) => fn(next));
  return next;
}

export function t(key, vars) {
  let text = (DICTS[current] && DICTS[current][key]) || EN[key] || key;
  if (vars) Object.keys(vars).forEach((name) => {
    text = text.replace(new RegExp('\\{' + name + '\\}', 'g'), String(vars[name]));
  });
  return text;
}

export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((el) => { el.title = t(el.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-placeholder]').forEach((el) => { el.placeholder = t(el.dataset.i18nPlaceholder); });
  root.querySelectorAll('[data-i18n-aria]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nAria)); });
}

export function onLanguageChange(fn) {
  if (typeof fn !== 'function') return () => {};
  listeners.push(fn);
  return () => listeners.splice(listeners.indexOf(fn), 1);
}

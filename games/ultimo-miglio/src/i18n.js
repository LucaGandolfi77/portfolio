import { createI18n } from '../../_kit/i18n.js';

const it = {
  title: 'Ultimo Miglio', subtitle: 'Dalla consegna al decollo',
  tagline: 'Pedala, guida, scendi, vola. La storia di Nina Ferraro, rider a Ponteviva che vuole diventare pilota.',
  loading: 'Preparo Ponteviva…', failed: 'Non riesco ad avviare la grafica 3D su questo dispositivo.',
  play: 'Gioca', cont: 'Continua', fresh: 'Nuova partita', confirmNew: 'Cancellare i progressi e ricominciare?',
  home: 'Portfolio', how: 'Come si gioca',
  howText: 'Telefono: leva a sinistra per sterzare (a piedi per camminare, in volo anche su e giù), pedali a destra, 🚶 per scendere e salire. Tastiera: frecce o WASD, E scendi/sali, M mappa, Esc pausa. In volo: frecce su/giù per salire e scendere, W gas, S freno.',
  sound: 'Suoni', music: 'Musica', quality: 'Qualità', q_auto: 'Auto', q_low: 'Bassa', q_mid: 'Media', q_high: 'Alta', on: 'sì', off: 'no',
  invert: 'Volo invertito',
  pause: 'Pausa', resume: 'Riprendi', quit: 'Menu', abort: 'Abbandona missione', unstick: 'Rimetti in strada',
  vehicles: 'Mezzo', bike: 'Bici', scooter: 'Scooter', car: 'Auto', van: 'Furgone', plane: 'Aereo',
  workshop: 'Officina di Oreste', engine: 'Motore', brakes: 'Freni', frame: 'Telaio', max: 'al massimo',
  logbook: 'Libretto di Libero', locked: 'Pagina ancora in volo', planes: 'Aeroplanini {n}/{of}',
  chapter: 'Capitolo {n}', talk: 'Parla con {who}', next: 'Avanti', skip: 'Salta', go: 'Vai!',
  free: 'Città libera: cerca gli aeroplanini.', findGiver: 'Raggiungi {who} (freccia gialla)',
  win: 'Missione compiuta', paid: '+{n} €', failTitle: 'Missione fallita',
  fail_time: 'Tempo scaduto.', fail_race: 'Dario è arrivato prima.', fail_broken: 'Il carico si è rotto.', fail_whistle: 'Quagliotti ha fischiato.', fail_caught: 'I vigili ti hanno fermato.',
  retry: 'Riprova', later: 'Più tardi',
  whistle: 'Fischio! Allontanati dai vigili.', escaped: 'Seminati.', fined: 'Multa: {n} €', paper: 'Aeroplanino {n}/{of} · +5 €',
  item: 'Cassetta {n}/{of}', bounce_hard: 'Troppo brusco! Riprova.', bounce_offfield: 'Qui non si atterra.',
  load: 'Carico', gas: 'Gas', brake: 'Freno', map: 'Mappa', close: 'Chiudi', exit: 'Scendi', enter: 'Sali',
  takeoffHint: 'Gas fino a 90 km/h, poi leva in su.', landHint: 'Allineati alla pista, rallenta sotto 120, scendi piano.',
  theEnd: 'Fine', endText: 'Nina Ferraro, pilota di Ponteviva. Multe prese: {fines}. Aeroplanini: {n}/{of}.', keep: 'Continua in città libera',
  alt: 'quota {n} m', rotate: ''
};

const en = {
  title: 'Last Mile', subtitle: 'From doorstep to take-off',
  tagline: 'Pedal, drive, walk, fly. The story of Nina Ferraro, a Ponteviva food rider who wants to be a pilot.',
  loading: 'Setting up Ponteviva…', failed: 'The 3D graphics cannot start on this device.',
  play: 'Play', cont: 'Continue', fresh: 'New game', confirmNew: 'Erase your progress and start over?',
  home: 'Portfolio', how: 'How to play',
  howText: 'Phone: left stick to steer (to walk on foot, and also up and down when flying), pedals on the right, 🚶 to get off and on. Keyboard: arrows or WASD, E get off/on, M map, Esc pause. Flying: up/down arrows climb and sink, W throttle, S brake.',
  sound: 'Sound', music: 'Music', quality: 'Quality', q_auto: 'Auto', q_low: 'Low', q_mid: 'Medium', q_high: 'High', on: 'on', off: 'off',
  invert: 'Inverted flight',
  pause: 'Paused', resume: 'Resume', quit: 'Menu', abort: 'Drop mission', unstick: 'Back on the road',
  vehicles: 'Vehicle', bike: 'Bicycle', scooter: 'Scooter', car: 'Car', van: 'Van', plane: 'Plane',
  workshop: 'Oreste’s workshop', engine: 'Engine', brakes: 'Brakes', frame: 'Frame', max: 'maxed',
  logbook: 'Libero’s log', locked: 'Page still on the wind', planes: 'Paper planes {n}/{of}',
  chapter: 'Chapter {n}', talk: 'Talk to {who}', next: 'Next', skip: 'Skip', go: 'Go!',
  free: 'Free roam: look for the paper planes.', findGiver: 'Reach {who} (yellow arrow)',
  win: 'Mission complete', paid: '+€{n}', failTitle: 'Mission failed',
  fail_time: 'Out of time.', fail_race: 'Dario got there first.', fail_broken: 'The load broke.', fail_whistle: 'Quagliotti blew the whistle.', fail_caught: 'The wardens stopped you.',
  retry: 'Retry', later: 'Later',
  whistle: 'Whistle! Get away from the wardens.', escaped: 'Lost them.', fined: 'Fine: €{n}', paper: 'Paper plane {n}/{of} · +€5',
  item: 'Box {n}/{of}', bounce_hard: 'Too rough! Try again.', bounce_offfield: 'No landing here.',
  load: 'Load', gas: 'Gas', brake: 'Brake', map: 'Map', close: 'Close', exit: 'Get off', enter: 'Get on',
  takeoffHint: 'Throttle to 90 km/h, then stick up.', landHint: 'Line up with the runway, slow below 120, sink gently.',
  theEnd: 'The end', endText: 'Nina Ferraro, pilot of Ponteviva. Fines collected: {fines}. Paper planes: {n}/{of}.', keep: 'Keep roaming',
  alt: 'altitude {n} m', rotate: ''
};

export const i18n = createI18n({ it, en }, 'it');
export const t = (key, vars) => i18n.t(key, vars);
export const pick = (o) => (typeof o === 'string' ? o : o[i18n.getLang()]);

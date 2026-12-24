/* Interface language (English / Italian). The poems, names and inscriptions always stay in
 * Masters' original English; only the interface, the clues and our own texts are translated.
 */
import { createI18n } from '../../../_kit/i18n.js';
import { BENCHES, LANDMARKS } from '../data/anthology.js';

const en = {
  title: {
    eyebrow: 'Edgar Lee Masters · Complete 1915/1916 Edition',
    subtitle: 'Voices on the Hill',
    lede: 'Carry your brass lantern across the complete Oak Hill Cemetery: all 246 poems, from The Hill to the Epilogue. Follow landmark clues past the stone fountain, hillside chapel, weeping angel, cypresses and river pavilion to read the entire book in order, rest on stone benches, meet the living, and light the hill one candle at a time.',
    loading: 'Carving 246 monuments & lighting the lantern…',
    preparing: 'Preparing the Hill…',
    failed: 'WebGL or 3D assets could not be initialized.',
    enter: 'Enter Oak Hill Cemetery',
    back: 'Return to the Hill ({n}/{total})',
    hint: 'Walk: W A S D / Click ground · Read, Sit or Talk: E · Book: B · Map: M · Photo: P · Orbit: Drag',
    home: '← Back to Games Archive',
    offline: '100% Offline 3D PWA · Blender & Three.js',
  },
  hud: {
    unlocked: '{n} / {total} Book Unlocked', candles: '🕯 {n}',
    step: 'Pilgrimage · #{n} of {total}', stepDone: 'Pilgrimage Complete · {total}/{total2}',
    allRead: 'Every poem read in order!', allReadTip: 'Rest on any stone bench and open the Book to reread the whole Anthology.',
    moreClues: '+ More Clues', whisperClue: '+ Poetic Whisper', openMission: 'Pilgrimage ↗', toggleClues: 'Toggle mission clues',
    book: 'Book', map: 'Map', photo: 'Photo', settings: 'Settings', guide: 'Spirit motes guiding to #{n} {name}', guideStop: 'Stop lantern guide',
  },
  time: { dusk: 'Dusk', night: 'Night', dawn: 'Dawn', cycle: 'Living hours', change: 'Change the time of day' },
  weather: { auto: 'Changing', clear: 'Clear', wind: 'Windy', rain: 'Rain', snow: 'Snow' },
  quality: { auto: 'Auto', high: 'High', medium: 'Medium', low: 'Low', setAuto: 'Graphics: Auto ({tier}), resolution adapts to keep motion smooth.', set: 'Graphics: {tier}.' },
  settings: {
    title: 'Settings', time: 'Time of day', weather: 'Weather', quality: 'Graphics', sound: 'Sound', whispers: 'Voices near the stones',
    threads: 'Threads of light', voice: 'Read poems aloud', language: 'Language', on: 'On', off: 'Off', close: 'Close',
    note: 'The poems always stay in Masters’ original English.',
  },
  prompt: { sit: 'Sit & Rest on Bench [E]', target: 'Pilgrimage Target · Read Epitaph [E]', again: 'Unlocked in Book · Read again [E]', sealed: 'Sealed Page · Read Epitaph [E]', talk: '{role} · Talk [E]' },
  bench: { resting: 'Resting on {name}', read: '📖 Read Anthology', stand: 'Stand Up [E]', view: '🎞 Change view', view0: 'Your own view', view1: 'The long view', view2: 'A quiet profile', view3: 'Over the shoulder' },
  toast: {
    begin: 'Begin your Pilgrimage at the Oak Hill Iron Arch (#1 The Hill).', complete: 'Pilgrimage complete! All {total} poems read in order.',
    step: 'Pilgrimage #{n} complete! Next clue: #{next} {name}.', thread: 'Story thread uncovered: {name}', page: 'Page #{n} ({name}) unlocked in the Book!',
    candle: 'Candle & wildflowers left for {name}.', follow: 'Follow the golden spirit motes to {name}.', walked: 'Walked to {name}.', soul: 'this soul',
    others: 'Someone from town has left a candle too.',
  },
  reader: {
    book: 'Book #{n} of {total}', carved: 'Chiseled on the Stone', voice: 'The Voice Beneath the Hill', echoes: 'Echoes on the Hill',
    candle: '🕯 Leave Candle & Wildflowers', lit: '🕯 Candle & Wildflowers Lit', hear: '♪ Hear Voice', stop: '◼ Stop Voice', open: '📖 View in Book', close: 'Close epitaph',
    openBook: 'Open Book', clue: 'Clue', guiding: 'Guiding', follow: 'Follow →',
    advanced: 'Pilgrimage Advanced!', advancedText: 'Page #{n} unlocked in order. Next in the book:', done: 'Pilgrimage Complete!', doneText: 'You have read all {total} poems of Spoon River Anthology in order!',
  },
  journal: {
    progress: '{n} / {total} Unlocked in Book · Pilgrimage #{step} · {candles} Candles Lit', close: 'Close journal',
    tabBook: '📖 The Book (246)', tabMission: '🧭 Pilgrimage', tabThreads: '🧵 Story Threads', tabMap: '🗺 Landmark Map',
    search: 'Search poem or #…', all: 'All', unlocked: 'Unlocked', locked: 'Locked', none: 'No poems match this filter yet.',
    prev: '← Prev', next: 'Next →', page: 'Page {n} of {total}', active: 'Active Pilgrimage Step', walk: 'Walk to Grave',
    sealed: 'This page of the Anthology is sealed. Find and read this grave on Oak Hill to unlock the poem.', seek: 'Where to Seek This Tomb',
    guide: 'Guide Lantern with Spirit Motes →', pureTip: 'Pure Clue Mode is active: follow the cemetery landmarks by sight, or disable Pure Clue Mode in the Pilgrimage tab for spirit motes.',
    poems: 'Poems #{a} to #{b}', complete: 'Pilgrimage Complete', completeTitle: 'All {total} Poems Read in Order',
    completeText: 'You have walked Oak Hill from The Hill through every epitaph to the Epilogue. Rest on any stone bench and open the Book tab to revisit every verse.',
    acts: 'Pilgrimage Acts (In Book Order)', step: 'Pilgrimage · Step #{n} of {total}', pct: '{n}% complete', seekGrave: 'Seek the Grave of {name}',
    rule: 'Read every poem of Spoon River Anthology in exact book order using only landmark and tombstone suggestions.', clue: 'Clue {n}',
    reveal: '+ Reveal Another Suggestion ({n}/3)', pureOn: '🧭 Pure Clue Mode: ON', pureOff: '✨ Spirit Assist: ON', summon: 'Summon Spirit Motes →',
    mapTip: 'Landmarks (◆) and Stone Benches (🪑) help you orient your clue hunt.', mapPure: 'Only unlocked graves are pinned in Pure Clue Mode.', mapFree: 'Tap any grave pin to inspect or guide your lantern.',
    candleLit: 'Candle lit', openBook: 'Open in Book', walkHere: 'Walk Here', guideTo: 'Guide Lantern →', river: 'SPOON RIVER',
    threadsIntro: 'Some of these voices are answering one another. Read two neighbours of the same story and a thread of light will join their stones on the hill.',
    threadOpen: 'Walk among the stones to connect every voice in this story.', unknown: 'A voice not heard yet', threadsMap: 'Map of the story threads',
  },
  photo: { title: 'Photo mode', filter: 'Film', none: 'As it is', sepia: 'Sepia 1915', silver: 'Silver plate', autochrome: 'Autochrome', cyan: 'Cyanotype', shoot: '📷 Take the picture', figure: 'Chronicler', exit: 'Done', saved: 'Picture saved.', failed: 'The picture could not be saved.', caption: 'Oak Hill, Spoon River', help: 'Drag to look around, scroll or pinch to move closer.', closer: 'Closer', farther: 'Farther' },
  talk: { next: 'Go on →', bye: 'Goodbye', clue: 'You are after {name}, are you? {clue}', clueDone: 'You have heard them all, in order. I take my hat off, and it is a cold evening for it.',
    candles0: 'The hill is dark tonight. One candle would change that.', candles: '{own} candles from you, {others} from the town. I counted them on my way up.',
    sky: { clear: 'Clear sky. No good for kites, good for stars.', wind: 'Now that is a wind! Hold on to your hat.', rain: 'It is raining in the river. That is a joke of my pa’s.', snow: 'If you stand still long enough the snow thinks you are a statue.' } },
};

const it = {
  title: {
    eyebrow: 'Edgar Lee Masters · Edizione completa 1915/1916',
    subtitle: 'Voci sulla collina',
    lede: 'Porta la tua lanterna d’ottone attraverso tutto il cimitero di Oak Hill: 246 poesie, da The Hill fino all’Epilogue. Segui gli indizi oltre la fontana di pietra, la cappella, l’angelo piangente, i cipressi e il padiglione sul fiume per leggere il libro in ordine, riposa sulle panchine, incontra i vivi e accendi la collina una candela alla volta.',
    loading: 'Si scolpiscono 246 monumenti e si accende la lanterna…',
    preparing: 'La collina si prepara…',
    failed: 'Non è stato possibile avviare WebGL o caricare i modelli 3D.',
    enter: 'Entra nel cimitero di Oak Hill',
    back: 'Torna sulla collina ({n}/{total})',
    hint: 'Cammina: W A S D / clic a terra · Leggi, siediti o parla: E · Libro: B · Mappa: M · Foto: P · Ruota: trascina',
    home: '← Torna all’archivio dei giochi',
    offline: 'PWA 3D del tutto offline · Blender e Three.js',
  },
  hud: {
    unlocked: '{n} / {total} pagine aperte', candles: '🕯 {n}',
    step: 'Pellegrinaggio · n. {n} di {total}', stepDone: 'Pellegrinaggio compiuto · {total}/{total2}',
    allRead: 'Tutte le poesie lette in ordine!', allReadTip: 'Riposa su una panchina e apri il Libro per rileggere tutta l’Antologia.',
    moreClues: '+ Altri indizi', whisperClue: '+ Sussurro poetico', openMission: 'Pellegrinaggio ↗', toggleClues: 'Mostra o nascondi gli indizi',
    book: 'Libro', map: 'Mappa', photo: 'Foto', settings: 'Impostazioni', guide: 'Le lucciole guidano al n. {n} {name}', guideStop: 'Ferma la guida',
  },
  time: { dusk: 'Crepuscolo', night: 'Notte', dawn: 'Alba', cycle: 'Ore vive', change: 'Cambia l’ora del giorno' },
  weather: { auto: 'Variabile', clear: 'Sereno', wind: 'Vento', rain: 'Pioggia', snow: 'Neve' },
  quality: { auto: 'Auto', high: 'Alta', medium: 'Media', low: 'Bassa', setAuto: 'Grafica: Auto ({tier}), la risoluzione si adatta per restare fluida.', set: 'Grafica: {tier}.' },
  settings: {
    title: 'Impostazioni', time: 'Ora del giorno', weather: 'Tempo', quality: 'Grafica', sound: 'Suono', whispers: 'Voci vicino alle lapidi',
    threads: 'Fili di luce', voice: 'Leggi le poesie ad alta voce', language: 'Lingua', on: 'Sì', off: 'No', close: 'Chiudi',
    note: 'Le poesie restano sempre nell’inglese originale di Masters.',
  },
  prompt: { sit: 'Siediti sulla panchina [E]', target: 'Meta del pellegrinaggio · Leggi [E]', again: 'Già nel Libro · Rileggi [E]', sealed: 'Pagina sigillata · Leggi l’epitaffio [E]', talk: '{role} · Parla [E]' },
  bench: { resting: 'In riposo: {name}', read: '📖 Leggi l’Antologia', stand: 'Alzati [E]', view: '🎞 Cambia vista', view0: 'La tua vista', view1: 'Lo sguardo lungo', view2: 'Un profilo quieto', view3: 'Da sopra la spalla' },
  toast: {
    begin: 'Comincia il pellegrinaggio dall’arco di ferro di Oak Hill (n. 1, The Hill).', complete: 'Pellegrinaggio compiuto! Tutte le {total} poesie lette in ordine.',
    step: 'Tappa n. {n} compiuta! Prossimo indizio: n. {next} {name}.', thread: 'Filo narrativo svelato: {name}', page: 'Pagina n. {n} ({name}) aperta nel Libro!',
    candle: 'Candela e fiori di campo lasciati per {name}.', follow: 'Segui le lucciole dorate fino a {name}.', walked: 'Sei arrivato da {name}.', soul: 'quest’anima',
    others: 'Anche qualcuno del paese ha lasciato una candela.',
  },
  reader: {
    book: 'Libro n. {n} di {total}', carved: 'Inciso sulla pietra', voice: 'La voce sotto la collina', echoes: 'Echi sulla collina',
    candle: '🕯 Lascia candela e fiori', lit: '🕯 Candela e fiori accesi', hear: '♪ Ascolta', stop: '◼ Ferma la voce', open: '📖 Vedi nel Libro', close: 'Chiudi l’epitaffio',
    openBook: 'Apri il Libro', clue: 'Indizio', guiding: 'In guida', follow: 'Segui →',
    advanced: 'Il pellegrinaggio avanza!', advancedText: 'Pagina n. {n} aperta in ordine. La prossima nel libro:', done: 'Pellegrinaggio compiuto!', doneText: 'Hai letto in ordine tutte le {total} poesie della Spoon River Anthology!',
  },
  journal: {
    progress: '{n} / {total} pagine aperte · Pellegrinaggio n. {step} · {candles} candele accese', close: 'Chiudi il diario',
    tabBook: '📖 Il Libro (246)', tabMission: '🧭 Pellegrinaggio', tabThreads: '🧵 Fili narrativi', tabMap: '🗺 Mappa dei luoghi',
    search: 'Cerca poesia o n.…', all: 'Tutte', unlocked: 'Aperte', locked: 'Sigillate', none: 'Nessuna poesia per questo filtro.',
    prev: '← Prec.', next: 'Succ. →', page: 'Pagina {n} di {total}', active: 'Tappa attuale', walk: 'Vai alla tomba',
    sealed: 'Questa pagina dell’Antologia è sigillata. Trova e leggi questa tomba a Oak Hill per aprire la poesia.', seek: 'Dove cercare questa tomba',
    guide: 'Guida la lanterna con le lucciole →', pureTip: 'La modalità Solo indizi è attiva: orientati con i luoghi del cimitero, oppure disattivala nella scheda Pellegrinaggio per avere le lucciole.',
    poems: 'Poesie dalla n. {a} alla n. {b}', complete: 'Pellegrinaggio compiuto', completeTitle: 'Tutte le {total} poesie lette in ordine',
    completeText: 'Hai percorso Oak Hill da The Hill, attraverso ogni epitaffio, fino all’Epilogue. Riposa su una panchina e apri il Libro per ritrovare ogni verso.',
    acts: 'Atti del pellegrinaggio (in ordine di libro)', step: 'Pellegrinaggio · Tappa n. {n} di {total}', pct: '{n}% compiuto', seekGrave: 'Cerca la tomba di {name}',
    rule: 'Leggi tutte le poesie della Spoon River Anthology nell’ordine esatto del libro, seguendo solo luoghi e lapidi.', clue: 'Indizio {n}',
    reveal: '+ Rivela un altro indizio ({n}/3)', pureOn: '🧭 Solo indizi: SÌ', pureOff: '✨ Aiuto delle lucciole: SÌ', summon: 'Chiama le lucciole →',
    mapTip: 'I luoghi (◆) e le panchine (🪑) ti aiutano a orientarti tra gli indizi.', mapPure: 'In modalità Solo indizi sono segnate solo le tombe già aperte.', mapFree: 'Tocca una tomba per vederla o farti guidare.',
    candleLit: 'Candela accesa', openBook: 'Apri nel Libro', walkHere: 'Vai qui', guideTo: 'Guida la lanterna →', river: 'SPOON RIVER',
    threadsIntro: 'Alcune di queste voci si rispondono. Leggi due vicini della stessa storia e un filo di luce unirà le loro pietre sulla collina.',
    threadOpen: 'Cammina tra le pietre per collegare tutte le voci di questa storia.', unknown: 'Una voce non ancora ascoltata', threadsMap: 'Mappa dei fili narrativi',
  },
  photo: { title: 'Modalità foto', filter: 'Pellicola', none: 'Com’è', sepia: 'Seppia 1915', silver: 'Lastra d’argento', autochrome: 'Autocromia', cyan: 'Cianotipia', shoot: '📷 Scatta', figure: 'Cronista', exit: 'Fine', saved: 'Foto salvata.', failed: 'Non è stato possibile salvare la foto.', caption: 'Oak Hill, Spoon River', help: 'Trascina per guardarti attorno, usa la rotella o pizzica per avvicinarti.', closer: 'Avvicina', farther: 'Allontana' },
  talk: { next: 'Continua →', bye: 'Arrivederci', clue: 'Cerchi {name}, vero? {clue}', clueDone: 'Li hai ascoltati tutti, in ordine. Mi tolgo il cappello, e stasera fa pure freddo.',
    candles0: 'La collina è buia stasera. Basterebbe una candela.', candles: 'Candele: {own} sue, {others} del paese. Le ho contate salendo.',
    sky: { clear: 'Sereno. Niente di buono per gli aquiloni, ottimo per le stelle.', wind: 'Questo sì che è vento! Tieniti il cappello.', rain: 'Piove nel fiume. È una battuta di mio papà.', snow: 'Se stai fermo abbastanza, la neve ti prende per una statua.' } },
};

export const DICT = { en, it };

const browserLang = typeof navigator !== 'undefined' && /^it\b/i.test(navigator.language || '') ? 'it' : 'en';
export const i18n = createI18n(DICT, browserLang);
export const t = i18n.t;

/* ---------- Place names and generated clues ---------- */
const PREP = {
  di: { il: 'del ', lo: 'dello ', la: 'della ', "l'": 'dell’', '': 'di ' },
  a: { il: 'al ', lo: 'allo ', la: 'alla ', "l'": 'all’', '': 'a ' },
  da: { il: 'dal ', lo: 'dallo ', la: 'dalla ', "l'": 'dall’', '': 'da ' },
};
const withPrep = (prep, [art, noun]) => PREP[prep][art] + noun;

const PLACES_IT = {
  'lm-arch': ["l'", 'arco di ferro di Oak Hill', 'Arco di ferro'],
  'lm-cypress-w': ['il', 'viale occidentale dei cipressi', 'Cipressi'],
  'lm-cypress-e': ['il', 'viale orientale dei cipressi', 'Cipressi'],
  'lm-chisel': ['il', 'banco dello scalpellino', 'Scalpellino'],
  'lm-fountain': ['la', 'fontana di pietra', 'Fontana'],
  'lm-sundial': ['la', 'meridiana d’ottone', 'Meridiana'],
  'lm-bridge': ['il', 'ponticello di pietra', 'Ponticello'],
  'lm-oak': ['la', 'grande quercia d’autunno', 'Grande quercia'],
  'lm-chapel': ['la', 'cappella sul pendio', 'Cappella'],
  'lm-angel': ["l'", 'angelo piangente', 'Angelo piangente'],
  'lm-willow': ['la', 'conca dei salici piangenti', 'Salici'],
  'lm-cross': ['il', 'poggio della croce celtica', 'Croce celtica'],
  'lm-pines': ['il', 'boschetto dei pini sussurranti', 'Pini'],
  'lm-mausoleum': ['il', 'vecchio mausoleo di famiglia', 'Mausoleo'],
  'lm-gazebo': ['il', 'padiglione sul fiume', 'Padiglione'],
};
const BENCHES_IT = {
  'bench-arch': ['la', 'panchina del viale dei cipressi', 'Sotto i cipressi scuri, accanto all’ingresso di Oak Hill.'],
  'bench-fountain': ['la', 'panchina della fontana', 'In ascolto del silenzio attorno alla fontana di pietra.'],
  'bench-sundial': ['la', 'panchina della meridiana', 'Accanto alla meridiana d’ottone, sul prato a ovest.'],
  'bench-chapel': ['la', 'panchina della cappella', 'Una calda luce d’ambra scende dalle finestre della cappella.'],
  'bench-angel': ['la', 'panchina dell’angelo', 'Nell’ombra quieta dell’angelo di marmo.'],
  'bench-willow': ['la', 'panchina dei salici', 'Sotto i rami pendenti del bosco degli innamorati.'],
  'bench-mausoleum': ['la', 'panchina della terrazza di marmo', 'Tra gli obelischi di marmo e la vecchia tomba di famiglia.'],
  'bench-river': ['la', 'panchina sul fiume', 'Lo sguardo sul nastro dello Spoon River, laggiù in fondo.'],
};
const DISTRICTS_IT = {
  gate: 'Il cancello e il viale dei cipressi',
  fountain: 'La piazza della fontana e la meridiana',
  chapel: 'La cappella e la piazza dell’angelo',
  grove: 'Il bosco degli innamorati e dei sognatori',
  terrace: 'La terrazza di marmo e il mausoleo',
  crest: 'Il ciglio sul fiume e il padiglione',
};
const STONES_IT = {
  'the grand wrought-iron Oak Hill entrance archway': 'il grande arco d’ingresso in ferro battuto di Oak Hill',
  'a weathered rounded-top limestone headstone': 'una lapide di calcare consumata, dalla cima tonda',
  'a tall pointed Gothic Revival headstone': 'un’alta lapide neogotica a punta',
  'a marble winged angel statue on a granite pedestal': 'un angelo di marmo su un piedistallo di granito',
  'a sculpted marble lectern bearing an open stone book': 'un leggio di marmo con un libro di pietra aperto',
  'a carved limestone Celtic ring-cross': 'una croce celtica di calcare scolpito',
  'a marble block topped by an urn with a flowering weed': 'un blocco di marmo con un’urna in cui fiorisce un’erbaccia',
  'a low, sunken, unmarked mossy stone': 'una pietra bassa e muscosa, affondata e senza nome',
  'a fluted marble column topped by a draped classical urn': 'una colonna di marmo con un’urna classica drappeggiata',
  'a tall stepped marble obelisk': 'un alto obelisco di marmo a gradoni',
  'a warm sandstone tablet carved with a fiddle and clover': 'una lastra di arenaria con un violino e del trifoglio',
  'a chiseled marble boat with a furled sail': 'una barca di marmo con la vela ammainata',
};
const DIRS_IT = {
  north: 'nord', south: 'sud', east: 'est', west: 'ovest',
  northeast: 'nord-est', northwest: 'nord-ovest', southeast: 'sud-est', southwest: 'sud-ovest',
};
const LM_BY_NAME = Object.fromEntries(LANDMARKS.map(l => [l.name, PLACES_IT[l.id]]));
const LM_BY_SHORT = Object.fromEntries(LANDMARKS.map(l => [l.short, PLACES_IT[l.id]]));
const BENCH_BY_NAME = Object.fromEntries(BENCHES.map(b => [b.name, BENCHES_IT[b.id]]));
const DIR = 'north(?:east|west)?|south(?:east|west)?|east|west';

/** Italian version of a generated clue; falls back to the English one if its shape is unknown. */
export function translateClue(clue, district) {
  let m = clue.match(/^A whisper drifts from the stone: (.*)$/s);
  if (m) return `Un sussurro sale dalla pietra: ${m[1]}`;
  m = clue.match(new RegExp(`^Not far from the (.+), lying (${DIR}) of (.+)\\.$`));
  if (m && BENCH_BY_NAME[m[1]] && LM_BY_NAME[m[3]]) {
    return `Non lontano ${withPrep('da', BENCH_BY_NAME[m[1]])}, a ${DIRS_IT[m[2]]} ${withPrep('di', LM_BY_NAME[m[3]])}.`;
  }
  m = clue.match(new RegExp(`^Walk (${DIR}) from (.+) \\(roughly (\\d+) paces from (.+)\\)\\.$`));
  if (m && LM_BY_NAME[m[2]] && LM_BY_SHORT[m[4]]) {
    return `Cammina verso ${DIRS_IT[m[1]]} partendo ${withPrep('da', LM_BY_NAME[m[2]])} (circa ${m[3]} passi ${withPrep('da', LM_BY_SHORT[m[4]])}).`;
  }
  m = clue.match(new RegExp(`^In .+?: look for (.+), (right beside|a short walk (${DIR}) of|(${DIR}) of) (.+)\\.$`));
  if (m && STONES_IT[m[1]] && LM_BY_NAME[m[5]]) {
    const place = LM_BY_NAME[m[5]];
    const where = m[2] === 'right beside' ? `proprio accanto ${withPrep('a', place)}`
      : m[3] ? `a pochi passi, a ${DIRS_IT[m[3]]} ${withPrep('di', place)}` : `a ${DIRS_IT[m[4]]} ${withPrep('di', place)}`;
    return `${DISTRICTS_IT[district]}: cerca ${STONES_IT[m[1]]}, ${where}.`;
  }
  return clue;
}

const isIt = () => i18n.getLang() === 'it';
export const clueText = (monument, index) => (isIt() ? translateClue(monument.clues[index], monument.district) : monument.clues[index]);
export const districtName = d => (d ? (isIt() ? DISTRICTS_IT[d.id] || d.name : d.name) : 'Oak Hill');
export const landmarkShort = lm => (isIt() ? PLACES_IT[lm.id]?.[2] || lm.short : lm.short);
export const benchName = b => (isIt() && BENCHES_IT[b.id] ? BENCHES_IT[b.id][1].replace(/^./, c => c.toUpperCase()) : b.name);
export const benchNote = b => (isIt() && BENCHES_IT[b.id] ? BENCHES_IT[b.id][2] : b.viewNote);
/** Texts stored side by side, e.g. { en: '…', it: '…' }. */
export const pick = o => o[i18n.getLang()] ?? o.en;

const THREADS_IT = {
  'mcgee-marriage': ['La persecuzione dei McGee', 'Marito e moglie riposano fianco a fianco, e ognuno accusa l’altro di un volto scavato da una crudeltà silenziosa.'],
  'irony-in-marble': ['Un’urna e una pietra senza nome', 'L’ubriacone del paese riposa sotto il marmo e un’erbaccia in fiore, mentre il giudice erudito giace lì accanto senza un nome.'],
  'minerva-tragedy': ['La caduta di Minerva Jones', 'Tre tombe raccontano la catena di dolore che va da una poetessa derisa a un medico rovinato e alla moglie che non perdona.'],
  'greene-secret': ['Il segreto di Hamilton Greene', 'Uno statista loda la sua nobile stirpe, mentre la vera madre piange piano dietro l’obelisco.'],
  'pantier-chemistry': ['Ossigeno e idrogeno', 'Il farmacista osserva come due anime oneste, mescolate, si siano rovinate a vicenda; e poi c’è un cane fedele.'],
  'false-chronicles': ['Le false cronache delle pietre', 'Lo scalpellino incideva quello che i vivi pagavano, «Pro Patria» e una vela ammainata, mentre i morti confessano la verità.'],
  'heart-of-spoon-river': ['Musica della prateria dell’Illinois', 'Voci che hanno amato la vita, le risate, il sidro d’autunno e la repubblica che risorge dalla polvere della prateria.'],
  'closing-chorus': ['Le ultime pagine di Spoon River', 'L’ultimo epitaffio, il frammento di finta epopea e il coro inquieto dietro lo schermo di foglie.'],
};
export const threadTitle = th => (isIt() && THREADS_IT[th.id] ? THREADS_IT[th.id][0] : th.title);
export const threadSummary = th => (isIt() && THREADS_IT[th.id] ? THREADS_IT[th.id][1] : th.summary);

const ACTS_IT = {
  'act-1': 'Atto I · Il cancello e le prime voci',
  'act-2': 'Atto II · I segreti del villaggio',
  'act-3': 'Atto III · Amanti, poeti e pionieri',
  'act-4': 'Atto IV · La resa dei conti sulla terrazza',
  'act-5': 'Atto V · Il ciglio e l’Epilogue',
};
export const actTitle = a => (isIt() ? ACTS_IT[a.id] || a.title : a.title);

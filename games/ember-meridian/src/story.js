/**
 * The campaign as data: a guided start shared by all pilots, then six chapters per company.
 * Positions are fractions of the sector, so they follow its size. Texts are { en, it }.
 *
 * Step types: act (a small lesson), kill, collect, escort, defend, chase, boss.
 */
export const SPEAKERS = {
  mmo: { name: 'Dace Orlo', role: { en: 'Kharon Foundry, shift foreman', it: 'Kharon Foundry, caposquadra' } },
  eic: { name: 'Ines Calder', role: { en: 'Tidal League, harbour pilot', it: 'Tidal League, pilota di porto' } },
  vru: { name: 'Tam Elowe', role: { en: 'Verdant Accord, brood warden', it: 'Verdant Accord, custode delle covate' } },
};

/** Lessons: `check` names a test in campaign.js; `touch` replaces the text on touch screens. */
export const GUIDE = {
  id: 'guide', level: 1,
  title: { en: 'First flight', it: 'Primo volo' },
  reward: { credits: 6000, uridium: 60, xp: 300 },
  steps: [
    { type: 'act', check: 'fly', goal: 100,
      goalText: { en: 'Fly with WASD, or click where you want to go', it: 'Vola con WASD, o clicca dove vuoi andare' },
      touch: { en: 'Drag the stick on the left to fly', it: 'Trascina la leva a sinistra per volare' },
      say: { en: 'Good, the engines are warm. Take her out slowly. Nobody is watching. Almost nobody.', it: 'Bene, i motori sono caldi. Portala fuori con calma. Non ti guarda nessuno. O quasi.' } },
    { type: 'kill', at: [0.1, 0.6], pack: ['streuner', 'streuner'], hull: 0.6,
      goalText: { en: 'Follow the marker. Click an enemy, or press Ctrl, to open fire', it: 'Segui il segnale. Clicca un nemico, o premi Ctrl, per aprire il fuoco' },
      touch: { en: 'Follow the marker, then tap the attack button', it: 'Segui il segnale, poi tocca il pulsante di attacco' },
      say: { en: 'Two Skitterlings are chewing on our buoy. Your lasers keep firing once you lock on.', it: 'Due Skitterling rosicchiano la nostra boa. Agganciato il bersaglio, i laser sparano da soli.' } },
    { type: 'act', check: 'dodge', goal: 2, at: [0.1, 0.6],
      goalText: { en: 'Leave the marked circles in time. Hold Shift to boost', it: 'Esci in tempo dai cerchi segnati. Tieni Shift per accelerare' },
      touch: { en: 'Leave the marked circles in time. Hold the boost button', it: 'Esci in tempo dai cerchi segnati. Tieni premuto lo scatto' },
      say: { en: 'Heavy hits are always marked first. A clean dodge gives you boost energy back.', it: 'I colpi pesanti sono sempre segnati prima. Schivarli ti ridà energia per lo scatto.' } },
    { type: 'kill', at: [0.16, 0.52], pack: ['lordakia'], hull: 0.8,
      goalText: { en: 'Lock the Lanternjaw and press Space for a rocket', it: 'Aggancia il Lanternjaw e premi Spazio per un razzo' },
      touch: { en: 'Lock the Lanternjaw and tap the rocket button', it: 'Aggancia il Lanternjaw e tocca il pulsante del razzo' },
      say: { en: 'That one has a thicker shell. Rockets are for shells.', it: 'Quello ha il guscio più spesso. I razzi servono a quello.' } },
    { type: 'collect', at: [0.2, 0.62], n: 3, spread: 260,
      goalText: { en: 'Fly over the supply pods to pick them up', it: 'Passa sopra i contenitori per raccoglierli' },
      say: { en: 'They spilled our cargo. Fly close and the tractor beam does the rest.', it: 'Hanno sparso il nostro carico. Avvicinati e il raggio traente fa il resto.' } },
    { type: 'act', check: 'dock', goal: 1, grant: 'prism',
      goalText: { en: 'Return to the home station', it: 'Torna alla stazione di casa' },
      say: { en: 'Come home. The station repairs anything parked beside it, and I have something for you.', it: 'Torna a casa. La stazione ripara chi le sta accanto, e ho una cosa per te.' } },
    { type: 'act', check: 'fit', goal: 1,
      goalText: { en: 'Open the Hangar and fit your first module', it: 'Apri l’Hangar e monta il tuo primo modulo' },
      say: { en: 'A Ricochet Prism. Your shots jump to a second enemy. Fit it in the Hangar.', it: 'Un Ricochet Prism. I tuoi colpi rimbalzano su un secondo nemico. Montalo nell’Hangar.' } },
  ],
};

const REWARDS = [
  { credits: 8000, uridium: 80, xp: 900 },
  { credits: 14000, uridium: 140, xp: 1600 },
  { credits: 24000, uridium: 240, xp: 2600 },
  { credits: 40000, uridium: 400, xp: 4000 },
  { credits: 60000, uridium: 650, xp: 5500 },
  { credits: 120000, uridium: 1500, xp: 9000 },
];
const LEVELS = [1, 1, 2, 3, 3, 4];

const BOOKS = {
  // The Foundry drilled into something that was asleep, and has been burning its heat ever since
  mmo: [
    { map: '1-1', title: { en: 'Cold furnace', it: 'Fornace fredda' }, steps: [
      { type: 'kill', at: [0.36, 0.52], pack: ['streuner', 'streuner', 'lordakia'],
        goalText: { en: 'Clear the ore lane', it: 'Libera la rotta del minerale' },
        say: { en: 'Furnace three went cold last night. The ore barges are late, and that lane is crawling.', it: 'Stanotte la fornace tre si è spenta. Le chiatte sono in ritardo e quella rotta è infestata.' } },
      { type: 'collect', at: [0.5, 0.42], n: 4, guard: ['streuner', 'streuner'],
        goalText: { en: 'Recover the barge’s ore', it: 'Recupera il minerale della chiatta' },
        say: { en: 'There is no barge. Just its cargo, still warm. Bring me what you can.', it: 'Non c’è nessuna chiatta. Solo il carico, ancora caldo. Portami quello che puoi.' } },
    ] },
    { map: '1-2', module: 'coil', title: { en: 'Warm ore', it: 'Minerale caldo' }, steps: [
      { type: 'escort', at: [0.28, 0.66], to: [0.68, 0.4], name: { en: 'Barge Old Marta', it: 'Chiatta Vecchia Marta' }, hp: 9000,
        waves: [[0.2, ['streuner', 'streuner', 'streuner']], [0.5, ['lordakia', 'lordakia']], [0.78, ['saimon', 'streuner', 'streuner']]],
        goalText: { en: 'Escort the barge', it: 'Scorta la chiatta' },
        say: { en: 'Old Marta is carrying the warm ore. Stay close: she stops if she loses sight of you.', it: 'La Old Marta porta il minerale caldo. Restale vicino: se ti perde di vista, si ferma.' } },
    ] },
    { map: '1-3', title: { en: 'The buyer', it: 'Il compratore' }, steps: [
      { type: 'chase', at: [0.4, 0.6], path: [[0.6, 0.75], [0.76, 0.5], [0.55, 0.28], [0.3, 0.3], [0.24, 0.55], [0.5, 0.55]], unit: 'interceptor', name: { en: 'Ore thief', it: 'Ladro di minerale' }, hull: 1,
        goalText: { en: 'Stop the thief before the jump', it: 'Ferma chi ruba prima del salto' },
        say: { en: 'Somebody is buying our missing ore. That is their courier. Do not let it jump.', it: 'Qualcuno compra il minerale sparito. Quello è il suo corriere. Non deve saltare.' } },
      { type: 'collect', at: [0.5, 0.45], n: 3, guard: ['saimon', 'saimon'],
        goalText: { en: 'Search the courier’s cargo', it: 'Fruga nel carico del corriere' },
        say: { en: 'It dropped its crates. Our seal, our ore. And a drill chart I have never signed.', it: 'Ha perso le casse. Nostro sigillo, nostro minerale. E un piano di scavo che non ho mai firmato.' } },
    ] },
    { map: '1-4', module: 'anchor', title: { en: 'Shaft nine', it: 'Pozzo nove' }, steps: [
      { type: 'defend', at: [0.5, 0.5], name: { en: 'Shaft nine', it: 'Pozzo nove' }, hp: 14000, waves: [['saimon', 'saimon'], ['mordon', 'saimon', 'saimon'], ['mordon', 'mordon']],
        goalText: { en: 'Protect the shaft', it: 'Proteggi il pozzo' },
        say: { en: 'Shaft nine is not on any map. It goes deeper than we can. Everything out there wants it shut.', it: 'Il pozzo nove non è su nessuna mappa. Scende più di quanto possiamo. Là fuori lo vogliono tutti chiuso.' } },
    ] },
    { map: '1-4', title: { en: 'What we burned', it: 'Quello che bruciavamo' }, steps: [
      { type: 'kill', at: [0.36, 0.4], pack: ['mordon', 'mordon', 'saimon'], elite: true,
        goalText: { en: 'Clear the way to the furnace core', it: 'Apri la strada verso il cuore della fornace' },
        say: { en: 'I read the old ledgers. It was never ore. We have been burning pieces of something.', it: 'Ho letto i vecchi registri. Non è mai stato minerale. Bruciavamo pezzi di qualcosa.' } },
      { type: 'escort', at: [0.4, 0.45], to: [0.64, 0.64], name: { en: 'Barge Old Marta', it: 'Chiatta Vecchia Marta' }, hp: 16000,
        waves: [[0.25, ['saimon', 'saimon', 'saimon']], [0.6, ['mordon', 'mordon', 'saimon']]],
        goalText: { en: 'Take the last pieces back', it: 'Riporta indietro gli ultimi pezzi' },
        say: { en: 'Marta is bringing it back. All of it. Maybe it will let us apologise.', it: 'Marta lo riporta indietro. Tutto. Forse ci lascerà chiedere scusa.' } },
    ] },
    { map: '1-4', module: 'wake', title: { en: 'The Slag Colossus', it: 'Lo Slag Colossus' }, steps: [
      { type: 'boss', at: [0.5, 0.5], unit: 'slag_colossus',
        goalText: { en: 'Defeat the Slag Colossus', it: 'Sconfiggi lo Slag Colossus' },
        say: { en: 'It put itself back together out of our slag. It is not sorry, pilot. Neither should you be.', it: 'Si è ricomposto con le nostre scorie. Non gli dispiace affatto. Non dispiacerti nemmeno tu.' } },
    ], end: { en: 'Furnace three is lit again. With coal, this time. It asked for its heat back, and there are two more like it.', it: 'La fornace tre è di nuovo accesa. A carbone, stavolta. Rivoleva il suo calore, e ce ne sono altri due come lui.' } },
  ],
  // The League follows a beacon that nobody placed
  eic: [
    { map: '2-1', title: { en: 'A light too many', it: 'Una luce di troppo' }, steps: [
      { type: 'collect', at: [0.38, 0.5], n: 4, guard: ['streuner', 'streuner'],
        goalText: { en: 'Recover the buoy logs', it: 'Recupera i registri delle boe' },
        say: { en: 'We keep forty-one harbour lights. This morning I counted forty-two. Fetch me the logs.', it: 'Abbiamo quarantuno luci di porto. Stamattina ne ho contate quarantadue. Portami i registri.' } },
      { type: 'kill', at: [0.52, 0.38], pack: ['lordakia', 'streuner', 'streuner'],
        goalText: { en: 'Clear the false light', it: 'Libera la falsa luce' },
        say: { en: 'The extra one draws them like moths. Chase them off before a ship follows it too.', it: 'Quella in più li attira come falene. Scacciali prima che la segua anche una nave.' } },
    ] },
    { map: '2-2', module: 'skip', title: { en: 'Lamp keepers', it: 'Guardiani del faro' }, steps: [
      { type: 'defend', at: [0.5, 0.5], name: { en: 'Lamp Station', it: 'Stazione Lampada' }, hp: 9000, waves: [['streuner', 'streuner', 'streuner'], ['lordakia', 'lordakia'], ['saimon', 'streuner', 'streuner']],
        goalText: { en: 'Protect the Lamp Station', it: 'Proteggi la Lamp Station' },
        say: { en: 'I tuned our lamp to answer the false one. It answered back. Now they are coming for us.', it: 'Ho regolato il nostro faro per rispondere a quello falso. Ha risposto. E ora vengono da noi.' } },
    ] },
    { map: '2-3', title: { en: 'The late ferry', it: 'Il traghetto in ritardo' }, steps: [
      { type: 'escort', at: [0.3, 0.62], to: [0.68, 0.44], name: { en: 'Ferry Patience', it: 'Traghetto Pazienza' }, hp: 12000,
        waves: [[0.2, ['saimon', 'streuner', 'streuner']], [0.5, ['saimon', 'saimon']], [0.78, ['mordon', 'streuner', 'streuner']]],
        goalText: { en: 'Escort the ferry', it: 'Scorta il traghetto' },
        say: { en: 'The Patience left port nine years ago. She just came back, same crew, same soup on the stove.', it: 'La Patience è partita nove anni fa. È appena tornata: stesso equipaggio, stessa zuppa sul fuoco.' } },
    ] },
    { map: '2-4', module: 'nest', title: { en: 'Someone who knows', it: 'Qualcuno che sa' }, steps: [
      { type: 'chase', at: [0.4, 0.42], path: [[0.62, 0.3], [0.76, 0.5], [0.6, 0.72], [0.36, 0.72], [0.26, 0.5], [0.5, 0.5]], unit: 'interceptor', name: { en: 'Chart smuggler', it: 'Contrabbandiere di mappe' }, hull: 1.25,
        goalText: { en: 'Stop the smuggler', it: 'Ferma il contrabbando' },
        say: { en: 'That ship has been selling charts to the false light. I want those charts.', it: 'Quella nave vende rotte verso la falsa luce. Voglio quelle carte.' } },
      { type: 'collect', at: [0.5, 0.52], n: 4, guard: ['saimon', 'saimon', 'streuner'],
        goalText: { en: 'Collect the charts', it: 'Raccogli le carte' },
        say: { en: 'Every chart ends in the same place, and in the same hand. The hand is mine.', it: 'Tutte le carte finiscono nello stesso punto, e con la stessa calligrafia. La mia.' } },
    ] },
    { map: '2-4', title: { en: 'Lights out', it: 'Luci spente' }, steps: [
      { type: 'kill', at: [0.34, 0.6], pack: ['mordon', 'saimon', 'saimon'], elite: true,
        goalText: { en: 'Clear the harbour mouth', it: 'Libera l’imbocco del porto' },
        say: { en: 'I am turning off every lamp we own. If something still shines, that is the liar.', it: 'Spengo ogni nostra luce. Se qualcosa brilla ancora, è quello che mente.' } },
      { type: 'defend', at: [0.44, 0.5], name: { en: 'Lamp Station', it: 'Stazione Lampada' }, hp: 16000, waves: [['saimon', 'saimon', 'saimon'], ['mordon', 'mordon']],
        goalText: { en: 'Hold out in the dark', it: 'Resisti nel buio' },
        say: { en: 'It does not like the dark. Hold here, it is coming to see who did this.', it: 'Il buio non gli piace. Resisti qui: sta venendo a vedere chi è stato.' } },
    ] },
    { map: '2-4', module: 'anchor', title: { en: 'The Hollow Herald', it: 'L’Hollow Herald' }, steps: [
      { type: 'boss', at: [0.5, 0.5], unit: 'hollow_herald',
        goalText: { en: 'Defeat the Hollow Herald', it: 'Sconfiggi l’Hollow Herald' },
        say: { en: 'There is light number forty-two. It has been calling ships home. Its own home.', it: 'Ecco la luce numero quarantadue. Chiamava le navi a casa. A casa sua.' } },
    ], end: { en: 'Forty-one lights. I counted twice. The Patience is staying in port, and it was only announcing something bigger.', it: 'Quarantuno luci. Ho contato due volte. La Patience resta in porto. E quello annunciava soltanto qualcosa di più grande.' } },
  ],
  // The Accord raises broods, and one of them has stopped singing
  vru: [
    { map: '3-1', title: { en: 'The quiet brood', it: 'La covata muta' }, steps: [
      { type: 'kill', at: [0.36, 0.5], pack: ['streuner', 'streuner', 'streuner'],
        goalText: { en: 'Calm the stray brood', it: 'Ferma la covata sbandata' },
        say: { en: 'Skitterlings sing when they feed. These do not. Be quick, and do not enjoy it.', it: 'Gli Skitterling cantano quando mangiano. Questi no. Fai in fretta, e senza gusto.' } },
      { type: 'collect', at: [0.5, 0.4], n: 4, guard: ['lordakia', 'streuner'],
        goalText: { en: 'Gather the grey spores', it: 'Raccogli le spore grigie' },
        say: { en: 'Grey spores, where they nested. Bring me some. Do not open the pods.', it: 'Spore grigie, dove avevano il nido. Portamene un po’. Non aprire i contenitori.' } },
    ] },
    { map: '3-2', module: 'heart', title: { en: 'Seed ship', it: 'La nave dei semi' }, steps: [
      { type: 'escort', at: [0.3, 0.64], to: [0.68, 0.4], name: { en: 'Seedship Linnet', it: 'Nave dei semi Linnet' }, hp: 9000,
        waves: [[0.2, ['streuner', 'streuner', 'streuner']], [0.5, ['lordakia', 'streuner', 'streuner']], [0.78, ['saimon', 'lordakia']]],
        goalText: { en: 'Escort the seedship', it: 'Scorta la nave dei semi' },
        say: { en: 'The Linnet carries clean seed for a new nest. They can smell it from here. Stay close.', it: 'La Linnet porta semi sani per un nuovo nido. Loro li fiutano da qui. Restale vicino.' } },
    ] },
    { map: '3-3', title: { en: 'Nursery', it: 'Il vivaio' }, steps: [
      { type: 'defend', at: [0.5, 0.5], name: { en: 'Nursery Hazel', it: 'Vivaio Nocciolo' }, hp: 12000, waves: [['streuner', 'streuner', 'saimon'], ['saimon', 'saimon'], ['mordon', 'streuner', 'streuner']],
        goalText: { en: 'Protect the nursery', it: 'Proteggi il vivaio' },
        say: { en: 'The first new eggs are laid. The grey ones know. Keep them off for a few minutes.', it: 'Le prime uova nuove sono deposte. Quelli grigi lo sanno. Tienili lontani per qualche minuto.' } },
    ] },
    { map: '3-4', module: 'veil', title: { en: 'The gardener', it: 'Chi coltiva' }, steps: [
      { type: 'chase', at: [0.4, 0.58], path: [[0.6, 0.72], [0.76, 0.5], [0.58, 0.28], [0.34, 0.3], [0.25, 0.52], [0.5, 0.52]], unit: 'interceptor', name: { en: 'Grey sower', it: 'Seminatore grigio' }, hull: 1.25,
        goalText: { en: 'Stop the sower', it: 'Ferma chi semina' },
        say: { en: 'Somebody is sowing the grey spores. There, in the open. Do not lose that ship.', it: 'Qualcuno semina le spore grigie. Eccolo, allo scoperto. Non perdere quella nave.' } },
      { type: 'collect', at: [0.5, 0.5], n: 3, guard: ['saimon', 'saimon'],
        goalText: { en: 'Secure the spores', it: 'Metti al sicuro le spore' },
        say: { en: 'Nobody aboard. The ship was grown, not built. Something is learning to garden.', it: 'A bordo non c’è nessuno. La nave è cresciuta, non costruita. Qualcosa sta imparando a coltivare.' } },
    ] },
    { map: '3-4', title: { en: 'Grey bloom', it: 'Fioritura grigia' }, steps: [
      { type: 'kill', at: [0.36, 0.6], pack: ['mordon', 'saimon', 'saimon'], elite: true,
        goalText: { en: 'Cut back the bloom', it: 'Sfoltisci la fioritura' },
        say: { en: 'The bloom has a centre. Cut a path to it, and mind what you breathe.', it: 'La fioritura ha un centro. Apri un varco, e bada a quello che respiri.' } },
      { type: 'collect', at: [0.5, 0.46], n: 5, guard: ['saimon', 'saimon', 'mordon'],
        goalText: { en: 'Take samples from the heart of the bloom', it: 'Preleva campioni dal cuore della fioritura' },
        say: { en: 'With these I can make a cure. For the small ones. Not for her.', it: 'Con questi posso preparare una cura. Per i piccoli. Non per lei.' } },
    ] },
    { map: '3-4', module: 'nest', title: { en: 'The Blighted Matron', it: 'La Blighted Matron' }, steps: [
      { type: 'boss', at: [0.5, 0.5], unit: 'blighted_matron',
        goalText: { en: 'Defeat the Blighted Matron', it: 'Sconfiggi la Blighted Matron' },
        say: { en: 'I raised her from an egg. She stopped singing in spring. Please, make it short.', it: 'L’ho cresciuta da un uovo. Ha smesso di cantare in primavera. Ti prego, fai presto.' } },
    ], end: { en: 'Listen. The nursery is singing. Whatever taught her that grey song is still out past the border.', it: 'Ascolta. Il vivaio canta. Chi le ha insegnato quel canto grigio è ancora là, oltre il confine.' } },
  ],
};

export const CHAPTERS = Object.fromEntries(Object.entries(BOOKS).map(([f, book]) => [f,
  book.map((c, i) => ({ id: `${f}_${i + 1}`, level: LEVELS[i], reward: REWARDS[i], ...c }))]));

/* Hours III to XII: places, names, serpents, enemies. The souls are in souls2.mjs. */
import { L } from './core.mjs';

/* A serpent of the gates asks its name. The right one opens the door; a wrong one costs a breath of fire. */
const serpent = (id, name, wrong, hello, yes) => ({
  name: L('The Serpent of the Gate', 'Il Serpente del Cancello'),
  entry: [{ if: { flag: `asked_${id}` }, node: 'again' }, { node: 'ask' }],
  nodes: {
    ask: { text: hello, set: `asked_${id}`, next: 'again' },
    again: { shuffle: true, text: L('“Who am I?” The stone throat glows a little.', '«Chi sono io?» La gola di pietra si accende appena.'), choices: [
      { label: L(name, name), next: 'yes' }, ...wrong.map(w => ({ label: L(w, w), next: 'no' })), { label: L('I do not know yet.', 'Non lo so ancora.'), end: true }] },
    yes: { text: yes, action: `flag:named_${id}` },
    no: { text: L('“That is somebody else.” It breathes out, and the air catches fire.', '«Quello è un altro.» Espira, e l’aria prende fuoco.'), action: 'burn' },
  },
});

export default {
  zones: {
    wernes: { name: L('The Fields of Wernes', 'I Campi di Wernes'), card: L('THE FIELDS OF WERNES', 'I CAMPI DI WERNES') },
    sobek: { name: L('The Drowned Temple', 'Il Tempio Sommerso'), card: L('THE DROWNED TEMPLE', 'IL TEMPIO SOMMERSO') },
    rosetau: { name: L('Rosetau, Roads of Sand', 'Rosetau, Vie di Sabbia'), card: L('ROSETAU, ROADS OF SAND', 'ROSETAU, VIE DI SABBIA') },
    workshop: { name: L('The Workshop of the Answerers', 'L’Officina dei Rispondenti'), card: L('THE WORKSHOP OF THE ANSWERERS', 'L’OFFICINA DEI RISPONDENTI') },
    pyramid: { name: L('The Unfinished Pyramid', 'La Piramide Incompiuta'), card: L('THE UNFINISHED PYRAMID', 'LA PIRAMIDE INCOMPIUTA') },
    thoth: { name: L('The House of Books', 'La Casa dei Libri'), card: L('THE HOUSE OF BOOKS', 'LA CASA DEI LIBRI') },
    truths: { name: L('The Terraces of the Two Truths', 'Le Terrazze delle Due Verità'), card: L('THE TWO TRUTHS', 'LE DUE VERITÀ') },
    fire: { name: L('The Lake of Fire', 'Il Lago di Fuoco'), card: L('THE LAKE OF FIRE', 'IL LAGO DI FUOCO') },
    apep: { name: L('The Sandbank of Apep', 'La Secca di Apep'), card: L('THE SANDBANK OF APEP', 'LA SECCA DI APEP') },
    scales: { name: L('The Hall of the Scales', 'La Sala della Bilancia'), card: L('THE HALL OF THE SCALES', 'LA SALA DELLA BILANCIA') },
  },
  names: {
    name_3: { name: L('A name: Meryt-of-the-Reeds', 'Un nome: Meryt-dei-Giunchi'), text: L('Scratched on a sickle handle, in the uneven signs of someone who learned to write late: Meryt. It is the only word she ever wrote, and she wrote it well.', 'Graffiato sul manico di un falcetto, con i segni incerti di chi ha imparato tardi a scrivere: Meryt. È l’unica parola che abbia mai scritto, e l’ha scritta bene.') },
    name_4: { name: L('A name: Pa-Seba the Diver', 'Un nome: Pa-Seba il Tuffatore'), text: L('He went down for a dropped oar and came up here. The water had washed the paint from his coffin, but the wood remembered the brush. Pa-Seba, you say. Bubbles rise in the dry room.', 'Si tuffò per un remo caduto e riemerse qui. L’acqua ha lavato via la pittura dalla sua bara, ma il legno ricordava il pennello. Pa-Seba, dici. Nella stanza asciutta salgono bolle.') },
    name_5: { name: L('A name: Tuy, who led the donkeys', 'Un nome: Tuy, che guidava gli asini'), text: L('A sandal tag, half buried. Tuy crossed the desert forty times, and on the forty-first gave her water to the smallest donkey. The sand has kept her tag clean.', 'Un’etichetta da sandalo, mezza sepolta. Tuy attraversò il deserto quaranta volte e alla quarantunesima diede la sua acqua all’asino più piccolo. La sabbia le ha tenuto pulita l’etichetta.') },
    name_6: { name: L('A name: Ipy the Potter', 'Un nome: Ipy il Vasaio'), text: L('Under four hundred identical figures, one thumbprint and one name, where the master would not look: Ipy. He made them all. Nobody made one for him.', 'Sotto quattrocento statuette identiche, un’impronta di pollice e un nome, dove il padrone non avrebbe guardato: Ipy. Le ha fatte tutte lui. Nessuno ne ha fatta una per lui.') },
    name_7: { name: L('A name: Hor-em-Sed of the Ramp Gang', 'Un nome: Hor-em-Sed della Squadra della Rampa'), text: L('Red paint on the hidden face of a block, where builders signed: Hor-em-Sed, and beside it a small drawing of a man asleep. The block was meant to hide it for ever.', 'Vernice rossa sulla faccia nascosta di un blocco, dove firmavano i costruttori: Hor-em-Sed, e accanto il disegnino di un uomo che dorme. Il blocco doveva nasconderlo per sempre.') },
    name_8: { name: L('A name: Neferure-the-Copyist', 'Un nome: Neferura-la-Copista'), text: L('In the margin of a hymn, very small: “copied by Neferure, whose hand hurts”. Six thousand hymns, and one complaint. You read the complaint aloud.', 'Nel margine di un inno, piccolissimo: «copiato da Neferura, a cui fa male la mano». Seimila inni e una sola lamentela. Leggi ad alta voce la lamentela.') },
  },
  bossDown: {
    maga: L('THE WATERS LIE STILL', 'LE ACQUE SI QUIETANO'), overseer: L('THE WHIP FALLS SILENT', 'LA FRUSTA TACE'), babi: L('THE MOON GOES ON', 'LA LUNA PROSEGUE'),
    ulyses: L('THE LIGHT GOES OUT', 'LA LUCE SI SPEGNE'), apep: L('THE SERPENT IS CUT', 'IL SERPENTE È RECISO'),
  },
  amulets: {
    croc_scute: { name: L('Scute of Maga', 'Squama di Maga'), cost: null, effect: { guard: 0.2, hp: 0.05 }, text: L('A plate from the back of Maga. It has turned aside better spears than yours.', 'Una piastra del dorso di Maga. Ha deviato lance migliori della tua.') },
    potters_seal: { name: L('Overseer’s Seal', 'Sigillo del Sorvegliante'), cost: null, effect: { heavy: 0.18 }, text: L('It used to stamp orders into wet clay. Heavy blows land harder.', 'Imprimeva ordini nell’argilla fresca. I colpi pesanti fanno più male.') },
    moon_pebble: { name: L('Pebble of the Moon', 'Sasso della Luna'), cost: null, effect: { stamRegen: 0.2, lockDamage: 0.06 }, text: L('Babi threw it at you. It was still warm from his hand. Stamina returns faster.', 'Babi te l’ha tirato addosso. Era ancora caldo della sua mano. Il vigore torna più in fretta.') },
    singers_sistrum: { name: L('Singer’s Sistrum', 'Sistro del Cantore'), cost: null, effect: { flask: 0.2 }, text: L('It rattles like reeds in the wind. Flasks heal more.', 'Suona come i giunchi nel vento. Le fiasche curano di più.') },
    teachers_palette: { name: L('Teacher’s Palette', 'Tavolozza del Maestro'), cost: null, effect: { parry: 0.03, damage: 0.04 }, text: L('Two cakes of ink, red and black, worn into hollows. Parries are a little easier.', 'Due pani d’inchiostro, rosso e nero, consumati al centro. Le parate riescono un po’ più facili.') },
    shore_knot: { name: L('Knot of the Shore', 'Nodo della Riva'), cost: null, effect: { hp: 0.14 }, text: L('Three wet threads tied together by three people you pulled from the fire. More life.', 'Tre fili bagnati annodati da tre persone che hai tirato fuori dal fuoco. Più vita.') },
  },
  enemies: {
    anubis_guardian: { model: 'guardian' }, ushabti_warden: { model: 'ushabti' }, wandering_shade: { model: 'ba' }, kharon: { model: 'kharon' }, ulyses: { model: 'ulyses', phases: [0.6] },
    croc: {
      name: L('River Crocodile', 'Coccodrillo del Fiume'), model: 'croc', hp: 130, poise: 30, radius: 0.75, speed: 3.6, turn: 3.2, aggro: 7, leash: 20, cooldown: 1.5, ka: 95, lurk: true, swims: true, feint: 0, delay: 0.15, keep: 1.1,
      attacks: [
        { name: 'bite', clip: 'bite', windup: 0.62, active: 0.16, recover: 0.8, dmg: 26, range: 1.9, arc: 1, lunge: 2.4 },
        { name: 'tail', clip: 'tail', kind: 'slam', windup: 0.9, active: 0.2, recover: 0.8, dmg: 18, range: 2.3, unparryable: true, weight: 0.6 },
      ],
      text: L('A log, until it is not. Watch where the lotus stops moving.', 'Un tronco, finché non lo è più. Guarda dove i loti smettono di muoversi.'),
    },
    scorpion: {
      name: L('Scorpion of the Sand', 'Scorpione della Sabbia'), model: 'scorpion', hp: 140, poise: 32, radius: 0.8, speed: 3.2, turn: 4, aggro: 11, leash: 20, cooldown: 1.4, ka: 110, sandborn: true, feint: 0.1, delay: 0.25, keep: 1.4,
      attacks: [
        { name: 'sting', clip: 'sting', windup: 0.8, active: 0.14, recover: 0.8, dmg: 30, range: 2.5, arc: 0.8, track: 3.4 },
        { name: 'pinch', clip: 'pinch', windup: 0.55, active: 0.14, recover: 0.6, dmg: 18, range: 1.8, arc: 1.8, combo: 0.4 },
      ],
      text: L('Seven of them once walked beside Isis. This one was not chosen, and has never got over it.', 'Sette di loro camminarono accanto a Iside. Questo non fu scelto e non se n’è mai fatto una ragione.'),
    },
    cobra: {
      name: L('Fire Cobra', 'Cobra di Fuoco'), model: 'cobra', hp: 95, poise: 22, radius: 0.55, speed: 2.5, turn: 5, aggro: 14, leash: 22, cooldown: 1.7, ka: 105, keep: 6, kite: true, sandborn: true, feint: 0, delay: 0.2,
      attacks: [
        { name: 'spit', clip: 'spit', kind: 'volley', windup: 0.85, active: 0.1, recover: 0.7, dmg: 18, range: 15, minRange: 3, count: 1, spread: 0, speed: 12, projectile: 'venom', track: 4 },
        { name: 'bite', clip: 'bite', windup: 0.6, active: 0.14, recover: 0.7, dmg: 20, range: 2, arc: 1, lunge: 1.2 },
      ],
      text: L('It spits where you are, not where you will be. Nobody has told it.', 'Sputa dove sei, non dove sarai. Nessuno gliel’ha detto.'),
    },
    clay_servant: {
      name: L('Unfired Servant', 'Servo di Argilla Cruda'), model: 'clay', hp: 62, poise: 14, radius: 0.48, speed: 3, turn: 5, aggro: 13, leash: 30, cooldown: 1.3, ka: 25, feint: 0, delay: 0.1,
      attacks: [{ name: 'blow', clip: 'light1', windup: 0.6, active: 0.14, recover: 0.7, dmg: 13, range: 1.8, arc: 1.3 }],
      text: L('Still wet. It has one idea, and it was somebody else’s.', 'Ancora umido. Ha una sola idea, ed era di un altro.'),
    },
    mould: { name: L('Mould', 'Stampo'), model: 'mould', object: true, hp: 120, poise: 9999, radius: 0.9, speed: 0, turn: 0, aggro: 0, leash: 99, cooldown: 9, ka: 40, static: true, attacks: [], text: L('Two halves of fired clay with an empty person inside. Break it, and nobody else has to be made.', 'Due metà di terracotta con dentro una persona vuota. Rompilo, e nessun altro dovrà essere fabbricato.') },
    umbral_mummy: {
      name: L('Dead Without Light', 'Morto Senza Luce'), model: 'mummy', hp: 130, poise: 30, radius: 0.5, speed: 2.4, turn: 3.4, aggro: 11, leash: 40, cooldown: 1.3, ka: 140, umbral: true, feint: 0, delay: 0.3,
      attacks: [
        { name: 'grab', clip: 'slam', windup: 0.9, active: 0.18, recover: 0.9, dmg: 26, range: 1.8, arc: 1.1, lunge: 1.6 },
        { name: 'slap', clip: 'light2', windup: 0.6, active: 0.14, recover: 0.6, dmg: 18, range: 1.7, arc: 2, combo: 0.4 },
      ],
      text: L('In the dark it is mostly smoke. In a ray of sun it is only linen, and cuts like linen.', 'Al buio è quasi tutto fumo. In un raggio di sole è solo lino, e si taglia come lino.'),
    },
    ibis_scribe: {
      name: L('Ibis Scribe', 'Scriba Ibis'), model: 'ibis', hp: 120, poise: 26, radius: 0.5, speed: 3, turn: 5, aggro: 16, leash: 24, cooldown: 1.8, ka: 150, keep: 7, kite: true, feint: 0, delay: 0.2,
      attacks: [
        { name: 'three words', clip: 'cast', kind: 'volley', windup: 0.9, active: 0.1, recover: 0.8, dmg: 16, range: 17, minRange: 3, count: 3, spread: 0.24, speed: 11, projectile: 'sun', track: 4 },
        { name: 'correction', clip: 'thrust', windup: 0.55, active: 0.12, recover: 0.6, dmg: 18, range: 2, arc: 1, lunge: 0.8 },
      ],
      text: L('Every word it throws is spelled correctly. That is what hurts.', 'Ogni parola che lancia è scritta giusta. È questo che fa male.'),
    },
    broodling: {
      name: L('Child of Apep', 'Figlio di Apep'), model: 'broodling', hp: 85, poise: 18, radius: 0.55, speed: 2.4, turn: 4, aggro: 14, leash: 60, cooldown: 1.3, ka: 60, swims: true, feint: 0, delay: 0.1,
      attacks: [{ name: 'bite', clip: 'bite', windup: 0.6, active: 0.14, recover: 0.7, dmg: 15, range: 1.9, arc: 1.1, lunge: 1.4 }],
      text: L('Small, hungry, and in no doubt about anything.', 'Piccolo, affamato e senza alcun dubbio su nulla.'),
    },
    maga: {
      name: L('Maga, Son of Seth', 'Maga, Figlio di Seth'), model: 'maga', hp: 1280, poise: 150, radius: 1.5, speed: 3.3, turn: 2.2, aggro: 40, leash: 60, cooldown: 1.5, ka: 1700, boss: true, keep: 1.3, parryStagger: 2, drop: 'croc_scute', phases: [0.65, 0.3], swims: true, crash: 2.8,
      attacks: [
        { name: 'bite', clip: 'bite', windup: 0.8, active: 0.2, recover: 0.8, dmg: 39, range: 2.6, arc: 1, lunge: 2.6, track: 2 },
        { name: 'tail', clip: 'tail', kind: 'slam', windup: 1.05, active: 0.25, recover: 1, dmg: 34, range: 3.8, unparryable: true },
        { name: 'rush', clip: 'charge', kind: 'charge', windup: 1.1, active: 1.6, recover: 1, dmg: 36, range: 26, minRange: 6, speed: 13, track: 4, weight: 1.4 },
        { name: 'flood', clip: 'quake', kind: 'pulse', windup: 1.25, active: 0.2, recover: 1, dmg: 34, range: 6.5, phase: 2, weight: 0.9 },
        { name: 'snap', clip: 'snap', windup: 0.55, active: 0.15, recover: 0.5, dmg: 27, range: 2.4, arc: 1.4, combo: 0.6, phase: 2 },
        { name: 'spout', clip: 'roar', kind: 'volley', windup: 1, active: 0.1, recover: 0.8, dmg: 25, range: 24, minRange: 5, count: 5, spread: 0.3, speed: 12, projectile: 'water', phase: 3, weight: 1.3 },
      ],
      text: L('Not Sobek: the crocodile who once took the arm of Osiris’s own son. When the water rises, get above it.', 'Non è Sobek: è il coccodrillo che una volta strappò un braccio al figlio di Osiride. Quando l’acqua sale, sali anche tu.'),
    },
    overseer: {
      name: L('The Overseer of Ten', 'Il Sorvegliante dei Dieci'), model: 'overseer', hp: 1390, poise: 150, radius: 0.95, speed: 3.1, turn: 3.2, aggro: 40, leash: 60, cooldown: 1.35, ka: 2000, boss: true, keep: 1.7, parryStagger: 2.2, drop: 'potters_seal', phases: [0.6, 0.25],
      attacks: [
        { name: 'lash', clip: 'sweep', windup: 0.8, active: 0.18, recover: 0.7, dmg: 34, range: 4.2, arc: 1.9, track: 2.2 },
        { name: 'rod', clip: 'heavy', windup: 1, active: 0.18, recover: 0.95, dmg: 46, range: 3, arc: 0.9, lunge: 1.8, track: 2 },
        { name: 'stamp', clip: 'slam', kind: 'slam', windup: 1.1, active: 0.2, recover: 1, dmg: 34, range: 3.4, unparryable: true, weight: 0.8 },
        { name: 'count', clip: 'light1', windup: 0.5, active: 0.14, recover: 0.4, dmg: 25, range: 2.8, arc: 1.3, combo: 0.7, phase: 2 },
        { name: 'whirl', clip: 'whirl', kind: 'pulse', windup: 1.1, active: 0.3, recover: 1.1, dmg: 36, range: 5.5, phase: 3, weight: 1.1 },
      ],
      text: L('One such figure was buried for every ten answerers, to keep them working. Nobody was buried to keep him kind.', 'Ogni dieci rispondenti se ne seppelliva uno come lui, perché lavorassero. Nessuno fu sepolto perché lui fosse gentile.'),
    },
    babi: {
      name: L('Babi, Bull of the Baboons', 'Babi, Toro dei Babbuini'), model: 'babi', hp: 1450, poise: 135, radius: 1, speed: 4.4, turn: 4.4, aggro: 40, leash: 60, cooldown: 1.2, ka: 2300, boss: true, keep: 1.6, parryStagger: 2, drop: 'moon_pebble', phases: [0.62, 0.3],
      attacks: [
        { name: 'swipe', clip: 'light2', windup: 0.6, active: 0.16, recover: 0.6, dmg: 32, range: 2.6, arc: 1.7, combo: 0.45 },
        { name: 'overhand', clip: 'heavy', windup: 0.95, active: 0.18, recover: 0.9, dmg: 43, range: 2.7, arc: 1, lunge: 2.2 },
        { name: 'leap', clip: 'leap', windup: 0.85, active: 0.4, recover: 1, dmg: 41, range: 10, minRange: 4.5, arc: 1.4, lunge: 8, hitAt: 0.34, track: 3.4, weight: 1.3 },
        { name: 'stones', clip: 'cast', kind: 'volley', windup: 0.85, active: 0.1, recover: 0.7, dmg: 25, range: 24, minRange: 5, count: 3, spread: 0.2, speed: 14, projectile: 'stone', phase: 2 },
        { name: 'moonfall', clip: 'slam', kind: 'pulse', windup: 1.2, active: 0.2, recover: 1.1, dmg: 36, range: 6.5, phase: 2, weight: 0.8 },
        { name: 'frenzy', clip: 'light3', windup: 0.46, active: 0.14, recover: 0.34, dmg: 23, range: 2.6, arc: 1.6, combo: 0.75, lunge: 1.2, phase: 3, weight: 1.5 },
      ],
      text: L('First-born of the baboons, who live on entrails and bolt the doors of heaven. He is reading the wrong book upside down.', 'Primogenito dei babbuini, che vive di viscere e spranga le porte del cielo. Sta leggendo il libro sbagliato, a rovescio.'),
    },
    apep: { model: 'apep', hp: 1250, phases: [0.66, 0.33], summon: { type: 'broodling', n: 2, phase: 2 } },
    ammit: {
      name: L('Ammit, Devourer of the Dead', 'Ammit, Divoratrice dei Morti'), model: 'ammit', hp: 1600, poise: 170, radius: 1.5, speed: 3.8, turn: 2.8, aggro: 60, leash: 90, cooldown: 1.2, ka: 0, boss: true, keep: 1.3, parryStagger: 2, phases: [0.66, 0.33],
      attacks: [
        { name: 'bite', clip: 'bite', windup: 0.75, active: 0.2, recover: 0.75, dmg: 38, range: 2.6, arc: 1, lunge: 3, track: 2.2 },
        { name: 'tail', clip: 'tail', kind: 'slam', windup: 1, active: 0.25, recover: 0.9, dmg: 32, range: 3.6, unparryable: true },
        { name: 'pounce', clip: 'pounce', windup: 0.9, active: 0.35, recover: 1, dmg: 38, range: 10, minRange: 4.5, arc: 1.2, lunge: 8, hitAt: 0.3, track: 3, weight: 1.2 },
        { name: 'snap', clip: 'snap', windup: 0.52, active: 0.15, recover: 0.45, dmg: 26, range: 2.4, arc: 1.4, combo: 0.65, phase: 2 },
        { name: 'quake', clip: 'quake', kind: 'pulse', windup: 1.15, active: 0.2, recover: 1, dmg: 34, range: 6.5, phase: 2, weight: 0.9 },
        { name: 'charge', clip: 'charge', kind: 'charge', windup: 1, active: 1.4, recover: 0.9, dmg: 38, range: 26, minRange: 6, speed: 15, track: 4, phase: 3, weight: 1.5 },
      ],
      text: L('Crocodile before, lion in the middle, hippopotamus behind. She has never been angry with anyone. She has only been hungry.', 'Coccodrillo davanti, leonessa nel mezzo, ippopotamo dietro. Non è mai stata in collera con nessuno. Ha soltanto avuto fame.'),
    },
  },
  inscriptions: {
    marsh: L('In the third hour the sun gives fields to those who had none. Three lights call the moon down to the water.', 'Nella terza ora il sole assegna campi a chi non ne aveva. Tre luci chiamano la luna fin sull’acqua.'),
    serpent_tchetbi: L('Beyond the channel a serpent stands on its tail. Its name is Tchetbi. Say it as you would greet a neighbour, and it will let you by.', 'Oltre il canale un serpente sta ritto sulla coda. Il suo nome è Tchetbi. Dillo come si saluta un vicino, e ti lascerà passare.'),
    basin: L('Two wheels, one water. When the basin is empty the dead may be visited. When it is full the raft remembers how to swim.', 'Due ruote, una sola acqua. Quando la vasca è vuota si può far visita ai morti. Quando è piena, la zattera si ricorda di galleggiare.'),
    serpent_tekahra: L('Written below the water line, where only the patient read: he who guards the inner court is Teka-hra.', 'Scritto sotto il livello dell’acqua, dove legge solo chi ha pazienza: chi custodisce la corte interna è Teka-hra.'),
    sokar: L('This is the land of Sokar, who is upon his sand. Even the sun is blind here, and finds the way by speaking.', 'Questa è la terra di Sokar, che sta sulla sua sabbia. Qui anche il sole è cieco, e trova la strada parlando.'),
    serpent_setemmaatf: L('No water, no oars: the barque becomes a serpent and is towed. At the far wall ask for Set-em-Maat-f.', 'Niente acqua, niente remi: la barca si fa serpente e viene trainata. Alla parete lontana chiedi di Set-em-Maat-f.'),
    answerers: L('“O answerer, if I am called to work in the god’s land, to carry the sand of the east to the west: Here I am, you shall say.”', '«O rispondente, se sono chiamato a lavorare nella terra del dio, a portare la sabbia dall’oriente all’occidente: Eccomi, dirai tu.»'),
    builders: L('Left by the builders: the light goes straight until bronze persuades it. A bronze disc turns under a gentle hand. A block does not turn, but it moves.', 'Lasciato dai costruttori: la luce va dritta finché il bronzo non la convince. Un disco di bronzo gira sotto una mano gentile. Un blocco non gira, ma si sposta.'),
    stars: L('These bridges are made of stars, and stars set. Wait for one to rise, then walk without stopping to admire it.', 'Questi ponti sono fatti di stelle, e le stelle tramontano. Aspetta che ne sorga una, poi cammina senza fermarti ad ammirarla.'),
    serpent_abta: L('Overdue since the Fourth Dynasty: “On the Names of Serpents”. One line is underlined: the eighth door answers to Ab-ta.', 'In prestito dalla Quarta Dinastia e mai restituito: «Sui nomi dei serpenti». Una riga è sottolineata: l’ottava porta risponde ad Ab-ta.'),
    serpent_sethu: L('Scorched into the stone: Sethu keeps the door behind the fire. He is not cruel, only literal.', 'Bruciato nella pietra: Sethu custodisce la porta dietro il fuoco. Non è crudele, prende solo tutto alla lettera.'),
    sandbank: L('Each night Apep drinks the river and the boat of the sun runs aground. Each night somebody stands on the sand and says no.', 'Ogni notte Apep beve il fiume e la barca del sole si incaglia. Ogni notte qualcuno, sulla sabbia, dice di no.'),
    serpent_sebireri: L('The last door has two serpents and will not open for one. Sebi and Reri: greet them together, in that order.', 'L’ultima porta ha due serpenti e non si apre per uno solo. Sebi e Reri: salutali insieme, in quest’ordine.'),
  },
  closed: {
    moulds: L('Behind the door someone keeps count of the moulds. It will open when there are none left to count.', 'Dietro la porta qualcuno tiene il conto degli stampi. Si aprirà quando non ne resterà nessuno da contare.'),
    light: L('A sun disc is carved on the lintel, dull as lead. It wants what every disc wants.', 'Sull’architrave è scolpito un disco solare, spento come piombo. Vuole ciò che vuole ogni disco.'),
    barque: L('The crew will not open the way while the barque is in danger.', 'L’equipaggio non aprirà la via finché la barca è in pericolo.'),
  },
  ui: {
    btn: { retry: L('Try again', 'Riprova') },
    tip: {
      reeds: L('Among the reeds you are hard to see. Crocodiles sleep under still water.', 'Tra le canne è difficile vederti. Sotto l’acqua ferma dormono i coccodrilli.'),
      lamps: L('Three star lamps stand on three islands. Light them all.', 'Tre lampade di stelle, su tre isole. Accendile tutte.'),
      serpent: L('The serpent opens to those who know its name. It is written somewhere in this hour.', 'Il serpente apre a chi conosce il suo nome. È scritto da qualche parte in quest’ora.'),
      sluice: L('The wheel fills and empties the great basin. Look at the bottom before you flood it.', 'La ruota riempie e svuota la grande vasca. Guarda sul fondo prima di allagarla.'),
      sand: L('Where bones lie, the sand swallows. Follow the lamps.', 'Dove ci sono ossa la sabbia inghiotte. Segui le lampade.'),
      moulds: L('The moulds keep making servants. Break the moulds, not only what comes out of them.', 'Gli stampi continuano a creare servi. Rompi gli stampi, non solo ciò che ne esce.'),
      mirror: L('Turn the bronze mirror until the ray reaches the crystal.', 'Gira lo specchio di bronzo finché il raggio raggiunge il cristallo.'),
      umbral: L('In the dark these dead are smoke. Fight them inside the ray.', 'Al buio questi morti sono fumo. Affrontali dentro il raggio.'),
      blocks: L('Push a block by standing behind it. The lever puts everything back.', 'Per spingere un blocco mettiti dietro. La leva rimette tutto a posto.'),
      stars: L('Wait until the bridge has just appeared, then cross without stopping.', 'Aspetta che il ponte sia appena apparso, poi attraversa senza fermarti.'),
      altars: L('Each altar holds one truth. Seven open the upper gate; every truth lightens your heart.', 'Ogni altare custodisce una verità. Sette aprono il cancello in alto; ogni verità alleggerisce il cuore.'),
      geysers: L('A stone that glows is about to burn. It burns your enemies too.', 'Una pietra che si illumina sta per bruciare. Brucia anche i tuoi nemici.'),
      drowned: L('Voices call from the edges of the lake.', 'Delle voci chiamano dai bordi del lago.'),
      barque: L('Strike the serpents that bite the hull: they will turn on you and leave the boat alone.', 'Colpisci i serpenti che mordono lo scafo: se la prenderanno con te e lasceranno stare la barca.'),
    },
  },
  npcs: {
    gate_tchetbi: serpent('tchetbi', 'Tchetbi', ['Apep', 'Mehen', 'Renenutet'], L('A serpent of green stone, upright, taller than the door. It has watched one gate for so long that it asks only one thing.', 'Un serpente di pietra verde, ritto, più alto della porta. Custodisce un cancello da così tanto tempo che chiede una cosa sola.'), L('“Tchetbi.” It says the word after you, slowly, like someone trying on an old ring. The door opens.', '«Tchetbi.» Ripete la parola dopo di te, piano, come chi si prova un vecchio anello. La porta si apre.')),
    gate_tekahra: serpent('tekahra', 'Teka-hra', ['Tchetbi', 'Maga', 'Nehebkau'], L('Water runs from its jaws. “The living sign their names on everything. Tell me mine.”', 'Dalle fauci gli scorre acqua. «I vivi firmano ogni cosa col proprio nome. Dimmi il mio.»'), L('“Teka-hra. Yes.” The water stops. “Behind me is one who does not ask.”', '«Teka-hra. Sì.» L’acqua si ferma. «Dietro di me c’è uno che non domanda.»')),
    gate_setemmaatf: serpent('setemmaatf', 'Set-em-Maat-f', ['Sokar', 'Teka-hra', 'Mehen'], L('Its eyes are two coals. “Everyone is blind in this hour. I am a voice. Whose?”', 'I suoi occhi sono due braci. «In quest’ora sono tutti ciechi. Io sono una voce. Di chi?»'), L('“Set-em-Maat-f,” it agrees, and closes its eyes to let you pass in the dark, politely.', '«Set-em-Maat-f», conferma, e chiude gli occhi per lasciarti passare al buio, con garbo.')),
    gate_abta: serpent('abta', 'Ab-ta', ['Sethu', 'Set-em-Maat-f', 'Seshat'], L('Somebody has balanced a book on its head. It has not moved for some time. “Quietly,” it says. “Who am I?”', 'Qualcuno gli ha messo un libro in equilibrio sulla testa. Non si muove da un pezzo. «Piano», dice. «Chi sono?»'), L('“Ab-ta. Do take the book. It is about me, and it is mostly wrong.”', '«Ab-ta. Prendi pure il libro. Parla di me, ed è quasi tutto sbagliato.»')),
    gate_sethu: serpent('sethu', 'Sethu', ['Ab-ta', 'Apep', 'Tchetbi'], L('The lake burns in its scales. “Be exact,” it says. “I cannot do otherwise.”', 'Il lago brucia nelle sue squame. «Parla con precisione», dice. «Io non so fare altro.»'), L('“Sethu. Exact.” The fire on both sides of the door lies down like a dog.', '«Sethu. Esatto.» Il fuoco ai lati della porta si accuccia come un cane.')),
    gate_sebireri: serpent('sebireri', 'Sebi, Reri', ['Reri, Sebi', 'Isis, Nephthys', 'Shu, Tefnut'], L('One body on this side of the door. On the other, you hear a second one breathing. “Greet us,” say two voices.', 'Un corpo da questa parte della porta. Dall’altra senti respirare il secondo. «Salutaci», dicono due voci.'), L('“Good morning,” they say together. Nobody has said good morning since the sun went down.', '«Buongiorno», dicono insieme. Nessuno diceva buongiorno da quando è calato il sole.')),
  },
  endings: {
    rowers: { title: L('THE NINTH OAR', 'IL NONO REMO'), text: L('Eight people move along the bench to make room.\n\nNefer-Beatet passes you the oar. Khi-Akko has brought something to eat. Meryt, Pa-Seba, Tuy, Ipy, Hor-em-Sed, Neferure whose hand no longer hurts: they say their own names as they pull, one for each stroke, and then they say yours.\n\nThe boat of the sun comes up over the edge of the world. Down there somebody opens a window, sees the light and thinks nothing of it.\n\nTonight you will all do it again.', 'Otto persone si stringono sulla panca per farti posto.\n\nNefer-Beatet ti passa il remo. Khi-Akko ha portato qualcosa da mangiare. Meryt, Pa-Seba, Tuy, Ipy, Hor-em-Sed, Neferura a cui non fa più male la mano: remando dicono il proprio nome, uno per ogni colpo, e poi dicono il tuo.\n\nLa barca del sole spunta dal bordo del mondo. Laggiù qualcuno apre una finestra, vede la luce e non ci fa caso.\n\nStanotte lo farete di nuovo, tutti insieme.'), behemoth: L('You had a whole field of barley waiting and you chose work. I shall never understand people. Move up. No, further. Cats need the middle of the bench.', 'Ti aspettava un intero campo d’orzo e hai scelto di lavorare. Non capirò mai la gente. Fatti più in là. Ancora. Ai gatti serve il centro della panca.') },
    unweighed: { title: L('THE ONE WHO WAS NOT EATEN', 'CHI NON FU DIVORATO'), text: L('Ammit lies down. She looks at you for a while, the way one looks at weather, and then she puts her long head on her paws.\n\nNobody in the hall has written a rule for this. Thoth turns the page and finds it blank.\n\nYou take your heart back from the left pan. It is as heavy as it was; you have only refused to let it be the last word. Osiris says nothing. He points, not at the field, not at the door you came in by, but at a small gate that was not there before.\n\nBehind it there is a road, and it is morning on the road.', 'Ammit si sdraia. Ti guarda per un po’, come si guarda il tempo che fa, poi appoggia la lunga testa sulle zampe.\n\nPer questo caso nessuno ha scritto una regola. Thoth volta pagina e la trova bianca.\n\nRiprendi il tuo cuore dal piatto sinistro. Pesa quanto prima; soltanto, non hai voluto lasciargli l’ultima parola. Osiride non dice nulla. Indica non il campo, non la porta da cui sei entrato, ma un piccolo cancello che prima non c’era.\n\nDietro c’è una strada, e sulla strada è mattina.'), behemoth: L('You fought the Devourer and she is sulking. Do you know how long I have waited to see that? Don’t answer. Walk. I will be right in front of you.', 'Hai affrontato la Divoratrice e adesso tiene il muso. Sai da quanto aspettavo di vederlo? Non rispondere. Cammina. Io ti sto davanti.') },
  },
};

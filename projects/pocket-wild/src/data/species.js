// The creatures of Lina's notebook. Pure data: the simulation, the base and the UI all read from here.
// Text pairs are [italiano, english].

export const ELEMENTS = {
  acqua: { name: ['Acqua', 'Water'], color: '#4fa8dc', icon: '💧', beats: 'brace' },
  brace: { name: ['Brace', 'Ember'], color: '#f0703a', icon: '🔥', beats: 'carta' },
  carta: { name: ['Carta', 'Paper'], color: '#7fb85e', icon: '🍃', beats: 'pietra' },
  pietra: { name: ['Pietra', 'Stone'], color: '#b08a6a', icon: '🪨', beats: 'eco' },
  eco: { name: ['Eco', 'Echo'], color: '#a983dc', icon: '🎵', beats: 'acqua' }
};

export const JOBS = {
  chop: { name: ['Taglio', 'Chopping'], icon: '🪓' },
  mine: { name: ['Scavo', 'Digging'], icon: '⛏️' },
  water: { name: ['Irrigazione', 'Watering'], icon: '💧' },
  kindle: { name: ['Fuoco', 'Kindling'], icon: '🔥' },
  sow: { name: ['Semina', 'Sowing'], icon: '🌱' },
  craft: { name: ['Artigianato', 'Crafting'], icon: '🔨' },
  carry: { name: ['Trasporto', 'Hauling'], icon: '🧺' },
  guard: { name: ['Guardia', 'Guarding'], icon: '🛡️' },
  sing: { name: ['Musica', 'Music'], icon: '🎶' }
};

// skill kinds: dash (charge line), cone, slam (area around self), orb (projectile), volley (3 orbs), heal, burst (area on target)
const S = (id, o) => ({
  id, hp: 60, atk: 10, def: 8, walk: 1.6, run: 5, r: 0.45, h: 1, temper: 'calm', diet: 'bacca', reach: 1.3, legend: false, field: null, ride: null, ...o
});

export const SPECIES = [
  S('truciolo', {
    n: 1, name: ['Truciolo', 'Shavelamb'], el: 'carta', region: 'pastello', hp: 58, atk: 9, h: 0.85, temper: 'shy', walk: 1.4, run: 5,
    jobs: { carry: 1, sow: 1 }, field: 'sniff',
    skill: { kind: 'slam', name: ['Sbuffo di trucioli', 'Shaving Puff'], power: 1.5, r: 3, cd: 7 },
    what: ['Agnello + trucioli di matita', 'Lamb + pencil shavings'],
    note: ['Pagina 1. Si chiama Sassolino. Ha paura dei tuoni, quindi gli ho disegnato un sorriso a prova di tempesta.', 'Page 1. His name is Pebble. He is scared of thunder, so I drew him a storm-proof smile.']
  }),
  S('galliseme', {
    n: 2, name: ['Galliseme', 'Rakehen'], el: 'carta', region: 'pastello', hp: 48, atk: 9, h: 0.9, r: 0.38, temper: 'shy', walk: 1.5, run: 5.4,
    jobs: { sow: 2, carry: 1 },
    skill: { kind: 'volley', name: ['Semina rapida', 'Quick Sowing'], power: 0.7, r: 9, cd: 6 },
    what: ['Gallina + rastrello', 'Hen + garden rake'],
    note: ['Rastrella dove io ho calpestato. Non mi ha mai sgridata.', 'She rakes where I have trampled. She never scolded me once.']
  }),
  S('forbicervo', {
    n: 3, name: ['Forbicervo', 'Shearstag'], el: 'pietra', region: 'pastello', hp: 92, atk: 14, h: 1.9, r: 0.6, temper: 'bold', walk: 1.9, run: 7, reach: 1.9,
    jobs: { chop: 2 }, ride: { type: 'ground', seat: [1.16, -0.05], speed: 9 },
    skill: { kind: 'cone', name: ['Zac!', 'Snip!'], power: 2.1, r: 3.4, cd: 7 },
    what: ['Cervo + forbici da sarta', 'Stag + dressmaker shears'],
    note: ['La mamma cercava le forbici. Le aveva lui. Le ha restituite affilate.', 'Mum was looking for her scissors. He had them. He gave them back sharpened.']
  }),
  S('innaffante', {
    n: 4, name: ['Innaffante', 'Sprinklephant'], el: 'acqua', region: 'pastello', hp: 110, atk: 11, h: 1.3, r: 0.65, temper: 'calm', walk: 1.4, run: 4.6, reach: 1.7,
    jobs: { water: 2, carry: 1 },
    skill: { kind: 'cone', name: ['Doccia fredda', 'Cold Shower'], power: 1.7, r: 5, cd: 7 },
    what: ['Elefantino + innaffiatoio', 'Baby elephant + watering can'],
    note: ['Innaffia anche i sassi. Dice che non si sa mai.', 'He waters stones too. He says you never know.']
  }),
  S('fornasso', {
    n: 5, name: ['Fornasso', 'Stoveger'], el: 'brace', region: 'carta', hp: 98, atk: 13, h: 1.45, r: 0.55, temper: 'bold', walk: 1.5, run: 5,
    jobs: { kindle: 2, guard: 1 }, diet: 'legno',
    skill: { kind: 'cone', name: ['Sportello aperto', 'Open Door'], power: 2, r: 4, cd: 7 },
    what: ['Tasso + stufa di ghisa', 'Badger + cast-iron stove'],
    note: ['La stufa della cucina, ma che ti abbraccia. Attenta allo sportello.', 'The kitchen stove, except it hugs you. Mind the door.']
  }),
  S('comodalpa', {
    n: 6, name: ['Comodalpa', 'Drawermole'], el: 'pietra', region: 'carta', hp: 88, atk: 12, h: 0.95, r: 0.55, temper: 'calm', walk: 1.3, run: 4.4,
    jobs: { mine: 2, carry: 1 }, field: 'dig',
    skill: { kind: 'burst', name: ['Cassetto a sorpresa', 'Surprise Drawer'], power: 2, r: 2.4, cd: 8 },
    what: ['Talpa + cassettiera', 'Mole + chest of drawers'],
    note: ['Nel terzo cassetto tiene i calzini spaiati. Tutti i miei.', 'The third drawer holds odd socks. All of mine.']
  }),
  S('martellepre', {
    n: 7, name: ['Martellepre', 'Malhare'], el: 'eco', region: 'carta', hp: 62, atk: 13, h: 1.35, r: 0.4, temper: 'shy', walk: 1.8, run: 7.2,
    jobs: { craft: 2, mine: 1 },
    skill: { kind: 'slam', name: ['Doppio colpo', 'Double Knock'], power: 1.9, r: 2.8, cd: 6 },
    what: ['Lepre + martelli', 'Hare + mallets'],
    note: ['Batte le orecchie quando pensa. Ha costruito una sedia senza volerlo.', 'He bangs his ears when he thinks. He built a chair by accident.']
  }),
  S('trapuntorso', {
    n: 8, name: ['Trapuntorso', 'Quiltbear'], el: 'carta', region: 'carta', hp: 150, atk: 15, def: 12, h: 1.8, r: 0.8, temper: 'bold', walk: 1.5, run: 5.6, reach: 1.9,
    jobs: { guard: 2, carry: 2 }, ride: { type: 'ground', seat: [1.38, -0.12], speed: 8 },
    skill: { kind: 'heal', name: ['Rimbocco', 'Tuck In'], power: 0.35, r: 8, cd: 14 },
    what: ['Orso + trapunta', 'Bear + patchwork quilt'],
    note: ['Dentro è imbottito di pomeriggi. Se hai la febbre, chiamalo.', 'He is stuffed with afternoons. If you have a fever, call him.']
  }),
  S('carpabarca', {
    n: 9, name: ['Carpabarca', 'Paperkoi'], el: 'acqua', region: 'acquerello', hp: 96, atk: 12, h: 1.2, r: 0.7, temper: 'calm', walk: 2, run: 6, water: true, reach: 1.8,
    jobs: { water: 3 }, ride: { type: 'swim', seat: [0.72, 0.12], speed: 11 },
    skill: { kind: 'dash', name: ['Onda di prua', 'Bow Wave'], power: 1.9, r: 6, cd: 7 },
    what: ['Carpa + barchetta di carta', 'Carp + paper boat'],
    note: ['L\'abbiamo varata nella vasca. È tornata tre giorni dopo, più grande.', 'We launched her in the bathtub. She came back three days later, bigger.']
  }),
  S('cicombrello', {
    n: 10, name: ['Cicombrello', 'Brollystork'], el: 'acqua', region: 'acquerello', hp: 70, atk: 12, h: 1.7, r: 0.45, temper: 'shy', walk: 1.7, run: 6.4,
    jobs: { water: 1, carry: 2 }, field: 'glide',
    skill: { kind: 'volley', name: ['Acquazzone', 'Downpour'], power: 0.8, r: 10, cd: 7 },
    what: ['Cicogna + ombrello', 'Stork + umbrella'],
    note: ['Si apre quando piove. Una volta è rimasta aperta fino al mare.', 'She opens when it rains. Once she stayed open all the way to the sea.']
  }),
  S('granchiave', {
    n: 11, name: ['Granchiave', 'Latchcrab'], el: 'pietra', region: 'acquerello', hp: 84, atk: 14, def: 14, h: 0.8, r: 0.55, temper: 'bold', walk: 1.6, run: 4.8,
    jobs: { craft: 2, mine: 1 }, field: 'unlock',
    skill: { kind: 'burst', name: ['Doppia mandata', 'Double Lock'], power: 2.1, r: 2.4, cd: 8 },
    what: ['Granchio + chiavi', 'Crab + keys'],
    note: ['Apre tutto tranne la porta della mia stanza. Quella la lascia chiudere a me.', 'He opens everything but my bedroom door. That one he lets me close.']
  }),
  S('fisarmobruco', {
    n: 12, name: ['Fisarmobruco', 'Accordillar'], el: 'eco', region: 'acquerello', hp: 78, atk: 10, h: 0.9, r: 0.5, temper: 'calm', walk: 1.1, run: 3.6,
    jobs: { sing: 2, craft: 1 },
    skill: { kind: 'heal', name: ['Valzer lento', 'Slow Waltz'], power: 0.25, r: 9, cd: 11 },
    what: ['Bruco + fisarmonica', 'Caterpillar + accordion'],
    note: ['Il nonno suonava così. Quando cammina, si sente la domenica.', 'Grandpa played like this. When it walks you can hear Sunday.']
  }),
  S('dondolo', {
    n: 13, name: ['Dondolo', 'Rockinghoof'], el: 'eco', region: 'terracotta', hp: 104, atk: 14, h: 2, r: 0.6, temper: 'shy', walk: 2, run: 8.6, reach: 1.8,
    jobs: { carry: 2, chop: 1 }, ride: { type: 'ground', seat: [1.3, -0.02], speed: 14 },
    skill: { kind: 'dash', name: ['Carica a dondolo', 'Rocking Charge'], power: 2.1, r: 8, cd: 7 },
    what: ['Cavallo a dondolo', 'Rocking horse'],
    note: ['Mio fratello diceva che non andava da nessuna parte. Lui invece ci andava, di notte.', 'My brother said it went nowhere. It did go, at night.']
  }),
  S('cestaruga', {
    n: 14, name: ['Cestaruga', 'Baskettoise'], el: 'carta', region: 'terracotta', hp: 140, atk: 10, def: 16, h: 1.1, r: 0.7, temper: 'calm', walk: 1, run: 3,
    jobs: { carry: 3, sow: 1 }, field: 'harvest',
    skill: { kind: 'heal', name: ['Merenda', 'Picnic'], power: 0.4, r: 7, cd: 15 },
    what: ['Tartaruga + cesto della spesa', 'Tortoise + shopping basket'],
    note: ['Va piano perché ha dentro le uova.', 'She goes slowly because of the eggs.']
  }),
  S('ricciospillo', {
    n: 15, name: ['Ricciospillo', 'Pinhog'], el: 'pietra', region: 'terracotta', hp: 74, atk: 16, def: 12, h: 0.8, r: 0.5, temper: 'bold', walk: 1.6, run: 5.4,
    jobs: { guard: 2, craft: 1 },
    skill: { kind: 'volley', name: ['Punto e spillo', 'Pins and Stitches'], power: 1, r: 10, cd: 6 },
    what: ['Riccio + puntaspilli', 'Hedgehog + pincushion'],
    note: ['Punge solo chi ha fretta.', 'He only pricks people in a hurry.']
  }),
  S('tostarana', {
    n: 16, name: ['Tostarana', 'Toastoad'], el: 'brace', region: 'terracotta', hp: 80, atk: 16, h: 0.95, r: 0.5, temper: 'bold', walk: 1.8, run: 6,
    jobs: { kindle: 2, craft: 1 }, diet: 'pane',
    skill: { kind: 'burst', name: ['Pronto!', 'Ding!'], power: 2.3, r: 2.6, cd: 7 },
    what: ['Rana + tostapane', 'Frog + toaster'],
    note: ['Salta sempre un attimo prima che tu sia pronta.', 'It always jumps a moment before you are ready.']
  }),
  S('librellula', {
    n: 17, name: ['Librellula', 'Pagewing'], el: 'carta', region: 'carboncino', hp: 72, atk: 17, h: 1.3, r: 0.45, temper: 'shy', walk: 2.4, run: 7.6, hover: 0.7,
    jobs: { craft: 3, sow: 1 },
    skill: { kind: 'volley', name: ['Pagine al vento', 'Loose Pages'], power: 1.1, r: 11, cd: 6 },
    what: ['Libellula + libro', 'Dragonfly + book'],
    note: ['Legge volando. Sbatte contro le finestre nei capitoli tristi.', 'It reads as it flies. It hits windows in the sad chapters.']
  }),
  S('lampadipo', {
    n: 18, name: ['Lampadipo', 'Chandelopus'], el: 'brace', region: 'carboncino', hp: 112, atk: 18, h: 1.7, r: 0.65, temper: 'calm', walk: 1.6, run: 5, hover: 0.5,
    jobs: { kindle: 3, guard: 1 }, field: 'light',
    skill: { kind: 'slam', name: ['Tutte accese', 'All Lit'], power: 2.2, r: 4.2, cd: 8 },
    what: ['Polpo + lampadario', 'Octopus + chandelier'],
    note: ['Quando il buio fa rumore, lui accende un braccio alla volta.', 'When the dark makes noises, he lights one arm at a time.']
  }),
  S('aquirazza', {
    n: 19, name: ['Aquirazza', 'Kiteray'], el: 'eco', region: 'carboncino', hp: 100, atk: 17, h: 1.2, r: 0.8, temper: 'shy', walk: 2.6, run: 8, hover: 1.4,
    jobs: { water: 2, carry: 2 }, ride: { type: 'fly', seat: [0.42, 0.1], speed: 15 },
    skill: { kind: 'dash', name: ['Filo teso', 'Taut String'], power: 2.2, r: 9, cd: 7 },
    what: ['Razza + aquilone', 'Ray + kite'],
    note: ['Il filo l\'ho lasciato andare io. Apposta.', 'I let go of the string. On purpose.']
  }),
  S('organodrago', {
    n: 20, name: ['Organodrago', 'Pipewyrm'], el: 'eco', region: 'carboncino', hp: 220, atk: 24, def: 18, h: 2.6, r: 1.1, temper: 'bold', walk: 2, run: 7.4, reach: 2.8, legend: true,
    jobs: { kindle: 3, sing: 3, guard: 3 }, ride: { type: 'fly', seat: [1.52, 0.55], speed: 18 },
    skill: { kind: 'cone', name: ['Toccata', 'Toccata'], power: 2.8, r: 8, cd: 9 },
    what: ['Drago + organo a canne', 'Dragon + pipe organ'],
    note: ['L\'ultimo che ho disegnato. Mi mancava il fiato, così gliel\'ho dato a lui.', 'The last one I drew. I was short of breath, so I gave it to him.']
  })
];

export const SP = Object.fromEntries(SPECIES.map((s) => [s.id, s]));

export const statsFor = (sp, lvl) => ({
  hp: Math.round(sp.hp * (1 + 0.11 * (lvl - 1))),
  atk: sp.atk * (1 + 0.085 * (lvl - 1)),
  def: sp.def * (1 + 0.06 * (lvl - 1))
});

export const elementFactor = (a, b) => (!a || !b ? 1 : ELEMENTS[a].beats === b ? 1.5 : ELEMENTS[b].beats === a ? 0.7 : 1);

// Blots: living stains with no creature inside. They can simply be washed away.
export const BLOTS = {
  macchia: { hp: 34, atk: 8, def: 4, run: 3.6, r: 0.5, h: 0.9, reach: 1.2, name: ['Macchia', 'Blot'] },
  strappo: { hp: 24, atk: 10, def: 2, run: 6.2, r: 0.45, h: 1.2, reach: 1.3, hover: 1.1, name: ['Strappo', 'Tatter'] },
  gommone: { hp: 130, atk: 18, def: 14, run: 2.4, r: 0.9, h: 2, reach: 2, name: ['Gommone', 'Rubber Brute'] }
};

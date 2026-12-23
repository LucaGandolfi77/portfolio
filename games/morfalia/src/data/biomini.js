/* ===== MORFALIA · 56 Biomini Creatures ===== */

export const BIOMINI = [
  {
    id: 'fogliolo', name: 'Fogliolo', element: 'Legno', icon: '🌱',
    bodyColor: '#76d67a', accentColor: '#3e8c49', shape: 'round_leaf',
    region: 'landa', teaches: 'sprout', gift: 'herb', favFood: 'berry_soup',
    bio: 'Un germoglio paffuto che canta al sole per far spuntare l\'erba.',
    quotes: [
      'Sento il profumo della rugiada! Con Germoglio puoi risvegliare ogni zolla grigia!',
      'Quando cammini sul prato verde, le mie foglie tintinnano di gioia.',
      'Grazie per avermi preparato un posticino così soffice!'
    ]
  },
  {
    id: 'gocciolino', name: 'Gocciolino', element: 'Vetro', icon: '💧',
    bodyColor: '#69c9f5', accentColor: '#2d7fb3', shape: 'drop',
    region: 'landa', teaches: 'splash', gift: 'clay', favFood: 'strawberry',
    bio: 'Una goccia sorridente che rimbalza sulle pozzanghere e adora gli orti.',
    quotes: [
      'Plof! Usa Zampillo per scavare stagni o innaffiare i tuoi semi!',
      'L\'acqua ricorda il percorso dei vecchi fiumi della valle.',
      'Se piove, non serve nemmeno innaffiare: che vacanza!'
    ]
  },
  {
    id: 'bracino', name: 'Bracino', element: 'Ottone', icon: '🔥',
    bodyColor: '#ff8a5b', accentColor: '#ffd466', shape: 'flame',
    region: 'landa', teaches: 'flame', gift: 'wood', favFood: 'golden_bread',
    bio: 'Un carboncino allegro che scalda le notti fredde e ama i falò.',
    quotes: [
      'Crack-pop! Col mio potere Fiammata accendi falò e sciogli i rovi secchi!',
      'Questo focolare è perfetto per raccontare storie di sera.',
      'Ho riscaldato qualche pietra per te, Gemma!'
    ]
  },
  {
    id: 'muschietto', name: 'Muschietto', element: 'Legno', icon: '🦔',
    bodyColor: '#5fa36c', accentColor: '#c2e38f', shape: 'spiky',
    region: 'landa', teaches: null, gift: 'berry', favFood: 'berry_soup',
    bio: 'Un riccio ricoperto di muschio morbido e minuscoli fiorellini.',
    quotes: [
      'Mi piacciono le panchine di tronco: ci faccio pisolini lunghissimi.',
      'Hai trovato i vecchi diari nella Landa? I Custodi amavano questo prato.'
    ]
  },
  {
    id: 'pollinello', name: 'Pollinello', element: 'Vento', icon: '🐝',
    bodyColor: '#f7d55c', accentColor: '#4f3b22', shape: 'winged',
    region: 'landa', teaches: null, gift: 'pollen', favFood: 'honey_cookies',
    bio: 'Un bombo dorato che danza tra i vasi di fiori spargendo polline.',
    quotes: [
      'Bzzz! Più fiori pianti, più polline dorato posso portarti!',
      'Le fragole di rugiada crescono due volte più felici col mio ronzio.'
    ]
  },
  {
    id: 'ramosauro', name: 'Ramosauro', element: 'Legno', icon: '🦎',
    bodyColor: '#8ec45a', accentColor: '#5c4128', shape: 'horned',
    region: 'costa', teaches: 'cut', gift: 'wood', favFood: 'golden_bread',
    bio: 'Una piccola lucertola-arbusto con foglie affilate come forbici da potatura.',
    quotes: [
      'Vrrrr! Senti la nota bassa? È il Ronzio: tronchi e rovi si sciolgono in legname!',
      'Anche sulla costa desolata possono crescere palme e siepi.'
    ]
  },
  {
    id: 'sabbietta', name: 'Sabbietta', element: 'Pietra', icon: '🦀',
    bodyColor: '#e8b674', accentColor: '#c46f43', shape: 'crab',
    region: 'costa', teaches: null, gift: 'sand_ore', favFood: 'berry',
    bio: 'Un granchietto timido che scolpisce castelli di sabbia dorata.',
    quotes: [
      'Click-clack! Da quando hai lavato la cenere, la spiaggia splende!',
      'Con la sabbia silicea puoi fondere vetro limpidissimo.'
    ]
  },
  {
    id: 'corallina', name: 'Corallina', element: 'Vetro', icon: '🪸',
    bodyColor: '#ff8da1', accentColor: '#ffd0db', shape: 'star',
    region: 'costa', teaches: null, gift: 'shell', favFood: 'strawberry_cake',
    bio: 'Una stella marina di corallo rosa che colleziona conchiglie musicali.',
    quotes: [
      'Appoggia l\'orecchio a una conchiglia: sentirai il canto della marea.',
      'Gli archi di conchiglie rendono la baia un sogno!'
    ]
  },
  {
    id: 'ondolina', name: 'Ondolina', element: 'Vetro', icon: '🦭',
    bodyColor: '#7ad8e8', accentColor: '#effcff', shape: 'round_ear',
    region: 'costa', teaches: null, gift: 'shell', favFood: 'strawberry',
    bio: 'Una foca di schiuma marina che fa capriole vicino alle fontane.',
    quotes: [
      'Swoosh! Il Faro delle Maree guidava le navi dei Custodi verso il porto.',
      'Che bello rilassarsi sotto un ombrellone costiero!'
    ]
  },
  {
    id: 'rugiadina', name: 'Rugiadina', element: 'Vetro', icon: '🐸',
    bodyColor: '#67cf9c', accentColor: '#f5e169', shape: 'frog',
    region: 'costa', teaches: null, gift: 'herb', favFood: 'berry_soup',
    bio: 'Una rana con una ninfea in testa che prevede la pioggia con un gracidio.',
    quotes: [
      'Craa! Amo quando scende la pioggia calda sulla costa.',
      'Gli stagni collegati dai ponti sono il mio percorso preferito.'
    ]
  },
  {
    id: 'ciotolino', name: 'Ciottolaia', element: 'Pietra', icon: '🪨',
    bodyColor: '#a7a39b', accentColor: '#7d9a8c', shape: 'cairn',
    region: 'creste', teaches: 'smash', gift: 'stone', favFood: 'golden_bread',
    bio: 'Quattro ciottoli di fiume in equilibrio, uno sull\'altro. Non ha braccia: chiede per favore alla pietra.',
    quotes: [
      'Toc. Ascolta dove la pietra è vuota, poi un Rintocco solo.',
      'Se mi inclino, non spingermi: sto pensando.'
    ]
  },
  {
    id: 'voltacchio', name: 'Grillotto', element: 'Rame', icon: '🦗',
    bodyColor: '#c79a3e', accentColor: '#5fd0c0', shape: 'cricket',
    region: 'creste', teaches: 'spark', gift: 'spark_core', favFood: 'honey_cookies',
    bio: 'Un grillo d\'ottone con due chiavette da carillon: quando strofina le ali fa scintille.',
    quotes: [
      'Cri-zzt! Ti lascio la Scintilla: prova sui generatori e sui lampioni!',
      'Quando la Centrale Eolica riparte, canto in tre quarti fino all\'alba.'
    ]
  },
  {
    id: 'ferrotto', name: 'Ferrotto', element: 'Pietra', icon: '🪲',
    bodyColor: '#8d9cb0', accentColor: '#d98a4e', shape: 'crab',
    region: 'creste', teaches: null, gift: 'iron_ore', favFood: 'turnip',
    bio: 'Uno scarabeo dalla corazza di rame che lucida i macchinari antichi.',
    quotes: [
      'Clink! La tua fornace è uno spettacolo d\'ingegneria.',
      'Ho trovato un pezzetto di ferro lucido tra le rocce per te.'
    ]
  },
  {
    id: 'fornacino', name: 'Mattonella', element: 'Ottone', icon: '🐌',
    bodyColor: '#c4614a', accentColor: '#f0c890', shape: 'snail',
    region: 'creste', teaches: null, gift: 'brick', favFood: 'mushroom_broth',
    bio: 'Una chiocciola con un piccolo forno di mattoni al posto del guscio: il comignolo fuma piano.',
    quotes: [
      'Con calma... il pane buono non ha mai avuto fretta.',
      'Una fornace, una cucina e una panchina: io mi trasferisco.'
    ]
  },
  {
    id: 'piumavento', name: 'Piumavento', element: 'Vento', icon: '🕊️',
    bodyColor: '#e6f2fa', accentColor: '#88c5eb', shape: 'winged',
    region: 'creste', teaches: null, gift: 'pollen', favFood: 'honey_cookies',
    bio: 'Un uccellino morbido come una nuvola che plana lungo i mulini.',
    quotes: [
      'Cip-fiuu! Dall\'alto delle Creste si intravedono già le Isole Sospese!',
      'Il vento porta notizie da ogni angolo di Morfalia.'
    ]
  },
  {
    id: 'zefirino', name: 'Zefirino', element: 'Vento', icon: '🍃',
    bodyColor: '#8df0d8', accentColor: '#40a89a', shape: 'drop',
    region: 'foresta', teaches: 'breeze', gift: 'pollen', favFood: 'strawberry_cake',
    bio: 'Un folletto d\'aria limpida capace di spazzare via le spore sopite.',
    quotes: [
      'Fshhh! Con Brezza puoi dissolvere la nebbia viola nella Foresta!',
      'Respira a fondo: il bosco sta tornando a sognare in pace.'
    ]
  },
  {
    id: 'lumifungo', name: 'Lumifungo', element: 'Spore', icon: '🍄',
    bodyColor: '#79f2b8', accentColor: '#a67cff', shape: 'mushroom',
    region: 'foresta', teaches: null, gift: 'glow_mushroom', favFood: 'mushroom_broth',
    bio: 'Un funghetto con cappello luminescente che danza al calar della sera.',
    quotes: [
      'Di notte la Foresta diventa una galassia di piccole lanterne verdi!',
      'Le lampade fungo ci fanno sentire subito a casa.'
    ]
  },
  {
    id: 'ombraluce', name: 'Ombraluce', element: 'Spore', icon: '🦉',
    bodyColor: '#766ba8', accentColor: '#ffdf78', shape: 'winged',
    region: 'foresta', teaches: null, gift: 'glow_mushroom', favFood: 'moon_carrot',
    bio: 'Un gufo lanterna dagli occhi d\'ambra che custodisce la memoria degli alberi.',
    quotes: [
      'Huuu... Ricordo quando il primo rintocco di Orsola, il giorno in cui i Custodi la appesero.',
      'Le carote lunari brillano dello stesso chiarore delle stelle.'
    ]
  },
  {
    id: 'solaris', name: 'Solaris', element: 'Legno', icon: '🌻',
    bodyColor: '#ffd447', accentColor: '#69b858', shape: 'star',
    region: 'foresta', teaches: null, gift: 'pollen', favFood: 'strawberry_cake',
    bio: 'Un girasole fluttuante che porta un raggio di sole anche nel fitto del bosco.',
    quotes: [
      'Ogni radura illuminata fa risvegliare l\'Albero Madre!',
      'Hai mai visto una serra piena di luce? Sarebbe meravigliosa.'
    ]
  },
  {
    id: 'cristallino', name: 'Cristallino', element: 'Cristallo', icon: '🦊',
    bodyColor: '#b7d6ff', accentColor: '#f5b8ff', shape: 'round_ear',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'moon_carrot',
    bio: 'Una volpe di quarzo traslucido che rifrange arcobaleni sul terreno.',
    quotes: [
      'I pilastri di cristallo cantano quando soffia la brezza alta.',
      'Le Isole Sospese erano l\'osservatorio dei Custodi!'
    ]
  },
  {
    id: 'gemmoro', name: 'Gemmoro', element: 'Pietra', icon: '💎',
    bodyColor: '#b388eb', accentColor: '#7cf2ff', shape: 'golem',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'harmony_elixir',
    bio: 'Un pacifico golem di ametista che raccoglie schegge stellari.',
    quotes: [
      'Tlin-tlon... La tua presenza calma le antiche rovine celesti.',
      'Tieni questo cristallo: risuona in perfetta armonia.'
    ]
  },
  {
    id: 'nubolino', name: 'Sbuffo', element: 'Vento', icon: '🫖',
    bodyColor: '#f2f4f8', accentColor: '#5f86c9', shape: 'teapot',
    region: 'isole', teaches: null, gift: 'spark_core', favFood: 'honey_cookies',
    bio: 'Una teiera di porcellana che ha imparato a volare a furia di sbuffare. Le nuvole delle Isole le fa lui.',
    quotes: [
      'Pfff! Ancora un infuso e nevica.',
      'Le casette lassù hanno tutte bisogno di qualcosa di caldo.'
    ]
  },
  {
    id: 'luminella', name: 'Luminella', element: 'Luce', icon: '🦋',
    bodyColor: '#f2a7ff', accentColor: '#8cf7d7', shape: 'winged',
    region: 'isole', teaches: 'echo', gift: 'crystal', favFood: 'harmony_elixir',
    bio: 'Una farfalla prismatica nata dal canto dei cristalli armonici.',
    quotes: [
      'Ti dono l\'Eco Armonico: con un solo gesto farai fiorire un\'intera radura!',
      'Gemma, i tuoi innesti sono un ponte tra i Custodi e la natura.'
    ]
  },
  {
    id: 'astralio', name: 'Lanterna Madre', element: 'Luce', icon: '🕯️',
    bodyColor: '#7fb6d9', accentColor: '#ffcf6b', shape: 'lantern_moth',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'harmony_elixir',
    bio: 'Una grande falena di vetro piombato: le sue ali sono finestre che si accendono quando la valle canta.',
    quotes: [
      'Volavo al buio da secoli, piccola Gemma. Poi ho sentito una campana.',
      'Nella Serra delle Campane ogni fiore ha una nota. Io le illumino soltanto.'
    ]
  },
  // --- 16 NUOVI BIOMINI ORIGINALI (Totale 40) ---
  {
    id: 'trifoglino', name: 'Trifoglino', element: 'Legno', icon: '🍀',
    bodyColor: '#58c964', accentColor: '#b7ff9e', shape: 'round_leaf',
    region: 'landa', teaches: null, gift: 'herb', favFood: 'turnip',
    bio: 'Un folletto portafortuna a quattro foglie che spunta nei prati più curati.',
    quotes: [
      'Chi trova un prato fiorito trova un tesoro!',
      'Porto fortuna a chi coltiva la terra con gentilezza.'
    ]
  },
  {
    id: 'talpino', name: 'Talpino', element: 'Pietra', icon: '🐾',
    bodyColor: '#9c785c', accentColor: '#f2c1b0', shape: 'spiky',
    region: 'landa', teaches: null, gift: 'clay', favFood: 'turnip',
    bio: 'Una talpina morbida con un nasino rosa che scova argilla fresca sottoterra.',
    quotes: [
      'Sgrunt-snif! Sento profumo di argilla morbida e rape croccanti!',
      'Gli orti ben innaffiati sono il mio posto preferito per scavare.'
    ]
  },
  {
    id: 'lucciolina', name: 'Lucciolina', element: 'Luce', icon: '✨',
    bodyColor: '#fff082', accentColor: '#8cf7b8', shape: 'winged',
    region: 'landa', teaches: null, gift: 'pollen', favFood: 'berry_soup',
    bio: 'Una minuscola lanterna alata che danza intorno ai falò al tramonto.',
    quotes: [
      'Bzzz-tlin! Di sera illuminiamo la valle insieme alle tue lanterne!',
      'Ogni fiore che pianti accende una nuova scintilla.'
    ]
  },
  {
    id: 'medusella', name: 'Medusella', element: 'Vetro', icon: '🪼',
    bodyColor: '#8ad8ff', accentColor: '#e8b5ff', shape: 'drop',
    region: 'costa', teaches: null, gift: 'shell', favFood: 'strawberry',
    bio: 'Una medusa di rugiada trasparente che galleggia leggera lungo la baia.',
    quotes: [
      'Bloop... Le onde cantano quando l\'acqua torna limpida.',
      'Le mie campanelle brillano sotto la luce della luna.'
    ]
  },
  {
    id: 'tartamar', name: 'Tartamar', element: 'Vetro', icon: '🐢',
    bodyColor: '#4fa88f', accentColor: '#ffe099', shape: 'golem',
    region: 'costa', teaches: null, gift: 'sand_ore', favFood: 'berry',
    bio: 'Una tartaruga marina dal guscio levigato dalle maree e coperto di sabbia d\'oro.',
    quotes: [
      'Piano piano si ricostruisce tutta la baia!',
      'Adoro sonnecchiare vicino ai pontili di legno.'
    ]
  },
  {
    id: 'perletta', name: 'Perletta', element: 'Vetro', icon: '🦪',
    bodyColor: '#ffd9e8', accentColor: '#fff8d6', shape: 'round_ear',
    region: 'costa', teaches: null, gift: 'shell', favFood: 'strawberry_cake',
    bio: 'Uno spirito di madreperla che custodisce sassolini lucenti e melodie marine.',
    quotes: [
      'Tlin! Ogni conchiglia racconta una storia dei vecchi marinai.',
      'La fontana della piazzetta suona come una cascata di perle!'
    ]
  },
  {
    id: 'scintillino', name: 'Bobina', element: 'Rame', icon: '🐛',
    bodyColor: '#d07a45', accentColor: '#f6d27a', shape: 'caterpillar',
    region: 'creste', teaches: null, gift: 'spark_core', favFood: 'honey_cookies',
    bio: 'Un bruco avvolto in filo di rame che si srotola quando è felice.',
    quotes: [
      'Mmmmm... senti come ronzo? È la mia corrente buona.',
      'Se accendi un lampione, mi arrotolo lì sotto a dormire.'
    ]
  },
  {
    id: 'magmino', name: 'Magmino', element: 'Ottone', icon: '🌋',
    bodyColor: '#e65a3e', accentColor: '#ffcf54', shape: 'flame',
    region: 'creste', teaches: null, gift: 'brick', favFood: 'golden_bread',
    bio: 'Una piccola salamandra di brace che riscalda i mattoni nelle fornaci.',
    quotes: [
      'Fwoosh! Senza un buon fuoco non si fonde né vetro né ferro!',
      'Il calore gentile tiene lontana la nebbia.'
    ]
  },
  {
    id: 'quarzo', name: 'Quarzo', element: 'Pietra', icon: '🪨',
    bodyColor: '#b8b0bd', accentColor: '#98e2ff', shape: 'golem',
    region: 'creste', teaches: null, gift: 'iron_ore', favFood: 'turnip',
    bio: 'Un piccolo cristallo-roccia timido che si mimetizza tra i massi di basalto.',
    quotes: [
      'Clack... Sembravo solo un sasso, vero?',
      'Sotto il basalto delle Creste si nascondono vene di ferro purissimo.'
    ]
  },
  {
    id: 'falchetto', name: 'Falchetto', element: 'Vento', icon: '🦅',
    bodyColor: '#8cb3d9', accentColor: '#fff2cc', shape: 'winged',
    region: 'creste', teaches: null, gift: 'pollen', favFood: 'honey_cookies',
    bio: 'Un falco delle correnti ascensionali che sorvola i mulini a vento.',
    quotes: [
      'Kreee! Dall\'alto vedo tutte le strade che stai tracciando!',
      'I mulini a vento creano correnti perfette per planare.'
    ]
  },
  {
    id: 'volpombra', name: 'Volpombra', element: 'Spore', icon: '🦊',
    bodyColor: '#6d5b9e', accentColor: '#b4f5d6', shape: 'round_ear',
    region: 'foresta', teaches: null, gift: 'glow_mushroom', favFood: 'moon_carrot',
    bio: 'Una volpe del crepuscolo con la coda che brilla di verde bosco.',
    quotes: [
      'Shhh... Segui le lanterne nel bosco e non ti perderai mai.',
      'Le carote lunari sono il mio spuntino preferito!'
    ]
  },
  {
    id: 'lichenino', name: 'Lichenino', element: 'Legno', icon: '🌿',
    bodyColor: '#66b583', accentColor: '#d9f799', shape: 'spiky',
    region: 'foresta', teaches: null, gift: 'wood', favFood: 'mushroom_broth',
    bio: 'Un piccolo spirito di corteccia e lichene che abbraccia le statue di muschio.',
    quotes: [
      'L\'Albero Madre ricorda il nome di ogni creatura della foresta.',
      'Un buon brodo di funghi scalda anche le radici più antiche!'
    ]
  },
  {
    id: 'falena', name: 'Falena', element: 'Spore', icon: '🦋',
    bodyColor: '#c9a6f5', accentColor: '#8ef5c8', shape: 'winged',
    region: 'foresta', teaches: null, gift: 'pollen', favFood: 'honey_cookies',
    bio: 'Una falena vellutata attirata dal bagliore delle lampade fungo.',
    quotes: [
      'Flut-flut... La tua luce verde è così riposante!',
      'Spargo polline dorato su ogni sentiero illuminato.'
    ]
  },
  {
    id: 'cometa', name: 'Cometa', element: 'Luce', icon: '🌟',
    bodyColor: '#ffe77a', accentColor: '#fff9d6', shape: 'star',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'harmony_elixir',
    bio: 'Una stella caduta tra le nuvole che tintinna come un carillon.',
    quotes: [
      'Ting-aling! Brillo più forte quando tutti gli abitanti sorridono!',
      'Le Isole Sospese sono più vicine alle stelle che alla terra.'
    ]
  },
  {
    id: 'prisma', name: 'Prisma', element: 'Cristallo', icon: '🔷',
    bodyColor: '#7ce2ff', accentColor: '#ffadf0', shape: 'drop',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'moon_carrot',
    bio: 'Un prisma vivente che trasforma i raggi del sole in piccoli arcobaleni.',
    quotes: [
      'Vedi quanti colori ci sono in una sola goccia di rugiada?',
      'La pietra celeste risuona benissimo con i pilastri di cristallo.'
    ]
  },
  {
    id: 'aurorina', name: 'Aurorina', element: 'Vento', icon: '🌈',
    bodyColor: '#ffa8d8', accentColor: '#8ef7e4', shape: 'winged',
    region: 'isole', teaches: null, gift: 'spark_core', favFood: 'strawberry_cake',
    bio: 'Una creatura eterea delle alte quote che tesse nastri d\'aurora nel cielo.',
    quotes: [
      'Quando l\'aurora scende sulle isole, tutta Morfalia sogna in pace.',
      'Che gioia vedere questo cielo ripopolarsi!'
    ]
  },
  // --- 16 NUOVI BIOMINI ORIGINALI (Totale 56) ---
  {
    id: 'ghirino', name: 'Ghirino', element: 'Legno', icon: '🌰',
    bodyColor: '#b58352', accentColor: '#6bbd5e', shape: 'round_ear',
    region: 'landa', teaches: null, gift: 'wood', favFood: 'berry',
    bio: 'Uno scoiattolino ghianda dalla coda soffice che raccoglie bacche e nocciole.',
    quotes: [
      'Crik-crok! Ho nascosto tre bacche dolci vicino al vecchio sentiero!',
      'Gli alberi torneranno presto a ombreggiare tutta la Landa.'
    ]
  },
  {
    id: 'castorino', name: 'Castorino', element: 'Vetro', icon: '🦫',
    bodyColor: '#8f6142', accentColor: '#d9b589', shape: 'golem',
    region: 'landa', teaches: null, gift: 'lumber', favFood: 'turnip',
    bio: 'Un piccolo castoro ingegnere che adora costruire ponticelli sui ruscelli.',
    quotes: [
      'Slap! Un buon ponte di legno unisce sempre nuovi amici!',
      'Se ti serve legname lavorato, passa a salutarmi.'
    ]
  },
  {
    id: 'papavero', name: 'Papavero', element: 'Legno', icon: '🌺',
    bodyColor: '#ff6e76', accentColor: '#ffe875', shape: 'star',
    region: 'landa', teaches: null, gift: 'herb', favFood: 'honey_cookies',
    bio: 'Un bocciolo scarlatto che apre i petali solo quando sente risuonare l\'armonia.',
    quotes: [
      'I prati fioriti sono la coperta più bella della valle!',
      'Grazie per avermi dato tanta luce.'
    ]
  },
  {
    id: 'stellamar', name: 'Stellamar', element: 'Vetro', icon: '⭐',
    bodyColor: '#ffad5e', accentColor: '#fff0a6', shape: 'star',
    region: 'costa', teaches: null, gift: 'shell', favFood: 'strawberry',
    bio: 'Una stella marina dorata che brilla sulle rive pulite dalla cenere.',
    quotes: [
      'Quando la sabbia torna d\'oro, brilliamo come un cielo rovesciato!',
      'Adoro il suono delle onde calme.'
    ]
  },
  {
    id: 'gabbianello', name: 'Gabbianello', element: 'Vento', icon: '🕊️',
    bodyColor: '#f2f6ff', accentColor: '#6ba4d9', shape: 'winged',
    region: 'costa', teaches: null, gift: 'sand_ore', favFood: 'golden_bread',
    bio: 'Un gabbiano curioso che porta messaggi tra i porti e i fari della costa.',
    quotes: [
      'Kyaa! Dall\'alto il Faro delle Maree è magnifico!',
      'La brezza marina porta sempre buone notizie.'
    ]
  },
  {
    id: 'delfinello', name: 'Delfinello', element: 'Vetro', icon: '🐬',
    bodyColor: '#66c2f0', accentColor: '#d9f5ff', shape: 'drop',
    region: 'costa', teaches: null, gift: 'shell', favFood: 'strawberry_cake',
    bio: 'Un delfino giocoso che salta tra gli spruzzi delle fontane costiere.',
    quotes: [
      'Fiuuu-splash! Hai visto che salto?',
      'L\'acqua della baia non è mai stata così fresca!'
    ]
  },
  {
    id: 'tuonino', name: 'Tuonino', element: 'Rame', icon: '⚡',
    bodyColor: '#f5c542', accentColor: '#5c6687', shape: 'spiky',
    region: 'creste', teaches: null, gift: 'spark_core', favFood: 'honey_cookies',
    bio: 'Un riccio temporalesco dalle spine dorate che accumula elettricità statica.',
    quotes: [
      'Zzz-crack! Con una piccola scintilla riaccendiamo tutte le Creste!',
      'I lampioni dei Custodi sono i miei giocattoli preferiti.'
    ]
  },
  {
    id: 'capriolo', name: 'Capriolo', element: 'Pietra', icon: '🐐',
    bodyColor: '#c2b09b', accentColor: '#6b5b4b', shape: 'horned',
    region: 'creste', teaches: null, gift: 'stone', favFood: 'turnip',
    bio: 'Un stambecco agile delle terrazze rocciose con corna levigate come marmo.',
    quotes: [
      'Toc-toc! Nessuna scogliera è troppo ripida per noi!',
      'Le pietre delle Creste sono perfette per costruire case solide.'
    ]
  },
  {
    id: 'lingottino', name: 'Lingottino', element: 'Pietra', icon: '🪙',
    bodyColor: '#d99e4e', accentColor: '#fff0a6', shape: 'golem',
    region: 'creste', teaches: null, gift: 'iron_bar', favFood: 'golden_bread',
    bio: 'Un golem lucente di bronzo e ferro che lucida le turbine eoliche.',
    quotes: [
      'Clank-clink! Ogni ingranaggio gira liscio come l\'olio!',
      'Tieni un lingotto ben temprato per le tue opere!'
    ]
  },
  {
    id: 'cerbiatto', name: 'Cerbiatto', element: 'Legno', icon: '🦌',
    bodyColor: '#c98e5b', accentColor: '#82d474', shape: 'horned',
    region: 'foresta', teaches: null, gift: 'herb', favFood: 'moon_carrot',
    bio: 'Un giovane cervo dai palchi fioriti che guida i viandanti fuori dalla nebbia.',
    quotes: [
      'Segui i sentieri fioriti quando la Foresta si fa silenziosa.',
      'Le carote lunari sono una delizia!'
    ]
  },
  {
    id: 'riccioforo', name: 'Riccioforo', element: 'Spore', icon: '🍄',
    bodyColor: '#7a68a6', accentColor: '#80f5c4', shape: 'spiky',
    region: 'foresta', teaches: null, gift: 'glow_mushroom', favFood: 'mushroom_broth',
    bio: 'Un istrice boschivo le cui punte brillano al buio come piccole torce verdi.',
    quotes: [
      'Senti che pace tra gli alberi ora che le spore si sono diradate?',
      'Un brodo caldo di funghi è il massimo dopo una passeggiata!'
    ]
  },
  {
    id: 'linfino', name: 'Linfino', element: 'Legno', icon: '💧',
    bodyColor: '#7ae89b', accentColor: '#ffe375', shape: 'drop',
    region: 'foresta', teaches: null, gift: 'pollen', favFood: 'berry_soup',
    bio: 'Una goccia di linfa dorata nata dalle radici dell\'Albero Madre.',
    quotes: [
      'Plip! Porto nutrimento a tutti i semi più rari del bosco!',
      'L\'Albero Madre ti ringrazia con tutto il cuore.'
    ]
  },
  {
    id: 'celestino', name: 'Celestino', element: 'Vento', icon: '🐦',
    bodyColor: '#7ec4ff', accentColor: '#ffffff', shape: 'winged',
    region: 'isole', teaches: null, gift: 'pollen', favFood: 'honey_cookies',
    bio: 'Un uccellino azzurro delle nuvole che canta note cristalline all\'alba.',
    quotes: [
      'Tweet-tlin! Da quassù tutta Morfalia sembra un giardino dipinto!',
      'I mulini a vento suonano in armonia col mio canto.'
    ]
  },
  {
    id: 'siderio', name: 'Siderio', element: 'Cristallo', icon: '🔮',
    bodyColor: '#a285f5', accentColor: '#8cf2ff', shape: 'golem',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'harmony_elixir',
    bio: 'Un antico automa di cristallo lasciato dai Custodi per sorvegliare il Faro.',
    quotes: [
      'Bip-hum... Rilevo livelli d\'armonia in costante crescita!',
      'I Custodi saranno fieri di ciò che hai ricostruito, Gemma.'
    ]
  },
  {
    id: 'nebulina', name: 'Nebulina', element: 'Luce', icon: '🌙',
    bodyColor: '#e2c7ff', accentColor: '#ffe68c', shape: 'round_leaf',
    region: 'isole', teaches: null, gift: 'crystal', favFood: 'moon_carrot',
    bio: 'Una soffice creatura lunare che culla i sogni delle isole sospese.',
    quotes: [
      'Sotto le stelle dell\'aurora, ogni cristallo risponde alla tua voce.',
      'Resta quanto vuoi tra le nuvole!'
    ]
  },
  {
    id: 'solstizio', name: 'Solstizio', element: 'Luce', icon: '☀️',
    bodyColor: '#ffbe4f', accentColor: '#fff59e', shape: 'flame',
    region: 'isole', teaches: null, gift: 'spark_core', favFood: 'harmony_elixir',
    bio: 'Uno spirito solare radioso che accende l\'ultima scintilla sopra le nuvole.',
    quotes: [
      'La mia luce è tua, piccola Gemma: illumina ogni sentiero del mondo!',
      'Quando sole e cristalli si incontrano, nasce l\'arcobaleno!'
    ]
  }
];

export const RARITIES = {
  comune: { id: 'comune', label: 'Sussurro', stars: '♪', order: 1, color: '#a8eab7', bg: 'rgba(126, 227, 155, 0.16)' },
  non_comune: { id: 'non_comune', label: 'Voce', stars: '♪♪', order: 2, color: '#7ad8ff', bg: 'rgba(122, 216, 255, 0.18)' },
  raro: { id: 'raro', label: 'Coro', stars: '♪♪♪', order: 3, color: '#d7a8ff', bg: 'rgba(215, 168, 255, 0.2)' },
  epico: { id: 'epico', label: 'Concerto', stars: '♪♪♪♪', order: 4, color: '#ffd066', bg: 'rgba(255, 208, 102, 0.22)' },
  leggendario: { id: 'leggendario', label: 'Leggenda', stars: '♪♪♪♪♪', order: 5, color: '#ff8ec7', bg: 'rgba(255, 142, 199, 0.24)' }
};

const BIOMINO_DEX_META = {
  fogliolo: ['raro', 'Ottimista solare', 'Le sue foglioline ruotano lentamente seguendo il sole e vibrano quando il terreno torna fertile.'],
  gocciolino: ['raro', 'Giocherellone acquatico', 'È composto da rugiada purissima: lascia scie di trifogli ovunque rimbalzi.'],
  bracino: ['raro', 'Cuore caldo', 'Non brucia mai chi gli vuole bene; usa la sua fiammella per arrostire bacche la sera.'],
  muschietto: ['comune', 'Pigro tenero', 'Dorme fino a 14 ore al giorno sotto le panchine di legno, mimetizzato come un cuscino di muschio.'],
  pollinello: ['non_comune', 'Operoso instancabile', 'Il suo ronzio armonico accelera la fioritura dei vasi di fiori nelle vicinanze.'],
  ramosauro: ['raro', 'Artigiano preciso', 'Affila le sue foglie sui tronchi secchi per poter scolpire ponti e assi perfette.'],
  sabbietta: ['comune', 'Architetto timido', 'Costruisce minuscole torri di sabbia dorata ogni volta che la marea si ritira.'],
  corallina: ['raro', 'Collezionista musicale', 'Conserva l\'eco delle antiche canzoni marine dentro le conchiglie madreperla.'],
  ondolina: ['non_comune', 'Acrobata spumosa', 'Fa capriole nell\'acqua ogni volta che sente il suono di una fontana.'],
  rugiadina: ['non_comune', 'Meteo-sensibile', 'La sua foglia di ninfea cambia sfumatura qualche minuto prima che inizi a piovere.'],
  ciotolino: ['raro', 'Equilibrista gentile', 'Aggiunge un sassolino per ogni amico nuovo, e non ne ha mai fatto cadere uno.'],
  voltacchio: ['raro', 'Direttore d\'orchestra', 'Si carica da solo girando la chiavetta contro i generatori solari: dieci giri, una serenata.'],
  ferrotto: ['non_comune', 'Meccanico meticoloso', 'Lucidando gli ingranaggi con la propria corazza riesce a far ripartire vecchie turbine.'],
  fornacino: ['raro', 'Cuoca paziente', 'Il suo guscio tiene sempre la temperatura giusta per il pane, anche sotto la pioggia.'],
  piumavento: ['non_comune', 'Esploratore libero', 'Conosce ogni corrente d\'aria tra le Creste e le Isole Sospese.'],
  zefirino: ['raro', 'Spirito puro', 'Il suo soffio profuma di menta selvatica ed è in grado di dissolvere le spore sopite.'],
  lumifungo: ['non_comune', 'Lanterna vivente', 'La sua cupola verde smeraldo guida i Biomini notturni lungo i sentieri della Foresta.'],
  ombraluce: ['epico', 'Custode della memoria', 'Ricorda i nomi di tutti gli antichi Custodi che passeggiavano sotto l\'Albero Madre.'],
  solaris: ['non_comune', 'Raggio boschivo', 'Immagazzina luce diurna nei petali per illuminare le radure più ombrose.'],
  cristallino: ['non_comune', 'Rifrangente elegante', 'La sua pelliccia di quarzo proietta piccoli arcobaleni sul pavimento celeste.'],
  gemmoro: ['epico', 'Sentinella d\'ametista', 'I suoi passi emettono un tintinnio cristallino che calma le tempeste ad alta quota.'],
  nubolino: ['comune', 'Fabbricante di nuvole', 'A seconda della tisana, le sue nuvole prendono un profumo diverso: quelle di menta portano la pioggia.'],
  luminella: ['leggendario', 'Messaggera d\'Armonia', 'Appare solo dove natura e costruzioni convivono in equilibrio perfetto, donando l\'Eco Armonico.'],
  astralio: ['leggendario', 'Luce che ritorna', 'Ogni riquadro delle sue ali è una finestra di una casa della Valle: si accende quando qualcuno rientra.'],
  trifoglino: ['comune', 'Portafortuna allegro', 'Si dice che incrociare il suo sguardo porti raccolti doppi nell\'orto.'],
  talpino: ['comune', 'Scavatore curioso', 'Ha un olfatto finissimo per individuare argilla morbida e radici dolci.'],
  lucciolina: ['raro', 'Danzatrice del crepuscolo', 'Si raduna a sciami vicino alle lanterne di giardino formando coreografie luminose.'],
  medusella: ['raro', 'Viaggiatrice eterea', 'Fluttua tanto nella laguna quanto nell\'aria umida dopo la pioggia.'],
  tartamar: ['comune', 'Saggia della baia', 'Sul suo guscio sono incise mappe naturali delle antiche correnti costiere.'],
  perletta: ['raro', 'Custode di gemme', 'Si apre solo a chi tratta con cura la spiaggia dorata e le conchiglie.'],
  scintillino: ['comune', 'Avvolgente', 'Ogni notte si riavvolge da capo: i giri di filo raccontano i giorni che ha vissuto.'],
  magmino: ['non_comune', 'Fiamma operosa', 'Adora sonnecchiare tra le braci delle fornaci d\'argilla.'],
  quarzo: ['comune', 'Mimetico silenzioso', 'Da fermo è indistinguibile da un comune masso di basalto lucido.'],
  falchetto: ['non_comune', 'Vedetta dei cieli', 'Sorvola i mulini a vento segnalando nuovi visitatori alle porte della valle.'],
  volpombra: ['raro', 'Ombra amica', 'La punta della sua coda funge da torcia verde nelle notti senza luna.'],
  lichenino: ['non_comune', 'Abbraccia-statue', 'Decora le antiche sculture di muschio con germogli freschi ogni mattina.'],
  falena: ['non_comune', 'Tessitrice di polline', 'Le sue ali vellutate spargono polvere dorata sui fiori notturni.'],
  cometa: ['epico', 'Scheggia celeste', 'Ogni suo salto lascia dietro di sé una scia di scintille dorate.'],
  prisma: ['raro', 'Alchimista di luce', 'Scompone la luce dell\'aurora in sette colori che nutrono i cristalli armonici.'],
  aurorina: ['epico', 'Tessitrice d\'aurora', 'Le sue ali a nastro dipingono il cielo notturno delle Isole Sospese.'],
  ghirino: ['comune', 'Collezionista previdente', 'Nasconde bacche e semi sotto le panchine per condividerli con i nuovi arrivati.'],
  castorino: ['non_comune', 'Ingegnere fluviale', 'Controlla la solidità di ogni ponte di legno costruito da Gemma.'],
  papavero: ['non_comune', 'Poeta scarlatto', 'Apre i petali solo davanti a giardini ricchi di colori e profumi.'],
  stellamar: ['non_comune', 'Bussola della riva', 'Indica sempre la direzione del Faro delle Maree con la sua punta più luminosa.'],
  gabbianello: ['comune', 'Postino costiero', 'Trasporta notizie leggere tra la Costa di Cenere e le Isole Sospese.'],
  delfinello: ['epico', 'Campione di tuffi', 'Salta fuori dall\'acqua ogni volta che una fontana viene attivata vicino alla riva.'],
  tuonino: ['non_comune', 'Batteria vivente', 'Le sue spine dorate si rizzano quando si avvicina un temporale o un lampione acceso.'],
  capriolo: ['comune', 'Alpinista nato', 'Scala con agilità le terrazze di basalto più alte senza mai perdere l\'equilibrio.'],
  lingottino: ['raro', 'Fabbro lucente', 'La sua corazza è forgiata in lega naturale di ferro e bronzo dei Custodi.'],
  cerbiatto: ['raro', 'Guida del bosco', 'Conduce chi si perde nella nebbia verso le radure sicure dell\'Albero Madre.'],
  riccioforo: ['non_comune', 'Torcia spinosa', 'I suoi aculei bioluminescenti brillano più forte quando mangia brodo di funghi.'],
  linfino: ['non_comune', 'Linfa vitale', 'Porta gocce nutrienti direttamente alle radici dei germogli appena piantati.'],
  celestino: ['non_comune', 'Cantore dell\'alba', 'Il suo fischio cristallino annuncia il sorgere del sole sulle Isole Sospese.'],
  siderio: ['epico', 'Automa antico', 'Costruito dai Custodi secoli fa per custodire l\'armonia del Faro di Risonanza.'],
  nebulina: ['epico', 'Sognatrice lunare', 'Culla le isole tra le nuvole rendendo le notti serene e luminose.'],
  solstizio: ['leggendario', 'Spirito del Sole', 'Incarnazione della luce di Morfalia: dove risplende, nessun inverno può spegnere la vita.']
};

BIOMINI.forEach((b, idx) => {
  const meta = BIOMINO_DEX_META[b.id] || ['comune', 'Amico della valle', 'Una creatura pacifica che ama gli habitat accoglienti.'];
  b.num = idx + 1;
  b.rarity = meta[0];
  b.trait = meta[1];
  b.curiosity = meta[2];
});

export const BIOMINI_BY_ID = Object.fromEntries(BIOMINI.map((b) => [b.id, b]));

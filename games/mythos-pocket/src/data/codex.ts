export interface CardCodexEntry {
  domain: { en: string; it: string };
  symbol: { en: string; it: string };
  myth: { en: string; it: string };
}

/**
 * The Keeper's codex: one editorial entry per card.
 * `myth` is the long-form, two-sentence lore shown in the card inspector;
 * `domain` and `symbol` give the collection a real cabinet-label feel.
 */
export const CARD_CODEX: Record<string, CardCodexEntry> = {
  // ===================== OLYMPUS =====================
  oly_hermes: {
    domain: { en: 'Roads & Messages', it: 'Strade e Messaggi' },
    symbol: { en: 'Winged Sandals', it: 'Calzari Alati' },
    myth: {
      en: 'Hermes carries the last light of Olympus from peak to peak, never quite touching the ground. Every message arrives a little warmer for having passed through his hands.',
      it: 'Ermes porta l’ultima luce dell’Olimpo di vetta in vetta, senza quasi toccare terra. Ogni messaggio arriva un po’ più caldo per essere passato tra le sue mani.',
    },
  },
  oly_iris: {
    domain: { en: 'Rainbows & Oaths', it: 'Arcobaleni e Giuramenti' },
    symbol: { en: 'Prismatic Arc', it: 'Arco Prismatico' },
    myth: {
      en: 'Iris walks the bridge between storm and sunlight, and the bridge remembers every promise spoken beneath it. A single drop of her light can turn a gray morning into a covenant.',
      it: 'Iride percorre il ponte tra tempesta e sole, e il ponte ricorda ogni promessa sussurrata sotto di esso. Una sola goccia della sua luce può mutare un mattino grigio in patto.',
    },
  },
  oly_pan: {
    domain: { en: 'Wild Groves', it: 'Boschi Selvaggi' },
    symbol: { en: 'Reed Pipes', it: 'Flauto di Canna' },
    myth: {
      en: 'Pan keeps the oldest measure of time, counted in hoofbeats and wind through the pines. When his pipes fall silent, even the stones lean closer to listen.',
      it: 'Pan custodisce la misura più antica del tempo, contata in zoccoli e vento tra i pini. Quando il suo flauto tace, persino le pietre si sporgono ad ascoltare.',
    },
  },
  oly_medusa: {
    domain: { en: 'Stone & Silence', it: 'Pietra e Silenzio' },
    symbol: { en: 'Gorgon Mask', it: 'Maschera della Gorgone' },
    myth: {
      en: 'Medusa was a temple guardian before she became a warning, and her gaze still protects what cannot protect itself. The marble garden around her is full of heroes who forgot to knock.',
      it: 'Medusa era una guardiana del tempio prima di diventare un monito, e il suo sguardo protegge ancora ciò che non sa difendersi. Il giardino di marmo attorno a lei è pieno di eroi che dimenticarono di bussare.',
    },
  },
  oly_achilles: {
    domain: { en: 'Single Combat', it: 'Duello Singolare' },
    symbol: { en: 'Ash Spear', it: 'Lancia di Frassino' },
    myth: {
      en: 'Achilles fights best when there is no one at his back and nothing left to prove. The empty lane around him is not loneliness; it is the shape of his reputation.',
      it: 'Achille combatte meglio quando non ha nessuno alle spalle e nulla da dimostrare. Il luogo vuoto attorno a lui non è solitudine: è la forma della sua reputazione.',
    },
  },
  oly_orpheus: {
    domain: { en: 'Music & Loss', it: 'Musica e Perdita' },
    symbol: { en: 'Golden Lyre', it: 'Lira d’Oro' },
    myth: {
      en: 'Orpheus learned that grief can be tuned, and that a song is sometimes the only door left open. His lyre warms the allies beside him before it ever charms an enemy.',
      it: 'Orfeo imparò che il dolore si può accordare, e che a volte una canzone è l’unica porta rimasta aperta. La sua lira scalda gli alleati accanto prima di incantare un nemico.',
    },
  },
  oly_athena: {
    domain: { en: 'Strategy & Craft', it: 'Strategia e Artigianato' },
    symbol: { en: 'Aegis Owl', it: 'Civetta dell’Egida' },
    myth: {
      en: 'Athena wins wars in the quiet hour before anyone reaches for a spear. The more allies who stand with her, the more clearly she sees the pattern beneath the battle.',
      it: 'Atena vince le guerre nell’ora quieta prima che qualcuno afferri una lancia. Più alleati le stanno accanto, più chiaramente vede il disegno sotto la battaglia.',
    },
  },
  oly_apollo: {
    domain: { en: 'Sun & Prophecy', it: 'Sole e Profezia' },
    symbol: { en: 'Solar Chariot', it: 'Carro Solare' },
    myth: {
      en: 'Apollo drives the sun as if it were a patient horse, and every dawn is a prophecy he has already forgiven. Those who stand in his light find tomorrow arriving with a little more energy.',
      it: 'Apollo guida il sole come un cavallo paziente, e ogni alba è una profezia che ha già perdonato. Chi sta nella sua luce trova il domani un po’ più pieno di energia.',
    },
  },
  oly_artemis: {
    domain: { en: 'Moonlit Hunt', it: 'Caccia Lunare' },
    symbol: { en: 'Silver Bow', it: 'Arco d’Argento' },
    myth: {
      en: 'Artemis hunts by the moon’s borrowed light and never wastes an arrow on the strongest target. She waits for the smallest stumble, then settles the matter with a single silver breath.',
      it: 'Artemide caccia alla luce presa in prestito dalla luna e non spreca mai una freccia sul bersaglio più forte. Attende il più piccolo passo falso, poi chiude la questione con un solo respiro d’argento.',
    },
  },
  oly_poseidon: {
    domain: { en: 'Seas & Earthquakes', it: 'Mari e Terremoti' },
    symbol: { en: 'Trident', it: 'Tridente' },
    myth: {
      en: 'Poseidon remembers every shore that ever refused him, and his trident still taps the earth when he is displeased. The weakest enemy is always the first to feel the tide turn.',
      it: 'Poseidone ricorda ogni riva che gli ha resistito, e il suo tridente batte ancora la terra quando è scontento. Il nemico più debole sente sempre per primo la marea cambiare.',
    },
  },
  oly_hephaestus: {
    domain: { en: 'Forge & Invention', it: 'Fucina e Invenzione' },
    symbol: { en: 'Anvil Hammer', it: 'Martello sull’Incudine' },
    myth: {
      en: 'Hephaestus builds the armor that other gods boast about wearing. He never rushes the metal; he simply gives the next hand that touches it a little more weight.',
      it: 'Efesto costruisce le armature di cui gli altri dèi si vantano. Non affretta mai il metallo: dona semplicemente un po’ più di peso alla prossima mano che lo toccherà.',
    },
  },
  oly_ares: {
    domain: { en: 'War & Strife', it: 'Guerra e Discordia' },
    symbol: { en: 'Crimson Spear', it: 'Lancia Cremisi' },
    myth: {
      en: 'Ares grows stronger wherever the other side has something to lose. He is not subtle, but he is honest: every enemy in the lane is another reason to stand a little taller.',
      it: 'Ares diventa più forte dove l’altro schieramento ha qualcosa da perdere. Non è sottile, ma è onesto: ogni nemico nel luogo è un motivo in più per ergersi.',
    },
  },
  oly_hades: {
    domain: { en: 'Underworld & Memory', it: 'Oltretomba e Memoria' },
    symbol: { en: 'Helm of Shadows', it: 'Elmo d’Ombra' },
    myth: {
      en: 'Hades keeps the ledger of everything the living would rather forget. When a sacrifice has already been made, he arrives not to judge it but to honor its weight.',
      it: 'Ade tiene il registro di tutto ciò che i vivi preferirebbero dimenticare. Quando un sacrificio è già stato compiuto, arriva non per giudicarlo ma per onorarne il peso.',
    },
  },
  oly_heracles: {
    domain: { en: 'Strength & Labours', it: 'Forza e Fatiche' },
    symbol: { en: 'Nemean Club', it: 'Clava di Nemea' },
    myth: {
      en: 'Heracles carries the sky when no one else will, and complains only after the job is finished. Some myths are complicated; his is mostly a matter of showing up and lifting.',
      it: 'Eracle sostiene il cielo quando nessun altro lo fa, e si lamenta solo a lavoro finito. Alcuni miti sono complicati; il suo è soprattutto questione di presentarsi e sollevare.',
    },
  },
  oly_zeus: {
    domain: { en: 'Sky & Sovereignty', it: 'Cielo e Sovranità' },
    symbol: { en: 'Thunderbolt', it: 'Fulmine' },
    myth: {
      en: 'Zeus settles arguments the way a storm settles dust: all at once, and from a great height. The other lanes always hear him before they see him.',
      it: 'Zeus risolve le discussioni come la tempesta risolve la polvere: tutto insieme, da grande altezza. Gli altri luoghi lo sentono sempre prima di vederlo.',
    },
  },

  // ===================== ASGARD =====================
  asg_huginn: {
    domain: { en: 'Thought & Memory', it: 'Pensiero e Memoria' },
    symbol: { en: 'Black Feathers', it: 'Piume Nere' },
    myth: {
      en: 'Huginn and Muninn leave Odin’s shoulders at dawn and return with everything the world was thinking. Early in a duel, their news is still warm enough to change the shape of a hand.',
      it: 'Huginn e Muninn lasciano le spalle di Odino all’alba e tornano con tutto ciò che il mondo stava pensando. A inizio duello, le loro notizie sono ancora calde abbastanza da cambiare la forma di una mano.',
    },
  },
  asg_skadi: {
    domain: { en: 'Winter & Vengeance', it: 'Inverno e Vendetta' },
    symbol: { en: 'Snow Bow', it: 'Arco di Neve' },
    myth: {
      en: 'Skadi skis across the frozen roof of the world without leaving a track. The moment she moves, the cold remembers her name and lends her its strength.',
      it: 'Skadi scia sul tetto ghiacciato del mondo senza lasciare traccia. Nel momento in cui si muove, il freddo ricorda il suo nome e le presta la sua forza.',
    },
  },
  asg_ymir_spawn: {
    domain: { en: 'Glacier & Rime', it: 'Ghiacciaio e Brina' },
    symbol: { en: 'Rune Ice', it: 'Ghiaccio Runico' },
    myth: {
      en: 'The Frost Jotun was carved from the first cold that ever settled on a living thing. It does not speak, but the ice around it answers for it.',
      it: 'Il Jotun del Gelo fu scolpito dal primo freddo che si posò su una cosa viva. Non parla, ma il ghiaccio attorno a lui risponde al suo posto.',
    },
  },
  asg_valkyrie: {
    domain: { en: 'Battle-Death & Choosing', it: 'Morte in Battaglia e Scelta' },
    symbol: { en: 'Winged Helm', it: 'Elmo Alato' },
    myth: {
      en: 'Valkyrie chooses who is remembered and who is merely counted. The card she touches next rides into the next turn with a borrowed share of her resolve.',
      it: 'La Valchiria sceglie chi sarà ricordato e chi sarà solo contato. La carta che tocca dopo cavalca nel turno seguente con una parte della sua fermezza in prestito.',
    },
  },
  asg_fenrir: {
    domain: { en: 'Fetters & Famine', it: 'Catene e Fame' },
    symbol: { en: 'Broken Chain', it: 'Catena Spezzata' },
    myth: {
      en: 'Fenrir has broken every chain forged for him, including the ones made of good intentions. When he is already winning, his hunger grows teeth.',
      it: 'Fenrir ha spezzato ogni catena forgiata per lui, comprese quelle fatte di buone intenzioni. Quando sta già vincendo, la sua fame mette i denti.',
    },
  },
  asg_ratatoskr: {
    domain: { en: 'Gossip & Passage', it: 'Pettegolezzo e Passaggio' },
    symbol: { en: 'Squirrel Tail', it: 'Coda di Scoiattolo' },
    myth: {
      en: 'Ratatoskr runs the length of Yggdrasil carrying insults between an eagle and a dragon. He is not strong, but he always knows which ally needs a change of scenery.',
      it: 'Ratatoskr percorre Yggdrasil portando insulti tra un’aquila e un drago. Non è forte, ma sa sempre quale alleato ha bisogno di cambiare scenario.',
    },
  },
  asg_loki: {
    domain: { en: 'Masks & Mischief', it: 'Maschere e Malizia' },
    symbol: { en: 'Shapeshifter Mask', it: 'Maschera Mutaforma' },
    myth: {
      en: 'Loki has never been entirely sure which face is his own, and he finds that liberating. The more enemies crowded around him, the more material he has for a new story.',
      it: 'Loki non è mai stato del tutto sicuro di quale volto sia il suo, e lo trova liberatorio. Più nemici gli si affollano attorno, più materiale ha per una nuova storia.',
    },
  },
  asg_freya: {
    domain: { en: 'Love & Falcon Flight', it: 'Amore e Volo del Falco' },
    symbol: { en: 'Falcon Cloak', it: 'Manto di Falco' },
    myth: {
      en: 'Freya’s cloak turns the battlefield into open sky, and she never flies alone. If any ally has moved this match, she arrives with the whole wind at her back.',
      it: 'Il manto di Freia trasforma il campo in cielo aperto, e lei non vola mai sola. Se un alleato si è mosso in questo duello, arriva con tutto il vento alle spalle.',
    },
  },
  asg_heimdall: {
    domain: { en: 'Watch & Thresholds', it: 'Veglia e Soglie' },
    symbol: { en: 'Gjallarhorn', it: 'Gjallarhorn' },
    myth: {
      en: 'Heimdall hears grass grow and knows when a door is about to open. When he sounds the horn, everyone on his side takes one step toward the left edge of the world.',
      it: 'Heimdall ode l’erba crescere e sa quando una porta sta per aprirsi. Quando suona il corno, tutti i suoi fanno un passo verso il confine sinistro del mondo.',
    },
  },
  asg_thor: {
    domain: { en: 'Storm & Thunder', it: 'Tempesta e Tuono' },
    symbol: { en: 'Storm-Hammer', it: 'Martello della Tempesta' },
    myth: {
      en: 'Thor’s hammer returns to his hand before the thunder has finished rolling. If there is room beside him, the Storm-Hammer stays a little longer and takes up space.',
      it: 'Il martello di Thor torna nella sua mano prima che il tuono finisca di rotolare. Se c’è spazio accanto a lui, il Martello della Tempesta resta un po’ più a lungo e occupa il campo.',
    },
  },
  asg_tyr: {
    domain: { en: 'Oaths & Sacrifice', it: 'Giuramenti e Sacrificio' },
    symbol: { en: 'Sword Oath', it: 'Spada del Giuramento' },
    myth: {
      en: 'Tyr put his hand in a wolf’s mouth so that others could trust a chain. He grows strongest when the scales are even or leaning against him, because that is when an oath matters.',
      it: 'Tyr mise la mano nella bocca del lupo perché altri potessero fidarsi di una catena. Diventa più forte quando la bilancia è in pari o gli è contraria, perché è allora che un giuramento conta.',
    },
  },
  asg_sif: {
    domain: { en: 'Harvest & Gold', it: 'Raccolto e Oro' },
    symbol: { en: 'Golden Wheat', it: 'Grano d’Oro' },
    myth: {
      en: 'Sif’s hair was once cut and regrown as living gold, and the field has never forgotten. Every time she moves, the harvest follows her into the next lane.',
      it: 'I capelli di Sif furono un tempo tagliati e ricresciuti come oro vivo, e il campo non l’ha dimenticato. Ogni volta che si muove, il raccolto la segue nel luogo successivo.',
    },
  },
  asg_baldur: {
    domain: { en: 'Light & Invulnerability', it: 'Luce e Invulnerabilità' },
    symbol: { en: 'Mistletoe', it: 'Vischio' },
    myth: {
      en: 'Baldur is so bright that the world mistook his safety for a promise. The lanes beside him still glow with the confidence he left behind.',
      it: 'Baldur è così luminoso che il mondo scambiò la sua sicurezza per una promessa. I luoghi accanto a lui brillano ancora della fiducia che ha lasciato.',
    },
  },
  asg_jormungandr: {
    domain: { en: 'Ocean & Circle', it: 'Oceano e Cerchio' },
    symbol: { en: 'World Coil', it: 'Spira del Mondo' },
    myth: {
      en: 'Jormungandr holds the oceans in a ring and waits for the day the ring becomes a knot. When that happens, every horizon will need a new definition.',
      it: 'Jormungandr tiene gli oceani in un cerchio e attende il giorno in cui il cerchio diventerà un nodo. Quando accadrà, ogni orizzonte avrà bisogno di una nuova definizione.',
    },
  },
  asg_odin: {
    domain: { en: 'Runes & Fate', it: 'Rune e Destino' },
    symbol: { en: 'Raven Eye', it: 'Occhio del Corvo' },
    myth: {
      en: 'Odin gave an eye for wisdom and a day for every rune he read. When he arrives, the old stories near him remember how to speak again.',
      it: 'Odino diede un occhio per la saggezza e un giorno per ogni runa letta. Quando arriva, le vecchie storie vicine a lui ricordano come parlare di nuovo.',
    },
  },

  // ===================== DUAT =====================
  dua_scarab: {
    domain: { en: 'Dawn & Rebirth', it: 'Alba e Rinascita' },
    symbol: { en: 'Khepri Scarab', it: 'Scarabeo di Khepri' },
    myth: {
      en: 'The scarab rolls the morning sun uphill as if it were a single precious bead. When one shell is broken, another rolls out of the warm sand to finish the journey.',
      it: 'Lo scarabeo spinge il sole del mattino in salita come una sola perla preziosa. Quando un guscio si rompe, un altro esce dalla sabbia calda per finire il viaggio.',
    },
  },
  dua_medjed: {
    domain: { en: 'Judgment & the Unseen', it: 'Giudizio e Invisibile' },
    symbol: { en: 'Linen Veil', it: 'Velo di Lino' },
    myth: {
      en: 'Medjed is mostly a rumor with excellent aim. No one has seen his face, but everyone has felt his judgment arrive from somewhere under the linen.',
      it: 'Medjed è soprattutto una voce con una mira eccellente. Nessuno ha visto il suo volto, ma tutti hanno sentito il suo giudizio arrivare da qualche parte sotto il lino.',
    },
  },
  dua_sobek_cub: {
    domain: { en: 'River & Patience', it: 'Fiume e Pazienza' },
    symbol: { en: 'Crocodile Scale', it: 'Scaglia di Coccodrillo' },
    myth: {
      en: 'The Nile Guardian waits beneath the lotus leaves with the calm of something that has nowhere to be. Travelers learn to respect the reeds, or they learn nothing at all.',
      it: 'Il Guardiano del Nilo attende sotto le foglie di loto con la calma di chi non ha fretta. I viaggiatori imparano a rispettare i canneti, oppure non imparano nulla.',
    },
  },
  dua_bastet: {
    domain: { en: 'Home & Play', it: 'Casa e Gioco' },
    symbol: { en: 'Sistrum', it: 'Sistro' },
    myth: {
      en: 'Bastet guards the hearth with one paw and bats at the day’s worries with the other. She is at her most dangerous when she has the whole sunny ledge to herself.',
      it: 'Bastet custodisce il focolare con una zampa e gioca con le preoccupazioni del giorno con l’altra. È più pericolosa quando ha tutto il davanzale assolato per sé.',
    },
  },
  dua_sekhmet: {
    domain: { en: 'Plague & Noon', it: 'Peste e Mezzogiorno' },
    symbol: { en: 'Lion Sun', it: 'Sole Leone' },
    myth: {
      en: 'Sekhmet carries the desert’s noon in her chest and the desert’s hunger in her teeth. She asks a hard price for her strength, but she always pays it back with interest.',
      it: 'Sekhmet porta il mezzogiorno del deserto nel petto e la fame del deserto nei denti. Chiede un prezzo duro per la sua forza, ma lo restituisce sempre con gli interessi.',
    },
  },
  dua_maat: {
    domain: { en: 'Truth & Balance', it: 'Verità e Bilancia' },
    symbol: { en: 'Ostrich Feather', it: 'Piuma di Struzzo' },
    myth: {
      en: 'Ma’at weighs hearts against a feather and finds most of them heavier than they expected. She is strongest when both sides of a place stand in perfect, temporary balance.',
      it: 'Maat pesa i cuori contro una piuma e trova quasi tutti più pesanti del previsto. È più forte quando entrambi i lati di un luogo sono in perfetto, temporaneo equilibrio.',
    },
  },
  dua_thoth: {
    domain: { en: 'Writing & Reckoning', it: 'Scrittura e Calcolo' },
    symbol: { en: 'Ibis Quill', it: 'Piuma di Ibis' },
    myth: {
      en: 'Thoth writes down everything, including the things the other gods hope he will forget. A single line from his scroll can put a new card in your hand.',
      it: 'Thot scrive tutto, comprese le cose che gli altri dèi sperano dimentichi. Una sola riga del suo rotolo può mettere una nuova carta nella tua mano.',
    },
  },
  dua_isis: {
    domain: { en: 'Magic & Kinship', it: 'Magia e Legame' },
    symbol: { en: 'Winged Knot', it: 'Nodo Alato' },
    myth: {
      en: 'Isis reassembled a god from pieces and taught the world that love is a kind of magic. Her wings reach into the neighboring lanes whether or not anyone asked.',
      it: 'Iside ricompose un dio dai suoi pezzi e insegnò al mondo che l’amore è una forma di magia. Le sue ali raggiungono i luoghi vicini, che qualcuno l’abbia chiesto o no.',
    },
  },
  dua_sobek: {
    domain: { en: 'Nile & Strength', it: 'Nilo e Forza' },
    symbol: { en: 'Crocodile Crown', it: 'Corona di Coccodrillo' },
    myth: {
      en: 'Sobek is the river’s answer to anyone who thinks the river is only water. His scales are green with the patience of a current that has outlasted every empire.',
      it: 'Sobek è la risposta del fiume a chi pensa che il fiume sia solo acqua. Le sue scaglie sono verdi della pazienza di una corrente che è sopravvissuta a ogni impero.',
    },
  },
  dua_anubis: {
    domain: { en: 'Passage & Consequence', it: 'Passaggio e Conseguenza' },
    symbol: { en: 'Jackal Standard', it: 'Stendardo dello Sciacallo' },
    myth: {
      en: 'Anubis walks ahead of every soul and checks the weight of what it carries. Each sacrifice made in the match adds another stone to his quiet, patient scale.',
      it: 'Anubi cammina davanti a ogni anima e controlla il peso di ciò che porta. Ogni sacrificio compiuto nel duello aggiunge un’altra pietra alla sua bilancia quieta e paziente.',
    },
  },
  dua_horus: {
    domain: { en: 'Sky & Kingship', it: 'Cielo e Regalità' },
    symbol: { en: 'Falcon Eye', it: 'Occhio del Falco' },
    myth: {
      en: 'Horus sees the whole board with one eye on the sun and one on the moon. When he lands, every Duat ally on the field remembers that it is part of a larger sky.',
      it: 'Horus vede tutta la scacchiera con un occhio al sole e uno alla luna. Quando atterra, ogni alleato Duat sul campo ricorda di essere parte di un cielo più grande.',
    },
  },
  dua_osiris: {
    domain: { en: 'Resurrection & Grain', it: 'Resurrezione e Grano' },
    symbol: { en: 'Green Ankh', it: 'Ankh Verde' },
    myth: {
      en: 'Osiris was scattered, mourned, and gathered back into a greener shape. When a sacrifice has already been made, he sends a shade to stand where the fallen stood.',
      it: 'Osiride fu disperso, pianto e raccolto di nuovo in una forma più verde. Quando un sacrificio è già stato compiuto, manda un’ombra a stare dove stavano i caduti.',
    },
  },
  dua_set: {
    domain: { en: 'Storm & Chaos', it: 'Tempesta e Caos' },
    symbol: { en: 'Red Sand', it: 'Sabbia Rossa' },
    myth: {
      en: 'Set brings the red storm that erases roads and leaves new ones behind. He does not need to win the lane; he only needs the neighbors to lose their footing.',
      it: 'Set porta la tempesta rossa che cancella le strade e ne lascia di nuove. Non ha bisogno di vincere il luogo: gli basta che i vicini perdano l’equilibrio.',
    },
  },
  dua_apophis: {
    domain: { en: 'Eclipse & Entropy', it: 'Eclissi ed Entropia' },
    symbol: { en: 'Coiled Dusk', it: 'Crepuscolo Avvolto' },
    myth: {
      en: 'Apep waits at the horizon where the sun must eventually pass. Every evening he takes one more bite of the day, and every morning the day grows back a little braver.',
      it: 'Apopi attende all’orizzonte dove il sole deve prima o poi passare. Ogni sera dà un morso in più al giorno, e ogni mattina il giorno ricresce un po’ più coraggioso.',
    },
  },
  dua_ra: {
    domain: { en: 'Sun & Judgment', it: 'Sole e Giudizio' },
    symbol: { en: 'Solar Barque', it: 'Barca Solare' },
    myth: {
      en: 'Ra sails the celestial Nile with a crew of spells and a cargo of daylight. The lanes on either side of his barque warm themselves on the wake he leaves behind.',
      it: 'Ra naviga il Nilo celeste con un equipaggio di incantesimi e un carico di luce diurna. I luoghi ai lati della sua barca si scaldano alla scia che lascia.',
    },
  },

  // ===================== CELESTIAL JADE =====================
  jad_rabbit: {
    domain: { en: 'Elixir & Moon', it: 'Elisir e Luna' },
    symbol: { en: 'Mortar & Pestle', it: 'Mortaio e Pestello' },
    myth: {
      en: 'The Jade Rabbit pounds immortality beneath a cassia tree and never spills a drop. When the lane is crowded with friends, the elixir is shared and tomorrow arrives with extra energy.',
      it: 'Il Coniglio di Giada pesta l’immortalità sotto un albero di cassia e non ne versa una goccia. Quando il luogo è affollato di amici, l’elisir si divide e il domani arriva con energia extra.',
    },
  },
  jad_carp: {
    domain: { en: 'Perseverance & Ascent', it: 'Perseveranza e Ascesa' },
    symbol: { en: 'Dragon Scale', it: 'Scaglia di Drago' },
    myth: {
      en: 'The carp swims upstream for years, and the waterfall does not care about its schedule. On the fifth turn, the river finally remembers the dragon it owes her.',
      it: 'La carpa risale la corrente per anni, e alla cascata non importa dei suoi tempi. Al quinto turno, il fiume ricorda finalmente il drago che le deve.',
    },
  },
  jad_terracotta: {
    domain: { en: 'Guardianship & Stillness', it: 'Guardia e Quiete' },
    symbol: { en: 'Nephrite Spear', it: 'Lancia di Nefrite' },
    myth: {
      en: 'The Jade Sentinel has stood beneath the vermilion arch long enough to know every crack in it. Nothing about the palace moves without passing her inspection first.',
      it: 'La Sentinella di Giada è sotto l’arco vermiglio da abbastanza tempo da conoscerne ogni crepa. Nulla del palazzo si muove senza passare prima dal suo esame.',
    },
  },
  jad_nezha: {
    domain: { en: 'Youth & Motion', it: 'Giovinezza e Movimento' },
    symbol: { en: 'Wind-Fire Wheels', it: 'Ruote Vento-Fuoco' },
    myth: {
      en: 'Ne Zha rides wheels of wind and fire because standing still has never suited him. Every lane he enters gets a little warmer and a little less predictable.',
      it: 'Ne Zha cavalca ruote di vento e fuoco perché stare fermo non gli è mai piaciuto. Ogni luogo in cui entra diventa un po’ più caldo e un po’ meno prevedibile.',
    },
  },
  jad_chang_e: {
    domain: { en: 'Moon & Longing', it: 'Luna e Desiderio' },
    symbol: { en: 'Silk Ribbon', it: 'Nastro di Seta' },
    myth: {
      en: 'Chang’e lives on the moon because she drank a little too much of forever. From her pavilion she sends silk-light down to the smallest cards on the board.',
      it: 'Chang’e vive sulla luna perché bevve un po’ troppo di eternità. Dal suo padiglione manda luce di seta fino alle carte più piccole sul campo.',
    },
  },
  jad_kitsune: {
    domain: { en: 'Mist & Mischief', it: 'Nebbia e Malizia' },
    symbol: { en: 'Twin Silhouette', it: 'Doppia Silhouette' },
    myth: {
      en: 'The Cloud Sprite is what happens when a fox learns to fold mist into a second self. The illusion is not real, but the space it takes up is.',
      it: 'Lo Spirito delle Nuvole è ciò che accade quando una volpe impara a piegare la nebbia in un secondo sé. L’illusione non è reale, ma lo spazio che occupa sì.',
    },
  },
  jad_ninetail: {
    domain: { en: 'Illusion & Charm', it: 'Illusione e Fascino' },
    symbol: { en: 'Nine Tails', it: 'Nove Code' },
    myth: {
      en: 'Nine-Tailed Fox collects the shapes of everyone she has ever charmed. The more different Pantheons stand beside her, the more stories she has to wear.',
      it: 'La Volpe a Nove Code colleziona le forme di tutti quelli che ha incantato. Più Pantheon diversi le stanno accanto, più storie ha da indossare.',
    },
  },
  jad_guanyin: {
    domain: { en: 'Mercy & Healing', it: 'Misericordia e Guarigione' },
    symbol: { en: 'Willow Dew', it: 'Rugiada di Salice' },
    myth: {
      en: 'Lotus Sage carries a willow branch and a bowl of dew that has calmed a thousand storms. She never asks whether an ally deserves healing; she simply arrives with it.',
      it: 'La Saggia del Loto porta un ramo di salice e una ciotola di rugiada che ha placato mille tempeste. Non chiede mai se un alleato meriti la guarigione: arriva semplicemente con essa.',
    },
  },
  jad_zhu_bajie: {
    domain: { en: 'Appetite & Strength', it: 'Appetito e Forza' },
    symbol: { en: 'Nine-Tooth Rake', it: 'Rastrello a Nove Denti' },
    myth: {
      en: 'Marshal Canopy was a heavenly commander before he became a very enthusiastic pilgrim. His rake is not elegant, but it has never once failed to clear a path.',
      it: 'Il Maresciallo Tianpeng era un comandante celeste prima di diventare un pellegrino molto entusiasta. Il suo rastrello non è elegante, ma non ha mai fallito nel liberare un sentiero.',
    },
  },
  jad_wukong: {
    domain: { en: 'Transformation & Rebellion', it: 'Trasformazione e Ribellione' },
    symbol: { en: 'Golden Hair', it: 'Capello d’Oro' },
    myth: {
      en: 'Sun Wukong pulled a hair from his head and made an army, then argued with heaven about the paperwork. Every other lane soon discovers that one monkey is never really one monkey.',
      it: 'Sun Wukong si strappò un capello e creò un esercito, poi discusse con il cielo sulla burocrazia. Ogni altro luogo scopre presto che una scimmia non è mai davvero una sola scimmia.',
    },
  },
  jad_amaterasu: {
    domain: { en: 'Dawn & Dignity', it: 'Alba e Dignità' },
    symbol: { en: 'Sun Mirror', it: 'Specchio Solare' },
    myth: {
      en: 'Amaterasu left the world dark once, and the world has been polite about sunrise ever since. When three allies gather around her, she remembers how bright she is allowed to be.',
      it: 'Amaterasu una volta lasciò il mondo al buio, e da allora il mondo è gentile con l’alba. Quando tre alleati si radunano attorno a lei, ricorda quanto può essere luminosa.',
    },
  },
  jad_erlang: {
    domain: { en: 'Truth & Sight', it: 'Verità e Vista' },
    symbol: { en: 'Third Eye', it: 'Terzo Occhio' },
    myth: {
      en: 'Erlang Shen’s third eye opens only when a lie has grown too comfortable. The strongest enemy in the lane is usually the one most surprised to be seen.',
      it: 'Il terzo occhio di Erlang Shen si apre solo quando una bugia è diventata troppo comoda. Il nemico più forte del luogo è di solito quello più sorpreso di essere visto.',
    },
  },
  jad_azure_dragon: {
    domain: { en: 'Spring & East', it: 'Primavera e Oriente' },
    symbol: { en: 'Azure Coil', it: 'Spira Azzurra' },
    myth: {
      en: 'Qinglong brings the first rain of spring and expects the whole eastern sky to cooperate. His coils wrap around his allies like a promise that the season will be generous.',
      it: 'Qinglong porta la prima pioggia di primavera e si aspetta che tutto il cielo orientale collabori. Le sue spire avvolgono gli alleati come la promessa di una stagione generosa.',
    },
  },
  jad_xuanwu: {
    domain: { en: 'North & Endurance', it: 'Nord e Resistenza' },
    symbol: { en: 'Black Shell', it: 'Guscio Nero' },
    myth: {
      en: 'Xuanwu is a mountain that learned to wear a shell and a serpent that learned to share it. Nothing in the north rushes, and nothing in the north breaks easily.',
      it: 'Xuanwu è una montagna che ha imparato a indossare un guscio e un serpente che ha imparato a condividerlo. Nulla al nord ha fretta, e nulla al nord si spezza facilmente.',
    },
  },
  jad_sovereign: {
    domain: { en: 'Harmony & Rule', it: 'Armonia e Governo' },
    symbol: { en: 'Jade Seal', it: 'Sigillo di Giada' },
    myth: {
      en: 'The Jade Sovereign rules the cloud sea by making room for everyone to be exactly as large as they are. Under that calm seal, even the smallest cards stand a little taller.',
      it: 'Il Sovrano di Giada governa il mare di nuvole facendo spazio perché ognuno sia esattamente grande quanto è. Sotto quel sigillo calmo, persino le carte più piccole si ergono un po’ di più.',
    },
  },
  // ===================== LOST FOLIOS EXPANSION =====================
  oly_demeter: {
    domain: { en: 'Harvest & Seasons', it: 'Raccolto e Stagioni' },
    symbol: { en: 'Sheaf of Wheat', it: 'Fascio di Grano' },
    myth: {
      en: 'Demeter walks the field at dusk and every stalk turns toward her quiet footsteps. When allies gather beside her, the harvest grows heavier for each willing hand.',
      it: 'Demetra attraversa il campo al crepuscolo e ogni stelo si volge verso i suoi passi silenziosi. Quando gli alleati si radunano accanto a lei, il raccolto si fa più ricco per ogni mano disponibile.',
    },
  },
  oly_dionysus: {
    domain: { en: 'Feasts & Theatre', it: 'Feste e Teatro' },
    symbol: { en: 'Ivy Cup', it: 'Coppa d\'Edera' },
    myth: {
      en: 'Dionysus fills one cup and suddenly the whole table is singing. The next champion to arrive finds the room warmer and their courage a little larger.',
      it: 'Dioniso riempie una coppa e all\'improvviso tutto il tavolo canta. Il prossimo campione che arriva trova la sala più calda e il proprio coraggio un poco più grande.',
    },
  },
  asg_idun: {
    domain: { en: 'Youth & Renewal', it: 'Giovinezza e Rinnovamento' },
    symbol: { en: 'Golden Apple', it: 'Mela d\'Oro' },
    myth: {
      en: 'Idun keeps her apples in a basket that never quite empties. Those who remember to visit her orchard leave with one more story than they carried in.',
      it: 'Idun custodisce le sue mele in un cesto che non si svuota mai del tutto. Chi ricorda di visitare il suo frutteto esce con una storia in più di quella con cui è entrato.',
    },
  },
  asg_freyr: {
    domain: { en: 'Summer & Plenty', it: 'Estate e Abbondanza' },
    symbol: { en: 'Golden Boar', it: 'Cinghiale d\'Oro' },
    myth: {
      en: 'Freyr gave away his sword and discovered that a gentle summer needs no blade. His fields feed every guest who arrives at the longhouse before the frost.',
      it: 'Freyr regalò la propria spada e scoprì che un\'estate mite non ha bisogno di lame. I suoi campi nutrono ogni ospite che giunge alla longhouse prima del gelo.',
    },
  },
  dua_ptah: {
    domain: { en: 'Craft & Creation', it: 'Arte e Creazione' },
    symbol: { en: 'Architect\'s Square', it: 'Squadra dell\'Architetto' },
    myth: {
      en: 'Ptah draws a doorway on the dark and the morning steps through it. Every tool in the workshop wakes a heartbeat stronger when his name is spoken.',
      it: 'Ptah disegna una porta sul buio e il mattino la attraversa. Ogni attrezzo della bottega si risveglia un battito più forte quando viene pronunciato il suo nome.',
    },
  },
  dua_neith: {
    domain: { en: 'Weaving & Beginnings', it: 'Tessitura e Inizi' },
    symbol: { en: 'First Shuttle', it: 'Prima Navetta' },
    myth: {
      en: 'Neith wove the sky before there were dawns to stretch it across. Alone at the edge of the loom she is strongest, with every thread answering her hand.',
      it: 'Neith tessé il cielo prima che esistessero albe su cui tenderlo. Sola ai bordi del telaio è più forte, con ogni filo che risponde alla sua mano.',
    },
  },
  jad_mengpo: {
    domain: { en: 'Memory & Mercy', it: 'Memoria e Misericordia' },
    symbol: { en: 'Bowl of Broth', it: 'Ciotola di Brodo' },
    myth: {
      en: 'Meng Po ladles a warm bowl for every traveler who has carried too many names. One sip makes room for the next page, and the next companion on the road.',
      it: 'Meng Po versa una ciotola calda per ogni viandante che ha portato troppi nomi. Un sorso fa spazio alla pagina seguente e al prossimo compagno di strada.',
    },
  },
  jad_shennong: {
    domain: { en: 'Herbs & Agriculture', it: 'Erbe e Agricoltura' },
    symbol: { en: 'Red Plough', it: 'Aratro Rosso' },
    myth: {
      en: 'Shennong tasted a hundred plants so that no field would poison a hungry village. His steady furrow holds the soil through storm and plenty alike.',
      it: 'Shennong assaggiò cento piante perché nessun campo avvelenasse un villaggio affamato. Il suo solco paziente trattiene la terra tra tempesta e abbondanza.',
    },
  },
  // ===================== MOONLIT ARCHIVE EXPANSION =====================
  oly_hebe: {
    domain: { en: 'Youth & Service', it: 'Giovinezza e Servizio' },
    symbol: { en: 'Golden Cup', it: 'Coppa d’Oro' },
    myth: {
      en: 'Hebe fills every cup at the feast and never lets a guest sit thirsty. When the hall grows loud, she is already gliding toward the seat that needs her.',
      it: 'Ebe riempie ogni coppa al banchetto e non lascia mai un ospite a bocca asciutta. Quando la sala si fa chiassosa, è già scivolata verso il posto che ha bisogno di lei.',
    },
  },
  oly_persephone: {
    domain: { en: 'Seasons & Thresholds', it: 'Stagioni e Soglie' },
    symbol: { en: 'Pomegranate', it: 'Melagrana' },
    myth: {
      en: 'Persephone carries the blossom of spring and the quiet crown of the deep earth in the same hand. Every seed she accepts becomes a promise, and every promise brings her back to the table.',
      it: 'Persefone porta nello stesso palmo il fiore di primavera e la corona silenziosa della terra profonda. Ogni seme che accetta diventa una promessa, e ogni promessa la riporta al tavolo.',
    },
  },
  oly_nike: {
    domain: { en: 'Victory & Triumph', it: 'Vittoria e Trionfo' },
    symbol: { en: 'Laurel Wreath', it: 'Corona d’Alloro' },
    myth: {
      en: 'Nike flies low over the field and lifts the courage of every hand around her. Her laurel never rests on one brow for long, because victory is a warmth meant to be passed on.',
      it: 'Nike vola bassa sul campo e solleva il coraggio di ogni mano intorno a lei. Il suo alloro non si posa a lungo su una sola fronte, perché la vittoria è un calore fatto per essere passato.',
    },
  },
  asg_njord: {
    domain: { en: 'Sea & Plenty', it: 'Mare e Abbondanza' },
    symbol: { en: 'Tide Anchor', it: 'Ancora di Marea' },
    myth: {
      en: 'Njord keeps the harbours open and the tide honest, asking only that the nets come home full. Those who sail with patience find that his winds arrive exactly when the sails are ready.',
      it: 'Njord tiene aperti i porti e onesta la marea, chiedendo solo che le reti tornino piene. Chi naviga con pazienza scopre che i suoi venti arrivano proprio quando le vele sono pronte.',
    },
  },
  asg_bragi: {
    domain: { en: 'Poetry & Song', it: 'Poesia e Canto' },
    symbol: { en: 'Rune Harp', it: 'Arpa di Rune' },
    myth: {
      en: 'Bragi tunes his harp and the whole hall leans in to listen. The next hero to step forward finds a melody of courage already waiting in their chest.',
      it: 'Bragi accorda l’arpa e l’intera sala si china ad ascoltare. Il prossimo eroe che avanza trova una melodia di coraggio già pronta nel petto.',
    },
  },
  asg_hel: {
    domain: { en: 'Remembrance & the Grave', it: 'Ricordo e Tomba' },
    symbol: { en: 'Crown of Ash', it: 'Corona di Cenere' },
    myth: {
      en: 'Hel welcomes every name that falls out of the game and writes it carefully on her winter ledger. Each sacrifice remembered becomes one more quiet voice standing beside her.',
      it: 'Hel accoglie ogni nome che cade fuori dalla partita e lo scrive con cura sul registro d’inverno. Ogni sacrificio ricordato diventa una voce silenziosa in più che le sta accanto.',
    },
  },
  dua_khonsu: {
    domain: { en: 'Moon & Time', it: 'Luna e Tempo' },
    symbol: { en: 'Crescent Disc', it: 'Disco Crescente' },
    myth: {
      en: 'Khonsu measures the night in patient steps and waxes stronger wherever the light is winning. A traveller who keeps the moon in sight never loses the road home.',
      it: 'Khonsu misura la notte con passi pazienti e cresce ovunque la luce stia vincendo. Un viaggiatore che tiene la luna in vista non perde mai la strada di casa.',
    },
  },
  dua_nephthys: {
    domain: { en: 'Mourning & Rebirth', it: 'Lutto e Rinascita' },
    symbol: { en: 'Kite Feather', it: 'Piuma dell’Aquilone' },
    myth: {
      en: 'Nephthys watches over the fallen and never lets a kind deed go unrewarded. Where a gift has been given, she calls a gentle shade to stand in its place.',
      it: 'Nephthys veglia sui caduti e non lascia mai che un gesto gentile resti senza premio. Dove un dono è stato offerto, chiama un’ombra gentile a prenderne il posto.',
    },
  },
  dua_amun: {
    domain: { en: 'Air & Kingship', it: 'Aria e Regalità' },
    symbol: { en: 'Ram Crown', it: 'Corona d’Ariete' },
    myth: {
      en: 'Amun hides the noon sun behind a veil of desert air and lets others shine in his warmth. Two lanes near his throne find their strength doubled before they even ask.',
      it: 'Amun nasconde il sole di mezzogiorno dietro un velo d’aria del deserto e lascia che siano gli altri a brillare nel suo calore. Due luoghi vicino al suo trono vedono raddoppiata la forza prima ancora di chiederla.',
    },
  },
  jad_mazu: {
    domain: { en: 'Seafaring & Protection', it: 'Navigazione e Protezione' },
    symbol: { en: 'Harbour Lantern', it: 'Lanterna del Porto' },
    myth: {
      en: 'Mazu lights a lamp for every boat that has not yet come home. When the crew gathers close around her flame, the next morning arrives with one more breath of favour.',
      it: 'Mazu accende una lampada per ogni barca che non è ancora tornata. Quando l’equipaggio si stringe vicino alla sua fiamma, il mattino seguente arriva con un soffio di favore in più.',
    },
  },
  jad_houyi: {
    domain: { en: 'Archery & Daring', it: 'Tiro con l’Arco e Audacia' },
    symbol: { en: 'Red Bow', it: 'Arco Rosso' },
    myth: {
      en: 'Houyi bends the red bow and every stray spark of enemy strength goes quiet. He wastes no arrow on the mighty when a single careful shot can tip the whole sky.',
      it: 'Houyi tende l’arco rosso e ogni scintilla vagante della forza nemica si spegne. Non spreca frecce contro i potenti quando un solo tiro misurato può inclinare l’intero cielo.',
    },
  },
  jad_nuwa: {
    domain: { en: 'Creation & Repair', it: 'Creazione e Riparazione' },
    symbol: { en: 'Five-Coloured Stone', it: 'Pietra dai Cinque Colori' },
    myth: {
      en: 'Nüwa gathers the five-coloured stones and melts them back into a sky that will hold. Those beside her feel every crack mend, rising with one more measure of strength.',
      it: 'Nuwa raccoglie le pietre dai cinque colori e le fonde di nuovo in un cielo che reggerà. Chi le sta accanto sente ogni crepa richiudersi e si rialza con una misura di forza in più.',
    },
  },
  // ===================== AMBER RELIQUARY EXPANSION =====================
  oly_hestia: {
    domain: { en: 'Home & Hearth', it: 'Casa e Focolare' },
    symbol: { en: 'Hearth Flame', it: 'Fiamma del Focolare' },
    myth: {
      en: 'Hestia gives the first flame of every household a quiet place to rest and asks for no throne in return. When the hall empties, her ember alone holds the warmth that calls the others home.',
      it: 'Estia dà al primo fuoco di ogni casa un posto tranquillo dove riposare e non chiede alcun trono in cambio. Quando la sala si svuota, il suo tizzone trattiene da solo il calore che richiama gli altri a casa.',
    },
  },
  oly_eros: {
    domain: { en: 'Love & Desire', it: 'Amore e Desiderio' },
    symbol: { en: 'Golden Arrow', it: 'Freccia Dorata' },
    myth: {
      en: 'Eros fits a golden arrow to his bow and every heart nearby remembers what it truly wants. The next champion to step into the light carries a spark of that longing into battle.',
      it: 'Eros incocca una freccia dorata e ogni cuore vicino ricorda ciò che desidera davvero. Il prossimo campione che entra nella luce porta in battaglia una scintilla di quel desiderio.',
    },
  },
  oly_hera: {
    domain: { en: 'Marriage & Sovereignty', it: 'Matrimonio e Sovranità' },
    symbol: { en: 'Peacock Scepter', it: 'Scettro di Pavone' },
    myth: {
      en: 'Hera watches every vow made beneath her sky and remembers which ones were kept. When a contest stands even or turns against her, the Queen of Heaven draws herself up and doubles the weight of her crown.',
      it: 'Era osserva ogni voto pronunciato sotto il suo cielo e ricorda quali sono stati mantenuti. Quando una sfida è in pari o le si volge contro, la Regina del Cielo si erge e raddoppia il peso della sua corona.',
    },
  },
  asg_sol: {
    domain: { en: 'Sun & Daylight', it: 'Sole e Luce del Giorno' },
    symbol: { en: 'Sun Chariot', it: 'Carro del Sole' },
    myth: {
      en: 'Sól rides ahead of the morning and pours first light over the sleeping world. Where her warmth reaches the cabinet, the next champion finds a little more breath for the road.',
      it: 'Sól cavalca davanti al mattino e versa la prima luce sul mondo addormentato. Dove il suo calore raggiunge il gabinetto, il prossimo campione trova un respiro in più per il cammino.',
    },
  },
  asg_eir: {
    domain: { en: 'Healing & Mercy', it: 'Guarigione e Misericordia' },
    symbol: { en: 'Healing Basin', it: 'Bacinella di Cura' },
    myth: {
      en: 'Eir walks the quiet hall after the horns have sounded and washes the dust of battle from every shoulder. Those who stand beside her find their old strength returning as if the morning were new.',
      it: 'Eir percorre la sala silenziosa dopo il suono dei corni e lava la polvere della battaglia da ogni spalla. Chi le sta accanto sente tornare la forza di un tempo, come se il mattino fosse nuovo.',
    },
  },
  asg_frigg: {
    domain: { en: 'Foresight & Household', it: 'Prescienza e Casa' },
    symbol: { en: 'Spinning Distaff', it: 'Conocchia' },
    myth: {
      en: 'Frigg sits at her wheel and sees the threads of what is to come, yet her hands work only for the living. Whichever halls lie beside her own receive her blessing before the battle begins.',
      it: 'Frigg siede alla sua conocchia e vede i fili di ciò che verrà, ma le sue mani lavorano solo per i vivi. Le sale che sorgono accanto alla sua ricevono la sua benedizione prima che la battaglia cominci.',
    },
  },
  dua_khepri: {
    domain: { en: 'Dawn & Renewal', it: 'Alba e Rinnovamento' },
    symbol: { en: 'Winged Scarab', it: 'Scarabeo Alato' },
    myth: {
      en: 'Khepri rises before the sun and pushes the morning up over the dunes with patient feet. Each time the night ends, the world finds itself moved one step closer to the light.',
      it: 'Khepri si alza prima del sole e spinge il mattino sopra le dune con passi pazienti. Ogni volta che la notte finisce, il mondo si ritrova spostato di un passo più vicino alla luce.',
    },
  },
  dua_wepwawet: {
    domain: { en: 'Paths & Passage', it: 'Sentieri e Passaggi' },
    symbol: { en: 'Jackal Standard', it: 'Stendardo di Sciacallo' },
    myth: {
      en: 'Wepwawet goes ahead of the procession and points out the one road that will hold. The weakest rival at the gate is gently but firmly turned toward another path.',
      it: 'Wepwawet precede il corteo e indica l’unica strada che terrà. Il rivale più debole al cancello viene con dolcezza ma fermezza volto verso un altro sentiero.',
    },
  },
  dua_hathor: {
    domain: { en: 'Joy & Music', it: 'Gioia e Musica' },
    symbol: { en: 'Horned Sun Disk', it: 'Disco Solare Cornuto' },
    myth: {
      en: 'Hathor shakes her sistrum and the whole hall forgets its bruises for a moment. Every ally beside her takes up the rhythm and finds one more measure of strength to dance with.',
      it: 'Hathor scuote il suo sistro e l’intera sala dimentica per un momento i lividi. Ogni alleato accanto a lei riprende il ritmo e trova una misura di forza in più per danzare.',
    },
  },
  jad_jingwei: {
    domain: { en: 'Persistence & Resolve', it: 'Perseveranza e Fermezza' },
    symbol: { en: 'White Pebble', it: 'Pietra Bianca' },
    myth: {
      en: 'Jingwei flies out over the endless water with a single pebble held tight in her beak. She does not ask whether one bird can fill the sea; she simply drops her stone where it will matter most.',
      it: 'Jingwei vola sopra l’acqua senza fine con una sola pietra stretta nel becco. Non si chiede se un solo uccello possa colmare il mare; lascia semplicemente cadere la sua pietra dove conterà di più.',
    },
  },
  jad_bai_suzhen: {
    domain: { en: 'Rain & Devotion', it: 'Pioggia e Devozione' },
    symbol: { en: 'White Silk Umbrella', it: 'Ombrello di Seta Bianca' },
    myth: {
      en: 'Bai Suzhen learned to walk among mortals and brought gentle rain to the fields she loved. Whenever she slips from one place to another, the river remembers her old power and lends it back.',
      it: 'Bai Suzhen imparò a camminare tra i mortali e portò pioggia gentile ai campi che amava. Ogni volta che scivola da un luogo all’altro, il fiume ricorda il suo antico potere e glielo restituisce.',
    },
  },
  jad_susanoo: {
    domain: { en: 'Storms & Sea', it: 'Tempeste e Mare' },
    symbol: { en: 'Storm Sword', it: 'Spada della Tempesta' },
    myth: {
      en: 'Susanoo climbs out of the sea with the weather still tangled in his hair and a blade across his back. Where he stands, the skies on either side darken and the enemy feels the weight of the coming squall.',
      it: 'Susanoo emerge dal mare con il tempo ancora impigliato nei capelli e una lama sulla schiena. Dove si ferma, i cieli ai due lati si oscurano e il nemico sente il peso del temporale in arrivo.',
    },
  },
};

export const CODEX_IDS = Object.keys(CARD_CODEX);

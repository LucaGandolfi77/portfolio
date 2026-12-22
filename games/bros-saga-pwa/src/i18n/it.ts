/**
 * Italian translations. Keys are the English source text exactly as the game
 * shows it. Proper names (Nib, Tock, enemy names, Clockstar) stay as they are.
 * Patterns: `$1`.. are captured parts, translated recursively.
 */
const KEEP = [
  'NIB', 'TOCK', 'Nib', 'Tock', 'LINK', 'LINK!', 'TWINSPARK', 'TWINSPARK SAGA', 'CLOCKSTAR', 'BOOM', 'BOOM!', 'ZAP!', 'BONK!', 'BOING!', 'CLANG!',
  'BOLTBUG', 'VISECRAB', 'LUMOSS', 'MIMICAP', 'PEBBLE', 'EMBERLING', 'COPPER CAP', 'GUSTO', 'FLITTA', 'ICELING', 'SANDWORM', 'TIDE WRAITH',
  'VOID MOTH', 'CRYSTAL BUG', 'ASH GOLEM', 'DUNE KING', 'FROST WARDEN', 'SKYFIN', 'STARLING', 'SUNKEN WARDEN', 'SKY TYRANT', 'STORM HERALD',
  'VAPOR KING', 'NIGHT EMPEROR', 'English', 'Italiano', 'Auto', 'II', 'III', 'Tab', 'KeyQ', 'OK!', 'OK HIT!', 'SHLD', 'SPK'
];

const P: Record<string, string> = {
  // ---------- menus & system ----------
  'New Adventure': 'Nuova avventura', 'Continue': 'Continua', 'CONTINUE': 'CONTINUA', 'Settings': 'Impostazioni', 'SETTINGS': 'IMPOSTAZIONI',
  'How to Play': 'Come si gioca', 'Back': 'Indietro', 'Main menu': 'Menu principale', 'MENU': 'MENU', 'Options': 'Opzioni', 'Escape': 'Fuga',
  'Achievements': 'Traguardi', 'Badges': 'Distintivi', 'Bestiary': 'Bestiario', 'Collections': 'Collezioni', 'Quest Log': 'Missioni',
  'Minigames': 'Minigiochi', 'Minigame': 'Minigioco', 'MINI-GAME': 'MINIGIOCO', 'Daily Challenge': 'Sfida del giorno', 'DAILY CHALLENGE': 'SFIDA DEL GIORNO',
  'Boss Rush': 'Assalto ai boss', 'Endless Dungeon': 'Sotterraneo infinito', 'New Game+': 'Nuova partita+', 'Start New Game+.': 'Inizia una Nuova partita+.',
  'Game mode': 'Modalità', 'CHOOSE MODE': 'SCEGLI MODALITÀ', 'CHOOSE YOUR RUN': 'SCEGLI LA PARTITA', "Let's go!": 'Si parte!', 'LAST SAVE': 'ULTIMO SALVATAGGIO',
  'THE CLOCKSTAR LETTER · A TIMED ACTION RPG': 'LA LETTERA DELLA CLOCKSTAR · GDR A TEMPO', 'Twinspark Saga Title': 'Titolo di Twinspark Saga',
  'Language': 'Lingua', 'Difficulty': 'Difficoltà', 'Button size': 'Dimensione tasti', 'Left-handed': 'Mancino', 'Graphics': 'Grafica',
  'Reduced motion': 'Movimento ridotto', 'Music': 'Musica', 'Sound effects': 'Effetti sonori', 'Haptics': 'Vibrazione', 'Timing Assist': 'Aiuto tempismo',
  'Relaxed': 'Rilassata', 'Normal': 'Normale', 'Hard': 'Difficile', 'Low': 'Bassa', 'High': 'Alta', 'NORMAL': 'NORMALE', 'HARD': 'DIFFICILE',
  'Relaxed: wider windows, softer hits · Hard: tighter windows, harder hits': 'Rilassata: finestre più larghe, colpi più leggeri · Difficile: finestre strette, colpi più duri',
  'A/B on the left, D-pad on the right': 'A/B a sinistra, croce a destra', 'Auto lowers resolution if the phone slows down': 'Auto abbassa la risoluzione se il telefono rallenta',
  'No screen shake, flashes or drifting particles': 'Niente scosse, lampi o particelle in movimento', 'Vibration on cues (if supported)': 'Vibrazione sui segnali (se supportata)',
  'Wider windows for every cue': 'Finestre più larghe per ogni segnale', 'VOLUME · TIMING': 'VOLUME · TEMPISMO', 'CONTROLS': 'COMANDI',
  'Overworld': 'Esplorazione', 'Battle': 'Battaglia', 'BATTLE': 'BATTAGLIA', 'Boss': 'Boss', 'BOSS': 'BOSS', 'Final Boss': 'Boss finale', 'Cues': 'Segnali',
  'Move': 'Muovi', 'SWAP': 'CAMBIO', 'A: Nib': 'A: Nib', 'B: Tock': 'B: Tock', 'PRESS A': 'PREMI A', 'PRESS B': 'PREMI B', 'hold': 'tieni premuto', 'release': 'rilascia',
  'Defence & targeting': 'Difesa e bersagli', 'Traits & dual attacks': 'Tratti e attacchi doppi', 'Bosses & seals': 'Boss e sigilli',
  'Twin Arts ranks, shop & secrets': 'Ranghi delle Arti gemelle, negozio e segreti', 'Stop music': 'Ferma musica', 'SOUND ROOM': 'SALA MUSICA',
  'Preview the score. The menu theme resumes when you go back.': 'Ascolta i brani. Il tema del menu riparte quando torni indietro.',
  'Spark': 'Scintilla', 'SCORE': 'PUNTI', 'AREA': 'AREA', 'TITLE': 'TITOLO', 'ARCADE': 'ARCADE', 'COMPLETION': 'COMPLETAMENTO', 'TROPHIES': 'TROFEI',
  'TROPHY ROOM': 'SALA DEI TROFEI', 'BADGE CABINET': 'BACHECA DISTINTIVI', 'EQUIP UP TO TWO': 'EQUIPAGGIANE FINO A DUE', 'EQUIP': 'EQUIPAGGIA', 'EQUIPPED': 'EQUIPAGGIATO',
  'EQUIP 2': 'EQUIPAGGIA 2', 'MINIGAME MEDALS': 'MEDAGLIE DEI MINIGIOCHI', 'PLACES SEEN': 'LUOGHI VISTI', 'SIDE STORIES': 'STORIE SECONDARIE',
  'FIELD GUIDE': 'GUIDA DA CAMPO', 'ENEMY GUIDE': 'GUIDA AI NEMICI', 'ENEMY ENCYCLOPEDIA': 'ENCICLOPEDIA DEI NEMICI', 'NOT ENCOUNTERED YET': 'NON ANCORA INCONTRATO',
  'ENEMY': 'NEMICO', 'TARGET': 'BERSAGLIO', 'Coins:': 'Monete:', 'RESTORED': 'RIPRISTINATO', 'SHOP': 'NEGOZIO', 'LOOT': 'BOTTINO', 'THE END': 'FINE',
  'REPLAY, STRONGER': 'RIGIOCA, PIÙ FORTE', 'SEEDED RUN': 'PARTITA CON SEME', 'FIVE CHALLENGES': 'CINQUE SFIDE', '5 CHALLENGES': '5 SFIDE', '10 FIGHTS': '10 SCONTRI',
  'SURVIVE': 'SOPRAVVIVI', '· TIME': '· TEMPO', 'Not enough coins!': 'Monete insufficienti!', 'No target!': 'Nessun bersaglio!',
  '[TWINSPARK SAGA] failed to start': '[TWINSPARK SAGA] avvio non riuscito',
  'Enemies you have met are recorded with their weaknesses, signature attacks, defence cues and notes.': 'I nemici incontrati vengono annotati con debolezze, attacchi tipici, segnali di difesa e note.',
  'Modifiers change enemy strength and the score multiplier. Iron Man removes items entirely.': 'I modificatori cambiano la forza dei nemici e il moltiplicatore di punti. Uomo di ferro toglie tutti gli oggetti.',
  'Win a challenge to earn coins, LINK, items or a badge. The timing bar works just like in battle.': 'Vinci una sfida per ottenere monete, LINK, oggetti o un distintivo. La barra del tempismo funziona come in battaglia.',

  // ---------- story ----------
  'A letter for two cogmice': 'Una lettera per due topi-ingranaggio', 'THE CLOCKWORK WARDS': 'I QUARTIERI A CARICA',
  'Nib and Tock were rewinding the great workshop clock when a letter tumbled out of the gearbox, addressed to both of them in handwriting neither mouse knew.':
    'Nib e Tock stavano ricaricando il grande orologio della bottega quando dagli ingranaggi cadde una lettera, indirizzata a entrambi con una calligrafia che nessuno dei due conosceva.',
  '"The Clockstar at the heart of the kingdom has gone dark. Send two quick paws, one bold and one careful. Bring perfect timing."':
    '«La Clockstar nel cuore del regno si è spenta. Mandate due zampe svelte, una audace e una prudente. Portate un tempismo perfetto.»',
  'The Clockstar at the heart of the kingdom has gone dark. Send two quick paws, one bold and one careful. Bring perfect timing.':
    'La Clockstar nel cuore del regno si è spenta. Mandate due zampe svelte, una audace e una prudente. Portate un tempismo perfetto.',
  'Tock adjusted his monocle. "So... second breakfast?"': 'Tock si sistemò il monocolo. «Quindi... seconda colazione?»',
  'Nib bounced on his tail. "Only if you get the timing right."': 'Nib rimbalzò sulla coda. «Solo se azzecchi il tempo giusto.»',
  'So... second breakfast?': 'Quindi... seconda colazione?', 'Only if you get the timing right.': 'Solo se azzecchi il tempo giusto.',
  "So they packed an Ember Bun, wound up each other's tails for luck, and set off across the Wards.":
    'Così misero in borsa un Panino di brace, si caricarono la coda a vicenda per buona fortuna e partirono attraverso i Quartieri.',
  'Nib and Tock, two cogmice of the Clockwork Wards, set out when the Clockstar goes dark. Kick, pull and chain timed LINK hits and Twin Arts together — one leads, the other follows, and every press counts.':
    'Nib e Tock, due topi-ingranaggio dei Quartieri a carica, partono quando la Clockstar si spegne. Calci, tiri magnetici, colpi LINK a tempo e Arti gemelle in coppia: uno guida, l\'altro segue, e ogni pressione conta.',
  'Nib and Tock stood side by side on the last gear, timing their final kick-and-pull LINK as one. The Clockstar above the Wards flared back to life, and every cog in the kingdom began to turn again.':
    'Nib e Tock, fianco a fianco sull\'ultimo ingranaggio, misero a segno all\'unisono il loro ultimo LINK di calcio e tiro. La Clockstar sopra i Quartieri tornò a splendere e ogni ingranaggio del regno riprese a girare.',
  'NEW GAME+ — the kingdom has remembered you. Everything is stronger now.': 'NUOVA PARTITA+ — il regno si ricorda di voi. Ora tutto è più forte.',
  'The Cogmice are down...': 'I topi-ingranaggio sono a terra...', 'VICTORY!': 'VITTORIA!', 'DEFEATED...': 'SCONFITTI...',

  // ---------- how to play ----------
  'Mobile: D-pad to move, A for Nib (spring), B for Tock (magnet), SWAP to change leader.': 'Telefono: croce per muoverti, A per Nib (molla), B per Tock (magnete), CAMBIO per cambiare capofila.',
  "— move with the D-pad; the other mouse follows. SWAP changes the leader.\n      A makes Nib spring, open chests and start a fight with a kick opening; B fires Tock's magnet to strike enemies first or crack spark caches.":
    '— muoviti con la croce; l\'altro topo ti segue. CAMBIO cambia il capofila. A fa saltare Nib, apre i forzieri e inizia lo scontro con un calcio d\'apertura; B usa il magnete di Tock per colpire per primo o aprire le casse di scintille.',
  "— Nib and Tock take turns, each with a verb of their own. Nib's SPRING KICK (A, A) leaves the target STAGGERED; Tock's MAGNET PULL (B) leaves it CHARGED. When the other twin hits a marked enemy it is a":
    '— Nib e Tock si alternano, ognuno con la sua mossa. Il CALCIO A MOLLA di Nib (A, A) lascia il bersaglio STORDITO; il TIRO MAGNETICO di Tock (B) lo lascia CARICO. Quando l\'altro gemello colpisce un nemico segnato fa un',
  ': ×1.5 damage and +2 LINK. Spend LINK on Twin Arts and fill the': ': danni ×1,5 e +2 LINK. Spendi LINK nelle Arti gemelle e riempi l\'indicatore',
  'meter with perfect cues; at 100% unleash SPARK BURST.': 'con i segnali perfetti; al 100% scatena lo SCOPPIO SCINTILLA.',
  '— A and B buttons (or J/Space and K/X) flash on the timing bar. Press when the cursor hits the yellow window; hit the white core for a PERFECT. Charged cues ask you to':
    '— i tasti A e B (o J/Spazio e K/X) lampeggiano sulla barra del tempismo. Premi quando il cursore entra nella finestra gialla; centra il nucleo bianco per un PERFETTO. I segnali caricati ti chiedono di',
  'the button and': 'il tasto e', 'it inside the window. Wrong button or a miss weakens the move.': 'dentro la finestra. Tasto sbagliato o errore indeboliscono la mossa.',
  '— every enemy has its own signature attack and callout, fired from the right toward the cogmice on the left. Watch the callout and answer its cue: A to hop or duck, B to parry. With up to three enemies, use TARGET (Q) or tap an enemy bar to pick a target, and SWAP (Tab) to choose which mouse acts next.':
    '— ogni nemico ha il suo attacco tipico, lanciato da destra verso i topi a sinistra. Leggi l\'annuncio e rispondi al segnale: A per saltare o abbassarti, B per parare. Con un massimo di tre nemici usa BERSAGLIO (Q) o tocca la barra di un nemico, e CAMBIO (Tab) per scegliere chi agisce.',
  '— watch enemy tags: SPIKY bounces kicks, HEALER mends allies, BOMBER explodes on defeat, SHIELDED starts with a shield that Magnet Pull tears twice as fast, and THIEF steals coins you recover on defeat. Dual-target attacks chain an extra cue for the partner cogmouse after the main cue.':
    '— guarda le etichette: SPINOSO respinge i calci, GUARITORE cura gli alleati, BOMBAROLO esplode quando cade, CORAZZATO ha uno scudo che il Tiro magnetico strappa due volte più in fretta, e LADRO ruba monete che recuperi sconfiggendolo. Gli attacchi doppi aggiungono un segnale per il compagno dopo quello principale.',
  '— each boss guards the road ahead: the exit stays sealed (🔒) until you defeat it. Below half HP a boss turns':
    '— ogni boss sorveglia la strada: l\'uscita resta sigillata (🔒) finché non lo sconfiggi. Sotto metà PS un boss diventa',
  ': its attack hits harder and its cue chain gets longer and faster.': ': il suo attacco fa più male e la catena di segnali si allunga e accelera.',
  "— repeated Twin Art uses unlock RANK II and RANK III with longer, stronger cues. In Cobble Town the cog shop sells Winding Keys (restore 3 LINK) and supplies. Walk over three hidden Clockstar cogs per area, and release each area's twin lock with A at the spring socket then B at the magnet socket within 5 seconds.":
    '— usando spesso un\'Arte gemella sblocchi RANGO II e RANGO III, con segnali più lunghi e forti. A Borgo Ciottolo il negozio vende Chiavi di carica (ridanno 3 LINK) e provviste. In ogni area ci sono tre ingranaggi Clockstar nascosti; e ogni lucchetto gemello si apre con A sulla presa a molla e poi B sulla presa magnetica entro 5 secondi.',
  'In battle: choose a move, then press A or B as the cue asks. Hold and release for charged cues — up to three enemies can share the field.':
    'In battaglia: scegli una mossa, poi premi A o B come chiede il segnale. Tieni premuto e rilascia per i segnali caricati: fino a tre nemici alla volta.',
  'Ember Buns heal, Spark Roots boost power, Second Wind revives, Winding Keys restore LINK. Timing Assist in Settings widens every cue window.':
    'I Panini di brace curano, le Radici scintilla aumentano la potenza, Secondo fiato rianima, le Chiavi di carica ridanno LINK. Aiuto tempismo nelle Impostazioni allarga ogni finestra.',

  // ---------- tutorial ----------
  "TUTORIAL 1/4 · Nib's turn: pick SPRING KICK — every move is a timed cue.": 'TUTORIAL 1/4 · Tocca a Nib: scegli CALCIO A MOLLA — ogni mossa è un segnale a tempo.',
  'TUTORIAL 1/4 · Press A when the cursor hits the yellow window — the white core is PERFECT!': 'TUTORIAL 1/4 · Premi A quando il cursore entra nella finestra gialla: il centro bianco è PERFETTO!',
  'TUTORIAL 2/4 · Enemy attacks fly right → left: answer the cue! (A to dodge, B to parry)': 'TUTORIAL 2/4 · Gli attacchi nemici arrivano da destra: rispondi al segnale! (A schiva, B para)',
  "TUTORIAL 3/4 · Tock's turn: Nib left the enemy STAGGERED. Pick MAGNET PULL to LINK!": 'TUTORIAL 3/4 · Tocca a Tock: Nib ha lasciato il nemico STORDITO. Scegli TIRO MAGNETICO per un LINK!',
  'TUTORIAL 3/4 · Press B in the yellow window — hitting a marked enemy is a LINK!': 'TUTORIAL 3/4 · Premi B nella finestra gialla: colpire un nemico segnato è un LINK!',
  'TUTORIAL COMPLETE · LINK: one twin marks, the other cashes in for ×1.5 damage and +2 LINK. Spend LINK on Twin Arts!':
    'TUTORIAL COMPLETATO · LINK: un gemello segna, l\'altro incassa danni ×1,5 e +2 LINK. Spendi LINK nelle Arti gemelle!',

  // ---------- moves, arts, powers ----------
  'SPRING KICK': 'CALCIO A MOLLA', 'MAGNET PULL': 'TIRO MAGNETICO', 'EMBER KICK': 'CALCIO DI BRACE', 'STATIC PULL': 'TIRO STATICO', 'SPRING HOP': 'BALZO A MOLLA',
  'KICK': 'CALCIO', 'PULL': 'TIRO', 'HOP': 'SALTO', 'TWIN ARTS': 'ARTI GEMELLE', 'SPARK BURST': 'SCOPPIO SCINTILLA', 'SPARK 100 — all-out timed blast': 'SCINTILLA 100 — raffica totale a tempo',
  'COG COMBO': 'COMBO INGRANAGGI', 'ANVIL DROP': 'INCUDINE', 'ARC TETHER': 'CAVO D\'ARCO', 'FORGE RUSH': 'CORSA DI FORGIA', 'GEARSTORM': 'TEMPESTA D\'INGRANAGGI',
  'LINK GUARD': 'GUARDIA LINK', 'FORGE DASH': 'SCATTO DI FORGIA', 'VOLT DASH': 'SCATTO VOLT', 'COIL GLIDE': 'PLANATA A SPIRALE', 'SPRING STORM': 'TEMPESTA A MOLLA',
  'STARFALL': 'PIOGGIA DI STELLE', 'CLOCKSTAR RUSH': 'ASSALTO CLOCKSTAR', 'MAGNET TOSS': 'LANCIO MAGNETICO', 'SPRING ROPE': 'CORDA A MOLLA',
  'Anvil Drop!': 'Incudine!', 'Forge Dash!': 'Scatto di forgia!', 'Volt Dash!': 'Scatto volt!', 'Coil Glide!': 'Planata a spirale!',
  'Nib: two timed spring bounces (A, A). Leaves the target STAGGERED for a Tock LINK.': 'Nib: due rimbalzi a molla a tempo (A, A). Lascia il bersaglio STORDITO per un LINK di Tock.',
  'Tock: timed magnetic yank (B). Tears shields, stuns, leaves the target CHARGED for a Nib LINK.': 'Tock: strattone magnetico a tempo (B). Strappa scudi, stordisce, lascia il bersaglio CARICO per un LINK di Nib.',
  'Nib: heated spring kick (A). Strong against cold enemies.': 'Nib: calcio a molla rovente (A). Forte contro i nemici di ghiaccio.',
  'Tock: charged magnet snap (A). Shocks; strong against flying enemies.': 'Tock: scatto magnetico caricato (A). Folgora; forte contro i nemici volanti.',
  'Twin Art: Nib kicks (A), Tock pulls (B). 3 LINK.': 'Arte gemella: Nib calcia (A), Tock tira (B). 3 LINK.',
  'Twin Art: three-beat gear spin (A, B, A) that hits every enemy. 5 LINK.': 'Arte gemella: giro d\'ingranaggi in tre tempi (A, B, A) che colpisce tutti i nemici. 5 LINK.',
  'Leap (A) then hold-release a magnet slam (B) to quake every enemy and stun them. 2 LINK.': 'Balzo (A), poi tieni e rilascia un colpo magnetico (B) che scuote e stordisce tutti i nemici. 2 LINK.',
  "Nib's three-gate forge dash (A, A, A) that burns the target. 3 LINK.": 'Scatto di forgia di Nib in tre porte (A, A, A) che brucia il bersaglio. 3 LINK.',
  'Tock charges (hold B), then releases an arc that shocks every enemy. 3 LINK.': 'Tock carica (tieni B), poi rilascia un arco che folgora tutti i nemici. 3 LINK.',
  'Three springy bounces (A, A, A). 3 LINK.': 'Tre rimbalzi a molla (A, A, A). 3 LINK.',
  'Timed guard (B): perfect timing counters the next enemy attack for free. 4 LINK.': 'Guardia a tempo (B): con tempismo perfetto contrattacca gratis il prossimo attacco. 4 LINK.',
  'Final Twin Art: chain A, B, B then hold-release A to drop the clockstar on all foes. 8 LINK.': 'Arte gemella finale: A, B, B, poi tieni e rilascia A per far cadere la Clockstar su tutti i nemici. 8 LINK.',
  'Spend a full Spark meter: A, B, B, then hold-release A to blast all enemies.': 'Spendi l\'indicatore Scintilla pieno: A, B, B, poi tieni e rilascia A per colpire tutti i nemici.',
  'Both mice brace together and counter the next attack.': 'I due topi si preparano insieme e contrattaccano il prossimo attacco.',
  'Nib bounces again in mid-air to reach higher ledges.': 'Nib rimbalza di nuovo a mezz\'aria per raggiungere sporgenze più alte.',
  'Nib dashes forward in a trail of forge sparks.': 'Nib scatta in avanti in una scia di scintille di forgia.',
  'Tock dashes with a crackling arc of static.': 'Tock scatta con un arco crepitante di elettricità statica.',
  "Tock spins his coil tail to glide across gaps, and unlocks Nib's Spring Storm technique.": 'Tock fa girare la coda a spirale per planare sui vuoti e sblocca la Tempesta a molla di Nib.',
  'Slam down onto switches and enemies from above.': 'Piomba dall\'alto su interruttori e nemici.',

  // ---------- items & badges ----------
  'EMBER BUN': 'PANINO DI BRACE', 'SPARK ROOT': 'RADICE SCINTILLA', 'SECOND WIND': 'SECONDO FIATO', 'WINDING KEY': 'CHIAVE DI CARICA',
  'Warm forge bun. Restores 30 HP to one mouse.': 'Panino caldo di forgia. Ridà 30 PS a un topo.',
  'Fizzy storm root. Boosts power for the rest of the battle.': 'Radice frizzante di tempesta. Aumenta la potenza per il resto della battaglia.',
  'A re-wound spring. Revives a fainted mouse with half HP.': 'Una molla ricaricata. Rianima un topo svenuto con metà PS.',
  'A brass wind-up key. Restores 3 LINK in battle.': 'Una chiave di carica d\'ottone. Ridà 3 LINK in battaglia.',
  'POWER BADGE': 'DISTINTIVO POTENZA', 'GUARD CHARM': 'AMULETO GUARDIA', 'VITAL CHARM': 'AMULETO VITALE', 'SPEED BOOTS': 'STIVALI RAPIDI', 'LUCKY COIN': 'MONETA FORTUNATA',
  'GOLDEN TOUCH': 'TOCCO D\'ORO', 'IRON GUARD': 'GUARDIA DI FERRO', 'TWIN HEART': 'CUORE GEMELLO', 'WILD POWER': 'FORZA SELVAGGIA', 'QUICKSTEP': 'PASSO SVELTO',
  'MASTER CORE': 'NUCLEO MAESTRO', 'TIMING CORE': 'NUCLEO DEL TEMPO', 'WIND-UP CORE': 'NUCLEO A CARICA', 'HEAL RING': 'ANELLO CURATIVO',
  '+1 coin from every battle.': '+1 moneta da ogni battaglia.', '+10 maximum HP.': '+10 PS massimi.', '+12 HP and +2 defence.': '+12 PS e +2 difesa.',
  '+18 maximum HP.': '+18 PS massimi.', '+2 LINK at the start of every battle.': '+2 LINK all\'inizio di ogni battaglia.', '+3 coins from every battle.': '+3 monete da ogni battaglia.',
  '+3 defence.': '+3 difesa.', '+3 power in battle.': '+3 potenza in battaglia.', '+3 speed and faster walking.': '+3 velocità e passo più rapido.',
  '+6 defence.': '+6 difesa.', '+6 power.': '+6 potenza.', '+6 speed.': '+6 velocità.',

  // ---------- areas ----------
  'COBBLE TOWN': 'BORGO CIOTTOLO', 'SUNFIELD PLAINS': 'PIANA SOLEGGIATA', 'MOSSWOOD FOREST': 'BOSCO MUSCHIOSO', 'EMBER CAVERN': 'CAVERNA DI BRACE',
  'DUNE BASIN': 'CONCA DELLE DUNE', 'FROST PEAK': 'PICCO GELATO', 'SUNKEN ROAD': 'STRADA SOMMERSA', 'CLOUD HARBOUR': 'PORTO DELLE NUVOLE',
  'STORM PEAK': 'PICCO DELLA TEMPESTA', 'SKY CITADEL': 'CITTADELLA CELESTE', 'STARLIGHT KEEP': 'ROCCA STELLARE', 'NIGHT GATE': 'PORTA DELLA NOTTE',
  'CLOCKWORK WARDS': 'QUARTIERI A CARICA', 'CLOCKSTAR COGS': 'INGRANAGGI CLOCKSTAR',
  'Above the clouds, inside the thunder': 'Sopra le nuvole, dentro il tuono', 'Above the storm': 'Sopra la tempesta', 'Everyone knows your name': 'Qui tutti ti conoscono',
  'Everything here ticks': 'Qui tutto ticchetta', 'Ships that never sail': 'Navi che non salpano mai', 'The author of the letter': 'L\'autore della lettera',
  'The cold never leaves': 'Il freddo non se ne va mai', 'The last door': 'L\'ultima porta', 'The sand remembers everything': 'La sabbia ricorda tutto',
  'The trees are listening': 'Gli alberi ascoltano', 'Warm. Too warm.': 'Caldo. Troppo caldo.', 'Where the lighthouse fell': 'Dove cadde il faro', 'Where the road begins': 'Dove comincia la strada',

  // ---------- quests & achievements ----------
  'CLOCKMAKER': 'OROLOGIAIA', 'LAMPKEEPER': 'GUARDIANO DEL FARO', 'OLD MINER': 'VECCHIO MINATORE', 'PEAK SCOUT': 'ESPLORATRICE DELLA VETTA',
  'STORM WATCHER': 'VEDETTA DELLA TEMPESTA', 'THE LAST FRIEND': 'L\'ULTIMO AMICO',
  'A BITE IN THE SAND': 'UN MORSO NELLA SABBIA', 'LIGHT THE ROAD': 'ILLUMINA LA STRADA', 'MISSING COGS': 'INGRANAGGI MANCANTI', 'ONE MORE LETTER': 'UN\'ALTRA LETTERA',
  'QUIET SKY': 'CIELO TRANQUILLO', 'WARM PAWS': 'ZAMPE CALDE',
  'My paws froze solid. Knock two icelings around and I will hand over my spare badge.': 'Ho le zampe congelate. Sistema due Iceling e ti darò il mio distintivo di scorta.',
  'Something down here has been eating my tools. Bring me three sandworm shells.': 'Qualcosa quaggiù mi mangia gli attrezzi. Portami tre gusci di Sandworm.',
  'The drowned road needs a light. Bring two tide wraith lanterns.': 'La strada sommersa ha bisogno di luce. Portami due lanterne di Tide Wraith.',
  'The wards are falling apart. Bring me four cogs from the local guards.': 'I quartieri cadono a pezzi. Portami quattro ingranaggi dalle guardie della zona.',
  'Three void moths are nesting in the peak. Clear them out.': 'Tre Void Moth hanno fatto il nido sulla vetta. Scacciale.',
  'You have come this far. The Emperor is waiting. Take my luck with you.': 'Siete arrivati fin qui. L\'Imperatore vi aspetta. Portate con voi la mia fortuna.',
  'FIRST STEPS': 'PRIMI PASSI', 'GIANT SLAYERS': 'AMMAZZAGIGANTI', 'HELPFUL COGMICE': 'TOPI SERVIZIEVOLI', 'ARCADE REGULARS': 'HABITUÉ DELL\'ARCADE',
  'COLLECTOR': 'COLLEZIONISTA', 'DAILY DEVOTION': 'COSTANZA QUOTIDIANA', 'NEVER STOP': 'MAI FERMARSI', 'OLD HANDS': 'VECCHIE VOLPI', 'ONE MORE TIME': 'ANCORA UNA VOLTA',
  'THE WHOLE ROUTE': 'TUTTA LA STRADA', 'VETERANS': 'VETERANI',
  'Clear 5 minigames.': 'Completa 5 minigiochi.', 'Complete 3 side quests.': 'Completa 3 missioni secondarie.', 'Complete 7 daily challenges.': 'Completa 7 sfide del giorno.',
  'Defeat all 10 bosses.': 'Sconfiggi tutti i 10 boss.', 'Defeat your first boss.': 'Sconfiggi il tuo primo boss.', 'Own 8 badges.': 'Possiedi 8 distintivi.',
  'Reach floor 10 of the endless dungeon.': 'Raggiungi il piano 10 del sotterraneo infinito.', 'Win 10 battles.': 'Vinci 10 battaglie.', 'Win 50 battles.': 'Vinci 50 battaglie.',
  'Win your first battle.': 'Vinci la tua prima battaglia.', 'Defeat the NIGHT EMPEROR': 'Sconfiggi il NIGHT EMPEROR',

  // ---------- modes & minigames ----------
  'IRON MAN': 'UOMO DI FERRO', 'TIMER ATTACK': 'CORSA CONTRO IL TEMPO', 'CARD MATCH': 'COPPIE DI CARTE', 'COIN RUSH': 'CACCIA ALLE MONETE', 'RECIPE DASH': 'RICETTA LAMPO',
  'The intended adventure.': 'L\'avventura come è pensata.', 'Enemies have 40% more HP and hit harder.': 'I nemici hanno il 40% di PS in più e colpiscono più forte.',
  'Eight minutes to clear the route.': 'Otto minuti per finire il percorso.', 'No items at all. One mistake can end the run.': 'Nessun oggetto. Un errore può chiudere la partita.',
  'Wider cue windows and stronger perfect hits.': 'Finestre più larghe e colpi perfetti più forti.', 'Widest timing and strongest perfect hits.': 'Tempismo larghissimo e colpi perfetti fortissimi.',
  'Collect ingredients before the dish burns.': 'Raccogli gli ingredienti prima che il piatto bruci.', 'Find matching power cards.': 'Trova le carte potere uguali.',
  'Grab as many coins as you can before the clock runs out.': 'Prendi più monete che puoi prima che scada il tempo.', 'Keep the rhythm with both cogmice.': 'Tieni il ritmo con entrambi i topi.',
  'Snap moving targets with perfectly timed pulls.': 'Aggancia i bersagli in movimento con tiri perfetti.',
  'Alternate A and B each time the rope reaches Nib and Tock.': 'Alterna A e B ogni volta che la corda arriva a Nib e Tock.', 'Alternate A and B!': 'Alterna A e B!',
  'Move with the D-pad, press A to grab a coin when the cursor is on it.': 'Muoviti con la croce, premi A per prendere una moneta quando il cursore ci è sopra.',
  'Press A inside the yellow window. Every hit scores; misses cost time.': 'Premi A nella finestra gialla. Ogni colpo fa punti; gli errori costano tempo.',
  'Press A on each ingredient in order. Finish three recipes.': 'Premi A su ogni ingrediente in ordine. Completa tre ricette.',
  'Press A on two cards per turn. A match scores points.': 'Premi A su due carte per turno. Una coppia fa punti.',
  'MINI-GAME CLEAR!': 'MINIGIOCO SUPERATO!', 'TIME UP!': 'TEMPO SCADUTO!', 'Time is up!': 'Il tempo è scaduto!',

  // ---------- battle words ----------
  'PERFECT!': 'PERFETTO!', 'PERFECT HIT!': 'COLPO PERFETTO!', 'GOOD HIT!': 'BUON COLPO!', 'GOOD!': 'BENE!', 'NICE!': 'OTTIMO!', 'EARLY!': 'PRESTO!', 'LATE!': 'TARDI!',
  'MISS': 'MANCATO', 'Miss!': 'Mancato!', 'WRONG!': 'SBAGLIATO!', 'TOO SLOW': 'TROPPO LENTO', 'Too slow!': 'Troppo lento!', 'Too early!': 'Troppo presto!', 'Too late!': 'Troppo tardi!',
  'Released too late!': 'Rilasciato troppo tardi!', 'HOP!': 'SALTA!', 'SPRING!': 'MOLLA!', 'DODGE!': 'SCHIVA!', 'PARRY!': 'PARA!', 'LEAP!': 'BALZA!', 'DUCK!': 'GIÙ!',
  'BRACE!': 'REGGITI!', 'PULL!': 'TIRA!', 'CHARGE!': 'CARICA!', 'RELEASE!': 'RILASCIA!', 'GUARD!': 'GUARDIA!', 'REFLECT!': 'RIFLETTI!', 'WEAVE!': 'SCHIVA!',
  'SPIN!': 'GIRA!', 'SLAM!': 'SCHIANTO!', 'SMASH!': 'SFONDA!', 'SMASH': 'SFONDA', 'DASH!': 'SCATTO!', 'BURST!': 'SCOPPIO!', 'BOOST!': 'SPINTA!', 'CRASH!': 'SCHIANTO!',
  'CLASH!': 'SCONTRO!', 'LAUNCH!': 'LANCIA!', 'OVERLOAD!': 'SOVRACCARICO!', 'STOKE!': 'ATTIZZA!', 'WIND UP!': 'CARICA!', 'REV!': 'SU DI GIRI!', 'SLIP!': 'SCIVOLA!',
  'CINDER!': 'TIZZONE!', 'SPARK!': 'SCINTILLA!', 'CLOCKSTAR!': 'CLOCKSTAR!', 'GO!': 'VAI!', 'BOUNCE!': 'RIMBALZO!', 'ENRAGED!': 'INFURIATO!', 'ENRAGED': 'INFURIATO',
  'BURN': 'USTIONE', 'SHOCK': 'SCOSSA', 'STUN': 'STORDITO', 'HEAL': 'CURA', 'WEAK!': 'DEBOLE!', 'SPIKY!': 'SPINOSO!', 'Down!': 'A terra!', 'Some are down!': 'Qualcuno è a terra!',
  'Magnet opening: armour cracked!': 'Apertura magnetica: corazza incrinata!', 'LEVEL UP! Choose a stat:': 'LIVELLO SU! Scegli una statistica:', 'POWER': 'POTENZA',
  'LINK GUARD ready! Next enemy attack will be countered.': 'GUARDIA LINK pronta! Il prossimo attacco nemico verrà respinto.',
  'PERFECT LINK GUARD! Next enemy attack will be countered.': 'GUARDIA LINK PERFETTA! Il prossimo attacco nemico verrà respinto.',
  'Link Guard ready!': 'Guardia Link pronta!', 'Link Guard slipped!': 'Guardia Link fallita!',
  'SPIKY': 'SPINOSO', 'HEALER': 'GUARITORE', 'BOMBER': 'BOMBAROLO', 'SHIELDED': 'CORAZZATO', 'THIEF': 'LADRO',
  'Kicks bounce off for 25% damage.': 'I calci rimbalzano: solo il 25% dei danni.',
  'Mends the most wounded ally below 70% HP instead of attacking.': 'Invece di attaccare cura l\'alleato più ferito sotto il 70% dei PS.',
  'Explodes when defeated, hurting every other living enemy for 25% of its max HP.': 'Esplode quando cade, ferendo ogni altro nemico per il 25% dei suoi PS massimi.',
  'Starts with a shield worth 30% of its max HP. Magnet Pull tears the shield twice as fast.': 'Parte con uno scudo pari al 30% dei PS massimi. Il Tiro magnetico lo strappa due volte più in fretta.',
  'Steals 6 coins whenever it lands a hit. Defeat it to recover them.': 'Ruba 6 monete a ogni colpo andato a segno. Sconfiggilo per recuperarle.',
  'FIRE': 'FUOCO', 'THUNDER': 'TUONO', 'TWIN': 'GEMELLI', 'ICE': 'GHIACCIO',

  // ---------- enemy attacks ----------
  'KEY SPIN': 'GIRO DI CHIAVE', 'VISE CLAMP': 'MORSA', 'GLOW PUFF': 'SBUFFO LUMINOSO', 'LID SNAP': 'SCATTO DEL COPERCHIO', 'BOULDER ROLL': 'MASSO ROTOLANTE',
  'CINDER LOB': 'LANCIO DI TIZZONI', 'SHIELD RAM': 'CARICA DI SCUDO', 'ECLIPSE BEAM': 'RAGGIO D\'ECLISSI', 'GALE BLAST': 'RAFFICA', 'DIVE PECK': 'BECCATA IN PICCHIATA',
  'BURROW STRIKE': 'ASSALTO SOTTERRANEO', 'FROST BREATH': 'ALITO GELIDO', 'ICICLE SPEAR': 'LANCIA DI GHIACCIO', 'PRISM SHARDS': 'SCHEGGE DI PRISMA', 'MAGMA SLAM': 'SCHIANTO DI MAGMA',
  'SAND QUAKE': 'TERREMOTO DI SABBIA', 'TIDAL CRASH': 'ONDATA', 'BEACON FLARE': 'BAGLIORE DEL FARO', 'SONIC RING': 'ANELLO SONICO', 'THUNDER DIVE': 'PICCHIATA TONANTE',
  'TEMPEST BOLTS': 'FULMINI DI TEMPESTA', 'VAPOR WAVE': 'ONDA DI VAPORE', 'VOID ORB': 'SFERA DEL VUOTO', 'GEAR BARRAGE': 'RAFFICA D\'INGRANAGGI',

  // ---------- bestiary notes & boss lines ----------
  'A bench vise on legs. Parry the clamp at the last moment.': 'Una morsa da banco con le zampe. Para la stretta all\'ultimo istante.',
  'A cloud with a grudge and excellent timing.': 'Una nuvola permalosa con un ottimo tempismo.', 'A fish out of water, and very annoyed about it.': 'Un pesce fuor d\'acqua, e molto seccato.',
  'A mossy lantern that mends its friends. It looks friendly. It is not.': 'Una lanterna muschiosa che cura gli amici. Sembra simpatica. Non lo è.',
  'A rock with opinions.': 'Un sasso con le sue idee.', 'A sailor who forgot to come home.': 'Un marinaio che ha dimenticato di tornare a casa.',
  'A wind-up beetle. Its key never stops turning.': 'Uno scarabeo a carica. La sua chiave non smette mai di girare.',
  'Cold to the touch. Colder to the timing.': 'Freddo al tatto. Ancora più freddo col tempismo.', 'It eats light. Bring a flame.': 'Mangia la luce. Porta una fiamma.',
  'It has guarded the peak for a thousand winters.': 'Sorveglia la vetta da mille inverni.', 'It hovers just out of kicking range. Try Static Pull.': 'Resta sospeso appena fuori portata dei calci. Prova il Tiro statico.',
  'It impersonates a treasure chest. Rudely.': 'Si finge un forziere. Con maleducazione.', 'It was a lighthouse once. Now it guards the drowned road.': 'Un tempo era un faro. Ora sorveglia la strada sommersa.',
  'Its shell rings when you hit it. Pleasantly, then less so.': 'Il suo guscio suona quando lo colpisci. Prima piacevolmente, poi meno.',
  'Still warm from a fire that went out centuries ago.': 'Ancora caldo di un fuoco spento secoli fa.', 'The cool-headed storm-rat': 'Il topo-tempesta dal sangue freddo',
  'The desert has a king. He does not like visitors.': 'Il deserto ha un re. Non ama le visite.', 'The guard of the harbour. It takes its job very seriously.': 'La guardia del porto. Prende il suo lavoro molto sul serio.',
  'The guardian of the last star. It knows every trick you know.': 'Il guardiano dell\'ultima stella. Conosce ogni trucco che conosci tu.',
  'The one who wrote the letter. It has been waiting for you.': 'Chi ha scritto la lettera. Vi stava aspettando.', 'The sky sends its announcement. It is not good news.': 'Il cielo manda il suo annuncio. Non sono buone notizie.',
  'The spring-heeled forge-mouse': 'Il topo di forgia dai tacchi a molla', 'The storm above the keep. It has never lost.': 'La tempesta sopra la rocca. Non ha mai perso.',
  'Two machines that finish each other\'s sentences.': 'Due macchine che si finiscono le frasi a vicenda.', 'Warm to the touch. Extremely warm.': 'Caldo al tatto. Molto caldo.',
  'Winter has no mercy left to give.': 'L\'inverno non ha più pietà da dare.', 'You can hear it coming. You still cannot dodge it.': 'Lo senti arrivare. Eppure non riesci a schivarlo.',
  'Every star falls before the last one!': 'Ogni stella cade prima dell\'ultima!', 'Hear the final warning of the sky!': 'Ascoltate l\'ultimo avvertimento del cielo!',
  'Recalibrating. Overdrive engaged!': 'Ricalibrazione. Sovraccarico attivato!', 'The desert itself rises against you!': 'Il deserto stesso si alza contro di voi!',
  'The sky is mine - bow before the thunder!': 'Il cielo è mio: inchinatevi al tuono!', 'The storm answers to me - feel its weight!': 'La tempesta mi obbedisce: sentitene il peso!',
  'The tide will drag you under!': 'La marea vi trascinerà a fondo!', 'Then let the eclipse swallow your sparks!': 'Allora che l\'eclissi inghiotta le vostre scintille!',
  'CLOCKWORK DUO': 'DUO A CARICA', 'It swims through the sand. Very rude.': 'Nuota nella sabbia. Molto maleducato.', 'You dented my shield. Now I am angry!': 'Mi avete ammaccato lo scudo. Ora sono arrabbiato!',

  // ---------- world ----------
  'Spring socket latched! Tock: pull the magnet socket with B within 5 seconds!': 'Presa a molla agganciata! Tock: tira la presa magnetica con B entro 5 secondi!',
  'The magnet socket needs the spring socket first — press A, then B!': 'La presa magnetica vuole prima quella a molla: premi A, poi B!',
  'The spring socket sprang back! Press A then B within 5 seconds.': 'La presa a molla è scattata indietro! Premi A e poi B entro 5 secondi.',
  'The seal on the way ahead is broken!': 'Il sigillo sulla strada è spezzato!',
  'Nib: "Bet I get the first PERFECT!" · Tock: "Bet you miss the second cue."': 'Nib: «Scommetto che faccio il primo PERFETTO!» · Tock: «Scommetto che sbagli il secondo segnale.»',
  'Nib: "Fresh gears, Tock!" · Tock: "Do try to time it."': 'Nib: «Ingranaggi nuovi, Tock!» · Tock: «Cerca di andare a tempo.»',
  'Nib: "Clockwork precision!" · Tock: "I taught him that."': 'Nib: «Precisione a orologeria!» · Tock: «Gliel\'ho insegnato io.»',
  'Nib: "Now THAT was timing!" · Tock: "Acceptable."': 'Nib: «QUESTO sì che è tempismo!» · Tock: «Accettabile.»',
  'Nib: "Still ticking!" · Tock: "Mostly ticking."': 'Nib: «Ticchetto ancora!» · Tock: «Più o meno.»',
  'Nib: "We can fix this with a bun!" · Tock: "Or six."': 'Nib: «Si risolve con un panino!» · Tock: «O con sei.»',
  'Tock: "Guard up — I mean it." · Nib: "I am guarding!"': 'Tock: «In guardia, dico sul serio.» · Nib: «Sono in guardia!»',
  'Tock: "Observe the enemy pattern." · Nib: "Observe my kick!"': 'Tock: «Osserva lo schema del nemico.» · Nib: «Osserva il mio calcio!»',
  'Tock: "Textbook cadence." · Nib: "Did you see that?!"': 'Tock: «Cadenza da manuale.» · Nib: «Hai visto?!»',
  'PAUSED': 'IN PAUSA', 'Take a breath': 'Prendi fiato', 'Resume': 'Riprendi', 'CLOCKSTAR RESTORED': 'LA CLOCKSTAR SPLENDE', 'Level': 'Livello', 'Battles won': 'Battaglie vinte',
  'Bosses': 'Boss', 'LINK hits': 'Colpi LINK', 'Clockstar cogs': 'Ingranaggi Clockstar', 'Nib and Tock under the Clockstar': 'Nib e Tock sotto la Clockstar',
  'The Night Emperor was only a lonely old clock that had forgotten how to chime. The twins wound it up, and it rang midnight for the first time in a hundred years.':
    'Il Night Emperor era solo un vecchio orologio solitario che aveva dimenticato come suonare. I gemelli lo ricaricarono, e batté la mezzanotte per la prima volta in cent\'anni.',
  'Back at the workshop, Tock filed the letter under "solved". Nib had already found another one in the gearbox.':
    'Tornati in bottega, Tock archiviò la lettera sotto «risolto». Nib ne aveva già trovata un\'altra tra gli ingranaggi.',
  'TWINSPARK SAGA · design, code, Blender models and original score made for this game · thank you for playing':
    'TWINSPARK SAGA · progetto, codice, modelli Blender e musica originale creati per questo gioco · grazie per aver giocato',
  'Ending': 'Finale', 'STORY': 'STORIA', 'hop or kick': 'salto o calcio', 'pull': 'tiro', 'PERFECT GUARD!': 'GUARDIA PERFETTA!',
  'QUEST COMPLETE - ONE MORE LETTER': 'MISSIONE COMPLETATA - UN\'ALTRA LETTERA'
};
for (const k of KEEP) if (!(k in P)) P[k] = k;
export const IT_PHRASES: Record<string, string> = P;

const N = '([0-9]+)';
const X = '(.+?)';
export const IT_PATTERNS: [string, string][] = [
  [`${N} COINS`, '$1 MONETE'], [`${N} ENEMIES · ${N} LEFT`, '$1 NEMICI · $2 RIMASTI'], [`LINK ${N}/10`, 'LINK $1/10'], [`SPARK ${N}/100`, 'SCINTILLA $1/100'],
  [`Lv${N} ${N}/${N} HP`, 'Liv$1 $2/$3 PS'], [`SHIELD ${N}`, 'SCUDO $1'], [`Items: ${N} · Coins: ${N}`, 'Oggetti: $1 · Monete: $2'], [`Items: ${N}`, 'Oggetti: $1'],
  [`Items: ${N} · Time ${X}`, 'Oggetti: $1 · Tempo $2'], [`COMPLETION ${N}%`, 'COMPLETAMENTO $1%'], [`FIELD ENCYCLOPEDIA ${N}/${N}`, 'ENCICLOPEDIA $1/$2'],
  [`Bosses defeated: ${N} · Wins: ${N}`, 'Boss sconfitti: $1 · Vittorie: $2'], ['· equipped: ([0-9]+)/([0-9]+)', '· equipaggiati: $1/$2'],
  [`${N} left — ${X}`, 'ne restano $1 — $2'], [`${N} LINK · RANK ${X} — ${X}`, '$1 LINK · RANGO $2 — $3'], [`${N} LINK — ${X}`, '$1 LINK — $2'],
  [`TARGET: ${X}`, 'BERSAGLIO: $1'], [`Leader: ${X}`, 'Capofila: $1'], [`▶ ${X}`, '▶ $1'], [`○ ${X}`, '○ $1'], [`● ${X}`, '● $1'], [`✓ ${X}`, '✓ $1'],
  [`WK ${X} · RS ${X}`, 'DEB $1 · RES $2'], [`WK ${X}`, 'DEB $1'], [`RS ${X}`, 'RES $1'], [`WEAK ${X}`, 'DEBOLE $1'], [`RESIST ${X}`, 'RESISTE $1'],
  
  [`${X} blocks the way!`, '$1 sbarra la strada!'], [`${X} and ${X} block the way!`, '$1 e $2 sbarrano la strada!'], [`${X} defeated! \\+${N} XP`, '$1 sconfitto! +$2 PE'],
  [`${X} uses ${X}! ${X}`, '$1 usa $2! $3'], 
  [`(NIB|TOCK|Nib|Tock)'s turn\\. Choose an action\\.`, 'Tocca a $1. Scegli un\'azione.'], [`${X} takes the lead!`, '$1 prende la guida!'], [`${X}'s Spring Hop!`, 'Balzo a molla di $1!'],
  [`${X} dealt ${N} damage to ${X}!${X}`, '$1 infligge $2 danni a $3!$4'], [`${X} dealt ${N} damage to ${X}!`, '$1 infligge $2 danni a $3!'],
  [`${X} struck ${X}'s shield for ${N}!`, '$1 colpisce lo scudo di $2 per $3!'], [`${X} hit all enemies for ${N} total!`, '$1 colpisce tutti i nemici per $2 in totale!'],
  [`${X}! ${X} — press ${X}`, '$1! $2 — premi $3'], [`${X}! ${X} — hold & release ${X}`, '$1! $2 — tieni e rilascia $3'],
  [`${X} mends ${X} for \\+${N} HP!`, '$1 cura $2 di +$3 PS!'], [`${X} is stunned and loses its turn!`, '$1 è stordito e perde il turno!'],
  [`${X} is overcome by ${X}!${X}`, '$1 subisce $2!$3'], [`${X} is overcome by ${X}!`, '$1 subisce $2!'],
  [`${X} hit ${X}! -${N} HP${X}`, '$1 colpisce $2! -$3 PS$4'], [`${X} hit ${X}! -${N} HP`, '$1 colpisce $2! -$3 PS'], [` Stole ${N} coins!`, ' Ha rubato $1 monete!'],
  [`${X} \\(ENRAGED\\)`, '$1 (INFURIATO)'], [`${X} \\[ENRAGED\\]`, '$1 [INFURIATO]'], [`${X} ENRAGED!`, '$1 INFURIATO!'],
  [`${X}Countered ${X} for ${N}!${X}`, '$1Respinto $2 per $3!$4'], [`${X}Countered ${X} for ${N}!`, '$1Respinto $2 per $3!'],
  [`${X} countered ${X} for ${N}!`, '$1 respinge $2 per $3!'], [`LINK GUARD! Countered ${X} for ${N}!${X}`, 'GUARDIA LINK! Respinto $1 per $2!$3'],
  ['PERFECT GUARD! ', 'GUARDIA PERFETTA! '], ['DODGE! ', 'SCHIVATA! '], [`\\(${N} absorbed by shield\\)`, '($1 assorbiti dallo scudo)'],
  [`${X} reached RANK ${X}!`, '$1 raggiunge il RANGO $2!'], [`RANK ${X}!`, 'RANGO $1!'], [`${X} · RANK ${X}`, '$1 · RANGO $2'], [`Recovered ${N} coins!`, 'Recuperate $1 monete!'],
  [`${X}! Press ${X}`, '$1! Premi $2'], [`${X}! Hold & release ${X}`, '$1! Tieni e rilascia $2'], [`Hold ${X}… release in the window!`, 'Tieni $1… rilascia nella finestra!'],
  [`Wrong button! Press ${X}\\.`, 'Tasto sbagliato! Premi $1.'], [`LEVEL UP! ${X}'s ${X} increased\\.`, 'LIVELLO SU! $2 di $1 aumentata.'],
  [`A: ${X}`, 'A: $1'], [`B: ${X}`, 'B: $1'], 
  [`ACHIEVEMENT UNLOCKED · ${X}`, 'TRAGUARDO SBLOCCATO · $1'], [`QUEST COMPLETE - ${X}`, 'MISSIONE COMPLETATA - $1'], [`Bought ${X}!`, 'Comprato: $1!'], [`Found a ${X}!`, 'Trovato: $1!'],
  [`Clockstar Cog ${N}/${N}! ${X} complete — bonus \\+${N} coins!`, 'Ingranaggio Clockstar $1/$2! $3 completata — bonus +$4 monete!'],
  [`Clockstar Cog ${N}/${N}! \\+${N} coins`, 'Ingranaggio Clockstar $1/$2! +$3 monete'], [`Spark cache smashed! \\+${N} coins`, 'Cassa di scintille aperta! +$1 monete'],
  [`Twin Lock released! \\+${N} coins`, 'Lucchetto gemello aperto! +$1 monete'], [`The way is sealed! Defeat ${X} to break the seal\\.`, 'La strada è sigillata! Sconfiggi $1 per spezzare il sigillo.'],
  [`Minigame cleared! \\+${N} coins, \\+${N} LINK`, 'Minigioco superato! +$1 monete, +$2 LINK'], [`Practice round: \\+${N} coins`, 'Allenamento: +$1 monete'],
  [`(RUN CLEAR!|RUN OVER) · score ${N}`, '$1 · punti $2'], ['RUN CLEAR!', 'PARTITA VINTA!'], ['RUN OVER', 'PARTITA FINITA'], [`DAILY COMPLETE · score ${N}`, 'SFIDA DEL GIORNO FINITA · punti $1'],
  [`Daily seed ${X} · best ${N}`, 'Seme del giorno $1 · record $2'], [`${X}: "You already helped me\\. Thank you!"`, '$1: «Mi hai già aiutato. Grazie!»'],
  [`Defeat ${N} ${X} enemies`, 'Sconfiggi $1 nemici $2'], [`${X} DUAL ${X}`, '$1 DOPPIO $2'], [`! ${X}  \\[${X}\\]`, '! $1  [$2]'], [`! ${X}`, '! $1'],
  [`${N}/${N}`, '$1/$2'], [`${X}: "${X}"`, '$1: «$2»'],
  // generic splitters last: each part is translated on its own
  [`${X} · ×${X}`, '$1 · ×$2'], [`${X}: ${X} — ${X}`, '$1: $2 — $3'], [`${X} → ${X}`, '$1 → $2'], [`${X}: ${X}! ${X}`, '$1: $2! $3'],
  [`${X} · ${X}`, '$1 · $2'], [`${X}, ${X}`, '$1, $2'], [`${X} and ${X}`, '$1 e $2'], [`${X}: ${X}!`, '$1: $2!'], ['(.+?!) (.+)', '$1 $2'], [`${X} ${X}/${X}`, '$1 $2/$3']
];

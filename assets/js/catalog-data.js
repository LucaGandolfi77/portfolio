(function (root) {
  'use strict';

  const categoryByBadge = {
    AI: 'ai', 'AI Tool': 'ai', 'AI / AR': 'computer-vision', AR: 'computer-vision',
    'Camera / Tools': 'computer-vision', 'Audio / Streaming': 'audio', 'Audio / Tool': 'audio',
    Crypto: 'engineering', Data: 'data', Math: 'engineering', Sim: 'simulation',
    Utility: 'tools', 'Utility / iOS': 'tools', Game: 'games', Emu: 'games', Quiz: 'games',
    Creative: 'creative', Music: 'audio', Accessibility: 'accessibility', Tool: 'tools',
    'Health / Tool': 'tools', Health: 'tools'
  };

  const baseProjects = (typeof PROJECTS_DATA === 'undefined' ? [] : PROJECTS_DATA).map((project) => ({
    ...project,
    type: 'project',
    category: categoryByBadge[project.badge] || 'engineering',
    technologies: [project.badge || 'JavaScript', 'HTML', 'CSS'],
    featured: ['tiny-local-ai', 'p2p-walkie-talkie', 'daisy-field', 'book-writer', 'qr-studio', 'atlas', 'vision-lab', 'text-lab', 'les-miserables-film', 'la-corona-e-la-testa', 'la-corona-e-la-testa-v2'].includes(project.id),
    requirements: /camera|face|ar|tracker|kinect/i.test(`${project.title} ${project.description}`) ? ['camera'] : [],
    status: 'live'
  }));

  const projectExtras = [
    ['beer', 'Beer Explorer', 'A playful browser experiment about beers and tasting notes.', 'projects/beer/index.html', '🍺', 'creative', ['Creative']],
    ['due-lumi', 'I Due Lumi App', 'A compact pixel adventure with story, combat, and exploration.', 'projects/due-lumi/index.html', '☼', 'games', ['RPG', 'Canvas']],
    ['engineer-quiz', 'Engineer Quiz', 'A technical quiz for curious builders.', 'projects/quizzes/engineer_quiz.html', '?', 'quiz', ['Quiz']],
    ['luca-quiz', 'Luca Quiz', 'A personal interactive quiz.', 'projects/quizzes/luca_quiz.html', '?', 'quiz', ['Quiz']],
    ['quiz-01', 'Quiz 01', 'Short general knowledge quiz.', 'projects/quizzes/quiz01.html', '?', 'quiz', ['Quiz']],
    ['quiz-02', 'Quiz 02', 'Another quick browser quiz.', 'projects/quizzes/quiz02.html', '?', 'quiz', ['Quiz']],
    ['fast-food-quiz', 'Fast Food Quiz', 'Test your fast-food knowledge.', 'projects/quizzes/quiz_fastfood.html', '🍔', 'quiz', ['Quiz']],
    ['taylor-swift-quiz', 'Taylor Swift Quiz', 'A themed music knowledge quiz.', 'projects/quizzes/taylor_swift_quiz.html', '♪', 'quiz', ['Quiz', 'Music']],
    ['milanese-quiz', 'Quiz Milanese', 'Che tipo di milanese sei? Risultato in una card condivisibile (PNG, Web Share, copia).', 'projects/quizzes/milanese_quiz.html', '🍝', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['toothpaste-quiz', 'Quiz Dentifricio', 'Che dentifricio sei? Una domanda che nessuno si era mai posto. Risultato condivisibile.', 'projects/quizzes/toothpaste_quiz.html', '🦷', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['quiz-lab', 'Quiz Lab', 'La sezione Quiz del portfolio: 18 quiz con risultati in card condivisibili.', 'projects/quiz-lab/index.html', '🧪', 'quiz', ['Quiz', 'Hub', 'Share']],
    ['pasta-quiz', 'Quiz Pasta', 'Che pasta sei? 6 domande, 4 formati. Card condivisibile.', 'projects/quizzes/pasta_quiz.html', '🍝', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['gabbiano-quiz', 'Quiz Gabbiano', 'Quale gabbiano di Milano sei? Uno di loro sei tu. (Sì, anche tu.)', 'projects/quizzes/gabbiano_quiz.html', '🕊️', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['cinghiale-quiz', 'Quiz Cinghiale', 'Che cinghiale della bassa sei? La leggenda parmense ha bisogno di te.', 'projects/quizzes/cinghiale_quiz.html', '🐗', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['notifica-quiz', 'Quiz Notifica', 'Che suono di notifica sei? Il tuo telefono suona. Ma tu, che suono sei?', 'projects/quizzes/notifica_quiz.html', '🔔', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['phonetic-transcriber', 'Phonetic Transcriber App', 'Ascolta suoni inventati o incomprensibili e li trascrive in chiave fonetica, IPA approssimato e stima della lingua più simile. Whisper gira interamente nel browser.', 'projects/phonetic-transcriber/index.html', '🔤', 'audio', ['AI', 'Audio', 'Whisper']],
    ['neural-vision', 'Neural Vision App', 'Scrivi una cifra: una vera CNN MNIST esegue il forward pass nel browser (TensorFlow.js) e tu la vedi pensare in 3D (Three.js) con attivazioni, sinapsi e softmax. Fallback: training in-browser.', 'projects/neural-vision/index.html', '🧠', 'ai', ['AI', 'WebGL', 'TensorFlow']],
    ['neural-style-transfer', 'Neural Style Studio', 'Studio di style transfer in tempo reale: anteprima GPU in shader, rendering neurale ONNX on-device, camera live, mix di stili e pennello maschera.', 'projects/neural-style-transfer/index.html', '🎨', 'ai', ['AI', 'Art', 'Transfer', 'WebGPU']],
    ['audio-neural-analysis', 'Audio Neural Analysis App', 'Microfono + FFT + Tiny CNN: classifica genere musicale (rock/classical/jazz/elettronico) e visualizza la "corona neurale" delle confidence.', 'projects/audio-neural-analysis/index.html', '🎧', 'audio', ['AI', 'Audio', 'Neural', 'WebGL']],
    ['ikea-quiz', 'Quiz IKEA', 'Quale mob IKEA sei? Billy, KALLAX, POÄNG o LACK: il tuo destino è in un catalogo.', 'projects/quizzes/ikea_quiz.html', '📦', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['collega-quiz', 'Quiz Collega', 'Che collega d\'ufficio sei? La giungla aziendale ti sta guardando.', 'projects/quizzes/collega_quiz.html', '💼', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['treno-quiz', 'Quiz Treno', 'Quale posto in treno sei? Il treno è la metafora della vita.', 'projects/quizzes/treno_quiz.html', '🚆', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['scusa-quiz', 'Quiz Scusa', 'Che tipo di scusa sei? Tutti ne abbiamo una. Qual è la tua?', 'projects/quizzes/scusa_quiz.html', '📵', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['gelato-quiz', 'Quiz Gelato', 'Che gelato sei? Il gelato è serio. Scopri il tuo gusto interiore.', 'projects/quizzes/gelato_quiz.html', '🍦', 'quiz', ['Quiz', 'Share', 'iPhone']],
    ['iq-quiz', 'Test di Intelligenza', 'Matrici di Raven, sequenze, analogie e logica. Timer da 12 minuti, QI stimato e card con la gaussiana.', 'projects/quizzes/iq_quiz.html', '🧠', 'quiz', ['IQ', 'Timer', 'Share', 'iPhone']],
    ['bar-slot', 'Giro dei Bar Slot', 'Slot machine a frutta con 5 rulli, free spins, bonus e tour mode con sciame di ciclisti.', 'projects/slot-machine/index.html', '🎰', 'games', ['Slot', 'Audio', 'Canvas']],
    ['rave', 'RAVE App', 'Live camera visuals, shaders, voice controls, and recording.', 'projects/rave/index.html', '✦', 'creative', ['WebGL', 'Camera']],
    ['shhh-reader', 'Shhh Reader App', 'A focused reading interface designed for calm browsing.', 'projects/shhh-reader/index.html', '◌', 'accessibility', ['Reader', 'PWA']],
    ['text-image-researcher', 'Text Image Researcher', 'Explore and analyze text inside images.', 'projects/text-image-researcher/index.html', '▤', 'ai', ['AI', 'Images']],
    ['vola', 'Vola! 3D', 'Camera-controlled 3D flying PWA.', 'projects/vola-pwa/index.html', '✈', 'computer-vision', ['3D', 'Camera', 'PWA']],
    ['flashcards-studio', 'Flashcards Studio', 'Offline spaced-repetition flashcards with SM-2 algorithm, zero server.', 'projects/flashcards-studio/index.html', '🗂️', 'tools', ['PWA', 'Offline']],
    ['focus-lens-privacy-dashboard', 'Focus Lens — Privacy Dashboard', 'Privacy dashboard for controlling data, microphone, notifications, and cookies.', 'projects/focus-lens-privacy-dashboard/index.html', '🔒', 'tools', ['Privacy', 'PWA']],
    ['hourly-wellness-widget', 'Hourly Wellness', '60-second breathing break every hour to recharge focus and build daily streaks.', 'projects/hourly-wellness-widget/index.html', '🧘', 'tools', ['Health', 'PWA']],
    ['offline-editor-studio', 'Offline Editor Studio', 'Local code editor with themes, bookmarks, and file management, zero server.', 'projects/offline-editor-studio/index.html', '📝', 'tools', ['Editor', 'Offline']],
    ['offline-library', 'Offline Library', 'Local .txt/.md file reader with bookmarks, runs entirely offline with no server.', 'projects/offline-library/index.html', '📚', 'tools', ['Reader', 'Offline']],
    ['privacy-audit', 'Privacy Audit', 'Audits local cookies, IndexedDB, localStorage, and notifications with export.', 'projects/privacy-audit/index.html', '🔍', 'tools', ['Privacy', 'PWA']],
    ['puzzle-scale', 'Scale Puzzle', 'Neon pattern puzzle: memorize glowing paths, five modes, combo scoring, stars, XP, 200 scalable levels and offline PWA.', 'projects/puzzle-scale/index.html', '🧩', 'puzzle', ['Puzzle', 'PWA', 'Memory', 'EN/IT']],
    ['silent-journal', 'Silent Journal', 'Private journal with AES-256 local encryption, no server, no account needed.', 'projects/silent-journal/index.html', '📓', 'tools', ['Privacy', 'Offline']],
    ['silent-voice-reader', 'Silent Voice Reader', 'Silent vocal reading tool with local voice synthesis, privacy-first approach.', 'projects/silent-voice-reader/index.html', '🗣️', 'accessibility', ['Accessibility', 'Privacy']],
    ['solar-system-tracker', 'Solar System Tracker 3D', 'Real-time 3D solar system with JPL orbital elements and Kepler\'s equation.', 'projects/solar-system-tracker/index.html', '🪐', 'simulation', ['3D', 'Space']],
    ['soundscape-studio', 'Soundscape Studio', 'Ambient sound generator with mixer, equalizer, timer, and offline presets.', 'projects/soundscape-studio/index.html', '🎧', 'audio', ['Audio', 'PWA', 'Offline']],
    ['verso-il-17', 'Verso il 17', 'Countdown diary for Monza Precision Team\'s world roller skating championship.', 'verso-il-17/index.html', '⛸️', 'story', ['Story', 'PWA']],
    ['countdown-to-san-dunen', 'Countdown to San Dunén', 'Goliardic countdown to October 9, San Donnino patron of Fidenza: 31 boxes with a unique ritual each, and an 8-stage bicycle route from Zheng to the Duomo.', 'projects/countdown-to-san-dunen/index.html', '🚲', 'story', ['Story', 'PWA', 'iPhone']],
    ['web-linux', 'WebLinux', 'Linux terminal emulator in the browser using v86 x86 WASM and xterm.js.', 'projects/web-linux/index.html', '🐧', 'tools', ['Linux', 'Terminal']],
    ['panettone-quiz', 'Quiz Panettone', 'Che panettone sei? Quiz condivisibile per scoprire il tuo panettone ideale.', 'projects/quizzes/panettone_quiz.html', '🧁', 'quiz', ['Quiz', 'Share', 'iPhone']]
,    ['audio-editor-pwa', 'Audio Editor PWA', 'Browser audio editor with offline support and local processing.', 'projects/audio-editor-pwa/index.html', '🎧', 'audio', ['Audio', 'PWA', 'Offline']],
    ['webgl-diagnostics', 'WebGL Diagnostics', 'Inspect browser graphics capabilities.', 'games/webgl-diagnostics/index.html', '▣', 'tools', ['WebGL', 'Diagnostics']],
    ['smile-detection', 'Smile Detection', 'On-device smile analysis with webcam, emotion metrics and a liquid-glass interface.', 'projects/smile_detection/index.html', '😊', 'computer-vision', ['Camera', 'AI', 'PWA', 'iPhone']]
  ].map(([id, title, description, href, icon, category, badges]) => ({
    id, title, description, href, icon, category, badges, technologies: badges,
    featured: false, status: 'live', type: 'project', requirements: badges.includes('Camera') ? ['camera'] : []
  }));

  const projects = baseProjects.concat(projectExtras);

  const games = [
    ['dietro-il-banco', 'Dietro il Banco', "Sei Nino, barman fermo dietro al bancone con la bottigliera alle spalle: tredici bottiglie, dal vermouth al gin, dallo spumante allo champagne. Versa a occhio tenendo premuto, mescola, shakera, filtra e servi 26 cocktail classici in cinque serate, a partire dall'Aperitivo italiano. PWA offline, italiano e inglese.", 'games/dietro-il-banco/', '🍸', 'simulation', ['Simulation', 'PWA', 'Offline', 'iPhone'], true],
    ['mani-doliva', "Mani d'Oliva", "Sei un portiere dai 15 ai 40 anni: leggi lo sguardo del rigorista, tuffati scorrendo il dito e para. Dopo ogni parata gira la slot dell'oliva per migliorare riflessi, allungo e lettura; sette fasi di carriera, dall'oratorio all'ultimo ballo, e ogni stagione una Nemesi. PWA offline, in italiano.", 'games/mani-doliva/', '🧤', 'action', ['Sport', 'PWA', 'Offline', 'iPhone'], true],
    ['baseball-pwa', "Diamond & Oval Poly '99", "3D low-poly Baseball & Cricket stadium PWA optimized for vertical iPhone: crush home runs, smash cricket sixes & fours, sprint bases or between wickets, dive under tags, unlock bats, day/dusk/night floodlights, offline PWA.", 'games/baseball-pwa/index.html', '⚾', 'arcade', ['3D', 'Sports', 'Cricket', 'PWA', 'Offline', 'iPhone'], true],
    ['brick-wilds', 'Brick-Wilds: Synth-Beast Chronicles', "Isometric 3D toy-block diorama action-adventure PWA: hunt modular Synth-Beasts with mid-air elemental weak-point combat, customize Hearth-Haven village plots & outfits, and play 2-player local co-op. 100% procedural Three.js offline PWA (EN/IT).", 'games/brick-wilds/', '🧱', 'arcade', ['3D', 'PWA', 'Three.js', '2P', 'Offline', 'iPhone'], true],
    ['after-dusk', 'After Dusk', "First-person 3D psychological thriller PWA: Emma is terrified of the dark shadows outside, but evening errands force her past the front door. Stay in pools of light, breathe through panic, and keep someone on the phone until 6:00 AM. Desktop & mobile PWA (EN/IT).", 'games/after-dusk/', '🌙', 'story', ['3D', 'PWA', 'Three.js', 'Story', 'Offline', 'iPhone'], true],
    ['bucio', 'BUCIO', "Sei un buco nero caduto su Portomarina, cittadina di mare italiana: divora gelati, motorini, ombrelloni, palazzi e i quattro rivali in 2 minuti. 7 ambientazioni (anche le nuove Colline del Vino e Base Lunare) con 114 modelli modellati in Blender e un backup procedurale, modalità Continente a eliminazione, minimappa, power-up. PWA installabile e offline.", 'games/bucio/', '🕳️', 'arcade', ['3D', 'PWA', 'Three.js', 'Blender', 'Offline', 'iPhone'], true],
    ['piano-fall', 'Piano Fall', "Pianoforte a note che cadono: 54 canzoni tra pop originali (synthwave, reggaeton, lo-fi, trap, K-pop, afrobeats, house), classica, popolari, Natale e jazz, ognuna con il suo accompagnamento di basso, accordi e batteria. Note lunghe da tenere, modalità Pratica che aspetta ogni nota, Ascolta, velocità 50-125%, nomi Do Re Mi, file MIDI (la melodia a te, il resto alla band) e tastiere MIDI vere. PWA offline.", 'games/piano-fall/', '🎹', 'audio', ['PWA', 'Music', 'MIDI', 'Offline', 'iPhone'], true],
    ['bar-blu', 'Bar Blu', "Sette notti in un bar di via Padova, a Milano: un romanzo da giocare. Servi caffè, ascolti, scegli. Dietro la tenda tre macchinette chiamate Fortuna, Prosperità e Lunga vita pagano l'affitto e rovinano Gigi; fuori nevica e Sor Ugo dorme sotto i portici. Scene modellate in Blender, sagome da teatro d'ombre, musica generata, cartoline a carboncino, quattro finali. PWA offline.", 'games/bar-blu/', '🍸', 'story', ['Story', 'PWA', 'Blender', 'Offline', 'iPhone'], true],
    ['ultimo-colore', 'Ultimo Colore', 'Ogni tramonto il mondo perde un colore. Atto I di un gioco di ruolo a mondo aperto: esplora in 3D la laguna a piedi e in barca, sorprendi i nemici che vedi sulla mappa e combatti a turni con schivata, parata e salto a tempo. Quattro compagni, due grandi nemici, ricordi da equipaggiare, scelte al campo e luoghi dipinti con Blender. Quattro difficoltà, anche senza riflessi. PWA offline, italiano e inglese.', 'games/ultimo-colore/', '🏮', 'story', ['RPG', 'Story', 'PWA', 'Offline', 'iPhone'], true],
    ['shake-me', 'Shake Me', 'Dietro il bancone del bar di Tobia prepari i 102 cocktail ufficiali IBA e 10 analcolici: bicchiere, ghiaccio, misurino da riempire col dito, shaker (anche scuotendo il telefono), mixing glass, pestello, guarnizione. Tobia giudica dosi e tecnica. 12 serate con tacche che spariscono, scuola, a memoria, sfida del giorno e ricettario. Per adulti, PWA offline, italiano e inglese.', 'games/shake-me/', '🍸', 'simulation', ['18+', 'Simulation', 'PWA', 'Offline', 'iPhone'], true],
    ['agente-zero', 'Agente Zero', 'Sei Agente Zero, numero 0 in maglia rossa e bianca: scorri il dito e fai canestro. Carriera di 36 missioni in sei posti (vento, canestro che si muove, difensori), 60 secondi, gara da tre, sfida Z-E-R-O, sfida del giorno e la modalità satirica 18+ Bomba Zero, dove dopo ogni canestro si beve un drink inventato e si tira ubriachi. Fisica del ferro, spogliatoio, medaglie, italiano e inglese. PWA offline.', 'games/agente-zero/', '🏀', 'action', ['18+', 'Sport', 'PWA', 'Offline', 'iPhone'], true],
    ['seba', 'Seba', 'Un barista da taschino da accudire: fa i turni al bancone, vola in 14 città tra rave e after, beve, fuma, combina figuracce e paga il conto il giorno dopo. Sei minigiochi (cocktail, consolle, pista, accendino nel vento, la strada di casa, figuracce), guardaroba, cartoline e medaglie. Disegnato in SVG, musica sintetizzata. Satira 18+, PWA offline.', 'games/seba/', '🍹', 'simulation', ['18+', 'Simulation', 'PWA', 'Offline', 'iPhone'], true],
    ['esposta', 'Esposta', 'Dalla camera oscura all\'agenzia digitale: impara fotografia, social media e marketing attraverso l\'archivio di Nonna Olga. 12 capitoli in 3 atti, 12 minigiochi veri, casi reali (Oreo, Taffo, Ferragni, Nike...), citazioni accademiche (Barthes, Sontag, Cialdini, Kotler, Ogilvy) e L\'Agenzia Infinita. PWA installabile.', 'games/esposta/index.html', '📸', 'educational', ['PWA', 'Story', 'Photography', 'iPhone'], true],
    ['tramonto', 'Sunset Compass', 'Scopri quando il sole scende sotto l\'orizzonte con GPS + bussola + camera AR. Countdown, compass mode, ostacoli tap, ghost tracker 12h, golden hour, blue hour. NOAA algorithm, PWA installabile.', 'games/tramonto/index.html', '🌅', 'tools', ['PWA', 'GPS', 'Compass', 'Camera', 'iPhone'], true],
    ['de-rerum-gatta', 'De Rerum Gatta', 'Un giardino segreto, una storia d\'amore tra una fisica e una poetessa, e l\'universo che fa le fusa. Impara matematica e fisica con 8 minigiochi veri (Fibonacci, Pitagora, Galileo, Newton, Schrödinger, Eratostene, Leopardi, Einstein), citazioni letterarie, erbario dei concetti, biblioteca dei versi e diario filosofico. PWA installabile e offline.', 'games/de-rerum-gatta/index.html', '🐈', 'story', ['PWA', 'Story', 'Math', 'Physics', 'Offline', 'iPhone'], true],
    ['zero-assoluto', 'Zero Assoluto', 'Duello a carte matematico: ogni carta è una funzione che porta la vita avversaria esattamente a zero (in negativo si viene bloccati!). Dalle sottrazioni ai limiti, integrali, esponenziali, logaritmi, fattoriali, numeri complessi e infinito — con schede-spiegazione in stile universitario. Scegli la vita da 0 a 10000, 5 boss con citazioni letterarie, deck building, duello 2P locale, diario filosofico esportabile. PWA offline.', 'games/zero-assoluto/index.html', '⚔️', 'story', ['PWA', 'Math', 'Cards', 'Offline', 'iPhone', '2P'], true],
    ['coverage-galaxy', 'Coverage Galaxy', 'PWA gamificata per imparare unit testing embedded aerospace: stub, coverage (statement/branch/MC/DC), triage, anomaly reporting. 9 pianeti con workflow a 13 step, simulazione deterministica, badge, progressione, glossario. React+TypeScript+Vite+Tailwind.', 'games/coverage-galaxy/site/index.html', '🛰️', 'educational', ['PWA', 'React', 'TypeScript', 'Testing', 'Offline'], true],
    ['wikithriving', 'WikiThriving', 'The Field Guide to Your Life — Duolingo della vita. 18 realms (Character, Learning, Math, Money, Health, Communication, Work, World, Practical, Purpose + Art, Science, Psychology, Music, Film, Design, Literature, Travel), 325+ lessons, 195 quotes, 180+ countries, 32 books, 25 poems, math trainers, calculators, progressione gamificata. PWA offline.', 'games/wikithriving/site/index.html', '📖', 'educational', ['PWA', 'Offline', 'Life Skills', 'iPhone'], true],
    ['quotesmith', 'QuoteSmith', 'Bilingual quote quiz with 1000+ quotes across 22 categories (film, books, science, poetry, love...), fully offline.', 'games/quotesmith/', 'Q', 'quiz', ['Offline', 'PWA', 'iPhone'], true],
    ['kalaazu', 'Kalaazu', 'The next generation of DO private servers — 0% Java, 100% JavaScript. Mine, fight, and gate-crash in your browser.', 'games/kalaazu/', '🚀', 'arcade', ['Canvas', 'iPhone', 'Offline', 'Save'], true],
    ['arrowmatic', 'Arrowmatic', "Roguelite all'Archero: spari solo da fermo, draft di potenziamenti, boss comici e modalità AUTO che farma da sola.", 'games/arrowmatic/index.html', '🏹', 'arcade', ['Touch', 'iPhone', 'Offline', 'Roguelite'], true],
    ['csi-fidenza-dlc01', 'CSI:Fidenza · Summer Christmas DLC', "Whodunit cooperativo a 9 giocatori per la Cena del Natale Estivo: dossier segreti, indizi nascosti in casa reale e accusa finale in 4 indovinate.", 'games/csi-fidenza-christmas-dlc/index.html', '🕯️', 'party', ['Party', 'Co-op', 'iPhone', 'Offline'], true],
    ['csi-fidenza-dlc02', 'CSI:Fidenza dlc 02', "Whodunit single-player con caso hardcoded: scegli il personaggio, parla con gli altri (chi sei determina chi si fida di te), raccogli indizi e condividi SOLO le informazioni vere — un indizio falso manda la squadra fuori strada.", 'games/csi-fidenza-christmas-dlc-02/index.html', '🕯️', 'party', ['Single-player', 'Story', 'iPhone', 'Offline'], true],
    ['csi-milano', 'CSI: Milano', 'Orazio Caino, il detective dai capelli rossi, risolve i casi più assurdi di Milano. Dal gatto di Brera all\'arancia-killer. Touch-only.', 'games/csi-milano/', '🕵️', 'story', ['PixiJS', 'GSAP', 'iPhone', 'Offline'], true],
    ['csi-fidenza', 'CSI: Fidenza', 'Stessa squadra di CSI: Milano, trasferita in provincia di Parma: dalla balena dello Stirone alla testa di San Donnino.', 'games/csi-fidenza/', '🕵️‍♂️', 'story', ['PixiJS', 'GSAP', 'iPhone', 'Offline'], true],
    ['sinibbio', 'SINIBBIO AR', 'Mostri sul tavolo con la fotocamera: inclina il telefono e restano lì. Sconfiggili ripetendo le parole al microfono, schiaccia i patagarrri e affronta il SINIBBIO REALE a due parole.', 'games/sinibbio/', '👾', 'arcade', ['AR', 'Camera', 'Mic', 'Canvas', 'iPhone'], true],
    ['math-duel', 'Math Duel', 'Timed arithmetic with an AI rival, four operations, combo streaks and three modes.', 'games/math-duel/index.html', '∑', 'puzzle', ['AI', 'Speed', 'PWA'], false],
    ['watermelon-classic', 'Watermelon Classic', 'Classic fruit-slicing arcade game, offline-ready.', 'games/watermelon-classic/index.html', '🍉', 'arcade', ['Retro', 'Touch'], false],
    ['watermelon-fall', 'Watermelon Fall', 'Catch and slice falling fruit in this fast offline arcade game.', 'games/watermelon-fall/index.html', '🍉', 'arcade', ['Retro', 'Touch'], false],
    ['card-collector', 'Card Collector', 'Collect, upgrade, and battle with rare cards.', 'games/cards/index.html', '🎴', 'cards', ['Cards'], false],
    ['uno-online', 'UNO Online', 'Host a room and play classic UNO with friends in real time.', 'games/uno/index.html', '🎴', 'multiplayer', ['Multiplayer', 'Cards'], false],
    ['drinking-game', 'Drinking Game', 'A simple party game with custom rules and prompts.', 'games/drinking-game/index.html', '🥂', 'party', ['Party'], false],
    ['briscola', 'Briscola Bluetooth', 'Play the classic Italian card game with a nearby friend.', 'games/briscola/index.html', '🃏', 'cards', ['Bluetooth', 'Cards'], false],
    ['scopa', 'Scopa P2P', 'Classic Italian card game Scopa in the browser.', 'games/scopa/index.html', '🧹', 'cards', ['P2P', 'Cards'], false],
    ['guess-who', 'Guess Who P2P', 'Ask questions and find the secret character.', 'games/guess-who/index.html', '🕵️', 'multiplayer', ['P2P', 'Board'], false],
    ['shogi', 'Shogi', 'Modern Japanese chess: full rules, search AI, kifu, clocks and daily puzzles.', 'games/shogi/index.html', '将', 'strategy', ['AI', 'Board', 'PWA'], false],
    ['italy-flight-sim', 'Italy Flight Sim', 'Fly a compact, stylised Italy in 11 aircraft and starships. Free flight and point-to-point missions with real landings. Offline mobile PWA.', 'games/italy-flight-sim/index.html', '🇮🇹', 'simulation', ['Simulation', 'Maps', 'PWA', 'iPhone'], false],
    ['italy-glight-sim', 'Italy Glight Sim', 'Isometric 2.5D flight simulator: fly a tilted Italy in 11 aircraft and starships, with free flight and landing missions. Offline mobile PWA.', 'games/italy-glight-sim/index.html', '🗺️', 'simulation', ['Simulation', '2.5D', 'Maps', 'PWA', 'iPhone'], false],
    ['italy-2d-flight-sim', 'Italy 2D Flight Sim', 'Side-view 2D flight simulator: fly across an Italian skyline in 11 aircraft and starships, with free flight and landing missions. Offline mobile PWA.', 'games/italy-2d-flight-sim/index.html', '🛫', 'simulation', ['Simulation', '2D', 'Maps', 'PWA', 'iPhone'], false],
    ['italy-3d-flight-sim', 'Italy 3D Flight Sim', 'Large 3D simulator with real SRTM terrain, Sentinel-2 satellite imagery, OSM buildings, lakes, rivers, cities and airports over Italy. 11 aircraft, cockpit views, missions and AI traffic.', 'games/italy-3d-flight-sim/index.html', '🛩️', 'simulation', ['Simulation', '3D', 'Real Data', 'Maps', 'PWA', 'iPhone'], true],
    ['sky-ace', 'Sky Ace', 'Side-scrolling aerial combat.', 'games/plane/index.html', '✈️', 'arcade', ['Arcade'], false],
    ['aviator', 'Aviator Pro', 'Cash-out timing with missions, survival mode and escalating rounds. Offline PWA.', 'games/aviator/index.html', '🛩️', 'arcade', ['Arcade'], false],
    ['shotmind', 'Shotmind', 'A drinking-word deduction game: six guesses, one hidden word.', 'games/shotmind/index.html', '+', 'arcade', ['Arcade', 'PWA'], false],
    ['cdd', 'CDD', 'A fast pseudo-3D endless runner with combos, coins and power-ups.', 'games/cdd/index.html', '⛩️', 'arcade', ['Runner', 'Arcade'], false],
    ['brawl-stars', 'Brawl Stars Map', 'Action arena and map experiment.', 'games/brawl-stars/index.html', '★', 'arcade', ['Action'], false],
    ['tower-defense', 'Tower Defense', 'Five modes, seven towers and endless waves in an offline-ready strategy PWA.', 'games/tower-defense/index.html', '🛡️', 'strategy', ['Strategy', 'PWA', 'Offline'], false],
    ['forza4', 'Forza 4', 'Connect four pieces before your opponent.', 'games/forza4/index.html', '4', 'strategy', ['Board'], false],
    ['snake', 'Snake', 'Classic arcade snake with increasing speed.', 'games/snake/index.html', '●', 'arcade', ['Retro'], false],
    ['rpg', 'RPG Adventure', 'A browser role-playing game with exploration and combat.', 'games/rpg/index.html', '⚔', 'story', ['RPG'], false],
    ['rpg-game', 'RPG Adventure: Realm Quest', 'Mobile-first action RPG PWA: three zones, combo combat, four skills, loot and equipment, quests, shops, save system, EN/IT and liquid-glass UI.', 'games/rpg-game/index.html', '🗡️', 'story', ['RPG','PWA','Mobile','Offline'], false],
    ['air-hockey', 'Air Hockey', 'Full-screen touch air hockey for two players.', 'games/mobile-air-hockey/index.html', '🏒', 'multiplayer', ['Touch', 'Multiplayer'], false],
    ['memory', 'Memory', 'Match pairs and keep your move count low.', 'games/memory/index.html', '◎', 'puzzle', ['Puzzle'], false],
    ['slot-collect', 'Slot Collect', 'Symbol collection with set goals, reel upgrades, three modes and persistent progress.', 'games/slot-collect/index.html', '🎰', 'arcade', ['Cards'], false],
    ['geometry-dash', 'Geometry Dash', 'Jump, time, and survive the moving course.', 'games/geom_dash/index.html', '◇', 'arcade', ['Timing'], false],
    ['space-invaders', 'Space Invaders', 'Retro arcade defense against descending enemies.', 'games/space-invaders/index.html', '▦', 'arcade', ['Retro'], false],
    ['space-universe', 'Space Universe', 'Explore a small universe in the browser.', 'games/space-universe/index.html', '✦', 'simulation', ['Space'], false],
    ['blackhole-orbit', 'BlackHoleOrbit', 'MMO spaziale attorno a un buco nero: gravità reale, mining, boss e Frattura. Touch + desktop.', 'games/blackhole-orbit/index.html', '🕳️', 'simulation', ['Space', 'Touch', 'RPG'], false],
    ['tetris', 'Tetris', 'Fit falling pieces and clear lines.', 'games/tetris/index.html', '▦', 'puzzle', ['Retro'], false],
    ['poker', 'Poker', 'Classic poker hands and table play.', 'games/poker/index.html', '♠', 'cards', ['Cards'], false],
    ['blackjack', 'Blackjack', 'Play blackjack against the house.', 'games/blackjack/index.html', '21', 'cards', ['Cards'], false],
    ['chess', 'Chess', 'A classic board for focused strategy.', 'games/chess/index.html', '♞', 'strategy', ['Board'], false],
    ['card-games', 'Card Games Collection', 'A collection of card games with an optional local host.', 'games/card-games/public/index.html', '🂠', 'cards', ['Cards', 'Optional server'], false],
    ['dama', 'Dama', 'Italian draughts board game.', 'games/dama/index.html', '◈', 'strategy', ['Board'], false],
    ['backgammon', 'Backgammon', 'Classic race and capture board game.', 'games/backgammon/index.html', '◌', 'strategy', ['Board'], false],
    ['goose', 'Game of the Goose', 'A light classic board game.', 'games/goose/index.html', '◉', 'strategy', ['Board'], false],
    ['flappy-bird', 'Flappy Bird', 'Navigate the gaps and chase a high score.', 'games/flappy-bird/index.html', '🐦', 'arcade', ['Retro'], false],
    ['wikipedia', 'Wikipedia Game', 'A quiz whose difficulty grows with each article’s fame, from iconic to obscure.', 'games/wikipedia/index.html', 'W', 'quiz', ['Knowledge', 'Quiz'], false],
    ['pixel-runner', 'Pixel Runner', 'Five stages, four bosses, four modes, six power-ups, daily challenge, stage select, local leaderboard and liquid-glass UI. Offline mobile PWA.', 'games/pixel-runner/index.html', '▸', 'arcade', ['Retro','PWA','Mobile'], false],
    ['tamagotchi', 'Tamagotchi', 'Care for a small digital companion.', 'games/tamagotchi/index.html', '♥', 'simulation', ['Casual'], false],
    ['coloring-book', 'Coloring Book', 'Relax and color figures in the browser.', 'games/coloring_book/index.html', '✎', 'creative', ['Canvas'], false],
    ['quantum-tictactoe', 'Quantum Tic-Tac-Toe', 'Play with superposition and entanglement.', 'games/quantum-tictactoe/index.html', '⚛', 'strategy', ['Quantum'], false],
    ['quantum-forge', 'QUANTUM FORGE', 'Impara la fisica delle particelle giocando: combina quark (u/d/s) con cariche frazionarie +2/3 e −1/3 per forgiare protoni, neutroni, iperoni e mesoni (confinamento, carica conservata); costruisci nuclei (elio-4, carbonio-12) e atomi neutri con i gusci elettronici; fondi 4 protoni in elio con E=mc². Capitoli sul Modello Standard (fermioni, bosoni, le 4 forze: fotone, gluoni, W/Z, gravitone) e sul Bosone di Higgs col campo che dà la massa (125 GeV, scoperta CERN 2012). Pulsante ⏭️ per saltare i minigiochi e seguire solo la storia. Quiz finale a 9 domande, ricettario quantistico, ottimizzato per iPhone.', 'games/quantum-forge/index.html', '⚛️', 'puzzle', ['Physics', 'Story', 'iPhone'], true],
    ['tokyo', 'Tokyo Dice', 'Banking dice duel with AI rival, missions, streaks and three modes. Offline PWA.', 'games/tokyo/index.html', '🎲', 'party', ['Dice'], false],
    ['pinball', 'Space Cadet Pinball (Classic)', 'Original portfolio page for the classic pinball demo.', 'games/pinball-classic/index.html', '🚀', 'arcade', ['Retro'], false],
    ['clash-royale', 'Royale Battle', 'Deploy troops and destroy enemy towers.', 'games/clash-royale/index.html', '♛', 'strategy', ['Strategy'], false],
    ['court-clash', 'Court Clash', 'Scommetti crediti virtuali su quick match NBA, guadagna XP e livelli, crea una formazione da 5 carte, vinci bauli, sali di arena e completa missioni. 300 carte, PWA offline.', 'games/court-clash/index.html', '🏀', 'cards', ['Cards', 'Betting', 'PWA'], true],
    ['pokedex', 'Pokédex (Classic)', 'Original portfolio page for the searchable Pokédex.', 'games/pokedex-classic/index.html', '●', 'quiz', ['Database'], false],
    ['pokemon', 'Pokémon Adventure (Classic)', 'Original portfolio page for the Pokémon adventure.', 'games/pokemon-classic/index.html', '⚡', 'story', ['Adventure'], false],
    ['yatzee', 'Yatzee', 'Classic dice game for local players.', 'games/yatzee/index.html', '🎲', 'party', ['Dice'], false],
    ['yatzee-solo', 'Yatzee Solo', 'Challenge a browser opponent in a classic dice game.', 'games/yatzee-solo/index.html', '🤖', 'strategy', ['AI', 'Dice'], false],
    ['orlog', 'Orlog', 'Viking dice duel from Assassin\'s Creed Valhalla. Roll dice, invoke God Favors, crush your enemy.', 'games/orlog/index.html', '⚔️', 'strategy', ['Dice', 'Strategy', 'iPhone'], true],
    ['taboo', 'Taboo', 'Describe the word without using the forbidden ones.', 'games/taboo/index.html', '🚫', 'party', ['Party'], false],
    ['visual-novels', 'Visual Novels', 'Interactive stories and adventures.', 'games/visual-novels/index.html', '📖', 'story', ['Story'], false],
    ['bros-karamazov', 'I Fratelli Karamazov', 'Visual novel interattiva sul capolavoro di Dostoevskij: scelte, sottotrame e molteplici percorsi.', 'pages/content/karamazov.html', '🕯️', 'story', ['Story', 'Italiano'], false],
    ['neon-kart', 'Neon Kart', 'Fast iPhone-ready PWA racer: 12 karts, 9 tracks, 4 modes, AI rivals, drift with mini-turbo, nitro, power-ups, ghosts, unlocks and liquid-glass UI.', 'games/kart/index.html', '🏎', 'arcade', ['Racing','PWA','Mobile','Offline'], false],
    ['battleship', 'Battleship Commander', 'Command your fleet and find the enemy.', 'games/battleship/index.html', '🚢', 'strategy', ['Board'], false],
    ['warship', 'Warship Commander', 'First-person naval action in the browser.', 'games/warship/index.html', '⚓', 'arcade', ['Action'], false],
    ['battlelands', 'Battlelands Royale 3D', 'Survive and eliminate opponents in a 3D arena.', 'games/battlelands-royale/index.html', '🪖', 'arcade', ['3D', 'Action'], false],
    ['arena-royale-2', 'Arena Royale 2', 'Twin-stick 3D battle royale: loot 12 weapons, outlast the storm and 9 bots.', 'games/arena-royale-2/index.html', '🔥', 'action', ['3D', 'Twin-stick', 'PWA', 'iPhone'], true],
    ['echoes-last-dawn', 'Echoes of the Last Dawn', 'A low-poly story game with turn-based combat.', 'games/echoes-of-the-last-dawn/index.html', '☼', 'story', ['Three.js', '3D'], true],
    ['coop-game', 'Slips & Catastrophes', 'A cooperative narrative board game for friends.', 'games/coop-game/index.html', '✦', 'multiplayer', ['Co-op', 'PWA'], true],
    ['friends-tycoon', 'Friends Tycoon', 'A social management game experiment.', 'games/friends-tycoon/index.html', '♙', 'simulation', ['Simulation'], false],
    ['orto-magico', 'Orto Magico', 'A playful garden and growing game.', 'games/orto-magico/index.html', '✿', 'simulation', ['PWA'], false],
    ['pokopia-clone', 'Pokopia Clone', 'A browser world-building experiment.', 'games/pokopia-clone/index.html', '⌂', 'simulation', ['Canvas'], false],
    ['3d-game', 'Lumina 3D', 'Lumina — Il Cristallo dell\'Alba: esplora il prato, raccogli i 5 frammenti del Cristallo, parla con i cittadini (dialoghi e scelte) e ridai luce alla città.', 'games/3dgame/index.html', '◇', 'arcade', ['3D', 'Story', 'Dialoghi'] , false],
    ['airhockey-classic', 'Air Hockey Classic', 'A classic air hockey game entry point.', 'games/airhockey/index.html', '🏒', 'multiplayer', ['Touch', 'Multiplayer'], false],
    ['animal-crossing', 'Animal Crossing Experiment', 'Sandbox 3D stile Animal Crossing: raccogli legno/pietra/sabbia, costruisci panchine/pozzi/fontane, cattura creature nei biomi, ciclo giorno/notte. Controlli touch a sticker (joystick 🐾, azione ✋, rotazione camera ↺↻), box info impaginati per iPhone (bottom-sheet) e modalità landscape automatica quando inclini il telefono: la visuale si allarga e icone/box si riadattano. Salvataggio progressi.', 'games/animal-crossing/index.html', '🌿', 'simulation', ['Simulation', '3D', 'iPhone'], false],
    ['city-sim', 'City Sim', 'Build and observe a small city simulation.', 'games/city-sim/index.html', '▦', 'simulation', ['Simulation'], false],
    ['pinball-game', 'Neon Pinball — Space Cadet', 'Four themed tables with skill shots, multiball, portals, combos, jackpots and an unbeatable AUTO AI. Daily challenge, local leaderboard, liquid glass and offline mobile PWA.', 'games/pinball/index.html', '🚀', 'arcade', ['Retro','4 Tables','AUTO AI','PWA','Mobile'], false],
    ['pokedex-game', 'Pokédex Game', 'Direct games-folder Pokédex entry point.', 'games/pokedex/index.html', '●', 'quiz', ['Database'], false],
    ['pokemon-game', 'Pokémon Game', 'Direct games-folder Pokémon entry point.', 'games/pokemon/index.html', '⚡', 'story', ['Adventure'], false],
    ['referendum-game', 'Referendum Game', 'A multiplayer referendum and mini-game experiment.', 'games/referendum-game/index.html', '◉', 'multiplayer', ['PeerJS', 'PWA'], false],
    ['slot-machine', 'Slot Machine', 'Spin and test your luck.', 'games/slot/index.html', '🎰', 'arcade', ['Casual'], false],
    ['warorbit', 'War Orbit', 'Clone 2D in stile arcade di War Universe: 3 fazioni (Solar/Orion/Vega), 5 navi con abilità passive, laser (LG-1..4) e munizioni speciali, scudi e generatori di velocità, estensioni (nuke, invulnerabilità, riparazione, invisibilità), risorse da raccogliere e raffinare, potenziamenti, ranghi e onori, minimappa, squadra di 3 wingmen, eventi Battle Royale e Convoy. Ottimizzato per iPhone (joystick virtuale, safe-area). Include motore di test automatico (menu 🧪 o ?test=1). UI in inglese.', 'games/warorbit/index.html', '🛰️', 'story', ['2D', 'Arcade', 'Space'], true],
    ['watermelon', 'Watermelon (Classic)', 'Merge watermelon and other fruits in the original physics puzzle — the version before the 2026 rebuild.', 'games/watermelon.html', '🍉', 'puzzle', ['Retro', 'Merge'], false],
    ['watermelon-merge', 'Watermelon Merge', 'Grid fruit merging with five levels, combos, move limits and a daily seed. Offline PWA.', 'games/watermelon/index.html', '🍉', 'puzzle', ['Physics'], false],
    ['steel-waves', 'Steel Waves — Battaglia Navale', 'A standalone naval arcade PWA with a full gacha: 18 ships, rarity tiers, pity and rate-up banners, shards and resonance, collection, missions, season pass, local leaderboard and full offline play.', 'games/steel-waves/index.html', '⚓', 'arcade', ['2D', 'Navale', 'Arcade', 'Gacha', 'PWA'], true],
    ['rivincita', 'RIVINCITA 2D', 'GTA 2D top-down (stile gameboy moderno): una storia su ansia, lavoro e rivincita. Mappa 3600x3600, lavori veri, furto d\'auto e polizia, armi satiriche, misuratore d\'ansia, side quest e minigiochi, satira sociale. Include un motore di test automatico (menu 🧪 o ?test=1). iPhone + desktop.', 'games/rivincita/index.html', '🏙️', 'story', ['2D', 'Story', 'Open World'], true],
    ['miraggio-hotel', 'Miraggio Hotel', 'Un mini-hotel sociale in stile Habbo, colorato e simpatico: crea il tuo look, esplora 9 stanze (incluse la tua camera con negozio mobili e produzione di monete, la Terrazza delle stelle e la Cucina), parla con 12 ospiti con carattere che amano certe emote e custodiscono storie segrete (sblocca i loro segreti e i trofei), completa 3 missioni giornaliere, gioca a 4 minigiochi (Memoria, Whack-a-Tino, Jackpot, Caccia al tesoro), eventi a orari (Spritz alle 12, Festa alle 21) con monete doppie, ospite del giorno, livelli giocatore con sconti, diario di viaggio, album di figurine, tocca gli oggetti luccicanti per easter egg e 🪙 monete, rifatti il look nel guardaroba e colleziona distintivi (fino a Leggenda vivente). Auto-save, nessuna libreria, ottimizzato per iPhone.', 'games/miraggio-hotel/index.html', '🏨', 'games', ['Social', 'Canvas', 'iPhone'], true],
    ['stanza9', 'STANZA 9 — L\'albergo dei ricordi', 'RPG narrativo moderno (Baldur\'s Gate × Habbo Hotel): 7 giorni, luglio 2025. Un\'amica morta dieci anni fa riscrive dal server che sta per essere spento; una città che ha scelto di dimenticare; cinque ex-amici con cinque versioni della stessa notte. Cammina per le stanze (tap-to-move), parla, ricostruisci 12 ricordi, scegli tra 4 finali. Fiducia, frammenti, chat di gruppo, lettere e la Stanza 9 che si riempie mentre ricordi. Auto-save, ottimizzato per iPhone.', 'games/stanza9/index.html', '🛎️', 'story', ['Story', 'RPG', 'Choice', 'iPhone'], true],
    ['arcade-lab', 'Arcade Lab', 'The experimental arcade playground: prototypes and mini-games in one hub.', 'games/arcade-lab/index.html', '🕹️', 'arcade', ['Arcade', 'Hub'], false],
    ['farkle', 'Farkle', 'Classic dice risk game: roll for points, avoid farkling. Play vs smart bot or friends locally.', 'games/farkle/index.html', '🎲', 'party', ['Dice', 'AI', 'iPhone'], false],
    ['regno-di-moneta', 'Il Regno di Moneta', 'Impara educazione finanziaria salvando il Regno di Soldania dal drago Inflazion! 13 capitoli con storia, dialoghi e minigiochi (Budget, Mercato, Interesse Composto, Simulatore Compound Interest, Debito, Diversificazione, Inflazione, Azioni, ETF, Obbligazioni, Tasse, Assicurazioni, Pensioni) + Impero di Soldania: idle game incrementale infinito con upgrade, eventi casuali, prestige e guadagni offline.', 'games/regno-di-moneta/index.html', '💰', 'educational', ['Finance', 'Story', 'Idle', 'iPhone'], true],
    ['petali-parametri', 'Petali & Parametri', 'Una storia d\'amore tra Musa la gattina e Primo il fiore che esplorano l\'anima di un poeta attraverso gli LLM: tokenizzazione, attention, inferenza, prompt engineering, allucinazioni, RAG, RLHF e stato dell\'arte 2025. PWA installabile con Giardino Infinito. 8 capitoli, spiegazioni esaustive con paper e formule.', 'games/petali-parametri/index.html', '🌸', 'story', ['PWA', 'Story', 'AI', 'iPhone'], true],
    ['scarlius', 'Scarlius — Free Beer Party', 'Avventura grafica punta-e-clicca (stile Monkey Island) in una notte folle allo Scarlius, ottimizzata iPhone 9:16 con tap a una mano e inventario a comparsa. Raccogli 5 bicchieri per Thomas e ottieni la Chiave del Bagno, vinci il Flair Master di Luca per lo Scarlius Inferno, sveglia Davide con il cocktail e fai 3 canestri di fila per i Fusti, poi sincronizza le onde del deck di Ercole per il leggendario FREE BEER PARTY alla Playa. 3 minigiochi touch, dialoghi a scelta multipla IT/EN, auto-save, PWA offline (Phaser 3 vendored, zero asset: personaggi disegnati proceduralmente).', 'games/scarlius/index.html', '🍺', 'games', ['Story', 'Phaser', 'PWA', 'iPhone'], true],
    ['scalpel', 'Scalpel — Surgical Stories', 'Trauma Center-inspired PWA surgery game. 5 chapters, 8 surgical instruments, touch controls optimized for iPhone. Perform life-saving operations at Ospedale Miraggio: appendectomy, foreign body extraction, cardiac defibrillation, brain tumor laser resection, and mass-casualty triage. Scientific medical facts after every procedure. Canvas 2D, offline PWA.', 'games/scalpel/index.html', '🩺', 'simulation', ['PWA', 'Story', 'iPhone', 'Canvas', 'Offline'], true],
    ['votopoli', 'Votopoli — La Democrazia è un Gioco', 'Multiplayer voting simulator: gestisci business, vota sindaci satirici, corrompi politici e scala da una tenda a un castello! 20 paesi, 40 città, 13 business idle, 5 minigiochi, elezioni giornaliere e settimanali, mappa mondo SVG, PeerJS multiplayer.', 'games/votopoli/index.html', '🗳️', 'multiplayer', ['PeerJS', 'PWA', 'Idle', 'Multiplayer'], false],
    ['mystic-quest', 'Mystic Quest — Sky Herd Rescue', 'Guide Luma through 5 realms: collect 15 real stars, calm spirits with the lantern, journal your journey. Offline mobile PWA with liquid glass, EN/IT and procedural audio.', 'games/mystic-quest/index.html', '✨', 'arcade', ['Adventure','RPG','PWA','Mobile'], false],
    ['scalpel-2', 'Scalpel 2', 'Surgery simulation game with story mode, daily challenges, and multiple game modes.', 'games/scalpel-2/index.html', '🩺', 'simulation', ['Story', 'Canvas', 'PWA'], false],
    ['voidbound', 'VOIDBOUND — Rites of the Rift', '5v5 MOBA arena set in a grimdark space universe, fight the Fauci of the Aether.', 'games/voidbound/index.html', '🌀', 'multiplayer', ['MOBA', '3D', 'PWA'], false],
    ['precision-skating', 'Precision Skating', 'Coach a 16-skater precision roller skating team: rhythm gameplay, tap drifting skaters, build formations to music.', 'games/precision-skating-game/index.html', '⛸️', 'simulation', ['Rhythm', 'Touch', 'PWA', 'Bilingual'], false],
    ['miraggio-pass', 'Miraggio Pass', 'Un\'unica progressione cross-game per tutto il portfolio: XP, livelli, streak, sfide quotidiane e badge. Legge automaticamente i record localStorage dei giochi esistenti, senza modificarli. PWA offline, nessun account e nessun tracciamento.', 'games/miraggio-pass/index.html', '🏅', 'tools', ['PWA', 'Hub', 'Offline', 'iPhone', 'Progression'], true],
    ['borgo-pwa', 'BORGO SAN DONNINO — La Passeggiata', "Passeggiata open-world a Fidenza all'ora d'oro: a piedi, in bici, in auto o in volo. Sette personaggi, incarichi, mosaico dei ricordi e la Festa di San Donnino. PWA offline.", 'games/borgo-pwa/index.html', '🏘️', 'story', ['3D', 'Open World', 'PWA', 'Three.js'], true],
    ['borgo-gta-pwa', 'BORGO NOTTE', "Gioco originale a mondo aperto sulle strade vere di Fidenza: auto, traffico, polizia, consegne, taxi e corse, con una radio generata dal vivo. Grafica da console anni 2000, ottimizzato per il telefono.", 'games/borgo-gta-pwa/index.html', '🌃', 'simulation', ['3D', 'Open World', 'Guida', 'PWA'], true],
    ['borgo-notte-stagioni', 'BORGO NOTTE: Quattro Stagioni', "La versione con la storia: Dario torna a Fidenza e ha un anno per salvare il garage di famiglia. Dodici missioni in quattro capitoli, fasi del giorno, stagioni, meteo, eventi della città (Notte Bianca, San Donnino, Natale, Capodanno) e un filmato iniziale.", 'games/borgo-notte-stagioni/index.html', '🍂', 'story', ['3D', 'Open World', 'Story', 'PWA'], true],
    ['morfalia', 'MORFALIA — Cronache della Valle Silente', "Avventura cozy 3D mobile PWA ispirata ai simulatori di ricostruzione e habitat: risvegliati come Mimo, impara 8 poteri mimetici da 56 Biomini originali scolpiti in 3D, costruisci 50 habitat in 5 immense regioni 3D, ripara i Santuari, scopri 10 Diari dei Custodi e vivi una storia completa in 6 capitoli + Epilogo. 100% offline.", 'games/morfalia/index.html', '🌱', 'story', ['3D', 'PWA', 'Story', 'Simulation', 'Mobile', 'Offline'], true]].map(([id,title,description,href,icon,category,badges,featured]) => ({ id, title, description, href, icon, category, badges, technologies: badges, featured, status: 'live', type: 'game', requirements: badges.includes('Camera') ? ['camera'] : [] }));

  /* The shelves of the arcade. Showcase: shown first, in this order. */
  const showcase = [
    'ultimo-colore', 'bar-blu', 'shake-me', 'agente-zero',
    'italy-3d-flight-sim', 'piano-fall', 'esposta', 'mani-doliva'
  ];
  /* Archive: nothing is deleted. These stay playable at the same address and
     are listed in a closed section at the end of the arcade. */
  const archive = [
    /* other versions of a game that is still listed */
    'italy-flight-sim', 'italy-2d-flight-sim', 'italy-glight-sim', 'rpg', 'pinball', 'air-hockey',
    'watermelon-classic', 'watermelon-fall', 'watermelon', 'scalpel', 'slot-machine', 'yatzee-solo',
    'csi-fidenza-dlc01', 'csi-fidenza-dlc02',
    /* names that belong to commercial games or brands */
    'animal-crossing', 'brawl-stars', 'clash-royale', 'geometry-dash', 'flappy-bird',
    'space-invaders', 'tetris', 'pokemon', 'pokemon-game', 'pokedex', 'pokedex-game',
    'pokopia-clone', 'taboo', 'guess-who', 'uno-online', 'battleship',
    /* classics and small experiments */
    '3d-game', 'cdd', 'mystic-quest', 'aviator', 'battlelands', 'card-collector', 'drinking-game',
    'pixel-runner', 'shotmind', 'sky-ace', 'warship', 'snake', 'memory', 'math-duel', 'tokyo',
    'farkle', 'goose', 'visual-novels', 'wikipedia', 'card-games', 'coloring-book',
    'friends-tycoon', 'blackhole-orbit', 'space-universe', 'voidbound', 'arcade-lab', 'neon-kart',
    'city-sim', 'tamagotchi', 'precision-skating'
  ];
  /* Extra episodes, linked under the card of their game. */
  const addOns = {
    'csi-fidenza': [['csi-fidenza-dlc01', 'Summer Christmas'], ['csi-fidenza-dlc02', 'DLC 02']]
  };
  games.forEach((game) => {
    const place = showcase.indexOf(game.id);
    if (place >= 0) Object.assign(game, { showcase: place + 1, featured: true });
    if (archive.includes(game.id)) Object.assign(game, { archived: true, featured: false });
    if (addOns[game.id]) game.addOns = addOns[game.id].map(([id, label]) => ({ label, href: games.find((g) => g.id === id).href }));
  });

  root.PORTFOLIO_CATALOG = { projects, games, shelves: { showcase, archive }, categories: ['ai', 'audio', 'accessibility', 'computer-vision', 'creative', 'data', 'engineering', 'games', 'simulation', 'tools', 'quiz', 'arcade', 'action', 'multiplayer', 'cards', 'party', 'strategy', 'puzzle', 'story'] };
}(window));

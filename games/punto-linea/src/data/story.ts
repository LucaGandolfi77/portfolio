import type { Lesson, Loc, Night, StoryNote, StoryLine } from "./types";

const L = (it: string, en: string): Loc => ({ it, en });

const scene = (id: string, lines: StoryLine[]) => ({ kind: "scene" as const, id, lines });
const lesson = (id: string) => ({ kind: "lesson" as const, id });
const finale = (id: string) => ({ kind: "finale" as const, id });

export const LESSONS: Lesson[] = [
  // ------------------------------------------------------------ Notte 1
  {
    id: "l01", night: 1,
    title: L("Tre tasti nel buio", "Three keys in the dark"),
    brief: L("E, T e I: le lettere più semplici, quelle che si sentono anche con gli occhi chiusi.", "E, T and I: the simplest letters, the ones you can hear with your eyes shut."),
    symbols: ["E", "T", "I"], drills: ["E", "T", "I", "E", "T"],
    context: { message: "E", choices: ["E", "T", "I"], answer: "E", explain: L("Un punto solo. È la lettera più breve dell'alfabeto, e per questo la più facile da perdere nel fruscio.", "A single dot. It is the shortest letter in the alphabet, and the easiest to lose in the static.") }
  },
  {
    id: "l02", night: 1,
    title: L("Il respiro del tasto", "The breath of the key"),
    brief: L("A, N e M: una linea e due punti che si tengono per mano.", "A, N and M: one dash and two dots holding hands."),
    symbols: ["A", "N", "M"], drills: ["A", "N", "M", "A", "N"],
    context: { message: "M", choices: ["M", "N", "A"], answer: "M", explain: L("Due linee. M come Michele, come la mano che si posava sul tasto senza guardare.", "Two dashes. M as in Michele, like the hand that rested on the key without looking.") }
  },
  {
    id: "l03", night: 1,
    title: L("Punti che chiamano", "Dots that call"),
    brief: L("S e O: tre punti, tre linee. Insieme sono il cuore di ogni richiesta di aiuto.", "S and O: three dots, three dashes. Together they are the heart of every call for help."),
    symbols: ["S", "O"], drills: ["S", "O", "S", "O", "SOS"],
    context: { message: "SOS", choices: ["SOS", "OSO", "SSO"], answer: "SOS", explain: L("··· ——— ··· Non significa niente, in italiano. Significa tutto, quando qualcuno è solo nella neve.", "··· ——— ··· It means nothing in words. It means everything when someone is alone in the snow.") }
  },
  {
    id: "l04", night: 1,
    title: L("La risposta è breve", "The answer is short"),
    brief: L("R e D, poi ripassi le prime lettere. R si usa per dire «ricevuto».", "R and D, then a review of the first letters. R is used to say “received”."),
    symbols: ["R", "D"], drills: ["R", "D", "R", "S", "O", "D"],
    vocabulary: ["R", "D", "S", "O", "E", "T"],
    context: { message: "R", choices: ["R", "D", "K"], answer: "R", explain: L("· — · Vuol dire: ho sentito. Vuol dire: sono ancora qui.", "· — · It means: I heard you. It means: I am still here.") }
  },
  // ------------------------------------------------------------ Notte 2
  {
    id: "l05", night: 2,
    title: L("Le pagine del diario", "The diary pages"),
    brief: L("K e G: due suoni duri, da leggere con calma sul quaderno di Michele.", "K and G: two hard sounds, to read slowly on Michele's notebook."),
    symbols: ["K", "G"], drills: ["K", "G", "K", "E", "G"],
    context: { message: "K", choices: ["K", "G", "R"], answer: "K", explain: L("— · — È il «passo»: chi trasmette chiede all'altro di parlare. Nel diario di papà è cerchiata cento volte.", "— · — It is the “go ahead”: the sender asks the other to speak. In Dad's notebook it is circled a hundred times.") }
  },
  {
    id: "l06", night: 2,
    title: L("Vento sulla collina", "Wind on the hill"),
    brief: L("U e W: due lettere che il vento porta via se non lo tieni fermo.", "U and W: two letters the wind carries away if you do not hold the key steady."),
    symbols: ["U", "W"], drills: ["U", "W", "U", "A", "W"],
    context: { message: "W", choices: ["W", "U", "R"], answer: "W", explain: L("· — — La W di «wait». Aspettare, in radio, è un lavoro vero.", "· — — W for “wait”. Waiting, on the radio, is real work.") }
  },
  {
    id: "l07", night: 2,
    title: L("Quattro punti", "Four dots"),
    brief: L("H e F: H sono quattro punti di fila, F è un punto che tiene due linee.", "H and F: H is four dots in a row, F is a dot holding two dashes."),
    symbols: ["H", "F"], drills: ["H", "F", "H", "F", "S"],
    context: { message: "HF", choices: ["HF", "FH", "EF"], answer: "HF", explain: L("In radio vuol dire «alta frequenza». Sul muro della stazione c'è ancora il poster che papà aveva attaccato.", "On the radio it means “high frequency”. The poster Dad pinned to the station wall is still there.") }
  },
  {
    id: "l08", night: 2,
    title: L("Lampi e silenzi", "Flashes and silences"),
    brief: L("L e P: una stazione lontana, un segnale che arriva a tratti.", "L and P: a faraway station, a signal that arrives in pieces."),
    symbols: ["L", "P"], drills: ["L", "P", "L", "F", "P"],
    context: { message: "LP", choices: ["LP", "PL", "LF"], answer: "LP", explain: L("Lungo periodo? No: il quaderno dice «Luca P.». Tua madre lo chiamava così, prima che diventasse solo Michele.", "Long period? No: the notebook says “Luca P.”. Your mother called him that, before he became just Michele.") }
  },
  {
    id: "l09", night: 2,
    title: L("La lettera di Bianca", "Bianca's letter"),
    brief: L("J e B: B è la seconda lettera di quasi tutte le parole che scaldano.", "J and B: B is the second letter of almost every word that keeps you warm."),
    symbols: ["J", "B"], drills: ["J", "B", "J", "V", "B"],
    context: { message: "B", choices: ["B", "J", "D"], answer: "B", explain: L("— · · · B come Bianca. Ma questo lo scoprirai solo più tardi.", "— · · · B as in Bianca. But you will only find that out later.") }
  },
  {
    id: "l10", night: 2,
    title: L("Fili di rame", "Copper wires"),
    brief: L("V e C: due lettere che iniziano come un punto, poi si allungano.", "V and C: two letters that begin like a dot, then stretch out."),
    symbols: ["V", "C"], drills: ["V", "C", "V", "U", "C"],
    context: { message: "CQ", choices: ["CQ", "C", "V"], answer: "CQ", explain: L("CQ non è una lettera: è una chiamata a tutti. «C'è qualcuno?»", "CQ is not a letter: it is a call to everyone. “Is anybody there?”") }
  },
  {
    id: "l11", night: 2,
    title: L("Le ultime tre", "The last three"),
    brief: L("X, Y e Z chiudono l'alfabeto. Poi arriva Q, che è la lettera delle domande.", "X, Y and Z close the alphabet. Then comes Q, the letter of questions."),
    symbols: ["X", "Y", "Z", "Q"], drills: ["X", "Y", "Z", "Q", "Y"],
    context: { message: "QTH", choices: ["QTH", "QSO", "QSL"], answer: "QTH", explain: L("«Qual è la tua posizione?» QTH. La domanda che ogni notte qualcuno fa al buio.", "“What is your position?” QTH. The question someone asks into the dark every night.") }
  },
  {
    id: "l12", night: 2,
    title: L("Tutto l'alfabeto in tasca", "The whole alphabet in your pocket"),
    brief: L("Ripasso mescolato: ascolta, riconosci, scrivi. Nessuna fretta.", "Mixed review: listen, recognise, write. No hurry."),
    symbols: ["Q", "X", "L", "P", "F", "J"], drills: ["J", "Q", "X", "L", "P", "F"],
    vocabulary: ["J", "Q", "X", "L", "P", "F", "E", "T"],
    write: ["Q", "L", "F"], context: { message: "CIAO", choices: ["CIAO", "CASA", "CIAO CIAO"], answer: "CIAO", explain: L("Ciao. La prima parola che il quaderno di Michele insegna a scrivere.", "Hello. The first word Michele's notebook teaches you to write.") }
  },
  // ------------------------------------------------------------ Notte 3
  {
    id: "l13", night: 3,
    title: L("Numeri sotto la neve", "Numbers under the snow"),
    brief: L("1, 2 e 3: ogni numero ha cinque segnali. Conta piano.", "1, 2 and 3: every number has five signals. Count slowly."),
    symbols: ["1", "2", "3"], drills: ["1", "2", "3", "1", "2"],
    context: { message: "123", choices: ["123", "132", "213"], answer: "123", explain: L("Tre cifre, un numero civico, una quota. I numeri sono le impronte delle cose.", "Three digits, a house number, an altitude. Numbers are the footprints of things.") }
  },
  {
    id: "l14", night: 3,
    title: L("Quota 1987", "Altitude 1987"),
    brief: L("4, 5 e 6: la metà esatta dei numeri.", "4, 5 and 6: the exact middle of the numbers."),
    symbols: ["4", "5", "6"], drills: ["4", "5", "6", "4", "6"],
    context: { message: "456", choices: ["456", "465", "546"], answer: "456", explain: L("Quota 1456. È scritta a matita sulla porta della stazione, dietro la giacca di papà.", "Altitude 1456. It is pencilled on the station door, behind Dad's jacket.") }
  },
  {
    id: "l15", night: 3,
    title: L("Sette, otto, nove, zero", "Seven, eight, nine, zero"),
    brief: L("7, 8, 9 e 0: gli ultimi numeri, quelli delle coordinate.", "7, 8, 9 and 0: the last numbers, the ones of coordinates."),
    symbols: ["7", "8", "9", "0"], drills: ["7", "8", "9", "0", "8"],
    context: { message: "73", choices: ["73", "88", "33"], answer: "73", explain: L("«— · · · ·»? No: — — · · · e · · · — —. In radio 73 vuol dire «ti voglio bene», detto in modo che non faccia rumore.", "“— · · · ·”? No: — — · · · and · · · — —. On the radio 73 means “I care about you”, said quietly.") }
  },
  {
    id: "l16", night: 3,
    title: L("Coordinate", "Coordinates"),
    brief: L("Ripasso di cifre e numeri: la voce di Bianca diventa piano una mappa.", "Review digits and numbers: Bianca's voice slowly becomes a map."),
    symbols: ["0", "4", "7", "9"], drills: ["4", "6", "1", "9", "0", "73"],
    vocabulary: ["1", "4", "6", "7", "9", "0"],
    write: ["4", "0", "9"], context: { message: "4612", choices: ["4612", "4162", "4621"], answer: "4612", explain: L("Quota 1462, oltre il passo. Lì c'è una baita, e nella baita una radio accesa da trent'anni.", "Altitude 1462, beyond the pass. There is a cabin there, and in the cabin a radio left on for thirty years.") }
  },
  // ------------------------------------------------------------ Notte 4
  {
    id: "l17", night: 4,
    title: L("Il segnale che non si dimentica", "The signal never forgotten"),
    brief: L("SOS e CQ: le due chiamate che ogni radioamatore riconosce prima di saper leggere.", "SOS and CQ: the two calls every operator knows before learning to read."),
    symbols: ["SOS", "CQ"], drills: ["SOS", "CQ", "SOS", "CQ"],
    context: { message: "SOS", choices: ["SOS", "CQ", "AR"], answer: "SOS", explain: L("SOS non vuol dire «save our souls». Vuol dire soltanto: ci sono. Venite.", "SOS does not mean “save our souls”. It only means: I am here. Come.") }
  },
  {
    id: "l18", night: 4,
    title: L("Da chi, a chi", "From whom, to whom"),
    brief: L("DE, K e AR: le parole che dicono chi parla e chi aspetta.", "DE, K and AR: the words that say who speaks and who waits."),
    symbols: ["DE", "K", "AR"], drills: ["DE", "K", "AR", "DE"],
    vocabulary: ["DE", "K", "AR", "SOS", "R"],
    context: { message: "CQ CQ DE I4RON K", choices: ["CQ CQ DE I4RON K", "SOS SOS DE BIANCA K", "I4RON 73 AR"], answer: "CQ CQ DE I4RON K", explain: L("«A tutti, a tutti, da I4RON, passo.» È la tua prima voce sulla frequenza. È identica a quella di papà.", "“To all, to all, from I4RON, go ahead.” It is your first voice on the frequency. It sounds exactly like Dad's.") }
  },
  {
    id: "l19", night: 4,
    title: L("Ricevuto, grazie", "Received, thank you"),
    brief: L("R, 73, AS e TU: cortesia essenziale quando la corrente sta finendo.", "R, 73, AS and TU: essential courtesy when the power is running out."),
    symbols: ["R", "73", "AS", "TU"], drills: ["R", "73", "AS", "TU", "73"],
    vocabulary: ["R", "73", "AS", "TU", "AR", "K"],
    write: ["R", "73", "AS"], context: { message: "R 73 TU", choices: ["R 73 TU", "R 73 AR", "AS K TU"], answer: "R 73 TU", explain: L("«Ricevuto, grazie, a te.» Quattro segnali brevi. A volte sono l'ultima cosa gentile che si riesce a dire.", "“Received, thank you, and to you.” Four short signals. Sometimes they are the last kind thing you manage to say.") }
  },
  {
    id: "l20", night: 4,
    title: L("Punto, virgola, domanda", "Full stop, comma, question"),
    brief: L("La punteggiatura in Morse: servono sei segnali per fermare il tempo.", "Morse punctuation: it takes six signals to stop time."),
    symbols: [".", ",", "?"], drills: [".", ",", "?", "."],
    vocabulary: [".", ",", "?"],
    write: [".", "?"],
    context: { message: "ARIA SERENA?", choices: ["ARIA SERENA?", "ARIA SERENA.", "ARIA, SERENA"], answer: "ARIA SERENA?", explain: L("Il messaggio di Bianca ha un punto di domanda in fondo. Tua madre avrebbe detto: «Certo che sì».", "Bianca's message has a question mark at the end. Your mother would have said: “Of course.”") }
  },
  {
    id: "l21", night: 4,
    title: L("I4RON", "I4RON, your callsign"),
    brief: L("Il tuo nominativo, quello di Bianca e il loro QTH: tutto in un fiato.", "Your callsign, Bianca's, and their QTH: all in one breath."),
    symbols: ["I4RON", "QTH"], drills: ["I4RON", "QTH", "SOS", "73"],
    vocabulary: ["I4RON", "QTH", "SOS", "73", "CQ", "DE"],
    write: ["I4RON", "SOS"], context: { message: "QTH 4612 73", choices: ["QTH 4612 73", "SOS 4612 AR", "QTH 1462 DE"], answer: "QTH 4612 73", explain: L("La posizione di Bianca, e un saluto. Mandi tutto a Sandro con la batteria a manovella, una lettera alla volta.", "Bianca's position, and a farewell. You send it all to Sandro on the hand-crank battery, one letter at a time.") }
  },
  // ------------------------------------------------------------ Notte 5
  {
    id: "l22", night: 5,
    title: L("Parole intere", "Whole words"),
    brief: L("ARIA, SERENA, CIAO: il Morse smette di essere lettere e diventa voce.", "ARIA, SERENA, CIAO: Morse stops being letters and becomes a voice."),
    symbols: ["ARIA", "SERENA", "CIAO"], drills: ["ARIA", "SERENA", "CIAO"],
    vocabulary: ["ARIA", "SERENA", "CIAO", "NEVE"],
    write: ["ARIA", "CIAO"], context: { message: "ARIA SERENA", choices: ["ARIA SERENA", "CIAO ARIA", "SERENA NEVE"], answer: "ARIA SERENA", explain: L("Aria serena. Le parole che Michele non era riuscito a consegnare, e che stanotte sono arrivate lo stesso.", "Clear air. The words Michele could not deliver, and that arrived tonight all the same.") }
  },
  {
    id: "l23", night: 5,
    title: L("Un QSO al chiaro di luna", "A QSO in the moonlight"),
    brief: L("Una conversazione guidata: chiama, ascolta, rispondi, saluta.", "A guided conversation: call, listen, answer, say goodbye."),
    symbols: ["K", "R", "73"], drills: ["CQ CQ DE I4RON K", "I4RON DE BIANCA K", "BIANCA DE I4RON R R 73"],
    vocabulary: ["CQ CQ DE I4RON K", "I4RON DE BIANCA K", "BIANCA DE I4RON R R 73", "QSL 73 TU"],
    write: ["K", "R", "73"], context: { message: "I4RON DE BIANCA R R 73", choices: ["I4RON DE BIANCA R R 73", "CQ CQ DE I4RON K", "BIANCA DE I4RON QTH"], answer: "I4RON DE BIANCA R R 73", explain: L("Bianca risponde. Poi dice 73, come si dice buonanotte a qualcuno che si è appena conosciuto e già si vuole bene.", "Bianca answers. Then she says 73, the way you say goodnight to someone you have just met and already care about.") }
  },
  {
    id: "l24", night: 5,
    title: L("L'ultima voce", "The last voice"),
    brief: L("Il ripasso finale: tutto ciò che hai imparato, in un solo messaggio.", "The final review: everything you have learned, in one message."),
    symbols: ["SOS", "QSL", "Q", "Z", "?"],
    drills: ["SOS", "QSL", "73", "ARIA SERENA", "Q", "Z", "?"],
    vocabulary: ["SOS", "QSL", "ARIA SERENA", "73", "Q", "Z"],
    write: ["Q", "73", "AR"], context: { message: "QSL ARIA SERENA 73", choices: ["QSL ARIA SERENA 73", "SOS ARIA SERENA K", "QSL 4612 ?"], answer: "QSL ARIA SERENA 73", explain: L("«Confermo: aria serena. Grazie.» Il segnale parte dal crinale, attraversa la valle e arriva dove deve arrivare.", "“Confirmed: clear air. Thank you.” The signal leaves the ridge, crosses the valley and reaches where it needs to.") }
  }
];

export const LESSON_BY_ID: Record<string, Lesson> = Object.fromEntries(LESSONS.map((l) => [l.id, l]));

export const NIGHTS: Night[] = [
  {
    id: "notte1", number: 1,
    title: L("La stazione vuota", "The empty station"),
    subtitle: L("Un tasto, una gatta, la neve che sale.", "One key, one cat, snow rising."),
    epigraph: L("«Le cose che non diciamo continuano a trasmettere.»", "“The things we do not say keep on transmitting.”"),
    date: L("21 dicembre 1987 — ore 21:10", "21 December 1987 — 21:10"),
    mood: "clear",
    blocks: [
      scene("n1-a", [
        { who: "narrator", text: L("Crinale di Ronciglio, quota 1456. La corriera ti lascia dove finisce la strada e comincia il sentiero. Nevica poco, come se il cielo stesse trattenendo il fiato.", "Ronciglio ridge, altitude 1456. The bus leaves you where the road ends and the path begins. It barely snows, as if the sky were holding its breath."), focus: "window" },
        { who: "narrator", text: L("La Stazione Radio Ronciglio è una baita di pietra e legno con un'antenna che sembra un albero spogliato. Dentro, la luce della finestra è accesa. Nessuno dovrebbe essere qui.", "Radio Ronciglio Station is a cabin of stone and wood with an antenna like a bare tree. Inside, the window is lit. Nobody should be here.") },
        { who: "viola", text: L("Sono Viola. Ho diciassette anni e una valigia con dentro solo maglioni. Domani mattina Sandro verrà a spegnere tutto. Io devo solo imballare le cose di mio padre.", "I'm Viola. Seventeen, with a suitcase full of sweaters. Tomorrow morning Sandro comes to switch everything off. All I have to do is pack up my father's things.") },
        { who: "viola", text: L("Michele. Operatore radio e soccorritore. Due inverni fa è partito per un recupero e non è più tornato. Da allora non ho più toccato un tasto. Non per rabbia. Semplicemente... le mani si fermano.", "Michele. Radio operator and mountain rescuer. Two winters ago he left for a rescue and never came back. I have not touched a key since. Not from anger. My hands just... stop.") },
        { who: "briciola", text: L("Sul tavolo, accanto alla radio a valvole, dorme una gatta color biscotto. Apre un occhio, decide che non sono un pericolo, e torna a russare.", "On the table, beside the valve radio, sleeps a biscuit-coloured cat. She opens one eye, decides I am not a threat, and goes back to purring.") },
        { who: "narrator", text: L("Sul tavolo c'è anche un tasto telegrafo in ottone, lucido come se qualcuno lo avesse usato ieri. Accanto, un quaderno aperto. La lampada fa un cerchio giallo sulla carta.", "On the table is also a brass telegraph key, polished as if someone used it yesterday. Beside it, an open notebook. The lamp lays a yellow circle on the page."), focus: "radio" },
        { who: "viola", text: L("Prima di imballare devo almeno capire come funziona. Papà diceva sempre: «Il Morse non è un codice. È un modo di stare vicino a chi è lontano».", "Before packing I should at least understand how it works. Dad always said: “Morse isn't a code. It's a way of staying close to whoever is far away.”") }
      ]),
      lesson("l01"),
      scene("n1-b", [
        { who: "viola", text: L("Punto, linea. La leva scende, il relè fa clic, la lampada si accende. È strano: non sono capace, ma il gesto mi ricorda il rumore dei suoi passi in cucina.", "Dot, dash. The lever goes down, the relay clicks, the lamp lights. Strange: I am not good at it, but the gesture reminds me of his footsteps in the kitchen."), focus: "key" },
        { who: "narrator", text: L("Briciola si stiracchia, sale sul tavolo e si siede proprio sul quaderno, come se volesse nascondere qualcosa.", "Briciola stretches, climbs onto the table and sits right on the notebook, as if she wanted to hide something.") }
      ]),
      lesson("l02"),
      scene("n1-c", [
        { who: "narrator", text: L("Sopra la stufa il bollitore comincia a fischiare. Fuori il vento spinge la neve contro i vetri. Poi, per un istante, la stanza fa silenzio.", "On the stove the kettle begins to whistle. Outside the wind pushes snow against the panes. Then, for a moment, the room goes quiet."), focus: "stove" },
        { who: "viola", text: L("Papà aveva un quaderno con tutte le lettere. Diceva che le prime tre si imparano in una sera, se non hai paura di sbagliare.", "Dad had a notebook with all the letters. He said you can learn the first three in one evening, if you are not afraid of making mistakes.") }
      ]),
      lesson("l03"),
      scene("n1-d", [
        { who: "narrator", text: L("La radio crepita. Non è il vento: è un ritmo. Lento, testardo, come qualcuno che bussi a una porta chiusa da molto tempo.", "The radio crackles. It is not the wind: it is a rhythm. Slow, stubborn, like someone knocking at a door that has been shut for a long time."), focus: "radio" },
        { who: "viola", text: L("··· ——— ···. Lo so cos'è. Lo sanno tutti. Ma lui non c'è, e io non so cosa rispondere.", "··· ——— ···. I know what that is. Everybody does. But he is not here, and I don't know what to answer.") }
      ]),
      lesson("l04"),
      scene("n1-e", [
        { who: "narrator", text: L("Il segnale finisce. Il silenzio che resta è pieno, come una stanza dopo che qualcuno se n'è andato. Sulla carta del quaderno, sotto una data di due inverni fa, c'è una riga che non avevi mai letto.", "The signal ends. The silence left behind is full, like a room after someone has gone. On the notebook page, under a date from two winters ago, there is a line you had never read.") },
        { who: "viola", text: L("«Se stasera non torno, continua ad ascoltare. Qualcuno chiamerà.»", "“If I don't come back tonight, keep listening. Someone will call.”") },
        { who: "narrator", text: L("Fuori, lontanissimo, nel punto in cui il crinale si perde nella nebbia, una luce si accende e si spegne tre volte.", "Outside, very far away, where the ridge dissolves into fog, a light comes on and off three times.") },
        { who: "viola", text: L("Va bene, papà. Ascolto.", "All right, Dad. I'll listen.") }
      ])
    ],
    outro: [
      { who: "narrator", text: L("Prima notte. Il generatore tiene. La lampada del tasto resta accesa, come una promessa fatta a bassa voce.", "First night. The generator holds. The key lamp stays lit, like a promise made under one's breath.") }
    ]
  },
  {
    id: "notte2", number: 2,
    title: L("Il quaderno del guardiano", "The keeper's notebook"),
    subtitle: L("Ogni lettera è un passo, ogni passo è un ritorno.", "Every letter is a step, every step a way back."),
    epigraph: L("«Non si insegna il Morse. Si insegna ad aspettare.»", "“You don't teach Morse. You teach waiting.”"),
    date: L("22 dicembre 1987 — ore 09:30", "22 December 1987 — 09:30"),
    mood: "soft",
    blocks: [
      scene("n2-a", [
        { who: "narrator", text: L("Al mattino la neve ha smesso. Il cielo è basso e latteo. Alle nove e mezza il telefono della stazione squilla una volta sola: è Sandro.", "In the morning the snow has stopped. The sky is low and milky. At half past nine the station phone rings once: it is Sandro."), focus: "window" },
        { who: "sandro", text: L("Viola, sono Sandro. Ho parlato con tua madre. Domani mattina salgo con il furgone e portiamo via radio, banco, tutto. La stazione chiude, è deciso.", "Viola, it's Sandro. I spoke with your mother. Tomorrow morning I'll come up with the van and we'll take the radio, the bench, everything. The station is closing, it's decided.") },
        { who: "viola", text: L("E se stanotte qualcuno chiamasse?", "And if someone calls tonight?") },
        { who: "sandro", text: L("Nessuno chiama da due inverni, Viola. Michele è morto per un segnale che non è arrivato in tempo. Non serve a nessuno che tu stia lassù a consumare le batterie.", "Nobody has called for two winters, Viola. Michele died for a signal that didn't arrive in time. It does nobody any good for you to sit up there draining batteries.") },
        { who: "narrator", text: L("Riattacca. La gatta guarda il telefono, poi guarda te. Sotto il banco, incastrato tra il muro e la cassa, c'è un quaderno con la copertina di tela blu.", "He hangs up. The cat looks at the phone, then at you. Under the desk, wedged between the wall and the crate, is a notebook with a blue cloth cover.") }
      ]),
      lesson("l05"),
      scene("n2-b", [
        { who: "viola", text: L("È il diario di papà. Non quello dei turni: l'altro, quello che teneva in tasca. Ci sono lettere, disegni di antenne, e pagine intere di esercizi con la matita.", "It's Dad's diary. Not the logbook: the other one, the one he kept in his pocket. Letters, drawings of antennas, whole pages of exercises in pencil.") },
        { who: "narrator", text: L("Su una pagina legge: «La K è il permesso di parlare. Non darla mai a chi non ha finito di dire la sua.»", "On one page he wrote: “K is permission to speak. Never give it to someone who hasn't finished saying their piece.”") }
      ]),
      lesson("l06"),
      scene("n2-c", [
        { who: "briciola", text: L("Briciola si acciambella sui tuoi piedi. La stufa scoppietta. Tu accendi la radio e lasci scorrere il fruscio, come si lascia scorrere un fiume.", "Briciola curls up on your feet. The stove crackles. You switch on the radio and let the static run, the way you let a river run."), focus: "cat" },
        { who: "viola", text: L("Nel diario c'è scritto che ogni sera, alle 23:40, papà ascoltava su una frequenza precisa. «La voce della valle», la chiama. Dice che non l'ha mai vista in faccia.", "In the diary he wrote that every evening at 23:40 Dad listened on one exact frequency. “The voice of the valley”, he calls it. He says he never saw her face.") }
      ]),
      lesson("l07"),
      scene("n2-d", [
        { who: "narrator", text: L("Fra le pagine cade una fotografia. Michele, giovane, con un maglione rosso, accanto a una donna dalla testa china che ride. Non è tua madre.", "A photograph slips from the pages. Michele, young, in a red sweater, beside a woman looking down and laughing. Not your mother.") },
        { who: "viola", text: L("Sul retro c'è una data: «Ronciglio, estate 1969». E una lettera sola, scritta a matita: «B.».", "On the back is a date: “Ronciglio, summer 1969”. And a single pencil letter: “B.”.") }
      ]),
      lesson("l08"),
      scene("n2-e", [
        { who: "narrator", text: L("Nel pomeriggio il cielo si chiude e la temperatura scende di colpo. Il vetro della finestra si copre di brina. Briciola si sposta sulla coperta rossa del letto.", "In the afternoon the sky closes and the temperature drops at once. Frost coats the window pane. Briciola moves to the red blanket on the bed.") },
        { who: "viola", text: L("Devo imparare tutte le lettere. Se stasera il segnale torna, voglio rispondere. Voglio dire almeno: «Ti sento».", "I have to learn all the letters. If the signal comes back tonight, I want to answer. I want to say at least: “I hear you”.") }
      ]),
      lesson("l09"),
      scene("n2-f", [
        { who: "narrator", text: L("Il quaderno si apre da solo alla pagina delle lettere difficili. Accanto a ognuna, Michele ha disegnato un oggetto della stazione: una valvola, una tazza, la coda della gatta.", "The notebook falls open at the page of difficult letters. Beside each one, Michele drew an object from the station: a valve, a mug, the cat's tail.") }
      ]),
      lesson("l10"),
      scene("n2-g", [
        { who: "viola", text: L("C sta per «casa». Q per «chi sei?». X, Y, Z non le ho mai sentite usare da nessuno. Ma papà diceva che il Morse è come un alfabeto: se salti le ultime lettere, non puoi scrivere il tuo nome.", "C is for “casa”, home. Q for “who are you?”. I have never heard anyone use X, Y, Z. But Dad said Morse is like an alphabet: skip the last letters and you cannot write your own name.") }
      ]),
      lesson("l11"),
      scene("n2-h", [
        { who: "narrator", text: L("Sera. La lampada illumina il banco, la radio scalda l'aria di casa. Briciola dorme sul quaderno. Alle 23:40 in punto, dal quadrante, arriva una voce di punti e linee.", "Evening. The lamp lights the desk, the radio warms the air like home. Briciola sleeps on the notebook. At 23:40 sharp, from the dial comes a voice of dots and dashes."), focus: "radio" },
        { who: "narrator", text: L("Non è l'SOS di ieri. È un ritmo diverso, più paziente. Si ripete, come se dall'altra parte qualcuno aspettasse una risposta.", "It isn't yesterday's SOS. It is a different rhythm, more patient. It repeats, as if on the other side someone were waiting for an answer.") }
      ]),
      lesson("l12"),
      scene("n2-i", [
        { who: "viola", text: L("C Q. «C'è qualcuno?». Sì. Sono qui. Schiaccio il tasto e sento il cuore battere nelle orecchie.", "C Q. “Is anybody there?” Yes. I am here. I press the key and hear my heart beating in my ears.") },
        { who: "viola", text: L("Ciao. C-I-A-O. È la prima parola che ho mai trasmesso in vita mia.", "Hello. C-I-A-O. It is the first word I have ever transmitted in my life.") },
        { who: "narrator", text: L("Dall'altra parte il segnale si ferma. Poi riparte, più lento, quasi commosso. E dice una cosa che nessuno dovrebbe poter dire a questa altezza, a quest'ora, con la neve fuori.", "On the other side the signal stops. Then it starts again, slower, almost moved. And it says something nobody should be able to say at this altitude, at this hour, with snow outside.") },
        { who: "bianca", text: L("CQ CQ DE BIANCA. Finalmente. Ti ho aspettata tanto.", "CQ CQ DE BIANCA. At last. I have waited for you so long.") }
      ])
    ],
    outro: [
      { who: "narrator", text: L("Seconda notte. Il quaderno è aperto sul banco. Il tuo nome, Viola, è scritto per intero nell'ultima pagina, con l'inchiostro di Michele.", "Second night. The notebook lies open on the desk. Your name, Viola, is written in full on the last page, in Michele's ink.") }
    ]
  },
  {
    id: "notte3", number: 3,
    title: L("La voce della valle", "The voice of the valley"),
    subtitle: L("Dall'altra parte del crinale, qualcuno non ha mai smesso di ascoltare.", "On the other side of the ridge, someone never stopped listening."),
    epigraph: L("«Una voce, nella nebbia, può bastare a tenere accesa una casa.»", "“One voice in the fog can be enough to keep a house lit.”"),
    date: L("23 dicembre 1987 — ore 22:50", "23 December 1987 — 22:50"),
    mood: "storm",
    blocks: [
      scene("n3-a", [
        { who: "narrator", text: L("La giornata passa lenta. Verso sera il vento gira a tramontana e il cielo diventa nero. La neve non scende: vola di traverso, come se volesse sfondare i vetri.", "The day passes slowly. Towards evening the wind swings north and the sky turns black. The snow does not fall: it flies sideways, as if it meant to break the panes."), focus: "window" },
        { who: "narrator", text: L("Alle 22:50 il telefono gracchia e muore. Il filo del crinale è caduto. Nessuna corriera, nessun furgone, nessun Sandro. Solo la radio, la stufa e la gatta.", "At 22:50 the phone crackles and dies. The ridge line is down. No bus, no van, no Sandro. Only the radio, the stove and the cat.") },
        { who: "viola", text: L("Allora parlo io. Con la voce che ho. Anche se è piccola, anche se trema.", "Then I'll speak. With the voice I have. Even if it is small, even if it shakes.") }
      ]),
      lesson("l13"),
      scene("n3-b", [
        { who: "bianca", text: L("Ti sento bene, ragazza. Hai la mano leggera. Ma le cifre no, quelle non le sai ancora, vero?", "I hear you well, girl. You have a light hand. But numbers, you don't know them yet, do you?") },
        { who: "viola", text: L("No. Mi servono le coordinate, giusto? Se devo mandare qualcuno da te.", "No. I need the coordinates, right? If I'm going to send someone to you.") },
        { who: "bianca", text: L("Brava. Impara i numeri. Io vivo oltre il passo, dove finisce la strada. Non è lontano, ma con questa neve è un altro mondo.", "Good girl. Learn the numbers. I live beyond the pass, where the road ends. Not far, but in this snow it might as well be another world.") }
      ]),
      lesson("l14"),
      scene("n3-c", [
        { who: "narrator", text: L("Mentre ripeti le cifre, la lampada del tasto si accende a scatti. Briciola segue ogni punto con la testa, come se contasse le gocce della pioggia.", "As you repeat the digits, the key lamp flashes in time. Briciola follows every dot with her head, as if counting raindrops."), focus: "cat" },
        { who: "viola", text: L("Bianca, quanto tempo è che accendi la radio tutte le sere?", "Bianca, how long have you been turning on the radio every evening?") },
        { who: "bianca", text: L("Da quando avevo vent'anni. Facevo la telegrafista in un rifugio, in fondo alla valle. Poi il rifugio ha chiuso, la vista se n'è andata, e mi è rimasto solo il Morse.", "Since I was twenty. I was a telegraphist in a shelter at the bottom of the valley. Then the shelter closed, my sight faded, and Morse was all I had left.") }
      ]),
      lesson("l15"),
      scene("n3-d", [
        { who: "narrator", text: L("La radio cracchia. Per un attimo la voce di Bianca si perde nella scarica elettrica, poi torna, più flebile.", "The radio crackles. For a moment Bianca's voice is lost in static, then comes back, fainter.") },
        { who: "bianca", text: L("Sei la figlia di Michele, vero? L'ho capito dal modo in cui tieni il tasto. Lui premeva il punto come se chiedesse scusa.", "You're Michele's daughter, aren't you? I knew from the way you hold the key. He pressed the dot as if apologising.") },
        { who: "viola", text: L("Lo conosceva?", "You knew him?") },
        { who: "bianca", text: L("L'ho conosciuto per trent'anni senza mai vedere la sua faccia. Ogni sera, alle 23:40, lui qui, io là. Mi raccontava del colle, della neve, di te che non volevi mangiare la minestra.", "I knew him for thirty years without ever seeing his face. Every evening at 23:40, him here, me there. He told me about the hill, the snow, about you refusing to eat your soup.") },
        { who: "viola", text: L("E l'ultima notte? Prima di partire per il recupero?", "And the last night? Before he left for the rescue?") },
        { who: "bianca", text: L("Mi ha lasciato un messaggio. Poi è stato zitto. Da allora sono io che lo trasmetto, ogni notte, sperando che qualcuno rispondesse. Non sapevo come arrivare a te. Non sapevo se volevi sentirlo.", "He left me a message. Then he went quiet. Since then I am the one transmitting it every night, hoping someone would answer. I didn't know how to reach you. I didn't know if you wanted to hear it.") }
      ]),
      lesson("l16"),
      scene("n3-e", [
        { who: "narrator", text: L("Il vento strappa un pezzo di tetto. La luce cala, poi torna. Sullo scanner, una voce maschile taglia dentro il temporale: è Sandro, che chiama la stazione.", "The wind tears a piece off the roof. The light dips, then returns. On the scanner, a male voice cuts through the storm: Sandro, calling the station.") },
        { who: "sandro", text: L("Ronciglio, Ronciglio, rispondete. Viola, se sei lassù, rispondi. La strada è chiusa, ma ho sentito un SOS da oltre il passo. Qualcuno è bloccato lì.", "Ronciglio, Ronciglio, come in. Viola, if you're up there, answer. The road is closed, but I picked up an SOS from beyond the pass. Someone is trapped there.") },
        { who: "viola", text: L("Sandro, sono io. Sono a quota 1456. C'è una donna, si chiama Bianca. Ha una baita oltre il passo, l'altra parte del crinale. Mi ha dato le coordinate.", "Sandro, it's me. I'm at altitude 1456. There's a woman, her name is Bianca. She has a cabin beyond the pass, on the other side of the ridge. She gave me the coordinates.") },
        { who: "sandro", text: L("Bianca? La telegrafista del rifugio? Credevo... credevo fosse andata via anni fa. Passami le coordinate. Trasmetti piano, la tua batteria non regge tutta la notte.", "Bianca? The shelter telegraphist? I thought... I thought she'd left years ago. Give me the coordinates. Send slowly, your battery won't last all night.") }
      ])
    ],
    outro: [
      { who: "narrator", text: L("Terza notte. Fuori il temporale non smette. Dentro, per la prima volta da due inverni, la stazione non è vuota.", "Third night. Outside the storm does not stop. Inside, for the first time in two winters, the station is not empty.") }
    ]
  },
  {
    id: "notte4", number: 4,
    title: L("Il segnale nella bufera", "The signal in the storm"),
    subtitle: L("Quando la corrente finisce, resta quello che hai imparato.", "When the power runs out, what you have learned remains."),
    epigraph: L("«Non conta quanto forte arrivi. Conta che arrivi.»", "“It doesn't matter how loud it arrives. It matters that it arrives.”"),
    date: L("23 dicembre 1987 — ore 23:55", "23 December 1987 — 23:55"),
    mood: "blizzard",
    blocks: [
      scene("n4-a", [
        { who: "narrator", text: L("La luce se ne va di colpo. Il generatore tossisce due volte e si spegne. La stufa diventa l'unica luce rossa nella stanza. Briciola si stringe contro la tua gamba.", "The lights go out at once. The generator coughs twice and dies. The stove becomes the only red light in the room. Briciola presses against your leg."), focus: "stove" },
        { who: "viola", text: L("No, no, no. La batteria di riserva tiene ancora un po'. E sotto il banco c'è la manovella. Papà la faceva girare quando voleva sentire il mondo anche d'inverno.", "No, no, no. The backup battery still has some charge. And under the desk there's the crank. Dad used to turn it when he wanted to hear the world even in winter.") },
        { who: "narrator", text: L("La manovella è fredda e dura. Girare stanca le braccia, ma ogni giro regala alla radio qualche minuto di voce.", "The crank is cold and stiff. Turning it tires your arms, but every turn gives the radio a few more minutes of voice.") }
      ]),
      lesson("l17"),
      scene("n4-b", [
        { who: "narrator", text: L("L'antenna vibra sotto le raffiche. Sui vetri si forma uno strato di ghiaccio, e il mondo di fuori diventa un acquerello bianco. Poi, dentro il fruscio, una voce.", "The antenna vibrates under the gusts. Ice forms on the panes, and the world outside turns into a white watercolour. Then, inside the static, a voice."), focus: "window" },
        { who: "bianca", text: L("Viola, la mia stufa è quasi spenta. La legna è finita e ieri notte il tetto ha ceduto da un lato. Se il soccorso parte stanotte, ce la posso fare. Domani forse no.", "Viola, my stove is almost out. The firewood is gone and last night the roof gave way on one side. If the rescue leaves tonight, I can make it. Tomorrow, perhaps not.") },
        { who: "viola", text: L("Sandro è in cammino. Ma la bufera disturba tutto. Devo trasmettergli la tua posizione e dire che sei qui, che sei viva.", "Sandro is on his way. But the blizzard jams everything. I have to send him your position and tell him you're here, alive.") },
        { who: "bianca", text: L("Allora dì bene da chi, a chi. E dì grazie, le poche volte che puoi.", "Then say clearly from whom, to whom. And say thank you, the few times you can.") }
      ]),
      lesson("l18"),
      scene("n4-c", [
        { who: "viola", text: L("C Q C Q D E I4RON K. La mia voce attraversa la bufera. Per un secondo il mondo intero sta in un filo di rame teso tra due montagne.", "C Q C Q D E I4RON K. My voice crosses the blizzard. For a second the whole world fits in a copper wire stretched between two mountains.") },
        { who: "narrator", text: L("Poi arriva la risposta di Sandro, spezzata ma chiara. E dentro quella risposta c'è una notizia che non ti aspettavi.", "Then Sandro's answer arrives, broken but clear. And inside that answer is a piece of news you did not expect.") },
        { who: "sandro", text: L("Ronciglio, ho chiamato il rifugio. La strada per il passo è franata, ma la vecchia pista dei soccorritori è ancora aperta. Partiamo tra dieci minuti. Dì a Bianca di tenere accesa la radio.", "Ronciglio, I called the shelter. The road to the pass has slid shut, but the old rescue track is still open. We leave in ten minutes. Tell Bianca to keep her radio on.") }
      ]),
      lesson("l19"),
      scene("n4-d", [
        { who: "narrator", text: L("Giri la manovella più forte. La gamba della scrivania trema. La voce di Bianca si fa vicina, come se fosse seduta dall'altra parte del tavolo.", "You turn the crank harder. The desk leg shakes. Bianca's voice grows close, as if she were sitting on the other side of the table.") },
        { who: "bianca", text: L("Viola, c'è una cosa che devo dirti. Il messaggio che Michele mi lasciò quella notte... non era per me. Era per te. Io ho solo promesso di consegnartelo.", "Viola, there is something I must tell you. The message Michele left me that night... it wasn't for me. It was for you. I only promised to deliver it.") },
        { who: "viola", text: L("Per me?", "For me?") },
        { who: "bianca", text: L("Voleva dirtelo lui, quando tornava. Poi la neve è venuta giù, e lui non è tornato. Ogni notte l'ho trasmesso nella speranza che qualcuno, prima o poi, mi rispondesse. Ecco perché il punto di domanda.", "He wanted to tell you himself, when he came back. Then the snow came down, and he didn't come back. Every night I transmitted it in the hope that someone, sooner or later, would answer me. That is why the question mark.") }
      ]),
      lesson("l20"),
      scene("n4-e", [
        { who: "narrator", text: L("Bianca comincia a trasmettere il messaggio. Ogni lettera è un passo nella neve. Tu la scrivi sul quaderno, con la matita, mentre la lampada a petrolio illumina appena il foglio.", "Bianca begins to transmit the message. Every letter is a step through the snow. You write it in the notebook, in pencil, while the oil lamp barely lights the page.") },
        { who: "narrator", text: L("Quando il segnale finisce, la stanza è silenziosa. Briciola ha gli occhi aperti. Fuori, il vento sembra essersi fermato per ascoltare.", "When the signal ends, the room is silent. Briciola's eyes are open. Outside, the wind seems to have stopped to listen.") },
        { who: "viola", text: L("Aria serena. Papà, l'aria è serena.", "Clear air. Dad, the air is clear.") }
      ]),
      lesson("l21"),
      scene("n4-f", [
        { who: "viola", text: L("Riprendo il tasto. Q T H 4 6 1 2. Poi il mio nominativo, e che siamo in due. Poi 73. Non so se è un addio. So che è quello che ho.", "I take the key again. Q T H 4 6 1 2. Then my callsign, and that there are two of us. Then 73. I don't know if it is a goodbye. I know it is what I have.") },
        { who: "narrator", text: L("Dall'altra parte, dopo un tempo lunghissimo, arriva un solo punto. Poi una linea. Poi un punto. R. Ricevuto.", "On the other side, after a very long time, comes a single dot. Then a dash. Then a dot. R. Received.") },
        { who: "sandro", text: L("Ronciglio, inteso. Pista vecchia, baita oltre il passo. Arriviamo prima dell'alba. Viola... tua padre sarebbe fiero di te. Io lo sono.", "Ronciglio, understood. Old track, cabin beyond the pass. We'll be there before dawn. Viola... your father would be proud of you. I am.") },
        { who: "narrator", text: L("Briciola salta sul tavolo e si addormenta proprio sul tasto. La batteria regge. La lampada del tasto pulsa piano, come un cuore che ha smesso di avere paura.", "Briciola jumps onto the table and falls asleep right on the key. The battery holds. The key lamp pulses softly, like a heart that has stopped being afraid.") }
      ])
    ],
    outro: [
      { who: "narrator", text: L("Quarta notte. La bufera passa. Sul vetro della finestra, il ghiaccio comincia a sciogliersi in rivoli sottili.", "Fourth night. The blizzard passes. On the window pane, the ice begins to melt into thin rivulets.") }
    ]
  },
  {
    id: "notte5", number: 5,
    title: L("Alba", "Dawn"),
    subtitle: L("La stazione non chiude. Cambia soltanto voce.", "The station does not close. It only changes voice."),
    epigraph: L("«Il silenzio, dopo che hai imparato ad ascoltare, non fa più paura.»", "“Silence, once you have learned to listen, is no longer frightening.”"),
    date: L("24 dicembre 1987 — ore 06:40", "24 December 1987 — 06:40"),
    mood: "dawn",
    blocks: [
      scene("n5-a", [
        { who: "narrator", text: L("All'alba il cielo si apre in una striscia rosa sopra il crinale. La neve cessa. Dalla valle sale un silenzio grande, morbido, come un respiro che si libera.", "At dawn the sky opens into a pink strip above the ridge. The snow stops. From the valley rises a great, soft silence, like a breath finally released."), focus: "window" },
        { who: "narrator", text: L("Poco dopo, al limitare del bosco, compaiono tre sagome scure. Sandro è davanti, con la giacca rossa del soccorso. Dietro di lui, avvolta in due coperte, cammina una donna minuta con gli occhi chiari e quasi spenti.", "A little later, at the edge of the wood, three dark figures appear. Sandro is in front, in the red rescue jacket. Behind him, wrapped in two blankets, walks a small woman with pale, almost faded eyes.") },
        { who: "sandro", text: L("L'abbiamo trovata. La baita era mezza sotto la neve, ma lei era sveglia, con la radio in grembo. Dice che non poteva addormentarsi finché non avesse saputo che eri al sicuro.", "We found her. The cabin was half under the snow, but she was awake, with the radio in her lap. She said she couldn't sleep until she knew you were safe.") },
        { who: "bianca", text: L("Mi hai risposto, ragazza. Trent'anni che parlavo al buio, e alla fine qualcuno mi ha risposto.", "You answered me, girl. Thirty years talking in the dark, and in the end someone answered me.") }
      ]),
      lesson("l22"),
      scene("n5-b", [
        { who: "narrator", text: L("Bianca siede accanto alla stufa, con Briciola sulle ginocchia. Non vede quasi più, ma le sue dita trovano il tasto come se fosse la cosa più naturale del mondo.", "Bianca sits by the stove, with Briciola on her lap. She can hardly see anymore, but her fingers find the key as if it were the most natural thing in the world."), focus: "cat" },
        { who: "bianca", text: L("Mi chiamo Bianca. Ero la telegrafista del Rifugio Valchiusa. Michele veniva su da queste parti a cercare il silenzio. Io gli parlavo del mare, lui mi parlava di te.", "My name is Bianca. I was the telegraphist at Valchiusa Shelter. Michele came up here looking for silence. I told him about the sea, he told me about you.") },
        { who: "viola", text: L("Perché non è mai venuto a trovarla?", "Why did he never come to visit you?") },
        { who: "bianca", text: L("Perché io non gliel'ho mai chiesto. Certe volte l'amicizia è una frequenza: la lasci accesa, e sai che dall'altra parte c'è qualcuno. Non serve vederlo per non essere soli.", "Because I never asked him to. Sometimes friendship is a frequency: you leave it on, and you know someone is there. You don't need to see them not to be alone.") }
      ]),
      lesson("l23"),
      scene("n5-c", [
        { who: "sandro", text: L("Viola, ho parlato con il direttore della scuola. I ragazzi del paese vogliono imparare il Morse, e non c'è nessuno che glielo insegni. La stazione può restare aperta. Come aula.", "Viola, I spoke with the school headmaster. The kids in the village want to learn Morse, and there is nobody to teach them. The station can stay open. As a classroom.") },
        { who: "viola", text: L("Come aula?", "As a classroom?") },
        { who: "bianca", text: L("Tu hai la mano leggera. Io ho trent'anni di orecchio. E la gatta, a quanto pare, ha già il posto migliore.", "You have a light hand. I have thirty years of ear. And the cat, apparently, already has the best seat.") },
        { who: "narrator", text: L("Sulla mensola, accanto alla foto di Michele, c'è un quaderno nuovo, ancora con le pagine bianche. Briciola lo annusa e poi ci si siede sopra.", "On the shelf, beside Michele's photo, is a new notebook, pages still blank. Briciola sniffs it and sits on it.") }
      ]),
      lesson("l24"),
      finale("finale-key"),
      scene("n5-d", [
        { who: "narrator", text: L("Prima di sera, accendi la radio per l'ultimo messaggio di questa storia. Non è un SOS. È una chiamata a tutti, lenta e chiara. Sulla frequenza risponde subito una voce che conosci.", "Before evening, you switch on the radio for the last message of this story. It is not an SOS. It is a call to everyone, slow and clear. On the frequency, a voice you know answers at once.") },
        { who: "michele", text: L("I4RON DE MICHELE. ARIA SERENA. 73, VIOLA. K.", "I4RON DE MICHELE. ARIA SERENA. 73, VIOLA. K.") },
        { who: "viola", text: L("ARIA SERENA. 73, papà. Ricevuto.", "ARIA SERENA. 73, Dad. Received.") },
        { who: "narrator", text: L("Spegni il tasto. Il silenzio, adesso, non fa paura: è pieno di tutte le voci che hai imparato a sentire. Fuori, sul crinale, il cielo è del colore delle cose che cominciano.", "You release the key. Silence, now, is not frightening: it is full of all the voices you have learned to hear. Outside, above the ridge, the sky is the colour of things beginning.") }
      ])
    ],
    outro: [
      { who: "narrator", text: L("Quinta notte. La stazione ha una luce accesa alla finestra. Sulla porta, una targhetta nuova: SCUOLA RADIO RONCIGLIO.", "Fifth night. The station has a light on in the window. On the door, a new plaque: RONCIGLIO RADIO SCHOOL.") }
    ]
  }
];

export const NIGHT_BY_NUMBER: Record<number, Night> = Object.fromEntries(NIGHTS.map((n) => [n.number, n]));

export const NOTES: StoryNote[] = [
  { id: "n-station", night: 1, title: L("La stazione", "The station"), text: L("Baita di pietra e legno a quota 1456, sul crinale di Ronciglio. Una radio a valvole, un tasto in ottone, una stufa che mangia legna e racconta storie. Michele la chiamava «il posto dove il silenzio ha una voce».", "A cabin of stone and wood at altitude 1456, on the Ronciglio ridge. A valve radio, a brass key, a stove that eats firewood and tells stories. Michele called it “the place where silence has a voice”.") },
  { id: "n-briciola", night: 1, title: L("Briciola", "Briciola"), text: L("Gatta color biscotto, arrivata alla stazione tre inverni fa. Dorme sul quaderno, sul tasto e sulle ginocchia di chiunque stia fermo abbastanza a lungo. Secondo Michele, è lei il vero direttore della stazione.", "A biscuit-coloured cat who arrived at the station three winters ago. She sleeps on the notebook, on the key, and on the lap of anyone who stays still long enough. According to Michele, she is the real station manager.") },
  { id: "n-notebook", night: 2, title: L("Il quaderno del guardiano", "The keeper's notebook"), text: L("Diario di Michele, copertina di tela blu. Contiene tutte le lettere Morse, disegni di antenne e una frase cerchiata: «Se stasera non torno, continua ad ascoltare. Qualcuno chiamerà».", "Michele's diary, blue cloth cover. It holds every Morse letter, drawings of antennas and one circled sentence: “If I don't come back tonight, keep listening. Someone will call.”") },
  { id: "n-photo", night: 2, lesson: "l08", title: L("La fotografia del 1969", "The 1969 photograph"), text: L("Michele giovane, maglione rosso, accanto a una donna che ride con la testa china. Sul retro: «Ronciglio, estate 1969 — B.».", "Michele young, in a red sweater, beside a woman laughing with her head down. On the back: “Ronciglio, summer 1969 — B.”. ") },
  { id: "n-bianca", night: 2, title: L("La voce della valle", "The voice of the valley"), text: L("Bianca, ex telegrafista del Rifugio Valchiusa. Quasi cieca, vive sola oltre il passo. Ogni sera alle 23:40 accende la radio e trasmette lo stesso messaggio, aspettando una risposta.", "Bianca, former telegraphist at Valchiusa Shelter. Almost blind, she lives alone beyond the pass. Every evening at 23:40 she turns on the radio and transmits the same message, waiting for an answer.") },
  { id: "n-coordinates", night: 3, title: L("Coordinate 4612", "Coordinates 4612"), text: L("La baita di Bianca si trova oltre il passo, a quota 1462. Con la strada franata, l'unico accesso è la vecchia pista dei soccorritori.", "Bianca's cabin lies beyond the pass, at altitude 1462. With the road slid shut, the only way in is the old rescue track.") },
  { id: "n-crank", night: 3, title: L("La manovella", "The hand crank"), text: L("Il generatore della stazione cede durante la bufera. Una batteria di riserva e una manovella a dinamo tengono in vita la radio: ogni giro di manovella regala qualche minuto di voce.", "The station generator fails during the storm. A backup battery and a hand-crank dynamo keep the radio alive: every turn of the crank buys a few more minutes of voice.") },
  { id: "n-clear-air", night: 4, title: L("Aria Serena", "Clear Air"), text: L("Il messaggio che Michele lasciò a Bianca, destinato a Viola: «Aria serena». Non un addio, ma una promessa: quando l'aria è serena, ci si sente anche da lontano.", "The message Michele left with Bianca, meant for Viola: “Clear air”. Not a goodbye, but a promise: when the air is clear, you can hear each other even from far away.") },
  { id: "n-valley", night: 4, title: L("Il paese sotto", "The village below"), text: L("Sandro e i soccorritori partono nella notte lungo la pista vecchia. Alle prime luci raggiungono la baita: Bianca è viva, con la radio in grembo e Briciola che dorme sul tasto.", "Sandro and the rescuers set out at night along the old track. At first light they reach the cabin: Bianca is alive, with the radio in her lap and Briciola asleep on the key.") },
  { id: "n-school", night: 5, title: L("Scuola Radio Ronciglio", "Ronciglio Radio School"), text: L("La stazione non chiude: diventa una piccola scuola radio. Viola insegna il tasto, Bianca insegna l'ascolto. Sulla porta, una targhetta nuova: SCUOLA RADIO RONCIGLIO.", "The station does not close: it becomes a small radio school. Viola teaches the key, Bianca teaches listening. On the door, a new plaque: RONCIGLIO RADIO SCHOOL.") }
];

export const INTRO: Loc[] = [
  L("Dicembre 1987. A diciassette anni, Viola sale alla Stazione Radio Ronciglio per imballare le cose di suo padre Michele, operatore radio e soccorritore morto in montagna due inverni prima. La stazione chiuderà domani.", "December 1987. At seventeen, Viola goes up to Radio Ronciglio Station to pack up the things of her father Michele, radio operator and rescuer who died in the mountains two winters before. The station closes tomorrow."),
  L("Ma alle 23:40, dal crinale opposto, arriva un segnale: ··· ——— ···. Qualcuno, nella neve, chiama. E per rispondere Viola dovrà imparare il Morse: ascoltare, riconoscere, scrivere al tasto, capire.", "But at 23:40, from the opposite ridge, a signal arrives: ··· ——— ···. Someone out in the snow is calling. To answer, Viola must learn Morse: listen, recognise, write on the key, understand."),
  L("Un tasto. Cinque notti. Una voce che non ha mai smesso di aspettare.", "One key. Five nights. A voice that never stopped waiting.")
];

export const ENDING_CODES = ["CQ CQ DE I4RON K", "ARIA SERENA", "73 TU"];

export interface EndingVariant {
  id: string;
  heading: Loc;
  text: Loc;
}

export const ENDING_PARAGRAPHS: Loc[] = [
  L("All'alba del 24 dicembre, la neve smette di cadere. Sandro e i soccorritori raggiungono la baita oltre il passo: Bianca è viva, avvolta in due coperte, con la radio ancora accesa. Accanto a lei, la gatta della stazione dorme sul tasto come se avesse fatto la guardia tutta la notte.", "At dawn on 24 December, the snow stops falling. Sandro and the rescuers reach the cabin beyond the pass: Bianca is alive, wrapped in two blankets, her radio still on. Beside her, the station cat sleeps on the key as if she had stood guard all night."),
  L("La stazione non chiude. Il paese sotto scopre che un tasto in ottone può portare una voce attraverso la bufera, e i ragazzi vengono a imparare. Viola insegna il Morse; Bianca, che non vede quasi più, insegna ad ascoltare.", "The station does not close. The village below discovers that a brass key can carry a voice through the blizzard, and the children come to learn. Viola teaches Morse; Bianca, who can hardly see anymore, teaches how to listen."),
  L("Il messaggio di Michele non era un addio. Era un modo di dire: sono qui, quando l'aria è serena. Stanotte l'aria è serena. E per la prima volta da due inverni, Viola non ha paura del silenzio.", "Michele's message was not a goodbye. It was a way of saying: I am here, when the air is clear. Tonight the air is clear. And for the first time in two winters, Viola is not afraid of silence.")
];

export const ENDING_VARIANTS: EndingVariant[] = [
  {
    id: "master",
    heading: L("Maestra di ascolto", "Master of listening"),
    text: L("Hai portato quasi tutte le lettere e i numeri al livello di padronanza. Sulla porta della stazione, accanto alla targhetta nuova, qualcuno ha appeso un ritaglio di giornale: «A Ronciglio una diciassettenne insegna il Morse». Sotto, a matita, una sola parola: «Bravissima». La grafia è di Michele, o forse è solo quella di chi ha imparato a scrivere come lui.", "You brought almost every letter and digit to mastery. On the station door, beside the new plaque, someone has pinned a newspaper clipping: “In Ronciglio a seventeen-year-old teaches Morse”. Under it, in pencil, one word: “Bravissima”. The handwriting is Michele's, or perhaps it is simply that of someone who learned to write like him.")
  },
  {
    id: "patient",
    heading: L("Voce paziente", "Patient voice"),
    text: L("Non hai ancora imparato tutto l'alfabeto, ma hai imparato la cosa più difficile: restare sulla frequenza. Sulla porta della stazione, accanto alla targhetta nuova, c'è un quaderno con una sola frase: «Qui si può sbagliare, e si può riprovare».", "You haven't learned the whole alphabet yet, but you have learned the hardest thing: staying on the frequency. On the station door, beside the new plaque, hangs a notebook with a single sentence: “Here you may make mistakes, and you may try again”. ")
  },
  {
    id: "plaque",
    heading: L("La targa di Ronciglio", "The Ronciglio plaque"),
    text: L("Hai decodificato tutti i messaggi facoltativi nascosti nella storia. Il comune fa restaurare l'antenna e mette una targa in ottone: «Stazione Radio Ronciglio — qui il silenzio ha una voce». La notte dell'inaugurazione, qualcuno trasmette 73 dalla collina.", "You decoded every optional message hidden in the story. The town council restores the antenna and mounts a brass plaque: “Radio Ronciglio Station — here silence has a voice”. On the night of the opening, someone transmits 73 from the hill.")
  },
  {
    id: "lantern",
    heading: L("La luce lasciata accesa", "The light left on"),
    text: L("Non hai decodificato tutti i messaggi facoltativi, ma non importa: la lampada del tasto resta accesa sulla finestra della stazione. Chi passa sul crinale, di notte, sa che c'è qualcuno che ascolta. Briciola dorme sul tasto, come sempre.", "You didn't decode every optional message, but it doesn't matter: the key lamp stays lit in the station window. Anyone crossing the ridge at night knows someone is listening. Briciola sleeps on the key, as always.")
  }
];

export const PRACTICE_LABELS = {
  speed: L("Ascolto rapido", "Quick listening"),
  free: L("Tasto libero", "Free key"),
  qso: L("QSO guidato", "Guided QSO"),
  daily: L("Sfida del giorno", "Daily challenge"),
  review: L("Ripasso adattivo", "Adaptive review")
};

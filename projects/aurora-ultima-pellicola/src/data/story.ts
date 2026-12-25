import type {
  Chapter,
  Character,
  CharacterId,
  Dialogue,
  Ending,
  Hotspot,
  JournalEntry,
  Localized,
  StoryChoice,
  StoryNode
} from "./types";

const L = (it: string, en: string): Localized => ({ it, en });

const line = (
  id: string,
  speaker: CharacterId,
  it: string,
  en: string,
  extra: Partial<StoryNode> = {}
): StoryNode => ({ id, speaker, text: L(it, en), ...extra });

const pick = (id: string, it: string, en: string, extra: Partial<StoryChoice> = {}): StoryChoice => ({
  id,
  text: L(it, en),
  ...extra
});

const REWIND_HINT = L(
  "Puoi riavvolgere la scena: i fotogrammi restano, e questa volta puoi scegliere l'altra risposta.",
  "You can rewind the scene: frames stay, and this time you can choose the other reply."
);

const talk = (
  id: string,
  chapter: Chapter["id"],
  label: Localized,
  hint: Localized,
  position: [number, number, number],
  radius: number,
  dialogueId: string,
  kind: Hotspot["kind"] = "talk"
): Hotspot => ({ id, chapter, label, hint, position, radius, dialogueId, kind });

/* ------------------------------------------------------------ characters */

export const CHARACTERS: Record<CharacterId, Character> = {
  ada: {
    id: "ada",
    name: L("Ada", "Ada"),
    role: L("Proiezionista in prova", "Apprentice projectionist"),
    color: 0xd9a05a,
    accent: 0xf2b45e,
    bio: L(
      "Diciannove anni, figlia del proiezionista. Ha il posto in una scuola di cinema a Roma e un treno alle 6:40 di domenica mattina.",
      "Nineteen, the projectionist's daughter. She has a place at a film school in Rome and a train at 6:40 on Sunday morning."
    )
  },
  ettore: {
    id: "ettore",
    name: L("Ettore", "Ettore"),
    role: L("Proiezionista del Cinema Aurora", "Projectionist of Cinema Aurora"),
    color: 0x9a6a4a,
    accent: 0xe8b06a,
    bio: L(
      "Trent'anni in cabina, mani sicure e occhi che si stanno spegnendo. Sta perdendo la vista e non l'ha detto a nessuno.",
      "Thirty years in the booth, steady hands and eyes that are going dark. He is losing his sight and has told no one."
    )
  },
  nino: {
    id: "nino",
    name: L("Nino", "Nino"),
    role: L("Meccanico della bottega Ferraresi", "Mechanic at Ferraresi's workshop"),
    color: 0x4f7fa6,
    accent: 0x7fb8d9,
    bio: L(
      "Venti anni, amico d'infanzia di Ada. Di notte ha rimesso a nuovo le poltrone del cinema, senza dirlo a nessuno.",
      "Twenty, Ada's childhood friend. At night he secretly repaired every seat in the cinema."
    )
  },
  pia: {
    id: "pia",
    name: L("Signora Pia", "Signora Pia"),
    role: L("Spettatrice della fila sei", "Row-six regular"),
    color: 0xb05a6a,
    accent: 0xe08a9a,
    bio: L(
      "Compra due biglietti da trentadue anni: uno per sé, uno per Fulvio, il fidanzato conosciuto in fila sei nel 1936.",
      "She has bought two tickets for thirty-two years: one for herself, one for Fulvio, whom she met in row six in 1936."
    )
  },
  mimo: {
    id: "mimo",
    name: L("Mimo", "Mimo"),
    role: L("Pianista del Cinema Aurora", "Pianist of Cinema Aurora"),
    color: 0x7a6a9a,
    accent: 0xb8a4e0,
    bio: L(
      "Ottantadue anni, ha accompagnato i film muti e gli intervalli. Le mani ricordano melodie che la memoria ha smarrito.",
      "Eighty-two, he accompanied silent films and intervals. His hands remember melodies his memory has misplaced."
    )
  },
  narrator: {
    id: "narrator",
    name: L("", ""),
    role: L("", ""),
    color: 0x4a4058,
    accent: 0xf2b45e,
    bio: L("", "")
  }
};

/* ------------------------------------------------------------ chapter I */

const D1_ETTORE: Dialogue = {
  id: "d1_ettore",
  chapter: "cabina",
  title: L("La prova della luce", "Testing the light"),
  start: "ette1",
  nodes: [
    line(
      "ette1",
      "narrator",
      "La lampada del proiettore scalda l'aria come una stufa accesa. Ettore sta infilando la pellicola nel corridoio, ma la sua mano indugia sull'etichetta.",
      "The projector lamp heats the air like a lit stove. Ettore is threading the film through the gate, but his hand hesitates on the label.",
      { next: "ette2" }
    ),
    line(
      "ette2",
      "ettore",
      "Bobina tre, etichetta blu. Passamela, Ada. E controlla che il fotogramma sia dritto: stasera non possiamo permetterci un fuori quadro.",
      "Reel three, blue label. Pass it to me, Ada. And check that the frame is straight: tonight we can't afford a single slipped frame.",
      {
        next: "ette3",
        variants: [
          {
            requires: { facts: ["etichettaRossa"] },
            text: L(
              "Bobina tre, etichetta blu. — Si ferma, la mano a mezz'aria. — Perché hai la faccia di chi ha già frugato nell'armadio, Ada?",
              "Reel three, blue label. — He stops, hand in mid-air. — Why do you have the face of someone who's already been rummaging in the cabinet, Ada?"
            )
          }
        ]
      }
    ),
    line(
      "ette3",
      "ada",
      "L'etichetta è rossa, papà. Quella blu è nella cassa accanto.",
      "The label is red, Dad. The blue one is in the crate next to it.",
      { next: "ette4" }
    ),
    line(
      "ette4",
      "narrator",
      "Ettore strizza gli occhi. Per un istante la luce della lampada gli passa davanti e lui si volta, come punto da uno spillo.",
      "Ettore squints. For a moment the lamp light crosses his face and he turns away, as if stung.",
      { next: "ette5" }
    ),
    line(
      "ette5",
      "ettore",
      "Sarà la stanchezza. Trent'anni in cabina ti consumano anche il vetro degli occhi.",
      "It must be tiredness. Thirty years in a booth wear out the glass of your eyes too.",
      { next: "ette6" }
    ),
    line(
      "ette6",
      "narrator",
      "Il respiro di Ettore si fa corto. Sul ripiano ci sono le gocce che usa quando crede che nessuno lo veda.",
      "Ettore's breath shortens. On the shelf sits the bottle of drops he uses when he thinks no one is looking.",
      {
        rewindHint: REWIND_HINT,
        choices: [
          pick("chiedi", "«Papà, che cosa ti sta succedendo?»", "“Dad, what's happening to you?”", {
            tone: "gentle",
            next: "ette7a"
          }),
          pick("fingi", "Fingi di non aver visto.", "Pretend you didn't see.", {
            tone: "bold",
            next: "ette7b"
          })
        ]
      }
    ),
    line(
      "ette7a",
      "ettore",
      "C'è che da mesi il mondo mi arriva sfocato, Ada. I contorni si sciolgono come pellicola bagnata. Per questo ti ho chiesto di salire in cabina, stasera.",
      "For months now the world has reached me out of focus, Ada. Edges melt like wet film. That's why I asked you up to the booth tonight.",
      { effects: { facts: ["vistaEttore"] }, next: "ette9" }
    ),
    line(
      "ette7b",
      "ettore",
      "Non c'è niente da vedere. Solo un po' di polvere. — Poi, più piano: — Lo sai che se mi guardi troppo da vicino, mi tremano le mani?",
      "There's nothing to see. Just a bit of dust. — Then, quieter: — You know that if you stare too closely, my hands start to shake?",
      { next: "ette7c" }
    ),
    line(
      "ette7c",
      "narrator",
      "Si sbaglia. Da vicino, le pupille di Ettore sono due lune spente. Anche senza guardare, Ada lo sa: suo padre sta perdendo la vista.",
      "He's wrong. Up close, Ettore's pupils are two dead moons. Even without looking, Ada knows: her father is losing his sight.",
      { effects: { facts: ["vistaEttore"] }, next: "ette9" }
    ),
    line(
      "ette9",
      "ettore",
      "Domenica chiudiamo. Lunedì portano via le macchine. E tu hai un treno alle 6:40. — Si schiarisce la voce. — Stasera, però, la luce deve essere perfetta. Anche se non la vedrò bene.",
      "Sunday we close. Monday they take the machines away. And you have a train at 6:40. — He clears his throat. — Tonight, though, the light must be perfect. Even if I won't see it properly.",
      { effects: { facts: ["giuramentoRoma"] }, next: "ette10" }
    ),
    line("ette10", "ada", "La luce sarà perfetta, papà.", "The light will be perfect, Dad.")
  ],
  onEnd: { flags: ["chapterComplete:cabina"] }
};

const D1_FOTO: Dialogue = {
  id: "d1_foto",
  chapter: "cabina",
  title: L("La fotografia in cornice", "The framed photograph"),
  start: "foto1",
  retryable: true,
  nodes: [
    line(
      "foto1",
      "narrator",
      "Una fotografia ingiallita: una donna giovane in piedi davanti al proiettore, un foulard rosso e un sorriso rivolto proprio alla lampada.",
      "A yellowed photograph: a young woman standing in front of the projector, a red scarf and a smile aimed straight at the lamp.",
      { next: "foto2" }
    ),
    line(
      "foto2",
      "ada",
      "Mamma. Con quel foulard che portava anche il mio primo giorno di scuola.",
      "Mum. Wearing the same scarf she wore on my first day of school.",
      { next: "foto3" }
    ),
    line(
      "foto3",
      "narrator",
      "Sul retro, con la matita di Ettore: «Liliana in cabina, giugno 1949. La prima volta che il proiettore non si è inceppato».",
      "On the back, in Ettore's pencil: “Liliana in the booth, June 1949. The first time the projector didn't jam.”",
      { effects: { facts: ["madreLiliana"] } }
    )
  ]
};

const D1_ARMADIO: Dialogue = {
  id: "d1_armadio",
  chapter: "cabina",
  title: L("L'armadio delle bobine", "The reel cabinet"),
  start: "arm1",
  retryable: true,
  nodes: [
    line(
      "arm1",
      "narrator",
      "L'armadio odora di naftalina e acetato. Etichette, numeri, date. In fondo, fuori posto, una bobina senza numero: nastro adesivo rosso e una scritta a matita.",
      "The cabinet smells of mothballs and acetate. Labels, numbers, dates. At the back, out of place, a reel with no number: red tape and a pencil inscription.",
      { next: "arm2" }
    ),
    line("arm2", "ada", "«AURORA — NON PROIETTARE». Calligrafia di mio padre.", "“AURORA — DO NOT PROJECT.” My father's handwriting.", {
      effects: { facts: ["etichettaRossa"] },
      next: "arm3"
    }),
    line(
      "arm3",
      "narrator",
      "Sotto l'etichetta, una data di tre giorni fa. E un graffio sulla latta, come se qualcuno avesse provato ad aprirla e si fosse fermato.",
      "Under the label, a date from three days ago. And a scratch on the tin, as if someone had tried to open it and stopped."
    )
  ]
};

const D1_PROIETTORE: Dialogue = {
  id: "d1_proiettore",
  chapter: "cabina",
  title: L("Il proiettore", "The projector"),
  start: "pro1",
  retryable: true,
  nodes: [
    line(
      "pro1",
      "narrator",
      "Un Impero a 35 millimetri, ottone e ghisa, con più anni di Ada e meno pazienza di lei. Il quadro numero sette vibra appena quando la lampada si accende.",
      "An Impero 35-millimetre, brass and cast iron, older than Ada and with less patience than she has. Lamp housing number seven trembles slightly when it lights.",
      { next: "pro2" }
    ),
    line(
      "pro2",
      "ada",
      "Trentacinque millimetri. Ventiquattro fotogrammi al secondo. Un metro e mezzo di pellicola che brucia se la lampada si surriscalda.",
      "Thirty-five millimetres. Twenty-four frames per second. A metre and a half of film that burns if the lamp overheats.",
      { effects: { facts: ["lampadaCalda"] }, next: "pro3" }
    ),
    line(
      "pro3",
      "narrator",
      "Il condotto di raffreddamento ha una crepa. Ettore l'ha tappata con nastro da elettricista e una preghiera.",
      "The cooling duct has a crack. Ettore patched it with electrical tape and a prayer."
    )
  ]
};

const D1_BORSA: Dialogue = {
  id: "d1_borsa",
  chapter: "cabina",
  title: L("La borsa vicino alla porta", "The bag by the door"),
  start: "borsa1",
  retryable: true,
  nodes: [
    line(
      "borsa1",
      "narrator",
      "La valigia di Ada è già pronta. Sopra, tenuto da un fermaglio di ottone, il foglio della Scuola di Cinematografia di Roma.",
      "Ada's suitcase is already packed. On top, held by a brass clip, the letter from the Film School in Rome.",
      { effects: { facts: ["letteraRoma"] }, next: "borsa2" }
    ),
    line(
      "borsa2",
      "ada",
      "«Ammissione confermata. Inizio corsi: 1 ottobre 1968.» Se prendo il treno delle 6:40, Roma è a sei ore e a una vita di distanza.",
      "“Admission confirmed. Term begins: 1 October 1968.” If I catch the 6:40 train, Rome is six hours and a lifetime away."
    )
  ]
};

const D1_FINESTRA: Dialogue = {
  id: "d1_finestra",
  chapter: "cabina",
  title: L("Lo spioncino sulla sala", "The porthole over the hall"),
  start: "fin1",
  retryable: true,
  nodes: [
    line(
      "fin1",
      "narrator",
      "Dal vetro della cabina si vede la sala come dal fondo di un pozzo: file di poltrone vuote, il sipario chiuso, una lampada di servizio accesa accanto al pianoforte.",
      "Through the booth glass the hall looks like the bottom of a well: rows of empty seats, the closed curtain, a house light on beside the piano.",
      { next: "fin2" }
    ),
    line("fin2", "ada", "Da qui ho visto crescere Vignale. Un fotogramma alla volta.", "From here I've watched Vignale grow. One frame at a time.")
  ]
};

/* ------------------------------------------------------------ chapter II */

const D2_NINO: Dialogue = {
  id: "d2_nino",
  chapter: "paese",
  title: L("Le sedie di velluto", "The velvet seats"),
  start: "nino1",
  nodes: [
    line(
      "nino1",
      "narrator",
      "Nino è accanto alla fontana, con le mani sporche di grasso e il cacciavite infilato nella tasca della camicia. Quando vede Ada, si asciuga i palmi sui pantaloni.",
      "Nino is by the fountain, hands greasy, a screwdriver in his shirt pocket. When he sees Ada, he wipes his palms on his trousers.",
      { next: "nino2" }
    ),
    line(
      "nino2",
      "nino",
      "Non guardarmi così. Le ho solo... oliate. Un po'. Le sedie.",
      "Don't look at me like that. I just... oiled them. A little. The seats.",
      { next: "nino3" }
    ),
    line("nino3", "ada", "Hai rifatto le molle di tutte le file. Da solo. Di notte.", "You replaced the springs in every row. Alone. At night.", {
      next: "nino4"
    }),
    line(
      "nino4",
      "nino",
      "Se lo dicevo a tuo padre, mi cacciava. Dice che in cabina ci vanno solo i proiezionisti. — ride piano — E poi il velluto della fila cinque cigolava sempre nei punti tristi.",
      "If I told your father, he'd throw me out. Says only projectionists belong in the booth. — he laughs softly — Besides, the velvet in row five always creaked at the sad parts.",
      { next: "nino5" }
    ),
    line(
      "nino5",
      "narrator",
      "Nino guarda le sue mani, poi la facciata del cinema. Sotto il neon spento, il velluto rosso sembra più vivo che mai.",
      "Nino looks at his hands, then at the cinema front. Beneath the dead neon, the red velvet looks more alive than ever.",
      {
        rewindHint: REWIND_HINT,
        choices: [
          pick("chiedi", "«Perché l'hai fatto?»", "“Why did you do it?”", { tone: "gentle", next: "nino6a" }),
          pick("ringrazia", "«Grazie, Nino. Davvero.»", "“Thank you, Nino. Really.”", { tone: "gentle", next: "nino6b" }),
          pick("padre", "«Tuo padre sarebbe fiero di queste sedie.»", "“Your father would be proud of these seats.”", {
            tone: "memory",
            requires: { facts: ["padreNino"] },
            next: "nino6b"
          })
        ]
      }
    ),
    line(
      "nino6a",
      "nino",
      "Perché quando parti, Vignale resta qui. E io volevo che l'ultima sera qualcuno potesse sedersi senza sentire scricchiolare sotto. — si stringe nelle spalle — Anche se quel qualcuno non sono io.",
      "Because when you leave, Vignale stays here. And I wanted the last night to let someone sit down without hearing a creak underneath. — he shrugs — Even if that someone isn't me.",
      { effects: { facts: ["sedieNino"] }, next: "nino7" }
    ),
    line(
      "nino6b",
      "nino",
      "Non c'è niente da ringraziare. Una mano lava l'altra, no? — Si guarda le scarpe. — Se resti stasera, ti faccio vedere come ho sistemato la fila sei.",
      "Nothing to thank me for. One hand washes the other, right? — He looks at his shoes. — If you stay tonight, I'll show you how I fixed row six.",
      { effects: { flags: ["ninoFiducia"] }, next: "nino7" }
    ),
    line("nino7", "ada", "Domani mattina prendo il treno delle 6:40.", "Tomorrow morning I'm taking the 6:40 train.", { next: "nino8" }),
    line(
      "nino8",
      "nino",
      "Lo sapevo. — sorride, ma gli occhi restano seri — Allora stasera facciamo in modo che questa sala se la ricordi, Roma o non Roma.",
      "I knew it. — he smiles, but his eyes stay serious — Then tonight let's make sure this hall remembers you, Rome or no Rome."
    )
  ],
  onEnd: { flags: ["chapterComplete:paese"] }
};

const D2_BICI: Dialogue = {
  id: "d2_bici",
  chapter: "paese",
  title: L("La bicicletta di Nino", "Nino's bicycle"),
  start: "bici1",
  retryable: true,
  nodes: [
    line(
      "bici1",
      "narrator",
      "La bicicletta di Nino è appoggiata al muro, carica di scatole di molle e barattoli di vernice. Sul telaio, sotto la ruggine, si legge ancora il nome del padre: BOTTEGA CICLI FERRARESI.",
      "Nino's bicycle leans against the wall, loaded with boxes of springs and tins of paint. On the frame, under the rust, his father's sign still reads: FERRARESI BICYCLE WORKS.",
      { next: "bici2" }
    ),
    line(
      "bici2",
      "ada",
      "Il signor Ferraresi aggiustava biciclette e, la domenica, portava Nino al cinema. Diceva che ogni film è un viaggio andata e ritorno.",
      "Mr Ferraresi mended bicycles and, on Sundays, brought Nino to the pictures. He said every film is a journey there and back.",
      { effects: { facts: ["padreNino"] } }
    )
  ]
};

const D2_INSEGNA: Dialogue = {
  id: "d2_insegna",
  chapter: "paese",
  title: L("L'insegna AURORA", "The AURORA sign"),
  start: "ins1",
  retryable: true,
  nodes: [
    line(
      "ins1",
      "narrator",
      "Le lettere di neon si arrampicano sulla facciata: A-U-R-O-R-A. La U e la R sono spente da mesi. Di sera la facciata sembra dire un'altra parola, qualcosa tra il buio e l'attesa.",
      "Neon letters climb the facade: A-U-R-O-R-A. The U and the R have been dead for months. At dusk the front seems to spell another word, something between darkness and waiting.",
      { next: "ins2" }
    ),
    line(
      "ins2",
      "ada",
      "Nino dice che basterebbe un trasformatore. Il Comune dice che lunedì portano via tutto, quindi non vale la pena.",
      "Nino says one transformer would fix it. The council says they empty the place on Monday, so it isn't worth it.",
      { effects: { facts: ["neonRotto"] } }
    )
  ]
};

const D2_BACHECA: Dialogue = {
  id: "d2_bacheca",
  chapter: "paese",
  title: L("La bacheca dei poster", "The poster board"),
  start: "bac1",
  retryable: true,
  nodes: [
    line(
      "bac1",
      "narrator",
      "Dietro il vetro rigato, i poster degli ultimi film. In basso, un avviso del Comune con un timbro rosso: «Dal 17 giugno la sala comunale sarà adibita a deposito. Si ringrazia la cittadinanza.»",
      "Behind the scratched glass, posters for the last films. Below them, a council notice stamped in red: “From 17 June the municipal hall will be used as a storehouse. The town is thanked for its understanding.”",
      { next: "bac2" }
    ),
    line(
      "bac2",
      "ada",
      "Domenica 16 giugno 1968. L'ultimo spettacolo. Poi solo casse e materassi.",
      "Sunday 16 June 1968. The last show. After that, only crates and mattresses.",
      { effects: { facts: ["lunediSgombero"] } }
    )
  ]
};

const D2_FONTANA: Dialogue = {
  id: "d2_fontana",
  chapter: "paese",
  title: L("La fontana della piazza", "The fountain in the square"),
  start: "fon1",
  retryable: true,
  nodes: [
    line(
      "fon1",
      "narrator",
      "L'acqua della fontana è quasi ferma. Sul bordo, una moneta da cinque lire luccica tra muschio e carta di caramella.",
      "The fountain water is almost still. On the rim, a five-lira coin glints between moss and a sweet wrapper.",
      { next: "fon2" }
    ),
    line(
      "fon2",
      "ada",
      "Da bambina credevo che la fontana fosse il proiettore del paese: buttavo una moneta e aspettavo che il cielo diventasse un film.",
      "As a child I thought the fountain was the town's projector: I dropped a coin and waited for the sky to turn into a film."
    )
  ]
};

/* ------------------------------------------------------------ chapter III */

const D3_PIA: Dialogue = {
  id: "d3_pia",
  chapter: "biglietto",
  title: L("Il secondo biglietto", "The second ticket"),
  start: "pia1",
  nodes: [
    line(
      "pia1",
      "narrator",
      "Signora Pia tiene in grembo due biglietti di cartoncino rosa. La poltrona accanto a lei è vuota, e il velluto è stato spazzolato con cura.",
      "Signora Pia holds two pink cardboard tickets in her lap. The seat next to her is empty, its velvet carefully brushed.",
      { next: "pia2" }
    ),
    line("pia2", "pia", "Buonasera, Ada. Due biglietti, come sempre. Fila sei, posti undici e dodici.", "Good evening, Ada. Two tickets, as always. Row six, seats eleven and twelve.", {
      next: "pia3"
    }),
    line(
      "pia3",
      "ada",
      "Sono trentadue anni che compra due biglietti, signora Pia.",
      "You've been buying two tickets for thirty-two years, Signora Pia.",
      { next: "pia4" }
    ),
    line(
      "pia4",
      "pia",
      "Trentadue. E Fulvio li comprava sempre per primo, per fare il gradito. — sorride al posto vuoto — Diceva che il cinema è l'unico posto dove due persone possono stare vicine senza doversi parlare.",
      "Thirty-two. And Fulvio always bought them first, to play the gentleman. — she smiles at the empty seat — He said the cinema is the only place where two people can sit close without having to talk.",
      { next: "pia5" }
    ),
    line(
      "pia5",
      "narrator",
      "La lampada di servizio accende una luce ambrata sui suoi occhiali. La mano di Pia trema appena, stringendo i due biglietti.",
      "The house light catches her glasses in amber. Pia's hand trembles slightly around the two tickets.",
      {
        rewindHint: REWIND_HINT,
        choices: [
          pick("chiedi", "«Per chi è l'altro biglietto?»", "“Who is the other ticket for?”", { tone: "gentle", next: "pia6a" }),
          pick("seduta", "«Se vuole, stasera mi siedo io accanto a lei.»", "“If you like, I'll sit next to you tonight.”", {
            tone: "gentle",
            next: "pia6b"
          })
        ]
      }
    ),
    line(
      "pia6a",
      "pia",
      "Per Fulvio. Come sempre. Ci siamo conosciuti qui, fila sei: lui mi passò una caramella alla menta durante l'intervallo del '36. — Si sistema gli occhiali. — Non so se stasera avrò il coraggio di lasciare il posto vuoto.",
      "For Fulvio. As always. We met right here, row six: he passed me a mint sweet during the interval of '36. — She straightens her glasses. — I don't know if I'll have the courage to leave the seat empty tonight.",
      { effects: { facts: ["bigliettoPia"] }, next: "pia7" }
    ),
    line(
      "pia6b",
      "pia",
      "Che ragazza seria. — le prende la mano, fredda e leggera come carta velina — No, cara. Il posto è suo. Ma se questa sera la sala resta al buio e tu accendi lo stesso la luce... io resterò seduta. Parola di Pia.",
      "What a serious girl. — she takes Ada's hand, cool and light as tissue paper — No, dear. The seat is his. But if the hall goes dark tonight and you light it anyway... I'll stay seated. Pia's word.",
      { effects: { flags: ["piaFiducia"] }, next: "pia7" }
    ),
    line(
      "pia7",
      "narrator",
      "Pia infila i biglietti nella borsetta, poi li tira fuori di nuovo e li appoggia sul velluto della sedia accanto, come se fossero suoi.",
      "Pia tucks the tickets into her handbag, then takes them out again and lays them on the velvet of the seat beside her, as if they belonged there.",
      { next: "pia8" }
    ),
    line("pia8", "ada", "La fila sei sarà pronta, signora Pia.", "Row six will be ready, Signora Pia.")
  ],
  onEnd: { flags: ["chapterComplete:biglietto"] }
};

const D3_MIMO: Dialogue = {
  id: "d3_mimo",
  chapter: "biglietto",
  title: L("Le mani che ricordano", "The hands that remember"),
  start: "mimo1",
  nodes: [
    line(
      "mimo1",
      "narrator",
      "Il vecchio Mimo è seduto al pianoforte con le dita appoggiate sui tasti, senza suonare. La vernice nera è consumata dove poggiava i polsi.",
      "Old Mimo sits at the piano, fingers resting on the keys without pressing. The black varnish is worn where his wrists used to lie.",
      { next: "mimo2" }
    ),
    line(
      "mimo2",
      "mimo",
      "Sessant'anni fa suonavo mentre scorrevano i film muti. Ora non ricordo più il nome delle cose. Ma le dita sì. Le dita si ricordano da sole.",
      "Sixty years ago I played while the silent films ran. Now I can't recall the names of things. But my fingers do. Fingers remember on their own.",
      { next: "mimo3" }
    ),
    line(
      "mimo3",
      "ada",
      "Ettore dice che stasera le servirà un motivo speciale. Uno che non ha mai suonato.",
      "Ettore says you'll need a special tune tonight. One you've never played.",
      { next: "mimo4" }
    ),
    line(
      "mimo4",
      "mimo",
      "Il motivo della pellicola rossa. Mi ha fatto provare e riprovare, settimana scorsa. — agita le dita — Una melodia semplice, come una ninnananna. Non so dove l'abbia trovata.",
      "The tune for the red reel. He had me practice it over and over last week. — he wiggles his fingers — A simple melody, like a lullaby. I don't know where he found it.",
      { next: "mimo5" }
    ),
    line(
      "mimo5",
      "narrator",
      "Guarda verso il sipario chiuso. Per un momento sembra vedere qualcosa oltre il velluto.",
      "He looks toward the closed curtain. For a moment he seems to see something beyond the velvet.",
      {
        rewindHint: REWIND_HINT,
        choices: [
          pick("chiedi", "«Che cosa suonava quando conobbe mio padre?»", "“What did you play when you first met my father?”", {
            tone: "memory",
            next: "mimo6a"
          }),
          pick("suona", "«Suoni lei, stasera. Alla luce ci penso io.»", "“You play tonight. I'll take care of the light.”", {
            tone: "gentle",
            next: "mimo6b"
          })
        ]
      }
    ),
    line(
      "mimo6a",
      "mimo",
      "Un valzer che si chiamava come una nave. Lui faceva il proiezionista di notte e il marinaio di giorno, vostro padre. — ride piano — La musica tiene ferme le cose che il tempo vorrebbe portarsi via.",
      "A waltz named after a ship. He was a projectionist by night and a sailor by day, your father. — he laughs softly — Music holds still the things time would like to carry off.",
      { effects: { facts: ["pianoMimo"] }, next: "mimo7" }
    ),
    line(
      "mimo6b",
      "mimo",
      "Allora suonerò. Anche se sbaglio un tasto, andrò avanti: una giunta in più non spaventa nessuno.",
      "Then I'll play. Even if I miss a key, I'll keep going: one more splice frightens no one.",
      { effects: { flags: ["mimoFiducia"] }, next: "mimo7" }
    ),
    line("mimo7", "ada", "Grazie, Mimo. Allora la musica sarà sua, stasera.", "Thank you, Mimo. Then the music is yours tonight.")
  ]
};

const D3_SALA: Dialogue = {
  id: "d3_sala",
  chapter: "biglietto",
  title: L("La fila sei", "Row six"),
  start: "sala1",
  retryable: true,
  nodes: [
    line(
      "sala1",
      "narrator",
      "La fila sei è la più vicina allo schermo. Sul bracciolo del posto dodici c'è un graffio a forma di cuore, vecchio di decenni.",
      "Row six is closest to the screen. On the armrest of seat twelve there is a heart scratched long ago.",
      { next: "sala2" }
    ),
    line("sala2", "ada", "Il velluto è stato rifatto da poco: le cuciture sono dritte, le molle non parlano.", "The velvet has just been redone: seams straight, springs silent.")
  ]
};

const D3_SCHERMO: Dialogue = {
  id: "d3_schermo",
  chapter: "biglietto",
  title: L("Lo schermo", "The screen"),
  start: "sch1",
  retryable: true,
  nodes: [
    line(
      "sch1",
      "narrator",
      "Lo schermo è un grande lenzuolo bianco teso sul fondo, con una macchia d'umidità nell'angolo in alto a destra. Il sipario rosso è aperto a metà, come una bocca che sta per parlare.",
      "The screen is a great white sheet stretched across the far wall, a damp stain in the upper right corner. The red curtain hangs half open, like a mouth about to speak.",
      { next: "sch2" }
    ),
    line("sch2", "ada", "Domani sera qui non scorrerà più niente. Solo polvere e luce di strada.", "Tomorrow night nothing will flicker here again. Only dust and street light.")
  ]
};

const D3_LOCANDINE: Dialogue = {
  id: "d3_locandine",
  chapter: "biglietto",
  title: L("Le locandine", "The film posters"),
  start: "loc1",
  retryable: true,
  nodes: [
    line(
      "loc1",
      "narrator",
      "Nel corridoio laterale, le locandine dei film che hanno attraversato questa sala. In fondo, un cartello scritto a mano: «ULTIMO SPETTACOLO — SABATO 16 GIUGNO — ORE 21».",
      "Along the side aisle, posters of the films that passed through this hall. At the end, a hand-lettered sign: “LAST SHOW — SATURDAY 16 JUNE — 9 PM”.",
      { next: "loc2" }
    ),
    line("loc2", "ada", "«La pellicola che brucia», recita il programma. Papà ha scelto il nome lui.", "“The film that burns,” the programme reads. Dad chose the title himself.")
  ]
};

/* ------------------------------------------------------------ chapter IV */

const D4_REEL: Dialogue = {
  id: "d4_reel",
  chapter: "brucia",
  title: L("La pellicola che brucia", "The film that burns"),
  start: "reel1",
  nodes: [
    line(
      "reel1",
      "narrator",
      "La pioggia batte sul tetto della sala come una manciata di sassolini. Dal proiettore arriva un ronzio più cupo del solito: la lampada sta scaldando.",
      "Rain drums on the roof like a handful of pebbles. From the projector comes a deeper hum than usual: the lamp is heating up.",
      { next: "reel2" }
    ),
    line(
      "reel2",
      "ettore",
      "Spegni quel ventilatore, Ada. Non serve. — Ha in mano una bobina avvolta in nastro rosso. — È questa, la pellicola che brucia.",
      "Turn that fan off, Ada. It's no use. — He holds a reel wrapped in red tape in his hands. — This is the film that burns.",
      {
        next: "reel3",
        variants: [
          {
            requires: { facts: ["etichettaRossa"] },
            text: L(
              "Spegni quel ventilatore, Ada. Non serve. — Alza la bobina avvolta nel nastro rosso. — L'avevi già riconosciuta nell'armadio, vero? È questa, la pellicola che brucia.",
              "Turn that fan off, Ada. It's no use. — He lifts the reel wrapped in red tape. — You'd already recognised it in the cabinet, hadn't you? This is the film that burns."
            )
          }
        ]
      }
    ),
    line("reel3", "ada", "«AURORA — NON PROIETTARE.» L'hai scritto tu. Perché la tieni qui, papà?", "“AURORA — DO NOT PROJECT.” You wrote that yourself. Why do you have it here, Dad?", {
      next: "reel4"
    }),
    line(
      "reel4",
      "ettore",
      "Perché non è un film. Sono trent'anni di fotogrammi tagliati dalle code di pellicola che il distributore buttava via. Vignale com'era: Pia che ride con Fulvio, il padre di Nino in bicicletta, tu di due anni in questa cabina. E Liliana.",
      "Because it isn't a film. It's thirty years of frames cut from the ends of reels the distributor threw away. Vignale as it was: Pia laughing with Fulvio, Nino's father on his bicycle, you at two years old in this booth. And Liliana.",
      { effects: { facts: ["reelSegreta"] }, next: "reel5" }
    ),
    line("reel5", "ada", "Mamma.", "Mum.", { next: "reel6" }),
    line(
      "reel6",
      "ettore",
      "Le giunte sono fragili. Se la lampada scalda troppo, il nastro cede e con lui se ne vanno trent'anni di paese. — abbassa la voce — E poi, se la proietto, tu ti sentirai in colpa di partire.",
      "The splices are fragile. If the lamp gets too hot, the tape gives way and thirty years of this town go with it. — he lowers his voice — And besides, if I project it, you'll feel guilty for leaving.",
      { effects: { facts: ["pauraEttore"] }, next: "reel7" }
    ),
    line(
      "reel7",
      "narrator",
      "Un crepitio. Poi l'odore: plastica calda, acetato. La lampada sta cedendo. Nino corre lungo il corridoio con una chiave inglese in mano.",
      "A crackle. Then the smell: hot plastic, acetate. The lamp is giving way. Nino runs up the aisle with a wrench in his hand.",
      { next: "reel8" }
    ),
    line(
      "reel8",
      "nino",
      "Ada! Il condotto è crepato. Se vogliamo proiettare qualcosa stasera, dobbiamo aprire il raffreddamento e bypassare il reostato. Adesso.",
      "Ada! The duct is cracked. If we want to project anything tonight, we have to open the cooling and bypass the rheostat. Now.",
      {
        rewindHint: REWIND_HINT,
        next: "reel10",
        variants: [
          {
            requires: { facts: ["lampadaCalda"] },
            text: L(
              "Ada! Il condotto è crepato, come quando lo guardavi in cabina. Se vogliamo proiettare qualcosa stasera, dobbiamo aprire il raffreddamento e bypassare il reostato. Adesso.",
              "Ada! The duct is cracked, just like when you were looking at it in the booth. If we want to project anything tonight, we have to open the cooling and bypass the rheostat. Now."
            )
          }
        ],
        choices: [
          pick("ripara", "«Reggimi la lampada, Nino. Lo sistemiamo insieme.»", "“Hold the lamp for me, Nino. We'll fix it together.”", {
            tone: "bold",
            next: "reel9a"
          }),
          pick("condotto", "«Il condotto è crepato da mesi. Stringi il reostato e aprimi il passaggio.»", "“The duct has been cracked for months. Tighten the rheostat and open the passage for me.”", {
            tone: "bold",
            requires: { facts: ["lampadaCalda"] },
            next: "reel9a"
          }),
          pick("lascia", "«Spegniamo tutto. Non voglio rischiare la pellicola.»", "“Shut it all down. I won't risk the film.”", {
            tone: "gentle",
            next: "reel9b"
          })
        ]
      }
    ),
    line(
      "reel9a",
      "narrator",
      "Dieci minuti. Nino sfila il reostato, Ada raddrizza il condotto con una lamella di latta. La lampada respira di nuovo, piano, come dopo una corsa.",
      "Ten minutes. Nino slips out the rheostat, Ada straightens the duct with a strip of tin. The lamp breathes again, slowly, like after a run.",
      { effects: { facts: ["lampadaPronta"] }, next: "reel10" }
    ),
    line(
      "reel9b",
      "nino",
      "Allora niente proiezione. — ti guarda negli occhi — Ma se cambi idea, la lampada è qui. Io non vado da nessuna parte.",
      "Then no screening. — he looks you in the eye — But if you change your mind, the lamp is here. I'm not going anywhere.",
      { next: "reel10" }
    ),
    line(
      "reel10",
      "ettore",
      "Ada. — Ettore allunga una mano verso la tua, senza trovarla subito. — Qualunque cosa deciderai stasera, la luce l'hai già accesa tu.",
      "Ada. — Ettore reaches a hand toward yours, not quite finding it. — Whatever you decide tonight, you're the one who has already lit the light."
    )
  ],
  onEnd: { flags: ["chapterComplete:brucia"] }
};

const D4_BOBINA: Dialogue = {
  id: "d4_bobina",
  chapter: "brucia",
  title: L("La bobina rossa", "The red reel"),
  start: "bob1",
  retryable: true,
  nodes: [
    line(
      "bob1",
      "narrator",
      "La bobina segreta è appoggiata sul velluto come un ospite malato. Il nastro rosso nasconde decine di giunte, ognuna con una data a matita.",
      "The secret reel rests on the velvet like an ailing guest. The red tape hides dozens of splices, each with a pencilled date.",
      { next: "bob2" }
    ),
    line(
      "bob2",
      "ada",
      "«Giugno 1936 — Pia e Fulvio.» «Pasqua 1941 — Ferraresi in piazza.» «Aprile 1949 — Liliana e la bambina.»",
      "“June 1936 — Pia and Fulvio.” “Easter 1941 — Ferraresi in the square.” “April 1949 — Liliana and the baby.”",
      { effects: { facts: ["madreLiliana"] }, next: "bob3" }
    ),
    line(
      "bob3",
      "narrator",
      "Tra una giunta e l'altra, una donna con un foulard rosso tiene in braccio una bambina. Liliana. E la bambina sono io.",
      "Between one splice and the next, a woman in a red scarf holds a baby. Liliana. And the baby is me."
    )
  ]
};

const D4_NINO: Dialogue = {
  id: "d4_nino",
  chapter: "brucia",
  title: L("Nino e la lampada", "Nino and the lamp"),
  start: "n4_1",
  retryable: true,
  nodes: [
    line(
      "n4_1",
      "nino",
      "Le ho oliate tutte, sai? Anche quelle in fondo, dove nessuno si siede mai. — si asciuga la fronte — Se stanotte succede un disastro, almeno il velluto è pronto.",
      "I oiled them all, you know? Even the back rows, where nobody ever sits. — he wipes his forehead — If something goes wrong tonight, at least the velvet's ready.",
      { next: "n4_2" }
    ),
    line("n4_2", "ada", "Non succederà niente, Nino.", "Nothing's going to happen, Nino.", { next: "n4_3" }),
    line(
      "n4_3",
      "nino",
      "Lo dici tu. Io ho visto tuo padre prima: non guardava la bobina, guardava il buio oltre la lampada.",
      "You say that. I saw your father earlier: he wasn't watching the reel, he was watching the dark beyond the lamp."
    )
  ]
};

const D4_FUMO: Dialogue = {
  id: "d4_fumo",
  chapter: "brucia",
  title: L("Odore di pellicola", "Smell of film"),
  start: "fum1",
  retryable: true,
  nodes: [
    line(
      "fum1",
      "narrator",
      "Vicino alla parete, una presa annerita manda un filo di fumo. L'odore è dolce e acre insieme: acetato surriscaldato, come zucchero bruciato.",
      "By the wall, a blackened socket sends up a thread of smoke. The smell is sweet and sour at once: overheated acetate, like burnt sugar.",
      { next: "fum2" }
    ),
    line(
      "fum2",
      "ada",
      "Se la lampada non si raffredda, stasera brucerà più della pellicola. Brucerà tutto quello che papà ha tenuto da parte per me.",
      "If the lamp doesn't cool, tonight it will burn more than film. It will burn everything Dad has kept aside for me."
    )
  ]
};

const D4_TEMPORALE: Dialogue = {
  id: "d4_temporale",
  chapter: "brucia",
  title: L("Il temporale", "The storm"),
  start: "temp1",
  retryable: true,
  nodes: [
    line(
      "temp1",
      "narrator",
      "Dal vetro della porta laterale, la piazza è un lago scuro. I lampioni disegnano lunghi aghi d'oro nella pioggia. Vignale aspetta che smetta.",
      "Through the side door glass, the square is a dark lake. Street lamps draw long needles of gold in the rain. Vignale waits for it to stop.",
      { next: "temp2" }
    ),
    line("temp2", "ada", "Un'estate, da bambini, Nino diceva che la pioggia è il proiettore del cielo che si è rotto.", "One summer, as children, Nino said rain is the sky's projector breaking down.")
  ]
};

/* ------------------------------------------------------------ chapter V */

const D5_FINALE: Dialogue = {
  id: "d5_finale",
  chapter: "luce",
  title: L("La luce del proiettore", "The projector's light"),
  start: "fin1",
  nodes: [
    line(
      "fin1",
      "narrator",
      "La sala è piena come non succedeva da anni. Signora Pia è in fila sei, con il secondo biglietto sul velluto accanto. Mimo è al pianoforte. Nino è in fondo al corridoio, la mano sulla leva della luce. Ettore è accanto al proiettore, immobile.",
      "The hall is fuller than it has been in years. Signora Pia is in row six, the second ticket on the velvet beside her. Mimo is at the piano. Nino is at the end of the aisle, hand on the light switch. Ettore stands by the projector, motionless.",
      {
        next: "fin2",
        variants: [
          {
            requires: { flags: ["ninoFiducia", "piaFiducia", "mimoFiducia"] },
            text: L(
              "La sala è piena come non succedeva da anni. Signora Pia è in fila sei e tiene il secondo biglietto in mano, pronta a regalarlo. Mimo è al pianoforte e sta già suonando. Nino è in fondo al corridoio, la mano sulla leva della luce. Ettore è accanto al proiettore, immobile.",
              "The hall is fuller than it has been in years. Signora Pia is in row six, the second ticket in her hand, ready to give it away. Mimo is at the piano and already playing. Nino is at the end of the aisle, hand on the light switch. Ettore stands by the projector, motionless."
            )
          }
        ]
      }
    ),
    line(
      "fin2",
      "ettore",
      "La copia del distributore è già sul piatto. La pellicola rossa è qui, tra le mie mani. — sorride appena — Trenta secondi e la lampada sarà calda. Scegli tu, Ada. Non c'è una risposta giusta.",
      "The distributor's print is already on the platter. The red reel is here, in my hands. — he smiles faintly — Thirty seconds and the lamp will be warm. You choose, Ada. There's no right answer.",
      { next: "fin3" }
    ),
    line(
      "fin3",
      "narrator",
      "Vignale trattiene il fiato. Fuori, l'estate del 1968 aspetta l'alba. Dentro, una luce da proiettore aspetta di sapere dove andare. Una pellicola regge qualche giunta, se non ne abusi.",
      "Vignale holds its breath. Outside, the summer of 1968 waits for dawn. Inside, a projector light waits to know where to go. A reel can bear a few splices, if you don't overdo it.",
      {
        variants: [
          {
            requires: {
              facts: ["vistaEttore", "madreLiliana", "sedieNino", "bigliettoPia", "pianoMimo", "reelSegreta", "lampadaPronta"],
              flags: ["ninoFiducia", "piaFiducia", "mimoFiducia"],
              maxRewinds: 4
            },
            text: L(
              "La lampada raffreddata ronza piano. La pellicola rossa è integra: ogni giunta tiene. Vignale trattiene il fiato. Fuori, l'estate del 1968 aspetta l'alba. Dentro, una luce da proiettore aspetta di sapere dove andare.",
              "The cooled lamp hums softly. The red reel is intact: every splice holds. Vignale holds its breath. Outside, the summer of 1968 waits for dawn. Inside, a projector light waits to know where to go."
            )
          },
          {
            requires: { minRewinds: 5 },
            text: L(
              "Vignale trattiene il fiato. Fuori, l'estate del 1968 aspetta l'alba. Dentro, una luce da proiettore aspetta di sapere dove andare. La pellicola rossa scricchiola a ogni giunta: ha perso troppa forza.",
              "Vignale holds its breath. Outside, the summer of 1968 waits for dawn. Inside, a projector light waits to know where to go. The red reel creaks at every splice: it has lost too much strength."
            )
          }
        ],
        choices: [
          pick("ultimo", "«Fai partire il film, papà.» — L'ultimo spettacolo.", "“Start the film, Dad.” — The last show.", {
            tone: "gentle",
            ending: "ultimo"
          }),
          pick("copia", "«Non chiudiamo stasera. Facciamo della sala un archivio vivo.»", "“We're not closing tonight. We turn this hall into a living archive.”", {
            tone: "bold",
            ending: "copia"
          }),
          pick("proietta", "«Proietta la pellicola rossa. La luce è nostra.»", "“Project the red reel. The light is ours.”", {
            tone: "final",
            ending: "aurora"
          })
        ]
      }
    )
  ]
};

const D5_ETTORE: Dialogue = {
  id: "d5_ettore",
  chapter: "luce",
  title: L("Dove passa la luce", "Where the light passes"),
  start: "e5_1",
  retryable: true,
  nodes: [
    line(
      "e5_1",
      "ettore",
      "Sai qual è la cosa strana? La luce non è mia. È passata attraverso di me per trent'anni e ora se ne va dove vuole. — volta il viso verso il fascio del proiettore — Tu non devi restare per farmi da occhi. Devi scegliere dove far passare la tua.",
      "You know what's strange? The light isn't mine. It passed through me for thirty years and now it goes where it wants. — he turns his face toward the projector beam — You don't have to stay to be my eyes. You have to choose where to let yours pass.",
      {
        effects: { facts: ["consiglioEttore"] },
        next: "e5_2",
        variants: [
          {
            requires: { facts: ["madreLiliana"] },
            text: L(
              "Sai qual è la cosa strana? La luce non è mia. È passata attraverso di me per trent'anni, come passò attraverso Liliana, e ora se ne va dove vuole. — volta il viso verso il fascio del proiettore — Tu non devi restare per farmi da occhi. Devi scegliere dove far passare la tua.",
              "You know what's strange? The light isn't mine. It passed through me for thirty years, as it passed through Liliana, and now it goes where it wants. — he turns his face toward the projector beam — You don't have to stay to be my eyes. You have to choose where to let yours pass."
            )
          }
        ]
      }
    ),
    line("e5_2", "ada", "E se sbaglio?", "And if I get it wrong?", { next: "e5_3" }),
    line(
      "e5_3",
      "ettore",
      "Sbaglierai. Ma la pellicola si può sempre giuntare. Le persone, certe volte, anche.",
      "You will get it wrong. But film can always be spliced back together. People, sometimes, too."
    )
  ]
};

const D5_NINO: Dialogue = {
  id: "d5_nino",
  chapter: "luce",
  title: L("La promessa di Nino", "Nino's promise"),
  start: "n5_1",
  retryable: true,
  nodes: [
    line(
      "n5_1",
      "nino",
      "Ho lasciato la bicicletta fuori. Se il proiettore fa i capricci, pedalo fino a Parma a prendere un'altra lampada. — sorride — Scherzo. Forse.",
      "I left the bicycle outside. If the projector plays up, I'll pedal to Parma for another lamp. — he smiles — Joking. Maybe.",
      {
        next: "n5_2",
        variants: [
          {
            requires: { flags: ["ninoFiducia"] },
            text: L(
              "Ho lasciato la bicicletta fuori e ho portato le mani pulite. — sorride — Se il proiettore fa i capricci, pedalo fino a Parma a prendere un'altra lampada. Scherzo. Forse. Ma se serve, vado davvero.",
              "I left the bicycle outside and brought my hands clean. — he smiles — If the projector plays up, I'll pedal to Parma for another lamp. Joking. Maybe. But if you need me to, I'll really go."
            )
          }
        ]
      }
    ),
    line(
      "n5_2",
      "nino",
      "Se resti, ti insegno a oliare le molle. Se parti, ti scrivo. Una lettera al mese, promesso. E non le spedisco mica prima di averle rilette tre volte.",
      "If you stay, I'll teach you how to oil the springs. If you leave, I'll write. One letter a month, promise. And I won't post them before reading each one three times.",
      { next: "n5_3" }
    ),
    line("n5_3", "ada", "Tre volte?", "Three times?")
  ]
};

const D5_PIA: Dialogue = {
  id: "d5_pia",
  chapter: "luce",
  title: L("Il posto accanto", "The seat beside her"),
  start: "p5_1",
  retryable: true,
  nodes: [
    line(
      "p5_1",
      "pia",
      "Sono venuta con due biglietti, come sempre. Ma stasera, per la prima volta, non mi importa se il posto accanto resta vuoto. — sorride — Fulvio diceva che il buio della sala serve a vedere meglio le persone. A volte anche quelle che non ci sono più.",
      "I came with two tickets, as always. But tonight, for the first time, I don't mind if the seat beside me stays empty. — she smiles — Fulvio used to say the dark of the hall helps you see people better. Sometimes even the ones who aren't here any more.",
      {
        effects: { facts: ["postoFulvio"] },
        next: "p5_2",
        variants: [
          {
            requires: { flags: ["piaFiducia"] },
            text: L(
              "Sono venuta con due biglietti, come sempre. Ma stasera il secondo è per chi non può pagarlo. — sorride — Io resto seduta fino alla fine, qualunque cosa proiettiate. Parola di Pia.",
              "I came with two tickets, as always. But tonight the second is for whoever can't pay. — she smiles — I'm staying seated to the very end, whatever you screen. Pia's word."
            )
          }
        ]
      }
    ),
    line("p5_2", "ada", "La sala resterà accesa, signora Pia. In un modo o nell'altro.", "The hall will stay lit, Signora Pia. One way or another.")
  ]
};

const D5_MIMO: Dialogue = {
  id: "d5_mimo",
  chapter: "luce",
  title: L("La ninna nanna di Liliana", "Liliana's lullaby"),
  start: "m5_1",
  retryable: true,
  nodes: [
    line(
      "m5_1",
      "mimo",
      "Ho trovato il motivo. Non il nome, il motivo. È una ninna nanna che si cantava qui in paese, ai tempi della guerra. — preme un tasto — Tua madre la fischiava in cabina, quando eri piccola.",
      "I found the tune. Not the name, the tune. It's a lullaby they used to sing here in the village, back during the war. — he presses one key — Your mother used to whistle it in the booth when you were small.",
      {
        effects: { facts: ["melodiaAurora"] },
        next: "m5_2",
        variants: [
          {
            requires: { flags: ["mimoFiducia"] },
            text: L(
              "Ho trovato il motivo. Non il nome, il motivo. È una ninna nanna che si cantava qui in paese, ai tempi della guerra. — preme un tasto — Tua madre la fischiava in cabina, quando eri piccola. E stasera la suono tutta, dalla prima all'ultima nota.",
              "I found the tune. Not the name, the tune. It's a lullaby they used to sing here in the village, back during the war. — he presses one key — Your mother used to whistle it in the booth when you were small. And tonight I'll play every note, first to last."
            )
          }
        ]
      }
    ),
    line("m5_2", "ada", "Allora non l'ha inventata mio padre.", "Then my father didn't make it up.", { next: "m5_3" }),
    line("m5_3", "mimo", "No. L'ha solo tenuta al sicuro per te.", "No. He just kept it safe for you.")
  ]
};

const D5_OROLOGIO: Dialogue = {
  id: "d5_orologio",
  chapter: "luce",
  title: L("L'orologio della sala", "The hall clock"),
  start: "o5_1",
  retryable: true,
  nodes: [
    line(
      "o5_1",
      "narrator",
      "L'orologio della sala segna le 23:40. Il treno per Roma parte alle 6:40. Sei ore. Una vita.",
      "The hall clock reads 23:40. The train to Rome leaves at 6:40. Six hours. A lifetime."
    )
  ]
};

/* ------------------------------------------------------------ chapters */

export const CHAPTERS: Chapter[] = [
  {
    id: "cabina",
    number: 1,
    title: L("La cabina", "The Booth"),
    subtitle: L("Un metro e mezzo di luce", "A metre and a half of light"),
    location: L("Cinema Aurora · Cabina di proiezione", "Cinema Aurora · Projection booth"),
    objective: L(
      "Prepara il proiettore con Ettore. Guardati intorno nella cabina prima che scenda la sera.",
      "Get the projector ready with Ettore. Look around the booth before evening falls."
    ),
    palette: { sky: 0x2b1a12, fog: 0x3a2418, ground: 0x4a2f20, water: 0x8a5a2c, sun: 0xffb45e, ambient: 0x8a5a3a, accent: 0xf2b45e },
    weather: "clear",
    scene: { kind: "booth", rain: 0, dust: 0.6, beam: 0.9, smoke: 0.05 },
    spawn: [0, 4.8],
    bounds: { minX: -7.2, maxX: 7.2, minZ: -4.2, maxZ: 6.4 },
    actors: [{ character: "ettore", position: [1.7, -1.3], rotation: -0.5 }],
    hotspots: [
      talk("ettore", "cabina", L("Ettore", "Ettore"), L("Aiutalo con la bobina", "Help him with the reel"), [1.7, 0, -1.3], 2.5, "d1_ettore"),
      talk("proiettore", "cabina", L("Proiettore Impero", "Impero projector"), L("Esamina il proiettore", "Inspect the projector"), [-1.1, 0, -2.3], 2.1, "d1_proiettore", "look"),
      talk("foto", "cabina", L("Fotografia in cornice", "Framed photograph"), L("Guarda la fotografia", "Look at the photograph"), [-5.0, 0, -2.5], 2.0, "d1_foto", "look"),
      talk("armadio", "cabina", L("Armadio delle bobine", "Reel cabinet"), L("Apri l'armadio", "Open the cabinet"), [6.0, 0, -1.2], 2.2, "d1_armadio", "look"),
      talk("borsa", "cabina", L("La tua valigia", "Your suitcase"), L("Controlla la valigia", "Check the suitcase"), [-4.6, 0, 3.8], 2.2, "d1_borsa", "look"),
      talk("finestra", "cabina", L("Spioncino sulla sala", "Hall porthole"), L("Guarda nella sala", "Look into the hall"), [0.4, 0, -4.0], 2.2, "d1_finestra", "sit")
    ],
    dialogues: [D1_ETTORE, D1_FOTO, D1_ARMADIO, D1_PROIETTORE, D1_BORSA, D1_FINESTRA]
  },
  {
    id: "paese",
    number: 2,
    title: L("Il paese", "The Town"),
    subtitle: L("Vignale di Sotto, giugno 1968", "Vignale di Sotto, June 1968"),
    location: L("Piazza del Cinema · Vignale di Sotto", "Cinema Square · Vignale di Sotto"),
    objective: L(
      "Trova Nino in piazza. La facciata del cinema nasconde più di quanto sembri.",
      "Find Nino in the square. The cinema facade hides more than it seems."
    ),
    palette: { sky: 0x38507a, fog: 0x4d6285, ground: 0x6b6d72, water: 0x4a6a8a, sun: 0xffc48a, ambient: 0x7088ad, accent: 0xf2a65a },
    weather: "clear",
    scene: { kind: "piazza", rain: 0, dust: 0.15, beam: 0, smoke: 0 },
    spawn: [0, 6.0],
    bounds: { minX: -11.2, maxX: 11.2, minZ: -6.6, maxZ: 7.4 },
    actors: [{ character: "nino", position: [2.0, 1.3], rotation: 2.7 }],
    hotspots: [
      talk("nino", "paese", L("Nino", "Nino"), L("Parla con Nino", "Talk to Nino"), [2.0, 0, 1.3], 2.6, "d2_nino"),
      talk("insegna", "paese", L("Insegna AURORA", "AURORA sign"), L("Guarda l'insegna", "Look at the sign"), [-0.4, 0, -6.2], 2.6, "d2_insegna", "look"),
      talk("bici", "paese", L("Bicicletta di Nino", "Nino's bicycle"), L("Esamina la bicicletta", "Inspect the bicycle"), [-6.2, 0, 1.6], 2.4, "d2_bici", "look"),
      talk("bacheca", "paese", L("Bacheca dei poster", "Poster board"), L("Leggi la bacheca", "Read the board"), [5.2, 0, -5.2], 2.5, "d2_bacheca", "look"),
      talk("fontana", "paese", L("Fontana della piazza", "Square fountain"), L("Siediti sulla fontana", "Sit by the fountain"), [4.8, 0, 0.8], 2.5, "d2_fontana", "sit")
    ],
    dialogues: [D2_NINO, D2_BICI, D2_INSEGNA, D2_BACHECA, D2_FONTANA]
  },
  {
    id: "biglietto",
    number: 3,
    title: L("L'ultimo biglietto", "The Last Ticket"),
    subtitle: L("Fila sei, posti undici e dodici", "Row six, seats eleven and twelve"),
    location: L("Sala grande · Cinema Aurora", "Main hall · Cinema Aurora"),
    objective: L(
      "La sala si riempie. Ascolta chi è venuto per l'ultima sera.",
      "The hall is filling up. Listen to those who came for the last night."
    ),
    palette: { sky: 0x1c1f33, fog: 0x251f2c, ground: 0x3a2a2a, water: 0x5a2e2e, sun: 0xffc98a, ambient: 0x5d4a5a, accent: 0xd94b4b },
    weather: "night",
    scene: { kind: "hall", rain: 0, dust: 0.35, beam: 0.55, smoke: 0 },
    spawn: [0, 6.4],
    bounds: { minX: -9.0, maxX: 9.0, minZ: -6.2, maxZ: 7.2 },
    actors: [
      { character: "pia", position: [1.65, 0.5], rotation: -1.4 },
      { character: "mimo", position: [-5.0, -4.85], rotation: 3.14 }
    ],
    hotspots: [
      talk("pia", "biglietto", L("Signora Pia", "Signora Pia"), L("Avvicinati a Signora Pia", "Approach Signora Pia"), [1.7, 0, 0.5], 2.5, "d3_pia"),
      talk("mimo", "biglietto", L("Mimo al pianoforte", "Mimo at the piano"), L("Parla con Mimo", "Talk to Mimo"), [-5.0, 0, -4.55], 2.5, "d3_mimo"),
      talk("sala", "biglietto", L("Poltrone di velluto", "Velvet seats"), L("Siediti in fila sei", "Sit in row six"), [-0.4, 0, 1.4], 2.0, "d3_sala", "sit"),
      talk("schermo", "biglietto", L("Schermo e sipario", "Screen and curtain"), L("Guarda lo schermo", "Look at the screen"), [0.0, 0, -5.6], 2.4, "d3_schermo", "look"),
      talk("locandine", "biglietto", L("Locandine", "Film posters"), L("Sfoglia le locandine", "Browse the posters"), [-7.4, 0, 1.2], 2.2, "d3_locandine", "look")
    ],
    dialogues: [D3_PIA, D3_MIMO, D3_SALA, D3_SCHERMO, D3_LOCANDINE]
  },
  {
    id: "brucia",
    number: 4,
    title: L("La pellicola che brucia", "The Film That Burns"),
    subtitle: L("Trent'anni in una bobina rossa", "Thirty years on one red reel"),
    location: L("Sala grande · Cinema Aurora", "Main hall · Cinema Aurora"),
    objective: L(
      "Il temporale stringe la sala. Scopri che cosa nasconde la bobina rossa e salva la lampada.",
      "The storm closes in on the hall. Discover what the red reel hides and save the lamp."
    ),
    palette: { sky: 0x1e2636, fog: 0x2a303f, ground: 0x33282a, water: 0x4a3a3a, sun: 0xff8a4a, ambient: 0x4e5266, accent: 0xff5a3c },
    weather: "rain",
    scene: { kind: "hall", rain: 0.9, dust: 0.4, beam: 0.5, smoke: 0.75 },
    spawn: [0, 6.4],
    bounds: { minX: -9.0, maxX: 9.0, minZ: -6.2, maxZ: 7.2 },
    actors: [
      { character: "ettore", position: [-0.6, -4.9], rotation: 0.1 },
      { character: "nino", position: [3.0, -4.0], rotation: -0.6 }
    ],
    hotspots: [
      talk("ettore", "brucia", L("Ettore e la bobina rossa", "Ettore and the red reel"), L("Parla con tuo padre", "Talk to your father"), [-0.6, 0, -4.6], 2.7, "d4_reel"),
      talk("nino", "brucia", L("Nino", "Nino"), L("Parla con Nino", "Talk to Nino"), [2.8, 0, -3.8], 2.3, "d4_nino"),
      talk("bobina", "brucia", L("Bobina segreta", "Secret reel"), L("Esamina la bobina", "Inspect the reel"), [-1.5, 0, 0.9], 1.9, "d4_bobina", "look"),
      talk("fumo", "brucia", L("Presa annerita", "Blackened socket"), L("Controlla il fumo", "Check the smoke"), [7.4, 0, -2.8], 2.2, "d4_fumo", "look"),
      talk("temporale", "brucia", L("Porta laterale", "Side door"), L("Guarda il temporale", "Watch the storm"), [8.0, 0, 4.8], 2.2, "d4_temporale", "sit")
    ],
    dialogues: [D4_REEL, D4_NINO, D4_BOBINA, D4_FUMO, D4_TEMPORALE]
  },
  {
    id: "luce",
    number: 5,
    title: L("La luce del proiettore", "The Projector's Light"),
    subtitle: L("Sabato 16 giugno 1968, ore 23:40", "Saturday 16 June 1968, 11:40 pm"),
    location: L("Sala grande · Cinema Aurora", "Main hall · Cinema Aurora"),
    objective: L(
      "La sala è piena. Scegli che cosa proiettare nell'ultima notte del Cinema Aurora.",
      "The hall is full. Choose what to project on the last night of Cinema Aurora."
    ),
    palette: { sky: 0x101a30, fog: 0x18213a, ground: 0x2a2433, water: 0x3a3450, sun: 0xffd08a, ambient: 0x3a4666, accent: 0xffc46a },
    weather: "night",
    scene: { kind: "hall", rain: 0, dust: 0.8, beam: 1, smoke: 0 },
    spawn: [0, 6.4],
    bounds: { minX: -9.0, maxX: 9.0, minZ: -6.2, maxZ: 7.2 },
    actors: [
      { character: "ettore", position: [-1.05, 2.7], rotation: 0.5 },
      { character: "nino", position: [1.05, 3.2], rotation: -0.4 },
      { character: "pia", position: [1.65, 0.5], rotation: -1.4 },
      { character: "mimo", position: [-5.0, -4.85], rotation: 3.14 }
    ],
    hotspots: [
      talk("finale", "luce", L("La pellicola segreta", "The secret reel"), L("Decidi il destino della sala", "Decide the fate of the hall"), [0.0, 0, -3.2], 2.6, "d5_finale", "talk"),
      talk("ettore", "luce", L("Ettore", "Ettore"), L("Parla con tuo padre", "Talk to your father"), [-1.05, 0, 2.7], 2.4, "d5_ettore"),
      talk("nino", "luce", L("Nino", "Nino"), L("Parla con Nino", "Talk to Nino"), [1.05, 0, 3.2], 2.4, "d5_nino"),
      talk("pia", "luce", L("Signora Pia", "Signora Pia"), L("Parla con Signora Pia", "Talk to Signora Pia"), [1.7, 0, 0.5], 2.2, "d5_pia"),
      talk("mimo", "luce", L("Mimo", "Mimo"), L("Parla con Mimo", "Talk to Mimo"), [-5.0, 0, -4.55], 2.5, "d5_mimo"),
      talk("orologio", "luce", L("Orologio della sala", "Hall clock"), L("Guarda l'orologio", "Look at the clock"), [8.0, 0, 6.2], 2.0, "d5_orologio", "look")
    ],
    dialogues: [D5_FINALE, D5_ETTORE, D5_NINO, D5_PIA, D5_MIMO, D5_OROLOGIO]
  }
];

export function chapterById(id: Chapter["id"]): Chapter | undefined {
  return CHAPTERS.find((chapter) => chapter.id === id);
}

export function chapterByNumber(number: number): Chapter | undefined {
  return CHAPTERS.find((chapter) => chapter.number === number);
}

/* ------------------------------------------------------------ journal */

export const JOURNAL: JournalEntry[] = [
  {
    id: "j-vista",
    title: L("La lente si chiude", "The closing lens"),
    body: L(
      "Mio padre sta perdendo la vista. I contorni gli si sciolgono come pellicola bagnata. Non me l'ha detto per non fermarmi.",
      "My father is losing his sight. Edges melt on him like wet film. He didn't tell me so he wouldn't hold me back."
    ),
    requires: { facts: ["vistaEttore"] }
  },
  {
    id: "j-liliana",
    title: L("Liliana in cabina", "Liliana in the booth"),
    body: L(
      "Mia madre, con il foulard rosso, davanti al proiettore. Sorride alla lampada come se fosse un gioco. La pellicola segreta la custodisce.",
      "My mother, in her red scarf, in front of the projector. Smiling at the lamp as if it were a game. The secret reel keeps her."
    ),
    requires: { facts: ["madreLiliana"] }
  },
  {
    id: "j-etichetta",
    title: L("AURORA — NON PROIETTARE", "AURORA — DO NOT PROJECT"),
    body: L(
      "Una bobina senza numero, nastro rosso e una scritta a matita. La data è di tre giorni fa. Perché tenerla nascosta?",
      "A reel with no number, red tape and a pencilled warning. The date is three days old. Why keep it hidden?"
    ),
    requires: { facts: ["etichettaRossa"] }
  },
  {
    id: "j-lampada",
    title: L("Il quadro che scotta", "The lamp that runs hot"),
    body: L(
      "La lampada numero sette surriscalda e il condotto dell'aria ha una crepa. Trentacinque millimetri bruciano in fretta, se non respirano.",
      "Lamp number seven overheats and the air duct is cracked. Thirty-five millimetre film burns fast when it can't breathe."
    ),
    requires: { facts: ["lampadaCalda"] }
  },
  {
    id: "j-patto",
    title: L("La luce perfetta", "The perfect light"),
    body: L(
      "«Stasera la luce deve essere perfetta. Anche se non la vedrò bene.» Ettore vuole affidare a questa sala l'ultima cosa che gli resta da vedere.",
      "“Tonight the light must be perfect. Even if I won't see it properly.” Ettore wants to entrust this hall with the last thing he has left to see."
    ),
    requires: { facts: ["giuramentoRoma"] }
  },
  {
    id: "j-roma",
    title: L("Il treno delle 6:40", "The 6:40 train"),
    body: L(
      "Scuola di Cinematografia di Roma, ammissione confermata. Domenica all'alba parte il treno. Papà lo sa e vuole che la luce sia perfetta.",
      "Film School in Rome, admission confirmed. The train leaves at dawn on Sunday. Dad knows, and wants the light to be perfect."
    ),
    requires: { facts: ["letteraRoma"] }
  },
  {
    id: "j-sedie",
    title: L("Le sedie di velluto", "The velvet seats"),
    body: L(
      "Nino ha rifatto le molle di tutte le file, di notte, da solo. Perché l'ultima sera nessuno dovesse sentire scricchiolare il velluto.",
      "Nino replaced every spring in every row, at night, alone. So that on the last night nobody would hear the velvet creak."
    ),
    requires: { facts: ["sedieNino"] }
  },
  {
    id: "j-ferraresi",
    title: L("La bottega Ferraresi", "Ferraresi's workshop"),
    body: L(
      "Il padre di Nino aggiustava biciclette e la domenica portava il figlio al cinema. Diceva che ogni film è un viaggio andata e ritorno.",
      "Nino's father mended bicycles and brought his son to the pictures on Sundays. He said every film is a journey there and back."
    ),
    requires: { facts: ["padreNino"] }
  },
  {
    id: "j-neon",
    title: L("La U e la R spente", "The dead U and R"),
    body: L(
      "L'insegna AURORA ha due lettere spente. Basterebbe un trasformatore, ma il Comune ha già deciso: lunedì si svuota tutto.",
      "The AURORA sign has two dead letters. One transformer would fix it, but the council has already decided: Monday they empty the place."
    ),
    requires: { facts: ["neonRotto"] }
  },
  {
    id: "j-lunedi",
    title: L("Lunedì 17 giugno", "Monday 17 June"),
    body: L(
      "Dal 17 giugno la sala comunale diventa un deposito. L'ultimo spettacolo è sabato 16 giugno 1968, ore 21.",
      "From 17 June the municipal hall becomes a storehouse. The last show is Saturday 16 June 1968, at 9 pm."
    ),
    requires: { facts: ["lunediSgombero"] }
  },
  {
    id: "j-biglietto",
    title: L("Il secondo biglietto", "The second ticket"),
    body: L(
      "Signora Pia compra due biglietti da trentadue anni. Il secondo è per Fulvio, conosciuto in fila sei nel 1936, durante l'intervallo.",
      "Signora Pia has bought two tickets for thirty-two years. The second is for Fulvio, met in row six in 1936, during the interval."
    ),
    requires: { facts: ["bigliettoPia"] }
  },
  {
    id: "j-mimo",
    title: L("Le mani che ricordano", "The hands that remember"),
    body: L(
      "Mimo non ricorda il nome delle cose, ma le dita sì. Ettore gli ha fatto provare e riprovare il motivo della pellicola rossa, come una ninnananna.",
      "Mimo can't recall the names of things, but his fingers can. Ettore had him practise the red reel's tune, over and over, like a lullaby."
    ),
    requires: { facts: ["pianoMimo"] }
  },
  {
    id: "j-reel",
    title: L("La pellicola segreta", "The secret reel"),
    body: L(
      "Trent'anni di fotogrammi tagliati dalle code di pellicola: Pia e Fulvio, il padre di Nino in bicicletta, Ada bambina in cabina, Liliana. Le giunte sono fragili; la lampada troppo calda le scioglierebbe.",
      "Thirty years of frames cut from reel ends: Pia and Fulvio, Nino's father on his bicycle, baby Ada in the booth, Liliana. The splices are fragile; a lamp too hot would melt them."
    ),
    requires: { facts: ["reelSegreta"] }
  },
  {
    id: "j-paura",
    title: L("Perché non proiettare", "Why not project it"),
    body: L(
      "Ettore non proietta la bobina perché ha paura: che il nastro ceda, e che Ada resti a Vignale per senso di colpa.",
      "Ettore won't screen the reel because he's afraid: that the tape will give way, and that Ada will stay in Vignale out of guilt."
    ),
    requires: { facts: ["pauraEttore"] }
  },
  {
    id: "j-raffreddata",
    title: L("La lampada raffreddata", "The cooled lamp"),
    body: L(
      "Reostato bypassato, condotto aperto con una lamella di latta. La lampada respira di nuovo: la pellicola rossa può reggere la proiezione.",
      "Rheostat bypassed, duct opened with a strip of tin. The lamp breathes again: the red reel can survive a screening."
    ),
    requires: { facts: ["lampadaPronta"] }
  },
  {
    id: "j-consiglio",
    title: L("La luce passa", "The light passes through"),
    body: L(
      "«La luce non è mia. Passa attraverso di me e va dove vuole. Tu scegli dove far passare la tua.»",
      "“The light isn't mine. It passes through me and goes where it wants. You choose where to let yours pass.”"
    ),
    requires: { facts: ["consiglioEttore"] }
  },
  {
    id: "j-posto",
    title: L("Il posto accanto", "The seat beside her"),
    body: L(
      "Signora Pia non teme più il posto vuoto. Il buio della sala aiuta a vedere anche chi non c'è più.",
      "Signora Pia no longer fears the empty seat. The dark of the hall helps you see even those who are no longer here."
    ),
    requires: { facts: ["postoFulvio"] }
  },
  {
    id: "j-ninna",
    title: L("La ninna nanna di Liliana", "Liliana's lullaby"),
    body: L(
      "Il motivo della pellicola rossa è una ninna nanna che Liliana fischiava in cabina. Ettore l'ha tenuta al sicuro, nota per nota.",
      "The red reel's tune is a lullaby Liliana used to whistle in the booth. Ettore kept it safe, note by note."
    ),
    requires: { facts: ["melodiaAurora"] }
  },
  {
    id: "j-final",
    title: L("L'ultima luce", "The last light"),
    body: L(
      "La pellicola ha parlato. Qualunque cosa sia successa dopo, Vignale ricorderà chi ha acceso la luce.",
      "The film has spoken. Whatever happened next, Vignale will remember who lit the light."
    ),
    requires: {}
  }
];

/* ------------------------------------------------------------ endings */

export const ENDINGS: Record<Ending["id"], Ending> = {
  ultimo: {
    id: "ultimo",
    title: L("L'ultimo spettacolo", "The Last Show"),
    kicker: L("Vignale, 1968", "Vignale, 1968"),
    body: L(
      "La copia del distributore scorre fino all'ultimo fotogramma. Quando si accendono le luci, la sala è in piedi e batte le mani come se il film fosse appena nato. Alle 6:40 Ada sale sul treno per Roma con addosso l'odore dell'acetato. Ettore resta sul binario, la mano alzata verso un punto che non vede, ma che sa dov'è.",
      "The distributor's print runs to its final frame. When the lights come up, the hall stands and claps as if the film had just been born. At 6:40 Ada boards the train to Rome smelling of acetate. Ettore stays on the platform, one hand raised toward a spot he cannot see, but knows is there."
    ),
    epilogue: [
      L(
        "Il Cinema Aurora chiude davvero, lunedì, tra casse e materassi. Ma quella sera il velluto di Nino non ha cigolato una volta.",
        "Cinema Aurora does close on Monday, among crates and mattresses. But that night Nino's velvet did not creak once."
      ),
      L(
        "A Roma, la prima cosa che Ada impara è che la luce va dosata. La seconda, che certe pellicole si portano dentro come una seconda ombra.",
        "In Rome the first thing Ada learns is that light must be measured. The second, that some films stay inside you like a second shadow."
      ),
      L(
        "Ogni domenica scrive a casa. Ettore dettava le risposte a Nino; poi, quando non ce la fa più, ascolta le lettere di Ada leggere ad alta voce qualcuno che gli vuole bene.",
        "Every Sunday she writes home. Ettore dictated his replies to Nino; then, when he can no longer read, someone who loves him reads Ada's letters aloud."
      )
    ],
    bonusEpilogue: [
      {
        requires: { facts: ["padreNino"] },
        line: L(
          "Prima di chiudere, Nino lascia una bobina di ricambio sul bancone del cinema: non si sa mai.",
          "Before closing up, Nino leaves a spare reel on the cinema counter: just in case."
        )
      },
      {
        requires: { facts: ["melodiaAurora"] },
        line: L(
          "Mimo suona la ninna nanna anche l'ultima sera, quando le luci si spengono e la sala si svuota.",
          "Mimo plays the lullaby on the last night too, when the lights go down and the hall empties."
        )
      }
    ]
  },
  copia: {
    id: "copia",
    title: L("La copia restaurata", "The Restored Print"),
    kicker: L("Vignale, 1968", "Vignale, 1968"),
    body: L(
      "Ada non sale sul treno. Con Nino e Mimo porta le casse del Comune in cortile e trasforma il ridotto in un archivio: i poster, le bobine, il proiettore Impero rimesso a nuovo. La scuola di Roma risponde a una lettera di due pagine: «La sua sala sarà il nostro avamposto in provincia». La pellicola rossa aspetta in cassaforte, finché le giunte non saranno riparate a dovere.",
      "Ada does not board the train. With Nino and Mimo she carries the council's crates into the yard and turns the foyer into an archive: the posters, the reels, the Impero projector brought back to life. The Rome school answers a two-page letter: “Your hall will be our outpost in the provinces.” The red reel waits in the safe until its splices are properly repaired."
    ),
    epilogue: [
      L(
        "Il sabato sera si proiettano i film che nessuno distribuiva più, a ingresso libero, con Mimo al piano finché le dita tengono.",
        "On Saturday nights they screen the films nobody distributes any more, free entry, Mimo at the piano for as long as his fingers hold out."
      ),
      L(
        "Signora Pia diventa la custode dei biglietti: ne compra ancora due, e lascia sempre il secondo sul bancone per chi non può pagarlo.",
        "Signora Pia becomes keeper of the tickets: she still buys two, and always leaves the second on the counter for someone who can't pay."
      ),
      L(
        "Ada pensa ancora a Roma. Ma ha scoperto che restaurare una copia è un modo di partire restando.",
        "Ada still thinks about Rome. But she has discovered that restoring a print is a way of leaving while staying."
      )
    ],
    bonusEpilogue: [
      {
        requires: { facts: ["neonRotto"] },
        line: L(
          "Il primo lavoro dell'archivio è il neon: la U e la R si riaccendono a maggio, e la piazza se ne accorge.",
          "The archive's first job is the neon sign: the U and the R come back on in May, and the square notices."
        )
      }
    ]
  },
  bruciato: {
    id: "bruciato",
    title: L("Il quadro bruciato", "The Burnt Frame"),
    kicker: L("Vignale, 1968", "Vignale, 1968"),
    body: L(
      "La lampada cede con un sibilo secco. La pellicola rossa si tende, si accartoccia, si ferma nel corridoio del proiettore. Per un istante la sala è attraversata da un lampo color ambra: Pia giovane che ride, un uomo in bicicletta, una donna con un foulard rosso. Poi l'odore di bruciato riempie tutto. Quando Nino stacca la corrente, del segreto di Ettore resta un solo fotogramma intatto, stretto tra le dita di Ada.",
      "The lamp gives way with a dry hiss. The red reel pulls taut, curls and jams in the projector gate. For an instant the hall is crossed by an amber flash: young Pia laughing, a man on a bicycle, a woman in a red scarf. Then the smell of scorching fills everything. When Nino cuts the power, one intact frame of Ettore's secret survives, pinched between Ada's fingers."
    ),
    epilogue: [
      L(
        "L'ultimo spettacolo finisce prima del previsto. Il Comune porta via le macchine all'alba, come previsto.",
        "The last show ends early. At dawn the council carts the machines away, as planned."
      ),
      L(
        "Ada incornicia quel fotogramma e lo appende nella sua stanza a Roma, dove studia cinepresa dopo cinepresa.",
        "Ada frames that single frame and hangs it in her room in Rome, where she studies camera after camera."
      ),
      L(
        "Ettore non chiede mai che cosa si vedeva. Dice che gli basta ricordarselo: la luce c'era, per un istante, e l'ha vista anche lui.",
        "Ettore never asks what was on it. He says remembering is enough: the light was there, for an instant, and he saw it too."
      )
    ],
    bonusEpilogue: [
      {
        requires: { facts: ["madreLiliana"] },
        line: L(
          "Nel fotogramma superstite Liliana guarda verso la lampada. Ada lo sa perché lo guarda ogni sera, prima di dormire.",
          "In the surviving frame Liliana looks toward the lamp. Ada knows because she looks at it every night before sleeping."
        )
      }
    ]
  },
  aurora: {
    id: "aurora",
    title: L("Aurora", "Aurora"),
    kicker: L("Finale segreto · Vignale, 1968", "Hidden ending · Vignale, 1968"),
    body: L(
      "La lampada raffreddata tiene. La pellicola rossa scorre giunta dopo giunta, e ogni giunta tiene. Sullo schermo Pia torna a ridere con Fulvio in fila sei; il padre di Nino attraversa la piazza in bicicletta; una bambina di due anni dorme in cabina tra le braccia di Liliana. Mimo suona la ninna nanna e la sala la canta sottovoce, come se l'avesse sempre saputa. Quando la luce si spegne, nessuno si alza. Poi il Comune apre le porte: mezzo paese è in piedi in piazza con vecchie fotografie, bobine, nastri e lettere tra le mani. «Volevamo riportarle prima che portino via tutto», dice qualcuno. Il Cinema Aurora non chiude. Diventa il cinema di tutti.",
      "The cooled lamp holds. The red reel runs splice after splice, and every splice holds. On the screen Pia laughs with Fulvio again in row six; Nino's father crosses the square on his bicycle; a two-year-old girl sleeps in the booth in Liliana's arms. Mimo plays the lullaby and the hall hums it under its breath, as if it had always known. When the light goes out, nobody stands. Then the council opens the doors: half the town is outside in the square with old photographs, reels, tapes and letters in their hands. “We wanted to bring them back before they took everything away,” someone says. Cinema Aurora does not close. It becomes everyone's cinema."
    ),
    epilogue: [
      L(
        "Nino sistema le poltrone per un'altra stagione. Signora Pia compra ancora due biglietti, ma ora il secondo lo regala a chi entra per la prima volta.",
        "Nino keeps the seats ready for another season. Signora Pia still buys two tickets, but now she gives the second away to whoever comes in for the first time."
      ),
      L(
        "Ada parte lo stesso, con il treno delle 6:40. Torna ogni fine settimana con una copia nuova sotto il braccio e un pezzo di Roma da mostrare a Vignale.",
        "Ada leaves after all, on the 6:40 train. She comes back every weekend with a new print under her arm and a piece of Rome to show Vignale."
      ),
      L(
        "Ettore non vede più la luce. Ma siede in cabina, ascolta il proiettore respirare e riconosce ogni film dal rumore delle giunte.",
        "Ettore can no longer see the light. But he sits in the booth, listens to the projector breathe and knows every film by the sound of its splices."
      ),
      L(
        "Sullo schermo, la sera, la luce arriva ancora da lontano. Qualcuno in sala dice che sembra l'alba. Per questo la chiamano Aurora.",
        "On the screen at night, the light still arrives from far away. Someone in the hall says it looks like dawn. That is why they call it Aurora."
      )
    ],
    bonusEpilogue: [
      {
        requires: { facts: ["padreNino"] },
        line: L(
          "Nino rimette anche il neon dell'insegna: la U e la R tornano ad accendersi, e Vignale torna a leggere AURORA per intero.",
          "Nino also fixes the neon sign: the U and the R light up again, and Vignale can read AURORA in full once more."
        )
      },
      {
        requires: { facts: ["melodiaAurora"] },
        line: L(
          "Mimo e Ada suonano la ninna nanna ogni sabato, prima del film: nessuno la chiama più «quella canzone», ora ha il nome di Liliana.",
          "Mimo and Ada play the lullaby every Saturday before the film: nobody calls it “that tune” any more, it now has Liliana's name."
        )
      }
    ]
  }
};

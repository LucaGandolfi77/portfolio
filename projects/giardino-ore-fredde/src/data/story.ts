import type { Chapter, Character, Dialogue, Ending, JournalEntry, StoryState } from "./types";

function L(it: string, en: string) {
  return { it, en };
}

/* ----------------------------------------------------------- personaggi */

export const CHARACTERS: Record<string, Character> = {
  nella: {
    id: "nella",
    name: L("Nella", "Nella"),
    role: L("Giardiniera di notte", "Night gardener"),
    color: 0xd9825a,
    accent: 0xf0c07a,
    bio: L(
      "Trentaquattro anni, custode di semi. Ha lasciato il colle per la città e ci torna per una stagione, con un quaderno e troppe piante da ricordare.",
      "Thirty-four, keeper of seeds. She left the hill for the city and comes back for one season, with a notebook and too many plants to remember."
    )
  },
  sami: {
    id: "sami",
    name: L("Sami", "Sami"),
    role: L("Apicoltore", "Beekeeper"),
    color: 0xc79a4a,
    accent: 0xf2cf7a,
    bio: L(
      "Ha trentacinque arnie sulla collina e un cappello che non toglie mai. Parla alle api come ad adulti stanchi. Quest'anno le api non sono tornate.",
      "He keeps thirty-five hives on the hill and a hat he never takes off. He speaks to bees like tired adults. This year the bees did not come back."
    )
  },
  rosa: {
    id: "rosa",
    name: L("Rosa", "Rosa"),
    role: L("Custode della serra", "Keeper of the greenhouse"),
    color: 0x8a9a6c,
    accent: 0xe4c78f,
    bio: L(
      "Settantotto anni, mani che conoscono ogni chiave. Apparecchia sempre per due: una tazza per sé, una per Ivo, che vive in clinica in valle e non ricorda più il suo nome.",
      "Seventy-eight, hands that know every key. She always sets two cups: one for herself, one for Ivo, who lives in a care home in the valley and no longer remembers her name."
    )
  },
  mira: {
    id: "mira",
    name: L("Mira", "Mira"),
    role: L("Cronista del tramonto", "Chronicler of dusk"),
    color: 0xe3b23c,
    accent: 0xf4cf7c,
    bio: L(
      "Dieci anni, un quaderno e una matita. Annota l'ora esatta in cui la luce diventa blu. Dice che il pero antico la ascolta più degli adulti.",
      "Ten years old, a notebook and a pencil. She writes down the exact hour when the light turns blue. She says the old pear tree listens better than grown-ups."
    )
  },
  teo: {
    id: "teo",
    name: L("Teo", "Teo"),
    role: L("Funicolista", "Funicular operator"),
    color: 0x4f7f8c,
    accent: 0x9fc6d4,
    bio: L(
      "Trentasei anni, guida su e giù l'unica funicolare del colle. Ha una lettera di lavoro in città nella tasca del giubbotto e un campanello che suona stonato.",
      "Thirty-six, drives the hill's only funicular up and down. He keeps a job letter from the city in his jacket pocket and a bell that rings out of tune."
    )
  },
  narrator: {
    id: "narrator",
    name: L("Quaderno del giardino", "Garden notebook"),
    role: L("La voce del colle", "The voice of the hill"),
    color: 0x9cb0a0,
    accent: 0xf0c07a,
    bio: L("", "")
  }
};

/* ---------------------------------------------------------- episodio 1 */

const g1Serra: Dialogue = {
  id: "g1_serra",
  chapter: "ultimaEstate",
  title: L("La serra chiusa", "The closed greenhouse"),
  start: "s1",
  nodes: [
    {
      id: "s1",
      speaker: "narrator",
      text: L(
        "La serra del Colle profuma di terra bagnata e vetro freddo. Sulla maniglia, un cartello ingiallito: «Apri quando arriva qualcuno.»",
        "The hill's greenhouse smells of wet earth and cold glass. On the handle, a yellowed sign: “Open when someone arrives.”"
      ),
      next: "s2"
    },
    {
      id: "s2",
      speaker: "nella",
      text: L(
        "Allora sono la persona giusta. O almeno quella che è tornata.",
        "Then I'm the right person. Or at least the one who came back."
      ),
      next: "s3"
    },
    {
      id: "s3",
      speaker: "narrator",
      text: L(
        "Dentro, sulla cassetta dei semi, ci sono bustine di carta e un seme grande come un'unghia, segnato a matita: «Nella». Accanto, un orario scritto a mano: 18:42.",
        "Inside, on the seed box, are paper packets and one seed as big as a fingernail, marked in pencil: “Nella”. Beside it, a handwritten time: 18:42."
      ),
      effects: { facts: ["serraAperta", "semeNella"] }
    }
  ],
  onEnd: { facts: ["serraAperta", "semeNella"], flags: ["chapterComplete:ultimaEstate", "ascolto"] }
};

const g1Pero: Dialogue = {
  id: "g1_pero",
  chapter: "ultimaEstate",
  title: L("Il pero antico", "The old pear tree"),
  start: "p1",
  nodes: [
    {
      id: "p1",
      speaker: "narrator",
      text: L(
        "Il pero antico è storto come chi ha portato peso per anni. Sulla corteccia, tacche di coltello e una data: 1968.",
        "The old pear tree is bent like someone who carried weight for years. On its bark, knife notches and a date: 1968."
      ),
      effects: { facts: ["peroAntico"] },
      next: "p2"
    },
    {
      id: "p2",
      speaker: "nella",
      text: L("C'è ancora qualcuno che gli parla.", "Someone still talks to it."),
      next: "p3"
    },
    {
      id: "p3",
      speaker: "narrator",
      text: L(
        "Tra le radici, una bustina di semi gialli con un'etichetta: «Calendule: fioriscono anche quando uno non ha voglia».",
        "Among the roots, a packet of yellow seeds labelled: “Marigolds: they bloom even when you can't be bothered.”"
      ),
      effects: { facts: ["calendulePero"] }
    }
  ]
};

const g1Sami: Dialogue = {
  id: "g1_sami",
  chapter: "ultimaEstate",
  title: L("Le arnie vuote", "The empty hives"),
  start: "a1",
  nodes: [
    {
      id: "a1",
      speaker: "narrator",
      text: L(
        "Sami tiene il cappello da apicoltore in mano e guarda le arnie come si guarda una casa vuota.",
        "Sami holds his beekeeper's hat in his hands and looks at the hives the way one looks at an empty house."
      ),
      next: "a2"
    },
    {
      id: "a2",
      speaker: "sami",
      text: L(
        "A maggio sono uscite. A giugno non sono tornate. Dicono che il colle è diventato troppo freddo, ma il colle è sempre stato così.",
        "In May they flew out. In June they didn't come back. They say the hill has grown too cold, but the hill has always been like this."
      ),
      next: "a3"
    },
    {
      id: "a3",
      speaker: "nella",
      text: L("Cosa pensi che sia successo?", "What do you think happened?"),
      choices: [
        {
          id: "listen",
          text: L("Ascolto il resto, senza fretta.", "I listen to the rest, without hurrying."),
          effects: { flags: ["samiAscoltato"] },
          next: "a4"
        },
        {
          id: "ask",
          text: L("E tu resterai?", "And will you stay?"),
          next: "a4b"
        }
      ]
    },
    {
      id: "a4",
      speaker: "sami",
      text: L(
        "Penso che si siano stancate di aspettare. Ma io ho lasciato una cassa con un po' di miele, in caso tornino.",
        "I think they grew tired of waiting. But I left one box with a little honey, in case they come back."
      ),
      effects: { facts: ["arnieVuote"] }
    },
    {
      id: "a4b",
      speaker: "sami",
      text: L(
        "Se resto, chi me lo dice che non è solo abitudine? Se vado, chi copre le arnie?",
        "If I stay, who's to tell me it isn't just habit? If I go, who covers the hives?"
      ),
      effects: { facts: ["arnieVuote"] }
    }
  ]
};

const g1Mira: Dialogue = {
  id: "g1_mira",
  chapter: "ultimaEstate",
  title: L("L'ora fredda", "The cold hour"),
  start: "m1",
  nodes: [
    {
      id: "m1",
      speaker: "narrator",
      text: L(
        "Una bambina siede sul muretto con un quaderno e una matita. Guarda il cielo come si guarda un orologio.",
        "A child sits on the low wall with a notebook and a pencil. She watches the sky the way one watches a clock."
      ),
      next: "m2"
    },
    {
      id: "m2",
      speaker: "mira",
      text: L(
        "È l'ora fredda. La luce diventa blu e il giardino chiede di essere guardato. Io lo scrivo, così l'inverno non se lo porta via.",
        "It's the cold hour. The light turns blue and the garden asks to be looked at. I write it down, so winter can't take it away."
      ),
      next: "m3"
    },
    {
      id: "m3",
      speaker: "nella",
      text: L("E che ore sono adesso?", "And what time is it now?"),
      next: "m4"
    },
    {
      id: "m4",
      speaker: "mira",
      text: L(
        "18:42. Scrivilo anche tu, se vuoi. E tieni questi: sono calendule. Fioriscono anche quando uno non ha voglia.",
        "18:42. Write it down too, if you want. And take these: marigolds. They bloom even when you can't be bothered."
      ),
      effects: { facts: ["taccuinoMira", "semeMira"], flags: ["miraAmica"] }
    }
  ]
};

const ultimaEstate: Chapter = {
  id: "ultimaEstate",
  number: 1,
  title: L("L'ultima estate", "The last summer"),
  subtitle: L("Le ore fredde", "The cold hours"),
  location: L("Colle delle Ore Fredde · fine agosto", "Hill of Cold Hours · late August"),
  objective: L(
    "Apri la serra. Conosci chi resta sul colle: Sami, Mira, Rosa e Teo.",
    "Open the greenhouse. Meet those who stay on the hill: Sami, Mira, Rosa and Teo."
  ),
  palette: { sky: 0xf2d2a2, fog: 0xe6c79c, ground: 0x89985f, water: 0xd6c8b0, sun: 0xffe4ad, ambient: 0xf3e2c8, accent: 0xc96f4a },
  weather: "clear",
  spawn: [0, 5.6],
  bounds: { minX: -7.4, maxX: 7.4, minZ: -5.6, maxZ: 7.2 },
  actors: [
    { character: "sami", position: [4.9, 1.2], rotation: -1.4 },
    { character: "mira", position: [3.1, -0.5], rotation: 2.2 },
    { character: "rosa", position: [-2.5, 1.5], rotation: 0.6 },
    { character: "teo", position: [4.4, 4.0], rotation: 2.5 }
  ],
  hotspots: [
    { id: "serra", chapter: "ultimaEstate", label: L("La serra", "The greenhouse"), hint: L("Apri la serra", "Open the greenhouse"), position: [-2.0, 0, -1.4], radius: 2.1, dialogueId: "g1_serra", kind: "look" },
    { id: "pero", chapter: "ultimaEstate", label: L("Il pero antico", "The old pear tree"), hint: L("Guarda il pero antico", "Look at the old pear tree"), position: [1.8, 0, -1.9], radius: 2.0, dialogueId: "g1_pero", kind: "look" },
    { id: "sami", chapter: "ultimaEstate", label: L("Sami", "Sami"), hint: L("Parla con l'apicoltore", "Talk to the beekeeper"), position: [4.9, 0, 1.2], radius: 2.0, dialogueId: "g1_sami", kind: "talk" },
    { id: "mira", chapter: "ultimaEstate", label: L("Mira", "Mira"), hint: L("Ascolta la bambina del muretto", "Listen to the child on the wall"), position: [3.1, 0, -0.4], radius: 1.8, dialogueId: "g1_mira", kind: "talk" }
  ],
  dialogues: [g1Serra, g1Pero, g1Sami, g1Mira]
};

/* ---------------------------------------------------------- episodio 2 */

const g2Api: Dialogue = {
  id: "g2_api",
  chapter: "vendemmiaApi",
  title: L("Il miele dell'ultima estate", "The honey of the last summer"),
  start: "a1",
  nodes: [
    {
      id: "a1",
      speaker: "narrator",
      text: L(
        "Le arnie sono tre casette di legno. Sami le ha pulite una per una, anche se dentro non c'è più ronzio. In una, sul fondo, resta un favo dorato.",
        "The hives are three little wooden houses. Sami has cleaned them one by one, though there is no buzzing inside anymore. In one, at the bottom, a golden honeycomb remains."
      ),
      next: "a2"
    },
    {
      id: "a2",
      speaker: "sami",
      text: L(
        "Se non tornano, in primavera non c'è impollinazione. E il paese dice che il giardino non serve a niente. Forse hanno ragione: chi tiene un giardino per sé?",
        "If they don't return, there's no pollination in spring. And the town says the garden is useless. Maybe they're right: who keeps a garden for themselves?"
      ),
      choices: [
        {
          id: "stay",
          text: L("Restiamo e riproviamo. Insieme.", "Let's stay and try again. Together."),
          next: "a3"
        },
        {
          id: "honest",
          text: L("Non lo so. Ma il miele di quest'anno esiste.", "I don't know. But this year's honey exists."),
          next: "a3b"
        }
      ]
    },
    {
      id: "a3",
      speaker: "sami",
      text: L(
        "Insieme. Parola grossa, per uno che parla alle api. Tieni: semi di melissa. Se tornano, cominceranno da qui.",
        "Together. Big word, for a man who talks to bees. Here: bee balm seeds. If they come back, they'll start here."
      ),
      effects: { facts: ["semeSami", "arnieCurate"] }
    },
    {
      id: "a3b",
      speaker: "sami",
      text: L(
        "Già. Il miele esiste. Anche quando nessuno lo compra. Tieni: semi di melissa. Se tornano, cominceranno da qui.",
        "True. The honey exists. Even when nobody buys it. Here: bee balm seeds. If they come back, they'll start here."
      ),
      effects: { facts: ["semeSami", "arnieCurate"] }
    }
  ],
  onEnd: { facts: ["semeSami"], flags: ["chapterComplete:vendemmiaApi", "ascolto"] }
};

const g2Rosa: Dialogue = {
  id: "g2_rosa",
  chapter: "vendemmiaApi",
  title: L("Le due tazze", "The two cups"),
  start: "r1",
  nodes: [
    {
      id: "r1",
      speaker: "narrator",
      text: L(
        "Rosa ha apparecchiato la panca con due tazze. Una è piena, l'altra aspetta. Sulla tovaglia ci sono briciole di terra e un cucchiaino d'argento.",
        "Rosa has set the bench with two cups. One is full, the other waits. On the cloth there are crumbs of earth and a little silver spoon."
      ),
      next: "r2"
    },
    {
      id: "r2",
      speaker: "rosa",
      text: L(
        "Ivo non ricorda il mio nome. Ma ricorda l'ora fredda: alle sei e mezza guarda la finestra e aspetta il tè. Ogni giorno.",
        "Ivo doesn't remember my name. But he remembers the cold hour: at half past six he looks at the window and waits for tea. Every day."
      ),
      choices: [
        {
          id: "ask",
          text: L("Come fai a non arrabbiarti?", "How do you not get angry?"),
          next: "r3"
        },
        {
          id: "sit",
          text: L("Mi siedo con te.", "I'll sit with you."),
          next: "r3b"
        }
      ]
    },
    {
      id: "r3",
      speaker: "rosa",
      text: L(
        "Mi arrabbio, altroché. Poi mi ricordo che l'amore, alla fine, è tenere la tazza calda. Anche quando l'altro non sa più chi l'ha messa giù.",
        "I do get angry. Then I remember that love, in the end, is keeping the cup warm. Even when the other no longer knows who put it down."
      ),
      effects: { facts: ["dueTazze", "semeRosa"], flags: ["rosaFiducia"] }
    },
    {
      id: "r3b",
      speaker: "rosa",
      text: L(
        "Brava. Allora tieni anche questi: semi del pero antico. L'amore, alla fine, è tenere la tazza calda. Anche quando l'altro non sa più chi l'ha messa giù.",
        "Good. Then take these too: seeds from the old pear tree. Love, in the end, is keeping the cup warm. Even when the other no longer knows who put it down."
      ),
      effects: { facts: ["dueTazze", "semeRosa"], flags: ["rosaFiducia"] }
    }
  ]
};

const g2Teo: Dialogue = {
  id: "g2_teo",
  chapter: "vendemmiaApi",
  title: L("La lettera di Teo", "Teo's letter"),
  start: "t1",
  nodes: [
    {
      id: "t1",
      speaker: "narrator",
      text: L(
        "Teo ha lasciato il motore della funicolare acceso, come se dovesse partire da un momento all'altro. In tasca ha una lettera di lavoro, piegata in quattro.",
        "Teo has left the funicular engine running, as if he might leave at any moment. In his pocket, a job letter folded in four."
      ),
      next: "t2"
    },
    {
      id: "t2",
      speaker: "teo",
      text: L(
        "A Milano. Turni fissi, niente nebbia. Mi chiedo solo chi porterà su le cose pesanti, se vado. La funicolare è l'unica cosa che porta su il pane.",
        "Milan. Fixed shifts, no fog. I just wonder who'll carry the heavy things up if I go. The funicular is the only thing that brings bread up the hill."
      ),
      choices: [
        {
          id: "help",
          text: L("Ti aiuto io, se serve.", "I'll help, if needed."),
          next: "t3"
        },
        {
          id: "honest",
          text: L("Non lo so. Ma puoi andare lo stesso.", "I don't know. But you can leave anyway."),
          next: "t3b"
        }
      ]
    },
    {
      id: "t3",
      speaker: "teo",
      text: L(
        "Allora forse il colle non è ancora pronto per restare senza. Tieni: semi di tagete. Crescono anche vicino ai binari.",
        "Then maybe the hill isn't ready to stay without me yet. Here: marigold seeds. They grow even beside the rails."
      ),
      effects: { facts: ["semeTeo", "funicolare", "teoAscoltato"] }
    },
    {
      id: "t3b",
      speaker: "teo",
      text: L(
        "Hai ragione. Una funicolare può portare su il pane anche se il macchinista sogna altro. Tieni: semi di tagete. Crescono anche vicino ai binari.",
        "You're right. A funicular can carry bread up even if its driver dreams of something else. Here: marigold seeds. They grow even beside the rails."
      ),
      effects: { facts: ["semeTeo", "funicolare", "teoAscoltato"] }
    }
  ]
};

const g2Cassetta: Dialogue = {
  id: "g2_cassetta",
  chapter: "vendemmiaApi",
  title: L("La cassetta dei semi", "The seed box"),
  start: "c1",
  nodes: [
    {
      id: "c1",
      speaker: "narrator",
      text: L(
        "La cassetta dei semi è ordinata per mesi. Qualcuno ha scritto a matita sul coperchio: «Prima il pero, poi le api, poi noi». In fondo, un rotolo di etichette vuote aspetta un nome.",
        "The seed box is sorted by month. Someone wrote in pencil on the lid: “First the pear tree, then the bees, then us”. At the bottom, a roll of empty labels waits for a name."
      ),
      effects: { facts: ["cassettaSemi", "semiRaccolti"] }
    }
  ]
};

const vendemmiaApi: Chapter = {
  id: "vendemmiaApi",
  number: 2,
  title: L("La vendemmia delle api", "The harvest of bees"),
  subtitle: L("Semi per l'inverno", "Seeds for winter"),
  location: L("Colle delle Ore Fredde · settembre", "Hill of Cold Hours · September"),
  objective: L(
    "Prepara il giardino al freddo. Ascolta Sami, Rosa e Teo; raccogli i semi.",
    "Prepare the garden for the cold. Listen to Sami, Rosa and Teo; gather the seeds."
  ),
  palette: { sky: 0xe8bd84, fog: 0xd8b184, ground: 0x81864f, water: 0xcdbea6, sun: 0xffd08a, ambient: 0xefd6b6, accent: 0xb8663a },
  weather: "clear",
  spawn: [0, 5.6],
  bounds: { minX: -7.4, maxX: 7.4, minZ: -5.6, maxZ: 7.2 },
  actors: [
    { character: "sami", position: [4.9, 1.2], rotation: -1.4 },
    { character: "rosa", position: [-2.5, 1.5], rotation: 0.6 },
    { character: "teo", position: [4.4, 4.0], rotation: 2.5 },
    { character: "mira", position: [3.1, -0.5], rotation: 2.2 }
  ],
  hotspots: [
    { id: "arnie", chapter: "vendemmiaApi", label: L("Le arnie", "The hives"), hint: L("Aiuta Sami con le arnie", "Help Sami with the hives"), position: [4.9, 0, 1.2], radius: 2.0, dialogueId: "g2_api", kind: "look" },
    { id: "rosa", chapter: "vendemmiaApi", label: L("Rosa", "Rosa"), hint: L("Siediti con Rosa", "Sit with Rosa"), position: [-2.5, 0, 1.5], radius: 1.9, dialogueId: "g2_rosa", kind: "talk" },
    { id: "teo", chapter: "vendemmiaApi", label: L("Teo", "Teo"), hint: L("Parla con il funicolista", "Talk to the funicular operator"), position: [4.4, 0, 4.0], radius: 2.0, dialogueId: "g2_teo", kind: "talk" },
    { id: "cassetta", chapter: "vendemmiaApi", label: L("Cassetta dei semi", "Seed box"), hint: L("Ordina la cassetta dei semi", "Sort the seed box"), position: [-0.4, 0, -1.4], radius: 1.8, dialogueId: "g2_cassetta", kind: "look" }
  ],
  dialogues: [g2Api, g2Rosa, g2Teo, g2Cassetta]
};

/* ---------------------------------------------------------- episodio 3 */

const g3OraFredda: Dialogue = {
  id: "g3_oraFredda",
  chapter: "oraFredda",
  title: L("Quando la luce diventa blu", "When the light turns blue"),
  start: "o1",
  nodes: [
    {
      id: "o1",
      speaker: "narrator",
      text: L(
        "La luce scende dietro il colle e diventa blu. È l'ora fredda: il momento in cui il giardino smette di chiedere e comincia ad aspettare.",
        "The light sinks behind the hill and turns blue. It's the cold hour: the moment when the garden stops asking and starts waiting."
      ),
      next: "o2"
    },
    {
      id: "o2",
      speaker: "nella",
      text: L(
        "Accendo le lanterne. Una, due, tre. La serra si accende come una lanterna in mezzo alla nebbia.",
        "I light the lanterns. One, two, three. The greenhouse glows like a lantern in the fog."
      ),
      next: "o3"
    },
    {
      id: "o3",
      speaker: "narrator",
      text: L(
        "In valle, il paese è già scomparso in un mare di foschia. Sul colle restano solo le luci che hai acceso tu.",
        "Down in the valley, the town has already vanished into a sea of mist. On the hill, only the lights you lit remain."
      ),
      effects: { facts: ["oraFredda", "nebbiaValle", "lanterneAccese"] }
    }
  ],
  onEnd: { facts: ["oraFredda", "nebbiaValle", "lanterneAccese"], flags: ["chapterComplete:oraFredda", "ascolto"] }
};

const g3Rosa: Dialogue = {
  id: "g3_rosa",
  chapter: "oraFredda",
  title: L("La sedia di Ivo", "Ivo's chair"),
  start: "r1",
  nodes: [
    {
      id: "r1",
      speaker: "narrator",
      text: L(
        "Rosa ha portato una coperta per due e una tazza vuota. Sulla panca, accanto a lei, c'è il posto di Ivo.",
        "Rosa has brought a blanket for two and an empty cup. On the bench, beside her, is Ivo's place."
      ),
      next: "r2"
    },
    {
      id: "r2",
      speaker: "rosa",
      text: L(
        "Oggi l'ho portato qui. Ha guardato il pero per un'ora senza dire niente. Poi ha chiesto se poteva tornare in primavera. Il paese vuole vendere il giardino, sai? Dice che costa troppo tenerlo per chi non lo usa.",
        "I brought him here today. He looked at the pear tree for an hour without saying a word. Then he asked if he could come back in spring. The town wants to sell the garden, you know? Says it costs too much to keep for those who don't use it."
      ),
      choices: [
        {
          id: "promise",
          text: L("Tornerà. E io tengo il posto.", "He'll come back. And I'll keep his place."),
          effects: { flags: ["promessaRosa"] },
          next: "r3"
        },
        {
          id: "listen",
          text: L("Non serve promettere. Basta la sedia.", "No need to promise. The chair is enough."),
          effects: { flags: ["ascoltoRosa"] },
          next: "r3b"
        }
      ]
    },
    {
      id: "r3",
      speaker: "rosa",
      text: L(
        "Allora il giardino ha già una ragione per restare. Ma tu lo stai usando, no? Siediti. Il tè non aspetta.",
        "Then the garden already has a reason to stay. But you're using it, aren't you? Sit down. Tea doesn't wait."
      ),
      effects: { facts: ["visitaIvo", "cicloGiardino"] }
    },
    {
      id: "r3b",
      speaker: "rosa",
      text: L(
        "Saggia. Le promesse pesano, le sedie no. Ma tu lo stai usando, vero? Siediti. Il tè non aspetta.",
        "Wise. Promises are heavy, chairs are not. But you're using it, aren't you? Sit down. Tea doesn't wait."
      ),
      effects: { facts: ["visitaIvo", "cicloGiardino"] }
    }
  ]
};

const g3Mira: Dialogue = {
  id: "g3_mira",
  chapter: "oraFredda",
  title: L("Ore fredde del Colle", "Cold hours of the hill"),
  start: "m1",
  nodes: [
    {
      id: "m1",
      speaker: "narrator",
      text: L(
        "Mira ha legato un quaderno al pero con uno spago. Sulla copertina: «Ore fredde del Colle, anno primo».",
        "Mira has tied a notebook to the pear tree with string. On the cover: “Cold hours of the hill, year one”."
      ),
      next: "m2"
    },
    {
      id: "m2",
      speaker: "mira",
      text: L(
        "Se scrivo che ore sono, la luce non può sparire senza lasciare traccia. È come un seme, ma fatto di parole.",
        "If I write down the time, the light can't vanish without leaving a trace. It's like a seed, but made of words."
      ),
      choices: [
        {
          id: "write",
          text: L("Scrivo anch'io l'ora di oggi.", "I'll write today's time too."),
          effects: { flags: ["scriveOra"] },
          next: "m3"
        },
        {
          id: "smile",
          text: L("Sei una scienziata del tramonto.", "You're a scientist of dusk."),
          next: "m3b"
        }
      ]
    },
    {
      id: "m3",
      speaker: "mira",
      text: L(
        "18:47. Ecco fatto. Tieni, è un seme di calendula: tu scrivi le ore, io le faccio fiorire. Domani torni? Il pero aspetta.",
        "18:47. Done. Here, it's a marigold seed: you write the hours, I make them bloom. Coming back tomorrow? The pear tree is waiting."
      ),
      effects: { facts: ["taccuinoOre", "semeMira"], flags: ["miraFiducia"] }
    },
    {
      id: "m3b",
      speaker: "mira",
      text: L(
        "Me l'ha detto anche il pero. Tieni, è un seme di calendula: tu scrivi le ore, io le faccio fiorire. Domani torni? Il pero aspetta.",
        "The pear tree told me that too. Here, a marigold seed: you write the hours, I make them bloom. Coming back tomorrow? The pear tree is waiting."
      ),
      effects: { facts: ["taccuinoOre", "semeMira"], flags: ["miraFiducia"] }
    }
  ]
};

const g3Teo: Dialogue = {
  id: "g3_teo",
  chapter: "oraFredda",
  title: L("L'ultimo viaggio", "The last trip"),
  start: "t1",
  nodes: [
    {
      id: "t1",
      speaker: "narrator",
      text: L(
        "Teo ha riempito la funicolare di casse di mele, lanterne e coperte. «Se il paese non sale, scendiamo noi da loro», brontola.",
        "Teo has filled the funicular with crates of apples, lanterns and blankets. “If the town won't come up, we go down to them,” he mutters."
      ),
      next: "t2"
    },
    {
      id: "t2",
      speaker: "teo",
      text: L(
        "La lettera dice che posso partire a novembre. Ma la funicolare è l'unica cosa che porta su il pane. Che faccio?",
        "The letter says I can leave in November. But the funicular is the only thing that carries bread up the hill. What do I do?"
      ),
      choices: [
        {
          id: "wait",
          text: L("Aspetta la primavera.", "Wait for spring."),
          next: "t3"
        },
        {
          id: "go",
          text: L("Vai. E torna a raccontarla.", "Go. And come back to tell us."),
          next: "t3b"
        }
      ]
    },
    {
      id: "t3",
      speaker: "teo",
      text: L(
        "La primavera. Facile a dirsi, per chi sta su. Tieni: semi di tagete. Crescono anche vicino ai binari, così non mi dimentico di loro.",
        "Spring. Easy to say, for those who stay up here. Here: marigold seeds. They grow even beside the rails, so I won't forget them."
      ),
      effects: { facts: ["ultimoViaggio", "semeTeo"], flags: ["teoPronto"] }
    },
    {
      id: "t3b",
      speaker: "teo",
      text: L(
        "Raccontarla. Come una favola per chi resta in basso. Tieni: semi di tagete. Crescono anche vicino ai binari, così non mi dimentico di loro.",
        "Tell it. Like a tale for those who stay down below. Here: marigold seeds. They grow even beside the rails, so I won't forget them."
      ),
      effects: { facts: ["ultimoViaggio", "semeTeo"], flags: ["teoPronto"] }
    }
  ]
};

const oraFredda: Chapter = {
  id: "oraFredda",
  number: 3,
  title: L("L'ora fredda", "The cold hour"),
  subtitle: L("La luce che aspetta", "The light that waits"),
  location: L("Colle delle Ore Fredde · fine ottobre", "Hill of Cold Hours · late October"),
  objective: L(
    "Accendi le lanterne. Siediti con Rosa, ascolta Mira e Teo mentre scende la nebbia.",
    "Light the lanterns. Sit with Rosa, listen to Mira and Teo as the fog comes down."
  ),
  palette: { sky: 0x7f96b4, fog: 0x93a6bc, ground: 0x566852, water: 0xb6c3d2, sun: 0xcfe0f2, ambient: 0x9fb2c8, accent: 0x6d8aa3 },
  weather: "clear",
  spawn: [0, 5.6],
  bounds: { minX: -7.4, maxX: 7.4, minZ: -5.6, maxZ: 7.2 },
  actors: [
    { character: "rosa", position: [-2.5, 1.5], rotation: 0.6 },
    { character: "mira", position: [3.1, -0.5], rotation: 2.2 },
    { character: "teo", position: [4.4, 4.0], rotation: 2.5 },
    { character: "sami", position: [4.9, 1.2], rotation: -1.4 }
  ],
  hotspots: [
    { id: "serra", chapter: "oraFredda", label: L("Le lanterne", "The lanterns"), hint: L("Accendi le lanterne all'ora fredda", "Light the lanterns at the cold hour"), position: [-2.0, 0, -1.4], radius: 2.1, dialogueId: "g3_oraFredda", kind: "look" },
    { id: "panchina", chapter: "oraFredda", label: L("La panca", "The bench"), hint: L("Siediti con Rosa", "Sit with Rosa"), position: [-2.5, 0, 1.6], radius: 1.9, dialogueId: "g3_rosa", kind: "sit" },
    { id: "pero", chapter: "oraFredda", label: L("Il pero antico", "The old pear tree"), hint: L("Parla con Mira al pero", "Talk to Mira at the pear tree"), position: [1.8, 0, -1.9], radius: 2.0, dialogueId: "g3_mira", kind: "talk" },
    { id: "funicolare", chapter: "oraFredda", label: L("La funicolare", "The funicular"), hint: L("Aiuta Teo con le casse", "Help Teo with the crates"), position: [4.4, 0, 4.2], radius: 2.0, dialogueId: "g3_teo", kind: "talk" }
  ],
  dialogues: [g3OraFredda, g3Rosa, g3Mira, g3Teo]
};

/* ---------------------------------------------------------- episodio 4 */

const g4Gelata: Dialogue = {
  id: "g4_gelata",
  chapter: "primaGelata",
  title: L("Le ore più fredde", "The coldest hours"),
  start: "f1",
  nodes: [
    {
      id: "f1",
      speaker: "narrator",
      text: L(
        "La prima gelata arriva di notte. Le pozzanghere diventano vetro e il pero scricchiola come una porta chiusa.",
        "The first frost arrives at night. Puddles turn to glass and the pear tree creaks like a closing door."
      ),
      next: "f2"
    },
    {
      id: "f2",
      speaker: "nella",
      text: L("Bisogna scegliere cosa tenere al caldo.", "I have to choose what to keep warm."),
      choices: [
        {
          id: "stove",
          text: L("Tieni la stufa accesa per le piantine.", "Keep the stove on for the seedlings."),
          next: "f3"
        },
        {
          id: "open",
          text: L("Apri la serra a chi ha bisogno di un tetto.", "Open the greenhouse to anyone needing a roof."),
          next: "f3b"
        }
      ]
    },
    {
      id: "f3",
      speaker: "narrator",
      text: L(
        "La stufa mangia legna tutta la notte. Le piantine resistono. Verso l'alba, qualcuno bussa lo stesso: la porta non è mai stata chiusa davvero.",
        "The stove eats wood all night. The seedlings hold on. Near dawn, someone knocks anyway: the door was never really shut."
      ),
      effects: { facts: ["primaGelata", "serraNellaNotte"] },
      next: "f4"
    },
    {
      id: "f3b",
      speaker: "narrator",
      text: L(
        "La serra resta aperta. Due coperte in più, una tazza in più, il vapore dei respiri sui vetri. Verso l'alba nessuno ha freddo.",
        "The greenhouse stays open. Two extra blankets, one extra cup, breath steaming on the glass. By dawn nobody is cold."
      ),
      effects: { facts: ["primaGelata", "serraApertaNotte"] },
      next: "f4"
    },
    {
      id: "f4",
      speaker: "narrator",
      text: L(
        "Nessuno ti chiederà di salvare tutto. Solo di restare sveglia per le cose che ami.",
        "Nobody will ask you to save everything. Only to stay awake for the things you love."
      ),
      effects: { facts: ["mieleInverno", "notteGelata"] }
    }
  ],
  onEnd: { facts: ["primaGelata", "mieleInverno"], flags: ["chapterComplete:primaGelata", "ascolto"] }
};

const g4Sami: Dialogue = {
  id: "g4_sami",
  chapter: "primaGelata",
  title: L("Il miele d'inverno", "Winter honey"),
  start: "s1",
  nodes: [
    {
      id: "s1",
      speaker: "narrator",
      text: L(
        "Sami ha avvolto le arnie in sacchi di iuta. Sul coperchio di una cassa c'è una goccia di miele rappreso, dura come ambra.",
        "Sami has wrapped the hives in burlap sacks. On one lid a drop of honey has set hard as amber."
      ),
      next: "s2"
    },
    {
      id: "s2",
      speaker: "sami",
      text: L(
        "Se le copro bene, forse una colonia è sopravvissuta. Inverno in una scatola di legno. Chi l'avrebbe detto che anche le api aspettano.",
        "If I wrap them well, maybe one colony survived. Winter in a wooden box. Who'd have thought bees wait too."
      ),
      choices: [
        {
          id: "help",
          text: L("Ti passo la iuta.", "Let me hand you the burlap."),
          next: "s3"
        },
        {
          id: "ask",
          text: L("E se non tornano?", "And if they don't come back?"),
          next: "s3b"
        }
      ]
    },
    {
      id: "s3",
      speaker: "sami",
      text: L(
        "Grazie. Tieni un barattolo di miele dell'ultima estate: per le mattine fredde. E semi di melissa, che non si sa mai.",
        "Thank you. Here's a jar of last summer's honey: for cold mornings. And bee balm seeds, just in case."
      ),
      effects: { facts: ["arnieProtette", "mieleInverno", "semeSami"] }
    },
    {
      id: "s3b",
      speaker: "sami",
      text: L(
        "Se non tornano, almeno ho coperto bene quelle che c'erano. Tieni un barattolo di miele dell'ultima estate: per le mattine fredde. E semi di melissa.",
        "If they don't return, at least I wrapped the ones that were here. Here's a jar of last summer's honey: for cold mornings. And bee balm seeds."
      ),
      effects: { facts: ["arnieProtette", "mieleInverno", "semeSami"] }
    }
  ]
};

const g4Rosa: Dialogue = {
  id: "g4_rosa",
  chapter: "primaGelata",
  title: L("La tazza vuota", "The empty cup"),
  start: "r1",
  nodes: [
    {
      id: "r1",
      speaker: "narrator",
      text: L(
        "Sulla panca c'è una sola tazza. L'altra è stata portata via. La neve sul pero si sta posando come una mano leggera.",
        "There is only one cup on the bench. The other has been taken away. Snow settles on the pear tree like a light hand."
      ),
      next: "r2"
    },
    {
      id: "r2",
      speaker: "rosa",
      text: L(
        "Ivo non è più tornato dalla clinica. Ma mi ha lasciato una cosa: una bustina di semi di pero. Dice che li ha presi dal pero antico, quando ancora si ricordava.",
        "Ivo never came back from the clinic. But he left me something: a packet of pear seeds. He said he took them from the old pear tree, when he still remembered."
      ),
      choices: [
        {
          id: "hold",
          text: L("Tieni la tazza calda. Ci penso io al fuoco.", "Keep the cup warm. I'll take care of the fire."),
          next: "r3"
        },
        {
          id: "listen",
          text: L("Ti ascolto. Raccontami di lui.", "I'm listening. Tell me about him."),
          next: "r3b"
        }
      ]
    },
    {
      id: "r3",
      speaker: "rosa",
      text: L(
        "L'amore non è ricordarsi tutto. È lasciare qualcosa che germogli al posto tuo. Tieni i semi. Io scaldo l'acqua.",
        "Love is not remembering everything. It's leaving something to sprout in your place. Take the seeds. I'll heat the water."
      ),
      effects: { facts: ["tazzaVuota", "semeRosa"], flags: ["ascoltoRosa"] }
    },
    {
      id: "r3b",
      speaker: "rosa",
      text: L(
        "Mi diceva sempre: «Ricordati di me quando fiorisce il pero». L'amore non è ricordarsi tutto: è lasciare qualcosa che germogli al posto tuo. Tieni i semi.",
        "He always told me: “Remember me when the pear tree blooms”. Love is not remembering everything: it's leaving something to sprout in your place. Take the seeds."
      ),
      effects: { facts: ["tazzaVuota", "semeRosa"], flags: ["ascoltoRosa"] }
    }
  ]
};

const g4Mira: Dialogue = {
  id: "g4_mira",
  chapter: "primaGelata",
  title: L("La sciarpa del pero", "The pear tree's scarf"),
  start: "m1",
  nodes: [
    {
      id: "m1",
      speaker: "narrator",
      text: L(
        "Mira ha avvolto il tronco del pero con una sciarpa di lana rossa. Sulla corteccia c'è un biglietto nuovo: «Torna in primavera. Firmato: il pero».",
        "Mira has wrapped the pear trunk in a red wool scarf. On the bark there's a new note: “Come back in spring. Signed: the pear tree”."
      ),
      effects: { facts: ["notaPero", "peroCoperto"] },
      next: "m2"
    },
    {
      id: "m2",
      speaker: "mira",
      text: L(
        "Se glielo scrivo, Ivo si ricorda che il pero esiste. Anche quando si dimentica tutto il resto. Tieni: un altro seme di calendula. Per la luce rosa.",
        "If I write it down, Ivo remembers the pear tree exists. Even when he forgets all the rest. Here: another marigold seed. For the pink light."
      ),
      effects: { facts: ["semeMira"], flags: ["miraFiducia"] }
    }
  ]
};

const primaGelata: Chapter = {
  id: "primaGelata",
  number: 4,
  title: L("La prima gelata", "The first frost"),
  subtitle: L("Cosa tenere al caldo", "What to keep warm"),
  location: L("Colle delle Ore Fredde · notte di dicembre", "Hill of Cold Hours · December night"),
  objective: L(
    "Resta nella serra. Scegli cosa tenere al caldo e cosa lasciare riposare.",
    "Stay in the greenhouse. Choose what to keep warm and what to let rest."
  ),
  palette: { sky: 0x172433, fog: 0x243445, ground: 0x8c9aa0, water: 0x8fa2b4, sun: 0xd7e6ff, ambient: 0x4d6278, accent: 0xf2b45e },
  weather: "night",
  spawn: [0, 5.6],
  bounds: { minX: -7.4, maxX: 7.4, minZ: -5.6, maxZ: 7.2 },
  actors: [
    { character: "sami", position: [4.9, 1.2], rotation: -1.4 },
    { character: "rosa", position: [-2.5, 1.5], rotation: 0.6 },
    { character: "mira", position: [3.1, -0.5], rotation: 2.2 }
  ],
  hotspots: [
    { id: "serra", chapter: "primaGelata", label: L("La serra", "The greenhouse"), hint: L("Scegli cosa tenere al caldo", "Choose what to keep warm"), position: [-2.0, 0, -1.4], radius: 2.1, dialogueId: "g4_gelata", kind: "look" },
    { id: "arnie", chapter: "primaGelata", label: L("Le arnie", "The hives"), hint: L("Aiuta Sami a coprire le arnie", "Help Sami cover the hives"), position: [4.9, 0, 1.2], radius: 2.0, dialogueId: "g4_sami", kind: "talk" },
    { id: "panchina", chapter: "primaGelata", label: L("La panca", "The bench"), hint: L("Siediti con Rosa", "Sit with Rosa"), position: [-2.5, 0, 1.6], radius: 1.9, dialogueId: "g4_rosa", kind: "sit" },
    { id: "pero", chapter: "primaGelata", label: L("Il pero antico", "The old pear tree"), hint: L("Guarda la sciarpa del pero", "Look at the pear tree's scarf"), position: [1.8, 0, -1.9], radius: 2.0, dialogueId: "g4_mira", kind: "look" }
  ],
  dialogues: [g4Gelata, g4Sami, g4Rosa, g4Mira]
};

/* ---------------------------------------------------------- episodio 5 */

const g5Finale: Dialogue = {
  id: "g5_finale",
  chapter: "disgelo",
  title: L("Il disgelo", "The thaw"),
  start: "f1",
  nodes: [
    {
      id: "f1",
      speaker: "narrator",
      text: L(
        "Il disgelo arriva in una notte. La neve sul pero si scioglie e lascia il posto a gemme bianche. Sulla cassetta dei semi c'è un foglio nuovo, con la calligrafia di Rosa: «Adesso decide chi resta».",
        "The thaw arrives in a single night. Snow on the pear tree melts and gives way to white buds. On the seed box, a new note in Rosa's hand: “Now whoever stays decides”."
      ),
      next: "f2"
    },
    {
      id: "f2",
      speaker: "nella",
      text: L(
        "Un anno fa pensavo che un giardino fosse un posto. Adesso so che è una domanda.",
        "A year ago I thought a garden was a place. Now I know it is a question."
      ),
      choices: [
        {
          id: "open",
          text: L(
            "Tenere il giardino aperto tutto l'anno: luci accese, porta mai chiusa.",
            "Keep the garden open all year: lights on, door never shut."
          ),
          ending: "open",
          next: "f_open"
        },
        {
          id: "rest",
          text: L(
            "Lasciare riposare la terra e portare i semi in paese.",
            "Let the earth rest and carry the seeds down to the town."
          ),
          ending: "rest",
          next: "f_rest"
        },
        {
          id: "sown",
          text: L(
            "Seminare i cinque semi in tutta la valle, di colle in colle.",
            "Sow the five seeds across the valley, from hill to hill."
          ),
          requires: { facts: ["semeNella", "semeSami", "semeRosa", "semeMira", "semeTeo"], flags: ["ascolto"] },
          lockedHint: L(
            "Servono i cinque semi e il tempo di ascoltare.",
            "You need all five seeds and the time to listen."
          ),
          ending: "sown",
          next: "f_sown"
        }
      ]
    },
    {
      id: "f_open",
      speaker: "narrator",
      text: L(
        "La serra resta accesa tutto l'anno. Chi passa trova tè caldo, una sedia e qualcuno che aspetta. Il pero fiorisce anche a gennaio, per fare un favore alla luce.",
        "The greenhouse stays lit all year. Whoever passes finds hot tea, a chair and someone waiting. The pear tree blooms even in January, as a favour to the light."
      )
    },
    {
      id: "f_rest",
      speaker: "narrator",
      text: L(
        "La terra dorme. I semi partono in bicicletta verso il paese, nelle tasche di chi ha imparato a custodirli. In primavera, sulla panca, qualcuno apparecchierà ancora per due.",
        "The earth sleeps. The seeds leave by bicycle for the town, in the pockets of those who learned to keep them. In spring, on the bench, someone will still set two cups."
      )
    },
    {
      id: "f_sown",
      speaker: "narrator",
      text: L(
        "I cinque semi attraversano la valle. In primavera, su cinque colline diverse, qualcuno accende una lanterna e scrive l'ora: 18:42. La luce diventa blu. Il giardino aspetta.",
        "The five seeds cross the valley. In spring, on five different hills, someone lights a lantern and writes the hour: 18:42. The light turns blue. The garden waits."
      )
    }
  ],
  onEnd: { facts: ["finaleScelto"], flags: ["chapterComplete:disgelo", "ascolto"] }
};

const g5Sami: Dialogue = {
  id: "g5_sami",
  chapter: "disgelo",
  title: L("La prima ape", "The first bee"),
  start: "s1",
  nodes: [
    {
      id: "s1",
      speaker: "narrator",
      text: L(
        "Sopra la prima arnia c'è una macchia gialla che si muove. Una ape. Poi due. Poi il ronzio, piano, come un motore che si ricorda di accendersi.",
        "Above the first hive there's a yellow speck moving. One bee. Then two. Then the hum, low, like an engine remembering how to start."
      ),
      next: "s2"
    },
    {
      id: "s2",
      speaker: "sami",
      text: L(
        "Sono tornate. Non tutte, ma abbastanza. Il miele di quest'anno avrà un sapore strano: sa di attesa. Tieni i semi di melissa: li ho tenuti per te tutto l'inverno.",
        "They came back. Not all, but enough. This year's honey will taste strange: it tastes of waiting. Here are the bee balm seeds: I kept them for you all winter."
      ),
      effects: { facts: ["primaApe", "arnieRinate", "semeSami"], flags: ["samiResta"] }
    }
  ]
};

const g5Rosa: Dialogue = {
  id: "g5_rosa",
  chapter: "disgelo",
  title: L("Due tazze, di nuovo", "Two cups, again"),
  start: "r1",
  nodes: [
    {
      id: "r1",
      speaker: "narrator",
      text: L(
        "Rosa ha riportato due tazze sulla panca. Una è per lei. L'altra, dice, è per chiunque passi. Il vento porta odore di terra scoperta.",
        "Rosa has brought two cups back to the bench. One is for her. The other, she says, is for whoever passes by. The wind carries the smell of uncovered earth."
      ),
      choices: [
        {
          id: "sit",
          text: L("Mi siedo con te.", "I'll sit with you."),
          next: "r2"
        },
        {
          id: "tea",
          text: L("Accetto il tè.", "I'll have some tea."),
          next: "r2"
        }
      ]
    },
    {
      id: "r2",
      speaker: "rosa",
      text: L(
        "Ivo avrebbe detto che il pero è in ritardo. Ha ragione: gli anni non contano, quando si aspetta qualcosa di bello. Tieni questi semi: sono del pero, per chi verrà dopo di noi.",
        "Ivo would have said the pear tree is late. He's right: years don't count when you're waiting for something beautiful. Take these seeds: they're from the pear tree, for whoever comes after us."
      ),
      effects: { facts: ["primaPrimavera", "dueTazzeDiNuovo", "semeRosa"] }
    }
  ]
};

const g5Mira: Dialogue = {
  id: "g5_mira",
  chapter: "disgelo",
  title: L("La luce rosa", "The pink light"),
  start: "m1",
  nodes: [
    {
      id: "m1",
      speaker: "narrator",
      text: L(
        "Il pero è coperto di fiori. Mira li conta ad alta voce, poi smette e sorride: «Non si contano. Si guardano.»",
        "The pear tree is covered in blossom. Mira counts them out loud, then stops and smiles: “You don't count them. You look at them.”"
      ),
      effects: { facts: ["peroFiorito", "fioritura"] },
      next: "m2"
    },
    {
      id: "m2",
      speaker: "mira",
      text: L(
        "Ho scritto anche oggi l'ora fredda. Ma oggi la luce non diventa blu: diventa rosa. Tieni: un seme di calendula per il prossimo inverno.",
        "I wrote down today's cold hour too. But today the light doesn't turn blue: it turns pink. Here: a marigold seed for next winter."
      ),
      effects: { facts: ["taccuinoPrimavera", "semeMira"], flags: ["miraFiducia"] }
    }
  ]
};

const g5Teo: Dialogue = {
  id: "g5_teo",
  chapter: "disgelo",
  title: L("La funicolare piena", "The crowded funicular"),
  start: "t1",
  nodes: [
    {
      id: "t1",
      speaker: "narrator",
      text: L(
        "La funicolare è piena di gente. Bambini, vecchi, qualcuno con una bicicletta. Teo suona il campanello due volte, stonato come sempre.",
        "The funicular is full of people. Children, old folk, someone with a bicycle. Teo rings the bell twice, off-key as always."
      ),
      next: "t2"
    },
    {
      id: "t2",
      speaker: "teo",
      text: L(
        "Ho rifiutato il posto a Milano. Mi hanno detto che sono matto. Gli ho risposto che di matto, qui, ci si ammala solo se si smette di salire. Tieni: semi di tagete per i binari.",
        "I turned down the job in Milan. They said I'm mad. I told them that up here you only go mad if you stop climbing. Here: marigold seeds for the rails."
      ),
      choices: [
        {
          id: "smile",
          text: L("Bravo.", "Good."),
          next: "t3"
        },
        {
          id: "ask",
          text: L("E se poi ti penti?", "And if you regret it?"),
          next: "t3b"
        }
      ]
    },
    {
      id: "t3",
      speaker: "teo",
      text: L("Allora domani porto su un'altra cassa di vasi. E anche un po' di pane, che non si sa mai.", "Then tomorrow I'll bring up another crate of pots. And some bread, just in case."),
      effects: { facts: ["funicolarePiena", "semeTeo"], flags: ["teoResta"] }
    },
    {
      id: "t3b",
      speaker: "teo",
      text: L("Allora verrò a pentirmi qui, con te. Domani porto su un'altra cassa di vasi. E anche un po' di pane.", "Then I'll come and regret it here, with you. Tomorrow I'll bring up another crate of pots. And some bread."),
      effects: { facts: ["funicolarePiena", "semeTeo"], flags: ["teoResta"] }
    }
  ]
};

const disgelo: Chapter = {
  id: "disgelo",
  number: 5,
  title: L("Il disgelo", "The thaw"),
  subtitle: L("La luce rosa", "The pink light"),
  location: L("Colle delle Ore Fredde · marzo", "Hill of Cold Hours · March"),
  objective: L(
    "Apri di nuovo il giardino. Scegli cosa lasciare acceso.",
    "Open the garden again. Choose what to leave on."
  ),
  palette: { sky: 0xd6e6e8, fog: 0xdce9e4, ground: 0x91a771, water: 0xe2e9e2, sun: 0xfff3d6, ambient: 0xe8f0e4, accent: 0xd98a6a },
  weather: "clear",
  spawn: [0, 5.6],
  bounds: { minX: -7.4, maxX: 7.4, minZ: -5.6, maxZ: 7.2 },
  actors: [
    { character: "sami", position: [4.9, 1.2], rotation: -1.4 },
    { character: "rosa", position: [-2.5, 1.5], rotation: 0.6 },
    { character: "mira", position: [3.1, -0.5], rotation: 2.2 },
    { character: "teo", position: [4.4, 4.0], rotation: 2.5 }
  ],
  hotspots: [
    { id: "serra", chapter: "disgelo", label: L("La serra", "The greenhouse"), hint: L("Scegli cosa lasciare acceso", "Choose what to leave on"), position: [-2.0, 0, -1.4], radius: 2.1, dialogueId: "g5_finale", kind: "talk" },
    { id: "arnie", chapter: "disgelo", label: L("Le arnie", "The hives"), hint: L("Guarda la prima ape", "Look at the first bee"), position: [4.9, 0, 1.2], radius: 2.0, dialogueId: "g5_sami", kind: "look" },
    { id: "panchina", chapter: "disgelo", label: L("La panca", "The bench"), hint: L("Siediti con Rosa", "Sit with Rosa"), position: [-2.5, 0, 1.6], radius: 1.9, dialogueId: "g5_rosa", kind: "sit" },
    { id: "pero", chapter: "disgelo", label: L("Il pero in fiore", "The blossoming pear tree"), hint: L("Guarda la luce rosa con Mira", "Look at the pink light with Mira"), position: [1.8, 0, -1.9], radius: 2.0, dialogueId: "g5_mira", kind: "talk" },
    { id: "funicolare", chapter: "disgelo", label: L("La funicolare", "The funicular"), hint: L("Accogli chi sale dal paese", "Welcome those coming up from town"), position: [4.4, 0, 4.2], radius: 2.0, dialogueId: "g5_teo", kind: "talk" }
  ],
  dialogues: [g5Finale, g5Sami, g5Rosa, g5Mira, g5Teo]
};

export const CHAPTERS: Chapter[] = [ultimaEstate, vendemmiaApi, oraFredda, primaGelata, disgelo];

/* --------------------------------------------------------------- finali */

const FIVE_SEEDS = {
  facts: ["semeNella", "semeSami", "semeRosa", "semeMira", "semeTeo"]
};

export const ENDINGS: Record<string, Ending> = {
  open: {
    id: "open",
    title: L("Il giardino aperto", "The open garden"),
    kicker: L("Hai scelto di tenere accesa la serra", "You chose to keep the greenhouse lit"),
    body: L(
      "Il Colle delle Ore Fredde non chiude più. La serra diventa un rifugio: tè caldo, una stufa, coperte appese ad asciugare e un posto a tavola per chiunque arrivi alle sei e mezza. Rosa insegna ai bambini a riconoscere l'ora fredda; Sami porta il miele; Teo suona il campanello anche quando la funicolare è vuota, perché da basso lo sentano. Il pero fiorisce a marzo e a volte anche a gennaio. Nella non chiama più questa cosa «lavoro»: la chiama «tenere la porta aperta». La felicità, sul colle, non è uno stato permanente: è una luce che qualcuno accende ogni sera, sapendo che qualcun altro la vedrà.",
      "The Hill of Cold Hours never closes again. The greenhouse becomes a shelter: hot tea, a stove, blankets drying by the glass and a place at the table for whoever arrives at half past six. Rosa teaches children to recognise the cold hour; Sami brings honey; Teo rings the bell even when the funicular is empty, so they hear it down in the town. The pear tree blooms in March and sometimes in January too. Nella no longer calls this “work”: she calls it “keeping the door open”. Happiness on the hill is not a permanent state: it is a light someone lights each evening, knowing someone else will see it."
    ),
    epilogue: [
      L("Il paese non vende il terreno: lo affida a una cooperativa di cui Rosa è presidente onoraria e unica voce con diritto di veto. Il veto è sempre la stessa parola: «Apriamo».",
        "The town doesn't sell the land: it entrusts it to a cooperative where Rosa is honorary president and sole veto holder. The veto is always the same word: “Let's open”."),
      L("Mira ha finito il suo quaderno e ne ha cominciato un altro. Il primo volume è nella cassetta dei semi, insieme alle etichette vuote.",
        "Mira finished her notebook and started another. The first volume lives in the seed box, with the empty labels."),
      L("La sera, quando la luce diventa blu, la serra si accende da sola. Nella guarda il colle dalla funicolare e non sente più freddo.",
        "In the evening, when the light turns blue, the greenhouse lights up by itself. Nella looks at the hill from the funicular and no longer feels cold.")
    ],
    bonusEpilogue: [
      {
        requires: FIVE_SEEDS,
        lines: [
          L("I cinque semi piantati da Nella quel primo marzo diventano cinque angoli del giardino: melissa, pero, calendule, tagete, nasturzi. Ogni angolo ha una targhetta con un nome e un'ora: 18:42.",
            "The five seeds Nella planted that first March become five corners of the garden: bee balm, pear, marigolds, tagetes, nasturtiums. Each corner has a tag with a name and a time: 18:42."),
          L("Sulla panca, a fine stagione, ci sono sei tazze. Nessuno ricorda chi abbia portato la sesta. Va bene così.",
            "By the end of the season there are six cups on the bench. Nobody remembers who brought the sixth. That's fine.")
        ]
      }
    ],
    peopleEpilogue: [
      {
        character: "sami",
        requires: { facts: ["semeSami"] },
        text: L("Sami diventa l'apicoltore del colle e delle scuole: le sue arnie crescono di tre colonie e il miele d'inverno si vende in paese con l'etichetta «Ore Fredde».",
          "Sami becomes the hill's and the schools' beekeeper: his hives grow by three colonies and the winter honey sells in town labelled “Cold Hours”.")
      },
      {
        character: "rosa",
        requires: { facts: ["semeRosa"] },
        text: L("Rosa apparecchia ancora per due, ma la seconda tazza ora è per chi passa. La chiama «il turno di Ivo» e sorride quando qualcuno la usa.",
          "Rosa still sets two cups, but the second is now for whoever passes by. She calls it “Ivo's shift” and smiles whenever someone uses it.")
      },
      {
        character: "mira",
        requires: { facts: ["semeMira"] },
        text: L("Mira compila il calendario delle ore fredde del colle per il terzo anno. Ha aggiunto una colonna nuova: «Chi era con me».",
          "Mira has kept the hill's calendar of cold hours for a third year. She added a new column: “Who was with me”.")
      },
      {
        character: "teo",
        requires: { facts: ["semeTeo"] },
        text: L("Teo non è più solo il funicolista: è quello che porta su il pane, i vasi e le notizie. Suona il campanello due volte anche quando è vuoto.",
          "Teo is no longer just the funicular driver: he's the one who carries up bread, pots and news. He rings the bell twice even when it's empty.")
      }
    ]
  },
  rest: {
    id: "rest",
    title: L("Il giardino a riposo", "The resting garden"),
    kicker: L("Hai scelto di lasciare dormire la terra", "You chose to let the earth sleep"),
    body: L(
      "La serra si spegne piano, come si chiude una porta su una stanza dove qualcuno dorme. Nella porta i semi in paese dentro cassette di legno, con le etichette scritte a mano: pero, melissa, calendule, tagete, nasturzi. Sulla panca resta una sola tazza, e va bene: certe attese non hanno bisogno di essere riempite. Il colle si copre di neve e poi di erba nuova; il pero fiorisce da solo, senza che nessuno debba guardarlo per forza. La malinconia, qui, non è un fallimento. È il riposo di qualcosa che ha lavorato tutta l'estate. E l'amore, alla fine, è anche sapere quando non chiedere più nulla a un giardino.",
      "The greenhouse lights go out slowly, the way a door closes on a room where someone is sleeping. Nella carries the seeds down to town in wooden crates, hand-written labels: pear, bee balm, marigolds, tagetes, nasturtiums. One cup remains on the bench, and that's all right: some waiting doesn't need to be filled. The hill is covered in snow and then in new grass; the pear tree blooms by itself, with nobody obliged to watch it. Melancholy, here, is not failure. It is the rest of something that worked all summer. And love, in the end, is also knowing when to stop asking a garden for anything."
    ),
    epilogue: [
      L("In paese i semi trovano posto in una vecchia serra comunale. Ogni giovedì Rosa apre la porta e chi vuole entra a prendere una bustina e a raccontare una storia.",
        "In town the seeds find room in an old municipal greenhouse. Every Thursday Rosa opens the door and whoever wants comes in for a packet and a story."),
      L("Sami passa l'inverno a studiare le api. A marzo torna al colle con un quaderno nuovo: quest'anno vuole capire dove vadano, quando partono.",
        "Sami spends the winter studying bees. In March he returns to the hill with a new notebook: this year he wants to understand where they go when they leave."),
      L("La prima neve copre il pero antico. Sotto la corteccia, qualcosa aspetta paziente il momento di bussare di nuovo.",
        "The first snow covers the old pear tree. Under the bark, something patiently waits for the moment to knock again.")
    ],
    bonusEpilogue: [
      {
        requires: FIVE_SEEDS,
        lines: [
          L("Nella lascia sul pero un biglietto scritto a matita: «Ho portato i cinque semi in paese. Tornerò a vedere cosa fiorisce». Lo firma con l'ora: 18:42.",
            "Nella leaves a pencil note on the pear tree: “I took the five seeds to town. I'll come back to see what blooms.” She signs it with the hour: 18:42."),
          L("In primavera, accanto al pero, spuntano cinque piantine che nessuno ha piantato. Forse sono solo semi caduti male.",
            "In spring, five seedlings appear beside the pear tree that nobody planted. Perhaps they are only seeds that fell badly.")
        ]
      }
    ],
    peopleEpilogue: [
      {
        character: "sami",
        requires: { facts: ["semeSami"] },
        text: L("Sami porta le arnie a svernare più in basso, in una valle più calda. Torna a marzo con tre colonie nuove e un miele più scuro.",
          "Sami moves the hives to winter lower down, in a warmer valley. He returns in March with three new colonies and a darker honey.")
      },
      {
        character: "rosa",
        requires: { facts: ["semeRosa"] },
        text: L("Rosa passa l'inverno in paese, porta i semi alla serra comunale e la domenica insegna ai bambini a scrivere le etichette.",
          "Rosa spends the winter in town, takes the seeds to the municipal greenhouse and on Sundays teaches children to write the labels.")
      },
      {
        character: "mira",
        requires: { facts: ["semeMira"] },
        text: L("Mira continua a scrivere l'ora fredda dal finestrino della scuola. Ha aggiunto una nota: «Il giardino oggi dorme. La luce blu resta anche senza di lui».",
          "Mira still writes the cold hour from the school window. She added a note: “The garden sleeps today. The blue light stays even without it.”")
      },
      {
        character: "teo",
        requires: { facts: ["semeTeo"] },
        text: L("Teo ha accettato il posto in città. Ma ogni venerdì sera prende la sua vecchia funicolare, come un passeggero qualsiasi.",
          "Teo accepted the job in the city. But every Friday evening he takes his old funicular, like any passenger.")
      }
    ]
  },
  sown: {
    id: "sown",
    title: L("Il giardino seminato", "The sown garden"),
    kicker: L("Hai scelto di affidare i semi alla valle", "You chose to entrust the seeds to the valley"),
    body: L(
      "Nella non tiene i cinque semi per sé. Li mette in cinque bustine, con cinque etichette, e la domenica Teo le porta giù con la funicolare, di paese in paese, di scuola in scuola. In primavera, su cinque colline diverse, nascono cinque giardini che non si somigliano: uno è di calendule e bambini, uno di arnie e melissa, uno di pero e tè, uno di binari e tagete, uno di nasturzi e finestre. Nessuno di loro è «il giardino delle ore fredde». Tutti lo sono. La luce blu delle sei e mezza attraversa la valle come un filo: chi la vede sa che qualcuno, da qualche parte, sta scrivendo l'ora e tenendo la porta aperta.",
      "Nella doesn't keep the five seeds for herself. She puts them in five envelopes with five labels, and on Sunday Teo carries them down on the funicular, town to town, school to school. In spring, on five different hills, five gardens are born that don't look alike: one of marigolds and children, one of hives and bee balm, one of pear trees and tea, one of rails and tagetes, one of nasturtiums and windows. None of them is “the garden of cold hours”. All of them are. The blue light at half past six crosses the valley like a thread: whoever sees it knows that somewhere someone is writing down the hour and keeping the door open."
    ),
    epilogue: [
      L("Sul colle resta il pero antico, che ora è il nonno di tutti gli altri. Accanto, una cassetta di legno con le etichette vuote: chi arriva ne prende una e scrive il proprio nome.",
        "On the hill the old pear tree remains, now grandfather to all the others. Beside it, a wooden box of empty labels: whoever comes takes one and writes their own name."),
      L("Mira è la più giovane maestra della rete di giardini. Insegna a scrivere l'ora fredda ai bambini di tre paesi; i suoi quaderni viaggiano in fotocopia.",
        "Mira is the youngest teacher in the garden network. She teaches the cold hour to children in three towns; her notebooks travel as photocopies."),
      L("Sami e Rosa si scrivono ogni settimana. Lui manda un vasetto di miele, lei una bustina di semi. Teo fa da postino.",
        "Sami and Rosa write every week. He sends a jar of honey, she sends a packet of seeds. Teo plays postman.")
    ],
    bonusEpilogue: [
      {
        requires: FIVE_SEEDS,
        lines: [
          L("Su ogni collina, la sera, qualcuno accende una lanterna e scrive 18:42. Non è un orario: è il modo più semplice che hanno trovato per dire «sono qui».",
            "On every hill, in the evening, someone lights a lantern and writes 18:42. It isn't a time: it's the simplest way they found to say “I'm here”."),
          L("Nella torna al colle ogni marzo, ma non da sola. La funicolare è piena di gente che ha una bustina in tasca e una domanda nella testa.",
            "Nella returns to the hill every March, but never alone. The funicular is full of people with a packet in their pocket and a question in their head.")
        ]
      }
    ],
    peopleEpilogue: [
      {
        character: "sami",
        requires: { facts: ["semeSami"] },
        text: L("Sami diventa apicoltore itinerante: porta arnie e semi di melissa di collina in collina, e ovunque lo chiamano «quello delle api che aspettano».",
          "Sami becomes an itinerant beekeeper: he carries hives and bee balm seeds from hill to hill, and everywhere they call him “the one with the waiting bees”.")
      },
      {
        character: "rosa",
        requires: { facts: ["semeRosa"] },
        text: L("Rosa fonda le «Tazze del giovedì»: ogni giovedì, in ogni giardino della rete, qualcuno apparecchia per due. Il secondo posto non resta mai vuoto a lungo.",
          "Rosa founds the “Thursday Cups”: every Thursday, in every garden of the network, someone sets two places. The second place never stays empty for long.")
      },
      {
        character: "mira",
        requires: { facts: ["semeMira"] },
        text: L("Mira diventa la cronista ufficiale delle ore fredde della valle. Il suo quaderno ha una pagina per ogni collina, e in ognuna c'è scritto chi c'era con lei.",
          "Mira becomes the valley's official chronicler of cold hours. Her notebook has a page for every hill, and on each one she wrote who was with her.")
      },
      {
        character: "teo",
        requires: { facts: ["semeTeo"] },
        text: L("Teo non è più solo il funicolista del colle: è il postino dei semi. Conosce ogni binario, ogni bidonville di vasi, ogni persona che aspetta una bustina.",
          "Teo is no longer just the hill's funicular driver: he is the seed postman. He knows every rail, every cluster of pots, every person waiting for a packet.")
      }
    ]
  }
};

/* -------------------------------------------------------------- taccuino */

export const JOURNAL: JournalEntry[] = [
  {
    id: "j-serra",
    title: L("La serra", "The greenhouse"),
    body: L("Sulla maniglia: «Apri quando arriva qualcuno». Dentro, la cassetta dei semi e un seme grande come un'unghia con scritto «Nella».", "On the handle: “Open when someone arrives”. Inside, the seed box and a seed as big as a fingernail marked “Nella”."),
    requires: { facts: ["serraAperta"] }
  },
  {
    id: "j-pero",
    title: L("Il pero antico", "The old pear tree"),
    body: L("Storto come chi ha portato peso per anni. Sulla corteccia, tacche di coltello e una data: 1968. Tra le radici, semi di calendule.", "Bent like someone who carried weight for years. On the bark, knife notches and a date: 1968. Among the roots, marigold seeds."),
    requires: { facts: ["peroAntico"] }
  },
  {
    id: "j-arnie",
    title: L("Le arnie vuote", "The empty hives"),
    body: L("Tre casette di legno senza ronzio. Sami le ha pulite una per una e ha lasciato un po' di miele, in caso tornino.", "Three wooden houses without a hum. Sami cleaned them one by one and left a little honey, in case they come back."),
    requires: { facts: ["arnieVuote"] }
  },
  {
    id: "j-taccuino",
    title: L("Il taccuino delle ore fredde", "The notebook of cold hours"),
    body: L("Mira annota l'ora esatta in cui la luce diventa blu. «Così l'inverno non se la porta via». La prima pagina dice: 18:42.", "Mira writes down the exact time when the light turns blue. “So winter can't take it away.” The first page says: 18:42."),
    requires: { facts: ["taccuinoMira"] }
  },
  {
    id: "j-cassetta",
    title: L("La cassetta dei semi", "The seed box"),
    body: L("Ordinata per mesi. Sul coperchio, a matita: «Prima il pero, poi le api, poi noi». In fondo, etichette vuote in attesa di un nome.", "Sorted by month. On the lid, in pencil: “First the pear tree, then the bees, then us”. At the bottom, empty labels waiting for a name."),
    requires: { facts: ["semiRaccolti"] }
  },
  {
    id: "j-dueTazze",
    title: L("Le due tazze", "The two cups"),
    body: L("Rosa apparecchia per due ogni giorno. Ivo non ricorda il suo nome, ma alle sei e mezza guarda la finestra e aspetta il tè.", "Rosa sets two cups every day. Ivo doesn't remember her name, but at half past six he looks at the window and waits for tea."),
    requires: { facts: ["dueTazze"] }
  },
  {
    id: "j-funicolare",
    title: L("La funicolare", "The funicular"),
    body: L("L'unica cosa che porta su il pane. Teo ha una lettera di lavoro per Milano nella tasca del giubbotto e un campanello stonato.", "The only thing that carries bread up. Teo keeps a job letter for Milan in his jacket pocket and a bell that rings off-key."),
    requires: { facts: ["funicolare"] }
  },
  {
    id: "j-oraFredda",
    title: L("L'ora fredda", "The cold hour"),
    body: L("La luce diventa blu e il giardino smette di chiedere. Si accendono le lanterne: una, due, tre.", "The light turns blue and the garden stops asking. Lanterns are lit: one, two, three."),
    requires: { facts: ["oraFredda"] }
  },
  {
    id: "j-nebbia",
    title: L("La nebbia in valle", "Fog in the valley"),
    body: L("Il paese scompare in un mare di foschia. Sul colle restano solo le luci accese: per sé e per chi guarda da lontano.", "The town vanishes into a sea of mist. On the hill only the lit lanterns remain: for oneself and for whoever watches from afar."),
    requires: { facts: ["nebbiaValle"] }
  },
  {
    id: "j-gelata",
    title: L("La prima gelata", "The first frost"),
    body: L("Pozzanghere di vetro, il pero che scricchiola. Nessuno chiede di salvare tutto: solo di restare svegli per le cose che si amano.", "Puddles of glass, the pear tree creaking. Nobody asks to save everything: only to stay awake for the things you love."),
    requires: { facts: ["primaGelata"] }
  },
  {
    id: "j-miele",
    title: L("Il miele d'inverno", "Winter honey"),
    body: L("L'ultimo miele dell'estate, rappreso come ambra. Sa di attesa, dice Sami, e per questo dura fino a primavera.", "The last honey of summer, set like amber. It tastes of waiting, Sami says, and that's why it lasts until spring."),
    requires: { facts: ["mieleInverno"] }
  },
  {
    id: "j-cinqueSemi",
    title: L("I cinque semi", "The five seeds"),
    body: L("Nella, Sami, Rosa, Mira, Teo: cinque semi, cinque modi di restare. Se li pianti insieme, il giardino non è più solo tuo.", "Nella, Sami, Rosa, Mira, Teo: five seeds, five ways of staying. If you plant them together, the garden is no longer only yours."),
    requires: FIVE_SEEDS
  },
  {
    id: "j-final",
    title: L("Il disgelo", "The thaw"),
    body: L("La neve si scioglie, il pero fiorisce. Un anno fa un giardino era un posto: adesso è una domanda.", "The snow melts, the pear tree blooms. A year ago a garden was a place: now it is a question."),
    requires: { facts: ["finaleScelto"] }
  }
];

export function chapterById(id: string): Chapter | undefined {
  return CHAPTERS.find((chapter) => chapter.id === id);
}

export function chapterByNumber(number: number): Chapter | undefined {
  return CHAPTERS.find((chapter) => chapter.number === number);
}

export function isValidState(state: StoryState): boolean {
  return state.version === 1 && state.chapter >= 1 && state.chapter <= 5;
}

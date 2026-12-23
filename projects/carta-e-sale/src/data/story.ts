import type {
  Chapter,
  Character,
  Dialogue,
  Ending,
  JournalEntry,
  Localized
} from "./types";

const L = (it: string, en: string): Localized => ({ it, en });

export const CHARACTERS: Record<string, Character> = {
  vittoria: {
    id: "vittoria",
    name: L("Vittoria", "Vittoria"),
    role: L("Restauratrice di strumenti ottici", "Optical instrument restorer"),
    color: 0xc96f4a,
    accent: 0xf2c15e,
    bio: L(
      "Ha passato nove anni sulla terraferma, a rimettere a fuoco lenti antiche e a non tornare. È tornata per chiudere il faro. Resta per imparare una lingua che non conosceva.",
      "She spent nine years on the mainland, bringing old lenses back into focus and not coming back. She returned to close the lighthouse. She stays to learn a language she never knew."
    )
  },
  ada: {
    id: "ada",
    name: L("Ada", "Ada"),
    role: L("Ultima guardiana del faro", "Last keeper of the lighthouse"),
    color: 0x35506a,
    accent: 0xf2b45e,
    bio: L(
      "Sessantadue anni, trentasette passati nella sala della luce. Dopo l'ictus capisce tutto, ma le parole non arrivano più. Continua a parlare con le mani, gli occhi e tre lampi.",
      "Sixty-two, thirty-seven of them spent in the lamp room. After the stroke she understands everything, but the words no longer arrive. She keeps talking with her hands, her eyes and three flashes."
    )
  },
  rina: {
    id: "rina",
    name: L("Rina", "Rina"),
    role: L("La bottegaia dell'isola", "The island shopkeeper"),
    color: 0x7a8a4f,
    accent: 0xe8c06a,
    bio: L(
      "Tiene l'emporio, il caffè e la memoria di chi parte. Per ogni figlio andato via conserva un barattolo di sale con dentro una data.",
      "She keeps the shop, the coffee and the memory of those who leave. For every child who went away she keeps a jar of salt with a date inside."
    )
  },
  elia: {
    id: "elia",
    name: L("Elia", "Elia"),
    role: L("Il traghettatore", "The ferryman"),
    color: 0x3f7c8c,
    accent: 0xf0d39a,
    bio: L(
      "Conosce ogni scoglio per nome. Porto l'isola alla terraferma e la terraferma all'isola, ma non ha mai deciso da che parte stare.",
      "He knows every rock by name. He carries the island to the mainland and the mainland to the island, but he never chose which side he belongs to."
    )
  },
  nino: {
    id: "nino",
    name: L("Nino", "Nino"),
    role: L("Vecchio pescatore", "Old fisherman"),
    color: 0x6a6250,
    accent: 0xc9a26b,
    bio: L(
      "Settantasette anni, amico del padre di Vittoria. Ricorda la notte della Fortuna come se il mare non fosse mai tornato calmo. La sua casa sa di corda e di sale.",
      "Seventy-seven, Vittoria's father's friend. He remembers the night of the Fortuna as if the sea had never calmed down. His house smells of rope and salt."
    )
  },
  lia: {
    id: "lia",
    name: L("Lia", "Lia"),
    role: L("Undici anni, parla con la luce", "Eleven, speaks with light"),
    color: 0xd98a5a,
    accent: 0x8fd0d6,
    bio: L(
      "L'unica bambina rimasta sull'isola. La sera manda lampi alla madre che lavora sulla terraferma. Dice che gli adulti dimenticano e i bambini aspettano.",
      "The only child left on the island. In the evening she sends flashes to her mother working on the mainland. She says adults forget and children wait."
    )
  },
  narrator: {
    id: "narrator",
    name: L("Diario di bordo", "Logbook"),
    role: L("La voce del faro", "The voice of the lighthouse"),
    color: 0x9fb8c4,
    accent: 0xf2c15e,
    bio: L("", "")
  }
};

/* ------------------------------------------------------------ episodio 1 */

const c1Ada: Dialogue = {
  id: "c1_ada",
  chapter: "bassaMarea",
  title: L("Il silenzio di Ada", "Ada's silence"),
  start: "a1",
  retryable: true,
  nodes: [
    {
      id: "a1",
      speaker: "vittoria",
      text: L("Mamma. Sono tornata.", "Mum. I'm back."),
      next: "a2"
    },
    {
      id: "a2",
      speaker: "ada",
      text: L(
        "Ti guarda. Le labbra si muovono, ma il suono non arriva. La mano cerca il bordo del tavolo, come per tenersi.",
        "She looks at you. Her lips move, but no sound arrives. Her hand finds the edge of the table, as if to hold on."
      ),
      choices: [
        {
          id: "wait",
          text: L("Aspetti. Il silenzio non è vuoto.", "You wait. The silence is not empty."),
          next: "a3"
        },
        {
          id: "fill",
          text: L("Parli tu, per riempire il silenzio.", "You talk for her, to fill the silence."),
          effects: { flags: ["paroleVuote"] },
          next: "a4"
        }
      ]
    },
    {
      id: "a3",
      speaker: "narrator",
      text: L(
        "Ada alza due dita e le posa sul legno: due colpi lenti. Poi ti guarda, e per la prima volta gli occhi non chiedono scusa.",
        "Ada lifts two fingers and sets them on the wood: two slow knocks. Then she looks at you, and for the first time her eyes are not apologising."
      ),
      effects: { facts: ["adaSguardo"], flags: ["ascolto"] },
      next: "a5"
    },
    {
      id: "a4",
      speaker: "narrator",
      text: L(
        "Ada ritrae la mano. Abbassa lo sguardo. Il silenzio che hai riempito di parole è diventato più stretto di prima.",
        "Ada withdraws her hand. She lowers her eyes. The silence you filled with words has become narrower than before."
      ),
      next: "a4b"
    },
    {
      id: "a4b",
      speaker: "narrator",
      text: L(
        "Puoi tornare indietro con il Riflesso, oppure restare qui. Ada aspetta comunque.",
        "You can step back with the Reflection, or stay here. Ada waits either way."
      ),
      choices: [
        {
          id: "waitAgain",
          text: L("Resta in silenzio, accanto a lei.", "Stay in silence, beside her."),
          effects: { removeFlags: ["paroleVuote"] },
          next: "a3"
        },
        {
          id: "leaveQuiet",
          text: L("Lascia perdere per ora.", "Let it go for now."),
          next: "a6"
        }
      ]
    },
    {
      id: "a5",
      speaker: "ada",
      text: L(
        "«Due.» Non è una parola intera, ma è un inizio: due colpi, come quando non volevi dormire.",
        "“Two.” It is not a whole word, but it is a beginning: two knocks, like when you would not sleep."
      )
    },
    {
      id: "a6",
      speaker: "narrator",
      text: L(
        "Ada torna a guardare il mare. La porta resta aperta. Puoi riprovare più tardi.",
        "Ada goes back to looking at the sea. The door stays open. You can try again later."
      )
    }
  ]
};

const c1Faro: Dialogue = {
  id: "c1_faro",
  chapter: "bassaMarea",
  title: L("Sette notti", "Seven nights"),
  start: "f1",
  nodes: [
    {
      id: "f1",
      speaker: "narrator",
      text: L(
        "Il faro di Punta Sale è bianco e oro, con una fascia rossa sbiadita dal sale. Sulla porta, un foglio: «Dismissione 30 settembre. Automazione completa.»",
        "The Punta Sale lighthouse is white and gold, with a red band bleached by salt. On the door, a notice: “Decommissioning 30 September. Full automation.”"
      ),
      effects: { facts: ["faroScade"] },
      next: "f2"
    },
    {
      id: "f2",
      speaker: "vittoria",
      text: L("Sette notti. E poi una macchina accenderà la luce al posto suo.", "Seven nights. And then a machine will switch the light on instead of her."),
      choices: [
        { id: "lookLamp", text: L("Alza lo sguardo verso la lanterna.", "Look up at the lamp room."), next: "f3" },
        { id: "touchDoor", text: L("Tocca la porta. Il legno è tiepido.", "Touch the door. The wood is warm."), next: "f3" }
      ]
    },
    {
      id: "f3",
      speaker: "narrator",
      text: L(
        "In cima, dietro i vetri, la lente di Fresnel raccoglie la luce del giorno e la tiene lì, come una promessa ancora da mantenere.",
        "At the top, behind the glass, the Fresnel lens gathers the daylight and holds it there, like a promise still to be kept."
      ),
      effects: { facts: ["faroVivo"] }
    }
  ]
};

const c1Lia: Dialogue = {
  id: "c1_lia",
  chapter: "bassaMarea",
  title: L("Tre lampi", "Three flashes"),
  start: "l1",
  nodes: [
    {
      id: "l1",
      speaker: "narrator",
      text: L(
        "Sugli scogli, una bambina punta una torcia verso il mare aperto. Tre lampi brevi, una pausa, poi ancora tre.",
        "On the rocks, a girl aims a torch at the open sea. Three short flashes, a pause, then three more."
      ),
      next: "l2"
    },
    {
      id: "l2",
      speaker: "lia",
      text: L(
        "Tre lampi: buonanotte. Due: sono qui. Uno lungo: ti voglio bene. È la lingua del faro.",
        "Three flashes: goodnight. Two: I'm here. One long: I love you. It's the lighthouse language."
      ),
      next: "l3"
    },
    {
      id: "l3",
      speaker: "vittoria",
      text: L("A chi stai parlando?", "Who are you talking to?"),
      choices: [
        {
          id: "mother",
          text: L("A tua madre?", "To your mother?"),
          next: "l4"
        },
        {
          id: "sea",
          text: L("Al mare?", "To the sea?"),
          next: "l4"
        }
      ]
    },
    {
      id: "l4",
      speaker: "lia",
      text: L(
        "Alla mamma. Lavora di notte sulla terraferma. Mi dice che non ha tempo di sentire, allora non parliamo: lampeggiamo. Il faro fa lo stesso con te, lo sai?",
        "To my mum. She works nights on the mainland. She says she has no time to listen, so we don't talk: we flash. The lighthouse does the same for you, you know?"
      ),
      effects: { facts: ["linguaLuce"], flags: ["liaAmica"] },
      next: "l5"
    },
    {
      id: "l5",
      speaker: "narrator",
      text: L(
        "Lia ti mette la torcia in mano. Il freddo della plastica ti ricorda una lingua che credevi di aver dimenticato.",
        "Lia puts the torch in your hand. The cold plastic reminds you of a language you thought you had forgotten."
      ),
      next: "l_lamp"
    },
    {
      id: "l_lamp",
      speaker: "vittoria",
      text: L("Lia aspetta. La torcia è leggera nel palmo.", "Lia waits. The torch is light in your palm."),
      signal: {
        expect: "three",
        hint: L("Tre lampi: buonanotte.", "Three flashes: goodnight."),
        successEffects: { facts: ["primoLampo"] }
      },
      next: "l_fine"
    },
    {
      id: "l_fine",
      speaker: "narrator",
      text: L(
        "Tre lampi brevi, uno dopo l'altro. Lia batte le mani: «Visto? Adesso parli anche tu.»",
        "Three short flashes, one after another. Lia claps: “See? Now you speak too.”"
      )
    }
  ]
};

const c1Casa: Dialogue = {
  id: "c1_casa",
  chapter: "bassaMarea",
  title: L("Il primo barattolo", "The first jar"),
  start: "h1",
  nodes: [
    {
      id: "h1",
      speaker: "narrator",
      text: L(
        "La cucina del guardiano sa di sale e di caffè freddo. Sulla mensola, nove barattoli di vetro pieni di sale. Ognuno porta un'etichetta scritta a mano: 2017, 2018… fino al 2025.",
        "The keeper's kitchen smells of salt and cold coffee. On the shelf, nine glass jars filled with salt. Each has a handwritten label: 2017, 2018… up to 2025."
      ),
      next: "h2"
    },
    {
      id: "h2",
      speaker: "vittoria",
      text: L("Uno per ogni anno in cui non sono tornata.", "One for every year I didn't come back."),
      choices: [
        {
          id: "openJar",
          text: L("Apri il barattolo 2025.", "Open the 2025 jar."),
          next: "h3"
        },
        {
          id: "askAda",
          text: L("Chiedi il permesso ad Ada.", "Ask Ada if you may."),
          requires: { facts: ["adaSguardo"] },
          lockedHint: L("Prima devi imparare a stare nel suo silenzio.", "First you must learn to sit in her silence."),
          next: "h4"
        }
      ]
    },
    {
      id: "h4",
      speaker: "narrator",
      text: L(
        "Ada guarda il barattolo, poi te. Annuisce piano. Le sue dita sfiorano il coperchio come si saluta qualcuno alla partenza.",
        "Ada looks at the jar, then at you. She nods slowly. Her fingers brush the lid the way one waves someone off."
      ),
      next: "h3"
    },
    {
      id: "h3",
      speaker: "narrator",
      text: L(
        "Dentro il sale, piegata in quattro: «Cara Vittoria, oggi ho compiuto gli anni e non sapevo dirlo. Allora ho fatto lampeggiare la luce tre volte, come quando eri piccola e non volevi dormire. Tu non c'eri, ma il mare sì. Il mare capisce sempre.»",
        "Inside the salt, folded in four: “Dear Vittoria, today was my birthday and I could not say it. So I flashed the light three times, like when you were small and would not sleep. You were not here, but the sea was. The sea always understands.”"
      ),
      effects: { facts: ["lettera1", "primoBarattolo"] },
      next: "h5"
    },
    {
      id: "h5",
      speaker: "vittoria",
      text: L("«Il mare capisce sempre.» Non me lo avevi mai detto.", "“The sea always understands.” You never told me that."),
    }
  ],
  onEnd: { facts: ["lettera1", "primoBarattolo"], flags: ["chapterComplete:bassaMarea"] }
};

/* ------------------------------------------------------------ episodio 2 */

const c2Rina: Dialogue = {
  id: "c2_rina",
  chapter: "paese",
  title: L("L'emporio di Rina", "Rina's shop"),
  start: "r1",
  nodes: [
    {
      id: "r1",
      speaker: "narrator",
      text: L(
        "L'emporio odora di caffè, corda e carta velina. Dietro il banco, uno scaffale di barattoli di sale, ognuno con un nome e un anno.",
        "The shop smells of coffee, rope and tissue paper. Behind the counter, a shelf of salt jars, each with a name and a year."
      ),
      next: "r2"
    },
    {
      id: "r2",
      speaker: "rina",
      text: L(
        "Vittoria. Sei tornata. Credevo mandassi solo cartoline. Ne tenevo una anche per te, sai: Ada mi ha chiesto di custodirla. Etichetta 2024.",
        "Vittoria. You're back. I thought you only sent postcards. I kept one for you too, you know: Ada asked me to look after it. Label 2024."
      ),
      choices: [
        { id: "listen", text: L("Ascolta Rina.", "Listen to Rina."), next: "r3" },
        { id: "look", text: L("Guarda i barattoli sullo scaffale.", "Look at the jars on the shelf."), next: "r3" }
      ]
    },
    {
      id: "r3",
      speaker: "rina",
      text: L(
        "Il paese si sta svuotando. A ottobre chiudono il traghetto e la scuola è già chiusa da due anni. Ada è l'unica che tiene accesa una cosa che non si vede da lontano.",
        "The village is emptying. In October they close the ferry, and the school has been shut for two years. Ada is the only one keeping lit something you cannot see from afar."
      ),
      effects: { facts: ["isolaScompare", "barattoliRina", "lettera2"], flags: ["rinaFiducia"] },
      next: "r4"
    },
    {
      id: "r4",
      speaker: "narrator",
      text: L(
        "Rina apre il barattolo 2024. La lettera dice: «Oggi una bambina del paese mi ha chiesto perché il faro gira sempre a sinistra. Le ho risposto che gira verso casa. Non importa quanto lontano tu sia, la luce passa anche di lì.»",
        "Rina opens the 2024 jar. The letter reads: “Today a child from the village asked me why the lighthouse always turns to the left. I told her it turns towards home. It does not matter how far you are, the light passes there too.”"
      )
    }
  ]
};

const c2Nino: Dialogue = {
  id: "c2_nino",
  chapter: "paese",
  title: L("La barca di papà", "Dad's boat"),
  start: "n1",
  nodes: [
    {
      id: "n1",
      speaker: "narrator",
      text: L(
        "Nino sta seduto fuori casa, con un cesto di reti sulle ginocchia. Accanto a lui, tirata a secco, la barca di tuo padre: il nome sulla fiancata è ancora leggibile. Fortuna.",
        "Nino sits outside his house, a basket of nets on his knees. Beside him, hauled dry, your father's boat: the name on its side is still legible. Fortuna."
      ),
      next: "n2"
    },
    {
      id: "n2",
      speaker: "nino",
      text: L(
        "La Fortuna. Non l'ho mai rimessa in acqua. Perché finché sta qui, lui sta ancora arrivando.",
        "The Fortuna. I never put her back in the water. Because as long as she's here, he's still on his way in."
      ),
      choices: [
        { id: "touchRope", text: L("Tocca la corda.", "Touch the rope."), next: "n3" },
        { id: "askWhy", text: L("Perché non è tornato?", "Why didn't he come back?"), next: "n3" }
      ]
    },
    {
      id: "n3",
      speaker: "nino",
      text: L(
        "Quella notte la luce di Ada non si è mai spenta. Nemmeno quando il mare si è mangiato il molo. Lei salì i gradini con te in braccio e accese il faro. Quando tornò il chiaro, la barca non c'era.",
        "That night Ada's light never went out. Not even when the sea swallowed the pier. She climbed the stairs with you in her arms and lit the lighthouse. When day broke, the boat was gone."
      ),
      effects: { facts: ["padreBarca", "lampoPadre", "barcaFortuna"] },
      next: "n4"
    },
    {
      id: "n4",
      speaker: "vittoria",
      text: L("Non ricordo nemmeno il rumore del motore.", "I can't even remember the sound of the engine."),
      next: "n5"
    },
    {
      id: "n5",
      speaker: "nino",
      text: L(
        "Forse no. Ma la luce sì. La luce serve a questo: a non farsi dimenticare.",
        "Maybe not. But the light does. That is what light is for: not to be forgotten."
      )
    }
  ]
};

const c2Elia: Dialogue = {
  id: "c2_elia",
  chapter: "paese",
  title: L("L'ultimo traghetto", "The last ferry"),
  start: "e1",
  nodes: [
    {
      id: "e1",
      speaker: "narrator",
      text: L(
        "Elia lega il gozzo al pontile con gesti lenti. Sotto il braccio ha una busta spiegazzata con il timbro di una compagnia di navigazione.",
        "Elia ties the gozzo to the pier with slow movements. Under his arm, a crumpled envelope stamped by a ferry company."
      ),
      next: "e2"
    },
    {
      id: "e2",
      speaker: "elia",
      text: L(
        "A ottobre chiudono la linea. Mi hanno offerto un posto sul continente. Voglio partire, Vittoria. E voglio soltanto che qualcuno mi dica che l'isola non affonda se vado.",
        "In October they close the line. They offered me a job on the mainland. I want to leave, Vittoria. And I just want someone to tell me the island won't sink if I go."
      ),
      choices: [
        {
          id: "want",
          text: L("E tu cosa vuoi davvero?", "What do you really want?"),
          effects: { flags: ["eliaAscoltato"] },
          next: "e3"
        },
        {
          id: "stay",
          text: L("Se resti, resti per te. Non per noi.", "If you stay, stay for yourself. Not for us."),
          effects: { flags: ["eliaFermato"] },
          next: "e3"
        }
      ]
    },
    {
      id: "e3",
      speaker: "elia",
      text: L(
        "Voglio partire senza sentirmi un traditore. Voglio che l'isola mi manchi, non che mi accusi.",
        "I want to leave without feeling like a traitor. I want to miss the island, not have it accuse me."
      ),
      effects: { facts: ["ultimoTraghetto", "sognoElia"] },
      next: "e4"
    },
    {
      id: "e4",
      speaker: "vittoria",
      text: L(
        "L'isola non affonda se vai. Affonda se nessuno torna almeno a ricordarsene.",
        "The island won't sink if you go. It sinks if nobody comes back to remember it."
      )
    }
  ]
};

const c2Lia: Dialogue = {
  id: "c2_lia",
  chapter: "paese",
  title: L("La risposta del faro", "The lighthouse answers"),
  start: "l1",
  nodes: [
    {
      id: "l1",
      speaker: "narrator",
      text: L(
        "Lia ti prende per la manica e indica il faro. Tre lampi brevi, poi uno lungo. Poi si ferma e aspetta.",
        "Lia tugs your sleeve and points at the lighthouse. Three short flashes, then one long one. Then she stops and waits."
      ),
      next: "l2"
    },
    {
      id: "l2",
      speaker: "lia",
      text: L(
        "Dice che il temporale arriva stanotte. E che deve dirti una cosa, ma non trova le parole. Allora tocca a noi chiedere.",
        "She says the storm arrives tonight. And she has something to tell you, but she can't find the words. So it's up to us to ask."
      ),
      next: "l3"
    },
    {
      id: "l3",
      speaker: "vittoria",
      text: L("Come si risponde?", "How do we answer?"),
      choices: [
        {
          id: "wait",
          text: L("Accendi la torcia e aspetta.", "Light the torch and wait."),
          next: "l4"
        },
        {
          id: "trust",
          text: L("Fai tu, Lia. Io guardo.", "You do it, Lia. I'll watch."),
          next: "l4"
        }
      ]
    },
    {
      id: "l4",
      speaker: "narrator",
      text: L(
        "Tre lampi: sono qui. Dal faro, dopo un respiro lungo quanto il mare, la luce risponde: ti aspetto.",
        "Three flashes: I'm here. From the lighthouse, after a breath as long as the sea, the light answers: I'll wait."
      ),
      effects: { facts: ["segnaliLia", "tempestaArriva"], flags: ["tempestaAvviso"] },
      next: "l5"
    },
    {
      id: "l5",
      speaker: "lia",
      text: L(
        "Vedi? Non serve avere le parole. Serve qualcuno che aspetti il tempo giusto.",
        "See? You don't need words. You need someone who waits for the right time."
      )
    }
  ],
  onEnd: { flags: ["chapterComplete:paese"] }
};

/* ------------------------------------------------------------ episodio 3 */

const c3Ada: Dialogue = {
  id: "c3_ada",
  chapter: "temporale",
  title: L("Il buio di Ada", "Ada's dark"),
  start: "a1",
  nodes: [
    {
      id: "a1",
      speaker: "narrator",
      text: L(
        "Blackout. La pioggia batte sulle persiane come una mano impaziente. In cucina, Ada stringe i pugni intorno a uno stoppino spento.",
        "Blackout. Rain beats on the shutters like an impatient hand. In the kitchen, Ada clenches her fists around an unlit wick."
      ),
      next: "a2"
    },
    {
      id: "a2",
      speaker: "narrator",
      text: L("Non è il buio che teme. È che qualcuno spenga la luce prima che tu trovi la strada.", "It is not the dark she fears. It is that someone might switch off the light before you find your way."),
      choices: [
        {
          id: "hand",
          text: L("Stringile la mano.", "Hold her hand."),
          effects: { flags: ["calmaAda"] },
          next: "a3"
        },
        {
          id: "candle",
          text: L("Accendi una candela.", "Light a candle."),
          effects: { flags: ["candelaAda"] },
          next: "a3"
        }
      ]
    },
    {
      id: "a3",
      speaker: "narrator",
      text: L(
        "Le dita di Ada si aprono. Prende il tuo polso e conta: uno, due, tre. Poi ti guarda, e i suoi occhi dicono grazie senza bisogno di dirlo.",
        "Ada's fingers open. She takes your wrist and counts: one, two, three. Then she looks at you, and her eyes say thank you without needing to say it."
      ),
      effects: { facts: ["pauraBuio", "manoAda"] },
      next: "a4"
    },
    {
      id: "a4",
      speaker: "vittoria",
      text: L("Non è il buio. È il faro spento.", "It's not the dark. It's the lighthouse being off."),
    }
  ]
};

const c3Lia: Dialogue = {
  id: "c3_lia",
  chapter: "temporale",
  title: L("La torcia scarica", "The dying torch"),
  start: "l1",
  nodes: [
    {
      id: "l1",
      speaker: "narrator",
      text: L(
        "Lia è sul molo, fradicia. La torcia fa una luce debole e arancione. Il vento porta via i lampi prima che arrivino al mare.",
        "Lia is on the pier, soaked. Her torch gives a weak orange light. The wind carries the flashes away before they reach the sea."
      ),
      next: "l2"
    },
    {
      id: "l2",
      speaker: "lia",
      text: L(
        "La mamma non risponde. Il traghetto è fermo per il mare grosso. E se stanotte non le mando i lampi, lei pensa che è successo qualcosa.",
        "Mum isn't answering. The ferry is stopped because of the rough sea. And if I don't send the flashes tonight, she'll think something happened."
      ),
      choices: [
        { id: "give", text: L("Prendi la mia torcia.", "Take my torch."), next: "l3" },
        { id: "flash", text: L("Mandiamo lo stesso i lampi.", "Let's send the flashes anyway."), next: "l3" }
      ]
    },
    {
      id: "l3",
      speaker: "narrator",
      text: L(
        "Tre lampi, pausa, tre lampi. Per lunghi secondi il nero non risponde. Poi, dalla costa, arriva una luce esitante: tre lampi anche di là.",
        "Three flashes, pause, three flashes. For long seconds the dark does not answer. Then, from the coast, a hesitant light: three flashes back."
      ),
      effects: { facts: ["pauraLia", "mammaLontana"], flags: ["liaCoraggio"] },
      next: "l4"
    },
    {
      id: "l4",
      speaker: "lia",
      text: L("Ha risposto. Vuol dire che il mondo c'è ancora.", "She answered. That means the world is still there."),
    }
  ]
};

const c3Nino: Dialogue = {
  id: "c3_nino",
  chapter: "temporale",
  title: L("La notte della Fortuna", "The night of the Fortuna"),
  start: "n1",
  nodes: [
    {
      id: "n1",
      speaker: "narrator",
      text: L(
        "Nino asciuga il vetro del fanale con uno straccio. La tempesta di fuori è la stessa di nove anni fa, solo un po' più vecchia.",
        "Nino wipes the lamp glass with a rag. The storm outside is the same as nine years ago, only a little older."
      ),
      next: "n2"
    },
    {
      id: "n2",
      speaker: "nino",
      text: L(
        "La notte della Fortuna il mare si mangiava il molo. Ada salì i gradini con te in braccio e accese il faro. Io tenevo la porta aperta e contavo i lampi.",
        "The night of the Fortuna the sea was swallowing the pier. Ada climbed the stairs with you in her arms and lit the lighthouse. I held the door open and counted the flashes."
      ),
      choices: [
        { id: "age", text: L("Avevo otto anni.", "I was eight."), next: "n3" },
        { id: "forget", text: L("Non ricordo.", "I don't remember."), next: "n3" }
      ]
    },
    {
      id: "n3",
      speaker: "nino",
      text: L(
        "La luce faceva il giro ogni sei secondi. Quando tornò il chiaro, la barca non c'era. Ma tu avevi visto la luce tutto il tempo. Forse per questo non hai mai avuto paura del buio.",
        "The light went round every six seconds. When daylight came, the boat was gone. But you had seen the light the whole time. Maybe that's why you were never afraid of the dark."
      ),
      effects: { facts: ["nottePadre", "barcaFortuna"] },
      next: "n4"
    },
    {
      id: "n4",
      speaker: "vittoria",
      text: L("Ho avuto paura di dimenticare.", "I was afraid of forgetting."),
      next: "n5"
    },
    {
      id: "n5",
      speaker: "nino",
      text: L("La luce serve a questo: a non farsi dimenticare.", "That's what light is for: not to be forgotten."),
    }
  ]
};

const c3Lanterna: Dialogue = {
  id: "c3_lanterna",
  chapter: "temporale",
  title: L("Nove anni di luce", "Nine years of light"),
  start: "t1",
  scene: "lampRoom",
  nodes: [
    {
      id: "t1",
      speaker: "narrator",
      text: L(
        "La sala della luce sa di cherosene e polvere. I prismi della lente di Fresnel brillano come vetro di mare. Fuori, l'isola è sparita nella pioggia.",
        "The lamp room smells of kerosene and dust. The prisms of the Fresnel lens shine like sea glass. Outside, the island has disappeared in the rain."
      ),
      next: "t2"
    },
    {
      id: "t2",
      speaker: "vittoria",
      text: L("È tutto qui. Devo solo trovare il modo di accenderla senza corrente.", "It's all here. I just have to find a way to light it without power."),
      choices: [
        { id: "panel", text: L("Cerca il quadro dei comandi.", "Search for the control panel."), next: "t3" },
        { id: "ada", text: L("Lascia che sia Ada a guidarti.", "Let Ada guide you."), next: "t3" }
      ]
    },
    {
      id: "t3",
      speaker: "narrator",
      text: L(
        "Le dita di Ada sfiorano il tuo polso e ruotano una manopola. Il fascio parte, taglia la pioggia e fa il giro dell'isola. La luce torna a respirare.",
        "Ada's fingers brush your wrist and turn a knob. The beam starts, cuts through the rain and circles the island. The light breathes again."
      ),
      effects: { facts: ["diarioFaro", "lucePerVittoria"], flags: ["lampadaAccesa"] },
      next: "t4"
    },
    {
      id: "t4",
      speaker: "narrator",
      text: L(
        "Sul giornale di bordo, una riga per ogni notte, con la stessa grafia stanca: «Accendere per Vittoria. Anche stasera. Anche se non torna.»",
        "In the logbook, one line for every night, in the same tired hand: “Light for Vittoria. Tonight too. Even if she doesn't come back.”"
      ),
      effects: { facts: ["lettera3"] },
      next: "t5"
    },
    {
      id: "t5",
      speaker: "vittoria",
      text: L("Per nove anni. Non per le navi.", "For nine years. Not for the ships."),
      next: "t6"
    },
    {
      id: "t6",
      speaker: "ada",
      text: L(
        "Sul diario, con la matita, Ada scrive: «Perché tu potessi sempre trovarmi.»",
        "In the logbook, in pencil, Ada writes: “So that you could always find me.”"
      ),
      next: "t_lamp"
    },
    {
      id: "t_lamp",
      speaker: "narrator",
      text: L(
        "Dal molo, la torcia di Lia manda tre lampi esitanti. Rispondile con il faro.",
        "From the pier, Lia's torch sends three hesitant flashes. Answer her with the lighthouse."
      ),
      signal: {
        expect: "two",
        hint: L("Due lampi: sono qui.", "Two flashes: I'm here."),
        successEffects: { facts: ["segnaleSonoQui"] }
      },
      next: "t_fine"
    },
    {
      id: "t_fine",
      speaker: "narrator",
      text: L(
        "Due lampi dal faro, lunghi come un respiro. Dal molo la torcia disegna un cerchio: ha capito.",
        "Two flashes from the lighthouse, long as a breath. From the pier the torch draws a circle: she understood."
      )
    }
  ],
  onEnd: { facts: ["diarioFaro", "lucePerVittoria", "lettera3"], flags: ["chapterComplete:temporale"] }
};

/* ------------------------------------------------------------ episodio 4 */

const c4Ada: Dialogue = {
  id: "c4_ada",
  chapter: "tavola",
  title: L("La clinica", "The clinic"),
  start: "a1",
  nodes: [
    {
      id: "a1",
      speaker: "narrator",
      text: L(
        "Ada siede davanti alla finestra e guarda la terraferma, come se potesse vederla oltre l'acqua. Sulla tavola c'è una lettera della clinica, ancora chiusa.",
        "Ada sits by the window looking at the mainland, as if she could see it across the water. On the table lies a letter from the clinic, still unopened."
      ),
      next: "a2"
    },
    {
      id: "a2",
      speaker: "vittoria",
      text: L(
        "La clinica dice che lì può imparare a comunicare meglio. Dicono che è il posto giusto per lei.",
        "The clinic says she could learn to communicate better there. They say it's the right place for her."
      ),
      choices: [
        {
          id: "listen",
          text: L("Ascolta cosa vuole davvero.", "Listen to what she really wants."),
          effects: { flags: ["fiduciaAda"] },
          next: "a3"
        },
        {
          id: "decide",
          text: L("Decidi tu per lei.", "Decide for her."),
          effects: { flags: ["fretta"] },
          next: "a3b"
        }
      ]
    },
    {
      id: "a3",
      speaker: "narrator",
      text: L(
        "Ada prende la matita e scrive piano: «Non voglio imparare un'altra lingua. Voglio la mia.»",
        "Ada takes the pencil and writes slowly: “I don't want to learn another language. I want mine.”"
      ),
      next: "a4"
    },
    {
      id: "a3b",
      speaker: "narrator",
      text: L(
        "Ada sposta lo sguardo. Non scrive. La matita rotola sul tavolo e cade a terra.",
        "Ada looks away. She doesn't write. The pencil rolls across the table and falls to the floor."
      ),
      next: "a4"
    },
    {
      id: "a4",
      speaker: "narrator",
      text: L(
        "Poi indica il faro, la casa, te. E un barattolo sullo scaffale: «2022». Dentro: «Restare non è egoismo. È il mio modo di dire casa.»",
        "Then she points at the lighthouse, the house, you. And a jar on the shelf: “2022”. Inside: “Staying is not selfishness. It is my way of saying home.”"
      ),
      effects: { facts: ["desiderioAda", "pauraAbbandono", "lettera4"] },
      next: "a5"
    },
    {
      id: "a5",
      speaker: "vittoria",
      text: L("Non avevo capito che potevo restare senza perdere me stessa.", "I hadn't understood I could stay without losing myself."),
    }
  ]
};

const c4Lia: Dialogue = {
  id: "c4_lia",
  chapter: "tavola",
  title: L("La conchiglia", "The shell"),
  start: "l1",
  nodes: [
    {
      id: "l1",
      speaker: "narrator",
      text: L(
        "Lia ti porge una conchiglia bianca, levigata dal mare. Dentro risuona il rumore delle onde, o forse soltanto il sangue.",
        "Lia hands you a white shell, smoothed by the sea. Inside echoes the sound of waves, or perhaps only blood."
      ),
      next: "l2"
    },
    {
      id: "l2",
      speaker: "lia",
      text: L("Se te ne vai, chi accende la luce?", "If you leave, who lights the lamp?"),
      choices: [
        { id: "teach", text: L("Ti insegno come si fa.", "I'll teach you how."), next: "l3" },
        { id: "stay", text: L("Resto.", "I'm staying."), next: "l3" }
      ]
    },
    {
      id: "l3",
      speaker: "lia",
      text: L(
        "Tre lampi: buonanotte. Due: sono qui. Uno lungo: ti voglio bene. Non dimenticarlo, quando guardi il mare dall'altra parte.",
        "Three flashes: goodnight. Two: I'm here. One long: I love you. Don't forget it when you look at the sea from the other side."
      ),
      effects: { facts: ["promessaLia"] },
    }
  ]
};

const c4Elia: Dialogue = {
  id: "c4_elia",
  chapter: "tavola",
  title: L("La lettera di Elia", "Elia's letter"),
  start: "e1",
  nodes: [
    {
      id: "e1",
      speaker: "narrator",
      text: L(
        "Elia ha una busta in tasca. La tira fuori, la guarda, la rimette via. Sulla fiancata del gozzo, il sale ha disegnato una mappa.",
        "Elia has an envelope in his pocket. He takes it out, looks at it, puts it back. On the hull of the gozzo, salt has drawn a map."
      ),
      next: "e2"
    },
    {
      id: "e2",
      speaker: "elia",
      text: L(
        "Ho risposto di sì al posto sul continente. Poi ho visto il faro e non ho spedito la lettera.",
        "I said yes to the job on the mainland. Then I saw the lighthouse and didn't post the letter."
      ),
      choices: [
        { id: "go", text: L("Spediscila. Ti aspetteremo qui.", "Post it. We'll wait for you here."), next: "e3" },
        { id: "stay", text: L("Resta, ma per te. Non per noi.", "Stay, but for yourself. Not for us."), next: "e3" }
      ]
    },
    {
      id: "e3",
      speaker: "narrator",
      text: L(
        "Elia annuisce. Per la prima volta non guarda il mare per scappare: lo guarda per decidere.",
        "Elia nods. For the first time he doesn't look at the sea to escape: he looks at it to decide."
      ),
      effects: { facts: ["postoElia"], flags: ["eliaPronto"] }
    }
  ]
};

const c4Tavola: Dialogue = {
  id: "c4_tavola",
  chapter: "tavola",
  title: L("La tavola di luce", "The light table"),
  start: "v1",
  nodes: [
    {
      id: "v1",
      speaker: "narrator",
      text: L(
        "Sul banco del laboratorio: prismi, lenti, fili, la vecchia lanterna di Ada. Vittoria monta una tavola di luce: un sensore sotto il palmo, la luce che scrive nell'aria.",
        "On the workshop bench: prisms, lenses, wires, Ada's old lantern. Vittoria builds a light table: a sensor under the palm, light writing in the air."
      ),
      next: "v2"
    },
    {
      id: "v2",
      speaker: "vittoria",
      text: L("Se la luce può dire una parola, possiamo dirne cento.", "If light can say one word, we can say a hundred."),
      choices: [
        { id: "calm", text: L("Monta i prismi con calma.", "Mount the prisms slowly."), next: "v3" },
        { id: "try", text: L("Prova e riprova.", "Try and try again."), next: "v3" }
      ]
    },
    {
      id: "v3",
      speaker: "narrator",
      text: L(
        "Ada appoggia il palmo sul sensore. La luce si accende, tremola, poi scrive nell'aria: «Ciao, Vitto.»",
        "Ada rests her palm on the sensor. The light comes on, flickers, then writes in the air: “Hello, Vitto.”"
      ),
      effects: { facts: ["tavolaLuce", "primaConversazione"], flags: ["primaLuce"] },
      next: "v4"
    },
    {
      id: "v4",
      speaker: "vittoria",
      text: L("Ciao, mamma.", "Hello, Mum."),
      next: "v_lamp"
    },
    {
      id: "v_lamp",
      speaker: "vittoria",
      text: L(
        "La tavola di luce aspetta. Rispondi ad Ada: «Ti voglio bene».",
        "The light table waits. Answer Ada: “I love you.”"
      ),
      signal: {
        expect: "one",
        hint: L("Un lampo lungo: ti voglio bene.", "One long flash: I love you."),
        successEffects: { facts: ["segnaleTiVoglioBene"] }
      },
      next: "v5"
    },
    {
      id: "v5",
      speaker: "narrator",
      text: L(
        "Per un'ora nessuna delle due ha bisogno di un'altra lingua. Poi Ada scrive: «Ho paura. Ma non della clinica.»",
        "For an hour neither of you needs another language. Then Ada writes: “I'm afraid. But not of the clinic.”"
      ),
      effects: { facts: ["pauraAda"] }
    }
  ],
  onEnd: { facts: ["tavolaLuce", "primaConversazione"], flags: ["chapterComplete:tavola"] }
};

/* ------------------------------------------------------------ episodio 5 */

const c5Ada: Dialogue = {
  id: "c5_ada",
  chapter: "ultimaGuardia",
  title: L("La divisa del faro", "The keeper's uniform"),
  start: "a1",
  nodes: [
    {
      id: "a1",
      speaker: "narrator",
      text: L(
        "L'ultimo tramonto tinge di rame il mare. Ada ha indossato la divisa del faro, vecchia di trent'anni. Le maniche le stanno larghe.",
        "The last sunset turns the sea to copper. Ada has put on the keeper's uniform, thirty years old. The sleeves are too wide for her."
      ),
      next: "a2"
    },
    {
      id: "a2",
      speaker: "ada",
      text: L(
        "Sulla lavagnetta, con il gesso: «Hai paura?»",
        "On the slate, in chalk: “Are you afraid?”"
      ),
      choices: [
        {
          id: "honest",
          text: L("Sì. E tu?", "Yes. And you?"),
          effects: { flags: ["onesta"] },
          next: "a3"
        },
        { id: "brave", text: L("No.", "No."), next: "a3b" }
      ]
    },
    {
      id: "a3",
      speaker: "narrator",
      text: L(
        "Ada cancella e scrive: «Anch'io. Ma non di spegnere. Di non servire più a niente.»",
        "Ada wipes it and writes: “Me too. But not of switching off. Of not being useful anymore.”"
      ),
      next: "a4"
    },
    {
      id: "a3b",
      speaker: "narrator",
      text: L(
        "Ada ti guarda a lungo, poi scrive lo stesso: «Anch'io. Ma non di spegnere. Di non servire più a niente.»",
        "Ada looks at you for a long time, then writes anyway: “Me too. But not of switching off. Of not being useful anymore.”"
      ),
      next: "a4"
    },
    {
      id: "a4",
      speaker: "vittoria",
      text: L("Servi a me. Anche spenta.", "You matter to me. Even switched off."),
      effects: { facts: ["confessioneAda"] },
      next: "a5"
    },
    {
      id: "a5",
      speaker: "narrator",
      text: L(
        "Ada ti stringe la mano e conta tre colpi: buonanotte, sono qui, ti voglio bene.",
        "Ada squeezes your hand and taps three times: goodnight, I'm here, I love you."
      )
    }
  ]
};

const c5Lia: Dialogue = {
  id: "c5_lia",
  chapter: "ultimaGuardia",
  title: L("Le lanterne di carta", "The paper lanterns"),
  start: "l1",
  nodes: [
    {
      id: "l1",
      speaker: "narrator",
      text: L(
        "Lia e Rina appendono lanterne di carta lungo il sentiero. Ognuna porta un anno, un nome, una data. Il vento le fa dondolare piano.",
        "Lia and Rina hang paper lanterns along the path. Each carries a year, a name, a date. The wind sways them gently."
      ),
      next: "l2"
    },
    {
      id: "l2",
      speaker: "lia",
      text: L(
        "Tutta l'isola verrà stasera. Anche chi è già andato via. Ho mandato tre lampi a tutti i paesi della costa.",
        "The whole island is coming tonight. Even those who already left. I sent three flashes to every village along the coast."
      ),
      choices: [
        { id: "ask", text: L("Hai chiamato tutti?", "You called everyone?"), next: "l3" },
        { id: "thank", text: L("Grazie, Lia.", "Thank you, Lia."), next: "l3" }
      ]
    },
    {
      id: "l3",
      speaker: "lia",
      text: L(
        "Ho mandato tre lampi: buonanotte. Ma al buio vuol dire anche «venite, c'è luce».",
        "I sent three flashes: goodnight. But in the dark it also means “come, there is light”."
      ),
      effects: { facts: ["lanterneLia"], flags: ["liaLuce"] }
    }
  ]
};

const c5Elia: Dialogue = {
  id: "c5_elia",
  chapter: "ultimaGuardia",
  title: L("Il traghetto pieno", "The crowded ferry"),
  start: "e1",
  nodes: [
    {
      id: "e1",
      speaker: "narrator",
      text: L(
        "Elia ha fatto tre viaggi di fila. Il gozzo è pieno di gente che non tornava da anni: figli, nipoti, una maestra in pensione con una valigia di lettere.",
        "Elia has made three trips in a row. The gozzo is full of people who hadn't come back in years: children, grandchildren, a retired teacher with a suitcase of letters."
      ),
      next: "e2"
    },
    {
      id: "e2",
      speaker: "elia",
      text: L(
        "Ho spedito la lettera. Ma ho chiesto di partire a novembre. Prima finisco la stagione. Chi l'avrebbe detto: il traghettatore porta gente verso l'isola, non via.",
        "I posted the letter. But I asked to leave in November. First I'll finish the season. Who would have thought: the ferryman brings people to the island, not away."
      ),
      choices: [
        { id: "thanks", text: L("Grazie.", "Thank you."), next: "e3" },
        { id: "wait", text: L("Ti aspetteremo.", "We'll be waiting."), next: "e3" }
      ]
    },
    {
      id: "e3",
      speaker: "narrator",
      text: L(
        "Elia ride, e per la prima volta la risata non ha dentro il rumore del motore.",
        "Elia laughs, and for the first time the laughter has no engine noise inside it."
      ),
      effects: { facts: ["traghettoSpeciale"] }
    }
  ]
};

const c5Finale: Dialogue = {
  id: "c5_finale",
  chapter: "ultimaGuardia",
  title: L("L'ultima guardia", "The last watch"),
  start: "f1",
  scene: "lampRoom",
  nodes: [
    {
      id: "f1",
      speaker: "narrator",
      text: L(
        "La piazza del faro è piena di lanterne. Rina ha portato il caffè, Nino la corda della Fortuna, Lia la torcia. Ada è sulla soglia della sala della luce. La lanterna aspetta.",
        "The lighthouse square is full of lanterns. Rina brought coffee, Nino the rope from the Fortuna, Lia her torch. Ada stands at the threshold of the lamp room. The lantern waits."
      ),
      next: "f_lamp"
    },
    {
      id: "f_lamp",
      speaker: "narrator",
      text: L(
        "Ada stringe la mano a Vittoria e conta tre colpi. La lanterna aspetta. Rispondi con il faro.",
        "Ada squeezes Vittoria's hand and taps three times. The lantern waits. Answer with the lighthouse."
      ),
      signal: {
        expect: "three",
        hint: L("Tre lampi: buonanotte.", "Three flashes: goodnight."),
        successEffects: { facts: ["segnaleBuonanotte"] }
      },
      next: "f2"
    },
    {
      id: "f2",
      speaker: "ada",
      text: L(
        "Sulla lavagnetta, una riga sola: «Adesso tocca a te. Non dirmi cosa devo fare. Dimmi cosa resta.»",
        "On the slate, a single line: “Now it's your turn. Don't tell me what I must do. Tell me what remains.”"
      ),
      choices: [
        {
          id: "archive",
          text: L("Tenere la luce: il faro resta acceso, casa delle parole.", "Keep the light: the lighthouse stays on, a house of words."),
          ending: "archive",
          next: "f_keep"
        },
        {
          id: "release",
          text: L("Lasciare andare la luce: spegnere il faro e portare Ada con te.", "Let the light go: switch off the lighthouse and take Ada with you."),
          ending: "release",
          next: "f_let"
        },
        {
          id: "community",
          text: L("Riflettere la luce: donare la lingua di Ada a tutti i fari.", "Reflect the light: give Ada's language to every lighthouse."),
          requires: { facts: ["tavolaLuce", "primaConversazione", "linguaLuce"], flags: ["ascolto"] },
          lockedHint: L("Serve la tavola di luce, la lingua dei lampi e la pazienza di ascoltare.", "You need the light table, the language of flashes and the patience to listen."),
          ending: "community",
          next: "f_share"
        }
      ]
    },
    {
      id: "f_keep",
      speaker: "narrator",
      text: L(
        "La lanterna gira ancora. Ada non dice grazie: ti stringe la mano tre volte. Fuori, il mare prende il fascio e lo porta fino all'alba.",
        "The lantern turns again. Ada does not say thank you: she squeezes your hand three times. Outside, the sea takes the beam and carries it to dawn."
      )
    },
    {
      id: "f_let",
      speaker: "narrator",
      text: L(
        "La luce si spegne piano, come una candela vicino a una finestra. Ada scende i gradini senza voltarsi. Sul traghetto guarda l'isola e sorride.",
        "The light goes out slowly, like a candle by a window. Ada goes down the steps without looking back. On the ferry she looks at the island and smiles."
      )
    },
    {
      id: "f_share",
      speaker: "narrator",
      text: L(
        "I prismi si accendono uno dopo l'altro. In venti porti, quella notte, una luce fa tre lampi. Alcune sono navi. Altre no.",
        "The prisms light one after another. In twenty ports, that night, a light flashes three times. Some are ships. Some are not."
      )
    }
  ],
  onEnd: { facts: ["finaleScelto"], flags: ["chapterComplete:ultimaGuardia"] }
};

/* ------------------------------------------------- barattoli ritrovati */

const c2Barattoli: Dialogue = {
  id: "c2_barattoli",
  chapter: "paese",
  title: L("I barattoli del 2021 e del 2020", "The 2021 and 2020 jars"),
  start: "b1",
  nodes: [
    {
      id: "b1",
      speaker: "vittoria",
      text: L(
        "Sullo scaffale dell'emporio restano due barattoli senza nome. Le etichette dicono 2021 e 2020.",
        "On the shop shelf two nameless jars remain. The labels say 2021 and 2020."
      ),
      next: "b2"
    },
    {
      id: "b2",
      speaker: "narrator",
      text: L(
        "Dentro il sale del 2021: «Cara Vittoria, oggi ho riparato la lanterna da sola. Le mani sanno ancora quello che la voce dimentica. Se torni, te la mostro.»",
        "Inside the 2021 salt: “Dear Vittoria, today I repaired the lantern on my own. Hands still know what voice forgets. If you come back, I'll show you.”"
      ),
      effects: { facts: ["lettera5"] },
      next: "b3"
    },
    {
      id: "b3",
      speaker: "narrator",
      text: L(
        "Dentro il sale del 2020: «Cara Vittoria, l'isola è chiusa e il mare pure. Ho messo un barattolo di sale sulla finestra. Anche il sale aspetta.»",
        "Inside the 2020 salt: “Dear Vittoria, the island is closed and so is the sea. I put a jar of salt on the windowsill. Salt waits too.”"
      ),
      effects: { facts: ["lettera6"] }
    }
  ]
};

const c3Giornale: Dialogue = {
  id: "c3_giornale",
  chapter: "temporale",
  title: L("Il barattolo del 2019", "The 2019 jar"),
  start: "g1",
  nodes: [
    {
      id: "g1",
      speaker: "narrator",
      text: L(
        "Sotto la lanterna, sul leggio, il giornale di bordo. Tra le pagine strette c'è un barattolo del 2019, con un foglietto piegato in quattro.",
        "Beneath the lantern, on the lectern, the logbook. Between the tight pages sits a 2019 jar with a note folded in four."
      ),
      next: "g2"
    },
    {
      id: "g2",
      speaker: "narrator",
      text: L(
        "«Cara Vittoria, quest'anno ho imparato a scrivere con la sinistra. La calligrafia è peggio, ma le parole arrivano lo stesso. Anche le tue, quando torni.»",
        "“Dear Vittoria, this year I learned to write with my left hand. The handwriting is worse, but the words arrive all the same. Yours too, when you come back.”"
      ),
      effects: { facts: ["lettera7"] }
    }
  ]
};

const c4Barattoli: Dialogue = {
  id: "c4_barattoli",
  chapter: "tavola",
  title: L("I barattoli del 2018 e del 2017", "The 2018 and 2017 jars"),
  start: "b1",
  nodes: [
    {
      id: "b1",
      speaker: "narrator",
      text: L(
        "Sulla mensola della casa del guardiano restano gli ultimi due barattoli: 2018 e 2017. La polvere sul coperchio è solo sale.",
        "On the keeper's shelf the last two jars remain: 2018 and 2017. The dust on the lid is only salt."
      ),
      next: "b2"
    },
    {
      id: "b2",
      speaker: "narrator",
      text: L(
        "Dentro il sale del 2018: «Cara Vittoria, il faro ha una crepa nel vetro. L'ho aggiustata con la cera e un po' di ostinazione. Funziona, come tutte le cose aggiustate.»",
        "Inside the 2018 salt: “Dear Vittoria, the lighthouse has a crack in its glass. I mended it with wax and a little stubbornness. It works, like all mended things.”"
      ),
      effects: { facts: ["lettera8"] },
      next: "b3"
    },
    {
      id: "b3",
      speaker: "narrator",
      text: L(
        "Dentro il sale del 2017: «Cara Vittoria, oggi ho comprato un barattolo di sale e ho deciso di scriverti. Non so se lo leggerai. Io intanto accendo la luce.»",
        "Inside the 2017 salt: “Dear Vittoria, today I bought a jar of salt and decided to write to you. I don't know if you will read it. Meanwhile, I light the lamp.”"
      ),
      effects: { facts: ["lettera9"] }
    }
  ]
};

/* ------------------------------------------------------------ capitoli */

const bassaMarea: Chapter = {
  id: "bassaMarea",
  number: 1,
  title: L("Bassa marea", "Low tide"),
  subtitle: L("Il primo barattolo", "The first jar"),
  location: L("Isola di Sale · Punta Sale, settembre", "Salt Island · Punta Sale, September"),
  objective: L("Ritrova Ada. Impara a stare nel suo silenzio. Cerca il primo barattolo.", "Find Ada. Learn to sit in her silence. Look for the first jar."),
  palette: { sky: 0xf2d7b6, fog: 0xe6c9a8, ground: 0xc9b79a, water: 0x5a93a0, sun: 0xffe2b8, ambient: 0xf4e3cf, accent: 0xc96f4a },
  weather: "clear",
  spawn: [0, 6.8],
  bounds: { minX: -9.4, maxX: 9.4, minZ: -3.4, maxZ: 9.2 },
  actors: [
    { character: "ada", position: [-1.6, -1.6], rotation: 0 },
    { character: "lia", position: [2.6, 4.6], rotation: -0.4 },
    { character: "rina", position: [-5.7, 3.1], rotation: 0.4 },
    { character: "elia", position: [4.4, 8.0], rotation: -0.5 },
    { character: "nino", position: [6.4, 2.5], rotation: -0.8 }
  ],
  hotspots: [
    { id: "ada", chapter: "bassaMarea", label: L("Ada", "Ada"), hint: L("Siediti accanto a lei", "Sit beside her"), position: [-1.6, 0, -1.8], radius: 2.1, dialogueId: "c1_ada", kind: "talk" },
    { id: "casa", chapter: "bassaMarea", label: L("Casa del guardiano", "Keeper's house"), hint: L("Cerca i barattoli di sale", "Look for the salt jars"), position: [-3.2, 0, 2.0], radius: 2.2, dialogueId: "c1_casa", kind: "look" },
    { id: "faro", chapter: "bassaMarea", label: L("Faro di Punta Sale", "Punta Sale lighthouse"), hint: L("Guarda il faro", "Look at the lighthouse"), position: [1.2, 0, -2.2], radius: 2.1, dialogueId: "c1_faro", kind: "look" },
    { id: "lia", chapter: "bassaMarea", label: L("Lia", "Lia"), hint: L("Parla con la bambina", "Talk to the girl"), position: [2.6, 0, 4.4], radius: 2.0, dialogueId: "c1_lia", kind: "talk" }
  ],
  dialogues: [c1Ada, c1Faro, c1Lia, c1Casa]
};

const paese: Chapter = {
  id: "paese",
  number: 2,
  title: L("Il paese che resta", "The village that stays"),
  subtitle: L("Le voci del molo", "Voices from the pier"),
  location: L("Isola di Sale · piazza e molo", "Salt Island · square and pier"),
  objective: L("Ascolta Rina, Nino ed Elia. Scopri perché l'isola non vuole spegnere il faro.", "Listen to Rina, Nino and Elia. Find out why the island won't switch off the lighthouse."),
  palette: { sky: 0xa9d2d6, fog: 0xbfd9d6, ground: 0xb6be9e, water: 0x3f8e9c, sun: 0xfff0ce, ambient: 0xe2efe8, accent: 0xc8553c },
  weather: "clear",
  spawn: [0, 6.8],
  bounds: { minX: -9.4, maxX: 9.4, minZ: -3.4, maxZ: 9.2 },
  actors: [
    { character: "rina", position: [-5.7, 3.1], rotation: 0.4 },
    { character: "nino", position: [6.4, 2.5], rotation: -0.8 },
    { character: "elia", position: [4.4, 8.0], rotation: -0.5 },
    { character: "lia", position: [2.6, 4.6], rotation: -0.4 },
    { character: "ada", position: [1.4, -2.2], rotation: 0 }
  ],
  hotspots: [
    { id: "rina", chapter: "paese", label: L("Rina", "Rina"), hint: L("Entra nell'emporio", "Step into the shop"), position: [-5.6, 0, 3.0], radius: 2.3, dialogueId: "c2_rina", kind: "talk" },
    { id: "barattoli", chapter: "paese", label: L("Scaffale dei barattoli", "Jar shelf"), hint: L("Apri il 2021 e il 2020", "Open the 2021 and 2020 jars"), position: [-7.8, 0, 4.8], radius: 1.9, dialogueId: "c2_barattoli", kind: "look" },
    { id: "nino", chapter: "paese", label: L("Nino", "Nino"), hint: L("Parla col vecchio pescatore", "Talk to the old fisherman"), position: [6.6, 0, 2.2], radius: 2.2, dialogueId: "c2_nino", kind: "talk" },
    { id: "elia", chapter: "paese", label: L("Elia", "Elia"), hint: L("Parla col traghettatore", "Talk to the ferryman"), position: [4.7, 0, 8.0], radius: 2.2, dialogueId: "c2_elia", kind: "talk" },
    { id: "lia", chapter: "paese", label: L("Lia", "Lia"), hint: L("Segui la luce", "Follow the light"), position: [2.6, 0, 4.4], radius: 2.1, dialogueId: "c2_lia", kind: "talk" }
  ],
  dialogues: [c2Rina, c2Nino, c2Elia, c2Lia, c2Barattoli]
};

const temporale: Chapter = {
  id: "temporale",
  number: 3,
  title: L("La notte del temporale", "The storm night"),
  subtitle: L("Nove anni di luce", "Nine years of light"),
  location: L("Isola di Sale · Punta Sale sotto la pioggia", "Salt Island · Punta Sale in the rain"),
  objective: L("Tieni la luce accesa. Calma Ada, rassicura Lia, riaccendi la lanterna.", "Keep the light on. Calm Ada, reassure Lia, relight the lantern."),
  palette: { sky: 0x4f5f6f, fog: 0x53606d, ground: 0x6f6d63, water: 0x2e5563, sun: 0xa8bfd2, ambient: 0x788895, accent: 0xe0a14a },
  weather: "rain",
  spawn: [0, 6.8],
  bounds: { minX: -9.4, maxX: 9.4, minZ: -3.4, maxZ: 9.2 },
  actors: [
    { character: "ada", position: [-2.2, 2.0], rotation: 0.4 },
    { character: "lia", position: [2.6, 4.6], rotation: -0.4 },
    { character: "nino", position: [6.4, 2.5], rotation: -0.8 },
    { character: "elia", position: [4.4, 8.0], rotation: -0.5 }
  ],
  hotspots: [
    { id: "ada", chapter: "temporale", label: L("Ada", "Ada"), hint: L("Calma il respiro di Ada", "Calm Ada's breath"), position: [-2.2, 0, 1.9], radius: 2.2, dialogueId: "c3_ada", kind: "talk" },
    { id: "lia", chapter: "temporale", label: L("Lia", "Lia"), hint: L("Rassicura Lia", "Reassure Lia"), position: [2.6, 0, 4.4], radius: 2.1, dialogueId: "c3_lia", kind: "talk" },
    { id: "nino", chapter: "temporale", label: L("Nino", "Nino"), hint: L("Ascolta il vecchio pescatore", "Listen to the old fisherman"), position: [6.6, 0, 2.2], radius: 2.2, dialogueId: "c3_nino", kind: "talk" },
    { id: "lanterna", chapter: "temporale", label: L("Lanterna del faro", "Lighthouse lantern"), hint: L("Sali nella sala della luce", "Climb to the lamp room"), position: [1.1, 0, -2.3], radius: 2.2, dialogueId: "c3_lanterna", kind: "talk" },
    { id: "giornale", chapter: "temporale", label: L("Giornale di bordo", "Logbook"), hint: L("Sfoglia il giornale di bordo", "Leaf through the logbook"), position: [0.0, 0, 0.4], radius: 1.7, dialogueId: "c3_giornale", kind: "look" }
  ],
  dialogues: [c3Ada, c3Lia, c3Nino, c3Lanterna, c3Giornale]
};

const tavola: Chapter = {
  id: "tavola",
  number: 4,
  title: L("La tavola di luce", "The light table"),
  subtitle: L("Le parole ritrovate", "Words found again"),
  location: L("Isola di Sale · laboratorio del guardiano", "Salt Island · keeper's workshop"),
  objective: L("Costruisci la tavola di luce. Ascolta ciò che Ada vuole davvero.", "Build the light table. Listen to what Ada really wants."),
  palette: { sky: 0xf0c48f, fog: 0xe4b98d, ground: 0xcdb493, water: 0x4f8f98, sun: 0xffd49a, ambient: 0xf1d6b8, accent: 0xdb8a3f },
  weather: "clear",
  spawn: [0, 6.8],
  bounds: { minX: -9.4, maxX: 9.4, minZ: -3.4, maxZ: 9.2 },
  actors: [
    { character: "ada", position: [1.3, -2.2], rotation: 0.2 },
    { character: "lia", position: [2.6, 4.6], rotation: -0.4 },
    { character: "elia", position: [4.4, 8.0], rotation: -0.5 },
    { character: "nino", position: [6.4, 2.5], rotation: -0.8 },
    { character: "rina", position: [-5.7, 3.1], rotation: 0.4 }
  ],
  hotspots: [
    { id: "tavola", chapter: "tavola", label: L("Tavola di luce", "Light table"), hint: L("Costruisci la tavola di luce", "Build the light table"), position: [4.5, 0, 1.2], radius: 2.3, dialogueId: "c4_tavola", kind: "look" },
    { id: "ada", chapter: "tavola", label: L("Ada", "Ada"), hint: L("Parla con tua madre", "Talk to your mother"), position: [1.2, 0, -2.1], radius: 2.1, dialogueId: "c4_ada", kind: "talk" },
    { id: "lia", chapter: "tavola", label: L("Lia", "Lia"), hint: L("Parla con Lia", "Talk to Lia"), position: [2.6, 0, 4.4], radius: 2.1, dialogueId: "c4_lia", kind: "talk" },
    { id: "elia", chapter: "tavola", label: L("Elia", "Elia"), hint: L("La lettera di Elia", "Elia's letter"), position: [4.7, 0, 8.0], radius: 2.2, dialogueId: "c4_elia", kind: "talk" },
    { id: "mensola", chapter: "tavola", label: L("Mensola di casa", "Shelf at home"), hint: L("Cerca il 2018 e il 2017", "Look for the 2018 and 2017 jars"), position: [-2.8, 0, 1.6], radius: 1.9, dialogueId: "c4_barattoli", kind: "look" }
  ],
  dialogues: [c4Tavola, c4Ada, c4Lia, c4Elia, c4Barattoli]
};

const ultimaGuardia: Chapter = {
  id: "ultimaGuardia",
  number: 5,
  title: L("L'ultima guardia", "The last watch"),
  subtitle: L("Ciò che resta acceso", "What stays lit"),
  location: L("Isola di Sale · notte dell'ultima guardia", "Salt Island · night of the last watch"),
  objective: L("Vivi l'ultima notte del faro. Scegli cosa lasciare acceso.", "Live the lighthouse's last night. Choose what to leave on."),
  palette: { sky: 0x142634, fog: 0x1d3342, ground: 0x2c3438, water: 0x163a47, sun: 0xf7c765, ambient: 0x37505e, accent: 0xf2b45e },
  weather: "night",
  spawn: [0, 6.8],
  bounds: { minX: -9.4, maxX: 9.4, minZ: -3.4, maxZ: 9.2 },
  actors: [
    { character: "ada", position: [-1.6, -1.6], rotation: 0 },
    { character: "lia", position: [3.4, 5.4], rotation: -0.4 },
    { character: "elia", position: [4.4, 8.0], rotation: -0.5 },
    { character: "nino", position: [6.4, 2.6], rotation: -0.8 },
    { character: "rina", position: [-5.7, 3.1], rotation: 0.4 }
  ],
  hotspots: [
    { id: "ada", chapter: "ultimaGuardia", label: L("Ada", "Ada"), hint: L("Resta con lei prima dell'ultima guardia", "Stay with her before the last watch"), position: [-1.6, 0, -1.8], radius: 2.1, dialogueId: "c5_ada", kind: "talk" },
    { id: "lia", chapter: "ultimaGuardia", label: L("Lia", "Lia"), hint: L("Le lanterne di carta", "The paper lanterns"), position: [3.4, 0, 5.2], radius: 2.1, dialogueId: "c5_lia", kind: "talk" },
    { id: "elia", chapter: "ultimaGuardia", label: L("Elia", "Elia"), hint: L("Il traghetto pieno", "The crowded ferry"), position: [4.7, 0, 8.0], radius: 2.2, dialogueId: "c5_elia", kind: "talk" },
    { id: "ultima", chapter: "ultimaGuardia", label: L("Lanterna", "Lantern"), hint: L("Accendi l'ultima luce", "Light the last beam"), position: [-0.2, 0, 3.0], radius: 2.0, dialogueId: "c5_finale", kind: "talk" }
  ],
  dialogues: [c5Finale, c5Ada, c5Lia, c5Elia]
};

export const CHAPTERS: Chapter[] = [bassaMarea, paese, temporale, tavola, ultimaGuardia];

/* ------------------------------------------------------------ finali */

const EVERY_JAR = {
  facts: ["lettera1", "lettera2", "lettera3", "lettera4", "lettera5", "lettera6", "lettera7", "lettera8", "lettera9"]
};

export const ENDINGS: Record<string, Ending> = {
  archive: {
    id: "archive",
    title: L("Tenere la luce", "Keeping the light"),
    kicker: L("Hai scelto di far durare la luce", "You chose to make the light last"),
    body: L(
      "Il faro non viene spento. Diventa una casa diurna: la sala della luce si riempie di sedie, di quaderni, di mani che imparano a dire «buongiorno» con tre colpi sul tavolo. Ada insegna. Non parla, ma corregge le dita dei bambini, e quando qualcuno sbaglia il ritmo batte due volte e sorride. Vittoria restaura la lente e ne monta una piccola sulla tavola di luce, così ogni famiglia che arriva può portare a casa un pezzo di quella lingua. La notte, il fascio gira ancora. Non per le navi. Per chiunque abbia perso la strada e non sappia chiedere.",
      "The lighthouse is not switched off. It becomes a daylight house: the lamp room fills with chairs, notebooks, hands learning to say “good morning” with three taps on the table. Ada teaches. She does not speak, but she corrects the children's fingers, and when someone misses the rhythm she taps twice and smiles. Vittoria restores the lens and mounts a small one on the light table, so every family who arrives can take home a piece of that language. At night, the beam still turns. Not for the ships. For anyone who has lost their way and does not know how to ask."
    ),
    epilogue: [
      L("La clinica smette di chiamare. In primavera, un'infermiera sale al faro con un paziente che ha perso le parole: resta un'ora, poi chiede di tornare.", "The clinic stops calling. In spring, a nurse climbs to the lighthouse with a patient who has lost his words: he stays an hour, then asks to come back."),
      L("Lia si siede in prima fila. Sa già tutto, ma aspetta lo stesso: dice che il silenzio di Ada è la cosa più gentile che conosca.", "Lia sits in the front row. She already knows everything, but she waits anyway: she says Ada's silence is the gentlest thing she knows."),
      L("Ada non ricorda tuo nome ogni mattina. Ma quando entri nella sala della luce e accendi la lampada, la sua mano trova la tua e batte tre volte.", "Ada doesn't remember your name every morning. But when you enter the lamp room and light the lamp, her hand finds yours and taps three times.")
    ],
    bonusEpilogue: [
      {
        requires: EVERY_JAR,
        lines: [
          L("Con tutti e nove i barattoli aperti, Ada e Vittoria riscrivono insieme la prima pagina del giornale di bordo: una riga per ogni anno ritrovato.", "With all nine jars opened, Ada and Vittoria rewrite the first page of the logbook together: one line for every year found again."),
          L("Sulla mensola restano nove barattoli vuoti. Brillano come lanterne, e questa volta non aspettano nessuno.", "On the shelf nine empty jars remain. They shine like lanterns, and this time they wait for no one.")
        ]
      }
    ],
    peopleEpilogue: [
      {
        character: "elia",
        requires: { facts: ["postoElia"] },
        text: L("Elia finisce la stagione sul traghetto e parte a novembre. A primavera torna con una cassa di vetri per la scuola di luce: dice che glieli ha ordinati il faro.", "Elia finishes the season on the ferry and leaves in November. In spring he returns with a crate of glass for the school of light: he says the lighthouse ordered them.")
      },
      {
        character: "lia",
        requires: { facts: ["linguaLuce"] },
        text: L("Lia siede in prima fila alla scuola di luce e corregge i più piccoli quando sbagliano ritmo. Conosce già tutte le risposte, ma alza la mano lo stesso.", "Lia sits in the front row of the school of light and corrects the little ones when they miss the rhythm. She already knows every answer, but she raises her hand anyway.")
      },
      {
        character: "rina",
        requires: { facts: ["lettera2"] },
        text: L("Rina porta il caffè alla scuola ogni mattina e tiene un barattolo nuovo sulla mensola: etichetta 2026, per il primo bambino che dirà buongiorno con tre colpi.", "Rina brings coffee to the school every morning and keeps a new jar on the shelf: label 2026, for the first child who says good morning with three taps.")
      },
      {
        character: "nino",
        requires: { facts: ["nottePadre"] },
        text: L("Nino racconta la notte della Fortuna ai bambini, seduto sulla panchina del faro. Ogni volta, alla fine, accende la sua lanterna e aspetta che qualcuno risponda.", "Nino tells the children about the night of the Fortuna, sitting on the lighthouse bench. Every time, at the end, he lights his lantern and waits for someone to answer.")
      }
    ]
  },
  release: {
    id: "release",
    title: L("Lasciare andare la luce", "Letting the light go"),
    kicker: L("Hai scelto di spegnere la luce con Ada", "You chose to switch off the light with Ada"),
    body: L(
      "La lanterna si spegne alle prime luci. Ada scende i gradini senza voltarsi, e questo è il suo modo di dire che è pronta. Sul traghetto, l'isola diventa una riga di sale all'orizzonte. Vittoria le siede accanto e non promette che torneranno presto. Promette solo che ci saranno. In clinica, Ada impara a usare un piccolo visore di luce: al mattino, tre lampi sul muro della stanza. Vittoria li risponde dal finestrino della corriera con la torcia del telefono. Non sono sempre alla stessa ora. Ma ogni volta che uno dei due ha paura, l'altro accende.",
      "The lantern goes out at first light. Ada goes down the steps without looking back, and this is her way of saying she is ready. On the ferry, the island becomes a line of salt on the horizon. Vittoria sits beside her and does not promise they will come back soon. She only promises they will be there. At the clinic, Ada learns to use a small light visor: in the morning, three flashes on the wall of her room. Vittoria answers from the coach window with her phone torch. They are not always at the same hour. But whenever one of them is afraid, the other lights up."
    ),
    epilogue: [
      L("La prima notte senza il faro, l'isola sembra più grande. Rina tiene accesa una lanterna alla finestra dell'emporio: dice che una luce basta e avanza.", "On the first night without the lighthouse, the island feels bigger. Rina keeps a lantern lit in the shop window: she says one light is enough."),
      L("Elia porta il gozzo al continente ogni due settimane. Porta lettere, pane e qualche volta Vittoria. Non è un lavoro: è un filo.", "Elia takes the gozzo to the mainland every two weeks. He brings letters, bread and sometimes Vittoria. It is not a job: it is a thread."),
      L("In clinica, Ada non ha imparato un'altra lingua. Ma quando Vittoria arriva e si siede dalla parte sbagliata del letto, le mani di sua madre le dicono comunque: sei qui.", "At the clinic, Ada has not learned another language. But when Vittoria arrives and sits on the wrong side of the bed, her mother's hands tell her anyway: you are here.")
    ],
    bonusEpilogue: [
      {
        requires: EVERY_JAR,
        lines: [
          L("Prima di partire, Vittoria svuota gli ultimi barattoli nella valigia. Ada le prende il polso e batte tre volte: non è un addio, è una luce accesa.", "Before leaving, Vittoria empties the last jars into her suitcase. Ada takes her wrist and taps three times: it is not a goodbye, it is a light left on."),
          L("Sul traghetto, nove etichette volano via nel vento. Nessuna finisce in mare: Vittoria le tiene in tasca, una per ogni anno.", "On the ferry, nine labels fly away in the wind. None falls into the sea: Vittoria keeps them in her pocket, one for every year.")
        ]
      }
    ],
    peopleEpilogue: [
      {
        character: "elia",
        requires: { facts: ["postoElia"] },
        text: L("Elia porta il gozzo al continente ogni due settimane. Porta pane, lettere e piccoli barattoli di sale che Ada gli affida per la clinica.", "Elia takes the gozzo to the mainland every two weeks. He brings bread, letters and little jars of salt that Ada entrusts to him for the clinic.")
      },
      {
        character: "lia",
        requires: { facts: ["linguaLuce"] },
        text: L("Lia sale al faro ogni sera anche se la luce è spenta. Manda tre lampi al mare, e dal finestrino della corriera arriva sempre una risposta.", "Lia climbs to the lighthouse every evening even though the light is off. She sends three flashes to the sea, and from the coach window an answer always comes.")
      },
      {
        character: "rina",
        requires: { facts: ["lettera2"] },
        text: L("Rina tiene aperto l'emporio anche d'inverno. Sulla mensola, al posto dei nove barattoli, c'è una lanterna accesa e un cartello: «Qui si aspetta chi torna».", "Rina keeps the shop open through winter too. On the shelf, in place of the nine jars, there is a lit lantern and a sign: “Here we wait for those who return.”")
      },
      {
        character: "nino",
        requires: { facts: ["nottePadre"] },
        text: L("Nino ha smesso di contare i lampi del faro. Ora conta quelli di Lia, e dice che sono più precisi.", "Nino has stopped counting the lighthouse flashes. Now he counts Lia's, and he says they are more precise.")
      }
    ]
  },
  community: {
    id: "community",
    title: L("Riflettere la luce", "Reflecting the light"),
    kicker: L("Hai scelto di donare la lingua di Ada a tutti i fari", "You chose to give Ada's language to every lighthouse"),
    body: L(
      "Vittoria monta la tavola di luce sulla terrazza del faro e la collega alle vecchie lanterne automatiche della costa. La lingua di Ada diventa pubblica: tre lampi, due lampi, uno lungo, e i prismi che rispondono. Non è un archivio: è una rete. In venti porti, quella notte, una luce fa tre lampi. Alcune sono navi. Altre sono figli che dicono buonanotte a un padre che non sente più. La mattina dopo, Ada riceve una lettera con venti timbri diversi. La legge due volte. Poi scrive sulla lavagnetta: «Allora non era solo mia.» Il faro resta acceso, ma non è più un museo: è una scuola di luce che insegna anche alle macchine a chiedere il permesso.",
      "Vittoria mounts the light table on the lighthouse terrace and links it to the old automatic lanterns along the coast. Ada's language becomes public: three flashes, two flashes, one long, and the prisms answer. It is not an archive: it is a network. In twenty ports, that night, a light flashes three times. Some are ships. Others are children saying goodnight to a father who can no longer hear. The next morning, Ada receives a letter with twenty different postmarks. She reads it twice. Then she writes on the slate: “So it was not only mine.” The lighthouse stays on, but it is no longer a museum: it is a school of light that also teaches machines to ask permission."
    ),
    epilogue: [
      L("La prima allieva della scuola di luce è una ragazza di Livorno che non aveva mai visto un faro. La seconda è un robot di assistenza che impara a dire tre lampi invece di parlare al posto di qualcuno.", "The first student of the school of light is a girl from Livorno who had never seen a lighthouse. The second is a care robot learning to say three flashes instead of talking in someone's place."),
      L("Elia parte a novembre. Sulla banchina, Rina gli porge un barattolo di sale: etichetta 2026. Lui la mette in bagagliaio, e per la prima volta sorride del sale.", "Elia leaves in November. On the quay, Rina hands him a jar of salt: label 2026. He puts it in the baggage hold, and for the first time he smiles at salt."),
      L("Ada continua a non trovare le parole. Ma ora, quando le mancano, non abbassa gli occhi: guarda la costa e aspetta che qualcuno risponda.", "Ada still cannot find the words. But now, when words fail her, she does not lower her eyes: she looks at the coast and waits for someone to answer.")
    ],
    bonusEpilogue: [
      {
        requires: EVERY_JAR,
        lines: [
          L("Le nove lettere di Ada diventano il primo libro della scuola di luce: ogni barattolo una pagina, ogni anno un esercizio di tre lampi.", "Ada's nine letters become the first book of the school of light: each jar a page, each year an exercise in three flashes."),
          L("Da venti porti rispondono tutti insieme. Vittoria guarda Ada: per la prima volta il silenzio non ha bisogno di essere tradotto.", "From twenty ports they all answer together. Vittoria looks at Ada: for the first time silence needs no translating.")
        ]
      }
    ],
    peopleEpilogue: [
      {
        character: "elia",
        requires: { facts: ["postoElia"] },
        text: L("Elia porta le prime lanterne della rete da un porto all'altro. A novembre parte come aveva promesso, ma il traghetto ormai è un filo e lui non lo lascia mai del tutto.", "Elia carries the network's first lanterns from port to port. In November he leaves as promised, but the ferry is now a thread and he never quite lets go of it.")
      },
      {
        character: "lia",
        requires: { facts: ["linguaLuce"] },
        text: L("Lia diventa la più giovane guardiana della rete: conosce a memoria venti porti e i loro lampi. La sera studia da guardiana, e la domenica insegna ai bambini.", "Lia becomes the network's youngest keeper: she knows twenty ports and their flashes by heart. On weeknights she studies to be a keeper, and on Sundays she teaches the children.")
      },
      {
        character: "rina",
        requires: { facts: ["lettera2"] },
        text: L("Rina apre un secondo emporio al porto e vende barattoli di sale vuoti con un foglietto dentro: «Scrivi a qualcuno. Poi accendi.»", "Rina opens a second shop at the harbour and sells empty salt jars with a slip of paper inside: “Write to someone. Then light up.”")
      },
      {
        character: "nino",
        requires: { facts: ["nottePadre"] },
        text: L("Nino siede sulla panchina del faro con la corda della Fortuna in mano. Quando i lampi attraversano la baia, alza la mano come si saluta una barca che torna.", "Nino sits on the lighthouse bench with the Fortuna's rope in his hand. When the flashes cross the bay, he raises a hand the way one greets a boat coming home.")
      }
    ]
  }
};

/* ------------------------------------------------------------ diario */

export const JOURNAL: JournalEntry[] = [
  {
    id: "j-primo",
    title: L("Il primo barattolo", "The first jar"),
    body: L("Nove barattoli di sale, uno per ogni anno in cui Vittoria non è tornata. Nel primo: «Tu non c'eri, ma il mare sì. Il mare capisce sempre.»", "Nine jars of salt, one for every year Vittoria didn't come back. In the first: “You were not here, but the sea was. The sea always understands.”"),
    requires: { facts: ["lettera1"] }
  },
  {
    id: "j-lingua",
    title: L("La lingua della luce", "The language of light"),
    body: L("Tre lampi: buonanotte. Due: sono qui. Uno lungo: ti voglio bene. Lia la usa con sua madre; il faro la usa per chi non può parlare.", "Three flashes: goodnight. Two: I'm here. One long: I love you. Lia uses it with her mother; the lighthouse uses it for those who cannot speak."),
    requires: { facts: ["linguaLuce"] }
  },
  {
    id: "j-isola",
    title: L("Il paese che resta", "The village that stays"),
    body: L("A ottobre chiudono il traghetto, la scuola è chiusa da due anni. Rina conserva un barattolo per ogni figlio partito.", "In October the ferry closes, the school has been shut for two years. Rina keeps a jar for every child who left."),
    requires: { facts: ["isolaScompare"] }
  },
  {
    id: "j-padre",
    title: L("La notte della Fortuna", "The night of the Fortuna"),
    body: L("La barca di papà non è tornata. Ada salì i gradini con Vittoria in braccio e accese il faro. La luce non si spense mai.", "Dad's boat never came back. Ada climbed the stairs with Vittoria in her arms and lit the lighthouse. The light never went out."),
    requires: { facts: ["nottePadre"] }
  },
  {
    id: "j-luce",
    title: L("Nove anni di luce", "Nine years of light"),
    body: L("Nel giornale di bordo, una riga per ogni notte: «Accendere per Vittoria. Anche stasera. Anche se non torna.»", "In the logbook, one line for every night: “Light for Vittoria. Tonight too. Even if she doesn't come back.”"),
    requires: { facts: ["lucePerVittoria"] }
  },
  {
    id: "j-barattoli",
    title: L("I barattoli del sale", "The salt jars"),
    body: L("Ada non ha mai smesso di scrivere a Vittoria. Ogni lettera è chiusa nel sale, perché il sale conserva ciò che il mare prova a portare via.", "Ada never stopped writing to Vittoria. Each letter is sealed in salt, because salt keeps what the sea tries to take away."),
    requires: { facts: ["lettera4"] }
  },
  {
    id: "j-tavola",
    title: L("La tavola di luce", "The light table"),
    body: L("Prismi, lenti e un sensore sotto il palmo. La prima frase che Ada scrive nell'aria è «Ciao, Vitto».", "Prisms, lenses and a sensor under the palm. The first sentence Ada writes in the air is “Hello, Vitto.”"),
    requires: { facts: ["tavolaLuce"] }
  },
  {
    id: "j-2021",
    title: L("Barattolo 2021", "Jar 2021"),
    body: L("Dentro il sale: «Cara Vittoria, oggi ho riparato la lanterna da sola. Le mani sanno ancora quello che la voce dimentica. Se torni, te la mostro.»", "Inside the salt: “Dear Vittoria, today I repaired the lantern on my own. Hands still know what voice forgets. If you come back, I'll show you.”"),
    requires: { facts: ["lettera5"] }
  },
  {
    id: "j-2020",
    title: L("Barattolo 2020", "Jar 2020"),
    body: L("Dentro il sale: «Cara Vittoria, l'isola è chiusa e il mare pure. Ho messo un barattolo di sale sulla finestra. Anche il sale aspetta.»", "Inside the salt: “Dear Vittoria, the island is closed and so is the sea. I put a jar of salt on the windowsill. Salt waits too.”"),
    requires: { facts: ["lettera6"] }
  },
  {
    id: "j-2019",
    title: L("Barattolo 2019", "Jar 2019"),
    body: L("Dentro il sale: «Cara Vittoria, quest'anno ho imparato a scrivere con la sinistra. La calligrafia è peggio, ma le parole arrivano lo stesso. Anche le tue, quando torni.»", "Inside the salt: “Dear Vittoria, this year I learned to write with my left hand. The handwriting is worse, but the words arrive all the same. Yours too, when you come back.”"),
    requires: { facts: ["lettera7"] }
  },
  {
    id: "j-2018",
    title: L("Barattolo 2018", "Jar 2018"),
    body: L("Dentro il sale: «Cara Vittoria, il faro ha una crepa nel vetro. L'ho aggiustata con la cera e un po' di ostinazione. Funziona, come tutte le cose aggiustate.»", "Inside the salt: “Dear Vittoria, the lighthouse has a crack in its glass. I mended it with wax and a little stubbornness. It works, like all mended things.”"),
    requires: { facts: ["lettera8"] }
  },
  {
    id: "j-2017",
    title: L("Barattolo 2017", "Jar 2017"),
    body: L("Dentro il sale: «Cara Vittoria, oggi ho comprato un barattolo di sale e ho deciso di scriverti. Non so se lo leggerai. Io intanto accendo la luce.»", "Inside the salt: “Dear Vittoria, today I bought a jar of salt and decided to write to you. I don't know if you will read it. Meanwhile, I light the lamp.”"),
    requires: { facts: ["lettera9"] }
  },
  {
    id: "j-tutti",
    title: L("Nove barattoli, nove anni", "Nine jars, nine years"),
    body: L("Hai aperto tutti i barattoli di sale. Le lettere di Ada coprono nove anni, una per ogni anno in cui hai creduto che non ci fosse nulla da dire. Il sale le ha tenute al sicuro.", "You have opened every salt jar. Ada's letters span nine years, one for each year you believed there was nothing left to say. The salt kept them safe."),
    requires: EVERY_JAR
  },
  {
    id: "j-final",
    title: L("L'ultima guardia", "The last watch"),
    body: L("La notte in cui il faro passa alle macchine, Ada affida a Vittoria una scelta: cosa resta acceso.", "The night the lighthouse passes to the machines, Ada entrusts Vittoria with a choice: what stays lit."),
    requires: { facts: ["finaleScelto"] }
  }
];

export function chapterById(id: string): Chapter | undefined {
  return CHAPTERS.find((chapter) => chapter.id === id);
}

export function chapterByNumber(number: number): Chapter | undefined {
  return CHAPTERS.find((chapter) => chapter.number === number);
}

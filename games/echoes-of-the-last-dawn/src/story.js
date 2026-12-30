export const TITLE = "L'ULTIMO RINTOCCO";

export const INTRO_BEATS = [
  { speaker: "", mood: "neutral", text: "Ogni anno, allo scoccare del solstizio, la campana di Nivea suona una sola volta per ogni figlio che morirà. Gli abitanti lo chiamano \u201cil risveglio\u201d: un addio anticipato perché nessuno muoia senza essere pianto." },
  { speaker: "", mood: "tense", text: "Stasera però il bronzo ha tremato due volte. Il secondo rintocco non apparteneva a nessun vivo. Portava una voce che sette anni di neve avevano sepolto: Mara Venn. Tua sorella." },
  { speaker: "Elia", mood: "sorrow", text: "Mara è caduta sette inverni fa. Ho ancora il freddo delle sue mani sulle mie. Perché la Torre chiama il suo nome adesso?" },
  { speaker: "Mara", mood: "echo", text: "\u00ab…Elia. Non venire a cercarmi per salvarmi. Vieni prima che il Custode spenga anche l\u2019ultima candela…\u00bb" },
  { speaker: "", mood: "neutral", text: "Oltre le mura sorge la Torre dei Rintocchi, archivio dei ricordi che Nivea ha scelto di dimenticare per non soffrire. Alla sua soglia ti attendono due compagni dal passo spezzato: Toma, scudo di ferro e rancore, e Iria, che porta un liuto dalle corde mutate." },
  {
    speaker: "Toma",
    mood: "tense",
    text: "Mio fratello è salito su quella scala dieci anni fa e non è mai sceso. Se entriamo è solo per spezzare l\u2019inganno del Custode, non per inseguire fantasmi. Dimmi la verità, Elia: sai cosa cerchi davvero?",
    choice: {
      options: [
        {
          label: "«Cerco mia sorella. Anche se ne restasse solo l'eco.»",
          reply: [
            { speaker: "Toma", mood: "tense", text: "Allora sei testarda quanto lui. Cammina davanti, ma non aspettarti che io pianga se la Torre ti divora." },
            { speaker: "Iria", mood: "warm", text: "Non ascoltarlo, Elia. Chi cammina con un nome sulle labbra non è mai davvero solo." }
          ]
        },
        {
          label: "«Voglio sapere perché Nivea ha smesso di ricordare.»",
          reply: [
            { speaker: "Toma", mood: "resolve", text: "…Una risposta onesta. Forse allora abbiamo lo stesso nemico, ragazza." },
            { speaker: "Iria", mood: "warm", text: "La mia musica ricorda ciò che la mia mente ha perso. Se entriamo insieme, forse ritroveremo entrambi la nota mancante." }
          ]
        }
      ]
    }
  },
  { speaker: "Elia", mood: "resolve", text: "La soglia si apre. Impugnate le armi: stanotte la Torre dovrà restituirci i nostri nomi." }
];

export const INTERLUDE_BEATS = [
  { speaker: "Toma", mood: "sorrow", text: "Quell\u2019Eco aveva la postura dei vecchi guardiani. Proprio come mio fratello. È morto perché qualcuno ha voluto forzare le porte per riportare indietro un\u2019ombra." },
  { speaker: "Elia", mood: "tense", text: "Toma… tu non mi segui per fermarmi. Mi segui perché hai il terrore di dimenticare il suono della sua risata. E l\u2019unico scudo che conosci contro l\u2019oblio è la rabbia." },
  { speaker: "Toma", mood: "tense", text: "…Non toccare ciò che brucia, Elia Venn. Non ancora." },
  {
    speaker: "Iria",
    mood: "sorrow",
    text: "Io invece sento una melodia salire dalle scale. È dolce, ma ogni volta che la seguo perdo un frammento di me. Avevo giurato di non arrivare mai in cima, per paura di scoprire chi sono senza la mia canzone.",
    choice: {
      options: [
        {
          label: "«Allora suona per noi adesso. Ti ricorderemo noi.»",
          reply: [
            { speaker: "Iria", mood: "warm", text: "…Grazie, Elia. Finché ascolterete, nessuna nota andrà perduta." }
          ]
        },
        {
          label: "«Anche il silenzio fa parte della musica, Iria.»",
          reply: [
            { speaker: "Iria", mood: "resolve", text: "È vero. È nella pausa tra due rintocchi che si capisce quanto vale la nota." }
          ]
        }
      ]
    }
  },
  { speaker: "Elia", mood: "resolve", text: "Saliamo. Qualunque verità ci aspetti alla vetta, la affronteremo svegli." }
];

export const CUSTODE_INTRO = [
  { speaker: "Il Custode del Rintocco", mood: "echo", text: "Siete saliti fin qui portando ferite aperte come stendardi. Io avevo promesso a Nivea la pace: un mondo dove nessun padre pianga un figlio, dove nessuna campana debba più spezzare il silenzio." },
  { speaker: "Mara", mood: "echo", text: "\u00abElia… non credergli. Ho visto cosa resta di chi accetta il suo dono: sorridono al vuoto, senza sapere più chi hanno amato.\u00bb" },
  {
    speaker: "Il Custode",
    mood: "tense",
    text: "Mara ha scelto di restare per tenere accesi i vostri rimpianti. Ma io posso liberarvi entrambi. Posso prendere il tuo dolore, Elia, e trasformarlo in neve immobile. Perché vuoi tenerti stretto ciò che ti lacera?",
    choice: {
      options: [
        {
          label: "«Perché amare qualcuno significa accettare il prezzo della sua assenza.»",
          reply: [
            { speaker: "Il Custode", mood: "tense", text: "Parole nobili. Vediamo se reggono al peso del giudizio finale." }
          ]
        },
        {
          label: "«Non hai il diritto di rubarci i nostri morti!»",
          reply: [
            { speaker: "Toma", mood: "resolve", text: "Diglielo, Elia! Il dolore è nostro, e ce lo riprenderemo tutto!" }
          ]
        }
      ]
    }
  },
  { speaker: "Iria", mood: "resolve", text: "Una canzone che non osa piangere non è mai stata viva." },
  { speaker: "Il Custode", mood: "tense", text: "Allora dimostratemelo. Sopravvivete all\u2019ultimo rintocco!" }
];

export const TOWER_BEATS_1 = [
  { speaker: "Elia", mood: "neutral", text: "I battenti della Sala dei Nomi cedono con un sospiro di bronzo. Sulle pareti sono incisi migliaia di nomi, ma molti brillano appena, come braci sotto la cenere." },
  { speaker: "Iria", mood: "echo", text: "Sento le voci di chi è passato di qui. Non gridano: mormorano il proprio nome sottovoce, per paura che la Torre lo dimentichi." }
];

export const TOWER_BEATS_2 = [
  { speaker: "Toma", mood: "sorrow", text: "La Dimenticata contava fino a nove prima di spegnersi. Poi si è fermata, come se qualcuno avesse strappato l\u2019ultima pagina del suo libro." },
  { speaker: "Elia", mood: "tense", text: "È così che lavora la Torre: non uccide. Svuota i nomi uno a uno, finché ti resta solo l\u2019abitudine del gesto." }
];

export const TOWER_BEATS_3 = [
  { speaker: "Toma", mood: "tense", text: "La Maestra dipingeva i volti per salvarli… e poi li copriva di bianco per non soffrire. Tra quelle tele c\u2019era anche mio fratello." },
  { speaker: "Elia", mood: "resolve", text: "Siamo vicini alla Cripta. E sento il battito di Mara farsi più forte a ogni gradino." }
];

export const TOWER_BEATS_4 = [
  { speaker: "Elia", mood: "warm", text: "L\u2019aria fredda della vetta. E lassù, sospeso tra le stelle, il rintocco di Mara." },
  { speaker: "Iria", mood: "resolve", text: "Il Custode ci attende. Ma la mia melodia non trema più: ora ricordo ogni nota." },
  { speaker: "Toma", mood: "resolve", text: "Non siamo più tre sconosciuti che fuggono dal passato. Siamo i nomi che la Torre non è riuscita a cancellare." }
];

export const RENZO_BEATS = [
  { speaker: "Renzo", mood: "sorrow", text: "Chi bussa? …Ah, occhi vivi. Da cent\u2019anni nessuno varca questa soglia con il proprio nome intatto. Io ero Renzo, il rintoccante della porta." },
  { speaker: "Elia", mood: "neutral", text: "Perché sei rimasto qui fuori al gelo?" },
  { speaker: "Renzo", mood: "sorrow", text: "Perché c\u2019è una campana che non ho avuto il coraggio di suonare. La notte che Sole cadde dal ponte, vidi il terrore negli occhi di Nivea e tacqui. Così il suo addio rimase sospeso nel vento, senza voce." },
  { speaker: "Toma", mood: "tense", text: "Hai nascosto la sua morte per risparmiare il pianto. E l\u2019hai condannata al silenzio." },
  {
    speaker: "Renzo",
    mood: "sorrow",
    text: "Sì. Un dolore a cui non dai un nome non guarisce: bussa soltanto dietro la porta, per sempre. Ma io ho quasi dimenticato come suonava la sua voce…",
    choice: {
      options: [
        {
          label: "Pronuncia ad alta voce il nome di Sole.",
          reply: [
            { speaker: "Elia", mood: "warm", text: "Non serve il bronzo, Renzo: un nome detto con amore è già un rintocco. Sole." },
            { speaker: "Renzo", mood: "warm", text: "Sole… Sì! Cent\u2019anni di nebbia si sciolgono in una sillaba." }
          ]
        },
        {
          label: "Chiedi a Iria di suonare una nota per lei.",
          reply: [
            { speaker: "Iria", mood: "warm", text: "Questa corda vibra per Sole. Che la notte la ascolti." },
            { speaker: "Renzo", mood: "warm", text: "Che suono limpido… Ora la riconosco." }
          ]
        }
      ]
    }
  },
  { speaker: "Renzo", mood: "resolve", text: "Prendi la mia Veglia Infinita, Elia Venn. Io ho smesso di dimenticare; voi non dovrete mai iniziare." }
];

export const NINO_BEATS = [
  { speaker: "Nino", mood: "warm", text: "Ehi! Tu con il liuto! Non mi riconosci? …No, immagino di no. Ma io conosco la tua canzone a memoria." },
  { speaker: "Iria", mood: "tense", text: "La mia canzone? Io non ricordo nemmeno chi me l\u2019abbia insegnata." },
  { speaker: "Nino", mood: "warm", text: "Mia madre la cantava quando avevo la febbre. Diceva che gliel\u2019aveva donata una ragazza dagli occhi chiari prima di salire nella Torre. Quella ragazza eri tu, Iria." },
  { speaker: "Iria", mood: "sorrow", text: "…Io? Ho lasciato così tanta luce alle mie spalle, e l\u2019ho dimenticata?" },
  { speaker: "Nino", mood: "warm", text: "L\u2019hai seminata perché qualcun altro potesse ricordarla per te. Ecco il tuo verso perduto: \u00abNinna nanna, che il nome non finisce…\u00bb" },
  { speaker: "Iria", mood: "resolve", text: "…Sì! Ora la sento tutta. Era per mia sorella. Suoniamola fino alla vetta!" }
];

export const ARGO_BEATS = [
  { speaker: "Argo", mood: "tense", text: "Fermi. Questa è la Galleria delle Voci. Io dipingo i volti di chi se n\u2019è andato perché il Custode non li rubi. Ma a volte… dipingo di bianco sopra chi soffre troppo." },
  { speaker: "Elia", mood: "tense", text: "Cancelli i morti per proteggere i vivi? È la stessa bugia del Custode!" },
  { speaker: "Argo", mood: "sorrow", text: "Una pennellata e nessuno piange più! Non è questa la pietà?" },
  { speaker: "Toma", mood: "resolve", text: "Io porto mio fratello sulle spalle da dieci anni. Fa male ogni mattina. Ma sai cosa mi terrorizza davvero? Svegliarmi un giorno e non sentire più quel peso." },
  { speaker: "Argo", mood: "warm", text: "…Ho dipinto cento volti, ma non avevo mai capito il colore dell\u2019amore. Tenete stretto il vostro peso. Prendete questo Nome Scolpito nella pietra: vi aprirà la strada." }
];

export const ARALDO_BEATS = [
  { speaker: "Araldo", mood: "tense", text: "Nessuno scende nella Cripta dei Debiti senza pagare. …Aspetta. Quegli occhi… tu sei Toma." },
  { speaker: "Toma", mood: "tense", text: "Come conosci il mio nome?" },
  { speaker: "Araldo", mood: "sorrow", text: "Ero la spalla destra di tuo fratello, l\u2019ultima notte. Quando la campana suonò per lui, ebbi paura e corsi via. Corsi così forte da dimenticare il suo volto. Poi dimenticai il mio." },
  { speaker: "Elia", mood: "sorrow", text: "Hai scelto l\u2019oblio per non reggere il rimorso." },
  { speaker: "Toma", mood: "tense", text: "Per dieci anni ho cercato il vigliacco che lo aveva lasciato solo. E ora che ti ho davanti… non riesco nemmeno a odiarti. Vedo solo un uomo vuoto." },
  { speaker: "Araldo", mood: "sorrow", text: "Allora dimmi di restare, Toma. Anche se fa male. Anche se devo ricordare la mia colpa." },
  { speaker: "Toma", mood: "resolve", text: "Resta, Araldo. Scelgo di ricordarti colpevole, perché è l\u2019unico modo che ho per perdonarti davvero." },
  { speaker: "Araldo", mood: "warm", text: "…Grazie. Prendi la Redenzione: nessuno che sale questa Torre dovrebbe portare il proprio debito da solo." }
];

export const ADELE_BEATS = [
  { speaker: "Adele", mood: "warm", text: "Avvicinati, piccola. Le tue mani sono ghiacciate. Io custodivo la lanterna della soglia, la fiamma che guidava i dispersi verso casa." },
  { speaker: "Elia", mood: "sorrow", text: "Perché continui ad accenderla se tua figlia non può più vederla?" },
  { speaker: "Adele", mood: "warm", text: "Le candele si consumano, ma il calore resta nell\u2019aria. Chi accende una luce per chi è partito sta dicendo al mondo: \u00abNon eri una fiamma qualunque\u00bb. Prendi un po\u2019 della mia brace." }
];

export const CERA_BEATS = [
  { speaker: "Cera", mood: "neutral", text: "Ascolta. La Torre è stonata. Quando il Custode ha iniziato a cancellare i nomi, ogni campana ha perso la sua armonica." },
  { speaker: "Iria", mood: "warm", text: "E cosa senti nella nostra musica?" },
  { speaker: "Cera", mood: "resolve", text: "Tre note imperfette, ma vive! Il dolore stona, la paura stona, ma insieme fanno un accordo vero. Prendete la mia cassa armonica: vi terrà in piedi quando il bronzo tremerà." }
];

export const NOTTURNO_BEATS = [
  { speaker: "Notturno", mood: "tense", text: "Io sono Notturno, guardiano delle ore piccole. Quando l\u2019ultima campana del giorno tace, qualcuno deve restare sveglio per custodire la notte." },
  { speaker: "Elia", mood: "neutral", text: "Per chi vegli da trent\u2019anni?" },
  { speaker: "Notturno", mood: "warm", text: "Per un solo nome che non pronuncio, affinché la Torre non lo divori. Prendi questo Rintocco della Mezzanotte, Elia Venn: usalo quando il silenzio sembrerà invincibile." }
];

export const SIBILLA_BEATS = [
  { speaker: "Sibilla", mood: "echo", text: "Non fermarti per me. Le mie profezie sono già polvere: il Custode attende oltre l\u2019arco e la campana di Mara pulsa per l\u2019ultima volta." },
  { speaker: "Elia", mood: "tense", text: "Dimmi solo la verità: posso ancora salvarla?" },
  { speaker: "Sibilla", mood: "sorrow", text: "Mara è morta sette anni fa, Elia. Il secondo rintocco non chiedeva di riportarla indietro: chiamava te, perché tu non l\u2019avevi ancora salutata. La differenza tra tacere e smettere di suonare è tutta nelle tue mani." },
  { speaker: "Elia", mood: "resolve", text: "…Allora la saluterò da sveglia. Senza scappare." }
];

export const GIUDICE_MID = [
  { speaker: "Il Giudice di Bronzo", mood: "tense", text: "Eco dei vivi: la vostra paura risuona nel mio petto di metallo. Nessuno può mentire davanti a una campana!" },
  { speaker: "Toma", mood: "resolve", text: "Allora suona, bronzo! Per chi ha sbagliato, per chi è caduto, per chi è rimasto a ricordare!" },
  { speaker: "Il Giudice", mood: "echo", text: "…Così pesante, la verità nelle vostre mani. Sia fatto: vi concedo l\u2019ultimo rintocco." }
];

export const DIMENTICATA_MID = [
  { speaker: "La Dimenticata", mood: "sorrow", text: "…Nove. Contavo fino a nove, ma la sua ombra mi è scivolata dalle dita. Di chi era quel numero?" },
  { speaker: "Iria", mood: "warm", text: "Era tua sorella. Chiudi gli occhi e ascolta il mio liuto: il suono ricorda ciò che le parole perdono." },
  { speaker: "La Dimenticata", mood: "echo", text: "…Sì. La sua risata. Grazie… ora posso riposare." }
];

export const VELMA_MID = [
  { speaker: "La Maestra del Chiaroscuro", mood: "tense", text: "Guardate le mie tele! Ho trasformato ogni ferita in oro e velluto. Perché rifiutate una bellezza senza dolore?" },
  { speaker: "Elia", mood: "resolve", text: "Perché una cicatrice ridipinta resta aperta sotto il colore. E prima o poi la tela si strappa!" }
];

export const CUSTODE_MID = [
  { speaker: "Il Custode", mood: "tense", text: "Siete spezzati, eppure combattete ancora per dei fantasmi! Cos\u2019è che vi tiene in piedi?" },
  { speaker: "Elia", mood: "resolve", text: "Il ricordo di chi ha camminato con noi. Non siamo fatti solo di vita: siamo fatti di chi abbiamo amato!" },
  { speaker: "Mara", mood: "echo", text: "\u00abForza, Elia! Spezza il sigillo! Restituisci i nomi a Nivea!\u00bb" }
];

export const MID_BEATS = {
  dimenticata: DIMENTICATA_MID,
  velma: VELMA_MID,
  giudice: GIUDICE_MID,
  custode: CUSTODE_MID
};

export const CHOICE_TEXT = "Il Custode cade in ginocchio. Nei suoi occhi non c\u2019è odio, solo una stanchezza millenaria. Davanti a te pulsa il Cuore della Torre: migliaia di ricordi luminosi di Nivea, insieme all\u2019eco limpida di Mara Venn. Un solo gesto può spegnere per sempre il dolore della città… o restituirle ogni lacrima e ogni nome.";

export const CHOICES = [
  { key: "oblivion", label: "Accetta il dono: cancella il dolore per sempre.", text: "Resta nell\u2019oblio." },
  { key: "memory", label: "Spezza il sigillo: riporta la memoria, anche se fa male.", text: "Accetta la memoria." }
];

export const ENDINGS = {
  oblivion: {
    kicker: "fine · l\u2019oblio",
    title: "IL RINTOCCO TACE",
    text: "Una luce tiepida avvolge la vetta e scioglie ogni peso. Elia sente il nome di Mara dissolversi come neve al sole, e con esso la fitta al petto. A valle, Nivea sorride senza sapere perché. Renzo lascia la porta, Argo imbianca le sue tele, Araldo posa il suo fardello. Tutti hanno ottenuto la pace. Nessuno ricorda più chi ha amato. E il silenzio, infine, è perfetto."
  },
  memory: {
    kicker: "fine · la memoria",
    title: "IL PRIMO RINTOCCO",
    text: "Elia colpisce il Cuore della Torre con la Lama del Ricordo. La valle trattiene il fiato — poi una tempesta di nomi, lacrime e risate torna a soffiare su Nivea. Elia cade in ginocchio stringendo il ricordo vivo di Mara, e per la prima volta riesce a dirle addio sorridendo. Toma rivede il volto di suo fratello; Iria suona fino all\u2019ultima nota la sua ninna nanna; Renzo suona la campana per Sole e tutta la città risponde. La morte resta. Ma ora ogni rintocco è una promessa: nessuno sarà mai più dimenticato."
  },
  defeat: {
    kicker: "fine · l\u2019eco",
    title: "NOMI CANCELLATI",
    text: "Elia, Toma e Iria cadono sulla pietra gelida della vetta. Il Custode chiude loro gli occhi con gentilezza e ne raccoglie i nomi nel vento. La città non saprà mai chi ha tentato di risvegliarla. Eppure, nelle notti d\u2019inverno, la campana continua a vibrare da sola: un\u2019eco che rifiuta di tacere."
  }
};

export const PARTY_INFO = {
  elia: { name: "Elia Venn", color: "#c14b3f", role: "Lama", roleEn: "Blade", emblem: "⚔" },
  toma: { name: "Toma", color: "#6d8fd1", role: "Scudo", roleEn: "Vanguard", emblem: "🛡" },
  iria: { name: "Iria", color: "#6fb98b", role: "Liuto", roleEn: "Weaver", emblem: "♪" }
};

export const MEMORY_SHARDS = {
  shard_soglia: {
    bonusKey: "shard_hp1",
    bonusText: "+15 PV Massimi al party",
    bonusTextEn: "+15 Party Max HP",
    beats: [
      { speaker: "Mara", mood: "echo", text: "«Ti ricordi quando correvamo sui tetti di Nivea prima del solstizio? Dicevi che il vento portava i nomi di chi ci voleva bene…»" },
      { speaker: "Elia", mood: "warm", text: "Un frammento caldo pulsa tra le dita. Il gelo della soglia si ritira. (+15 PV Massimi al gruppo)" }
    ]
  },
  shard_sala: {
    bonusKey: "shard_ess1",
    bonusText: "+15 Essenza Massima",
    bonusTextEn: "+15 Max Essence",
    beats: [
      { speaker: "Iria", mood: "echo", text: "«Un accordo inciso nel cristallo… Non è una canzone triste: è una promessa fatta prima dell'inverno.»" },
      { speaker: "", mood: "warm", text: "La risonanza del liuto si espande nella Sala dei Nomi. (+15 Essenza Massima)" }
    ]
  },
  shard_galleria: {
    bonusKey: "shard_atk1",
    bonusText: "+12% Danno del party",
    bonusTextEn: "+12% Party Damage",
    beats: [
      { speaker: "Toma", mood: "sorrow", text: "«Questo colore… era lo stemma di mio fratello sulla spalla. Non l'hanno ancora cancellato del tutto.»" },
      { speaker: "Toma", mood: "resolve", text: "La rabbia lascia spazio a una determinazione lucida. (+12% Danno del gruppo)" }
    ]
  },
  shard_cripta: {
    bonusKey: "shard_hp2",
    bonusText: "+18 PV Massimi al party",
    bonusTextEn: "+18 Party Max HP",
    beats: [
      { speaker: "Mara", mood: "warm", text: "«Non avere paura del buio della Cripta, Elia. Anche quando la campana tace, chi hai amato cammina un passo dietro di te.»" },
      { speaker: "", mood: "resolve", text: "Il calore del frammento fortifica i tre viaggiatori. (+18 PV Massimi al gruppo)" }
    ]
  },
  shard_vetta: {
    bonusKey: "shard_parry",
    bonusText: "+25% Danno Contrattacco Parata",
    bonusTextEn: "+25% Parry Counter Damage",
    beats: [
      { speaker: "Mara", mood: "echo", text: "«Siamo arrivati in cima, Elia. Suona forte. Fai tremare tutta Nivea.»" },
      { speaker: "Elia", mood: "resolve", text: "La Lama del Ricordo arde di una luce dorata. (+25% Contrattacco Parata Perfetta)" }
    ]
  }
};

export const TUTORIAL_LOG = [
  "L'Eco si prepara a colpire.",
  "Quando l'anello dorato appare, premi SPAZIO al momento giusto: parry perfetto!",
  "Un parry perfetto annulla il colpo e contrattacca."
];

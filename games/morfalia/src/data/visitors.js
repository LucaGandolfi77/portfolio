/* ===== MORFALIA · I Custodi di ritorno: 7 sottotrame e la Biblioteca delle Vele =====
 * Ogni Santuario riparato fa da faro: una chiatta solare torna nella valle e
 * scende uno dei Custodi che avevano scritto i Diari. Ognuno porta un libro
 * della biblioteca di bordo e una storia in tre tappe; alla fine lascia a Mimo
 * una Pagina. Con tutte e 7 le Pagine nasce la Biblioteca delle Vele.
 *
 * Le citazioni sono brevi e da opere di pubblico dominio; il resto è parafrasi.
 *
 * Una tappa: intro (detta la prima volta), goal (cosa serve), need (oggetti
 * consegnati), cond/progress (condizioni sul salvataggio), thanks (detta al
 * completamento), reward (oggetti ricevuti).
 */

const line = (who, text) => ({ speaker: who.name, role: who.role, portrait: who.portrait, text });

const isDone = (s, id) => !!s.visitors?.[id]?.done;
const regionResidents = (s, rid) => s.regions[rid]?.residents?.length || 0;

export const VISITORS = [
  {
    id: 'marco', name: 'Mastro Marco', role: 'Ingegnere dei Custodi', portrait: '🛠️', region: 'landa',
    book: { title: 'Le avventure di Pinocchio', author: 'Carlo Collodi', year: 1883 },
    arrival: 'Dalla prima chiatta solare scende un uomo con il casco da cantiere e un taccuino pieno di schizzi.',
    page: '«C\'era una volta... un pezzo di legno.» Mastro Marco ha cancellato «burattino» dal progetto Mimo e ha scritto sopra: «amico».',
    steps: [
      {
        intro: [
          'Mimo! Sei proprio tu? Ti ho disegnato su questo taccuino tanti anni fa, nel terrario del Santuario. Sono Marco, quello del Diario #2.',
          'Sulla chiatta leggevo ogni sera un vecchio libro: comincia con «C\'era una volta... un pezzo di legno». Un falegname intaglia un burattino, e il burattino scappa via per diventare un ragazzo vero.',
          'Ho sempre avuto paura di aver fatto come quel falegname: costruito qualcosa che sarebbe scappato. Mi aiuti a rimettere in piedi il mio vecchio banco? Mi servono 6 Rami di Legno.'
        ],
        goal: 'Porta 6 Rami di Legno a Mastro Marco.',
        need: { wood: 6 },
        thanks: [
          'Che profumo di legno fresco! Ti ho intagliato una panchina: nel libro il falegname si siede sempre a pensare, prima di lavorare.'
        ],
        reward: { log_bench: 1, berry: 3 }
      },
      {
        intro: [
          'Nel libro il burattino vende l\'abbecedario per andare a vedere i burattini. Io invece vorrei che tu andassi a scuola... dai Biomini.',
          'Stringi amicizia con 3 Biomini: sono loro i maestri migliori di questa valle.'
        ],
        goal: 'Diventa amico di 3 Biomini.',
        cond: (s) => s.befriended.length >= 3,
        progress: (s) => `Biomini amici ${Math.min(3, s.befriended.length)}/3`,
        thanks: [
          'Tre amici! E nessuno ti ha portato al Paese dei Balocchi. Il mio vecchio collega Leo ripeteva che i progetti migliori sono quelli che ti cambiano mentre li costruisci.'
        ],
        reward: { seed_wheat: 3, clay: 3 }
      },
      {
        intro: [
          'Un\'ultima cosa. Vorrei scrivere una lettera a Nives, la Guardiana del Faro. Partimmo su chiatte diverse e non ci vediamo da allora.',
          'La carta l\'ho, ma voglio una cassetta di Assi di Legno per spedirla come si deve: 3 Assi, per favore.'
        ],
        goal: 'Porta 3 Assi di Legno a Mastro Marco (si creano al Banco da Lavoro).',
        need: { lumber: 3 },
        thanks: [
          'Ecco fatto. Nel libro il burattino non aveva fili, eppure tutti cercavano di tirarlo da una parte o dall\'altra. Tu non hai fili, Mimo: ti muovi per affetto. È la cosa migliore che abbia mai costruito... anzi, che si sia costruita da sola.',
          'Tieni questa Pagina del mio libro. E se passi dalla Costa di Cenere, porta questa lettera a Nives. (Ricevuta: Lettera per Nives)'
        ],
        reward: { golden_bread: 2 }
      }
    ]
  },
  {
    id: 'chiara', name: 'Botanica Chiara', role: 'Studiosa delle forme', portrait: '🌺', region: 'landa',
    book: { title: 'Le Metamorfosi', author: 'Ovidio', year: 8 },
    arrival: 'Una donna con una cartella di erbari scende dalla chiatta e saluta il Prof. Intreccio come un vecchio amico.',
    page: '«In nova fert animus mutatas dicere formas corpora.» Chiara ha aggiunto a matita: «Mimo cambia forma per avvicinarsi, non per fuggire.»',
    steps: [
      {
        intro: [
          'Sono Chiara, ho scritto i Diari sull\'Arca di Clorofilla. Ho portato con me un poema antichissimo, di un poeta latino: comincia dicendo che vuole cantare i corpi mutati in forme nuove.',
          'Lì le trasformazioni sono quasi sempre una fuga o una punizione. Tu invece cambi forma per imparare dai Biomini. Voglio vederlo con i miei occhi: impara almeno un potere di Morfomimosi.'
        ],
        goal: 'Impara un potere di Morfomimosi da un Biomino.',
        cond: (s) => s.unlockedPowers.length >= 2,
        progress: (s) => `Poteri ${Math.min(2, s.unlockedPowers.length)}/2`,
        thanks: [
          'Meraviglioso! Nel poema una ninfa diventa alloro per non essere presa. Tu sei diventato un po\' Biomino per essere accolto. È lo stesso gesto, al contrario.'
        ],
        reward: { seed_berry: 3 }
      },
      {
        intro: [
          'Vorrei intrecciare una corona per il Prof. Intreccio, come quelle d\'alloro dei poeti. Mi servono 4 Erbe Profumate e 3 Bacche Dolci per il colore.'
        ],
        goal: 'Porta 4 Erbe Profumate e 3 Bacche Dolci a Chiara.',
        need: { herb: 4, berry: 3 },
        thanks: [
          'Guarda come gli sta bene! Il Professore dice che è la prima corona che indossa senza averla fatta crescere da solo.'
        ],
        reward: { flower_bed: 2 }
      },
      {
        intro: [
          'Nel poema c\'è anche un giovane che si innamora del proprio riflesso e diventa un fiore in riva a uno stagno. Tu sei il suo contrario: guardi sempre gli altri.',
          'Mostrami quanto è vasta la tua attenzione: scopri 4 Habitat in tutta Morfalia.'
        ],
        goal: 'Scopri 4 Habitat.',
        cond: (s) => s.discoveredHabitats.length >= 4,
        progress: (s) => `Habitat ${Math.min(4, s.discoveredHabitats.length)}/4`,
        thanks: [
          'Quattro case per quattro famiglie di Biomini. Nel mio erbario ora c\'è una pagina nuova, la più bella: tienila tu.'
        ],
        reward: { strawberry_cake: 1 }
      }
    ]
  },
  {
    id: 'nives', name: 'Nives', role: 'Guardiana del Faro', portrait: '🗝️', region: 'costa',
    book: { title: 'Odissea', author: 'Omero', year: -700 },
    arrival: 'Una chiatta solare tocca la Baia: ne scende una donna con un cappotto da marinaio che cerca qualcosa tra la sabbia.',
    page: 'Nell\'Odissea l\'eroe torna a casa dopo vent\'anni e solo il vecchio cane lo riconosce. Nives ha sottolineato la frase e accanto ha scritto: «Anche i Biomini si ricordano.»',
    steps: [
      {
        intro: [
          'Sono Nives, la Guardiana del Faro: il Diario #3 è mio. Prima di partire ho nascosto le chiavi del Faro tra le conchiglie, e adesso non le ritrovo più!',
          'Sulla chiatta ho riletto il poema di chi torna a casa dopo un lunghissimo viaggio. Lui almeno ritrovava la porta. Mi aiuti? Portami 5 Conchiglie: le chiavi saranno dentro una di quelle.'
        ],
        goal: 'Porta 5 Conchiglie Madreperla a Nives.',
        need: { shell: 5 },
        thanks: [
          'Eccole! Nella quarta conchiglia, proprio come le avevo lasciate. Prendi questo vetro: era la riserva delle lenti del Faro.'
        ],
        reward: { glass: 2, sand_ore: 3 }
      },
      {
        intro: [
          'Nel poema, quando l\'eroe torna travestito da mendicante, nessuno lo riconosce. Solo il suo vecchio cane, sdraiato vicino alla porta, alza le orecchie e scodinzola.',
          'Chissà se qualcuno qui si ricorda di me. Riporta almeno 2 Biomini a vivere sulla Costa: voglio vedere se mi riconoscono.'
        ],
        goal: 'Fai abitare 2 Biomini sulla Costa di Cenere.',
        cond: (s) => regionResidents(s, 'costa') >= 2,
        progress: (s) => `Biomini sulla Costa ${Math.min(2, regionResidents(s, 'costa'))}/2`,
        thanks: [
          'Mi hanno riconosciuta! Si sono avvicinati come allora, quando portavo le bacche al molo. Certe cose non si dimenticano, nemmeno in un sonno lungo un secolo.'
        ],
        reward: { shell_arch: 1 }
      },
      {
        intro: [
          'Nel poema c\'è una regina che aspetta: di giorno tesse una tela, di notte la disfa, così il lavoro non finisce mai e lei può continuare ad aspettare.',
          'Anch\'io aspetto qualcuno: Marco, l\'ingegnere. Partimmo su chiatte diverse. Se lo incontri nella Landa... dimmi se ha qualcosa per me.'
        ],
        goal: 'Completa la storia di Mastro Marco e porta la sua lettera a Nives.',
        cond: (s) => isDone(s, 'marco'),
        progress: (s) => isDone(s, 'marco') ? 'Hai la lettera di Marco!' : 'Aiuta Mastro Marco nella Landa',
        thanks: [
          '(Nives legge la lettera in silenzio, due volte.) Dice che ha intagliato una panchina rivolta verso il mare. Posso smettere di disfare la mia tela, Mimo.',
          'Tieni questa Pagina: l\'ho letta così tante volte che si è consumata ai bordi.'
        ],
        reward: { harmony_elixir: 1 }
      }
    ]
  },
  {
    id: 'leo', name: 'Capo Tecnico Leo', role: 'Custode delle Turbine', portrait: '⚙️', region: 'creste',
    book: { title: 'Don Chisciotte della Mancia', author: 'Miguel de Cervantes', year: 1605 },
    arrival: 'Un uomo barbuto salta giù dalla chiatta e corre verso le turbine, agitando una chiave inglese come una lancia.',
    page: 'Il cavaliere scambiava i mulini per giganti. Leo ha scritto a margine: «Io scambiavo le turbine per nemiche. Erano solo stanche.»',
    steps: [
      {
        intro: [
          'All\'attacco, giganti! ...Ah. Sono turbine. Scusa, piccolo Mimo: sono Leo, il Capo Tecnico del Diario #5.',
          'Sulla chiatta ho letto di un cavaliere che caricava i mulini a vento convinto che fossero giganti. Ridevo, ma poi mi sono accorto che anch\'io trattavo queste pale come nemiche da domare.',
          'Voglio chiedere scusa a modo mio: riparandole bene. Portami 3 Lingotti di Ferro.'
        ],
        goal: 'Porta 3 Lingotti di Ferro a Leo.',
        need: { iron_bar: 3 },
        thanks: [
          'Ferro buono, fuso con pazienza. Le pale girano di nuovo, piano, senza far scappare gli uccelli del vento.'
        ],
        reward: { spark_core: 2, brick: 2 }
      },
      {
        intro: [
          'Il cavaliere aveva sempre accanto il suo scudiero, uno con i piedi per terra, che gli diceva la verità anche quando non voleva sentirla.',
          'Mi serve uno scudiero così. Riporta 2 Biomini a vivere sulle Creste: loro capiscono il vento meglio di me.'
        ],
        goal: 'Fai abitare 2 Biomini sulle Creste di Basalto.',
        cond: (s) => regionResidents(s, 'creste') >= 2,
        progress: (s) => `Biomini sulle Creste ${Math.min(2, regionResidents(s, 'creste'))}/2`,
        thanks: [
          'Questo qui mi ha già sgridato perché stringevo troppo i bulloni. Un ottimo scudiero!'
        ],
        reward: { iron_ore: 4 }
      },
      {
        intro: [
          'Ultima impresa: costruire una lanterna per la torre, così chi torna di notte vede l\'Altopiano da lontano. Mi servono 2 Nuclei Scintilla e 2 Lastre di Vetro.'
        ],
        goal: 'Porta 2 Nuclei Scintilla e 2 Lastre di Vetro a Leo.',
        need: { spark_core: 2, glass: 2 },
        thanks: [
          'Guarda come brilla! Il cavaliere diceva che la libertà è uno dei doni più preziosi del cielo. Per me è questa: una luce accesa per chi deve ancora arrivare.',
          'Tieni la Pagina, e anche un mulino: questa volta da costruire, non da combattere.'
        ],
        reward: { windmill: 1 }
      }
    ]
  },
  {
    id: 'silvia', name: 'Guardaboschi Silvia', role: 'Custode dei sentieri', portrait: '🌲', region: 'foresta',
    book: { title: 'Divina Commedia · Canti', author: 'Dante Alighieri · Giacomo Leopardi', year: 1320 },
    arrival: 'Dalla chiatta scende una donna con una lanterna spenta e gli stivali coperti di muschio.',
    page: '«Nel mezzo del cammin di nostra vita / mi ritrovai per una selva oscura.» Sotto, con un\'altra penna: «Sempre caro mi fu quest\'ermo colle.»',
    steps: [
      {
        intro: [
          '«Nel mezzo del cammin di nostra vita, mi ritrovai per una selva oscura...» Scusa, Mimo, è più forte di me: ogni volta che entro in questo bosco mi tornano in mente quei versi.',
          'Sono Silvia, la Guardaboschi del Diario #7. Il poeta nella selva aveva una guida; io ho solo questa lanterna spenta. Portami 4 Funghi Luminosi per riaccenderla.'
        ],
        goal: 'Porta 4 Funghi Luminosi a Silvia.',
        need: { glow_mushroom: 4 },
        thanks: [
          'Ecco, la selva non è più oscura. Prendi questa lampada: chi si perde qui dentro avrà una stella da seguire.'
        ],
        reward: { mushroom_lamp: 1 }
      },
      {
        intro: [
          'C\'è un altro poeta che amo, più vicino a noi. Stava seduto dietro una siepe che gli nascondeva l\'orizzonte, e proprio per questo immaginava spazi infiniti.',
          'Il velo di spore è la mia siepe. Ma vorrei vedere anche oltre: scopri 2 Habitat nella Foresta, così la brezza dei Biomini lo solleverà.'
        ],
        goal: 'Scopri 2 Habitat nella Foresta di Nebbia.',
        cond: (s) => (s.regions.foresta?.habitatsFound?.length || 0) >= 2,
        progress: (s) => `Habitat nella Foresta ${Math.min(2, s.regions.foresta?.habitatsFound?.length || 0)}/2`,
        thanks: [
          'Il velo si è alzato... e dietro c\'è ancora bosco, e poi ancora. Quel poeta aveva ragione: dietro una siepe il pensiero va lontanissimo.'
        ],
        reward: { pollen: 3, lumber: 2 }
      },
      {
        intro: [
          'Chiara e io lasciammo due Diari in questa foresta, il #7 e il #8. Vorrei che li leggessi tu, prima di me: io li ricordo come li ho scritti, tu li leggerai come sono.'
        ],
        goal: 'Trova e leggi i Diari #7 e #8 nella Foresta.',
        cond: (s) => s.readLogs.includes('log_7') && s.readLogs.includes('log_8'),
        progress: (s) => `Diari ${['log_7', 'log_8'].filter((l) => s.readLogs.includes(l)).length}/2`,
        thanks: [
          'Allora la Serra esiste davvero, nei disegni di Chiara. Sai come finisce la poesia della siepe? «E il naufragar m\'è dolce in questo mare.» Ecco, perdersi qui adesso è dolce.',
          'Questa Pagina è per te.'
        ],
        reward: { honey_cookies: 2 }
      }
    ]
  },
  {
    id: 'elena', name: 'Dott.ssa Elena', role: 'Archivista della Valle', portrait: '📚', region: 'isole',
    book: { title: 'Orlando furioso', author: 'Ludovico Ariosto', year: 1516 },
    arrival: 'L\'ultima chiatta solare attracca alle Isole Sospese. Ne scende una donna con gli occhiali e una cassa di libri più grande di lei.',
    page: '«Le donne, i cavallier, l\'arme, gli amori.» Elena ha incollato qui l\'elenco delle Sette Pagine: Morfalia ha di nuovo una biblioteca.',
    steps: [
      {
        intro: [
          'Sono Elena, l\'Archivista: ho scritto il primo e il nono Diario. Sapevo che il Faro di Risonanza ci avrebbe chiamati!',
          'Conosci il poema che comincia con «Le donne, i cavallier, l\'arme, gli amori»? Un cavaliere vola fin sulla Luna e trova una valle dove finisce tutto ciò che si perde sulla Terra: anche il senno, chiuso in ampolle.',
          'Queste isole sono la nostra Luna. Aiutami a costruire le ampolle per conservare le memorie della valle: 4 Cristalli e 2 Lastre di Vetro.'
        ],
        goal: 'Porta 4 Cristalli Armonici e 2 Lastre di Vetro a Elena.',
        need: { crystal: 4, glass: 2 },
        thanks: [
          'Ampolle perfette, risuonano appena le tocchi. Prendi questo pilastro: ne avanzava uno.'
        ],
        reward: { crystal_pillar: 1 }
      },
      {
        intro: [
          'Ora riempiamole. Ogni Diario dei Custodi è un\'ampolla di senno: leggine almeno 8, e ognuno avrà il suo posto.'
        ],
        goal: 'Leggi 8 Diari dei Custodi.',
        cond: (s) => s.readLogs.length >= 8,
        progress: (s) => `Diari letti ${Math.min(8, s.readLogs.length)}/8`,
        thanks: [
          'Otto ampolle piene! Il cavaliere riportò il senno sulla Terra in una sola notte. A noi è servito un secolo, ma lo abbiamo riportato tutto.'
        ],
        reward: { harmony_elixir: 1, crystal: 2 }
      },
      {
        intro: [
          'L\'ultimo sogno: una biblioteca. Ognuno di noi ha portato un libro e ha lasciato a te una Pagina. Raccogli le Pagine degli altri sei Custodi, poi torna da me.'
        ],
        goal: 'Raccogli le Pagine degli altri 6 Custodi.',
        cond: (s) => (s.library || []).filter((id) => id !== 'elena').length >= 6,
        progress: (s) => `Pagine ${Math.min(6, (s.library || []).filter((id) => id !== 'elena').length)}/6`,
        thanks: [
          'Sette libri, sette Pagine, sette viaggi. Da oggi questa è la Biblioteca delle Vele: chiunque torni a Morfalia troverà una storia ad aspettarlo.',
          'L\'ultima Pagina è la mia. E il primo nome nel registro dei lettori è il tuo, Mimo.'
        ],
        reward: { harmony_elixir: 2 },
        finale: true
      }
    ]
  },
  {
    id: 'tobia', name: 'Tobia', role: 'Mozzo delle chiatte', portrait: '🧭', region: 'isole',
    book: { title: 'I viaggi di Gulliver', author: 'Jonathan Swift', year: 1726 },
    arrival: 'Un ragazzo salta giù dalla chiatta prima ancora che tocchi terra, con una mappa arrotolata sotto il braccio.',
    page: 'Gulliver trova un\'isola che vola, abitata da sapienti tanto distratti da avere bisogno di qualcuno che li riporti con i piedi per terra. Tobia ha disegnato accanto una piccola chiatta e un Mimo.',
    steps: [
      {
        intro: [
          'Ciao! Io sono Tobia, il mozzo. Il più giovane dei Custodi: quando siamo partiti ero alto così.',
          'Sulla chiatta ho letto le avventure di un medico di bordo che naufraga in paesi stranissimi. In uno c\'è un\'isola che vola, piena di sapienti così distratti da dimenticarsi di mangiare. Proprio come queste isole!',
          'E infatti anch\'io ho dimenticato di mangiare per tutto il viaggio. Mi porti 3 Rape Croccanti?'
        ],
        goal: 'Porta 3 Rape Croccanti a Tobia.',
        need: { turnip: 3 },
        thanks: [
          'Croccantissime! Sull\'isola volante c\'erano servitori che toccavano i sapienti con una vescica per farli tornare in sé. Tu invece li riporti in sé con le rape.'
        ],
        reward: { seed_moon: 3 }
      },
      {
        intro: [
          'La mia mappa della valle è tutta sbiadita. Gulliver tornava sempre a casa con disegni di posti nuovi: aiutami a ridisegnarla. Visita tutte e 5 le regioni di Morfalia.'
        ],
        goal: 'Visita tutte le 5 regioni.',
        cond: (s) => s.visitedRegions.length >= 5,
        progress: (s) => `Regioni visitate ${Math.min(5, s.visitedRegions.length)}/5`,
        thanks: [
          'Ecco la valle intera, dalla Landa alle nuvole! Questa mappa la appendo nella cabina del capitano.'
        ],
        reward: { glass: 3, crystal: 2 }
      },
      {
        intro: [
          'Ho fatto avanti e indietro tra le chiatte portando lettere tra i Custodi. Tutti parlano di te e delle Pagine dei loro libri.',
          'Quando avrai raccolto 4 Pagine, torna da me: ti racconto un segreto sul viaggio.'
        ],
        goal: 'Raccogli 4 Pagine della Biblioteca delle Vele.',
        cond: (s) => (s.library || []).length >= 4,
        progress: (s) => `Pagine ${Math.min(4, (s.library || []).length)}/4`,
        thanks: [
          'Il segreto è questo: le chiatte non sono mai andate davvero lontano. Giravano attorno alla valle, aspettando che qualcuno riaccendesse i Santuari. Aspettavamo te.',
          'Tieni la mia Pagina: un mozzo non ha molto, ma questa è la più bella che ho.'
        ],
        reward: { golden_bread: 2, strawberry_cake: 1 }
      }
    ]
  }
];

export const VISITORS_BY_ID = Object.fromEntries(VISITORS.map((v) => [v.id, v]));

/** Words said by a Custode, ready for the dialog box. */
export function visitorLines(v, texts) {
  return texts.map((t) => line(v, t));
}

/** What a Custode says once their story is over. */
export const VISITOR_CHATTER = {
  marco: 'La panchina verso il mare è pronta. Nives dice che ci verrà a leggere ogni sera.',
  chiara: 'Il Professore non si toglie più la corona. Dice che fa ombra alle radici.',
  nives: 'Il Faro e la mia tela sono finiti. Ora finalmente posso leggere un libro fino in fondo.',
  leo: 'Le turbine girano piano. Le ho ringraziate, sai? Una per una.',
  silvia: 'Questa selva non è più oscura. Ma i versi me li ripeto lo stesso: fanno compagnia.',
  elena: 'La Biblioteca delle Vele è aperta. Il registro dei lettori comincia con il tuo nome.',
  tobia: 'Prossimo viaggio? Nessuno. Questa volta resto a casa, a disegnare mappe di Morfalia.'
};

// story.js — Storia interattiva, dialoghi dinamici, scelte e scene 3D
window.StoryData = {
  characters: {
    lia: {
      name: 'Lia',
      role: 'Apprendista Mercante',
      color: 'var(--green)',
      img: 'assets/chars/lia.png',
      imgHappy: 'assets/chars/lia_happy.png'
    },
    bartolo: {
      name: 'Mastro Bartolo',
      role: 'Maestro della Gilda',
      color: 'var(--blue)',
      img: 'assets/chars/bartolo.png'
    },
    contabilia: {
      name: 'Maga Contabilia',
      role: 'Custode dei Conti',
      color: 'var(--purple)',
      img: 'assets/chars/contabilia.png'
    },
    tizio: {
      name: "Tizio l'Usuraio",
      role: 'Mercante d\'Ombra',
      color: '#FF6F00',
      img: 'assets/chars/tizio.png'
    },
    inflazion: {
      name: 'Drago Inflazion',
      role: 'Divoratore di Valore',
      color: 'var(--red)',
      img: 'assets/chars/inflazion.png'
    }
  },

  scenes: {
    kingdom: 'assets/envs/kingdom.png',
    market: 'assets/envs/market.png',
    forest: 'assets/envs/forest.png',
    alley: 'assets/envs/alley.png',
    citadel: 'assets/envs/citadel.png'
  },

  chapters: [
    {
      id: 'budget',
      title: 'Il Primo Soldo',
      icon: '🏦',
      scene: 'market',
      concept: 'Entrate, uscite e budget',
      dialogue: [
        { who: 'lia', mood: 'happy', scene: 'kingdom', text: 'Finalmente! Le porte di Soldania si aprono: ho risparmiato le mie prime monete per aprire una bancarella!' },
        { who: 'bartolo', mood: 'normal', scene: 'market', text: 'Piano con l\'entusiasmo, Lia! Prima di comprare nastri e spezie, hai scritto il tuo BUDGET?' },
        { who: 'lia', mood: 'normal', text: 'Un budget? Ma sono solo poche monete... a cosa serve un libro mastro?' },
        { who: 'bartolo', mood: 'wise', text: 'Proprio quando si hanno poche monete serve la mappa! Le ENTRATE sono ciò che incassi, le USCITE ciò che spendi. Ciò che resta è il tuo RISPARMIO.' },
        { who: 'contabilia', mood: 'wise', text: '✨ REGOLA DELLA MAGA: Non risparmiare ciò che avanza dopo aver speso. Spendi ciò che avanza dopo aver risparmiato!' },
        {
          who: 'lia',
          mood: 'normal',
          prompt: 'Hai appena guadagnato €50 al mercato! Cosa fai per prima cosa?',
          choices: [
            {
              label: '📒 Metto via €10 (20%) nel forziere, poi compro le scorte!',
              bonus: 15,
              reply: [
                { who: 'bartolo', mood: 'happy', text: 'Magnifico! "Pagare prima sé stessi" è l\'abitudine dei grandi mercanti. Ecco un premio di gilda! (+€15)' },
                { who: 'lia', mood: 'happy', text: 'Così il mio fondo cresce ogni singolo giorno!' }
              ]
            },
            {
              label: '🍰 Compro subito dolci e un mantello nuovo, poi si vedrà!',
              bonus: 0,
              reply: [
                { who: 'bartolo', mood: 'worried', text: 'Ahi! I dolci finiscono in un minuto e domani non avrai soldi per rifornire il banco!' },
                { who: 'lia', mood: 'worried', text: 'Ops... hai ragione, meglio tenere i conti in ordine!' }
              ]
            }
          ]
        },
        { who: 'bartolo', mood: 'happy', text: 'Ora dimostra la tua abilità: servi i clienti al mio banco e calcola il resto al centesimo!' }
      ],
      lesson: 'ENTRATE > USCITE = RISPARMIO 💰\nPaga prima te stesso (almeno il 10-20%) e segna anche le piccole spese!',
      minigame: 'banco'
    },
    {
      id: 'mercato',
      title: 'La Legge del Mercato',
      icon: '🏪',
      scene: 'market',
      concept: 'Domanda, offerta e prezzi',
      dialogue: [
        { who: 'lia', mood: 'normal', scene: 'market', text: 'Mastro Bartolo, è assurdo! Ieri le mele costavano €1, oggi lo stesso cesto costa €3!' },
        { who: 'bartolo', mood: 'wise', text: 'Benvenuta nella danza di DOMANDA e OFFERTA! Quando tutti cercano mele e i raccolti scarseggiano, il prezzo schizza in alto.' },
        { who: 'contabilia', mood: 'normal', text: '✨ REGOLA DELLA MAGA: Se l\'offerta abbonda e pochi comprano, il prezzo crolla. Compra quando tutti vendono, vendi quando tutti cercano!' },
        { who: 'tizio', mood: 'scheming', text: 'Psst! Ragazzina! Ho mele "leggendarie" a soli €5 l\'una! Affare irripetibile, sbrigati prima che finiscano!' },
        {
          who: 'lia',
          mood: 'normal',
          prompt: 'Tizio ti mette fretta per comprare mele a €5! Come reagisci?',
          choices: [
            {
              label: '🔍 Controllo prima i prezzi degli altri banchi!',
              bonus: 15,
              reply: [
                { who: 'tizio', mood: 'worried', text: 'Grr... clienti troppo svegli rovinano gli affari!' },
                { who: 'bartolo', mood: 'happy', text: 'Brava Lia! Chi mette fretta nasconde spesso un prezzo gonfiato. Confrontare fa guadagnare! (+€15)' }
              ]
            },
            {
              label: '💸 Le compro subito, non voglio perdere l\'occasione!',
              bonus: 0,
              reply: [
                { who: 'tizio', mood: 'happy', text: 'Hehehe! Affare fatto! (Per me!)' },
                { who: 'contabilia', mood: 'worried', text: 'Attenta alla fretta (FOMO): pagare €5 ciò che vale €1 è il modo più rapido per svuotare la borsa!' }
              ]
            }
          ]
        },
        { who: 'bartolo', mood: 'normal', text: 'Il mercato si muove veloce: osserva i prezzi, compra basso e vendi al picco!' }
      ],
      lesson: 'COMPRA BASSO, VENDI ALTO! 📈\nDiffida di chi ti mette fretta con "affari irripetibili": controlla sempre il valore reale.',
      minigame: 'mercato'
    },
    {
      id: 'interesse',
      title: 'Il Bosco dell\'Interesse',
      icon: '🌳',
      scene: 'forest',
      concept: 'Interesse semplice e composto',
      dialogue: [
        { who: 'lia', mood: 'normal', scene: 'forest', text: 'Che posto incantato! Ma perché le foglie di questa quercia brillano come monete d\'oro?' },
        { who: 'bartolo', mood: 'happy', text: 'Questo è l\'Albero dell\'Interesse! Se lasci €100 sotto il materasso, dopo 10 anni restano €100. In banca o investiti, lavorano per te!' },
        { who: 'lia', mood: 'happy', text: 'Quindi i soldi... generano altri soldi?!' },
        { who: 'contabilia', mood: 'wise', text: '✨ MAGIA COMPOSTA: Con l\'interesse SEMPLICE guadagni sempre sulla cifra iniziale. Con quello COMPOSTO, anche gli interessi guadagnati generano nuovi interessi!' },
        { who: 'bartolo', mood: 'normal', text: 'Al 10% annuo: €100 → €110 → €121 → €133 → €161 in 5 anni. Dopo 30 anni diventano oltre €1.744!' },
        {
          who: 'lia',
          mood: 'normal',
          prompt: 'Qual è l\'ingrediente segreto per far crescere al massimo l\'interesse composto?',
          choices: [
            {
              label: '⏳ Il TEMPO: iniziare il prima possibile e avere pazienza!',
              bonus: 20,
              reply: [
                { who: 'contabilia', mood: 'happy', text: 'Esatto! Il tempo è il vero moltiplicatore della ricchezza! (+€20)' },
                { who: 'lia', mood: 'happy', text: 'Pianto subito il mio seme d\'oro!' }
              ]
            },
            {
              label: '🏃 Prelevare tutto ogni mese per spenderlo subito!',
              bonus: 0,
              reply: [
                { who: 'contabilia', mood: 'worried', text: 'Se tagli i germogli ogni mese, l\'albero non diventerà mai una quercia!' }
              ]
            }
          ]
        },
        { who: 'bartolo', mood: 'happy', text: 'Regola capitale, tasso e anni nel simulatore e guarda la foresta fiorire!' }
      ],
      lesson: 'INTERESSE COMPOSTO = interessi sugli interessi! 🌳\n€100 al 10% diventano €161 in 5 anni e oltre €1.744 in 30 anni. Il TEMPO è il tuo superpotere!',
      minigame: 'albero'
    },
    {
      id: 'debito',
      title: 'Il Vicolo dell\'Usuraio',
      icon: '⛓️',
      scene: 'alley',
      concept: 'Debito e interessi passivi',
      dialogue: [
        { who: 'lia', mood: 'worried', scene: 'alley', text: 'Oh no! La pioggia notturna ha rovinato il mio carico di spezie... Mi servono €50 entro domani!' },
        { who: 'tizio', mood: 'scheming', text: 'Che sfortuna, Lia! Ma il tuo amico Tizio è generoso: ecco €50 subito! Mi ridai solo il 20% in più... al mese!' },
        { who: 'lia', mood: 'normal', text: '20% al mese sembra piccolo... sono solo €10, no?' },
        { who: 'bartolo', mood: 'worried', text: 'FERMA! È l\'interesse composto AL CONTRARIO! Dopo 1 mese devi €60, dopo 2 mesi €72, dopo 6 mesi €149, dopo 1 anno €445!' },
        { who: 'contabilia', mood: 'wise', text: '✨ REGOLA DELLA MAGA: Esistono debiti utili (formazione o casa a tasso basso) e debiti tossici (consumi futili o tassi altissimi).' },
        {
          who: 'lia',
          mood: 'normal',
          prompt: 'Tizio ti porge la pergamena con il sigillo rosso. Cosa fai?',
          choices: [
            {
              label: '🛡️ Rifiuto il prestito e guadagno onestamente schivando le cambiali!',
              bonus: 20,
              reply: [
                { who: 'tizio', mood: 'worried', text: 'Maledizione! Senza interessi passivi non posso intrappolarti!' },
                { who: 'bartolo', mood: 'happy', text: 'Ottima scelta! La libertà finanziaria vale più di qualsiasi scorciatoia! (+€20)' }
              ]
            },
            {
              label: '✍️ Firmo solo per stavolta, poi restituisco tutto!',
              bonus: 0,
              reply: [
                { who: 'tizio', mood: 'happy', text: 'Benvenuta nella mia ragnatela... eh, clientela!' },
                { who: 'bartolo', mood: 'worried', text: 'Presto, rompiamo il contratto correndo a raccogliere monete oneste!' }
              ]
            }
          ]
        },
        { who: 'bartolo', mood: 'normal', text: 'Corri nel vicolo: salta le cambiali di Tizio e raccogli le monete pulite!' }
      ],
      lesson: 'IL DEBITO ad alto tasso è una trappola esponenziale! ⛓️\nSe il tasso del debito supera ciò che guadagni, il debito ti divora.',
      minigame: 'runner'
    },
    {
      id: 'diversificazione',
      title: 'Non Tutte le Uova...',
      icon: '🧺',
      scene: 'forest',
      concept: 'Diversificazione e rischio',
      dialogue: [
        { who: 'lia', mood: 'happy', scene: 'forest', text: 'Ce l\'ho fatta! Ho messo da parte €200! Voglio investirli TUTTI nella bottega di seta del cugino!' },
        { who: 'bartolo', mood: 'worried', text: 'ALT! E se un incendio o una moda improvvisa colpisse proprio la seta? Resteresti con zero!' },
        { who: 'lia', mood: 'normal', text: 'Allora dove li metto per non rischiare troppo?' },
        { who: 'contabilia', mood: 'wise', text: '✨ LEGGE DEI TRE CESTI: Dividi i risparmi tra asset sicuri (basso rischio, rendimento stabile), bilanciati e di crescita!' },
        {
          who: 'lia',
          mood: 'normal',
          prompt: 'Come distribuisci i tuoi €200 per dormire sonni tranquilli?',
          choices: [
            {
              label: '🧺 Divido in 3 cesti: riserva sicura, botteghe e innovazione!',
              bonus: 20,
              reply: [
                { who: 'contabilia', mood: 'happy', text: 'Saggezza pura! Se un cesto inciampa, gli altri due sostengono il Regno! (+€20)' }
              ]
            },
            {
              label: '🎲 Tutto su un\'unica scommessa rischiosissima!',
              bonus: 0,
              reply: [
                { who: 'bartolo', mood: 'worried', text: 'Quello non è investire, è tirare i dadi! Bilancia sempre rischio e rendimento!' }
              ]
            }
          ]
        },
        { who: 'lia', mood: 'happy', text: 'Allochiamo i tre cesti e affrontiamo le stagioni del mercato!' }
      ],
      lesson: 'DIVERSIFICA = non mettere tutte le uova in un solo paniere! 🧺\nAlto rendimento potenziale = Alto rischio. Bilancia sempre!',
      minigame: 'cesti'
    },
    {
      id: 'inflazion',
      title: 'La Fortezza di Inflazion',
      icon: '⚔️',
      scene: 'citadel',
      concept: 'Inflazione e potere d\'acquisto',
      dialogue: [
        { who: 'inflazion', mood: 'fierce', scene: 'citadel', text: 'MUAHAHAHA! Benvenuta nella mia fortezza, piccola mercante! Io sono INFLAZION!' },
        { who: 'lia', mood: 'worried', text: 'Il drago! Le monete nella mia borsa sembrano... più leggere!' },
        { who: 'inflazion', mood: 'fierce', text: 'Ogni anno brucio il valore del denaro fermo! Con me al 5%, i tuoi €100 comprano sempre meno pane e meno sogni!' },
        { who: 'bartolo', mood: 'normal', text: 'Non temere, Lia! L\'inflazione riduce il potere d\'acquisto SOLO se lasci i soldi fermi a prendere polvere!' },
        { who: 'contabilia', mood: 'wise', text: '✨ COLPO FINALE: Se l\'inflazione è al 3% e i tuoi investimenti diversificati rendono il 7%, il tuo guadagno REALE è +4%!' },
        {
          who: 'lia',
          mood: 'happy',
          prompt: 'Inflazion sputa fiamme sui tuoi risparmi! Qual è la tua mossa finale?',
          choices: [
            {
              label: '⚔️ Investo in un portafoglio diversificato che batte l\'inflazione!',
              bonus: 30,
              reply: [
                { who: 'inflazion', mood: 'worried', text: 'NOOO! Il rendimento reale è la mia unica debolezza!' },
                { who: 'lia', mood: 'happy', text: 'È finita, Inflazion! Soldania conosce il valore del denaro! (+€30)' }
              ]
            },
            {
              label: '🛏️ Nascondo tutto sotto il materasso di pietra!',
              bonus: 0,
              reply: [
                { who: 'inflazion', mood: 'happy', text: 'HAHAHA! Adoro i soldi fermi sotto il materasso: sono il mio spuntino preferito!' }
              ]
            }
          ]
        },
        { who: 'lia', mood: 'happy', text: 'Rispondi alle sfide del drago e libera il Regno di Soldania!' }
      ],
      lesson: 'L\'INFLAZIONE divora i soldi fermi! 🐉\nVinci quando Rendimento > Inflazione. Risparmia, investi, diversifica!',
      minigame: 'boss'
    }
  ]
};

// story.js — Dialoghi e dati capitoli
window.StoryData = {
  chapters: [
    {
      id: 'budget',
      title: 'Il Primo Soldo',
      icon: '🏦',
      concept: 'Entrate, uscite e budget',
      dialogue: [
        { who: 'lia', text: 'Finalmente ho abbastanza soldi per aprire la mia bancarella al mercato!' },
        { who: 'bartolo', text: 'Ah, Lia! Prima di spendere tutto, hai preparato un budget? Senza sapere quanto guadagni e quanto spendi, i soldi spariscono come neve al sole!' },
        { who: 'lia', text: 'Un budget? Ma sono solo monete...' },
        { who: 'bartolo', text: 'Ogni moneta conta! 🪙 Il budget è come una mappa: ti dice dove vanno i tuoi soldi. Le ENTRATE sono i soldi che guadagni, le USCITE sono quelli che spendi. La differenza è il tuo RISPARMIO.' },
        { who: 'contabilia', text: '📚 SCHEDA DELLA MAGA: Regola d\'oro — spendi sempre MENO di quanto guadagni! Se entri €100 e ne spendi €80, hai €20 di risparmio. Quelli diventano la tua ricchezza!' },
        { who: 'bartolo', text: 'Ora prova: servi i clienti al mio banco e calcola il resto correttamente!' }
      ],
      lesson: 'ENTRATE > USCITE = RISPARMIO 💰\nTieni traccia di TUTTE le spese, anche le piccole!',
      minigame: 'banco'
    },
    {
      id: 'mercatto',
      title: 'Il Mercato',
      icon: '🏪',
      concept: 'Domanda, offerta e prezzi',
      dialogue: [
        { who: 'lia', text: 'Il mercato è pieno di merci! Ma perché le mele costano €2 oggi e ieri costavano €1?' },
        { who: 'bartolo', text: 'Benvenuta nella legge di DOMANDA e OFFERTA! 📊 Se tutti vogliono mele e ce ne sono poche, il prezzo sale. Se ce ne sono tante e nessuno le vuole, scende!' },
        { who: 'contabilia', text: '📚 SCHEDA DELLA MAGA: Compra quando il prezzo è BASSO (tanta offerta, poca domanda). Vendi quando è ALTO (tanta domanda, poca offerta). La differenza è il tuo GUADAGNO!' },
        { who: 'lia', text: 'Quindi devo comprare quando costa poco e vendere quando costa tanto!' },
        { who: 'tizio', text: 'Psst! Vuoi comprare mele a €5? Ne avrai solo perdere 💸' },
        { who: 'bartolo', text: 'ATTENZIONE! Tizio l\'Usuraio vende sempre caro. Non fidarti di chi promette guadagni facili!' }
      ],
      lesson: 'COMPRA BASSO, VENDI ALTO! 📈\nAttenzione a chi ti vende "opportunità" troppo vantaggiose.',
      minigame: 'mercato'
    },
    {
      id: 'interesse',
      title: 'Il Salvadanaio Magico',
      icon: '🌳',
      concept: 'Interesse semplice e composto',
      dialogue: [
        { who: 'lia', text: 'Ho €100 di risparmi! Ma se li metto sotto il materasso, tra un anno saranno sempre €100...' },
        { who: 'bartolo', text: 'Ecco perché esiste il RISPARMIO in banca! La banca ti PAGA per tenere i tuoi soldi. Si chiama INTERESSE. Se l\'interesse è 10%, dopo un anno hai €110!' },
        { who: 'lia', text: 'Bello! E se li lascio per due anni?' },
        { who: 'bartolo', text: 'Ecco la MAGIA! Con l\'interesse SEMPLICE prendi €10 ogni anno: €100→€110→€120. Ma con l\'interesse COMPOSTO, il secondo anno il 10% si calcola su €110: €100→€110→€121!' },
        { who: 'contabilia', text: '📚 SCHEDA DELLA MAGA: L\'interesse composto è l\'8a meraviglia del mondo! (Einstein dixit). Il tempo è tuo alleato: prima inizi, più cresci!' },
        { who: 'lia', text: 'Possiamo piantare un albero per vedere come cresce?' },
        { who: 'bartolo', text: 'Ottima idea! Pianta le monete e guarda il tuo albero di ricchezza crescere!' }
      ],
      lesson: 'INTERESSE COMPOSTO = interesse su interessi! 🌳\n€100 al 10% diventano €110→€121→€133→€146→€161 in 5 anni. Il TEMPO è potenza!',
      minigame: 'albero'
    },
    {
      id: 'debito',
      title: 'La Trappola dell\'Usuraio',
      icon: '⛓️',
      concept: 'Debito e interessi passivi',
      dialogue: [
        { who: 'lia', text: 'Oh no! Il mio carico di merce si è rovinato. Ho bisogno di €50 per ricomprare tutto...' },
        { who: 'tizio', text: 'Presto volentieri €50! Ma solo al 20% di interesse... al mese! 😈' },
        { who: 'lia', text: '20% al mese? Cosa significa?' },
        { who: 'bartolo', text: 'Significa che dopo un mese devi €60, dopo due mesi €72, poi €86,40... in 6 mesi più del doppio! Il DEBITO con interessi alti è una TRAPPOLA!' },
        { who: 'contabilia', text: '📚 SCHEDA DELLA MAGA: Il debito non è SEMPRE male. Un mutuo per una casa o un prestito per studiare possono essere buoni investimenti. Ma i debiti per comprare cose inutili a tassi alti sono PERICOLOSI!' },
        { who: 'bartolo', text: 'La regola: se il tasso d\'interesse è più alto di quanto guadagni, il debti ti mangia vivo! Schiva le cambiali e cerca modi onesti per guadagnare!' }
      ],
      lesson: 'IL DEBITO con tassi alti è una TRAPPOLA! ⛓️\nRegola: se il tasso è > del tuo guadagno, è pericoloso!\nDebiti buoni: mutuo casa, prestito studio.\nDebiti cattivi: prestiti a tassi usurai.',
      minigame: 'runner'
    },
    {
      id: 'diversificazione',
      title: 'Non Tutte le Uova...',
      icon: '🧺',
      concept: 'Diversificazione e rischio',
      dialogue: [
        { who: 'lia', text: 'Ho €200 di risparmi! Li metto tutti in una sola bottega di tessuti!' },
        { who: 'bartolo', text: 'FERMA! Se la bottega brucia, perdi TUTTO! Il saggio dice: "Non mettere tutte le uova in un solo paniere!" 🧺' },
        { who: 'lia', text: 'Cosa devo fare allora?' },
        { who: 'bartolo', text: 'DIVERSIFICA! Metti parte dei soldi nel tessuto, parte nell\'oro, parte in banca. Se un investimento fallisce, gli altri ti coprono!' },
        { who: 'contabilia', text: '📚 SCHEDA DELLA MAGA: Il RISCHIO è la possibilità di perdere. Il RENDIMENTO è quanto guadagni. Più alto è il rendimento, più alto è il rischio! Un portafoglio bilanciato mescola investimenti sicuri (basso rendimento) e più audaci (alto rendimento).' },
        { who: 'lia', text: 'Provo a mettere i miei soldi in tre cesti diversi!' }
      ],
      lesson: 'DIVERSIFICA = non mettere tutto in un posto! 🧺\nAlto rendimento = Alto rischio\nPortafoglio bilanciato = mix di sicuro + audace',
      minigame: 'cesti'
    },
    {
      id: 'inflazion',
      title: 'Battaglia Finale!',
      icon: '⚔️',
      concept: 'Inflazione e potere d\'acquisto',
      dialogue: [
        { who: 'inflazion', text: 'MUAHAHA! Sono il drago INFLAZION! 🐉 Il tuo denaro perde valore ogni giorno! €100 oggi valgono meno di €100 un anno fa!' },
        { who: 'lia', text: 'Il drago! È lui che sta rovinando il Regno!' },
        { who: 'bartolo', text: 'L\'INFLAZIONE è quando i prezzi salgono e il tuo denaro compra MENO cose. Se l\'inflazione è 5% e i tuoi soldi non crescono, perdi potere d\'acquisto!' },
        { who: 'contabilia', text: '📚 SCHEDA DELLA MAGA: Per VINCERE l\'inflazione, i tuoi investimenti devono rendere PIÙ dell\'inflazione! Se l\'inflazione è 3% e investi al 7%, guadagni il 4% "reale"! 🎯' },
        { who: 'inflazion', text: 'Non mi vincerai mai! Sono più potente di quanto pensi!' },
        { who: 'lia', text: 'Con tutto quello che ho imparato, ti sconfiggerò! Rispondi alle mie domande, drago!' }
      ],
      lesson: 'L\'INFLAZIONE mangia il valore del denaro! 🐉\nVinci se: rendimento > inflazione\nStrategia: investi, diversifica, risparmia!',
      minigame: 'boss'
    },
  ]
};

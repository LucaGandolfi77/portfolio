/* =============================================
   Cabriolo, 5:00 — story.js
   Prologo · cinque capitoli · finali · coda
   Fidenza, estate 2021 — dicembre 2026
   =============================================
   Formato delle scene
     { type: "narration", text }
     { type: "dialogue", speaker, text }
     { type: "choice", text, choices: [{ text, effect, then: [scene, …] }] }
   Le scene di `then` si recitano solo per la scelta fatta, poi il capitolo riprende.
   `sfx` (facoltativo) suona un effetto: phone, stone, play, wind, rain, door.
   `scene` del capitolo dice al fondale cosa mostrare:
     season summer|autumn|winter, people 3|2|1, weather clear|mist|rain|frost,
     dawn [inizio, fine] da 0 (notte) a 1 (sole sopra l'orizzonte).
   Tutti i brani citati sono immaginari: sono i provini di Thomas e le
   registrazioni della collina. */
"use strict";

const CABRIOLO_STORY = (() => {

  const prologue = {
    id: 0,
    label: "Prologo",
    title: "Il giorno più corto",
    subtitle: "21 dicembre 2026 · alba alle 7:51",
    song: "♪ Nessuna musica. Il vento sul muretto.",
    scene: { season: "winter", people: 1, weather: "frost", dawn: [0, 0.06] },
    scenes: [
      { type: "narration", text: "Alle cinque di mattina, il ventuno dicembre, a Cabriolo è ancora notte fonda. Il sole sorgerà alle 7:51. Lo sa perché l'ha controllato tre volte, ieri sera, come si controlla l'orario di un treno che non si vuole perdere." },
      { type: "narration", text: "Luca sale lo stesso alle cinque. Non saprebbe salire a un'altra ora.\n\nLa mulattiera è dura di brina. Le scarpe fanno un rumore che d'estate non facevano. In fondo, giù nella Bassa, le luci di Fidenza sono ferme e gialle, e il campanile del Duomo è l'unica cosa che sporge dalla nebbia." },
      { type: "narration", text: "Il muretto è lì. Più basso di come lo ricordava, o forse è lui che è diventato più alto. Ci si siede nel posto di mezzo. A sinistra e a destra la pietra è gelata e vuota.\n\nNon è triste, si dice. È solo dicembre." },
      { type: "narration", sfx: "phone", text: "Nel telefono c'è un video di due minuti e undici secondi. Si chiama «21 giugno 2021, 06:31». Cinque anni e mezzo che non lo apre. Cinque anni e mezzo che non lo cancella.\n\nLo tiene in mano come si tiene una lettera già scritta e mai spedita." },
      { type: "dialogue", speaker: "Luca", text: "«Il giorno più lungo dell'anno», dice al buio. «Abbiamo cominciato il giorno più lungo dell'anno. Da lì in poi, ogni mattina il sole arrivava un minuto più tardi. Nessuno ce l'aveva detto che stavamo partendo dalla fine.»" },
      { type: "narration", text: "Il fiato gli esce bianco. Mancano due ore e cinquantuno minuti all'alba.\n\nC'è tempo per ricordare tutto. Anche quello che non si sono mai detti." }
    ]
  };

  const chapters = [
    // ===== CAPITOLO 1: LA PRIMA SALITA =====
    {
      id: 1,
      label: "Capitolo 1",
      title: "La prima salita",
      subtitle: "21 giugno 2021 · alba alle 5:34",
      song: "♪ Dalla playlist «Le 5:07» — traccia 1: «Muretto» (provino di Thomas)",
      minigame: "salita",
      scene: { season: "summer", people: 3, weather: "mist", dawn: [0.12, 0.92] },
      scenes: [
        { type: "narration", sfx: "phone", text: "Il telefono vibra alle 4:47. È Thomas. Un messaggio solo: «ci siamo?»\n\nLuca si alza senza svegliare nessuno. Si veste al buio: scarpe, zaino, una bottiglia d'acqua. La cassa bluetooth in fondo allo zaino, avvolta in una felpa perché non sbatta." },
        { type: "narration", text: "È la prima estate in cui si può di nuovo uscire di notte senza dover spiegare a nessuno il perché. Un anno e mezzo di finestre, di chat, di compleanni fatti in videochiamata. Il mondo si sta riaprendo piano, come una porta che ha preso l'umido." },
        { type: "dialogue", speaker: "Luca", text: "«Un anno e mezzo che non facciamo niente insieme», pensa, chiudendo il cancello senza farlo cigolare. «Oggi si ricomincia.»" },
        { type: "narration", text: "La strada per Cabriolo è una mulattiera sterrata che sale tra i campi. L'aria è fresca, ma sa già di grano e del caldo che arriverà. Dietro, Fidenza dorme sotto una coperta di foschia bassa. Davanti, il cielo a est è nero con un bordo blu, come una lettera listata a lutto al contrario." },
        { type: "dialogue", speaker: "Thomas", text: "«Hai portato la cassa?»\n\n«Sempre.»\n\n«Allora siamo a posto.»" },
        { type: "narration", text: "Valentina è già lì, seduta sul muretto a secco in cima alla collina. Ha il maglione legato in vita e guarda verso est, dove il cielo sta smettendo di essere notte senza ancora essere giorno." },
        { type: "dialogue", speaker: "Valentina", text: "«Lo sapevo che arrivavi prima tu, Thomas. E tu dopo, Luca. È sempre così.»\n\n«È un segno?» chiede Luca.\n\n«È un rituale. I segni li capisci dopo. I rituali li fai prima, così poi hai qualcosa da capire.»" },
        { type: "narration", text: "Si siedono. Valentina a sinistra, Luca in mezzo, Thomas a destra con la cassa accanto. Nessuno ha deciso i posti. Saranno quelli per sempre." },
        {
          type: "choice",
          text: "L'alba è ancora lontana. Cosa fai?",
          choices: [
            {
              text: "Chiedi a Thomas di far partire qualcosa, piano",
              effect: { luce: 1, legame: 1 },
              then: [
                { type: "narration", sfx: "play", text: "Thomas sceglie un suo provino, uno che non ha mai fatto sentire a nessuno. Si chiama «Muretto». Tre accordi che si disfano nel vento, una voce che non è la sua, presa da un vecchio messaggio vocale e rallentata finché non si capisce più cosa dice.\n\nValentina sorride senza girarsi. Il cielo diventa viola." },
                { type: "dialogue", speaker: "Thomas", text: "«Non è finita», dice, quasi scusandosi.\n\n«Niente è finito», risponde Valentina. «È questo il bello.»" }
              ]
            },
            {
              text: "Resta in silenzio e guarda il cielo cambiare",
              effect: { malinconia: 1 },
              then: [
                { type: "narration", text: "Il silenzio della Bassa è totale. I grilli, e lontano un gallo che ha sbagliato orario. Il cielo passa dal nero al viola come una ferita che guarisce al contrario.\n\nLuca pensa che non ha mai visto il momento esatto in cui la notte finisce. Prova a guardarlo. Non ci riesce: c'è sempre un istante prima in cui è notte e un istante dopo in cui non lo è più, e niente in mezzo." }
              ]
            }
          ]
        },
        { type: "narration", sfx: "phone", text: "Alle 5:07 Thomas alza la mano.\n\n«Adesso», dice. «Guardate. Adesso il cielo a est non è più notte.»\n\nSi è segnato l'ora sul telefono. 5:07. Dice che è il minuto in cui comincia tutto. Nessuno gli chiede come lo sa. Nessuno gli dice che domani sarà un minuto dopo." },
        { type: "dialogue", speaker: "Valentina", text: "«Vi ricordate quando eravamo piccoli e saltavamo la recita di fine anno per venire qui?»\n\n«Non l'ho mai dimenticato», dice Luca. «La maestra ci ha odiato.»\n\n«Ci ha odiato perché avevamo ragione. La collina è meglio di qualsiasi recita.» Una pausa. «Qui non devi fare finta di essere niente.»" },
        { type: "narration", text: "Alle 5:34 il sole spunta. Prima un filo d'oro sull'orizzonte piatto della pianura, poi una cosa troppo grande per essere guardata. La collina si accende un filo d'erba alla volta. Thomas alza il volume di una tacca, una sola." },
        { type: "dialogue", speaker: "Valentina", text: "«Siamo vivi», dice piano.\n\n«Lo siamo da un pezzo», risponde Luca. «Solo che adesso lo sentiamo.»\n\nThomas non dice niente. Si toglie le cuffie dal collo e le appoggia sul muretto, come si posa un'arma." },
        { type: "narration", sfx: "play", text: "Restano lì fino alle sei e mezza, quando il sole è alto e il mondo si sveglia e qualcuno, giù, accende il primo trattore. Thomas mette una traccia veloce e i tre ballano senza coreografia, tra i sassi e l'erba alta, ridendo come non ridevano da un anno e mezzo." },
        { type: "narration", text: "Alle 6:31 il telefono di Luca registra un video: tre sagome contro il sole, la musica che il vento si porta via a metà.\n\nNon lo guarderà mai più. Ma non lo cancellerà mai.\n\nÈ la prima alba. Il giorno più lungo dell'anno. Da domani, senza che nessuno se ne accorga, la luce comincerà ad andarsene." }
      ]
    },

    // ===== CAPITOLO 2: LE 5:07 =====
    {
      id: 2,
      label: "Capitolo 2",
      title: "Le 5:07",
      subtitle: "Luglio 2021 · alba alle 5:46",
      song: "♪ Dalla playlist «Le 5:07» — traccia 14: «Statale 9, ore cinque» (registrazione della collina)",
      minigame: "playlist",
      scene: { season: "summer", people: 3, weather: "clear", dawn: [0.08, 0.95] },
      scenes: [
        { type: "narration", text: "Luglio. Il rituale si è fatto carne. Ogni mattina alle cinque sono sul muretto, e alle 5:07 Thomas alza la mano, anche se ormai a quell'ora il cielo è ancora quasi nero. L'alba vera arriva sempre più tardi: 5:40, 5:43, 5:46.\n\nNessuno propone di salire più tardi. Aspettare è diventato parte della cosa." },
        { type: "narration", text: "Hanno una playlist. Si chiama «Le 5:07». Dura quattro ore e dodici minuti. Dentro ci sono i provini di Thomas, canzoni di cui nessuno ricorda più l'origine, il rumore della pioggia del 3 luglio, il verso di un fagiano, e una volta una moto che passava sulla statale e che Thomas ha tenuto perché «aveva la nota giusta»." },
        { type: "dialogue", speaker: "Thomas", text: "«Ieri ho registrato il silenzio delle 5:20», dice. «Sembra niente. Se alzi il volume ci sono dentro i grilli, la ferrovia, un cane a Cabriolo di sotto e qualcuno che tossisce in una casa. È la cosa più piena che ho registrato in vita mia.»\n\n«Ma il cielo qui non è mai arancione come nelle tue canzoni», dice Valentina.\n\n«Lo è se lo guardi con le cuffie giuste.»" },
        { type: "narration", text: "Valentina ha portato un quaderno. Ci scrive l'ora dell'alba di ogni mattina, una colonna lunga e storta. Dice che è per la scienza. Luca guarda i numeri crescere, un minuto dopo l'altro, e non dice niente." },
        {
          type: "choice",
          text: "Thomas vuole aggiungere una traccia alla playlist. Cosa proponi?",
          choices: [
            {
              text: "Qualcosa di energico, per quando ci si alza dal muretto",
              effect: { luce: 1, legame: 1 },
              then: [
                { type: "narration", sfx: "play", text: "Thomas cerca tra i provini e trova una cosa con una batteria storta e un basso che salta. La chiama «Alzarsi». L'energia sale. Luca si mette in piedi sul muretto e fa due passi di danza sbagliati, Valentina ride così forte che il fagiano scappa.\n\nIl sole, quel giorno, sembra salire più in fretta della musica." }
              ]
            },
            {
              text: "Qualcosa di lento, per quando il sole è ancora basso",
              effect: { malinconia: 1 },
              then: [
                { type: "narration", sfx: "play", text: "Thomas mette un pezzo che è quasi solo un pianoforte registrato col telefono, con il ronzio del frigorifero sotto. Le note si mescolano al vento. Il sole è una palla morbida sull'orizzonte.\n\nValentina appoggia la testa sulla spalla di Luca. Nessuno parla per cinque minuti. Luca resta immobile per tutto il tempo, per paura che un movimento qualsiasi rompa qualcosa che non sa nominare." }
              ]
            }
          ]
        },
        { type: "dialogue", speaker: "Valentina", text: "«Lo sapete che questa playlist è la cosa più vera che abbiamo? Più vera delle foto, più vera di qualsiasi chat. Le chat si possono rileggere. Questa si può solo riascoltare, e ogni volta è diversa.»" },
        { type: "dialogue", speaker: "Luca", text: "«E se un giorno qualcuno la trova? Fra mille anni qualcuno accende un vecchio telefono e dice: “C'erano tre ragazzi a Fidenza che ascoltavano questa roba alle cinque di mattina.”»" },
        { type: "dialogue", speaker: "Thomas", text: "«Allora saprà che siamo esistiti.»\n\n«E che eravamo felici», aggiunge Valentina.\n\nThomas ci pensa. «Quello no. Quello non si sente. Si sente solo che eravamo svegli.»" },
        { type: "narration", text: "Luca, quella sera, apre la playlist da solo nella sua stanza. Alle cinque di pomeriggio non funziona: le canzoni sono le stesse ma sembrano di qualcun altro. Capisce che non era la musica. Era l'ora. Era il muretto. Erano loro." },
        { type: "narration", text: "Luglio. Il mondo è ancora mezzo chiuso, ma loro no. Hanno la collina, la musica, e il tempo.\n\nPensano di averne tanto. È la cosa più bella dell'avere diciannove anni: sbagliare questo conto con tutta la sicurezza del mondo." }
      ]
    },

    // ===== CAPITOLO 3: IL GIURAMENTO DI FERRAGOSTO =====
    {
      id: 3,
      label: "Capitolo 3",
      title: "Il giuramento di Ferragosto",
      subtitle: "15 agosto 2021 · alba alle 6:19",
      song: "♪ Dalla playlist «Le 5:07» — traccia 22: «Stirone, acqua bassa» (provino di Thomas)",
      minigame: "sassolini",
      scene: { season: "summer", people: 3, weather: "clear", dawn: [0.04, 1] },
      scenes: [
        { type: "narration", text: "Ferragosto. Un caldo che non se ne va nemmeno di notte. Alle cinque la collina è ancora respirabile, e il cielo resta buio a lungo: l'alba, ormai, è dopo le sei.\n\nOggi c'è anche Davide, il cane di Thomas, un meticcio vecchio e testardo che sale tutto bavoso e si butta nell'erba come se fosse arrivato in cima all'Everest." },
        { type: "dialogue", speaker: "Thomas", text: "«Ferragosto è l'unico giorno in cui l'Italia si ferma tutta insieme. Tipo il lockdown, ma senza la paura.»" },
        { type: "dialogue", speaker: "Valentina", text: "«Fermarsi non è come essere chiusi. Fermarsi lo scegli. Essere chiusi te lo dicono.»" },
        { type: "narration", text: "Aspettano il sole un'ora e diciannove minuti. Parlano di niente: di un professore delle superiori, di un gelato al pistacchio che non esiste più, di un film visto a metà. Valentina tiene il quaderno sulle ginocchia. 6:19, scrive. Sotto, più piccolo: «quarantacinque minuti più tardi del primo giorno»." },
        { type: "narration", text: "Dopo l'alba scendono allo Stirone. Il torrente è basso, l'acqua chiara sopra le lastre di argilla grigia. Nel letto del fiume affiorano conchiglie fossili, intere, bianche come denti: di quando qui, tre milioni di anni fa, c'era il mare.\n\nThomas ne raccoglie una e la tiene sul palmo. «Pensa», dice. «Questa è stata viva. E poi per tre milioni di anni ha aspettato che qualcuno la trovasse.»" },
        {
          type: "choice",
          text: "Thomas propone un giuramento di Ferragosto, coi sassi piatti sull'acqua. Cosa fai?",
          choices: [
            {
              text: "Raccogli un sasso piatto e lancialo: ogni rimbalzo è una promessa",
              effect: { legame: 2 },
              then: [
                { type: "narration", sfx: "stone", text: "Il sasso rimbalza tre volte sull'acqua. Ogni rimbalzo è una parola, e le parole sono sempre le stesse: «Non ci perdiamo. Non ci perdiamo. Non ci perdiamo.»\n\nThomas applaude. Valentina no: segue con gli occhi i cerchi che si allargano finché non si confondono con la corrente." }
              ]
            },
            {
              text: "Resta sulla riva e guarda. Certi momenti si vivono guardandoli",
              effect: { malinconia: 1, luce: 1 },
              then: [
                { type: "narration", sfx: "stone", text: "Luca si siede sulla riva accanto a Valentina e guarda Thomas lanciare. Il fiume porta via i sassi uno alla volta. Valentina dice che ogni sasso che affonda resta lì, sul fondo, per sempre: «Fra tre milioni di anni qualcuno troverà i nostri sassi e penserà che sono fossili.»\n\n«E lo saranno», dice Luca." }
              ]
            }
          ]
        },
        { type: "dialogue", speaker: "Valentina", text: "«Io ho paura.»\n\nSilenzio. Davide abbaia una volta, a niente.\n\n«Ho paura che finisca. Che una mattina ci svegliamo e non abbiamo più questo. La collina, la musica, noi tre. E che non ce ne accorgiamo nemmeno, che finisce. Che smettiamo e basta, come si smette di fare una cosa da bambini.»" },
        { type: "dialogue", speaker: "Luca", text: "«Non finisce. Non può finire.»\n\n«Può», dice Thomas, piano, guardando l'acqua. «Ma solo se lo lasciamo fare.»" },
        { type: "narration", text: "Luca, in quel momento, vede qualcosa passare sulla faccia di Thomas. Una cosa piccola, svelta, come un pesce sotto la superficie. Non chiede. Si dirà, dopo, che avrebbe dovuto chiedere." },
        { type: "narration", sfx: "stone", text: "Restano allo Stirone finché il sole diventa insopportabile. Thomas fa un ultimo lancio: il sasso rimbalza cinque volte, un record.\n\n«Cinque», dice. «Come le cinque di mattina.»\n\nIl fiume porta via il sasso. Ma la promessa resta.\n\nNon ci perdiamo." }
      ]
    },

    // ===== CAPITOLO 4: SETTEMBRE PIOVE =====
    {
      id: 4,
      label: "Capitolo 4",
      title: "Settembre piove",
      subtitle: "Settembre 2021 · alba alle 7:04, dietro le nuvole",
      song: "♪ Dalla playlist «Le 5:07» — traccia 31: «Pioggia del 3 luglio» (registrazione della collina)",
      minigame: "foglie",
      scene: { season: "autumn", people: 3, weather: "rain", dawn: [0, 0.55] },
      scenes: [
        { type: "narration", text: "Settembre. L'aria cambia odore. I campi di grano sono stati arati e sono diventati zolle scure. L'erba della collina è gialla e corta. Alle cinque è notte piena, e ci rimane per due ore.\n\nE una mattina, per la prima volta, piove." },
        { type: "narration", sfx: "rain", text: "Luca e Thomas stanno sotto un ombrello solo, spalla contro spalla. Valentina no. È seduta sul muretto sotto la pioggia, con il maglione inzuppato e i capelli attaccati alla fronte." },
        { type: "dialogue", speaker: "Thomas", text: "«Val, vieni sotto.»\n\n«No.»\n\n«Perché?»\n\n«Perché la pioggia non fa male. Le cose che fanno male sono altre.»" },
        { type: "narration", sfx: "phone", text: "Thomas tiene il telefono nella tasca della giacca e ogni tanto lo tocca, come si tocca un livido per vedere se fa ancora male. Luca se ne accorge. Lo conosce da quando avevano sei anni: sa riconoscere quando Thomas sta portando qualcosa di pesante." },
        {
          type: "choice",
          text: "Thomas nasconde qualcosa. Cosa fai?",
          choices: [
            {
              text: "Glielo chiedi, adesso, davanti a Valentina",
              effect: { luce: 1, malinconia: 1 },
              then: [
                { type: "dialogue", speaker: "Luca", text: "«Thomas. Cos'hai nel telefono?»" },
                { type: "narration", text: "Thomas tira fuori il telefono. Una mail, arrivata otto giorni fa. Una borsa di studio, ad Amsterdam. Design del suono. L'unica cosa che ha sempre voluto fare e che non diceva mai, perché certe cose non si dicono quando gli amici stanno ancora uscendo da un anno e mezzo chiusi in casa.\n\n«Non vado», dice." },
                { type: "dialogue", speaker: "Valentina", text: "«Devi andare.»\n\n«Non vado senza di voi.»\n\n«Non puoi portarci nello zaino, Thomas.» Ride, e la pioggia fa sembrare che stia piangendo. Forse sta piangendo davvero. Non si capisce, ed è la prima volta che la pioggia serve a qualcosa." }
              ]
            },
            {
              text: "Aspetti. Certe notizie hanno bisogno di arrivare da sole",
              effect: { malinconia: 2 },
              then: [
                { type: "narration", text: "Luca non chiede. La pioggia continua. Il telefono di Thomas vibra ancora, e lui non lo guarda.\n\nLo dirà due giorni dopo, per messaggio, nella chat del gruppo, alle 23:40: una mail di otto giorni prima, una borsa di studio ad Amsterdam, design del suono. Poi, subito sotto: «non vado»." },
                { type: "narration", text: "Valentina risponde dopo un'ora: «devi andare». Luca scrive tre risposte diverse e le cancella tutte e tre. Alla fine manda un pollice alzato, e se ne vergognerà per anni." }
              ]
            }
          ]
        },
        { type: "dialogue", speaker: "Luca", text: "«Lo sapete cosa mi spaventa? Non che uno va via. Che uno va via e poi si abitua. E quando si è abituato, non torna più davvero. Torna, magari. Ma non davvero.»" },
        { type: "narration", text: "Non dice che anche lui ha mandato una domanda, per un tirocinio a Milano, a luglio. Non dice che gli hanno risposto. Lo tiene per sé con la stessa mano con cui Thomas teneva il telefono in tasca." },
        { type: "dialogue", speaker: "Valentina", text: "«Io non mi abituerò. Nemmeno se vi abituate voi. Io sarò sempre qui sopra alle cinque. Anche da sola.» Si stringe il maglione bagnato. «Soprattutto da sola.»" },
        { type: "narration", sfx: "play", text: "La pioggia smette verso le sette. Il sole non si vede: si capisce solo che c'è, da come le nuvole diventano grigio chiaro invece che grigio scuro. Thomas mette la registrazione della pioggia del 3 luglio, sopra il silenzio di una pioggia appena finita." },
        { type: "narration", text: "La musica suona diversa, adesso. Più lenta. Più vera.\n\nGiù sulla statale, dai platani, cominciano a cadere le prime foglie. Sono belle. O sono tristi. A settembre, a diciannove anni, non si sa ancora quale delle due." }
      ]
    },

    // ===== CAPITOLO 5: L'ULTIMO CACHI =====
    {
      id: 5,
      label: "Capitolo 5",
      title: "L'ultimo cachi",
      subtitle: "14 ottobre 2021 · alba alle 7:31",
      song: "♪ Dalla playlist «Le 5:07» — ultima traccia: «Le 5:07» (Luca, Thomas, Valentina)",
      minigame: "parole",
      scene: { season: "autumn", people: 3, weather: "mist", dawn: [0, 0.82] },
      scenes: [
        { type: "narration", text: "Ottobre. Il cachi in cima alla collina ha perso quasi tutte le foglie, e i frutti restano appesi ai rami nudi come lanterne dimenticate accese. La nebbia sale dalla Bassa e si ferma a metà collina, così che il muretto sembra un'isola." },
        { type: "narration", text: "Thomas parte domani. Il volo è il 15 ottobre, la mattina presto. È l'ultima volta che salgono in tre prima che parta.\n\nAlle cinque è buio come a mezzanotte. Il sole sorgerà alle 7:31: due ore e mezza di attesa. Nessuno si lamenta. Stanotte nessuno ha fretta che arrivi la luce." },
        { type: "narration", text: "Ieri sera hanno registrato una canzone, nella cameretta di Thomas, con un microfono solo. Si chiama «Le 5:07». Thomas suona, Valentina canta male di proposito, Luca batte le mani sul tavolo nei punti sbagliati. Dura tre minuti e quaranta. È la cosa più brutta e più bella che abbiano mai fatto." },
        { type: "dialogue", speaker: "Valentina", text: "«Prendetelo voi l'ultimo cachi.»\n\nThomas allunga la mano e lo stacca dal ramo più basso. Lo guarda come si guarda una cosa che non si potrà più comprare.\n\n«Lo dividiamo?» chiede.\n\n«No. Lo mangi tu. L'ultimo è per chi va via.»" },
        { type: "narration", text: "Valentina non ha ancora detto a nessuno che si è iscritta all'università a Milano, che ha già l'affitto, che anche lei a gennaio prenderà un treno. Lo dirà. Ma non oggi. Oggi è di Thomas." },
        {
          type: "choice",
          text: "È l'ultima alba in tre. Cosa dici a Thomas?",
          choices: [
            {
              text: "«Ti penseremo. Ogni mattina alle 5:07, anche da lontano.»",
              effect: { legame: 2 },
              then: [
                { type: "narration", text: "Thomas annuisce. Mangia il cachi. È dolce e allappa un po', come tutto a ottobre.\n\n«Ogni mattina alle 5:07», ripete. «Anche se ad Amsterdam alle 5:07 sarà buio pesto.»\n\n«Anche qui è buio pesto», dice Valentina. «Non è mai stata una questione di luce.»" }
              ]
            },
            {
              text: "«Tornerai. E se non torni, veniamo noi da te.»",
              effect: { luce: 1, legame: 1 },
              then: [
                { type: "narration", text: "Thomas ride. «In Olanda non ci sono colline.»\n\n«Le costruiremo», dice Valentina.\n\n«Con cosa?»\n\n«Con le stesse canzoni. Le stesse storie. Le stesse 5:07.» Lo dice con una sicurezza che a Luca, anni dopo, farà male ricordare. Non perché fosse falsa. Perché ci credeva." }
              ]
            },
            {
              text: "Niente. Guardi il buio e lasci che il silenzio parli",
              effect: { malinconia: 1, legame: 1 },
              then: [
                { type: "narration", sfx: "wind", text: "Nessuno parla. Il cachi è finito. Il ramo è vuoto.\n\nValentina prende il telefono e registra dieci secondi di silenzio. Solo il vento sul muretto, e i loro tre respiri.\n\n«Per quando mi mancherà», dice. Non dice chi." }
              ]
            }
          ]
        },
        { type: "narration", text: "Alle 7:31 il sole esce dalla nebbia come da un lenzuolo. È rosso e freddo. Thomas fa partire «Le 5:07», la loro canzone brutta, al massimo volume che la cassa riesce a fare, che non è molto." },
        { type: "narration", text: "Valentina piange senza nascondersi. Luca le tiene la mano e non trova niente da dire, e il niente è la cosa più giusta che dice in tutto l'autunno. Thomas guarda verso nord, dove Amsterdam non si vede ma c'è." },
        { type: "dialogue", speaker: "Luca", text: "Vorrebbe dire: «Ho paura di restare io, l'ultimo, qui sopra». Vorrebbe dire: «Mi hanno preso a Milano». Vorrebbe dire una cosa a Valentina che non ha mai avuto il coraggio di dire nemmeno a se stesso.\n\nDice: «È buona la canzone.»" },
        { type: "narration", text: "Si abbracciano tutti e tre, goffamente, con lo zaino ancora addosso. Non dicono arrivederci.\n\nDicono: «Le 5:07.»\n\nE basta." }
      ]
    }
  ];

  // Il finale dipende dal sentimento più forte: luce, legame o malinconia.
  // Il finale segreto si apre a chi ha già visto gli altri tre e ha tenuto il legame.
  const endings = [
    {
      id: "orizzonte",
      stat: "luce",
      name: "L'orizzonte",
      label: "Finale · L'orizzonte",
      desc: "Continuano a salire, anche in due, anche quando l'alba è grigia. Imparano che l'alba non è un posto.",
      scene: { season: "autumn", people: 2, weather: "mist", dawn: [0.2, 1] },
      text: "Quell'autunno la collina si copre di rugiada ogni mattina. Luca e Valentina continuano a salire, in due, anche quando piove, anche quando l'alba è grigia e l'orizzonte si confonde con la nebbia della Bassa. Sul muretto, a destra, c'è un posto vuoto che nessuno dei due occupa.\n\nThomas manda un vocale ogni domenica. Dentro ci sono il traffico delle biciclette, i gabbiani, una lingua che non capiscono. Una volta, solo il rumore di un canale per due minuti. «Così sapete com'è qui alle cinque», dice alla fine.\n\nA gennaio parte anche Valentina. Luca sale da solo, il primo lunedì. Poi il secondo. Poi meno.\n\nUna mattina di marzo, in videochiamata, con lo schermo che si blocca ogni tre parole, Thomas dice: «Non è il posto. È il fatto che ci andiamo.»\n\nLuca ci pensa per anni. Capisce che l'alba non è un luogo: è una decisione. Ogni giorno scegliere di alzarsi e guardare da quella parte, anche quando non c'è nessuno a guardare con te.\n\n* * *\n\nFidenza, le cinque di un mattino qualunque. Il sole sale. Su un muretto, da qualche parte, qualcuno è seduto nel posto di mezzo. Non dice niente.\n\nNon serve. Il mondo, anche oggi, è nuovo."
    },
    {
      id: "radio",
      stat: "legame",
      name: "Radio Cabriolo",
      label: "Finale · Radio Cabriolo",
      desc: "Fanno una radio per tre persone, divise fra tre città. Una voce prima che il mondo si svegli.",
      scene: { season: "autumn", people: 2, weather: "clear", dawn: [0.15, 1] },
      text: "«E se facessimo una radio?»\n\nLo scrive Valentina una notte di novembre, nella chat del gruppo, alle 4:58. Una radio alle cinque di mattina. Per chi non riesce a dormire. Per chi ha bisogno di una voce prima che il mondo cominci a fare rumore.\n\n«Radio Cabriolo», risponde Thomas da Amsterdam. «Frequenza zero.»\n\nNon è uno scherzo. Thomas monta la puntata e ci mette la playlist, quarantasette tracce, tutte quelle ascoltate sul muretto. Valentina scrive i testi: la storia di ogni alba, i dialoghi, le pause. Luca registra la collina, perché è l'unico rimasto vicino: i grilli, il vento, i sassi dello Stirone, il proprio respiro mentre aspetta il sole da solo.\n\nLa prima puntata si chiama «Le 5:07 di Cabriolo». La ascoltano in tre, alla stessa ora, in tre città diverse.\n\n«Funziona?» scrive Luca.\n\n«Funziona quando ci ascolti tu», risponde Valentina.\n\n* * *\n\nLe puntate sono trentuno. L'ultima è del marzo 2024. Nessuno ha mai deciso di smettere; hanno smesso come si smette di scrivere un diario, saltando un giorno, poi un altro, finché l'abitudine diventa un ricordo.\n\nMa la radio non è mai stata chiusa. È lì. Ogni tanto, alle cinque, uno dei tre riascolta una puntata a caso, e per tre minuti e quaranta tutti e tre sono di nuovo sul muretto.\n\nUna radio privata. Per tre persone che hanno scelto di non dimenticare, anche quando hanno smesso di parlarsi tutti i giorni."
    },
    {
      id: "ogni5",
      stat: "malinconia",
      name: "Ogni 5 del mese",
      label: "Finale · Ogni 5 del mese",
      desc: "Uno parte, ma la promessa resta: il 5 di ogni mese, alle 5:07, ovunque siano.",
      scene: { season: "autumn", people: 2, weather: "rain", dawn: [0.1, 0.85] },
      text: "L'ultima sera, prima del volo, Thomas li chiama sotto casa. Non salgono sulla collina. Restano seduti sul marciapiede sotto casa sua, con le mani in tasca.\n\n«Il 5 di ogni mese», dice Thomas. «Alle 5:07. Ovunque siamo.»\n\n«E se non riusciamo?» chiede Luca.\n\n«Lo facciamo lo stesso. Chi può sale, gli altri si collegano. Ma il 5 è sacro.»\n\nIl 5 novembre, alle 5:07, Luca e Valentina sono sul muretto. Il telefono è appoggiato a un sasso, con lo schermo verso il buio. Thomas è ad Amsterdam, nella sua stanza, con le cuffie. Fa partire «Le 5:07», la loro canzone brutta, e da Cabriolo la sentono arrivare a pezzi, con il ritardo della connessione.\n\nValentina sussurra: «Ci sei?»\n\n«Ci sono.»\n\nIl sole sorge a Fidenza alle 7:06. Ad Amsterdam alle 7:44. Lo stesso sole, trentotto minuti dopo.\n\n* * *\n\nLo fanno per ventidue mesi, il 5 di ogni mese, senza eccezioni. Anche a distanza, anche quando fa male, anche quando nessuno dei tre ha niente da dire e restano in silenzio collegati, ad ascoltare il respiro degli altri.\n\nIl ventitreesimo mese salta. Nessuno lo dice. Nessuno chiede scusa. Nessuno rimprovera nessuno.\n\nMa ogni 5, da allora, alle 5:07, Luca guarda l'ora. Ovunque sia. Ancora."
    },
    {
      id: "mondo",
      stat: "segreto",
      secret: true,
      name: "Le 5:00 del mondo",
      label: "Finale segreto · Le 5:00 del mondo",
      desc: "Cinque anni dopo, tre albe in tre città formano un orizzonte solo.",
      scene: { season: "summer", people: 1, weather: "clear", dawn: [0.2, 1] },
      text: "Cinque anni dopo, il 21 giugno 2026, Luca è su un treno regionale che attraversa la Pianura Padana. Thomas è su una barca ad Amsterdam, dove ora vive e lavora, e fa i suoni per i film degli altri. Valentina è su un tetto a Milano, con una coperta sulle spalle. Abita a quaranta minuti di treno da Luca, e si vedono meno di quando Thomas era l'unico lontano.\n\nNessuno l'ha organizzato. Alle cinque del mattino, tutti e tre guardano il cielo.\n\nLuca apre il telefono. C'è una foto di Thomas: l'orizzonte olandese, piatto come la Bassa, arancione e pallido. Poi una di Valentina: il grattacielo Pirelli contro il cielo rosa.\n\nLuca scatta la sua: il finestrino, la nebbia, le colline che si allontanano.\n\nMesse in fila, le tre foto fanno un orizzonte solo. Un orizzonte che va da Fidenza a Milano ad Amsterdam senza interrompersi.\n\n«Vi ricordate quando pensavamo di essere immortali?» scrive Luca.\n\nThomas risponde: «Lo siamo ancora. Solo che adesso lo sappiamo.»\n\nValentina non scrive niente per un minuto. Poi: «Non lo eravamo. Ma per un'estate ci siamo andati vicinissimo.» E una foto: il sole, grande, che esce da un cumulo di nuvole. Il sole di tutte le città.\n\n* * *\n\nAlle cinque di mattina, da qualche parte nel mondo, qualcuno guarda il sole. Se sei stato a Cabriolo, lo guardi insieme a loro.\n\nL'alba non ha confini. Ha solo un orario, e cambia ogni giorno di un minuto."
    }
  ];

  // Torna al dicembre del prologo, qualunque finale si sia visto.
  const coda = {
    id: 6,
    label: "Coda",
    title: "7:51",
    subtitle: "21 dicembre 2026",
    song: "♪ «21 giugno 2021, 06:31» — 2 minuti e 11 secondi",
    scene: { season: "winter", people: 1, weather: "frost", dawn: [0.06, 1] },
    scenes: [
      { type: "narration", text: "Sono le 7:40. Il cielo a est, sopra la nebbia, è diventato del colore di un livido che guarisce. Luca ha le mani gelate e il telefono in mano da due ore." },
      { type: "narration", sfx: "play", text: "Preme play.\n\nIl video trema. Si vede il muretto, tre sagome nere contro un sole troppo grande, l'erba alta. Si sente la musica di Thomas a pezzi, il vento che la porta via, Valentina che ride, la propria voce di diciannove anni che dice «aspetta, aspetta, sto registrando» e sembra la voce di un altro." },
      { type: "narration", text: "Al minuto due, Valentina si avvicina al telefono. Dice qualcosa, piano, guardando dritto nell'obiettivo. Il vento copre tutto.\n\nLuca torna indietro. Riascolta. Alza il volume al massimo. Riascolta ancora.\n\nNon si capisce." },
      { type: "narration", text: "Potrebbe chiederglielo. Ha ancora il suo numero. Potrebbe scriverle adesso: «cosa avevi detto, il 21 giugno, alle 6:33?»\n\nNon lo fa. Capisce, lì sul muretto, che certe frasi non sono fatte per essere sentite. Sono fatte per essere state dette. Non tutto quello che si perde era nostro da tenere." },
      { type: "narration", text: "Alle 7:51 il sole esce dalla nebbia. Lo stesso di quel giugno, più basso, più pallido, più vicino al bordo del mondo. La brina sul muretto comincia a brillare, una pietra alla volta, come quella mattina l'erba." },
      { type: "narration", sfx: "phone", text: "Luca apre la chat del gruppo. Si chiama ancora «Cabriolo 5:07». L'ultimo messaggio è di quattordici mesi fa.\n\nCi trascina dentro il video. Non scrive niente. Lo manda." },
      { type: "narration", text: "Il sole sale. Luca resta seduto nel posto di mezzo, con la pietra fredda a destra e a sinistra.\n\nSotto il video, dopo un minuto, compare una scritta piccola e grigia.\n\nThomas sta scrivendo…\n\nPoi, sotto, un'altra.\n\nValentina sta scrivendo…" }
    ]
  };

  return { prologue, chapters, endings, coda };
})();

/*
 * I fratelli Karamazov: testi.
 *
 * Tutto il testo è scritto per questa pagina: riassunti e rese libere dal romanzo
 * di Dostoevskij, non citazioni di traduzioni pubblicate.
 * Le scene con inv:true sono inventate e la pagina le segnala al lettore.
 *
 * Riga di scena: "testo" (narratore), ["id", "battuta"], {item:"id"}, {bg:"nome"}.
 * Fine scena: next:"id" oppure choice:{q, o:[[etichetta, idScena]], note}.
 */
window.KDATA = (() => {
  const people = {
    fedor: ['Fëdor Pavlovič', '#ff8a75', 'Il padre. Possidente arricchito, buffone e dissoluto. Ha avuto tre figli da due mogli e li ha abbandonati alle cure di altri.'],
    dmitri: ['Dmitrij (Mitja)', '#ffa25c', 'Il primogenito, figlio di Adelaida Ivanovna. Ufficiale in congedo, impulsivo e generoso. Contende al padre sia un’eredità sia Grušen’ka.'],
    ivan: ['Ivan', '#8fc2ff', 'Il secondo figlio, di Sof’ja Ivanovna. Colto e lucido: accetta forse Dio, ma rifiuta il mondo in cui soffrono i bambini.'],
    alesa: ['Alëša', '#ffe39a', 'Aleksej, il terzo figlio, novizio presso lo starec Zosima. Il narratore lo chiama il suo eroe.'],
    zosima: ['Starec Zosima', '#f2f2f2', 'Monaco anziano, guida spirituale di Alëša. Insegna l’amore attivo e la responsabilità di ciascuno verso tutti.'],
    grusenka: ['Grušen’ka', '#ff9ecb', 'Agrafena Aleksandrovna. Sedotta e abbandonata a diciassette anni, vive sotto la protezione del mercante Samsonov.'],
    katerina: ['Katerina Ivanovna', '#ffc2b8', 'Fidanzata di Dmitrij, orgogliosa e capace di sacrificio. Ivan la ama.'],
    smerdjakov: ['Smerdjakov', '#c4cdb2', 'Servitore e cuoco di casa, figlio di Lizaveta Smerdjaščaja. In città si dice che il padre sia Fëdor Pavlovič. Soffre di epilessia.'],
    lise: ['Lise', '#9ee8f2', 'Figlia della signora Chochlakova. Amica d’infanzia di Alëša, all’inizio della storia non può camminare.'],
    chochlakova: ['Sig.ra Chochlakova', '#d9b8f0', 'Vedova benestante, madre di Lise. Parla moltissimo e ascolta poco.'],
    kolja: ['Kolja Krasotkin', '#86efc0', 'Quasi quattordici anni, audace e orgoglioso, si dichiara socialista. Capo riconosciuto dei compagni.'],
    iljusa: ['Iljuša', '#e8d3b0', 'Il figlio di nove anni del capitano Snegirëv. Difende a ogni costo l’onore di suo padre.'],
    snegirev: ['Capitano Snegirëv', '#e0c9a0', 'Ufficiale caduto in miseria. Dmitrij lo ha umiliato trascinandolo per la barba.'],
    rakitin: ['Rakitin', '#b9b3c9', 'Seminarista ambizioso, aspirante giornalista. Si dice amico di Alëša.'],
    diavolo: ['Il visitatore', '#b7e08a', 'Un signore decaduto, in abiti fuori moda, che compare solo a Ivan. È il diavolo, o la sua febbre.'],
    fetjukovic: ['Fetjukovič', '#7fd4e8', 'Celebre avvocato venuto da Pietroburgo per difendere Dmitrij.'],
    procuratore: ['Ippolit Kirillovič', '#f5b895', 'Il sostituto procuratore. Tisico, sente che questo è il processo della sua vita.'],
    inquisitore: ['Il Grande Inquisitore', '#ff8f8f', 'Personaggio del poema di Ivan: un cardinale di quasi novant’anni nella Siviglia del Cinquecento.']
  };

  const items = {
    cipolla: ['La cipolla', 'La fiaba che racconta Grušen’ka: un solo, piccolo gesto buono può bastare, se non lo si vuole tutto per sé.', null],
    lettera: ['La lettera di Dmitrij', 'Scritta da ubriaco in un’osteria due giorni prima del delitto: promette di restituire a Katerina i tremila rubli, a costo di uccidere il padre, appena Ivan sarà partito.', 'L’accusa la chiama il programma del delitto. La difesa: sono parole di un ubriaco disperato.'],
    busta: ['La busta dei tremila', 'Fëdor Pavlovič la preparò per Grušen’ka, legata con un nastro, e la nascose dietro le icone.', 'Dopo il delitto è sul pavimento, strappata e vuota. L’accusa: Dmitrij prese il denaro. La verità del romanzo: lo prese Smerdjakov, che strappò la busta per far pensare a qualcuno che non la conosceva.'],
    pestello: ['Il pestello di ottone', 'Dmitrij lo afferra in casa di Grušen’ka uscendo di corsa. Con esso colpisce il vecchio servo Grigorij, non il padre.', 'L’accusa: è l’arma del delitto. In realtà Fëdor fu ucciso con un altro oggetto.'],
    pistole: ['Le pistole', 'Dmitrij le aveva date in pegno all’impiegato Perchotin per dieci rubli. Le riscatta la notte del delitto: pensa di uccidersi all’alba.', 'La corsa a riscattarle, con le mani insanguinate e un fascio di banconote, mette in allarme Perchotin.'],
    soldi: ['I millecinquecento cuciti nel petto', 'Dei tremila rubli che Katerina gli aveva affidato, Dmitrij ne spese circa metà e cucì il resto in un sacchetto di stoffa appeso al collo.', 'L’accusa non crede al sacchetto: per lei il denaro di quella notte viene dalla busta.'],
    fermacarte: ['Il fermacarte di ghisa', 'Un oggetto pesante dallo scrittoio di Fëdor Pavlovič. Smerdjakov confessa a Ivan di averlo usato.', 'Nessuno in tribunale può provarlo.'],
    pietra: ['La grande pietra', 'La pietra presso cui Iljuša passeggiava con il padre. Lì Alëša parla ai ragazzi dopo il funerale.', null]
  };

  const chapters = [
    ['Prologo', 'Il narratore e la famiglia', 'p1', 'Libro I'],
    ['La cella dello starec', 'Una riunione che degenera', 'c1', 'Libro II'],
    ['Un cuore ardente', 'La confessione di Mitja', 'g1', 'Libro III'],
    ['Dopo il cognac', 'Dio, Balaam e due rivali', 'k1', 'Libro III'],
    ['Lacerazioni', 'Sassi, orgoglio, duecento rubli', 'l1', 'Libro IV'],
    ['Pro e contro', 'La ribellione e l’Inquisitore', 'r1', 'Libro V'],
    ['Il monaco russo', 'L’ultima sera di Zosima', 'z1', 'Libro VI'],
    ['Alëša', 'L’odore, la cipolla, Cana', 'a1', 'Libro VII'],
    ['Mitja', 'La caccia ai tremila rubli', 'm1', 'Libro VIII'],
    ['Mokroe', 'La festa e l’arresto', 'o1', 'Libro VIII'],
    ['L’istruttoria', 'Tre tribolazioni e un sogno', 'i1', 'Libro IX'],
    ['I ragazzi', 'Due mesi dopo', 'b1', 'Libro X'],
    ['Ivan', 'Smerdjakov e il visitatore', 'v1', 'Libro XI'],
    ['Un errore giudiziario', 'Il processo', 't1', 'Libro XII'],
    ['Epilogo', 'La fuga e la pietra', 'e1', 'Epilogo']
  ];

  const S = {};
  const sc = (id, ch, bg, lines, end = {}) => { S[id] = { ch, bg, lines, ...end }; };
  const ask = (q, o, note) => ({ choice: { q, o, note } });

  /* 0. Prologo */
  sc('p1', 0, 'monastero', [
    'Skotoprigon’evsk, una cittadina della provincia russa, nella seconda metà dell’Ottocento. Il narratore, che vi abita, scrive tredici anni dopo i fatti.',
    'Il suo eroe, avverte, è Aleksej Fëdorovič Karamazov, terzo figlio di un possidente del distretto, Fëdor Pavlovič, morto in modo tragico e oscuro.',
    ['fedor', 'Un buffone, sì! Rido di me prima che ridano gli altri. E poi mi offendo, per il gusto di offendermi.'],
    'Dal primo matrimonio, con Adelaida Ivanovna Miusova, nacque Dmitrij. Dal secondo, con Sof’ja Ivanovna, nacquero Ivan e Aleksej.',
    'Il padre si dimenticò di tutti e tre. A raccoglierli furono il servo Grigorij, poi parenti e benefattori.',
    'C’è forse un quarto figlio. Smerdjakov, il cuoco, nacque da Lizaveta, una povera mendicante: in città il padre ha un nome solo.',
    'Ora i fratelli sono di nuovo nella stessa città. Dmitrij accusa il padre di trattenergli l’eredità della madre. E tutti e due vogliono la stessa donna: Grušen’ka.'
  ], { next: 'c1' });

  /* 1. La cella */
  sc('c1', 1, 'cella', [
    'Per comporre la lite, la famiglia si riunisce nella cella dello starec Zosima. Dmitrij è in ritardo.',
    ['zosima', 'Prima di tutto, non vergognatevi tanto di voi stesso: è di lì che viene tutto.'],
    ['fedor', 'Padre santo, mi leggete dentro! Datemi una regola: che devo fare per guadagnare la vita eterna?'],
    ['zosima', 'Non mentire. Soprattutto, non mentire a voi stesso.']
  ], ask('Lo starec si assenta: alcune donne lo attendono fuori.', [['Seguirlo tra la gente', 'c1b'], ['Aspettare Dmitrij nella cella', 'c2']]));

  sc('c1b', 1, 'monastero', [
    'Sul portico, Zosima consola una madre che ha perduto il figlio di quasi tre anni. Si chiamava Aleksej.',
    'Poi riceve la signora Chochlakova e sua figlia Lise, sulla sedia a rotelle.',
    ['chochlakova', 'Soffro di mancanza di fede! E se dopo la tomba ci fosse solo l’erba?'],
    ['zosima', 'Non si può dimostrarlo, ma si può convincersene: con l’esperienza dell’amore attivo.'],
    ['zosima', 'L’amore in azione, rispetto all’amore sognato, è una cosa dura e spaventosa. Vuole fatica e costanza.'],
    ['lise', 'Alëša, perché non venite più a trovarci? Mamma, digli che deve venire!']
  ], { next: 'c2' });

  sc('c2', 1, 'cella', [
    'Nella cella si discute di un articolo di Ivan. Il parente Miusov riferisce una sua tesi: tolta all’uomo la fede nell’immortalità, non resterebbe nulla di immorale, tutto sarebbe permesso.',
    ['zosima', 'Questa questione non è ancora risolta nel vostro cuore, e vi tormenta.'],
    ['ivan', 'Può essere risolta in senso affermativo?'],
    ['zosima', 'Se non può esserlo in un senso, non lo sarà neppure nell’altro. Ma ringraziate di avere un cuore capace di soffrirne.'],
    'Dmitrij arriva. In pochi minuti padre e figlio si accusano davanti a tutti, di denaro e di donne.',
    ['fedor', 'Se non foste mio figlio, vi sfiderei a duello in questo stesso istante!'],
    ['dmitri', 'Perché vive un uomo simile?'],
    'Zosima si alza, si inginocchia davanti a Dmitrij e si inchina fino a toccare terra con la fronte.',
    ['zosima', 'Perdonate, perdonate tutti.'],
    'Dmitrij si copre il volto e fugge. Solo il giorno dopo lo starec spiegherà ad Alëša: si era inchinato alla grande sofferenza che attendeva suo fratello.',
    'Poi manda Alëša fuori: dopo la sua morte dovrà lasciare il monastero e vivere nel mondo, accanto ai fratelli.'
  ], { next: 'g1' });

  /* 2. Confessione */
  sc('g1', 2, 'giardino', [
    'In un giardino vicino alla casa del padre, Dmitrij aspetta nascosto: se Grušen’ka andrà dal vecchio, lo saprà. Vede passare Alëša e lo chiama.',
    ['dmitri', 'La bellezza è una cosa tremenda, fratello. Lì il diavolo lotta con Dio, e il campo di battaglia è il cuore dell’uomo.'],
    ['dmitri', 'Sono un insetto, un insetto sensuale. Eppure, anche in fondo al fango, voglio cantare un inno alla gioia.'],
    'Racconta di Katerina Ivanovna. Il padre di lei, un tenente colonnello, doveva restituire in poche ore quattromilacinquecento rubli di cassa che non aveva più.',
    ['dmitri', 'Lei venne da me, da sola, pronta a pagare il prezzo che volevo. Le diedi un titolo di cinquemila rubli, mi inchinai e le aprii la porta.'],
    'Più tardi Katerina, divenuta ricca, gli offrì di sposarlo. Poi gli affidò tremila rubli da spedire a Mosca. Lui li portò a Mokroe, con Grušen’ka.',
    ['dmitri', 'Un ladro, capisci? Devo renderli, o non potrò mai lasciarla. Va’ da nostro padre e chiedigli tremila rubli.'],
    ['dmitri', 'Lui li ha già pronti, in una busta, per lei. Se lei ci va... non so. Forse lo ucciderò. Forse no.']
  ], { next: 'k1' });

  /* 3. Cognac */
  sc('k1', 3, 'casa', [
    'In casa Karamazov si beve il cognac. Il servo Grigorij ha raccontato di un soldato che preferì il martirio all’abiura.',
    ['smerdjakov', 'Io dico che rinnegare non sarebbe peccato. Nell’istante stesso in cui lo penso, sono già scomunicato: e allora di che cosa rinnego?'],
    ['fedor', 'L’asina di Balaam si è messa a parlare! Lo senti, Ivan? Fa tutto questo per te.'],
    'Allontanati i servi, il padre interroga i figli.',
    ['fedor', 'Ivan, c’è Dio?'],
    ['ivan', 'No, non c’è.'],
    ['fedor', 'Alëška, c’è Dio?'],
    ['alesa', 'C’è.'],
    ['fedor', 'E l’immortalità, Ivan? Una piccolissima?'],
    ['ivan', 'Nemmeno quella.'],
    ['alesa', 'L’immortalità c’è. E in Dio c’è l’immortalità.'],
    'Irrompe Dmitrij, convinto che Grušen’ka sia in casa. Getta a terra il padre, lo colpisce e minaccia di tornare a ucciderlo.'
  ], ask('La sera non è finita.', [['Cena in cucina (pagina mai scritta)', 'x1'], ['Andare da Katerina Ivanovna', 'k2']]));

  sc('x1', 3, 'casa', [
    'In cucina Marfa Ignat’evna mette via i bicchieri. Grigorij si fascia le nocche e non vuole parlarne.',
    '«Ha alzato le mani su suo padre», dice lei. «E su di me», dice lui, che pure li ha portati in braccio tutti.',
    'Smerdjakov, seduto accanto alla stufa, pulisce le sue scarpe fino a farle brillare.',
    ['smerdjakov', 'Il signorino Ivan Fëdorovič è molto intelligente. Con un uomo intelligente è un piacere anche solo discorrere.'],
    'Grigorij lo guarda a lungo, poi va a controllare il cancello.'
  ], { inv: true, next: 'k2' });

  sc('k2', 3, 'casa', [
    {bg: 'trattoria'},
    'Da Katerina Ivanovna, Alëša trova una sorpresa: dietro la tenda c’è Grušen’ka.',
    ['katerina', 'È un angelo! Mi ha promesso di tornare al suo antico ufficiale e di lasciare libero Dmitrij. Lasciate che le baci la mano.'],
    ['grusenka', 'Che dolce signorina. Anch’io dovrei baciare la vostra... ma sapete? Non la bacerò.'],
    'Katerina, umiliata, la caccia di casa. Alëša torna al monastero con in tasca una lettera rosa, consegnata di nascosto.',
    ['lise', 'Vi scrivo e muoio di vergogna: vi amo. Quando avremo l’età ci sposeremo. Se ridete, vi detesterò per sempre.'],
    'Alëša legge, ride piano, felice, e prega per tutti prima di addormentarsi.'
  ], { next: 'l1' });

  /* 4. Lacerazioni */
  sc('l1', 4, 'strada', [
    'Il giorno dopo, al monastero, il padre Ferapont, grande digiunatore e nemico degli starcy, racconta a un monaco di passaggio di vedere diavoli dappertutto.',
    'Per strada, sei scolari tirano sassi a un ragazzino pallido, che risponde da solo.',
    ['alesa', 'In sei contro uno! Lo ammazzerete.'],
    'I ragazzi dicono che è stato lui a cominciare, e che ha ferito Krasotkin con un temperino. Alëša gli si avvicina.',
    ['iljusa', 'Monaco in pantaloni! Lasciami stare!'],
    'Il bambino gli morde un dito fino all’osso.',
    ['alesa', 'Ecco fatto. Ora però ditemi: che cosa vi ho fatto, io?'],
    'Iljuša scoppia in pianto e scappa. Alëša capirà più tardi: quel morso era per un Karamazov.'
  ], { next: 'l2' });

  sc('l2', 4, 'casa', [
    'In salotto dalla signora Chochlakova, Katerina dichiara che resterà fedele a Dmitrij anche se lui non la vorrà più.',
    ['ivan', 'Voi amate la vostra fedeltà e il suo disprezzo. Io parto domani per Mosca. Non vi tenderò più la mano: soffro troppo per perdonarvi adesso.'],
    'Rimasta sola con Alëša, Katerina racconta: Dmitrij, in un’osteria, ha afferrato per la barba il capitano Snegirëv e lo ha trascinato in strada.',
    'Il figlio del capitano, Iljuša, era lì e implorava per il padre.',
    ['katerina', 'Portategli duecento rubli da parte mia. Non come risarcimento: come aiuto di una sorella.']
  ], { next: 'l3' });

  sc('l3', 4, 'izba', [
    'Una stanza povera: la moglie malata di mente, la figlia Nina con le gambe inferme, la figlia Varvara, e Iljuša febbricitante dietro una tenda.',
    ['snegirev', 'Capitano Snegirëv, signore. O meglio: capitano Slovoersov, da quando dico «signor sì» a tutti.'],
    'Fuori, all’aria aperta, il capitano racconta che il figlio gli ha chiesto: «Papà, non fare pace con lui. Quando sarò grande lo sfiderò».',
    ['alesa', 'Katerina Ivanovna vi manda duecento rubli. È offesa anche lei dallo stesso uomo.'],
    ['snegirev', 'Duecento! Il dottore, la partenza, un cavallo... Dio mio, si può ricominciare!'],
  ], ask('Il capitano stringe le banconote. Che cosa teme Alëša?', [['La gioia troppo grande', 'l4'], ['L’orgoglio ferito', 'l4']], 'Nel romanzo sono vere entrambe le cose, una dopo l’altra.'));

  sc('l4', 4, 'strada', [
    'All’improvviso il capitano accartoccia le banconote, le getta nella sabbia e le calpesta col tacco.',
    ['snegirev', 'Dite a chi vi manda che lo straccio di spugna non vende il suo onore! Che cosa direi a mio figlio, se li prendessi?'],
    'Corre via in lacrime. Alëša raccoglie le banconote, sgualcite ma intere, e le riporta indietro.',
    ['alesa', 'Domani li accetterà. Doveva prima calpestarli, per poter credere di essere ancora un uomo libero.'],
    'Così sarà: nei mesi seguenti l’aiuto di Katerina verrà accettato.'
  ], { next: 'r1' });

  /* 5. Pro e contro */
  sc('r1', 5, 'giardino', [
    'Alëša va da Lise e le dice che sì, la sposerà. Poi cerca Dmitrij nel giardino e trova invece Smerdjakov, con la chitarra.',
    'Ivan è nella trattoria «La città capitale», dietro un paravento. È la prima volta che i due fratelli si parlano davvero.',
    {bg: 'trattoria'},
    ['ivan', 'Ho ventitré anni e voglio vivere. Amo le foglioline vischiose di primavera, anche contro la logica.'],
    ['ivan', 'Non è Dio che non accetto, Alëša. È il suo mondo.'],
    'Ivan colleziona casi presi dai giornali e dalle cronache: una bambina di cinque anni chiusa di notte al gelo, che si batte il petto col piccolo pugno; un generale che fa sbranare dai cani un bambino davanti alla madre.',
    ['ivan', 'Se l’armonia eterna si paga con una sola lacrima di quella bambina, il prezzo è troppo alto. Rispettosamente, restituisco il biglietto.'],
    ['alesa', 'Questa è ribellione.'],
    ['alesa', 'Ma c’è chi può perdonare tutto, perché ha dato il suo sangue innocente per tutti.'],
    ['ivan', 'Lo aspettavo. Ho composto un poema. Lo vuoi sentire?']
  ], { next: 'r2' });

  sc('r2', 5, 'siviglia', [
    ['ivan', 'Siviglia, sedicesimo secolo. Il giorno prima, il Grande Inquisitore ha bruciato quasi cento eretici. Cristo torna, in silenzio, e tutti lo riconoscono.'],
    ['ivan', 'Sui gradini della cattedrale ridà la vita a una bambina. Il vecchio cardinale lo vede, e lo fa arrestare.'],
    ['inquisitore', 'Sei tu? Non rispondere. Perché sei venuto a disturbarci? Domani ti brucerò.'],
    ['inquisitore', 'Nel deserto rifiutasti il pane, il miracolo, il potere. Volevi un amore libero. Ma per l’uomo non c’è peso più insopportabile della libertà.'],
    ['inquisitore', 'Noi abbiamo corretto la tua opera. L’abbiamo fondata sul miracolo, sul mistero, sull’autorità. E gli uomini sono lieti di essere di nuovo un gregge.'],
    'Il prigioniero ha ascoltato senza dire una parola. Si avvicina e bacia piano il vecchio sulle labbra esangui.',
    ['inquisitore', 'Vattene, e non venire più. Mai più.'],
    ['ivan', 'Il bacio gli brucia nel cuore. Ma il vecchio rimane nella sua idea.']
  ], ask('Che cosa risponderesti tu a Ivan?', [['Con un argomento', 'r3'], ['Con un gesto, senza parole', 'r3'], ['Non so rispondere', 'r3']], 'La tua risposta finisce nel taccuino. Nel romanzo, Alëša sceglie il gesto.'));

  sc('r3', 5, 'trattoria', [
    ['alesa', 'Il tuo poema è una lode di Gesù, non un biasimo!'],
    'Poi Alëša si alza e, senza parlare, bacia il fratello sulle labbra.',
    ['ivan', 'Plagio letterario! Lo hai rubato al mio poema. Grazie, comunque.'],
    'I due si separano. A casa, sul cancello, Smerdjakov aspetta Ivan.',
    ['smerdjakov', 'Dovreste andare a Čermašnja, a trattare quel legname per il padrone. Domani potrei avere un attacco, un lungo attacco. E Dmitrij Fëdorovič conosce i segnali per farsi aprire.'],
    'Ivan capisce a metà, o non vuole capire. L’indomani parte, e all’ultimo momento prosegue per Mosca.',
    ['smerdjakov', 'È proprio vero quel che dicono: con un uomo intelligente è interessante anche solo parlare.']
  ], { next: 'z1' });

  /* 6. Il monaco russo */
  sc('z1', 6, 'cella', [
    'L’ultima sera, lo starec riunisce gli amici. Alëša annoterà i suoi ricordi.',
    ['zosima', 'Avevo un fratello, Markel. A diciassette anni si ammalò di tisi, e diventò un altro.'],
    ['zosima', 'Diceva: la vita è un paradiso, ma non vogliamo accorgercene. E ancora: ognuno è colpevole davanti a tutti, per tutto. Chiedeva perdono perfino agli uccelli.']
  ], ask('Lo starec ha ancora forza per un ricordo.', [['Il visitatore misterioso', 'z2'], ['I suoi ultimi insegnamenti', 'z3']]));

  sc('z2', 6, 'cella', [
    ['zosima', 'Da giovane, lasciato l’esercito dopo aver rinunciato a un duello, ricevetti un uomo stimato da tutta la città.'],
    ['zosima', 'Per molte sere mi parlò del paradiso. Infine confessò: quattordici anni prima aveva ucciso una donna, e un altro era stato accusato.'],
    ['zosima', 'Confessò in pubblico. Non gli credettero: lo dissero malato. Morì poco dopo, in pace.']
  ], { next: 'z3' });

  sc('z3', 6, 'cella', [
    ['zosima', 'Ricordati che non puoi essere giudice di nessuno.'],
    ['zosima', 'Bacia la terra e amala senza stancarti. Bagnala con le lacrime della tua gioia.'],
    'Poi si lascia scivolare dalla poltrona sulle ginocchia, si china col volto a terra, allarga le braccia e, pregando e baciando il suolo, rende l’anima.'
  ], { next: 'a1' });

  /* 7. Alëša */
  sc('a1', 7, 'cella', [
    'In città si aspetta un miracolo. Il corpo di un santo, molti ne sono certi, non si corrompe.',
    'Invece nel pomeriggio stesso l’odore di decomposizione non si può più nascondere.',
    'Alcuni monaci parlano di giudizio di Dio. Il padre Ferapont irrompe nella cella per scacciare i diavoli.',
    'Alëša non pretendeva prodigi: voleva giustizia per l’uomo che amava. E gli pare che gli sia negata.',
    ['rakitin', 'Ti ribelli perché al tuo vecchio non hanno dato la promozione? Vieni, so io dove portarti.']
  ], { next: 'a2' });

  sc('a2', 7, 'trattoria', [
    'Rakitin lo conduce da Grušen’ka: per questo lei gli ha promesso venticinque rubli.',
    'Grušen’ka gli siede sulle ginocchia per scherzo. Quando sa che lo starec è morto, si fa il segno della croce e si alza.',
    ['alesa', 'Venivo a cercare un’anima cattiva, e ho trovato una sorella sincera.'],
    ['grusenka', 'Ascolta una fiaba. C’era una donna cattiva, cattiva, che morì e finì nel lago di fuoco. Il suo angelo custode ricordò una sola buona azione: aveva dato a una mendicante una cipollina.'],
    ['grusenka', 'Dio disse: porgile quella cipollina e tirala fuori. Stava già uscendo, quando altri dannati si aggrapparono a lei.'],
    ['grusenka', '«È la mia cipolla, non la vostra!», e scalciava. Appena lo disse, la cipolla si spezzò.'],
    {item: 'cipolla'},
    ['grusenka', 'Tu oggi mi hai dato una cipollina. La prima che qualcuno mi dia.'],
    'Quella notte arriva il messaggio atteso da cinque anni: il suo ufficiale polacco è a Mokroe. Grušen’ka parte.'
  ], { next: 'a3' });

  sc('a3', 7, 'cella', [
    'Tornato presso la bara, mentre padre Paisij legge il Vangelo delle nozze di Cana, Alëša si addormenta in ginocchio.',
    {bg: 'mokroe'},
    ['zosima', 'Anche tu sei invitato, mio caro. Perché ti nascondi? Ho dato una cipollina, ed eccomi qui.'],
    ['zosima', 'Comincia, mio mite ragazzo, comincia la tua opera.'],
    {bg: 'giardino'},
    'Alëša esce nella notte stellata, si getta sulla terra e la bacia piangendo, senza saper spiegare perché.',
    'Era caduto ragazzo debole, si rialzò lottatore deciso per tutta la vita.',
    ['alesa', 'Qualcuno ha visitato la mia anima, in quell’ora.']
  ], ask('Prima che l’alba arrivi.', [['Il quaderno di Alëša (pagina mai scritta)', 'x2'], ['Seguire Mitja', 'm1']]));

  sc('x2', 7, 'cella', [
    'Alëša apre il quaderno in cui vuole raccogliere le parole dello starec. La prima riga la cancella due volte.',
    '«Oggi ho avuto vergogna di lui», scrive, «come se mi avesse mancato di parola. Non mi aveva promesso nulla.»',
    'Più sotto: «Domani cercare Mitja. Non rimandare. Ho rimandato già una volta».',
    'La candela è quasi finita. Fuori, sulla strada, passa al galoppo una carrozza.'
  ], { inv: true, next: 'm1' });

  /* 8. Mitja */
  sc('m1', 8, 'strada', [
    'Intanto, da due giorni, Dmitrij corre in cerca di tremila rubli. Grušen’ka non deve trovarlo ladro, se sceglierà lui.',
    'Il vecchio mercante Samsonov, protettore di lei, lo ascolta e per beffa lo manda da un certo Gorstkin, detto Ljagavyj, che compra boschi.',
    'Per pagarsi il viaggio Dmitrij vende l’orologio. Trova Gorstkin ubriaco fradicio, lo veglia, rischia di soffocare per le esalazioni della stufa. Non ottiene nulla.',
    ['chochlakova', 'Tremila? Vi darò molto di più: le miniere d’oro! Partite subito per la Siberia!'],
    ['dmitri', 'Signora, i tremila, adesso!'],
    ['chochlakova', 'Denaro? Io non ho un soldo.'],
    'A casa di Grušen’ka lei non c’è. Dmitrij afferra da un mortaio un pestello di ottone e corre fuori.',
    {item: 'pestello'}
  ], { next: 'm2' });

  sc('m2', 8, 'notte', [
    'Scavalca la recinzione del giardino paterno. La finestra è illuminata. Dmitrij batte il segnale convenuto.',
    ['fedor', 'Grušen’ka, sei tu? Angelo mio, dove sei? Ho un regalino per te.'],
    'Il padre si sporge. Un’ondata di disgusto sale in Dmitrij, che estrae il pestello.',
    'Più tardi dirà che in quel momento Dio vegliò su di lui. Si volta e fugge.',
    'Il vecchio Grigorij, uscito nella notte, lo afferra sulla recinzione: «Parricida!». Dmitrij lo colpisce alla testa, torna giù, cerca di fermargli il sangue col fazzoletto, e scappa.',
    {item: 'busta'},
    'Il lettore non vede che cosa accade dopo nella casa. Il romanzo tace, e lascia lì una riga di puntini.'
  ], ask('Il silenzio di quella notte.', [['La finestra di Fenja (pagina mai scritta)', 'x3'], ['Seguire Mitja', 'm3']]));

  sc('x3', 8, 'notte', [
    'Fenja, la domestica di Grušen’ka, non riesce a dormire. Ha visto il signor ufficiale prendere il pestello.',
    '«Dovevo gridare», pensa. Poi: «E che cosa avrebbe fatto, se avessi gridato?».',
    'La nonna russa piano sulla panca. Fenja mette il paletto, lo toglie, lo rimette.',
    'Quando bussano, riconosce il passo prima della voce.'
  ], { inv: true, next: 'm3' });

  sc('m3', 8, 'strada', [
    'Da Fenja viene a sapere che Grušen’ka è partita per Mokroe, dal suo antico ufficiale.',
    'Con le mani e il viso sporchi di sangue e un fascio di biglietti da cento, Dmitrij si presenta dall’impiegato Perchotin e riscatta le pistole.',
    {item: 'pistole'},
    ['dmitri', 'Voglio vederla un’ultima volta, farmi da parte, e all’alba sarà tutto finito.'],
    'Compra champagne e dolciumi a casse, ordina una trojka e parte nella notte.'
  ], { next: 'o1' });

  /* 9. Mokroe */
  sc('o1', 9, 'mokroe', [
    'Alla locanda, Grušen’ka siede con l’ufficiale polacco, un suo compagno e il possidente Maksimov.',
    'L’uomo sognato per cinque anni è diventato un signore meschino e interessato. Si gioca a carte: i polacchi barano.',
    'Dmitrij offre al polacco tremila rubli perché sparisca, parte subito e parte dopo. L’altro rifiuta soltanto perché non li avrebbe tutti in mano.',
    ['grusenka', 'Cinque anni ho pianto per chi? Per questo? Cantate, voglio ballare!'],
    ['grusenka', 'Amo te, Mitja. Portami lontano, lontano. Ma non rubare più e non uccidere nessuno.'],
    ['dmitri', 'Il vecchio Grigorij... se è morto, non c’è più niente per me. Dio, fa’ che viva!']
  ], { next: 'o2' });

  sc('o2', 9, 'mokroe', [
    'All’alba entrano il capo della polizia, il sostituto procuratore e il giovane giudice istruttore.',
    'Dmitrij Fëdorovič, siete accusato dell’uccisione di vostro padre, avvenuta questa notte.',
    ['dmitri', 'Non sono colpevole! Di quel sangue non sono colpevole. Lo ucciderei, volevo, ma non l’ho fatto.'],
    ['grusenka', 'Sono io la colpevole! L’ho spinto io. Giudicateci insieme!']
  ], { next: 'i1' });

  /* 10. Istruttoria */
  sc('i1', 10, 'tribunale', [
    'Interrogato per ore, Dmitrij apprende che Grigorij è vivo, e quasi ride di gioia.',
    'Ma Grigorij afferma di aver visto aperta la porta che dalla casa dà sul giardino. Dmitrij sa che era chiusa. Il vecchio si sbaglia, in perfetta buona fede.',
    ['procuratore', 'La porta aperta, il pestello, il sangue, il denaro. Ieri non avevate un rublo. Da dove viene quel denaro?'],
    'Lo spogliano. La vergogna più grande, per lui, non è il sospetto di aver ucciso.',
    ['dmitri', 'Erano suoi, di Katerina. Metà li spesi, metà li ho tenuti cuciti sul petto un mese. Ogni giorno potevo renderli e ogni giorno ero un ladro.'],
    {item: 'soldi'},
    ['procuratore', 'E la stoffa del sacchetto? L’avete gettata via, dite. Dove?']
  ], ask('Dmitrij deve decidere come difendersi. E tu, che peso daresti alla sua parola?', [['Gli credo', 'i2'], ['Gli indizi sono troppi', 'i2']], 'La storia va avanti allo stesso modo: i magistrati non gli credono.'));

  sc('i2', 10, 'steppa', [
    'Stremato, Dmitrij si addormenta su una cassa. Sogna di viaggiare nella steppa, in un carro, sotto la prima neve.',
    'Un villaggio bruciato. Donne magre in fila lungo la strada. Una tiene un bambino che piange, con le manine livide di freddo.',
    ['dmitri', 'Perché piange il piccolo? Perché non lo coprono? Perché sono poveri? Perché non cantano canzoni di gioia?'],
    'Si sveglia, e trova che qualcuno gli ha messo un cuscino sotto il capo. Ringrazia con le lacrime.',
    ['dmitri', 'Accetto il tormento dell’accusa. Volevo ucciderlo, e voglio purificarmi. Ma del sangue di mio padre non sono colpevole.']
  ], { next: 'b1' });

  /* 11. I ragazzi */
  sc('b1', 11, 'strada', [
    'Primi di novembre, gelo. Il processo si avvicina. Iljuša è gravemente malato, e Alëša ha riportato al suo letto i compagni.',
    'Manca soltanto Kolja Krasotkin, quello che una volta, per scommessa, si distese tra le rotaie mentre il treno gli passava sopra.',
    ['kolja', 'Dio è un’ipotesi, Karamazov. Non dico che non serva, per l’ordine del mondo.'],
    ['alesa', 'E tutto questo lo avete pensato voi, o lo avete letto?'],
    'Kolja arrossisce. Ha tanta paura di apparire ridicolo, e Alëša glielo dice con dolcezza.',
    'Iljuša non si perdona una cosa: istigato da Smerdjakov, aveva dato a un cane, Žučka, un boccone di pane con dentro uno spillo.'
  ], { next: 'b2' });

  sc('b2', 11, 'izba', [
    'Kolja entra fischiando al suo cane, Perezvon.',
    ['kolja', 'Perezvon, su! Fa’ il morto. E adesso guardalo bene, vecchio mio.'],
    ['iljusa', 'Žučka! Papà, è Žučka!'],
    'È proprio lui, guercio da un occhio, vivo. Kolja lo ha cercato e addestrato in segreto per settimane, per fare il colpo più grande.',
    'Il dottore venuto da Mosca scuote la testa.',
    ['iljusa', 'Papà, quando sarò morto, prenditi un bravo bambino, un altro. Il migliore di tutti. Chiamalo Iljuša e voglilo bene al posto mio.']
  ], ask('Uscendo dalla casa del capitano.', [['Due passi con Kolja (pagina mai scritta)', 'x4'], ['Andare da Ivan', 'v1']]));

  sc('x4', 11, 'strada', [
    'La neve scricchiola. Kolja cammina avanti, poi aspetta.',
    ['kolja', 'Se l’avessi portato subito, il cane, avrebbe avuto due settimane in più di contentezza. Le ho tenute per me, per fare bella figura.'],
    ['alesa', 'Sì. E adesso lo sapete, e non lo farete un’altra volta.'],
    ['kolja', 'Non mi dite che non è vero?'],
    ['alesa', 'Non vi dico bugie per consolarvi. Domani tornate: questo si può ancora fare.']
  ], { inv: true, next: 'v1' });

  /* 12. Ivan */
  sc('v1', 12, 'ospedale', [
    'In prigione Dmitrij parla ad Alëša con una forza nuova.',
    ['dmitri', 'Dalle miniere, da sottoterra, canteremo un inno a Dio. È per il «piccolo» che andrò: perché tutti siamo colpevoli per tutti.'],
    ['dmitri', 'Ivan mi propone la fuga in America con Grušen’ka. Sarebbe scappare dalla mia croce. Che devo fare?'],
    'Lise, che ha rotto il fidanzamento, confessa ad Alëša fantasie crudeli e un desiderio di disordine, e gli affida un biglietto per Ivan.',
    ['lise', 'Voglio che qualcuno mi faccia a pezzi. Voglio dar fuoco alla casa. Salvatemi, o lo farò davvero.'],
    ['alesa', 'Non sei stato tu a uccidere, Ivan. Dio mi ha mandato a dirtelo: non tu.']
  ], { next: 'v2' });

  sc('v2', 12, 'izba', [
    'Ivan ha già fatto due visite a Smerdjakov, malato. Ora va per la terza.',
    ['smerdjakov', 'Di che avete paura? Non c’è nessuno che sappia. Siete voi il principale assassino: io sono stato solo il vostro aiutante.'],
    ['smerdjakov', 'La crisi era finta. Dmitrij Fëdorovič non è mai entrato. Mi sono fatto aprire dal padrone e l’ho colpito con quel fermacarte di ghisa.'],
    {item: 'fermacarte'},
    'Si sfila da una calza un pacco: i tremila rubli.',
    ['smerdjakov', 'Me l’avete insegnato voi: se non c’è un Dio eterno, non c’è virtù, e tutto è permesso.'],
    ['ivan', 'Domani lo dirai in tribunale. Andremo insieme.'],
    ['smerdjakov', 'Non ci andrete. Siete troppo orgoglioso.']
  ], { next: 'v3' });

  sc('v3', 12, 'stanza', [
    'A casa, sul divano di fronte, siede un signore non più giovane, con la giacca ben tagliata ma lisa.',
    ['diavolo', 'Scusa se disturbo. Ero un angelo, dicono. Ora sono un parassita di buona compagnia.'],
    ['ivan', 'Sei la mia malattia. Un’allucinazione. Dici le mie sciocchezze peggiori!'],
    ['diavolo', 'Adoro il realismo terrestre. Il mio sogno è incarnarmi in una mercantessa di sette pud e andare a messa a mettere candele.'],
    ['diavolo', 'Senza di me non succederebbe nulla. Sarebbe un eterno osanna: santo, ma un tantino noioso.'],
    ['diavolo', 'Conosci la storia del filosofo che non credeva all’aldilà? Fu condannato a camminare un quadrilione di chilometri. Si sdraiò per mille anni, poi si alzò e andò.'],
    'Ivan gli scaglia contro il bicchiere di tè. Qualcuno batte alla finestra.',
    ['alesa', 'Apri! Smerdjakov si è impiccato un’ora fa.'],
    'Ha lasciato un biglietto: si toglie la vita di sua volontà, perché non se ne incolpi nessuno. Del delitto, nemmeno una parola.'
  ], { next: 't1' });

  /* 13. Processo */
  sc('t1', 13, 'tribunale', [
    'Il processo richiama gente da tutta la Russia. Le signore tifano per l’imputato, i giurati sono impiegati, mercanti e contadini.',
    'Grigorij ripete che la porta era aperta. Rakitin fa il pensatore progressista: Fetjukovič gli fa ammettere i venticinque rubli presi da Grušen’ka.',
    'Tre medici litigano. Entrando, dove avrebbe dovuto guardare un uomo sano di mente? Verso le signore, verso i difensori, o dritto davanti a sé.',
    'Il vecchio dottor Herzenstube ricorda di quando regalò una libbra di noci al piccolo Mitja, che nessuno curava. Ventitré anni dopo, Mitja se ne ricordava ancora.'
  ], ask('Chi vuoi ascoltare?', [['Grušen’ka', 't2'], ['Katerina Ivanovna', 't3']]));

  sc('t2', 13, 'tribunale', [
    ['grusenka', 'Se dice che non ha ucciso, è così. Mitja non è capace di mentire contro la sua coscienza.'],
    ['grusenka', 'E quella là è la causa di tutto.'],
    'Il pubblico mormora. Nel dire odio, Grušen’ka danneggia chi voleva salvare.'
  ], { next: 't3' });

  sc('t3', 13, 'tribunale', [
    'Katerina racconta ciò che aveva giurato di tacere: i cinquemila rubli, l’inchino. Si espone alla vergogna per mostrare la nobiltà di Dmitrij.',
    'Poi si presenta Ivan, pallidissimo. Depone sul banco il pacco dei tremila.',
    ['ivan', 'Li ho avuti ieri da Smerdjakov, l’assassino. Ha ucciso lui, e io gliel’ho insegnato.'],
    'Comincia a delirare, parla di un testimone con la coda, e viene portato via a forza.',
    ['katerina', 'È la febbre! È venuto a salvare il fratello perdendo sé stesso. Guardate invece questa lettera: l’ha ucciso quel mostro!'],
    {item: 'lettera'},
    'È la lettera dell’osteria. Per salvare Ivan, Katerina perde Dmitrij.'
  ], { next: 't4' });

  sc('t4', 13, 'tribunale', [
    ['procuratore', 'Guardate i Karamazov: capaci di contemplare insieme due abissi, quello degli ideali più alti e quello della più bassa abiezione.'],
    ['procuratore', 'Come una trojka lanciata, la Russia corre. Non assolvete il parricidio, o gli altri popoli le sbarreranno la strada.'],
    ['fetjukovic', 'La psicologia, signori, è un bastone a due capi. Nessuno ha visto il denaro nella busta uscire con lui. Forse non c’è stata rapina. E dunque nemmeno delitto, da parte sua.'],
    ['fetjukovic', 'E se avesse ucciso, un padre così sarebbe ancora un padre? Il titolo va meritato.'],
    ['dmitri', 'Non ho ucciso mio padre. Risparmiatemi, non privatemi del mio Dio.'],
    'La giuria si ritira. Tutti attendono l’assoluzione.',
    'Colpevole, su ogni punto, senza nemmeno la raccomandazione di clemenza. I contadini hanno tenuto duro. La pena: vent’anni di lavori forzati.'
  ], { next: 'e1' });

  /* 14. Epilogo */
  sc('e1', 14, 'ospedale', [
    'Cinque giorni dopo. Dmitrij, ammalato di febbre nervosa, è piantonato all’ospedale. Ivan giace privo di sensi in casa di Katerina.',
    'Alëša approva il piano di fuga preparato da Ivan: un innocente non è obbligato a una croce così pesante, se non ne ha la forza.',
    'Katerina entra, esitante.',
    ['katerina', 'Tu ami un’altra e io un altro, eppure ti amerò per sempre, e tu amerai me. Lo sapevi?'],
    'Arriva Grušen’ka. Katerina le chiede perdono.',
    ['grusenka', 'Siamo cattive, mia cara, tu e io. Come possiamo perdonare? Salvalo, e pregherò per te tutta la vita.'],
    'Il romanzo non dice se la fuga riuscirà.'
  ], { next: 'e2' });

  sc('e2', 14, 'pietra', [
    'Il funerale di Iljuša. La piccola bara, i fiori, il padre che non vuole dare il suo bambino alla terra.',
    'Il capitano voleva seppellirlo presso la grande pietra. Lì, dopo, si fermano Alëša e una dozzina di ragazzi.',
    {item: 'pietra'},
    ['alesa', 'Non dimentichiamo mai quanto siamo stati buoni qui, uniti da un sentimento buono.'],
    ['alesa', 'Un solo bel ricordo, portato dall’infanzia, può forse un giorno salvare un uomo.'],
    ['kolja', 'Karamazov, è vero ciò che dice la religione? Che risorgeremo e ci rivedremo tutti, anche Iljuša?'],
    ['alesa', 'Risorgeremo senz’altro, ci rivedremo, e ci racconteremo con gioia tutto quello che è stato.'],
    ['kolja', 'Urrà per Karamazov!']
  ], ask('Fine del romanzo.', [['Un anno dopo, alla pietra (pagina mai scritta)', 'x5'], ['Chiudere il libro', 'fine']], 'Dostoevskij pensava a un seguito con Alëša adulto, ma morì pochi mesi dopo la pubblicazione.'));

  sc('x5', 14, 'pietra', [
    'Questa pagina non è il seguito di Dostoevskij, che non esiste. È soltanto un saluto.',
    'Un anno dopo. Tornano in nove. Tre hanno cambiato scuola, uno si è giustificato per iscritto.',
    ['kolja', 'Nove su dodici. Non è male, per della gente che aveva giurato per sempre.'],
    'Il capitano arriva ultimo, con una crosta di pane. La sbriciola sulla pietra per i passeri, come il suo bambino gli aveva chiesto.',
    ['alesa', 'Raccontatemi di lui. Ciascuno una cosa che gli altri non sanno.'],
    'Cominciano piano. Poi parlano tutti insieme.'
  ], { inv: true, next: 'fine' });

  const quiz = [
    ['Chi racconta la storia?', ['Alëša, da vecchio', 'Un narratore che abita nella cittadina', 'Ivan, nel suo diario'], 1, 'Un narratore anonimo del posto, che scrive tredici anni dopo.'],
    ['Davanti a chi si inchina fino a terra lo starec Zosima?', ['Fëdor Pavlovič', 'Ivan', 'Dmitrij'], 2, 'È l’inchino alla sofferenza che attende Mitja.'],
    ['Che cosa fa il prigioniero alla fine del poema di Ivan?', ['Confuta l’Inquisitore', 'Lo bacia sulle labbra', 'Scompare in un lampo'], 1, 'Risponde soltanto con un bacio.'],
    ['Quanti rubli porta Alëša al capitano Snegirëv?', ['Duecento, da parte di Katerina', 'Duemila, da parte di Dmitrij', 'Tremila, dalla busta'], 0, 'Il capitano li calpesta; in seguito l’aiuto sarà accettato.'],
    ['Con che cosa viene colpito Fëdor Pavlovič?', ['Col pestello di ottone', 'Con un fermacarte di ghisa', 'Con una pistola'], 1, 'Il pestello ferisce Grigorij, non il padre.'],
    ['Quando Mitja sogna il «piccolo» che piange?', ['Durante l’istruttoria a Mokroe', 'In Siberia', 'La notte prima del processo'], 0, 'Si addormenta stremato dopo l’interrogatorio.'],
    ['Chi è Perezvon?', ['Il cavallo della trojka', 'Il cane di Kolja, cioè Žučka', 'Un compagno di scuola'], 1, 'È il cane che Iljuša credeva di avere ucciso.'],
    ['Che cosa dice il biglietto di Smerdjakov?', ['Confessa il delitto', 'Accusa Ivan', 'Che nessuno va incolpato della sua morte'], 2, 'Del delitto non dice nulla, e la sua confessione resta senza prova.'],
    ['Qual è il verdetto?', ['Assoluzione', 'Colpevole, senza attenuanti', 'Infermità mentale'], 1, 'Vent’anni di lavori forzati.']
  ];

  return { people, items, chapters, scenes: S, quiz };
})();

# Mezzacqua (titolo provvisorio): il progetto in una pagina

**È un gioco originale.** Prende dal genere solo l'idea larga: vita calma in un posto piccolo. Nome, luogo, premessa, abitanti, sagome, colori, interfaccia, oggetti, dialoghi, suoni e musica sono nuovi.

## Premessa
Un paesino su una laguna salata. L'ultima custode della chiusa, Nives, se n'è andata una notte di diciannove anni fa e da allora l'acqua è ferma a metà: nessuno protesta, nessuno ha quello che gli serve. Arrivi tu, nuovo custode, con la barca della posta.

## L'idea al centro: l'acqua la decidi tu
C'è una ruota. Ogni giorno suonano quattro campane (alba, mezzogiorno, vespro, notte) e puoi cambiare l'acqua quando vuoi, da dove vuoi: acqua **bassa**, **mezza** o **alta**. L'acqua sale e scende davvero e cambia il paese.
- **Bassa**: affiora il fondale. Si cammina dove prima si navigava, si trovano legno, vetro, relitti.
- **Mezza**: canneti e barene vivono, uccelli ovunque.
- **Alta**: la barca passa sopra gli argini e arriva dove a piedi non si arriva mai.

Ogni abitante vorrebbe un'acqua diversa, e non si può accontentare tutti insieme. Nessuno ti punisce: si arrangiano, e te lo dicono.

## Un giorno, 7-8 minuti
Leggi la lavagna dei desideri, giri la ruota, esplori ciò che l'acqua ha scoperto, raccogli, aiuti qualcuno, disegni un animale nel quaderno, costruisci, dormi. Il tempo scorre solo mentre giochi. Niente soldi veri, casse, scadenze o assenze punite.

## Cosa lo rende diverso
- La mappa la cambia il giocatore, quattro volte al giorno.
- Gli animali **si disegnano restando fermi**, non si catturano.
- Niente monete né debiti: un favore è un **nodo** sulla tua corda, e con i nodi si chiedono i modelli da costruire.
- La storia finisce con una vera prova: scrivere il **Patto dell'acqua**, un turno di quattro campane che stia bene a tutti, usando quello che hai capito di loro. Poi si continua a giocare.

## Abitanti (6, più uno)
Bruna, salinaia, sbrigativa. Ettore, suo fratello, porta la posta e canta male; non si parlano. Olmo, dieci anni, solo domande. Ide, la più anziana, rammenda reti e verità. Vasco, vetraio, lavora di notte. Mirta, orto salato e cucina. E Nives, che manca.

## Grafica
Tutto modellato in Blender con script. Persone **alte e sottili**, teste piccole, cappotti a campana, come marionette di legno dipinte a tempera: l'opposto dei personaggi tozzi con la testa grande. Colori di laguna: bianco sale, ocra, rosso ossido, verde petrolio, cielo rosa. Acqua vera con riva e schiuma a ogni livello, vento nelle canne, ombre morbide.

## Dentro
10 abitanti con orari, 14 zone, 10 materiali, 33 oggetti da costruire o ricevere, 24 voci nel quaderno, 16 missioni, 4 stagioni, meteo, casa da arredare, tutorial, italiano e inglese, testo grande, movimento ridotto, comandi per mancini, uso senza rete.

## Versione 0.2: la laguna di fuori
La mappa passa da 96 a 144 metri di lato. La laguna di prima è rimasta dov'era, metro per metro: le partite in corso continuano. Attorno ci sono sette posti nuovi, ognuno legato a un'acqua: l'Isola del Faro e il Lido delle Conchiglie oltre la diga, l'Isola delle Arnie, l'Isola degli Aironi, lo Squero, Valle Storta con le passerelle da pesca e Borgo Sotto, un paese che affiora solo con l'acqua bassa. Tre abitanti nuovi: Dora, maestra d'ascia; Zeno, guardiano del faro; Tosca, api e cera.

Le missioni sono dati (`src/data/quests.js`), con tappe in ordine: parlare, portare, trovare punti, aspettare un'acqua, disegnare, costruire, scegliere.
- **Capitolo 1**, la storia delle sei bottiglie, con tre lavoretti in più dentro le lettere.
- **Capitolo 2**, La quinta campana: quattro missioni per scoprire Borgo Sotto, riaccendere il faro, tirare su una campana dal fango usando l'acqua e decidere dove appenderla. La scelta si vede e si sente per sempre.
- **Missioni del paese**, dodici secondarie: battello postale (viaggi veloci), vela (barca più svelta), museo, censimento, api, cena e altre.

Il quaderno ha una pagina Missioni con la tappa in corso e un segnalino da seguire. Nessuna missione scade.

## Versione 0.3: riempire bene quello che c'è
- **Animali.** Hanno cinque modi: quiete, passo, pasto, allarme, fuga. Gli uccelli portano due paia di ali, chiuse e aperte: i movimenti ne rimpiccioliscono uno e fanno crescere l'altro.
- **Lontananza.** Ogni modello ha un gemello leggero nello stesso file: serve da lontano e per le ombre.
- **Suoni.** `src/app/places.js` ha una voce per ogni zona: un fondo filtrato e pochi richiami radi. Tutto è generato e misurato, ma va ancora ascoltato da una persona.
- **Anno.** Una festa per stagione e ciò che lascia la marea, solo dopo il finale. Niente si perde saltando una festa.
- **Ritmo**, misurato con `node scripts/pace.mjs`: soglie fissate prima di guardare.

| | soglia | 0.2 | 0.3 |
|---|---|---|---|
| tratto più lungo senza incontri | 45 s | 28 s | 28 s |
| tempo passato a camminare | 60% | 54% | 54% |
| richieste aperte insieme | 6 | 13 | 6 |
| missioni offerte insieme | 3 | 10 | 3 |

Il giocatore automatico va dritto alla meta e usa il battello quando conviene: una persona ci mette di più. La misura dice dove il gioco potrebbe annoiare, non se diverte.

## Versione 0.4: più acqua, più laguna, più cielo
- **Acqua quando vuoi.** Dopo il primo giro di ruota, fatto a mano, la scala a lato la cambia da ovunque e senza limiti. Per questo un desiderio vale solo se l'acqua resta ferma un momento, e la marea restituisce le cose raccolte solo alla campana dopo: cambiare in continuazione non dà vantaggi.
- **Anello di fuori.** Cinque posti sui bordi: Mulino, Teatro Galleggiante, Bosco Allagato, Scoglio delle Nuvole, Bagni. Cinque persone nuove. La mappa passa da 144 a 192 metri di lato.
- **Missioni.** Capitolo 3, «La notte grande» (quattro missioni), e otto missioni del paese. Sedici piccoli lavori dentro le missioni, tutti facoltativi: non bloccano mai niente e non contano fra le richieste aperte.
- **Avvenimenti.** Otto, un motore solo (`src/sim/events.js`), uno alla volta: annuncio, qualcosa da fare, finale. Mai nei primi passi né nelle feste; l'acqua resta a chi gioca. Il primo è sempre il temporale. I lampi sono radi e morbidi, e spariscono con «Meno movimento».
- **Filmato d'apertura.** 39 secondi, girato con i modelli e la luce del gioco sommando dodici pose per fotogramma. Le parole stanno nella pagina, non nell'immagine: seguono lingua e grandezza del testo. Solo per le partite nuove, si salta sempre; con una linea lenta si aspetta fino a dodici secondi, con il pulsante per saltare già pronto; se il file non c'è il gioco comincia subito.
- **Ritmo**, con le stesse soglie: tratto più lungo 34 s, cammino 54%, sei richieste insieme, tre offerte.

## Versione 0.5: un paese che ti conosce
**Legami.** Ogni abitante ha due confidenze (a 2 e a 4 cuori). All'alba al massimo due persone hanno voglia di parlare: chi arriva con una partita ricca le scopre un po' al giorno, non tutte insieme. Con la prima arriva un piccolo dono, con la seconda un ricordo da mettere in casa. Una volta al giorno si può regalare a ognuno la cosa che preferisce, dal riquadro del dialogo. Dopo il finale, due giorni su quattro, qualcuno viene a trovarti al vespro: aspetta davanti alla porta, e la scena si svolge dentro casa. Chi serve a una missione non va in visita. Alcune battute ricordano il Patto, la campana, il finale dello spettacolo e i lavori fatti; appena sono vere vengono dette per prime.

**Rimettere a posto il paese.** Dieci lavori dopo il finale, scelti dal quaderno in qualsiasi ordine, il decimo solo dopo gli altri nove. Si portano i materiali un po' alla volta; quando ci sono tutti si vede l'impalcatura e il lavoro è finito all'alba dopo: almeno dieci giorni, qualunque cosa ci sia nella borsa. I pezzi nuovi stanno su edifici e pontili che già c'erano, quindi strade, oggetti posati e punti delle missioni non si spostano. Non sono missioni: non scadono, non contano fra le richieste aperte.

**Foto.** Inquadratura libera, luce a scelta solo per la foto, posa del custode, niente segni sullo schermo. L'ora del gioco non cambia. Prima si scatta, poi si guarda, poi si salva: così l'iPhone apre il foglio di condivisione al tocco giusto.

Niente di tutto questo usa il generatore casuale della partita: le partite già iniziate restano come sarebbero state.

## Tagliato
Vestiti e avatar, negozi, multiplayer, orologio reale, minigiochi, scavare e modellare il terreno, voci recitate.

## Titoli
**Mezzacqua** (la mia scelta), Acqua a Turno, La Ruota e la Barena, Sette Bricole, Il Custode della Chiusa.

## Com'era prima
Strada grigia e un pupazzo a pillola; la barra del sito copriva le risorse in alto; three.js caricato da un sito esterno, quindi il gioco senza rete non era garantito; nomi Pokémon oltre a quelli Nintendo. Salvataggio in `animal_crossing_save_v1`: viene convertito in un dono di benvenuto e non cancellato. Da tenere: joystick, raccolta, piazzamento, giorno e notte, come idee.

## Prototipo rivale: marea automatica

Ho confrontato la ruota girata da chi gioca con una marea che va da sola e che, come quelle vere, slitta di una campana al giorno. Lo stesso giocatore automatico finisce la storia con 12 semi (`node test/marea.mjs`):

| | ruota | marea automatica |
|---|---|---|
| storia finita | 12 su 12 | 12 su 12 |
| giorni di gioco | 4,0 | 5,0 |
| attese fino alla campana | 14,0 | 18,0 |
| minuti attivi | 9,9 | 7,7 |
| scelte sull'acqua | 8,0 | 0 |

La marea automatica chiede di camminare meno ma di aspettare di più, e toglie l'unica decisione che dà senso ai desideri del paese e al Patto. È tenuta la ruota. Una marea fissa, uguale tutti i giorni, rende invece la storia impossibile: il fenicottero non arriva mai. È una misura fatta da un programma, non un giudizio di divertimento dato da persone.

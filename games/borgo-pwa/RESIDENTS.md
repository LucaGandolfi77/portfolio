# Vita degli abitanti

I profili dei cittadini simulati sono in `src/content/residents.json`. Il file è incluso nel bundle e la simulazione funziona senza servizi esterni. Per aggiungere un cittadino, copia un profilo, assegna un `id` unico e aggiorna casa, interessi, amici e routine. Gli ID di casa, bar e destinazioni devono esistere in `places`. Le coordinate sono nel piano X/Z del mondo. Scegli una posizione pedonale libera collegata ai percorsi in `src/data/walks.json`.

Le azioni disponibili sono `buyNewspaper`, `drinkCoffee`, `walkDog`, `meetFriends`, `work`, `shop` e `rest`. Le routine vanno ordinate per ora nel formato `HH:MM`. Se manca `place`, il cittadino usa il bar preferito per il caffè e la casa per le altre azioni. Per i bar indica `cafe: true`, `opens` e `closes` in ore. Per i ripari usa `shelter: true`. I modelli disponibili sono `citizen1` fino a `citizen4`. `dog: true` accompagna il cittadino durante `walkDog`.

Il sistema aggiorna energia, socialità e desiderio di caffè. Può cambiare destinazione per la pioggia o quando il bar è chiuso. Gli incontri con amici aumentano la relazione e lasciano un ricordo. Parlando con un cittadino puoi sentirne la presentazione o un ricordo recente. I personaggi della storia conservano le proprie routine e possono essere riconosciuti dai cittadini simulati.

Vicino al giocatore la simulazione avanza ogni minuto di gioco; oltre 85 metri avanza a gruppi di cinque minuti. I modelli lontani non vengono disegnati. Le informazioni della simulazione sono salvate nello stato della partita. I salvataggi precedenti inizializzano i nuovi cittadini. Dopo un salto di tempo vengono recuperate al massimo 24 ore di simulazione.

## Una giornata in paese

Il diario mostra le attività di Giovanni, Rosa, Paolo, Luca, Alba, Dario e Ines nella sezione **Vita di quartiere**. La prima apertura simula fino a tre ore precedenti. Gli orari in agenda indicano la partenza verso la destinazione. Il tempo di arrivo dipende dal percorso, dalle soste e dagli incontri.

Al mattino Giovanni raggiunge l’edicola, legge il giornale e si sposta verso lo Scarlet. Ines passa da Giacomazzi per il pane. Nel pomeriggio Giovanni e Rosa si ritrovano vicino alla piazza, Alba e Luca in Piazza Duomo, Paolo e Dario al Caffè Nuovo. Ogni incontro tra due abitanti simulati aggiorna i ricordi di entrambi. La pausa dura sei minuti di gioco, con almeno tre ore tra due conversazioni della stessa coppia.

Le soste avvengono all’esterno. Il gesto della tazzina, il giornale e la macchina fotografica si attivano a destinazione. La pioggia può dirottare una passeggiata sotto i portici. Gli eventi del calendario e i bisogni personali possono cambiare il programma.

Per verificare le tappe sulla mappa con edifici e dehors, esegui `npm test -- tests/residentRoutines.test.ts`. Il test usa una giornata asciutta senza feste e verifica anche separatamente ripari, bar chiusi e recupero dei vecchi salvataggi.

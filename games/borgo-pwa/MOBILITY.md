# Mobilità urbana

La rete in `src/data/fidenza.json` alimenta il grafo condiviso in `src/simulation/MobilityGraph.ts`. Il grafo collega le intersezioni geometriche, distingue auto, bici e pedoni e verifica le corsie contro le collisioni della città. I residenti possono usare i percorsi pedonali del grafo quando sono percorribili.

## In gioco

- Auto, biciclette e pedoni seguono percorsi autonomi. Le auto si accostano e sostano vicino ai parcheggi quando disponibili.
- I semafori alternano verde, giallo e intervalli di sgombero. Alcuni incroci hanno strisce pedonali e pedoni che attendono il verde.
- Due linee di autobus usano fermate ricavate dai dati locali. Avvicinati a un cartello e consulta gli orari previsti. Il traffico può causare ritardi.
- I giorni feriali hanno più auto nelle fasce di uscita scolastica. I furgoni effettuano soste vicino ai negozi tra le 06:00 e le 11:00.
- Gli eventi pedonali e il luna park chiudono temporaneamente alcune zone. I veicoli cercano una deviazione e attendono se non esiste un percorso alternativo.

## Limiti dei dati

Lo snapshot stradale disponibile non contiene sensi unici, quote dei ponti o programmi ufficiali dei semafori e degli autobus. Le corsie, le fasi e gli orari sono simulati. Le intersezioni sono ricostruite in pianta. Le linee sono pensate per il gioco e non rappresentano il servizio pubblico reale di Fidenza.

## Verifica

`tests/mobility.test.ts` copre collegamenti, modalità, chiusure, semafori, orari e presenza degli attori sulla rete effettiva.

# Luna park di San Donnino

Via Oreste Emanuelli ospita il luna park dalle 08 del giorno narrativo del 9 ottobre fino alle 06 del giorno successivo. Nel diario, sotto Calendario del borgo, il pulsante per seguire il luna park indica l’ingresso sulla mappa. Dall’agenda di casa puoi attendere l’inizio della festa.

## Attrazioni e sala giochi

La ruota panoramica, lo scivolo, le botti, le gabbie, la giostra dei cavalli e l’autoscontro hanno modelli separati. Avvicinati al cartello sul lato di ciascuna attrazione e usa il comando per salire. Puoi guardarti intorno e scendere dal pulsante. Lo scivolo termina automaticamente. La modalità movimento ridotto ferma le rotazioni.

Il banco dello zucchero filato permette di raccogliere un ricordo, il cui conteggio viene salvato. Nella sala giochi puoi avvicinarti ai tre cabinati per giocare a Slalom sullo Stirone, Segnali nella notte e Labirinto dei portici. I record sono salvati nel profilo.

La macchina Spingi gettoni apre un ripiano interattivo. Scegli la corsia con il puntatore o le frecce e inserisci un gettone con un clic, un tocco o la barra spaziatrice. I gettoni caduti tornano nella disponibilità del giocatore. Quando finiscono puoi ritirarne cinque omaggio. Sono tutti gettoni virtuali, senza acquisti o premi in denaro. Il ripiano, i gettoni e i progressi sono salvati.

## Scena e prestazioni

Le lampadine lungo la strada cambiano intensità con l’ora e sono animate di notte. La folla usa figure istanziate, con un limite di 90 persone su desktop e 42 su mobile. Le figure distanti vengono escluse dall’aggiornamento. Il movimento ridotto disattiva le animazioni ripetitive. Il tetto della sala viene nascosto quando il giocatore entra per lasciare visibile l’interno.

Le posizioni e le dimensioni sono in `src/data/fairground.ts`. Il tratto occupato viene chiuso alle auto durante l’apertura. Le collisioni dei padiglioni e delle macchine consentono l’accesso alla sala.

## Blender

Il progetto modificabile è `art/san-donnino-rides.blend`. Il file `public/models/san-donnino-rides.glb` contiene le attrazioni, il banco e la sala giochi. I nomi dei gruppi e dei perni corrispondono a quelli usati dal codice. Le anteprime sono in `art/san-donnino-rides-preview.png` e `art/san-donnino-arcade-preview.png`, quest’ultima con il tetto nascosto.

Per rigenerare il progetto e il modello esegui `blender -b -t 4 --python-exit-code 1 -P scripts/blender/build_san_donnino_rides.py` dalla cartella del gioco. Per creare le anteprime esegui `blender -b -t 4 --python-exit-code 1 -P scripts/blender/preview_san_donnino_rides.py`.

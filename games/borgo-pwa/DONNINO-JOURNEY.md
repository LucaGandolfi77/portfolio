# Sulle tracce di San Donnino

Apri lo Specchio temporale vicino a un portale e scegli **San Donnino**. Nel diario trovi la sezione **Sulle tracce di San Donnino** con il prossimo indizio. Segui il personaggio tra i cinque diorami dorati e interagisci con E o con il comando sullo schermo. L’ordine delle tappe è corte, partenza, Stirone, memoria e rilievi. Alla fine scegli quale ricordo conservare. La progressione viene salvata nella partita.

Il percorso della cripta rimane disponibile separatamente nel Duomo. I modelli della nuova missione vengono richiesti all’ingresso nell’epoca e rilasciati all’uscita. Per prepararli offline usa la voce di preparazione delle epoche nelle impostazioni.

## Fonti e interpretazione

La corte, il bagaglio, il ponte in miniatura e il memoriale sono interpretazioni artistiche. La tradizione associa Donnino a Massimiano, alla conversione e al martirio presso lo Stirone. I dettagli delle vicende hanno varianti e non sono presentati come fatti archeologicamente accertati. La memoria medievale è richiamata dai rilievi del Duomo.

- [Diocesi di Fidenza · San Donnino martire](https://www.diocesifidenza.it/cattedrale/s-donnino-martire/)
- [Treccani · Donnino, santo](https://www.treccani.it/enciclopedia/santo-donnino/)
- [Museo Duomo Fidenza · Antelami a Fidenza](https://www.museoduomofidenza.it/show-item/antelami-a-fidenza/)

## Blender

Il file modificabile è `art/donnino-journey.blend`. Per rigenerarlo insieme al GLB usato dal gioco, esegui dalla radice del progetto

```sh
blender -b -t 2 -P scripts/blender/build_donnino_journey.py
```

I cinque diorami e la figura guida sono oggetti separati nel file Blender.

## Il miracolo dello Stirone

Dopo le cinque tappe compare un cerchio azzurro vicino al ponte. Interagisci per aprire il diorama animato e riprodurre il passaggio di Donnino sull’altra sponda. Il racconto segue la tradizione del santo cefaloforo con una rappresentazione simbolica. Puoi rivederlo dopo aver conservato il ricordo. Con movimento ridotto o WebGL non disponibile resta accessibile il racconto testuale.

Il diorama e la figura animata sono modificabili in `art/donnino-miracle.blend`. Per rigenerare il GLB esegui `blender -b -t 2 -P scripts/blender/build_donnino_miracle.py`.

La [mappa della facciata della Diocesi](https://www.diocesifidenza.it/wp-content/uploads/sites/2/2024/01/MappaFacciataCattedraleFidenza-1.pdf) e il [Museo Duomo](https://www.museoduomofidenza.it/show-item/antelami-a-fidenza/) documentano la tradizione figurativa del miracolo.

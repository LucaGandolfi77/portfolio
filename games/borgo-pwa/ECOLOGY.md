# Fauna e atlante dello Stirone

Il mondo ospita cani (Labrador, Beagle e Pastore tedesco), gatti tigrati, neri e tricolori, piccioni, passeri, rondini, merli, anatre, aironi, scoiattoli, ricci, farfalle, lucciole e lucertole.

## Come esplorare

- Cerca cani e gatti nelle piazze. Il Labrador e il gatto nero frequentano Piazza Garibaldi, il Beagle e il gatto tigrato Piazza Duomo, il pastore il Teatro Magnani. Il tricolore frequenta i dintorni dello Stirone.
- Lungo lo Stirone trovi anatre in acqua, aironi sulla riva e rondini in volo. Nei prati si incontrano scoiattoli e farfalle. I ricci escono di notte, le lucciole brillano nelle sere estive e le lucertole preferiscono i muri nelle ore asciutte e luminose.
- Avvicinati a un cane o gatto e usa il comando Osserva. Puoi adottare fino a due amici. Ti seguono a piedi e sono visibili nell’appartamento. Dal diario puoi terminare un’adozione.
- Apri Cartolina, inquadra un animale al centro e scatta. L’atlante nel diario mostra le specie incontrate, le note e l’ultima foto registrata per specie. La macchina identifica un animale per scatto quando è sufficientemente grande e interamente nell’inquadratura. Avvicinati o usa lo zoom per fotografare soggetti piccoli.

Le foto dell’atlante sono miniature JPEG conservate nello spazio locale del browser. Se lo spazio non è disponibile, l’anteprima della cartolina resta utilizzabile e il diario segnala l’incontro senza incrementare le foto. Una nuova partita cancella le miniature dell’atlante.

## Implementazione

Il catalogo e la lettura dei dati salvati sono in `src/ecology/catalog.ts`. I modelli procedurali sono in `src/ecology/models.ts` e la simulazione in `src/ecology/WildlifeWorld.ts`. Le posizioni iniziali sono deterministiche. La simulazione usa habitat, stagione, ora, pioggia e distanza dal giocatore. I modelli condividono geometrie e vengono disegnati tramite istanze. Le foto sono gestite in `src/ecology/photos.ts` e l’interfaccia in `src/ecology/panels.ts`.

Il riconoscimento fotografico usa la proiezione dei modelli nella camera e un controllo approssimato delle collisioni lungo la visuale. Le collisioni sono in pianta, quindi il controllo può escludere alcuni scatti vicino a edifici o altri ostacoli.

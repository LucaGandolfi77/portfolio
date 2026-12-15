# Borgo San Donnino · Fuori Onda

Campagna narrativa offline per il mondo esistente. Apri **☎ Fuori Onda** nella HUD o dalla pausa, scegli un episodio e segui il segnalino sulla mappa. Il primo episodio è disponibile subito. Le tappe si confermano dal telefono oppure con **E** vicino al segnalino. Per il viaggio temporale usa lo Specchio temporale già presente nel gioco.

## Giocare

- Dodici episodi con prerequisiti, diramazioni, tre epiloghi e checkpoint salvati dopo ogni passaggio.
- Il giro del coro in tandem richiede le tappe in ordine. Il risultato dipende dal tempo; puoi anche intervistare il vincitore alla stazione. Durante la prima consegna una sosta al mercato apre una scena alternativa.
- Per le consegne puoi guidare, camminare o chiedere un passaggio assistito quando è disponibile un percorso stradale. Il passaggio si può annullare.
- La fotocamera del teatro verifica l’inquadratura. Le sigle richiedono quattro note. Il registratore usa segnali di gioco e non accede al microfono.
- Radio Borgo offre tre programmi, trascrizioni e otto spot. La lettura vocale è facoltativa e usa una voce locale del dispositivo, se disponibile.
- Nella missione del temporale piove durante le prime due tappe. La scelta del meteo del giocatore torna attiva al termine. La troupe può viaggiare sul bus o in staffetta di motorini nel passaggio assistito.
- Il passaparola cresce con episodi e incontri e cala durante il gioco. Gli incontri si segnalano con un rombo azzurro e si accettano dal telefono. Alcune scelte richiedono una sequenza, un intervento a tempo, un segnale o una foto inquadrata. Dopo una conclusione c’è una pausa di 90 secondi.
- I ricordi compaiono sulla mensola di casa. Dopo il finale, il menu di casa permette di rivedere gli epiloghi senza alterare la scelta salvata. Piazza aperta offre anche richieste settimanali. Ogni finale colloca nel mondo una postazione visitabile e modifica i bollettini radio.
- Il menu trailer offre un teaser di 15 secondi, un montaggio narrativo di 75 secondi e una ripresa libera di 45 secondi. L’esportazione locale usa MediaRecorder quando disponibile e include immagini, didascalie e il mix audio del gioco quando disponibile. Sono disponibili master 16:9 e ritaglio 9:16. Il formato del file dipende dal browser. La registrazione non accede al microfono e non include la lettura vocale del sistema.
- L’archivio del telefono conserva tracce sintetiche riproducibili e la foto del Magnani, quando lo spazio del salvataggio lo consente. La cartolina di casa e il banco dello Scarlet offrono l’invito iniziale.

In sviluppo, Officina offre anche misure locali da 60 secondi e verifica dei percorsi pilota. Il piano originale e lo stato delle 25 attività sono in `docs/fuori-onda/`.

Le scene usano personaggi e oggetti dedicati, inquadrature guidate e una breve composizione originale con arrangiamenti per ricordi e finale. È possibile saltare una scena. Se la scheda viene nascosta, la registrazione in corso termina.

## Sviluppo

I dati e le regole sono in `src/campaign/`. Il salvataggio v4 accetta anche profili precedenti senza campagna. Le scelte e i premi vengono validati al caricamento. In sviluppo, **Pausa → Officina Fuori Onda** consente di validare e modificare un episodio in memoria, esportarne il JSON e vedere una scena. Le modifiche dell’editor sono temporanee.

I modelli originali, comprese le tre postazioni dei finali, sono in `art/fuori-onda.blend`. Per rigenerare il GLB dalla radice del progetto esegui `blender --background --python scripts/blender/build_fuori_onda.py`. I modelli sono raggruppati per materiale e caricati su richiesta.

Esegui `npm run typecheck`, `npm test` e `npm run build` per verificare il progetto. I test includono una simulazione dei dodici episodi e dei tre epiloghi con salvataggio e ripristino a ogni passaggio. La build include il GLB nella cache offline. La resa e la registrazione video dipendono dalle capacità WebGL e MediaRecorder del browser.

## Limiti della produzione

Le scene usano regia procedurale, gesti e oggetti originali. Non includono doppiaggio professionale o animazioni facciali dedicate. Il mix esportato dipende dal supporto Web Audio e MediaRecorder del browser. Il passaggio assistito usa la rete stradale esistente e può non essere disponibile in alcune posizioni. Le scene del trailer usano le ambientazioni presenti nella PWA. La campagna va ancora percorsa integralmente su dispositivi reali per verificare accessibilità, durata e prestazioni.

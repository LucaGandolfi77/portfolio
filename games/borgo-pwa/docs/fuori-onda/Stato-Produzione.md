# Fuori Onda · stato di produzione

Il piano creativo e il CSV originale sono conservati accanto a questo documento. Le valutazioni seguenti descrivono il codice disponibile. Le verifiche su persone, hardware e materiali editoriali richiedono ancora esecuzione reale.

| ID | Stato | Evidenza e lavoro residuo |
|---|---|---|
| FO-01 | Implementato | Officina → Misure e percorsi pilota esporta contatori, intervalli e p95 per 60 s. Eseguire i passaggi comparativi sui dispositivi. |
| FO-02 | Parziale | Due itinerari pedonali sono verificati con campionamento delle collisioni nei test. Il controllo nel gioco usa i collider completi e il grafo corrente. I percorsi stradali dipendono da accessi e chiusure, da verificare sul terreno. |
| FO-03 | Parziale | Il joystick gestisce avanti, retromarcia e sterzo, con freno e recupero su strada a mezzo fermo. Resta il collaudo touch reale del motocarro. |
| FO-04 | Implementato | Validazione di riferimenti, prerequisiti, premi e scelte; editor JSON della sequenza lineare. I percorsi fisici sono verificati separatamente. |
| FO-05 | Implementato | Salvataggio v4, validazione e premi idempotenti. Test di ripresa dei dodici episodi. |
| FO-06 | Implementato | Regia con ripristino camera e controlli alla fine e al salto. Resta la prova su sospensione e perdita WebGL reali. |
| FO-07 | Parziale | Collezione Blender e GLB con radio, cassetta, mixer, piano, palco e tre installazioni dei finali. Nomi dei nodi verificati nel GLB. Restano controllo visivo di pivot e ingombri in gioco. |
| FO-08 | Parziale | Tre programmi, spot, trascrizioni e voce locale facoltativa. Il livello della musica radio si abbassa durante la voce. Restano ascolto e verifica dei livelli su dispositivi. |
| FO-09 | Parziale | C01 e C02 hanno gesti di offerta e ricezione, con movimenti delle braccia a cinematica inversa. Restano controllo delle inquadrature e rifinitura visiva. |
| FO-10 | Parziale | Invito, consegna a piedi o in mezzo, scelta radio e deviazione facoltativa al mercato con sosta di 2 s. La deviazione modifica scena e bollettino e viene salvata. Restano prove offline su dispositivo. |
| FO-11 | Da collaudare | Prova con cinque giocatori e criterio quattro su cinque. Registrare osservazioni e durata. |
| FO-12 | Parziale | Teaser di 15 s esportabile in 16:9 e 9:16. Il verticale ritaglia il centro; verificare la composizione e preparare il master editoriale. |
| FO-13 | Parziale | Un incontro attivo, seme, pausa di 90 s, filtro delle ultime tre varianti e disponibilità oraria/meteo. La comitiva segue il giocatore con clamore alto. Verificare il comportamento sul campo. |
| FO-14 | Parziale | Missioni 02–03, minigioco e tracce sintetiche consultabili dall’archivio. Nessuna registrazione vocale originale delle interviste. |
| FO-15 | Parziale | Gara del coro in tandem con Beppe, tappe ordinate e risultato a tempo, oppure intervista a piedi. Foto del teatro con verifica inquadratura e salvataggio. Restano prove dei tre ordini di gioco su dispositivo. |
| FO-16 | Parziale | Specchio, ritorno al presente e C03–04. Da provare senza audio e con movimento ridotto su hardware. |
| FO-17 | Parziale | Scelta Ada/Viola salvata, scene alternative C05 e notizia dedicata. Restano verifica visiva e prova dei due ordini sul campo. |
| FO-18 | Parziale | 08 e 09 completabili in entrambi gli ordini. La pioggia narrativa modifica cielo, audio e guida nelle prime due tappe di 08, poi ripristina il meteo. C06 e bollettini variano con la scelta. Restano prove audiovisive. |
| FO-19 | Implementato | Sessione narrativa in Via Emanuelli disponibile negli episodi 10–12 senza gettoni. Da verificare con ogni stagione su dispositivo. |
| FO-20 | Parziale | Scelta bus/staffetta salvata. Il passaggio assistito usa il bus o due motorini in sequenza sul percorso con chiusure. Resta il collaudo di entrambi i percorsi sul campo. |
| FO-21 | Parziale | Tre epiloghi con installazioni Blender visitabili, interazioni e bollettini dedicati. Piazza aperta abilita richieste settimanali. Premi unici e replay non distruttivo. Resta il controllo visivo delle installazioni. |
| FO-22 | Parziale | Undici incontri con scelta, limiti di luogo, ora e meteo. Le scelte includono dialoghi, ritmo, registrazione di segnali, interventi a tempo e foto inquadrate. Restano verifiche giorno/notte sul campo. |
| FO-23 | Da collaudare | Strumento locale disponibile. Mancano misure su iPhone 14, iPhone 17, iPad e desktop identificato, test touch e accessibilità. |
| FO-24 | Parziale | Trailer 75 s e cattura gameplay 45 s, audio di gioco e didascalie IT/EN. Mancano master verificati, riprese touch montate e tracce audio separate. |
| FO-25 | Da collaudare | Test automatici di migrazione e campagna disponibili. Restano collaudo offline su dispositivi, sospensione e verifica audiovisiva del candidato. |

## Misure ripetibili

In sviluppo apri **Pausa → Officina Fuori Onda → Misure e percorsi pilota**. Scegli percorso e indica modello/GPU. Avvia la misura e ripeti il percorso per 60 secondi. Il JSON viene scaricato localmente. Ripeti con gli elementi visivi della campagna nascosti e confronta FPS, p95, chiamate di disegno, triangoli, geometrie e texture. Mantieni salvataggio, ora, qualità, camera e percorso uguali. Il confronto nasconde gli elementi visivi della campagna e lascia attiva la simulazione generale. La misura si interrompe senza esportare se la scheda viene nascosta.

## Trailer

Dal telefono apri **Fuori Onda → Anteprima trailer**, scegli registrazione e formato. Il 9:16 usa un ritaglio centrale della vista. Controlla il risultato prima di pubblicarlo. La registrazione dipende da MediaRecorder e include il mix Web Audio disponibile. La sintesi vocale del sistema resta esclusa. Le riprese libere mantengono l'HUD del gioco e possono essere fermate anticipatamente.

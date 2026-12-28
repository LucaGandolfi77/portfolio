# QA e verifiche — L'INVENTARIO DELLA LUNA

## Test automatici

- **Vitest** (`npm test`): 28 test in 5 file.
  - `tests/timeline.test.ts`: compilazione senza errori, 6 atti, durata 480–900 s, copertura dei 7 ambienti, presenza delle battute portanti, finale (vaso + addio), corrispondenza dialoghi/sottotitoli, nessuna sovrapposizione, telecamere coerenti, roster azioni; dalla 1.4.0 anche: rivelazione detta una sola volta, finestre più lunghe per le voci lente, colpi di remo in fase con i remi, taglio e motivazione per ogni inquadratura usata.
  - `tests/captions.test.ts`: `captions.it.json` allineato alla sceneggiatura compilata, speaker validi, monologhi e canzone presenti.
  - `tests/srt.test.ts`: formato timestamp, export SRT, file pubblico `public/assets/captions.it.srt` con battute chiave.
  - `tests/storage.test.ts`: impostazioni, progresso, dati corrotti, formattazione tempo.
  - `tests/assets.test.ts`: tutti i 32 GLB esistono, non sono vuoti e gli script Blender sono presenti.
- **Typecheck** (`npm run typecheck`) e build Vite (`npm run build`).

## Smoke test end-to-end (`npm run smoke`)

Chrome headless (SwiftShader) contro la build di produzione: **36/36 verifiche superate**.

Verifiche: menu visibile e titolo; apertura/chiusura impostazioni; avvio film; durata (846,1 s nella 1.4.0); audio inizializzato e `AudioContext` running; sottotitoli visibili sulla battuta; pausa/ripresa; salto atto avanti/indietro; restart; toggle sottotitoli (C); toggle voci; velocità; volume; muto; ritorno al menu e memoria del progresso; sopravvivenza al reload e ripresa dal punto salvato; fine film e scheda finale; replay; download SRT; modalità cinema, auto-hide dei controlli e ricomparsa; disattivazione cinema; fullscreen (warning in headless); nessun errore JavaScript.

Screenshot prodotti in `tests/artifacts/` (`01-menu.png`, `02-atto1-valle.png` … `19-controls.png`).

## Sweep visivo (`npm run shots`)

Cattura un fotogramma per ciascuna delle 150 inquadrature montate, al 60% della loro durata, (o tempi arbitrari con `-- --times=…`) nascondendo HUD/title card per giudicare la composizione. Durante lo sviluppo ha guidato la correzione di: sovraesposizione bloom/glow, ordine di aggiornamento camera (seek su inquadrature relative a bordo/balena), inquadrature di Madama Indice e del Dimenticatore, sky dome oltre il far plane (pentagono nel cielo), insegne dell'Archivio, orbite del coro di Carnevale, posa seduta e dettagli del finale.

Per l'edizione **1.1.0** lo sweep ha verificato i nuovi modelli e gli effetti grafici su 28 fotogrammi chiave (menu + sei atti): luci e volti leggibili in `ascent_front` e `carnival_wide`, portale lunare libero in `ascent_sky`, primo piano di Astolfo nella Valle senza il Pastore in mezzo, volto di Madama Indice centrato, barca e ampolla visibili in `sea_realization`, targa del senno nuovo leggibile all'Alba e ippogrifo non tagliato nel finale.

Per l'edizione **1.2.0** lo sweep ha verificato i nuovi elementi Blender sui fotogrammi chiave dei sei atti e su ulteriori inquadrature di controllo (`valley_est`, `valley_orlando_low`, `valley_depart`, `ascent_river`, `ascent_side`, `ascent_chase`, `archive_shelf`, `archive_walk`, `archive_indice_cu`, `shore_wide`, `shore_dock`, `shore_boat_shot`, `sea_vial_shot`, `sea_whale_shot`, `carnival_wide`, `carnival_stage`, `carnival_depart`, `dawn_cam_wide`, `dawn_cam_walk`, `dawn_cam_bottle`, `dawn_cam_orlando_cu`, `dawn_cam_sky`, `dawn_cam_final`): nessuna nuova occlusione su attori o volti, lanterna dell'Archivio riposizionata per liberare `archive_walk`, ruota panoramica e pale del mulino animate, carte e carro-calliope visibili nella plaza del Carnevale.

Per l'edizione **1.3.0** lo sweep ravvicinato ha verificato la rifinitura di personaggi e props sui primi piani e sulle inquadrature di insieme: dita leggibili su Astolfo, Giovanni, Orlando e Madama Indice, volto e mezzaluna incisa di Indice, gorget e cicatrice di Orlando, dettagli di Carro di Elia e giostra, ampolla e barattolo, gonna e costellazioni del Dimenticatore, Ippogrifo e cavallo cometa, mulino e ambiente dell'Alba.

Per l'edizione **1.4.0** lo sweep ha guidato atto per atto la nuova messa in scena: un fotogramma per inquadratura montata, confrontato con lo sweep della 1.3.0 (contact sheet prima/dopo). Ha trovato e fatto correggere: il pilastro che tagliava lo sguardo Astolfo–Orlando, lanterne e guglia del carro davanti ai volti, i dieci metri tra Indice e Astolfo, Astolfo ripreso di spalle nell'archivio, nel carnevale e all'alba, gli anelli di Indice davanti agli OTS, il faraglione sulla rotta della barca, le falene-etichetta davanti all'obiettivo, i primi piani senza aria sopra la testa. Lo sweep con `--viewport=375x812` e `812x375` ha verificato i formati telefono, senza errori JavaScript.

**Tempi delle voci.** Le 211 battute parlate sono state sintetizzate offline con la voce italiana di sistema di macOS (Alice) alla velocità di ciascun personaggio: 0 battute troncate dalla successiva, 198 su 211 dentro la propria finestra. La misura con `speechSynthesis` in Chrome headless non è affidabile (eventi a tempo fisso) e non è stata usata.

Per l'edizione **1.5.0** 57 fotogrammi (metà di ogni scena) sono stati confrontati con la 1.4.0; dopo le ultime correzioni ne sono stati ricontrollati 25 e poi 8. Il confronto ha trovato e fatto correggere il prato dell'alba invisibile (facce verso il basso), le braccia macchiate dall'occlusione e la trama ripetuta dei terreni. Fluidità su Apple M1 a 1600×900, a macchina carica: 62–75 fps in otto punti su nove contro 35–68 della 1.4.0; a 2:43 la media è 14 fps (24 nella 1.4.0) con p95 di 32 ms, segno di un blocco isolato, spiegato e corretto nella 1.5.1. Avvio in locale: 4,8 s contro 1,6 s. Modelli: 28 MB contro 16 MB.

Per l'edizione **1.5.1** il blocco a 2:43 è stato misurato fotogramma per fotogramma: al primo ingresso nel secondo luogo il browser compilava 15 shader in un fotogramma da 2,2 s, più un secondo blocco da 0,6 s; lo stesso accadeva negli altri luoghi (1,6 s nell'archivio). Dopo la correzione, con almeno un secondo passato nel menu, il fotogramma più lungo è di circa 150 ms a 2:43 e sotto i 100 ms in altri cinque punti (5:00, 7:14, 8:20, 9:54, 12:05). Avvio: 1,6–1,9 s. Modelli: 15,7 MB. 57 fotogrammi confrontati con la 1.5.0: differenza massima 0,03% dei pixel. Restano due casi: saltando in un luogo lontano subito dopo il caricamento il blocco può ancora comparire (1,5 s), e al clic su «Guarda» il browser apre il dispositivo audio (0,4–1,1 s, sul nero iniziale; 0,55 s già nella 1.4.0).

Per l'edizione **1.6.0** (unione con la 1.4.0 di main) il film è stato guardato una volta dall'inizio alla fine in tempo reale, in italiano, partendo dal menu con «Guarda il film» e senza salti: 847 s reali per 846 s di film su Apple M1 (Metal, 1280×720). In 1653 controlli ogni mezzo secondo il sottotitolo mostrato è sempre quello atteso; solo quattro fotogrammi superano i 70 ms, il più lungo (314 ms) all'avvio, quando il browser apre l'audio; nessun modello mancante e nessun errore. Il caricamento per atto in background non ha prodotto blocchi visibili. In inglese e in formato telefono (812×375, touch) dodici punti del film hanno il sottotitolo giusto, l'audio attivo e l'ambiente sonoro del luogo. Offline, profilo nuovo, server spento e cache HTTP svuotata: dopo aver visto tutti e sei gli atti (32 modelli su 32 in cache) ogni atto riparte senza rete; dopo una sola visita, un atto mai visto mostra «Questo atto non è ancora disponibile senza rete», sia saltandoci sia arrivandoci a riproduzione continua, e tornata la rete un tocco lo carica. Nella 1.4.0 di main lo stesso atto partiva con i modelli mancanti. 57 fotogrammi del film unito confrontati con la 1.5.1 (960×540, qualità alta) e 8 in formato telefono a qualità bassa: differenza massima 0,01% dei pixel. Saltando a un atto dal pannello «Atti», gli shader del luogo si compilano dietro la schermata di caricamento: il fotogramma più lungo scende da 356 a 227 ms, e resta solo l'apertura dell'audio al primo clic.

Una seconda visione completa in tempo reale, con le voci attive (854 s reali): sottotitoli sempre giusti, 211 battute inviate alla voce di sistema italiana (Alice), nessun errore. Il livello della musica e degli ambienti, misurato prima dell'uscita, non scende mai sotto −60 dBFS (mediana −51); l'Atto VI, l'alba, è il più quieto (−56). Le voci di sistema non passano da Web Audio e non sono comprese in questa misura. In inglese le battute vanno alla sintesi in inglese (en-US, voce Daniel); se le battute inglesi stiano nei tempi delle italiane non è stato misurato.

## Verifiche manuali consigliate

- Riproduzione su GPU reale (60 fps attesi su desktop medio; qualità bassa per hardware modesto).
- Ascolto con voci di sistema disponibili e senza (i sottotitoli restano completi). Il mix della 1.4.0 (ducking sotto le voci, riverbero per luogo, foley dei remi) è verificato solo nel codice e nei test, non a orecchio.
- Prova di seek a metà battuta, pausa prolungata, cambio velocità e fullscreen.
- Controllo leggibilità sottotitoli su schermi piccoli e in modalità cinema.

## Limiti noti

- In headless con SwiftShader il frame rate è basso: lo smoke usa attese con timeout ampio e condizioni di stato.
- La sintesi vocale dipende dal sistema operativo/browser (timbro e disponibilità).
- Il fullscreen non è verificabile in Chrome headless (warning non bloccante).

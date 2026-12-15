# QA e verifiche — L'INVENTARIO DELLA LUNA

## Test automatici

- **Vitest** (`npm test`): 24 test in 5 file.
  - `tests/timeline.test.ts`: compilazione senza errori, 6 atti, durata 480–900 s, copertura dei 7 ambienti, presenza delle battute portanti, finale (vaso + addio), corrispondenza dialoghi/sottotitoli, nessuna sovrapposizione, telecamere coerenti, roster azioni.
  - `tests/captions.test.ts`: `captions.it.json` allineato alla sceneggiatura compilata, speaker validi, monologhi e canzone presenti.
  - `tests/srt.test.ts`: formato timestamp, export SRT, file pubblico `public/assets/captions.it.srt` con battute chiave.
  - `tests/storage.test.ts`: impostazioni, progresso, dati corrotti, formattazione tempo.
  - `tests/assets.test.ts`: tutti i 32 GLB esistono, non sono vuoti e gli script Blender sono presenti.
- **Typecheck** (`npm run typecheck`) e build Vite (`npm run build`).

## Smoke test end-to-end (`npm run smoke`)

Chrome headless (SwiftShader) contro la build di produzione: **36/36 verifiche superate**.

Verifiche: menu visibile e titolo; apertura/chiusura impostazioni; avvio film; durata 817,4 s; audio inizializzato e `AudioContext` running; sottotitoli visibili sulla battuta; pausa/ripresa; salto atto avanti/indietro; restart; toggle sottotitoli (C); toggle voci; velocità; volume; muto; ritorno al menu e memoria del progresso; sopravvivenza al reload e ripresa dal punto salvato; fine film e scheda finale; replay; download SRT; modalità cinema, auto-hide dei controlli e ricomparsa; disattivazione cinema; fullscreen (warning in headless); nessun errore JavaScript.

Screenshot prodotti in `tests/artifacts/` (`01-menu.png`, `02-atto1-valle.png` … `19-controls.png`).

## Sweep visivo (`npm run shots`)

Cattura un fotogramma per ciascuna delle 57 inquadrature (o tempi arbitrari con `-- --times=…`) nascondendo HUD/title card per giudicare la composizione. Durante lo sviluppo ha guidato la correzione di: sovraesposizione bloom/glow, ordine di aggiornamento camera (seek su inquadrature relative a bordo/balena), inquadrature di Madama Indice e del Dimenticatore, sky dome oltre il far plane (pentagono nel cielo), insegne dell'Archivio, orbite del coro di Carnevale, posa seduta e dettagli del finale.

Per l'edizione **1.1.0** lo sweep ha verificato i nuovi modelli e gli effetti grafici su 28 fotogrammi chiave (menu + sei atti): luci e volti leggibili in `ascent_front` e `carnival_wide`, portale lunare libero in `ascent_sky`, primo piano di Astolfo nella Valle senza il Pastore in mezzo, volto di Madama Indice centrato, barca e ampolla visibili in `sea_realization`, targa del senno nuovo leggibile all'Alba e ippogrifo non tagliato nel finale.

Per l'edizione **1.2.0** lo sweep ha verificato i nuovi elementi Blender sui fotogrammi chiave dei sei atti e su ulteriori inquadrature di controllo (`valley_est`, `valley_orlando_low`, `valley_depart`, `ascent_river`, `ascent_side`, `ascent_chase`, `archive_shelf`, `archive_walk`, `archive_indice_cu`, `shore_wide`, `shore_dock`, `shore_boat_shot`, `sea_vial_shot`, `sea_whale_shot`, `carnival_wide`, `carnival_stage`, `carnival_depart`, `dawn_cam_wide`, `dawn_cam_walk`, `dawn_cam_bottle`, `dawn_cam_orlando_cu`, `dawn_cam_sky`, `dawn_cam_final`): nessuna nuova occlusione su attori o volti, lanterna dell'Archivio riposizionata per liberare `archive_walk`, ruota panoramica e pale del mulino animate, carte e carro-calliope visibili nella plaza del Carnevale.

Per l'edizione **1.3.0** lo sweep ravvicinato ha verificato la rifinitura di personaggi e props sui primi piani e sulle inquadrature di insieme: dita leggibili su Astolfo, Giovanni, Orlando e Madama Indice, volto e mezzaluna incisa di Indice, gorget e cicatrice di Orlando, dettagli di Carro di Elia e giostra, ampolla e barattolo, gonna e costellazioni del Dimenticatore, Ippogrifo e cavallo cometa, mulino e ambiente dell'Alba.

## Verifiche manuali consigliate

- Riproduzione su GPU reale (60 fps attesi su desktop medio; qualità bassa per hardware modesto).
- Ascolto con voci di sistema disponibili e senza (i sottotitoli restano completi).
- Prova di seek a metà battuta, pausa prolungata, cambio velocità e fullscreen.
- Controllo leggibilità sottotitoli su schermi piccoli e in modalità cinema.

## Limiti noti

- In headless con SwiftShader il frame rate è basso: lo smoke usa attese con timeout ampio e condizioni di stato.
- La sintesi vocale dipende dal sistema operativo/browser (timbro e disponibilità).
- Il fullscreen non è verificabile in Chrome headless (warning non bloccante).

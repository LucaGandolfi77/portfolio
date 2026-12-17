# Changelog

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.
Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.1.0/) e il versionamento è [SemVer](https://semver.org/lang/it/).

## [2.0.0] - 2026-12-17

### Aggiunto

- **Quattro nuove modalità pubbliche** (9 totali prima della segreta):
  - `WORLD TIME`: 8 città (Roma, Londra, New York, Los Angeles, San Paolo, Dubai, Tokyo, Sydney) con ora locale, giorno e offset; `START`/`−`/`＋` cambiano città, `RESET` torna a Roma.
  - `CALENDARIO`: data `GG.MM`, settimana ISO e dettaglio giorno dell'anno / anno con `START`.
  - `METRONOMO`: 40–240 BPM, accento ogni 4 battiti, beep e vibrazione, `START` avvia/ferma, `−/＋` regolano il tempo, `RESET` torna a 120 BPM.
  - `CALCOLATRICE`: display a 8 cifre con supporto a cifre negative e trattini d'errore, operazioni concatenate, decimali e overflow; keypad su schermo e tastiera fisica (`0-9`, operatori, `Invio`, `C`).
- **Beat Lab · Vista 3D**: modale con modello procedurale generato con **Blender 5.3** e renderizzato in 24 frame; drag, frecce, auto-rotazione, pulsante header `Vista 3D`/tasto `V`.
- **Modelli 3D e grafica Blender**: `blender/build_watch.py` genera `models3d/beat-aluminium.glb` (cassa, lunetta incisa, bracciale, pulsanti, LCD con cifre 7 segmenti), `models3d/beat-ufo.glb` (Y2K UFO), 24 frame watch + 16 frame UFO e `graphics/watch-hero.png`; l'immagine Open Graph ora usa il render Blender.
- **Easter egg**:
  - Codice Konami → sblocca la modalità segreta **BEAT RUN**, runner pixel giocabile sull'LCD con salto, ostacoli, punteggio e record persistente.
  - 7 tocchi sulla lunetta/cassa → **Party Beat** (LCD arcobaleno + jingle).
  - Sveglia alle **04:20** → toast e subline `NICE · 04:20`.
  - **@420** → annunciatore `NICE TIME`.
  - 5 tocchi sul modello nella Vista 3D → **Y2K UFO** (secondo modello/frame Blender).
- **Persistenza estesa**: BPM metronomo, città selezionata, sblocco Beat Run e record; nuovi test per fusi orari, calendario ISO, metronomo, calcolatrice e sanitizzazione.
- Precache service worker di modelli `.glb` e di tutti i 40 frame PNG per uso offline completo.

### Modificato

- Layout LCD con contenitore centrale e canvas gioco pixelato; nuovi stili per calcolatrice, keypad, studio 3D e Party Mode.
- Impostazioni con suggerimenti sugli easter egg; aggiornati README, descrizione manifest, immagine Open Graph e smoke E2E.

## [1.1.0] - 2026-12-17

### Aggiunto

- **Snooze sveglia**: durante la suoneria `START`/`Spazio` posticipa l'allarme di 5 minuti; lo stato è mostrato sul display (`SNOOZE · HH:MM`) e conservato nella sessione. Gli altri pulsanti fermano la suoneria.
- **Vibrazione**: nuovo toggle nelle impostazioni e feedback aptico su mobile per pulsanti, avvio/pausa, sveglia e timer.
- **Persistenza modalità**: la schermata attiva viene salvata nelle impostazioni e ripristinata al caricamento.
- **Dissolvenza LCD** al cambio modalità, rispettosa di `prefers-reduced-motion`.
- **Icona maskable dedicata** a piena tela (`icons/icon-maskable-512.png`) e immagine **Open Graph** 1200×630 con meta `og:`/`twitter:`.
- **Test E2E Playwright** (`e2e/smoke.mjs`) con screenshot dei flussi principali e verifica offline.
- **Generatore asset** (`tools/make-assets.mjs`) per rigenerare icone e immagine social da `icon.svg`.

### Modificato

- Suoneria della sveglia ridisegnata (due gruppi di quattro bip alternati con armonica) e suoneria timer a tre chirp crescenti.
- Migliorati i bip dei comandi e la gestione degli indizi del dock durante suoneria e snooze.
- Aggiornati manifest (icona maskable), service worker v1.1.0 e test di logica/contratto PWA.

## [1.0.0] - 2026-12-16

### Aggiunto

- Prima versione stabile della PWA **Beat Aluminium**, omaggio al Swatch Beat Aluminium.
- Interfaccia fedele: cassa in alluminio spazzolato, bracciale a maglie, lunetta incisa con logo e tick, LCD a segmenti con segmenti fantasma, quattro pulsanti laterali (`MODE`, `LIGHT`, `START`, `RESET`), vetro con riflesso e inclinazione 3D.
- Cinque modalità: Internet Time (`@000`–`@999`), ora locale 24/12h, sveglia, cronometro 1/100 s, timer 1–99 minuti.
- Retroilluminazione ciano con spegnimento automatico, suoneria sveglia/timer, bip dei comandi, toggle suoni.
- Pannello di lettura in tempo reale (ora Internet, BMT, ora locale, data, barra di avanzamento dei beat) e dock comandi con suggerimenti contestuali.
- Impostazioni persistenti in `localStorage` (`pf.swatchBeatAluminium.v1`) e supporto completo da tastiera (`M`, `L`, `Spazio`, `R`, `S`, frecce, `Esc`).
- PWA installabile e offline: manifest, icone PNG 192/512/maskable/180, `icon.svg`, service worker versionato con cache shell.
- Test automatici per logica (`.beat`, BMT, formattazione, sveglia, timer, sanitizzazione salvataggi) e contratto PWA.

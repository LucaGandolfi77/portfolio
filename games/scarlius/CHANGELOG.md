# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.3.0] - 2026-12-18 — L'Enigma del Duomo

### Added

- **L'Enigma del Duomo**: nuovo minigioco bonus (scena Phaser `Riddles`, `js/riddles.js`) con 5 indovinelli IT/EN su Fidenza, Via Francigena, Scarlius Inferno, Fibonacci e il classico indovinello del gallo. Targa hotspot nella Sala (anche nel fallback 2D), suggerimenti sugli errori, progressione salvata (`riddles`), premio `Targa del Duomo` nello zaino (`duomo`), card dedicata nel finale e possibilità di rigiocare.
- **Localizzazione completa**: tutti i nuovi testi sono IT/EN; titolo pagina, `meta description`, `h1` accessibile e `aria-label` del canvas seguono la lingua; annuncio della stanza e dell'obiettivo nella regione `aria-live`; toggling lingua aggiorna anche la targa e i metadati.
- **Accessibilità**: viewport zoomabile (rimosso `user-scalable=no`), `prefers-contrast: more` per bordo canvas/opzioni rafforzate, `prefers-reduced-motion` rispettato in sala e negli indovinelli, trascrizione degli indovinelli per screen reader.
- **Test**: `test/data.test.mjs` copre dati, salvataggi v1/v2, migrazione dei nuovi campi, localizzazione IT/EN, indovinelli e quiz; `scripts/smoke-e2e.mjs` guida Chrome headless su mobile 390×844 attraverso toggle lingua, hotspot, risposta errata/corretta a tutti e 5 gli indovinelli, premio, replay, dialogo e screenshot in `screenshots/qa-*.png`.

### Changed

- `SC.S` aggiunge `riddles` e `riddlesDone` (retrocompatibili con i salvataggi v2); `reset()` li azzera.
- Service worker 0.3.0 con `js/riddles.js` nel precache; manifest e README aggiornati a 5 indovinelli; scena `Riddles` registrata in `main.js`.
- Salvataggi: `save()` forza `version: 2` (prima un salvataggio v1 migrato poteva riscrivere `version: 1`) e `load()` non copia più `version` dentro lo stato.

### Fixed

- Swipe involontario di stanza: il `pointerup` del pulsante chiudi degli indovinelli poteva essere letto dalla Sala come trascinamento e cambiare stanza. Il rilevamento swipe ora azzera `startT` su pausa/ripresa e ignora i gesti iniziati in un'altra scena o troppo vecchi (coperto da e2e).

## [0.2.0] - 2026-12-05 — La Notte di Fidenza

### Added

- Nuova direzione artistica **warm late-night neon** con 4 diorami Blender: Sala Principale, Bancone, Bagno e La Playa del Scarlius.
- Personaggi 3D renderizzati come sprite animati: Thomas, Luca, Davide ed Ercole con `idle`, `talk`, `react` e clip firma.
- Busti 3D per i dialoghi con quattro espressioni (neutral, happy, annoyed, shock).
- Oggetti Blender per inventario e minigiochi: bicchiere, chiave, Scarlius Inferno, fusti, bottiglia, palla, console.
- PreloadScene con barra di caricamento e creazione automatica delle animazioni.
- Parallax leggero su fondale e primo piano; ombre e twinkle ambientali.
- Dialoghi con effetto typewriter, tap-to-reveal, ritratti e trascrizione HTML per screen reader.
- La Playa rifatta come cortile del bar: sabbia, luci, palme gonfiabili, piscina, Duomo sullo sfondo. Niente mare: Fidenza è in provincia di Parma.
- Nuovi testi Fidenza in italiano e inglese, riferimenti a Via Emilia, Duomo e torta fritta.
- Salvataggio v2 con migrazione automatica dal v1.
- Service worker aggiornato: pre-cache dei 95 asset Blender e cache `0.2.0`.

### Changed

- Correzione della città: **Fidenza**, non Milano (IT/EN, README, manifest, catalogo).
- Ridisegnata la Playa: non è più una spiaggia marina, ma il cortile dello Scarlius trasformato in spiaggia per la notte.
- Riscritti e rifiniti tutti i 48 nodi di dialogo: joke ripulite, “coma da highlights” → “coma davanti agli highlights”, “due santi impossibili” → “due imprese impossibili”, inglese più naturale.
- Obiettivo e HUD riposizionati per non coprire l'insegna SCARLIUS.
- Minigiochi con sfondi Blender e oggetti renderizzati.
- Inventario con icone 3D al posto delle emoji.

### Fixed

- Il cursore del dialogo non va più sotto il ritratto.
- La Playa non contraddice più la geografia di Fidenza.
- Scenes minigiochi e dialoghi vengono nascosti correttamente al ritorno nella stanza.
- `UI` si aggiorna anche quando viene lanciata prima del primo evento `ui`.
- Il service worker non prova a mettere in cache risposte non-ok.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
- Avventura punta-e-clicca Phaser 3 con 4 stanze, 3 minigiochi, dialoghi IT/EN e PWA offline.

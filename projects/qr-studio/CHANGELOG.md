# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-28

### Added

- Restyle liquid glass completo: hero, tab sticky, card, scanner, risultato, cronologia e toast in vetro; temi Midnight Glass e Opal Glass coerenti con la Project Shell, sfondo liquido animato, sheen e rifrazione SVG progressiva su Chromium desktop.
- Ordine mobile ottimizzato: Contenuto → Anteprima → Stile → Note, così il QR è visibile subito; target ≥44 px, input da 16 px, blur ridotto su mobile.
- Avviso di basso contrasto per colori poco leggibili o primo piano chiaro su sfondo trasparente.
- Caricamento di jsQR solo quando serve (tab Scan, fotocamera o upload), con precache offline.
- Cache di matrice e geometria del preview, canvas dimensionato in base a viewport/DPR (max 800 px) e disegno batched in due passate.
- Cache della preview con debounce + `requestAnimationFrame`, impostazioni cromatiche con salvataggio debounced e flush su uscita.
- Decodifica immagini progressiva 1400 → 2200 px e reset completo dei controlli scanner.
- Nuovi test per payload non validi, contrasto, storage, batch canvas, validazione, focus, lazy jsQR, ordine mobile e offline con scansione.
- Secondo passaggio premium: tilt 3D dell'emblema hero solo su desktop con puntatore preciso, bagliore speculare e riflesso sul vetro del preview, gloss sui pulsanti primari, bordo iridescente e rivelazione animata del QR.
- Performance mobile: blob di sfondo statici (nessuna animazione blur a pieno schermo), blur ridotto, terzo blob e cono di sfondo disattivati; sheen e tilt con `requestAnimationFrame` e nessun listener su touch.

### Changed

- `qr-render.js`: `drawCanvas` accetta forme precompilate, disegna tutte le forme piene in una `fill()` e tutti gli anelli in una `fill('evenodd')`; aggiunte utility `relativeLuminance` e `contrastRatio`.
- `scanner.js`: contesto 2D riutilizzato, decodifica a 720 px, `dontInvert` con `attemptBoth` periodico, pausa con pagina nascosta, vincoli risoluzione ideale anche con deviceId.
- Loop fotocamera basato su `requestVideoFrameCallback` quando disponibile (fallback rAF): il decoder si sveglia solo sui frame video reali.
- Chip tipo e azioni cronologia con event delegation (meno listener); preview sospesa quando si cambia tab e aggiornata al ritorno su Crea.
- Service worker network-first per gli asset same-origin con fallback cache e reload controllato al cambio worker; aggiunto `js/glass.js` al precache.
- Icone PWA e `icon.svg` aggiornate alla palette liquid glass; manifest e `theme-color` aggiornati.
- README, CHANGELOG e versione portati a `0.2.0`.

### Fixed

- Un luogo con campi vuoti non genera più `geo:0,0`; latitudine/longitudine fuori range vengono rifiutate.
- Telefono e SMS con testo senza cifre non generano più payload `tel:`/`sms:` vuoti.
- Il testo fatto di soli spazi non produce più un QR.
- Il cambio tipo contenuto non fa più perdere il focus da tastiera (i chip vengono aggiornati in place).
- Le etichette predefinite (`Text`, `Contact`, `Event`, `Phone`, `Place`…) e il label del telefono sono localizzati e corretti.
- I controlli camera/zoom/torcia vengono nascosti quando la fotocamera si ferma o va in errore.
- Le date non valide in cronologia non fanno più fallire il rendering; il fallimento di scrittura storage viene segnalato.
- Le tab supportano Home/End; il checkerboard trasparenza appare solo quando c'è un QR.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

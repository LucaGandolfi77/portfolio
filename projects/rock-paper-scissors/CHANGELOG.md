# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- **Modello locale vendorizzato**: sostituita la vecchia MediaPipe Hands da CDN
  con `HandLandmarker` di `projects/_vision` (bundle, WASM SIMD/no-SIMD,
  `hand_landmarker.task`): GPU con fallback CPU, una sola mano, modalità VIDEO.
- **Loader con progresso reale**: fasi motore/WASM/modello/init, percentuale e
  MB, download in streaming con cache `CacheStorage` (`rps-vision-v1`) per
  avvio istantaneo e offline ai successivi accessi; retry pulito.
- **Riconoscimento gesti migliorato**: nuovo `js/gesture.js` con geometria 3D
  invariante a rotazione/scala (rapporto punta/PIP e falangi) e
  `GestureStabilizer` temporale con isteresi; gesto congelato allo `SHOOT!`.
- **AI adattiva leggera** in `js/game.js`: regole pure testabili e avversario
  che mescola casualità con contromossa alla frequenza dei round passati, senza
  leggere il gesto live.
- **Interfaccia liquid glass completa**: shell condivisa del portfolio, video
  full-screen con vignettatura, HUD in vetro (hero, scoreboard, sfera AI,
  stato, chip gesto, controlli, privacy), loader glass, pannello errori camera;
  tema chiaro/scuro, responsive mobile-first, EN/IT.
- Test Node per gesture/game/struttura/asset/SW/i18n e test Playwright E2E per
  caricamento locale, round, layout mobile e offline.

### Changed

- Prestazioni: video in `<video>` + overlay canvas trasparente, rimozione
  `willReadFrequently`, inferenza throttled ~18–20 fps su input 384 px con
  backpressure, pausa su tab nascosta/risultato, camera 640×480.
- Rimossi Google Fonts, `top_buttons.js`, handler inline e dipendenze CDN;
  aggiunta shell condivisa, manifest e service worker aggiornati.
- Versione portata a 0.2.0 Alpha e descrizione catalogo aggiornata.

### Fixed

- Risolto il doppio `HandTracker.load()` e i due loop `requestAnimationFrame`
  concorrenti che causavano lag.
- Il modello e il runtime vengono caricati una sola volta e riusati dalla cache.
- Gestione chiara di fotocamera negata/assente con retry dedicato.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

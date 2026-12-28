# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-28

### Added

- Modalità **Tocco** (Tap) con MobileSAM: un tocco su un cane, un animale o un oggetto per scontornarlo. Modulo da ≈ 18 MB scaricato al primo uso e salvato per l'offline.
- Avvio automatico della modalità Tocco quando MODNet non trova persone: l'errore diventa un invito a toccare il soggetto.
- `js/sam.js` con preprocessing, scelta della maschera migliore e decodifica; test Node dedicati.
- Test Playwright con un corgi CC0: tocco, export e funzionamento offline del modulo Tocco.

### Changed

- Pipeline di raffinamento bordi condivisa tra MODNet e MobileSAM; il worker ONNX ospita due pacchetti modello.
- Interfaccia e testi IT/EN aggiornati: nuovo pulsante Tocco nella barra strumenti e pannello dedicato.
- Service worker: i modelli ONNX non vengono più duplicati nella cache della shell.

### Fixed

- Nessuna correzione specifica.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-28

### Added

- Prima versione pubblica documentata: PWA liquid glass per togliere lo sfondo dalle persone sul dispositivo.
- Motore MODNet (ONNX Runtime Web, WASM) con modello e runtime self-hosted, cache offline e avanzamento download.
- Scontorno automatico di una o più persone, raffinamento bordi con guided filter, decontaminazione del colore.
- Sfondi Trasparente, Notte, Avorio, Tramonto, Aurora; bordo Adesivo; confronto con l'originale.
- Pennello di ritocco Cancella / Ripristina con annulla, azzera e dimensione regolabile.
- Export PNG trasparente, JPEG con sfondo, condivisione nativa e download. Interfaccia IT/EN.

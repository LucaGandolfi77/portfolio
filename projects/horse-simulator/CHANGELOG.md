# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-29

### Added

- Restyle completo **Tartan & Turf**: tartan tessuto su testata, tab, banner, certificato e fotofinish; palette racing green/navy/burgundy/ottone/tweed; tema chiaro “Racecard”.
- Cavalli e fantini modellati in **Blender** (`blender/build_royal_horse.py` → `models/royal-horse.glb`) con gerarchia articolata, materiali nominati e animazione del galoppo nel replay.
- 4 ritratti Blender (baio, castano, morello, grigio) usati nel Paddock e nel certificato del vincitore; tag del mantello e nuovo layout delle schede.
- Scena 3D del fotofinish rinnovata: tribuna con palco reale e folla, siepi, aiuole, prato falciato, bunting tartan, striscione d'arrivo, coriandoli e nuova camera “Bordo pista”.
- Fallback procedurale se il GLB non è disponibile.
- Nuove icone PWA locali (192/512/maskable/apple-touch) con cresta tartan di cavallo a ferro di cavallo e corona.
- Test Node sugli asset (GLB, ritratti, service worker, i18n, niente CDN) e test Playwright desktop/mobile.

### Changed

- Adottata la **Project Shell** condivisa del portfolio: rimossi `top_buttons.js` e il toggle lingua interno; tema e lingua passano dal menu del portfolio.
- Font Cormorant Garamond, Three.js e GLTFLoader ora sono **locali** (niente Google Fonts né unpkg); il fotofinish 3D funziona offline.
- Pista 2D rifinita con bunting e tribune tartan, linea d'arrivo bordata e nomi dei cavalli nascosti prima della partenza.
- Export PNG del verdetto ridisegnato con cornice tartan e carta avorio; viewport con zoom consentito e target touch da 44 px.
- Service worker aggiornato con GLB, ritratti, font e vendor; versione `0.2.0`.

### Fixed

- I nomi dei cavalli non si sovrappongono più sulla linea di partenza prima della corsa.
- Il pannello del fotofinish e il certificato restano leggibili su mobile e in tema chiaro.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

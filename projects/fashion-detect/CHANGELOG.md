# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-30

### Added

- **Atelier Prism** (Blender 5.3, `blender/build_fashion_prism.py`): manichino sartoriale in vetro liquido con nastro metrico luminoso, lente focale, anelli di scansione, alone verticale, rail con 3 campioni di tessuto, 3 cartellini, 4 gemme e 14 moti di polvere; render di `hero.webp` 1600×1000, `og.webp` 1200×630, 5 still di stato (`idle`, `scanning`, `analyzing`, `result`, `error`), 3 dettagli (`form`, `swatches`, `focus`), 36 frame turntable, `icon-source.png` e GLB `models3d/fashion-prism.glb`.
- **Visione locale zero-shot**: `js/vision-worker.js` con `Xenova/clip-vit-base-patch32` (q8) in Web Worker via Transformers.js 3.3.1 su WASM; primo download ~153 MB con barra di progresso, pesi in cache del browser, nessun token o upload.
- **Analisi e catalogo demo**: etichette candidate libere (fino a 24) con 5 preset, valutazione combinata utente + catalogo in una chiamata, top-5 con fasce di confidenza e avviso di bassa confidenza, ranking di 6 prodotti demo con illustrazioni locali.
- **Palette e cronologia**: estrazione palette locale (6 colori, nomi IT/EN approssimati), cronologia ultimi 12 scan con miniatura, palette, prodotto e riapertura del risultato salvato; storage `pf.fashionDetect.save.v1` quota-safe.
- **Input foto**: drag & drop, selettore file, fotocamera (`capture="environment"`), esempio demo ciclico, normalizzazione a 1024 px, validazione tipo/8 MB.
- **Stage adattivo**: viewer Three.js locale (`vendor/`) con animazioni e orbite drag/frecce, fallback a turntable 36 frame o still di stato su mobile, SwiftShader, `prefers-reduced-motion` e `saveData`.
- **Liquid Glass rifatto**: font locali Inter + Cormorant Garamond, sprite di icone SVG, rifrazione SVG Chromium, tema chiaro/scuro, responsive, target ≥ 44 px, dialoghi accessibili con focus restituito.
- **PWA e test**: service worker v0.2.0 con precache di shell, moduli, vendor, font, GLB, still, dettagli, 36 frame e prodotti; manifest any/maskable; test unitari (`logic.test.mjs`, `storage.test.mjs`, `structure.test.mjs`) e E2E Playwright desktop/mobile con stub del worker.

### Changed

- Sostituito il prototipo a chiamata diretta Hugging Face (token in `sessionStorage`) con inferenza CLIP locale e rimossa ogni dipendenza da token utente.
- Catalogo demo aggiornato con immagini locali originali (`assets/fashion/products/`), al posto delle immagini Unsplash non più raggiungibili.
- README, CHANGELOG, catalogo e versione portati a 0.2.0; icona SVG e icone PWA/OG rigenerate da `icon-source.png`.

### Fixed

- Dark theme e layout responsive del vecchio prototipo sostituiti da un design system completo con stato offline, errori con retry e gestione quota storage.
- Evitato il doppio download del runtime su richieste cross-origin: service worker solo same-origin, worker creato solo al primo utilizzo.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

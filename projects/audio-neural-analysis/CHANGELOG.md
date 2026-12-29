# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-28

### Added

- **Rifacimento completo Liquid Glass**: onboarding con scena 3D e azioni in vetro, HUD vetro (genere, confidenza, timer, stato AI, lingua, info), gallery generi, pannello rete neurale, dock microfono/file/stop, modale informativa e toast glass; fallback senza `backdrop-filter`, `prefers-reduced-motion`, target touch ≥44px, responsive 320px+.
- **Scena Blender** (`blender/make_neural_core.py` → `models/neural-core.glb`, ~430 KB): nucleo in vetro con sfera interna luminosa, 3 anelli orbitali, 12 nodi feature, 16 neuroni nascosti su sfera di Fibonacci, 4 cristalli di genere, rete di sinapsi e particelle; anteprima `blender/preview.png` e sorgente `blender/src/neural-core.blend`.
- **Renderer Three.js** (`js/scene3d.js`): reattività a energia/bassi, luminosità di nodi feature e neuroni dalle attivazioni, scala/emissione dei cristalli di genere e tinta del nucleo dal genere vincente; qualità adattiva e fallback 2D quando WebGL o il GLB non sono disponibili.
- **Grafica di genere e icone da Blender**: `blender/make_genre_art.py` genera `examples/genre-{rock,classical,jazz,electronic}.png`; `blender/make_icons.py` genera l'icona app in vetro e le icone PWA locali (SVG, 192, 512, maskable, apple-touch).
- **Sintetizzatore demo**: 4 loop sintetici deterministici per genere instradati nell'AnalyserNode e classificati dalla rete; le card genere avviano il rispettivo loop.
- **Architettura modulare**: `js/config.js`, `i18n.js`, `features.js`, `neural.js`, `neural.worker.js`, `audio.js`, `visualizer.js`, `scene3d.js`, `main.js`; training in Web Worker deterministico con seed e fallback main-thread.
- **Visualizzatori**: alone spettro a 72 barre con archi di confidenza, grafo live 12→16→4, 12 barre feature.
- **i18n IT/EN** con persistenza `pf.audio-neural.lang` sincronizzata con `lang`/`site_lang`.
- **Debug hook** `window.__audioNeural` (`getState`, `injectProfile`, `injectFeatures`, `stop`) e test: unitari Node (`features`, `neural`, `glb`, `pwa`) + spec Playwright (`tools/quality/e2e/audio-neural-analysis.spec.mjs`).

### Changed

- `index.html` da single-file a shell pulito con CSS e JS separati; rimossi Google Fonts e dipendenze CDN; palette e tipografia di sistema.
- Feature extraction migliorata: flux spettrale relativo (0..1) e floor nella media geometrica della flatness; profili sintetici ricalibrati sulle distribuzioni reali dei segnali demo (accuratezza held-out 1.0).
- Nuovo service worker versionato con precache di shell, JS moduli/worker, GLB, Three.js vendor, icone e render generi; navigazione network-first con fallback offline e cleanup cache scoped.
- Nuovo manifest PWA con icone locali, descrizione, categorie e colori tema; versione portata a 0.2.0 (Alpha).
- Versione spostata da 0.1.0 a 0.2.0 in `version.json`, README, CHANGELOG e catalogo.

### Fixed

- Aggiunti `<link rel="canonical">`, meta description e singolo `<h1>`; riabilitato lo zoom mobile.
- Rimossi zoom bloccato, emoji nelle icone di controllo e gestione stream/audio incompleta; stop pulisce microfono, buffer e stato UI.
- Gestiti permessi negati (microfono), decodifica file non valida, fine riproduzione file e fallback WebGL/GLB con messaggi in vetro.
- Rimossi i riferimenti legacy a Google Fonts e `top_buttons` (non presenti nel nuovo markup).

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

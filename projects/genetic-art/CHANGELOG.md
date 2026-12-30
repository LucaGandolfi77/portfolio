# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Modello 3D Blender 5.3 **Helix Core** in vetro liquido (`models3d/helix-core.glb`) con doppia elica DNA, 12 sfere-gene, seme centrale, barre dei tratti e piedistallo; pipeline headless `blender/build_helix_core.py`.
- Render Blender in `assets/genetic/`: hero, immagine Open Graph 1200×630, 4 still di stato, 24 frame per il turntable dell'hero e 6 icone vetro dei tipi primitivi; icone PWA any/maskable/apple e favicon rigenerate con `tools/make_icons.py`.
- Hero/onboarding Liquid Glass con Helix Core e turntable interattivo (drag mouse/touch, frecce tastiera, auto-rotazione, `prefers-reduced-motion`) e pulsanti Inizia / Continua.
- Rifacimento completo dell'interfaccia: HUD in vetro sintetico sopra il canvas WebGL, top bar con modalità e azioni, dock genitori, inspector con fitness e azioni, spettrogramma genico, dialoghi `<dialog>` accessibili, bottom sheet mobile con tab Evolvi/Dettagli, toast, tooltip e scorciatoie tastiera.
- Three.js r170 e addon (`OrbitControls`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, `ShaderPass`, `Pass`, `MaskPass`, shader) vendorizzati localmente in `vendor/three/`; rimosso unpkg/CDN.
- Codice modulare: `genome.js` puro (random, crossover con riparazione parent, mutazione, URL codec base64url, import/export genoma v2, features, fitness, nomi latini, `strokesToGenome`), `storage.js` v2, `export.js`, `audio.js`, `glass.js`, `turntable.js`, `stage.js`, `ui.js`, `main.js`.
- Storage `pf.genetic.save.v2` con migrazione automatica dai vecchi `ga_*`, sanitizzazione, cap lineage (240) con preservazione preferiti/diorama e gestione quota.
- Export PNG (con ripristino renderer/camera), SVG vettoriale con nuovo builder testabile, genoma JSON v2, link condivisibile retrocompatibile; import da file e da hash.
- PWA offline con manifest, icone, service worker versionato e precache di shell, moduli, vendor Three, GLB, still, 24 frame e 6 icone tipo; splash legacy aggiornato come stub conforme.
- Strumento `tools/check-links.mjs`; test unitari (`logic-test.mjs`, `storage.test.mjs`, `structure.test.mjs`) e suite E2E Playwright desktop + mobile.

### Changed

- Autopilota guidato da `settings.speed` e in pausa con hero/dialoghi/tab nascosta; reset mondo con modale glass al posto di `confirm()`; DPR adattivo e pausa rendering quando la tab è nascosta.
- Tema e lingua gestiti dal Project Shell condiviso (rimossi i controlli duplicati); l'app sincronizza `project:langchange` e `data-theme`.
- Il catalogo del portfolio e `data/catalog.json` puntano ora all'app `projects/genetic-art/index.html`.

### Fixed

- Eliminato l'ID duplicato `countLabel` (errore audit), aggiunti `<h1>`, canonical, meta Open Graph, Project Shell e manifest; risolti i rilievi audit su `index.html` e sullo stub legacy.
- Dispose completo di geometrie/materiali/texture in `clearDyn`; gomma del disegno anche al tap; limite di 24 forme; `strokesToGenome` non scrive più fuori dai limiti; audio resiliente; URL codec robusto con `TextEncoder`/`TextDecoder`.
- Nomi latini stabili rispetto al roundtrip del link tramite hash quantizzato.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.

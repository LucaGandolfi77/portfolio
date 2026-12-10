# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.1.0] - 2026-12-10

### Added

- Prototipo RTS medievale mobile-first: economia a quattro risorse, popolazione, costruzione su griglia, età, tecnologie, combattimento a counter, nebbia di guerra a tre stati e IA da schermaglia.
- Simulazione a passo fisso (15 Hz) disaccoppiata dal rendering Three.js interpolato a 60 FPS.
- Pathfinding A* in un Web Worker dedicato, con fallback sincrono per i test.
- Spatial hash per separazione unità, acquisizione bersagli e picking.
- Renderer Three.js con InstancedMesh, shader del terreno che campiona la nebbia, team-color via `onBeforeCompile`, overlay 2D per barre vita e minimappa interattiva.
- HUD contestuale: risorse, età, timer, contadini inattivi, selezione, comandi, coda di produzione, tecnologie, pose, guarnigione.
- Controlli touch con Pointer Events: pan, pinch zoom, tap, doppio tap, selezione a riquadro, attacco-movimento, posizionamento edifici con anteprima.
- Asset 3D low-poly generati in Blender (`blender/build_assets.py`) con maschera team-color nei vertex color e fallback procedurali Three.js.
- Audio procedurale Web Audio con rate limiting e feedback aptico.
- PWA: manifest, service worker con precache di GLB/CSS/JS, icone generate senza dipendenze, layout landscape-first con safe-area e prompt per il portrait.
- Salvataggio e ripresa della schermaglia in `localStorage`, con normalizzazione dei dati.
- Test Vitest su griglia, A*, simulazione, economia, età e serializzazione.

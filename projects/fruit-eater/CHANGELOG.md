# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.3.0] - 2026-12-28

### Added

- Complete **Liquid Glass** restyle: aurora backdrop, glass topbar, brand pill, score capsule, face/hint pill, floating glass control dock and glass loading/error cards.
- Ten original **2D fruit emojis** (`js/fruit-sprites.js`), drawn as vector sprites at **exactly 10% transparency (alpha 0.90)** through `js/emoji2d.js` — never lower, no fades on the fruit itself.
- Local **FaceMesh** via shared `projects/_vision` runtime and `face_landmarker.task` with `getUserMedia` and a custom render loop; glass mouth target, soft cyan lip and face contours.
- Camera error recovery card with **Try again**, camera switching, mode toggle 2D/3D, score bump animation.
- New liquid-glass app icon and local manifest icons (192/512/maskable/apple-touch).
- Node unit tests for sprites, alpha rule and PWA assets; Playwright E2E covering boot, 2D/3D toggle, camera switch, denied-camera retry, alpha 0.90 pixel check and offline play.

### Changed

- Split the single HTML file into `styles.css`, `js/main.js`, `js/fruit-sprites.js` and `js/emoji2d.js`.
- 3D Blender fruits (`models/fruits.glb`, `blender/make_fruits.py`) unchanged; Three.js overlay now sits under the new HUD.
- Best score migrated to `pf.fruit-eater.best` (reads legacy `fruit_eater_best` once).
- Service worker fixed (`__VERSIONED_BUILD_ID`) and now precaches app shell, FaceMesh runtime/model, Three.js modules and the GLB for true offline play.
- Removed legacy `top_buttons.js`, unpinned MediaPipe CDN scripts and zoom-blocking viewport.

### Fixed

- 3D/2D mode toggle and popup mirroring on the front camera remain intact with the new render loop.
- Offline FaceMesh startup (WASM root path normalization).

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- Ripristinato come progetto autonomo in `projects/fruit-eater/`.
- Modalità 3D con 10 frutti modellati in Blender (`blender/make_fruits.py` -> `models/fruits.glb`) e renderizzati con Three.js (`GLTFLoader`), con toggle istantaneo tra **2D Emoji** e **3D Blender**.
- Salvataggio Best Score in `localStorage`.

### Fixed

- Corretto il posizionamento orizzontale dei popup `+10` quando la fotocamera frontale è specchiata (`mirrored`).

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata (in `projects/mesh-camera2/`).

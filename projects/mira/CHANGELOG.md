# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.2.0] - 2026-12-04

### Added

- HANDS lens category with **Air Draw** and **Nail Art**. Air Draw adds lazy `HandLandmarker` (7.5 MB), index-finger drawing, pinch-to-lift, six colours, brush size, undo and clear. Nail Art reuses the existing design presets, back-of-hand detector and nail renderer. Both are composited into captures and the shareable stack.
- Pure `hands.js` module with hand span, pinch detection, landmark mapping, primary-hand selection and a capped Air Draw stroke store.
- Lazy hand-model loading with a clear status, runtime service-worker cache and retry on failure.

### Changed

- Lens manifest now carries a `tracking` profile; face and hand detection are mutually exclusive per lens, while looks keep stacking.
- MIRA version and PWA cache bumped to 0.2.0.

## [0.1.0] - 2026-12-04

### Added

- Prima versione di MIRA: camera unica, 30 lenti FACE//LAB, 15 sticker, 20 look WebGL da RAVE e Camera Tracker, stacking lente + look, link condivisibili.
- Scan mode con telemetria 478 punti, smile score, palette stagionale on-device e style card 1080×1350.
- Snack Attack: fusione del gioco Fruit Eater / Hand Tracker con input a bocca.
- Studio con mirror, flip, griglia, timer, scatto JPEG, galleria locale, ricevuta privacy e lettura del peso dell'ultimo scatto (da Camera Compression).
- PWA installabile con service worker versionato; asset MediaPipe condivisi da `projects/vision-lab`.

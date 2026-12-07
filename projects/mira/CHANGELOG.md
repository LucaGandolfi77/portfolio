# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.7.0] - 2026-12-07

### Changed

- **One effect at a time.** The 24 colour filters and the 15 stickers are now effects in the same carousel and browser (FILTERS and STICKERS categories), next to "No effect". A photo carries exactly one effect; nothing from the previous effect is combined with the next.
- **Full teardown on every change.** Switching effect clears the filter shader, the CSS filter on the video, particles, trails, the 3D pose, Air Draw strokes, puppet rigs, the game, the palette result, the portrait mask, sticker drags and hints. Model packs still load only when an effect needs them.
- **Face-anchored overlays.** Classic lenses, animals, monsters, emoji, retro effects, stickers, Bobblehead, Jelly, Brainstorm, Bubble and Rainbow are drawn in a face frame: they move, rotate and scale with the head and mirror with the view. Before, they were screen-aligned and sized from the screen height. Measured with a posed test camera, the overlay centre error on a 20° head tilt drops from 11–14 % to 0.5–1.6 % of the face height.
- **Steadier tracking**: a light landmark filter removes jitter without lagging behind real movement; effects without per-face state draw on up to two faces.
- Swiping the viewfinder now moves the effect carousel; the Filters button opens the browser on FILTERS.
- Shared links carry one effect. Links from 0.6.0 (`?lens=…&look=…&stickers=…`) still open: the lens wins, then the look, then the first sticker.

### Fixed

- Face tracking stopped for good after flipping the camera: the 0 × 0 frame during the switch put the MediaPipe graph into a permanent error state. Detectors now skip frames until the new stream has a size.
- The rear camera was mirrored like the front one.
- "Giant eyes" painted a miniature of the whole frame inside each eye.
- The rainbow appeared on unrelated effects, including Hex Shades.
- Head pose had yaw, pitch and roll swapped, and on 16:9 video the roll was distorted (a real 20° read as about 32°).
- "Fire mouth" started from the centre of the face instead of the mouth.

### Tests

- New end-to-end suite `tools/quality/e2e/mira-effects.spec.mjs` with a controllable fake camera (the repository portrait, posed by the test): teardown after each effect family, anchoring thresholds for position, tilt and scale, rear-camera mirroring and two faces.

## [0.6.0] - 2026-12-06

### Added

- **New camera shell**: full-screen viewfinder, swipeable effect carousel around a centred shutter (drag the shutter to scroll, tap to shoot), side rail with camera flip, flash (torch where supported, screen flash otherwise), 3 s / 10 s timer and grid.
- **Liquid-glass UI**: translucent controls with blur, thin luminous edges and highlights, press and focus states; light, dark and automatic themes; solid fallbacks when `backdrop-filter` is missing or reduced transparency / higher contrast is requested; reduced motion respected; phone safe areas.
- **Capture preview**: after each shot a preview sheet with save, Web Share (where the browser can share files) and delete; local gallery of the last 12 shots.
- **Quick gestures** on the viewfinder: swipe left/right for the next colour filter, swipe up for the effect browser, double tap to flip the camera, pinch to zoom (1×–4×).
- **3D props** built by a headless Blender script (`blender/build_props.py`): Party Cone, Hex Shades, Astro Helmet, Quack (the lower bill opens with your mouth) and Orbit Gems. A custom WebGL renderer follows head rotation from the face matrix and hides what sits behind the head.
- **Expression effects**: Bloom (smile to grow flowers), Bubble (puff your cheeks, POP!), Wink (hearts and blush on a wink), Storm Mood (frown for rain and lightning), Snow Cap (snow piles up; shake your head to clear it).
- **Comic distortions**: Bobblehead, Big Nose, Jelly Face.
- **Scenes**: Deep Space and Comic Pop background replacement, Ghost Echo trails, plus Aura and Soft Focus moved here.
- **Five colour filters**: Sorbet, Lagoon, Duo Pop, Night Scope, Prism (25 looks in total).
- **On-demand model packs** (`js/models.js`, `js/vision.js`): nothing heavy downloads when the app opens or the camera starts. AI engine, face, hand, portrait and 3D-prop packs download only when a selected effect needs them, with a progress ring and Cancel; files are cached in `mira-models-v1` for reuse and offline use and shared between effects. A restored or shared effect asks before downloading. Studio lists the packs and can delete them.
- Tests for model packs, gestures and the new effects; rewritten MIRA end-to-end test that checks network requests.

### Changed

- The MediaPipe runtime and models are no longer precached by the service worker; it only keeps the app shell.
- Lens categories reorganised (3D props, faces, comic, scenes, play); "None" is now "No effect".

### Fixed

- Tapping a far effect in the carousel no longer selects (and downloads) the effects it slides past.
- Swipes are timed from the input event, so a busy frame does not turn a quick swipe into a slow one.

## [0.5.0] - 2026-12-04

### Added

- **Neural render** in Studio from Neural Style Studio: five optional ONNX styles (Candy, Mosaic, Rain Princess, Udnie, Pointillism), lazy runtime/model download, on-device inference and 320×320 PNG export.
- Shared `_vision/neural` pack (`neural.js`, `pipeline.js`, `styles.js`).
- "Now in MIRA" catalogue link for Neural Style Studio; its original URL stays live.

### Changed

- MIRA version and PWA cache bumped to 0.5.0.

## [0.4.0] - 2026-12-04

### Added

- **Aura** and **Soft Focus** PORTRAIT lenses: local selfie segmenter (244 KB), aurora halo outside the subject and sharp subject over a blurred background.
- PORTRAIT lens category and on-device mask compositing: the background is replaced/blurred while the person stays sharp over any look.
- "Now in MIRA" catalogue link for Aura Camera; its original URL stays live.
- Lazy portrait-model loading with a clear status and runtime cache.

### Changed

- Lens manifest now supports face, hands and portrait tracking profiles; only one detector runs at a time.
- MIRA version and PWA cache bumped to 0.4.0.

## [0.3.0] - 2026-12-04

### Added

- **Nail Art** HANDS lens: six presets, back-of-hand detection and the original nail renderer from Nail Art AR.
- **Puppet** HANDS lens: Virtual Puppeteer's 12 characters, rig and renderer, with pinch-to-talk and peace-to-switch.
- Snack Attack input selector: mouth or hand. In Hand mode the same game reads the index fingertip and catches fruit with a pinch.
- "Now in MIRA" catalogue links for Air Canvas, Nail Art AR and Virtual Puppeteer; their original URLs stay live.
- Lazy hand-model loading reused by all three HANDS lenses and the hand game, with a clear status and runtime service-worker cache.

### Changed

- Lens manifest now carries a `tracking` profile; face and hand detection are mutually exclusive per lens, while looks keep stacking.
- MIRA version and PWA cache bumped to 0.3.0.

## [0.2.0] - 2026-12-04

### Added

- HANDS lens category and **Air Draw**: lazy `HandLandmarker` (7.5 MB), index-finger drawing, pinch-to-lift, six colours, brush size, undo and clear. Strokes are composited into captures and the shareable stack.
- Pure `hands.js` module with hand span, pinch detection, landmark mapping, primary-hand selection and a capped Air Draw stroke store.
- Lazy hand-model loading with a status, runtime cache and retry on failure.

## [0.1.0] - 2026-12-04

### Added

- Prima versione di MIRA: camera unica, 30 lenti FACE//LAB, 15 sticker, 20 look WebGL da RAVE e Camera Tracker, stacking lente + look, link condivisibili.
- Scan mode con telemetria 478 punti, smile score, palette stagionale on-device e style card 1080×1350.
- Snack Attack: fusione del gioco Fruit Eater / Hand Tracker con input a bocca.
- Studio con mirror, flip, griglia, timer, scatto JPEG, galleria locale, ricevuta privacy e lettura del peso dell'ultimo scatto (da Camera Compression).
- PWA installabile con service worker versionato; asset MediaPipe condivisi da `projects/vision-lab`.

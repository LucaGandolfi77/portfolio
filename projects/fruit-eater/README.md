# Fruit Eater

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A Liquid Glass FaceMesh arcade: catch falling fruit with your mouth. Everything runs on-device — the face landmark model, the 2D sprites and the 3D assets are served locally, so the game also works offline.

## Features

- **Liquid Glass UI**: aurora backdrop, translucent glass topbar and brand pill, score/best capsules, face status pill, floating control dock and glass loading/error cards.
- **2D Emoji Mode**: ten original vector fruit sprites (`js/fruit-sprites.js`, rendered via `js/emoji2d.js`) drawn at **exactly 10% transparency (`alpha = 0.90`)** — never lower, with no fade or CSS opacity on the fruit itself.
- **3D Blender Mode**: toggleable 3D mode rendering 10 stylized 3D fruits sculpted in Blender (`blender/make_fruits.py` → `models/fruits.glb`) via Three.js with real-time tumbling, studio lighting and depth.
- **Local FaceMesh**: MediaPipe `FaceLandmarker` loaded from `projects/_vision` (`vision_bundle.js`, WASM and `face_landmarker.task`), with cyan lip and face-oval contours, a pulsing mouth target and `+10` score popups.
- **Camera Controls**: front/rear camera switching with automatic mirroring and counter-mirrored score popups.
- **Score & Best**: live score, animated bump, and Best Score persisted in `localStorage` under `pf.fruit-eater.best` (migrates the legacy `fruit_eater_best` key).
- **Offline PWA**: versioned service worker precaches the app shell, FaceMesh runtime/model, Three.js modules and the GLB; local manifest icons (192, 512, maskable, apple-touch, SVG).
- **Error Recovery**: denied/unavailable camera shows a glass error card with a **Try again** action; 3D falls back to 2D if WebGL or the GLB is unavailable.

## Controls

- **Restart** clears the field and resets the score.
- **Switch Camera** toggles front/rear camera.
- **2D / 3D** switches between the custom sprites and the Blender models (disabled if 3D assets cannot load).

## Development

- `node --test projects/fruit-eater/test/fruits.test.mjs` — unit tests (sprites, alpha rule, PWA assets).
- `npx playwright test e2e/fruit-eater.spec.mjs` (from `tools/quality`) — E2E boot, 2D/3D toggle, camera switch, denied-camera retry, alpha 0.90 pixel check and offline play.

## Structure

- `index.html`, `styles.css` — page markup and Liquid Glass styling.
- `js/main.js` — camera loop, local FaceMesh tracking, collision, score and 3D overlay.
- `js/fruit-sprites.js`, `js/emoji2d.js` — custom 2D emoji sprites and strict alpha 0.90 renderer.
- `models/fruits.glb`, `blender/make_fruits.py` — 3D fruit assets and their Blender source.
- `icons/`, `manifest.webmanifest`, `sw.js` — PWA assets and offline cache.

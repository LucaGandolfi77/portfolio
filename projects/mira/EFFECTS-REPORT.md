# MIRA — effects audit (0.6.0 → 0.7.0)

Working report, updated as the audit goes. Italian summary at the end.

## 1. Inventory (state found in 0.6.0)

### Layers on screen (bottom → top)

| Layer | What paints it | Cleared how (0.6.0) |
| --- | --- | --- |
| `<video id="camera">` | camera stream, CSS mirror + zoom, **CSS `filter` of the lens** | `updateLensFilter()` on lens change |
| `<canvas id="lookCanvas">` | WebGL colour **filter** ("look") pass of the video, same CSS filter as the video | only by picking another look; independent of the lens |
| `<canvas id="fxCanvas">` | 2D overlay: warps, overlays, fun FX, 3D props (blitted from an offscreen WebGL canvas), stickers, reaction particles, portrait scenes, game, scan mesh | `clearRect` every frame |
| `<canvas id="handCanvas">` | hand skeleton | `clearRect` every frame |
| DOM trays | hand tray, scan HUD, game HUD, load pill, hint | toggled by `updateHandTray` / `updateModeUI` |

### Three independent selections (the root of the "leftovers")

1. **Lens** (`S.lens`, 54 entries in `lenses.js`, the carousel).
2. **Look / colour filter** (`S.look`, 25 entries in `looks.js`), chosen in a separate Filters tab or by swiping the viewfinder. It **stays on** across lens changes.
3. **Stickers** (`S.stickers`, a *set* of 15 emoji), toggled in a Stickers tab. They **stay on** across lens changes and even force face tracking (and the face-model download) on "No effect".

So in 0.6.0 a photo could carry, e.g., *Kitty + Cyberpunk + crown + glasses*, and switching the carousel only replaced the first part.

### Effects by family

| Family | Count | Model packs | How it draws | Per-effect state |
| --- | --- | --- | --- | --- |
| 3D props (`prop3d`) | 5 | face + props | `mesh3d.js` WebGL, pose from facial matrix + landmarks | `PropRenderer.pose` (smoothed) |
| Expressions (`fun`) | 5 | face | `fun.js` particles / shapes | `FunFX` (particles, bubble, storm, flakes, cap…) |
| Comic (`fun`) | 3 | face | `fun.js` cut-outs of the face pixels | `FunFX.spring`, temp canvases |
| Scenes (`portrait`) | 5 | segment | `drawPortraitOverlay`, selfie mask | `portraitMask`, `FunFX.echo` canvases, stars |
| Classics (`warp` / `overlay`) | 10 | face | `effects.js` pixel warp of the face box + vector extras | none |
| Animals (`overlay`) | 4 | face | `effects.js` vector shapes | none |
| Monsters | 4 | face | vector shapes + CSS filter | CSS filter on video |
| Psychedelic (`warp`) | 4 | face | pixel warp | none |
| Reactive (`reaction`) | 4 | face | `reactions.js` particles | `ReactionSystem.particles` |
| Hands | 3 | hands | `_vision/hands` | AirDraw strokes, puppet rigs, nail renderer |
| Retro (`warp`) | 3 | face | pixel warp + CSS filter + text | CSS filter |
| Play (`mode`) | 2 | face (or hands) | scan HUD + mesh, Snack Attack game | `S.game`, `S.palette` |
| Colour filters (looks) | 25 | none | `look-engine.js` WebGL full-frame shader | `lookEngine.style` |
| Stickers | 15 | face | `props.js` emoji text | `S.stickers`, `S.offsets` |

Models are fetched by `models.js` only when an effect needs them (`packsFor`).

## 2. What changed in 0.7.0

- **One selection.** Colour filters (24, from `looks.js`) and stickers (15) are generated as effects in `lenses.js` (`kind: 'filter'` / `kind: 'sticker'`, categories FILTERS and STICKERS). `S.look` and `S.stickers` are gone; the carousel, the browser, swipes and shared links all pick one effect.
- **Teardown.** `teardownEffect(previous, next)` in `main.js` runs on every change and clears the colour pass, the CSS filter on video and look canvas, fun particles / flakes / echo frames / bubble, reaction particles, the 3D prop pose, Air Draw strokes, puppet rigs, the game, the palette result, the portrait mask, a sticker drag and any hint.
- **Face frame.** `faceFrame(lm, layout)` builds a frame from smoothed landmarks (centre, roll on screen, face width / height, mirror). Warps, vector overlays, stickers, fun FX and reactions draw inside it, so they follow position, roll and scale; before they were screen-aligned and sized from the screen height.
- **Landmark filter** against jitter, and up to two faces for effects without per-face state.
- **Camera switch.** `videoFrameReady()` keeps the detectors off the 0 × 0 frames of a camera switch (see 4).
- **Links.** `stack.js` encodes one effect; 0.6.0 links resolve to one effect (lens, then look, then first sticker).

## 3. Anchoring, measured

Test camera: `tools/quality/e2e/helpers/mira-fake-camera.js` paints the repository portrait as a head the test can move, tilt (roll) and scale; `mira-measure.js` takes the centre of mass of everything painted on `#fxCanvas`. Reference pose: centre, upright, face 52 % of the frame height. For each pose the expected overlay centre is the reference offset moved, rotated and scaled like the face. Error = distance from the expected centre in face heights. Desktop Chromium, 1280 × 720, one browser at a time. Same harness and same URLs for both versions (`?lens=dog`, `?lens=robot`, `?stickers=crown`, `?lens=bobble`).

| Effect | Pose | 0.6.0 error | 0.7.0 error |
| --- | --- | ---: | ---: |
| Doggo | tilt +20° | 0.115 | 0.011 |
| Doggo | tilt −20° | 0.111 | 0.016 |
| Doggo | tilt + smaller | 0.095 | 0.008 |
| Robot | tilt +20° | 0.133 | 0.005 |
| Robot | tilt −20° | 0.128 | 0.010 |
| Robot | tilt + smaller | 0.111 | 0.005 |
| Crown sticker | tilt +20° | 0.143 | 0.008 |
| Crown sticker | tilt −20° | 0.138 | 0.015 |
| Crown sticker | tilt + smaller | 0.121 | 0.006 |
| Bobblehead | tilt +20° | 0.036 | 0.018 |
| Bobblehead | tilt −20° | 0.032 | 0.019 |
| all four | move left / right, smaller | ≤ 0.012 * | ≤ 0.017 |

\* Except the first move of 0.6.0 (to the left): 4 s later Doggo and Robot were still off by 0.15–0.22 and the painted area of three effects was 11–28 % of normal. 0.7.0 shows neither.

Painted area relative to the face area stays within 0.98–1.07 in 0.7.0 for every pose; in 0.6.0 it grew by 13–21 % on a tilt (the overlay did not rotate, so its axis-aligned box grew).

The end-to-end suite fails if any pose of Crown, Doggo, Glasses or Robot is off by 0.10 or more, or if the painted area leaves 0.6–1.6 of the expected size.

## 4. Bugs found and fixed

| Bug | Cause | Fix |
| --- | --- | --- |
| Tracking never came back after flipping the camera (0.6.0 too) | the 0 × 0 frame during the switch reached MediaPipe; "ROI width and height must be > 0" leaves the graph in a permanent error state | detectors run only on frames with a size, and not while the stream is switching |
| Rear camera mirrored | mirror applied regardless of facing | mirror only when the front camera is in use |
| "Giant eyes" painted the whole frame in each eye | `drawImage(frame, x, y, w, h)` scales the whole frame into the eye circle | sample the eye region and magnify it with a soft edge |
| Rainbow on unrelated effects (Hex Shades…) | `drawTiltRainbow` ran for every face effect whenever the head tilted | drawn only by the Rainbow tilt effect, anchored to the head |
| Head pose yaw / pitch / roll swapped; roll distorted on 16:9 | Euler order and landmarks normalised per axis | correct order; roll from pixel-space eye line (20° no longer reads as 32°) |
| "Fire mouth" from the face centre | particles spawned at the face box centre | spawned at the mouth of the face frame |

## 5. Tests

- Unit: `node --test projects/mira/tests/*.test.mjs`, 65 / 65.
- `tools/quality/e2e/mira.spec.mjs` (updated to one effect): model packs on demand, cancel, browser and filters, scan, game, capture, hands, shared links incl. 0.6.0 links, phone layout. 6 / 6 desktop, phone layout on the iPhone 13 profile.
- `tools/quality/e2e/mira-effects.spec.mjs` (new): teardown after 11 effect families, anchoring for 4 effects × 6 poses, rear camera, two faces. 7 / 7.
- Visual sweep: all 92 effects captured at 1280 × 720 and on the iPhone 13 profile with the head tilted by 10°. No page errors; every effect was the one selected; face overlays tilt with the head; filters, scenes and hand effects run without face tracking, as designed.

## 6. Limits

- **Yaw.** MediaPipe barely sees the yaw the fake camera simulates by warping a flat photo (1–5° measured for 23° posed), so the horizontal head turn of the 3D props is not measured here.
- **Real devices.** Everything above runs in headless Chromium with a synthetic camera. A real phone, Safari / iOS and real lighting were not tested.
- **Two faces** are tested for presence on both halves of the frame, not for per-face anchoring error.

## Riepilogo (italiano)

Nella 0.7.0 MIRA applica **un solo effetto alla volta**: filtri colore e sticker sono diventati effetti del carosello, e a ogni cambio tutto ciò che l'effetto precedente aveva lasciato (filtro, particelle, scie, posa 3D, disegni, partita, maschera…) viene rimosso. Gli overlay sul volto ora **seguono posizione, inclinazione e dimensione** della testa: con la testa inclinata di 20° l'errore scende da 11–14 % a 0,5–1,6 % dell'altezza del volto. Corretti anche la fotocamera posteriore specchiata, il tracciamento che si bloccava per sempre dopo il cambio di fotocamera, "Giant eyes", l'arcobaleno fuori posto, la posa della testa e "Fire mouth". Non verificati: telefono reale, Safari e la rotazione orizzontale (yaw) degli oggetti 3D.

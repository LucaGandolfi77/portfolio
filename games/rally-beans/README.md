# Rally Beans: Air Tennis

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Prototype<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Play tennis with your hand as the racket. The camera reads your body **on your device** (nothing is
recorded or uploaded) and a toy-like Bean copies your swing. Inspired by the pick-up-and-play feel of
motion-controlled sports games, with original characters and courts.

**Status: tracking prototype (milestones M1 + M2 of the plan).** There is no court yet: you can calibrate,
choose your racket hand and watch every swing being classified. The match, the Blender courts and the
modes come in the next milestones.

Play: <https://lucagandolfi77.github.io/portfolio/games/rally-beans/>

## What you can do today

1. **Play with the camera**: stand 2 m from a webcam (or hold the phone at arm's length) so that shoulders
   and hips are in frame. Use **Seated** for a close, upper-body view.
2. **Raise the hand you want to play with** above your head for 0.6 s. That becomes your racket hand, so left-handers
   need no menu. (**⇄ Hand** swaps it later.)
3. **Swing once like a forehand**: its peak speed becomes *your* reference, so a gentle swing and an energetic one
   both reach full power.
4. Swing: the screen names the shot, e.g. *Forehand · Topspin · 112%*.
5. No camera, or permission denied? **Play without a camera** and swipe: the same classifier runs on swipes.

| Shot | How it is recognised |
|---|---|
| Forehand / Backhand | the swing peaks on the racket-hand side of your body / on the other side |
| Topspin / Slice / Flat | the hand moves clearly up / down / level through the contact |
| Smash | the wrist is above your nose at the peak |
| Lob | slow swing (under 55% of your reference) going up |
| Drop shot | very slow swing (under 40% of your reference) |
| Power | peak speed / your reference, 30% to 140%; above 120% is a power shot |

## How it works

```
camera -> Pose Landmarker (lite) -> One-Euro smoothing -> body space
          (shoulder midpoint = origin, shoulder width = 1, +y up, +x = your right)
       -> SwingDetector (speed -> swing -> peak -> classification) -> event {side, spin, kind, power, tPeak}
```

| File | Role |
|---|---|
| `js/body.js` | landmarks to body space: works at any distance from the camera |
| `js/filters.js` | One-Euro filter (little lag on fast swings, no jitter at rest) |
| `js/swing.js` | **pure** swing detector and classifier |
| `js/calibration.js` | framing, hand selection by raising it, practice swing |
| `js/session.js` | glue: calibration + detector for one input source |
| `js/fallback-input.js` | swipes as body-space samples (same detector) |
| `js/tracker.js`, `js/camera.js` | MediaPipe loop (own timer, adaptive 30/20 fps), camera access |
| `js/overlay.js`, `js/main.js` | drawing and the sandbox UI |

The MediaPipe runtime (`projects/vision-lab/js/vendor/mediapipe/`) and the pose model
(`projects/tracker/model/pose_landmarker_lite.task`) are **shared** with other apps of the portfolio instead of
being copied (about 25 MB); change `VENDOR` and `MODEL` in `js/tracker.js` to vendor them here. The service worker
caches them on first use, so the game works offline afterwards.

## Tests

```bash
node --test games/rally-beans/test/*.test.mjs
```

The swing classifier is tested against JSON fixtures of landmark samples. The committed ones are **synthetic**
(`node games/rally-beans/test/_make-fixtures.mjs` regenerates them). To add real ones, open `index.html?dev`,
choose the shot, press **Rec 3 s**, swing, and drop the downloaded file into `test/fixtures/` after filling its
`expect.events` block.

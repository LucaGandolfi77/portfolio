# Rally Beans: Air Tennis

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`1.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Play tennis with your hand as the racket. The camera reads your body **on your device** (nothing is
recorded or uploaded) and a toy-like Bean copies your swing. Inspired by the pick-up-and-play feel of
motion-controlled sports games, with original characters and courts.

**Status: stable (every milestone of the plan is built).** You can calibrate, choose your racket hand and play the **World Tour**
(six courts, six Beans to beat, a final boss), **Quick Match**, three **training** modes and a **Daily Challenge**. Progress is saved on your device.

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

## Courts and characters (M5, Blender)

The Bean and the courts are built by Python scripts for Blender (`blender/`, see its README) and exported as GLB into `models/`
(courts about 0.2 MB and 3k triangles each, the Bean 0.05 MB). The models carry **data** as glTF extras: the surface (hard or clay
changes the bounce and the grip of the ball), the sky and fog, spawn points, which parts are the net or the wall. If a model fails to load,
the game builds the same court and Bean in code and keeps playing. First load is about 9 MB gzipped (the tracker is most of it), checked by a test.

## Two players and party modes (M11)

- **2 players** (Quick Match, *Players*): you keep your input (camera or swipes); the **top 40% of the screen** is the second player, who swipes there with their
  own swing detector and their own timing ring (orange). The far player hits back towards you and their left and right are mirrored. No rating is recorded.
  Two bodies in one camera are **not** supported yet.
- **Party modes**, also against the computer: **Hot Ball** (+6% speed per hit), **Power-ups** (each rally may carry one: big racket, slow motion, turbo balls,
  ghost ball), **Gravity** (a random gravity between points) and **Chaos** (all of them).

## Wardrobe and achievements (M10)

- **Bean tab**: eight colours, six hats (cap, headband, crown, Moon helmet, headphones, sunglasses) and three rackets (classic, wooden, neon), shown on a
  turning preview of your Bean. Hats and rackets are modelled in Blender (`blender/make_gear.py` -> `models/gear.glb`, items carry `slot` / `item` extras);
  the look is saved and worn in every match. Without the gear model the colour still works.
- **21 achievements** (first win, first ace, 50 perfect timings, 25 and 50 in a row at the wall, 150 km/h serve, beat Nonna without losing a game, all six Beans,
  a win on every court, the Final, ranks, streaks...). Each shows a toast; most unlock a wardrobe item, and every item can be earned.

## Tutorial and difficulty (M9)

- **Tutorial**: offered to new players on the hub and always available under Training. Five steps, each advancing from what you do: welcome, one swing,
  three returns at the wall (a missed ball resets the count), a serve into the box, then a topspin and a slice. It plays on the forgiving level and can be skipped.
- **Difficulty** (Easy / Normal / Hard chips on the hub, saved): scales the timing windows (x1.35 / x1 / x0.8) and the opponent (speed, aim error, running).
  Easy caps the Tour at 2 stars per match.
- **Tuning panel** (`?dev`): sliders for the camera latency, the timing windows and the opponent's error, to calibrate with a real camera.

## Sound and line judge (M8)

All sounds are synthesised with WebAudio (no audio files): the racket pock differs for topspin, slice and smash and is brighter on a perfect
timing; the bounce depends on the surface (dry on hard, dull on clay and sand, muffled on snow, slow on the moon); net, wall, applause that grows with
the rally and short jingles for points and matches. A **line judge** speaks the calls ("Out!", "Deuce", "Advantage...") with the browser's speech
synthesis in English or Italian; nothing is said if speech is unavailable. The 🔊 and 🗣 buttons turn sound and the judge on or off, and the choice is saved.
Audio starts after the first tap, as browsers require.

## Languages, accessibility and offline (M7)

- **English and Italian.** The language follows the site setting (`lang` in `localStorage`), then the browser; the **Italiano / English**
  button on the title screen switches it live. All UI text lives in `js/strings.js` (a test checks that both languages have the same keys).
- **Keyboard / switch access**: **Space** or **Enter** swings the racket in any mode, so the timing game is playable without a camera or a pointer.
  The **Seated** mode and the wider timing windows help players who cannot stand.
- Focus rings come from the shared game kit (`_kit/a11y.css`); the result and the timing judgement are announced to screen readers
  (`role="alert"` / `role="status"`); with *reduce motion* on, the camera shake and the crowd wave are off.
- **Offline**: the app shell, scripts, the six court models and the Bean are cached by the service worker; the 15 MB body tracker is cached the first
  time the camera is used. Swipe mode and the training modes then work with no network.

## World Tour, training and daily (M6)

- **World Tour**: 13 matches (six courts x two opponents, then **The Final** against The Boss). Winning unlocks the next match and gives up to
  3 stars (win, concede no game, 5+ perfect hits). Beating a Bean unlocks it for Quick Match; reaching a court unlocks it too.
- **Six opponents**: The Wall, Turbo Tito (fast), Nonna Pina (lobs and drop shots), Captain Spin (heavy topspin), The Mirror (copies your
  last shot) and The Boss. Each tires in long rallies at its own rate.
- **Courts with physics**: Beach (sand, a steady side wind), Neon Night (hard, arcade), Snowy Chalet (slippery snow) and Moon Base (low gravity). Surface, wind and
  gravity are carried by the Blender models as glTF extras; the ball solver compensates wind and gravity when aiming.
- **Training**: Wall Marathon, **Target Rally** (hit the glowing ring on the wall: +4 each) and **Serve Lab** (ten serves, your fastest and how many land in).
- **Daily Challenge**: one match a day, same for everyone (date seed), with a rule (slice only, no power shots, good timing only, or free). Keeps a streak.
- Rating (ELO with ranks Rookie to Legend), XP and stars are saved with the shared game kit (`localStorage`, key `rally-beans:v1`).
- A **replay** of the last rally (half speed) after a match, and a crowd wave after long rallies.

## Quick Match (M4)

Pick **The Wall** (steady, returns almost everything, tires in long rallies) or **Turbo Tito** (fast and risky), and
**1 game**, **3 games** or a **Full set** (first to 6 by two, tiebreak to 7 at 6-6). Real scoring: 15-30-40, deuce, advantage.

- **Serve:** the ball is tossed and the ring closes at the top of the toss: swing then. Timing sets accuracy, swing power sets
  speed and depth, swing direction and timing aim into the service box. A fault is a second serve; two faults, a double fault.
- **Return:** a ring on the floor closes at the moment you can hit the ball (waist height after the bounce). Your Bean runs to it by
  itself, but a ball placed wide or short can be out of reach, and a stretched shot is less accurate.
- **Risk and reward:** every shot is a target on the court plus an aiming error. Perfect timing is very accurate, "OK" timing is not,
  and over-swinging (above 120% power) makes it worse. The ball physics decide net, in and out: there are no dice for errors.
- The opponent tires in long rallies (faster, wilder balls), so nobody can push forever.

Code: `js/rules.js` (scoring), `js/ai.js` (personalities), `js/match.js` (serve, rally, faults, points), all pure and tested.

## Wall Marathon (M3)

After the calibration a **Wall Marathon** button appears. A wall returns every ball after one bounce; the ball
reaches your Bean at a known instant and a ring on the floor shrinks to your feet at that moment. **Swing so that the
peak of your swing lands on it**: ±60 ms is *Perfect*, ±120 ms *Good*, ±200 ms *OK*. Too early is forgiven
(swing again); too late, or no swing, ends the rally. The Bean runs to the ball by itself.

- **Timing aims the ball** (like real tennis): early contact sends a forehand to the right, late to the left, and the
  direction of your swing nudges it. Backhand and left hand mirror it.
- **Your swing decides the shot**: power sets the speed, topspin / slice / flat sets height and spin (orange / blue trail),
  smash is fast and steep, lob high, drop short.
- The tempo rises 2% per shot (up to ×1.35). **Seated** widens the timing windows by 50%.
- Camera latency (70 ms) is compensated; the camera view shrinks to a corner "shadow" during the match.

Physics (`js/physics.js`, pure): 120 Hz, gravity, drag, Magnus lift, a hollow-sphere bounce with friction on hard, clay and
grass, net and wall events, and a solver that finds the launch angle to hit a given wall point or landing spot.
The rally logic (`js/marathon.js`) is pure too; `js/world.js` only draws (Three.js from `games/_vendor`, loaded when a match starts).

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

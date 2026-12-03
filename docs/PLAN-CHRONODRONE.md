# CHRONODRONE — Implementation Plan for `/portfolio/games/chronodrone/`

> **Genre reference:** FPV drone racing & freestyle simulators such as *FPV SkyDive* (Steam app 1278060): realistic quad physics, racing, freestyle, contests with leaderboards, flight school, track builder, micro drones, rate tuning, gamepad support.
> **Originality rule:** we copy the *genre*, never the product. No ORQA names, logos, maps, UI, sounds or drone designs. Every model is built from scratch in Blender scripts in this repo; every name, world and story is our own.
> **Portfolio templates:** `games/aviator/` (Blender headless → `.glb`, vendored three.js r186 with `GLTFLoader`, 2D-canvas fallback), `games/morfalia/` (three.js scene, `scripts/pack.mjs`, meshopt), `games/_kit/` (i18n, audio, storage, PWA helpers).
> **Target folder:** `games/chronodrone/` → published at `https://lucagandolfi77.github.io/portfolio/games/chronodrone/`.

---

## 0. Execution rules

1. **Relative paths only** (`./`, `../_kit/`), so GitHub Pages under `/portfolio/games/chronodrone/` works.
2. **Scoped caches:** the service worker keeps the versioning block (`__VERSIONED_APP_ID = "chronodrone"`, `__BUILD_ID__` placeholder) and deletes only `chronodrone-*` caches. `node scripts/versioning/check-pwa-caches.js` must stay at 0 errors.
3. **Viewport:** never `user-scalable=no` / `maximum-scale=1`; block canvas gestures with `touch-action: none`.
4. **Fallback first:** every Blender asset has a procedural three.js stand-in with the same footprint, so the game boots, tests and plays even before (or without) the `.glb` files.
5. **Blender is headless and scripted:** `Blender -b --factory-startup -P games/chronodrone/blender/<script>.py`. No hand-edited `.blend` files are committed; outputs (`models/*.glb`) are.
6. **Commit per phase, run the phase gate, never push to `main` without asking.**
7. **Versioning:** `version.json`, `CHANGELOG.md`, README entry; `node scripts/versioning/validate-versions.js` passes.

---

## 1. Vision

*A courier drone built in 2089 finds a crack in time. Each flight through the crack drops it into another era or another universe, where it has to race, film, rescue, deliver and survive. The pilot's job is to stitch the broken timeline back together, one mission at a time.*

The game is two things in one:

- **A real FPV simulator.** Rate-based acro flight, adjustable rates and camera tilt, analog-video goggles feel, gamepad and RC-transmitter support. A real pilot should find the controls credible.
- **An arcade adventure on top of it.** Short missions (60–180 s), stars, a campaign map across eras, daily challenges and silly special modes. A casual mobile player should have fun in the first 30 seconds thanks to assisted modes.

Pillars:

| Pillar | Meaning |
|---|---|
| **Feel first** | 60 fps physics at a fixed step; input latency under one frame; tilt and rates are honest. |
| **Thumb-friendly** | Every mode is playable with two thumbs on a phone in landscape orientation. |
| **Bite-size** | A mission fits in a bus stop wait; the long tail is mastery, ghosts and stars. |
| **Wonder** | Every era looks and sounds different; flying through a crack is a show-piece effect. |

---

## 2. Tech stack

| Layer | Choice | Why |
|---|---|---|
| Render | three.js r186, vendored at `vendor/three.js` (copy from `games/aviator/vendor/`) | Already used and proven in the repo; offline. |
| Language | Vanilla ES modules (like `aviator`), JSDoc types | No build step; same as most portfolio games. |
| Physics | Own fixed-step rigid-body quad model (`src/sim/`) | Drone physics are simple; a generic engine is too heavy. Collisions use a coarse voxel / BVH grid generated from the level. |
| Assets | Blender 5.x headless scripts → `.glb` (meshopt-compressed via `scripts/pack.mjs` like morfalia) | Reproducible, reviewable, versioned. |
| Audio | Web Audio: procedural motor synth + `_kit/audio.js` for SFX | Motor pitch follows RPM; no big audio files. |
| Storage | `_kit/storage.js` (localStorage) + IndexedDB for ghosts and custom tracks | Fully offline; no backend. |
| PWA | `manifest.webmanifest` (landscape, fullscreen display), versioned `sw.js` | Installable on Android, iOS and desktop. |

Folder layout:

```
games/chronodrone/
  index.html  styles.css  manifest.webmanifest  sw.js  version.json  CHANGELOG.md  README.md
  vendor/three.js
  models/            # generated .glb (one per era kit + drones + props)
  blender/           # build_drones.py, build_era_<id>.py, common.py, README.md
  scripts/pack.mjs   # meshopt + manifest of models
  src/
    main.js  app.js  state.js
    sim/       quad.js  rates.js  battery.js  wind.js  collide.js  replay.js
    input/     touch.js  gamepad.js  keyboard.js  gyro.js  calibrate.js
    render/    world.js  camera.js  fpvfx.js  lod.js  quality.js  fallback.js
    worlds/    registry.js  <era>.js (spawn points, gates, NPC paths, weather)
    missions/  schema.js  engine.js  objectives.js  data/<era>.json
    modes/     race.js  freestyle.js  cinema.js  courier.js  ... (see §6)
    ui/        hud.js  menus.js  hangar.js  map.js  builder.js  results.js
    i18n/      en.js  it.js
  test/      sim.test.mjs  missions.test.mjs  rates.test.mjs  save.test.mjs
```

---

## 3. Flight model

### 3.1 Quad physics (fixed step 240 Hz sub-stepped inside a 60 Hz frame)

- State: position, velocity, orientation quaternion, angular rate, per-motor RPM, battery charge.
- Thrust per motor = `k_t · rpm²`, with motor spool-up lag (first-order, τ ≈ 30–60 ms by class).
- Drag: linear + quadratic, with a different area for the flat and edge-on body.
- **Prop wash:** turbulence when you descend fast into your own air.
- **Ground effect** within one prop diameter.
- **Wind and gusts** per world (Perlin field) and **thermals** in some eras.
- **Battery sag:** voltage drops under load and over time, so thrust fades. Flight time 2–5 min by class. This is the natural timer for many missions.
- **Damage model:** hits bend props (vibration and lost thrust per motor). A hard crash ends the flight; **turtle mode** flips you back after a mild crash in arcade difficulty.

### 3.2 Flight modes

| Mode | Behaviour | Audience |
|---|---|---|
| **Acro (Rate)** | The sticks command angular rate; the quad holds its attitude when centred. | Real FPV pilots |
| **Horizon** | Self-levels near centre stick, flips at full deflection. | Learning pilots |
| **Angle** | Stick = tilt angle, capped at 45°; always self-levels. | Beginners |
| **Glide / Assist** | Altitude hold + auto-throttle; one thumb steers. | Casual mobile |
| **Cine** | Smoothed rates, auto-coordinated turns. | Filming missions |

### 3.3 Rates and tuning

Betaflight-style **RC rate / super rate / expo** per axis, with a live curve preview. Also:

- Camera **uptilt** of 0–50°.
- **FOV** of 90–150°, with fisheye distortion in a shader.
- Throttle curve and hover point; deadzones.
- Presets: *Beginner*, *Floaty*, *Race*, *Freestyle*, *Cinematic*.

### 3.4 Drone classes (all original Blender models)

| Class | Feel | Unlock |
|---|---|---|
| **Whoop 65** (ducted micro) | Slow, bouncy, flies indoors | Start |
| **Freestyle 5"** | Balanced | Start |
| **Racer 5"** | Light, fast, short battery | Rank 3 |
| **Cinelifter 7"** | Heavy, stable, long range, carries a camera | Rank 5 |
| **Long-range 7"** | Efficient; wind matters more | Rank 7 |
| **Era drones** | A cosmetic body that changes small stats: steam brass ornithopter-quad, Roman bronze "aquila", Viking rune-carved, neon synth, crystal, paper origami | Missions |

**Hangar builder:** pick frame, motors (kv), props (pitch), battery (cells and mAh) and camera. Stats (thrust/weight, flight time, top speed) are computed from the same formulas as the sim, so building is also learning.

---

## 4. Controls (mobile first, PC complete)

| Input | Implementation |
|---|---|
| **Touch dual sticks** (default on phone) | Left: throttle/yaw (throttle does *not* spring back in acro; optional spring in assist). Right: pitch/roll. Floating origin, adjustable size and opacity, Mode 1/2 swap, haptics on gates. |
| **Gyro tilt** | Optional: phone tilt → pitch/roll; thumbs keep throttle/yaw. Calibration screen. |
| **Gamepad API** | Xbox / PlayStation / generic; remappable axes; inversion; sensitivity. |
| **RC transmitter over USB** | Radios in USB-joystick mode show up as gamepads; a guided **calibration wizard** (move every stick to its ends, set the centre, assign channels and arm switch). |
| **Keyboard + mouse** (PC) | WASD + arrows, mouse for pitch/roll in assist modes only; a clear tip says "a gamepad is recommended". |
| **Arm / disarm, flip-over, reset, camera swap, record** | Buttons on touch; mappable on gamepad and radio. |

UI scales with `min(width, height)`; safe areas (`env(safe-area-inset-*)`) are respected; the HUD is reachable with thumbs only.

---

## 5. Camera and the FPV "goggles" look

- **FPV cam** with uptilt; **chase cam**; **line-of-sight** cam (a pilot standing on the ground); **cinematic replay cam** (orbit, dolly, follow) for sharing clips.
- `fpvfx.js` post-processing in one cheap full-screen pass:
  - Fisheye / barrel distortion.
  - **Analog mode:** scan lines, chroma bleed, noise and break-up that grows with distance and with walls between you and the base station. This doubles as a gameplay signal and drives the "range" missions.
  - **Digital HD mode:** clean image with a small bitrate blur on fast moves.
  - OSD overlay in the classic FPV layout: battery voltage, timer, altitude, speed, RSSI, arm state, mission objective.
- **The time crack** is a portal effect when changing era: a ring of stretched light, a colour shift, then the analog feed tears and re-forms in the new palette.
- **Replay/DVR:** ghost recording at 30 Hz (compact deltas in IndexedDB), playback with a free camera; export a short WebM clip via `MediaRecorder` where supported.

---

## 6. Game modes

### 6.1 Core modes (the genre)

1. **Race:** gates, laps, checkpoints, best lap, ghost of your best and of the medal times.
2. **Freestyle:** an open sandbox with a **trick detector** (flip, roll, power loop, split-S, matty flip, dive, gap, proximity, orbit) and a combo score.
3. **Flight School:** 20 short lessons from hover to power loop. Each has an animated demo ghost and a "try it" field. It unlocks rates and modes step by step.
4. **Track Builder:** place gates, flags, cones, tunnels, rings, boost hoops and hazards on any world. Test-fly, save, and share as a **compact code or link** (base64 of the JSON, no backend).
5. **Time Trial Contest:** a weekly seeded track generated from the date. Your local leaderboard plus imported friends' ghosts (shared as codes or files).

### 6.2 Special modes (our own twist)

6. **Chrono Courier:** pick up and deliver a package; its weight changes the physics. Fragile cargo means a penalty for hard landings.
7. **Cinematographer:** film a moving subject (a chariot, a skydiver, a steam train, a dragon) and keep it framed. A "framing score" measures centring, distance and smoothness. The best takes are saved as replays.
8. **Skydiver Chase:** dive alongside falling characters, match their speed, and film the canopy opening.
9. **Rescue Swarm:** carry a beacon to stranded NPCs in fog or night conditions; your battery is the clock.
10. **Ghost Duel:** race your past self or a friend's ghost; the gap is shown in real time.
11. **Echo Mode:** every lap leaves a ghost drone behind; touching your past selves ends the run. This is a time-loop puzzle-racer.
12. **Paradox Rings:** hoops exist only in the past or the future. A "phase" button switches eras mid-flight on the same track (the same geometry in two palettes, so the swap is cheap).
13. **Gravity Shift:** each universe has its own gravity, air density and wind. Moon low-g, water-world thick air, a storm world.
14. **Drone Ball:** push a light ball through a hoop against the clock or a bot drone. An original take on drone soccer.
15. **Photo Hunt:** find and photograph hidden landmarks and creatures in each era; it fills an **Atlas of Times** album.
16. **Firefly Night:** fly through pitch-dark worlds lit only by your LEDs and drifting lanterns.
17. **Micro Indoor:** whoops inside huge rooms (a Renaissance workshop, a cathedral, a spaceship cargo hold) with gaps under tables.
18. **Boss Flights:** era finales such as escaping a collapsing Mayan pyramid, threading a Kraken's tentacles, or out-flying a meteor shower.
19. **Zen Flight:** no timer, procedural music, golden hour in any era. This is the "relax" mode.
20. **Daily Anomaly:** one random mutator per day (mirror world, wind ×3, inverted gravity zones, no OSD, tiny drone, fog) on a random mission.

### 6.3 Mutators (combinable, unlocked through play)

Low battery, gusty, fog, night, analog-only, no-HUD, mirror, giant drone, slow-mo bullet time (time-crack power, one charge per run), "one prop damaged" and pacifist (no touching anything).

---

## 7. Worlds: eras and multiverses

Each world is a **Blender kit** (modular pieces + a hero landmark + props + a skybox palette) plus a JS file with spawn points, gate sets, NPC paths, weather and music mood. Every world has 1 free-fly zone, 2 race layouts and 4–6 missions. The total is about 100 missions at launch.

| # | World | Era / universe | Signature landmarks and hazards | Special mechanic |
|---|---|---|---|---|
| 1 | **Hangar 2089** (hub) | Near future | Training warehouse, test gates, the time crack | Tutorial, hangar, mission map |
| 2 | **Giza Dawn** | Ancient Egypt, 2560 BC | Pyramids under construction, ramps, Nile feluccas, obelisks | Sandstorms reduce visibility; thermals over the dunes |
| 3 | **Colosseum Games** | Imperial Rome, 80 AD | Arena arches, velarium ropes, aqueducts, chariots | Film the chariot race; thread the velarium |
| 4 | **Fjord of the Ravens** | Viking age, 900 AD | Longships, cliffs, waterfalls, auroras | Strong gusts; ravens are moving obstacles |
| 5 | **Kyoto Lanterns** | Edo Japan, 1700 | Pagodas, torii gate alleys, cherry storm | Lantern festival night run; petal wind fields |
| 6 | **Workshop of Wonders** | Renaissance Florence, 1500 | Da Vinci-like workshop (original), Duomo dome, flying machines | Indoor micro; follow a prototype glider |
| 7 | **Iron & Steam** | Victorian steampunk, 1880 | Airships, rail viaducts, smokestacks, clock towers | Steam vents push you up; chase a steam train |
| 8 | **Jungle of Jade** | Classic Maya, 700 AD | Step pyramids, cenotes, rope bridges | Pyramid collapse boss; cenote dives |
| 9 | **Neon Rain** | Cyberpunk multiverse | Mega-city canyons, holo-ads, maglev trains | Signal interference zones; police drones chase you |
| 10 | **Shard Archipelago** | Floating-islands universe | Islands in the sky, crystal bridges, waterfalls into the void | No ground; low-g pockets |
| 11 | **Abyssal Bloom** | Underwater-air universe | Coral cities in a dense breathable sea, whales | Thick air physics; currents |
| 12 | **Selene Base** | Moon colony, 2150 | Domes, rovers, craters, Earthrise | Low gravity; no air drag; thrusters instead of props (special drone) |
| 13 | **Paper World** | Origami multiverse | Folded mountains, paper cranes, a pop-up book city | Wind from page turns; fragile drone |
| 14 | **Dino Valley** | Late Cretaceous | Ferns, volcano, pterosaurs, herds | Photo hunt; volcanic ash and thermals |
| 15 | **The Fracture** (finale) | All eras collide | Mixed pieces of every kit in a broken spiral | Paradox Rings on a large scale; final boss flight |

Unlock flow: the hub's **Chrono Map** is a spiral timeline. Clearing missions earns **Chrono Shards**, which open the next era. Side branches open the multiverse worlds (9–14). The Fracture needs shards from all of them.

---

## 8. Mission system

### 8.1 Data-driven schema (`src/missions/schema.js`)

```js
{
  id: 'rome-03', world: 'colosseum', title: { en: 'Thumbs Up', it: 'Pollice in su' },
  brief: { en: 'Film the chariot race. Keep the leader in frame.', it: '…' },
  drone: 'cinelifter', modeHint: 'cine',          // suggested, not forced (unless locked)
  spawn: 'arena_gate_n', timeLimit: 120, battery: 1.0,
  mutators: [],
  objectives: [
    { type: 'frame', target: 'chariot_lead', minScore: 0.6, duration: 40 },
    { type: 'pass',  gates: 'velarium_line', optional: true, bonus: 'star' }
  ],
  stars: [ { kind: 'complete' }, { kind: 'time', under: 95 }, { kind: 'noCrash' } ],
  rewards: { shards: 1, fp: 150, unlock: 'skin-aquila' },
  chain: { next: 'rome-04', requires: ['rome-02'] },
  story: { before: 'dlg_rome_03a', after: 'dlg_rome_03b' }
}
```

### 8.2 Objective types (composable)

`gates` (ordered or free) · `checkpoint` · `reach` · `land` (pad, precision, soft) · `deliver` (pickup → drop, weight, fragile) · `frame` (cinematography score) · `follow` (stay within a distance of a moving NPC) · `photo` (find + aim + hold) · `trick` (do X tricks or a combo score) · `collect` (shards, fireflies) · `avoid` (hazards, ghosts, searchlights) · `survive` (time, battery) · `proximity` (fly close to surfaces) · `escort` (protect an NPC path) · `race` (beat a ghost) · `ball` (Drone Ball goal).

The engine evaluates objectives with small state machines on every sim tick. Results are deterministic for a given seed and input stream, so tests can replay inputs.

### 8.3 Progression

- **3 stars per mission** (complete, plus two of time, no crash, optional objective and style score).
- **Flight Points (FP):** rank 1–30. Ranks unlock drone classes, parts, modes and mutators.
- **Chrono Shards** open eras; **Atlas of Times** album pages come from photos and landmarks.
- **Pilot Licence:** Flight School certificates (Hover, Angle, Acro I–III, Cinema, Indoor). Some missions need one, which teaches without blocking for long.
- **Story:** short illustrated dialogues with **Ada**, a hologram mentor (original character), and era locals. The time-crack lore is revealed in fragments. Everything is skippable.
- **Daily / weekly:** one Daily Anomaly, one weekly seeded contest and three rotating "bounties" (for example "5 power loops in Kyoto").
- **Cosmetics only from play:** drone skins, LED colours, prop colours, OSD themes and goggles frames. No monetisation, no ads, points only.

---

## 9. Blender pipeline

### 9.1 Scripts

```
blender/
  common.py          # materials (palette atlas), helpers: box/cyl/cone/ball/path/array, join, LOD decimate, export
  build_drones.py    # 6 classes + era skins; children named prop_fl/fr/bl/br, cam, led; origin at centre of mass
  build_props.py     # gates (race, ring, flag, tunnel, hoop), pads, ball, package, NPCs (chariot, train, skydiver, raven…)
  build_era_<id>.py  # one per world: modular kit + hero landmark + collision proxies
  README.md          # how to run, naming rules, budgets
```

Run every script with `Blender -b --factory-startup -P blender/<script>.py -- --out models/`. A wrapper script `scripts/build-models.mjs` runs all of them and then `pack.mjs`.

### 9.2 Art direction

- **Stylised low-poly with a gradient-atlas palette.** There is one 256×256 palette texture per world and UVs snap to swatches, so one material and one draw call cover a whole kit chunk.
- Baked ambient occlusion goes into vertex colours (Cycles bake, done headless) for depth at no runtime cost.
- Emissives (lanterns, neon, LEDs) are a separate small material used for bloom-free "glow" via additive sprites.
- **Each era has its own palette** and fog colour, so the era is readable at a glance even on a 5" phone.

### 9.3 Budgets (enforced by a check in `pack.mjs`)

| Item | Mobile budget | PC budget |
|---|---|---|
| Triangles on screen | ≤ 120k | ≤ 600k |
| Draw calls | ≤ 120 | ≤ 400 |
| One world `.glb` (meshopt) | ≤ 2.5 MB | same file + optional `*-hi.glb` ≤ 8 MB |
| Drone | ≤ 3k tris (LOD0), 600 (LOD1) | 8k tris |
| Textures | 1 palette (256²) + 1 detail (512²) per world | + 1024² detail |

### 9.4 Naming and collision

- Nodes: `kit_<piece>`, `hero_<name>`, `col_<name>` (invisible box/convex proxies used to build the collision grid), `spawn_<id>`, `gate_<set>_<n>`, `path_<npc>` (curve → sampled points).
- The JS loader reads empties and curves for gameplay. **Levels are built in Blender**, so designers place gates there, while the Track Builder covers user content.

---

## 10. Performance and quality tiers

- `render/quality.js` picks a tier at start (GPU renderer string + a 2-second benchmark) and **adapts dynamic resolution** to hold 60 fps (or 30 on *Battery Saver*).

| Tier | Pixel ratio | Shadows | Draw distance | Post FX | Physics |
|---|---|---|---|---|---|
| Low (old phones) | 0.6–0.8 | Blob shadow | 250 m + fog | Fisheye only | 240 Hz |
| Medium (phones) | 0.8–1.0 | One cascade 1024 | 450 m | Fisheye + analog | 240 Hz |
| High (PC / tablets) | 1.0–devicePixelRatio | 2 cascades 2048 | 900 m | All + motion blur | 480 Hz |

Other measures:

- Instanced meshes for repeated props (trees, columns, lanterns).
- Frustum and distance culling per kit chunk; LOD swap.
- Collision grid built once per world and stored in IndexedDB after the first build.
- No allocations in the sim loop (preallocated vectors), so there are no GC hitches.
- The sim runs in a **Web Worker** on PC and capable phones, with a main-thread fallback; inputs are sent at 240 Hz and states return to be interpolated for rendering.
- **Pause automatically** on `visibilitychange`; **Wake Lock** while flying; a landscape lock request after install (with a "rotate your phone" overlay otherwise).

---

## 11. PWA and platforms

- `manifest.webmanifest`: `display: fullscreen`, `orientation: landscape`, maskable icons, screenshots, a `shortcuts` entry for "Daily Anomaly" and "Free Flight".
- Service worker:
  - The core shell (HTML, JS, vendor, hub world, starter drones) is precached.
  - **Era packs are cached on demand** when the player opens an era, with a "download for offline" toggle per era in Settings that shows its size.
- **PC:** keyboard, gamepad and radio work; resizable window; the higher tier is chosen automatically; the "Install app" prompt is offered in Chrome and Edge.
- **iOS Safari:** touch and gyro need a permission prompt on the first tap. Wake Lock and fullscreen have fallbacks.

---

## 12. Audio

- **Motor synth:** four detuned oscillators plus filtered noise, with pitch and volume following each motor's RPM. Doppler applies in the chase and LOS cameras; prop-wash rumble; crash crunch.
- **Era music:** short procedural loops per world (scales and instruments per era: Egyptian maqam-like, Roman lyre-pluck synth, Viking drone, koto-like, synthwave…). The volume ducks during the analog break-up.
- **Mentor voice** is text only (with blips); there is no voice acting.

---

## 13. Accessibility and settings

- Colour-blind gate palettes; high-contrast OSD; a reduced-motion setting (no shake, no fisheye, softer analog noise).
- An assist slider from full assist (auto-throttle, self-level, collision cushioning) to full acro.
- Remappable everything; left-handed layout; adjustable stick size.
- Slow-mo practice in Flight School (0.5×).
- Languages EN and IT at launch through `_kit/i18n.js`; all strings live in `src/i18n/`.

---

## 14. Testing

| Test | What it checks |
|---|---|
| `test/sim.test.mjs` | Hover equilibrium; a flip completes in the expected time for given rates; battery sag curve; determinism (same seed and inputs → same final state, bit-exact). |
| `test/rates.test.mjs` | The rate curve maths matches the reference formulas at sample points. |
| `test/missions.test.mjs` | Every mission JSON validates against the schema; all `requires` and `next` links resolve; scripted input replays complete sample missions. |
| `test/save.test.mjs` | Save migration v1 → vN; corrupt save recovery. |
| Playwright smoke (in the existing quality gate) | Boot, start Free Flight with the fallback renderer, fly 5 s using synthetic touch, no console errors. |
| Manual device matrix | A low-end Android phone, a recent iPhone, an iPad, a PC with gamepad, and a PC with a USB radio. |

`node scripts/run-tests.mjs` must discover `games/chronodrone/test/*.test.mjs`.

---

## 15. Phases and gates

| Phase | Content | Gate |
|---|---|---|
| **P0 Skeleton** | Folder, index, manifest, versioned SW, `version.json`, CHANGELOG, README, vendored three.js, procedural fallback hub, arcade menu | Page boots offline; versioning and PWA checks pass |
| **P1 Flight core** | Quad sim, rates, acro/horizon/angle/assist, touch sticks, keyboard, gamepad, FPV camera + fisheye, OSD, crash/reset | `sim.test` and `rates.test` green; flying feels right on a phone and on PC |
| **P2 Blender v1** | `common.py`, drones, props, Hangar 2089 kit; `pack.mjs` budgets; LOD | `.glb` loads; budgets pass; the fallback still works with models removed |
| **P3 Missions** | Schema, engine, objectives, stars, FP/ranks, Chrono Map UI, Flight School (20 lessons) | `missions.test` green; the first 10 missions can be completed by input replay |
| **P4 Eras I** | Giza, Colosseum, Viking fjord, Kyoto (kits, missions, music) | 4 worlds × 6 missions; mobile 60 fps on medium tier |
| **P5 Modes** | Race with ghosts, Freestyle trick detector, Cinematographer, Courier, Skydiver Chase, Drone Ball, Echo, Paradox Rings | Each mode has at least 2 missions and is playable with touch |
| **P6 Eras II + multiverses** | Renaissance, Steam, Maya, Neon, Shard, Abyssal, Selene, Paper, Dino | Per-era packs cached on demand |
| **P7 Builder & sharing** | Track Builder, share codes, ghost import/export, weekly contest seed, Daily Anomaly, replay cams, WebM clips | Round trip: build → share code → import → race the ghost |
| **P8 Finale & polish** | The Fracture, boss flights, Atlas album, cosmetics, accessibility pass, quality tiers, Worker sim, radio calibration wizard | Device matrix passes; Lighthouse PWA installable; zero console errors |
| **P9 Release** | Version 1.0.0, screenshots, store listing text (EN/IT), portfolio catalogue entry | Repo checks green; user approves the push to `main` |

---

## 16. Risks and answers

| Risk | Answer |
|---|---|
| Acro is too hard for mobile players | Assist modes by default, Flight School, the Horizon → Acro path tied to licences |
| Phone GPU or heat limits | Adaptive resolution, quality tiers, a Battery Saver at 30 fps, one draw call per kit chunk |
| Download size | Per-era packs on demand, meshopt, palette textures, a small core shell |
| Touch latency and precision | Pointer Events with `getCoalescedEvents`, floating sticks, a 240 Hz input sample into the sim |
| iOS quirks (gyro permission, no Wake Lock on old versions, fullscreen) | Feature detection and graceful fallbacks; "add to home screen" guidance |
| Scope creep (15 worlds, 20 modes) | Phases ship playable slices; P4 is already a complete small game |
| Originality / IP | Our own names, models, worlds and story; the genre reference is documented only as inspiration |

---

## 17. Definition of done (v1.0)

- 15 worlds, ≥ 90 missions, 20 modes, 6 drone classes plus era skins, Flight School, Track Builder and share codes.
- 60 fps on a mid-range phone (medium tier); installable PWA that works offline after the core download.
- Playable with touch, gyro, gamepad, keyboard and USB radio.
- EN and IT; accessibility options; all repo checks green (`run-tests`, `validate-versions`, `check-pwa-caches`).

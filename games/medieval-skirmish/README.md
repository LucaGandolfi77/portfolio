# Medieval Skirmish

A mobile-first, offline-capable real-time strategy skirmish in the spirit of
classic Age of Empires: a medieval economy, base building, three Ages, tactical
counter combat and three-state Fog of War — in a landscape PWA that runs on a
phone with no server.

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Status:** Prototype<br>
**Last updated:** 2026-12-10

This is a pre-1.0 prototype: gameplay, balance, saves and asset formats may still
change between 0.x releases.
<!-- versioning:end -->

Built with **TypeScript (strict)**, **Vite**, **Three.js** and **vite-plugin-pwa**.
There is no physics engine: movement, collision, steering and pathfinding are a
purpose-built 2D tile simulation.

> **Runs out of the box.** If `/public/models/*.glb` files are missing, the
> renderer synthesizes readable low-poly placeholder meshes with team colors,
> so a fresh checkout is fully playable without Blender or generated art.

---

## Features

- **Full skirmish loop** — 1 Town Center + 3 villagers + 1 Scout per side, four resources,
  population, construction, training, research, Age advancement and victory/defeat.
- **Dark → Feudal → Castle Age** with resource + building prerequisites, a taller
  Town Center each Age, Loom / Double-Bit Axe / Wheelbarrow / Forging / Scale Mail /
  Ballistics, and age-gated buildings and units.
- **Five units with classic counters** — Villager, Militia, Spearman, Archer and
  Scout. Spearmen shred cavalry, archers punish infantry, scouts raid villagers and
  archers, militia break buildings. Archers fire pooled, parabolic, accuracy-checked
  arrows.
- **Seven buildings** — Town Center, House, Barracks, Archery Range, Lumber Camp,
  Mining Camp and Farm. Foundations start at 10% HP and are hammered to completion;
  multiple builders have diminishing returns.
- **Economy** — villagers gather trees, berries, gold and stone, carry 10, deposit at
  the nearest valid drop-off and resume. Farms are permanent food sources and also
  act as food drop-offs.
- **Fog of War** — Unexplored (black), Explored/Shrouded (dimmed, last-seen
  buildings) and Visible (live units). Computed on the simulation grid, uploaded as
  a filtered `DataTexture` for the terrain shader, and mirrored on the minimap.
- **Touch-first RTS controls** — one-finger pan with inertia, two-finger pinch zoom,
  tap select, double-tap select-all-same-type, toggleable marquee, contextual
  tap commands, attack-move toggle, minimap jump, building rally points and
  one-tap garrison shortcuts. Mouse clicks also work.
- **Skirmish AI** — stateful economy, house pacing, lumber/mining camps, farms,
  barracks/range, Feudal/Castle timing, scouting/army composition, defensive recalls
  and escalating `attackMove` raid waves.
- **Decoupled performance architecture** — authoritative 20 Hz simulation,
  interpolated 60 FPS rendering, A* in a Web Worker, spatial hashing, instanced
  meshes and object pools.
- **PWA + offline** — landscape manifest, installable, Service Worker precache of
  the app shell, worker and assets, autosave/resume, quality presets and generated
  icons. Procedural Web Audio SFX and guarded haptics need no audio files.

---

## Quick start

```bash
cd games/medieval-skirmish
npm install
npm run dev          # HTTPS on https://<LAN-IP>:5178 (self-signed cert)
```

Then open the printed **Network** URL on a phone on the same Wi-Fi, accept the
self-signed certificate, and rotate to landscape. For the production Service
Worker build:

```bash
npm run build
npm run preview      # HTTPS on https://<LAN-IP>:4173
```

Full device workflow (certificate warning, iOS/Android install, offline test,
Chrome remote debugging, profiling) is in
[docs/MOBILE_TESTING.md](docs/MOBILE_TESTING.md).

---

## Directory tree

The implementation is deliberately split at the **simulation / presentation**
boundary. Only `core/api.ts` is shared by both sides.

```
medieval-skirmish/
├── blender/
│   └── generate_assets.py           # Blender 4.x procedural GLB starter pack
├── docs/
│   ├── BLENDER_PIPELINE.md          # export/ORM/team-mask/pivot specification
│   └── MOBILE_TESTING.md            # HTTPS LAN, PWA install, offline/profiling
├── public/
│   ├── icons/                       # generated 192/512/maskable PNGs
│   └── models/                      # optional *.glb; procedural fallback otherwise
├── scripts/
│   ├── generate-icons.mjs           # pure Node PNG generator (no deps)
│   └── generate-icons.py            # pure Python stdlib twin
├── src/
│   ├── core/                        # dependency-free contracts
│   │   ├── api.ts                   # ISimulation public surface
│   │   ├── constants.ts             # stats, costs, techs, quality, team colors
│   │   ├── events.ts                # typed EventBus
│   │   ├── math.ts                  # clamp/lerp/angles/distance
│   │   ├── rng.ts                   # deterministic mulberry32
│   │   └── types.ts                 # entities, commands, events, SaveData
│   ├── engine/                      # authoritative simulation (20 Hz)
│   │   ├── Simulation.ts            # state, commands, step order, save/restore
│   │   ├── World.ts                 # entity store, spawning, blockers
│   │   ├── MapGenerator.ts          # symmetric 96×96 skirmish map
│   │   ├── SpatialHash.ts           # 2D uniform-grid neighbour queries
│   │   ├── Storage.ts               # localStorage settings + autosave
│   │   ├── pathfinding/
│   │   │   ├── pathfinder.worker.ts # dedicated ES-module A* worker
│   │   │   └── Pathfinder.ts        # request queue + sync fallback
│   │   └── systems/
│   │       ├── MovementSystem.ts    # path following, separation, facing, anim
│   │       ├── GatherSystem.ts      # gather/return/deposit, farms, build/repair
│   │       ├── BuildSystem.ts       # construction, training, research, Ages, garrison
│   │       ├── CombatSystem.ts      # acquisition, counters, arrows, TC arrows
│   │       └── FogSystem.ts         # visible/explored arrays per team
│   ├── render/                      # Three.js presentation (60 FPS)
│   │   ├── GameRenderer.ts          # scene, instancing, interpolation, picking
│   │   ├── CameraRig.ts             # orthographic 40°/45°, pan inertia, zoom
│   │   ├── ProceduralAssets.ts      # low-poly unit/building/prop geometry
│   │   ├── AssetManager.ts          # GLB upgrade + procedural fallback
│   │   ├── TeamColorMaterial.ts     # onBeforeCompile aTeamMask shader
│   │   ├── FogTerrain.ts            # height/colour terrain + DataTexture fog
│   │   └── Effects.ts               # pooled rings, blobs, bars, arrows
│   ├── ai/
│   │   └── SkirmishAI.ts            # economy/build/army/defense/raid controller
│   ├── ui/
│   │   ├── HUD.ts                   # landscape HUD, command panel, summary
│   │   ├── TouchManager.ts          # Pointer Events gestures and tap commands
│   │   ├── Minimap.ts               # terrain/fog/dots/camera/pings
│   │   ├── AudioManager.ts          # Web Audio synthesized SFX + rate limits
│   │   ├── Haptics.ts               # guarded navigator.vibrate
│   │   └── (styles live in src/style.css)
│   ├── main.ts                      # composition root + fixed-step loop
│   ├── style.css                    # responsive safe-area HUD
│   └── vite-env.d.ts
├── index.html
├── package.json
├── tsconfig.json                    # strict, noUnchecked-ish contract checks
├── vite.config.ts                   # basicSsl + VitePWA manifest/workbox
├── version.json
├── CHANGELOG.md
└── README.md
```

---

## Architecture

### Simulation, fixed 20 Hz

`Simulation` owns every mutable gameplay value. `main.ts` accumulates real time
and calls `sim.step()` at `SIM_DT = 1/20 s` (at most five catch-up steps per frame).
Each tick first snapshots `px/pz/pfacing`, then runs fog, movement, economy, build,
combat, projectiles, path flush, cleanup and victory checks.

Systems only use the simulation's public command/query helpers and the typed
`EventBus`; they never touch Three.js or the DOM.

### Rendering, interpolated 60 FPS

`GameRenderer.render(alpha)` reads the simulation but never writes to it. Entity
transforms are interpolated with `lerp(px, x, alpha)`. Units, buildings and
resource nodes are drawn through a handful of `THREE.InstancedMesh` objects (one
per entity type), keeping the base scene around **20 draw calls** in a live match
(budget < 60). Selection rings, blob shadows, health bars, attack pings, move
markers, arrows and popups are pooled and reused.

The camera is orthographic with a 40° pitch / 45° yaw and a 35–45° readable
silhouette; `setPixelRatio(Math.min(devicePixelRatio, 1 / 1.25 / 1.5))` follows the
quality preset. High quality optionally enables one directional shadow map; Low and
Medium use cheap blob contact shadows.

### Pathfinding in a worker

`Pathfinder` queues requests and posts them to
`src/engine/pathfinding/pathfinder.worker.ts` (an ES-module worker, emitted as its
own chunk and precached). The worker runs 8-way A* with diagonal corner checks, a
binary heap and a 20,000-expansion cap, returning a flat `[x, z, ...]` waypoint
list. A synchronous fallback with identical semantics keeps unit tests and
non-Worker environments working. `MovementSystem` follows the path with
spatial-hash separation, wall sliding and smooth facing.

### Spatial hashing and pooling

`SpatialHash` buckets units, buildings and nodes into 4-tile cells for neighbour
queries used by separation and target acquisition. No O(n²) scans. Projectiles,
rings, particles, health bars and floating text are preallocated pools; the render
loop avoids per-frame `new THREE.*` allocations.

### Save / resume

`Storage.ts` persists a versioned `SaveData` snapshot (seed, tick, players,
entities, fog) in `localStorage` every 10 seconds, on tab hide and on unload.
`?new=1` starts a clean match without inheriting an old autosave. Settings
(quality/mute/haptics) are stored separately.

---

## Gameplay notes

- **Economy**: gather rate ≈ 1 unit/s, carry cap 10, `Double-Bit Axe` doubles wood
  rate, `Wheelbarrow` adds 5 capacity and +25% rate. Farms are permanent food
  sources and are also valid food drop-offs.
- **Construction**: placing a building costs resources immediately and creates a
  foundation at 10% HP. Selected villagers are automatically assigned; extra
  builders add 45%-diminishing progress.
- **Ages**: Feudal costs 500 food and requires a completed Barracks; Castle costs
  800 food + 200 gold and requires Barracks + Archery Range. The Town Center grows
  with each Age and pulses gold on advancement.
- **Combat counters** (damage multiplier): Spearman → Scout ×2.5; Archer → Militia
  ×1.6 / Spearman ×1.3 / Scout ×0.6; Scout → Archer ×2.0 / Villager ×1.8 /
  Spearman ×0.4; Militia → Spearman ×1.5 / buildings ×1.6. Town Centers fire
  arrows while villagers are garrisoned.
- **Stances**: Aggressive acquires targets within sight, Defensive only near home,
  Stand Ground never chases.
- **Rally points**: select a completed production building, then tap the
  battlefield; new units spawn and move there.
- **AI**: trains up to 16 villagers in the Dark Age, prioritizes wood → barracks →
  Feudal, then builds a range and a mixed army, saves for Castle after a field army
  exists, recalls defenders when its base is threatened, and sends escalating
  `attackMove` waves at roughly 180 s, 300 s, 420 s and then every 120 s.

---

## Performance budgets

| Budget | Target |
| --- | --- |
| Simulation step | < 4 ms at 80 units |
| Render frame | < 16 ms (60 FPS) at 80 units |
| Draw calls | **< 60** (≈20 in the default match) |
| Instanced entities | 256 units / 96 buildings / 512 nodes capacity |
| Pixel ratio | clamped to 1 / 1.25 / 1.5 by preset |
| Unit mesh | 400–800 triangles |
| Building mesh | 800–2,000 triangles |
| Prop mesh | 150–400 triangles |
| Textures | one 1,024² atlas (+ packed ORM) |
| Pathfinding | off the main thread; 20k expansion cap |

`QUALITY_SETTINGS` in `src/core/constants.ts` controls pixel ratio, shadows and
the unit caps. The debug surface `window.__skirmish` exposes `sim`, `renderer`,
`hud`, `setQuality(q)` and `reset()` for profiling on a device.

---

## PWA & offline

`vite.config.ts` uses `VitePWA` with `registerType: 'autoUpdate'`,
`display: 'standalone'`, `orientation: 'landscape'`, three generated icons and
Workbox precaching for JS/CSS/HTML/PNG/WebP/KTX2/BIN/GLB/JSON/WASM, including the local Draco decoder in `public/draco/`. `.glb` models get a
`CacheFirst` runtime cache (30 days, 80 entries). The pathfinding worker is
precached as part of the app shell, so a full skirmish is playable offline after
the first load.

`@vitejs/plugin-basic-ssl` supplies the self-signed HTTPS certificate required for
Service Worker installation and orientation lock on a phone; the exact LAN
workflow is in [docs/MOBILE_TESTING.md](docs/MOBILE_TESTING.md).

---

## Controls

| Action | Touch | Mouse |
| --- | --- | --- |
| Select unit / building | Tap | Left click |
| Select all of same type on screen | Double-tap | Double-click |
| Marquee select | Toggle **Marquee**, then drag | Toggle **Marquee**, then drag |
| Pan camera | One-finger drag (with inertia) | Left-drag |
| Zoom | Two-finger pinch | Mouse wheel |
| Move / gather / attack / build / repair | Tap a target or the ground after selecting | Click |
| Set a production rally | Select a building, then tap the ground | Same |
| Attack-move | Toggle **Attack Move**, then tap | Same |
| Place a building | Build menu → tap a valid tile → tap again to confirm | Same |
| Cancel placement | Tap the active build button again | Same |
| Garrison villagers | Select villagers → **Garrison** (uses nearest TC) | Same |
| Ungarrison | Select the TC or press **Ungarrison** | Same |
| Age up / research / train | HUD buttons | Same |
| Pause | HUD pause | Same |

The HUD keeps every button at least 44×44 CSS px and respects
`env(safe-area-inset-*)`; a portrait overlay asks the player to rotate.

---

## Asset pipeline

The runtime always starts with `ProceduralAssets` (hand-built, merged low-poly
geometries with an `aTeamMask` attribute for banners/shields/tunics/roofs), then
optionally upgrades individual keys from `/models/<key>.glb`. The
`TeamColorMaterial` `onBeforeCompile` hook tints only the masked parts with the
instanced team color, so the same GLB renders in Player Blue, AI Red or Neutral
without duplicated textures.

The instanced runtime deliberately keeps geometry-only templates and lightweight
Lambert materials so 80+ units fit a mobile frame budget; the Blender pack still
ships the packed ORM atlas and 6–8-bone animation clips for a future skinned/PBR
render path. Team colouring is independent of that choice and already works for
GLBs through the `_TEAMMASK` → `aTeamMask` mapping.

See [docs/BLENDER_PIPELINE.md](docs/BLENDER_PIPELINE.md) for the full Blender
specification (origins, -Z forward, construction collections, 6–8 bone rigs, packed
ORM, team-color alpha mask, Draco/WebP export). Generate the starter pack with:

```bash
blender -b -t 4 --python blender/generate_assets.py
```

---

## Scripts

```bash
npm install          # dependencies
npm run dev          # HTTPS dev server on 0.0.0.0:5178 (self-signed)
npm run dev:https    # alias with the same HTTPS config
npm run typecheck    # tsc --noEmit (strict)
npm run build        # typecheck + production build -> dist/
npm run preview      # HTTPS preview of dist/ (default 4173)
npm run icons        # regenerate PWA icons (Node)
python scripts/generate-icons.py   # same icons without Node
```

Testing: `npm run typecheck` and `npm run build` validate the contracts and the
PWA bundle. The documented manual checks cover gathering/building/training/Age
up, combat counters, fog transitions, save/resume, offline reload, and an 80-unit
performance profile. The A* worker and the engine were also exercised headlessly
(economy, farm gathering, counters, construction, Feudal Age, save/restore and a
5-minute AI run).

Deployment: `package.json` declares the portfolio metadata
(`"portfolio": { "build": "build", "out": "dist", "publishAt": "games/medieval-skirmish" }`),
so the repository's `scripts/build-site.mjs` can build this game and publish
`dist/` at `/games/medieval-skirmish/`. The root catalog generator reads
`version.json`; run `npm run versions:generate` at the repository root to add the
game to the portfolio catalog.

---

## Documentation

- [Blender Asset Pipeline](docs/BLENDER_PIPELINE.md)
- [Mobile & PWA Testing](docs/MOBILE_TESTING.md)
- Version: [`version.json`](version.json) · Changes: [`CHANGELOG.md`](CHANGELOG.md)

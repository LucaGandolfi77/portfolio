# Crown & Keep

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-19

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**A playable, mobile-first medieval RTS PWA** — a compact take on the classic gather-build-advance RTS loop. Gather four resources, raise a timber-and-stone settlement, advance through three Ages, and out-command the Iron Banner skirmish AI under real fog of war.

![Crown & Keep](public/icons/screenshot-wide.png)

- **Genre:** single-player real-time strategy
- **Platform:** installable PWA, landscape-first mobile layout, desktop-friendly too
- **Stack:** TypeScript (strict), Vite, Three.js, `vite-plugin-pwa`
- **Assets:** procedurally authored and exported from Blender 5.3
- **Offline:** complete skirmish, worker pathfinding, models, polishes and all generated assets are precached

---

## Quick start

```bash
cd games/crown-and-keep
npm install
npm run dev
# http://localhost:5180
```

Build and preview locally:

```bash
npm run build
npm run preview
# http://localhost:4443
```

### Mobile / PWA over LAN HTTPS

Service workers, install prompts and orientation lock require a secure context. For quick phone tests use the self-signed dev certificate:

```bash
npm run dev:https
# open https://<YOUR-LAN-IP>:5180 on the phone, accept the certificate warning
```

For an installable, offline-capable production build:

```bash
npm run build
npm run preview:https
# open https://<YOUR-LAN-IP>:4443 and accept the self-signed certificate
```

The self-signed certificate is enough for layout/input checks, but Chromium will refuse to register the service worker from it. For real PWA install/offline testing use a **trusted** certificate via mkcert (see [`certs/README.md`](certs/README.md)):

```bash
mkcert -install
mkcert -key-file certs/dev-key.pem -cert-file certs/dev-cert.pem \
  localhost 127.0.0.1 ::1 <YOUR-LAN-IP>
npm run build
npm run preview:https
```

Install the mkcert root CA on the phone as described in [`certs/README.md`](certs/README.md), then open the HTTPS URL.

Android Chrome offers **Install app**; iOS Safari uses **Share → Add to Home Screen**. For a zero-configuration trusted HTTPS path, use a tunnel instead:

```bash
# terminal 1
npm run build
npm run preview          # local HTTP on 4443, trusted by desktop Chrome

# terminal 2
cloudflared tunnel --url http://localhost:4443
# open the printed https://*.trycloudflare.com URL on the phone
```

`ngrok http 4443` works equally well. The game itself never depends on a server after the service worker has precached the build.

Blender is only needed to regenerate the art pack:

```bash
npm run blender
# or, explicitly:
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" \
  --background --python blender/generate_pack.py -- --out public/models
```

---

## What is in the prototype

### Economy & base building
- Food, Wood, Gold, Stone and population (`current / cap`).
- Villagers autonomously walk to berries/trees/gold/stone, carry 10, choose the nearest compatible drop-off, deposit, and resume; when a node dies they auto-seek the nearest same resource.
- Farms, Lumber Camps and Mining Camps extend the resource loop.
- Grid-snapped translucent green/red placement ghost; validates terrain, resource obstruction, building overlap and current fog visibility.
- Foundations start at 10% HP. Assigned villagers hammer them to 100%; extra builders accelerate with diminishing returns. Damaged buildings can be repaired.
- Houses provide +5 population; Town Centers provide +10 and can garrison villagers (which enables defensive arrows).

### Ages & tech tree
- **Hamlet Age → Banner Age → Keep Age** at the Town Center.
- Banner: 500 food, 2 completed structures. Keep: 800 food, 200 gold, a Barracks and an Archery Range.
- Unlocks: Archery Range, Stable, Archers, Scout Cavalry and Keep Age unit upgrades.
- Research: Weaver's Loom, Hand Cart, Broad Axe, Forging, Chain Hauberk, Feathered Shafts.
- The Town Center gains additional banner visual upgrades at the Banner and Keep ages.
- Full research/production UI with radial queue progress and Age cost/requirement cards.

### Tactical combat
| Unit | Role | Strong against | Counterplay |
|---|---|---|---|
| Villager | economy / weak melee | trees, gold, stone | vulnerable to every soldier |
| Militia / Man-at-Arms | heavy infantry | Spearmen 1.25×, buildings 1.5× | Archers |
| Spearman / Pikeman | anti-cavalry | Cavalry 2.6× | Archers, Militia |
| Archer / Crossbowman | ranged, parabolic arrows, 82% accuracy | Infantry ~1.45× | Cavalry |
| Scout / Knight | fast melee cavalry | Archers 1.75×, villagers 1.5× | Spearmen |

- Stances: Aggressive, Defensive, Stand Ground.
- Attack-move arms a map tap; units engage targets along the way.
- Explicit attack commands show a red pulse marker; move commands show a green chevron.
- Archer arrows are simulated projectiles with a miss/accuracy roll; Town Center arrows fire while garrisoned.
- Attack cooldowns, unit death animations, projectiles, floating damage, particle bursts and pooled effects.

### Fog of war
- Classic three-state fog: **unexplored (black)**, **explored (dimmed)**, **visible (bright)**.
- Visibility is stamped on the simulation grid from player units/buildings.
- Uploaded as a filtered `THREE.DataTexture`; the terrain fragment shader samples and blurs it directly on the GPU.
- Enemy units disappear in fog; explored enemy buildings remain visible as last-seen intel.
- The minimap mirrors the three fog states and shows attack pings.

### Skirmish AI
- Same resource, population and construction rules as the player.
- Builds a village economy, houses, Barracks, Lumber Camp, Mining Camp, Archery Range, Stable and farms.
- Advances Ages, researches relevant techs, trains a mixed army, sets a muster rally, defends when attacked, garrisons some villagers under pressure and sends escalating warbands.
- Natural AI progression was soak-tested: Banner Age around four minutes and a ten-unit mixed fighting force by the five-minute mark; a forced-resource test reached Keep Age correctly.

### Difficulty, tutorial and campaign
- Three rival levels chosen on the main menu: **Squire** (slow, small late warbands), **Knight** (the original skirmish) and **Marshal** (faster decisions, larger army, earlier waves). The AI never cheats on resources; levels only change tempo and commitment.
- **Interactive tutorial** ("The Steward's Lesson"): nine guided steps (select, gather, train, house, barracks, soldiers, control group, Banner Age) with a hint for the active step and no enemy attacks.
- **Campaign** of four original missions (Timber and Toll, The Border Watch, Banner Raid, The Iron Banner) with objectives, optional bonuses, a time limit on the raid, and best times kept on the device. Mission progress is saved with the autosave.
- Control groups and extra hotkeys (see *Gameplay commands*).

### UX, audio & persistence
- 844×390 and 568×320 layout checks pass with no page overflow; all primary controls are at least 44×44 px.
- Pointer Events controls: single-finger pan with inertial fling, two-finger pinch zoom, tap selection, double-tap type selection, toggle-drag marquee, Attack-Move toggle, idle-villager cycling, army select, minimap jump.
- Safe-area inset support for notches and gesture bars; rotating to portrait shows a friendly gate.
- Procedural Web Audio SFX (chops, axes, hammers, bow twangs, sword/spear hits, horn fanfare, alerts, UI chimes, ambience), a compressor, per-sound rate limits and a voice cap. Haptics are opt-in and permission-aware.
- Auto-save to IndexedDB (localStorage fallback) every ~14 s, on pause and when the page is hidden. Fog exploration, resources, techs, Age research, production queues, units, buildings and match stats persist. Settings and a compact match history live in localStorage.
- Pauses, resumes, restarts, surrenders and shows a post-match chronicle with score, gathered resources, kills/losses, structures, and time-to-Age metrics.

---

## Architecture

```
games/crown-and-keep/
├─ index.html                    app shell, boot screen, portrait gate
├─ vite.config.ts                Vite + PWA manifest + HTTPS mode
├─ src/
│  ├─ main.ts                    bootstrap, service worker registration
│  ├─ style.css                  HUD, overlays, responsive/safe-area system
│  ├─ core/
│  │  ├─ config.ts               unit/building/tech stats, budgets, tooltips
│  │  ├─ types.ts                shared domain types
│  │  ├─ map.ts                  deterministic symmetric 64×64 map generator
│  │  ├─ math.ts                 seeded RNG, costs, formatting
│  │  ├─ spatialHash.ts          uniform-grid neighbor queries
│  │  └─ uiTypes.ts              HUD-facing contracts
│  ├─ sim/
│  │  ├─ World.ts                fixed-step authoritative simulation
│  │  └─ pathing.ts              pathing service interface
│  ├─ worker/
│  │  ├─ pathfinder.ts           A* + flow-field implementation
│  │  ├─ pathWorker.ts           dedicated worker entrypoint
│  │  └─ protocol.ts             worker message contracts
│  ├─ engine/
│  │  ├─ Game.ts                 lifecycle, commands, selection, autosave, loop
│  │  ├─ PathClient.ts           worker façade + local fallback + batching
│  │  └─ persistence.ts          IndexedDB/localStorage saves & settings
│  ├─ render/
│  │  ├─ SceneRenderer.ts        instanced scene, pools, health bars, markers
│  │  ├─ Terrain.ts              terrain mesh and fog DataTexture
│  │  ├─ CameraRig.ts            orthographic isometric touch/pinch camera
│  │  ├─ assets.ts               GLB loading/merging + procedural fallback
│  │  ├─ procedural.ts           full fallback asset kit (team masks included)
│  │  └─ materials.ts            team-color Lambert shader, fog terrain shader
│  ├─ ai/
│  │  └─ AIController.ts         economy, build order, tech, army, waves
│  ├─ ui/
│  │  ├─ HUD.ts                  responsive HUD, panels, overlays, summary
│  │  ├─ Minimap.ts              canvas minimap (fog, units, camera trapezoid)
│  │  ├─ TouchControls.ts        multi-pointer gestures and keyboard
│  │  └─ icons.ts                inline SVG iconography
│  ├─ audio/
│  │  └─ AudioManager.ts         procedural Web Audio synth
│  └─ (PWA is configured in vite.config.ts and src/main.ts)
├─ blender/
│  ├─ generate_pack.py           complete bpy starter-pack generator
│  └─ README.md                  asset spec and export guide
├─ public/
│  ├─ models/                    43 generated .glb files + manifest + atlas
│  ├─ draco/                     local Draco decoder (offline safe)
│  └─ icons/                     PWA icons + wide screenshot
├─ scripts/gen-icons.mjs         dependency-free icon renderer
└─ site/                         `npm run build` output
```

### Simulation / rendering split

- The simulation runs at a fixed **20 Hz** (`TICK_DT = 0.05`) on the main thread, but no O(grid) pathfinding runs there.
- A dedicated Web Worker owns **A\*** and **reverse-BFS flow fields**. The main thread batches path requests per microtask, uses flow fields for groups of 8+ units, and falls back to synchronous local A* if workers are unavailable.
- Units carry `prevX/prevZ` and the renderer interpolates between snapshots with the tick remainder, so motion is smooth at 60 FPS despite the 20 Hz authority.
- A **uniform spatial hash** (`SpatialHash`) supplies neighbor queries for boids separation and target acquisition.
- Collision is a custom 2D tile check with radius sampling and axis-splitting; no physics engine is imported.

### Instancing, team color and fog

- Trees, resource nodes, walls, projectiles, building stages, and every unit type are drawn via `InstancedMesh`; prop/node rendering is a handful of draw calls even with hundreds of trees.
- A single shared `MeshLambertMaterial` receives a custom `onBeforeCompile` shader:
  - `teamMask` vertex attribute from the Blender `M_Team` material (baked by the asset importer).
  - `aTeamColor` per-instance attribute selects Player blue, AI red, or neutral.
  - `aTint` per-instance attribute applies fog dimming and shader selection without extra draw calls.
- Fog is a 64×64 `DataTexture`; the terrain shader applies a five-tap blurred sample and mixes unexplored/shrouded/visible colours. The minimap reads the same simulation state.
- Blob shadows are a single instanced decal pass. A single directional sun plus a hemisphere fill illuminates the scene; no shadow-map cost on mobile.
- Pixel ratio is clamped to `min(devicePixelRatio, 1.5)` and further reduced by quality preset.

### Object/effect pooling

- Arrow, marker, particle, health-bar and floating-text systems are bounded and reused; the renderer updates fixed instance buffers instead of allocating meshes per effect.
- Orders are batched; path responses are token-checked so stale answers are discarded.
- Draw-call measurements: **13 calls / ~60k triangles with 98 units** on the automated Chromium run; typical early game is 10–21 calls. Mobile Chromium at 844×390 held 60 FPS in the test harness.

---

## Asset pipeline

The complete Blender generator lives in [`blender/generate_pack.py`](blender/generate_pack.py) and the detailed specification is in [`blender/README.md`](blender/README.md).

Summary:
- **43 assets** (5 units, 8 buildings × 4 construction stages, 5 environment props, 1 Age banner).
- **Origin** at ground center, **forward -Z after glTF conversion** (built facing +Y in Blender).
- **Rig:** 7-bone armature; clips `Idle`, `Walk`, `Work`, `Attack`, `Death`; procedural distance-based skinning is baked into each `.glb`.
- **Stage hierarchy:** `*_foundation`, `*_scaffold`, `*_complete`, `*_rubble` are separate GLBs.
- **Materials:** named palette materials + `M_Team`; shared **512² colour atlas** and **512² packed ORM** atlas (R=AO, G=Roughness, B=Metallic). UVs are box-projected into their material's atlas swatch.
- **Export:** glTF 2.0 `.glb`, Y-up, Draco mesh compression, WebP textures; Draco geometry and manifests are verified by the runtime loader.
- **Team mask:** the runtime converts `M_Team` primitives into a per-vertex team mask and drives the instanced team shader. No duplicated team meshes.
- **Fallback:** every asset key has a hand-built procedural Three.js geometry. If any GLB is missing, corrupt, or the manifest is unavailable, the game starts immediately with those meshes and matching team colours.

**Measured triangle budgets (complete models):**
| Asset | tris | budget |
|---|---:|---|
| Villager / Militia / Spearman / Archer / Scout | 448 / 466 / 464 / 424 / 506 | 400–800 |
| Town Center / House / Barracks / Archery Range / Stable | 1610 / 860 / 978 / 810 / 920 | 800–2000 |
| Lumber Camp / Mining Camp / Farm | 864 / 856 / 1564 | 800–2000 |
| Pine / Oak / Berry / Gold / Stone | 174 / 204 / 296 / 264 / 168 | 150–400 |

GLBs total **~1.4 MB** including embedded WebP atlases. The GLB `manifest.json` is precached by the service worker.

---

## Gameplay commands

### Touch
- **Drag** empty ground: pan the camera (inertial release).
- **Pinch**: zoom within tactical limits.
- **Tap** unit/building: select; **double-tap** a unit: select all visible units of that type.
- **Tap ground** with units selected: move.
- **Tap resource** with villagers selected: gather; with military selected: move.
- **Tap enemy** with units selected: attack.
- **Tap foundation or damaged friendly building** with villagers: build/repair.
- **Attack** button: arm attack-move, then tap a destination.
- **Marquee** button: arm, then drag a select box.
- **Build** → tab → structure → tap field → **Place**.
- **Set rally** on selected production buildings; then tap the field.
- **Garrison** with units selected → tap the Town Center.
- Minimap: tap or drag to jump instantly. Buttons: jump home, zoom out/in.

### Keyboard (desktop)
`WASD` / arrows pan, wheel / `+` / `-` zoom, `Space` pause, `Q` idle villager, `E` or `Ctrl/Cmd+A` select the army, `M` attack-move, `V` marquee, `X`/`Delete` stop, `H` Town Center, `Esc` cancel command modes.

**Control groups:** `1`–`9` recall a group (press twice quickly to centre the camera), `Shift+digit` or `Ctrl/Cmd+digit` assigns the current selection, `Alt+digit` adds to the group. On touch, the five chips under the Idle/Army buttons recall on tap and assign on a long press. Groups are saved with the autosave. (`Shift+digit` is the safest assign key: some browsers reserve `Ctrl+digit` for tab switching.)

---

## Persistence & PWA notes

- Service worker registration is manual and only in production builds (`import.meta.env.PROD`). Dev HTTPS is intended for layout/input testing; install/offline testing uses `npm run build && npm run preview:https`.
- Workbox precaches the app shell, worker JS chunk, Draco `.wasm`/decoder, all 43 `.glb` files, `models/manifest.json`, the atlases, icons and the manifest (JSON is explicitly included in `globPatterns`).
- The PWA manifest uses `display: "fullscreen"`, `display_override: ["fullscreen","standalone","minimal-ui"]`, `orientation: "landscape"`, 192/512 any + maskable icons and a 1280×720 screenshot.
- Runtime autosaves every 14 s while playing, plus on pause and `pagehide`. IndexedDB is preferred with localStorage fallback. Settings are stored in localStorage; match chronicles are kept separately.
- The service worker and all model fetches are same-origin (`base: './'`), so deployments under a subpath work.

---

## Tests

```bash
npm test        # Vitest: pathfinding, map, simulation, AI, difficulty, saves, control groups, tutorial and campaign
```

The suite runs the real `World` headlessly with a Promise-shaped stand-in for the path worker. It also covers save/restore round trips (including old saves without the newer optional fields) and a scripted player that completes the whole tutorial. Rendering, audio and touch gestures are not covered by automated tests.

---

## Verification performed

- `npm run build` (strict TypeScript + Vite + PWA generation) passes.
- Generated 43 GLBs with Draco + WebP; verified every unit has a 7-joint skin and five animation clips.
- Automated browser checks at **844×390, 667×375, 568×320** and portrait: no scroll overflow; all primary buttons ≥44×44; stone counter visible; portrait gate active.
- Touch gather command, pinch zoom (1.2 → 2.0), pan, minimap jump, Build menu, placement ghost and confirmation exercised.
- AI soak: reaches the Banner Age, builds economy/military infrastructure, trains armies; forced-state test reaches Keep Age.
- Save → reload → Continue restored time, age, resources and explored fog; victory overlay and match summary confirmed.
- Production service worker: scope active, manifest valid, **offline reload works**; after rebuild the asset manifest is now precached too, so GLBs/Draco load offline rather than falling back.
- Renderer stress: 98 units, 64×64 map, 250+ trees; 13 draw calls and 60k triangles, 60 FPS in the automated browser.

*FPS figures are from Chromium running on the development machine; actual phone performance depends on GPU and thermal state. The budgets are chosen to leave headroom (instancing, no realtime shadows, no post-processing).*

---

## Deliberate prototype choices / limits
- No multiplayer, naval units, market/trade, or more than three Ages.
- The Blender atlas/ORM is retained in the assets, but at runtime the vertex-palette + instanced team-mask path is used to keep draw calls and textures low. UVs and the PBR atlas are present for a future higher-material-fidelity pass.
- Unit animation in the running instanced renderer is procedural (bob/lean/lunge/death topple) rather than skeletal playback, preserving one draw call per unit type. The exported `.glb` rigs and clips are complete for a future skinned-render path.
- No external art, fonts, audio files or proprietary names are used. Everything is generated by the included tools.

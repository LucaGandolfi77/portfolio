# AFTER DUSK — Implementation Plan for `/portfolio/games/after-dusk/`

> **Target executor:** Gemini Hydrogen (execute phase by phase; verify every gate before moving on).  
> **Reference game:** [`LucaGandolfi77/random2/tree/main/phone-or-die-fps`](https://github.com/LucaGandolfi77/random2/tree/main/phone-or-die-fps)  
> **Portfolio reference templates:** `games/bucio/` (Blender headless kit pipeline + `vite-plugin-pwa` + Three.js meshopt loader + fallback) and `games/borgo-notte-stagioni/` (TypeScript + Vite + Vitest + portfolio build config).  
> **Target folder:** `games/after-dusk/` (published to `_site/games/after-dusk/` by `scripts/build-site.mjs`).

---

## 0. Execution Rules for Gemini Hydrogen

1. **Follow portfolio conventions strictly.** Never use root-relative URLs (`/assets/...`) inside `games/after-dusk/`; always use `base: './'` and relative paths so GitHub Pages under `/portfolio/games/after-dusk/` works cleanly.
2. **Never delete other apps' caches.** Set Workbox `cacheId: 'after-dusk'` and scope any custom cache names with `after-dusk-` (enforced by `scripts/audit-pages.mjs`).
3. **Never use `user-scalable=no` or `maximum-scale=1`** in `<meta name="viewport">` (enforced by portfolio quality audits); prevent unwanted mobile canvas gestures via CSS `touch-action: none` instead.
4. **Always pair Blender assets with procedural fallbacks.** Every GLB prop and Shadow model must have an exact-footprint procedural fallback so the game boots offline/instantly and passes headless tests even before models finish loading or if a pack fails.
5. **Commit per phase, never push to `main` without asking.** Run the phase's verification commands before declaring a phase complete.
6. **Blender Fallback-First Strategy:**
   Blender 4.2+ is not required to build, test, or ship `games/after-dusk/`. Author all `blender/*.py` scripts and `scripts/kit-manifest.mjs` / `scripts/pack-kit.mjs` so `npm run kit` works whenever Blender is available, while designing **rich multi-part procedural meshes** in `src/renderer/ProceduralAssets.ts`, `HouseBuilder.ts`, `ZoneBuilder.ts`, and `Shadow.ts` as the primary runtime visuals until GLBs are generated.

---

## 1. Vision & Thematic Evolution (From `phone-or-die-fps` → *After Dusk*)

### What we keep from `phone-or-die-fps`
- First-person 3D psychological thriller in Three.js + TypeScript + Web Audio API (100% client-side, zero backend, offline-capable).
- The iconic **smartphone-as-lifeline** mechanic: calling real contacts keeps the dark at bay; silence lets the Shadows advance.
- **8 rich contacts** (Sophie, Mom, Dad, Daniel, Alex, Jessica, Mike, Unknown Number) with branching dialogue, cooldowns, diminishing returns, and relationship tracking.
- **15 connected neighborhood zones** (Emma's apartment + street, park, friends' homes, bar, night market, wellness block, cemetery, harbour, metro, hospital, mall, campus) with door transitions and the **Phone Taxi**.
- **Battery management** (idle, phone screen, active call, flashlight, wall chargers, emergency power banks).
- **4 distinct Shadow archetypes** (`watcher`, `crawler`, `tall`, `mimic`) with stalking, approaching, investigating, hunting, ambushing, and flashlight-freeze behaviors.
- **Multi-slot saves**, autosave, 12 weighted random events, and **8 endings**.

### What changes to fulfill the new creative core
The game now centers deeply on **the life of Emma, a young woman who is afraid of going out at night because of dark shadows** (nyctophobia + living alone + real evening obligations):

| Dimension | Original `phone-or-die-fps` | New **After Dusk** (`games/after-dusk/`) |
|---|---|---|
| **Opening & Tone** | Drops straight into 22:00 horror text alert | Starts at **19:30 Dusk (Golden → Blue Hour)** in Emma's cozy apartment with everyday evening habits (making tea, locking balcony, checking errands) as sunset drains into darkness |
| **Why she goes outside** | Optional city exploration | **Real-life evening errands** force her across the threshold: taking out the trash, picking up asthma/anxiety medication at the 24h Night Market, returning Sophie's keys, checking on her mom, catching the last metro |
| **Core Emotional Loop** | Single `threat` meter (0–100) | Dual **Anxiety/Heartbeat (`panic` 0–100)** + **Shadow Threat (`threat` 0–100)** + **Composure (`composure` 0–100)** built by facing errands under darkness |
| **Light as Sanctuary** | Binary room light / flashlight | **Pools of Light** system: warm streetlamp cones, lit storefronts, and The Lantern Bar crowd act as visible safe islands along dark streets; stepping into unlit gaps spikes heartbeat and invites Shadows |
| **Coping Mechanics** | Call / Lock door / Flashlight | Adds **Grounding / Deep Breath (`B` / Hold button)**: 3-second rhythmic inhale-exhale that calms panic & steadies vision at the cost of standing still |
| **Phone Experience** | Contacts, Calls, Clues, Map | Adds **Evening Checklist & Diary (`Tasks`)**, realistic live **3D diegetic phone screen** synced in Emma's hand, and **Portrait-mode one-handed phone ergonomics** on mobile |
| **Graphics** | Raw `BoxGeometry` / `CylinderGeometry` + 256px canvas | **Blender-sculpted & Cycles-AO-baked GLB kits** (6 modular packs, meshopt-compressed), **rigged/animated Shadow GLBs**, volumetric flashlight beam, dynamic Dusk→Night→Dawn GLSL sky, streetlamp light halos, wet asphalt reflections, selective Bloom + Panic Post-Processing |
| **Localization** | English only | **EN + IT** switchable UI & narrative (defaulting to browser language, changeable in Settings) |

---

## 2. System Architecture

```mermaid
flowchart TB
    subgraph Build["Offline Asset & Build Pipeline"]
        BL["Blender 4.2+ Headless (blender/*.py)\nBevel + Smooth Normals + Cycles AO Bake + Rigged Shadows"]
        GP["gltfpack (meshopt + quantization)\nscripts/pack-kit.mjs"]
        IC["Sharp Icon & Screenshot Gen\nscripts/gen-icons.mjs"]
        VP["Vite 8 + TypeScript + vite-plugin-pwa\nWorkbox precache + lazy GLB cache"]
        BL --> GP --> VP
        IC --> VP
    end

    subgraph Runtime["Browser / Installed PWA Runtime"]
        CORE["Game Orchestrator (src/game/Game.ts)\nFixed-step simulation + Adaptive FPS Governor"]
        RENDER["Three.js Renderer (src/renderer/)\nSkyDome GLSL · VolumetricBeam · LightPools · PostFX"]
        ASSETS["AssetKitLoader (src/world/AssetKit.ts)\nGLTFLoader + MeshoptDecoder + Procedural Fallback"]
        WORLD["Zone & House Builders (src/world/)\n15 Zones · Instanced Decor · Spatial Colliders · Light Pools"]
        ENEMY["Shadow System (src/enemies/)\n4 Rigged Archetypes · AnimationMixer · NavGraph + LOS"]
        SYS["Core Systems (src/systems/)\nPanic/Grounding · Threat · Phone/Calls · Errands · Battery · Audio 3D · Saves"]
        INPUT["Unified Input (src/player/)\nPointerLock KB+M · Touch Twin-Stick + Gyro · Gamepad API"]
        UI["Adaptive UI (src/ui/)\nDiegetic Phone · HUD · Diary/Errands · Menus · Install Prompt"]

        CORE --> RENDER
        CORE --> WORLD
        CORE --> ENEMY
        CORE --> SYS
        INPUT --> CORE
        ASSETS --> WORLD
        ASSETS --> ENEMY
        ASSETS --> RENDER
        CORE --> UI
    end

    VP --> Runtime
```

---

## 3. Target Directory Layout

```text
games/after-dusk/
├── index.html                      # PWA shell, safe-area viewport (no user-scalable=no), theme-color
├── package.json                    # Includes "portfolio": { build, test, out: "dist", publishAt: "games/after-dusk" }
├── tsconfig.json                   # Strict ES2022 + DOM + bundler resolution
├── vite.config.ts                  # base: './', VitePWA (cacheId: 'after-dusk', manifest, workbox)
├── README.md
├── blender/                        # Deterministic Python scripts (excluded from _site by build-site.mjs)
│   ├── common.py                   # bmesh helpers, bevel, smooth-by-angle, Cycles AO baker, glow alpha encoder, GLB export
│   ├── palette.json                # Shared hex palette synced from src/data/palette.ts via scripts/kit-manifest.mjs
│   ├── build_viewmodel.py          # Emma's knit-sleeve hands, detailed smartphone, pocket flashlight
│   ├── build_shadows.py            # 4 sculpted + rigged Armature Shadow meshes + baked animation clips
│   ├── build_home.py               # Cozy lived-in apartment furniture, appliances, doors, garden, trees
│   ├── build_street.py             # Gooseneck streetlamps, cars, bus stop, facades, benches, maple trees
│   ├── build_city_interiors.py     # Bar, Night Market, Hospital, Metro, Wellness, Old Family House props
│   ├── build_city_exteriors.py     # Cemetery headstones/mausoleum, Harbour pier/boats, Campus/Mall props
│   └── build_all.py                # Master entrypoint supporting KIT_PACKS=viewmodel,shadows,...
├── public/
│   ├── icons/                      # icon-192.png, icon-512.png, maskable-192.png, maskable-512.png, favicon.svg
│   ├── screens/                    # shot-wide.png (1280x720), shot-tall.png (750x1334)
│   └── models/                     # Meshopt-compressed GLBs committed for instant CI/GitHub Pages build
│       ├── kit-viewmodel.glb       # ~120 kB (precached)
│       ├── kit-shadows.glb         # ~220 kB (precached)
│       ├── kit-home.glb            # ~380 kB (precached)
│       ├── kit-street.glb          # ~420 kB (runtime CacheFirst)
│       ├── kit-city-interiors.glb  # ~350 kB (runtime CacheFirst)
│       └── kit-city-exteriors.glb  # ~350 kB (runtime CacheFirst)
├── scripts/
│   ├── kit-manifest.mjs            # Exports TS palette + prop IDs -> blender/palette.json
│   ├── pack-kit.mjs                # Runs gltfpack (-cc -kn -kv -vtf, preserving animations on kit-shadows)
│   ├── verify-kit.mjs              # Validates every expected mesh & clip exists and meets size budgets
│   └── gen-icons.mjs               # SVG -> PNG normal + maskable icons via sharp
├── src/
│   ├── main.ts                     # Bootstrap, PWA registration, Wake Lock, install prompt
│   ├── pwa.ts                      # SW auto-update, install prompt (Android/Desktop + iOS hint), Wake Lock, visibility pause
│   ├── styles.css                  # Responsive mobile (portrait + landscape) & desktop UI, safe areas, phone bezel
│   ├── i18n/
│   │   ├── index.ts                # t(key) + lang persistence (afterdusk.v1.lang)
│   │   ├── en.ts                   # Full English strings, narrative, errands, contacts, endings
│   │   └── it.ts                   # Full Italian localization
│   ├── data/
│   │   ├── types.ts                # Core interfaces (ZoneDef, Errand, Contact, ShadowType, StateSnapshot v2)
│   │   ├── palette.ts              # Shared nocturnal & dusk-to-dawn color tokens (read by Blender manifest too)
│   │   ├── chapters.ts             # 6 chapters (19:30 Dusk -> 06:00 Dawn) + Classic Endless Night mode config
│   │   ├── errands.ts              # Emma's real-life night errands (trash, pharmacy, Sophie's keys, mom check, etc.)
│   │   ├── contacts.ts             # 8 contacts with emotional arcs & panic/threat modifiers
│   │   ├── dialogue.ts             # Branching empathetic + horror dialogue trees (original + nyctophobia arcs)
│   │   ├── events.ts               # 15 weighted atmospheric & psychological events
│   │   ├── endings.ts              # 8 endings driven by composure, relationships, clues & survival
│   │   └── zones.ts                # 15 connected zones with LightPool definitions & Blender prop placements
│   ├── game/
│   │   ├── Game.ts                 # Orchestrator, fixed-dt step, zone streaming, adaptive quality governor
│   │   ├── GameConfig.ts           # Tuned speeds, panic/threat/battery curves, 4 quality presets (low/med/high/ultra)
│   │   └── GameState.ts            # State + panic + composure + errands + versioned snapshot/restore
│   ├── renderer/
│   │   ├── SceneManager.ts         # WebGLRenderer, ACESFilmic, EffectComposer (UnrealBloom + HorrorPostPass)
│   │   ├── SkyDome.ts              # Procedural GLSL Dusk -> Starry Midnight + Moon -> Dawn sky dome
│   │   ├── LightingManager.ts      # Dynamic moon/dusk ramp, LightPools, flickering bulbs, volumetric flashlight cone
│   │   ├── WeatherFX.ts            # Lightweight GPU rain streaks, drifting fog wisps, dust motes in torch beam
│   │   ├── ProceduralAssets.ts     # Upgraded 512px PBR textures (albedo + bump/roughness) + procedural fallback meshes
│   │   └── ViewModel.ts            # First-person Emma hand + live-CanvasTexture smartphone + flashlight bob/sway
│   ├── world/
│   │   ├── AssetKit.ts             # GLTFLoader + MeshoptDecoder, per-pack lazy loader, kitMaterial() with vertex-AO + glow
│   │   ├── Interactable.ts         # World, LightPool, DoorData, HidingSpot, Interactable interfaces
│   │   ├── HouseBuilder.ts         # Emma's apartment + garden using kit-home.glb (with procedural fallback)
│   │   └── ZoneBuilder.ts          # 14 neighborhood zones using kit-street / interiors / exteriors + InstancedMesh props
│   ├── enemies/
│   │   ├── NavigationSystem.ts     # Waypoint graph + A* pathfinding
│   │   ├── Shadow.ts               # Rigged GLB Shadow (AnimationMixer) + procedural fallback + light-pool avoidance
│   │   └── ShadowManager.ts        # Spawning, spatial audio cues, light-safe rules, capture sequence
│   ├── player/
│   │   ├── FirstPersonController.ts# Smooth WASD/Stick/Gamepad movement, head-bob, breath sway, collision sliding
│   │   ├── InteractionSystem.ts    # Center-raycast + mobile tap-to-interact highlight
│   │   ├── MobileInput.ts          # Floating left thumbstick, right look pad, optional Gyro aim, curved action buttons, haptics
│   │   └── GamepadInput.ts         # Standard Gamepad API mapping (Xbox/PS/Switch)
│   ├── systems/
│   │   ├── PanicSystem.ts          # Anxiety/heartbeat (darkness vs LightPools), Grounding/Breathe mechanic, Composure growth
│   │   ├── ThreatSystem.ts         # Shadow escalation linked to silence, darkness, proximity, and panic
│   │   ├── ErrandSystem.ts         # Real-life evening task progression, waypoint compass hints, composure rewards
│   │   ├── BatterySystem.ts        # Phone + flashlight battery drain, wall chargers, power banks
│   │   ├── PhoneSystem.ts          # Phone tabs (Contacts, Call, Tasks/Diary, Map/Taxi, Clues, Messages)
│   │   ├── CallSystem.ts           # Ringing, branching dialogue, diminishing returns, signal static
│   │   ├── StorySystem.ts          # Dusk-to-dawn chapters, random events, ending resolver
│   │   ├── AudioSystem.ts          # Web Audio 3D spatial soundscape: heartbeat, surface footsteps, zone ambience, whispers
│   │   └── SaveSystem.ts           # localStorage (afterdusk.v1.*) with autosave + 3 manual slots + settings
│   └── ui/
│       ├── HUD.ts                  # Minimal diegetic HUD: crosshair, interaction prompt, panic pulse, subtle compass/errand pill, breathing ring
│       ├── PhoneUI.ts              # Realistic smartphone overlay (portrait-native & landscape-docked) + syncs to 3D hand screen
│       └── Menus.ts                # Atmospheric 3D-backdrop main menu, intro vignette, settings, saves, credits, endings, PWA install CTA
└── tests/
    ├── logic.test.ts               # Vitest unit tests: Panic, Grounding, LightPools, Errands, Threat, Calls, Saves, Endings, i18n
    └── browser-smoke.mjs           # Headless Chrome E2E test: desktop + mobile viewports, GLB loading + fallback test, zero console errors
```

---

## 4. Deep-Dive Specifications

### 4.1. Narrative, Emotional Core & Errands (`src/data/errands.ts`, `src/systems/PanicSystem.ts`)

1. **The Nyctophobia Loop**:
   - **LightPools**: Every indoor lamp, streetlamp, lit storefront, and bus shelter registers a `LightPool { center: Vector3, radius: number, strength: number, active: boolean }`.
   - When Emma is inside an active `LightPool` (`lightExposure > 0.4`):
     - `panic` decays steadily (`-4.5/s`, faster if on a phone call `-9/s`).
     - Shadows in `stalk` / `approach` states stay outside the pool rim (unless `threat >= 80` or the bulb flickers out).
   - When Emma steps into **unlit darkness** outdoors (`lightExposure < 0.25`):
     - `panic` rises (`+3.2/s` alone, reduced to `+0.9/s` while talking on the phone, `+1.4/s` with flashlight on).
     - Above `panic >= 50`: audible heartbeat accelerates, peripheral radial vignette tightens, subtle breathing sway affects aim, faint spatial whispers pan behind her.
     - Above `panic >= 85`: sprint stamina drains faster and Threat rises `+35%` faster until she reaches light, starts a call, or uses **Grounding**.
   - **Grounding / Deep Breath (`B` key or hold `Breathe` mobile button)**:
     - Holding for 3 seconds shows a soft expanding/contracting circular breathing ring (inhale 1.5s, exhale 1.5s) with gentle audio chime; drops `panic` by `-28` and steadies camera sway, while rooting movement speed to `0.2x` (creating real risk/reward if a Shadow is nearby!).
   - **Composure (`0–100`)**:
     - Gained by completing outdoor errands (`+15` each), facing a Shadow with the flashlight (`+5`), and finishing honest conversations with contacts (`+8`).
     - Higher Composure gradually reduces base darkness panic gain (up to `-35%` by Chapter 6), reflecting Emma genuinely growing braver through the night!

2. **Six-Chapter Evening-to-Dawn Progression (`19:30 → 06:00`)**:

   | Ch. | Time & Sky | Title | Core Emotional Beat | Mandatory & Optional Errands |
   |---|---|---|---|---|
   | **1** | **19:30** Golden → Blue Hour | *Before Sunset* | Emma's apartment feels warm and safe, but the hallway shadows lengthen as the sun drops. | • Boil chamomile tea in the kitchen<br>• Close the living-room curtains before full dark<br>• Take the trash bag to the curb just outside the front door (first step across the threshold; porch light flickers, a tall shadow retreats at the fence) |
   | **2** | **21:00** Deep Dusk | *Out of Medicine* | Her inhaler/anxiety prescription is empty. She has to walk down **Oaklane Street** from streetlamp to streetlamp. | • Pick up her keys & flashlight in the apartment<br>• Call Sophie while walking between streetlamp `LightPools`<br>• Reach **Night Market** (24h pharmacy counter) and pick up the prescription |
   | **3** | **23:00** Midnight | *The Quiet Street* | Streetlights start flickering; a missed call from an Unknown Number plays 3 seconds of breathing. | • Drop off spare keys at **Sophie's Apartment** (kettle is still warm, note on the table)<br>• Cross **Maple Park** (frozen lake, warm coffee cup with Emma's name)<br>• Answer the first Unknown Number call |
   | **4** | **01:00** Dead of Night | *Borrowed Warmth* | Alone in the dark, every unlit alley feels alive. Crowds and friends' voices are her only shelter. | • Reach **The Lantern Bar** (safe light sanctuary, talk to the bartender)<br>• Optional Phone Taxi errands: check **Daniel's Old Apartment** (walls of notes) or **Wellness Block** (covered mirrors) |
   | **5** | **03:00** Witching Hour | *1998* | The fear isn't random — it traces back to a summer night in 1998 and her grandmother's rule. | • Visit **The Old Family House** (read grandmother's journal + scratched family photo)<br>• Visit **Old Cemetery** or **Greystone Harbour** (headstone / mooring rope revelations)<br>• Decide who to trust during Dad/Mom/Unknown calls |
   | **6** | **05:00 → 06:00** Pale Sunrise | *Walk Into Dawn* | Battery is critical (< 15%). The sky shifts indigo → rose-gold as the final Shadows close in. | • Keep a final connection alive or hold composure using **Grounding**<br>• Return to the porch / stand in the first dawn light at **06:00** → resolves into 1 of **8 Endings** |

3. **Expanded Art Direction (Procedural-First & Blender-Ready)**:
   - **Cozy Indoors vs. Hostile Night Outdoors**: Emma's apartment uses warm amber tungsten (`#ffcf94`), soft fabric sofas with cushions, framed family photos, steaming mug on the kitchen counter, potted monstera, and curtains that cast real shadows. Outdoors uses cold steel-blue moonlight (`#7fa2cc`), wet asphalt with subtle specular reflections, and warm-amber streetlamp halos (`LightPools`) separated by oppressive ink-black gaps (`#05070c`).
   - **Multi-Part Procedural Fallbacks**: Every fallback prop in `ProceduralAssets.ts` / `HouseBuilder.ts` / `ZoneBuilder.ts` is built from layered, proportioned sub-meshes (not single boxes): curved-arm streetlamps with lantern cages, sedans with windshields/wheels/glowing taillights, park benches with slats, trees with multi-tier canopies, and Shadows with tattered cloaks, spinal spikes, claws, and pulsing crimson eyes.
   - **Classic Endless Night Mode**: Selectable from the Main Menu for players who want the pure `phone-or-die-fps` 22:00 → 06:00 survival pressure without guided chapter errands.
   - **Full EN / IT Localization**: Every menu, HUD prompt, errand description, contact dialogue tree, clue, random event, and ending has complete English and Italian copy (`src/i18n/en.ts`, `src/i18n/it.ts`).

---

### 4.2. Blender 3D Asset Pipeline (`blender/*.py`)

Follow the proven `games/bucio/blender/build_kit.py` architecture, upgraded for first-person horror detail:

1. **`blender/common.py` (Shared Modeling & Baking Framework)**:
   - Deterministic `bmesh` primitives: `box`, `cyl`, `cone`, `sphere`, `lathe`, `tube`, `slab`, `extrude_poly`, `arch`, `pillow` (subdivided + smooth), `foliage_cluster` (organic icosphere clusters with deterministic noise displacement).
   - `finish_prop(name, parts, bevel_width=0.018, angle_deg=38)`:
     - Joins sub-meshes with per-part linear sRGB vertex color (`Col` RGBA).
     - Marks emissive parts (lamp bulbs, neon tubes, lit window glass, shadow eyes, phone screen, charger LED) with **vertex alpha = `0.4`** (`glow = 1.0` in Three.js).
     - Applies **Bevel modifier** (`bevel_width`, `segments=2`, `limit_method='ANGLE'`) + **Weighted Normal / Smooth by Angle** (`angle_deg`).
     - Places a temporary matte ground plane at `y = 0` and runs **Cycles Bake (`type='AO'`, 48 samples, CPU)** directly into vertex color, multiplying AO (`0.38 + 0.62 * ao`) into RGB while preserving the alpha glow channel! (Skip AO darkening on emissive vertices so bulbs stay pure bright.)
     - Centers origin at `(0, 0, 0)` on the floor footprint so Three.js placement matches `ZoneBuilder` / `HouseBuilder` coordinates 1:1.
   - Exports each pack to `blender/kit-<pack>.raw.glb` with `bpy.ops.export_scene.gltf(export_format='GLB', export_apply=True, export_attributes=True)`.

2. **The 6 Blender Packs & Key Hero Models**:
   - **`kit-viewmodel.glb`** (`build_viewmodel.py`):
     - `vm_hand_phone`: stylized low-poly/mid-poly left/right hand with knitted sweater cuff holding a chamfered smartphone (`phone_screen` sub-mesh has clean 0..1 UVs for live `CanvasTexture`!).
     - `vm_hand_torch`: hand gripping a cylindrical tactical flashlight with ribbed handle, thumb switch, and flared reflector head.
   - **`kit-shadows.glb`** (`build_shadows.py`):
     - Builds 4 humanoid/eldritch meshes (`shadow_watcher`, `shadow_crawler`, `shadow_tall`, `shadow_mimic`) with **Blender `Armature` rigs** (pelvis, spine, chest, neck, head, upper/lower arms, clawed hands, upper/lower legs, cloak tails).
     - Generates procedural keyframed **NLA Animation Clips** right in Python (`idle`, `stalk`, `approach`, `hunt`, `lunge`, `recoil`) so `THREE.AnimationMixer` plays unsettling smooth skeletal animations (e.g. Watcher's twitching head tilt, Crawler's low scuttle, Tall One's stretching gait, Mimic's uncanny stiff walk)!
     - Note in `pack-kit.mjs`: pass `-kn -kv` without stripping animation tracks for `kit-shadows.glb`.
   - **`kit-home.glb`** (`build_home.py`, ~28 props):
     - `sofa_cozy`, `coffee_table`, `tv_console`, `bookshelf_full`, `kitchen_counter`, `fridge_retro`, `dining_table`, `dining_chair`, `bed_emma`, `nightstand`, `bedside_lamp`, `dresser_mirror`, `bathtub`, `vanity_sink`, `toilet`, `medicine_cabinet`, `door_interior`, `door_front_deadbolt`, `window_frame_curtain`, `potted_monstera`, `photo_frame`, `wall_charger`, `power_bank`, `flashlight_prop`, `house_keys`, `trash_bag`, `garden_shed`, `greenhouse`, `fence_section`, `tree_backyard`.
   - **`kit-street.glb`** (`build_street.py`, ~18 props):
     - `streetlamp_gooseneck` (curved iron post + lantern cage + glowing diffuser), `sedan_parked` (beveled hood/cabin/wheels/headlights), `bus_shelter`, `facade_townhouse_a`, `facade_townhouse_b`, `facade_corner_shop`, `park_bench`, `maple_tree_a`, `maple_tree_b`, `trash_bin`, `mailbox`, `fire_hydrant`, `park_gazebo`, `street_charger_kiosk`.
   - **`kit-city-interiors.glb`** (`build_city_interiors.py`, ~18 props):
     - `bar_counter`, `bar_stool`, `neon_lantern_sign`, `bar_bottle_shelf`, `market_freezer`, `market_shelf`, `market_checkout`, `hospital_bed`, `iv_stand`, `hospital_curtain`, `metro_turnstile`, `metro_pillar`, `metro_board`, `metro_bench`, `salon_chair`, `draped_mirror`, `antique_desk`, `grandma_journal`.
   - **`kit-city-exteriors.glb`** (`build_city_exteriors.py`, ~12 props):
     - `headstone_a`, `headstone_b`, `mausoleum`, `cemetery_gate`, `stone_bench`, `pier_section`, `bollard`, `fishing_boat`, `harbour_lamp`, `campus_building`, `campus_bleachers`, `mall_kiosk`.

3. **Compression & Loading (`scripts/pack-kit.mjs` + `src/world/AssetKit.ts`)**:
   - `gltfpack -i blender/kit-<name>.raw.glb -o public/models/kit-<name>.glb -cc -kn -kv -vtf`
   - `AssetKit.ts`:
     - Uses `GLTFLoader` + `MeshoptDecoder` (bundled from `three/addons/libs/meshopt_decoder.module.js`, zero external CDN!).
     - `kitReady(packId, timeoutMs = 4000)` mirrors `games/bucio/src/world/kit.js` — never blocks startup; uses procedural fallback if offline/slow, and hot-swaps meshes when ready.
     - `kitMaterial()` extends `MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.08 })` via `onBeforeCompile` so vertex attribute `glow` adds `totalEmissiveRadiance += vColor.rgb * vGlow * 1.6;` (triggering selective `UnrealBloomPass` on streetlights, lit windows, neon, and shadow eyes!).

---

### 4.3. Enhanced Three.js Rendering & Atmosphere (`src/renderer/`)

| Feature | Implementation Detail | Quality Tiers |
|---|---|---|
| **Dusk → Night → Dawn Sky** | `SkyDome.ts` inverted sphere with custom GLSL Rayleigh/gradient shader interpolating Zenith/Horizon colors across `19:30 → 21:30 → 04:45 → 06:00`, procedural twinkling stars, soft cloud FBM band, and illuminated moon disc | All tiers |
| **Volumetric Flashlight** | `SpotLight` + additive translucent cone mesh with custom Fresnel edge-fade GLSL shader (no hard cone edges) + drifting illuminated dust motes | Medium / High / Ultra |
| **Streetlamp Light Pools** | Ground radial decal + soft vertical light-cone shader under every active `LightPool` so players can read safe zones from 30m away | All tiers (simplified on Low) |
| **PBR Surface Detail** | 512px procedural canvas albedo + roughness + bump maps for floorboards, plaster walls, wet night asphalt (subtle streetlight specular sheen!), bathroom tiles, carpet | Bump/roughness on Med+; albedo on Low |
| **Post-Processing** | `EffectComposer` + `RenderPass` + `UnrealBloomPass` (threshold `0.88`, strength `0.42`, radius `0.35`) + custom `HorrorPostPass` (subtle film grain, panic-scaled vignette, chromatic aberration pulse near Shadows, ACES tone mapping) | High / Ultra (CSS vignette fallback on Low/Med) |
| **Adaptive FPS Governor** | Rolling 60-frame EMA in `Game.ts`; auto-scales DPR down (`0.15` steps, floor `0.75`) if FPS < 34 for 3s, with user override in Settings | Automatic |

---

### 4.4. Mobile & Desktop PWA Optimization (`vite.config.ts`, `src/pwa.ts`, `src/player/`)

1. **Manifest & Workbox (`vite.config.ts`)**:
   - `base: './'`
   - `VitePWA({ registerType: 'autoUpdate', injectRegister: null, workbox: { cacheId: 'after-dusk', globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}', 'models/kit-{viewmodel,shadows,home}.glb'], runtimeCaching: [{ urlPattern: /models\/kit-.*\.glb$/i, handler: 'CacheFirst', options: { cacheName: 'after-dusk-city-models-v1', expiration: { maxEntries: 12 } } }], navigateFallback: 'index.html', cleanupOutdatedCaches: true, clientsClaim: true, skipWaiting: true } })`
   - Manifest fields: `id: './'`, `start_url: './'`, `scope: './'`, `name: 'After Dusk — Keep the Line Open'`, `short_name: 'After Dusk'`, `display: 'standalone'`, `display_override: ['window-controls-overlay', 'standalone', 'fullscreen']`, `orientation: 'any'`, `background_color: '#070910'`, `theme_color: '#070910'`, `icons` (`192`, `512`, `maskable-192`, `maskable-512`), `screenshots` (`shot-wide.png`, `shot-tall.png`), `shortcuts` (`New Night`, `Continue`).
2. **Mobile-First UX**:
   - **Floating Dynamic Left Joystick** (spawns wherever left thumb touches on the left 45% of screen, snapping smoothly back to rest — much more comfortable than a tiny fixed circle).
   - **Right Look Pad** with adjustable sensitivity + optional **DeviceOrientation Gyroscope fine-aim** (opt-in toggle with iOS permission flow).
   - **Ergonomic Thumb Arc Buttons**: `Use` (context-highlighted when aiming at interactable), `Phone` (pulses on incoming call), `Light`, `Breathe` (hold for Grounding), `Run` (toggle or hold), `Duck`, `Menu`.
   - **Portrait & Landscape layouts**: In Portrait mode, opening the Phone slides it up cleanly like a real smartphone held in hand; HUD collapses neatly below the notch (`env(safe-area-inset-top)`).
   - **Haptics + Wake Lock + Auto-Pause**: `navigator.vibrate` patterns for heartbeat/ring/capture; `navigator.wakeLock.request('screen')`; auto-pauses cleanly on `visibilitychange` / `blur`.
3. **Desktop App UX**:
   - Instant Pointer Lock on canvas click with clear `Esc` pause overlay + drag-to-look accessibility fallback.
   - Full **Gamepad API** (`GamepadInput.ts`) with deadzones, stick look, and button prompts that auto-switch HUD hints (`[E]` vs `[A]` vs `Tap USE`).
   - Desktop install button in Main Menu (`beforeinstallprompt`) + keyboard-only navigation for menus and phone dialogue (`1`/`2`/`3` + `Tab` + `Esc`).

---

## 5. Phased Implementation Roadmap (Execute in Order)

### Phase 0 — Scaffold, Portfolio Wiring & PWA Shell
- **Goal:** Create a clean, buildable, portfolio-compliant Vite + TypeScript + Three.js + `vite-plugin-pwa` skeleton in `games/after-dusk/`.
- **Tasks:**
  1. Create `games/after-dusk/package.json` (deps: `three ^0.186.1`; devDeps: `@types/three`, `typescript ^5.9`, `vite ^8.3`, `vite-plugin-pwa ^2.0`, `vitest ^3.2`, `gltfpack ^0.25`, `sharp ^0.35`) with `"portfolio": { "build": "build", "test": "test", "out": "dist", "publishAt": "games/after-dusk" }`.
  2. Create `tsconfig.json`, `vite.config.ts` (with isolated `cacheId: 'after-dusk'` and full PWA manifest), `index.html`, `src/pwa.ts`, `scripts/gen-icons.mjs` (generating SVG → 192/512 normal & maskable PNGs in `public/icons/`).
  3. Add placeholder `public/screens/shot-wide.png` and `shot-tall.png` (replaced with real screenshots in Phase 7).
  4. Register `after-dusk` in root `assets/js/catalog-data.js` (`games/after-dusk/`, featured).
- **Verify:**
  ```bash
  cd games/after-dusk && npm install && npm run icons && npm run build
  cd ../.. && node scripts/audit-pages.mjs
  ```

### Phase 1 — Core Data, Narrative Overhaul, i18n (EN/IT) & Simulation Systems
- **Goal:** Port and evolve all non-rendering game logic from `phone-or-die-fps` with the new **Emma's night-life / nyctophobia** mechanics (`PanicSystem`, `ErrandSystem`, `LightPools`, `Composure`, EN/IT i18n) and achieve 100% unit test coverage of game rules.
- **Tasks:**
  1. Port & expand `src/data/{types,palette,chapters,contacts,dialogue,events,endings,zones}.ts` plus new `src/data/errands.ts`.
     - Chapters start at **19:30 Dusk** through **06:00 Dawn**; include Classic Survival mode flag.
     - Rewrite intros, errands, inner monologue toasts, and contact dialogue so Emma's fear of going out into the dark shadows—and her real-life reasons for stepping outside—feel grounded, intimate, and emotionally resonant.
     - Add `lightPools` coordinates & radii to every zone in `zones.ts`.
  2. Implement `src/i18n/{index,en,it}.ts` for complete English & Italian support.
  3. Implement `src/game/{GameConfig,GameState}.ts` (v2 save snapshot with `panic`, `composure`, `errandsDone`, `mode`, `lang`) and `src/systems/{PanicSystem,ErrandSystem,ThreatSystem,BatterySystem,PhoneSystem,CallSystem,StorySystem,SaveSystem}.ts`.
  4. Write comprehensive Vitest suite in `tests/logic.test.ts` (20+ tests covering panic rise in darkness vs decay in LightPools, Grounding/Breathe hold, Composure scaling, errand completion, call diminishing returns, phone taxi battery math, save/restore round-trip, all 8 endings, i18n key parity EN/IT).
- **Verify:**
  ```bash
  cd games/after-dusk && npm run typecheck && npm test
  ```

### Phase 2 — Upgraded Three.js Engine, SkyDome, Volumetric Lighting & Procedural Fallbacks
- **Goal:** Build the atmospheric 3D engine so the game already looks moody, cinematic, and runs smoothly with upgraded procedural fallbacks before Blender models are wired in.
- **Tasks:**
  1. Implement `src/renderer/SceneManager.ts` with tiered quality (`low`, `medium`, `high`, `ultra`), `ACESFilmicToneMapping`, and `EffectComposer` (`UnrealBloomPass` + custom `HorrorPostPass` for panic vignette, film grain, chromatic aberration).
  2. Implement `src/renderer/SkyDome.ts` (Dusk 19:30 → Midnight Stars/Moon → Dawn 06:00 GLSL sky shader driven by `state.hour`).
  3. Implement `src/renderer/LightingManager.ts`:
     - Smooth dusk-to-night ambient/hemisphere/moon ramp.
     - **Volumetric Flashlight** (`SpotLight` + custom Fresnel cone mesh + dust motes).
     - **Streetlamp LightPools** (ground halo decals + soft light cones + `getLightExposure(pos)` query used by `PanicSystem` and `Shadow`).
  4. Implement `src/renderer/WeatherFX.ts` (night rain streaks outdoors, drifting fog wisps, dust particles indoors).
  5. Implement `src/renderer/ProceduralAssets.ts` (512px PBR textures with roughness/bump maps + clean fallback prop geometries) and `src/renderer/ViewModel.ts` (first-person hand + live-rendered 3D phone screen + flashlight sway).
- **Verify:**
  ```bash
  cd games/after-dusk && npm run typecheck && npm run build
  ```

### Phase 3 — World Builders, Rigged-Ready Shadow AI & Unified Desktop/Mobile/Gamepad Input
- **Goal:** Build the playable 15-zone world, Shadow AI, spatial Web Audio soundscape, and ergonomic mobile + desktop + gamepad controls.
- **Tasks:**
  1. Implement `src/world/AssetKit.ts` (meshopt `GLTFLoader` + `kitMaterial()` vertex-AO/glow shader + 4s timeout procedural fallback, modeled directly on `games/bucio/src/world/kit.js`).
  2. Implement `src/world/{Interactable,HouseBuilder,ZoneBuilder}.ts`:
     - Swap static boxes for named prop placements (`placeProp('sofa_cozy', ...)` / `InstancedMesh` for repeated trees, streetlamps, headstones, shelves) that automatically pick the Blender GLB geometry when loaded or fall back to procedural geometry.
     - Register every indoor room light and outdoor streetlamp into `world.lightPools`.
  3. Implement `src/enemies/{NavigationSystem,Shadow,ShadowManager}.ts`:
     - Support `THREE.AnimationMixer` when rigged GLB from `kit-shadows.glb` is present, gracefully falling back to procedural limb animation otherwise.
     - Shadows respect active `LightPools` while `threat < 75` (circling the rim menacingly instead of blindly walking through bright streetlamps!).
  4. Implement `src/player/{FirstPersonController,InteractionSystem,MobileInput,GamepadInput}.ts` (floating left thumbstick, look pad, optional Gyro aim, curved thumb buttons, haptics, Pointer Lock + drag fallback, full Gamepad API).
  5. Implement `src/systems/AudioSystem.ts` (Web Audio 3D spatial panner: panic-scaled heartbeat, surface-aware footsteps, zone ambience beds, lo-fi phone call synth, grounding breath chime, shadow whispers).
- **Verify:**
  ```bash
  cd games/after-dusk && npm run typecheck && npm test && npm run build
  ```

### Phase 4 — Blender 3D Asset Kits (`blender/*.py`, Fallback-First)
- **Goal:** Author all 6 deterministic Blender scripts and compression/verification tooling so `npm run kit` builds Cycles-baked, meshopt-compressed GLBs whenever Blender 4.2+ is installed, while the game runs seamlessly on its multi-part procedural fallbacks in the meantime.
- **Tasks:**
  1. Implement `scripts/kit-manifest.mjs` (writes `blender/palette.json` from `src/data/palette.ts`) and `blender/common.py` (primitives, bevel, smooth-by-angle, Cycles AO bake with ground plane, vertex-alpha glow encoder, GLB export).
  2. Author the 6 modular Blender builders:
     - `blender/build_viewmodel.py` → `kit-viewmodel.glb`
     - `blender/build_shadows.py` → `kit-shadows.glb` (4 sculpted + Armature-rigged Shadow archetypes with `idle`, `stalk`, `approach`, `hunt`, `lunge`, `recoil` clips)
     - `blender/build_home.py` → `kit-home.glb` (28 cozy lived-in apartment & garden props)
     - `blender/build_street.py` → `kit-street.glb` (18 nocturnal street & park props)
     - `blender/build_city_interiors.py` → `kit-city-interiors.glb` (18 interior zone props)
     - `blender/build_city_exteriors.py` → `kit-city-exteriors.glb` (12 cemetery/harbour/campus/mall props)
     - `blender/build_all.py` master runner.
  3. Implement `scripts/pack-kit.mjs` (`gltfpack` meshopt compression; keep animation clips intact on `kit-shadows.glb`) and `scripts/verify-kit.mjs`.
  4. Check for Blender (`command -v blender` or `/Applications/Blender.app/Contents/MacOS/Blender`): if present, run `npm run kit && node scripts/verify-kit.mjs` and commit `public/models/kit-*.glb`; if not installed, verify Python syntax (`python3 -m py_compile blender/*.py`) and continue with procedural fallbacks.
- **Verify:**
  ```bash
  cd games/after-dusk && python3 -m py_compile blender/*.py && node scripts/kit-manifest.mjs
  ```

### Phase 5 — UI Polish: Diegetic Smartphone, HUD, Breathing Ring & Atmospheric Menus
- **Goal:** Craft a cohesive, atmospheric, thumb-friendly UI that feels like a native mobile & desktop app.
- **Tasks:**
  1. Implement `src/ui/PhoneUI.ts`:
     - Tabs: **Contacts**, **Active Call**, **Tasks / Diary** (errands + personal notes), **Map / Taxi** (15 zones with light/safety ratings), **Clues**, **Messages**.
     - Responsive layout: Portrait mode anchors phone full-width at bottom like holding a real device; Landscape/Desktop renders a sleek glass-framed handset on the right so the dark street remains visible on the left!
     - Renders a compact mirror onto the 3D hand phone's `CanvasTexture` so Emma's held phone glows with live time, battery, and incoming caller ID even when the full overlay is closed.
  2. Implement `src/ui/HUD.ts`:
     - Minimal translucent crosshair + dynamic interact prompt (`[E]` / `[A]` / `Tap USE`).
     - Subtle top status pill: Clock (`19:42`), Active Errand hint, Battery icon, Light-Pool safety indicator (`In Light` / `Darkness`).
     - Grounding breathing ring animation + panic edge-pulse + optional subtitles bar.
  3. Implement `src/ui/Menus.ts`:
     - Live 3D Dusk-to-Night apartment/street camera pan behind the Main Menu.
     - Mode picker (*Story: After Dusk* vs *Classic Endless Night*), Difficulty, Language (EN/IT), Graphics preset, Comfort settings (FOV, head-bob, gyro, horror intensity, text scale), 3 Save slots, Endings gallery, Credits, and **Install App (PWA)** button (with iOS Safari instructions modal).
  4. Wire everything together in `src/game/Game.ts` and `src/main.ts`.
- **Verify:**
  ```bash
  cd games/after-dusk && npm run typecheck && npm test && npm run build
  ```

### Phase 6 — Performance Tuning, Offline Resilience & Visual Polish
- **Goal:** Guarantee buttery 60 FPS on desktop & 30–60 FPS on iPhone/Android, airtight offline PWA caching, and crisp visual atmosphere.
- **Tasks:**
  1. Profile draw calls per zone (`renderer.info.render.calls` target: ≤ 45 indoors, ≤ 65 on Oaklane Street via `InstancedMesh` batching for repeated lamps, trees, fences, headstones, shelves).
  2. Test and tune the **Adaptive FPS Governor** + disposal of geometries/materials/textures on zone switch (`renderer.info.memory.geometries` must not leak across 10+ zone transitions!).
  3. Tune dusk → midnight → dawn color grading, volumetric beam opacity, bloom threshold (only lamps/phone/eyes bloom, never flat walls), and panic post-processing comfort.
  4. Verify Service Worker offline boot, cache isolation (`after-dusk*` only), Wake Lock, and visibility auto-pause.
- **Verify:**
  ```bash
  cd games/after-dusk && npm run build && npm run preview
  ```

### Phase 7 — Automated E2E Browser Smoke Test, Real Screenshots & Portfolio Integration Check
- **Goal:** End-to-end verification in real headless Chrome (desktop + mobile + offline/fallback mode), real PWA screenshots, and full portfolio CI gate pass.
- **Tasks:**
  1. Write `tests/browser-smoke.mjs` (headless Chrome / Playwright or CDP, modeled on `phone-or-die-fps/tests/browser-smoke.mjs` and `games/bucio`):
     - Verifies Main Menu, Story start at 19:30 Dusk, Blender `kit-home.glb` + `kit-viewmodel.glb` + `kit-shadows.glb` loaded (`kitSize > 0`), living room interaction, stepping outside to Oaklane Street (`kit-street.glb` lazy-loaded), LightPool vs Darkness panic shift, Grounding breath action, Phone open + Contact call + branching reply, Taxi travel, Shadow spawn + animation mixer active, Save/Load, Ending trigger, Mobile portrait + landscape touch viewport, AND a dedicated **GLB-blocked fallback check** (intercepts `*.glb` with 500 and verifies the game still boots & plays with zero uncaught errors!).
  2. Capture real screenshots into `public/screens/shot-wide.png` (1280×720) and `public/screens/shot-tall.png` (750×1334) and rebuild so the PWA manifest references authentic visuals.
  3. Run full portfolio verification from repo root:
     ```bash
     cd /Users/lgandolfi/Desktop/AI/Github/portfolio
     npm run check
     npm run build
     ```
     Confirm `_site/games/after-dusk/index.html`, `_site/games/after-dusk/manifest.webmanifest`, `_site/games/after-dusk/sw.js`, and `_site/games/after-dusk/models/*.glb` are all present and valid.

---

## 6. Asset & Performance Budgets

| Metric | Target |
|---|---|
| Core JS + CSS gzipped (excluding Three.js chunk) | ≤ 180 kB |
| Initial precached GLBs (`viewmodel` + `shadows` + `home`) | ≤ 750 kB total |
| All 6 GLB kits combined | ≤ 2.0 MB total |
| Active draw calls per zone | ≤ 65 |
| Desktop High preset FPS | 60 FPS |
| Mobile Medium preset FPS | 45–60 FPS (governor floor 30 FPS) |
| Zone transition memory leak (after 10 transitions) | 0 leaked geometries/textures |
| Unit tests (`vitest`) | ≥ 20 passing |
| Browser E2E smoke test (desktop + mobile + fallback) | 100% pass, 0 console/page errors |

---

## 7. Ready-to-Use Kickoff Prompt for Gemini Hydrogen

Copy and paste this when launching your Gemini Hydrogen session in `/Users/lgandolfi/Desktop/AI/Github/portfolio`:

> Read `docs/PLAN-AFTER-DUSK.md` in full and implement **After Dusk** in `games/after-dusk/` following every rule, specification, and verification gate in the plan. Inspect `https://github.com/LucaGandolfi77/random2/tree/main/phone-or-die-fps` for the original narrative/mechanics to evolve, and `games/bucio/` for the portfolio's exact Blender headless kit (`blender/build_kit.py` + `gltfpack` + `src/world/kit.js`) and `vite-plugin-pwa` patterns. Execute Phases 0 through 7 sequentially, running every verification command at the end of each phase before moving to the next. Do not push to `main`.

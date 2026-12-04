# TRIPOD FRONT 1899: Pocket Siege 3D — Developer Agent Blueprint

> **Target Folder:** `games/tripod-front-1899/` → published at `/portfolio/games/tripod-front-1899/site/` (and native-ready for iOS/Android via Capacitor).
> **Genre Inspiration (Mechanics Only):** Real-time portrait 1-thumb lane siege & card deployment (*Clash Royale* accessibility) fused with destructible bridges, capturable mid-lane relay, and Commander active skills (*Iron Marines* tactical agency).
> **Clean-Room IP Rule:** Inspired strictly by **H.G. Wells' 1898 public-domain novel *The War of the Worlds*** expanded with original Victorian steampunk inventions. **Zero** references, names, UI layouts, sounds, or visual silhouettes from *Supercell / Clash Royale*, Jeff Wayne's musical, the 1953 Paramount film, or the 2005 Spielberg film.

---

## 1. Product Vision & Why It Wins on Mobile

Traditional PC RTS games fail on phones because box-selecting tiny units and panning large maps require a mouse and keyboard. **Tripod Front 1899** solves mobile RTS ergonomics completely:
- The entire battlefield fits on a **tactile 3D brass-and-oak miniature war-table** viewed from a crisp elevated isometric-perspective camera in **Portrait orientation** (playable 100% with **one thumb** on a bus or train, while expanding cleanly with flanking brass telemetry panels on iPad/desktop).
- Players command either the **Royal Brass Coalition (1899 Steampunk Humanity)** or the **Crimson Mars Expedition** in 3-minute real-time tactical clashes featuring **inverse-kinematic 3-legged Martian Tripods** that physically stride over rivers and rubble, sweeping **Heat-Ray beams**, **destructible Thames bridges**, and an **Overdrive Eclipse final minute**.

---

## 2. Folder & File Architecture

```text
games/tripod-front-1899/
├── index.html
├── package.json                 # "portfolio": { build, test, out: "site", publishAt: "games/tripod-front-1899/site" }
├── tsconfig.json
├── vite.config.ts               # base: './', outDir: 'site', manualChunks: { three }, VitePWA
├── capacitor.config.json        # webDir: "site", appId: "com.lucagandolfi.tripodfront1899"
├── README.md                    # includes <!-- versioning:start --> ... <!-- versioning:end -->
├── CHANGELOG.md                 # 0.1.0 initial entry
├── blender/
│   └── build_tripod_assets.py   # Headless Blender generator → public/models/tripod_kit.glb
├── scripts/
│   └── gen-icons.mjs
├── public/
│   ├── icons/
│   └── models/                  # tripod_kit.glb (walkers, landships, bastions, bridges, airships)
├── src/
│   ├── main.ts
│   ├── styles/
│   │   └── main.css             # Brass & crimson steampunk tokens, portrait HUD, safe-area insets
│   ├── platform/
│   │   └── native-bridge.ts     # Web ↔ Capacitor adapter (Haptics, Gyro camera parallax, Storage, Share)
│   ├── i18n/
│   │   ├── index.ts
│   │   ├── en.ts
│   │   └── it.ts
│   ├── data/
│   │   ├── factions.ts          # Royal Brass Coalition & Crimson Mars Expedition metadata
│   │   ├── units.ts             # 20 deployable Unit/Structure/Strike cards (10 per faction)
│   │   ├── commanders.ts        # 2 Hero Commanders with cooldown battlefield ultimates
│   │   └── campaign-1899.ts     # 12 sectors from Horsell Common → Thames → London → Red Crater
│   ├── sim/                     # ZERO DOM/Three.js — deterministic 20 Hz fixed-step RTS engine
│   │   ├── rng.ts               # Seeded PRNG for deterministic replays & Daily Dispatch
│   │   ├── arena-map.ts         # 18×32 tile grid, 2 destructible bridges, river ford, central Relay Node
│   │   ├── sim-world.ts         # Fixed-step tick (dt = 50ms): economy, spawning, win/overtime rules
│   │   ├── steering.ts          # Lane flowfield + bridge rerouting + Tripod river-striding + separation
│   │   ├── combat.ts            # Targeting (ground/air/building), splash, Heat-Ray continuous beam, stun
│   │   └── utility-ai.ts        # Reactive RTS AI (threat scoring per lane, counter-picks, push timing)
│   ├── render/
│   │   ├── war-table-3d.ts      # 3D brass tabletop frame, water shader, eclipse lighting transition
│   │   ├── fallback-meshes.ts   # Procedural Three.js Tripods (3-leg IK!), steam tanks, dirigibles, towers
│   │   ├── tripod-ik.ts         # Procedural 3-leg stepping animation & body bob for Martian walkers
│   │   ├── vfx-system.ts        # Heat-Ray additive beam, Black Smoke volumetric puffs, Tesla arcs, debris
│   │   └── deploy-preview.ts    # 3D ground reticle, range circle, valid-zone highlight & target tether
│   ├── audio/
│   │   └── war-audio.ts         # Martian horn ("Ulla!" brass drone synth), steam hiss, cannon thud, Tesla zap
│   └── ui/
│       ├── shell.ts             # Bottom nav: War Map, Skirmish, Armory Deck, Survival, Daily Dispatch
│       ├── campaign-map.ts      # Interactive 1899 Southern England relief map with 3-star medals
│       ├── armory-deck.ts       # Pick 8-card battle deck from 10 faction cards + 3D unit turntable
│       ├── battle-hud.ts        # 4-card thumb dock, Steam/Aether bar (0–10), Commander skill, 1×/2×/Pause
│       └── gazette-report.ts    # Exports an 1899 "London Evening Gazette" Battle Report PNG
└── tests/
    ├── sim-determinism.test.ts  # Same seed + command log => bit-identical tick-3600 state
    ├── bridge-and-ik.test.ts    # Bridge destruction reroutes wheeled units while Tripods/Air cross river
    ├── combat-balance.test.ts   # All 20 cards spawn, deal damage, obey ground/air targeting & cost rules
    └── ai-skirmish.test.ts      # AI vs. AI completes full match without deadlocks or NaN positions
```

---

## 3. Core RTS Mechanics (What Makes It Deeper Than a Simple Clone)

1. **Two Asymmetric Factions (8-Card Custom Decks from 10 Faction Cards):**
   - Play **either side** in Skirmish and unlock the **Martian Counter-Campaign** after clearing Act I!
2. **Destructible Thames Bridges & Movement Classes:**
   - Two stone-and-iron bridges span the central river (`Left Span`, `Right Span`).
   - Heavy artillery, *Thunder Child* broadsides, or Martian Meteor Cylinders damage bridges. When a bridge collapses (`0 HP`), **Infantry & Wheeled Vehicles** must reroute to the other bridge for `15s` until automated Engineer Drones rebuild it—**EXCEPT** **Tall Martian Tripods** (which wade straight through the river at 80% speed using long-legged procedural IK!) and **Airships/Skimmers** (which fly over unimpeded).
3. **Central Aether-Telegraph Relay (Tug-of-War Objective):**
   - Between the two bridges sits a raised island **Relay Island**. Holding unit presence near it captures the Relay, granting **`+25%` Steam/Aether regeneration** and periodic radar pings.
4. **3-Minute Match Pacing + Eclipse Overdrive:**
   - **0:00 – 2:00 (Standard Phase):** `1.0` Steam/Aether per `2.2s` (max `10`). Destroy either Flanking Bastion (`+1 Crown`) to push your deployment zone forward; destroy the **Command Citadel** for an instant `3-Crown` victory!
   - **2:00 – 3:00 (Crimson Eclipse Overdrive):** The war-table lighting shifts dramatically to blood-amber twilight, Red Weed creeps along the riverbanks, and resource generation doubles (`2.0×`) for massive multi-Tripod vs. Landship climaxes.
   - **Sudden Death (60s Overtime):** First Bastion or Citadel destroyed wins; if still tied, lowest remaining building HP% loses.

---

## 4. Full Unit, Structure & Tactical Strike Roster (20 Cards + 2 Heroes)

### 4.1 Faction 1: Royal Brass Coalition (1899 Humanity)
- **Hero Ability (35s CD) — *Brigadier Ada Sterling's "Aegis Overcharge"*:** Grants all allied units in target radius a `+30%` fire-rate brass shield for `5s` and repairs bridges.
- **10 Cards (Pick 8 for Battle Deck):**
  1. **Rifle Fusiliers (Cost 2, Squad ×4):** Versatile ranged infantry; hits ground & air.
  2. **Clockwork Hound Pack (Cost 2, Fast Melee ×3):** High-speed brass quadrupeds that shred isolated walkers' leg joints.
  3. **Steam Lancers (Cost 3, Armored Cavalry ×2):** Charge bonus (`2×` impact damage after sprinting `3s`).
  4. **Tesla Arc Tower (Cost 4, Defensive Building):** Chains lightning across up to 3 nearby enemies; briefly stuns Heat-Ray channeling.
  5. **Sapper Field Mortar (Cost 4, Siege Building):** Long-range lobbed shells from your side of the river.
  6. **Zeppelin Gunboat (Cost 4, Air Unit):** Twin Gatling turrets firing down on ground & air targets.
  7. **Howitzer Barrage (Cost 4, Tactical Strike):** Area artillery salvo; heavy bonus damage to structures & bridges.
  8. **Mark-IV Ironclad Landship (Cost 6, Heavy Tank):** High-armor steam tank that crushes swarms and absorbs beams; targets buildings/ground.
  9. **Aether Valkyrie Squadron (Cost 5, Air ×2):** Rocket-pack troopers armed with anti-armor harpoons.
  10. **HMS *Thunder Child* Broadside (Cost 7, Ultimate Tactical Event):** Summons an armored torpedo-ram ironclad steaming across the central river, firing devastating broadsides at every enemy near the water before ramming the nearest Tripod!

### 4.2 Faction 2: Crimson Mars Expedition
- **Hero Ability (35s CD) — *Overseer Xylar-Prime's "Orbital Heat-Pulse"*:** Fires a sweeping thermal lens beam across a short vector path, melting swarms and igniting ground for `4s`.
- **10 Cards (Pick 8 for Battle Deck):**
  1. **Probe Mite Swarm (Cost 2, Swarm ×5):** Cheap metallic skitterers that overwhelm single-target cannons.
  2. **Plasma Disc Skimmer (Cost 3, Air Unit):** Agile flying saucer firing rapid emerald bolts at air & ground.
  3. **Red Weed Spore Node (Cost 3, Biome Structure):** Spreads crimson tendrils that slow enemy ground movement by `30%` and regenerate nearby Martian walkers.
  4. **Black Smoke Canister (Cost 3, Tactical Strike):** Releases a lingering toxic cloud (`5s`) that damages biological/light units without harming structures.
  5. **Scout Tri-Strider (Cost 4, Fast Walker):** Agile 3-legged reconnaissance walker; wades across rivers even when bridges are blown.
  6. **Prism Mirror Pylon (Cost 4, Defensive Building):** Focuses a continuous laser that ramps up damage the longer it locks onto a heavy tank (`Ironclad` counter).
  7. **Harvester Cage-Walker (Cost 5, Support Walker):** Melee claw walker; every 3 infantry units defeated near it refunds `+1` Aether!
  8. **Meteor Cylinder Drop (Cost 5, Deep-Strike Pod):** Crashes anywhere on the map (minor impact knockback), unsealing after `2s` to deploy 2 Probe Mites + 1 Assault Drone behind enemy lines.
  9. **Apex Fighting-Machine Tripod (Cost 7, Titan Walker):** Iconic 3-legged bronze-crimson colossus with procedural 3-leg IK stepping and a sweeping **Heat-Ray** beam.
  10. **Solar Eclipse Monolith (Cost 6, Siege Spire):** Floating obelisk that shields nearby walkers (`-25%` ranged damage taken).

---

## 5. 3D Visuals, Procedural IK & Headless Blender Pipeline

- **Procedural 3-Leg Inverse Kinematics (`src/render/tripod-ik.ts`):**
  - Even on the procedural fallback mesh (and enhanced by `tripod_kit.glb` sockets), every Tripod's 3 articulated legs compute real-time foot targets on the war-table surface, stepping in an alternating tripod gait with subtle chassis sway and river-splash ripples!
- **Headless Blender Script (`blender/build_tripod_assets.py`):**
  - Generates `public/models/tripod_kit.glb` (`≤ 1.8 MB`, single 256×256 brass/iron/crimson gradient palette material for minimal draw calls) containing modular kit meshes for Bastions, Citadels, Bridges, Ironclad, Zeppelin, Scout Strider, and Apex Tripod.
  - Mandatory `fallback-meshes.ts` builds crisp low-poly Three.js equivalents so Vitest/Playwright and cold-boot development never fail if `.glb` is absent.
- **Mobile GPU Discipline:**
  - Cap `devicePixelRatio` at `Math.min(window.devicePixelRatio, 2)`.
  - Pool projectile/particle instances (`THREE.InstancedMesh`) so zero allocations occur inside the 60 fps render loop.

---

## 6. Game Modes & Viral Share Loop

1. **1899 War Map Campaign (12 Sectors):** From *Horsell Common* and *Woking Rail Yard* to *Shepperton Ferry* (*Thunder Child* mission!), *Westminster Bridge*, and *Primrose Redoubt*. Earn 1–3 Brass Medals per sector to unlock cards & cosmetic Brass/Obsidian War-Table finishes (zero stat paywalls—level cap is flat/fair!).
2. **Custom Skirmish:** Choose Faction (Coalition or Mars), AI Difficulty (*Cadet*, *Colonel*, *Warmaster*), and Arena Weather (*Clear Noon*, *Thames Fog*, *Crimson Dusk*).
3. **Bridgehead Survival:** Defend your side of the Thames against escalating endless Martian Cylinder waves; personal best wave & time stored locally.
4. **Daily Telegram Dispatch:** Deterministic date-seeded mutator match (e.g., *Double Overdrive*, *Broken Bridges*, *Air Armada*) + **1-Tap "London Evening Gazette 1899" Front-Page PNG Export** (`gazette-report.ts`) showing headline, casualty tally, MVP unit illustration, and date seed!

---

## 7. Implementation Phases & Acceptance Gates

| Phase | Deliverables | Acceptance Gate |
| :--- | :--- | :--- |
| **P0 — Scaffold & Bridge** | Vite + TS + Three.js + PWA config, `capacitor.config.json`, `native-bridge.ts`, EN/IT dictionaries, portrait steampunk UI shell | `npm run build` outputs clean `site/` bundle with relative URLs |
| **P1 — Deterministic 20 Hz RTS Sim** | `arena-map.ts`, `sim-world.ts`, `steering.ts` (bridge collapse + Tripod river wading), `combat.ts`, 20 card definitions, `utility-ai.ts` + Vitest tests | `npm test` passes ≥ 35 simulation tests including determinism, bridge rerouting, and 10 full AI vs. AI matches |
| **P2 — 3D War-Table & Tripod IK** | `war-table-3d.ts`, `fallback-meshes.ts`, `tripod-ik.ts`, `blender/build_tripod_assets.py`, `vfx-system.ts` (Heat-Ray, Tesla, Black Smoke) | 60 fps 3D battlefield with animated 3-legged Tripods striding across terrain & water |
| **P3 — One-Thumb Card Drag & HUD** | `deploy-preview.ts` (drag card → 3D range/footprint hologram), `battle-hud.ts`, Commander ultimate button, `1×`/`2×`/Tactical Pause | Smooth 1-thumb drag-and-drop deployment on `390×844` mobile screen with haptic ticks |
| **P4 — Campaign, Armory & Modes** | 12-mission 1899 England Map, 8-card Armory Deckbuilder + 3D Unit Turntable, Skirmish, Survival, Daily Telegram Dispatch | Player can switch factions, customize 8-card decks, and progress through Campaign |
| **P5 — Gazette PNG, Audio & Polish** | `war-audio.ts` (procedural WebAudio horns, steam, cannons), `gazette-report.ts` PNG exporter, `prefers-reduced-motion` & colorblind HP bars (blue vs. amber-crimson) | Gazette PNG downloads/shares cleanly; 100% EN/IT coverage |
| **P6 — Docs & Release Gate** | `README.md` (versioning block + catalog snippet), `CHANGELOG.md`, `docs/STORE-LISTING.md` | `npm test && npm run build` 100% green |

### Catalog Registration Snippet (for `assets/js/catalog-data.js` → `games` array)
```js
['tripod-front-1899', 'Tripod Front 1899: Pocket Siege 3D', "Portrait 1-thumb 3D tabletop lane-RTS inspired by H.G. Wells' 1898 War of the Worlds: command Victorian Brass Landships or procedural-IK Martian Tripods across destructible Thames bridges in 3-minute battles. Offline PWA (EN/IT).", 'games/tripod-front-1899/site/index.html', '🛸', 'strategy', ['RTS', '3D', 'Three.js', 'Blender', 'PWA', 'Offline', 'iPhone'], true],
```

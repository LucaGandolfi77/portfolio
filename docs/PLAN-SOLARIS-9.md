# SOLARIS-9: The Last Gardener — Interactive 3D Fictional Movie App Blueprint

> **Target Folder:** `projects/solaris-9/` → published at `/portfolio/projects/solaris-9/site/` (and native-ready for iOS/Android via Capacitor).
> **Genre Inspiration (Aesthetic & UX Archetype Only):** Official interactive 3D companion, artbook, trailer director & premiere ticket apps for modern animated sci-fi features (*The Wild Robot*, *Hoppers*, *WALL-E*, *Avatar* worldguides).
> **Clean-Room IP Rule:** **100% original fictional animated feature film** produced by the fictional studio **LumenFrame Pictures**. Zero Pixar, Disney, DreamWorks, Lightstorm, or IMAX trademarks, logos, or character silhouettes. Use "Grand Format 3D Dome" instead of trademarked theater brand names.

---

## 1. Creative Vision & Story Bible

**Film Title:** *SOLARIS-9: The Last Gardener* *(IT: SOLARIS-9: L'Ultimo Giardiniere)*  
**Studio Tagline:** *"A LumenFrame Pictures 3D Feature — One tiny bot. Ten thousand years of patience. One impossible bloom."*

### Synopsis
Three centuries after humanity evacuated the tidally locked exoplanet moon **Solaris-9**, unit **Bramble-7**—a dented brass-and-porcelain botanical rover powered by a cracked solar leaf—continues tending Greenhouse Sector 04 alone. When a micrometeorite fractures the crater floor, Bramble-7 discovers **Pip**, a living bioluminescent glass-flora sprout humming at musical frequencies. Together they must journey from the scorched Day-Side across the Twilight Terminator to the Eternal Night Sea before **Sentinel-0**, the moon's dormant orbital quarantine custodian, executes its sterilization protocol.

### Why This Shines on Portfolio & App Stores
- Combines **cinema-grade 3D character animation, shader breakdown tools ("Clay / Wireframe / Exploded Cutaway"), spatial soundscapes, real-time 3D camera choreography, and interactive seat/ticket UX** inside one silky 60 fps mobile-first app—without requiring complex game AI!

---

## 2. Folder & File Architecture

```text
projects/solaris-9/
├── index.html
├── package.json                 # "portfolio": { build, test, out: "site", publishAt: "projects/solaris-9/site" }
├── tsconfig.json
├── vite.config.ts               # base: './', outDir: 'site', manualChunks: { three }, VitePWA
├── capacitor.config.json        # webDir: "site", appId: "com.lucagandolfi.solaris9"
├── README.md                    # includes <!-- versioning:start --> ... <!-- versioning:end -->
├── CHANGELOG.md                 # 0.1.0 initial entry
├── blender/
│   └── build_solaris_assets.py  # Headless Blender generator → public/models/solaris_cast.glb
├── scripts/
│   └── gen-icons.mjs
├── public/
│   ├── icons/
│   └── models/                  # solaris_cast.glb (Bramble-7, Pip, Sentinel-0, Sky-Manta, Seed Core)
├── src/
│   ├── main.ts
│   ├── styles/
│   │   └── main.css             # Bioluminescent cinema dark UI, frosted glass pills, 100dvh, safe-area
│   ├── platform/
│   │   └── native-bridge.ts     # Web ↔ Capacitor adapter (Haptics, Gyro, Storage, Native Share)
│   ├── i18n/
│   │   ├── index.ts
│   │   ├── en.ts
│   │   └── it.ts
│   ├── data/
│   │   ├── cast-data.ts         # 5 Characters + technical specs, animations & exploded callout pins
│   │   ├── biomes-data.ts       # 6 Planet Locations (lat/lon on globe, story beats, botanical scans)
│   │   ├── trailer-script.ts    # 60s keyframed camera rig, lighting cues, score cues & EN/IT subtitles
│   │   └── lore-cards.ts        # 16 unlockable Lenticular Concept-to-Render collector cards
│   ├── core/                    # Pure TS state & timeline math (100% Vitest-testable)
│   │   ├── timeline-player.ts   # Deterministic keyframe & cubic-bezier camera/subtitle interpolator
│   │   ├── seat-sightline.ts    # Auditorium 3D seat grid, acoustic sweet-spot score & FOV calculator
│   │   └── progress-store.ts    # Tracks scanned flora, unlocked lenticular cards & saved tickets
│   ├── render/
│   │   ├── stage-engine.ts      # Shared WebGLRenderer, tone mapping (ACESFilmic), adaptive DPR
│   │   ├── fallback-rigs.ts     # Detailed articulated Three.js character/diorama builders (zero-GLB boot)
│   │   ├── character-stage.ts   # 360° turntable, 5 render passes (Final, Clay, Wireframe, UV, Cutaway)
│   │   ├── planet-globe.ts      # Tidally-locked 3D Solaris-9 globe + smooth camera fly-in to 6 dioramas
│   │   ├── diorama-sets.ts      # Interactive 3D miniature sets (tap glowing flora for musical chimes!)
│   │   └── trailer-director.ts  # 2.39:1 letterbox real-time 3D teaser + live lens (24/50/85mm) & free-cam
│   ├── audio/
│   │   └── cinema-score.ts      # Procedural WebAudio soundtrack (celesta, warm synth strings, flora bells)
│   └── ui/
│       ├── shell.ts             # Bottom 5-tab bar: Stage, Planet, Trailer, Vault (Cards), Premiere
│       ├── cast-hud.ts          # Character switcher, animation emotes, "Behind the Scenes" pass selector
│       ├── planet-hud.ts        # Globe/Diorama breadcrumb, Botanical Scanner reticle, Act Storyboard drawer
│       ├── trailer-hud.ts       # Timeline scrubber, Lens selector, Director Commentary pins, Subtitles
│       ├── lenticular-vault.ts  # 16 gyro-tilting Sketch ↔ Final Render lenticular cards
│       └── premiere-studio.ts   # Interactive 3D Theater Seat Sightline Preview + Foil Ticket PNG Exporter
└── tests/
    ├── timeline-player.test.ts  # Keyframe interpolation, pause/scrub determinism, subtitle sync
    ├── seat-sightline.test.ts   # Viewing angle, screen fill %, acoustic rating & seat reservation logic
    ├── progress-vault.test.ts   # Botanical scan -> Lenticular card unlock persistence & migration
    └── data-integrity.test.ts   # EN/IT parity across all 5 characters, 6 biomes, trailer & 16 cards
```

---

## 3. Detailed Specification of the 5 Interactive 3D Modules

### Module 1 — 3D Cast Turntable & "Behind the Scenes" Render Lab (`character-stage.ts`)
- **5 Articulated 3D Cast Members** (both in `blender/build_solaris_assets.py` and `fallback-rigs.ts`):
  1. **Bramble-7 (Protagonist):** Weathered brass chassis, articulated dual-shutter camera eyes (blink/curious/happy emotes!), watering-nozzle right arm, pruning-claw left arm, and glowing glass backpack terrarium.
  2. **Pip (The Sporeling):** Translucent turquoise-and-amber glass bulb creature with 4 floating petal fins and internal bioluminescent pulse shader.
  3. **Sentinel-0 (Antagonist):** Concentric levitating obsidian-gold gyroscope rings surrounding a crimson optical core that unfolds into scan-mode.
  4. **Aether-Manta (Wildlife):** Graceful translucent sky-ray that undulates via vertex-wave animation through spore clouds.
  5. **The Genesis Seed Core (Setpiece):** Nested rotating icosahedral crystal heart refracting spectral light.
- **"Behind the Scenes" Render Pass Bar (Portfolio Showstopper):**
  - `Final PBR + Emissive` · `Sculpt Clay Matcap` · `Subdivision Wireframe` · `UV Diagnostic Grid` · **`Exploded Cutaway`** (smoothly separates Bramble-7's 8 sub-assemblies along local normals with floating 3D leader-line labels: *Cracked Solar Leaf*, *Memory Cylinder 2184*, *Brass Watering Gimbal*, *Terrarium Core*).
- **Lighting Moods:** *Bioluminescent Midnight*, *Terminator Golden Hour*, *Sentinel Red Alert*, *Neutral Studio Rim-Light*.

### Module 2 — Tidally Locked 3D Globe & 6 Miniature Film Dioramas (`planet-globe.ts` & `diorama-sets.ts`)
- Spin **Solaris-9** in 3D: scorched amber basalt on the sun-facing side, a glowing emerald-violet **Twilight Belt** around the equator, and a deep bioluminescent ocean on the dark side.
- Tap any of **6 Film Chapter Pins** to smoothly fly the camera into a bounded 3D miniature movie set:
  1. *Act I — Greenhouse Crater 04* (Bramble-7's dome & rows of tiny pots)
  2. *Act I — The Meteor Fissure* (where Pip awakens)
  3. *Act II — Singing Basalt Organ* (wind-carved hexagonal pillars that play musical notes when tapped!)
  4. *Act II — Twilight Glass Canopy* (giant glowing crystal mushrooms & drifting Aether-Mantas)
  5. *Act III — Orbital Elevator Ruin* (Sentinel-0 confrontation in zero-G debris)
  6. *Finale — Night-Sea Bloom* (bioluminescent tide awakening across the moon)
- **Botanical Scanner Mechanic:** Each diorama hides 2–3 scannable anomalies; tapping them plays a harmonic chime and unlocks **Lenticular Collector Cards** in the Vault!

### Module 3 — Real-Time 60-Second 3D Teaser Trailer & Director Mode (`trailer-director.ts`)
- Instead of embedding a heavy static `.mp4` file, render a **live 60-second real-time Three.js animated teaser** across 6 choreographed shots with:
  - Smooth `2.39:1` letterbox cinema mask + subtle film grain toggle.
  - Synchronized **EN / IT** narration cards and dialogue/caption subtitles.
  - Procedural WebAudio orchestral-synth crescendo (`cinema-score.ts`) locked to timeline `t` (`0.0s → 60.0s`).
  - **Interactive Director Controls:** Scrub to any second, switch virtual cinema lenses (`24mm Wide`, `50mm Anamorphic`, `85mm Close-Up`), toggle **Director's Commentary Pins** explaining how each shot's lighting/shader works, or toggle **Free-Cam Override** to orbit around the live paused/playing movie shot!

### Module 4 — 16 Gyro-Tilting 3D Lenticular Concept Cards (`lenticular-vault.ts`)
- Collectible gallery of 16 cards (4 unlocked at start, 12 unlocked by exploring Cast, Dioramas, and watching the Teaser—plus a "Unlock All Showcase Mode" toggle in Settings for hurried portfolio reviewers!).
- Custom GLSL lenticular shader cross-fades horizontally with tilt angle (`roll`) between **2D Storyboard Blueprint Sketch** (white chalk/pencil lines on blueprint indigo) and **Full-Color 3D Rendered Artwork** with specular ridged-plastic lenticular ribs!

### Module 5 — 3D Grand-Dome Seat Sightline Preview & Premiere Ticket Studio (`premiere-studio.ts`)
- **Interactive 3D Auditorium Seat Picker:** Tap any seat across a curved 8-row × 12-seat 3D theater amphitheater; the 3D viewport immediately switches to **your exact eye-level sightline from that seat** looking at *SOLARIS-9* playing on the curved giant screen, displaying FOV coverage % and Acoustic Sweet-Spot score!
- **Holographic Premiere Boarding Pass Generator:** Enter guest name (stored locally only), choose seat & favorite cast emblem (*Bramble-7*, *Pip*, or *Sentinel-0*), inspect the gold-foil embossed 3D ticket with gyroscope tilt, and export/share a crisp `1080×1920` PNG!

---

## 4. Implementation Phases & Acceptance Gates

| Phase | Deliverables | Acceptance Gate |
| :--- | :--- | :--- |
| **P0 — Scaffold & Native Bridge** | Vite + TS + Three.js + PWA setup, `capacitor.config.json`, `native-bridge.ts`, EN/IT dictionaries, cinema-glass responsive shell | `npm run build` produces `site/` cleanly with relative URLs; zero console errors |
| **P1 — Core Timeline, Sightline & Data** | `timeline-player.ts`, `seat-sightline.ts`, `progress-store.ts`, complete EN/IT cast, biome, trailer & card data + Vitest tests | `npm test` passes ≥ 30 tests verifying timeline interpolation, seat math, persistence, and EN/IT key parity |
| **P2 — 3D Cast Stage & Render Lab** | `fallback-rigs.ts`, `blender/build_solaris_assets.py`, `character-stage.ts` (5 animated rigs + Clay/Wireframe/UV/Exploded Cutaway + 4 lighting presets) | Smooth 60 fps turntable on mobile viewport; all 5 render passes & exploded callout pins work cleanly |
| **P3 — 3D Globe & 6 Biome Dioramas** | `planet-globe.ts`, `diorama-sets.ts`, interactive musical flora taps, Botanical Scanner unlocking Vault cards | Seamless camera transition from spinning Solaris-9 globe into all 6 interactive dioramas |
| **P4 — Real-Time 60s Teaser Director** | `trailer-director.ts`, `cinema-score.ts` (WebAudio), timeline scrubber, 24/50/85mm lens switcher, Free-Cam override, EN/IT subtitles | Full 60s teaser plays smoothly from `0:00` to `1:00`, pauses/scrubs accurately, and respects `prefers-reduced-motion` |
| **P5 — Lenticular Vault & 3D Ticket Studio** | `lenticular-vault.ts` (sketch ↔ render GLSL lenticular shader), `premiere-studio.ts` (3D theater seat sightline + `1080×1920` Foil Ticket PNG export) | Seat picker updates 3D screen sightline in real time; PNG ticket exports cleanly via Share/Download |
| **P6 — Docs & Release Gate** | `README.md` (versioning block + catalog snippet), `CHANGELOG.md`, `docs/STORE-LISTING.md` | `npm test && npm run build` 100% green |

### Catalog Registration Snippet (for `assets/js/catalog-data.js` → `projectExtras` array)
```js
['solaris-9', 'SOLARIS-9: The Last Gardener — 3D Film Universe', 'Interactive 3D movie companion for an original animated sci-fi film: inspect 5 rigs with Clay/Wireframe/Cutaway modes, explore 6 planet dioramas, direct a real-time 60s 3D teaser, and mint holographic Premiere Tickets. Offline PWA (EN/IT).', 'projects/solaris-9/site/index.html', '🌱', 'creative', ['3D', 'Three.js', 'Blender', 'Cinema', 'PWA', 'Offline', 'iPhone']],
```
*(Note: matches the 7-tuple `[id, title, description, href, icon, category, badges]` format of `projectExtras` in `assets/js/catalog-data.js`!)*

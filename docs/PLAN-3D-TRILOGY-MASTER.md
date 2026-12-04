# 3D Mobile Trilogy — Master Architecture, Portfolio Integration & iOS/Android Handoff Plan

> **Purpose:** Master orchestration blueprint and copy-paste prompts to hand off to **one sequential Developer Agent** or **three parallel Developer Agents** to build three 100% copyright-free, mobile-first 3D flagship apps inside this portfolio repository—ready today as offline GitHub Pages PWAs and architected from Day 1 to wrap cleanly into native **iOS (App Store)** and **Android (Google Play)** apps via Capacitor.

---

## 1. The Trilogy Overview

| # | Project Title | Target Folder & Published Path | Genre Inspiration *(Mechanics Only, Zero IP)* | 100% Copyright-Free World & IP | Spec File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | **Mythos Pocket 3D: Pantheon Pack & Snap** | `games/mythos-pocket/` → `games/mythos-pocket/site/` | *Pokémon TCG Pocket* (3D pack tear + gyro holographic/diorama cards) + *Marvel Snap* (3-min, 6-turn, 3-lane simultaneous battler) | **Public-Domain World Mythology:** *Olympus* (Greek), *Asgard* (Norse), *Duat* (Egyptian), *Celestial Jade* (Sun Wukong / Ne Zha folklore) | [`docs/PLAN-MYTHOS-POCKET.md`](./PLAN-MYTHOS-POCKET.md) |
| **2** | **Tripod Front 1899: Pocket Siege 3D** | `games/tripod-front-1899/` → `games/tripod-front-1899/site/` | *Clash Royale* (portrait 1-thumb drag-and-drop lane RTS) + *Iron Marines* (hero & tactical abilities) | **H.G. Wells' *The War of the Worlds* (1898 Public Domain):** *Victorian Brass Coalition* vs. *Crimson Martian Tripods* on a 3D miniature war-table | [`docs/PLAN-TRIPOD-FRONT-1899.md`](./PLAN-TRIPOD-FRONT-1899.md) |
| **3** | **SOLARIS-9: The Last Gardener** | `projects/solaris-9/` → `projects/solaris-9/site/` | *The Wild Robot*, *Hoppers*, *WALL-E*, *Avatar* (interactive 3D animated film universe & promo experience) | **100% Original Fictional 2027 3D Animated Feature** by fictional studio *LumenFrame Pictures*: lonely brass bot **Bramble-7** on a bioluminescent glass-flora moon | [`docs/PLAN-SOLARIS-9.md`](./PLAN-SOLARIS-9.md) |

> **Non-Overlap Check Against Existing Portfolio:**
> - Complements `games/aetherstorm-dominion` (grim futuristic *Dawn of War* squad RTS) with a portrait-first 1-thumb Victorian vs. Martian lane-siege RTS (`tripod-front-1899`).
> - Complements `projects/tarot-sanctuary` (divination & oracle spreads) with a tactile booster-pack ripper + competitive 3-lane card battler (`mythos-pocket`).
> - Introduces a brand-new flagship interactive 3D animated cinema showcase (`solaris-9`).

---

## 2. Strict Copyright, Trademark & Asset Clean-Room Rules

Every agent executing any of the three plans **must** obey these rules without exception:

1. **Copy Mechanics & UX Feel, Never Protected IP:**
   - Never reference *Pokémon*, *Marvel*, *Clash Royale*, *Supercell*, *Pixar*, *DreamWorks*, *Disney*, *Dune*, or *Avatar* anywhere in UI text, code identifiers, comments, shaders, card names, or store metadata.
2. **Public Domain & Original Creations Only:**
   - **Mythos Pocket 3D:** Use ancient mythological figures (*Zeus, Athena, Odin, Thor, Fenrir, Anubis, Ra, Sun Wukong, Ne Zha, Amaterasu*) with 100% original visual designs, epithets, and flavor text.
   - **Tripod Front 1899:** Draws exclusively from H.G. Wells' 1898 public-domain novel (*Heat-Ray, Tripod Fighting-Machine, Black Smoke, HMS Thunder Child*) expanded with original Victorian steampunk inventions (never use Jeff Wayne musical designs, 1953 Paramount designs, or 2005 Spielberg tripod silhouettes).
   - **SOLARIS-9:** 100% original characters, studio name (*LumenFrame Pictures*), planet lore, procedural soundtrack, and typography.
3. **100% Reproducible Self-Generated Assets:**
   - **3D Models:** Generated locally via headless Python Blender scripts (`blender/build_*.py` → `public/models/*.glb`) **with mandatory procedural Three.js geometry fallbacks** (`src/render/fallback-meshes.ts`) so the app runs, tests, and renders at 60 fps even before Blender is invoked.
   - **Audio:** 100% procedural WebAudio synthesizers + impulse-response spatial reverbs (zero downloaded MP3/WAV samples with unclear licenses).
   - **Icons & Textures:** Generated deterministically via Node scripts (`scripts/gen-icons.mjs` + procedural canvas/shader atlases).

---

## 3. Unified Technical Stack (Portfolio PWA Today → iOS & Android Native Tomorrow)

All three projects follow the proven portfolio flagship stack (`projects/tarot-sanctuary/` & `games/aetherstorm-dominion/`):

| Layer | Choice | Why It Fits Portfolio + iOS/Android |
| :--- | :--- | :--- |
| **Language & Build** | **TypeScript 5.9 + Vite 8** (`base: './'`, `outDir: 'site'`) | Compiles to static relative assets for `/portfolio/` AND drops directly into Capacitor (`webDir: 'site'`). |
| **3D Engine** | **Three.js `^0.186.1`** (manual Rollup chunk `three`) + `GLTFLoader` + custom GLSL shaders | Runs 60 fps on iPhone Safari WebGL2, Android Chrome, and WKWebView. |
| **Blender Pipeline** | Headless Python (`blender --background --factory-startup --python blender/build_*.py`) + Procedural Three.js Fallback | Zero external copyright risk; committed `.glb` under strict triangle/byte budgets; `scripts/build-site.mjs` automatically strips `.py` from `_site/`. |
| **Offline PWA** | `vite-plugin-pwa` (`workbox.cacheId = '<slug>-' + pkg.version`) OR custom versioned `sw.js` with `__BUILD_ID__` | Passes `npm run versions:check` and works 100% offline on iPhone "Add to Home Screen". |
| **Testing** | **Vitest** (`npm test` inside app) + pure deterministic simulation tests (`tests/*.test.ts`) | Automatically executed by `scripts/build-site.mjs` via the `"portfolio"` block in `package.json`. |
| **Localization** | **EN + IT** full dictionary (`src/i18n/{en,it}.ts`), synced with `document.documentElement.lang` & portfolio language preference | Bilingual out of the box for both Italian/international portfolio visitors and dual-language App Store listings. |
| **Mobile Ergonomics** | Portrait-first (`100dvh`), `env(safe-area-inset-*)` notch/Dynamic Island padding, `touch-action: none` on 3D canvas, ≥ 44×44 px hit targets, `prefers-reduced-motion` support | Feels indistinguishable from a native Swift/Kotlin app on iPhone & Android. |

### 3.1 Mandatory `src/platform/native-bridge.ts` (Built in Phase 0 of Every App)

To make the future transition to **iOS App Store** and **Google Play Store** effortless, every project must route all device APIs through `src/platform/native-bridge.ts` instead of calling browser globals directly:

```ts
export interface PlatformBridge {
  readonly isNativeApp: boolean; // true when window.Capacitor?.isNativePlatform()
  hapticImpact(style: 'light' | 'medium' | 'heavy' | 'success' | 'warning'): void;
  requestGyroPermission(): Promise<boolean>;
  onOrientation(cb: (tilt: { pitch: number; roll: number }) => void): () => void;
  saveJson<T>(key: string, data: T): Promise<void>;
  loadJson<T>(key: string, fallback: T): Promise<T>;
  sharePng(blob: Blob, filename: string, title: string, text: string): Promise<void>;
  setKeepAwake(enabled: boolean): Promise<void>;
  // Ethical Store Hook: returns 'unlocked' on Web Portfolio; binds to StoreKit 2 / Play Billing on Native
  hasEntitlement(sku: string): boolean;
}
```

- **Why this matters:** `scripts/build-site.mjs` already excludes `capacitor.config.*`, `ios/`, and `android/` from GitHub Pages! When Luca is ready to ship on the App Store & Google Play, adding Capacitor inside `games/mythos-pocket/`, `games/tripod-front-1899/`, or `projects/solaris-9/` takes 4 commands (`npm i @capacitor/core @capacitor/cli @capacitor/ios @capacitor/android @capacitor/haptics`, `npx cap init`, `npx cap add ios android`, `npx cap sync`) with **zero changes to `src/core/` or `src/ui/`**.

---

## 4. Portfolio Repository Integration Rules (Mandatory Checklist)

Every agent must follow these repository rules so CI (`quality.yml` and `deploy.yml`) stays 100% green:

1. **Relative Paths Only (`./`):** Never use root-relative `/assets/...` or `/icons/...` because GitHub Pages serves the repo under `/portfolio/`.
2. **Never Zoom-Lock Viewport:** Use `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` (never `user-scalable=no` or `maximum-scale=1`, which fails accessibility audits). Prevent unwanted pinch-zoom on the 3D canvas via CSS `touch-action: none`.
3. **`package.json` Portfolio & Versioning Blocks:**
   ```json
   "portfolio": {
     "build": "build",
     "test": "test",
     "out": "site",
     "publishAt": "<games|projects>/<slug>/site"
   },
   "versioning": {
     "id": "<slug>",
     "type": "<game|project>",
     "status": "alpha",
     "releaseDate": "2026-12-04"
   }
   ```
   Commit the compiled `site/` output if other Vite apps (`tarot-sanctuary`, `aetherstorm-dominion`) track `site/` in git so fast previews and Pages audits always resolve `<slug>/site/index.html`.
4. **Versioning Docs:** Include `README.md` (with the `<!-- versioning:start --> ... <!-- versioning:end -->` block) and `CHANGELOG.md` (`0.1.0` initial entry) in each app root.
5. **Catalog Registration *(Coordination Note for Parallel Agents)*:**
   - If running **one sequential agent**, register each app in `assets/js/catalog-data.js` (`games` array for Projects 1 & 2; `projectExtras` array for Project 3) and run `npm run versions:generate && npm run versions:check`.
   - If running **three parallel agents in isolated worktrees/branches**, have each agent stay strictly inside its own folder (`games/mythos-pocket/`, `games/tripod-front-1899/`, `projects/solaris-9/`) and run catalog registration (`assets/js/catalog-data.js` + `npm run versions:generate`) **once at merge time** to avoid merge conflicts on `data/catalog.json`!
6. **Final Verification Gate:**
   - Inside the app folder: `npm test && npm run build` (0 TypeScript errors, all Vitest suites green).
   - At repo root (after catalog registration): `npm run versions:check && npm run check && npm run build:fast`.

---

## 5. Future Native iOS & Android Store Rollout Blueprint (Phase N+1)

Once the 3 apps are live on the portfolio, use this exact native packaging blueprint for each app:

| App | Bundle ID (`ios` & `android`) | Screen Orientation | Native Capabilities Used | Suggested Store Model (Zero Pay-to-Win) |
| :--- | :--- | :--- | :--- | :--- |
| **Mythos Pocket 3D** | `com.lucagandolfi.mythospocket` | Portrait | CoreHaptics on pack-tear & foil reveal, Motion gyro for 3D cards, Local Notifications ("Daily Pantheon Pack Ready") | Free base (Olympus + Asgard sets) + one-time *"Full Pantheon Vault"* IAP (`€3.99`) unlocking Duat + Celestial Jade expansions & gold binder frames |
| **Tripod Front 1899** | `com.lucagandolfi.tripodfront1899` | Portrait (with Landscape tablet support) | CoreHaptics on Tripod Heat-Ray & artillery impacts, KeepAwake during battles, Game Center / Play Games leaderboards | Free Act I (Surrey Invasion) + one-time *"Commander's Warchest"* unlock (`€3.99`) for Full Campaign, Martian Playable Faction & Brass Skins |
| **SOLARIS-9** | `com.lucagandolfi.solaris9` | Portrait & Landscape | Motion gyro for Lenticular Cards, Native Share Sheet for 4K Premiere Tickets, Spatial Stereo WebAudio | Premium Showcase / Artbook App (`€1.99` or Free Flagship Brand Funnel cross-promoting your games!) |

Each app folder should include a ready-to-use `capacitor.config.json` template (ignored by `scripts/build-site.mjs` on GitHub Pages) and `docs/STORE-LISTING.md` (EN + IT App Store & Google Play descriptions + screenshot checklist).

---

## 6. Copy-Paste Prompts to Give to Your Builder Agent(s)

### Option 1 — Run 3 Agents in Parallel (Fastest & Cleanest)

Give each agent its own prompt below. Because each prompt scopes the agent strictly to its own folder until merge, all three can build simultaneously without stepping on each other!

#### Prompt for Agent 1 — *Mythos Pocket 3D* (`games/mythos-pocket/`)
```text
Read `docs/PLAN-3D-TRILOGY-MASTER.md` and `docs/PLAN-MYTHOS-POCKET.md` in full, and inspect `projects/tarot-sanctuary/` as a reference for the TypeScript + Vite + Three.js + Blender + PWA `site/` setup in this repository.

Build the complete `games/mythos-pocket/` project (*Mythos Pocket 3D: Pantheon Pack & Snap*) phase by phase from P0 through P6:
1. Stay strictly inside `games/mythos-pocket/` (do not edit shared root catalog files yet if other agents are working in parallel; leave the exact 1-line `catalog-data.js` snippet in `games/mythos-pocket/README.md` unless instructed to register it).
2. Follow all clean-room IP rules (100% public-domain Greek, Norse, Egyptian, and Eastern mythology; zero Pokémon/Marvel trademarks).
3. Implement `src/platform/native-bridge.ts`, procedural Three.js fallbacks + headless Blender script (`blender/build_mythos_assets.py`), tactile 3D swipe-to-rip booster pack opening, gyroscope/touch 3D holographic & parallax diorama shader cards, 60-card database across 4 pantheons, Binder & Deckbuilder, deterministic 6-turn 3-Location simultaneous card battler with Pantheon Surge stakes + heuristic AI, EN/IT localization, procedural WebAudio, shareable Pull PNG exporter, and Vitest unit tests.
4. Run `npm test` and `npm run build` inside `games/mythos-pocket/` so `site/` builds cleanly with zero errors.
```

#### Prompt for Agent 2 — *Tripod Front 1899* (`games/tripod-front-1899/`)
```text
Read `docs/PLAN-3D-TRILOGY-MASTER.md` and `docs/PLAN-TRIPOD-FRONT-1899.md` in full, and inspect `games/aetherstorm-dominion/` and `projects/tarot-sanctuary/` as references for how Vite + TypeScript + Three.js + Blender + PWA `site/` apps are structured in this repository.

Build the complete `games/tripod-front-1899/` project (*Tripod Front 1899: Pocket Siege 3D*) phase by phase from P0 through P6:
1. Stay strictly inside `games/tripod-front-1899/` (leave the exact 1-line `catalog-data.js` snippet in `games/tripod-front-1899/README.md` unless instructed to register it).
2. Follow all clean-room IP rules (H.G. Wells' 1898 public-domain *War of the Worlds* + original Victorian Brass Coalition vs. Crimson Martian Tripods; zero Supercell/Clash Royale or modern film trademarks).
3. Implement `src/platform/native-bridge.ts`, deterministic fixed-step 20 Hz RTS simulation (`src/sim/`), portrait-first 1-thumb card drag-and-drop onto a 3D miniature war-table with two destructible bridges, 2 playable factions (16 units/spells/structures + 2 Commanders), Steam/Aether overdrive surge, 12-mission Map of Southern England campaign + Skirmish vs. Utility AI + Daily Siege seed, procedural Three.js models + headless Blender script (`blender/build_tripod_assets.py`), EN/IT localization, procedural WebAudio, Battle Report PNG exporter, and Vitest simulation tests.
4. Run `npm test` and `npm run build` inside `games/tripod-front-1899/` so `site/` builds cleanly with zero errors.
```

#### Prompt for Agent 3 — *SOLARIS-9: The Last Gardener* (`projects/solaris-9/`)
```text
Read `docs/PLAN-3D-TRILOGY-MASTER.md` and `docs/PLAN-SOLARIS-9.md` in full, and inspect `projects/tarot-sanctuary/` as a reference for how Vite + TypeScript + Three.js + Blender + PWA `site/` projects are structured in this repository.

Build the complete `projects/solaris-9/` project (*SOLARIS-9: The Last Gardener — Interactive 3D Film Universe*) phase by phase from P0 through P6:
1. Stay strictly inside `projects/solaris-9/` (leave the exact 1-line `catalog-data.js` snippet in `projects/solaris-9/README.md` unless instructed to register it).
2. Follow all clean-room IP rules (100% original fictional 2027 3D animated sci-fi film by fictional studio *LumenFrame Pictures* starring brass terraforming bot Bramble-7; zero Pixar/DreamWorks/Avatar trademarks).
3. Implement `src/platform/native-bridge.ts`, procedural Three.js character/biome rigs + headless Blender script (`blender/build_solaris_assets.py`), 3D Hero Character Turntable (5 animated characters + Exploded Cutaway + Clay/Wireframe/Lighting "Behind the Scenes" Studio mode), Interactive 3D Solaris-9 Biome Globe & 6 fly-in 3D Scene Dioramas, Real-Time 60s In-Engine 3D Teaser Trailer Director Mode (letterbox 2.39:1, camera choreography, EN/IT subtitles, live lens/DOF controls, procedural orchestral-synth score), 16 unlockable 3D Lenticular Lore Cards, and Personalized Holographic IMAX-Style Premiere Ticket Studio with PNG export + Vitest tests.
4. Run `npm test` and `npm run build` inside `projects/solaris-9/` so `site/` builds cleanly with zero errors.
```

### Option 2 — Single Orchestrator Prompt (If Giving All 3 to One Agent / `/teamwork` / `/goal`)
```text
Read `docs/PLAN-3D-TRILOGY-MASTER.md`, `docs/PLAN-MYTHOS-POCKET.md`, `docs/PLAN-TRIPOD-FRONT-1899.md`, and `docs/PLAN-SOLARIS-9.md`. Build all three 3D mobile-first PWA projects (`games/mythos-pocket/`, `games/tripod-front-1899/`, and `projects/solaris-9/`), run each app's Vitest suite and Vite `site/` build, then register all three in `assets/js/catalog-data.js` and verify `npm run versions:generate && npm run versions:check && npm run check` pass with zero errors.
```

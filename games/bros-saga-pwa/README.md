# TWINSPARK SAGA — The Clockstar Letter

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-17

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

> Rebranded from **BROS. SAGA** (`bros-saga-pwa`, originally imported from `LucaGandolfi77/random2` at commit `61c9987`) into **TWINSPARK SAGA — The Clockstar Letter**. The catalog ID and URL stay `games/bros-saga-pwa/` for compatibility.

A mobile-first 2D timed-action RPG about **Nib and Tock**, two cogmice of the Clockwork Wards who set out when the Clockstar goes dark. Explore an overworld with both mice at once, then win turn-based battles with **A/B timing cues, spring jumps, hammer swings, charged hold-release attacks and cooperative Twin Arts** — against up to **three enemies** at a time.

Characters, names, world, story and art are original. No third-party assets or characters are used.

## Nib & Tock

- **NIB** — round forge-mouse: ember scarf, brass goggles, leather apron, oversized spring hammer gauntlet and a sparking tail. Fire-aligned, sturdier, spring-jump specialist.
- **TOCK** — tall storm-rat: long ears, monocle, striped scarf, magnetic glove and coil backpack. Thunder-aligned, faster, precise charged attacks.
- Both are original non-human cogmouse designs built procedurally in Blender; no caps, moustaches or overalls. Existing saves with `pip`/`pop` are migrated automatically to `nib`/`tock`.

## Directory

```
bros-saga-pwa/
├── index.html, package.json, tsconfig.json, vite.config.ts
├── public/
│   ├── manifest.webmanifest, sw.js, icon.svg
│   └── art/       Blender-rendered backdrops, key art, sprite/tile atlases and PWA icons
├── blender/       build_art.py, build_sprites.py, build_tiles.py and the bros-saga.blend source scene
├── src/
│   ├── main.ts
│   ├── game/      Types, constants and the game orchestrator (save v4 + migration, settings)
│   ├── data/      Cogmice, enemies (with escorts and defence cues), areas, items, moves, powers
│   ├── systems/   Overworld, BattleSystem cue engine, audio, minigames, meta progression
│   ├── render/    Sprite/tile atlas loaders, procedural fallback and canvas renderer
│   ├── input/     Keyboard and touch controls
│   └── ui/        Menus, HUD, dialogue, multi-enemy battle interface
├── tests/         Logic tests, browser smoke test, mobile smoke test and screenshots
└── dist/          Production build (generated)
```

## Technology

TypeScript · Vite · Canvas 2D · Web Audio API · localStorage · Service Worker.
The 13 area backdrops, title/key art, PWA icons, hero/enemy sprites and overworld tiles are pre-rendered with **Blender 5.3** (Workbench, flat materials, no external textures); sound effects and the 18-track chiptune score are generated at runtime. Procedural sprites and tiles remain as a fallback while atlases load.

## Gameplay

### Overworld
- Move with arrows/WASD or the touch D-pad; the other cogmouse follows. **SWAP** changes the leader.
- **A**: jump, open chests, talk to quest NPCs and strike roaming enemies first (jump opening: softened enemies).
- **B**: hammer swing — breaks **spark caches** for coins and strikes first with a hammer opening (cracked armour).
- **POWER**: uses unlocked field powers — Spring Jump (double jump), Anvil Drop, Coil Glide, Forge Dash / Volt Dash and Link Guard.
- 13 deterministic areas, 10 bosses, chests, spark caches, side quests, roaming multi-enemy encounters.

### Battle: A/B cue engine
Battles support **1–3 enemies** (regular encounters scale with area; bosses bring escorts). Each round alternates Nib and Tock; **SWAP** (Tab or button) chooses who acts, **TARGET** (Q, button or tapping an enemy HP card) picks the target.

Cues are data-driven per move:

| Move | Cues | Notes |
| --- | --- | --- |
| **JUMP** | A, A | Two timed bounces; perfect double bounce deals bonus damage. |
| **HAMMER** | B | Heavy swing; good hits stun the target. |
| **Cinder Hand / Arc Hand** | A | Elemental palm; Arc Hand shocks. |
| **Cog Combo** (3 BP) | A, B | Single-target Twin Art. |
| **Gearstorm** (5 BP) | A, B, A | Hits every enemy. |
| **Clockstar Rush** (8 BP) | A, B, B, hold-release A | Final Twin Art, hits every enemy. |
| **Spring Storm** (3 BP) | A, A, A | Stuns the target. |
| **Anvil Drop** (2 BP) | A, hold-release B | Quakes and stuns all enemies. |
| **Forge Rush** (3 BP) | A, A, A | Burns the target. |
| **Arc Tether** (3 BP) | hold-release B | Shocks every enemy. |
| **Link Guard** (4 BP) | B | Counters the next enemy attack for free. |
| **Spark Burst** (100% Spark) | A, B, B, hold-release A | Unlocked by filling the Spark meter; blasts all enemies. |

- **Timing windows**: press when the cursor hits the yellow window; hit the white core for a **PERFECT**. Wrong button or a miss weakens/ends the chain.
- **Hold-release cues**: press and hold before the window closes, then release inside the window.
- **Spark meter** (0–100): builds with good/perfect cues, perfect guards, counters and Link Guard. At 100% Spark Burst appears in the command menu.
- **Defence**: every enemy telegraphs its own pattern — low attacks use **A (jump/dodge)**, heavy attacks use **B (hammer parry)**, blasts use a tighter A dodge. Bosses chain multiple cues (e.g. A → B, B → A, or A → B → A for the Night Emperor). Good defence dodges and counters; perfect defence adds extra Spark.
- **Statuses**: burn/shock tick damage at the start of the enemy's action; stun skips a turn; defence-down softens armour.
- **Timing Assist** and **Haptics** are toggleable in Settings (saved under `bros-saga:settings`).

### Items, progression and replay
- **Ember Bun** heals 30 HP; **Spark Root** boosts power for the battle; **Second Wind** revives a fainted mouse at half HP (internal IDs stay save-compatible).
- Six field powers unlock by level and double as battle techniques; 13 badges (max 2 equipped) tune stats, timing windows, loot and perfect hits.
- XP levels each mouse independently to level 20; choose POWER / DEFENCE / SPEED on level-up.
- Five minigames, six side quests, achievements, collections, four challenge modes, New Game+, endless dungeon, boss rush, daily seeded challenges and local leaderboards.
- Save format is **v4** (`bros-saga:save`); v1–v3 saves are normalised and migrated automatically.

## Art pipeline

The dioramas are built procedurally in Blender and rendered with the Workbench engine at 480×270 with anti-aliasing off. Re-running the scripts is deterministic.

```bash
blender --background --factory-startup --python blender/build_art.py
blender --background --factory-startup --python blender/build_sprites.py
blender --background --factory-startup --python blender/build_tiles.py
```

- `build_art.py` outputs `public/art/areas/<area>.png` plus `title.png`, `og.png` and all PWA/apple-touch icons (`title.webp` is converted from `title.png` for the web shell). The title art now features Nib and Tock under the golden Clockstar gear.
- `build_sprites.py` renders Nib, Tock (5 poses: idle, walk ×3, action), 25 enemies (2 frames each) and the chest into `public/art/sprites/atlas.png` + `atlas.json`. A contact sheet is written to the system temp directory (`bros-sprites-preview/`).
- `build_tiles.py` renders 4 ground and 2 wall variants per area plus themed exit arches and quest NPCs into `public/art/tiles/atlas.png` + `atlas.json`.

### Ambient life and score
Per-area particle layers (pollen, fireflies, embers, snow, rain, sand, bubbles, gold motes…) and reduced-motion support. `src/systems/AudioSystem.ts` plays the 18 runtime-synthesised tracks from `src/data/music.ts` plus new cue sounds (`good`, `timing`, `miss`, `warn`, `counter`, `hurt`); the Sound Room in Settings previews every track.

## Mobile and PWA

Landscape-first (`orientation: landscape`), safe-area insets, on-screen D-pad and A/B/SWAP/POWER touch buttons in the overworld. In battle the command panel sits inside the 16:9 canvas, enemy cards line the top, both cue buttons live in the panel with pointerdown/pointerup hold support, and the UI collapses for short landscape screens and stacks into a single column in portrait Settings. The service worker precaches the shell, title, icons, sprite/tile atlases and 13 WebP backdrops (lazy-loaded per area); manifest and offline reload are covered by the smoke tests.

## Install and run

```bash
cd games/bros-saga-pwa
npm ci
npm run dev        # http://localhost:5175/
npm run build
npm run preview
npm test
npm run test:browser   # headless Chrome desktop smoke; pass base URL as first arg
npm run test:mobile    # landscape/portrait mobile checks; pass base URL as first arg
```

`CHROME_PATH` can point to Chrome/Chromium for the smoke scripts; common Windows/macOS/Linux paths are auto-detected.

## Controls

### Touch
- **D-pad** — move the leading mouse; the other follows.
- **A** — jump / open chests / pre-emptive jump; in battle: active A cue (also hold-release).
- **B** — hammer / spark caches / pre-emptive parry; in battle: active B cue (also hold-release).
- **SWAP** — change the leader in the overworld; in battle select which mouse acts next.
- **POWER** — field abilities.
- **MENU** — pause; in battle cards/buttons let you `TARGET` an enemy, `SWAP` the active mouse and press `A`/`B` cue buttons.

### Desktop
Arrows/WASD move · J/Space/Enter = A · K/X = B · Tab/Shift = SWAP (field and battle) · Q = cycle battle target · Esc = menu. In battle: number keys 1–9 select commands, A/B keys handle cues (hold for charged cues), `T`/target cards also select targets.

## Testing

```bash
npm test              # 30/30 logic tests
npm run test:browser  # multi-enemy battles, cues, hammer cache, badges, offline PWA, screenshots
npm run test:mobile   # 844x390 + 390x844 layout, A/B touch cues, settings, screenshots
```

The logic suite covers the new cogmice, save migration, double-bounce timing, wrong-button/miss handling, hold-release cues, Twin Art BP costs, Spark Burst, Timing Assist, three-enemy target/round flow, hammer parry, Link Guard, item names, escorts, defence patterns and deterministic spark caches.

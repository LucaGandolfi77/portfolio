# BROS. SAGA

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

> Imported from `LucaGandolfi77/random2` (`bros-saga-pwa`) at commit
> `61c9987` on 2026-12-03, then integrated into the portfolio catalog and build.

A mobile-first 2D role-playing game inspired by the DS-era "two brothers" adventures:
explore an overworld controlling **two siblings at once**, then win turn-based battles
with **timed Action Commands** and cooperative **Bros. Attacks**.

Characters, names, areas and art are original. No Nintendo assets or characters are used.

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
│   ├── game/      Types, constants and the game orchestrator
│   ├── data/      Brothers, enemies, areas, items, moves
│   ├── systems/   Overworld and battle systems, audio
│   ├── render/    Sprite/tile atlas loaders, procedural fallback and canvas renderer
│   ├── input/     Keyboard and touch controls
│   └── ui/        Menus, HUD, dialogue and battle interface
├── tests/         Logic tests, browser smoke test and screenshots
└── dist/          Production build (generated)
```

## Technology

TypeScript · Vite · Canvas 2D · Web Audio API · localStorage · Service Worker.
The 13 area backdrops, the title/key art, the PWA icons, the hero/enemy sprites
and the overworld tiles are pre-rendered with Blender 5.3; sound effects are
generated at runtime. Procedural sprites and tiles remain as a fallback while
the atlases load.

## Art pipeline

The dioramas are built procedurally in Blender, rendered with the Workbench
engine at 480×270 with anti-aliasing off, then committed as PNGs. Re-running the
script is deterministic: every area has its own seed.

```bash
/Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --python blender/build_art.py
./blender/optimize_art.sh   # PNG -> q90 WebP (requires cwebp)
```

Outputs: `public/art/areas/<area>.{png,webp}`,
`public/art/ui/{title.webp,og.png,icon-*}` and the source scene
`blender/bros-saga.blend`. The app uses the WebP files; only the title and the
starting area are preloaded, while the other area backdrops load when the player
enters the area or starts a battle. The game falls back to the original
procedural battle background while an image is loading or missing.

### Sprites

The same low-poly Workbench setup is used to pre-render both brothers
(4 walk frames + action pose), all 25 enemies (2 idle frames) and the treasure
chest (open/closed). Every frame is packed into one transparent atlas:

```bash
/Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --python blender/build_sprites.py
```

Outputs: `public/art/sprites/atlas.png` and `atlas.json`. The atlas is loaded
once at startup by `src/render/Sprites.ts`; if it is missing or still loading,
the original canvas-drawn sprites are used unchanged. A preview contact sheet
is written to the system temp directory (`bros-sprites-preview/`) on every run.

### Tiles, exits and quest NPCs

`blender/build_tiles.py` renders 4 ground variants and 2 wall variants for every
area, a themed exit arch and a hooded quest NPC. Tiles are 16×16, arches 16×22
and NPCs 16×24, all with anti-aliasing off and a top-down or front orthographic
camera. The camera is snapped to whole pixels in game so the grid stays crisp.

```bash
/Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
  --background --factory-startup --python blender/build_tiles.py
```

Outputs: `public/art/tiles/atlas.png` and `atlas.json` (104 frames). The loader
is `src/render/Tiles.ts`; while it is loading, `Renderer` keeps drawing the
original procedural tiles, walls and yellow quest marker. Preview sheets land
in `bros-tiles-preview/` in the system temp directory.

### Ambient life

The renderer adds a parallax particle layer per area: pollen, fireflies, dust,
embers, mist, snow, sparkles, bubbles, steam, rain, sand or gold motes. Exit
arches pulse their accent gem, quest NPCs idle-bob and the brothers only play
the walk cycle while they are actually moving. The particle layer is disabled
when the user prefers reduced motion.

### Chiptune score

The soundtrack is synthesized at runtime by `src/systems/AudioSystem.ts` from
the patterns in `src/data/music.ts`: a title theme, a distinct theme for every
area, plus battle, boss, final-boss and minigame tracks. A lookahead scheduler
places square/triangle/saw leads, triangle basses, noise drums and echoes on the
Web Audio clock. Theme changes follow area transitions and battle starts; the
title theme starts on the first interaction and returns when you go back to the
menu. A victory fanfare plays over a stopped loop.

Settings includes a **Sound Room** that previews all 18 tracks and a master
volume slider. Opening Settings from the pause menu returns to the pause menu
and restores the correct scene theme on resume. No external audio files are
shipped.

## Mobile and PWA

The game is landscape-first (`orientation: landscape` in the manifest), with
safe-area insets on the HUD and touch controls. On short screens the menu and
Settings switch to compact layouts, the battle panel moves to the right so both
brothers stay visible, and the timing bar plus **TAP TO STRIKE** button live
inside the panel. A **MENU** button in the battle HUD opens the pause screen on
touch devices.

The service worker precaches the shell, title, icons, sprite/tile atlases and
the 13 WebP backdrops. Area backdrops are lazy-loaded on entry or battle start;
only the title and starting area are fetched at boot, keeping the initial page
transfer around 144 KB instead of ~1.5 MB. The manifest, icons and service
worker are validated by the browser tests.

## Install and run

```bash
cd bros-saga-pwa
npm install
npm run dev        # http://localhost:5175/
npm run build
npm run preview
npm test
npm run test:browser   # desktop smoke, needs a running preview/dev server
npm run test:mobile    # 844x390 landscape + 390x844 portrait checks
```

## Controls

### Touch
- **D-pad** — move the leading brother; the other follows.
- **A** — leader action: jump, open chests, strike enemies first (pre-emptive battle).
- **B** — rear brother action (hammer).
- **SWAP** — change the leading brother.
- **MENU** — pause.

### Desktop
Arrows/WASD move · J/Space/Enter = A · K/X = B · Tab/Shift = SWAP · Esc = menu.
In battle, number keys 1-9 pick commands; J/Space performs the timed press.

## Gameplay

- **Overworld**: two brothers move together through nine areas. Enemies roam; touching one starts a battle. Hitting one with A gives a pre-emptive strike.
- **Powers**: double jump, ground pound, elemental dashes, Bros. Shield and hover spin unlock by level and also become battle moves with BP costs.
- **Battle**: each brother acts on his own turn. Choose JUMP, HAMMER, an elemental HAND, a Bros. Attack (spends BP), or an item. A cursor crosses a bar: press A inside the yellow window for extra damage; a perfect press deals 1.5× and can grant extra hits.
- **Defence**: when an enemy attacks, press A inside the window to dodge and counter.
- **Status effects**: burn, shock, stun and defence-down from power attacks.
- **Items**: Mushroom heals, Pepper boosts attack for the battle, 1-UP revives a fainted brother.
- **Minigames**: Coin Rush, Hammer Toss, Jump Rope, Recipe Dash and Card Match award coins, BP, items and badges.
- **Badges**: six equippable accessories (max two) modify stats, timing window, HP, loot and perfect-hit power. Buy them with coins.
- **Progression**: XP levels up each brother independently up to level 20; choose POWER, DEFENCE or SPEED. Defeat ten bosses and restore the star.
- **Long-term play**: New Game+ with stronger enemies and a secret final boss, four challenge modes (including Iron Man and Timer Attack), endless dungeon, boss rush, daily seeded challenges with local leaderboards, six side quests, achievements and collectibles.

## Content

Thirteen areas, twenty-two enemies, ten bosses, thirteen badges, six side quests, five minigames, six powers, achievements, collections and an ending — plus New Game+ and endless replay modes.

## PWA installation

Open in Android Chrome or iOS Safari and choose **Install app** / **Add to Home Screen**.
After the first load the service worker caches the game for offline play.

## Testing

```bash
npm test              # 16/16 logic tests passing
npm run test:browser  # headless Chrome CDP smoke test (needs Chrome on macOS)
```

The smoke test uses touch emulation and covers: menu, challenge selection, overworld HUD, touch
controls, a minigame and its reward, a battle with a power move and burn status, a timed attack,
victory, badge purchase/equip, achievements, collections, quest log, endless dungeon start,
save data, an offline reload and a check for uncaught runtime exceptions. Screenshots are in
`tests/screenshots/`.

Verified here: production build, 16/16 unit tests and every browser smoke check passing.

## Known limitations

- This is a compact tribute, not a port of the original game; story and locations are original.
- Bosses are single-phase encounters with telegraphed attacks rather than full scripted phases.
- Maps are procedurally generated tilemaps rather than hand-crafted campaign levels.

# KING SHOT — The Last Wall

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A one-more-run archery roguelite for the browser. The horde is at the gate. You
have one bow.

Drag, loose, and hold the wall. Clear a wave, draft a royal decree, then do it
again with a bigger combo and a worse temper. Warlords arrive every five waves.
The daily siege gives every player the same horde.

**Play:** <https://lucagandolfi77.github.io/portfolio/games/king-shot-pwa/>

> Imported from `LucaGandolfi77/random2` (`king-shot-pwa`) at commit
> `61c9987` on 2026-12-03, then integrated into the portfolio catalog and build.

![KING SHOT title screen](shots/title.png)

## What is it?

A fast, mobile-first defense game built around a slingshot bow:

- Drag anywhere to set angle and power, release to fire. A dotted arc previews
  gravity and wind.
- Hit an enemy dead centre for a **bullseye**: double damage and a louder crowd.
- Chain kills while the combo window is open to raise the multiplier. Let it
  lapse and the crowd goes quiet.
- Every fifth wave a **warlord** enters: more health, boulders to shoot out of
  the air, and a bad attitude.
- Clear a wave and choose one of three **royal decrees** from a pool of
  thirteen upgrades.

## Three Oaths

| Oath | Hearts | Horde | Score |
| --- | --- | --- | --- |
| Squire | 7 | Slower | x0.8 |
| Knight | 5 | Standard | x1 |
| Warlord | 3 | Faster | x1.5 |

The daily always calls for a Knight.

## The siege

- **Wind** pushes arrows mid-flight. Read the HUD, lead the shot, or draft
  Windreader and stop caring.
- **Royal Volley** is an active ability. Buy it in a draft, then fire with `Q`
  or the HUD button. It seeks the closest targets.
- **Decrees** cover damage, draw speed, multishot, piercing, wall repair, combo
  windows, boss damage, pickups, bullseye size, wall guards and score.
- **Pickups** drop from kills: Triple Nock, Bodkin Oil, Frost Wind and Royal
  Mending.
- **Enemies**: slimes wobble, bats swoop, cinder imps zigzag, stone brutes soak
  damage, and warlords throw the furniture.
- **Themes**: Royal Night, Synthwave, Emerald Dawn, Deep Tide.
- **Eight achievements**, career stats and a local daily streak.

## Daily Siege

One date-seeded siege per day. Enemy order, wind and draft choices are
deterministic from the date; the seed is split from the drop stream so the
horde and decrees stay the same for everyone. Replays are free, only the best
score of the day is kept. Streaks, daily bests and achievements live in
`localStorage`; there is no account and no backend.

![Drafting a royal decree](shots/draft.png)

## Controls

- **Touch / mouse** — drag to aim, release to loose.
- **Arrow keys** — adjust angle (left/right) and power (up/down).
- **Space** — fire at the current angle.
- **Q** — Royal Volley.
- **P / Escape** — pause.
- **1 / 2 / 3** — choose a decree while drafting.

## Development

No build step, no packages to install, no CDN. Three.js is vendored in `vendor/`
and every model and texture is made by this repository. Serve the repository with
any static server:

```sh
python3 -m http.server 8099
# open http://localhost:8099/games/king-shot-pwa/
```

Tests use Node's built-in runner:

```sh
node --test king-shot-pwa/tests/*.test.mjs
```

The browser smoke test uses the dependency-free CDP helper and Chrome:

```sh
node games/king-shot-pwa/smoke.mjs http://localhost:8099/games/king-shot-pwa/
```

It checks the menu, oath start, drag-to-fire, draft, pause, result screen,
daily, settings, service worker and offline reload, and writes the screenshots
in `shots/`.

It needs a browser with WebGL 2; without a GPU it falls back to the software
renderer and takes about two minutes instead of half a minute.

## Models and textures

Everything in the world is a model built by the Python scripts in `blender/`.
Nothing is downloaded or hand-edited, so the GLBs and textures can be rebuilt
from scratch in about 70 seconds (made with Blender 5.3):

```sh
npm run models                     # everything
npm run models -- castle scenery   # only some: characters castle scenery tiles
```

Blender is taken from `$BLENDER`, the `PATH` or the usual install folders. The
runtime only needs the committed `models/` and `textures/`.

| Script | Output |
| --- | --- |
| `kit.py` | shared toolbox: shapes, sculpting, rigs and clips, ray-traced occlusion, Cycles baking, compact GLB export |
| `build_characters.py` | king, bow, wall guard, slime, bat, cinder imp, stone brute and warlord (with its four headdresses), all rigged and animated; `characters_normal.webp` |
| `build_castle.py` | wall segment, gatehouse, turret, banner and the castle of the title screen |
| `build_scenery.py` | arrows, boulders, pickups, effects, reticle; hillside, mountains, moon, camp and plants of the four themes |
| `build_tiles.py` | seamless stone and ground tiles, baked from real geometry |

How it fits together:

- Characters are modelled twice from the same description. The dense, sculpted
  copy is baked in Cycles onto a shared 2048 px normal map; the light one ships.
- GLBs hold no colours. Each vertex stores a **palette slot**, its **baked
  occlusion** and a **sway weight**; `src/materials.js` maps slots to colour,
  roughness, metalness and glow, so a theme change only rewrites two uniforms.
- Positions are 16-bit in static models and UVs are kept only where a texture
  needs them.

The PNG icons and the social card are renders of the same models:

```sh
npm run art      # needs the static server of the previous section
```

## Structure

```
king-shot-pwa/
├── index.html              # shell, HUD, menus, meta/OG/JSON-LD
├── styles.css              # themes, safe-area layout, motion, components
├── package.json            # "type": "module" for the browser modules/tests
├── src/
│   ├── config.js           # palettes, oaths, physics, economy constants
│   ├── rng.js              # seeded RNG and daily date keys
│   ├── content.js          # enemies, upgrades, achievements, wave tables
│   ├── sim.js              # pure headless simulation
│   ├── storage.js          # profile, migration, daily streak, achievements
│   ├── audio.js            # procedural WebAudio SFX and war-drum music
│   ├── render.js           # renderer facade: loading, quality tiers, event effects
│   ├── stage.js            # cameras, lights, sky, hillside, plants, wall, castle
│   ├── actors.js           # king, guards, horde, arrows, pickups, particles
│   ├── materials.js        # slot palettes and the PBR shaders built on them
│   ├── post.js             # HDR target, bloom, vignette, tone mapping
│   ├── assets.js           # GLB and texture loading
│   ├── render2d.js         # the old canvas drawing, for browsers without WebGL 2
│   ├── ui.js               # screens, HUD, draft cards, results, toasts
│   └── main.js             # boot, input, loop, PWA lifecycle
├── tests/                  # node:test suites (sim, storage, content, assets)
├── smoke.mjs               # real-browser CDP smoke test
├── blender/                # model, rig, bake and texture scripts
├── models/                 # generated GLBs
├── textures/               # generated WebP maps
├── vendor/                 # three.js and its licence
├── scripts/
│   ├── build-models.mjs    # runs the Blender scripts
│   ├── gen-art.mjs         # renders icons and og-cover.png
│   └── art.html            # the scene gen-art.mjs captures
├── icons/                  # PNG any/maskable/apple icons
├── shots/                  # mobile screenshots used by this README
├── og-cover.png            # 1200x630 social card
├── manifest.json           # English PWA manifest with shortcuts
└── service-worker.js       # offline precache (modules, models, textures)
```

## Technical notes

- Three.js scene, 1 unit = 10 game pixels. The simulation stays in CSS pixels and
  its plane is seen exactly face on through a shifted frustum: an enemy, its hit
  circle and the dotted arc share the same screen position at every screen size.
- One shadowed key light, theme environment map, two lanterns, MSAA, a small
  bloom pyramid and ACES tone mapping. About 95 draw calls and 250-560k triangles
  per frame, shadow pass included.
- Three quality tiers. Phones start on `medium`, weak devices on `low`; when
  frames stay slow the tier steps down by itself. `?quality=low|medium|high`
  locks one.
- Without WebGL 2 the game says so and keeps running on the 2D canvas renderer.
- Models, textures and engine weigh about 6.8 MB in total; a first visit needs about 5 MB,
  the shared files and one theme; the service worker then stores the rest.
- Swept segment-circle collision, so fast arrows cannot tunnel.
- The simulation is DOM-free: `sim.js` is imported directly by Node tests.
- Separate wave, spawn and drop RNG streams keep daily runs deterministic even
  after different player actions.
- The service worker precaches the module graph, models, textures, icons and
  shared arcade helper; navigations fall back to the cached shell offline.
- `prefers-reduced-motion` and the in-game switch remove shake, sway
  and fades and reduce particles. Sound, music and haptics follow the shared `random2-settings`
  blob used by the rest of the arcade.
- Scores, best wave, per-oath bests, daily streaks and achievements are stored
  locally under `king-shot-pwa`.

## License

Open source; modify and share it. Three.js is MIT, see
`vendor/LICENSE-three.txt`.

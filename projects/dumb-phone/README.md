# DUMB//PHONE — Classic Feature Phone

<!-- versioning:start -->
**Versione:** `0.5.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.5.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A tiny feature phone in your browser, rebuilt around **Blender-rendered
hardware**. No network, no accounts, no cloud: five handset models with their
own shells, keys and keyboard mappings, five UI modes, mono LCD and colour TFT
palettes, six physical finishes, SMS (T9 or QWERTY), contacts, calls, notes,
calendar, converter, flashlight, five games, clock, calculator, settings and a
battery that actually drains — all local.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/dumb-phone/>

## What works

- **Blender hardware**: every handset is modelled procedurally in Blender 5.3
  and rendered into 42 front plates (5 models × 6 finishes, plus open/closed
  states for Slide and Clam). The LCD and invisible semantic buttons sit exactly
  on top of the rendered hardware using the exported `layout.json`.
- **Device Studio**: full-screen live 3D viewer with the exported `.glb`
  models, drag/arrows rotation, finish switching in real time (material
  colours) and “Use this handset”. Falls back to a Blender 3/4 still when WebGL
  is unavailable or `prefers-reduced-motion` is set.
- **Appearance modes**: Classic lists, Metro live tiles, Pocket app grid, Glass
  frosted grid and Terminal prompt. Each mode restyles the home and shared
  screens.
- **Palettes and accents**: ten LCD palettes and six accent colors for
  Metro/Pocket/Glass.
- **Handsets**: Brick Classic, Slide Side (keypad slides away, side rocker),
  Clam Slim (clamshell, cover clock, open-to-answer, close-to-end), Joy Mini
  (round joystick cap) and Keys Pro (wide body, full QWERTY, trackpad,
  MENU/HOME/ESC row and a business inbox home).
- **Shell finishes**: Graphite, Ivory, Translucent, Cherry, Gold, Midnight.
- **Display options**: scanlines, large text, high contrast, motion toggle,
  Mono LCD or Colour TFT with four colour palettes and 4096 / 65K / 16M colour
  depth.
- **T9 SMS**: multi-tap entry (2–9), punctuation (`1`), symbols (`*`), space
  (`0`), caps (`#`), 160-character counter, inbox, threads and contact replies.
- **Contacts & calls**: seeded address book, outgoing/incoming/missed log, call
  timer, demo incoming call and speed dial (press 1–9 in Contacts to assign,
  hold 1–9 on Home to call).
- **Notes, Calendar, Converter, Flashlight**: local persistence, month grid,
  event markers, length/weight/temperature conversion, full-screen wake-locked
  torch.
- **Games hub**: Snake, Tetris (7-bag, ghost, hold-free LCD controls), Memory
  (4×4, combos), Pong (first to 5 vs CPU) and Space Invaders (waves, lives,
  bullets), each with its own best score.
- **Clock/alarm, Calculator, Settings**: alarm toggle and adjustment, integer
  calculator with operator cycling, key sounds, vibration, battery drain,
  airplane mode, PIN lock (1234), ringtones, charging and factory reset.
- **Battery**: starts at 84%, drains on its own and charges with a live screen.
- **PWA**: installable, offline after first load, versioned service worker
  precaching plates, layout, stills, styles and modules; the Device Studio loads
  its GLBs and Three.js on first use and keeps them cached for offline viewing.
- **Keyboard**: arrows = D-pad (or trackpad on Keys Pro), Enter = OK,
  Esc/Backspace = right soft key, digits = keypad, `f` = open/close shell,
  `c` = call, `x` = end. On Keys Pro typed letters go straight into SMS, notes
  and events.

## Blender pipeline

Every hardware asset is generated from scratch with the procedural script in
`blender/build_dumb_phone.py` (no external models or textures).

```bash
# prerequisites: Blender 5.x CLI, cwebp, Pillow (only for icons)
blender -b -P projects/dumb-phone/blender/build_dumb_phone.py

# fast preview in the system temp directory (one finish, half resolution)
blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --quick

# rebuild one handset or one finish
blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --only keys,clam
blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --finish cherry

# only the hero, Open Graph render and icon source
blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --showcase-only

# PWA icons and Open Graph card from the Blender renders
python3 projects/dumb-phone/tools/make_icons.py
```

Outputs:

| Path | Use |
| --- | --- |
| `models3d/{brick,slide,clam,joy,keys}.glb` | Device Studio 3D models (open state) |
| `models3d/{slide,clam}-closed.glb` | Closed shell assemblies |
| `models3d/layout.json` | Normalized LCD, cover and control rectangles shared with the DOM |
| `models3d/stills/{model}.webp` | 3/4 transparent still, Studio fallback |
| `assets/hardware/{model}-{finish}.webp` | Open front plates (5 × 6) |
| `assets/hardware/{slide,clam}-closed-{finish}.webp` | Closed shell plates (2 × 6) |
| `graphics/hero.webp`, `graphics/og.webp` | Showroom renders |
| `graphics/icon-source.png` | Source for the Pillow icon composer |
| `icons/og-image.png`, `icons/*.png` | Open Graph card and PWA icons |

The script models beveled bodies, matte face panels, recessed LCD glass,
sculpted keys with printed legends, call/end keys, speaker slots, LED, hinge
barrels, trackpad, QWERTY layouts (including digit and symbol rows) and the
Clam outer display. Materials use Principled BSDF with six finishes (coat,
metallic, transmission for Translucent), Cycles CPU + denoise, AgX view
transform and a softbox/rim studio rig.

## Architecture

```text
projects/dumb-phone/
├─ index.html
├─ css/
│  ├─ app.css           # stage, Blender plate stack, LCD content and overlays
│  ├─ appearance.css    # palettes, finishes, UI modes and display options
│  ├─ models.css        # handset quirks and Keys Pro inbox
│  └─ studio.css        # fullscreen Device Studio
├─ js/
│  ├─ app.js            # phone OS state machine, LCD renderer, audio, timers
│  ├─ hardware.js       # plate/layout helpers and DOM overlay applier
│  ├─ device-studio.js  # Three.js GLB viewer with still fallback
│  ├─ appearance.js     # pure registries, finish colours, palettes
│  ├─ models.js         # handset registry, controls and keyboard mapping
│  ├─ t9.js             # pure multi-tap input
│  ├─ snake.js          # pure Snake simulation
│  ├─ calc.js           # pure calculator
│  ├─ convert.js        # pure length/weight/temperature converter
│  ├─ store.js          # seed, normalization, battery, messages, notes, events
│  └─ games/            # pure Tetris, Memory, Pong and Space Invaders engines
├─ blender/build_dumb_phone.py  # Blender 5.3 procedural pipeline
├─ tools/make_icons.py          # Pillow icons + Open Graph card
├─ models3d/                    # GLB models, layout.json, stills
├─ assets/hardware/             # Blender front plates per model/finish/state
├─ graphics/                    # hero, OG render, icon source
├─ tests/                       # pure Node tests
├─ vendor/                     # vendored Three.js + addons (MIT)
├─ manifest.webmanifest / icon.svg / icons/
└─ sw.js
```

The LCD is re-rendered from data after every action; the Blender plate is the
hardware layer and the DOM controls are transparent hit areas over the rendered
keys. SMS, calls, notes, calendar events, settings, appearance, battery, speed
dial and every game best score live in `pf.dumbphone.v1` in localStorage and
migrate from 0.3/0.4 saves.

## Privacy

Everything stays in this browser. There is no camera, microphone, analytics,
account or network request. The phone even drains its battery offline.

## Development

```bash
python3 -m http.server 8080
node --test projects/dumb-phone/tests/*.test.mjs
node scripts/run-tests.mjs projects/dumb-phone
npm run versions:check
```

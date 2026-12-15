# DUMB//PHONE — Classic Feature Phone

<!-- versioning:start -->
**Versione:** `0.4.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-15

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.4.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A tiny feature phone in the browser. No network, no accounts, no cloud: five
handset models with their own keys, five UI modes, mono LCD and colour TFT
palettes, six shell finishes, SMS (T9 or QWERTY), contacts, calls, notes,
calendar, converter, flashlight, five games, clock, calculator, settings and a
battery that actually drains — all local.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/dumb-phone/>

## What works

- **Appearance modes**: Classic lists, Metro live tiles, Pocket app grid, Glass frosted grid and Terminal prompt. Each mode restyles the home and shared screens.
- **Palettes and accents**: ten LCD palettes (Green, Amber, Ice, Mono, Game Boy, Cyber, Sepia, Red LED, Metro Dark/Light) and six accent colors for Metro/Pocket/Glass.
- **Shells**: Brick, Flip (cover clock, open-to-answer, close-to-end) and Slider (keypad slides away); six finishes from Graphite to Midnight.
- **Display options**: scanlines, large text, high contrast and motion toggle.
- **Phone shell**: graphite body by default, LCD, D-pad, soft keys, 12-key keypad, call/end keys, boot/shutdown and charging animations.
- **T9 SMS**: multi-tap entry (2–9), punctuation (`1`), symbols (`*`), space (`0`), caps (`#`), 160-character counter, inbox, threads and fake contact replies.
- **Contacts & calls**: seeded address book, outgoing/incoming/missed log, call timer, demo incoming call and speed dial (press 1–9 in Contacts to assign, hold 1–9 on Home to call).
- **Notes**: create, edit and delete short notes with T9 input and local persistence.
- **Calendar**: month grid, today marker, event dots, day view and add/delete events.
- **Converter**: length, weight and temperature with decimal input and swap.
- **Flashlight**: full-screen white light with wake lock; any key turns it off.
- **Games hub**: Snake, Tetris (7-bag, ghost, hold-free LCD controls), Memory (4×4, combos), Pong (first to 5 vs CPU) and Space Invaders (waves, lives, bullets), each with its own best score.
- **Clock/alarm**: live clock, alarm toggle, hour/minute adjustment and on-screen alarm.
- **Calculator**: integer left-to-right calculator with operator cycling.
- **Settings**: Appearance panel, key sounds, vibration, battery drain, airplane mode, PIN lock (1234), ringtone, charge and factory reset.
- **Battery**: starts at 84%, drains on its own and can be charged with a live charging screen.
- **PWA**: installable, offline after first load, versioned service worker.
- **Handset models** (Settings → Appearance → Handset):
  - **Brick Classic**: 12-key pad, D-pad and two soft keys.
  - **Slide Side**: the keypad slides under the screen, and a side rocker is Back.
  - **Clam Slim**: a slim clamshell with a small outer display. Open it to answer, close it to end.
  - **Joy Mini**: a compact body with a round joystick cap in the middle.
  - **Keys Pro**: a wide body with a full QWERTY keyboard, a trackpad (drag to move, tap for OK), a MENU / HOME / ESC row and a business inbox home built from your SMS threads and notes.
- **Colour TFT** (Settings → Appearance → Display): colour palettes TFT Night, OLED Black, Pastel TFT and Sunset. Colour mode colours call-log rows, calendar markers, the battery and the Snake food.
- **Keyboard**: arrows = D-pad (or trackpad on Keys Pro), Enter = OK, Esc/Backspace = right soft key, digits = keypad, `f` = open/close shell, `c` = call, `x` = end. On Keys Pro, typed letters go straight into SMS, notes and events; `c`, `f` and `x` type letters on those screens.
- **Easter egg**: press OK three times on About to hear the handset's jingle.

## Appearance

Settings → Appearance changes the whole personality without touching data:

- **UI mode**: Classic, Metro, Pocket, Glass, Terminal.
- **Theme**: ten LCD palettes.
- **Accent**: Cyan, Magenta, Lime, Orange, Violet, Red.
- **Handset**: Brick Classic, Slide Side, Clam Slim, Joy Mini, Keys Pro (sets the shell form).
- **Finish**: Graphite, Ivory, Translucent, Cherry, Gold, Midnight.
- **Display**: scanlines, large text, high contrast, motion. Display (Mono LCD / Colour TFT) and Colour palette sit at the end of the list.

Metro shows live tiles for messages, people, phone, games, notes, calendar,
settings and flashlight. Pocket/Glass use a 3×3 app grid. Terminal lists numeric
commands. Everything is persisted and migrated from previous 0.x saves.

## Architecture

```text
projects/dumb-phone/
├─ index.html
├─ css/app.css
├─ css/appearance.css   # palettes, UI modes, finishes, colour tones and shells
├─ css/models.css       # handset shells, QWERTY, trackpad, menu row and inbox
├─ js/
│  ├─ app.js            # phone OS state machine, LCD renderer, audio, timers
│  ├─ appearance.js     # pure registries, colour palettes and normalization
│  ├─ models.js         # handset models, control coverage and keyboard mapping
│  ├─ t9.js             # pure multi-tap input
│  ├─ snake.js          # pure Snake simulation
│  ├─ calc.js           # pure calculator
│  ├─ convert.js        # pure length/weight/temperature converter
│  ├─ store.js          # seed, normalization, battery, messages, notes, events
│  └─ games/
│     ├─ tetris.js      # pure Tetris engine
│     ├─ memory.js      # pure Memory engine
│     ├─ pong.js        # pure Pong engine
│     └─ invaders.js    # pure Space Invaders engine
├─ tests/               # pure Node tests
├─ manifest.webmanifest / icon.svg / icons/
└─ sw.js
```

The LCD is re-rendered from data after every action; the keypad is a physical
input layer. SMS, calls, notes, calendar events, settings, appearance, battery,
speed dial and every game best score are stored in `pf.dumbphone.v1` in
localStorage.

The game engines are compact LCD adaptations. The original portfolio projects
(`games/tetris`, `games/memory`, `games/space-invaders`) remain untouched.

## Privacy

Everything stays in this browser. There is no camera, microphone, analytics,
account or network request. The phone even drains its battery offline.

## Development

```bash
python3 -m http.server 8080
node --test projects/dumb-phone/tests/*.test.mjs
```

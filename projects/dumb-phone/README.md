# DUMB//PHONE — Classic Feature Phone

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A tiny monochrome feature phone in the browser. No network, no accounts, no
cloud: SMS, contacts, calls, notes, calendar, converter, flashlight, five games,
clock/alarm, calculator, settings, ringtones and a battery that actually drains
— all local.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/dumb-phone/>

## What works

- **Phone shell**: graphite body, LCD, D-pad, soft keys, 12-key keypad, call/end keys, boot/shutdown and charging animations.
- **T9 SMS**: multi-tap entry (2–9), punctuation (`1`), symbols (`*`), space (`0`), caps (`#`), 160-character counter, inbox, threads and fake contact replies.
- **Contacts & calls**: seeded address book, outgoing/incoming/missed log, call timer, demo incoming call and speed dial (press 1–9 in Contacts to assign, hold 1–9 on Home to call).
- **Notes**: create, edit and delete short notes with T9 input and local persistence.
- **Calendar**: month grid, today marker, event dots, day view and add/delete events.
- **Converter**: length, weight and temperature with decimal input and swap.
- **Flashlight**: full-screen white light with wake lock; any key turns it off.
- **Games hub**: Snake, Tetris (7-bag, ghost, hold-free LCD controls), Memory (4×4, combos), Pong (first to 5 vs CPU) and Space Invaders (waves, lives, bullets), each with its own best score.
- **Clock/alarm**: live clock, alarm toggle, hour/minute adjustment and on-screen alarm.
- **Calculator**: integer left-to-right calculator with operator cycling.
- **Settings**: three LCD themes, key sounds, vibration, battery drain, airplane mode, PIN lock (1234), ringtone, charge and factory reset.
- **Battery**: starts at 84%, drains on its own and can be charged with a live charging screen.
- **PWA**: installable, offline after first load, versioned service worker.
- **Keyboard**: arrows = D-pad, Enter = OK, Esc/Backspace = right soft key, digits = keypad, `c` = call, `x` = end.

## Architecture

```text
projects/dumb-phone/
├─ index.html
├─ css/app.css
├─ js/
│  ├─ app.js            # phone OS state machine, LCD renderer, audio, timers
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
input layer. SMS, calls, notes, calendar events, settings, battery, speed dial
and every game best score are stored in `pf.dumbphone.v1` in localStorage.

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

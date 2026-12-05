# DUMB//PHONE — Classic Feature Phone

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A tiny monochrome feature phone in the browser. No network, no accounts, no
cloud: SMS, contacts, calls, Snake, clock/alarm, calculator, settings, ringtones
and a battery that actually drains — all local.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/dumb-phone/>

## What works

- **Phone shell**: graphite body, LCD, D-pad, soft keys, 12-key keypad, call/end keys.
- **T9 SMS**: multi-tap entry (2–9), punctuation (`1`), symbols (`*`), space (`0`), caps (`#`), 160-character counter, inbox, threads and fake contact replies.
- **Contacts & calls**: seeded address book, outgoing/incoming/missed log, call timer, demo incoming call.
- **Snake**: pure Snake engine with score, best score, pause and a 20×14 LCD grid.
- **Clock/alarm**: live clock, alarm toggle, hour/minute adjustment and on-screen alarm.
- **Calculator**: integer left-to-right calculator with operator cycling.
- **Settings**: three LCD themes, key sounds, vibration, battery drain, PIN lock (1234), ringtone, charge and factory reset.
- **Battery**: starts at 84%, drains on its own and can be charged.
- **PWA**: installable, offline after first load, versioned service worker.
- **Keyboard**: arrows = D-pad, Enter = OK, Esc/Backspace = right soft key, digits = keypad, `c` = call, `x` = end.

## Architecture

```text
projects/dumb-phone/
├─ index.html
├─ css/app.css
├─ js/
│  ├─ app.js       # phone OS state machine, LCD renderer, audio, timers
│  ├─ t9.js        # pure multi-tap input
│  ├─ snake.js     # pure Snake simulation
│  ├─ calc.js      # pure calculator
│  └─ store.js     # seed, normalization, battery, messages, calls
├─ tests/          # pure Node tests
├─ manifest.webmanifest / icon.svg / icons/
└─ sw.js
```

The LCD is re-rendered from data after every action; the keypad is a physical
input layer. SMS, calls, settings, battery and Snake best score are stored in
`pf.dumbphone.v1` in localStorage.

## Privacy

Everything stays in this browser. There is no camera, microphone, analytics,
account or network request. The phone even drains its battery offline.

## Development

```bash
python3 -m http.server 8080
node --test projects/dumb-phone/tests/*.test.mjs
```

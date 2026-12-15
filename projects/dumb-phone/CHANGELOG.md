# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.4.0] - 2026-12-15

### Added

- Five selectable handset models, each with its own shell, key layout and keyboard mapping: Brick Classic, Slide Side (side rocker = Back), Clam Slim (slim clamshell with a small outer display), Joy Mini (round joystick cap) and Keys Pro (wide body with a full QWERTY keyboard, trackpad, MENU/HOME/ESC row and a business inbox home).
- Handset selector in Settings → Appearance (replaces the old Form cycle; the shell form now follows the model).
- Colour TFT display: a Display option (Mono LCD or Colour TFT) and four colour palettes (TFT Night, OLED Black, Pastel TFT, Sunset). A Colour depth setting (4096, 65K or 16M colours) quantises the palette. Colour mode colours call-log rows, calendar event markers, the battery, Snake food and body, Pong ball, Space Invaders aliens, player and bullets, and the falling Tetris piece (locked Tetris cells stay ink, because the board stores no piece type).
- Keys Pro inbox home built from SMS threads (shown as mail) and the two latest notes (shown as memos).
- Direct QWERTY text entry in SMS, notes and calendar events, with the existing 160, 240 and 60 character limits. On text screens, letters type instead of triggering the call, end or shell shortcuts.
- Keyboard mapping per model: one dispatcher in `js/models.js` for keyboard, on-screen keys, trackpad and menu row.
- Easter egg: press OK three times on About to hear the handset jingle.
- Admire device: a new screen in Settings with a turntable of each handset (12 pre-rendered frames per model, rendered in Blender and precached for offline use). Left and right turn the handset, up and down preview other models, OK makes the previewed model the handset.
- Pure unit tests for the model registry, key mapping per model and screen, palettes, colour depth, direct text insert and save migration.

### Changed

- Saves from 0.3 keep every contact, message, note, event and setting. A save with only `form` maps to the matching model (flip → Clam Slim, slider → Slide Side, brick → Brick Classic).
- Boot screen shows the current handset name.
- Service worker cache includes the handset stylesheet and registry.

### Fixed

- On Keys Pro, the letters `c`, `f` and `x` type text on SMS, note and event screens instead of starting a call, opening the shell or ending a call.

## [0.3.0] - 2026-12-05

### Added

- Five Appearance UI modes: Classic, Metro, Pocket, Glass and Terminal.
- Metro start screen with live tiles, wide tiles, accent color, Segoe-style typography, pivot headers and boot animation.
- Pocket 3×3 app grid and Glass frosted variant.
- Terminal prompt home with numeric command list.
- Ten LCD palettes: Green, Amber, Ice, Mono, Game Boy, Cyber, Sepia, Red LED, Metro Dark and Metro Light.
- Six accent colors for Metro/Pocket/Glass.
- Flip and Slider shell forms with open/close animations, keypad reveal, cover clock and call handling.
- Six shell finishes: Graphite, Ivory, Translucent, Cherry, Gold and Midnight.
- Display options: scanlines, large text, high contrast and motion toggle.
- Appearance settings screen with persistence and migration from 0.x saves.
- Pure `appearance.js` registry and unit tests.

### Changed

- Settings now opens Appearance instead of the old three-theme cycle.
- Metro/Pocket/Glass automatically suggest Metro Dark when leaving a classic LCD palette.
- Boot screen adapts to the current UI mode.
- Service worker cache includes the appearance stylesheet and registry.

## [0.2.0] - 2026-12-05

### Added

- Notes app with T9 editing, local persistence and delete confirmation.
- Calendar with month grid, today marker, event dots, day view and add/delete events.
- Converter for length, weight and temperature, with decimal input and unit swap.
- Flashlight full-screen mode with Screen Wake Lock and any-key exit.
- Speed dial: assign slots 1–9 from Contacts, hold 1–9 on Home to call.
- Airplane mode: hides signal and blocks outgoing/incoming calls and SMS.
- Charging screen with live percentage, boot progress bar and shutdown/power-off animation.
- Games hub with Snake, Tetris, Memory, Pong and Space Invaders, each with persisted best scores.
- Pure game engines in `js/games/` and a pure `js/convert.js`, with unit tests.
- Expanded test suite for Tetris, Memory, Pong, Invaders, converter, notes, events and speed dial.

### Changed

- Home shortcuts now open Games, Notes, Calendar, Converter and Flashlight.
- Settings includes airplane mode and links the charging animation.
- Service worker cache and manifest updated for the new modules.

## [0.1.0] - 2026-12-05

### Added

- Phone shell with LCD, status bar, D-pad, soft keys, 12-key keypad and call/end keys.
- T9 multi-tap SMS, inbox, threads, fake contact replies, contacts and call log.
- Snake, clock/alarm, calculator, settings, three LCD themes, ringtones, vibration and battery drain.
- PIN lock (1234), factory reset, localStorage persistence and offline PWA.

# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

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

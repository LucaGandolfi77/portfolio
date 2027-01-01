# Ember Meridian

<!-- versioning:start -->
**Versione:** `0.6.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.6.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A fast 2.5D space shooter: a Three.js renderer over a deterministic, headless engine, with models built in Blender.

## Features
- **Three companies**: Kharon Foundry (KHF), Tidal League (TDL) and Verdant Accord (VDA), each with home, frontier and upper sectors.
- **Ten ships**, dual configurations, slot hangar, five drone formations, six ammunition types and an auction house.
- **Guided start and campaign** (`src/story.js`, `src/campaign.js`): seven lessons, then six chapters for each company with hunts, escorts, defences, chases and a final boss.
- **Rare modules** (`src/mods.js`): eight effects with three ranks that change how a ship fights.
- **Original score** (`src/music.js`): flight, combat and boss themes, written as data and played live.
- **Alien packs with roles** (swarm, charger, gunner, brute), elites, ambushes, and allied skirmishes to join.
- **Bosses in three phases**, each with its own telegraphed attacks.
- **Crucible trials**, Hollow Regent black-hole sector, Halcite fog field, Last Banner Arena and Comet Ball event.
- **Ship command** (`src/command.js`): star-map navigator, auto-orbit (O), Flare combo (Y), squad (N), home jump (L), twin shields (C), chain bounties, live events and the arena storm. Options open with P.
- **Living sectors**: each has its own nebula, asteroid belts, wrecks and civilian traffic. Seen only by the renderer, never by the rules.
- **One command deck** (`src/panels.js`): six tabs split into short sections. Buttons show their price, and say why when they cannot be pressed.
- **Six kinds of shot**, shields that ripple where they are hit, and hulls that break into pieces.
- **EN / IT**, desktop (WASD, click to move, hotkeys) and mobile (virtual joystick), with a 2D battery saver.

Texts live in `src/i18n.js` and, as English/Italian pairs, in `src/texts.js`; `test/deck.test.mjs` checks that none is missing or unused.

Internal ids (`streuner`, `mmo`…) and save keys (`darkorbit_reborn_*`) predate the current name. They stay so saves keep working, and `test/names.test.mjs` checks that none of them reaches the screen. The old address, `games/darkorbit-reborn/`, only forwards here.

## Build & Test
```bash
/opt/homebrew/bin/blender --background --python games/ember-meridian/blender/build_all.py
# ships only: models, then portraits and 2D sprites
/opt/homebrew/bin/blender -b --python games/ember-meridian/blender/build_fleet.py
/opt/homebrew/bin/blender -b --python games/ember-meridian/blender/render_fleet.py -- phoenix goliath
node --test games/ember-meridian/test/*.test.mjs
```

# Ember Meridian

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A fast 2.5D space shooter: a Three.js renderer over a deterministic, headless engine, with models built in Blender.

## Features
- **Three companies**: Kharon Foundry (KHF), Tidal League (TDL) and Verdant Accord (VDA), each with home, frontier and upper sectors.
- **Ten ships**, dual configurations, slot hangar, five drone formations, six ammunition types and an auction house.
- **Alien packs with roles** (swarm, charger, gunner, brute), elites, ambushes, and allied skirmishes to join.
- **Bosses in three phases**, each with its own telegraphed attacks.
- **Crucible trials**, Hollow Regent black-hole sector, Halcite fog field, Last Banner Arena and Comet Ball event.
- **EN / IT**, desktop (WASD, click to move, hotkeys) and mobile (virtual joystick), with a 2D battery saver.

The folder name and internal ids (`darkorbit-reborn`, `streuner`, `mmo`…) predate the current name. They stay so links and saves keep working, and `test/names.test.mjs` checks that none of them reaches the screen.

## Build & Test
```bash
/opt/homebrew/bin/blender --background --python games/darkorbit-reborn/blender/build_all.py
# ships only: models, then portraits and 2D sprites
/opt/homebrew/bin/blender -b --python games/darkorbit-reborn/blender/build_fleet.py
/opt/homebrew/bin/blender -b --python games/darkorbit-reborn/blender/render_fleet.py -- phoenix goliath
node --test games/darkorbit-reborn/test/engine.test.mjs
```

# DarkOrbit Reborn

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A unified 2.5D Three.js + Blender 3D space MMO PWA merging the best mechanics of `kalaazu`, `warorbit`, `blackhole-orbit`, and `space-universe`.

## Features
- **Blender 5.3 3D Asset & Animation Pipeline** (`blender/build_all.py`): 28 animated `.glb` models (8 player ships, Iris drone, 10 alien/boss classes, Jump Gate, Station, Black Hole, 4 ore asteroids, Bonus/Cargo boxes) + Cycles-rendered PWA icons.
- **2.5D Three.js Renderer**: Tilted top-down perspective, smooth ship banking, orbiting drones, laser/rocket/nuke VFX, and projected HP/shield/damage overlays.
- **Unified Gameplay**:
  - 3 Companies (**MMO**, **EIC**, **VRU**) & 7 Sectors (`1-1`, `2-1`, `3-1`, `1-2`, `4-4` Singularity with Black Hole gravity, `???`, and **Galaxy Gate Alpha**).
  - Dual Ship Configs (`CFG 1 / CFG 2`), slot-based Hangar (Lasers `LF-1..4`, Shields `SG3N`, Engines `G3N`), 5 Laser Ammos (including `SAB-50` shield leech), Homing Rockets, 4 Active Extensions, Ore Refining, Permanent Upgrades, Skylab, Boosters, Kits, Quests, AI Wingmen Squad, Battle Royale, and Convoy Escort.
  - **EN / IT** live language toggle, desktop (WASD + click-to-move/target + hotkeys) and mobile (virtual joystick + safe-area HUD).

## Build & Test
```bash
/opt/homebrew/bin/blender --background --python games/darkorbit-reborn/blender/build_all.py
# ships only: models, then portraits and 2D sprites
/opt/homebrew/bin/blender -b --python games/darkorbit-reborn/blender/build_fleet.py
/opt/homebrew/bin/blender -b --python games/darkorbit-reborn/blender/render_fleet.py -- phoenix goliath
node --test games/darkorbit-reborn/test/engine.test.mjs
```

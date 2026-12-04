# STORMTIDE CREW

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Fase P0: il ciclo di gioco completo con un personaggio e un'isola. Non è ancora stato provato su dispositivi reali.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## The game

An original pirate "survivors" game: your captain attacks on her own, you steer her
through hordes, pick up XP gems and choose one of three cards at every level. A full
weapon plus the right relic evolves. The full design, with the eight-member crew and
five islands, is in [docs/PLAN-STORMTIDE.md](../../docs/PLAN-STORMTIDE.md).

Everything is original: the Stormtide archipelago, the crew, their names, looks and
powers. The game borrows the *genre*, not any existing game or series.

**P0 (this version):** Marla Vey "Anchorfist" on Coral Shoals, four weapons, seven
relics, two evolutions, the Seabed Slam ultimate, a 5-minute run. Models are
procedural three.js stand-ins; Blender models arrive with P1.

## Code

- `src/sim/` is the whole game rule set: fixed 60 Hz step, seeded RNG, pooled
  struct-of-arrays, a spatial hash. It has no DOM or three.js, so it runs in Node.
- `src/sim/bot.js` is an autopilot used by the tests, by the menu background and by
  `index.html?demo`.
- `src/render/` draws a run with instanced meshes and toon shading.
- `src/data/` holds the crew, weapons, relics, evolutions, enemies and island waves.

```bash
node --test games/stormtide/test/*.mjs
```

Controls: drag anywhere (touch or mouse), WASD or arrows, gamepad stick; Space, E or
the round button for the Ultimate; Esc or P to pause; 1–3 to pick a card.

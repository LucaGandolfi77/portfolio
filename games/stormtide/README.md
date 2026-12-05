# STORMTIDE CREW

<!-- versioning:start -->
**Versione:** `0.12.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Fasi P0–P5 (suono, impatti, qualità automatica); porto con cantiere, bestiario e trofei; otto personaggi, cinque isole con campioni e boss, viaggi da 5 o 10 minuti. Non è ancora stato provato su dispositivi reali.

## Versione corrente

`0.12.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## The game

An original pirate "survivors" game: your captain attacks on her own, you steer her
through hordes, pick up XP gems and choose one of three cards at every level. A full
weapon plus the right relic evolves. The full design, with the eight-member crew and
five islands, is in [docs/PLAN-STORMTIDE.md](../../docs/PLAN-STORMTIDE.md).

Everything is original: the Stormtide archipelago, the crew, their names, looks and
powers. The game borrows the *genre*, not any existing game or series.

**P0:** Marla Vey "Anchorfist" on Coral Shoals, four weapons, seven relics, two
evolutions, the Seabed Slam ultimate, a 5-minute run.

**P1:** Blender models. Marla, Kenji and Pip are chibi pirates on a shared
8-bone rig with idle, run, attack, ult and hit clips; crabs, gulls, jellyfish and the
brute crab; palms, rocks, corals, wrecks, barrels, chests, starfish and shells; the
anchor, cannonball, shots and XP gems. Toon shading and inverted-hull outlines; enemies
are instanced and wobble in the vertex shader. The procedural models in
`src/render/models.js` stay as the fallback if a `.glb` fails to load.

**P2 (this version):** all eight characters are playable, each with their own weapon,
passive and ultimate. The shared pool has 12 weapons,
10 relics and 9 evolutions. All are unlocked until the meta progression of P4.

Models (`BLENDER=/path/to/blender` if it is not on the PATH):

```bash
node games/stormtide/scripts/build-models.mjs
```

**Abilities:** every captain has three rechargeable abilities (24 in all), each with
its own Blender model, a mana cost and a cooldown, unlocked at levels 1, 3 and 6. Aim
is automatic. Keys Q, E, F (or 1, 2, 3), the Ultimate on Space or R; gamepad X, Y, B
and A. Data in `src/data/abilities.js`, behaviour in `src/sim/abilities.js`.

**P5:** synthesised shanty music and effects (no audio files), damage numbers,
hit-stop, a hurt flash, four on/off settings and automatic quality. Measured on an
Apple M1: 60 fps with 320–400 enemies, also with the CPU throttled 4× (the GPU was
not throttled, so this is not a phone measurement).

**P4:** the harbour. Doubloons buy nine permanent upgrades (each one shows on your
Blender-built ship) and five locked crew members; the bestiary records every enemy
defeated and twelve achievements pay doubloons. The save is versioned and local
(`stormtide.v1`).

**P3:** five islands (Coral Shoals, Fogbone Isle, Ember Reef, Frostmast Wreck, Iron
Admiralty Fortress), each with its own enemies, ground, decor, a mid-run champion and
a boss. Bosses charge, fire rings, fans and spirals, call minions and mark the ground
before it blows up. Voyages last 5 or 10 minutes; defeating the boss wins the run.

**Tide War** (second mode, in the Voyage tab): three captains a side on a three-lane
map, with two towers per lane and a keep per team. Soldier waves march every 24 s; outer
towers fall first and one fully broken lane opens the keep. The player picks a captain,
gets levels, the three abilities plus the Ultimate, gold and six shop items; five bot
captains fill the match, at three difficulties. Matches between bots last about 6–15
minutes. Code in `src/moba/`, models in `blender/build_moba.py`.

**Story, “The Last Tide”** (third mode): an intro film and eight chapters told on one
open map of six lands (210 × 160 units) that open in order, with a linear main quest,
eight side quests, companions who join, leave and are lost, dialogue, a world map, bosses
and an ending. English and Italian; progress is saved. Data and script in
`src/story/data.js` and `src/story/text.js`, rules in `src/story/sim.js`, models in
`blender/build_story.py`. The films are played by the game engine (not pre-rendered video).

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

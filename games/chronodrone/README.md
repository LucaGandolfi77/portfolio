# CHRONODRONE

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Prototype<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## The game

An FPV drone adventure across eras and multiverses. The full design is in
[docs/PLAN-CHRONODRONE.md](../../docs/PLAN-CHRONODRONE.md).

Done: **P0** (installable offline shell, EN/IT menu, procedural Hangar 2089) and
**P1** (free flight: assist/angle/horizon/acro, rate presets, touch, keyboard and
gamepad, FPV/chase/line-of-sight cameras, OSD, crash and reset) and **P2** (six
drones, props and the Hangar 2089 kit built by Blender scripts).
**P3** (mission engine, stars, Flight Points, ranks, licences, Chrono Map, twenty
Flight School lessons with a demo flight, four hangar jobs).
Next: **P4** (Giza, Colosseum, fjord and Kyoto).

**P4** (Eras I): Giza, the Colosseum, the Viking fjord and Kyoto, built from
`src/worlds/<id>.js` (the same boxes drive the Blender kit, the stand-ins and the
collisions), six missions each behind Chrono Shards, gusts and thermals, moving actors
and a generative music loop. Race layouts arrive with P5. Colour is per vertex, without
palette textures or baked occlusion; the 60 fps target is not yet measured on a phone.

A scripted pilot (`src/missions/autopilot.js`) flies the demos, and the tests use
it to prove that every mission can be finished. Missions are JS modules; the
objective types so far are reach/hold, land, gates, collect and trick.

Models (`BLENDER=/path/to/blender` if it is not on the PATH):

```bash
node games/chronodrone/scripts/build-models.mjs
```

The pieces use vertex colours with faked shading instead of palette textures, and
are not meshopt-compressed yet (about 1.8 MB in all).

P1 simplifications: thrust is collective (per-motor mixing arrives with damage),
no motor audio yet, gamepad uses the standard mapping (radio calibration is P8).

```bash
node scripts/run-tests.mjs games/chronodrone
blender -b --factory-startup -P games/chronodrone/blender/build_icons.py
```

**P5** (modes): Race, Freestyle, Cinematographer, Courier, Skydiver Chase, Drone Ball,
Echo and Paradox Rings, two challenges each (`src/missions/data/arcade.js`).
Simplifications: ghosts are kept in localStorage; the trick detector knows roll, flip,
power loop, dive, proximity, gap and orbit (no split-S or matty flip yet); framing is judged
on bearing, distance and steadiness; no saved replays; Drone Ball has no bot opponent.

**P6** (eras II and multiverses): nine more worlds with four missions each. Their rules:
steam vents, interference zones and police drones, a void with no ground, thick air and
currents, lunar gravity without drag, fragile paper, thermals. World kits are cached on
the first visit, not at install (a new build downloads them again). Not done from the plan:
the Maya collapse boss, cenote dives (the water is flat), race layouts per world.

**P7** (builder and sharing): a top-down Track Builder, `CD1.` share codes (track plus
optional ghost, validated on import), a weekly track and a Daily Anomaly generated from the
date (both gate courses), and a replay of any finished flight with clip recording where the browser has
MediaRecorder. Tracks and ghosts live in localStorage; there is no online leaderboard.

**P8** (finale): The Fracture (four flights behind 45 Chrono Shards) and three boss flights
that end on the third knock; the Atlas of Times, filled from completed jobs; OSD colours by
rank; colour-blind gate colours, high-contrast OSD, reduced motion, slow-motion practice
(unrecorded), a graphics tier picker and a radio calibration wizard.
Not done: the Web Worker sim (the sim stays on the main thread), the device matrix and a
Lighthouse run.

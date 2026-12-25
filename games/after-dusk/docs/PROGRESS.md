# Progress
Branch `claude/after-dusk-rework-89a4a8`, from `origin/main` 812dd0cd. Not pushed: the user decides.
Design: `PROGETTO.md`. Story: `SPOILER.md`. Raw bakes and captures: `/Volumes/PortableSSD/portfolio-after-dusk-tmp` (`bake-f`, `tex`, `shots`).

## Architecture
- `src/sim/` pure rules, seeded, fixed step, no DOM or three. `src/content/` nights, calls, texts (IT/EN).
- `src/view/` three.js, one shader for the world. `src/audio/` synthesised. `src/ui/` DOM.
- `blender/layout.py` is the single source for places (colliders, lights, spots); `blender/build.py` models and bakes.
- Lightmaps: four channels per chunk, three switchable lamp groups plus ambient; the runtime colours and dims each group.
- `tests/bot.ts` plays in Vitest and in the built page (`window.dusk.driver`). `tests/plans.ts` says where it goes in each beat.

## Done
Five nights, eleven names, six endings, saves, offline, options, icons. Every ending is reached by an automatic run.

## Open
- A person has not played it with headphones, and it has not run on a real iPhone.
- 1.0.0 is the user's call; 0.9.0 is a beta.

# Progress (resume here)
Branch `claude/after-dusk-rework-89a4a8`, based on `origin/main` 812dd0cd. Not pushed; the user decides.
Design: `PROGETTO.md`, story: `SPOILER.md`. Captures and .blend: `/Volumes/PortableSSD/portfolio-after-dusk-tmp`.

## Architecture
- `src/sim/` pure rules, seeded, fixed step, no DOM or three. `src/content/` nights, calls, texts (IT/EN).
- `src/view/` three.js, one shader for the world. `src/audio/` synthesised. `src/ui/` DOM.
- `blender/layout.py` is the single source for places (colliders, lights, spots); `blender/build.py` models and bakes.
- Lightmaps: four channels per chunk = three switchable lamp groups + ambient; the runtime colours and dims each group.

## State
- [x] 0.1.0 measured (night wins by itself, output not colour-managed, ~200 draws, 5k tris)
- [ ] slice: night 1

# Progress — Cockpit Arena 2.0

Branch `claude/cockpit-arena-rework-313fdd` (basato su origin/main 9565876d). Temp/render/.blend: `/Volumes/PortableSSD/portfolio-cockpit-arena-tmp/`.
Strumenti locali: Playwright in `tools/quality/node_modules` (checkout principale), glTF-Transform + meshoptimizer in `games/aetherstorm-dominion/node_modules` (checkout principale). Blender 5.3 `/opt/homebrew/bin/blender -b --factory-startup`.

## Fatto
- [x] Analisi 0.1.0 su viewport iPhone, `docs/DESIGN.md`
- [x] Simulazione (`js/sim/`), CPU, `tools/balance.mjs` (tutti gli accoppiamenti 40–60%), `tests/sim-test.mjs`
- [x] Prototipo visivo three.js + gallo procedurale (fallback) + Stage2D (senza WebGL)
- [x] Blender: `blender/build_all.sh` → 8 galli, `anims.glb` (19 clip), 3 arene, ritratti, icone, locandina, storia
      Rigenerare: `bash blender/build_all.sh` (raw su SSD, poi `tools/optimize-models.mjs` → `models/`)

## Da fare
- [ ] Campionato, minigiochi, equipaggiamento, tutorial, daily, opzioni
- [ ] PWA, budget, playthrough automatici, gate, docs

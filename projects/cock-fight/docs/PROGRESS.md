# Progress — Cockpit Arena 2.0

Branch `claude/cockpit-arena-rework-313fdd` (basato su origin/main 9565876d). Temp/render/.blend: `/Volumes/PortableSSD/portfolio-cockpit-arena-tmp/`.
Strumenti locali: Playwright in `tools/quality/node_modules` (checkout principale), glTF-Transform + meshoptimizer in `games/aetherstorm-dominion/node_modules` (checkout principale). Blender 5.3 `/opt/homebrew/bin/blender -b --factory-startup`.

## Fatto
- [x] Analisi 0.1.0 su viewport iPhone, `docs/DESIGN.md`
- [x] Simulazione (`js/sim/`), CPU, `tools/balance.mjs` (tutti gli accoppiamenti 40–60%), `tests/sim-test.mjs`
- [x] Prototipo visivo three.js + gallo procedurale (fallback) + Stage2D (senza WebGL)
- [x] Blender: `blender/build_all.sh` → 8 galli, `anims.glb` (19 clip), 3 arene, ritratti, icone, locandina, storia
      Rigenerare: `bash blender/build_all.sh` (raw su SSD, poi `tools/optimize-models.mjs` → `models/`)

- [x] App completa (`js/app.js`, `js/game/`): campionato, minigiochi, negozio, tutorial, daily, esibizione, opzioni, salvataggio v2 + migrazione
- [x] SW con precache generato (`tools/sw-assets.mjs`), manifest, icon.svg, `tests/game-test.mjs`, `tools/budgets.mjs`, `tools/playthrough.mjs`
- [x] Versione 2.0.0 (beta) via `package.json` + set-version, README, CHANGELOG, voce di catalogo; gate del repo senza errori su cock-fight

## Da fare
- [ ] Playthrough completo IT/EN × telefono/desktop senza errori + offline (in corso)
- [ ] Rapporto finale in italiano (titolo da scegliere, push/PR solo con OK dell'utente)

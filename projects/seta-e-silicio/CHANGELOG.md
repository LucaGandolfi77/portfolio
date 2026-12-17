# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.1.0] - 2026-12-17

### Added

- Import del gioco da `LucaGandolfi77/random2` (`seta-e-silicio-pwa`,
  commit `61c998706711c88db73641402021b3c2159fcd5e`) in
  `projects/seta-e-silicio/`, con pubblicazione nel portfolio
  (`portfolio`/`versioning` in `package.json`, voce di catalogo).
- Kit di prop modellati in Blender 5.3 headless (`blender/build_kit.py`,
  16 prop): GLB compresso meshopt in `public/models/kit-suzhou.glb`,
  caricato da `src/world/kit.ts` con ritinta per episodio e fallback
  procedurale completo se il kit manca.
- E2E Playwright `tools/quality/e2e/seta-e-silicio.spec.mjs`: caricamento
  del kit e fallback procedurale con GLB bloccato.

### Changed

- Base Vite relativa in locale e `BASE_PATH` per la GitHub Page del
  portfolio; cache del service worker a `seta-e-silicio-v2` con precache
  del kit GLB.

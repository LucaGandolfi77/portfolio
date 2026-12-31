# Changelog

## [Unreleased]

### Fixed
- Project folder URL (`projects/solaris-9/` and `projects/solaris-9/index.html`) now redirects to the built `site/` app instead of loading the Vite dev entry (`/src/main.ts`) as a static page.
- Vite entry moved to `src/index.html` with root `src`, public assets from `../public`, output to `../site`; icon links injected by a small Vite HTML plugin.
- `scripts/build-site.mjs` now always writes the app-folder redirect for nested `publishAt` builds (previously skipped because the static copy already placed an `index.html`).

## [0.1.1] - 2026-12-20

### Fixed
- The page had two `<link rel="manifest">` tags: one written in the source `index.html` and one injected by vite-plugin-pwa at build. The source one is removed, so the built page has exactly one (the audit flagged the source link as a missing file, since the manifest only exists in the build).

## [0.1.0] - 2026-12-04
- Initial release of **SOLARIS-9: The Last Gardener** interactive 3D film universe PWA.
- Added `src/platform/native-bridge.ts` and `capacitor.config.json` (`com.lucagandolfi.solaris9`).
- Added headless Blender asset generator (`blender/build_solaris_assets.py`) + full Three.js procedural fallback rigs.
- Implemented 3D Cast Turntable (5 rigs, 5 render passes, 4 lighting moods, Exploded Cutaway callouts), Tidally-Locked Planet Globe & 6 Dioramas, Real-Time 60s 3D Teaser Director, 16 GLSL Lenticular Cards, and Grand-Dome Seat Sightline + 1080×1920 Premiere Ticket PNG exporter.
- Added EN/IT localization, procedural WebAudio Cinema Score, and Vitest unit test suite.

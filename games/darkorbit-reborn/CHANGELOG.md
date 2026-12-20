# Changelog — DarkOrbit Reborn

## [0.1.1] - 2026-12-20

### Fixed
- Removed three classic `<script>` tags that loaded the ES-module game kit (`storage.js`, `progression.js`, `meta-layer.js`) and threw "Unexpected token export" on every load; the game never used them. Dropped them from the service worker precache too.

## [0.1.0] - 2026-12-04
- Initial unified release merging `kalaazu`, `warorbit`, `blackhole-orbit`, and `space-universe`.
- Added Blender 5.3 `.glb` procedural 3D models & NLA animations for all ships, drones, aliens, bosses, structures, and props.
- Added 2.5D Three.js renderer, WebAudio synth, EN/IT localization, Node unit tests, and `?test=1` browser self-test engine.

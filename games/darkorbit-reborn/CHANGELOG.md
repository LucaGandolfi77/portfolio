# Changelog — DarkOrbit Reborn

## [0.2.0] - 2026-12-25
- Sectors are four times larger in area (7200x5200), with faster ships and a cruise drive outside combat.
- New alien AI: packs that alert each other, four combat roles, patrols, leashes, retreats and elite leaders.
- New pilot AI: reaction delay, target choice by distance and health, spacing, dodging and retreats. Pilots leave beginners alone until attacked.
- Fights: marked strikes, rams and plasma bolts that can be dodged, ambushes, pack bonuses, squad battles, target chaining.
- Ten rebuilt ship models with matching 2D sprites and hangar portraits.
- Rendering: all transient effects share one buffer, far units are skipped, resolution adapts to slow devices, movement no longer depends on frame rate. New nebula, planets, reflections and camera.
- Phone HUD redesigned: radar visible, one action row, controls no longer overlap.
- Dead enemies leave no crates. Kills made by other pilots no longer pay the player.

## [0.1.0] - 2026-12-04
- Initial unified release merging `kalaazu`, `warorbit`, `blackhole-orbit`, and `space-universe`.
- Added Blender 5.3 `.glb` procedural 3D models & NLA animations for all ships, drones, aliens, bosses, structures, and props.
- Added 2.5D Three.js renderer, WebAudio synth, EN/IT localization, Node unit tests, and `?test=1` browser self-test engine.

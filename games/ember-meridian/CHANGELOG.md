# Changelog — Ember Meridian

## [0.3.0] - 2026-12-25
- New title, Ember Meridian, and original names for companies, ships, aliens, gear, currencies and sectors. Existing saves still load.
- 22 redesigned alien and pirate models with matching 2D sprites; new cover and app icons.
- Bosses fight in three phases with their own attacks: pulls, bolt rings, spirals, webs, charges, walking blasts and summoned broods. Boss hulls are larger so fights last about a minute.
- Options menu for graphics, cine-cam, music, sound and language. It works by keyboard (O) and on phones.
- Name labels sit above large ships; the radar keeps its corner on medium screens.
- New address, `games/ember-meridian/`. The old one forwards here and progress carries over.
- Fixed console errors caused by shared scripts loaded the wrong way.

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

# Changelog

## 1.2.0 — 2026-12-10
- Upgraded Blender 5.3 EEVEE pipeline with cel-shading + 3D inverted-hull ink outlines, 5×4 (20-pose) fighter sprite sheets, 3-layer 3D parallax stages + themed 3D platforms, and 6-frame animated Smash item strips.
- Added full Brawl combat VFX (`VFXSystem.ts`): dynamic archetype slash arcs & smears, ghost afterimages, squash & stretch, landing dust puffs, floating damage numbers, Shield Break with dizzy orbiting stars, Critical Finish Zoom & manga flash, Blast Pillar & Star K.O., Assist portal beams, and unique Final Smash VFX per archetype.
- Added living stage biomes (embers, snowfall, seagulls, searchlights, runes, lanterns, clouds) and oscillating moving platforms.
- Added console-style presentation: pre-match VS split-screen splash, full-screen anime Final Smash cut-in, HUD portrait shake/flash, flaming combo counter, and animated Victory poses.

## 1.1.0 — 2026-12-06
- Imported `gigant-battle-pwa` into `games/gigant-battle-pwa`.
- Added Blender 5.3 EEVEE asset pipeline (`blender/make_fighters.py`, `blender/make_stages.py`, `blender/make_items.py`) generating 16 articulated 3D fighter sprite sheets, 16 portraits, 8 HD stage backdrops, and 5 Smash Brawl props.
- Upgraded canvas renderer to 960x540 HD with dynamic Smash camera zoom/pan, glowing shield bubbles, and Final Smash speed lines.
- Added Super Smash Bros. Brawl mechanics: double-jump with air-ring puffs, aerial attacks & air-dodge, platform drop-through, Smash Ball & Final Smash, and breakable Crates, Bob-ombs, Hearts, and Energy Cores.

# Aetherstorm: Dominion — Blender 4.2+ LTS Asset Pipeline

All 3D characters, vehicles, aircraft, buildings, and battlefield cover props are generated, rigged, animated, and exported via reproducible `bpy` Python scripts, producing both artist-editable `.blend` files (`blender/src/`) and Draco-compressed `.glb` runtime assets (`public/models/`).

## Build All Assets (Headless)
```bash
blender --background --python blender/scripts/build_all_assets.py
```

## Standards
- **Unified Humanoid Rig (`Rig_Humanoid_v1`)**: 18–20 bones across all 4 factions so locomotion, cover, capture, suppressed, death, and Sync-Kill NLA clips retarget cleanly.
- **Sockets**: `Socket_WeaponR`, `Socket_WeaponL`, `Socket_Back`, `Socket_Head`, `Socket_Aura` for runtime weapon swaps & Commander Wargear.
- **Army Painter Materials**: `MAT_Primary`, `MAT_Secondary`, `MAT_Trim`, `MAT_Emissive`, `MAT_DarkSteel` — dynamically recolored in Three.js per player/chapter without baking extra textures.
- **Triangle Budgets**: Infantry ≤ 750 tris, Hero ≤ 1,800 tris, Walkers/Tanks ≤ 2,800 tris, Aircraft ≤ 1,600 tris, Buildings ≤ 2,500 tris, Props ≤ 800 tris.

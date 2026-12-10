# 3D Models Directory

Place your Blender-exported glTF binary fighter model here as:

- `public/models/fighter.glb`

If `fighter.glb` is not present, `src/aircraft/AircraftModel.ts` automatically generates a procedural low-poly F-16/F-22-inspired fighter with the exact same hierarchy, hinge-aligned control-surface pivots, and functional attachment Empties (`Exhaust_01`, `Wingtip_L/R`, `Cannon_Muzzle`, `Hardpoint_01..04`).

See `blender/generate_fighter.py` and `blender/BLENDER_PIPELINE.md` for generation and Draco/WebP/KTX2 export instructions.

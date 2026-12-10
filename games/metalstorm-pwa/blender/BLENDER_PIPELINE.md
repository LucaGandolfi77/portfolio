# Blender 3D Asset Pipeline Guide (Fighter & Canyon Map)

## 1. Budgets & Standards
- **Fighter Jet**: 8,000–12,000 triangles max (single draw-call airframe + canopy + 6 hinged control surfaces).
- **Canyon / Archipelago Map**: < 20,000 triangles total (vertex-colored / triplanar or single 1024px terrain atlas).
- **Coordinate System**:
  - Three.js forward = `-Z`, up = `+Y`, right = `+X`.
  - Blender glTF 2.0 exporter (`+Y Up` enabled) maps Blender `+Y -> Three.js -Z` and `Blender +Z -> Three.js +Y`.
  - Place `Fighter_Root` at `(0, 0, 0)` aligned with Center of Gravity (CoG).

## 2. Standardized Hierarchy & Naming
```text
Fighter_Root (Empty at 0,0,0)
├── Fuselage_Main      (Main hull, intakes, wings, tail fins)
├── Canopy_Glass       (Reflective tinted glass / matcap)
├── Aileron_L          (Pivot on leading-edge hinge line)
├── Aileron_R          (Pivot on leading-edge hinge line)
├── Elevator_L         (Pivot on stabilator spindle axis)
├── Elevator_R         (Pivot on stabilator spindle axis)
├── Rudder_L           (Pivot on fin hinge — or single Rudder_Main)
├── Rudder_R           (Pivot on fin hinge)
├── Exhaust_01         (Empty — procedural afterburner cone anchor)
├── Wingtip_L          (Empty — high-G contrail emitter)
├── Wingtip_R          (Empty — high-G contrail emitter)
├── Cannon_Muzzle      (Empty — rotary cannon tracer origin)
├── Hardpoint_01       (Empty — outer left missile pylon)
├── Hardpoint_02       (Empty — outer right missile pylon)
├── Hardpoint_03       (Empty — inner left missile pylon)
└── Hardpoint_04       (Empty — inner right missile pylon)
```

## 3. Texture Atlas & ORM Channel Packing
- Single **1024×1024** atlas for the entire airframe:
  - `Fighter_BaseColor`: sRGB albedo (camo + panel seams).
  - `Fighter_ORM`: Linear Non-Color packed map (`R` = Ambient Occlusion, `G` = Roughness, `B` = Metallic).
  - `Fighter_Emissive`: Optional 512×512 map for wingtip navigation lights and nozzle rim.
- Keep `Canopy_Glass` as a separate lightweight metallic/low-roughness material (no transmission pass on mobile!).

## 4. Generating & Exporting via Script
Run headless from project root:
```bash
blender --background --python blender/generate_fighter.py -- --out public/models/fighter.glb
```

## 5. Manual glTF 2.0 Export Checklist (Blender UI)
1. **File -> Export -> glTF 2.0 (.glb/.gltf)**
2. Format: **glTF Binary (.glb)**
3. Transform: **+Y Up** = Checked
4. Data -> Mesh: **Apply Modifiers** = Checked (do NOT apply object transforms on hinged control surfaces!)
5. Data -> Material -> Images: **WebP** (Quality ~80)
6. Compression: **Draco Mesh Compression** = Checked (Level `6`, Position `14`, Normal `10`, UV `12`).

## 6. Optional KTX2 / BasisU GPU Texture Compression
For ultra-low mobile VRAM usage, post-process the exported `.glb` with `@gltf-transform/cli`:
```bash
npx @gltf-transform/cli etc1s public/models/fighter.glb public/models/fighter.ktx2.glb --quality 160
```

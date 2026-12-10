# Crown & Keep — Blender asset pipeline

This folder contains the complete, headless Blender generator for the starter pack used by the PWA. It creates geometry, a shared PBR atlas, UVs, team-color masks, a 7-bone unit rig, five animation clips, modular construction stages, and Draco-compressed glTF 2.0 exports.

The checked-in output is already in `public/models/`; you only need Blender to regenerate or extend the art.

---

## 1. Run

```bash
# from games/crown-and-keep
"C:\Program Files\Blender Foundation\Blender 5.3\blender.exe" \
  --background --python blender/generate_pack.py -- \
  --out public/models
```

Linux/macOS:

```bash
blender --background --python blender/generate_pack.py -- --out public/models
```

Options:
- `--out <dir>` — output folder (default `public/models`)
- `--no-draco` — export uncompressed glTF geometry
- `--preview` — also save a `.blend` layout file into the output folder
- `--only key1,key2` — export a subset (still rewrites the manifest; useful only for experiments)

The script was tested headlessly with **Blender 5.3.0** and finishes the 43-asset pack in about 35–40 seconds.

Outputs:
- 43 `.glb` files
- `manifest.json` (consumed by the runtime `AssetManager`)
- `atlas_basecolor.png` (512×512)
- `atlas_orm.png` (512×512 packed ORM)
- optional `crown-and-keep-pack.blend`

---

## 2. Asset specification

### Coordinate / pivot contract
| Property | Rule |
|---|---|
| Origin | Ground center `(0, 0, 0)` |
| Forward in Blender | `+Y` |
| Forward after glTF conversion | `-Z` (the runtime's model-forward) |
| Up | Blender `+Z` → glTF `+Y` |
| Grid footprint | Square, matches the gameplay building size |
| Units | Feet on `Z=0` |

The runtime normalizes loaded GLBs to ground-center anyway, but the generated pack is authored correctly so pivots stay clean for other engines.

### Naming
```
villager.glb
militia.glb
spearman.glb
archer.glb
scout.glb

towncenter_foundation.glb
towncenter_scaffold.glb
towncenter_complete.glb
towncenter_rubble.glb
...
lumbercamp_complete.glb
...
farm_rubble.glb

tree_pine.glb
tree_oak.glb
berry.glb
gold.glb
stone.glb
agebanner.glb
```

All building kinds:
`towncenter, house, barracks, archery, stable, lumbercamp, miningcamp, farm`

Each has exactly four stage files. Construction-stage selection in the game:
- `progress < 32%` → foundation
- `32–99%` → scaffold
- `complete` → complete
- destroyed → rubble (rendered for 45 s, then cleaned up)

### Polygon budgets (measured)
| Asset | Triangles | Budget |
|---|---:|---:|
| Villager | 448 | 400–800 |
| Militia | 466 | 400–800 |
| Spearman | 464 | 400–800 |
| Archer | 424 | 400–800 |
| Scout (horse + rider) | 506 | 400–800 |
| Town Center | 1,610 | 800–2,000 |
| House | 860 | 800–2,000 |
| Barracks | 978 | 800–2,000 |
| Archery Range | 810 | 800–2,000 |
| Stable | 920 | 800–2,000 |
| Lumber Camp | 864 | 800–2,000 |
| Mining Camp | 856 | 800–2,000 |
| Farm | 1,564 | 800–2,000 |
| Pine / Oak | 174 / 204 | 150–400 |
| Berry / Gold / Stone | 296 / 264 / 168 | 150–400 |

Foundation/scaffold/rubble stages intentionally sit below the complete-building budget; they are modular work-site props, not full buildings.

### Units: rig and animation
- Armature with **7 bones**: `root`, `spine`, `head`, `arm.L`, `arm.R`, `leg.L`, `leg.R` (the horse uses an adapted 7-bone layout).
- Skinning is deterministic and distance-based (up to 4 influences), which avoids bone-heat failures on stylized multi-shell meshes.
- Animation actions exported in every unit GLB:
  - `Idle`
  - `Walk`
  - `Work`
  - `Attack`
  - `Death`
- Actions use object/pose keyframes and are exported with `export_animation_mode='ACTIONS'`.
- The running PWA intentionally uses procedural instance animation instead of skinned playback (one draw call per unit type). The rigs/clips are complete and visible in Blender or any glTF viewer.

### Team color masking
- Base parts use named palette materials such as `M_Wood`, `M_Stone`, `M_Plaster`, `M_Team`.
- `M_Team` marks all surfaces that should take the owner's color: roofs, tunics, shields, banners, saddle blankets, etc.
- At load time, `AssetLibrary` bakes the `M_Team` material assignment into a per-vertex `teamMask` attribute. The instanced shader mixes those vertices with a per-instance `aTeamColor`.
- This means one geometry/texture serves Player Blue, AI Red and Neutral with **zero extra draw calls or copies**.

Runtime material mapping:
```
M_Wood → #764b2b ... etc.
M_Team → dynamic team color
```

### PBR atlas
- `atlas_basecolor.png` — 512×512 shared colour atlas. The script paints a subtle noise/gradient into each 64×64 swatch so repeated parts do not look perfectly flat.
- `atlas_orm.png` — 512×512 packed ORM:
  - `R` = ambient occlusion (currently 1.0)
  - `G` = roughness (per material)
  - `B` = metallic (metal/gold only)
- Each mesh's UVs are box-projected per face into its material swatch with padding. No overlapping swatches and no external texture dependencies.
- The two PNGs are included in the app for inspection/precache. The GLBs embed WebP copies of the same images.
- For production KTX2, add a post-step with glTF-Transform:
  ```bash
  npx @gltf-transform/cli optimize public/models/*.glb \
      --compress draco --texture-compress ktx2
  ```
  (The runtime's local Draco decoder is already installed.)

---

## 3. glTF 2.0 export settings used

The script introspects Blender's exporter RNA so it keeps working across versions, then applies:

| Option | Value |
|---|---|
| format | `GLB` |
| selection | selected asset objects only |
| Y-up | true |
| apply transforms | false (preserve authored pivots) |
| animations | true for units, false for static assets |
| animation mode | `ACTIONS` |
| cameras / lights | excluded |
| custom properties | exported |
| texture coordinates | exported |
| normals | exported |
| image format | WebP, quality 82 |
| Draco | enabled, compression level 6 |
| Draco position/normal/UV quantization | exporter defaults (14/10/12) |
| extras | exported |

The manifest records:
```json
{
  "key": "towncenter_complete",
  "file": "towncenter_complete.glb",
  "triangles": 1610,
  "category": "building",
  "stage": "complete",
  "footprint": 4
}
```

Runtime names must match the keys in `src/render/procedural.ts`; the procedural fallback uses the same keys.

---

## 4. How the runtime consumes the pack

- At boot the PWA fetches `models/manifest.json`. Only listed assets are requested.
- Each GLB is merged into a single, flat, vertex-coloured `BufferGeometry` for `InstancedMesh` batching. Embedded textures are released after material colors are baked from the palette names.
- If any asset is absent, corrupt, or times out, the procedural fallback for that key remains active. The game always boots.
- Team masks are baked from the `M_Team` material assignment.
- Construction stages are selected by simulation progress.
- Unit GLBs are merged in bind pose; runtime animation is procedural instance motion (bob, lean, gather/hammer, attack lunge, death topple), preserving instancing and draw-call budgets.
- The service worker precaches all `.glb` files, the asset manifest, the atlases, the worker chunk and the local Draco decoder so an installed skirmish works fully offline.

---

## 5. Editing / extending

1. Add a new key to `AssetKey` and `ALL_ASSET_KEYS` in `src/render/procedural.ts`.
2. Add a procedural fallback builder for it.
3. Add the matching builder to `blender/generate_pack.py` and a manifest entry (the script does this automatically for its built-in tables).
4. Add renderer capacity/bucket wiring if it is a new category.
5. Run the Blender script and hard-refresh the PWA.

The Blender script is standalone: no external Python packages beyond Blender's bundled `numpy` and `bpy`/`bmesh`.

---

## 6. Third-party/licensing notes
- All meshes, textures, palettes and animations are generated by the script; no external art assets are imported.
- Three.js's bundled Draco decoder in `public/draco/` is MIT-licensed via Three.js.
- glTF 2.0/WebP/Draco are open standards. `KTX2` is optional via the command above.

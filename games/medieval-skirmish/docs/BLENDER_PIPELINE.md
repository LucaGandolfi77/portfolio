# Blender Asset Pipeline

The game runs out of the box with procedural placeholder meshes. This document describes
the optional art pipeline that replaces them with real `.glb` files in `public/models/`.

Everything below is driven by [`blender/generate_assets.py`](../blender/generate_assets.py),
a single self-contained `bpy` script for Blender 4.x (it also works in 5.x).

---

## 1. Generate the starter pack

From the subproject folder:

```bash
blender -b -t 4 --python blender/generate_assets.py
```

- `-b` runs headless (no UI).
- `-t 4` limits Blender to four threads; lower it on phones/weak laptops.
- The script writes to `../public/models/` **relative to the script**, so the working
  directory does not matter. Run it from the subproject folder anyway for clarity.

Output (one GLB per asset):

```
public/models/villager.glb
public/models/militia.glb
public/models/archer.glb
public/models/townCenter.glb
public/models/house.glb
public/models/barracks.glb
public/models/tree.glb
public/models/gold.glb
```

Plus construction states for buildings:

```
public/models/<key>_foundation.glb
public/models/<key>_scaffold.glb
public/models/<key>_rubble.glb
```

The script clears the scene first, so re-running is idempotent. It prints a summary
table with each asset's exact triangle count and its budget.

> The script requires Blender's bundled `numpy` for the atlas generator. No other
> third-party Python packages are used.

---

## 2. glTF 2.0 export settings (exact)

Every export goes through `export_glb()` with the following operator arguments:

| Argument | Value | Why |
| --- | --- | --- |
| `filepath` | `../public/models/<key>.glb` | One binary file per asset |
| `export_format` | `'GLB'` | Single self-contained binary |
| `use_selection` | `True` | Only the current asset is exported |
| `export_apply` | `True` | Bake transforms/modifiers into mesh data |
| `export_yup` | `True` | Blender Z-up → glTF Y-up (see Pivots) |
| `export_draco_mesh_compression_enable` | `True` | Smaller downloads / cache |
| `export_draco_mesh_compression_level` | `6` | Good size/vision trade-off |
| `export_image_format` | `'WEBP'` | Smaller embedded textures |
| `export_materials` | `'EXPORT'` | Emit PBR materials |
| `export_texcoords` | `True` | UVs from Smart UV Project |
| `export_normals` | `True` | Flat normals for crisp facets |
| `export_colors` | `True` | Exports `COLOR_0` and underscore-prefixed attributes |
| `export_animations` | `True` (humanoids) | Idle/Walk/Work/Attack/Death |
| `export_animation_mode` | `'ACTIONS'` | One glTF animation per Blender action |
| `export_cameras` / `export_lights` | `False` | Not used at runtime |
| `export_extras` | `True` | Keep custom properties for debugging |

### Draco / WebP fallback chain

The operator's RNA properties are inspected before the call, so unsupported kwargs
are dropped automatically on older/newer Blender builds. If an export fails, the
script retries in this order:

1. Draco level 6 + WebP.
2. WebP without Draco (typical when the Draco encoder library is missing).
3. `export_image_format='AUTO'` without Draco or animation-mode override.
4. Minimal kwargs (format, selection, apply, Y-up, materials, UVs, normals, colors).

Warnings are printed, and a GLB is still produced in all four cases. Runtime decoding
is handled by `GLTFLoader` + `DRACOLoader` with the decoder served from the app's
`public/` folder; uncompressed GLBs load fine with the same loader.

### KTX2 / WebP notes

- WebP is the default embedded image format here: it is widely supported by browsers
  and keeps the GLB small with no extra decoder at runtime.
- For mobile GPU bandwidth, KTX2 + Basis Universal is the next step. Convert the
  exported textures offline with `toktx --bcmp` / `basisu`, then reference them as
  `*.ktx2` in the material and add a `KTX2Loader` with transcoder files in `public/`.
  The PWA cache already covers `*.ktx2` (see `vite.config.ts`).
- The atlas is 1024×1024; keep it at that size. Additional 4×4 tile sets should be
  separate atlases rather than a single larger image.

---

## 3. Atlas material (base color + packed ORM)

`make_atlas_material()` creates one shared material `MED_Atlas` with two 1024×1024
generated images:

- `MedievalAtlas_BaseColor` — a 4×4 grid of 256×256 stylized swatches connected to
  Principled BSDF **Base Color**.
- `MedievalAtlas_ORM` — connected through a Separate Color node:
  - **R = AO** (ambient occlusion)
  - **G = Roughness** → Principled **Roughness**
  - **B = Metallic** → Principled **Metallic**

Blender 4.x has no Ambient Occlusion socket on Principled BSDF, so when no compatible
socket exists the script leaves a labeled `ORM_AO_R_Channel` note node. The glTF
runtime reads AO from the R channel of the packed texture regardless of Blender's
node graph; do not split it into three separate images when exporting.

Because every part uses this one material and one 1024×1024 atlas, all starter assets
can be batched by material at runtime.

---

## 4. Team color mask (the important bit)

The mask lives in **vertex color alpha**, not RGB:

| Attribute | Domain / type | Value |
| --- | --- | --- |
| `COLOR` | CORNER, float color | `(1, 1, 1, 1)` — neutral `COLOR_n` |
| `TeamMask` | CORNER, float color | `(1, 1, 1, 1)` on banner/shield/tunic/roof faces, `(1, 1, 1, 0)` elsewhere |
| `_TeamMask` | POINT, float | `1` on the same faces, `0` elsewhere; glTF exports it as **`_TEAMMASK`** via `export_attributes` |

The color attribute keeps the convention readable in Blender, while the underscore
prefix guarantees a named custom glTF attribute (glTF folds color streams into
`COLOR_0`, `COLOR_1`, ... so a color attribute alone would lose its name).
`AssetManager` maps `_TEAMMASK` to the shader attribute **`aTeamMask`** after
loading and injects this into the material with `onBeforeCompile`:

```glsl
attribute float aTeamMask;   // actually the vec4 .a component
uniform vec3 uTeamColor;     // TEAM_COLOR[team] from src/core/constants.ts

// ...after `vec4 diffuseColor = vec4( diffuse, opacity );`
diffuseColor.rgb = mix(
    diffuseColor.rgb,
    uTeamColor,
    clamp(aTeamMask, 0.0, 1.0) * 0.85
);
```

Team colors mirror `TEAM_COLOR` in `src/core/constants.ts`:
`0 = 0x2f7fe0` (player blue), `1 = 0xd8453b` (AI red), `2 = 0xa8a598` (neutral stone).

Because the mask is in alpha, a plain `COLOR_0` tint can still be used without
interfering with team coloring. If you add a new team-colored part in Blender, pass
`team=True` to `part()`; never paint team color into the base-color atlas.

---

## 5. Naming conventions, pivots and orientation

### Names

- Collection name == asset key: `villager`, `townCenter`, `tree`, ...
- Joined mesh object name == asset key.
- Parts are `<key>_<part>` (`house_roof_L_2_3`, `militia_shield_boss`).
- Construction collections: `<key>_Foundation`, `<key>_Scaffold`, `<key>_Complete`,
  `<key>_Rubble`; files use lowercase suffixes: `<key>_foundation.glb`, etc.
- Rig name `<key>_Rig`, armature data `<key>_Armature`; action names
  `<key>_Idle`, `<key>_Walk`, `<key>_Work`, `<key>_Attack`, `<key>_Death`.

Asset keys are the exact strings in `UnitType`, `BuildingType` and `NodeType` in
`src/core/types.ts`. Never rename a key without also updating those unions and
`AssetManager`'s lookup table.

### Pivots and axes

- Mesh origin is **ground center** `(0, 0, 0)` — the bottom of the model sits at
  `z = 0` in Blender and `y = 0` in glTF. `origin_set(ORIGIN_CURSOR)` is used with
  the cursor at world zero; geometry is never shifted.
- All transforms are applied, so the exported mesh has identity scale/rotation.
- Models are built facing **Blender +Y**. With `export_yup=True`, Blender `(x, y, z)`
  maps to glTF `(x, z, -y)`, therefore Blender +Y becomes **glTF −Z**, the runtime's
  forward direction.

### Shading and UVs

- Auto-smooth is never enabled; every polygon has `use_smooth = False` so the
  low-poly facets are preserved.
- UVs come from Smart UV Project (`island_margin = 0.02`), with a cube-projection
  fallback for older Blender builds.

---

## 6. LOD and triangle budgets

| Class | Keys | Budget |
| --- | --- | --- |
| Units | `villager`, `militia`, `archer` | 400–800 triangles |
| Buildings | `townCenter`, `house`, `barracks` | 800–2000 triangles |
| Props | `tree`, `gold` | 150–400 triangles |

`pad_to_budget()` adds tiny studs to reach the minimum and prints a warning if a
model exceeds the maximum. Actual counts are printed in the summary table.

LOD guidance:

- **Near**: full GLB with the rig and animations.
- **Mid**: same mesh with animation disabled and shadows off.
- **Far / high unit counts**: use the procedural placeholder mesh instead of a
  GLB instance, or a single merged instanced mesh per type. Trees are always
  instanced; at 80+ units prefer placeholders for distant entities.
- Quality presets live in `QUALITY_SETTINGS` (`src/core/constants.ts`): low/medium/high
  at pixel ratios 1 / 1.25 / 1.5 and max 90 / 120 / 160 units.

Humanoid rigs have 8 bones (`Root`, `Hips`, `Spine`, `Head`, `Arm.L`, `Arm.R`,
`Leg.L`, `Leg.R`) with simple one-bone-per-vertex weights and five 20 fps actions:
`Idle`, `Walk`, `Work`, `Attack`, `Death`. They are starter rigs; replace the weights
with proper skinning for production animations.

---

## 7. Runtime fallback to procedural meshes

Loading is intentionally forgiving:

1. `AssetManager` tries `GLTFLoader.load('./models/<key>.glb')`.
2. If the file is missing (404), fails to parse, or Draco/KTX2 transcoders are
   unavailable, the error is swallowed and `ProceduralMeshes.ts` synthesizes a
   stylized replacement from BoxGeometry/CylinderGeometry/IcosahedronGeometry.
3. The fallback mesh uses the same key, pivot and team-mask convention, so the
   renderer, selection outlines and HUD behave identically.
4. The result is cached per key, so a failed load is attempted only once.

This means a fresh checkout with **no GLB files and no Blender installed still runs**
the full game — the art pipeline is a visual upgrade, not a prerequisite.

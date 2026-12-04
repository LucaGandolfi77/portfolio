# Rally Beans: Blender pipeline

The Bean and the courts are built by Python scripts, headless, and exported as **GLB** into `../models/`.
The scripts are the source of truth: edit them and run `./build_all.sh` (Blender binary if installed, otherwise
`pip install bpy`). Tested with Blender / `bpy` 5.3.

| File | What it does |
|---|---|
| `common.py` | helpers: materials, boxes, spheres, tori, baked vertex colours, the glTF export |
| `make_bean.py` | `models/bean.glb`: one body with **squash / stretch shape keys**, eyes, feet, racket arm |
| `make_gear.py` | `models/gear.glb`: hats and racket skins of the wardrobe (items carry `slot` / `item` extras) |
| `make_court.py --court hard\|clay` | `models/court-<id>.glb`: floor, lines, net, rebound wall, scenery, sky, markers |

## The model is data (glTF extras)

The game reads custom properties exported as glTF `extras` (`js/court-meta.js`, `js/assets.js`):

| Where | Extras | Used for |
|---|---|---|
| `CourtInfo` empty | `id, name, surface (hard/clay/grass), gravity, sky_top, sky_horizon, fog, base, half, service, net_height, wall_z` | the ball physics surface, sky and fog; the court geometry is **checked** against the rules in the code (a mismatch is warned, and a unit test fails) |
| `role: net` | net mesh, band, posts | visible in Quick Match only |
| `role: wall` | rebound wall, tin, posts | visible in Wall Marathon only |
| `role: line`, `role: floor` | painted lines, floor planes | (reserved for later surfaces and effects) |
| `role: sky` | sky dome | drawn flat (unlit) from its vertex colours |
| `spawn` | `player`, `opponent`, `marathon-player` | where the Beans stand (checked against the code) |
| `crowd: true` | markers | little spectator Beans are placed here |
| Bean: `Bean_Body`, `ArmPivot`, `Racket`, material `BeanSkin` | named parts | the code animates the arm and morph targets, and recolours `BeanSkin` per Bean |

Coordinates in the scripts are **game coordinates** (x right, y up, the net at z = 0, the player at +z); `G()` converts them to Blender's Z-up space so the exporter gives the same numbers back.

## Light

Baked into vertex colours (`Col`: a gradient and noise on floors, height gradients on buildings). At runtime the game adds one hemisphere light and one directional light; there are no lightmaps and no textures except a 256 x 32 net.

## Budgets (a unit test enforces them)

Courts under 25k triangles, the Bean under 3k, every GLB under 2 MB, textures at most 1024 px. Today: courts about 3k triangles / 0.2 MB, Bean 1.7k / 0.05 MB. Meshopt or Draco compression is not needed at these sizes (it would only add a decoder to download).

## Fallback

If a GLB is missing, blocked or slow (12 s timeout), the game builds the same court and Bean procedurally (`js/world.js`) and keeps playing.

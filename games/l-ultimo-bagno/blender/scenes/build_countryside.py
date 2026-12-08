"""Blender scene-by-scene builder: ATTO IV (Parte 2) — LA CAMPAGNA (scene_countryside.glb).

Creates an atmospheric nocturnal Italian countryside pasture:
- Gently sculpted surrounding meadow amphitheater keeping the central clearing flat at y = 0
- Dry-stone sheepfold wall (recinto in pietra) along the back/west ridge
- Rustic stone watering trough & stacked golden hay bales near the shepherd's camp
- Winding dirt footpath stones & mossy limestone boulders
- Distant Italian stone farmhouse (casale) silhouette with a single warm window on the hill
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene_common import (
    bm_box,
    bm_cyl,
    bm_sphere,
    bm_terrain_grid,
    export_glb,
    make_mesh,
    mat,
    out_dir,
    reset,
)


def build_countryside_scene(target):
    reset()
    meadow = mat("ct_meadow", "#36442f", rough=0.96)
    stone = mat("ct_stone", "#6c675c", rough=0.95)
    stone_dark = mat("ct_stone_dark", "#4c4942", rough=0.96)
    hay = mat("ct_hay", "#9c824e", rough=0.95)
    water = mat("ct_water", "#233c4c", rough=0.16, metal=0.18)
    casale_wall = mat("ct_casale", "#393632", rough=0.95)
    casale_roof = mat("ct_roof", "#3e2a23", rough=0.94)
    win_warm = mat("ct_win", "#eeb268", rough=0.3, emit="#e6a452", emit_strength=2.2)

    # 1. Gently sculpted encircling meadow hills (flat inside r < 11m so sheep/actors stand at y = 0)
    def pasture_h(x, z):
        r = math.hypot(x, z + 2.0)
        if r < 11.5:
            return -0.02
        t = min(1.0, (r - 11.5) / 18.0)
        wave = 0.6 + 0.4 * math.sin(x * 0.14 + z * 0.11)
        return (t * t) * 3.8 * wave - 0.02

    terrain_bm = bm_terrain_grid(64.0, 60.0, 26, 26, pasture_h)
    make_mesh("pasture_hills", terrain_bm, meadow, loc=(0, 0, -2.0), smooth=True)

    # 2. Dry-stone sheepfold wall along the northern edge (z = -9.5)
    for idx in range(10):
        wx = -8.5 + idx * 1.9
        wz = -9.8 + math.sin(idx * 0.5) * 0.35
        make_mesh(f"dwall_{idx}", bm_box(1.88, 0.78, 0.52, bevel=0.05), stone, loc=(wx, 0.39, wz), rot=(0, math.sin(idx) * 0.05, 0))

    # 3. Rustic stone watering trough near the pasture edge (-5.4, -6.2)
    tx, tz = -5.4, -6.2
    make_mesh("trough_base", bm_box(2.1, 0.52, 0.86, bevel=0.04), stone, loc=(tx, 0.26, tz), rot=(0, 0.28, 0))
    make_mesh("trough_water", bm_box(1.72, 0.06, 0.54), water, loc=(tx, 0.50, tz), rot=(0, 0.28, 0))

    # 4. Stacked round hay bales near the shepherd's tent (10.2, -5.8)
    bales = [
        (10.2, 0.52, -5.8, 0.2),
        (11.4, 0.52, -6.4, -0.3),
        (10.8, 1.48, -6.1, 0.1),
    ]
    for idx, (bx, by, bz, ry) in enumerate(bales):
        make_mesh(f"bale_{idx}", bm_cyl(0.54, 0.54, 1.05, 12), hay, loc=(bx, by, bz), rot=(math.pi / 2, ry, 0), smooth=True)

    # 5. Mossy limestone boulders scattered around the pasture perimeter
    boulders = [(-7.5, 4.2, 0.75), (8.2, 4.8, 0.62), (-4.2, -7.8, 0.55), (4.8, -8.2, 0.7)]
    for idx, (rx, rz, sc) in enumerate(boulders):
        make_mesh(
            f"boulder_{idx}",
            bm_sphere(sc * 1.25, sc * 0.62, sc, 8, 6),
            stone_dark,
            loc=(rx, sc * 0.25, rz),
            rot=(0.1, idx * 1.1, 0.08),
        )

    # 6. Distant Italian stone farmhouse (casale) silhouette on the back ridge (-14, -26)
    fx, fz = -14.0, -25.5
    make_mesh("casale_body", bm_box(5.6, 3.8, 4.2, bevel=0.04), casale_wall, loc=(fx, 3.3, fz), rot=(0, 0.3, 0))
    make_mesh("casale_roof", bm_cyl(0.8, 4.2, 1.5, 4), casale_roof, loc=(fx, 5.9, fz), rot=(0, math.pi / 4 + 0.3, 0), scale=(1.1, 1.0, 0.85))
    make_mesh("casale_win", bm_box(0.55, 0.75, 0.08), win_warm, loc=(fx + 0.6, 3.6, fz + 2.12), rot=(0, 0.3, 0))

    export_glb(target)


if __name__ == "__main__":
    build_countryside_scene(os.path.join(out_dir(), "scene_countryside.glb"))

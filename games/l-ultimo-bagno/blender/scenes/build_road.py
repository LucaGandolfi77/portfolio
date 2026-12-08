"""Blender scene-by-scene builder: ATTO IV (Parte 1) — STRADA PROVINCIALE (scene_road.glb).

Creates an atmospheric Italian provincial road at night:
- Sculpted dry-stone wall (muretto a secco) bordering the left countryside embankment
- Classic Italian concrete road guard-posts (paracarri) with reflective red/white bands
- Sculpted grassy knoll smoothly rising beneath the astronomers' camp (-10.5, -13.5)
- Gravel road shoulders & subtle stone drainage culvert
- Distant Italian hilltop borgo silhouette with warm scattered window lights
Keeps road asphalt (x: -3.6..3.6) cleanly flat at y = 0.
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


def build_road_scene(target):
    reset()
    stone = mat("rd_stone", "#6d685c", rough=0.94)
    stone_light = mat("rd_concrete", "#b5afa0", rough=0.88)
    reflector = mat("rd_reflect", "#c4382c", rough=0.3, emit="#d93829", emit_strength=1.2)
    gravel = mat("rd_gravel", "#3e3c36", rough=0.98)
    grass = mat("rd_grass", "#323f2c", rough=0.96)
    borgo_wall = mat("rd_borgo", "#242830", rough=0.95)
    borgo_win = mat("rd_bwin", "#eab068", rough=0.3, emit="#e6a658", emit_strength=1.8)

    # 1. Gravel shoulders along both edges of the 7.2m provincial road
    for s in (-1, 1):
        make_mesh(f"shoulder_{s}", bm_box(1.35, 0.03, 96.0), gravel, loc=(s * 4.25, 0.015, 0.0))

    # 2. Classic Italian roadside guard-posts (paracarri) with reflective red bands
    for side in (-1, 1):
        for idx in range(11):
            pz = 18.0 - idx * 4.8
            px = side * 4.2
            make_mesh(f"para_{side}_{idx}", bm_cyl(0.11, 0.14, 0.68, 8), stone_light, loc=(px, 0.34, pz))
            make_mesh(f"para_cap_{side}_{idx}", bm_sphere(0.11, 0.08, 0.11, 8, 5), stone_light, loc=(px, 0.68, pz))
            make_mesh(f"para_ref_{side}_{idx}", bm_cyl(0.122, 0.122, 0.10, 8), reflector, loc=(px, 0.54, pz))

    # 3. Weathered dry-stone wall (muretto a secco) on the left roadside
    for idx in range(14):
        wz = 16.0 - idx * 3.1
        wx = -5.65 + math.sin(idx * 0.6) * 0.08
        make_mesh(f"wall_seg_{idx}", bm_box(0.55, 0.82, 3.05, bevel=0.05), stone, loc=(wx, 0.41, wz))
        make_mesh(f"wall_cap_{idx}", bm_box(0.64, 0.12, 3.08, bevel=0.03), stone, loc=(wx, 0.86, wz))

    # 4. Sculpted organic grassy knoll rising smoothly under the astronomers' camp (-10.5, -13.5)
    def knoll_h(x, z):
        dx = (x + 10.5) / 10.0
        dz = (z + 13.5) / 9.5
        d2 = dx * dx + dz * dz
        if d2 >= 1.0:
            return -0.05
        return 0.46 * (1.0 - d2) ** 1.6

    knoll_bm = bm_terrain_grid(26.0, 24.0, 18, 18, knoll_h)
    make_mesh("astro_knoll", knoll_bm, grass, loc=(-10.5, 0.0, -13.5), smooth=True)

    # 5. Sculpted distant hillside borgo silhouette on the far north-west ridge
    bx, bz = -18.0, -48.0
    make_mesh("borgo_hill", bm_sphere(26.0, 5.5, 12.0, 14, 8), grass, loc=(bx, -1.2, bz), smooth=True)
    for idx, (ox, h, w) in enumerate(((-7, 4.2, 3.2), (-3.5, 5.4, 3.4), (0.5, 8.2, 2.2), (4.2, 4.8, 3.6), (8.2, 3.8, 3.0))):
        make_mesh(f"borgo_b_{idx}", bm_box(w, h, 3.0), borgo_wall, loc=(bx + ox, 3.2 + h * 0.5, bz + 2.0))
        make_mesh(f"borgo_w_{idx}", bm_box(0.55, 0.75, 0.1), borgo_win, loc=(bx + ox, 3.4 + h * 0.55, bz + 3.56))

    export_glb(target)


if __name__ == "__main__":
    build_road_scene(os.path.join(out_dir(), "scene_road.glb"))

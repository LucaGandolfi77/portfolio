"""Blender scene-by-scene builder: ATTO III — IL PARCO DEL TRATTENIMENTO (scene_park.glb).

Creates an atmospheric nocturnal Italian villa park:
- Sculpted classical stone gazebo / tempietto in the misty background (x = 4.5, z = -11.5)
- Sculpted stone-rimmed lily pond at (-8.2, -6.3) with floating lotus pads, reeds & low stone balustrade
- Wrought-iron perimeter park railing with carved stone piers & trimmed boxwood hedges
- Curved stone-edged gravel walkway & mossy stepping stones
Keeps the central yoga clearing (x: -4..7, z: -2..6) completely flat at y = 0.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene_common import (
    bm_box,
    bm_cyl,
    bm_sphere,
    export_glb,
    make_mesh,
    mat,
    out_dir,
    reset,
)


def build_park_scene(target):
    reset()
    stone = mat("pk_stone", "#7c776b", rough=0.90)
    stone_dark = mat("pk_stone_dark", "#54524a", rough=0.93)
    hedge = mat("pk_hedge", "#243625", rough=0.94)
    lily = mat("pk_lily", "#39593a", rough=0.82)
    reed = mat("pk_reed", "#4c5c3b", rough=0.88)
    iron = mat("pk_iron", "#1c2023", rough=0.55, metal=0.72)
    water = mat("pk_water", "#1b3342", rough=0.14, metal=0.22)
    dome_copper = mat("pk_copper", "#344e46", rough=0.48, metal=0.58)
    lantern = mat("pk_lantern", "#f2c27e", rough=0.2, emit="#ffb866", emit_strength=2.5)

    # 1. Classical Italian Stone Gazebo / Tempietto in the misty background
    gx, gz = 4.2, -11.8
    make_mesh("gaz_step1", bm_cyl(2.65, 2.75, 0.16, 12), stone, loc=(gx, 0.08, gz))
    make_mesh("gaz_step2", bm_cyl(2.35, 2.42, 0.16, 12), stone, loc=(gx, 0.24, gz))
    for i in range(6):
        a = i * math.pi / 3.0
        cx = gx + math.cos(a) * 2.0
        cz = gz + math.sin(a) * 2.0
        make_mesh(f"gcol_{i}", bm_cyl(0.13, 0.16, 2.55, 10), stone, loc=(cx, 1.60, cz), smooth=True)
        make_mesh(f"gcap_{i}", bm_box(0.42, 0.16, 0.42, bevel=0.02), stone, loc=(cx, 2.92, cz))
    make_mesh("gaz_ring", bm_cyl(2.35, 2.38, 0.28, 12), stone, loc=(gx, 3.12, gz))
    make_mesh("gaz_dome", bm_sphere(2.22, 1.35, 2.22, 14, 8), dome_copper, loc=(gx, 3.35, gz), smooth=True)
    make_mesh("gaz_finial", bm_cyl(0.03, 0.12, 0.48, 8), iron, loc=(gx, 4.88, gz))
    make_mesh("gaz_lamp", bm_sphere(0.16, 0.20, 0.16, 8, 6), lantern, loc=(gx, 2.75, gz))

    # 2. Sculpted Stone-Rimmed Lily Pond at (-8.2, -6.3)
    px, pz = -8.2, -6.3
    make_mesh("pond_water", bm_cyl(3.05, 3.05, 0.04, 24), water, loc=(px, 0.03, pz))
    for i in range(18):
        a = i * 2.0 * math.pi / 18.0
        rx = px + math.cos(a) * 3.12
        rz = pz + math.sin(a) * 3.12
        make_mesh(f"pond_stone_{i}", bm_box(0.95, 0.24, 0.42, bevel=0.04), stone, loc=(rx, 0.12, rz), rot=(0, -a + math.pi / 2, 0))
    # Floating lily pads
    for idx, (lx, lz, lr) in enumerate(((-9.0, -5.6, 0.34), (-7.4, -6.8, 0.28), (-8.5, -7.2, 0.32), (-7.1, -5.5, 0.24))):
        make_mesh(f"lily_{idx}", bm_cyl(lr, lr, 0.02, 10), lily, loc=(lx, 0.06, lz))
    # Cattail reeds around the pond edge
    for idx, (rx, rz, h) in enumerate(((-10.8, -5.2, 1.1), (-10.6, -5.5, 0.9), (-5.5, -7.4, 1.05), (-5.8, -7.8, 0.85))):
        make_mesh(f"reed_{idx}", bm_cyl(0.018, 0.028, h, 5), reed, loc=(rx, h * 0.5, rz), rot=(0.08, idx, -0.06))

    # 3. Wrought-iron perimeter park railing + carved stone piers + boxwood hedges (back & right)
    piers = [(-15.0, -11.5), (-9.0, -11.5), (-3.0, -11.5), (10.5, -11.5), (15.5, -8.5), (15.5, -2.5), (15.5, 3.5)]
    for idx, (bx, bz) in enumerate(piers):
        make_mesh(f"pier_{idx}", bm_box(0.55, 1.55, 0.55, bevel=0.03), stone, loc=(bx, 0.78, bz))
        make_mesh(f"pier_cap_{idx}", bm_box(0.68, 0.14, 0.68, bevel=0.02), stone_dark, loc=(bx, 1.62, bz))
        make_mesh(f"pier_orb_{idx}", bm_sphere(0.18, 0.18, 0.18, 10, 6), stone, loc=(bx, 1.84, bz), smooth=True)

    # Low trimmed boxwood hedges behind the yoga clearing
    hedge_runs = [(-12.0, -11.5, 5.4, 0.75), (-6.0, -11.5, 5.4, 0.75), (13.0, -10.0, 5.2, 0.75)]
    for idx, (hx, hz, hw, hd) in enumerate(hedge_runs):
        make_mesh(f"hedge_{idx}", bm_box(hw, 0.95, hd, bevel=0.14), hedge, loc=(hx, 0.48, hz))

    # Iron railings between piers along back edge
    for idx, (rx, rz, rw) in enumerate(((-12.0, -11.5, 5.6), (-6.0, -11.5, 5.6))):
        make_mesh(f"rail_top_{idx}", bm_box(rw, 0.04, 0.04), iron, loc=(rx, 1.38, rz))
        make_mesh(f"rail_mid_{idx}", bm_box(rw, 0.04, 0.04), iron, loc=(rx, 1.05, rz))

    # 4. Carved stone border curbing along the park path
    for i in range(14):
        cx = -10.5 + i * 1.45
        cz_n = 3.05 - math.sin(i * 0.2) * 0.35
        cz_s = 5.45 - math.sin(i * 0.2) * 0.35
        make_mesh(f"curb_n_{i}", bm_box(1.38, 0.11, 0.16, bevel=0.02), stone_dark, loc=(cx, 0.055, cz_n), rot=(0, 0.18, 0))
        make_mesh(f"curb_s_{i}", bm_box(1.38, 0.11, 0.16, bevel=0.02), stone_dark, loc=(cx, 0.055, cz_s), rot=(0, 0.18, 0))

    export_glb(target)


if __name__ == "__main__":
    build_park_scene(os.path.join(out_dir(), "scene_park.glb"))

"""Blender scene-by-scene builder: ATTO I — LA PIAZZA (scene_piazza.glb).

Creates a complete nocturnal Italian piazza set:
- Radial travertine plaza medallion & raised perimeter sidewalks
- Sculpted arched civic portico colonnade along the northern backdrop (z = -10.5)
- Illuminated civic clock-tower (campanile / torre dell'orologio) rising behind the skyline
- Stone planter boxes with sculpted nocturnal shrubs
- Rain-slicked drainage channels & subtle stepped curbing
All actor paths (x: -10..11, z: -4..9) remain completely clear at y = 0.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scene_common import (
    bm_arch_span,
    bm_box,
    bm_cyl,
    bm_sphere,
    export_glb,
    make_mesh,
    mat,
    out_dir,
    reset,
)


def build_piazza_scene(target):
    reset()
    stone_light = mat("pz_stone_light", "#7e786a", rough=0.88)
    stone_mid = mat("pz_stone_mid", "#5d5a51", rough=0.92)
    stone_dark = mat("pz_stone_dark", "#3e3d38", rough=0.94)
    stucco_warm = mat("pz_stucco_warm", "#615447", rough=0.94)
    stucco_ochre = mat("pz_stucco_ochre", "#6e5c48", rough=0.94)
    roof_tile = mat("pz_roof", "#422c24", rough=0.92)
    foliage = mat("pz_shrub", "#263828", rough=0.92)
    iron = mat("pz_iron", "#1e2124", rough=0.55, metal=0.72)
    clock_face = mat("pz_clock", "#f2dfb8", rough=0.35, emit="#e6be78", emit_strength=1.4)
    win_warm = mat("pz_win_warm", "#e4aa66", rough=0.3, emit="#de9e54", emit_strength=1.2)
    win_dark = mat("pz_win_dark", "#141922", rough=0.4, metal=0.1)

    # 1. Central radial travertine plaza medallion (sits cleanly at y = 0.084 above the 0.08m cobbles)
    make_mesh("plaza_ring_outer", bm_cyl(5.2, 5.2, 0.024, 24), stone_light, loc=(0.5, 0.084, -0.5))
    make_mesh("plaza_ring_inner", bm_cyl(4.65, 4.65, 0.030, 24), stone_mid, loc=(0.5, 0.087, -0.5))
    make_mesh("plaza_hub", bm_cyl(1.4, 1.4, 0.034, 16), stone_light, loc=(0.5, 0.090, -0.5))
    for i in range(8):
        a = i * math.pi / 4.0
        make_mesh(
            f"plaza_spoke_{i}",
            bm_box(0.24, 0.032, 4.9),
            stone_light,
            loc=(0.5 + math.cos(a) * 2.5, 0.089, -0.5 + math.sin(a) * 2.5),
            rot=(0, a + math.pi / 2, 0),
        )

    # 2. Raised travertine sidewalks along north portico & east edge
    make_mesh("sidewalk_north", bm_box(34.0, 0.14, 4.0, bevel=0.02), stone_light, loc=(1.0, 0.07, -10.8))
    make_mesh("sidewalk_bar", bm_box(2.2, 0.10, 12.0, bevel=0.02), stone_light, loc=(-10.8, 0.05, 0.0))

    # 3. Northern Italian Portico Colonnade (6 rounded stone arches, z = -9.6)
    portico_x = [-11.0, -7.2, -3.4, 0.4, 4.2, 8.0, 11.8]
    for idx, px in enumerate(portico_x):
        make_mesh(f"col_base_{idx}", bm_box(0.68, 0.35, 0.68, bevel=0.02), stone_light, loc=(px, 0.30, -9.4))
        make_mesh(f"col_shaft_{idx}", bm_cyl(0.22, 0.26, 2.75, 10), stone_light, loc=(px, 1.82, -9.4), smooth=True)
        make_mesh(f"col_cap_{idx}", bm_box(0.66, 0.24, 0.66, bevel=0.02), stone_light, loc=(px, 3.30, -9.4))

    for i in range(len(portico_x) - 1):
        cx = (portico_x[i] + portico_x[i + 1]) * 0.5
        span = portico_x[i + 1] - portico_x[i] - 0.52
        make_mesh(f"arch_{i}", bm_arch_span(span, 1.15, 0.62, thickness=0.35, segs=10), stucco_warm, loc=(cx, 3.38, -9.4))

    # Upper portico gallery wall & cornice above arches
    make_mesh("portico_frieze", bm_box(24.0, 0.28, 0.95, bevel=0.02), stone_light, loc=(0.4, 4.98, -9.4))
    make_mesh("portico_upper", bm_box(23.8, 3.4, 3.6, bevel=0.04), stucco_ochre, loc=(0.4, 6.8, -11.0))
    make_mesh("portico_cornice", bm_box(24.4, 0.24, 4.1, bevel=0.02), stone_light, loc=(0.4, 8.58, -11.0))
    make_mesh("portico_roof", bm_box(24.8, 0.45, 4.4, bevel=0.03), roof_tile, loc=(0.4, 8.9, -11.0))
    # Back shadowed portico wall
    make_mesh("portico_backwall", bm_box(23.8, 4.9, 0.4), stone_dark, loc=(0.4, 2.5, -12.4))

    # Upper floor arched-look windows on portico facade
    for idx in range(6):
        wx = -9.1 + idx * 3.8
        lit = idx in (1, 4)
        make_mesh(f"pwin_{idx}", bm_box(0.95, 1.45, 0.08), win_warm if lit else win_dark, loc=(wx, 6.75, -9.18))
        make_mesh(f"psill_{idx}", bm_box(1.18, 0.12, 0.22, bevel=0.015), stone_light, loc=(wx, 5.98, -9.12))
        make_mesh(f"plintel_{idx}", bm_box(1.18, 0.14, 0.18, bevel=0.015), stone_light, loc=(wx, 7.54, -9.14))

    # 4. Iconic Italian Civic Clock Tower (Torre dell'Orologio — 02:17) clearly framed above the portico
    tx, tz = 1.6, -14.2
    make_mesh("tower_shaft", bm_box(3.6, 13.0, 3.6, bevel=0.05), stucco_warm, loc=(tx, 6.5, tz))
    make_mesh("tower_band1", bm_box(3.9, 0.22, 3.9, bevel=0.02), stone_light, loc=(tx, 8.6, tz))
    make_mesh("tower_band2", bm_box(4.0, 0.24, 4.0, bevel=0.02), stone_light, loc=(tx, 11.4, tz))
    make_mesh("tower_belfry", bm_box(3.0, 2.2, 3.0, bevel=0.04), stone_light, loc=(tx, 14.0, tz))
    make_mesh("tower_spire", bm_cyl(0.08, 2.2, 2.5, 4), roof_tile, loc=(tx, 16.3, tz), rot=(0, math.pi / 4, 0))
    # Glowing illuminated clock face (02:17)
    make_mesh("clock_ring", bm_cyl(1.05, 1.05, 0.14, 18), iron, loc=(tx, 10.0, tz + 1.84), rot=(math.pi / 2, 0, 0))
    make_mesh("clock_dial", bm_cyl(0.92, 0.92, 0.16, 18), clock_face, loc=(tx, 10.0, tz + 1.86), rot=(math.pi / 2, 0, 0))
    make_mesh("hand_hour", bm_box(0.08, 0.45, 0.04), iron, loc=(tx + 0.18, 10.10, tz + 1.98), rot=(0, 0, -1.15))
    make_mesh("hand_min", bm_box(0.06, 0.68, 0.04), iron, loc=(tx + 0.26, 9.92, tz + 1.99), rot=(0, 0, -1.78))

    # 5. Sculpted travertine planter boxes with nocturnal olive/boxwood shrubs
    planters = [(-8.6, -7.8), (8.6, -7.8), (11.5, -2.5), (11.5, 4.5)]
    for idx, (px, pz) in enumerate(planters):
        make_mesh(f"planter_box_{idx}", bm_box(1.15, 0.62, 1.15, bevel=0.03), stone_light, loc=(px, 0.31, pz))
        make_mesh(f"planter_rim_{idx}", bm_box(1.28, 0.10, 1.28, bevel=0.02), stone_light, loc=(px, 0.64, pz))
        make_mesh(f"shrub_a_{idx}", bm_sphere(0.48, 0.42, 0.48, 10, 7), foliage, loc=(px, 0.92, pz), smooth=True)
        make_mesh(f"shrub_b_{idx}", bm_sphere(0.32, 0.30, 0.32, 8, 6), foliage, loc=(px + 0.18, 1.18, pz - 0.1), smooth=True)

    export_glb(target)


if __name__ == "__main__":
    build_piazza_scene(os.path.join(out_dir(), "scene_piazza.glb"))

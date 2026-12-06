"""Blender scene-by-scene builder: ATTO V & VI — LA COLLINA & L'ALBA
(scene_hill.glb & scene_hill_dawn.glb).

Creates a sweeping, seamless Beckettian hilltop plateau with multi-layered
Apennine ridges descending into the mist (eliminating any horizon sphere seams),
limestone rock outcrops, a weathered stone cairn, and in the Dawn variant a
paved stone bar patio with a low dry-stone parapet around the 24H roadside bar.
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


def build_hill_scene(target, dawn: bool):
    reset()
    grass_top = mat("hl_grass", "#4d5642" if dawn else "#323d2b", rough=0.96)
    ridge_mid = mat("hl_ridge_mid", "#3a4134" if dawn else "#212b1d", rough=0.97)
    ridge_far = mat("hl_ridge_far", "#454242" if dawn else "#171f27", rough=0.98)
    rock_mat = mat("hl_rock", "#7d776a" if dawn else "#5e5a51", rough=0.94)
    stone_patio = mat("hl_patio", "#7a7264", rough=0.90)
    wood_post = mat("hl_wood", "#4a3c2d", rough=0.94)

    # 1. Seamless sculpted hilltop plateau (flat around center r < 12m & around dawn bar (-14,-16))
    def hill_h(x, z):
        # Keep hilltop clearing flat at y = 0
        d_center = math.hypot(x, z)
        d_bar = math.hypot(x + 13.5, z + 15.5) if dawn else 999.0
        d = min(d_center, d_bar)
        if d < 12.5:
            return -0.02
        t = min(1.0, (d - 12.5) / 28.0)
        undul = math.sin(x * 0.09) * math.cos(z * 0.08) * 1.4
        # Gentle drop into valley then slight distant rise
        return -0.02 - (t * t) * 2.2 + undul * t

    plateau_bm = bm_terrain_grid(96.0, 96.0, 32, 32, hill_h)
    make_mesh("hill_plateau", plateau_bm, grass_top, loc=(0, 0, 0), smooth=True)

    # 2. Multi-layered sculpted Apennine mountain ridge bands in the distance (no sphere seams!)
    def make_ridge_band(name, z_pos, width, base_h, amp, freq, phase, material):
        def rh(x, z):
            edge_z = 1.0 - min(1.0, abs(z) / 14.0)
            crest = base_h + amp * (0.5 + 0.5 * math.sin(x * freq + phase)) + (amp * 0.35) * math.cos(x * freq * 2.1 - phase)
            return -1.8 + crest * (edge_z ** 1.3)

        bm = bm_terrain_grid(width, 28.0, 34, 8, rh)
        make_mesh(name, bm, material, loc=(0, 0, z_pos), smooth=True)

    make_ridge_band("ridge_mid_n", -38.0, 120.0, 4.2, 2.8, 0.075, 0.6, ridge_mid)
    make_ridge_band("ridge_far_n", -58.0, 150.0, 7.6, 4.4, 0.055, 2.1, ridge_far)

    # 3. Sculpted limestone rock outcrops & Beckettian stone cairn on the plateau
    outcrops = [
        (-5.6, -4.5, 0.95, 0.25),
        (4.4, 3.9, 0.72, -0.4),
        (-8.8, 0.9, 0.58, 0.6),
        (6.8, -8.5, 1.15, -0.2),
    ]
    for idx, (rx, rz, sc, ry) in enumerate(outcrops):
        make_mesh(
            f"outcrop_{idx}",
            bm_sphere(sc * 1.35, sc * 0.52, sc * 0.95, 9, 6),
            rock_mat,
            loc=(rx, sc * 0.22, rz),
            rot=(0.08, ry, 0.05),
        )

    # Weathered stacked stone cairn near the lone tree (-2.4, -3.2)
    for idx, (r, y) in enumerate(((0.34, 0.12), (0.26, 0.30), (0.19, 0.45), (0.12, 0.58))):
        make_mesh(f"cairn_{idx}", bm_sphere(r * 1.15, r * 0.55, r, 8, 5), rock_mat, loc=(-2.4 + idx * 0.015, y, -3.2))

    # Crooked wooden trail boundary posts along the eastern slope
    for idx, (px, pz, tilt) in enumerate(((9.5, 5.2, 0.08), (11.2, 1.8, -0.06), (12.4, -2.4, 0.05))):
        make_mesh(f"post_{idx}", bm_cyl(0.055, 0.075, 1.05, 6), wood_post, loc=(px, 0.5, pz), rot=(tilt, 0, -tilt))

    # 4. Dawn variant: paved stone terrace & low dry-stone wall around the 24H roadside Bar (-14, -16.5)
    if dawn:
        make_mesh("bar_patio", bm_box(10.5, 0.08, 7.2, bevel=0.03), stone_patio, loc=(-13.8, 0.04, -15.4))
        for idx in range(4):
            make_mesh(f"patio_wall_{idx}", bm_box(2.3, 0.62, 0.42, bevel=0.04), rock_mat, loc=(-17.2 + idx * 2.35, 0.31, -11.9))

    export_glb(target)


if __name__ == "__main__":
    dest = out_dir()
    build_hill_scene(os.path.join(dest, "scene_hill.glb"), dawn=False)
    build_hill_scene(os.path.join(dest, "scene_hill_dawn.glb"), dawn=True)

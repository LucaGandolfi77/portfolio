"""Blender scene-by-scene builder: ATTO II — IL VICOLO (scene_alley.glb).

Creates an atmospheric Italian nocturnal alley (vicolo):
- Raised stone curbs along both walls (x = +-3.6) with a central cobblestone channel
- Two dramatic overhead medieval stone archways spanning the alley (z = -6.5 and z = 4.2)
- Sculpted Juliet wrought-iron balconies, terracotta downspouts, stone pilasters & shuttered windows
- Warm hanging alley lanterns suspended beneath the stone arches
Keeps the central corridor (-3.2 < x < 3.2) completely clear for all Act II actors!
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
    bm_tube_along,
    export_glb,
    make_mesh,
    mat,
    out_dir,
    reset,
)


def build_alley_scene(target):
    reset()
    stone_curb = mat("al_curb", "#6e695e", rough=0.90)
    stone_arch = mat("al_arch", "#5c554a", rough=0.93)
    trim = mat("al_trim", "#82796a", rough=0.88)
    shutter = mat("al_shutter", "#29352f", rough=0.86)
    iron = mat("al_iron", "#1c1e21", rough=0.55, metal=0.75)
    pipe_mat = mat("al_copper", "#4a3b33", rough=0.62, metal=0.55)
    flower_box = mat("al_terracotta", "#7d4533", rough=0.88)
    foliage = mat("al_foliage", "#273a29", rough=0.92)
    lantern_glow = mat("al_lantern", "#ffd088", rough=0.2, emit="#ffb860", emit_strength=3.2)

    # 1. Raised stone curbs running along both sides of the alley
    for s in (-1, 1):
        make_mesh(f"curb_{s}", bm_box(0.55, 0.12, 30.0, bevel=0.02), stone_curb, loc=(s * 3.65, 0.06, 0.0))

    # 2. Three dramatic overhead medieval stone archways bridging the alley (framed in all Act II shots)
    for idx, az in enumerate((-6.4, -1.2, 3.8)):
        make_mesh(f"arch_span_{idx}", bm_arch_span(7.2, 1.45, 1.25, thickness=0.5, segs=12), stone_arch, loc=(0, 3.45, az))
        make_mesh(f"arch_cap_{idx}", bm_box(8.4, 0.18, 1.45, bevel=0.02), trim, loc=(0, 5.65, az))
        # Corbels supporting the arch springline
        for s in (-1, 1):
            make_mesh(f"corbel_{idx}_{s}", bm_box(0.45, 0.55, 1.15, bevel=0.02), trim, loc=(s * 3.72, 3.25, az))
        # Hanging wrought-iron lantern suspended from arch keystone
        make_mesh(f"chain_{idx}", bm_cyl(0.015, 0.015, 0.55, 6), iron, loc=(0, 4.65, az))
        make_mesh(f"lant_cap_{idx}", bm_cyl(0.05, 0.22, 0.14, 6), iron, loc=(0, 4.35, az))
        make_mesh(f"lant_glass_{idx}", bm_cyl(0.17, 0.13, 0.30, 6), lantern_glow, loc=(0, 4.14, az))
        make_mesh(f"lant_base_{idx}", bm_cyl(0.14, 0.06, 0.08, 6), iron, loc=(0, 3.96, az))

    # 3. Architectural detailing on both alley walls (x = +-3.82): pilasters, balconies, shutters, downspouts
    for s in (-1, 1):
        wall_x = s * 3.82
        inward = -s
        # Vertical stone pilasters & copper rain downspouts
        for idx, pz in enumerate((-9.0, -3.8, 1.4, 6.6)):
            make_mesh(f"pil_{s}_{idx}", bm_box(0.24, 7.6, 0.34, bevel=0.02), trim, loc=(wall_x, 3.8, pz))
            make_mesh(f"pipe_{s}_{idx}", bm_cyl(0.045, 0.045, 7.4, 8), pipe_mat, loc=(wall_x + inward * 0.14, 3.7, pz + 0.32))

        # Ornate wrought-iron Juliet balconies with terracotta flower boxes
        for idx, bz in enumerate((-4.8, 0.5, 5.8)):
            by = 2.65 + (idx % 2) * 1.15
            make_mesh(f"balc_slab_{s}_{idx}", bm_box(0.62, 0.14, 2.0, bevel=0.02), trim, loc=(wall_x + inward * 0.28, by, bz))
            make_mesh(f"balc_top_{s}_{idx}", bm_box(0.06, 0.05, 1.98), iron, loc=(wall_x + inward * 0.54, by + 0.78, bz))
            for k in range(7):
                kz = bz - 0.9 + k * 0.3
                make_mesh(f"bbar_{s}_{idx}_{k}", bm_cyl(0.015, 0.015, 0.74, 5), iron, loc=(wall_x + inward * 0.54, by + 0.41, kz))
            # Flower box + foliage
            make_mesh(f"fbox_{s}_{idx}", bm_box(0.22, 0.18, 0.95, bevel=0.01), flower_box, loc=(wall_x + inward * 0.42, by + 0.16, bz))
            make_mesh(f"fleaf_{s}_{idx}", bm_sphere(0.16, 0.14, 0.42, 8, 6), foliage, loc=(wall_x + inward * 0.42, by + 0.30, bz), smooth=True)

            # Flanking wooden shutters around balcony doors
            for ds in (-1, 1):
                make_mesh(
                    f"shut_{s}_{idx}_{ds}",
                    bm_box(0.06, 1.55, 0.42),
                    shutter,
                    loc=(wall_x + inward * 0.04, by + 0.95, bz + ds * 0.72),
                )

    # 4. Catenary laundry/utility lines with subtle sag between facades
    for idx, wz in enumerate((-8.0, -1.8, 2.6, 7.6)):
        pts = [(-3.8 + (k / 8.0) * 7.6, 6.2 - math.sin((k / 8.0) * math.pi) * 0.55, wz) for k in range(9)]
        make_mesh(f"cable_{idx}", bm_tube_along(pts, [0.012] * 9, 5), iron)

    export_glb(target)


if __name__ == "__main__":
    build_alley_scene(os.path.join(out_dir(), "scene_alley.glb"))

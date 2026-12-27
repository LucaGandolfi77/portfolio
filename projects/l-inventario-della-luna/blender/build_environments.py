"""Blender 5.3 environment diorama builder (v2, richer sets) for L'INVENTARIO DELLA LUNA.

Each function emits one GLB diorama in the same coordinate frame used by the
film's marks and camera cues (Three.js: x right, y up, z toward camera).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (  # noqa: E402
    G, bm_terrain, box, cone, configure, crescent, cyl, drop, empty, export_glb, find, foliate, fuse, leaf, make_mesh_multi, mat,
    out_dir, reset, rough, sheet, sphere, star, torus, tube, tufts,
    wanted,
)

OUT = out_dir()
configure(tol=0.017, bevel=0.03, ao=2.4, ao_strength=0.85, max_segs=36)
PI = math.pi


def smoothstep(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def rod(name, p1, p2, thickness, material, parent=None, bevel=0.0):
    """Thin rod between two authored-space points (long axis along local Z)."""
    dx, dy, dz = p2[0] - p1[0], p2[1] - p1[1], p2[2] - p1[2]
    length = math.sqrt(dx * dx + dy * dy + dz * dz)
    if length < 1e-5:
        length = 0.001
    mx, my, mz = (p1[0] + p2[0]) * 0.5, (p1[1] + p2[1]) * 0.5, (p1[2] + p2[2]) * 0.5
    rot = (
        -math.asin(max(-1.0, min(1.0, dy / length))),
        math.atan2(dx, dz),
        0.0,
    )
    return box(
        name,
        (thickness, thickness, length),
        material,
        (mx, my, mz),
        rot=rot,
        bevel=bevel,
        parent=parent,
    )


# =============================================================================
# VALLEY
# =============================================================================
def build_valley():
    reset()
    rng = random.Random(101)
    earth = mat("val_earth", "#423642", rough=0.94)
    earth_l = mat("val_earthl", "#54444c", rough=0.94)
    pathm = mat("val_path", "#7d6955", rough=0.94)
    hill = mat("val_hill", "#2e2940", rough=0.94)
    stone = mat("val_stone", "#7b7186", rough=0.86)
    stone_d = mat("val_stoned", "#4b435a", rough=0.88)
    stone_l = mat("val_stonel", "#948aa0", rough=0.86)
    bark = mat("val_bark", "#332730", rough=0.9)
    leaf_m = mat("val_leaf", "#44334f", rough=0.88)
    leaf_m2 = mat("val_leaf2", "#684559", rough=0.88)
    glyph = mat("val_glyph", "#ffd580", emit="#ffd580", emit_strength=1.55)
    glyph_c = mat("val_glyphc", "#8fe0ff", emit="#8fe0ff", emit_strength=1.35)
    dry = mat("val_dry", "#7a6650", rough=0.94)
    flower = mat("val_flower", "#bfe0ff", emit="#bfe0ff", emit_strength=1.2)
    flower_w = mat("val_flowerw", "#fff0cf", emit="#fff0cf", emit_strength=0.9)
    wood = mat("val_wood", "#4b3526", rough=0.88)

    def height(x, z):
        d = math.sqrt(x * x + (z * 1.05) ** 2)
        rim = smoothstep(11, 40, d) * (6.5 + 2.2 * math.sin(x * 0.17 + 1.1) + 1.6 * math.cos(z * 0.19))
        bumps = (0.5 * math.sin(x * 0.23 + z * 0.11) + 0.35 * math.cos(z * 0.27 - x * 0.08)) * smoothstep(6, 18, d)
        return max(0.0, rim + bumps) * (1 - (1 - smoothstep(9, 16, d)))

    def col(cx, cz):
        x, z = cx * 90, cz * 80
        d = math.sqrt(x * x + (z * 1.05) ** 2)
        on_path = abs((z - 8.5) * 0.9 + (x + 12) * 0.35) < 2.2 and -26 < x < 12
        if on_path:
            return 1
        if d > 26:
            return 2
        return 3 if (math.sin(x * 0.31 + z * 0.22) > 0.45 and d > 12) else 0

    bm = bm_terrain(90, 80, 72, 64, height, col)
    make_mesh_multi("Valley_Terrain", bm, [earth, pathm, hill, earth_l], smooth=False)

    # ------------------------------------------------------------ Orlando's stone ring
    torus("Valley_RingOuter", 2.3, 0.11, stone_d, (5.8, 0.05, -2.0), major_seg=32, minor_seg=5, smooth=True)
    torus("Valley_RingMid", 1.9, 0.07, stone, (5.8, 0.07, -2.0), major_seg=28, minor_seg=5, smooth=True)
    torus("Valley_RingInner", 1.5, 0.08, stone_l, (5.8, 0.08, -2.0), major_seg=24, minor_seg=5, smooth=True)
    for i in range(8):
        a = i * math.tau / 8 + 0.2
        leaf(f"Valley_RingGlyph{i}", 0.4, 0.14, 0.05, glyph if i % 2 == 0 else glyph_c, (5.8 + math.sin(a) * 1.9, 0.12, -2.0 + math.cos(a) * 1.9), rot=(-PI / 2, 0, a + PI), )
    for i in range(5):
        a = 2.15 + i * 0.56
        if i >= 4:
            a = 5.65
        px, pz = 5.8 + math.sin(a) * 3.15, -2.0 + math.cos(a) * 3.15
        h = 2.1 + (i % 2) * 0.8
        cyl(f"Valley_RuinPillar{i}", 0.28, 0.4, h, stone, (px, h / 2, pz), segs=10, smooth=True)
        box(f"Valley_RuinPillarBase{i}", (0.95, 0.22, 0.95), stone_d, (px, 0.11, pz), bevel=0.05)
        box(f"Valley_RuinPillarCap{i}", (0.9, 0.22, 0.9), stone_d, (px, h + 0.11, pz), bevel=0.04)
        box(f"Valley_RuinPillarGlyph{i}", (0.3, 0.06, 0.05), glyph, (px, h * 0.62, pz + 0.36), rot=(0, 0, 0))
    box("Valley_Slab", (1.7, 2.7, 0.3), stone_d, (8.4, 1.05, -4.0), rot=(0.25, 0.2, -0.35), bevel=0.06, smooth=True)
    for i in range(5):
        box(f"Valley_SlabGlyph{i}", (0.46, 0.075, 0.06), glyph if i % 2 == 0 else glyph_c, (8.15 - i * 0.02, 0.55 + i * 0.4, -3.72 + i * 0.11), rot=(0.25, 0.2, -0.35))
    # fallen carved stones
    for i, (sx, sy, sz, ry, rz) in enumerate(((7.7, 0.28, -1.1, 0.4, 0.1), (4.0, 0.25, -0.6, -0.5, -0.08), (6.4, 0.3, -4.4, 0.2, 0.2))):
        box(f"Valley_FallenStone{i}", (0.7, 0.35, 0.5), stone, (sx, sy, sz), rot=(0, ry, rz), bevel=0.06, smooth=True)
        box(f"Valley_FallenGlyph{i}", (0.3, 0.045, 0.4), glyph, (sx, sy + 0.18, sz), rot=(0, ry, rz))

    # ------------------------------------------------------------ broken arch ruin
    for sx in (-1, 1):
        box(f"Valley_ArchPillar{sx}", (0.95, 2.8, 0.95), stone, (-8.5 + sx * 2.4, 1.4, -8.5), bevel=0.06, smooth=True)
        box(f"Valley_ArchCap{sx}", (1.25, 0.26, 1.25), stone_d, (-8.5 + sx * 2.4, 2.92, -8.5), bevel=0.05)
        box(f"Valley_ArchPillarGlyph{sx}", (0.34, 0.07, 0.06), glyph, (-8.5 + sx * 2.4, 1.8, -8.0), rot=(0, 0, 0))
    torus("Valley_Arch", 2.4, 0.36, stone, (-8.5, 3.0, -8.5), rot=(PI / 2, 0, 0), major_seg=22, minor_seg=7, arc=PI, smooth=True)
    star("Valley_ArchKeystone", 5, 0.42, 0.2, 0.45, glyph, (-8.5, 5.42, -8.5))

    # ------------------------------------------------------------ ruined watchtower on the east rise
    tx, tz = 15.5, -10.5
    ty = height(tx, tz)
    cyl("Valley_TowerBase", 2.0, 2.3, 1.3, stone_d, (tx, ty + 0.5, tz), segs=10, smooth=True)
    cyl("Valley_TowerBody", 1.6, 1.9, 5.2, stone, (tx, ty + 3.6, tz), segs=10, smooth=True)
    cyl("Valley_TowerCrown", 1.85, 1.7, 0.7, stone_d, (tx, ty + 6.5, tz), segs=10, smooth=True)
    for i in range(7):
        a = i * math.tau / 7
        box(f"Valley_TowerCrenel{i}", (0.6, 0.62 if i not in (0, 1, 5) else 0.3, 0.6), stone, (tx + math.sin(a) * 1.55, ty + 7.15, tz + math.cos(a) * 1.55), rot=(0, a, 0), bevel=0.04)
    box("Valley_TowerWindow", (0.5, 0.95, 0.2), glyph, (tx - 0.5, ty + 4.6, tz + 1.75), rot=(0, 0.25, 0))
    box("Valley_TowerWindow2", (0.4, 0.75, 0.2), mat("val_void", "#17121f", rough=0.9), (tx + 0.7, ty + 3.2, tz + 1.6), rot=(0, -0.3, 0))
    box("Valley_TowerCrack", (0.35, 2.4, 0.18), stone_d, (tx - 1.1, ty + 2.8, tz + 1.45), rot=(0, 0.25, 0.22))
    # flying buttress stump
    box("Valley_TowerButtress", (0.8, 3.0, 1.8), stone_d, (tx - 2.0, ty + 1.4, tz + 0.4), rot=(0, 0, 0.4), bevel=0.06)

    # ------------------------------------------------------------ standing rune stones
    rune_specs = [(-12.5, -1.5, 1.9, 0.7, 0.35), (-10.8, -13.5, 2.7, -0.2, 0.15), (-2.5, -13.0, 2.2, 0.15, -0.1), (2.0, -11.5, 1.7, -0.35, 0.18), (-15.5, 5.5, 2.4, 0.8, 0.2), (12.5, -2.5, 2.0, -0.6, -0.12)]
    for i, (sx, sz, sh, ry, rz) in enumerate(rune_specs):
        sy = height(sx, sz)
        box(f"Valley_Menhir{i}", (0.85, sh, 0.5), stone_d if i % 2 == 0 else stone, (sx, sy + sh / 2 - 0.15, sz), rot=(0, ry, rz), bevel=0.09, smooth=True)
        box(f"Valley_MenhirGlyph{i}", (0.3, sh * 0.3, 0.06), glyph_c if i % 3 == 0 else glyph, (sx - math.sin(ry) * 0.27, sy + sh * 0.62, sz + math.cos(ry) * 0.27), rot=(0, ry, rz))
        box(f"Valley_MenhirGlyphB{i}", (0.2, sh * 0.14, 0.06), glyph, (sx - math.sin(ry) * 0.27, sy + sh * 0.34, sz + math.cos(ry) * 0.27), rot=(0, ry, rz))

    # ------------------------------------------------------------ gnarled trees
    def tree(name, tx, tz, size=1.0, colors=(leaf_m, leaf_m2)):
        ty = height(tx, tz) - 0.1
        cyl(f"{name}_Trunk0", 0.36 * size, 0.52 * size, 2.3 * size, bark, (tx, ty + 1.15 * size, tz), rot=(0.12, 0, 0.15), segs=9, smooth=True)
        cyl(f"{name}_Trunk1", 0.25 * size, 0.38 * size, 2.1 * size, bark, (tx + 0.42 * size, ty + 2.8 * size, tz - 0.15 * size), rot=(-0.1, 0, -0.22), segs=9, smooth=True)
        for i, (bx, by, bz, ang) in enumerate(((tx - 0.7 * size, ty + 3.6 * size, tz, 0.85), (tx + 1.2 * size, ty + 3.85 * size, tz - 0.2 * size, -0.8), (tx + 0.3 * size, ty + 4.15 * size, tz + 0.7 * size, 0.1))):
            cyl(f"{name}_Branch{i}", 0.09 * size, 0.19 * size, 1.65 * size, bark, (bx, by, bz), rot=(0.5 if i == 2 else 0.08, 0, ang), segs=7, smooth=True)
        canopy = ((tx - 1.1 * size, ty + 4.35 * size, tz + 0.3 * size, 1.35 * size), (tx + 1.5 * size, ty + 4.55 * size, tz - 0.2 * size, 1.5 * size), (tx + 0.2 * size, ty + 5.25 * size, tz + 0.6 * size, 1.7 * size), (tx + 0.4 * size, ty + 4.75 * size, tz - 0.9 * size, 1.25 * size), (tx - 0.4 * size, ty + 5.55 * size, tz - 0.4 * size, 1.4 * size), (tx + 1.15 * size, ty + 5.1 * size, tz + 0.35 * size, 1.05 * size))
        for i, (lx, ly, lz, lr) in enumerate(canopy):
            sphere(f"{name}_Canopy{i}", lr, lr * 0.72, lr, colors[i % 2], (lx, ly, lz), segs=12, rings=8, smooth=True)
        for i in range(5):
            a = i * math.tau / 5 + 0.3
            cone(f"{name}_Root{i}", 0.17 * size, 1.05 * size, bark, (tx + math.sin(a) * 0.52 * size, ty + 0.16, tz + math.cos(a) * 0.52 * size), rot=(math.cos(a) * 0.9, 0, -math.sin(a) * 0.9), segs=6, smooth=True)
        # dangling lantern-moss strands
        for i in range(3):
            ax = tx + (i - 1) * 0.9 * size
            az = tz + 0.2 * size
            cyl(f"{name}_Lichen{i}", 0.02, 0.025, 1.0 * size, mat("val_lichen", "#6b7a8c", rough=0.9), (ax, ty + 4.35 * size, az), segs=5)
            sphere(f"{name}_LichenTip{i}", 0.08, 0.09, 0.08, glyph_c, (ax, ty + 3.82 * size, az), ico=True)

    tree("Valley_Tree", -10.5, -5.2, 1.0)
    tree("Valley_TreeB", -17.5, -15.5, 0.8)
    tree("Valley_TreeC", 8.5, -19.5, 0.85, (leaf_m, leaf_m2))
    tree("Valley_TreeD", 20.5, 1.5, 0.72, (mat("val_leaf3", "#3b3048", rough=0.9), leaf_m2))

    # ------------------------------------------------------------ stepping stones on the path
    for i in range(16):
        t = i / 15
        sx = -21 + t * 15.5
        sz = 19.5 - t * 11.5 + math.sin(t * 9) * 0.8
        sy = height(sx, sz)
        s = rng.uniform(0.55, 0.85)
        sphere(f"Valley_PathStone{i}", s, 0.13, s * 0.8, mat("val_stepstone", "#a89578", rough=0.9) if i % 3 else stone, (sx, sy + 0.05, sz), rot=(0, rng.uniform(0, 3), 0), ico=True)

    # ------------------------------------------------------------ scatter: rocks, grass, glowing flowers, dead shrubs
    for i in range(34):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(6, 30)
        x, z = math.sin(a) * r, math.cos(a) * r * 0.9
        if abs(x) < 4.2 and z > -4.5 and z < 13:
            continue
        y = height(x, z)
        s = rng.uniform(0.22, 0.9)
        sphere(f"Valley_Rock{i}", s, s * rng.uniform(0.45, 0.78), s * rng.uniform(0.7, 1.1), [stone, stone_d, stone_l][i % 3], (x, y + s * 0.26, z), rot=(rng.uniform(-0.3, 0.3), rng.uniform(0, 3), 0), ico=True)
    for i in range(70):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(4.5, 31)
        x, z = math.sin(a) * r, math.cos(a) * r
        y = height(x, z)
        if abs(x) < 3.5 and -3.5 < z < 10:
            continue
        h = rng.uniform(0.3, 0.75)
        cone(f"Valley_Grass{i}", 0.085, h, dry, (x, y + h / 2, z), rot=(rng.uniform(-0.25, 0.25), 0, rng.uniform(-0.25, 0.25)), segs=4)
    for i in range(30):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(5, 24)
        x, z = math.sin(a) * r, math.cos(a) * r * 0.9
        if abs(x) < 2.0 and -1 < z < 9:
            continue
        y = height(x, z)
        h = rng.uniform(0.22, 0.42)
        cyl(f"Valley_FlowerStem{i}", 0.018, 0.024, h, dry, (x, y + h / 2, z), segs=4, smooth=True)
        m = flower if i % 3 == 0 else flower_w
        sphere(f"Valley_FlowerHead{i}", 0.08, 0.06, 0.08, m, (x, y + h + 0.02, z), ico=True)
        for k in range(4):
            fa = k * PI / 2 + 0.4
            sphere(f"Valley_FlowerPetal{i}_{k}", 0.055, 0.02, 0.055, flower_w if i % 3 == 0 else flower, (x + math.cos(fa) * 0.075, y + h + 0.025, z + math.sin(fa) * 0.075), ico=True)
    # dead shrubs
    for i, (bx, bz) in enumerate(((-13.5, 6.5), (1.8, 12.5), (11.8, -6.0), (-4.5, -11.0))):
        by = height(bx, bz)
        for k in range(4):
            a = k * math.tau / 4 + 0.4
            cone(f"Valley_Shrub{i}_{k}", 0.07, 0.85, bark, (bx + math.sin(a) * 0.14, by + 0.4, bz + math.cos(a) * 0.14), rot=(math.cos(a) * 0.5, 0, -math.sin(a) * 0.5), segs=5, smooth=True)

    # ------------------------------------------------------------ distant jagged spires
    for i, (sx, sz, sh) in enumerate(((-27, -28, 12), (24, -32, 15), (38, -13, 10), (-39, -8, 9), (6, -40, 13), (-16, -35, 8), (34, 10, 7))):
        cone(f"Valley_Spire{i}", 2.7, sh, hill, (sx, height(sx, sz) + sh / 2 - 1, sz), segs=6, smooth=False)

    # ------------------------------------------------------------ half-buried lunar orrery on the west rise
    gold = mat("val_gold", "#e0ab46", rough=0.32, metal=0.68, emit="#e0ab46", emit_strength=0.22)
    bright = mat("val_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.45)
    verm = mat("val_verm", "#a83a2e", rough=0.76, emit="#a83a2e", emit_strength=0.12)
    verm_d = mat("val_vermd", "#7c2a24", rough=0.82)
    teal = mat("val_teal", "#256c70", rough=0.74)
    orrery_teal = mat("val_orreryteal", "#2f8f92", rough=0.42, metal=0.35, emit="#2f8f92", emit_strength=0.55)
    ox_, oz_ = -18.5, -5.5
    oy_ = height(ox_, oz_)
    cyl("Orrery_Base", 1.5, 1.98, 0.78, stone_d, (ox_, oy_ + 0.3, oz_), segs=12, smooth=True)
    torus("Orrery_BaseRing", 1.58, 0.1, gold, (ox_, oy_ + 0.7, oz_), major_seg=24, minor_seg=6, smooth=True)
    for k in range(3):
        a = k * 2.094 + 0.4
        box(f"Orrery_Step{k}", (1.05, 0.18, 0.55), stone, (ox_ + math.sin(a) * 2.25, oy_ + 0.1, oz_ + math.cos(a) * 2.25), rot=(0, a, 0), bevel=0.04, smooth=True)
    cyl("Orrery_Column", 0.34, 0.54, 1.5, stone, (ox_, oy_ + 1.4, oz_), segs=10, smooth=True)
    torus("Orrery_RingGold", 1.68, 0.11, gold, (ox_, oy_ + 2.62, oz_), rot=(0.95, 0.25, 0.45), major_seg=28, minor_seg=6, smooth=True)
    torus("Orrery_RingTeal", 1.3, 0.085, orrery_teal, (ox_, oy_ + 2.62, oz_), rot=(0.3, 1.05, 0.2), major_seg=24, minor_seg=5, smooth=True)
    torus("Orrery_RingRune", 2.08, 0.06, glyph, (ox_, oy_ + 2.62, oz_), rot=(0.4, 0.6, 1.0), major_seg=26, minor_seg=5, smooth=True)
    sphere("Orrery_Orb", 0.46, 0.46, 0.46, bright, (ox_, oy_ + 2.62, oz_), segs=14, rings=10, smooth=True)
    crescent("Orrery_Crescent", 1.42, 0.92, 0.22, gold, (ox_, oy_ + 3.72, oz_), rot=(0.12, 0.18, 2.2), segs=18, smooth=True)
    for k in range(4):
        a = k * 1.57 + 0.55
        leaf(f"Orrery_Rune{k}", 0.34, 0.13, 0.045, glyph_c if k % 2 else bright, (ox_ + math.sin(a) * 1.68, oy_ + 0.82, oz_ + math.cos(a) * 1.68), rot=(-PI / 2, 0, a + PI))

    # ------------------------------------------------------------ tall tattered war-banners along the back slope
    banner_specs = [(-2.6, -14.4, 5.2, verm, 0.1), (-9.1, -14.0, 4.7, teal, -0.08), (-15.2, -11.2, 5.5, gold, 0.06), (11.6, -13.2, 4.9, verm_d, -0.1)]
    for i, (bx, bz, bh, bm, lean) in enumerate(banner_specs):
        by = height(bx, bz)
        cyl(f"WarBanner_Pole{i}", 0.06, 0.095, bh, bark, (bx, by + bh / 2 - 0.1, bz), rot=(0, 0, lean), segs=7, smooth=True)
        sphere(f"WarBanner_Top{i}", 0.14, 0.18, 0.14, gold, (bx - lean * bh * 0.5, by + bh + 0.02, bz), ico=True)
        box(f"WarBanner_Arm{i}", (1.45, 0.075, 0.075), bark, (bx + 0.52, by + bh * 0.86, bz), bevel=0.02)
        for k in range(3):
            cm = bm if k != 1 else (gold if bm != gold else teal)
            box(f"WarBanner_Cloth{i}_{k}", (0.33, 1.35 - k * 0.22, 0.035), cm, (bx + 0.1 + k * 0.35, by + bh * 0.8 - (0.6 - k * 0.12), bz + 0.03), rot=(0.04, 0, (k - 1) * 0.04))
        leaf(f"WarBanner_Tatter{i}", 0.45, 0.17, 0.035, bm, (bx + 0.42, by + bh * 0.86 - 1.28, bz + 0.03), rot=(PI, 0, 0.15))
        sphere(f"WarBanner_Lantern{i}", 0.12, 0.15, 0.12, glyph if i % 2 == 0 else glyph_c, (bx - 0.35, by + bh * 0.8, bz + 0.05), ico=True)

    # ------------------------------------------------------------ fallen paladin relics beside the stone ring
    rx_, rz_ = 10.4, -4.2
    ry_ = height(rx_, rz_)
    box("Relic_Shield", (0.28, 2.25, 1.65), stone, (rx_, ry_ + 0.86, rz_), rot=(0.32, 0.42, -0.22), bevel=0.12, smooth=True)
    box("Relic_ShieldFace", (0.3, 1.72, 1.24), stone_d, (rx_ - 0.1, ry_ + 0.82, rz_ + 0.14), rot=(0.32, 0.42, -0.22), bevel=0.08, smooth=True)
    star("Relic_ShieldStar", 8, 0.34, 0.13, 0.12, glyph, (rx_ - 0.24, ry_ + 0.92, rz_ + 0.32), rot=(0.32, 0.42, -0.22))
    torus("Relic_BossRing", 0.46, 0.06, gold, (rx_ - 0.27, ry_ + 0.92, rz_ + 0.33), rot=(PI / 2 + 0.32, 0.42, 0), major_seg=16, minor_seg=5, smooth=True)
    for k, (lx, lz, tilt, lh) in enumerate(((rx_ + 0.9, rz_ + 0.6, 0.34, 3.4), (rx_ - 0.75, rz_ + 0.9, -0.28, 3.0), (rx_ + 0.2, rz_ + 1.25, 0.1, 2.7))):
        cyl(f"Relic_Lance{k}", 0.045, 0.06, lh, wood, (lx, ry_ + lh / 2 - 0.15, lz), rot=(tilt * 0.5, 0, tilt), segs=7, smooth=True)
        cone(f"Relic_LanceTip{k}", 0.11, 0.32, stone_l, (lx + math.sin(tilt) * lh * 0.5, ry_ + lh - 0.05, lz), rot=(0, 0, -tilt), segs=5, smooth=True)
        leaf(f"Relic_Pennon{k}", 0.52, 0.22, 0.035, verm if k % 2 == 0 else teal, (lx + 0.22, ry_ + lh * 0.78, lz + 0.04), rot=(-0.3, 0, 2.4 + k * 0.4))
    sphere("Relic_Helm", 0.42, 0.4, 0.46, stone_d, (rx_ - 0.15, ry_ + 0.35, rz_ + 1.55), rot=(0.2, 0.5, 0.3), ico=True)
    box("Relic_HelmCrest", (0.09, 0.36, 0.62), glyph, (rx_ - 0.15, ry_ + 0.62, rz_ + 1.5), rot=(0.2, 0.5, 0.3), bevel=0.02)

    # ---- sculpt pass: living bark, leafy crowns, weathered stone, cloth that hangs
    for name, size in (("Valley_Tree", 1.0), ("Valley_TreeB", 0.8), ("Valley_TreeC", 0.85), ("Valley_TreeD", 0.72)):
        fuse(f"{name}_Wood", rf"^{name}_(Trunk|Branch|Root)\d$", voxel=0.075 * size, smooth=3, tris=2600)
        rough(rf"^{name}_Wood$", 0.05 * size, 0.3, cuts=0)
        foliate(rf"^{name}_Canopy\d$", 26, 0.24 * size)
    tufts(r"^Valley_Grass\d+$")
    rough(r"^Valley_(Menhir\d+|FallenStone\d|Slab)$", 0.05, 0.45, cuts=2)
    rough(r"^Valley_Spire\d$", 0.75, 2.6, cuts=3)
    rough(r"^Valley_(RuinPillar\d|ArchPillar-?1|Arch|TowerBody|TowerBase)$", 0.045, 0.5, cuts=1)
    drop(r"^WarBanner_(Cloth\d_\d|Tatter\d)$")
    for i, (bx, bz, bh, colour, lean) in enumerate(banner_specs):
        by = height(bx, bz) + bh * 0.85
        rows = []
        for v in range(13):
            t = v / 12
            rows.append([(bx + 0.02 + 1.05 * u, by - 1.75 * t - (0.32 * abs(math.sin(u * 9.5 + i)) if v == 12 else 0),
                          bz + 0.03 + 0.13 * t * math.sin(u * 6.5 + t * 4.2 + i)) for u in [k / 12 for k in range(13)]])
        sheet(f"WarBanner_Drape{i}", rows, colour, 0.02)
        star(f"WarBanner_Device{i}", 8, 0.27, 0.12, 0.06, gold if colour != gold else verm, (bx + 0.55, by - 0.75, bz + 0.09))

    export_glb("scene_valley.glb", OUT)


# =============================================================================
# ASCENT
# =============================================================================
def build_ascent():
    reset()
    rng = random.Random(202)
    rock = mat("asc_rock", "#3d4266", rough=0.88)
    rock_l = mat("asc_rockl", "#535a86", rough=0.86)
    rock_d = mat("asc_rockd", "#2a2f52", rough=0.88)
    moss = mat("asc_moss", "#3d6f6c", rough=0.88)
    cloud = mat("asc_cloud", "#7d82b8", rough=0.95, alpha=0.68)
    cloud_l = mat("asc_cloudl", "#a9acd8", rough=0.95, alpha=0.6)
    cloud_p = mat("asc_cloudp", "#c4a7cf", rough=0.95, alpha=0.5)
    gold = mat("asc_gold", "#e0ab46", rough=0.32, metal=0.68, emit="#e0ab46", emit_strength=0.32)
    bright = mat("asc_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.85)
    teal = mat("asc_teal", "#2f8f92", rough=0.48, emit="#2f8f92", emit_strength=0.4, metal=0.3)
    cyan = mat("asc_cyan", "#8fe8ff", emit="#8fe8ff", emit_strength=1.45)
    stone = mat("asc_stone", "#6b7098", rough=0.86)
    stone_d = mat("asc_stoned", "#4a4f76", rough=0.88)
    wood = mat("asc_wood", "#5a4331", rough=0.86)
    leaf_m = mat("asc_leaf", "#356669", rough=0.88)
    leaf_m2 = mat("asc_leaf2", "#4a7d7a", rough=0.86)
    amber = mat("asc_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.8)

    def island(name, x, top_y, z, radius, thickness, cap_moss=True, strata=True):
        cyl(f"{name}_Body", radius, radius * 0.16, thickness, rock, (x, top_y - thickness / 2, z), segs=11, smooth=False)
        if strata:
            for k, (frac, rr, col) in enumerate(((0.22, 0.86, rock_l), (0.46, 0.64, rock_d), (0.68, 0.44, rock_l))):
                cyl(f"{name}_Strata{k}", radius * rr, radius * rr * 0.7, thickness * 0.16, col, (x, top_y - thickness * frac, z), segs=11, smooth=False)
        if cap_moss:
            sphere(f"{name}_Cap", radius * 1.04, 0.36, radius * 0.96, moss, (x, top_y + 0.05, z), segs=14, rings=8, smooth=True)
        for i in range(4):
            a = rng.uniform(0, math.tau)
            sphere(f"{name}_Rock{i}", radius * 0.34, radius * 0.26, radius * 0.3, rock_d if i % 2 else rock_l, (x + math.sin(a) * radius * 0.62, top_y - thickness * 0.34, z + math.cos(a) * radius * 0.62), segs=10, rings=7, smooth=True)
        # hanging roots / vines
        for i in range(4):
            a = rng.uniform(0, math.tau)
            r = radius * rng.uniform(0.55, 0.8)
            cyl(f"{name}_Root{i}", 0.06, 0.1, rng.uniform(1.6, 2.8), wood if i % 2 else moss, (x + math.sin(a) * r, top_y - thickness * 0.5, z + math.cos(a) * r), rot=(rng.uniform(-0.1, 0.1), 0, rng.uniform(-0.1, 0.1)), segs=5, smooth=True)
            sphere(f"{name}_RootTip{i}", 0.12, 0.1, 0.14, cyan if i % 2 == 0 else amber, (x + math.sin(a) * r, top_y - thickness * 0.5 - 1.5, z + math.cos(a) * r), ico=True)

    island("IslandA", -18, 2.3, -6, 4.9, 8.2)
    island("IslandB", 6, 9.8, -23, 5.6, 9.6)
    island("IslandC", -27, 15.0, -25, 4.4, 9.0)
    island("IslandD", 21, 4.4, 9, 3.6, 6.2)
    island("IslandE", 24.5, 11.8, -3.0, 2.6, 4.6)
    island("IslandF", -10, 8.6, -19, 2.2, 4.0)

    # ------------------------------------------------------------ Island A: colonnade ruin, tree, lantern post, steps
    for i, (sx, col_h) in enumerate(((-1.9, 2.5), (0.0, 1.5), (1.9, 2.5))):
        px, pz = -18 + sx, -6.5
        if col_h > 1.6:
            cyl(f"RuinA_Column{i}", 0.26, 0.32, col_h, stone, (px, 2.3 + col_h / 2, pz), segs=10, smooth=True)
            torus(f"RuinA_ColumnBase{i}", 0.36, 0.06, stone_d, (px, 2.4, pz), major_seg=14, minor_seg=5, smooth=True)
            box(f"RuinA_ColumnCap{i}", (0.78, 0.2, 0.78), stone_d, (px, 2.3 + col_h + 0.1, pz), bevel=0.05)
    box("RuinA_Lintel", (4.8, 0.42, 0.72), stone, (-18, 5.0, -6.5), bevel=0.06, smooth=True)
    box("RuinA_LintelBroken", (2.0, 0.36, 0.7), stone_d, (-15.4, 4.86, -6.4), rot=(0, 0.15, -0.2), bevel=0.05)
    star("RuinA_LintelStar", 6, 0.24, 0.09, 0.1, bright, (-18, 5.0, -6.1))
    cyl("RuinA_ColumnBroken", 0.24, 0.3, 0.9, stone, (-18, 2.75, -6.5), segs=10, smooth=True)
    # gnarled tree
    cyl("TreeA_Trunk", 0.16, 0.27, 1.95, wood, (-15.2, 3.25, -4.6), rot=(0.1, 0, -0.15), segs=8, smooth=True)
    for i, (ox, oy, oz, r) in enumerate(((0, 1.5, 0, 1.05), (-0.72, 1.12, 0.22, 0.78), (0.72, 1.22, -0.22, 0.82), (0.1, 2.02, -0.3, 0.72), (0.55, 1.65, 0.45, 0.6))):
        sphere(f"TreeA_Leaf{i}", r, r * 0.72, r, leaf_m if i % 2 == 0 else leaf_m2, (-15.2 + ox, 3.05 + oy, -4.6 + oz), segs=12, rings=8, smooth=True)
    # lantern post & steps
    cyl("IslandA_LanternPost", 0.06, 0.09, 2.8, wood, (-19.8, 3.7, -3.6), segs=7, smooth=True)
    box("IslandA_LanternArm", (0.8, 0.07, 0.07), gold, (-19.45, 5.08, -3.6), bevel=0.02)
    sphere("IslandA_Lantern", 0.2, 0.24, 0.2, amber, (-19.05, 4.8, -3.6), segs=12, rings=8, smooth=True)
    torus("IslandA_LanternCage", 0.22, 0.035, gold, (-19.05, 4.8, -3.6), major_seg=14, minor_seg=5, smooth=True)
    for i in range(4):
        box(f"IslandA_Step{i}", (1.8 - i * 0.12, 0.2, 0.65), stone, (-15.2, 2.4 - i * 0.18, -8.9 - i * 0.55), bevel=0.04, smooth=True)
    # crystal cluster
    for k in range(4):
        h = rng.uniform(0.8, 1.9)
        cone(f"IslandA_Crystal{k}", 0.2, h, cyan, (-21.0 + k * 0.22, 2.5 + h / 2, -7.6 + (k % 2) * 0.3), rot=(rng.uniform(-0.2, 0.2), rng.uniform(0, 3), rng.uniform(-0.2, 0.2)), segs=5, smooth=True)

    # ------------------------------------------------------------ Island B: grand armillary & pines
    cyl("ArmB_Pedestal", 1.05, 1.35, 0.7, stone_d, (6, 10.25, -23), segs=12, smooth=True)
    torus("ArmB_PedestalRing", 1.08, 0.08, gold, (6, 10.62, -23), major_seg=18, minor_seg=5, smooth=True)
    torus("ArmB_Ring1", 1.85, 0.085, gold, (6, 12.1, -23), rot=(1.1, 0.2, 0.4), major_seg=28, minor_seg=6, smooth=True)
    torus("ArmB_Ring2", 1.42, 0.07, teal, (6, 12.1, -23), rot=(0.3, 1.2, 0.2), major_seg=24, minor_seg=5, smooth=True)
    torus("ArmB_Ring3", 2.25, 0.045, bright, (6, 12.1, -23), rot=(0.55, 0.5, 1.1), major_seg=30, minor_seg=5, smooth=True)
    sphere("ArmB_Orb", 0.52, 0.52, 0.52, bright, (6, 12.1, -23), segs=16, rings=10, smooth=True)
    for i in range(6):
        a = i * math.tau / 6
        star(f"ArmB_Rune{i}", 4, 0.11, 0.04, 0.04, cyan if i % 2 == 0 else bright, (6 + math.sin(a) * 2.25 * math.cos(0.55), 12.1 + math.cos(a) * 2.25, -23 + math.sin(a) * 2.25 * math.sin(0.55) * 0.8), rot=(0, a, 0))
    for i, (px, pz, ps) in enumerate(((2.6, -20.2, 1.1), (3.7, -25.6, 1.0), (9.4, -24.4, 1.15), (8.6, -20.6, 0.9), (5.4, -27.2, 1.0))):
        cone(f"PineB{i}", 0.95 * ps, 3.0 * ps, leaf_m if i % 2 else leaf_m2, (px, 11.5, pz), segs=7, smooth=True)
        cone(f"PineBTop{i}", 0.62 * ps, 1.9 * ps, leaf_m2, (px, 13.3, pz), segs=7, smooth=True)

    # ------------------------------------------------------------ Island C: wizard tower
    cyl("TowerC_Base", 1.0, 1.2, 0.5, stone_d, (-27, 15.25, -25), segs=10, smooth=True)
    cyl("TowerC", 0.55, 0.82, 3.8, stone, (-27, 17.3, -25), segs=10, smooth=True)
    torus("TowerC_Balcony", 0.9, 0.07, gold, (-27, 18.9, -25), major_seg=16, minor_seg=5, smooth=True)
    cone("TowerC_Roof", 1.0, 1.7, teal, (-27, 19.95, -25), segs=8, smooth=True)
    sphere("TowerC_Light", 0.24, 0.24, 0.24, bright, (-27, 18.6, -23.95), ico=True)
    box("TowerC_Window", (0.34, 0.5, 0.16), amber, (-26.68, 17.2, -24.32), rot=(0, 0.65, 0))
    for k in range(3):
        sphere(f"TowerC_Crystal{k}", 0.18, 0.26, 0.18, cyan, (-24.6 + k * 0.4, 15.45, -23.4 + k * 0.2), ico=True)

    # ------------------------------------------------------------ Island D & E & F details
    cyl("TreeD_Trunk", 0.13, 0.2, 1.5, wood, (20.2, 5.0, 8.6), rot=(0.1, 0, 0.2), segs=7, smooth=True)
    for i, (ox, oy, oz, r) in enumerate(((0, 1.2, 0, 0.85), (0.55, 0.85, 0.1, 0.62), (-0.5, 0.9, -0.1, 0.6))):
        sphere(f"TreeD_Leaf{i}", r, r * 0.72, r, leaf_m if i % 2 == 0 else leaf_m2, (20.2 + ox, 5.1 + oy, 8.6 + oz), segs=12, rings=8, smooth=True)
    for k in range(3):
        h = rng.uniform(0.9, 1.7)
        cone(f"IslandD_Crystal{k}", 0.22, h, cyan, (22.3 + k * 0.25, 4.6 + h / 2, 9.6), rot=(0.1 * k, 0, -0.15 * k), segs=5, smooth=True)
    # small ruin on E + flags
    for sx in (-1, 1):
        box(f"RuinE_Column{sx}", (0.4, 1.8, 0.4), stone, (24.5 + sx * 0.9, 12.7, -3.0), bevel=0.04, smooth=True)
    box("RuinE_Lintel", (2.4, 0.3, 0.5), stone_d, (24.5, 13.75, -3.0), bevel=0.04)
    torus("RuinE_Ring", 0.75, 0.08, gold, (24.5, 14.4, -3.0), rot=(PI / 2, 0.3, 0), major_seg=18, minor_seg=5, smooth=True)
    sphere("RuinE_Orb", 0.22, 0.22, 0.22, cyan, (24.5, 14.4, -3.0), ico=True)
    # F: broken arch
    for sx in (-1, 1):
        box(f"RuinF_Pillar{sx}", (0.45, 1.9, 0.45), stone, (-10 + sx * 0.9, 9.55, -19), rot=(0, 0, sx * -0.08), bevel=0.04, smooth=True)
    torus("RuinF_Arch", 0.9, 0.16, stone_d, (-10, 10.5, -19), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, arc=PI, smooth=True)

    # ------------------------------------------------------------ floating stairway from A to B
    for i in range(8):
        t = i / 7
        sx = -12.6 + t * 13.0
        sy = 3.9 + t * 2.4 + math.sin(t * PI) * 2.3
        sz = -9.6 - t * 8.4
        box(f"Sky_Stair{i}", (1.05, 0.22, 0.72), stone if i % 2 else stone_d, (sx, sy, sz), rot=(0.15, t * 0.5, math.sin(i * 1.3) * 0.08), bevel=0.05, smooth=True)
        sphere(f"Sky_StairGlyph{i}", 0.13, 0.07, 0.13, cyan if i % 2 else bright, (sx, sy + 0.16, sz), ico=True)
        if i in (1, 4, 6):
            box(f"Sky_StairPillar{i}", (0.42, 0.9, 0.42), stone_d, (sx + 0.3, sy + 0.5, sz - 0.1), bevel=0.04, smooth=True)

    # ------------------------------------------------------------ clouds
    cloud_specs = [(-12, -1.8, 9, 4.3), (11, -1.2, -12, 3.7), (-25, 5.5, 5, 5.0), (18, 8.5, -9, 4.1), (-2, 12.8, -35, 5.6), (30, 2.2, -4, 4.6), (-34, 18.5, -6, 5.4), (4, -3.2, 18, 3.9), (27, 19.5, 2, 4.3), (-19, 11, -27, 4.0), (12, 15, 2, 3.4)]
    for i, (cx, cy, cz, cr) in enumerate(cloud_specs):
        m = [cloud, cloud_l, cloud_p][i % 3]
        sphere(f"Cloud{i}_A", cr, cr * 0.32, cr * 0.75, m, (cx, cy, cz), segs=14, rings=8, smooth=True)
        sphere(f"Cloud{i}_B", cr * 0.65, cr * 0.26, cr * 0.55, m, (cx + cr * 0.55, cy + 0.18, cz - 0.2), segs=12, rings=8, smooth=True)
        sphere(f"Cloud{i}_C", cr * 0.55, cr * 0.22, cr * 0.5, m, (cx - cr * 0.5, cy - 0.1, cz + 0.3), segs=12, rings=8, smooth=True)
        sphere(f"Cloud{i}_D", cr * 0.42, cr * 0.2, cr * 0.42, m, (cx + 0.1, cy + 0.28, cz + 0.35), segs=10, rings=6, smooth=True)

    # ------------------------------------------------------------ the Moon Gate (armillary portal) at (30, 11.5, -26)
    gx, gy, gz = 30, 11.5, -26
    for sx in (-1, 1):
        box(f"Gate_Pylon{sx}", (2.3, 15.2, 2.5), rock_d, (gx + sx * 6.5, 7.6, gz - 0.5), bevel=0.12, smooth=True)
        box(f"Gate_PylonInner{sx}", (0.5, 12.6, 0.3), rock_l, (gx + sx * 5.3, 7.6, gz + 0.62))
        box(f"Gate_PylonGlyph{sx}", (0.32, 10.4, 0.2), teal, (gx + sx * 6.5, 8.2, gz + 0.82))
        box(f"Gate_PylonGlyphB{sx}", (0.14, 9.6, 0.22), cyan, (gx + sx * 6.5, 8.2, gz + 0.85))
        box(f"Gate_PylonCap{sx}", (2.9, 0.7, 3.1), gold, (gx + sx * 6.5, 15.5, gz - 0.5), bevel=0.1, smooth=True)
        cone(f"Gate_PylonSpire{sx}", 0.55, 1.9, gold, (gx + sx * 6.5, 16.8, gz - 0.5), segs=6, smooth=True)
        sphere(f"Gate_PylonStar{sx}", 0.3, 0.3, 0.3, bright, (gx + sx * 6.5, 17.95, gz - 0.5), ico=True)
        # hanging banners
        box(f"Gate_Banner{sx}", (0.5, 3.0, 0.08), teal, (gx + sx * 4.9, 12.6, gz + 0.1), bevel=0.03, smooth=True)
        star(f"Gate_BannerStar{sx}", 4, 0.2, 0.075, 0.1, bright, (gx + sx * 4.9, 13.1, gz + 0.15))
    box("Gate_Lintel", (15.8, 1.6, 2.7), rock_d, (gx, 15.8, gz - 0.5), bevel=0.12, smooth=True)
    box("Gate_LintelTrim", (15.9, 0.36, 0.25), gold, (gx, 15.05, gz + 0.86))
    star("Gate_LintelStar", 8, 0.62, 0.24, 0.22, bright, (gx, 15.8, gz + 0.9))
    torus("Gate_HaloOuter", 6.55, 0.07, bright, (gx, gy, gz + 0.5), rot=(PI / 2, 0, 0), major_seg=44, minor_seg=5, smooth=True)
    torus("Gate_RingOuter", 5.6, 0.22, gold, (gx, gy, gz + 0.4), rot=(PI / 2, 0, 0), major_seg=38, minor_seg=7, smooth=True)
    torus("Gate_RingMid", 4.5, 0.16, teal, (gx, gy, gz + 0.2), rot=(PI / 2, 0.35, 0), major_seg=34, minor_seg=6, smooth=True)
    torus("Gate_RingInner", 3.4, 0.12, gold, (gx, gy, gz), rot=(PI / 2 + 0.5, -0.3, 0.4), major_seg=28, minor_seg=6, smooth=True)
    for i in range(12):
        a = i * math.tau / 12
        star(f"Gate_Rune{i}", 4, 0.19, 0.075, 0.09, cyan if i % 2 == 0 else bright, (gx + math.sin(a) * 5.6, gy + math.cos(a) * 5.6, gz + 0.55), rot=(0, 0, a))
    sphere("Gate_OrbOuter", 1.65, 1.65, 0.55, cyan, (gx, gy, gz - 0.75), ico=True)
    sphere("Gate_Orb", 1.3, 1.3, 0.55, bright, (gx, gy, gz - 0.55), segs=18, rings=12, smooth=True)
    star("Gate_OrbStar", 6, 1.9, 0.55, 0.14, gold, (gx, gy, gz - 0.7), rot=(0, 0, 0.3))
    # floating debris, crystals & tiny satellites
    for i in range(14):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(6, 20)
        fx, fy, fz = math.sin(a) * r, rng.uniform(1, 16), math.cos(a) * r - 4
        if i % 4 == 0:
            for k in range(2):
                h = rng.uniform(0.8, 1.5)
                cone(f"Sky_Crystal{i}_{k}", 0.2, h, cyan, (fx + k * 0.25, fy, fz), rot=(0.2 * k, 0, -0.15 * k), segs=5, smooth=True)
        else:
            sphere(f"FloatRock{i}", rng.uniform(0.3, 0.85), rng.uniform(0.25, 0.6), rng.uniform(0.3, 0.85), rock if i % 2 else rock_l, (fx, fy, fz), segs=9, rings=6, smooth=True)
    # hanging lanterns between islands
    for i, (lx, ly, lz) in enumerate(((-14.5, 1.8, -8.2), (-9.5, 3.6, -11.6), (0.5, 7.6, -16.5), (11.2, 7.2, -17.5), (15.5, 10.4, -12.0), (-22.5, 11.5, -16.5))):
        cyl(f"Sky_LanternChain{i}", 0.014, 0.014, 1.5, gold, (lx, ly + 0.85, lz), segs=4)
        sphere(f"Sky_Lantern{i}", 0.16, 0.2, 0.16, amber, (lx, ly, lz), segs=12, rings=8, smooth=True)
        torus(f"Sky_LanternCage{i}", 0.18, 0.028, gold, (lx, ly, lz), major_seg=12, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ Island G: lunar observatory
    cream = mat("asc_cream", "#f1e5ca", rough=0.82)
    moonstone = mat("asc_moonstone", "#f3e6c4", rough=0.7, emit="#f3e6c4", emit_strength=0.7)
    slate = mat("asc_slate", "#3a4266", rough=0.82)
    oxblood = mat("asc_ox", "#822d34", rough=0.76)
    island("IslandG", -12, 21.5, -44, 4.2, 7.0)
    gx_, gy_, gz_ = -12.0, 21.5, -44.0
    cyl("Observatory_Drum", 1.95, 2.15, 2.2, slate, (gx_, gy_ + 1.1, gz_), segs=14, smooth=True)
    torus("Observatory_Band", 2.02, 0.1, gold, (gx_, gy_ + 1.15, gz_), major_seg=24, minor_seg=6, smooth=True)
    sphere("Observatory_Dome", 2.1, 1.65, 2.1, teal, (gx_, gy_ + 2.7, gz_), segs=18, rings=12, smooth=True)
    torus("Observatory_DomeRib", 2.08, 0.08, gold, (gx_, gy_ + 2.55, gz_), major_seg=26, minor_seg=5, smooth=True)
    box("Observatory_Slit", (0.52, 2.5, 1.9), rock_d, (gx_, gy_ + 3.05, gz_), rot=(0.12, 0.3, 0), bevel=0.05, smooth=True)
    cyl("Observatory_Scope", 0.17, 0.24, 2.9, gold, (gx_ - 0.35, gy_ + 4.15, gz_ + 0.25), rot=(0.85, 0.35, -0.65), segs=10, smooth=True)
    torus("Observatory_ScopeRing", 0.25, 0.05, bright, (gx_ - 1.35, gy_ + 5.12, gz_ + 0.9), rot=(0.85, 0.35, -0.65), major_seg=16, minor_seg=5, smooth=True)
    sphere("Observatory_Finial", 0.22, 0.26, 0.22, gold, (gx_, gy_ + 4.52, gz_), ico=True)
    star("Observatory_FinialStar", 4, 0.32, 0.12, 0.08, bright, (gx_, gy_ + 4.85, gz_))
    box("Observatory_Annex", (2.4, 1.55, 2.0), stone, (gx_ - 2.35, gy_ + 0.78, gz_ - 0.7), rot=(0, 0.28, 0), bevel=0.06, smooth=True)
    box("Observatory_AnnexRoof", (2.7, 0.2, 2.3), oxblood, (gx_ - 2.35, gy_ + 1.62, gz_ - 0.7), rot=(0, 0.28, 0.08), bevel=0.04, smooth=True)
    box("Observatory_Window", (0.7, 0.58, 0.12), amber, (gx_ - 2.35, gy_ + 0.88, gz_ + 0.32), rot=(0, 0.28, 0))
    sphere("Observatory_DoorLamp", 0.16, 0.2, 0.16, amber, (gx_ - 1.35, gy_ + 1.2, gz_ + 0.35), ico=True)
    for k in range(3):
        a = k * 2.1 + 0.5
        cone(f"Observatory_Crystal{k}", 0.2, 1.4 + k * 0.25, cyan if k % 2 == 0 else bright, (gx_ + math.sin(a) * 3.0, gy_ + 0.7, gz_ + math.cos(a) * 2.6), rot=(0.15 * k, 0, -0.18 * k), segs=5, smooth=True)

    # ------------------------------------------------------------ floating aqueduct between Island F and Island B
    p1_ = (-7.6, 9.0, -19.8)
    p2_ = (0.4, 9.9, -22.0)
    mid_ = ((p1_[0] + p2_[0]) * 0.5, (p1_[1] + p2_[1]) * 0.5, (p1_[2] + p2_[2]) * 0.5)
    bridge_len = math.dist(p1_, p2_)
    bridge_yaw = math.atan2(p2_[0] - p1_[0], p2_[2] - p1_[2])
    bridge = empty("Sky_BridgeRoot", mid_, rot=(0, bridge_yaw, 0))
    for k, dz_ in enumerate((-2.55, 0.0, 2.55)):
        ry_ = (k - 1) * 0.12
        box(f"Sky_BridgeDeck{k}", (1.45, 0.2, 2.05), stone if k != 1 else stone_d, (0, 0, dz_), rot=(0.05 * (k - 1), ry_, 0), bevel=0.05, smooth=True, parent=bridge)
        for sx in (-1, 1):
            box(f"Sky_BridgeRail{k}_{sx}", (0.12, 0.16, 1.95), gold if k == 1 else stone_d, (sx * 0.63, 0.28, dz_), parent=bridge, bevel=0.02)
            box(f"Sky_BridgePost{k}_{sx}", (0.16, 0.4, 0.16), stone_d, (sx * 0.63, 0.12, dz_ + 0.9), parent=bridge, bevel=0.03)
    torus("Sky_BridgeArch", 1.45, 0.18, stone_d, (0, -1.55, 0), rot=(0, PI / 2, 0), major_seg=18, minor_seg=6, arc=PI, smooth=True, parent=bridge)
    for sz in (-1.45, 1.45):
        box(f"Sky_BridgePier{sz}", (0.95, 1.6, 0.55), stone, (0, -2.35, sz), parent=bridge, bevel=0.05, smooth=True)
    for i_, (lx_, lz_) in enumerate(((-0.55, -2.55), (0.55, 2.55))):
        box(f"Sky_BridgeChain{i_}", (0.035, 0.75, 0.035), gold, (lx_, -0.45, lz_), parent=bridge)
        sphere(f"Sky_BridgeLantern{i_}", 0.16, 0.2, 0.16, amber, (lx_, -0.92, lz_), parent=bridge, segs=12, rings=8, smooth=True)
        torus(f"Sky_BridgeCage{i_}", 0.18, 0.028, gold, (lx_, -0.92, lz_), parent=bridge, major_seg=12, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ celestial rings around the full moon at (33, 20, -52)
    torus("Sky_MoonRingOuter", 9.3, 0.22, gold, (33, 20, -52), rot=(0.9, 0.25, 0.38), major_seg=40, minor_seg=6, smooth=True)
    torus("Sky_MoonRingInner", 10.9, 0.12, teal, (33, 20, -52), rot=(0.3, 1.05, 0.22), major_seg=44, minor_seg=5, smooth=True)
    for k in range(6):
        a = k * math.tau / 6 + 0.3
        star(f"Sky_MoonCrown{k}", 4, 0.32, 0.12, 0.08, bright if k % 2 == 0 else cyan, (33 + math.cos(a) * 9.3, 20 + math.sin(a) * 9.3, -51.6), rot=(0, 0, a))

    # ------------------------------------------------------------ constellation of the Chariot
    const_pts = [(-12, 23.5, -41), (-8, 25.2, -41), (-3.5, 24.8, -41), (1.0, 23.4, -41), (5.2, 22.2, -41), (8.4, 24.0, -41), (11.5, 26.0, -41)]
    for i in range(len(const_pts) - 1):
        rod(f"Sky_ConstLine{i}", const_pts[i], const_pts[i + 1], 0.085, gold)
    for i, (cx_, cy_, cz_) in enumerate(const_pts):
        r_ = 0.4 if i in (1, 5) else 0.3
        sphere(f"Sky_ConstStar{i}", r_, r_, r_, bright if i % 2 == 0 else cyan, (cx_, cy_, cz_), segs=12, rings=8, smooth=True)

    # ------------------------------------------------------------ small floating islets
    def tiny_islet(name, x, y, z, r, thick, kind):
        cyl(f"{name}_Body", r, r * 0.16, thick, rock_d if kind != "crystal" else rock, (x, y - thick / 2, z), segs=10)
        sphere(f"{name}_Cap", r * 1.03, 0.2, r * 0.96, moss, (x, y + 0.02, z), segs=12, rings=8, smooth=True)
        for k in range(2):
            a = k * 2.4 + x * 0.1
            sphere(f"{name}_Rock{k}", r * 0.3, r * 0.22, r * 0.28, rock_l if k else rock, (x + math.sin(a) * r * 0.55, y - thick * 0.35, z + math.cos(a) * r * 0.55), segs=9, rings=6, smooth=True)
        if kind == "tree":
            cyl(f"{name}_Trunk", 0.08, 0.13, 1.5, wood, (x, y + 0.78, z), segs=7, smooth=True)
            sphere(f"{name}_Leaf0", 0.72, 0.52, 0.72, leaf_m, (x, y + 1.72, z), segs=11, rings=8, smooth=True)
            sphere(f"{name}_Leaf1", 0.5, 0.38, 0.5, leaf_m2, (x + 0.42, y + 1.42, z - 0.12), segs=10, rings=7, smooth=True)
            cone(f"{name}_Crystal", 0.17, 0.9, cyan, (x - 0.65, y + 0.48, z + 0.35), rot=(0.15, 0, 0.2), segs=5, smooth=True)
        elif kind == "lantern":
            cyl(f"{name}_Post", 0.055, 0.085, 2.4, wood, (x, y + 1.2, z), segs=7, smooth=True)
            box(f"{name}_Arm", (0.85, 0.065, 0.065), gold, (x + 0.36, y + 2.26, z), bevel=0.02)
            sphere(f"{name}_Lantern", 0.18, 0.23, 0.18, amber, (x + 0.72, y + 1.98, z), segs=12, rings=8, smooth=True)
            torus(f"{name}_LanternCage", 0.2, 0.03, gold, (x + 0.72, y + 1.98, z), major_seg=14, minor_seg=5, smooth=True)
        elif kind == "ruin":
            for sx in (-1, 1):
                box(f"{name}_Column{sx}", (0.32, 1.55 + sx * 0.15, 0.32), stone, (x + sx * 0.72, y + 0.82, z), bevel=0.04, smooth=True)
            box(f"{name}_Lintel", (1.95, 0.26, 0.42), stone_d, (x, y + 1.76, z), rot=(0, 0, 0.06), bevel=0.04)
            torus(f"{name}_Ring", 0.55, 0.06, gold, (x, y + 2.45, z), rot=(PI / 2, 0.4, 0), major_seg=16, minor_seg=5, smooth=True)
            sphere(f"{name}_Orb", 0.16, 0.16, 0.16, cyan, (x, y + 2.45, z), ico=True)
        else:
            for k in range(3):
                h_ = 1.0 + k * 0.45
                cone(f"{name}_Crystal{k}", 0.2, h_, cyan if k % 2 == 0 else bright, (x + (k - 1) * 0.32, y + h_ * 0.45, z + (k % 2) * 0.22), rot=(0.12 * k, 0.2 * k, -0.16 * k), segs=5, smooth=True)

    tiny_islet("Sky_IsletA", -31, 8.5, -3.5, 1.7, 2.8, "tree")
    tiny_islet("Sky_IsletB", 29, 15.5, -13, 1.9, 3.0, "lantern")
    tiny_islet("Sky_IsletC", -23, 26.5, -32, 1.5, 2.6, "crystal")
    tiny_islet("Sky_IsletD", 16, 19.5, -40, 1.4, 2.4, "ruin")

    # ---- sculpt pass: cumulus clouds, leafy crowns, layered pines
    for i, (cx, cy, cz, cr) in enumerate(cloud_specs):
        for k in range(9):
            a = k * 2.4 + i
            far = 0.25 + 0.55 * ((k * 0.37 + i * 0.21) % 1)
            q = cr * (0.34 - 0.16 * far)
            sphere(f"Cloud{i}_P{k}", q, q * 0.8, q, cloud, (cx + math.cos(a) * cr * far, cy + cr * 0.2 * (1 - far * 0.6), cz + math.sin(a) * cr * far * 0.7))
        fuse(f"Cloud{i}_Mass", rf"^Cloud{i}_[A-D]$|^Cloud{i}_P\d$", voxel=cr * 0.055, smooth=3, tris=1500, material=[cloud, cloud_l, cloud_p][i % 3])
    foliate(r"^Tree[AD]_Leaf\d$", 34, 0.17)
    drop(r"^PineB(Top)?\d$")
    for i, (px, pz, ps) in enumerate(((2.6, -20.2, 1.1), (3.7, -25.6, 1.0), (9.4, -24.4, 1.15), (8.6, -20.6, 0.9), (5.4, -27.2, 1.0))):
        for k in range(5):
            r = (1.0 - k * 0.17) * ps
            y = 10.4 + k * 0.78 * ps
            rows = [[(px + math.sin(j * PI / 9) * r * f * (1 if j % 2 else 0.8), y + dy * ps - (0.12 if j % 2 else 0) * f, pz + math.cos(j * PI / 9) * r * f * (1 if j % 2 else 0.8)) for j in range(19)]
                    for f, dy in ((0.04, 1.15), (0.5, 0.5), (1.0, 0.0))]
            sheet(f"PineB{i}_Tier{k}", rows, leaf_m if k % 2 else leaf_m2, 0.05)

    export_glb("scene_ascent.glb", OUT)


# =============================================================================
# ARCHIVE
# =============================================================================
def build_archive():
    reset()
    rng = random.Random(303)
    regolith = mat("arc_regolith", "#8b92ac", rough=0.9)
    regolith_l = mat("arc_regolithl", "#a7adc4", rough=0.88)
    regolith_d = mat("arc_regolithd", "#646c88", rough=0.9)
    regolith_dd = mat("arc_regolithdd", "#444c6a", rough=0.9)
    slate = mat("arc_slate", "#30385a", rough=0.82)
    slate_l = mat("arc_slatel", "#455078", rough=0.8)
    gold = mat("arc_gold", "#e0ab46", rough=0.32, metal=0.68, emit="#e0ab46", emit_strength=0.22)
    bright = mat("arc_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.7)
    cyan = mat("arc_cyan", "#8fe8ff", emit="#8fe8ff", emit_strength=1.55)
    cyan_s = mat("arc_cyans", "#4f9fc4", emit="#5fc6e6", emit_strength=0.9)
    wood = mat("arc_wood", "#4d3828", rough=0.82)
    wood_l = mat("arc_woodl", "#73563a", rough=0.82)
    cream = mat("arc_cream", "#f1e5ca", rough=0.84)
    oxblood = mat("arc_ox", "#8a2f34", rough=0.78)
    teal = mat("arc_teal", "#2f7d80", rough=0.72)
    iron = mat("arc_iron", "#2b3044", rough=0.55, metal=0.45)
    amber = mat("arc_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.8)
    ink = mat("arc_ink", "#221c2c", rough=0.85)
    palette = [cream, teal, gold, oxblood, slate, regolith_d, wood_l, regolith_l]

    # ------------------------------------------------------------ crater floor (top at y=0)
    cyl("Archive_Floor", 42, 40, 1.4, regolith, (0, -0.7, 0), segs=48, smooth=True)
    # outer ring of alternating wedge slabs
    for i in range(36):
        a = i * math.tau / 36
        m = regolith_d if i % 2 == 0 else slate
        box(f"Archive_RingTile{i}", (2.6, 0.05, 6.4), m, (math.sin(a) * 28.2, 0.025, math.cos(a) * 28.2), rot=(0, a, 0))
    for i in range(26):
        a = i * math.tau / 26 + 0.1
        m = slate_l if i % 2 == 0 else cream
        box(f"Archive_PlazaTile{i}", (1.7, 0.045, 4.4), m, (math.sin(a) * 11.6, 0.022, math.cos(a) * 11.6), rot=(0, a, 0))
    # inlaid rings
    torus("Archive_Inlay0", 14.2, 0.16, gold, (0, 0.04, 0), major_seg=60, minor_seg=5, smooth=True)
    torus("Archive_Inlay1", 8.6, 0.14, teal, (0, 0.04, 0), major_seg=46, minor_seg=5, smooth=True)
    torus("Archive_Inlay2", 17, 0.12, regolith_dd, (0, 0.04, 0), major_seg=64, minor_seg=5, smooth=True)
    torus("Archive_Inlay3", 24.4, 0.16, gold, (0, 0.04, 0), major_seg=72, minor_seg=5, smooth=True)
    # central compass rose
    for i in range(8):
        a = i * math.tau / 8
        leaf(f"Archive_CompassRay{i}", 4.6 if i % 2 == 0 else 2.8, 0.6 if i % 2 == 0 else 0.42, 0.05, bright if i % 2 == 0 else gold, (math.sin(a) * 2.2, 0.05, math.cos(a) * 2.2 + 0.6), rot=(-PI / 2, 0, a))
    torus("Archive_CompassInner", 2.2, 0.1, gold, (0, 0.07, 0.6), major_seg=32, minor_seg=5, smooth=True)
    sphere("Archive_CompassCore", 0.55, 0.08, 0.55, cyan, (0, 0.06, 0.6), ico=True)
    # small craters on the floor
    for i, (cx, cz, cr) in enumerate(((-7.5, 10.5, 2.0), (13, 8, 1.6), (-14, -3, 1.4), (8, 14, 1.2))):
        torus(f"Archive_Crater{i}", cr, 0.18, regolith_d, (cx, 0.045, cz), major_seg=24, minor_seg=5, smooth=True)
        sphere(f"Archive_CraterHole{i}", cr * 0.88, 0.04, cr * 0.88, regolith_dd, (cx, -0.02, cz), ico=True)

    # ------------------------------------------------------------ crater rim cliffs (two layers)
    for i in range(26):
        a = i * math.tau / 26 + rng.uniform(-0.05, 0.05)
        r = 40.5 + rng.uniform(-2.5, 3.0)
        h = rng.uniform(5, 12)
        w = rng.uniform(3.2, 5.5)
        m = regolith_d if i % 3 else regolith_dd
        sphere(f"Archive_Rim{i}", w, h, w * 0.8, m, (math.sin(a) * r, h * 0.35, math.cos(a) * r), rot=(rng.uniform(-0.15, 0.15), rng.uniform(0, 3), rng.uniform(-0.12, 0.12)), ico=True)
    for i in range(12):
        a = i * math.tau / 12 + 0.3
        r = 49
        h = rng.uniform(11, 18)
        cone(f"Archive_Peak{i}", rng.uniform(5, 8), h, regolith_dd, (math.sin(a) * r, h / 2 - 1, math.cos(a) * r), segs=6)

    # ------------------------------------------------------------ central gate: SCAFFALE 34 (at z = -11)
    box("Gate34_Back", (8.4, 10.6, 0.4), slate, (0, 5.3, -12.4))
    box("Gate34_BackGlow", (4.6, 8.6, 0.16), slate_l, (0, 5.1, -12.15))
    for sx in (-1, 1):
        box(f"Gate34_Pillar{sx}", (2.5, 11.4, 2.2), regolith_d, (sx * 4.3, 5.7, -11.0), bevel=0.12, smooth=True)
        box(f"Gate34_PillarBase{sx}", (3.1, 1.1, 2.8), slate, (sx * 4.3, 0.55, -11.0), bevel=0.1, smooth=True)
        box(f"Gate34_PillarCap{sx}", (3.1, 0.8, 2.8), slate, (sx * 4.3, 11.6, -11.0), bevel=0.08)
        box(f"Gate34_PillarGlyphCol{sx}", (0.55, 9.0, 0.2), teal, (sx * 4.3, 5.8, -9.84))
        box(f"Gate34_GoldTrim{sx}", (0.3, 9.2, 0.22), gold, (sx * 3.0, 5.6, -9.85))
        for k in range(4):
            box(f"Gate34_Glow{sx}_{k}", (0.45, 0.13, 0.2), cyan, (sx * 4.3, 2.0 + k * 2.0, -9.72))
        # steps in front of the portal
        for k in range(3):
            box(f"Gate34_Step{sx}_{k}", (3.4 + k * 0.4, 0.14 + k * 0.12, 1.0 + k * 0.4), regolith_d if k % 2 else slate, (sx * 4.3, 0.07 + k * 0.06, -9.7 + k * 0.22))
        # side braziers
        cyl(f"Gate34_BrazierPost{sx}", 0.07, 0.1, 2.6, iron, (sx * 6.4, 1.3, -9.0), segs=8, smooth=True)
        cone(f"Gate34_Brazier{sx}", 0.34, 0.34, gold, (sx * 6.4, 2.75, -9.0), segs=8, smooth=True)
        sphere(f"Gate34_BrazierFlame{sx}", 0.20, 0.3, 0.20, amber, (sx * 6.4, 3.08, -9.0), ico=True)
    box("Gate34_Lintel", (11.6, 1.5, 2.6), regolith_d, (0, 11.9, -11.0), bevel=0.1, smooth=True)
    box("Gate34_LintelGold", (12.0, 0.28, 0.3), gold, (0, 11.25, -9.7))
    torus("Gate34_Arch", 4.2, 0.42, slate, (0, 11.2, -10.6), rot=(PI / 2, 0, 0), major_seg=28, minor_seg=6, arc=PI, smooth=True)
    star("Gate34_ArchStar", 8, 0.7, 0.28, 0.26, bright, (0, 15.75, -10.62))
    # hanging sign
    box("Gate34_Sign", (4.8, 1.35, 0.22), cream, (0, 8.7, -9.55), bevel=0.06, smooth=True)
    box("Gate34_SignFrame", (5.0, 1.55, 0.12), gold, (0, 8.7, -9.66), bevel=0.04)
    for i in range(3):
        box(f"Gate34_SignInk{i}", (3.3 - i * 0.7, 0.11, 0.04), ink, (0, 9.05 - i * 0.34, -9.42))
    for sx in (-1, 1):
        cyl(f"Gate34_SignChain{sx}", 0.035, 0.035, 1.0, gold, (sx * 1.9, 9.85, -9.6), segs=5, smooth=True)

    # ------------------------------------------------------------ shelf towers around the plaza
    def tower(name, x, z, w, h, d, ry, banner=None):
        box(f"{name}_Frame", (w, h, d), wood, (x, h / 2, z), rot=(0, ry, 0), bevel=0.05)
        box(f"{name}_Back", (w * 0.86, h * 0.94, 0.12), wood_l, (x, h / 2, z), rot=(0, ry, 0))
        box(f"{name}_Crown", (w + 0.35, 0.38, d + 0.3), slate, (x, h + 0.16, z), rot=(0, ry, 0), bevel=0.06, smooth=True)
        box(f"{name}_Cornice", (w + 0.55, 0.14, d + 0.5), gold, (x, h + 0.4, z), rot=(0, ry, 0), bevel=0.03)
        star(f"{name}_CrestStar", 6, 0.28, 0.11, 0.13, bright, (x, h + 0.8, z), rot=(0, ry, 0))
        rows = int(h / 1.05)
        for r in range(rows):
            ry0 = 0.45 + r * (h - 0.5) / rows
            box(f"{name}_Shelf{r}", (w - 0.15, 0.12, d - 0.05), wood_l, (x, ry0, z), rot=(0, ry, 0), bevel=0.03)
            for k in range(3):
                ox = (k - 1) * (w * 0.27) + rng.uniform(-0.1, 0.1)
                m = palette[(r * 3 + k + int(abs(x))) % len(palette)]
                if rng.random() < 0.12:
                    m = amber
                hh = rng.uniform(0.35, 0.65)
                px = x + ox * math.cos(ry)
                pz = z - ox * math.sin(ry)
                if (r + k) % 3 == 0:
                    sphere(f"{name}_Obj{r}_{k}", 0.22, 0.24, 0.22, m, (px, ry0 + 0.3, pz), segs=10, rings=7, smooth=True)
                elif (r + k) % 3 == 1:
                    cyl(f"{name}_Obj{r}_{k}", 0.12, 0.17, hh, m, (px, ry0 + hh / 2 + 0.05, pz), segs=9, smooth=True)
                else:
                    box(f"{name}_Obj{r}_{k}", (0.42, hh, 0.4), m, (px, ry0 + hh / 2 + 0.05, pz), rot=(0, ry + rng.uniform(-0.3, 0.3), 0), bevel=0.035, smooth=True)
        box(f"{name}_Tag", (0.55, 0.24, 0.06), cream, (x, h - 0.5, z + (d / 2 + 0.05) * math.cos(ry)), rot=(0, ry, 0), bevel=0.02)
        if banner:
            box(f"{name}_Banner", (0.5, 2.4, 0.07), banner, (x - (w * 0.35) * math.cos(ry), h * 0.55, z + (w * 0.35) * math.sin(ry) + 0.1), rot=(0, ry, 0), bevel=0.025, smooth=True)
            box(f"{name}_BannerTrim", (0.54, 0.16, 0.08), gold, (x - (w * 0.35) * math.cos(ry), h * 0.55 + 1.2, z + (w * 0.35) * math.sin(ry) + 0.1), rot=(0, ry, 0))

    tower("TowerA", -15.5, -16.5, 3.2, 10.5, 1.5, 0.4, teal)
    tower("TowerB", 16.0, -17.0, 3.4, 12.0, 1.6, -0.35, oxblood)
    tower("TowerC", -24.0, -3.5, 2.8, 8.4, 1.4, 1.1)
    tower("TowerD", 23.5, -5.0, 3.0, 9.6, 1.5, -1.0, teal)
    tower("TowerE", -7.5, -26.0, 3.6, 14.0, 1.7, 0.15)
    tower("TowerF", 8.0, -27.0, 3.2, 13.0, 1.6, -0.2, oxblood)
    tower("TowerG", 0.5, -33.0, 4.2, 17.0, 2.0, 0.0)
    tower("TowerH", -30.0, -17.0, 2.8, 9.0, 1.4, 0.8)
    tower("TowerI", 31.0, -18.0, 2.8, 10.0, 1.4, -0.7)
    tower("TowerJ", -20.5, 11.5, 2.6, 8.2, 1.3, 1.35, teal)
    tower("TowerK", 25.5, 8.5, 2.6, 9.4, 1.3, -1.15)
    tower("TowerL", -12.0, -31.0, 3.0, 12.5, 1.5, 0.35, oxblood)
    tower("TowerM", 13.5, -32.0, 3.2, 14.0, 1.5, -0.25)
    tower("TowerN", -34.0, 2.0, 2.5, 9.0, 1.25, 1.2)
    tower("TowerO", 34.5, -1.0, 2.5, 9.8, 1.25, -1.0, teal)

    # ------------------------------------------------------------ giant lunar sundial / moon-clock at (13.5, 0, 6)
    cx, cz = 13.5, 6.0
    cyl("Sundial_Base", 3.3, 3.7, 0.45, slate, (cx, 0.22, cz), segs=24, smooth=True)
    torus("Sundial_BaseRing", 3.35, 0.09, gold, (cx, 0.46, cz), major_seg=28, minor_seg=6, smooth=True)
    cyl("Sundial_Disc", 2.85, 2.85, 0.18, regolith_d, (cx, 0.55, cz), rot=(0.22, 0, 0), segs=28, smooth=True)
    torus("Sundial_Ring", 2.85, 0.13, gold, (cx, 0.56, cz), rot=(0.22, 0, 0), major_seg=32, minor_seg=6, smooth=True)
    for i in range(12):
        a = i * math.tau / 12
        box(f"Sundial_Mark{i}", (0.12, 0.06, 0.62), cream, (cx + math.sin(a) * 2.15, 0.68 + math.cos(a) * 2.15 * 0.22, cz + math.cos(a) * 2.15), rot=(0, a, 0))
        if i % 3 == 0:
            star(f"Sundial_Star{i}", 4, 0.2, 0.07, 0.05, bright, (cx + math.sin(a) * 2.55, 0.58 + math.cos(a) * 2.55 * 0.22, cz + math.cos(a) * 2.55), rot=(-PI / 2 + 0.22, a, 0))
    box("Sundial_Gnomon", (0.18, 2.55, 0.82), gold, (cx, 1.7, cz), rot=(0.3, 0, 0), bevel=0.04, smooth=True)
    sphere("Sundial_Orb", 0.36, 0.36, 0.36, bright, (cx, 3.0, cz - 0.45), segs=14, rings=10, smooth=True)
    torus("Sundial_Halo", 0.55, 0.045, gold, (cx, 3.0, cz - 0.45), rot=(PI / 2, 0, 0.2), major_seg=20, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ grand armillary on the west side at (-16, 0, 5)
    ax, az = -16.5, 5.0
    cyl("Armillary_Base", 1.35, 1.75, 0.7, slate, (ax, 0.35, az), segs=16, smooth=True)
    torus("Armillary_BaseRing", 1.4, 0.08, gold, (ax, 0.74, az), major_seg=22, minor_seg=5, smooth=True)
    cyl("Armillary_Pillar", 0.24, 0.36, 1.5, slate_l, (ax, 1.45, az), segs=10, smooth=True)
    for i, (R, minor, rr, col) in enumerate(((2.3, 0.09, (0.9, 0.3, 0.4), gold), (1.8, 0.075, (0.3, 1.1, 0.2), teal), (1.3, 0.065, (0.5, 0.4, 1.3), bright))):
        torus(f"Armillary_Ring{i}", R, minor, col, (ax, 3.6, az), rot=rr, major_seg=30, minor_seg=5, smooth=True)
    sphere("Armillary_Orb", 0.62, 0.62, 0.62, bright, (ax, 3.6, az), segs=16, rings=10, smooth=True)
    for i in range(4):
        a = i * math.tau / 4 + 0.4
        star(f"Armillary_Rune{i}", 4, 0.14, 0.05, 0.05, cyan, (ax + math.sin(a) * 0.95, 1.9 + i * 0.55, az + math.cos(a) * 0.4), rot=(0, a, 0))

    # ------------------------------------------------------------ crystals & lanterns
    crystal_pos = [(-19, 12), (-21, 13.5), (-18, 14), (20, 14), (22, 12.5), (18.5, 16), (-28, -22), (27, -24), (-24, 17.5), (26, 19)]
    for i, (px, pz) in enumerate(crystal_pos):
        for k in range(4):
            h = rng.uniform(1.0, 3.0)
            cone(f"Archive_Crystal{i}_{k}", 0.25, h, cyan if k % 2 == 0 else cyan_s, (px + rng.uniform(-0.75, 0.75), h / 2, pz + rng.uniform(-0.6, 0.6)), rot=(rng.uniform(-0.25, 0.25), rng.uniform(0, 3), rng.uniform(-0.25, 0.25)), segs=6, smooth=True)
    lamp_pos = [(-11.5, 4.5), (11.8, 5.5), (-10, -5), (10.5, -6), (-22, 8), (22, 4), (-16, -10), (16, -11), (-17.6, 13.2), (6.5, 13.0)]
    for i, (px, pz) in enumerate(lamp_pos):
        cyl(f"Archive_LampPost{i}", 0.07, 0.12, 4.2, iron, (px, 2.1, pz), segs=8, smooth=True)
        cone(f"Archive_LampBase{i}", 0.2, 0.22, gold, (px, 0.11, pz), segs=8, smooth=True)
        box(f"Archive_LampArm{i}", (1.0, 0.075, 0.075), gold, (px + 0.4, 4.2, pz), bevel=0.02)
        torus(f"Archive_LampScroll{i}", 0.16, 0.028, gold, (px + 0.3, 3.98, pz), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
        sphere(f"Archive_LampCore{i}", 0.24, 0.3, 0.24, amber, (px + 0.85, 3.9, pz), segs=12, rings=8, smooth=True)
        for k in range(4):
            a = k * PI / 2 + 0.4
            box(f"Archive_LampBar{i}_{k}", (0.02, 0.36, 0.02), gold, (px + 0.85 + math.sin(a) * 0.24, 3.9, pz + math.cos(a) * 0.24))
        cone(f"Archive_LampRoof{i}", 0.28, 0.2, gold, (px + 0.85, 4.26, pz), segs=8, smooth=True)

    # ------------------------------------------------------------ crates, books, scrolls & floating items
    for i in range(14):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(6.5, 20)
        px, pz = math.sin(a) * r, math.cos(a) * r * 0.8 - 1.5
        if abs(px) < 6.5 and pz > -3.5 and pz < 9:
            continue
        m = rng.choice([wood_l, oxblood, teal, cream, gold])
        box(f"Archive_Crate{i}", (rng.uniform(0.55, 0.95), rng.uniform(0.45, 0.85), rng.uniform(0.5, 0.85)), m, (px, 0.32, pz), rot=(0, rng.uniform(0, 3), 0), bevel=0.05, smooth=True)
        if i % 3 == 0:
            box(f"Archive_CrateBand{i}", (0.98, 0.08, 0.9), gold, (px, 0.4, pz), rot=(0, 0.3, 0))
    floating_specs = [(-11, 3.2, -9, 0.3), (11.5, 4.2, -7.5, -0.25), (-9.5, 5.4, -12, 0.15), (10, 2.3, 1.5, -0.4), (-14, 6.4, -3, 0.5), (16.5, 6.8, -2.5, -0.35), (-2.3, 7.8, -13.5, 0.2), (3.2, 8.6, -14.5, -0.2)]
    for i, (px, py, pz, ry) in enumerate(floating_specs):
        box(f"Archive_FloatPlank{i}", (2.8, 0.12, 0.95), wood_l, (px, py, pz), rot=(0, ry, 0), bevel=0.04, smooth=True)
        for k in range(3):
            box(f"Archive_FloatBook{i}_{k}", (0.42, 0.3 + k * 0.05, 0.34), palette[(i + k) % len(palette)], (px + (k - 1) * 0.66, py + 0.28 + k * 0.03, pz), rot=(0, ry, 0), bevel=0.04, smooth=True)
        sphere(f"Archive_FloatOrb{i}", 0.2, 0.2, 0.2, bright if i % 2 == 0 else cyan, (px + 1.1, py + 0.28, pz), segs=12, rings=8, smooth=True)
        torus(f"Archive_FloatOrbRing{i}", 0.3, 0.03, gold, (px + 1.1, py + 0.28, pz), rot=(1.0, 0.4, 0.3), major_seg=16, minor_seg=5, smooth=True)
    # hanging tag lines / strings across towers
    for i, (x1, y1, x2, y2, z) in enumerate(((-12, 8.2, -4, 9.6, -12), (4, 9.8, 12, 8.6, -12), (-6, 12, 5, 12.6, -18))):
        for k in range(7):
            t = k / 6
            sx_ = x1 + (x2 - x1) * t
            sy_ = y1 + (y2 - y1) * t - math.sin(t * PI) * 1.0
            leaf(f"Archive_Bunting{i}_{k}", 0.36, 0.24, 0.03, [cream, teal, oxblood, gold][k % 4], (sx_, sy_, z), rot=(0.2, 0, PI))
            if k < 6:
                t2 = (k + 0.5) / 6
                sxp = x1 + (x2 - x1) * t2
                syp = y1 + (y2 - y1) * t2 - math.sin(t2 * PI) * 1.0
                box(f"Archive_BuntingLine{i}_{k}", (abs(x2 - x1) / 6 + 0.1, 0.025, 0.025), iron, (sxp, syp + 0.15, z), rot=(0, 0, math.atan2((y2 - y1) - math.cos(t2 * PI) * PI * 1.0, x2 - x1)))

    # ------------------------------------------------------------ stone owl guardians on book-stack plinths
    def owl_guardian(name, x, z, yaw):
        root = empty(name, (x, 0, z), rot=(0, yaw, 0))
        books = [(2.35, 0.42, 1.55, 0.1, oxblood), (2.15, 0.4, 1.45, -0.14, teal), (2.3, 0.42, 1.5, 0.06, slate_l)]
        yy = 0.21
        for k, (w_, h_, d_, ry_, m_) in enumerate(books):
            box(f"{name}_Book{k}", (w_, h_, d_), m_, (0, yy, 0), rot=(0, ry_, 0), bevel=0.06, smooth=True, parent=root)
            box(f"{name}_BookBand{k}", (w_ * 0.3, h_ * 0.62, 0.08), gold, (w_ * 0.26, yy, d_ * 0.5 - 0.02), rot=(0, ry_, 0), parent=root)
            yy += h_
        by = yy
        sphere(f"{name}_Body", 0.86, 1.12, 0.74, slate_l, (0, by + 1.12, 0), segs=16, rings=12, smooth=True, parent=root)
        sphere(f"{name}_Belly", 0.56, 0.78, 0.3, cream, (0, by + 1.02, 0.5), segs=14, rings=10, smooth=True, parent=root)
        for sx in (-1, 1):
            leaf(f"{name}_WingL{sx}", 1.35, 0.44, 0.14, slate, (sx * 0.74, by + 0.62, 0.1), rot=(0.05, 0, sx * 0.16), parent=root)
            box(f"{name}_Foot{sx}", (0.34, 0.14, 0.42), gold, (sx * 0.4, by + 0.08, 0.5), bevel=0.04, smooth=True, parent=root)
            for t_ in (-1, 0, 1):
                cone(f"{name}_Talon{sx}_{t_}", 0.065, 0.24, slate, (sx * 0.4 + t_ * 0.1, by + 0.12, 0.74), rot=(PI / 2, 0, 0), segs=5, smooth=True, parent=root)
        hy = by + 2.45
        sphere(f"{name}_Head", 0.72, 0.62, 0.66, slate_l, (0, hy, 0.08), segs=16, rings=12, smooth=True, parent=root)
        for sx in (-1, 1):
            cone(f"{name}_Ear{sx}", 0.17, 0.58, slate, (sx * 0.48, hy + 0.66, 0.02), rot=(0, 0, sx * -0.28), segs=6, smooth=True, parent=root)
            torus(f"{name}_EyeRim{sx}", 0.29, 0.065, gold, (sx * 0.31, hy + 0.12, 0.61), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=6, smooth=True, parent=root)
            sphere(f"{name}_EyeGlow{sx}", 0.2, 0.22, 0.1, cyan, (sx * 0.31, hy + 0.12, 0.6), segs=14, rings=10, smooth=True, parent=root)
            sphere(f"{name}_Pupil{sx}", 0.085, 0.12, 0.06, ink, (sx * 0.31, hy + 0.12, 0.69), segs=10, rings=8, smooth=True, parent=root)
            box(f"{name}_Brow{sx}", (0.46, 0.09, 0.12), slate, (sx * 0.33, hy + 0.46, 0.57), rot=(0, 0, sx * -0.26), bevel=0.03, parent=root)
        cone(f"{name}_Beak", 0.15, 0.44, gold, (0, hy - 0.14, 0.72), rot=(PI / 2 + 0.28, 0, 0), segs=7, smooth=True, parent=root)
        box(f"{name}_BeakTip", (0.1, 0.1, 0.14), amber, (0, hy - 0.3, 0.86), rot=(0.4, 0, 0), bevel=0.03, parent=root)

    owl_guardian("OwlL", -10.2, -7.6, 0.28)
    owl_guardian("OwlR", 10.2, -7.6, -0.28)

    # ------------------------------------------------------------ rolling card-catalogue cabinet (left foreground)
    cab = empty("Cabinet_Root", (-14.6, 0, 9.6), rot=(0, 0.35, 0))
    box("Cabinet_Back", (3.3, 4.9, 0.2), wood, (0, 2.45, -0.65), parent=cab)
    box("Cabinet_SideL", (0.24, 4.74, 1.4), wood, (-1.53, 2.37, 0), bevel=0.04, smooth=True, parent=cab)
    box("Cabinet_SideR", (0.24, 4.74, 1.4), wood, (1.53, 2.37, 0), bevel=0.04, smooth=True, parent=cab)
    box("Cabinet_Top", (3.58, 0.32, 1.66), wood_l, (0, 4.86, 0), bevel=0.06, smooth=True, parent=cab)
    box("Cabinet_Bottom", (3.5, 0.36, 1.56), wood, (0, 0.2, 0), bevel=0.04, smooth=True, parent=cab)
    box("Cabinet_Footer", (3.6, 0.14, 1.6), slate, (0, 0.05, 0), bevel=0.03, parent=cab)
    box("Cabinet_Crown", (3.1, 0.28, 1.36), slate, (0, 5.16, 0), bevel=0.05, smooth=True, parent=cab)
    crescent("Cabinet_Crescent", 0.58, 0.38, 0.12, gold, (0, 5.66, 0.18), rot=(0.1, 0.12, 2.2), segs=16, smooth=True, parent=cab)
    star("Cabinet_CrestStar", 6, 0.2, 0.08, 0.07, bright, (0, 5.7, 0.62), parent=cab)
    box("Cabinet_Header", (2.6, 0.32, 0.06), cream, (0, 4.6, 0.71), bevel=0.03, parent=cab)
    for k in range(3):
        box(f"Cabinet_HeaderInk{k}", (1.7 - k * 0.35, 0.045, 0.04), ink, (0, 4.68 - k * 0.085, 0.75), parent=cab)
    for row in range(4):
        for col in range(3):
            dx = (col - 1) * 0.94
            dy = 0.98 + row * 1.0
            if row == 3 and col == 2:
                box("Cabinet_DrawerOpen", (0.84, 0.82, 0.72), wood_l, (dx, dy, 1.02), bevel=0.03, smooth=True, parent=cab)
                box("Cabinet_OpenCards", (0.74, 0.56, 0.5), cream, (dx, dy + 0.06, 1.02), bevel=0.02, parent=cab)
                for k in range(3):
                    box(f"Cabinet_OpenCard{k}", (0.56, 0.1, 0.03), cream, (dx, dy + 0.17 - k * 0.12, 1.3), rot=(0.12 * (k - 1), 0, 0.08 * (k - 1)), parent=cab)
                continue
            box(f"Cabinet_Drawer{row}_{col}", (0.86, 0.86, 0.09), wood_l, (dx, dy, 0.69), bevel=0.03, smooth=True, parent=cab)
            box(f"Cabinet_Label{row}_{col}", (0.36, 0.18, 0.035), cream, (dx, dy + 0.22, 0.75), parent=cab)
            box(f"Cabinet_LabelInk{row}_{col}", (0.2, 0.04, 0.04), ink, (dx, dy + 0.22, 0.77), parent=cab)
            sphere(f"Cabinet_Knob{row}_{col}", 0.075, 0.075, 0.06, gold, (dx, dy - 0.12, 0.76), ico=True, parent=cab)
    for sz in (-0.26, 0.26):
        box(f"Cabinet_LadderRail{sz}", (0.08, 3.7, 0.08), wood_l, (2.12, 1.85, 0.25 + sz), rot=(0, 0, -0.18), bevel=0.02, smooth=True, parent=cab)
    for k in range(5):
        yy_ = 0.55 + k * 0.62
        box(f"Cabinet_LadderRung{k}", (0.075, 0.07, 0.58), wood, (2.12 - yy_ * 0.181, yy_, 0.25), parent=cab)
    for k in range(3):
        box(f"Cabinet_FloorBook{k}", (0.9 - k * 0.08, 0.18, 0.68), [oxblood, teal, cream][k], (-2.15, 0.09 + k * 0.18, 0.35), rot=(0, 0.25 - k * 0.12, 0), bevel=0.035, smooth=True, parent=cab)

    # ------------------------------------------------------------ celestial globe on pedestal (right foreground)
    glx, glz = 11.8, 10.2
    cyl("GlobeBase", 1.15, 1.35, 0.48, slate, (glx, 0.24, glz), segs=16, smooth=True)
    torus("GlobeBaseRing", 1.18, 0.08, gold, (glx, 0.5, glz), major_seg=24, minor_seg=6, smooth=True)
    box("GlobeStepA", (2.0, 0.2, 0.68), regolith_d, (glx, 0.1, glz + 1.15), rot=(0, 0.2, 0), bevel=0.04, smooth=True)
    cyl("GlobePedestal", 0.36, 0.54, 1.55, slate_l, (glx, 1.25, glz), segs=12, smooth=True)
    torus("GlobePedestalCollar", 0.44, 0.07, gold, (glx, 1.95, glz), major_seg=18, minor_seg=5, smooth=True)
    torus("GlobeMeridian", 1.75, 0.075, gold, (glx, 3.15, glz), rot=(1.05, 0.3, 0.25), major_seg=30, minor_seg=6, smooth=True)
    torus("GlobeRingA", 1.4, 0.06, teal, (glx, 3.15, glz), rot=(0.3, 1.1, 0.2), major_seg=26, minor_seg=5, smooth=True)
    torus("GlobeRingB", 2.05, 0.055, bright, (glx, 3.15, glz), rot=(0.45, 0.4, 1.15), major_seg=30, minor_seg=5, smooth=True)
    sphere("GlobeOrb", 0.92, 0.92, 0.92, slate, (glx, 3.15, glz), segs=18, rings=12, smooth=True)
    sphere("GlobeOrbCore", 0.62, 0.62, 0.62, bright, (glx, 3.15, glz), segs=14, rings=10, smooth=True)
    for k in range(4):
        a = k * math.pi / 2 + 0.5
        star(f"GlobeStar{k}", 4, 0.2, 0.075, 0.07, cyan if k % 2 == 0 else gold, (glx + math.sin(a) * 1.82, 3.15 + math.cos(a) * 1.45, glz + 0.5 * math.sin(a + 1.0)), rot=(0.2, a, 0.3))

    export_glb("scene_archive.glb", OUT)


# =============================================================================
# SHORE
# =============================================================================
def build_shore():
    reset()
    rng = random.Random(404)
    basalt = mat("sho_basalt", "#343a4e", rough=0.86)
    basalt_l = mat("sho_basaltl", "#4a5270", rough=0.84)
    basalt_d = mat("sho_basaltd", "#20243a", rough=0.88)
    wood = mat("sho_wood", "#4b3525", rough=0.86)
    wood_l = mat("sho_woodl", "#70553a", rough=0.84)
    wood_d = mat("sho_woodd", "#35251a", rough=0.88)
    gold = mat("sho_gold", "#d9a441", rough=0.36, metal=0.65)
    bright = mat("sho_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.75)
    amber = mat("sho_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.85)
    glass = mat("sho_glass", "#c8e9f2", rough=0.14, alpha=0.34)
    cyan = mat("sho_cyan", "#8fe8ff", emit="#8fe8ff", emit_strength=1.5)
    rockh = mat("sho_rock", "#3d4560", rough=0.88)
    rockh_l = mat("sho_rockl", "#566086", rough=0.86)
    cream = mat("sho_cream", "#f1e5ca", rough=0.84)
    oxblood = mat("sho_ox", "#8a2f34", rough=0.8)
    teal = mat("sho_teal", "#2f7d80", rough=0.76)
    iron = mat("sho_iron", "#2a2e40", rough=0.55, metal=0.45)
    rope = mat("sho_rope", "#b08a5c", rough=0.9)
    palette = [cream, teal, oxblood, gold, basalt_l]

    # ------------------------------------------------------------ stone quay base under the pier
    box("Quay_Base", (7.4, 0.5, 6.5), basalt_d, (0, -0.28, 2.6), bevel=0.12, smooth=True)
    for sx in (-1, 1):
        box(f"Quay_Kerbs{sx}", (0.5, 0.5, 6.6), basalt, (sx * 3.4, 0.0, 2.6), bevel=0.08, smooth=True)
    # ------------------------------------------------------------ wooden dock (top at y â‰ˆ 0.2): x -2.4..2.4, z -3.0..6.5
    box("Dock_Substructure", (4.7, 0.3, 9.4), basalt, (0, -0.04, 1.75), bevel=0.05)
    for i in range(15):
        zc = -2.72 + i * 0.64
        m = wood if i % 2 == 0 else wood_l
        box(f"Dock_Plank{i}", (4.75, 0.11, 0.6), m, (0, 0.155, zc), rot=(0, rng.uniform(-0.015, 0.015), 0), bevel=0.028, smooth=True)
        for k in range(3):
            sphere(f"Dock_PlankNail{i}_{k}", 0.035, 0.02, 0.035, iron, (-1.9 + k * 1.9, 0.215, zc), ico=True)
    for sx in (-1, 1):
        box(f"Dock_EdgeBeam{sx}", (0.24, 0.24, 9.55), wood_d, (sx * 2.3, 0.08, 1.75), bevel=0.05, smooth=True)
        for i, z in enumerate((-2.3, 0.1, 2.6, 5.1)):
            cyl(f"Dock_Pile{i}_{sx}", 0.26, 0.3, 4.8, basalt_d, (sx * 2.05, -2.1, z), segs=10, smooth=True)
            cyl(f"Dock_PileTop{i}_{sx}", 0.29, 0.29, 0.16, basalt, (sx * 2.05, 0.3, z), segs=10, smooth=True)
            torus(f"Dock_PileRope{i}_{sx}", 0.27, 0.06, rope, (sx * 2.05, 0.44, z), major_seg=16, minor_seg=5, smooth=True)
            sphere(f"Dock_PileCap{i}_{sx}", 0.3, 0.12, 0.3, gold if i in (0, 3) else basalt_l, (sx * 2.05, 0.56, z), ico=True)
    # entry steps behind (+z)
    for i in range(3):
        box(f"Dock_Step{i}", (4.8 - i * 0.2, 0.2, 0.72), wood_l if i % 2 else basalt_l, (0, -0.08 - i * 0.18, 6.85 + i * 0.58), bevel=0.04, smooth=True)
    # bollards, capstans, crates, barrels & ropes on the quay
    for sx in (-1, 1):
        cyl(f"Dock_Bollard{sx}", 0.16, 0.21, 0.72, iron, (sx * 2.65, 0.1, 5.9), segs=10, smooth=True)
        sphere(f"Dock_BollardCap{sx}", 0.23, 0.14, 0.23, gold, (sx * 2.65, 0.5, 5.9), ico=True)
    box("Dock_CrateA", (0.95, 0.85, 0.9), wood_l, (3.05, 0.2, 4.6), rot=(0, 0.25, 0), bevel=0.06, smooth=True)
    box("Dock_CrateABand", (0.98, 0.1, 0.93), iron, (3.05, 0.38, 4.6), rot=(0, 0.25, 0), bevel=0.02)
    box("Dock_CrateB", (0.75, 0.65, 0.72), wood, (3.15, 0.1, 5.6), rot=(0, -0.3, 0), bevel=0.05, smooth=True)
    cyl("Dock_Barrel", 0.3, 0.34, 0.78, wood_l, (-3.1, 0.18, 5.2), segs=14, smooth=True)
    for k, by in enumerate((0.0, 0.36)):
        torus(f"Dock_BarrelHoop{k}", 0.335, 0.035, iron, (-3.1, 0.0 + by, 5.2), major_seg=16, minor_seg=5, smooth=True)
    for i, (rx, rz, rr) in enumerate(((2.9, 2.3, 0.34), (-2.85, 1.4, 0.28), (3.0, 0.4, 0.3))):
        torus(f"Dock_RopeCoil{i}", rr, 0.075, rope, (rx, 0.25, rz), major_seg=18, minor_seg=6, smooth=True)
        torus(f"Dock_RopeCoilTop{i}", rr * 0.7, 0.065, rope, (rx, 0.37, rz), major_seg=16, minor_seg=6, smooth=True)
    # crane post with lantern on the dock corner
    cyl("Dock_CranePost", 0.12, 0.16, 4.4, wood, (-3.0, 2.0, -2.2), segs=9, smooth=True)
    box("Dock_CraneArm", (2.1, 0.14, 0.14), wood_d, (-2.1, 4.15, -2.2), rot=(0, 0, 0.12), bevel=0.03, smooth=True)
    cyl("Dock_CraneRope", 0.02, 0.02, 1.7, rope, (-1.25, 3.15, -2.2), segs=5)
    sphere("Dock_CraneLantern", 0.18, 0.23, 0.18, amber, (-1.25, 2.2, -2.2), segs=12, rings=8, smooth=True)
    torus("Dock_CraneCage", 0.2, 0.032, gold, (-1.25, 2.2, -2.2), major_seg=14, minor_seg=5, smooth=True)
    # mooring post at pier end
    cyl("Dock_MooringPost", 0.16, 0.2, 1.3, wood, (-2.2, 0.75, -2.6), segs=9, smooth=True)
    sphere("Dock_MooringLantern", 0.17, 0.2, 0.17, amber, (-2.2, 1.55, -2.6), segs=12, rings=8, smooth=True)
    torus("Dock_MooringHook", 0.12, 0.03, gold, (-2.2, 1.85, -2.6), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
    # glowing sea crystals in a barrel at the pier corner
    cyl("Dock_CrystalBasket", 0.26, 0.3, 0.42, wood, (2.85, 0.4, 3.3), segs=10, smooth=True)
    for i in range(4):
        h = 0.7 + i * 0.18
        cone(f"Shore_Crystal{i}", 0.15, h, cyan, (2.7 + (i % 2) * 0.2, 0.6 + h / 2, 3.2 + (i // 2) * 0.2), rot=(0.15 * i, 0, -0.2 + 0.12 * i), segs=6, smooth=True)

    # ------------------------------------------------------------ lighthouse on rocks at (-12, 0, -8)
    lx, lz = -12, -8
    for i, (ox, oy, oz, s) in enumerate(((0, 0.5, 0, 3.9), (2.9, 0.2, 1.1, 2.4), (-2.9, 0.1, 0.7, 2.6), (0.8, 0.3, -2.6, 2.2), (-1.1, 0.2, 2.8, 2.1), (2.2, 0.1, -1.9, 1.8))):
        sphere(f"Lighthouse_Rock{i}", s, s * 0.62, s * 0.92, rockh if i % 2 else rockh_l, (lx + ox, oy, lz + oz), rot=(0.1, rng.uniform(0, 3), 0.1), segs=12, rings=8, smooth=True)
    cyl("Lighthouse_Base", 2.15, 2.4, 0.6, basalt_d, (lx, 0.75, lz), segs=14, smooth=True)
    # tapered tower built from stacked bands (cream & oxblood stripes)
    bands = [(1.95, 2.08, 1.25, cream), (1.8, 1.93, 1.3, oxblood), (1.65, 1.78, 1.3, cream), (1.5, 1.63, 1.3, oxblood), (1.35, 1.48, 1.3, cream), (1.22, 1.34, 1.2, oxblood)]
    y = 1.0
    for i, (rt, rb, bh, bm) in enumerate(bands):
        cyl(f"Lighthouse_Band{i}", rt, rb, bh, bm, (lx, y + bh / 2, lz), segs=18, smooth=True)
        y += bh
    for i, by in enumerate((3.2, 5.7, 8.2)):
        box(f"Lighthouse_Window{i}", (0.5, 0.8, 0.18), amber, (lx + 1.1 + (2 - i) * 0.13, by, lz + 0.86), rot=(0, 0.65, 0))
        box(f"Lighthouse_WindowArch{i}", (0.64, 0.18, 0.2), basalt_d, (lx + 1.1 + (2 - i) * 0.13, by + 0.46, lz + 0.86), rot=(0, 0.65, 0))
    # gallery, lantern room, roof
    cyl("Lighthouse_Gallery", 1.9, 1.75, 0.3, basalt_d, (lx, 9.2, lz), segs=18, smooth=True)
    for i in range(12):
        a = i * math.tau / 12
        box(f"Lighthouse_GalleryBracket{i}", (0.14, 0.42, 0.5), basalt, (lx + math.sin(a) * 1.72, 8.94, lz + math.cos(a) * 1.72), rot=(0, a, 0), bevel=0.03)
    torus("Lighthouse_GalleryRailTop", 1.8, 0.05, gold, (lx, 9.94, lz), major_seg=26, minor_seg=5, smooth=True)
    torus("Lighthouse_GalleryRailMid", 1.8, 0.035, gold, (lx, 9.62, lz), major_seg=26, minor_seg=5, smooth=True)
    for i in range(12):
        a = i * math.tau / 12
        box(f"Lighthouse_GalleryBar{i}", (0.05, 0.62, 0.05), gold, (lx + math.sin(a) * 1.8, 9.68, lz + math.cos(a) * 1.8))
    cyl("Lighthouse_LanternBase", 1.25, 1.35, 0.22, basalt_d, (lx, 9.48, lz), segs=14, smooth=True)
    cyl("Lighthouse_LanternGlass", 1.02, 1.02, 1.55, glass, (lx, 10.35, lz), segs=8)
    sphere("Lighthouse_LanternCore", 0.68, 0.86, 0.68, amber, (lx, 10.35, lz), segs=16, rings=12, smooth=True)
    torus("Lighthouse_LanternHalo", 0.86, 0.05, bright, (lx, 10.35, lz), rot=(0.4, 0, 0.2), major_seg=22, minor_seg=5, smooth=True)
    for i in range(8):
        a = i * math.tau / 8
        box(f"Lighthouse_Cage{i}", (0.065, 1.62, 0.065), gold, (lx + math.sin(a) * 1.02, 10.35, lz + math.cos(a) * 1.02), rot=(0, a, 0))
    torus("Lighthouse_CageTop", 1.05, 0.06, gold, (lx, 11.18, lz), major_seg=18, minor_seg=6, smooth=True)
    torus("Lighthouse_CageBottom", 1.05, 0.06, gold, (lx, 9.56, lz), major_seg=18, minor_seg=6, smooth=True)
    cone("Lighthouse_Roof", 1.45, 1.5, basalt_d, (lx, 11.95, lz), segs=12, smooth=True)
    torus("Lighthouse_RoofTrim", 1.42, 0.07, gold, (lx, 11.25, lz), major_seg=18, minor_seg=5, smooth=True)
    sphere("Lighthouse_Finial", 0.17, 0.26, 0.17, bright, (lx, 12.86, lz), ico=True)
    star("Lighthouse_TopStar", 4, 0.28, 0.1, 0.12, bright, (lx, 13.25, lz))
    # keeper's hut at the base with a lit window
    hx, hz = lx + 3.4, lz + 1.2
    box("KeeperHut_Walls", (2.3, 1.8, 2.1), basalt_l, (hx, 1.35, hz), rot=(0, -0.25, 0), bevel=0.07, smooth=True)
    box("KeeperHut_RoofA", (1.55, 0.16, 2.5), oxblood, (hx - 0.45, 2.62, hz), rot=(0, -0.25, 0.55), bevel=0.04, smooth=True)
    box("KeeperHut_RoofB", (1.55, 0.16, 2.5), oxblood, (hx + 0.55, 2.62, hz + 0.24), rot=(0, -0.25, -0.55), bevel=0.04, smooth=True)
    box("KeeperHut_Window", (0.62, 0.56, 0.12), amber, (hx + 0.2, 1.55, hz + 1.08), rot=(0, -0.25, 0))
    box("KeeperHut_Door", (0.55, 1.15, 0.12), wood_d, (hx - 0.65, 0.95, hz + 1.0), rot=(0, -0.25, 0))
    box("KeeperHut_Chimney", (0.42, 1.0, 0.42), basalt, (hx - 0.7, 3.05, hz - 0.4), bevel=0.04)

    # ------------------------------------------------------------ distant sea stacks & headlands
    for i, (sx, sz, sh, sr) in enumerate(((7, -27, 6, 1.6), (-3, -34, 8, 2.0), (15, -39, 5, 1.4), (-23, -27, 7, 1.8), (22, -18, 4, 1.2), (-17, -41, 9, 2.4), (10, -49, 6, 1.8))):
        cyl(f"Shore_Stack{i}", sr * 0.35, sr, sh, rockh, (sx, sh / 2 - 0.6, sz), segs=8)
        cyl(f"Shore_StackBand{i}", sr * 0.62, sr * 0.7, sh * 0.2, rockh_l, (sx, 0.4 + sh * 0.18, sz), segs=8)
    # natural rock arch on the left
    for i, sx in enumerate((-22.5, -17.5)):
        cyl(f"Shore_ArchPillar{i}", 1.5, 2.1, 5.4, rockh, (sx, 2.2, -17.5), rot=(0, 0, 0.12 if i == 0 else -0.12), segs=9)
    sphere("Shore_ArchTop", 4.1, 1.25, 2.2, rockh, (-20, 5.3, -17.5), rot=(0, 0, 0.06), segs=12, rings=8, smooth=True)
    # wrecked ship mast & tattered sail in the bay (left)
    mx, mz = -9.5, -24.5
    cyl("Shore_WreckMast", 0.28, 0.42, 10.5, wood_d, (mx, 3.6, mz), rot=(0.22, 0, -0.28), segs=10, smooth=True)
    cyl("Shore_WreckYard", 0.16, 0.2, 6.4, wood, (mx - 1.3, 6.6, mz), rot=(0, 0.2, PI / 2 + 0.35), segs=8, smooth=True)
    for i, (sx, sy, sz, sw, sh, rz) in enumerate(((0.6, 6.2, 0.1, 2.0, 3.6, 0.06), (-1.4, 5.6, -0.2, 1.6, 2.5, -0.18), (1.9, 5.4, 0.2, 1.0, 2.1, 0.22))):
        box(f"Shore_WreckSail{i}", (sw, sh, 0.06), cream if i == 0 else (mat("sho_saild", "#c8b797", rough=0.9)), (mx + sx, sy, mz + sz + 0.3), rot=(0.05, 0.2, rz), bevel=0.03, smooth=True)
    box("Shore_WreckHull", (6.8, 2.2, 2.6), wood_d, (mx - 0.8, 0.2, mz - 0.4), rot=(0.1, 0.35, -0.18), bevel=0.2, smooth=True)
    # half-sunk archive shelf frames (right & centre)
    for i, (sx, sy, sz, ry, rz) in enumerate(((8.5, -1.2, -17.5, -0.4, -0.3), (-15.5, -0.2, -29, 0.8, 0.4), (14.5, -0.6, -25.5, 0.3, 0.22))):
        box(f"Shore_WreckFrame{i}", (2.4, 6.4, 1.15), wood, (sx, sy + 3.2, sz), rot=(0, ry, rz), bevel=0.06)
        for k in range(4):
            box(f"Shore_WreckShelf{i}_{k}", (2.2, 0.13, 1.05), wood_l, (sx, sy + 0.75 + k * 1.35, sz), rot=(0, ry, rz), bevel=0.03)
            if k % 2 == 0:
                sphere(f"Shore_WreckObj{i}_{k}", 0.25, 0.25, 0.25, palette[(i + k) % 4], (sx + 0.1, sy + 1.15 + k * 1.35, sz + 0.08), segs=10, rings=7, smooth=True)
        sphere(f"Shore_WreckGlow{i}", 0.2, 0.26, 0.2, cyan, (sx + 0.5, sy + 3.5, sz + 0.6), ico=True)

    # ------------------------------------------------------------ the Harbour Guardian statue on the breakwater rocks
    guardian = empty("Shore_GuardianRoot", (10.8, 0.0, -11.8), rot=(0, -0.74, 0))
    for k, (ox, oy, oz, s) in enumerate(((0, 0.45, 0, 1.75), (1.2, 0.25, 0.6, 1.1), (-1.05, 0.2, -0.4, 1.25), (0.4, 0.2, -1.1, 0.95), (0.2, 0.25, 1.2, 0.9))):
        sphere(f"Guardian_Rock{k}", s, s * 0.62, s * 0.9, rockh if k % 2 else rockh_l, (ox, oy, oz), segs=12, rings=8, smooth=True, parent=guardian)
    cyl("Guardian_Plinth", 1.0, 1.3, 1.35, basalt, (0, 0.9, 0), segs=12, smooth=True, parent=guardian)
    torus("Guardian_PlinthBand", 1.03, 0.08, gold, (0, 1.38, 0), major_seg=20, minor_seg=5, smooth=True, parent=guardian)
    box("Guardian_PlinthGlyph", (0.42, 0.5, 0.07), cyan, (0, 1.0, 1.09), parent=guardian)
    cyl("Guardian_Robe", 0.52, 0.82, 2.4, basalt_l, (0, 2.8, 0), segs=12, smooth=True, parent=guardian)
    torus("Guardian_RobeHem", 0.8, 0.06, gold, (0, 1.66, 0), major_seg=20, minor_seg=5, smooth=True, parent=guardian)
    sphere("Guardian_Torso", 0.58, 0.66, 0.46, basalt_l, (0, 3.95, 0), segs=14, rings=10, smooth=True, parent=guardian)
    box("Guardian_Stole", (0.24, 1.25, 0.08), cream, (0, 3.62, 0.46), rot=(0.06, 0, 0), bevel=0.025, parent=guardian)
    star("Guardian_Star", 6, 0.14, 0.055, 0.05, gold, (0, 4.15, 0.56), parent=guardian)
    rod("Guardian_ArmR", (0.56, 4.2, 0.1), (1.0, 4.85, 0.35), 0.22, basalt_l, parent=guardian)
    sphere("Guardian_HandR", 0.17, 0.17, 0.17, basalt, (1.05, 4.92, 0.4), ico=True, parent=guardian)
    cyl("Guardian_Staff", 0.05, 0.065, 2.9, gold, (1.12, 4.55, 0.42), rot=(0, 0.08, 0.06), segs=8, smooth=True, parent=guardian)
    torus("Guardian_StaffHook", 0.2, 0.045, gold, (1.28, 6.05, 0.42), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, arc=PI * 1.2, smooth=True, parent=guardian)
    box("Guardian_Chain", (0.03, 0.5, 0.03), gold, (1.38, 5.82, 0.42), parent=guardian)
    sphere("Guardian_LanternCore", 0.24, 0.3, 0.24, amber, (1.38, 5.36, 0.42), segs=12, rings=8, smooth=True, parent=guardian)
    cone("Guardian_LanternRoof", 0.32, 0.24, gold, (1.38, 5.75, 0.42), segs=8, smooth=True, parent=guardian)
    torus("Guardian_LanternRingTop", 0.26, 0.045, gold, (1.38, 5.58, 0.42), major_seg=14, minor_seg=5, smooth=True, parent=guardian)
    torus("Guardian_LanternRingBottom", 0.25, 0.045, gold, (1.38, 5.13, 0.42), major_seg=14, minor_seg=5, smooth=True, parent=guardian)
    cone("Guardian_LanternDrop", 0.1, 0.24, gold, (1.38, 4.98, 0.42), rot=(PI, 0, 0), segs=6, smooth=True, parent=guardian)
    rod("Guardian_ArmL1", (-0.56, 4.2, 0.05), (-0.92, 3.75, 0.25), 0.22, basalt_l, parent=guardian)
    rod("Guardian_ArmL2", (-0.92, 3.75, 0.25), (-1.12, 3.35, 0.45), 0.18, basalt_l, parent=guardian)
    sphere("Guardian_HandL", 0.16, 0.16, 0.16, basalt, (-1.14, 3.3, 0.47), ico=True, parent=guardian)
    torus("Guardian_AnchorRing", 0.2, 0.055, iron, (-1.3, 3.55, 0.42), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, smooth=True, parent=guardian)
    cyl("Guardian_AnchorShaft", 0.07, 0.085, 2.5, iron, (-1.3, 2.25, 0.42), rot=(0.06, 0, 0.06), segs=8, smooth=True, parent=guardian)
    torus("Guardian_AnchorArms", 0.72, 0.08, iron, (-1.3, 1.85, 0.48), rot=(PI / 2, 0, PI), major_seg=18, minor_seg=6, arc=PI, smooth=True, parent=guardian)
    for sx in (-1, 1):
        sphere(f"Guardian_AnchorFluke{sx}", 0.14, 0.16, 0.1, iron, (-1.3 + sx * 0.76, 1.95, 0.48), ico=True, parent=guardian)
    sphere("Guardian_Hood", 0.48, 0.54, 0.46, basalt_l, (0, 4.86, -0.02), segs=14, rings=10, smooth=True, parent=guardian)
    sphere("Guardian_Face", 0.28, 0.33, 0.14, basalt_d, (0, 4.84, 0.36), segs=12, rings=8, smooth=True, parent=guardian)
    for sx in (-1, 1):
        sphere(f"Guardian_Eye{sx}", 0.055, 0.055, 0.045, cyan, (sx * 0.1, 4.88, 0.47), ico=True, parent=guardian)
    crescent("Guardian_Crest", 0.55, 0.38, 0.11, gold, (0, 5.26, 0.04), rot=(0.08, 0.1, 2.25), segs=16, smooth=True, parent=guardian)

    # ------------------------------------------------------------ striped bell buoy far out in the bay
    buoy = empty("Shore_Buoy", (-11.0, 0.1, -24.0), rot=(0.06, 0.3, 0.08))
    cyl("Buoy_Float", 0.92, 1.05, 1.25, oxblood, (0, 0.45, 0), segs=14, smooth=True, parent=buoy)
    torus("Buoy_Fender", 1.04, 0.12, iron, (0, 0.14, 0), major_seg=20, minor_seg=6, smooth=True, parent=buoy)
    cyl("Buoy_Band", 0.9, 0.95, 0.42, cream, (0, 1.18, 0), segs=14, smooth=True, parent=buoy)
    cyl("Buoy_Shoulder", 0.55, 0.82, 0.45, cream, (0, 1.62, 0), segs=14, smooth=True, parent=buoy)
    cone("Buoy_TopCap", 0.55, 0.35, oxblood, (0, 2.02, 0), segs=12, smooth=True, parent=buoy)
    for sx in (-1, 1):
        for sz in (-1, 1):
            rod(f"Buoy_Leg{sx}_{sz}", (sx * 0.42, 1.9, sz * 0.42), (sx * 0.16, 3.15, sz * 0.16), 0.075, iron, parent=buoy)
    torus("Buoy_TowerRingA", 0.44, 0.045, iron, (0, 2.35, 0), major_seg=16, minor_seg=5, smooth=True, parent=buoy)
    torus("Buoy_TowerRingB", 0.3, 0.04, iron, (0, 2.82, 0), major_seg=14, minor_seg=5, smooth=True, parent=buoy)
    cone("Buoy_Bell", 0.22, 0.34, gold, (0, 2.45, 0), segs=8, smooth=True, parent=buoy)
    sphere("Buoy_Clapper", 0.08, 0.08, 0.08, iron, (0, 2.24, 0), ico=True, parent=buoy)
    torus("Buoy_LampBase", 0.22, 0.04, gold, (0, 3.2, 0), major_seg=14, minor_seg=5, smooth=True, parent=buoy)
    sphere("Buoy_Lamp", 0.2, 0.25, 0.2, amber, (0, 3.4, 0), segs=12, rings=8, smooth=True, parent=buoy)
    cone("Buoy_LampRoof", 0.3, 0.24, oxblood, (0, 3.64, 0), segs=8, smooth=True, parent=buoy)
    sphere("Buoy_Finial", 0.07, 0.1, 0.07, bright, (0, 3.82, 0), ico=True, parent=buoy)

    # ------------------------------------------------------------ moored dinghy beside the quay
    dinghy = empty("Shore_Dinghy", (5.2, 0.0, 0.3), rot=(0.03, 0.85, 0.06))
    box("Dinghy_Bottom", (0.98, 0.22, 2.15), wood, (0, 0.12, 0), bevel=0.06, smooth=True, parent=dinghy)
    for sx in (-1, 1):
        box(f"Dinghy_Strake{sx}", (0.14, 0.44, 2.2), wood_l, (sx * 0.5, 0.34, 0), rot=(0, 0, sx * 0.22), bevel=0.04, smooth=True, parent=dinghy)
    box("Dinghy_Bow", (0.74, 0.52, 0.55), wood, (0, 0.36, 1.18), rot=(-0.32, 0, 0), bevel=0.05, smooth=True, parent=dinghy)
    box("Dinghy_Stern", (0.86, 0.42, 0.22), wood, (0, 0.3, -1.12), bevel=0.04, smooth=True, parent=dinghy)
    box("Dinghy_Floor", (0.72, 0.07, 1.75), wood_d, (0, 0.2, 0), parent=dinghy)
    for k, sz_ in enumerate((-0.48, 0.34)):
        box(f"Dinghy_Thwart{k}", (0.86, 0.08, 0.28), wood_l, (0, 0.49, sz_), bevel=0.02, parent=dinghy)
    rod("Dinghy_Oar", (0.12, 0.56, -0.95), (0.28, 0.62, 1.25), 0.07, wood_l, parent=dinghy)
    box("Dinghy_OarBlade", (0.26, 0.04, 0.52), wood, (0.31, 0.63, 1.36), rot=(0.05, 0.12, 0.06), bevel=0.02, parent=dinghy)
    torus("Dinghy_RopeCoil", 0.17, 0.045, rope, (0.02, 0.28, -0.8), major_seg=14, minor_seg=6, smooth=True, parent=dinghy)
    cyl("Dinghy_LampPost", 0.035, 0.05, 1.25, wood_d, (-0.02, 0.95, -1.02), segs=6, smooth=True, parent=dinghy)
    sphere("Dinghy_Lamp", 0.13, 0.16, 0.13, amber, (-0.02, 1.66, -1.02), segs=10, rings=8, smooth=True, parent=dinghy)
    torus("Dinghy_LampCage", 0.15, 0.025, gold, (-0.02, 1.66, -1.02), major_seg=12, minor_seg=5, smooth=True, parent=dinghy)

    # ------------------------------------------------------------ lost-luggage and scroll cargo stack on the quay
    cargo = empty("Shore_CargoRoot", (-3.05, 0.08, -0.4), rot=(0, 0.35, 0))
    box("Cargo_CrateA", (0.98, 0.82, 0.88), wood_l, (0, 0.41, 0), bevel=0.05, smooth=True, parent=cargo)
    box("Cargo_CrateABand", (1.0, 0.1, 0.9), iron, (0, 0.56, 0), bevel=0.02, parent=cargo)
    box("Cargo_CrateB", (0.86, 0.7, 0.8), wood, (0.08, 1.17, 0.04), rot=(0, 0.18, 0), bevel=0.05, smooth=True, parent=cargo)
    box("Cargo_CrateBBand", (0.88, 0.09, 0.82), gold, (0.08, 1.3, 0.04), rot=(0, 0.18, 0), bevel=0.02, parent=cargo)
    cyl("Cargo_Barrel", 0.3, 0.34, 0.78, wood_l, (-1.0, 0.39, -0.1), segs=12, smooth=True, parent=cargo)
    for sz in (0.14, 0.64):
        torus(f"Cargo_BarrelHoop{sz}", 0.335, 0.035, iron, (-1.0, sz, -0.1), major_seg=16, minor_seg=5, smooth=True, parent=cargo)
    box("Cargo_OpenCrate", (0.92, 0.54, 0.8), wood, (0.0, 0.27, 1.02), rot=(0, -0.22, 0), bevel=0.05, smooth=True, parent=cargo)
    for k in range(3):
        cyl(f"Cargo_Scroll{k}", 0.06, 0.06, 0.8, cream, (-0.2 + k * 0.2, 0.5, 1.02 + (k % 2) * 0.08), rot=(0.1, 0, PI / 2 + (k - 1) * 0.12), segs=8, smooth=True, parent=cargo)
    sphere("Cargo_FloatA", 0.16, 0.16, 0.16, teal, (0.3, 0.62, 1.14), ico=True, parent=cargo)
    sphere("Cargo_FloatB", 0.13, 0.13, 0.13, cyan, (-0.34, 0.6, 1.16), ico=True, parent=cargo)
    box("Cargo_TagA", (0.28, 0.2, 0.035), cream, (0.28, 0.92, 0.47), rot=(0.05, 0.2, -0.1), parent=cargo)
    box("Cargo_TagB", (0.24, 0.17, 0.035), cream, (-0.07, 1.06, 0.1), rot=(0.08, 0.45, 0.12), parent=cargo)
    cyl("Cargo_LampPost", 0.045, 0.06, 2.75, wood, (-0.82, 1.38, 0.62), segs=7, smooth=True, parent=cargo)
    box("Cargo_LampArm", (0.72, 0.06, 0.06), gold, (-0.5, 2.72, 0.62), bevel=0.02, parent=cargo)
    box("Cargo_LampChain", (0.025, 0.24, 0.025), gold, (-0.2, 2.58, 0.62), parent=cargo)
    sphere("Cargo_LampCore", 0.17, 0.21, 0.17, amber, (-0.2, 2.32, 0.62), segs=12, rings=8, smooth=True, parent=cargo)
    cone("Cargo_LampRoof", 0.24, 0.18, gold, (-0.2, 2.58, 0.62), segs=8, smooth=True, parent=cargo)
    torus("Cargo_LampCage", 0.19, 0.03, gold, (-0.2, 2.32, 0.62), major_seg=12, minor_seg=5, smooth=True, parent=cargo)

    # ------------------------------------------------------------ ghost caravel half-sunk in the bay
    ghost_hull = mat("sho_ghosthull", "#27304a", rough=0.88)
    ghost_hull_l = mat("sho_ghosthulll", "#38435f", rough=0.86)
    ghost_sail = mat("sho_ghostsail", "#c5bfab", rough=0.9, emit="#c5bfab", emit_strength=0.12)
    ghost_sail_d = mat("sho_ghostsaild", "#8e9aa8", rough=0.92)
    ghost_glow = mat("sho_ghostglow", "#8fe8ff", rough=0.4, emit="#8fe8ff", emit_strength=1.35)
    ghost = empty("Shore_GhostShip", (-22.0, 0.05, -44.0), rot=(0.03, 0.45, 0.14))
    box("Ghost_Hull", (10.6, 1.9, 2.6), ghost_hull, (0, 0.2, 0), bevel=0.3, smooth=True, parent=ghost)
    box("Ghost_Keel", (8.6, 0.95, 1.7), ghost_hull_l, (-0.2, -0.5, 0), bevel=0.25, smooth=True, parent=ghost)
    box("Ghost_Deck", (9.6, 0.14, 2.22), ghost_hull_l, (0, 1.18, 0), parent=ghost)
    for sx in (-1, 1):
        box(f"Ghost_Rail{sx}", (8.8, 0.2, 0.16), ghost_hull, (0, 1.42, sx * 1.12), parent=ghost)
        leaf(f"Ghost_SeaweedA{sx}", 1.6, 0.26, 0.06, mat("sho_seaweed", "#3d6a5c", rough=0.88), (2.0, 0.75, sx * 1.36), rot=(PI - 0.15, 0, sx * 0.12 + 0.1), parent=ghost)
        leaf(f"Ghost_SeaweedB{sx}", 1.3, 0.22, 0.05, mat("sho_seaweedd", "#2e5348", rough=0.88), (-1.8, 0.65, sx * 1.36), rot=(PI + 0.12, 0, sx * -0.1), parent=ghost)
        box(f"Ghost_HoleA{sx}", (1.1, 0.5, 0.08), ghost_hull_l, (2.4, 0.35, sx * 1.32), parent=ghost)
    box("Ghost_SternCastle", (2.5, 1.5, 2.5), ghost_hull, (-4.1, 1.82, 0), bevel=0.15, smooth=True, parent=ghost)
    box("Ghost_SternRoof", (2.85, 0.16, 2.75), ghost_hull_l, (-4.1, 2.64, 0), bevel=0.05, smooth=True, parent=ghost)
    box("Ghost_BowStem", (0.35, 1.25, 0.72), ghost_hull_l, (5.15, 1.45, 0), rot=(0, 0, 0.32), bevel=0.06, smooth=True, parent=ghost)
    rod("Ghost_Bowsprit", (4.8, 1.6, 0), (8.3, 3.05, 0), 0.22, ghost_hull, parent=ghost)
    cyl("Ghost_MastA", 0.16, 0.25, 8.6, ghost_hull, (0.2, 5.0, 0), rot=(0, 0, 0.04), segs=10, smooth=True, parent=ghost)
    cyl("Ghost_MastB", 0.13, 0.2, 6.4, ghost_hull, (-2.8, 4.1, 0), rot=(0, 0, -0.08), segs=10, smooth=True, parent=ghost)
    cyl("Ghost_MastStump", 0.12, 0.16, 1.9, ghost_hull, (2.9, 2.25, 0), rot=(0, 0, 0.24), segs=8, smooth=True, parent=ghost)
    box("Ghost_YardA1", (0.14, 0.14, 6.2), ghost_hull, (0.36, 7.25, 0), parent=ghost)
    box("Ghost_YardA2", (0.13, 0.13, 5.2), ghost_hull, (0.32, 4.68, 0), parent=ghost)
    box("Ghost_YardB1", (0.12, 0.12, 4.8), ghost_hull, (-2.64, 5.85, 0), parent=ghost)
    box("Ghost_YardB2", (0.11, 0.11, 3.9), ghost_hull, (-2.66, 3.98, 0), parent=ghost)
    box("Ghost_SailA1", (0.08, 3.2, 4.9), ghost_sail, (0.43, 5.6, 0), rot=(0, 0, 0.04), parent=ghost)
    box("Ghost_SailA1Patch", (0.09, 1.1, 1.3), ghost_hull_l, (0.47, 5.1, 0.9), rot=(0, 0, 0.1), parent=ghost)
    box("Ghost_SailA2", (0.08, 1.55, 4.1), ghost_sail_d, (0.38, 3.85, 0), rot=(0, 0, -0.05), parent=ghost)
    box("Ghost_SailB1", (0.07, 2.3, 3.8), ghost_sail, (-2.61, 4.62, 0), rot=(0, 0, -0.03), parent=ghost)
    box("Ghost_SailB2", (0.07, 1.25, 3.0), ghost_sail_d, (-2.68, 3.3, 0), rot=(0, 0, 0.04), parent=ghost)
    for k, (sx_, sy_, sz_, s_) in enumerate(((-1.6, 4.0, 0.5, 0.7), (1.2, 4.0, -0.8, 0.6), (-2.6, 3.6, 0.3, 0.55), (0.3, 6.2, 2.1, 0.6))):
        leaf(f"Ghost_Tatter{k}", s_ * 2.4, s_ * 0.8, 0.05, ghost_sail_d if k % 2 else ghost_sail, (sx_, sy_, sz_ * 0.4), rot=(PI, 0, 0.2 * (k - 1)), parent=ghost)
    rod("Ghost_Rig0", (0.2, 9.2, 0), (5.1, 2.05, 0), 0.045, iron, parent=ghost)
    rod("Ghost_Rig1", (0.2, 9.2, 0), (-4.2, 2.75, 0), 0.045, iron, parent=ghost)
    rod("Ghost_Rig2", (0.2, 9.2, 0), (-2.8, 7.2, 0), 0.04, iron, parent=ghost)
    rod("Ghost_Rig3", (0.2, 9.2, 0), (0.2, 1.35, 1.12), 0.04, iron, parent=ghost)
    rod("Ghost_Rig4", (0.2, 9.2, 0), (0.2, 1.35, -1.12), 0.04, iron, parent=ghost)
    leaf("Ghost_Flag", 1.3, 0.48, 0.05, oxblood, (0.52, 9.32, 0), rot=(0, 0, -PI / 2), parent=ghost)
    torus("Ghost_CrowsNest", 0.42, 0.06, ghost_hull_l, (0.22, 8.15, 0), major_seg=14, minor_seg=5, smooth=True, parent=ghost)
    for k, (gx_, gy_, gz_) in enumerate(((-4.1, 3.02, 0.85), (4.85, 2.22, 0))):
        sphere(f"Ghost_LanternCore{k}", 0.22, 0.27, 0.22, ghost_glow, (gx_, gy_, gz_), segs=12, rings=8, smooth=True, parent=ghost)
        torus(f"Ghost_LanternCage{k}", 0.25, 0.035, gold, (gx_, gy_, gz_), major_seg=14, minor_seg=5, smooth=True, parent=ghost)
        cone(f"Ghost_LanternRoof{k}", 0.28, 0.18, gold, (gx_, gy_ + 0.3, gz_), segs=8, smooth=True, parent=ghost)
    for k, (bx_, by_, bz_) in enumerate(((1.8, 0.9, 1.34), (-0.9, 0.55, -1.34), (3.6, 0.5, -1.34), (-3.2, 1.0, 1.3), (0.6, 6.4, 0.2), (-2.4, 4.8, -0.25))):
        sphere(f"Ghost_Barnacle{k}", 0.14, 0.14, 0.09, ghost_glow, (bx_, by_, bz_), ico=True, parent=ghost)

    # ------------------------------------------------------------ drowned archive towers on the far horizon
    seatower = mat("sho_seatower", "#3a4260", rough=0.88)
    seatower_d = mat("sho_seatowerd", "#262c44", rough=0.9)
    seatower_l = mat("sho_seatowerl", "#556082", rough=0.86)
    seatower_glow = mat("sho_seatowerglow", "#8fe8ff", rough=0.4, emit="#8fe8ff", emit_strength=1.3)
    # cluster A (right)
    cyl("Drowned_A_Tower", 2.2, 2.9, 13.5, seatower, (22.0, 4.9, -66.0), rot=(0.04, 0, 0.06), segs=10, smooth=True)
    box("Drowned_A_RuinA", (2.6, 1.3, 2.2), seatower_d, (21.2, 11.9, -65.6), rot=(0.06, 0.4, 0.1), bevel=0.08, smooth=True)
    box("Drowned_A_RuinB", (1.4, 1.7, 1.2), seatower_d, (23.1, 12.1, -66.4), rot=(-0.1, 0.8, -0.12), bevel=0.06, smooth=True)
    torus("Drowned_A_Halo", 3.6, 0.26, seatower_l, (22.0, 12.6, -66.0), rot=(PI / 2, 0.3, 0.5), major_seg=24, minor_seg=6, arc=PI * 1.25, smooth=True)
    star("Drowned_A_Star", 6, 0.5, 0.2, 0.14, bright, (22.0, 14.6, -65.9))
    cyl("Drowned_A_TowerB", 1.5, 2.0, 9.4, seatower_l, (27.6, 3.2, -71.0), rot=(0.06, 0.2, -0.12), segs=9, smooth=True)
    box("Drowned_A_RuinC", (2.0, 1.0, 1.7), seatower_d, (27.4, 8.3, -70.8), rot=(0, 0.3, 0.2), bevel=0.06, smooth=True)
    box("Drowned_A_Wall", (5.4, 1.5, 1.2), seatower_d, (25.0, 0.5, -68.6), rot=(0, -0.45, 0.05), bevel=0.1, smooth=True)
    for k, (wx_, wy_, wz_, wh_) in enumerate(((21.0, 4.6, -63.5, 3.2), (23.2, 8.3, -63.3, 2.0), (27.2, 4.3, -68.9, 2.4))):
        box(f"Drowned_A_Window{k}", (0.46, wh_, 0.16), seatower_glow, (wx_, wy_, wz_), rot=(0.04, 0, 0.04))
    sphere("Drowned_A_Beacon", 0.42, 0.5, 0.42, seatower_glow, (27.4, 9.0, -70.7), ico=True)
    # cluster B (left-centre)
    cyl("Drowned_B_Tower", 2.0, 2.7, 15.0, seatower, (-12.0, 5.0, -78.0), rot=(0.05, 0.2, -0.08), segs=10, smooth=True)
    box("Drowned_B_RuinA", (2.4, 1.5, 2.1), seatower_d, (-11.4, 12.8, -77.5), rot=(0.05, 0.2, -0.2), bevel=0.08, smooth=True)
    box("Drowned_B_RuinB", (1.5, 1.0, 1.4), seatower_l, (-13.1, 12.3, -78.2), rot=(0.08, -0.4, 0.15), bevel=0.06, smooth=True)
    torus("Drowned_B_Ring", 5.2, 0.34, seatower_d, (-12.4, 7.0, -78.0), rot=(PI / 2, 0.2, 0.4), major_seg=28, minor_seg=6, arc=PI * 1.4, smooth=True)
    cyl("Drowned_B_TowerB", 1.35, 1.85, 10.6, seatower_l, (-17.2, 3.7, -82.0), rot=(0.05, 0.1, 0.12), segs=9, smooth=True)
    box("Drowned_B_RuinC", (1.7, 1.1, 1.5), seatower_d, (-17.0, 9.3, -81.8), rot=(0, 0.5, -0.15), bevel=0.06, smooth=True)
    for k, (wx_, wy_, wz_, wh_) in enumerate(((-13.1, 5.2, -75.3, 3.6), (-11.4, 9.1, -75.5, 2.6), (-17.0, 4.6, -80.1, 2.4))):
        box(f"Drowned_B_Window{k}", (0.42, wh_, 0.16), seatower_glow, (wx_, wy_, wz_), rot=(0.05, 0, -0.06))
    sphere("Drowned_B_Orb", 0.46, 0.46, 0.46, bright, (-12.4, 7.0, -77.8), ico=True)
    star("Drowned_B_Star", 6, 0.46, 0.18, 0.12, bright, (-16.9, 10.0, -81.7))

    # ---- sculpt pass: eroded stacks, sails full of old wind, a rounded wreck
    rough(r"^Shore_(Stack\d|ArchPillar\d|ArchTop)$", 0.34, 1.3, cuts=2)
    rough(r"^(Lighthouse|Guardian)_Rock\d$", 0.2, 0.9, cuts=1)
    drop(r"^Shore_WreckSail\d$|^Shore_WreckHull$")
    for i, (sx, sy, sz, sw, sh, rz) in enumerate(((0.6, 6.2, 0.1, 2.0, 3.6, 0.06), (-1.4, 5.6, -0.2, 1.6, 2.5, -0.18), (1.9, 5.4, 0.2, 1.0, 2.1, 0.22))):
        rows = []
        for v in range(11):
            t = v / 10
            row = []
            for h in range(9):
                u = h / 8 - 0.5
                x, y = u * sw, (0.5 - t) * sh - (0.35 * abs(math.sin(h * 2.1 + i)) if v == 10 else 0)
                row.append((mx + sx + x * math.cos(rz) - y * math.sin(rz), sy + x * math.sin(rz) + y * math.cos(rz), mz + sz + 0.3 + 0.45 * math.sin(t * PI) * (1 - 3 * u * u)))
            rows.append(row)
        sheet(f"Shore_WreckSail{i}", rows, cream if i == 0 else mat("sho_saild", "#c8b797", rough=0.9), 0.03)
    for side in (-1, 1):
        for k in range(5):
            a0, a1 = k * PI / 10, (k + 1) * PI / 10 + 0.04
            rows = []
            for j in range(11):
                t = j / 5 - 1
                b = 1.35 * (1 - 0.92 * abs(t) ** 2.6)
                rows.append([(mx - 0.8 + t * 3.5, 1.3 + 0.5 * t * t - (1.9 + 0.3 * t * t) * math.cos(a) + 0.35 * t, mz - 0.4 + side * b * math.sin(a) - t * 1.2) for a in (a0, (a0 + a1) / 2, a1)])
            if not (side == 1 and k == 3):  # the missing strake
                sheet(f"Shore_WreckStrake{side}_{k}", rows, wood_d if k % 2 else wood, 0.08)

    export_glb("scene_shore.glb", OUT)


# =============================================================================
# CARNIVAL
# =============================================================================
def build_carnival():
    reset()
    rng = random.Random(505)
    indigo = mat("car_indigo", "#1e2648", rough=0.8)
    indigo_l = mat("car_indigol", "#2f3a6c", rough=0.78)
    indigo_d = mat("car_indigod", "#141a36", rough=0.82)
    crimson = mat("car_crimson", "#983038", rough=0.72)
    crimson_d = mat("car_crimsond", "#6e2028", rough=0.78)
    cream = mat("car_cream", "#f3e7cd", rough=0.8)
    cream_d = mat("car_creamd", "#e2d2b0", rough=0.84)
    gold = mat("car_gold", "#e0ab46", rough=0.3, metal=0.72, emit="#e0ab46", emit_strength=0.18)
    bright = mat("car_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.7)
    amber = mat("car_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.85)
    teal = mat("car_teal", "#1f676b", rough=0.72)
    teal_l = mat("car_teall", "#3aa7a4", emit="#3aa7a4", emit_strength=0.35, rough=0.6)
    wood = mat("car_wood", "#5a4029", rough=0.82)
    ink = mat("car_ink", "#1a1626", rough=0.85)
    red_l = mat("car_redl", "#d24c44", rough=0.66, emit="#d24c44", emit_strength=0.22)
    rose = mat("car_rose", "#d06a86", rough=0.68)
    white = mat("car_white", "#fbf6ec", rough=0.55)

    # ------------------------------------------------------------ plaza floor (top y=0)
    cyl("Carnival_Floor", 30, 29, 1.0, indigo, (0, -0.5, 0), segs=40, smooth=True)
    for i in range(24):
        a = i * math.tau / 24
        m = teal if i % 2 else indigo_l
        box(f"Carnival_PavingTile{i}", (2.6, 0.045, 4.2), m, (math.sin(a) * 8.0, 0.025, math.cos(a) * 8.0), rot=(0, a, 0))
        if i % 2 == 0:
            box(f"Carnival_PavingTileOuter{i}", (2.8, 0.045, 4.8), crimson_d if i % 4 == 0 else indigo_l, (math.sin(a) * 14.8, 0.025, math.cos(a) * 14.8), rot=(0, a, 0))
    torus("Carnival_RingIn", 5.5, 0.17, gold, (0, 0.045, 0), major_seg=48, minor_seg=6, smooth=True)
    torus("Carnival_RingFwd", 2.6, 0.09, bright, (0, 0.06, 0), major_seg=32, minor_seg=5, smooth=True)
    torus("Carnival_RingMid", 11.4, 0.17, teal_l, (0, 0.045, 0), major_seg=56, minor_seg=6, smooth=True)
    torus("Carnival_RingOut", 19.0, 0.21, gold, (0, 0.045, 0), major_seg=64, minor_seg=6, smooth=True)
    # stage star inlay
    star("Carnival_StageStar", 8, 2.35, 1.0, 0.045, gold, (0, 0.05, 3.0), rot=(-PI / 2, 0, 0))
    star("Carnival_StageStarCore", 8, 1.15, 0.5, 0.055, bright, (0, 0.06, 3.0), rot=(-PI / 2, 0, 0))
    sphere("Carnival_StageGem", 0.3, 0.06, 0.3, teal_l, (0, 0.07, 3.0), ico=True)
    # confetti-star decals across the plaza
    for i in range(14):
        a = i * math.tau / 14 + 0.2
        r = 6.6 + (i % 3) * 2.1
        star(f"Carnival_FloorStar{i}", 4, 0.42, 0.16, 0.035, bright if i % 3 == 0 else [teal_l, rose, gold][i % 3], (math.sin(a) * r, 0.045, math.cos(a) * r), rot=(-PI / 2, 0, a))
    # rim lantern pillars
    for i in range(16):
        a = i * math.tau / 16 + 0.1
        px, pz = math.sin(a) * 26.5, math.cos(a) * 26.5
        cyl(f"Carnival_RimPole{i}", 0.09, 0.14, 3.7, indigo_l, (px, 1.85, pz), segs=8, smooth=True)
        torus(f"Carnival_RimPoleRing{i}", 0.16, 0.04, gold, (px, 0.15, pz), major_seg=14, minor_seg=5, smooth=True)
        sphere(f"Carnival_RimLamp{i}", 0.28, 0.34, 0.28, amber if i % 2 == 0 else teal_l, (px, 3.85, pz), segs=12, rings=8, smooth=True)
        cone(f"Carnival_RimRoof{i}", 0.38, 0.32, gold, (px, 4.26, pz), segs=8, smooth=True)
        sphere(f"Carnival_RimFinial{i}", 0.09, 0.12, 0.09, bright, (px, 4.5, pz), ico=True)
        leaf(f"Carnival_RimFlag{i}", 0.6, 0.24, 0.04, [red_l, teal_l, gold, rose][i % 4], (px, 4.05, pz), rot=(-0.3, 0, 2.2 + 0.5 * (i % 3)))

    # ------------------------------------------------------------ giant mask gate at (0, 0, -18)
    gz = -17.0
    # stepped entrance dais
    for k in range(3):
        box(f"Mask_Step{k}", (9.6 - k * 1.1, 0.26, 2.6 - k * 0.5), indigo_l if k % 2 else crimson_d, (0, 0.13 + k * 0.24, gz + 4.2 + k * 0.55), bevel=0.05, smooth=True)
    for sx in (-1, 1):
        box(f"Mask_Tower{sx}", (2.6, 9.6, 2.6), crimson, (sx * 5.2, 4.8, gz), bevel=0.12, smooth=True)
        box(f"Mask_TowerPanel{sx}", (1.1, 6.2, 0.16), cream_d, (sx * 5.2, 4.6, gz + 1.33))
        for k in range(3):
            star(f"Mask_TowerStar{sx}_{k}", 4, 0.22, 0.085, 0.1, teal_l if k % 2 else gold, (sx * 5.2, 2.2 + k * 1.9, gz + 1.42))
        box(f"Mask_TowerBand{sx}", (2.85, 0.42, 2.85), gold, (sx * 5.2, 7.7, gz), bevel=0.06)
        box(f"Mask_TowerCap{sx}", (3.0, 0.5, 3.0), indigo_l, (sx * 5.2, 9.62, gz), bevel=0.06)
        cone(f"Mask_TowerSpire{sx}", 0.75, 2.3, teal, (sx * 5.2, 11.0, gz), segs=8, smooth=True)
        sphere(f"Mask_TowerTopStar{sx}", 0.28, 0.28, 0.28, bright, (sx * 5.2, 12.32, gz), ico=True)
        box(f"Mask_TowerBanner{sx}", (0.62, 3.2, 0.08), teal if sx < 0 else crimson, (sx * 6.9, 6.4, gz + 1.1), rot=(0, 0.15 * sx, 0.04 * sx), bevel=0.03, smooth=True)
        star(f"Mask_TowerBannerStar{sx}", 4, 0.26, 0.1, 0.11, bright, (sx * 6.9, 6.9, gz + 1.15), rot=(0, 0.15 * sx, 0))
    box("Mask_Beam", (13.6, 1.55, 2.8), indigo_l, (0, 10.2, gz), bevel=0.1, smooth=True)
    box("Mask_BeamTrim", (13.9, 0.3, 0.3), gold, (0, 9.5, gz + 1.34))
    box("Mask_BeamTrimTop", (13.9, 0.26, 0.3), gold, (0, 10.92, gz + 1.34))
    for k in range(9):
        sphere(f"Mask_BeamBulb{k}", 0.12, 0.12, 0.12, amber if k % 2 == 0 else teal_l, (-5.6 + k * 1.4, 10.2, gz + 1.48), ico=True)
    # big smiling face
    cyl("Mask_FaceBack", 3.05, 3.05, 0.42, crimson_d, (0, 6.6, gz + 1.28), rot=(PI / 2, 0, 0), segs=32, smooth=True)
    cyl("Mask_Face", 2.92, 2.92, 0.42, cream, (0, 6.6, gz + 1.42), rot=(PI / 2, 0, 0), segs=32, smooth=True)
    torus("Mask_FaceRim", 2.95, 0.17, gold, (0, 6.6, gz + 1.66), rot=(PI / 2, 0, 0), major_seg=36, minor_seg=6, smooth=True)
    torus("Mask_FaceRimInner", 2.62, 0.05, bright, (0, 6.6, gz + 1.68), rot=(PI / 2, 0, 0), major_seg=36, minor_seg=4, smooth=True)
    # sun-ray crown of leaves behind the mask
    for k in range(14):
        a = k * math.tau / 14 + 0.12
        rr = 4.15
        leaf(f"Mask_CrownRay{k}", 1.15, 0.34, 0.08, gold if k % 2 == 0 else bright, (math.sin(a) * 2.5, 6.6 + math.cos(a) * 2.5, gz + 0.95), rot=(0, 0, -a + PI), )
    for sx in (-1, 1):
        crescent(f"Mask_Eye{sx}", 0.7, 0.4, 0.15, ink, (sx * 1.0, 7.3, gz + 1.74), rot=(0, 0, 1.57 if sx < 0 else -1.57), segs=14)
        sphere(f"Mask_EyeGlint{sx}", 0.08, 0.08, 0.04, bright, (sx * 0.86, 7.46, gz + 1.84), ico=True)
        cyl(f"Mask_Cheek{sx}", 0.4, 0.4, 0.08, red_l, (sx * 1.82, 6.48, gz + 1.7), rot=(PI / 2, 0, 0), segs=16, smooth=True)
        cone(f"Mask_Horn{sx}", 0.66, 2.4, red_l if sx < 0 else teal, (sx * 2.3, 9.55, gz + 1.1), rot=(0.1, 0, sx * -0.5), segs=8, smooth=True)
        torus(f"Mask_HornBand{sx}", 0.5, 0.07, gold, (sx * 2.5, 9.45, gz + 1.1), rot=(0, 0, sx * -0.5), major_seg=18, minor_seg=5, smooth=True)
        sphere(f"Mask_HornBell{sx}", 0.3, 0.3, 0.3, bright, (sx * 3.18, 10.62, gz + 1.1), ico=True)
    torus("Mask_Smile", 1.28, 0.22, ink, (0, 6.95, gz + 1.76), rot=(PI / 2, 0, 0), major_seg=26, minor_seg=6, arc=PI, smooth=True)
    for sx in (-1, 1):
        sphere(f"Mask_SmileCap{sx}", 0.25, 0.25, 0.15, red_l, (sx * 1.28, 6.95, gz + 1.76), ico=True)
    sphere("Mask_Nose", 0.22, 0.26, 0.2, red_l, (0, 6.95, gz + 1.78), ico=True)

    # ------------------------------------------------------------ big top tent at (-12, 0, -14)
    tx, tz = -12.0, -14.0
    cyl("Tent_Plinth", 6.25, 6.4, 0.3, indigo_l, (tx, 0.15, tz), segs=28, smooth=True)
    cyl("Tent_Walls", 5.8, 5.9, 2.8, crimson, (tx, 1.7, tz), segs=28, smooth=True)
    for i in range(14):
        if i % 2 == 0:
            a = i * math.tau / 14
            box(f"Tent_Stripe{i}", (1.28, 2.85, 0.2), cream, (tx + math.sin(a) * 5.84, 1.7, tz + math.cos(a) * 5.84), rot=(0, a, 0), bevel=0.04, smooth=True)
    # valance along walls top
    for i in range(20):
        a = i * math.tau / 20 + 0.08
        cone(f"Tent_Valance{i}", 0.42, 0.55, [cream, gold, teal][i % 3], (tx + math.sin(a) * 5.9, 3.06, tz + math.cos(a) * 5.9), rot=(PI, a, 0), segs=4)
    cone("Tent_Roof", 6.95, 5.5, cream, (tx, 5.85, tz), segs=28, smooth=True)
    for i in range(14):
        if i % 2 == 0:
            a = i * math.tau / 14
            box(f"Tent_RoofStripe{i}", (1.72, 0.16, 6.45), crimson, (tx + math.sin(a) * 1.55, 6.75, tz + math.cos(a) * 1.55), rot=(0.92, a, 0), bevel=0.04, smooth=True)
    torus("Tent_RoofRim", 6.92, 0.14, gold, (tx, 3.18, tz), major_seg=32, minor_seg=6, smooth=True)
    cyl("Tent_Mast", 0.12, 0.16, 2.7, gold, (tx, 9.65, tz), segs=10, smooth=True)
    box("Tent_Flag", (1.85, 0.98, 0.08), teal_l, (tx + 0.98, 10.45, tz), rot=(0, 0, -0.2), bevel=0.04, smooth=True)
    star("Tent_FlagStar", 4, 0.3, 0.11, 0.1, bright, (tx + 0.98, 10.45, tz + 0.06), rot=(0, 0, -0.2))
    sphere("Tent_TopStar", 0.44, 0.44, 0.44, bright, (tx, 11.25, tz), segs=14, rings=10, smooth=True)
    torus("Tent_TopHalo", 0.72, 0.045, gold, (tx, 11.25, tz), rot=(PI / 2, 0, 0), major_seg=22, minor_seg=5, smooth=True)
    # doorway with curtains
    box("Tent_DoorFrame", (3.1, 2.9, 0.32), gold, (tx, 1.55, tz + 5.88), bevel=0.06)
    box("Tent_Door", (2.65, 2.65, 0.3), ink, (tx, 1.45, tz + 5.93))
    box("Tent_CurtainL", (0.55, 2.55, 0.12), crimson, (tx - 1.12, 1.45, tz + 6.12), rot=(0, -0.25, 0), bevel=0.04, smooth=True)
    box("Tent_CurtainR", (0.55, 2.55, 0.12), crimson, (tx + 1.12, 1.45, tz + 6.12), rot=(0, 0.25, 0), bevel=0.04, smooth=True)
    torus("Tent_CurtainTieL", 0.22, 0.04, gold, (tx - 0.98, 1.6, tz + 6.2), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
    torus("Tent_CurtainTieR", 0.22, 0.04, gold, (tx + 0.98, 1.6, tz + 6.2), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
    box("Tent_Sign", (4.2, 1.1, 0.18), cream, (tx, 4.25, tz + 5.5), rot=(-0.32, 0, 0), bevel=0.05, smooth=True)
    box("Tent_SignFrame", (4.42, 1.32, 0.1), gold, (tx, 4.24, tz + 5.4), rot=(-0.32, 0, 0), bevel=0.04)
    for k in range(3):
        star(f"Tent_SignStar{k}", 4, 0.17, 0.065, 0.06, teal_l if k != 1 else bright, (tx + (k - 1) * 0.95, 4.32, tz + 5.62), rot=(-0.32, 0, 0))
    for i in range(8):
        a = -1.0 + i * 0.29
        cone(f"Tent_Bunting{i}", 0.3, 0.52, [red_l, teal_l, gold][i % 3], (tx + math.sin(a) * 5.95, 3.02 - abs(a) * 0.32, tz + math.cos(a) * 5.95), rot=(PI, 0, 0), segs=4)

    # ------------------------------------------------------------ side-show booth on the right
    bx, bz = 17.5, -12.5
    box("Booth_Body", (4.0, 2.5, 3.0), teal, (bx, 1.25, bz), rot=(0, -0.35, 0), bevel=0.08, smooth=True)
    for k in (-1, 0, 1):
        box(f"Booth_Stripe{k}", (0.62, 2.5, 0.14), cream, (bx + k * 1.05 * math.cos(-0.35), 1.25, bz + 1.52 + k * -1.05 * math.sin(-0.35)), rot=(0, -0.35, 0), bevel=0.03, smooth=True)
    box("Booth_Counter", (4.4, 0.22, 3.4), crimson, (bx, 2.55, bz), rot=(0, -0.35, 0), bevel=0.06, smooth=True)
    for k in range(6):
        x_off = (k - 2.5) * 0.72
        box(f"Booth_Awning{k}", (0.74, 0.12, 0.9), cream if k % 2 == 0 else crimson, (bx + x_off * math.cos(-0.35), 2.92, bz + 1.55 + x_off * -math.sin(-0.35)), rot=(0.3, -0.35, 0), bevel=0.03, smooth=True)
    cyl("Booth_AwningPostL", 0.08, 0.1, 1.35, gold, (bx - 1.85, 1.2, bz + 1.65), segs=7, smooth=True)
    cyl("Booth_AwningPostR", 0.08, 0.1, 1.35, gold, (bx + 1.45, 1.2, bz + 2.85), segs=7, smooth=True)
    box("Booth_Sign", (3.3, 0.85, 0.15), cream, (bx, 3.62, bz + 0.85), rot=(-0.1, -0.35, 0), bevel=0.05, smooth=True)
    star("Booth_SignStar", 6, 0.26, 0.1, 0.1, bright, (bx, 3.64, bz + 0.93), rot=(0, -0.35, 0))
    # hanging lanterns under the awning edge
    for k in range(4):
        x_off = (k - 1.5) * 0.95
        lx_, lz_ = bx + x_off * math.cos(-0.35), bz + 2.15 + x_off * -math.sin(-0.35)
        sphere(f"Booth_Lantern{k}", 0.15, 0.19, 0.15, amber, (lx_, 2.42, lz_), segs=12, rings=8, smooth=True)
        torus(f"Booth_LanternCage{k}", 0.17, 0.03, gold, (lx_, 2.42, lz_), major_seg=12, minor_seg=5, smooth=True)
    # giant prize teddy on the counter (stacked spheres)
    sphere("Booth_PrizeBody", 0.42, 0.46, 0.38, rose, (bx - 0.7, 3.0, bz + 1.9), segs=12, rings=8, smooth=True)
    sphere("Booth_PrizeHead", 0.32, 0.3, 0.3, rose, (bx - 0.7, 3.52, bz + 1.95), segs=12, rings=8, smooth=True)
    for sx in (-1, 1):
        sphere(f"Booth_PrizeEar{sx}", 0.14, 0.14, 0.1, rose, (bx - 0.7 + sx * 0.24, 3.78, bz + 1.92), segs=10, rings=7, smooth=True)
        sphere(f"Booth_PrizeEye{sx}", 0.045, 0.05, 0.03, ink, (bx - 0.7 + sx * 0.11, 3.56, bz + 2.22), ico=True)

    # ------------------------------------------------------------ lantern posts around plaza
    posts = [(-8, 6), (8.5, 6.5), (-10.5, -6), (10.5, -4.5), (-3, -12.5), (7, -13), (-18, 2), (18, 1)]
    for i, (px, pz) in enumerate(posts):
        cyl(f"Carnival_Post{i}", 0.08, 0.13, 4.6, gold, (px, 2.3, pz), segs=8, smooth=True)
        cone(f"Carnival_PostBase{i}", 0.2, 0.28, crimson, (px, 0.14, pz), segs=8, smooth=True)
        torus(f"Carnival_PostCollar{i}", 0.11, 0.035, bright, (px, 4.3, pz), major_seg=12, minor_seg=5, smooth=True)
        box(f"Carnival_PostArm{i}", (1.25, 0.09, 0.09), gold, (px + 0.45, 4.55, pz), bevel=0.025, smooth=True)
        torus(f"Carnival_PostScroll{i}", 0.15, 0.03, gold, (px + 0.3, 4.38, pz), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
        sphere(f"Carnival_PostLamp{i}", 0.3, 0.38, 0.3, amber, (px + 0.98, 4.18, pz), segs=14, rings=10, smooth=True)
        for k in range(4):
            a = k * PI / 2 + 0.4
            box(f"Carnival_PostCage{i}_{k}", (0.022, 0.44, 0.022), gold, (px + 0.98 + math.sin(a) * 0.3, 4.18, pz + math.cos(a) * 0.3))
        cone(f"Carnival_PostRoof{i}", 0.4, 0.32, crimson, (px + 0.98, 4.56, pz), segs=8, smooth=True)
        sphere(f"Carnival_PostFinial{i}", 0.08, 0.1, 0.08, bright, (px + 0.98, 4.76, pz), ico=True)
        leaf(f"Carnival_PostFlag{i}", 0.55, 0.2, 0.035, [red_l, teal_l, rose, gold][i % 4], (px, 4.16, pz), rot=(-0.2, 0, 2.1 + (i % 3) * 0.4))

    # ------------------------------------------------------------ giant comedic props
    # dice
    box("Carnival_DiceA", (1.55, 1.55, 1.55), cream, (15.5, 0.78, -7.5), rot=(0, 0.5, 0), bevel=0.16, smooth=True)
    # top face: one pip; front face: two pips; side face: three pips (following the die's Y-rotation)
    dc = (15.5, 0.78, -7.5)
    dux = (math.cos(0.5), 0.0, -math.sin(0.5))
    duz = (math.sin(0.5), 0.0, math.cos(0.5))
    dh = 0.765

    def dice_pip(name, normal, along, offset, along2=(0, 0, 0), offset2=0.0):
        p = (dc[0] + normal[0] * dh + along[0] * offset + along2[0] * offset2, dc[1] + normal[1] * dh + along[1] * offset + along2[1] * offset2, dc[2] + normal[2] * dh + along[2] * offset + along2[2] * offset2)
        sphere(name, 0.13, 0.07, 0.13, ink, p, ico=True, smooth=True)

    dice_pip("Carnival_DiceAPip0_0", (0, 1, 0), dux, 0.0)
    dice_pip("Carnival_DiceAPip1_0", duz, dux, 0.34, (0, 1, 0), -0.28)
    dice_pip("Carnival_DiceAPip1_1", duz, dux, -0.34, (0, 1, 0), 0.28)
    for k in (-1, 0, 1):
        dice_pip(f"Carnival_DiceAPip2_{k}", dux, duz, k * 0.4, (0, 1, 0), k * -0.22)
    box("Carnival_DiceB", (1.25, 1.25, 1.25), red_l, (17.6, 0.64, -4.9), rot=(0.2, -0.3, 0.1), bevel=0.13, smooth=True)
    for i, (ox, oy) in enumerate(((-0.32, -0.32), (0.32, 0.32))):
        sphere(f"Carnival_DiceBPip{i}", 0.12, 0.035, 0.12, white, (17.6 + ox * 0.86, 0.64 + 0.64 + oy * 0.86, -4.9 + 0.25), rot=(0.2, -0.3, 0.1), ico=True)
    # giant top hat
    cyl("Carnival_HatBrim", 1.45, 1.45, 0.15, ink, (-17.5, 0.12, -4.0), segs=24, smooth=True)
    cyl("Carnival_HatCrown", 0.92, 1.02, 1.95, ink, (-17.5, 1.12, -4.0), segs=20, smooth=True)
    torus("Carnival_HatBand", 1.0, 0.11, crimson, (-17.5, 0.46, -4.0), major_seg=24, minor_seg=6, smooth=True)
    star("Carnival_HatStar", 4, 0.3, 0.11, 0.1, bright, (-17.5, 1.22, -3.0), rot=(0.1, 0, 0))
    leaf("Carnival_HatFeather", 1.4, 0.38, 0.07, rose, (-17.0, 1.4, -4.2), rot=(-0.2, -0.5, 0.9))
    # gift boxes
    box("Carnival_GiftA", (1.35, 1.15, 1.35), teal, (14.0, 0.58, -13.2), rot=(0, 0.3, 0), bevel=0.1, smooth=True)
    box("Carnival_GiftRibbonA", (0.24, 1.18, 1.39), gold, (14.0, 0.58, -13.2), rot=(0, 0.3, 0))
    box("Carnival_GiftRibbonA2", (1.39, 1.18, 0.24), gold, (14.0, 0.58, -13.2), rot=(0, 0.3, 0))
    sphere("Carnival_GiftBowA", 0.26, 0.2, 0.22, gold, (14.0, 1.22, -13.2), ico=True)
    box("Carnival_GiftB", (0.95, 0.85, 0.95), crimson, (16.0, 0.42, -14.3), rot=(0, -0.4, 0), bevel=0.08, smooth=True)
    box("Carnival_GiftRibbonB", (0.18, 0.88, 0.99), cream, (16.0, 0.42, -14.3), rot=(0, -0.4, 0))
    sphere("Carnival_GiftBowB", 0.2, 0.16, 0.18, cream, (16.0, 0.92, -14.3), ico=True)
    # lollipop stars on sticks (left & right foreground)
    for i, (lx, lz, lh, c) in enumerate(((-15.2, 3.6, 5.2, teal_l), (-19.2, -11.5, 6.0, rose), (15.5, 4.2, 5.4, gold))):
        cyl(f"Carnival_LollyStick{i}", 0.08, 0.12, lh, white, (lx, lh / 2, lz), segs=8, smooth=True)
        star(f"Carnival_LollyStar{i}", 8, 1.1, 0.5, 0.26, c, (lx, lh + 0.7, lz), rot=(0, 0.2 * i, 0.15 * (i - 1)), smooth=True)
        sphere(f"Carnival_LollyCore{i}", 0.34, 0.34, 0.4, bright, (lx, lh + 0.7, lz + 0.06), ico=True)
        leaf(f"Carnival_LollyRibbon{i}", 0.9, 0.22, 0.04, crimson, (lx + 0.15, lh - 0.3, lz), rot=(0.1, 0, -0.9))
    # giant crescent moon set piece behind the stage, to the left
    crescent("Carnival_MoonProp", 3.0, 2.02, 0.55, bright, (-8.5, 8.2, -22), rot=(0, 0, 2.3), segs=22, smooth=True)
    for i in range(4):
        a = -0.6 + i * 0.42
        sphere(f"Carnival_MoonPropStar{i}", 0.26, 0.26, 0.2, bright, (-8.5 + math.cos(a) * 2.0 - 0.7, 8.2 + math.sin(a) * 2.0 + 0.3, -21.8), ico=True)

    # ------------------------------------------------------------ bunting strings between landmarks
    def bunting(name, p1, p2, sag, n, colors):
        for k in range(n + 1):
            t = k / n
            x = p1[0] + (p2[0] - p1[0]) * t
            z = p1[1] + (p2[1] - p1[1]) * t
            y = p1[2] + (p2[2] - p1[2]) * t - math.sin(t * PI) * sag
            if k < n:
                t2 = (k + 0.5) / n
                x2 = p1[0] + (p2[0] - p1[0]) * t2
                z2 = p1[1] + (p2[1] - p1[1]) * t2
                y2 = p1[2] + (p2[2] - p1[2]) * t2 - math.sin(t2 * PI) * sag
                dx, dz, dy = (p2[0] - p1[0]) / n, (p2[1] - p1[1]) / n, (p2[2] - p1[2]) / n - math.cos(t2 * PI) * PI * sag / n
                length = math.sqrt(dx * dx + dz * dz + dy * dy)
                box(f"{name}_Line{k}", (0.035, 0.035, length), ink, (x2, y2, z2), rot=(-math.asin(dy / max(0.01, length)), math.atan2(dx, dz), 0))
            leaf(f"{name}_Flag{k}", 0.55, 0.34, 0.035, colors[k % len(colors)], (x, y - 0.22, z), rot=(0.1, 0, PI), )

    bunting("Carnival_BuntingA", (-6.2, -8.5, 10.6), (-12.0, -14.0, 12.8), 2.2, 9, [red_l, cream, teal_l, gold])
    bunting("Carnival_BuntingB", (-12.0, -14.0, 12.6), (-18.0, -8.5, 7.0), 2.0, 9, [teal_l, cream, red_l, gold])
    bunting("Carnival_BuntingC", (6.4, -8.6, 10.8), (17.5, -12.5, 4.2), 2.4, 11, [gold, red_l, teal_l, rose])
    bunting("Carnival_BuntingD", (-9.0, 6.0, 4.7), (-18.0, 2.0, 4.7), 1.4, 8, [rose, cream, gold, teal_l])
    bunting("Carnival_BuntingE", (8.5, 6.5, 4.7), (18.0, 1.0, 4.7), 1.5, 8, [teal_l, gold, red_l, cream])

    # ------------------------------------------------------------ little ferris wheel (spinning crown at the back right)
    purple = mat("car_purple", "#7a3fb0", rough=0.62)
    ferris_root = empty("Carnival_FerrisRoot", (19.8, 0, -19.5), rot=(0, -0.5, 0))
    cyl("Ferris_Base", 2.5, 2.85, 0.34, indigo_l, (0, 0.17, 0), segs=16, smooth=True, parent=ferris_root)
    torus("Ferris_BaseRing", 2.58, 0.075, gold, (0, 0.35, 0), major_seg=24, minor_seg=5, smooth=True, parent=ferris_root)
    box("Ferris_Step", (1.5, 0.16, 0.62), crimson, (0, 0.4, 2.35), bevel=0.04, smooth=True, parent=ferris_root)
    for sz in (-1, 1):
        rod(f"Ferris_LegA{sz}", (-2.15, 0.3, sz * 0.75), (0, 5.4, sz * 0.46), 0.18, crimson, parent=ferris_root)
        rod(f"Ferris_LegB{sz}", (2.15, 0.3, sz * 0.75), (0, 5.4, sz * 0.46), 0.18, crimson, parent=ferris_root)
        box(f"Ferris_Brace{sz}", (2.15, 0.1, 0.1), gold, (0, 2.62, sz * 0.63), parent=ferris_root)
    cyl("Ferris_Axle", 0.22, 0.22, 1.5, gold, (0, 5.4, 0), rot=(PI / 2, 0, 0), segs=10, smooth=True, parent=ferris_root)
    ferris = empty("Carnival_FerrisWheel", (0, 5.4, 0), parent=ferris_root)
    torus("Ferris_RimOuter", 4.35, 0.16, gold, (0, 0, 0), rot=(PI / 2, 0, 0), major_seg=36, minor_seg=6, smooth=True, parent=ferris)
    torus("Ferris_RimInner", 3.55, 0.06, bright, (0, 0, 0), rot=(PI / 2, 0, 0), major_seg=32, minor_seg=5, smooth=True, parent=ferris)
    sphere("Ferris_Hub", 0.46, 0.46, 0.46, gold, (0, 0, 0), segs=14, rings=10, smooth=True, parent=ferris)
    sphere("Ferris_HubCore", 0.24, 0.24, 0.24, bright, (0, 0, 0.3), ico=True, parent=ferris)
    pod_cols = [crimson, teal_l, cream, rose, purple, gold, teal_l, crimson]
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        sx, sy = math.sin(a), math.cos(a)
        box(f"Ferris_Spoke{k}", (0.085, 4.15, 0.085), gold, (sx * 2.1, sy * 2.1, 0), rot=(0, 0, -a), parent=ferris)
        sphere(f"Ferris_Pod{k}", 0.42, 0.5, 0.5, pod_cols[k], (sx * 4.35, sy * 4.35, 0), rot=(0, 0, -a), segs=12, rings=8, smooth=True, parent=ferris)
        sphere(f"Ferris_PodLight{k}", 0.16, 0.16, 0.16, bright if k % 2 == 0 else amber, (sx * 4.35, sy * 4.35, 0.46), ico=True, parent=ferris)
        star(f"Ferris_PodStar{k}", 4, 0.16, 0.06, 0.05, gold, (sx * 4.78, sy * 4.78, 0), rot=(0, 0, -a), parent=ferris)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        sphere(f"Ferris_RimBulb{k}", 0.15, 0.15, 0.15, amber, (math.sin(a) * 4.35, math.cos(a) * 4.35, 0.18), segs=10, rings=8, smooth=True, parent=ferris)
    sphere("Ferris_TopStar", 0.22, 0.28, 0.22, bright, (0, 9.95, 0), ico=True, parent=ferris_root)
    leaf("Ferris_Flag", 1.1, 0.42, 0.05, teal_l, (0.12, 9.9, 0), rot=(0, 0, -PI / 2 + 0.15), parent=ferris_root)

    # ------------------------------------------------------------ calliope band cart at the left edge of the plaza
    band = empty("Carnival_BandRoot", (-12.4, 0, -2.4), rot=(0, 0.85, 0))
    box("Band_Bed", (3.05, 0.55, 1.5), crimson, (0, 0.92, 0), bevel=0.1, smooth=True, parent=band)
    box("Band_TrimTop", (3.12, 0.1, 1.56), gold, (0, 1.22, 0), bevel=0.03, parent=band)
    box("Band_TrimLow", (3.12, 0.09, 1.56), gold, (0, 0.62, 0), bevel=0.03, parent=band)
    box("Band_Floor", (2.82, 0.1, 1.34), wood, (0, 1.3, 0), parent=band)
    sphere("Band_Star", 0.2, 0.2, 0.08, bright, (0, 0.95, 0.77), parent=band)
    star("Band_StarFront", 6, 0.24, 0.095, 0.07, bright, (0, 0.95, 0.78), parent=band)
    for sx in (-1, 1):
        for sz in (-1, 1):
            tx_, tz_ = sx * 1.0, sz * 0.84
            torus(f"Band_Wheel{sx}_{sz}", 0.48, 0.085, gold, (tx_, 0.5, tz_), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=6, smooth=True, parent=band)
            sphere(f"Band_WheelHub{sx}_{sz}", 0.14, 0.14, 0.14, crimson, (tx_, 0.5, tz_), ico=True, parent=band)
            box(f"Band_SpokeA{sx}_{sz}", (0.055, 0.86, 0.055), wood, (tx_, 0.5, tz_), parent=band)
            box(f"Band_SpokeB{sx}_{sz}", (0.86, 0.055, 0.055), wood, (tx_, 0.5, tz_), parent=band)
            cyl(f"Band_Post{sx}_{sz}", 0.045, 0.06, 2.15, gold, (sx * 1.3, 2.36, sz * 0.62), segs=7, smooth=True, parent=band)
            sphere(f"Band_PostFinial{sx}_{sz}", 0.07, 0.09, 0.07, bright, (sx * 1.3, 3.48, sz * 0.62), ico=True, parent=band)
    box("Band_Canopy", (3.16, 0.15, 1.72), cream, (0, 3.5, 0), bevel=0.04, smooth=True, parent=band)
    for k, c in enumerate((crimson, teal, gold)):
        box(f"Band_CanopyStripe{k}", (3.18, 0.06, 0.38), c, (0, 3.59, -0.55 + k * 0.55), parent=band)
    box("Band_Valance", (3.02, 0.26, 0.06), crimson, (0, 3.28, 0.84), parent=band)
    box("Band_ValanceTrim", (3.04, 0.06, 0.08), gold, (0, 3.14, 0.86), parent=band)
    for k in range(5):
        sphere(f"Band_Bulb{k}", 0.1, 0.1, 0.1, amber if k % 2 == 0 else teal_l, (-1.2 + k * 0.6, 3.2, 0.9), ico=True, parent=band)
    for k, h_ in enumerate((0.95, 1.2, 1.45, 1.7, 1.45, 1.2, 0.95)):
        px_ = -1.2 + k * 0.4
        cyl(f"Band_Pipe{k}", 0.105, 0.13, h_, gold if k % 2 == 0 else bright, (px_, 1.95 + h_ / 2, -0.38), segs=10, smooth=True, parent=band)
        torus(f"Band_PipeMouth{k}", 0.11, 0.035, crimson, (px_, 1.95 + h_, -0.38), major_seg=12, minor_seg=5, smooth=True, parent=band)
    cyl("Band_Drum", 0.4, 0.4, 0.66, cream, (1.46, 1.42, 0.28), rot=(PI / 2, 0, 0), segs=14, smooth=True, parent=band)
    for k, sz_ in enumerate((-0.03, 0.59)):
        torus(f"Band_DrumHoop{k}", 0.41, 0.04, crimson, (1.46, 1.42, sz_), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, smooth=True, parent=band)
    torus("Band_CymbalA", 0.26, 0.035, gold, (-1.42, 1.62, 0.28), rot=(PI / 2 - 0.25, 0, 0), major_seg=16, minor_seg=5, smooth=True, parent=band)
    torus("Band_CymbalB", 0.24, 0.035, gold, (-1.32, 1.74, 0.32), rot=(PI / 2 + 0.15, 0.2, 0), major_seg=16, minor_seg=5, smooth=True, parent=band)
    cone("Band_Bell", 0.22, 0.28, gold, (0.2, 2.58, 0.62), segs=8, smooth=True, parent=band)
    sphere("Band_BellClapper", 0.07, 0.07, 0.07, crimson, (0.2, 2.42, 0.62), ico=True, parent=band)
    for k, lx_ in enumerate((-1.05, 1.05)):
        box(f"Band_LanternChain{k}", (0.028, 0.3, 0.028), gold, (lx_, 3.08, 0.86), parent=band)
        sphere(f"Band_Lantern{k}", 0.14, 0.18, 0.14, amber, (lx_, 2.78, 0.86), segs=10, rings=8, smooth=True, parent=band)
        torus(f"Band_LanternCage{k}", 0.16, 0.026, gold, (lx_, 2.78, 0.86), major_seg=12, minor_seg=5, smooth=True, parent=band)

    # ------------------------------------------------------------ giant fanned playing cards near the right rim
    cards = empty("Carnival_CardsRoot", (11.8, 0, 4.8), rot=(0, -0.5, 0))
    for k, (cx_, cz_, rz_, col_, pip_) in enumerate(((-1.6, 0.42, -0.24, teal, teal_l), (1.6, 0.42, 0.24, crimson, crimson), (0.0, 0.0, 0.0, ink, purple))):
        box(f"Cards_Back{k}", (2.28, 3.2, 0.09), gold, (cx_, 1.55, cz_ - 0.03), rot=(-0.04, 0, rz_), bevel=0.05, smooth=True, parent=cards)
        box(f"Cards_Face{k}", (2.12, 3.04, 0.1), cream, (cx_, 1.55, cz_), rot=(-0.04, 0, rz_), bevel=0.05, smooth=True, parent=cards)
        box(f"Cards_BorderT{k}", (1.74, 0.06, 0.08), col_, (cx_, 2.86, cz_ + 0.04), rot=(-0.04, 0, rz_), parent=cards)
        box(f"Cards_BorderB{k}", (1.74, 0.06, 0.08), col_, (cx_, 0.24, cz_ + 0.04), rot=(-0.04, 0, rz_), parent=cards)
        box(f"Cards_BorderL{k}", (0.06, 2.68, 0.08), col_, (cx_ - 0.84, 1.55, cz_ + 0.04), rot=(-0.04, 0, rz_), parent=cards)
        box(f"Cards_BorderR{k}", (0.06, 2.68, 0.08), col_, (cx_ + 0.84, 1.55, cz_ + 0.04), rot=(-0.04, 0, rz_), parent=cards)
        star(f"Cards_PipBig{k}", 4, 0.56, 0.26, 0.07, pip_, (cx_, 1.65, cz_ + 0.07), rot=(-0.04, 0, rz_), parent=cards)
        for sx in (-1, 1):
            star(f"Cards_PipCorner{sx}_{k}", 4, 0.16, 0.07, 0.06, pip_, (cx_ + sx * 0.58, 1.55 + sx * 0.85, cz_ + 0.07), rot=(-0.04, 0, rz_), parent=cards)
        box(f"Cards_Support{k}", (0.9, 0.12, 0.6), wood, (cx_, 0.06, cz_), rot=(0, 0, rz_), bevel=0.03, parent=cards)

    # ------------------------------------------------------------ guy ropes, stakes and pennants around the big top
    tent_x, tent_z = -12.0, -14.0
    for k, ang_ in enumerate((-2.55, -1.95, -1.35, 1.35, 1.95, 2.55)):
        p_roof = (tent_x + math.sin(ang_) * 6.78, 3.28, tent_z + math.cos(ang_) * 6.78)
        p_stake = (tent_x + math.sin(ang_) * 8.2, 0.24, tent_z + math.cos(ang_) * 8.2)
        rod(f"Tent_Rope{k}", p_roof, p_stake, 0.06, cream)
        cyl(f"Tent_Stake{k}", 0.07, 0.095, 0.62, wood, (p_stake[0], 0.26, p_stake[2]), rot=(0.18 * math.cos(ang_), 0, -0.18 * math.sin(ang_)), segs=7, smooth=True)
        sphere(f"Tent_StakeCap{k}", 0.1, 0.12, 0.1, gold, (p_stake[0], 0.6, p_stake[2]), ico=True)
        leaf(f"Tent_Pennant{k}", 0.62, 0.26, 0.035, [red_l, teal_l, gold, rose][k % 4], ((p_roof[0] + p_stake[0]) * 0.5, 1.85, (p_roof[2] + p_stake[2]) * 0.5), rot=(0.1, 0, PI * 0.5 + ang_))

    export_glb("scene_carnival.glb", OUT)


# =============================================================================
# DAWN
# =============================================================================
def build_dawn():
    reset()
    rng = random.Random(606)
    meadow = mat("dawn_meadow", "#617052", rough=0.94)
    meadow_l = mat("dawn_meadowl", "#7c8c66", rough=0.94)
    hill = mat("dawn_hill", "#4a5a46", rough=0.94, surf="foliage")
    dirt = mat("dawn_dirt", "#b89b74", rough=0.94)
    stone = mat("dawn_stone", "#9a9286", rough=0.88)
    stone_d = mat("dawn_stoned", "#7a746a", rough=0.9)
    bark = mat("dawn_bark", "#543c2d", rough=0.88)
    bark_d = mat("dawn_barkd", "#3e2b20", rough=0.9)
    leaf_m = mat("dawn_leaf", "#63804e", rough=0.88)
    leaf_m2 = mat("dawn_leaf2", "#859c63", rough=0.86)
    leaf_m3 = mat("dawn_leaf3", "#4f6e48", rough=0.88)
    plaster = mat("dawn_plaster", "#ecd9b8", rough=0.86)
    plaster_d = mat("dawn_plasterd", "#d8c09a", rough=0.88)
    roof = mat("dawn_roof", "#b05a3c", rough=0.84)
    roof_d = mat("dawn_roofd", "#8e452e", rough=0.86)
    window = mat("dawn_window", "#ffd98a", emit="#ffd98a", emit_strength=1.85)
    frame = mat("dawn_frame", "#6d4c32", rough=0.86)
    wood = mat("dawn_wood", "#75543a", rough=0.86)
    wood_d = mat("dawn_woodd", "#573d2a", rough=0.88)
    flower_m = [mat("dawn_fl1", "#f4d67e", rough=0.8, emit="#f4d67e", emit_strength=0.22), mat("dawn_fl2", "#ee94aa", rough=0.8), mat("dawn_fl3", "#f7f2e6", rough=0.8), mat("dawn_fl4", "#b696ee", rough=0.8, emit="#b696ee", emit_strength=0.15)]
    smoke = mat("dawn_smoke", "#e2dcd8", rough=0.95, alpha=0.42)
    hay = mat("dawn_hay", "#d8b666", rough=0.94)
    copper = mat("dawn_copper", "#c07a4a", rough=0.6, metal=0.4)
    shortening = mat("dawn_pie", "#e0b06a", rough=0.85)
    gold = mat("dawn_gold", "#e0ab46", rough=0.35, metal=0.62)
    bright = mat("dawn_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.5)

    def height(x, z):
        d = math.sqrt(x * x + (z * 1.05) ** 2)
        rolling = 0.55 * math.sin(x * 0.13 + 0.4) * math.cos(z * 0.15 - 0.3) + 0.35 * math.sin((x + z) * 0.09)
        rim = smoothstep(16, 42, d) * (4.6 + 1.9 * math.sin(x * 0.12 + 2.0) + 1.3 * math.cos(z * 0.16))
        clearing = smoothstep(8, 20, d)
        return (rolling * clearing) + rim

    def col(cx, cz):
        x, z = cx * 90, cz * 80
        dline = abs((z - 4.0) * 0.86 + (x + 2.5) * 0.5)
        if dline < 2.0 and -16 < x < 11 and -8 < z < 12:
            return 1
        if math.sqrt(x * x + z * z) > 24:
            return 2
        return 0 if (int(x * 0.12 + z * 0.15) % 3 != 0) else 3

    bm = bm_terrain(90, 80, 72, 64, height, col)
    make_mesh_multi("Dawn_Terrain", bm, [meadow, dirt, hill, meadow_l], smooth=False)

    # extra distant rolling ridges framing the horizon
    for i, (sx, sz, sw, sh, sd, ry) in enumerate(((-34, -28, 22, 2.6, 12, 0.1), (30, -30, 24, 3.0, 13, -0.15), (42, 4, 18, 2.4, 10, 0.4), (-42, 6, 19, 2.2, 10, -0.35), (2, -42, 26, 3.2, 13, 0.0))):
        y = height(sx, sz)
        sphere(f"Dawn_Ridge{i}", sw, sh, sd, hill, (sx, y - sh * 0.25, sz), rot=(0, ry, 0), segs=16, rings=8, smooth=True)

    # ------------------------------------------------------------ lone tree at (9, 0, -5)
    tx, tz = 9.0, -5.0
    cyl("Dawn_TreeTrunk0", 0.44, 0.64, 2.7, bark, (tx, 1.28, tz), rot=(0.05, 0, 0.12), segs=12, smooth=True)
    cyl("Dawn_TreeTrunk1", 0.31, 0.45, 2.3, bark, (tx + 0.32, 3.3, tz - 0.1), rot=(-0.08, 0, -0.2), segs=12, smooth=True)
    torus("Dawn_TreeKnot", 0.36, 0.12, bark_d, (tx - 0.2, 1.5, tz + 0.3), rot=(1.3, 0.3, 0.2), major_seg=16, minor_seg=6, smooth=True)
    branches = [(tx - 1.15, 3.95, tz + 0.2, 0.8, 0.06), (tx + 1.35, 4.15, tz - 0.3, -0.8, 0.05), (tx + 0.1, 4.45, tz + 0.9, 0.15, 0.45), (tx - 0.4, 4.35, tz - 0.9, 0.2, -0.5)]
    for i, (bx, by, bz, ang, tilt) in enumerate(branches):
        cyl(f"Dawn_TreeBranch{i}", 0.12, 0.22, 1.95, bark, (bx, by, bz), rot=(tilt, 0, ang), segs=8, smooth=True)
        sphere(f"Dawn_TreeBranchTip{i}", 0.14, 0.13, 0.14, bark, (bx + math.sin(ang) * 0.75, by + 0.5 + tilt * 0.5, bz), ico=True)
    canopies = [(tx - 1.75, 5.05, tz + 0.4, 1.95), (tx + 1.95, 5.25, tz - 0.3, 2.15), (tx + 0.2, 6.2, tz + 0.8, 2.45), (tx + 0.3, 5.65, tz - 1.25, 1.85), (tx - 0.62, 6.65, tz - 0.4, 1.75), (tx + 1.0, 6.55, tz + 1.25, 1.55), (tx - 1.3, 6.1, tz - 0.9, 1.45), (tx + 0.9, 6.9, tz - 0.4, 1.35)]
    for i, (lx, ly, lz, lr) in enumerate(canopies):
        sphere(f"Dawn_TreeCanopy{i}", lr, lr * 0.68, lr, [leaf_m, leaf_m2, leaf_m3][i % 3], (lx, ly, lz), segs=14, rings=9, smooth=True)
    for i in range(6):
        a = i * math.tau / 6 + 0.2
        cone(f"Dawn_TreeRoot{i}", 0.23, 1.25, bark, (tx + math.sin(a) * 0.62, 0.18, tz + math.cos(a) * 0.62), rot=(math.cos(a) * 0.95, 0, -math.sin(a) * 0.95), segs=7, smooth=True)
    # swing with two ropes
    cyl("Dawn_SwingRopeL", 0.028, 0.028, 1.95, wood, (tx + 1.18, 3.18, tz + 0.08), segs=6, smooth=True)
    cyl("Dawn_SwingRopeR", 0.028, 0.028, 1.95, wood, (tx + 1.68, 3.24, tz + 0.08), rot=(0, 0, -0.05), segs=6, smooth=True)
    box("Dawn_SwingSeat", (0.95, 0.085, 0.32), wood, (tx + 1.43, 2.21, tz + 0.08), bevel=0.03, smooth=True)
    for sx in (-1, 1):
        cyl(f"Dawn_SwingRopeKnot{sx}", 0.035, 0.035, 0.12, wood_d, (tx + 1.43 + sx * 0.42, 2.24, tz + 0.08), segs=6, smooth=True)
    # tiny birdhouse
    box("Dawn_Birdhouse", (0.34, 0.34, 0.34), plaster_d, (tx - 0.55, 2.4, tz + 0.38), bevel=0.04, smooth=True)
    cone("Dawn_BirdhouseRoof", 0.32, 0.26, roof, (tx - 0.55, 2.7, tz + 0.38), segs=4, smooth=True)
    cyl("Dawn_BirdhouseHole", 0.07, 0.07, 0.05, mat("dawn_void", "#221a20", rough=0.9), (tx - 0.55, 2.4, tz + 0.57), rot=(PI / 2, 0, 0), segs=10)

    # ------------------------------------------------------------ cottage at (-11, 0, -13)
    hx, hz = -11.0, -13.0
    box("Dawn_HouseWalls", (5.4, 2.9, 4.2), plaster, (hx, 1.45, hz), bevel=0.07, smooth=True)
    box("Dawn_HouseFoundation", (5.6, 0.42, 4.4), mat("dawn_plinth", "#8c8172", rough=0.9), (hx, 0.21, hz), bevel=0.05)
    box("Dawn_HouseBeam", (5.46, 0.16, 4.26), wood, (hx, 1.0, hz), bevel=0.03)
    for sx in (-1, 1):
        box(f"Dawn_HouseCorner{sx}_A", (0.2, 2.95, 0.2), wood, (hx + sx * 2.62, 1.45, hz + 2.02), bevel=0.03)
        box(f"Dawn_HouseCorner{sx}_B", (0.2, 2.95, 0.2), wood, (hx + sx * 2.62, 1.45, hz - 2.02), bevel=0.03)
        box(f"Dawn_HouseRoof{sx}", (3.65, 0.26, 4.95), roof, (hx + sx * 1.42, 3.72, hz), rot=(0, 0, sx * -0.62), bevel=0.06, smooth=True)
        for k in range(3):
            box(f"Dawn_HouseRoofTile{sx}_{k}", (0.5, 0.1, 4.99), roof_d, (hx + sx * (1.55 + k * 0.42), 3.26 + k * 0.27, hz), rot=(0, 0, sx * -0.62), )
        box(f"Dawn_HouseGable{sx}", (0.16, 1.2, 4.2), plaster_d, (hx + sx * 2.66, 3.15, hz))
        box(f"Dawn_HouseShutterA{sx}", (0.28, 0.78, 0.09), wood_d, (hx + sx * 1.65 - 0.55, 1.8, hz + 2.16))
        box(f"Dawn_HouseShutterB{sx}", (0.28, 0.78, 0.09), wood_d, (hx + sx * 1.65 + 0.55, 1.8, hz + 2.16))
    # roof ridge cap
    box("Dawn_HouseRidge", (0.34, 0.22, 5.0), roof_d, (hx, 4.84, hz), bevel=0.06, smooth=True)
    sphere("Dawn_HouseRidgeFinial", 0.2, 0.26, 0.2, gold, (hx, 5.02, hz + 2.45), ico=True)
    # chimney with cap & smoke
    box("Dawn_HouseChimney", (0.78, 2.0, 0.78), stone, (hx - 1.3, 4.45, hz - 0.8), bevel=0.05, smooth=True)
    box("Dawn_HouseChimneyTop", (0.98, 0.22, 0.98), stone_d, (hx - 1.3, 5.55, hz - 0.8), bevel=0.05, smooth=True)
    box("Dawn_HouseChimneyCap", (0.82, 0.1, 0.82), stone, (hx - 1.3, 5.86, hz - 0.8), rot=(0.1, 0, 0.02))
    for i, (sx, sy, sz, r) in enumerate(((hx - 1.52, 6.22, hz - 0.9, 0.58), (hx - 1.18, 7.0, hz - 0.62, 0.78), (hx - 0.72, 7.85, hz - 0.92, 0.96), (hx - 0.25, 8.72, hz - 0.6, 1.05))):
        sphere(f"Dawn_Smoke{i}", r, r * 0.8, r, smoke, (sx, sy, sz), segs=16, rings=10, smooth=True)
    # door & windows
    box("Dawn_HouseDoorFrame", (1.15, 2.0, 0.12), wood_d, (hx + 0.2, 1.0, hz + 2.11), bevel=0.04)
    box("Dawn_HouseDoor", (0.92, 1.82, 0.14), wood, (hx + 0.2, 0.94, hz + 2.14), bevel=0.04, smooth=True)
    for k in range(3):
        box(f"Dawn_HouseDoorPlank{k}", (0.035, 1.78, 0.15), wood_d, (hx - 0.08 + k * 0.28, 0.94, hz + 2.145))
    sphere("Dawn_HouseDoorKnob", 0.055, 0.055, 0.04, gold, (hx + 0.52, 0.95, hz + 2.22), ico=True)
    box("Dawn_HouseDoorStep", (1.35, 0.18, 0.55), stone_d, (hx + 0.2, 0.09, hz + 2.42), bevel=0.04, smooth=True)
    for i, wx in enumerate((hx - 1.65, hx + 1.65)):
        box(f"Dawn_HouseWindow{i}", (0.82, 0.74, 0.14), window, (wx, 1.85, hz + 2.11), bevel=0.03)
        box(f"Dawn_HouseWindowFrameV{i}", (0.085, 0.88, 0.18), wood, (wx, 1.85, hz + 2.12))
        box(f"Dawn_HouseWindowFrameH{i}", (0.96, 0.085, 0.18), wood, (wx, 1.85, hz + 2.12))
        box(f"Dawn_HouseWindowSill{i}", (1.05, 0.1, 0.26), wood_d, (wx, 1.4, hz + 2.19), bevel=0.025)
        for k in range(3):
            sphere(f"Dawn_HouseWindowFlower{i}_{k}", 0.085, 0.07, 0.085, [flower_m[1], flower_m[0], flower_m[3]][k], (wx - 0.25 + k * 0.25, 1.5, hz + 2.22), ico=True)
    # firewood stack & lantern by the door
    for k in range(5):
        cyl(f"Dawn_Firewood{k}", 0.09, 0.09, 0.8, wood_d if k % 2 else wood, (hx - 2.2, 0.26 + (k // 2) * 0.16, hz + 2.3 - (k % 2) * 0.18), rot=(PI / 2, 0, 0.05), segs=7, smooth=True)
    box("Dawn_LanternPost", (0.09, 2.1, 0.09), wood_d, (hx + 1.25, 1.45, hz + 2.55), bevel=0.025)
    box("Dawn_LanternArm", (0.55, 0.07, 0.07), wood_d, (hx + 1.0, 2.46, hz + 2.55), bevel=0.02)
    sphere("Dawn_Lantern", 0.16, 0.2, 0.16, window, (hx + 0.72, 2.22, hz + 2.55), segs=12, rings=8, smooth=True)
    torus("Dawn_LanternCage", 0.18, 0.028, gold, (hx + 0.72, 2.22, hz + 2.55), major_seg=14, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ stone well at (-5.5, 0, -6.5)
    wx, wz = -5.5, -6.5
    cyl("Dawn_WellRing", 0.95, 1.05, 0.95, stone, (wx, 0.46, wz), segs=16, smooth=True)
    torus("Dawn_WellRim", 0.95, 0.11, stone_d, (wx, 0.96, wz), major_seg=20, minor_seg=6, smooth=True)
    sphere("Dawn_WellWater", 0.78, 0.06, 0.78, cyan_w := mat("dawn_water", "#8fd8e8", emit="#8fd8e8", emit_strength=0.8), (wx, 0.72, wz), ico=True)
    for sx in (-1, 1):
        box(f"Dawn_WellPost{sx}", (0.14, 2.0, 0.14), wood, (wx + sx * 0.82, 1.55, wz), bevel=0.035, smooth=True)
    cyl("Dawn_WellAxle", 0.07, 0.07, 1.9, wood_d, (wx, 2.15, wz), rot=(0, 0, PI / 2), segs=8, smooth=True)
    for sx in (-1, 1):
        box(f"Dawn_WellRoof{sx}", (1.35, 0.13, 1.6), roof, (wx + sx * 0.5, 2.78, wz), rot=(0, 0, sx * -0.58), bevel=0.04, smooth=True)
    torus("Dawn_WellCrank", 0.18, 0.04, wood_d, (wx + 1.0, 2.15, wz + 0.12), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
    cyl("Dawn_WellRope", 0.018, 0.018, 1.0, mat("dawn_wellrope", "#c9a86e", rough=0.9), (wx + 0.2, 1.7, wz + 0.05), segs=5)
    cyl("Dawn_WellBucket", 0.16, 0.13, 0.24, wood, (wx + 0.2, 1.1, wz + 0.05), segs=10, smooth=True)
    torus("Dawn_WellBucketHoop", 0.162, 0.022, stone_d, (wx + 0.2, 1.18, wz + 0.05), major_seg=12, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ fence along path
    for i in range(1, 9):
        fx = -9.5 + i * 1.22
        fz = 8.4 - i * 0.7
        fy = height(fx, fz)
        cyl(f"Dawn_FencePost{i}", 0.075, 0.095, 1.12, wood, (fx, fy + 0.48, fz), segs=8, smooth=True)
        sphere(f"Dawn_FencePostCap{i}", 0.085, 0.07, 0.085, wood_d, (fx, fy + 1.06, fz), ico=True)
        if i < 8:
            nfz = 8.4 - (i + 1) * 0.7
            nfy = height(fx + 1.22, nfz)
            box(f"Dawn_FenceRailTop{i}", (1.34, 0.085, 0.065), wood, (fx + 0.61, (fy + nfy) / 2 + 0.72, fz - 0.35), rot=(0, 0.52, math.atan2(nfy - fy, 1.22)))
            box(f"Dawn_FenceRailLow{i}", (1.34, 0.075, 0.06), wood_d, (fx + 0.61, (fy + nfy) / 2 + 0.38, fz - 0.35), rot=(0, 0.52, math.atan2(nfy - fy, 1.22)))
    # stepping stones along path
    for i in range(14):
        t = i / 13
        sx = -10.5 + t * 14.5
        sz = 9.2 - t * 8.4 + math.sin(t * 7.5) * 0.7
        sy = height(sx, sz)
        s = rng.uniform(0.5, 0.8)
        sphere(f"Dawn_PathStep{i}", s, 0.12, s * 0.78, stone if i % 3 else stone_d, (sx, sy + 0.05, sz), rot=(0, rng.uniform(0, 3), 0), ico=True)

    # ------------------------------------------------------------ flower garden, bushes, extra trees
    def orchard_tree(name, x, z, size=1.0, fruit=None):
        y = height(x, z)
        cyl(f"{name}_Trunk", 0.24 * size, 0.36 * size, 2.1 * size, bark, (x, y + 1.05 * size, z), rot=(0.05, 0, 0.08), segs=10, smooth=True)
        for i, (ox, oy, oz, r) in enumerate(((0, 2.3, 0, 1.55), (-1.0, 2.0, 0.35, 1.15), (1.05, 2.05, -0.25, 1.2), (0.2, 2.95, -0.45, 1.1), (0.5, 2.35, 0.75, 1.0))):
            sphere(f"{name}_Leaf{i}", r * size, r * 0.74 * size, r * size, [leaf_m, leaf_m2, leaf_m3][i % 3], (x + ox * size, y + oy * size, z + oz * size), segs=14, rings=9, smooth=True)
        if fruit:
            for i in range(7):
                a = i * 2.1
                rr = 1.2 * size
                sphere(f"{name}_Fruit{i}", 0.12 * size, 0.12 * size, 0.12 * size, fruit, (x + math.cos(a) * rr * 0.9, y + (2.0 + (i % 3) * 0.45) * size, z + math.sin(a) * rr * 0.75), ico=True)

    orchard_tree("Dawn_TreeLeft", -17.5, -1.5, 0.86, mat("dawn_apple", "#e06a4a", rough=0.6, emit="#e06a4a", emit_strength=0.15))
    orchard_tree("Dawn_TreeRight", 17.0, -14.0, 0.92)
    orchard_tree("Dawn_TreeFar", -6.5, -21.0, 0.78)
    orchard_tree("Dawn_TreeEast", 22.0, 4.5, 0.72)
    # bushes around the house & tree
    for i, (bx, bz, br) in enumerate(((-14.2, -11.0, 1.0), (-8.0, -10.6, 0.85), (-13.2, -15.8, 1.1), (6.0, -7.2, 0.9), (11.6, -3.4, 0.8), (-3.5, -1.8, 0.75), (12.6, -7.6, 0.85), (2.0, -14.5, 1.0))):
        by = height(bx, bz)
        for k in range(3):
            a = k * 2.1 + i
            sphere(f"Dawn_Bush{i}_{k}", br * (0.9 - k * 0.14), br * 0.62 * (0.9 - k * 0.12), br * (0.9 - k * 0.14), [leaf_m, leaf_m2, leaf_m3][k % 3], (bx + math.cos(a) * br * 0.42, by + br * 0.42, bz + math.sin(a) * br * 0.35), segs=12, rings=8, smooth=True)
        if i % 2 == 0:
            for k in range(3):
                sphere(f"Dawn_BushBerry{i}_{k}", 0.09, 0.09, 0.09, flower_m[1], (bx + (k - 1) * br * 0.3, by + br * 0.62, bz + br * 0.42), ico=True)

    # haystacks
    sphere("Dawn_HaystackA", 1.65, 1.4, 1.65, hay, (-15.5, height(-15.5, -8.5) + 0.78, -8.5), segs=16, rings=10, smooth=True)
    sphere("Dawn_HaystackB", 1.15, 1.05, 1.15, mat("dawn_hay2", "#cba658", rough=0.94), (-17.4, height(-17.4, -10.4) + 0.58, -10.4), segs=14, rings=10, smooth=True)
    for i, (fx, fz, fh) in enumerate(((-13.8, -7.2, 1.3), (-14.3, -8.0, 1.1), (-13.2, -8.6, 1.25), (-16.9, -6.8, 1.2))):
        cone(f"Dawn_WheatSheaf{i}", 0.3, fh, hay, (fx, height(fx, fz) + fh / 2, fz), segs=7, smooth=True)
        torus(f"Dawn_WheatTie{i}", 0.2, 0.035, mat("dawn_tie", "#b08a5c", rough=0.9), (fx, height(fx, fz) + fh * 0.55, fz), major_seg=12, minor_seg=5, smooth=True)

    # rocks & grass tufts & flowers
    for i in range(26):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(7, 29)
        x, z = math.sin(a) * r, math.cos(a) * r * 0.85
        y = height(x, z)
        if abs(x) < 4 and -3 < z < 4:
            continue
        s = rng.uniform(0.25, 0.82)
        sphere(f"Dawn_Rock{i}", s, s * 0.55, s * 0.85, stone if i % 3 else stone_d, (x, y + s * 0.22, z), rot=(rng.uniform(-0.2, 0.2), rng.uniform(0, 3), 0), ico=True)
    for i in range(120):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(4.5, 31)
        x, z = math.sin(a) * r, math.cos(a) * r * 0.85
        y = height(x, z)
        if math.sqrt((x - 5.6) ** 2 + (z + 0.8) ** 2) < 2.2 or math.sqrt((x - 7.2) ** 2 + (z + 2) ** 2) < 2.6:
            continue
        m = flower_m[i % 4]
        h = rng.uniform(0.18, 0.38)
        if i % 5 == 0:
            for k in range(4):
                fa = k * PI / 2 + 0.3
                leaf(f"Dawn_FlowerBlade{i}_{k}", 0.26, 0.07, 0.02, leaf_m, (x, y, z), rot=(0.3 * math.cos(fa), 0.3 * math.sin(fa), fa))
        cyl(f"Dawn_FlowerStem{i}", 0.018, 0.024, h, leaf_m, (x, y + h / 2, z), segs=5, smooth=True)
        sphere(f"Dawn_FlowerHead{i}", 0.075, 0.055, 0.075, m, (x, y + h + 0.03, z), ico=True)
    for i in range(60):
        a = rng.uniform(0, math.tau)
        r = rng.uniform(5, 30)
        x, z = math.sin(a) * r, math.cos(a) * r * 0.85
        y = height(x, z)
        if abs(x) < 3.5 and -3 < z < 9:
            continue
        h = rng.uniform(0.22, 0.5)
        cone(f"Dawn_Grass{i}", 0.055, h, leaf_m2 if i % 2 else leaf_m3, (x, y + h / 2, z), rot=(rng.uniform(-0.25, 0.25), 0, rng.uniform(-0.25, 0.25)), segs=4, smooth=True)
    # a wooden bench and fence gap stones near the house
    box("Dawn_BenchSeat", (1.8, 0.12, 0.5), wood, (-8.6, 0.62, -11.8), rot=(0, 0.2, 0), bevel=0.04, smooth=True)
    box("Dawn_BenchBack", (1.8, 0.42, 0.1), wood, (-8.76, 0.95, -12.0), rot=(0.18, 0.2, 0), bevel=0.035, smooth=True)
    for sx in (-1, 1):
        box(f"Dawn_BenchLeg{sx}", (0.14, 0.62, 0.44), wood_d, (-8.6 + sx * 0.72, 0.32, -11.8), rot=(0, 0.2, 0), bevel=0.03, smooth=True)
    # flower pots along the house wall
    for i, px in enumerate((hx - 2.1, hx + 2.3)):
        cyl(f"Dawn_Pot{i}", 0.26, 0.2, 0.4, mat("dawn_pot", "#c2694a", rough=0.88), (px, 0.32, hz + 2.3), segs=10, smooth=True)
        torus(f"Dawn_PotRim{i}", 0.27, 0.04, mat("dawn_potd", "#a4553b", rough=0.88), (px, 0.53, hz + 2.3), major_seg=14, minor_seg=5, smooth=True)
        for k in range(4):
            a = k * 1.57 + 0.4
            sphere(f"Dawn_PotLeaf{i}_{k}", 0.16, 0.12, 0.16, leaf_m2, (px + math.cos(a) * 0.14, 0.66 + (k % 2) * 0.08, hz + 2.3 + math.sin(a) * 0.14), segs=10, rings=7, smooth=True)
        for k in range(3):
            sphere(f"Dawn_PotFlower{i}_{k}", 0.085, 0.065, 0.085, flower_m[(i + k) % 4], (px + (k - 1) * 0.15, 0.86, hz + 2.32), ico=True)

    # ------------------------------------------------------------ windmill on the far rise
    mill_cream = mat("dawn_millcream", "#f1e5ca", rough=0.82)
    mill_roof = mat("dawn_millroof", "#7c3a2c", rough=0.84)
    mill_band = mat("dawn_millband", "#7a5536", rough=0.86)
    mx_, mz_ = 14.2, -19.5
    my_ = height(mx_, mz_)
    mill = empty("Dawn_MillRoot", (mx_, my_ - 0.25, mz_), rot=(0, -0.62, 0))
    cyl("Mill_Plinth", 2.0, 2.35, 1.0, stone, (0, 0.5, 0), segs=14, smooth=True, parent=mill)
    torus("Mill_PlinthRing", 2.05, 0.09, gold, (0, 1.0, 0), major_seg=20, minor_seg=5, smooth=True, parent=mill)
    cyl("Mill_Tower", 1.25, 1.85, 5.4, mill_cream, (0, 3.86, 0), segs=14, smooth=True, parent=mill)
    torus("Mill_BandLow", 1.72, 0.07, mill_band, (0, 1.45, 0), major_seg=18, minor_seg=5, smooth=True, parent=mill)
    torus("Mill_BandHigh", 1.32, 0.07, mill_band, (0, 6.1, 0), major_seg=18, minor_seg=5, smooth=True, parent=mill)
    box("Mill_Door", (0.76, 1.45, 0.14), wood_d, (0, 1.68, 1.72), rot=(-0.14, 0, 0), bevel=0.04, smooth=True, parent=mill)
    box("Mill_DoorFrame", (0.98, 0.16, 0.18), gold, (0, 2.42, 1.6), parent=mill)
    for k, (wyy_, wzz_) in enumerate(((3.15, 1.42), (4.72, 1.26))):
        box(f"Mill_Window{k}", (0.55, 0.62, 0.15), window, (0, wyy_, wzz_), parent=mill)
        box(f"Mill_WindowBarV{k}", (0.07, 0.7, 0.17), wood_d, (0, wyy_, wzz_ + 0.02), parent=mill)
        box(f"Mill_WindowBarH{k}", (0.66, 0.07, 0.17), wood_d, (0, wyy_, wzz_ + 0.02), parent=mill)
    cyl("Mill_Gallery", 1.95, 1.95, 0.15, wood, (0, 4.05, 0), segs=16, parent=mill)
    torus("Mill_GalleryRail", 1.95, 0.05, gold, (0, 4.62, 0), major_seg=20, minor_seg=5, smooth=True, parent=mill)
    for k in range(8):
        a = k * math.tau / 8
        box(f"Mill_GalleryPost{k}", (0.06, 0.58, 0.06), gold, (math.sin(a) * 1.95, 4.34, math.cos(a) * 1.95), parent=mill)
    cone("Mill_Cap", 1.9, 1.65, mill_roof, (0, 7.38, 0), segs=14, smooth=True, parent=mill)
    torus("Mill_CapRing", 1.82, 0.08, gold, (0, 6.62, 0), major_seg=20, minor_seg=5, smooth=True, parent=mill)
    sphere("Mill_Finial", 0.18, 0.24, 0.18, gold, (0, 8.3, 0), ico=True, parent=mill)
    cyl("Mill_HubHousing", 0.34, 0.42, 0.9, wood_d, (0, 6.95, 1.5), rot=(PI / 2, 0, 0), segs=10, smooth=True, parent=mill)
    mill_blades = empty("Dawn_Windmill", (0, 6.95, 2.0), parent=mill)
    sphere("Mill_Hub", 0.36, 0.36, 0.3, gold, (0, 0, 0), segs=12, rings=8, smooth=True, parent=mill_blades)
    for k in range(4):
        ang = k * math.pi / 2 + 0.35
        dirx, diry = math.sin(ang), math.cos(ang)
        perpx, perpy = math.cos(ang), -math.sin(ang)
        box(f"Mill_Spar{k}", (0.16, 4.3, 0.12), wood_d, (dirx * 2.15, diry * 2.15, 0), rot=(0, 0, -ang), bevel=0.03, parent=mill_blades)
        box(f"Mill_Sail{k}", (0.82, 3.05, 0.055), mill_cream, (dirx * 2.55 + perpx * 0.46, diry * 2.55 + perpy * 0.46, 0.07), rot=(0, 0, -ang), parent=mill_blades)
        for b_, rr_ in enumerate((1.45, 2.6, 3.75)):
            box(f"Mill_Batten{k}_{b_}", (0.9, 0.06, 0.09), mill_band, (dirx * rr_ + perpx * 0.46, diry * rr_ + perpy * 0.46, 0.1), rot=(0, 0, -ang), parent=mill_blades)
    box("Mill_TailPole", (0.12, 0.12, 2.4), wood_d, (0, 6.6, -1.85), rot=(0.35, 0, 0), parent=mill)
    box("Mill_TailVane", (0.08, 1.0, 0.72), mill_cream, (0, 6.15, -2.85), rot=(-0.5, 0, 0), bevel=0.03, parent=mill)

    # ------------------------------------------------------------ scarecrow and vegetable garden beside the cottage
    dawn_soil = mat("dawn_soil", "#5b4532", rough=0.95)
    dawn_teal = mat("dawn_teal", "#2f6f73", rough=0.82)
    dawn_burlap = mat("dawn_burlap", "#d8b882", rough=0.9)
    dawn_straw = mat("dawn_straw", "#d5b269", rough=0.9)
    dawn_pumpkin = mat("dawn_pumpkin", "#d87a3a", rough=0.78, emit="#d87a3a", emit_strength=0.14)
    garden_base = height(-8.2, -8.4)
    for k, gx_ in enumerate((-9.25, -8.15, -7.05)):
        box(f"Garden_Bed{k}", (0.92, 0.16, 2.25), dawn_soil, (gx_, garden_base + 0.08, -8.4), bevel=0.05, smooth=True)
        for j in range(4):
            gz_ = -9.42 + j * 0.66
            sphere(f"Garden_Cabbage{k}_{j}", 0.2, 0.16, 0.2, leaf_m2 if (k + j) % 2 == 0 else leaf_m, (gx_ + math.sin(k * 1.7 + j) * 0.08, garden_base + 0.24, gz_), segs=10, rings=7, smooth=True)
            sphere(f"Garden_CabbageCore{k}_{j}", 0.1, 0.09, 0.1, leaf_m3, (gx_, garden_base + 0.33, gz_), ico=True)
    for k, (px_, pz_) in enumerate(((-7.0, -9.1), (-7.2, -8.5), (-6.95, -7.7))):
        sphere(f"Garden_Pumpkin{k}", 0.28, 0.2, 0.28, dawn_pumpkin, (px_, garden_base + 0.24, pz_), segs=12, rings=8, smooth=True)
        cyl(f"Garden_PumpkinStem{k}", 0.03, 0.045, 0.14, leaf_m3, (px_, garden_base + 0.45, pz_), segs=5)
    sx_, sz_ = -10.55, -8.2
    sy_ = height(sx_, sz_)
    cyl("Scarecrow_Post", 0.08, 0.1, 2.75, wood, (sx_, sy_ + 1.38, sz_), segs=7, smooth=True)
    box("Scarecrow_Crossbar", (1.9, 0.09, 0.09), wood, (sx_, sy_ + 2.02, sz_), bevel=0.02)
    box("Scarecrow_Coat", (0.98, 1.15, 0.36), dawn_teal, (sx_, sy_ + 1.62, sz_), rot=(0.05, 0, 0.06), bevel=0.07, smooth=True)
    box("Scarecrow_PatchA", (0.28, 0.3, 0.04), mill_cream, (sx_ - 0.18, sy_ + 1.55, sz_ + 0.19), rot=(0.05, 0, 0.2), bevel=0.02)
    box("Scarecrow_PatchB", (0.24, 0.24, 0.04), copper, (sx_ + 0.2, sy_ + 1.82, sz_ + 0.18), rot=(0.05, 0, -0.15), bevel=0.02)
    for sx in (-1, 1):
        box(f"Scarecrow_Sleeve{sx}", (0.62, 0.24, 0.28), dawn_teal, (sx_ + sx * 0.74, sy_ + 2.0, sz_), rot=(0, 0, sx * -0.06), bevel=0.05, smooth=True)
        leaf(f"Scarecrow_StrawHand{sx}", 0.42, 0.18, 0.06, dawn_straw, (sx_ + sx * 1.02, sy_ + 2.0, sz_ + 0.02), rot=(0, 0, sx * -1.1))
    sphere("Scarecrow_Head", 0.31, 0.32, 0.29, dawn_burlap, (sx_, sy_ + 2.7, sz_), segs=14, rings=10, smooth=True)
    for sx in (-1, 1):
        sphere(f"Scarecrow_Eye{sx}", 0.045, 0.045, 0.035, wood_d, (sx_ + sx * 0.1, sy_ + 2.75, sz_ + 0.25), ico=True)
    box("Scarecrow_Smile", (0.15, 0.03, 0.03), wood_d, (sx_, sy_ + 2.61, sz_ + 0.27), bevel=0.01)
    cyl("Scarecrow_HatBrim", 0.52, 0.55, 0.06, dawn_straw, (sx_, sy_ + 2.96, sz_), segs=16, smooth=True)
    cone("Scarecrow_HatCrown", 0.27, 0.38, dawn_straw, (sx_, sy_ + 3.16, sz_), segs=10, smooth=True)
    torus("Scarecrow_HatBand", 0.5, 0.045, dawn_teal, (sx_, sy_ + 3.0, sz_), major_seg=16, minor_seg=5, smooth=True)
    leaf("Scarecrow_NeckStraw", 0.4, 0.42, 0.05, dawn_straw, (sx_, sy_ + 2.36, sz_ - 0.02), rot=(PI, 0, 0))

    # ------------------------------------------------------------ laundry line with fluttering clothes by the cottage
    lp1 = (-8.55, 2.45, -11.25)
    lp2 = (-4.15, 2.55, -12.6)
    pole_base = height(-4.15, -12.6)
    cyl("Laundry_Pole", 0.07, 0.095, 2.65, wood_d, (-4.15, pole_base + 1.28, -12.6), segs=8, smooth=True)
    sphere("Laundry_PoleCap", 0.11, 0.13, 0.11, gold, (-4.15, pole_base + 2.62, -12.6), ico=True)
    box("Laundry_PoleArm", (0.7, 0.07, 0.07), wood_d, (-4.38, pole_base + 2.48, -12.58), rot=(0, 0.5, 0))
    mid_ = ((lp1[0] + lp2[0]) * 0.5, (lp1[1] + lp2[1]) * 0.5 - 0.38, (lp1[2] + lp2[2]) * 0.5)
    rod("Laundry_RopeA", lp1, mid_, 0.035, mill_cream)
    rod("Laundry_RopeB", mid_, lp2, 0.035, mill_cream)
    cloth_cols = [mill_cream, dawn_teal, mat("dawn_rosecloth", "#d68596", rough=0.84), copper, mill_cream]
    for k in range(5):
        t_ = 0.18 + k * 0.16
        if t_ < 0.5:
            u_ = t_ / 0.5
            cxp = lp1[0] + (mid_[0] - lp1[0]) * u_
            cyp = lp1[1] + (mid_[1] - lp1[1]) * u_
            czp = lp1[2] + (mid_[2] - lp1[2]) * u_
        else:
            u_ = (t_ - 0.5) / 0.5
            cxp = mid_[0] + (lp2[0] - mid_[0]) * u_
            cyp = mid_[1] + (lp2[1] - mid_[1]) * u_
            czp = mid_[2] + (lp2[2] - mid_[2]) * u_
        cw_ = 0.52 if k != 2 else 0.72
        ch_ = 0.7 if k != 2 else 1.05
        box(f"Laundry_Cloth{k}", (cw_, ch_, 0.045), cloth_cols[k], (cxp, cyp - ch_ * 0.5 - 0.03, czp + 0.03), rot=(0.06, 0.15 * (k - 2), 0.04 * (k - 2)), bevel=0.025, smooth=True)
        box(f"Laundry_Pin{k}", (0.035, 0.1, 0.05), wood_d, (cxp - cw_ * 0.3, cyp + 0.02, czp + 0.03))
        box(f"Laundry_PinB{k}", (0.035, 0.1, 0.05), wood_d, (cxp + cw_ * 0.3, cyp + 0.02, czp + 0.03))

    # ------------------------------------------------------------ hay cart resting near the haystacks
    cart_base = height(-16.0, -4.8)
    cart = empty("Dawn_CartRoot", (-16.0, cart_base, -4.8), rot=(0, 0.5, 0))
    box("Cart_Bed", (2.6, 0.22, 1.35), wood, (0, 0.82, 0), bevel=0.05, smooth=True, parent=cart)
    for sz in (-0.64, 0.64):
        box(f"Cart_Side{sz}", (2.62, 0.48, 0.09), wood_d, (0, 1.02, sz), bevel=0.03, parent=cart)
    for sx in (-1, 1):
        box(f"Cart_End{sx}", (0.09, 0.46, 1.3), wood_d, (sx * 1.27, 1.02, 0), bevel=0.03, parent=cart)
        rod(f"Cart_Shaft{sx}", (sx * 1.25, 0.78, 0.36), (sx * 2.85, 0.42, 0.42), 0.09, wood_d, parent=cart)
    for sz in (-0.8, 0.8):
        torus(f"Cart_Wheel{sz}", 0.62, 0.085, wood_d, (0, 0.6, sz), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=6, smooth=True, parent=cart)
        sphere(f"Cart_Hub{sz}", 0.16, 0.16, 0.16, copper, (0, 0.6, sz), ico=True, parent=cart)
        box(f"Cart_SpokeA{sz}", (0.07, 1.08, 0.07), wood, (0, 0.6, sz), parent=cart)
        box(f"Cart_SpokeB{sz}", (1.08, 0.07, 0.07), wood, (0, 0.6, sz), parent=cart)
    sphere("Cart_HayA", 1.18, 0.82, 0.78, hay, (0, 1.52, 0), segs=16, rings=10, smooth=True, parent=cart)
    sphere("Cart_HayB", 0.82, 0.6, 0.68, mat("dawn_hay2", "#cba658", rough=0.94), (0.52, 1.92, 0.08), segs=14, rings=9, smooth=True, parent=cart)
    rod("Cart_Pitchfork", (0.9, 1.3, 0.35), (2.35, 2.85, 0.48), 0.06, wood, parent=cart)
    box("Cart_ForkHead", (0.55, 0.08, 0.08), gold, (2.4, 2.9, 0.48), rot=(0, 0.0, 0.58), parent=cart)
    for sx in (-1, 0, 1):
        cone(f"Cart_ForkTine{sx}", 0.04, 0.38, gold, (2.62 + sx * 0.1, 3.08 - abs(sx) * 0.03, 0.48 + sx * 0.12), rot=(0.2 * sx, 0, -0.35), segs=5, parent=cart)

    # ---- sculpt pass: one living oak, orchard crowns in leaf, meadow tufts
    fuse("Dawn_TreeWood", r"^Dawn_Tree(Trunk|Branch|Root)\d$|^Dawn_TreeBranchTip\d$", voxel=0.085, smooth=3, tris=3600)
    rough(r"^Dawn_TreeWood$", 0.05, 0.35, cuts=0)
    foliate(r"^Dawn_TreeCanopy\d$", 13, 0.33, limit=300)
    foliate(r"^Dawn_Tree(Left|Right|Far|East)_Leaf\d$", 18, 0.25, limit=190)
    foliate(r"^Dawn_Bush\d_\d$", 34, 0.16, limit=170)
    tufts(r"^Dawn_Grass\d+$", blades=7)
    rough(r"^Dawn_Haystack[AB]$", 0.09, 0.35, cuts=1)

    export_glb("scene_dawn.glb", OUT)


if __name__ == "__main__":
    # optional filter after the output folder, e.g. `-- out astolfo giovanni`
    for build, args in (
        (build_valley, ()),
        (build_ascent, ()),
        (build_archive, ()),
        (build_shore, ()),
        (build_carnival, ()),
        (build_dawn, ()),
    ):
        if wanted(build.__name__, *args):
            build(*args)

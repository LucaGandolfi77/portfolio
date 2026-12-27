"""Blender 5.3 prop & hero-object builder (v2, refined models) for L'INVENTARIO DELLA LUNA."""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (  # noqa: E402
    box, cone, crescent, cyl, drop, empty, export_glb, find, fuse, leaf, mat, out_dir, reset, sheet, sphere, star,
    torus, tube, wanted, wrap,
)

OUT = out_dir()
PI = math.pi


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

PALETTE = ["#f0e3c6", "#2f7d80", "#e0a94a", "#8a2f34", "#2a3a6c", "#bf7244", "#f4ead2", "#70835a"]


def build_carro():
    reset(tol=0.0022, ao=0.5)
    lacquer = mat("carro_lacquer", "#2f2233", rough=0.45, metal=0.2)
    lacquer_l = mat("carro_lacquerl", "#463249", rough=0.45, metal=0.2)
    ox = mat("carro_ox", "#7a2230", rough=0.58)
    ox_l = mat("carro_oxl", "#96303a", rough=0.55)
    gold = mat("carro_gold", "#e0ab46", rough=0.3, metal=0.72, emit="#e0ab46", emit_strength=0.15)
    bright = mat("carro_bright", "#ffe1a0", emit="#ffe1a0", emit_strength=1.55, metal=0.25)
    amber = mat("carro_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.85)
    glass = mat("carro_glass", "#ffe8bd", rough=0.15, alpha=0.4)
    ember = mat("carro_ember", "#ff8a2a", emit="#ff8a2a", emit_strength=1.75)
    wood = mat("carro_wood", "#5f4029", rough=0.8)
    teal = mat("carro_teal", "#1f676b", rough=0.6)
    leather = mat("carro_leather", "#4b3020", rough=0.82)
    dark = mat("carro_dark", "#1d1826", rough=0.78)

    # ------------------------------------------------------------ hull / deck (top at y = 1.11)
    box("Carro_Deck", (1.92, 0.22, 4.4), lacquer, (0, 1.0, 0), bevel=0.05, smooth=True)
    for i in range(7):
        box(f"Carro_DeckPlank{i}", (1.84, 0.025, 0.09), lacquer_l, (0, 1.115, -1.8 + i * 0.6))
    for sx in (-1, 1):
        box(f"Carro_DeckTrim{sx}", (0.08, 0.075, 4.44), gold, (sx * 0.95, 1.12, 0), bevel=0.02)
        # bulwark panels with scroll ornaments
        box(f"Carro_Side{sx}", (0.14, 0.62, 3.9), ox, (sx * 0.95, 1.45, -0.1), bevel=0.04, smooth=True)
        box(f"Carro_SideTrim{sx}", (0.17, 0.085, 3.94), gold, (sx * 0.95, 1.78, -0.1), bevel=0.025)
        box(f"Carro_SideTrimLow{sx}", (0.16, 0.07, 3.94), gold, (sx * 0.95, 1.13, -0.1), bevel=0.02)
        for i, oz in enumerate((-1.55, -0.52, 0.52, 1.55)):
            torus(f"Carro_SideScroll{sx}_{i}", 0.17, 0.032, gold, (sx * 1.035, 1.45, oz), rot=(0, PI / 2, 0), major_seg=18, minor_seg=5, smooth=True)
            star(f"Carro_SideStar{sx}_{i}", 4, 0.075, 0.028, 0.03, bright, (sx * 1.045, 1.45, oz), rot=(0, sx * PI / 2, 0))
        # balustrade posts + rail
        for i, oz in enumerate((-1.9, -0.65, 0.65, 1.9)):
            cyl(f"Carro_RailPost{sx}_{i}", 0.03, 0.038, 0.34, gold, (sx * 0.95, 1.95, oz), segs=7, smooth=True)
            sphere(f"Carro_RailFinial{sx}_{i}", 0.05, 0.055, 0.05, bright, (sx * 0.95, 2.14, oz), ico=True)
        cyl(f"Carro_RailBar{sx}", 0.028, 0.028, 3.95, gold, (sx * 0.95, 2.1, -0.02), rot=(PI / 2, 0, 0), segs=8, smooth=True)

    # ------------------------------------------------------------ prow (+z)
    box("Carro_ProwLow", (1.82, 0.34, 0.9), ox, (0, 1.55, 2.45), rot=(0.55, 0, 0), bevel=0.05, smooth=True)
    box("Carro_ProwMid", (1.44, 0.28, 0.8), ox_l, (0, 2.05, 3.05), rot=(0.75, 0, 0), bevel=0.05, smooth=True)
    box("Carro_ProwTrim", (1.52, 0.085, 0.14), gold, (0, 2.2, 3.36), rot=(0.75, 0, 0), bevel=0.02)
    # prow sun with radiating star rays
    sphere("Carro_ProwSunDisc", 0.31, 0.31, 0.1, gold, (0, 2.62, 3.44), ico=True)
    sphere("Carro_ProwSun", 0.24, 0.24, 0.13, bright, (0, 2.62, 3.52), ico=True)
    for i in range(8):
        a = i * math.tau / 8
        leaf(f"Carro_ProwRay{i}", 0.2, 0.085, 0.04, bright, (math.cos(a) * 0.26, 2.62 + math.sin(a) * 0.26, 3.44), rot=(0, 0, a - PI / 2))
    cone("Carro_ProwSpire", 0.11, 0.8, gold, (0, 3.12, 3.6), rot=(-0.25, 0, 0), segs=8, smooth=True)
    star("Carro_ProwStar", 6, 0.14, 0.055, 0.06, bright, (0, 3.56, 3.7), rot=(-0.25, 0, 0))
    sphere("Carro_ProwStarCore", 0.055, 0.055, 0.055, bright, (0, 3.56, 3.71), ico=True)

    # ------------------------------------------------------------ stern (-z)
    box("Carro_Stern", (1.9, 1.5, 0.22), ox, (0, 1.9, -2.15), bevel=0.055, smooth=True)
    box("Carro_SternTrim", (2.0, 0.1, 0.26), gold, (0, 2.68, -2.15), bevel=0.03)
    box("Carro_SternTrimLow", (2.0, 0.08, 0.26), gold, (0, 1.2, -2.15), bevel=0.025)
    sphere("Carro_SternSunDisc", 0.5, 0.5, 0.09, gold, (0, 2.0, -2.28), ico=True)
    sphere("Carro_SternSun", 0.36, 0.36, 0.1, amber, (0, 2.0, -2.33), ico=True)
    for i in range(12):
        a = i * math.tau / 12
        leaf(f"Carro_SternRay{i}", 0.28, 0.11, 0.04, gold, (math.cos(a) * 0.5, 2.0 + math.sin(a) * 0.5, -2.28), rot=(0, 0, a - PI / 2))
    torus("Carro_SternHalo", 0.68, 0.04, gold, (0, 2.0, -2.26), rot=(PI / 2, 0, 0), major_seg=24, minor_seg=6, smooth=True)

    # ------------------------------------------------------------ throne & canopy posts
    box("Carro_ThroneBase", (1.26, 0.19, 0.98), ox, (0, 1.6, -1.25), bevel=0.045, smooth=True)
    box("Carro_ThroneSeat", (0.98, 0.16, 0.8), ox_l, (0, 1.66, -1.25), bevel=0.045, smooth=True)
    box("Carro_ThroneBack", (1.0, 1.42, 0.16), ox, (0, 2.38, -1.72), bevel=0.05, smooth=True)
    box("Carro_ThroneBackTrim", (1.08, 0.13, 0.2), gold, (0, 3.1, -1.72), bevel=0.03)
    for sx in (-1, 1):
        box(f"Carro_ThroneBackTrimSide{sx}", (0.09, 1.4, 0.2), gold, (sx * 0.5, 2.38, -1.72), bevel=0.025)
        box(f"Carro_ThroneArm{sx}", (0.14, 0.52, 0.72), gold, (sx * 0.54, 1.95, -1.25), bevel=0.04, smooth=True)
        sphere(f"Carro_ThroneArmFinial{sx}", 0.085, 0.09, 0.085, bright, (sx * 0.54, 2.24, -0.92), ico=True)
    star("Carro_ThroneSun", 8, 0.25, 2.0 * 0.045, 0.09, bright, (0, 2.56, -1.62))
    # canopy frame behind throne
    for sx in (-1, 1):
        cyl(f"Carro_CanopyPost{sx}", 0.04, 0.05, 2.1, gold, (sx * 0.72, 2.7, -1.95), segs=8, smooth=True)
    box("Carro_CanopyBar", (1.62, 0.09, 0.09), gold, (0, 3.8, -1.95), bevel=0.025)
    for i, cx in enumerate((-0.72, 0.0, 0.72)):
        sphere(f"Carro_CanopyFinial{i}", 0.08, 0.1, 0.08, bright if i == 1 else gold, (cx, 3.95, -1.95), ico=True)
    # swag valance (teal cloth with gold fringe)
    box("Carro_CanopySwagA", (0.62, 0.26, 0.045), teal, (-0.36, 3.62, -1.86), rot=(0, 0, 0.1), bevel=0.02, smooth=True)
    box("Carro_CanopySwagB", (0.62, 0.26, 0.045), teal, (0.36, 3.62, -1.86), rot=(0, 0, -0.1), bevel=0.02, smooth=True)

    # ------------------------------------------------------------ lantern poles
    for i, (lx, lz) in enumerate(((-0.82, 1.55), (0.82, 1.55), (-0.82, -0.55), (0.82, -0.55))):
        cyl(f"Carro_LampPole{i}", 0.036, 0.05, 1.86, gold, (lx, 2.04, lz), segs=8, smooth=True)
        torus(f"Carro_LampPoleBase{i}", 0.06, 0.028, bright, (lx, 1.17, lz), major_seg=12, minor_seg=5, smooth=True)
        torus(f"Carro_LampBand{i}", 0.045, 0.018, bright, (lx, 2.75, lz), major_seg=12, minor_seg=5, smooth=True)
        cone(f"Carro_LampRoof{i}", 0.16, 0.15, gold, (lx, 3.32, lz), segs=8, smooth=True)
        sphere(f"Carro_LampFinial{i}", 0.04, 0.055, 0.04, bright, (lx, 3.43, lz), ico=True)
        sphere(f"Carro_LampCore{i}", 0.11, 0.15, 0.11, amber, (lx, 3.03, lz), segs=12, rings=8, smooth=True)
        for k in range(6):
            a = k * math.tau / 6
            box(f"Carro_LampBar{i}_{k}", (0.018, 0.26, 0.018), gold, (lx + math.sin(a) * 0.115, 3.03, lz + math.cos(a) * 0.115), rot=(0, a, 0))
        torus(f"Carro_LampCageTop{i}", 0.12, 0.02, gold, (lx, 3.16, lz), major_seg=12, minor_seg=5, smooth=True)
        torus(f"Carro_LampCageBottom{i}", 0.11, 0.02, gold, (lx, 2.9, lz), major_seg=12, minor_seg=5, smooth=True)
        cone(f"Carro_LampDrop{i}", 0.055, 0.14, gold, (lx, 2.82, lz), rot=(PI, 0, 0), segs=6, smooth=True)
        # small side brackets
        box(f"Carro_LampBracket{i}", (0.12, 0.05, 0.05), gold, (lx - (0.06 if lx > 0 else -0.06), 2.86, lz))

    # ------------------------------------------------------------ wheels
    for side, sx in (("L", -1), ("R", 1)):
        wheel = empty(f"Carro_Wheel{side}", (sx * 1.12, 0.72, -0.1))
        torus(f"Carro_Wheel{side}_Rim", 0.68, 0.085, gold, (0, 0, 0), rot=(0, 0, PI / 2), major_seg=26, minor_seg=8, smooth=True, parent=wheel)
        torus(f"Carro_Wheel{side}_RimInner", 0.57, 0.035, bright, (0, 0, 0), rot=(0, 0, PI / 2), major_seg=24, minor_seg=6, smooth=True, parent=wheel)
        sphere(f"Carro_Wheel{side}_Hub", 0.19, 0.19, 0.19, ember, (0, 0, 0), segs=14, rings=10, smooth=True, parent=wheel)
        torus(f"Carro_Wheel{side}_HubRing", 0.21, 0.04, gold, (0, 0, 0), rot=(0, 0, PI / 2), major_seg=16, minor_seg=6, smooth=True, parent=wheel)
        for k in range(8):
            ang = k * PI / 8
            box(f"Carro_Wheel{side}_Spoke{k}", (0.06, 1.26, 0.075), wood, (0, 0, 0), rot=(ang, 0, 0), bevel=0.02, parent=wheel)
        for k in range(4):
            a = k * PI / 2 + 0.35
            tube(f"Carro_Wheel{side}_Flame{k}", [(0, math.cos(a + d) * r, math.sin(a + d) * r) for d, r in ((0, 0.7), (0.14, 0.84), (0.34, 0.9), (0.52, 0.86))],
                 [0.05, 0.065, 0.04, 0.004], ember, parent=wheel, flat=0.6)

    # ------------------------------------------------------------ harness pole + shafts
    cyl("Carro_HarnessPole", 0.075, 0.095, 3.4, gold, (0, 1.12, 3.45), rot=(PI / 2, 0, 0), segs=10, smooth=True)
    for sx in (-1, 1):
        cyl(f"Carro_HarnessShaft{sx}", 0.05, 0.06, 3.1, wood, (sx * 0.55, 1.1, 3.2), rot=(PI / 2, 0, 0), segs=8, smooth=True)
        cyl(f"Carro_HarnessLink{sx}", 0.045, 0.045, 0.5, gold, (sx * 0.55, 1.1, 1.8), rot=(PI / 2, 0, 0), segs=7, smooth=True)
        torus(f"Carro_HarnessRing{sx}", 0.13, 0.032, bright, (sx * 0.55, 1.12, 4.68), major_seg=16, minor_seg=6, smooth=True)
        sphere(f"Carro_HarnessStar{sx}", 0.07, 0.07, 0.05, bright, (sx * 0.55, 1.26, 4.05), ico=True)
    box("Carro_HarnessBar", (1.5, 0.1, 0.12), gold, (0, 1.12, 4.55), bevel=0.035, smooth=True)

    # ------------------------------------------------------------ teal banners with gold stars
    for sx in (-1, 1):
        box(f"Carro_Banner{sx}", (0.06, 0.98, 0.5), teal, (sx * 1.03, 2.2, -1.5), bevel=0.02, smooth=True)
        box(f"Carro_BannerTrim{sx}", (0.07, 0.1, 0.52), gold, (sx * 1.03, 1.74, -1.5))
        star(f"Carro_BannerStar{sx}", 4, 0.11, 0.04, 0.05, bright, (sx * 1.065, 2.2, -1.5), rot=(0, sx * PI / 2, 0))
        cone(f"Carro_BannerTip{sx}", 0.2, 0.26, gold, (sx * 1.03, 1.56, -1.5), rot=(PI, 0, 0), segs=4)

    # ---- polish pass: throne cushions, footstool, prow wings, harness tassels, banner fringe, stern steps
    box("Carro_ThroneCushion", (0.82, 0.13, 0.62), ox_l, (0, 1.77, -1.22), bevel=0.05, smooth=True)
    for sx in (-1, 1):
        sphere(f"Carro_CushionButton{sx}", 0.05, 0.045, 0.03, bright, (sx * 0.26, 1.845, -1.22), ico=True)
        box(f"Carro_ThroneBolster{sx}", (0.1, 1.05, 0.14), ox_l, (sx * 0.43, 2.42, -1.57), bevel=0.04, smooth=True)
        leaf(f"Carro_ProwWing{sx}", 0.64, 0.24, 0.07, gold, (sx * 0.47, 2.5, 3.16), rot=(0.25, 0, sx * -1.15))
        sphere(f"Carro_ProwWingJewel{sx}", 0.07, 0.07, 0.04, bright, (sx * 0.92, 2.76, 3.1), ico=True)
        star(f"Carro_BannerFringeA{sx}", 4, 0.085, 0.034, 0.035, bright, (sx * 1.072, 1.63, -1.75), rot=(0, sx * PI / 2, 0))
        star(f"Carro_BannerFringeB{sx}", 4, 0.085, 0.034, 0.035, bright, (sx * 1.072, 1.63, -1.25), rot=(0, sx * PI / 2, 0))
    for k, (sy_, sz_, sw_) in enumerate(((0.68, -2.42, 1.05), (0.5, -2.72, 0.9))):
        box(f"Carro_SternStep{k}", (sw_, 0.16, 0.34), lacquer_l, (0, sy_, sz_), bevel=0.035, smooth=True)
        box(f"Carro_SternStepNose{k}", (sw_ + 0.03, 0.05, 0.38), gold, (0, sy_ + 0.09, sz_), rot=(0.12, 0, 0))
    box("Carro_CushionTrim", (0.86, 0.035, 0.66), gold, (0, 1.7, -1.22))
    box("Carro_Footstool", (0.66, 0.11, 0.36), ox, (0, 1.36, -0.66), bevel=0.04, smooth=True)
    box("Carro_FootstoolTrim", (0.69, 0.04, 0.39), gold, (0, 1.42, -0.66))
    for sx in (-1, 1):
        box(f"Carro_FootstoolLeg{sx}", (0.08, 0.18, 0.3), gold, (sx * 0.27, 1.25, -0.66), bevel=0.02)
    star("Carro_ProwSunStar", 4, 0.075, 0.03, 0.04, bright, (0, 2.62, 3.66))
    torus("Carro_ProwSunHalo", 0.44, 0.045, gold, (0, 2.62, 3.46), rot=(PI / 2, 0, 0), major_seg=22, minor_seg=5, smooth=True)
    for k, hx_ in enumerate((-0.66, -0.22, 0.22, 0.66)):
        cyl(f"Carro_HarnessCord{k}", 0.018, 0.018, 0.3, gold, (hx_, 1.06, 4.55), segs=5, parent=None)
        sphere(f"Carro_HarnessBead{k}", 0.055, 0.065, 0.055, ember if k % 2 == 0 else bright, (hx_, 1.0, 4.55), ico=True)
        cone(f"Carro_HarnessTassel{k}", 0.055, 0.2, teal if k % 2 == 0 else ox, (hx_, 0.84, 4.55), rot=(PI, 0, 0), segs=6, smooth=True)
    for sx in (-1, 1):
        star(f"Carro_DeckStarFront{sx}", 4, 0.08, 0.032, 0.03, bright, (sx * 0.96, 1.44, 1.92), rot=(0, sx * PI / 2, 0))
        sphere(f"Carro_SideGem{sx}", 0.06, 0.06, 0.035, bright, (sx * 1.055, 1.45, 0.0), ico=True)

    # ---- sculpt pass: sleigh prow in one sweeping lacquered panel instead of stacked slabs
    drop(r"^Carro_(ProwLow|ProwMid|ProwTrim|CanopySwag[AB])$")
    curve = [(1.1, 1.92), (1.13, 2.35), (1.28, 2.75), (1.56, 3.06), (1.92, 3.24), (2.28, 3.3), (2.52, 3.2)]
    half = [0.93, 0.92, 0.88, 0.8, 0.7, 0.6, 0.52]
    sheet("Carro_ProwDash", [[(x * w, y, z - 0.05 * x * x) for x in (-1, -0.5, 0, 0.5, 1)] for (y, z), w in zip(curve, half)], ox, 0.07)
    for sx in (-1, 1):
        rows = []
        edge = []
        for i, ((y, z), w) in enumerate(zip(curve, half)):
            t = i / (len(curve) - 1)
            top = (sx * (0.95 - 0.43 * t ** 1.5), 1.78 + 0.74 * t ** 1.8, 1.8 + 1.4 * t)
            low = (sx * w, y, z - 0.05)
            edge.append(top)
            rows.append([low, tuple((a + b) / 2 for a, b in zip(low, top)), top])
        sheet(f"Carro_ProwCheek{sx}", rows, ox_l, 0.06)
        tube(f"Carro_ProwGunwale{sx}", edge, [0.045] * 6 + [0.03], gold)
        tube(f"Carro_ProwKeelTrim{sx}", [(sx * (w + 0.01), y, z) for (y, z), w in zip(curve, half)], [0.03] * 7, gold)
        spiral = [(sx * 0.8, 1.68 + math.sin(a) * r, 2.45 + math.cos(a) * r) for a, r in ((k * 0.7, 0.2 - k * 0.018) for k in range(10))]
        tube(f"Carro_ProwVolute{sx}", [(sx * (0.955 - 0.13 * max(0, z - 1.95)), y, z) for _, y, z in spiral], [0.022] * 9 + [0.034], gold, steps=36)
    tube("Carro_ProwLip", [(-0.52, 2.52, 3.15), (0, 2.54, 3.2), (0.52, 2.52, 3.15)], [0.045, 0.05, 0.045], gold)
    for k, cx in enumerate((-0.36, 0.36)):
        sheet(f"Carro_CanopySwag{k}", [[(cx + u * 0.34, 3.78 - v * (0.16 + 0.2 * (1 - u * u)), -1.88 + 0.05 * math.sin(v * 9)) for v in (0, 0.25, 0.5, 0.75, 1)] for u in (-1, -0.6, -0.2, 0.2, 0.6, 1)], teal, 0.025)
        tube(f"Carro_CanopyFringe{k}", [(cx + u * 0.34, 3.78 - 0.16 - 0.2 * (1 - u * u), -1.86) for u in (-1, -0.5, 0, 0.5, 1)], [0.018] * 5, gold)

    export_glb("carro_elio.glb", OUT)


def build_vials():
    # ------------------------------------------------------------ vial (ampolla)
    reset()
    glass = mat("amp_glass", "#d4ecf4", rough=0.12, metal=0.05, alpha=0.34)
    glass_e = mat("amp_glasse", "#dff4fb", rough=0.18, emit="#bfe8ff", emit_strength=0.45, alpha=0.5)
    gold = mat("amp_gold", "#e0ab46", rough=0.3, metal=0.74)
    bright = mat("amp_core", "#ffe6a0", emit="#ffe28e", emit_strength=1.85)
    cork = mat("amp_cork", "#c9a071", rough=0.9)
    cream = mat("amp_label", "#f1e5ca", rough=0.84)
    ink = mat("amp_ink", "#3a2a22", rough=0.8)
    teal = mat("amp_teal", "#2f8c8a", rough=0.6)
    twine = mat("amp_twine", "#b08a5c", rough=0.9)

    sphere("Ampolla_Glass", 0.155, 0.195, 0.155, glass, (0, -0.02, 0), segs=18, rings=12, smooth=True)
    torus("Ampolla_GlassBand", 0.152, 0.02, glass_e, (0, 0.045, 0), major_seg=20, minor_seg=6, smooth=True)
    cyl("Ampolla_Shoulder", 0.055, 0.12, 0.08, glass, (0, 0.155, 0), segs=12, smooth=True)
    cyl("Ampolla_Neck", 0.05, 0.055, 0.16, glass, (0, 0.24, 0), segs=12, smooth=True)
    torus("Ampolla_NeckRing", 0.062, 0.021, gold, (0, 0.3, 0), major_seg=18, minor_seg=6, smooth=True)
    for i in range(2):
        torus(f"Ampolla_Twine{i}", 0.058, 0.014, twine, (0, 0.265 + i * 0.028, 0), major_seg=16, minor_seg=5, smooth=True)
    cyl("Ampolla_Cork", 0.044, 0.04, 0.1, cork, (0, 0.37, 0), segs=10, smooth=True)
    sphere("Ampolla_Core", 0.08, 0.095, 0.08, bright, (0, -0.02, 0), segs=14, rings=10, smooth=True)
    star("Ampolla_CoreStar", 4, 0.11, 0.03, 0.04, bright, (0, -0.02, 0.04))
    box("Ampolla_Label", (0.165, 0.125, 0.012), cream, (0, -0.025, 0.153), bevel=0.006)
    box("Ampolla_LabelBorder", (0.18, 0.012, 0.014), gold, (0, 0.045, 0.153))
    box("Ampolla_LabelInk", (0.105, 0.022, 0.015), ink, (0, -0.002, 0.158))
    box("Ampolla_LabelInk2", (0.07, 0.015, 0.015), teal, (0, -0.038, 0.158))
    sphere("Ampolla_Spark", 0.035, 0.035, 0.02, glass_e, (0.09, 0.07, 0.1), ico=True)
    # ---- polish pass: liquid, bubbles, glass highlights, label borders and wax seal, charms
    liquid = mat("amp_liquid", "#ffd98a", rough=0.25, emit="#ffd98a", emit_strength=0.7, alpha=0.55)
    wax = mat("amp_wax", "#c8403a", rough=0.5, emit="#c8403a", emit_strength=0.25)
    sphere("Ampolla_Liquid", 0.125, 0.105, 0.125, liquid, (0, -0.075, 0), segs=14, rings=10, smooth=True)
    for i, (bx_, by_, bz_, br_) in enumerate(((-0.065, 0.045, 0.045, 0.024), (0.06, 0.078, -0.03, 0.02), (0.035, -0.085, 0.06, 0.028), (-0.04, -0.045, -0.07, 0.018))):
        sphere(f"Ampolla_Bubble{i}", br_, br_, br_, bright, (bx_, by_, bz_), ico=True)
    for sx in (-1, 1):
        box(f"Ampolla_Highlight{sx}", (0.022, 0.185, 0.016), glass_e, (sx * 0.098, 0.005, 0.116), rot=(0, 0, sx * -0.24), bevel=0.008)
    box("Ampolla_LabelBorderBottom", (0.18, 0.012, 0.014), gold, (0, -0.092, 0.153))
    box("Ampolla_LabelBorderSideA", (0.012, 0.125, 0.014), gold, (-0.083, -0.024, 0.153))
    box("Ampolla_LabelBorderSideB", (0.012, 0.125, 0.014), gold, (0.083, -0.024, 0.153))
    sphere("Ampolla_WaxSeal", 0.028, 0.028, 0.014, wax, (0.06, -0.07, 0.163), ico=True)
    star("Ampolla_LabelStar", 4, 0.022, 0.008, 0.012, gold, (0.06, -0.07, 0.17))
    star("Ampolla_LabelStarB", 4, 0.022, 0.008, 0.012, teal, (-0.055, -0.063, 0.161))
    torus("Ampolla_NeckCharmRing", 0.03, 0.01, gold, (0, 0.285, 0.075), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    star("Ampolla_NeckCharm", 4, 0.045, 0.018, 0.022, bright, (0, 0.235, 0.085))
    torus("Ampolla_CorkSealRing", 0.04, 0.012, gold, (0, 0.418, 0), major_seg=14, minor_seg=4, smooth=True)
    star("Ampolla_CorkSeal", 4, 0.044, 0.017, 0.022, bright, (0, 0.425, 0), rot=(-PI / 2, 0, 0))
    sphere("Ampolla_SparkB", 0.022, 0.022, 0.014, glass_e, (-0.115, 0.095, 0.07), ico=True)
    sphere("Ampolla_SparkC", 0.018, 0.018, 0.012, bright, (0.075, -0.12, 0.095), ico=True)
    drop(r"^Ampolla_(Highlight-?1|Spark[BC]?)$")
    wrap(r"^Ampolla_(Label|WaxSeal)", 0.158, 0.153)

    export_glb("ampolla.glb", OUT)

    # ------------------------------------------------------------ jar of Astolfo's sanity
    reset()
    glass = mat("bar_glass", "#d4ecf4", rough=0.12, alpha=0.32)
    gold = mat("bar_gold", "#e0ab46", rough=0.32, metal=0.68)
    bright = mat("bar_core", "#ffd98a", emit="#ffd98a", emit_strength=1.9)
    cork = mat("bar_cork", "#bd925f", rough=0.9)
    cream = mat("bar_label", "#f1e5ca", rough=0.84)
    ink = mat("bar_ink", "#3a2a22", rough=0.8)
    teal = mat("bar_teal", "#2f8c8a", rough=0.6)
    twine = mat("bar_twine", "#b08a5c", rough=0.9)
    amber_g = mat("bar_glassamber", "#ffe2b0", rough=0.2, alpha=0.45)

    cyl("Barattolo_Glass", 0.17, 0.172, 0.44, glass, (0, 0, 0), segs=18, smooth=True)
    sphere("Barattolo_Shoulder", 0.17, 0.055, 0.17, glass, (0, 0.22, 0), segs=18, rings=8, smooth=True)
    torus("Barattolo_Rim", 0.155, 0.03, gold, (0, 0.25, 0), major_seg=20, minor_seg=6, smooth=True)
    torus("Barattolo_Base", 0.172, 0.03, gold, (0, -0.22, 0), major_seg=20, minor_seg=6, smooth=True)
    for i in range(2):
        torus(f"Barattolo_Twine{i}", 0.158, 0.015, twine, (0, 0.21 + i * 0.03, 0), major_seg=18, minor_seg=5, smooth=True)
    cyl("Barattolo_Cork", 0.135, 0.14, 0.09, cork, (0, 0.33, 0), segs=12, smooth=True)
    sphere("Barattolo_Core", 0.108, 0.145, 0.108, bright, (0, -0.03, 0), segs=14, rings=10, smooth=True)
    star("Barattolo_CoreStar", 4, 0.15, 0.04, 0.05, bright, (0, -0.03, 0.05))
    # inner warm glow liquid layer
    cyl("Barattolo_Liquid", 0.155, 0.155, 0.16, amber_g, (0, -0.14, 0), segs=18, smooth=True)
    # large label with catalogue lines
    box("Barattolo_Label", (0.245, 0.25, 0.014), cream, (0, -0.02, 0.172), bevel=0.006)
    box("Barattolo_LabelTop", (0.21, 0.02, 0.016), gold, (0, 0.095, 0.175))
    box("Barattolo_LabelLine", (0.16, 0.024, 0.016), ink, (0, 0.045, 0.178))
    box("Barattolo_LabelLine2", (0.12, 0.018, 0.016), teal, (0, -0.01, 0.178))
    box("Barattolo_LabelLine3", (0.14, 0.018, 0.016), ink, (0, -0.06, 0.178))
    star("Barattolo_LabelStar", 4, 0.035, 0.014, 0.02, gold, (0.085, -0.09, 0.18))
    # ---- polish pass: floating sanity motes, glass highlights, richer label, twine bow, cork seal, hanging tag
    bar_glass_e = mat("bar_glasse", "#dff4fb", rough=0.18, emit="#bfe8ff", emit_strength=0.4, alpha=0.42)
    for i, (mx_, my_, mz_, mr_) in enumerate(((0.085, 0.035, 0.035, 0.032), (-0.075, 0.065, -0.025, 0.026), (0.02, 0.095, 0.055, 0.022), (-0.04, -0.105, 0.055, 0.03), (0.07, -0.075, -0.045, 0.024), (0.0, 0.015, -0.095, 0.028))):
        sphere(f"Barattolo_Mote{i}", mr_, mr_, mr_, bright, (mx_, my_, mz_), ico=True)
    for sx in (-1, 1):
        box(f"Barattolo_Highlight{sx}", (0.022, 0.34, 0.016), bar_glass_e, (sx * 0.148, 0.0, 0.085), rot=(0, 0, sx * -0.04), bevel=0.008)
    box("Barattolo_LabelBorderBottom", (0.247, 0.014, 0.016), gold, (0, -0.142, 0.173))
    box("Barattolo_LabelBorderSideA", (0.014, 0.25, 0.016), gold, (-0.12, -0.02, 0.173))
    box("Barattolo_LabelBorderSideB", (0.014, 0.25, 0.016), gold, (0.12, -0.02, 0.173))
    box("Barattolo_LabelLine4", (0.09, 0.014, 0.016), ink, (-0.012, -0.108, 0.179))
    star("Barattolo_LabelStarB", 4, 0.022, 0.009, 0.016, teal, (-0.085, 0.045, 0.18))
    for sx in (-1, 1):
        leaf(f"Barattolo_TwineLoop{sx}", 0.11, 0.045, 0.02, twine, (sx * 0.06, 0.235, 0.145), rot=(0.1, sx * 0.2, sx * 1.25))
    sphere("Barattolo_TwineKnot", 0.034, 0.034, 0.034, twine, (0.0, 0.235, 0.16), ico=True)
    torus("Barattolo_CorkRing", 0.09, 0.022, gold, (0, 0.372, 0), major_seg=18, minor_seg=5, smooth=True)
    star("Barattolo_CorkSeal", 4, 0.085, 0.032, 0.04, bright, (0, 0.382, 0), rot=(-PI / 2, 0, 0))
    box("Barattolo_TagString", (0.014, 0.16, 0.014), twine, (0.175, 0.16, 0.09), rot=(0, 0, -0.35))
    box("Barattolo_Tag", (0.14, 0.17, 0.026), cream, (0.19, 0.06, 0.095), rot=(0.06, 0.3, -0.22), bevel=0.02)
    box("Barattolo_TagInk", (0.09, 0.025, 0.03), ink, (0.19, 0.07, 0.105), rot=(0.06, 0.3, -0.22))
    box("Barattolo_TagInk2", (0.06, 0.018, 0.03), teal, (0.185, 0.025, 0.105), rot=(0.06, 0.3, -0.22))
    sphere("Barattolo_CoreHalo", 0.035, 0.035, 0.02, bright, (-0.06, -0.015, 0.1), ico=True)
    drop(r"^Barattolo_(Highlight-?1)$")
    wrap(r"^Barattolo_(Label|Tag)", 0.176, 0.172)
    for o in find(r"^Barattolo_Tag"):
        o.rotation_euler = (0, 0, 0)
        o.location = (0, 0, 0)

    export_glb("barattolo.glb", OUT)

    # ------------------------------------------------------------ hanging lantern
    reset()
    gold = mat("lan_gold", "#e0ab46", rough=0.3, metal=0.72)
    amber = mat("lan_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.95)
    glass = mat("lan_glass", "#ffe8bd", rough=0.15, alpha=0.4)
    dark = mat("lan_dark", "#2b2433", rough=0.5, metal=0.4)
    bright = mat("lan_bright", "#ffe6a8", emit="#ffe6a8", emit_strength=1.5)

    torus("Lanterna_Hook", 0.075, 0.018, gold, (0, 0.5, 0), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=6, smooth=True)
    torus("Lanterna_Chain", 0.035, 0.012, gold, (0, 0.43, 0), rot=(0, PI / 2, 0), major_seg=12, minor_seg=5, smooth=True)
    cone("Lanterna_Roof", 0.18, 0.17, dark, (0, 0.31, 0), segs=8, smooth=True)
    torus("Lanterna_RoofTrim", 0.175, 0.02, gold, (0, 0.23, 0), major_seg=16, minor_seg=5, smooth=True)
    sphere("Lanterna_Finial", 0.045, 0.055, 0.045, bright, (0, 0.41, 0), ico=True)
    cyl("Lanterna_Glass", 0.1, 0.115, 0.28, glass, (0, 0.04, 0), segs=6, parent=None)
    sphere("Lanterna_Core", 0.115, 0.15, 0.115, amber, (0, 0.03, 0), segs=14, rings=10, smooth=True)
    for i in range(6):
        a = i * math.tau / 6
        box(f"Lanterna_Bar{i}", (0.02, 0.34, 0.02), gold, (math.sin(a) * 0.132, 0.035, math.cos(a) * 0.132), rot=(0, a, 0), bevel=0.008)
    torus("Lanterna_Top", 0.135, 0.022, gold, (0, 0.19, 0), major_seg=16, minor_seg=6, smooth=True)
    torus("Lanterna_Bottom", 0.125, 0.022, gold, (0, -0.14, 0), major_seg=16, minor_seg=6, smooth=True)
    cyl("Lanterna_Base", 0.12, 0.1, 0.06, gold, (0, -0.18, 0), segs=8, smooth=True)
    cone("Lanterna_Drop", 0.065, 0.16, gold, (0, -0.28, 0), rot=(PI, 0, 0), segs=8, smooth=True)
    sphere("Lanterna_DropBead", 0.04, 0.05, 0.04, bright, (0, -0.38, 0), ico=True)
    # ---- polish pass: chain links, inner flame, glass highlights, crystal drops, roof star
    leaf("Lanterna_Flame", 0.18, 0.085, 0.05, bright, (0, -0.02, 0), rot=(0, 0, 0))
    sphere("Lanterna_FlameCore", 0.055, 0.085, 0.055, bright, (0, 0.05, 0), ico=True)
    torus("Lanterna_LinkA", 0.038, 0.01, gold, (0, 0.46, 0), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    torus("Lanterna_RoofRing", 0.045, 0.012, gold, (0, 0.45, 0), rot=(0, PI / 2, 0), major_seg=12, minor_seg=4, smooth=True)
    star("Lanterna_TopStar", 4, 0.062, 0.024, 0.024, bright, (0, 0.6, 0))
    for i, sx in enumerate((-1, 1)):
        box(f"Lanterna_GlassHighlight{i}", (0.016, 0.22, 0.012), glass, (sx * 0.062, 0.04, 0.102), rot=(0, 0, sx * 0.08))
        box(f"Lanterna_GlassHighlightB{i}", (0.04, 0.07, 0.014), bright, (sx * -0.07, 0.08, 0.086), rot=(0, 0, sx * 0.2))
    torus("Lanterna_MidBand", 0.133, 0.014, gold, (0, 0.035, 0), major_seg=16, minor_seg=4, smooth=True)
    for i in range(4):
        a = i * math.pi / 2 + 0.78
        sphere(f"Lanterna_Gem{i}", 0.032, 0.036, 0.02, bright if i % 2 == 0 else amber, (math.sin(a) * 0.19, 0.245, math.cos(a) * 0.19), ico=True)
        leaf(f"Lanterna_DropCrystal{i}", 0.17, 0.06, 0.04, bright if i % 2 == 0 else glass, (math.sin(a) * 0.12, -0.16, math.cos(a) * 0.12), rot=(PI, 0, 0))
    export_glb("lanterna.glb", OUT)


def build_shelf(variant, seed, height, width=2.5, depth=1.15, count=6, accent="#2f6f73", title="A"):
    reset(tol=0.005, bevel=0.02, ao=0.7)
    rng = random.Random(seed)
    wood = mat(f"shelf{title}_wood", "#4d3828", rough=0.82)
    wood_l = mat(f"shelf{title}_woodl", "#75583a", rough=0.82)
    wood_d = mat(f"shelf{title}_woodd", "#35261b", rough=0.85)
    iron = mat(f"shelf{title}_iron", "#2c3040", rough=0.5, metal=0.45)
    gold = mat(f"shelf{title}_gold", "#e0ab46", rough=0.32, metal=0.68)
    bright = mat(f"shelf{title}_bright", "#ffe3a8", emit="#ffe3a8", emit_strength=1.5)
    cream = mat(f"shelf{title}_cream", "#f1e5ca", rough=0.82)
    accent_m = mat(f"shelf{title}_accent", accent, rough=0.7)
    lamp = mat(f"shelf{title}_lamp", "#ffd58a", emit="#ffd58a", emit_strength=1.6)
    glow = mat(f"shelf{title}_glow", "#8fe8ff", emit="#8fe8ff", emit_strength=1.35)
    paper = mat(f"shelf{title}_paper", "#efe2c6", rough=0.86)
    palette_mats = [mat(f"shelf{title}_{c[1:]}", c, rough=0.78) for c in PALETTE]
    glass_m = mat(f"shelf{title}_glass", "#bfe6f0", rough=0.15, alpha=0.45)

    # ------------------------------------------------------------ frame
    for sx in (-1, 1):
        box(f"Scaffale{title}_Side{sx}", (0.15, height, depth), wood, (sx * width / 2, height / 2, 0), bevel=0.035, smooth=True)
        box(f"Scaffale{title}_SideTrimTop{sx}", (0.18, 0.16, depth + 0.04), wood_l, (sx * width / 2, height - 0.12, 0), bevel=0.035)
        box(f"Scaffale{title}_SideTrimBottom{sx}", (0.18, 0.16, depth + 0.04), wood_l, (sx * width / 2, 0.14, 0), bevel=0.035)
    box(f"Scaffale{title}_Back", (width, height, 0.1), wood_l, (0, height / 2, -depth / 2 + 0.05))
    box(f"Scaffale{title}_Top", (width + 0.34, 0.24, depth + 0.3), wood, (0, height + 0.08, 0), bevel=0.06, smooth=True)
    box(f"Scaffale{title}_Cornice", (width + 0.5, 88 * 0.001, depth + 0.42), wood_l, (0, height + 0.24, 0), bevel=0.04, smooth=True)
    # arched pediment with emblem
    crescent(f"Scaffale{title}_CrestArc", 0.55, 0.4, 0.14, accent_m, (0, height + 0.62, 0.0), rot=(0, 0, 1.57), arc_start=-1.75, arc_end=1.75, segs=16)
    star(f"Scaffale{title}_CrestStar", 6, 0.2, 0.08, 0.1, bright, (0, height + 0.62, 0.05))
    sphere(f"Scaffale{title}_FinialL", 0.1, 0.14, 0.1, gold, (-width * 0.36, height + 0.42, 0), ico=True)
    sphere(f"Scaffale{title}_FinialR", 0.1, 0.14, 0.1, gold, (width * 0.36, height + 0.42, 0), ico=True)
    box(f"Scaffale{title}_Tag", (0.68, 0.28, 0.05), cream, (0, height - 0.34, depth / 2 + 0.065), bevel=0.02)
    box(f"Scaffale{title}_TagInk", (0.4, 0.055, 0.06), iron, (0, height - 0.3, depth / 2 + 0.075))
    box(f"Scaffale{title}_TagLine", (0.24, 0.035, 0.06), accent_m, (0, height - 0.39, depth / 2 + 0.075))
    for sx in (-1, 1):
        box(f"Scaffale{title}_Feet{sx}", (0.34, 0.2, depth + 0.12), iron, (sx * (width / 2 - 0.14), -0.1, 0), bevel=0.05, smooth=True)

    shelf_gap = (height - 0.55) / count
    for s in range(count):
        sy = 0.38 + s * shelf_gap
        box(f"Scaffale{title}_Board{s}", (width - 0.16, 0.11, depth - 0.05), wood, (0, sy, 0.0), bevel=0.025)
        box(f"Scaffale{title}_BoardLip{s}", (width - 0.12, 0.05, 0.06), wood_l, (0, sy + 0.015, depth / 2 - 0.02))
        slots = rng.randint(3, 5)
        xs = [-width / 2 + 0.38 + i * ((width - 0.76) / max(1, slots - 1)) for i in range(slots)]
        for k, ox in enumerate(xs):
            if rng.random() < 0.1:
                continue
            kind = rng.randint(0, 7)
            extra_glow = rng.random() < 0.15
            m = rng.choice([lamp, glow] if extra_glow else palette_mats)
            base_y = sy + 0.065
            w = rng.uniform(0.42, 0.64)
            pz = rng.uniform(-0.12, 0.1)
            if kind == 0:  # books stack
                n = rng.randint(1, 3)
                for b in range(n):
                    h = rng.uniform(0.1, 0.16)
                    box(f"Scaffale{title}_Book{s}_{k}_{b}", (w, h, rng.uniform(0.42, 0.6)), rng.choice(palette_mats), (ox, base_y + h / 2 + b * 0.135, pz), rot=(0, rng.uniform(-0.25, 0.25), 0), bevel=0.025, smooth=True)
                    if b == n - 1:
                        box(f"Scaffale{title}_BookBand{s}_{k}", (w * 0.3, h * 0.3, 0.02), gold, (ox - w * 0.1, base_y + h / 2 + b * 0.135, pz + 0.24), rot=(0, rng.uniform(-0.2, 0.2), 0))
            elif kind == 1:  # vases / bottles
                h = rng.uniform(0.36, 0.66)
                rr = rng.uniform(0.09, 0.15)
                cyl(f"Scaffale{title}_Vase{s}_{k}", rr * 0.72, rr, h, m, (ox, base_y + h / 2, pz), segs=12, smooth=True)
                cyl(f"Scaffale{title}_VaseNeck{s}_{k}", rr * 0.38, rr * 0.55, 0.16, m, (ox, base_y + h + 0.06, pz), segs=10, smooth=True)
                torus(f"Scaffale{title}_VaseLip{s}_{k}", rr * 0.42, 0.025, gold if m != gold else bright, (ox, base_y + h + 0.15, pz), major_seg=12, minor_seg=5, smooth=True)
            elif kind == 2:  # globe on stand
                r = rng.uniform(0.16, 0.22)
                cyl(f"Scaffale{title}_GlobeStand{s}_{k}", 0.05, 0.09, 0.12, gold, (ox, base_y + 0.05, pz), segs=8, smooth=True)
                sphere(f"Scaffale{title}_Orb{s}_{k}", r, r, r, m, (ox, base_y + r + 0.14, pz), segs=14, rings=10, smooth=True)
                torus(f"Scaffale{title}_OrbRing{s}_{k}", r + 0.05, 0.022, gold, (ox, base_y + r + 0.14, pz), rot=(rng.uniform(0.4, 1.1), 0, 0.5), major_seg=18, minor_seg=5, smooth=True)
            elif kind == 3:  # clock / case
                ww, hh, dd = rng.uniform(0.3, 0.44), rng.uniform(0.28, 0.44), rng.uniform(0.26, 0.4)
                box(f"Scaffale{title}_Box{s}_{k}", (ww, hh, dd), m, (ox, base_y + hh / 2, 0.05), rot=(0, rng.uniform(-0.3, 0.3), 0), bevel=0.045, smooth=True)
                cyl(f"Scaffale{title}_BoxDial{s}_{k}", ww * 0.3, ww * 0.3, 0.03, cream, (ox, base_y + hh * 0.55, 0.05 + dd / 2 + 0.005), rot=(PI / 2, 0, 0), segs=14, smooth=True)
                box(f"Scaffale{title}_BoxBellL{s}_{k}", (ww * 0.22, hh * 0.18, dd * 0.22), gold, (ox - ww * 0.28, base_y + hh + 0.03, 0.05), rot=(0, 0, 0.3))
                box(f"Scaffale{title}_BoxBellR{s}_{k}", (ww * 0.22, hh * 0.18, dd * 0.22), gold, (ox + ww * 0.28, base_y + hh + 0.03, 0.05), rot=(0, 0, -0.3))
            elif kind == 4:  # hat / cone
                h = rng.uniform(0.34, 0.56)
                cone(f"Scaffale{title}_Cone{s}_{k}", rng.uniform(0.18, 0.24), h, m, (ox, base_y + h / 2, 0.04), segs=10, smooth=True)
                torus(f"Scaffale{title}_ConeBrim{s}_{k}", rng.uniform(0.22, 0.28), 0.035, m, (ox, base_y + 0.03, 0.04), major_seg=16, minor_seg=5, smooth=True)
            elif kind == 5:  # umbrella / key / rod leaning
                box(f"Scaffale{title}_Rod{s}_{k}", (0.07, rng.uniform(0.6, 0.95), 0.07), m, (ox, base_y + 0.42, 0.06), rot=(0.08, 0, rng.uniform(-0.22, 0.22)), bevel=0.025, smooth=True)
                torus(f"Scaffale{title}_RodRing{s}_{k}", 0.11, 0.032, gold, (ox, base_y + 0.92, 0.12), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
            elif kind == 6:  # phial cluster / candle
                for c in range(rng.randint(2, 3)):
                    cx = ox + (c - 1) * 0.15
                    hh = rng.uniform(0.24, 0.4)
                    cyl(f"Scaffale{title}_Phial{s}_{k}_{c}", 0.065, 0.09, hh, glass_m, (cx, base_y + hh / 2, pz), segs=10, smooth=True)
                    sphere(f"Scaffale{title}_PhialCore{s}_{k}_{c}", 0.055, 0.07, 0.055, rng.choice(palette_mats + [lamp, glow]), (cx, base_y + hh * 0.45, pz), ico=True)
                    cyl(f"Scaffale{title}_PhialCork{s}_{k}_{c}", 0.045, 0.04, 0.07, wood_l, (cx, base_y + hh + 0.03, pz), segs=8, smooth=True)
            else:  # bust / statue / teapot-ish figure
                rr = rng.uniform(0.15, 0.2)
                sphere(f"Scaffale{title}_BustBase{s}_{k}", rr * 1.25, 0.09, rr * 1.25, m, (ox, base_y + 0.08, 0.05), segs=12, rings=8, smooth=True)
                sphere(f"Scaffale{title}_BustBody{s}_{k}", rr, rr * 1.15, rr * 0.8, m, (ox, base_y + 0.34, 0.05), segs=14, rings=10, smooth=True)
                sphere(f"Scaffale{title}_BustHead{s}_{k}", rr * 0.62, rr * 0.72, rr * 0.62, m, (ox, base_y + 0.34 + rr * 1.32, 0.05), segs=12, rings=8, smooth=True)
                if rng.random() < 0.5:
                    torus(f"Scaffale{title}_BustHalo{s}_{k}", rr * 0.95, 0.03, gold, (ox, base_y + 0.34 + rr * 1.5, 0.02), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, smooth=True)
        # hanging paper tag under the shelf lip
        if rng.random() < 0.7:
            tx = rng.uniform(-0.75, 0.75)
            box(f"Scaffale{title}_LabelString{s}", (0.012, 0.16, 0.012), cream, (tx, sy - 0.06, depth / 2 + 0.04))
            box(f"Scaffale{title}_Label{s}", (0.32, 0.2, 0.03), paper, (tx, sy - 0.22, depth / 2 + 0.05), rot=(0, 0, rng.uniform(-0.14, 0.14)), bevel=0.012)
            box(f"Scaffale{title}_LabelInk{s}", (0.18, 0.035, 0.034), iron, (tx, sy - 0.2, depth / 2 + 0.06), rot=(0, 0, 0))
            box(f"Scaffale{title}_LabelInk2{s}", (0.12, 0.025, 0.034), accent_m, (tx, sy - 0.255, depth / 2 + 0.06), rot=(0, 0, 0))

    # ladder leaning on the right side
    lx = width / 2 + 0.14
    for sz in (-0.28, 0.28):
        box(f"Scaffale{title}_LadderRail{sz}", (0.07, height * 0.82, 0.07), wood_l, (lx + 0.28, height * 0.4, sz), rot=(0, 0, 0.24), bevel=0.025, smooth=True)
    for k in range(int(height / 0.72)):
        ly = 0.68 + k * (height * 0.78 / max(1, int(height / 0.72)))
        box(f"Scaffale{title}_LadderStep{k}", (0.42, 0.06, 0.06), wood, (lx + 0.22, ly, 0), bevel=0.02)

    export_glb(f"scaffale_{title.lower()}.glb", OUT)


def build_giostra():
    reset(tol=0.006, bevel=0.02, ao=0.9)
    indigo = mat("gio_indigo", "#232a5c", rough=0.68)
    indigo_l = mat("gio_indigol", "#3a4488", rough=0.66)
    crimson = mat("gio_crimson", "#983038", rough=0.68)
    crimson_d = mat("gio_crimsond", "#6c2028", rough=0.72)
    cream = mat("gio_cream", "#f3e7cd", rough=0.78)
    teal = mat("gio_teal", "#1f676b", rough=0.68)
    teal_l = mat("gio_teall", "#3ba7a5", rough=0.55, emit="#3ba7a5", emit_strength=0.35)
    gold = mat("gio_gold", "#e0ab46", rough=0.3, metal=0.72, emit="#e0ab46", emit_strength=0.14)
    bright = mat("gio_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.6)
    amber = mat("gio_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.8)
    wood = mat("gio_wood", "#5f4029", rough=0.82)
    leather = mat("gio_leather", "#5a3a27", rough=0.82)
    rose = mat("gio_rose", "#c95d6a", rough=0.68)
    white = mat("gio_white", "#fbf6ec", rough=0.55)
    ink = mat("gio_ink", "#191526", rough=0.8)

    # ------------------------------------------------------------ static base
    cyl("Giostra_BaseStepLow", 4.0, 4.05, 0.14, indigo_l, (0, 0.07, 0), segs=32, smooth=True)
    cyl("Giostra_BaseStep", 3.72, 3.78, 0.16, indigo, (0, 0.21, 0), segs=32, smooth=True)
    cyl("Giostra_Base", 3.28, 3.34, 0.36, crimson, (0, 0.45, 0), segs=32, smooth=True)
    torus("Giostra_BaseRim", 3.3, 0.07, gold, (0, 0.64, 0), major_seg=36, minor_seg=6, smooth=True)
    torus("Giostra_BaseRimLow", 3.6, 0.045, bright, (0, 0.3, 0), major_seg=36, minor_seg=5, smooth=True)
    # decorative panel studs around base
    for i in range(16):
        a = i * math.tau / 16
        sphere(f"Giostra_BaseStud{i}", 0.085, 0.085, 0.045, gold if i % 2 == 0 else bright, (math.sin(a) * 3.3, 0.45, math.cos(a) * 3.3), rot=(0, a, 0), ico=True)

    spin = empty("Giostra_Rotante", (0, 0, 0))
    # central striped column
    cyl("Giostra_Column", 0.26, 0.3, 3.2, indigo, (0, 2.25, 0), segs=16, smooth=True)
    for i in range(8):
        a = i * math.tau / 8
        box(f"Giostra_ColumnStripe{i}", (0.13, 3.05, 0.06), cream if i % 2 == 0 else gold, (math.sin(a) * 0.27, 2.25, math.cos(a) * 0.27), rot=(0, a, 0), bevel=0.02)
    for i, cy in enumerate((0.95, 1.4, 1.85, 2.3, 2.75, 3.2, 3.55)):
        torus(f"Giostra_ColumnRing{i}", 0.33 if i < 6 else 0.46, 0.05, gold, (0, cy, 0), major_seg=18, minor_seg=6, smooth=True)
    sphere("Giostra_ColumnOrb", 0.3, 0.3, 0.3, bright, (0, 3.9, 0), ico=True)
    # mirror medallions around the column
    for i in range(4):
        a = i * math.tau / 4 + 0.4
        cyl(f"Giostra_Mirror{i}", 0.21, 0.21, 0.05, white if i % 2 == 0 else amber, (math.sin(a) * 0.34, 2.1 + (i % 2) * 0.7, math.cos(a) * 0.34), rot=(PI / 2, 0, a), segs=14, smooth=True)
        torus(f"Giostra_MirrorRim{i}", 0.22, 0.03, gold, (math.sin(a) * 0.37, 2.1 + (i % 2) * 0.7, math.cos(a) * 0.37), rot=(PI / 2, 0, a), major_seg=16, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ poles & carousel horses
    mount_cols = [(white, rose, gold), (teal_l, cream, teal), (rose, cream, gold), (cream, teal, rose), (teal_l, white, gold), (rose, teal_l, cream)]
    for i in range(6):
        a = i * math.tau / 6
        px, pz = math.sin(a) * 2.3, math.cos(a) * 2.3
        tang = a + PI / 2  # horse faces along the ring
        cyl(f"Giostra_Pole{i}", 0.042, 0.048, 3.1, gold, (px, 2.2, pz), segs=8, smooth=True)
        torus(f"Giostra_PoleRing{i}", 0.055, 0.02, bright, (px, 0.86, pz), major_seg=12, minor_seg=5, smooth=True)
        body_col, mane_col, accent_col = mount_cols[i]
        mount = empty(f"Giostra_Mount{i}", (px, 1.35 + (i % 2) * 0.12, pz), rot=(0, tang, 0))
        # horse body & neck & head (local +z forward)
        sphere(f"Giostra_MountBody{i}", 0.26, 0.25, 0.52, body_col, (0, 0, 0), segs=14, rings=10, smooth=True, parent=mount)
        sphere(f"Giostra_MountChest{i}", 0.24, 0.24, 0.28, body_col, (0, 0.06, 0.3), segs=12, rings=8, smooth=True, parent=mount)
        cyl(f"Giostra_MountNeck{i}", 0.13, 0.19, 0.42, body_col, (0, 0.26, 0.38), rot=(-0.55, 0, 0), segs=10, smooth=True, parent=mount)
        sphere(f"Giostra_MountHead{i}", 0.15, 0.16, 0.22, body_col, (0, 0.48, 0.56), rot=(0.15, 0, 0), segs=12, rings=8, smooth=True, parent=mount)
        sphere(f"Giostra_MountMuzzle{i}", 0.1, 0.1, 0.14, mane_col, (0, 0.42, 0.72), segs=10, rings=8, smooth=True, parent=mount)
        for sx in (-1, 1):
            leaf(f"Giostra_MountEar{sx}_{i}", 0.14, 0.07, 0.03, body_col, (sx * 0.08, 0.62, 0.48), rot=(-0.2, 0, sx * 0.25), parent=mount)
            sphere(f"Giostra_MountEye{sx}_{i}", 0.03, 0.034, 0.02, ink, (sx * 0.09, 0.53, 0.66), parent=mount)
        # mane ribbons
        for k in range(3):
            leaf(f"Giostra_MountMane{k}_{i}", 0.24, 0.1, 0.035, mane_col, (0, 0.56 - k * 0.12, 0.36 - k * 0.04), rot=(-0.9, 0, PI * 0.02 * (k - 1)), parent=mount)
        # saddle
        box(f"Giostra_MountSaddle{i}", (0.36, 0.09, 0.4), accent_col, (0, 0.23, -0.02), bevel=0.035, smooth=True, parent=mount)
        box(f"Giostra_MountGirth{i}", (0.54, 0.06, 0.08), accent_col, (0, -0.02, -0.02), bevel=0.02, parent=mount)
        # legs in prancing pose
        for sx, lz, phase in ((-1, 0.3, 1), (1, 0.3, -1), (-1, -0.32, -1), (1, -0.32, 1)):
            cyl(f"Giostra_MountLegUp{sx}_{lz}_{i}", 0.055, 0.045, 0.3, body_col, (sx * 0.16, -0.26, lz), rot=(phase * 0.55 - 0.1, 0, sx * 0.08), segs=8, smooth=True, parent=mount)
            sphere(f"Giostra_MountKnee{sx}_{lz}_{i}", 0.05, 0.05, 0.055, accent_col, (sx * 0.18, -0.41, lz + phase * 0.16), segs=8, rings=6, smooth=True, parent=mount)
            cyl(f"Giostra_MountLegLow{sx}_{lz}_{i}", 0.042, 0.04, 0.28, body_col, (sx * 0.19, -0.52, lz + phase * 0.25), rot=(phase * 0.25 + 0.15, 0, sx * 0.05), segs=8, smooth=True, parent=mount)
            box(f"Giostra_MountHoof{sx}_{lz}_{i}", (0.09, 0.09, 0.11), accent_col, (sx * 0.2, -0.68, lz + phase * 0.33), rot=(phase * 0.25, 0, 0), bevel=0.03, smooth=True, parent=mount)
        # tail
        leaf(f"Giostra_MountTail{i}", 0.42, 0.15, 0.04, mane_col, (0, 0.08, -0.48), rot=(-1.05, 0, 0), parent=mount)
        # bridle & saddle star
        torus(f"Giostra_MountBridle{i}", 0.11, 0.02, gold, (0, 0.46, 0.66), rot=(PI / 2 - 0.25, 0, 0), major_seg=12, minor_seg=5, smooth=True, parent=mount)
        star(f"Giostra_MountStar{i}", 4, 0.09, 0.032, 0.03, bright, (0, 0.26, 0.01), rot=(-PI / 2, 0, 0), parent=mount)

    # ------------------------------------------------------------ canopy
    cone("Giostra_Canopy", 3.5, 1.75, crimson, (0, 4.2, 0), segs=32, smooth=True, parent=spin)
    for i in range(16):
        a = i * math.tau / 16
        if i % 2 == 0:
            box(f"Giostra_CanopyStripe{i}", (0.42, 0.06, 1.82), cream, (math.sin(a) * 1.68, 4.46, math.cos(a) * 1.68), rot=(0.85, a, 0), bevel=0.025, parent=spin)
        else:
            box(f"Giostra_CanopyStripeB{i}", (0.28, 0.05, 1.78), crimson_d, (math.sin(a) * 1.7, 4.47, math.cos(a) * 1.7), rot=(0.85, a, 0), bevel=0.02, parent=spin)
    torus("Giostra_CanopyRim", 3.47, 0.095, gold, (0, 3.38, 0), major_seg=36, minor_seg=7, smooth=True, parent=spin)
    torus("Giostra_CanopyRimGlow", 3.47, 0.035, bright, (0, 3.34, 0), major_seg=36, minor_seg=5, smooth=True, parent=spin)
    for i in range(12):
        a = i * math.tau / 12
        px, pz = math.sin(a) * 3.47, math.cos(a) * 3.47
        sphere(f"Giostra_Bulb{i}", 0.13, 0.13, 0.13, amber, (px, 3.22, pz), segs=12, rings=8, smooth=True, parent=spin)
        torus(f"Giostra_BulbRing{i}", 0.14, 0.025, gold, (px, 3.22, pz), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=5, smooth=True, parent=spin)
    for i in range(12):
        a = i * math.tau / 12 + 0.26
        cone(f"Giostra_Valance{i}", 0.22, 0.44, [cream, gold, teal][i % 3], (math.sin(a) * 3.18, 3.14, math.cos(a) * 3.18), rot=(PI, a, 0), segs=4, parent=spin)
        sphere(f"Giostra_ValanceBead{i}", 0.05, 0.06, 0.05, bright, (math.sin(a) * 3.18, 2.9, math.cos(a) * 3.18), ico=True, parent=spin)
    cone("Giostra_TopCone", 0.88, 1.05, teal, (0, 5.52, 0), segs=12, smooth=True, parent=spin)
    torus("Giostra_TopRim", 0.9, 0.06, gold, (0, 5.02, 0), major_seg=20, minor_seg=6, smooth=True, parent=spin)
    sphere("Giostra_Star", 0.3, 0.3, 0.3, bright, (0, 6.24, 0), ico=True, parent=spin)
    for i in range(8):
        a = i * math.tau / 8
        leaf(f"Giostra_StarRay{i}", 0.42, 0.13, 0.05, bright, (math.sin(a) * 0.34, 6.24 + math.cos(a) * 0.34, 0), rot=(0, 0, -a + PI), parent=spin)
    # small pennants on the canopy apex
    for i in range(4):
        a = i * math.tau / 4 + 0.4
        box(f"Giostra_Pennant{i}", (0.2, 0.34, 0.03), [cream, rose, teal_l, gold][i], (math.sin(a) * 1.1, 5.22, math.cos(a) * 1.1), rot=(0.5, a, 0.2), bevel=0.015, parent=spin)

    # benches around the base
    for i in range(4):
        a = i * math.tau / 4 + 0.42
        px, pz = math.sin(a) * 2.72, math.cos(a) * 2.72
        box(f"Giostra_Bench{i}", (1.35, 0.12, 0.42), wood, (px, 0.74, pz), rot=(0, a, 0), bevel=0.04, smooth=True)
        box(f"Giostra_BenchBack{i}", (1.35, 0.36, 0.08), crimson, (px - math.sin(a) * 0.2, 1.0, pz - math.cos(a) * 0.2), rot=(0.15, a, 0), bevel=0.035, smooth=True)
        for k in (-1, 1):
            box(f"Giostra_BenchLeg{k}_{i}", (0.12, 0.36, 0.36), gold, (px + math.cos(a) * k * 0.55, 0.54, pz - math.sin(a) * k * 0.55), rot=(0, a, 0), bevel=0.03, smooth=True)

    # ---- polish pass: base rosettes, column stars, horse plumes and bells, canopy tassels, star halo
    for i in range(8):
        a = (i + 0.25) * math.tau / 8
        star(f"Giostra_BaseRosette{i}", 6, 0.16, 0.07, 0.045, gold if i % 2 == 0 else bright, (math.sin(a) * 3.255, 0.46, math.cos(a) * 3.255), rot=(0, a, 0))
    for i in range(4):
        a = i * math.tau / 4 + 0.4 + math.pi / 4
        star(f"Giostra_ColumnStar{i}", 4, 0.085, 0.032, 0.03, bright if i % 2 == 0 else gold, (math.sin(a) * 0.335, 2.45, math.cos(a) * 0.335), rot=(0, a, 0))
        sphere(f"Giostra_ColumnGem{i}", 0.055, 0.055, 0.04, bright, (math.sin(a) * 0.34, 1.68, math.cos(a) * 0.34), rot=(0, a, 0), ico=True)
    for i in range(6):
        a = i * math.tau / 6
        px, pz = math.sin(a) * 2.3, math.cos(a) * 2.3
        ybase = 1.35 + (i % 2) * 0.12
        tang = a + PI / 2
        body_col, mane_col, accent_col = mount_cols[i]
        ct, st = math.cos(tang), math.sin(tang)

        def hw(lx, ly, lz, _px=px, _pz=pz, _yb=ybase, _ct=ct, _st=st):
            return (_px + lx * _ct + lz * _st, _yb + ly, _pz - lx * _st + lz * _ct)

        leaf(f"Giostra_MountPlume{i}", 0.34, 0.13, 0.045, [rose, gold, teal_l, cream, crimson, rose][i], hw(0, 0.63, 0.46), rot=(-0.3, tang, 0.15))
        sphere(f"Giostra_MountPlumeBase{i}", 0.07, 0.07, 0.055, gold, hw(0, 0.62, 0.47), ico=True)
        sphere(f"Giostra_MountChestBell{i}", 0.075, 0.085, 0.065, gold, hw(0, 0.14, 0.53), ico=True)
        torus(f"Giostra_MountBellCollar{i}", 0.09, 0.02, accent_col, hw(0, 0.19, 0.48), rot=(PI / 2 - 0.4, tang, 0), major_seg=14, minor_seg=4, smooth=True)
    for i in range(8):
        a = i * math.tau / 8 + 0.16
        px, pz = math.sin(a) * 3.2, math.cos(a) * 3.2
        box(f"Giostra_TasselCord{i}", (0.022, 0.16, 0.022), gold, (px, 2.95, pz), parent=spin)
        cone(f"Giostra_Tassel{i}", 0.1, 0.32, [cream, gold, teal][i % 3], (px, 2.76, pz), rot=(PI, 0, 0), segs=6, smooth=True, parent=spin)
        sphere(f"Giostra_TasselBead{i}", 0.05, 0.06, 0.05, bright, (px, 2.56, pz), ico=True, parent=spin)
    torus("Giostra_StarHalo", 0.52, 0.045, gold, (0, 6.24, 0), major_seg=24, minor_seg=5, smooth=True, parent=spin)
    for i in range(4):
        a = i * math.tau / 4 + 0.4
        star(f"Giostra_HaloStar{i}", 4, 0.105, 0.04, 0.035, bright, (math.sin(a) * 0.52, 6.24, math.cos(a) * 0.52), rot=(0, a, 0), parent=spin)

    # ---- sculpt pass: tent canopy of alternating gores, carved horses with real legs
    drop(r"^Giostra_(Canopy|CanopyStripeB?\d+)$")
    for i in range(24):
        a0, a1 = i * math.tau / 24, (i + 1) * math.tau / 24
        rows = []
        for k in range(9):
            t = k / 8
            r = 0.55 + 2.93 * t
            y = 5.0 - 1.62 * t - 0.2 * math.sin(t * PI)
            rows.append([(math.sin(a) * (r + b), y + b, math.cos(a) * (r + b)) for a, b in
                         ((a0, 0), (a0 * 0.75 + a1 * 0.25, 0.05 * t), ((a0 + a1) / 2, 0.07 * t), (a0 * 0.25 + a1 * 0.75, 0.05 * t), (a1, 0))])
        sheet(f"Giostra_CanopyGore{i}", rows, cream if i % 2 else crimson, 0.03, parent=spin)
    for i in range(6):
        mount = find(rf"^Giostra_Mount{i}$")[0]
        body_col, mane_col, accent_col = mount_cols[i]
        drop(rf"^Giostra_Mount(LegUp|Knee|LegLow|Hoof)-?1_-?0\.3\d*_{i}$|^Giostra_Mount(Mane\d_|Tail|Girth){i}$")
        for sx in (-1, 1):
            x = sx * 0.13
            lift = 0.12 if sx > 0 else 0.0
            tube(f"Giostra_MountLimbF{sx}_{i}", [(x, 0.02, 0.32), (x * 1.1, -0.2, 0.5 + lift), (x * 1.1, -0.36, 0.6 + lift), (x * 1.1, -0.5, 0.46 + lift), (x * 1.1, -0.58, 0.4 + lift)], [0.12, 0.075, 0.052, 0.04, 0.048], body_col, parent=mount)
            tube(f"Giostra_MountLimbB{sx}_{i}", [(x, 0.0, -0.32), (x * 1.15, -0.24, -0.36), (x * 1.15, -0.4, -0.52 - lift), (x * 1.15, -0.58, -0.56 - lift), (x * 1.15, -0.68, -0.64 - lift)], [0.17, 0.09, 0.054, 0.04, 0.048], body_col, parent=mount)
            sphere(f"Giostra_MountShoeF{sx}_{i}", 0.056, 0.05, 0.062, accent_col, (x * 1.1, -0.61, 0.385 + lift), parent=mount)
            sphere(f"Giostra_MountShoeB{sx}_{i}", 0.056, 0.05, 0.062, accent_col, (x * 1.15, -0.71, -0.665 - lift), parent=mount)
        tube(f"Giostra_MountCrest_{i}", [(0, 0.1, 0.24), (0, 0.34, 0.4), (0, 0.5, 0.52)], [0.22, 0.15, 0.13], body_col, parent=mount)
        fuse(f"Giostra_MountSculpt{i}", rf"^Giostra_Mount(Body|Chest|Neck|Head|Crest_){i}$|^Giostra_MountLimb[FB]-?1_{i}$", voxel=0.026, smooth=4, tris=2000)
        for k in range(5):
            t = k / 4
            y, z = 0.62 - 0.42 * t, 0.46 - 0.2 * t
            side = 0.07 if k % 2 else -0.07
            tube(f"Giostra_MountLock{k}_{i}", [(0, y, z), (side, y + 0.01, z - 0.13), (side * 1.5, y - 0.14, z - 0.17)], [0.05, 0.05, 0.008], mane_col, parent=mount)
        tube(f"Giostra_MountTailTress{i}", [(0, 0.1, -0.46), (0, 0.17, -0.66), (0.03, -0.06, -0.82), (0, -0.32, -0.76)], [0.04, 0.07, 0.075, 0.01], mane_col, parent=mount)

    export_glb("giostra.glb", OUT)


def build_barca():
    reset(tol=0.002, ao=0.5)
    wood = mat("barca_wood", "#543a27", rough=0.82)
    wood_l = mat("barca_woodl", "#7c5839", rough=0.8)
    wood_d = mat("barca_woodd", "#3a281c", rough=0.85)
    teal = mat("barca_teal", "#1f676b", rough=0.72)
    gold = mat("barca_gold", "#e0ab46", rough=0.32, metal=0.68)
    bright = mat("barca_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.5)
    cream = mat("barca_cream", "#f1e5ca", rough=0.82)
    ox = mat("barca_ox", "#8a2f34", rough=0.75)
    amber = mat("barca_amber", "#ffd08a", emit="#ffd08a", emit_strength=1.85)
    glass = mat("barca_glass", "#ffe8bd", rough=0.15, alpha=0.4)
    dark = mat("barca_dark", "#241f2e", rough=0.8)
    rose = mat("barca_rose", "#c95d6a", rough=0.72)
    twine = mat("barca_twine", "#b08a5c", rough=0.9)

    # ------------------------------------------------------------ deck & hull (deck top around y=0.43)
    box("Barca_Deck", (1.15, 0.12, 3.3), wood_l, (0, 0.37, 0))
    for i in range(8):
        box(f"Barca_DeckPlank{i}", (1.1, 0.022, 0.07), wood, (0, 0.432, -1.42 + i * 0.405))
    box("Barca_Keel", (0.82, 0.22, 3.5), wood_d, (0, 0.17, 0), bevel=0.05, smooth=True)
    # two-strake sides
    for sx in (-1, 1):
        box(f"Barca_StrakeLow{sx}", (0.11, 0.32, 3.25), wood, (sx * 0.63, 0.36, 0), rot=(0, 0, sx * 0.2), bevel=0.03, smooth=True)
        box(f"Barca_StrakeHigh{sx}", (0.11, 0.28, 3.3), wood_l, (sx * 0.74, 0.6, 0), rot=(0, 0, sx * 0.26), bevel=0.03, smooth=True)
        box(f"Barca_Rail{sx}", (0.1, 0.09, 3.34), gold, (sx * 0.815, 0.77, 0), rot=(0, 0, sx * 0.26), bevel=0.03)
        for oz in (-1.2, 0, 1.2):
            sphere(f"Barca_RailStud{sx}_{oz}", 0.06, 0.06, 0.045, bright, (sx * 0.845, 0.79, oz), ico=True)
        box(f"Barca_RubRail{sx}", (0.07, 0.09, 3.1), wood_d, (sx * 0.66, 0.47, 0), rot=(0, 0, sx * 0.2), bevel=0.025)
        for oz in (-1.15, 1.15):
            torus(f"Barca_TieRing{sx}_{oz}", 0.075, 0.022, gold, (sx * 0.83, 0.68, oz), rot=(0, PI / 2, 0), major_seg=12, minor_seg=5, smooth=True)

    # ------------------------------------------------------------ prow (+z)
    box("Barca_ProwStem", (0.22, 0.95, 0.26), wood, (0, 0.86, 1.68), rot=(-0.32, 0, 0), bevel=0.05, smooth=True)
    box("Barca_ProwCap", (0.3, 0.14, 0.32), gold, (0, 1.33, 1.84), rot=(-0.32, 0, 0), bevel=0.04, smooth=True)
    sphere("Barca_Figurehead", 0.19, 0.2, 0.19, gold, (0, 1.52, 1.94), ico=True)
    leaf("Barca_FigureheadWingL", 0.46, 0.18, 0.05, teal, (-0.08, 1.56, 1.88), rot=(-0.4, 0, 1.0))
    leaf("Barca_FigureheadWingR", 0.46, 0.18, 0.05, teal, (0.08, 1.56, 1.88), rot=(-0.4, 0, -1.0))
    cyl("Barca_ProwMast", 0.04, 0.055, 1.5, gold, (0, 2.16, 1.88), segs=8, smooth=True)
    torus("Barca_ProwHook", 0.095, 0.024, gold, (0, 2.94, 1.88), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=6, smooth=True)
    sphere("Barca_ProwLanternCore", 0.125, 0.165, 0.125, amber, (0, 2.7, 1.88), segs=12, rings=8, smooth=True)
    cyl("Barca_ProwLanternGlass", 0.105, 0.12, 0.26, glass, (0, 2.7, 1.88), segs=6)
    for k in range(6):
        a = k * math.tau / 6
        box(f"Barca_ProwLanternBar{k}", (0.018, 0.3, 0.018), gold, (math.sin(a) * 0.125, 2.7, 1.88 + math.cos(a) * 0.125), rot=(0, a, 0))
    cone("Barca_ProwLanternRoof", 0.15, 0.12, gold, (0, 2.9, 1.88), segs=8, smooth=True)
    cone("Barca_ProwLanternDrop", 0.06, 0.14, gold, (0, 2.53, 1.88), rot=(PI, 0, 0), segs=7, smooth=True)
    # small mast & pennant behind the stern shelf
    cyl("Barca_Mast", 0.04, 0.05, 1.4, wood, (0, 1.12, -1.45), segs=8, smooth=True)
    sphere("Barca_MastTip", 0.06, 0.07, 0.06, bright, (0, 1.85, -1.45), ico=True)
    box("Barca_Pennant", (0.5, 0.28, 0.03), teal, (0.25, 1.66, -1.45), rot=(0, 0, -0.12), bevel=0.015, smooth=True)
    star("Barca_PennantStar", 4, 0.08, 0.03, 0.035, bright, (0.25, 1.67, -1.43), rot=(0, 0, -0.12))

    # ------------------------------------------------------------ stern shelves & cargo
    box("Barca_SternWall", (1.18, 0.6, 0.15), wood, (0, 0.64, -1.62), rot=(0.16, 0, 0), bevel=0.04, smooth=True)
    box("Barca_SternShelf1", (0.98, 0.09, 0.36), wood_l, (0, 0.98, -1.55), bevel=0.03)
    box("Barca_SternShelf2", (0.9, 0.08, 0.32), wood_l, (0, 1.36, -1.62), bevel=0.03)
    for sx in (-1, 1):
        box(f"Barca_ShelfPost{sx}", (0.08, 1.15, 0.12), wood, (sx * 0.57, 0.82, -1.52), bevel=0.025)
    # shelf 1 objects
    for i, (ox_, h, m) in enumerate(((-0.3, 0.26, ox), (-0.02, 0.32, teal), (0.27, 0.24, cream))):
        box(f"Barca_BookA{i}", (0.24, 0.09, 0.26), [ox, teal, cream][i], (ox_, 1.075 + i * 0.0, -1.55), rot=(0, 0.12 * (i - 1), 0), bevel=0.028, smooth=True)
        box(f"Barca_BookB{i}", (0.22, 0.08, 0.24), [cream, ox, teal][i], (ox_, 1.165, -1.55), rot=(0, -0.1 * (i - 1), 0), bevel=0.025, smooth=True)
    sphere("Barca_Globe", 0.13, 0.13, 0.13, teal, (0.3, 1.43, -1.6), segs=12, rings=8, smooth=True)
    torus("Barca_GlobeRing", 0.17, 0.02, gold, (0.3, 1.43, -1.6), rot=(0.8, 0.3, 0.2), major_seg=14, minor_seg=4, smooth=True)
    cyl("Barca_Candle", 0.05, 0.06, 0.2, cream, (-0.22, 1.5, -1.62), segs=8, smooth=True)
    sphere("Barca_CandleFlame", 0.055, 0.085, 0.055, amber, (-0.22, 1.65, -1.62), ico=True)
    # crate, barrel, blanket & chest in the boat
    box("Barca_Crate", (0.46, 0.34, 0.38), wood, (0.02, 0.61, 0.72), bevel=0.04, smooth=True)
    box("Barca_CrateBand", (0.48, 0.05, 0.4), wood_d, (0.02, 0.72, 0.72))
    cyl("Barca_Barrel", 0.16, 0.17, 0.34, wood_l, (-0.36, 0.6, 0.92), segs=12, smooth=True)
    for k, by in enumerate((0.5, 0.7)):
        torus(f"Barca_BarrelHoop{k}", 0.175, 0.022, dark, (-0.36, by, 0.92), major_seg=14, minor_seg=5, smooth=True)
    box("Barca_BlanketRoll", (0.2, 0.16, 0.56), cream, (-0.36, 0.52, -0.55), rot=(0, 0.05, 0), bevel=0.06, smooth=True)
    torus("Barca_BlanketStrap", 0.115, 0.025, ox, (-0.36, 0.52, -0.55), rot=(0, PI / 2, 0), major_seg=14, minor_seg=5, smooth=True)
    # coiled rope and lantern hook
    torus("Barca_RopeCoil", 0.16, 0.045, twine, (0.38, 0.48, -0.75), major_seg=16, minor_seg=6, smooth=True)
    torus("Barca_RopeCoil2", 0.11, 0.04, twine, (0.38, 0.53, -0.75), major_seg=14, minor_seg=6, smooth=True)

    # ------------------------------------------------------------ oars (pivots rotate around X)
    for side, sx in (("L", -1), ("R", 1)):
        oar = empty(f"Barca_Oar{side}", (sx * 0.88, 0.78, 0.25))
        torus(f"Barca_Oar{side}_Lock", 0.11, 0.032, gold, (0, 0, 0.05), major_seg=14, minor_seg=6, smooth=True, parent=oar)
        box(f"Barca_Oar{side}_Shaft", (0.06, 0.06, 2.15), wood_l, (sx * 0.12, -0.2, 0.28), rot=(-0.25, sx * -0.3, 0), bevel=0.02, smooth=True, parent=oar)
        box(f"Barca_Oar{side}_Blade", (0.36, 0.05, 0.74), wood, (sx * 0.48, -0.54, 1.28), rot=(-0.25, sx * -0.3, 0), bevel=0.03, smooth=True, parent=oar)
        box(f"Barca_Oar{side}_BladeTip", (0.3, 0.055, 0.14), gold, (sx * 0.57, -0.64, 1.6), rot=(-0.25, sx * -0.3, 0), bevel=0.025, parent=oar)
        sphere(f"Barca_Oar{side}_Handle", 0.07, 0.07, 0.07, bright, (sx * -0.14, 0.05, -0.72), ico=True, parent=oar)

    # ---- polish pass: lifebuoy, glass float net, prow halo and ribbons, shelf scrolls and potion, mug on barrel
    torus("Barca_Lifebuoy", 0.26, 0.06, cream, (0.895, 0.56, -0.18), rot=(0, 0, PI / 2), major_seg=22, minor_seg=7, smooth=True)
    for k in range(4):
        a = k * math.pi / 2 + 0.55
        box(f"Barca_LifebuoyBand{k}", (0.145, 0.12, 0.12), ox, (0.91, 0.56 + math.cos(a) * 0.26, -0.18 + math.sin(a) * 0.26), rot=(a + PI / 2, 0, 0), bevel=0.02)
    torus("Barca_LifebuoyRope", 0.06, 0.018, twine, (0.9, 0.84, -0.18), rot=(0, 0, PI / 2), major_seg=12, minor_seg=4, smooth=True)
    barca_cyan = mat("barca_cyan", "#8fe8ff", rough=0.2, emit="#8fe8ff", emit_strength=1.1)
    for k, (fx_, fy_, fz_, fr_, fm_) in enumerate(((-0.9, 0.62, -0.52, 0.115, teal), (-0.92, 0.48, -0.66, 0.095, barca_cyan), (-0.88, 0.55, -0.38, 0.085, cream))):
        sphere(f"Barca_Float{k}", fr_, fr_, fr_, fm_, (fx_, fy_, fz_), segs=12, rings=8, smooth=True)
    torus("Barca_FloatNet", 0.16, 0.025, twine, (-0.9, 0.55, -0.52), rot=(0.2, 0.3, 0.4), major_seg=14, minor_seg=5, smooth=True)
    torus("Barca_FigureheadHalo", 0.24, 0.028, gold, (0, 1.52, 1.88), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=5, smooth=True)
    star("Barca_FigureheadStar", 4, 0.075, 0.03, 0.035, bright, (0, 1.52, 2.135))
    for sx in (-1, 1):
        leaf(f"Barca_FigureheadRibbon{sx}", 0.42, 0.15, 0.035, teal if sx > 0 else ox, (sx * 0.09, 1.45, 1.86), rot=(-0.3, 0, sx * 1.05))
        sphere(f"Barca_ProwLanternGem{sx}", 0.045, 0.045, 0.03, bright, (sx * 0.095, 2.7, 2.01), ico=True)
    torus("Barca_ProwLanternChainLink", 0.05, 0.015, gold, (0, 2.99, 1.88), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=4, smooth=True)
    cone("Barca_ProwLanternTassel", 0.05, 0.16, ox, (0, 2.42, 1.88), rot=(PI, 0, 0), segs=6, smooth=True)
    cyl("Barca_ShelfScroll", 0.05, 0.05, 0.62, cream, (-0.02, 1.44, -1.57), rot=(0, 0, PI / 2), segs=9, smooth=True)
    torus("Barca_ShelfScrollBand", 0.054, 0.014, teal, (-0.02, 1.44, -1.57), rot=(0, 0, PI / 2), major_seg=12, minor_seg=4, smooth=True)
    sphere("Barca_ShelfPotion", 0.075, 0.095, 0.075, glass, (0.33, 1.57, -1.6), segs=12, rings=8, smooth=True)
    cyl("Barca_ShelfPotionNeck", 0.028, 0.036, 0.08, glass, (0.33, 1.69, -1.6), segs=8, smooth=True)
    sphere("Barca_ShelfPotionCore", 0.045, 0.055, 0.045, amber, (0.33, 1.56, -1.6), ico=True)
    cyl("Barca_ShelfPotionCork", 0.026, 0.022, 0.04, wood, (0.33, 1.74, -1.6), segs=6, smooth=True)
    cyl("Barca_Mug", 0.062, 0.068, 0.11, cream, (-0.36, 0.83, 0.92), segs=10, smooth=True)
    torus("Barca_MugHandle", 0.048, 0.015, teal, (-0.29, 0.83, 0.92), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    sphere("Barca_CrateStar", 0.06, 0.06, 0.025, bright, (0.02, 0.6, 0.92), ico=True)
    torus("Barca_DeckRope", 0.1, 0.028, twine, (0.36, 0.5, 0.18), major_seg=14, minor_seg=5, smooth=True)
    star("Barca_PennantStarB", 4, 0.07, 0.028, 0.03, bright, (0.33, 1.67, -1.42), rot=(0, 0, -0.12))
    # ---- sculpt pass: clinker-built hull lofted from stern to stem, one-piece oars
    drop(r"^Barca_(Deck|DeckPlank\d|Keel|StrakeLow-?1|StrakeHigh-?1|Rail-?1|RailStud.*|RubRail-?1|TieRing.*|ProwStem|SternWall|Oar[LR]_\w+)$")

    def beam(z):
        t = z / 1.72
        return 0.86 * (1 - 0.95 * max(0.0, t) ** 2.7 - 0.2 * max(0.0, -t) ** 2.4)

    def rail(z):
        t = z / 1.72
        return 0.76 + (0.4 if t > 0 else 0.16) * abs(t) ** 2.6

    def shell(z, a, out=0.0):
        t = z / 1.72
        bottom = 0.05 + 0.3 * max(0.0, t) ** 3 + 0.1 * max(0.0, -t) ** 3
        return ((beam(z) + out) * math.sin(a), rail(z) - (rail(z) - bottom + out) * math.cos(a), z)

    stations = [-1.68 + 3.38 * i / 20 for i in range(21)]
    for sx in (-1, 1):
        for k in range(5):
            a0, a1 = k * PI / 10, (k + 1) * PI / 10 + 0.035
            rows = []
            for z in stations:
                row = [shell(z, a, 0.028 * (1 - f)) for f, a in ((0, a0), (0.5, (a0 + a1) / 2), (1, min(a1, PI / 2)))]
                rows.append([(sx * x, y, zz) for x, y, zz in row])
            sheet(f"Barca_Strake{sx}_{k}", rows, (wood_l if k % 2 else wood) if k < 4 else teal, 0.03)
        gunwale = [(sx * (beam(z) + 0.01), rail(z) + 0.02, z) for z in stations[::2]]
        tube(f"Barca_Gunwale{sx}", gunwale, [0.042] * len(gunwale), gold, steps=30, ring=8)
        for z in (-1.2, 0.0, 1.0):
            sphere(f"Barca_RailLight{sx}_{z}", 0.055, 0.055, 0.055, bright, (sx * beam(z), rail(z) + 0.075, z))
        for z in (-1.0, 0.8):
            torus(f"Barca_MooringRing{sx}_{z}", 0.07, 0.018, gold, (sx * (beam(z) + 0.04), rail(z) - 0.12, z), rot=(0, 0, PI / 2), major_seg=14, minor_seg=6)
    tube("Barca_KeelBeam", [(0, 0.2, -1.74), (0, 0.06, -1.2), (0, 0.02, 0.0), (0, 0.08, 1.0), (0, 0.4, 1.66), (0, 0.95, 1.8), (0, 1.32, 1.84)], [0.06, 0.07, 0.07, 0.075, 0.09, 0.09, 0.07], wood_d, steps=30, ring=10)
    n = 9
    for k in range(n):  # floorboards cut to the shape of the hull
        x0, x1 = -0.7 + 1.4 * k / n + 0.006, -0.7 + 1.4 * (k + 1) / n - 0.006
        reach = max(abs(x0), abs(x1))
        zs = [z for z in stations if beam(z) * 0.86 > reach]
        if len(zs) > 1:
            sheet(f"Barca_Floor{k}", [[(x0, 0.43, z), (x1, 0.43, z)] for z in (zs[0], (zs[0] + zs[-1]) / 2, zs[-1])], wood_l if k % 2 else wood, 0.035)
    back = [shell(-1.68, a) for a in [k * PI / 16 for k in range(9)]]
    sheet("Barca_Transom", [[(-x, y, z), (0, y, z - 0.03), (x, y, z)] for x, y, z in back], wood, 0.06)
    tube("Barca_TransomCap", [(-back[-1][0], back[-1][1], -1.68), (0, back[-1][1] + 0.05, -1.7), (back[-1][0], back[-1][1], -1.68)], [0.045, 0.05, 0.045], gold)
    for side, sx in (("L", -1), ("R", 1)):
        oar = find(rf"^Barca_Oar{side}$")[0]
        torus(f"Barca_Oar{side}_Lock", 0.085, 0.024, gold, (0, -0.02, 0.05), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=6, parent=oar)
        tube(f"Barca_Oar{side}_Shaft", [(sx * -0.16, 0.12, -0.78), (0, -0.02, 0.05), (sx * 0.4, -0.45, 1.05)], [0.03, 0.036, 0.03], wood_l, parent=oar)
        tube(f"Barca_Oar{side}_Blade", [(sx * 0.37, -0.42, 0.97), (sx * 0.45, -0.51, 1.2), (sx * 0.53, -0.6, 1.45), (sx * 0.57, -0.645, 1.6)], [0.035, 0.12, 0.15, 0.09], wood, parent=oar, ring=14, flat=0.2)
        tube(f"Barca_Oar{side}_BladeTip", [(sx * 0.545, -0.618, 1.5), (sx * 0.58, -0.655, 1.62)], [0.155, 0.095], gold, parent=oar, ring=14, flat=0.22)
        sphere(f"Barca_Oar{side}_Handle", 0.048, 0.048, 0.06, bright, (sx * -0.165, 0.125, -0.8), parent=oar)

    export_glb("barca.glb", OUT)


def build_small_props():
    # ------------------------------------------------------------ key
    reset()
    gold = mat("key_gold", "#e0ab46", rough=0.3, metal=0.78, emit="#e0ab46", emit_strength=0.22)
    bright = mat("key_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.2, metal=0.3)
    teal = mat("key_teal", "#2f8c8a", rough=0.5, emit="#2f8c8a", emit_strength=0.3)
    cyl("Chiave_Shaft", 0.042, 0.042, 0.58, gold, (0, 0, 0.04), rot=(PI / 2, 0, 0), segs=10, smooth=True)
    for k, bz in enumerate((-0.2, 0.2)):
        torus(f"Chiave_ShaftBand{k}", 0.046, 0.015, bright, (0, 0, bz), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=5, smooth=True)
    torus("Chiave_Bow", 0.155, 0.05, gold, (0, 0, -0.34), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=7, smooth=True)
    star("Chiave_BowStar", 6, 0.085, 0.038, 0.06, bright, (0, 0, -0.34))
    sphere("Chiave_BowGem", 0.04, 0.04, 0.04, teal, (0, 0, -0.34), ico=True)
    box("Chiave_Tooth0", (0.17, 0.07, 0.1), gold, (0.1, -0.055, 0.16), bevel=0.02, smooth=True)
    box("Chiave_Tooth1", (0.12, 0.07, 0.08), gold, (0.075, -0.055, 0.27), bevel=0.02, smooth=True)
    sphere("Chiave_TipBead", 0.055, 0.055, 0.03, bright, (0, 0, 0.34), ico=True)
    # ---- polish pass: bow filigree, grip wraps, extra tooth and sparkles
    key_leather = mat("key_leather", "#5a3a27", rough=0.82)
    for k in range(4):
        a = k * math.pi / 2 + 0.65
        sphere(f"Chiave_BowFiligree{k}", 0.03, 0.03, 0.02, bright if k % 2 == 0 else gold, (math.cos(a) * 0.155, math.sin(a) * 0.155, -0.34), ico=True)
    for k, bz_ in enumerate((-0.08, 0.0, 0.08)):
        torus(f"Chiave_GripWrap{k}", 0.047, 0.012, key_leather, (0, 0, bz_), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    box("Chiave_Tooth2", (0.11, 0.065, 0.082), gold, (0.08, -0.05, 0.035), bevel=0.018, smooth=True)
    star("Chiave_ShaftStar", 4, 0.055, 0.022, 0.03, bright, (0, 0, -0.12), rot=(0, 0, 0.3))
    sphere("Chiave_SparkA", 0.025, 0.025, 0.018, bright, (0.2, 0.14, 0.04), ico=True)
    sphere("Chiave_SparkB", 0.02, 0.02, 0.016, teal, (-0.14, -0.1, 0.06), ico=True)
    drop(r"^Chiave_(Spark[AB]|Tooth\d)$")
    for k, (z, reach, wide) in enumerate(((0.1, 0.13, 0.05), (0.18, 0.19, 0.055), (0.265, 0.16, 0.05))):
        box(f"Chiave_Bit{k}", (reach, 0.04, wide), gold, (reach / 2, 0, z), bevel=0.01)
        box(f"Chiave_BitNotch{k}", (0.03, 0.05, wide + 0.02), gold, (reach - 0.01, 0, z), bevel=0.008)
    box("Chiave_BitSpine", (0.05, 0.036, 0.23), gold, (0.05, 0, 0.18), bevel=0.01)

    export_glb("chiave.glb", OUT)

    # ------------------------------------------------------------ bottle
    reset()
    glass = mat("bott_glass", "#3f9a90", rough=0.12, alpha=0.62, emit="#2f7a72", emit_strength=0.22)
    cork = mat("bott_cork", "#c9a071", rough=0.9)
    cream = mat("bott_label", "#f1e5ca", rough=0.84)
    ink = mat("bott_ink", "#3a2a22", rough=0.8)
    teal = mat("bott_teal", "#2f8c8a", rough=0.6)
    twine = mat("bott_twine", "#b08a5c", rough=0.9)
    cyl("Bottiglia_Body", 0.11, 0.132, 0.44, glass, (0, -0.03, 0), segs=16, smooth=True)
    sphere("Bottiglia_Shoulder", 0.11, 0.07, 0.11, glass, (0, 0.2, 0), segs=16, rings=8, smooth=True)
    cyl("Bottiglia_Neck", 0.042, 0.058, 0.2, glass, (0, 0.31, 0), segs=12, smooth=True)
    torus("Bottiglia_Lip", 0.05, 0.016, glass, (0, 0.41, 0), major_seg=14, minor_seg=5, smooth=True)
    cyl("Bottiglia_Cork", 0.036, 0.04, 0.08, cork, (0, 0.45, 0), segs=10, smooth=True)
    torus("Bottiglia_Twine", 0.048, 0.013, twine, (0, 0.39, 0), major_seg=14, minor_seg=5, smooth=True)
    box("Bottiglia_Label", (0.155, 0.15, 0.012), cream, (0, 0.0, 0.132), bevel=0.005)
    box("Bottiglia_LabelLine", (0.09, 0.022, 0.014), ink, (0, 0.025, 0.137))
    box("Bottiglia_LabelLine2", (0.06, 0.016, 0.014), teal, (0, -0.015, 0.137))
    # ---- polish pass: glowing liquid, highlights, label border, wax seal, twine bow, bubbles
    bott_hi = mat("bott_hi", "#dff4fb", rough=0.15, emit="#bfe8ff", emit_strength=0.5, alpha=0.5)
    bott_liq = mat("bott_liq", "#2f8a7e", rough=0.2, emit="#2f8a7e", emit_strength=0.5, alpha=0.6)
    gold = mat("bott_gold", "#e0ab46", rough=0.3, metal=0.7, emit="#e0ab46", emit_strength=0.2)
    cyl("Bottiglia_Liquid", 0.1, 0.105, 0.26, bott_liq, (0, -0.09, 0), segs=14, smooth=True)
    for k, (bx_, by_, bz_, br_) in enumerate(((-0.05, -0.02, 0.04, 0.024), (0.055, -0.12, -0.03, 0.02), (0.015, -0.18, 0.05, 0.018))):
        sphere(f"Bottiglia_Bubble{k}", br_, br_, br_, cream, (bx_, by_, bz_), ico=True)
    for sx in (-1, 1):
        box(f"Bottiglia_Highlight{sx}", (0.016, 0.25, 0.01), bott_hi, (sx * 0.086, -0.02, 0.072), rot=(0, 0, sx * -0.08))
    box("Bottiglia_LabelBorderT", (0.16, 0.012, 0.014), gold, (0, 0.068, 0.133))
    box("Bottiglia_LabelBorderB", (0.16, 0.012, 0.014), gold, (0, -0.068, 0.133))
    star("Bottiglia_LabelStar", 4, 0.032, 0.013, 0.016, gold, (0, -0.032, 0.139))
    torus("Bottiglia_FoilBand", 0.052, 0.012, gold, (0, 0.35, 0), major_seg=14, minor_seg=4, smooth=True)
    for sx in (-1, 1):
        leaf(f"Bottiglia_TwineLoop{sx}", 0.1, 0.045, 0.02, twine, (sx * 0.055, 0.4, 0.055), rot=(0.1, sx * 0.2, sx * 1.3))
    sphere("Bottiglia_TwineKnot", 0.028, 0.028, 0.028, twine, (0.0, 0.4, 0.066), ico=True)
    star("Bottiglia_CorkStar", 4, 0.035, 0.014, 0.018, gold, (0, 0.495, 0), rot=(-PI / 2, 0, 0))
    drop(r"^Bottiglia_Highlight-?1$")
    wrap(r"^Bottiglia_Label", 0.126, 0.132)

    export_glb("bottiglia.glb", OUT)

    # ------------------------------------------------------------ book
    reset()
    cover = mat("libro_cover", "#8a2f34", rough=0.68)
    cover_d = mat("libro_coverd", "#611f26", rough=0.72)
    pages = mat("libro_pages", "#f1e5ca", rough=0.84)
    gold = mat("libro_gold", "#e0ab46", rough=0.32, metal=0.68)
    bright = mat("libro_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.25)
    teal = mat("libro_teal", "#2f8c8a", rough=0.6)

    box("Libro_Cover", (0.46, 0.6, 0.085), cover, (0, 0, 0), bevel=0.03, smooth=True)
    box("Libro_Spine", (0.09, 0.62, 0.12), cover_d, (-0.215, 0, 0), bevel=0.035, smooth=True)
    for k, by in enumerate((-0.2, 0.0, 0.2)):
        box(f"Libro_SpineBand{k}", (0.095, 0.03, 0.125), gold, (-0.215, by, 0))
    box("Libro_Pages", (0.4, 0.55, 0.072), pages, (0.022, 0, 0.012), bevel=0.012)
    box("Libro_PagesLines", (0.36, 0.44, 0.074), mat("libro_pagesl", "#e5d6b6", rough=0.86), (0.025, 0, 0.012))
    star("Libro_Emblem", 8, 0.1, 0.04, 0.026, bright, (0.02, 0.02, 0.048))
    for sx in (-1, 1):
        for sy in (-1, 1):
            star(f"Libro_Corner{sx}_{sy}", 4, 0.05, 0.018, 0.028, gold, (0.02 + sx * 0.185, sy * 0.255, 0.046))
    box("Libro_TitleLine", (0.24, 0.03, 0.024), gold, (0.02, 0.17, 0.048))
    box("Libro_TitleLine2", (0.16, 0.022, 0.024), gold, (0.02, 0.125, 0.048))
    box("Libro_Ribbon", (0.035, 0.22, 0.02), teal, (0.08, -0.34, 0.0), rot=(0.1, 0, 0.1))
    # ---- polish pass: gilded sun ring, page edge lines, long bookmark tail, headbands
    pages_l = mat("libro_pagesl", "#e5d6b6", rough=0.86)
    torus("Libro_EmblemRing", 0.135, 0.012, gold, (0.02, 0.02, 0.05), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=4, smooth=True)
    for k, pz_ in enumerate((0.012, 0.032, 0.052)):
        box(f"Libro_PageEdgeLine{k}", (0.012, 0.54, 0.006), cover_d if k == 1 else pages_l, (0.238, 0, pz_), bevel=0.0)
    box("Libro_PageEdgeBottom", (0.4, 0.012, 0.02), pages_l, (0.022, -0.278, 0.012))
    box("Libro_SpineHeadbandA", (0.1, 0.028, 0.13), teal, (-0.215, 0.3, 0), bevel=0.01)
    box("Libro_SpineHeadbandB", (0.1, 0.028, 0.13), gold, (-0.215, -0.3, 0), bevel=0.01)
    leaf("Libro_BookmarkTail", 0.24, 0.085, 0.02, teal, (0.09, -0.4, 0.005), rot=(PI, 0, 0.12))
    sphere("Libro_BookmarkBead", 0.032, 0.032, 0.024, bright, (0.115, -0.64, 0.0), ico=True)
    for sx in (-1, 1):
        for sy in (-1, 1):
            star(f"Libro_CornerStarB{sx}_{sy}", 4, 0.035, 0.014, 0.022, bright, (0.02 + sx * 0.16, sy * 0.22, 0.052))
    box("Libro_TitleLine3", (0.1, 0.02, 0.024), gold, (0.02, 0.085, 0.048))
    export_glb("libro.glb", OUT)

    # ------------------------------------------------------------ umbrella
    reset()
    red = mat("ombrello_red", "#b33a34", rough=0.7, emit="#b33a34", emit_strength=0.16)
    red_d = mat("ombrello_redd", "#8a2a28", rough=0.74)
    teal = mat("ombrello_teal", "#1f676b", rough=0.72)
    wood = mat("ombrello_wood", "#6d4b2f", rough=0.82)
    gold = mat("ombrello_gold", "#e0ab46", rough=0.32, metal=0.68)
    bright = mat("ombrello_bright", "#ffe4a8", emit="#ffe4a8", emit_strength=1.25)
    ink = mat("ombrello_ink", "#1b1726", rough=0.8)

    cone("Ombrello_Canopy", 0.95, 0.4, red, (0, 0.58, 0), segs=10, smooth=True)
    for i in range(5):
        a = i * math.tau / 5 + 0.15
        # alternating teal/parchment gores
        leaf(f"Ombrello_Gore{i}", 0.82, 0.48, 0.035, teal if i % 2 == 0 else red_d, (math.sin(a) * 0.08, 0.72, math.cos(a) * 0.08), rot=(PI - 0.68, 0, a), )
        box(f"Ombrello_Rib{i}", (0.035, 0.06, 0.92), wood, (math.sin(a) * 0.48, 0.42, math.cos(a) * 0.48), rot=(0.42, a, 0), bevel=0.01)
        sphere(f"Ombrello_RibTip{i}", 0.04, 0.04, 0.04, gold, (math.sin(a) * 0.94, 0.38, math.cos(a) * 0.94), ico=True)
    sphere("Ombrello_TopCap", 0.07, 0.09, 0.07, gold, (0, 0.83, 0), ico=True)
    cone("Ombrello_Spike", 0.04, 0.16, bright, (0, 0.94, 0), segs=6, smooth=True)
    cyl("Ombrello_Shaft", 0.028, 0.032, 1.55, wood, (0, -0.1, 0), segs=8, smooth=True)
    torus("Ombrello_ShaftRing", 0.04, 0.018, gold, (0, 0.25, 0), major_seg=12, minor_seg=5, smooth=True)
    torus("Ombrello_Handle", 0.13, 0.036, wood, (0.12, -0.92, 0), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=6, arc=PI, smooth=True)
    sphere("Ombrello_HandleTip", 0.042, 0.042, 0.042, gold, (0.26, -0.91, 0), ico=True)
    # tied ribbon around canopy
    torus("Ombrello_Tie", 0.2, 0.035, bright, (0, 0.42, 0), major_seg=16, minor_seg=5, smooth=True)
    # ---- polish pass: rib struts, wrist strap and tassel, top star, extra rim beads
    for i in range(5):
        a = i * math.tau / 5 + 0.15
        rod(f"Ombrello_Strut{i}", (0, 0.25, 0), (math.sin(a) * 0.5, 0.4, math.cos(a) * 0.5), 0.014, wood)
        sphere(f"Ombrello_RimBead{i}", 0.032, 0.032, 0.03, bright if i % 2 == 0 else gold, (math.sin(a) * 0.93, 0.4, math.cos(a) * 0.93), ico=True)
    star("Ombrello_TopStar", 4, 0.07, 0.028, 0.03, bright, (0, 1.05, 0))
    torus("Ombrello_WristStrap", 0.075, 0.018, teal, (0.29, -0.95, 0), rot=(0, 0, 0.55), major_seg=14, minor_seg=5, smooth=True)
    sphere("Ombrello_StrapBead", 0.036, 0.036, 0.03, gold, (0.33, -1.0, 0), ico=True)
    leaf("Ombrello_StrapTassel", 0.18, 0.07, 0.03, teal, (0.31, -1.08, 0), rot=(PI, 0, 0.08))
    # ---- sculpt pass: eight stretched gores on bent ribs, one-piece crook handle
    drop(r"^Ombrello_(Canopy|Gore\d|Rib\d|RibTip\d|RimBead\d|Strut\d|Handle|HandleTip|Tie)$")
    for i in range(8):
        a0, a1 = i * math.tau / 8, (i + 1) * math.tau / 8
        rows = []
        for k in range(9):
            t = k / 8
            row = []
            for j in range(7):
                u = j / 6
                a = a0 + (a1 - a0) * u
                slack = 4 * u * (1 - u)
                r = 0.95 * math.sin(t * 1.32) / math.sin(1.32) * (1 - 0.1 * slack * t ** 3)
                row.append((math.sin(a) * r, 0.84 - 0.46 * (1 - math.cos(t * 1.32)) / (1 - math.cos(1.32)) - 0.035 * slack * math.sin(t * PI), math.cos(a) * r))
            rows.append(row)
        sheet(f"Ombrello_Panel{i}", rows, (red, red_d, red, teal)[i % 4], 0.012)
        rib = []
        for k in range(6):
            t = k / 5
            r = 0.95 * math.sin(t * 1.32) / math.sin(1.32)
            rib.append((math.sin(a0) * r, 0.825 - 0.46 * (1 - math.cos(t * 1.32)) / (1 - math.cos(1.32)), math.cos(a0) * r))
        tube(f"Ombrello_BentRib{i}", rib, [0.014] * 6, wood, ring=6)
        tube(f"Ombrello_Stretcher{i}", [(0, 0.25, 0), (math.sin(a0) * 0.5, 0.66, math.cos(a0) * 0.5)], [0.01, 0.01], gold, ring=6)
        sphere(f"Ombrello_Ferrule{i}", 0.03, 0.03, 0.03, gold, (math.sin(a0) * 0.96, 0.375, math.cos(a0) * 0.96))
    tube("Ombrello_Crook", [(0, -0.8, 0), (0.0, -0.94, 0), (0.07, -1.05, 0), (0.18, -1.04, 0), (0.235, -0.95, 0), (0.24, -0.87, 0)], [0.034, 0.038, 0.04, 0.04, 0.038, 0.03], wood)
    torus("Ombrello_CrookBand", 0.038, 0.014, gold, (0, -0.84, 0), major_seg=14, minor_seg=6)

    export_glb("ombrello.glb", OUT)

    # ------------------------------------------------------------ alarm clock
    reset()
    brass = mat("orol_brass", "#d3a04a", rough=0.3, metal=0.72)
    brass_d = mat("orol_brassd", "#a4782f", rough=0.38, metal=0.65)
    face = mat("orol_face", "#f4ecd9", rough=0.78, emit="#f4ecd9", emit_strength=0.22)
    dark = mat("orol_dark", "#241f2a", rough=0.8)
    red = mat("orol_red", "#c8403a", rough=0.68)
    white = mat("orol_white", "#fbf6ec")

    cyl("Orologio_Body", 0.28, 0.28, 0.17, brass, (0, 0, 0), rot=(PI / 2, 0, 0), segs=24, smooth=True)
    torus("Orologio_Bezel", 0.26, 0.032, brass_d, (0, 0, 0.09), rot=(PI / 2, 0, 0), major_seg=24, minor_seg=6, smooth=True)
    cyl("Orologio_Face", 0.22, 0.22, 0.035, face, (0, 0, 0.088), rot=(PI / 2, 0, 0), segs=24, smooth=True)
    for i in range(12):
        a = i * math.tau / 12
        box(f"Orologio_Tick{i}", (0.018 if i % 3 else 0.03, 0.045 if i % 3 else 0.06, 0.02), dark, (math.sin(a) * 0.18, math.cos(a) * 0.18, 0.112), rot=(0, 0, -a), smooth=True)
    box("Orologio_HandH", (0.034, 0.13, 0.02), dark, (0.0, 0.045, 0.118), rot=(0, 0, 0.45), bevel=0.012, smooth=True)
    box("Orologio_HandM", (0.026, 0.18, 0.02), dark, (0.045, -0.032, 0.12), rot=(0, 0, 2.0), bevel=0.01, smooth=True)
    sphere("Orologio_Pin", 0.032, 0.032, 0.024, red, (0, 0, 0.128), ico=True)
    for sx in (-1, 1):
        sphere(f"Orologio_Bell{sx}", 0.12, 0.105, 0.12, brass, (sx * 0.19, 0.31, 0), segs=14, rings=8, smooth=True)
        sphere(f"Orologio_BellTip{sx}", 0.035, 0.035, 0.035, brass_d, (sx * 0.19, 0.41, 0), ico=True)
        box(f"Orologio_Leg{sx}", (0.065, 0.2, 0.075), brass, (sx * 0.17, -0.31, 0.0), rot=(0, 0, sx * 0.35), bevel=0.022, smooth=True)
        sphere(f"Orologio_LegFoot{sx}", 0.05, 0.035, 0.055, brass_d, (sx * 0.22, -0.4, 0.0), ico=True)
    cyl("Orologio_Hammer", 0.025, 0.025, 0.18, brass, (0, 0.42, 0), segs=8, smooth=True)
    sphere("Orologio_HammerHead", 0.06, 0.06, 0.06, brass_d, (0, 0.52, 0), segs=10, rings=8, smooth=True)
    # little carry handle
    torus("Orologio_Handle", 0.16, 0.025, brass, (0, 0.55, 0), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, arc=PI, smooth=True)
    # ---- polish pass: cardinal star markers, red second hand, hammer spring, bezel studs
    gold = mat("orol_gold", "#ffd27a", emit="#ffd27a", emit_strength=1.2)
    bright = mat("orol_bright", "#ffe6a8", emit="#ffe6a8", emit_strength=1.55)
    for k in range(4):
        a = k * math.pi / 2
        star(f"Orologio_StarMarker{k}", 4, 0.036, 0.014, 0.018, bright if k % 2 == 0 else gold, (math.sin(a) * 0.168, math.cos(a) * 0.168, 0.115), rot=(0, 0, -a))
    box("Orologio_SecondHand", (0.012, 0.2, 0.012), red, (0.035, -0.04, 0.128), rot=(0, 0, 2.55), bevel=0.004, smooth=True)
    sphere("Orologio_SecondsPin", 0.022, 0.022, 0.018, gold, (0, 0, 0.132), ico=True)
    torus("Orologio_SpringA", 0.062, 0.016, brass, (0, 0.43, 0), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, smooth=True)
    torus("Orologio_SpringB", 0.042, 0.014, brass_d, (0, 0.305, 0), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True)
    for k in range(8):
        a = k * math.tau / 8 + 0.35
        sphere(f"Orologio_BezelStud{k}", 0.024, 0.024, 0.018, gold if k % 2 == 0 else brass_d, (math.sin(a) * 0.292, math.cos(a) * 0.292, 0.072), ico=True)
    for sx in (-1, 1):
        sphere(f"Orologio_BellTop{sx}", 0.045, 0.04, 0.045, brass_d, (sx * 0.19, 0.407, 0), ico=True)
        torus(f"Orologio_FootPad{sx}", 0.05, 0.018, brass_d, (sx * 0.22, -0.4, 0), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    drop(r"^Orologio_Handle$")
    tube("Orologio_CarryHandle", [(-0.19, 0.4, 0), (-0.17, 0.55, 0), (-0.09, 0.64, 0), (0, 0.665, 0), (0.09, 0.64, 0), (0.17, 0.55, 0), (0.19, 0.4, 0)], [0.022, 0.024, 0.026, 0.028, 0.026, 0.024, 0.022], brass)

    export_glb("orologio.glb", OUT)

    # ------------------------------------------------------------ letter
    reset()
    paper = mat("lett_paper", "#f4ecd8", rough=0.84, emit="#f4ecd8", emit_strength=0.18)
    paper_d = mat("lett_paperd", "#e3d4b6", rough=0.86)
    ink = mat("lett_ink", "#3a2a22", rough=0.8)
    waxm = mat("lett_wax", "#c8403a", rough=0.5, emit="#c8403a", emit_strength=0.3)
    gold = mat("lett_gold", "#e0ab46", rough=0.35, metal=0.6)
    box("Lettera_Env", (0.5, 0.34, 0.035), paper, (0, 0, 0), rot=(0, 0, 0.1), bevel=0.012, smooth=True)
    leaf("Lettera_Flap", 0.3, 0.42, 0.02, paper_d, (0, 0.16, 0.02), rot=(PI, 0, 0.0), )
    box("Lettera_Stamp", (0.1, 0.12, 0.04), ink, (0.175, 0.085, 0.018), rot=(0, 0, 0.1), bevel=0.01)
    box("Lettera_StampInner", (0.06, 0.075, 0.045), gold, (0.175, 0.085, 0.02), rot=(0, 0, 0.1))
    sphere("Lettera_Wax", 0.07, 0.07, 0.028, waxm, (0, -0.03, 0.035), ico=True)
    star("Lettera_WaxStar", 6, 0.045, 0.018, 0.03, gold, (0, -0.03, 0.042))
    # ---- polish pass: cancellation marks, wax rim and drips, stamp star
    for k in range(3):
        box(f"Lettera_CancelLine{k}", (0.12, 0.012, 0.008), ink, (0.02 + k * 0.035, 0.105 - k * 0.022, 0.026), rot=(0, 0, 0.12 + k * 0.05))
    torus("Lettera_WaxRim", 0.078, 0.016, waxm, (0, -0.03, 0.036), rot=(PI / 2, 0, 0), major_seg=18, minor_seg=5, smooth=True)
    sphere("Lettera_WaxDripA", 0.022, 0.03, 0.016, waxm, (0.055, -0.09, 0.027), ico=True)
    sphere("Lettera_WaxDripB", 0.018, 0.026, 0.014, waxm, (-0.062, -0.075, 0.027), ico=True)
    star("Lettera_StampStar", 4, 0.032, 0.013, 0.014, gold, (0.175, 0.085, 0.043))
    box("Lettera_StampLine", (0.055, 0.012, 0.01), ink, (0.175, 0.03, 0.027), rot=(0, 0, 0.1))
    # ---- sculpt pass: a folded triangular flap with its crease lines
    drop(r"^Lettera_(Flap|CancelLine\d)$")
    ca, sa = math.cos(0.1), math.sin(0.1)

    def on_env(x, y, z):
        return (x * ca - y * sa, x * sa + y * ca, z)

    rows = []
    for k in range(7):
        t = k / 6
        half = 0.243 * (1 - t) + 0.012
        rows.append([on_env(u * half, 0.163 - 0.215 * t, 0.02 + 0.012 * math.sin(t * PI)) for u in (-1, 0, 1)])
    sheet("Lettera_FoldedFlap", rows, paper_d, 0.006)
    for sx in (-1, 1):
        tube(f"Lettera_Crease{sx}", [on_env(sx * 0.243, -0.16, 0.0175), on_env(sx * 0.05, -0.02, 0.0175)], [0.0022, 0.0022], paper_d, ring=6)
    for o in find(r"^Lettera_Stamp"):
        o.location.z -= 0.0
        o.location.x += 0.012

    export_glb("lettera.glb", OUT)

    # ------------------------------------------------------------ lantern fish
    reset()
    cyan = mat("pesce_cyan", "#86e8f2", emit="#86e8f2", emit_strength=0.55)
    pale = mat("pesce_pale", "#e2f8fb", emit="#e2f8fb", emit_strength=0.7, alpha=0.4)
    teal = mat("pesce_teal", "#2f8c9a", rough=0.5, emit="#2f8c9a", emit_strength=0.9)
    dark = mat("pesce_dark", "#14203a", rough=0.8)
    gold = mat("pesce_gold", "#ffd58a", emit="#ffd58a", emit_strength=1.6)

    sphere("Pesce_Body", 0.115, 0.195, 0.29, cyan, (0, 0, 0), segs=16, rings=12, smooth=True)
    sphere("Pesce_Belly", 0.09, 0.125, 0.21, pale, (0, -0.055, 0.04), segs=14, rings=10, smooth=True)
    # fins
    leaf("Pesce_DorsalFin", 0.2, 0.12, 0.03, teal, (0, 0.16, -0.02), rot=(PI - 0.5, 0, 0))
    leaf("Pesce_PectoralL", 0.2, 0.12, 0.028, teal, (-0.09, -0.02, 0.06), rot=(-0.35, 0, 2.2))
    leaf("Pesce_PectoralR", 0.2, 0.12, 0.028, teal, (0.09, -0.02, 0.06), rot=(-0.35, 0, -2.2))
    leaf("Pesce_TailTop", 0.3, 0.16, 0.03, cyan, (0, 0.02, -0.26), rot=(-PI / 2 - 0.45, 0, 0))
    leaf("Pesce_TailBottom", 0.3, 0.16, 0.03, teal, (0, 0.02, -0.26), rot=(-PI / 2 + 0.45, 0, 0))
    for sx in (-1, 1):
        sphere(f"Pesce_Eye{sx}", 0.04, 0.042, 0.032, dark, (sx * 0.085, 0.055, 0.2), smooth=True)
        sphere(f"Pesce_EyeGlint{sx}", 0.014, 0.014, 0.012, pale, (sx * 0.095, 0.068, 0.225), ico=True)
        sphere(f"Pesce_Spot{sx}", 0.04, 0.04, 0.03, pale, (sx * 0.1, 0.05, -0.05), ico=True)
    # antenna & lure
    cyl("Pesce_Antenna", 0.01, 0.012, 0.26, teal, (0, 0.28, 0.2), rot=(-0.55, 0, 0), segs=6, smooth=True)
    sphere("Pesce_Lure", 0.07, 0.07, 0.07, gold, (0, 0.39, 0.26), segs=12, rings=8, smooth=True)
    sphere("Pesce_LureGlow", 0.105, 0.105, 0.105, pale, (0, 0.39, 0.26), ico=True)
    # ---- polish pass: flank scales, ventral and anal fins, barbels, belly glow, tail tip stars
    for sx in (-1, 1):
        for k in range(3):
            sphere(f"Pesce_Scale{sx}_{k}", 0.018, 0.06, 0.065, teal if (k + (sx > 0)) % 2 == 0 else pale, (sx * 0.104, 0.055, -0.05 - k * 0.06), ico=True)
        leaf(f"Pesce_VentralFin{sx}", 0.19, 0.1, 0.026, teal, (sx * 0.07, -0.12, -0.02), rot=(-0.2, 0, sx * 2.45))
        leaf(f"Pesce_Whisker{sx}", 0.2, 0.032, 0.018, gold, (sx * 0.055, 0.0, 0.25), rot=(0.3, 0, sx * -2.55))
        sphere(f"Pesce_TailStar{sx}", 0.045, 0.045, 0.018, gold, (sx * 0.145, 0.035, -0.46), ico=True)
    leaf("Pesce_AnalFin", 0.2, 0.1, 0.026, teal, (0, -0.14, -0.15), rot=(PI - 0.3, 0, 0))
    leaf("Pesce_DorsalFinB", 0.16, 0.09, 0.026, teal, (0, 0.14, -0.15), rot=(PI - 0.55, 0, 0))
    star("Pesce_DorsalTip", 4, 0.055, 0.022, 0.024, gold, (0, 0.23, -0.06), rot=(0.2, 0, 0))
    for k, (gy_, gz_) in enumerate(((-0.155, 0.05), (-0.15, -0.07), (-0.125, -0.18))):
        sphere(f"Pesce_BellyGlow{k}", 0.035, 0.025, 0.045, pale, (0, gy_, gz_), ico=True)
    star("Pesce_LureStar", 4, 0.06, 0.022, 0.026, pale, (0, 0.45, 0.3), rot=(0.2, 0, 0))
    # ---- sculpt pass: one fish-shaped body, a bent rod for the lure
    drop(r"^Pesce_(Antenna|TailStar-?1|Whisker-?1|DorsalTip|Belly|BellyGlow\d)$")
    tube("Pesce_Trunk", [(0, 0.0, 0.29), (0, 0.01, 0.12), (0, 0.01, -0.1), (0, 0.02, -0.26), (0, 0.02, -0.33)], [0.05, 0.13, 0.115, 0.045, 0.03], cyan)
    fuse("Pesce_BodySculpt", r"^Pesce_(Body|Trunk)$", voxel=0.013, smooth=4, tris=2600, tints=[(r"Trunk", "#4fb6cc", 0.5)])
    tube("Pesce_LureRod", [(0, 0.17, 0.12), (0, 0.33, 0.13), (0, 0.42, 0.2), (0, 0.4, 0.26)], [0.018, 0.012, 0.009, 0.008], teal)
    for sx in (-1, 1):
        tube(f"Pesce_Barbel{sx}", [(sx * 0.05, -0.04, 0.27), (sx * 0.1, -0.1, 0.31), (sx * 0.12, -0.19, 0.28)], [0.012, 0.009, 0.003], gold)

    export_glb("pesce_luna.glb", OUT)

    # ------------------------------------------------------------ paper moth
    reset()
    paper = mat("falena_paper", "#f1e5ca", rough=0.84, emit="#f1e5ca", emit_strength=0.32)
    paper_d = mat("falena_paperd", "#e0d1b3", rough=0.86, emit="#e0d1b3", emit_strength=0.24)
    ink = mat("falena_ink", "#3a2a22", rough=0.8)
    dark = mat("falena_dark", "#241f2a", rough=0.8)
    gold = mat("falena_gold", "#e0ab46", rough=0.4, metal=0.5, emit="#e0ab46", emit_strength=0.45)
    sphere("Falena_Body", 0.05, 0.05, 0.15, dark, (0, 0, 0), segs=10, rings=8, smooth=True)
    sphere("Falena_Head", 0.055, 0.05, 0.055, dark, (0, 0, 0.15), ico=True)
    for sx in (-1, 1):
        leaf(f"Falena_WingUpper{sx}", 0.44, 0.34, 0.02, paper, (sx * 0.04, 0.01, 0.06), rot=(0.2, 0, sx * 1.35), )
        leaf(f"Falena_WingLower{sx}", 0.3, 0.24, 0.018, paper_d, (sx * 0.04, 0.005, -0.06), rot=(0.25, 0, sx * 1.95), )
        leaf(f"Falena_InkUpper{sx}", 0.17, 0.11, 0.022, ink, (sx * 0.15, 0.02, 0.03), rot=(0.2, 0, sx * 1.35))
        sphere(f"Falena_InkBead{sx}", 0.035, 0.035, 0.02, ink, (sx * 0.27, 0.045, 0.03), ico=True)
        sphere(f"Falena_InkBead2{sx}", 0.025, 0.025, 0.018, gold, (sx * 0.36, 0.03, 0.01), ico=True)
        # feathery antennae
        cyl(f"Falena_Antenna{sx}", 0.008, 0.01, 0.2, dark, (sx * 0.035, 0.04, 0.25), rot=(0.85, 0, sx * -0.45), segs=5, smooth=True)
        sphere(f"Falena_AntennaTip{sx}", 0.028, 0.028, 0.028, gold, (sx * 0.085, 0.11, 0.33), ico=True)
    # ---- polish pass: wing streamers, gold and ink eye-spots, veins, gold body rings, antenna beads, legs
    for sx in (-1, 1):
        leaf(f"Falena_Streamer{sx}", 0.24, 0.06, 0.018, paper_d, (sx * 0.2, 0.0, -0.15), rot=(-0.1, 0, sx * 1.6))
        leaf(f"Falena_Vein{sx}", 0.24, 0.014, 0.025, ink, (sx * 0.04, 0.02, 0.055), rot=(-0.06, 0, sx * 1.38))
        sphere(f"Falena_GoldSpot{sx}", 0.04, 0.032, 0.014, gold, (sx * 0.225, 0.045, 0.03), ico=True)
        sphere(f"Falena_EyeSpot{sx}", 0.034, 0.032, 0.016, ink, (sx * 0.125, 0.015, -0.085), ico=True)
        sphere(f"Falena_EyeSpotCore{sx}", 0.014, 0.014, 0.012, gold, (sx * 0.125, 0.015, -0.074), ico=True)
        for k in range(2):
            sphere(f"Falena_AntennaBead{sx}_{k}", 0.022, 0.022, 0.018, gold if k == 0 else paper, (sx * (0.06 + k * 0.02), 0.075 + k * 0.035, 0.29 + k * 0.03), ico=True)
        box(f"Falena_LegA{sx}", (0.016, 0.09, 0.016), dark, (sx * 0.035, -0.045, 0.04), rot=(0.4, 0, sx * 0.3))
        box(f"Falena_LegB{sx}", (0.014, 0.08, 0.014), dark, (sx * 0.04, -0.04, -0.03), rot=(-0.3, 0, sx * 0.32))
    torus("Falena_BodyRingA", 0.051, 0.012, gold, (0, 0, 0.035), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    torus("Falena_BodyRingB", 0.044, 0.01, gold, (0, 0, -0.025), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=4, smooth=True)
    star("Falena_CrestStar", 4, 0.032, 0.013, 0.016, gold, (0, 0.05, 0.17), rot=(0.4, 0, 0))
    # ---- sculpt pass: scalloped paper wings lifted in a shallow V, feathered antennae
    drop(r"^Falena_(Wing\w+-?1|Ink\w+-?1|Streamer-?1|Vein-?1|GoldSpot-?1|EyeSpot\w*-?1|Antenna\w*-?1(_\d)?)$")
    for sx in (-1, 1):
        def wing(name, reach, lead, trail, lift, m, n=8):
            rows = []
            for k in range(n + 1):
                t = k / n
                chord = math.sin(PI * min(1, 0.16 + 0.78 * t)) ** 0.7
                mid = lead * t
                rows.append([(sx * (0.03 + reach * t), 0.02 + lift * t + 0.02 * math.sin(t * PI) - 0.01 * abs(u), mid + trail * chord * u + 0.012 * math.sin(t * 16) * (u < -0.5)) for u in (-1, -0.5, 0, 0.5, 1)])
            sheet(name, rows, m, 0.008)
        wing(f"Falena_ForeWing{sx}", 0.42, 0.15, 0.13, 0.26, paper)
        wing(f"Falena_HindWing{sx}", 0.29, -0.16, 0.11, 0.13, paper_d)
        for k, (t, mm, r) in enumerate(((0.62, ink, 0.042), (0.62, gold, 0.022), (0.86, ink, 0.018))):
            sphere(f"Falena_Spot{sx}_{k}", r, 0.012 + 0.004 * k, r, mm, (sx * (0.03 + 0.42 * t), 0.02 + 0.26 * t + 0.02 * math.sin(t * PI), 0.15 * t), rot=(0, 0, sx * 0.55))
        tube(f"Falena_Feeler{sx}", [(sx * 0.02, 0.03, 0.18), (sx * 0.05, 0.1, 0.25), (sx * 0.1, 0.13, 0.32)], [0.007, 0.006, 0.004], dark, ring=6)
        sphere(f"Falena_FeelerTip{sx}", 0.016, 0.016, 0.016, gold, (sx * 0.1, 0.13, 0.32))

    export_glb("falena.glb", OUT)


if __name__ == "__main__":
    # optional filter after the output folder, e.g. `-- out astolfo giovanni`
    for build, args in (
        (build_carro, ()),
        (build_vials, ()),
        (build_shelf, ("a", 11, 7.4, 2.6, 1.2, 7, "#2f7d80", "A",)),
        (build_shelf, ("b", 29, 8.6, 2.9, 1.25, 8, "#8a2f34", "B",)),
        (build_shelf, ("c", 47, 6.4, 2.3, 1.15, 6, "#2a3a6c", "C",)),
        (build_giostra, ()),
        (build_barca, ()),
        (build_small_props, ()),
    ):
        if wanted(build.__name__, *args):
            build(*args)

"""Blender 5.3 character builder (v2, refined models) for L'INVENTARIO DELLA LUNA.

Stylised art-house low-poly actors built from layered, mostly smooth-shaded
primitives. Named pivots (ArmL, ArmR, Head, Cape, WingL, WingR, Tail, LegL/R,
Ring1/2) are found by the Three.js runtime and animated procedurally.

Run:
  blender -b --factory-startup --python blender/build_characters.py -- public/assets/models
"""
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (  # noqa: E402
    G, box, cape as cloak, cone, crescent, cyl, drape, drop, empty, export_glb, find, fuse, leaf, mat, out_dir, reset, ribbon,
    sphere, star, torus, tube,
    wanted,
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


def add_fingers(name, parent, hand, skin, scale=1.0, grip=None):
    """Sculpts a whole hand around the palm sphere called `name`.

    Relaxed by default; with grip=(x, z) the fingers close around an upright
    pole standing there (staff, broom, crook).
    """
    hx, hy, hz = hand
    side = 1 if re.search(r"L\d?(_Hand)?$", name) else -1  # thumb towards the body
    thumb = name.replace("Hand", "Thumb")
    drop(rf"^{thumb}$|^{name}$")
    s = scale
    if grip:
        gx, gz = grip
        back = (gx - side * 0.012 * s, hy, gz - 0.066 * s)
        sphere(f"{name}_Palm", 0.045 * s, 0.075 * s, 0.05 * s, skin, back, parent=parent)
        tube(f"{name}_Wrist", [(0, hy + 0.13 * s, hz - 0.01), (hx, hy + 0.05 * s, (hz + back[2]) / 2), back],
             [0.055 * s, 0.05 * s, 0.045 * s], skin, parent=parent)
        for i in range(4):
            y = hy + (0.052 - i * 0.034) * s
            r = 0.05 * s
            pts = []
            for a in (2.75, 1.9, 0.9, -0.1, -1.0):
                pts.append((gx - side * math.sin(a) * r, y - 0.004 * s, gz + math.cos(a) * r))
            tube(f"{name}_Finger{i}", pts, [0.019 * s, 0.019 * s, 0.018 * s, 0.016 * s, 0.012 * s], skin, parent=parent, ring=8)
        tube(f"{name}_FingerThumb", [
            (gx + side * 0.03 * s, hy + 0.03 * s, gz - 0.06 * s), (gx + side * 0.055 * s, hy + 0.05 * s, gz - 0.01 * s),
            (gx + side * 0.035 * s, hy + 0.062 * s, gz + 0.045 * s)], [0.024 * s, 0.021 * s, 0.013 * s], skin, parent=parent, ring=8)
    else:
        sphere(f"{name}_Palm", 0.076 * s, 0.082 * s, 0.046 * s, skin, (hx, hy, hz), parent=parent)
        tube(f"{name}_Wrist", [(hx, hy + 0.12 * s, hz - 0.01), (hx, hy + 0.05 * s, hz)], [0.052 * s, 0.05 * s], skin, parent=parent)
        for i, (dx, reach) in enumerate(((-0.055, 0.86), (-0.019, 1.0), (0.018, 0.97), (0.053, 0.8))):
            tube(f"{name}_Finger{i}", [
                (hx + dx * s, hy - 0.045 * s, hz + 0.004 * s),
                (hx + dx * 1.12 * s, hy - 0.1 * s * reach, hz + 0.022 * s),
                (hx + dx * 1.12 * s, hy - 0.145 * s * reach, hz + 0.04 * s),
                (hx + dx * 1.02 * s, hy - 0.178 * s * reach, hz + 0.034 * s),
            ], [0.021 * s, 0.0195 * s, 0.018 * s, 0.012 * s], skin, parent=parent, ring=8)
        tube(f"{name}_FingerThumb", [
            (hx + side * 0.05 * s, hy + 0.025 * s, hz + 0.01 * s), (hx + side * 0.088 * s, hy - 0.02 * s, hz + 0.04 * s),
            (hx + side * 0.092 * s, hy - 0.07 * s, hz + 0.062 * s)], [0.026 * s, 0.022 * s, 0.014 * s], skin, parent=parent, ring=8)
    fuse(f"{name}_Sculpt", rf"^{name}_(Palm|Wrist|Finger\w+)$", voxel=0.0072 * s, smooth=2, tris=1500)


def sculpt_face(prefix, blush, nose=None, extra="", tris=6500):
    """Melts skull, nose, cheeks, chin, ears and neck into one modelled face."""
    fuse(
        f"{prefix}_Face",
        rf"^{prefix}_(Skull|Ear-?1|Cheek-?1|CheekBone-?1|NoseBridge|Nose|NoseTip|Chin|Neck{extra})$",
        voxel=0.0085, smooth=6, tris=tris,
        tints=[(r"_Cheek-?1$", blush, 1.35), (r"_CheekBone-?1$", blush, 1.0), (r"_Nose$", nose or blush, 0.75), (r"_Ear-?1$", blush, 0.9)],
    )


def sew(pattern, length, flare, depth, back):
    """Rests ornaments on the outside of a cloak made with the same numbers."""
    for o in find(rf"^{pattern}$"):
        v = max(0.0, min(1.0, -o.location.z / length))
        o.location.y = -(back - flare * v ** 1.25 - depth * (0.25 + 0.85 * v) - 0.02)


def moustache(prefix, material, head, y, z, width, thick, curl=0.03, droop=0.02):
    drop(rf"^{prefix}_Mustache")
    for sx in (-1, 1):
        for k, (dy, w) in enumerate(((0.0, 1.0), (-0.014, 0.82), (0.012, 0.78))):
            tube(f"{prefix}_Mustache{sx}_{k}", [
                (sx * 0.006, y + dy * 0.4, z),
                (sx * width * 0.4 * w, y - droop * 0.4 + dy, z + 0.004),
                (sx * width * 0.8 * w, y - droop + dy, z - 0.02),
                (sx * width * 1.02 * w, y + curl * (1 - k * 0.35) + dy, z - 0.042),
            ], [thick * 0.55, thick, thick * 0.72, thick * 0.12], material, parent=head, ring=8)
    fuse(f"{prefix}_Moustache", rf"^{prefix}_Mustache-?1_\d$", voxel=0.0062, smooth=1, tris=2400)


def beard(prefix, material, head, jaw_y, radius, length, front, thick=0.05, count=9, curl=0.02):
    """Locks rooted along the jaw, falling over the chest and tapering to waves."""
    drop(rf"^{prefix}_(Beard|BeardMass|BeardTuft-?1|BeardSide-?1|ChinBeard|BeardBead[AB])$")
    for i in range(count):
        t = i / (count - 1) * 2 - 1
        a = t * 1.35
        x, z = math.sin(a) * radius, math.cos(a) * radius * 0.92
        top = jaw_y + 0.02 + 0.075 * abs(t) ** 2
        fall = length * (1 - 0.42 * abs(t) ** 1.3) * (1 - 0.1 * (i % 2))
        wave = curl * (1 if i % 2 else -1)
        tube(f"{prefix}_BeardLock{i}", [
            (x, top, z), (x * 1.0, top - fall * 0.24, z * 0.5 + front * (0.6 - 0.3 * abs(t))),
            (x * 0.8 + wave, top - fall * 0.62, front * (1 - 0.16 * abs(t))), (x * 0.42 - wave, top - fall, front * (1.04 - 0.1 * abs(t))),
        ], [thick * 0.8, thick, thick * 0.78, thick * 0.1], material, parent=head, ring=10)
    sphere(f"{prefix}_BeardLockMass", radius * 0.95, length * 0.26, radius * 0.8, material, (0, jaw_y - length * 0.12, radius * 0.55 + front * 0.25), parent=head)
    fuse(f"{prefix}_BeardSculpt", rf"^{prefix}_BeardLock", voxel=0.0095, smooth=1, tris=4600)


def locks(prefix, material, head, roots, thick, tris=4200, voxel=0.0105):
    """Hair: each root is (start, middle, tip); all locks melt at the scalp."""
    for i, pts in enumerate(roots):
        tube(f"{prefix}_HairLock{i}", pts, [thick * 0.85, thick, thick * 0.12], material, parent=head, ring=8)
    fuse(f"{prefix}_HairSculpt", rf"^{prefix}_HairLock\d+$", voxel=voxel, smooth=1, tris=tris)


def build_astolfo():
    reset()
    skin = mat("ast_skin", "#f2c29b", rough=0.72)
    skin_r = mat("ast_skin_r", "#e59a82", rough=0.78)
    cream = mat("ast_cream", "#f3e6cb", rough=0.78)
    cream_d = mat("ast_cream_d", "#dfcfae", rough=0.82)
    teal = mat("ast_teal", "#1f6b6e", rough=0.75)
    teal_d = mat("ast_teal_d", "#164f53", rough=0.78)
    verm = mat("ast_verm", "#d8452f", rough=0.68, emit="#d8452f", emit_strength=0.25)
    verm_d = mat("ast_verm_d", "#a83022", rough=0.75)
    gold = mat("ast_gold", "#e6b24a", rough=0.3, metal=0.72, emit="#e6b24a", emit_strength=0.16)
    bright = mat("ast_bright", "#ffe09a", rough=0.3, metal=0.45, emit="#ffe09a", emit_strength=1.25)
    copper = mat("ast_copper", "#bf6d44", rough=0.4, metal=0.62)
    copper_d = mat("ast_copper_d", "#96502f", rough=0.45, metal=0.55)
    leather = mat("ast_leather", "#5a3a27", rough=0.82)
    leather_l = mat("ast_leather_l", "#7a5238", rough=0.8)
    dark = mat("ast_dark", "#241d2b", rough=0.8)
    hair = mat("ast_hair", "#4a2f24", rough=0.88)
    wood = mat("ast_wood", "#6d4b2f", rough=0.82)
    straw = mat("ast_straw", "#e0bf78", rough=0.9)
    white = mat("ast_white", "#fbf6ec", rough=0.55)
    iris = mat("ast_iris", "#2a5a66", rough=0.4)

    # ------------------------------------------------------------ legs & boots
    for side, sx in (("L", -1), ("R", 1)):
        pivot = empty(f"Astolfo_Leg{side}", (sx * 0.15, 0.88, 0))
        cyl(f"Astolfo_Thigh{side}", 0.105, 0.092, 0.42, teal, (0, -0.22, 0), segs=10, smooth=True, parent=pivot)
        sphere(f"Astolfo_Knee{side}", 0.086, 0.075, 0.1, gold, (0, -0.43, 0.035), segs=10, rings=8, smooth=True, parent=pivot)
        torus(f"Astolfo_BootCuff{side}", 0.105, 0.03, gold, (0, -0.49, 0), major_seg=16, minor_seg=6, smooth=True, parent=pivot)
        cyl(f"Astolfo_BootShaft{side}", 0.094, 0.11, 0.32, leather, (0, -0.64, 0), segs=10, smooth=True, parent=pivot)
        box(f"Astolfo_BootFoot{side}", (0.2, 0.16, 0.34), leather, (0, -0.81, 0.07), bevel=0.055, smooth=True, parent=pivot)
        box(f"Astolfo_BootSole{side}", (0.21, 0.045, 0.36), dark, (0, -0.895, 0.07), bevel=0.02, parent=pivot)
        sphere(f"Astolfo_BootToe{side}", 0.1, 0.085, 0.1, leather_l, (0, -0.81, 0.21), smooth=True, parent=pivot)
        sphere(f"Astolfo_BootButton{side}", 0.028, 0.028, 0.02, bright, (sx * 0.1, -0.62, 0.02), ico=True, parent=pivot)

    # ------------------------------------------------------------ torso & skirt
    box("Astolfo_Torso", (0.46, 0.58, 0.28), cream, (0, 1.2, 0), bevel=0.07, smooth=True)
    box("Astolfo_ChestPanel", (0.3, 0.42, 0.035), cream_d, (0, 1.2, 0.15), bevel=0.02)
    for sx in (-1, 1):
        box(f"Astolfo_ChestTrim{sx}", (0.032, 0.44, 0.04), gold, (sx * 0.155, 1.2, 0.152))
    box("Astolfo_ChestTrimTop", (0.34, 0.032, 0.04), gold, (0, 1.41, 0.152))
    box("Astolfo_ChestTrimBottom", (0.34, 0.032, 0.04), gold, (0, 0.995, 0.152))
    star("Astolfo_ChestStar", 8, 0.095, 0.04, 0.028, bright, (0, 1.27, 0.18))
    sphere("Astolfo_ChestStarCore", 0.028, 0.028, 0.02, gold, (0, 1.27, 0.2), ico=True)
    box("Astolfo_Collar", (0.3, 0.07, 0.26), cream_d, (0, 1.51, -0.02), bevel=0.025)
    # belt, buckle, pouch
    box("Astolfo_Belt", (0.52, 0.11, 0.33), leather, (0, 0.94, 0), bevel=0.03)
    box("Astolfo_Buckle", (0.13, 0.13, 0.05), gold, (0, 0.94, 0.175), bevel=0.025)
    box("Astolfo_BuckleInset", (0.06, 0.06, 0.055), dark, (0, 0.94, 0.18), bevel=0.015)
    box("Astolfo_Pouch", (0.13, 0.16, 0.1), leather_l, (0.255, 0.85, 0.07), bevel=0.035)
    box("Astolfo_PouchFlap", (0.135, 0.065, 0.105), leather, (0.255, 0.905, 0.072), bevel=0.02)
    sphere("Astolfo_PouchClasp", 0.025, 0.025, 0.02, bright, (0.255, 0.89, 0.13), ico=True)
    # flared tunic skirt + tabard
    cyl("Astolfo_Skirt", 0.27, 0.36, 0.28, teal, (0, 0.8, 0), segs=12, smooth=True)
    torus("Astolfo_SkirtHem", 0.36, 0.024, gold, (0, 0.665, 0), major_seg=22, minor_seg=6, smooth=True)
    for sx in (-1, 1):
        box(f"Astolfo_SkirtFold{sx}", (0.09, 0.24, 0.04), teal_d, (sx * 0.16, 0.78, 0.28), rot=(-0.06, sx * 0.25, 0))
    box("Astolfo_Tabard", (0.2, 0.34, 0.03), cream, (0, 0.77, 0.315), rot=(-0.12, 0, 0), bevel=0.015)
    box("Astolfo_TabardHem", (0.21, 0.045, 0.035), gold, (0, 0.6, 0.335), rot=(-0.12, 0, 0))
    star("Astolfo_TabardStar", 4, 0.055, 0.02, 0.02, bright, (0, 0.68, 0.34), rot=(-0.12, 0, 0))

    # ------------------------------------------------------------ pauldrons
    sphere("Astolfo_PauldronL", 0.2, 0.14, 0.21, gold, (-0.43, 1.5, 0), segs=14, rings=10, smooth=True)
    sphere("Astolfo_PauldronLPlate", 0.16, 0.08, 0.18, gold, (-0.5, 1.4, 0), rot=(0, 0, 0.3), segs=12, rings=8, smooth=True)
    torus("Astolfo_PauldronLRim", 0.135, 0.02, gold, (-0.48, 1.44, 0), rot=(0.15, 0.1, 0.95), major_seg=18, minor_seg=6, smooth=True)
    for i, ang in enumerate((-0.6, 0, 0.6)):
        box(f"Astolfo_PauldronLStud{i}", (0.035, 0.07, 0.035), bright, (-0.51 + math.sin(ang) * 0.13, 1.35, math.cos(ang) * 0.155), rot=(0, 0, 0.3))
    sphere("Astolfo_PauldronLBase", 0.055, 0.05, 0.055, gold, (-0.5, 1.62, 0), ico=True)
    cone("Astolfo_PauldronSpike", 0.048, 0.16, gold, (-0.51, 1.69, 0), rot=(0, -0.35, 0), segs=8, smooth=True)
    box("Astolfo_PauldronR", (0.22, 0.16, 0.3), copper, (0.44, 1.45, 0), bevel=0.055, smooth=True)
    box("Astolfo_PauldronRRidge", (0.15, 0.06, 0.24), copper_d, (0.45, 1.545, 0), bevel=0.025)
    for i, rz in enumerate((0.13, 0.0, -0.13)):
        sphere(f"Astolfo_PauldronRRivet{i}", 0.032, 0.032, 0.022, gold, (0.38 + i * 0.06, 1.47, 0.155), ico=True)
    box("Astolfo_Baldric", (0.035, 0.06, 0.42), leather, (-0.235, 1.26, 0.14), rot=(0.25, 0, 0.12))

    # ------------------------------------------------------------ arms
    armL = empty("Astolfo_ArmL", (-0.38, 1.42, 0), rot=(0.05, 0, -0.12))
    sphere("Astolfo_SleevePuffL", 0.14, 0.15, 0.14, cream, (0, -0.1, 0), segs=12, rings=8, smooth=True, parent=armL)
    cyl("Astolfo_SleeveL", 0.108, 0.09, 0.3, cream, (0, -0.27, 0), segs=10, smooth=True, parent=armL)
    torus("Astolfo_CuffL", 0.1, 0.026, gold, (0, -0.43, 0), major_seg=16, minor_seg=6, smooth=True, parent=armL)
    cyl("Astolfo_BracerL", 0.088, 0.08, 0.16, leather_l, (0, -0.52, 0), segs=10, smooth=True, parent=armL)
    torus("Astolfo_BracerBandL", 0.085, 0.018, bright, (0, -0.58, 0), major_seg=14, minor_seg=5, smooth=True, parent=armL)
    sphere("Astolfo_HandL", 0.085, 0.095, 0.085, skin, (0, -0.68, 0.01), segs=12, rings=8, smooth=True, parent=armL)
    sphere("Astolfo_ThumbL", 0.034, 0.045, 0.034, skin, (0.065, -0.66, 0.065), ico=True, parent=armL)

    armR = empty("Astolfo_ArmR", (0.38, 1.42, 0), rot=(0.05, 0, 0.12))
    sphere("Astolfo_SleevePuffR", 0.14, 0.15, 0.14, verm_d, (0, -0.1, 0), segs=12, rings=8, smooth=True, parent=armR)
    cyl("Astolfo_SleeveR", 0.108, 0.09, 0.3, verm_d, (0, -0.27, 0), segs=10, smooth=True, parent=armR)
    torus("Astolfo_CuffR", 0.1, 0.026, copper, (0, -0.43, 0), major_seg=16, minor_seg=6, smooth=True, parent=armR)
    cyl("Astolfo_BracerR", 0.088, 0.08, 0.16, copper, (0, -0.52, 0), segs=10, smooth=True, parent=armR)
    torus("Astolfo_BracerBandR", 0.085, 0.018, gold, (0, -0.58, 0), major_seg=14, minor_seg=5, smooth=True, parent=armR)
    sphere("Astolfo_HandR", 0.085, 0.095, 0.085, skin, (0, -0.68, 0.01), segs=12, rings=8, smooth=True, parent=armR)
    sphere("Astolfo_ThumbR", 0.034, 0.045, 0.034, skin, (-0.065, -0.66, 0.065), ico=True, parent=armR)

    # broom-lance held by right arm
    cyl("Astolfo_BroomPole", 0.027, 0.03, 2.15, wood, (0.03, -0.02, 0.16), segs=8, smooth=True, parent=armR)
    for i, by in enumerate((-0.55, 0.28, 0.94)):
        torus(f"Astolfo_BroomBand{i}", 0.034, 0.014, gold, (0.03, by, 0.16), major_seg=12, minor_seg=5, smooth=True, parent=armR)
    cyl("Astolfo_BroomHead", 0.11, 0.045, 0.34, straw, (0.03, 1.12, 0.16), segs=8, smooth=True, parent=armR)
    for i, (fx, fa) in enumerate(((0.09, -0.35), (-0.09, 0.35), (0.05, -0.15), (-0.05, 0.15))):
        leaf(f"Astolfo_BroomBristle{i}", 0.36, 0.11, 0.05, straw, (0.03 + fx * 0.6, 1.12, 0.16 + i * 0.008), rot=(PI - 0.15 * (i % 2), 0, fa), parent=armR)
    star("Astolfo_BroomTip", 4, 0.085, 0.03, 0.04, bright, (0.03, 1.37, 0.16), parent=armR)
    sphere("Astolfo_BroomTipCore", 0.04, 0.05, 0.04, bright, (0.03, 1.37, 0.16), ico=True, parent=armR)

    # ------------------------------------------------------------ cape
    cape = empty("Astolfo_Cape", (0, 1.44, -0.16))
    box("Astolfo_CapeMantle", (0.52, 0.17, 0.12), verm_d, (0, 0.02, 0.0), bevel=0.04, smooth=True, parent=cape)
    box("Astolfo_CapeCloth", (0.58, 1.0, 0.035), verm, (0, -0.49, -0.04), rot=(0.14, 0, 0), bevel=0.02, parent=cape)
    for sx in (-1, 1):
        box(f"Astolfo_CapeFold{sx}", (0.13, 0.95, 0.03), verm_d, (sx * 0.29, -0.48, -0.015), rot=(0.14, 0, sx * -0.09), parent=cape)
    box("Astolfo_CapeHem", (0.63, 0.06, 0.045), gold, (0, -0.98, -0.105), rot=(0.14, 0, 0), parent=cape)
    star("Astolfo_CapeStar", 6, 0.085, 0.036, 0.025, bright, (0, -0.42, -0.098), rot=(0.14, PI, 0), parent=cape)
    sphere("Astolfo_CapeClasp", 0.055, 0.055, 0.035, gold, (0.19, 0.03, 0.075), ico=True, parent=cape)

    # ------------------------------------------------------------ head
    head = empty("Astolfo_Head", (0, 1.56, 0))
    cyl("Astolfo_Neck", 0.065, 0.075, 0.14, skin, (0, -0.02, 0), segs=10, smooth=True, parent=head)
    sphere("Astolfo_Skull", 0.2, 0.225, 0.195, skin, (0, 0.16, 0.01), segs=16, rings=12, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Astolfo_Ear{sx}", 0.036, 0.062, 0.04, skin, (sx * 0.2, 0.14, 0.0), smooth=True, parent=head)
        sphere(f"Astolfo_HairSide{sx}", 0.075, 0.09, 0.08, hair, (sx * 0.185, 0.185, -0.04), segs=10, rings=8, smooth=True, parent=head)
        sphere(f"Astolfo_Cheek{sx}", 0.06, 0.045, 0.035, skin_r, (sx * 0.1, 0.095, 0.165), smooth=True, parent=head)
        sphere(f"Astolfo_EyeWhite{sx}", 0.055, 0.062, 0.036, white, (sx * 0.078, 0.195, 0.172), smooth=True, parent=head)
        sphere(f"Astolfo_Iris{sx}", 0.03, 0.035, 0.022, iris, (sx * 0.078, 0.19, 0.2), smooth=True, parent=head)
        sphere(f"Astolfo_Pupil{sx}", 0.016, 0.019, 0.014, dark, (sx * 0.078, 0.19, 0.215), parent=head)
        sphere(f"Astolfo_EyeGlint{sx}", 0.011, 0.011, 0.008, white, (sx * 0.066, 0.205, 0.222), parent=head)
        box(f"Astolfo_Brow{sx}", (0.095, 0.032, 0.032), hair, (sx * 0.08, 0.265, 0.18), rot=(0, 0, sx * -0.18), bevel=0.012, parent=head)
        box(f"Astolfo_Mustache{sx}", (0.09, 0.035, 0.038), hair, (sx * 0.052, 0.075, 0.195), rot=(0, 0, sx * 0.32), bevel=0.012, parent=head)
        sphere(f"Astolfo_MustacheCurl{sx}", 0.028, 0.028, 0.026, hair, (sx * 0.105, 0.09, 0.185), ico=True, parent=head)
    sphere("Astolfo_NoseBridge", 0.035, 0.07, 0.05, skin, (0, 0.17, 0.185), smooth=True, parent=head)
    sphere("Astolfo_Nose", 0.058, 0.072, 0.088, skin, (0, 0.115, 0.208), smooth=True, parent=head)
    box("Astolfo_Mouth", (0.075, 0.024, 0.026), dark, (0, 0.038, 0.183), bevel=0.008, parent=head)
    sphere("Astolfo_LowerLip", 0.045, 0.02, 0.022, skin_r, (0, 0.018, 0.19), smooth=True, parent=head)
    sphere("Astolfo_Chin", 0.07, 0.055, 0.05, skin, (0, -0.01, 0.15), smooth=True, parent=head)

    # helmet, brim, cheek guards, colander studs
    sphere("Astolfo_Helmet", 0.248, 0.17, 0.248, gold, (0, 0.335, -0.005), segs=16, rings=10, smooth=True, parent=head)
    torus("Astolfo_HelmetBrim", 0.238, 0.032, bright, (0, 0.287, -0.005), major_seg=22, minor_seg=6, smooth=True, parent=head)
    box("Astolfo_HelmetRidge", (0.046, 0.09, 0.34), bright, (0, 0.415, -0.005), rot=(0.08, 0, 0), bevel=0.02, parent=head)
    star("Astolfo_HelmetStar", 6, 0.055, 0.022, 0.03, bright, (0, 0.355, 0.232), parent=head)
    for sx in (-1, 1):
        box(f"Astolfo_CheekGuard{sx}", (0.035, 0.16, 0.105), gold, (sx * 0.205, 0.185, 0.03), rot=(0.05, 0, sx * 0.14), bevel=0.015, smooth=True, parent=head)
        sphere(f"Astolfo_HelmetRivet{sx}", 0.028, 0.028, 0.02, bright, (sx * 0.14, 0.305, 0.185), ico=True, parent=head)
    for i, hx in enumerate((-0.07, 0.0, 0.07)):
        sphere(f"Astolfo_HelmetHole{i}", 0.026, 0.034, 0.022, dark, (hx, 0.315, 0.225), parent=head)
        sphere(f"Astolfo_HelmetHoleLow{i}", 0.02, 0.025, 0.02, dark, (hx * 0.9, 0.275 - abs(hx) * 0.2, 0.235), parent=head)
    # plume holder & feather fan sweeping backwards
    cyl("Astolfo_PlumeBase", 0.05, 0.064, 0.1, bright, (0, 0.475, -0.055), segs=8, smooth=True, parent=head)
    feather_specs = [
        (0.0, 0.56, -0.14, -0.34, 0.0, 0.52, 0.15, verm),
        (0.035, 0.55, -0.15, -0.62, 0.2, 0.48, 0.14, verm_d),
        (-0.035, 0.55, -0.15, -0.62, -0.2, 0.48, 0.14, verm_d),
        (0.06, 0.53, -0.17, -0.88, 0.34, 0.42, 0.13, verm),
        (-0.06, 0.53, -0.17, -0.88, -0.34, 0.42, 0.13, verm),
        (0.0, 0.58, -0.13, -0.18, 0.0, 0.3, 0.09, bright),
    ]
    for i, (px, py, pz, rx, rz, fl, fw, fm) in enumerate(feather_specs):
        leaf(f"Astolfo_Plume{i}", fl, fw, 0.045, fm, (px, py, pz), rot=(rx, 0, rz), parent=head)

    # ---- polish pass: fingers, hip tassets, helmet wings, layered plume, broom details
    add_fingers("Astolfo_HandL", armL, (0, -0.68, 0.01), skin, 0.95)
    add_fingers("Astolfo_HandR", armR, (0, -0.68, 0.01), skin, 0.95, grip=(0.03, 0.16))
    for sx in (-1, 1):
        box(f"Astolfo_TassetFront{sx}", (0.2, 0.28, 0.045), teal_d, (sx * 0.19, 0.72, 0.25), rot=(-0.08, 0, sx * -0.18), bevel=0.025, smooth=True)
        box(f"Astolfo_TassetTrim{sx}", (0.21, 0.05, 0.052), gold, (sx * 0.2, 0.59, 0.27), rot=(-0.08, 0, sx * -0.18))
        star(f"Astolfo_TassetStar{sx}", 4, 0.055, 0.022, 0.03, bright, (sx * 0.19, 0.74, 0.28), rot=(-0.08, 0, sx * -0.18))
        box(f"Astolfo_TassetSide{sx}", (0.055, 0.26, 0.22), teal_d, (sx * 0.345, 0.73, 0.02), rot=(0.02, 0, sx * -0.1), bevel=0.025, smooth=True)
        box(f"Astolfo_TassetSideTrim{sx}", (0.062, 0.05, 0.23), gold, (sx * 0.36, 0.6, 0.02))
        leaf(f"Astolfo_HelmWing{sx}", 0.3, 0.115, 0.042, bright, (sx * 0.215, 0.375, 0.02), rot=(-0.12, sx * 0.15, sx * -0.75), parent=head)
        sphere(f"Astolfo_HelmRivet{sx}", 0.026, 0.026, 0.02, copper, (sx * 0.18, 0.255, 0.155), ico=True, parent=head)
        box(f"Astolfo_Eyelid{sx}", (0.085, 0.018, 0.024), hair, (sx * 0.078, 0.238, 0.198), rot=(0.08, 0, sx * -0.08), bevel=0.008, parent=head)
        sphere(f"Astolfo_Freckle{sx}", 0.016, 0.016, 0.012, copper_d, (sx * 0.115, 0.145, 0.188), ico=True, parent=head)
    leaf("Astolfo_PlumeInner0", 0.34, 0.1, 0.04, bright, (0.0, 0.58, -0.11), rot=(-0.08, 0, 0), parent=head)
    leaf("Astolfo_PlumeInner1", 0.38, 0.12, 0.042, verm_d, (0.015, 0.56, -0.15), rot=(-0.42, 0, 0.1), parent=head)
    leaf("Astolfo_PlumeInner2", 0.38, 0.12, 0.042, verm_d, (-0.015, 0.56, -0.15), rot=(-0.42, 0, -0.1), parent=head)
    sphere("Astolfo_BeltGem", 0.042, 0.042, 0.022, bright, (0, 0.94, 0.195), ico=True)
    sphere("Astolfo_PauldronGem", 0.038, 0.038, 0.022, bright, (-0.43, 1.53, 0.1), ico=True)
    for i, ang in enumerate((-0.45, 0.0, 0.45)):
        sphere(f"Astolfo_PauldronRivetR{i}", 0.03, 0.03, 0.022, gold, (0.34 + math.sin(ang) * 0.06, 1.42 + math.cos(ang) * 0.07, 0.17), ico=True)
    torus("Astolfo_BroomCollar", 0.095, 0.026, gold, (0.03, 0.99, 0.16), major_seg=14, minor_seg=5, smooth=True, parent=armR)
    leaf("Astolfo_BroomRibbonA", 0.2, 0.075, 0.025, verm, (0.05, 0.94, 0.2), rot=(0.1, 0, 0.75), parent=armR)
    leaf("Astolfo_BroomRibbonB", 0.18, 0.07, 0.025, verm_d, (0.01, 0.94, 0.2), rot=(0.1, 0, -0.75), parent=armR)
    leaf("Astolfo_BroomBristleExtra0", 0.36, 0.12, 0.05, straw, (0.1, 1.13, 0.175), rot=(PI - 0.26, 0, 0.48), parent=armR)
    leaf("Astolfo_BroomBristleExtra1", 0.36, 0.12, 0.05, cream_d, (-0.04, 1.13, 0.175), rot=(PI - 0.26, 0, -0.48), parent=armR)


    # ---- sculpt pass: one modelled face, doublet, pleated tunic, flowing cape
    drop(r"^Astolfo_(Helm(et)?Hole\w*(-?1)?|HelmRivet-?1|Freckle-?1|Tasset\w+-?1|SkirtFold-?1|SkirtHem|Skirt|Torso|CapeCloth|CapeFold-?1|CapeHem|HairSide-?1)$")
    sculpt_face("Astolfo", "#e59a82")
    moustache("Astolfo", hair, head, 0.072, 0.205, 0.13, 0.026, curl=0.045)
    locks("Astolfo", hair, head, [
        ((sx * 0.17, 0.25 - k * 0.02, 0.03 - k * 0.055), (sx * (0.225 + 0.01 * (k % 2)), 0.14 - k * 0.012, 0.02 - k * 0.06), (sx * (0.2 + 0.03 * (k % 2)), 0.02 + 0.02 * (k % 2), 0.03 - k * 0.06))
        for sx in (-1, 1) for k in range(4)
    ] + [((x, 0.22, -0.17), (x * 1.1, 0.1, -0.215), (x * 1.2, -0.02, -0.2)) for x in (-0.1, -0.035, 0.035, 0.1)], 0.045)
    drape("Astolfo_Torso", [(1.51, 0.16), (1.45, 0.25), (1.28, 0.268), (1.08, 0.236), (0.92, 0.25)], cream, folds=18, depth=0.007, squash=0.6)
    drape("Astolfo_Skirt", [(0.96, 0.25), (0.86, 0.31), (0.75, 0.355), (0.64, 0.39)], teal, folds=14, depth=0.03, trim=gold, squash=0.86, seed=2.0)
    cloak("Astolfo_CapeCloth", 0.64, 1.04, 1.06, verm, parent=cape, loc=(0, 0.02, -0.05), folds=5, flare=0.34, trim=gold, seed=1.4)
    sew("Astolfo_CapeStar", 1.06, 0.34, 0.035, -0.05)

    export_glb("astolfo.glb", OUT)


def build_giovanni():
    reset()
    skin = mat("giov_skin", "#efbf98", rough=0.72)
    skin_r = mat("giov_skin_r", "#df9d84", rough=0.78)
    ox = mat("giov_ox", "#7a2230", rough=0.72)
    ox_d = mat("giov_oxd", "#551622", rough=0.78)
    ox_l = mat("giov_oxl", "#932f3c", rough=0.72)
    gold = mat("giov_gold", "#e0ab46", rough=0.3, metal=0.72, emit="#e0ab46", emit_strength=0.16)
    bright = mat("giov_bright", "#ffe09a", emit="#ffe09a", emit_strength=1.3, metal=0.35)
    cream = mat("giov_cream", "#f1e5cb", rough=0.8)
    white = mat("giov_white", "#f7f3e8", rough=0.85)
    navy = mat("giov_navy", "#161f44", rough=0.72)
    navy_l = mat("giov_navyl", "#243064", rough=0.72)
    leather = mat("giov_leather", "#4d3120", rough=0.82)
    wood = mat("giov_wood", "#5c3d26", rough=0.82)
    dark = mat("giov_dark", "#1d1a22", rough=0.8)
    amber = mat("giov_amber", "#ffcf7a", emit="#ffcf7a", emit_strength=2.2)
    glass = mat("giov_glass", "#ffe8bd", rough=0.15, alpha=0.4)

    # ------------------------------------------------------------ robe
    cyl("Giovanni_UnderRobe", 0.4, 0.45, 0.16, cream, (0, 0.09, 0), segs=16, smooth=True)
    cyl("Giovanni_Robe", 0.23, 0.42, 1.46, ox, (0, 0.8, 0), segs=18, smooth=True)
    torus("Giovanni_RobeHem", 0.42, 0.034, gold, (0, 0.115, 0), major_seg=24, minor_seg=6, smooth=True)
    # drape folds
    for i, ang in enumerate((-1.15, -0.72, -0.3, 0.1, 0.55, 1.0, 2.2, 2.9, 3.9, 4.7)):
        r = 0.335 + 0.03 * math.cos(i)
        px, pz = math.sin(ang) * r, math.cos(ang) * r
        box(f"Giovanni_Fold{i}", (0.055, 1.06, 0.065), ox_d, (px, 0.48, pz), rot=(0, ang, 0), bevel=0.02, smooth=True)
    # cincture with knot and tassels
    torus("Giovanni_Sash", 0.25, 0.045, gold, (0, 1.07, 0), major_seg=22, minor_seg=6, smooth=True)
    sphere("Giovanni_SashKnot", 0.075, 0.065, 0.065, gold, (0.16, 1.05, 0.2), ico=True)
    for i, tx in enumerate((0.12, 0.18, 0.24)):
        cone(f"Giovanni_Tassel{i}", 0.03, 0.26 + (i % 2) * 0.06, gold, (tx, 0.88, 0.27), rot=(PI, 0, 0), segs=6)
    # stole with gold trim & stars
    box("Giovanni_Stole", (0.16, 0.98, 0.035), cream, (0, 0.86, 0.3), rot=(-0.1, 0, 0), bevel=0.012)
    for sx in (-1, 1):
        box(f"Giovanni_StoleTrim{sx}", (0.024, 0.98, 0.042), gold, (sx * 0.088, 0.86, 0.3), rot=(-0.1, 0, 0))
    for i, sy in enumerate((0.55, 0.77, 0.99, 1.21)):
        star(f"Giovanni_StoleStar{i}", 4, 0.04, 0.016, 0.02, gold, (0, sy, 0.36 - (sy - 0.55) * 0.1), rot=(-0.1, 0, 0))

    # ------------------------------------------------------------ torso & collar
    box("Giovanni_Torso", (0.42, 0.42, 0.27), ox_d, (0, 1.36, 0), bevel=0.065, smooth=True)
    cyl("Giovanni_Capelet", 0.19, 0.37, 0.24, ox_l, (0, 1.52, 0), segs=14, smooth=True)
    torus("Giovanni_CollarRing", 0.2, 0.03, gold, (0, 1.63, 0), major_seg=18, minor_seg=6, smooth=True)
    star("Giovanni_Clasp", 6, 0.06, 0.025, 0.03, bright, (0, 1.5, 0.17))
    box("Giovanni_BroochGem", (0.045, 0.045, 0.035), mat("giov_gem", "#39b7c4", emit="#39b7c4", emit_strength=1.2), (0, 1.5, 0.19), rot=(0, 0, PI / 4))

    # ------------------------------------------------------------ starry cape
    cape = empty("Giovanni_Cape", (0, 1.47, -0.13))
    box("Giovanni_CapeCollar", (0.54, 0.17, 0.1), navy_l, (0, 0.04, 0.0), bevel=0.035, smooth=True, parent=cape)
    box("Giovanni_CapeCloth", (0.46, 1.16, 0.045), navy, (0, -0.55, -0.045), rot=(0.13, 0, 0), bevel=0.02, parent=cape)
    for sx in (-1, 1):
        box(f"Giovanni_CapeSide{sx}", (0.19, 1.12, 0.04), navy_l, (sx * 0.31, -0.53, -0.015), rot=(0.13, sx * 0.2, sx * 0.06), parent=cape)
    box("Giovanni_CapeHem", (0.72, 0.055, 0.05), gold, (0, -1.12, -0.08), rot=(0.13, 0, 0), parent=cape)
    # constellation of stars on the cape
    star_positions = [
        (-0.2, -0.13, 0.055, 5), (0.17, -0.22, 0.035, 0), (0.3, -0.4, 0.03, 0), (-0.05, -0.38, 0.04, 4),
        (0.2, -0.56, 0.035, 0), (-0.24, -0.68, 0.03, 0), (0.06, -0.8, 0.05, 5), (-0.1, -0.97, 0.035, 0),
        (0.32, -0.88, 0.028, 0), (-0.3, -0.42, 0.028, 0), (0.02, -0.56, 0.026, 0), (-0.18, -0.86, 0.026, 0),
    ]
    for i, (sx, sy, sr, pts) in enumerate(star_positions):
        z = -0.095 - (-sy) * 0.13 - (0.02 if abs(sx) > 0.25 else 0)
        if pts:
            star(f"Giovanni_CapeStar{i}", pts, sr, sr * 0.4, 0.022, bright, (sx, sy, z), rot=(0.13, PI, 0), parent=cape)
        else:
            sphere(f"Giovanni_CapeStar{i}", sr * 0.72, sr * 0.72, 0.02, bright, (sx, sy, z - 0.01), ico=True, parent=cape)

    # ------------------------------------------------------------ arms
    armL = empty("Giovanni_ArmL", (-0.33, 1.42, 0), rot=(0.1, 0, -0.15))
    sphere("Giovanni_ShoulderPuffL", 0.135, 0.14, 0.135, ox_l, (0, -0.06, 0), segs=12, rings=8, smooth=True, parent=armL)
    cyl("Giovanni_SleeveL", 0.105, 0.1, 0.4, ox, (0, -0.27, 0), segs=10, smooth=True, parent=armL)
    cyl("Giovanni_BellCuffL", 0.17, 0.1, 0.24, ox_l, (0, -0.52, 0), segs=12, smooth=True, parent=armL)
    torus("Giovanni_CuffTrimL", 0.165, 0.028, gold, (0, -0.63, 0), major_seg=18, minor_seg=6, smooth=True, parent=armL)
    cyl("Giovanni_InnerCuffL", 0.12, 0.1, 0.09, cream, (0, -0.67, 0), segs=10, smooth=True, parent=armL)
    sphere("Giovanni_HandL", 0.082, 0.09, 0.082, skin, (0, -0.75, 0.02), segs=12, rings=8, smooth=True, parent=armL)
    sphere("Giovanni_ThumbL", 0.032, 0.042, 0.032, skin, (0.06, -0.73, 0.065), ico=True, parent=armL)

    armR = empty("Giovanni_ArmR", (0.33, 1.42, 0), rot=(0.25, 0, 0.15))
    sphere("Giovanni_ShoulderPuffR", 0.135, 0.14, 0.135, ox_l, (0, -0.06, 0), segs=12, rings=8, smooth=True, parent=armR)
    cyl("Giovanni_SleeveR", 0.105, 0.1, 0.4, ox, (0, -0.27, 0), segs=10, smooth=True, parent=armR)
    cyl("Giovanni_BellCuffR", 0.17, 0.1, 0.24, ox_l, (0, -0.52, 0), segs=12, smooth=True, parent=armR)
    torus("Giovanni_CuffTrimR", 0.165, 0.028, gold, (0, -0.63, 0), major_seg=18, minor_seg=6, smooth=True, parent=armR)
    cyl("Giovanni_InnerCuffR", 0.12, 0.1, 0.09, cream, (0, -0.67, 0), segs=10, smooth=True, parent=armR)
    sphere("Giovanni_HandR", 0.082, 0.09, 0.082, skin, (0, -0.75, 0.02), segs=12, rings=8, smooth=True, parent=armR)
    sphere("Giovanni_ThumbR", 0.032, 0.042, 0.032, skin, (-0.06, -0.73, 0.065), ico=True, parent=armR)

    # ---- lantern staff (left hand)
    cyl("Giovanni_Staff", 0.032, 0.042, 2.5, wood, (0.03, -0.1, 0.13), segs=10, smooth=True, parent=armL)
    cone("Giovanni_StaffFerrule", 0.045, 0.18, gold, (0.03, -1.4, 0.13), rot=(PI, 0, 0), segs=8, smooth=True, parent=armL)
    for i, by in enumerate((-0.95, -0.3, 0.55, 1.0)):
        torus(f"Giovanni_StaffBand{i}", 0.04, 0.016, gold, (0.03, by, 0.13), major_seg=12, minor_seg=5, smooth=True, parent=armL)
    torus("Giovanni_LanternHook", 0.085, 0.024, gold, (0.03, 1.08, 0.13), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=6, smooth=True, parent=armL)
    cone("Giovanni_LanternTop", 0.15, 0.14, gold, (0.03, 1.02, 0.13), segs=8, smooth=True, parent=armL)
    sphere("Giovanni_LanternFinial", 0.035, 0.045, 0.035, bright, (0.03, 1.115, 0.13), ico=True, parent=armL)
    cyl("Giovanni_LanternGlass", 0.085, 0.12, 0.22, glass, (0.03, 0.83, 0.13), segs=6, parent=armL)
    sphere("Giovanni_LanternCore", 0.105, 0.13, 0.105, amber, (0.03, 0.83, 0.13), segs=12, rings=8, smooth=True, parent=armL)
    for i in range(6):
        a = i * math.tau / 6 + 0.26
        box(f"Giovanni_LanternBar{i}", (0.02, 0.3, 0.02), gold, (0.03 + math.sin(a) * 0.118, 0.84, 0.13 + math.cos(a) * 0.118), rot=(0, a, 0), parent=armL)
    torus("Giovanni_LanternRingTop", 0.123, 0.02, gold, (0.03, 0.965, 0.13), major_seg=14, minor_seg=5, smooth=True, parent=armL)
    cyl("Giovanni_LanternBase", 0.12, 0.14, 0.05, gold, (0.03, 0.68, 0.13), segs=8, smooth=True, parent=armL)
    torus("Giovanni_LanternRingBottom", 0.125, 0.02, gold, (0.03, 0.71, 0.13), major_seg=14, minor_seg=5, smooth=True, parent=armL)
    cone("Giovanni_LanternDrop", 0.055, 0.14, gold, (0.03, 0.585, 0.13), rot=(PI, 0, 0), segs=7, smooth=True, parent=armL)

    # ---- ledger book (right hand)
    box("Giovanni_BookCover", (0.34, 0.075, 0.25), leather, (0, -0.86, 0.12), rot=(0.5, 0, 0), bevel=0.02, parent=armR)
    box("Giovanni_BookSpine", (0.06, 0.08, 0.26), ox_d, (-0.15, -0.86, 0.12), rot=(0.5, 0, 0), bevel=0.02, parent=armR)
    box("Giovanni_BookPages", (0.29, 0.045, 0.22), cream, (0.02, -0.885, 0.125), rot=(0.5, 0, 0), parent=armR)
    star("Giovanni_BookCross", 4, 0.065, 0.022, 0.02, gold, (0.03, -0.815, 0.115), rot=(0.5, 0, 0), parent=armR)
    for i, (cx, cz) in enumerate(((-0.14, 0.005), (0.14, 0.005), (-0.14, 0.23), (0.14, 0.23))):
        box(f"Giovanni_BookCorner{i}", (0.045, 0.082, 0.05), gold, (cx, -0.86, cz + (0.12 - 0.115) * 0), rot=(0.5, 0, 0), parent=armR)
    box("Giovanni_BookClasp", (0.05, 0.085, 0.16), gold, (0.155, -0.86, 0.12), rot=(0.5, 0, 0), parent=armR)
    box("Giovanni_BookRibbon", (0.03, 0.02, 0.2), mat("giov_ribbon", "#c8403a", rough=0.7), (0.05, -0.93, 0.04), rot=(0.5, 0, 0), parent=armR)

    # ------------------------------------------------------------ head
    head = empty("Giovanni_Head", (0, 1.6, 0))
    cyl("Giovanni_Neck", 0.07, 0.085, 0.14, skin, (0, -0.03, 0), segs=10, smooth=True, parent=head)
    sphere("Giovanni_Skull", 0.185, 0.215, 0.185, skin, (0, 0.14, 0.01), segs=16, rings=12, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Giovanni_Ear{sx}", 0.034, 0.058, 0.04, skin, (sx * 0.185, 0.125, 0.0), smooth=True, parent=head)
        sphere(f"Giovanni_HairPuff{sx}", 0.088, 0.1, 0.1, white, (sx * 0.17, 0.1, -0.03), segs=12, rings=8, smooth=True, parent=head)
        sphere(f"Giovanni_Cheek{sx}", 0.055, 0.042, 0.032, skin_r, (sx * 0.1, 0.08, 0.16), smooth=True, parent=head)
        sphere(f"Giovanni_EyeWhite{sx}", 0.045, 0.05, 0.03, white, (sx * 0.078, 0.165, 0.172), smooth=True, parent=head)
        sphere(f"Giovanni_Eye{sx}", 0.028, 0.032, 0.022, dark, (sx * 0.078, 0.163, 0.192), smooth=True, parent=head)
        sphere(f"Giovanni_EyeGlint{sx}", 0.01, 0.01, 0.008, white, (sx * 0.068, 0.175, 0.205), parent=head)
        torus(f"Giovanni_Glasses{sx}", 0.062, 0.014, gold, (sx * 0.078, 0.165, 0.195), rot=(PI / 2, 0, 0), major_seg=18, minor_seg=6, smooth=True, parent=head)
        box(f"Giovanni_GlassesTemple{sx}", (0.016, 0.018, 0.19), gold, (sx * 0.14, 0.17, 0.095), rot=(0, sx * 0.22, 0), parent=head)
        box(f"Giovanni_Brow{sx}", (0.1, 0.04, 0.035), white, (sx * 0.08, 0.255, 0.175), rot=(0, 0, sx * 0.18), bevel=0.015, smooth=True, parent=head)
        box(f"Giovanni_Mustache{sx}", (0.095, 0.042, 0.04), white, (sx * 0.058, 0.07, 0.192), rot=(0, 0, sx * 0.3), bevel=0.015, smooth=True, parent=head)
        sphere(f"Giovanni_MustacheCurl{sx}", 0.032, 0.032, 0.03, white, (sx * 0.115, 0.086, 0.182), ico=True, parent=head)
    box("Giovanni_GlassesBridge", (0.05, 0.016, 0.018), gold, (0, 0.165, 0.195), parent=head)
    for sx in (-1, 1):
        sphere(f"Giovanni_Eyelid{sx}", 0.05, 0.03, 0.03, skin, (sx * 0.078, 0.212, 0.178), smooth=True, parent=head)
    sphere("Giovanni_MouthShadow", 0.05, 0.026, 0.014, mat("giov_mouth_d", "#5a2f2a", rough=0.85), (0, 0.036, 0.217), smooth=True, parent=head)
    box("Giovanni_Mouth", (0.06, 0.018, 0.018), dark, (0, 0.036, 0.222), bevel=0.007, parent=head)
    sphere("Giovanni_NoseBridge", 0.034, 0.07, 0.05, skin, (0, 0.145, 0.185), smooth=True, parent=head)
    sphere("Giovanni_Nose", 0.06, 0.066, 0.085, skin, (0, 0.115, 0.205), smooth=True, parent=head)
    sphere("Giovanni_BeardMass", 0.135, 0.15, 0.1, white, (0, -0.005, 0.12), segs=14, rings=10, smooth=True, parent=head)
    cyl("Giovanni_Beard", 0.115, 0.022, 0.44, white, (0, -0.24, 0.13), rot=(0.18, 0, 0), segs=10, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Giovanni_BeardTuft{sx}", 0.07, 0.09, 0.06, white, (sx * 0.105, -0.1, 0.11), smooth=True, parent=head)
    # skullcap
    sphere("Giovanni_Cap", 0.19, 0.1, 0.19, ox, (0, 0.315, -0.015), segs=14, rings=8, smooth=True, parent=head)
    torus("Giovanni_CapBand", 0.18, 0.022, gold, (0, 0.285, -0.012), major_seg=18, minor_seg=5, smooth=True, parent=head)
    star("Giovanni_CapStar", 4, 0.045, 0.016, 0.02, bright, (0, 0.33, 0.155), parent=head)

    # ---- polish pass: fingers, embroidered robe, belt scroll and vial, richer lantern and book
    teal = mat("giov_teal", "#2f8c8a", rough=0.52)
    add_fingers("Giovanni_HandL", armL, (0, -0.75, 0.02), skin, 1.0, grip=(0.03, 0.13))
    add_fingers("Giovanni_HandR", armR, (0, -0.75, 0.02), skin, 1.0)
    torus("Giovanni_RobeHemTrim", 0.415, 0.022, bright, (0, 0.19, 0), major_seg=24, minor_seg=5, smooth=True)
    for k, (ang, ry_) in enumerate(((-0.55, 0.33), (-0.28, 0.48), (0.0, 0.62), (0.28, 0.48), (0.55, 0.33))):
        star(f"Giovanni_RobeStar{k}", 4, 0.055, 0.02, 0.024, gold, (math.sin(ang) * 0.345, ry_, math.cos(ang) * 0.345), rot=(0, ang, 0))
        sphere(f"Giovanni_RobeBead{k}", 0.024, 0.024, 0.018, bright, (math.sin(ang + 0.2) * 0.35, ry_ - 0.13, math.cos(ang + 0.2) * 0.35), ico=True)
    cyl("Giovanni_BeltScroll", 0.058, 0.058, 0.38, cream, (-0.3, 0.93, 0.1), rot=(0.18, 0, 0.28), segs=9, smooth=True)
    torus("Giovanni_BeltScrollBand", 0.062, 0.016, teal, (-0.3, 0.93, 0.1), rot=(0.18, 0, 0.28), major_seg=12, minor_seg=4, smooth=True)
    sphere("Giovanni_BeltVial", 0.062, 0.078, 0.062, glass, (0.3, 0.92, 0.2), segs=12, rings=8, smooth=True)
    cyl("Giovanni_BeltVialNeck", 0.024, 0.03, 0.08, glass, (0.3, 1.0, 0.2), segs=8, smooth=True)
    sphere("Giovanni_BeltVialCore", 0.038, 0.05, 0.038, mat("giov_vialglow", "#7fe8d0", emit="#7fe8d0", emit_strength=1.1), (0.3, 0.91, 0.2), ico=True)
    cyl("Giovanni_BeltVialCork", 0.024, 0.02, 0.04, wood, (0.3, 1.045, 0.2), segs=7, smooth=True)
    torus("Giovanni_LanternChainLink", 0.055, 0.016, gold, (0.03, 1.205, 0.13), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True, parent=armL)
    star("Giovanni_LanternFinialStar", 4, 0.075, 0.03, 0.035, bright, (0.03, 1.31, 0.13), parent=armL)
    sphere("Giovanni_LanternGem", 0.032, 0.032, 0.022, mat("giov_lampgem", "#ffb45c", emit="#ffb45c", emit_strength=1.2), (0.03, 0.62, 0.225), ico=True, parent=armL)
    cyl("Giovanni_LanternTasselCord", 0.012, 0.012, 0.12, gold, (0.03, 0.51, 0.13), segs=5, parent=armL)
    cone("Giovanni_LanternTassel", 0.045, 0.15, ox_l, (0.03, 0.42, 0.13), rot=(PI, 0, 0), segs=6, smooth=True, parent=armL)
    leaf("Giovanni_StaffRibbonA", 0.26, 0.085, 0.025, teal, (0.1, 0.98, 0.16), rot=(0.15, 0, 1.95), parent=armL)
    leaf("Giovanni_StaffRibbonB", 0.22, 0.075, 0.025, cream, (0.02, 0.96, 0.16), rot=(0.1, 0, -1.85), parent=armL)
    star("Giovanni_HookStar", 4, 0.07, 0.028, 0.03, gold, (0.13, 1.12, 0.15), parent=armL)
    for k in range(3):
        box(f"Giovanni_BookPageLine{k}", (0.24, 0.045, 0.012), mat("giov_pageline", "#cbb994", rough=0.86), (0.02, -0.902, 0.16 + k * 0.045), rot=(0.5, 0, 0), parent=armR)
    sphere("Giovanni_BookClaspGem", 0.03, 0.03, 0.022, bright, (0.155, -0.835, 0.21), ico=True, parent=armR)
    sphere("Giovanni_BroochPearl", 0.035, 0.035, 0.03, white, (0.14, 1.48, 0.185), ico=True)
    sphere("Giovanni_BroochPearlB", 0.035, 0.035, 0.03, white, (-0.14, 1.48, 0.185), ico=True)


    # ---- sculpt pass: patriarch's face and beard, heavy velvet robe, starry cloak
    drop(r"^Giovanni_(Robe|Fold\d|RobeHem|RobeHemTrim|RobeBead\d|Tassel\d|Stole|StoleTrim-?1|StoleStar\d|Capelet|Clasp|BroochGem|BroochPearlB?|CapeCloth|CapeSide-?1|CapeHem|HairPuff-?1|MouthShadow)$")
    sculpt_face("Giovanni", "#df9d84")
    moustache("Giovanni", white, head, 0.07, 0.212, 0.135, 0.03, curl=0.02, droop=0.03)
    beard("Giovanni", white, head, -0.02, 0.135, 0.52, 0.375, thick=0.052, count=9, curl=0.02)
    locks("Giovanni", white, head, [
        ((sx * 0.15, 0.25 - k * 0.015, -0.0 - k * 0.055), (sx * (0.215 + 0.018 * (k % 2)), 0.12, -0.01 - k * 0.06), (sx * (0.2 + 0.03 * (k % 2)), -0.04, -0.03 - k * 0.055))
        for sx in (-1, 1) for k in range(4)
    ] + [((x, 0.24, -0.15), (x * 1.15, 0.1, -0.215), (x * 1.3, -0.05, -0.215)) for x in (-0.1, -0.035, 0.035, 0.1)], 0.048)
    drape("Giovanni_Robe", [(1.52, 0.2), (1.12, 0.245), (0.7, 0.325), (0.36, 0.39), (0.1, 0.45)], ox, folds=13, depth=0.036, trim=gold, seed=0.6)
    drape("Giovanni_Capelet", [(1.65, 0.15), (1.58, 0.26), (1.48, 0.325), (1.36, 0.365)], ox_l, folds=10, depth=0.014, trim=gold, squash=0.88, seed=2.2)
    ribbon("Giovanni_Stole", [(0, 1.42, 0.318), (0, 1.1, 0.305), (0, 0.72, 0.378), (0, 0.32, 0.455)], 0.17, cream, trim=gold, taper=1.2)
    for i, (sy, sz) in enumerate(((0.44, 0.446), (0.66, 0.404), (0.88, 0.36))):
        star(f"Giovanni_StoleStar{i}", 4, 0.045, 0.017, 0.02, gold, (0, sy, sz), rot=(-0.18, 0, 0))
    for i, tx in enumerate((0.13, 0.18, 0.225)):
        tube(f"Giovanni_Tassel{i}", [(0.16, 1.04, 0.24), (tx, 0.93, 0.315), (tx + 0.005, 0.76 - (i % 2) * 0.05, 0.35)], [0.014, 0.012, 0.03], gold)
    cloak("Giovanni_CapeCloth", 0.62, 1.04, 1.26, navy, parent=cape, loc=(0, 0.03, -0.09), folds=6, depth=0.03, flare=0.34, trim=gold, seed=0.9)
    sew(r"Giovanni_CapeStar\d+", 1.26, 0.34, 0.03, -0.09)

    export_glb("giovanni.glb", OUT)


def build_indice():
    reset()
    indigo = mat("ind_indigo", "#232a5c", rough=0.72)
    indigo_l = mat("ind_indigol", "#3a4488", rough=0.72)
    indigo_d = mat("ind_indigod", "#171c3e", rough=0.78)
    gold = mat("ind_gold", "#ecb84e", rough=0.28, metal=0.62, emit="#ecb84e", emit_strength=0.45)
    bright = mat("ind_bright", "#ffe6a8", emit="#ffe6a8", emit_strength=1.5, metal=0.2)
    cream = mat("ind_cream", "#f4ead2", rough=0.82)
    paper = mat("ind_paper", "#ece0c6", rough=0.88, emit="#ece0c6", emit_strength=0.14)
    ink = mat("ind_ink", "#1b1730", rough=0.8)
    pale = mat("ind_pale", "#e6eef4", rough=0.72)
    teal = mat("ind_teal", "#2f8c8a", rough=0.55)

    # ------------------------------------------------------------ floating wisp tail
    cone("Indice_WispCenter", 0.19, 0.42, indigo_d, (0, 0.36, 0), rot=(PI, 0, 0), segs=12, smooth=True)
    for sx in (-1, 1):
        leaf(f"Indice_Wisp{sx}", 0.42, 0.17, 0.05, indigo_l, (sx * 0.1, 0.42, 0.02), rot=(PI - 0.2, 0, sx * 0.35))
    leaf("Indice_WispBack", 0.36, 0.15, 0.045, indigo, (0, 0.42, -0.1), rot=(PI + 0.25, 0, 0))

    # ------------------------------------------------------------ gown
    cyl("Indice_Gown", 0.19, 0.35, 1.0, indigo, (0, 0.86, 0), segs=18, smooth=True)
    torus("Indice_GownHem", 0.335, 0.03, gold, (0, 0.38, 0), major_seg=26, minor_seg=6, smooth=True)
    # side overskirt panels
    for sx in (-1, 1):
        box(f"Indice_Overskirt{sx}", (0.12, 0.86, 0.03), indigo_l, (sx * 0.3, 0.7, 0.06), rot=(0.04, sx * 1.02, sx * 0.06), bevel=0.015, smooth=True)
    # front archive cards (cream) with catalogue lines
    for sx in (-1, 1):
        px = sx * 0.115
        box(f"Indice_FrontPanel{sx}", (0.175, 0.84, 0.025), paper, (px, 0.64, 0.29), rot=(-0.1, 0, sx * 0.035), bevel=0.012)
        box(f"Indice_FrontPanelTop{sx}", (0.175, 0.07, 0.032), teal, (px, 1.04, 0.33), rot=(-0.1, 0, sx * 0.035))
        for k in range(4):
            box(f"Indice_FrontInk{sx}_{k}", (0.105 - (k % 2) * 0.025, 0.032, 0.032), ink, (px + sx * 0.006, 0.86 - k * 0.13, 0.314 - k * 0.013), rot=(-0.1, 0, sx * 0.035))
        box(f"Indice_FrontSeal{sx}", (0.05, 0.05, 0.036), gold, (px - sx * 0.025, 0.31, 0.36), rot=(-0.1, 0, PI / 4))
    # orbiting catalogue cards around the skirt
    for i, (ang, h, tilt) in enumerate(((-1.25, 0.62, 0.18), (-0.75, 0.86, -0.15), (-0.3, 0.55, 0.22), (0.4, 0.82, -0.2), (0.9, 0.58, 0.16), (1.35, 0.88, -0.12), (2.5, 0.7, 0.2), (3.8, 0.76, -0.18))):
        r = 0.44 + (i % 3) * 0.05
        px, pz = math.sin(ang) * r, math.cos(ang) * r
        box(f"Indice_Card{i}", (0.15, 0.21, 0.022), paper, (px, h, pz), rot=(0.05, ang, tilt), bevel=0.01)
        box(f"Indice_CardInk{i}", (0.09, 0.032, 0.026), ink, (px + math.sin(ang) * 0.012, h + 0.04, pz + math.cos(ang) * 0.012), rot=(0.05, ang, tilt))
        box(f"Indice_CardTab{i}", (0.055, 0.045, 0.026), [teal, gold, indigo_l][i % 3], (px + math.sin(ang) * 0.013, h - 0.055, pz + math.cos(ang) * 0.013), rot=(0.05, ang, tilt))

    # ------------------------------------------------------------ belt & keys
    torus("Indice_Belt", 0.223, 0.036, gold, (0, 1.13, 0), major_seg=22, minor_seg=6, smooth=True)
    star("Indice_BeltStar", 6, 0.065, 0.028, 0.03, bright, (0, 1.13, 0.225))
    for i, (kx, ky, kz, kl) in enumerate(((-0.21, 0.95, 0.17, 0.25), (0.04, 0.93, 0.25, 0.3), (0.23, 0.96, 0.12, 0.22), (-0.05, 0.94, -0.26, 0.24))):
        torus(f"Indice_KeyRing{i}", 0.05, 0.016, gold, (kx, ky + 0.17, kz), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=5, smooth=True)
        cyl(f"Indice_KeyShaft{i}", 0.018, 0.018, kl, gold, (kx, ky, kz), segs=6, smooth=True)
        box(f"Indice_KeyTeeth{i}", (0.075, 0.04, 0.03), gold, (kx + 0.035, ky - kl * 0.32, kz))
        sphere(f"Indice_KeyGem{i}", 0.028, 0.028, 0.028, teal if i % 2 == 0 else bright, (kx, ky + kl * 0.5, kz), ico=True)

    # ------------------------------------------------------------ bodice & collar
    cyl("Indice_Bodice", 0.195, 0.225, 0.44, indigo, (0, 1.36, 0), segs=14, smooth=True)
    box("Indice_Bib", (0.145, 0.36, 0.03), cream, (0, 1.37, 0.2), bevel=0.015, smooth=True)
    for i, by in enumerate((1.5, 1.4, 1.3, 1.2)):
        sphere(f"Indice_BibButton{i}", 0.024, 0.024, 0.02, gold, (0, by, 0.22), ico=True)
    for sx in (-1, 1):
        box(f"Indice_BibTrim{sx}", (0.024, 0.38, 0.036), gold, (sx * 0.08, 1.37, 0.202))
        sphere(f"Indice_ShoulderPuff{sx}", 0.1, 0.09, 0.105, indigo_l, (sx * 0.235, 1.53, 0), segs=12, rings=8, smooth=True)
        torus(f"Indice_ShoulderBand{sx}", 0.08, 0.02, gold, (sx * 0.24, 1.5, 0), major_seg=14, minor_seg=5, smooth=True)
    # high crescent collar behind the neck
    crescent("Indice_CollarCrescent", 0.36, 0.29, 0.055, cream, (0, 1.62, -0.06), rot=(0.25, 0, 2.6), segs=18)
    torus("Indice_NeckRing", 0.15, 0.028, gold, (0, 1.6, 0), major_seg=18, minor_seg=6, smooth=True)

    # ------------------------------------------------------------ six arms
    arm_specs = [
        ("Indice_ArmL1", -0.26, 1.52, (0.12, 0, -1.22), None),
        ("Indice_ArmL2", -0.26, 1.37, (0.05, 0, -0.62), None),
        ("Indice_ArmL3", -0.26, 1.22, (0.16, 0, -0.98), "key"),
        ("Indice_ArmR1", 0.26, 1.52, (0.12, 0, 1.22), None),
        ("Indice_ArmR2", 0.26, 1.37, (0.24, 0, 0.62), "quill"),
        ("Indice_ArmR3", 0.26, 1.22, (0.16, 0, 0.98), "scroll"),
    ]
    for name, ax, ay, rot, item in arm_specs:
        arm = empty(name, (ax, ay, 0), rot=rot)
        sphere(f"{name}_Shoulder", 0.085, 0.085, 0.09, indigo_l, (0, -0.02, 0), segs=10, rings=8, smooth=True, parent=arm)
        cyl(f"{name}_Upper", 0.058, 0.05, 0.28, indigo_l, (0, -0.17, 0), segs=9, smooth=True, parent=arm)
        torus(f"{name}_Cuff", 0.055, 0.02, gold, (0, -0.32, 0), major_seg=12, minor_seg=5, smooth=True, parent=arm)
        sphere(f"{name}_Elbow", 0.052, 0.052, 0.052, indigo, (0, -0.36, 0.015), segs=10, rings=8, smooth=True, parent=arm)
        cyl(f"{name}_Fore", 0.048, 0.042, 0.26, indigo, (0, -0.5, 0.055), rot=(-0.22, 0, 0), segs=9, smooth=True, parent=arm)
        torus(f"{name}_WristBand", 0.046, 0.016, gold, (0, -0.635, 0.085), rot=(-0.22, 0, 0), major_seg=12, minor_seg=5, smooth=True, parent=arm)
        sphere(f"{name}_Hand", 0.062, 0.068, 0.062, pale, (0, -0.7, 0.105), segs=10, rings=8, smooth=True, parent=arm)
        sphere(f"{name}_Thumb", 0.026, 0.034, 0.026, pale, (-0.045 if "L" in name else 0.045, -0.69, 0.13), ico=True, parent=arm)
        add_fingers(f"{name}_Hand", arm, (0, -0.7, 0.105), pale, 0.68)
        if item == "quill":
            leaf(f"{name}_Quill", 0.42, 0.13, 0.03, cream, (0.0, -0.86, 0.13), rot=(-0.35, 0, 0.25), parent=arm)
            cone(f"{name}_QuillNib", 0.024, 0.12, ink, (0.085, -1.1, 0.24), rot=(PI + 0.25, 0, 0.25), segs=5, parent=arm)
            sphere(f"{name}_InkDrop", 0.026, 0.035, 0.026, teal, (0.1, -1.19, 0.28), ico=True, parent=arm)
        elif item == "scroll":
            cyl(f"{name}_Scroll", 0.055, 0.055, 0.3, paper, (0, -0.78, 0.17), rot=(0.1, 0, PI / 2), segs=9, smooth=True, parent=arm)
            torus(f"{name}_ScrollBand", 0.058, 0.014, teal, (0, -0.78, 0.17), rot=(0.1, 0, PI / 2), major_seg=12, minor_seg=4, smooth=True, parent=arm)
        elif item == "key":
            torus(f"{name}_KeyBow", 0.055, 0.018, bright, (0, -0.83, 0.15), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=5, smooth=True, parent=arm)
            cyl(f"{name}_KeyStem", 0.016, 0.016, 0.2, gold, (0, -0.95, 0.15), segs=6, smooth=True, parent=arm)
            box(f"{name}_KeyBit", (0.06, 0.035, 0.03), gold, (0.03, -1.02, 0.15), parent=arm)

    # ------------------------------------------------------------ head: crescent moon with a gentle face
    head = empty("Indice_Head", (0, 1.64, 0))
    cyl("Indice_Neck", 0.06, 0.07, 0.14, indigo, (0, -0.02, 0), segs=10, smooth=True, parent=head)
    crescent("Indice_MoonGlow", 0.355, 0.225, 0.06, bright, (0, 0.28, -0.055), rot=(0, 0, 2.25), segs=22, parent=head)
    crescent("Indice_MoonHead", 0.33, 0.21, 0.14, gold, (0, 0.28, 0.0), rot=(0, 0, 2.25), segs=22, smooth=True, parent=head)
    sphere("Indice_FaceShade", 0.14, 0.17, 0.04, indigo_d, (0.0, 0.26, 0.045), smooth=True, parent=head)
    for sx, ex in ((-1, -0.062), (1, 0.07)):
        sphere(f"Indice_EyeWhite{sx}", 0.037, 0.047, 0.03, cream, (ex, 0.265, 0.078), smooth=True, parent=head)
        sphere(f"Indice_Eye{sx}", 0.026, 0.036, 0.025, ink, (ex, 0.265, 0.09), smooth=True, parent=head)
        sphere(f"Indice_EyeGlint{sx}", 0.009, 0.009, 0.01, bright, (ex - 0.008, 0.28, 0.105), ico=True, parent=head)
    box("Indice_Smile", (0.075, 0.022, 0.022), ink, (0.002, 0.165, 0.088), rot=(0, 0, -0.06), bevel=0.008, parent=head)
    for sx, ex in ((-1, -0.062), (1, 0.07)):
        sphere(f"Indice_Eyelid{sx}", 0.042, 0.024, 0.026, indigo_d, (ex, 0.312, 0.086), smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Indice_Blush{sx}", 0.03, 0.02, 0.022, mat("ind_blush", "#f08a7a", rough=0.7), (sx * 0.1, 0.21, 0.068), ico=True, parent=head)
    box("Indice_MoonBrow", (0.07, 0.014, 0.016), ink, (0.005, 0.305, 0.1), rot=(0, 0, 0.05), parent=head)
    # dangling star from the lower horn
    cyl("Indice_HornThread", 0.006, 0.006, 0.24, gold, (0.25, 0.09, 0.02), rot=(0, 0, -0.25), segs=5, parent=head)
    star("Indice_HornStar", 4, 0.07, 0.026, 0.035, bright, (0.28, -0.05, 0.02), rot=(0, 0, 0), parent=head)
    # little quill tucked behind the crescent
    leaf("Indice_HeadQuill", 0.36, 0.11, 0.03, cream, (-0.2, 0.32, -0.08), rot=(-0.2, 0, 0.7), parent=head)
    cone("Indice_HeadQuillNib", 0.025, 0.1, ink, (-0.36, 0.2, -0.08), rot=(PI, 0, 0.7), segs=5, parent=head)

    # ------------------------------------------------------------ orbiting rings with beads & cards
    ring1 = empty("Indice_Ring1", (0, 1.0, 0), rot=(0.45, 0.3, 0.2))
    torus("Indice_Ring1Torus", 0.63, 0.016, bright, (0, 0, 0), major_seg=40, minor_seg=5, smooth=True, parent=ring1)
    for i in range(6):
        a = i * math.tau / 6
        star(f"Indice_Ring1Star{i}", 4, 0.06, 0.022, 0.03, bright, (math.sin(a) * 0.63, 0, math.cos(a) * 0.63), rot=(0, a, 0), parent=ring1)
        sphere(f"Indice_Ring1Bead{i}", 0.026, 0.026, 0.026, gold, (math.sin(a + 0.52) * 0.63, 0, math.cos(a + 0.52) * 0.63), ico=True, parent=ring1)
    ring2 = empty("Indice_Ring2", (0, 1.56, 0), rot=(-0.35, -0.4, 0.1))
    torus("Indice_Ring2Torus", 0.78, 0.014, gold, (0, 0, 0), major_seg=44, minor_seg=5, smooth=True, parent=ring2)
    for i in range(6):
        a = i * math.tau / 6 + 0.3
        leaf(f"Indice_Ring2Card{i}", 0.16, 0.085, 0.018, paper, (math.sin(a) * 0.78, 0, math.cos(a) * 0.78), rot=(0.3 * math.sin(a), a, 0.4 * math.cos(a)), parent=ring2)
        sphere(f"Indice_Ring2Gem{i}", 0.03, 0.03, 0.03, teal if i % 2 == 0 else bright, (math.sin(a + 0.52) * 0.78, 0, math.cos(a + 0.52) * 0.78), ico=True, parent=ring2)

    # ---- polish pass: moon craters and engravings, extra cards, ring ornaments, stars on dress
    bronze = mat("ind_bronze", "#b98734", rough=0.38, metal=0.55)
    for i, (ang, rr_) in enumerate(((1.1, 0.272), (2.05, 0.27), (3.0, 0.272), (3.75, 0.275))):
        sphere(f"Indice_MoonCrater{i}", 0.04, 0.032, 0.012, bronze, (math.cos(ang) * rr_, 0.28 + math.sin(ang) * rr_, 0.074), rot=(0, 0, ang), segs=10, rings=6, smooth=True, parent=head)
    for i, (ang, sz_) in enumerate(((1.45, 0.055), (2.55, 0.045), (3.45, 0.05))):
        star(f"Indice_MoonEngraving{i}", 4, sz_, sz_ * 0.4, 0.016, bright, (math.cos(ang) * 0.272, 0.28 + math.sin(ang) * 0.272, 0.08), rot=(0, 0, ang), parent=head)
    sphere("Indice_Nose", 0.024, 0.028, 0.022, bronze, (0.004, 0.222, 0.092), ico=True, parent=head)
    star("Indice_ForeheadStar", 4, 0.052, 0.02, 0.016, bright, (0.004, 0.345, 0.09), parent=head)
    for sx, ex in ((-1, -0.062), (1, 0.07)):
        box(f"Indice_Lash{sx}", (0.045, 0.013, 0.018), ink, (ex + sx * 0.032, 0.302, 0.086), rot=(0, 0, sx * -0.35), parent=head)
    cyl("Indice_HornThreadB", 0.006, 0.006, 0.18, gold, (-0.24, 0.12, 0.02), rot=(0, 0, 0.25), segs=5, parent=head)
    sphere("Indice_HornBeadB", 0.032, 0.032, 0.032, teal, (-0.26, 0.035, 0.02), ico=True, parent=head)
    star("Indice_HornStarB", 4, 0.052, 0.02, 0.03, bright, (-0.275, -0.03, 0.02), parent=head)
    for sx in (-1, 1):
        box(f"Indice_OverskirtTrim{sx}", (0.03, 0.84, 0.04), gold, (sx * 0.355, 0.7, 0.09), rot=(0.04, sx * 1.02, sx * 0.06))
        star(f"Indice_OverskirtStar{sx}", 4, 0.055, 0.022, 0.03, bright, (sx * 0.335, 0.62, 0.14), rot=(0, sx * 1.02, 0))
    for i, (ang, h, tilt) in enumerate(((-1.58, 0.72, 0.12), (1.55, 0.8, -0.1), (2.1, 0.68, 0.16), (3.1, 0.82, -0.14))):
        r = 0.47 + (i % 2) * 0.05
        px, pz = math.sin(ang) * r, math.cos(ang) * r
        box(f"Indice_CardExtra{i}", (0.15, 0.21, 0.022), paper, (px, h, pz), rot=(0.05, ang, tilt), bevel=0.01)
        box(f"Indice_CardExtraInk{i}", (0.09, 0.032, 0.026), ink, (px + math.sin(ang) * 0.012, h + 0.04, pz + math.cos(ang) * 0.012), rot=(0.05, ang, tilt))
        box(f"Indice_CardExtraTab{i}", (0.055, 0.045, 0.026), [teal, gold, indigo_l][i % 3], (px + math.sin(ang) * 0.013, h - 0.055, pz + math.cos(ang) * 0.013), rot=(0.05, ang, tilt))
    for i in range(4):
        a = i * math.pi / 2 + 0.85
        sphere(f"Indice_Ring1Orb{i}", 0.036, 0.036, 0.036, gold if i % 2 else bright, (math.sin(a) * 0.63, 0, math.cos(a) * 0.63), ico=True, parent=ring1)
        sphere(f"Indice_Ring2Orb{i}", 0.03, 0.03, 0.03, bright if i % 2 else teal, (math.sin(a + 0.4) * 0.78, 0, math.cos(a + 0.4) * 0.78), ico=True, parent=ring2)
    for i in range(3):
        a = 0.5 + i * 0.42
        sphere(f"Indice_HemBead{i}", 0.036, 0.036, 0.03, gold if i % 2 else teal, (math.sin(a) * 0.335, 0.38, math.cos(a) * 0.335), ico=True)
    star("Indice_BeltCharm", 4, 0.055, 0.022, 0.03, bright, (0.17, 0.98, 0.24), rot=(0, 0.3, 0))
    sphere("Indice_BeltCharmBead", 0.03, 0.03, 0.03, teal, (-0.16, 0.99, 0.23), ico=True)


    # ---- sculpt pass: pleated gown, a quill that is actually held
    drop(r"^Indice_(Gown|GownHem|ArmR2_Quill|ArmR2_QuillNib|ArmR2_InkDrop)$")
    drape("Indice_Gown", [(1.18, 0.195), (0.9, 0.25), (0.6, 0.31), (0.35, 0.365)], indigo, folds=12, depth=0.02, trim=gold, seed=1.7)
    tube("Indice_NeckStem", [(0, -0.08, -0.01), (0, 0.04, 0.0), (0, 0.16, 0.03)], [0.07, 0.05, 0.06], indigo_d, parent=head)
    fuse("Indice_FaceShade", r"^Indice_(FaceShade|Neck|NeckStem)$", voxel=0.009, smooth=3, tris=2200)
    quill_arm = next(o for o in find(r"^Indice_ArmR2$"))
    leaf("Indice_ArmR2_Quill", 0.4, 0.12, 0.022, cream, (0.02, -0.74, 0.17), rot=(0.55, 0, -0.35), parent=quill_arm)
    tube("Indice_ArmR2_QuillNib", [(0.02, -0.74, 0.17), (-0.012, -0.82, 0.12), (-0.03, -0.9, 0.075)], [0.009, 0.008, 0.002], ink, parent=quill_arm)

    export_glb("indice.glb", OUT)


def build_orlando():
    reset(tol=0.0014)
    iron = mat("orl_iron", "#434958", rough=0.5, metal=0.5)
    iron_d = mat("orl_irond", "#2b303c", rough=0.55, metal=0.45)
    iron_l = mat("orl_ironl", "#5a6174", rough=0.45, metal=0.5)
    rust = mat("orl_rust", "#98432a", rough=0.62, metal=0.25)
    rust_d = mat("orl_rustd", "#6f2f1d", rough=0.7, metal=0.2)
    leather = mat("orl_leather", "#3c2619", rough=0.84)
    crimson = mat("orl_crimson", "#86211b", rough=0.78)
    tatter = mat("orl_tatter", "#5f1714", rough=0.84)
    skin = mat("orl_skin", "#dcb592", rough=0.75)
    skin_d = mat("orl_skind", "#c29674", rough=0.8)
    hair = mat("orl_hair", "#4d4c58", rough=0.88)
    hair_l = mat("orl_hairl", "#6c6b7a", rough=0.88)
    ember = mat("orl_ember", "#ffb347", emit="#ffb347", emit_strength=2.0)
    ember_hot = mat("orl_emberhot", "#ffe39a", emit="#ffe39a", emit_strength=2.2)
    gold = mat("orl_gold", "#c2923f", rough=0.36, metal=0.65)
    dark = mat("orl_dark", "#17141f", rough=0.85)

    # ------------------------------------------------------------ legs
    for side, sx in (("L", -1), ("R", 1)):
        pivot = empty(f"Orlando_Leg{side}", (sx * 0.22, 0.96, 0))
        cyl(f"Orlando_Cuisse{side}", 0.155, 0.135, 0.34, iron, (0, -0.2, 0), segs=12, smooth=True, parent=pivot)
        sphere(f"Orlando_KneeCop{side}", 0.13, 0.11, 0.15, rust, (0, -0.42, 0.06), segs=12, rings=8, smooth=True, parent=pivot)
        cone(f"Orlando_KneeSpike{side}", 0.05, 0.16, gold, (0, -0.42, 0.19), rot=(PI / 2, 0, 0), segs=6, parent=pivot)
        cyl(f"Orlando_Greave{side}", 0.126, 0.108, 0.34, iron_d, (0, -0.62, 0.01), segs=12, smooth=True, parent=pivot)
        torus(f"Orlando_AnkleRing{side}", 0.115, 0.022, gold, (0, -0.78, 0.02), major_seg=16, minor_seg=5, smooth=True, parent=pivot)
        box(f"Orlando_Sabaton{side}", (0.28, 0.19, 0.42), iron_d, (0, -0.86, 0.07), bevel=0.055, smooth=True, parent=pivot)
        box(f"Orlando_ToePlate{side}", (0.24, 0.1, 0.14), rust, (0, -0.86, 0.26), bevel=0.035, smooth=True, parent=pivot)
        for i in range(3):
            sphere(f"Orlando_ToeStud{side}_{i}", 0.028, 0.028, 0.024, gold, (-0.07 + i * 0.07, -0.84, 0.33), ico=True, parent=pivot)

    # ------------------------------------------------------------ tassets around hips
    for i in range(9):
        ang = -1.9 + i * 0.475
        if abs(ang) > 2.4:
            continue
        r = 0.37
        m = rust if i % 2 == 0 else iron_d
        box(f"Orlando_Tasset{i}", (0.17, 0.24, 0.045), m, (math.sin(ang) * r, 0.88, math.cos(ang) * r), rot=(0.12, ang, 0), bevel=0.02, smooth=True)
        sphere(f"Orlando_TassetStud{i}", 0.026, 0.026, 0.02, gold, (math.sin(ang) * (r + 0.03), 0.94, math.cos(ang) * (r + 0.03)), ico=True)

    # ------------------------------------------------------------ torso & cuirass
    box("Orlando_Torso", (0.78, 0.8, 0.46), iron, (0, 1.38, 0), bevel=0.095, smooth=True)
    box("Orlando_Cuirass", (0.58, 0.52, 0.13), rust, (0, 1.44, 0.215), bevel=0.05, smooth=True)
    box("Orlando_CuirassUpper", (0.52, 0.19, 0.12), iron_d, (0, 1.76, 0.14), bevel=0.045)
    box("Orlando_CuirassTrimL", (0.5, 0.04, 0.14), gold, (0, 1.22, 0.22), bevel=0.015)
    box("Orlando_CuirassTrimR", (0.42, 0.04, 0.13), gold, (0, 1.68, 0.215), bevel=0.015)
    for sx in (-1, 1):
        for k in range(3):
            sphere(f"Orlando_CuirassRivet{sx}_{k}", 0.03, 0.03, 0.024, gold, (sx * 0.22, 1.34 + k * 0.11, 0.275), ico=True)
    # cracked sun emblem
    star("Orlando_Sun", 8, 0.125, 0.05, 0.04, gold, (0, 1.45, 0.3))
    box("Orlando_SunCrack", (0.035, 0.16, 0.045), dark, (0.02, 1.46, 0.315), rot=(0, 0, 0.5))
    sphere("Orlando_SunCore", 0.045, 0.045, 0.03, ember, (0, 1.45, 0.32), ico=True)
    # belt & buckle
    box("Orlando_Belt", (0.86, 0.14, 0.52), leather, (0, 1.0, 0), bevel=0.035, smooth=True)
    box("Orlando_Buckle", (0.18, 0.18, 0.07), gold, (0, 1.0, 0.27), bevel=0.035)
    box("Orlando_BuckleInset", (0.09, 0.09, 0.075), dark, (0, 1.0, 0.275), bevel=0.02)
    # torn loincloth strips
    for i, (lx, lz, ll, rzz) in enumerate(((-0.14, 0.27, 0.46, 0.08), (0.02, 0.285, 0.56, -0.03), (0.17, 0.265, 0.4, -0.12), (-0.12, -0.27, 0.44, 0.09), (0.08, -0.28, 0.52, -0.06))):
        box(f"Orlando_LoinStrip{i}", (0.19, ll, 0.045), tatter if i % 2 else crimson, (lx, 0.88 - ll * 0.35, lz), rot=(0.08 if lz > 0 else -0.08, 0, rzz), bevel=0.02, smooth=True)
        cone(f"Orlando_LoinTip{i}", 0.09, 0.18, tatter, (lx + rzz * 0.4, 0.88 - ll * 0.86, lz + (0.02 if lz > 0 else -0.02)), rot=(PI, 0, 0), segs=5)

    # ------------------------------------------------------------ shoulders
    sphere("Orlando_PauldronL", 0.34, 0.23, 0.36, iron, (-0.6, 1.77, 0), segs=14, rings=10, smooth=True)
    sphere("Orlando_PauldronLPlate", 0.26, 0.15, 0.3, iron_d, (-0.71, 1.62, 0), rot=(0, 0, 0.38), segs=12, rings=8, smooth=True)
    torus("Orlando_PauldronLRim", 0.25, 0.032, gold, (-0.62, 1.66, 0), rot=(0.1, 0, 1.0), major_seg=20, minor_seg=6, smooth=True)
    cone("Orlando_PauldronLSpikeA", 0.095, 0.4, iron_d, (-0.7, 2.04, 0), rot=(0, -0.28, 0), segs=7, smooth=True)
    cone("Orlando_PauldronLSpikeB", 0.07, 0.28, rust, (-0.86, 1.86, 0.02), rot=(0, 0, 0.95), segs=6, smooth=True)
    for i, ang in enumerate((-0.7, -0.1, 0.55)):
        sphere(f"Orlando_PauldronLRivet{i}", 0.04, 0.04, 0.03, gold, (-0.62 + math.sin(ang) * 0.22, 1.62, math.cos(ang) * 0.27 + 0.02), ico=True)
    sphere("Orlando_PauldronR", 0.29, 0.2, 0.31, rust, (0.6, 1.74, 0), segs=14, rings=10, smooth=True)
    torus("Orlando_PauldronRRim", 0.21, 0.028, gold, (0.62, 1.66, 0), rot=(-0.1, 0, -1.0), major_seg=18, minor_seg=6, smooth=True)
    cone("Orlando_PauldronRSpike", 0.08, 0.3, rust_d, (0.72, 1.95, 0), rot=(0, 0.3, 0), segs=6, smooth=True)
    sphere("Orlando_PauldronRStud", 0.045, 0.045, 0.03, gold, (0.66, 1.72, 0.25), ico=True)

    # ------------------------------------------------------------ arms
    armL = empty("Orlando_ArmL", (-0.55, 1.65, 0), rot=(0.15, 0, -0.25))
    sphere("Orlando_ShoulderJointL", 0.17, 0.17, 0.18, iron_d, (0, -0.04, 0), segs=12, rings=8, smooth=True, parent=armL)
    cyl("Orlando_UpperArmL", 0.14, 0.12, 0.44, iron, (0, -0.3, 0), segs=12, smooth=True, parent=armL)
    torus("Orlando_UpperArmBandL", 0.13, 0.028, gold, (0, -0.18, 0), major_seg=16, minor_seg=5, smooth=True, parent=armL)
    sphere("Orlando_ElbowL", 0.13, 0.12, 0.14, rust, (0, -0.54, 0.02), segs=12, rings=8, smooth=True, parent=armL)
    cone("Orlando_ElbowSpikeL", 0.045, 0.16, iron_d, (-0.05, -0.54, -0.14), rot=(-PI / 2 - 0.3, 0, 0), segs=6, parent=armL)
    cyl("Orlando_VambraceL", 0.12, 0.105, 0.32, iron_d, (0, -0.72, 0.01), segs=12, smooth=True, parent=armL)
    torus("Orlando_WristBandL", 0.11, 0.024, gold, (0, -0.86, 0.01), major_seg=16, minor_seg=5, smooth=True, parent=armL)
    box("Orlando_GauntletL", (0.24, 0.2, 0.26), rust, (0, -0.94, 0.02), bevel=0.055, smooth=True, parent=armL)
    sphere("Orlando_HandL", 0.12, 0.125, 0.12, skin, (0, -1.07, 0.04), segs=12, rings=8, smooth=True, parent=armL)
    for i in range(3):
        sphere(f"Orlando_KnuckleL{i}", 0.042, 0.05, 0.045, skin_d, (-0.07 + i * 0.07, -1.05, 0.13), ico=True, parent=armL)

    armR = empty("Orlando_ArmR", (0.55, 1.65, 0), rot=(-0.35, 0, 0.3))
    sphere("Orlando_ShoulderJointR", 0.17, 0.17, 0.18, iron_d, (0, -0.04, 0), segs=12, rings=8, smooth=True, parent=armR)
    cyl("Orlando_UpperArmR", 0.14, 0.12, 0.44, iron, (0, -0.3, 0), segs=12, smooth=True, parent=armR)
    torus("Orlando_UpperArmBandR", 0.13, 0.028, gold, (0, -0.18, 0), major_seg=16, minor_seg=5, smooth=True, parent=armR)
    sphere("Orlando_ElbowR", 0.13, 0.12, 0.14, rust_d, (0, -0.54, 0.02), segs=12, rings=8, smooth=True, parent=armR)
    cyl("Orlando_VambraceR", 0.12, 0.105, 0.32, iron_d, (0, -0.72, 0.01), segs=12, smooth=True, parent=armR)
    torus("Orlando_WristBandR", 0.11, 0.024, gold, (0, -0.86, 0.01), major_seg=16, minor_seg=5, smooth=True, parent=armR)
    box("Orlando_GauntletR", (0.24, 0.2, 0.26), iron_d, (0, -0.94, 0.02), bevel=0.055, smooth=True, parent=armR)
    sphere("Orlando_HandR", 0.12, 0.125, 0.12, skin, (0, -1.07, 0.04), segs=12, rings=8, smooth=True, parent=armR)

    # ------------------------------------------------------------ broken sword
    box("Orlando_SwordGrip", (0.075, 0.34, 0.075), leather, (0, -1.0, 0.18), rot=(0.85, 0, 0), bevel=0.025, smooth=True, parent=armR)
    sphere("Orlando_SwordPommel", 0.09, 0.09, 0.09, gold, (0, -0.86, -0.02), ico=True, parent=armR)
    box("Orlando_SwordGuardCenter", (0.16, 0.09, 0.12), gold, (0, -1.02, 0.33), rot=(0.85, 0, 0), bevel=0.03, smooth=True, parent=armR)
    for sx in (-1, 1):
        cone(f"Orlando_SwordGuard{sx}", 0.065, 0.28, gold, (sx * 0.2, -0.95, 0.38), rot=(0.85, 0, sx * -1.35), segs=6, smooth=True, parent=armR)
    box("Orlando_SwordBlade", (0.12, 0.98, 0.19), iron_l, (0, -0.9, 0.86), rot=(0.9, 0, 0), bevel=0.035, smooth=True, parent=armR)
    box("Orlando_SwordTip", (0.095, 0.42, 0.12), iron_l, (0.055, -1.12, 1.28), rot=(0.9, 0, 0.18), bevel=0.025, smooth=True, parent=armR)
    box("Orlando_SwordFuller", (0.03, 0.8, 0.205), iron_d, (0, -0.9, 0.85), rot=(0.9, 0, 0), parent=armR)
    box("Orlando_SwordCrack", (0.14, 0.075, 0.21), dark, (0, -0.96, 0.66), rot=(0.9, 0, 0), parent=armR)

    # ------------------------------------------------------------ torn cape
    cape = empty("Orlando_Cape", (0, 1.72, -0.27))
    box("Orlando_CapeMantle", (0.98, 0.26, 0.13), crimson, (0, 0.02, 0.0), bevel=0.05, smooth=True, parent=cape)
    box("Orlando_CapeMain", (0.8, 1.05, 0.06), crimson, (0, -0.55, -0.07), rot=(0.18, 0, 0), bevel=0.025, parent=cape)
    for sx in (-1, 1):
        box(f"Orlando_CapeSide{sx}", (0.22, 1.0, 0.05), crimson, (sx * 0.46, -0.52, -0.02), rot=(0.18, sx * 0.12, sx * 0.05), parent=cape)
    tatter_specs = [(-0.33, 1.34, 0.27, 0.6, 0.1), (-0.1, 1.46, 0.22, 0.42, -0.06), (0.13, 1.4, 0.25, 0.52, 0.05), (0.35, 1.3, 0.24, 0.46, -0.12)]
    for i, (tx, ty, tw, tl, tr) in enumerate(tatter_specs):
        box(f"Orlando_CapeTatter{i}", (tw, tl, 0.05), tatter, (tx, ty, -0.15), rot=(0.22, 0, tr), bevel=0.02, parent=cape)
        cone(f"Orlando_CapeTatterTip{i}", tw * 0.45, 0.2, tatter, (tx + tr * 0.25, ty - tl * 0.5 - 0.08, -0.15), rot=(PI, 0, 0), segs=4, parent=cape)
    star("Orlando_CapeSun", 8, 0.12, 0.05, 0.03, gold, (0, -0.4, -0.135), rot=(0.18, PI, 0), parent=cape)
    box("Orlando_CapeCrack", (0.03, 0.15, 0.035), dark, (0.015, -0.39, -0.14), rot=(0.18, PI, 0.4), parent=cape)
    # ragged collar
    for sx in (-1, 1):
        cone(f"Orlando_CapeCollar{sx}", 0.11, 0.26, tatter, (sx * 0.32, 0.16, -0.02), rot=(-0.2, 0, sx * -0.5), segs=5, parent=cape)

    # ------------------------------------------------------------ head
    head = empty("Orlando_Head", (0, 1.9, 0), rot=(0.1, 0, 0))
    cyl("Orlando_Neck", 0.085, 0.1, 0.14, skin_d, (0, -0.03, 0), segs=10, smooth=True, parent=head)
    sphere("Orlando_Skull", 0.21, 0.235, 0.205, skin, (0, 0.12, 0.02), segs=16, rings=12, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Orlando_Ear{sx}", 0.04, 0.07, 0.045, skin, (sx * 0.21, 0.1, 0.01), smooth=True, parent=head)
        sphere(f"Orlando_CheekBone{sx}", 0.085, 0.06, 0.045, skin_d, (sx * 0.11, 0.1, 0.155), smooth=True, parent=head)
        sphere(f"Orlando_EyeSock{sx}", 0.1, 0.082, 0.04, dark, (sx * 0.088, 0.175, 0.165), smooth=True, parent=head)
        sphere(f"Orlando_Eye{sx}", 0.052, 0.058, 0.036, ember, (sx * 0.088, 0.175, 0.195), segs=12, rings=8, smooth=True, parent=head)
        sphere(f"Orlando_Pupil{sx}", 0.024, 0.03, 0.022, ember_hot, (sx * 0.088, 0.175, 0.215), ico=True, parent=head)
        box(f"Orlando_Brow{sx}", (0.14, 0.05, 0.05), hair, (sx * 0.092, 0.262, 0.185), rot=(0, 0, sx * -0.42), bevel=0.02, smooth=True, parent=head)
        box(f"Orlando_Mustache{sx}", (0.1, 0.045, 0.045), hair, (sx * 0.065, 0.032, 0.2), rot=(0, 0, sx * 0.32), bevel=0.018, parent=head)
        sphere(f"Orlando_Sideburn{sx}", 0.075, 0.12, 0.07, hair, (sx * 0.185, 0.05, -0.02), segs=10, rings=8, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Orlando_Eyelid{sx}", 0.064, 0.032, 0.036, skin_d, (sx * 0.088, 0.228, 0.198), rot=(0, 0, sx * -0.2), smooth=True, parent=head)
    sphere("Orlando_NoseBridge", 0.04, 0.08, 0.055, skin, (0, 0.16, 0.185), smooth=True, parent=head)
    sphere("Orlando_Nose", 0.065, 0.085, 0.1, skin_d, (0, 0.095, 0.21), smooth=True, parent=head)
    box("Orlando_Mouth", (0.14, 0.05, 0.038), dark, (0, -0.02, 0.19), bevel=0.015, parent=head)
    sphere("Orlando_ChinBeard", 0.14, 0.12, 0.11, hair, (0, -0.13, 0.13), segs=12, rings=8, smooth=True, parent=head)
    cyl("Orlando_Beard", 0.135, 0.03, 0.5, hair, (0, -0.34, 0.13), rot=(0.24, 0, 0), segs=10, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Orlando_BeardSide{sx}", 0.075, 0.11, 0.07, hair, (sx * 0.115, -0.14, 0.08), smooth=True, parent=head)
    # wild mane
    hair_specs = [
        (0.0, 0.36, -0.02, -0.15, 0.0, 0.36), (-0.13, 0.35, -0.04, -0.3, 0.35, 0.34), (0.13, 0.35, -0.04, -0.3, -0.35, 0.34),
        (-0.2, 0.26, -0.1, -0.5, 0.85, 0.36), (0.2, 0.26, -0.1, -0.5, -0.85, 0.36), (-0.05, 0.35, -0.16, -0.9, 0.15, 0.38),
        (0.08, 0.33, -0.18, -1.0, -0.15, 0.36), (0.0, 0.18, -0.2, -1.4, 0.0, 0.34), (-0.14, 0.14, -0.18, -1.2, 0.45, 0.3),
        (0.15, 0.12, -0.17, -1.2, -0.45, 0.3), (0.02, 0.4, 0.06, 0.25, 0.1, 0.24), (-0.1, 0.38, 0.08, 0.3, 0.5, 0.22),
    ]
    for i, (hx, hy, hz, rx, rz, hl) in enumerate(hair_specs):
        cone(f"Orlando_Hair{i}", 0.085, hl, hair if i % 2 == 0 else hair_l, (hx, hy, hz), rot=(rx, 0, rz), segs=6, smooth=True, parent=head)
    # long locks down the neck
    for i, (lx, lz, rl, rz) in enumerate(((-0.16, -0.12, 0.2, 0.22), (0.16, -0.12, -0.2, -0.22), (0, -0.2, 0.3, 0))):
        leaf(f"Orlando_Lock{i}", 0.45, 0.16, 0.06, hair_l if i == 2 else hair, (lx, 0.05, lz), rot=(PI - 0.25, 0, rz), parent=head)
    # dented circlet with broken points
    torus("Orlando_Circlet", 0.218, 0.028, gold, (0, 0.32, 0.02), rot=(0.14, 0.08, 0), major_seg=20, minor_seg=6, smooth=True, parent=head)
    for i, (cx, rot_z) in enumerate(((-0.12, 0.3), (0.02, -0.1), (0.15, -0.4))):
        cone(f"Orlando_CircletSpike{i}", 0.045, 0.2 if i != 1 else 0.12, gold, (cx, 0.42 if i != 1 else 0.37, 0.04), rot=(-0.15, 0, rot_z), segs=5, parent=head)
    sphere("Orlando_CircletGem", 0.045, 0.045, 0.03, ember, (0, 0.31, 0.235), ico=True, parent=head)

    # ---- polish pass: fingers, gorget, chest scars, chain medallion, cape tatters, beard rings, sword details
    add_fingers("Orlando_HandL", armL, (0, -1.07, 0.04), skin, 1.28)
    add_fingers("Orlando_HandR", armR, (0, -1.07, 0.04), skin, 1.28)
    torus("Orlando_Gorget", 0.32, 0.078, iron_d, (0, 1.84, 0.02), major_seg=22, minor_seg=6, smooth=True)
    torus("Orlando_GorgetTrim", 0.31, 0.026, gold, (0, 1.79, 0.02), major_seg=22, minor_seg=5, smooth=True)
    for k in range(4):
        a = k * math.pi / 2 + 0.45
        sphere(f"Orlando_GorgetStud{k}", 0.034, 0.034, 0.024, gold, (math.sin(a) * 0.275, 1.86, math.cos(a) * 0.265), ico=True)
    for k, (cx_, cy_, rot_) in enumerate(((0.08, 1.52, 0.45), (-0.05, 1.38, -0.35), (0.15, 1.38, 0.1))):
        box(f"Orlando_CuirassScar{k}", (0.03, 0.18, 0.03), dark, (cx_, cy_, 0.288), rot=(0, 0, rot_))
    for k, (lx_, ly_, lz_) in enumerate(((-0.27, 0.86, 0.29), (-0.29, 0.78, 0.3), (-0.3, 0.7, 0.29))):
        torus(f"Orlando_BeltChain{k}", 0.07, 0.022, iron_l, (lx_, ly_, lz_), rot=(0.1 * k, 0, PI / 2 if k % 2 else 0), major_seg=12, minor_seg=5, smooth=True)
    sphere("Orlando_ChainMedallion", 0.08, 0.09, 0.04, rust, (-0.3, 0.6, 0.31), ico=True)
    sphere("Orlando_ChainMedallionCore", 0.042, 0.042, 0.03, ember, (-0.3, 0.6, 0.335), ico=True)
    sphere("Orlando_PauldronStudL", 0.045, 0.045, 0.032, gold, (-0.66, 1.86, 0.21), ico=True)
    sphere("Orlando_PauldronStudL2", 0.038, 0.038, 0.028, gold, (-0.82, 1.72, 0.16), ico=True)
    box("Orlando_PauldronEdgeL", (0.5, 0.07, 0.07), gold, (-0.68, 1.68, 0.15), rot=(0, 0, 0.42), bevel=0.015)
    leaf("Orlando_CapeTatterExtraA", 0.5, 0.2, 0.055, tatter, (-0.28, -1.02, -0.14), rot=(0.2, 0, 0.16), parent=cape)
    leaf("Orlando_CapeTatterExtraB", 0.44, 0.18, 0.05, tatter, (0.3, -1.0, -0.13), rot=(0.22, 0, -0.14), parent=cape)
    box("Orlando_FaceScar", (0.028, 0.16, 0.028), rust_d, (0.115, 0.2, 0.178), rot=(0, 0, -0.3), parent=head)
    sphere("Orlando_BeardBeadA", 0.06, 0.06, 0.06, gold, (0, -0.45, 0.165), ico=True, parent=head)
    sphere("Orlando_BeardBeadB", 0.05, 0.05, 0.05, rust, (0, -0.6, 0.22), ico=True, parent=head)
    for sx in (-1, 1):
        torus(f"Orlando_Earring{sx}", 0.058, 0.016, gold, (sx * 0.222, 0.015, 0.015), rot=(PI / 2, 0, 0), major_seg=14, minor_seg=5, smooth=True, parent=head)
        sphere(f"Orlando_CircletGem{sx}", 0.032, 0.032, 0.024, ember, (sx * 0.12, 0.345, 0.175), ico=True, parent=head)
    sphere("Orlando_SwordPommelStar", 0.05, 0.05, 0.03, ember_hot, (0, -0.86, -0.115), ico=True, parent=armR)
    sphere("Orlando_SwordGuardGem", 0.055, 0.055, 0.035, ember, (0, -1.0, 0.365), ico=True, parent=armR)
    box("Orlando_SwordChipA", (0.14, 0.1, 0.21), dark, (0.05, -1.1, 1.22), rot=(0.9, 0, 0.25), parent=armR)
    box("Orlando_SwordChipB", (0.12, 0.08, 0.21), dark, (-0.04, -1.14, 1.32), rot=(0.9, 0, -0.2), parent=armR)


    # ---- sculpt pass: face freed from the gorget, wild hair, torn cloak, broken sword
    drop(r"^Orlando_(Torso|Gorget|GorgetTrim|Cape(Main|Side-?1|Tatter\w*|Crack|Collar-?1)|Hair\d+|Lock\d|Sideburn-?1|FaceScar|KnuckleL\d|Sword\w+(-?1)?)$")
    sculpt_face("Orlando", "#c08a6c", nose="#c98f70")
    moustache("Orlando", hair, head, 0.028, 0.222, 0.15, 0.032, curl=-0.03, droop=0.05)
    beard("Orlando", hair, head, -0.05, 0.155, 0.52, 0.31, thick=0.058, count=9, curl=0.035)
    wild = []
    for k in range(26):
        a = k * 2.399963
        t = (k + 0.5) / 26
        up = 0.36 - 0.36 * t  # from the crown down to the nape
        r = 0.205 * math.sin(math.acos(max(-1, min(1, (up - 0.12) / 0.26)))) if abs(up - 0.12) < 0.26 else 0.06
        dx, dz = math.sin(a), math.cos(a)
        if dz > 0.45 and up < 0.27:
            continue  # keep the forehead and the eyes clear
        root = (dx * r * 0.9, up, dz * r * 0.9)
        mid = (dx * (r + 0.1), up + 0.09 - 0.12 * t, dz * (r + 0.09) - 0.04)
        end = (dx * (r + 0.17) + 0.05 * math.sin(k * 1.7), up + 0.13 - 0.42 * t, dz * (r + 0.14) - 0.09)
        wild.append((root, mid, end))
    sphere("Orlando_HairLock90", 0.212, 0.215, 0.19, hair, (0, 0.165, -0.045), parent=head)
    locks("Orlando", hair, head, wild, 0.055, tris=6500, voxel=0.0125)
    drape("Orlando_Torso", [(1.83, 0.2), (1.76, 0.34), (1.6, 0.41), (1.35, 0.4), (1.12, 0.36), (0.98, 0.375)], iron, folds=1, depth=0.0, squash=0.66)
    torus("Orlando_Gorget", 0.2, 0.042, iron_d, (0, 1.79, 0.0), rot=(0.12, 0, 0), major_seg=26, minor_seg=8, smooth=True)
    torus("Orlando_GorgetTrim", 0.232, 0.016, gold, (0, 1.765, 0.0), rot=(0.12, 0, 0), major_seg=26, minor_seg=6, smooth=True)
    cloak("Orlando_CapeMain", 1.02, 1.42, 1.5, crimson, parent=cape, loc=(0, 0.04, -0.05), folds=7, depth=0.05, wrap=0.16, flare=0.3, jag=0.3, seed=2.0, thickness=0.02)
    sew("Orlando_CapeSun", 1.5, 0.3, 0.05, -0.05)
    cloak("Orlando_CapeUnder", 0.9, 1.2, 1.62, tatter, parent=cape, loc=(0, 0.0, -0.015), folds=6, depth=0.04, wrap=0.12, flare=0.26, jag=0.42, seed=4.4, thickness=0.02)
    tube("Orlando_FaceScar", [(0.1, 0.12, 0.2), (0.135, 0.075, 0.195), (0.152, 0.02, 0.165)], [0.003, 0.007, 0.002], rust_d, parent=head)
    # the sword lives on its own axis (+Y = blade) so grip, guard and edge line up
    sword = empty("Orlando_SwordAxis", (0.0, -1.13, 0.06), rot=(1.86, 0, 0), parent=armR)
    tube("Orlando_SwordGrip", [(0, -0.14, 0), (0, 0.02, 0), (0, 0.17, 0)], [0.03, 0.034, 0.03], leather, parent=sword)
    for k in range(5):
        torus(f"Orlando_SwordWire{k}", 0.034, 0.006, gold, (0, -0.1 + k * 0.055, 0), major_seg=12, minor_seg=6, parent=sword)
    sphere("Orlando_SwordPommel", 0.06, 0.055, 0.06, gold, (0, -0.18, 0), parent=sword)
    tube("Orlando_SwordGuard", [(-0.21, 0.24, 0), (-0.1, 0.185, 0), (0, 0.18, 0), (0.1, 0.185, 0), (0.21, 0.24, 0)], [0.012, 0.026, 0.036, 0.026, 0.012], gold, parent=sword)
    tube("Orlando_SwordBlade", [(0, 0.19, 0), (0, 0.6, 0), (0, 0.98, 0), (0.035, 1.1, 0)], [0.075, 0.068, 0.06, 0.012], iron_l, parent=sword, ring=4, flat=0.24)
    tube("Orlando_SwordShard", [(-0.03, 0.93, 0), (-0.04, 1.03, 0)], [0.035, 0.004], iron_l, parent=sword, ring=4, flat=0.3)
    tube("Orlando_SwordFuller", [(0, 0.22, 0), (0, 0.8, 0)], [0.017, 0.01], iron_d, parent=sword, ring=8, flat=1.15)

    export_glb("orlando.glb", OUT)


def build_pastore():
    reset()
    moss = mat("past_moss", "#616b42", rough=0.85)
    moss_d = mat("past_mossd", "#4a5433", rough=0.88)
    brown = mat("past_brown", "#664c34", rough=0.86)
    brown_d = mat("past_brownd", "#4c3826", rough=0.88)
    cream = mat("past_cream", "#e2d2ac", rough=0.85)
    skin = mat("past_skin", "#d9a982", rough=0.76)
    skin_r = mat("past_skinr", "#c68d69", rough=0.8)
    wood = mat("past_wood", "#6d4b2f", rough=0.84)
    dark = mat("past_dark", "#2d2620", rough=0.84)
    straw = mat("past_straw", "#d5b269", rough=0.88)
    white = mat("past_white", "#f1ead6", rough=0.85)
    gold = mat("past_gold", "#d9a441", rough=0.4, metal=0.55)

    for side, sx in (("L", -1), ("R", 1)):
        pivot = empty(f"Pastore_Leg{side}", (sx * 0.15, 0.78, 0))
        cyl(f"Pastore_Leg{side}_Mesh", 0.1, 0.085, 0.68, brown, (0, -0.36, 0), segs=10, smooth=True, parent=pivot)
        box(f"Pastore_Boot{side}", (0.22, 0.17, 0.32), dark, (0, -0.72, 0.04), bevel=0.05, smooth=True, parent=pivot)
        torus(f"Pastore_BootTie{side}", 0.095, 0.022, cream, (0, -0.63, 0), major_seg=14, minor_seg=5, smooth=True, parent=pivot)
        torus(f"Pastore_BootTieB{side}", 0.105, 0.018, brown_d, (0, -0.5, 0), major_seg=14, minor_seg=5, smooth=True, parent=pivot)
        sphere(f"Pastore_BootCap{side}", 0.105, 0.08, 0.1, brown_d, (0, -0.73, 0.2), smooth=True, parent=pivot)

    # layered cloak
    cyl("Pastore_UnderRobe", 0.36, 0.4, 0.16, cream, (0, 0.1, 0), segs=14, smooth=True)
    cyl("Pastore_Cloak", 0.25, 0.42, 1.24, moss, (0, 0.8, 0), segs=16, smooth=True)
    for i, ang in enumerate((-1.0, -0.45, 0.1, 0.7, 1.3, 2.4, 3.6)):
        r = 0.345 + (i % 2) * 0.02
        box(f"Pastore_Fold{i}", (0.06, 0.94, 0.07), moss_d, (math.sin(ang) * r, 0.53, math.cos(ang) * r), rot=(0, ang, 0), bevel=0.025, smooth=True)
    torus("Pastore_Rope", 0.265, 0.032, cream, (0, 1.12, 0), major_seg=20, minor_seg=6, smooth=True)
    sphere("Pastore_RopeKnot", 0.06, 0.055, 0.055, cream, (0.16, 1.09, 0.2), ico=True)
    cone("Pastore_RopeTasselA", 0.032, 0.24, cream, (0.2, 0.94, 0.26), rot=(PI - 0.1, 0, -0.15), segs=6, smooth=True)
    cone("Pastore_RopeTasselB", 0.028, 0.2, cream, (0.12, 0.96, 0.27), rot=(PI - 0.12, 0, 0.12), segs=6, smooth=True)
    # shoulder mantle
    cyl("Pastore_Mantle", 0.2, 0.4, 0.34, brown, (0, 1.42, -0.02), segs=14, smooth=True)
    for sx in (-1, 1):
        box(f"Pastore_MantleFold{sx}", (0.12, 0.32, 0.04), brown_d, (sx * 0.2, 1.28, 0.23), rot=(-0.35, sx * 0.3, 0))
    torus("Pastore_MantleTrim", 0.38, 0.025, cream, (0, 1.27, -0.02), major_seg=20, minor_seg=5, smooth=True)
    # little wooden toggle / David star-ish brooch
    star("Pastore_Brooch", 6, 0.055, 0.022, 0.026, gold, (0, 1.4, 0.29))

    head = empty("Pastore_Head", (0, 1.58, 0))
    cyl("Pastore_Neck", 0.06, 0.07, 0.1, skin, (0, -0.01, 0), segs=10, smooth=True, parent=head)
    sphere("Pastore_Skull", 0.175, 0.2, 0.175, skin, (0, 0.12, 0.02), segs=16, rings=12, smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Pastore_Ear{sx}", 0.03, 0.05, 0.035, skin, (sx * 0.175, 0.1, 0.01), smooth=True, parent=head)
        sphere(f"Pastore_EyeWhite{sx}", 0.04, 0.045, 0.028, white, (sx * 0.068, 0.15, 0.16), smooth=True, parent=head)
        sphere(f"Pastore_Eye{sx}", 0.024, 0.028, 0.018, dark, (sx * 0.068, 0.148, 0.178), smooth=True, parent=head)
        box(f"Pastore_Brow{sx}", (0.085, 0.034, 0.032), cream, (sx * 0.07, 0.212, 0.155), rot=(0, 0, sx * -0.16), bevel=0.012, smooth=True, parent=head)
        sphere(f"Pastore_Cheek{sx}", 0.045, 0.035, 0.026, skin_r, (sx * 0.095, 0.075, 0.15), smooth=True, parent=head)
        box(f"Pastore_Mustache{sx}", (0.075, 0.032, 0.032), cream, (sx * 0.045, 0.062, 0.18), rot=(0, 0, sx * 0.3), bevel=0.012, smooth=True, parent=head)
        sphere(f"Pastore_Hair{sx}", 0.08, 0.085, 0.075, white, (sx * 0.15, 0.16, -0.02), smooth=True, parent=head)
        sphere(f"Pastore_BeardSide{sx}", 0.065, 0.09, 0.06, cream, (sx * 0.1, -0.02, 0.1), smooth=True, parent=head)
    for sx in (-1, 1):
        sphere(f"Pastore_Eyelid{sx}", 0.046, 0.026, 0.026, skin, (sx * 0.068, 0.19, 0.168), smooth=True, parent=head)
    sphere("Pastore_Nose", 0.052, 0.062, 0.075, skin, (0, 0.108, 0.19), smooth=True, parent=head)
    box("Pastore_Mouth", (0.06, 0.02, 0.02), dark, (0, 0.03, 0.17), bevel=0.008, parent=head)
    sphere("Pastore_BeardMass", 0.11, 0.13, 0.085, cream, (0, -0.03, 0.115), segs=12, rings=8, smooth=True, parent=head)
    cyl("Pastore_Beard", 0.095, 0.02, 0.34, cream, (0, -0.21, 0.125), rot=(0.2, 0, 0), segs=10, smooth=True, parent=head)
    # broad straw hat with a leaf tucked in the band
    cyl("Pastore_HatBrim", 0.4, 0.43, 0.05, straw, (0, 0.31, 0), segs=20, smooth=True, parent=head)
    torus("Pastore_HatBrimRoll", 0.43, 0.028, straw, (0, 0.3, 0), major_seg=22, minor_seg=5, smooth=True, parent=head)
    cyl("Pastore_HatCrown", 0.17, 0.25, 0.3, straw, (0, 0.47, 0), segs=14, smooth=True, parent=head)
    torus("Pastore_HatBand", 0.232, 0.032, brown_d, (0, 0.36, 0), major_seg=20, minor_seg=6, smooth=True, parent=head)
    leaf("Pastore_HatLeaf", 0.24, 0.1, 0.03, moss, (0.2, 0.38, 0.16), rot=(-0.15, 0.5, -0.95), parent=head)
    sphere("Pastore_HatBerry", 0.035, 0.035, 0.035, gold, (0.25, 0.41, 0.15), ico=True, parent=head)

    armL = empty("Pastore_ArmL", (-0.32, 1.42, 0), rot=(0.15, 0, -0.2))
    sphere("Pastore_ShoulderL", 0.14, 0.14, 0.14, moss_d, (0, -0.05, 0), segs=12, rings=8, smooth=True, parent=armL)
    cyl("Pastore_SleeveL", 0.1, 0.095, 0.42, moss, (0, -0.27, 0), segs=10, smooth=True, parent=armL)
    cyl("Pastore_CuffL", 0.105, 0.125, 0.12, brown, (0, -0.5, 0), segs=10, smooth=True, parent=armL)
    sphere("Pastore_HandL", 0.075, 0.085, 0.075, skin, (0, -0.62, 0.02), segs=12, rings=8, smooth=True, parent=armL)
    armR = empty("Pastore_ArmR", (0.32, 1.42, 0), rot=(0.1, 0, 0.2))
    sphere("Pastore_ShoulderR", 0.14, 0.14, 0.14, moss_d, (0, -0.05, 0), segs=12, rings=8, smooth=True, parent=armR)
    cyl("Pastore_SleeveR", 0.1, 0.095, 0.42, moss, (0, -0.27, 0), segs=10, smooth=True, parent=armR)
    cyl("Pastore_CuffR", 0.105, 0.125, 0.12, brown, (0, -0.5, 0), segs=10, smooth=True, parent=armR)
    sphere("Pastore_HandR", 0.075, 0.085, 0.075, skin, (0, -0.62, 0.02), segs=12, rings=8, smooth=True, parent=armR)
    # shepherd's crook
    cyl("Pastore_CrookStaff", 0.03, 0.038, 2.05, wood, (0.02, -0.12, 0.12), segs=9, smooth=True, parent=armL)
    torus("Pastore_CrookHead", 0.155, 0.034, wood, (0.02, 0.86, 0.12), rot=(PI / 2, 0, 0), major_seg=18, minor_seg=6, arc=PI * 1.45, smooth=True, parent=armL)
    torus("Pastore_CrookCollar", 0.045, 0.02, cream, (0.02, 0.74, 0.12), major_seg=12, minor_seg=5, smooth=True, parent=armL)
    sphere("Pastore_CrookCharm", 0.045, 0.045, 0.03, gold, (0.02, 0.56, 0.17), ico=True, parent=armL)

    # ---- polish pass: fingers, satchel with herbs, cloak fastenings and patches, scalloped mantle, hat flower, crook ribbons
    satchel = mat("past_satchel", "#7a5238", rough=0.85)
    teal = mat("past_teal", "#2f7a78", rough=0.75)
    parchment = mat("past_parch", "#e7dcc0", rough=0.85)
    flower = mat("past_flower", "#f2d67c", rough=0.85, emit="#f2d67c", emit_strength=0.18)
    add_fingers("Pastore_HandL", armL, (0, -0.62, 0.02), skin, 0.95, grip=(0.02, 0.12))
    add_fingers("Pastore_HandR", armR, (0, -0.62, 0.02), skin, 0.95)
    box("Pastore_Satchel", (0.28, 0.32, 0.16), satchel, (0.27, 0.85, 0.16), rot=(0, 0.15, -0.08), bevel=0.05, smooth=True)
    box("Pastore_SatchelFlap", (0.3, 0.17, 0.17), brown_d, (0.27, 0.98, 0.165), rot=(0, 0.15, -0.08), bevel=0.04, smooth=True)
    sphere("Pastore_SatchelClasp", 0.04, 0.04, 0.03, gold, (0.27, 0.93, 0.255), ico=True)
    box("Pastore_BagStrapFront", (0.075, 0.7, 0.04), brown, (0.04, 1.17, 0.255), rot=(0.05, 0, 2.32), bevel=0.02, smooth=True)
    box("Pastore_BagStrapBack", (0.075, 0.7, 0.04), brown, (0.04, 1.17, -0.25), rot=(-0.05, 0, 2.32), bevel=0.02, smooth=True)
    leaf("Pastore_SatchelHerbA", 0.3, 0.1, 0.035, moss, (0.29, 1.06, 0.17), rot=(-0.2, 0.1, 0.5))
    leaf("Pastore_SatchelHerbB", 0.26, 0.09, 0.035, teal, (0.22, 1.06, 0.18), rot=(-0.1, 0, -0.5))
    for k in range(3):
        a = k * 2.094 + 0.3
        sphere(f"Pastore_SatchelFlower{k}", 0.045, 0.035, 0.035, flower, (0.27 + math.cos(a) * 0.055, 1.09, 0.19 + math.sin(a) * 0.03), ico=True)
    sphere("Pastore_SatchelFlowerCore", 0.026, 0.026, 0.026, gold, (0.27, 1.11, 0.195), ico=True)
    for k, (ty_, tz_) in enumerate(((1.24, 0.305), (1.08, 0.345), (0.92, 0.375))):
        sphere(f"Pastore_Toggle{k}", 0.036, 0.036, 0.026, wood, (0.01, ty_, tz_), ico=True)
    box("Pastore_CloakPatchA", (0.17, 0.19, 0.03), parchment, (-0.22, 0.62, 0.305), rot=(0.05, -0.5, 0.1), bevel=0.025)
    box("Pastore_CloakPatchB", (0.14, 0.15, 0.03), brown_d, (0.25, 0.52, 0.27), rot=(0.04, 0.55, -0.08), bevel=0.02)
    for k in range(2):
        box(f"Pastore_CloakStitchA{k}", (0.1, 0.02, 0.034), brown_d, (-0.22, 0.69 - k * 0.14, 0.318), rot=(0.05, -0.5, 0.1))
        box(f"Pastore_CloakStitchB{k}", (0.085, 0.018, 0.034), parchment, (0.25, 0.58 - k * 0.12, 0.285), rot=(0.04, 0.55, -0.08))
    for k, a in enumerate((-0.75, -0.38, 0.0, 0.38, 0.75)):
        sphere(f"Pastore_MantleScallop{k}", 0.06, 0.05, 0.035, parchment if k % 2 == 0 else cream, (math.sin(a) * 0.385, 1.235, math.cos(a) * 0.385), rot=(0.1, a, 0), ico=True)
    for k, a in enumerate((-0.5, 0.0, 0.5)):
        sphere(f"Pastore_HatBead{k}", 0.028, 0.028, 0.022, gold, (math.sin(a) * 0.238, 0.36, math.cos(a) * 0.238), ico=True, parent=head)
        box(f"Pastore_HatStitch{k}", (0.07, 0.022, 0.03), brown_d, (math.sin(a) * 0.24, 0.395, math.cos(a) * 0.24), rot=(0.1, a, 0.2), parent=head)
    for sx, ang in ((-1, -0.5), (0, 0.0), (1, 0.5)):
        sphere(f"Pastore_HatPetal{sx}", 0.055, 0.04, 0.025, flower, (0.17 + sx * 0.055, 0.44 + (sx == 0) * 0.04, 0.235), rot=(0.2, 0.3, ang), ico=True, parent=head)
    sphere("Pastore_HatFlowerCore", 0.032, 0.032, 0.025, gold, (0.17, 0.445, 0.26), ico=True, parent=head)
    leaf("Pastore_HatFlowerLeaf", 0.2, 0.085, 0.028, moss, (0.26, 0.37, 0.17), rot=(-0.15, 0.5, -0.95), parent=head)
    leaf("Pastore_CrookRibbonA", 0.27, 0.085, 0.028, teal, (0.12, 0.72, 0.14), rot=(0.1, 0, 1.9), parent=armL)
    leaf("Pastore_CrookRibbonB", 0.24, 0.075, 0.028, parchment, (0.02, 0.7, 0.14), rot=(0.1, 0, -1.9), parent=armL)
    sphere("Pastore_CrookBell", 0.06, 0.068, 0.06, gold, (0.02, 0.68, 0.19), ico=True, parent=armL)
    torus("Pastore_CrookBand", 0.05, 0.018, brown_d, (0.02, 0.3, 0.12), major_seg=12, minor_seg=5, smooth=True, parent=armL)
    sphere("Pastore_BeardBeadA", 0.045, 0.045, 0.045, gold, (0, -0.24, 0.16), ico=True, parent=head)
    sphere("Pastore_BeardBeadB", 0.035, 0.035, 0.035, cream, (0, -0.365, 0.195), ico=True, parent=head)
    sphere("Pastore_NoseTip", 0.035, 0.035, 0.035, skin_r, (0, 0.105, 0.265), ico=True, parent=head)


    # ---- sculpt pass: weathered face, woollen cloak, woven hat, one-piece crook
    drop(r"^Pastore_(Cloak|Fold\d|Mantle|MantleFold-?1|MantleTrim|MantleScallop\d|HatBrim|HatBrimRoll|HatCrown|Hair-?1|CrookStaff|CrookHead|Beard\w*(-?1)?|HatStitch\d)$")
    sculpt_face("Pastore", "#cf987a")
    moustache("Pastore", white, head, 0.06, 0.198, 0.115, 0.026, curl=-0.01, droop=0.035)
    beard("Pastore", white, head, -0.03, 0.125, 0.4, 0.375, thick=0.046, count=9, curl=0.015)
    locks("Pastore", white, head, [
        ((sx * 0.15, 0.24, -0.0 - k * 0.055), (sx * (0.2 + 0.015 * (k % 2)), 0.12, -0.01 - k * 0.055), (sx * (0.19 + 0.03 * (k % 2)), 0.0, -0.02 - k * 0.05))
        for sx in (-1, 1) for k in range(4)
    ] + [((x, 0.22, -0.14), (x * 1.15, 0.1, -0.2), (x * 1.3, -0.02, -0.2)) for x in (-0.09, -0.03, 0.03, 0.09)], 0.044)
    drape("Pastore_Cloak", [(1.45, 0.23), (1.12, 0.265), (0.75, 0.335), (0.4, 0.39), (0.17, 0.43)], moss, folds=11, depth=0.036, trim=moss_d, seed=3.1)
    drape("Pastore_Mantle", [(1.62, 0.13), (1.54, 0.25), (1.4, 0.345), (1.22, 0.405)], brown, folds=9, depth=0.02, trim=cream, squash=0.9, seed=1.2, loc=(0, 0, -0.01))
    drape("Pastore_HatBrim", [(0.35, 0.19), (0.325, 0.3), (0.3, 0.39), (0.265, 0.47)], straw, folds=4, depth=0.022, seed=0.8, parent=head)
    drape("Pastore_HatCrown", [(0.615, 0.02), (0.605, 0.1), (0.56, 0.175), (0.45, 0.215), (0.325, 0.235)], straw, folds=3, depth=0.008, parent=head)
    hook = [(0.02 + 0.13 - math.cos(a) * 0.13, 0.74 + math.sin(a) * 0.15, 0.12) for a in (0.0, 0.8, 1.6, 2.4, 3.2, 4.0)]
    tube("Pastore_CrookStaff", [(0.02, -1.14, 0.12), (0.026, -0.4, 0.12), (0.014, 0.3, 0.12)] + hook, [0.036, 0.034, 0.03, 0.03, 0.03, 0.029, 0.027, 0.024, 0.016], wood, parent=armL, steps=70)

    export_glb("pastore.glb", OUT)


def build_dimenticatore():
    reset(tol=0.012, bevel=0.03, ao=1.4)
    navy = mat("dim_navy", "#1a2858", rough=0.62, emit="#20356f", emit_strength=0.22)
    navy_l = mat("dim_navyl", "#2a3d7a", rough=0.6)
    navy_d = mat("dim_navyd", "#101a3e", rough=0.68)
    belly = mat("dim_belly", "#8aa2c2", rough=0.7)
    dark = mat("dim_dark", "#0b1128", rough=0.8)
    cyan = mat("dim_cyan", "#7fe8ff", emit="#7fe8ff", emit_strength=1.8)
    cyan_soft = mat("dim_cyansoft", "#4aa8ca", emit="#5cc6e6", emit_strength=0.95)
    amber = mat("dim_amber", "#ffcf7a", emit="#ffc45c", emit_strength=1.8)
    gold = mat("dim_gold", "#e0ab46", rough=0.35, metal=0.62)
    ivory = mat("dim_ivory", "#ece2ca", rough=0.78)
    ink = mat("dim_ink", "#161320", rough=0.8)
    wood = mat("dim_wood", "#5c3d27", rough=0.84)
    wood_l = mat("dim_woodl", "#7a5536", rough=0.82)
    rose = mat("dim_rose", "#b84a52", rough=0.7)
    teal = mat("dim_teal", "#2f8c8a", rough=0.6)

    # ------------------------------------------------------------ body
    sphere("Dim_Body", 3.5, 2.0, 4.9, navy, (0, 2.6, -1.3), subdiv=2, smooth=True)
    sphere("Dim_Belly", 2.95, 1.28, 3.95, belly, (0, 1.78, -0.45), subdiv=2, smooth=True)
    # back ridge fins & bioluminescent constellation
    for i, (fx, fy, fz, fs) in enumerate(((0, 4.45, -3.2, 0.55), (0, 4.72, -1.8, 0.68), (0, 4.72, -0.4, 0.55), (0, 4.4, 0.9, 0.42))):
        leaf(f"Dim_RidgeFin{i}", fs * 1.9, fs * 0.9, 0.18, navy_d, (fx, fy, fz), rot=(-0.35, 0, 0))
        sphere(f"Dim_RidgeGlow{i}", 0.14, 0.12, 0.14, cyan, (fx, fy + fs * 0.25, fz - fs * 0.3), ico=True)
    spot_pos = [
        (-1.6, 3.95, 0.6), (-2.7, 3.45, -1.1), (-0.4, 4.45, -1.2), (0.9, 4.3, -1.8), (2.3, 3.75, -1.6),
        (2.6, 3.1, -3.0), (-1.4, 3.4, -3.2), (-2.1, 2.9, 1.6), (2.4, 2.6, 0.6), (0.3, 4.35, -3.4),
        (-3.05, 2.9, 0.2), (3.15, 2.75, -0.9), (0.6, 3.2, 2.3), (-0.9, 3.0, 2.2),
    ]
    for i, (sx, sy, sz) in enumerate(spot_pos):
        sphere(f"Dim_Spot{i}", 0.12 if i % 3 else 0.17, 0.12 if i % 3 else 0.17, 0.08, cyan if i % 2 == 0 else cyan_soft, (sx, sy, sz), ico=True)
    # glowing flank stripes
    for sx in (-1, 1):
        for k, (fz, fy, fl, ry) in enumerate(((-3.0, 2.5, 0.6, 0.35), (-2.1, 2.3, 0.75, 0.22), (-1.1, 2.25, 0.8, 0.05), (0.0, 2.3, 0.7, -0.15), (1.0, 2.4, 0.55, -0.35))):
            box(f"Dim_FlankStripe{sx}_{k}", (0.08, 0.1, fl), cyan_soft, (sx * 2.95, fy + 0.45, fz + 0.2), rot=(0.1, ry + (0.35 if sx > 0 else -0.35), 0), smooth=True)
            sphere(f"Dim_FlankBead{sx}_{k}", 0.1, 0.1, 0.1, cyan, (sx * 3.02, fy + 0.7, fz + 0.2), ico=True)

    # ------------------------------------------------------------ head & mouth
    sphere("Dim_Head", 2.95, 1.32, 1.95, navy_l, (0, 2.82, 1.75), subdiv=2, smooth=True)
    sphere("Dim_LowerJaw", 2.55, 0.8, 1.58, navy, (0, 1.42, 2.12), subdiv=2, smooth=True)
    box("Dim_MouthGlow", (2.7, 0.12, 1.0), cyan_soft, (0, 2.02, 2.58), bevel=0.04, smooth=True)
    box("Dim_UpperLip", (2.9, 0.22, 0.3), navy_d, (0, 2.42, 2.95), bevel=0.08, smooth=True)
    box("Dim_LowerLip", (2.5, 0.2, 0.28), navy_d, (0, 1.72, 2.98), bevel=0.08, smooth=True)
    # cephalic fins at the mouth corners
    for sx in (-1, 1):
        sphere(f"Dim_CephalicFin{sx}", 0.55, 0.38, 1.35, navy_d, (sx * 2.85, 2.55, 2.55), rot=(0.25, sx * 0.35, sx * -0.35), segs=12, rings=8, smooth=True)
        sphere(f"Dim_CephalicGlow{sx}", 0.18, 0.15, 0.4, cyan_soft, (sx * 2.85, 2.72, 3.1), rot=(0.25, sx * 0.35, sx * -0.35), ico=True)
    # teeth along curved front
    for i in range(11):
        t = -1 + i * 0.2
        tx = t * 1.55
        tz = 2.93 - t * t * 0.5
        cone(f"Dim_ToothTop{i}", 0.115, 0.4 - abs(t) * 0.1, ivory, (tx, 2.08, tz), rot=(PI, 0, 0), segs=6, smooth=True)
    for i in range(9):
        t = -1 + i * 0.25
        tx = t * 1.35
        tz = 2.86 - t * t * 0.42
        cone(f"Dim_ToothBottom{i}", 0.105, 0.32 - abs(t) * 0.07, ivory, (tx, 2.22, tz), segs=6, smooth=True)
    for sx in (-1, 1):
        cone(f"Dim_Fang{sx}", 0.16, 0.55, ivory, (sx * 1.72, 2.12, 2.42), rot=(PI + 0.1, 0, sx * -0.45), segs=7, smooth=True)

    # ------------------------------------------------------------ the lantern eye
    torus("Dim_EyeSocket", 0.68, 0.14, dark, (1.25, 3.5, 2.6), rot=(PI / 2, 0, 0), major_seg=24, minor_seg=8, smooth=True)
    torus("Dim_EyeRimGold", 0.56, 0.055, gold, (1.25, 3.5, 2.72), rot=(PI / 2, 0, 0), major_seg=24, minor_seg=6, smooth=True)
    sphere("Dim_EyeGlow", 0.48, 0.48, 0.26, amber, (1.25, 3.5, 2.62), segs=16, rings=12, smooth=True)
    sphere("Dim_EyeIris", 0.26, 0.3, 0.12, mat("dim_iris", "#ff9a3a", emit="#ff9a3a", emit_strength=1.6), (1.25, 3.5, 2.83), smooth=True)
    sphere("Dim_EyePupil", 0.12, 0.26, 0.1, ink, (1.25, 3.5, 2.9), smooth=True)
    sphere("Dim_EyeSpark", 0.075, 0.075, 0.05, ivory, (1.08, 3.66, 2.95), ico=True)
    for i in range(3):
        box(f"Dim_EyeLash{i}", (0.36 - i * 0.05, 0.06, 0.08), dark, (1.25 + (i - 1) * 0.0, 4.11 - abs(i - 1) * 0.05, 2.7 + (i - 1) * 0.17), rot=(0, 0, (i - 1) * -0.42), bevel=0.02, smooth=True)

    # ------------------------------------------------------------ barnacles & tiny lights
    clusters = [(-2.4, 3.6, 1.2), (0.2, 4.35, 0.9), (2.1, 3.9, 1.6), (-3.2, 2.5, -0.8), (2.8, 2.4, -3.4), (0.4, 3.3, 3.1)]
    for ci, (cx, cy, cz) in enumerate(clusters):
        for k in range(3):
            a = ci * 0.9 + k * 2.1
            sphere(f"Dim_Barnacle{ci}_{k}", 0.2 - k * 0.04, 0.2 - k * 0.04, 0.15, cyan_soft if k % 2 == 0 else navy_d, (cx + math.sin(a) * 0.4, cy + math.cos(a) * 0.25, cz + math.cos(a * 1.4) * 0.3), ico=True)
        sphere(f"Dim_BarnacleGlow{ci}", 0.085, 0.085, 0.08, cyan, (cx, cy + 0.18, cz + 0.28), ico=True)

    # ------------------------------------------------------------ wings (layered manta fins)
    wingL = empty("Dimenticatore_WingL", (-2.9, 2.8, -0.3), rot=(0, 0, 0.08))
    box("Dim_WingL_Leading", (3.3, 0.3, 1.1), navy_l, (-1.75, 0.32, 0.75), rot=(0.06, 0.2, 0.1), bevel=0.1, smooth=True, parent=wingL)
    box("Dim_WingL_Mid", (3.3, 0.3, 3.6), navy, (-1.85, 0.08, -0.45), rot=(0.04, 0.16, 0.2), bevel=0.12, smooth=True, parent=wingL)
    box("Dim_WingL_Outer", (3.0, 0.24, 2.7), navy_d, (-4.3, -0.18, -1.35), rot=(0.06, -0.22, 0.18), bevel=0.1, smooth=True, parent=wingL)
    box("Dim_WingL_Tip", (2.0, 0.16, 1.35), navy_l, (-6.5, -0.4, -2.3), rot=(0.1, -0.36, 0.28), bevel=0.07, smooth=True, parent=wingL)
    box("Dim_WingL_EdgeA", (3.4, 0.11, 0.16), cyan_soft, (-1.95, 0.38, 1.37), rot=(0.06, 0.2, 0.1), bevel=0.04, smooth=True, parent=wingL)
    box("Dim_WingL_EdgeB", (3.3, 0.09, 0.14), cyan_soft, (-4.55, -0.08, 0.04), rot=(0.06, -0.22, 0.18), bevel=0.04, smooth=True, parent=wingL)
    box("Dim_WingL_EdgeC", (2.2, 0.08, 0.12), cyan_soft, (-6.7, -0.34, -1.55), rot=(0.1, -0.36, 0.28), bevel=0.03, smooth=True, parent=wingL)
    for i, (fx, fz, fs, fm) in enumerate(((-3.2, -2.4, 1.9, navy_d), (-4.9, -3.4, 2.1, navy), (-6.6, -3.9, 1.8, navy_d), (-2.0, -2.5, 1.5, navy))):
        leaf(f"Dim_WingL_Fin{i}", fs, 1.1, 0.16, fm, (fx, -0.12, fz + 1.2), rot=(-PI / 2 - 0.18 + i * 0.05, 0, 0.15 * (i - 1.5)), parent=wingL)
    for i, (fx, fy, fz) in enumerate(((-2.4, 0.35, 0.4), (-3.6, 0.1, -0.9), (-5.0, -0.15, -1.6), (-6.2, -0.32, -2.6), (-1.2, 0.45, -0.1))):
        sphere(f"Dim_WingL_Spot{i}", 0.16, 0.1, 0.16, cyan if i % 2 == 0 else cyan_soft, (fx, fy + 0.12, fz), ico=True, parent=wingL)

    wingR = empty("Dimenticatore_WingR", (2.9, 2.8, -0.3), rot=(0, 0, -0.08))
    box("Dim_WingR_Leading", (3.3, 0.3, 1.1), navy_l, (1.75, 0.32, 0.75), rot=(0.06, -0.2, -0.1), bevel=0.1, smooth=True, parent=wingR)
    box("Dim_WingR_Mid", (3.3, 0.3, 3.6), navy, (1.85, 0.08, -0.45), rot=(0.04, -0.16, -0.2), bevel=0.12, smooth=True, parent=wingR)
    box("Dim_WingR_Outer", (3.0, 0.24, 2.7), navy_d, (4.3, -0.18, -1.35), rot=(0.06, 0.22, -0.18), bevel=0.1, smooth=True, parent=wingR)
    box("Dim_WingR_Tip", (2.0, 0.16, 1.35), navy_l, (6.5, -0.4, -2.3), rot=(0.1, 0.36, -0.28), bevel=0.07, smooth=True, parent=wingR)
    box("Dim_WingR_EdgeA", (3.4, 0.11, 0.16), cyan_soft, (1.95, 0.38, 1.37), rot=(0.06, -0.2, -0.1), bevel=0.04, smooth=True, parent=wingR)
    box("Dim_WingR_EdgeB", (3.3, 0.09, 0.14), cyan_soft, (4.55, -0.08, 0.04), rot=(0.06, 0.22, -0.18), bevel=0.04, smooth=True, parent=wingR)
    box("Dim_WingR_EdgeC", (2.2, 0.08, 0.12), cyan_soft, (6.7, -0.34, -1.55), rot=(0.1, 0.36, -0.28), bevel=0.03, smooth=True, parent=wingR)
    for i, (fx, fz, fs, fm) in enumerate(((3.2, -2.4, 1.9, navy_d), (4.9, -3.4, 2.1, navy), (6.6, -3.9, 1.8, navy_d), (2.0, -2.5, 1.5, navy))):
        leaf(f"Dim_WingR_Fin{i}", fs, 1.1, 0.16, fm, (fx, -0.12, fz + 1.2), rot=(-PI / 2 - 0.18 + i * 0.05, 0, -0.15 * (i - 1.5)), parent=wingR)
    for i, (fx, fy, fz) in enumerate(((2.4, 0.35, 0.4), (3.6, 0.1, -0.9), (5.0, -0.15, -1.6), (6.2, -0.32, -2.6), (1.2, 0.45, -0.1))):
        sphere(f"Dim_WingR_Spot{i}", 0.16, 0.1, 0.16, cyan if i % 2 == 0 else cyan_soft, (fx, fy + 0.12, fz), ico=True, parent=wingR)

    # ------------------------------------------------------------ tail
    tail = empty("Dimenticatore_Tail", (0, 2.3, -5.4))
    box("Dim_Tail1", (2.4, 0.8, 2.7), navy, (0, -0.1, -0.95), rot=(0.12, 0, 0), bevel=0.22, smooth=True, parent=tail)
    box("Dim_Tail2", (1.6, 0.6, 2.5), navy_l, (0, -0.68, -2.8), rot=(0.28, 0, 0), bevel=0.18, smooth=True, parent=tail)
    box("Dim_Tail3", (0.9, 0.42, 2.3), navy_d, (0, -1.35, -4.5), rot=(0.45, 0, 0), bevel=0.13, smooth=True, parent=tail)
    sphere("Dim_TailGlow", 0.46, 0.42, 0.46, cyan, (0, -1.86, -5.5), ico=True, parent=tail)
    torus("Dim_TailHalo", 0.62, 0.05, cyan_soft, (0, -1.86, -5.5), rot=(PI / 2, 0, 0), major_seg=20, minor_seg=5, smooth=True, parent=tail)
    for sx in (-1, 1):
        leaf(f"Dim_TailFin{sx}", 1.7, 0.9, 0.14, navy_l, (sx * 0.25, -1.45, -5.9), rot=(0.2, 0, sx * 2.25), parent=tail)
        leaf(f"Dim_TailFinGlow{sx}", 0.85, 0.3, 0.1, cyan_soft, (sx * 0.42, -1.5, -5.6), rot=(0.2, 0, sx * 2.25), parent=tail)

    # ------------------------------------------------------------ archive shelves on the back
    shelf_defs = [(0.0, 4.82, -0.7, 0.05), (0.22, 4.66, -2.3, -0.12), (-0.15, 4.5, 0.75, 0.1)]
    palette = [ivory, rose, teal, navy_l, gold, wood_l]
    for i, (sx, sy, sz, ry) in enumerate(shelf_defs):
        # board, back and side posts
        box(f"Dim_Shelf{i}_Board", (2.7, 0.16, 1.0), wood_l, (sx, sy, sz), rot=(0, ry, 0), bevel=0.04, smooth=True)
        box(f"Dim_Shelf{i}_Back", (2.7, 1.0, 0.1), wood, (sx, sy + 0.48, sz - 0.45), rot=(0, ry, 0), bevel=0.03)
        for k, ox in enumerate((-1.28, 1.28)):
            box(f"Dim_Shelf{i}_Post{k}", (0.12, 1.15, 0.95), wood, (sx + ox * math.cos(ry), sy + 0.5, sz - ox * math.sin(ry) - 0.02), rot=(0, ry, 0), bevel=0.03)
        box(f"Dim_Shelf{i}_Top", (2.95, 0.14, 1.12), wood, (sx, sy + 1.08, sz), rot=(0, ry, 0), bevel=0.04, smooth=True)
        box(f"Dim_Shelf{i}_Mid", (2.4, 0.1, 0.86), wood_l, (sx, sy + 0.55, sz - 0.04), rot=(0, ry, 0), bevel=0.03)
        # little arched top ornament and hanging lantern
        leaf(f"Dim_Shelf{i}_Crest", 0.52, 0.5, 0.1, gold, (sx, sy + 1.15, sz - 0.2), rot=(-0.1, ry, 0))
        sphere(f"Dim_Shelf{i}_TinyLantern", 0.13, 0.16, 0.13, amber, (sx + 0.98 * math.cos(ry), sy + 0.86, sz - 0.98 * math.sin(ry)), ico=True)
        # two rows of trinkets
        for row in range(2):
            base_y = sy + 0.09 + row * 0.56
            for j, (ox, kind) in enumerate(((-0.95, 0), (-0.52, 1), (-0.08, 2), (0.4, 3), (0.85, 4))):
                m = palette[(i + row + j) % len(palette)]
                px = sx + ox * math.cos(ry)
                pz = sz - ox * math.sin(ry) + 0.04 * (row - 0.5)
                if (j + row) % 5 == 0:
                    box(f"Dim_Shelf{i}_Book{row}_{j}", (0.28, 0.34, 0.3), m, (px, base_y + 0.17, pz), rot=(0, ry + 0.15, 0), bevel=0.03, smooth=True)
                    box(f"Dim_Shelf{i}_BookSpine{row}_{j}", (0.05, 0.36, 0.32), ivory, (px - 0.13 * math.cos(ry), base_y + 0.17, pz + 0.13 * math.sin(ry)), rot=(0, ry + 0.15, 0))
                elif (j + row) % 5 == 1:
                    cyl(f"Dim_Shelf{i}_Phial{row}_{j}", 0.07, 0.11, 0.32, teal if (i + j) % 2 else rose, (px, base_y + 0.16, pz), segs=8, smooth=True)
                    cyl(f"Dim_Shelf{i}_PhialNeck{row}_{j}", 0.035, 0.055, 0.1, teal if (i + j) % 2 else rose, (px, base_y + 0.37, pz), segs=7, smooth=True)
                    sphere(f"Dim_Shelf{i}_PhialCork{row}_{j}", 0.04, 0.03, 0.04, gold, (px, base_y + 0.45, pz), ico=True)
                elif (j + row) % 5 == 2:
                    sphere(f"Dim_Shelf{i}_Globe{row}_{j}", 0.17, 0.17, 0.17, m, (px, base_y + 0.17, pz), segs=12, rings=8, smooth=True)
                    torus(f"Dim_Shelf{i}_GlobeRing{row}_{j}", 0.22, 0.02, gold, (px, base_y + 0.17, pz), rot=(1.0, 0.3, 0.3), major_seg=16, minor_seg=4, smooth=True)
                elif (j + row) % 5 == 3:
                    star(f"Dim_Shelf{i}_Star{row}_{j}", 5, 0.17, 0.075, 0.07, gold if (i + j) % 2 else amber, (px, base_y + 0.2, pz + 0.05), rot=(0, ry, 0.2))
                    box(f"Dim_Shelf{i}_StarStand{row}_{j}", (0.16, 0.06, 0.16), wood, (px, base_y + 0.03, pz), rot=(0, ry, 0))
                else:
                    box(f"Dim_Shelf{i}_Chest{row}_{j}", (0.34, 0.26, 0.28), m, (px, base_y + 0.13, pz), rot=(0, ry - 0.2, 0), bevel=0.04, smooth=True)
                    sphere(f"Dim_Shelf{i}_ChestLock{row}_{j}", 0.045, 0.05, 0.03, gold, (px + 0.05, base_y + 0.15, pz + 0.15), ico=True)
    # little ladder leaning near the shelves
    for k, sx in enumerate((-0.25, 0.25)):
        box(f"Dim_LadderRail{k}", (0.075, 1.55, 0.08), wood_l, (-1.2 + sx, 4.66, -0.5), rot=(0.26, 0, 0.16), bevel=0.02, smooth=True)
    for k in range(5):
        box(f"Dim_LadderStep{k}", (0.56, 0.06, 0.07), wood, (-1.2 - (k - 2) * 0.045, 4.05 + k * 0.25, -0.52 + (k - 2) * 0.06), rot=(0.26, 0, 0.16), bevel=0.018)
    # tiny flags / pennants along the top shelf
    for k, (fx, fz, fc) in enumerate(((0.75, -0.7, teal), (0.98, -2.3, rose), (-0.62, 0.75, gold))):
        cyl(f"Dim_FlagPole{k}", 0.022, 0.026, 0.62, gold, (fx, 6.14, fz), segs=5, smooth=True)
        box(f"Dim_Flag{k}", (0.34, 0.2, 0.03), fc, (fx + 0.17, 6.33, fz), rot=(0, 0.1, -0.12), bevel=0.02)

    # ---- polish pass: baleen rows, glowing constellations along the back, pectoral fins, eye detail, tail accents
    for i in range(8):
        t_ = -0.9 + i * 0.257
        tx_ = t_ * 1.4
        tz_ = 2.84 - t_ * t_ * 0.45
        cone(f"Dim_BaleenTop{i}", 0.062, 0.2 - abs(t_) * 0.04, ivory, (tx_, 2.2, tz_), rot=(PI, 0, 0), segs=5, smooth=True)
    for i in range(7):
        t_ = -0.85 + i * 0.283
        tx_ = t_ * 1.22
        tz_ = 2.78 - t_ * t_ * 0.38
        cone(f"Dim_BaleenBottom{i}", 0.058, 0.17 - abs(t_) * 0.03, ivory, (tx_, 2.28, tz_), segs=5, smooth=True)
    sphere("Dim_ThroatGlow", 1.15, 0.42, 0.42, cyan_soft, (0, 2.02, 2.28), segs=14, rings=8, smooth=True)
    const_back = [(-1.6, 4.02, 0.62), (-0.4, 4.5, -1.18), (0.9, 4.35, -1.78), (2.3, 3.8, -1.58), (2.6, 3.16, -2.98), (-1.4, 3.45, -3.18)]
    for i in range(len(const_back) - 1):
        rod(f"Dim_ConstBack{i}", const_back[i], const_back[i + 1], 0.06, cyan_soft)
    for i, (sx_, sy_, sz_) in enumerate(const_back):
        sphere(f"Dim_ConstBackStar{i}", 0.12, 0.1, 0.12, cyan if i % 2 == 0 else cyan_soft, (sx_, sy_ + 0.04, sz_), ico=True)
    const_flank = [(-2.5, 3.35, 1.65), (-3.02, 2.95, 0.25), (-2.88, 2.68, -1.3), (-2.4, 2.5, -2.75)]
    for i in range(len(const_flank) - 1):
        rod(f"Dim_ConstFlank{i}", const_flank[i], const_flank[i + 1], 0.055, cyan_soft)
    for i, (sx_, sy_, sz_) in enumerate(const_flank):
        sphere(f"Dim_ConstFlankStar{i}", 0.11, 0.1, 0.11, cyan_soft, (sx_, sy_, sz_), ico=True)
    for k, (px_, py_, pz_) in enumerate(((2.9, 3.7, 1.2), (2.65, 2.2, -1.6), (-2.45, 3.85, -2.2), (1.4, 1.15, 2.05), (-1.25, 1.2, 2.02), (0.35, 4.36, 1.5))):
        sphere(f"Dim_ExtraSpot{k}", 0.1, 0.1, 0.08, cyan if k % 2 == 0 else cyan_soft, (px_, py_, pz_), ico=True)
    for k, (mx_, my_, mz_) in enumerate(((0.86, 3.72, 2.98), (1.58, 3.66, 2.97), (1.24, 3.35, 3.02))):
        sphere(f"Dim_EyeSparkle{k}", 0.05, 0.05, 0.035, ivory, (mx_, my_, mz_), ico=True)
    box("Dim_EyeBrowRidge", (1.05, 0.16, 0.26), navy_d, (1.25, 4.22, 2.5), rot=(0.12, 0, 0.03), bevel=0.05, smooth=True)
    box("Dim_EyeLowerLid", (0.94, 0.11, 0.2), dark, (1.25, 3.06, 2.66), rot=(-0.1, 0, -0.02), bevel=0.04, smooth=True)
    for sx in (-1, 1):
        leaf(f"Dim_PectoralFin{sx}", 1.65, 0.66, 0.16, navy_d, (sx * 2.72, 1.52, 1.3), rot=(0.32, 0, sx * -1.72), parent=None)
        leaf(f"Dim_PectoralEdge{sx}", 1.25, 0.2, 0.09, cyan_soft, (sx * 3.1, 1.34, 1.52), rot=(0.3, 0, sx * -1.72))
        for k in range(2):
            leaf(f"Dim_Whisker{sx}_{k}", 0.85 - k * 0.18, 0.12, 0.05, navy_d, (sx * 2.05, 1.48 + k * 0.2, 2.55), rot=(0.3 - k * 0.2, 0, sx * -1.95 + k * 0.15))
            sphere(f"Dim_WhiskerTip{sx}_{k}", 0.07, 0.05, 0.07, cyan_soft, (sx * (2.9 + k * 0.1), 1.18 + k * 0.25, 2.72), ico=True)
    leaf("Dim_DorsalFinFront", 0.86, 0.46, 0.15, navy_d, (0, 4.15, 1.5), rot=(-0.5, 0, 0))
    sphere("Dim_DorsalFinGlow", 0.12, 0.12, 0.1, cyan, (0, 4.74, 1.24), ico=True)
    leaf("Dim_DorsalFinRear", 0.92, 0.42, 0.14, navy_d, (0, 3.32, -4.35), rot=(-0.55, 0, 0))
    sphere("Dim_DorsalFinGlowB", 0.1, 0.1, 0.08, cyan_soft, (0, 3.88, -4.6), ico=True)
    for sx in (-1, 1):
        leaf(f"Dim_TailMembrane{sx}", 1.5, 0.72, 0.12, navy, (sx * 0.28, -1.42, -5.05), rot=(0.22, 0, sx * 2.05), parent=tail)
        sphere(f"Dim_TailSpot{sx}", 0.12, 0.12, 0.09, cyan_soft, (sx * 0.45, -1.22, -4.35), ico=True, parent=tail)
    sphere("Dim_TailSpotMid", 0.13, 0.13, 0.1, cyan, (0, -0.86, -3.15), ico=True, parent=tail)


    # ---- sculpt pass: one living body, wings and tail as continuous membranes
    for o in find(r"^Dim_Eye"):
        o.location.y -= 0.5  # the lantern eye used to sit half inside the head
    fuse("Dim_BodySculpt", r"^Dim_(Body|Head|CephalicFin-?1|PectoralFin-?1|EyeSocketBump)$", voxel=0.13, smooth=5, tris=8000,
         tints=[(r"CephalicFin", "#101a3e", 1.0), (r"PectoralFin", "#101a3e", 1.0)], material=navy_l)
    for side in ("L", "R"):
        fuse(f"Dim_Wing{side}_Sculpt", rf"^Dim_Wing{side}_(Leading|Mid|Outer|Tip|Fin\d)$", voxel=0.1, smooth=6, tris=5200,
             tints=[(r"_Tip$", "#101a3e", 1.3), (r"_Fin\d$", "#101a3e", 0.9)], material=navy_l)
    fuse("Dim_TailSculpt", r"^Dim_Tail(1|2|3|Fin-?1|Membrane-?1)$", voxel=0.09, smooth=5, tris=4200, tints=[(r"Tail3$|Fin", "#101a3e", 1.1)], material=navy_l)

    export_glb("dimenticatore.glb", OUT)


def build_ippogrifo():
    reset(tol=0.0014)
    cream = mat("ippo_cream", "#e8cfa3", rough=0.78)
    cream_l = mat("ippo_creaml", "#f5e7ca", rough=0.76)
    cream_d = mat("ippo_creamd", "#cdb083", rough=0.8)
    copper = mat("ippo_copper", "#bd7040", rough=0.4, metal=0.58)
    teal = mat("ippo_teal", "#1f676b", rough=0.72)
    teal_d = mat("ippo_teald", "#154a4f", rough=0.76)
    gold = mat("ippo_gold", "#e0ab46", rough=0.32, metal=0.66)
    bright = mat("ippo_bright", "#ffe09a", emit="#ffe09a", emit_strength=1.3)
    dark = mat("ippo_dark", "#2a2430", rough=0.8)
    verm = mat("ippo_verm", "#cf4130", rough=0.72, emit="#cf4130", emit_strength=0.25)
    amber = mat("ippo_amber", "#ffcf7a", emit="#ffcf7a", emit_strength=1.9)
    iron = mat("ippo_iron", "#4c5262", rough=0.48, metal=0.5)
    leather = mat("ippo_leather", "#5a3a27", rough=0.82)
    white = mat("ippo_white", "#fbf6ec", rough=0.55)

    # ------------------------------------------------------------ body
    sphere("Ippogrifo_Body", 0.48, 0.43, 0.93, cream, (0, 1.2, 0), segs=16, rings=12, smooth=True)
    sphere("Ippogrifo_Chest", 0.42, 0.4, 0.42, cream_l, (0, 1.24, 0.56), segs=14, rings=10, smooth=True)
    sphere("Ippogrifo_Rump", 0.42, 0.4, 0.4, cream, (0, 1.22, -0.56), segs=14, rings=10, smooth=True)
    sphere("Ippogrifo_Belly", 0.36, 0.28, 0.68, cream_l, (0, 1.02, 0), segs=14, rings=8, smooth=True)
    # patchwork metal plates
    box("Ippogrifo_PatchChest", (0.3, 0.25, 0.06), copper, (0.17, 1.38, 0.9), rot=(0.15, 0.35, 0.22), bevel=0.025, smooth=True)
    for k in range(3):
        sphere(f"Ippogrifo_PatchRivet{k}", 0.03, 0.03, 0.02, gold, (0.11 + k * 0.055, 1.32 + k * 0.045, 0.935), ico=True)
    box("Ippogrifo_PatchFlank", (0.34, 0.22, 0.05), copper, (-0.4, 1.14, -0.18), rot=(0.05, 0.15, 0.1), bevel=0.025, smooth=True)
    box("Ippogrifo_PatchRump", (0.28, 0.2, 0.05), copper, (0.27, 1.35, -0.66), rot=(-0.2, -0.5, 0.15), bevel=0.025, smooth=True)

    # ------------------------------------------------------------ saddle & harness
    box("Ippogrifo_SaddleBlanket", (0.68, 0.1, 0.64), teal, (0, 1.61, -0.05), bevel=0.04, smooth=True)
    box("Ippogrifo_SaddleBlanketTrim", (0.72, 0.055, 0.68), gold, (0, 1.55, -0.05), bevel=0.02)
    box("Ippogrifo_SaddleSeat", (0.5, 0.12, 0.5), leather, (0, 1.68, -0.05), bevel=0.045, smooth=True)
    box("Ippogrifo_SaddleCantle", (0.46, 0.22, 0.1), leather, (0, 1.77, -0.32), rot=(-0.25, 0, 0), bevel=0.04, smooth=True)
    box("Ippogrifo_SaddlePommel", (0.36, 0.17, 0.1), leather, (0, 1.77, 0.22), rot=(0.3, 0, 0), bevel=0.04, smooth=True)
    cyl("Ippogrifo_Bedroll", 0.095, 0.095, 0.58, cream_l, (0, 1.79, -0.42), rot=(0, 0, PI / 2), segs=12, smooth=True)
    for sx in (-1, 1):
        torus(f"Ippogrifo_BedrollStrap{sx}", 0.1, 0.02, leather, (sx * 0.18, 1.79, -0.42), rot=(0, 0, PI / 2), major_seg=14, minor_seg=5, smooth=True)
    torus("Ippogrifo_Girth", 0.445, 0.032, leather, (0, 1.3, -0.05), rot=(PI / 2, 0, 0), major_seg=26, minor_seg=6, smooth=True)
    star("Ippogrifo_SaddleStar", 5, 0.085, 0.035, 0.03, bright, (0, 1.65, 0.27), rot=(1.35, 0, 0))
    box("Ippogrifo_TasselCord", (0.04, 0.22, 0.04), verm, (0.36, 1.42, -0.32), rot=(0, 0, 0.15))
    cone("Ippogrifo_Tassel", 0.06, 0.2, verm, (0.38, 1.28, -0.32), rot=(PI, 0, 0.15), segs=7, smooth=True)
    sphere("Ippogrifo_TasselBead", 0.045, 0.045, 0.045, gold, (0.375, 1.38, -0.32), ico=True)

    # ------------------------------------------------------------ legs
    for i, sx in enumerate((-1, 1)):
        x = sx * 0.27
        # front leg (griffin talons)
        sphere(f"Ippogrifo_FrontShoulder{sx}", 0.14, 0.17, 0.19, cream, (x, 1.17, 0.5), segs=12, rings=8, smooth=True)
        cyl(f"Ippogrifo_FrontUpper{sx}", 0.08, 0.07, 0.42, cream, (x, 0.94, 0.52), rot=(0.08, 0, 0), segs=10, smooth=True)
        sphere(f"Ippogrifo_FrontKnee{sx}", 0.08, 0.08, 0.085, gold, (x, 0.71, 0.55), segs=10, rings=8, smooth=True)
        cyl(f"Ippogrifo_FrontCannon{sx}", 0.056, 0.062, 0.36, cream_l, (x, 0.52, 0.52), rot=(-0.03, 0, 0), segs=10, smooth=True)
        torus(f"Ippogrifo_FrontFetlock{sx}", 0.068, 0.022, verm, (x, 0.37, 0.5), major_seg=12, minor_seg=5, smooth=True)
        for k, (ox, ry) in enumerate(((-0.075, -0.35), (0, 0), (0.075, 0.35))):
            cone(f"Ippogrifo_Talon{sx}_{k}", 0.05, 0.2, gold, (x + ox, 0.27, 0.6), rot=(1.25, ry, 0), segs=7, smooth=True)
        cone(f"Ippogrifo_Spur{sx}", 0.04, 0.14, dark, (x, 0.3, 0.42), rot=(-1.2, 0, 0), segs=6, smooth=True)
        # hind leg (horse)
        sphere(f"Ippogrifo_HindHaunch{sx}", 0.15, 0.22, 0.26, cream, (x + sx * 0.02, 1.08, -0.56), segs=12, rings=10, smooth=True)
        cyl(f"Ippogrifo_HindGaskin{sx}", 0.085, 0.07, 0.38, cream, (x, 0.83, -0.62), rot=(-0.12, 0, 0), segs=10, smooth=True)
        sphere(f"Ippogrifo_HindHock{sx}", 0.075, 0.085, 0.085, gold, (x, 0.63, -0.66), segs=10, rings=8, smooth=True)
        cyl(f"Ippogrifo_HindCannon{sx}", 0.056, 0.062, 0.36, cream_l, (x, 0.46, -0.6), rot=(0.1, 0, 0), segs=10, smooth=True)
        box(f"Ippogrifo_Hoof{sx}", (0.17, 0.14, 0.21), iron, (x, 0.26, -0.55), bevel=0.045, smooth=True)
        torus(f"Ippogrifo_HoofBand{sx}", 0.074, 0.022, gold, (x, 0.34, -0.57), major_seg=12, minor_seg=5, smooth=True)
    # feather tufts on fetlocks
    for i, (fx, fy, fz, fa) in enumerate(((-0.27, 0.42, 0.44, 2.6), (0.27, 0.42, 0.44, -2.6), (-0.27, 0.36, -0.7, 2.8), (0.27, 0.36, -0.7, -2.8))):
        leaf(f"Ippogrifo_FetlockTuft{i}", 0.26, 0.11, 0.04, cream_l, (fx, fy, fz), rot=(0.4, 0, fa + PI))

    # ------------------------------------------------------------ neck & head
    neck = empty("Ippogrifo_Neck", (0, 1.48, 0.62), rot=(0.12, 0, 0))
    sphere("Ippogrifo_NeckBase", 0.27, 0.26, 0.3, cream, (0, 0.05, -0.02), segs=14, rings=10, smooth=True, parent=neck)
    cyl("Ippogrifo_NeckMid", 0.16, 0.24, 0.42, cream, (0, 0.22, 0.03), rot=(-0.08, 0, 0), segs=12, smooth=True, parent=neck)
    cyl("Ippogrifo_NeckUpper", 0.135, 0.165, 0.34, cream_l, (0, 0.5, 0.07), rot=(-0.22, 0, 0), segs=12, smooth=True, parent=neck)
    for i in range(3):
        leaf(f"Ippogrifo_Ruff{i}", 0.34, 0.2, 0.05, cream_l if i != 1 else teal, (0, 0.02 + i * 0.07, -0.12 - i * 0.05), rot=(-1.9 - i * 0.25, 0, (i - 1) * 0.4), parent=neck)
    # flowing mane feathers
    mane_cols = [verm, teal, gold, verm, teal, cream_l]
    for i in range(6):
        ax = (i - 2.5) * 0.035
        leaf(f"Ippogrifo_Mane{i}", 0.34 + (i % 2) * 0.06, 0.12, 0.045, mane_cols[i], (ax, 0.7 - i * 0.1, -0.08 - i * 0.01), rot=(-0.95 - i * 0.04, 0, (i - 2.5) * 0.1), parent=neck)
    sphere("Ippogrifo_Head", 0.235, 0.245, 0.285, cream_l, (0, 0.8, 0.24), segs=16, rings=12, smooth=True, parent=neck)
    sphere("Ippogrifo_Cheek", 0.17, 0.17, 0.2, cream, (0.0, 0.73, 0.33), segs=12, rings=8, smooth=True, parent=neck)
    # eagle beak: upper and lower mandibles
    cone("Ippogrifo_Beak", 0.145, 0.46, gold, (0, 0.755, 0.62), rot=(PI / 2 + 0.16, 0, 0), segs=9, smooth=True, parent=neck)
    sphere("Ippogrifo_BeakHook", 0.07, 0.095, 0.078, gold, (0, 0.7, 0.84), rot=(0.3, 0, 0), smooth=True, parent=neck)
    sphere("Ippogrifo_BeakTip", 0.04, 0.052, 0.045, dark, (0, 0.655, 0.875), rot=(0.4, 0, 0), smooth=True, parent=neck)
    cone("Ippogrifo_LowerBeak", 0.095, 0.32, copper, (0, 0.665, 0.58), rot=(PI / 2 + 0.38, 0, 0), segs=8, smooth=True, parent=neck)
    for sx in (-1, 1):
        sphere(f"Ippogrifo_EyeWhite{sx}", 0.062, 0.068, 0.045, white, (sx * 0.135, 0.86, 0.385), smooth=True, parent=neck)
        sphere(f"Ippogrifo_Pupil{sx}", 0.036, 0.042, 0.026, dark, (sx * 0.135, 0.86, 0.418), smooth=True, parent=neck)
        sphere(f"Ippogrifo_EyeGlint{sx}", 0.014, 0.014, 0.012, white, (sx * 0.122, 0.878, 0.44), parent=neck)
        box(f"Ippogrifo_BrowFeather{sx}", (0.13, 0.035, 0.05), verm, (sx * 0.133, 0.935, 0.34), rot=(-0.2, 0, sx * 0.35), bevel=0.012, smooth=True, parent=neck)
        leaf(f"Ippogrifo_Ear{sx}", 0.28, 0.11, 0.045, cream, (sx * 0.125, 1.0, 0.05), rot=(-0.32, 0, sx * -0.28), parent=neck)
        sphere(f"Ippogrifo_Nostril{sx}", 0.026, 0.018, 0.02, dark, (sx * 0.06, 0.79, 0.72), rot=(0.2, 0, 0), parent=neck)
    # crest & forehead plume
    for i, (fx, fy, fz, frx) in enumerate(((0, 1.02, 0.12, -0.5), (0.05, 0.99, 0.06, -0.68), (-0.05, 0.99, 0.06, -0.68), (0, 1.0, 0.0, -0.85))):
        leaf(f"Ippogrifo_Crest{i}", 0.32, 0.13, 0.045, verm if i % 2 == 0 else gold, (fx, fy, fz), rot=(frx, 0, fx * 3), parent=neck)
    # bridle & reins
    torus("Ippogrifo_Bridle", 0.17, 0.025, leather, (0, 0.72, 0.42), rot=(PI / 2 - 0.25, 0, 0), major_seg=18, minor_seg=5, smooth=True, parent=neck)
    torus("Ippogrifo_ChestCollar", 0.39, 0.035, leather, (0, 1.27, 0, ), rot=(PI / 2 - 0.35, 0, 0), major_seg=22, minor_seg=5, smooth=True)
    sphere("Ippogrifo_CollarBell", 0.07, 0.08, 0.07, amber, (0, 1.08, 0.97), ico=True)

    # ------------------------------------------------------------ tail
    tail = empty("Ippogrifo_Tail", (0, 1.24, -0.92), rot=(0.5, 0, 0))
    tail_cols = [verm, teal, cream_l, gold, cream, teal_d]
    for i in range(6):
        ang = (i - 2.5) * 0.16
        leaf(
            f"Ippogrifo_TailFeather{i}",
            1.02 - abs(i - 2.5) * 0.1,
            0.17,
            0.045,
            tail_cols[i],
            (math.sin(ang) * 0.1, 0, 0),
            rot=(-PI / 2 - 0.04, 0, ang),
            parent=tail,
        )
    for i in range(3):
        ang = (i - 1) * 0.22
        leaf(f"Ippogrifo_TailTip{i}", 0.3, 0.1, 0.04, bright if i == 1 else teal, (math.sin(ang) * 0.42, -0.03, -0.82), rot=(-PI / 2 - 0.06, 0, ang), parent=tail)

    # ------------------------------------------------------------ layered feather wings
    def wing(side: str, sx: int, pivot_loc, pivot_rot):
        w = empty(f"Ippogrifo_Wing{side}", pivot_loc, rot=pivot_rot)
        # rear primaries fan (long feathers sweeping outward & back)
        primary_angles = [0.86, 1.04, 1.21, 1.38, 1.54]
        primary_lengths = [2.02, 2.22, 2.3, 2.12, 1.82]
        for i in range(5):
            t = i / 4
            ang = -primary_angles[i] * sx
            col = [cream_l, cream_l, cream, cream, teal][i] if side == "R" else [cream_l, cream_l, cream, copper, verm][i]
            leaf(
                f"Ippogrifo_Wing{side}_Primary{i}",
                primary_lengths[i],
                0.32 - abs(t - 0.5) * 0.08,
                0.05,
                col,
                (sx * (0.07 + i * 0.035), 0.1 + i * 0.035, -0.03 - i * 0.055),
                rot=(-0.26 - i * 0.045, 0, ang),
                parent=w,
            )
            # pale quill highlight near each primary base
            leaf(
                f"Ippogrifo_Wing{side}_Quill{i}",
                0.62,
                0.085,
                0.056,
                bright if i % 2 == 0 else cream_l,
                (sx * (0.06 + i * 0.03), 0.1 + i * 0.03, -0.025 - i * 0.045),
                rot=(-0.24 - i * 0.04, 0, ang),
                parent=w,
            )
        # secondary row (shorter, forward)
        secondary_angles = [0.72, 0.94, 1.15, 1.34, 1.52]
        for i in range(5):
            ang = -secondary_angles[i] * sx
            col = cream_l if i % 2 == 0 else cream
            leaf(
                f"Ippogrifo_Wing{side}_Secondary{i}",
                1.38 - i * 0.05,
                0.28,
                0.045,
                col,
                (sx * (0.1 + i * 0.04), 0.04 + i * 0.04, 0.08 - i * 0.03),
                rot=(-0.12 - i * 0.03, 0, ang),
                parent=w,
            )
        # coverts row
        for i in range(4):
            ang = (0.8 + i * 0.2) * -sx
            leaf(
                f"Ippogrifo_Wing{side}_Covert{i}",
                0.8,
                0.24,
                0.05,
                copper if side == "L" and i % 2 == 0 else (teal if i % 2 == 1 else cream_l),
                (sx * (0.15 + i * 0.06), 0.0 + i * 0.06, 0.17),
                rot=(-0.06, 0, ang),
                parent=w,
            )
        # tertial row hugging the flank
        for i in range(4):
            ang = (0.88 + i * 0.21) * -sx
            leaf(
                f"Ippogrifo_Wing{side}_Tertial{i}",
                1.08 - i * 0.05,
                0.27,
                0.048,
                copper if (side == "L" and i % 2 == 0) else (teal if i % 3 == 0 else cream),
                (sx * (0.05 + i * 0.02), -0.1 + i * 0.035, 0.2),
                rot=(-0.03, 0, ang),
                parent=w,
            )
        sphere(f"Ippogrifo_Wing{side}_ShoulderJewel", 0.07, 0.07, 0.05, bright, (sx * 0.14, 0.2, 0.24), ico=True, parent=w)
        # leading edge: gilded bone carrying the feathers
        tube(f"Ippogrifo_Wing{side}_LeadingBone", [(sx * 0.02, 0.06, 0.13), (sx * 0.34, 0.36, 0.16), (sx * 0.78, 0.62, 0.06), (sx * 1.25, 0.8, -0.12)],
             [0.075, 0.062, 0.042, 0.012], gold, parent=w)
        sphere(f"Ippogrifo_Wing{side}_ShoulderCap", 0.14, 0.12, 0.2, copper if side == "L" else gold, (sx * 0.08, 0.14, 0.12), segs=12, rings=8, smooth=True, parent=w)
        return w

    wing("L", -1, (-0.32, 1.42, 0.02), (0, 0.15, 0.25))
    wing("R", 1, (0.32, 1.42, 0.02), (0, -0.15, -0.25))

    # ------------------------------------------------------------ chest lantern
    torus("Ippogrifo_LanternRing", 0.1, 0.026, gold, (0, 0.96, 1.0), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=6, smooth=True)
    cone("Ippogrifo_LanternCap", 0.105, 0.09, gold, (0, 0.9, 1.0), segs=8, smooth=True)
    sphere("Ippogrifo_LanternCore", 0.09, 0.105, 0.09, amber, (0, 0.8, 1.0), segs=12, rings=8, smooth=True)
    torus("Ippogrifo_LanternCage", 0.105, 0.018, gold, (0, 0.8, 1.0), major_seg=14, minor_seg=5, smooth=True)
    sphere("Ippogrifo_LanternDrop", 0.04, 0.055, 0.04, gold, (0, 0.695, 1.0), ico=True)

    # ---- polish pass: saddlebags and stirrups, bridle cheek straps, lantern finial, extra feathers, leg bands, patches
    for sx in (-1, 1):
        box(f"Ippogrifo_SaddleBag{sx}", (0.18, 0.42, 0.46), leather, (sx * 0.47, 1.36, -0.16), rot=(0, 0, sx * 0.08), bevel=0.055, smooth=True)
        box(f"Ippogrifo_SaddleBagFlap{sx}", (0.2, 0.17, 0.48), leather, (sx * 0.48, 1.55, -0.16), rot=(0, 0, sx * 0.08), bevel=0.045, smooth=True)
        sphere(f"Ippogrifo_SaddleBagBuckle{sx}", 0.05, 0.05, 0.035, bright, (sx * 0.575, 1.47, -0.05), ico=True)
        box(f"Ippogrifo_StirrupStrap{sx}", (0.045, 0.58, 0.035), leather, (sx * 0.4, 1.3, 0.02), rot=(0, 0, sx * 0.05))
        torus(f"Ippogrifo_Stirrup{sx}", 0.115, 0.028, gold, (sx * 0.42, 1.0, 0.02), rot=(PI / 2, 0, 0), major_seg=16, minor_seg=5, smooth=True)
        sphere(f"Ippogrifo_BagStar{sx}", 0.045, 0.045, 0.025, gold, (sx * 0.565, 1.38, -0.2), ico=True)
        box(f"Ippogrifo_CheekStrap{sx}", (0.035, 0.42, 0.045), leather, (sx * 0.165, 0.79, 0.42), rot=(0.15, 0, 0), parent=neck)
        sphere(f"Ippogrifo_CheekBuckle{sx}", 0.04, 0.04, 0.03, gold, (sx * 0.175, 0.84, 0.52), ico=True, parent=neck)
        leaf(f"Ippogrifo_BrowFeatherB{sx}", 0.22, 0.085, 0.035, verm, (sx * 0.125, 0.96, 0.28), rot=(-0.3, 0, sx * 0.42), parent=neck)
        leaf(f"Ippogrifo_CheekTuft{sx}", 0.26, 0.1, 0.04, cream_l, (sx * 0.16, 0.72, 0.14), rot=(-0.4, 0, sx * 0.85), parent=neck)
        leaf(f"Ippogrifo_KneeFeather{sx}", 0.3, 0.12, 0.045, cream_l, (sx * 0.27, 0.62, 0.49), rot=(0.85, 0, sx * 0.15))
        leaf(f"Ippogrifo_HindFeather{sx}", 0.28, 0.11, 0.045, cream_l, (sx * 0.27, 0.55, -0.7), rot=(-0.8, 0, sx * 0.15))
        torus(f"Ippogrifo_FrontGoldBand{sx}", 0.073, 0.022, gold, (sx * 0.27, 0.45, 0.52), major_seg=12, minor_seg=5, smooth=True)
        torus(f"Ippogrifo_HindGoldBand{sx}", 0.073, 0.022, gold, (sx * 0.27, 0.39, -0.6), major_seg=12, minor_seg=5, smooth=True)
        sphere(f"Ippogrifo_CollarCharm{sx}", 0.055, 0.06, 0.055, teal if sx > 0 else verm, (sx * 0.22, 1.14, 0.88), ico=True)
        box(f"Ippogrifo_PatchStitchA{sx}", (0.03, 0.12, 0.035), leather, (0.17 + sx * 0.06, 1.38, 0.92), rot=(0.15, 0.35, 0.7))
        sphere(f"Ippogrifo_TasselBeadB{sx}", 0.04, 0.04, 0.04, teal, (sx * 0.34, 1.42, -0.36), ico=True)
        cone(f"Ippogrifo_TasselB{sx}", 0.05, 0.16, teal_d, (sx * 0.35, 1.31, -0.36), rot=(PI, 0, 0), segs=6, smooth=True)
        leaf(f"Ippogrifo_TailExtra{sx}", 0.92, 0.16, 0.045, bright if sx > 0 else teal_d, (math.sin(sx * 0.45) * 0.12, -0.02, -0.95), rot=(-PI / 2 - 0.05, 0, sx * 0.45), parent=tail)
        sphere(f"Ippogrifo_TailBead{sx}", 0.045, 0.045, 0.045, gold, (sx * 0.28, -0.02, -1.24), ico=True, parent=tail)
    star("Ippogrifo_BrowStar", 4, 0.075, 0.03, 0.035, bright, (0, 0.94, 0.36), parent=neck)
    sphere("Ippogrifo_LanternFinialStar", 0.05, 0.055, 0.04, bright, (0, 1.05, 1.0), ico=True)
    torus("Ippogrifo_LanternTopRing", 0.06, 0.018, gold, (0, 1.0, 1.0), rot=(PI / 2, 0, 0), major_seg=12, minor_seg=5, smooth=True)
    sphere("Ippogrifo_BlanketStarSideL", 0.06, 0.06, 0.03, gold, (-0.355, 1.52, -0.05), ico=True)
    sphere("Ippogrifo_BlanketStarSideR", 0.06, 0.06, 0.03, gold, (0.355, 1.52, -0.05), ico=True)
    sphere("Ippogrifo_EyeGlintB", 0.012, 0.012, 0.01, white, (-0.122, 0.878, 0.44), parent=neck)


    # ---- sculpt pass: continuous horse-and-eagle anatomy, a real hooked beak
    for sx in (-1, 1):
        for part, x, y, z in (("EyeWhite", 0.178, 0.875, 0.392), ("Pupil", 0.196, 0.875, 0.426), ("EyeGlint", 0.184, 0.895, 0.448), ("BrowFeather", 0.178, 0.95, 0.36)):
            for o in find(rf"^Ippogrifo_{part}{sx}$"):
                o.location = G(sx * x, y, z)
    drop(r"^Ippogrifo_(EyeGlintB|CheekStrap-?1|CheekBuckle-?1|Beak|BeakHook|BeakTip|LowerBeak|Nostril-?1)$")
    fuse("Ippogrifo_BodySculpt", r"^Ippogrifo_(Body|Chest|Rump|Belly|FrontShoulder-?1|FrontUpper-?1|FrontCannon-?1|HindHaunch-?1|HindGaskin-?1|HindCannon-?1)$",
         voxel=0.02, smooth=6, tris=9000, tints=[(r"Rump|Gaskin", "#cdb083", 1.1), (r"Cannon", "#b8986a", 1.3)], material=cream_l)
    fuse("Ippogrifo_NeckSculpt", r"^Ippogrifo_(NeckBase|NeckMid|NeckUpper|Head|Cheek)$", voxel=0.015, smooth=5, tris=5200, material=cream_l)
    tube("Ippogrifo_Beak", [(0, 0.79, 0.4), (0, 0.815, 0.54), (0, 0.775, 0.66), (0, 0.67, 0.72), (0, 0.585, 0.7)], [0.13, 0.115, 0.082, 0.04, 0.006], gold, parent=neck, ring=14)
    tube("Ippogrifo_LowerBeak", [(0, 0.69, 0.42), (0, 0.675, 0.55), (0, 0.67, 0.63)], [0.085, 0.06, 0.012], copper, parent=neck, ring=12)
    for sx in (-1, 1):
        sphere(f"Ippogrifo_Nostril{sx}", 0.016, 0.012, 0.022, dark, (sx * 0.082, 0.83, 0.585), parent=neck)

    export_glb("ippogrifo.glb", OUT)


def build_cavallo_cometa():
    reset(tol=0.0014)
    coal = mat("com_coal", "#2c2434", rough=0.62)
    coal_l = mat("com_coall", "#453a52", rough=0.6)
    coal_d = mat("com_coald", "#1b1723", rough=0.7)
    ember = mat("com_ember", "#ff8a2a", emit="#ff8a2a", emit_strength=1.9)
    yellow = mat("com_yellow", "#ffd56b", emit="#ffd56b", emit_strength=2.0)
    orange = mat("com_orange", "#ff6a2a", emit="#ff6a2a", emit_strength=1.8)
    gold = mat("com_gold", "#e0ab46", rough=0.33, metal=0.66)
    bright = mat("com_bright", "#ffe6a8", emit="#ffe6a8", emit_strength=1.8)
    iron = mat("com_iron", "#1f1a28", rough=0.55, metal=0.5)
    leather = mat("com_leather", "#3c2a22", rough=0.8)
    white = mat("com_white", "#fff2cf", emit="#fff2cf", emit_strength=1.2)

    # ------------------------------------------------------------ body
    sphere("Cometa_Body", 0.42, 0.46, 1.08, coal, (0, 1.4, 0), segs=16, rings=12, smooth=True)
    sphere("Cometa_Chest", 0.4, 0.43, 0.44, coal_l, (0, 1.42, 0.62), segs=14, rings=10, smooth=True)
    sphere("Cometa_Rump", 0.4, 0.42, 0.42, coal, (0, 1.42, -0.62), segs=14, rings=10, smooth=True)
    # barding
    box("Cometa_BardingChest", (0.62, 0.5, 0.1), gold, (0, 1.42, 0.88), rot=(0.2, 0, 0), bevel=0.05, smooth=True)
    star("Cometa_BardingSun", 8, 0.12, 0.05, 0.035, ember, (0, 1.44, 0.955), rot=(0.2, 0, 0))
    box("Cometa_BardingFlankL", (0.07, 0.46, 0.72), iron, (-0.42, 1.42, -0.05), bevel=0.04, smooth=True)
    box("Cometa_BardingFlankR", (0.07, 0.46, 0.72), iron, (0.42, 1.42, -0.05), bevel=0.04, smooth=True)
    for sx in (-1, 1):
        box(f"Cometa_BardingTrim{sx}", (0.075, 0.06, 0.76), gold, (sx * 0.42, 1.63, -0.05), bevel=0.02)
        box(f"Cometa_BardingTrimLow{sx}", (0.075, 0.06, 0.76), gold, (sx * 0.42, 1.21, -0.05), bevel=0.02)
        sphere(f"Cometa_BardingStud{sx}", 0.055, 0.055, 0.03, ember, (sx * 0.455, 1.42, -0.05), ico=True)
    box("Cometa_Saddle", (0.66, 0.12, 0.62), leather, (0, 1.84, -0.08), bevel=0.045, smooth=True)
    box("Cometa_SaddleTrim", (0.7, 0.05, 0.66), gold, (0, 1.78, -0.08), bevel=0.02)
    torus("Cometa_Girth", 0.47, 0.032, leather, (0, 1.42, -0.08), rot=(PI / 2, 0, 0), major_seg=24, minor_seg=6, smooth=True)
    # constellation specks on the flanks
    for i, (sx, sy, sz) in enumerate(((0.41, 1.5, 0.28), (0.43, 1.38, 0.08), (0.42, 1.48, -0.12), (0.4, 1.3, 0.28), (0.4, 1.26, 0.52))):
        sphere(f"Cometa_Star{i}", 0.045, 0.045, 0.025, bright if i % 2 == 0 else yellow, (sx, sy, sz), ico=True)
        box(f"Cometa_StarLink{i}", (0.025, 0.14, 0.03), gold, (sx, sy, sz - 0.1), rot=(0.9, 0, 0), smooth=True)
    # ember cracks
    for i, (cx, cy, cz, rx, rz, cl) in enumerate(((0.3, 1.58, 0.45, 0.2, 0.5, 0.36), (-0.31, 1.36, 0.2, -0.2, -0.4, 0.34), (-0.18, 1.72, -0.5, 0.4, 0.2, 0.4), (0.22, 1.22, -0.25, -0.5, 0.15, 0.3))):
        box(f"Cometa_Crack{i}", (0.045, 0.06, cl), ember, (cx, cy, cz), rot=(rx, rz, 0), smooth=True)

    # ------------------------------------------------------------ neck & head
    cyl("Cometa_NeckLower", 0.19, 0.27, 0.56, coal, (0, 1.74, 0.64), rot=(-0.55, 0, 0), segs=14, smooth=True)
    cyl("Cometa_NeckUpper", 0.15, 0.19, 0.44, coal, (0, 2.1, 0.92), rot=(-0.78, 0, 0), segs=14, smooth=True)
    torus("Cometa_NeckCollar", 0.19, 0.032, gold, (0, 1.7, 0.54), rot=(PI / 2 - 0.55, 0, 0), major_seg=18, minor_seg=6, smooth=True)
    sphere("Cometa_NeckJoint", 0.2, 0.21, 0.22, coal_l, (0, 1.52, 0.55), segs=14, rings=10, smooth=True)
    sphere("Cometa_Head", 0.22, 0.25, 0.34, coal, (0, 2.3, 1.09), rot=(0.18, 0, 0), segs=14, rings=10, smooth=True)
    sphere("Cometa_Jaw", 0.16, 0.17, 0.26, coal_l, (0, 2.14, 1.14), rot=(0.25, 0, 0), segs=12, rings=8, smooth=True)
    sphere("Cometa_Muzzle", 0.15, 0.16, 0.22, coal_l, (0, 2.1, 1.36), rot=(0.12, 0, 0), segs=12, rings=8, smooth=True)
    for sx in (-1, 1):
        sphere(f"Cometa_Nostril{sx}", 0.03, 0.022, 0.025, ember, (sx * 0.07, 2.13, 1.55), ico=True)
        sphere(f"Cometa_EyeWhite{sx}", 0.058, 0.064, 0.04, white, (sx * 0.13, 2.34, 1.2), smooth=True)
        sphere(f"Cometa_Pupil{sx}", 0.032, 0.038, 0.025, orange, (sx * 0.13, 2.34, 1.232), smooth=True)
        box(f"Cometa_BrowPlate{sx}", (0.12, 0.035, 0.06), gold, (sx * 0.13, 2.43, 1.15), rot=(0.2, 0, sx * -0.25), bevel=0.015, smooth=True)
        leaf(f"Cometa_Ear{sx}", 0.25, 0.11, 0.05, coal_l, (sx * 0.105, 2.48, 0.94), rot=(-0.3, 0, sx * -0.24))
        leaf(f"Cometa_EarFlame{sx}", 0.2, 0.08, 0.04, ember, (sx * 0.13, 2.5, 0.9), rot=(-0.5, 0, sx * -0.36))
    box("Cometa_BrowStar", (0.12, 0.12, 0.025), gold, (0, 2.48, 1.22), rot=(0.2, 0, PI / 4), bevel=0.02)

    # ------------------------------------------------------------ flame mane & forelock
    mane_specs = [
        (0.0, 2.55, 1.02, -0.9, 0.56), (0.0, 2.45, 0.9, -1.05, 0.62), (0.0, 2.26, 0.76, -1.15, 0.68),
        (0.0, 2.06, 0.63, -1.22, 0.72), (0.0, 1.86, 0.5, -1.26, 0.7), (0.0, 1.68, 0.36, -1.25, 0.62),
        (0.04, 2.4, 0.82, -1.25, 52.0 * 0.01), (-0.04, 2.02, 0.58, -1.3, 52.0 * 0.01),
    ]
    for i, (mx, my, mz, mrx, ml) in enumerate(mane_specs):
        if i >= 6:
            ml = 0.5
        col = [yellow, ember, orange, yellow, ember, yellow, orange, ember][i]
        leaf(f"Cometa_Mane{i}", ml, 0.18, 0.07, col, (mx, my, mz), rot=(mrx, 0, (i - 5) * 0.08 if i < 6 else (0.32 if i == 6 else -0.32)))
    for i, (fx, fy, fz, frx) in enumerate(((0.0, 2.56, 1.14, -0.75), (0.06, 2.5, 1.1, -0.9), (-0.06, 2.5, 1.1, -0.9))):
        leaf(f"Cometa_Forelock{i}", 0.34, 0.12, 0.045, yellow if i == 0 else ember, (fx, fy, fz), rot=(frx, 0, frx * 0.5), )

    # ------------------------------------------------------------ legs (gallop)
    leg_specs = [
        ("FrontL", -1, "front"), ("FrontR", 1, "front"), ("BackL", -1, "back"), ("BackR", 1, "back"),
    ]
    for name, sx, mode in leg_specs:
        x = sx * 0.25
        if mode == "front":
            # forward reaching front leg
            sphere(f"Cometa_{name}_Shoulder", 0.15, 0.18, 0.2, coal_l, (x, 1.36, 0.6 + sx * 0.02), segs=12, rings=8, smooth=True)
            cyl(f"Cometa_{name}_Upper", 0.082, 0.07, 0.46, coal, (x + sx * 0.02, 1.14, 0.85 + sx * 0.04), rot=(0.95, 0, sx * 0.08), segs=10, smooth=True)
            sphere(f"Cometa_{name}_Knee", 0.085, 0.085, 0.09, gold, (x + sx * 0.03, 0.96, 1.12 + sx * 0.05), segs=10, rings=8, smooth=True)
            cyl(f"Cometa_{name}_Cannon", 0.06, 0.065, 0.4, coal_d, (x + sx * 0.035, 0.78, 1.32 + sx * 0.05), rot=(0.6, 0, sx * 0.05), segs=10, smooth=True)
            box(f"Cometa_{name}_Hoof", (0.18, 0.15, 0.22), iron, (x + sx * 0.04, 0.6, 1.52 + sx * 0.05), rot=(0.55, 0, 0), bevel=0.045, smooth=True)
            sphere(f"Cometa_{name}_HoofGlow", 0.11, 0.09, 0.13, ember, (x + sx * 0.04, 0.55, 1.62 + sx * 0.05), ico=True)
            leaf(f"Cometa_{name}_Feather", 0.34, 0.12, 0.045, orange, (x + sx * 0.02, 0.98, 0.98), rot=(-0.5, 0, PI), )
        else:
            sphere(f"Cometa_{name}_Thigh", 0.18, 0.26, 0.3, coal_l, (x, 1.34, -0.72), segs=12, rings=10, smooth=True)
            cyl(f"Cometa_{name}_Gaskin", 0.09, 0.078, 0.44, coal, (x + sx * 0.01, 1.06, -0.98 + sx * 0.03), rot=(-0.95, 0, sx * -0.06), segs=10, smooth=True)
            sphere(f"Cometa_{name}_Hock", 0.085, 0.085, 0.09, gold, (x + sx * 0.02, 0.86, -1.26 + sx * 0.03), segs=10, rings=8, smooth=True)
            cyl(f"Cometa_{name}_Cannon", 0.06, 0.065, 0.4, coal_d, (x + sx * 0.025, 0.68, -1.44 + sx * 0.04), rot=(-0.62, 0, sx * 0.04), segs=10, smooth=True)
            box(f"Cometa_{name}_Hoof", (0.18, 0.15, 0.22), iron, (x + sx * 0.03, 0.5, -1.62 + sx * 0.05), rot=(-0.55, 0, 0), bevel=0.045, smooth=True)
            sphere(f"Cometa_{name}_HoofGlow", 0.11, 0.09, 0.13, ember, (x + sx * 0.03, 0.45, -1.7 + sx * 0.05), ico=True)
            leaf(f"Cometa_{name}_Feather", 0.36, 0.13, 0.045, yellow, (x + sx * 0.02, 0.96, -1.12), rot=(-0.45, 0, PI + 0.15))

    # ------------------------------------------------------------ comet tail flames
    tail_specs = [
        (0.0, 1.62, -1.05, -1.15, 1.55, 0.24, yellow),
        (0.11, 1.56, -1.06, -1.22, 1.32, 0.22, ember),
        (-0.11, 1.56, -1.06, -1.22, 1.32, 0.22, ember),
        (0.2, 1.46, -1.06, -1.3, 1.06, 0.2, orange),
        (-0.2, 1.46, -1.06, -1.3, 1.06, 0.2, orange),
        (0.06, 1.72, -1.04, -1.0, 1.02, 0.18, yellow),
        (-0.06, 1.72, -1.04, -1.0, 1.02, 0.18, yellow),
    ]
    for i, (tx, ty, tz, trx, tl, tw, tc) in enumerate(tail_specs):
        leaf(f"Cometa_Tail{i}", tl, tw, 0.085, tc, (tx, ty, tz), rot=(trx, 0, 0))
    sphere("Cometa_TailCore", 0.16, 0.16, 0.16, bright, (0, 1.6, -1.14), ico=True)
    # ember motes around hooves
    for i, (mx, my, mz) in enumerate(((0.35, 0.75, 1.6), (-0.3, 0.8, 1.5), (0.38, 0.65, -1.55), (-0.33, 0.72, -1.6), (0, 0.92, 1.7), (0, 0.86, -1.78))):
        sphere(f"Cometa_Mote{i}", 0.05, 0.05, 0.05, yellow if i % 2 == 0 else ember, (mx, my, mz), ico=True)

    # ---- polish pass: bridle, layered saddle cloth, mirrored constellations, fetlock flames, extra mane/tail fire, glints
    teal = mat("com_teal", "#1f676b", rough=0.7)
    teal_l = mat("com_teall", "#3aa7a4", rough=0.55, emit="#3aa7a4", emit_strength=0.4)
    torus("Cometa_Bridle", 0.23, 0.035, leather, (0, 2.16, 1.32), rot=(PI / 2 - 0.12, 0, 0), major_seg=20, minor_seg=6, smooth=True)
    for sx in (-1, 1):
        box(f"Cometa_CheekStrap{sx}", (0.035, 0.44, 0.045), leather, (sx * 0.215, 2.25, 1.08), rot=(0.15, 0, 0), bevel=0.012)
        sphere(f"Cometa_CheekBuckle{sx}", 0.05, 0.05, 0.035, gold, (sx * 0.228, 2.23, 1.28), ico=True)
        box(f"Cometa_CheekPlate{sx}", (0.045, 0.2, 0.28), gold, (sx * 0.215, 2.2, 1.12), rot=(0.1, 0, 0), bevel=0.02, smooth=True)
        box(f"Cometa_SaddleDrape{sx}", (0.055, 0.52, 0.66), teal, (sx * 0.455, 1.6, -0.08), rot=(0, 0, sx * -0.08), bevel=0.025, smooth=True)
        box(f"Cometa_SaddleDrapeTrim{sx}", (0.062, 0.07, 0.68), gold, (sx * 0.47, 1.36, -0.08), rot=(0, 0, sx * -0.08))
        star(f"Cometa_SaddleDrapeStar{sx}", 4, 0.085, 0.032, 0.03, bright, (sx * 0.495, 1.6, -0.08), rot=(0, sx * PI / 2, 0))
        sphere(f"Cometa_EyeGlintB{sx}", 0.018, 0.02, 0.016, white, (sx * 0.142, 2.36, 1.258), ico=True)
        for k in range(5):
            lx_ = -0.42
            ly_ = 1.48 + (k % 3) * 0.1
            lz_ = 0.32 - k * 0.16
            sphere(f"Cometa_LeftStar{sx}_{k}" if sx == -1 and k == 0 else f"Cometa_MirrorStar{sx}_{k}", 0.04, 0.04, 0.022, bright if k % 2 == 0 else yellow, (lx_ if sx < 0 else 0.42, ly_, lz_), ico=True)
        if sx == -1:
            for k in range(4):
                box(f"Cometa_MirrorLink{k}", (0.024, 0.13, 0.028), gold, (-0.418, 1.46, 0.24 - k * 0.16), rot=(0.75, 0, 0), smooth=True)
    for k, (fx_, fy_, fz_, frx_, frz_, fc_) in enumerate(((-0.29, 0.48, 1.66, -1.0, 0.2, yellow), (0.29, 0.48, 1.66, -1.0, -0.2, orange), (-0.28, 0.38, -1.8, 1.0, 0.2, ember), (0.28, 0.38, -1.8, 1.0, -0.2, yellow))):
        leaf(f"Cometa_FetlockFlame{k}", 0.38, 0.13, 0.05, fc_, (fx_, fy_, fz_), rot=(frx_, 0, frz_))
    for k, (mx_, my_, mz_, mrx_, ml_, mc_) in enumerate(((0.0, 2.32, 0.78, -1.1, 0.56, yellow), (0.05, 2.16, 0.67, -1.2, 0.6, orange), (-0.05, 2.0, 0.57, -1.25, 0.58, ember), (0.0, 2.58, 1.04, -0.85, 0.44, bright))):
        leaf(f"Cometa_ManeExtra{k}", ml_, 0.16, 0.06, mc_, (mx_, my_, mz_), rot=(mrx_, 0, 0.1 if k % 2 else -0.1))
    for k, (tx_, ty_, tz_, trx_, tl_, tc_) in enumerate(((0.0, 1.76, -0.98, -0.9, 1.25, orange), (0.16, 1.5, -1.02, -1.35, 0.9, ember), (-0.16, 1.5, -1.02, -1.35, 0.9, ember))):
        leaf(f"Cometa_TailExtra{k}", tl_, 0.17, 0.06, tc_, (tx_, ty_, tz_), rot=(trx_, 0, 0))
    for k, (mx_, my_, mz_) in enumerate(((0.45, 0.95, 1.35), (-0.42, 1.05, 1.28), (0.46, 0.85, -1.35), (-0.44, 0.9, -1.4), (0.1, 1.18, 1.55), (0.0, 1.75, -2.2), (0.23, 1.55, -2.05))):
        sphere(f"Cometa_ExtraMote{k}", 0.045, 0.045, 0.045, yellow if k % 2 == 0 else ember, (mx_, my_, mz_), ico=True)
    torus("Cometa_NeckRosette", 0.085, 0.022, gold, (0, 1.98, 0.78), rot=(PI / 2 - 0.55, 0, 0), major_seg=14, minor_seg=5, smooth=True)
    sphere("Cometa_NeckCharm", 0.08, 0.095, 0.08, bright, (0, 1.86, 0.88), ico=True)
    star("Cometa_BrowStarBright", 4, 0.1, 0.04, 0.04, bright, (0, 2.5, 1.25), rot=(0.2, 0, 0.78))


    # ---- sculpt pass: gallop rebuilt as continuous limbs, arched neck
    drop(r"^Cometa_(EyeWhite|Pupil|EyeGlintB|BrowPlate|CheekPlate|CheekStrap|CheekBuckle)-?1$")
    for sx in (-1, 1):
        sphere(f"Cometa_EyeWhite{sx}", 0.04, 0.062, 0.066, white, (sx * 0.186, 2.37, 1.2))
        sphere(f"Cometa_Pupil{sx}", 0.022, 0.044, 0.04, iron, (sx * 0.212, 2.372, 1.218))
        sphere(f"Cometa_EyeGlint{sx}", 0.01, 0.013, 0.013, white, (sx * 0.232, 2.388, 1.23))
        tube(f"Cometa_BrowRidge{sx}", [(sx * 0.12, 2.45, 1.31), (sx * 0.2, 2.45, 1.21), (sx * 0.2, 2.41, 1.1)], [0.012, 0.022, 0.01], coal_l)
    drop(r"^Cometa_(BardingChest|BardingSun|NeckLower|NeckUpper|NeckJoint|(Front|Back)[LR]_(Upper|Cannon|Gaskin))$")
    tube("Cometa_BardingCollar", [(-0.4, 1.66, 0.42), (-0.31, 1.46, 0.86), (0, 1.36, 1.04), (0.31, 1.46, 0.86), (0.4, 1.66, 0.42)], [0.022, 0.034, 0.042, 0.034, 0.022], gold)
    star("Cometa_BardingSun", 8, 0.13, 0.055, 0.04, ember, (0, 1.36, 1.085))
    tube("Cometa_NeckArch", [(0, 1.42, 0.42), (0, 1.76, 0.72), (0, 2.08, 0.9), (0, 2.3, 1.02)], [0.33, 0.25, 0.185, 0.17], coal)
    for name, sx, mode in leg_specs:
        x = sx * 0.25
        if mode == "front":
            tube(f"Cometa_{name}_Limb", [(x, 1.36, 0.6), (x + sx * 0.02, 1.13, 0.9), (x + sx * 0.03, 0.96, 1.12 + sx * 0.05), (x + sx * 0.035, 0.78, 1.33 + sx * 0.05), (x + sx * 0.04, 0.64, 1.48 + sx * 0.05)],
                 [0.14, 0.095, 0.075, 0.056, 0.07], coal)
        else:
            tube(f"Cometa_{name}_Limb", [(x, 1.34, -0.72), (x + sx * 0.01, 1.06, -1.0), (x + sx * 0.02, 0.86, -1.26 + sx * 0.03), (x + sx * 0.025, 0.68, -1.44 + sx * 0.04), (x + sx * 0.03, 0.54, -1.58 + sx * 0.05)],
                 [0.17, 0.11, 0.075, 0.056, 0.07], coal)
    fuse("Cometa_BodySculpt", r"^Cometa_(Body|Chest|Rump|NeckArch|Head|Jaw|Muzzle|(Front|Back)[LR]_(Limb|Shoulder|Thigh))$",
         voxel=0.02, smooth=5, tris=11000, tints=[(r"_Limb$", "#1b1723", 0.7), (r"Muzzle", "#1b1723", 1.2)], material=coal_l)

    export_glb("cavallo_cometa.glb", OUT)


def build_rondine():
    reset()
    paper = mat("rondine_paper", "#f4ebd8", rough=0.82, emit="#f4ebd8", emit_strength=0.32)
    paper_d = mat("rondine_paperd", "#e2d6bd", rough=0.82, emit="#e2d6bd", emit_strength=0.25)
    teal = mat("rondine_teal", "#3a97a0", rough=0.65, emit="#3a97a0", emit_strength=0.4)
    dark = mat("rondine_dark", "#1c1826", rough=0.8)
    gold = mat("rondine_gold", "#e0ab46", rough=0.35, metal=0.55, emit="#e0ab46", emit_strength=0.4)

    sphere("Rondine_Body", 0.09, 0.085, 0.27, paper, (0, 0, 0), segs=12, rings=8, smooth=True)
    sphere("Rondine_Belly", 0.066, 0.058, 0.17, paper_d, (0, -0.045, 0.02), segs=10, rings=8, smooth=True)
    sphere("Rondine_Head", 0.074, 0.074, 0.082, teal, (0, 0.035, 0.25), segs=12, rings=8, smooth=True)
    cone("Rondine_Beak", 0.028, 0.12, gold, (0, 0.02, 0.37), rot=(PI / 2, 0, 0), segs=6, smooth=True)
    for sx in (-1, 1):
        sphere(f"Rondine_Eye{sx}", 0.018, 0.018, 0.014, dark, (sx * 0.052, 0.055, 0.285), parent=None)
    # tiny teal cap marking
    leaf("Rondine_Cap", 0.12, 0.07, 0.025, teal, (0, 0.075, 0.2), rot=(PI / 2 - 0.3, 0, 0))

    wingL = empty("Rondine_WingL", (-0.055, 0.03, 0.04), rot=(0, 0.2, 0.25))
    leaf("Rondine_WingL_Inner", 0.62, 0.26, 0.025, paper, (0, 0, 0), rot=(-0.16, 0, 1.57), parent=wingL)
    leaf("Rondine_WingL_Edge", 0.5, 0.08, 0.028, teal, (0.0, 0.02, -0.045), rot=(-0.16, 0, 1.57), parent=wingL)
    leaf("Rondine_WingL_Tip", 0.4, 0.13, 0.024, teal, (-0.35, 0.02, -0.02), rot=(-0.2, 0, 1.7), parent=wingL)
    sphere("Rondine_WingL_Spot", 0.04, 0.025, 0.04, paper_d, (-0.16, 0.025, -0.02), ico=True, parent=wingL)
    wingR = empty("Rondine_WingR", (0.055, 0.03, 0.04), rot=(0, -0.2, -0.25))
    leaf("Rondine_WingR_Inner", 0.62, 0.26, 0.025, paper, (0, 0, 0), rot=(-0.16, 0, -1.57), parent=wingR)
    leaf("Rondine_WingR_Edge", 0.5, 0.08, 0.028, teal, (0.0, 0.02, -0.045), rot=(-0.16, 0, -1.57), parent=wingR)
    leaf("Rondine_WingR_Tip", 0.4, 0.13, 0.024, teal, (0.35, 0.02, -0.02), rot=(-0.2, 0, -1.7), parent=wingR)
    sphere("Rondine_WingR_Spot", 0.04, 0.025, 0.04, paper_d, (0.16, 0.025, -0.02), ico=True, parent=wingR)
    # forked tail
    leaf("Rondine_TailL", 0.44, 0.085, 0.022, paper, (-0.035, 0.015, -0.2), rot=(-1.5708, 0, 0.3))
    leaf("Rondine_TailR", 0.44, 0.085, 0.022, paper, (0.035, 0.015, -0.2), rot=(-1.5708, 0, -0.3))
    leaf("Rondine_TailMid", 0.3, 0.07, 0.022, teal, (0, 0.02, -0.21), rot=(-1.5708, 0, 0))

    # ---- polish pass: layered wing coverts, teal markings, eye glints, longer streamers, tiny chest star
    leaf("Rondine_WingL_Covert", 0.46, 0.17, 0.02, paper_d, (0.02, 0.035, -0.035), rot=(-0.14, 0, 1.57), parent=wingL)
    leaf("Rondine_WingR_Covert", 0.46, 0.17, 0.02, paper_d, (-0.02, 0.035, -0.035), rot=(-0.14, 0, -1.57), parent=wingR)
    leaf("Rondine_WingL_MarkA", 0.3, 0.055, 0.022, teal, (-0.08, 0.04, -0.03), rot=(-0.18, 0, 1.62), parent=wingL)
    leaf("Rondine_WingR_MarkA", 0.3, 0.055, 0.022, teal, (0.08, 0.04, -0.03), rot=(-0.18, 0, -1.62), parent=wingR)
    leaf("Rondine_WingL_MarkB", 0.2, 0.045, 0.024, gold, (-0.28, 0.03, -0.025), rot=(-0.2, 0, 1.72), parent=wingL)
    leaf("Rondine_WingR_MarkB", 0.2, 0.045, 0.024, gold, (0.28, 0.03, -0.025), rot=(-0.2, 0, -1.72), parent=wingR)
    for sx in (-1, 1):
        sphere(f"Rondine_EyeGlint{sx}", 0.008, 0.008, 0.007, gold, (sx * 0.058, 0.063, 0.3), ico=True)
        leaf(f"Rondine_Streamer{sx}", 0.58, 0.07, 0.022, paper, (sx * 0.04, 0.018, -0.22), rot=(-1.5708 + 0.04, 0, sx * 0.26))
        sphere(f"Rondine_StreamerBead{sx}", 0.035, 0.035, 0.03, gold, (sx * 0.172, 0.01, -0.62), ico=True)
    leaf("Rondine_ChestPatch", 0.19, 0.11, 0.02, mat("rondine_chest", "#e6c072", rough=0.65, emit="#e6c072", emit_strength=0.25), (0, -0.085, 0.14), rot=(PI, 0, 0))
    star("Rondine_ChestStar", 4, 0.055, 0.02, 0.022, gold, (0, -0.06, 0.16))

    export_glb("rondine.glb", OUT)


if __name__ == "__main__":
    # optional filter after the output folder, e.g. `-- out astolfo giovanni`
    for build, args in (
        (build_astolfo, ()),
        (build_giovanni, ()),
        (build_indice, ()),
        (build_orlando, ()),
        (build_pastore, ()),
        (build_dimenticatore, ()),
        (build_ippogrifo, ()),
        (build_cavallo_cometa, ()),
        (build_rondine, ()),
    ):
        if wanted(build.__name__, *args):
            build(*args)

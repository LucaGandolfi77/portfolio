"""The Stormtide crew: chibi pirates on a shared 8-bone rig, one .glb each with five clips
(idle, run, attack, ult, hit). Front is -Y; feet at z = 0; about 1.5 m with the hat.

Rig axes (checked in Blender): spine rx+ leans forward; leg/arm rx+ swings back, so
rx- is forward / raised; arm.L rz- lifts the left arm out, arm.R rz+ lifts the right.
"""
import math
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, armature, action, export, reset, rot, TAU  # noqa: E402

SKIN = "f1c9a5"
BONES = [
    ("root", (0, 0, 0), (0, 0, 0.2), None),
    ("hips", (0, 0, 0.42), (0, 0, 0.6), "root"),
    ("spine", (0, 0, 0.6), (0, 0, 0.95), "hips"),
    ("head", (0, 0, 0.95), (0, 0, 1.4), "spine"),
    ("arm.L", (0.29, 0, 0.86), (0.33, 0, 0.5), "spine"),
    ("arm.R", (-0.29, 0, 0.86), (-0.33, 0, 0.5), "spine"),
    ("leg.L", (0.13, 0, 0.42), (0.13, 0, 0.04), "hips"),
    ("leg.R", (-0.13, 0, 0.42), (-0.13, 0, 0.04), "hips"),
]
SIDES = ((1, "L"), (-1, "R"))


def face(p, iris, brow="3a2418", sharp=False, freckles=False):
    """Big anime eyes, brows, mouth and ears on the head bone."""
    for s, _ in SIDES:
        h = 0.06 if sharp else 0.085
        p.ball((s * 0.11, -0.245, 1.13), (0.07, 0.03, h), "ffffff", seg=12, rings=8, bone="head")
        p.ball((s * 0.11, -0.265, 1.12), (0.045, 0.02, h * 0.72), iris, seg=10, rings=6, bone="head")
        p.ball((s * 0.11, -0.275, 1.115), (0.022, 0.012, h * 0.36), "141018", seg=8, rings=5, bone="head")
        p.ball((s * 0.095, -0.28, 1.15), (0.016, 0.01, 0.016), "ffffff", seg=6, rings=4, bone="head", glow=True)
        p.box((s * 0.11, -0.25, 1.235 if not sharp else 1.21), (0.09, 0.02, 0.02), brow, bone="head",
              r=rot(0, s * (0.25 if sharp else -0.1), 0))
        p.ball((s * 0.285, -0.01, 1.12), (0.05, 0.04, 0.065), SKIN, seg=8, rings=6, bone="head")
        if freckles:
            for k in range(3):
                p.ball((s * (0.15 + k * 0.025), -0.255, 1.05 + (k % 2) * 0.02), 0.009, "c97a4a", seg=5, rings=4, bone="head")
        p.ball((s * 0.17, -0.235, 1.04), (0.04, 0.01, 0.022), "f4a3a0", seg=6, rings=4, bone="head")
    p.box((0, -0.27, 1.02), (0.06, 0.015, 0.015), "8a3b33", bone="head")


def limbs(p, sleeve, cuff, pants, boot, sleeve_r=0.075, bare_arms=False, boot_h=0.16, flare=0.0):
    for s, side in SIDES:
        leg, arm = f"leg.{side}", f"arm.{side}"
        p.tube((s * 0.13, 0, 0.44), (s * 0.13, 0, boot_h - 0.02), 0.085, pants, r2=0.075 + flare, bone=leg)
        p.tube((s * 0.13, 0, boot_h), (s * 0.13, 0, 0.01), 0.09, boot, r2=0.095, bone=leg)
        p.ball((s * 0.13, -0.06, 0.045), (0.085, 0.12, 0.055), boot, bone=leg)
        p.ball((s * 0.29, 0, 0.84), 0.1, SKIN if bare_arms else sleeve, bone="spine")
        p.tube((s * 0.3, 0, 0.84), (s * 0.33, 0, 0.6), sleeve_r, SKIN if bare_arms else sleeve, r2=sleeve_r * 0.9, bone=arm)
        p.torus((s * 0.33, 0, 0.6), sleeve_r * 0.95, 0.025, cuff, seg=12, sides=5, bone=arm)
        p.ball((s * 0.335, -0.01, 0.53), 0.065, SKIN, bone=arm)


def marla():
    p = Piece("marla")
    red, gold, navy = "c8402e", "f2c14e", "2b3a67"
    limbs(p, red, gold, "2a2433", "5a3420")
    # coat, belt and shirt
    p.tube((0, 0, 0.55), (0, 0, 0.88), 0.23, red, r2=0.2, bone="spine")
    p.tube((0, 0, 0.58), (0, 0, 0.26), 0.24, red, r2=0.31, cap=False, bone="hips")
    p.tube((0, 0, 0.58), (0, 0, 0.27), 0.225, "8e2a1e", r2=0.295, cap=False, bone="hips")
    p.torus((0, 0, 0.49), 0.235, 0.03, "3a2418", seg=20, bone="hips")
    p.box((0, -0.25, 0.49), (0.09, 0.03, 0.07), gold, bevel=0.01, bone="hips")
    p.box((0, -0.19, 0.72), (0.16, 0.06, 0.26), "f4efe1", bone="spine")
    for s, _ in SIDES:
        p.tube((s * 0.09, -0.21, 0.86), (s * 0.12, -0.22, 0.56), 0.018, gold, bone="spine")
        for k in range(2):
            p.ball((s * 0.15, -0.21, 0.74 - k * 0.1), 0.022, gold, seg=6, rings=4, bone="spine")
    p.torus((0, 0, 0.89), 0.16, 0.04, "f4efe1", seg=16, bone="spine")
    # head and hair
    p.ball((0, 0, 1.15), (0.3, 0.28, 0.29), SKIN, seg=18, rings=12, bone="head")
    face(p, "3d6fb6")
    hair = "5a2d1c"
    p.ball((0, 0.05, 1.2), (0.315, 0.29, 0.29), hair, seg=16, rings=10, bone="head")
    for k in range(5):
        x = -0.2 + k * 0.1
        p.blade((x, -0.2, 1.36), (x * 1.2 + 0.03, -0.28, 1.2 - abs(x) * 0.3), 0.07, hair, thick=0.02, curve=0.03, bone="head")
    for s, _ in SIDES:
        p.blade((s * 0.25, -0.12, 1.25), (s * 0.29, -0.16, 0.98), 0.06, hair, curve=0.02, bone="head")
    p.tube((0, 0.26, 1.2), (0, 0.42, 0.92), 0.1, hair, r2=0.035, bone="head")
    p.torus((0, 0.27, 1.19), 0.08, 0.025, red, seg=10, r=rot(1.2, 0, 0), bone="head")
    p.box((0.16, -0.255, 1.075), (0.1, 0.012, 0.014), "a8463b", r=rot(0, 0.5, 0), bone="head")
    # tricorn hat with an anchor badge and a feather
    p.ball((0, 0, 1.37), (0.43, 0.4, 0.045), navy, seg=20, rings=6, bone="head")
    p.dome((0, 0.01, 1.38), (0.27, 0.25, 0.22), navy, seg=16, rings=10, bone="head")
    p.torus((0, 0, 1.38), 0.41, 0.022, gold, seg=24, sides=5, r=rot(0, 0, 0) @ _scale(1, 0.94, 1), bone="head")
    for a in (math.pi / 2, math.pi / 2 + TAU / 3, math.pi / 2 - TAU / 3):
        c = (math.cos(a) * 0.33, -math.sin(a) * 0.33, 1.44)
        p.ball(c, (0.15, 0.06, 0.08), navy, seg=10, rings=6, r=rot(0, 0, -a), bone="head")
    p.torus((0, -0.24, 1.5), 0.035, 0.012, gold, seg=10, sides=4, r=rot(math.pi / 2, 0, 0), bone="head")
    p.tube((0, -0.245, 1.47), (0, -0.245, 1.41), 0.012, gold, bone="head")
    p.torus((0, -0.245, 1.43), 0.04, 0.012, gold, seg=10, sides=4, arc=math.pi, r=rot(math.pi / 2, 0, math.pi), bone="head")
    p.blade((0.18, 0.12, 1.5), (0.38, 0.32, 1.78), 0.06, "f6efe0", curve=0.06, bone="head")
    return p


def kenji():
    p = Piece("kenji")
    teal, coral, white, steel = "1e6f8c", "ff7a5c", "f2efe6", "8fdcec"
    limbs(p, SKIN, white, "1d2a44", "6b4a2b", bare_arms=True, boot_h=0.07, flare=0.05)
    p.tube((0, 0, 0.55), (0, 0, 0.88), 0.22, teal, r2=0.21, bone="spine")
    p.box((0, -0.18, 0.74), (0.12, 0.06, 0.24), SKIN, bone="spine")
    for s, _ in SIDES:
        p.tube((s * 0.07, -0.21, 0.87), (s * 0.12, -0.22, 0.56), 0.02, "e8d9b0", bone="spine")
        p.torus((s * 0.33, 0, 0.7), 0.075, 0.018, white, seg=10, sides=4, bone=f"arm.{s > 0 and 'L' or 'R'}")
    p.tube((0, 0, 0.58), (0, 0, 0.3), 0.23, "1d2a44", r2=0.27, cap=False, bone="hips")
    p.torus((0, 0, 0.5), 0.235, 0.05, coral, seg=20, bone="hips")
    p.ball((0.12, -0.21, 0.5), (0.07, 0.05, 0.06), coral, bone="hips")
    p.blade((0.12, -0.22, 0.48), (0.2, -0.26, 0.27), 0.04, coral, curve=0.02, bone="hips")
    p.blade((0.1, -0.22, 0.48), (0.08, -0.25, 0.3), 0.035, coral, curve=0.02, bone="hips")
    p.torus((0, 0, 0.9), 0.17, 0.05, white, seg=16, bone="spine")
    p.blade((0.08, 0.15, 0.92), (0.25, 0.35, 0.7), 0.06, white, curve=0.04, bone="spine")
    # head: spiky black hair with a blue streak, white headband with tails
    p.ball((0, 0, 1.15), (0.29, 0.27, 0.28), SKIN, seg=18, rings=12, bone="head")
    face(p, "1f8a8a", brow="111111", sharp=True)
    p.ball((0, 0.05, 1.2), (0.3, 0.28, 0.28), "1a1a22", seg=16, rings=10, bone="head")
    spikes = [(-0.2, 0.0, 1.32, -0.6, 0.3), (-0.08, -0.08, 1.4, -0.2, 0.0), (0.06, -0.08, 1.42, 0.15, 0.0),
              (0.18, 0.0, 1.34, 0.55, 0.3), (0.0, 0.15, 1.38, 0.0, 0.9), (-0.15, 0.15, 1.3, -0.4, 0.8), (0.15, 0.15, 1.3, 0.4, 0.8)]
    for i, (x, y, z, ax, ay) in enumerate(spikes):
        tip = (x + ax * 0.22, y + ay * 0.22 - 0.02, z + 0.18)
        p.tube((x, y, z - 0.06), tip, 0.08, "2b5dab" if i == 2 else "1a1a22", r2=0.0, sides=6, bone="head")
    p.torus((0, 0.0, 1.25), 0.29, 0.03, white, seg=20, sides=5, r=_scale(1, 0.95, 1), bone="head")
    p.blade((0.05, 0.27, 1.25), (0.2, 0.5, 1.05), 0.04, white, curve=0.05, bone="head")
    p.blade((-0.05, 0.27, 1.25), (-0.15, 0.52, 1.0), 0.04, white, curve=0.05, bone="head")
    # twin cutlasses, one per hand, pointing forward and down
    for s, side in SIDES:
        hand = (s * 0.34, -0.02, 0.52)
        p.torus((hand[0], hand[1] - 0.04, hand[2]), 0.05, 0.015, "f2c14e", seg=10, sides=4, r=rot(math.pi / 2, 0, 0), bone=f"arm.{side}")
        p.tube((hand[0], hand[1] + 0.06, hand[2]), (hand[0], hand[1] - 0.06, hand[2]), 0.022, "5a3420", bone=f"arm.{side}")
        p.blade((hand[0], hand[1] - 0.07, hand[2]), (hand[0] + s * 0.05, hand[1] - 0.62, hand[2] - 0.1), 0.045, steel,
                thick=0.012, curve=0.08, bone=f"arm.{side}")
    return p


def pip():
    p = Piece("pip")
    yellow, brown, brass, sky = "f2b631", "6b4a2b", "c9973b", "6fe6ff"
    limbs(p, yellow, "e09a1c", SKIN, yellow, sleeve_r=0.09, boot_h=0.2)
    p.tube((0, 0, 0.56), (0, 0, 0.88), 0.24, yellow, r2=0.21, bone="spine")
    p.tube((0, 0, 0.6), (0, 0, 0.3), 0.25, yellow, r2=0.32, cap=False, bone="hips")
    p.tube((0, 0, 0.6), (0, 0, 0.31), 0.24, "c9881c", r2=0.31, cap=False, bone="hips")
    p.tube((0, 0, 0.42), (0, 0, 0.33), 0.2, brown, r2=0.21, bone="hips")
    for k in range(3):
        p.ball((0.04, -0.235, 0.8 - k * 0.12), 0.025, "6b4a2b", seg=6, rings=4, bone="spine")
    p.ball((0, 0.2, 0.86), (0.22, 0.12, 0.08), yellow, bone="spine")  # folded hood
    p.tube((0.2, -0.15, 0.86), (-0.22, -0.18, 0.45), 0.02, brown, bone="spine")
    p.box((-0.26, -0.06, 0.42), (0.1, 0.18, 0.14), brown, bevel=0.02, bone="hips")
    # the storm compass, glowing on her chest
    p.tube((-0.09, -0.235, 0.72), (-0.09, -0.27, 0.72), 0.075, brass, bone="spine")
    p.tube((-0.09, -0.268, 0.72), (-0.09, -0.275, 0.72), 0.06, sky, bone="spine", glow=True)
    p.box((-0.09, -0.28, 0.72), (0.012, 0.004, 0.09), "ff4a4a", bone="spine", glow=True, r=rot(0, 0.6, 0))
    # head: blonde mop, goggles on the forehead
    p.ball((0, 0, 1.15), (0.3, 0.28, 0.29), SKIN, seg=18, rings=12, bone="head")
    face(p, "3fa34d", brow="b0822e", freckles=True)
    blond = "f1d27a"
    p.ball((0, 0.04, 1.21), (0.32, 0.3, 0.29), blond, seg=16, rings=10, bone="head")
    for k in range(7):
        a = -0.9 + k * 0.3
        p.blade((math.sin(a) * 0.22, -0.18 + abs(a) * 0.05, 1.38), (math.sin(a) * 0.34, -0.26 + abs(a) * 0.1, 1.17),
                0.06, blond, curve=0.04, bone="head")
    p.torus((0, 0.0, 1.29), 0.3, 0.022, "3b3026", seg=20, sides=5, r=_scale(1, 0.96, 1), bone="head")
    for s, _ in SIDES:
        p.torus((s * 0.1, -0.24, 1.33), 0.065, 0.022, brass, seg=12, sides=5, r=rot(math.pi / 2 - 0.4, 0, 0), bone="head")
        p.ball((s * 0.1, -0.245, 1.33), (0.055, 0.02, 0.055), "9fe8ff", r=rot(-0.4, 0, 0), bone="head", glow=True)
    return p


def _scale(x, y, z):
    from mathutils import Matrix, Vector
    m = Matrix.Identity(4)
    m[0][0], m[1][1], m[2][2] = x, y, z
    return m


def clips(rig):
    L = 24
    action(rig, "idle", L, {
        "spine": [(0, (0, 0, 0)), (12, (0.04, 0, 0)), (24, (0, 0, 0))],
        "head": [(0, (0, 0, 0.04)), (12, (-0.03, 0, -0.04)), (24, (0, 0, 0.04))],
        "arm.L": [(0, (0, 0, -0.08)), (12, (0.05, 0, -0.14)), (24, (0, 0, -0.08))],
        "arm.R": [(0, (0, 0, 0.08)), (12, (0.05, 0, 0.14)), (24, (0, 0, 0.08))],
    }, {"hips": [(0, (0, 0, 0)), (12, (0, -0.015, 0)), (24, (0, 0, 0))]})
    S = 12
    action(rig, "run", S, {
        "leg.L": [(0, (-0.8, 0, 0)), (6, (0.7, 0, 0)), (12, (-0.8, 0, 0))],
        "leg.R": [(0, (0.7, 0, 0)), (6, (-0.8, 0, 0)), (12, (0.7, 0, 0))],
        "arm.L": [(0, (0.7, 0, -0.15)), (6, (-0.7, 0, -0.15)), (12, (0.7, 0, -0.15))],
        "arm.R": [(0, (-0.7, 0, 0.15)), (6, (0.7, 0, 0.15)), (12, (-0.7, 0, 0.15))],
        "spine": [(0, (0.18, 0, 0.08)), (6, (0.18, 0, -0.08)), (12, (0.18, 0, 0.08))],
        "head": [(0, (-0.12, 0, 0)), (12, (-0.12, 0, 0))],
    }, {"hips": [(0, (0, 0, 0)), (3, (0, 0.06, 0)), (6, (0, 0, 0)), (9, (0, 0.06, 0)), (12, (0, 0, 0))]})
    action(rig, "attack", 10, {
        "arm.R": [(0, (0, 0, 0.1)), (3, (-2.2, 0, 0.5)), (6, (-0.4, 0, -0.4)), (10, (0, 0, 0.1))],
        "arm.L": [(0, (0, 0, -0.1)), (3, (-0.6, 0, -0.6)), (6, (-1.6, 0, 0.3)), (10, (0, 0, -0.1))],
        "spine": [(0, (0, 0, 0)), (3, (-0.1, 0, -0.35)), (6, (0.2, 0, 0.35)), (10, (0, 0, 0))],
    })
    action(rig, "ult", 20, {
        "arm.L": [(0, (0, 0, 0)), (7, (-2.9, 0, -0.3)), (11, (-2.9, 0, -0.3)), (14, (-0.6, 0, -0.5)), (20, (0, 0, 0))],
        "arm.R": [(0, (0, 0, 0)), (7, (-2.9, 0, 0.3)), (11, (-2.9, 0, 0.3)), (14, (-0.6, 0, 0.5)), (20, (0, 0, 0))],
        "spine": [(0, (0, 0, 0)), (7, (-0.25, 0, 0)), (14, (0.45, 0, 0)), (20, (0, 0, 0))],
        "leg.L": [(0, (0, 0, 0)), (14, (-0.5, 0, -0.2)), (20, (0, 0, 0))],
        "leg.R": [(0, (0, 0, 0)), (14, (0.3, 0, 0.2)), (20, (0, 0, 0))],
    }, {"hips": [(0, (0, 0, 0)), (7, (0, 0.12, 0)), (14, (0, -0.12, 0)), (20, (0, 0, 0))]})
    action(rig, "hit", 8, {
        "spine": [(0, (0, 0, 0)), (2, (-0.35, 0, 0.1)), (8, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (2, (-0.3, 0, 0)), (8, (0, 0, 0))],
        "arm.L": [(0, (0, 0, 0)), (2, (0.4, 0, -0.5)), (8, (0, 0, 0))],
        "arm.R": [(0, (0, 0, 0)), (2, (0.4, 0, 0.5)), (8, (0, 0, 0))],
    })


def main():
    for build in (marla, kenji, pip):
        reset()
        piece = build()
        rig = armature(piece.name, BONES)
        piece.build(parent=rig)
        clips(rig)
        export(f"crew_{piece.name}.glb", animations=True)


main()

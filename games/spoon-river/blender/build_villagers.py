"""Builds the three original townspeople met on Oak Hill (they are not characters of the book).

Exports (each rigged on 9 bones, clips: idle, talk):
  - sexton.glb : Tobias Crane, the old custodian, leaning on his rake
  - widow.glb  : Mrs. Wren, in mourning black, with a basket of asters
  - boy.glb    : Pip, the ferryman's boy, with a flat cap and a kite reel
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, action, armature, export, reset, rot, TAU  # noqa: E402

BONES = [
    ("root", (0, 0, 0), (0, 0, 0.2), None),
    ("hips", (0, 0, 0.84), (0, 0, 1.02), "root"),
    ("spine", (0, 0, 1.02), (0, 0, 1.38), "hips"),
    ("head", (0, 0, 1.38), (0, 0, 1.68), "spine"),
    ("arm.L", (0.21, 0, 1.31), (0.25, 0, 1.03), "spine"),
    ("forearm.L", (0.25, 0, 1.03), (0.25, -0.06, 0.78), "arm.L"),
    ("arm.R", (-0.21, 0, 1.31), (-0.25, 0, 1.03), "spine"),
    ("forearm.R", (-0.25, 0, 1.03), (-0.25, -0.06, 0.78), "arm.R"),
    ("prop", (-0.25, -0.08, 0.78), (-0.25, -0.08, 0.5), "forearm.R"),
]


def body(p, coat, trim, skin, hair, skirt=False, short=False, boot="33241b", pants="2a2a30"):
    """The shared figure: legs or a long skirt, torso, arms, head and face."""
    if skirt:
        p.tube((0, 0, 0.98), (0, 0, 0.05), 0.17, coat, r2=0.34, sides=16, bone="hips")
        p.torus((0, 0, 0.09), 0.335, 0.014, trim, seg=20, sides=5, bone="hips")
    else:
        for s in (1, -1):
            x = s * 0.10
            p.tube((x, 0, 0.86), (x, 0, 0.20), 0.078, pants, r2=0.060, sides=10, bone="hips")
            p.tube((x, 0, 0.24), (x, 0, 0.02), 0.062, boot, r2=0.068, sides=10, bone="hips")
            p.ball((x, -0.055, 0.048), (0.064, 0.108, 0.046), boot, seg=10, rings=6, bone="hips")
        p.tube((0, 0, 0.98), (0, 0, 0.74 if short else 0.60), 0.185, coat, r2=0.225, sides=14, bone="hips")
    p.tube((0, 0, 0.94), (0, 0, 1.34), 0.18, coat, r2=0.195, sides=14, bone="spine")
    p.torus((0, 0, 1.35), 0.10, 0.030, trim, seg=16, sides=6, bone="spine")
    for k in range(4):
        p.ball((0, -0.193 - k * 0.001, 1.26 - k * 0.085), 0.013, trim, seg=6, rings=4, bone="spine")
    for s, side in ((1, "L"), (-1, "R")):
        p.ball((s * 0.205, 0, 1.30), 0.075, coat, seg=10, rings=6, bone="spine")
        p.tube((s * 0.21, 0, 1.31), (s * 0.25, 0, 1.03), 0.062, coat, r2=0.055, sides=10, bone=f"arm.{side}")
        p.tube((s * 0.25, 0, 1.03), (s * 0.25, -0.055, 0.80), 0.053, coat, r2=0.046, sides=10, bone=f"forearm.{side}")
        p.torus((s * 0.25, -0.055, 0.805), 0.046, 0.012, trim, seg=10, sides=5, bone=f"forearm.{side}")
        p.ball((s * 0.25, -0.066, 0.755), 0.043, skin, seg=8, rings=6, bone=f"forearm.{side}")
    p.tube((0, 0, 1.34), (0, 0, 1.44), 0.058, skin, r2=0.054, sides=10, bone="head")
    p.ball((0, 0, 1.53), (0.122, 0.130, 0.145), skin, seg=16, rings=12, bone="head")
    for s in (1, -1):
        p.ball((s * 0.046, -0.117, 1.535), (0.016, 0.010, 0.018), "1c1a24", seg=8, rings=6, bone="head")
        p.box((s * 0.046, -0.121, 1.568), (0.042, 0.012, 0.010), hair, bone="head")
        p.ball((s * 0.122, 0.0, 1.525), (0.020, 0.024, 0.032), skin, seg=6, rings=4, bone="head")
    p.ball((0, -0.130, 1.512), (0.017, 0.024, 0.025), skin, seg=6, rings=4, bone="head")


def clips(rig, lean, right, left):
    """idle: breathing and a slow look around; talk: nods and an open left hand."""
    ru, rf, rp = right
    lu, lf = left
    action(rig, "idle", 96, {
        "spine": [(0, (lean, 0, 0)), (48, (lean + 0.03, 0, 0.02)), (96, (lean, 0, 0))],
        "head": [(0, (0.04, 0, 0)), (30, (0.02, 0, 0.26)), (52, (0.05, 0, 0.18)), (74, (0.03, 0, -0.22)), (96, (0.04, 0, 0))],
        "arm.L": [(0, (lu, 0, -0.06)), (48, (lu - 0.03, 0, -0.08)), (96, (lu, 0, -0.06))],
        "forearm.L": [(0, (lf, 0, 0)), (48, (lf - 0.04, 0, 0)), (96, (lf, 0, 0))],
        "arm.R": [(0, (ru, 0, 0.06)), (96, (ru, 0, 0.06))],
        "forearm.R": [(0, (rf, 0, 0)), (96, (rf, 0, 0))],
        "prop": [(0, (rp, 0, 0)), (96, (rp, 0, 0))],
    }, loc={"hips": [(0, (0, 0, 0)), (48, (0, 0, -0.010)), (96, (0, 0, 0))]})
    action(rig, "talk", 72, {
        "spine": [(0, (lean, 0, 0)), (24, (lean + 0.05, 0, -0.04)), (48, (lean + 0.02, 0, 0.04)), (72, (lean, 0, 0))],
        "head": [(0, (0.02, 0, 0)), (12, (0.12, 0, 0.05)), (24, (0.0, 0, -0.04)), (40, (0.10, 0, 0.08)), (56, (0.0, 0, -0.06)), (72, (0.02, 0, 0))],
        "arm.L": [(0, (-0.30, 0, -0.10)), (18, (-0.55, 0, -0.26)), (40, (-0.40, 0, -0.14)), (56, (-0.60, 0, -0.30)), (72, (-0.30, 0, -0.10))],
        "forearm.L": [(0, (-0.85, 0, 0)), (18, (-1.10, 0, -0.2)), (40, (-0.90, 0, 0)), (56, (-1.15, 0, -0.2)), (72, (-0.85, 0, 0))],
        "arm.R": [(0, (ru, 0, 0.06)), (72, (ru, 0, 0.06))],
        "forearm.R": [(0, (rf, 0, 0)), (72, (rf, 0, 0))],
        "prop": [(0, (rp, 0, 0)), (72, (rp, 0, 0))],
    })


def build_sexton():
    reset()
    rig = armature("sexton_rig", BONES)
    p = Piece("sexton", default_mat="cloth")
    white = "d9d5cb"
    body(p, "5a4a35", "8b7650", "e0b999", white, pants="3a3630")
    # leather apron, full beard, moustache and a battered wide hat
    p.box((0, -0.205, 0.86), (0.30, 0.022, 0.52), "6e4a2c", bevel=0.008, bone="hips")
    p.ball((0, -0.085, 1.435), (0.088, 0.062, 0.090), white, seg=12, rings=8, bone="head")
    p.ball((0, -0.128, 1.482), (0.060, 0.020, 0.014), white, seg=10, rings=5, bone="head")
    p.ball((0, 0.030, 1.545), (0.130, 0.125, 0.120), white, seg=12, rings=8, bone="head")
    p.ball((0, 0, 1.625), (0.245, 0.250, 0.016), "3d3226", seg=20, rings=6, r=rot(-0.06, 0, 0), bone="head")
    p.dome((0, 0.005, 1.62), (0.138, 0.148, 0.120), "3d3226", seg=16, rings=10, r=rot(-0.06, 0, 0), bone="head")
    # tall wooden rake planted beside him
    hx, hy = -0.25, -0.10
    p.tube((hx, hy, 0.02), (hx, hy, 1.62), 0.016, "7d5a34", sides=7, bone="prop")
    p.box((hx, hy, 1.63), (0.40, 0.030, 0.035), "694927", bevel=0.005, bone="prop")
    for k in range(7):
        p.tube((hx - 0.18 + k * 0.06, hy, 1.63), (hx - 0.18 + k * 0.06, hy - 0.075, 1.63), 0.008, "4a3520", sides=5, bone="prop")
    p.build(parent=rig)
    clips(rig, 0.07, (-0.10, -0.30, 0.33), (0.02, -0.25))
    export("sexton.glb", animations=True)


def build_widow():
    reset()
    rig = armature("widow_rig", BONES)
    p = Piece("widow", default_mat="cloth")
    black, lace = "2b2733", "6a5f7a"
    body(p, black, lace, "ecd0ba", "7d6f68", skirt=True)
    # shoulder shawl, bun, small bonnet with a violet ribbon
    p.tube((0, 0, 1.36), (0, 0, 1.12), 0.12, "3a3346", r2=0.262, sides=16, cap=False, bone="spine")
    p.torus((0, 0, 1.12), 0.258, 0.013, lace, seg=22, sides=5, bone="spine")
    p.ball((0, 0.035, 1.555), (0.130, 0.128, 0.125), "7d6f68", seg=14, rings=8, bone="head")
    p.ball((0, 0.150, 1.53), 0.056, "7d6f68", seg=10, rings=7, bone="head")
    p.dome((0, 0.035, 1.575), (0.142, 0.138, 0.112), black, seg=16, rings=9, bone="head")
    p.torus((0, 0.035, 1.578), 0.140, 0.011, "8a6fae", seg=20, sides=5, bone="head")
    # wicker basket of asters on the right arm
    bx, by, bz = -0.25, -0.15, 0.62
    p.tube((bx, by, bz - 0.07), (bx, by, bz + 0.06), 0.095, "8f6b3e", r2=0.130, sides=12, bone="prop")
    p.torus((bx, by, bz + 0.06), 0.130, 0.012, "b08a55", seg=16, sides=5, bone="prop")
    p.torus((bx, by, bz + 0.05), 0.120, 0.009, "8f6b3e", seg=14, sides=5, arc=math.pi, r=rot(math.pi * 0.5, 0, 0), bone="prop")
    colors = ("b79be0", "e8e2f4", "d98bb0", "f0d27a")
    for k in range(11):
        a, r = k * 2.4, 0.030 + 0.009 * k
        fx, fy = bx + math.cos(a) * r * 0.85, by + math.sin(a) * r * 0.85
        p.ball((fx, fy, bz + 0.10), (0.032, 0.032, 0.022), colors[k % 4], seg=7, rings=5, bone="prop")
        p.ball((fx, fy, bz + 0.120), 0.011, "e6b84a", seg=5, rings=4, bone="prop")
    p.build(parent=rig)
    clips(rig, 0.05, (-0.12, -0.62, 0.69), (-0.10, -0.70))
    export("widow.glb", animations=True)


def build_boy():
    reset()
    rig = armature("boy_rig", BONES)
    p = Piece("boy", default_mat="cloth")
    body(p, "4f6b7a", "d8c9a4", "f0cdae", "a5622f", short=True, pants="5a4a38")
    # red neckerchief, braces, freckles, flat cap and unruly hair
    p.torus((0, -0.005, 1.345), 0.108, 0.034, "b23a32", seg=16, sides=7, bone="spine")
    p.blade((0.02, -0.12, 1.33), (0.05, -0.20, 1.15), 0.045, "b23a32", thick=0.014, curve=0.02, bone="spine")
    for s in (1, -1):
        p.tube((s * 0.09, -0.17, 1.32), (s * 0.09, -0.19, 0.96), 0.011, "6b4a2a", sides=5, bone="spine")
        for k in range(3):
            p.ball((s * (0.060 + k * 0.014), -0.112, 1.498 + (k % 2) * 0.012), 0.0045, "b87a52", seg=5, rings=3, bone="head")
    p.ball((0, 0.028, 1.560), (0.135, 0.132, 0.125), "a5622f", seg=14, rings=9, bone="head")
    p.dome((0, 0.010, 1.590), (0.155, 0.165, 0.080), "7a6a52", seg=16, rings=8, r=rot(-0.10, 0, 0), bone="head")
    p.ball((0, -0.140, 1.595), (0.100, 0.075, 0.014), "665743", seg=14, rings=5, r=rot(0.12, 0, 0), bone="head")
    # a kite of brown paper held at his side
    kx, ky, kz = -0.27, -0.13, 0.66
    p.box((kx, ky, kz), (0.34, 0.012, 0.34), "d9b679", bevel=0.004, r=rot(0, math.pi / 4, 0), bone="prop")
    p.tube((kx, ky - 0.010, kz - 0.23), (kx, ky - 0.010, kz + 0.23), 0.007, "6b4a2a", sides=5, bone="prop")
    p.tube((kx - 0.23, ky - 0.010, kz), (kx + 0.23, ky - 0.010, kz), 0.007, "6b4a2a", sides=5, bone="prop")
    for k in range(4):
        p.ball((kx + math.sin(k * 1.4) * 0.03, ky, kz - 0.28 - k * 0.075), (0.032, 0.010, 0.014),
               "b23a32" if k % 2 else "4f6b7a", seg=7, rings=4, bone="prop")
    p.build(parent=rig)
    clips(rig, 0.02, (-0.06, -0.40, 0.44), (0.05, -0.20))
    export("boy.glb", animations=True)


if __name__ == "__main__":
    build_sexton()
    build_widow()
    build_boy()

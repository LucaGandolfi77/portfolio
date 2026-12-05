"""The Keeper: a small, original owl familiar with six gentle clips."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, action, armature, export, reset  # noqa: E402

FEATHER = "#8a5a36"
FEATHER_DARK = "#5f3a22"
CREAM = "#ead9b7"
GOLD = "#e0b35a"
BRASS = "#c9974a"
INK = "#2a1a10"
OXBLOOD = "#6e2a28"
JADE = "#4f8a72"


def build():
    reset()
    rig = armature("KeeperOwl", [
        ("root", (0, 0, 0), (0, 0, 0.08), None),
        ("body", (0, 0, 0.08), (0, 0, 0.36), "root"),
        ("head", (0, 0, 0.36), (0, 0, 0.64), "body"),
        ("eyes", (0, -0.12, 0.53), (0, -0.22, 0.53), "head"),
        ("beak", (0, -0.14, 0.47), (0, -0.26, 0.44), "head"),
        ("wing.L", (-0.18, 0, 0.38), (-0.42, -0.02, 0.2), "body"),
        ("wing.R", (0.18, 0, 0.38), (0.42, -0.02, 0.2), "body"),
        ("tail", (0, 0.12, 0.2), (0, 0.36, 0.04), "body"),
    ])

    owl = Piece("KeeperOwlMesh", "cloth")

    # Body and belly
    owl.ball((0, 0, 0.31), (0.29, 0.25, 0.33), FEATHER, seg=18, rings=12, bone="body")
    owl.ball((0, -0.17, 0.3), (0.18, 0.08, 0.24), CREAM, seg=16, rings=10, bone="body")
    owl.ball((0, 0.16, 0.3), (0.2, 0.1, 0.26), FEATHER_DARK, seg=14, rings=9, bone="body")

    # Head and face disc
    owl.ball((0, -0.02, 0.56), (0.27, 0.24, 0.25), FEATHER, seg=18, rings=12, bone="head")
    owl.ball((0, -0.19, 0.55), (0.22, 0.06, 0.2), CREAM, seg=18, rings=10, bone="head")
    owl.ball((0, -0.225, 0.56), (0.16, 0.03, 0.13), "#f4e6c8", seg=16, rings=8, bone="head")

    # Ear tufts
    owl.tube((-0.14, -0.01, 0.72), (-0.2, -0.01, 0.86), 0.075, FEATHER_DARK, r2=0.01, sides=7, bone="head")
    owl.tube((0.14, -0.01, 0.72), (0.2, -0.01, 0.86), 0.075, FEATHER_DARK, r2=0.01, sides=7, bone="head")

    # Eyes (weighted to the eyes bone so a blink can squint them)
    for sx in (-1, 1):
        owl.ball((sx * 0.09, -0.245, 0.59), (0.072, 0.035, 0.072), "#f8f0d8", seg=14, rings=8, bone="eyes")
        owl.ball((sx * 0.09, -0.275, 0.59), (0.043, 0.02, 0.043), GOLD, seg=14, rings=8, bone="eyes", mat="glow")
        owl.ball((sx * 0.09, -0.29, 0.59), (0.019, 0.012, 0.027), INK, seg=10, rings=6, bone="eyes")
        # Brass spectacles stay on the head, not on the blinking eye bone
        owl.torus((sx * 0.09, -0.285, 0.59), 0.075, 0.009, BRASS, seg=16, sides=5,
                  r=None, bone="head", mat="metal")
    owl.tube((-0.02, -0.29, 0.59), (0.02, -0.29, 0.59), 0.008, BRASS, sides=5, bone="head", mat="metal")
    owl.tube((-0.2, -0.27, 0.61), (-0.12, -0.26, 0.68), 0.009, BRASS, sides=5, bone="head", mat="metal")
    owl.tube((0.2, -0.27, 0.61), (0.12, -0.26, 0.68), 0.009, BRASS, sides=5, bone="head", mat="metal")

    # Beak
    owl.tube((0, -0.24, 0.5), (0, -0.31, 0.45), 0.045, "#a56b32", r2=0.006, sides=6, bone="beak", mat="metal")

    # Wings
    for sx, bone in ((-1, "wing.L"), (1, "wing.R")):
        owl.ball((sx * 0.27, -0.01, 0.32), (0.08, 0.18, 0.23), FEATHER_DARK,
                 seg=14, rings=10, bone=bone, r=None)
        for i in range(3):
            owl.blade(
                (sx * 0.28, 0.05 + i * 0.04, 0.24),
                (sx * 0.34, 0.18 + i * 0.04, 0.08 + i * 0.02),
                0.055,
                FEATHER,
                thick=0.012,
                bone=bone,
            )

    # Tail feathers
    for i in range(3):
        owl.blade(
            (0, 0.14 + i * 0.03, 0.22),
            (0.05 - i * 0.05, 0.42, 0.06 - i * 0.01),
            0.065,
            FEATHER_DARK if i % 2 else FEATHER,
            thick=0.012,
            bone="tail",
        )

    # Feet
    for sx in (-1, 1):
        owl.tube((sx * 0.1, -0.05, 0.02), (sx * 0.12, -0.16, 0.01), 0.025, GOLD,
                 r2=0.01, sides=6, bone="root", mat="metal")
    # Perch claw grip
    owl.torus((0, 0.0, 0.03), 0.1, 0.012, BRASS, seg=12, sides=5, r=None, bone="root", mat="metal")

    # Little scarf and bow tie
    owl.torus((0, -0.02, 0.42), 0.2, 0.045, OXBLOOD, seg=18, sides=6, bone="body", mat="cloth")
    owl.tube((0, -0.205, 0.36), (-0.07, -0.21, 0.32), 0.04, OXBLOOD, r2=0.005, sides=4, bone="body", mat="cloth")
    owl.tube((0, -0.205, 0.36), (0.07, -0.21, 0.32), 0.04, OXBLOOD, r2=0.005, sides=4, bone="body", mat="cloth")
    owl.ball((0, -0.21, 0.36), (0.025, 0.02, 0.025), BRASS, seg=8, rings=5, bone="body", mat="metal")

    # A tiny jade pin on the scarf
    owl.star((-0.14, -0.2, 0.4), 0.035, 0.012, JADE, points=5, bone="body", mat="jade")

    owl.build(parent=rig, name="KeeperOwlMesh")

    # Idle: soft breathing, a curious head turn, tiny wing settle.
    action(rig, "idle", 48, {
        "body": [(0, (0, 0, 0)), (12, (0.03, 0, 0.02)), (24, (0.05, 0, 0)), (36, (0.02, 0, -0.02)), (48, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (12, (0.02, 0.12, 0.03)), (24, (0, -0.08, -0.02)), (36, (0.03, 0.04, 0)), (48, (0, 0, 0))],
        "wing.L": [(0, (0, 0, 0)), (24, (0.03, 0, 0.04)), (48, (0, 0, 0))],
        "wing.R": [(0, (0, 0, 0)), (24, (-0.03, 0, -0.04)), (48, (0, 0, 0))],
        "tail": [(0, (0, 0, 0)), (24, (0.04, 0, 0)), (48, (0, 0, 0))],
    })

    # Blink: the eyes bone squashes for a few frames.
    action(rig, "blink", 36, {
        "body": [(0, (0, 0, 0)), (36, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (36, (0, 0, 0))],
    }, scale={
        "eyes": [(0, (1, 1, 1)), (4, (1, 0.08, 1)), (7, (1, 1, 1)), (36, (1, 1, 1))],
    })

    # Head tilt: curious, a little theatrical.
    action(rig, "headTilt", 48, {
        "head": [(0, (0, 0, 0)), (12, (0.08, 0.18, 0.22)), (24, (0.1, -0.16, -0.2)), (36, (0.02, 0.04, 0.08)), (48, (0, 0, 0))],
        "body": [(0, (0, 0, 0)), (24, (0.02, 0, 0.02)), (48, (0, 0, 0))],
        "beak": [(0, (0, 0, 0)), (24, (0.05, 0, 0)), (48, (0, 0, 0))],
    })

    # Hoot: chest out, beak opens, head bobs.
    action(rig, "hoot", 36, {
        "body": [(0, (0, 0, 0)), (8, (-0.05, 0, 0)), (16, (0.02, 0, 0)), (24, (-0.03, 0, 0)), (36, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (8, (-0.1, 0, 0)), (16, (0.08, 0, 0)), (24, (-0.04, 0, 0)), (36, (0, 0, 0))],
        "beak": [(0, (0, 0, 0)), (8, (0.35, 0, 0)), (16, (0, 0, 0)), (24, (0.2, 0, 0)), (36, (0, 0, 0))],
    }, scale={
        "beak": [(0, (1, 1, 1)), (8, (1.15, 1, 1.35)), (16, (1, 1, 1)), (36, (1, 1, 1))],
    })

    # Hop: a small joyful bounce with a wing flare.
    action(rig, "hop", 36, {
        "body": [(0, (0, 0, 0)), (8, (0.04, 0, 0)), (18, (-0.02, 0, 0)), (36, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (10, (0.03, 0, 0)), (20, (-0.03, 0, 0)), (36, (0, 0, 0))],
        "wing.L": [(0, (0, 0, 0)), (10, (0, 0, 0.55)), (22, (0, 0, -0.05)), (36, (0, 0, 0))],
        "wing.R": [(0, (0, 0, 0)), (10, (0, 0, -0.55)), (22, (0, 0, 0.05)), (36, (0, 0, 0))],
        "tail": [(0, (0, 0, 0)), (18, (0.15, 0, 0)), (36, (0, 0, 0))],
    }, loc={
        "root": [(0, (0, 0, 0)), (8, (0, 0, 0.2)), (18, (0, 0, 0)), (36, (0, 0, 0))],
    })

    # Sleep: head tucked, eyes shut, slow breathing.
    action(rig, "sleep", 96, {
        "body": [(0, (0.02, 0, 0)), (32, (0.06, 0, 0)), (64, (0.02, 0, 0)), (96, (0.02, 0, 0))],
        "head": [(0, (0.52, 0, 0.1)), (32, (0.58, 0, 0.12)), (64, (0.52, 0, 0.1)), (96, (0.52, 0, 0.1))],
        "wing.L": [(0, (0, 0, 0.06)), (96, (0, 0, 0.06))],
        "wing.R": [(0, (0, 0, -0.06)), (96, (0, 0, -0.06))],
    }, scale={
        "eyes": [(0, (1, 0.08, 1)), (96, (1, 0.08, 1))],
    })

    export("keeper_owl.glb", animations=True)


if __name__ == "__main__":
    build()
    print("Built keeper_owl.glb")

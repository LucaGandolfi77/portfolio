"""Builds the rigged and animated characters of Spoon River: Voices on the Hill.

Exports:
  - spirit.glb : Floating poetic Echo / Soul Wisp (3 bones, clips: hover, rise)
  - raven.glb  : Oak Hill cemetery raven (5 bones, clips: idle, caw)

The lantern-bearer lives in build_walker.py.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, action, armature, export, reset, rot, scale_m, TAU  # noqa: E402


# ---------------------------------------------------------------------------
# 2. SPIRIT ECHO — glowing poetic wisp hovering beside tombs & guiding paths
# ---------------------------------------------------------------------------

SPIRIT_BONES = [
    ("root", (0, 0, 0), (0, 0, 0.3), None),
    ("core", (0, 0, 0.9), (0, 0, 1.35), "root"),
    ("halo", (0, 0, 1.15), (0, 0, 1.45), "core"),
]


def build_spirit():
    reset()
    rig = armature("spirit_rig", SPIRIT_BONES)
    p = Piece("spirit", default_mat="glow")

    # Luminous inner heart & tapered spectral tail
    p.ball((0, 0, 1.15), (0.11, 0.11, 0.16), "fff3d1", seg=14, rings=10, glow=True, bone="core")
    p.tube((0, 0, 1.08), (0, 0, 0.42), 0.11, "b8d8f8", r2=0.015, sides=12, glow=True, bone="core")
    # Orbiting calligraphic spirit ribbons on halo bone
    for k in range(3):
        a = k * (TAU / 3.0)
        c1 = (math.cos(a) * 0.20, math.sin(a) * 0.20, 1.24)
        c2 = (math.cos(a + 1.3) * 0.26, math.sin(a + 1.3) * 0.26, 0.78)
        p.blade(c1, c2, 0.032, "e6c88a" if k == 0 else "9ec4e8", thick=0.008, curve=0.09, glow=True, bone="halo")
    p.torus((0, 0, 1.18), 0.22, 0.010, "e6c88a", seg=20, sides=5, r=rot(0.45, 0.25, 0), glow=True, bone="halo")

    p.build(parent=rig)

    action(rig, "hover", 48, {
        "core": [(0, (0, 0, 0)), (24, (0.06, 0, 0.2)), (48, (0, 0, 0))],
        "halo": [(0, (0, 0, 0)), (24, (0.12, 0.08, math.pi)), (48, (0, 0, TAU))],
    }, loc={
        "core": [(0, (0, 0, 0)), (24, (0, 0, 0.18)), (48, (0, 0, 0))],
    })

    action(rig, "rise", 36, {
        "core": [(0, (0, 0, 0)), (18, (0, 0, math.pi)), (36, (0, 0, TAU))],
        "halo": [(0, (0, 0, 0)), (18, (0.25, 0, -math.pi)), (36, (0, 0, -TAU))],
    }, loc={
        "core": [(0, (0, 0, 0)), (18, (0, 0, 0.45)), (36, (0, 0, 0.08))],
    })

    export("spirit.glb", animations=True)


# ---------------------------------------------------------------------------
# 3. OAK HILL RAVEN — perched sentinel on gates and monuments
# ---------------------------------------------------------------------------

RAVEN_BONES = [
    ("root", (0, 0, 0), (0, 0, 0.1), None),
    ("body", (0, 0, 0.16), (0, -0.1, 0.34), "root"),
    ("head", (0, -0.09, 0.34), (0, -0.16, 0.44), "body"),
    ("wing.L", (0.07, 0.0, 0.26), (0.10, 0.18, 0.16), "body"),
    ("wing.R", (-0.07, 0.0, 0.26), (-0.10, 0.18, 0.16), "body"),
]


def build_raven():
    reset()
    rig = armature("raven_rig", RAVEN_BONES)
    p = Piece("raven", default_mat="cloth")

    feather = "181b26"
    sheen = "252b3d"
    beak = "2a282c"
    eye = "f0c264"

    # Claws
    for s in (1, -1):
        p.tube((s * 0.04, 0, 0.15), (s * 0.04, -0.01, 0.01), 0.012, beak, sides=6, bone="root")
        p.tube((s * 0.04, 0.02, 0.01), (s * 0.04, -0.05, 0.01), 0.008, beak, sides=5, bone="root")
    # Body & tail
    p.ball((0, 0.01, 0.23), (0.085, 0.145, 0.095), feather, seg=12, rings=8, r=rot(0.45, 0, 0), bone="body")
    p.blade((0, 0.11, 0.17), (0, 0.32, 0.07), 0.065, sheen, thick=0.012, curve=-0.02, bone="body")
    # Folded wings
    for s, side in ((1, "L"), (-1, "R")):
        p.ball((s * 0.075, 0.04, 0.22), (0.032, 0.14, 0.07), sheen, seg=10, rings=6, r=rot(0.35, 0, s * -0.12), bone=f"wing.{side}")
    # Head, beak & amber eyes
    p.ball((0, -0.095, 0.355), (0.058, 0.068, 0.062), feather, seg=12, rings=8, bone="head")
    p.tube((0, -0.145, 0.352), (0, -0.255, 0.335), 0.022, beak, r2=0.004, sides=6, bone="head")
    for s in (1, -1):
        p.ball((s * 0.044, -0.125, 0.368), 0.011, eye, seg=6, rings=4, glow=True, bone="head")

    p.build(parent=rig)

    action(rig, "idle", 72, {
        "body": [(0, (0, 0, 0)), (36, (0.04, 0, 0)), (72, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (16, (0.05, 0.22, 0.35)), (34, (0.05, 0.22, 0.35)), (48, (-0.04, -0.18, -0.28)), (72, (0, 0, 0))],
    })

    action(rig, "caw", 36, {
        "body": [(0, (0, 0, 0)), (10, (-0.18, 0, 0)), (22, (-0.14, 0, 0)), (36, (0, 0, 0))],
        "head": [(0, (0, 0, 0)), (10, (-0.34, 0, 0)), (22, (-0.28, 0, 0)), (36, (0, 0, 0))],
        "wing.L": [(0, (0, 0, 0)), (10, (0.1, -0.45, -0.4)), (22, (0.05, -0.2, -0.2)), (36, (0, 0, 0))],
        "wing.R": [(0, (0, 0, 0)), (10, (0.1, 0.45, 0.4)), (22, (0.05, 0.2, 0.2)), (36, (0, 0, 0))],
    })

    export("raven.glb", animations=True)


if __name__ == "__main__":
    build_spirit()
    build_raven()

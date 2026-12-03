"""Gates, pads, cargo and markers. Every prop sits at the origin; `crate` is a unit cube on the ground
and `gate_race` matches the collider (half side 1.2 m, tube 0.14 m, post down to -4.2 m)."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import TAU, Piece, args, export, reset  # noqa: E402


def gate_race():
    p = Piece("gate_race")
    h = 1.2
    for side in (-1, 1):
        p.box((side * h, 0, 0), (0.24, 0.24, 2 * h - 0.24), "e8edf7", bevel=0.05)
        p.box((0, 0, side * h), (2 * h + 0.24, 0.24, 0.24), "e8edf7", bevel=0.05)
        for z in (-1, 1):
            p.box((side * h, 0, z * h), (0.3, 0.3, 0.3), "ff6bb0", bevel=0.06)
    p.box((0, 0, -2.7), (0.12, 0.12, 2.9), "3a4466")
    p.tube((0, 0, -4.2), (0, 0, -4.12), 0.5, "3a4466", sides=10)
    p.build()
    light = Piece("gate_light")     # its own node, so a passed gate can change colour
    for side in (-1, 1):
        for face in (-0.13, 0.13):
            light.box((side * h, face, 0), (0.07, 0.02, 2 * h - 0.34), "ffffff", glow=True)
            light.box((0, face, side * h), (2 * h - 0.34, 0.02, 0.07), "ffffff", glow=True)
    light.build()


def simple():
    p = Piece("gate_ring")
    p.ring((0, 0, 0), 1.4, 0.12, "9a7bff", segments=24, axis="Y")
    p.ring((0, 0, 0), 1.22, 0.03, "4de8ff", glow=True, segments=24, axis="Y")
    p.build()
    p = Piece("flag")
    p.tube((0, 0, 0), (0, 0, 2.2), 0.04, "c9d4ee")
    p.box((0.45, 0, 1.9), (0.9, 0.03, 0.55), "ff6bb0")
    p.build()
    p = Piece("pad")
    p.tube((0, 0, 0), (0, 0, 0.025), 1.05, "232b4a", sides=32)
    p.ring((0, 0, 0.03), 0.82, 0.05, "ffd166", glow=True, segments=32, sides=3)
    for x in (-0.22, 0.22):
        p.box((x, 0, 0.032), (0.1, 0.7, 0.006), "ffd166", glow=True)
    p.box((0, 0, 0.032), (0.34, 0.1, 0.006), "ffd166", glow=True)
    p.build()
    p = Piece("crate")
    p.box((0, 0, 0.5), (0.96, 0.96, 0.96), "9a6a40", bevel=0.03)
    for x in (-0.46, 0.46):
        for y in (-0.46, 0.46):
            p.box((x, y, 0.5), (0.08, 0.08, 1.0), "5d4028")
    for z in (0.04, 0.96):
        for y in (-0.47, 0.47):
            p.box((0, y, z), (1.0, 0.06, 0.08), "5d4028")
            p.box((y, 0, z), (0.06, 1.0, 0.08), "5d4028")
    p.build()
    p = Piece("cone")
    p.box((0, 0, 0.02), (0.4, 0.4, 0.04), "10131f")
    p.tube((0, 0, 0.04), (0, 0, 0.55), 0.15, "ff7a33", r2=0.02, sides=12)
    p.tube((0, 0, 0.2), (0, 0, 0.3), 0.108, "ffffff", r2=0.082, sides=12)
    p.build()
    p = Piece("tunnel")
    for i in range(4):
        p.ring((0, i * 0.9 - 1.35, 0), 1.3, 0.08, "35406a", segments=12, axis="Y")
        p.ring((0, i * 0.9 - 1.35, 0), 1.18, 0.025, "4de8ff", glow=True, segments=12, axis="Y")
    p.build()
    p = Piece("hoop")
    p.ring((0, 0, 0), 0.6, 0.05, "ffd166", glow=True, segments=20, axis="Y")
    p.build()
    p = Piece("ball")
    p.ball((0, 0, 0), (0.18, 0.18, 0.18), "e8edf7")
    for axis in "XYZ":
        p.ring((0, 0, 0), 0.178, 0.012, "ff6bb0", glow=True, segments=20, sides=4, axis=axis)
    p.build()
    p = Piece("package")
    p.box((0, 0, 0), (0.16, 0.2, 0.11), "c2925a", bevel=0.012)
    p.box((0, 0, 0), (0.165, 0.035, 0.115), "4de8ff")
    p.box((0, 0, 0), (0.035, 0.205, 0.115), "4de8ff")
    p.build()


def jumper():
    p = Piece("skydiver")            # belly down, arms and legs spread
    p.box((0, 0, 0), (0.45, 0.8, 0.26), "ff7a33", bevel=0.08)
    p.ball((0, 0.55, 0.05), (0.18, 0.18, 0.18), "e8edf7", subdivisions=1)
    p.box((0, -0.05, 0.2), (0.34, 0.5, 0.16), "35406a", bevel=0.05)
    for s in (-1, 1):
        p.tube((s * 0.2, 0.3, 0), (s * 0.75, 0.55, 0.12), 0.08, "ff7a33", sides=6)
        p.tube((s * 0.14, -0.35, 0), (s * 0.45, -0.95, 0.16), 0.1, "35406a", sides=6)
    p.build()
    p = Piece("canopy")
    for k in range(-3, 4):
        p.box((k * 0.52, 0, 3.1 - 0.07 * k * k), (0.5, 1.2, 0.14), "ff6bb0" if k % 2 else "ffd166", bevel=0.05)
    for s in (-1, 1):
        for x in (-1.4, 0.0, 1.4):
            p.tube((0, 0, 0.1), (x, s * 0.5, 3.0 - 0.1 * x * x), 0.012, "c9d4ee", sides=4)
    p.build()


args_data, out = args()
reset()
gate_race()
simple()
jumper()
export(out, "props.glb")

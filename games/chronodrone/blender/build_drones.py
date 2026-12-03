"""Six original drones, nose towards +Y (the game's -Z), origin at the centre of mass.
Each `drone_<id>` has children prop_fl/fr/bl/br, cam and led; `drone_<id>_lod1` is a light stand-in.
Parts are named `<id>.<part>` because glTF node names must be unique."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import TAU, Piece, args, empty, export, reset  # noqa: E402

LOOKS = {   # frame, canopy, props, ducted, blades
    "whoop": ("1b2440", "ffd166", "4de8ff", True, 4),
    "freestyle": ("2a3350", "ff6bb0", "4de8ff", False, 3),
    "racer": ("14161f", "ff5438", "ffd166", False, 3),
    "cinelifter": ("232b3d", "e8edf7", "9a7bff", True, 3),
    "longrange": ("26332f", "7be08a", "c9d4ee", False, 2),
    "courier": ("39405c", "4de8ff", "ff6bb0", False, 3),
}


def drone(spec):
    name, diagonal = spec["id"], spec["size"]
    frame, canopy, blade, ducted, blades = LOOKS[name]
    s = diagonal / 0.22                  # everything is drawn for a 220 mm frame
    reach = 0.0778 * s * 1.8             # motor offset on each axis
    radius = reach * (0.46 if not ducted else 0.55)
    root = empty("drone_" + name)

    body = Piece(name + ".body")
    body.box((0, 0, 0), (0.11 * s, 0.19 * s, 0.016 * s), frame, bevel=0.005 * s)
    body.box((0, 0, 0.036 * s), (0.09 * s, 0.17 * s, 0.01 * s), frame, bevel=0.003 * s)
    for x in (-1, 1):
        for y in (-1, 1):
            body.tube((x * 0.032 * s, y * 0.062 * s, 0), (x * 0.032 * s, y * 0.062 * s, 0.036 * s), 0.005 * s, "c9d4ee", sides=6)
    body.ball((0, -0.012 * s, 0.05 * s), (0.044 * s, 0.07 * s, 0.028 * s), canopy)
    body.box((0, -0.03 * s, 0.083 * s), (0.056 * s, 0.1 * s, 0.026 * s), "2f6fd6" if name != "courier" else "a8763f", bevel=0.006 * s)
    body.box((0, -0.03 * s, 0.083 * s), (0.06 * s, 0.014 * s, 0.03 * s), "10131f")
    body.tube((0, -0.085 * s, 0.045 * s), (0, -0.14 * s, 0.1 * s), 0.004 * s, "10131f", sides=6)
    body.ball((0, -0.14 * s, 0.1 * s), (0.011 * s, 0.011 * s, 0.015 * s), canopy, subdivisions=1)
    for x in (-1, 1):
        for y in (-1, 1):
            motor = (x * reach, y * reach, 0)
            body.tube((x * 0.04 * s, y * 0.06 * s, 0), motor, 0.011 * s, frame, sides=6)
            body.tube((x * reach, y * reach, -0.006 * s), (x * reach, y * reach, 0.024 * s), 0.022 * s, "c9d4ee", sides=10)
            body.tube((x * reach, y * reach, 0.024 * s), (x * reach, y * reach, 0.048 * s), 0.005 * s, "10131f", sides=6)
            body.box((x * reach, y * reach, -0.012 * s), (0.016 * s, 0.016 * s, 0.01 * s),
                     "4de8ff" if y > 0 else "ff5470", glow=True)
            if ducted:
                body.ring((x * reach, y * reach, 0.036 * s), radius * 1.05, 0.007 * s, canopy, segments=16, sides=4)
    body.build(root)

    led = Piece(name + ".led")
    led.box((0, -0.098 * s, 0.018 * s), (0.05 * s, 0.008 * s, 0.01 * s), "ffd166", glow=True)
    led.build(root)

    cam = Piece(name + ".cam")
    cam.box((0, 0, 0), (0.046 * s, 0.034 * s, 0.042 * s), "10131f", bevel=0.006 * s)
    cam.tube((0, 0.012 * s, 0), (0, 0.03 * s, 0), 0.016 * s, "39405c", sides=12)
    cam.tube((0, 0.03 * s, 0), (0, 0.032 * s, 0), 0.011 * s, "4de8ff", glow=True, sides=12)
    cam.build(root, (0, 0.108 * s, 0.026 * s))

    for key, x, y in (("fl", -1, 1), ("fr", 1, 1), ("bl", -1, -1), ("br", 1, -1)):
        prop = Piece(f"{name}.prop_{key}")
        prop.tube((0, 0, -0.004 * s), (0, 0, 0.006 * s), 0.008 * s, canopy, sides=8)
        for i in range(blades):
            a = i / blades * TAU
            r = radius * 0.55
            prop.box((math.cos(a) * r, math.sin(a) * r, 0), (radius * 0.9, 0.016 * s, 0.003 * s), blade,
                     turn=("Z", a))
        prop.build(root, (x * reach, y * reach, 0.046 * s))

    lod = Piece("drone_%s_lod1" % name)
    lod.box((0, 0, 0.02 * s), (0.1 * s, 0.18 * s, 0.05 * s), canopy)
    for turn in (math.pi / 4, -math.pi / 4):
        lod.box((0, 0, 0), (reach * 2.8, 0.022 * s, 0.014 * s), frame, turn=("Z", turn))
    for x in (-1, 1):
        for y in (-1, 1):
            lod.ring((x * reach, y * reach, 0.044 * s), radius, 0.004 * s, blade, segments=10, sides=3)
    lod.build()


data, out = args()
reset()
for spec in data["drones"]:
    drone(spec)
export(out, "drones.glb")

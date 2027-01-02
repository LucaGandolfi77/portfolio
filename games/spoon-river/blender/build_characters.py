"""Builds raven.glb: the Oak Hill cemetery raven (5 bones, clips: idle, caw).

The lantern-bearer lives in build_walker.py, the townspeople in build_villagers.py, the spirits in build_spirits.py.
"""
import math
import os
import sys

from mathutils import Vector

sys.path.insert(0, os.path.dirname(__file__))
from build_walker import Sculpt, gauss, mix, shade, smooth  # noqa: E402
from common import action, armature, compact, export, out_dir, reset, rot, TAU  # noqa: E402
from kit import finish_person  # noqa: E402


# ---------------------------------------------------------------------------
# OAK HILL RAVEN - perched sentinel on gates and monuments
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
    p = Sculpt("raven", default_mat="feather")
    p.look = "feather"
    coal, blue, violet, horn = "171922", "2c3654", "2e2746", "24232a"

    # body, neck and skull in one skin; the throat hackles stand out a little
    path = [(0, 0.150, 0.170), (0, 0.105, 0.190), (0, 0.040, 0.215), (0, -0.020, 0.250), (0, -0.062, 0.300), (0, -0.088, 0.342), (0, -0.112, 0.368), (0, -0.146, 0.370), (0, -0.168, 0.366)]
    wide = [0.022, 0.054, 0.080, 0.084, 0.064, 0.051, 0.052, 0.038, 0.016]
    gleam = lambda t, a, q: mix(mix(coal, blue, 0.35 + 0.45 * max(0, math.cos(a * 1.0 + 1.4)) + 0.2 * math.sin(q.y * 190 + a * 5)), violet, 0.5 * gauss(t, 0.5, 0.12))
    ruff = lambda t, a: 0.05 * math.sin(a * 9 + t * 60) * gauss(t, 0.52, 0.12) + 0.018 * math.sin(a * 13 + t * 45)
    p.sweep(path, wide, gleam, lambda t, q: {"body": 1 - smooth(0.50, 0.68, t), "head": smooth(0.50, 0.68, t) + 1e-3}, seg=20, sub=4, flat=1.06, side=(1, 0, 0), wave=ruff)

    # bill: a strong arched upper half over the lower, bristles at its root
    p.sweep([(0, -0.140, 0.378), (0, -0.178, 0.381), (0, -0.218, 0.374), (0, -0.248, 0.358), (0, -0.258, 0.345)], [0.018, 0.0195, 0.0165, 0.010, 0.0015], lambda t, a, q: shade(horn, 1.2 + 0.4 * math.sin(a)), "head", seg=10, sub=3, flat=0.85, side=(1, 0, 0), mat="leather")
    p.sweep([(0, -0.145, 0.358), (0, -0.190, 0.357), (0, -0.240, 0.349)], [0.013, 0.0125, 0.002], horn, "head", seg=8, sub=3, flat=0.6, side=(1, 0, 0), mat="leather")
    for k in range(7):
        a = -1.2 + 2.4 * k / 6
        p.sweep([(math.sin(a) * 0.020, -0.145, 0.376 + math.cos(a) * 0.014), (math.sin(a) * 0.024, -0.168, 0.376 + math.cos(a) * 0.019), (math.sin(a) * 0.018, -0.196, 0.374 + math.cos(a) * 0.014)], [0.004, 0.005, 0.0006], coal, "head", seg=5, sub=2)
    for s in (1, -1):
        p.ball((s * 0.0405, -0.135, 0.382), (0.0068, 0.0088, 0.0088), "0c0a0a", seg=12, rings=8, mat="leather", bone="head")
        p.ball((s * 0.0458, -0.1385, 0.3855), (0.0016, 0.0022, 0.0022), "f0c264", seg=6, rings=4, glow=True, bone="head")

    def feather(a, b, width, colour, bone, side, bow=0.0, thick=0.16):
        a, b = Vector(a), Vector(b)
        pts = [tuple(a.lerp(b, t) + Vector((0, 0, bow * math.sin(math.pi * t)))) for t in (0, 0.35, 0.72, 0.93, 1)]
        p.sweep(pts, [width * 0.35, width * 0.9, width, width * 0.62, width * 0.10], lambda t, an, q: shade(mix(colour, blue, 0.35 * gauss(math.cos(an), 0, 0.35)), 0.8 + 0.5 * t), bone, seg=8, sub=2, flat=thick, side=side)

    for k in (-3, 3, -2, 2, -1, 1, 0):       # wedge-shaped tail
        feather((k * 0.006, 0.120, 0.180 + 0.002 * (3 - abs(k))), (k * 0.019, 0.335 - abs(k) * 0.016, 0.085 + 0.003 * (3 - abs(k))), 0.021, coal, "body", (1, 0, 0), 0.008)
    for s, n in ((1, "L"), (-1, "R")):
        wing = f"wing.{n}"
        out = lambda x, y, z: (s * x, y, z)
        # the shoulder, then long primaries, secondaries and two rows of coverts laid like shingles
        p.sweep([out(0.050, -0.062, 0.292), out(0.078, -0.030, 0.272), out(0.086, 0.035, 0.242), out(0.072, 0.110, 0.205), out(0.050, 0.165, 0.178)], [0.018, 0.046, 0.058, 0.046, 0.016],
                lambda t, a, q: mix(coal, blue, 0.45 + 0.3 * math.sin(q.y * 160 + q.z * 120)), wing, seg=12, sub=3, flat=0.34, side=(0, 0.35, 1))
        for k in range(5):
            feather(out(0.088, 0.030 + 0.010 * k, 0.222 - 0.012 * k), out(0.040 + 0.006 * k, 0.290 - 0.024 * k, 0.118 - 0.006 * k), 0.016, coal, wing, (0, 0.35, 1), -0.004)
        for k in range(5):
            feather(out(0.098, 0.005 + 0.012 * k, 0.262 - 0.016 * k), out(0.068 + 0.004 * k, 0.190 - 0.016 * k, 0.190 - 0.022 * k), 0.017, mix(coal, violet, 0.4), wing, (0, 0.35, 1), 0.004)
        for k in range(6):
            feather(out(0.092, -0.045 + 0.010 * k, 0.285 - 0.014 * k), out(0.099, 0.062 + 0.006 * k, 0.262 - 0.020 * k), 0.015, mix(coal, blue, 0.5), wing, (0, 0.35, 1), 0.003)
        # feathered thigh, scaled leg, three toes forward and one back
        p.sweep([out(0.040, 0.012, 0.195), out(0.042, 0.004, 0.150), out(0.041, 0.000, 0.108)], [0.036, 0.027, 0.010], coal, "root", seg=10, sub=3, wave=lambda t, a: 0.10 * math.sin(a * 5 + t * 20))
        scaled = lambda t, a, q: shade(horn, 1.0 + 0.35 * math.sin(t * 50))
        p.sweep([out(0.041, 0.000, 0.120), out(0.041, 0.006, 0.060), out(0.041, 0.000, 0.012)], [0.0078, 0.0068, 0.0080], scaled, "root", seg=7, sub=3, mat="leather")
        for a in (-0.42, 0.0, 0.42, math.pi):
            d = Vector((math.sin(a), -math.cos(a), 0))
            l = 0.058 if a != math.pi else 0.040
            c = Vector(out(0.041, 0.0, 0.011))
            p.sweep([tuple(c), tuple(c + d * l * 0.5 + Vector((0, 0, 0.003))), tuple(c + d * l + Vector((0, 0, -0.003))), tuple(c + d * (l + 0.017) + Vector((0, 0, -0.009)))], [0.0070, 0.0062, 0.0052, 0.0008], scaled, "root", seg=6, sub=2, mat="leather")

    obj = p.build(parent=rig)
    finish_person(obj, "raven", 512, keep=0.7)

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
    compact(os.path.join(out_dir(), "raven.glb"))


if __name__ == "__main__":
    build_raven()

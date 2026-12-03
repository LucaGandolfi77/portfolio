"""Eras I: one .glb per open-air world, built from the same data the collisions use
(src/worlds/<id>.js). Nodes: kit_ground, kit_scenery_<n>, actor_<kind>."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import TAU, Piece, args, at, export, reset  # noqa: E402

data, out = args()


def box(p, x, y, z, w, h, d, color, **kw):
    """centre x, base y, centre z; width, height, depth in the game's axes."""
    p.box(at(x, y + h / 2, z), (w, d, h), color, **kw)


def tube(p, a, b, r, color, **kw):
    p.tube(at(*a), at(*b), r, color, **kw)


def ground(p, level, rng):
    shades = {"giza": ("d2a867", "cda162", "d8b06f"), "colosseum": ("c8a97e", "c2a276", "cdb086"),
              "fjord": ("15384a", "17405a", "123246"), "kyoto": ("2a2438", "302a40", "262034")}[level["id"]]
    n, W = 16, level["size"]["width"] + 60
    for i in range(n):
        for j in range(n):
            box(p, -W / 2 + (i + .5) * W / n, -0.2, -W / 2 + (j + .5) * W / n, W / n, 0.2, W / n, rng.choice(shades))
    s = level["spawn"]
    p.ring(at(s["x"], 0.04, s["z"]), 0.9, 0.06, "ffd166", glow=True, segments=24, sides=4)


def pyramid(p, o, rng):
    steps = 6
    for i in range(steps):
        side, h = o["w"] * (1 - i / steps), o["h"] / steps
        box(p, o["x"], i * h, o["z"], side, h, side, rng.choice(("c9a46a", "bf985c", "d3b078")), bevel=0.15)
        box(p, o["x"], (i + 1) * h - 0.12, o["z"] + side / 2 + 0.01, side * 0.96, 0.1, 0.05, "9c7a46")
    box(p, o["x"], o["h"], o["z"], 0.8, 0.5, 0.8, "ffd166", glow=True)
    if o["h"] < 8:        # the one still going up: a ramp and a crane
        tube(p, (o["x"] - o["w"], 0.2, o["z"]), (o["x"] - o["w"] / 2, o["h"] * 0.5, o["z"]), 0.8, "a98750", sides=4)
        tube(p, (o["x"], o["h"], o["z"]), (o["x"] - 2, o["h"] + 4, o["z"]), 0.12, "6b4a2c", sides=5)


def obelisk(p, o, rng):
    x, z, w, h = o["x"], o["z"], o["w"], o["h"]
    tube(p, (x, 0, z), (x, h - w, z), w * 0.68, "b8925a", sides=4, r2=w * 0.5)
    tube(p, (x, h - w, z), (x, h, z), w * 0.5, "ffd166", sides=4, r2=0.02, glow=True)
    for k in range(6):
        box(p, x, 1 + k * 1.2, z + w * 0.5, w * 0.3, 0.4, 0.04, "7a5a30")


def block(p, o, rng):
    box(p, o["x"], o.get("y", 0), o["z"], o["w"], o["h"], o["d"], "b9a07c", bevel=0.12)


def column(p, o, rng):
    x, z, w, h = o["x"], o["z"], o["w"], o["h"]
    box(p, x, 0, z, w, 0.5, w, "bba98a")
    tube(p, (x, 0.5, z), (x, h - 0.6, z), w * 0.4, "d8c8a8", sides=10)
    box(p, x, h - 0.6, z, w, 0.6, w, "cdbb9a", bevel=0.12)


def arena(p, level):
    """lintels joining the columns, a second storey and the banners"""
    cols = [o for o in level["props"] if o["kind"] == "column"]
    for i, a in enumerate(cols):
        b = cols[(i + 1) % len(cols)]
        for y in (13.4, 17.5):
            tube(p, (a["x"], y, a["z"]), (b["x"], y, b["z"]), 0.55, "c4b292", sides=4)
        tube(p, (a["x"], 14, a["z"]), (a["x"], 17.5, a["z"]), 0.5, "cdbb9a", sides=6)
        if i % 2:
            box(p, a["x"] * 0.96, 8, a["z"] * 0.96, 0.9, 4, 0.9, "a8323a")


def rope(p, o, rng):
    x, y, z, w = o["x"], o["y"], o["z"], o["w"]
    tube(p, (x - w / 2, y + 0.07, z), (x + w / 2, y + 0.07, z), 0.07, "6b4a2c", sides=5)
    for k in range(-6, 7):
        box(p, x + k * w / 14, y - 0.5, z, 1.4, 0.5, 0.05, "b03a40" if k % 2 else "e8dcc0")


def cliff(p, o, rng):
    for i in range(14):
        z = o["z"] - o["d"] / 2 + (i + .5) * o["d"] / 14
        h = o["h"] * rng.uniform(0.82, 1.15)
        box(p, o["x"], 0, z, o["w"] * rng.uniform(0.9, 1.0), h, o["d"] / 14 + 0.3, rng.choice(("4a5666", "3f4a58", "566274")), bevel=0.8)
        box(p, o["x"], h, z, o["w"] * 0.8, 0.5, o["d"] / 15, "d8e6f0")
    for k in range(5):      # aurora ribbons high above
        tube(p, (o["x"] * 0.9, 38 + k, -50 + k * 22), (o["x"] * 0.75, 41 - k * .6, -30 + k * 22), 0.25, "5dffb0" if k % 2 else "7a8bff", glow=True, sides=4)


def rock(p, o, rng):
    x, z, w, h = o["x"], o["z"], o["w"], o["h"]
    for i in range(4):
        s = w * (1 - i * 0.12)
        box(p, x + rng.uniform(-.2, .2), i * h / 4, z + rng.uniform(-.2, .2), s, h / 4 + 0.1, s, rng.choice(("3f4a58", "4a5666")), bevel=0.5)
    box(p, x, h, z, w * 0.5, 0.2, w * 0.5, "d8e6f0")


def longship(p, o, rng):
    x, z = o["x"], o["z"]
    box(p, x, 0.1, z, 3, 0.9, 9, "6b4a2c", bevel=0.35)
    for s in (-1, 1):
        tube(p, (x, 0.5, z + s * 4.2), (x, 2.6, z + s * 6), 0.4, "5a3d22", sides=6, r2=0.15)
    tube(p, (x, 1, z), (x, 7, z), 0.14, "4a321c", sides=6)
    for k in range(5):
        box(p, x - 2 + k, 3.2, z + 0.15, 1.0, 3.2, 0.08, "a8323a" if k % 2 else "e8dcc0")
    for k in range(6):
        for s in (-1, 1):
            p.ring(at(x + s * 1.55, 0.9, z - 3.5 + k * 1.4), 0.4, 0.1, "c9a24a", segments=10, sides=4, axis="X")


def falls(p, o, rng):
    for k in range(9):
        box(p, o["x"] + rng.uniform(0, .2), 0, o["z"] + (k - 4) * 0.8, 0.15, o["h"] * rng.uniform(.9, 1), 0.55, rng.choice(("bfe8ff", "e6f7ff", "8fd0f0")), glow=True)
    for _ in range(14):
        p.ball(at(o["x"] + rng.uniform(0, 2.5), 0.2, o["z"] + rng.uniform(-4, 4)), (0.7, 0.7, 0.35), "e6f7ff", subdivisions=1)


def pagoda(p, o, rng):
    x, z = o["x"], o["z"]
    for i in range(o["tiers"]):
        w = o["w"] * (1 - i * 0.13)
        box(p, x, i * 4, z, w * 0.72, 3.2, w * 0.72, "8a3138")
        box(p, x, i * 4 + 3.2, z, w * 1.25, 0.3, w * 1.25, "232038", bevel=0.1)
        box(p, x, i * 4 + 3.5, z, w * 0.9, 0.5, w * 0.9, "322e4e", bevel=0.2)
        for s in (-1, 1):
            box(p, x + s * w * 0.2, i * 4 + 1, z + w * 0.37, w * 0.16, 1.4, 0.05, "ffd166", glow=True)
    tube(p, (x, o["tiers"] * 4, z), (x, o["tiers"] * 4 + 3, z), 0.15, "ffd166", sides=6, glow=True)


def torii(p, o, rng):
    x, z = o["x"], o["z"]
    for s in (-1, 1):
        tube(p, (x + s * 2.6, 0, z), (x + s * 2.6, 4.5, z), 0.25, "d0453a", sides=10)
        p.ball(at(x + s * 2.0, 3.7, z), (0.22, 0.22, 0.3), "ffb060", glow=True, subdivisions=1)
    box(p, x, 4.4, z, 6.8, 0.35, 0.55, "d0453a", bevel=0.06)
    box(p, x, 4.75, z, 7.4, 0.25, 0.65, "1c1830", bevel=0.06)


def tree(p, o, rng):
    x, z = o["x"], o["z"]
    tube(p, (x, 0, z), (x, 2.6, z), 0.3, "4a321c", sides=7, r2=0.18)
    for _ in range(9):
        p.ball(at(x + rng.uniform(-1, 1), rng.uniform(2.8, 4), z + rng.uniform(-1, 1)), (0.75, 0.75, 0.6),
               rng.choice(("ff9ec4", "ffc2da", "f283b0")), subdivisions=1)
    for _ in range(10):
        box(p, x + rng.uniform(-3, 3), 0.01, z + rng.uniform(-3, 3), 0.14, 0.01, 0.14, "ffc2da")


def water(p, o, rng):
    box(p, o["x"], 0.0, o["z"], o["w"], 0.03, o["d"], "2f7f9a")
    for _ in range(40):
        box(p, o["x"] + rng.uniform(-.45, .45) * o["w"], 0.035, o["z"] + rng.uniform(-.48, .48) * o["d"], 1.6, 0.01, 0.12, "8fd0e0")
    for _ in range(30):
        x, z = o["x"] + o["w"] / 2 + rng.uniform(0, 2), o["z"] + rng.uniform(-.5, .5) * o["d"]
        tube(p, (x, 0, z), (x + rng.uniform(-.3, .3), rng.uniform(.6, 1.4), z), 0.05, "6f8a3a", sides=4)


# actors are modelled at the origin with the nose towards -Z
def felucca(p, rng):
    box(p, 0, -2.4, 0, 1.6, 0.6, 4.5, "6b4a2c", bevel=0.25)
    tube(p, (0, -2, 0), (0, 1.6, 0), 0.09, "4a321c", sides=6)
    tube(p, (0.05, 1.5, -1.8), (0.05, -1.2, 1.2), 0.5, "f0e6d0", sides=3, r2=0.05)


def chariot(p, rng):
    box(p, 0, -1.6, 0.4, 1.2, 0.8, 0.9, "a8323a", bevel=0.12)
    for s in (-1, 1):
        p.ring(at(s * 0.75, -1.65, 0.5), 0.5, 0.07, "c9a24a", segments=10, sides=4, axis="X")
        box(p, s * 0.45, -1.6, -1.4, 0.5, 0.8, 1.2, "f0e6d0" if s < 0 else "4a321c", bevel=0.2)
        box(p, s * 0.45, -1.0, -2.1, 0.25, 0.6, 0.45, "f0e6d0" if s < 0 else "4a321c", bevel=0.08)
    tube(p, (0, -0.9, 0.4), (0, 0.1, 0.4), 0.2, "c9a24a", sides=7)
    p.ball(at(0, 0.35, 0.4), (0.2, 0.2, 0.2), "d9a57c", subdivisions=1)


def raven(p, rng):
    p.ball(at(0, 0, 0), (0.22, 0.5, 0.2), "15151f", subdivisions=1)
    p.ball(at(0, 0.1, -0.5), (0.14, 0.16, 0.14), "15151f", subdivisions=1)
    box(p, 0, 0.04, -0.72, 0.07, 0.07, 0.2, "c9a24a")
    for s in (-1, 1):
        box(p, s * 0.6, 0.02, 0.05, 0.95, 0.05, 0.35, "22222e")


def lantern(p, rng):
    p.ball(at(0, 0, 0), (0.55, 0.55, 0.7), "ffb060", glow=True)
    for y in (-0.75, 0.65):
        box(p, 0, y, 0, 0.55, 0.12, 0.55, "4a1c22")


PROPS = dict(pyramid=pyramid, obelisk=obelisk, block=block, column=column, rope=rope, cliff=cliff, rock=rock,
             longship=longship, falls=falls, pagoda=pagoda, torii=torii, tree=tree, water=water)
ACTORS = dict(felucca=felucca, chariot=chariot, raven=raven, lantern=lantern)

for level in data["worlds"]:
    reset()
    rng = random.Random(level["id"])
    g = Piece("kit_ground")
    ground(g, level, rng)
    g.build()
    kinds = {}
    for o in level["props"]:
        kinds.setdefault(o["kind"], []).append(o)
    for kind, items in kinds.items():      # one chunk, and one draw call or two, per kind
        piece = Piece(f"kit_{kind}")
        for o in items:
            PROPS[kind](piece, o, rng)
        if kind == "column":
            arena(piece, level)
        piece.build()
    for kind in sorted({a["kind"] for a in level["actors"]}):
        piece = Piece(f"actor_{kind}")
        ACTORS[kind](piece, rng)
        piece.build()
    export(out, f"world_{level['id']}.glb")

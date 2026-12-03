"""Hangar 2089: shell, furniture, drone bays and the machine around the crack in time.
Sizes and positions come from src/worlds/hangar.js, in the game's axes (see common.at)."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import TAU, Piece, args, at, export, reset  # noqa: E402

data, out = args()
L = data["level"]
W, D, H = L["size"]["width"], L["size"]["depth"], L["size"]["height"]
rng = random.Random(2089)
reset()


def box(piece, x, y, z, sx, sy, sz, color, **kw):
    """sx, sy, sz are width, height, depth in the game's axes."""
    piece.box(at(x, y, z), (sx, sz, sy), color, **kw)


floor = Piece("kit_floor")
nx, nz = 12, 9
for i in range(nx):
    for j in range(nz):
        x, z = -W / 2 + (i + 0.5) * W / nx, -D / 2 + (j + 0.5) * D / nz
        box(floor, x, -0.1, z, W / nx - 0.06, 0.2, D / nz - 0.06, rng.choice(("222c4d", "263154", "1f2846")))
box(floor, 0, -0.22, 0, W, 0.04, D, "0b0f1f")
for x in (-3.2, 3.2):          # runway strips towards the crack
    for k in range(10):
        box(floor, x, 0.005, 12 - k * 3, 0.16, 0.01, 1.6, "4de8ff", glow=True)
for k in range(30):            # hazard stripe in front of the crack
    box(floor, -7.25 + k * 0.5, 0.005, -15.5, 0.25, 0.01, 0.5, "ffd166")
floor.build()

walls = Piece("kit_walls")
for side in (-1, 1):
    box(walls, 0, H / 2, side * (D / 2 + 0.2), W, H, 0.4, "1a2340")
    box(walls, side * (W / 2 + 0.2), H / 2, 0, 0.4, H, D, "172039")
for i in range(11):
    x = -W / 2 + 3 + i * (W - 6) / 10
    for side in (-1, 1):
        box(walls, x, H / 2, side * (D / 2 - 0.1), 0.3, H, 0.2, "2b3660")
for side in (-1, 1):
    for k in range(7):
        z = -D / 2 + 4 + k * 6
        box(walls, side * (W / 2 - 0.1), 9.5, z, 0.12, 3.2, 3.4, "0a1030")
        box(walls, side * (W / 2 - 0.17), 9.5, z, 0.04, 0.08, 3.4, "4de8ff", glow=True)
        for _ in range(7):
            box(walls, side * (W / 2 - 0.17), rng.uniform(8.1, 10.9), z + rng.uniform(-1.5, 1.5), 0.03, 0.07, 0.07, "ffffff", glow=True)
walls.build()

trusses = Piece("kit_trusses")
for k in range(5):
    z = -D / 2 + 4 + k * 9
    for y in (H - 0.15, H - 1.0):
        trusses.tube(at(-W / 2, y, z), at(W / 2, y, z), 0.1, "46528a", sides=6)
    for i in range(20):
        a, b = -W / 2 + i * W / 20, -W / 2 + (i + 1) * W / 20
        low, high = (H - 1.0, H - 0.15) if i % 2 else (H - 0.15, H - 1.0)
        trusses.tube(at(a, low, z), at(b, high, z), 0.05, "35406a", sides=5)
    for side in (-1, 1):
        box(trusses, side * (W / 2 - 0.45), H / 2, z, 0.5, H, 0.5, "35406a", bevel=0.08)
        box(trusses, side * (W / 2 - 0.74), H * 0.42, z, 0.06, H * 0.55, 0.12, "ffd166", glow=True)
    for x in (-18, 0, 18):
        box(trusses, x, H - 1.15, z, 3.2, 0.12, 0.5, "dfeaff", glow=True)
trusses.build()

furniture = Piece("kit_furniture")
for s in L["solids"]:
    x, z, w, d, h = s["x"], s["z"], s["w"], s["d"], s["h"]
    if s["kind"] == "bench":
        box(furniture, x, h - 0.08, z, w, 0.16, d, "8a5f3c", bevel=0.03)
        for dx in (-1, 1):
            for dz in (-1, 1):
                box(furniture, x + dx * (w / 2 - 0.1), (h - 0.16) / 2, z + dz * (d / 2 - 0.1), 0.12, h - 0.16, 0.12, "3a4466")
        for k in range(7):
            box(furniture, x + rng.uniform(-0.6, 0.6), h + 0.08, z - d / 2 + 0.5 + k * 0.8, rng.uniform(0.2, 0.6), 0.16, rng.uniform(0.2, 0.5),
                rng.choice(("ff6bb0", "4de8ff", "c9d4ee", "ffd166")), bevel=0.03)
    elif s["kind"] == "rack":
        for dz in (-1, 0, 1):
            for dx in (-1, 1):
                box(furniture, x + dx * (w / 2 - 0.06), h / 2, z + dz * (d / 2 - 0.06), 0.1, h, 0.1, "46528a")
        for level_y in (0.3, 1.3, 2.3, h - 0.05):
            box(furniture, x, level_y, z, w, 0.08, d, "35406a")
            for k in range(4):
                if level_y < h - 0.1:
                    box(furniture, x, level_y + 0.28, z - d / 2 + 0.8 + k * 1.45, w * 0.7, 0.42, 0.9,
                        rng.choice(("5b6a9a", "7a5236", "2f6f6a")), bevel=0.05)
    else:
        box(furniture, x, h * 0.4, z, w, h * 0.8, d, "2b3660", bevel=0.1)
        box(furniture, x, h * 0.9, z, w * 0.9, h * 0.2, d * 0.7, "10131f", bevel=0.05)
        for k in range(5):
            box(furniture, x - w * 0.32 + k * w * 0.16, h + 0.005, z, w * 0.11, 0.01, d * 0.4, ("4de8ff", "ff6bb0", "ffd166")[k % 3], glow=True)
B = L["bays"]
for i, spec in enumerate(data["drones"]):
    z = B["z"] + i * B["step"]
    furniture.tube(at(B["x"], 0, z), at(B["x"], B["h"], z), 0.42, "2b3660", sides=14, r2=0.3)
    furniture.ring(at(B["x"], B["h"] + 0.01, z), 0.27, 0.015, "4de8ff", glow=True, segments=18, sides=3)
furniture.build()

hero = Piece("hero_timegate")
c = L["crack"]
centre = at(c["x"], c["y"], c["z"] - 1.2)
hero.ring(centre, 5.4, 0.45, "3b4776", segments=16, sides=6, axis="Y")
hero.ring(at(c["x"], c["y"], c["z"] - 0.75), 5.4, 0.05, "9a7bff", glow=True, segments=16, sides=4, axis="Y")
for i in range(8):
    a = i / 8 * TAU + TAU / 16
    x, y = c["x"] + math.cos(a) * 5.4, c["y"] + math.sin(a) * 5.4
    box(hero, x, y, c["z"] - 1.1, 0.9, 0.9, 1.1, "55639c", bevel=0.2)
    box(hero, x, y, c["z"] - 0.5, 0.3, 0.3, 0.1, "ffd166" if i % 2 else "4de8ff", glow=True)
for side in (-1, 1):
    hero.tube(at(side * 8.5, 0, c["z"] - 1.5), at(side * 4.6, 2.4, c["z"] - 1.3), 0.35, "35406a", sides=8)
    hero.tube(at(side * 9, 0, c["z"] - 1.2), at(side * 9, 3.4, c["z"] - 1.2), 0.7, "2b3660", sides=12)
    for y in (0.8, 1.7, 2.6):
        hero.ring(at(side * 9, y, c["z"] - 1.2), 0.72, 0.06, "ff6bb0", glow=True, segments=16, sides=4)
    path = [(side * 9, 3.4), (side * 8, 7.5), (side * 5.2, 7.2)]
    for a, b in zip(path, path[1:]):
        hero.tube(at(a[0], a[1], c["z"] - 1.2), at(b[0], b[1], c["z"] - 1.2), 0.12, "10131f", sides=6)
hero.build()

export(out, "hangar.glb")

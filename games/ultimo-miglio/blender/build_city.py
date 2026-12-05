"""City tiles, buildings and props of Ponteviva. Every root object is one model."""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa

random.seed(7)
GLASS, GLASS2, TRIM, DARK = "#7fb2d9", "#ffe39a", "#f6efe2", "#3b3440"
ROAD, LINE, WALK, CURB, GRASS = "#55535e", "#f1e9c8", "#cdbfa8", "#a4957f", "#7fb458"


def done(p):
    p.build()


# ---- ground tiles (cell 40 m, road 12 m, block 28 m) ----
def ground():
    p = Piece("road")  # runs along Y, 12 wide, 28 long
    p.box((0, 0, -0.1), (12, 28, 0.2), ROAD)
    for y in range(-11, 12, 5):
        p.box((0, y, 0.012), (0.22, 2.2, 0.02), LINE)
    done(p)
    p = Piece("cross")
    p.box((0, 0, -0.1), (12, 12, 0.2), ROAD)
    for i in range(-4, 5, 2):
        for s in (-1, 1):
            p.box((i, s * 5.1, 0.012), (0.9, 1.5, 0.02), TRIM)
            p.box((s * 5.1, i, 0.012), (1.5, 0.9, 0.02), TRIM)
    done(p)
    for name, top in (("block_paved", WALK), ("block_grass", GRASS), ("block_yard", "#b9a98c")):
        p = Piece(name)
        p.box((0, 0, -0.05), (28, 28, 0.2), CURB)
        p.box((0, 0, 0.06), (27.4, 27.4, 0.06), WALK)
        if top != WALK:
            p.box((0, 0, 0.08), (23, 23, 0.06), top)
        done(p)
    p = Piece("water")  # 40 x 40
    p.box((0, 0, -0.9), (40, 40, 0.2), "#3f8fb8")
    for _ in range(14):
        p.box((random.uniform(-17, 17), random.uniform(-17, 17), -0.79), (random.uniform(2, 5), 0.25, 0.02), "#a6d8e8")
    done(p)
    p = Piece("bridge")  # deck along X over the 40 m of water
    p.box((0, 0, -0.15), (40, 12, 0.3), ROAD)
    for x in range(-18, 19, 5):
        p.box((x, 0, 0.012), (2.2, 0.22, 0.02), LINE)
    for s in (-1, 1):
        p.box((0, s * 6.2, 0.55), (40, 0.4, 0.5), "#c8744f")
        for x in range(-18, 19, 6):
            p.box((x, s * 6.2, 0.4), (0.6, 0.6, 1.1), TRIM)
        p.box((0, s * 5, -0.7), (6, 1.2, 1.0), CURB)
    done(p)
    p = Piece("field")  # 40 x 40 countryside
    p.box((0, 0, -0.15), (40, 40, 0.2), GRASS)
    for _ in range(10):
        p.box((random.uniform(-17, 17), random.uniform(-17, 17), -0.03), (random.uniform(1, 4), random.uniform(1, 4), 0.03), "#93c565")
    done(p)
    p = Piece("runway")  # 40 long along Y, 20 wide
    p.box((0, 0, -0.08), (20, 40, 0.2), "#48464f")
    for y in (-14, 0, 14):
        p.box((0, y, 0.035), (0.5, 7, 0.02), TRIM)
    for s in (-1, 1):
        p.box((s * 9.3, 0, 0.035), (0.3, 40, 0.02), "#f2c14e")
    done(p)


# ---- buildings: front faces -Y ----
def windows(p, w, d, z, cols, lit=0.25, shutter=None):
    for side in range(4):
        span, off = (w, d / 2) if side % 2 == 0 else (d, w / 2)
        r = rot(z=side * math.pi / 2)
        n = max(1, int(cols * span / w))
        for i in range(n):
            x = -span / 2 + span * (i + 0.5) / n
            c = GLASS2 if random.random() < lit else GLASS
            for dz, size, col, push in ((0, (1.35, 0.1, 1.6), TRIM, 0.02), (0, (1.1, 0.1, 1.35), c, 0.07), (-0.9, (1.55, 0.3, 0.14), TRIM, 0.1)):
                v = r @ Vector((x, -off - push, z + dz))
                p.box(v, size, col, r=r)
            if shutter:
                for s in (-1, 1):
                    v = r @ Vector((x + s * 0.88, -off - 0.06, z))
                    p.box(v, (0.35, 0.08, 1.55), shutter, r=r)


def roof_gable(p, w, d, z, h, color):
    p.poly([(-d / 2 - 0.5, z), (d / 2 + 0.5, z), (0, z + h)], color, w + 0.6, axis="x")
    p.box((0, 0, z + h), (w + 0.7, 0.35, 0.2), TRIM)


def door(p, d, color, x=0.0):
    p.box((x, -d / 2 - 0.05, 1.2), (1.7, 0.12, 2.5), TRIM)
    p.box((x, -d / 2 - 0.1, 1.15), (1.35, 0.12, 2.3), color)
    p.ball((x + 0.4, -d / 2 - 0.18, 1.1), 0.08, "#e8c15a", 6, 4)


def awning(p, d, w, color, z=3.0, x=0.0):
    n = int(w / 0.9)
    for i in range(n):
        cx = x - w / 2 + w * (i + 0.5) / n
        p.box((cx, -d / 2 - 0.7, z), (w / n, 1.5, 0.12), color if i % 2 == 0 else TRIM, r=rot(x=0.28))


def chimney(p, x, y, z):
    p.box((x, y, z), (0.8, 0.8, 1.6), "#a9583f")
    p.box((x, y, z + 0.85), (1.0, 1.0, 0.18), DARK)


def house(name, wall, roof, shutter, floors, w=10, d=10):
    p = Piece(name)
    h = floors * 3.2
    p.box((0, 0, h / 2), (w, d, h), wall)
    p.box((0, 0, 0.4), (w + 0.25, d + 0.25, 0.8), CURB)
    for f in range(floors):
        windows(p, w, d, 2.0 + f * 3.2, 3, shutter=shutter) if f else windows(p, w, d, 2.0, 2)
    door(p, d + 0.3, shutter)
    roof_gable(p, w, d, h, 2.6, roof)
    chimney(p, w / 4, d / 5, h + 1.8)
    done(p)


def shop(name, wall, accent, floors, sign_shape):
    p = Piece(name)
    w, d, h = 11, 10, floors * 3.3
    p.box((0, 0, h / 2), (w, d, h), wall)
    for f in range(1, floors):
        windows(p, w, d, 2.0 + f * 3.3, 3)
    for x in (-3.2, 3.2):
        p.box((x, -d / 2 - 0.06, 1.5), (3.4, 0.12, 2.2), DARK)
        p.box((x, -d / 2 - 0.1, 1.5), (3.1, 0.12, 1.9), GLASS2)
    door(p, d, accent)
    awning(p, d, w - 0.6, accent)
    p.box((0, 0, h + 0.2), (w + 0.4, d + 0.4, 0.4), TRIM)
    p.box((0, -d / 2 - 0.15, 3.9), (5, 0.2, 0.9), TRIM)
    y = -d / 2 - 0.3
    if sign_shape == "ball":
        p.ball((0, y, 3.9), (0.5, 0.1, 0.35), accent)
    elif sign_shape == "bread":
        for x in (-0.9, 0, 0.9):
            p.ball((x, y, 3.9), (0.4, 0.12, 0.25), "#d99a45")
    else:
        for x in (-1.2, -0.4, 0.4, 1.2):
            p.box((x, y, 3.9), (0.5, 0.1, 0.5), accent, r=rot(y=0.78))
    done(p)


def tall(name, wall, band, floors):
    p = Piece(name)
    w = d = 11
    h = floors * 3.1
    p.box((0, 0, h / 2), (w, d, h), wall)
    for f in range(floors):
        windows(p, w, d, 1.9 + f * 3.1, 3, lit=0.15)
        p.box((0, 0, 3.1 * (f + 1)), (w + 0.3, d + 0.3, 0.2), band)
        if f and f % 2:
            p.box((0, -d / 2 - 0.7, 3.1 * f + 0.1), (4, 1.4, 0.15), TRIM)
            p.box((0, -d / 2 - 1.35, 3.1 * f + 0.65), (4, 0.1, 0.9), DARK)
    door(p, d, band)
    p.box((2, 2, h + 0.8), (3, 3, 1.4), band)
    p.tube((-3, -2, h), (-3, -2, h + 3), 0.08, DARK)
    done(p)


def warehouse(name, wall, roof):
    p = Piece(name)
    w, d, h = 22, 11, 6
    p.box((0, 0, h / 2), (w, d, h), wall)
    p.poly([(-d / 2, h), (d / 2, h), (d / 4, h + 1.8), (-d / 4, h + 1.8)], roof, w + 0.4, axis="x")
    for x in (-6, 4):
        p.box((x, -d / 2 - 0.05, 2.1), (5, 0.12, 4.2), "#6c7a89")
        for z in range(1, 8):
            p.box((x, -d / 2 - 0.12, z * 0.55), (4.8, 0.06, 0.08), DARK)
    for x in range(-9, 10, 3):
        p.box((x, -d / 2 - 0.05, 5), (1.6, 0.1, 0.9), GLASS)
    done(p)


def specials():
    # trattoria "La Pentola Storta": a crooked pot on the roof
    p = Piece("trattoria")
    p.box((0, 0, 3.4), (12, 10, 6.8), "#e8a15a")
    windows(p, 12, 10, 5.0, 3, lit=0.8, shutter="#4f7d4a")
    door(p, 10, "#7c3b2b")
    for x in (-3.8, 3.8):
        p.box((x, -5.06, 1.6), (2.6, 0.12, 1.9), GLASS2)
    awning(p, 10, 11.4, "#c9463d")
    roof_gable(p, 12, 10, 6.8, 2.2, "#b4533c")
    tilt = rot(y=0.35)
    p.tube((-0.4, -1, 9.0), (0.5, -1, 10.9), 1.2, "#4d5866", r2=1.35, sides=14)
    p.torus((0.52, -1, 10.95), 1.35, 0.14, "#2f3742", r=tilt)
    for s in (-1, 1):
        p.box((s * 1.6 + 0.05, -1, 10.1 - s * 0.55), (0.55, 0.3, 0.25), "#2f3742", r=tilt)
    for z, s in ((11.7, 0.35), (12.4, 0.5), (13.2, 0.62)):
        p.ball((0.9, -1, z), s, "#f4f1ea")
    done(p)
    # officina di Oreste
    p = Piece("garage")
    p.box((0, 0, 2.5), (13, 10, 5), "#5d87a8")
    p.box((-2, -5.06, 1.9), (6.5, 0.12, 3.8), DARK)
    p.box((-2, -5.1, 3.5), (6.5, 0.14, 0.7), "#8c96a1")
    door(p, 10, "#d9772f", x=4.2)
    p.box((0, 0, 5.15), (13.5, 10.5, 0.3), "#d9772f")
    p.torus((3.5, -5.2, 6.2), 1.0, 0.35, "#2c2a31", r=rot(x=math.pi / 2))
    p.tube((3.5, -5.2, 6.2), (3.5, -5.5, 6.2), 0.4, "#c8ccd2")
    for x, y in ((-5.6, -5.8), (-5.6, -6.7)):
        p.torus((x, y, 0.25), 0.45, 0.18, "#2c2a31")
    done(p)
    # comando dei vigili
    p = Piece("police")
    p.box((0, 0, 3.4), (12, 10, 6.8), "#d8d2c4")
    windows(p, 12, 10, 4.8, 3)
    door(p, 10, "#2f5f9e")
    for x in (-3.6, 3.6):
        p.box((x, -5.05, 1.7), (2.4, 0.1, 1.7), GLASS)
    p.box((0, 0, 6.95), (12.5, 10.5, 0.35), "#2f5f9e")
    p.box((0, -5.15, 3.4), (4, 0.2, 0.8), "#2f5f9e")
    p.ball((0, -5.4, 7.6), 0.55, "#4aa3ff")
    p.tube((4.8, -4, 7), (4.8, -4, 10.5), 0.08, DARK)
    p.box((5.5, -4, 10), (1.3, 0.05, 0.8), "#e9e4d6")
    done(p)
    # casa di Nina
    house("home", "#f3d9b1", "#8e4d78", "#8e4d78", 2, 9, 9)
    # aeroclub
    p = Piece("aeroclub")
    p.box((0, 0, 2.2), (14, 9, 4.4), "#f2eee4")
    for x in (-4.5, -1.5, 4.5):
        p.box((x, -4.55, 2.2), (2.4, 0.1, 2.0), GLASS)
    door(p, 9, "#c9463d", x=1.8)
    p.box((0, 0, 4.55), (14.6, 9.6, 0.3), "#c9463d")
    p.tube((3.5, 0, 4.5), (3.5, 0, 7.5), 1.6, "#f2eee4", sides=8)
    p.tube((3.5, 0, 7.5), (3.5, 0, 9.3), 2.1, GLASS, r2=2.4, sides=8)
    p.tube((3.5, 0, 9.3), (3.5, 0, 9.8), 2.5, "#c9463d", r2=1.0, sides=8)
    for s in (-1, 1):
        p.box((-4 + s * 0.9, -4.75, 5.4), (1.7, 0.15, 0.5), "#e8c15a", r=rot(y=s * 0.22))
    p.ball((-4, -4.8, 5.35), 0.4, "#e8c15a")
    done(p)
    p = Piece("hangar")
    pts = [(-8, 0)] + [(8 * math.cos(math.pi - math.pi * i / 10), 6.5 * math.sin(math.pi * i / 10)) for i in range(11)] + [(8, 0)]
    p.poly(pts[1:-1], "#9fb0bd", 12, axis="y")
    p.box((0, -6.1, 2.2), (10, 0.15, 4.4), DARK)
    for x in (-5.2, 5.2):
        p.box((x, -6.15, 2.2), (0.5, 0.2, 4.6), "#c9463d")
    done(p)
    p = Piece("belltower")
    p.box((0, 0, 8), (6, 6, 16), "#e6cfa4")
    for side in range(4):
        r = rot(z=side * math.pi / 2)
        p.box(r @ Vector((0, -3.05, 13.5)), (1.8, 0.1, 2.6), DARK, r=r)
        p.tube(r @ Vector((0, -3.0, 10)), r @ Vector((0, -3.2, 10)), 1.2, TRIM, sides=14)
        p.box(r @ Vector((0, -3.25, 10.35)), (0.12, 0.06, 0.8), DARK, r=r)
        p.box(r @ Vector((0.28, -3.25, 10)), (0.6, 0.06, 0.12), DARK, r=r)
    p.box((0, 0, 16.2), (6.8, 6.8, 0.4), TRIM)
    p.tube((0, 0, 16.4), (0, 0, 21), 4.3, "#4f8a7d", r2=0.05, sides=4)
    p.ball((0, 0, 21.2), 0.3, "#e8c15a")
    done(p)


def buildings():
    house("house_a", "#f0c27b", "#b4533c", "#4f7d4a", 2)
    house("house_b", "#e9877a", "#7c4a45", "#f6efe2", 2)
    house("house_c", "#a9cbb0", "#5a6b8c", "#c9463d", 1)
    house("house_d", "#f6e3b4", "#c0653f", "#3f6f8f", 3, 10, 9)
    shop("shop_a", "#8fb6c9", "#c9463d", 2, "ball")
    shop("shop_b", "#f2c9a0", "#3f7a5f", 3, "bread")
    shop("shop_c", "#c9a7d1", "#e2a32f", 2, "gem")
    tall("tall_a", "#d9c3a5", "#a8603f", 5)
    tall("tall_b", "#aeb9cf", "#56627e", 7)
    warehouse("warehouse_a", "#b7a48e", "#7b6a74")
    warehouse("warehouse_b", "#8da18f", "#b4533c")
    specials()


# ---- props ----
def props():
    p = Piece("tree")
    p.tube((0, 0, 0), (0, 0, 2.2), 0.28, "#8a5a38", r2=0.18)
    for c, s in (((0, 0, 3.2), 1.5), ((0.7, 0.2, 2.6), 0.9), ((-0.6, -0.4, 2.8), 1.0), ((0.1, 0.2, 4.2), 0.9)):
        p.ball(c, s, random.choice(["#5f9e48", "#72b052", "#4e8a43"]), 8, 5, smooth=False)
    done(p)
    p = Piece("pine")
    p.tube((0, 0, 0), (0, 0, 1.4), 0.25, "#7a4f35")
    for i, (z, r) in enumerate(((1.2, 1.5), (2.4, 1.15), (3.5, 0.8))):
        p.tube((0, 0, z), (0, 0, z + 1.8), r, "#3f7a52" if i % 2 else "#356b49", r2=0.02, sides=8)
    done(p)
    p = Piece("lamp")
    p.tube((0, 0, 0), (0, 0, 4.2), 0.09, DARK)
    p.tube((0, 0, 4.2), (0, -0.9, 4.4), 0.06, DARK)
    p.ball((0, -0.95, 4.25), (0.25, 0.25, 0.18), "#ffe9a8")
    done(p)
    p = Piece("bench")
    p.box((0, 0, 0.5), (2, 0.6, 0.1), "#b5793f")
    p.box((0, 0.3, 0.9), (2, 0.1, 0.5), "#b5793f")
    for x in (-0.85, 0.85):
        p.box((x, 0, 0.25), (0.1, 0.55, 0.5), DARK)
    done(p)
    p = Piece("fountain")
    p.tube((0, 0, 0), (0, 0, 0.7), 3.2, "#d9d2c3", sides=12)
    p.tube((0, 0, 0.62), (0, 0, 0.74), 2.8, "#5fb0d4", sides=12)
    p.tube((0, 0, 0.7), (0, 0, 2.2), 0.4, "#d9d2c3")
    p.tube((0, 0, 2.2), (0, 0, 2.5), 1.2, "#d9d2c3", r2=1.4, sides=12)
    p.ball((0, 0, 2.9), (0.35, 0.35, 0.6), "#a6d8e8")
    done(p)
    for name, c in (("stall_a", "#c9463d"), ("stall_b", "#3f7a5f")):
        p = Piece(name)
        p.box((0, 0, 0.55), (3, 1.4, 1.1), "#b5793f")
        for i in range(12):
            p.ball((-1.2 + (i % 6) * 0.48, -0.25 + (i // 6) * 0.5, 1.22), 0.2, random.choice(["#e8533d", "#f2b134", "#7ab648"]), 6, 4)
        for x in (-1.45, 1.45):
            p.tube((x, 0.6, 0), (x, 0.6, 2.6), 0.06, DARK)
        for i in range(6):
            p.box((-1.25 + i * 0.5, 0, 2.6), (0.5, 2, 0.1), c if i % 2 else TRIM, r=rot(x=0.2))
        done(p)
    p = Piece("crate")
    p.box((0, 0, 0.6), (1.2, 1.2, 1.2), "#c28a4e", bevel=0.05)
    for z in (0.2, 1.0):
        p.box((0, 0, z), (1.28, 1.28, 0.14), "#8a5a38")
    done(p)
    p = Piece("fence")
    for x in range(-4, 5, 2):
        p.box((x, 0, 0.55), (0.18, 0.18, 1.1), TRIM)
    for z in (0.45, 0.9):
        p.box((0, 0, z), (8.2, 0.1, 0.12), TRIM)
    done(p)
    p = Piece("parcel")
    p.box((0, 0, 0.45), (1.1, 0.9, 0.8), "#d9a066", bevel=0.06)
    p.box((0, 0, 0.45), (0.2, 0.94, 0.84), "#c9463d")
    p.box((0, 0, 0.45), (1.14, 0.2, 0.84), "#c9463d")
    for s in (-1, 1):
        p.torus((s * 0.18, 0, 0.92), 0.16, 0.05, "#c9463d", r=rot(x=math.pi / 2))
    done(p)
    p = Piece("paperplane")
    p.poly([(0, -0.9), (0.75, 0.55), (0.1, 0.35)], "#fffaf0", 0.04, axis="z", at=0.04)
    p.poly([(0, -0.9), (-0.75, 0.55), (-0.1, 0.35)], "#e9eef5", 0.04, axis="z", at=0.04)
    p.poly([(-0.9, 0.04), (0.35, -0.28), (0.45, 0.04)], "#cfd8e6", 0.1, axis="x")
    done(p)
    p = Piece("ring")  # flight gate, stands in XZ
    for i in range(16):
        a = TAU * i / 16
        p.box((math.cos(a) * 7, 0, math.sin(a) * 7), (0.9, 0.9, 2.9), "#ffd23f" if i % 2 else "#e8533d", r=rot(y=-a))
    done(p)
    p = Piece("marker")  # bouncing arrow
    p.tube((0, 0, 0), (0, 0, 1.6), 0.02, "#ffd23f", r2=1.1, sides=4)
    p.box((0, 0, 2.3), (0.8, 0.8, 1.4), "#ffd23f")
    done(p)
    p = Piece("beacon")  # ground circle
    p.torus((0, 0, 0.15), 3.0, 0.18, "#ffd23f", seg=24)
    p.torus((0, 0, 0.12), 2.1, 0.1, "#fff3b0", seg=20)
    done(p)
    p = Piece("windsock")
    p.tube((0, 0, 0), (0, 0, 5), 0.1, DARK)
    for i in range(4):
        p.tube((i * 0.6, 0, 5), ((i + 1) * 0.6, 0, 5 - 0.06 * i), 0.45 - i * 0.07, "#e8533d" if i % 2 == 0 else TRIM,
               r2=0.38 - i * 0.07, cap=False)
    done(p)
    p = Piece("cloud")
    for c, s in (((0, 0, 0), 5), ((5, 1, -0.5), 3.6), ((-5, -1, -0.8), 3.2), ((1.5, 0, 2.4), 3.4)):
        p.ball(c, (s, s * 0.8, s * 0.6), "#ffffff", 8, 5, smooth=False)
    done(p)
    p = Piece("hill")  # unit-ish hill, scaled in game
    p.dome((0, 0, -2), (60, 60, 32), "#6fa85a", seg=14, rings=7)
    p.dome((18, 10, -2), (34, 34, 25), "#5e9650", seg=10, rings=6)
    for _ in range(26):
        a, r = random.uniform(0, TAU), random.uniform(18, 52)
        x, y = math.cos(a) * r, math.sin(a) * r
        z = 32 * math.sqrt(max(0, 1 - (r / 60) ** 2)) - 3
        p.tube((x, y, z), (x, y, z + 6), 2.2, "#3f7a52", r2=0.02, sides=6)
    done(p)
    p = Piece("chapel")  # landmark of Colle Alto
    p.box((0, 0, 2.5), (6, 9, 5), "#f2eee4")
    p.poly([(-3.4, 5), (3.4, 5), (0, 7.6)], "#b4533c", 9.4, axis="y")
    p.box((0, -4.55, 1.3), (1.6, 0.1, 2.6), "#7c3b2b")
    p.box((0, -4.55, 4.3), (0.3, 0.1, 1.5), DARK)
    p.box((0, -4.55, 4.6), (1.0, 0.1, 0.3), DARK)
    done(p)


if __name__ == "__main__":
    reset()
    ground()
    export("ground.glb")
    reset()
    buildings()
    export("buildings.glb")
    reset()
    props()
    export("props.glb")

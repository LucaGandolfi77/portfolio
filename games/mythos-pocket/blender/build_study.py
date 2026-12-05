"""The Keeper's Cabinet: a warm walnut study at night."""
import math
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, parent, reset, rot  # noqa: E402

WALNUT = "#5a3421"
WALNUT_DARK = "#3a2115"
WALNUT_LIGHT = "#7a4b2d"
OAK = "#8a5a36"
BRASS = "#c9974a"
GOLD = "#e0b35a"
PARCHMENT = "#e8d3a8"
PAPER = "#f1e0bb"
OXBLOOD = "#6e2a28"
VELVET = "#4a2022"
JADE = "#4f8a72"
JADE_DARK = "#2f5a4c"
STONE = "#6b5c4c"
STONE_DARK = "#40352b"
CREAM = "#efe0c2"
EMBER = "#e08a4a"
FIRE = "#ffb45a"
FIRE_HOT = "#ffe0a0"
MOON = "#cfe2f5"
NIGHT = "#22364a"
LEAF = "#527a4e"
LEAF_LIGHT = "#7fa06a"
COPPER = "#a96b3c"


def build():
    reset()
    root = empty("study")

    room = Piece("StudyRoom", "wood")

    # Floor and rug
    room.box((0, 0.2, -1.46), (7.6, 5.2, 0.16), WALNUT_DARK, bevel=0.01)
    room.box((0, -0.15, -1.35), (3.7, 2.4, 0.035), "#5a2324", bevel=0.01)
    room.box((0, -0.15, -1.33), (3.35, 2.08, 0.02), "#7a3430", bevel=0.01)
    for i in range(6):
        room.box((0, -1.02 + i * 0.34, -1.315), (3.3, 0.02, 0.012), "#3e1b1d")

    # Back wall + wainscoting
    room.box((0, 2.28, 0.52), (7.6, 0.16, 3.6), "#5a3b27", bevel=0.01)
    room.box((0, 2.18, -0.72), (7.6, 0.08, 1.25), "#3f2718", bevel=0.01)
    room.box((0, 2.14, 0.02), (7.6, 0.1, 0.08), WALNUT_LIGHT)
    for x in (-3.1, -2.2, -1.1, 0.0, 1.1, 2.2, 3.1):
        room.box((x, 2.12, -0.1), (0.05, 0.1, 1.4), "#3c2416")
    # Side walls
    room.box((-3.75, 0.2, 0.5), (0.14, 5.0, 3.6), "#5a3b27")
    room.box((3.75, 0.2, 0.5), (0.14, 5.0, 3.6), "#5a3b27")

    # Window frame and night glass
    room.box((0, 2.17, 0.85), (1.85, 0.1, 1.75), WALNUT_DARK, bevel=0.01)
    room.box((0, 2.11, 0.85), (1.58, 0.05, 1.48), NIGHT)
    room.box((0, 2.075, 0.85), (0.055, 0.02, 1.48), WALNUT_LIGHT)
    room.box((0, 2.075, 0.85), (1.58, 0.02, 0.055), WALNUT_LIGHT)
    room.box((0, 2.065, 0.85), (1.2, 0.02, 0.9), "#2d4a63")
    # Moon
    room.ball((0.42, 2.045, 1.18), (0.16, 0.02, 0.16), MOON, seg=18, rings=10, mat="glow")
    # Rain streaks
    for i in range(14):
        x = -0.72 + (i * 0.11) % 1.44
        z = 0.42 + (i * 0.17) % 0.9
        room.tube((x, 2.04, z), (x - 0.03, 2.04, z - 0.12), 0.006, "#8fb4c9", sides=4, mat="water")
    # Curtains
    room.box((-1.03, 2.1, 0.86), (0.3, 0.08, 1.9), "#6e2a28", bevel=0.02)
    room.box((1.03, 2.1, 0.86), (0.3, 0.08, 1.9), "#6e2a28", bevel=0.02)
    room.box((-1.03, 2.05, 1.78), (0.42, 0.1, 0.12), BRASS)
    room.box((1.03, 2.05, 1.78), (0.42, 0.1, 0.12), BRASS)

    # Bookshelf (left)
    sx, sy = -1.86, 1.92
    room.box((sx, sy, 0.24), (1.75, 0.42, 2.95), WALNUT_DARK, bevel=0.015)
    room.box((sx, sy - 0.24, 0.24), (1.58, 0.03, 2.8), "#2c1a10")
    for i in range(5):
        z = -0.95 + i * 0.54
        room.box((sx, sy - 0.27, z), (1.66, 0.08, 0.07), WALNUT_LIGHT)
    book_colors = ["#6d3b2a", "#314f4a", "#6a5a32", "#4b2c3f", "#8a5a36", "#3e4a64", "#7a3430", "#5a4a2c"]
    for i in range(22):
        shelf = i % 4
        z = -0.91 + shelf * 0.54
        x = sx - 0.72 + (i % 7) * 0.2
        h = 0.24 + (i * 7 % 5) * 0.035
        w = 0.1 + (i * 3 % 4) * 0.015
        room.box((x, sy - 0.32, z + h * 0.5), (w, 0.16, h), book_colors[i % len(book_colors)], bevel=0.004)
        room.box((x, sy - 0.41, z + h * 0.5), (w * 0.7, 0.008, h * 0.8), PARCHMENT)
    # A few leaning books
    room.box((sx + 0.58, sy - 0.32, -0.66), (0.12, 0.17, 0.4), "#7a3430", bevel=0.004, r=rot(0, 0.18, 0))
    room.box((sx - 0.78, sy - 0.32, 0.16), (0.13, 0.17, 0.35), "#314f4a", bevel=0.004, r=rot(0, -0.14, 0))

    # Fireplace (right)
    fx, fy = 1.84, 1.97
    room.box((fx, fy, -0.36), (1.55, 0.52, 1.85), STONE, bevel=0.02)
    room.box((fx, fy - 0.27, -0.56), (1.0, 0.08, 1.02), "#24140e")
    room.box((fx, fy - 0.3, 0.26), (1.68, 0.18, 0.14), WALNUT_LIGHT, bevel=0.01)
    room.box((fx, fy - 0.31, -1.28), (1.2, 0.42, 0.16), STONE_DARK, bevel=0.01)
    room.box((fx, fy, 0.98), (1.2, 0.5, 0.55), STONE, bevel=0.02)
    # Logs
    room.tube((fx - 0.38, fy - 0.33, -1.05), (fx + 0.38, fy - 0.33, -1.05), 0.07, "#4a2a19", sides=7)
    room.tube((fx - 0.32, fy - 0.24, -1.0), (fx + 0.34, fy - 0.24, -1.06), 0.06, "#5d3720", sides=7)
    room.tube((fx - 0.3, fy - 0.3, -1.1), (fx + 0.3, fy - 0.3, -0.98), 0.05, "#3b2114", sides=7)
    # Mantel objects: candles, small clock
    room.tube((fx - 0.45, fy - 0.3, 0.34), (fx - 0.45, fy - 0.3, 0.58), 0.055, CREAM, sides=10)
    room.tube((fx + 0.45, fy - 0.3, 0.34), (fx + 0.45, fy - 0.3, 0.66), 0.06, CREAM, sides=10)
    room.ball((fx, fy - 0.28, 0.48), (0.13, 0.06, 0.13), BRASS, seg=16, rings=8, mat="metal")

    # Desk
    room.box((0, -0.38, -0.62), (3.85, 1.72, 0.14), WALNUT, bevel=0.02)
    room.box((0, -0.38, -0.7), (3.55, 1.45, 0.04), WALNUT_DARK)
    for lx in (-1.62, 1.62):
        for ly in (-1.05, 0.28):
            room.box((lx, ly, -1.08), (0.16, 0.16, 0.9), WALNUT_DARK, bevel=0.01)
    room.box((0, -0.38, -0.54), (1.95, 1.04, 0.035), "#6e2a28", bevel=0.01)
    room.box((0, -0.38, -0.52), (1.8, 0.9, 0.012), "#5a2020")
    # Drawer
    room.box((0, -1.22, -0.74), (1.5, 0.05, 0.2), "#4a2a19", bevel=0.008)
    room.ball((0, -1.26, -0.74), (0.045, 0.03, 0.045), BRASS, seg=12, rings=6, mat="metal")

    # Open card album
    room.box((-0.5, -0.42, -0.49), (0.62, 0.78, 0.035), PARCHMENT, bevel=0.006, r=rot(0, 0.02, 0))
    room.box((0.17, -0.42, -0.49), (0.62, 0.78, 0.035), PARCHMENT, bevel=0.006, r=rot(0, -0.02, 0))
    room.box((-0.02, -0.42, -0.475), (0.08, 0.78, 0.02), OXBLOOD)
    for i in range(3):
        room.box((-0.58 + i * 0.23, -0.58, -0.465), (0.16, 0.22, 0.006), "#d8c18f", r=rot(0, 0, 0.04))
    for i in range(3):
        room.box((0.1 + i * 0.21, -0.48, -0.465), (0.15, 0.2, 0.006), "#d8c18f", r=rot(0, 0, -0.03))

    # Magnifier
    room.torus((-0.95, -0.92, -0.49), 0.15, 0.022, BRASS, seg=18, sides=6, r=rot(0, 0, 0), mat="metal")
    room.tube((-0.8, -0.92, -0.49), (-0.62, -0.98, -0.49), 0.025, WALNUT_DARK, sides=8)
    room.ball((-0.93, -0.92, -0.505), (0.12, 0.12, 0.01), "#a9c6cf", seg=18, rings=10, mat="water")

    # Teacup and saucer
    room.tube((0.92, -0.86, -0.5), (0.92, -0.86, -0.42), 0.15, CREAM, r2=0.11, sides=14, mat="ceramic")
    room.torus((0.92, -0.86, -0.4), 0.115, 0.012, BRASS, seg=16, sides=6, mat="metal")
    room.tube((0.92, -0.86, -0.52), (0.92, -0.86, -0.49), 0.21, CREAM, r2=0.19, sides=16, mat="ceramic")
    room.torus((1.12, -0.86, -0.45), 0.055, 0.014, CREAM, seg=12, sides=5, arc=math.pi * 1.4, r=rot(math.pi / 2, 0, 0), mat="ceramic")
    room.ball((0.92, -0.86, -0.405), (0.1, 0.08, 0.008), "#7a4a2a", seg=14, rings=8, mat="water")

    # Candles on desk
    for cx, cz, h in ((0.48, -0.66, 0.26), (0.64, -0.56, 0.16), (0.56, -0.78, 0.2)):
        room.tube((cx, cz, -0.48), (cx, cz, -0.48 + h), 0.035, CREAM, sides=9)
        room.ball((cx, cz, -0.48 + h + 0.02), (0.045, 0.045, 0.012), BRASS, seg=10, rings=5, mat="metal")

    # Wax seals and stamps
    for i, (wx, wy) in enumerate(((-0.15, -1.02), (0.1, -1.06), (0.32, -0.98))):
        room.tube((wx, wy, -0.49), (wx, wy, -0.465), 0.055, "#8a2a28", sides=12, mat="ceramic")
        room.star((wx, wy, -0.458), 0.035, 0.012, BRASS, points=5, mat="metal")
    room.tube((-1.15, -0.52, -0.49), (-1.15, -0.52, -0.31), 0.03, BRASS, sides=10, mat="metal")
    room.ball((-1.15, -0.52, -0.27), (0.07, 0.07, 0.035), BRASS, seg=12, rings=6, mat="metal")

    # Desk lamp (left)
    room.tube((-1.28, -0.68, -0.51), (-1.28, -0.68, -0.34), 0.09, BRASS, r2=0.06, sides=14, mat="metal")
    room.tube((-1.28, -0.68, -0.36), (-1.28, -0.68, 0.12), 0.018, BRASS, sides=8, mat="metal")
    room.tube((-1.28, -0.68, 0.12), (-1.08, -0.62, 0.34), 0.016, BRASS, sides=8, mat="metal")
    room.tube((-1.1, -0.62, 0.28), (-1.02, -0.6, 0.44), 0.16, "#d9b56a", r2=0.06, sides=18, mat="metal")
    room.tube((-1.06, -0.61, 0.38), (-1.04, -0.6, 0.4), 0.12, FIRE_HOT, r2=0.04, sides=16, mat="glow")
    room.ball((-1.04, -0.6, 0.36), (0.07, 0.07, 0.07), FIRE_HOT, seg=12, rings=8, mat="glow")

    # Potted plant on desk
    room.tube((-1.62, -0.82, -0.5), (-1.62, -0.82, -0.28), 0.13, "#8a5a36", r2=0.16, sides=12, mat="ceramic")
    room.ball((-1.62, -0.82, -0.24), (0.17, 0.15, 0.03), "#3a2a18", seg=12, rings=6)
    for i in range(7):
        a = i * 0.9
        room.blade(
            (-1.62, -0.82, -0.23),
            (-1.62 + math.cos(a) * 0.24, -0.82 + math.sin(a) * 0.16, 0.16 + (i % 3) * 0.08),
            0.06,
            LEAF if i % 2 else LEAF_LIGHT,
            thick=0.008,
            mat="plant",
        )

    # Owl perch
    room.tube((0.64, 0.45, -0.55), (0.64, 0.45, -0.08), 0.035, WALNUT_DARK, sides=8)
    room.tube((0.46, 0.45, -0.08), (0.82, 0.45, -0.08), 0.03, WALNUT_LIGHT, sides=8)
    room.ball((0.64, 0.45, -0.06), (0.12, 0.1, 0.025), WALNUT_LIGHT, seg=12, rings=6)

    # Stack of books on floor
    for i, (bx, by, bw, bh, bc) in enumerate((
        (-2.7, -1.5, 0.34, 0.07, "#6d3b2a"),
        (-2.66, -1.48, 0.3, 0.06, "#314f4a"),
        (-2.72, -1.52, 0.32, 0.065, "#6a5a32"),
    )):
        room.box((bx, by, -1.34 + i * 0.07), (bw, 0.28, bh), bc, bevel=0.004)

    # Framed map on the wall left of the window
    room.box((-1.16, 2.08, 1.26), (0.66, 0.06, 0.5), BRASS, bevel=0.008, mat="metal")
    room.box((-1.16, 2.03, 1.26), (0.58, 0.02, 0.42), "#c9ad7a")
    for i in range(3):
        room.tube((-1.38, 2.0, 1.14 + i * 0.1), (-0.98, 2.0, 1.14 + i * 0.1), 0.006, "#6b4a2a", sides=4)
    room.ball((-1.16, 1.99, 1.3), (0.035, 0.012, 0.035), OXBLOOD, seg=10, rings=5)

    # Clock above the window
    room.ball((0.0, 2.08, 2.04), (0.2, 0.05, 0.2), BRASS, seg=18, rings=8, mat="metal")
    room.ball((0.0, 2.04, 2.04), (0.16, 0.02, 0.16), CREAM, seg=18, rings=8)
    room.tube((0, 2.02, 2.04), (0, 2.02, 2.14), 0.008, WALNUT_DARK, sides=4)
    room.tube((0, 2.02, 2.04), (0.08, 2.02, 2.01), 0.006, WALNUT_DARK, sides=4)

    # Warm fairy lights along the back wall
    for i in range(9):
        x = -1.55 + i * 0.39
        z = 1.7 + math.sin(i * 0.8) * 0.08
        room.ball((x, 2.06, z), (0.025, 0.025, 0.025), FIRE_HOT, seg=8, rings=5, mat="glow")

    room_obj = room.build(parent=root, name="StudyRoom")

    glow = Piece("StudyGlow", "glow")
    # Fire in the fireplace
    for i in range(7):
        x = fx - 0.3 + i * 0.1
        h = 0.22 + (i % 3) * 0.12
        glow.tube((x, fy - 0.34, -1.04), (x + math.sin(i) * 0.06, fy - 0.34, -1.04 + h), 0.09, FIRE if i % 2 else FIRE_HOT, r2=0.01, sides=7)
    glow.ball((fx, fy - 0.36, -1.02), (0.34, 0.12, 0.13), FIRE, seg=14, rings=8)
    for i in range(9):
        glow.ball((fx - 0.4 + i * 0.1, fy - 0.34, -0.95 + (i % 3) * 0.1), (0.018, 0.018, 0.018), FIRE_HOT, seg=6, rings=4)
    # Candle flames
    for cx, cz, h in ((0.48, -0.66, 0.26), (0.64, -0.56, 0.16), (0.56, -0.78, 0.2)):
        glow.ball((cx, cz, -0.48 + h + 0.07), (0.025, 0.025, 0.055), FIRE_HOT, seg=8, rings=6)
    # Teacup steam
    for i in range(4):
        glow.ball((0.92 + math.sin(i) * 0.04, -0.86, -0.32 + i * 0.05), (0.02, 0.02, 0.03), "#d9e6e2", seg=6, rings=4)
    glow.build(parent=root, name="StudyGlow")

    # Window moon glow (separate so the room can breathe)
    glass = Piece("StudyNight", "water")
    glass.box((0, 2.05, 0.85), (1.5, 0.015, 1.4), "#182c3e")
    glass.build(parent=root, name="StudyNight")

    export("study.glb")


if __name__ == "__main__":
    build()
    print("Built study.glb")

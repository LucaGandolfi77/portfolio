"""The round oak battle table, three lane plinths, Surge mount and journal."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, reset, rot  # noqa: E402

OAK = "#7a4b2d"
OAK_DARK = "#4a2a19"
OAK_LIGHT = "#a06a3f"
BRASS = "#c9974a"
GOLD = "#e0b35a"
PARCHMENT = "#f1e0bb"
INK = "#3a2416"
OXBLOOD = "#6e2a28"
FIRE = "#ffb45a"
FIRE_HOT = "#ffe0a0"
JADE = "#4f8a72"
CREAM = "#efe0c2"


def build():
    reset()
    root = empty("battle_table")
    p = Piece("BattleTableMesh", "wood")

    # Table top and apron
    p.tube((0, 0, -0.06), (0, 0, 0.06), 1.74, OAK, sides=32)
    p.tube((0, 0, -0.16), (0, 0, -0.06), 1.66, OAK_DARK, sides=32)
    p.torus((0, 0, 0.02), 1.68, 0.045, OAK_LIGHT, seg=40, sides=7, r=rot(0, 0, 0))
    # Legs
    for i in range(4):
        a = math.pi / 4 + i * math.pi / 2
        x, y = math.cos(a) * 1.2, math.sin(a) * 1.2
        p.tube((x, y, -1.1), (x, y, -0.08), 0.1, OAK_DARK, r2=0.14, sides=8)
        p.ball((x, y, -1.12), (0.16, 0.16, 0.07), OAK, seg=10, rings=6)
    # Cross braces
    p.tube((-1.2, 0, -0.55), (1.2, 0, -0.55), 0.06, OAK_DARK, sides=6)
    p.tube((0, -1.2, -0.55), (0, 1.2, -0.55), 0.06, OAK_DARK, sides=6)

    # Runner cloth
    p.box((0, 0.02, 0.075), (2.1, 0.65, 0.018), OXBLOOD, bevel=0.006)
    p.box((0, 0.02, 0.085), (1.95, 0.52, 0.012), "#7a3430", bevel=0.004)
    for i in range(7):
        p.box((-0.9 + i * 0.3, 0.02, 0.092), (0.015, 0.52, 0.006), BRASS)

    # Three lane plinths
    for i, x in enumerate((-1.05, 0, 1.05)):
        p.tube((x, -0.18, 0.08), (x, -0.18, 0.14), 0.34, OAK_LIGHT, sides=6)
        p.tube((x, -0.18, 0.14), (x, -0.18, 0.17), 0.31, BRASS, sides=6)
        p.ball((x, -0.18, 0.19), (0.29, 0.29, 0.025), "#2b1a12", seg=18, rings=8)
        p.torus((x, -0.18, 0.18), 0.32, 0.014, GOLD, seg=24, sides=5, r=rot(0, 0, 0))
        p.box((x, -0.56, 0.1), (0.22, 0.03, 0.05), BRASS, bevel=0.004, mat="metal")

    # Surge orb cradle at the back
    p.tube((0, 0.62, 0.1), (0, 0.62, 0.24), 0.2, BRASS, r2=0.14, sides=16, mat="metal")
    p.torus((0, 0.62, 0.26), 0.2, 0.025, GOLD, seg=24, sides=6,
            r=rot(math.pi / 2, 0, 0), mat="metal")
    for i in range(3):
        a = i * math.tau / 3
        p.tube((math.cos(a) * 0.13, 0.62 + math.sin(a) * 0.13, 0.24),
               (math.cos(a) * 0.16, 0.62 + math.sin(a) * 0.16, 0.42), 0.022, BRASS, sides=5, mat="metal")
    p.ball((0, 0.62, 0.42), (0.12, 0.12, 0.12), "#8a5aa8", seg=14, rings=8, mat="glow")

    # Journal
    p.box((-1.15, -0.95, 0.11), (0.5, 0.36, 0.035), OXBLOOD, bevel=0.006, r=rot(0, 0, -0.12))
    p.box((-1.15, -0.95, 0.132), (0.44, 0.31, 0.008), PARCHMENT, r=rot(0, 0, -0.12))
    p.box((-1.15, -0.95, 0.137), (0.035, 0.31, 0.006), "#9a7a4a", r=rot(0, 0, -0.12))
    for i in range(3):
        p.box((-1.24 + i * 0.016, -1.0, 0.142), (0.1, 0.006, 0.004), INK, r=rot(0, 0, -0.12))
    p.tube((-0.86, -1.02, 0.14), (-0.72, -1.05, 0.16), 0.012, "#d9c18f", sides=5)

    # Candlesticks
    for x, y in ((-1.42, -0.48), (1.42, -0.42), (1.3, 0.42)):
        p.tube((x, y, 0.08), (x, y, 0.14), 0.09, BRASS, r2=0.06, sides=10, mat="metal")
        p.tube((x, y, 0.14), (x, y, 0.44), 0.025, BRASS, sides=8, mat="metal")
        p.tube((x, y, 0.38), (x, y, 0.54), 0.04, CREAM, sides=8)
        p.ball((x, y, 0.55), (0.04, 0.04, 0.012), BRASS, seg=8, rings=4, mat="metal")
    # Teacup
    p.tube((1.0, -0.72, 0.1), (1.0, -0.72, 0.18), 0.1, CREAM, r2=0.075, sides=12, mat="ceramic")
    p.torus((1.0, -0.72, 0.19), 0.075, 0.009, BRASS, seg=14, sides=5, mat="metal")
    p.tube((1.0, -0.72, 0.08), (1.0, -0.72, 0.1), 0.15, CREAM, r2=0.13, sides=14, mat="ceramic")

    # A few scattered seal tokens
    for i, (x, y) in enumerate(((-0.45, -0.75), (-0.35, -0.7), (0.55, -0.83))):
        p.tube((x, y, 0.1), (x, y, 0.13), 0.04, OXBLOOD, sides=10, mat="ceramic")
        p.star((x, y, 0.137), 0.025, 0.008, GOLD, points=5, mat="metal")

    p.build(parent=root, name="BattleTableMesh")

    glow = Piece("BattleTableGlow", "glow")
    for x, y in ((-1.42, -0.48), (1.42, -0.42), (1.3, 0.42)):
        glow.ball((x, y, 0.6), (0.025, 0.025, 0.06), FIRE_HOT, seg=8, rings=6)
    glow.ball((0, 0.62, 0.42), (0.14, 0.14, 0.14), "#b98ad0", seg=12, rings=8)
    glow.build(parent=root, name="BattleTableGlow")

    export("table.glb")


if __name__ == "__main__":
    build()
    print("Built table.glb")

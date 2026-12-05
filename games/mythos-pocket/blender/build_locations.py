"""Eighteen miniature location dioramas for the battle table."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, reset, rot  # noqa: E402

STONE = "#6b5c4c"
STONE_DARK = "#3e332a"
MARBLE = "#d8cdb6"
GOLD = "#e0b35a"
BRASS = "#c9974a"
SAND = "#c9975a"
SAND_LIGHT = "#e0b878"
GREEN = "#3e6a4c"
GREEN_LIGHT = "#6f9a62"
JADE = "#4f8a72"
JADE_LIGHT = "#8fd0b0"
WATER = "#3a6a78"
WATER_LIGHT = "#7fb7a3"
FIRE = "#ffb45a"
FIRE_HOT = "#ffe0a0"
ROSE = "#c97a86"
PINK = "#e0a0a8"
RED = "#8a3a32"
NIGHT = "#22364a"
PURPLE = "#6a4a7a"
WHITE = "#f1e0bb"
PARCHMENT = "#f1e0bb"


def base(p, color=STONE):
    p.tube((0, 0, -0.03), (0, 0, 0.02), 0.34, color, sides=18)
    p.tube((0, 0, 0.02), (0, 0, 0.05), 0.31, "#2b1a12", sides=18)
    p.torus((0, 0, 0.02), 0.33, 0.018, BRASS, seg=24, sides=5, r=rot(0, 0, 0), mat="metal")


def peak(p):
    for x, z, r in ((-0.16, 0.1, 0.2), (0.12, 0.06, 0.24), (0.0, -0.14, 0.16)):
        p.tube((x, 0.06, 0.02), (x, 0.06, z + 0.3), r, MARBLE, r2=0.01, sides=7)
    for i in range(4):
        p.ball((-0.18 + i * 0.12, 0.0, 0.32 + (i % 2) * 0.05), (0.12, 0.07, 0.05), WHITE, seg=10, rings=6)
    for i in range(3):
        p.tube((-0.08 + i * 0.08, -0.06, 0.06), (-0.08 + i * 0.08, -0.06, 0.2), 0.02, MARBLE, sides=6)
    p.box((0, -0.06, 0.22), (0.24, 0.08, 0.03), MARBLE)
    p.ball((0, 0.05, 0.4), (0.04, 0.04, 0.04), FIRE_HOT, seg=8, rings=5, mat="glow")


def bifrost(p):
    colors = [RED, "#d98a4a", "#e0c060", GREEN, "#5a8ab0", PURPLE]
    for i, c in enumerate(colors):
        p.torus((0, 0.02, 0.12), 0.34, 0.035, c, seg=24, sides=5,
                arc=math.pi, r=rot(0, 0, 0), mat="glow")
        p.torus((0, 0.02, 0.12 + i * 0.012), 0.34 - i * 0.008, 0.014, c, seg=24, sides=4,
                arc=math.pi, r=rot(0, 0, 0), mat="glow")
    for sx in (-1, 1):
        p.tube((sx * 0.34, 0.02, -0.02), (sx * 0.34, 0.02, 0.28), 0.035, STONE, sides=7)
        p.ball((sx * 0.34, 0.02, 0.3), (0.05, 0.05, 0.05), GOLD, seg=8, rings=5, mat="glow")


def maat(p):
    p.tube((0, 0, 0.02), (0, 0, 0.32), 0.035, GOLD, sides=7, mat="metal")
    p.tube((-0.24, 0, 0.3), (0.24, 0, 0.3), 0.03, GOLD, sides=7, mat="metal")
    for sx in (-1, 1):
        p.torus((sx * 0.24, 0, 0.24), 0.07, 0.012, GOLD, seg=14, sides=4,
                r=rot(math.pi / 2, 0, 0), mat="metal")
    p.tube((-0.24, 0, 0.3), (-0.24, 0, 0.16), 0.008, BRASS, sides=4, mat="metal")
    p.tube((0.24, 0, 0.3), (0.24, 0, 0.16), 0.008, BRASS, sides=4, mat="metal")
    p.petal((0, -0.03, 0.16), (0.03, 0.01, 0.14), WHITE, r=rot(0.3, 0, 0), mat="paper")
    p.ball((0, 0.02, 0.36), (0.035, 0.035, 0.035), GOLD, seg=10, rings=5, mat="glow")


def orchard(p):
    for i, (x, z) in enumerate(((-0.15, 0.0), (0.13, 0.06), (0.0, -0.12))):
        p.tube((x, z, 0.02), (x, z, 0.22 + (i % 2) * 0.05), 0.028, "#5a3421", sides=6)
        p.ball((x, z, 0.28 + (i % 2) * 0.05), (0.15, 0.13, 0.12), PINK if i % 2 else "#d98a9a",
               seg=12, rings=8)
        for j in range(4):
            a = j * math.tau / 4
            p.ball((x + math.cos(a) * 0.1, z + math.sin(a) * 0.08, 0.32 + (i % 2) * 0.05),
                   (0.05, 0.04, 0.04), "#f0b8c0", seg=8, rings=5)
    for i in range(4):
        p.ball((-0.25 + i * 0.16, -0.25, 0.06), (0.015, 0.012, 0.008), PINK, seg=6, rings=4)


def labyrinth(p):
    hs = [(-0.22, -0.18), (0.0, -0.18), (0.22, -0.18), (-0.12, -0.02), (0.12, -0.02),
          (-0.22, 0.14), (0.0, 0.14), (0.22, 0.14)]
    for x, y in hs:
        p.box((x, y, 0.12), (0.16, 0.12, 0.18), GREEN, bevel=0.02, mat="plant")
        p.box((x, y + 0.05, 0.2), (0.16, 0.03, 0.03), GREEN_LIGHT, mat="plant")
    p.tube((0.02, 0.03, 0.02), (0.02, 0.03, 0.22), 0.025, STONE_DARK, sides=6)
    p.ball((0.02, 0.03, 0.25), (0.05, 0.04, 0.05), GOLD, seg=10, rings=5, mat="glow")


def mimir(p):
    p.torus((0, 0, 0.12), 0.2, 0.06, STONE, seg=18, sides=7, r=rot(math.pi / 2, 0, 0))
    p.ball((0, 0, 0.1), (0.16, 0.16, 0.025), WATER, seg=16, rings=8, mat="water")
    p.torus((0, 0, 0.13), 0.1, 0.008, WATER_LIGHT, seg=16, sides=4, r=rot(math.pi / 2, 0, 0), mat="glow")
    for sx in (-1, 1):
        p.tube((sx * 0.2, 0.02, 0.02), (sx * 0.2, 0.02, 0.3), 0.035, STONE_DARK, sides=7)
    p.tube((-0.2, 0.02, 0.3), (0.2, 0.02, 0.3), 0.03, STONE, sides=6)
    p.tube((0, 0.02, 0.3), (0, 0.02, 0.42), 0.008, BRASS, sides=4, mat="metal")
    p.tube((0, 0.02, 0.38), (0, 0.02, 0.3), 0.02, "#5a3421", sides=5)
    p.ball((0, 0.02, 0.3), (0.035, 0.035, 0.03), BRASS, seg=8, rings=5, mat="metal")


def styx(p):
    p.box((0, 0, 0.04), (0.56, 0.2, 0.03), NIGHT, bevel=0.01, mat="water")
    for i in range(3):
        p.tube((-0.2 + i * 0.2, -0.05, 0.055), (-0.14 + i * 0.2, 0.05, 0.055), 0.006, "#6f9aa8",
               sides=4, mat="water")
    p.tube((-0.25, 0.12, 0.02), (-0.25, 0.12, 0.34), 0.025, STONE_DARK, sides=6)
    p.box((-0.25, 0.1, 0.36), (0.1, 0.08, 0.1), BRASS, bevel=0.01, mat="metal")
    p.ball((-0.25, 0.1, 0.38), (0.05, 0.05, 0.05), FIRE_HOT, seg=10, rings=6, mat="glow")
    p.ball((0.2, 0.02, 0.18), (0.07, 0.06, 0.06), "#9ac0d0", seg=10, rings=6, mat="glow")
    for i in range(3):
        p.ball((-0.1 + i * 0.1, -0.02, 0.12), (0.02, 0.02, 0.02), "#8fb4c9", seg=6, rings=4)


def forge(p):
    p.box((0, 0.02, 0.08), (0.4, 0.24, 0.1), STONE_DARK, bevel=0.01)
    p.box((0, 0.02, 0.2), (0.2, 0.16, 0.08), "#5a5560", bevel=0.012, mat="metal")
    p.tube((-0.22, 0, 0.02), (-0.22, 0, 0.34), 0.045, STONE, sides=6)
    p.tube((0.22, 0, 0.02), (0.22, 0, 0.34), 0.045, STONE, sides=6)
    p.tube((-0.22, 0, 0.34), (0.22, 0, 0.34), 0.035, STONE, sides=6)
    p.ball((0, 0.02, 0.16), (0.12, 0.08, 0.1), FIRE, seg=12, rings=8, mat="glow")
    p.tube((0.16, -0.14, 0.02), (0.22, -0.22, 0.2), 0.018, "#5a3421", sides=5)
    p.box((0.22, -0.24, 0.22), (0.1, 0.06, 0.05), "#5a5560", bevel=0.008, mat="metal")
    p.ball((0, 0.02, 0.3), (0.03, 0.03, 0.03), FIRE_HOT, seg=8, rings=5, mat="glow")


def valhalla(p):
    p.box((0, 0.02, 0.06), (0.48, 0.24, 0.08), "#4a2a19", bevel=0.01)
    p.box((0, 0.02, 0.14), (0.36, 0.2, 0.1), STONE, bevel=0.01)
    p.prism([(-0.3, 0.18), (0.3, 0.18), (0.0, 0.38)], 0.26, (0, 0.02, 0), RED, mat="wood")
    p.tube((0, 0.02, 0.38), (0, 0.02, 0.46), 0.012, GOLD, sides=4, mat="metal")
    for sx in (-1, 1):
        p.ball((sx * 0.18, -0.1, 0.16), (0.08, 0.02, 0.08), BRASS, seg=12, rings=6, mat="metal")
        p.ball((sx * 0.18, -0.12, 0.16), (0.03, 0.01, 0.03), GOLD, seg=8, rings=4, mat="glow")
    p.tube((0.3, -0.08, 0.06), (0.3, -0.08, 0.2), 0.025, "#d9b56a", r2=0.04, sides=6, mat="metal")


def sahara(p):
    for i, (x, y, r) in enumerate(((-0.16, -0.02, 0.2), (0.14, 0.04, 0.18), (0.0, -0.16, 0.15))):
        p.dome((x, y, 0.06), (r, r * 0.7, 0.12), SAND_LIGHT if i % 2 else SAND, seg=12, rings=6, mat="stone")
    p.tube((0.0, 0.02, 0.06), (0.0, 0.02, 0.3), 0.025, "#5a3421", sides=6)
    for i in range(5):
        a = -0.9 + i * 0.45
        p.blade((0, 0.02, 0.3), (math.sin(a) * 0.24, 0.02 + math.cos(a) * 0.16, 0.38), 0.05, GREEN, thick=0.01, mat="plant")
    p.ball((0.24, 0.04, 0.34), (0.08, 0.04, 0.08), FIRE_HOT, seg=12, rings=7, mat="glow")
    p.ball((-0.24, -0.12, 0.18), (0.03, 0.03, 0.03), "#9ac0d0", seg=6, rings=4, mat="glow")


def jade_palace(p):
    p.box((0, 0.02, 0.06), (0.46, 0.3, 0.08), MARBLE, bevel=0.01)
    for sx in (-1, 1):
        p.tube((sx * 0.15, 0.02, 0.1), (sx * 0.15, 0.02, 0.28), 0.03, RED, sides=7)
    p.prism([(-0.28, 0.28), (0.28, 0.28), (0.4, 0.38), (0.0, 0.5), (-0.4, 0.38)], 0.34,
            (0, 0.02, 0), JADE, mat="jade")
    p.ball((0, 0.02, 0.3), (0.04, 0.04, 0.04), FIRE_HOT, seg=8, rings=5, mat="glow")
    for i in range(3):
        p.ball((-0.2 + i * 0.2, -0.16, 0.1), (0.03, 0.03, 0.03), ROSE, seg=8, rings=5, mat="plant")
    p.tube((-0.3, -0.08, 0.08), (-0.3, -0.08, 0.24), 0.015, BRASS, sides=5, mat="metal")


def charybdis(p):
    for i in range(4):
        p.torus((0, 0, 0.05 + i * 0.012), 0.26 - i * 0.05, 0.022, WATER_LIGHT if i % 2 else WATER,
                seg=20, sides=5, r=rot(0, 0, i * 0.3), mat="water")
    p.ball((0, 0, 0.06), (0.06, 0.06, 0.06), NIGHT, seg=10, rings=6)
    for i in range(3):
        a = i * math.tau / 3
        p.tube((math.cos(a) * 0.28, math.sin(a) * 0.28, 0.02), (math.cos(a) * 0.3, math.sin(a) * 0.3, 0.14),
               0.05, STONE, r2=0.02, sides=6)
    p.box((0.12, -0.08, 0.12), (0.12, 0.05, 0.02), "#5a3421", bevel=0.004)
    p.tube((0.12, -0.08, 0.12), (0.12, -0.08, 0.22), 0.008, BRASS, sides=4, mat="metal")


def library(p):
    p.box((0, 0.02, 0.06), (0.48, 0.24, 0.08), "#4a2a19", bevel=0.01)
    for sx in (-1, 1):
        p.tube((sx * 0.2, 0.02, 0.1), (sx * 0.2, 0.02, 0.3), 0.035, MARBLE, sides=7)
        p.box((sx * 0.2, 0.02, 0.32), (0.1, 0.1, 0.04), MARBLE, bevel=0.006)
    p.box((0, 0.02, 0.2), (0.16, 0.12, 0.02), PARCHMENT, bevel=0.004, r=rot(0, 0.15, 0))
    p.box((0.1, 0.02, 0.21), (0.12, 0.1, 0.015), "#d9c18f", r=rot(0, -0.15, 0))
    for i in range(4):
        p.box((-0.33 + i * 0.03, 0.02, 0.14), (0.02, 0.16, 0.12), [RED, GREEN, "#5a4a2c", PURPLE][i], bevel=0.003)
    p.ball((0, 0.02, 0.34), (0.04, 0.04, 0.04), FIRE_HOT, seg=8, rings=5, mat="glow")


def ragnarok(p):
    p.ball((0, 0.02, 0.28), (0.22, 0.04, 0.16), RED, seg=16, rings=8, mat="glow")
    p.tube((0, 0.02, 0.02), (0, 0.02, 0.3), 0.04, "#3a2114", sides=7)
    for i in range(5):
        a = -1.0 + i * 0.5
        p.blade((0, 0.02, 0.18), (math.sin(a) * 0.25, 0.02 + math.cos(a) * 0.15, 0.34), 0.06, "#5a3421",
                thick=0.01, mat="plant")
    p.tube((-0.26, -0.02, 0.02), (0.26, -0.02, 0.02), 0.025, "#8a7a6a", sides=5)
    p.ball((0.18, -0.08, 0.12), (0.05, 0.05, 0.05), FIRE, seg=10, rings=6, mat="glow")


def lotus(p):
    p.ball((0, 0, 0.06), (0.28, 0.24, 0.04), WATER, seg=18, rings=8, mat="water")
    for i in range(5):
        a = i * math.tau / 5
        x, y = math.cos(a) * 0.15, math.sin(a) * 0.13
        p.ball((x, y, 0.09), (0.08, 0.06, 0.012), GREEN_LIGHT, seg=10, rings=6, mat="plant")
        p.petal((x, y, 0.11), (0.04, 0.015, 0.07), PINK, r=rot(0.3, a, 0), mat="plant")
    p.ball((0, 0, 0.12), (0.03, 0.03, 0.02), FIRE_HOT, seg=8, rings=5, mat="glow")
    p.tube((-0.26, -0.1, 0.02), (-0.26, -0.1, 0.18), 0.015, GREEN, sides=5, mat="plant")


def atlantis(p):
    p.ball((0, 0, 0.06), (0.3, 0.26, 0.04), WATER, seg=18, rings=8, mat="water")
    for i, (x, y, tilt) in enumerate(((-0.14, 0.0, -0.25), (0.0, 0.04, 0.1), (0.14, -0.02, 0.3))):
        p.tube((x, y, 0.02), (x + tilt * 0.2, y, 0.28), 0.035, MARBLE, r2=0.025, sides=7)
        p.box((x + tilt * 0.2, y, 0.29), (0.1, 0.1, 0.03), MARBLE, bevel=0.005)
    for i in range(5):
        p.ball((-0.2 + i * 0.1, -0.06, 0.12 + (i % 3) * 0.05), (0.02, 0.02, 0.02), "#bfe8ef", seg=6, rings=4, mat="glow")
    p.tube((0.2, 0.08, 0.02), (0.24, 0.08, 0.16), 0.02, "#9ac0d0", sides=5, mat="water")


def delphi(p):
    for i in range(3):
        p.tube((-0.15 + i * 0.15, 0.02, 0.02), (-0.15 + i * 0.15, 0.02, 0.26), 0.025, MARBLE, sides=6)
    p.box((0, 0.02, 0.28), (0.4, 0.12, 0.04), MARBLE, bevel=0.005)
    p.prism([(-0.24, 0.3), (0.24, 0.3), (0.0, 0.42)], 0.12, (0, 0.02, 0), MARBLE)
    p.tube((0, -0.12, 0.02), (0, -0.12, 0.16), 0.02, BRASS, sides=5, mat="metal")
    p.ball((0, -0.12, 0.2), (0.06, 0.05, 0.04), BRASS, seg=10, rings=6, mat="metal")
    for i in range(3):
        p.ball((-0.03 + i * 0.03, -0.12, 0.26 + i * 0.04), (0.03, 0.03, 0.05), "#d9e6e2", seg=8, rings=5, mat="glow")


def pillars(p):
    for i, x in enumerate((-0.18, 0.0, 0.18)):
        p.tube((x, 0.02, 0.02), (x, 0.02, 0.3), 0.035, MARBLE, sides=7)
        p.box((x, 0.02, 0.32), (0.1, 0.1, 0.035), MARBLE, bevel=0.005)
    p.ball((0, 0.02, 0.3), (0.16, 0.04, 0.15), "#f0d9a8", seg=14, rings=8, mat="glow")
    for i in range(6):
        a = i * math.tau / 6
        p.ball((math.cos(a) * 0.28, 0.02 + math.sin(a) * 0.16, 0.38), (0.012, 0.012, 0.012),
               WHITE, seg=6, rings=4, mat="glow")


BUILDERS = {
    "peak_of_olympus": (peak, MARBLE),
    "bifrost_rainbow": (bifrost, "#8a9ab0"),
    "scales_of_maat": (maat, SAND),
    "peach_orchard": (orchard, GREEN),
    "labyrinth_crete": (labyrinth, GREEN),
    "well_of_mimir": (mimir, STONE),
    "river_styx": (styx, NIGHT),
    "forge_hephaestus": (forge, STONE_DARK),
    "hall_of_valhalla": (valhalla, "#4a2a19"),
    "mirage_sahara": (sahara, SAND),
    "jade_palace": (jade_palace, JADE),
    "whirlpool_charybdis": (charybdis, WATER),
    "library_alexandria": (library, "#4a2a19"),
    "ragnarok_twilight": (ragnarok, "#5a3421"),
    "lotus_pond": (lotus, WATER),
    "sunken_atlantis": (atlantis, WATER),
    "oracle_delphi": (delphi, MARBLE),
    "pillars_creation": (pillars, MARBLE),
}


def build():
    reset()
    for loc_id, (fn, base_color) in BUILDERS.items():
        root = empty(f"loc_{loc_id}")
        p = Piece(f"loc_{loc_id}_mesh", "stone")
        base(p, base_color)
        fn(p)
        p.build(parent=root, name=f"loc_{loc_id}_mesh")
    export("locations.glb")


if __name__ == "__main__":
    build()
    print("Built locations.glb")

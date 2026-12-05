"""Twelve emblem relics for the mythic card dioramas."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import Piece, empty, export, reset, rot  # noqa: E402

GOLD = "#e0b35a"
BRASS = "#c9974a"
DARK = "#3a2a1c"
JADE = "#4f8a72"
JADE_LIGHT = "#8fd0b0"
CYAN = "#a8d8e8"
AMBER = "#e0a24a"
ROSE = "#c97a86"
PURPLE = "#8a6aa8"
WHITE = "#f1e0bb"


def bolt():
    root = empty("relic_bolt")
    p = Piece("relic_bolt_mesh", "metal")
    profile = [(-0.09, 0.45), (0.11, 0.45), (0.02, 0.12), (0.2, 0.12), (-0.04, -0.46), (0.06, -0.05), (-0.14, -0.05)]
    p.prism(profile, 0.14, (0, 0, 0), GOLD, mat="metal")
    p.prism(profile, 0.04, (0, -0.09, 0), "#fff0b0", mat="glow")
    p.ball((0, 0, 0.48), (0.03, 0.03, 0.03), "#fff0b0", seg=8, rings=5, mat="glow")
    p.build(parent=root, name="relic_bolt_mesh")
    return root


def shield():
    root = empty("relic_shield")
    p = Piece("relic_shield_mesh", "metal")
    profile = [(-0.3, 0.28), (0.3, 0.28), (0.34, 0.06), (0.2, -0.32), (0, -0.44), (-0.2, -0.32), (-0.34, 0.06)]
    p.prism(profile, 0.1, (0, 0, 0), GOLD, mat="metal")
    p.prism(profile, 0.04, (0, -0.07, 0), "#3d5a4a", mat="jade")
    p.ball((0, -0.1, 0.03), (0.1, 0.04, 0.1), BRASS, seg=12, rings=6, mat="metal")
    p.star((0, -0.13, 0.03), 0.09, 0.015, WHITE, points=5, mat="glow")
    p.build(parent=root, name="relic_shield_mesh")
    return root


def trident():
    root = empty("relic_trident")
    p = Piece("relic_trident_mesh", "metal")
    p.tube((0, 0, -0.46), (0, 0, 0.38), 0.035, GOLD, sides=8, mat="metal")
    p.tube((-0.2, 0, 0.2), (0.2, 0, 0.2), 0.035, GOLD, sides=8, mat="metal")
    for x in (-0.2, 0, 0.2):
        p.tube((x, 0, 0.2), (x, 0, 0.5), 0.028, GOLD, r2=0.004, sides=6, mat="metal")
    p.ball((0, 0, 0.38), (0.06, 0.06, 0.06), CYAN, seg=10, rings=6, mat="glow")
    p.build(parent=root, name="relic_trident_mesh")
    return root


def owl():
    root = empty("relic_owl")
    p = Piece("relic_owl_mesh", "metal")
    p.tube((-0.3, 0, -0.42), (0.3, 0, -0.42), 0.035, DARK, sides=6)
    p.ball((0, 0, 0.02), (0.2, 0.16, 0.25), GOLD, seg=16, rings=10, mat="metal")
    p.ball((0, -0.02, 0.26), (0.19, 0.16, 0.17), GOLD, seg=16, rings=10, mat="metal")
    p.ball((0, -0.15, 0.25), (0.16, 0.03, 0.13), "#3d5a4a", seg=14, rings=8, mat="jade")
    for sx in (-1, 1):
        p.ball((sx * 0.07, -0.185, 0.28), (0.05, 0.02, 0.05), WHITE, seg=10, rings=6, mat="glow")
        p.ball((sx * 0.07, -0.2, 0.28), (0.024, 0.012, 0.024), DARK, seg=8, rings=5)
        p.tube((sx * 0.13, -0.02, 0.38), (sx * 0.18, -0.02, 0.52), 0.045, GOLD, r2=0.005, sides=5, mat="metal")
        p.petal((sx * 0.19, 0, 0.02), (0.06, 0.14, 0.18), BRASS, r=rot(0, 0, sx * 0.4), mat="metal")
    p.tube((0, -0.16, 0.22), (0, -0.24, 0.19), 0.03, BRASS, r2=0.005, sides=5, mat="metal")
    p.build(parent=root, name="relic_owl_mesh")
    return root


def hammer():
    root = empty("relic_hammer")
    p = Piece("relic_hammer_mesh", "metal")
    p.box((0, 0, 0.32), (0.46, 0.22, 0.2), GOLD, bevel=0.02, mat="metal")
    p.box((0, 0, 0.32), (0.5, 0.14, 0.14), BRASS, bevel=0.015, mat="metal")
    p.tube((0, 0, -0.44), (0, 0, 0.24), 0.045, DARK, sides=8)
    p.torus((0, 0, -0.32), 0.05, 0.012, GOLD, seg=14, sides=5, r=rot(math.pi / 2, 0, 0), mat="metal")
    p.ball((0, 0, 0.32), (0.1, 0.02, 0.1), "#fff0b0", seg=10, rings=5, mat="glow")
    p.build(parent=root, name="relic_hammer_mesh")
    return root


def wolf():
    root = empty("relic_wolf")
    p = Piece("relic_wolf_mesh", "metal")
    p.ball((0, 0, 0.1), (0.22, 0.2, 0.24), DARK, seg=16, rings=10, mat="metal")
    p.tube((0, -0.1, 0.16), (0, -0.34, 0.02), 0.11, DARK, r2=0.05, sides=8, mat="metal")
    p.tube((-0.12, 0.02, 0.26), (-0.18, 0.02, 0.46), 0.06, DARK, r2=0.005, sides=5, mat="metal")
    p.tube((0.12, 0.02, 0.26), (0.18, 0.02, 0.46), 0.06, DARK, r2=0.005, sides=5, mat="metal")
    for sx in (-1, 1):
        p.ball((sx * 0.08, -0.18, 0.18), (0.028, 0.015, 0.028), AMBER, seg=8, rings=5, mat="glow")
    p.tube((0, -0.34, 0.02), (0, -0.39, -0.02), 0.04, GOLD, r2=0.02, sides=6, mat="metal")
    p.torus((0, 0.06, 0.28), 0.14, 0.018, GOLD, seg=16, sides=5, r=rot(math.pi / 2, 0, 0), mat="metal")
    p.build(parent=root, name="relic_wolf_mesh")
    return root


def sun():
    root = empty("relic_sun")
    p = Piece("relic_sun_mesh", "metal")
    p.ball((0, 0, 0), (0.24, 0.06, 0.24), GOLD, seg=20, rings=10, mat="metal")
    p.ball((0, -0.07, 0), (0.15, 0.03, 0.15), "#fff0b0", seg=16, rings=8, mat="glow")
    for i in range(12):
        a = i * math.tau / 12
        p.tube((math.cos(a) * 0.27, 0, math.sin(a) * 0.27),
               (math.cos(a) * 0.43, 0, math.sin(a) * 0.43), 0.035, AMBER, r2=0.005, sides=5, mat="metal")
    p.build(parent=root, name="relic_sun_mesh")
    return root


def ankh():
    root = empty("relic_ankh")
    p = Piece("relic_ankh_mesh", "metal")
    p.torus((0, 0, 0.24), 0.15, 0.045, GOLD, seg=18, sides=7, mat="metal")
    p.tube((0, 0, 0.08), (0, 0, -0.46), 0.055, GOLD, sides=8, mat="metal")
    p.tube((-0.24, 0, 0.02), (0.24, 0, 0.02), 0.05, GOLD, sides=8, mat="metal")
    p.tube((-0.04, 0, 0.2), (0.04, 0, 0.2), 0.02, "#fff0b0", sides=5, mat="glow")
    p.build(parent=root, name="relic_ankh_mesh")
    return root


def scarab():
    root = empty("relic_scarab")
    p = Piece("relic_scarab_mesh", "jade")
    p.ball((0, 0, 0.02), (0.22, 0.14, 0.24), JADE, seg=16, rings=10, mat="jade")
    p.ball((0, 0.08, 0.04), (0.25, 0.1, 0.2), JADE_LIGHT, seg=16, rings=10, mat="jade")
    p.ball((0, -0.2, 0.1), (0.11, 0.08, 0.09), DARK, seg=12, rings=8)
    p.tube((0, -0.24, 0.12), (0, -0.34, 0.1), 0.025, GOLD, sides=5, mat="metal")
    for sx in (-1, 1):
        p.tube((sx * 0.18, 0.02, 0.06), (sx * 0.32, 0.02, -0.02), 0.02, GOLD, sides=5, mat="metal")
        p.ball((sx * 0.11, -0.2, 0.2), (0.025, 0.015, 0.025), AMBER, seg=8, rings=5, mat="glow")
    p.torus((0, 0.0, -0.22), 0.16, 0.018, GOLD, seg=16, sides=5, r=rot(math.pi / 2, 0, 0), mat="metal")
    p.build(parent=root, name="relic_scarab_mesh")
    return root


def staff():
    root = empty("relic_staff")
    p = Piece("relic_staff_mesh", "metal")
    p.tube((0, 0, -0.48), (0, 0, 0.32), 0.04, DARK, sides=8)
    p.tube((-0.06, 0, 0.3), (0.06, 0, 0.3), 0.035, GOLD, sides=6, mat="metal")
    p.ball((0, 0, 0.42), (0.12, 0.12, 0.12), JADE, seg=14, rings=8, mat="jade")
    p.torus((0, 0, 0.42), 0.16, 0.018, GOLD, seg=18, sides=5, r=rot(math.pi / 2, 0, 0), mat="metal")
    p.torus((0, 0, 0.42), 0.16, 0.018, GOLD, seg=18, sides=5, r=rot(math.pi / 2, 0, math.pi / 2), mat="metal")
    p.ball((0, 0, 0.42), (0.05, 0.05, 0.05), "#e8fff2", seg=10, rings=6, mat="glow")
    p.build(parent=root, name="relic_staff_mesh")
    return root


def lotus():
    root = empty("relic_lotus")
    p = Piece("relic_lotus_mesh", "jade")
    for i in range(6):
        a = i * math.tau / 6
        p.petal((math.sin(a) * 0.14, 0, math.cos(a) * 0.12 + 0.04), (0.11, 0.035, 0.25), JADE_LIGHT,
                r=rot(0.5 if i % 2 else 0.2, a, 0), mat="jade")
    p.petal((0, 0, 0.16), (0.13, 0.04, 0.26), ROSE, r=rot(0.1, 0, 0), mat="jade")
    p.ball((0, 0, 0.12), (0.07, 0.04, 0.07), GOLD, seg=12, rings=6, mat="metal")
    p.tube((0, 0, -0.38), (0, 0, -0.08), 0.035, JADE, sides=6, mat="jade")
    p.torus((0, 0, -0.18), 0.16, 0.018, GOLD, seg=18, sides=5, r=rot(math.pi / 2, 0, 0), mat="metal")
    p.build(parent=root, name="relic_lotus_mesh")
    return root


def dragon():
    root = empty("relic_dragon")
    p = Piece("relic_dragon_mesh", "jade")
    points = [(-0.34, -0.3), (-0.16, -0.12), (0.14, -0.04), (-0.06, 0.12), (0.24, 0.24), (0.1, 0.42)]
    for i in range(len(points) - 1):
        z0 = points[i][1]
        z1 = points[i + 1][1]
        p.tube((points[i][0], 0, z0), (points[i + 1][0], 0, z1), 0.07 - i * 0.008,
               JADE if i % 2 else JADE_LIGHT, sides=8, mat="jade")
    p.ball((0.1, 0, 0.46), (0.12, 0.1, 0.11), JADE, seg=14, rings=8, mat="jade")
    p.tube((0.1, 0, 0.46), (0.24, 0, 0.42), 0.06, JADE, r2=0.02, sides=6, mat="jade")
    for sx in (-1, 1):
        p.ball((0.1 + sx * 0.06, -0.08, 0.49), (0.022, 0.012, 0.022), AMBER, seg=8, rings=5, mat="glow")
    p.tube((0.1, 0, 0.52), (0.06, 0, 0.68), 0.025, GOLD, r2=0.004, sides=5, mat="metal")
    p.tube((0.16, 0, 0.52), (0.22, 0, 0.66), 0.022, GOLD, r2=0.004, sides=5, mat="metal")
    p.build(parent=root, name="relic_dragon_mesh")
    return root


BUILDERS = [bolt, shield, trident, owl, hammer, wolf, sun, ankh, scarab, staff, lotus, dragon]


def build():
    reset()
    for builder in BUILDERS:
        builder()
    export("relics.glb")


if __name__ == "__main__":
    build()
    print("Built relics.glb")

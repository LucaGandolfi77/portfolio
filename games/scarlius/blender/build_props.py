"""Blender-rendered props for the Scarlius inventory and minigames."""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from common import (  # noqa: E402
    Piece, add_area, add_point, assets_dir, reset, render_still,
    setup_camera, setup_render, setup_world,
)

INK = "#0c0716"
GOLD = "#e0b35a"
PINK = "#ff2e88"
CYAN = "#3dfcff"
GREEN = "#3ddc97"
CREAM = "#f1e0bb"
TEAL = "#1d5a5f"
BLUE = "#2a7a8a"
WALNUT = "#5a3421"
WHITE = "#fff4dc"
RED = "#8a2a28"


def setup():
    reset()
    setup_world(INK, 0.2)
    setup_camera((0, -5.0, 0.95), (0, 0, 0.45), ortho_scale=1.1)
    add_area("Key", (-2.0, -2.6, 3.0), 320, "#ffd8a0", size=2.5, target=(0, 0, 0.5))
    add_area("Fill", (2.0, -1.5, 1.8), 150, CYAN, size=2.0, target=(0, 0, 0.5))
    add_point("Glow", (0, -1.2, 1.3), 35, PINK, radius=0.3)
    setup_render(300, 300, transparent=True, quality=92, samples=18)


def render(piece, name):
    obj = piece.build(name=name + "_mesh")
    render_still(os.path.join(assets_dir("props"), name + ".webp"))
    bpy.data.objects.remove(obj, do_unlink=True)
    print("Rendered prop", name)


def glass():
    p = Piece("glass", "water")
    p.tube((0, 0, 0.05), (0, 0, 0.6), 0.22, "#aee9ff", r2=0.16, sides=16, cap=False, mat="water")
    p.tube((0, 0, 0.05), (0, 0, 0.08), 0.23, "#aee9ff", r2=0.22, sides=16, mat="water")
    p.torus((0, 0, 0.6), 0.17, 0.012, "#dff8ff", seg=18, sides=5, r=None, mat="glow")
    for z in (0.28, 0.42):
        p.torus((0, 0, z), 0.18, 0.008, "#dff8ff", seg=18, sides=4, r=None, mat="glow")
    render(p, "glass")


def key():
    p = Piece("key", "metal")
    p.torus((0, 0, 0.55), 0.24, 0.055, GOLD, seg=20, sides=7, r=None, mat="metal")
    p.tube((0.22, 0, 0.55), (0.7, 0, 0.55), 0.055, GOLD, sides=8, mat="metal")
    p.box((0.52, 0, 0.55), (0.08, 0.08, 0.22), GOLD, bevel=0.02, mat="metal")
    p.box((0.64, 0, 0.55), (0.08, 0.08, 0.16), GOLD, bevel=0.02, mat="metal")
    p.box((0.4, 0, 0.55), (0.05, 0.05, 0.3), GOLD, bevel=0.01, mat="metal")
    render(p, "key")


def inferno():
    p = Piece("inferno", "water")
    p.tube((0, 0, 0.08), (0, 0, 0.5), 0.16, "#8a1538", r2=0.12, sides=16, mat="water")
    p.tube((0, 0, 0.48), (0, 0, 0.55), 0.2, GOLD, r2=0.18, sides=16, mat="metal")
    p.tube((0.1, 0, 0.55), (0.1, 0, 0.8), 0.025, GOLD, sides=6, mat="metal")
    p.ball((0.1, 0, 0.84), (0.1, 0.08, 0.12), "#ffb45a", seg=12, rings=7, mat="glow")
    p.ball((0.1, -0.06, 0.86), (0.05, 0.02, 0.06), "#fff0b0", seg=8, rings=5, mat="glow")
    p.tube((0, 0, 0.56), (0, 0, 0.62), 0.14, "#c94158", r2=0.12, sides=12, mat="water")
    p.torus((0, 0, 0.16), 0.18, 0.018, GOLD, seg=20, sides=5, r=None, mat="metal")
    render(p, "inferno")


def keg():
    p = Piece("keg", "metal")
    p.tube((0, 0, 0.08), (0, 0, 0.62), 0.32, "#8a6a32", r2=0.34, sides=18, mat="metal")
    p.tube((0, 0, 0.62), (0, 0, 0.72), 0.28, "#c9983f", r2=0.22, sides=16, mat="metal")
    p.torus((0, 0, 0.12), 0.33, 0.025, "#6d4e1a", seg=24, sides=6, r=None, mat="metal")
    p.torus((0, 0, 0.58), 0.33, 0.025, "#6d4e1a", seg=24, sides=6, r=None, mat="metal")
    p.ball((0, -0.34, 0.4), (0.16, 0.02, 0.16), CREAM, seg=14, rings=8)
    p.box((0, -0.35, 0.37), (0.04, 0.02, 0.12), GOLD, bevel=0.006, mat="metal")
    p.ball((0, -0.36, 0.43), (0.06, 0.02, 0.06), GOLD, seg=10, rings=6, mat="metal")
    render(p, "keg")


def bottle():
    p = Piece("bottle", "water")
    p.tube((0, 0, 0.05), (0, 0, 0.52), 0.16, "#0fbf9c", r2=0.15, sides=12, mat="water")
    p.tube((0, 0, 0.52), (0, 0, 0.8), 0.06, "#0fbf9c", sides=8, mat="water")
    p.tube((0, 0, 0.78), (0, 0, 0.88), 0.075, GOLD, sides=8, mat="metal")
    p.ball((0, -0.17, 0.3), (0.12, 0.02, 0.12), CREAM, seg=12, rings=7)
    p.torus((0, 0, 0.36), 0.16, 0.01, CYAN, seg=16, sides=4, r=None, mat="glow")
    render(p, "bottle")


def ball():
    p = Piece("ball", "paper")
    p.ball((0, 0, 0.4), (0.3, 0.28, 0.3), "#f4f7fb", seg=16, rings=10)
    for i in range(5):
        a = i * 1.3
        p.ball((math.cos(a) * 0.18, -0.23, 0.4 + math.sin(a) * 0.16), (0.07, 0.015, 0.07),
               "#c2ccd6", seg=8, rings=5)
    p.tube((-0.2, -0.23, 0.2), (0.2, -0.23, 0.52), 0.012, "#9aa7b5", sides=4)
    p.tube((-0.18, -0.24, 0.56), (0.2, -0.24, 0.24), 0.012, "#9aa7b5", sides=4)
    render(p, "ball")


def deck():
    p = Piece("deck", "metal")
    p.box((0, 0, 0.28), (1.1, 0.42, 0.18), "#20142a", bevel=0.03)
    p.box((0, -0.22, 0.28), (1.02, 0.02, 0.14), "#3a2450")
    for i in range(4):
        p.ball((-0.36 + i * 0.24, -0.25, 0.3), (0.06, 0.02, 0.06), [PINK, CYAN, GOLD, GREEN][i],
               seg=8, rings=5, mat="glow")
    for i in range(3):
        p.box((-0.3 + i * 0.3, -0.25, 0.48), (0.18, 0.02, 0.04), GOLD, bevel=0.005, mat="metal")
    p.box((0, 0, 0.55), (0.95, 0.28, 0.035), "#4a2a3a", bevel=0.01)
    for i in range(8):
        p.box((-0.4 + i * 0.115, -0.16, 0.57), (0.035, 0.02, 0.02), CYAN, bevel=0.003, mat="glow")
    render(p, "deck")


def main():
    setup()
    for fn in (glass, key, inferno, keg, bottle, ball, deck):
        fn()


if __name__ == "__main__":
    main()

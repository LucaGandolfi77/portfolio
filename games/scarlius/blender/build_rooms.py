"""Blender-rendered room dioramas for Scarlius — La Notte di Fidenza.

Each room is rendered twice from the same orthographic camera:
- `<room>_bg.webp`: opaque background plate.
- `<room>_fg.webp`: transparent foreground plate for Phaser parallax.

Coordinates: Blender Z-up, camera at -Y looking toward +Y. The 720x1280
portrait frame maps to roughly 4.9 world units wide and 8.7 tall.
"""
import math
import os
import sys

import bpy

sys.path.insert(0, os.path.dirname(__file__))
from common import (  # noqa: E402
    Piece, add_area, add_point, assets_dir, neon_text, reset,
    render_still, set_render_hidden, setup_camera, setup_render,
    setup_world,
)

# Warm late-night neon palette
INK = "#0c0716"
PLUM = "#2a0f3a"
PLUM_DARK = "#190b27"
WALNUT = "#5a3421"
WALNUT_DARK = "#3a2115"
OAK = "#8a5a36"
OAK_LIGHT = "#b07a45"
BRICK = "#6e3a2c"
BRICK_DARK = "#4a2418"
TEAL = "#1d5a5f"
TEAL_LIGHT = "#4f9a94"
CREAM = "#f1e0bb"
PAPER = "#e2cda2"
AMBER = "#ffd166"
NEON_PINK = "#ff2e88"
NEON_CYAN = "#3dfcff"
NEON_GREEN = "#3ddc97"
GOLD = "#e0b35a"
BLACK = "#120a10"
WHITE = "#fff4dc"
SAND = "#c9975a"
SAND_LIGHT = "#e0b878"
LEAF = "#3e6a4c"
LEAF_LIGHT = "#6f9a62"
GLASS_BLUE = "#7fb7a3"

EXTRAS = []


def add_text(*args, **kwargs):
    obj = neon_text(*args, **kwargs)
    EXTRAS.append(obj)
    return obj


def cam_and_lights():
    setup_world(INK, 0.28)
    setup_camera((0, -9.0, 4.0), (0, 0, 1.1), ortho_scale=4.5)
    add_area("Key", (-2.6, -3.2, 4.4), 520, "#ffd8a0", size=4.5, target=(0, 0, 1.2))
    add_area("Fill", (2.8, -2.0, 2.6), 260, TEAL_LIGHT, size=3.2, target=(0, 0, 1.0))
    add_area("Rim", (0, 2.3, 3.8), 380, NEON_PINK, size=3.0, target=(0, 0, 1.4))
    add_point("NeonGlow", (0, 1.2, 3.5), 210, NEON_PINK, radius=0.8)


def wall_floor(bg, floor_color=WALNUT, wall_color=BRICK, wall_top=4.9, back=1.8, back_wall=True):
    bg.box((0, -5.0, -0.12), (5.2, 16.0, 0.18), floor_color)
    bg.box((0, -12.8, 0.03), (5.2, 0.1, 0.1), WALNUT_DARK)
    bg.box((-2.55, 0.0, wall_top / 2), (0.12, 6.2, wall_top), wall_color)
    bg.box((2.55, 0.0, wall_top / 2), (0.12, 6.2, wall_top), wall_color)
    if back_wall:
        bg.box((0, back, wall_top / 2), (5.2, 0.14, wall_top), wall_color)
        bg.box((0, back - 0.09, 0.55), (5.0, 0.06, 1.1), WALNUT_DARK)
        bg.box((0, back - 0.13, 1.12), (5.0, 0.04, 0.06), OAK_LIGHT)
        for x in (-2.1, -1.4, -0.7, 0, 0.7, 1.4, 2.1):
            bg.box((x, back - 0.12, 0.58), (0.035, 0.04, 1.02), WALNUT)
        for row in range(12):
            z = 1.28 + row * 0.28
            bg.box((0, back - 0.03, z), (5.02, 0.02, 0.018), BRICK_DARK)
            offset = 0.24 if row % 2 else 0
            for x in [-2.2 + offset + i * 0.48 for i in range(10)]:
                bg.box((x, back - 0.035, z + 0.14), (0.015, 0.01, 0.13), BRICK_DARK)


def table(bg, x, y, z=0.02, w=1.25, d=0.8, h=0.78, wood=OAK):
    bg.box((x, y, z + h), (w, d, 0.1), wood, bevel=0.02)
    bg.box((x, y, z + h - 0.06), (w * 0.9, d * 0.86, 0.04), WALNUT_DARK)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bg.box((x + sx * (w / 2 - 0.12), y + sy * (d / 2 - 0.12), z + h / 2),
                   (0.08, 0.08, h), WALNUT_DARK)
    bg.box((x, y, z + 0.05), (w * 0.72, d * 0.72, 0.03), BLACK)


def stool(bg, x, y, z=0.02, color="#8a3a32"):
    bg.tube((x, y, z), (x, y, z + 0.66), 0.08, WALNUT_DARK, sides=8)
    bg.tube((x, y, z + 0.66), (x, y, z + 0.72), 0.27, color, r2=0.25, sides=12)
    bg.torus((x, y, z + 0.2), 0.22, 0.015, GOLD, seg=16, sides=4, mat="metal")


def bottle(bg, x, y, z, color, h=0.52, r=0.08):
    bg.tube((x, y, z), (x, y, z + h * 0.62), r, color, r2=r * 1.04, sides=10)
    bg.tube((x, y, z + h * 0.62), (x, y, z + h * 0.82), r * 0.35, color, sides=8)
    bg.tube((x, y, z + h * 0.82), (x, y, z + h), r * 0.28, color, sides=8)
    bg.tube((x, y, z + h * 0.96), (x, y, z + h * 1.04), r * 0.3, GOLD, sides=8, mat="metal")


def glass_prop(bg, x, y, z, s=0.12):
    bg.tube((x, y, z), (x, y, z + s), s, GLASS_BLUE, r2=s * 0.75, sides=10, cap=False, mat="water")
    bg.torus((x, y, z + s), s * 0.78, 0.008, GLASS_BLUE, seg=12, sides=4, mat="water")


def plant(bg, x, y, z=0.05, size=0.7):
    bg.tube((x, y, z), (x, y, z + 0.35), 0.14, "#8a5a36", r2=0.18, sides=10, mat="ceramic")
    bg.ball((x, y, z + 0.36), (0.2, 0.2, 0.03), "#3a2a18", seg=12, rings=6)
    for i in range(7):
        a = i * 0.9
        bg.blade((x, y, z + 0.37),
                 (x + math.cos(a) * 0.3 * size, y + math.sin(a) * 0.22 * size, z + 0.35 + (i % 3) * 0.16 * size),
                 0.075 * size, LEAF if i % 2 else LEAF_LIGHT, thick=0.01, mat="plant")


def hanging_lamp(bg, x, y, z=4.2, shade=GOLD):
    bg.tube((x, y, z), (x, y, z + 0.7), 0.012, BLACK, sides=4)
    bg.tube((x, y, z - 0.22), (x, y, z), 0.22, shade, r2=0.08, sides=12, mat="metal")
    bg.ball((x, y, z - 0.26), (0.09, 0.09, 0.09), WHITE, seg=10, rings=6, mat="glow")


def neon_frame(bg, x, z, w, h, color):
    bg.box((x, 1.69, z), (w + 0.16, 0.1, h + 0.16), "#160b18")
    bg.box((x, 1.64, z + h / 2), (w, 0.04, 0.035), color, mat="glow")
    bg.box((x, 1.64, z - h / 2), (w, 0.04, 0.035), color, mat="glow")
    bg.box((x - w / 2, 1.64, z), (0.035, 0.04, h), color, mat="glow")
    bg.box((x + w / 2, 1.64, z), (0.035, 0.04, h), color, mat="glow")


def window_fidenza(bg, x, z, w=1.6, h=1.9):
    bg.box((x, 1.69, z), (w + 0.18, 0.12, h + 0.18), WALNUT_DARK)
    bg.box((x, 1.62, z), (w, 0.02, h), "#142a3a")
    bg.box((x, 1.60, z), (0.045, 0.02, h), WALNUT)
    bg.box((x, 1.60, z), (w, 0.02, 0.045), WALNUT)
    bg.ball((x + 0.45, 1.59, z + 0.55), (0.13, 0.01, 0.13), "#dce9f5", seg=14, rings=8, mat="glow")
    bg.box((x - 0.35, 1.58, z - 0.45), (0.18, 0.02, 0.5), "#1f3543")
    bg.box((x - 0.15, 1.58, z - 0.58), (0.24, 0.02, 0.3), "#1f3543")
    bg.box((x + 0.15, 1.58, z - 0.55), (0.18, 0.02, 0.32), "#1f3543")
    bg.prism([(-0.12, 0.64), (0.12, 0.64), (0.0, 0.82)], 0.03, (x - 0.32, 1.58, z - 0.3), "#1f3543")
    for i in range(5):
        bg.box((x - 0.7 + i * 0.3, 1.57, z - 0.78), (0.18, 0.02, 0.1), "#2a4353")
    for i in range(6):
        bg.box((x - 0.72 + i * 0.27, 1.56, z + 0.72), (0.08, 0.01, 0.018), "#6f9aa8")


def poster(bg, x, z, title_color):
    bg.box((x, 1.68, z), (0.82, 0.06, 0.98), BLACK)
    bg.box((x, 1.63, z), (0.72, 0.02, 0.88), PAPER)
    bg.box((x, 1.60, z + 0.2), (0.52, 0.01, 0.26), title_color, mat="glow")
    bg.box((x, 1.60, z - 0.05), (0.42, 0.01, 0.04), WALNUT_DARK)
    for i in range(3):
        bg.box((x, 1.60, z - 0.19 - i * 0.08), (0.48 - i * 0.05, 0.01, 0.022), WALNUT_DARK)


def base_room(name):
    global EXTRAS
    EXTRAS = []
    reset()
    setup_render(1080, 1920, transparent=False, quality=90, samples=20)
    cam_and_lights()
    bg = Piece(name + "_bg", "stone")
    fg = Piece(name + "_fg", "wood")
    return bg, fg


def sala():
    bg, fg = base_room("sala")
    wall_floor(bg, WALNUT, BRICK, wall_top=4.9)
    window_fidenza(bg, -1.1, 2.75, 1.8, 2.0)
    neon_frame(bg, 0.7, 3.55, 2.0, 0.72, NEON_PINK)
    add_text("sala_sign", "SCARLIUS", (0.7, 1.54, 3.55), 0.62, NEON_PINK, 5.0)
    add_text("sala_sub", "FIDENZA · VIA EMILIA", (0.7, 1.55, 3.05), 0.15, AMBER, 3.0)
    bg.box((1.95, 1.55, 2.2), (1.15, 0.26, 0.08), WALNUT)
    bg.box((1.95, 1.55, 1.55), (1.15, 0.26, 0.08), WALNUT)
    for i, color in enumerate([TEAL_LIGHT, NEON_PINK, GOLD, "#8a5a36", NEON_CYAN, "#6a4a7a"]):
        bottle(bg, 1.55 + i * 0.14, 1.53, 1.62 if i % 2 else 2.27, color, 0.42, 0.06)
    poster(bg, -2.12, 2.3, NEON_CYAN)
    table(bg, -1.45, -0.55, 0.02, 1.25, 0.78)
    table(bg, 1.25, -0.25, 0.02, 1.45, 0.82)
    table(bg, -0.25, -1.1, 0.02, 1.8, 0.9, 0.72)
    for x, y in ((-2.0, -0.4), (-0.7, -0.7), (0.65, -0.4), (1.85, -0.6)):
        stool(bg, x, y)
    plant(bg, -2.12, 0.15, 0.02, 0.8)
    plant(bg, 2.15, 0.0, 0.02, 0.7)
    bg.tube((2.05, -1.1, 0.03), (2.15, -1.0, 1.55), 0.022, "#8a5a36", sides=5)
    bg.tube((1.93, -1.12, 0.03), (2.02, -1.12, 0.25), 0.16, "#4a6a7a", r2=0.18, sides=10, mat="metal")
    for x in (-1.8, 0.1, 1.8):
        hanging_lamp(bg, x, -0.6, 4.15)
    fg.box((0, -1.65, 0.16), (5.0, 0.5, 0.32), WALNUT_DARK)
    fg.box((0, -1.62, 0.34), (5.0, 0.52, 0.04), OAK)
    for x in (-1.5, 0, 1.5):
        glass_prop(fg, x, -1.58, 0.35, 0.11)
    render_room("sala", bg, fg)


def bancone():
    bg, fg = base_room("bancone")
    wall_floor(bg, WALNUT_DARK, PLUM, wall_top=4.9)
    bg.box((0, 1.66, 2.6), (3.9, 0.08, 1.7), "#211526")
    for z in (2.0, 2.65, 3.3):
        bg.box((0, 1.52, z), (3.8, 0.24, 0.08), WALNUT)
    for row, colors in enumerate(([TEAL_LIGHT, NEON_PINK, GOLD, "#6a4a7a", NEON_CYAN],
                                  [GOLD, "#8a5a36", NEON_GREEN, NEON_PINK, TEAL_LIGHT],
                                  ["#6a4a7a", NEON_CYAN, GOLD, "#8a5a36", NEON_PINK])):
        for i, color in enumerate(colors):
            bottle(bg, -1.6 + i * 0.8, 1.45, 2.08 + row * 0.65, color, 0.42 + (i % 3) * 0.04, 0.07)
    for i in range(4):
        bg.box((-1.2 + i * 0.8, 1.58, 2.52), (0.5, 0.02, 0.85), "#4a3a3a", mat="metal")
    neon_frame(bg, -1.45, 3.9, 1.55, 0.42, NEON_CYAN)
    add_text("flair_sign", "FLAIR ZONE", (-1.45, 1.54, 3.9), 0.26, NEON_CYAN, 4.0)
    add_text("bancone_sub", "SCARLIUS · FIDENZA", (0.9, 1.55, 3.9), 0.2, AMBER, 3.0)
    bg.box((0, -1.05, 0.9), (4.7, 0.95, 1.25), WALNUT)
    bg.box((0, -1.05, 1.54), (4.8, 1.05, 0.1), OAK_LIGHT)
    bg.box((0, -0.55, 0.94), (4.6, 0.08, 1.05), WALNUT_DARK)
    for i in range(5):
        bg.box((-1.5 + i * 0.75, -0.58, 0.94), (0.02, 0.04, 0.95), OAK_LIGHT)
    for x in (-1.55, -1.15, -0.75):
        bg.tube((x, -1.4, 1.6), (x, -1.4, 2.25), 0.05, GOLD, sides=8, mat="metal")
        bg.tube((x, -1.4, 2.25), (x, -1.35, 2.45), 0.07, GOLD, r2=0.06, sides=8, mat="metal")
        bg.tube((x, -1.35, 2.25), (x, -1.2, 2.25), 0.035, GOLD, sides=6, mat="metal")
    for i in range(6):
        glass_prop(bg, -0.4 + i * 0.15, -1.45, 1.62, 0.1)
    plant(bg, 1.9, -1.2, 1.6, 0.6)
    for x in (-1.9, 0.0, 1.9):
        hanging_lamp(bg, x, -0.2, 4.2)
    fg.box((0, -1.75, 0.28), (5.2, 0.45, 0.55), OAK)
    fg.box((0, -1.76, 0.56), (5.2, 0.45, 0.04), OAK_LIGHT)
    for i in range(4):
        glass_prop(fg, -1.55 + i * 1.0, -1.7, 0.6, 0.11)
    render_room("bancone", bg, fg)


def bagno():
    bg, fg = base_room("bagno")
    wall_floor(bg, "#16343a", "#0f4a52", wall_top=4.9)
    tx = -2.4
    while tx < 2.6:
        bg.box((tx, 1.7, 2.4), (0.012, 0.02, 4.7), "#1d5a61")
        tx += 0.28
    for tz in range(0, 49):
        z = 0.15 + tz * 0.1
        bg.box((0, 1.7, z), (5.0, 0.02, 0.01), "#1d5a61")
    bg.box((-1.65, 0.9, 2.4), (1.5, 1.7, 0.05), "#5a7a82")
    bg.tube((-2.3, 0.2, 0.05), (-2.3, 0.2, 4.2), 0.035, "#8fb8c9", sides=6, mat="metal")
    bg.tube((-2.3, 0.2, 4.2), (-1.2, 0.2, 4.2), 0.035, "#8fb8c9", sides=6, mat="metal")
    bg.tube((-1.25, 0.2, 4.2), (-1.25, 0.2, 3.8), 0.055, "#8fb8c9", r2=0.16, sides=10, mat="metal")
    for i in range(7):
        bg.tube((-1.55 + i * 0.14, 0.2, 3.82), (-1.5 + i * 0.14, 0.2, 3.55), 0.006, "#bfe8ef", sides=4, mat="water")
    bg.box((1.55, 0.75, 1.05), (1.4, 0.75, 0.16), "#8fb8c9", bevel=0.02, mat="ceramic")
    bg.box((1.55, 0.75, 0.55), (0.6, 0.55, 1.0), "#3a6b7a")
    bg.box((1.55, 0.75, 1.22), (1.1, 0.55, 0.12), "#c9eef2", mat="water")
    bg.box((1.55, 0.2, 1.5), (0.9, 0.55, 0.12), "#2a1635")
    for i in range(4):
        bg.box((1.3 + i * 0.16, 0.2, 1.6), (0.08, 0.3, 0.04), [NEON_GREEN, NEON_PINK, AMBER, NEON_CYAN][i], mat="glow")
    bg.box((-0.55, 1.6, 2.35), (1.0, 0.04, 1.4), "#4a5a62", mat="metal")
    add_text("bagno_graffiti", "8 BIRRE O NIENTE", (0.8, 1.6, 3.9), 0.18, AMBER, 2.2)
    bg.box((1.95, 0.3, 0.45), (0.45, 0.5, 0.55), "#d9e6e2", bevel=0.05, mat="ceramic")
    bg.box((2.1, 0.3, 0.85), (0.3, 0.35, 0.3), "#d9e6e2", bevel=0.05, mat="ceramic")
    for i in range(7):
        fg.box((-2.3 + i * 0.2, -0.2, 2.4), (0.18, 0.03, 3.4), "#3a7a82" if i % 2 else "#2f6670")
    fg.tube((-2.3, -0.2, 4.12), (-0.9, -0.2, 4.12), 0.025, "#8fb8c9", sides=6, mat="metal")
    render_room("bagno", bg, fg)


def playa():
    bg, fg = base_room("playa")
    wall_floor(bg, SAND, "#7a4a35", wall_top=4.9, back_wall=False)
    bg.box((0, 1.98, 2.4), (5.2, 0.04, 4.8), "#101b33")
    # Duomo silhouette against the night sky
    bg.box((-1.7, 1.82, 3.6), (0.8, 0.04, 0.9), "#4a2a2a")
    bg.box((-1.7, 1.82, 4.1), (1.0, 0.04, 0.2), "#4a2a2a")
    bg.prism([(-0.28, 0), (0.28, 0), (0, 0.5)], 0.04, (-1.7, 1.82, 4.2), "#4a2a2a")
    bg.box((-0.7, 1.82, 3.3), (0.6, 0.04, 1.0), "#3a2020")
    bg.box((0, 1.55, 1.0), (5.2, 0.2, 2.0), "#6e3a2c")
    bg.box((0, 1.45, 0.98), (5.2, 0.02, 0.05), OAK_LIGHT)
    bg.box((0.9, 1.43, 0.7), (0.9, 0.05, 1.4), WALNUT_DARK)
    bg.box((0.9, 1.4, 1.35), (0.72, 0.02, 0.06), NEON_PINK, mat="glow")
    add_text("playa_sign", "LA PLAYA", (-0.55, 1.4, 2.7), 0.4, NEON_PINK, 4.5)
    add_text("playa_sub", "DEL SCARLIUS", (-0.55, 1.41, 2.28), 0.18, AMBER, 3.0)
    bg.ball((1.8, 1.92, 4.2), (0.22, 0.02, 0.22), "#e9e2c8", seg=16, rings=8, mat="glow")
    for i in range(14):
        bg.ball((-2.2 + (i * 0.31) % 4.4, 1.92, 3.4 + (i * 0.23) % 1.4),
                (0.012, 0.005, 0.012), WHITE, seg=6, rings=4, mat="glow")
    for i, (x, y, r) in enumerate(((-1.6, -1.1, 0.5), (1.9, -1.3, 0.55), (0.2, -1.5, 0.4))):
        bg.dome((x, y, 0.05), (r, r * 0.7, 0.16), SAND_LIGHT if i % 2 else SAND, seg=14, rings=7)
    bg.ball((1.5, -0.7, 0.2), (0.65, 0.55, 0.16), "#2a7a8a", seg=18, rings=8, mat="water")
    bg.torus((1.5, -0.7, 0.22), 0.62, 0.045, "#e0b35a", seg=22, sides=6, mat="metal")
    for x in (-2.0, 2.05):
        bg.tube((x, 0.9, 0.05), (x, 0.9, 2.2), 0.08, "#5a3a20", sides=8)
        for i in range(7):
            a = -1.2 + i * 0.4
            bg.blade((x, 0.9, 2.15), (x + math.cos(a) * 0.7, 0.9 + math.sin(a) * 0.4, 2.55), 0.16, LEAF if i % 2 else LEAF_LIGHT, thick=0.02, mat="plant")
    for x, y, color in ((-1.0, -0.9, NEON_PINK), (0.7, -1.2, NEON_CYAN)):
        bg.box((x, y, 0.35), (0.5, 0.9, 0.08), color, bevel=0.03)
        bg.box((x, y + 0.35, 0.6), (0.5, 0.08, 0.5), color, bevel=0.03)
        for sx in (-1, 1):
            bg.tube((x + sx * 0.2, y - 0.3, 0.02), (x + sx * 0.2, y - 0.3, 0.35), 0.03, WALNUT_DARK, sides=6)
    table(bg, 0.0, -0.55, 0.02, 1.0, 0.6, 0.7, OAK_LIGHT)
    for i in range(12):
        x = -2.2 + i * 0.4
        z = 3.8 + math.sin(i * 1.2) * 0.12
        bg.ball((x, -0.6, z), (0.035, 0.035, 0.035), WHITE, seg=8, rings=5, mat="glow")
        if i > 0:
            bg.tube((-2.2 + (i - 1) * 0.4, -0.6, 3.8 + math.sin((i - 1) * 1.2) * 0.12),
                    (x, -0.6, z), 0.006, "#3a2a1c", sides=4)
    for i in range(5):
        a = -0.8 + i * 0.4
        fg.blade((-2.1, -1.7, 0.3), (-2.1 + math.cos(a) * 1.0, -1.7 + math.sin(a) * 0.45, 1.4),
                 0.13, LEAF if i % 2 else LEAF_LIGHT, thick=0.025, mat="plant")
    for i in range(4):
        fg.ball((1.0 + i * 0.3, -1.7, 1.4 + math.sin(i) * 0.1), (0.035, 0.035, 0.035), AMBER, seg=8, rings=5, mat="glow")
    render_room("playa", bg, fg)


def render_room(name, bg, fg):
    bg_obj = bg.build(name=name + "_bg")
    fg_obj = fg.build(name=name + "_fg")
    bg_objs = [bg_obj] + EXTRAS
    set_render_hidden([fg_obj], True)
    set_render_hidden(bg_objs, False)
    bpy.context.scene.render.film_transparent = False
    bpy.context.scene.render.image_settings.color_mode = "RGB"
    render_still(os.path.join(assets_dir("rooms"), name + "_bg.webp"))
    set_render_hidden(bg_objs, True)
    set_render_hidden([fg_obj], False)
    bpy.context.scene.render.film_transparent = True
    bpy.context.scene.render.image_settings.color_mode = "RGBA"
    render_still(os.path.join(assets_dir("rooms"), name + "_fg.webp"))
    print("Rendered room", name)


def main():
    sala()
    bancone()
    bagno()
    playa()


if __name__ == "__main__":
    main()

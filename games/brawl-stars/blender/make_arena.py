"""Builds the Brawl Arena floor, gem mine, spawn pads and boundary rocks.

The playable collision layout lives in js/arena.js; this file only supplies the
visual base. Coordinates: x right, y up, z towards the camera.
"""
import sys
import os
import math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()

# palette
SAND = mat('Arena_Sand', '#d8b46a', 0.95)
SAND_DARK = mat('Arena_SandDark', '#b8874a', 0.95)
STONE = mat('Arena_Stone', '#7a6a58', 0.9)
STONE_TOP = mat('Arena_StoneTop', '#a89070', 0.9)
BLUE = mat('Arena_Blue', '#3a8ee8', 0.6, emit='#1a4a9a')
RED = mat('Arena_Red', '#e85a4a', 0.6, emit='#8a1a12')
GOLD = mat('Arena_Gold', '#f2c94c', 0.4, emit='#8a5a10')
CYAN = mat('Arena_Cyan', '#5ad1c8', 0.4, emit='#1a6a68')
DARK = mat('Arena_Dark', '#2a2230', 0.85)
GREEN = mat('Arena_Green', '#3a8a4a', 0.9)

# ground: a chunky slab with a bevel and a darker rim
box('Arena_Floor', (24, 0.5, 14), (0, -0.25, 0), SAND, bevel=0.15)
box('Arena_Rim', (24.6, 0.25, 14.6), (0, -0.38, 0), SAND_DARK, bevel=0.08)
# center circle and lanes
cyl('Arena_CenterRing', 2.2, 0.03, (0, 0.01, 0), STONE_TOP, seg=40)
cyl('Arena_CenterInner', 1.7, 0.04, (0, 0.02, 0), SAND_DARK, seg=40)
for x in (-7.5, 7.5):
    box(f'Arena_Lane_{x}', (0.12, 0.02, 9), (x, 0.02, 0), STONE_TOP)
for z in (-4.5, 4.5):
    box(f'Arena_Cross_{z}', (15, 0.02, 0.12), (0, 0.02, z), STONE_TOP)

# spawn pads
for team, x, m in (('Blue', -10.3, BLUE), ('Red', 10.3, RED)):
    cyl(f'Spawn_{team}', 1.35, 0.08, (x, 0.04, 0), m, seg=32)
    cyl(f'Spawn_{team}_Inner', 0.9, 0.1, (x, 0.06, 0), STONE_TOP, seg=32)
    for i in range(6):
        a = i * math.pi / 3
        box(f'Spawn_{team}_Mark_{i}', (0.12, 0.02, 0.5), (x + math.cos(a) * 1.05, 0.1, math.sin(a) * 1.05), m)

# gem mine base
cyl('GemMine_Base', 1.05, 0.35, (0, 0.17, 0), DARK, seg=10)
cyl('GemMine_Top', 0.78, 0.22, (0, 0.4, 0), STONE, seg=10)
cyl('GemMine_Glow', 0.52, 0.08, (0, 0.53, 0), CYAN, seg=10)
for i in range(5):
    a = i * math.tau / 5
    box(f'GemMine_Pillar_{i}', (0.16, 0.75, 0.16), (math.cos(a) * 0.85, 0.45, math.sin(a) * 0.85), STONE_TOP, bevel=0.02)

# boundary rocks and plants
for i in range(22):
    x = -11.6 + (i % 11) * 2.3
    z = -6.7 if i < 11 else 6.7
    h = 0.6 + (i * 37 % 7) * 0.08
    box(f'Rock_Boundary_{i}', (1.2, h, 0.9), (x, h / 2, z), STONE, bevel=0.08)
    if i % 3 == 0:
        sphere(f'Plant_Boundary_{i}', 0.34, (x + 0.3, 0.7, z + 0.2), GREEN, scale=(1, 1.4, 1), seg=(8, 6))

# decorative banners at the back
for side, x, m in (('L', -8.5, BLUE), ('R', 8.5, RED)):
    cyl(f'Banner_{side}_Pole', 0.06, 2.8, (x, 1.4, 6.2), DARK, seg=8)
    box(f'Banner_{side}_Flag', (0.9, 1.2, 0.05), (x + 0.5, 2.1, 6.2), m, bevel=0.02)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'arena.glb')
export_glb(out, animations=False)
blend = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'arena.blend')
os.makedirs(os.path.dirname(blend), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=blend)
print('saved', blend)

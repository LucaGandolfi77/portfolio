"""Builds the modular props used by Brawl Arena maps.

Each prop is a separate root node so the game can clone it:
Prop_Wall_A/B, Prop_Bush, Prop_Crate, Prop_Gem, Prop_Cube, Prop_Health,
Prop_Shield, Prop_Speed, Prop_Damage, Prop_Rock, Prop_Plant.
"""
import sys
import os
import math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()

STONE = mat('Prop_Stone', '#7a6a58', 0.9)
STONE_TOP = mat('Prop_StoneTop', '#a89070', 0.9)
WOOD = mat('Prop_Wood', '#8a5a32', 0.88)
WOOD_DARK = mat('Prop_WoodDark', '#5a3418', 0.9)
LEAF = mat('Prop_Leaf', '#3a9a4a', 0.9)
LEAF_DARK = mat('Prop_LeafDark', '#24703a', 0.9)
GEM = mat('Prop_Gem', '#b06cff', 0.25, emit='#7a2aff')
CUBE = mat('Prop_Cube', '#ffd34a', 0.3, emit='#ff9a1a')
HEALTH = mat('Prop_Health', '#4ade80', 0.35, emit='#1a8a4a')
SHIELD = mat('Prop_Shield', '#5ab8ff', 0.3, emit='#1a5aaa')
SPEED = mat('Prop_Speed', '#ff9f43', 0.3, emit='#aa4a10')
DAMAGE = mat('Prop_Damage', '#ff5a5a', 0.3, emit='#aa1a1a')
DARK = mat('Prop_Dark', '#2a2230', 0.9)


def root(name):
    o = empty(name, (0, 0, 0))
    return o


# walls: two sizes, chunky low blocks that never hide a brawler
w = root('Prop_Wall_A')
box('Wall_A_Base', (2, 1.15, 2), (0, 0.575, 0), STONE, parent=w, bevel=0.08)
box('Wall_A_Top', (1.8, 0.16, 1.8), (0, 1.18, 0), STONE_TOP, parent=w, bevel=0.04)
for i in range(3):
    box(f'Wall_A_Crack_{i}', (0.08, 0.5, 0.08), (-0.55 + i * 0.55, 0.55, -0.92), DARK, parent=w)
w = root('Prop_Wall_B')
box('Wall_B_Base', (3, 1.15, 1), (0, 0.575, 0), STONE, parent=w, bevel=0.08)
box('Wall_B_Top', (2.8, 0.16, 0.8), (0, 1.18, 0), STONE_TOP, parent=w, bevel=0.04)
for i in range(2):
    box(f'Wall_B_Crack_{i}', (0.08, 0.5, 0.08), (-0.7 + i * 1.4, 0.55, -0.42), DARK, parent=w)

# bush: a cluster of soft blobs
w = root('Prop_Bush')
for i, (x, z, r, y) in enumerate([(0, 0, 0.75, 0.55), (-0.55, 0.2, 0.5, 0.42), (0.5, -0.15, 0.52, 0.4), (0.15, 0.45, 0.45, 0.35), (-0.2, -0.4, 0.42, 0.34)]):
    sphere(f'Bush_{i}', r, (x, y, z), LEAF if i % 2 else LEAF_DARK, scale=(1, 1.1, 1), parent=w, seg=(10, 7))

# crate
w = root('Prop_Crate')
box('Crate_Base', (1.15, 1.15, 1.15), (0, 0.575, 0), WOOD, parent=w, bevel=0.04)
for i in (-1, 1):
    box(f'Crate_Band_{i}', (1.22, 0.12, 0.12), (0, 0.2 + (i + 1) * 0.35, -0.58), WOOD_DARK, parent=w)
box('Crate_X1', (0.08, 1.05, 0.08), (0, 0.58, -0.59), WOOD_DARK, parent=w)
box('Crate_X2', (0.08, 1.05, 0.08), (0, 0.58, -0.59), WOOD_DARK, parent=w).rotation_euler[1] = math.radians(90)

# gem
w = root('Prop_Gem')
cyl('Gem_Base', 0.36, 0.12, (0, 0.06, 0), DARK, parent=w, seg=8)
bm = bmesh.new()
bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.32)
o = make('Gem_Stone', bm, GEM, G(0, 0.42, 0), {'role': 'gem'}, w, True)
o.scale = (0.8, 1.35, 0.8)
sphere('Gem_Glow', 0.2, (0, 0.42, 0), GEM, parent=w, seg=(8, 6))

# power cube
w = root('Prop_Cube')
box('Cube_Base', (0.55, 0.55, 0.55), (0, 0.32, 0), CUBE, parent=w, bevel=0.05)
box('Cube_Core', (0.3, 0.3, 0.3), (0, 0.32, 0), GOLD if 'GOLD' in globals() else CUBE, parent=w, bevel=0.03)

# pickups: a low ring plus an icon-ish shape
def pickup(name, color, kind):
    w = root(name)
    cyl(name + '_Ring', 0.32, 0.08, (0, 0.04, 0), DARK, parent=w, seg=18)
    sphere(name + '_Orb', 0.22, (0, 0.35, 0), color, parent=w, seg=(10, 7))
    if kind == 'health':
        box(name + '_CrossA', (0.08, 0.26, 0.08), (0, 0.35, 0), STONE_TOP, parent=w)
        box(name + '_CrossB', (0.26, 0.08, 0.08), (0, 0.35, 0), STONE_TOP, parent=w)
    elif kind == 'shield':
        box(name + '_Shield', (0.24, 0.3, 0.05), (0, 0.35, -0.2), STONE_TOP, parent=w, bevel=0.03)
    elif kind == 'speed':
        cone(name + '_Arrow', 0.16, 0.34, (0, 0.35, 0), STONE_TOP, parent=w, seg=4)
    elif kind == 'damage':
        for i in range(4):
            box(name + f'_Ray{i}', (0.06, 0.28, 0.06), (0, 0.35, 0), STONE_TOP, parent=w).rotation_euler[1] = i * math.pi / 4

pickup('Prop_Health', HEALTH, 'health')
pickup('Prop_Shield', SHIELD, 'shield')
pickup('Prop_Speed', SPEED, 'speed')
pickup('Prop_Damage', DAMAGE, 'damage')

# decoration
w = root('Prop_Rock')
for i, (x, z, r) in enumerate([(0, 0, 0.55), (0.5, 0.2, 0.32), (-0.4, -0.15, 0.28)]):
    sphere(f'Rock_{i}', r, (x, r * 0.65, z), STONE, scale=(1, 0.75, 1), parent=w, seg=(8, 5))
w = root('Prop_Plant')
for i, (x, z) in enumerate([(0, 0), (0.3, 0.2), (-0.25, 0.15)]):
    cone(f'Plant_{i}', 0.18, 0.65, (x, 0.32, z), LEAF if i % 2 else LEAF_DARK, parent=w, seg=6)

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'props.glb')
export_glb(out, animations=False)
blend = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'props.blend')
os.makedirs(os.path.dirname(blend), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=blend)
print('saved', blend)

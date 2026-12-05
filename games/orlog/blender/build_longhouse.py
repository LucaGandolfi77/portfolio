"""Build the Orlog longhouse: a warm, low-poly Viking room with table, hearth and props."""

import bpy
import math
import os
import sys

sys.path.append(os.path.dirname(os.path.abspath(__file__)))
from common import (reset_scene, material, cube, cylinder, cone, sphere, empty,
                    collection, export_glb)


def build():
    reset_scene()
    col = collection('Longhouse')

    wood = material('wood', (0.25, 0.12, 0.055), roughness=0.9)
    wood_mid = material('wood_mid', (0.38, 0.20, 0.09), roughness=0.86)
    wood_light = material('wood_light', (0.55, 0.32, 0.15), roughness=0.8)
    stone = material('stone', (0.38, 0.39, 0.40), roughness=0.95)
    stone_warm = material('stone_warm', (0.48, 0.41, 0.34), roughness=0.95)
    wool = material('wool', (0.62, 0.53, 0.39), roughness=0.98)
    wool_red = material('wool_rust', (0.50, 0.20, 0.12), roughness=0.98)
    moss = material('moss', (0.25, 0.31, 0.18), roughness=0.9)
    metal = material('iron', (0.22, 0.23, 0.24), roughness=0.45, metallic=0.7)
    gold = material('brass', (0.65, 0.43, 0.16), roughness=0.35, metallic=0.65)
    bone = material('bone', (0.78, 0.70, 0.52), roughness=0.72)
    ember = material('ember', (0.9, 0.26, 0.05), roughness=0.5, emission=(1.0, 0.2, 0.02), strength=1.0)
    flame = material('flame', (1.0, 0.38, 0.05), roughness=0.4, emission=(1.0, 0.22, 0.02), strength=1.1)
    glow = material('lantern_glow', (1.0, 0.72, 0.32), roughness=0.3, emission=(1.0, 0.55, 0.16), strength=1.6)
    snow = material('snow_glow', (0.22, 0.32, 0.45), roughness=0.6, emission=(0.24, 0.42, 0.62), strength=0.7)

    # Floor and walls
    cube('Floor', (6.4, 0.16, 5.2), (0, -0.10, 0), wood_mid, collection=col)
    cube('BackWall', (6.4, 3.1, 0.18), (0, 1.55, -2.55), wood, collection=col)
    cube('WallLeft', (0.18, 3.1, 5.2), (-3.16, 1.55, 0), wood, collection=col)
    cube('WallRight', (0.18, 3.1, 5.2), (3.16, 1.55, 0), wood, collection=col)
    cube('Ceiling', (6.4, 0.18, 5.2), (0, 3.18, 0), wood, collection=col)

    # Timber beams
    for x in (-2.2, 0, 2.2):
        cube('Beam' + str(x), (0.16, 0.16, 5.2), (x, 2.92, 0), wood, collection=col)
    for z in (-2.1, 1.8):
        cube('BeamCross' + str(z), (6.3, 0.16, 0.16), (0, 2.92, z), wood, collection=col)
    for x in (-2.9, 2.9):
        cube('Post' + str(x), (0.24, 3.0, 0.24), (x, 1.5, 2.35), wood, collection=col)

    # Hearth
    cube('HearthBase', (1.75, 0.5, 1.35), (-2.25, 0.25, -1.55), stone, collection=col)
    cube('HearthBack', (1.75, 1.7, 0.28), (-2.25, 1.1, -2.2), stone_warm, collection=col)
    cube('HearthLeft', (0.28, 1.5, 1.2), (-3.0, 0.95, -1.55), stone, collection=col)
    cube('HearthRight', (0.28, 1.5, 1.2), (-1.5, 0.95, -1.55), stone, collection=col)
    cube('HearthLintel', (1.75, 0.34, 0.28), (-2.25, 1.95, -1.55), stone_warm, collection=col)
    cube('Chimney', (1.2, 2.0, 1.0), (-2.25, 3.0, -2.0), stone, collection=col)
    for i, x in enumerate((-2.7, -2.25, -1.8)):
        cylinder('FireLog' + str(i + 1), 0.13, 0.72, (x, 0.38, -1.55), wood,
                 rotation=(0, math.pi / 2, 0), collection=col)
    for i, (x, y, z, r) in enumerate(((-2.45, 0.55, -1.55, .22), (-2.05, 0.62, -1.55, .18), (-2.25, 0.82, -1.55, .13))):
        cone('Flame' + str(i + 1), r, 0.01, .7 + i * .08, (x, y, z), flame, collection=col,
             rotation=(0, 0, 0), vertices=7)
    sphere('EmberGlow', .28, (-2.25, 0.5, -1.55), ember, collection=col, scale=(1.5, .5, 1.5))

    # Window and snow light
    cube('WindowFrame', (1.15, 1.25, 0.12), (1.7, 1.65, -2.43), wood_light, collection=col)
    cube('WindowPane', (0.92, 1.0, 0.05), (1.7, 1.65, -2.35), snow, collection=col)
    for x in (1.3, 2.1):
        cube('WindowBar' + str(x), (0.05, 1.0, 0.06), (x, 1.65, -2.3), wood, collection=col)
    cube('WindowSill', (1.3, 0.1, 0.28), (1.7, 1.02, -2.3), wood_mid, collection=col)

    # Table
    cube('TableTop', (2.75, 0.12, 1.45), (0, 0.82, 0.25), wood_light, collection=col)
    for x in (-1.1, 1.1):
        for z in (-0.35, 0.85):
            cube('TableLeg', (0.16, 0.75, 0.16), (x, 0.4, z), wood, collection=col)
    cube('TableRunner', (2.55, 0.015, 0.32), (0, 0.895, 0.25), wool_red, collection=col)

    # Benches
    for z, name in ((1.05, 'FrontBench'), (-0.95, 'BackBench')):
        cube(name, (2.55, 0.10, 0.42), (0, 0.44, z), wood_light, collection=col)
        for x in (-1.0, 1.0):
            cube(name + 'Leg' + str(x), (0.12, 0.38, 0.12), (x, 0.22, z), wood, collection=col)

    # High-backed chair behind the far side of the table
    cube('ChairSeat', (0.95, 0.12, 0.62), (0, 0.55, -1.35), wood_light, collection=col)
    for x in (-0.38, 0.38):
        cube('ChairLeg' + str(x), (0.12, 0.55, 0.12), (x, 0.27, -1.35), wood, collection=col)

    # Rugs and furs
    cube('Rug', (3.7, 0.025, 2.7), (0, 0.02, 0.2), wool, collection=col)
    cube('RugStripe', (3.3, 0.028, 0.14), (0, 0.035, 0.2), wool_red, collection=col)
    for x, z, w in ((-2.6, 0.7, 1.2), (2.55, -0.2, 1.0)):
        cube('Fur' + str(x), (w, 0.04, 1.1), (x, 0.045, z), wool, collection=col)

    # Lanterns
    for i, (x, z) in enumerate(((-1.65, -0.25), (1.55, -0.25), (0.2, -1.65))):
        cylinder('LanternRod' + str(i), 0.018, 0.55, (x, 2.42, z), metal, collection=col)
        cylinder('LanternBody' + str(i), 0.13, 0.28, (x, 2.0, z), gold, collection=col)
        sphere('LanternGlow' + str(i), 0.10, (x, 1.95, z), glow, collection=col)
        cylinder('LanternCap' + str(i), 0.17, 0.04, (x, 2.17, z), metal, collection=col)
    # Hanging charms
    for i, (x, z) in enumerate(((-2.7, -0.8), (2.7, -1.2), (1.0, -2.1))):
        cube('Charm' + str(i), (0.06, 0.55, 0.06), (x, 2.2, z), metal, collection=col)
        cube('CharmRune' + str(i), (0.18, 0.24, 0.04), (x, 1.9, z), bone, collection=col)

    # Wall props
    for i, x in enumerate((-1.0, 0.2, 2.6)):
        cylinder('Shield' + str(i), 0.52, 0.08, (x, 1.55, -2.38), wood_mid,
                 rotation=(math.pi / 2, 0, 0), collection=col)
        cylinder('ShieldBoss' + str(i), 0.15, 0.10, (x, 1.55, -2.31), metal,
                 rotation=(math.pi / 2, 0, 0), collection=col)
    for i, x in enumerate((0.9, 1.15, 1.4)):
        cube('Rune' + str(i), (0.16, 0.02, 0.22), (x, 1.15, -2.3), bone, collection=col)

    # Table props
    cylinder('Mug1', 0.09, 0.2, (-0.75, 0.95, 0.65), bone, collection=col)
    cylinder('MugHandle1', 0.06, 0.13, (-0.62, 0.96, 0.65), bone,
             rotation=(math.pi / 2, 0, 0), collection=col)
    cone('Horn', 0.12, 0.025, 0.5, (0.85, 0.95, 0.55), bone,
         rotation=(0, 0, -0.5), collection=col)
    cylinder('DiceTray', 0.46, 0.07, (0.05, 0.90, 0.25), wood, collection=col)
    cylinder('DiceTrayInner', 0.37, 0.04, (0.05, 0.943, 0.25), wool_red, collection=col)
    for i, (x, z) in enumerate(((0.17, 0.18), (-0.17, 0.36), (0.14, 0.42))):
        cube('BoneDie' + str(i), (0.12, 0.12, 0.12), (x, 0.99, z), bone,
             rotation=(0.2 * i, 0.3 * i, 0.4 * i), collection=col)
    cube('Bread', (0.42, 0.14, 0.22), (1.35, 0.96, 0.35), material('bread', (0.62, 0.36, 0.15), roughness=.95),
         rotation=(0, 0.2, 0.1), collection=col)
    for i, x in enumerate((1.75, 1.95)):
        cylinder('Candle' + str(i), 0.045, 0.24, (x, 1.0, 0.2), bone, collection=col)
        cone('CandleFlame' + str(i), 0.045, 0.005, 0.11, (x, 1.14, 0.2), flame, collection=col)

    # Herbs
    for i, x in enumerate((-2.9, 2.9)):
        cone('Herb' + str(i), 0.14, 0.02, 0.55, (x, 2.25, -1.9), moss,
             rotation=(0, 0, 0), collection=col)

    # Cylinders and cones were authored with Z as their axis. The room is
    # rotated +90° around X, so counter-rotate them locally to keep them upright.
    for obj in list(col.objects):
        if obj.name.startswith(('Flame', 'Candle', 'LanternRod', 'LanternBody', 'LanternCap', 'DiceTray', 'Herb')) or obj.name == 'Mug1':
            obj.rotation_euler.x -= math.pi / 2

    # The room was authored with Y as "up" for compact primitive placement.
    # Rotate the whole room +90° around X so Blender Z becomes vertical.
    room_root = empty('LonghouseRoot', (0, 0, 0), collection=col)
    for obj in list(col.objects):
        if obj is room_root or obj.parent:
            continue
        obj.parent = room_root
    room_root.rotation_euler.x = math.pi / 2

    # A warm central light object is created by the runtime; keep the GLB only meshes.
    export_glb('games/orlog/models/longhouse.glb', animations=False)


if __name__ == '__main__':
    build()

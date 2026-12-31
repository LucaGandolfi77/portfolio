"""Builds the 21 Blender dioramas for Visual Novels — Teatro 3D.

Convention: Blender X -> Three X, Blender Z -> Three Y, Blender -Y -> Three +Z
(the camera/front of every diorama). Sets sit on Z=0 and face -Y.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))

import common as C  # noqa: E402

OUT = os.path.join(os.path.dirname(os.path.dirname(__file__)), 'models', 'sets')

M = C.mat


def floor(w=9.0, d=7.0, color='#24242f', rough=0.92, name='floorMat'):
    C.box('Floor', (w, d, 0.12), (0, 0, -0.06), M(name, color, rough))


def back_wall(color='#2a2838', w=9.0, h=3.6, y=2.45, name='wallMat', rough=0.95):
    C.box('BackWall', (w, 0.16, h), (0, y + 0.08, h / 2), M(name, color, rough))


def window(x, z, w, h, y=2.35, glass='#1f3558', frame='#2e2a2e', glow=None, bars=(2, 1)):
    gm = M('windowGlass', glass, 0.25, emission=glow or glass, strength=0.55)
    fm = M('windowFrame', frame, 0.8)
    C.box('WindowGlass', (w, 0.04, h), (x, y, z), gm)
    C.box('WinFrameB', (w + 0.16, 0.12, 0.12), (x, y - 0.03, z - h / 2), fm)
    C.box('WinFrameT', (w + 0.16, 0.12, 0.12), (x, y - 0.03, z + h / 2), fm)
    C.box('WinFrameL', (0.12, 0.12, h), (x - w / 2, y - 0.03, z), fm)
    C.box('WinFrameR', (0.12, 0.12, h), (x + w / 2, y - 0.03, z), fm)
    for i in range(bars[0]):
        px = x - w / 2 + (i + 1) * w / (bars[0] + 1)
        C.box('WinBarV%d' % i, (0.045, 0.07, h), (px, y - 0.04, z), fm)
    for i in range(bars[1]):
        pz = z - h / 2 + (i + 1) * h / (bars[1] + 1)
        C.box('WinBarH%d' % i, (w, 0.07, 0.045), (x, y - 0.04, pz), fm)


def wall_frame(x, z, w, h, y=2.32, mat='#3b3340', border='#c9a45c'):
    C.box('FrameArt', (w, 0.05, h), (x, y, z), M('frameArt', mat, 0.85))
    bm = M('frameBorder', border, 0.45, metallic=0.35)
    C.box('FrameTop', (w + 0.12, 0.08, 0.06), (x, y - 0.02, z + h / 2), bm)
    C.box('FrameBot', (w + 0.12, 0.08, 0.06), (x, y - 0.02, z - h / 2), bm)
    C.box('FrameL', (0.06, 0.08, h), (x - w / 2, y - 0.02, z), bm)
    C.box('FrameR', (0.06, 0.08, h), (x + w / 2, y - 0.02, z), bm)


def table(w=1.6, d=0.8, h=0.72, x=0, y=0, mat='#6b4a32', name='table'):
    tm = M('wood_' + mat, mat, 0.8)
    C.box(name + 'Top', (w, d, 0.08), (x, y, h), tm)
    for sx in (-1, 1):
        for sy in (-1, 1):
            C.box(name + 'Leg', (0.08, 0.08, h - 0.06), (x + sx * (w / 2 - 0.09), y + sy * (d / 2 - 0.09), (h - 0.06) / 2), tm)


def chair(x, y, rot=0.0, mat='#6b4a32', name='chair', seat_h=0.42):
    cm = M('chairwood_' + mat, mat, 0.82)
    C.box(name + 'Seat', (0.44, 0.44, 0.07), (x, y, seat_h), cm, rot=(0, 0, rot))
    C.box(name + 'Back', (0.44, 0.07, 0.52), (x + math.sin(rot) * 0.2, y + math.cos(rot) * 0.2, seat_h + 0.27), cm, rot=(0, 0, rot))
    for sx in (-0.17, 0.17):
        for sy in (-0.17, 0.17):
            ox = sx * math.cos(rot) - sy * math.sin(rot)
            oy = sx * math.sin(rot) + sy * math.cos(rot)
            C.box(name + 'Leg', (0.055, 0.055, seat_h - 0.03), (x + ox, y + oy, (seat_h - 0.03) / 2), cm)


def rug(x, y, w, d, color='#5a2633', border=None):
    rm = M('rug', color, 0.95)
    C.box('Rug', (w, d, 0.025), (x, y, 0.012), rm)
    if border:
        bm = M('rugBorder', border, 0.9)
        C.box('RugLineL', (0.06, d, 0.012), (x - w / 2 + 0.12, y, 0.03), bm)
        C.box('RugLineR', (0.06, d, 0.012), (x + w / 2 - 0.12, y, 0.03), bm)
        C.box('RugLineT', (w, 0.06, 0.012), (x, y + d / 2 - 0.12, 0.03), bm)
        C.box('RugLineB', (w, 0.06, 0.012), (x, y - d / 2 + 0.12, 0.03), bm)


def floor_lamp(x, y, h=1.75, shade='#f2c37a', name='lamp'):
    C.cylinder(name + 'Base', 0.18, 0.05, (x, y, 0.03), M('lampMetal', '#2f2c32', 0.4, 0.5), vertices=12)
    C.cylinder(name + 'Pole', 0.028, h, (x, y, h / 2), M('lampMetal', '#2f2c32', 0.4, 0.5), vertices=8)
    C.cone(name + 'Shade', 0.19, 0.30, 0.30, (x, y, h + 0.06), M('lampShadeWarm', shade, 0.8, emission=shade, strength=1.5), vertices=14)


def street_lamp(x, y, h=2.25, color='#ffd18a', name='streetlamp'):
    post = M('streetMetal', '#272b36', 0.5, 0.5)
    C.cylinder(name + 'Post', 0.045, h, (x, y, h / 2), post, vertices=8)
    C.box(name + 'Arm', (0.45, 0.06, 0.06), (x + 0.18, y, h - 0.06), post)
    C.sphere(name + 'Bulb', 0.10, (x + 0.34, y, h - 0.18), M('lampGlow', color, 0.4, emission=color, strength=2.2), subdivisions=1)
    C.box(name + 'Base', (0.16, 0.16, 0.16), (x, y, 0.08), post)


def tree(x, y, s=1.0, leaf='#2d6247', trunk='#4a3527', name='tree'):
    C.cylinder(name + 'Trunk', 0.12 * s, 1.0 * s, (x, y, 0.5 * s), M('trunk', trunk, 0.9), vertices=8)
    lm = M('leaf_' + leaf, leaf, 0.92)
    C.sphere(name + 'L1', 0.56 * s, (x, y, 1.35 * s), lm, subdivisions=2, scale=(1.0, 0.9, 0.9))
    C.sphere(name + 'L2', 0.42 * s, (x - 0.34 * s, y - 0.08 * s, 1.12 * s), lm, subdivisions=1, scale=(1, 0.9, 0.85))
    C.sphere(name + 'L3', 0.40 * s, (x + 0.36 * s, y + 0.05 * s, 1.18 * s), lm, subdivisions=1, scale=(1, 0.9, 0.9))


def bush(x, y, s=1.0, color='#2f6a4f', name='bush'):
    C.sphere(name, 0.36 * s, (x, y, 0.3 * s), M('bush_' + color, color, 0.95), subdivisions=1, scale=(1.2, 1, 0.8))


def building(x, y, w, h, d, color, window='#f6c56a', lit=0.45, name='building', rng=None):
    rng = rng or random
    C.box(name, (w, d, h), (x, y, h / 2), M('bld_' + color, color, 0.9))
    roof = M('roof', '#2a2930', 0.9)
    C.box(name + 'Roof', (w + 0.12, d + 0.12, 0.14), (x, y, h + 0.07), roof)
    wm = M('winLit', window, 0.4, emission=window, strength=1.7)
    wd = M('winDark', '#253045', 0.4)
    cols = max(1, int(w / 0.55))
    rows = max(1, int(h / 0.62))
    for ix in range(cols):
        for iz in range(rows):
            if rng.random() > 0.72:
                continue
            wx = x - w / 2 + (ix + 0.5) * w / cols
            wz = 0.55 + iz * (h - 0.6) / max(1, rows)
            C.box(name + 'Win', (0.22, 0.04, 0.30), (wx, y - d / 2 - 0.02, wz), wm if rng.random() < lit else wd)


def car(name, loc, rotz, body='#3b6ea5', parent=None):
    bm = M('carBody_' + body, body, 0.45, 0.25)
    dm = M('carDark', '#161a24', 0.5)
    glass = M('carGlass', '#8fc2e8', 0.2, emission='#5b9ed1', strength=0.35)
    head = M('carHead', '#fff0b8', 0.3, emission='#fff0b8', strength=2.5)
    tail = M('carTail', '#ff5b5b', 0.3, emission='#ff5b5b', strength=1.8)
    grp = C.empty(name + 'Pivot', loc, parent=parent, rot=(0, 0, rotz))
    C.box(name + 'Body', (0.86, 0.42, 0.22), (0, 0, 0.22), bm, parent=grp, bevel=0.03)
    C.box(name + 'Cabin', (0.48, 0.38, 0.20), (0.03, 0, 0.40), bm, parent=grp, bevel=0.04)
    C.box(name + 'RearGlass', (0.30, 0.03, 0.10), (0.03, -0.20, 0.41), glass, parent=grp)
    for side in (-1, 1):
        for sx in (-0.26, 0.26):
            C.cylinder(name + 'Wheel', 0.11, 0.08, (sx, side * 0.21, 0.11), dm, parent=grp, rot=(math.pi / 2, 0, 0), vertices=10)
    C.box(name + 'HeadL', (0.06, 0.04, 0.08), (0.43, 0.12, 0.24), head, parent=grp)
    C.box(name + 'HeadR', (0.06, 0.04, 0.08), (0.43, -0.12, 0.24), head, parent=grp)
    C.box(name + 'TailL', (0.04, 0.04, 0.06), (-0.43, 0.12, 0.24), tail, parent=grp)
    C.box(name + 'TailR', (0.04, 0.04, 0.06), (-0.43, -0.12, 0.24), tail, parent=grp)
    return grp


# --------------------------------------------------------------------------
# FIDENZA'S ROUNDABOUT
# --------------------------------------------------------------------------

def set_fidenza_round():
    C.reset_scene()
    rng = random.Random(11)
    floor(10, 8, '#141826')
    C.torus('RoadRing', 2.32, 0.82, (0, 0, 0.02), M('asphalt', '#2a2f42', 0.95), major_segments=32, minor_segments=4).scale = (1, 1, 0.055)
    C.cylinder('Island', 1.42, 0.14, (0, 0, 0.04), M('islandGrass', '#2b6148', 0.95), vertices=24)
    C.cylinder('IslandEdge', 1.5, 0.09, (0, 0, 0.02), M('curb', '#8a8f9c', 0.9), vertices=24)
    C.torus('LaneDash', 1.64, 0.04, (0, 0, 0.085), M('lane', '#d8d2b6', 0.9), major_segments=36, minor_segments=4).scale = (1, 1, 0.1)
    # central monument
    C.cylinder('MonumentBase', 0.52, 0.16, (0, 0.15, 0.12), M('stone', '#7a7d8a', 0.85), vertices=12)
    C.cylinder('MonumentColumn', 0.16, 1.25, (0, 0.15, 0.80), M('stoneLight', '#a9aab5', 0.8), vertices=10, radius2=0.11)
    C.sphere('MonumentTop', 0.20, (0, 0.15, 1.48), M('brass', '#d9b06a', 0.35, 0.55, emission='#d9b06a', strength=0.25), subdivisions=1)
    tree(-0.78, 0.55, 0.58, '#2d6247', name='IslandTree')
    tree(0.82, -0.2, 0.46, '#3f7b52', name='IslandTree2')
    for i, x in enumerate((-1.9, 1.9, -3.65, 3.65)):
        street_lamp(x, -1.8 if i < 2 else 0.8, 2.35, '#ffd18a', 'Lamp%d' % i)
    # outer buildings
    building(-3.6, 2.0, 2.0, 3.1, 1.5, '#3b3140', '#ffd27a', 0.55, 'BldA', rng)
    building(-1.3, 2.2, 2.1, 2.4, 1.4, '#51414a', '#ffd58a', 0.5, 'BldB', rng)
    building(1.1, 2.15, 2.3, 3.4, 1.5, '#2e3b55', '#ffe0a0', 0.5, 'BldC', rng)
    building(3.5, 2.0, 2.0, 2.7, 1.4, '#464039', '#ffce77', 0.55, 'BldD', rng)
    # trees & bench
    tree(3.9, -0.5, 0.85, '#234e3c', name='TreeL')
    tree(-3.85, -0.2, 0.8, '#2d6247', name='TreeR')
    C.box('BenchSeat', (1.15, 0.30, 0.09), (-2.95, -1.9, 0.42), M('benchwood', '#7b5638', 0.85))
    C.box('BenchBack', (1.15, 0.08, 0.42), (-2.95, -2.02, 0.66), M('benchwood', '#7b5638', 0.85))
    # cars orbiting the roundabout
    cars = C.empty('Cars', (0, 0, 0))
    for i, (angle, color) in enumerate(((0.4, '#3b6ea5'), (2.3, '#c95a4a'), (4.35, '#d8c9a5'))):
        cx, cy = 2.32 * math.cos(angle), 2.32 * math.sin(angle)
        car('Car%d' % i, (cx, cy, 0.06), angle + math.pi / 2, color, parent=cars)
    # rain puddles / glints
    for i in range(5):
        C.box('Puddle%d' % i, (0.9, 0.35, 0.012), (rng.uniform(-3.4, 3.4), rng.uniform(-2.6, 0.4), 0.02), M('puddle', '#5d7194', 0.15, 0.3, emission='#40597c', strength=0.25))


def set_fidenza_car():
    C.reset_scene()
    floor(9, 7, '#15101a')
    back = M('carInterior', '#221a28', 0.8)
    dash = M('dash', '#3b2d3e', 0.75)
    C.box('RearBench', (4.6, 0.7, 0.55), (0, 1.55, 0.62), back, bevel=0.05)
    C.box('SeatL', (0.95, 1.0, 0.88), (-1.15, 0.85, 0.44), back, bevel=0.06)
    C.box('SeatR', (0.95, 1.0, 0.88), (1.15, 0.85, 0.44), back, bevel=0.06)
    C.box('SeatHeadL', (0.36, 0.22, 0.26), (-1.15, 1.25, 1.0), back, bevel=0.04)
    C.box('SeatHeadR', (0.36, 0.22, 0.26), (1.15, 1.25, 1.0), back, bevel=0.04)
    C.box('Dashboard', (4.4, 0.55, 0.42), (0, 1.79, 1.02), dash, bevel=0.07)
    C.box('DashTop', (4.4, 0.42, 0.10), (0, 1.70, 1.26), M('dashTop', '#4a3a4c', 0.7), bevel=0.03)
    C.torus('Wheel', 0.23, 0.035, (-1.15, 1.42, 1.18), M('wheel', '#17141c', 0.6), rot=(math.pi / 2, 0, 0))
    C.box('WheelSpoke', (0.34, 0.035, 0.035), (-1.15, 1.42, 1.18), M('wheelMetal', '#72707a', 0.4, 0.4))
    for i, gx in enumerate((-0.42, 0, 0.42)):
        C.cylinder('Gauge%d' % i, 0.085, 0.03, (0.55 + gx, 1.48, 1.22), M('gauge', '#7be3d0', 0.3, emission='#7be3d0', strength=1.9), rot=(math.pi / 2, 0, 0), vertices=12)
    C.box('DashGlow', (0.7, 0.03, 0.12), (1.15, 1.49, 1.16), M('dashGlow', '#6f9cff', 0.35, emission='#6f9cff', strength=1.2))
    # windshield
    C.box('Windshield', (4.1, 0.05, 1.5), (0, 2.28, 2.15), M('windshieldGlass', '#1b2f4a', 0.15, emission='#274366', strength=0.35), rot=(-0.24, 0, 0))
    C.box('RoofEdge', (4.4, 0.12, 0.12), (0, 2.1, 3.0), back)
    C.box('RearMirror', (0.5, 0.08, 0.18), (0, 2.05, 2.36), back, bevel=0.04)
    # wipers
    for side, px in ((-1, -0.85), (1, 0.75)):
        pivot = C.empty('WiperL' if side < 0 else 'WiperR', (px, 2.21, 1.48))
        C.box('WiperBlade', (0.68, 0.035, 0.035), (0.28, 0.02, 0.05), M('wiper', '#121318', 0.7), parent=pivot, rot=(0, 0.18, 0))
    # rain streak reflections
    glass = M('rainStreak', '#6b8fc4', 0.3, emission='#6b8fc4', strength=0.4)
    rng = random.Random(7)
    for i in range(9):
        C.box('Rain%d' % i, (0.025, 0.02, rng.uniform(0.25, 0.75)), (rng.uniform(-1.8, 1.8), 2.23, rng.uniform(1.6, 2.7)), glass, rot=(0.0, rng.uniform(-0.25, 0.25), 0))
    # night city glimpse through glass
    for i, (x, w, h, c) in enumerate(((-1.5, 0.5, 1.2, '#283859'), (-0.7, 0.4, 0.8, '#1d2a44'), (0.5, 0.55, 1.5, '#24314f'), (1.4, 0.5, 1.0, '#1c2842'))):
        C.box('City%d' % i, (w, 0.03, h), (x, 2.34, 1.5 + h / 2), M('cityGlimpse_' + c, c, 0.8, emission='#5d78a8', strength=0.25))


def set_fidenza_hospital():
    C.reset_scene()
    floor(9, 7, '#3d5661', 0.85)
    back_wall('#4b6974', name='hospitalWall')
    C.box('WallBand', (9, 0.05, 0.28), (0, 2.33, 1.36), M('wallBand', '#86b7b8', 0.85))
    window(2.15, 2.0, 2.2, 1.7, 2.34, '#243a5c', '#51606e', bars=(2, 1))
    # blinds slats
    for i in range(8):
        C.box('Blind%d' % i, (2.15, 0.05, 0.035), (2.15, 2.28, 1.25 + i * 0.20), M('blind', '#aebac0', 0.8))
    # bed
    bedm = M('bedFrame', '#465564', 0.5, 0.45)
    C.box('BedBase', (2.5, 1.25, 0.25), (-1.05, 0.35, 0.62), bedm)
    C.box('Mattress', (2.42, 1.14, 0.20), (-1.05, 0.35, 0.82), M('linen', '#dbe8e4', 0.95), bevel=0.04)
    C.box('Pillow', (0.55, 0.78, 0.16), (-1.95, 0.35, 0.99), M('pillow', '#f2f6f4', 0.95), bevel=0.06)
    C.box('Blanket', (1.45, 1.17, 0.08), (-0.55, 0.35, 0.93), M('blanket', '#63a8a4', 0.95), bevel=0.03)
    C.box('HeadBoard', (0.14, 1.35, 0.95), (-2.35, 0.35, 0.86), bedm, bevel=0.04)
    for sx in (-2.1, 0.1):
        for sy in (-0.05, 0.75):
            C.cylinder('BedWheel', 0.08, 0.08, (sx, sy, 0.2), M('wheelDark', '#1d232b', 0.7), rot=(math.pi / 2, 0, 0), vertices=8)
    # monitor
    C.cylinder('MonitorPole', 0.035, 1.1, (0.45, 0.3, 0.55), M('metalPole', '#aab5bc', 0.4, 0.5), vertices=8)
    C.box('Monitor', (0.52, 0.24, 0.38), (0.45, 0.3, 1.26), M('monitorBody', '#d8e2e1', 0.6), bevel=0.04)
    C.box('MonitorScreen', (0.38, 0.03, 0.25), (0.45, 0.16, 1.28), M('monitorScreen', '#56d6b6', 0.25, emission='#56d6b6', strength=2.2))
    C.box('MonitorLine', (0.28, 0.02, 0.025), (0.45, 0.125, 1.29), M('monitorLine', '#eafff8', 0.2, emission='#eafff8', strength=2.5))
    # IV stand
    C.cylinder('IVPole', 0.028, 1.5, (-0.1, -0.25, 0.75), M('metalPole', '#aab5bc', 0.4, 0.5), vertices=8)
    C.box('IVBag', (0.18, 0.10, 0.32), (-0.1, -0.25, 1.37), M('ivBag', '#c5e6e8', 0.3, emission='#9ed4d8', strength=0.3), bevel=0.03)
    C.cylinder('IVBase', 0.22, 0.05, (-0.1, -0.25, 0.03), M('metalPole', '#aab5bc', 0.4, 0.5), vertices=10)
    # chair + side table + curtain
    chair(1.55, -0.5, math.radians(-30), '#596a73', 'HospChair')
    C.box('SideTable', (0.55, 0.48, 0.06), (-2.75, -0.65, 0.72), M('sideTable', '#c7d2d0', 0.5), bevel=0.02)
    C.cylinder('SideTableLeg', 0.05, 0.70, (-2.75, -0.65, 0.36), M('metalPole', '#aab5bc', 0.4, 0.5), vertices=8)
    C.cylinder('Vase', 0.10, 0.22, (-2.75, -0.65, 0.88), M('vase', '#8fb9c8', 0.5), vertices=10)
    C.sphere('Flower', 0.09, (-2.75, -0.65, 1.05), M('flowerPink', '#e8a4a8', 0.8), subdivisions=1)
    C.box('CurtainL', (0.55, 0.10, 2.4), (-3.65, 1.6, 1.5), M('curtain', '#79aeb0', 0.95))
    C.box('CurtainR', (0.35, 0.10, 2.4), (3.55, 2.15, 1.5), M('curtain', '#79aeb0', 0.95))
    C.box('CeilingLight', (2.2, 0.35, 0.08), (0, 1.35, 3.25), M('ceilLight', '#e6fff9', 0.4, emission='#d7fff5', strength=1.6))


def set_fidenza_home():
    C.reset_scene()
    floor(9, 7, '#3a2b26', 0.88)
    rug(0, -0.4, 4.4, 2.6, '#6d3b35', '#caa37a')
    back_wall('#493a34', name='homeWall')
    # warm wallpaper panels
    for i in range(3):
        C.box('WallPanel%d' % i, (1.9, 0.035, 2.5), (-2.9 + i * 2.9, 2.32, 1.45), M('wallPanel', '#57443b', 0.9))
    window(-0.4, 2.0, 1.8, 1.45, 2.34, '#1b2b4c', '#5b4435', bars=(2, 1))
    C.sphere('Moon', 0.22, (0.2, 2.24, 2.35), M('moon', '#f5e4b0', 0.4, emission='#f5e4b0', strength=1.6), subdivisions=1)
    wall_frame(-2.9, 2.0, 0.8, 0.6, 2.3, '#6f6255', '#c9a45c')
    wall_frame(2.85, 1.95, 0.06, 0.02, 2.3, '#6f6255', '#c9a45c') if False else None
    wall_frame(2.85, 1.95, 0.75, 0.55, 2.3, '#5f6b72', '#c9a45c')
    # sofa
    sofa = M('sofa', '#7b5140', 0.92)
    C.box('SofaBase', (2.7, 0.95, 0.48), (0.2, 1.25, 0.36), sofa, bevel=0.08)
    C.box('SofaBack', (2.7, 0.28, 0.88), (0.2, 1.63, 0.78), sofa, bevel=0.08)
    C.box('SofaArmL', (0.28, 0.95, 0.62), (-1.32, 1.25, 0.48), sofa, bevel=0.07)
    C.box('SofaArmR', (0.28, 0.95, 0.62), (1.72, 1.25, 0.48), sofa, bevel=0.07)
    C.box('Cushion1', (0.85, 0.65, 0.14), (-0.55, 1.2, 0.66), M('cushion', '#a1674b', 0.95), bevel=0.05)
    C.box('Cushion2', (0.85, 0.65, 0.14), (0.85, 1.2, 0.66), M('cushion', '#a1674b', 0.95), bevel=0.05)
    # coffee table
    table(1.8, 0.85, 0.45, 0.2, -0.35, '#6d4a33', 'CoffeeTable')
    C.cylinder('Mug', 0.085, 0.14, (0.0, -0.38, 0.54), M('mug', '#d9c7a3', 0.6), vertices=10)
    C.box('Book', (0.34, 0.25, 0.045), (0.62, -0.38, 0.51), M('book', '#2e5a66', 0.8), rot=(0, 0, 0.18))
    # floor lamp + armchair
    floor_lamp(2.95, 0.55, 1.8, '#f2c37a', 'HomeLamp')
    chair(2.25, -0.8, math.radians(196), '#4b5a52', 'HomeChair', 0.44)
    # plant and shelf
    C.cylinder('PlantPot', 0.17, 0.28, (-2.85, 0.85, 0.14), M('pot', '#a5664a', 0.8), vertices=10)
    for i, (dx, dz) in enumerate(((-0.1, 0.5), (0.08, 0.58), (0.0, 0.7))):
        C.sphere('PlantLeaf%d' % i, 0.18, (-2.85 + dx, 0.85, dz + 0.2), M('plant', '#3d7350', 0.9), subdivisions=1, scale=(0.75, 0.6, 1.35))
    C.box('Shelf', (1.5, 0.28, 0.08), (-2.55, 2.12, 1.9), M('shelf', '#4a372c', 0.85))
    for i in range(4):
        C.box('ShelfBook%d' % i, (0.12, 0.16, 0.32), (-3.1 + i * 0.18, 2.05, 2.1), M('bookSpine%d' % i, ('#8e4b4b', '#3d6a74', '#c2a05a', '#5d4b80')[i], 0.85))


def set_fidenza_wheat():
    C.reset_scene()
    rng = random.Random(21)
    floor(11, 8, '#7a5a2e', 0.98)
    C.box('FieldFar', (11, 3.2, 0.14), (0, 2.8, 0.02), M('fieldFar', '#a87a3c', 0.98))
    C.box('Path', (2.2, 6.4, 0.025), (0.2, -0.2, 0.02), M('path', '#b68855', 0.95), rot=(0, 0, -0.12))
    # big low sun
    C.sphere('Sun', 1.15, (0.9, 4.8, 2.35), M('sun', '#ffcf7a', 0.3, emission='#ffd48c', strength=2.4), subdivisions=2)
    # wheat clusters (stylized rows of cones)
    wheat = M('wheat', '#e0b65b', 0.9)
    wheat2 = M('wheat2', '#c9973d', 0.9)
    for i in range(90):
        x = rng.uniform(-5, 5)
        y = rng.uniform(-1.8, 2.2)
        if abs(x - 0.2) < 1.1 and y < 1.8:
            continue
        h = rng.uniform(0.45, 0.95)
        C.cone('Stalk%d' % i, 0.035, 0.012, h, (x, y, h / 2 + 0.02), wheat if i % 2 else wheat2, vertices=4)
        C.sphere('Ear%d' % i, 0.055, (x, y, h + 0.04), wheat, subdivisions=1, scale=(0.8, 0.8, 1.8))
    # farmhouse
    C.box('Farmhouse', (1.8, 1.2, 1.0), (-3.35, 3.2, 0.5), M('farmWall', '#9a7a5d', 0.9))
    C.cone('FarmRoof', 1.35, 0.02, 0.8, (-3.35, 3.2, 1.35), M('farmRoof', '#6b3e2d', 0.9), vertices=4, rot=(0, 0, math.pi / 4))
    C.box('FarmWindow', (0.32, 0.04, 0.34), (-3.35, 2.58, 0.58), M('farmWin', '#ffd98d', 0.3, emission='#ffd98d', strength=2.0))
    C.box('FarmDoor', (0.32, 0.04, 0.55), (-2.75, 2.58, 0.29), M('farmDoor', '#5c3b2b', 0.85))
    tree(4.2, 2.6, 1.15, '#5f6b39', '#4a3527', 'FieldTree')
    # fence
    for i in range(5):
        C.box('FencePost%d' % i, (0.08, 0.08, 0.75), (-3.9 + i * 0.62, -1.4, 0.37), M('fence', '#6e5338', 0.9))
    C.box('FenceRail', (2.7, 0.06, 0.07), (-2.66, -1.4, 0.56), M('fence', '#6e5338', 0.9))
    C.box('FenceRail2', (2.7, 0.06, 0.07), (-2.66, -1.4, 0.30), M('fence', '#6e5338', 0.9))
    # birds
    for i, (x, z) in enumerate(((-1.6, 2.9), (-0.8, 3.1), (2.4, 3.0))):
        C.box('Bird%d' % i, (0.28, 0.05, 0.035), (x, 4.0, z), M('bird', '#3b2f2a', 0.8), rot=(0.2, 0.35 if i % 2 else -0.2, 0))


def set_fidenza_island():
    C.reset_scene()
    floor(10, 8, '#1b3a45', 0.6)
    # water surface with gentle blocks
    C.box('Water', (10, 7, 0.06), (0, 0, 0.0), M('water', '#2a5a68', 0.2, 0.25, emission='#275767', strength=0.35))
    for i in range(8):
        C.box('Wave%d' % i, (1.2, 0.05, 0.02), (-3.5 + (i % 4) * 2.3, -1.8 + (i // 4) * 1.5, 0.055), M('wave', '#6fa3ad', 0.3, emission='#6fa3ad', strength=0.25))
    # island
    C.cylinder('IslandBase', 2.35, 0.35, (0, 0.65, 0.18), M('islandSand', '#b39a6b', 0.95), vertices=14, radius2=1.95)
    C.cylinder('IslandTop', 2.05, 0.22, (0, 0.65, 0.44), M('islandTurf', '#3d7450', 0.95), vertices=14, radius2=1.85)
    tree(-0.6, 1.15, 1.05, '#2f6849', '#4a3527', 'IslandTree')
    C.box('BenchSeat', (1.35, 0.35, 0.09), (0.75, 0.25, 0.74), M('benchWood', '#7c583a', 0.85))
    C.box('BenchBack', (1.35, 0.09, 0.42), (0.75, 0.08, 0.98), M('benchWood', '#7c583a', 0.85))
    C.cylinder('LanternPole', 0.045, 1.7, (-1.55, 0.4, 1.3), M('post', '#2e3139', 0.5, 0.4), vertices=8)
    C.sphere('LanternGlow', 0.14, (-1.55, 0.4, 2.2), M('lantern', '#ffd491', 0.3, emission='#ffd491', strength=2.4), subdivisions=1)
    # reeds
    for i in range(12):
        x = -2.9 + i * 0.5 + (i % 3) * 0.1
        y = -1.9 + (i % 2) * 0.25
        C.cylinder('Reed%d' % i, 0.025, 0.9 + (i % 3) * 0.25, (x, y, 0.55), M('reed', '#6f8a55', 0.9), vertices=5)
    # small boat
    C.box('Boat', (1.2, 0.5, 0.18), (3.2, -0.4, 0.16), M('boat', '#8a5a3d', 0.85), rot=(0, 0, -0.35), bevel=0.05)
    C.box('BoatSeat', (0.34, 0.44, 0.08), (3.2, -0.4, 0.26), M('boatSeat', '#c49a6c', 0.85), rot=(0, 0, -0.35))
    # moon reflection
    for i in range(4):
        C.box('MoonGlint%d' % i, (0.5 - i * 0.08, 0.06, 0.015), (0.2, -2.1 - i * 0.35, 0.07), M('glint', '#d8e8e4', 0.2, emission='#d8e8e4', strength=0.5))


# --------------------------------------------------------------------------
# AI TALE
# --------------------------------------------------------------------------

def set_aitale_lab():
    C.reset_scene()
    floor(9, 7, '#1d2d3a', 0.7)
    back_wall('#243845', name='labWall', rough=0.8)
    C.box('WallStripe', (9, 0.05, 0.14), (0, 2.33, 1.75), M('stripe', '#5fe0e8', 0.4, emission='#5fe0e8', strength=0.6))
    for i in range(4):
        C.box('WallRib%d' % i, (0.12, 0.08, 3.3), (-3.3 + i * 2.2, 2.3, 1.65), M('wallRib', '#1a2a36', 0.7))
    window(2.5, 2.25, 2.1, 1.3, 2.33, '#0d1a2d', '#3d5967', bars=(3, 1))
    for i in range(7):
        C.box('CityDot%d' % i, (0.08, 0.03, 0.08 + (i % 3) * 0.08), (1.75 + i * 0.26, 2.27, 1.75 + (i % 2) * 0.3), M('cityDot', '#8fe9ff', 0.3, emission='#8fe9ff', strength=2.0))
    # central exam chair / capsule
    C.cylinder('ChairBase', 0.75, 0.12, (-1.2, 0.35, 0.06), M('metalDark', '#2a3944', 0.4, 0.5), vertices=12)
    C.box('ChairSeat', (1.0, 1.5, 0.22), (-1.2, 0.45, 0.55), M('chairLab', '#466678', 0.55), bevel=0.06)
    C.box('ChairBack', (1.0, 0.22, 1.1), (-1.2, 1.15, 1.05), M('chairLab', '#466678', 0.55), bevel=0.06, rot=(-0.18, 0, 0))
    C.box('HeadRest', (0.42, 0.18, 0.32), (-1.2, 1.2, 1.72), M('chairHead', '#63899a', 0.55), bevel=0.05)
    C.torus('ChairRing', 0.9, 0.05, (-1.2, 0.6, 1.25), M('glowCyan', '#62e6f2', 0.25, emission='#62e6f2', strength=2.0), rot=(math.pi / 2, 0, 0), major_segments=24, minor_segments=4)
    # console desk
    C.box('Desk', (2.6, 0.7, 0.85), (1.6, 1.55, 0.43), M('deskLab', '#2f4858', 0.6), bevel=0.04)
    C.box('ConsoleTop', (2.5, 0.55, 0.10), (1.6, 1.45, 0.92), M('console', '#526f80', 0.45), bevel=0.03)
    for i, (x, w) in enumerate(((0.7, 0.55), (1.42, 0.5), (2.12, 0.55), (2.75, 0.3))):
        C.box('Screen%d' % i, (w, 0.05, 0.42), (x, 1.32, 1.35), M('screenFrame', '#1b2c37', 0.4), bevel=0.02)
        C.box('ScreenGlow%d' % i, (w - 0.08, 0.02, 0.32), (x, 1.285, 1.35), M('screenGlow', '#5fe0e8', 0.3, emission='#5fe0e8', strength=1.7))
    # server racks
    for i, x in enumerate((3.55, 3.95)):
        C.box('Rack%d' % i, (0.55, 0.8, 2.2), (x, 1.65, 1.1), M('rack', '#1a2730', 0.5))
        for j in range(5):
            C.box('RackLed%d_%d' % (i, j), (0.30, 0.03, 0.035), (x, 1.24, 0.42 + j * 0.32), M('led', '#7bf1c5' if j % 2 else '#62d6ff', 0.3, emission='#7bf1c5' if j % 2 else '#62d6ff', strength=2.2))
    # robotic arm + shelf
    C.box('ArmBase', (0.5, 0.5, 0.16), (-3.3, 1.35, 0.08), M('metalDark', '#2a3944', 0.4, 0.5))
    C.cylinder('ArmSeg1', 0.07, 1.1, (-3.3, 1.35, 0.68), M('armMat', '#7a8e99', 0.4, 0.45), rot=(0.25, 0.1, 0))
    C.cylinder('ArmSeg2', 0.06, 0.95, (-3.18, 1.15, 1.3), M('armMat', '#7a8e99', 0.4, 0.45), rot=(0.8, 0, 0.1))
    C.torus('ArmJoint', 0.11, 0.04, (-3.22, 1.28, 1.1), M('jointCyan', '#62e6f2', 0.3, emission='#62e6f2', strength=1.4), rot=(0, math.pi / 2, 0), major_segments=12, minor_segments=4)
    # overhead light bars
    for i, x in enumerate((-2.1, 0.9, 3.1)):
        C.box('LightBar%d' % i, (1.5, 0.16, 0.08), (x, 0.75, 3.2), M('lightBar', '#d7f6ff', 0.3, emission='#d7f6ff', strength=2.0))
    C.box('CableTray', (7.8, 0.10, 0.10), (0, 1.6, 3.25), M('metalDark', '#2a3944', 0.4, 0.5))


def set_aitale_core():
    C.reset_scene()
    floor(9, 7, '#080d15', 0.6)
    C.cylinder('Platform', 2.7, 0.22, (0, 0.5, 0.11), M('platform', '#131d28', 0.5, 0.3), vertices=20)
    C.torus('PlatformRim', 2.45, 0.07, (0, 0.5, 0.24), M('rimCyan', '#59def0', 0.3, emission='#59def0', strength=1.6), major_segments=32, minor_segments=4)
    # core pillar
    C.cylinder('CoreBase', 0.7, 0.35, (0, 1.25, 0.4), M('coreBase', '#1a2833', 0.4, 0.5), vertices=12)
    C.cylinder('CorePillar', 0.28, 2.35, (0, 1.25, 1.65), M('corePillar', '#274250', 0.3, 0.4, emission='#317b90', strength=0.5), vertices=12)
    C.sphere('Core', 0.52, (0, 1.25, 1.72), M('coreGlow', '#78fbff', 0.2, emission='#78fbff', strength=3.0), subdivisions=2)
    # rotating rings (animated by stage)
    ringA = C.empty('CoreRingA', (0, 1.25, 1.72))
    C.torus('CoreRingAmesh', 0.82, 0.045, (0, 0, 0), M('ringGlow', '#62e6f2', 0.25, emission='#62e6f2', strength=2.0), parent=ringA, rot=(0.6, 0.4, 0), major_segments=28, minor_segments=4)
    ringB = C.empty('CoreRingB', (0, 1.25, 1.72))
    C.torus('CoreRingBmesh', 1.08, 0.035, (0, 0, 0), M('ringGlow2', '#a58cff', 0.25, emission='#a58cff', strength=1.8), parent=ringB, rot=(-0.5, 0.9, 0.2), major_segments=28, minor_segments=4)
    # server pylons around
    for i, (x, y) in enumerate(((-3.1, 0.9), (-2.45, 1.85), (2.85, 1.0), (2.3, 1.9), (-3.5, -0.2), (3.5, -0.1))):
        C.box('Pylon%d' % i, (0.52, 0.52, 2.3), (x, y, 1.15), M('pylon', '#12202a', 0.5, 0.2), bevel=0.04)
        C.box('PylonLed%d' % i, (0.24, 0.03, 0.9), (x, y - 0.28, 1.3), M('pylonLed', '#58e0ee', 0.3, emission='#58e0ee', strength=1.5))
        C.box('PylonTop%d' % i, (0.32, 0.32, 0.12), (x, y, 2.35), M('pylonTop', '#2a3c48', 0.4, 0.4))
    # cables
    C.cylinder('Cable1', 0.06, 2.6, (-1.7, 1.6, 0.72), M('cable', '#1d2b35', 0.7), rot=(0.2, math.pi / 2 - 0.2, -0.35), vertices=6)
    C.cylinder('Cable2', 0.06, 2.6, (1.7, 1.6, 0.72), M('cable', '#1d2b35', 0.7), rot=(-0.2, math.pi / 2 - 0.2, 0.35), vertices=6)
    # ceiling beams
    for i in range(3):
        C.box('CeilBeam%d' % i, (0.16, 6, 0.16), (-2.4 + i * 2.4, 1.2, 3.25), M('beam', '#14232e', 0.6))
    # light shafts
    C.box('ShaftL', (0.12, 0.06, 1.5), (-2.3, 1.8, 2.45), M('shaftGlow', '#3d8c9c', 0.4, emission='#3d8c9c', strength=0.9), rot=(0, 0.3, 0))
    C.box('ShaftR', (0.12, 0.06, 1.5), (2.3, 1.8, 2.45), M('shaftGlow', '#3d8c9c', 0.4, emission='#3d8c9c', strength=0.9), rot=(0, -0.3, 0))
    # floor grid lines
    for i in range(5):
        C.box('GlowLine%d' % i, (0.05, 4.6, 0.015), (-2.2 + i * 1.1, 0.4, 0.02), M('gridLine', '#2a5c6e', 0.4, emission='#2a5c6e', strength=0.5))


def set_aitale_roof():
    C.reset_scene()
    floor(9, 7, '#39414c', 0.9)
    # roof parapet
    C.box('ParapetBack', (9, 0.35, 0.95), (0, 2.25, 0.47), M('parapet', '#5b6470', 0.9))
    C.box('ParapetL', (0.35, 5.2, 0.95), (-4.25, 0.1, 0.47), M('parapet', '#5b6470', 0.9))
    C.box('ParapetR', (0.35, 5.2, 0.95), (4.25, 0.1, 0.47), M('parapet', '#5b6470', 0.9))
    # skyline
    rng = random.Random(33)
    for i in range(8):
        x = -3.8 + i * 1.05
        h = rng.uniform(1.3, 2.9)
        C.box('SkyBld%d' % i, (0.9, 0.6, h), (x, 3.5, 0.95 + h / 2), M('skyBld%d' % i, ('#3d5068', '#33445a', '#465a73')[i % 3], 0.85))
        for j in range(int(h / 0.5)):
            if rng.random() < 0.45:
                C.box('SkyWin%d_%d' % (i, j), (0.25, 0.04, 0.16), (x - 0.2 + (j % 2) * 0.4, 3.18, 1.25 + j * 0.42), M('skyWin', '#ffd98d', 0.3, emission='#ffd98d', strength=1.8))
    # dawn glow disc
    C.sphere('DawnSun', 0.9, (2.4, 4.1, 2.6), M('dawnSun', '#ffc48c', 0.3, emission='#ffc48c', strength=2.2), subdivisions=2)
    # roof garden planters with blue flowers (Blue Flower)
    for i, x in enumerate((-2.7, -0.9)):
        C.box('Planter%d' % i, (1.35, 0.6, 0.42), (x, 0.95, 0.21), M('planter', '#6d5341', 0.9), bevel=0.03)
        C.box('Soil%d' % i, (1.2, 0.46, 0.06), (x, 0.95, 0.45), M('soil', '#3f2f26', 0.95))
        for j in range(6):
            fx = x - 0.45 + j * 0.18
            fy = 0.95 + (j % 2) * 0.1 - 0.05
            C.cylinder('Stem%d_%d' % (i, j), 0.018, 0.42, (fx, fy, 0.67), M('stem', '#4d8c64', 0.9), vertices=5)
            C.sphere('BlueFlower%d_%d' % (i, j), 0.085, (fx, fy, 0.91), M('blueFlower', '#7fd6ff', 0.5, emission='#7fd6ff', strength=0.9), subdivisions=1, scale=(1.1, 0.8, 0.9))
    # antenna + AC units + bench
    C.cylinder('Antenna', 0.04, 2.1, (-3.55, 1.85, 1.4), M('metal', '#8a96a0', 0.4, 0.5), vertices=6)
    C.box('AntennaBar', (0.9, 0.05, 0.05), (-3.55, 1.85, 1.95), M('metal', '#8a96a0', 0.4, 0.5))
    C.box('ACUnit', (1.1, 0.65, 0.6), (3.3, 0.65, 0.3), M('ac', '#7a8790', 0.7), bevel=0.04)
    C.torus('ACFan', 0.21, 0.035, (3.3, 0.3, 0.3), M('acFan', '#2e3a42', 0.5), rot=(math.pi / 2, 0, 0), major_segments=12, minor_segments=4)
    C.box('RooftopBench', (1.5, 0.4, 0.12), (2.35, 0.1, 0.5), M('bench', '#7b5c42', 0.85))
    C.box('RooftopBenchBack', (1.5, 0.1, 0.45), (2.35, 0.28, 0.72), M('bench', '#7b5c42', 0.85))


# --------------------------------------------------------------------------
# PROUST
# --------------------------------------------------------------------------

def set_proust_bedroom():
    C.reset_scene()
    floor(9, 7, '#241f2f', 0.92)
    rug(0.4, -0.5, 4.2, 2.6, '#3c2b4b', '#c9a45c')
    back_wall('#2e2942', name='bedWall')
    for i in range(4):
        C.box('WallMould%d' % i, (1.9, 0.03, 2.7), (-3.1 + i * 2.1, 2.32, 1.5), M('wallMould', '#393150', 0.9))
    window(-2.2, 2.0, 1.4, 1.6, 2.34, '#1a2542', '#3a3148', bars=(1, 2))
    C.sphere('NightMoon', 0.16, (-2.45, 2.24, 2.5), M('nightMoon', '#e9dfb8', 0.3, emission='#e9dfb8', strength=1.5), subdivisions=1)
    # bed
    C.box('BedBase', (2.25, 1.5, 0.38), (1.15, 1.15, 0.29), M('bedWood', '#3c2c31', 0.8), bevel=0.05)
    C.box('Mattress', (2.1, 1.38, 0.22), (1.15, 1.12, 0.58), M('linen', '#d8d0e0', 0.95), bevel=0.05)
    C.box('Quilt', (1.45, 1.4, 0.10), (0.85, 1.12, 0.74), M('quilt', '#6f4a7a', 0.95), bevel=0.04)
    C.box('Pillow', (0.55, 0.95, 0.16), (1.92, 1.12, 0.76), M('pillow', '#eee8f0', 0.95), bevel=0.06)
    C.box('Headboard', (0.16, 1.65, 1.15), (2.32, 1.12, 0.72), M('bedWood2', '#4b343c', 0.8), bevel=0.05)
    # nightstand + lamp + magic lantern
    table(0.85, 0.55, 0.62, -0.85, 1.15, '#4b353e', 'NightTable')
    floor_lamp(-1.05, 1.15, 1.1, '#f2c37a', 'BedLamp') if False else None
    C.cylinder('BedLampBase', 0.12, 0.05, (-1.05, 1.15, 0.66), M('brass', '#c9a45c', 0.3, 0.5), vertices=10)
    C.cylinder('BedLampPole', 0.025, 0.35, (-1.05, 1.15, 0.86), M('brass', '#c9a45c', 0.3, 0.5), vertices=8)
    C.cone('BedLampShade', 0.14, 0.23, 0.24, (-1.05, 1.15, 1.12), M('lampShade', '#f2c37a', 0.8, emission='#f2c37a', strength=1.6), vertices=12)
    # magic lantern projector
    C.box('LanternBase', (0.48, 0.36, 0.12), (-0.55, 0.95, 0.70), M('lanternWood', '#3d2b32', 0.8), bevel=0.02)
    C.cylinder('LanternBody', 0.14, 0.36, (-0.55, 0.95, 0.94), M('lanternBrass', '#c9a45c', 0.35, 0.55), rot=(0, math.pi / 2, 0), vertices=12)
    C.torus('LanternLens', 0.13, 0.035, (-0.33, 0.95, 0.94), M('lanternGlow', '#ffe1a3', 0.25, emission='#ffe1a3', strength=2.0), rot=(0, math.pi / 2, 0), major_segments=16, minor_segments=4)
    drum = C.empty('LanternDrum', (-0.62, 0.95, 0.94))
    C.torus('LanternDrumMesh', 0.16, 0.02, (0, 0, 0), M('drum', '#e7d8ba', 0.5), parent=drum, rot=(0, math.pi / 2, 0), major_segments=14, minor_segments=4)
    # wardrobe + chair
    C.box('Wardrobe', (1.25, 0.6, 2.35), (-3.3, 1.7, 1.18), M('wardrobe', '#3b2b30', 0.82), bevel=0.04)
    C.box('WardrobeDoor', (0.5, 0.05, 1.95), (-3.58, 1.38, 1.25), M('wardrobeDoor', '#4a353b', 0.8))
    C.box('WardrobeDoor2', (0.5, 0.05, 1.95), (-3.0, 1.38, 1.25), M('wardrobeDoor', '#4a353b', 0.8))
    chair(-2.35, -0.95, math.radians(140), '#4b353e', 'BedChair')
    # little table with teacup (madeleine hint)
    table(0.8, 0.5, 0.5, 2.9, -0.5, '#4b353e', 'BoudoirTable')
    C.cylinder('BoudoirCup', 0.075, 0.11, (2.9, -0.5, 0.57), M('cup', '#ece2d0', 0.6), vertices=10)


def set_proust_combray():
    C.reset_scene()
    rng = random.Random(41)
    floor(10, 8, '#334b37', 0.95)
    # garden path
    C.box('GardenPath', (1.9, 6.4, 0.03), (0.4, -0.3, 0.03), M('gardenPath', '#bca67f', 0.95), rot=(0, 0, 0.08))
    for i in range(8):
        C.sphere('Hedge%d' % i, 0.52, (-3.8 + i * 0.42, 2.0 + (i % 2) * 0.12, 0.55), M('hedge', '#2f5a3d', 0.95), subdivisions=1, scale=(1.1, 0.9, 0.9))
    # table with madeleine + tea
    table(1.25, 0.85, 0.68, -0.85, -0.15, '#6b4a32', 'GardenTable')
    C.box('TableCloth', (1.4, 1.0, 0.03), (-0.85, -0.15, 0.71), M('cloth', '#e9e2d0', 0.95))
    C.cylinder('Teapot', 0.13, 0.19, (-0.55, -0.18, 0.83), M('porcelain', '#e8e6e0', 0.25), vertices=12)
    C.cylinder('TeapotLid', 0.07, 0.05, (-0.55, -0.18, 0.95), M('porcelain', '#e8e6e0', 0.25), vertices=10)
    C.sphere('TeapotKnob', 0.03, (-0.55, -0.18, 0.99), M('gold', '#c9a45c', 0.35, 0.5), subdivisions=1)
    C.cylinder('Cup', 0.085, 0.12, (-0.95, -0.3, 0.79), M('porcelain', '#e8e6e0', 0.25), vertices=12)
    C.torus('CupHandle', 0.05, 0.014, (-0.86, -0.3, 0.79), M('porcelain', '#e8e6e0', 0.25), rot=(math.pi / 2, 0, 0), major_segments=10, minor_segments=4)
    C.cylinder('Saucer', 0.13, 0.018, (-0.95, -0.3, 0.735), M('porcelain', '#e8e6e0', 0.25), vertices=12)
    C.cylinder('Plate', 0.17, 0.025, (-1.18, -0.02, 0.74), M('porcelain', '#e8e6e0', 0.25), vertices=12)
    # madeleine (scalloped little cake)
    C.sphere('Madeleine', 0.085, (-1.18, -0.02, 0.79), M('madeleine', '#d9a45c', 0.8), subdivisions=1, scale=(1.35, 0.9, 0.65))
    for i in range(5):
        C.sphere('MadeleineRidge%d' % i, 0.045, (-1.27 + i * 0.045, -0.02, 0.81), M('madeleine', '#e3b06a', 0.8), subdivisions=1, scale=(0.4, 0.9, 0.8))
    chair(-1.95, 0.35, math.radians(68), '#5b4030', 'GardenChair')
    # church + trees
    C.box('ChurchBody', (1.9, 1.6, 2.4), (-3.4, 3.5, 1.2), M('church', '#8a8378', 0.9))
    C.cone('ChurchSpire', 0.95, 0.04, 1.7, (-3.4, 3.5, 3.2), M('churchRoof', '#4a4a55', 0.85), vertices=4, rot=(0, 0, math.pi / 4))
    C.box('ChurchWindow', (0.32, 0.05, 0.75), (-3.4, 2.67, 1.65), M('stainedGlass', '#d9b06a', 0.4, emission='#e8c37a', strength=0.9))
    tree(2.9, 1.9, 1.25, '#2f6849', '#4a3527', 'GardenTree')
    tree(3.9, 0.7, 0.9, '#3c7852', '#4a3527', 'GardenTree2')
    tree(-2.0, 2.5, 0.9, '#326e4a', '#4a3527', 'GardenTree3')
    # flowers
    for i in range(14):
        x = rng.uniform(1.6, 4.2)
        y = rng.uniform(-1.5, 1.2)
        C.cylinder('FlowerStem%d' % i, 0.015, 0.32, (x, y, 0.16), M('stem', '#4f8a62', 0.9), vertices=4)
        C.sphere('Flower%d' % i, 0.07, (x, y, 0.36), M('flower_' + ('pink' if i % 2 else 'white'), '#e8a4b8' if i % 2 else '#efe8d8', 0.8), subdivisions=1)
    # low garden wall + gate
    C.box('GardenWall', (3.2, 0.3, 0.85), (3.55, 2.1, 0.42), M('gardenWall', '#a79a86', 0.9))
    for i in range(5):
        C.box('WallCap%d' % i, (0.55, 0.38, 0.10), (2.35 + i * 0.62, 2.1, 0.90), M('wallCap', '#8a7d6a', 0.9))


def set_proust_salon():
    C.reset_scene()
    floor(9, 7, '#2f1f2c', 0.9)
    rug(0.2, -0.6, 4.8, 2.8, '#5a2b4a', '#c9a45c')
    back_wall('#3c2538', name='salonWall')
    for i in range(3):
        C.box('SalonPanel%d' % i, (2.1, 0.03, 2.8), (-3.0 + i * 3.0, 2.32, 1.5), M('salonPanel', '#4a2e44', 0.9))
    window(2.95, 2.15, 1.5, 2.1, 2.34, '#1c2038', '#d0b070', bars=(1, 2))
    C.box('CurtainL', (0.45, 0.13, 2.4), (2.05, 2.2, 1.55), M('curtain', '#6f2f4c', 0.95))
    C.box('CurtainR', (0.45, 0.13, 2.4), (3.85, 2.2, 1.55), M('curtain', '#6f2f4c', 0.95))
    # fireplace
    C.box('Fireplace', (2.15, 0.55, 1.35), (-1.1, 1.98, 0.68), M('marble', '#a89a92', 0.55), bevel=0.03)
    C.box('FireHearth', (1.2, 0.08, 0.75), (-1.1, 1.67, 0.5), M('hearth', '#171218', 0.8))
    C.sphere('Ember1', 0.12, (-1.3, 1.6, 0.32), M('ember', '#ff8a4a', 0.3, emission='#ff8a4a', strength=2.6), subdivisions=1, scale=(1.4, 0.6, 0.7))
    C.sphere('Ember2', 0.10, (-0.85, 1.6, 0.28), M('ember', '#ffb05a', 0.3, emission='#ffb05a', strength=2.2), subdivisions=1, scale=(1.2, 0.6, 0.7))
    C.box('Mantel', (2.35, 0.45, 0.12), (-1.1, 1.9, 1.41), M('marble', '#a89a92', 0.55), bevel=0.02)
    wall_frame(-1.1, 1.95, 1.1, 0.62, 2.2, '#3a2a33', '#c9a45c')
    # sofa + table
    C.box('SofaBase', (2.7, 0.9, 0.5), (0.45, 0.95, 0.35), M('sofa', '#6a2c52', 0.92), bevel=0.08)
    C.box('SofaBack', (2.7, 0.26, 0.95), (0.45, 1.36, 0.82), M('sofa', '#6a2c52', 0.92), bevel=0.08)
    C.box('SofaArmL', (0.26, 0.9, 0.7), (-1.05, 0.95, 0.48), M('sofa', '#6a2c52', 0.92), bevel=0.06)
    C.box('SofaArmR', (0.26, 0.9, 0.7), (1.95, 0.95, 0.48), M('sofa', '#6a2c52', 0.92), bevel=0.06)
    table(1.65, 0.85, 0.44, 0.6, -0.35, '#3a2622', 'SalonTable')
    C.cylinder('SalonTeacup', 0.075, 0.1, (0.35, -0.35, 0.51), M('porcelain', '#e8e6e0', 0.25), vertices=10)
    # piano
    C.box('PianoBody', (2.1, 0.95, 0.9), (-2.55, -0.35, 0.65), M('piano', '#17141b', 0.3, 0.25), bevel=0.05)
    C.box('PianoLid', (2.0, 0.75, 0.12), (-2.55, -0.25, 1.16), M('piano', '#17141b', 0.3, 0.25), rot=(0.24, 0, 0), bevel=0.03)
    C.box('Keys', (1.5, 0.28, 0.07), (-2.55, -0.87, 0.98), M('ivory', '#eee7d7', 0.4), bevel=0.015)
    for i in range(7):
        C.box('BlackKey%d' % i, (0.09, 0.16, 0.045), (-3.15 + i * 0.2, -0.86, 1.02), M('ebony', '#16141b', 0.4))
    chair(-2.55, -1.35, math.radians(6), '#3a2622', 'PianoStool')
    wall_frame(0.75, 2.15, 0.8, 0.55, 2.3, '#4d3945', '#c9a45c')
    wall_frame(-2.8, 2.15, 0.8, 0.55, 2.3, '#4d3945', '#c9a45c')
    # chandelier
    C.cylinder('ChandelierRod', 0.03, 0.75, (0.2, 0.7, 3.05), M('gold', '#c9a45c', 0.35, 0.55), vertices=6)
    C.torus('ChandelierRing', 0.48, 0.035, (0.2, 0.7, 2.62), M('gold', '#c9a45c', 0.35, 0.55), major_segments=18, minor_segments=4)
    for i in range(6):
        a = i * math.pi / 3
        C.sphere('Crystal%d' % i, 0.075, (0.2 + 0.48 * math.cos(a), 0.7 + 0.48 * math.sin(a), 2.62), M('crystal', '#ffe9b8', 0.2, emission='#ffe9b8', strength=2.0), subdivisions=1)


def set_proust_bois():
    C.reset_scene()
    rng = random.Random(51)
    floor(10, 8, '#283447', 0.95)
    # path
    C.box('BoisPath', (2.3, 6.6, 0.03), (0, -0.2, 0.03), M('boisPath', '#6c7184', 0.95))
    for i in range(7):
        x = -4.1 + i * 1.35
        y = 1.85 + (i % 2) * 0.35
        tree(x, y, 0.9 + (i % 3) * 0.16, '#2f4c4a', '#3d2c2d', 'BoisTree%d' % i)
    # calesse
    body = M('carriageBody', '#372b3d', 0.55)
    gold = M('carriageGold', '#c9a45c', 0.35, 0.55)
    C.box('CarriageBody', (1.5, 0.85, 0.62), (1.55, 0.25, 0.82), body, bevel=0.08)
    C.box('CarriageSeat', (1.1, 0.72, 0.18), (1.55, 0.18, 1.15), M('carriageSeat', '#6b3147', 0.9), bevel=0.05)
    C.box('CarriageBack', (0.16, 0.82, 0.72), (2.2, 0.25, 1.22), body, bevel=0.05)
    C.box('CarriageHood', (1.35, 0.9, 0.10), (1.45, 0.25, 1.62), body, bevel=0.04, rot=(0, -0.12, 0))
    for side in (-1, 1):
        C.torus('CarriageWheel%d' % side, 0.35, 0.045, (0.95, 0.25 + side * 0.48, 0.36), gold, rot=(math.pi / 2, 0, 0), major_segments=18, minor_segments=5)
        for k in range(6):
            a = k * math.pi / 3
            C.box('Spoke', (0.03, 0.03, 0.6), (0.95, 0.25 + side * 0.48, 0.36), body, rot=(0, 0, 0))
    C.cylinder('CarriageLampPost', 0.025, 0.5, (2.28, -0.12, 1.38), gold, vertices=6)
    C.sphere('CarriageLamp', 0.09, (2.28, -0.12, 1.68), M('carriageLamp', '#ffd58a', 0.3, emission='#ffd58a', strength=2.3), subdivisions=1)
    C.box('ShafA', (1.4, 0.06, 0.06), (0.25, -0.1, 0.66), body, rot=(0, 0, 0.12))
    # bench + cattleya flowers
    C.box('BoisBenchSeat', (1.4, 0.38, 0.1), (-1.8, -0.7, 0.45), M('benchWood', '#4e4438', 0.85))
    C.box('BoisBenchBack', (1.4, 0.09, 0.45), (-1.8, -0.86, 0.72), M('benchWood', '#4e4438', 0.85))
    for i, (x, y) in enumerate(((-2.6, -1.25), (-2.35, -1.05), (0.1, -1.45), (2.9, -0.95))):
        C.cylinder('OrchidStem%d' % i, 0.015, 0.36, (x, y, 0.18), M('stem', '#4c7860', 0.9), vertices=4)
        C.sphere('Orchid%d' % i, 0.095, (x, y, 0.38), M('cattleya', '#e8b6cf', 0.65, emission='#e8b6cf', strength=0.35), subdivisions=1, scale=(1.1, 0.8, 0.9))
    # distant bridge lamp
    street_lamp(-2.9, 2.0, 2.2, '#ffd18a', 'BoisLamp')
    for i in range(3):
        C.box('MistBand%d' % i, (9, 0.6, 0.08), (0, 0.8 + i * 0.7, 0.35 + i * 0.22), M('mist', '#7785a8', 0.9, emission='#7785a8', strength=0.25))


# --------------------------------------------------------------------------
# THE BROTHERS KARAMAZOV
# --------------------------------------------------------------------------

def set_karamazov_monastery():
    C.reset_scene()
    floor(9, 7, '#3b3732', 0.95)
    back_wall('#5a5148', name='monasteryWall', rough=0.98)
    # stone blocks
    for i in range(5):
        for j in range(2):
            C.box('Stone%d_%d' % (i, j), (1.7, 0.06, 0.55), (-3.4 + i * 1.7, 2.32, 0.6 + j * 0.62), M('stoneBlock', '#665c51', 0.98))
    # arched window with garden glimpse
    C.box('ArchWindow', (1.4, 0.05, 1.7), (2.6, 2.33, 2.05), M('archGlass', '#31483f', 0.4, emission='#6f9d7a', strength=0.35))
    C.torus('ArchTop', 0.7, 0.07, (2.6, 2.30, 2.9), M('archFrame', '#3a3129', 0.85), rot=(math.pi / 2, 0, 0), major_segments=16, minor_segments=4)
    C.box('ArchFrameL', (0.14, 0.12, 1.7), (1.9, 2.29, 2.05), M('archFrame', '#3a3129', 0.85))
    C.box('ArchFrameR', (0.14, 0.12, 1.7), (3.3, 2.29, 2.05), M('archFrame', '#3a3129', 0.85))
    tree(3.75, 2.05, 0.62, '#336448', '#40342d', 'MonasteryTree')
    # icon corner + candle stand
    C.box('IconBoard', (0.95, 0.08, 1.15), (-2.7, 2.25, 2.05), M('iconWood', '#4a3527', 0.8))
    wall_frame(-2.7, 2.08, 0.55, 0.72, 2.16, '#7a5a3a', '#c9a45c')
    C.sphere('IconHalo', 0.16, (-2.7, 2.12, 2.2), M('iconGold', '#d5b15c', 0.3, emission='#d5b15c', strength=0.5), subdivisions=1)
    for i, x in enumerate((-2.18, -0.08)):
        C.cylinder('CandleStick%d' % i, 0.035, 0.65, (x, 1.75, 0.33), M('candleMetal', '#6d5a38', 0.4, 0.5), vertices=6)
        C.box('Candle%d' % i, (0.05, 0.05, 0.28), (x, 1.75, 0.78), M('wax', '#e8dcc0', 0.8))
        C.sphere('Flame%d' % i, 0.045, (x, 1.75, 0.96), M('flame', '#ffd27a', 0.2, emission='#ffd27a', strength=3.0), subdivisions=1, scale=(0.75, 0.75, 1.6))
    # table & chairs
    table(1.8, 0.9, 0.68, -0.65, 0.35, '#4b3627', 'MonkTable')
    C.cylinder('SamovarSmall', 0.15, 0.3, (-1.15, 0.35, 0.82), M('brass', '#c9a45c', 0.35, 0.55), vertices=10)
    C.box('HolyBook', (0.42, 0.30, 0.10), (-0.25, 0.3, 0.75), M('bookCover', '#3b2a24', 0.8), rot=(0, 0, 0.14), bevel=0.015)
    chair(-1.65, 0.1, math.radians(82), '#4b3627', 'MonkChair')
    # bench along wall
    C.box('WallBenchSeat', (2.4, 0.42, 0.1), (-0.4, 2.05, 0.48), M('benchWood', '#4b3627', 0.85))
    C.box('WallBenchBack', (2.4, 0.08, 0.5), (-0.4, 2.24, 0.75), M('benchWood', '#4b3627', 0.85))
    # candle ambient glow lamps
    C.torus('CandleHalo', 0.25, 0.018, (-0.08, 1.73, 0.82), M('halo', '#ffd27a', 0.2, emission='#ffd27a', strength=1.2), rot=(math.pi / 2, 0, 0), major_segments=16, minor_segments=4)


def set_karamazov_house():
    C.reset_scene()
    floor(9, 7, '#3a2b25', 0.92)
    rug(0.2, -0.5, 4.2, 2.5, '#5c2f32', '#c9a45c')
    back_wall('#4a3930', name='houseWall')
    for i in range(3):
        C.box('PaperPanel%d' % i, (1.9, 0.03, 2.4), (-2.9 + i * 2.9, 2.32, 1.6), M('wallpaper', '#5a4438', 0.92))
    window(3.0, 2.1, 1.2, 1.5, 2.34, '#1b2438', '#3d2f27', bars=(1, 2))
    wall_frame(-2.6, 2.15, 0.75, 0.95, 2.3, '#6a4a38', '#c9a45c')
    # long table
    table(3.2, 1.0, 0.72, 0.1, 0.35, '#5a3d2b', 'FeastTable')
    C.box('TableRunner', (3.0, 0.35, 0.025), (0.1, 0.35, 0.765), M('runner', '#7a3036', 0.9))
    C.cylinder('Samovar', 0.21, 0.42, (-0.85, 0.32, 0.94), M('brass', '#c9a45c', 0.3, 0.6), vertices=12)
    C.cylinder('SamovarTop', 0.13, 0.16, (-0.85, 0.32, 1.22), M('brass', '#c9a45c', 0.3, 0.6), vertices=10)
    C.sphere('SamovarKnob', 0.06, (-0.85, 0.32, 1.34), M('brass', '#c9a45c', 0.3, 0.6), subdivisions=1)
    for i in range(5):
        C.cylinder('Bottle%d' % i, 0.055, 0.36, (-0.1 + i * 0.26, 0.15 + (i % 2) * 0.18, 0.9), M('bottle', '#2d4a3d' if i % 2 else '#5c2b2f', 0.25, 0.1), vertices=8)
        C.cylinder('BottleNeck%d' % i, 0.025, 0.14, (-0.1 + i * 0.26, 0.15 + (i % 2) * 0.18, 1.14), M('bottle', '#2d4a3d' if i % 2 else '#5c2b2f', 0.25, 0.1), vertices=6)
    for i in range(4):
        C.cylinder('Plate%d' % i, 0.16, 0.025, (0.9 + i * 0.34, 0.28 + (i % 2) * 0.2, 0.78), M('plate', '#d8cdb8', 0.5), vertices=12)
    for i, x in enumerate((-1.45, 1.75, 0.3)):
        chair(x, -0.55, math.radians(180), '#4b3324', 'FeastChair%d' % i)
    # hearth stove
    C.box('Stove', (1.55, 0.65, 1.65), (3.25, 1.85, 0.82), M('stove', '#5a5652', 0.8), bevel=0.04)
    C.box('StoveDoor', (0.65, 0.06, 0.5), (3.25, 1.5, 0.72), M('stoveDoor', '#2b2624', 0.7))
    C.sphere('StoveGlow', 0.1, (3.25, 1.46, 0.7), M('ember', '#ff8a4a', 0.3, emission='#ff8a4a', strength=2.4), subdivisions=1, scale=(2.4, 0.5, 1.2))
    C.cylinder('StovePipe', 0.08, 1.5, (3.65, 1.85, 2.35), M('stovePipe', '#3a3634', 0.7), vertices=8)
    # hanging lamp
    C.cylinder('HangLampRod', 0.02, 0.9, (0.1, 0.35, 2.95), M('iron', '#2a2523', 0.6, 0.3), vertices=6)
    C.cone('HangLampShade', 0.42, 0.14, 0.28, (0.1, 0.35, 2.42), M('lampShade', '#c9854a', 0.8, emission='#ffbd7a', strength=1.4), vertices=14)
    # icons cluster
    for i, x in enumerate((-3.4, -2.9)):
        wall_frame(x, 2.05 + (i % 2) * 0.35, 0.34, 0.48, 2.2, '#7a5a3a', '#c9a45c')


def set_karamazov_court():
    C.reset_scene()
    floor(9, 7, '#332525', 0.9)
    rug(0, -0.6, 5.2, 2.7, '#4f1f24', '#c9a45c')
    back_wall('#4a2f2b', name='courtWall')
    # wood paneling
    for i in range(6):
        C.box('WoodPanel%d' % i, (1.45, 0.06, 1.45), (-3.75 + i * 1.5, 2.32, 0.75), M('courtWood', '#5e3b2c', 0.85))
    for i, x in enumerate((-2.6, 2.6)):
        window(x, 2.15, 1.5, 2.1, 2.33, '#522b2e', '#c9a45c', bars=(2, 2))
    # judge bench
    C.box('JudgeBench', (3.2, 1.1, 1.15), (0, 1.55, 0.58), M('judgeWood', '#4a2e22', 0.8), bevel=0.05)
    C.box('JudgeTop', (3.5, 1.2, 0.12), (0, 1.5, 1.2), M('judgeWood', '#4a2e22', 0.8), bevel=0.03)
    C.box('JudgeBack', (2.6, 0.16, 1.35), (0, 2.05, 1.8), M('judgeWood', '#4a2e22', 0.8), bevel=0.04)
    C.cylinder('JudgeEmblem', 0.28, 0.08, (0, 1.95, 2.15), M('emblem', '#c9a45c', 0.35, 0.5), rot=(math.pi / 2, 0, 0), vertices=16)
    # witness stand & rails
    C.box('WitnessStand', (1.0, 0.8, 0.9), (-2.4, 0.75, 0.45), M('courtWood', '#5e3b2c', 0.85), bevel=0.04)
    C.box('RailFront', (5.4, 0.12, 0.1), (0, 0.15, 0.74), M('rail', '#6a4632', 0.8))
    for i in range(5):
        C.box('RailPost%d' % i, (0.12, 0.12, 0.78), (-2.6 + i * 1.3, 0.15, 0.39), M('rail', '#6a4632', 0.8))
    # gallery benches
    for row in range(2):
        for i in range(3):
            C.box('GalleryBench%d_%d' % (row, i), (1.55, 0.42, 0.45), (-1.75 + i * 1.75, -0.85 - row * 0.85, 0.28), M('benchWood', '#4a2e22', 0.88), bevel=0.03)
            C.box('GalleryBack%d_%d' % (row, i), (1.55, 0.09, 0.55), (-1.75 + i * 1.75, -0.62 - row * 0.85, 0.75), M('benchWood', '#4a2e22', 0.88))
    # candle stands
    for i, x in enumerate((-3.4, 3.4)):
        C.cylinder('CourtCandlePost%d' % i, 0.04, 1.3, (x, 0.45, 0.65), M('brass', '#c9a45c', 0.35, 0.5), vertices=6)
        C.sphere('CourtCandleGlow%d' % i, 0.09, (x, 0.45, 1.38), M('flame', '#ffd27a', 0.3, emission='#ffd27a', strength=2.5), subdivisions=1)
    # files on bench
    for i in range(3):
        C.box('CaseFile%d' % i, (0.42, 0.32, 0.08), (-0.75 + i * 0.7, 1.15, 1.28), M('paperFile', '#e3d6b8', 0.9), rot=(0, 0, -0.1 + i * 0.1))


def set_karamazov_snow():
    C.reset_scene()
    rng = random.Random(61)
    floor(10, 8, '#c9d6e3', 0.95)
    C.box('SnowDrift1', (4.2, 1.4, 0.26), (-2.6, 1.8, 0.13), M('snow', '#e6eef5', 0.95), rot=(0, 0, 0.1))
    C.box('SnowDrift2', (3.4, 1.1, 0.20), (2.6, 1.9, 0.10), M('snow', '#dbe6f0', 0.95), rot=(0, 0, -0.1))
    # big rock (memory of Dmitri's stone?)
    C.sphere('BigStone', 0.85, (-0.55, 0.75, 0.55), M('stone', '#8d97a3', 0.9), subdivisions=2, scale=(1.5, 1.1, 0.85))
    C.sphere('BigStone2', 0.45, (0.35, 0.65, 0.34), M('stone', '#7c8795', 0.9), subdivisions=1, scale=(1.3, 1.0, 0.7))
    # houses with warm windows
    building(-3.55, 2.3, 2.0, 2.5, 1.3, '#3b4558', '#ffd58a', 0.55, 'SnowHouseA', rng)
    building(3.55, 2.25, 2.2, 3.0, 1.4, '#344154', '#ffd58a', 0.5, 'SnowHouseB', rng)
    # bare trees
    for i, (x, y) in enumerate(((-2.1, 1.35), (2.3, 1.2), (-4.0, 0.4), (4.1, 0.9))):
        C.cylinder('BareTrunk%d' % i, 0.09, 1.7, (x, y, 0.85), M('bark', '#3c3231', 0.95), vertices=6)
        for k, (dx, dz, ang) in enumerate(((-0.35, 0.5, 0.5), (0.35, 0.6, -0.5), (0.05, 0.75, 0.05))):
            C.cylinder('Branch%d_%d' % (i, k), 0.035, 0.95, (x + dx * 0.6, y, 1.45 + dz * 0.35), M('bark', '#3c3231', 0.95), rot=(0.1, ang, 0), vertices=5)
    for i, (x, y) in enumerate(((-2.9, -0.5), (2.9, -0.2), (-0.8, 1.4))):
        street_lamp(x, y, 2.3, '#ffd18a', 'SnowLamp%d' % i)
    # church silhouette
    C.box('SnowChurch', (1.4, 1.0, 2.2), (0.2, 3.3, 1.1), M('churchFar', '#39475c', 0.9))
    C.cone('SnowDome', 0.78, 0.08, 1.0, (0.2, 3.3, 2.7), M('dome', '#2f3b4e', 0.6, 0.2), vertices=10)
    # low fence
    for i in range(8):
        C.box('SnowFencePost%d' % i, (0.07, 0.07, 0.85), (-4.2 + i * 1.2, -1.55, 0.42), M('fence', '#4e4034', 0.9))
    C.box('SnowFenceRail', (8.6, 0.05, 0.07), (0.0, -1.55, 0.65), M('fence', '#4e4034', 0.9))
    C.box('SnowFenceRail2', (8.6, 0.05, 0.07), (0.0, -1.55, 0.35), M('fence', '#4e4034', 0.9))
    # small footprint path
    for i in range(10):
        C.sphere('Footprint%d' % i, 0.10, (-1.8 + i * 0.32, -0.9 + (i % 2) * 0.18, 0.02), M('footprint', '#a7b9ca', 0.95), subdivisions=1, scale=(1.2, 0.7, 0.1))


# --------------------------------------------------------------------------
# LUCA: A STUDY IN EGO
# --------------------------------------------------------------------------

def set_luca_mirror():
    C.reset_scene()
    floor(9, 7, '#191521', 0.9)
    rug(0, -0.5, 3.6, 2.4, '#3a1520', '#8b3b44')
    back_wall('#221b2d', name='lucaWall')
    C.box('WallTrim', (9, 0.06, 0.18), (0, 2.32, 2.65), M('trim', '#3a3148', 0.8))
    # mirror frame
    gold = M('frameDark', '#5c4a3a', 0.45, 0.45)
    C.box('MirrorFrameTop', (2.7, 0.18, 0.22), (0, 2.22, 2.9), gold, bevel=0.04)
    C.box('MirrorFrameBot', (2.7, 0.18, 0.22), (0, 2.22, 0.48), gold, bevel=0.04)
    C.box('MirrorFrameL', (0.22, 0.18, 2.6), (-1.35, 2.22, 1.69), gold, bevel=0.04)
    C.box('MirrorFrameR', (0.22, 0.18, 2.6), (1.35, 2.22, 1.69), gold, bevel=0.04)
    C.sphere('MirrorCrest', 0.28, (0, 2.18, 3.12), gold, subdivisions=1, scale=(1.5, 0.6, 0.8))
    glass = C.box('MirrorGlass', (2.5, 0.06, 2.4), (0, 2.24, 1.69), M('mirrorGlass', '#14263b', 0.08, 0.85, emission='#1b3d57', strength=0.55))
    # subtle red vein inside mirror
    C.box('MirrorVein', (0.045, 0.03, 1.8), (0.25, 2.20, 1.7), M('mirrorVein', '#b83b4a', 0.3, emission='#b83b4a', strength=0.8), rot=(0, 0.18, 0))
    C.box('MirrorVein2', (0.035, 0.03, 0.9), (-0.18, 2.20, 1.35), M('mirrorVein', '#b83b4a', 0.3, emission='#b83b4a', strength=0.8), rot=(0, -0.45, 0))
    # side table + candle + red chair
    table(0.7, 0.45, 0.62, -2.85, 0.95, '#2e2530', 'LucaTable')
    C.cylinder('LucaCandle', 0.04, 0.24, (-2.85, 0.95, 0.75), M('wax', '#e8dcc0', 0.8), vertices=8)
    C.sphere('LucaFlame', 0.045, (-2.85, 0.95, 0.92), M('flame', '#ffd27a', 0.2, emission='#ffd27a', strength=2.8), subdivisions=1, scale=(0.7, 0.7, 1.6))
    chair(2.45, -0.45, math.radians(-25), '#3a1a22', 'LucaChair')
    # red carpet strip + floor frame
    C.box('RedRunner', (1.6, 5.4, 0.02), (0, 0.2, 0.02), M('runner', '#4e1e27', 0.92))


def set_luca_childhood():
    C.reset_scene()
    floor(9, 7, '#c99b53', 0.9)
    rug(0, -0.5, 4.4, 2.8, '#b84c48', '#f0d28a')
    back_wall('#e0b967', name='childWall')
    for i in range(3):
        C.box('ChildStripe%d' % i, (0.5, 0.04, 3.2), (-2.4 + i * 1.6, 2.32, 1.5), M('stripeBlue', '#5b8fc9', 0.9))
    window(-1.9, 2.05, 1.6, 1.5, 2.34, '#7fc8f0', '#7a5a3a', bars=(2, 1))
    C.sphere('ChildSun', 0.35, (-2.25, 2.22, 2.45), M('sunChild', '#ffe08a', 0.3, emission='#ffe08a', strength=2.2), subdivisions=1)
    # bed
    C.box('ChildBed', (2.15, 1.3, 0.48), (1.35, 1.1, 0.32), M('bedBlue', '#4c77a8', 0.85), bevel=0.05)
    C.box('ChildMattress', (2.0, 1.18, 0.16), (1.35, 1.1, 0.58), M('childSheet', '#f0ead8', 0.95), bevel=0.04)
    C.box('ChildBlanket', (1.25, 1.2, 0.10), (1.0, 1.1, 0.68), M('blanketRed', '#c94b46', 0.92), bevel=0.04)
    C.box('ChildPillow', (0.5, 0.82, 0.15), (2.05, 1.1, 0.72), M('pillow', '#f6f1e3', 0.95), bevel=0.05)
    # toy blocks tower
    cols = ('#d9534f', '#4d8fd1', '#e3b23c', '#57a773')
    for i in range(6):
        C.box('ToyBlock%d' % i, (0.26, 0.26, 0.26), (-2.0 + (i % 3) * 0.08, -0.25 + (i % 2) * 0.1, 0.14 + i * 0.27), M('toy%d' % (i % 4), cols[i % 4], 0.75), rot=(0, 0, i * 0.22), bevel=0.025)
    for i, (x, y) in enumerate(((-1.35, -0.6), (-0.8, -0.35), (-2.55, -0.8))):
        C.box('ToyScatter%d' % i, (0.24, 0.24, 0.24), (x, y, 0.13), M('toy%d' % (i % 4), cols[(i + 1) % 4], 0.75), rot=(0, 0, 0.3 * i), bevel=0.02)
    # desk
    table(1.35, 0.62, 0.58, 2.75, -0.15, '#a66f42', 'ChildDesk')
    C.box('DrawingPaper', (0.55, 0.38, 0.02), (2.65, -0.15, 0.60), M('paper', '#f6f0df', 0.9), rot=(0, 0, 0.1))
    # toy horse / stuffed bear ish
    C.sphere('TeddyBody', 0.24, (-3.35, 0.55, 0.38), M('teddy', '#a5693f', 0.95), subdivisions=1, scale=(0.9, 0.85, 1.2))
    C.sphere('TeddyHead', 0.18, (-3.35, 0.52, 0.67), M('teddy', '#a5693f', 0.95), subdivisions=1)
    for s in (-1, 1):
        C.sphere('TeddyEar%d' % s, 0.07, (-3.35 + s * 0.12, 0.5, 0.8), M('teddy', '#a5693f', 0.95), subdivisions=1)
    # ceiling plane stars
    for i in range(5):
        C.sphere('Star%d' % i, 0.08, (-2 + i * 1.1, 0.8, 3.1), M('star', '#ffe08a', 0.3, emission='#ffe08a', strength=1.8), subdivisions=1, scale=(1, 0.4, 1))


def set_luca_youth():
    C.reset_scene()
    floor(9, 7, '#202b3a', 0.85)
    back_wall('#273549', name='youthWall')
    window(2.55, 2.0, 2.3, 1.9, 2.33, '#132640', '#4b617f', bars=(3, 2))
    for i in range(8):
        C.box('CityLight%d' % i, (0.16, 0.04, 0.16 + (i % 3) * 0.12), (1.65 + (i % 4) * 0.45, 2.26, 1.4 + (i // 4) * 0.7), M('cityGlow', '#6fb0e8', 0.3, emission='#6fb0e8', strength=1.6))
    # desk with laptop and award
    table(2.2, 0.9, 0.72, -0.6, 0.45, '#394151', 'YouthDesk')
    C.box('LaptopBase', (0.85, 0.52, 0.05), (-0.45, 0.35, 0.76), M('laptop', '#2a303b', 0.35, 0.3), bevel=0.015)
    C.box('LaptopScreen', (0.8, 0.05, 0.52), (-0.45, 0.62, 1.03), M('laptop', '#2a303b', 0.35, 0.3), rot=(-0.12, 0, 0), bevel=0.015)
    C.box('LaptopGlow', (0.7, 0.02, 0.42), (-0.45, 0.585, 1.03), M('laptopGlow', '#7fcfff', 0.3, emission='#7fcfff', strength=2.0), rot=(-0.12, 0, 0))
    C.cylinder('AwardBase', 0.12, 0.06, (0.7, 0.35, 0.77), M('award', '#c9a45c', 0.3, 0.55), vertices=10)
    C.box('AwardTrophy', (0.18, 0.12, 0.32), (0.7, 0.35, 0.96), M('award', '#c9a45c', 0.3, 0.55), bevel=0.03)
    chair(-0.65, -0.45, math.radians(178), '#2d3645', 'YouthChair')
    # bookshelf
    C.box('BookShelf', (1.65, 0.42, 2.35), (-3.15, 1.85, 1.18), M('shelf', '#333b48', 0.8), bevel=0.03)
    for row in range(3):
        C.box('ShelfBoard%d' % row, (1.55, 0.36, 0.06), (-3.15, 1.82, 0.42 + row * 0.72), M('shelfBoard', '#465162', 0.8))
        for i in range(6):
            if (i + row) % 3 == 1:
                continue
            C.box('YBook%d_%d' % (row, i), (0.10, 0.26, 0.42 + (i % 2) * 0.08), (-3.78 + i * 0.23, 1.68, 0.7 + row * 0.72), M('ybook%d' % ((row * 3 + i) % 4), ('#5a6f8f', '#7b5b72', '#5d7a6a', '#8a7a5a')[(row * 3 + i) % 4], 0.85))
    # wall frames / mirror
    wall_frame(0.2, 2.25, 1.0, 0.7, 2.3, '#3e5068', '#9fb0c4')
    wall_frame(-1.8, 2.25, 0.6, 0.8, 2.3, '#4b5e76', '#9fb0c4')
    floor_lamp(3.5, 0.75, 1.7, '#bcd7f0', 'YouthLamp')
    # floor papers
    for i in range(4):
        C.box('FloorPaper%d' % i, (0.35, 0.5, 0.015), (-2.3 + i * 0.75, -1.5 + (i % 2) * 0.3, 0.012), M('paper', '#dfe5ec', 0.9), rot=(0, 0, i * 0.3 - 0.4))


def set_luca_chaos():
    C.reset_scene()
    rng = random.Random(71)
    floor(9, 7, '#0c0a11', 0.6)
    C.cylinder('ChaosPlatform', 2.5, 0.18, (0, 0.4, 0.09), M('platform', '#17121d', 0.5), vertices=16)
    # broken mirror frame at center
    gold = M('frameDark', '#3a2d33', 0.45, 0.35)
    C.box('BrokenFrameL', (0.18, 0.16, 1.9), (-0.95, 1.8, 1.45), gold, rot=(0, 0.1, 0))
    C.box('BrokenFrameR', (0.18, 0.16, 1.6), (0.95, 1.8, 1.3), gold, rot=(0, -0.25, 0.05), bevel=0.03)
    C.box('BrokenFrameTop', (1.5, 0.16, 0.18), (-0.2, 1.8, 2.42), gold, rot=(0, 0.14, 0.08))
    # red rift
    C.box('RiftCore', (0.13, 0.06, 2.2), (0, 1.85, 1.45), M('rift', '#ff4354', 0.25, emission='#ff4354', strength=2.6), rot=(0, 0.08, 0))
    C.box('RiftGlow', (0.45, 0.03, 2.6), (0, 1.9, 1.45), M('riftGlow', '#a52b3c', 0.3, emission='#a52b3c', strength=0.8), rot=(0, 0.08, 0))
    # floating shards parented to named empties for stage animation
    shardMat = M('shard', '#6a7d99', 0.15, 0.65, emission='#31445c', strength=0.5)
    redShard = M('shardRed', '#b83b4a', 0.2, 0.4, emission='#b83b4a', strength=0.7)
    positions = [(-2.2, 0.4, 1.6), (2.1, 0.3, 1.9), (-1.7, 1.0, 2.6), (1.8, 0.8, 2.7), (-2.7, -0.2, 0.75), (2.6, -0.05, 0.9), (0.9, 0.65, 3.0), (-0.9, 0.55, 2.95), (-3.1, 1.3, 2.15), (3.2, 1.2, 1.6)]
    for i, (x, y, z) in enumerate(positions):
        C.box('Shard%d' % i, (0.28 + (i % 3) * 0.12, 0.06, 0.5 + (i % 2) * 0.25), (x, y, z), redShard if i % 3 == 0 else shardMat, rot=(rng.uniform(-0.6, 0.6), rng.uniform(0, 1.5), rng.uniform(-0.5, 0.5)), bevel=0.01)
    # tilted chair + table fragments
    chair(-2.0, -0.55, math.radians(35), '#2a222a', 'ChaosChair')
    C.box('FallenTable', (1.3, 0.65, 0.1), (2.1, -0.65, 0.22), M('fallenWood', '#2e252a', 0.85), rot=(0.15, 0.2, 0.5), bevel=0.03)
    # red floor cracks
    for i in range(4):
        C.box('FloorCrack%d' % i, (0.05, 1.6 + i * 0.4, 0.012), (-1.2 + i * 0.8, -0.2, 0.02), M('crack', '#e54757', 0.3, emission='#e54757', strength=1.4), rot=(0, 0, -0.4 + i * 0.25))


BUILDERS = {
    'fidenza-round': set_fidenza_round,
    'fidenza-car': set_fidenza_car,
    'fidenza-hospital': set_fidenza_hospital,
    'fidenza-home': set_fidenza_home,
    'fidenza-wheat': set_fidenza_wheat,
    'fidenza-island': set_fidenza_island,
    'aitale-lab': set_aitale_lab,
    'aitale-core': set_aitale_core,
    'aitale-roof': set_aitale_roof,
    'proust-bedroom': set_proust_bedroom,
    'proust-combray': set_proust_combray,
    'proust-salon': set_proust_salon,
    'proust-bois': set_proust_bois,
    'karamazov-monastery': set_karamazov_monastery,
    'karamazov-house': set_karamazov_house,
    'karamazov-court': set_karamazov_court,
    'karamazov-snow': set_karamazov_snow,
    'luca-mirror': set_luca_mirror,
    'luca-childhood': set_luca_childhood,
    'luca-youth': set_luca_youth,
    'luca-chaos': set_luca_chaos,
}


def main():
    ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    targets = ids or sorted(BUILDERS.keys())
    total = 0
    for sid in targets:
        BUILDERS[sid]()
        size = C.export_glb(os.path.join(OUT, sid + '.glb'))
        total += size
        print('set  %-22s %7d bytes' % (sid, size))
    print('sets total: %d files, %.1f KB' % (len(targets), total / 1024.0))


if __name__ == '__main__':
    main()

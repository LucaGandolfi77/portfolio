"""Dungeon kits: one glb per place with named pieces the game instances on a 3 m grid. blender -b -P make_kits.py [-- gym cafe ...]
Pieces: floor, wall, pillar, door, cover_a/b/c (things to hide behind), deco_a/b/c, chest, safe, stairs, bossdoor, exit.
Every piece is centred on its own origin, floor-level at z=0, cell = 3 m."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
CELL = 3.0

def piece(name):
    return pivot(name, extras={'piece': name})

def common_pieces(c):
    """Pieces every theme shares, coloured by the theme palette c."""
    p = piece('chest'); box('Base', (0.9, 0.55, 0.45), '#8a5a2a', (0, 0, 0.23), p, bevel=0.04); cyl('Lid', 0.28, 0.9, '#a8723a', (0, 0, 0.5), p, rot=(0, 90, 0), seg=10); box('Band', (0.95, 0.12, 0.5), '#f2c230', (0, 0, 0.3), p); box('Lock', (0.12, 0.04, 0.14), '#f2c230', (0, -0.3, 0.42), p, emit='#f2c230')
    p = piece('safe'); box('Rug', (2.2, 2.2, 0.04), '#e0553a', (0, 0, 0.03), p); box('Couch', (1.4, 0.6, 0.5), '#2ea89b', (0, 0.5, 0.28), p, bevel=0.08); box('Back', (1.4, 0.2, 0.55), '#2ea89b', (0, 0.72, 0.6), p, bevel=0.06)
    cyl('Lamp', 0.04, 1.3, '#c8ccd6', (-0.9, 0.3, 0.7), p, seg=6); sph('Shade', 0.22, '#fff2b0', (-0.9, 0.3, 1.4), p, scale=(1, 1, 0.8), emit='#fff2b0', seg=(8, 6)); box('Sign', (0.9, 0.04, 0.3), '#f2c230', (0.3, -0.6, 0.35), p, bevel=0.02)
    p = piece('stairs'); [box('Step', (1.8, 0.7 - i * 0.05, 0.22), '#c8c4b4', (0, i * 0.5 - 0.7, 0.12 + i * 0.22), p, bevel=0.03) for i in range(5)]; box('Rail', (0.08, 2.4, 0.9), c['accent'], (0.95, 0, 0.7), p); box('Rail', (0.08, 2.4, 0.9), c['accent'], (-0.95, 0, 0.7), p)
    p = piece('bossdoor'); box('Frame', (2.6, 0.4, 3.0), '#14233f', (0, 0, 1.5), p, bevel=0.06); box('Leaf', (1.0, 0.2, 2.6), c['accent'], (-0.5, -0.05, 1.3), p, bevel=0.05); box('Leaf', (1.0, 0.2, 2.6), c['accent'], (0.5, -0.05, 1.3), p, bevel=0.05)
    sph('Eye', 0.2, '#fffbe8', (0, -0.2, 2.2), p, scale=(1.4, 0.4, 1), emit='#fffbe8', seg=(8, 6)); box('Chain', (2.2, 0.08, 0.1), '#22252f', (0, -0.18, 1.2), p)
    p = piece('exit'); box('Frame', (1.8, 0.35, 2.4), '#2ea89b', (0, 0, 1.2), p, bevel=0.05); box('Glow', (1.3, 0.1, 2.0), '#fff2b0', (0, -0.1, 1.1), p, emit='#fff2b0'); box('Sign', (1.0, 0.1, 0.3), '#f2c230', (0, -0.18, 2.6), p)
    p = piece('door'); box('L', (0.5, 0.4, 3.0), c['wall'], (-1.0, 0, 1.5), p, bevel=0.04); box('R', (0.5, 0.4, 3.0), c['wall'], (1.0, 0, 1.5), p, bevel=0.04); box('Lintel', (2.5, 0.4, 0.8), c['wall'], (0, 0, 2.6), p, bevel=0.04); box('Trim', (2.6, 0.45, 0.1), c['accent'], (0, 0, 2.15), p)
    p = piece('pillar'); box('Pillar', (0.6, 0.6, 3.0), c['wall'], (0, 0, 1.5), p, bevel=0.06); box('Cap', (0.8, 0.8, 0.12), c['accent'], (0, 0, 2.95), p); box('Foot', (0.8, 0.8, 0.12), c['accent'], (0, 0, 0.06), p)

def floor_wall(c, kind):
    p = piece('floor'); box('Slab', (CELL, CELL, 0.2), c['floor'], (0, 0, -0.1), p)
    if kind == 'gym':
        [box('Plank', (CELL, 0.02, 0.01), '#a8702f', (0, -1.3 + i * 0.5, 0.005), p) for i in range(6)]; box('Line', (CELL, 0.12, 0.012), '#f4f1e6', (0, 0.9, 0.006), p)
    elif kind == 'cafe':
        [box('Tile', (1.45, 1.45, 0.01), '#e8e4d8', (x, y, 0.005), p) for x, y in ((-0.75, -0.75), (0.75, 0.75))]
    elif kind == 'aud':
        box('Runner', (1.0, CELL, 0.012), '#8c2f4a', (0, 0, 0.006), p); [box('Gold', (0.06, CELL, 0.014), '#f2c230', (s * 0.55, 0, 0.007), p) for s in (-1, 1)]
    elif kind == 'field':
        box('Stripe', (CELL, 1.5, 0.01), '#4a8c52', (0, -0.75, 0.005), p); box('Chalk', (CELL, 0.1, 0.012), '#ffffff', (0, 1.4, 0.006), p)
    elif kind == 'tower':
        box('Tile', (1.45, 1.45, 0.01), '#9a8f78', (-0.75, -0.75, 0.005), p); box('Tile', (1.45, 1.45, 0.01), '#9a8f78', (0.75, 0.75, 0.005), p); ring('Inlay', 1.0, 0.03, '#f7b500', (0, 0, 0.01), p, major=24, minor=3)
    elif kind == 'stacks':
        box('Rug', (2.0, CELL, 0.012), '#2f5a44', (0, 0, 0.006), p); [box('Gold', (0.05, CELL, 0.014), '#d9b04a', (s * 1.02, 0, 0.007), p) for s in (-1, 1)]; [box('Plank', (CELL, 0.02, 0.01), '#5a3a22', (0, -1.2 + i * 0.6, 0.004), p) for i in range(5)]
    elif kind == 'pool':
        [box('Tile', (1.45, 1.45, 0.01), '#e8f4f8', (x, y, 0.005), p) for x, y in ((-0.75, -0.75), (0.75, 0.75))]; box('Lane', (0.14, CELL, 0.012), '#1f6f8a', (0, 0, 0.006), p); [box('Drain', (0.08, 0.08, 0.014), '#8a9099', (x, 1.2, 0.007), p) for x in (-0.3, 0.3)]
    elif kind == 'studio':
        box('Drop', (CELL, CELL, 0.01), '#e8dcc4', (0, 0, 0.005), p); [sph('Splat', 0.16 + 0.04 * (i % 3), c_, (-1.0 + i * 0.7, -0.8 + (i * 7 % 5) * 0.4, 0.01), p, scale=(1, 1, 0.05), seg=(6, 4)) for i, c_ in enumerate(('#d9482b', '#2f6fd6', '#f2c230', '#2ea89b'))]
    else:
        box('Seam', (CELL, 0.04, 0.01), '#7a8094', (0, 0, 0.005), p); box('Seam', (0.04, CELL, 0.01), '#7a8094', (0, 0, 0.005), p)
    p = piece('wall'); box('Wall', (CELL, 0.5, 3.0), c['wall'], (0, 0, 1.5), p, bevel=0.03); box('Base', (CELL, 0.56, 0.35), c['accent'], (0, 0, 0.18), p); box('Trim', (CELL, 0.58, 0.14), c['accent'], (0, 0, 2.9), p)
    if kind == 'gym': [box('Pad', (0.9, 0.06, 1.2), '#2f6fd6', (x, -0.28, 1.3), p, bevel=0.03) for x in (-1.0, 0, 1.0)]
    if kind == 'cafe': [box('Tile', (0.34, 0.02, 0.34), '#f4f1e6', (-1.2 + i * 0.4, -0.26, 1.2 + (j * 0.4)), p) for i in range(7) for j in range(4)]
    if kind == 'aud': [box('Panel', (1.1, 0.06, 2.0), '#6b2338', (x, -0.28, 1.6), p, bevel=0.04) for x in (-0.8, 0.8)]
    if kind == 'field': [box('Seat', (0.5, 0.2, 0.3), '#e8e4d8', (-1.1 + i * 0.55, -0.35, 1.0 + j * 0.45), p) for i in range(5) for j in range(3)]
    if kind == 'tower': [box('Brick', (0.5, 0.06, 0.2), '#3a4670', (-1.1 + (i % 3) * 1.1 + (j % 2) * 0.3, -0.27, 0.6 + j * 0.28), p, bevel=0.02) for i in range(3) for j in range(7)]; box('Window', (0.5, 0.06, 1.3), '#ffe9b0', (0, -0.29, 1.7), p, emit='#ffe9b0')
    if kind == 'stacks': [box('Book', (0.09, 0.2, 0.34 + 0.08 * ((i * 5) % 3)), ('#8c2f4a', '#2f6fd6', '#d9b04a', '#2ea89b', '#e8e4d8')[i % 5], (-1.3 + i * 0.1, -0.3, 0.55 + 0.36 * j + 0.17), p, bevel=0.01) for i in range(26) for j in range(3)]
    if kind == 'pool': [box('Tile', (0.46, 0.02, 0.46), '#d8eef4' if (i + j) % 2 else '#7ac4d8', (-1.15 + i * 0.5, -0.26, 0.4 + j * 0.5), p) for i in range(6) for j in range(5)]
    if kind == 'studio': [box('Frame', (0.7, 0.05, 0.9), '#6a4a2a', (x, -0.27, 1.6), p, bevel=0.02) for x in (-0.8, 0.8)]; [box('Canvas', (0.58, 0.02, 0.78), c_, (x, -0.3, 1.6), p) for x, c_ in ((-0.8, '#2f6fd6'), (0.8, '#e0553a'))]
    if kind == 'hall': [box('Locker', (0.36, 0.08, 2.0), '#6a7aa0', (-1.2 + i * 0.4, -0.3, 1.3), p, bevel=0.02) for i in range(7)]

def covers(kind, c):
    if kind == 'gym':
        p = piece('cover_a'); [box('Locker', (0.5, 0.5, 1.9), '#6a7aa0', (x, 0, 0.95), p, bevel=0.03) for x in (-0.55, 0, 0.55)]; [box('Vent', (0.3, 0.02, 0.05), '#22252f', (x, -0.26, 1.5), p) for x in (-0.55, 0, 0.55)]
        p = piece('cover_b'); [box('Bench', (1.6 - i * 0.2, 0.5, 0.12), '#b9854a', (0, i * 0.4 - 0.4, 0.35 + i * 0.3), p, bevel=0.02) for i in range(3)]; [box('Leg', (0.08, 1.2, 1.1), '#8a9099', (s * 0.7, 0, 0.55), p) for s in (-1, 1)]
        p = piece('cover_c'); cyl('Mat', 0.4, 1.6, '#e0553a', (0, 0, 0.45), p, rot=(0, 90, 0), seg=10); cyl('Mat', 0.4, 1.6, '#2f6fd6', (0, 0.1, 1.15), p, rot=(0, 90, 0), seg=10)
        p = piece('deco_a'); cyl('Pole', 0.07, 3.0, '#8a9099', (0, 0.6, 1.5), p, seg=6); box('Board', (1.2, 0.08, 0.8), '#f4f1e6', (0, 0.4, 2.8), p, bevel=0.02); ring('Rim', 0.22, 0.02, '#e0553a', (0, 0.05, 2.45), p, rot=(0, 0, 0))
        p = piece('deco_b'); box('Rack', (1.0, 0.5, 0.5), '#8a9099', (0, 0, 0.3), p); [sph('Ball', 0.2, '#f08a24', (-0.3 + i * 0.3, 0, 0.7), p, seg=(8, 6)) for i in range(3)]
        p = piece('deco_c'); box('Board', (1.2, 0.2, 0.7), '#22252f', (0, 0, 2.0), p, bevel=0.03); [box('Digit', (0.2, 0.02, 0.35), '#ffcc33', (-0.4 + i * 0.27, -0.12, 2.0), p, emit='#ffcc33') for i in range(4)]; cyl('Post', 0.05, 1.7, '#8a9099', (0, 0.05, 0.85), p, seg=6)
    elif kind == 'cafe':
        p = piece('cover_a'); box('Top', (1.8, 0.8, 0.08), '#e8e4d8', (0, 0, 0.78), p, bevel=0.02); [box('Leg', (0.08, 0.7, 0.75), '#8a9099', (s * 0.8, 0, 0.38), p) for s in (-1, 1)]; [box('Bench', (1.8, 0.28, 0.08), '#5fb59f', (0, y, 0.45), p) for y in (-0.6, 0.6)]; box('Tray', (0.5, 0.35, 0.04), '#e0553a', (0.3, 0, 0.84), p)
        p = piece('cover_b'); box('Rack', (1.2, 0.7, 1.6), '#c8ccd6', (0, 0, 0.8), p, bevel=0.02); [box('Tray', (1.1, 0.6, 0.04), c['accent'], (0, 0, 0.3 + i * 0.35), p) for i in range(4)]
        p = piece('cover_c'); box('Vend', (1.0, 0.8, 1.9), '#e0553a', (0, 0, 0.95), p, bevel=0.05); box('Glass', (0.75, 0.05, 1.1), '#fff2b0', (0, -0.42, 1.2), p, emit='#fff2b0'); box('Slot', (0.5, 0.05, 0.18), '#22252f', (0, -0.42, 0.35), p)
        p = piece('deco_a'); cyl('Bottle', 0.35, 1.6, '#e0553a', (0, 0, 0.8), p, r2=0.2, seg=10); cyl('Cap', 0.12, 0.2, '#f4f1e6', (0, 0, 1.7), p, seg=8)
        p = piece('deco_b'); cyl('Ladle', 0.04, 2.0, '#c8ccd6', (0, 0, 1.0), p, seg=6); sph('Bowl', 0.25, '#c8ccd6', (0, -0.1, 2.0), p, scale=(1, 1, 0.5), seg=(8, 5))
        p = piece('deco_c'); [box('Crate', (0.7, 0.7, 0.4), '#f4f1e6', (0, 0, 0.2 + i * 0.4), p, bevel=0.03) for i in range(3)]; [box('Label', (0.3, 0.02, 0.2), '#5fa8e0', (0, -0.36, 0.2 + i * 0.4), p) for i in range(3)]
    elif kind == 'aud':
        p = piece('cover_a'); [box('Seat', (0.55, 0.6, 0.55), '#8c2f4a', (-0.7 + i * 0.7, 0, 0.45), p, bevel=0.07) for i in range(3)]; [box('Back', (0.55, 0.12, 0.9), '#8c2f4a', (-0.7 + i * 0.7, 0.35, 0.9), p, bevel=0.05) for i in range(3)]
        p = piece('cover_b'); box('Crate', (1.2, 0.9, 1.0), '#b9854a', (0, 0, 0.5), p, bevel=0.04); box('Band', (1.22, 0.1, 1.02), '#8a6a3a', (0, 0, 0.5), p); box('Label', (0.4, 0.02, 0.25), '#f4f1e6', (0, -0.46, 0.55), p)
        p = piece('cover_c'); box('Box', (1.0, 1.0, 1.4), '#3a1423', (0, 0, 0.7), p, bevel=0.05); [box('Trim', (1.02, 0.1, 0.1), '#f2c230', (0, 0, z), p) for z in (0.15, 1.25)]
        p = piece('deco_a'); box('Rig', (2.4, 0.15, 0.15), '#22252f', (0, 0, 2.7), p); [cyl('Lamp', 0.16, 0.3, '#22252f', (x, 0, 2.5), p, r2=0.2, rot=(0, 0, 0), seg=8) for x in (-0.9, 0, 0.9)]; [sph('Lens', 0.14, '#fff2b0', (x, 0, 2.32), p, emit='#fff2b0', seg=(6, 4)) for x in (-0.9, 0, 0.9)]
        p = piece('deco_b'); cyl('Stand', 0.03, 1.6, '#c8ccd6', (0, 0, 0.8), p, seg=6); box('Foot', (0.5, 0.5, 0.04), '#22252f', (0, 0, 0.02), p); sph('Mic', 0.1, '#22252f', (0, -0.05, 1.65), p, seg=(8, 6))
        p = piece('deco_c'); box('Fold', (1.4, 0.2, 2.6), '#6b2338', (0, 0, 1.3), p, bevel=0.1); [box('Pleat', (0.1, 0.24, 2.6), '#8c2f4a', (x, 0, 1.3), p) for x in (-0.5, 0, 0.5)]
    elif kind == 'field':
        p = piece('cover_a'); box('Seat', (1.8, 0.4, 0.1), '#b9854a', (0, 0, 0.5), p, bevel=0.02); box('Back', (1.8, 0.08, 0.5), '#b9854a', (0, 0.2, 0.85), p); [box('Leg', (0.08, 0.4, 0.5), '#3a4560', (s * 0.8, 0, 0.25), p) for s in (-1, 1)]; box('Cooler', (0.7, 0.4, 0.5), '#2f6fd6', (0.4, 0.7, 0.25), p, bevel=0.05)
        p = piece('cover_b'); box('Cooler', (1.2, 0.7, 0.9), '#f08a24', (0, 0, 0.45), p, bevel=0.06); box('Lid', (1.25, 0.75, 0.1), '#f4f1e6', (0, 0, 0.95), p, bevel=0.03); [cyl('Cup', 0.06, 0.14, '#f4f1e6', (-0.3 + i * 0.3, -0.15, 1.05), p, seg=6) for i in range(3)]
        p = piece('cover_c'); box('Sled', (1.4, 0.9, 0.2), '#22252f', (0, 0, 0.3), p); [box('Pad', (1.0, 0.25, 1.0), '#f2c230', (0, 0.3 - i * 0.1, 0.9), p, bevel=0.06, rot=(-8, 0, 0)) for i in range(1)]
        p = piece('deco_a'); cyl('Post', 0.07, 2.6, '#f2c230', (0, 0, 1.3), p, seg=8); box('Bar', (2.2, 0.07, 0.07), '#f2c230', (0, 0, 2.6), p); [cyl('Up', 0.05, 1.5, '#f2c230', (s * 1.1, 0, 3.35), p, seg=6) for s in (-1, 1)]
        p = piece('deco_b'); cyl('Pole', 0.12, 3.4, '#8a9099', (0, 0, 1.7), p, seg=8); box('Rack', (1.6, 0.3, 0.8), '#22252f', (0, 0, 3.2), p, bevel=0.04); [cyl('Lamp', 0.1, 0.08, '#e9f4ff', (x, -0.17, 3.2 + z), p, rot=(90, 0, 0), emit='#e9f4ff', seg=8) for x in (-0.5, 0, 0.5) for z in (-0.2, 0.2)]
        p = piece('deco_c'); cyl('Pole', 0.04, 2.2, '#f4f1e6', (0, 0, 1.1), p, seg=5); box('Flag', (0.7, 0.03, 0.45), '#f08a24', (0.35, 0, 2.0), p)
    elif kind == 'tower':
        p = piece('cover_a'); [cyl('Gear', 0.7 - i * 0.12, 0.18, '#a8821a', (0, 0, 0.12 + i * 0.22), p, seg=14) for i in range(4)]; [box('Tooth', (0.14, 0.14, 0.14), '#a8821a', (math.cos(a) * 0.78, math.sin(a) * 0.78, 0.12), p) for a in [k * math.pi / 4 for k in range(8)]]
        p = piece('cover_b'); box('Crate', (1.2, 0.9, 1.0), '#6a4a2a', (0, 0, 0.5), p, bevel=0.04); [box('Band', (1.22, 0.1, 1.02), '#c9a13a', (0, 0, z), p) for z in (0.2, 0.8)]; sph('Bell', 0.22, '#c9a13a', (0, -0.48, 0.55), p, scale=(1, 0.3, 1), seg=(7, 5))
        p = piece('cover_c'); box('Case', (0.9, 0.5, 1.8), '#6a4a2a', (0, 0, 0.9), p, bevel=0.05); box('Glass', (0.6, 0.05, 1.2), '#cfe7ff', (0, -0.27, 1.0), p, emit='#9fb8d8'); cyl('Bob', 0.18, 0.08, '#f2c230', (0, -0.3, 0.4), p, rot=(90, 0, 0), seg=12)
        p = piece('deco_a'); cyl('Bell', 0.3, 0.6, '#c9a13a', (0, 0, 2.3), p, r2=0.14, seg=12); cyl('Chain', 0.02, 0.8, '#22252f', (0, 0, 2.9), p, seg=4); sph('Clapper', 0.07, '#6a4a2a', (0, 0, 1.95), p, seg=(5, 4))
        p = piece('deco_b'); cyl('Gear', 0.55, 0.1, '#c8ccd6', (0, 0.3, 1.6), p, rot=(90, 0, 0), seg=14); [box('Tooth', (0.12, 0.1, 0.12), '#c8ccd6', (math.cos(a) * 0.6, 0.3, 1.6 + math.sin(a) * 0.6), p) for a in [k * math.pi / 5 for k in range(10)]]
        p = piece('deco_c'); cyl('Stand', 0.04, 1.3, '#22252f', (0, 0, 0.65), p, seg=5); cyl('Cup', 0.14, 0.1, '#c9a13a', (0, 0, 1.35), p, r2=0.2, seg=8); sph('Flame', 0.08, '#ffcc66', (0, 0, 1.5), p, scale=(1, 1, 1.5), emit='#ffcc66', seg=(5, 4))
    elif kind == 'stacks':
        p = piece('cover_a'); box('Shelf', (1.6, 0.5, 1.8), '#5a3a22', (0, 0, 0.9), p, bevel=0.03); [box('Plank', (1.62, 0.52, 0.05), '#7a5232', (0, 0, 0.3 + i * 0.5), p) for i in range(4)]; [box('Book', (0.12, 0.3, 0.38), ('#8c2f4a', '#2f6fd6', '#d9b04a')[i % 3], (-0.7 + i * 0.16, -0.12, 0.5 + (i % 3) * 0.5), p) for i in range(9)]
        p = piece('cover_b'); box('Top', (1.8, 0.9, 0.08), '#7a5232', (0, 0, 0.78), p, bevel=0.02); [box('Leg', (0.08, 0.8, 0.75), '#5a3a22', (s_ * 0.8, 0, 0.38), p) for s_ in (-1, 1)]; box('Lamp', (0.4, 0.2, 0.2), '#2f7a4a', (0, 0, 1.0), p, bevel=0.03)
        p = piece('cover_c'); box('Cart', (1.2, 0.6, 0.8), '#8a6a3a', (0, 0, 0.55), p, bevel=0.04); [box('Stack', (0.9, 0.4, 0.1), ('#8c2f4a', '#2f6fd6', '#f4f1e6')[i], (0, 0, 1.0 + i * 0.1), p) for i in range(3)]; [cyl('Wheel', 0.1, 0.06, '#22252f', (s_ * 0.5, 0, 0.1), p, rot=(0, 90, 0), seg=8) for s_ in (-1, 1)]
        p = piece('deco_a'); cyl('Pole', 0.04, 2.0, '#22252f', (0, 0, 1.0), p, seg=6); sph('Globe', 0.4, '#2f7aa8', (0, 0, 2.3), p, seg=(10, 8)); ring('Ring', 0.45, 0.025, '#d9b04a', (0, 0, 2.3), p, rot=(70, 0, 0), major=18, minor=3)
        p = piece('deco_b'); box('Drawers', (1.0, 0.6, 1.2), '#7a5232', (0, 0, 0.6), p, bevel=0.03); [box('Knob', (0.14, 0.03, 0.08), '#d9b04a', (-0.3 + (i % 2) * 0.6, -0.31, 0.3 + (i // 2) * 0.4), p) for i in range(4)]
        p = piece('deco_c'); cyl('Stand', 0.05, 1.3, '#22252f', (0, 0, 0.65), p, seg=5); box('Lectern', (0.7, 0.5, 0.08), '#7a5232', (0, 0, 1.3), p, bevel=0.02, rot=(-18, 0, 0)); box('Tome', (0.5, 0.35, 0.1), '#8c2f4a', (0, 0, 1.38), p, bevel=0.03)
    elif kind == 'pool':
        p = piece('cover_a'); box('Bench', (1.8, 0.5, 0.1), '#e8f4f8', (0, 0, 0.45), p, bevel=0.02); [box('Leg', (0.08, 0.5, 0.45), '#1f6f8a', (s_ * 0.8, 0, 0.23), p) for s_ in (-1, 1)]; [box('Towel', (0.4, 0.4, 0.06), c_, (-0.5 + i * 0.5, 0, 0.53), p, bevel=0.02) for i, c_ in enumerate(('#e0553a', '#f2c230', '#2f6fd6'))]
        p = piece('cover_b'); [box('Board', (0.5, 0.9, 0.08), ('#f2c230', '#e0553a', '#2f6fd6')[i], (-0.55 + i * 0.55, 0, 0.9 + i * 0.1), p, bevel=0.03, rot=(0, 0, 8 - i * 8)) for i in range(3)]; box('Rack', (1.8, 0.1, 1.0), '#8a9099', (0, 0.35, 0.5), p)
        p = piece('cover_c'); cyl('Buoy', 0.5, 0.9, '#e0553a', (0, 0, 0.5), p, seg=14); [cyl('Band', 0.51, 0.18, '#f4f1e6', (0, 0, 0.3 + i * 0.35), p, seg=14) for i in range(2)]
        p = piece('deco_a'); [cyl('Rail', 0.03, 1.6, '#c8ccd6', (s_ * 0.3, 0, 0.9), p, seg=6) for s_ in (-1, 1)]; [box('Step', (0.6, 0.06, 0.05), '#c8ccd6', (0, 0, 0.3 + i * 0.4), p) for i in range(3)]; ring('Arc', 0.3, 0.03, '#c8ccd6', (0, 0, 1.7), p, rot=(90, 0, 0), major=12, minor=4)
        p = piece('deco_b'); box('Chair', (0.6, 0.6, 0.1), '#e8f4f8', (0, 0, 1.6), p, bevel=0.02); [cyl('Leg', 0.05, 1.6, '#c8ccd6', (s_ * 0.25, 0.2, 0.8), p, seg=6) for s_ in (-1, 1)]; [cyl('Leg', 0.05, 1.6, '#c8ccd6', (s_ * 0.25, -0.2, 0.8), p, seg=6) for s_ in (-1, 1)]; box('Back', (0.6, 0.08, 0.7), '#e8f4f8', (0, 0.3, 2.0), p)
        p = piece('deco_c'); cyl('Pole', 0.05, 2.0, '#f4f1e6', (0, 0, 1.0), p, seg=6); box('Flag', (0.8, 0.03, 0.4), '#2f6fd6', (0.4, 0, 1.8), p); [sph('Bob', 0.06, '#f2c230', (-0.05 + i * 0.3, 0, 1.6), p, seg=(5, 4)) for i in range(3)]
    elif kind == 'studio':
        p = piece('cover_a'); [cyl('Leg', 0.03, 1.8, '#8a6a3a', (math.cos(a) * 0.4, math.sin(a) * 0.3, 0.9), p, rot=(math.sin(a) * 8, -math.cos(a) * 8, 0), seg=5) for a in (0.4, 2.5, 4.6)]; box('Canvas', (0.9, 0.06, 1.1), '#f4f1e6', (0, -0.1, 1.3), p, bevel=0.01); sph('Dab', 0.18, '#e0553a', (0.1, -0.15, 1.4), p, scale=(1, 0.2, 0.7), seg=(6, 4))
        p = piece('cover_b'); box('Table', (1.8, 0.8, 0.08), '#d9c9a8', (0, 0, 0.8), p, bevel=0.02); [box('Leg', (0.08, 0.7, 0.8), '#8a6a3a', (s_ * 0.8, 0, 0.4), p) for s_ in (-1, 1)]; [cyl('Jar', 0.1, 0.22, c_, (-0.5 + i * 0.35, 0, 0.95), p, seg=8) for i, c_ in enumerate(('#2f6fd6', '#e0553a', '#f2c230', '#2ea89b'))]
        p = piece('cover_c'); box('Cabinet', (1.0, 0.6, 1.7), '#8a9099', (0, 0, 0.85), p, bevel=0.03); [box('Drawer', (0.9, 0.03, 0.3), '#c8ccd6', (0, -0.31, 0.3 + i * 0.4), p) for i in range(4)]
        p = piece('deco_a'); cyl('Stool', 0.25, 0.08, '#e0553a', (0, 0, 0.7), p, seg=10); [cyl('Leg', 0.03, 0.7, '#8a9099', (math.cos(a) * 0.18, math.sin(a) * 0.18, 0.35), p, seg=5) for a in (0.5, 2.6, 4.7)]
        p = piece('deco_b'); box('Kiln', (0.9, 0.9, 1.0), '#8c4a2f', (0, 0, 0.5), p, bevel=0.06); box('Door', (0.5, 0.05, 0.5), '#22252f', (0, -0.46, 0.5), p); box('Glow', (0.3, 0.04, 0.3), '#ffb04a', (0, -0.49, 0.5), p, emit='#ffb04a')
        p = piece('deco_c'); box('Wheel', (0.6, 0.6, 0.5), '#8a6a3a', (0, 0, 0.5), p, bevel=0.04); cyl('Clay', 0.2, 0.3, '#c4724a', (0, 0, 0.9), p, r2=0.14, seg=10)
    else:
        p = piece('cover_a'); [box('Locker', (0.5, 0.5, 1.9), '#6a7aa0', (x, 0, 0.95), p, bevel=0.03) for x in (-0.55, 0, 0.55)]
        p = piece('cover_b'); box('Desk', (1.4, 0.8, 0.08), '#b9854a', (0, 0, 0.75), p, bevel=0.02); [box('Leg', (0.06, 0.7, 0.75), '#8a9099', (s * 0.6, 0, 0.38), p) for s in (-1, 1)]
        p = piece('cover_c'); box('Crate', (1.0, 1.0, 1.0), '#b9854a', (0, 0, 0.5), p, bevel=0.04)
        for n in ('deco_a', 'deco_b', 'deco_c'): p = piece(n); box('Bin', (0.6, 0.6, 0.9), '#6a7aa0', (0, 0, 0.45), p, bevel=0.05)

THEMES = {
    'gym':   {'floor': '#d9a050', 'wall': '#a8482f', 'accent': '#f2c230'},
    'cafe':  {'floor': '#b9c8c0', 'wall': '#5fb59f', 'accent': '#e0553a'},
    'aud':   {'floor': '#5a1d30', 'wall': '#3a1423', 'accent': '#f2c230'},
    'field': {'floor': '#3d7a45', 'wall': '#1d2c4d', 'accent': '#f4f1e6'},
    'tower': {'floor': '#8a7f6a', 'wall': '#2b3558', 'accent': '#f7b500'},
    'stacks': {'floor': '#6a5a42', 'wall': '#3d2b1c', 'accent': '#d9b04a'},
    'pool':   {'floor': '#a8d8e4', 'wall': '#2f8aa8', 'accent': '#f4f1e6'},
    'studio': {'floor': '#e8dcc4', 'wall': '#8c5a3a', 'accent': '#e0553a'},
    'hall':  {'floor': '#9aa0b4', 'wall': '#4b5170', 'accent': '#9fe1ff'},
}
if __name__ == '__main__':
    for k in (args() or list(THEMES)):
        reset(); c = THEMES[k]; floor_wall(c, k); common_pieces(c); covers(k, c)
        export(os.path.join(OUT, 'kit_' + k + '.glb'))

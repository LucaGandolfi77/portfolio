"""Builds models/gear.glb: the wardrobe of the Beans (hats and racket skins).
Every top-level `Hat_<id>` / `Racket_<id>` node carries the extras {slot: 'hat'|'racket', item: '<id>'}. Hats are authored in the Bean's own
coordinates (the head top is at y = 1.1, the face looks towards -z) and are added to the Bean root; racket skins are authored like the
children of the Bean's `Racket` node (handle at y = 0.16, head at y = 0.47) and replace them."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()

def ring_h(name, rx, rz, r, center, material, parent, major=24, minor=6):
    """A horizontal ring (like a headband) around the head: radii rx (left-right) and rz (front-back) in game axes."""
    bm = bmesh.new(); rings = []
    for i in range(major):
        a = 2 * math.pi * i / major; ring = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            ring.append(bm.verts.new(((rx + r * math.cos(b)) * math.cos(a), (rz + r * math.cos(b)) * math.sin(a), r * math.sin(b))))   # blender XY = game x / z, Z = up
        rings.append(ring)
    for i in range(major):
        for j in range(minor):
            bm.faces.new((rings[i][j], rings[i][(j + 1) % minor], rings[(i + 1) % major][(j + 1) % minor], rings[(i + 1) % major][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make(name, bm, material, G(*center), None, parent, True)

def item(slot, name):
    return empty(f'{"Hat" if slot == "hat" else "Racket"}_{name}', (0, 0, 0), {'slot': slot, 'item': name})

# ---- hats -------------------------------------------------------------------------------------------------------
red, white, gold = mat('CapRed', '#e63946', 0.55), mat('GearWhite', '#f4f4f4', 0.5), mat('Gold', '#ffcc33', 0.35)
h = item('hat', 'cap')
sphere('Cap_Dome', 0.3, (0, 1.08, -0.02), red, scale=(1.15, 0.6, 1.3), parent=h, seg=(16, 10))
box('Cap_Brim', (0.4, 0.03, 0.26), (0, 1.03, -0.36), red, parent=h)
sphere('Cap_Button', 0.04, (0, 1.2, -0.02), white, parent=h, seg=(8, 6))

band = mat('BandBlue', '#2b6fff', 0.6)
h = item('hat', 'band')
ring_h('Band_Ring', 0.34, 0.5, 0.035, (0, 0.98, 0), band, h)
box('Band_Knot', (0.08, 0.1, 0.06), (0.36, 0.98, 0.3), band, parent=h)

h = item('hat', 'crown')
cyl('Crown_Base', 0.2, 0.1, (0, 1.14, -0.02), gold, parent=h, seg=10)
for k in range(5):
    a = 2 * math.pi * k / 5
    cyl(f'Crown_Tip{k}', 0.045, 0.14, (math.cos(a) * 0.19, 1.26, -0.02 + math.sin(a) * 0.19), gold, parent=h, seg=6, r2=0.0)
sphere('Crown_Gem', 0.05, (0, 1.14, -0.24), mat('Gem', '#ff3d6e', 0.2, emit='#ff3d6e'), parent=h, seg=(8, 6))

glass = mat('HelmetGlass', '#cfe8ff', 0.1, alpha=0.3)
h = item('hat', 'helmet')
sphere('Helmet_Glass', 0.5, (0, 0.82, 0), glass, scale=(1.05, 1.0, 1.4), parent=h, seg=(20, 12))
ring_h('Helmet_Collar', 0.44, 0.62, 0.05, (0, 0.42, 0), white, h)
cyl('Helmet_Antenna', 0.015, 0.18, (0.3, 1.36, 0), white, parent=h, seg=6)
sphere('Helmet_Light', 0.04, (0.3, 1.46, 0), mat('HelmetLight', '#ff5a3c', 0.3, emit='#ff5a3c'), parent=h, seg=(8, 6))

dark, cup = mat('PhonesDark', '#22262e', 0.5), mat('PhonesCup', '#ff4d6d', 0.45)
h = item('hat', 'headphones')
torus('Phones_Band', 0.38, 0.03, (0, 0.78, 0), dark, parent=h, major=24, minor=6)
for sx in (-1, 1): sphere(f'Phones_Cup{sx}', 0.13, (0.43 * sx, 0.86, 0), cup, scale=(0.6, 1.0, 1.0), parent=h, seg=(10, 8))

lens = mat('Lens', '#0b0b0f', 0.15)
h = item('hat', 'shades')
for sx in (-1, 1): box(f'Shades_Lens{sx}', (0.21, 0.13, 0.03), (0.15 * sx, 1.0, -0.47), lens, parent=h)
box('Shades_Bridge', (0.1, 0.025, 0.03), (0, 1.03, -0.47), lens, parent=h)

# ---- racket skins --------------------------------------------------------------------------------------------------
wood, woodstr = mat('WoodFrame', '#a9703a', 0.7), mat('WoodStrings', '#ffffff', 0.5, alpha=0.35)
h = item('racket', 'wood')
cyl('Wood_Handle', 0.03, 0.36, (0, 0.17, 0), mat('WoodGrip', '#5c3b1e', 0.8), parent=h, seg=8)
torus('Wood_Head', 0.2, 0.03, (0, 0.52, 0), wood, parent=h, scale=(0.85, 1.0, 1.15))
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=20, radius=0.19)
for v in bm.verts: v.co = (v.co.x * 0.85, 0, v.co.y * 1.15)
make('Wood_Strings', bm, woodstr, G(0, 0.52, 0), parent=h)

neon, neonstr = mat('NeonFrame', '#00e5ff', 0.3, emit='#00e5ff'), mat('NeonStrings', '#ff2bd6', 0.4, alpha=0.4, emit='#ff2bd6')
h = item('racket', 'neon')
cyl('Neon_Handle', 0.028, 0.32, (0, 0.16, 0), mat('NeonGrip', '#ff2bd6', 0.4, emit='#ff2bd6'), parent=h, seg=8)
torus('Neon_Head', 0.17, 0.022, (0, 0.47, 0), neon, parent=h, scale=(0.85, 1.0, 1.1))
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=20, radius=0.16)
for v in bm.verts: v.co = (v.co.x * 0.85, 0, v.co.y * 1.1)
make('Neon_Strings', bm, neonstr, G(0, 0.47, 0), parent=h)

out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'gear.glb'))
export(out)

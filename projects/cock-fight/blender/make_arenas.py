"""Arenas and props of Cockpit Arena: three venues of the Dawn Cup, each a single vertex-coloured mesh.
blender -b --factory-startup -P make_arenas.py
  a_barn.glb   — the Fienile ring (qualifiers): barn planks, hay bales, bunting
  a_square.glb — Piazza della Chioccia at dusk (semi-final): lanterns, fountain, rooftops
  a_hill.glb   — the hilltop at dawn (final): rising sun, windmill, flag poles
The camera looks from +Y toward -Y (side view of the ring, rooster X axis = screen X).
The front of the ring (toward the camera) is kept open."""
import math, os, sys, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from common import *
import common as C

# Authored with the back of the venue at -Y; the game camera sits at Blender -Y (three.js +Z), so every
# position is mirrored to +Y here. Geometry itself is not mirrored (faces keep their winding).
F = lambda v: (v[0], -v[1], v[2])
def sphere(n, loc, scale, col, bone=None, **k): return C.sphere(n, F(loc), scale, col, bone, **k)
def box(n, loc, size, col, bone=None, rot=(0, 0, 0), bevel=0.0): return C.box(n, F(loc), size, col, bone, rot=(rot[0], rot[1], -rot[2]), bevel=bevel)
def cyl(n, a, b, r, col, bone=None, verts=10, r2=None): return C.cyl(n, F(a), F(b), r, col, bone, verts, r2)
def cone(n, loc, r1, r2, depth, col, bone=None, rot=(0, 0, 0), verts=12): return C.cone(n, F(loc), r1, r2, depth, col, bone, rot=(rot[0], rot[1], -rot[2]), verts=verts)
def torus(n, loc, R, r, col, bone=None, rot=(0, 0, 0), major=24, minor=8): return C.torus(n, F(loc), R, r, col, bone, rot=rot, major=major, minor=minor)


def text_mesh(txt, loc, size, color, rot=(90, 0, 0), extrude=0.02):
    bpy.ops.object.text_add(location=F(loc), rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object; o.data.body = txt; o.data.size = size; o.data.extrude = extrude
    o.data.align_x = 'CENTER'; o.data.align_y = 'CENTER'
    bpy.ops.object.convert(target='MESH')
    o = bpy.context.active_object
    apply_tf(o)
    return _finish_mesh(o, color)


def _finish_mesh(o, color):
    import common
    return common._finish(o, color, None, smooth=False)


def ring(P, mat_col='#f2d27a', edge='#b5793f', rope='#ff5d8f', post='#3a2a6a'):
    # octagonal platform, straw mat, painted circle
    P.append(cyl('platform', (0, 0, -0.28), (0, 0, 0.0), 2.45, edge, verts=8, r2=2.35))
    P.append(cyl('mat', (0, 0, 0.0), (0, 0, 0.012), 2.3, mat_col, verts=8))
    P.append(torus('circle', (0, 0, 0.014), 0.95, 0.04, '#e8542f', rot=(0, 0, 0), major=32, minor=4))
    for k in range(8):  # apron trim
        a = (k + 0.5) / 8 * math.tau
        P.append(box(f'apron{k}', (math.cos(a) * 2.38, math.sin(a) * 2.38, -0.12), (0.9, 0.04, 0.18), shade(edge, 0.25 if k % 2 else -0.1), rot=(0, 0, math.degrees(a) + 90)))
    # corner posts (padded with hay-bale turnbuckles) and ropes on the back and the sides only
    posts = [(-2.0, -1.15), (2.0, -1.15), (-2.0, 1.15), (2.0, 1.15)]
    for i, (x, y) in enumerate(posts):
        P.append(cyl(f'post{i}', (x, y, 0), (x, y, 1.15), 0.06, post))
        P.append(box(f'pad{i}', (x, y, 0.95), (0.16, 0.16, 0.28), '#ffd23c', bevel=0.03))
    for h in (0.42, 0.72, 1.0):
        P.append(cyl(f'rope_b{h}', (-2.0, -1.15, h), (2.0, -1.15, h), 0.022, rope, verts=6))
        for x in (-2.0, 2.0):
            P.append(cyl(f'rope_s{x}{h}', (x, -1.15, h), (x, 1.15, h), 0.022, rope, verts=6))


def bales(P, spots, col='#e8c25a'):
    for i, (x, y, z, r) in enumerate(spots):
        P.append(box(f'bale{i}', (x, y, z + 0.2), (0.7, 0.45, 0.4), col, rot=(0, 0, r), bevel=0.05))
        for k in (-0.18, 0.18):
            P.append(box(f'twine{i}{k}', (x + k * math.cos(math.radians(r)), y + k * math.sin(math.radians(r)), z + 0.2), (0.03, 0.47, 0.42), shade(col, -0.35), rot=(0, 0, r)))


def bunting(P, a, b, n, colors, sag=0.25):
    a, b = Vector(a), Vector(b)
    for i in range(n):
        t = (i + 0.5) / n
        p = a.lerp(b, t); p.z -= math.sin(t * math.pi) * sag
        P.append(cone(f'flag{i}{a.x:.1f}', (p.x, p.y, p.z - 0.09), 0.09, 0.0, 0.2, colors[i % len(colors)], rot=(180, 0, 0), verts=3))
    P.append(cyl(f'string{a.x:.1f}{a.z:.1f}', a, b, 0.006, '#3a2a2a', verts=4))


def bleachers(P, z0=-3.0, col='#6a4a2a'):
    for r in range(3):
        P.append(box(f'bench{r}', (0, z0 - r * 0.45, 0.17 + r * 0.42), (12, 0.4, 0.12), col, bevel=0.02))
        P.append(box(f'riser{r}', (0, z0 - r * 0.45 - 0.15, (0.17 + r * 0.42) / 2), (12, 0.1, 0.17 + r * 0.42), shade(col, -0.25)))


def barn():
    P = []
    ring(P)
    P.append(box('ground', (0, -4, -0.29), (30, 18, 0.02), '#c9a35a'))
    # back wall with planks, beams and a big round window with the dawn sky
    P.append(box('wall', (0, -5.2, 2.4), (16, 0.2, 5.6), '#a8402c'))
    for i in range(-15, 16):
        P.append(box(f'plank{i}', (i * 0.5, -5.08, 2.4), (0.03, 0.05, 5.6), '#7a2a1c'))
    for z in (0.9, 3.9):
        P.append(box(f'beam{z}', (0, -5.0, z), (16, 0.12, 0.18), '#5a2216'))
    P.append(cyl('window', (0, -5.0, 3.4), (0, -4.98, 3.4), 0.9, '#ffcf7a', verts=24))
    P.append(cyl('sun', (0, -4.97, 3.2), (0, -4.96, 3.2), 0.4, '#fff3c0', verts=20))
    P.append(torus('window_frame', (0, -4.96, 3.4), 0.92, 0.07, '#f4ead8', rot=(90, 0, 0), major=24, minor=6))
    P.append(box('window_cross_h', (0, -4.95, 3.4), (1.8, 0.04, 0.07), '#f4ead8'))
    P.append(box('window_cross_v', (0, -4.95, 3.4), (0.07, 0.04, 1.8), '#f4ead8'))
    # banner
    P.append(box('banner', (0, -4.9, 2.2), (5.2, 0.04, 0.75), '#ffd23c', bevel=0.02))
    P.append(text_mesh('COPPA DELL\'ALBA', (0, -4.86, 2.2), 0.46, '#3a2a6a'))
    bunting(P, (-6, -4.8, 4.4), (0, -4.6, 4.0), 12, ['#ff5d8f', '#ffd23c', '#5ad1ff', '#57e0a8'])
    bunting(P, (0, -4.6, 4.0), (6, -4.8, 4.4), 12, ['#ffd23c', '#ff5d8f', '#57e0a8', '#5ad1ff'])
    bleachers(P)
    bales(P, [(-4.2, -1.8, -0.28, 10), (4.3, -1.6, -0.28, -12), (-4.6, -0.8, -0.28, 80), (4.0, -2.6, 0.12, 4), (-3.8, -2.4, 0.12, -6)])
    # lamps
    for x in (-3, 3):
        P.append(cyl(f'lampwire{x}', (x, -1.0, 4.2), (x, -1.0, 3.1), 0.01, '#222222', verts=4))
        P.append(cone(f'lamp{x}', (x, -1.0, 3.0), 0.25, 0.08, 0.22, '#2a2a2a', verts=12))
        P.append(sphere(f'bulb{x}', (x, -1.0, 2.88), (0.08, 0.08, 0.08), '#fff6c0'))
    return P


def square():
    P = []
    ring(P, mat_col='#e9c98a', edge='#6a4a7a', rope='#ffd23c', post='#2a1a3a')
    P.append(box('cobbles', (0, -4, -0.29), (30, 18, 0.02), '#8a7a8a'))
    for i in range(60):
        random.seed(i)
        P.append(box(f'cob{i}', (random.uniform(-7, 7), random.uniform(-6, 2.5), -0.27), (0.3, 0.22, 0.02), shade('#8a7a8a', random.uniform(-0.2, 0.15))))
    # houses with lit windows and tiled roofs
    cols = ['#e8a87c', '#f2d0a4', '#d98c6a', '#f4e1b8', '#c97b63', '#eac4a0']
    x = -8.0; i = 0
    while x < 8:
        w = 1.6 + (i % 3) * 0.4; h = 2.8 + (i * 37 % 5) * 0.4
        P.append(box(f'house{i}', (x + w / 2, -5.4, h / 2), (w, 1.0, h), cols[i % len(cols)]))
        P.append(box(f'roof{i}', (x + w / 2, -5.4, h + 0.18), (w + 0.2, 1.15, 0.36), '#9a3a2a', bevel=0.04))
        for wy in range(int(h // 1.1)):
            for wx in range(max(1, int(w // 0.8))):
                lit = (i + wx + wy) % 3 != 0
                P.append(box(f'win{i}{wx}{wy}', (x + 0.4 + wx * 0.75, -4.89, 0.8 + wy * 1.0), (0.32, 0.03, 0.45), '#ffd77a' if lit else '#3a3050'))
        x += w + 0.05; i += 1
    # fountain on the left, lantern strings
    P.append(cyl('fountain_b', (-4.6, -2.2, -0.28), (-4.6, -2.2, 0.15), 0.8, '#bfb6c8', verts=16))
    P.append(cyl('fountain_w', (-4.6, -2.2, 0.15), (-4.6, -2.2, 0.17), 0.7, '#6ac0e8', verts=16))
    P.append(cyl('fountain_c', (-4.6, -2.2, 0.15), (-4.6, -2.2, 0.9), 0.1, '#bfb6c8', verts=8))
    P.append(sphere('fountain_top', (-4.6, -2.2, 0.95), (0.25, 0.25, 0.12), '#bfb6c8'))
    for k in range(3):
        a, b = (-6 + k * 4, -3.5, 3.6), (-2 + k * 4, -3.5, 3.6)
        for j in range(5):
            t = (j + 0.5) / 5; p = Vector(a).lerp(Vector(b), t); p.z -= math.sin(t * math.pi) * 0.35
            P.append(sphere(f'lantern{k}{j}', (p.x, p.y, p.z - 0.12), (0.1, 0.1, 0.14), ['#ff7a59', '#ffd23c', '#ff5d8f'][j % 3]))
        P.append(cyl(f'lstring{k}', a, b, 0.006, '#222222', verts=4))
    P.append(box('banner', (0, -4.8, 3.2), (4.6, 0.04, 0.6), '#3a2a6a', bevel=0.02))
    P.append(text_mesh('SEMIFINALE', (0, -4.76, 3.2), 0.4, '#ffd23c'))
    bleachers(P, z0=-3.2, col='#4a3a5a')
    return P


def hill():
    P = []
    ring(P, mat_col='#f7e3a0', edge='#8a5a2a', rope='#e0102a', post='#ffd23c')
    P.append(cyl('hilltop', (0, -2, -0.5), (0, -2, -0.28), 9, '#7ac06a', verts=24))
    for i in range(40):
        random.seed(100 + i)
        a = random.uniform(0, math.tau); r = random.uniform(3.2, 8)
        x, y = math.cos(a) * r, math.sin(a) * r - 2
        if y > 1.0:
            continue
        P.append(sphere(f'tuft{i}', (x, y, -0.25), (0.25, 0.25, 0.12), shade('#7ac06a', random.uniform(-0.25, 0.1))))
    # distant hills and the rising sun
    for i, (x, r, c) in enumerate([(-7, 5, '#a8d08a'), (0, 6, '#b9dba0'), (7, 5.5, '#a8d08a')]):
        P.append(sphere(f'farhill{i}', (x, -14, -2.5), (r, 2.5, r * 0.6), c))
    P.append(cyl('sun', (2.5, -16, 1.8), (2.5, -15.9, 1.8), 2.2, '#ffe28a', verts=32))
    P.append(cyl('sun_core', (2.5, -15.8, 1.8), (2.5, -15.75, 1.8), 1.6, '#fff4c8', verts=32))
    # windmill on the left
    P.append(cyl('mill', (-5.2, -4.2, -0.3), (-5.2, -4.2, 3.0), 0.75, '#f4ead8', verts=10, r2=0.5))
    P.append(cone('mill_roof', (-5.2, -4.2, 3.35), 0.65, 0.0, 0.8, '#9a3a2a', verts=10))
    for k in range(4):
        a = k * 90 + 20
        P.append(box(f'sail{k}', (-5.2 + math.cos(math.radians(a)) * 0.8, -3.55, 2.7 + math.sin(math.radians(a)) * 0.8), (1.5, 0.03, 0.3), '#c8b090', rot=(0, -a, 0)))
    # flag poles and the champion's podium
    for x in (-3.2, 3.2):
        P.append(cyl(f'pole{x}', (x, -2.6, -0.3), (x, -2.6, 3.2), 0.04, '#dddddd', verts=6))
        P.append(box(f'pennant{x}', (x + 0.4, -2.6, 2.9), (0.75, 0.02, 0.45), '#e0102a' if x < 0 else '#ffd23c'))
    P.append(box('podium', (4.6, -2.4, 0.0), (1.2, 0.8, 0.6), '#ffd23c', bevel=0.05))
    P.append(text_mesh('1', (4.6, -2.0, 0.05), 0.45, '#3a2a6a'))
    P.append(box('banner', (0, -4.4, 2.6), (4.2, 0.04, 0.6), '#e0102a', bevel=0.02))
    P.append(text_mesh('FINALE', (0, -4.36, 2.6), 0.42, '#fff4c8'))
    bunting(P, (-3.2, -2.6, 3.0), (3.2, -2.6, 3.0), 16, ['#e0102a', '#ffd23c', '#ffffff'], sag=0.5)
    return P


def main():
    for name, fn in (('barn', barn), ('square', square), ('hill', hill)):
        reset()
        P = fn()
        mesh = join(P, f'arena_{name}')
        print('arena', name, 'tris', tris(mesh))
        export_glb(os.path.join(MODELS, f'a_{name}.glb'), [mesh], animations=False)


if __name__ == '__main__':
    main()

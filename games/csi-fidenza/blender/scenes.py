"""Voci di Nebbia — scene esplorabili.

Uso: blender -b --factory-startup -P blender/scenes.py -- <cartella di uscita> [scena ...]

Ogni scena contiene:
  - la geometria (low-poly, colori piatti, niente texture);
  - empty `spot_<id>`: punti d'interesse del sopralluogo;
  - empty `npc_<id>`: dove stanno le persone (la rotazione Z indica lo sguardo);
  - empty `cam_main` e `look_main`: inquadratura iniziale.
Luoghi e attività sono inventati; gli edifici sono generici della Bassa.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from lib import reset, mat, hexc, Part, empty, export_glb  # noqa: E402

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else os.path.join(os.path.dirname(__file__), '..', 'assets', 'models')

PAL = {
    'brick': '#9a4e36', 'brick2': '#a85d40', 'plaster': '#d9b77e', 'plaster2': '#c99a6a', 'pink': '#d8a08a',
    'roof': '#8a3b2a', 'stone': '#b8ad9a', 'concrete': '#9c9a94', 'wood': '#6e4a2e', 'wood2': '#8a6440',
    'clay': '#a88a55', 'mud': '#6e5a3a', 'grass': '#6f7a45', 'field': '#7c6f48', 'asphalt': '#4a4b4e',
    'poplar': '#5d6b3a', 'leaf_autumn': '#b98a3a', 'steel': '#c9ccd0', 'glass': '#3a4a55', 'white': '#efede6',
    'hay': '#c9a95a', 'dark': '#2a2624', 'green_door': '#3f5a45', 'lamp': '#ffd890',
}


def M(key, rough=0.9, **kw):
    return mat(key, hexc(PAL.get(key, key)), rough, **kw)


def ground(p, size, key, z=0.0, loc=(0, 0)):
    p.box(M(key), loc=(loc[0], loc[1], z - 0.05), scale=(size[0] / 2, size[1] / 2, 0.05))


def building(name, loc, size, wall='plaster', roof='roof', door=None, windows=(), roof_h=1.6, rot=0.0, door_col='green_door', shutters=True):
    """Casa/annesso: scatola, tetto a due falde, porta e finestre sul lato -Y."""
    x0, y0 = loc
    w, d, h = size
    p = Part()
    p.box(M(wall), loc=(0, 0, h / 2), scale=(w / 2, d / 2, h / 2))
    # tetto: prisma triangolare lungo X
    hw = d / 2 + 0.35
    pts = [(-hw, 0), (hw, 0), (0, roof_h)]
    rp = Part()
    lo = [rp.bm.verts.new((-w / 2 - 0.3, y, z + h)) for y, z in pts]
    hi = [rp.bm.verts.new((w / 2 + 0.3, y, z + h)) for y, z in pts]
    rp.bm.faces.new(list(reversed(lo)))
    rp.bm.faces.new(hi)
    for i in range(3):
        rp.bm.faces.new((lo[i], lo[(i + 1) % 3], hi[(i + 1) % 3], hi[i]))
    for f in rp.bm.faces:
        f.material_index = 0
    rp.mats.append(M(roof, 0.95))
    # gronda
    p.box(M('dark'), loc=(0, -d / 2 - 0.3, h + 0.02), scale=(w / 2 + 0.3, 0.06, 0.06))
    if door:
        dx, dw, dh = door
        p.box(M(door_col, 0.7), loc=(dx, -d / 2 - 0.02, dh / 2), scale=(dw / 2, 0.05, dh / 2))
        p.box(M('stone'), loc=(dx, -d / 2 - 0.15, 0.06), scale=(dw / 2 + 0.3, 0.2, 0.06))
    for wx, wz, ww, wh in windows:
        p.box(M('glass', 0.2), loc=(wx, -d / 2 - 0.02, wz), scale=(ww / 2, 0.04, wh / 2))
        p.box(M('stone'), loc=(wx, -d / 2 - 0.06, wz - wh / 2 - 0.05), scale=(ww / 2 + 0.08, 0.08, 0.04))
        if shutters:
            for sx in (-1, 1):
                p.box(M('green_door', 0.8), loc=(wx + sx * (ww / 2 + ww / 4 + 0.02), -d / 2 - 0.05, wz), scale=(ww / 4, 0.03, wh / 2))
    o = p.object(name, origin=(0, 0, 0))
    r = rp.object(name + '_roof', origin=(0, 0, 0))
    r.parent = o
    o.location = (x0, y0, 0)
    o.rotation_euler = (0, 0, rot)
    return o


def poplar(p, x, y, h=9, col='poplar'):
    p.cyl(M('wood'), loc=(x, y, h * 0.15), r1=0.18, r2=0.12, depth=h * 0.3, seg=6)
    p.sphere(M(col), loc=(x, y, h * 0.6), scale=(0.9, 0.9, h * 0.42), seg=8, rings=6, smooth=False)


def tree(p, x, y, s=1.0, col='poplar'):
    p.cyl(M('wood'), loc=(x, y, 1.2 * s), r1=0.22 * s, r2=0.15 * s, depth=2.4 * s, seg=6)
    for k in range(3):
        a = k * 2.1
        p.sphere(M(col), loc=(x + math.cos(a) * 0.7 * s, y + math.sin(a) * 0.7 * s, 3.2 * s + k * 0.3), scale=(1.4 * s, 1.4 * s, 1.2 * s), seg=8, rings=6, smooth=False)


def lamp(p, x, y, h=4.0):
    p.cyl(M('dark', 0.5), loc=(x, y, h / 2), r1=0.06, r2=0.05, depth=h, seg=6)
    p.box(M('dark', 0.5), loc=(x, y - 0.35, h), scale=(0.04, 0.4, 0.04))
    p.sphere(mat('lampglow', hexc(PAL['lamp']), 0.3, emit=hexc(PAL['lamp'])), loc=(x, y - 0.7, h - 0.12), scale=(0.14, 0.14, 0.1), seg=8, rings=5)


def pickup(name, loc, rot, body='#7d8a8f'):
    p = Part()
    bm = mat('pickup_' + name, hexc(body), 0.45, 0.2)
    p.box(bm, loc=(0, 0.2, 0.75), scale=(0.95, 2.6, 0.35), bevel=0.08)
    p.box(bm, loc=(0, 0.9, 1.4), scale=(0.9, 1.0, 0.4), bevel=0.12)
    p.box(M('glass', 0.15), loc=(0, -0.13, 1.45), scale=(0.82, 0.03, 0.3))
    p.box(M('dark'), loc=(0, -1.25, 1.15), scale=(0.9, 1.15, 0.04))  # pianale del cassone
    for sx in (-1, 1):
        p.box(bm, loc=(0.92 * sx, -1.25, 1.3), scale=(0.04, 1.15, 0.18))
    p.box(bm, loc=(0, -2.38, 1.3), scale=(0.92, 0.04, 0.18))
    for sx in (-1, 1):
        for sy in (-1.6, 1.4):
            p.cyl(M('dark', 0.7), loc=(0.9 * sx, sy, 0.42), r1=0.42, r2=0.42, depth=0.32, rot=(0, math.pi / 2, 0), seg=14)
            p.cyl(M('steel', 0.3, metal=0.6), loc=(1.05 * sx, sy, 0.42), r1=0.2, r2=0.2, depth=0.04, rot=(0, math.pi / 2, 0), seg=10)
    p.box(mat('headl', hexc('#fff4d0'), 0.2, emit=hexc('#fff4d0')), loc=(0.6, 2.81, 0.85), scale=(0.18, 0.02, 0.08))
    p.box(mat('headl', hexc('#fff4d0')), loc=(-0.6, 2.81, 0.85), scale=(0.18, 0.02, 0.08))
    p.box(mat('bedlight', hexc('#ffffff'), 0.2, emit=hexc('#ffffff')), loc=(0, -0.3, 1.82), scale=(0.12, 0.04, 0.03))
    o = p.object(name, origin=(0, 0, 0))
    o.location = (*loc, 0)
    o.rotation_euler = (0, 0, rot)
    return o


def tractor(name, loc, rot):
    p = Part()
    red = mat('tractor_body', hexc('#b23a2a'), 0.5)
    p.box(red, loc=(0, 0.6, 1.1), scale=(0.55, 1.2, 0.45), bevel=0.06)
    p.box(M('glass', 0.15), loc=(0, -0.4, 2.0), scale=(0.75, 0.7, 0.75))
    p.box(red, loc=(0, -0.4, 2.8), scale=(0.85, 0.8, 0.06))
    for sx in (-1, 1):
        p.cyl(M('dark', 0.8), loc=(0.95 * sx, -0.6, 0.85), r1=0.85, r2=0.85, depth=0.5, rot=(0, math.pi / 2, 0), seg=16)
        p.cyl(M('dark', 0.8), loc=(0.8 * sx, 1.5, 0.5), r1=0.5, r2=0.5, depth=0.35, rot=(0, math.pi / 2, 0), seg=12)
    o = p.object(name, origin=(0, 0, 0))
    o.location = (*loc, 0)
    o.rotation_euler = (0, 0, rot)
    return o


def spot(sid, loc, look=None):
    e = empty('spot_' + sid, loc)
    return e


def npc(pid, loc, face_deg=0):
    e = empty('npc_' + pid, (loc[0], loc[1], 0))
    e.rotation_euler = (0, 0, math.radians(face_deg))
    return e


def cam(loc, look):
    empty('cam_main', loc)
    empty('look_main', look)


# ---------------------------------------------------------------------------
def scene_latteria():
    rnd = random.Random(7)
    g = Part()
    ground(g, (140, 140), 'field')
    ground(g, (34, 24), 'clay', z=0.02, loc=(0, 1))
    # strada sterrata verso la provinciale
    g.box(M('mud'), loc=(0, -24, 0.01), scale=(2.2, 14, 0.02))
    # solchi di pneumatico davanti alla piazzola
    for sx in (-0.85, 0.85):
        g.box(M('mud', 0.6), loc=(-2.4 + sx, -1.2, 0.035), scale=(0.16, 3.2, 0.012), rot=(0, 0, 0.25))
    # pozzanghere
    for x, y, s in ((4, -6, 1.3), (-8, -5, 0.9), (7, 1, 0.7)):
        g.cyl(mat('puddle', hexc('#5a6a70'), 0.05), loc=(x, y, 0.03), r1=s, r2=s, depth=0.01, seg=12, scale=(1.4, 1, 1))
    # filari e campi arati
    for k in range(10):
        g.box(M('mud', 0.95), loc=(-40 + k * 3.4, 34, 0.02), scale=(0.5, 18, 0.03))
    g.object('ground')

    building('magazzino', (-8, 7), (9, 6, 4.6), wall='brick', door=(1.2, 1.6, 2.6), windows=((-2.6, 3.4, 0.6, 0.5),), roof_h=1.4, shutters=False)
    k = Part()
    k.box(M('dark', 0.4), loc=(-5.95, 3.93, 1.45), scale=(0.14, 0.04, 0.2))
    k.box(mat('keypad_led', hexc('#9fe3a0'), 0.2, emit=hexc('#9fe3a0')), loc=(-5.95, 3.88, 1.58), scale=(0.08, 0.02, 0.03))
    k.object('keypad')
    building('caseificio', (5, 8), (10, 7, 5.2), wall='plaster', door=(-2.5, 1.8, 2.6), windows=((1.0, 2.4, 1.2, 1.1), (3.6, 2.4, 1.2, 1.1), (1.0, 4.2, 0.8, 0.6)), roof_h=1.8)
    # camino
    c = Part()
    c.box(M('brick2'), loc=(8, 9, 7.6), scale=(0.4, 0.4, 1.4))
    c.cyl(M('steel', 0.4, metal=0.5), loc=(11.2, 5.2, 1.8), r1=1.1, r2=1.1, depth=3.6, seg=14)  # silo del latte
    c.object('camino')
    building('spaccio', (-13, -2), (5, 4, 3.2), wall='pink', door=(0.6, 1.2, 2.2), windows=((-1.2, 1.6, 1.4, 1.0),), roof_h=1.0, rot=math.radians(90))
    # piazzola di carico
    d = Part()
    d.box(M('concrete'), loc=(-2.5, 3.3, 0.55), scale=(2.4, 1.4, 0.55))
    for i in range(3):
        d.box(M('concrete'), loc=(-4.6, 2.2 + i * 0.25, 0.15 + i * 0.18), scale=(0.4, 0.13, 0.1))
    d.object('piazzola')
    # stalla con fienile e scala esterna
    s = Part()
    s.box(M('brick'), loc=(13, -3, 2.2), scale=(4.5, 3.5, 2.2))
    s.box(M('wood2'), loc=(13, -3, 5.0), scale=(4.6, 3.6, 0.6))
    for i in range(6):
        s.box(M('wood'), loc=(8.2, -4.8 + i * 0.35, 0.25 + i * 0.5), scale=(0.5, 0.18, 0.06))
    s.box(M('wood'), loc=(8.2, -2.4, 3.0), scale=(0.6, 0.6, 0.08))
    s.box(M('green_door'), loc=(8.55, -2.4, 3.9), scale=(0.05, 0.45, 0.85))
    for i in range(4):
        s.box(M('hay', 1.0), loc=(10 + i * 1.2, -7.2, 0.45), scale=(0.55, 0.45, 0.45))
    s.box(M('hay', 1.0), loc=(10.6, -7.2, 1.35), scale=(0.55, 0.45, 0.45))
    # stivali di Michele vicino alla scala
    for sx in (-0.1, 0.1):
        s.box(mat('boots', hexc('#2f5a35'), 0.5), loc=(8.9 + sx, -5.4, 0.2), scale=(0.07, 0.13, 0.2), bevel=0.03)
    s.object('stalla')
    rf = Part()
    rf.poly(M('roof'), [(8.0, -7.0), (18.0, -7.0), (18.0, 1.0), (8.0, 1.0)], 5.6, 5.8)
    rf.object('stalla_roof')
    pickup('pickup', (-6.0, -4.5), math.radians(-70), body='#7d8a8f')
    tractor('trattore', (14.5, 3.5), math.radians(200))
    # alberi, recinto, lampioni
    t = Part()
    for i in range(14):
        poplar(t, -30 + i * 4.6, 22 + rnd.uniform(-0.6, 0.6), h=rnd.uniform(9, 12))
    for i in range(7):
        poplar(t, 26 + rnd.uniform(-0.5, 0.5), -18 + i * 5, h=rnd.uniform(8, 11))
    for x, y in ((-20, 8), (-22, -10), (20, -14)):
        tree(t, x, y, 1.2, col='leaf_autumn')
    for i in range(18):
        t.box(M('wood'), loc=(-17 + i * 2.0, -11.5, 0.5), scale=(0.06, 0.06, 0.5))
    t.box(M('wood'), loc=(0, -11.5, 0.8), scale=(18, 0.04, 0.04))
    lamp(t, -2, -8.5)
    lamp(t, 7, -1)
    t.object('alberi')

    spot('door', (-6.6, 3.6, 1.3))
    spot('yard', (-2.4, -1.2, 0.2))
    spot('store', (-9.5, 4.0, 1.6))
    spot('stable', (8.8, -5.2, 0.6))
    spot('dairy', (2.5, 4.4, 1.3))
    spot('pickup', (-6.0, -4.5, 1.5))
    npc('ernesto', (1.2, 3.2), 200)
    npc('gino', (3.8, 4.0), 180)
    npc('michele', (9.6, -4.0), 250)
    npc('loris', (-9.5, -2.5), 120)
    npc('corrado', (-1.0, -6.5), 170)
    npc('agnese', (-2.0, -6.1), 160)
    npc('tecla', (0.2, -6.9), 190)
    npc('zelinda', (-11.0, 0.5), 150)
    cam((0, -24, 12), (0, 1, 0))


SCENES = {'latteria': scene_latteria}


def main():
    os.makedirs(OUT, exist_ok=True)
    args = sys.argv[sys.argv.index('--') + 2:] if '--' in sys.argv else []
    for name in (args or list(SCENES)):
        reset()
        SCENES[name]()
        path = os.path.abspath(os.path.join(OUT, f'scene_{name}.glb'))
        export_glb(path)
        print('wrote', path, os.path.getsize(path))


main()

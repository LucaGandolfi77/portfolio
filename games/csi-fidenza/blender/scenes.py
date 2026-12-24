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


def snowy(p, x, y, w, d, z):
    """Cappello di neve su un tetto piatto o una tettoia."""
    p.box(M('white', 0.95), loc=(x, y, z), scale=(w, d, 0.08))


def xmas_string(p, x0, x1, y, z, n=14, sag=0.35):
    """Filo di lucine tra due punti, leggermente imbarcato."""
    cols = ('#ffd890', '#ffb36b', '#fff1c4')
    for i in range(n + 1):
        t = i / n
        x = x0 + (x1 - x0) * t
        zz = z - sag * 4 * t * (1 - t)
        c = cols[i % 3]
        p.sphere(mat('lampglow_xmas' + str(i % 3), hexc(c), 0.3, emit=hexc(c)), loc=(x, y, zz), scale=(0.07, 0.07, 0.07), seg=6, rings=4)


def arcade_row(name, x0, y0, length, depth=4.0, floors_h=7.5, wall='plaster', bays=6, rot=0.0):
    """Palazzo con portico al piano terra: pilastri ad arco sul lato -Y."""
    p = Part()
    bay = length / bays
    # piano superiore
    p.box(M(wall), loc=(0, 0, 3.6 + (floors_h - 3.6) / 2), scale=(length / 2, depth / 2, (floors_h - 3.6) / 2))
    # muro di fondo del portico
    p.box(M(wall), loc=(0, depth / 2 - 0.3, 1.8), scale=(length / 2, 0.3, 1.8))
    # pilastri e archi (archi resi con un architrave e due mensole)
    for i in range(bays + 1):
        x = -length / 2 + i * bay
        p.box(M('brick2'), loc=(x, -depth / 2 + 0.3, 1.6), scale=(0.32, 0.32, 1.6))
    for i in range(bays):
        x = -length / 2 + (i + 0.5) * bay
        p.box(M(wall), loc=(x, -depth / 2 + 0.3, 3.45), scale=(bay / 2, 0.34, 0.25))
        for sx in (-1, 1):
            p.box(M(wall), loc=(x + sx * (bay / 2 - 0.55), -depth / 2 + 0.3, 3.05), scale=(0.3, 0.33, 0.2), rot=(0, sx * 0.6, 0))
        # finestre del primo piano
        p.box(M('glass', 0.2), loc=(x, -depth / 2 - 0.02, 5.3), scale=(0.45, 0.04, 0.75))
        for sx in (-1, 1):
            p.box(M('green_door', 0.8), loc=(x + sx * 0.72, -depth / 2 - 0.05, 5.3), scale=(0.24, 0.03, 0.75))
    # pavimento del portico
    p.box(M('stone'), loc=(0, 0, 0.03), scale=(length / 2, depth / 2, 0.03))
    # cornicione e tetto
    p.box(M('dark'), loc=(0, -depth / 2 - 0.2, floors_h + 0.05), scale=(length / 2 + 0.2, 0.2, 0.08))
    o = p.object(name, origin=(0, 0, 0))
    r = Part()
    r.poly(M('roof'), [(-length / 2 - 0.2, -depth / 2 - 0.3), (length / 2 + 0.2, -depth / 2 - 0.3), (length / 2 + 0.2, depth / 2), (-length / 2 - 0.2, depth / 2)], floors_h, floors_h + 0.5)
    snowy(r, 0, 0, length / 2 + 0.2, depth / 2 + 0.1, floors_h + 0.58)
    ro = r.object(name + '_roof', origin=(0, 0, 0))
    ro.parent = o
    o.location = (x0, y0, 0)
    o.rotation_euler = (0, 0, rot)
    return o


def church_backdrop(name, loc):
    """Facciata romanica generica, lontana, solo sfondo (nessuna scena avviene lì)."""
    p = Part()
    st = M('#d8c9ae', 0.9)
    p.box(st, loc=(0, 0, 6), scale=(7, 1.2, 6))
    # timpano
    p.poly(st, [(-7, -1.2), (7, -1.2), (7, 1.2), (-7, 1.2)], 12, 12.05)
    tp = Part()
    lo = [tp.bm.verts.new((x, -1.21, z)) for x, z in ((-7, 12), (7, 12), (0, 15))]
    hi = [tp.bm.verts.new((x, 1.2, z)) for x, z in ((-7, 12), (7, 12), (0, 15))]
    tp.bm.faces.new(list(reversed(lo)))
    tp.bm.faces.new(hi)
    for i in range(3):
        tp.bm.faces.new((lo[i], lo[(i + 1) % 3], hi[(i + 1) % 3], hi[i]))
    for f in tp.bm.faces:
        f.material_index = 0
    tp.mats.append(st)
    # tre portali e un rosone
    for x, w in ((-4.2, 0.9), (0, 1.4), (4.2, 0.9)):
        p.box(M('dark'), loc=(x, -1.22, w * 1.6), scale=(w, 0.05, w * 1.6))
        p.cyl(M('dark'), loc=(x, -1.22, w * 3.2), r1=w, r2=w, depth=0.1, rot=(math.pi / 2, 0, 0), seg=12)
    p.cyl(M('#6a5a48'), loc=(0, -1.23, 9.4), r1=1.3, r2=1.3, depth=0.1, rot=(math.pi / 2, 0, 0), seg=16)
    # due torri basse
    for sx in (-1, 1):
        p.box(st, loc=(sx * 8.6, 0, 8), scale=(1.6, 1.6, 8))
        p.box(M('dark'), loc=(sx * 8.6, -1.62, 13.5), scale=(0.5, 0.04, 0.9))
        snowy(p, sx * 8.6, 0, 1.7, 1.7, 16.1)
    snowy(p, 0, 0, 7.2, 1.3, 12.1)
    o = p.object(name, origin=(0, 0, 0))
    t = tp.object(name + '_gable', origin=(0, 0, 0))
    t.parent = o
    o.location = loc
    return o


def scene_piazza():
    rnd = random.Random(11)
    g = Part()
    ground(g, (120, 120), 'white')
    ground(g, (36, 40), '#b9b4aa', z=0.02, loc=(0, 4))  # selciato spazzato a metà
    # chiazze di neve sul selciato
    for _ in range(26):
        g.cyl(M('white', 0.95), loc=(rnd.uniform(-16, 16), rnd.uniform(-14, 22), 0.045), r1=rnd.uniform(0.6, 1.8), r2=rnd.uniform(0.6, 1.8), depth=0.02, seg=10, scale=(1.5, 1, 1))
    g.object('ground')

    arcade_row('portici_ovest', -12, 6, 26, wall='plaster', bays=7, rot=math.radians(-90))
    arcade_row('portici_est', 12, 6, 26, wall='plaster2', bays=7, rot=math.radians(90))
    arcade_row('sede', 0, -9, 18, wall='pink', bays=5, rot=math.radians(180))
    church_backdrop('facciata', (0, 34, 0))

    # dettagli della sede delle Violette (lato sud, sotto il portico)
    d = Part()
    d.box(M('green_door', 0.7), loc=(-4.0, -7.3, 1.3), scale=(0.7, 0.06, 1.3))  # portoncino
    d.box(M('#7a2f3a', 0.6), loc=(-5.2, -7.3, 1.3), scale=(0.22, 0.06, 0.3))  # cassetta della posta
    # finestra rotta del primo piano: vetro mancante e schegge
    d.box(M('dark'), loc=(-1.4, -6.97, 5.3), scale=(0.45, 0.05, 0.75))
    for _ in range(18):
        d.box(M('#cfe0e6', 0.1), loc=(-1.4 + rnd.uniform(-1.5, 1.5), -5.8 + rnd.uniform(-1.2, 1.4), 0.07), scale=(0.06, 0.04, 0.01), rot=(0, 0, rnd.uniform(0, 3)))
    # impronte nella neve davanti al portoncino
    for i in range(7):
        d.box(M('#8f8c86', 0.9), loc=(-4.0 + (i % 2) * 0.25, -5.6 + i * 0.55, 0.05), scale=(0.09, 0.15, 0.01))
    d.object('dettagli_sede')

    # banco di Natale e laboratorio di Gemma (portici est)
    b = Part()
    b.box(M('wood2'), loc=(9.4, 2, 0.5), scale=(0.6, 2.2, 0.5))
    b.box(M('#a3242c', 0.8), loc=(9.4, 2, 2.4), scale=(0.9, 2.5, 0.06))
    for sy in (-2.2, 2.2):
        b.cyl(M('wood'), loc=(8.7, 2 + sy, 1.2), r1=0.05, r2=0.05, depth=2.4, seg=6)
    for i in range(5):
        b.cyl(M('#c98a3a', 0.7), loc=(9.3, 0.4 + i * 0.8, 1.12), r1=0.22, r2=0.18, depth=0.28, seg=10)  # panettoni
    b.box(mat('lampglow_oven', hexc('#ffb36b'), 0.3, emit=hexc('#ffb36b')), loc=(10.2, 6.8, 1.0), scale=(0.04, 0.6, 0.4))  # vetrina del forno
    snowy(b, 9.4, 2, 0.9, 2.5, 2.5)
    b.object('banco')

    # lucine di Natale e lampioni
    t = Part()
    for y in (-2, 6, 14):
        xmas_string(t, -10, 10, y, 7.6)
    lamp(t, -6, 14, 4.2)
    lamp(t, 6, 14, 4.2)
    # abete in piazza
    t.cyl(M('wood'), loc=(0, 18, 0.6), r1=0.25, r2=0.2, depth=1.2, seg=6)
    for k in range(4):
        t.cyl(M('#2f4a30'), loc=(0, 18, 1.4 + k * 1.3), r1=2.2 - k * 0.5, r2=0.2, depth=1.8, seg=10, smooth=False)
    for k in range(12):
        a = k * 0.9
        t.sphere(mat('lampglow_xmas0', hexc('#ffd890'), 0.3, emit=hexc('#ffd890')), loc=(math.cos(a) * (1.8 - k * 0.12), 18 + math.sin(a) * (1.8 - k * 0.12), 1.6 + k * 0.38), scale=(0.08, 0.08, 0.08), seg=6, rings=4)
    t.object('arredo')

    spot('mailbox', (-5.2, -7.0, 1.4))
    spot('stair', (-4.0, -5.2, 0.3))
    spot('arcade', (-1.4, -5.4, 0.3))
    spot('window', (-1.4, -6.6, 5.3))
    spot('office', (2.6, -7.0, 5.0))
    spot('stall', (9.0, 4.0, 1.2))
    npc('rita', (-2.6, -4.0), 190)
    npc('arturo', (1.4, -4.4), 165)
    npc('ottavia', (-0.4, -3.6), 180)
    npc('gemma', (8.2, 5.0), 250)
    npc('zelinda', (-9.4, 10.0), 110)
    npc('corrado', (-3.4, 1.0), 200)
    npc('agnese', (-1.8, 1.4), 185)
    npc('tecla', (-0.4, 1.0), 170)
    cam((2, 20, 11), (0, -4, 1.5))


def scene_corte():
    rnd = random.Random(23)
    g = Part()
    ground(g, (150, 150), '#8a8a4a')
    ground(g, (30, 26), '#b59c68', z=0.02, loc=(0, 0))  # aia battuta
    # campi di soia a strisce
    for k in range(16):
        g.box(M('#5f7a3a', 0.95), loc=(-38 + k * 4.2, 32, 0.05), scale=(1.2, 16, 0.06))
    # carraia verso il cortile di Fausto
    g.box(M('#a8925e'), loc=(16, -6, 0.03), scale=(14, 1.4, 0.02))
    for sx in (-0.5, 0.5):
        g.box(M('#8a744a'), loc=(16, -6 + sx, 0.045), scale=(14, 0.12, 0.01))
    # canale
    g.box(mat('water', hexc('#4f6a6a'), 0.05), loc=(-16, 0, 0.0), scale=(1.4, 40, 0.04))
    g.box(M('grass'), loc=(-14.2, 0, 0.12), scale=(0.5, 40, 0.12))
    g.object('ground')

    building('casa', (-4, 9), (10, 7, 6.2), wall='plaster', door=(1.0, 1.4, 2.4), windows=((-2.6, 2.0, 1.0, 1.1), (3.0, 2.0, 1.0, 1.1), (-2.6, 4.6, 0.9, 0.9), (0.6, 4.6, 0.9, 0.9), (3.0, 4.6, 0.9, 0.9)), roof_h=1.8)
    building('rimessa', (-10, -4), (5, 4, 3.2), wall='brick', door=(0, 2.2, 2.4), roof_h=0.9, rot=math.radians(90), shutters=False)
    # fienile bruciato: pilastri anneriti, travi a terra, cenere
    f = Part()
    burnt = M('#2b2420', 0.95)
    for x in (4, 8, 12):
        for y in (-1, 5):
            h = rnd.uniform(3.5, 6.0) if (x, y) != (12, 5) else 1.6
            f.box(M('brick') if h > 3 else burnt, loc=(x, y, h / 2), scale=(0.35, 0.35, h / 2))
    f.box(M('#3a332d', 1.0), loc=(8, 2, 0.06), scale=(4.4, 3.4, 0.06))
    for _ in range(9):
        f.box(burnt, loc=(rnd.uniform(4.5, 11.5), rnd.uniform(-0.5, 4.5), 0.18), scale=(rnd.uniform(0.8, 1.8), 0.1, 0.1), rot=(0, 0, rnd.uniform(0, 3)))
    # muro tagliafuoco e balle salve
    f.box(M('brick'), loc=(14.2, 2, 2), scale=(0.25, 3.2, 2))
    for i in range(4):
        for j in range(2):
            f.box(M('hay', 1.0), loc=(15.2, 0.4 + i * 1.0, 0.45 + j * 0.9), scale=(0.55, 0.45, 0.45))
    # segno a V sul retro, verso la carraia
    f.box(M('#1d1a18'), loc=(12.3, -1.0, 1.0), scale=(0.02, 0.6, 1.0))
    f.object('fienile')
    # cassetta della posta sul palo
    mb = Part()
    mb.cyl(M('wood'), loc=(-9, -12, 0.6), r1=0.05, r2=0.05, depth=1.2, seg=6)
    mb.box(M('#2f5a8a', 0.6), loc=(-9, -12, 1.25), scale=(0.22, 0.3, 0.16))
    mb.object('cassetta')
    # tanica arancione nella rimessa, quad e furgone di Fausto in lontananza
    v = Part()
    v.box(mat('jerrycan', hexc('#d9692a'), 0.6), loc=(-10.8, -3.4, 0.3), scale=(0.18, 0.12, 0.25))
    v.box(M('#e9e6df', 0.5), loc=(26, -2, 1.2), scale=(1.0, 2.4, 1.1), bevel=0.1)  # furgone
    v.box(M('glass', 0.15), loc=(26, 0.4, 1.6), scale=(0.9, 0.03, 0.35))
    for sx in (-1, 1):
        for sy in (-1.4, 1.4):
            v.cyl(M('dark', 0.7), loc=(26 + 0.95 * sx, -2 + sy, 0.35), r1=0.35, r2=0.35, depth=0.25, rot=(0, math.pi / 2, 0), seg=12)
    v.box(M('#c45a2a', 0.6), loc=(22.5, -4.2, 0.6), scale=(0.5, 0.9, 0.3), bevel=0.06)  # quad
    for sx in (-1, 1):
        for sy in (-0.6, 0.6):
            v.cyl(M('dark', 0.7), loc=(22.5 + 0.55 * sx, -4.2 + sy, 0.3), r1=0.3, r2=0.3, depth=0.25, rot=(0, math.pi / 2, 0), seg=10)
    v.object('mezzi')
    building('capannone', (28, 5), (12, 8, 5.0), wall='concrete', door=(0, 4.0, 3.8), roof_h=0.8, shutters=False)
    # involucri dei petardi sull'argine
    pk = Part()
    for _ in range(8):
        pk.cyl(M('#b8342a', 0.9), loc=(-13.6 + rnd.uniform(-0.4, 0.4), 6 + rnd.uniform(-1.5, 1.5), 0.27), r1=0.04, r2=0.04, depth=0.16, rot=(math.pi / 2, 0, rnd.uniform(0, 3)), seg=6)
    pk.object('petardi')
    # pioppi, gelsi, fototrappola
    t = Part()
    for i in range(12):
        poplar(t, -18 + rnd.uniform(-0.4, 0.4), -26 + i * 5, h=rnd.uniform(10, 13))
    for x, y in ((6, 16), (-12, 16), (18, 14)):
        tree(t, x, y, 1.3)
    t.cyl(M('wood'), loc=(-14.6, -2, 0.7), r1=0.06, r2=0.06, depth=1.4, seg=6)
    t.box(M('#4a5a3a', 0.6), loc=(-14.5, -2, 1.3), scale=(0.1, 0.08, 0.14))
    lamp(t, -2, 4.6, 3.6)
    t.object('alberi')

    spot('mailbox', (-9, -12, 1.5))
    spot('barn', (11.5, -0.6, 1.0))
    spot('stack', (15.2, 2.0, 1.4))
    spot('canal', (-13.6, 6.0, 0.6))
    spot('field', (17.0, -6.0, 0.3))
    spot('shed', (-10.8, -3.4, 0.8))
    spot('van', (26.0, -0.6, 2.0))
    npc('ettore', (2.0, 0.0), 160)
    npc('lidia', (-2.0, 3.6), 200)
    npc('tommaso', (-11.6, 2.0), 120)
    npc('fausto', (19.0, -4.0), 230)
    npc('corrado', (0.0, -8.0), 175)
    npc('agnese', (1.5, -7.6), 165)
    npc('tecla', (-1.4, -8.2), 190)
    cam((-2, -30, 13), (3, 1, 0))


def suv(name, loc, rot, body='#8d9296'):
    p = Part()
    bm = mat('suv_' + name, hexc(body), 0.35, 0.4)
    p.box(bm, loc=(0, 0, 0.85), scale=(1.0, 2.4, 0.45), bevel=0.12)
    p.box(bm, loc=(0, -0.3, 1.65), scale=(0.92, 1.7, 0.4), bevel=0.15)
    p.box(M('glass', 0.15), loc=(0, 1.42, 1.65), scale=(0.85, 0.03, 0.32))
    for sx in (-1, 1):
        for sy in (-1.5, 1.5):
            p.cyl(M('dark', 0.7), loc=(0.95 * sx, sy, 0.45), r1=0.45, r2=0.45, depth=0.32, rot=(0, math.pi / 2, 0), seg=14)
    p.box(mat('headl', hexc('#fff4d0'), 0.2, emit=hexc('#fff4d0')), loc=(0.62, 2.41, 1.0), scale=(0.2, 0.02, 0.08))
    p.box(mat('headl', hexc('#fff4d0')), loc=(-0.62, 2.41, 1.0), scale=(0.2, 0.02, 0.08))
    o = p.object(name, origin=(0, 0, 0))
    o.location = (*loc, 0)
    o.rotation_euler = (0, 0, rot)
    return o


def van(name, loc, rot, body='#e9e9e6'):
    p = Part()
    bm = mat('van_' + name, hexc(body), 0.5)
    p.box(bm, loc=(0, -0.4, 1.4), scale=(1.0, 2.6, 1.15), bevel=0.1)
    p.box(bm, loc=(0, 2.6, 0.95), scale=(0.95, 0.5, 0.65), bevel=0.15)
    p.box(M('glass', 0.15), loc=(0, 2.2, 1.95), scale=(0.9, 0.03, 0.35))
    for sx in (-1, 1):
        for sy in (-2.0, 2.2):
            p.cyl(M('dark', 0.7), loc=(0.95 * sx, sy, 0.38), r1=0.38, r2=0.38, depth=0.28, rot=(0, math.pi / 2, 0), seg=12)
    o = p.object(name, origin=(0, 0, 0))
    o.location = (*loc, 0)
    o.rotation_euler = (0, 0, rot)
    return o


def scene_emilia():
    rnd = random.Random(31)
    g = Part()
    ground(g, (160, 160), '#6a6f4a')
    # Via Emilia (asfalto, mezzeria) e laterale
    g.box(M('asphalt', 0.8), loc=(0, 0, 0.02), scale=(70, 4.2, 0.02))
    for i in range(24):
        g.box(M('white', 0.6), loc=(-66 + i * 6, 0, 0.045), scale=(1.4, 0.08, 0.01))
    g.box(M('#55565a', 0.85), loc=(0, -8.0, 0.02), scale=(70, 1.8, 0.02))  # laterale ciclabile
    g.box(M('grass'), loc=(0, -5.5, 0.04), scale=(70, 0.7, 0.04))
    # solchi sulla banchina dove l'auto si è fermata
    for sx in (-0.75, 0.75):
        g.box(M('mud', 0.6), loc=(4.5, -10.2 + sx, 0.05), scale=(2.4, 0.15, 0.01))
    for _ in range(10):
        g.box(M('#e8e3d6', 0.1), loc=(-1.0 + rnd.uniform(-0.8, 0.8), -10.3 + rnd.uniform(-0.5, 0.5), 0.06), scale=(0.05, 0.04, 0.01), rot=(0, 0, rnd.uniform(0, 3)))
    g.object('ground')

    # studio immobiliare (inventato) e piccolo distributore self-service sullo sfondo
    building('studio', (-10, 12), (12, 7, 6.0), wall='#d8d4c8', door=(-2.0, 1.6, 2.6), windows=((1.5, 1.8, 3.2, 1.6), (-4.0, 4.5, 1.0, 0.9), (0.0, 4.5, 1.0, 0.9), (4.0, 4.5, 1.0, 0.9)), roof_h=1.2, door_col='#22314f', shutters=False)
    sg = Part()
    sg.box(M('#22314f', 0.5), loc=(-10, 8.4, 3.4), scale=(3.2, 0.06, 0.35))  # insegna senza scritte
    sg.box(M('#efede6', 0.5), loc=(-10, 8.37, 3.4), scale=(2.8, 0.05, 0.08))
    sg.object('insegna')
    st = Part()
    st.box(M('steel', 0.5, metal=0.4), loc=(22, 12, 4.4), scale=(5, 3, 0.15))
    for sx in (-1, 1):
        st.box(M('white', 0.5), loc=(22 + sx * 4, 12, 2.2), scale=(0.2, 0.2, 2.2))
    st.box(M('#3a6a4a', 0.5), loc=(22, 12, 0.8), scale=(0.4, 0.3, 0.8))
    st.box(mat('lampglow_pump', hexc('#e8f4ff'), 0.3, emit=hexc('#e8f4ff')), loc=(22, 12, 4.25), scale=(4.6, 2.6, 0.02))
    st.object('distributore')
    building('casa_ivo', (-26, -14), (8, 6, 5.4), wall='plaster2', door=(0, 1.2, 2.3), windows=((-2.4, 1.8, 0.9, 1.0), (2.4, 1.8, 0.9, 1.0)), roof_h=1.5, rot=math.radians(180))

    # la bici di Ivo nell'erba
    b = Part()
    for sy in (-0.55, 0.55):
        b.torus(M('dark', 0.6), loc=(-1.4, -11.0 + sy, 0.36), R=0.34, r=0.03, rot=(0, math.pi / 2, 0.4), seg=16, ring=5)
    b.box(M('#9a2f2a', 0.5), loc=(-1.4, -11.0, 0.5), scale=(0.03, 0.5, 0.03), rot=(0.5, 0, 0.4))
    b.box(M('#9a2f2a', 0.5), loc=(-1.2, -11.4, 0.5), scale=(0.2, 0.03, 0.12), rot=(0, 0, 0.4))  # parafango piegato
    b.object('bici')
    suv('suv_nestore', (-14.5, 6.6), math.radians(90))
    van('furgone_dario', (10, 6.4), math.radians(-90))
    pickup('pickup_loris', (2, 7.0), math.radians(90), body='#3a4a3a')

    t = Part()
    for i in range(16):
        poplar(t, -60 + i * 8 + rnd.uniform(-1, 1), 22 + rnd.uniform(-0.6, 0.6), h=rnd.uniform(10, 13))
    for i in range(12):
        lamp(t, -55 + i * 10, 4.8, 6.0)
    for x in (-24, 30):
        tree(t, x, 18, 1.4, col='leaf_autumn')
    t.object('alberi')

    spot('verge', (3.0, -10.2, 0.4))
    spot('bike', (-1.4, -11.0, 0.8))
    spot('van', (10.0, 6.4, 2.2))
    spot('pickup', (2.0, 7.0, 1.8))
    spot('suv', (-14.5, 6.6, 1.9))
    spot('office', (-12.0, 8.4, 1.6))
    npc('ivo', (-3.0, -12.4), 30)
    npc('nestore', (-8.0, 7.4), 190)
    npc('dario', (8.0, 4.6), 200)
    npc('loris', (4.0, 5.6), 170)
    npc('corrado', (1.0, -13.4), 10)
    npc('agnese', (2.4, -13.0), 350)
    npc('tecla', (-0.4, -13.8), 20)
    cam((4, -27, 10), (0, -2, 0))


SCENES = {'latteria': scene_latteria, 'piazza': scene_piazza, 'corte': scene_corte, 'emilia': scene_emilia}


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

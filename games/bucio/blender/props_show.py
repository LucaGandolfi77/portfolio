# Builders for the "show" props: one animated landmark per setting plus the
# floating balloons, and the eight power-up gems (kit-powers.glb).
# Loaded by build_kit.py after props_new.py, so primitives, Prop, Rig, palette
# keys and @kit are already in scope. Every model keeps the frame, radius and
# footprint of its procedural twin in src/world/props-show.js.
import math
from mathutils import Vector

TAU = math.pi * 2


def star_poly(points=5, r_out=0.5, r_in=0.22, cy=0.0):
    poly = []
    for i in range(points * 2):
        a = TAU * i / (points * 2) - math.pi / 2
        r = r_out if i % 2 == 0 else r_in
        poly.append((math.cos(a) * r, cy + math.sin(a) * r))
    return poly


def gem_base(p, col='goldDark'):
    """Small pedestal under every floating power gem (y = 0..0.14)."""
    p.add(lathe([(0.0, 0.0), (0.4, 0.0), (0.46, 0.07), (0.3, 0.15), (0.0, 0.16)], 14), col)
    p.add(torus(0.42, 0.035, 18, 5), 'chrome', y=0.1)


# ============================================================== UNIVERSALI

@kit
def palloncino():
    p = Prop('palloncino', ground=False, ao=0.3)
    prof = [(0.0, 0.46), (0.15, 0.5), (0.3, 0.72), (0.36, 0.98), (0.33, 1.24), (0.2, 1.46), (0.0, 1.55)]
    p.add(lathe(prof, 16), stripes(8, 'coral', 'cream'))
    p.add(torus(0.355, 0.035, 18, 5), 'lemon', y=0.98)
    p.add(cone(0.09, 0.16, 8), 'coral', y=0.38, rx=math.pi)
    p.add(cyl(0.012, 0.012, 0.38, 4), 'bone', y=0.17)
    p.add(box(0.2, 0.15, 0.2), 'chocolate', bevel=0.02, y=0.06)
    return p


# ============================================================== PORTOMARINA

@kit
def ruota_panoramica():
    rig = Rig('ruota-panoramica')
    hy, R = 6.0, 4.4
    base = Prop('ruota-panoramica', ao=1.3)
    base.add(box(5.8, 0.3, 2.8), 'stoneDark', bevel=0.07, y=0.15)
    base.add(box(5.2, 0.16, 2.3), 'stone', bevel=0.04, y=0.36)
    for x, z, rz in ((-1.9, 0.8, 0.3), (-1.9, -0.8, -0.3), (1.9, 0.8, -0.3), (1.9, -0.8, 0.3)):
        base.add(box(0.3, 6.6, 0.3), 'terraDark', bevel=0.05, x=x, y=3.2, z=z, rz=rz)
    for z in (-0.8, 0.8):
        base.add(box(4.2, 0.24, 0.24), 'terra', bevel=0.04, y=3.4, z=z)
        base.add(box(2.4, 0.16, 0.16), 'terra', bevel=0.03, y=5.4, z=z * 0.5)
    # biglietteria
    base.add(box(1.3, 1.7, 1.3), 'terra', bevel=0.08, x=3.6, y=0.85, z=0.5)
    base.add(box(1.6, 0.2, 1.6), 'cream', bevel=0.04, x=3.6, y=1.8, z=0.5)
    base.add(box(0.8, 0.5, 0.08), 'glass', x=3.6, y=1.25, z=1.17)
    base.add(box(1.2, 0.14, 0.2), 'coral', bevel=0.03, x=3.6, y=2.05, z=0.9)
    rig.add(base)

    wheel = Prop('ruota-panoramica', ground=False, ao=0.9)
    wheel.add(torus(R, 0.14, 30, 6), 'cream', y=hy, rx=math.pi / 2)
    wheel.add(torus(R * 0.62, 0.09, 24, 5), 'lemon', y=hy, rx=math.pi / 2)
    for i in range(8):
        a = TAU * i / 8
        wheel.add(box(0.12, R * 2, 0.12), 'cream', bevel=0.02, y=hy, rz=a)
        # tiranti tra mozzo e cerchione interno
        wheel.add(box(0.07, R * 0.62, 0.07), 'goldDark', y=hy, rz=a + TAU / 16)
    cols = ('coral', 'lemon', 'mint', 'rose')
    for i in range(8):
        a = TAU * i / 8 - math.pi / 2
        cx, cy = math.cos(a) * R, hy + math.sin(a) * R
        wheel.add(cyl(0.06, 0.06, 0.7, 6), 'stoneDark', x=cx, y=cy - 0.35)
        col = cols[i % 4]
        wheel.add(box(1.0, 0.85, 0.9), col, bevel=0.1, seg=2, x=cx, y=cy - 0.95)
        wheel.add(box(1.08, 0.16, 0.98), 'cream', bevel=0.04, x=cx, y=cy - 0.47)
        wheel.add(box(0.56, 0.3, 0.06), 'glass', x=cx, y=cy - 0.85, z=0.46)
        wheel.add(box(0.56, 0.12, 0.07), 'white', x=cx, y=cy - 1.25, z=0.46)
        wheel.add(ico(0.08, 1), 'white', x=cx, y=cy - 1.42, z=0.0)
    wheel.add(cyl(0.55, 0.55, 0.95, 14), 'lemon', y=hy, rx=math.pi / 2)
    wheel.add(ico(0.34, 1), 'coral', y=hy, z=0.52)
    wheel.add(torus(0.58, 0.08, 20, 5), 'gold', y=hy, z=0.42, rx=math.pi / 2)
    rig.add(wheel, 'ruota', (0, hy, 0))
    return rig


# ============================================================= POLVERE ROSSA

@kit
def torre_vento():
    rig = Rig('torre-vento')
    top = 6.2
    hub = (0.0, top + 0.3, 1.02)
    base = Prop('torre-vento', ao=1.0)
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        base.add(box(0.18, top, 0.18), 'stoneDark', bevel=0.03, x=sx * 0.65, y=top / 2, z=sz * 0.65,
                 rz=-sx * 0.1, rx=sz * 0.1)
    for y, w in ((1.6, 1.6), (3.2, 1.5), (4.7, 1.15)):
        base.add(box(w, 0.14, 0.14), 'terra', bevel=0.03, y=y)
        base.add(box(0.14, 0.14, w), 'terra', bevel=0.03, y=y)
        base.add(box(w * 1.1, 0.1, 0.1), 'stoneDark', y=y + 0.45, rz=0.72)
        base.add(box(w * 1.1, 0.1, 0.1), 'stoneDark', y=y + 0.45, rz=-0.72)
    base.add(box(1.3, 0.2, 1.3), 'stoneDark', bevel=0.04, y=top)
    base.add(box(2.6, 0.5, 2.2), 'terraDark', bevel=0.06, y=0.25)
    base.add(box(2.2, 0.08, 1.8), 'sea', y=0.46)
    base.add(cyl(0.07, 0.07, 4.6, 6), 'stone', y=2.4, z=0.3)
    base.add(box(0.1, 0.1, 1.5), 'stoneDark', y=top + 0.3, z=-0.7)
    # timone
    base.add(box(0.08, 1.0, 1.3), 'coral', bevel=0.03, y=top + 0.3, z=-1.5)
    base.add(box(0.1, 0.2, 1.35), 'cream', y=top + 0.6, z=-1.5)
    base.add(box(0.14, 0.5, 0.14), 'terra', y=top + 0.3, z=-0.2)
    rig.add(base)

    fan = Prop('torre-vento', ground=False, ao=0.4)
    hx, hy, hz = hub
    fan.add(torus(1.62, 0.07, 24, 5), 'stoneDark', x=hx, y=hy, z=hz, rx=math.pi / 2)
    fan.add(torus(0.95, 0.045, 18, 4), 'terra', x=hx, y=hy, z=hz + 0.02, rx=math.pi / 2)
    for i in range(12):
        a = TAU * i / 12
        cx = hx + math.cos(a) * 1.22
        cy = hy + math.sin(a) * 1.22
        fan.add(box(0.42, 1.55, 0.06), 'cream' if i % 2 else 'lemon', x=cx, y=cy, z=hz, rz=a + math.pi / 2)
    fan.add(cyl(0.3, 0.3, 0.3, 10), 'terra', x=hx, y=hy, z=hz + 0.14, rx=math.pi / 2)
    fan.add(ico(0.16, 1), 'gold', x=hx, y=hy, z=hz + 0.3)
    rig.add(fan, 'ventola', hub)
    return rig


# ================================================================== NEVEGAL

@kit
def campanile():
    rig = Rig('campanile')
    base = Prop('campanile', ao=1.3)
    base.add(box(3.0, 0.5, 3.0), 'stoneDark', bevel=0.08, y=0.25)
    base.add(box(2.5, 6.2, 2.5), 'bone', bevel=0.12, y=3.55)
    base.add(box(2.7, 0.22, 2.7), 'stone', bevel=0.04, y=3.2)
    base.add(box(2.8, 0.22, 2.8), 'stone', bevel=0.04, y=6.65)
    for sx, sz in ((-1, -1), (1, -1), (-1, 1), (1, 1)):
        base.add(box(0.5, 2.1, 0.5), 'bone', bevel=0.06, x=sx * 0.78, y=7.8, z=sz * 0.78)
        base.add(box(0.6, 0.2, 0.6), 'stone', bevel=0.04, x=sx * 0.78, y=6.8, z=sz * 0.78)
    base.add(box(2.2, 0.24, 2.2), 'stone', bevel=0.04, y=8.9)
    base.add(cone(1.9, 2.2, 4), 'terra', y=10.1, ry=math.pi / 4)
    base.add(cone(1.95, 0.5, 4), 'snow', y=11.4, ry=math.pi / 4)
    base.add(ico(0.18, 1), 'gold', y=11.8)
    # campana
    bell = lathe([(0.0, 0.0), (0.32, 0.03), (0.36, 0.24), (0.22, 0.44), (0.12, 0.62), (0.0, 0.68)], 12)
    base.add(bell, 'gold', y=7.3, z=0.1)
    base.add(ico(0.1, 1), 'chocolate', y=7.32, z=0.1)
    base.add(box(0.9, 1.6, 0.12), 'stoneDark', bevel=0.04, y=0.95, z=1.27)
    base.add(torus(0.48, 0.08, 14, 5), 'stone', y=1.66, z=1.32, rx=math.pi / 2)
    base.add(box(0.4, 0.6, 0.1), 'glass', y=4.6, z=1.27)
    base.add(box(0.1, 0.6, 0.4), 'glass', x=1.27, y=4.6)
    base.add(box(0.1, 0.6, 0.4), 'glass', x=-1.27, y=4.6)
    base.add(box(0.9, 0.14, 0.9), 'snow', y=11.35)
    # quadrante
    base.add(cyl(1.02, 1.02, 0.14, 22), 'cream', y=6.55, z=1.3, rx=math.pi / 2)
    base.add(torus(1.02, 0.1, 26, 6), 'gold', y=6.55, z=1.38, rx=math.pi / 2)
    for k in range(12):
        a = TAU * k / 12
        base.add(box(0.07, 0.18, 0.05), 'ink', x=math.sin(a) * 0.82, y=6.55 + math.cos(a) * 0.82, z=1.39, rz=-a)
    base.add(box(0.9, 0.16, 0.4), 'snow', x=0.9, y=6.7, z=0.6)
    rig.add(base)

    hands = Prop('campanile', ground=False, ao=0.1)
    hands.add(box(0.09, 0.74, 0.05), 'ink', y=6.55 + 0.28, z=1.43)
    hands.add(box(0.08, 0.54, 0.05), 'ink', y=6.55 + 0.16, z=1.445, rz=math.pi / 2)
    hands.add(ico(0.12, 1), 'gold', y=6.55, z=1.46)
    rig.add(hands, 'lancette', (0, 6.55, 1.43))
    return rig


# ================================================================= GIARDINO

@kit
def carosello():
    rig = Rig('carosello')
    base = Prop('carosello', ao=1.1)
    base.add(cyl(4.1, 4.35, 0.3, 22), 'cream', y=0.15)
    base.add(cyl(4.0, 4.0, 0.12, 22), 'coral', y=0.36)
    for k in range(16):
        a = TAU * k / 16
        base.add(box(0.5, 0.2, 0.14), 'lemon', x=math.cos(a) * 4.12, y=0.18, z=math.sin(a) * 4.12, ry=-a)
    base.add(cyl(0.5, 0.68, 1.0, 14), 'gold', y=0.9)
    base.add(torus(0.62, 0.07, 18, 5), 'terra', y=1.38)
    rig.add(base)

    top = Prop('carosello', ground=False, ao=0.8)
    top.add(cyl(0.32, 0.32, 3.7, 10), 'cream', y=2.5)
    for k in range(5):
        a = TAU * k / 5
        top.add(torus(0.36, 0.04, 16, 4), 'gold', y=0.9 + k * 0.72)
        top.add(ico(0.12, 1), 'neonYellow', x=math.cos(a) * 0.38, y=1.25 + k * 0.72, z=math.sin(a) * 0.38)
    prof = [(4.32, 4.22), (4.2, 4.48), (3.55, 5.15), (2.35, 5.7), (1.1, 6.05), (0.0, 6.16)]
    top.add(lathe(prof, 18), stripes(14, 'coral', 'cream'))
    # balze del tendone
    for r, y in ((4.32, 4.22), (3.55, 5.12), (2.3, 5.68)):
        top.add(torus(r, 0.07, 26, 5), 'gold', y=y)
    top.add(ico(0.34, 1), 'gold', y=6.26)
    top.add(cone(0.14, 0.7, 8), 'lemon', y=6.7)
    top.add(ico(0.12, 1), 'neonYellow', y=7.08)
    cols = ('rose', 'mint')
    for i in range(6):
        a = TAU * i / 6
        x, z = math.cos(a) * 3.0, math.sin(a) * 3.0
        col = cols[i % 2]
        top.add(cyl(0.05, 0.05, 3.7, 6), 'gold', x=x, y=2.25, z=z)
        top.add(box(0.95, 0.42, 0.34), col, bevel=0.1, seg=2, x=x, y=2.35, z=z, ry=-a)
        hx = x + math.cos(a + 1.2) * 0.42
        hz = z + math.sin(a + 1.2) * 0.42
        top.add(box(0.28, 0.46, 0.26), col, bevel=0.07, x=hx, y=2.68, z=hz, ry=-a)
        top.add(cone(0.06, 0.2, 5), col, x=hx + math.cos(a + 1.2) * 0.12, y=2.36, z=hz + math.sin(a + 1.2) * 0.12, rx=0.9)
        top.add(ico(0.035, 1), 'ink', x=hx + math.cos(a + 1.6) * 0.13, y=2.74, z=hz + math.sin(a + 1.6) * 0.13)
        for s in (-0.3, 0.3):
            top.add(box(0.08, 0.42, 0.08), 'cream', x=x + math.cos(a + 0.7) * s, y=1.98, z=z + math.sin(a + 0.7) * s)
        top.add(cone(0.1, 0.42, 5), 'gold', x=x - math.cos(a + 0.7) * 0.36, y=2.5, z=z - math.sin(a + 0.7) * 0.36, rz=0.9)
    rig.add(top, 'tetto', (0, 0, 0))
    return rig


# =============================================================== NOTTE NEON

@kit
def insegna_neon():
    rig = Rig('insegna-neon')
    base = Prop('insegna-neon', ao=0.8)
    base.add(box(3.2, 0.3, 1.3), 0x2f2b4a, bevel=0.05, y=0.15)
    base.add(box(0.34, 5.0, 0.34), 0x4a4470, bevel=0.05, x=-1.35, y=2.65)
    base.add(box(0.34, 5.0, 0.34), 0x4a4470, bevel=0.05, x=1.35, y=2.65)
    base.add(box(3.1, 0.28, 0.34), 0x4a4470, bevel=0.05, y=5.1)
    base.add(box(3.1, 0.2, 0.34), 'neonBlue', y=4.75)
    base.add(box(0.6, 0.5, 0.8), 0x2f2b4a, bevel=0.05, x=-1.35, y=0.55)
    base.add(box(0.6, 0.5, 0.8), 0x2f2b4a, bevel=0.05, x=1.35, y=0.55)
    for s in (-1, 1):
        base.add(box(0.36, 0.16, 0.36), 0x6fd8ff, x=s * 1.35, y=5.32)
    rig.add(base)

    sign = Prop('insegna-neon', ground=False, ao=0.2)
    sign.add(torus(2.15, 0.12, 30, 6), 'neonPink', y=6.9, z=0.1, rx=math.pi / 2)
    sign.add(torus(1.55, 0.09, 24, 5), 'neonBlue', y=6.9, z=0.18, rx=math.pi / 2)
    for i in range(5):
        a = TAU * i / 5 - math.pi / 2
        sign.add(box(0.26, 1.25, 0.14), 'neonYellow', bevel=0.04, x=math.cos(a) * 0.56, y=6.9 + math.sin(a) * 0.56,
                 z=0.22, rz=a - math.pi / 2)
    sign.add(ico(0.42, 1), 0xff4d6a, y=6.9, z=0.25)
    sign.add(torus(0.55, 0.06, 18, 5), 'sun', y=6.9, z=0.26)
    for k in range(8):
        a = TAU * k / 8
        sign.add(box(0.14, 0.34, 0.1), 'neonBlue', x=math.cos(a) * 2.15, y=6.9 + math.sin(a) * 2.15, z=0.22, rz=a)
    rig.add(sign, 'insegna', (0, 6.9, 0.1))
    return rig


# ========================================================== COLLINE DEL VINO

@kit
def mulino_vento():
    rig = Rig('mulino-vento')
    hub_y = 5.8
    base = Prop('mulino-vento', ao=1.2)
    prof = [(2.35, 0.0), (2.25, 0.5), (1.95, 2.6), (1.68, 4.8), (1.55, 5.35), (0.0, 5.35)]
    base.add(lathe(prof, 16), lambda c: 'stone' if int((c.y + 10) / 0.85) % 2 else 'bone')
    base.add(cyl(1.6, 1.6, 0.24, 16), 'stoneDark', y=5.38)
    roof = [(1.85, 5.35), (1.7, 5.68), (1.15, 6.45), (0.45, 6.98), (0.0, 7.12)]
    base.add(lathe(roof, 14), stripes(10, 'terra', 'terraDark'))
    base.add(ico(0.2, 1), 'gold', y=7.22)
    base.add(box(0.95, 1.65, 0.14), 'chocolate', bevel=0.05, y=0.9, z=2.15)
    base.add(torus(0.5, 0.08, 16, 5), 'terraDark', y=1.68, z=2.2, rx=math.pi / 2)
    for z, s in ((2.02, 1), (-2.02, -1)):
        base.add(box(0.5, 0.6, 0.12), 'glass', y=3.45, z=z)
        base.add(box(0.62, 0.1, 0.16), 'terraDark', y=3.1, z=z)
        base.add(box(0.62, 0.1, 0.16), 'terraDark', y=3.8, z=z)
    base.add(box(0.12, 0.6, 0.5), 'glass', x=1.92, y=3.1)
    base.add(box(0.12, 0.6, 0.5), 'glass', x=-1.92, y=3.1)
    base.add(cyl(0.34, 0.34, 0.55, 10), 'terraDark', y=hub_y, z=1.9, rx=math.pi / 2)
    base.add(torus(0.36, 0.07, 16, 5), 'gold', y=hub_y, z=2.16, rx=math.pi / 2)
    rig.add(base)

    sails = Prop('mulino-vento', ground=False, ao=0.4)
    for i in range(4):
        a = TAU * i / 4 + math.pi / 4
        dx, dy = math.cos(a), math.sin(a)
        sails.add(box(0.16, 3.6, 0.1), 'chocolate', bevel=0.03, x=dx * 1.8, y=hub_y + dy * 1.8, z=2.1,
                  rz=a - math.pi / 2)
        sails.add(box(0.78, 2.5, 0.06), 'cream', x=dx * 2.15 - dy * 0.42, y=hub_y + dy * 2.15 + dx * 0.42,
                  z=2.14, rz=a - math.pi / 2)
        for k in range(4):
            t = 1.15 + k * 0.62
            sails.add(box(0.92, 0.07, 0.09), 'terraDark', x=dx * t - dy * 0.42, y=hub_y + dy * t + dx * 0.42,
                      z=2.13, rz=a - math.pi / 2)
    sails.add(ico(0.24, 1), 'gold', y=hub_y, z=2.26)
    rig.add(sails, 'pale', (0, hub_y, 2.02))
    return rig


# ============================================================== BASE LUNARE

@kit
def radar():
    rig = Rig('radar')
    base = Prop('radar', ao=1.0)
    base.add(cyl(1.3, 1.6, 0.55, 14), 'stoneDark', y=0.28)
    base.add(cyl(0.9, 1.0, 0.2, 12), 'stone', y=0.62)
    base.add(cyl(0.34, 0.44, 2.2, 10), 'stone', y=1.65)
    base.add(cyl(0.62, 0.62, 0.24, 12), 'stoneDark', y=2.86)
    for k in range(4):
        a = TAU * k / 4 + 0.4
        base.add(box(0.14, 2.1, 0.14), 'coral', x=math.cos(a) * 0.5, y=1.65, z=math.sin(a) * 0.5, rz=math.cos(a) * 0.12)
    rig.add(base)

    dish = Prop('radar', ground=False, ao=0.5)
    dish.add(cyl(0.72, 0.72, 0.5, 12), 'white', y=3.2, rx=0.25)
    # parabola rivolta verso +z: profilo a conchiglia ruotato attorno a y → +z
    bowl = lathe([(0.0, 0.0), (0.75, 0.08), (1.3, 0.32), (1.7, 0.7), (1.78, 0.8),
                  (1.68, 0.74), (1.28, 0.38), (0.7, 0.14), (0.0, 0.06)], 18)
    dish.add(bowl, lambda c: 'white' if (c.x * c.x + c.z * c.z) > 1e-6 else 'glass', y=3.75, z=0.22, rx=math.pi / 2)
    dish.add(torus(1.78, 0.07, 26, 5), 'coral', y=3.75, z=1.02, rx=math.pi / 2)
    dish.add(cyl(0.05, 0.05, 0.95, 6), 'stoneDark', y=3.75, z=1.5, rx=math.pi / 2)
    dish.add(ico(0.16, 1), 'lemon', y=3.75, z=1.98)
    dish.add(torus(0.42, 0.04, 16, 4), 'glass', y=3.75, z=1.55, rx=math.pi / 2)
    for s in (-1, 1):
        dish.add(box(0.14, 0.14, 0.14), 'neonBlue', x=0.5 * s, y=3.18, z=0.42)
        dish.add(box(0.12, 0.55, 0.12), 'stoneDark', x=0.86 * s, y=3.55, z=-0.15)
    dish.add(box(0.3, 0.24, 0.08), 'glass', y=3.22, z=0.4)
    rig.add(dish, 'antenna', (0, 2.6, 0))
    return rig


# ============================================================ POWER GEMS

@kit
def power_turbo():
    p = Prop('power-turbo', ground=False, ao=0.35)
    bolt = [(-0.06, 0.56), (0.34, 0.56), (0.1, 0.08), (0.36, 0.08), (-0.24, -0.55), (-0.04, -0.04), (-0.34, -0.04)]
    p.add(prism(bolt, 0.24), 'lemon', y=1.08, bevel=0.03, seg=2)
    p.add(prism([(x * 0.82, y * 0.82) for x, y in bolt], 0.28), 'sun', y=1.08, z=0.02)
    p.add(ico(0.16, 1), 'gold', x=0.0, y=0.36, z=0.0)
    gem_base(p)
    return p


@kit
def power_magnetismo():
    p = Prop('power-magnetismo', ground=False, ao=0.35)
    for s in (-1, 1):
        p.add(box(0.2, 0.68, 0.24), 'coral', bevel=0.05, x=s * 0.32, y=1.12)
        p.add(box(0.22, 0.22, 0.26), 'neonBlue', bevel=0.04, x=s * 0.32, y=0.74)
    p.add(box(0.84, 0.22, 0.24), 'coral', bevel=0.05, y=1.52)
    p.add(ico(0.15, 1), 'neonBlue', y=1.12, z=0.2)
    p.add(torus(0.62, 0.045, 20, 5), 'neonBlue', y=1.12, rx=math.pi / 2)
    gem_base(p)
    return p


@kit
def power_punti():
    p = Prop('power-punti', ground=False, ao=0.35)
    p.add(prism(star_poly(5, 0.52, 0.24, cy=1.1), 0.24), 'lemon', bevel=0.035, seg=2)
    p.add(prism(star_poly(5, 0.36, 0.17, cy=1.1), 0.28), 'sun', z=0.02)
    p.add(torus(0.64, 0.05, 22, 5), 'neonPink', y=1.1, rx=math.pi / 2)
    gem_base(p, 'neonPink')
    return p


@kit
def power_gigante():
    p = Prop('power-gigante', ground=False, ao=0.35)
    p.add(box(0.84, 0.84, 0.84), 'mint', bevel=0.16, seg=2, y=1.1, rz=math.pi / 4)
    p.add(box(0.6, 0.6, 0.6), 'leaf', bevel=0.12, seg=2, y=1.1, rz=math.pi / 4)
    p.add(ico(0.2, 1), 'white', y=1.1)
    for s in (-1, 1):
        p.add(cone(0.12, 0.3, 5), 'leaf', x=s * 0.62, y=1.1, rz=-s * math.pi / 2)
        p.add(cone(0.12, 0.3, 5), 'leaf', y=1.1 + s * 0.62, rz=0 if s > 0 else math.pi)
    gem_base(p, 'leaf')
    return p


@kit
def power_scudo():
    p = Prop('power-scudo', ground=False, ao=0.35)
    shield = [(-0.42, 0.46), (-0.42, 0.02), (-0.3, -0.28), (0.0, -0.55), (0.3, -0.28), (0.42, 0.02), (0.42, 0.46)]
    p.add(prism(shield, 0.22), 'glass', y=1.12, bevel=0.04, seg=2)
    p.add(box(0.13, 0.62, 0.26), 'white', y=1.12)
    p.add(box(0.48, 0.13, 0.26), 'white', y=1.12)
    p.add(torus(0.72, 0.045, 22, 5), 'neonBlue', y=1.12, rx=math.pi / 2)
    gem_base(p, 'neonBlue')
    return p


@kit
def power_ruba():
    p = Prop('power-ruba', ground=False, ao=0.35)
    p.add(cyl(0.4, 0.46, 0.28, 14), 'goldDark', y=0.92)
    p.add(torus(0.44, 0.06, 18, 5), 'gold', y=1.04)
    for k in range(5):
        a = TAU * k / 5 - math.pi / 2
        x, z = math.cos(a) * 0.34, math.sin(a) * 0.34
        p.add(cone(0.16, 0.52, 6), 'gold', x=x, y=1.34, z=z, rx=math.sin(a) * 0.35, rz=-math.cos(a) * 0.35)
        p.add(ico(0.085, 1), 'neonPink', x=x * 1.15, y=1.64, z=z * 1.15)
    p.add(torus(0.62, 0.05, 22, 5), 'neonPink', y=1.1, rx=math.pi / 2)
    gem_base(p, 'goldDark')
    return p


@kit
def power_gelo():
    p = Prop('power-gelo', ground=False, ao=0.35)
    for k in range(6):
        a = TAU * k / 6
        p.add(box(0.1, 1.02, 0.1), 'ice', y=1.1, rz=a, z=0.0)
        p.add(box(0.34, 0.09, 0.09), 'white', x=-math.sin(a) * 0.34, y=1.1 + math.cos(a) * 0.34, rz=a)
        p.add(ico(0.11, 1), 'neonBlue', x=-math.sin(a) * 0.5, y=1.1 + math.cos(a) * 0.5, z=0.0)
    p.add(ico(0.24, 1), 'white', y=1.1)
    p.add(torus(0.66, 0.04, 22, 5), 'neonBlue', y=1.1, rx=math.pi / 2)
    gem_base(p, 'ice')
    return p


@kit
def power_tempo():
    p = Prop('power-tempo', ground=False, ao=0.35)
    glass_prof = [(0.0, 0.4), (0.34, 0.4), (0.3, 0.52), (0.07, 0.82), (0.07, 0.94),
                  (0.3, 1.24), (0.34, 1.36), (0.0, 1.36)]
    p.add(lathe(glass_prof, 14), 'glass')
    for y in (0.36, 1.4):
        p.add(cyl(0.38, 0.38, 0.09, 14), 'gold', y=y)
        p.add(torus(0.34, 0.05, 16, 5), 'neonYellow', y=y)
    p.add(cone(0.2, 0.28, 10), 'sun', y=0.56, rx=math.pi)
    p.add(cone(0.16, 0.2, 10), 'lemon', y=1.18)
    for s in (-1, 1):
        p.add(box(0.07, 0.95, 0.07), 'goldDark', x=s * 0.42, y=0.88)
    p.add(torus(0.68, 0.04, 22, 5), 'neonYellow', y=0.9, rx=math.pi / 2)
    gem_base(p)
    return p

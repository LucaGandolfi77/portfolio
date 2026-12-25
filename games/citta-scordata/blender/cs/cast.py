"""The people of the roofs, and the man who wants the machines back. One shared body, dressed and aged by parameters."""
import math
import numpy as np
from .geo import *
from .human import *

COAL = 0x25262b


def hat_top(g, col=COAL, band=0x7a2a26):
    g.set(col, CLOTH, 0, 'head', 50)
    g.lathe([(.150, 1.700), (.152, 1.708), (.104, 1.712), (.098, 1.76), (.102, 1.88), (.106, 1.905), (.02, 1.912)], n=20, at=(0, 0, -.004))
    g.set(band, CLOTH)
    g.lathe([(.104, 1.714), (.103, 1.745)], n=20, at=(0, 0, -.004), caps=False)


def hat_cap(g, col):
    g.set(col, CLOTH, 0, 'head', 60)
    g.lathe([(.100, 1.690), (.122, 1.715), (.126, 1.745), (.090, 1.775), (.02, 1.785)], n=16, at=(0, 0, -.012))
    g.loft([dict(c=(0, 1.698, .085), r=(.078, .055)), dict(c=(0, 1.708, .088), r=(.074, .050))], n=12)


def shawl(g, col, fringe=True):
    g.set(col, CLOTH, 0, 'chest', 65)
    n = 22 if not g.lod else 10
    rows = []
    for y, rx, rz in ((1.475, .085, .078), (1.41, .195, .125), (1.30, .245, .155), (1.17, .255, .165), (1.08, .245, .160)):
        rows.append([g.vert((math.cos(a) * rx, y - (.10 * max(0, -math.sin(a)) if y < 1.2 else 0), math.sin(a) * rz), shade(col, 1.0 if (i // 2) % 2 else .86), bone=('chest', 'uarmL' if math.cos(a) > 0 else 'uarmR', 1 - .5 * max(0, abs(math.cos(a)) - .5) / .5 * (y < 1.40))) for i, a in enumerate([2 * math.pi * i / n for i in range(n)])])
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(n):
            j = (i + 1) % n
            g.face(p[i], p[j], q[j], q[i])
            g.face(q[i], q[j], p[j], p[i])


def apron(g, col, out=0.0):
    g.set(col, CLOTH, 0, 'pelvis', 60)
    n = 8
    rows = []
    for j, (y, w, z) in enumerate(((1.30, .10, .158), (1.10, .13, .150), (.98, .15, .162), (.74, .19, .190 + out), (.52, .20, .215 + out * 1.7))):
        rows.append([g.vert((w * (2 * i / n - 1), y, z - .055 * (2 * i / n - 1) ** 2), bone='chest' if y > 1.2 else 'spine' if y > 1.05 else ('pelvis', 'thighL' if i > n / 2 else 'thighR', 1 - max(0, (.98 - y) * 1.0))) for i in range(n + 1)])
    for p, q in zip(rows[:-1], rows[1:]):
        for i in range(n):
            g.face(p[i + 1], p[i], q[i], q[i + 1])
            g.face(q[i + 1], q[i], p[i], p[i + 1])


def belt(g, col=LEATHER_D):
    g.set(col, PLAIN, 0, ('pelvis', 'spine', .7), 70)
    g.loft([dict(c=(0, .985, -.002), r=(.186, .144)), dict(c=(0, 1.032, -.001), r=(.184, .143))], n=18, power=2.35)
    g.set(BRASSC, BRASS)
    g.box((0, 1.008, .146), (.05, .045, .012), bevel=.006)


def goggles(g):
    g.set(LEATHER_D, PLAIN, 0, 'head')
    g.torus((0, 1.712, -.004), .106, .010, n=18, m=4)
    for s in (1, -1):
        g.set(BRASSC, BRASS)
        g.lathe([(.026, .092), (.030, .100), (.030, .116), (.022, .118)], n=11, axis='z', at=(s * .034, 1.715, 0))
        g.set(0x7fb8c4, GLASS)
        g.lathe([(.022, .117), (.012, .121)], n=10, axis='z', at=(s * .034, 1.715, 0))


def cane(g):
    g.set(0x2a1c16, WOOD, 0, 'handR')
    # hangs from the closed hand along the leg; the head is a small silver tuning fork
    from .rig import REST
    h = np.array(REST['handR'], float)
    g.tube(h + [0, -.06, .02], h + [0, -.78, .02], .011, .008, n=6)
    g.set(0xc4cbcd, BRASS)
    g.ball(tuple(h + [0, -.05, .02]), .022, n=8, m=5)


WHO = dict(
    agathe=dict(face=dict(skin=0xe0ac8c, hair=0xe4e0d8, style='bun', eye=0x5a7a94, lips=0xa8685a, nose=1.08, jaw=.15, cheek=1.0, frown=.2, lid=.30, glasses=1, brow=0xc8c4bc)),
    vauquelin=dict(face=dict(skin=0xd9a585, hair=0xb9b6b0, style='fringe', eye=0x6a7480, lips=0x9a5a4c, nose=1.25, jaw=.55, cheek=1.2, frown=.9, lid=.42, beard=.05, moustache=1.25, beardc=0xc6c3bd, browk=1.4)),
    bastien=dict(face=dict(skin=0xb97f5a, hair=0x2c2320, style='short', eye=0x4a3524, lips=0x8a4a3c, nose=1.2, jaw=.7, cheek=1.0, frown=.3, moustache=1.5, stubble=.3, browk=1.5)),
    nour=dict(face=dict(skin=0xa86f4c, hair=0x1c1716, style='short', eye=0x3a2a1e, lips=0x8f4a40, nose=.95, jaw=.2, cheek=1.1, frown=.1, lid=.30)),
    marthe=dict(face=dict(skin=0xe8b898, hair=0x6f5230, style='bun', eye=0x55703a, lips=0xb25a50, nose=1.0, jaw=.35, cheek=1.5, frown=.0, lid=.34)),
    zinc=dict(face=dict(skin=0xd8a27e, hair=0x5a4632, style='short', eye=0x4b5b6b, lips=0x9a5a4c, nose=1.15, jaw=.6, stubble=.5, frown=.4)),
    lin=dict(face=dict(skin=0xdcb08a, hair=0x17161a, style='long', eye=0x2c2420, lips=0xa85a50, nose=.92, jaw=.25, cheek=1.2, frown=.1)),
)


def build(k, lod=0):
    g = new(lod)
    face = WHO[k]['face']
    sk = face['skin']
    if k == 'agathe':
        legs(g, 0x3a3440, 0x2a201c, thick=.9)
        torso(g, 0x4a4560, waist=1.0, bust=.03)
        skirt(g, 0x4a4560, 1.02, .16, 1.75, folds=1, rows_=7)
        arms(g, 0x4a4560, cuff=(0xd8d0c0, CLOTH), skin=sk)
        shawl(g, 0x9a5a4a)
        g.set(BRASSC, BRASS, 0, 'chest')
        g.sweep([(-.05, 1.40, .135), (0, 1.28, .172), (.05, 1.40, .135)], .003, n=4)
        g.box((-.012, 1.245, .176), (.006, .06, .006))
        g.box((.012, 1.245, .176), (.006, .06, .006))
    elif k == 'vauquelin':
        legs(g, 0x2c2d33, 0x17171a, thick=.95)
        torso(g, 0x2a3038, waist=1.02, chest=1.03)
        skirt(g, 0x2a3038, 1.00, .42, 1.45, open_=.55, rows_=6, lining=0x7a2a26, back=.04)
        arms(g, 0x2a3038, cuff=(0xe8e2d4, CLOTH), skin=sk, glove=0x3a3a40)
        g.set(0x8a7a4a, CLOTH, 0, 'chest', 60)
        g.loft([dict(c=(0, 1.06, .098), r=(.055, .034), bone='spine'), dict(c=(0, 1.22, .110), r=(.062, .036)), dict(c=(0, 1.38, .078), r=(.052, .034))], n=9)
        g.set(0xefe8da, CLOTH)
        g.loft([dict(c=(0, 1.37, .085), r=(.040, .034)), dict(c=(0, 1.47, .035), r=(.060, .046))], n=9)
        g.set(0x7a2a26, CLOTH)
        g.box((0, 1.430, .108), (.055, .035, .02), bevel=.008)
        buttons(g, (.028, -.028), (1.10, 1.17, 1.24, 1.31), lambda x, y: .148)
        g.set(BRASSC, BRASS, 0, 'spine')
        g.sweep([(.02, 1.14, .146), (.05, 1.10, .140), (.085, 1.13, .126)], .003, n=4)
        collar(g, 0x2a3038, h=.055)
        hat_top(g)
        cane(g)
    elif k == 'bastien':
        legs(g, 0x4a4238, 0x3a2a1e, thick=1.08)
        torso(g, 0xd8cbb0, chest=1.14, waist=1.16)
        skirt(g, 0x4a4238, 1.01, .88, 1.12, waist=1.14, rows_=2)
        arms(g, 0xd8cbb0, thick=1.18, skin=sk)
        apron(g, 0x6a4a30)
        for s in (1, -1):
            strap(g, [(s * .10, 1.30, .148), (s * .115, 1.42, .09), (s * .10, 1.47, -.01), (s * .06, 1.36, -.125), (0, 1.12, -.125)], w=.03, col=0x4a3220)
        belt(g)
        hat_cap(g, 0x3c4a52)
    elif k == 'nour':
        legs(g, 0x5a4a3a, 0x33241c, thick=.92, guard=0x8a9296)
        torso(g, 0x9a3f34, chest=.95, waist=.95, bust=.02)
        skirt(g, 0x9a3f34, 1.00, .80, 1.35, open_=.3, rows_=3, lining=0x5a241e)
        arms(g, 0x9a3f34, thick=.95, glove=0x4a3220, skin=sk)
        collar(g, 0xe0c890, h=.06)
        strap(g, [(-.13, 1.44, .04), (-.05, 1.34, .135), (.06, 1.18, .140), (.15, 1.04, .10)], w=.045, col=0x4a3220)
        g.set(0x6a4a30, PLAIN, 0, 'pelvis')
        g.box((.20, .95, .02), (.08, .20, .18), bevel=.02)
        belt(g)
        goggles(g)
    elif k == 'marthe':
        legs(g, 0x3a3034, 0x33241c, thick=.98)
        torso(g, 0x5f7a5a, chest=1.06, waist=1.14, bust=.045)
        skirt(g, 0x6a4438, 1.02, .20, 1.8, folds=1, rows_=6, waist=1.10)
        arms(g, 0x5f7a5a, thick=1.05, skin=sk, puff=.012)
        apron(g, 0xe6dcc6, .035)
        collar(g, 0xe6dcc6, h=.035)
    elif k == 'zinc':
        legs(g, 0x3c4650, 0x2c211b)
        torso(g, 0x46566a, chest=1.05, waist=1.05)
        skirt(g, 0x46566a, 1.0, .82, 1.2, waist=1.05, rows_=2)
        arms(g, 0x46566a, thick=1.05, skin=sk)
        collar(g, 0xb8483a, h=.05)
        belt(g)
        hat_cap(g, 0x5a4a3a)
    else:
        legs(g, 0x3a3a44, 0x2c211b, thick=.92)
        torso(g, 0xb07a34, chest=.96, bust=.03)
        skirt(g, 0x3f4f5a, 1.02, .42, 1.6, folds=1, rows_=5)
        arms(g, 0xb07a34, thick=.95, skin=sk)
        shawl(g, 0x3f6a6a)
    head(g, face)
    return g

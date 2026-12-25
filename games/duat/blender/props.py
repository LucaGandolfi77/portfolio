"""Set pieces. Stone parts carry kind STONE and take the masonry texture in the game; everything is sized in metres."""
import math, random
from lib import *
S_, G_ = 'stone', 'gold'

def prof(p, pts, n=20, c='stone', k=STONE, z0=0, shape=None, at=(0, 0)):
    """a turned shape: pts = (radius, height[, colour, kind])"""
    rings, C, K = [], [], []
    for q in pts:
        rings.append(ring((at[0], at[1], z0 + q[1]), q[0], q[0], n, shape=shape)); C += [q[2] if len(q) > 2 else c] * n; K += [q[3] if len(q) > 3 else k] * n
    v, f = loft(rings); p.add(v, f, C + [C[0], C[-1]], K + [K[0], K[-1]], 'x')
def bx(p, c, s, col_='stone', k=STONE, b=.03, rot=None): v, f = box(c, s, rot, b); p.add(v, f, col_, k, 'x')
def tb(p, path, r, col_='gold', k=GOLD, n=8, flat=1.0): v, f = tube(path, r, n, flat); p.add(v, f, col_, k, 'x')
def bl(p, c, r, col_='gold', k=GOLD, n=12, m=8): v, f = ball(c, r, n, m); p.add(v, f, col_, k, 'x')

def bands_(r, z, cs, h=.10):
    o = []
    for i, c in enumerate(cs): o += [(r + .015, z + i * h, c, STONE), (r + .015, z + (i + .92) * h, c, STONE)]
    return o

def column_lotus(p):
    bx(p, (0, 0, .12), (1.7, 1.7, .24), 'sand'); prof(p, [(.78, .24), (.84, .34), (.78, .46), (.62, .5), (.60, .55)] + bands_(.60, .60, ['lapis', 'sand', 'carnelian']) + [(.60, 1.0), (.57, 3.4)] + bands_(.57, 3.45, ['carnelian', 'sand', 'lapis', 'sand', 'turquoise'], .09) + [(.52, 3.95)], 20)
    sh = lambda a: 1 + .05 * math.cos(a * 8)
    prof(p, [(.52, 3.93, 'turquoise'), (.60, 4.05, 'turquoise'), (.80, 4.45, 'sand'), (1.02, 4.78, 'lapis'), (1.12, 4.92, 'gold', GOLD), (1.08, 4.99, 'gold', GOLD), (.5, 5.0, 'sand')], 24, shape=sh)
    for i in range(8):
        a = i * math.pi / 4; o = [Vector((math.cos(a) * r, math.sin(a) * r, z)) for r, z in ((.56, 4.0), (.70, 4.25), (.90, 4.55), (1.09, 4.8))]
        tb(p, o, [.10, .13, .10, .01], 'turquoise' if i % 2 else 'carnelian', STONE, 6, .35)
    bx(p, (0, 0, 5.16), (1.15, 1.15, .32), 'sand')
def column_papyrus(p):
    sh = lambda a: 1 + .09 * abs(math.cos(a * 4))
    bx(p, (0, 0, .10), (1.6, 1.6, .20), 'sand'); prof(p, [(.55, .2), (.70, .5), (.66, 1.2), (.58, 3.2)] + [(.60, 3.2 + i * .1, ['lapis', 'gold', 'carnelian', 'gold', 'turquoise'][i], STONE) for i in range(5)] + [(.56, 3.7, 'turquoise'), (.76, 4.0, 'turquoise'), (.70, 4.5, 'sand'), (.52, 4.85, 'sand')], 24, shape=sh); bx(p, (0, 0, 5.05), (1.1, 1.1, .4), 'sand')
def column_hathor(p):
    column_papyrus(p)
def column_broken(p):
    r = random.Random(3); bx(p, (0, 0, .12), (1.7, 1.7, .24), 'sand'); n = 20
    rings = [ring((0, 0, z), q, q, n) for q, z in ((.78, .24), (.84, .34), (.62, .5), (.60, 1.0), (.585, 1.7))]
    top = [Vector((math.cos(2 * math.pi * i / n) * .58, math.sin(2 * math.pi * i / n) * .58, 2.1 + .55 * math.sin(i * .9) * .6 + r.uniform(-.12, .12))) for i in range(n)]
    v, f = loft(rings + [top]); p.add(v, f, 'stone', STONE, 'x')
    for (x, y, s, a) in ((1.5, .5, .42, .3), (1.1, -1.0, .30, 1.0), (-1.2, .9, .34, 2.0)): bx(p, (x, y, s * .45), (s * 1.6, s, s), 'stone', STONE, .08, a)
def obelisk(p):
    bx(p, (0, 0, .22), (1.5, 1.5, .44), 'granite'); bx(p, (0, 0, .5), (1.15, 1.15, .16), 'granite')
    v, f = loft([[Vector((x * w, y * w, z)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for w, z in ((.46, .56), (.30, 5.3))]); p.add(v, f, 'granite', STONE, 'x')
    v, f = loft([[Vector((x * w, y * w, z)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for w, z in ((.31, 5.3), (.005, 5.85))]); p.add(v, f, 'gold', GOLD, 'x')
def pylon(p):
    for s in (1, -1):
        v, f = loft([[Vector((s * 4.4 + x * w, y * d, z)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for w, d, z in ((2.25, 1.45, 0), (1.95, 1.10, 6.6))]); p.add(v, f, 'stone', STONE, 'x')
        for (z, w, d, h, c) in ((6.7, 2.05, 1.2, .2, 'stone'),): bx(p, (s * 4.4, 0, z), (w * 2, d * 2, h), c)
        v, f = loft([[Vector((s * 4.4 + x * w, y * d, z)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for w, d, z in ((1.95, 1.1, 6.8), (2.02, 1.17, 7.0), (2.35, 1.5, 7.35), (2.35, 1.5, 7.45))]); p.add(v, f, ['lapis'] * 4 + ['gold'] * 4 + ['carnelian'] * 4 + ['gold'] * 4 + ['gold'] * 2, STONE, 'x')
        for y in (1, -1): tb(p, [(s * 3.0, y * 1.62, 0), (s * 3.0, y * 1.52, 8.6)], [.09, .06], 'cedar', WOOD); tb(p, [(s * 3.0, y * 1.52, 8.6), (s * 3.5, y * 1.5, 8.3), (s * 3.9, y * 1.5, 7.6)], [.02, .16, .05], 'carnelian', LINEN, 6, .15)
    bx(p, (0, 0, 4.75), (4.9, 1.9, .8), 'stone'); v, f = loft([[Vector((x * w, y * d, z)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for w, d, z in ((2.4, 1.0, 5.15), (2.5, 1.15, 5.35), (2.7, 1.35, 5.6))]); p.add(v, f, ['lapis'] * 4 + ['gold'] * 4 + ['carnelian'] * 4 + ['gold'] * 2, STONE, 'x')
    winged(p, 4.78, 1.02); winged(p, 4.78, -1.02)
def winged(p, z, y, s=1.0):
    bl(p, (0, y, z), (.26 * s, .10, .26 * s), 'carnelian', FAIENCE, 14, 9); sg = 1 if y > 0 else -1
    for sx in (1, -1):
        for i in range(9):
            x0 = .24 + i * .19; L = .42 - i * .022; bx(p, (sx * x0 * s, y + sg * .02, z + (.10 - L * .5 * .55) * s), (.17 * s, .06, L * s), ('gold', 'lapis', 'turquoise')[i % 3], FAIENCE if i % 3 else GOLD, .02)
        tb(p, [(sx * .2 * s, y + sg * .04, z + .13 * s), (sx * 1.95 * s, y + sg * .04, z + .10 * s)], [.07 * s, .03 * s], 'gold', GOLD, 6)
def gate(p):
    """the door leaf of a pylon: slides up"""
    bx(p, (0, 0, 2.2), (4.3, .42, 4.4), 'cedar', WOOD, .05)
    for z in (.35, 1.5, 2.9, 4.05): bx(p, (0, 0, z), (4.34, .52, .22), 'gold', GOLD, .03)
    for y in (.24, -.24):
        bl(p, (0, y, 2.2), (.52, .10, .52), 'gold', GOLD, 24, 9); bl(p, (0, y * 1.25, 2.2), (.34, .08, .34), 'carnelian', FAIENCE, 20, 9)
        for x in (1, -1):
            tb(p, [(x * .5, y, 2.2), (x * .9, y * 1.1, 2.75), (x * 1.5, y * 1.1, 3.0), (x * 2.0, y, 2.6)], [.14, .17, .12, .02], 'lapis', FAIENCE, 7, .4)
            for i in range(4): bl(p, (x * (.75 + (i % 2) * .75), y, .95 if i < 2 else 3.45), .07, 'gold', GOLD, 8, 6)
def sphinx(p):
    bx(p, (0, 0, .30), (1.9, 4.6, .60), 'stone', STONE, .05); s = Soft(); q = 'x'
    s.cap(q, (0, 1.4, 1.15), (0, -.6, 1.25), .52, .50).ell(q, (0, 1.55, 1.10), (.60, .60, .55)).ell(q, (0, -.9, 1.45), (.46, .42, .60))
    for x in (.42, -.42): s.cap(q, (x, -.7, .85), (x, -2.0, .74), .20, .17).ell(q, (x, -2.05, .72), (.20, .22, .13)).cap(q, (x * 1.25, 1.7, .9), (x * 1.35, .9, .78), .26, .20)
    s.cap(q, (0, -1.0, 1.9), (0, -1.05, 2.2), .24, .22).ell(q, (0, -1.10, 2.52), (.28, .32, .36)).ell(q, (0, -1.40, 2.42), (.10, .10, .10)).cap(q, (0, -1.38, 2.55), (0, -1.46, 2.42), .04, .06)
    s.cap(q, (.62, 1.8, .85), (.85, 1.0, .72), .07, .05).into(p, lambda v, b: ('stone', STONE), voxel=.055, tris=1500, smooth=3)
    rr, C = [], []
    for i, (z, rx, ry, oy) in enumerate(((3.0, .10, .12, 0), (2.94, .30, .34, 0), (2.75, .40, .42, .02), (2.45, .52, .38, .06), (2.1, .60, .28, .12), (1.85, .56, .22, .16))):
        rr.append([Vector((math.cos(a) * rx, math.sin(a) * ry - 1.05 + oy, z)) for a in [(-.5 + (.0 if i < 2 else .16) + j / 23 * (2 - (0 if i < 2 else .32))) * math.pi for j in range(24)]]); C += ['gold' if j % 4 < 2 else 'lapis' for j in range(24)]
    v, f = loft(rr, False, False, False); f = [t[::-1] for t in f]; p.add(v + v, f + [tuple(i + len(v) for i in reversed(t)) for t in f], C + C, STONE, 'x')
def colossus(p):
    """a seated king, hands on his knees, seven metres of patience"""
    bx(p, (0, .1, .35), (2.5, 3.0, .7), 'granite'); bx(p, (0, .75, 1.6), (1.9, 1.5, 1.9), 'granite', STONE, .06); bx(p, (0, 1.35, 3.0), (1.8, .4, 2.6), 'granite', STONE, .05)
    s = Soft(); q = 'x'; s.cap(q, (0, .7, 2.9), (0, .7, 4.1), .62, .70, (1, .68, 1)).cap(q, (.62, .72, 4.25), (-.62, .72, 4.25), .32).cap(q, (0, .65, 4.4), (0, .6, 4.8), .24, .22).ell(q, (0, .55, 5.25), (.36, .42, .48)).ell(q, (0, .16, 5.12), (.13, .12, .12))
    for x in (1, -1): s.cap(q, (x * .80, .72, 4.15), (x * .88, .55, 3.2), .22, .18).cap(q, (x * .88, .55, 3.2), (x * .50, -.45, 2.82), .17, .13).ell(q, (x * .46, -.65, 2.80), (.16, .26, .09)).cap(q, (x * .42, .6, 2.55), (x * .42, -.65, 2.50), .32, .26).cap(q, (x * .42, -.70, 2.45), (x * .42, -.62, .95), .25, .18).cap(q, (x * .42, -.6, .82), (x * .42, -1.1, .80), .16, .14)
    s.into(p, lambda v, b: ('granite', STONE), voxel=.09, tris=1700, smooth=3)
    rr = []
    for i, (z, rx, ry, oy) in enumerate(((5.85, .12, .14, .5), (5.78, .40, .46, .52), (5.5, .52, .54, .55), (5.1, .72, .46, .62), (4.65, .82, .34, .7), (4.3, .74, .26, .74))): rr.append([Vector((math.cos(a) * rx, math.sin(a) * ry + oy, z)) for a in [(-.5 + (0 if i < 2 else .16) + j / 23 * (2 - (0 if i < 2 else .32))) * math.pi for j in range(24)]])
    v, f = loft(rr, False, False, False); f = [t[::-1] for t in f]; p.add(v + v, f + [tuple(i + len(v) for i in reversed(t)) for t in f], 'granite', STONE, 'x'); tb(p, [(0, .14, 5.0), (0, .06, 4.75), (0, .0, 4.5)], [.09, .10, .12], 'granite', STONE)
def plinth(p): bx(p, (0, 0, .12), (1.5, 1.5, .24)); bx(p, (0, 0, .68), (1.15, 1.15, .9)); bx(p, (0, 0, 1.24), (1.4, 1.4, .22), 'gold', STONE)
def statue_king(p):
    bx(p, (0, 0, .15), (1.3, 1.3, .3), 'granite'); s = Soft(); q = 'x'; s.cap(q, (0, 0, 1.3), (0, 0, 1.9), .22, .26, (1, .7, 1)).cap(q, (.28, 0, 2.05), (-.28, 0, 2.05), .12).ell(q, (0, -.02, 2.42), (.15, .17, .2))
    for x in (1, -1): s.cap(q, (x * .34, 0, 2.0), (x * .36, 0, 1.2), .09, .07).cap(q, (x * .13, 0 - (.12 if x > 0 else -.05), 1.2), (x * .13, 0 - (.22 if x > 0 else -.1), .35), .15, .09)
    s.into(p, lambda v, b: ('granite', STONE), voxel=.04, tris=900, smooth=3)
def anubis_shrine(p):
    bx(p, (0, 0, .45), (1.2, 2.6, .9), 'black', FAIENCE, .04); bx(p, (0, 0, .94), (1.36, 2.8, .10), 'gold', GOLD); bx(p, (0, 0, .06), (1.36, 2.8, .12), 'gold', GOLD); s = Soft(); q = 'x'
    s.cap(q, (0, .75, 1.22), (0, -.35, 1.27), .24, .22).ell(q, (0, .85, 1.18), (.27, .30, .22)).cap(q, (0, -.40, 1.35), (0, -.55, 1.85), .19, .13).ell(q, (0, -.62, 1.98), (.13, .17, .13)).cap(q, (0, -.70, 1.96), (0, -1.02, 1.90), .085, .045)
    for x in (.17, -.17): s.cap(q, (x, -.35, 1.08), (x, -1.15, 1.05), .075, .07).cap(q, (x * 1.4, .95, 1.12), (x * 1.5, .45, 1.06), .11, .08).cap(q, (x * .5, -.52, 2.05), (x * .65, -.48, 2.48), .055, .012, (1, .6, 1))
    s.cap(q, (0, 1.1, 1.15), (.1, 1.42, .5), .06, .05).into(p, lambda v, b: (('gold', GOLD) if v.z > 2.2 or (1.55 < v.z < 1.68 and v.y < -.2) else ('black', FAIENCE)), voxel=.035, tris=1700, smooth=3)
def brazier(p):
    prof(p, [(.62, 0), (.66, .10), (.50, .16), (.30, .30), (.22, .55), (.24, .75)], 18, 'granite'); prof(p, [(.24, .74), (.50, .90), (.72, 1.12), (.78, 1.16), (.74, 1.19), (.62, 1.10), (.40, 1.0)], 24, 'gold', GOLD)
    for i in range(12): a = i * math.pi / 6; tb(p, [(math.cos(a) * .74, math.sin(a) * .74, 1.12), (math.cos(a) * .98, math.sin(a) * .98, 1.28), (math.cos(a) * 1.02, math.sin(a) * 1.02, 1.36)], [.03, .024, .036], 'gold', GOLD, 6)
    prof(p, [(.62, 1.09), (.3, 1.13), (.05, 1.15)], 16, (1, .32, .05), GLOW)
def lamp(p): prof(p, [(.24, 0), (.26, .05), (.06, .12), (.045, 1.3), (.07, 1.36)], 12, 'bronze', BRONZE); prof(p, [(.05, 1.35), (.20, 1.47), (.23, 1.55), (.20, 1.55), (.02, 1.50)], 14, 'gold', GOLD)
def star_lamp(p):
    prof(p, [(.38, 0), (.40, .08), (.12, .18), (.08, .9), (.16, 1.0)], 14, 'lapis', FAIENCE)
    for i in range(5): a = i * 2 * math.pi / 5 + math.pi / 2; tb(p, [(0, 0, 1.45), (math.cos(a) * .42, 0, 1.45 + math.sin(a) * .42)], [.13, .008], 'gold', GOLD, 6)
    tb(p, [(0, 0, .98), (0, 0, 1.3)], .03)
def altar(p):
    bx(p, (0, 0, .10), (1.15, .85, .20), 'white'); bx(p, (0, 0, .50), (.85, .58, .65), 'white', STONE, .05); bx(p, (0, 0, .88), (1.1, .8, .12), 'gold', GOLD, .02); prof(p, [(.18, .94), (.30, 1.02), (.27, 1.04), (.05, .99)], 14, 'gold', GOLD)
def coffin(p, z=0, lid=True, c1='gold'):
    out = [(.0, -1.35), (.34, -1.30), (.40, -1.05), (.36, -.86), (.62, -.66), (.66, -.35), (.52, .6), (.44, 1.15), (.46, 1.35), (-.46, 1.35), (-.44, 1.15), (-.52, .6), (-.66, -.35), (-.62, -.66), (-.36, -.86), (-.40, -1.05), (-.34, -1.30)]
    v, f = loft([[Vector((x * k, y * k2, z + h)) for x, y in out] for k, k2, h in ((.92, .96, 0), (1, 1, .12), (1, 1, .52), (.98, .99, .56))]); p.add(v, f, ['lapis' if (i // 17) % 2 else c1 for i in range(len(v))], FAIENCE, 'x')
    if lid:
        v, f = loft([[Vector((x * k, y * k2, z + h)) for x, y in out] for k, k2, h in ((1, 1, .56), (1, 1, .62), (.82, .93, .82), (.45, .80, .93))]); C = []
        for i in range(len(v)): C.append(('gold', 'lapis', 'gold', 'carnelian')[(i // 17) % 4] if i < 68 else c1)
        p.add(v, f, C, GOLD, 'x'); bl(p, (0, -1.02, z + .86), (.25, .29, .20), 'gold', GOLD); bl(p, (0, -1.10, z + .95), (.33, .38, .10), 'lapis', FAIENCE)
        for x in (.09, -.09): bl(p, (x, -.98, z + 1.055), (.045, .022, .012), 'white', EYE, 8, 5); bl(p, (x, -.98, z + 1.064), (.018, .018, .008), 'black', EYE, 8, 5)
        for x in (.2, -.2): tb(p, [(x, -.45, z + .88), (-x * .7, -.35, z + .95)], .075, 'gold', GOLD)
        for i in range(5): bx(p, (0, .05 + i * .24, z + .90 - i * .012), (.62 - i * .05, .07, .05), ('carnelian', 'lapis')[i % 2], FAIENCE, .01)
def sarcophagus(p): bx(p, (0, 0, .10), (1.6, 3.0, .2)); coffin(p, .2)
def sarcophagus_up(p):
    q = Part(); coffin(q, 0); p.add([Vector((v.x, -(v.z - .45), -v.y + 1.4)) for v in q.v], q.f, q.c, q.k, 'x'); bx(p, (0, 0, .06), (1.3, 1.0, .12))
def sarcophagus_open(p):
    bx(p, (0, 0, .10), (1.9, 3.2, .2), 'white')
    for x in (.75, -.75): bx(p, (x, 0, .75), (.22, 2.9, 1.1), 'white', STONE, .04)
    for y in (1.35, -1.35): bx(p, (0, y, .75), (1.7, .22, 1.1), 'white', STONE, .04)
    bx(p, (1.35, .3, .55), (.16, 2.9, 1.5), 'white', STONE, .04, .12)
def tomb(p):
    for i, (s, h) in enumerate(((3.0, .5), (2.5, .5), (2.0, .5))): bx(p, (0, .0, .25 + i * .5), (s, s * .9, h), 'white', STONE, .10)
def jar(p, at=(0, 0), s=1.0, head=0, c='white'):
    prof(p, [(r * s, z * s) for r, z in ((.13, 0), (.20, .12), (.25, .38), (.21, .54), (.17, .58))], 14, c, STONE, at=at); x, y = at
    if head == 0: bl(p, (x, y, .68 * s), (.15 * s, .16 * s, .15 * s), c, STONE)
    elif head == 1: bl(p, (x, y, .67 * s), .13 * s, c, STONE); tb(p, [(x, y - .08 * s, .68 * s), (x, y - .24 * s, .64 * s)], [.07 * s, .03 * s], c, STONE); [tb(p, [(x + e * .07 * s, y, .75 * s), (x + e * .09 * s, y, .92 * s)], [.04 * s, .005], c, STONE, 5) for e in (1, -1)]
    elif head == 2: bl(p, (x, y, .67 * s), .14 * s, c, STONE); tb(p, [(x, y - .1 * s, .68 * s), (x, y - .22 * s, .62 * s)], [.05 * s, .008], 'gold', STONE)
    else: bl(p, (x, y, .67 * s), (.15 * s, .17 * s, .14 * s), c, STONE); bl(p, (x, y - .14 * s, .64 * s), .07 * s, c, STONE)
def jars(p): jar(p, (.0, .28), 1.2, 1); jar(p, (-.34, -.1), 1.1, 2); jar(p, (.34, -.14), 1.0, 3); jar(p, (.02, -.42), .8, 0, 'clay')
def jar_one(p): jar(p, (0, 0), .7, 0, 'turquoise')
def crates(p): bx(p, (-.3, 0, .4), (.9, .9, .8), 'cedar', WOOD, .03); bx(p, (.55, .2, .28), (.6, .7, .56), 'wood', WOOD, .03, .3); bx(p, (-.25, .05, 1.02), (.6, .55, .42), 'cedar', WOOD, .03, .2); [bx(p, (-.3, 0, z), (.95, .95, .07), 'gold', BRONZE, .01) for z in (.15, .66)]
def shelf(p):
    for z in (.06, .8, 1.55, 2.3, 3.0): bx(p, (0, 0, z), (3.2, .75, .10), 'cedar', WOOD, .02)
    for x in (-1.55, 0, 1.55): bx(p, (x, 0, 1.5), (.10, .75, 3.0), 'cedar', WOOD, .02)
    r = random.Random(5)
    for z in (.11, .85, 1.60, 2.35):
        x = -1.42
        while x < 1.4:
            if abs(x) > .10:
                k = r.random(); n = 6
                if k < .75:
                    for j in range(r.choice((1, 2, 3))): v, f = tube([(x, -.34, z + .07 + j * .115), (x, .28, z + .07 + j * .115)], .058, n); p.add(v, f, r.choice(['bone', 'linen', 'bone', (.6, .42, .22)]), LINEN, 'x')
                elif k < .85: jar(p, (x, -.05), .55, 0, r.choice(['turquoise', 'clay']))
            x += r.choice((.13, .13, .14, .3))
def desk(p): bx(p, (0, 0, .62), (1.7, .8, .10), 'cedar', WOOD, .02); [bx(p, (x, y, .3), (.12, .12, .6), 'cedar', WOOD, .02) for x in (.72, -.72) for y in (.28, -.28)]; bx(p, (-.1, 0, .685), (.8, .42, .015), 'bone', LINEN, .003); tb(p, [(-.52, -.21, .70), (-.52, .21, .70)], .04, 'bone', LINEN); jar(p, (.6, .1), .4, 0, 'clay'); p.v[-1] = p.v[-1]
def throne(p):
    bx(p, (0, 0, .3), (3.0, 2.6, .6), 'black', FAIENCE, .04); bx(p, (0, -.9, .15), (2.0, 1.2, .3), 'gold', GOLD, .03); bx(p, (0, .35, 1.05), (1.3, 1.2, .9), 'gold', GOLD, .04); bx(p, (0, .95, 1.9), (1.4, .22, 2.0), 'gold', GOLD, .04)
    for x in (.66, -.66): bx(p, (x, .30, 1.65), (.14, 1.1, .16), 'lapis', FAIENCE, .03); bl(p, (x, -.28, 1.70), .13)
    winged(p, 2.6, .80, .55)
def scales(p):
    prof(p, [(.85, 0), (.9, .14), (.5, .2), (.13, .32), (.10, 2.9), (.16, 3.0), (.10, 3.1)], 18, 'gold', GOLD); bl(p, (0, 0, 3.22), .16, 'lapis', FAIENCE); jar(p, (0, .0), .001)
def scales_beam(p): tb(p, [(-1.7, 0, -.06), (-1.55, 0, .02), (0, 0, .06), (1.55, 0, .02), (1.7, 0, -.06)], [.03, .06, .085, .06, .03]); bl(p, (0, 0, .06), .13, 'carnelian', FAIENCE)
def scales_pan(p):
    prof(p, [(.05, -1.55), (.44, -1.50), (.52, -1.42), (.50, -1.41), (.05, -1.50)], 20, 'gold', GOLD)
    for i in range(3): a = i * 2 * math.pi / 3; tb(p, [(0, 0, 0), (math.cos(a) * .5, math.sin(a) * .5, -1.42)], .010, 'gold', GOLD, 5)
def feather(p):
    v, f = plate([(0, -.42), (.05, -.2), (.13, .05), (.14, .30), (.04, .46), (-.08, .40), (-.13, .15), (-.09, -.1), (-.02, -.3)], .035, .012, 'y'); p.add(v, f, 'white', GLOW, 'x'); tb(p, [(0, -.0, -.5), (.0, -.01, .3)], .012)
def heart(p): prof(p, [(.05, 0), (.17, .06), (.24, .2), (.22, .32), (.11, .40), (.12, .46), (.16, .50), (.05, .51)], 16, 'carnelian', FAIENCE); [tb(p, [(x * .2, 0, .32), (x * .32, 0, .38), (x * .28, 0, .28)], .035, 'carnelian', FAIENCE) for x in (1, -1)]
def furnace(p):
    prof(p, [(1.35, 0), (1.35, .3), (1.2, .9), (1.0, 1.7), (.62, 2.3), (.5, 2.9), (.6, 3.0), (.5, 3.0), (.4, 2.6)], 18, 'clay'); bx(p, (0, -1.12, .55), (.95, .35, .9), (1, .30, .04), GLOW, .1)
    for x in (.62, -.62): bx(p, (x, -1.2, .6), (.24, .4, 1.2), 'clay', STONE, .05)
    bx(p, (0, -1.2, 1.25), (1.5, .4, .24), 'clay', STONE, .05)
def mould(p):
    bx(p, (0, 0, .08), (1.6, 1.3, .16), 'clay'); bx(p, (0, .28, 1.15), (1.35, .45, 2.1), 'clay', STONE, .12); q = Part(); s = Soft(); s.ell('x', (0, 0, 1.72), (.17, .12, .2)).cap('x', (0, 0, 1.4), (0, 0, .4), .26, .16, (1, .6, 1)).into(q, lambda v, b: ((1.0, .42, .10), GLOW), voxel=.03, tris=500); p.add([v + Vector((0, .06, 0)) for v in q.v], q.f, q.c, q.k, 'x')
    for z in (.5, 1.8): bx(p, (0, .28, z), (1.5, .52, .10), 'bronze', BRONZE, .02)
def mirror(p): prof(p, [(.42, 0), (.45, .1), (.12, .2), (.08, .75), (.14, .82)], 14, 'granite')
def mirror_disc(p):
    n = 26; v, f = loft([ring((0, y, 0), r, r, n, 'y') for y, r in ((.05, .1), (.055, .52), (.03, .62), (-.03, .62), (-.045, .56), (-.04, .52), (-.045, .2))]); f = [q[::-1] for q in f]; p.add(v, f, 'white', GOLD, 'x'); tb(p, [(0, .03, -.6), (0, .03, -.8)], .06)
def crystal(p): prof(p, [(.45, 0), (.48, .12), (.16, .22), (.12, .7), (.24, .8)], 14, 'granite'); bl(p, (0, 0, 1.18), (.30, .30, .38), 'turquoise', FAIENCE, 8, 6)
def block(p):
    bx(p, (0, 0, .9), (1.8, 1.8, 1.8), 'stone', STONE, .06)
    for s in (1, -1): bx(p, (0, s * .89, .9), (1.2, .06, 1.2), 'gold', GOLD, .01); bx(p, (s * .89, 0, .9), (.06, 1.2, 1.2), 'gold', GOLD, .01); bx(p, (0, s * .91, .9), (1.0, .06, 1.0), 'lapis', FAIENCE, .01); bx(p, (s * .91, 0, .9), (.06, 1.0, 1.0), 'lapis', FAIENCE, .01)
def plate_(p): bx(p, (0, 0, .03), (2.0, 2.0, .06), 'gold', GOLD, .02); bx(p, (0, 0, .05), (1.6, 1.6, .06), 'carnelian', FAIENCE, .02)
def sluice(p):
    prof(p, [(.6, 0), (.62, .12), (.3, .2), (.18, .9)], 14, 'granite'); n = 22; tb(p, [(math.cos(i * 2 * math.pi / n) * .62, math.sin(i * 2 * math.pi / n) * .62, 1.02) for i in range(n + 1)], .055, 'bronze', BRONZE)
    for i in range(3): a = i * math.pi / 3; tb(p, [(math.cos(a) * .62, math.sin(a) * .62, 1.02), (-math.cos(a) * .62, -math.sin(a) * .62, 1.02)], .035, 'bronze', BRONZE)
    bl(p, (0, 0, 1.04), .13, 'turquoise', FAIENCE)
def stele(p): bx(p, (0, 0, .10), (1.25, .55, .2)); v, f = loft([[Vector((x * .5, y, z)) for y in (0,) for x, z in [(1, .2), (1, 1.45)] + [(math.cos(a), 1.45 + math.sin(a) * .45) for a in [math.pi * i / 8 for i in range(9)]] + [(-1, .2)]] for y in ()] or [[Vector((x * .5, yy, z)) for x, z in [(1, .2)] + [(math.cos(math.pi * i / 10), 1.4 + math.sin(math.pi * i / 10) * .5) for i in range(11)] + [(-1, .2)]] for yy in (.12, -.12)]); p.add(v, f, 'white', STONE, 'x'); winged(p, 1.55, -.14, .22)
def palm(p):
    path = [(0, 0, 0), (.10, .02, 1.2), (.26, .05, 2.5), (.36, .10, 3.8), (.38, .14, 4.6)]; tb(p, path, [.24, .19, .16, .15, .17], (.30, .20, .11), WOOD, 8); r = random.Random(2)
    for i in range(13):
        a = i * 2.4; el = .75 - (i / 13) * 1.15; d = Vector((math.cos(a), math.sin(a), 0)); o = Vector((.38, .14, 4.65)); L = 2.1 + r.uniform(-.2, .3); pts = [o + d * (L * t) + Vector((0, 0, math.sin(el) * L * t - 1.25 * t * t)) for t in (0, .25, .5, .75, 1)]
        s = Vector((-d.y, d.x, 0)); rows = [[q - s * w - Vector((0, 0, w * .55)), q, q + s * w - Vector((0, 0, w * .55))] for q, w in zip(pts, (.05, .26, .32, .24, .02))]
        v, f = loft(rows, False, False, False); c = [(.08, .19, .05) if j % 3 != 1 else (.20, .32, .08) for j in range(len(v))]; p.add(v + v, f + [tuple(k + len(v) for k in reversed(q)) for q in f], c + c, LINEN, 'x')
    for i in range(6): bl(p, (.38 + math.cos(i) * .22, .14 + math.sin(i) * .22, 4.38), .08, (.42, .14, .04), FAIENCE, 6, 5)
def reeds(p):
    r = random.Random(9)
    for i in range(16):
        a, d = r.uniform(0, 6.28), r.uniform(.05, .85); x, y = math.cos(a) * d, math.sin(a) * d; h = r.uniform(1.5, 2.5); lx, ly = math.cos(a) * .22, math.sin(a) * .22
        tb(p, [(x, y, 0), (x + lx * .4, y + ly * .4, h * .6), (x + lx, y + ly, h)], [.028, .022, .014], (.14, .30, .08), LINEN, 4)
        for j in range(5): b = j * 1.257 + i; tb(p, [(x + lx, y + ly, h), (x + lx + math.cos(b) * .22, y + ly + math.sin(b) * .22, h + .20), (x + lx + math.cos(b) * .38, y + ly + math.sin(b) * .38, h + .08)], [.012, .010, .002], (.40, .42, .12), LINEN, 3)
def lotus_pads(p):
    r = random.Random(4)
    for i in range(6): x, y, s = r.uniform(-1.3, 1.3), r.uniform(-1.3, 1.3), r.uniform(.25, .5); prof(p, [(s, 0), (s * 1.02, .03), (s * .2, .015)], 10, (.07, .24, .09), LINEN, at=(x, y))
    for (x, y) in ((.4, -.5), (-.7, .6)):
        for i in range(9): a = i * .698; tb(p, [(x, y, .06), (x + math.cos(a) * .13, y + math.sin(a) * .13, .20), (x + math.cos(a) * .18, y + math.sin(a) * .18, .34)], [.03, .055, .002], (.30, .42, .85), GLOW if i % 3 == 0 else LINEN, 5, .4)
def rock(p, s=1.0, seed=1):
    r = random.Random(seed); n, rr = 9, []
    for i, (q, z) in enumerate(((1.05, -.1), (1.0, .3), (.8, .8), (.45, 1.15))): rr.append([Vector((math.cos(j * 2 * math.pi / n) * q * r.uniform(.8, 1.12), math.sin(j * 2 * math.pi / n) * q * r.uniform(.8, 1.12), z * r.uniform(.85, 1.1))) * s for j in range(n)])
    v, f = loft(rr); p.add(v, f, 'sand', STONE, 'x')
def rock_big(p): rock(p, 2.0, 5); q = Part(); rock(q, 1.1, 8); p.add([v + Vector((1.5, .7, 0)) for v in q.v], q.f, q.c, q.k, 'x')
def rubble(p): [rock(q := Part(), s, i) or p.add([v + Vector((x, y, 0)) for v in q.v], q.f, q.c, q.k, 'x') for i, (x, y, s) in enumerate(((0, 0, .35), (.7, .3, .22), (-.6, .4, .28), (.2, -.7, .18), (-.4, -.5, .14)))]
def bones(p): bl(p, (0, 0, .12), (.11, .14, .12), 'bone', LINEN, 9, 7); [tb(p, [(x, y, .03), (x + math.cos(a) * .42, y + math.sin(a) * .42, .04)], [.035, .022], 'bone', LINEN, 5) for x, y, a in ((.3, .2, .4), (-.3, .1, 2), (.1, -.4, 1), (-.2, -.3, 4))]
def scarab(p, s=1.0, c='lapis'):
    bl(p, (0, .06 * s, .10 * s), (.17 * s, .21 * s, .10 * s), c, FAIENCE); bl(p, (0, -.16 * s, .09 * s), (.13 * s, .08 * s, .07 * s), 'gold', GOLD); tb(p, [(0, -.1 * s, .19 * s), (0, .27 * s, .14 * s)], .008 * s)
    for x in (1, -1):
        for y in (-.12, .04, .2): tb(p, [(x * .14 * s, y * s, .06 * s), (x * .27 * s, (y - .04) * s, .08 * s), (x * .31 * s, (y + .04) * s, .0)], [.018 * s, .014 * s, .006 * s], 'gold', GOLD, 5)
def name_tag(p): prof(p, [(.20, .0), (.20, .06)], 4, 'gold', GOLD); bx(p, (0, 0, .45), (.34, .07, .62), 'gold', GOLD, .05); bx(p, (0, 0, .45), (.26, .09, .52), 'lapis', FAIENCE, .04); [bx(p, (0, 0, .28 + i * .11), (.15, .11, .035), 'gold', GLOW, .008) for i in range(4)]
def shard(p): v, f = plate([(-.12, 0), (.10, .02), (.16, .20), (.05, .34), (-.08, .26)], .05, .008, 'y'); p.add(v, f, 'glowblue', GLOW, 'x')
def ankh(p, c='gold', k=GOLD): v, f = plate([(-.05, 0), (.05, 0), (.045, .36), (.22, .35), (.22, .45), (.05, .45), (.15, .62), (.12, .78), (0, .84), (-.12, .78), (-.15, .62), (-.05, .45), (-.22, .45), (-.22, .35), (-.045, .36)], .07, .012, 'y'); p.add(v, f, c, k, 'x')
def scroll(p): tb(p, [(-.2, 0, .1), (.2, 0, .1)], .06, 'bone', LINEN, 10); [bl(p, (x, 0, .1), .055, n=8, m=6) for x in (.22, -.22)]; tb(p, [(-.02, 0, .1), (.02, 0, .1)], .066, 'carnelian', LINEN, 10)
def hull(p, L, w, h, c='cedar', prow='papyrus'):
    rr, C = [], []; n = 15
    for i in range(n):
        t = i / (n - 1) * 2 - 1; y = t * L; ww = w * (1 - abs(t) ** 2.6) + .05; z = h * abs(t) ** 2.6
        rr.append([Vector((-ww, y, z + .42)), Vector((-ww * .72, y, z + .08)), Vector((0, y, z - .05)), Vector((ww * .72, y, z + .08)), Vector((ww, y, z + .42)), Vector((ww * .84, y, z + .40)), Vector((ww * .55, y, z + .17)), Vector((0, y, z + .11)), Vector((-ww * .55, y, z + .17)), Vector((-ww * .84, y, z + .40))])
        C += [c if (i % 3) else 'gold'] * 10
    v, f = loft(rr); f = [q[::-1] for q in f]; p.add(v, f, C + [c, c], WOOD, 'x')
    for s in (1, -1):
        e = Vector((0, s * L, h + .3)); tb(p, [e - Vector((0, s * .15, .25)), e + Vector((0, s * .22, .30)), e + Vector((0, s * .18, .85)), e + Vector((0, -s * .10, 1.15))], [.10, .09, .07, .11], 'gold', GOLD); prof(p, [(.10, 0), (.20, .16), (.26, .22), (.05, .24)], 12, 'turquoise', FAIENCE, at=(0, s * (L - .10)), z0=h + 1.42)
def skiff(p): hull(p, 2.6, 1.05, .55); [bx(p, (0, y, .30), (1.5, .24, .06), 'wood', WOOD, .01) for y in (-1.0, .9)]
def barque(p):
    hull(p, 6.2, 1.7, 1.3); bx(p, (0, 0, .22), (2.3, 7.4, .08), 'cedar', WOOD, .01); q = Part(); bx(q, (0, .6, 1.3), (1.5, 2.0, 2.0), 'gold', GOLD, .05); bx(q, (0, .6, 2.42), (1.8, 2.4, .24), 'lapis', FAIENCE, .05); bx(q, (0, -.42, 1.15), (.9, .1, 1.5), 'black', FAIENCE, .02); p.add(q.v, q.f, q.c, q.k, 'x'); bl(p, (0, .6, 3.1), .52, (1, .42, .08), GLOW, 20, 13)
    for x in (.62, -.62): tb(p, [(x, -.55, .3), (x, -.55, 2.3)], .07, 'carnelian', FAIENCE)
    for s in (1, -1): tb(p, [(s * 1.4, 4.4, 2.4), (s * 1.8, 5.6, -.3)], [.05, .06], 'cedar', WOOD); bx(p, (s * 1.86, 5.8, -.5), (.08, .5, .9), 'cedar', WOOD, .03)
def serpent_barque(p):
    """the boat of the fourth hour ends in serpent heads"""
    q = Part(); hull(q, 3.6, 1.45, .7, 'green'); p.add(q.v, q.f, q.c, q.k, 'x'); bx(p, (0, 0, .20), (2.0, 4.2, .07), 'cedar', WOOD, .01)
    for s in (1, -1): tb(p, [(0, s * 3.4, .9), (0, s * 4.0, 1.5), (0, s * 3.9, 2.2), (0, s * 4.15, 2.5), (0, s * 4.55, 2.42)], [.20, .20, .17, .20, .08], 'green', SCALE, 10); [bl(p, (x * .11, s * 4.22, 2.60), .05, 'glow', GLOW, 8, 6) for x in (1, -1)]; tb(p, [(0, s * 4.5, 2.36), (0, s * 4.85, 2.30)], [.02, .004], 'red', LINEN, 4)
def boat_wreck(p):
    q = Part(); hull(q, 3.0, 1.2, .8, 'wood'); M = Matrix.Rotation(.45, 3, 'Y'); p.add([M @ v + Vector((0, 0, .1)) for v in q.v], q.f, q.c, q.k, 'x'); tb(p, [(.6, .4, .3), (1.5, -.6, 3.2)], [.09, .06], 'wood', WOOD)
def scaffold(p):
    for x in (-1.35, 1.35):
        for y in (-.5, .5): tb(p, [(x, y, 0), (x, y, 3.4)], .06, 'wood', WOOD, 6)
    for z in (1.2, 2.6): bx(p, (0, 0, z), (2.9, 1.2, .08), 'wood', WOOD, .01)
    for y in (-.5, .5): tb(p, [(-1.35, y, .2), (1.35, y, 2.6)], .04, 'wood', WOOD, 5)
def sledge(p): [bx(p, (x, 0, .12), (.22, 3.4, .24), 'wood', WOOD, .05) for x in (.6, -.6)]; [bx(p, (0, y, .28), (1.5, .2, .1), 'wood', WOOD, .02) for y in (-1.2, 0, 1.2)]; bx(p, (0, .1, 1.0), (1.4, 2.1, 1.3), 'stone', STONE, .08)
def sun_pillar(p): prof(p, [(1.6, 0), (1.65, .2), (1.3, .3)], 20, 'granite'); prof(p, [(1.12, .3), (1.05, 4.6)], 20, (1, .55, .12), FLAME); prof(p, [(1.3, 4.6), (1.6, 4.75), (1.55, 5.0)], 20, 'gold', GOLD)
def pyramidion(p): v, f = loft([[Vector((x * w, y * w, z)) for x, y in ((1, 1), (-1, 1), (-1, -1), (1, -1))] for w, z in ((1.6, 0), (1.5, .1), (.01, 2.0))]); p.add(v, f, 'gold', GOLD, 'x')
def vent(p): n = 14; prof(p, [(1.0, 0), (1.05, .10), (.80, .14), (.55, .05)], n, 'basalt'); prof(p, [(.55, .05), (.02, .04)], n, (1, .28, .04), GLOW)
def flame(p): prof(p, [(.02, 0), (.30, .12), (.36, .30), (.24, .62), (.10, .95), (.005, 1.2)], 9, (1, .55, .12), FLAME)
def barley(p):
    r = random.Random(3)
    for i in range(22): x, y, h = r.uniform(-.5, .5), r.uniform(-.5, .5), r.uniform(.9, 1.5); tb(p, [(x, y, 0), (x + .06, y, h)], [.010, .006], (.62, .45, .12), LINEN, 3); tb(p, [(x + .06, y, h - .04), (x + .12, y, h + .2)], [.026, .004], (.85, .60, .16), LINEN, 4)
def sundisk(p): bl(p, (0, 0, 0), (1, .2, 1), (1, .45, .08), GLOW, 28, 11)

PROPS = {k: v for k, v in dict(column_lotus=column_lotus, column_papyrus=column_papyrus, column_broken=column_broken, obelisk=obelisk, pylon=pylon, gate=gate, sphinx=sphinx, colossus=colossus, plinth=plinth, statue_king=statue_king, anubis_shrine=anubis_shrine,
    brazier=brazier, lamp=lamp, star_lamp=star_lamp, altar=altar, sarcophagus=sarcophagus, sarcophagus_up=sarcophagus_up, sarcophagus_open=sarcophagus_open, tomb=tomb, jars=jars, jar=jar_one, crates=crates, shelf=shelf, desk=desk, throne=throne, scales=scales, scales_beam=scales_beam,
    scales_pan=scales_pan, feather=feather, heart=heart, furnace=furnace, mould=mould, mirror=mirror, mirror_disc=mirror_disc, crystal=crystal, block=block, plate=plate_, sluice=sluice, stele=stele, palm=palm, reeds=reeds, lotus_pads=lotus_pads, rock=rock, rock_big=rock_big, rubble=rubble,
    bones=bones, scarab=scarab, name=name_tag, shard=shard, ankh=ankh, scroll=scroll, skiff=skiff, barque=barque, serpent_barque=serpent_barque, boat_wreck=boat_wreck, scaffold=scaffold, sledge=sledge, sun_pillar=sun_pillar, pyramidion=pyramidion, vent=vent, flame=flame, barley=barley, sundisk=sundisk).items()}

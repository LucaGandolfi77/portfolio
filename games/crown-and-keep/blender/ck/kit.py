"""Medieval building kit: every call adds pieces that can be raised one by one during construction."""
import math
import random
import numpy as np
from .geo import Geo, Tint, PLAIN, TEAM, GLOW, METAL, TEAMDARK, LEAF, shade
from .rig import rx, ry, rz

STATIC, SCAFFOLD, FLAG, SAIL, SWAY, STOCK, DOOR, CROP = range(8)
PLASTER, PLASTER2, BEAM, BEAM2, PLANK, THATCH, STONE, STONE_D, SHINGLE, HAY = (Tint(c, s) for c, s in (
    (0xdcc9a0, 'plaster'), (0xcdb68b, 'plaster'), (0x5d3f28, 'wood'), (0x74512f, 'wood'), (0x92683e, 'wood'), (0xb58e4c, 'thatch'), (0x9b978c, 'stone'), (0x77746d, 'stone'), (0x7a4a34, 'shingle'), (0xcda750, 'thatch')))
IRON, STEEL, BRASS, ROPE, DARK = 0x5f656b, 0x9aa3ab, 0xc79a45, 0xc7ae7c, 0x2a211b
WHITE = 0xffffff


def T(x=0, y=0, z=0, r=None):
    m = np.eye(4)
    m[:3, 3] = (x, y, z)
    if r is not None:
        m[:3, :3] = r
    return m


def paved(c):
    return Tint(c, 'paving')


class Kit(Geo):
    things = True

    def __init__(self, lod=0, seed=1):
        super().__init__(lod)
        self.rng = random.Random(seed)
        self.age = 0

    def tone(self, c, v=.08):
        return shade(c, 1 + self.rng.uniform(-v, v))

    def part_(self, birth, kind=STATIC, pivot=None):
        return self.new_piece(birth, kind, pivot, self.age)

    # ─────────────── masonry and timber ───────────────
    def base(self, w, d, h=.22, x=0, z=0, birth=0.0, tone=STONE):
        """Foundation: a slab with an uneven row of facing stones."""
        self.part_(birth).set(paved(shade(tone, .86)), PLAIN)
        self.box((x, h * .42, z), (w - .10, h * .84, d - .10))
        per = [(-w / 2 + .1, -d / 2 + .1, w - .2, 0), (-w / 2 + .1, d / 2 - .1, w - .2, 0), (-w / 2 + .1, -d / 2 + .1, d - .2, 1), (w / 2 - .1, -d / 2 + .1, d - .2, 1)]
        for k, (a, b, ln, ax) in enumerate(per):
            self.part_(birth + .015 + .01 * k)
            n = max(2, int(ln / (.62 if not self.lod else 1.3)))
            for i in range(n):
                u = (i + .5) / n * ln
                sx = ln / n - .03
                self.set(self.tone(tone, .10))
                hh = h * self.rng.uniform(.85, 1.08)
                if ax:
                    self.box((x + a, hh / 2, z + b + u), (.24, hh, sx), bevel=.03)
                else:
                    self.box((x + a + u, hh / 2, z + b), (sx, hh, .24), bevel=.03)

    def post(self, x, z, y0, y1, r=.10, birth=.12, tone=BEAM):
        self.part_(birth).set(self.tone(tone, .06), PLAIN)
        self.box((x, (y0 + y1) / 2, z), (r * 2, y1 - y0, r * 2), bevel=.028)

    def frame(self, w, d, y0, y1, x=0, z=0, birth=.12, bays=2, dbays=2, fill=PLASTER, stone=False, door=None, windows=(), braces=True):
        """A timber-framed storey: posts, sill and plate beams, wattle panels. door: ('front'|'left'..., offset, width, height)."""
        hw, hd = w / 2, d / 2
        if not stone:
            for i, (px, pz) in enumerate([(-hw, -hd), (hw, -hd), (hw, hd), (-hw, hd)]):
                self.post(x + px, z + pz, y0, y1, .11, birth + .012 * i)
        sides = [('front', 0, hd, w, 0, bays), ('back', 0, -hd, w, 180, bays), ('right', hw, 0, d, 90, dbays), ('left', -hw, 0, d, -90, dbays)]
        for si, (name, cx, cz, ln, rot, nb) in enumerate(sides):
            m = T(x + cx, 0, z + cz, ry(rot))
            keep = self.xf
            self.xf = keep @ m
            b = birth + .06 + .03 * si
            if not stone:
                self.part_(b).set(self.tone(BEAM, .06), PLAIN)
                self.box((0, y1 - .07, .02), (ln, .16, .20), bevel=.026), self.box((0, y0 + .06, .02), (ln, .12, .19), bevel=.022)
                for i in range(1, nb):
                    self.box((-ln / 2 + ln * i / nb, (y0 + y1) / 2, .02), (.13, y1 - y0, .18))
            self.part_(b + .05).set(fill, PLAIN)
            if stone:
                rows = 3 if not self.lod else 1
                self.set(shade(fill, 1.22) if not self.lod else paved(shade(fill, 1.1))).box((0, (y0 + y1) / 2, -.05), (ln, y1 - y0, .22))
                if not self.lod:
                    for r in range(rows * 2):
                        n = max(2, int(ln / .55))
                        yy = y0 + (y1 - y0) * (r + .5) / (rows * 2)
                        for i in range(n + (r % 2)):
                            if self.rng.random() < .10:
                                continue
                            u = -ln / 2 + ln * (i + (.5 if r % 2 == 0 else 0)) / n
                            u = max(-ln / 2 + .22, min(ln / 2 - .22, u))
                            hw_, hh_ = ln / n * .46, (y1 - y0) / (rows * 2) * .43
                            holes = [(o, wy, ww / 2 + .08, wh / 2 + .08) for nm, o, wy, ww, wh in windows if nm == name]
                            if door and door[0] == name:
                                holes.append((door[1], y0 + door[3] / 2, door[2] / 2 + .1, door[3] / 2 + .1))
                            if any(abs(u - o) < hw_ + a and abs(yy - wy) < hh_ + c for o, wy, a, c in holes):
                                continue
                            self.set(self.tone(fill, .12)).box((u, yy, .06), (ln / n * .92, (y1 - y0) / (rows * 2) * .86, .07))
            else:
                self.set(fill).box((0, (y0 + y1) / 2, -.03), (ln, y1 - y0 - .1, .10))
                if braces and not self.lod:
                    self.set(self.tone(BEAM2, .06))
                    bw = ln / nb
                    for i in range(nb):
                        s = 1 if i < nb / 2 else -1
                        c = -ln / 2 + bw * (i + .5)
                        L = math.hypot(bw * .8, (y1 - y0) * .8)
                        self.box((c, (y0 + y1) / 2, .03), (.09, L, .09), rot=rz(-s * math.degrees(math.atan2(bw * .8, (y1 - y0) * .8))))
            if door and door[0] == name:
                _, off, dw, dh = door
                self.part_(b + .1).set(self.tone(BEAM, .05), PLAIN)
                for s in (1, -1):
                    self.box((off + s * (dw / 2 + .05), y0 + dh / 2, .06), (.12, dh, .20))
                self.box((off, y0 + dh + .05, .06), (dw + .3, .14, .24))
                self.set(DARK).box((off, y0 + dh / 2, .025), (dw, dh, .03))
                leaves = 2 if dw > .9 else 1
                for s in ((1, -1) if leaves == 2 else (1,)):
                    hinge = off + s * dw / 2
                    piv = (self.xf @ np.array([hinge, y0, .07, 1]))[:3]
                    self.part_(b + .16, DOOR, tuple(piv)).set(self.tone(PLANK, .08), PLAIN)
                    lw = dw / leaves
                    self.box((hinge - s * lw / 2, y0 + dh / 2, .075), (lw - .03, dh - .03, .05))
                    self.set(IRON, METAL)
                    for yy in (.25, .75):
                        self.box((hinge - s * lw * .42, y0 + dh * yy, .108), (lw * .7, .05, .02))
            for wn in windows:
                if wn[0] != name:
                    continue
                _, off, wy, ww, wh = wn
                self.part_(b + .12).set(DARK, PLAIN).box((off, wy, .03), (ww, wh, .05))
                self.set(self.tone(BEAM, .05)).box((off, wy - wh / 2 - .04, .06), (ww + .16, .08, .16)), self.box((off, wy + wh / 2 + .03, .06), (ww + .12, .07, .13))
                if not self.lod:
                    self.box((off, wy, .06), (.05, wh, .06))
                    self.set(WHITE, TEAMDARK)
                    for s in (1, -1):
                        self.box((off + s * (ww / 2 + .12), wy, .07), (.20, wh, .04))
            self.xf = keep

    def gable(self, w, d, y0, rise, x=0, z=0, rot=0, over=.28, birth=.62, color=THATCH, courses=4, fill=PLASTER, trim=True, thick=.16, hip=0.0, ends=True):
        """Pitched roof, ridge along local X. Raised as rafters, then course by course."""
        keep = self.xf
        self.xf = keep @ T(x, y0, z, ry(rot))
        hw, hd = w / 2, d / 2
        L = math.hypot(hd, rise)
        ang = math.degrees(math.atan2(rise, hd))
        if ends:
            self.part_(birth - .05).set(fill, PLAIN)
            for s in (1, -1):
                a = [self.vert((s * (hw - .04), 0, -hd)), self.vert((s * (hw - .04), 0, hd)), self.vert((s * (hw - .04), rise * .97, 0))]
                self.face(*(reversed(a) if s > 0 else a))
                a = [self.vert((s * (hw - .14), 0, -hd)), self.vert((s * (hw - .14), 0, hd)), self.vert((s * (hw - .14), rise * .97, 0))]
                self.face(*(a if s > 0 else reversed(a)))
                self.set(BEAM)
                self.box((s * hw, rise * .45, 0), (.10, rise * .9, .12)), self.box((s * hw, .06, 0), (.12, .13, d))
                self.set(fill)
        self.part_(birth).set(BEAM2, PLAIN)     # rafters, soon hidden by the covering
        for i in range(4):
            xx = -hw + w * (i + .5) / 4
            for s in (1, -1):
                self.box((xx, rise / 2, s * hd / 2), (.08, .07, L), rot=rx(s * ang))
        n = courses if not self.lod else max(2, courses // 2)
        seg = max(3, int(w / .7)) if not self.lod else 2
        for c in range(n):
            self.part_(birth + .05 + .20 * c / n)
            t0, t1 = c / n, (c + 1) / n
            for s in (1, -1):
                lift = thick
                rows = []
                for t, h in ((t0 - (.34 / L if c == 0 else .10), lift + .05), (t1, lift)):
                    row = []
                    for i in range(seg + 1):
                        u = i / seg
                        jag = self.rng.uniform(-.05, .05) if t < t1 and not self.lod else 0
                        zz = hd * (1 - t) * s + s * jag
                        yy = rise * t + h * math.cos(math.radians(ang)) - abs(jag) * .3
                        inset = hip * t * hw
                        row.append((-(hw + over) + inset + (2 * (hw + over) - 2 * inset) * u, yy, zz + s * h * math.sin(math.radians(ang))))
                    rows.append(row)
                base = self.tone(color, .05)
                top = [[self.vert(q, color=shade(base, self.rng.uniform(.92, 1.08) * (.9 if r == 0 else 1.0))) for q in row] for r, row in enumerate(rows)]
                bot = [self.vert((q[0], q[1] - .13, q[2] - s * .05), color=shade(base, .62)) for q in rows[0]]
                for i in range(seg):
                    f = (top[0][i], top[0][i + 1], top[1][i + 1], top[1][i])
                    g = (bot[i], bot[i + 1], top[0][i + 1], top[0][i])
                    self.face(*(f if s > 0 else reversed(f))), self.face(*(g if s > 0 else reversed(g)))
                if c == 0:
                    under = [self.vert((q[0], q[1] - .10, q[2] - s * .06), color=shade(base, .45)) for q in rows[0]]
                    ut = [self.vert((q[0] * .98, rise - .05, 0), color=shade(base, .45)) for q in (rows[0][0], rows[0][-1])]
                    f = (under[0], ut[0], ut[1], under[-1])
                    self.face(*(f if s > 0 else reversed(f)))
                # closed gable edge
                for e, i in ((1, seg), (-1, 0)):
                    a, b = rows[0][i], rows[1][i]
                    q = [self.vert(v_, color=shade(base, .7)) for v_ in (a, b, (b[0], b[1] - .15, b[2]), (a[0], a[1] - .15, a[2]))]
                    self.face(*(q if (e * s) < 0 else reversed(q)))
        self.part_(birth + .27)
        if trim:
            self.set(WHITE, TEAM)
        else:
            self.set(shade(color, .78), PLAIN)
        self.box((0, rise + thick + .05, 0), (2 * (hw + over) * (1 - hip) + .02, .13, .30), bevel=.045)
        self.xf = keep

    def flag(self, x, z, y0, h, birth=.96, size=(.95, .5), age=None):
        keep_age = self.age
        if age is not None:
            self.age = age
        self.part_(birth).set(BEAM2, PLAIN).tube((x, y0, z), (x, y0 + h, z), .045, .035, n=6)
        self.set(BRASS, METAL).ball((x, y0 + h + .05, z), .07, n=6, m=3)
        w, k = size
        self.part_(birth + .01, FLAG, (x, y0 + h - k / 2, z)).set(WHITE, TEAM)
        n = 5 if not self.lod else 3
        for o in (.004, -.004):
            top = [self.vert((x + w * i / n, y0 + h - .04 - .05 * i / n, z + o)) for i in range(n + 1)]
            bot = [self.vert((x + w * i / n, y0 + h - .04 - k + (.05 * i / n if i < n else .16), z + o)) for i in range(n + 1)]
            for i in range(n):
                f = (bot[i], bot[i + 1], top[i + 1], top[i])
                self.face(*(f if o > 0 else reversed(f)))
        self.age = keep_age

    def banner(self, x, y, z, w=.5, h=1.1, rot=0, birth=.95, age=None):
        """Cloth hanging flat against a wall."""
        keep_age, keep = self.age, self.xf
        if age is not None:
            self.age = age
        self.xf = keep @ T(x, y, z, ry(rot))
        piv = tuple((self.xf @ np.array([0, 0, 0, 1]))[:3])
        self.part_(birth, FLAG if False else STATIC, piv).set(BEAM, PLAIN).box((0, .03, .02), (w + .14, .06, .06))
        self.set(WHITE, TEAM)
        ids = [self.vert(q) for q in ((-w / 2, 0, .035), (-w / 2, -h, .06), (0, -h + .16, .06), (w / 2, -h, .06), (w / 2, 0, .035))]
        self.face(ids[0], ids[1], ids[2]), self.face(ids[0], ids[2], ids[4]), self.face(ids[2], ids[3], ids[4])
        self.set(BRASS, PLAIN).box((0, -h * .42, .062), (w * .34, w * .34, .012), rot=rz(45))
        self.xf, self.age = keep, keep_age

    def barrel(self, x, z, y=0, s=1.0, birth=.93):
        self.part_(birth).set(self.tone(PLANK, .1), PLAIN)
        self.loft([dict(c=(x, y, z), r=.17 * s), dict(c=(x, y + .25 * s, z), r=.215 * s), dict(c=(x, y + .5 * s, z), r=.17 * s)], n=8)
        self.set(IRON, METAL)
        for yy in (.12, .38):
            self.loft([dict(c=(x, y + (yy - .02) * s, z), r=.207 * s), dict(c=(x, y + (yy + .02) * s, z), r=.207 * s)], n=8, cap0=False, cap1=False)

    def crate(self, x, z, y=0, s=.42, rot=0, birth=.93, color=PLANK):
        self.part_(birth).set(self.tone(color, .1), PLAIN).box((x, y + s / 2, z), (s, s, s), rot=ry(rot), bevel=.02)
        if not self.lod:
            self.set(shade(color, .7)).box((x, y + s / 2, z), (s * 1.03, s * .14, s * 1.03), rot=ry(rot))

    def sack(self, x, z, y=0, s=1.0, birth=.94, color=0xb59a6b):
        self.part_(birth).set(self.tone(color, .08), PLAIN)
        self.loft([dict(c=(x, y, z), r=(.16 * s, .13 * s)), dict(c=(x, y + .13 * s, z), r=(.19 * s, .16 * s)), dict(c=(x, y + .30 * s, z), r=(.10 * s, .09 * s)), dict(c=(x, y + .38 * s, z), r=(.07 * s, .06 * s))], n=7)

    def logs(self, x, z, y=0, n=3, ln=1.6, r=.15, rot=0, birth=.92, stock=False):
        keep = self.xf
        self.xf = keep @ T(x, y, z, ry(rot))
        k = 0
        for row in range(n):
            for i in range(n - row):
                self.part_(birth if not stock else .1 + k * .13, STOCK if stock else STATIC)
                c = self.tone(0x80583a, .12)
                zz, yy = (i - (n - row - 1) / 2) * r * 2.02, r + row * r * 1.75
                self.set(c, PLAIN).tube((-ln / 2, yy, zz), (ln / 2, yy, zz), r, r * .94, n=7, caps=False)
                self.set(0xd2ab74)
                for s in (1, -1):
                    self.tube((s * (ln / 2 - .005), yy, zz), (s * (ln / 2 + .005), yy, zz), r * .95, r * .95, n=7)
                k += 1
        self.xf = keep

    def fence(self, a, b, h=.55, birth=.9, tone=BEAM2):
        a, b = np.array(a, float), np.array(b, float)
        L = np.linalg.norm(b - a)
        n = max(1, int(round(L / .85)))
        self.part_(birth)
        ang = math.degrees(math.atan2(b[0] - a[0], b[1] - a[1]))
        for i in range(n + 1):
            q = a + (b - a) * i / n
            self.set(self.tone(tone, .1), PLAIN).box((q[0], h / 2, q[1]), (.09, h * self.rng.uniform(.95, 1.12), .09), rot=ry(ang))
        c = (a + b) / 2
        for yy in (.42, .82):
            self.set(self.tone(tone, .1)).box((c[0], h * yy, c[1]), (.05, .08, L), rot=ry(ang))

    def scaffold(self, w, d, h, birth=.10):
        """Poles, planks and a ladder that stand only while the building is going up."""
        hw, hd = w / 2 + .32, d / 2 + .32
        self.age = 0
        for i, (x, z) in enumerate([(-hw, hd), (0, hd), (hw, hd), (hw, -hd), (-hw, -hd)]):
            self.part_(birth + .02 * i, SCAFFOLD).set(self.tone(0xa57c4a, .08), PLAIN).tube((x, 0, z), (x, h, z), .05, .045, n=5)
        self.part_(birth + .14, SCAFFOLD).set(self.tone(0xa57c4a, .08), PLAIN)
        for y in (h * .5, h * .92):
            self.tube((-hw - .15, y, hd), (hw + .15, y, hd), .035, .035, n=4), self.tube((hw, y, hd + .15), (hw, y, -hd - .15), .035, .035, n=4)
        self.part_(birth + .22, SCAFFOLD).set(0xb98f58, PLAIN).box((0, h * .5 + .05, hd - .13), (hw * 2, .05, .30)), self.box((hw - .13, h * .5 + .05, 0), (.30, .05, hd * 2))
        self.part_(birth + .28, SCAFFOLD).set(0x8f683d, PLAIN)
        for s in (-.17, .17):
            self.tube((-hw * .5 + s, 0, hd + .5), (-hw * .5 + s, h * .62, hd + .08), .03, .03, n=4)
        for i in range(1, 6):
            t = i / 6
            self.box((-hw * .5, h * .62 * t, hd + .5 - .42 * t), (.36, .035, .035))

    def hearth(self, x, z, y0, y1, s=.42, birth=.7):
        self.part_(birth).set(self.tone(STONE, .05), PLAIN).box((x, (y0 + y1) / 2, z), (s, y1 - y0, s), taper=(.8, .8), bevel=.035)
        self.set(STONE_D).box((x, y1 + .03, z), (s * 1.0, .10, s * 1.0), bevel=.03)
        self.set(DARK).box((x, y1 + .085, z), (s * .5, .02, s * .5))

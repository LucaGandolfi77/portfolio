"""Personaggi di Seta e Silicio: anatomia comune e guardaroba di ognuno."""
import math
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from people_lib import (Person, V, chain, disc, ell, lin, loft, noise, rbox, rotate, smax, smin,  # noqa: E402
                        flower, smooth, spline, stroke, sub)

F = np.float32


def mirror(p):
    """Il corpo è simmetrico: si modella il lato sinistro (x > 0)."""
    q = p.copy()
    q[..., 0] = np.abs(q[..., 0])
    return q


class Body:
    """Misure e ossa di una persona. `s` altezza, `wide` corporatura, `stoop` schiena curva."""

    def __init__(self, cid, s=1.0, wide=1.0, stoop=0.0, head=1.0, skin=0xF4D3B8, hair=0x221F22, extra=None):
        self.s, self.wide, self.stoop, self.hs = s, wide, stoop, head
        self.skin, self.hair = lin(skin), lin(hair)
        sh = 0.150 * wide
        st = stoop
        J = {
            "hips": (None, (0, .88, 0)), "spine": ("hips", (0, 1.00, 0)), "chest": ("spine", (0, 1.13, -.006 + st * .3)),
            "neck": ("chest", (0, 1.305, -.012 + st)), "head": ("neck", (0, 1.385, st * 1.35)),
            "lids": ("head", (0, 0, 0)), "gaze": ("lids", (0, 0, 0)), "brow": ("head", (0, 0, 0)),
            "jaw": ("head", (0, 0, 0)), "mouth": ("head", (0, 0, 0)),
        }
        for side, k in (("L", 1), ("R", -1)):
            J["arm" + side] = ("chest", (k * sh, 1.255, -.010 + st * .8))
            J["fore" + side] = ("arm" + side, (k * (sh + .128), 1.050, -.006 + st * .8))
            J["hand" + side] = ("fore" + side, (k * (sh + .238), .872, .008 + st * .8))
            J["leg" + side] = ("hips", (k * .078 * wide, .86, 0))
            J["shin" + side] = ("leg" + side, (k * .082 * wide, .475, .008))
            J["foot" + side] = ("shin" + side, (k * .084 * wide, .085, -.006))
        for b, (par, q) in (extra or {}).items():
            J[b] = (par, q)
        self.H = V(0, 1.475, .004 + st * 1.5)          # centro della testa
        f = lambda x, y, z: tuple(self.H * s + V(x, y, z) * head * s)
        J["lids"] = ("head", f(0, .001, .09)); J["gaze"] = ("lids", f(0, .001, .09))
        J["brow"] = ("head", f(0, .03, .09)); J["jaw"] = ("head", f(0, -.055, .09)); J["mouth"] = ("head", f(0, -.063, .09))
        done = ("lids", "gaze", "brow", "jaw", "mouth")
        self.J = {b: (par, q if b in done else tuple(c * s for c in q)) for b, (par, q) in J.items()}
        self.p = Person(cid, self.J)
        self.id = cid
        self.face_sdf = None

    # le forme si scrivono in misure "di Mei"; S le porta alla statura vera
    def S(self, f):
        return lambda p: f(p / self.s) * self.s

    def to_head(self, p):
        return (p - self.H) / self.hs

    def solid(self, f, lo, hi, voxel, tris, color, weight, mat="soft", ao=True):
        s = self.s
        return self.p.solid(self.S(f), np.array(lo) * s, np.array(hi) * s, voxel * s, tris,
                            lambda v, n: color(v / s, n), lambda v: weight(v / s), mat, ao)

    def hsolid(self, f, lo, hi, voxel, tris, color, weight=None, mat="soft", ao=True):
        """Solido nel riferimento della testa."""
        H, h = self.H, self.hs
        return self.solid(lambda p: f(self.to_head(p)) * h, H + V(*lo) * h, H + V(*hi) * h, voxel * h, tris,
                          lambda v, n: color(self.to_head(v), n),
                          (lambda v: weight(self.to_head(v))) if weight else (lambda v: {"head": np.ones(len(v), F)}), mat, ao)

    # ------------------------------------------------------------ viso

    def head(self, jaw=1.0, chin=0.0, cheek=1.0, nose=1.0, age=0.0, brow_c=None, brow_w=.0028, lip=0xB9655A,
             iris=0x3A2418, lashes=1.0, eye=1.0, smile=1.0, tris=2300, brow_arch=.004):
        def f(p):
            q = mirror(p)
            d = ell(p, (0, .028, -.014), (.097, .108, .107))
            d = smin(d, ell(p, (0, -.036, .020), (.077 * jaw, .088, .079)), .05)
            d = smin(d, ell(p, (0, -.100 - chin, .056), (.027 * jaw, .020, .024)), .040)
            d = smin(d, ell(q, (.045, -.036, .056), (.034 * cheek, .031, .032)), .032)
            d = sub(d, ell(q, (.042, .004, .124), (.031, .019, .026)), .034)               # orbite
            d = smin(d, chain(p, [(0, .016, .088, .007), (0, -.012, .101, .0085), (0, -.030, .109, .0098 * nose)]), .017)
            d = smin(d, ell(q, (.0092 * nose, -.0340, .101), (.0062, .0054, .0076)), .010)
            d = smin(d, ell(p, (0, -.063, .092), (.021, .0085, .010)), .014)                  # labbra
            if age:                                                                       # pieghe del sorriso, borse
                d = sub(d, chain(q, [(.020, -.036, .108, .0022), (.031, -.054, .100, .0022), (.034, -.072, .088, .0015)]), .010 * age)
                d = smin(d, ell(q, (.041, -.017, .086), (.017, .006, .008)), .012 * age)
                d = smin(d, ell(q, (.046, -.075, .062), (.020, .020, .020)), .03 * age)
            ear = ell(rotate(q, (.098, -.008, -.010), ry=.35, rz=-.12), (0, 0, 0), (.0115, .030, .019))
            ear = sub(ear, ell(rotate(q, (.108, -.006, -.002), ry=.35, rz=-.12), (0, 0, 0), (.007, .019, .011)), .006)
            d = smin(d, ear, .010)
            st = self.stoop
            d = smin(d, chain(p, [(0, -.06, -.022, .046), (0, -.125, -.030 - st * .15, .043), (0, -.215, -.026 - st * .9, .052)]), .030)
            return d
        self.face_sdf = f
        skin = self.skin
        blush, deep = lin(0xD9826C), lin(0xB97A58)

        def color(q, n):
            c = np.tile(skin, (len(q), 1))
            g = lambda x, y, sx, sy: np.exp(-(((np.abs(q[:, 0]) - x) / sx) ** 2 + ((q[:, 1] - y) / sy) ** 2)) * (q[:, 2] > .02)
            mix = lambda c, k, w: c + (k - c) * w[:, None]
            c = mix(c, blush, .42 * g(.053, -.030, .026, .022))
            c = mix(c, blush, .22 * g(0, -.032, .012, .010))
            c = mix(c, deep, .22 * g(.042, .012, .026, .014))
            c = mix(c, blush, .25 * smooth(.094, .110, np.abs(q[:, 0])))
            c = mix(c, deep, .16 * smooth(-.10, -.16, q[:, 1]))
            if age:
                c = mix(c, deep, .10 * age * (noise(q, 90) > .45))
            return c

        def w(q):
            y = q[:, 1]
            h = smooth(-.165, -.085, y)
            ch = 1 - smooth(-.21, -.165, y)
            return {"head": h, "chest": ch, "neck": np.clip(1 - h - ch, 0, 1)}
        self.hsolid(f, (-.13, -.21, -.14), (.13, .15, .14), .0036, tris, color, w)

        # occhi e bocca, dipinti sul viso
        st = self.S(lambda p: f(self.to_head(p)) * self.hs)
        k = self.hs * self.s
        H = self.H * self.s

        def put(uvt, color, bone, lift, mat="soft"):
            uv, tr = uvt
            uv = [(H[0] + x * k, H[1] + y * k) for x, y in uv]
            self.p.decal(st, uv, tr, color, {bone: 1.0}, lift * k, mat, z0=H[2] + .14 * k)
        ir = lin(iris)
        bc = self.hair if brow_c is None else lin(brow_c)
        dark = lin(0x2A1B18)
        for m in (1, -1):
            ex, ey, rx, ry = m * .0405, .001, .0185 * eye, .0122 * eye
            put(disc(ex, ey, rx, ry, 3, 26, 2.15, m * .06), lin(0xF3EBE0), "lids", .0009)
            put(disc(ex - m * .0008, ey - .0002, .0101 * eye, .0109 * eye, 2, 22), ir * .55, "gaze", .0014)
            put(disc(ex - m * .0008, ey - .0016, .0080 * eye, .0080 * eye, 2, 20), ir * 1.9, "gaze", .0017)
            put(disc(ex - m * .0008, ey, .0049 * eye, .0053 * eye, 2, 18), lin(0x120C0C), "gaze", .0020)
            put(disc(ex + .0030, ey + .0040, .0027, .0029, 1, 12), lin(0xFFFFFF), "gaze", .0024)
            put(disc(ex - .0036, ey - .0040, .0013, .0013, 1, 10), lin(0xD8C4B4), "gaze", .0024)
            up = [(ex - m * rx * 1.02, ey - .0022, .0006), (ex - m * rx * .55, ey + ry * .80, .0015 * lashes),
                  (ex, ey + ry * 1.02, .0019 * lashes), (ex + m * rx * .62, ey + ry * .80, .0021 * lashes),
                  (ex + m * rx * 1.12, ey + .0006 + .001 * lashes, .0008)]
            put(stroke(up), dark, "lids", .0027)
            lo = [(ex - m * rx * .7, ey - ry * .78, .0003), (ex + m * rx * .2, ey - ry * 1.02, .0007),
                  (ex + m * rx * .95, ey - ry * .42, .0004)]
            put(stroke(lo), skin * lin(0xB08A78), "lids", .0016)
            cr = [(ex - m * rx * .75, ey + ry * 1.25, .0003), (ex, ey + ry * 1.62, .0007), (ex + m * rx * .95, ey + ry * 1.05, .0003)]
            put(stroke(cr), skin * lin(0xC89A84), "head", .0010)
            b = [(m * .0205, .0285, brow_w * .55), (m * .034, .0305 + brow_arch, brow_w * .85), (m * .050, .0290 + brow_arch, brow_w * .75),
                 (m * .065, .0215, .0005)]
            put(stroke(b), bc, "brow", .0014)
            if age:                                            # segni dipinti dell'età
                line = skin * lin(0xCFB09C) * .8 + lin(0x8F705A) * .2
                for pts in ([(m * .060, .004, .0002), (m * .070, .008, .0007), (m * .078, .014, .0002)],
                            [(m * .061, -.001, .0002), (m * .072, -.002, .0007), (m * .080, .000, .0002)],
                            [(m * .060, -.006, .0002), (m * .069, -.012, .0006), (m * .076, -.018, .0002)],
                            [(m * .022, -.036, .0003), (m * .0305, -.050, .0010), (m * .0325, -.066, .0003)],
                            [(m * .027, -.0165, .0002), (m * .040, -.0200, .0007), (m * .053, -.0165, .0002)],
                            [(m * .004, .052, .0002), (m * .024, .0545, .0006), (m * .045, .051, .0002)],
                            [(m * .003, .063, .0002), (m * .020, .0655, .0005), (m * .038, .062, .0002)]):
                    put(stroke(pts, 4), line, "head", .0011)
        lc = lin(lip)
        c = .0030 * smile
        put(disc(0, -.0650, .0115, .0075, 2, 20), lin(0x4A1D1E), "mouth", .0012)
        put(stroke([(-.0185, -.0617 + c, .0003), (-.0080, -.0606, .0019), (0, -.0612, .0015), (.0080, -.0606, .0019),
                    (.0185, -.0617 + c, .0003)]), lc * .92, "head", .0020)
        put(stroke([(-.0150, -.0640 + c * .8, .0003), (-.0070, -.0664, .0021), (0, -.0670, .0026), (.0070, -.0664, .0021),
                    (.0150, -.0640 + c * .8, .0003)]), lc * 1.06, "jaw", .0018)
        put(stroke([(-.0208, -.0612 + c * 1.35, .0004), (-.0100, -.0634, .0007), (0, -.0639, .0007), (.0100, -.0634, .0007),
                    (.0208, -.0612 + c * 1.35, .0004)]), lin(0x6E2F2C), "head", .0023)

    # ------------------------------------------------------------ mani, gambe, scarpe

    def arm_axis(self):
        a, b, c = (V(*self.J[j][1]) / self.s for j in ("armL", "foreL", "handL"))
        return a, b, c

    def hands(self, tris=1500, size=1.0, mat="soft", col=None, cuff=None):
        a, b, c = self.arm_axis()
        d = (c - b) / np.linalg.norm(c - b)            # verso le dita
        z = V(0, 0, 1)
        z = z - d * (z @ d); z /= np.linalg.norm(z)     # verso il pollice
        n = np.cross(d, z)                            # palmo verso il corpo
        n = n if n[0] < 0 else -n
        B = np.stack([n, d, z], -1)                    # x palmo, y dita, z pollice

        def f(p):
            q = ((mirror(p) - c) @ B) / size
            h = ell(q, (0, .040, .001), (.0125, .034, .029))
            h = smin(h, chain(q, [(0, -.035, 0, .0235), (0, .012, 0, .0200)]), .018)
            for k, (z0, ln) in enumerate(((.0215, .056), (.0072, .064), (-.0072, .060), (-.0205, .047))):
                r = .0072 if k < 3 else .0064
                h = smin(h, chain(q, [(0, .058, z0, r), (.004, .058 + ln * .5, z0 * 1.04, r * .97),
                                      (.017, .058 + ln * .97, z0 * .98, r * .84)], 3), .0055)
            return smin(h, chain(q, [(.002, .018, .022, .0105), (.007, .045, .041, .0088), (.014, .070, .043, .0072)], 3), .010) * size
        s = c + d * .06
        skin = self.skin if col is None else lin(col)
        tip = lin(0xD88E76)

        def color(v, nn):
            u = (mirror(v) - c) @ d
            return skin + (tip - skin) * (.30 * smooth(.09, .13, u))[:, None] if col is None else np.tile(skin, (len(v), 1))

        def w(v):
            u = (mirror(v) - c) @ d
            h = smooth(-.03, .012, u)
            L = v[:, 0] > 0
            return {"handL": h * L, "foreL": (1 - h) * L, "handR": h * ~L, "foreR": (1 - h) * ~L}
        for sgn in (1, -1):
            lo, hi = np.minimum(c - .04 * d, s) - .075, np.maximum(c - .04 * d, s) + .075
            if sgn < 0:
                lo[0], hi[0] = -hi[0], -lo[0]
            self.solid(f, lo, hi, .0032, tris // 2, color, w, mat)

    def w_leg(self, v, skirt=0.0):
        y, L = v[:, 1], smooth(-.02, .02, v[:, 0])
        hip = smooth(.80, .92, y)
        shin = 1 - smooth(.435, .515, y)
        foot = 1 - smooth(.065, .115, y)
        t = {"hips": hip}
        for s, m in (("L", L), ("R", 1 - L)):
            t["leg" + s] = m * (1 - hip) * (1 - shin)
            t["shin" + s] = m * shin * (1 - foot)
            t["foot" + s] = m * foot
        return t

    def trousers(self, col, r=(.088, .078, .064, .060, .058), end=.095, tris=1500, mat="soft", folds=1.0, cuff=None, top=None):
        w = self.wide

        def f(p):
            q = mirror(p)
            d = chain(q, [(.070 * w, .82, .0, r[0]), (.080 * w, .68, .004, r[1]), (.083 * w, .475, .010, r[2]),
                          (.084 * w, .27, .000, r[3]), (.085 * w, end + .045, -.002, r[4]), (.085 * w, end - .03, -.002, r[4])])
            d = smin(d, ell(p, (0, .885, 0), (.112 * w, .080, .086)), .03)
            d = smax(d, p[..., 1] - (top or .935), .01)
            y = p[..., 1]
            ang = np.arctan2(p[..., 2], q[..., 0] - .083 * w)
            k = np.exp(-((y - .47) / .06) ** 2) * .0032 + np.exp(-((y - end - .05) / .07) ** 2) * .0042
            d = d + folds * k * np.sin(y * 95 + ang * 1.6 + 1.2 * np.sin(ang * 2))
            return smax(d, end - y, .010)
        c = lin(col)

        def color(v, n):
            crease = .92 + .08 * smooth(-.4, .8, n[:, 2]) + .03 * noise(v, 14)
            k = np.tile(c, (len(v), 1)) * crease[:, None]
            if cuff is not None:
                k = np.where((v[:, 1] < end + .03)[:, None], lin(cuff), k)
            return k
        self.solid(f, (-.24 * w, end - .02, -.15), (.24 * w, .99, .15), .0085, tris, color, self.w_leg, mat)

    def shoes(self, col, sole=0xE9E2D2, tris=900, sole_h=.022, toe=1.0, high=0.0, mat="soft", strap=None):
        w = self.wide

        def f(p):
            q = rotate(mirror(p), (.085 * w, 0, -.006), ry=-.14)
            d = chain(q, [(0, .040, -.050, .036), (0, .038, .010, .038), (0, .031, .075, .040 * toe), (0, .026, .112, .031 * toe)],
                      flat=((0, 1, 0), .92))
            d = smin(d, chain(q, [(0, .055, -.030, .036), (0, .105 + high, -.012, .040)]), .03)
            return smax(d, .002 - q[..., 1], .008)
        c, sc = lin(col), lin(sole)

        def color(v, n):
            k = np.where((v[:, 1] < sole_h)[:, None], sc, c)
            if strap is not None:
                q = rotate(mirror(v), (.085 * w, 0, -.006), ry=-.14)
                on = (np.abs(q[:, 2] - .030) < .012) | (q[:, 1] > .098)
                k = np.where((on & (v[:, 1] > sole_h))[:, None], lin(strap), k)
            return k
        self.solid(f, (-.19 * w, -.004, -.12), (.19 * w, .16 + high, .18), .0055, tris, color, self.w_leg, mat)

    # ------------------------------------------------------------ busto con maniche

    def sleeve(self, r=(.060, .049, .045, .043, .047), end=1.0):
        a, b, c = self.arm_axis()
        tip = b + (c - b) * end
        pts = [(*(a + V(-.012, -.010, .002)), r[0]), (*((a + b) / 2 + V(.004, .004, 0)), r[1]), (*b, r[2]),
               (*((b + tip) / 2), r[3]), (*tip, r[4])]
        ax = (tip - b) / np.linalg.norm(tip - b)

        def f(p):
            q = mirror(p)
            d = chain(q, pts)
            u = (q - b) @ ax
            up = (b - a) / np.linalg.norm(b - a)
            t = (q - b) @ up
            ang = np.arctan2(q[..., 2] - b[2], q[..., 0] - b[0])
            d = d + .0034 * np.exp(-(t / .055) ** 2) * np.sin(t * 150 + 1.5 * np.sin(ang)) \
                + .0022 * np.exp(-((u - np.linalg.norm(tip - b) + .05) / .05) ** 2) * np.sin(u * 140 + ang)
            return smax(d, (q - tip) @ ax, .007)
        return f

    def w_top(self, torso, sleeve, skirt=.55, knee=0.0):
        a, b, c = self.arm_axis()
        up = (b - a) / np.linalg.norm(b - a)

        def w(v):
            y = v[:, 1]
            q = mirror(v)
            arm = np.zeros(len(v), F) if sleeve is None else \
                1 / (1 + np.exp(np.clip((sleeve(v) - torso(v)) / .010, -30, 30)))
            arm = arm * smooth(-.045, .055, (q - a) @ up)
            fore = smooth(-.035, .035, (q - b) @ up)
            ch = smooth(1.02, 1.16, y)
            hi = 1 - smooth(.90, 1.03, y)
            nk = smooth(1.285, 1.33, y) * .7
            L = smooth(-.07, .07, v[:, 0])
            sk = skirt * (1 - smooth(.70, .90, y))
            kn = knee * (1 - smooth(.36, .60, y))
            body = 1 - arm
            t = {"chest": body * ch * (1 - nk), "neck": body * ch * nk, "spine": body * np.clip(1 - ch - hi, 0, 1),
                 "hips": body * hi * (1 - sk)}
            for s, m in (("L", L), ("R", 1 - L)):
                t["leg" + s] = body * hi * sk * m * (1 - kn)
                t["shin" + s] = body * hi * sk * m * kn
                side = (v[:, 0] > 0) if s == "L" else (v[:, 0] <= 0)
                t["arm" + s] = arm * (1 - fore) * side
                t["fore" + s] = arm * fore * side
            return t
        return w

    def top(self, rows, col, sleeve=None, tris=3000, k=.05, hem=0.0, hem_n=7, color=None, skirt=.55, knee=0.0,
            open_front=None, voxel=.0085, mat="soft", grow=0.0):
        st = self.stoop
        rows = [(y, cx, cz + st * smooth(.98, 1.30, y), rx * self.wide, rz, e) for y, cx, cz, rx, rz, e in rows]
        T0 = lambda p: loft(p, rows)
        bot = min(r[0] for r in rows)

        def T(p):
            d = T0(p)
            y = p[..., 1]
            th = np.arctan2(p[..., 0], p[..., 2])
            low = 1 - smooth(bot, bot + .26, y)
            d = d + hem * low * np.cos(hem_n * th + 1.1 * np.sin(2 * th)) \
                + .0022 * np.exp(-((y - .985) / .045) ** 2) * np.sin(y * 120 + 2 * np.sin(th * 3))
            if open_front:
                d = sub(d, open_front(p), .006)
            return d - grow
        f = T if sleeve is None else (lambda p: smin(T(p), sleeve(p), k))
        c = lin(col)

        def paint(v, n):
            base = np.tile(c, (len(v), 1)) * (.97 + .05 * noise(v, 11))[:, None]
            return color(v, n, base) if color else base
        x = (.47 if sleeve else .26) * max(1, self.wide)
        self.skirt = skirt
        self.top_w = self.w_top(T, sleeve, skirt, knee)
        self.top_part = self.solid(f, (-x, bot - .02, -.24), (x, 1.36, .26), voxel, tris, paint, self.top_w, mat)
        self.torso, self.body_sdf = f, T
        return f

    def cuffs(self, sleeve, col, length=.030, grow=.0022, tris=360, end=None):
        """Polsino: l'ultimo tratto della manica, appena più largo e di altro colore."""
        a, b, c = self.arm_axis()
        tip = b + (c - b) * end
        ax = (c - b) / np.linalg.norm(c - b)

        def f(p):
            q = mirror(p)
            u = (q - tip) @ ax
            return smax(sleeve(p) - grow, np.maximum(-length - u, u - .004), .004)
        col = lin(col)
        for sgn in (1, -1):
            lo, hi = tip - .085, tip + .075
            if sgn < 0:
                lo[0], hi[0] = -hi[0], -lo[0]
            self.solid(f, lo, hi, .0046, tris // 2, lambda v, n: np.tile(col, (len(v), 1)),
                       lambda v: {"foreL": 1. * (v[:, 0] > 0), "foreR": 1. * (v[:, 0] <= 0)}, ao=False)

    def band(self, f, y0, y1, col, grow=.0022, tris=500, w=None, voxel=.0065, mat="soft"):
        """Fascia orizzontale (orlo, cintura) che ricalca la superficie di f."""
        c = lin(col)
        x = .24 * max(1, self.wide)
        self.solid(lambda p: smax(f(p) - grow, np.maximum(y0 - p[..., 1], p[..., 1] - y1), .004), (-x, y0 - .01, -.22), (x, y1 + .01, .24),
                   voxel, tris, lambda v, n: np.tile(c, (len(v), 1)), w or self.w_top(f, None, self.skirt), mat, ao=False)

    def print_flowers(self, spacing, r, col, keep=None, seed=3):
        s = self.s
        uv, tr = flower(r * s) if r > .006 else disc(0, 0, r * s, r * s, 1, 6)
        self.p.scatter(self.top_part, self.S(self.torso), (uv, tr), spacing * s, lin(col), lambda v: self.top_w(v / s),
                       keep=(lambda v: keep(v / s)) if keep else None, seed=seed)

    def ring(self, f, col, tris=300, lo=(-.12, 1.24, -.12), hi=(.12, 1.38, .12), bone=None, mat="soft", voxel=.0045, w=None):
        """Piccolo pezzo aggiunto (colletto, polsino, cintura)."""
        c = lin(col)
        ww = w or (lambda v: {bone: np.ones(len(v), F)})
        self.solid(f, lo, hi, voxel, tris, lambda v, n: np.tile(c, (len(v), 1)), ww, mat, ao=False)

    def on_torso(self, pts, r, col, tris=200, mat="soft", lift=.0, flat=None):
        """Cordino o bordo che segue la superficie del busto (punti x, y visti di fronte; z>0 davanti)."""
        T = self.torso
        q = spline(pts, 5)
        out = []
        for x, y, side in q:
            while abs(x) > .02 and T(np.array([[x, y, 0]], dtype=F))[0] > -.012:
                x *= .97
            p = np.array([[x, y, .3 if side > 0 else -.3]], dtype=F)
            for _ in range(80):
                p[:, 2] -= np.clip(T(p), -.02, .02) * .8 * (1 if side > 0 else -1)
            out.append((x, y, float(p[0, 2]) + lift * (1 if side > 0 else -1), r))
        P = np.array(out)
        c = lin(col)
        f = lambda p: chain(p, out, 1, flat)
        wt = self.w_top(T, None, .55, 0)
        self.solid(f, P[:, :3].min(0) - r * 2.2, P[:, :3].max(0) + r * 2.2, max(.0022, r * (.55 if not flat else flat[1] * .62)), tris,
                   lambda v, n: np.tile(c, (len(v), 1)), wt, mat, ao=False)


    # ------------------------------------------------------------ aiuti

    def pair(self, f, lo, hi, voxel, tris, color, bone, mat="soft", ao=True):
        """Lo stesso pezzo rigido sui due lati, appeso a bone+L / bone+R."""
        col = color if callable(color) else (lambda v, n, c=lin(color): np.tile(c, (len(v), 1)))
        for sgn, side in ((1, "L"), (-1, "R")):
            a, b = list(lo), list(hi)
            if sgn < 0:
                a[0], b[0] = -hi[0], -lo[0]
            self.solid(lambda p: f(mirror(p)), a, b, voxel, tris, col, lambda v, s=side: {bone + s: np.ones(len(v), F)}, mat, ao)

    def plain(self, f, lo, hi, voxel, tris, col, bone, mat="soft", ao=False):
        c = lin(col)
        self.solid(f, lo, hi, voxel, tris, lambda v, n: np.tile(c, (len(v), 1)), lambda v: {bone: np.ones(len(v), F)}, mat, ao)

    def collar(self, col, tris=700, top=1.348, r=.0575, notch=.012, grow=0.0):
        """Colletto alla coreana, aperto davanti."""
        st = self.stoop

        def f(p):
            ring = loft(p, [(1.285, 0, -.015 + st, r + .010 + grow, r + .005 + grow, 2), (1.318, 0, -.016 + st * 1.1, r + .003 + grow, r + .001 + grow, 2),
                            (top, 0, -.018 + st * 1.2, r + grow, r - .001 + grow, 2)], .005)
            ring = sub(ring, loft(p, [(1.26, 0, -.016 + st, r + .003 + grow, r - .001 + grow, 2),
                                      (top + .015, 0, -.018 + st * 1.2, r - .005 + grow, r - .006 + grow, 2)], .001), .003)
            return sub(ring, ell(p, (0, top + .002, .052 + st * 1.2 + grow), (notch, .036, .03)), .006) if notch else ring
        e = .095 + grow
        self.ring(f, col, tris, (-e, 1.265, -e), (e, top + .015, e + .02), "neck", voxel=.0030)

    def glasses(self, col, rx=.0245, ry=.0190, power=2.4, mat="shell", r=.0017, half=False, arms=True):
        """Occhiali sottili: due cerchi, ponte e stanghette."""
        c = lin(col)
        paint = lambda q, n: np.tile(c, (len(q), 1))
        for m in (1, -1):
            pts = []
            for a in np.linspace(0, math.pi * 2, 17):
                if half and math.sin(a) < -.35:
                    continue
                ca, sa = math.cos(a), math.sin(a)
                x = math.copysign(abs(ca) ** (2 / power), ca) * rx
                y = math.copysign(abs(sa) ** (2 / power), sa) * ry
                pts.append((m * .0410 + x, -.001 + y, .1125 - .28 * max(0, abs(m * .041 + x) - .030), r))
            if half:
                pts.sort(key=lambda t: t[0])
            self.hsolid(lambda q, pts=pts: chain(q, pts, 2), (m * .041 - .030, -.026, .092), (m * .041 + .030, .025, .118), .0014, 260, paint, mat=mat, ao=False)
            if not arms:                                    # i capelli coprono le stanghette
                continue
            self.hsolid(lambda q, m=m: chain(q, [(m * .0655, .004, .1015, r), (m * .092, .005, .055, r), (m * .1055, .002, -.004, r), (m * .106, -.012, -.022, r)], 3),
                        (min(m * .06, m * .112), -.018, -.03), (max(m * .06, m * .112), .012, .107), .0016, 110, paint, mat=mat, ao=False)
        self.hsolid(lambda q: chain(q, [(-.0175, .004, .1125, r), (0, .0085, .1145, r), (.0175, .004, .1125, r)], 3),
                    (-.022, -.002, .107), (.022, .014, .119), .0013, 70, paint, mat=mat, ao=False)


# ---------------------------------------------------------------- capelli

def strands(p, amp=.0016, n=34, seed=0.0):
    """Solchi delle ciocche: rigano la superficie senza spezzarla."""
    a = np.arctan2(p[..., 0], p[..., 2] + .02)
    return amp * np.sin(a * n + 2.2 * np.sin(p[..., 1] * 22 + seed) + seed)


def hair_color(base, light=1.55, centre=(0, .03), streak=.22, freq=34):
    """Ciocche dipinte che corrono verso la nuca, con una fascia di luce in alto."""
    b = base

    def color(q, n):
        a = np.arctan2(q[:, 0] - centre[0], q[:, 1] - centre[1])
        fine = .5 + .5 * np.sin(a * freq + 1.4 * np.sin(q[:, 2] * 24) + .8 * np.sin(a * 7))
        band = np.exp(-((q[:, 1] - .090 - .014 * np.sin(np.arctan2(q[:, 0], q[:, 2]) * 7)) / .026) ** 2)
        k = 1 - streak + streak * 1.5 * fine + .08 * noise(q, 50) + (light - 1) * band * (.55 + .45 * fine)
        return np.clip(b * k[:, None] + (band * .018)[:, None] * V(1.1, 1, .85), 0, 1)
    return color


def cap(p, grow=.010, face=(0, -.050, .118), fr=(.085, .098, .092), low=-.075, k=.016):
    d = ell(p, (0, .030, -.018), (.098 + grow, .109 + grow, .108 + grow))
    d = sub(d, ell(p, face, fr), k)
    return smax(d, low - p[..., 1] - .25 * (p[..., 2] + .05), .020)

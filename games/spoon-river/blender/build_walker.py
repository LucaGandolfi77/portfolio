"""Builds walker.glb: the 1915 Chronicler, lantern-bearer of Oak Hill.

Every large form is one continuous lofted surface with blended bone weights, so cloth bends
instead of hinging. Colour is painted on the vertices; weave, leather grain, strands of
hair, occlusion and polish are baked into the character's own maps (kit.finish_person).
Characters face -Y, Z is up. Positive rx leans the spine forward, swings limbs back, bends knees.
"""
import math
import os
import sys

import bmesh
from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
from kit import finish_person  # noqa: E402
from common import MAT_INDEX, Piece, TAU, action, armature, compact, export, out_dir, reset, rgb, rot  # noqa: E402

BONES = [
    ("root", (0, 0, 0), (0, 0, 0.2), None),
    ("hips", (0, 0, 0.84), (0, 0, 1.02), "root"),
    ("spine", (0, 0, 1.02), (0, 0, 1.38), "hips"),
    ("head", (0, 0, 1.40), (0, 0, 1.68), "spine"),
    ("scarf", (0.05, 0.12, 1.36), (0.07, 0.16, 1.05), "spine"),
    ("arm.L", (0.185, 0, 1.31), (0.235, 0.005, 1.05), "spine"),
    ("forearm.L", (0.235, 0.005, 1.05), (0.26, -0.05, 0.80), "arm.L"),
    ("arm.R", (-0.185, 0, 1.31), (-0.235, 0.005, 1.05), "spine"),
    ("forearm.R", (-0.235, 0.005, 1.05), (-0.26, -0.08, 0.80), "arm.R"),
    ("lantern", (-0.26, -0.11, 0.76), (-0.26, -0.11, 0.46), "forearm.R"),
]
for _s, _n in ((1, "L"), (-1, "R")):
    BONES += [
        (f"leg.{_n}", (_s * 0.085, 0, 0.84), (_s * 0.09, -0.008, 0.46), "hips"),
        (f"shin.{_n}", (_s * 0.09, -0.008, 0.46), (_s * 0.09, 0.012, 0.09), f"leg.{_n}"),
        (f"foot.{_n}", (_s * 0.09, 0.012, 0.09), (_s * 0.095, -0.12, 0.03), f"shin.{_n}"),
    ]

COAT, COAT_DK, COAT_HI = "414f6b", "2a3448", "5a6b8a"
LINING = "7c3527"
SCARF, SCARF_DK, SCARF_HI = "bd5a34", "8c3d24", "dd8450"
SHIRT, VEST, TIE = "e6dcc8", "6b5a3e", "3d4a3a"
PANTS, BOOT, BOOT_DK, SOLE = "33343c", "5a3622", "3a2216", "1d1512"
LEATHER, LEATHER_DK, BRASS = "7d4b2b", "52301c", "d9a94e"
SKIN, BLUSH, SKIN_DK = "efc9a8", "de9078", "c08f72"
HAIR, HAIR_HI = "4a2f20", "7a5135"
HAT, HAT_DK, BAND = "4a4038", "2f2823", "9c4a2b"


# --- small maths -----------------------------------------------------------

def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def smooth(a, b, x):
    t = clamp((x - a) / (b - a))
    return t * t * (3 - 2 * t)


def gauss(x, c, w):
    return math.exp(-((x - c) / w) ** 2)


def mix(a, b, t):
    t = clamp(t)
    a = rgb(a) if isinstance(a, str) else a
    b = rgb(b) if isinstance(b, str) else b
    return [x + (y - x) * t for x, y in zip(a, b)]


def shade(c, k):
    c = rgb(c) if isinstance(c, str) else c
    return [clamp(x * k) for x in c]


def catmull(rows, t):
    """Interpolates rows of numbers at t in 0..1 (uniform Catmull-Rom)."""
    n = len(rows) - 1
    f = clamp(t) * n
    i = min(int(f), n - 1)
    u = f - i
    p0, p1, p2, p3 = rows[max(0, i - 1)], rows[i], rows[i + 1], rows[min(n, i + 2)]
    return [0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (3 * b - a - 3 * c + d) * u ** 3)
            for a, b, c, d in zip(p0, p1, p2, p3)]


def at_z(rows, z):
    """Rows keyed by their first value: smooth lookup of the others at z."""
    up = rows[0][0] < rows[-1][0]
    r = rows if up else rows[::-1]
    lo, hi = 0.0, 1.0
    for _ in range(22):
        m = (lo + hi) / 2
        if catmull(r, m)[0] < z:
            lo = m
        else:
            hi = m
    return catmull(r, lo)[1:]


class Sculpt(Piece):
    """Adds gridded surfaces whose colour and weights are functions of the surface."""

    look = "cloth"           # the surface of whatever does not name its own

    def grid(self, rows, colour, weight, mat=None, closed=True, cap0=False, cap1=False, flip=None):
        """rows[i][j] points. colour(i, j, p) -> rgb or hex, weight(i, j, p) -> {bone: w} or a bone name."""
        layer = self.deform
        mat = mat or self.look
        vs, cs = [], {}
        for i, row in enumerate(rows):
            line = []
            for j, p in enumerate(row):
                v = self.bm.verts.new(p)
                w = weight(i, j, p) if callable(weight) else weight
                w = {w: 1.0} if isinstance(w, str) else w
                tot = sum(w.values())
                for b, k in w.items():
                    if k > 1e-3:
                        v[layer][self._group(b)] = k / tot
                c = colour(i, j, p) if callable(colour) else colour
                cs[v] = (*(rgb(c) if isinstance(c, str) else c), 1.0)
                line.append(v)
            vs.append(line)
        n = len(vs[0])
        faces = []
        for i in range(len(vs) - 1):
            for j in range(n if closed else n - 1):
                k = (j + 1) % n
                faces.append((vs[i][j], vs[i][k], vs[i + 1][k], vs[i + 1][j]))
        for do, line, rev in ((cap0, vs[0], True), (cap1, vs[-1], False)):
            if do:
                c = self.bm.verts.new(sum((v.co for v in line), Vector()) / n)
                for g, k in line[0][layer].items():
                    c[layer][g] = k
                cs[c] = cs[line[0]]
                for j in range(n):
                    a, b = line[j], line[(j + 1) % n]
                    faces.append((b, a, c) if rev else (a, b, c))
        if flip is None:
            # Face outwards: away from the axis of a tube, or from the body for an open patch.
            # Only the first half counts, so double-walled profiles follow their outer wall.
            total = 0.0
            for i in range(max(1, (len(rows) - 1) // 2 if not closed else len(rows) - 1)):
                mid = sum((Vector(q) for q in rows[i]), Vector()) / n if closed else None
                for j in range(n if closed else n - 1):
                    a, b, d = (Vector(q) for q in (rows[i][j], rows[i][(j + 1) % n], rows[i + 1][j]))
                    away = a - (mid or Vector((0, 0.005, a.z)))
                    total += (b - a).cross(d - a).dot(away)
            flip = total < 0
        for f in faces:
            f = f[::-1] if flip else f
            try:
                nf = self.bm.faces.new(f)
            except ValueError:
                continue
            nf.smooth = True
            nf.material_index = MAT_INDEX[mat]
            for loop in nf.loops:
                loop[self.col] = cs[loop.vert]

    def sweep(self, path, radius, colour, weight, seg=12, sub=4, flat=1.0, side=None, mat=None, caps=True, wave=None):
        """Tube along a smooth path. radius: list matching path. flat squashes across `side`."""
        steps = (len(path) - 1) * sub + 1
        ctrl = [(*p, r) for p, r in zip(path, radius)]
        pts = [catmull(ctrl, i / (steps - 1)) for i in range(steps)]
        rows = []
        prev = None
        for i, q in enumerate(pts):
            c = Vector(q[:3])
            a, b = Vector(pts[max(0, i - 1)][:3]), Vector(pts[min(steps - 1, i + 1)][:3])
            d = (b - a).normalized()
            ref = Vector(side) if side else (prev or (Vector((1, 0, 0)) if abs(d.x) < 0.8 else Vector((0, 1, 0))))
            u = (ref - d * ref.dot(d)).normalized()
            prev = u
            v = d.cross(u)
            t = i / (steps - 1)
            row = []
            for j in range(seg):
                an = TAU * j / seg
                r = max(0.0005, q[3]) * (1 + (wave(t, an) if wave else 0))
                row.append(c + u * math.cos(an) * r + v * math.sin(an) * r * flat)
            rows.append(row)
        col = (lambda i, j, p: colour(i / (steps - 1), TAU * j / seg, p)) if callable(colour) else colour
        wgt = (lambda i, j, p: weight(i / (steps - 1), p)) if callable(weight) else weight
        self.grid(rows, col, wgt, mat=mat, cap0=caps, cap1=caps)


# --- body measurements (shared by everything that rests on the coat) --------

#        z      rx     ry     cy
TORSO = [
    (0.930, 0.152, 0.116, 0.004), (0.985, 0.146, 0.110, 0.004), (1.050, 0.152, 0.114, 0.002),
    (1.130, 0.171, 0.126, -0.002), (1.210, 0.187, 0.132, -0.003), (1.280, 0.192, 0.126, 0.002),
    (1.330, 0.176, 0.108, 0.008), (1.362, 0.128, 0.088, 0.012), (1.392, 0.078, 0.070, 0.012),
]
SKIRT = [
    (1.000, 0.147, 0.111, 0.004), (0.930, 0.156, 0.120, 0.005), (0.840, 0.178, 0.142, 0.008),
    (0.700, 0.200, 0.168, 0.012), (0.540, 0.226, 0.196, 0.016), (0.385, 0.254, 0.222, 0.020),
]


def ellipse(rx, ry, cy, a, z, off=0.0, n=2.25):
    """a = 0 is the front (-Y), positive a turns to the character's left (+X)."""
    s, c = math.sin(a), math.cos(a)
    k = (abs(s) ** n + abs(c) ** n) ** (-1 / n)
    return Vector(((rx + off) * s * k, cy - (ry + off) * c * k, z))


def chest(a, z, off=0.0):
    rx, ry, cy = at_z(TORSO, z)
    p = ellipse(rx, ry, cy, a, z, off)
    # shoulder blades and the hollow of the back
    p.y += 0.007 * gauss(abs(p.x), 0.085, 0.05) * gauss(z, 1.23, 0.07) * smooth(0.0, 0.08, p.y)
    p.y -= 0.007 * gauss(p.x, 0, 0.03) * smooth(0.0, 0.08, p.y) * gauss(z, 1.14, 0.12)
    return p


def folds(a, z):
    """Heavy wool hanging from the belt: shallow at the waist, deep at the hem."""
    t = smooth(0.95, 0.40, z)
    w = 0.55 * math.sin(a * 7 + 0.6) + 0.35 * math.sin(a * 11 + 2.1) + 0.25 * math.sin(a * 4 - 1.0)
    pleat = -1.5 * gauss(abs(abs(a) - math.pi), 0.0, 0.10) + 0.7 * gauss(abs(abs(a) - math.pi), 0.24, 0.12)
    calm = 1 - 0.75 * gauss(a, 0, 0.45)
    return t * (w * calm + pleat)


def skirt(a, z, off=0.0):
    rx, ry, cy = at_z(SKIRT, z)
    k = folds(a, z)
    lap = 0.007 * smooth(-0.02, 0.05, a + 0.16) * (1 - smooth(0.5, 1.0, a))
    return ellipse(rx, ry, cy, a, z, off + 0.013 * k + lap, 2.1)


def skirt_weight(p):
    down = smooth(0.93, 0.68, p.z)
    low = smooth(0.50, 0.36, p.z) * 0.22
    left = smooth(-0.11, 0.11, p.x)
    leg = down * 0.95
    return {"hips": 1 - leg, "leg.L": leg * left * (1 - low), "leg.R": leg * (1 - left) * (1 - low),
            "shin.L": leg * left * low, "shin.R": leg * (1 - left) * low}


def torso_weight(p):
    up = smooth(0.95, 1.10, p.z)
    arm = 0.38 * smooth(0.150, 0.195, abs(p.x)) * smooth(1.20, 1.30, p.z)
    return {"hips": 1 - up, "spine": up * (1 - arm), "arm.L" if p.x > 0 else "arm.R": up * arm}


def spread(n, k=0.0):
    """n angles around the body from -pi to pi, k packs more of them at the front."""
    out = []
    for i in range(n):
        u = -math.pi + TAU * i / n
        out.append(u - k * math.sin(u))
    return out


# --- parts -----------------------------------------------------------------

def build_legs(p):
    for s, n in ((1, "L"), (-1, "R")):
        leg, shin, foot = f"leg.{n}", f"shin.{n}", f"foot.{n}"

        def w_leg(t, q):
            k = smooth(0.52, 0.40, q.z)
            return {leg: 1 - k, shin: k}

        def c_leg(t, a, q):
            crease = gauss(math.cos(a), 0, 0.12) * 0.12 + 0.16 * gauss(q.z, 0.46, 0.05) * max(0, math.sin(a * 2 + 1))
            return shade(PANTS, 0.82 + 0.3 * smooth(0.75, 0.35, q.z) + crease)

        p.sweep([(s * 0.082, 0.004, 0.86), (s * 0.087, 0.0, 0.66), (s * 0.09, -0.008, 0.46), (s * 0.09, 0.006, 0.32), (s * 0.09, 0.012, 0.245)],
                [0.060, 0.060, 0.056, 0.058, 0.050], c_leg, w_leg, seg=12, sub=3)

        # boot shaft, laced ankle, shaped foot
        def w_boot(t, q):
            k = smooth(0.13, 0.07, q.z)
            return {shin: 1 - k, foot: k}

        def c_boot(t, a, q):
            return mix(BOOT, BOOT_DK, 0.55 * gauss(q.z, 0.12, 0.03) + 0.4 * smooth(0.10, 0.0, q.z) + 0.6 * smooth(0.262, 0.274, q.z))

        p.sweep([(s * 0.09, 0.012, 0.280), (s * 0.09, 0.013, 0.265), (s * 0.09, 0.014, 0.20), (s * 0.09, 0.013, 0.125), (s * 0.09, 0.012, 0.055)],
                [0.066, 0.069, 0.062, 0.049, 0.052], c_boot, w_boot, seg=14, sub=2, mat="leather")
        #        y      half-width  top    
        last = [(0.066, 0.014, 0.060), (0.058, 0.036, 0.092), (0.026, 0.044, 0.112), (-0.030, 0.045, 0.100),
                (-0.085, 0.052, 0.072), (-0.130, 0.049, 0.060), (-0.160, 0.034, 0.050), (-0.171, 0.012, 0.036)]
        rows, sole = [], []
        for i in range(14):
            y, hw, top = catmull(last, i / 13)
            hw, top = max(0.006, hw), max(0.03, top)
            cx = s * (0.09 + 0.010 * smooth(0.0, -0.16, y))
            rows.append([Vector((cx + hw * math.sin(a) * (1 - 0.12 * max(0, math.cos(a))), y, 0.020 + (top - 0.020) * (0.5 + 0.5 * math.cos(a)) ** 0.8))
                         for a in [TAU * j / 14 for j in range(14)]])
            heel = 0.0 if y > 0.012 or y < -0.055 else 0.010
            e = 0.005
            sole.append([Vector((cx + x * (hw + e), y * 1.02, z)) for x, z in
                         ((-1, 0.026), (-1, 0.006), (-0.86, 0.0 + heel), (0.86, 0.0 + heel), (1, 0.006), (1, 0.026), (0.9, 0.030), (-0.9, 0.030))])
        toe = lambda i, j, q: mix(shade(BOOT, 1.12), BOOT_DK, 0.75 * gauss(q.y, -0.098, 0.006) + 0.5 * smooth(0.05, 0.02, q.z))
        p.grid(rows, toe, foot, mat="leather", cap0=True, cap1=True)
        p.grid(sole, SOLE, foot, mat="leather", cap0=True, cap1=True)
        for k in range(4):
            z = 0.118 + k * 0.026
            r = 0.049 + (z - 0.125) * 0.173 + (0.012 if k == 0 else 0)
            y = 0.012 - r
            p.sweep([(s * 0.09 - 0.020, y + 0.0035, z), (s * 0.09, y - 0.001, z + 0.004), (s * 0.09 + 0.020, y + 0.0035, z)],
                    [0.003] * 3, SHIRT, shin if k else {shin: 0.5, foot: 0.5}, seg=5, sub=2)


def build_coat(p):
    # skirt, rust lining, bound hem
    seg = 52
    ang = [TAU * j / seg - math.pi for j in range(seg)]
    zs = [1.0 - (1.0 - 0.385) * (i / 11) for i in range(12)]

    def c_skirt(i, j, q):
        k = folds(ang[j], q.z)
        c = mix(COAT, COAT_HI, 0.5 + 0.55 * k)
        c = shade(c, 0.92 + 0.13 * clamp(k, -1.4, 1) - 0.22 * smooth(0.90, 0.99, q.z))
        edge = gauss(ang[j], -0.185, 0.045)
        return mix(c, COAT_DK, max(0.85 * edge, 0.75 * smooth(0.412, 0.398, q.z)))

    outer = [[skirt(a, z) for a in ang] for z in zs]
    p.grid(outer, c_skirt, lambda i, j, q: skirt_weight(q))
    hem = [[skirt(a, 0.385) for a in ang], [skirt(a, 0.379, -0.004) for a in ang], [skirt(a, 0.385, -0.010) for a in ang]]
    p.grid(hem, COAT_DK, lambda i, j, q: skirt_weight(q), flip=True)
    inner = [[skirt(a, z, -0.010 - 0.012 * smooth(0.40, 0.50, z)) for a in ang] for z in (0.66, 0.56, 0.47, 0.385)]
    p.grid(inner, lambda i, j, q: shade(LINING, 0.35 + 0.65 * smooth(0.66, 0.42, q.z)), lambda i, j, q: skirt_weight(q), flip=False)

    # bodice
    seg = 44
    ang2 = spread(seg, 0.25)
    n = 18
    zz = [TORSO[0][0] + (TORSO[-1][0] - TORSO[0][0]) * i / (n - 1) for i in range(n)]

    def c_body(i, j, q):
        a = ang2[j]
        under = gauss(abs(q.x), 0.18, 0.035) * smooth(1.27, 1.16, q.z)
        seam = 0.55 * gauss(abs(a), math.pi, 0.035) if q.z < 1.27 else 0
        yoke = 0.55 * gauss(q.z, 1.262, 0.007) if q.y > 0.02 else 0
        c = mix(COAT, COAT_HI, 0.35 + 0.5 * smooth(1.18, 1.34, q.z))
        return mix(shade(c, 1 - 0.32 * under - 0.2 * smooth(1.03, 0.97, q.z)), COAT_DK, max(seam, yoke))

    p.grid([[chest(a, z) for a in ang2] for z in zz], c_body, lambda i, j, q: torso_weight(q), cap1=True)

    # belt in front, half belt behind
    def band(z0, z1, off, a0, a1, col, mat, steps=28, wgt=None):
        prof = [(z0, 0), (z0 + 0.003, off), (z1 - 0.003, off), (z1, 0)]
        rows = []
        for z, o in prof:
            rows.append([chest(a0 + (a1 - a0) * j / steps, z, 0.004 + o) for j in range(steps + 1)])
        p.grid(rows, col, wgt or (lambda i, j, q: torso_weight(q)), mat=mat, closed=False)

    band(0.962, 1.000, 0.009, -math.pi, math.pi, lambda i, j, q: mix(LEATHER_DK, LEATHER, 0.8 if 0 < i < 3 else 0), "leather", 44)
    buckle = chest(0.02, 0.981, 0.017)
    for dx, dz, sx, sz in ((-0.024, 0, 0.007, 0.052), (0.024, 0, 0.007, 0.052), (0, 0.0225, 0.05, 0.007), (0, -0.0225, 0.05, 0.007), (0.004, 0, 0.034, 0.005)):
        p.box(buckle + Vector((dx, 0, dz)), (sx, 0.008, sz), BRASS, bevel=0.002, smooth=True, mat="metal", bone="spine")

    # open front: shirt, waistcoat, tie, then lapels over them
    def patch(edge, z0, z1, off, col, nu=8, nv=14, mat=None):
        rows = []
        for i in range(nv + 1):
            z = z0 + (z1 - z0) * i / nv
            l, r = edge(i / nv)
            rows.append([chest(l + (r - l) * j / nu, z, off * (1 - abs(2 * j / nu - 1) ** 6) * (1 - 0.9 * (i in (0, nv))) - 0.001) for j in range(nu + 1)])
        p.grid(rows, col, lambda i, j, q: torso_weight(q), mat=mat, closed=False)

    patch(lambda t: (-0.05 - 0.44 * t, 0.05 + 0.44 * t), 1.085, 1.375, 0.004,
          lambda i, j, q: mix(VEST, SHIRT, smooth(1.196, 1.202, q.z)), nu=10, nv=24)
    patch(lambda t: (-0.055 - 0.06 * t, 0.055 + 0.06 * t), 1.17, 1.345, 0.010, TIE, nu=5)
    for s in (1, -1):
        def edge(t, s=s):
            inner = 0.03 + 0.42 * t
            notch = 0.17 * smooth(0.60, 0.66, t) * (1 - smooth(0.70, 0.86, t))
            outer = inner + 0.10 + 0.42 * smooth(0.0, 0.60, t) - notch
            return (inner, outer) if s > 0 else (-outer, -inner)

        patch(edge, 1.075, 1.352, 0.013,
              lambda i, j, q: mix(COAT_DK, COAT_HI, 0.30 + 0.75 * (0 < j < 8)), nu=8, nv=20)

    # double-breasted brass buttons, stitched pocket flaps
    def button(pos, normal, bone, r=0.0125):
        m = normal.to_track_quat("Z", "Y").to_matrix().to_4x4()
        p.dome(pos, (r, r, r * 0.55), BRASS, seg=10, rings=6, r=m, mat="metal", bone=bone)

    for s in (1, -1):
        for z in (1.055, 1.115):
            q = chest(s * 0.44, z, 0.002)
            button(q, Vector((s * 0.35, -1, 0)), "spine")
        button(chest(s * 2.72, 0.981, 0.013), Vector((s * 0.35, 1, 0)), "spine", 0.011)
        for z in (0.90, 0.80):
            button(skirt(-0.16 + s * 0.23, z, 0.005), Vector((s * 0.2, -1, 0.1)), "hips")
        rows = [[skirt(s * (0.72 + 0.62 * j / 8), 0.862 - 0.052 * i / 4 - 0.006 * j / 8, 0.004 + 0.007 * (i > 0) * (0 < j < 8)) for j in range(9)] for i in range(5)]
        p.grid(rows, lambda i, j, q: mix(COAT_DK, COAT_HI, 0.55 * (0 < j < 8 and i < 4)), lambda i, j, q: skirt_weight(q), closed=False)

    # upturned collar, open at the throat
    rows = []
    prof = [(1.340, 0.012, 0.0), (1.385, 0.040, 0.004), (1.425, 0.058, 0.008), (1.437, 0.054, 0.0), (1.425, 0.044, -0.006), (1.385, 0.026, -0.008)]
    for z, off, _ in prof:
        line = []
        for j in range(33):
            a = 0.62 + (TAU - 1.24) * j / 32
            lift = -0.040 * gauss(min(a, TAU - a), 0.62, 0.35) * smooth(1.36, 1.43, z)
            line.append(ellipse(0.084 + off, 0.074 + off * 0.75, 0.016, a, z + lift))
        rows.append(line)
    p.grid(rows, lambda i, j, q: mix(COAT_DK, COAT_HI, (0.45, 0.7, 0.9, 0.5, 0.1, 0.0)[i]), {"spine": 0.8, "head": 0.2}, closed=False)


def build_sleeves(p, gloves=True, notebook=True, pole=False):
    palm, palm_dk, palm_mat = (LEATHER, LEATHER_DK, "leather") if gloves else (SKIN, SKIN_DK, "skin")

    for s, n, wrist in ((1, "L", Vector((0.26, -0.05, 0.80))), (-1, "R", Vector((-0.26, -0.08, 0.80)))):
        arm, fore = f"arm.{n}", f"forearm.{n}"
        sh, el = Vector((s * 0.185, 0, 1.31)), Vector((s * 0.235, 0.005, 1.05))

        def w(t, q):
            k = smooth(1.105, 0.995, q.z)
            top = 0.62 * smooth(1.27, 1.345, q.z)
            return {"spine": top, arm: (1 - k) * (1 - top), fore: k}

        def wave(t, a):
            inner = math.cos(a) * -s
            elbow = gauss(t, 0.56, 0.10) * 0.050 * math.sin(t * 95) * (0.6 + 0.4 * inner)
            cuff = gauss(t, 0.86, 0.09) * 0.035 * math.sin(t * 80 + a)
            return elbow + cuff

        def c(t, a, q):
            f = wave(t, a) * 7
            body = shade(mix(COAT, COAT_HI, 0.45 + f + 0.35 * smooth(0.25, 0.05, t)), 1 - 0.24 * max(0, math.cos(a) * -s) * smooth(0.08, 0.25, t))
            return mix(body, COAT_DK, 0.7 * gauss(t, 0.125, 0.014))

        p.sweep([(s * 0.128, 0.006, 1.318), (s * 0.176, 0.004, 1.322), (s * 0.209, 0.003, 1.265), (s * 0.226, 0.005, 1.16), tuple(el),
                 tuple(el.lerp(wrist, 0.5) + Vector((0, 0.006, 0))), tuple(el.lerp(wrist, 0.93))],
                [0.034, 0.053, 0.062, 0.056, 0.050, 0.048, 0.047], c, w, seg=16, sub=4, wave=wave)
        # turned-back cuff with a button
        d = (wrist - el).normalized()
        a, b = el.lerp(wrist, 0.74), el.lerp(wrist, 0.98)
        p.sweep([tuple(a), tuple(a + d * 0.004), tuple(a.lerp(b, 0.5)), tuple(b), tuple(b + d * 0.002)], [0.047, 0.0535, 0.054, 0.053, 0.038],
                lambda t, an, q: mix(COAT_DK, COAT_HI, 0.35 + 0.35 * (0.1 < t < 0.8)), fore, seg=16, sub=1)
        p.dome(a.lerp(b, 0.5) + Vector((s * 0.052, 0.012, 0)), (0.008, 0.008, 0.005), BRASS, seg=10, rings=6, r=rot(0, s * math.pi / 2, 0), mat="metal", bone=fore)
        p.sweep([tuple(b - d * 0.01), tuple(b + d * 0.012)], [0.040, 0.038], SHIRT, fore, seg=14, sub=1)

        # fingerless gloves over real hands
        def finger(pts, r=0.0092, tip=SKIN):
            p.sweep(pts, [r * 1.08, r * 1.04, r, r * 0.72][:len(pts)], lambda t, an, q: mix(palm_dk if gloves else SKIN, tip, smooth(0.30, 0.36, t)), fore, seg=7, sub=2, mat="skin")

        if n == "R":
            h = Vector((-0.26, -0.098, 0.788))
            p.sweep([tuple(b), (-0.260, -0.090, 0.800), tuple(h), (-0.260, -0.112, 0.776)], [0.030, 0.034, 0.037, 0.026],
                    lambda t, an, q: shade(palm, 0.8 + 0.2 * t), fore, seg=12, sub=2, flat=0.62, side=(0, 1, 0) if pole else (1, 0, 0), mat=palm_mat)
            if pole:             # closed round a shaft that crosses the palm
                for k in range(4):
                    y = -0.112 + k * 0.0175
                    finger([(-0.278, y, 0.772), (-0.286, y, 0.748), (-0.264, y, 0.726), (-0.244, y, 0.738)])
                finger([(-0.244, -0.100, 0.782), (-0.234, -0.118, 0.764), (-0.240, -0.124, 0.744), (-0.256, -0.122, 0.732)], 0.0105)
                continue
            for k in range(4):   # closed round the bail of the lantern
                x = -0.26 + (k - 1.5) * 0.0172
                finger([(x, -0.118, 0.794), (x, -0.139, 0.780), (x, -0.131, 0.757), (x, -0.113, 0.760)])
            finger([(-0.236, -0.090, 0.782), (-0.232, -0.106, 0.762), (-0.243, -0.122, 0.752), (-0.255, -0.128, 0.755)], 0.0105)
        else:
            p.sweep([tuple(b), (0.262, -0.056, 0.782), (0.263, -0.062, 0.752), (0.263, -0.066, 0.728)], [0.030, 0.037, 0.039, 0.030],
                    lambda t, an, q: shade(palm, 0.8 + 0.2 * t), fore, seg=12, sub=2, flat=0.5, side=(0, 1, 0), mat=palm_mat)
            if not notebook:     # an open, resting hand
                for k in range(4):
                    y, r = -0.036 - k * 0.0185, (0.0080, 0.0090, 0.0094, 0.0088)[k]
                    d = (0.006, 0.0, -0.004, 0.002)[k]
                    finger([(0.265, y, 0.738), (0.262, y - 0.004, 0.706 + d), (0.254, y - 0.008, 0.678 + d), (0.243, y - 0.010, 0.658 + d)], r)
                finger([(0.256, -0.090, 0.772), (0.248, -0.108, 0.750), (0.243, -0.112, 0.728), (0.240, -0.110, 0.712)], 0.0100)
                continue
            for k in range(4):   # curled under a pocket notebook
                y = -0.036 - k * 0.0185
                finger([(0.266, y, 0.736), (0.262, y - 0.002, 0.706), (0.246, y - 0.003, 0.692), (0.232, y - 0.003, 0.704)])
            finger([(0.250, -0.092, 0.770), (0.238, -0.104, 0.748), (0.231, -0.100, 0.726), (0.230, -0.096, 0.716)], 0.0105)
            m = rot(0.10, 0.06, 0)
            p.box((0.243, -0.066, 0.752), (0.017, 0.088, 0.122), "f0e4c8", bevel=0.002, r=m, bone=fore)
            for dx in (-0.0098, 0.0098):
                p.box(Vector((0.243, -0.066, 0.752)) + m @ Vector((dx, 0, 0)), (0.0035, 0.096, 0.130), LEATHER_DK if dx < 0 else LEATHER, bevel=0.0015, r=m, mat="leather", bone=fore)
            p.box(Vector((0.243, -0.066, 0.752)) + m @ Vector((0, -0.032, 0)), (0.025, 0.005, 0.132), BAND, bevel=0.001, r=m, bone=fore)


def build_scarf(p):
    knit = lambda t, a, k=1.0: math.sin(t * 88 * k)
    col = lambda t, a, q: shade(mix(SCARF, SCARF_HI, 0.35 + 0.35 * knit(t, a) + 0.3 * math.sin(a)), 0.86 + 0.16 * max(0, math.sin(a)))
    for z, rx, ry, r, tilt, ph in ((1.392, 0.098, 0.092, 0.036, 0.020, 0.0), (1.424, 0.086, 0.081, 0.031, -0.014, 1.3)):
        pts = []
        for i in range(14):
            a = TAU * i / 12 + math.pi - 0.38     # the join hides under the long end
            pts.append((math.sin(a) * rx, 0.004 - math.cos(a) * ry, z + tilt * math.cos(a) - 0.010 * math.cos(a)))
        rad = [r * (1 + 0.10 * math.sin(i * 2.4 + ph)) for i in range(12)]
        p.sweep(pts, rad + rad[:2], col, {"spine": 0.75, "head": 0.25}, seg=13, sub=4, flat=1.18, caps=False,
                wave=lambda t, a: 0.045 * math.sin(a * 5 + t * 3 * TAU) + 0.018 * math.sin(t * 14 * TAU))

    def tail(path, width, weight, stripes):
        def c(t, a, q):
            base = shade(mix(SCARF, SCARF_HI, 0.4 + 0.3 * math.sin(t * 120)), 0.95)
            return mix(base, SCARF_DK if stripes else base, 0.85 * (gauss(t, 0.80, 0.022) + gauss(t, 0.89, 0.022)))
        p.sweep(path, width, c, weight, seg=10, sub=5, flat=0.24, side=(1, 0, 0), wave=lambda t, a: 0.10 * math.sin(a * 3 + t * 5) * t)
        end, w = Vector(path[-1]), width[-1]
        for k in range(6):
            x = end.x + (k - 2.5) / 2.5 * w * 0.82
            wgt = weight if isinstance(weight, str) else weight(1, end)
            p.sweep([(x, end.y, end.z + 0.004), (x + 0.003 * (k % 2), end.y + 0.002, end.z - 0.020), (x + 0.002, end.y, end.z - 0.036)], [0.0052, 0.0045, 0.003], SCARF_HI, wgt, seg=5, sub=1)

    # front end tucked by the lapel, long end thrown over the shoulder
    tail([(0.050, -0.092, 1.405), (0.060, -0.128, 1.350), (0.066, -0.147, 1.270), (0.070, -0.153, 1.180), (0.073, -0.146, 1.090)],
         [0.030, 0.038, 0.041, 0.042, 0.043], "spine", True)
    tail([(0.030, 0.088, 1.420), (0.040, 0.130, 1.375), (0.052, 0.155, 1.290), (0.060, 0.160, 1.170), (0.072, 0.160, 1.040), (0.086, 0.170, 0.930)],
         [0.030, 0.040, 0.044, 0.046, 0.047, 0.050],
         lambda t, q: {"spine": 1 - smooth(0.05, 0.5, t), "scarf": smooth(0.05, 0.5, t)}, True)


def build_satchel(p):
    c, m = Vector((0.232, 0.045, 0.80)), rot(0, -0.10, 0.12)
    p.box(c, (0.062, 0.190, 0.150), LEATHER, bevel=0.016, r=m, smooth=True, mat="leather", bone="hips")
    p.box(c + m @ Vector((0.010, 0, 0.022)), (0.062, 0.198, 0.112), shade_hex(LEATHER, 1.18), bevel=0.014, r=m, smooth=True, mat="leather", bone="hips")
    for y in (-0.052, 0.052):
        p.box(c + m @ Vector((0.0425, y, -0.006)), (0.005, 0.020, 0.112), LEATHER_DK, bevel=0.002, r=m, mat="leather", bone="hips")
        p.box(c + m @ Vector((0.046, y, -0.030)), (0.006, 0.027, 0.022), BRASS, bevel=0.002, r=m, mat="metal", bone="hips")

    # strap follows the body from the right shoulder to the left hip, front and back
    for back in (0, 1):
        rows = []
        for i in range(25):
            t = i / 24
            z = 1.374 - (1.374 - 0.885) * t
            x = -0.074 + 0.254 * t ** 0.9
            rx = (at_z(TORSO, z) if z > 0.99 else at_z(SKIRT, z))[0]
            a = math.asin(clamp(x / (rx + 0.004), -0.97, 0.97))
            a = math.pi - a if back else a
            surf = chest if z > 0.99 else skirt
            line = []
            for dz, off in ((-0.017, 0.002), (-0.014, 0.017), (0.014, 0.017), (0.017, 0.002)):
                narrow = 0.35 + 0.65 * smooth(1.37, 1.28, z)
                line.append(surf(a + dz * 2.2 * narrow * (-1 if back else 1), z + dz * narrow, off))
            rows.append(line)
        p.grid(rows, lambda i, j, q: LEATHER if j in (1, 2) else LEATHER_DK, lambda i, j, q: torso_weight(q), mat="leather", closed=False)


def shade_hex(h, k):
    return "".join(f"{int(clamp(c * k) * 255):02x}" for c in rgb(h))


def build_lantern(p):
    lx, ly, z0 = -0.26, -0.11, 0.74
    kw = dict(mat="metal", bone="lantern")

    def turn(profile, col, sides=18, mat="metal"):
        rows = [[Vector((lx + math.cos(a) * r, ly + math.sin(a) * r, z0 + z)) for a in [TAU * j / sides for j in range(sides)]] for r, z in profile]
        p.grid(rows, col, "lantern", mat=mat)

    pts = [(lx + math.cos(a) * 0.060, ly, z0 - 0.050 + math.sin(a) * 0.080) for a in [math.pi * i / 10 for i in range(11)]]
    p.sweep(pts, [0.0042] * 11, BRASS, "lantern", seg=8, sub=2, mat="metal")
    p.sweep([(lx - 0.020, ly, z0 + 0.030), (lx + 0.020, ly, z0 + 0.030)], [0.008, 0.008], LEATHER_DK, "lantern", seg=10, sub=2, mat="leather")
    brass = lambda i, j, q: mix("8a6228", BRASS, 0.55 + 0.45 * math.sin(q.z * 260))
    turn([(0.001, -0.034), (0.012, -0.036), (0.016, -0.044), (0.013, -0.052), (0.026, -0.058), (0.040, -0.068), (0.043, -0.076),
          (0.040, -0.080), (0.060, -0.090), (0.080, -0.102), (0.083, -0.108), (0.078, -0.112), (0.040, -0.112)], brass)
    for k in range(6):
        a = TAU * k / 6
        p.ball((lx + math.cos(a) * 0.035, ly + math.sin(a) * 0.035, z0 - 0.071), 0.0055, "3a2713", seg=6, rings=4, bone="lantern")
    turn([(0.044, -0.112), (0.056, -0.135), (0.062, -0.170), (0.060, -0.205), (0.050, -0.240), (0.044, -0.262)],
         lambda i, j, q: mix("ffb54a", "ffe9ae", gauss(q.z, z0 - 0.195, 0.05)), mat="glow")
    turn([(0.044, -0.258), (0.066, -0.262), (0.070, -0.268), (0.064, -0.276), (0.074, -0.292), (0.086, -0.306), (0.088, -0.318), (0.082, -0.324), (0.001, -0.324)], brass)
    for k in range(4):
        a = TAU * k / 4 + math.pi / 4
        o = Vector((math.cos(a), math.sin(a), 0))
        c = Vector((lx, ly, z0))
        p.sweep([tuple(c + o * r + Vector((0, 0, z))) for r, z in ((0.074, -0.106), (0.076, -0.150), (0.075, -0.205), (0.068, -0.272))], [0.0042] * 4, BRASS, "lantern", seg=7, sub=2, mat="metal")
    p.torus((lx, ly, z0 - 0.185), 0.076, 0.0036, BRASS, seg=24, sides=6, **kw)
    p.tube((lx + 0.070, ly, z0 - 0.292), (lx + 0.098, ly, z0 - 0.292), 0.005, BRASS, sides=8, **kw)
    p.ball((lx + 0.101, ly, z0 - 0.292), (0.005, 0.011, 0.011), BRASS, seg=10, rings=6, **kw)


HC = Vector((0, -0.004, 1.545))     # centre of the skull
# The same head makes every neighbour: how broad the jaw is, how long the nose, how deep the years.
FACE = {"jaw": 1.0, "nose": 1.0, "cheek": 1.0, "chin": 1.0, "age": 0.0, "lips": 1.0}


def head_point(a, e, off=0.0):
    """Sculpted head. a: angle from the front, e: elevation. Returns a point."""
    ce, se = math.cos(e), math.sin(e)
    x, y, z = math.sin(a) * ce, -math.cos(a) * ce, se
    front = smooth(0.15, 0.9, -y)
    low = smooth(0.05, -0.85, z)
    px, py, pz = x * 0.104, y * 0.114, z * (0.136 if z > 0 else 0.134)
    px *= 1 - 0.25 * low / FACE["jaw"]
    py *= 1 - 0.10 * low * (y > 0)
    py += 0.012 * smooth(-0.2, -1.0, z) * smooth(0.6, -0.4, y) * -1
    # cheeks, brow ridge, sockets, nose, mouth, chin (metres, on the front of the face)
    d = 0.0
    d += 0.0055 * FACE["cheek"] * gauss(abs(px), 0.050, 0.024) * gauss(pz, -0.034, 0.026)
    d += 0.0035 * gauss(pz, 0.030, 0.013) * gauss(abs(px), 0.036, 0.030)
    d -= 0.0075 * gauss(abs(px), 0.040, 0.019) * gauss(pz, 0.004, 0.015)
    lz = pz - 7 * px * px      # corners of the mouth lift a little
    ridge = smooth(0.030, -0.030, pz) * smooth(-0.047, -0.037, pz)
    d += (0.005 + 0.0155 * ridge) * FACE["nose"] * gauss(px, 0, 0.0085 + 0.006 * ridge) * smooth(0.034, 0.015, pz) * smooth(-0.050, -0.036, pz)
    d += 0.006 * gauss(abs(px), 0.0125, 0.007) * gauss(pz, -0.034, 0.007)
    d += 0.0036 * FACE["lips"] * gauss(px, 0, 0.020) * (gauss(lz, -0.063, 0.0055) + 1.15 * gauss(lz, -0.075, 0.006))
    d -= 0.0035 * gauss(px, 0, 0.022) * gauss(lz, -0.0690, 0.0028)
    d += 0.008 * FACE["chin"] * gauss(px, 0, 0.026) * gauss(pz, -0.108, 0.017)
    # folds from the nose to the corners of the mouth, hollow cheeks
    d -= 0.0040 * FACE["age"] * (gauss(abs(px), 0.026 + 0.35 * max(0, -0.040 - pz), 0.0045) * gauss(pz, -0.056, 0.016) + 0.8 * gauss(abs(px), 0.058, 0.016) * gauss(pz, -0.066, 0.022))
    py -= d * front
    n = Vector((x / 0.104, y / 0.114, z / 0.135)).normalized()
    return HC + Vector((px, py, pz)) + n * off


def build_head(p):
    na, ne = 48, 38
    ang = spread(na, 0.62)
    els = []
    for i in range(ne):
        u = -1 + 2 * i / (ne - 1)
        els.append((u * 0.90 + 0.10 * math.sin(math.pi * u) * -1 - 0.055 * (1 - u * u)) * math.pi / 2 * 1.09)
    els = [max(-1.54, min(1.54, e)) for e in els]

    def c_skin(i, j, q):
        d = q - HC
        f = smooth(-0.03, -0.09, d.y)
        c = mix(SKIN, BLUSH, 0.55 * f * gauss(abs(d.x), 0.054, 0.024) * gauss(d.z, -0.032, 0.022) + 0.35 * f * gauss(d.x, 0, 0.014) * gauss(d.z, -0.031, 0.012))
        c = mix(c, SKIN_DK, 0.55 * f * gauss(abs(d.x), 0.038, 0.020) * gauss(d.z, 0.013, 0.011) + 0.5 * smooth(-0.10, -0.135, d.z) + 0.35 * f * gauss(d.z, -0.0455, 0.005) * gauss(d.x, 0, 0.016))
        mz = d.z - 7 * d.x * d.x
        lip = gauss(d.x, 0, 0.018) ** 1.4 * (gauss(mz, -0.063, 0.0055) + gauss(mz, -0.075, 0.0060))
        c = mix(c, "c4705c", 0.62 * f * clamp(lip))
        return mix(c, "6e3329", 0.85 * f * gauss(mz, -0.0690, 0.0026) * smooth(0.027, 0.017, abs(d.x)))

    p.grid([[head_point(a, e) for a in ang] for e in els], c_skin, "head", cap0=True, cap1=True)
    p.sweep([(0, 0.022, 1.365), (0, 0.016, 1.42), (0, 0.008, 1.475)], [0.054, 0.050, 0.056], shade(SKIN, 0.82), {"head": 0.6, "spine": 0.4}, seg=18, sub=3)

    for s in (1, -1):
        # eyes: white, iris, pupil, catchlight; then lids, lashes, brow
        ec = HC + Vector((s * 0.0395, -0.0895, 0.0035))
        look = rot(0, 0, s * 0.20)
        # one ball, painted from the pole outwards: pupil, iris, dark rim, white
        stops = [(0.0, "120c0a"), (0.30, "120c0a"), (0.36, "5c3a20"), (0.55, "8a5c34"), (0.66, "2a1a12"), (0.72, "efe6d8"), (1.0, "e2d5c4"), (1.5, "cdb8a4")]
        rows = [[ec + look @ Vector((0.0195 * math.sin(t) * math.sin(a), -0.0125 * math.cos(t), 0.0175 * math.sin(t) * math.cos(a))) for a in [TAU * j / 18 for j in range(18)]]
                for t, _ in [(max(0.02, k[0]), 0) for k in stops]]
        p.grid(rows, lambda i, j, q: stops[i][1], "head")
        p.ball(ec + look @ Vector((0.0040, -0.0122, 0.0058)), (0.0021, 0.0012, 0.0024), "fffdf5", seg=6, rings=4, glow=True, bone="head")
        for up in (1, -1):
            pts = []
            for k in range(7):
                u = -1 + k / 3
                pts.append(tuple(ec + look @ Vector((u * 0.0205, -0.0125 + 0.0085 * u * u, up * (0.0135 if up > 0 else 0.0150) * (1 - 0.88 * u * u) + (0.0015 * u * s if up > 0 else 0)))))
            p.sweep(pts, [0.0012, 0.0034, 0.0042, 0.0044, 0.0042, 0.0034, 0.0012] if up > 0 else [0.0008, 0.0012, 0.0015, 0.0016, 0.0015, 0.0012, 0.0008],
                    "2b1a14" if up > 0 else mix(SKIN, SKIN_DK, 0.45), "head", seg=6, sub=2)
        pts = [head_point(s * a, e, 0.003) for a, e in ((0.16, 0.225), (0.30, 0.262), (0.47, 0.275), (0.64, 0.225))]
        p.sweep([tuple(q) for q in pts], [0.0040, 0.0062, 0.0056, 0.0020], lambda t, a, q: mix(HAIR, HAIR_HI, 0.25 + 0.25 * math.sin(a)), "head", seg=8, sub=4, flat=0.7)
        # ears: rim and inner shell
        ear = HC + Vector((s * 0.103, 0.012, -0.006))
        em = rot(0.12, 0, s * 0.42)
        p.ball(ear, (0.010, 0.021, 0.030), shade_hex(SKIN, 0.93), seg=10, rings=8, r=em, bone="head")
        rim = [tuple(ear + em @ Vector((s * 0.008, math.cos(a) * 0.018, math.sin(a) * 0.027))) for a in [-1.9 + 0.55 * k for k in range(8)]]
        p.sweep(rim, [0.003, 0.0052, 0.0058, 0.006, 0.006, 0.0056, 0.005, 0.003], shade(SKIN, 1.0), "head", seg=8, sub=2)
        p.ball(ear + em @ Vector((s * 0.0075, 0.001, -0.002)), (0.004, 0.010, 0.016), SKIN_DK, seg=8, rings=6, r=em, bone="head")


def build_hair(p):
    # cap of combed strands hugging the skull behind the hairline
    na, ne = 54, 9
    ang = [TAU * j / na for j in range(na)]

    def line(a):
        f = abs((a + math.pi) % TAU - math.pi)
        return 0.42 - 0.62 * smooth(1.05, 1.45, f) - 0.52 * smooth(1.75, 2.3, f)

    strand = lambda a, t: 0.5 + 0.5 * math.sin(a * 21 + 2.2 * math.sin(a * 3) + t * 2.5)
    rows = []
    for i in range(ne):
        t = i / (ne - 1)
        rows.append([head_point(a, line(a) + (1.45 - line(a)) * t, 0.004 + (0.010 + 0.005 * strand(a, t)) * smooth(0, 0.16, t)) for a in ang])
    p.grid(rows, lambda i, j, q: shade(mix(HAIR, HAIR_HI, 0.75 * strand(ang[j], i / (ne - 1)) ** 2), 0.75 + 0.35 * smooth(0, 0.35, i / (ne - 1))), "head", cap1=True)

    def lock(a0, e0, a1, e1, r, lift=0.018, curl=0.0):
        pts = []
        for k in range(5):
            t = k / 4
            q = head_point(a0 + (a1 - a0) * t + curl * math.sin(t * math.pi), e0 + (e1 - e0) * t, 0.010 + lift * math.sin(t * math.pi * 0.8))
            pts.append(tuple(q))
        p.sweep(pts, [r * 0.55, r, r * 1.05, r * 0.7, 0.0012], lambda t, a, q: shade(mix(HAIR, HAIR_HI, 0.40 + 0.45 * math.sin(a * 2)), 0.85 + 0.25 * t), "head", seg=6, sub=2, flat=0.55)

    for a0, a1, e1, r, curl in ((0.10, -0.34, 0.36, 0.015, 0.10), (0.30, -0.02, 0.33, 0.014, 0.12), (0.45, 0.62, 0.34, 0.015, -0.08),
                                (-0.30, -0.66, 0.31, 0.016, 0.06), (-0.62, -0.95, 0.20, 0.014, 0.05), (0.72, 0.98, 0.22, 0.014, -0.05)):
        lock(a0, 0.56, a1, e1, r, 0.009, curl)
    for s in (1, -1):
        lock(s * 1.18, 0.30, s * 1.12, -0.24, 0.012, 0.006)
        lock(s * 1.32, 0.30, s * 1.30, -0.06, 0.012, 0.008)
        for k, (a, e, r) in enumerate(((1.92, -0.62, 0.016), (2.18, -0.78, 0.018), (2.45, -0.70, 0.019), (2.74, -0.84, 0.019), (3.02, -0.74, 0.019))):
            lock(s * a, 0.34, s * (a + 0.05 * (-1) ** k), e, r, 0.016, 0.05 * (-1) ** k)


def build_hat(p):
    """Soft felt fedora: snapped brim, pinched crown, ribbon and a jay's feather."""
    tilt = Matrix.Translation(HC + Vector((0, 0.008, 0.070))) @ rot(-0.10, 0.045, 0)
    ang = [TAU * j / 44 for j in range(44)]      # 0 = front

    def ring(rx, ry, z, a, dy=0.0):
        return Vector((math.sin(a) * rx, dy - math.cos(a) * ry, z))

    def brim_z(a, t):
        f, side, back = max(0, math.cos(a)) ** 1.5, abs(math.sin(a)) ** 2, max(0, -math.cos(a)) ** 1.5
        return t * t * (-0.016 * f + 0.020 * side + 0.032 * back) + t * 0.002

    def brim(t, a, dz):
        return ring(0.114 + 0.082 * t, 0.127 + 0.083 * t, brim_z(a, t) + dz, a)

    ts = [0, 0.3, 0.6, 0.85, 1.0]
    rows = [[brim(t, a, 0.0045) for a in ang] for t in ts] + [[brim(1.025, a, 0.0) for a in ang]] + [[brim(t, a, -0.0045) for a in ang] for t in ts[::-1]]
    c_brim = lambda i, j, q: BAND if 4 <= i <= 6 else shade(HAT, (0.72 + 0.35 * ts[i]) if i < 5 else 0.62)
    p.grid([[tilt @ v for v in r] for r in rows], c_brim, "head", flip=True)

    # crown: walls lean in, the top is creased front to back and pinched at the front
    prof = [(1.0, 0.0), (1.0, 0.018), (0.985, 0.045), (0.955, 0.075), (0.915, 0.100), (0.85, 0.120), (0.74, 0.131), (0.58, 0.134), (0.38, 0.133), (0.18, 0.132)]

    def crown(k, z, a):
        v = ring(0.116 * k, 0.130 * k, z, a, 0.0)
        h = smooth(0.03, 0.11, z)
        fr = smooth(0.0, -0.10, v.y)
        v.x *= 1 - 0.24 * h * fr
        v.x -= math.copysign(0.013, v.x) * h * gauss(v.y, -0.072, 0.030) * gauss(abs(v.x), 0.075, 0.035)
        v.z -= 0.034 * h * gauss(v.x, 0, 0.026) * smooth(0.10, 0.02, v.y) + 0.012 * h * smooth(-0.02, 0.12, v.y)
        return v

    def c_crown(i, j, q):
        k, z = prof[i]
        v = crown(k, z, ang[j])
        dent = gauss(v.x, 0, 0.026) * smooth(0.05, 0.11, z) * smooth(0.10, 0.02, v.y)
        return shade(mix(HAT, "6a5b4e", 0.55 * smooth(0.05, 0.12, z)), 1 - 0.38 * dent)

    p.grid([[tilt @ crown(k, z, a) for a in ang] for k, z in prof], c_crown, "head", cap1=True)
    band = [(1.004, 0.004), (1.030, 0.006), (1.028, 0.032), (1.0, 0.034)]
    p.grid([[tilt @ ring(0.116 * k, 0.130 * k, z, a) for a in ang] for k, z in band], lambda i, j, q: shade(BAND, 1.15 if i in (1, 2) else 0.7), "head")

    # flat bow on the left, feather tucked behind it
    side = lambda a, z, o=0.0: tilt @ ring(0.121 + o, 0.135 + o, z, a)
    for a0, a1 in ((1.62, 1.34), (1.62, 1.90)):
        pts = [side(a0 + (a1 - a0) * k / 3, 0.019, 0.004 + 0.004 * math.sin(math.pi * k / 3)) for k in range(4)]
        p.sweep([tuple(q) for q in pts], [0.007, 0.0135, 0.0155, 0.012], shade(BAND, 1.05), "head", seg=8, sub=2, flat=0.3, side=(0, 0, 1))
    p.ball(side(1.62, 0.019, 0.007), (0.006, 0.009, 0.012), shade_hex(BAND, 0.8), seg=10, rings=8, bone="head")
    quill = [tuple(side(1.52, 0.012, 0.006)), tuple(side(1.72, 0.055, 0.012)), tuple(side(1.95, 0.105, 0.022)), tuple(side(2.18, 0.150, 0.044))]
    p.sweep(quill, [0.003, 0.0135, 0.0150, 0.002], lambda t, a, q: mix("33586b", "e9dcc0", max(0.75 * (math.sin(t * 34) > 0.45) * (t > 0.25), gauss(math.sin(a), 0, 0.12) * 0.6)),
            "head", seg=8, sub=5, flat=0.16, side=(0, 1, -0.7))


# --- motion ----------------------------------------------------------------

def loop(length, *keys):
    """Evenly spaced keys that return to the first."""
    n = len(keys)
    return [(round(length * i / n), k) for i, k in enumerate(keys)] + [(length, keys[0])]


def animate(rig):
    # Pose locations are bone-local: for the upright hips, y is up and z is backwards.
    action(rig, "idle", 96, {
        "hips": loop(96, (0, 0, 0.012), (0, 0, -0.012)),
        "spine": loop(96, (0.015, 0, 0), (0.038, 0, 0.012), (0.015, 0, 0), (0.038, 0, -0.012)),
        "head": loop(96, (0.03, 0.02, -0.05), (0.0, 0.10, 0.02), (0.02, 0.02, 0.04), (0.04, -0.10, 0.0)),
        "scarf": loop(96, (0.02, 0, 0.03), (0.07, 0, -0.02), (0.02, 0, 0.02), (0.06, 0, -0.03)),
        "arm.L": loop(96, (0.04, 0, -0.05), (0.07, 0, -0.07), (0.04, 0, -0.05), (0.07, 0, -0.07)),
        "forearm.L": loop(96, (-0.30, 0, 0), (-0.34, 0, 0), (-0.30, 0, 0), (-0.34, 0, 0)),
        "arm.R": loop(96, (-0.24, 0, 0.06), (-0.27, 0, 0.08), (-0.24, 0, 0.06), (-0.27, 0, 0.08)),
        "forearm.R": loop(96, (-0.42, 0, 0), (-0.46, 0, 0), (-0.42, 0, 0), (-0.46, 0, 0)),
        "lantern": loop(96, (0.64, 0, 0.05), (0.70, 0.05, 0), (0.66, 0, -0.05), (0.71, -0.05, 0)),
        "leg.L": loop(96, (-0.03, 0, 0.02), (-0.03, 0, 0.02)), "leg.R": loop(96, (0.02, 0, -0.02), (0.02, 0, -0.02)),
        "shin.L": loop(96, (0.04, 0, 0), (0.04, 0, 0)), "foot.L": loop(96, (-0.01, 0, 0), (-0.01, 0, 0)),
        "shin.R": loop(96, (0.02, 0, 0), (0.02, 0, 0)), "foot.R": loop(96, (-0.04, 0, 0), (-0.04, 0, 0)),
    }, loc={"hips": loop(96, (0, -0.002, 0), (0, 0.001, 0), (0, -0.002, 0), (0, 0.001, 0))})

    # walk: contact, load, mid-stance, push-off, and the mirrored half
    thigh = [-0.46, -0.30, -0.02, 0.24, 0.40, 0.16, -0.26, -0.50]
    knee = [0.06, 0.24, 0.12, 0.10, 0.40, 0.96, 0.92, 0.36]
    ankle = [-0.20, 0.06, -0.08, -0.22, 0.22, 0.30, 0.04, -0.14]
    half = lambda seq: seq[4:] + seq[:4]
    cyc = lambda seq: loop(24, *[(v, 0, 0) for v in seq])
    action(rig, "walk", 24, {
        "hips": loop(24, (0.02, 0.09, 0.02), (0.02, 0, 0.03), (0.02, -0.09, -0.02), (0.02, 0, -0.03)),
        "spine": loop(24, (0.055, -0.14, -0.02), (0.075, 0, -0.03), (0.055, 0.14, 0.02), (0.075, 0, 0.03)),
        "head": loop(24, (-0.03, 0.05, 0.01), (-0.05, 0, 0.01), (-0.03, -0.05, -0.01), (-0.05, 0, -0.01)),
        "scarf": loop(24, (0.20, 0, 0.10), (0.36, 0, 0.0), (0.20, 0, -0.10), (0.36, 0, 0.0)),
        "leg.L": cyc(thigh), "shin.L": cyc(knee), "foot.L": cyc(ankle),
        "leg.R": cyc(half(thigh)), "shin.R": cyc(half(knee)), "foot.R": cyc(half(ankle)),
        "arm.L": loop(24, (0.40, 0, -0.06), (0.05, 0, -0.07), (-0.34, 0, -0.06), (0.05, 0, -0.07)),
        "forearm.L": loop(24, (-0.24, 0, 0), (-0.38, 0, 0), (-0.58, 0, 0), (-0.40, 0, 0)),
        "arm.R": loop(24, (-0.42, 0, 0.09), (-0.34, 0, 0.08), (-0.26, 0, 0.07), (-0.34, 0, 0.08)),
        "forearm.R": loop(24, (-0.54, 0, 0), (-0.58, 0, 0), (-0.62, 0, 0), (-0.58, 0, 0)),
        "lantern": loop(24, (0.94, 0.08, 0), (0.86, 0, 0.07), (0.84, -0.08, 0), (0.88, 0, -0.07)),
    }, loc={"hips": loop(24, (0, -0.034, 0), (0, -0.040, 0), (0, -0.006, 0), (0, -0.012, 0),
                         (0, -0.034, 0), (0, -0.040, 0), (0, -0.006, 0), (0, -0.012, 0))})

    # read: lantern raised to the stone, notebook lifted to the chest
    still = {"leg.L": loop(96, (-0.10, 0, 0.03), (-0.10, 0, 0.03)), "shin.L": loop(96, (0.14, 0, 0), (0.14, 0, 0)), "foot.L": loop(96, (-0.04, 0, 0), (-0.04, 0, 0)),
             "leg.R": loop(96, (0.05, 0, -0.03), (0.05, 0, -0.03)), "shin.R": loop(96, (0.03, 0, 0), (0.03, 0, 0)), "foot.R": loop(96, (-0.08, 0, 0), (-0.08, 0, 0))}
    action(rig, "read", 96, {
        **still,
        "spine": loop(96, (0.09, 0.06, 0), (0.12, 0.05, 0.01), (0.09, 0.06, 0), (0.11, 0.07, -0.01)),
        "head": loop(96, (0.14, -0.08, 0), (0.18, 0.04, 0.02), (0.15, 0.10, 0), (0.18, 0.0, -0.02)),
        "scarf": loop(96, (-0.04, 0, 0.02), (0.0, 0, -0.02)),
        "arm.L": loop(96, (-0.34, 0, -0.10), (-0.37, 0, -0.10)),
        "forearm.L": loop(96, (-1.15, 0, 0.10), (-1.20, 0, 0.10)),
        "arm.R": loop(96, (-0.88, 0, 0.14), (-0.94, 0, 0.12)),
        "forearm.R": loop(96, (-0.58, 0, -0.12), (-0.54, 0, -0.10)),
        "lantern": loop(96, (1.42, 0.04, 0), (1.46, -0.05, 0.03), (1.42, 0.05, -0.03)),
    }, loc={"hips": loop(96, (0, -0.004, 0), (0, -0.004, 0))})

    # bow: from the hips, knees soft, left hand to the grave
    b = lambda rest, low: [(0, rest), (14, low), (22, low), (36, rest)]
    o = (0, 0, 0)
    action(rig, "bow", 36, {
        "hips": b(o, (0.16, 0, 0)), "spine": b((0.03, 0, 0), (0.44, 0, 0)), "head": b((0.03, 0, 0), (0.24, 0, 0)),
        "scarf": b(o, (-0.36, 0, 0.05)),
        "leg.L": b(o, (-0.46, 0, 0)), "shin.L": b(o, (0.44, 0, 0)), "foot.L": b(o, (-0.14, 0, 0)),
        "leg.R": b(o, (-0.34, 0, 0)), "shin.R": b(o, (0.42, 0, 0)), "foot.R": b(o, (-0.24, 0, 0)),
        "arm.L": b((0.04, 0, -0.05), (-0.85, 0, -0.10)), "forearm.L": b((-0.30, 0, 0), (-0.40, 0, 0.1)),
        "arm.R": b((-0.24, 0, 0.06), (-0.50, 0, 0.18)), "forearm.R": b((-0.42, 0, 0), (-0.36, 0, 0)),
        "lantern": b((0.64, 0, 0), (0.24, 0, -0.10)),
    }, loc={"hips": b(o, (0, -0.040, 0.055))})

    # sit: on the edge of the bench (seat at 0.555), feet on the ground, lantern by the knee
    rest = lambda v: loop(96, v, v)
    action(rig, "sit", 96, {
        "hips": loop(96, (-0.03, 0, 0), (-0.04, 0, 0)),
        "spine": loop(96, (0.09, 0, 0), (0.12, 0, 0.012), (0.09, 0, 0), (0.12, 0, -0.012)),
        "head": loop(96, (0.02, -0.12, -0.03), (-0.03, 0.05, 0.02), (0.0, 0.18, 0.04), (0.05, 0.04, 0)),
        "scarf": loop(96, (0.0, 0, 0.02), (0.03, 0, -0.02)),
        "leg.L": rest((-1.10, 0, 0.08)), "shin.L": rest((1.06, 0, 0)), "foot.L": rest((0.07, 0, 0)),
        "leg.R": rest((-1.08, 0, -0.08)), "shin.R": rest((1.16, 0, 0)), "foot.R": rest((-0.05, 0, 0)),
        "arm.L": loop(96, (-0.36, 0, 0.02), (-0.39, 0, 0.01)),
        "forearm.L": loop(96, (-0.92, 0, 0.10), (-0.95, 0, 0.10)),
        "arm.R": loop(96, (-0.40, 0, 0.12), (-0.43, 0, 0.13)),
        "forearm.R": loop(96, (-0.70, 0, -0.04), (-0.67, 0, -0.04)),
        "lantern": loop(96, (1.05, 0.03, 0), (1.08, -0.04, 0), (1.06, 0.04, 0)),
    }, loc={"hips": rest((0, -0.185, -0.06))})


def build_walker():
    reset()
    rig = armature("walker_rig", BONES)
    p = Sculpt("walker", default_mat="cloth")
    looks = {"build_head": "skin", "build_hair": "hair"}
    for part in (build_legs, build_coat, build_sleeves, build_scarf, build_satchel, build_lantern, build_head, build_hair, build_hat):
        p.look = p.default_mat = looks.get(part.__name__, "cloth")
        part(p)
    obj = p.build(parent=rig)
    finish_person(obj, "walker", 1024)
    animate(rig)
    export("walker.glb", animations=True)
    compact(os.path.join(out_dir(), "walker.glb"))


if __name__ == "__main__":
    build_walker()

"""Sculpted elements shared by the monuments and landmarks: angels, urns, drapery, masonry, lanterns."""
import math

import bmesh
import bpy
from mathutils import Matrix, Vector

from build_walker import HC, head_point
from common import TAU, rgb, rot
from kit import catmull, cell, clamp, gauss, lerp, smooth

LIME, LIME_DK = "b8b4a8", "8b887e"
MARBLE, MARBLE_HI = "dfd9cc", "ece7dc"
GRANITE, GRANITE_DK = "777b80", "565a60"
SAND, SAND_DK = "c4a882", "9e8360"
IRON, BRASS = "2b2e34", "cfa04b"


# --- mouldings --------------------------------------------------------------

def plinth(m, z0, h, half, color, mat, hy=None, lip=0.05):
    """A base block that steps in with an ogee."""
    hy = half if hy is None else hy
    m.prism((0, 0, z0), half, hy, [(0, 0), (0, h * 0.62), (-lip * 0.25, h * 0.70), (-lip * 0.45, h * 0.84), (-lip, h * 0.92), (-lip, h)], color, mat, 0.018)


def cornice(m, z0, h, half, color, mat, hy=None, out=0.06):
    hy = half if hy is None else hy
    m.prism((0, 0, z0), half, hy, [(0, 0), (out * 0.25, h * 0.10), (out * 0.45, h * 0.32), (out * 0.95, h * 0.46), (out, h * 0.55), (out, h * 0.84), (out * 0.7, h)], color, mat, 0.014)


def tablet(m, c, size, color, mat="marble"):
    """A name plate: smooth field inside a raised bead (the field stays flat for the live inscription)."""
    m.box(c, size, color, mat, bevel=0.007)
    if m.hi:
        w, h = size[0] / 2 - 0.014, size[2] / 2 - 0.014
        y = c[1] - size[1] / 2
        pts = [(-w, h), (w, h), (w, -h), (-w, -h), (-w, h)]
        for a, b in zip(pts, pts[1:]):
            m.rod((c[0] + a[0], y, c[2] + a[1]), (c[0] + b[0], y, c[2] + b[1]), 0.0055, color, mat)


def letters(m, text, size, at, depth, color, mat, spacing=1.15):
    """Raised capitals (sculpt only)."""
    if not m.hi:
        return
    cu = bpy.data.curves.new("t", "FONT")
    cu.body, cu.size, cu.extrude, cu.bevel_depth = text, size, depth, 0.003
    cu.align_x, cu.align_y, cu.space_character = "CENTER", "CENTER", spacing
    o = bpy.data.objects.new("t", cu)
    bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.update()
    me = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    tmp = bmesh.new()
    tmp.from_mesh(me)
    o.to_mesh_clear()
    bpy.data.objects.remove(o)
    m.add(tmp, color, mat, rot(math.pi / 2, 0, 0), at, smooth_=False)


def braid(m, a, b, width, strands, turns, color, mat="limestone", thick=0.013, y=0.0):
    """Interlaced knotwork running from a to b on a face that looks towards -Y (sculpt only)."""
    if not m.hi:
        return
    a, b = Vector(a), Vector(b)
    d = (b - a)
    side = Vector((-d.z, 0, d.x)).normalized()
    for k in range(strands):
        ph = TAU * k / strands
        pts = []
        for i in range(turns * 10 + 1):
            t = i / (turns * 10)
            w = TAU * turns * t + ph
            p = a + d * t + side * math.sin(w) * width
            pts.append((p.x, p.y + y - 0.005 - 0.006 * math.sin(2 * w + (k % 2) * math.pi), p.z))
        m.sweep(pts, thick, color, mat, steps=(4, turns * 14))


def sprig(m, a, b, leaves, size, color, mat="limestone", bend=0.05):
    """A carved branch with paired leaves on a -Y face (sculpt only)."""
    if not m.hi:
        return
    a, b = Vector(a), Vector(b)
    d = b - a
    side = Vector((-d.z, 0, d.x)).normalized()
    path = [a + d * t + side * bend * math.sin(t * math.pi) for t in (0, 0.25, 0.5, 0.75, 1)]
    m.sweep([tuple(p) for p in path], [0.008, 0.007, 0.006, 0.005, 0.003], color, mat)
    for i in range(leaves):
        t = (i + 0.6) / leaves
        q = Vector(catmull([tuple(p) for p in path], t))
        for s in (1, -1):
            o = (d.normalized() * 0.7 + side * s).normalized()
            c = q + o * size * 0.8
            ang = math.atan2(o.z, o.x)
            m.ball(c, (size, 0.010, size * 0.42), color, mat, r=rot(0, -ang, 0), seg=(6, 14), rings=(4, 10))


# --- urns and cloth ----------------------------------------------------------

def urn(m, z, k, color=MARBLE, hi=MARBLE_HI, mat="marble", open_=False):
    """A classical urn: turned foot, gadrooned bowl, flared lip, and a lid with a finial unless it is open."""
    foot = [(0.15, 0), (0.15, 0.03), (0.12, 0.045), (0.065, 0.09), (0.055, 0.13), (0.085, 0.15)]
    m.lathe((0, 0, z), [(r * k, h * k) for r, h in foot], color, mat, (12, 56))
    bowl = [(0.06, 0.14), (0.15, 0.19), (0.215, 0.28), (0.235, 0.37), (0.20, 0.45), (0.15, 0.50), (0.145, 0.54)]
    gad = lambda a, t, h: 1 + 0.045 * (abs(math.sin(a * 9)) - 0.5) * smooth(0.62, 0.3, t) if m.hi else 1
    m.lathe((0, 0, z), [(r * k, h * k) for r, h in bowl], hi, mat, (14, 120), curve=8, wave=gad, cap=False)
    lip = [(0.145, 0.53), (0.19, 0.565), (0.235, 0.585), (0.235, 0.61), (0.20, 0.62)]
    lip += [(0.16, 0.60), (0.12, 0.52)] if open_ else [(0.15, 0.66), (0.06, 0.70), (0.035, 0.725), (0.055, 0.76), (0.03, 0.80), (0.003, 0.82)]
    m.lathe((0, 0, z), [(r * k, h * k) for r, h in lip], color, mat, (14, 56), cap=False)
    for s in (1, -1):      # scrolled handles
        m.sweep([(s * 0.14 * k, 0, z + 0.51 * k), (s * 0.25 * k, 0, z + 0.53 * k), (s * 0.285 * k, 0, z + 0.44 * k), (s * 0.225 * k, 0, z + 0.34 * k)],
                [0.014 * k, 0.018 * k, 0.018 * k, 0.014 * k], color, mat, sides=(5, 12), steps=(5, 20))


def drape(m, env, top, hem, color, mat="marble", seed=0.0, depth=0.02, nu=(26, 150), nv=(8, 60)):
    """Cloth thrown over something round. env(z) -> radius it must clear, hem(a) -> how low it falls."""
    def fn(u, v):
        a = TAU * u
        z = lerp(top, hem(a), v ** 1.15)
        r = env(z) + 0.012
        loose = smooth(0.15, 1.0, v)
        f = 0.55 * math.sin(a * 9 + seed + v * 1.2) + 0.35 * math.sin(a * 15 - seed * 2) + 0.25 * math.sin(a * 5 + 1 - v * 2)
        r += depth * loose * (f + 0.7)
        if m.hi:
            r += 0.003 * math.sin(a * 41 + 6 * math.sin(v * 7)) * loose - 0.006 * gauss(v, 0.96, 0.012)
        return Vector((math.cos(a) * r, math.sin(a) * r, z))
    m.grid(fn, nu, nv, color, mat, closed=True, cap0=True)


# --- the angels ---------------------------------------------------------------

ROBE = [  # z, rx, ry, cy
    (0.00, 0.205, 0.185, 0.010), (0.06, 0.188, 0.168, 0.008), (0.20, 0.160, 0.142, 0.004), (0.40, 0.138, 0.120, 0.0),
    (0.58, 0.116, 0.096, 0.0), (0.67, 0.108, 0.088, 0.0), (0.78, 0.122, 0.096, -0.004), (0.88, 0.128, 0.088, 0.002),
    (0.945, 0.112, 0.072, 0.008), (0.985, 0.062, 0.054, 0.006), (1.03, 0.045, 0.046, 0.0),
]


def _row(rows, z):
    lo, hi = 0.0, 1.0
    for _ in range(20):
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if catmull(rows, mid)[0] < z else (lo, mid)
    return catmull(rows, lo)[1:]


def angel(m, z0, k, weep=False, color=MARBLE, hi=MARBLE_HI):
    """A draped marble angel, 1.2 units tall. weep: face buried in her hands, wings folded low."""
    old = m.tf
    m.tf = old @ Matrix.Translation((0, 0, z0)) @ Matrix.Scale(k, 4)

    def robe(u, v):
        a = TAU * u
        z = 1.03 * (v ** 0.92)
        rx, ry, cy = _row(ROBE, z)
        s, c = math.sin(a), math.cos(a)
        low = smooth(0.66, 0.05, z)
        f = 0.5 * math.sin(a * 8 + 1.3 * math.sin(z * 5)) + 0.34 * math.sin(a * 13 + 2 + z * 3) + 0.3 * math.sin(a * 5 - 1)
        o = 0.017 * low * f + 0.010 * smooth(0.04, 0.0, z) * (1 + f)
        if m.hi:
            o += 0.0035 * low * math.sin(a * 27 + 3 * math.sin(z * 9))
            o += 0.006 * gauss(z, 0.655, 0.016) + 0.003 * gauss(z, 0.655, 0.004)                       # cord at the waist
            o += 0.005 * smooth(0.64, 0.72, z) * smooth(0.98, 0.9, z) * math.sin(a * 12 + 9 * abs(math.sin(a)) * (z - 0.6) * 4)  # bodice gathers
            o += 0.007 * gauss((z - 0.50 - 0.16 * s) % 0.13, 0.065, 0.02) * smooth(0.3, 0.45, z) * smooth(0.64, 0.6, z)
        return Vector(((rx + o) * s, cy - (ry + o) * c, z))

    m.density = 1.25
    m.grid(robe, (16, 150), (11, 130), color, "marble", closed=True)

    bow = 0.52 if weep else 0.30
    hs = 0.62
    nod = Matrix.Translation((0, -0.012 if weep else -0.004, 1.085)) @ rot(bow, 0, 0) @ Matrix.Scale(hs, 4)
    m.density = 2.2

    def face(u, v):
        a = TAU * u - math.pi
        a -= 0.55 * math.sin(a)
        e = (v - 0.5) * math.pi * 0.985
        p = head_point(a, e) - HC
        if m.hi:       # closed lids
            for s in (1, -1):
                p.y -= 0.0055 * gauss(p.x, s * 0.0395, 0.020) * gauss(p.z, 0.002, 0.010) * (p.y < 0)
                p.y += 0.0020 * gauss(p.x, s * 0.0395, 0.019) * gauss(p.z + 9 * (p.x - s * 0.0395) ** 2, -0.006, 0.0018) * (p.y < 0)
        return nod @ p

    m.grid(face, (16, 120), (12, 90), hi, "marble", closed=True, cap0=True, cap1=True)

    def hair(u, v):
        a = TAU * u
        f = abs((a + math.pi) % TAU - math.pi)
        line = 0.60 - 0.75 * smooth(0.55, 1.35, f) - 0.60 * smooth(1.6, 2.4, f)
        e = lerp(line, 1.5, v)
        w = 0.5 + 0.5 * math.sin(a * 17 + 3 * math.sin(a * 4 + v * 5) + v * 6)
        p = head_point(a, e, 0.006 + (0.020 + (0.008 * w if m.hi else 0.004)) * smooth(0, 0.14, v)) - HC
        return nod @ p

    m.grid(hair, (16, 170), (6, 50), color, "marble", closed=True, cap1=True)
    m.ball(nod @ Vector((0, 0.125, -0.035)), (0.046 * 0.9, 0.040 * 0.9, 0.040 * 0.9), color, "marble", seg=(8, 24), rings=(5, 16))

    m.density = 1.5
    for s in (1, -1):
        if weep:
            arm = [(s * 0.105, 0.0, 0.915), (s * 0.150, -0.045, 0.80), (s * 0.118, -0.125, 0.835), (s * 0.050, -0.132, 0.985), (s * 0.034, -0.122, 1.045)]
            palm, pr = Vector((s * 0.030, -0.116, 1.080)), rot(-0.35, 0, s * 0.35)
        else:
            arm = [(s * 0.105, 0.0, 0.915), (s * 0.158, -0.010, 0.79), (s * 0.140, -0.075, 0.700), (s * 0.060, -0.122, 0.745), (s * 0.024, -0.128, 0.790)]
            palm, pr = Vector((s * 0.013, -0.132, 0.826)), rot(-0.15, s * 0.18, s * 1.1)
        fold = lambda t, a: (0.10 * math.sin(a * 4 + t * 16) * (0.3 + t) if m.hi else 0) + 0.06 * math.sin(t * 20)
        m.sweep(arm, [0.040, 0.046, 0.050, 0.052, 0.040], color, "marble", sides=(8, 40), steps=(8, 46), wave=fold)
        m.ball(palm, (0.019, 0.010, 0.036), hi, "marble", r=pr, seg=(6, 16), rings=(5, 12))
        if m.hi:
            for f in range(4):
                o = pr @ Vector(((f - 1.5) * 0.0088, -0.004, 0.0))
                u = pr @ Vector(((f - 1.5) * 0.0098, -0.002, 0.045))
                m.sweep([tuple(palm + o), tuple(palm + (o + u) / 2 + pr @ Vector((0, -0.004, 0))), tuple(palm + u)], [0.0054, 0.0052, 0.004], hi, "marble")

    wings(m, color, hi, weep)
    m.tf, m.density = old, 1.0


def wings(m, color, hi, low):
    """Feathered wings: a bent arm of coverts from which the long primaries fan down."""
    if low:      # folded, sheltering
        arm = [(0.045, 0.082, 0.86), (0.130, 0.128, 1.02), (0.225, 0.150, 1.12), (0.305, 0.140, 1.08), (0.345, 0.115, 0.95)]
        tip = [(0.035, 0.120, 0.44), (0.085, 0.170, 0.26), (0.165, 0.195, 0.13), (0.265, 0.190, 0.10), (0.365, 0.135, 0.26)]
    else:        # raised, half open
        arm = [(0.045, 0.082, 0.84), (0.150, 0.150, 1.02), (0.270, 0.205, 1.20), (0.385, 0.225, 1.30), (0.470, 0.215, 1.27)]
        tip = [(0.035, 0.125, 0.46), (0.150, 0.205, 0.34), (0.320, 0.265, 0.40), (0.500, 0.285, 0.62), (0.600, 0.255, 0.98)]
    n = 9

    def relief(s, r):
        h = 0.0
        x = (s * n) % 1 - 0.5
        if r > 0.42:
            h = 0.006 * math.sqrt(max(0, 1 - (2 * x) ** 2)) - 0.0035 * gauss(x, 0, 0.05) + 0.0012 * math.sin((r * 34 + abs(x) * 7) * TAU / 2)
        else:
            for k, (a, b) in enumerate(((0.0, 0.16), (0.14, 0.30), (0.28, 0.46))):
                if a <= r <= b:
                    x = ((s * n * (1.9 - 0.3 * k) + 0.5 * k) % 1) - 0.5
                    t = (r - a) / (b - a)
                    if t < 1 - 0.55 * (2 * x) ** 2:
                        h = max(h, 0.003 + 0.007 * t * math.sqrt(max(0, 1 - (2 * x) ** 2)) - 0.002 * gauss(x, 0, 0.06))
        return h

    for s in (1, -1):
        for face in (1, -1):
            def fn(u, v, s=s, face=face):
                a, b = Vector(catmull(arm, u)), Vector(catmull(tip, u))
                x = (u * n) % 1 - 0.5
                reach = 1 - 0.085 * (2 * x) ** 2 * (0 < u < 1)
                p = a.lerp(b, v * reach)
                p.y += 0.030 * math.sin(v * math.pi) * (1 if not low else 0.6)
                thick = 0.019 * (1 - v) ** 0.7 * smooth(0, 0.08, v + 0.02) * smooth(-0.02, 0.06, u) * smooth(1.02, 0.95, u) + 0.0025
                out = Vector((0.25, -1, 0)).normalized() * face
                p += out * (thick + (relief(u, v) if m.hi else 0.003 * (v < 0.95)))
                return Vector((p.x * s, p.y, p.z))
            m.grid(fn, (19, 190), (5, 80), hi if face > 0 else color, "marble", look=(0, -face, 0))
        m.sweep([(s * p[0], p[1], p[2]) for p in arm], [0.018, 0.024, 0.024, 0.021, 0.012], hi, "marble", sides=(6, 16), steps=(6, 30))


# --- building ----------------------------------------------------------------

def ashlar(m, c, size, color, course=0.30, block=0.55, mat="limestone", joint=0.016, bevel=0.02):
    """A wall or pier of dressed stone: one box for the game, separate blocks in the sculpt."""
    if not m.hi:
        m.box(c, size, color, mat, bevel=bevel)
        return
    sx, sy, sz = size
    m.box(c, (sx - 0.05, sy - 0.05, sz - 0.01), "6f6a5e", "plaster", bevel=0)
    rows = max(1, round(sz / course))
    h = sz / rows
    for i in range(rows):
        z = c[2] - sz / 2 + h * (i + 0.5)
        for axis in (0, 1):
            w, d = (sx, sy) if axis == 0 else (sy, sx)
            n = max(1, round(w / block))
            edges = [0.0] + [clamp((k + (0.5 if i % 2 else 0) + m.rnd.uniform(-0.12, 0.12)) / n) for k in range(0 if i % 2 else 1, n)] + [1.0]
            edges = sorted(set(edges))
            for a, b in zip(edges, edges[1:]):
                if b - a < 0.02:
                    continue
                for s in (1, -1):
                    x = (a + b) / 2 * w - w / 2
                    bw = (b - a) * w - joint
                    t = 0.10
                    off = s * (d / 2 - t / 2 + m.rnd.uniform(-0.007, 0.005))
                    p = (c[0] + x, c[1] + off, z) if axis == 0 else (c[0] + off, c[1] + x, z)
                    tone = m.rnd.uniform(0.80, 1.12)
                    col = "".join(f"{int(clamp(q * tone * f) * 255):02x}" for q, f in zip(rgb(color), (1, m.rnd.uniform(0.97, 1.0), m.rnd.uniform(0.92, 1.0))))
                    m.box(p, (bw, t, h - joint) if axis == 0 else (t, bw, h - joint), col, mat, bevel=0.012)


def roof(m, eave0, eave1, ridge0, ridge1, thick, color, mat="slate", rows=12, width=0.34):
    """A pitched roof slope: a thin slab for the game, staggered slates in the sculpt."""
    e0, e1, r0, r1 = (Vector(v) for v in (eave0, eave1, ridge0, ridge1))
    up = (r0 - e0)
    along = (e1 - e0)
    nrm = along.cross(up).normalized()
    if nrm.z < 0:
        nrm.negate()
    tmp = bmesh.new()
    low = [tmp.verts.new(v - nrm * thick) for v in (e0, e1, r1, r0)]
    top = [tmp.verts.new(v) for v in (e0, e1, r1, r0)]
    for f in ((low[3], low[2], low[1], low[0]), tuple(top), *[(low[i], low[(i + 1) % 4], top[(i + 1) % 4], top[i]) for i in range(4)]):
        tmp.faces.new(f)
    bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
    m.add(tmp, color, mat, smooth_=False)
    if not m.hi:
        return
    for i in range(rows):
        a0, a1 = e0.lerp(r0, i / rows), e1.lerp(r1, i / rows)
        n = max(1, round((a1 - a0).length / width))
        d = (a1 - a0) / n
        s = up / rows
        for k in range(-1, n + 1):
            t0, t1 = clamp(k + (0.5 if i % 2 else 0), 0, n), clamp(k + 1 + (0.5 if i % 2 else 0), 0, n)
            if t1 - t0 < 0.1:
                continue
            gap = 0.03
            tone = m.rnd.uniform(0.72, 1.22)
            col = "".join(f"{int(clamp(q * tone) * 255):02x}" for q in rgb(color))
            drop = s * m.rnd.uniform(-0.05, 0.03)
            tmp = bmesh.new()
            p = [a0 + d * (t0 + gap) + drop, a0 + d * (t1 - gap) + drop, a0 + d * (t1 - gap) + s * 1.25, a0 + d * (t0 + gap) + s * 1.25]
            lift = (0.050, 0.050, 0.008, 0.008)
            b = [tmp.verts.new(q - nrm * 0.02) for q in p]
            t = [tmp.verts.new(q + nrm * o) for q, o in zip(p, lift)]
            for f in (tuple(t), *[(b[j], b[(j + 1) % 4], t[(j + 1) % 4], t[j]) for j in range(4)]):
                tmp.faces.new(f)
            bmesh.ops.recalc_face_normals(tmp, faces=tmp.faces[:])
            m.add(tmp, col, mat, smooth_=False, fix=False)


def lantern(m, c, k=1.0):
    """A six-sided iron lantern hanging from c: crown, glass and guards."""
    x, y, z = c
    at = lambda prof, col, mat="iron", sides=(6, 6), cap=True: m.lathe((x, y, z), [(r * k, h * k) for r, h in prof], col, mat, sides, cap=cap)
    m.rod((x, y, z), (x, y, z - 0.10 * k), 0.012 * k, IRON, sides=(5, 10))
    at([(0.02, -0.07), (0.045, -0.10), (0.05, -0.125), (0.16, -0.20), (0.165, -0.225), (0.10, -0.225)], IRON)
    at([(0.085, -0.515), (0.118, -0.225)], "ffd078", "glow", cap=False)
    at([(0.10, -0.505), (0.118, -0.52), (0.110, -0.55), (0.05, -0.585), (0.018, -0.63), (0.003, -0.645)], IRON)
    for i in range(6):
        a = TAU * i / 6
        o = Vector((math.cos(a), math.sin(a), 0)) * k
        m.rod(Vector(c) + o * 0.124 + Vector((0, 0, -0.222 * k)), Vector(c) + o * 0.094 + Vector((0, 0, -0.512 * k)), 0.007 * k, IRON, sides=(4, 8))


def moss(m, spots):
    for x, y, z, r in spots:
        f = lambda u, v, x=x, y=y, z=z, r=r: Vector((x + math.cos(TAU * u) * r * math.sin(v * math.pi / 2) * (1 + 0.2 * math.sin(TAU * u * 3 + x * 9)),
                                                    y + math.sin(TAU * u) * r * 0.75 * math.sin(v * math.pi / 2), z + r * 0.30 * math.cos(v * math.pi / 2)))
        m.grid(f, (8, 40), (3, 12), "55692f", "moss", closed=True, look=(0, 0, 1))

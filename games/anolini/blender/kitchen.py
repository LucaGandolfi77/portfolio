"""Casa Anolini: every object of the kitchen, modelled from scratch.

blender -b -P kitchen.py -- models      writes ../models/table.bin and supper.bin
blender -b -P kitchen.py -- look DIR    renders the table with Cycles, for comparison

One unit is about 10 cm. Blender is Z-up; the export turns it into Y-up.
Each vertex carries position, normal, uv, baked ambient occlusion and a paint
number: colours live in the game, so one pot can be copper or enamel.
"""
import bpy, json, math, os, random, struct, sys
from math import cos, sin, pi
from mathutils import Vector, noise

HERE = os.path.dirname(os.path.abspath(__file__))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else ['models']
random.seed(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
S.render.engine = 'CYCLES'
S.world = bpy.data.worlds.new('w')
S.world.light_settings.distance = 1.2
PAINT = [bpy.data.materials.new(f'p{i}') for i in range(8)]
MODELS = {}


def mesh(verts, faces, uvs=None, paint=None, smooth=True):
    """verts, faces, uv per vertex, paint: int or function(face centre) -> int"""
    m = bpy.data.meshes.new('m')
    m.from_pydata(verts, [], faces)
    o = bpy.data.objects.new('m', m)
    S.collection.objects.link(o)
    for p in PAINT:
        m.materials.append(p)
    layer = m.uv_layers.new(name='uv')
    for f in m.polygons:
        f.use_smooth = smooth
        f.material_index = paint(f.center) if callable(paint) else (paint or 0)
        if uvs:
            for li in f.loop_indices:
                layer.data[li].uv = uvs[m.loops[li].vertex_index]
    return o


def fix(o):
    """outward normals"""
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def lathe(profile, n=48, paint=0, wave=None, at=(0, 0, 0)):
    """profile: (radius, height[, paint]) from the outside bottom to the inside"""
    v, f, uv, pp = [], [], [], []
    for i, row in enumerate(profile):
        r, h = row[0], row[1]
        for j in range(n):
            a = 2 * pi * j / n
            rr, hh = (wave(a, r, h) if wave else (r, h))
            v.append((rr * cos(a) + at[0], rr * sin(a) + at[1], hh + at[2]))
            uv.append((j / n, i / max(1, len(profile) - 1)))
    for i in range(1, len(profile)):
        for j in range(n):
            k, l = i * n + j, i * n + (j + 1) % n
            f.append((k - n, l - n, l, k))
            pp.append(profile[i][2] if len(profile[i]) > 2 else paint)
    o = mesh(v, f, uv)
    for p, face in zip(pp, o.data.polygons):
        face.material_index = p
    return clean(o)


def clean(o):
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.remove_doubles(threshold=.0004)
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    return o


def tube(points, radius, paint=0, n=10, closed=False):
    """round bar along points; radius may be a function of 0..1"""
    pts = [Vector(p) for p in points]
    v, f, uv = [], [], []
    up = Vector((0, 0, 1))
    m = len(pts)
    for i, p in enumerate(pts):
        d = (pts[(i + 1) % m] - pts[i - 1]) if closed else (pts[min(i + 1, m - 1)] - pts[max(i - 1, 0)])
        d.normalize()
        side = d.cross(up)
        if side.length < .05:
            side = d.cross(Vector((0, 1, 0)))
        side.normalize()
        top = side.cross(d)
        r = radius(i / (m - 1)) if callable(radius) else radius
        for j in range(n):
            a = 2 * pi * j / n
            v.append(p + (side * cos(a) + top * sin(a)) * r)
            uv.append((j / n, i / (m - 1)))
    for i in range(m if closed else m - 1):
        for j in range(n):
            k = (i + 1) % m
            f.append((i * n + j, i * n + (j + 1) % n, k * n + (j + 1) % n, k * n + j))
    if not closed:
        f += [tuple(range(n)), tuple((m - 1) * n + j for j in range(n))]
    return fix(mesh(v, f, uv, paint))


def slab(w, d, h, r, corner, paint=0, at=(0, 0, 0), seg=3):
    """soft rectangular block, flat underneath at z = at.z"""
    ring = []
    for cx, cy, a0 in ((1, 1, 0), (-1, 1, pi / 2), (-1, -1, pi), (1, -1, 1.5 * pi)):
        for i in range(7):
            a = a0 + i / 6 * pi / 2
            ring.append((cx * (w / 2 - corner), cy * (d / 2 - corner), cos(a), sin(a)))
    prof = [(corner, 0)] + [(corner - r + r * cos(t), h - r + r * sin(t)) for t in [i / seg * pi / 2 for i in range(seg + 1)]]
    v, f, uv = [], [], []
    n = len(ring)
    for q, z in prof:
        for x, y, c, s in ring:
            p = (x + c * q + at[0], y + s * q + at[1], z + at[2])
            v.append(p)
            uv.append((p[0] / 4, p[1] / 4))
    for i in range(1, len(prof)):
        for j in range(n):
            f.append(((i - 1) * n + j, (i - 1) * n + (j + 1) % n, i * n + (j + 1) % n, i * n + j))
    f.append(tuple((len(prof) - 1) * n + j for j in range(n)))
    return fix(mesh(v, f, uv, paint))


def ball(at, scale, paint=0, seg=24, rings=14, rot=(0, 0, 0), bump=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings)
    o = bpy.context.object
    for p in PAINT:
        o.data.materials.append(p)
    for v in o.data.vertices:
        c = v.co.copy()
        if bump:
            c *= 1 + bump(c)
        v.co = (c.x * scale[0], c.y * scale[1], c.z * scale[2])
    o.rotation_euler = rot
    o.location = at
    for f in o.data.polygons:
        f.use_smooth = True
        f.material_index = paint
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return o


def join(*parts):
    bpy.ops.object.select_all(action='DESELECT')
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    return bpy.context.object


def model(name, o, ground=True):
    """bakes the occlusion into the vertices and keeps the object"""
    o.name = name
    for other in S.objects:
        other.hide_render = other is not o
    attr = o.data.color_attributes.new('ao', 'FLOAT_COLOR', 'CORNER')
    o.data.color_attributes.active_color = attr
    if ARGS[0] == 'models':
        plane = None
        if ground:
            bpy.ops.mesh.primitive_plane_add(size=30, location=(0, 0, min(v.co.z for v in o.data.vertices) - .004))
            plane = bpy.context.object
        for p in PAINT:
            p.use_nodes = True
        S.cycles.samples = 96
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        S.render.bake.target = 'VERTEX_COLORS'
        bpy.ops.object.bake(type='AO')
        if plane:
            bpy.data.objects.remove(plane, do_unlink=True)
    MODELS[name] = o


# ---------------------------------------------------------------- the objects

def make():
    # The board of an Emilian kitchen: planks held by a cleat at each end.
    planks = [slab(3.92, .84, .24, .035, .05, 0, (0, -1.29 + i * .855, 0)) for i in range(4)]
    ends = [slab(.42, 3.5, .25, .05, .14, 1, (x, 0, 0)) for x in (-2.14, 2.14)]
    bed = slab(3.9, 3.4, .2, .02, .03, 1)
    model('board', join(*planks, *ends, bed))

    # Long plain rolling pin, without handles: slightly fuller in the middle.
    prof = [(.001, -2.5)] + [(.15 * sin(t), -2.5 + .1 * (1 - cos(t))) for t in (.5, 1, 1.35, pi / 2)]
    prof += [(.15 + .035 * sin(pi * i / 16) ** .6, -2.4 + 4.8 * i / 16) for i in range(1, 16)]
    prof += [(.15 * sin(t), 2.5 - .1 * (1 - cos(t))) for t in (pi / 2, 1.35, 1, .5)] + [(.001, 2.5)]
    o = lathe(prof, 28)
    o.data.transform(__import__('mathutils').Matrix.Rotation(pi / 2, 4, 'Y'))
    model('pin', o, False)

    # Eggs and a broken shell
    egg = lambda c: .14 * max(0, c.z) ** 1.5
    model('egg', ball((0, 0, .235), (.235, .235, .275), rot=(pi / 2 - .1, .3, 0), bump=egg))
    n = 40
    rows = [(sin(t) * .24, .26 - cos(t) * .27) for t in [i / 9 * 1.62 for i in range(10)]]
    prof = [(r, h) for r, h in rows] + [(r * .93, h + .012) for r, h in reversed(rows)]
    crack = [random.uniform(-.045, .045) for _ in range(n)]

    def jag(a, r, h):
        k = max(0, (h - .17) / .1)
        return r, h + crack[int(round(a / (2 * pi) * n)) % n] * min(1, k)
    o = lathe(prof, n, 0, jag)
    for f in o.data.polygons:
        c = f.center
        f.material_index = 1 if f.normal.dot(Vector((c.x, c.y, c.z - .26))) < 0 else 0
    model('shell', o)
    model('yolk', ball((0, 0, 0), (.27, .27, .19), seg=28))

    # Stoneware bowl, hand turned
    turn = lambda a, r, h: (r * (1 + .008 * sin(3 * a + h * 9)), h)
    model('bowl', lathe([(.001, .02), (.34, .02), (.38, 0), (.42, .02), (.43, .08), (.62, .2), (.8, .4), (.88, .62), (.9, .7, 1),
                         (.885, .73, 1), (.85, .725, 1), (.83, .68, 1), (.75, .42, 2), (.55, .22, 2), (.3, .13, 2), (.001, .11, 2)], 56, 0, turn))
    lump = lambda c: .10 * noise.noise(c * 3.1) + .05 * noise.noise(c * 8.3 + Vector((3, 1, 2)))
    model('heap', ball((0, 0, .36), (.72, .72, .3), seg=44, rings=22, bump=lump))
    model('dollop', ball((0, 0, .12), (.24, .23, .15), seg=26, rings=16, bump=lambda c: .13 * noise.noise(c * 2.6) + .05 * noise.noise(c * 7)))

    # Wooden spoon
    v, f, uv = [], [], []
    bowl_ = ball((0, 0, 0), (.2, .29, .085), 0, 24, 14)
    for q in bowl_.data.vertices:
        if q.co.z > 0:
            q.co.z = -.055 * (1 - (q.co.x / .2) ** 2 - (q.co.y / .29) ** 2) + .02
    handle = tube([(0, .24 + i * .23, .0 + .05 * (i / 9) ** 2 + .012) for i in range(10)], lambda t: .055 - .012 * sin(pi * t) + .012 * t, 0, 10)
    model('spoon', join(bowl_, handle))

    # Round cutter: brass crown, turned knob
    crimp = lambda a, r, h: (r + (.016 * cos(26 * a) if h < .1 else 0), h)
    crown = lathe([(.40, 0, 0), (.43, 0, 0), (.435, .08, 0), (.43, .22, 0), (.41, .27, 0), (.12, .33, 0), (.001, .33, 0)], 104, 0, crimp)
    knob = lathe([(.13, .32, 1), (.1, .4, 1), (.085, .5, 1), (.13, .6, 1), (.2, .69, 1), (.215, .8, 1), (.17, .9, 1), (.08, .945, 1), (.001, .95, 1)], 32, 1)
    model('stamp', join(crown, knob))

    # Pastry wheel
    N, v, f = 72, [], []
    for x in (-.02, .02):
        for j in range(N):
            a = 2 * pi * j / N
            v.append((x + .035 * sin(12 * a), .3 * cos(a), .3 * sin(a)))
    for x in (-.03, .03):
        for j in range(N):
            a = 2 * pi * j / N
            v.append((x, .22 * cos(a), .22 * sin(a)))
    for j in range(N):
        k = (j + 1) % N
        f += [(j, k, N + k, N + j), (j, k, 2 * N + k, 2 * N + j), (N + j, N + k, 3 * N + k, 3 * N + j)]
    f += [tuple(2 * N + j for j in range(N)), tuple(3 * N + j for j in range(N))]
    disc = fix(mesh(v, f, None, 0))
    fork = tube([(.07, 0, 0), (.07, .16, .1), (.05, .34, .2), (0, .42, .25)], .025, 0, 8)
    fork2 = tube([(-.07, 0, 0), (-.07, .16, .1), (-.05, .34, .2), (0, .42, .25)], .025, 0, 8)
    hand = tube([(0, .4 + i * .11, .24 + i * .068) for i in range(10)], lambda t: .06 + .045 * sin(pi * min(1, t * 1.05)) ** 1.3, 1, 14)
    model('wheel', join(disc, fork, fork2, hand), False)

    # The pasta, three shapes for three towns
    def pasta(name, edge, lump_, n=72, frill=0, teeth=26):
        rings_, v, f, uv = 13, [], [], []
        for i in range(rings_):
            t = i / (rings_ - 1)
            for j in range(n):
                a = 2 * pi * j / n
                ex, ey = edge(a)
                x, y = ex * t, ey * t
                h = .055 + lump_(x, y)
                if t > .93:
                    h = .03 + frill * .4 * sin(teeth * a)
                x *= 1 + (frill * cos(teeth * a) if t > .85 else 0)
                y *= 1 + (frill * cos(teeth * a) if t > .85 else 0)
                h += .006 * noise.noise(Vector((x * 9, y * 9, 1)))
                v.append((x, y, h))
                uv.append((x, y))
        for j in range(n):
            ex, ey = edge(2 * pi * j / n)
            v.append((ex * .985, ey * .985, 0))
            uv.append((ex, ey))
        for i in range(1, rings_ + 1):
            for j in range(n):
                f.append(((i - 1) * n + j, (i - 1) * n + (j + 1) % n, i * n + (j + 1) % n, i * n + j))
        o = clean(mesh(v, f, uv, 0))
        for face in o.data.polygons:
            face.use_smooth = True
        model(name, o)

    dome = lambda cx, cy, rx, ry, h, p=2.0: lambda x, y: h * max(0, 1 - (abs((x - cx) / rx) ** p + abs((y - cy) / ry) ** p)) ** .62
    pasta('anolino', lambda a: (.42 * cos(a), .42 * sin(a)), dome(0, 0, .285, .285, .2), 104, .022, 26)

    def half(a):
        # half moon: straight fold at the back, round at the front
        r = .44
        x, y = r * cos(a), r * sin(a)
        return (x, (y * .34 if y > 0 else y * 1.12) + .06)
    pasta('mezzaluna', half, dome(0, -.12, .29, .21, .19), 96, .018, 24)

    def rect(a):
        c, s_ = cos(a), sin(a)
        k = (abs(c) ** 9 + abs(s_) ** 9) ** (-1 / 9)
        return (.43 * c * k, .56 * s_ * k)
    pasta('tortello', rect, dome(0, .02, .3, .43, .19, 2.6), 112, .02, 34)

    # Pot, lid-less: wide, with two riveted handles
    pot = lathe([(.001, 0), (1.3, 0), (1.42, .03), (1.5, .12), (1.53, .4), (1.55, 1.12), (1.56, 1.16, 1), (1.6, 1.2, 1), (1.6, 1.25, 1), (1.55, 1.27, 1),
                 (1.5, 1.24, 1), (1.485, 1.14, 2), (1.47, .5, 2), (1.44, .16, 2), (1.36, .08, 2), (.001, .07, 2)], 84)
    hs = []
    for sx in (-1, 1):
        hs.append(tube([(sx * (1.5 + .42 * sin(pi * i / 14) ** .7), .42 * cos(pi * i / 14), .9 + .1 * sin(pi * i / 14)) for i in range(15)], .062, 3, 10))
        for y in (-.42, .42):
            hs.append(ball((sx * 1.5, y, .9), (.09, .12, .12), 3, 14, 8))
    model('pot', join(pot, *hs))

    # Cast iron hob, a ring and five fingers
    fingers = []
    for i in range(5):
        a = 2 * pi * i / 5 + .3
        fingers.append(tube([(cos(a) * r, sin(a) * r, .1 - .05 * (r > 1.9)) for r in (.5, 1.0, 1.5, 1.95, 2.1)], .075, 0, 8))
    model('hob', join(lathe([(1.2, 0), (2.25, 0), (2.33, .03), (2.3, .07), (2.0, .05), (1.2, .03), (1.2, 0)], 72), *fingers))

    # Skimmer
    cup = lathe([(.001, -.13), (.25, -.105), (.42, -.04), (.52, .05), (.54, .07), (.52, .075), (.41, -.015), (.25, -.08), (.001, -.105)], 56)
    stem = tube([(0, .5, .05), (0, .62, .16), (0, .8, .42), (0, 1.1, .8), (0, 1.9, 1.75), (0, 2.02, 1.86)], lambda t: .045 + .02 * t, 0, 10)
    model('skimmer', join(cup, stem), False)

    # Soup plate and flat plate; paint 1 is the painted rim
    model('soup', lathe([(.001, .03), (.62, .03), (.66, 0), (.72, .03), (1.05, .2), (1.18, .4), (1.5, .5), (1.62, .54, 1), (1.65, .565, 1), (1.62, .585, 1),
                         (1.5, .55, 0), (1.17, .455, 0), (1.08, .39, 0), (.98, .22, 0), (.7, .11, 0), (.001, .1, 0)], 88, 0, turn))
    model('flat', lathe([(.001, .03), (.8, .03), (.84, 0), (.9, .03), (1.25, .12), (1.56, .22), (1.66, .26, 1), (1.69, .285, 1), (1.66, .305, 1),
                         (1.53, .27, 0), (1.22, .175, 0), (1.05, .12, 0), (.001, .1, 0)], 88, 0, turn))

    # A piece of Parmigiano: rind outside, broken faces inside
    v, f, uv = [], [], []
    Na, Nr, Nh = 14, 10, 6
    idx = {}

    def P(i, j, k):
        if (i, j, k) not in idx:
            a, r, h = -.42 + .84 * i / Na, 1.15 * j / Nr, .62 * k / Nh
            p = Vector((r * sin(a), r * cos(a) - .75, h))
            inside = j < Nr
            if inside:
                q = .035 * noise.noise_vector(p * 5) + .018 * noise.noise_vector(p * 13)
                p += Vector((q.x, q.y, q.z if 0 < k else 0))
            idx[i, j, k] = len(v)
            v.append(p)
            uv.append((p.x, p.y))
        return idx[i, j, k]
    pp = []
    for i in range(Na):
        for j in range(Nr):
            for k in (0, Nh):
                f.append((P(i, j, k), P(i + 1, j, k), P(i + 1, j + 1, k), P(i, j + 1, k)))
                pp.append(1 if j == Nr - 1 and k else 0)
        for k in range(Nh):
            f.append((P(i, Nr, k), P(i + 1, Nr, k), P(i + 1, Nr, k + 1), P(i, Nr, k + 1)))
            pp.append(1)
    for i in (0, Na):
        for j in range(Nr):
            for k in range(Nh):
                f.append((P(i, j, k), P(i, j + 1, k), P(i, j + 1, k + 1), P(i, j, k + 1)))
                pp.append(1 if j == Nr - 1 else 0)
    o = mesh(v, f, uv)
    for p, face in zip(pp, o.data.polygons):
        face.material_index = p
    model('cheese', clean(o))

    # Hand grater: curved plate on a wire frame
    v, f, uv = [], [], []
    for i in range(13):
        for j in range(25):
            x, y = (i / 12 - .5) * .72, (j / 24 - .5) * 1.3
            tooth = .03 if (i % 2 and j % 2 and 0 < i < 12 and 1 < j < 23) else 0
            v.append((x, y, .16 * (1 - (x / .36) ** 2) + tooth))
            uv.append((x, y))
    for i in range(12):
        for j in range(24):
            f.append((i * 25 + j, i * 25 + j + 1, (i + 1) * 25 + j + 1, (i + 1) * 25 + j))
    plate_ = mesh(v, f, uv, 0)
    mod = plate_.modifiers.new('s', 'SOLIDIFY'); mod.thickness = .02
    bpy.context.view_layer.objects.active = plate_
    bpy.ops.object.select_all(action='DESELECT'); plate_.select_set(True)
    bpy.ops.object.modifier_apply(modifier='s')
    frame = tube([(-.37, -.68, 0), (-.37, 0, 0), (-.37, .7, 0), (-.3, .95, .02), (-.1, 1.12, .04), (-.09, 1.6, .06), (0, 1.68, .06), (.09, 1.6, .06),
                  (.1, 1.12, .04), (.3, .95, .02), (.37, .7, 0), (.37, 0, 0), (.37, -.68, 0), (0, -.72, 0)], .035, 1, 8, True)
    model('grater', join(plate_, frame), False)

    # A round loaf, floured, with a cross cut in the crust
    def crust(c):
        cut = min(abs(c.x + c.y * .25), abs(c.y - c.x * .25))
        k = max(0, 1 - cut / .13) * max(0, c.z) ** .6 * max(0, 1 - (c.x ** 2 + c.y ** 2) / .72)
        return .05 * noise.noise(c * 2.2) + .02 * noise.noise(c * 7) - .13 * k + .05 * max(0, 1 - abs(cut - .17) / .09) * max(0, c.z)
    o = ball((0, 0, .36), (.86, .8, .42), 0, 72, 40, bump=crust)
    for f in o.data.polygons:
        c = Vector((f.center.x / .86, f.center.y / .8, 0))
        if min(abs(c.x + c.y * .25), abs(c.y - c.x * .25)) < .1 and f.center.z > .55:
            f.material_index = 1
    model('bread', o)

    # Bay leaves
    def leaf(x, y, a, l=.36, w=.11):
        v, f = [], []
        for i in range(9):
            t = i / 8
            for j in (-1, -.5, 0, .5, 1):
                q = w * sin(pi * t ** .8) * j
                px, py = t * l, q
                z = .03 + .07 * sin(t * 2.4) + .05 * abs(j) * sin(pi * t)
                v.append((x + px * cos(a) - py * sin(a), y + px * sin(a) + py * cos(a), z))
        for i in range(8):
            for j in range(4):
                f.append((i * 5 + j, i * 5 + j + 1, i * 5 + j + 6, i * 5 + j + 5))
        return mesh(v, f, None, 0)
    twig = tube([(-.5 + i * .13, .05 * sin(i * .7), .05) for i in range(9)], lambda t: .022 * (1.2 - t), 1, 6)
    leaves = [leaf(-.4 + i * .13, .05 * sin(i * .7), (1 if i % 2 else -1) * (1.0 - .07 * i), .42 - .02 * i) for i in range(7)] + [leaf(.5, .02, .1)]
    model('bay', join(twig, *leaves))

    # Oil lamp for the evening table: brass foot, glass kept simple
    model('lamp', lathe([(.001, 0), (.42, 0), (.45, .04), (.4, .1), (.16, .16), (.12, .26), (.3, .36), (.36, .48), (.3, .6), (.16, .66), (.17, .74),
                         (.16, .76, 1), (.26, .92, 1), (.28, 1.1, 1), (.2, 1.4, 1), (.14, 1.75, 1), (.15, 1.95, 1), (.13, 1.95, 1), (.001, 1.9, 1)], 40))

    # Pitcher
    def lip(a, r, h):
        k = max(0, (h - .95) / .3)
        return r * (1 + .22 * k * max(0, cos(a)) ** 6), h + .06 * k * max(0, cos(a)) ** 6
    body = lathe([(.001, 0), (.38, 0), (.42, .04), (.55, .3), (.56, .5), (.45, .8), (.36, 1.0), (.39, 1.2), (.42, 1.28, 1), (.4, 1.29, 1), (.36, 1.2, 0), (.33, 1.0, 0), (.4, .75, 0), (.001, .5, 0)], 48, 0, lip)
    ear = tube([(-.36, 0, 1.1), (-.6, 0, 1.15), (-.76, 0, .95), (-.72, 0, .65), (-.52, 0, .45)], .05, 0, 10)
    model('jug', join(body, ear))

    # The tea towel: a real cloth, dropped and pushed until it creases
    n = 58
    v, f, uv = [], [], []
    for i in range(n):
        for j in range(n):
            x, y = (i / (n - 1) - .5) * 3.4, (j / (n - 1) - .5) * 3.4
            z = .32 + .2 * noise.noise(Vector((x * .9, y * .9, 4))) + .05 * noise.noise(Vector((x * 2.6, y * 2.6, 9)))
            v.append((x * .93, y * .955, z))
            uv.append((i / (n - 1), j / (n - 1)))
    for i in range(n - 1):
        for j in range(n - 1):
            f.append((i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1))
    o = mesh(v, f, uv, 0)
    floor = slab(20, 20, .1, .02, .1, 0, (0, 0, -.1))
    bpy.context.view_layer.objects.active = floor
    floor.modifiers.new('c', 'COLLISION')
    floor.collision.thickness_outer = .012
    floor.collision.cloth_friction = 12
    c = o.modifiers.new('c', 'CLOTH')
    c.settings.quality = 8
    c.settings.mass = .3
    c.settings.tension_stiffness = c.settings.compression_stiffness = 25
    c.settings.bending_stiffness = .35
    c.collision_settings.distance_min = .012
    for fr in range(1, 70):
        S.frame_set(fr)
    dg = bpy.context.evaluated_depsgraph_get()
    flat = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    o.modifiers.clear()
    o.data = flat
    bpy.data.objects.remove(floor, do_unlink=True)
    S.frame_set(1)
    for q in o.data.vertices:
        x, y = q.co.x, q.co.y
        q.co.z = q.co.z * .8 + .07 * max(0, noise.noise(Vector((x * .55 + y * .5, y * .9 - x * .35, 2)))) + .06 * max(0, 1 - abs(x * .8 + y * .45 - .5 + .2 * sin(y * 2)) / .16) ** 2
    model('cloth', o)


def export(path, names):
    head, blob, tot = {}, bytearray(), 0
    for name in names:
        o = MODELS[name]
        m = o.data
        m.calc_loop_triangles()
        uvl = m.uv_layers.active
        ao = m.color_attributes['ao'].data
        normals = m.corner_normals
        lo = [min(v.co[i] for v in m.vertices) for i in range(3)]
        hi = [max(v.co[i] for v in m.vertices) for i in range(3)]
        size = [max(1e-5, hi[i] - lo[i]) for i in range(3)]
        # average AO where corners share a vertex: the bake is noisy per corner
        acc = {}
        for l in m.loops:
            a = acc.setdefault(l.vertex_index, [0, 0]); a[0] += ao[l.index].color[0]; a[1] += 1
        us = [u.uv[i] for u in uvl.data for i in (0, 1)] or [0, 1]
        ulo, uhi = min(us), max(max(us), min(us) + 1e-5)
        seen, verts, inds = {}, bytearray(), []
        for t in m.loop_triangles:
            for li in t.loops:
                l = m.loops[li]
                co = m.vertices[l.vertex_index].co
                nn = normals[li].vector
                q = [round((co[i] - lo[i]) / size[i] * 65535) for i in range(3)]
                k = acc[l.vertex_index]
                uvq = [round((c_ - ulo) / (uhi - ulo) * 65535) for c_ in uvl.data[li].uv]
                rec = struct.pack('<HHHBBbbbbHH', q[0], q[2], 65535 - q[1], round(max(0, min(1, k[0] / k[1])) * 255), t.material_index,
                                  round(nn.x * 127), round(nn.z * 127), round(-nn.y * 127), 0, *uvq)
                if rec not in seen:
                    seen[rec] = len(seen)
                    verts += rec
                inds.append(seen[rec])
        assert len(seen) < 65536
        head[name] = dict(v=len(seen), i=len(inds), at=len(blob), min=[round(lo[0], 5), round(lo[2], 5), round(-hi[1], 5)],
                          size=[round(size[0], 5), round(size[2], 5), round(size[1], 5)], uv=[round(ulo, 5), round(uhi - ulo, 5)])
        blob += verts + struct.pack(f'<{len(inds)}H', *inds)
        blob += b'\0' * (-len(blob) % 4)
        tot += len(seen)
        print(f'MODEL {name:10} {len(seen):6} verts {len(inds) // 3:6} tris')
    j = json.dumps(head, separators=(',', ':')).encode()
    j += b' ' * (-(len(j) + 4) % 4)
    with open(path, 'wb') as fh:
        fh.write(struct.pack('<I', len(j)) + j + blob)
    print('MODEL total', tot, 'verts', os.path.getsize(path), 'bytes')


make()
if ARGS[0] == 'models':
    # the first step loads alone, the rest follows while the hands are in the flour
    first = ['board', 'pin', 'egg', 'shell', 'yolk', 'bowl', 'bay', 'cloth']
    export(os.path.join(HERE, '..', 'models', 'table.bin'), first)
    export(os.path.join(HERE, '..', 'models', 'supper.bin'), [n for n in MODELS if n not in first])
if ARGS[0] == 'look':
    sys.path.insert(0, HERE)
    import look
    look.run(S, MODELS, PAINT, ARGS[1])

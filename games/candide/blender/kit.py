"""Carved, painted, slightly worn wood: small builders shared by every model, and the exporter.
Blender axes: X right, Y away from the viewer, Z up. The game gets (x, z, -y).
A .bin file is: uint32 length, JSON, padding, then vertices (16 bytes: int16 xyz + pad, int8 normal + kind, uint8 colour) and indices."""
import bpy, bmesh, json, math, os, random, struct
from math import pi, sin, cos, radians
from mathutils import Vector, Matrix, noise, Euler
from mathutils.bvhtree import BVHTree

KIND = dict(matte=0, gloss=1, metal=2, leaf=3, glow=4, cloth=5, water=6)
SPEC = {}
FNS = {}  # colours that depend on the place: name -> f(point, normal) -> linear rgb
rng = random.Random(5)


def lin(h):
    h = h.lstrip('#')
    return Vector([(lambda c: c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)])


def srgb(c):
    return [max(0, min(255, round(255 * (x * 12.92 if x <= .0031308 else 1.055 * x ** (1 / 2.4) - .055)))) for x in c]


def paint(a, b=None, var=.07, kind='matte', scale=3.5):
    """A colour (or a bottom-to-top pair) as a material the exporter understands."""
    key = f'{a}|{b}|{var}|{kind}|{scale}'
    if key not in SPEC:
        m = bpy.data.materials.new(key[:60]); SPEC[key] = m; m['a'] = a; m['b'] = b or a; m['var'] = var; m['kind'] = kind; m['scale'] = scale
    return SPEC[key]


WORN = lambda: paint('#e6c894', var=.05)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); SPEC.clear(); rng.seed(5)


def obj(name, bm, mats, smooth=True, bevel=0, seg=2, sub=0, wear=True, angle=40):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    mats = mats if isinstance(mats, (list, tuple)) else [mats]
    for m in mats: me.materials.append(m)
    if bevel:
        if wear: me.materials.append(WORN())
        md = o.modifiers.new('b', 'BEVEL'); md.width = bevel; md.segments = seg; md.limit_method = 'ANGLE'; md.angle_limit = radians(35); md.harden_normals = False
        if wear: md.material = len(me.materials) - 1
    if sub: md = o.modifiers.new('s', 'SUBSURF'); md.levels = sub; md.render_levels = sub
    o['smooth'] = angle if smooth else 0
    return o


def at(o, loc=(0, 0, 0), rot=(0, 0, 0), scale=1):
    s = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    o.matrix_world = Matrix.LocRotScale(Vector(loc), Euler([radians(a) for a in rot]), Vector(s))
    return o


def box(size, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.012, taper=1, wear=True, seg=1, bend=0):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        k = taper if v.co.z > 0 else 1
        v.co = Vector((v.co.x * size[0] * k, v.co.y * size[1] * k, v.co.z * size[2]))
    if bend:
        for v in bm.verts: v.co += Vector([(rng.random() - .5) * bend for _ in range(3)])
    return at(obj('box', bm, mat, bevel=min(bevel, min(size) * .3), seg=seg, wear=wear), loc, rot)


def lathe(profile, mat, loc=(0, 0, 0), rot=(0, 0, 0), n=20, squash=1, wave=0, waves=8, scale=1, arc=360, caps=True, angle=50):
    """profile: [(radius, z)]; mats may be a list with one per ring gap."""
    if profile[-1][1] < profile[0][1]: profile = profile[::-1]
    bm = bmesh.new(); rings = []; full = arc == 360; m = n if full else n + 1
    for r, z in profile:
        ring = []
        for i in range(m):
            a = radians(arc) * i / n; k = r * (1 + wave * sin(a * waves) * (1 if r else 0))
            ring.append(bm.verts.new((k * cos(a), k * sin(a) * squash, z)))
        rings.append(ring)
    mats = mat if isinstance(mat, (list, tuple)) else [mat]
    for j in range(len(rings) - 1):
        for i in range(n):
            a, b = rings[j], rings[j + 1]; k = (i + 1) % m
            f = bm.faces.new((a[i], a[k], b[k], b[i])); f.material_index = min(j, len(mats) - 1)
    if caps and full:
        if profile[0][0] > 1e-4: bm.faces.new(list(reversed(rings[0])))
        if profile[-1][0] > 1e-4: f = bm.faces.new(rings[-1]); f.material_index = len(mats) - 1
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    return at(obj('lathe', bm, mats, angle=angle), loc, rot, scale)


def ball(r, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=1, n=2, jitter=0, seed=0):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=n, radius=r)
    if jitter:
        for v in bm.verts: v.co *= 1 + jitter * noise.noise(v.co / r * 1.7 + Vector((seed, 0, 0)))
    return at(obj('ball', bm, mat, angle=80), loc, rot, scale)


def rod(a, b, r, mat, r2=None, n=8):
    a, b = Vector(a), Vector(b); d = b - a; r2 = r if r2 is None else r2
    o = lathe([(r, 0), (r2, d.length)], mat, n=n)
    o.matrix_world = Matrix.Translation(a) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    return o


def tube(points, r, mat, n=7, r2=None):
    """A bent dowel through the points."""
    P = [Vector(p) for p in points]; bm = bmesh.new(); rings = []; x = None
    for i, p in enumerate(P):
        t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized(); x = (x - t * x.dot(t)).normalized() if x else (t.cross(Vector((0, 0, 1))).normalized() if abs(t.z) < .95 else Vector((1, 0, 0)))
        y = x.cross(t); k = r + ((r2 if r2 is not None else r) - r) * i / (len(P) - 1)
        rings.append([bm.verts.new(p + (x * cos(2 * pi * j / n) + y * sin(2 * pi * j / n)) * k) for j in range(n)])
    for a, b in zip(rings, rings[1:]):
        for j in range(n): bm.faces.new((a[j], b[j], b[(j + 1) % n], a[(j + 1) % n]))
    bm.faces.new(rings[0]); bm.faces.new(list(reversed(rings[-1])))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj('tube', bm, mat, angle=60)


def plate(points, depth, mat, loc=(0, 0, 0), rot=(0, 0, 0), bevel=.01, wear=True):
    """A flat cut-out, drawn on XZ and given a thickness: the scenery of a toy theatre."""
    bm = bmesh.new(); vs = [bm.verts.new((x, -depth / 2, z)) for x, z in points]; f = bm.faces.new(vs)
    g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, vec=(0, depth, 0), verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return at(obj('plate', bm, mat, bevel=bevel, seg=1, wear=wear, angle=30), loc, rot)


def leaf(L, W, mat, loc, rot=(0, 0, 0), fold=.25, droop=.2, n=2):
    bm = bmesh.new(); rows = []
    for i in range(n + 2):
        t = i / (n + 1); w = W * sin(pi * min(1, t * .92 + .08)) ** .8; z = -droop * L * t * t
        rows.append([bm.verts.new((-w / 2, t * L, z + w * fold)), bm.verts.new((0, t * L, z)), bm.verts.new((w / 2, t * L, z + w * fold))])
    for a, b in zip(rows, rows[1:]):
        for k in (0, 1): bm.faces.new((a[k], a[k + 1], b[k + 1], b[k]))
    return at(obj('leaf', bm, mat, angle=70), loc, rot)


def foliage(center, radius, count, mats, size=.16, squash=.8, seed=1, up=.4):
    """Leaves pinned on a hidden ball, one mesh."""
    r = random.Random(seed); bm = bmesh.new(); c = Vector(center); R = Vector(radius if isinstance(radius, (tuple, list)) else (radius, radius, radius * squash))
    for i in range(count):
        z = 1 - 2 * (i + .5) / count; a = i * 2.39996 + r.random() * .5; s = math.sqrt(max(0, 1 - z * z)); d = Vector((s * cos(a), s * sin(a), z))
        p = c + Vector((d.x * R.x, d.y * R.y, d.z * R.z)) * (.82 + .25 * r.random()); n = (d + Vector((0, 0, up))).normalized()
        t = n.cross(Vector((r.random() - .5, r.random() - .5, r.random() - .5))).normalized(); b = n.cross(t); k = size * (.7 + .6 * r.random())
        q = [p - t * k, p - b * k * .42 + n * k * .12, p + t * k - n * k * .15, p + b * k * .42 + n * k * .12]
        f = bm.faces.new([bm.verts.new(v) for v in q]); f.material_index = r.randrange(len(mats))
    return obj('foliage', bm, mats, angle=0)


def join(name, parts, pivot=(0, 0, 0), parent=None, tag=None):
    """Parts become one node with its pivot. Transforms, bevels and normals are resolved here."""
    n = dict(name=name, parts=[p for p in parts if p], pivot=Vector(pivot), parent=parent, tag=tag)
    return n


def flat(x):
    out = []
    for i in x: out += flat(i) if isinstance(i, (list, tuple)) else ([i] if i else [])
    return out


def export(path, nodes, ao=True, floor=True, rays=26, reach=.9, strength=.75, zero=False):
    bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get(); data = []
    for n in nodes:
        tris = []
        for o in flat(n['parts']):
            e = o.evaluated_get(dg); me = e.to_mesh(); me.transform(o.matrix_world)
            if o.matrix_world.determinant() < 0: me.flip_normals()
            if o.get('smooth', 0): me.set_sharp_from_angle(angle=radians(o['smooth']))
            for p in me.polygons: p.use_smooth = bool(o.get('smooth', 0))
            me.calc_loop_triangles(); cn = me.corner_normals
            zs = [v.co.z for v in me.vertices]; z0, z1 = min(zs), max(zs)
            for t in me.loop_triangles:
                m = me.materials[t.material_index] if me.materials else None
                tris.append(([(me.vertices[v].co.copy(), Vector(cn[l].vector)) for v, l in zip(t.vertices, t.loops)], m, z0, z1))
            e.to_mesh_clear()
        data.append((n, tris))
    tree = None
    if ao:
        V, F = [], []
        for n, tris in data:
            if n['tag'] in ('ghost', 'pang', 'mart', 'noao'): continue
            for c, m, *_ in tris: F.append((len(V), len(V) + 1, len(V) + 2)); V += [p for p, _ in c]
        if floor: k = len(V); V += [Vector(p) for p in ((-60, -60, -.004), (60, -60, -.004), (60, 60, -.004), (-60, 60, -.004))]; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
        tree = BVHTree.FromPolygons(V, F)
    dirs = []
    for i in range(rays):
        z = (i + .5) / rays; a = i * 2.39996; s = math.sqrt(1 - z * z); dirs.append(Vector((s * cos(a), s * sin(a), z)))
    head, vbuf, ibuf, cache = [], bytearray(), bytearray(), {}
    vcount = icount = 0
    for n, tris in data:
        pv = n['pivot']; seen = {}; idx = []; verts = []
        for corners, m, z0, z1 in tris:
            a, b = (None, None) if m['a'] in FNS else (lin(m['a']), lin(m['b'])); kind = m['kind']; var = m['var']; sc = m['scale']
            for p, nr in corners:
                key = (round(p.x, 4), round(p.y, 4), round(p.z, 4), round(nr.x, 1), round(nr.y, 1), round(nr.z, 1), m.name)
                if key not in seen:
                    t = (p.z - z0) / (z1 - z0) if z1 - z0 > 1e-4 else .5
                    if m['a'] in FNS: a = b = FNS[m['a']](p, nr)
                    c = a.lerp(b, t) * (1 + var * 1.6 * noise.noise(p * sc) + var * .8 * noise.noise(p * sc * 4.3 + Vector((9, 2, 5))))
                    k = 1
                    if tree and kind not in ('glow', 'water') and n['tag'] not in ('ghost', 'pang', 'mart', 'noao'):
                        ck = key[:6]
                        if ck not in cache:
                            q = nr.to_track_quat('Z', 'Y'); o0 = p + nr * .012; h = 0
                            for d in dirs:
                                hit = tree.ray_cast(o0, q @ d, reach)
                                if hit[0] is not None: h += 1 - hit[3] / reach
                            cache[ck] = 1 - strength * min(1, 1.35 * h / rays)
                        k = cache[ck]
                    # shadows between pieces go warm, not grey
                    c = Vector((c.x * k ** .8, c.y * k, c.z * k ** 1.08))
                    seen[key] = len(verts); verts.append((p - pv, nr, srgb(c), KIND[kind]))
                idx.append(seen[key])
        if not idx: head.append(dict(n=n['name'], p=n['parent'], t=[round(pv.x, 4), round(pv.z, 4), round(-pv.y, 4)], g=n['tag'])); continue
        ext = max(max(abs(c) for c in v[0]) for v in verts) or 1
        for p, nr, c, kd in verts:
            f = 32767 / ext
            vbuf += struct.pack('<hhhh', round(p.x * f), round(p.z * f), round(-p.y * f), 0)
            vbuf += struct.pack('<bbbb', *[max(-127, min(127, round(x * 127))) for x in (nr.x, nr.z, -nr.y)], kd) + struct.pack('<BBBB', *c, 255)
        wide = len(verts) > 65535; ibuf += struct.pack('<%d%s' % (len(idx), 'I' if wide else 'H'), *idx)
        if len(ibuf) % 4: ibuf += b'\0\0'
        head.append(dict(n=n['name'], p=n['parent'], t=[round(pv.x, 4), round(pv.z, 4), round(-pv.y, 4)], g=n['tag'], s=round(ext, 5), v=[vcount, len(verts)], i=[icount, len(idx)], w=int(wide)))
        vcount += len(verts); icount = len(ibuf)
    for h in head:
        for k in ('p', 'g'):
            if h[k] is None: del h[k]
    if zero:
        off = {h['n']: h['t'] for h in head if 'p' not in h}; par = {h['n']: h.get('p') for h in head}
        def top(n): return top(par[n]) if par[n] else n
        T0 = {h['n']: off[top(h['n'])] for h in head}
        for h in head: h['t'] = [round(a - b, 4) for a, b in zip(h['t'], T0[h['n']])]
    js = json.dumps(dict(vb=len(vbuf), nodes=head), separators=(',', ':')).encode(); js += b' ' * (-(len(js) + 4) % 4)
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, 'wb') as f: f.write(struct.pack('<I', len(js)) + js + vbuf + ibuf)
    print(f'{os.path.basename(path)}: {len(head)} nodes, {vcount} vertices, {sum(h["i"][1] for h in head if "i" in h) // 3} triangles, {(4 + len(js) + len(vbuf) + len(ibuf)) // 1024} KB', flush=True)

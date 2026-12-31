"""Rasputin modelling library: bodies sculpted from soft primitives, one shared skeleton per kind of
creature, vertex colours plus a material kind per vertex, poses written in plain degrees, and glTF
export. Everything is generated: no external models, textures or motion data.
Blender axes: Z up, characters face -Y (glTF +Z). Character's left is +X."""
import bpy, math, os
from mathutils import Vector, Matrix, Quaternion

# material kinds, read by the game's shader from the first UV set (x = (kind + 0.5) / 16)
CLOTH, BRASS, VELVET, STEEL, GLOW, LEATHER, COPPER, HAIR, SKIN, WOOD, EYE, PORCELAIN, OCCULT, GLASS, HEAT, ICE = range(16)
MATT, GOLD, LINEN, STONE = CLOTH, BRASS, CLOTH, PORCELAIN   # names kept from the library this one grew out of

PAL = dict(
    brass=(0.80, 0.50, 0.16), brassd=(0.48, 0.27, 0.08), copper=(0.72, 0.30, 0.14), steel=(0.42, 0.45, 0.50), iron=(0.10, 0.105, 0.12), gun=(0.17, 0.17, 0.19), black=(0.016, 0.015, 0.020), ink=(0.030, 0.027, 0.036),
    velvet=(0.21, 0.010, 0.022), wine=(0.16, 0.012, 0.024), navy=(0.030, 0.050, 0.13), teal=(0.02, 0.12, 0.13), white=(0.80, 0.77, 0.70), cream=(0.72, 0.62, 0.44), red=(0.48, 0.03, 0.03), leather=(0.16, 0.070, 0.030), leatherd=(0.060, 0.030, 0.018),
    skin=(0.56, 0.33, 0.23), pale=(0.62, 0.43, 0.34), lips=(0.36, 0.13, 0.10), hair=(0.040, 0.022, 0.014), beard=(0.060, 0.034, 0.020), grey=(0.30, 0.29, 0.29), porcelain=(0.82, 0.78, 0.72), rouge=(0.70, 0.22, 0.20),
    amber=(1.0, 0.52, 0.14), occult=(0.62, 0.26, 1.0), tesla=(0.45, 0.72, 1.0), wood=(0.22, 0.10, 0.045), rose=(0.62, 0.20, 0.26), pink=(0.78, 0.45, 0.45), gold=(0.95, 0.62, 0.18), ice=(0.62, 0.78, 0.90), ebony=(0.045, 0.032, 0.03), skin2=(0.46, 0.27, 0.18),
)
def col(c):
    return PAL[c] if isinstance(c, str) else c


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


# ------------------------------------------------------------------ raw meshes
class Part:
    """verts, faces, a colour and kind per vertex, bone weights per vertex"""
    def __init__(self):
        self.v, self.f, self.c, self.k, self.w = [], [], [], [], []

    def add(self, v, f, c, k, w):
        n = len(self.v)
        self.v += [Vector(p) for p in v]
        self.f += [tuple(i + n for i in q) for q in f]
        m = len(v)
        self.c += [col(x) for x in c] if isinstance(c, list) else [col(c)] * m
        self.k += k if isinstance(k, list) else [k] * m
        self.w += w if isinstance(w, list) else [w if isinstance(w, dict) else {w: 1.0}] * m
        return self


def loft(rings, close_u=True, cap0=True, cap1=True):
    """rings: lists of points with the same length; returns verts, faces (outward if rings run anticlockwise seen from the end)"""
    v, f, n = [], [], len(rings[0])
    for r in rings:
        v += r
    m = n if close_u else n - 1
    for i in range(len(rings) - 1):
        for j in range(m):
            a, b = i * n + j, i * n + (j + 1) % n
            f.append((a, b, b + n, a + n))
    if cap0:
        v.append(sum((Vector(p) for p in rings[0]), Vector()) / n); c = len(v) - 1
        f += [(c, (j + 1) % n, j) for j in range(m)]
    if cap1:
        o = (len(rings) - 1) * n
        v.append(sum((Vector(p) for p in rings[-1]), Vector()) / n); c = len(v) - 1
        f += [(c, o + j, o + (j + 1) % n) for j in range(m)]
    return v, f


def ring(c, rx, ry, n, axis='z', rot=0.0, shape=None):
    """an ellipse of n points round c; axis is the direction the loft travels"""
    out = []
    for i in range(n):
        a = 2 * math.pi * i / n + rot
        k = shape(a) if shape else 1.0
        x, y = math.cos(a) * rx * k, math.sin(a) * ry * k
        out.append(Vector(c) + (Vector((x, y, 0)) if axis == 'z' else Vector((x, 0, -y)) if axis == 'y' else Vector((0, x, y))))
    return out


def frame(d):
    d = Vector(d).normalized()
    up = Vector((0, 0, 1)) if abs(d.z) < 0.95 else Vector((0, 1, 0))
    s = up.cross(d).normalized()
    return s, d.cross(s).normalized(), d


def tube(path, radii, n=8, flat=1.0, cap=True):
    """a tube along a path; radii per point; flat squashes the second axis"""
    rings = []
    P = [Vector(p) for p in path]
    for i, p in enumerate(P):
        d = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)])
        s, u, _ = frame(d)
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        rings.append([p + s * math.cos(2 * math.pi * j / n) * r + u * math.sin(2 * math.pi * j / n) * r * flat for j in range(n)])
    return loft(rings, True, cap, cap)


def box(c, s, rot=None, bevel=0.0):
    x, y, z = s[0] / 2, s[1] / 2, s[2] / 2
    if bevel:
        b = min(bevel, x * 0.9, y * 0.9, z * 0.9)
        pts = []
        for sz in (-1, 1):
            for (sx, sy) in ((1, 1), (-1, 1), (-1, -1), (1, -1)):
                pts.append((sx, sy, sz))
        # chamfered box: three quads per corner
        v, f, idx = [], [], {}
        def vi(sx, sy, sz, ax):
            k = (sx, sy, sz, ax)
            if k not in idx:
                p = [sx * (x - b), sy * (y - b), sz * (z - b)]
                p[ax] = (sx * x, sy * y, sz * z)[ax]
                idx[k] = len(v); v.append(Vector(p))
            return idx[k]
        for ax in range(3):
            for s1 in (-1, 1):
                o = [i for i in range(3) if i != ax]
                q = []
                for (a, d) in ((-1, -1), (1, -1), (1, 1), (-1, 1)):
                    t = [0, 0, 0]; t[ax] = s1; t[o[0]] = a; t[o[1]] = d
                    q.append(vi(t[0], t[1], t[2], ax))
                if (s1 > 0) == (ax != 1): f.append(tuple(q))
                else: f.append(tuple(reversed(q)))
        for ax in range(3):   # edges
            o = [i for i in range(3) if i != ax]
            for a in (-1, 1):
                for d in (-1, 1):
                    t0 = [0, 0, 0]; t0[o[0]] = a; t0[o[1]] = d; t1 = list(t0); t0[ax] = -1; t1[ax] = 1
                    q = [vi(*t0, o[0]), vi(*t1, o[0]), vi(*t1, o[1]), vi(*t0, o[1])]
                    nrm = Vector([0, 0, 0]); nrm[o[0]] = a; nrm[o[1]] = d
                    A, B, C = v[q[0]], v[q[1]], v[q[2]]
                    if (B - A).cross(C - A).dot(nrm) < 0: q.reverse()
                    f.append(tuple(q))
        for (sx, sy, sz) in pts:
            q = [vi(sx, sy, sz, 0), vi(sx, sy, sz, 1), vi(sx, sy, sz, 2)]
            if (v[q[1]] - v[q[0]]).cross(v[q[2]] - v[q[0]]).dot(Vector((sx, sy, sz))) < 0: q.reverse()
            f.append(tuple(q))
    else:
        v = [Vector((a * x, b_ * y, d * z)) for d in (-1, 1) for (a, b_) in ((1, 1), (-1, 1), (-1, -1), (1, -1))]
        f = [(3, 2, 1, 0), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    if rot is not None:
        R = rot if isinstance(rot, Matrix) else Matrix.Rotation(rot, 3, 'Z')
        v = [R @ p for p in v]
    return [p + Vector(c) for p in v], f


def ball(c, r, n=10, m=7):
    rx, ry, rz = (r, r, r) if not isinstance(r, (tuple, list)) else r
    rings = []
    for i in range(1, m):
        t = math.pi * i / m
        rings.append(ring((c[0], c[1], c[2] - math.cos(t) * rz), math.sin(t) * rx, math.sin(t) * ry, n))
    v, f = loft(rings, True, False, False)
    v += [Vector((c[0], c[1], c[2] - rz)), Vector((c[0], c[1], c[2] + rz))]
    a, b, o = len(v) - 2, len(v) - 1, (m - 2) * n
    f += [(a, (j + 1) % n, j) for j in range(n)] + [(b, o + j, o + (j + 1) % n) for j in range(n)]
    return v, f


def plate(outline, t, bevel=0.0, axis='x'):
    """a flat shape (list of 2D points, anticlockwise) with thickness t, bevelled to a thinner edge: blades, ears, feathers.
    2D (u, v) maps to (y, z) for axis x."""
    n = len(outline)
    c = Vector((sum(p[0] for p in outline) / n, sum(p[1] for p in outline) / n))
    def lift(p, h):
        return Vector((h, p[0], p[1])) if axis == 'x' else Vector((p[0], h, p[1])) if axis == 'y' else Vector((p[0], p[1], h))
    v, f = [], []
    inner = []
    for i, p in enumerate(outline):
        a, b = Vector(outline[i - 1]), Vector(outline[(i + 1) % n])
        e = (b - a).normalized() if (b - a).length > 1e-9 else Vector((1, 0))
        nrm = Vector((-e.y, e.x))
        inner.append(Vector(p) + nrm * bevel)
    for h, pts in ((t / 2, inner), (0, [Vector(p) for p in outline]), (-t / 2, inner)):
        v += [lift(p, h) for p in pts]
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, n + j, n + i), (n + i, n + j, 2 * n + j, 2 * n + i)]
    f += [tuple(range(n - 1, -1, -1)), tuple(range(2 * n, 3 * n))]
    if axis == 'x':
        pass
    else:
        f = [tuple(reversed(q)) for q in f]
    return v, f


# ------------------------------------------------------------------ soft bodies
class Soft:
    """tapered capsules and ellipsoids, each tied to a bone; melted together by a voxel remesh"""
    def __init__(self):
        self.p = []   # (bone, a, b, ra, rb, (sx, sy, sz))
        self.hand_k = self.boot_k = 0; self.limb_b = 1.0   # set by folk.hand and folk.limbs: fingers and soles are added when the body is melted

    def cap(self, bone, a, b, ra, rb=None, sq=(1, 1, 1)):
        self.p.append((bone, Vector(a), Vector(b), ra, rb if rb is not None else ra, sq)); return self

    def ell(self, bone, c, r):
        m = max(r); self.p.append((bone, Vector(c), Vector(c), m, m, (r[0] / m, r[1] / m, r[2] / m))); return self

    def mirror(self):
        """copy every .L part to .R"""
        for (b, a, c, ra, rb, sq) in list(self.p):
            if b.endswith('.L'):
                self.p.append((b[:-2] + '.R', Vector((-a.x, a.y, a.z)), Vector((-c.x, c.y, c.z)), ra, rb, sq))
        return self

    def split(self, bone):
        """take the parts of one bone out, to be melted apart from the rest (jaws)"""
        o = Soft(); o.p = [q for q in self.p if q[0] == bone]; self.p = [q for q in self.p if q[0] != bone]; return o

    def dist(self, q, i):
        b, a, c, ra, rb, sq = self.p[i]
        d = c - a; L2 = d.length_squared
        t = 0 if L2 < 1e-9 else max(0, min(1, (q - a).dot(d) / L2))
        o = q - (a + d * t)
        o = Vector((o.x / sq[0], o.y / sq[1], o.z / sq[2]))
        return (o.length - (ra + (rb - ra) * t)) * min(sq)

    def near(self, q): return min((self.dist(q, i), self.p[i][0]) for i in range(len(self.p)))[1]

    def bake(self, voxel=0.018, tris=3000, smooth=5, push=None, cuts=()):
        me = bpy.data.meshes.new('soft'); v, f = [], []
        for (b, a, c, ra, rb, sq) in self.p:
            d = c - a
            s, u, w = frame(d) if d.length > 1e-6 else (Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
            n, m, rings = 14, 5, []
            for (o, r, sg) in ((a, ra, -1), (c, rb, 1)):
                for i in range(m) if sg < 0 else range(m - 1, -1, -1):
                    t = math.pi / 2 * (i + (0.25 if i == 0 else 0)) / (m - 1)
                    cc, rr = -math.cos(t) * r * (1 if sg < 0 else -1), math.sin(t) * r
                    row = []
                    for j in range(n):
                        an = 2 * math.pi * j / n
                        q = s * math.cos(an) * rr + u * math.sin(an) * rr + w * cc
                        row.append(o + Vector((q.x * sq[0], q.y * sq[1], q.z * sq[2])))
                    rings.append(row)
            vv, ff = loft(rings)
            k = len(v); v += vv; f += [tuple(i + k for i in q) for q in ff]
        me.from_pydata(v, [], f); me.update()
        ob = bpy.data.objects.new('soft', me); bpy.context.scene.collection.objects.link(ob)
        bpy.context.view_layer.objects.active = ob; ob.select_set(True)
        r = ob.modifiers.new('r', 'REMESH'); r.mode = 'VOXEL'; r.voxel_size = voxel; r.use_smooth_shade = True
        s = ob.modifiers.new('s', 'SMOOTH'); s.iterations = smooth; s.factor = 0.5
        bpy.ops.object.modifier_apply(modifier='r'); bpy.ops.object.modifier_apply(modifier='s')
        if push:   # folds go in before the mesh is thinned, so that triangles stay where they are needed
            N = [q.normal.copy() for q in ob.data.vertices]
            for q, nn in zip(ob.data.vertices, N): q.co += nn * push(q.co.copy(), nn)
            ob.data.update()
        n = sum(len(q.vertices) - 2 for q in ob.data.polygons)
        dm = ob.modifiers.new('d', 'DECIMATE'); dm.ratio = min(1, tris / max(1, n)); dm.use_symmetry = False
        bpy.ops.object.modifier_apply(modifier='d')
        if cuts:   # a clean edge at these heights, where one material ends and another begins
            import bmesh
            bm = bmesh.new(); bm.from_mesh(ob.data)
            for z in cuts: bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], dist=1e-4, plane_co=(0, 0, z), plane_no=(0, 0, 1))
            bm.to_mesh(ob.data); bm.free()
        V = [q.co.copy() for q in ob.data.vertices]; F = [tuple(q.vertices) for q in ob.data.polygons]
        bpy.data.objects.remove(ob)
        return V, F

    def into(self, part, paint, voxel=0.018, tris=3000, smooth=5, soft=0.035, push=None, cuts=(), split=False):
        """melt, weigh and paint: paint(p, bone) -> (colour, kind)"""
        V, F = self.bake(voxel, tris, smooth, push, cuts)
        C, K, W = [], [], []
        for q in V:
            ds = {}
            for i in range(len(self.p)):
                d = self.dist(q, i); b = self.p[i][0]
                if b not in ds or d < ds[b]: ds[b] = d
            m = min(ds.values())
            ws = {b: math.exp(-((d - m) / soft) * 2.2) for b, d in ds.items() if d - m < soft * 2.4}
            top = sorted(ws.items(), key=lambda t: -t[1])[:3]
            s = sum(x for _, x in top)
            W.append({b: x / s for b, x in top})
            c, k = paint(q, top[0][0]); C.append(col(c)); K.append(k)
        # one material per face: halfway between two kinds the shader would read a third one
        seen = {}; G = []; at = lambda i: next((z for z in cuts if abs(V[i].z - z) < 2e-4), None)
        for f in F:
            on = [at(i) for i in f]
            if any(z is not None for z in on):
                up = 1 if sum(V[i].z for i in f) / len(f) > next(z for z in on if z is not None) else -1; g = []
                for i, z in zip(f, on):
                    if z is None: g.append(i); continue
                    if (i, up) not in seen:
                        c, k = paint(V[i] + Vector((0, 0, up * .004)), max(W[i], key=W[i].get)); seen[i, up] = len(V); V.append(V[i].copy()); C.append(col(c)); K.append(k); W.append(W[i])
                    g.append(seen[i, up])
                f = tuple(g)
            ks = [K[i] for i in f]
            if split and len(set(ks)) > 1:
                k = max(sorted(set(ks)), key=ks.count); src = next(i for i in f if K[i] == k); g = []
                for i in f:
                    if K[i] == k: g.append(i); continue
                    q = (i, 'k', k, C[src])
                    if q not in seen: seen[q] = len(V); V.append(V[i].copy()); C.append(C[src]); K.append(k); W.append(W[i])
                    g.append(seen[q])
                f = tuple(g)
            G.append(f)
        part.add(V, G, C, K, W)
        return part


# ------------------------------------------------------------------ scene objects
def occlude(part, rays=20, far=0.35, dark=0.62):
    """soft contact shadows, painted into the vertex colours"""
    from mathutils.bvhtree import BVHTree
    import random
    rnd = random.Random(4); T = BVHTree.FromPolygons(part.v, part.f)
    N = [Vector() for _ in part.v]
    for q in part.f:
        a, b, c = part.v[q[0]], part.v[q[1]], part.v[q[2]]; n = (b - a).cross(c - a)
        for i in q: N[i] += n
    dirs = []
    while len(dirs) < rays:
        d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
        if 0.1 < d.length < 1: dirs.append(d.normalized())
    for i, p in enumerate(part.v):
        if N[i].length < 1e-12 or part.k[i] in (GLOW, OCCULT, HEAT, EYE): continue
        n = N[i].normalized(); hit = tot = 0
        for d in dirs:
            c = d.dot(n)
            if c < 0: d = -d; c = -c
            tot += c; r = T.ray_cast(p + n * 0.004 + d * 0.002, d, far)
            if r[0] is not None: hit += c * (1 - r[3] / far)
        k = 1 - dark * min(1, hit / tot * 1.5); part.c[i] = tuple(x * k for x in part.c[i][:3])


def make_mesh(name, part, smooth_angle=38):
    me = bpy.data.meshes.new(name)
    me.from_pydata(part.v, [], part.f); me.validate(); me.update()
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT')
    for i, c in enumerate(part.c): ca.data[i].color = (c[0], c[1], c[2], 1)
    uv = me.uv_layers.new(name='UVMap')
    for l in me.loops: uv.data[l.index].uv = ((part.k[l.vertex_index] + 0.5) / 16, 0.5)
    for q in me.polygons: q.use_smooth = True
    me.set_sharp_from_angle(angle=math.radians(smooth_angle)); sh = me.attributes.get('sharp_edge')
    if sh:   # hair is a soft mass: no facets
        for e in me.edges:
            if sh.data[e.index].value and all(part.k[i] == HAIR for i in e.vertices): sh.data[e.index].value = False
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    m = bpy.data.materials.get('rasputin') or bpy.data.materials.new('rasputin')
    me.materials.append(m)
    return ob


def make_rig(name, bones):
    """bones: name -> (head, tail, parent)"""
    ar = bpy.data.armatures.new(name); ob = bpy.data.objects.new(name, ar)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.select_all(action='DESELECT'); ob.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for b, (h, t, p) in bones.items():
        e = ar.edit_bones.new(b); e.head = h; e.tail = t; e.roll = 0
        if p: e.parent = ar.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in ob.pose.bones: pb.rotation_mode = 'QUATERNION'
    return ob


def bind(mesh, rig, part):
    groups = {}
    for b in rig.data.bones: groups[b.name] = mesh.vertex_groups.new(name=b.name)
    for i, w in enumerate(part.w):
        for b, x in w.items(): groups[b].add([i], x, 'REPLACE')
    mesh.parent = rig
    m = mesh.modifiers.new('arm', 'ARMATURE'); m.object = rig


def export(path, objs, anims=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True, export_animations=anims, export_skins=True, export_all_influences=False,
                              export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True, export_materials='PLACEHOLDER',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_active_vertex_color_when_no_material=True, export_apply=False, export_def_bones=False)


# ------------------------------------------------------------------ poses
def R(ax, deg):
    return Matrix.Rotation(math.radians(deg), 3, ax)


class Animator:
    """keys poses given in degrees round the character's own axes.
    A pose is { bone: (pitch, out, twist) }: pitch swings limbs forward and bends trunks forward, elbows and
    knees bend with positive numbers, `out` lifts a limb away from the body (or leans a trunk to its left),
    `twist` turns to the character's left. 'root': (x, y, z) moves the hips in metres (y+ = forward), 'spin': turns the whole body."""
    def __init__(self, rig, kinds, base, feet, floor=True, fps=30, fix=None, auto_foot=True):
        self.rig, self.kinds, self.base, self.feet, self.floor, self.fps = rig, kinds, base, feet, floor, fps
        self.fix, self.auto_foot = fix, auto_foot
        self.rest = {b.name: b.matrix_local.to_3x3() for b in rig.data.bones}
        self.names = [b.name for b in rig.data.bones]
        bpy.context.scene.render.fps = fps

    def rot(self, b, p):
        a, o, t = (tuple(p) + (0, 0, 0))[:3]
        k = self.kinds.get(b.split('.')[0], 'trunk'); side = 1 if b.endswith('.L') else -1
        if k == 'trunk': return R('Z', t) @ R('X', a) @ R('Y', o)
        if k == 'limb': return R('Z', t * side) @ R('X', -a) @ R('Y', -o * side)
        if k == 'fore': return R('X', -a) @ R('Y', -o * side) @ R('Z', t * side)
        if k == 'knee': return R('X', a) @ R('Y', -o * side) @ R('Z', t * side)
        if k == 'jaw': return R('X', a) @ R('Z', t)
        if k == 'yaw': return R('Z', t * side) @ R('X', a)
        if k == 'flap': return R('Y', -o * side) @ R('X', a)
        if k == 'foot': return R('X', a) @ R('Y', -o * side) @ R('Z', t * side)
        return R('Z', t) @ R('X', a) @ R('Y', o)

    def pose(self, p, air=0.0):
        rig = self.rig
        if self.auto_foot:   # soles stay flat unless told otherwise
            for s in 'LR':
                if f'foot.{s}' not in p:
                    g = lambda b: p.get(b, self.base.get(b, (0,)))[0]
                    p = {**p, f'foot.{s}': (g(f'thigh.{s}') - g(f'shin.{s}') + p.get(f'heel.{s}', 0), 0, 0)}
        for b in self.names:
            pb = rig.pose.bones[b]
            m = self.rot(b, p[b]) if b in p else self.rot(b, self.base[b]) if b in self.base else Matrix.Identity(3)
            if self.fix: m = self.fix(b, m)
            r = self.rest[b]
            pb.rotation_quaternion = (r.inverted() @ m @ r).to_quaternion()
            pb.location = (0, 0, 0); pb.scale = (1, 1, 1)
        root = rig.pose.bones['root']
        spin = p.get('spin', (0, 0, 0))
        r = self.rest['root']
        M = R('Z', spin[2]) @ R('X', spin[0]) @ R('Y', spin[1])
        root.rotation_quaternion = (r.inverted() @ M @ r).to_quaternion()
        x, y, z = p.get('root', (0, 0, 0))
        loc = Vector((-x, -y, z))
        root.location = r.inverted() @ loc
        if self.floor and not p.get('free'):
            bpy.context.view_layer.update()
            low = min((rig.matrix_world @ (rig.pose.bones[f].tail if e else rig.pose.bones[f].head)).z - h for f, e, h in self.feet)
            root.location = r.inverted() @ (loc + Vector((0, 0, -low + p.get('air', 0))))

    def clip(self, name, keys, loop=False, ease='BEZIER'):
        """keys: list of (seconds, pose)"""
        rig = self.rig
        ad = rig.animation_data or rig.animation_data_create()
        act = bpy.data.actions.new(name); ad.action = act
        last = {}
        for t, p in keys:
            self.pose(p)
            f = 1 + t * self.fps
            for b in self.names:
                pb = rig.pose.bones[b]
                q = pb.rotation_quaternion.copy()
                if b in last and last[b].dot(q) < 0: q.negate(); pb.rotation_quaternion = q
                last[b] = q
                pb.keyframe_insert('rotation_quaternion', frame=f)
            rig.pose.bones['root'].keyframe_insert('location', frame=f)
        for fc in fcurves(act):
            for k in fc.keyframe_points:
                k.interpolation = ease
                k.handle_left_type = k.handle_right_type = 'AUTO_CLAMPED'
        act.use_fake_user = True
        ad.action = None
        for pb in rig.pose.bones: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        return act


def fcurves(act):
    if hasattr(act, 'fcurves') and len(getattr(act, 'fcurves', [])): return list(act.fcurves)
    out = []
    for l in act.layers:
        for s in l.strips:
            for cb in s.channelbags: out += list(cb.fcurves)
    return out


def merge(*ps):
    o = {}
    for p in ps: o.update(p)
    return o


def mirror_pose(p):
    o = {}
    for k, v in p.items():
        if not isinstance(v, tuple): o[k] = v; continue
        if k == 'root': o[k] = (-v[0], v[1], v[2]); continue
        if k == 'spin': o[k] = (v[0], -v[1], -v[2]); continue
        if k.endswith('.L'): o[k[:-2] + '.R'] = v
        elif k.endswith('.R'): o[k[:-2] + '.L'] = v
        else: o[k] = (v[0],) + tuple(-x for x in v[1:])
    return o


# ------------------------------------------------------------------ quick look
def light_scene(res=(900, 700), cam=((2.2, -4.2, 1.7), (0, 0, 0.95)), fov=32, engine='BLENDER_EEVEE'):
    sc = bpy.context.scene
    engines = [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties['engine'].enum_items]
    sc.render.engine = engine if engine in engines else engines[0]
    sc.render.resolution_x, sc.render.resolution_y = res
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.20, 0.19, 0.24, 1); w.node_tree.nodes['Background'].inputs[1].default_value = 1.0
    def sun(rot, e, c):
        l = bpy.data.lights.new('s', 'SUN'); l.energy = e; l.color = c; l.angle = 0.05; o = bpy.data.objects.new('s', l); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o)
    sun((50, 0, 35), 4.5, (1, 0.85, 0.62)); sun((60, 0, 215), 1.6, (0.45, 0.6, 1))
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); c.angle = math.radians(fov); sc.collection.objects.link(co); sc.camera = co
    aim(cam)
    m = bpy.data.materials.get('rasputin') or bpy.data.materials.new('rasputin')
    m.use_nodes = True; nt = m.node_tree; bsdf = nt.nodes['Principled BSDF']
    at = nt.nodes.new('ShaderNodeVertexColor'); at.layer_name = 'Color'; nt.links.new(at.outputs[0], bsdf.inputs['Base Color'])
    uv = nt.nodes.new('ShaderNodeUVMap'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(uv.outputs[0], sep.inputs[0])
    def pick(vals, inp):
        r = nt.nodes.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
        els = r.color_ramp.elements
        els[0].position = 0; els[0].color = (vals[0],) * 3 + (1,); els[1].position = 1 / 16; els[1].color = (vals[1],) * 3 + (1,)
        for i in range(2, len(vals)):
            e = els.new(i / 16); e.color = (vals[i],) * 3 + (1,)
        nt.links.new(sep.outputs[0], r.inputs[0]); nt.links.new(r.outputs[0], inp)
    pick([0, 1, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0], bsdf.inputs['Metallic']); pick([.85, .28, .6, .38, .5, .45, .34, .5, .5, .5, .08, .15, .5, .1, .5, .2], bsdf.inputs['Roughness'])
    pick([0, 0, 0, 0, 3, 0, 0, 0, 0, 0, 0, 0, 3, 0, 2, 0], bsdf.inputs['Emission Strength']); nt.links.new(at.outputs[0], bsdf.inputs['Emission Color'])
    me = bpy.data.meshes.new('floor'); v, f = box((0, 0, -0.05), (40, 40, 0.1)); me.from_pydata(v, [], f); fo = bpy.data.objects.new('floor', me)
    fm = bpy.data.materials.new('floor'); fm.diffuse_color = (0.09, 0.09, 0.11, 1); fm.use_nodes = True; fm.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.09, 0.09, 0.11, 1); me.materials.append(fm); sc.collection.objects.link(fo)


def aim(cam):
    co = bpy.context.scene.camera; co.location = cam[0]
    co.rotation_euler = (Vector(cam[1]) - Vector(cam[0])).to_track_quat('-Z', 'Y').to_euler()


def shoot(path):
    bpy.context.scene.render.filepath = path; bpy.ops.render.render(write_still=True)

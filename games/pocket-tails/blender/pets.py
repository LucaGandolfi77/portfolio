"""Builds a Pocket Tails pet (dog or cat) headlessly and exports models/<species>.glb.

    blender -b -P blender/pets.py -- --species dog

Geometry and animation come from blender/clips.json, baked from js/procpet.js (`node scripts/bake-clips.mjs`): the procedural stand-in and the
Blender model are the same character with the same skeleton and the same clips. Plush style: one skinned body made of ellipsoids rigidly
weighted to bones and smooth-shaded, a skinned face, vertex-colour masks (r extremities, g underside/cream, b top) that the game's coat shader tints,
and shape keys. Every bone has an identity rest orientation (tail along +Y), so a rotation means the same thing in the game and in Blender.
Game space: x right, y up, z towards the camera, pets face -z. Blender space is Z-up: G(x, y, z) = (x, -z, y).
Body keys: SnoutLong SnoutShort EarDrop Chonk Slim Fluff Tall Short Curl.  Face keys: Blink Happy Mouth SnoutLong SnoutShort Tall Short.
"""
import bpy, bmesh, math, json, os, sys
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
SPECIES = argv[argv.index('--species') + 1] if '--species' in argv else 'dog'
OUT = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join(HERE, '..', 'models', SPECIES + '.glb')
DATA = json.load(open(os.path.join(HERE, 'clips.json')))
SP = DATA['species'][SPECIES]; SPEC = SP['spec']; PIV = SPEC['pivot']; JOINTS = DATA['joints']; PARENT = DATA['parent']
BONES = ['root'] + JOINTS
GROUP = {n: i for i, n in enumerate(BONES)}
LEGH = SPEC['legH']; HEAD = PIV['head']; TAIL0 = PIV['tail1']

def G(p): return Vector((p[0], -p[2], p[1]))
def Ginv(v): return Vector((v.x, v.z, -v.y))
def lin(h):
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

# ------------------------------------------------------------------ skeleton
arm_data = bpy.data.armatures.new(SPECIES.capitalize() + 'Rig'); rig = bpy.data.objects.new(SPECIES.capitalize(), arm_data)
scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = {}
for n in BONES:
    b = arm_data.edit_bones.new(n); h = G(PIV[n]); b.head = h; b.tail = h + Vector((0, 0.05, 0)); b.roll = 0.0; eb[n] = b
for n in JOINTS: eb[n].parent = eb[PARENT[n]]
bpy.ops.object.mode_set(mode='OBJECT')

# ------------------------------------------------------------------ helpers to build skinned meshes out of ellipsoids
class Builder:
    def __init__(self):
        self.bm = bmesh.new(); self.dl = self.bm.verts.layers.deform.verify(); self.cl = self.bm.loops.layers.float_color.new('Col')
        self.info = []          # per vertex: dict(kind, joint, full (game pos), base (game pos as written in the basis))
        self.pending = []
    def blob(self, joint, c, semi, kind, color=None, mask=None, rz=0.0, cone=False, segs=(14, 9), collapse=None):
        """An ellipsoid (or cone) around game point c with semi-axes `semi`, weighted to `joint`. color = (r,g,b,a) constant, or mask = [r, g, b]
        coat masks (g gets the underside gradient, b follows the height). collapse = pivot: store the basis squashed to that point (full pos kept)."""
        bm = self.bm
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=1.0, radius2=0.0, depth=2.0) if cone else bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=1.0)
        verts = res['verts']; cs, sn = math.cos(rz), math.sin(rz)
        sx, sy, sz = semi[0], (semi[1] * 0.5 if cone else semi[1]), semi[2]
        for v in verts:
            u = v.co.copy(); gx, gy, gz = u.x * sx, u.z * sy, -u.y * sz   # axis swap with a sign flip keeps the winding
            p = Vector((gx * cs - gy * sn + c[0], gx * sn + gy * cs + c[1], gz + c[2]))
            base = Vector(collapse) + (p - Vector(collapse)) * 0.001 if collapse else p
            v.co = G(base); v[self.dl][GROUP[joint]] = 1.0
            up = max(0.0, min(1.0, (p.y - (c[1] - semi[1])) / (2 * semi[1])))
            if mask is not None:
                g = max(mask[1], (1 - up) * 0.9 if 0 < mask[1] < 0.35 else 0.0); col = (mask[0], g, mask[2] * up, 1.0)
            else: col = color
            for l in v.link_loops: l[self.cl] = col
            self.pending.append((v, {'kind': kind, 'joint': joint, 'full': p, 'base': base, 'c': Vector(c)}))
        bmesh.ops.recalc_face_normals(bm, faces=list({f for v in verts for f in v.link_faces}))
    def finish(self, name, material):
        # vertex indices are stable through to_mesh (no merging)
        self.bm.verts.index_update(); self.info.extend([None] * len(self.bm.verts))
        for v, inf in self.pending: self.info[v.index] = inf
        me = bpy.data.meshes.new(name); self.bm.to_mesh(me); self.bm.free()
        for p in me.polygons: p.use_smooth = True
        ob = bpy.data.objects.new(name, me); scene.collection.objects.link(ob); me.materials.append(material)
        for n in BONES: ob.vertex_groups.new(name=n)
        m = ob.modifiers.new('Armature', 'ARMATURE'); m.object = rig; ob.parent = rig
        me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = 0
        return ob

def material(name, rough=0.8):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (1, 1, 1, 1); b.inputs['Roughness'].default_value = rough; return m

# ------------------------------------------------------------------ body
# The ellipsoids are fused into ONE smooth surface with metaballs (so legs, neck, head and tail flow into each other with soft fillets instead of
# intersecting bubbles), reduced with a decimate pass, and skinned afterwards from the same ellipsoid fields: every vertex blends the bones of the
# parts it is near.  The tail is a chain of small balls along a smooth curve, weighted along its six bones, so it bends as one continuous tail.
TAIL = SPEC['tail']
STIFF = float(argv[argv.index('--stiff') + 1]) if '--stiff' in argv else 6.0
MBK = {2.0: 0.575, 6.0: 0.732, 10.0: 0.78}[STIFF]   # a metaball ellipsoid element (radius 1, threshold 0.6) reaches MBK * its size on every axis; the stiffer, the tighter the blend
FUSE_RES = 0.0085                   # marching resolution of the fused surface (metres)
TARGET_TRIS = {'dog': 7800, 'cat': 7000}[SPECIES]
TAIL_K = float(argv[argv.index('--tailk') + 1]) if '--tailk' in argv else 1.0                       # ball radius / wanted tube radius (overlapping balls add up to a fatter tube)
def clamp01(x): return max(0.0, min(1.0, x))
def sstep(a, b, x): t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t)

def kind_of(jn, nm):
    if nm == 'muzzle': return 'muzzle'
    if jn == 'head': return 'head'
    if jn in ('hips', 'chest', 'neck'): return 'body'
    if jn.startswith('tail'): return 'tail'
    return 'leg'

def tail_samples(per=12):
    P = [Vector(q) for q in TAIL['pts']]; n = len(P); out = []
    def at(i): return P[max(0, min(n - 1, i))]
    for i in range(n - 1):
        for j in range(per):
            t = j / per; t2 = t * t; t3 = t2 * t; a, b, c, d = at(i - 1), at(i), at(i + 1), at(i + 2)
            out.append([0.5 * ((2 * b) + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3), i + t])
    out.append([P[-1].copy(), n - 1.0])
    L = 0.0; ln = [0.0]
    for i in range(1, len(out)): L += (out[i][0] - out[i - 1][0]).length; ln.append(L)
    res = []
    for (v, seg), l in zip(out, ln):
        i = min(n - 2, int(seg)); f = seg - i; k = f * f * (3 - 2 * f); rs = TAIL['rs']
        res.append({'p': v, 'seg': seg, 'a': l / L, 'r': rs[i] + (rs[i + 1] - rs[i]) * k})
    return res
TS = tail_samples()
ARC = [next(o['a'] for o in TS if o['seg'] >= k - 1e-6) for k in range(7)]
MID = [(ARC[k] + ARC[k + 1]) / 2 for k in range(6)]
def tail_w(a):                       # same blend as js/procpet.js tailWeights(): each bone owns one span, linear from mid-span to mid-span
    if a <= MID[0]: return {'tail1': 1.0}
    if a >= MID[5]: return {'tail6': 1.0}
    for k in range(5):
        if a < MID[k + 1]: f = (a - MID[k]) / (MID[k + 1] - MID[k]); return {'tail%d' % (k + 1): 1 - f, 'tail%d' % (k + 2): f}
def tail_param(p):
    best = min(TS, key=lambda o: (o['p'] - p).length_squared)
    return best['a'], clamp01(0.5 + 0.5 * max(-1.0, min(1.0, (p.y - best['p'].y) / max(best['r'], 1e-4))))

ELEMS = []
for jn, c, sm, rz, mask, *nm in SPEC['parts']:
    ELEMS.append({'joint': jn, 'c': Vector(c), 'semi': tuple(sm), 'rz': rz, 'kind': kind_of(jn, nm[0] if nm else ''), 'mask': mask, 'cs': math.cos(rz), 'sn': math.sin(rz)})
PART = {pt[0]: pt for pt in SPEC['parts']}
for lj in ('flL', 'flR', 'hlL', 'hlR'):        # an ankle between every leg and its paw, so the metaball surface never lets a paw come loose
    L, Pw = PART[lj], PART[lj[:2] + 'p' + lj[2]]
    yb = L[1][1] - L[2][1]; yt = Pw[1][1] + Pw[2][1]; zc = (L[1][2] + Pw[1][2]) / 2
    ELEMS.append({'joint': Pw[0], 'c': Vector((L[1][0], (yb + yt) / 2, zc)), 'semi': (L[2][0] * 0.8, max(0.04, (yb - yt) * 0.8), L[2][2] * 0.75), 'rz': 0.0, 'kind': 'leg', 'mask': [1, 0.5, 0], 'cs': 1.0, 'sn': 0.0})
r0 = TS[0]['r']          # a soft fillet where the tail grows out of the rump, so there is no pinch (a pinch makes the outline hull poke through)
ELEMS.append({'joint': 'hips', 'c': TS[0]['p'] + Vector((0, 0.012, 0.012)), 'semi': (r0 * 1.7, r0 * 1.7, r0 * 1.5), 'rz': 0.0, 'kind': 'body', 'mask': [0.0, 0.0, 0.7], 'cs': 1.0, 'sn': 0.0})
last = None
for o in TS:                         # balls along the tail curve
    if last is not None and (o['p'] - last).length < 0.38 * o['r'] * 2 * TAIL_K and o is not TS[-1]: continue
    last = o['p']; rb = o['r'] * TAIL_K
    ELEMS.append({'joint': 'tail', 'c': o['p'].copy(), 'semi': (rb, rb, rb), 'rz': 0.0, 'kind': 'tail', 'mask': None, 'cs': 1.0, 'sn': 0.0, 'ball': True})
print('elements', len(ELEMS), 'tail balls', sum(1 for e in ELEMS if e.get('ball')))

# 1. metaballs -> mesh
mb = bpy.data.metaballs.new('Fuse'); mb.resolution = FUSE_RES; mb.render_resolution = FUSE_RES; mb.threshold = 0.6
for e in ELEMS:
    el = mb.elements.new(type='ELLIPSOID'); el.radius = 1.0; el.stiffness = STIFF
    el.size_x, el.size_y, el.size_z = e['semi'][0] / MBK, e['semi'][2] / MBK, e['semi'][1] / MBK
    el.co = G(e['c']); el.rotation = Quaternion((0, 1, 0), -e['rz'])
fuse = bpy.data.objects.new('Fuse', mb); scene.collection.objects.link(fuse)
bpy.context.view_layer.objects.active = fuse; fuse.select_set(True); bpy.ops.object.convert(target='MESH')
fuse = bpy.context.view_layer.objects.active; print('fused verts', len(fuse.data.vertices), 'tris', sum(len(p.vertices) - 2 for p in fuse.data.polygons))
# 2. reduce
ntri = sum(len(p.vertices) - 2 for p in fuse.data.polygons)
dm = fuse.modifiers.new('Decimate', 'DECIMATE'); dm.decimate_type = 'COLLAPSE'; dm.ratio = min(1.0, TARGET_TRIS / ntri); dm.use_collapse_triangulate = True
dg = bpy.context.evaluated_depsgraph_get(); fme = bpy.data.meshes.new_from_object(fuse.evaluated_get(dg)); print('decimated verts', len(fme.vertices), 'tris', len(fme.polygons))
sb = bmesh.new(); sb.from_mesh(fme)
for _ in range(3): bmesh.ops.smooth_vert(sb, verts=sb.verts, factor=0.45, use_axis_x=True, use_axis_y=True, use_axis_z=True)     # irons out decimation creases
sb.to_mesh(fme); sb.free()

def vinfo(p):
    """Skin weights, kind fractions and coat masks of a surface point p (game space), from the ellipsoid fields around it."""
    jw, kw, col, tot, wt, best, bd = {}, {}, [0.0, 0.0, 0.0], 0.0, 0.0, None, 1e9
    for e in ELEMS:
        dx, dy, dz = p.x - e['c'].x, p.y - e['c'].y, p.z - e['c'].z
        lx = dx * e['cs'] + dy * e['sn']; ly = -dx * e['sn'] + dy * e['cs']; sx, sy, sz = e['semi']
        d = math.sqrt((lx / sx) ** 2 + (ly / sy) ** 2 + (dz / sz) ** 2)
        if d < bd: bd, best = d, e
        w = max(0.0, 1.7 - d) ** 3
        if w <= 0.0: continue
        tot += w; jw[e['joint']] = jw.get(e['joint'], 0.0) + w; kw[e['kind']] = kw.get(e['kind'], 0.0) + w
        if e['mask'] is None: wt += w; continue
        m = e['mask']; up = clamp01((p.y - (e['c'].y - sy)) / (2 * sy)); g = max(m[1], (1 - up) * 0.9 if 0 < m[1] < 0.35 else 0.0)
        col[0] += w * m[0]; col[1] += w * g; col[2] += w * m[2] * up
    if tot <= 0.0: jw, kw, tot, wt = {best['joint']: 1.0}, {best['kind']: 1.0}, 1.0, (1.0 if best['mask'] is None else 0.0)
    a, upT = tail_param(p) if wt > 0 else (0.0, 0.5)
    ts = wt / tot
    out = {j: w / tot for j, w in jw.items() if j != 'tail'}
    if wt > 0:                       # the first few centimetres of tail fade in from the hips, so the root bends without a crease
        ramp = sstep(0.0, 0.16, a); out['hips'] = out.get('hips', 0.0) + ts * (1 - ramp)
        for j, v in tail_w(a).items(): out[j] = out.get(j, 0.0) + ts * ramp * v
    top = sorted(out.items(), key=lambda kv: -kv[1])[:4]; sm = sum(v for _, v in top); out = {j: v / sm for j, v in top}
    colT = (sstep(0.5, 0.8, a), 0.0, 0.8 * upT)
    color = [(col[i] + wt * colT[i]) / tot for i in range(3)]
    wk = {k: v / tot for k, v in kw.items()}
    return out, wk, color, a, max(wk, key=wk.get)

B = Builder()
bm = B.bm; vmap = []
for v in fme.vertices:
    p = Ginv(v.co); jw, wk, color, a, kind = vinfo(p)
    bv = bm.verts.new(v.co); vmap.append(bv)
    for j, w in jw.items(): bv[B.dl][GROUP[j]] = w
    B.pending.append((bv, {'kind': kind, 'wk': wk, 'full': p, 'base': p, 'c': p, 't': a, 'col': color}))
for f in fme.polygons: bm.faces.new([vmap[i] for i in f.vertices])
bm.verts.index_update(); bm.normal_update()
print('BOUNDARY edges', sum(1 for e in bm.edges if len(e.link_faces) != 2), 'of', len(bm.edges), 'loose verts', sum(1 for v in bm.verts if not v.link_faces))
# 3. baked ambient occlusion in the colour alpha (the coat shader darkens creases with it): chin, armpits, belly, tail root
from mathutils.bvhtree import BVHTree
tree = BVHTree.FromBMesh(bm); AO_R = 0.22; AO_N = 24
dirs = []
for i in range(AO_N):                # cosine-weighted hemisphere, deterministic
    u = (i + 0.5) / AO_N; phi = i * 2.399963; r = math.sqrt(u); dirs.append((r * math.cos(phi), r * math.sin(phi), math.sqrt(1 - u)))
def ao_of(co, n):
    t = n.cross(Vector((0, 0, 1)) if abs(n.z) < 0.9 else Vector((1, 0, 0))).normalized(); b = n.cross(t); occ = 0.0
    for x, y, z in dirs:
        d = t * x + b * y + n * z; hit = tree.ray_cast(co + n * 0.003, d, AO_R)
        if hit[0] is not None: occ += 1.0 - hit[3] / AO_R
    return 1.0 - occ / AO_N
for v, inf in B.pending:
    ao = ao_of(v.co, v.normal); r, g, b2 = inf['col']
    for l in v.link_loops: l[B.cl] = (r, g, b2, max(0.0, min(1.0, ao)))
# ears are small ellipsoids merged into the same mesh (the EarDrop key swaps them)
for e in SPEC['earsPerk']: B.blob(e[0], e[1], e[2], 'ear_perk', mask=[1, 0, 1], rz=e[3], cone=len(e) > 4)
for e in SPEC['earsDrop']: B.blob(e[0], e[1], e[2], 'ear_drop', mask=[1, 0, 1], rz=e[3], cone=len(e) > 4, collapse=PIV[e[0]])
for v, inf in B.pending:
    inf.setdefault('wk', {})
INFO = B.info
body = B.finish('Body', material('Coat'))
me = body.data
bpy.data.objects.remove(fuse)
print('body verts', len(me.vertices))
for fr in (0.3, 0.55, 0.85):          # how thick did the tail come out compared with the wanted radius?
    vs = [Ginv(v.co) for v, inf in zip(me.vertices, INFO) if inf['kind'] == 'tail' and abs(inf['t'] - fr) < 0.04]
    ref = min(TS, key=lambda o: abs(o['a'] - fr))['r']
    if vs: print('TAILCHK a=%.2f wanted r=%.3f got half-width=%.3f' % (fr, ref, max(abs(q.x) for q in vs)))

def add_keys(obj, info, table):
    obj.shape_key_add(name='Basis', from_mix=False)
    for name, fn in table:
        sk = obj.shape_key_add(name=name, from_mix=False)
        for i, inf in enumerate(info):
            q = fn(inf, inf['base'])
            sk.data[i].co = G(q if q is not None else inf['base'])
        sk.value = 0.0

def wk(inf, k): return inf.get('wk', {}).get(k, 0.0)
YT = PIV['hlL'][1]
def snout_long(inf, p):
    if inf['kind'] in ('nose', 'mouth'): return Vector((p.x, p.y, p.z - 0.05))
    wm, wh = wk(inf, 'muzzle'), wk(inf, 'head')
    if wm > 0 or wh > 0: return Vector((p.x * (1 - 0.08 * wm), p.y, p.z - 0.05 * wm - 0.01 * wh * sstep(HEAD[2] - 0.02, HEAD[2] - 0.14, p.z)))
def snout_short(inf, p):
    if inf['kind'] in ('nose', 'mouth'): return Vector((p.x, p.y, p.z + 0.04))
    wm, wh = wk(inf, 'muzzle'), wk(inf, 'head'); y0 = HEAD[1] - 0.04
    if wm > 0 or wh > 0: return Vector((p.x * (1 + 0.1 * wm), y0 + (p.y - y0) * (1 + 0.15 * wm * 1.0), p.z + 0.04 * wm + 0.012 * wh * sstep(HEAD[2] - 0.02, HEAD[2] - 0.14, p.z)))
def ear_drop(inf, p):
    pv = Vector(PIV[inf['joint']]) if inf['kind'] in ('ear_perk', 'ear_drop') else None
    if inf['kind'] == 'ear_perk': return pv + (p - pv) * 0.001
    if inf['kind'] == 'ear_drop': return inf['full']
def chonk(s):
    def f(inf, p):
        wb = wk(inf, 'body') + wk(inf, 'tail'); wl = wk(inf, 'leg')
        if wb + wl <= 0: return None
        return Vector((p.x * (1 + s * (wb + 0.8 * wl)), 0.38 + (p.y - 0.38) * (1 + s * 0.3 * wb), p.z))
    return f
def tall(s):                          # one smooth lift: paws stay on the ground, the legs stretch, everything above the knees rises
    def f(inf, p): return Vector((p.x, p.y + s * LEGH * 0.55 * sstep(0.04, YT, p.y), p.z))
    return f
def curl(inf, p):
    wt = wk(inf, 'tail')
    if wt < 0.02: return None
    th = -1.6 * (inf['t'] ** 1.4) * wt; pv = Vector(TAIL0); d = p - pv; ca, sa = math.cos(th), math.sin(th)
    return pv + Vector((d.x, d.y * ca - d.z * sa, d.y * sa + d.z * ca))
add_keys(body, INFO, [('SnoutLong', snout_long), ('SnoutShort', snout_short), ('EarDrop', ear_drop), ('Chonk', chonk(0.2)), ('Slim', chonk(-0.14)), ('Tall', tall(0.22)), ('Short', tall(-0.22)), ('Curl', curl)])
# Fluff: push the surface out along its normal (more on the tail, chest ruff and cheeks)
fluff = body.shape_key_add(name='Fluff', from_mix=False); fluff.value = 0.0
for i, v in enumerate(me.vertices):
    inf = INFO[i]; amt = 0.022 * (wk(inf, 'body') + wk(inf, 'head')) + 0.034 * wk(inf, 'tail') + 0.014 * wk(inf, 'leg')
    n = Vector((v.normal.x, v.normal.y, v.normal.z)); fluff.data[i].co = v.co + n * amt

# ------------------------------------------------------------------ face (skinned to the head): eyes, highlights, cheeks, nose, mouth, whiskers
F = Builder(); hp = PIV['head']; e = SPEC['eye']
DARK, WHITE, PINK, TONGUE, MOUTH = lin('#2a1a24'), lin('#ffffff'), lin('#ffa3b8'), lin('#ff8aa0'), lin('#4a2230')
NOSE = lin('#3a2a30' if SPECIES == 'dog' else '#e97c8e')
for sx in (-1, 1):
    ex = sx * e['x']
    F.blob('head', (ex, e['y'], e['z']), (e['sx'], e['sy'], 0.016), 'eye', color=DARK, segs=(12, 8))
    F.blob('head', (ex - sx * e['sx'] * 0.28, e['y'] + e['sy'] * 0.34, e['z'] - 0.012), (e['sx'] * 0.38, e['sy'] * 0.38, 0.01), 'eye', color=WHITE, segs=(8, 6))
    F.blob('head', (ex + sx * e['sx'] * 0.3, e['y'] - e['sy'] * 0.3, e['z'] - 0.011), (e['sx'] * 0.17, e['sy'] * 0.17, 0.008), 'eye', color=WHITE, segs=(6, 5))
    if SPECIES == 'cat':
        F.blob('head', (ex, e['y'], e['z'] - 0.004), (e['sx'] * 0.82, e['sy'] * 0.82, 0.012), 'eye', color=lin('#f0c24a'), segs=(10, 7))
        F.blob('head', (ex, e['y'], e['z'] - 0.01), (e['sx'] * 0.28, e['sy'] * 0.7, 0.01), 'eye', color=DARK, segs=(8, 6))
    F.blob('head', (sx * SPEC['cheek'], SPEC['cheekY'], e['z'] + 0.002), (0.028, 0.016, 0.008), 'cheek', color=PINK, segs=(8, 6))
n = SPEC['nose']; F.blob('head', n, (0.03 if SPECIES == 'dog' else 0.018, 0.022 if SPECIES == 'dog' else 0.013, 0.02), 'nose', color=NOSE, segs=(10, 7))
m = SPEC['mouth']
F.blob('head', m, (0.035, 0.03, 0.02), 'mouth', color=MOUTH, segs=(10, 7), collapse=m)
F.blob('head', (m[0], m[1] - 0.016, m[2] - 0.004), (0.022, 0.012, 0.016), 'mouth', color=TONGUE, segs=(8, 6), collapse=m)
if SPECIES == 'cat':
    for sx in (-1, 1):
        for k in (-1, 0, 1):
            # whiskers: thin cones pointing sideways
            F.blob('head', (sx * 0.15, 0.482 + k * 0.014, -0.41), (0.0016 + 0.06, 0.0016, 0.0016), 'whisker', color=WHITE, segs=(5, 4), rz=k * 0.18 * sx)
FINFO = F.info
face = F.finish('Face', material('Face', 0.4))
def eye_scale(sy, lift):
    def f(inf, p):
        if inf['kind'] != 'eye': return None
        c = inf['c']; return Vector((p.x, c.y + (p.y - c.y) * sy + lift, p.z))
    return f
def mouth_open(inf, p): return inf['full'] if inf['kind'] == 'mouth' else None
def face_tall(s): return lambda inf, p: Vector((p.x, p.y + s * LEGH * 0.55, p.z))
add_keys(face, FINFO, [('Blink', eye_scale(0.08, 0.0)), ('Happy', eye_scale(0.38, 0.008)), ('Mouth', mouth_open), ('SnoutLong', snout_long), ('SnoutShort', snout_short), ('Tall', face_tall(0.22)), ('Short', face_tall(-0.22))])
print('face verts', len(face.data.vertices))

# ------------------------------------------------------------------ animation: pose bones from the baked clips
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
PB = rig.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
C = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))            # game axes -> Blender axes
def Rx(a): return Matrix.Rotation(a, 3, 'X')
def Ry(a): return Matrix.Rotation(a, 3, 'Y')
def Rz(a): return Matrix.Rotation(a, 3, 'Z')
rig.animation_data_create()
for name, clip in SP['clips'].items():
    act = bpy.data.actions.new(name); rig.animation_data.action = act
    for fi, P in enumerate(clip['frames']):
        for i, jn in enumerate(JOINTS):
            rx, ry, rz = P[i * 3], P[i * 3 + 1], P[i * 3 + 2]
            Rg = Rx(rx) @ Ry(ry) @ Rz(rz)                 # three.js 'XYZ' order
            q = (C @ Rg @ C.inverted()).to_quaternion()
            PB[jn].rotation_quaternion = q; PB[jn].keyframe_insert('rotation_quaternion', frame=fi + 1)
        o = len(JOINTS) * 3
        PB['body'].location = G((P[o], P[o + 1], P[o + 2])); PB['body'].keyframe_insert('location', frame=fi + 1)
    act.use_fake_user = True
    if clip['loop']: act['loop'] = True
bpy.ops.object.mode_set(mode='OBJECT')
for pb in PB: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
rig.animation_data.action = bpy.data.actions['idle']
rig['species'] = SPECIES; rig['clips'] = ','.join(SP['clips'].keys())

# ------------------------------------------------------------------ export
os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
    export_skins=True, export_def_bones=False, export_morph=True, export_morph_normal=False, export_morph_tangent=False,
    export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
tris = sum(len(p.vertices) - 2 for o in (body, face) for p in o.data.polygons)
print('EXPORTED', OUT, os.path.getsize(OUT), 'bytes,', tris, 'triangles,', len(SP['clips']), 'clips')

# ------------------------------------------------------------------ optional preview render (workbench): --preview out.png [--view side|back|front|three]
if '--preview' in argv:
    PNG = argv[argv.index('--preview') + 1]; view = argv[argv.index('--view') + 1] if '--view' in argv else 'side'
    for ob in (body, face): ob.data.materials[0].diffuse_color = (0.95, 0.72, 0.45, 1)
    scene.render.engine = 'BLENDER_WORKBENCH'; scene.render.resolution_x = 900; scene.render.resolution_y = 700; scene.render.image_settings.file_format = 'PNG'
    sh = scene.display.shading; sh.light = 'STUDIO'; sh.color_type = 'VERTEX' if '--vcol' in argv else 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'BOTH'
    scene.view_settings.view_transform = 'Standard'; scene.world = bpy.data.worlds.new('w'); scene.world.color = (0.86, 0.9, 0.95)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); scene.collection.objects.link(cam); scene.camera = cam; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1.35
    ctr = Vector((0, 0.1, 0.38)); rot = {'side': (math.radians(90), 0, math.radians(90)), 'back': (math.radians(80), 0, math.radians(0)), 'front': (math.radians(80), 0, math.radians(180)), 'three': (math.radians(75), 0, math.radians(35))}[view]
    cam.rotation_euler = rot; fwd = cam.rotation_euler.to_matrix() @ Vector((0, 0, -1)); cam.location = ctr - fwd * 4
    rig.animation_data.action = bpy.data.actions[argv[argv.index('--clip') + 1] if '--clip' in argv else 'idle']; scene.frame_set(int(argv[argv.index('--frame') + 1]) if '--frame' in argv else 1)
    scene.render.filepath = PNG; bpy.ops.render.render(write_still=True); print('PREVIEW', PNG)

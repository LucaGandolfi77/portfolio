"""blender -b --factory-startup --python blender/models.py -- <outdir> [--render dir]
Everything that moves: doors, small things, the unanswered (skinned), Emma's hands and telephone. -> models.adk"""
import sys, os, math, json, gzip
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector, noise as mn
import props
from props import W1, W2, W3, CREAM, BLACK, STEEL, BRASS
from kit import Kit
from textures import LAYERS
args = sys.argv[sys.argv.index('--') + 1:]; OUT = args[0]; os.makedirs(OUT, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
head = {'zone': 'models', 'chunks': []}; blob = bytearray()


def write(name, P, N, UV, AT, tri, bones=None, SI=None, SW=None):
    global blob
    P = np.asarray(P, 'f'); nl = len(P); lo, hi = P.min(0), P.max(0); ext = np.maximum(hi - lo, 1e-3); q = np.zeros((nl, 4), 'uint16'); q[:, :3] = np.round((P - lo) / ext * 65535); n8 = np.zeros((nl, 4), 'int8'); n8[:, :3] = np.round(np.asarray(N) * 127); u16 = np.clip(np.round(np.asarray(UV) * 512), -32767, 32767).astype('int16')
    cols = [q.view('uint8').reshape(nl, 8), n8.view('uint8').reshape(nl, 4), u16.view('uint8').reshape(nl, 4), np.asarray(AT, 'uint8')]; cols += [np.asarray(SI, 'uint8'), np.asarray(SW, 'uint8')] if bones else [np.zeros((nl, 4), 'uint8')]; rec = np.ascontiguousarray(np.concatenate(cols, 1)); S = rec.shape[1]
    un, inv = np.unique(rec.view([('', f'V{S}')]).ravel(), return_inverse=True); idx = inv.ravel()[np.asarray(tri)].astype('uint32'); _, first = np.unique(idx, return_index=True); order = idx[np.sort(first)]; rm = np.empty(len(un), 'uint32'); rm[order] = np.arange(len(order)); idx = rm[idx].astype('uint16'); vb = un[order].tobytes(); ib = idx.tobytes(); ib += b'\0' * (-len(ib) % 4)
    p = {'tag': 'M', 'nv': len(order), 'ni': len(idx), 'i32': False, 'lo': [round(float(x), 4) for x in lo], 'ext': [round(float(x), 4) for x in ext], 'ls': [0, 0, 0, 0], 'off': len(blob)}
    if bones: p['skin'] = True; p['bones'] = bones
    blob += vb; p['ioff'] = len(blob); blob += ib; head['chunks'].append({'name': name, 'groups': [], 'parts': [p]}); print(name, len(idx) // 3, 'tris', flush=True)


def solid(name, fn, sharp=38):
    k = Kit(); fn(k); b = k.b; me = bpy.data.meshes.new(name); me.from_pydata([(x, -z, y) for x, y, z in b.v], [], b.f); me.polygons.foreach_set('use_smooth', b.sm); me.set_sharp_from_angle(angle=math.radians(sharp)); me.update(); nl = len(me.loops)
    uv = [c for f in b.uv for c in f]; at = [[min(255, int(max(0, x) * 160)) for x in (t[i] if isinstance(t, list) else t)] + [L + 32 * e] for (L, e, t), f in zip(b.at, b.f) for i in range(len(f))]
    vi = np.empty(nl, 'i'); me.loops.foreach_get('vertex_index', vi); cn = np.empty(nl * 3, 'f'); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)[:, [0, 2, 1]] * [1, 1, -1]; tri = np.empty(len(me.loop_triangles) * 3, 'i'); me.loop_triangles.foreach_get('loops', tri); write(name, np.array(b.v, 'f')[vi], cn, uv, at, tri)
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); return o


# ---- doors: hinge at x=0, leaf runs +x, 0.04 thick
def door(k, w=.88, tint=(1.5, 1.4, 1.2)):
    k.box(w, 2.06, .036, (w / 2, 1.04, 0), 'wood', tint, bev=.004)
    for z in (-1, 1):
        for y, h in ((.5, .62), (1.42, .86)): k.box(w - .26, h, .012, (w / 2, y, z * .019), 'wood', tuple(c * .86 for c in tint), bev=.012); k.box(w - .36, h - .1, .012, (w / 2, y, z * .024), 'wood', tint, bev=.01)
        k.lathe([(0, 0), (.022, 0), (.02, .008), (.008, .012), (.008, .04), (.024, .046), (.026, .062), (.016, .074), (0, .076)], 12, (w - .07, 1.0, z * .018), 'metal', BRASS, (90 * z, 0, 0)); k.box(.03, .09, .004, (w - .07, .93, z * .02), 'metal', BRASS)
def frontdoor(k): door(k, .98, (.62, .26, .2)); k.box(.46, .3, .044, (.49, 1.75, 0), 'plaster', (.3, .34, .4), bev=0); k.box(.03, .3, .05, (.49, 1.75, 0), 'wood', (.6, .3, .2), bev=0); k.box(.2, .03, .05, (.49, 1.15, 0), 'metal', BRASS); k.box(.06, .1, .05, (.9, 1.22, -.02), 'metal', BRASS)
def steeldoor(k): w = .9; k.box(w, 2.1, .045, (w / 2, 1.05, 0), 'metal', (.5, .62, .56), bev=.004); [k.box(.3, .4, .05, (w / 2, 1.55, 0), 'plaster', (.16, .2, .2), bev=0)]; [k.tube([(w - .1, .95, z * .03), (w - .1, .95, z * .07), (w - .1, 1.15, z * .07), (w - .1, 1.15, z * .03)], .01, 6, tint=STEEL) for z in (-1, 1)]; [k.box(w - .1, .2, .05, (w / 2, .14, 0), 'metal', STEEL, bev=0)]
def panel(k): k.box(1.1, 2.15, .05, (0, 1.075, 0), 'paper1', (.86, .92, .8), bev=0); k.box(1.1, .95, .06, (0, .475, 0), 'wood', (.75, .62, .5), bev=0); k.box(1.1, .045, .1, (0, .95, 0), 'wood', (.6, .5, .42)); k.box(1.1, .1, .1, (0, .05, 0), 'wood', (.8, .72, .62)); props.picture(shift(k, (0, 1.62, .025)), {'i': 0, 'tilt': 0}); k.M = Matrix()
def shift(k, p, r=0): k.M = Matrix.Translation(p) @ Matrix.Rotation(math.radians(r), 4, 'Y'); return k
# ---- small things
def tag(k): k.box(.075, .003, .042, (0, .002, 0), 'paper', (1.25, 1.2, 1.0), bev=0); k.lathe([(.004, .0045), (.008, .0045)], 10, (-.03, 0, 0), 'metal', BRASS, cap=False); k.tube([(-.03, .004, 0), (-.05, .008, .01), (-.075, .003, -.006), (-.095, .002, .004)], .0012, 4, 'fabric', (.8, .2, .15)); k.box(.045, .001, .003, (.006, .0042, -.008), 'metal', BLACK, bev=0); k.box(.034, .001, .003, (0, .0042, .003), 'metal', BLACK, bev=0)
def key(k): k.lathe([(.012, 0), (.02, .0), (.02, .004), (.012, .004)], 12, (0, .002, 0), 'metal', BRASS, cap=False); k.box(.06, .005, .006, (.048, .004, 0), 'metal', BRASS, bev=.001); [k.box(.006, .004, .012, (.066 + i * .009, .004, .007), 'metal', BRASS, bev=0) for i in range(2)]; k.box(.05, .003, .03, (-.05, .002, .01), 'paper', (1.1, .5, .4), (0, 20, 0), bev=0)
def drops(k): k.box(.05, .1, .05, (0, .05, 0), 'paper', (1.2, 1.25, 1.2), bev=.002); k.box(.051, .03, .051, (0, .06, 0), 'paper', (.4, .8, .7), bev=0)
def alarm(k): k.lathe([(.05, -.028), (.056, 0), (.05, .028), (0, .028)], 18, (0, .068, 0), 'metal', (.5, .7, .62), (90, 0, 0)); k.lathe([(.046, 0), (0, .003)], 18, (0, .068, .029), 'plaster', CREAM, (90, 0, 0), cap=False); k.box(.004, .03, .002, (0, .08, .033), 'metal', BLACK, (0, 0, 20), bev=0); k.box(.003, .038, .002, (.012, .06, .033), 'metal', BLACK, (0, 0, 130), bev=0); [k.ball(.024, (s * .032, .135, 0), sy=.75, mat='metal', tint=BRASS, n=10, m=5) for s in (-1, 1)]; k.tube([(-.02, .14, 0), (0, .17, 0), (.02, .14, 0)], .004, 5, tint=STEEL); [k.tube([(s * .03, .03, 0), (s * .045, 0, .01)], .005, 5, tint=STEEL) for s in (-1, 1)]
def bowl(k): k.lathe([(0, .01), (.06, .01), (.085, .05), (.09, .05), (.075, 0), (0, 0)], 18, mat='plaster', tint=(.4, .55, .7), cap=False)
def tin(k): k.lathe([(0, 0), (.038, 0), (.038, .05), (0, .05)], 14, mat='metal', tint=(1, .6, .3))
def cat(k):
    F = (.13, .12, .13); k.pillow(.17, .2, .3, (0, .15, .02), (-22, 0, 0), 'fabric', F, e=.8, n=14, m=9); k.pillow(.13, .22, .14, (0, .22, .12), (16, 0, 0), 'fabric', F, e=.9, n=12, m=8); k.ball(.066, (0, .365, .15), sy=.92, n=14, m=9, mat='fabric', tint=F); k.ball(.03, (0, .345, .205), sy=.7, n=10, m=6, mat='fabric', tint=(.2, .19, .2))
    for s in (-1, 1): k.lathe([(.024, 0), (0, .05)], 6, (s * .036, .41, .145), 'fabric', F, (0, 0, -s * 14)); k.ball(.0095, (s * .027, .375, .207), n=8, m=5, mat='plaster', tint=(1.1, 1.3, .4), emit=4); k.tube([(s * .045, .2, .14), (s * .045, .09, .17), (s * .045, .015, .175), (s * .045, .012, .21)], lambda t: .024 - .006 * t, 7, 'fabric', F); k.pillow(.09, .15, .2, (s * .07, .08, -.03), mat='fabric', tint=F, e=.9, n=10, m=6)
    k.tube([(0, .06, -.12), (.08, .03, -.18), (.17, .025, -.12), (.19, .03, .0), (.15, .035, .09)], lambda t: .022 - .008 * t, 8, 'fabric', F)
def lever(k): k.box(.14, .3, .05, (0, 0, 0), 'metal', (.2, .22, .2)); k.lathe([(0, 0), (.03, 0), (.03, .03), (0, .03)], 12, (0, 0, .025), 'metal', STEEL, (90, 0, 0)); k.box(.03, .22, .025, (0, .1, .055), 'metal', (.8, .16, .1), bev=.008)
def powerbank(k): k.box(.075, .02, .14, (0, .01, 0), 'metal', (.2, .22, .26), bev=.008, seg=2); k.box(.004, .002, .02, (.02, .021, .04), 'plaster', (.4, 1, .6), bev=0, emit=4)
def notebook(k): k.box(.3, .02, .22, (0, .01, 0), 'paper', (.6, .22, .18), bev=.004); [k.box(.14, .008, .2, (s * .072, .024, 0), 'paper', (1.3, 1.25, 1.1), (0, 0, -s * 2), bev=.002) for s in (-1, 1)]; [k.box(.1, .001, .003, (s * .072, .0302, -.08 + i * .018), 'metal', (.2, .22, .4), (0, 0, -s * 2), bev=0) for s in (-1, 1) for i in range(9)]
def letter(k): k.box(.21, .001, .15, (0, .001, 0), 'paper', (1.3, 1.25, 1.12), bev=0); [k.box(.15 - .03 * (i % 3), .001, .003, (0, .0022, -.05 + i * .016), 'metal', (.2, .2, .3), bev=0) for i in range(6)]
def handset(k): k.tube([(-.1, .035, 0), (-.05, .05, 0), (.05, .05, 0), (.1, .035, 0)], .013, 8, tint=(.13, .13, .14)); [k.lathe([(0, 0), (.03, 0), (.032, .02), (.018, .04), (0, .042)], 12, (s * .1, 0, 0), 'metal', (.13, .13, .14)) for s in (-1, 1)]; k.tube([(-.1 - .012 * math.sin(i * 1.0), .02 - i * .012, .012 * math.cos(i * 1.0)) for i in range(60)], .003, 4, tint=(.13, .13, .14))
def cord(k): k.tube([(.05 * math.sin(i * .9) + .012 * math.sin(i * 6), .008, -i * .12) for i in range(60)], .006, 5, tint=(.16, .15, .15))
def plug(k): k.lathe([(0, 0), (.05, 0), (.05, .06), (.03, .1), (.02, .16), (0, .16)], 14, mat='metal', tint=(.6, .16, .1)); k.tube([(0, .15, 0), (.02, .4, .05), (.1, .7, .02), (.12, 1.2, -.05)], .016, 7, tint=BLACK)
def curtain(k):   # one drawn panel, unit wide and high, hung at y=0
    k.surf(lambda u, v: (u, -v, .035 * math.sin(u * 38) * (.7 + .5 * v) + .012 * math.sin(u * 91 + v * 3)), 48, 10, 'fabric', (.72, .62, .46), uvs=(2, 2.4), two=True)
def chairp(k): props.chair(k, {})
def coatrack(k): props.coatrack(k, {})
def suitcase(k): k.box(.6, .42, .2, (0, .21, 0), 'fabric', (.5, .3, .2), bev=.03, seg=2); [k.box(.03, .43, .21, (s * .18, .21, 0), 'wood', W2) for s in (-1, 1)]; k.tube([(-.08, .42, 0), (-.07, .47, 0), (.07, .47, 0), (.08, .42, 0)], .01, 6, tint=BLACK)
def boardlamp(k): k.ball(.016, (0, 0, 0), n=10, m=6, mat='plaster', tint=(1.5, .9, .4), emit=4)
def reflector(k): k.box(.05, .95, .02, (0, .475, 0), 'wood', (.9, .85, .8)); k.box(.045, .09, .006, (0, .85, .013), 'plaster', (1.4, .25, .1), bev=0, emit=4)
def smartphone(k):   # held upright: screen towards +z
    k.box(.071, .147, .008, (0, 0, 0), 'metal', (.1, .11, .13), bev=.0035, seg=2); k.box(.026, .026, .003, (.017, .055, -.005), 'metal', (.16, .17, .2), bev=.002); k.lathe([(0, .002), (.005, .002), (.005, 0)], 8, (.017, .055, -.007), 'plaster', (1.4, 1.3, 1.1), (-90, 0, 0), emit=0)
def screen(k): k.put([(-.0325, -.069, .0046), (.0325, -.069, .0046), (.0325, .069, .0046), (-.0325, .069, .0046)], [[0, 1, 2, 3]], 'plaster', uv=[(0, 0), (1, 0), (1, 1), (0, 1)], smooth=False)

THINGS = dict(door=door, frontdoor=frontdoor, steeldoor=steeldoor, panel=panel, tag=tag, key=key, drops=drops, alarm=alarm, bowl=bowl, tin=tin, cat=cat, lever=lever, powerbank=powerbank, notebook=notebook, letter=letter, handset=handset, cord=cord, plug=plug, curtain=curtain, chair=chairp, coatrack=coatrack, suitcase=suitcase, boardlamp=boardlamp, reflector=reflector, smartphone=smartphone, screen=screen)
for n, f in THINGS.items(): solid(n, f)


# ---- bodies: capsules between joints, fused by a voxel remesh, displaced, weighted by distance to the bones
def body(name, joints, limbs, voxel=.018, disp=None, layer='fabric', tint=(.2, .2, .2), faces=5200, smooth=2, extra=None, ucol=None):
    """joints: name -> (parent, xyz). limbs: (joint a, joint b, r0, r1[, squash])"""
    J = {n: Vector(p) for n, (_, p) in joints.items()}; names = list(joints); bm = bmesh.new()
    def cap(a, b, r0, r1, sq=1):
        d = b - a; L = max(d.length, 1e-4); q = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4(); T = Matrix.Translation(a) @ q; m = max(1, int(L / (min(r0, r1) * .8 + .004)))
        for i in range(m + 1): t = i / m; r = r0 + (r1 - r0) * t; bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r, matrix=T @ Matrix.Translation((0, 0, L * t)) @ Matrix.Diagonal((1, sq, 1, 1)))
    for l in limbs: a = J[l[0]] if isinstance(l[0], str) else Vector(l[0]); b = J[l[1]] if isinstance(l[1], str) else Vector(l[1]); cap(a, b, l[2], l[3], l[4] if len(l) > 4 else 1)
    if extra: extra(bm)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o); bpy.context.view_layer.objects.active = o
    [x.select_set(x == o) for x in bpy.context.view_layer.objects]
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; s = o.modifiers.new('s', 'SMOOTH'); s.iterations = smooth; s.factor = .5; dg = bpy.context.evaluated_depsgraph_get(); me2 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me2
    if disp:
        me2.calc_loop_triangles(); no = [v.normal.copy() for v in me2.vertices]
        for v, n in zip(me2.vertices, no): v.co += disp(v.co.copy(), n)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, faces / max(1, len(me2.polygons) * 2)); dg = bpy.context.evaluated_depsgraph_get(); me3 = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me3; me3.shade_smooth(); me3.calc_loop_triangles()
    nv = len(me3.vertices); P = np.empty(nv * 3, 'f'); me3.vertices.foreach_get('co', P); P = P.reshape(-1, 3); N = np.array([v.normal for v in me3.vertices]); tri = np.empty(len(me3.loop_triangles) * 3, 'i'); me3.loop_triangles.foreach_get('vertices', tri)
    # nearest two bones; a bone is the segment from a joint to its first child (or itself)
    seg = []
    for i, n in enumerate(names):
        kids = [c for c in names if joints[c][0] == n]; seg.append((np.array(J[n]), np.array(J[kids[0]] if kids else J[n])))
    D = np.empty((nv, len(names)), 'f')
    for i, (a, b) in enumerate(seg): ab = b - a; t = np.clip(((P - a) @ ab) / max(1e-9, ab @ ab), 0, 1); D[:, i] = np.linalg.norm(P - (a + t[:, None] * ab), axis=1)
    od = np.argsort(D, 1)[:, :2]; d0, d1 = D[np.arange(nv), od[:, 0]], D[np.arange(nv), od[:, 1]]; w1 = np.clip((1.0 - (d1 - d0) / (voxel * 2.2)) * .5, 0, .5); SI = np.zeros((nv, 4)); SI[:, :2] = od; SW = np.zeros((nv, 4)); SW[:, 0] = np.round((1 - w1) * 255); SW[:, 1] = 255 - SW[:, 0]
    AT = np.zeros((nv, 4)); AT[:, 3] = LAYERS.index(layer); AT[:, :3] = [[min(255, max(0, c) * 160) for c in (ucol(Vector([float(q) for q in p])) if ucol else tint)] for p in P]; UV = np.stack([P[:, 0] * 2 + P[:, 2], P[:, 1] * 2], 1)
    write(name, P, N, UV, AT, tri, [{'name': n, 'parent': names.index(joints[n][0]) if joints[n][0] else -1, 'p': [round(float(x), 4) for x in (J[n] - (J[joints[n][0]] if joints[n][0] else Vector()))]} for n in names], SI, SW); return o


rag = lambda amp, f=3.0, down=.6: (lambda p, n: n * amp * (mn.noise(p * f) + .5 * mn.noise(p * f * 2.7)) + Vector((0, -abs(mn.noise(Vector((p.x * 9, 0, p.z * 9)))) * amp * down, 0)))
# faces -z (the way they look). Bodies are in game space: y up.
# The Waiting: a long coat that nobody wears properly; arms to the shins, head bowed between raised shoulders, no feet to speak of
body('waiting', {'hip': (None, (0, 1.05, 0)), 'spine': ('hip', (0, 1.45, .03)), 'chest': ('spine', (0, 1.86, .02)), 'neck': ('chest', (0, 2.02, -.10)), 'head': ('neck', (0, 2.0, -.27)), 'armL': ('chest', (-.27, 1.93, .0)), 'foreL': ('armL', (-.33, 1.25, .04)), 'handL': ('foreL', (-.30, .60, -.05)), 'armR': ('chest', (.27, 1.95, .0)), 'foreR': ('armR', (.35, 1.22, .05)), 'handR': ('foreR', (.31, .50, -.03)), 'legL': ('hip', (-.09, 1.0, 0)), 'footL': ('legL', (-.1, .04, 0)), 'legR': ('hip', (.09, 1.0, 0)), 'footR': ('legR', (.11, .04, .02))},
     [('hip', 'spine', .17, .15, .7), ('spine', 'chest', .15, .20, .6), ('chest', 'armL', .13, .10, .8), ('chest', 'armR', .13, .10, .8), ('chest', 'neck', .1, .055), ('neck', 'head', .055, .075), ('head', (0, 1.86, -.34), .085, .06), ('armL', 'foreL', .062, .04), ('foreL', 'handL', .038, .026), ('armR', 'foreR', .062, .04), ('foreR', 'handR', .038, .026), ('hip', (-.1, .45, 0), .19, .21, .75), ('hip', (.1, .4, .02), .19, .2, .75), ((-.1, .45, 0), 'footL', .1, .035), ((.1, .4, .02), 'footR', .1, .035)]
     + [('handL', (-.33 + i * .022, .36 + abs(i - 1.5) * .03, -.08 - i * .008), .014, .006) for i in range(4)] + [('handR', (.28 + i * .022, .24 + abs(i - 1.5) * .03, -.05 - i * .008), .014, .006) for i in range(4)], disp=rag(.05, 3.2), faces=5600)
# The Receiver: head laid flat on its own shoulder, as if holding a telephone that is not there; one hand always up
body('receiver', {'hip': (None, (0, .98, 0)), 'spine': ('hip', (.03, 1.25, .05)), 'chest': ('spine', (0, 1.56, .02)), 'neck': ('chest', (-.05, 1.72, -.02)), 'head': ('neck', (-.24, 1.76, -.03)), 'armL': ('chest', (-.2, 1.6, .0)), 'foreL': ('armL', (-.47, 1.42, -.10)), 'handL': ('foreL', (-.40, 1.74, -.13)), 'armR': ('chest', (.2, 1.6, .01)), 'foreR': ('armR', (.30, 1.2, .1)), 'handR': ('foreR', (.24, .82, -.02)), 'legL': ('hip', (-.1, .94, 0)), 'kneeL': ('legL', (-.12, .5, -.05)), 'footL': ('kneeL', (-.11, .05, .04)), 'legR': ('hip', (.1, .94, 0)), 'kneeR': ('legR', (.13, .5, -.04)), 'footR': ('kneeR', (.12, .05, .06))},
     [('hip', 'spine', .115, .09, .8), ('spine', 'chest', .09, .135, .7), ('chest', 'armL', .08, .06), ('chest', 'armR', .08, .06), ('chest', 'neck', .06, .036), ('neck', 'head', .034, .05), ('head', (-.40, 1.83, -.05), .078, .088), ('armL', 'foreL', .045, .032), ('foreL', 'handL', .031, .023), ('armR', 'foreR', .045, .03), ('foreR', 'handR', .029, .022), ('legL', 'kneeL', .075, .046), ('kneeL', 'footL', .045, .028), ('legR', 'kneeR', .075, .046), ('kneeR', 'footR', .045, .028), ('footL', (-.12, .03, -.13), .03, .018), ('footR', (.13, .03, -.11), .03, .018)]
     + [('handL', (-.45 + i * .02, 1.90 + (i % 2) * .02, -.14 + i * .02), .012, .006) for i in range(4)] + [('handR', (.21 + i * .018, .64, -.03 - i * .006), .012, .005) for i in range(4)], voxel=.014, disp=rag(.022, 6, .2), faces=5600)
# The Extension: an ordinary back. Hair, cardigan, house dress. It is the ordinariness.
body('extension', {'hip': (None, (0, .92, 0)), 'spine': ('hip', (0, 1.16, .0)), 'chest': ('spine', (0, 1.38, .01)), 'neck': ('chest', (0, 1.5, .0)), 'head': ('neck', (0, 1.6, -.02)), 'armL': ('chest', (-.17, 1.38, .0)), 'foreL': ('armL', (-.22, 1.12, -.02)), 'handL': ('foreL', (-.12, 1.0, -.16)), 'armR': ('chest', (.17, 1.38, .0)), 'foreR': ('armR', (.27, 1.2, -.12)), 'handR': ('foreR', (.11, 1.5, -.12)), 'legL': ('hip', (-.08, .85, 0)), 'footL': ('legL', (-.08, .04, 0)), 'legR': ('hip', (.08, .85, 0)), 'footR': ('legR', (.08, .04, 0))},
     [('hip', 'spine', .14, .12, .75), ('spine', 'chest', .12, .14, .7), ('chest', 'armL', .07, .06), ('chest', 'armR', .07, .06), ('chest', 'neck', .06, .045), ('neck', 'head', .05, .07), ('head', (0, 1.67, -.01), .098, .1), ((0, 1.6, .05), (0, 1.36, .07), .085, .05), ('armL', 'foreL', .05, .04), ('foreL', 'handL', .036, .026), ('armR', 'foreR', .05, .04), ('foreR', 'handR', .036, .026), ('hip', (0, .5, 0), .15, .19, .8), ((-.08, .5, 0), 'footL', .055, .035), ((.08, .5, 0), 'footR', .055, .035), ('footL', (-.08, .03, -.1), .03, .022), ('footR', (.08, .03, -.1), .03, .022)], voxel=.014, disp=rag(.012, 7, .3), faces=5200)


# ---- hands. Palm faces -z when open, fingers up, thumb to the left for the right hand
SK = lambda p: (.98 + .10 * mn.noise(p * 60), .66 + .06 * mn.noise(p * 60), .55 + .05 * mn.noise(p * 60)) if p.y > -.145 else (.24, .30, .34)
def hand(name, s):   # s: +1 thumb towards -x (right hand seen from the back)
    F = [(-.032, .046, [.040, .025, .021], .0086), (-.0105, .051, [.045, .029, .022], .0090), (.0115, .047, [.042, .027, .021], .0085), (.031, .038, [.032, .020, .019], .0073)]; X = lambda x: x * s
    J = {'fore': (None, (0, -.30, .012)), 'palm': ('fore', (0, -.055, 0))}; L = [('fore', (0, -.14, .006), .040, .032, .85), ((0, -.14, .006), 'palm', .031, .028, .72), ('palm', (X(-.022), .03, 0), .025, .0135, .62), ('palm', (X(.0), .036, 0), .025, .0145, .66), ('palm', (X(.022), .028, 0), .025, .0135, .66)]
    for i, (x, y, ls, r) in enumerate(F):
        p = Vector((X(x), y, -.001)); par = 'palm'; sp = x * .25 * s
        for j, l in enumerate(ls):
            n = f'f{i}{j}'; J[n] = (par, tuple(p)); q = p + Vector((sp * l * 4, l, -.0015 * j)); L.append((tuple(p), tuple(q), r * (1.06 - .09 * j), r * (1.0 - .12 * j))); p = q; par = n
    t = Vector((X(-.024), -.028, -.010)); J['t0'] = ('palm', tuple(t)); a = t + Vector((X(-.030), .034, -.010)); J['t1'] = ('t0', tuple(a)); b = a + Vector((X(-.013), .031, -.004)); J['t2'] = ('t1', tuple(b)); c = b + Vector((X(-.005), .024, -.001)); L += [(tuple(t), tuple(a), .0175, .0125), (tuple(a), tuple(b), .0118, .0104), (tuple(b), tuple(c), .0104, .0084)]
    return body(name, J, L, voxel=.0036, smooth=3, layer='plaster', faces=6400, ucol=SK, disp=lambda p, n: n * (.0009 * mn.noise(p * 90) + (.004 * abs(math.sin(p.y * 90 + math.sin(p.x * 60))) + .004 if p.y < -.145 else 0)))
hand('handR', 1); hand('handL', -1)

j = json.dumps(head, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4); open(f'{OUT}/models.adk', 'wb').write(gzip.compress(len(j).to_bytes(4, 'little') + j + bytes(blob), 9, mtime=0)); print('models.adk', os.path.getsize(f'{OUT}/models.adk') // 1024, 'kB')

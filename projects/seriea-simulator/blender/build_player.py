"""Campanile - footballer: one mesh, one rig, all clips. Headless:
  blender -b -P build_player.py -- OUT.glb [SAVE.blend]
Model faces -Y (glTF +Z). Vertex colour: R = region/8, G = occlusion, B = unused.
Regions: 0 skin 1 shirt 2 shorts 3 socks 4 boots 5 hands 6 head 7 hair
"""
import bpy, bmesh, math, sys, json
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree
A = sys.argv[sys.argv.index('--') + 1:]
OUT = A[0]; SAVE = A[1] if len(A) > 1 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene; sc.render.fps = 30
V = Vector
SKIN, SHIRT, SHORTS, SOCKS, BOOTS, HANDS, HEAD, HAIR = range(8)

# ---------------------------------------------------------------- geometry
def loft(rings, seg=14, cap=True, power=2.0):
    """rings: (centre, rx, ry, axis_dir) -> bmesh tube. Sections are superellipses."""
    bm = bmesh.new(); loops = []
    for c, rx, ry, d in rings:
        d = V(d).normalized(); side = V((1, 0, 0)) if abs(d.x) < 0.8 else V((0, 0, 1))
        u = (side - d * side.dot(d)).normalized(); w = d.cross(u)
        lp = []
        for i in range(seg):
            a = 2 * math.pi * i / seg; ca, sa = math.cos(a), math.sin(a)
            k = (abs(ca) ** power + abs(sa) ** power) ** (-1 / power)
            lp.append(bm.verts.new(V(c) + u * rx * ca * k + w * ry * sa * k))
        loops.append(lp)
    for a, b in zip(loops, loops[1:]):
        for i in range(seg):
            j = (i + 1) % seg; bm.faces.new((a[i], a[j], b[j], b[i]))
    if cap:
        bm.faces.new(list(reversed(loops[0]))); bm.faces.new(loops[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm
def obj(name, *bms):
    out = bmesh.new()
    for b in bms:
        me = bpy.data.meshes.new('t'); b.to_mesh(me); b.free(); out.from_mesh(me); bpy.data.meshes.remove(me)
    me = bpy.data.meshes.new(name); out.to_mesh(me); out.free()
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); return o
def apply(o):
    bpy.context.view_layer.objects.active = o
    for ob in sc.objects: ob.select_set(ob is o)
    for m in list(o.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
def fuse(o, voxel, tris, smooth=4):
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = o.modifiers.new('s', 'SMOOTH'); m.factor = 0.5; m.iterations = smooth
    apply(o); n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = min(1, tris / n); m.use_symmetry = True; m.symmetry_axis = 'X'
    apply(o); return o
def region(o, r):
    c = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for d in c.data: d.color = (r / 8, 1, 0, 1)
    return o
UP = (0, 0, 1)
def mir(p, s): return (p[0] * s, p[1], p[2])

SH = V((0.172, 0.0, 1.430)); EL = V((0.300, 0.012, 1.178)); WR = V((0.402, -0.030, 0.948)); HA = V((0.440, -0.045, 0.858))
HIP = V((0.098, 0.0, 0.92)); KN = V((0.108, -0.012, 0.50)); AN = V((0.112, 0.012, 0.09)); TOE = V((0.118, -0.135, 0.03))

def sleeve(s):
    d = EL - SH; e = lambda t, r: (V(mir(SH + d * t, s)), r, r * 0.95, mir(d, s))
    return loft([e(-0.22, 0.046), e(-0.08, 0.066), e(0.12, 0.074), e(0.4, 0.072), e(0.70, 0.075), e(0.78, 0.076)])
shirt = obj('shirt',
    loft([((0, 0.006, 0.835), .204, .150, UP), ((0, 0.006, 0.90), .194, .142, UP), ((0, 0.003, 1.02), .168, .118, UP), ((0, 0, 1.14), .166, .112, UP),
          ((0, -0.006, 1.27), .188, .122, UP), ((0, -0.004, 1.37), .194, .120, UP), ((0, 0.002, 1.435), .176, .104, UP), ((0, 0.008, 1.480), .118, .082, UP), ((0, 0.010, 1.508), .082, .070, UP), ((0, 0.008, 1.525), .070, .064, UP)], 24, power=2.3),
    sleeve(1), sleeve(-1))
region(fuse(shirt, 0.013, 900), SHIRT)
def short(s):
    d = KN - HIP; e = lambda t, r, q: (V(mir(HIP + d * t, s)) + V((0.012 * s * t, 0, 0)), r, q, mir(d, s))
    return loft([e(-0.02, .078, .100), e(0.25, .100, .116), e(0.55, .108, .118), e(0.70, .112, .121)], 16)
shorts = obj('shorts', loft([((0, .004, .975), .140, .098, UP), ((0, .006, .92), .158, .112, UP), ((0, .008, .84), .170, .124, UP), ((0, .006, .80), .150, .110, UP)], 22, power=2.3), short(1), short(-1))
region(fuse(shorts, 0.013, 520), SHORTS)
def leg(s):
    g = lambda z, r, q, y=0.0, x=0.108: ((x * s, y, z), r, q, UP)
    return loft([g(.66, .074, .082), g(.60, .068, .076), g(.54, .058, .063, -.006), g(.50, .055, .060, -.010), g(.46, .051, .055, -.004), g(.42, .052, .058, .010), g(.38, .054, .061, .015)], 12)
legs = region(obj('legs', leg(1), leg(-1)), SKIN)
def sock(s):
    g = lambda z, r, q, y=0.0, x=0.110: ((x * s, y, z), r, q, UP)
    return loft([g(.435, .056, .062, .005), g(.42, .060, .066, .010), g(.36, .062, .069, .016), g(.29, .055, .062, .018), g(.20, .043, .048, .015), g(.12, .039, .044, .012), g(.07, .040, .048, .010)], 12)
socks = region(obj('socks', sock(1), sock(-1)), SOCKS)
def boot(s):
    g = lambda y, z, r, h: ((0.114 * s + 0.010 * s * max(0, -y / .15), y, z), r, h, (0, -1, 0))
    b = loft([g(.075, .052, .026, .030), g(.055, .052, .040, .048), g(.01, .054, .044, .053), g(-.05, .044, .046, .042), g(-.11, .036, .049, .033), g(-.155, .031, .040, .026), g(-.180, .029, .022, .016)], 12)
    return b
boots = region(obj('boots', boot(1), boot(-1)), BOOTS)
def arm(s):
    d1 = EL - SH; d2 = WR - EL
    q = lambda p, r, d: (V(mir(p, s)), r, r * .95, mir(d, s))
    return loft([q(SH + d1 * .55, .050, d1), q(SH + d1 * .8, .046, d1), q(EL, .043, d1 + d2), q(EL + d2 * .25, .046, d2), q(EL + d2 * .6, .037, d2), q(WR, .028, d2)], 10)
arms = region(obj('arms', arm(1), arm(-1)), SKIN)
def hand(s):
    d = (HA - WR).normalized()
    q = lambda t, r, h: (V(mir(WR + d * t, s)), h, r, mir(d, s))
    t0 = V(mir(WR + d * .035 + V((-.012, -.030, .0)), s)); td = V(mir((0.35, -0.8, -0.75), s)).normalized()
    return [loft([q(-.012, .028, .024), q(.03, .040, .022), q(.075, .043, .021), q(.12, .038, .018), q(.158, .022, .012)], 10),
            loft([(t0, .013, .013, td), (t0 + td * .03, .014, .013, td), (t0 + td * .058, .008, .008, td)], 6)]
hands = region(obj('hands', *hand(1), *hand(-1)), HANDS)
# Head: skull + jaw + neck + ears + nose fused, face left smooth for the drawn features
HZ = 1.675
def ball(c, r, seg=16):
    b = bmesh.new(); bmesh.ops.create_uvsphere(b, u_segments=seg, v_segments=seg // 2 + 2, radius=1)
    for v in b.verts: v.co = V((v.co.x * r[0] + c[0], v.co.y * r[1] + c[1], v.co.z * r[2] + c[2]))
    return b
head = obj('head', ball((0, .012, HZ + .035), (.103, .122, .118), 24),
    loft([((0, -.030, HZ - .125), .044, .046, UP), ((0, -.026, HZ - .105), .068, .074, UP), ((0, -.016, HZ - .05), .086, .096, UP), ((0, -.006, HZ + .01), .098, .110, UP), ((0, .004, HZ + .05), .098, .112, UP)], 20, power=2.2),
    loft([((0, .018, 1.47), .062, .062, UP), ((0, .014, 1.53), .056, .058, UP), ((0, .012, 1.60), .056, .062, UP)], 14),
    ball((.103, .022, HZ - .005), (.014, .024, .036), 10), ball((-.103, .022, HZ - .005), (.014, .024, .036), 10),
    loft([((0, -.112, HZ + .030), .010, .012, UP), ((0, -.124, HZ + .0), .013, .018, UP), ((0, -.126, HZ - .020), .018, .020, UP), ((0, -.113, HZ - .032), .013, .012, UP)], 8))
region(fuse(head, 0.0085, 760, 2), HEAD)

# ---------------------------------------------------------------- hair styles
import random
def scalp(off, front=.0, side=0., back=0.):
    """Points on the skull lifted by `off`; hairline from cut planes."""
    b = ball((0, .014, HZ + .037), (.103 + off, .122 + off, .118 + off), 24)
    kill = []
    for v in b.verts:
        y, z, x = v.co.y, v.co.z - HZ, abs(v.co.x)
        line = .075 + front if y < -.055 else (.018 + side if y < .05 else -.055 + back)
        t = max(0, min(1, (y + .085) / .05)); line = (.078 + front) * (1 - t) + line * t if y < -.035 else line
        if z < line: v.co.z = HZ + line; v.co.x *= .94; v.co.y = .014 + (v.co.y - .014) * .95; kill.append(v)
    return b
def tufts(n, r, seedv, zone, size, squash=(1, 1, 1)):
    rnd = random.Random(seedv); out = []
    while len(out) < n:
        a = rnd.uniform(0, 6.283); e = rnd.uniform(-.25, 1.55)
        p = V((math.cos(a) * math.cos(e) * (.103 + r), .014 + math.sin(a) * math.cos(e) * (.122 + r), HZ + .037 + math.sin(e) * (.118 + r)))
        if zone(p.x, p.y, p.z - HZ):
            s = size * rnd.uniform(.8, 1.2); out.append(ball(p, (s * squash[0], s * squash[1], s * squash[2]), 8))
    return out
norm = lambda x, y, z: z > (.085 if y < -.05 else .03 if y < .05 else -.04)
def quiff():
    return [ball((x, -.085 + abs(x) * .3, HZ + .135 - abs(x) * .25), (.032, .040, .026), 10) for x in (-.06, -.03, 0, .03, .06)]
HAIRS = {
    'h_short': (lambda: [scalp(.010)], .0085, 260),
    'h_side': (lambda: [scalp(.013, -.004)] + [ball((-.02 + i * .022, -.07 + i * .004, HZ + .142 - i * .012), (.034, .055, .024), 10) for i in range(5)], .009, 330),
    'h_quiff': (lambda: [scalp(.007)] + quiff() + [ball((0, -.02, HZ + .155), (.06, .09, .022), 12)], .009, 330),
    'h_curly': (lambda: [scalp(.010)] + tufts(70, .016, 3, norm, .024), .0095, 620),
    'h_afro': (lambda: [scalp(.030)] + tufts(80, .040, 5, norm, .034), .0115, 560),
    'h_long': (lambda: [scalp(.014, 0, -.01, -.03), loft([((0, .085, HZ + .06), .098, .055, UP), ((0, .098, HZ - .03), .104, .052, UP), ((0, .098, HZ - .11), .094, .042, UP), ((0, .090, HZ - .165), .066, .026, UP)], 14)], .010, 420),
    'h_bun': (lambda: [scalp(.009), ball((0, .125, HZ + .115), (.040, .040, .038), 12), ball((0, .105, HZ + .10), (.022, .03, .022), 8)], .009, 340),
    'h_crest': (lambda: [scalp(.004)] + [ball((0, -.085 + i * .032, HZ + .143 + .022 * math.sin(i / 6 * 3.14) - (.02 * max(0, i - 4))), (.026, .028, .034), 10) for i in range(8)], .009, 330),
}
hair_objs = []
for k, (f, vx, tr) in HAIRS.items(): hair_objs.append(region(fuse(obj(k, *f()), vx, tr, 2), HAIR))

# ---------------------------------------------------------------- join, occlusion
body_parts = [shirt, shorts, legs, socks, boots, arms, hands, head]
def add_ao(objs, against):
    dg = bpy.context.evaluated_depsgraph_get(); trees = [BVHTree.FromObject(o, dg) for o in against]
    dirs = []
    for i in range(40):
        z = 1 - (i + .5) / 40; r = math.sqrt(max(0, 1 - z * z)); a = i * 2.39996; dirs.append(V((r * math.cos(a), r * math.sin(a), z)))
    for o in objs:
        me = o.data; col = me.color_attributes['Col'].data
        for v in me.vertices:
            n = v.normal; q = V((0, 0, 1)).rotation_difference(n); hit = 0
            for d in dirs:
                w = q @ d
                if any((t.ray_cast(v.co + n * .004 + w * .002, w, .22)[3] or 0) > .016 for t in trees): hit += 1
            c = col[v.index].color; col[v.index].color = (c[0], max(.35, 1 - hit / 40 * .95), 0, 1)
add_ao(body_parts, body_parts); add_ao(hair_objs, hair_objs)
for ob in sc.objects: ob.select_set(ob in body_parts)
bpy.context.view_layer.objects.active = shirt; bpy.ops.object.join(); body = shirt; body.name = body.data.name = 'body'
for o in [body] + hair_objs:
    for p in o.data.polygons: p.use_smooth = True
    m = bpy.data.materials.get('player') or bpy.data.materials.new('player'); o.data.materials.clear(); o.data.materials.append(m)

# ---------------------------------------------------------------- rig
arm_d = bpy.data.armatures.new('rig'); rig = bpy.data.objects.new('rig', arm_d); sc.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='EDIT')
B = {}
def bone(n, h, t, par=None, deform=True, roll_to=(0, -1, 0)):
    b = arm_d.edit_bones.new(n); b.head = h; b.tail = t; b.use_deform = deform; b.align_roll(V(roll_to))
    if par: b.parent = arm_d.edit_bones[par]
    B[n] = (V(h), V(t))
bone('hips', (0, 0, .94), (0, 0, 1.04)); bone('spine', (0, 0, 1.04), (0, -.002, 1.22), 'hips'); bone('chest', (0, -.002, 1.22), (0, .008, 1.49), 'spine')
bone('neck', (0, .010, 1.49), (0, .008, 1.58), 'chest'); bone('head', (0, .008, 1.58), (0, .008, 1.80), 'neck')
for s, x in (('L', 1), ('R', -1)):
    bone('uarm.' + s, mir(SH, x), mir(EL, x), 'chest'); bone('farm.' + s, mir(EL, x), mir(WR, x), 'uarm.' + s); bone('hand.' + s, mir(WR, x), mir(HA, x), 'farm.' + s)
    bone('thigh.' + s, mir(HIP, x), mir(KN, x), 'hips'); bone('shin.' + s, mir(KN, x), mir(AN, x), 'thigh.' + s); bone('foot.' + s, mir(AN, x), mir(TOE, x), 'shin.' + s)
    bone('ik.' + s, mir(AN, x), mir(AN + V((0, .1, 0)), x), None, False, (0, 0, 1)); bone('pole.' + s, mir(KN + V((0, -.6, 0)), x), mir(KN + V((0, -.7, 0)), x), 'hips', False)
bpy.ops.object.mode_set(mode='OBJECT')

def segd(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared)); return (p - a - ab * t).length
def bones_for(r, x):
    s = '.L' if x > 0 else '.R'
    return {SHIRT: ['hips', 'spine', 'chest', 'uarm' + s, 'neck'], SHORTS: ['hips', 'thigh.L', 'thigh.R'] if abs(x) < .03 else ['hips', 'thigh' + s],
            SKIN: ['thigh' + s, 'shin' + s] , SOCKS: ['shin' + s, 'foot' + s], BOOTS: ['foot' + s], HANDS: ['hand' + s], HEAD: ['head', 'neck'], HAIR: ['head']}[r]
def weigh(o):
    vg = {n: o.vertex_groups.new(name=n) for n in B if not n.startswith(('ik', 'pole'))}
    col = o.data.color_attributes['Col'].data
    for v in o.data.vertices:
        r = round(col[v.index].color[0] * 8); p = v.co; names = bones_for(r, p.x)
        if r == SKIN and p.z > .8: names = ['uarm' + names[0][-2:], 'farm' + names[0][-2:], 'hand' + names[0][-2:]]
        w = {}
        for n in names:
            d = segd(p, *B[n])
            if r == SHIRT and n.startswith('uarm'):
                ax = (EL - SH).normalized(); al = (V((abs(p.x), p.y, p.z)) - SH).dot(ax); out_ = (abs(p.x) - .172) - (p.z - 1.43) * (-.45); k = max(0, min(1, (al + .035) / .13)) * max(0, min(1, (out_ + .055) / .05)); k = k * k * (3 - 2 * k); w[n] = k * 1e6; continue
            if r == SHORTS and n.startswith('thigh'):
                k = max(0, min(1, (.93 - p.z) / .17)); w[n] = k * k * (3 - 2 * k) * 1e6 * (.5 if len(names) == 3 else 1); continue
            if r == HEAD:
                k = max(0, min(1, (p.z - 1.53) / .07)); w[n] = k if n == 'head' else 1 - k; continue
            w[n] = 1 / (d + .02) ** 5
        if r == SHIRT:
            u = [n for n in w if n.startswith('uarm')][0]; k = w[u] / 1e6; tot = sum(w[n] for n in w if n != u) or 1
            w = {n: (k if n == u else (1 - k) * w[n] / tot) for n in w}
        if r == SHORTS:
            ks = {n: w[n] / 1e6 for n in w if n != 'hips'}; w = {**ks, 'hips': max(0, 1 - sum(ks.values()))}
        t = sum(w.values())
        for n, q in w.items():
            if q / t > .01: vg[n].add([v.index], q / t, 'REPLACE')
    o.parent = rig; m = o.modifiers.new('rig', 'ARMATURE'); m.object = rig
for o in [body] + hair_objs: weigh(o)

# ---------------------------------------------------------------- posing helpers
pb = rig.pose.bones
for b in pb: b.rotation_mode = 'QUATERNION'
for s in 'LR':
    c = pb['shin.' + s].constraints.new('IK'); c.target = rig; c.subtarget = 'ik.' + s; c.pole_target = rig; c.pole_subtarget = 'pole.' + s; c.chain_count = 2
    c.pole_angle = 0
# find the pole angle that keeps the rest pose still
bpy.context.view_layer.update()
for s in 'LR':
    best = None
    for deg in range(-180, 180, 15):
        pb['shin.' + s].constraints[0].pole_angle = math.radians(deg); bpy.context.view_layer.update()
        e = (pb['shin.' + s].head - V(mir(KN, 1 if s == 'L' else -1))).length
        if best is None or e < best[0]: best = (e, deg)
    pb['shin.' + s].constraints[0].pole_angle = math.radians(best[1]); print('pole', s, best)
REST = {b.name: b.bone.matrix_local.copy() for b in pb}
def rot(name, x=0, y=0, z=0):
    """Rotate about character axes: x>0 pitch forward, y>0 lean to his left... in degrees, armature space."""
    R = Matrix.Rotation(math.radians(z), 3, 'Z') @ Matrix.Rotation(math.radians(y), 3, 'Y') @ Matrix.Rotation(math.radians(x), 3, 'X')
    r = REST[name].to_3x3(); pb[name].rotation_quaternion = (r.inverted() @ R @ r).to_quaternion()
def loc(name, v):
    r = REST[name].to_3x3(); pb[name].location = r.inverted() @ V(v)
def arm(s, swing=0, out=0, elbow=20, twist=0):
    """swing>0 hand forward; out>0 away from the body (0 = hanging); elbow bend forward."""
    x = 1 if s == 'L' else -1
    d0 = (V(mir(EL, x)) - V(mir(SH, x))).normalized()
    o = math.radians(out); w = math.radians(swing)
    d = V((math.sin(o) * x, 0, -math.cos(o))); d = Matrix.Rotation(-w, 3, 'X') @ d
    q = d0.rotation_difference(d).to_matrix()
    if twist: q = Matrix.Rotation(math.radians(twist * x), 3, d) @ q
    r = REST['uarm.' + s].to_3x3(); pb['uarm.' + s].rotation_quaternion = (r.inverted() @ q @ r).to_quaternion()
    # elbow: bend towards -Y of the untwisted arm
    ax = Matrix.Rotation(-w, 3, 'X') @ Matrix.Rotation(math.radians(twist * x), 3, 'Z') @ V((1, 0, 0))
    ax = q.inverted() @ ax; f1 = (V(mir(WR, x)) - V(mir(EL, x))).normalized()
    straight = f1.rotation_difference(d0).to_matrix()
    R = Matrix.Rotation(math.radians(-elbow), 3, ax) @ straight
    r = REST['farm.' + s].to_3x3(); pb['farm.' + s].rotation_quaternion = (r.inverted() @ R @ r).to_quaternion()
def foot(s, fwd=0, up=0, out=0, pitch=0, yaw=0):
    """Ankle target relative to rest: fwd>0 ahead, pitch>0 toes down."""
    x = 1 if s == 'L' else -1; loc('ik.' + s, (out * x, -fwd, up)); FOOT[s] = (pitch, yaw * x)
FOOT = {'L': (0, 0), 'R': (0, 0)}
def hips(z=0, fwd=0, side=0, x=0, y=0, zr=0): loc('hips', (side, -fwd, z)); rot('hips', x, y, zr)
ALL = [b.name for b in pb]
def clear():
    for b in pb: b.rotation_quaternion = (1, 0, 0, 0); b.location = (0, 0, 0)
    FOOT['L'] = FOOT['R'] = (0, 0)
def key(f):
    bpy.context.view_layer.update()
    for s in 'LR': # feet keep their own angle whatever the shin does
        p, yw = FOOT[s]; b = pb['foot.' + s]; R = (Matrix.Rotation(math.radians(yw), 3, 'Z') @ Matrix.Rotation(math.radians(p), 3, 'X') @ REST['foot.' + s].to_3x3()).to_4x4()
        R.translation = b.matrix.translation; b.matrix = R
    for b in pb:
        b.keyframe_insert('rotation_quaternion', frame=f)
        if b.name in ('hips', 'ik.L', 'ik.R'): b.keyframe_insert('location', frame=f)
rig.animation_data_create(); CLIPS = {}; prevq = {}
def clip(name, n, fn, **info):
    act = bpy.data.actions.new(name); act.use_fake_user = True; rig.animation_data.action = act; prevq.clear()
    for f in range(n + 1):
        clear(); fn(f / n, f / 30)
        for b in pb: # keep quaternions on one side, or the blend spins
            q = b.rotation_quaternion.copy()
            if b.name in prevq and prevq[b.name].dot(q) < 0: q.negate(); b.rotation_quaternion = q
            prevq[b.name] = b.rotation_quaternion.copy()
        key(f)
    tr = rig.animation_data.nla_tracks.new(); tr.name = name; tr.strips.new(name, 0, act); tr.mute = True
    rig.animation_data.action = None; CLIPS[name] = {'dur': n / 30, **info}
S = math.sin; PI2 = 2 * math.pi
def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def track(t, ks):
    """Smooth keyframes: ks = [(time, value or tuple)]"""
    if t <= ks[0][0]: return ks[0][1]
    for (a, va), (b, vb) in zip(ks, ks[1:]):
        if t <= b:
            k = ease((t - a) / (b - a)); return tuple(p + (q - p) * k for p, q in zip(va, vb)) if isinstance(va, tuple) else va + (vb - va) * k
    return ks[-1][1]

# ---------------------------------------------------------------- clips
def gait(T, v, f, lift, kick, lean, bob, drop, swing, elbow, width=0.0, twist=9):
    """In-place run: the planted foot moves back at exactly v m/s, so the game can pin it to the grass."""
    half = v * f * T / 2
    def fn(t, _):
        for s, off in (('L', 0), ('R', .5)):
            p = (t + off) % 1
            if p < f: y = half - 2 * half * p / f; u = 0; pt = track(p / f, [(0, -12), (.25, 0), (.6, 6), (1, 38)]); u = track(p / f, [(0, .012), (.25, 0), (.6, .008), (1, .075)])
            else:
                q = (p - f) / (1 - f); y = -half + 2 * half * (q - S(PI2 * q) / PI2 * .75); y -= kick * S(math.pi * q) * (1 - q)
                u = .075 * (1 - q) ** 2 + .012 * q * q + lift * S(math.pi * min(1, q * 1.02)) ** 1.1; pt = track(q, [(0, 38), (.3, 62), (.65, 20), (1, -12)])
            foot(s, y, u, -width, pt)
        ph = t * PI2; c = math.cos(ph - f * PI2 / 2)
        hips(-drop + bob * math.cos(2 * (ph - f * PI2 / 2) + math.pi), 0, 0, lean * .35, 0, twist * c)
        rot('spine', lean * .35, 0, -twist * c); rot('chest', lean * .3, 0, -twist * 1.2 * c); rot('neck', -lean * .4, 0, twist * .6 * c); rot('head', -lean * .45, 0, twist * .6 * c)
        arm('L', -swing * c + 6, 14, elbow + 14 * -c, 12); arm('R', swing * c + 6, 14, elbow + 14 * c, 12)
    return fn
clip('jog', 21, gait(.70, 3.2, .38, .16, .10, 9, .028, .045, 30, 72), speed=3.2, loop=True)
clip('run', 15, gait(.50, 7.0, .245, .30, .30, 17, .030, .070, 58, 88), speed=7.0, loop=True)
def shuffle(t, _):
    v, f = 2.4, .5; T = 18 / 30; half = v * f * T / 2
    for s, off, x in (('L', 0, 1), ('R', .5, -1)):
        p = (t + off) % 1
        if p < f: y = -half + 2 * half * p / f; u = 0
        else: q = (p - f) / (1 - f); y = half - 2 * half * ease(q); u = .08 * S(math.pi * q)
        foot(s, y, u, .09, -6 * S(math.pi * p))
    hips(-.13 + .015 * math.cos(2 * t * PI2), -.03, 0, 16); rot('spine', 10); rot('chest', 8); rot('neck', -14); rot('head', -14)
    arm('L', 18 + 8 * S(t * PI2), 38, 46); arm('R', 18 - 8 * S(t * PI2), 38, 46)
clip('back', 18, shuffle, speed=-2.4, loop=True)
def idle(t, _):
    b = S(t * PI2); hips(-.012 + .004 * b, 0, .012 * S(t * PI2), 2); rot('spine', 2 + b); rot('chest', 2 + 1.2 * b); rot('head', -3, 0, 5 * S(t * PI2)); foot('L', .03, 0, .035, 0, 8); foot('R', -.03, 0, .035, 0, 8)
    arm('L', 4 + b, 13, 18); arm('R', 4 - b, 13, 18)
clip('idle', 60, idle, loop=True)
def ready(t, _):
    b = S(t * PI2); hips(-.17 + .014 * b, -.05, .015 * S(t * PI2), 20); rot('spine', 12); rot('chest', 8); rot('neck', -16); rot('head', -16); foot('L', .02, 0, .13, 0, 12); foot('R', .02, 0, .13, 0, 12)
    arm('L', 34 + 3 * b, 34, 52); arm('R', 34 - 3 * b, 34, 52)
clip('ready', 40, ready, loop=True)
def strike(contact, n, back, thru, lean, armk):
    c = contact / n
    def fn(t, _):
        # right foot strikes, left is planted beside the ball
        r = track(t, [(0, (-.18, .14)), (c * .55, (-back, .30)), (c, (.20, .045)), (c + .16, (thru, thru * .55)), (min(.92, c + .5), (.16, .10)), (1, (0, 0))])
        foot('R', r[0], r[1], -.05 * ease(t / c) + .05 * ease((t - c) / .4), track(t, [(0, 20), (c * .6, 62), (c, 34), (c + .2, 18), (1, 0)]))
        foot('L', track(t, [(0, .12), (c, .02), (1, 0)]), 0, .02, 0, 4)
        w = track(t, [(0, -8), (c * .6, -24), (c, 6), (c + .2, 26), (1, 0)])
        hips(track(t, [(0, -.05), (c, -.075), (c + .2, -.035), (1, -.012)]), track(t, [(0, 0), (c, -.03), (c + .25, .05), (1, 0)]), .035 * (1 - ease((t - c) / .6)), -lean * .5 * S(math.pi * min(1, t / c / 1.5)), 0, w * .7)
        rot('spine', track(t, [(0, 4), (c, lean), (c + .25, lean * 1.2), (1, 2)]), 0, -w * .5); rot('chest', track(t, [(0, 0), (c * .6, -6), (c + .2, lean), (1, 2)]), 0, -w * .9); rot('head', track(t, [(0, 8), (c, 20), (c + .4, -4), (1, -3)]), 0, w * .4)
        arm('L', track(t, [(0, 10), (c * .6, 40 * armk), (c + .2, -30 * armk), (1, 4)]), track(t, [(0, 25), (c, 70 * armk), (c + .3, 40), (1, 13)]), 28); arm('R', track(t, [(0, 0), (c * .6, -45 * armk), (c + .2, 32 * armk), (1, 4)]), 32 * (1 - t) + 13 * t, 36)
    return fn
clip('pass', 17, strike(4, 17, .34, .34, 6, .75), contact=4 / 30)
clip('shot', 26, strike(6, 26, .52, .62, 13, 1.1), contact=6 / 30)
def header(t, _):
    j = S(math.pi * max(0, min(1, (t - .15) / .6))); h = .42 * j; cr = track(t, [(0, 0), (.13, -.17), (.24, 0), (.78, 0), (.86, -.14), (1, -.012)])
    hips(cr + h, .06 * t, 0, 4); b = track(t, [(0, 8), (.25, -16), (.42, -20), (.52, 26), (.7, 14), (1, 2)]); rot('spine', b * .8); rot('chest', b * .8); rot('neck', b * .5); rot('head', b * .6)
    k = track(t, [(0, 0), (.25, 0), (.42, .22), (.6, .05), (.8, 0), (1, 0)]); foot('L', -k * 1.1, h + k * .4, .02, 40 * j); foot('R', -k * .9, h + k * .55, .02, 46 * j)
    a = track(t, [(0, 0), (.2, -30), (.42, 72), (.55, 20), (1, 4)]); arm('L', a, 40 * j + 13, 60); arm('R', a, 40 * j + 13, 60)
clip('header', 27, header, contact=.5 * .9)
def slide(t, _):
    d = track(t, [(0, 0), (.22, 1), (.62, 1), (1, 0)]); hips(-.68 * d - .012, -.10 * d, 0, -46 * d, 0, -28 * d); rot('spine', 20 * d); rot('chest', 14 * d, 0, 10 * d); rot('head', 16 * d)
    foot('R', .62 * d, .02 * d, -.02, -30 * d, -10 * d); foot('L', .10 * d, .03 * d, .10 * d, 50 * d, 30 * d)
    arm('L', -46 * d, 40 * d + 13, 14); arm('R', 30 * d, 62 * d + 13, 40)
clip('tackle', 33, slide, contact=.22 * 1.1)
def dive(sg):
    a, b = ('L', 'R') if sg > 0 else ('R', 'L')
    def fn(t, _):
        c = track(t, [(0, 0), (.10, .5), (.34, 1), (.70, 1), (1, 1)]); z = track(t, [(0, -.17), (.09, -.26), (.24, .02), (.36, -.30), (.46, -.74), (1, -.76)])
        r = track(t, [(0, 0), (.1, 22), (.34, 82), (1, 88)]); hips(z, 0, 0, 14 * (1 - c), r * sg, 0); rot('spine', 4, 8 * sg * c); rot('chest', 4, 10 * sg * c); rot('head', 0, -22 * sg * c)
        x = 1 if sg > 0 else -1
        up = max(0, z + .94 - .16)
        foot(a, .02, .06 * c + .1 * S(math.pi * c), -(.02 + .62 * c) * 1, 30 * c, 0); foot(b, -.06 * c, .16 * c + .42 * S(math.pi * min(1, t / .5)) * .6, (.10 - .0 * c) + .52 * c, 40 * c, 0)
        arm(a, 34 * (1 - c), 34 + 136 * c, 52 * (1 - c) + 6); arm(b, 34 * (1 - c), 34 + 112 * c, 52 * (1 - c) + 18)
    return fn
clip('diveL', 39, dive(1), contact=.3); clip('diveR', 39, dive(-1), contact=.3)
def joy(t, _):
    j = abs(S(t * PI2)); hips(-.03 + .20 * j, 0, 0, -4); rot('chest', -8); rot('head', -14, 6 * S(t * PI2)); k = .20 * j
    foot('L', -.12 * j, k * 1.0, .05, 40 * j); foot('R', -.02 * j, k * 1.4, .05, 40 * j); arm('L', 0, 152 + 10 * S(2 * t * PI2), 22); arm('R', 0, 152 - 10 * S(2 * t * PI2), 22)
clip('joy', 30, joy, loop=True)
def plane(t, _):
    gait(.70, 3.2, .38, .18, .1, 6, .03, .05, 0, 10)(t, 0); y = 13 * S(t * PI2); rot('chest', 4, y); arm('L', 0, 92 - y, 6); arm('R', 0, 92 + y, 6); rot('head', -8, -y * .5)
clip('plane', 21, plane, speed=3.2, loop=True)
def fist(t, _):
    p = S(t * PI2) * .5 + .5; hips(-.05 - .03 * p, 0, 0, 6); rot('spine', 6 + 6 * p); rot('chest', 5); rot('head', -8 + 8 * p); foot('L', .12, 0, .06, 0, 10); foot('R', -.10, 0, .06, 0, 10); arm('R', 62 + 18 * p, 24, 112 - 26 * p); arm('L', 10, 24, 60)
clip('fist', 20, fist, loop=True)
def sad(t, _):
    b = S(t * PI2); hips(-.03, 0, 0, 5); rot('spine', 9 + b); rot('chest', 9 + b); rot('neck', 12); rot('head', 14, 0, 7 * b); foot('L', .02, 0, .05, 0, 10); foot('R', -.02, 0, .05, 0, 10)
    arm('L', 18, 34, 118, -58); arm('R', 18, 34, 118, -58)
clip('sad', 60, sad, loop=True)
def grief(t, _):
    b = S(t * PI2); hips(-.02, 0, 0, -3); rot('chest', -4 + b); rot('head', 10); foot('L', .02, 0, .06, 0, 10); foot('R', -.02, 0, .06, 0, 10); arm('L', 58, 118, 138, 20); arm('R', 58, 118, 138, 20)
clip('grief', 60, grief, loop=True)
def clap(t, _):
    p = abs(S(t * PI2)); hips(-.012, 0, 0, 2); rot('chest', -2); rot('head', -8); foot('L', .02, 0, .04, 0, 8); foot('R', -.02, 0, .04, 0, 8); arm('L', 118, 8 + 14 * p, 40, -10); arm('R', 118, 8 + 14 * p, 40, -10)
clip('clap', 20, clap, loop=True)

rig['clips'] = json.dumps(CLIPS); rig['hairs'] = json.dumps(list(HAIRS))
tri = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
print('TRIS', tri(body), {o.name: tri(o) for o in hair_objs}, CLIPS)
if SAVE: bpy.ops.wm.save_as_mainfile(filepath=SAVE)
clear()
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_animations=True, export_animation_mode='NLA_TRACKS', export_force_sampling=True, export_def_bones=True,
    export_yup=True, export_extras=True, export_materials='EXPORT', export_vertex_color='ACTIVE', export_all_vertex_colors=True, export_texcoords=False, export_normals=True, export_optimize_animation_size=True, export_skins=True, export_morph=False)
import os; print('GLB', os.path.getsize(OUT) // 1024, 'KB')

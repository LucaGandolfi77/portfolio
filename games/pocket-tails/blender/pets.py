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
from mathutils import Vector, Matrix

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
B = Builder()
def kind_of(jn, nm):
    if nm == 'muzzle': return 'muzzle'
    if jn == 'head': return 'head'
    if jn in ('hips', 'chest', 'neck'): return 'body'
    if jn.startswith('tail'): return 'tail'
    return 'leg'
for jn, c, s, rz, mask, *nm in SPEC['parts']: B.blob(jn, c, s, kind_of(jn, nm[0] if nm else ''), mask=mask, rz=rz)
for e in SPEC['earsPerk']: B.blob(e[0], e[1], e[2], 'ear_perk', mask=[1, 0, 1], rz=e[3], cone=len(e) > 4)
for e in SPEC['earsDrop']: B.blob(e[0], e[1], e[2], 'ear_drop', mask=[1, 0, 1], rz=e[3], cone=len(e) > 4, collapse=PIV[e[0]])
INFO = B.info
body = B.finish('Body', material('Coat'))
me = body.data
print('body verts', len(me.vertices))

def add_keys(obj, info, table):
    obj.shape_key_add(name='Basis', from_mix=False)
    for name, fn in table:
        sk = obj.shape_key_add(name=name, from_mix=False)
        for i, inf in enumerate(info):
            q = fn(inf, inf['base'])
            sk.data[i].co = G(q if q is not None else inf['base'])
        sk.value = 0.0

def snout_long(inf, p):
    if inf['kind'] in ('muzzle', 'nose', 'mouth'): return Vector((p.x * (0.92 if inf['kind'] == 'muzzle' else 1), p.y, p.z - 0.05))
    if inf['kind'] == 'head' and p.z < HEAD[2] - 0.08: return Vector((p.x, p.y, p.z - 0.01))
def snout_short(inf, p):
    if inf['kind'] == 'muzzle': return Vector((p.x * 1.1, HEAD[1] - 0.04 + (p.y - (HEAD[1] - 0.04)) * 1.15, p.z + 0.04))
    if inf['kind'] in ('nose', 'mouth'): return Vector((p.x, p.y, p.z + 0.04))
    if inf['kind'] == 'head' and p.z < HEAD[2] - 0.08: return Vector((p.x, p.y, p.z + 0.012))
def ear_drop(inf, p):
    pv = Vector(PIV[inf['joint']]) if inf['kind'] in ('ear_perk', 'ear_drop') else None
    if inf['kind'] == 'ear_perk': return pv + (p - pv) * 0.001
    if inf['kind'] == 'ear_drop': return inf['full']
def chonk(s):
    def f(inf, p):
        k = inf['kind']
        if k in ('body', 'tail'): return Vector((p.x * (1 + s), 0.38 + (p.y - 0.38) * (1 + s * 0.3), p.z))
        if k == 'leg': return Vector((p.x * (1 + s * 0.8), p.y, p.z))
    return f
def tall(s):
    def f(inf, p):
        k = inf['kind']
        if k == 'leg': return Vector((p.x, p.y * (1 + s), p.z))
        return Vector((p.x, p.y + s * LEGH * 0.55, p.z))
    return f
def curl(inf, p):
    if inf['kind'] != 'tail': return None
    s = max(0.0, min(1.0, (p.z - TAIL0[2]) / 0.2)); th = -1.6 * s ** 1.4; pv = Vector(TAIL0); d = p - pv; ca, sa = math.cos(th), math.sin(th)
    return pv + Vector((d.x, d.y * ca - d.z * sa, d.y * sa + d.z * ca))
add_keys(body, INFO, [('SnoutLong', snout_long), ('SnoutShort', snout_short), ('EarDrop', ear_drop), ('Chonk', chonk(0.2)), ('Slim', chonk(-0.14)), ('Tall', tall(0.22)), ('Short', tall(-0.22)), ('Curl', curl)])
# Fluff: push the surface out along its normal (more on the tail, chest ruff and cheeks)
fluff = body.shape_key_add(name='Fluff', from_mix=False); fluff.value = 0.0
for i, v in enumerate(me.vertices):
    inf = INFO[i]; amt = 0.022 if inf['kind'] in ('body', 'head') else 0.034 if inf['kind'] == 'tail' else 0.014 if inf['kind'] == 'leg' else 0.0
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

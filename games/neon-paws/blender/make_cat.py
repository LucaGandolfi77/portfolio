"""Builds the cat (Pip): one skinned low-poly mesh with a tabby pattern in vertex colours, a 22-bone rig and 14 animations, and
exports models/pip.glb. Game coordinates (x right, y up, z towards the camera); the cat looks towards -z.
Animations are in place (the game moves the root) at 30 fps. Names: idle idle_look walk trot jump_up jump_down land meow scratch sit
sleep rub knock squeeze."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
YS = 0.84                                                              # a squat, chibi cat: every height is multiplied by this
_G = G
def G(x, y, z): return _G(x, y * YS, z)

reset()
V = Vector
FUR = mat('CatFur', '#ffffff', 0.85)           # white base: the colours are baked into the vertices (COLOR_0)
EYE, PUPIL = mat('CatEye', '#d9ff6a', 0.2, emit='#9bd13a'), mat('CatPupil', '#111111', 0.3)

# ------------------------------------------------------------------ colours (cozy: butter-ginger fur, cream belly, soft stripes, rosy cheeks)
GINGER, DARK, CREAM, PINK, NOSE = '#f7b866', '#e39440', '#fff1d6', '#ffaec0', '#e97c8e'
EYEC, EYEHI, BLUSH = '#2a1a22', '#ffffff', '#ff9fb4'
def col(h): return vc(h)
def stripe(p, freq, thick=0.55): return math.sin(p.z * freq) > thick       # game z along the body

# ------------------------------------------------------------------ skeleton (game coordinates: head, tail, parent)
S = 0.09
BONES = {
    'root': ((0, 0, 0), (0, 0.1, 0), None),
    'hips': ((0, 0.34, 0.2), (0, 0.36, 0.08), 'root'),
    'spine1': ((0, 0.36, 0.08), (0, 0.38, -0.08), 'hips'),
    'spine2': ((0, 0.38, -0.08), (0, 0.4, -0.24), 'spine1'),
    'neck': ((0, 0.42, -0.26), (0, 0.5, -0.34), 'spine2'),
    'head': ((0, 0.5, -0.34), (0, 0.57, -0.47), 'neck'),
    'tail1': ((0, 0.37, 0.28), (0, 0.4, 0.4), 'hips'),
    'tail2': ((0, 0.4, 0.4), (0, 0.47, 0.5), 'tail1'),
    'tail3': ((0, 0.47, 0.5), (0, 0.57, 0.55), 'tail2'),
    'tail4': ((0, 0.57, 0.55), (0, 0.67, 0.55), 'tail3'),
}
for side, sx in (('L', -1), ('R', 1)):
    BONES[f'fl_upper_{side}'] = ((sx * S, 0.36, -0.22), (sx * S, 0.2, -0.22), 'spine2')
    BONES[f'fl_lower_{side}'] = ((sx * S, 0.2, -0.22), (sx * S, 0.06, -0.23), f'fl_upper_{side}')
    BONES[f'fl_paw_{side}'] = ((sx * S, 0.06, -0.23), (sx * S, 0.0, -0.31), f'fl_lower_{side}')
    BONES[f'hl_upper_{side}'] = ((sx * S, 0.34, 0.2), (sx * (S + 0.015), 0.18, 0.25), 'hips')
    BONES[f'hl_lower_{side}'] = ((sx * (S + 0.015), 0.18, 0.25), (sx * S, 0.06, 0.2), f'hl_upper_{side}')
    BONES[f'hl_paw_{side}'] = ((sx * S, 0.06, 0.2), (sx * S, 0.0, 0.12), f'hl_lower_{side}')

# ------------------------------------------------------------------ armature first (the skin weights are computed from it)
arm_data = bpy.data.armatures.new('PipRig'); rig = bpy.data.objects.new('Pip', arm_data)
bpy.context.scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')
eb = {}
for name, (h, t, parent) in BONES.items():
    b = arm_data.edit_bones.new(name); b.head = V(G(*h)); b.tail = V(G(*t))
    if (b.tail - b.head).length < 0.01: b.tail = b.head + V((0, 0, 0.05))
    eb[name] = b
for name, (h, t, parent) in BONES.items():
    if parent: eb[name].parent = eb[parent]
bpy.ops.object.mode_set(mode='OBJECT')
GROUPS = list(BONES.keys())

# ------------------------------------------------------------------ the body: ONE continuous skin. Metaballs melt every part (body, neck, head, cheeks,
# ears, legs, tail) into a single smooth surface, so nothing looks like separate glued segments. Sizes are semi-axes in game metres.
mb = bpy.data.metaballs.new('PipMeta'); mb.resolution = 0.0115; mb.render_resolution = 0.0115; mb.threshold = 0.6
K = 0.57                                                              # a ball of field radius r has a surface radius of about 0.57 r
def ell(c, semi, rot_z=0.0, rot_x=0.0, stiff=2.0, rot_y=0.0):
    """Ellipsoid. c = game centre, semi = (across x, up y, along z)."""
    e = mb.elements.new(type='ELLIPSOID'); e.co = V(G(*c)); e.stiffness = stiff
    r = max(semi) / K; e.radius = r
    e.size_x, e.size_y, e.size_z = semi[0] / max(semi), semi[2] / max(semi), semi[1] / max(semi)   # blender axes: x across, y along, z up
    q = Euler((rot_x, rot_y, rot_z), 'XYZ').to_quaternion(); e.rotation = q
    return e
def cap(p0, p1, rad, stiff=2.0):
    """Capsule between two game points; rad = surface radius."""
    a, b = V(G(*p0)), V(G(*p1)); d = b - a; e = mb.elements.new(type='CAPSULE')
    e.co = (a + b) / 2; e.radius = rad / K; e.stiffness = stiff; e.size_x = d.length / 2; e.size_y = 1; e.size_z = 1
    e.rotation = V((1, 0, 0)).rotation_difference(d.normalized()); return e
from mathutils import Euler
# torso: chest, belly, hips, a little chest tuft
ell((0, 0.40, -0.16), (0.145, 0.15, 0.15)); ell((0, 0.385, 0.07), (0.16, 0.165, 0.17)); ell((0, 0.37, 0.22), (0.14, 0.145, 0.13))
ell((0, 0.35, -0.29), (0.075, 0.075, 0.055))
cap((0, 0.43, -0.25), (0, 0.5, -0.33), 0.058)                                                  # neck
# head: big and round, soft cheeks, muzzle, round ears
ell((0, 0.58, -0.43), (0.165, 0.135, 0.135), stiff=3.0)
for sx in (-1, 1):
    ell((sx * 0.125, 0.53, -0.42), (0.058, 0.055, 0.058)); ell((sx * 0.1, 0.705, -0.4), (0.058, 0.085, 0.03), rot_y=sx * 0.42, stiff=3.0)
ell((0, 0.525, -0.5), (0.055, 0.04, 0.045), stiff=3.0)
# legs: tapered capsules and soft round mitten paws
S2 = 0.09
for sx in (-1, 1):
    cap((sx * S2, 0.36, -0.22), (sx * S2, 0.09, -0.235), 0.058); ell((sx * S2, 0.04, -0.25), (0.058, 0.045, 0.068))
    ell((sx * (S2 + 0.012), 0.28, 0.23), (0.085, 0.1, 0.1)); cap((sx * (S2 + 0.012), 0.24, 0.24), (sx * S2, 0.09, 0.2), 0.05); ell((sx * S2, 0.04, 0.16), (0.058, 0.045, 0.07))
# tail: a plump fluffy plume
for a_, b_, r_ in (((0, 0.37, 0.28), (0, 0.4, 0.4), 0.046), ((0, 0.4, 0.4), (0, 0.47, 0.5), 0.054), ((0, 0.47, 0.5), (0, 0.57, 0.55), 0.062), ((0, 0.57, 0.55), (0, 0.67, 0.55), 0.06)):
    cap(a_, b_, r_, stiff=2.0)
ell((0, 0.7, 0.55), (0.05, 0.075, 0.05))
meta_obj = bpy.data.objects.new('PipMeta', mb); bpy.context.scene.collection.objects.link(meta_obj)
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = meta_obj; meta_obj.select_set(True)
bpy.ops.object.convert(target='MESH')
mesh_obj = bpy.context.view_layer.objects.active; mesh_obj.name = 'Pip_Body'; mesh_obj.data.name = 'Pip_Body'
bm = bmesh.new(); bm.from_mesh(mesh_obj.data)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
for _ in range(2): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)   # kill the marching-cubes ripple
bm.to_mesh(mesh_obj.data); bm.free()
print('body tris before decimate', sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons))
bpy.ops.object.select_all(action='DESELECT'); bpy.context.view_layer.objects.active = mesh_obj; mesh_obj.select_set(True)
dm = mesh_obj.modifiers.new('Dec', 'DECIMATE'); dm.decimate_type = 'COLLAPSE'; dm.ratio = float(opt('--ratio', '0.2')); dm.use_collapse_triangulate = True
bpy.ops.object.modifier_apply(modifier='Dec')
bm = bmesh.new(); bm.from_mesh(mesh_obj.data)
for _ in range(3): bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.35, use_axis_x=True, use_axis_y=True, use_axis_z=True)
bm.to_mesh(mesh_obj.data); bm.free()
for p in mesh_obj.data.polygons: p.use_smooth = True
print('body tris', sum(len(p.vertices) - 2 for p in mesh_obj.data.polygons))

# fur-colour MASKS in COLOR_0 (r = tabby stripes, g = cream / white markings, b = spare): the game mixes the player's colours with them in a small shader
def sstep(a, b, x):
    if a == b: return 0.0
    t = max(0.0, min(1.0, (x - a) / (b - a))); return t * t * (3 - 2 * t)
def masks(p):
    belly = sstep(0.315, 0.255, p.y) * sstep(0.34, 0.25, abs(p.x) * 1.4 + 0.0) if -0.3 < p.z < 0.34 else 0.0
    chest = sstep(-0.2, -0.31, p.z) * sstep(0.46, 0.4, p.y) * sstep(0.27, 0.33, p.y) * sstep(0.1, 0.06, abs(p.x))
    muzzle = sstep(-0.47, -0.51, p.z) * sstep(0.60, 0.55, p.y) * sstep(0.09, 0.05, abs(p.x))
    cheek = sstep(0.095, 0.12, abs(p.x)) * sstep(0.585, 0.54, p.y) * sstep(-0.34, -0.40, p.z) * sstep(-0.54, -0.48, p.z)
    paws = sstep(0.16, 0.135, p.y + 0.008 * math.sin(p.x * 90 + p.z * 70)) if p.z < 0 else sstep(0.105, 0.08, p.y + 0.008 * math.sin(p.x * 90 + p.z * 70))      # long socks in front, short ones behind
    blaze = sstep(-0.47, -0.51, p.z) * sstep(0.034, 0.016, abs(p.x) + 0.25 * max(0, p.y - 0.6)) * sstep(0.7, 0.66, p.y)
    tip = sstep(0.63, 0.65, p.y + 0.012 * math.sin(p.x * 80 + p.z * 60)) if p.z > 0.45 else 0.0
    cream = max(belly, chest, muzzle, cheek, paws, tip, blaze)
    s = 0.0
    if -0.3 < p.z < 0.3 and p.y > 0.3: s = max(s, sstep(0.15, 0.55, math.sin(p.z * 44.0)) * sstep(0.33, 0.4, p.y))
    if p.y < 0.3 and abs(p.x) > 0.04 and p.y > 0.1: s = max(s, sstep(0.3, 0.7, math.sin(p.y * 70.0)))
    if p.z > 0.3: s = max(s, sstep(0.2, 0.55, math.sin(p.y * 60.0 + p.z * 40.0)))
    if p.z < -0.38 and p.y > 0.6 and abs(p.x) < 0.025: s = max(s, 1.0)                  # the tabby "M"
    if p.z < -0.34 and p.y > 0.62: s = max(s, 0.5 * sstep(0.11, 0.05, abs(p.x)) * sstep(0.7, 0.64, p.y) * sstep(0.5, 0.62, math.sin(p.x * 110.0 + 1.0)))
    s *= (1 - cream)
    return s, cream
bm = bmesh.new(); bm.from_mesh(mesh_obj.data)
cl = color_layer(bm); bm.verts.ensure_lookup_table(); OCC = occlusion(bm, 0.2)
for f in bm.faces:
    for l in f.loops:
        s, c = masks(V((l.vert.co.x, l.vert.co.z / YS, -l.vert.co.y)))
        l[cl] = (s, c, OCC[l.vert.index], 1.0)                                                       # b = how hidden the skin is (contact shadows)
bm.to_mesh(mesh_obj.data); bm.free()
mesh_obj.data.color_attributes.active_color = mesh_obj.data.color_attributes['Col']
mesh_obj.data.color_attributes.render_color_index = 0
mesh_obj.data.materials.clear(); mesh_obj.data.materials.append(FUR)
set_extras(mesh_obj, {'role': 'cat'})
mesh_obj.location = (0, 0, 0); mesh_obj.rotation_euler = (0, 0, 0); mesh_obj.scale = (1, 1, 1)

# skin weights: automatic heat weights from the rig give smooth blends across the joints
bpy.ops.object.select_all(action='DESELECT'); mesh_obj.select_set(True); rig.select_set(True); bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
mesh_obj = [o for o in bpy.context.scene.objects if o.name == 'Pip_Body'][0]

# ------------------------------------------------------------------ shape keys: Slim, Chonk (body shape) and Fluff (fur length). The game blends them live.
def to_game(co): return V((co.x, co.z / YS, -co.y))
def from_game(p): return V((p.x, -p.z, p.y * YS))
def noise(p): return 0.86 + 0.14 * math.sin(p.x * 37 + p.y * 51 + p.z * 29) * math.sin(p.x * 23 - p.y * 41 + p.z * 47)
def body_w(p): return sstep(-0.36, -0.25, p.z) * sstep(0.40, 0.30, p.z)
def leg_w(p): return sstep(0.31, 0.2, p.y)
def shape(p, nrm, kind):
    d = V((0, 0, 0))
    if kind in ('Chonk', 'Slim'):
        k = 0.34 if kind == 'Chonk' else -0.2
        bw = body_w(p) * (1 - leg_w(p) * 0.6)
        r = V((p.x, p.y - 0.385, 0)); r.y *= 1.25 if (p.y < 0.385 and kind == 'Chonk') else 1.0
        d += V((r.x, r.y, 0)) * k * bw
        if kind == 'Chonk': d.y -= 0.03 * bw * sstep(0.385, 0.3, p.y)                    # a heavy belly hangs a little
        lw = leg_w(p) * (1 - body_w(p) * 0.5)
        z0 = -0.23 if p.z < 0 else 0.22
        d += V((p.x - math.copysign(0.098, p.x), 0, p.z - z0)) * (k * 0.8) * lw
        jowl = sstep(0.585, 0.5, p.y) * sstep(0.07, 0.12, abs(p.x)) * sstep(-0.34, -0.4, p.z) * sstep(-0.52, -0.46, p.z)
        d += V((math.copysign(1.0, p.x), 0, 0)) * (0.022 if kind == 'Chonk' else -0.012) * jowl
    else:
        amt = 0.026 * body_w(p)
        amt = max(amt, 0.052 * sstep(0.28, 0.4, p.z) * sstep(0.28, 0.36, p.y))                                 # plume tail
        amt = max(amt, 0.045 * sstep(-0.2, -0.3, p.z) * sstep(0.52, 0.36, p.y) * sstep(0.27, 0.33, p.y))     # chest ruff
        amt = max(amt, 0.03 * sstep(-0.24, -0.3, p.z) * sstep(0.34, 0.42, p.y) * sstep(0.56, 0.5, p.y))      # neck mane
        amt = max(amt, 0.034 * sstep(0.095, 0.125, abs(p.x)) * sstep(-0.34, -0.4, p.z) * sstep(-0.52, -0.46, p.z) * sstep(0.6, 0.55, p.y))   # cheek tufts
        amt = max(amt, 0.03 * sstep(0.08, 0.2, p.z) * leg_w(p), 0.018 * leg_w(p))                              # britches and feathered legs
        amt *= noise(p)
        d += nrm * amt
    return d
me = mesh_obj.data; me.update()
mesh_obj.shape_key_add(name='Basis', from_mix=False)
for kind in ('Slim', 'Chonk', 'Fluff'):
    sk = mesh_obj.shape_key_add(name=kind, from_mix=False)
    for i, v in enumerate(me.vertices):
        p = to_game(v.co); n = V((v.normal.x, v.normal.z, -v.normal.y))
        sk.data[i].co = from_game(p + shape(p, n, kind))
    sk.value = 0.0

# ------------------------------------------------------------------ the face: eyes, nose, blush, inner ears and whiskers on the head bone (a second skinned mesh)
fb = bmesh.new(); fdl = fb.verts.layers.deform.verify(); fcl = color_layer(fb); HEADI = GROUPS.index('head')
def fblob(c, semi, color, rot_y=0.0, seg=(12, 8), rot_x=0.0):
    res = bmesh.ops.create_uvsphere(fb, u_segments=seg[0], v_segments=seg[1], radius=1.0)
    q = Euler((rot_x, rot_y, 0), 'XYZ').to_matrix()
    for v in res['verts']:
        v.co = q @ V((v.co.x * semi[0], v.co.y * semi[2], v.co.z * semi[1])) + V(G(*c)); v[fdl][HEADI] = 1.0
        for f in v.link_faces:
            for l in f.loops:
                if l.vert == v: l[fcl] = vc(color)
def fwhisker(p0, p1, color='#fff6e8'):
    a, b = V(G(*p0)), V(G(*p1)); d = b - a
    res = bmesh.ops.create_cone(fb, cap_ends=True, segments=5, radius1=0.0032, radius2=0.0012, depth=d.length)
    q = d.to_track_quat('Z', 'Y')
    for v in res['verts']:
        v.co = q @ v.co + (a + b) / 2; v[fdl][HEADI] = 1.0
        for f in v.link_faces:
            for l in f.loops:
                if l.vert == v: l[fcl] = vc(color)
from mathutils.bvhtree import BVHTree
_bm = bmesh.new(); _bm.from_mesh(mesh_obj.data); BVH = BVHTree.FromBMesh(_bm)
def surf(x, y):
    """Game z of the head's front surface at (x, y): the face parts are placed on the real skin, whatever the metaballs did."""
    hit = BVH.ray_cast(V(G(x, y, -0.95)), V((0, -1, 0)))
    return (-hit[0].y) if hit[0] is not None else -0.55
for sx in (-1, 1):
    ex, ey = sx * 0.072, 0.6; ez = surf(ex, ey)
    ez -= 0.003
    fblob((ex, ey, ez), (0.036, 0.043, 0.016), '#2a1a22', seg=(16, 10)); fblob((ex, ey - 0.001, ez - 0.0035), (0.0315, 0.0375, 0.0155), '#3fae96', seg=(14, 10)); fblob((ex, ey + 0.001, ez - 0.0075), (0.0185, 0.0285, 0.0135), '#16121c', seg=(12, 8))                                            # big dark glossy eyes
    fblob((ex - sx * 0.011, ey + 0.015, ez - 0.0195), (0.0125, 0.015, 0.005), '#ffffff', seg=(8, 6))               # big highlight
    fblob((ex + sx * 0.012, ey - 0.014, ez - 0.0195), (0.0065, 0.0075, 0.004), '#ffffff', seg=(6, 4))              # small highlight
    cx, cy = sx * 0.108, 0.545
    fblob((cx, cy, surf(cx, cy) + 0.0005), (0.03, 0.017, 0.008), '#ff9fb4', rot_y=sx * 0.5, seg=(10, 6))            # rosy cheeks
    ear_x, ear_y = sx * 0.098, 0.705
    fblob((ear_x, ear_y, -0.425), (0.028, 0.046, 0.012), '#ffaec0', rot_y=sx * 0.42, seg=(8, 6))   # inner ears
    for i, (dy, dz) in enumerate(((0.012, -0.015), (0.0, 0.0), (-0.012, 0.02))):
        wz = surf(sx * 0.07, 0.525)
        fwhisker((sx * 0.07, 0.527 + dy, wz + 0.005), (sx * 0.18, 0.535 + dy * 2.4, wz + 0.04 + dz))
fblob((0, 0.553, surf(0, 0.553) - 0.002), (0.019, 0.013, 0.012), '#e97c8e', seg=(8, 6))                           # tiny pink nose
_bm.free()
bmesh.ops.recalc_face_normals(fb, faces=fb.faces)
face_obj = make('Pip_Face', fb, mat('CatFace', '#ffffff', 0.35), (0, 0, 0), extras={'role': 'catface'}, smooth=True)
for g in GROUPS: face_obj.vertex_groups.new(name=g)
fmod = face_obj.modifiers.new('Armature', 'ARMATURE'); fmod.object = rig; face_obj.parent = rig; face_obj.location = (0, 0, 0)
# collar: its own skinned mesh (weighted to the neck) so the game can tint its material; hidden until a collar is equipped
COLLAR = mat('CatCollar', '#ffffff', 0.45)
cb = bmesh.new(); cdl = cb.verts.layers.deform.verify(); ccl = color_layer(cb)
ca, cbb = V(G(0, 0.452, -0.292)), V(G(0, 0.488, -0.322)); cd = cbb - ca
cres = bmesh.ops.create_cone(cb, cap_ends=True, segments=14, radius1=0.098, radius2=0.096, depth=cd.length)
cq = cd.to_track_quat('Z', 'Y')
for v in cres['verts']: v.co = cq @ v.co + (ca + cbb) / 2; v[cdl][GROUPS.index('neck')] = 1.0
for f in cb.faces:
    for l in f.loops: l[ccl] = (1.0, 1.0, 1.0, 1.0)
bmesh.ops.recalc_face_normals(cb, faces=cb.faces)
collar_obj = make('Collar', cb, COLLAR, (0, 0, 0), extras={'role': 'collar'}, smooth=True)
for g in GROUPS: collar_obj.vertex_groups.new(name=g)
cmod = collar_obj.modifiers.new('Armature', 'ARMATURE'); cmod.object = rig; collar_obj.parent = rig; collar_obj.location = (0, 0, 0)
# ------------------------------------------------------------------ animation helpers
bpy.context.view_layer.objects.active = rig
bpy.ops.object.mode_set(mode='POSE')
PB = rig.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
REST = {n: arm_data.bones[n].matrix_local.to_3x3() for n in BONES}
def pose(name, rx=0.0, ry=0.0, rz=0.0, move=None):
    """Rotates a bone by (rx, ry, rz) radians about the WORLD axes of the rig at rest (x right, y forward, z up in Blender space), optionally
    translating it by `move` (blender world axes). In game terms: +rx swings a hanging leg forward and lifts a pitch up; rz turns left."""
    M = REST[name]; R = Euler((rx, ry, rz), 'XYZ').to_matrix()
    PB[name].rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
    if move is not None: PB[name].location = M.inverted() @ V(move)
from mathutils import Euler
TAU = 2 * math.pi
CLIPS = {}
def clip(name, frames, loop=True):
    def deco(fn): CLIPS[name] = (frames, loop, fn); return fn
    return deco
LEGS = [('fl', 'L'), ('fl', 'R'), ('hl', 'L'), ('hl', 'R')]
def leg(kind, side, swing, bend, paw=0.0):
    pose(f'{kind}_upper_{side}', rx=swing)
    pose(f'{kind}_lower_{side}', rx=-bend if kind == 'fl' else bend)
    pose(f'{kind}_paw_{side}', rx=paw)
def tail(t, amp=0.35, speed=1.0, curl=0.0, base=0.0):
    for i in range(1, 5): pose(f'tail{i}', rz=amp * math.sin(TAU * speed * t - i * 0.7) * (0.5 + i * 0.25), rx=base + curl * (i - 1) * 0.12)
def spine(pitch=0.0, wave=0.0, t=0.0, yaw=0.0):
    pose('spine1', rx=pitch * 0.4 + wave * math.sin(TAU * t), rz=yaw * 0.3)
    pose('spine2', rx=pitch * 0.4 - wave * math.sin(TAU * t), rz=yaw * 0.4)
def gait(t, stride, lift, bounce, spd):
    for kind, side in LEGS:
        diag = 0.0 if (kind == 'fl') == (side == 'L') else 0.5
        ph = (t + diag) % 1.0
        sw = stride * math.sin(TAU * ph); bend = lift * max(0.0, math.cos(TAU * ph)) ** 1.5
        leg(kind, side, sw, bend, paw=-0.3 * sw)
    spine(wave=0.05 * spd, t=t); tail(t, 0.3, 1.0, 0.0, 0.2)
    pose('root', move=(0, 0, bounce * abs(math.sin(TAU * t * 2))))
    pose('head', rx=-0.1 * stride, rz=0.05 * math.sin(TAU * t))
    pose('neck', rx=0.05)

@clip('idle', 60)
def _(t):
    pose('root', move=(0, 0, 0.004 * math.sin(TAU * t)))
    for kind, side in LEGS: leg(kind, side, 0.0, 0.0)
    pose('spine2', rx=0.02 * math.sin(TAU * t)); pose('head', rx=0.04 * math.sin(TAU * t + 0.5)); tail(t, 0.25, 1.0)
@clip('idle_look', 90, False)
def _(t):
    for kind, side in LEGS: leg(kind, side, 0.0, 0.0)
    s = math.sin(math.pi * t) ** 2
    pose('neck', rz=0.5 * math.sin(TAU * t) * s); pose('head', rz=0.6 * math.sin(TAU * t) * s, rx=0.1 * s)
    tail(t, 0.4, 2.0)
@clip('walk', 30)
def _(t): gait(t, 0.5, 0.65, 0.008, 1.0)
@clip('trot', 20)
def _(t): gait(t, 0.75, 0.9, 0.02, 1.6)
@clip('jump_up', 20, False)
def _(t):
    k = min(1.0, t / 0.35); e = max(0.0, (t - 0.35) / 0.65)                  # crouch, then explode upwards
    crouch = math.sin(math.pi * 0.5 * min(1, t / 0.35)) * (1 - e)
    for kind, side in LEGS:
        if kind == 'hl': leg(kind, side, 0.5 * crouch - 0.9 * e, 0.9 * crouch, paw=0.4 * e)
        else: leg(kind, side, -0.3 * crouch + 0.9 * e, 0.4 * crouch)
    pose('root', move=(0, 0, -0.08 * crouch + 0.1 * e)); spine(pitch=0.4 * e - 0.1 * crouch); pose('head', rx=0.2 * e); tail(t, 0.2, 0.5, 0.3)
@clip('jump_down', 16)
def _(t):
    for kind, side in LEGS:
        if kind == 'fl': leg(kind, side, 0.9 + 0.05 * math.sin(TAU * t), 0.15)
        else: leg(kind, side, -0.7, 0.3, paw=0.3)
    spine(pitch=-0.2); pose('head', rx=-0.1); tail(t, 0.15, 1.0, 0.0, 0.4)
@clip('land', 14, False)
def _(t):
    d = math.sin(math.pi * min(1, t * 1.1)) * (1 - t * 0.2)
    for kind, side in LEGS: leg(kind, side, -0.2 * d if kind == 'fl' else 0.4 * d, 0.7 * d)
    pose('root', move=(0, 0, -0.07 * d)); spine(pitch=-0.15 * d); tail(t, 0.3, 1.0)
@clip('meow', 48, False)
def _(t):
    for kind, side in LEGS: leg(kind, side, 0.0, 0.0)
    a = math.sin(math.pi * t) ** 0.7
    pose('neck', rx=0.5 * a); pose('head', rx=0.45 * a + 0.12 * math.sin(TAU * 5 * t) * a)
    spine(pitch=0.1 * a); tail(t, 0.45, 2.0)
@clip('scratch', 30)
def _(t):
    pose('root', move=(0, 0, 0.0)); spine(pitch=0.35)
    for kind, side in LEGS:
        if kind == 'hl': leg(kind, side, 0.15, 0.3)
        else:
            ph = t + (0.0 if side == 'L' else 0.5)
            leg(kind, side, 1.2 + 0.4 * math.sin(TAU * ph), 0.4 + 0.3 * max(0, math.sin(TAU * ph + 1.5)))
    pose('head', rx=0.2); tail(t, 0.3, 1.0)
@clip('sit', 40, False)
def _(t):
    k = math.sin(math.pi * 0.5 * min(1, t * 1.4))
    pose('root', move=(0, 0, -0.12 * k)); pose('hips', rx=-0.9 * k); pose('spine1', rx=0.7 * k); pose('spine2', rx=0.2 * k); pose('neck', rx=0.1 * k)
    for side in 'LR':
        leg('hl', side, 1.5 * k, 2.3 * k, paw=-0.4 * k); leg('fl', side, -0.15 * k, 0.0)
    tail(t, 0.15, 1.0, 0.6, 0.0)
@clip('sleep', 90)
def _(t):
    br = 0.012 * math.sin(TAU * t)
    pose('root', move=(0, 0, -0.14 + br))
    for kind, side in LEGS: leg(kind, side, 0.5 if kind == 'fl' else -0.6, 1.2)
    pose('spine1', rz=0.25); pose('spine2', rz=0.5); pose('neck', rz=0.7, rx=0.35); pose('head', rz=0.35, rx=0.4)
    for i in range(1, 5): pose(f'tail{i}', rz=0.7)
@clip('rub', 40)
def _(t):
    s = math.sin(TAU * t)
    pose('root', move=(0.04 * s, 0, 0)); pose('spine1', rz=0.25 * s); pose('spine2', rz=0.3 * s); pose('neck', rz=-0.3 * s); pose('head', rz=-0.3 * s, rx=-0.15)
    for kind, side in LEGS: leg(kind, side, 0.0, 0.0)
    tail(t, 0.15, 1.0, 0.0, 0.7)
@clip('knock', 24, False)
def _(t):
    for kind, side in LEGS: leg(kind, side, 0.0, 0.0)
    a = math.sin(math.pi * t)
    pose('fl_upper_R', rx=0.9 * a, rz=-0.5 * a * (1 if t > 0.4 else 0.3)); pose('fl_lower_R', rx=-0.5 * a)
    spine(pitch=0.1 * a); pose('head', rx=-0.15 * a); tail(t, 0.3, 2.0)
@clip('squeeze', 30)
def _(t):
    pose('root', move=(0, 0, -0.1)); spine(pitch=-0.1)
    for kind, side in LEGS:
        diag = 0.0 if (kind == 'fl') == (side == 'L') else 0.5
        ph = (t + diag) % 1.0
        leg(kind, side, 0.35 * math.sin(TAU * ph) + (0.4 if kind == 'fl' else -0.4), 1.0 + 0.2 * math.cos(TAU * ph))
    pose('neck', rx=-0.2); pose('head', rx=-0.1); tail(t, 0.15, 1.0, 0.0, -0.15)

for name, (frames, loop, fn) in CLIPS.items():
    act = bpy.data.actions.new(name)
    if rig.animation_data is None: rig.animation_data_create()
    rig.animation_data.action = act
    for f in range(frames + (1 if loop else 0)):
        t = (f % frames) / frames if loop else (f / max(1, frames - 1))
        for pb in PB: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
        fn(t)
        for pb in PB:
            pb.keyframe_insert('rotation_quaternion', frame=f + 1)
            if pb.name in ('root',): pb.keyframe_insert('location', frame=f + 1)
    act.use_fake_user = True
    if loop: act['loop'] = True
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data.action = bpy.data.actions['idle']
for pb in PB: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
rig['role'] = 'cat'; rig['clips'] = ','.join(CLIPS.keys())

# ------------------------------------------------------------------ export
out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'pip.glb'))
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
    export_skins=True, export_def_bones=False, export_morph=True, export_morph_normal=False, export_morph_tangent=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print('exported', out, os.path.getsize(out), 'bytes,', tri_count(), 'triangles,', len(CLIPS), 'clips')

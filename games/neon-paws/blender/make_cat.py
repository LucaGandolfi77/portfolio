"""Builds the cat (Pip): one skinned low-poly mesh with a tabby pattern in vertex colours, a 22-bone rig and 14 animations, and
exports models/pip.glb. Game coordinates (x right, y up, z towards the camera); the cat looks towards -z.
Animations are in place (the game moves the root) at 30 fps. Names: idle idle_look walk trot jump_up jump_down land meow scratch sit
sleep rub knock squeeze."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
V = Vector
FUR = mat('CatFur', '#ffffff', 0.85)           # white base: the colours are baked into the vertices (COLOR_0)
EYE, PUPIL = mat('CatEye', '#d9ff6a', 0.2, emit='#9bd13a'), mat('CatPupil', '#111111', 0.3)

# ------------------------------------------------------------------ colours
GINGER, DARK, CREAM, PINK, NOSE = '#f2a352', '#b9651f', '#f7dcae', '#ff9fb0', '#6b2a2a'
def col(h): return hexrgb(h)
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

# ------------------------------------------------------------------ mesh: one bmesh, every vertex belongs to one bone
bm = bmesh.new()
dl = bm.verts.layers.deform.verify()
cl = color_layer(bm)
GROUPS = list(BONES.keys())
def finish(geo_verts, bone, colorfn):
    idx = GROUPS.index(bone)
    for v in geo_verts: v[dl][idx] = 1.0
    for f in bm.faces:
        for l in f.loops:
            if l.vert in geo_verts:
                c = colorfn(gcoord(l.vert.co))
                l[cl] = c
def gcoord(co):                                                      # blender -> game coordinates
    return V((co.x, co.z, -co.y))
def new_geo(fn):
    before = set(bm.verts); fn(); return [v for v in bm.verts if v not in before]

def blob(center, radii, bone, colorfn, seg=(12, 8), rot=None):
    def go():
        res = bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
        vs = res['verts']
        for v in vs:
            v.co = V((v.co.x * radii[0], v.co.y * radii[2], v.co.z * radii[1]))
            if rot is not None: v.co = rot @ v.co
            v.co = v.co + V(G(*center))
    vs = new_geo(go); finish(vs, bone, colorfn)

def limb(p0, p1, r0, r1, bone, colorfn, seg=8):
    a, b = V(G(*p0)), V(G(*p1)); d = b - a
    def go():
        res = bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=d.length)
        q = d.to_track_quat('Z', 'Y')
        for v in res['verts']: v.co = q @ v.co + (a + b) / 2
    vs = new_geo(go); finish(vs, bone, colorfn)

def coat(p, belly_below=0.2):                                       # ginger back, cream belly / chest, dark tabby stripes
    if p.y < belly_below: return col(CREAM)
    if stripe(p, 55, 0.6) and p.y > 0.3: return col(DARK)
    return col(GINGER)
def head_c(p):
    if p.z < -0.5 and p.y < 0.58 and abs(p.x) < 0.05: return col(CREAM)
    if abs(p.x) < 0.012 and p.y > 0.57: return col(DARK)
    return col(GINGER)
def leg_c(p): return col(CREAM) if p.y < 0.05 else (col(DARK) if math.sin(p.y * 90) > 0.65 else col(GINGER))
def tail_c(p): return col(DARK) if math.sin(p.y * 70 + p.z * 40) > 0.3 or p.y > 0.64 else col(GINGER)
flat = lambda h: (lambda p: col(h))

blob((0, 0.37, 0.09), (0.13, 0.13, 0.2), 'spine1', coat, (14, 9))                   # body
blob((0, 0.35, 0.22), (0.12, 0.12, 0.12), 'hips', coat)
blob((0, 0.39, -0.17), (0.125, 0.125, 0.14), 'spine2', coat)                        # chest
limb((0, 0.42, -0.26), (0, 0.5, -0.33), 0.07, 0.065, 'neck', coat)
blob((0, 0.55, -0.42), (0.115, 0.1, 0.1), 'head', head_c, (14, 9))                  # head
blob((0, 0.52, -0.5), (0.06, 0.04, 0.05), 'head', flat(CREAM), (10, 6))              # muzzle
blob((0, 0.535, -0.545), (0.016, 0.012, 0.012), 'head', flat(NOSE), (6, 4))
for sx in (-1, 1):                                                                   # eyes baked into the skinned head
    blob((sx * 0.05, 0.575, -0.487), (0.028, 0.026, 0.02), 'head', flat('#c8ff4a'), (8, 6))
    blob((sx * 0.054, 0.575, -0.505), (0.011, 0.02, 0.008), 'head', flat('#101010'), (6, 4))
for sx in (-1, 1):
    limb((sx * 0.07, 0.6, -0.4), (sx * 0.085, 0.69, -0.39), 0.045, 0.004, 'head', flat(GINGER), 6)    # ears
    limb((sx * 0.07, 0.6, -0.41), (sx * 0.08, 0.675, -0.405), 0.025, 0.003, 'head', flat(PINK), 6)
for side, sx in (('L', -1), ('R', 1)):
    limb((sx * S, 0.37, -0.22), (sx * S, 0.2, -0.22), 0.05, 0.04, f'fl_upper_{side}', leg_c)
    limb((sx * S, 0.2, -0.22), (sx * S, 0.06, -0.23), 0.04, 0.032, f'fl_lower_{side}', leg_c)
    blob((sx * S, 0.025, -0.255), (0.04, 0.03, 0.055), f'fl_paw_{side}', flat(CREAM), (8, 6))
    blob((sx * (S + 0.012), 0.28, 0.23), (0.07, 0.09, 0.085), f'hl_upper_{side}', coat, (8, 6))
    limb((sx * (S + 0.015), 0.22, 0.24), (sx * S, 0.06, 0.2), 0.04, 0.03, f'hl_lower_{side}', leg_c)
    blob((sx * S, 0.025, 0.16), (0.04, 0.03, 0.06), f'hl_paw_{side}', flat(CREAM), (8, 6))
for i, (a, b, r0, r1) in enumerate((((0, 0.37, 0.28), (0, 0.4, 0.4), 0.045, 0.042), ((0, 0.4, 0.4), (0, 0.47, 0.5), 0.042, 0.04),
                                    ((0, 0.47, 0.5), (0, 0.57, 0.55), 0.04, 0.038), ((0, 0.57, 0.55), (0, 0.68, 0.55), 0.038, 0.03)), 1):
    limb(a, b, r0, r1, f'tail{i}', tail_c, 7)
blob((0, 0.68, 0.55), (0.03, 0.03, 0.03), 'tail4', flat(DARK), (6, 4))
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
mesh_obj = make('Pip_Body', bm, FUR, (0, 0, 0), extras={'role': 'cat'}, smooth=True)

# eyes are separate (emissive), parented to the head bone after the rig exists
# ------------------------------------------------------------------ armature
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
for g in GROUPS: mesh_obj.vertex_groups.new(name=g)
# transfer the deform layer into vertex groups (bmesh.to_mesh already wrote it as vertex weights, groups were missing then)
mod = mesh_obj.modifiers.new('Armature', 'ARMATURE'); mod.object = rig
mesh_obj.parent = rig
mesh_obj.location = (0, 0, 0)

# collar: its own skinned mesh (weighted to the neck) so the game can tint its material; hidden until a collar is equipped
COLLAR = mat('CatCollar', '#ffffff', 0.45)
cb = bmesh.new(); cdl = cb.verts.layers.deform.verify(); ccl = color_layer(cb)
ca, cbb = V(G(0, 0.452, -0.292)), V(G(0, 0.488, -0.322)); cd = cbb - ca
cres = bmesh.ops.create_cone(cb, cap_ends=True, segments=14, radius1=0.084, radius2=0.082, depth=cd.length)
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
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=False,
    export_skins=True, export_def_bones=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print('exported', out, os.path.getsize(out), 'bytes,', tri_count(), 'triangles,', len(CLIPS), 'clips')

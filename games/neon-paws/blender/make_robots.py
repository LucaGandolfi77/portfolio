"""Builds the Tinkers: four skinned low-poly body variants (Barrel, Boxy, Slim, Elder) sharing ONE 14-bone armature and 7 animations,
and exports models/tinkers.glb. Colours are light greys/rust baked into the vertices so the game can tint each NPC with the material colour.
Game coordinates (x right, y up, z towards the camera); Tinkers look towards -z. Clips: idle wave talk walk sit play_instrument startled."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Euler

reset()
V = Vector
SKIN = mat('TinkerBody', '#ffffff', 0.7)
# ------------------------------------------------------------------ colours
BODY, RUST, DARK, EYE, CLOTH, BRASS = '#f3e7da', '#eaa77f', '#7d6a8a', '#8af0f4', '#f5a9a0', '#f6d27e'
PLATE, BLUSH, WHITE = '#6b5a80', '#ff9db0', '#ffffff'
col = vc
flat = lambda h: (lambda p: col(h))
def shade(h_bottom, h_top, y0=0.0, y1=1.6):
    cb, ct = col(h_bottom), col(h_top)
    def f(p):
        t = max(0.0, min(1.0, (p.y - y0) / (y1 - y0))); return tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(4))
    return f
def rusty(base, patch, freq=17.0):
    cb, cp = col(base), col(patch)
    return lambda p: cp if math.sin(p.x * freq + p.y * 9.0) * math.sin(p.z * freq - p.y * 5.0) > 0.55 else cb

# ------------------------------------------------------------------ skeleton (game coordinates: head, tail, parent)
BONES = {
    'root': ((0, 0, 0), (0, 0.1, 0), None),
    'hips': ((0, 0.8, 0), (0, 0.95, 0), 'root'),
    'spine': ((0, 0.95, 0), (0, 1.25, 0), 'hips'),
    'head': ((0, 1.25, 0), (0, 1.6, 0), 'spine'),
}
for side, sx in (('L', -1), ('R', 1)):
    BONES[f'arm_u_{side}'] = ((sx * 0.38, 1.2, 0), (sx * 0.42, 0.9, 0), 'spine')
    BONES[f'arm_l_{side}'] = ((sx * 0.42, 0.9, 0), (sx * 0.42, 0.62, 0), f'arm_u_{side}')
    BONES[f'leg_u_{side}'] = ((sx * 0.18, 0.8, 0), (sx * 0.18, 0.42, 0), 'hips')
    BONES[f'leg_l_{side}'] = ((sx * 0.18, 0.42, 0), (sx * 0.18, 0.08, 0), f'leg_u_{side}')
    BONES[f'foot_{side}'] = ((sx * 0.18, 0.08, 0), (sx * 0.18, 0.0, -0.18), f'leg_l_{side}')
GROUPS = list(BONES.keys())

def gcoord(co): return V((co.x, co.z, -co.y))

class MB:
    """One body variant: a single bmesh in which every vertex belongs to exactly one bone (rigid segments)."""
    def __init__(s, name):
        s.name = name; s.bm = bmesh.new(); s.dl = s.bm.verts.layers.deform.verify(); s.cl = color_layer(s.bm)
    def _new(s, fn):
        before = set(s.bm.verts); fn(); return [v for v in s.bm.verts if v not in before]
    def _fin(s, verts, bone, cf):
        idx = GROUPS.index(bone); vs = set(verts)
        for v in vs: v[s.dl][idx] = 1.0
        for f in s.bm.faces:
            for l in f.loops:
                if l.vert in vs: l[s.cl] = cf(gcoord(l.vert.co))
    def blob(s, c, r, bone, cf, seg=(12, 8)):
        def go():
            res = bmesh.ops.create_uvsphere(s.bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
            for v in res['verts']: v.co = V((v.co.x * r[0], v.co.y * r[2], v.co.z * r[1])) + V(G(*c))
        s._fin(s._new(go), bone, cf)
    def box(s, c, size, bone, cf, r=None):
        """A soft, rounded box (beveled and smooth shaded)."""
        def go():
            res = bmesh.ops.create_cube(s.bm, size=1.0)
            for v in res['verts']: v.co = V((v.co.x * size[0], v.co.y * size[2], v.co.z * size[1])) + V(G(*c))
            rr = min(size) * 0.38 if r is None else r
            edges = list({e for v in res['verts'] for e in v.link_edges})
            bmesh.ops.bevel(s.bm, geom=edges, offset=rr, segments=2 if min(size) > 0.3 else 1, profile=0.7, affect='EDGES')
        s._fin(s._new(go), bone, cf)
    def limb(s, p0, p1, r0, r1, bone, cf, seg=7):
        a, b = V(G(*p0)), V(G(*p1)); d = b - a
        def go():
            res = bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=d.length)
            q = d.to_track_quat('Z', 'Y')
            for v in res['verts']: v.co = q @ v.co + (a + b) / 2
        s._fin(s._new(go), bone, cf)
    def finish(s):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces); s.bm.verts.ensure_lookup_table(); s.bm.verts.index_update(); occ = occlusion(s.bm, 0.3, 28)
        for f in s.bm.faces:
            for l in f.loops: k = 1 - 0.62 * occ[l.vert.index]; c = l[s.cl]; l[s.cl] = (c[0] * k, c[1] * k * 0.96, c[2] * k, 1)          # contact shadows
        return make(s.name, s.bm, SKIN, (0, 0, 0), extras={'role': 'tinker', 'variant': s.name.split('_')[1].lower()}, smooth=True)

def limbs(m, arm_r=0.07, leg_r=0.09, arm_c=BODY, leg_c=RUST, hand=0.1, foot=(0.12, 0.07, 0.2), longer=0.0):
    arm_r *= 1.3; leg_r *= 1.25; hand *= 1.15      # chunky, friendly limbs
    for side, sx in (('L', -1), ('R', 1)):
        m.limb((sx * 0.38, 1.2, 0), (sx * 0.42, 0.9, 0), arm_r * 1.1, arm_r, f'arm_u_{side}', flat(arm_c))
        m.limb((sx * 0.42, 0.9, 0), (sx * 0.42, 0.65 - longer, 0), arm_r, arm_r * 0.9, f'arm_l_{side}', flat(arm_c))
        m.blob((sx * 0.42, 0.6 - longer, 0), (hand, hand, hand), f'arm_l_{side}', flat(DARK), (7, 5))
        m.limb((sx * 0.18, 0.8, 0), (sx * 0.18, 0.42, 0), leg_r * 1.1, leg_r, f'leg_u_{side}', flat(leg_c))
        m.limb((sx * 0.18, 0.42, 0), (sx * 0.18, 0.1, 0), leg_r, leg_r * 0.9, f'leg_l_{side}', flat(leg_c))
        m.box((sx * 0.18, 0.04, -0.04), foot, f'foot_{side}', flat(DARK))
def face(m, y=1.43, z=-0.19, w=0.2, bone='head', col_=EYE):
    """A dark face plate with two big glossy eyes and rosy cheeks (z = the front of the head)."""
    m.blob((0, y - 0.005, z + 0.012), (w * 0.9, 0.092, 0.035), bone, flat(PLATE), (12, 5))
    for sx in (-1, 1):
        m.blob((sx * w * 0.5, y + 0.012, z - 0.012), (0.05, 0.058, 0.026), bone, flat(col_), (8, 6))
        m.blob((sx * w * 0.5 - 0.016, y + 0.036, z - 0.028), (0.016, 0.018, 0.008), bone, flat(WHITE), (5, 3))
        m.blob((sx * w * 0.85, y - 0.058, z - 0.004), (0.036, 0.02, 0.014), bone, flat(BLUSH), (5, 3))

def patch(m, c, size, bone, colr):
    """A sewn-on patch with four stitches: Tinkers mend themselves."""
    m.box(c, (size, size, 0.014), bone, flat(colr), 0.005)
    for sx in (-1, 1):
        for sy in (-1, 1): m.box((c[0] + sx * size * 0.46, c[1] + sy * size * 0.24, c[2] - 0.009), (0.05, 0.012, 0.008), bone, flat(WHITE), 0.002)
def barrel():
    """The kettle: a round enamel pot for a head, with a lid, a spout and a hoop handle."""
    m = MB('Tinker_Barrel')
    m.limb((0, 0.78, 0), (0, 1.0, 0), 0.34, 0.41, 'spine', shade(BODY, WHITE, 0.7, 1.2), 16); m.limb((0, 1.0, 0), (0, 1.23, 0), 0.41, 0.3, 'spine', flat(WHITE), 16)
    for y in (0.8, 1.0): m.limb((0, y - 0.018, 0), (0, y + 0.018, 0), 0.425 if y > 0.9 else 0.36, 0.425 if y > 0.9 else 0.36, 'spine', flat(BRASS), 12)
    m.limb((0, 0.72, 0), (0, 0.8, 0), 0.3, 0.34, 'hips', flat(DARK), 14); patch(m, (0.14, 0.93, -0.385), 0.17, 'spine', CLOTH)
    m.blob((0, 1.45, 0), (0.31, 0.225, 0.27), 'head', shade(BODY, WHITE, 1.25, 1.6), (14, 8)); face(m, 1.46, -0.25, 0.24)
    m.limb((0, 1.62, 0), (0, 1.67, 0), 0.19, 0.15, 'head', flat(RUST), 14); m.blob((0, 1.71, 0), (0.04, 0.04, 0.04), 'head', flat(BRASS), (8, 6))
    m.limb((0.26, 1.42, 0), (0.45, 1.6, 0), 0.06, 0.035, 'head', flat(BODY), 9); m.limb((0.45, 1.6, 0), (0.5, 1.6, 0), 0.038, 0.045, 'head', flat(BRASS), 9)
    arc = [(-0.3 * math.cos(a), 1.5 + 0.36 * math.sin(a), 0) for a in (0.35, 0.95, 1.57, 2.19, 2.79)]
    for a, b in zip(arc, arc[1:]): m.limb(a, b, 0.016, 0.016, 'head', flat(BRASS), 6)
    limbs(m, arm_r=0.085, leg_r=0.105, foot=(0.17, 0.08, 0.26)); return m.finish()
def boxy():
    """The sewing chest: little drawers in the chest and a pincushion on the head."""
    m = MB('Tinker_Boxy')
    m.box((0, 1.05, 0), (0.7, 0.56, 0.46), 'spine', shade(RUST, BODY, 0.7, 1.4), 0.05); m.box((0, 0.8, 0), (0.58, 0.14, 0.4), 'hips', flat(DARK), 0.04)
    for y in (0.93, 1.15): m.box((0, y, -0.235), (0.56, 0.17, 0.03), 'spine', flat(BODY), 0.012); [m.blob((x, y, -0.262), (0.026, 0.026, 0.02), 'spine', flat(BRASS), (8, 5)) for x in (-0.14, 0.14)]
    m.box((0, 1.47, 0), (0.6, 0.38, 0.46), 'head', shade(RUST, BODY, 1.0, 1.7), 0.06); face(m, 1.48, -0.235, 0.27); m.box((0, 1.67, 0), (0.66, 0.05, 0.52), 'head', flat(BRASS), 0.02)
    m.blob((0, 1.73, 0), (0.17, 0.1, 0.15), 'head', flat(CLOTH), (10, 6))
    for x, z, c in ((-0.07, 0.03, EYE), (0.05, -0.05, BRASS), (0.09, 0.06, WHITE)): m.limb((x * 0.7, 1.78, z * 0.7), (x * 1.5, 1.93, z * 1.5), 0.006, 0.006, 'head', flat(BRASS), 4); m.blob((x * 1.55, 1.94, z * 1.55), (0.02, 0.02, 0.02), 'head', flat(c), (6, 4))
    limbs(m, arm_r=0.07, leg_r=0.085); return m.finish()
def slim():
    """The lamp: a pleated shade over a round glass head."""
    m = MB('Tinker_Slim')
    m.limb((0, 0.8, 0), (0, 1.02, 0), 0.19, 0.12, 'spine', flat(RUST), 12); m.limb((0, 1.02, 0), (0, 1.25, 0), 0.12, 0.2, 'spine', flat(BODY), 12); m.limb((0, 1.005, 0), (0, 1.035, 0), 0.135, 0.135, 'spine', flat(BRASS), 12); m.blob((0, 0.8, 0), (0.17, 0.1, 0.13), 'hips', flat(DARK))
    m.blob((0, 1.43, 0), (0.19, 0.18, 0.18), 'head', flat(WHITE), (12, 7)); face(m, 1.42, -0.168, 0.14)
    for i in range(12):
        a = i * math.pi / 6; b = a + math.pi / 6; q = lambda r, y, t: (r * math.sin(t), y, r * math.cos(t)); m.limb(q(0.29, 1.53, (a + b) / 2), q(0.14, 1.79, (a + b) / 2), 0.082, 0.04, 'head', flat(CLOTH if i % 2 else BODY), 4)
    m.limb((0, 1.78, 0), (0, 1.83, 0), 0.15, 0.1, 'head', flat(BRASS), 12); m.limb((0.12, 1.5, -0.27), (0.12, 1.34, -0.28), 0.005, 0.005, 'head', flat(BRASS), 4); m.blob((0.12, 1.33, -0.28), (0.018, 0.022, 0.018), 'head', flat(EYE), (6, 4))
    limbs(m, arm_r=0.05, leg_r=0.062, hand=0.07, longer=0.08, foot=(0.1, 0.06, 0.18)); return m.finish()
def elder():
    """The clock: a round alarm clock with two bells, a shawl and a satchel."""
    m = MB('Tinker_Elder'); E = '#e6dccf'
    m.limb((0, 0.8, 0.02), (0, 1.2, -0.06), 0.27, 0.22, 'spine', shade(RUST, E, 0.7, 1.3), 12); m.blob((0, 0.84, 0), (0.24, 0.12, 0.2), 'hips', flat(DARK)); m.limb((0, 1.1, -0.04), (0, 1.26, -0.08), 0.33, 0.14, 'spine', flat(CLOTH), 12)
    m.limb((0, 1.44, 0.02), (0, 1.44, -0.24), 0.25, 0.25, 'head', flat(E), 16); m.limb((0, 1.44, -0.22), (0, 1.44, -0.27), 0.275, 0.265, 'head', flat(BRASS), 16); m.limb((0, 1.44, -0.262), (0, 1.44, -0.278), 0.235, 0.235, 'head', flat(WHITE), 16)
    for i in range(12): a = i * math.pi / 6; m.box((0.205 * math.sin(a), 1.44 + 0.205 * math.cos(a), -0.282), (0.018, 0.018, 0.012), 'head', flat(DARK), 0.003)
    face(m, 1.45, -0.288, 0.13, 'head', '#ffd98a')
    for sx in (-1, 1): m.blob((sx * 0.13, 1.7, -0.12), (0.09, 0.065, 0.09), 'head', flat(BRASS), (8, 5)); m.limb((sx * 0.1, 1.62, -0.12), (sx * 0.13, 1.69, -0.12), 0.014, 0.014, 'head', flat(DARK), 5)
    m.box((0.3, 0.74, 0.1), (0.2, 0.26, 0.14), 'hips', flat(RUST)); m.limb((0.3, 0.88, 0.1), (0.05, 1.28, -0.02), 0.012, 0.012, 'hips', flat(BRASS), 4); patch(m, (-0.05, 0.93, -0.262), 0.13, 'spine', EYE)
    limbs(m, arm_r=0.062, leg_r=0.08, arm_c=E); return m.finish()

variants = [barrel(), boxy(), slim(), elder()]

# ------------------------------------------------------------------ armature
arm_data = bpy.data.armatures.new('TinkerRig'); rig = bpy.data.objects.new('Tinker', arm_data)
bpy.context.scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); eb = {}
for name, (h, t, parent) in BONES.items():
    b = arm_data.edit_bones.new(name); b.head = V(G(*h)); b.tail = V(G(*t))
    if (b.tail - b.head).length < 0.01: b.tail = b.head + V((0, 0, 0.05))
    eb[name] = b
for name, (h, t, parent) in BONES.items():
    if parent: eb[name].parent = eb[parent]
bpy.ops.object.mode_set(mode='OBJECT')
for o in variants:
    for g in GROUPS: o.vertex_groups.new(name=g)
    mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = rig; o.parent = rig; o.location = (0, 0, 0)

# ------------------------------------------------------------------ animation
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
PB = rig.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
REST = {n: arm_data.bones[n].matrix_local.to_3x3() for n in BONES}
def pose(name, rx=0.0, ry=0.0, rz=0.0, move=None):
    """Rotation about the WORLD axes of the rig at rest (Blender: x right, y forward = game -z, z up). +rx swings a hanging limb forward; +ry raises the RIGHT arm sideways."""
    M = REST[name]; R = Euler((rx, ry, rz), 'XYZ').to_matrix()
    PB[name].rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
    if move is not None: PB[name].location = M.inverted() @ V(move)
TAU = 2 * math.pi; CLIPS = {}
def clip(name, frames, loop=True):
    def deco(fn): CLIPS[name] = (frames, loop, fn); return fn
    return deco
def stand(): 
    for s in 'LR': pose(f'leg_u_{s}'); pose(f'leg_l_{s}'); pose(f'arm_u_{s}'); pose(f'arm_l_{s}')

@clip('idle', 60)
def _(t):
    stand(); b = math.sin(TAU * t); pose('spine', rx=0.02 * b); pose('head', rx=0.03 * math.sin(TAU * t + 0.6), rz=0.05 * math.sin(TAU * t * 0.5))
    pose('arm_u_L', rx=0.04 * b); pose('arm_u_R', rx=-0.04 * b); pose('root', move=(0, 0, 0.004 * b))
@clip('wave', 50)
def _(t):
    stand(); pose('arm_u_R', ry=-2.5); pose('arm_l_R', ry=-0.3 * math.sin(TAU * t * 2) - 0.2)
    pose('arm_u_R', ry=-2.4 + 0.15 * math.sin(TAU * t * 2)); pose('head', rz=0.2, rx=0.05); pose('spine', rz=-0.05)
@clip('talk', 40)
def _(t):
    stand(); s = math.sin(TAU * t); pose('head', rx=0.08 * s, rz=0.1 * math.sin(TAU * t * 2)); pose('spine', rx=0.03 * s)
    pose('arm_u_L', rx=0.5 + 0.25 * s, ry=0.15); pose('arm_l_L', rx=0.7 + 0.3 * s); pose('arm_u_R', rx=0.4 - 0.25 * s, ry=-0.15); pose('arm_l_R', rx=0.6 - 0.3 * s)
@clip('walk', 30)
def _(t):
    for s, ph in (('L', 0.0), ('R', 0.5)):
        a = TAU * ((t + ph) % 1.0); pose(f'leg_u_{s}', rx=0.55 * math.sin(a)); pose(f'leg_l_{s}', rx=-0.7 * max(0.0, math.cos(a)) ** 1.5)
        pose(f'arm_u_{s}', rx=-0.45 * math.sin(a)); pose(f'arm_l_{s}', rx=0.25)
    pose('root', move=(0, 0, 0.02 * abs(math.sin(TAU * t * 2)))); pose('spine', rz=0.06 * math.sin(TAU * t)); pose('head', rz=-0.06 * math.sin(TAU * t))
@clip('sit', 40, False)
def _(t):
    k = math.sin(math.pi * 0.5 * min(1, t * 1.5)); stand()
    pose('root', move=(0, 0, -0.42 * k))
    for s in 'LR': pose(f'leg_u_{s}', rx=1.45 * k); pose(f'leg_l_{s}', rx=-1.3 * k); pose(f'arm_u_{s}', rx=0.4 * k); pose(f'arm_l_{s}', rx=0.6 * k)
    pose('spine', rx=-0.05 * k); pose('head', rx=0.05 * math.sin(TAU * t) * k)
@clip('play_instrument', 48)
def _(t):
    stand(); s = math.sin(TAU * t)
    pose('arm_u_L', rx=0.9 + 0.1 * s, ry=0.25); pose('arm_l_L', rx=0.9 + 0.35 * s); pose('arm_u_R', rx=0.8 - 0.1 * s, ry=-0.25); pose('arm_l_R', rx=1.0 - 0.45 * s)
    pose('head', rx=0.08 * s, rz=0.1 * math.sin(TAU * t * 2)); pose('spine', rx=0.04 * s, rz=0.05 * s); pose('root', move=(0, 0, 0.012 * abs(s)))
@clip('startled', 24, False)
def _(t):
    stand(); a = math.sin(math.pi * min(1, t * 1.2)) ** 0.6
    pose('root', move=(0, 0.06 * a, 0.08 * a)); pose('spine', rx=-0.25 * a); pose('head', rx=-0.2 * a)
    pose('arm_u_L', rx=0.3 * a, ry=0.9 * a); pose('arm_u_R', rx=0.3 * a, ry=-0.9 * a); pose('arm_l_L', rx=0.5 * a); pose('arm_l_R', rx=0.5 * a)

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
            if pb.name == 'root': pb.keyframe_insert('location', frame=f + 1)
    act.use_fake_user = True
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data.action = bpy.data.actions['idle']
for pb in PB: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
rig['role'] = 'tinker'; rig['clips'] = ','.join(CLIPS.keys())

out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'tinkers.glb'))
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=True,
    export_skins=True, export_def_bones=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print('exported', out, os.path.getsize(out), 'bytes,', tri_count(), 'triangles,', len(CLIPS), 'clips')

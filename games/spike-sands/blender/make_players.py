"""Builds the six beach-volley athletes of Spike Sands: one shared 18-bone armature, six skinned low-poly bodies
(Athlete_Kai, _Noa, _Rina, _Teo, _Lulu, _Marlo) and 17 animations, exported to models/players.glb.

Every body has two materials: 'Skin' (colours baked into the vertices) and 'Kit' (the tank top and shorts in white,
so the game tints them with the team colour). Game coordinates: x right, y up, z towards the camera; athletes look towards -z.
Clips are in place at 30 fps (the game moves the root on the sand). For every clip that touches the ball the script
evaluates the pose at the contact frame and stores where the ball is met (height, forward and side offsets from the feet)
in the rig's `contacts` extra, so the game can place the athlete and start the clip exactly in time with the physics."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Euler

reset()
V = Vector
SKIN_M = mat('Skin', '#ffffff', 0.8)
KIT_M = mat('Kit', '#ffffff', 0.7)
col = hexrgb
flat = lambda h: (lambda p: col(h))
def shade(h_bottom, h_top, y0, y1):
    cb, ct = col(h_bottom), col(h_top)
    def f(p):
        t = max(0.0, min(1.0, (p.y - y0) / (y1 - y0))); return tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(4))
    return f
KIT_SHADE = shade('#c8c8c8', '#ffffff', 0.7, 1.5)          # the kit stays near-white: the material colour is the team colour

# ------------------------------------------------------------------ skeleton (game coordinates: head, tail, parent); about 1.86 m tall
BONES = {
    'root': ((0, 0, 0), (0, 0.1, 0), None),
    'hips': ((0, 0.98, 0), (0, 1.1, 0), 'root'),
    'spine': ((0, 1.1, 0), (0, 1.32, 0), 'hips'),
    'chest': ((0, 1.32, 0), (0, 1.52, 0), 'spine'),
    'neck': ((0, 1.52, 0), (0, 1.62, 0), 'chest'),
    'head': ((0, 1.62, 0), (0, 1.86, 0), 'neck'),
}
for side, sx in (('L', -1), ('R', 1)):
    BONES[f'arm_u_{side}'] = ((sx * 0.21, 1.48, 0), (sx * 0.24, 1.18, 0), 'chest')
    BONES[f'arm_l_{side}'] = ((sx * 0.24, 1.18, 0), (sx * 0.25, 0.92, 0), f'arm_u_{side}')
    BONES[f'hand_{side}'] = ((sx * 0.25, 0.92, 0), (sx * 0.25, 0.82, 0), f'arm_l_{side}')
    BONES[f'leg_u_{side}'] = ((sx * 0.11, 0.96, 0), (sx * 0.11, 0.52, 0), 'hips')
    BONES[f'leg_l_{side}'] = ((sx * 0.11, 0.52, 0), (sx * 0.11, 0.08, 0), f'leg_u_{side}')
    BONES[f'foot_{side}'] = ((sx * 0.11, 0.08, 0), (sx * 0.11, 0.0, -0.16), f'leg_l_{side}')
GROUPS = list(BONES.keys())

def gcoord(co): return V((co.x, co.z, -co.y))

class MB:
    """One body: a single bmesh in which every vertex belongs to exactly one bone (rigid segments); faces carry a material slot (0 skin, 1 kit)."""
    def __init__(s, name):
        s.name = name; s.bm = bmesh.new(); s.dl = s.bm.verts.layers.deform.verify(); s.cl = color_layer(s.bm)
    def _add(s, fn, bone, cf, kit):
        before_v, before_f = set(s.bm.verts), set(s.bm.faces); fn()
        vs = set(v for v in s.bm.verts if v not in before_v); idx = GROUPS.index(bone)
        for v in vs: v[s.dl][idx] = 1.0
        for f in s.bm.faces:
            if f in before_f: continue
            f.material_index = 1 if kit else 0
            for l in f.loops: l[s.cl] = cf(gcoord(l.vert.co))
    def blob(s, c, r, bone, cf, seg=(12, 8), kit=False):
        def go():
            res = bmesh.ops.create_uvsphere(s.bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
            for v in res['verts']: v.co = V((v.co.x * r[0], v.co.y * r[2], v.co.z * r[1])) + V(G(*c))
        s._add(go, bone, cf, kit)
    def box(s, c, size, bone, cf, kit=False):
        def go():
            res = bmesh.ops.create_cube(s.bm, size=1.0)
            for v in res['verts']: v.co = V((v.co.x * size[0], v.co.y * size[2], v.co.z * size[1])) + V(G(*c))
        s._add(go, bone, cf, kit)
    def limb(s, p0, p1, r0, r1, bone, cf, seg=8, kit=False):
        a, b = V(G(*p0)), V(G(*p1)); d = b - a
        def go():
            res = bmesh.ops.create_cone(s.bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=d.length)
            q = d.to_track_quat('Z', 'Y')
            for v in res['verts']: v.co = q @ v.co + (a + b) / 2
        s._add(go, bone, cf, kit)
    def finish(s, extras):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces)
        o = make(s.name, s.bm, SKIN_M, (0, 0, 0), extras=extras, smooth=True)
        o.data.materials.append(KIT_M)
        return o

# ------------------------------------------------------------------ the six athletes (original characters)
ATHLETES = [
    # name, skin, hair colour, hair style, build (width), accent (caps and visors)
    ('Kai', '#c98b5e', '#1c1410', 'short', 1.0, None),
    ('Noa', '#f0c8a0', '#e8c25a', 'bun', 0.92, None),
    ('Rina', '#8a5a3c', '#221510', 'curly', 0.95, None),
    ('Teo', '#e8b890', '#5a3820', 'cap', 1.05, '#d23a3a'),
    ('Lulu', '#ffd9b8', '#c2452a', 'pony', 0.9, None),
    ('Marlo', '#5e3b26', '#0e0a08', 'visor', 1.1, '#f4f4f4'),
]

def athlete(name, skin, hair, style, b, accent):
    m = MB('Athlete_' + name); S = flat(skin); H = flat(hair)
    S_dark = shade('#000000', skin, -0.4, 1.0)                                 # a touch of baked shade towards the feet
    # legs (barefoot on the sand) and shorts
    m.blob((0, 0.95, 0), (0.17 * b, 0.12, 0.12 * b), 'hips', KIT_SHADE, kit=True)
    for side, sx in (('L', -1), ('R', 1)):
        m.limb((sx * 0.11, 0.97, 0), (sx * 0.115, 0.74, 0), 0.088 * b, 0.082 * b, f'leg_u_{side}', KIT_SHADE, kit=True)
        m.limb((sx * 0.115, 0.76, 0), (sx * 0.11, 0.52, 0), 0.07 * b, 0.06 * b, f'leg_u_{side}', S)
        m.blob((sx * 0.11, 0.52, -0.01), (0.058 * b, 0.06, 0.058 * b), f'leg_l_{side}', S, (8, 6))
        m.limb((sx * 0.11, 0.52, 0), (sx * 0.11, 0.08, 0), 0.056 * b, 0.04, f'leg_l_{side}', S_dark)
        m.box((sx * 0.11, 0.035, -0.05), (0.08, 0.06, 0.21), f'foot_{side}', S)
    # torso: tank top
    m.limb((0, 0.98, 0), (0, 1.34, 0), 0.145 * b, 0.165 * b, 'spine', KIT_SHADE, 10, kit=True)
    m.blob((0, 1.4, 0), (0.195 * b, 0.135, 0.115 * b), 'chest', KIT_SHADE, kit=True)
    for sx in (-1, 1): m.blob((sx * 0.2 * b, 1.47, 0), (0.065, 0.06, 0.065), 'chest', S, (8, 6))
    m.limb((0, 1.5, 0), (0, 1.65, 0), 0.052, 0.048, 'neck', S, 8)
    # head and face
    m.blob((0, 1.74, -0.005), (0.105, 0.125, 0.115), 'head', S, (14, 10))
    for sx in (-1, 1): m.blob((sx * 0.037, 1.755, -0.103), (0.014, 0.016, 0.01), 'head', flat('#1a1410'), (6, 4))
    m.blob((0, 1.72, -0.115), (0.016, 0.022, 0.018), 'head', S, (6, 4))
    for sx in (-1, 1): m.blob((sx * 0.108, 1.74, 0.0), (0.02, 0.032, 0.02), 'head', S, (6, 4))      # ears
    # hair (and caps)
    if style in ('short', 'bun', 'pony', 'visor', 'cap'):
        m.blob((0, 1.785, 0.012), (0.113, 0.092, 0.122), 'head', H, (12, 7))
    if style == 'bun': m.blob((0, 1.84, 0.085), (0.06, 0.055, 0.06), 'head', H, (8, 6))
    if style == 'curly': m.blob((0, 1.8, 0.012), (0.145, 0.12, 0.145), 'head', H, (10, 7))
    if style == 'pony':
        m.blob((0, 1.79, 0.11), (0.035, 0.035, 0.035), 'head', H, (6, 4)); m.limb((0, 1.79, 0.12), (0, 1.58, 0.19), 0.04, 0.018, 'head', H, 6)
    if style == 'cap':
        m.blob((0, 1.815, 0.0), (0.118, 0.065, 0.125), 'head', flat(accent), (12, 6))
        m.box((0, 1.79, -0.155), (0.17, 0.018, 0.11), 'head', flat(accent))
    if style == 'visor':
        m.blob((0, 1.785, 0.0), (0.12, 0.026, 0.127), 'head', flat(accent), (12, 4))
        m.box((0, 1.78, -0.16), (0.18, 0.014, 0.1), 'head', flat(accent))
    # arms
    for side, sx in (('L', -1), ('R', 1)):
        m.limb((sx * 0.21, 1.48, 0), (sx * 0.24, 1.18, 0), 0.054 * b, 0.044 * b, f'arm_u_{side}', S)
        m.blob((sx * 0.24, 1.18, 0), (0.045, 0.045, 0.045), f'arm_l_{side}', S, (8, 6))
        m.limb((sx * 0.24, 1.18, 0), (sx * 0.25, 0.92, 0), 0.044 * b, 0.036, f'arm_l_{side}', S)
        m.blob((sx * 0.25, 0.87, 0), (0.036, 0.055, 0.03), f'hand_{side}', S, (8, 6))
    return m.finish({'role': 'athlete', 'athlete': name.lower()})

bodies = [athlete(*a) for a in ATHLETES]

# ------------------------------------------------------------------ armature
arm_data = bpy.data.armatures.new('AthleteRig'); rig = bpy.data.objects.new('Athlete', arm_data)
bpy.context.scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); eb = {}
for name, (h, t, parent) in BONES.items():
    b = arm_data.edit_bones.new(name); b.head = V(G(*h)); b.tail = V(G(*t))
    if (b.tail - b.head).length < 0.01: b.tail = b.head + V((0, 0, 0.05))
    eb[name] = b
for name, (h, t, parent) in BONES.items():
    if parent: eb[name].parent = eb[parent]
bpy.ops.object.mode_set(mode='OBJECT')
for o in bodies:
    for g in GROUPS: o.vertex_groups.new(name=g)
    mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = rig; o.parent = rig; o.location = (0, 0, 0)

# ------------------------------------------------------------------ posing helpers
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
PB = rig.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
REST = {n: arm_data.bones[n].matrix_local.to_3x3() for n in BONES}
def pose(name, rx=0.0, ry=0.0, rz=0.0, move=None):
    """Rotation about the rig's WORLD axes at rest (Blender: x right, y forward = game -z, z up), relative to the parent.
    +rx swings a hanging limb forward (pi = straight up); -rx leans an upright bone forward; -ry raises the RIGHT arm sideways
    (+ry the left one); `move` shifts the root in Blender world space (y forward, z up)."""
    M = REST[name]; R = Euler((rx, ry, rz), 'XYZ').to_matrix()
    PB[name].rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
    if move is not None: PB[name].location = M.inverted() @ V(move)
TAU, PI = 2 * math.pi, math.pi
LEG = 0.44
def ease(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def seg(t, a, b): return ease((t - a) / (b - a)) if b > a else float(t >= a)
def mix(a, b, k): return a + (b - a) * k
def legs(a, b, spread=0.12, side=None, fwd=0.0):
    """Both legs: hip flexion a, knee bend b (shin = a - b), feet kept flat; returns how much the hips drop."""
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'leg_u_{s}', rx=a, ry=sx * spread); pose(f'leg_l_{s}', rx=-b); pose(f'foot_{s}', rx=b - a)
    return LEG * 2 - LEG * (math.cos(a) + math.cos(a - b))
def ready(k=1.0, bounce=0.0):
    """The volleyball ready stance: knees bent, chest forward, arms loose in front."""
    drop = legs(0.45 * k, 0.8 * k, 0.16)
    pose('root', move=(0, 0, -drop - bounce)); pose('spine', rx=-0.22 * k); pose('chest', rx=-0.08 * k); pose('head', rx=0.25 * k)
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=0.55 * k, ry=sx * 0.12, rz=-sx * 0.1); pose(f'arm_l_{s}', rx=0.75 * k); pose(f'hand_{s}')
    return drop
def jump(t, t0, t1, h):
    """A jump arc between t0 (take-off) and t1 (landing)."""
    if t <= t0 or t >= t1: return 0.0
    return h * math.sin(PI * (t - t0) / (t1 - t0))

CLIPS = {}
def clip(name, frames, loop=True, contact=None, point='hands'):
    def deco(fn): CLIPS[name] = dict(frames=frames, loop=loop, fn=fn, contact=contact, point=point); return fn
    return deco

# ------------------------------------------------------------------ the 17 clips
@clip('idle_ready', 40)
def _(t):
    ready(1.0, 0.015 * (1 + math.sin(TAU * t))); pose('arm_u_L', rx=0.55 + 0.05 * math.sin(TAU * t), ry=0.12, rz=-0.1)

@clip('run', 20)
def _(t):
    for s, ph in (('L', 0.0), ('R', 0.5)):
        a = TAU * ((t + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.75 * math.sin(a) + 0.15); pose(f'leg_l_{s}', rx=-1.1 * max(0.0, math.cos(a)) ** 1.3 - 0.2); pose(f'foot_{s}', rx=0.2 * math.sin(a))
        pose(f'arm_u_{s}', rx=-0.7 * math.sin(a)); pose(f'arm_l_{s}', rx=1.3)
    pose('root', move=(0, 0, -0.05 + 0.05 * abs(math.sin(TAU * t)))); pose('spine', rx=-0.25, rz=0.08 * math.sin(TAU * t)); pose('head', rx=0.2)

def shuffle(t, d):
    k = math.sin(TAU * t); drop = legs(0.4, 0.75, 0.0)
    pose('root', move=(0, 0, -drop - 0.03 * abs(k)))
    pose('leg_u_L', rx=0.4, ry=0.18 + 0.22 * max(0, d * k)); pose('leg_u_R', rx=0.4, ry=-0.18 - 0.22 * max(0, -d * k))
    pose('spine', rx=-0.22, rz=0.05 * d); pose('head', rx=0.25, rz=-0.1 * d)
    for s, sx in (('L', 1), ('R', -1)): pose(f'arm_u_{s}', rx=0.55, ry=sx * 0.12); pose(f'arm_l_{s}', rx=0.75)
@clip('shuffle_l', 20)
def _(t): shuffle(t, -1)
@clip('shuffle_r', 20)
def _(t): shuffle(t, 1)

def platform(k, lift=0.0):
    """Forearms joined in front (the bump / dig platform)."""
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=mix(0.55, 0.95 + lift, k), ry=sx * mix(0.12, 0.0, k), rz=mix(-sx * 0.1, -sx * 0.32, k))
        pose(f'arm_l_{s}', rx=mix(0.75, 0.0, k), rz=mix(0, sx * 0.12, k)); pose(f'hand_{s}', rx=mix(0, -0.3, k))
@clip('dig', 24, False, contact=0.45)
def _(t):
    k = seg(t, 0.0, 0.35); up = seg(t, 0.45, 0.8)
    a, b = mix(0.45, 0.85, k) - 0.35 * up, mix(0.8, 1.3, k) - 0.6 * up
    drop = legs(a, b, 0.2); pose('root', move=(0, 0, -drop))
    pose('spine', rx=-mix(0.22, 0.42, k) + 0.15 * up); pose('chest', rx=-0.05); pose('head', rx=0.35)
    platform(k, 0.25 * up)

@clip('dive', 30, False, contact=0.38)
def _(t):
    k = seg(t, 0.0, 0.38); f = seg(t, 0.38, 0.75)
    pose('root', move=(0, 0.75 * seg(t, 0.05, 0.6), -0.1 - 0.62 * seg(t, 0.25, 0.7)))
    pose('hips', rx=-1.15 * seg(t, 0.15, 0.6))
    pose('spine', rx=-0.3 * k); pose('head', rx=0.9 * k)
    pose('leg_u_L', rx=mix(0.6, -0.15, k), ry=0.1); pose('leg_l_L', rx=-mix(1.0, 0.3, k))
    pose('leg_u_R', rx=mix(0.3, -0.35, k), ry=-0.1); pose('leg_l_R', rx=-mix(0.6, 0.6, k))
    pose('arm_u_R', rx=mix(0.5, 1.75, k) - 0.2 * f, ry=-0.1); pose('arm_l_R', rx=0.05); pose('hand_R', rx=-0.5 * k)
    pose('arm_u_L', rx=mix(0.5, 1.3, k), ry=0.4 * k); pose('arm_l_L', rx=0.4)

def hands_up(k, ext):
    """Setting hands: a window above the forehead; ext 0 = elbows bent (ball on the fingers), 1 = arms pushed out."""
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=mix(0.55, mix(2.25, 2.7, ext), k), ry=sx * mix(0.12, 0.45 - 0.25 * ext, k), rz=mix(-sx * 0.1, sx * 0.1, k))
        pose(f'arm_l_{s}', rx=mix(0.75, mix(0.95, 0.15, ext), k), rz=-sx * 0.25 * k); pose(f'hand_{s}', rx=mix(0, 0.6 - 0.3 * ext, k))
@clip('set', 24, False, contact=0.5)
def _(t):
    k = seg(t, 0.0, 0.35); ext = seg(t, 0.45, 0.7); drop = legs(mix(0.45, 0.35, k) - 0.3 * ext, mix(0.8, 0.65, k) - 0.55 * ext, 0.14)
    pose('root', move=(0, 0, -drop)); pose('spine', rx=-0.1 + 0.08 * k); pose('head', rx=-0.35 * k)
    hands_up(k, ext)
@clip('jump_set', 30, False, contact=0.5)
def _(t):
    k = seg(t, 0.0, 0.3); ext = seg(t, 0.45, 0.65); h = jump(t, 0.25, 0.8, 0.38); land = seg(t, 0.78, 0.9) * (1 - seg(t, 0.9, 1.0))
    crouch = seg(t, 0.05, 0.22) * (1 - seg(t, 0.22, 0.3)) + land
    drop = legs(0.15 + 0.5 * crouch, 0.25 + 0.9 * crouch, 0.12); pose('root', move=(0, 0, -drop + h))
    pose('spine', rx=-0.05); pose('head', rx=-0.35 * k); hands_up(k, ext)

@clip('spike_approach', 24, False)
def _(t):
    for s, ph in (('L', 0.0), ('R', 0.5)):
        a = TAU * ((t * 1.0 + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.6 * math.sin(a) + 0.2); pose(f'leg_l_{s}', rx=-0.9 * max(0.0, math.cos(a)) ** 1.3 - 0.2)
    back = seg(t, 0.5, 1.0)
    for s in 'LR': pose(f'arm_u_{s}', rx=mix(0.3, -0.9, back)); pose(f'arm_l_{s}', rx=0.3)
    pose('spine', rx=-0.3 - 0.2 * back); pose('head', rx=0.3); pose('root', move=(0, 0, -0.06 - 0.1 * back))

def attack(t, soft=False):
    """Jump and hit with the right hand at t = 0.45 (contact)."""
    load = seg(t, 0.0, 0.2) * (1 - seg(t, 0.2, 0.3)); land = seg(t, 0.78, 0.88) * (1 - seg(t, 0.9, 1.0))
    h = jump(t, 0.25, 0.82, 0.85); c = 0.45
    drop = legs(0.2 + 0.75 * (load + land), 0.3 + 1.2 * (load + land), 0.12)
    pose('root', move=(0, 0, -drop + h))
    swing_back = seg(t, 0.0, 0.2) * (1 - seg(t, 0.2, 0.32))
    cock = seg(t, 0.25, 0.38); hit = seg(t, 0.38, c); thru = seg(t, c, 0.7); rest = seg(t, 0.8, 1.0)
    pose('spine', rx=-0.35 * load + 0.3 * cock * (1 - hit) - 0.15 * hit * (1 - rest))
    pose('head', rx=-0.35 * seg(t, 0.25, 0.4) * (1 - seg(t, 0.6, 0.8)))
    # left arm: points up at the ball, then pulls down
    pose('arm_u_L', rx=mix(mix(-0.9 * swing_back, 2.6, cock), 0.6, thru), ry=0.15); pose('arm_l_L', rx=0.3)
    # right (hitting) arm: cocked back with a bent elbow, then whips forward straight
    if soft: up, bend, follow = mix(3.2, 2.6, hit), mix(1.0, 0.25, hit), 1.3
    else: up, bend, follow = mix(3.55, 2.6, hit), mix(1.5, 0.0, hit), 0.4
    ux = mix(mix(-0.9 * swing_back, up, cock), mix(up, follow, rest * 0.4 + 0.6), thru)
    pose('arm_u_R', rx=ux, ry=-0.25 * cock * (1 - thru)); pose('arm_l_R', rx=mix(bend * cock, 0.3, thru)); pose('hand_R', rx=mix(-0.2, 0.6 if not soft else 0.1, hit))
@clip('spike', 30, False, contact=0.45, point='hand_R')
def _(t): attack(t)
@clip('shot', 30, False, contact=0.45, point='hand_R')
def _(t): attack(t, soft=True)

@clip('block', 30, False, contact=0.45)
def _(t):
    load = seg(t, 0.0, 0.18) * (1 - seg(t, 0.18, 0.26)); land = seg(t, 0.78, 0.88) * (1 - seg(t, 0.9, 1.0))
    h = jump(t, 0.22, 0.82, 0.65); drop = legs(0.2 + 0.6 * (load + land), 0.3 + 1.0 * (load + land), 0.14)
    pose('root', move=(0, 0, -drop + h)); up = seg(t, 0.12, 0.38) * (1 - seg(t, 0.75, 1.0)); press = seg(t, 0.35, 0.5) * (1 - seg(t, 0.6, 0.8))
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=mix(0.8, 3.05 - 0.3 * press, up), ry=sx * 0.08); pose(f'arm_l_{s}', rx=0.05); pose(f'hand_{s}', rx=-0.3 * press)
    pose('spine', rx=-0.12 * press); pose('head', rx=0.1)

@clip('serve_float', 36, False, contact=0.55, point='hand_R')
def _(t):
    toss = seg(t, 0.05, 0.28) * (1 - seg(t, 0.5, 0.75)); cock = seg(t, 0.2, 0.42); hit = seg(t, 0.42, 0.55); thru = seg(t, 0.55, 0.8)
    drop = legs(0.15, 0.25, 0.12); pose('root', move=(0, 0.05 * hit, -drop))
    pose('leg_u_L', rx=0.35, ry=0.1); pose('spine', rx=0.1 * cock - 0.15 * thru); pose('head', rx=-0.25 * toss)
    pose('arm_u_L', rx=mix(0.4, 2.7, toss), ry=0.1); pose('arm_l_L', rx=0.1)
    pose('arm_u_R', rx=mix(mix(0.3, 3.4, cock), 2.85, hit) - 0.6 * thru, ry=-0.3 * cock * (1 - hit)); pose('arm_l_R', rx=mix(1.4 * cock, 0.0, hit)); pose('hand_R', rx=-0.2)
@clip('serve_jump', 40, False, contact=0.55, point='hand_R')
def _(t):
    toss = seg(t, 0.0, 0.18) * (1 - seg(t, 0.2, 0.32))
    for s, ph in (('L', 0.0), ('R', 0.5)):
        st = seg(t, 0.15, 0.32); a = TAU * ((t * 2 + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.5 * math.sin(a) * st * (1 - seg(t, 0.32, 0.36)) + 0.2); pose(f'leg_l_{s}', rx=-0.4)
    attack(t - 0.1 if t > 0.35 else 0.12 + t * 0.37)
    if t < 0.35: pose('arm_u_R', rx=mix(0.3, 2.2, toss)); pose('arm_l_R', rx=0.2)

@clip('celebrate', 40)
def _(t):
    h = 0.25 * abs(math.sin(TAU * t)); drop = legs(0.25, 0.4, 0.14); pose('root', move=(0, 0, -drop + h))
    for s, sx, ph in (('L', 1, 0.0), ('R', -1, 0.5)):
        pose(f'arm_u_{s}', rx=2.9 + 0.15 * math.sin(TAU * t + ph * TAU), ry=sx * 0.35); pose(f'arm_l_{s}', rx=0.4)
    pose('head', rx=-0.3); pose('spine', rx=0.1)
@clip('dejected', 40)
def _(t):
    drop = legs(0.1, 0.15, 0.1); pose('root', move=(0, 0, -drop)); s = math.sin(TAU * t)
    pose('spine', rx=-0.25); pose('chest', rx=-0.1); pose('head', rx=0.55 + 0.05 * s, rz=0.12 * s)
    for side, sx in (('L', 1), ('R', -1)): pose(f'arm_u_{side}', rx=-0.1, ry=sx * 0.55, rz=sx * 0.6); pose(f'arm_l_{side}', rx=1.6)
@clip('wave', 40)
def _(t):
    drop = legs(0.05, 0.08, 0.1); pose('root', move=(0, 0, -drop))
    pose('arm_u_R', ry=-2.6 + 0.15 * math.sin(TAU * t * 2)); pose('arm_l_R', ry=-0.35 * math.sin(TAU * t * 2) - 0.1)
    pose('head', rz=0.15, rx=0.05); pose('arm_u_L', rx=0.1, ry=0.1)

# ------------------------------------------------------------------ bake the clips and measure the contact points
def clear():
    for pb in PB: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
def world_tail(bone): return gcoord(rig.matrix_world @ PB[bone].tail)
contacts = {}
for name, c in CLIPS.items():
    frames, loop = c['frames'], c['loop']
    act = bpy.data.actions.new(name)
    if rig.animation_data is None: rig.animation_data_create()
    rig.animation_data.action = act
    for f in range(frames + (1 if loop else 0)):
        t = (f % frames) / frames if loop else (f / max(1, frames - 1))
        clear(); c['fn'](t)
        for pb in PB:
            pb.keyframe_insert('rotation_quaternion', frame=f + 1)
            if pb.name == 'root': pb.keyframe_insert('location', frame=f + 1)
    act.use_fake_user = True
    if c['contact'] is not None:
        fr = 1 + c['contact'] * (frames - 1); bpy.context.scene.frame_set(int(fr), subframe=fr - int(fr))   # evaluate the baked action itself
        if c['point'] == 'hands': p = (world_tail('hand_L') + world_tail('hand_R')) / 2
        else: p = world_tail(c['point'])
        contacts[name] = {'t': round(c['contact'] * (frames - 1) / 30, 4), 'y': round(p.y, 3), 'f': round(-p.z, 3), 'x': round(p.x, 3)}
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data.action = bpy.data.actions['idle_ready']
clear()
rig['role'] = 'athletes'; rig['clips'] = ','.join(CLIPS.keys()); rig['contacts'] = json.dumps(contacts)
rig['athletes'] = ','.join(a[0].lower() for a in ATHLETES)
print('contacts', json.dumps(contacts))

out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'players.glb'))
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=False,
    export_skins=True, export_def_bones=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print('exported', out, os.path.getsize(out), 'bytes,', tri_count(), 'triangles,', len(CLIPS), 'clips')

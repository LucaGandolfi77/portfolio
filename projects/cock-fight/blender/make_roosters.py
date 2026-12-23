"""The cast of Cockpit Arena: one shared skeleton, eight cartoon roosters and one animation library.
blender -b --factory-startup -P make_roosters.py [-- --only pepe] [-- --anims-only] [-- --test]
Outputs models/r_<id>.glb (mesh + skeleton, no animation) and models/anims.glb (skeleton + every clip).
Every rooster uses the same bone names and rest pose, so one animation file drives all of them.
The rooster faces +X, left is +Y, Z is up. Pose rotations are written about the *world* rest axes
(roll X, pitch Y, yaw Z, degrees): positive pitch tips an upward bone forward, a downward bone backward."""
import json, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector, Euler, Quaternion
from common import *
import common
_sphere = common.sphere

def sphere(name, loc, scale, color, bone=None, rot=(0, 0, 0), seg=None, rings=None):
    big = max(scale)
    seg = seg or (16 if big > 0.12 else 10 if big > 0.05 else 8)
    rings = rings or (10 if big > 0.12 else 7 if big > 0.05 else 5)
    return _sphere(name, loc, scale, color, bone, seg=seg, rings=rings, rot=rot)

ROSTER = json.load(open(os.path.join(HERE, 'roster.json')))
FPS = 30

# name: (head, tail, parent)
BONES = {
    'root':    ((0, 0, 0), (0, 0, 0.12), None),
    'hips':    ((0, 0, 0.42), (0, 0, 0.55), 'root'),
    'body':    ((0, 0, 0.55), (0.06, 0, 0.8), 'hips'),
    'neck':    ((0.1, 0, 0.8), (0.12, 0, 0.96), 'body'),
    'head':    ((0.12, 0, 0.96), (0.13, 0, 1.14), 'neck'),
    'tail':    ((-0.18, 0, 0.62), (-0.32, 0, 0.82), 'body'),
    'wing_l':  ((0.03, 0.2, 0.74), (0.05, 0.25, 0.54), 'body'),
    'hand_l':  ((0.05, 0.25, 0.54), (0.07, 0.26, 0.44), 'wing_l'),
    'wing_r':  ((0.03, -0.2, 0.74), (0.05, -0.25, 0.54), 'body'),
    'hand_r':  ((0.05, -0.25, 0.54), (0.07, -0.26, 0.44), 'wing_r'),
    'thigh_l': ((0, 0.09, 0.44), (0.03, 0.09, 0.22), 'hips'),
    'shin_l':  ((0.03, 0.09, 0.22), (0.0, 0.09, 0.04), 'thigh_l'),
    'foot_l':  ((0.0, 0.09, 0.04), (0.1, 0.09, 0.01), 'shin_l'),
    'thigh_r': ((0, -0.09, 0.44), (0.03, -0.09, 0.22), 'hips'),
    'shin_r':  ((0.03, -0.09, 0.22), (0.0, -0.09, 0.04), 'thigh_r'),
    'foot_r':  ((0.0, -0.09, 0.04), (0.1, -0.09, 0.01), 'shin_r'),
}


def make_armature():
    arm = bpy.data.armatures.new('rig'); arm.display_type = 'STICK'
    obj = bpy.data.objects.new('rig', arm); bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj; obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for name, (h, t, p) in BONES.items():
        b = arm.edit_bones.new(name); b.head = h; b.tail = t
        b.align_roll(Vector((0, 1, 0)) if abs(Vector(t)[1] - Vector(h)[1]) < 0.03 else Vector((1, 0, 0)))
        b.use_deform = name != 'root'
    for name, (h, t, p) in BONES.items():
        if p:
            arm.edit_bones[name].parent = arm.edit_bones[p]; arm.edit_bones[name].use_connect = False
    bpy.ops.object.mode_set(mode='OBJECT')
    return obj


# ---------------------------------------------------------------- meshes
def build_rooster(R, rig):
    c = R['colors']; g = R['gear']; P = []
    body, belly, comb, beak, legs, gear, tail = c['body'], c['belly'], c['comb'], c['beak'], c['legs'], c['gear'], c['tail']
    chunky = {'bruno': 1.15, 'kiki': 0.95, 'corona': 1.06}.get(R['id'], 1.0)
    slim = {'duchessa': 0.9, 'nebbia': 0.92}.get(R['id'], 1.0)
    # torso: egg shape plus belly and a chest tuft
    P.append(sphere('torso', (0.0, 0, 0.66), (0.27 * chunky * slim, 0.24 * chunky, 0.29), body, 'body', seg=22, rings=14))
    P.append(sphere('belly', (0.12 * chunky * slim, 0, 0.62), (0.17 * chunky, 0.18 * chunky, 0.22), belly, 'body', seg=20, rings=12))
    P.append(sphere('chest', (0.17, 0, 0.74), (0.08, 0.12, 0.1), shade(belly, 0.15), 'body'))
    P.append(sphere('rump', (-0.17, 0, 0.62), (0.13, 0.17, 0.14), shade(body, -0.1), 'hips'))
    # neck and head
    P.append(sphere('neck', (0.11, 0, 0.88), (0.12 * slim, 0.12, 0.14), body, 'neck'))
    P.append(sphere('hackles', (0.07, 0, 0.84), (0.13, 0.135, 0.1), shade(body, 0.12), 'neck'))
    P.append(sphere('head', (0.13, 0, 1.05), (0.15, 0.14, 0.14), body, 'head'))
    # comb: three lobes, bigger for show-offs
    cs = {'rocco': 1.35, 'corona': 1.15, 'kiki': 0.9}.get(R['id'], 1.0)
    for i, (x, z, s) in enumerate([(0.05, 1.18, 0.05), (0.11, 1.21, 0.06), (0.17, 1.17, 0.048)]):
        P.append(sphere(f'comb{i}', (x, 0, z * (1 + (cs - 1) * 0.12)), (s * cs, 0.025, s * 1.25 * cs), comb, 'head'))
    if R['id'] == 'rocco':  # the famous quiff
        P.append(sphere('quiff', (0.22, 0, 1.24), (0.12, 0.05, 0.05), comb, 'head', rot=(0, -20, 0)))
    P.append(cone('beak_u', (0.31, 0, 1.04), 0.05, 0.0, 0.13 if R['id'] != 'duchessa' else 0.18, beak, 'head', rot=(0, 90, 0)))
    P.append(cone('beak_d', (0.29, 0, 1.0), 0.035, 0.0, 0.09, shade(beak, -0.15), 'head', rot=(0, 100, 0)))
    P.append(sphere('wattle', (0.22, 0, 0.93), (0.035, 0.03, 0.06), comb, 'head'))
    for s in (1, -1):
        P.append(sphere(f'eye{s}', (0.22, s * 0.085, 1.08), (0.04, 0.03, 0.05), '#ffffff', 'head'))
        P.append(sphere(f'pupil{s}', (0.25, s * 0.105, 1.085), (0.02, 0.012, 0.027), '#151018', 'head'))
        P.append(box(f'brow{s}', (0.23, s * 0.095, 1.145), (0.07, 0.012, 0.018), shade(body, -0.45), 'head', rot=(s * 8, 0, s * -12 if R['id'] in ('bruno', 'nebbia', 'corona') else 0)))
    # wings: a feathered arm with a "fist" of primary feathers or a glove
    for s, n in ((1, 'l'), (-1, 'r')):
        P.append(sphere(f'wing_{n}', (0.04, s * 0.24, 0.64), (0.09, 0.06, 0.15), shade(body, -0.06), f'wing_{n}', rot=(s * 8, 8, 0)))
        if g == 'gloves':
            P.append(sphere(f'glove_{n}', (0.07, s * 0.26, 0.45), (0.08, 0.075, 0.08), gear, f'hand_{n}'))
            P.append(cyl(f'cuff_{n}', (0.06, s * 0.255, 0.53), (0.065, s * 0.258, 0.5), 0.055, '#ffffff', f'hand_{n}'))
        else:
            for k in range(3):
                P.append(sphere(f'prim_{n}{k}', (0.06 + k * 0.025, s * 0.26, 0.45 - k * 0.012), (0.03, 0.025, 0.07), tail if k % 2 else shade(body, -0.2), f'hand_{n}', rot=(0, -10 + k * 12, 0)))
    # legs with three toes and a spur-less heel (cartoon athletes, no blades)
    for s, n in ((1, 'l'), (-1, 'r')):
        P.append(sphere(f'thigh_{n}', (0.015, s * 0.09, 0.36), (0.07, 0.065, 0.09), shade(body, -0.08), f'thigh_{n}'))
        P.append(cyl(f'shin_{n}', (0.03, s * 0.09, 0.25), (0.0, s * 0.09, 0.04), 0.024, legs, f'shin_{n}'))
        for a in (-30, 0, 30):
            ra = math.radians(a)
            P.append(cyl(f'toe_{n}{a}', (0.0, s * 0.09, 0.02), (0.11 * math.cos(ra), s * 0.09 + 0.06 * math.sin(ra), 0.012), 0.016, legs, f'foot_{n}', r2=0.01))
        P.append(cyl(f'heel_{n}', (0.0, s * 0.09, 0.02), (-0.05, s * 0.09, 0.015), 0.014, legs, f'foot_{n}', r2=0.01))
        if g == 'band' or g == 'gloves':  # sneakers for the sporty ones
            P.append(sphere(f'shoe_{n}', (0.03, s * 0.09, 0.035), (0.08, 0.05, 0.035), '#ffffff' if g == 'gloves' else gear, f'foot_{n}'))
    # tail fan: curved sickle feathers
    for i in range(6):
        a = -40 + i * 16
        P.append(sphere(f'tail{i}', (-0.3 - 0.02 * abs(i - 2.5), (i - 2.5) * 0.03, 0.82 - abs(i - 2.5) * 0.02), (0.05, 0.02, 0.2 + (0.04 if i in (2, 3) else 0)),
                        tail if i % 2 else shade(tail, 0.25), 'tail', rot=(a * 0.35, -35 - i * 4, 0)))
    # signature gear
    if g == 'mask':
        P.append(box('mask', (0.2, 0, 1.08), (0.06, 0.29, 0.06), gear, 'head', bevel=0.02))
        P.append(cone('plume', (0.02, 0, 1.25), 0.02, 0.05, 0.22, '#ffffff', 'head', rot=(0, -35, 0)))
    elif g == 'belt':
        P.append(torus('belt', (0.0, 0, 0.56), 0.24 * chunky, 0.035, gear, 'body', rot=(0, 8, 0)))
        P.append(box('buckle', (0.24, 0, 0.55), (0.03, 0.12, 0.08), '#ffd23c', 'body', bevel=0.01))
    elif g == 'band':
        P.append(torus('band', (0.13, 0, 1.1), 0.142, 0.022, gear, 'head', rot=(0, 15, 0)))
        P.append(sphere('band_tail', (-0.04, 0, 1.08), (0.06, 0.015, 0.025), gear, 'head', rot=(0, 30, 0)))
    elif g == 'robe':
        P.append(torus('sash', (0.0, 0, 0.6), 0.25, 0.04, gear, 'body', rot=(0, 10, 0)))
        P.append(sphere('beard', (0.2, 0, 0.93), (0.05, 0.05, 0.09), '#ffffff', 'head'))
        for s in (1, -1):
            P.append(sphere(f'brow_long{s}', (0.2, s * 0.11, 1.15), (0.06, 0.02, 0.015), '#ffffff', 'head', rot=(0, 20, s * -25)))
    elif g == 'cape':
        P.append(sphere('cape', (-0.12, 0, 0.66), (0.14, 0.3, 0.3), gear, 'body'))
        P.append(torus('collar', (0.07, 0, 0.84), 0.13, 0.03, gear, 'neck'))
        for s in (1, -1):
            P.append(sphere(f'shades{s}', (0.245, s * 0.085, 1.08), (0.025, 0.05, 0.035), '#111111', 'head'))
    elif g == 'hood':
        P.append(sphere('hood', (0.1, 0, 1.07), (0.17, 0.155, 0.155), gear, 'head'))
        P.append(sphere('hood_tail', (-0.05, 0, 1.0), (0.06, 0.02, 0.12), gear, 'head', rot=(0, 40, 0)))
        P.append(box('eye_slit', (0.22, 0, 1.08), (0.08, 0.25, 0.06), body, 'head'))
    elif g == 'crown':
        P.append(cyl('crown', (0.08, 0, 1.17), (0.08, 0, 1.25), 0.075, '#ffd23c', 'head', verts=8, r2=0.09))
        for k in range(6):
            a = k / 6 * math.tau
            P.append(cone(f'crown_pt{k}', (0.08 + math.cos(a) * 0.08, math.sin(a) * 0.08, 1.28), 0.02, 0.0, 0.06, '#ffd23c', 'head'))
        P.append(sphere('cape_royal', (-0.12, 0, 0.64), (0.15, 0.31, 0.3), gear, 'body'))
        P.append(torus('ermine', (0.06, 0, 0.83), 0.14, 0.035, '#ffffff', 'neck'))
    if R['id'] == 'pepe':
        P.append(box('shorts_band', (0.0, 0, 0.47), (0.36, 0.42, 0.05), gear, 'hips', bevel=0.02))
    mesh = join(P, f'rooster_{R["id"]}')
    mod = mesh.modifiers.new('rig', 'ARMATURE'); mod.object = rig
    mesh.parent = rig
    return mesh


# ---------------------------------------------------------------- animation
def rest_q(pb):
    return pb.bone.matrix_local.to_quaternion()


def set_pose(rig, pose, loc=None):
    for pb in rig.pose.bones:
        pb.rotation_mode = 'QUATERNION'
        pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
    for name, (rx, ry, rz) in pose.items():
        pb = rig.pose.bones[name]; M = rest_q(pb)
        qw = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ').to_quaternion()
        pb.rotation_quaternion = M.inverted() @ qw @ M
    for name, v in (loc or {}).items():
        pb = rig.pose.bones[name]
        pb.location = pb.bone.matrix_local.to_3x3().inverted() @ Vector(v)


def key_all(rig, frame):
    for pb in rig.pose.bones:
        pb.keyframe_insert('rotation_quaternion', frame=frame)
        if pb.name in ('hips', 'root'):
            pb.keyframe_insert('location', frame=frame)


GUARD = {'wing_l': (0, -70, 0), 'hand_l': (0, -50, 0), 'wing_r': (0, -55, 0), 'hand_r': (0, -60, 0), 'body': (0, 8, 0), 'neck': (0, -10, 0), 'thigh_l': (0, -14, 0), 'thigh_r': (0, 14, 0), 'shin_l': (0, 10, 0), 'shin_r': (0, 6, 0)}


def P(**kw):
    """A pose: the guard stance with overrides (bone=(rx, ry, rz))."""
    d = dict(GUARD); d.update(kw); return d


def clip(rig, name, frames, keys, loop=False):
    """keys: list of (frame, pose, loc). Creates an action named `name`."""
    act = bpy.data.actions.new(name); act.use_fake_user = True
    rig.animation_data_create(); rig.animation_data.action = act
    for fr, pose, loc in keys:
        set_pose(rig, pose, loc); key_all(rig, fr)
    if loop:
        set_pose(rig, keys[0][1], keys[0][2]); key_all(rig, frames)
    act.frame_range = (0, frames)
    # ease every key (bezier is the default; make sure extremes snap a little)
    return act


def H(x=0.0, z=0.0, y=0.0):
    return {'hips': (x, y, z)}


def build_anims(rig):
    A = []
    # idle: breathing bounce in the guard stance
    A.append(clip(rig, 'idle', 30, [(0, P(), H()), (15, P(body=(0, 12, 0), wing_l=(0, -76, 0), wing_r=(0, -50, 0), tail=(0, -8, 0)), H(z=-0.02))], loop=True))
    # walk: strut
    A.append(clip(rig, 'walk', 20, [
        (0, P(thigh_l=(0, -35, 0), thigh_r=(0, 30, 0), shin_r=(0, 30, 0), body=(0, 12, 4), neck=(0, -20, 0)), H(z=0.0)),
        (5, P(thigh_l=(0, 0, 0), thigh_r=(0, 0, 0), shin_l=(0, 35, 0), body=(0, 10, 0), neck=(0, 10, 0)), H(z=0.03)),
        (10, P(thigh_l=(0, 30, 0), thigh_r=(0, -35, 0), shin_l=(0, 30, 0), body=(0, 12, -4), neck=(0, -20, 0)), H(z=0.0)),
        (15, P(thigh_l=(0, 0, 0), thigh_r=(0, 0, 0), shin_r=(0, 35, 0), body=(0, 10, 0), neck=(0, 10, 0)), H(z=0.03))], loop=True))
    # jab: impact at 60% (frame 11 of 18) — the left wing snaps forward
    A.append(clip(rig, 'jab', 18, [
        (0, P(), H()),
        (6, P(wing_l=(0, -40, 0), body=(0, -6, 6), hand_l=(0, -20, 0)), H(x=-0.03)),
        (11, P(wing_l=(0, -100, -10), hand_l=(0, -10, 0), body=(0, 22, -10), neck=(0, 6, 0), wing_r=(0, -40, 0)), H(x=0.1)),
        (14, P(wing_l=(0, -95, -8), hand_l=(0, -15, 0), body=(0, 18, -8)), H(x=0.08)),
        (18, P(), H())]))
    # heavy: big wind-up behind, haymaker with the right wing at frame 18 of 30
    A.append(clip(rig, 'heavy', 30, [
        (0, P(), H()),
        (12, P(wing_r=(0, 70, 25), hand_r=(0, 40, 0), body=(0, -22, 18), neck=(0, -15, 0), wing_l=(0, -40, 0), thigh_l=(0, -25, 0)), H(x=-0.08, z=-0.04)),
        (15, P(wing_r=(0, 80, 30), hand_r=(0, 45, 0), body=(0, -26, 22), neck=(0, -18, 0)), H(x=-0.1, z=-0.05)),
        (18, P(wing_r=(0, -110, -25), hand_r=(0, -15, 0), body=(0, 34, -25), neck=(0, 15, 0), wing_l=(0, 20, 0), thigh_l=(0, -35, 0), thigh_r=(0, 25, 0)), H(x=0.18, z=-0.03)),
        (23, P(wing_r=(0, -100, -20), body=(0, 26, -18), wing_l=(0, 10, 0)), H(x=0.14)),
        (30, P(), H())]))
    # block: wings crossed in front of the face
    blockp = P(wing_l=(-10, -120, 0), hand_l=(0, -70, 0), wing_r=(10, -115, 0), hand_r=(0, -75, 0), body=(0, -8, 0), neck=(0, -25, 0), head=(0, 10, 0))
    A.append(clip(rig, 'block', 12, [(0, blockp, H(z=-0.03)), (6, blockp, H(z=-0.04))], loop=True))
    # dodge: duck and sway back
    A.append(clip(rig, 'dodge', 18, [
        (0, P(), H()),
        (4, P(body=(25, -35, 0), neck=(0, -20, 0), wing_l=(0, 20, 0), wing_r=(0, 30, 0), thigh_l=(0, -40, 0), thigh_r=(0, -20, 0), shin_l=(0, 60, 0), shin_r=(0, 50, 0)), H(x=-0.22, z=-0.12, y=0.05)),
        (12, P(body=(20, -30, 0), neck=(0, -15, 0), wing_l=(0, 20, 0), wing_r=(0, 30, 0), thigh_l=(0, -40, 0), thigh_r=(0, -20, 0), shin_l=(0, 60, 0), shin_r=(0, 50, 0)), H(x=-0.2, z=-0.11, y=0.04)),
        (18, P(), H())]))
    # hit: head snaps back, feathers ruffled
    A.append(clip(rig, 'hit', 16, [
        (0, P(), H()),
        (3, P(body=(0, -30, 0), neck=(0, -35, 0), head=(0, -25, 10), wing_l=(0, 40, 0), wing_r=(0, 50, 0), tail=(0, 25, 0)), H(x=-0.12, z=0.02)),
        (9, P(body=(0, -15, 0), neck=(0, -15, 0), head=(0, -10, 0)), H(x=-0.06)),
        (16, P(), H())]))
    # dizzy: wobbling, wings limp
    dz = dict(wing_l=(0, 20, 0), wing_r=(0, 25, 0), hand_l=(0, 10, 0), hand_r=(0, 10, 0))
    A.append(clip(rig, 'dizzy', 30, [
        (0, P(body=(12, 0, 0), neck=(15, 0, 0), head=(10, 0, 10), **dz), H(y=0.03)),
        (15, P(body=(-12, 0, 0), neck=(-15, 0, 0), head=(-10, 0, -10), **dz), H(y=-0.03))], loop=True))
    # ko: spin, flop on the back, legs in the air (slapstick)
    A.append(clip(rig, 'ko', 40, [
        (0, P(), H()),
        (6, P(body=(0, -30, 0), neck=(0, -40, 0), wing_l=(0, 60, 0), wing_r=(0, 70, 0)), H(x=-0.1, z=0.05)),
        (14, {'root': (0, 0, 200), 'body': (0, -60, 0), 'neck': (0, -30, 0), 'wing_l': (60, 40, 0), 'wing_r': (-60, 40, 0), 'thigh_l': (0, -40, 0), 'thigh_r': (0, -30, 0)}, H(x=-0.2, z=0.12)),
        (24, {'root': (0, 0, 360), 'hips': (0, -95, 0), 'body': (0, -5, 0), 'neck': (0, -20, 0), 'head': (0, -10, 0), 'wing_l': (80, 30, 0), 'wing_r': (-80, 30, 0), 'thigh_l': (0, -80, 0), 'thigh_r': (0, -60, 0), 'shin_l': (0, 30, 0), 'shin_r': (0, 20, 0), 'tail': (0, 20, 0)}, H(x=-0.25, z=-0.28)),
        (30, {'root': (0, 0, 360), 'hips': (0, -90, 0), 'neck': (0, -15, 0), 'wing_l': (90, 20, 0), 'wing_r': (-90, 20, 0), 'thigh_l': (0, -100, 0), 'thigh_r': (0, -85, 0), 'shin_l': (0, 10, 0), 'shin_r': (0, 0, 0), 'foot_l': (0, 30, 0), 'foot_r': (0, 30, 0)}, H(x=-0.28, z=-0.3)),
        (40, {'root': (0, 0, 360), 'hips': (0, -90, 0), 'neck': (0, -10, 0), 'head': (8, 0, 0), 'wing_l': (90, 20, 0), 'wing_r': (-90, 20, 0), 'thigh_l': (0, -95, 0), 'thigh_r': (0, -90, 0), 'foot_l': (0, 40, 0), 'foot_r': (0, 20, 0)}, H(x=-0.28, z=-0.3))]))
    # victory: both wings up, hop
    vic = dict(wing_l=(-20, -170, 0), wing_r=(20, -165, 0), hand_l=(0, -10, 0), hand_r=(0, -10, 0), body=(0, -6, 0), neck=(0, -20, 0), head=(0, -15, 0))
    A.append(clip(rig, 'victory', 30, [
        (0, P(**vic), H()),
        (8, P(**dict(vic, thigh_l=(0, -30, 0), thigh_r=(0, -30, 0), shin_l=(0, 50, 0), shin_r=(0, 50, 0))), H(z=-0.06)),
        (15, P(**dict(vic, wing_l=(-30, -175, 0), wing_r=(30, -170, 0), tail=(0, -20, 0))), H(z=0.12)),
        (22, P(**vic), H(z=0.0))], loop=True))
    # taunt: chest puff, wing flex, tail shake
    A.append(clip(rig, 'taunt', 30, [
        (0, P(), H()),
        (6, P(body=(0, -18, 0), neck=(0, -30, 0), head=(0, -20, 0), wing_l=(0, -170, 30), hand_l=(0, -60, 0), wing_r=(0, 10, 0), tail=(20, -20, 0)), H(z=0.03)),
        (12, P(body=(0, -18, 0), neck=(0, -30, 0), head=(0, -20, 0), wing_l=(0, -160, 30), hand_l=(0, -90, 0), wing_r=(0, 10, 0), tail=(-20, -20, 0)), H(z=0.05)),
        (18, P(body=(0, -18, 0), neck=(0, -30, 0), head=(0, -20, 0), wing_l=(0, -170, 30), hand_l=(0, -60, 0), wing_r=(0, 10, 0), tail=(20, -20, 0)), H(z=0.03)),
        (24, P(body=(0, -20, 0), neck=(0, -35, 0), head=(0, -30, 0), wing_l=(0, -150, 20), wing_r=(0, -150, -20), tail=(-20, -25, 0)), H(z=0.06)),
        (30, P(), H())]))
    # ---- specials (impact at 60%)
    jl = lambda k: P(wing_l=(0, -100, -10), hand_l=(0, -10, 0), body=(0, 20, -8), wing_r=(0, -40, 0)) if k % 2 == 0 else P(wing_r=(0, -100, 10), hand_r=(0, -10, 0), body=(0, 20, 8), wing_l=(0, -40, 0))
    A.append(clip(rig, 'special_flurry', 36, [(0, P(), H()), (10, P(body=(0, -15, 0), wing_l=(0, -20, 0), wing_r=(0, -20, 0)), H(x=-0.05, z=-0.04))] +
                  [(22 + k * 2, jl(k), H(x=0.1)) for k in range(5)] + [(36, P(), H())]))
    A.append(clip(rig, 'special_volley', 30, [(0, P(), H()), (10, P(wing_l=(0, 60, 40), wing_r=(0, 60, -40), body=(0, -20, 0)), H(x=-0.05)),
                  (18, P(wing_l=(0, -110, -40), wing_r=(0, -110, 40), body=(0, 25, 0), neck=(0, 10, 0)), H(x=0.08)), (30, P(), H())]))
    A.append(clip(rig, 'special_slam', 36, [(0, P(), H()), (12, P(wing_l=(0, -90, 30), wing_r=(0, -90, -30), body=(0, 30, 0), thigh_l=(0, -40, 0)), H(x=0.2, z=-0.08)),
                  (18, P(wing_l=(0, -170, 10), wing_r=(0, -170, -10), body=(0, -25, 0), neck=(0, -30, 0)), H(x=0.15, z=0.1)),
                  (22, P(wing_l=(0, -60, 10), wing_r=(0, -60, -10), body=(0, 45, 0), neck=(0, 20, 0)), H(x=0.25, z=-0.12)), (36, P(), H())]))
    A.append(clip(rig, 'special_tornado', 36, [(0, P(), H())] + [(4 + k * 4, P(**{'root': (0, 0, (k + 1) * 90 % 360 or 360), 'wing_l': (-80, -20, 0), 'wing_r': (80, -20, 0), 'body': (0, 15, 0)}), H(x=0.1, z=0.06)) for k in range(7)] + [(36, P(), H())]))
    palm = P(wing_l=(0, -95, 0), hand_l=(0, -80, 0), wing_r=(0, -10, 0), hand_r=(0, -90, 0), body=(0, 0, 0), neck=(0, -10, 0), thigh_l=(0, -35, 0), thigh_r=(0, 35, 0), shin_l=(0, 25, 0), shin_r=(0, 30, 0))
    A.append(clip(rig, 'special_palm', 30, [(0, P(), H()), (8, palm, H(z=-0.07)), (18, palm, H(z=-0.08)), (30, P(), H())]))
    A.append(clip(rig, 'special_dive', 30, [(0, P(), H()), (10, P(body=(0, -30, 0), neck=(0, -40, 0), thigh_l=(0, -60, 0), thigh_r=(0, -60, 0), shin_l=(0, 80, 0), shin_r=(0, 80, 0)), H(z=-0.15)),
                  (18, P(body=(0, 70, 0), neck=(0, 30, 0), head=(0, 20, 0), wing_l=(0, 60, 0), wing_r=(0, 60, 0), thigh_l=(0, 50, 0), thigh_r=(0, 40, 0)), H(x=0.35, z=0.12)), (30, P(), H())]))
    A.append(clip(rig, 'special_smoke', 24, [(0, P(), H()), (6, P(body=(0, 40, 0), thigh_l=(0, -60, 0), thigh_r=(0, -50, 0), shin_l=(0, 80, 0), shin_r=(0, 70, 0)), H(z=-0.18)),
                  (14, P(wing_r=(0, -110, 0), body=(0, 30, 0), wing_l=(0, 30, 0)), H(x=0.25)), (24, P(), H())]))
    A.append(clip(rig, 'special_dawn', 36, [(0, P(), H()), (14, P(body=(0, -30, 0), neck=(0, -50, 0), head=(0, -40, 0), wing_l=(0, 40, 60), wing_r=(0, 40, -60), tail=(0, -30, 0)), H(z=0.05)),
                  (22, P(body=(0, 15, 0), neck=(0, 30, 0), head=(0, 30, 0), wing_l=(-40, -160, 0), wing_r=(40, -160, 0)), H(x=0.06, z=0.06)),
                  (30, P(body=(0, 15, 0), neck=(0, 30, 0), head=(0, 30, 0), wing_l=(-40, -160, 0), wing_r=(40, -160, 0)), H(x=0.06, z=0.06)), (36, P(), H())]))
    rig.animation_data.action = None
    return A


def main():
    a = args()
    only = a[a.index('--only') + 1] if '--only' in a else None
    reset()
    bpy.context.preferences.edit.keyframe_new_interpolation_type = 'LINEAR'  # exact keys, exported without resampling
    bpy.context.scene.render.fps = FPS
    rig = make_armature()
    if '--anims-only' not in a:
        for R in ROSTER:
            if only and R['id'] != only:
                continue
            mesh = build_rooster(R, rig)
            print('rooster', R['id'], 'tris', tris(mesh))
            export_glb(os.path.join(MODELS, f'r_{R["id"]}.glb'), [rig, mesh], animations=False)
            if '--keep' in a:
                mesh.name = f'keep_{R["id"]}'
            else:
                bpy.data.objects.remove(mesh)
    acts = build_anims(rig)
    # the animation file needs a mesh skinned to the rig, or the exporter drops the skeleton: a tiny one
    stub = sphere('stub', (0, 0, 0.6), (0.01, 0.01, 0.01), '#000000', 'body', seg=4, rings=3)
    m = stub.modifiers.new('rig', 'ARMATURE'); m.object = rig; stub.parent = rig
    export_glb(os.path.join(MODELS, 'anims.glb'), [rig, stub], animations=True)
    if '--blend' in a:
        os.makedirs(TMP, exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, 'roosters.blend'))
    print('clips', [x.name for x in acts])


if __name__ == "__main__":
    main()

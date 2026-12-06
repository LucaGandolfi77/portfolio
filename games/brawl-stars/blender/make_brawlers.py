"""Builds the six Brawl Arena brawlers.

One shared 20-bone rig, six low-poly skinned bodies (Brawler_Rocco, ...) and
eight snappy clips, exported to models/brawlers.glb. The game clones the
scene, shows a single body and tints its `Team` material with the team colour.

Coordinates: x right, y up, z towards the camera; brawlers look towards -z.
Clips are in place at 30 fps; the game moves the root on the floor.
"""
import sys
import os
import math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Vector

reset()
V = Vector
SKIN_M = mat('Skin', '#ffffff', 0.82)
TEAM_M = mat('Team', '#ffffff', 0.68)

# ---------------------------------------------------------------- skeleton
BONES = {
    'root': ((0, 0, 0), (0, 0.1, 0), None),
    'hips': ((0, 0.9, 0), (0, 1.02, 0), 'root'),
    'spine': ((0, 1.02, 0), (0, 1.25, 0), 'hips'),
    'chest': ((0, 1.25, 0), (0, 1.45, 0), 'spine'),
    'neck': ((0, 1.45, 0), (0, 1.55, 0), 'chest'),
    'head': ((0, 1.55, 0), (0, 1.8, 0), 'neck'),
}
for side, sx in (('L', -1), ('R', 1)):
    BONES[f'arm_u_{side}'] = ((sx * 0.22, 1.4, 0), (sx * 0.28, 1.15, 0), 'chest')
    BONES[f'arm_l_{side}'] = ((sx * 0.28, 1.15, 0), (sx * 0.30, 0.92, 0), f'arm_u_{side}')
    BONES[f'hand_{side}'] = ((sx * 0.30, 0.92, 0), (sx * 0.30, 0.84, 0), f'arm_l_{side}')
    BONES[f'leg_u_{side}'] = ((sx * 0.11, 0.9, 0), (sx * 0.11, 0.5, 0), 'hips')
    BONES[f'leg_l_{side}'] = ((sx * 0.11, 0.5, 0), (sx * 0.11, 0.08, 0), f'leg_u_{side}')
    BONES[f'foot_{side}'] = ((sx * 0.11, 0.08, 0), (sx * 0.11, 0.02, -0.14), f'leg_l_{side}')
GROUPS = list(BONES.keys())


def gcoord(co):
    return V((co.x, co.z, -co.y))


class MB:
    """One brawler body: a single skinned bmesh, rigid weights per segment."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.dl = self.bm.verts.layers.deform.verify()
        self.cl = color_layer(self.bm)

    def _add(self, fn, bone, cf, team=False):
        before_v, before_f = set(self.bm.verts), set(self.bm.faces)
        fn()
        vs = [v for v in self.bm.verts if v not in before_v]
        idx = GROUPS.index(bone)
        for v in vs:
            v[self.dl][idx] = 1.0
        for f in self.bm.faces:
            if f in before_f:
                continue
            f.material_index = 1 if team else 0
            for l in f.loops:
                l[self.cl] = cf(gcoord(l.vert.co))

    def blob(self, c, r, bone, cf, seg=(12, 8), team=False):
        def make_sphere():
            res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
            for v in res['verts']:
                v.co = V((v.co.x * r[0], v.co.y * r[2], v.co.z * r[1])) + V(G(*c))
        self._add(make_sphere, bone, cf, team)

    def cyl(self, c, r, h, bone, cf, seg=12, r2=None, team=False):
        def go():
            res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=h)
            for v in res['verts']:
                v.co = v.co + V(G(*c))
        self._add(go, bone, cf, team)

    def cone(self, c, r, h, bone, cf, seg=10, team=False):
        self.cyl(c, r, h, bone, cf, seg, r2=0.0, team=team)

    def box(self, c, size, bone, cf, team=False, bevel=0.0):
        def go():
            res = bmesh.ops.create_cube(self.bm, size=1.0)
            for v in res['verts']:
                v.co = V((v.co.x * size[0], v.co.y * size[2], v.co.z * size[1])) + V(G(*c))
            if bevel:
                # bevel only the new cube's edges
                edges = [e for e in self.bm.edges if all(v in res['verts'] for v in e.verts)]
                bmesh.ops.bevel(self.bm, geom=edges + list(res['verts']), offset=bevel, segments=2, affect='EDGES')
        self._add(go, bone, cf, team)

    def limb(self, p0, p1, r0, r1, bone, cf, seg=8, team=False):
        a, b = V(G(*p0)), V(G(*p1))
        d = b - a
        def go():
            res = bmesh.ops.create_cone(self.bm, cap_ends=True, segments=seg, radius1=r0, radius2=r1, depth=d.length)
            q = d.to_track_quat('Z', 'Y')
            for v in res['verts']:
                v.co = q @ v.co + (a + b) / 2
        self._add(go, bone, cf, team)

    def ring(self, c, R, r, bone, cf, team=False, major=16, minor=6):
        def go():
            rings = []
            for i in range(major):
                a = 2 * math.pi * i / major
                row = []
                for j in range(minor):
                    b = 2 * math.pi * j / minor
                    x = (R + r * math.cos(b)) * math.cos(a)
                    y = r * math.sin(b)
                    z = (R + r * math.cos(b)) * math.sin(a)
                    row.append(self.bm.verts.new(V((x, y, z)) + V(G(*c))))
                rings.append(row)
            for i in range(major):
                for j in range(minor):
                    self.bm.faces.new((rings[i][j], rings[i][(j + 1) % minor], rings[(i + 1) % major][(j + 1) % minor], rings[(i + 1) % major][j]))
        self._add(go, bone, cf, team)

    def finish(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        o = make(self.name, self.bm, SKIN_M, (0, 0, 0), extras={'brawler': self.name.split('_', 1)[1].lower()}, smooth=True)
        o.data.materials.append(TEAM_M)
        return o


def flat(h):
    return lambda p: hexrgb(h)


def shade(h0, h1, y0, y1):
    c0, c1 = hexrgb(h0), hexrgb(h1)
    def f(p):
        t = max(0.0, min(1.0, (p.y - y0) / (y1 - y0)))
        return tuple(c0[i] + (c1[i] - c0[i]) * t for i in range(4))
    return f


def team_shade(base='#c8c8c8', top='#ffffff', y0=0.6, y1=1.7):
    return shade(base, top, y0, y1)


def base_body(name, palette, build=1.0, head_scale=1.0, leg_style='normal', coat=False):
    """Shared humanoid: skin, team clothing, boots and simple face."""
    m = MB('Brawler_' + name)
    skin = palette['skin']
    hair = palette['hair']
    accent = palette['accent']
    dark = palette['dark']
    team = team_shade()
    S = flat(skin)
    H = flat(hair)
    A = flat(accent)
    D = flat(dark)
    Sdark = shade('#3a2018', skin, 0.0, 1.2)

    # hips and legs
    m.blob((0, 0.94, 0), (0.19 * build, 0.13, 0.14 * build), 'hips', team, team=True)
    for side, sx in (('L', -1), ('R', 1)):
        m.limb((sx * 0.11, 0.95, 0), (sx * 0.12, 0.62, 0), 0.09 * build, 0.075 * build, f'leg_u_{side}', team, team=True)
        m.blob((sx * 0.12, 0.56, 0), (0.065 * build, 0.06, 0.065 * build), f'leg_l_{side}', S, (8, 6))
        m.limb((sx * 0.12, 0.56, 0), (sx * 0.12, 0.1, 0), 0.06 * build, 0.045, f'leg_l_{side}', Sdark)
        m.box((sx * 0.12, 0.055, -0.045), (0.105, 0.07, 0.22), f'foot_{side}', D, bevel=0.02)
    # torso
    m.limb((0, 0.98, 0), (0, 1.3, 0), 0.16 * build, 0.19 * build, 'spine', team, 10, team=True)
    m.blob((0, 1.37, 0), (0.23 * build, 0.16, 0.14 * build), 'chest', team, (12, 8), team=True)
    m.blob((0, 1.49, 0), (0.08, 0.08, 0.08), 'chest', A, (8, 6))  # collar/badge
    # neck + head
    m.limb((0, 1.47, 0), (0, 1.6, 0), 0.055, 0.05, 'neck', S, 8)
    m.blob((0, 1.72, -0.005), (0.115 * head_scale, 0.135 * head_scale, 0.12 * head_scale), 'head', S, (14, 10))
    for sx in (-1, 1):
        m.blob((sx * 0.04, 1.735, -0.105), (0.016, 0.019, 0.012), 'head', flat('#161018'), (6, 4))
    m.blob((0, 1.695, -0.12), (0.018, 0.025, 0.018), 'head', S, (6, 4))
    for sx in (-1, 1):
        m.blob((sx * 0.112 * head_scale, 1.72, 0), (0.022, 0.035, 0.022), 'head', S, (6, 4))
    # hair / hoods / hats are added by the character-specific pass
    # arms
    for side, sx in (('L', -1), ('R', 1)):
        m.limb((sx * 0.22, 1.41, 0), (sx * 0.29, 1.15, 0), 0.06 * build, 0.048 * build, f'arm_u_{side}', team, team=True)
        m.blob((sx * 0.29, 1.13, 0), (0.05, 0.05, 0.05), f'arm_l_{side}', S, (8, 6))
        m.limb((sx * 0.29, 1.13, 0), (sx * 0.30, 0.9, 0), 0.048, 0.038, f'arm_l_{side}', S)
        m.blob((sx * 0.30, 0.86, 0), (0.042, 0.055, 0.034), f'hand_{side}', S, (8, 6))
    return m, S, H, A, D, team


def hair_cap(m, H, style):
    if style == 'short':
        m.blob((0, 1.8, 0.01), (0.12, 0.08, 0.125), 'head', H, (12, 7))
    elif style == 'spiky':
        for i in range(5):
            a = -0.45 + i * 0.22
            m.cone((a, 1.86, 0.02), 0.05, 0.18, 'head', H, 6)
    elif style == 'pony':
        m.blob((0, 1.8, 0.02), (0.12, 0.075, 0.12), 'head', H, (12, 7))
        m.limb((0, 1.79, 0.12), (0, 1.55, 0.2), 0.045, 0.02, 'head', H, 6)
    elif style == 'bun':
        m.blob((0, 1.8, 0.01), (0.12, 0.07, 0.12), 'head', H, (12, 7))
        m.blob((0, 1.88, 0.08), (0.06, 0.055, 0.06), 'head', H, (8, 6))
    elif style == 'hood':
        m.blob((0, 1.79, 0.03), (0.155, 0.12, 0.15), 'head', H, (12, 8))
        m.blob((0, 1.7, 0.11), (0.12, 0.1, 0.06), 'head', H, (10, 6))
    elif style == 'hat':
        m.blob((0, 1.82, 0), (0.14, 0.035, 0.15), 'head', H, (12, 5))
        m.cyl((0, 1.9, 0), 0.085, 0.16, 'head', H, 12)
    elif style == 'goggles':
        m.blob((0, 1.8, 0.02), (0.12, 0.08, 0.12), 'head', H, (12, 7))
        for sx in (-1, 1):
            m.ring((sx * 0.05, 1.75, -0.12), 0.035, 0.012, 'head', flat('#d8f4ff'), major=10, minor=5)
    elif style == 'crown':
        m.blob((0, 1.8, 0.01), (0.12, 0.06, 0.12), 'head', H, (12, 7))
        for i in range(3):
            m.cone((-0.07 + i * 0.07, 1.9, 0.02), 0.028, 0.12, 'head', flat('#f2c94c'), 6)


def add_weapon(m, kind, A, D, team):
    """Weapons are rigidly bound to the right hand."""
    if kind == 'shotgun':
        m.limb((0.31, 0.87, -0.04), (0.31, 0.87, -0.38), 0.045, 0.035, 'hand_R', D, 8)
        for sx in (-0.035, 0.035):
            m.limb((0.31 + sx, 0.87, -0.36), (0.31 + sx, 0.87, -0.48), 0.018, 0.014, 'hand_R', A, 6)
        m.box((0.31, 0.84, -0.18), (0.13, 0.09, 0.18), 'hand_R', flat('#6b3e24'), bevel=0.01)
    elif kind == 'smg':
        m.box((0.31, 0.88, -0.12), (0.09, 0.11, 0.3), 'hand_R', D, bevel=0.015)
        m.limb((0.31, 0.88, -0.26), (0.31, 0.88, -0.42), 0.022, 0.018, 'hand_R', A, 6)
        m.box((0.31, 0.82, -0.05), (0.06, 0.16, 0.08), 'hand_R', D)
    elif kind == 'staff':
        m.limb((0.31, 1.1, 0.05), (0.31, 0.5, -0.05), 0.025, 0.022, 'hand_R', D, 7)
        m.blob((0.31, 1.16, 0.06), (0.09, 0.09, 0.09), 'hand_R', A, (10, 7))
        m.ring((0.31, 1.16, 0.06), 0.13, 0.012, 'hand_R', A, major=12, minor=5)
    elif kind == 'wave':
        m.limb((0.31, 1.02, 0.08), (0.31, 0.55, -0.06), 0.03, 0.025, 'hand_R', flat('#7a4a24'), 7)
        m.blob((0.31, 1.08, 0.1), (0.11, 0.08, 0.08), 'hand_R', A, (10, 7))
        for i in range(3):
            m.cone((0.31 + (i - 1) * 0.05, 1.17, 0.1), 0.025, 0.13, 'hand_R', A, 5)
    elif kind == 'launcher':
        m.limb((0.31, 0.88, -0.05), (0.31, 0.9, -0.38), 0.06, 0.07, 'hand_R', D, 8)
        m.ring((0.31, 0.9, -0.39), 0.07, 0.02, 'hand_R', A, major=12, minor=5)
        m.box((0.31, 0.83, -0.1), (0.14, 0.12, 0.14), 'hand_R', flat('#6b3e24'), bevel=0.015)
    elif kind == 'sniper':
        m.limb((0.31, 0.89, -0.02), (0.31, 0.9, -0.62), 0.035, 0.028, 'hand_R', D, 7)
        m.box((0.31, 0.94, -0.22), (0.07, 0.07, 0.16), 'hand_R', A, bevel=0.01)
        m.limb((0.31, 0.86, -0.42), (0.31, 0.86, -0.56), 0.018, 0.012, 'hand_R', A, 6)
    elif kind == 'claws':
        for sx in (-0.05, 0.05):
            m.limb((0.31 + sx, 0.86, -0.02), (0.31 + sx, 0.86, -0.28), 0.018, 0.006, 'hand_R', A, 5)


def brawler(name, palette, style, weapon, build=1.0, head_scale=1.0, extras=None):
    m, S, H, A, D, team = base_body(name, palette, build, head_scale)
    hair_cap(m, H, style)
    add_weapon(m, weapon, A, D, team)
    o = m.finish()
    set_extras(o, {'brawler': name.lower(), 'weapon': weapon})
    return o


# ---------------------------------------------------------------- the roster
ROSTER = [
    dict(name='Rocco', palette=dict(skin='#d79a6a', hair='#3a2418', accent='#f2b84b', dark='#2a2320'), style='hat', weapon='shotgun', build=1.16, head_scale=1.02),
    dict(name='Vex', palette=dict(skin='#c98b6a', hair='#241a2e', accent='#b06cff', dark='#231a33'), style='hood', weapon='claws', build=0.88, head_scale=0.96),
    dict(name='Lumen', palette=dict(skin='#f0c8a0', hair='#f4e6a8', accent='#f6d365', dark='#5a4a2a'), style='crown', weapon='staff', build=0.95, head_scale=1.0),
    dict(name='Mara', palette=dict(skin='#8a5a3c', hair='#1a2a3a', accent='#5ad1c8', dark='#123a3a'), style='pony', weapon='wave', build=1.06, head_scale=1.0),
    dict(name='Pip', palette=dict(skin='#f0b890', hair='#c2452a', accent='#ff9f43', dark='#3a2a20'), style='goggles', weapon='launcher', build=0.78, head_scale=1.08),
    dict(name='Nyx', palette=dict(skin='#c9a0e8', hair='#1a1428', accent='#7ad7ff', dark='#1a1a2e'), style='hat', weapon='sniper', build=0.92, head_scale=0.98),
]

bodies = [brawler(**r) for r in ROSTER]

# ---------------------------------------------------------------- armature
rig = add_armature('BrawlersRig', BONES)
for o in bodies:
    bind(o, rig, GROUPS)

# ---------------------------------------------------------------- clips
PB = rig.pose.bones
for pb in PB:
    pb.rotation_mode = 'QUATERNION'
REST = {n: rig.data.bones[n].matrix_local.to_3x3() for n in BONES}
TAU, PI = 2 * math.pi, math.pi


def pose(name, rx=0.0, ry=0.0, rz=0.0, move=None, scale=None):
    M = REST[name]
    R = Euler((rx, ry, rz), 'XYZ').to_matrix()
    PB[name].rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
    if move is not None:
        PB[name].location = M.inverted() @ V(move)
    if scale is not None:
        PB[name].scale = scale


def clear():
    for pb in PB:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)


def ease(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def seg(t, a, b):
    return ease((t - a) / (b - a)) if b > a else float(t >= a)


def stance(k=1.0, bob=0.0):
    pose('root', move=(0, 0, -0.04 * k - bob))
    pose('spine', rx=-0.08 * k)
    pose('chest', rx=-0.03 * k)
    pose('head', rx=0.06 * k)
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=0.12 * k, ry=sx * 0.1 * k)
        pose(f'arm_l_{s}', rx=0.2 * k)


def legs_swing(a, b, spread=0.08):
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'leg_u_{s}', rx=a, ry=sx * spread)
        pose(f'leg_l_{s}', rx=-b)
        pose(f'foot_{s}', rx=b - a)


def clip(name, frames, loop=False, fn=None):
    act = new_action(rig, name)
    count = frames + (1 if loop else 0)
    for f in range(count):
        t = (f % frames) / frames if loop else f / max(1, frames - 1)
        clear()
        fn(t)
        key_pose(rig, f + 1)
    finish_action(act)
    return act


def idle(t):
    s = math.sin(TAU * t)
    stance(1.0, 0.012 * s)
    pose('spine', rx=-0.08 + 0.015 * s)
    pose('head', rx=0.06 - 0.02 * s, rz=0.03 * math.sin(TAU * t + 0.4))
    for side, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{side}', rx=0.12 + 0.03 * s, ry=sx * 0.1)


def run(t):
    for s, ph in (('L', 0.0), ('R', 0.5)):
        a = TAU * ((t + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.7 * math.sin(a) + 0.08)
        pose(f'leg_l_{s}', rx=-0.9 * max(0.0, math.cos(a)) - 0.12)
        pose(f'foot_{s}', rx=0.2 * math.sin(a))
        pose(f'arm_u_{s}', rx=-0.5 * math.sin(a), ry=(1 if s == 'L' else -1) * 0.1)
        pose(f'arm_l_{s}', rx=0.9)
    pose('root', move=(0, 0, -0.03 + 0.04 * abs(math.sin(TAU * t))))
    pose('spine', rx=-0.18, rz=0.06 * math.sin(TAU * t))
    pose('head', rx=0.12)


def attack(t):
    load = seg(t, 0.0, 0.25) * (1 - seg(t, 0.25, 0.42))
    hit = seg(t, 0.25, 0.5)
    back = seg(t, 0.65, 1.0)
    stance(0.6 + 0.4 * back, 0.02 * math.sin(PI * t))
    pose('spine', rx=-0.12 - 0.22 * load + 0.1 * hit)
    pose('head', rx=0.08 + 0.1 * hit)
    pose('arm_u_R', rx=-0.4 * load + 1.15 * hit - 0.25 * back, ry=-0.2 * load)
    pose('arm_l_R', rx=0.5 * load + 0.05)
    pose('hand_R', rx=-0.15 * hit)
    pose('arm_u_L', rx=0.15, ry=0.1)


def super_anim(t):
    up = seg(t, 0.0, 0.35)
    hold = 1.0 - seg(t, 0.75, 1.0)
    stance(0.8, 0.08 * math.sin(PI * t))
    pose('spine', rx=-0.25 * up)
    pose('head', rx=-0.25 * up)
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=0.15 + 2.6 * up * hold, ry=sx * 0.35 * up)
        pose(f'arm_l_{s}', rx=0.25 + 0.35 * up)
    pose('root', move=(0, 0, -0.02 + 0.14 * up * hold))


def hit(t):
    k = math.sin(PI * min(1.0, t * 1.4)) if t < 0.7 else 0
    stance(0.8)
    pose('spine', rx=0.25 * k)
    pose('chest', rx=0.15 * k)
    pose('head', rx=0.3 * k)
    pose('arm_u_L', rx=-0.3 * k, ry=0.2)
    pose('arm_u_R', rx=-0.2 * k, ry=-0.2)


def defeat(t):
    k = seg(t, 0.0, 0.55)
    pose('root', move=(0, 0, -0.1 * k), scale=(1, 1 - 0.25 * k, 1))
    pose('hips', rx=-0.5 * k)
    pose('spine', rx=0.4 * k)
    pose('head', rx=0.5 * k)
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=-0.8 * k, ry=sx * 0.5 * k)
        pose(f'leg_u_{s}', rx=0.5 * k, ry=sx * 0.2 * k)
        pose(f'leg_l_{s}', rx=-0.7 * k)


def spawn(t):
    k = seg(t, 0.0, 0.65)
    stance(0.5 + 0.5 * k, 0.25 * (1 - k))
    pose('root', move=(0, 0, -0.45 * (1 - k)))
    pose('head', rx=-0.2 * (1 - k))


def victory(t):
    s = math.sin(TAU * t)
    stance(0.7, 0.12 * abs(s))
    pose('spine', rx=-0.12)
    pose('head', rx=-0.2)
    for side, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{side}', rx=2.7 + 0.12 * s, ry=sx * 0.35)
        pose(f'arm_l_{side}', rx=0.25)


clip('idle', 40, True, idle)
clip('run', 20, True, run)
clip('attack', 16, False, attack)
clip('super', 30, False, super_anim)
clip('hit', 10, False, hit)
clip('defeat', 30, False, defeat)
clip('spawn', 24, False, spawn)
clip('victory', 40, True, victory)

# leave the file on idle
clear()
rig.animation_data.action = bpy.data.actions['idle']
rig['role'] = 'brawlers'
rig['brawlers'] = ','.join(r['name'].lower() for r in ROSTER)
rig['clips'] = 'idle,run,attack,super,hit,defeat,spawn,victory'
bpy.ops.object.mode_set(mode='OBJECT')

out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'brawlers.glb')
export_glb(out)
blend = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'src', 'brawlers.blend')
os.makedirs(os.path.dirname(blend), exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=blend)
print('saved', blend)

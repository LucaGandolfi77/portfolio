"""
Morfalia: Orsola the bell-keeper and the seven Custodi, all original designs.

Orsola is a tall old bell that walks: verdigris at the lip, moss on the
shoulders, two lamp eyes behind round spectacles, a bird's nest on the crown and
a clapper that keeps still while she sways. The Custodi are round-headed dolls
of the same family as Gemma, each readable from its outline alone:

    marco   yellow helmet, tool belt, sketchbook     chiara  flower crown, long braid, herbal
    nives   sailor coat, captain's cap, big key      leo     red beard, goggles, a spanner on the back
    silvia  mossy hooded cape, lantern               elena   high bun, round glasses, an armful of books
    tobia   a boy: striped shirt, neckerchief, rolled map

Same 7 bones as Gemma, with the same rest directions: the Custodi play her clips
(rotations only). Orsola has her own four.

    blender -b --factory-startup --python games/morfalia/blender/build_cast.py
    ... -- --preview /tmp/cast.png      also renders the line-up

Output: blender/orsola.raw.glb and blender/custodi.raw.glb, packed by scripts/pack.mjs.
"""
import math
import os
import sys

import bpy
import bmesh

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_mimo as B  # noqa: E402
from build_mimo import part, sphere, ico, torus, cone, P  # noqa: E402

PREVIEW = B.PREVIEW
PI = math.pi
EYE = (0.13, 0.10, 0.20)
WHITE = (1.0, 1.0, 1.0)


def mix(a, b, t):
    t = max(0.0, min(1.0, t))
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def lathe(profile, seg=16):
    """profile: [(radius, z)] from the bottom up; a zero radius closes the shape."""
    def make(bm):
        rings = []
        for r, z in profile:
            if r < 1e-5:
                rings.append([bm.verts.new((0, 0, z))])
            else:
                rings.append([bm.verts.new((r * math.cos(2 * PI * i / seg), r * math.sin(2 * PI * i / seg), z)) for i in range(seg)])
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                if len(a) == 1:
                    bm.faces.new((a[0], b[j], b[i]))
                elif len(b) == 1:
                    bm.faces.new((a[i], a[j], b[0]))
                else:
                    bm.faces.new((a[i], a[j], b[j], b[i]))
    return make


def shell(keep, seg=18, rings=12):
    """A unit sphere with only the faces whose centre passes the test: hair, hoods."""
    def make(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)
        bmesh.ops.delete(bm, geom=[f for f in bm.faces if not keep(f.calc_center_median())], context='FACES')
    return make


def box(bm):
    bmesh.ops.create_cube(bm, size=2)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.25, segments=1, affect='EDGES')


# ---------- Orsola ----------
ORSOLA_BONES = {
    'root': ((0, 0, 0), (0, 0, 0.1), None),
    'torso': ((0, 0, 0.16), (0, 0, 0.7), 'root'),
    'head': ((0, 0, 0.84), (0, 0, 1.1), 'torso'),
    'arm-left': ((0.2, 0, 0.55), (0.24, 0, 0.42), 'torso'),
    'arm-right': ((-0.2, 0, 0.55), (-0.24, 0, 0.42), 'torso'),
    'leg-left': ((0.1, 0, 0.16), (0.1, 0, 0.04), 'root'),
    'leg-right': ((-0.1, 0, 0.16), (-0.1, 0, 0.04), 'root'),
}


def orsola_parts():
    brass, dark, light = (0.86, 0.62, 0.27), (0.60, 0.38, 0.17), (0.98, 0.82, 0.46)
    verdigris, moss, moss2 = (0.36, 0.66, 0.58), (0.35, 0.56, 0.27), (0.52, 0.70, 0.33)

    def bronze(co):
        # rain has turned the lip green, in uneven drips
        a = math.atan2(co.y, co.x)
        drip = 0.24 + 0.05 * math.sin(a * 3 + 1) + 0.03 * math.sin(a * 7)
        c = mix(verdigris, brass, (co.z - drip + 0.05) / 0.12)
        return mix(c, light, (co.z - 0.66) / 0.3 * 0.5)
    part(lathe([(0, 0.27), (0.2, 0.25), (0.27, 0.15), (0.325, 0.14), (0.335, 0.175), (0.3, 0.23), (0.262, 0.31), (0.236, 0.42),
                (0.222, 0.54), (0.212, 0.66), (0.19, 0.76), (0.14, 0.83), (0.07, 0.862), (0, 0.868)], 22), bronze, 'torso')
    for z, r, c in ((0.215, 0.312, dark), (0.4, 0.243, dark), (0.425, 0.239, light)):
        part(torus(1, 0.045, 22, 4), c, 'torso', loc=(0, 0, z), scale=(r, r, 0.2))
    # face: lamp eyes, spectacles, eyebrows of moss, a small smile
    for sx in (1, -1):
        part(sphere(12, 8), (1.0, 0.93, 0.72), 'torso', loc=(0.088 * sx, -0.196, 0.63), scale=(0.066, 0.034, 0.07))
        part(sphere(10, 6), EYE, 'torso', loc=(0.082 * sx, -0.222, 0.625), scale=(0.033, 0.018, 0.042))
        part(sphere(6, 4), WHITE, 'torso', loc=(0.073 * sx, -0.239, 0.645), scale=(0.012, 0.006, 0.013))
        part(torus(1, 0.13, 16, 4), dark, 'torso', loc=(0.09 * sx, -0.226, 0.628), scale=(0.08, 0.08, 0.08), rot=(PI / 2, 0, 0.22 * sx))
        part(sphere(8, 5), moss, 'torso', loc=(0.095 * sx, -0.2, 0.735), scale=(0.062, 0.026, 0.022), rot=(0, 0.28 * sx, 0.3 * sx))
        part(sphere(8, 5), (0.93, 0.50, 0.32), 'torso', loc=(0.15 * sx, -0.176, 0.535), scale=(0.036, 0.012, 0.022), rot=(0, 0, 0.65 * sx))
    part(torus(1, 0.2, 6, 4, arc=0.5), dark, 'torso', loc=(0, -0.236, 0.63), scale=(0.018, 0.018, 0.012), rot=(PI / 2, 0, 0))
    part(torus(1, 0.24, 10, 4, arc=0.5), EYE, 'torso', loc=(0, -0.229, 0.54), scale=(0.038, 0.014, 0.026), rot=(PI / 2, PI, 0))
    # moss on the shoulders and a creeper with two leaves
    for a, z, r, s, c in ((0.3, 0.745, 0.19, 0.06, moss), (0.75, 0.775, 0.17, 0.05, moss2), (2.7, 0.735, 0.195, 0.055, moss), (2.2, 0.79, 0.155, 0.045, moss2), (1.5, 0.75, 0.19, 0.065, moss)):
        part(ico(1), c, 'torso', loc=(r * math.cos(a), r * math.sin(a), z), scale=(s, s, s * 0.5))
    for a, z in ((0.05, 0.36), (0.2, 0.5), (3.2, 0.33)):
        part(sphere(8, 4), moss2, 'torso', loc=(0.265 * math.cos(a), 0.265 * math.sin(a), z), scale=(0.02, 0.05, 0.035), rot=(0.5, 0, a))
    # crown loop and nest, with a tuft of new leaves: they wobble with the head bone
    part(torus(1, 0.24, 12, 6), dark, 'head', loc=(0, 0, 0.89), scale=(0.075, 0.075, 0.075), rot=(PI / 2, 0, 0))
    straw = (0.66, 0.50, 0.29)
    part(lathe([(0, 0.93), (0.09, 0.935), (0.135, 0.965), (0.145, 1.0), (0.11, 1.005), (0.085, 0.975), (0, 0.965)], 12), straw, 'head')
    for i in range(9):
        a = i * 0.7
        part(cone(0.011, 0.004, 0.16, 4), mix(straw, (0.42, 0.30, 0.16), (i % 3) / 2), 'head', loc=(0.125 * math.cos(a), 0.125 * math.sin(a), 0.985 + (i % 2) * 0.012), rot=(PI / 2 + 0.3 * ((i % 3) - 1), 0, a + 0.4))
    for x, y in ((0.035, -0.02), (-0.03, 0.02)):
        part(sphere(8, 6), (0.72, 0.88, 0.90), 'head', loc=(x, y, 1.0), scale=(0.034, 0.034, 0.043))
    for sx in (1, -1):
        part(sphere(10, 5), moss2, 'head', loc=(0.06 * sx - 0.05, 0.07, 1.08), scale=(0.075, 0.035, 0.014), rot=(0, -0.7 * sx, 0.3))
    # the clapper hangs from the root: the bell sways, it does not
    part(cone(0.018, 0.018, 0.16, 6), dark, 'root', loc=(0, 0, 0.2))
    part(sphere(10, 7), dark, 'root', loc=(0, 0, 0.1), scale=(0.055, 0.055, 0.06))
    # little brass feet and mitten hands
    for sx, leg, arm in ((1, 'leg-left', 'arm-left'), (-1, 'leg-right', 'arm-right')):
        part(cone(0.03, 0.03, 0.12, 8), dark, leg, loc=(0.1 * sx, 0, 0.1))
        part(sphere(10, 6), brass, leg, loc=(0.105 * sx, -0.03, 0.035), scale=(0.062, 0.09, 0.042))
        part(sphere(8, 6), dark, arm, loc=(0.225 * sx, 0, 0.55), scale=(0.045, 0.045, 0.045))
        part(cone(0.03, 0.024, 0.17, 7), brass, arm, loc=(0.262 * sx, -0.005, 0.47), rot=(0, -0.45 * sx, 0))
        part(sphere(10, 7), light, arm, loc=(0.298 * sx, -0.012, 0.385), scale=(0.048, 0.045, 0.055))


def orsola_clips(rig):
    B.key_clip(rig, 'idle', 80, {
        0: P(torso={'rot': (0, 0, 3.5)}, head={'rot': (0, 0, -5)}, arm_left={'rot': (0, 0, 4)}, arm_right={'rot': (0, 0, -8)}),
        20: P(torso={'rot': (1.5, 0, 0)}, head={'rot': (2, 0, 2)}, arm_left={'rot': (0, 0, 6)}, arm_right={'rot': (0, 0, -6)}),
        40: P(torso={'rot': (0, 0, -3.5)}, head={'rot': (0, 0, 5)}, arm_left={'rot': (0, 0, 8)}, arm_right={'rot': (0, 0, -4)}),
        60: P(torso={'rot': (1.5, 0, 0)}, head={'rot': (2, 0, -2)}, arm_left={'rot': (0, 0, 6)}, arm_right={'rot': (0, 0, -6)}),
    })
    B.key_clip(rig, 'walk', 28, {
        0: P(torso={'rot': (2, 0, 7)}, leg_left={'rot': (24, 0, 0)}, leg_right={'rot': (-24, 0, 0)}),
        14: P(torso={'rot': (2, 0, -7)}, leg_left={'rot': (-24, 0, 0)}, leg_right={'rot': (24, 0, 0)}),
    })
    # the greeting is a peal: wide swings that die away
    peal = {0: P()}
    for i, (f, a) in enumerate(((7, 15), (16, -19), (26, 15), (36, -9), (45, 5))):
        s = 1 if a > 0 else -1
        peal[f] = P(root={'loc': (0, 0.02 if i < 3 else 0, 0)}, torso={'rot': (0, 0, a)}, head={'rot': (0, 0, -a * 1.3)},
                    arm_left={'rot': (0, 0, 95 if i < 3 else 30)}, arm_right={'rot': (0, 0, -95 if i < 3 else -30)},
                    leg_left={'rot': (0, 0, 4 * s)}, leg_right={'rot': (0, 0, 4 * s)})
    peal[54] = P()
    B.key_clip(rig, 'emote-yes', 54, peal, loop=False)
    B.key_clip(rig, 'interact-right', 24, {
        0: P(),
        8: P(torso={'rot': (7, -10, 0)}, head={'rot': (5, 0, 0)}, arm_right={'rot': (-85, 0, -15)}),
        15: P(torso={'rot': (5, -8, 0)}, arm_right={'rot': (-70, 0, -28)}),
        24: P(),
    }, loop=False)


# ---------- the Custodi ----------
CUSTODE_BONES = {
    'root': ((0, 0, 0), (0, 0, 0.1), None),
    'torso': ((0, 0, 0.2), (0, 0, 0.5), 'root'),
    'head': ((0, 0, 0.5), (0, 0, 0.95), 'torso'),
    'arm-left': ((0.13, 0, 0.47), (0.17, 0, 0.34), 'torso'),
    'arm-right': ((-0.13, 0, 0.47), (-0.17, 0, 0.34), 'torso'),
    'leg-left': ((0.07, 0, 0.22), (0.07, 0, 0.1), 'root'),
    'leg-right': ((-0.07, 0, 0.22), (-0.07, 0, 0.1), 'root'),
}
HEAD_Z = 0.7


def body(skin, coat, trousers, boots, hem=0.17, top=0.105, low=0.2, sleeve=None, blush=(0.93, 0.52, 0.45), eye=EYE):
    """The doll under every costume: legs, a bell-shaped coat, arms, a round head and a face."""
    sleeve = sleeve or coat
    for sx, leg, arm in ((1, 'leg-left', 'arm-left'), (-1, 'leg-right', 'arm-right')):
        part(cone(0.05, 0.055, 0.18, 8), trousers, leg, loc=(0.07 * sx, 0, 0.15))
        part(sphere(10, 6), boots, leg, loc=(0.075 * sx, -0.022, 0.045), scale=(0.062, 0.092, 0.05))
        part(sphere(8, 6), sleeve, arm, loc=(0.118 * sx, 0, 0.47), scale=(0.042, 0.042, 0.042))
        part(cone(0.048, 0.04, 0.17, 8), sleeve, arm, loc=(0.15 * sx, 0, 0.395), rot=(0, -0.4 * sx, 0))
        part(sphere(8, 6), skin, arm, loc=(0.187 * sx, -0.004, 0.305), scale=(0.04, 0.04, 0.045))
    part(lathe([(0, low + 0.01), (hem, low), (hem * 1.02, low + 0.03), ((hem + top) / 2, 0.38), (top * 1.12, 0.48), (top * 0.7, 0.535), (0, 0.55)], 16), coat, 'torso')
    part(sphere(18, 12), skin, 'head', loc=(0, 0, HEAD_Z), scale=(0.2, 0.185, 0.185))
    for sx in (1, -1):
        part(sphere(10, 6), eye, 'head', loc=(0.072 * sx, -0.169, HEAD_Z), scale=(0.029, 0.019, 0.042))
        part(sphere(6, 4), WHITE, 'head', loc=(0.064 * sx, -0.187, HEAD_Z + 0.019), scale=(0.011, 0.006, 0.012))
        part(sphere(8, 5), blush, 'head', loc=(0.118 * sx, -0.145, HEAD_Z - 0.05), scale=(0.034, 0.01, 0.02), rot=(0, 0, 0.7 * sx))
        part(sphere(8, 6), skin, 'head', loc=(0.198 * sx, 0.0, HEAD_Z - 0.01), scale=(0.022, 0.032, 0.04))
    part(sphere(8, 6), mix(skin, blush, 0.45), 'head', loc=(0, -0.187, HEAD_Z - 0.03), scale=(0.021, 0.02, 0.017))
    part(torus(1, 0.26, 8, 4, arc=0.5), EYE, 'head', loc=(0, -0.176, HEAD_Z - 0.07), scale=(0.024, 0.01, 0.016), rot=(PI / 2, PI, 0))


def hair(color, front=0.42, low=-0.35, puff=1.09):
    """Hair as a cap: open on the face, down to `low` at the back."""
    part(shell(lambda c: c.z > front or (c.y > -0.28 and c.z > low)), color, 'head', loc=(0, 0.006, HEAD_Z + 0.006), scale=(0.2 * puff, 0.187 * puff, 0.187 * puff))


def belt(color, r=0.145, z=0.33, buckle=(0.93, 0.76, 0.36)):
    part(torus(1, 0.1, 16, 5), color, 'torso', loc=(0, 0, z), scale=(r, r, 0.22))
    part(box, buckle, 'torso', loc=(0, -r * 1.06, z), scale=(0.022, 0.01, 0.02))


def glasses(color, r=0.052):
    for sx in (1, -1):
        part(torus(1, 0.14, 14, 4), color, 'head', loc=(0.073 * sx, -0.186, HEAD_Z), scale=(r, r, r), rot=(PI / 2, 0, 0.18 * sx))
    part(cone(0.007, 0.007, 0.05, 5), color, 'head', loc=(0, -0.197, HEAD_Z + 0.01), rot=(0, PI / 2, 0))


def book(color, bone, loc, rot=(0, 0, 0), s=1.0, page=(0.96, 0.92, 0.80)):
    part(box, page, bone, loc=loc, scale=(0.05 * s, 0.017 * s, 0.068 * s), rot=rot)
    for k in (1, -1):
        d = 0.018 * s * k
        a = rot[2]
        part(box, color, bone, loc=(loc[0] - math.sin(a) * d, loc[1] + math.cos(a) * d, loc[2]), scale=(0.057 * s, 0.005 * s, 0.075 * s), rot=rot)


def marco():
    yellow, hair_c = (0.98, 0.76, 0.20), (0.36, 0.23, 0.15)
    body((0.93, 0.73, 0.58), (0.88, 0.47, 0.20), (0.30, 0.38, 0.52), (0.36, 0.24, 0.17), sleeve=(0.95, 0.90, 0.80))
    hair(hair_c, front=0.5, low=-0.3)
    part(sphere(10, 5), hair_c, 'head', loc=(0, -0.19, HEAD_Z - 0.052), scale=(0.062, 0.02, 0.018))                    # moustache
    part(shell(lambda c: c.z > 0.0, 18, 10), yellow, 'head', loc=(0, 0.005, HEAD_Z + 0.075), scale=(0.232, 0.222, 0.19))  # helmet
    part(torus(1, 0.09, 18, 4), yellow, 'head', loc=(0, -0.018, HEAD_Z + 0.08), scale=(0.24, 0.245, 0.14))
    part(sphere(12, 6), (1.0, 0.86, 0.42), 'head', loc=(0, 0.005, HEAD_Z + 0.255), scale=(0.035, 0.17, 0.03))
    belt((0.42, 0.27, 0.16))
    for sx in (1, -1):
        part(box, (0.55, 0.36, 0.21), 'torso', loc=(0.135 * sx, -0.055, 0.295), scale=(0.032, 0.03, 0.04))
    part(cone(0.011, 0.011, 0.12, 6), (0.80, 0.60, 0.36), 'torso', loc=(-0.14, -0.06, 0.35))
    part(box, (0.62, 0.66, 0.72), 'torso', loc=(-0.14, -0.06, 0.41), scale=(0.035, 0.014, 0.016))
    book((0.25, 0.48, 0.55), 'arm-left', (0.2, -0.055, 0.32), rot=(0, 0, 0.3), s=1.05)


def chiara():
    green, hair_c = (0.42, 0.68, 0.45), (0.55, 0.26, 0.14)
    body((0.98, 0.83, 0.72), green, (0.93, 0.90, 0.82), (0.55, 0.36, 0.24), hem=0.2, top=0.1, low=0.12, sleeve=(0.97, 0.95, 0.88))
    part(torus(1, 0.09, 18, 5), (0.94, 0.90, 0.76), 'torso', loc=(0, 0, 0.145), scale=(0.198, 0.198, 0.2))
    belt((0.88, 0.58, 0.52), r=0.142, z=0.35)
    hair(hair_c, front=0.5, low=-0.45, puff=1.12)
    for i in range(6):                                                                                                   # the braid
        part(sphere(8, 6), mix(hair_c, (0.70, 0.36, 0.20), i % 2 * 0.5), 'head', loc=(0.05 + 0.022 * math.sin(i), 0.2 - i * 0.004, HEAD_Z - 0.06 - i * 0.055), scale=(0.046 - i * 0.003, 0.042 - i * 0.003, 0.04))
    part(sphere(8, 5), (0.95, 0.62, 0.65), 'head', loc=(0.05, 0.18, HEAD_Z - 0.38), scale=(0.03, 0.03, 0.022))
    petals = ((0.97, 0.60, 0.66), (1.0, 0.88, 0.50), (0.98, 0.97, 0.94), (0.74, 0.62, 0.93))
    for i in range(9):                                                                                                   # the flower crown
        a = i * 2 * PI / 9 - PI / 2
        x, y, z = 0.197 * math.cos(a), 0.187 * math.sin(a), HEAD_Z + 0.12
        part(sphere(8, 5), petals[i % 4], 'head', loc=(x, y, z), scale=(0.043, 0.043, 0.026), rot=(0.5 * math.sin(a), 0.5 * math.cos(a), 0))
        part(sphere(6, 4), (0.95, 0.70, 0.22), 'head', loc=(x * 1.08, y * 1.08, z + 0.02), scale=(0.015, 0.015, 0.013))
    part(torus(1, 0.09, 18, 4), (0.30, 0.55, 0.32), 'head', loc=(0, 0, HEAD_Z + 0.105), scale=(0.2, 0.19, 0.2))
    book((0.60, 0.40, 0.26), 'arm-left', (0.2, -0.05, 0.31), rot=(0, 0, 0.3), s=1.2)
    part(sphere(8, 4), (0.45, 0.72, 0.42), 'arm-left', loc=(0.2, -0.055, 0.41), scale=(0.018, 0.01, 0.045), rot=(0, 0.3, 0))


def nives():
    navy, silver = (0.18, 0.27, 0.44), (0.86, 0.89, 0.93)
    body((0.90, 0.72, 0.62), navy, (0.85, 0.84, 0.80), (0.20, 0.18, 0.22), hem=0.19, top=0.11, low=0.13)
    for z in (0.26, 0.34, 0.42):
        for sx in (1, -1):
            part(sphere(6, 4), (0.95, 0.78, 0.36), 'torso', loc=(0.035 * sx, -(0.183 - (z - 0.2) * 0.2), z), scale=(0.013, 0.01, 0.013))
    part(torus(1, 0.32, 14, 6), (0.80, 0.30, 0.28), 'torso', loc=(0, 0, 0.525), scale=(0.095, 0.095, 0.11))                 # scarf
    part(box, (0.80, 0.30, 0.28), 'torso', loc=(0.055, -0.118, 0.45), scale=(0.027, 0.012, 0.07), rot=(0.2, 0, 0.1))
    hair(silver, front=0.5, low=-0.75, puff=1.1)
    part(sphere(12, 8), silver, 'head', loc=(0, 0.13, HEAD_Z - 0.12), scale=(0.15, 0.085, 0.14))
    part(lathe([(0.185, 0), (0.19, 0.045), (0.235, 0.09), (0.215, 0.125), (0, 0.145)], 18), WHITE, 'head', loc=(0, 0.012, HEAD_Z + 0.1), rot=(0.12, 0, 0))
    part(torus(1, 0.1, 18, 4), navy, 'head', loc=(0, 0.005, HEAD_Z + 0.115), scale=(0.193, 0.188, 0.26), rot=(0.12, 0, 0))
    part(sphere(12, 5), navy, 'head', loc=(0, -0.185, HEAD_Z + 0.095), scale=(0.125, 0.07, 0.014), rot=(-0.3, 0, 0))
    part(sphere(8, 5), (0.95, 0.78, 0.36), 'head', loc=(0, -0.196, HEAD_Z + 0.15), scale=(0.026, 0.014, 0.026))
    gold = (0.93, 0.72, 0.30)                                                                                            # the key of the lighthouse
    part(torus(1, 0.24, 12, 5), gold, 'arm-right', loc=(-0.2, -0.045, 0.37), scale=(0.038, 0.038, 0.038), rot=(PI / 2, 0, 0))
    part(cone(0.011, 0.011, 0.16, 6), gold, 'arm-right', loc=(-0.2, -0.045, 0.255))
    for z in (0.19, 0.22):
        part(box, gold, 'arm-right', loc=(-0.178, -0.045, z), scale=(0.02, 0.009, 0.009))


def leo():
    red, teal = (0.72, 0.32, 0.15), (0.24, 0.46, 0.50)
    body((0.90, 0.68, 0.54), teal, (0.38, 0.32, 0.30), (0.25, 0.19, 0.17), hem=0.2, top=0.135, sleeve=(0.86, 0.80, 0.68))
    belt((0.35, 0.22, 0.15), r=0.178)
    for sx in (1, -1):
        part(box, (0.35, 0.22, 0.15), 'torso', loc=(0.075 * sx, -0.128, 0.43), scale=(0.017, 0.012, 0.09), rot=(-0.32, 0, 0))
    hair(red, front=0.55, low=-0.5, puff=1.08)
    # the beard: three soft lobes and a moustache
    part(sphere(14, 8), red, 'head', loc=(0, -0.115, HEAD_Z - 0.145), scale=(0.15, 0.095, 0.1))
    part(sphere(10, 6), mix(red, (0.90, 0.50, 0.26), 0.35), 'head', loc=(0, -0.135, HEAD_Z - 0.23), scale=(0.085, 0.06, 0.08))
    for sx in (1, -1):
        part(sphere(8, 6), red, 'head', loc=(0.125 * sx, -0.085, HEAD_Z - 0.09), scale=(0.075, 0.08, 0.09))
        part(sphere(8, 5), mix(red, (0.90, 0.50, 0.26), 0.35), 'head', loc=(0.043 * sx, -0.192, HEAD_Z - 0.057), scale=(0.05, 0.022, 0.02), rot=(0, 0.3 * sx, 0))
        # goggles pushed up on the forehead
        part(cone(0.055, 0.055, 0.045, 12), (0.80, 0.58, 0.28), 'head', loc=(0.065 * sx, -0.165, HEAD_Z + 0.125), rot=(PI / 2 - 0.5, 0, 0))
        part(sphere(10, 6), (0.55, 0.86, 0.92), 'head', loc=(0.065 * sx, -0.182, HEAD_Z + 0.135), scale=(0.043, 0.018, 0.043), rot=(-0.5, 0, 0))
    part(torus(1, 0.08, 18, 4), (0.30, 0.20, 0.15), 'head', loc=(0, 0.01, HEAD_Z + 0.115), scale=(0.205, 0.195, 0.24), rot=(0.05, 0, 0))
    steel = (0.68, 0.73, 0.80)                                                                                           # the spanner
    part(box, steel, 'torso', loc=(0, 0.165, 0.42), scale=(0.024, 0.014, 0.2), rot=(0, 0.75, 0))
    for k in (1, -1):
        part(torus(1, 0.34, 10, 5, arc=0.72), steel, 'torso', loc=(0.155 * k, 0.165, 0.42 + 0.165 * k), scale=(0.05, 0.05, 0.05), rot=(PI / 2, -0.3 + (PI if k < 0 else 0), 0))


def silvia():
    cape, moss = (0.23, 0.42, 0.30), (0.50, 0.66, 0.30)
    body((0.66, 0.45, 0.33), (0.62, 0.47, 0.30), (0.34, 0.28, 0.24), (0.36, 0.42, 0.24), sleeve=(0.36, 0.52, 0.36), blush=(0.76, 0.40, 0.32))
    hair((0.16, 0.11, 0.10), front=0.45, low=-0.4, puff=1.07)
    part(shell(lambda c: c.y > -0.5 and c.z > -0.75, 22, 14), cape, 'head', loc=(0, 0.03, HEAD_Z + 0.015), scale=(0.247, 0.225, 0.237))  # hood
    part(cone(0.085, 0.0, 0.2, 10), cape, 'head', loc=(0, 0.17, HEAD_Z + 0.2), rot=(-0.95, 0, 0))
    part(torus(1, 0.1, 20, 5), moss, 'head', loc=(0, -0.066, HEAD_Z + 0.015), scale=(0.226, 0.215, 0.16), rot=(PI / 2, 0, 0))
    part(shell(lambda c: c.y > -0.35 and c.z > -0.2, 18, 12), cape, 'torso', loc=(0, 0.02, 0.27), scale=(0.215, 0.19, 0.27))        # cape
    for a, z, s in ((1.1, 0.42, 0.045), (1.9, 0.36, 0.055), (0.6, 0.33, 0.04), (2.5, 0.42, 0.035)):
        part(ico(1), moss, 'torso', loc=(0.195 * math.cos(a), 0.02 + 0.175 * math.sin(a), z), scale=(s, s, s * 0.6))
    part(sphere(8, 6), (0.95, 0.76, 0.34), 'torso', loc=(0, -0.112, 0.49), scale=(0.024, 0.014, 0.024))
    iron = (0.28, 0.26, 0.27)                                                                                            # the lantern
    part(torus(1, 0.12, 12, 4), iron, 'arm-right', loc=(-0.2, -0.05, 0.285), scale=(0.035, 0.035, 0.035), rot=(PI / 2, 0, 0))
    part(cone(0.05, 0.02, 0.035, 8), iron, 'arm-right', loc=(-0.2, -0.05, 0.24))
    part(cone(0.04, 0.04, 0.08, 8), (1.0, 0.90, 0.52), 'arm-right', loc=(-0.2, -0.05, 0.185))
    part(cone(0.05, 0.045, 0.02, 8), iron, 'arm-right', loc=(-0.2, -0.05, 0.14))


def elena():
    wine, hair_c = (0.55, 0.24, 0.36), (0.24, 0.17, 0.16)
    body((0.86, 0.65, 0.50), wine, (0.30, 0.24, 0.30), (0.25, 0.17, 0.18), hem=0.18, top=0.1, low=0.1)
    part(lathe([(0.10, 0.47), (0.135, 0.505), (0.10, 0.545)], 14), (0.95, 0.90, 0.80), 'torso')
    part(torus(1, 0.09, 18, 4), (0.90, 0.72, 0.38), 'torso', loc=(0, 0, 0.125), scale=(0.18, 0.18, 0.2))
    hair(hair_c, front=0.42, low=-0.3, puff=1.1)
    part(sphere(12, 8), hair_c, 'head', loc=(0, 0.05, HEAD_Z + 0.245), scale=(0.1, 0.1, 0.09))                               # bun and pencil
    part(torus(1, 0.16, 12, 4), (0.90, 0.72, 0.38), 'head', loc=(0, 0.04, HEAD_Z + 0.18), scale=(0.07, 0.07, 0.07))
    part(cone(0.009, 0.009, 0.3, 6), (0.95, 0.76, 0.30), 'head', loc=(0, 0.05, HEAD_Z + 0.255), rot=(0, 1.15, 0.2))
    glasses((0.86, 0.66, 0.30), 0.056)
    for i, c in enumerate(((0.26, 0.47, 0.60), (0.80, 0.50, 0.24), (0.38, 0.56, 0.38))):                                    # an armful of books
        z = 0.315 + i * 0.042
        part(box, c, 'torso', loc=(0.004 * (i - 1), -0.185, z), scale=(0.088 - i * 0.006, 0.055, 0.02), rot=(0, 0, 0.12 * (i - 1)))
        part(box, (0.96, 0.92, 0.80), 'torso', loc=(0.004 * (i - 1), -0.19, z), scale=(0.083 - i * 0.006, 0.055, 0.012), rot=(0, 0, 0.12 * (i - 1)))


def tobia():
    blue, straw = (0.24, 0.46, 0.68), (0.93, 0.74, 0.36)

    def stripes(co):
        return WHITE if int(co.z / 0.036) % 2 else blue
    body((0.96, 0.79, 0.65), (0.97, 0.97, 0.95), (0.56, 0.44, 0.31), (0.60, 0.34, 0.22), hem=0.142, top=0.1, low=0.215, sleeve=stripes)
    for z in (0.25, 0.32, 0.39, 0.46):
        r = 0.143 - (z - 0.21) * 0.14
        part(torus(1, 0.05, 16, 4), blue, 'torso', loc=(0, 0, z), scale=(r, r, 0.36))
    part(torus(1, 0.3, 12, 5), (0.90, 0.36, 0.28), 'torso', loc=(0, 0, 0.525), scale=(0.085, 0.085, 0.08))                  # neckerchief
    for sx in (1, -1):
        part(cone(0.028, 0.0, 0.08, 6), (0.90, 0.36, 0.28), 'torso', loc=(0.025 * sx, -0.112, 0.475), rot=(PI, 0.3 * sx, 0))
    hair(straw, front=0.48, low=-0.2, puff=1.1)
    for i, (x, y, z, a) in enumerate(((0.03, -0.1, 0.2, 0.5), (-0.06, -0.08, 0.2, -0.6), (0.09, 0.0, 0.19, 0.9), (-0.02, 0.03, 0.225, -0.1), (-0.12, 0.03, 0.16, -1.1))):
        part(cone(0.05, 0.0, 0.13, 7), mix(straw, (1.0, 0.86, 0.55), i % 2 * 0.6), 'head', loc=(x, y, HEAD_Z + z), rot=(0.35, a, 0))
    for sx in (1, -1):
        part(sphere(5, 3), (0.83, 0.56, 0.42), 'head', loc=(0.045 * sx, -0.183, HEAD_Z - 0.035), scale=(0.007, 0.004, 0.007))
    # the rolled map on his back
    paper = (0.95, 0.87, 0.66)
    part(cone(0.036, 0.036, 0.36, 10), paper, 'torso', loc=(0, 0.14, 0.4), rot=(0, 0.75, 0))
    part(torus(1, 0.16, 10, 4), (0.80, 0.30, 0.26), 'torso', loc=(0, 0.14, 0.4), scale=(0.039, 0.039, 0.06), rot=(0, 0.75, 0))
    part(torus(1, 0.07, 18, 4), (0.55, 0.36, 0.22), 'torso', loc=(0, 0.005, 0.385), scale=(0.15, 0.142, 0.16), rot=(0, 0.75, 0))


CUSTODI = {'marco': marco, 'chiara': chiara, 'nives': nives, 'leo': leo, 'silvia': silvia, 'elena': elena, 'tobia': tobia}


def corpo_material():
    corpo, nucleo = B.make_materials()
    bpy.data.materials.remove(nucleo)
    return corpo


def export(objs, name, animations):
    out = os.path.join(HERE, name + '.raw.glb')
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_animations=animations,
                              export_animation_mode='ACTIONS', export_skins=True, export_vertex_color='MATERIAL',
                              export_all_vertex_colors=False, export_apply=False, export_yup=True,
                              export_force_sampling=True, export_frame_step=2)
    print('CAST GLB', name, os.path.getsize(out), 'bytes')


def triangles(mesh):
    return sum(len(p.vertices) - 2 for p in mesh.data.polygons)


def recalc(mesh):
    """Every part is closed or an open shell: make the outsides face out."""
    bm = bmesh.new()
    bm.from_mesh(mesh.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh.data)
    bm.free()


def line_up(path):
    """Everybody in a row, in front of the camera (for the report, not used by the game)."""
    B.reset()
    corpo = corpo_material()
    corpo.use_backface_culling = True
    x = -2.1
    for name, make, bones in [('orsola', orsola_parts, ORSOLA_BONES)] + [(k, f, CUSTODE_BONES) for k, f in CUSTODI.items()]:
        make()
        rig = B.make_rig(name, bones)
        recalc(B.make_mesh(rig, corpo, None, name))
        rig.location.x = x
        rig.rotation_euler.z = 0.35
        x += 0.6
    B.PARTS.clear()
    sc = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=12)
    gm = bpy.data.materials.new('ground')
    gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.25, 0.42, 0.28, 1)
    bpy.context.object.data.materials.append(gm)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.location = (0, -6.6, 2.1)
    cam.rotation_euler = (math.radians(76.5), 0, 0)
    cam.data.lens = 48
    sc.camera = cam
    for n, kind, e, loc, rot in (('sun', 'SUN', 3.2, (0, 0, 5), (0.8, 0.2, 0.4)), ('fill', 'AREA', 90, (-2, -4, 3), (0.9, 0, -0.4))):
        o = bpy.data.objects.new(n, bpy.data.lights.new(n, kind))
        o.data.energy = e
        o.location = loc
        o.rotation_euler = rot
        sc.collection.objects.link(o)
    w = bpy.data.worlds.new('w')
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = (0.62, 0.74, 0.72, 1)
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
    sc.world = w
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = 1600, 520
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def main():
    B.reset()
    corpo = corpo_material()
    orsola_parts()
    rig = B.make_rig('orsola', ORSOLA_BONES)
    mesh = B.make_mesh(rig, corpo, None, 'orsola')
    recalc(mesh)
    print('CAST TRIS orsola', triangles(mesh))
    orsola_clips(rig)
    export([rig, mesh], 'orsola', True)

    B.reset()
    corpo = corpo_material()
    objs = []
    for name, make in CUSTODI.items():
        make()
        rig = B.make_rig(name, CUSTODE_BONES)
        mesh = B.make_mesh(rig, corpo, None, name)
        recalc(mesh)
        print('CAST TRIS', name, triangles(mesh))
        objs += [rig, mesh]
    export(objs, 'custodi', False)
    if PREVIEW:
        line_up(PREVIEW)


if __name__ == '__main__':
    main()

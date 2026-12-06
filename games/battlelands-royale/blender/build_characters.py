"""Battlelands Royale - characters, animations, bullets and impact effects, built headless in Blender.

    blender -b --factory-startup --python-exit-code 1 -P blender/build_characters.py -- models/

Writes models/characters.json (see scripts/build-models.mjs, which also checks the budgets).

Everything is modelled in Blender (Z up, characters face -Y) and converted on export to the game's
three.js axes (x right, y up, z forward = Blender -Y). The character is a rigid-part rig - hips,
torso+head, two arms, two legs and a gun - parented as Blender objects and animated with real
keyframes (one global timeline, one block of frames per clip). Each clip is then sampled per frame
into local translation + quaternion tracks, so the game needs no glTF loader or skinning: it just
poses six small meshes per character.

Colours live in per-triangle vertex colours. Two sentinel colours mark the team-coloured areas
(jacket / bandana ...); the game swaps them for each skin colour when it builds the geometry.
"""
import base64
import json
import math
import os
import sys
from array import array

import bmesh
import bpy
from mathutils import Matrix, Euler, Vector

TEAM = (255, 0, 255)       # replaced at runtime by the skin colour
TEAM_DARK = (128, 0, 128)  # replaced by a darker shade of the skin colour
FPS = 24
QUANT = 4096               # int16 positions: 1/4096 unit steps, +-8 units range

# Blender (x right, y back, z up)  ->  three.js (x right, y up, z forward)
TO_THREE = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))
TO_THREE_INV = TO_THREE.inverted()


def hexrgb(h):
    return ((h >> 16) & 255, (h >> 8) & 255, h & 255)


def rot(x=0.0, y=0.0, z=0.0):
    return Euler((x, y, z)).to_matrix().to_4x4()


def trans(x=0.0, y=0.0, z=0.0):
    return Matrix.Translation((x, y, z))


def scale(x=1.0, y=1.0, z=1.0):
    return Matrix.Diagonal((x, y, z, 1.0))


# --------------------------------------------------------------------------- geometry

class Piece:
    """A bag of coloured primitives that exports as one flat-shaded triangle soup."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.ci = self.bm.faces.layers.int.new("ci")
        self.palette = [None]

    def _tag(self, verts, color):
        if color not in self.palette:
            self.palette.append(color)
        idx = self.palette.index(color)
        vs = set(verts)
        for f in self.bm.faces:
            if f[self.ci] == 0 and all(v in vs for v in f.verts):
                f[self.ci] = idx

    def sphere(self, c, r, color, seg=8, rings=5):
        m = trans(*c) @ scale(*r)
        res = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0, matrix=m)
        self._tag(res["verts"], color)

    def box(self, c, s, color, rz=0.0, rx=0.0):
        m = trans(*c) @ rot(rx, 0, rz) @ scale(s[0], s[1], s[2])
        res = bmesh.ops.create_cube(self.bm, size=1.0, matrix=m)
        self._tag(res["verts"], color)

    def cyl(self, c, r1, r2, h, color, seg=8, rx=0.0, ry=0.0, rz=0.0, caps=True):
        """Cone frustum along local Z (r1 at -h/2, r2 at +h/2)."""
        m = trans(*c) @ rot(rx, ry, rz)
        res = bmesh.ops.create_cone(self.bm, cap_ends=caps, cap_tris=False, segments=seg,
                                    radius1=r1, radius2=r2, depth=h, matrix=m)
        self._tag(res["verts"], color)

    def tris(self):
        """Triangles as ([9 floats three-space positions], (r,g,b))."""
        bm = self.bm.copy()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        ci = bm.faces.layers.int["ci"]
        out = []
        for f in bm.faces:
            col = self.palette[f[ci]] if f[ci] else (255, 255, 255)
            pts = []
            for v in f.verts:
                p = TO_THREE @ v.co
                pts += [p.x, p.y, p.z]
            out.append((pts, col))
        bm.free()
        return out

    def to_object(self, name, parent=None):
        mesh = bpy.data.meshes.new(name)
        bm = self.bm.copy()
        bm.to_mesh(mesh)
        bm.free()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        if parent:
            obj.parent = parent
        return obj


def pack(pieces_tris):
    """Pack triangles into base64 int16 positions + uint8 colours."""
    pos = array("h")
    col = array("B")
    for pts, c in pieces_tris:
        for v in pts:
            q = int(round(v * QUANT))
            assert -32768 <= q <= 32767, "model too large for int16 quantisation"
            pos.append(q)
        for _ in range(3):
            col.extend(c)
    return {
        "count": len(pos) // 3,
        "pos": base64.b64encode(pos.tobytes()).decode("ascii"),
        "col": base64.b64encode(col.tobytes()).decode("ascii"),
    }


# --------------------------------------------------------------------------- character pieces

SKIN = hexrgb(0xFFDBAC)
BELT = hexrgb(0x4E342E)
PANTS = hexrgb(0x37474F)
BOOT = hexrgb(0x212121)
GLOVE = hexrgb(0x3E2723)
EYE = hexrgb(0x111111)
GUNMETAL = hexrgb(0x333333)
GUNLIGHT = hexrgb(0x5A5F63)
WOOD = hexrgb(0x6D4C41)


def build_torso(variant):
    p = Piece("torso_" + variant)
    # jacket: chest + waist
    p.sphere((0, 0, 1.45), (0.54, 0.38, 0.5), TEAM, 8, 5)
    p.sphere((0, 0, 1.15), (0.46, 0.34, 0.36), TEAM_DARK if variant == "gunner" else TEAM, 8, 4)
    p.cyl((0, 0, 1.02), 0.47, 0.47, 0.12, BELT, 8)
    p.box((0, -0.36, 1.02), (0.16, 0.05, 0.1), hexrgb(0xFFD54F))                # belt buckle (front)
    # head
    p.sphere((0, 0, 2.03), (0.46, 0.43, 0.43), SKIN, 8, 6)
    p.sphere((-0.15, -0.37, 2.07), (0.075, 0.05, 0.085), EYE, 5, 4)
    p.sphere((0.15, -0.37, 2.07), (0.075, 0.05, 0.085), EYE, 5, 4)
    p.box((0, -0.41, 1.93), (0.14, 0.03, 0.035), hexrgb(0xC98F6C))             # mouth
    if variant == "player":
        p.cyl((0, 0, 2.38), 0.52, 0.32, 0.3, hexrgb(0x1565C0), 8)               # cap
        p.box((0, -0.46, 2.27), (0.5, 0.34, 0.06), hexrgb(0x0D47A1))            # brim
        p.sphere((0, 0.34, 1.5), (0.3, 0.14, 0.34), hexrgb(0x546E7A), 6, 4)       # light pack
    elif variant == "bare":
        p.sphere((0, 0.03, 2.2), (0.47, 0.45, 0.27), hexrgb(0x5D4037), 8, 5)      # short hair
    elif variant == "rusher":
        p.cyl((0, 0, 2.28), 0.47, 0.47, 0.12, TEAM, 8)                           # bandana
        p.box((0.22, 0.42, 2.26), (0.14, 0.08, 0.2), TEAM, rz=0.5)               # knot tails
        for i, x in enumerate((-0.2, 0.0, 0.2)):                                  # spiky hair
            p.cyl((x, 0.02, 2.5 - abs(x) * 0.4), 0.13, 0.0, 0.34, hexrgb(0x3E2723), 5, rx=-0.15 * (i - 1), ry=0.0)
        p.box((0, -0.43, 2.07), (0.5, 0.05, 0.09), hexrgb(0x212121))              # eye stripe
        p.cyl((0.0, 0.0, 1.62), 0.55, 0.62, 0.16, TEAM_DARK, 8)                  # shoulder yoke
    elif variant == "gunner":
        p.sphere((0, 0, 2.22), (0.5, 0.48, 0.34), hexrgb(0x556B2F), 8, 5)        # helmet dome
        p.cyl((0, 0, 2.17), 0.5, 0.52, 0.1, TEAM, 8)                              # team band
        p.box((0, -0.42, 1.93), (0.3, 0.06, 0.1), hexrgb(0x263238))               # chin strap
        p.box((0, 0.38, 1.4), (0.52, 0.22, 0.62), hexrgb(0x6B5B3A))               # backpack
        p.box((0, 0.5, 1.5), (0.4, 0.08, 0.3), hexrgb(0x4E4330))
    else:  # sniper
        p.cyl((0, 0, 2.3), 0.9, 0.9, 0.06, hexrgb(0x6B7A3A), 10)                  # wide boonie brim
        p.cyl((0, 0, 2.43), 0.5, 0.36, 0.28, hexrgb(0x6B7A3A), 8)
        p.cyl((0, 0, 2.31), 0.5, 0.5, 0.07, TEAM_DARK, 8)
        p.box((0, -0.4, 2.1), (0.62, 0.08, 0.14), hexrgb(0x1B1B1B))               # goggles strap
        p.sphere((-0.15, -0.44, 2.1), (0.1, 0.05, 0.1), hexrgb(0x80DEEA), 6, 4)   # lenses
        p.sphere((0.15, -0.44, 2.1), (0.1, 0.05, 0.1), hexrgb(0x80DEEA), 6, 4)
        p.sphere((0, -0.2, 1.74), (0.34, 0.26, 0.17), TEAM_DARK, 7, 4)            # scarf
        p.box((0, 0.4, 1.45), (0.42, 0.2, 0.8), hexrgb(0x4E4330))                 # rucksack
    # modelled in world heights; the torso object's pivot is the waist, so move everything down to it
    bmesh.ops.translate(p.bm, vec=(0, 0, -WORLD["torso"][2]), verts=p.bm.verts)
    return p


def build_arm(side):
    """Arm hanging down from the shoulder pivot; side +1 = gun hand."""
    p = Piece("arm_" + ("r" if side > 0 else "l"))
    p.cyl((0, 0, -0.3), 0.18, 0.15, 0.62, TEAM, 7)       # sleeve
    p.cyl((0, 0, -0.64), 0.15, 0.12, 0.14, TEAM_DARK, 7)  # cuff
    p.sphere((0, 0, -0.76), (0.15, 0.15, 0.15), GLOVE, 6, 4)
    p.sphere((0, 0, 0.02), (0.2, 0.2, 0.2), TEAM, 6, 4)  # shoulder ball
    return p


def build_leg():
    p = Piece("leg")
    p.cyl((0, 0, -0.4), 0.21, 0.17, 0.8, PANTS, 7)
    p.box((0, -0.08, -0.9), (0.34, 0.5, 0.24), BOOT)
    p.box((0, -0.08, -0.79), (0.3, 0.28, 0.06), hexrgb(0x424242))
    return p


def build_gun():
    """Held in the right hand; local forward is -Y, up is +Z, grip at the origin."""
    p = Piece("gun")
    p.box((0, -0.2, 0.0), (0.13, 0.62, 0.17), GUNMETAL)         # receiver
    p.cyl((0, -0.66, 0.03), 0.04, 0.04, 0.5, GUNLIGHT, 6, rx=math.pi / 2)  # barrel
    p.box((0, -0.97, 0.03), (0.07, 0.07, 0.07), GUNLIGHT)       # muzzle brake
    p.box((0, 0.2, -0.02), (0.1, 0.3, 0.2), WOOD)               # stock
    p.box((0, -0.12, -0.2), (0.09, 0.16, 0.26), GUNMETAL)       # magazine
    p.box((0, -0.05, -0.14), (0.07, 0.1, 0.16), GUNLIGHT)       # grip
    p.box((0, -0.28, 0.12), (0.05, 0.1, 0.07), GUNLIGHT)        # sight
    return p


# --------------------------------------------------------------------------- effect props

def build_props():
    props = {}
    n = 6

    # tracer: a hot core with a long fading comet tail (additive in game, so black = invisible)
    p = Piece("bullet")
    p.sphere((0, 0, 0), (0.1, 0.22, 0.1), (255, 250, 220), 6, 4)
    for i in range(6):
        t = i / 6
        c = int(255 * (1 - t) ** 1.6)
        r1 = 0.1 * (1 - t) + 0.01
        r2 = 0.1 * (1 - (i + 1) / 6) + 0.01
        p.cyl((0, 0.15 + (i + 0.5) * 0.28, 0), r1, r2, 0.28, (c, int(c * 0.85), int(c * 0.45)), n, rx=-math.pi / 2, caps=False)
    props["bullet"] = p

    # rocket body (lit-looking vertex colours) and its flame (additive)
    p = Piece("rocket")
    p.cyl((0, 0.0, 0), 0.16, 0.16, 0.8, hexrgb(0x546E7A), 8, rx=math.pi / 2)
    p.cyl((0, -0.55, 0), 0.16, 0.0, 0.3, hexrgb(0xE53935), 8, rx=math.pi / 2)
    p.cyl((0, 0.36, 0), 0.19, 0.19, 0.08, hexrgb(0x263238), 8, rx=math.pi / 2)
    for a in range(3):
        ang = a * math.tau / 3
        p.box((math.cos(ang) * 0.2, 0.34, math.sin(ang) * 0.2), (0.04, 0.26, 0.2), hexrgb(0xFFB300), rz=ang)
    props["rocket"] = p
    p = Piece("flame")
    for i in range(5):
        t = i / 5
        c = int(255 * (1 - t) ** 1.3)
        p.cyl((0, 0.45 + (i + 0.5) * 0.3, 0), 0.17 * (1 - t) + 0.02, 0.17 * (1 - (i + 1) / 5) + 0.02, 0.3,
              (c, int(c * 0.6), int(c * 0.2)), 7, rx=-math.pi / 2, caps=False)
    props["flame"] = p

    # muzzle flash: crossed spikes (additive)
    p = Piece("flash")
    p.cyl((0, -0.35, 0), 0.0, 0.2, 0.7, (255, 235, 150), 6, rx=-math.pi / 2)
    p.cyl((0, -0.12, 0), 0.22, 0.0, 0.24, (255, 140, 40), 6, rx=-math.pi / 2)
    p.box((0, -0.25, 0), (0.7, 0.5, 0.02), (255, 190, 80))
    p.box((0, -0.25, 0), (0.02, 0.5, 0.7), (255, 190, 80))
    p.sphere((0, 0, 0), (0.17, 0.17, 0.17), (255, 255, 230), 6, 4)
    props["flash"] = p

    # shard particle (sparks, debris)
    p = Piece("spark")
    p.cyl((0, 0.1, 0), 0.0, 0.07, 0.2, (255, 255, 255), 4, rx=math.pi / 2)
    p.cyl((0, -0.1, 0), 0.07, 0.0, 0.2, (255, 220, 160), 4, rx=math.pi / 2)
    props["spark"] = p

    # flat ring for shockwaves / hit rings
    p = Piece("ring")
    p.cyl((0, 0, 0), 1.0, 1.0, 0.06, (255, 255, 255), 14, rx=math.pi / 2, caps=False)
    p.cyl((0, 0, 0), 0.82, 0.82, 0.06, (255, 255, 255), 14, rx=math.pi / 2, caps=False)
    p.cyl((0, 0.03, 0), 0.82, 1.0, 0.0001, (255, 255, 255), 14, rx=math.pi / 2, caps=False)
    props["ring"] = p

    # explosion fireball + smoke puff
    p = Piece("blast")
    p.sphere((0, 0, 0), (1, 1, 1), (255, 200, 90), 8, 5)
    p.sphere((0, 0, 0), (0.7, 0.7, 0.7), (255, 255, 220), 7, 4)
    props["blast"] = p
    p = Piece("puff")
    p.sphere((0, 0, 0), (1, 0.8, 1), (255, 255, 255), 7, 4)
    props["puff"] = p
    return props


# --------------------------------------------------------------------------- rig + animation

PART_ORDER = ["hips", "torso", "armL", "armR", "gun", "legL", "legR"]
PARENT = {"hips": None, "torso": "hips", "armL": "torso", "armR": "torso", "gun": "armR", "legL": "hips", "legR": "hips"}
# rest pivot positions in Blender world space (x right, y back, z up); local = world - parent's world
WORLD = {
    "hips": (0, 0, 1.0), "torso": (0, 0, 1.0), "armL": (-0.62, 0, 1.62), "armR": (0.62, 0, 1.62),
    "gun": (0.62, 0, 0.86), "legL": (-0.25, 0, 0.98), "legR": (0.25, 0, 0.98),
}
GUN_REST_ROT = (math.pi / 2, 0, 0)     # gun points along the arm (see module notes)
ANIMATED = ["hips", "torso", "armL", "armR", "legL", "legR"]
UPPER = ["torso", "armL", "armR"]


def local_rest(name):
    w = Vector(WORLD[name])
    par = PARENT[name]
    if par:
        w = w - Vector(WORLD[par])
    return w


def make_rig(variant_pieces):
    objs = {}
    for name in PART_ORDER:
        if name == "hips":
            o = bpy.data.objects.new("hips", None)
            bpy.context.scene.collection.objects.link(o)
        else:
            o = None
        objs[name] = o
    # mesh parts
    objs["torso"] = variant_pieces["torso_gunner"].to_object("torso")
    objs["armL"] = variant_pieces["armL"].to_object("armL")
    objs["armR"] = variant_pieces["armR"].to_object("armR")
    objs["gun"] = variant_pieces["gun"].to_object("gun")
    objs["legL"] = variant_pieces["leg"].to_object("legL")
    objs["legR"] = variant_pieces["leg"].to_object("legR")
    for name in PART_ORDER:
        par = PARENT[name]
        if par:
            objs[name].parent = objs[par]
        objs[name].location = local_rest(name)
        objs[name].rotation_mode = "XYZ"
        objs[name].animation_data_create()
    objs["gun"].rotation_euler = GUN_REST_ROT
    return objs


class Pose:
    def __init__(self):
        self.d = {}

    def set(self, part, loc=(0, 0, 0), rot=(0, 0, 0)):
        self.d[part] = (loc, rot)
        return self


def s(t, f=1.0, ph=0.0):
    return math.sin((t * f + ph) * math.tau)


def c(t, f=1.0, ph=0.0):
    return math.cos((t * f + ph) * math.tau)


def ease(x):
    x = max(0.0, min(1.0, x))
    return x * x * (3 - 2 * x)


def tri(x, peak):
    """0 -> 1 at `peak` -> 0 over x in [0,1]."""
    return ease(x / peak) if x < peak else 1 - ease((x - peak) / (1 - peak))


AIM_R = -math.pi / 2     # right arm raised to point the gun forward (see GUN_REST_ROT)
CARRY_R = -0.95          # gun carried low in front of the hip


def clip_idle(t):
    return {
        "hips": ((0, 0, 0.02 * s(t, 2)), (0, 0, 0)),
        "torso": ((0, 0, 0), (0.025 * s(t, 2), 0, 0.03 * s(t))),
        "armL": ((0, 0, 0), (0.05 * s(t, 2, 0.25), 0, 0.12 + 0.03 * s(t, 2))),
        "armR": ((0, 0, 0), (CARRY_R + 0.04 * s(t, 2, 0.25), 0, -0.1)),
        "legL": ((0, 0, 0), (0, 0, 0.03)),
        "legR": ((0, 0, 0), (0, 0, -0.03)),
    }


def clip_walk(t):
    sw = s(t)
    return {
        "hips": ((0.02 * s(t), 0, 0.055 * abs(c(t)) - 0.02), (0, 0, 0.06 * sw)),
        "torso": ((0, 0, 0), (0.05, 0, -0.1 * sw)),
        "armL": ((0, 0, 0), (0.55 * sw, 0, 0.12)),
        "armR": ((0, 0, 0), (CARRY_R - 0.12 * sw, 0, -0.12)),
        "legL": ((0, 0, 0), (-0.62 * sw, 0, 0.02)),
        "legR": ((0, 0, 0), (0.62 * sw, 0, -0.02)),
    }


def clip_run(t):
    sw = s(t)
    return {
        "hips": ((0.03 * s(t), 0, 0.12 * abs(c(t)) - 0.06), (0, 0, 0.1 * sw)),
        "torso": ((0, 0, 0), (0.28, 0, -0.16 * sw)),
        "armL": ((0, 0, 0), (1.0 * sw, 0, 0.1)),
        "armR": ((0, 0, 0), (CARRY_R - 0.25 * sw, 0, -0.1)),
        "legL": ((0, 0, 0), (-1.0 * sw, 0, 0.02)),
        "legR": ((0, 0, 0), (1.0 * sw, 0, -0.02)),
    }


def clip_aim(t):
    br = s(t, 1)
    return {
        "torso": ((0, 0, 0), (0.02 * br, 0, -0.18)),
        "armL": ((0, 0, 0), (-1.38 + 0.02 * br, 0, 0.5)),
        "armR": ((0, 0, 0), (AIM_R + 0.015 * br, 0, -0.08)),
    }


def clip_shoot(t):
    k = tri(t, 0.25)    # 0 -> 1 quickly, then eases back
    return {
        "torso": ((0, 0.05 * k, 0), (-0.14 * k, 0, -0.18 + 0.05 * k)),
        "armL": ((0, 0.05 * k, 0), (-1.38 - 0.18 * k, 0, 0.5)),
        "armR": ((0, 0.12 * k, 0), (AIM_R - 0.24 * k, 0, -0.08)),
    }


def clip_punch(t):
    wind = tri(min(t / 0.35, 1.0), 1.0) if t < 0.35 else 0.0
    hit = tri((t - 0.3) / 0.7, 0.3) if t >= 0.3 else 0.0
    return {
        "hips": ((0, -0.1 * hit, 0), (0, 0, -0.15 * hit + 0.15 * wind)),
        "torso": ((0, 0, 0), (0.1 * hit, 0, -0.5 * hit + 0.4 * wind)),
        "armR": ((0, -0.12 * hit, 0), (0.7 * wind - 1.55 * hit, 0, -0.3 * hit)),
        "armL": ((0, 0, 0), (-0.4 * hit, 0, 0.5)),
        "legL": ((0, 0, 0), (0.35 * hit, 0, 0)),
        "legR": ((0, 0, 0), (-0.35 * hit, 0, 0)),
    }


def clip_hit_front(t):
    k = tri(t, 0.22)
    k2 = tri(t, 0.4)
    return {
        "hips": ((0, 0.22 * k, -0.1 * k2), (-0.12 * k, 0, 0.14 * k)),
        "torso": ((0, 0, 0), (-0.5 * k, 0, 0.22 * k)),
        "armL": ((0, 0, 0), (-0.9 * k - 0.1, 0, 0.9 * k + 0.12)),
        "armR": ((0, 0, 0), (-0.8 * k + CARRY_R * (1 - k), 0, -0.9 * k - 0.1)),
        "legL": ((0, 0, 0), (0.35 * k, 0, 0.12 * k)),
        "legR": ((0, 0, 0), (-0.3 * k, 0, -0.12 * k)),
    }


def clip_hit_back(t):
    k = tri(t, 0.22)
    k2 = tri(t, 0.4)
    return {
        "hips": ((0, -0.2 * k, -0.1 * k2), (0.1 * k, 0, -0.14 * k)),
        "torso": ((0, 0, 0), (0.55 * k, 0, -0.2 * k)),
        "armL": ((0, 0, 0), (0.9 * k, 0, 0.7 * k + 0.12)),
        "armR": ((0, 0, 0), (0.7 * k + CARRY_R * (1 - k), 0, -0.7 * k - 0.1)),
        "legL": ((0, 0, 0), (-0.3 * k, 0, 0.1 * k)),
        "legR": ((0, 0, 0), (0.35 * k, 0, -0.1 * k)),
    }


def clip_death(t):
    e = ease(t / 0.8) if t < 0.8 else 1.0
    bounce = 0.04 * math.sin(max(0, t - 0.7) * 3.14159 * 5) * (1 - t) if t > 0.7 else 0.0
    return {
        "hips": ((0, 0.55 * e, -0.64 * e + bounce), (-1.52 * e, 0, 0.0)),
        "torso": ((0, 0, 0), (-0.05 * e, 0, 0.2 * e)),
        "armL": ((0, 0, 0), (-0.5 * e, 0, 1.25 * e + 0.12 * (1 - e))),
        "armR": ((0, 0, 0), (-0.2 * e + CARRY_R * (1 - e), 0, -1.2 * e)),
        "legL": ((0, 0, 0), (-0.25 * e, 0, 0.35 * e)),
        "legR": ((0, 0, 0), (0.15 * e, 0, -0.45 * e)),
    }


CLIPS = [
    # name, function, frames, loop, parts animated
    ("idle", clip_idle, 36, True, ANIMATED),
    ("walk", clip_walk, 20, True, ANIMATED),
    ("run", clip_run, 14, True, ANIMATED),
    ("aim", clip_aim, 24, True, UPPER),
    ("shoot", clip_shoot, 9, False, UPPER),
    ("punch", clip_punch, 11, False, ["hips", "torso", "armL", "armR", "legL", "legR"]),
    ("hit_front", clip_hit_front, 13, False, ANIMATED),
    ("hit_back", clip_hit_back, 13, False, ANIMATED),
    ("death", clip_death, 24, False, ANIMATED),
]


def key_clips(objs):
    """Keyframes every clip into one timeline (one block of frames each) as real Blender animation."""
    frame = 1
    ranges = {}
    for name, fn, frames, loop, parts in CLIPS:
        ranges[name] = frame
        for i in range(frames):
            t = i / frames if loop else (i / (frames - 1))
            pose = fn(t)
            for part in parts:
                loc, r = pose.get(part, ((0, 0, 0), (0, 0, 0)))
                o = objs[part]
                base = local_rest(part)
                o.location = (base.x + loc[0], base.y + loc[1], base.z + loc[2])
                o.rotation_euler = r
                o.keyframe_insert("location", frame=frame + i)
                o.keyframe_insert("rotation_euler", frame=frame + i)
        frame += frames + 2
    return ranges, frame


def sample_clips(objs, ranges):
    scene = bpy.context.scene
    clips = {}
    for name, fn, frames, loop, parts in CLIPS:
        start = ranges[name]
        tracks = {}
        for part in parts:
            data = array("f")
            for i in range(frames):
                scene.frame_set(start + i)
                m = TO_THREE @ objs[part].matrix_basis @ TO_THREE_INV
                loc, q, _ = m.decompose()
                data.extend([loc.x, loc.y, loc.z, q.x, q.y, q.z, q.w])
            tracks[part] = base64.b64encode(data.tobytes()).decode("ascii")
        clips[name] = {"fps": FPS, "frames": frames, "loop": loop, "tracks": tracks}
    return clips


def rest_transforms(objs, ranges):
    scene = bpy.context.scene
    scene.frame_set(ranges["idle"])
    out = {}
    for name in PART_ORDER:
        m = TO_THREE @ objs[name].matrix_basis @ TO_THREE_INV
        loc, q, _ = m.decompose()
        out[name] = {"parent": PARENT[name], "pos": [round(loc.x, 4), round(loc.y, 4), round(loc.z, 4)],
                     "quat": [round(q.x, 5), round(q.y, 5), round(q.z, 5), round(q.w, 5)]}
    return out


def main():
    out_dir = sys.argv[sys.argv.index("--") + 1]
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS

    torsos = {v: build_torso(v) for v in ("player", "rusher", "gunner", "sniper", "bare")}
    pieces = {"torso_gunner": torsos["gunner"], "armL": build_arm(-1), "armR": build_arm(1), "leg": build_leg(), "gun": build_gun()}

    objs = make_rig(pieces)
    ranges, end = key_clips(objs)
    scene.frame_start, scene.frame_end = 1, end
    clips = sample_clips(objs, ranges)
    rest = rest_transforms(objs, ranges)

    meshes = {}
    for v, t in torsos.items():
        meshes["torso_" + v] = pack(t.tris())
    meshes["armL"] = pack(pieces["armL"].tris())
    meshes["armR"] = pack(pieces["armR"].tris())
    meshes["leg"] = pack(pieces["leg"].tris())
    meshes["gun"] = pack(pieces["gun"].tris())
    props = {name: pack(piece.tris()) for name, piece in build_props().items()}

    data = {
        "format": 1,
        "quant": QUANT,
        "teamColor": list(TEAM),
        "teamColorDark": list(TEAM_DARK),
        "parts": PART_ORDER,
        "rest": rest,
        "meshes": meshes,
        "partMesh": {"hips": None, "torso": "torso_*", "armL": "armL", "armR": "armR", "gun": "gun", "legL": "leg", "legR": "leg"},
        "muzzle": [0.0, 0.03, 0.97],   # gun-local, three axes (z forward)
        "clips": clips,
        "props": props,
    }
    os.makedirs(out_dir, exist_ok=True)
    with open(os.path.join(out_dir, "characters.json"), "w") as fh:
        json.dump(data, fh, separators=(",", ":"))
    print("characters.json written:", os.path.getsize(os.path.join(out_dir, "characters.json")), "bytes")


main()

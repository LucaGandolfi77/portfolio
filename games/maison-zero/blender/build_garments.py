"""A first set of drop-in garments, each authored relative to its anchor's origin.

  opera     anchor_outerwear  folded opera coat with a funnel collar; sleeves are sleeve_L / sleeve_R
  platform  anchor_footwear   lug-sole platform boots as shoe_L / shoe_R
  hat       anchor_head       wide-brim hat with a soft droop and a band
  collar    anchor_torso      stacked brass collar with a spine of beads

Materials named fabric / fabric2 / trim / hardware are replaced at runtime by the player's
choices; any other material (the boot leather, the soles) is kept as authored."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import args, reset, material, empty, mesh_object, lathe, export, at, TAU  # noqa: E402
import bmesh  # noqa: E402

data, out = args()
J, BODY, DEPTH = data["joints"], data["body"], data["depth"]
shapes = data["shapes"]
os.makedirs(os.path.join(out, "garments"), exist_ok=True)


def body_r(y):
    if y >= BODY[0][0]:
        return BODY[0][1]
    for (y0, r0), (y1, r1) in zip(BODY, BODY[1:]):
        if y >= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return BODY[-1][1]


def uv_bm():
    bm = bmesh.new()
    bm.loops.layers.uv.new("UVMap")
    return bm


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


# ---------------------------------------------------------------- opera coat
reset()
fabric = material("fabric", (0.05, 0.05, 0.05), rough=0.9)
fabric2 = material("fabric2", (0.8, 0.78, 0.72), rough=0.6)
s = shapes["opera"]
ease, length, flare, shoulder = 0.04, s["length"], s["flare"], s["shoulder"]
hip = body_r(-0.55) + ease
rings = []
n = 26
for i in range(n + 1):
    y = 0.015 + (length - 0.015) * i / n
    r = body_r(y) + ease if y > -0.6 else hip
    if y < -0.55:
        r = max(r, hip * (1 + (flare - 1) * smooth(-0.55, length, y)))
    rings.append((y, r))


def coat_shape(x, y, z, phi, t):
    x *= 1 + (shoulder - 1) * smooth(-0.25, -0.05, y)
    fold = smooth(-0.6, length, y)
    k = 1 + 0.06 * math.sin(phi * 9) * fold           # godets: soft vertical folds into the hem
    return x * k, y + 0.012 * math.sin(phi * 9) * fold, z * k


root = empty("opera")
mesh_object("body", lathe(rings, 40, depth=0.8, shape=coat_shape), fabric, root, subdiv=0)
# lining: a slightly smaller inner shell in the second fabric
mesh_object("lining", lathe([(y, r - 0.006) for y, r in rings[2:]], 40, depth=0.8, shape=coat_shape), fabric2, root)
collar = [(0.2, 0.125), (0.13, 0.112), (0.06, 0.1), (0.0, 0.098), (-0.02, 0.11)]
mesh_object("collar", lathe(collar, 32, depth=0.92), fabric, root)
for side, sx in (("L", 1), ("R", -1)):
    sl = lathe([(0.03, 0.09), (-0.1, 0.085), (-0.35, 0.074), (-0.58, 0.07), (-0.6, 0.075)], 16)
    o = mesh_object(f"sleeve_{side}", sl, fabric, root)
    o.location = at(J["shoulder"][0] * sx * shoulder, J["shoulder"][1] - J["neck"], 0)
    o.rotation_euler = (0, -J["armSplay"] * sx, 0)
export(os.path.join(out, "garments", "coat_opera.glb"), [root])

# ---------------------------------------------------------------- platform boots
reset()
leather = material("boot_leather", (0.02, 0.02, 0.02), rough=0.35)
sole = material("sole", (0.03, 0.03, 0.03), rough=0.85)
root = empty("platform")
for side, sx in (("L", 1), ("R", -1)):
    shoe = empty(f"shoe_{side}", (J["hipJoint"][0] * sx, 0, 0), root)
    bm = uv_bm()
    bmesh.ops.create_cube(bm, size=1, calc_uvs=True)
    bmesh.ops.scale(bm, vec=(0.1, 0.27, 0.085), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(0, 0.05 * -1, 0.0425), verts=bm.verts)
    bmesh.ops.bevel(bm, geom=bm.edges[:], offset=0.012, segments=2, affect="EDGES")
    mesh_object("sole", bm, sole, shoe, smooth=False)
    # lugs
    for k in range(5):
        bm = uv_bm()
        bmesh.ops.create_cube(bm, size=1, calc_uvs=True)
        bmesh.ops.scale(bm, vec=(0.104, 0.02, 0.012), verts=bm.verts)
        bmesh.ops.translate(bm, vec=(0, -(-0.06 + k * 0.05) - 0.05, 0.006), verts=bm.verts)
        mesh_object("lug", bm, sole, shoe, smooth=False)
    upper = lathe([(0.0, 0.001), (0.0, 0.042), (0.045, 0.05), (0.09, 0.045), (0.11, 0.001)], 16, depth=1.0,
                  shape=lambda x, y, z, phi, t: (x, y * 0.6 + 0.085, z * 2.6 + 0.05))
    mesh_object("upper", upper, leather, shoe, subdiv=1)
    shaft = lathe([(0.42, 0.062), (0.3, 0.058), (0.12, 0.054), (0.09, 0.05)], 16, depth=1.0)
    mesh_object("shaft", shaft, leather, shoe)
export(os.path.join(out, "garments", "boot_platform.glb"), [root])

# ---------------------------------------------------------------- wide-brim hat
reset()
felt = material("fabric", (0.1, 0.1, 0.1), rough=0.95)
band = material("trim", (0.8, 0.1, 0.1), rough=0.6)
root = empty("hat")
crown = [(0.2, 0.001), (0.2, 0.07), (0.185, 0.1), (0.12, 0.112), (0.05, 0.118)]
mesh_object("crown", lathe(crown, 28, cap_top=False), felt, root, subdiv=1)
brim = []
for i in range(7):
    r = 0.118 + (0.36 - 0.118) * i / 6
    brim.append((0.05 - (i / 6) ** 2 * 0.05, r))
mesh_object("brim", lathe(brim, 36, shape=lambda x, y, z, phi, t: (x, y - 0.03 * t * (1 + math.cos(phi)), z)), felt, root)
mesh_object("band", lathe([(0.085, 0.116), (0.05, 0.12)], 28), band, root)
export(os.path.join(out, "garments", "hat_wide.glb"), [root])

# ---------------------------------------------------------------- anatomical brass collar
reset()
brass = material("hardware", (0.77, 0.6, 0.27), rough=0.25, metal=1.0)
root = empty("collar")
for i in range(5):
    r = 0.074 + i * 0.011
    y = 0.13 - i * 0.032
    bm = uv_bm()
    bmesh.ops.create_cone(bm, cap_ends=False, calc_uvs=True, segments=28, radius1=r + 0.004, radius2=r, depth=0.022)
    bmesh.ops.translate(bm, vec=(0, 0, y), verts=bm.verts)
    bmesh.ops.scale(bm, vec=(1, 0.9, 1), verts=bm.verts)
    mesh_object(f"ring{i}", bm, brass, root)
for i in range(7):
    bm = uv_bm()
    bmesh.ops.create_uvsphere(bm, calc_uvs=True, u_segments=10, v_segments=6, radius=0.014 - i * 0.0008)
    bmesh.ops.translate(bm, vec=tuple(at(0, -0.02 - i * 0.045, -0.12 + i * 0.004)), verts=bm.verts)
    mesh_object(f"vertebra{i}", bm, brass, root)
export(os.path.join(out, "garments", "collar_brass.glb"), [root])

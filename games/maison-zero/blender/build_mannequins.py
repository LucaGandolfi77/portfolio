"""The classic mannequin: a faceless, smooth dress form with lacquered joints.

Exports assets/models/mannequins/mannequin_classic.glb with the drop-in node graph:
anchor_head, anchor_torso, anchor_outerwear, anchor_legs, anchor_footwear,
pivot_leg_L/R (+ anchor_legs_*, anchor_footwear_*), pivot_arm_L/R (+ anchor_arm_*).
Run through scripts/build-models.mjs (it passes the shared body measurements)."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
from common import args, reset, material, empty, mesh_object, lathe, export, at  # noqa: E402

data, out = args()
J, BODY, DEPTH = data["joints"], data["body"], data["depth"]
reset()

skin = material("skin", (0.85, 0.82, 0.76), rough=0.55)
lacquer = material("lacquer", (0.02, 0.02, 0.02), rough=0.15)

root = empty("mannequin_classic")


def body_r(y):
    if y >= BODY[0][0]:
        return BODY[0][1]
    for (y0, r0), (y1, r1) in zip(BODY, BODY[1:]):
        if y >= y1:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return BODY[-1][1]


# torso: the body profile, densely sampled, closed at the crotch, with a subtle bust and seat
rings = []
steps = 18
for i in range(steps + 1):
    y = 0.03 - (0.65 * i / steps)
    rings.append((y, body_r(min(y, 0.0)) * 0.95 if y > -0.62 else 0.11 - (y + 0.62) * 1.5))


def torso_shape(x, y, z, phi, t):
    front = max(0.0, math.cos(phi))
    back = max(0.0, -math.cos(phi))
    bust = math.exp(-((y + 0.2) / 0.06) ** 2) * front * 0.025
    seat = math.exp(-((y + 0.56) / 0.07) ** 2) * back * 0.02
    k = 1 + (bust + seat) / max(0.05, math.hypot(x, z))
    return x * k, y, z * k


torso = mesh_object("torso", lathe(rings, 28, depth=DEPTH, cap_top=True, cap_bottom=True, shape=torso_shape,
                                   offset=(0, J["neck"], 0)), skin, root, subdiv=1)

neck = mesh_object("neck", lathe([(0.11, 0.045), (0.0, 0.05), (-0.02, 0.058)], 16, offset=(0, J["neck"] + 0.02, 0),
                                 cap_top=True), skin, root)
cap = mesh_object("neck_cap", lathe([(0.0, 0.0), (0.005, 0.047), (-0.01, 0.05)], 16, offset=(0, J["neck"] + 0.135, 0)),
                  lacquer, root)

# head: a smooth egg, faceless
head_rings = []
for i in range(13):
    a = math.pi * i / 12
    head_rings.append((math.cos(a) * 0.118, math.sin(a) * 0.094 + 1e-4))
mesh_object("head", lathe(head_rings, 24, depth=1.08, offset=(0, J["head"], 0.01)), skin, root)


def limb(name, parent, profile, segs=14):
    return mesh_object(name, lathe(profile, segs, cap_bottom=True), skin, parent)


for side, sx in (("L", 1), ("R", -1)):
    hx, hy = J["hipJoint"]
    leg = empty(f"pivot_leg_{side}", (hx * sx, hy, 0), root)
    limb(f"leg_{side}", leg, [(0.03, 0.06), (0.0, 0.07), (-0.2, 0.064), (-0.44, 0.045), (-0.48, 0.046),
                             (-0.62, 0.048), (-0.86, 0.031), (-0.9, 0.03)])
    foot = lathe([(0.0, 0.001), (0.01, 0.03), (0.035, 0.036), (0.06, 0.03), (0.08, 0.001)], 12, depth=1.0,
                 shape=lambda x, y, z, phi, t: (x, -y * 0.2, z * 3.0 + 0.04), offset=(0, -J["legLength"] + 0.035, 0))
    mesh_object(f"foot_{side}", foot, skin, leg)
    empty(f"anchor_legs_{side}", (0, 0, 0), leg)
    empty(f"anchor_footwear_{side}", (0, -J["legLength"], 0), leg)

    shx, shy = J["shoulder"]
    arm = empty(f"pivot_arm_{side}", (shx * sx, shy, 0), root)
    arm.rotation_euler = (0, -J["armSplay"] * sx, 0)      # game z-rotation is Blender -y
    mesh_object(f"shoulder_{side}", lathe([(0.03, 0.001), (0.03, 0.046), (-0.02, 0.05), (-0.03, 0.001)], 14,
                                          offset=(0, 0, 0)), lacquer, arm)
    limb(f"arm_{side}", arm, [(0.0, 0.044), (-0.28, 0.033), (-0.31, 0.031), (-0.58, 0.024), (-0.6, 0.022)])
    hand = lathe([(0.0, 0.001), (-0.01, 0.022), (-0.05, 0.026), (-0.09, 0.016), (-0.1, 0.001)], 10, depth=0.45,
                 offset=(0, -J["armLength"] + 0.01, 0))
    mesh_object(f"hand_{side}_mesh", hand, skin, arm)
    empty(f"anchor_arm_{side}", (0, 0, 0), arm)

for name, pos in data["anchors"].items():
    empty(name, pos, root)

os.makedirs(os.path.join(out, "mannequins"), exist_ok=True)
export(os.path.join(out, "mannequins", "mannequin_classic.glb"), [root])

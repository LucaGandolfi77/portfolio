"""Vola! bird -> models/bird.glb.   /opt/homebrew/bin/blender -b -P make_bird.py
A plump orange songbird with a cream belly, a head tuft, a fanned tail and two feathered wings. Nodes: Bird (empty) > Body, WingL, WingR,
Tail. Wings are pivoted at the shoulders and the tail at its root, so the game flaps and wags them procedurally (no armature needed).
The bird faces +z (game axes), up is +y."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
BASE = material('Base')
ORANGE, ORANGE_D, CREAM = '#ff9f5a', '#e5763a', '#fff3da'
BROWN, BROWN_D, AMBER, EYE = '#7a4a2e', '#4d2d1c', '#f7b32b', '#2a1e16'

root = empty('Bird')

# --- body, head, face ---------------------------------------------------------------------------------------------------------------
body = [
    sphere((ORANGE_D, ORANGE), (0.95, 0.8, 1.35), (0, 0, 0), seg=(14, 9)),
    sphere((CREAM, CREAM), (0.74, 0.5, 1.05), (0, -0.3, 0.3), seg=(12, 7)),                  # belly
    sphere((ORANGE, ORANGE), (0.62, 0.58, 0.62), (0, 0.72, 1.0), seg=(12, 8)),               # head
    sphere((CREAM, CREAM), (0.5, 0.3, 0.42), (0, 0.55, 1.12), seg=(10, 6)),                   # cheeks and chin
    cone(AMBER, 0.2, 0.0, 0.62, (0, 0.66, 1.52), (math.pi / 2, 0, 0), seg=6),                  # beak
    cone('#e99a1c', 0.16, 0.0, 0.44, (0, 0.5, 1.5), (math.pi / 2, 0, 0), seg=6),                # lower beak
]
for s in (-1, 1):
    body.append(sphere(EYE, (0.13, 0.15, 0.1), (0.3 * s, 0.84, 1.36), seg=(8, 5)))
    body.append(sphere(CREAM, (0.05, 0.05, 0.04), (0.34 * s, 0.9, 1.43), seg=(6, 4)))        # eye shine
    body.append(sphere('#ffb3a0', (0.1, 0.08, 0.05), (0.42 * s, 0.62, 1.28), seg=(6, 4)))    # blush
    body.append(cone(AMBER, 0.07, 0.04, 0.3, (0.3 * s, -0.7, 0.05), (0.2, 0, 0), seg=5))     # tucked feet
for x, tilt, ln in ((-0.16, 0.45, 0.42), (0.0, 0.2, 0.55), (0.16, 0.45, 0.42)):            # head tuft
    body.append(cone(ORANGE_D, 0.12, 0.0, ln, (x, 1.18, 0.9), (-0.7 - tilt, 0, x * -1.5), seg=5))
bo = build('Body', body, BASE, ao_dist=0.9)
bo.parent = root


# --- wings (authored for the right side in absolute body coordinates, then mirrored) -----------------------------------------------
def wing(sign):
    parts = [sphere((BROWN, ORANGE_D), (0.95, 0.09, 0.5), (0.85, 0.0, -0.1), seg=(10, 5))]
    for i in range(5):                                           # primary feathers fan out; the last ones are the longest
        L = 0.95 + i * 0.1
        f = sphere((BROWN, '#d49a62'), (L, 0.045, 0.19), (0, 0, 0), seg=(8, 4))
        f.grad_axis = 0
        f.transform((1.5 + i * 0.1, 0.0, -0.1 - i * 0.2), (0, 0.1 + i * 0.13, 0))
        parts.append(f)
    parts.append(sphere(ORANGE, (0.7, 0.1, 0.34), (0.8, 0.07, 0.12), seg=(8, 4)))             # orange coverts
    if sign < 0:
        for p in parts:
            p.transform((0, 0, 0), (0, 0, 0), (-1, 1, 1))
    return parts


for sign, name in ((1, 'WingR'), (-1, 'WingL')):
    w = build(name, wing(sign), BASE, origin=(0.85 * sign, 0.1, 0.1), ao_dist=0.7)
    w.parent = root

# --- tail: three feathers fanned from the root, pivot at the root ------------------------------------------------------------------
tail = []
for ang, ln in ((-0.34, 1.05), (0.0, 1.3), (0.34, 1.05)):
    f = sphere((BROWN_D, ORANGE_D), (0.2, 0.05, ln / 2), (0, 0, 0), seg=(8, 4))
    f.grad_axis = 2
    f.transform((0, 0, 0), (0, 0, 0), (1, 1, 1))
    f.transform((math.sin(ang) * ln / 2, 0.02, -math.cos(ang) * ln / 2 - 1.15), (0, ang, 0))
    tail.append(f)
t = build('Tail', tail, BASE, origin=(0, 0.1, -1.15), ao_dist=0.6)
t.parent = root

export(os.path.join(OUT, 'bird.glb'))

"""Dot, the pocket drone: python3 make_dot.py. Rigid parts with fixed node names; the game animates them procedurally
(hover bob, rotor spin, eye pulse when it talks), so no armature is needed."""
from common import reset, export, mat, sphere, cyl, box, empty, bmesh, make, G
reset()
BODY = mat('DotBody', '#d8e4f0', 0.35); DARK = mat('DotDark', '#2a2f44', 0.5); EYE = mat('DotEye', '#0a1018', 0.3, emit='#34e1ff'); RED = mat('DotLed', '#101010', 0.3, emit='#ff3fa4')
root = empty('Dot', (0, 0, 0), {'role': 'drone'})
def parent(o): o.parent = root; return o
parent(sphere('Body', 0.13, (0, 0, 0), BODY, scale=(1, 0.9, 1)))
parent(sphere('Face', 0.095, (0, 0.005, -0.075), DARK, scale=(1, 0.85, 0.7), seg=(12, 8)))
parent(box('Eye', (0.1, 0.045, 0.02), (0, 0.01, -0.152), EYE)).name = 'Eye'
for s, n in ((-1, 'RotorL'), (1, 'RotorR')):
    parent(cyl(n, 0.075, 0.012, (s * 0.15, 0.035, 0.0), DARK, seg=14)); parent(box(n + 'Hub', (0.03, 0.03, 0.03), (s * 0.15, 0.04, 0.0), BODY))
parent(cyl('Antenna', 0.006, 0.09, (0, 0.17, 0.03), DARK, seg=6)); parent(sphere('Led', 0.017, (0, 0.225, 0.03), RED, seg=(8, 6)))
empty('Torch', (0, 0.0, -0.16), {'role': 'torch'}).parent = root
export('../models/dot.glb')

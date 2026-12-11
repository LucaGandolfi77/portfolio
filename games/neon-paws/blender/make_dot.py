"""Dot, the pocket drone: python3 make_dot.py. A plump, pearly little buddy with big glowing eyes, rosy cheeks, two soft rotors and a
heart-lamp antenna. Rigid parts with fixed node names; the game animates them procedurally (hover bob, rotor spin, eye pulse when it
talks), so no armature is needed."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import reset, export, mat, sphere, cyl, box, empty, bmesh, make, G
reset()
BODY = mat('DotBody', '#fff4ea', 0.4); SHELL = mat('DotShell', '#ffd9c4', 0.45); DARK = mat('DotDark', '#5b4a72', 0.5)
EYE = mat('DotEye', '#0a1018', 0.3, emit='#8ff3ff'); LED = mat('DotLed', '#101010', 0.3, emit='#ff8fb4'); CHEEK = mat('DotCheek', '#ff9fb8', 0.6)
root = empty('Dot', (0, 0, 0), {'role': 'drone'})
def parent(o): o.parent = root; return o
parent(sphere('Body', 0.15, (0, 0, 0), BODY, scale=(1, 0.92, 1), seg=(16, 10)))
parent(sphere('Belly', 0.1, (0, -0.05, -0.03), SHELL, scale=(1, 0.7, 0.9), seg=(12, 7)))
parent(sphere('Face', 0.105, (0, 0.012, -0.1), DARK, scale=(1.1, 0.86, 0.68), seg=(14, 8)))
# Eye = ONE mesh (two big round eyes) so the game can pulse its material
bm = bmesh.new()
for s in (-1, 1):
    r = bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.034)
    for v in r['verts']: v.co.x = v.co.x * 0.92 + s * 0.05; v.co.y = v.co.y * 0.5 + 0.178; v.co.z = v.co.z * 1.2 + 0.03
parent(make('Eye', bm, EYE, G(0, 0.0, 0.0), smooth=True))
bm = bmesh.new()
for s in (-1, 1):
    r = bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=5, radius=0.024)
    for v in r['verts']: v.co.x = v.co.x + s * 0.092; v.co.y = v.co.y * 0.35 + 0.152; v.co.z = v.co.z * 0.6 - 0.03
parent(make('Cheeks', bm, CHEEK, G(0, 0.0, 0.0), smooth=True))
for s, n in ((-1, 'RotorL'), (1, 'RotorR')):
    parent(cyl(n, 0.082, 0.014, (s * 0.17, 0.05, 0.0), SHELL, seg=16)); parent(sphere(n + 'Hub', 0.022, (s * 0.17, 0.056, 0.0), BODY, seg=(8, 6)))
parent(cyl('Antenna', 0.007, 0.08, (0, 0.18, 0.03), DARK, seg=6)); parent(sphere('Led', 0.032, (0, 0.235, 0.03), LED, seg=(10, 8)))
empty('Torch', (0, 0.0, -0.16), {'role': 'torch'}).parent = root
export('../models/dot.glb')

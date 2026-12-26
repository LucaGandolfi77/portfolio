"""Dot, the pocket helper: blender -b -P make_dot.py. A wooden spool wound with coral thread, a dark little face with two big round eyes,
two spinning coat buttons for rotors and a needle with a glass bead for an antenna. Few meshes (each is a draw call, three times on High):
the body is one mesh with its colours baked in; Eye, Led and the rotors stay separate because the game moves or pulses them."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
reset()
V = Vector; BODY = mat('DotBody', '#ffffff', 0.6); EYE = mat('DotEye', '#0a1018', 0.3, emit='#8ff3ff'); LED = mat('DotLed', '#101010', 0.3, emit='#ff8fb4')
WOOD, WOOD2, CORAL, CORAL2, DARK, CREAM, BRASS, PINK = '#d9a56c', '#b97f4a', '#e8685c', '#c94a50', '#3b3050', '#fff0d8', '#e8b45a', '#ff9fb8'
root = empty('Dot', (0, 0, 0), {'role': 'drone'})
class M:
    def __init__(s): s.bm = bmesh.new(); s.cl = color_layer(s.bm)
    def paint(s, faces, c):
        for f in faces:
            for l in f.loops: l[s.cl] = vc(c)
    def lathe(s, prof, cols, seg=18, at=(0, 0, 0)):
        """Rings of (radius, height) turned about the vertical axis; one colour per band."""
        rings = [[s.bm.verts.new(V(G(at[0] + r * math.cos(a), at[1] + y, at[2] + r * math.sin(a)))) for a in (2 * math.pi * i / seg for i in range(seg))] for r, y in prof]
        for k in range(len(rings) - 1): s.paint([s.bm.faces.new((rings[k][i], rings[k][(i + 1) % seg], rings[k + 1][(i + 1) % seg], rings[k + 1][i])) for i in range(seg)], cols[k % len(cols)] if isinstance(cols, list) else cols)
        s.paint([s.bm.faces.new(rings[0]), s.bm.faces.new(rings[-1])], cols[0] if isinstance(cols, list) else cols)
    def ball(s, c, r, col, seg=(12, 7)):
        old = set(s.bm.faces); res = bmesh.ops.create_uvsphere(s.bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
        for v in res['verts']: v.co = V((v.co.x * r[0], v.co.y * r[2], v.co.z * r[1])) + V(G(*c))
        s.paint([f for f in s.bm.faces if f not in old], col)
    def done(s, name, material, loc=(0, 0, 0), shade=True):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces); s.bm.verts.ensure_lookup_table(); s.bm.verts.index_update()
        if shade:
            o = occlusion(s.bm, 0.09, 32, 0.002)
            for f in s.bm.faces:
                for l in f.loops: k = 1 - 0.6 * o[l.vert.index]; q = l[s.cl]; l[s.cl] = (q[0] * k, q[1] * k * .97, q[2] * k, 1)
        ob = make(name, s.bm, material, G(*loc), smooth=True); ob.parent = root; return ob
b = M()
thread = [(0.098, -0.085)]; cols = []
for i in range(6): y = -0.085 + i * 0.0283; r = 0.118 + 0.018 * math.sin(math.pi * (i + 0.5) / 6); thread += [(r, y + 0.014), (r - 0.013, y + 0.0283)]; cols += [CORAL, CORAL]
b.lathe(thread, [CORAL2] + cols[:-1], 16)
for s in (-1, 1): b.lathe([(0.1, s * 0.083), (0.148, s * 0.087), (0.156, s * 0.1), (0.148, s * 0.116), (0.06, s * 0.124), (0.045, s * 0.118)], [WOOD2, WOOD2, WOOD, WOOD, WOOD2], 16)
b.ball((0, 0.0, -0.095), (0.108, 0.082, 0.062), DARK, (12, 7))
for s in (-1, 1): b.ball((s * 0.082, -0.033, -0.135), (0.022, 0.012, 0.01), PINK, (6, 4)); b.lathe([(0.012, 0.03), (0.012, 0.045)], BRASS, 5, (s * 0.17, 0.0, 0)); b.ball((s * 0.15, 0.028, 0), (0.035, 0.01, 0.012), BRASS, (6, 4))
b.lathe([(0.006, 0.11), (0.005, 0.22)], CREAM, 5, (0, 0, 0.03))
for i, (x, z) in enumerate(((-0.02, 0.01), (0.015, -0.012), (0.012, 0.02))): b.lathe([(0.004, -0.2 - i * 0.012), (0.009, -0.17), (0.007, -0.115)], CORAL, 5, (x, 0, z))
b.done('Body', BODY)
e = M()
for s in (-1, 1): e.ball((s * 0.045, 0.006, -0.147), (0.029, 0.034, 0.014), '#ffffff', (10, 6))
e.done('Eye', EYE, shade=False)
for s, n in ((-1, 'RotorL'), (1, 'RotorR')):
    m = M(); m.lathe([(0.0605, -0.006), (0.082, -0.006), (0.088, 0.0), (0.084, 0.009), (0.072, 0.01), (0.066, 0.003), (0.02, 0.003)], CREAM if s < 0 else '#7fc4c0', 12)
    for a in range(4): m.lathe([(0.009, 0.0032), (0.009, 0.0045)], DARK, 5, (0.024 * math.cos(a * math.pi / 2 + .78), 0, 0.024 * math.sin(a * math.pi / 2 + .78)))
    m.done(n, BODY, (s * 0.17, 0.05, 0.0), shade=False)
l = M(); l.ball((0, 0.235, 0.03), (0.028, 0.028, 0.028), '#ffffff', (8, 6)); l.done('Led', LED, shade=False)
empty('Torch', (0, 0.0, -0.16), {'role': 'torch'}).parent = root
export(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'dot.glb'))

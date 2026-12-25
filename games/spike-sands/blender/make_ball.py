"""Builds the beach-volley ball (models/ball.glb): a sphere made from a cube, radius 0.105 m, with the 18 panels of a
volleyball (three strips per side, turned a quarter from one side to the next) in vertex colours, about 1000 triangles. The game spins it to show the ball's rotation."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
R = 0.105
bm = bmesh.new(); layer = color_layer(bm); N = 9
PANELS = [hexrgb('#ffcf33'), hexrgb('#fbfaf4'), hexrgb('#2f6fe0')]
AXES = [((1, 0, 0), (0, 1, 0), (0, 0, 1)), ((-1, 0, 0), (0, 0, 1), (0, 1, 0)), ((0, 1, 0), (0, 0, 1), (1, 0, 0)), ((0, -1, 0), (1, 0, 0), (0, 0, 1)), ((0, 0, 1), (1, 0, 0), (0, 1, 0)), ((0, 0, -1), (0, 1, 0), (1, 0, 0))]
for n_, u_, v_ in AXES:
    n_, u_, v_ = Vector(n_), Vector(u_), Vector(v_); T = lambda i: math.tan((i / N * 2 - 1) * math.pi / 4)      # equal angles: even cells
    g = [[bm.verts.new((n_ + u_ * T(i) + v_ * T(j)).normalized() * R) for j in range(N + 1)] for i in range(N + 1)]
    for i in range(N):
        for j in range(N):
            f = bm.faces.new((g[i][j], g[i + 1][j], g[i + 1][j + 1], g[i][j + 1])); c = PANELS[i // 3]
            for l in f.loops:                                                                    # a darker seam where two panels meet
                k = min((abs(l.vert.co.dot(u_) - g[q][5].co.dot(u_)) for q in (0, 3, 6, 9)), default=1); e = 0.72 if k < 0.002 else 1.0
                l[layer] = (c[0] * e, c[1] * e, c[2] * e, 1.0)
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
o = make('Ball', bm, mat('Ball', '#ffffff', 0.45), extras={'role': 'ball', 'radius': R}, smooth=True)
out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'ball.glb'))
export(out)

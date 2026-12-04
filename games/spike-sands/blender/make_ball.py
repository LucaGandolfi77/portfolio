"""Builds the beach-volley ball (models/ball.glb): a low-poly sphere, radius 0.105 m, with yellow, blue and white panels in
vertex colours (about 400 triangles). The game spins it to show the ball's rotation."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
R = 0.105
bm = bmesh.new()
bmesh.ops.create_uvsphere(bm, u_segments=18, v_segments=12, radius=R)
layer = color_layer(bm)
PANELS = [hexrgb('#ffd23c'), hexrgb('#2f6fe0'), hexrgb('#f8f8f2')]
for f in bm.faces:
    c = f.calc_center_median(); lon = math.atan2(c.y, c.x); lat = math.asin(max(-1, min(1, c.z / R)))
    # three curved bands that wrap the ball, like the classic beach-ball panel pattern
    k = int(((lon + math.pi) / (2 * math.pi) * 6 + lat * 1.6) % 3)
    for l in f.loops: l[layer] = PANELS[k]
o = make('Ball', bm, mat('Ball', '#ffffff', 0.45), extras={'role': 'ball', 'radius': R}, smooth=True)
out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'ball.glb'))
export(out)

"""Builds the Bean (one body with squash / stretch shape keys, eyes, feet, racket arm) and exports models/bean.glb.
All animation is done in code (run bob, swing arc): the model only needs named parts and the two shape keys.
Named parts the game looks for: Bean_Body (morph targets 'squash', 'stretch'), ArmPivot (role racket-arm), Racket."""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *

reset()
skin = mat('BeanSkin', '#ff8a5b', 0.55)               # the game recolours this material per Bean
white, black = mat('EyeWhite', '#ffffff', 0.3), mat('EyeBlack', '#111111', 0.3)
grip, frame = mat('RacketGrip', '#222222', 0.6), mat('RacketFrame', '#ffd23f', 0.4)
strings = mat('RacketStrings', '#ffffff', 0.5, alpha=0.35)

root = empty('Bean', (0, 0, 0), {'role': 'bean'})
body = sphere('Bean_Body', 0.42, (0, 0.72, 0), skin, scale=(1, 0.9, 1.35), parent=root, seg=(20, 14), extras={'role': 'body'})
# shape keys: the exporter writes them as glTF morph targets
body.shape_key_add(name='Basis')
for name, (sxz, sy) in {'squash': (1.18, 0.78), 'stretch': (0.9, 1.16)}.items():
    k = body.shape_key_add(name=name); cy = 0.72
    for i, v in enumerate(body.data.vertices):
        k.data[i].co.x = v.co.x * sxz; k.data[i].co.y = v.co.y * sxz
        k.data[i].co.z = (v.co.z) * sy
for sx, s in ((-1, 'L'), (1, 'R')):
    sphere(f'Eye_{s}', 0.11, (0.15 * sx, 1.0, -0.33), white, parent=root, seg=(10, 8))
    sphere(f'Pupil_{s}', 0.055, (0.15 * sx, 1.0, -0.43), black, parent=root, seg=(8, 6))
    sphere(f'Foot_{s}', 0.14, (0.18 * sx, 0.08, -0.05), skin, scale=(1, 0.6, 1.4), parent=root, seg=(10, 8), extras={'role': 'foot'})
pivot = empty('ArmPivot', (0.38, 0.95, 0), {'role': 'racket-arm'}, parent=root)
cyl('Sleeve', 0.07, 0.34, (0.1, -0.12, 0), skin, parent=pivot, seg=10)
rk = empty('Racket', (0.28, -0.3, -0.1), {'role': 'racket'}, parent=pivot)
cyl('Racket_Handle', 0.025, 0.32, (0, 0.16, 0), grip, parent=rk, seg=8)
torus('Racket_Head', 0.17, 0.02, (0, 0.47, 0), frame, parent=rk, scale=(0.85, 1.0, 1.1))
bm = bmesh.new(); bmesh.ops.create_circle(bm, cap_ends=True, segments=20, radius=0.16)
for v in bm.verts: v.co = (v.co.x * 0.85, 0, v.co.y * 1.1)              # a disc in the racket plane (blender XZ)
strings = make('Racket_Strings', bm, strings, G(0, 0.47, 0), parent=rk)
rk.rotation_euler = (math.radians(-17), 0, math.radians(-34))
out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'bean.glb'))
export(out, morph=True)

"""The style picture sent with the design page. blender -b -P concept.py -- out.png"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from world import *
out = sys.argv[-1]; reset(); G, J = ground('secca'); N = J['N']; h = np.fromfile(f'{RAW}/secca.f32', dtype=np.float32)[:N * N].reshape(N, N); st = J['size'] / (N - 1)
def H(x, z): i = int((x - J['x0']) / st); j = int((z - J['z0']) / st); return float(h[j, i])
for p in J['props']: put(props.BIG, p['kind'], p['x'], p['z'], p['y'], p['rot'], p['scale'])
R_ = random.Random(3)
for i in range(1500):
    x, z = R_.uniform(-420, 420), R_.uniform(-560, 20); k = R_.choice(['cespuglio0', 'cespuglio1', 'cespuglio2', 'sasso0', 'sasso1']); y = H(x, z); put(props.SMALL, k, x, z, y - .03, R_.uniform(0, 6), R_.uniform(.8, 2.0))
cam = Vector((44, 372, H(44, -372) + 2.4)); C = lambda n, x, z, r, **k: put(vehicles.FLEET, n, x, z, H(x, z) + .02, r, **k)
C('chiatta', 62, -391, 2.0); C('cisterna', 47, -400, 1.95); C('rimorchiatore', 30, -409, 1.9); C('zanzara', 74, -383, 2.3); C('vela', 2, -470, 2.2)
put(props.BIG, 'relitto', 24, -480, H(24, -480) - .5, 2.2, 1.0); put(props.BIG, 'faro', -40, -560, H(-40, -560) + 3, 2.6, 1.15)
sky(78, 15, (1, .74, .46), 6.4, .62, (.10, .30, .58), (1.0, .64, .36)); haze(.00028, (1.0, .72, .46))
c = bpy.data.cameras.new('c'); c.lens = 42; c.clip_end = 6000; o = bpy.data.objects.new('c', c); bpy.context.scene.collection.objects.link(o); cam = Vector((78, 352, H(78, -352) + 2.6)); o.location = cam; o.rotation_euler = (Vector((40, 420, H(40, -420) + 4.4)) - cam).to_track_quat('-Z', 'Y').to_euler(); sc = bpy.context.scene; sc.camera = o; cycles(40); sc.render.resolution_x, sc.render.resolution_y = 1920, 888; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .1; sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('DONE')

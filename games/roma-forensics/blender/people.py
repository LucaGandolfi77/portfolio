"""The cast. Blender -b --factory-startup -P people.py -- [preview out.png] [id ...]"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import body

CAST = [
  # the unit
  dict(id='quaranta', f=1, h=.97, skin='b', hair=('bob', '#241812'), eye='#3a2a1c', top=('suit', '#2f4a52'), inner='#efe6d4', shirt='#efe6d4', bottom=('skirt', '#2f4a52'), hem=.52, full=.03, stockings='#c79a78', shoes='#241a16', heels=.03, lips='#a8443c', badge=1, brow=.002, browt=.005, lidrest=28, jaw=.86),
  dict(id='primo', h=.98, w=1.08, belly=.05, skin='b', hair=('bald', '#d8d2c6'), haird='#d8d2c6', eye='#5a7480', top=('cardigan', '#8a5a34'), shirt='#d8d8cc', inner='#c9d2cc', bottom=('trousers', '#4a4a44'), moustache='big', nose=1.25, nosew=1.25, fat=.35, glasses=('half', '#b08a4a'), shoes='#4a2e1c', hat=('coppola', '#6e6a5c'), browt=.009, stubble=.12, stubblec='#b8b0a4'),
  dict(id='fiore', h=1.03, w=.9, skin='a', hair=('side', '#4a2c18'), eye='#4f6b4a', top=('lab', '#eceae2'), shirt='#dfe6ea', tie='#a8362c', bottom=('trousers', '#50545c'), glasses=('round', '#2a221c'), nose=1.2, long=1.06, moustache='thin', shoes='#3a2418', brow=.004),
  dict(id='malvisi', h=1.02, w=1.0, skin='a', hair=('slick', '#1c1917'), eye='#4a4a4a', top=('suit', '#3a3a42'), shirt='#f2efe6', tie='#5a1f2a', bottom=('trousers', '#3a3a42'), glasses=('square', '#17130f'), jaw=.9, long=1.08, nose=1.1, shoes='#15110f', brow=-.002, browt=.005, lidrest=20, hanky='#f2efe6'),
  dict(id='rovere', h=1.04, w=1.14, belly=.045, skin='c', hair=('slick', '#cfcac0'), haird='#8e887c', eye='#3b2a1e', top=('suit', '#d9c9a6'), shirt='#f4efe4', tie='#12676b', bottom=('trousers', '#d9c9a6'), hanky='#c23b2a', glasses=('square', '#2a1a10', '#4a2e1a'), fat=.3, jaw=1.05, watch=1, shoes='#7a4a26', nose=1.15, nosew=1.1),
  dict(id='alba', f=1, h=.96, skin='a', hair=('bun', '#8e867a'), haird='#6e665c', eye='#4a6a74', top=('turtle', '#23211f'), bottom=('skirt', '#5a5048'), hem=.5, full=.04, stockings='#8a7668', shoes='#231b17', heels=.01, glasses=('cat', '#6e1f24'), lips='#9a4a44', beads='#c9a24a', gloves='#eceae4'),
  # case 1
  dict(id='nello', h=.95, w=1.02, skin='c', hair=('curly', '#2a1c14'), eye='#3b2718', top=('worker', '#4e6a7c'), sleeve='roll', bottom=('trousers', '#4e6a7c'), stubble=.35, nose=1.2, nosew=1.15, shoes='#5a3a22', browt=.009, brow=.003, tape=0, belt='#5a3a22'),
  dict(id='colter', h=1.06, w=1.1, skin='c', hair=('quiff', '#7a4a22'), eye='#3f6f86', top=('tunic', '#c4933e'), armor='#c4933e', tunic='#e6dcc4', cape='#a3271f', bottom=('roman', '#e6dcc4'), jaw=1.12, chin=.004, brow=.002, sleeve='short'),
  dict(id='banti', h=1.0, w=1.05, belly=.03, skin='a', hair=('reced', '#5a3a22'), eye='#4a4a3a', top=('suit', '#6b7a4a'), shirt='#efe6d0', tie='#8a4a1c', bottom=('trousers', '#5a5040'), moustache='mid', glasses=('square', '#3a2414'), shoes='#4a2c1a', watch=1, fat=.15, browt=.006),
  dict(id='gino', h=1.0, w=1.04, skin='c', hair=('messy', '#1d1612'), eye='#3a2a1a', top=('undershirt', '#e9e2d2'), bottom=('trousers', '#6a5a44'), stubble=.25, nose=1.15, shoes='#4a3220', jaw=1.05),
  # case 2
  dict(id='iole', f=1, h=.93, w=1.12, skin='a', hair=('bun', '#6a3a24'), eye='#5a4a2a', top=('dress', '#7c3a4c'), sleeve='short', bottom=('dress', '#7c3a4c'), hem=.5, full=.06, tape=1, apron='#e4dac6', glasses=('cat', '#1c1512'), shoes='#3a241c', fat=.25, stockings='#b98e70'),
  dict(id='monti', h=1.03, w=1.12, belly=.03, skin='b', hair=('buzz', '#4a4642'), eye='#3a3a3a', top=('uniform', '#3a4458'), shirt='#c9cdd2', tie='#1c2028', bottom=('trousers', '#2c3344'), hat=('police', '#3a4458'), stubble=.3, nose=1.3, nosew=1.3, jaw=1.1, browt=.0085, button='#d9b24a', shoes='#14110f'),
  dict(id='santoro', h=1.0, w=.94, skin='a', hair=('slick', '#6a645c'), haird='#5a544c', eye='#5a6a6a', top=('coat', '#4a3a4e'), shirt='#f2ecdf', tie='#c9a24a', bottom=('trousers', '#2e2a34'), moustache='thin', long=1.08, nose=1.2, gloves='#cbb896', hat=('fedora', '#4a3a4e'), shoes='#1c1512', lidrest=22),
  dict(id='dino', h=1.0, w=.92, skin='c', hair=('messy', '#140f0c'), eye='#3a2414', top=('leather', '#1f1d22'), inner='#e9e2d2', shirt='#e9e2d2', nocollar=1, bottom=('trousers', '#c9bfa8'), glasses=('square', '#0f0d0c', '#101418'), shoes='#5a3420', nose=1.1),
  dict(id='vera', f=1, h=1.0, skin='f', hair=('beehive', '#d9b46a'), haird='#8a5f34', eye='#3a7a86', top=('dress', '#0f5f63'), bottom=('dress', '#0f5f63'), hem=.55, full=.02, lips='#c22a2a', lid='#4a8a90', earrings='#e8e2d2', beads='#eef4f6', shoes='#0f3f42', heels=.045, mole=(.034, -.04), stockings='#d8a888', belt='#e8e2d2'),
  # case 3
  dict(id='harlan', h=1.05, w=1.04, skin='c', hair=('side', '#8a5a2c'), eye='#5a8a96', top=('vest', '#c8b68e'), vest='#3f2f24', bottom=('trousers', '#4a4236'), boots='#5a3820', scarf='#a3271f', hat=('cowboy', '#4a3626'), stubble=.3, jaw=1.1, chin=.003, belt='#2a1a10'),
  dict(id='remo', h=1.05, w=1.02, skin='c', hair=('side', '#6a4422'), eye='#4a3a24', top=('vest', '#c8b68e'), vest='#3f2f24', bottom=('trousers', '#4a4236'), boots='#5a3820', scarf='#a3271f', stubble=.4, nose=1.25, hook=1.6, jaw=.98, belt='#2a1a10'),
  dict(id='livio', h=1.0, w=.86, skin='f', hair=('messy', '#3a2a1c'), eye='#5a5a3a', top=('turtle', '#2a2a30'), bottom=('trousers', '#6a5f4e'), glasses=('big', '#241a14'), beard='trim', shoes='#4a3424', nose=1.1, long=1.05),
  dict(id='santina', f=1, h=.99, w=1.02, skin='b', hair=('pony', '#1e1512'), eye='#3a2a1a', top=('worker', '#8a4a2c'), sleeve='roll', bottom=('trousers', '#3a4452'), belt='#1c1410', boots='#3a261a', lips='#a0584a', band='#e8c64a', brow=.002),
  dict(id='alberighi', h=.99, w=1.1, belly=.04, skin='b', hair=('curly', '#8a847a'), eye='#3a3a2a', top=('coat', '#5a5a40'), shirt='#d9d2c0', scarf='#c9762a', bottom=('trousers', '#3a3a34'), beard='full', beardc='#9a948a', glasses=('big', '#1c1512'), shoes='#2a1c14'),
  # case 4
  dict(id='livia', f=1, h=1.0, skin='f', hair=('flip', '#5a2c1a'), eye='#4a6a3a', top=('dress', '#e9e2d2'), bottom=('dress', '#e9e2d2'), hem=.42, full=.12, lips='#b8403a', stockings='#d8a888', shoes='#e9e2d2', heels=.03, belt='#a3271f'),
]
IDS = [p['id'] for p in CAST]
def get(i): return next(p for p in CAST if p['id'] == i)

if __name__ == '__main__':
    a = args(); prev = None
    if a and a[0] == 'preview': prev = a[1]; a = a[2:]
    ids = a or IDS
    if prev:
        sc = reset(); x = 0
        for i in ids:
            arm, b, f = body.person(dict(get(i), ao=14)); h = get(i)['h']; arm.scale = (h, h, h); arm.location.x = x; x += .75
        n = len(ids); cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co); sc.camera = co
        close = os.environ.get('CLOSE'); cam.type = 'PERSP'; cam.lens = 85
        w = .75 * n; z = 1.6 if close else .92; hh = .62 if close else 2.1
        cam.sensor_fit = 'HORIZONTAL'; d = w * 85 / 36; co.location = ((n - 1) * .375, -d, z + .1); co.rotation_euler = (math.pi / 2 - .1 / d, 0, 0)
        def light(k, loc, e, c, s=1):
            l = bpy.data.lights.new('l', k); l.energy = e; l.color = c; lo = bpy.data.objects.new('l', l); sc.collection.objects.link(lo); lo.location = loc
            lo.rotation_euler = (Vector((loc[0], 0, 1)) - Vector(loc)).to_track_quat('Z', 'Y').to_euler(); lo.rotation_euler = (Vector(loc) - Vector(((n - 1) * .375, 0, 1))).to_track_quat('Z', 'Y').to_euler()
            if k == 'SUN': l.angle = .2
        light('SUN', (-3, -5, 5), 3.2, (1, .93, .82)); light('SUN', (5, 4, 3), 2.5, (.6, .8, 1))
        sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.18, .2, .22, 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1.6
        sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 260 * n; sc.render.resolution_y = int(260 * n * hh / w); sc.render.filepath = prev; sc.view_settings.view_transform = 'AgX'
        sc.eevee.taa_render_samples = 16; bpy.ops.render.render(write_still=True)
    else:
        for i in ids:
            reset(); P = get(i); arm, b, f = body.person(P); arm['h'] = P['h']; export(os.path.join(RAW, f'c_{i}.glb'), export_skins=True, export_def_bones=False)

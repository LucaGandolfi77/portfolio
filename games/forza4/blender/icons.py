"""App icons and the six portraits. Needs figures.blend and board.blend in BUILD_TMP.
blender -b --factory-startup -P blender/icons.py"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
ICON = os.path.normpath(os.path.join(OUT, '..', 'icons'))
def setup(file, names, size, bg):
    sc = reset()
    with bpy.data.libraries.load(os.path.join(TMP, file)) as (src, dst): dst.objects = [n for n in src.objects if n in names]
    for o in dst.objects: sc.collection.objects.link(o)
    sc.view_settings.view_transform = 'Standard'; sc.cycles.samples = 64; sc.render.resolution_x = sc.render.resolution_y = size
    sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (*lin(bg), 1); sc.world.node_tree.nodes['Background'].inputs[1].default_value = 1
    for loc, e, s, c in (((-4, -6, 7), 420, 3, '#ffdcb4'), ((6, -3, 4), 200, 4, '#a9c4ff')):
        d = bpy.data.lights.new('l', 'AREA'); d.energy = e; d.size = s; d.color = lin(c); q = bpy.data.objects.new('l', d); q.location = loc; q.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
    return sc, {o.name: o for o in dst.objects}, cam
def aim(cam, loc, at, lens): cam.location = loc; cam.data.lens = lens; cam.rotation_euler = (Vector(at) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
def shot(sc, path, fmt='PNG', q=86): sc.render.image_settings.file_format = fmt; sc.render.image_settings.quality = q; sc.render.filepath = path; bpy.ops.render.render(write_still=True); print('ICON', path)
Z = {'ghiro': 1.5, 'marmotta': 1.72, 'stambecco': 2.15, 'volpe': 1.85, 'gracchio': 1.7, 'gufo': 1.85}
for n, z in Z.items():
    sc, o, cam = setup('figures.blend', (n, n + '_head'), 132, '#6b4a38'); aim(cam, (-1.2, -7, z + .5), (0, 0, z), 128 if n != 'stambecco' else 100); shot(sc, os.path.join(ICON, n + '.webp'), 'WEBP')
sc, o, cam = setup('board.blend', ('quartz', 'enamel'), 1024, '#1c100a')
wall = box('w', (12, .2, 12), (0, .5, 0), wood('wi', '#3a2318', '#74492f', .5, grain='Z'), 0)
rope = mat('rope2', '#d8432b', .65); q, e = o['quartz'], o['enamel']
for k in range(4):
    p = (k - 1.5) * .86; src = q if k % 2 == 0 else e
    for i, ob in enumerate((q,)): c = q.copy(); c.location = (p, 0, p); c.rotation_euler = (0, .3 * k, 0); sc.collection.objects.link(c)
for x, z in ((-1.29, .43), (.43, -1.29), (-.43, 1.29), (1.29, -.43)): c = e.copy(); c.location = (x, .05, z); sc.collection.objects.link(c)
q.hide_render = e.hide_render = True
cu = bpy.data.curves.new('r', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = .1; cu.bevel_resolution = 6; s = cu.splines.new('BEZIER'); P = [(-2.4, -.1, -2.4), (-1.29, -.3, -1.29), (-.43, -.3, -.43), (.43, -.3, .43), (1.29, -.3, 1.29), (2.4, -.1, 2.4)]; s.bezier_points.add(5)
for b, p in zip(s.bezier_points, P): b.co = p; b.handle_left_type = b.handle_right_type = 'AUTO'
ro = bpy.data.objects.new('r', cu); cu.materials.append(rope); sc.collection.objects.link(ro)
cam.data.type = 'ORTHO'; aim(cam, (0, -12, 0), (0, 0, 0), 50)
for size, scale, n in ((512, 3.7, 'icon-512'), (192, 3.7, 'icon-192'), (180, 3.7, 'icon-180'), (512, 4.9, 'icon-512-maskable')):
    cam.data.ortho_scale = scale; sc.render.resolution_x = sc.render.resolution_y = size; shot(sc, os.path.join(ICON, n + '.png'))

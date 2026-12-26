"""The hut behind the table: room-dawn.webp, room-dusk.webp, room-night.webp.
An orthographic 28 x 28 picture whose centre sits at height 7, blurred like a real out-of-focus wall.
blender -b --factory-startup -P blender/room.py"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np, random
PX = 1100
def emit(name, color, k=1):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
    e = t.nodes.new('ShaderNodeEmission'); o = t.nodes.new('ShaderNodeOutputMaterial'); e.inputs[0].default_value = (*lin(color), 1); e.inputs[1].default_value = k
    t.links.new(e.outputs[0], o.inputs[0]); return m
SKY = {
  'dawn':  dict(top='#6f8fb8', low='#f7c9a8', peaks=['#c9b3c4', '#8f86a8', '#4f5878', '#2e3a4c'], snow='#fbe3d8', sun=(3.4, 11.4, .8, '#fff1d8'), key=('#ffd9c0', 900), lamp=350, amb=.35),
  'dusk':  dict(top='#4a4f86', low='#f59a5b', peaks=['#a6667d', '#6e4a72', '#453a5c', '#251f33'], snow='#ffc29a', sun=(-3.6, 9.9, .95, '#ffe0a3'), key=('#ff9e62', 700), lamp=650, amb=.22),
  'night': dict(top='#0b1330', low='#2f4a78', peaks=['#3d5480', '#2a3c63', '#1b2846', '#0e1629'], snow='#a9c4ea', sun=(3.2, 12.6, .75, '#f4f1dc'), key=('#7f9fe0', 260), lamp=900, amb=.1),
}
def gradient(sky):
    vs, fs = [], []; N = 24
    me = bpy.data.meshes.new('sky')
    for i in range(N + 1): z = 20 * i / N; vs += [(-14, 9, z), (14, 9, z)]
    for i in range(N): fs.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    me.from_pydata(vs, [], fs); c = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); a, b = Vector(lin(sky['low'])), Vector(lin(sky['top']))
    for i, v in enumerate(me.vertices): t = min(1, max(0, (v.co.z - 6) / 8)); c.data[i].color = (*a.lerp(b, t), 1)
    m = emit('sky', '#ffffff'); n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Col'; m.node_tree.links.new(n.outputs[0], m.node_tree.nodes['Emission'].inputs[0]); me.materials.append(m)
    bpy.context.scene.collection.objects.link(bpy.data.objects.new('sky', me))
def ridge(y, base, amp, seed, color, snow=None, spires=()):
    rnd = random.Random(seed); X = [-14 + 28 * i / 160 for i in range(161)]; H = []
    for x in X:
        h = base + amp * (noise.noise(Vector((x * .22, seed, 0))) + .45 * noise.noise(Vector((x * .7, seed, 3))) + .16 * noise.noise(Vector((x * 2.6, seed, 7))))
        for cx, w, t in spires: h = max(h, t - abs(x - cx) / w * (t - base) * (1 + .12 * noise.noise(Vector((x * 4, cx, 1)))))
        H.append(h)
    n = len(X); mesh('r', [(x, y, 0) for x in X] + [(x, y, h) for x, h in zip(X, H)], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], emit('r', color), False)
    if snow:
        lo = [h - max(0, (h - base) * (.38 + .3 * noise.noise(Vector((x * 1.9, seed, 9))))) for x, h in zip(X, H)]
        mesh('s', [(x, y - .02, h) for x, h in zip(X, lo)] + [(x, y - .02, h) for x, h in zip(X, H)], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], emit('s', snow, .9), False)
def blur(a, s):
    k = np.exp(-np.arange(-int(3 * s), int(3 * s) + 1) ** 2 / (2 * s * s)); k /= k.sum(); r = len(k) // 2
    for ax in (0, 1):
        p = np.pad(a, [(r, r) if i == ax else (0, 0) for i in range(3)], 'edge'); a = np.apply_along_axis(lambda v: np.convolve(v, k, 'valid'), ax, p)
    return a
only = [a for a in sys.argv[sys.argv.index('--') + 1:]] if '--' in sys.argv else SKY
for name in only:
    S = SKY[name]; sc = reset(); sc.cycles.samples = 48; sc.view_settings.view_transform = 'Standard'
    gradient(S)
    x, z, r, c = S['sun']; o = lathe('sun', [(0, 0), (r, 0)], 48, emit('sun', c, 1.6), 'Y'); o.location = (x, 8.9, z)
    if name == 'night':
        rnd = random.Random(4)
        for i in range(150):
            q = lathe('st', [(0, 0), (rnd.uniform(.02, .055), 0)], 6, emit('st%d' % i, '#ffffff', rnd.uniform(.5, 1.6)), 'Y'); q.location = (rnd.uniform(-10, 10), 8.95, rnd.uniform(9.5, 18))
    P = S['peaks']
    ridge(8, 9.2, 1.6, 2, P[0], S['snow'], [(-5.4, 2.6, 12.2), (-1.0, 2.2, 13.0), (1.9, 1.6, 11.6), (6.3, 2.8, 12.4)])
    ridge(7, 8.0, 1.8, 5, P[1], None, [(-7.6, 2.4, 10.6), (4.4, 2.2, 10.2)]); ridge(6, 6.9, 1.5, 8, P[2]); 
    ridge(5, 5.7, 1.1, 11, P[3])
    wallw = wood('wall', '#3a2417', '#7a5031', .5, .7, 'X'); beamw = wood('beamw', '#2c1a10', '#5a3822', .6, .7, 'X'); post = wood('postw', '#2c1a10', '#5a3822', .6, .7, 'Z')
    W, B, T = 6.6, 3.2, 14.2                                # window half width, sill, top
    for k in range(20):
        z0 = -7 + k * 1.45
        for s in (-1, 1): box('pl', (9, .3, 1.41), (s * (W + 4.5), 0, z0 + .7), wallw, .06, 2)
        if z0 + 1.4 < B or z0 > T: box('pl', (2 * W + .1, .3, 1.41), (0, 0, z0 + .7), wallw, .06, 2)
    dark = mat('dark', '#1a0f0a', .9)
    for s in (-1, 1): box('bk', (12, .1, 32), (s * (W + 6), .25, 7), dark, 0)
    for z0, z1 in ((-9, B), (T, 23)): box('bk', (2 * W + .4, .1, z1 - z0), (0, .25, (z0 + z1) / 2), dark, 0)
    for s in (-1, 0, 1): box('m', (.42 if s else .26, .5, T - B + .4), (s * W, -.05, (T + B) / 2), post, .06, 2)
    for z in (B, T, 9.9): box('m', (2 * W + .8, .55 if z != 9.9 else .3, .46 if z != 9.9 else .22), (0, -.08, z), beamw, .06, 2)
    box('sill', (2 * W + 1.6, 1.2, .2), (0, -.5, B + .2), beamw, .05, 2)
    snow = mat('snow', '#eef3ff', .8)
    for i in range(16): 
        o = lathe('sn', [(0, .34 + .1 * noise.noise(Vector((i, 0, 0)))), (.6, .22), (.9, 0)], 16, snow); o.location = (-W + .4 + i * .84, .55, B + .2)
    curt = mat('curt', '#7a2f33', .95)
    for s in (-1, 1):
        vs, fs = [], []; n = 60
        for i in range(n + 1):
            u = i / n
            for j in range(13): 
                v = j / 12; w = 2.3 * (1 - .55 * math.sin(v * math.pi) ** 2 * .9); vs.append((s * (W + .5 - u * w), -.5 - .16 * math.sin(u * 34), T + .3 - v * (T - B - .2)))
        for i in range(n):
            for j in range(12): a = i * 13 + j; fs.append((a, a + 1, a + 14, a + 13))
        mesh('c', vs, fs, curt)
        box('shelf', (4.6, 1.3, .18), (s * 10.4, -.7, 8.2), beamw, .04, 2)
        for i in range(5):
            col = ['#b5813c', '#1f9d92', '#d8c7a4', '#7a2f33', '#5f7a4a'][i]; h = [.9, .6, 1.1, .7, .8][i]
            o = lathe('jar', [(0, 0), (.3, 0), (.34, h * .7), (.24, h), (0, h)], 20, mat(col, col, .4)); o.location = (s * (8.7 + i * .85), -.75, 8.3)
        lamp = lathe('lamp', [(.12, 1.1), (.9, 0), (.8, 0), (.1, 1.0)], 28, mat('shade', '#c79a4e', .4, .6)); lamp.location = (s * 9.2, -2, 12.2)
        b = bead_ = lathe('bulb', [(0, -.25), (.25, 0), (0, .25)], 14, emit('bulb', '#ffd9a0', 8)); b.location = (s * 9.2, -2, 12.3)
        d = bpy.data.lights.new('l', 'POINT'); d.energy = S['lamp'] * 2.2; d.color = lin('#ffb469'); d.shadow_soft_size = .4; q = bpy.data.objects.new('l', d); q.location = (s * 9.2, -2.6, 11.8); sc.collection.objects.link(q)
    d = bpy.data.lights.new('k', 'AREA'); d.energy = S['key'][1] * 3; d.color = lin(S['key'][0]); d.size = 12; q = bpy.data.objects.new('k', d); q.location = (0, -12, 16); q.rotation_euler = (Vector((0, 0, 6)) - q.location).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(q)
    sc.world.use_nodes = True; bg = sc.world.node_tree.nodes['Background']; bg.inputs[0].default_value = (*lin(S['key'][0]), 1); bg.inputs[1].default_value = S['amb']
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); cam.data.type = 'ORTHO'; cam.data.ortho_scale = 28; cam.location = (0, -30, 7); cam.rotation_euler = (math.pi / 2, 0, 0); sc.collection.objects.link(cam); sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = PX; raw = os.path.join(TMP, f'room-{name}.png'); sc.render.filepath = raw; bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(raw); a = np.empty(PX * PX * 4, np.float32); im.pixels.foreach_get(a); a = a.reshape(PX, PX, 4); a[..., :3] = blur(a[..., :3], 3.2)
    im.pixels.foreach_set(a.ravel().astype(np.float32)); im.update(); sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.quality = 78
    im.save_render(os.path.join(OUT, f'room-{name}.webp'), scene=sc); print('ROOM', name, os.path.getsize(os.path.join(OUT, f'room-{name}.webp')))

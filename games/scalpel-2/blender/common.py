"""Shared helpers for the headless Scalpel 2 art scripts (Blender 5.x).

Run through scripts/art.sh. Every generator is seeded and writes to $S2_OUT.
"""
import bpy, os, math, random
import numpy as np

OUT = os.environ.get('S2_OUT', '/tmp/s2')
os.makedirs(OUT, exist_ok=True)


def reset(samples=24, res=(1024, 1024)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = samples
    s.cycles.use_denoising = False
    s.cycles.device = 'CPU'  # Metal kernels take minutes to compile, these renders seconds
    s.render.resolution_x, s.render.resolution_y = res
    s.render.resolution_percentage = 100
    s.view_settings.view_transform = 'Standard'
    s.view_settings.look = 'None'
    s.render.film_transparent = True
    return s


def link(o):
    bpy.context.scene.collection.objects.link(o)
    return o


def mesh_obj(name, verts, faces, mat=None, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    me.update()
    if smooth:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    o = link(bpy.data.objects.new(name, me))
    if mat:
        me.materials.append(mat)
    return o


def grid(name, half, n, fn, mat):
    """Height field z = fn(x, y) (numpy arrays) on [-half, half]^2."""
    a = np.linspace(-half, half, n)
    X, Y = np.meshgrid(a, a)
    Z = fn(X, Y)
    v = np.stack([X.ravel(), Y.ravel(), Z.ravel()], 1)
    f = []
    for j in range(n - 1):
        for i in range(n - 1):
            k = j * n + i
            f.append((k, k + 1, k + n + 1, k + n))
    return mesh_obj(name, v, f, mat)


def tube(name, pts, radius, mat, seg=20, closed=False, wobble=0.0, seed=0):
    """Smooth tube along points. radius: number or list per point."""
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = 1.0
    c.bevel_resolution = seg // 4
    c.resolution_u = 10
    c.use_fill_caps = True
    sp = c.splines.new('NURBS')
    sp.points.add(len(pts) - 1)
    rnd = random.Random(seed)
    for i, p in enumerate(pts):
        r = radius[i] if isinstance(radius, (list, tuple)) else radius
        sp.points[i].co = (*p, 1)
        sp.points[i].radius = r * (1 + wobble * (rnd.random() - .5) * 2)
    sp.order_u = 4
    sp.use_endpoint_u = not closed
    sp.use_cyclic_u = closed
    c.materials.append(mat)
    return link(bpy.data.objects.new(name, c))


def ball(name, loc, scale, mat, seg=48, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=seg // 2, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    bpy.ops.object.shade_smooth()
    o.data.materials.append(mat)
    return o


def displace(o, strength, size, kind='CLOUDS', depth=2, sub=0):
    if sub:
        m = o.modifiers.new('s', 'SUBSURF')
        m.levels = m.render_levels = sub
    t = bpy.data.textures.new(o.name + 't', kind)
    if hasattr(t, 'noise_scale'):
        t.noise_scale = size
    if hasattr(t, 'noise_depth'):
        t.noise_depth = depth
    m = o.modifiers.new('d', 'DISPLACE')
    m.texture = t
    m.strength = strength
    m.mid_level = .5
    m.texture_coords = 'GLOBAL'
    return o


def lin(c):
    """Colours in the scripts are written as they look on screen (sRGB)."""
    return tuple(v / 12.92 if v <= .04045 else ((v + .055) / 1.055) ** 2.4 for v in c)


class NG:
    """Tiny node-graph builder: every method returns an output socket."""

    def __init__(self, mat):
        self.m = mat
        self.t = mat.node_tree
        self.t.nodes.clear()
        self.pos = self.n('ShaderNodeNewGeometry').outputs['Position']

    def n(self, kind, **kw):
        nd = self.t.nodes.new(kind)
        for k, v in kw.items():
            setattr(nd, k, v)
        return nd

    def put(self, sock, v):
        if hasattr(v, 'is_output') or isinstance(v, bpy.types.NodeSocket):
            self.t.links.new(v, sock)
        elif isinstance(v, (tuple, list)) and len(v) == 3 and sock.type == 'RGBA':
            sock.default_value = (*lin(v), 1)
        else:
            sock.default_value = v

    def scaled(self, sx, sy, sz, rot=0):
        nd = self.n('ShaderNodeMapping')
        self.put(nd.inputs['Vector'], self.pos)
        nd.inputs['Scale'].default_value = (sx, sy, sz)
        nd.inputs['Rotation'].default_value = (0, 0, rot)
        return nd.outputs[0]

    def noise(self, scale, detail=4, rough=.55, dist=0, vec=None):
        nd = self.n('ShaderNodeTexNoise')
        self.put(nd.inputs['Vector'], vec or self.pos)
        for k, v in (('Scale', scale), ('Detail', detail), ('Roughness', rough), ('Distortion', dist)):
            nd.inputs[k].default_value = v
        return nd.outputs[0]

    def voronoi(self, scale, feature='F1', vec=None, rnd=1.0):
        nd = self.n('ShaderNodeTexVoronoi', feature=feature)
        self.put(nd.inputs['Vector'], vec or self.pos)
        nd.inputs['Scale'].default_value = scale
        nd.inputs['Randomness'].default_value = rnd
        return nd.outputs['Distance']

    def ramp(self, fac, *stops):
        """stops: (position, value|rgb)"""
        nd = self.n('ShaderNodeValToRGB')
        self.put(nd.inputs[0], fac)
        el = nd.color_ramp.elements
        while len(el) < len(stops):
            el.new(.5)
        for e, (p, c) in zip(el, stops):
            e.position = p
            e.color = (*lin(c), 1) if isinstance(c, (tuple, list)) else (c, c, c, 1)
        return nd.outputs[0]

    def mix(self, fac, a, b, mode='MIX'):
        nd = self.n('ShaderNodeMix', data_type='RGBA', blend_type=mode)
        self.put(nd.inputs[0], fac)
        self.put(nd.inputs[6], a)
        self.put(nd.inputs[7], b)
        return nd.outputs[2]

    def math(self, op, a, b=0.0):
        nd = self.n('ShaderNodeMath', operation=op)
        self.put(nd.inputs[0], a)
        self.put(nd.inputs[1], b)
        return nd.outputs[0]

    def ao(self, dist=.25):
        nd = self.n('ShaderNodeAmbientOcclusion', samples=8)
        nd.inputs['Distance'].default_value = dist
        return nd.outputs['AO']

    def facing(self):
        nd = self.n('ShaderNodeLayerWeight')
        nd.inputs['Blend'].default_value = .35
        return nd.outputs['Facing']

    def veins(self, scale, width=.03, dist=1.2):
        """0..1 mask of thin branching lines."""
        w = self.noise(scale * .6, 2, .5)
        nd = self.n('ShaderNodeTexVoronoi', feature='DISTANCE_TO_EDGE')
        v = self.n('ShaderNodeVectorMath', operation='ADD')
        self.put(v.inputs[0], self.pos)
        c = self.n('ShaderNodeVectorMath', operation='SCALE')
        cn = self.n('ShaderNodeTexNoise')
        self.put(cn.inputs['Vector'], self.pos)
        cn.inputs['Scale'].default_value = scale * 1.4
        self.put(c.inputs[0], cn.outputs[1])
        c.inputs['Scale'].default_value = dist * .3
        self.put(v.inputs[1], c.outputs[0])
        self.put(nd.inputs['Vector'], v.outputs[0])
        nd.inputs['Scale'].default_value = scale
        line = self.ramp(nd.outputs['Distance'], (0, 1.0), (width, .0))
        keep = self.ramp(w, (.42, 0.0), (.58, 1.0))
        return self.math('MULTIPLY', line, keep)


def tissue(name, build):
    """build(g) -> (color socket, bump socket). Two emission passes share it."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    g = NG(m)
    col, bump = build(g)
    aon = g.ramp(g.ao(.3), (0.0, (.33, .24, .30)), (.85, (1, 1, 1)))
    shaded = g.mix(1.0, col, aon, 'MULTIPLY')
    em = g.n('ShaderNodeEmission')
    g.put(em.inputs[0], shaded)
    sep = g.n('ShaderNodeSeparateXYZ')
    g.put(sep.inputs[0], g.pos)
    h = g.math('ADD', sep.outputs[2], bump)
    eh = g.n('ShaderNodeEmission')
    g.put(eh.inputs[0], h)
    out = g.n('ShaderNodeOutputMaterial')
    m['_c'], m['_h'] = em.name, eh.name
    m['_o'] = out.name
    return m


def set_pass(which):
    for m in bpy.data.materials:
        if '_c' in m:
            t = m.node_tree
            t.links.new(t.nodes[m['_c' if which == 'color' else '_h']].outputs[0], t.nodes[m['_o']].inputs[0])


def ortho_cam(half, res):
    s = bpy.context.scene
    c = bpy.data.cameras.new('c')
    c.type = 'ORTHO'
    c.ortho_scale = half * 2
    o = link(bpy.data.objects.new('c', c))
    o.location = (0, 0, 6)
    c.clip_end = 20
    s.camera = o
    s.render.resolution_x = s.render.resolution_y = res


def bake_patch(name, half=1.6, res=1024, hres=65, nstrength=1.0):
    """Top-down bake: <name>_c.png, <name>_n.png, <name>_h.bin (int16, 1/8000 u)."""
    s = bpy.context.scene
    ortho_cam(half, res)
    set_pass('color')
    s.render.image_settings.file_format = 'PNG'
    s.render.image_settings.color_mode = 'RGB'
    s.render.filepath = f'{OUT}/{name}_c.png'
    bpy.ops.render.render(write_still=True)
    set_pass('height')
    s.render.image_settings.file_format = 'OPEN_EXR'
    s.render.image_settings.color_mode = 'RGB'
    s.render.image_settings.color_depth = '32'
    s.render.filepath = f'{OUT}/{name}_h.exr'
    bpy.ops.render.render(write_still=True)
    im = bpy.data.images.load(f'{OUT}/{name}_h.exr')
    im.colorspace_settings.name = 'Non-Color'
    a = np.array(im.pixels[:], dtype=np.float32).reshape(res, res, -1)[..., 0]
    px = 2 * half / res
    b = (np.roll(a, 1, 0) + 2 * a + np.roll(a, -1, 0)) / 4
    b = (np.roll(b, 1, 1) + 2 * b + np.roll(b, -1, 1)) / 4
    # coarse height for the mesh, box filtered
    k = np.linspace(0, res - 1, hres)
    r = res // hres // 2
    pad = np.pad(b, r, mode='edge')
    H = np.zeros((hres, hres), np.float32)
    for j in range(hres):
        for i in range(hres):
            y, x = int(k[j]) + r, int(k[i]) + r
            H[j, i] = pad[y - r:y + r + 1, x - r:x + r + 1].mean()
    # normals only carry what the coarse mesh cannot
    t = np.linspace(0, hres - 1, res)
    i0 = np.minimum(t.astype(int), hres - 2)
    f = t - i0
    Hx = H[:, i0] * (1 - f) + H[:, i0 + 1] * f
    up = Hx[i0] * (1 - f[:, None]) + Hx[i0 + 1] * f[:, None]
    b = b - up
    dy, dx = np.gradient(b, px)
    lim = 2.2
    dx, dy = np.clip(dx, -lim, lim) * nstrength, np.clip(dy, -lim, lim) * nstrength
    n = np.stack([-dx, -dy, np.ones_like(dx)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    rgb = np.concatenate([n * .5 + .5, np.ones((res, res, 1))], -1).astype(np.float32)
    o = bpy.data.images.new('n', res, res, float_buffer=False)
    o.colorspace_settings.name = 'Non-Color'
    o.pixels = rgb.ravel()
    o.filepath_raw = f'{OUT}/{name}_n.png'
    o.file_format = 'PNG'
    o.save()
    (np.clip(H * 8000, -32000, 32000)).astype('<i2').tofile(f'{OUT}/{name}_h.bin')
    os.remove(f'{OUT}/{name}_h.exr')
    print('BAKED', name, float(H.min()), float(H.max()))

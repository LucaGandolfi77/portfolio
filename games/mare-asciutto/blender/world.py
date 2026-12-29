"""Puts a whole map together in Blender from what the game dumped: ground, props, sky. Used by the light bake and by the pictures."""
from lib import *
import json, numpy as np, random, props, vehicles
RAW = os.environ.get('MARE_RAW', '/Volumes/PortableSSD/portfolio-desert-sniper-tmp/raw')
_lib = {}
def model(D, n):
    if n in _lib: return _lib[n]
    r = D[n](); parts = r.n if hasattr(r, 'n') else {'b': (r, Vector())}; o = []
    for k, (p, at) in parts.items():
        me = make_mesh(f'{n}_{k}', p); bpy.context.scene.collection.objects.unlink(me); me.data.materials.clear(); me.data.materials.append(paint_mat()); o.append((me.data, at, k))
    _lib[n] = o; return o
def put(D, n, x, z, y, rot, s=1, hide=()):
    """game coordinates in, Blender out: (x, y up, z) -> (x, -z, y); a model facing -Y faces +z"""
    obs = []
    for me, at, k in model(D, n):
        if k in hide: continue
        o = bpy.data.objects.new(f'{n}_{k}', me); bpy.context.scene.collection.objects.link(o); o.matrix_world = Matrix.Translation((x, -z, y)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Scale(s, 4) @ Matrix.Translation(at); obs.append(o)
    return obs
def paint_mat():
    m = bpy.data.materials.get('paint')
    if m: return m
    m = bpy.data.materials.new('paint'); m.use_nodes = True; t = m.node_tree; b = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED'); L = t.links.new
    a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; uv = t.nodes.new('ShaderNodeUVMap'); sx = t.nodes.new('ShaderNodeSeparateXYZ'); L(uv.outputs[0], sx.inputs[0])
    n = t.nodes.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = 1.6; n.inputs['Detail'].default_value = 9; g = t.nodes.new('ShaderNodeTexCoord'); L(g.outputs['Object'], n.inputs['Vector']); r = t.nodes.new('ShaderNodeMapRange'); r.inputs[1].default_value = .3; r.inputs[2].default_value = .72; r.inputs[3].default_value = .62; r.inputs[4].default_value = 1.18; L(n.outputs[0], r.inputs[0])
    mx = t.nodes.new('ShaderNodeVectorMath'); mx.operation = 'SCALE'; L(a.outputs[0], mx.inputs[0]); L(r.outputs[0], mx.inputs['Scale']); L(mx.outputs[0], b.inputs['Base Color'])
    def kind(i, lo=.5): c = t.nodes.new('ShaderNodeMath'); c.operation = 'COMPARE'; c.inputs[1].default_value = (i + .5) / 16; c.inputs[2].default_value = .02; L(sx.outputs[0], c.inputs[0]); return c.outputs[0]
    add = t.nodes.new('ShaderNodeMath'); add.operation = 'ADD'; L(kind(BRASS), add.inputs[0]); L(kind(COPPER), add.inputs[1]); L(add.outputs[0], b.inputs['Metallic']); ru = t.nodes.new('ShaderNodeMapRange'); ru.inputs[3].default_value = .62; ru.inputs[4].default_value = .34; L(add.outputs[0], ru.inputs[0]); L(ru.outputs[0], b.inputs['Roughness'])
    L(a.outputs[0], b.inputs['Emission Color']); e = t.nodes.new('ShaderNodeMath'); e.operation = 'MULTIPLY'; e.inputs[1].default_value = 3; L(kind(GLOW), e.inputs[0]); L(e.outputs[0], b.inputs['Emission Strength']); return m
def ground(id, skip=1):
    J = json.load(open(f'{RAW}/{id}.json')); N = J['N']; A = np.fromfile(f'{RAW}/{id}.f32', dtype=np.float32).reshape(3, N, N); st = J['size'] / (N - 1); h, salt, wear = A
    X, Z = np.meshgrid(J['x0'] + np.arange(N) * st, J['z0'] + np.arange(N) * st); v = np.stack([X, -Z, h], -1).reshape(-1, 3); i = np.arange(N * N).reshape(N, N); a = i[:-1, :-1].ravel(); f = np.stack([a, a + N, a + N + 1, a + 1], -1)
    me = bpy.data.meshes.new('ground'); me.vertices.add(len(v)); me.vertices.foreach_set('co', v.astype(np.float32).ravel()); me.loops.add(f.size); me.loops.foreach_set('vertex_index', f.ravel().astype(np.int32)); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start', np.arange(0, f.size, 4, dtype=np.int32)); me.polygons.foreach_set('use_smooth', np.ones(len(f), bool)); me.update(); me.validate()
    uv = me.uv_layers.new(name='UVMap'); U = np.stack([(X - J['x0']) / J['size'], 1 - (Z - J['z0']) / J['size']], -1).reshape(-1, 2)[f.ravel()]; uv.data.foreach_set('uv', U.astype(np.float32).ravel())
    ca = me.color_attributes.new('Color', 'FLOAT_COLOR', 'POINT'); c = np.ones((N * N, 4), np.float32); c[:, 0] = salt.ravel(); c[:, 1] = wear.ravel(); ca.data.foreach_set('color', c.ravel())
    ob = bpy.data.objects.new('ground', me); bpy.context.scene.collection.objects.link(ob); me.materials.append(ground_mat()); return ob, J
SAND, SALT_, ROAD = (.60, .375, .205), (.76, .67, .55), (.40, .255, .15)
def ground_mat():
    m = bpy.data.materials.new('ground'); m.use_nodes = True; t = m.node_tree; b = next(q for q in t.nodes if q.type == 'BSDF_PRINCIPLED'); L = t.links.new; b.inputs['Roughness'].default_value = .92; a = t.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; s = t.nodes.new('ShaderNodeSeparateColor'); L(a.outputs[0], s.inputs[0])
    def mix(f, x, y): q = t.nodes.new('ShaderNodeMix'); q.data_type = 'RGBA'; L(f, q.inputs[0]); [L(k, q.inputs[i]) if hasattr(k, 'links') else setattr(q.inputs[i], 'default_value', (*k, 1)) for i, k in ((6, x), (7, y))]; return q.outputs[2]
    c = mix(s.outputs[1], mix(s.outputs[0], SAND, SALT_), ROAD); L(c, b.inputs['Base Color'])
    g = t.nodes.new('ShaderNodeTexCoord'); w = t.nodes.new('ShaderNodeTexWave'); w.inputs['Scale'].default_value = 1.1; w.inputs['Distortion'].default_value = 9; w.inputs['Detail'].default_value = 3; w.inputs['Detail Scale'].default_value = .5; w.bands_direction = 'Y'; L(g.outputs['Object'], w.inputs['Vector']); v = t.nodes.new('ShaderNodeTexVoronoi'); v.feature = 'DISTANCE_TO_EDGE'; v.inputs['Scale'].default_value = .62; L(g.outputs['Object'], v.inputs['Vector']); vr = t.nodes.new('ShaderNodeMapRange'); vr.inputs[2].default_value = .035; L(v.outputs[0], vr.inputs[0]); q = t.nodes.new('ShaderNodeMix'); L(s.outputs[0], q.inputs[0]); L(w.outputs[1], q.inputs[2]); L(vr.outputs[0], q.inputs[3]); bu = t.nodes.new('ShaderNodeBump'); bu.inputs['Strength'].default_value = .5; bu.inputs['Distance'].default_value = .05; L(q.outputs[0], bu.inputs['Height']); L(bu.outputs[0], b.inputs['Normal']); return m
def sky(az, el, sun=(1, .86, .66), power=4.2, amb=1.0, top=(.16, .34, .62), low=(.86, .66, .45), angle=.012):
    """az: degrees, 0 = from behind the targets (-z in the game), 90 = from the right (+x)"""
    s = bpy.data.lights.new('sun', 'SUN'); s.energy = power; s.color = sun; s.angle = angle; o = bpy.data.objects.new('sun', s); bpy.context.scene.collection.objects.link(o); a, e = math.radians(az), math.radians(el); d = Vector((math.sin(a) * math.cos(e), math.cos(a) * math.cos(e), math.sin(e))); o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    w = bpy.data.worlds.new('w'); bpy.context.scene.world = w; w.use_nodes = True; t = w.node_tree; L = t.links.new; b = t.nodes['Background']; g = t.nodes.new('ShaderNodeTexCoord'); x = t.nodes.new('ShaderNodeSeparateXYZ'); L(g.outputs['Generated'], x.inputs[0]); r = t.nodes.new('ShaderNodeValToRGB'); L(x.outputs[2], r.inputs[0]); r.color_ramp.elements[0].color = (*low, 1); r.color_ramp.elements[1].color = (*top, 1); r.color_ramp.elements[1].position = .55; r.color_ramp.elements.new(.12).color = (*[low[i] * .55 + top[i] * .6 for i in range(3)], 1); L(r.outputs[0], b.inputs[0]); b.inputs[1].default_value = amb; return d
def cycles(samples):
    sc = bpy.context.scene; sc.render.engine = 'CYCLES'; sc.cycles.samples = samples; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 4
    p = bpy.context.preferences.addons['cycles'].preferences
    try: p.compute_device_type = 'METAL'; p.get_devices(); [setattr(d, 'use', True) for d in p.devices]; sc.cycles.device = 'GPU'
    except Exception as e: print('CPU', e)
def haze(density, c=(.9, .74, .56)):
    """aerial perspective, added in the compositor-free way: a mist pass is not needed, fog is a thin volume box"""
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 550, 60)); o = bpy.context.object; o.scale = (3000, 3000, 160); m = bpy.data.materials.new('haze'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); a = t.nodes.new('ShaderNodeOutputMaterial'); v = t.nodes.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = (*c, 1); v.inputs['Density'].default_value = density; t.links.new(v.outputs[0], a.inputs['Volume']); o.data.materials.append(m)

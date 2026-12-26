"""Glass tiles, marks, lead, frost and shards for the board atlas.
blender -b --factory-startup -P tiles.py -- <out dir> [tile,tile,...]
Every tile is rendered from above in neutral glass, in four passes: surface normal,
thickness, reflections, light gathered under the glass. The game tints them."""
import bpy, math, os, random, sys
OUT = sys.argv[sys.argv.index('--') + 1]; os.makedirs(OUT, exist_ok=True)
PX = 192
ARGS = sys.argv[sys.argv.index('--') + 1:]; ONLY = ARGS[1].split(',') if len(ARGS) > 1 else None
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S.render.engine = 'CYCLES'
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception as e: print('cpu', e)
S.render.resolution_x = S.render.resolution_y = PX
S.render.film_transparent = True
S.render.image_settings.color_mode = 'RGBA'
S.view_settings.view_transform = 'Raw' if 'Raw' in [i.identifier for i in S.view_settings.bl_rna.properties['view_transform'].enum_items] else 'Standard'
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam)
cam.data.type = 'ORTHO'; cam.data.ortho_scale = 1; cam.location.z = 10; S.camera = cam

def nodes(m):
    m.use_nodes = True; t = m.node_tree; t.nodes.clear(); return t, t.nodes, t.links
def mat_normal():
    m = bpy.data.materials.new('N'); t, n, l = nodes(m)
    g = n.new('ShaderNodeNewGeometry'); a = n.new('ShaderNodeVectorMath'); a.operation = 'MULTIPLY_ADD'
    a.inputs[1].default_value = (.5,) * 3; a.inputs[2].default_value = (.5,) * 3
    e = n.new('ShaderNodeEmission'); o = n.new('ShaderNodeOutputMaterial')
    l.new(g.outputs['Normal'], a.inputs[0]); l.new(a.outputs[0], e.inputs[0]); l.new(e.outputs[0], o.inputs[0]); return m
def mat_height():
    m = bpy.data.materials.new('T'); t, n, l = nodes(m)
    g = n.new('ShaderNodeNewGeometry'); s = n.new('ShaderNodeSeparateXYZ'); e = n.new('ShaderNodeEmission'); o = n.new('ShaderNodeOutputMaterial')
    l.new(g.outputs['Position'], s.inputs[0]); l.new(s.outputs[2], e.inputs[0]); l.new(e.outputs[0], o.inputs[0]); return m
def mat_gloss(rough=.04):
    m = bpy.data.materials.new('H'); t, n, l = nodes(m)
    f = n.new('ShaderNodeFresnel'); f.inputs[0].default_value = 1.6
    g = n.new('ShaderNodeBsdfAnisotropic') if hasattr(bpy.types, 'ShaderNodeBsdfAnisotropic') else n.new('ShaderNodeBsdfGlossy')
    g.inputs['Roughness'].default_value = rough
    k = n.new('ShaderNodeEmission'); k.inputs[0].default_value = (0, 0, 0, 1)
    x = n.new('ShaderNodeMixShader'); o = n.new('ShaderNodeOutputMaterial')
    b = n.new('ShaderNodeMath'); b.operation = 'MULTIPLY'; b.inputs[1].default_value = 4; b.use_clamp = True
    l.new(f.outputs[0], b.inputs[0]); l.new(b.outputs[0], x.inputs[0]); l.new(k.outputs[0], x.inputs[1]); l.new(g.outputs[0], x.inputs[2]); l.new(x.outputs[0], o.inputs[0]); return m
def mat_glass(rough=0.0):
    m = bpy.data.materials.new('G'); t, n, l = nodes(m)
    g = n.new('ShaderNodeBsdfGlass'); g.inputs['IOR'].default_value = 1.5; g.inputs['Roughness'].default_value = rough
    o = n.new('ShaderNodeOutputMaterial'); l.new(g.outputs[0], o.inputs[0]); return m
def mat_pbr(col, metal, rough, bump=0):
    m = bpy.data.materials.new('P'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 9; t.inputs['Detail'].default_value = 8
        c = n.new('ShaderNodeTexCoord'); l.new(c.outputs['Object'], t.inputs[0])
        k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; l.new(t.outputs[0], k.inputs['Height']); l.new(k.outputs[0], b.inputs['Normal'])
    return m

# worlds: softboxes that only depend on direction, so neighbouring tiles match
def world(kind):
    w = bpy.data.worlds.new(kind); w.use_nodes = True; t = w.node_tree; n, l = t.nodes, t.links; n.clear()
    bg = n.new('ShaderNodeBackground'); o = n.new('ShaderNodeOutputWorld'); l.new(bg.outputs[0], o.inputs[0])
    c = n.new('ShaderNodeTexCoord'); total = None
    boxes = [((-.62, .62, .48), .90, .975, 2.6), ((.75, -.5, .43), .955, .985, .9), ((0, .2, .98), .3, 1.2, .16)] if kind == 'soft' else [((-.3, .4, .86), -.2, 1.1, 1.0)]
    for d, a, b, s in boxes:
        L = math.sqrt(sum(v * v for v in d))
        dot = n.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = tuple(v / L for v in d); l.new(c.outputs['Generated'], dot.inputs[0])
        mr = n.new('ShaderNodeMapRange'); mr.interpolation_type = 'SMOOTHSTEP'; mr.inputs[1].default_value = a; mr.inputs[2].default_value = b; mr.inputs[4].default_value = s
        l.new(dot.outputs['Value'], mr.inputs[0])
        if total is None: total = mr.outputs[0]
        else:
            ad = n.new('ShaderNodeMath'); l.new(total, ad.inputs[0]); l.new(mr.outputs[0], ad.inputs[1]); total = ad.outputs[0]
    l.new(total, bg.inputs[1]); return w
W_SOFT, W_FILL = world('soft'), world('fill')

def round_poly(pts, rc, ri):
    out = []; n = len(pts)
    for i in range(n):
        a, b, c = pts[i - 1], pts[i], pts[(i + 1) % n]
        u = (a[0] - b[0], a[1] - b[1]); v = (c[0] - b[0], c[1] - b[1]); lu, lv = math.hypot(*u), math.hypot(*v)
        u = (u[0] / lu, u[1] / lu); v = (v[0] / lv, v[1] / lv)
        convex = (-u[0]) * v[1] - (-u[1]) * v[0] > 0
        r = min(rc if convex else ri, lu / 2, lv / 2)
        s = (b[0] + u[0] * r, b[1] + u[1] * r); e = (b[0] + v[0] * r, b[1] + v[1] * r); o = (b[0] + (u[0] + v[0]) * r, b[1] + (u[1] + v[1]) * r)
        a0 = math.atan2(s[1] - o[1], s[0] - o[0]); a1 = math.atan2(e[1] - o[1], e[0] - o[0])
        d = (a1 - a0 + math.pi) % (2 * math.pi) - math.pi
        for k in range(17): t = a0 + d * k / 16; out.append((o[0] + r * math.cos(t), o[1] + r * math.sin(t)))
    return out
def slab(pts, rc=.25, ri=.1, bev=.17, ext=.09, sharp=False):
    cu = bpy.data.curves.new('s', 'CURVE'); cu.dimensions = '2D'; cu.fill_mode = 'BOTH'
    P = pts if sharp else round_poly(pts, rc, ri); sp = cu.splines.new('POLY'); sp.points.add(len(P) - 1)
    for q, (x, y) in zip(sp.points, P): q.co = (x, y, 0, 1)
    sp.use_cyclic_u = True; cu.extrude = ext; cu.bevel_depth = bev; cu.bevel_resolution = 1 if sharp else 10; cu.offset = -bev
    o = bpy.data.objects.new('s', cu); S.collection.objects.link(o); o.location.z = bev + ext
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
    ob = bpy.data.objects.new('m', me); S.collection.objects.link(ob); ob.location.z = bev + ext
    if not sharp:
        for f in me.polygons: f.use_smooth = True
    return ob
def prim(fn, smooth=True, **k):
    fn(**k); o = bpy.context.active_object
    if smooth:
        for f in o.data.polygons: f.use_smooth = True
    return o
g = .035
def rect(x0, y0, x1, y1): return [(x0 + g, y0 + g), (x1 - g, y0 + g), (x1 - g, y1 - g), (x0 + g, y1 - g)]
plus = [(-.5 + g, -1.5), (.5 - g, -1.5), (.5 - g, -.5 + g), (1.5, -.5 + g), (1.5, .5 - g), (.5 - g, .5 - g), (.5 - g, 1.5), (-.5 + g, 1.5), (-.5 + g, .5 - g), (-1.5, .5 - g), (-1.5, -.5 + g), (-.5 + g, -.5 + g)]
M = bpy.ops.mesh
def bubbles(spec):
    return [prim(M.primitive_uv_sphere_add, segments=40, ring_count=20, radius=r, location=(x, y, .1)) for x, y, r in spec]
def cane():
    r = []
    for k in (-.2, 0, .2):
        o = prim(M.primitive_cylinder_add, vertices=40, radius=.05, depth=.5 - abs(k) * .7, location=(k * .72, k * .72, .1), rotation=(math.pi / 2, 0, math.radians(45))); r.append(o)
    return r
def ring(): return [prim(M.primitive_torus_add, major_radius=.17, minor_radius=.055, major_segments=64, minor_segments=20, location=(0, 0, .1))]
def gem(): return [prim(M.primitive_cone_add, smooth=False, vertices=4, radius1=.27, radius2=.09, depth=.16, location=(0, 0, .1))]
def star(): return [prim(M.primitive_cylinder_add, vertices=32, radius=.045, depth=.44, location=(0, 0, .1), rotation=(math.pi / 2, 0, a)) for a in (0, math.pi / 2)]
def shard(seed):
    r = random.Random(seed); n = r.choice([3, 4, 4, 5]); a = sorted((k + r.uniform(-.3, .3)) * 2 * math.pi / n for k in range(n))
    return [slab([(math.cos(t) * r.uniform(.24, .46), math.sin(t) * r.uniform(.2, .46)) for t in a], bev=.05, ext=.03, sharp=True)]
T = {
 'g0': lambda: [slab(rect(-.5, -.5, .5, .5))], 'g1': lambda: [slab(rect(-1.5, -.5, 1.5, .5))], 'g2': lambda: [slab(rect(-.5, -1.5, .5, 1.5))],
 'g3': lambda: [slab(plus)], 'g4': lambda: [slab(rect(-1.5, -1.5, 1.5, 1.5))],
 'm1': lambda: bubbles([(-.13, -.1, .12), (.13, -.06, .085), (-.01, .16, .07)]), 'm2': cane, 'm3': ring, 'm4': gem, 'm5': star,
 'm6': lambda: bubbles([(.18, .16, .035), (-.2, -.12, .028), (.02, -.2, .02)]),
}
for k in range(8): T[f's{k}'] = (lambda k=k: shard(40 + k))
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); S.collection.objects.link(sun)
sun.rotation_euler = (math.radians(-32), math.radians(-30), 0); sun.data.angle = .06; sun.data.energy = 2.2
floor = prim(M.primitive_plane_add, smooth=False, size=40, location=(0, 0, -.06)); floor.data.materials.append(mat_pbr((.8, .8, .8), 0, 1))
def shot(name, samples, depth='16', caustic=False):
    S.cycles.samples = samples; S.cycles.use_denoising = caustic; S.render.image_settings.color_depth = depth
    S.render.filepath = f'{OUT}/{name}.png'; bpy.ops.render.render(write_still=True)
mats = dict(n=mat_normal(), t=mat_height(), h=mat_gloss(), c=mat_glass())
black = bpy.data.worlds.new('black'); black.use_nodes = True
for nd in black.node_tree.nodes:
    if nd.type == 'BACKGROUND': nd.inputs[1].default_value = 0
S.cycles.caustics_refractive = True; S.cycles.blur_glossy = 0
def use(obs, m):
    for o in obs: o.data.materials.clear(); o.data.materials.append(m)
for name, make in T.items():
    if ONLY and name not in ONLY: continue
    obs = make()
    floor.hide_render = True; sun.hide_render = True; S.world = black
    use(obs, mats['n']); shot(name + '_n', 32); use(obs, mats['t']); shot(name + '_t', 32)
    S.world = W_SOFT; use(obs, mats['h']); shot(name + '_h', 64)
    floor.hide_render = False; sun.hide_render = False; S.world = W_FILL; use(obs, mats['c']); shot(name + '_c', 256, caustic=True)
    for o in obs: bpy.data.objects.remove(o)
# lead came: full colour. Frost: sandblasted face
floor.hide_render = True; S.world = W_SOFT; sun.hide_render = False
S.view_settings.view_transform = 'Standard'
o = slab(rect(-.5, -.5, .5, .5), rc=.12, bev=.1); use([o], mat_pbr((.16, .18, .22), .9, .42, .25)); r1 = prim(M.primitive_uv_sphere_add, radius=.13, location=(0, 0, .3)); use([r1], mat_pbr((.3, .32, .36), 1, .3)); r1.scale.z = .6
shot('lead', 96, '8'); bpy.data.objects.remove(o); bpy.data.objects.remove(r1)
o = slab(rect(-.5, -.5, .5, .5), rc=.2, bev=.15); use([o], mat_pbr((.75, .8, .86), 0, .75, .55)); shot('frost', 96, '8')

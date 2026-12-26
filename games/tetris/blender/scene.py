"""Backgrounds, board frame and icon art.
blender -b --factory-startup -P scene.py -- <out dir> <bg0..bg4|frame|icon> [size] [samples]"""
import bpy, math, random, sys
OUT, WHAT, *R = sys.argv[sys.argv.index('--') + 1:]
SIZE = int(R[0]) if R else 1280; SMP = int(R[1]) if len(R) > 1 else 96
S = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)
S.render.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences
try:
    p.compute_device_type = 'METAL'; p.get_devices()
    for d in p.devices: d.use = True
    S.cycles.device = 'GPU'
except Exception: pass
S.cycles.samples = SMP; S.cycles.use_denoising = True; S.cycles.max_bounces = 14; S.cycles.transmission_bounces = 12
S.view_settings.view_transform = 'AgX'
def link(o): S.collection.objects.link(o); return o
def mat(name, col, rough=.5, metal=0, trans=0, emit=0, bump=0, scale=8):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links
    b = next(x for x in n if x.type == 'BSDF_PRINCIPLED'); i = b.inputs
    i['Base Color'].default_value = (*col, 1); i['Roughness'].default_value = rough; i['Metallic'].default_value = metal
    i['Transmission Weight'].default_value = trans; i['IOR'].default_value = 1.48
    if emit: i['Emission Color'].default_value = (*col, 1); i['Emission Strength'].default_value = emit
    if bump:
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 9
        k = n.new('ShaderNodeBump'); k.inputs['Strength'].default_value = bump; l.new(t.outputs[0], k.inputs['Height']); l.new(k.outputs[0], b.inputs['Normal'])
    return m
def lathe(prof, m, loc, scale=1, steps=72, thick=.05):
    vs, fs = [], []; n = len(prof)
    for a in range(steps):
        t = 2 * math.pi * a / steps
        for r, z in prof: vs.append((r * math.cos(t), r * math.sin(t), z))
    for a in range(steps):
        for k in range(n - 1):
            b = (a + 1) % steps; fs.append((a * n + k, b * n + k, b * n + k + 1, a * n + k + 1))
    me = bpy.data.meshes.new('v'); me.from_pydata(vs, [], fs); o = link(bpy.data.objects.new('v', me))
    so = o.modifiers.new('s', 'SOLIDIFY'); so.thickness = thick; ss = o.modifiers.new('u', 'SUBSURF'); ss.levels = ss.render_levels = 2
    for f in me.polygons: f.use_smooth = True
    me.materials.append(m); o.location = loc; o.scale = (scale,) * 3; return o
def box(size, loc, m, bev=.03, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot); o = bpy.context.active_object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('b', 'BEVEL'); b.width = bev; b.segments = 4; o.data.materials.append(m)
    for f in o.data.polygons: f.use_smooth = True
    return o
def area(loc, rot, size, e, col): 
    d = bpy.data.lights.new('a', 'AREA'); d.size = size; d.energy = e; d.color = col; o = link(bpy.data.objects.new('a', d)); o.location = loc; o.rotation_euler = rot; return o
def camera(loc, rot, lens=50, ortho=None):
    c = bpy.data.cameras.new('c'); o = link(bpy.data.objects.new('c', c)); o.location = loc; o.rotation_euler = rot; c.lens = lens
    if ortho: c.type = 'ORTHO'; c.ortho_scale = ortho
    S.camera = o; return c
def world(col, s):
    w = bpy.data.worlds.new('w'); w.use_nodes = True; b = next(x for x in w.node_tree.nodes if x.type == 'BACKGROUND'); b.inputs[0].default_value = (*col, 1); b.inputs[1].default_value = s; S.world = w
PROF = {
 'vase': [(.02, 0), (.42, 0), (.5, .1), (.62, .5), (.5, .95), (.22, 1.3), (.2, 1.6), (.34, 1.8)],
 'bottle': [(.02, 0), (.38, 0), (.42, .1), (.42, .9), (.3, 1.15), (.13, 1.3), (.12, 1.9), (.17, 1.94)],
 'bowl': [(.02, 0), (.25, 0), (.3, .06), (.62, .3), (.8, .62), (.86, .7)],
 'orb': [(.02, 0), (.3, .02), (.6, .3), (.7, .7), (.55, 1.1), (.25, 1.32), (.14, 1.42), (.18, 1.52)],
 'flute': [(.02, 0), (.34, 0), (.3, .05), (.06, .12), (.05, .8), (.2, 1.05), (.3, 1.6), (.28, 1.9)],
}
MOOD = {  # wall, sky through the window, sun colour, sun strength, lamp, glass colours
 'bg0': dict(wall=(.10, .16, .20), sky=(.45, .72, .85), sun=(1, .78, .55), e=5, amb=.25, cols=[(.1, .55, .6), (.9, .45, .15), (.8, .85, .8), (.15, .3, .7)]),
 'bg1': dict(wall=(.16, .08, .05), sky=(.9, .32, .08), sun=(1, .5, .2), e=6, amb=.12, cols=[(.95, .4, .08), (.8, .12, .08), (.95, .75, .4), (.4, .12, .1)]),
 'bg2': dict(wall=(.05, .12, .16), sky=(.1, .5, .6), sun=(.6, 1, .95), e=4.5, amb=.25, cols=[(.05, .6, .55), (.1, .4, .75), (.6, .95, .85), (.05, .3, .4)]),
 'bg3': dict(wall=(.13, .09, .17), sky=(.65, .4, .75), sun=(1, .7, .8), e=4.5, amb=.22, cols=[(.55, .25, .75), (.95, .45, .55), (.75, .7, .95), (.25, .2, .6)]),
 'bg4': dict(wall=(.03, .045, .09), sky=(.06, .12, .32), sun=(.55, .7, 1), e=2.6, amb=.1, cols=[(.1, .25, .7), (.95, .7, .3), (.3, .6, .9), (.1, .12, .35)]),
}
if WHAT.startswith('bg'):
    q = MOOD[WHAT]; r = random.Random(WHAT)
    S.render.resolution_x = S.render.resolution_y = SIZE; world(q['wall'], q['amb'])
    wall = mat('wall', q['wall'], .9, bump=.35, scale=3); wood = mat('wood', tuple(v * .55 + .02 for v in q['wall']), .45, bump=.25, scale=14); lead = mat('lead', (.03, .03, .035), .4, .8)
    box((14, .3, 3), (0, 3.2, -1.9), wall); box((14, .3, 3.6), (0, 3.2, 7.1), wall)
    for x in (-5.2, 5.2): box((4.62, .3, 12), (x, 3.21, 2.5), wall)
    sky = mat('sky', tuple(.35 + .65 * v for v in q['sky']), 1, emit=2.4); box((12, .1, 10), (0, 9, 3), sky, 0)
    r2 = random.Random(7)  # leaded window of pale panes
    for i in range(4):
        for j in range(4):
            c = r2.choice(q['cols']); c = tuple(.2 + .8 * v ** .55 for v in c)
            box((1.38, .05, 1.33), (-2.16 + i * 1.44, 3.2, .52 + j * 1.38), mat('p', c, .28, trans=1, bump=.12, scale=5), .02)
    for i in range(5): box((.09, .14, 5.7), (-2.88 + i * 1.44, 3.17, 2.6), lead, .02)
    for j in range(5): box((5.9, .14, .09), (0, 3.17, -.17 + j * 1.38), lead, .02)
    for z in (-1.25, 6.3): box((13, 1.7, .16), (0, 2.1, z), wood, .04)
    box((14, 6, .2), (0, 0, -3.3), wood)
    def row(z, n, span):
        for k in range(n):
            x = -span + 2 * span * k / (n - 1) + r.uniform(-.12, .12); kind = r.choice(list(PROF)); c = r.choice(q['cols'])
            lathe(PROF[kind], mat('g', tuple(v ** .38 for v in c), r.choice([0, .02, .18]), trans=1), (x, 2.0 + r.uniform(-.35, .25), z), r.uniform(.72, 1.05))
    row(-1.16, 9, 5.4); row(6.4, 7, 5)
    for x in (-4.6, 4.6): lathe(PROF['orb'], mat('l', q['sun'], .3, emit=2.2), (x, 1.6, 3.4), .55); box((.02, .02, 3), (x, 1.6, 5.7), lead, .002)
    for z in (-1.1, 6.45):  # light strips behind the glassware
        area((0, 2.85, z), (math.radians(150), 0, 0), .5, 300, q['sun']); L = [l for l in bpy.data.lights if l.energy == 300][-1]; L.shape = 'RECTANGLE'; L.size = 12; L.size_y = .3
    s = bpy.data.lights.new('s', 'SUN'); s.energy = q['e']; s.color = q['sun']; s.angle = .03; so = link(bpy.data.objects.new('s', s)); so.rotation_euler = (math.radians(-58), 0, math.radians(18))
    area((0, -5, 6), (math.radians(48), 0, 0), 6, 420, q['sun'])
    c = camera((0, -9.5, 2.55), (math.radians(90), 0, 0), 38); c.dof.use_dof = True; c.dof.focus_distance = 8.6; c.dof.aperture_fstop = .2; c.sensor_width = 36
elif WHAT == 'frame':
    # opening 7 x 13 cells, border .5, seen from straight above; 1 unit = 1 cell
    W, H, B = 7, 13, .5
    S.render.film_transparent = True; S.render.resolution_x = round(SIZE * (W + 2 * B) / (H + 2 * B)); S.render.resolution_y = SIZE
    world((.55, .62, .7), .5); camera((0, 0, 20), (0, 0, 0), ortho=H + 2 * B)
    br = mat('b', (.50, .33, .17), .3, 1, bump=.12, scale=5); dk = mat('d', (.055, .06, .075), .38, .9, bump=.1, scale=7); lamp = mat('lamp', (.75, .9, 1), .12, trans=.9)
    for sx in (-1, 1):
        box((.40, H + .86, .5), (sx * (W / 2 + .26), 0, 0), dk, .1); box((.16, H + .2, .16), (sx * (W / 2 + .27), 0, .28), lamp, .07)
        for k in range(14): box((.32, .06, .3), (sx * (W / 2 + .27), -H / 2 + k * H / 13, .26), br, .02)
    for sy in (-1, 1): box((W + .9, .40, .5), (0, sy * (H / 2 + .26), 0), dk, .1); box((W + .1, .09, .2), (0, sy * (H / 2 + .26), .26), br, .035)
    for sx in (-1, 1):
        for sy in (-1, 1):
            bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=.24, depth=.3, location=(sx * (W / 2 + .26), sy * (H / 2 + .26), .3)); o = bpy.context.active_object
            b = o.modifiers.new('b', 'BEVEL'); b.width = .08; b.segments = 4; o.data.materials.append(br)
            for f in o.data.polygons: f.use_smooth = True
    area((-6, 7, 9), (math.radians(-38), math.radians(-34), 0), 5, 900, (1, .93, .82)); area((8, -8, 6), (math.radians(50), math.radians(50), 0), 4, 260, (.55, .75, 1))
elif WHAT == 'icon':
    S.render.resolution_x = S.render.resolution_y = SIZE; world((.10, .22, .30), .55); camera((0, 0, 14), (0, 0, 0), ortho=4.7)
    box((9, 9, .2), (0, 0, -.75), mat('b', (.30, .55, .62), .6), 0)
    def slab(cells, col, z=0):
        for x, y in cells:  # overlapping boxes joined by a remesh give one fused pane
            pass
        obs = [box((.98 + .0, .98, .52), (x, y, z), mat('t', col, 0, trans=1), 0) for x, y in cells]
        s = set(cells); obs += [box((.3, .98, .52), (x + .5, y, z), obs[0].data.materials[0], 0) for x, y in cells if (x + 1, y) in s] + [box((.98, .3, .52), (x, y + .5, z), obs[0].data.materials[0], 0) for x, y in cells if (x, y + 1) in s]
        for o in obs: o.modifiers.clear()
        with bpy.context.temp_override(active_object=obs[0], selected_editable_objects=obs, selected_objects=obs): bpy.ops.object.join()
        o = obs[0]; m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = .025; m.use_smooth_shade = True
        k = o.modifiers.new('k', 'SMOOTH'); k.factor = .5; k.iterations = 26; return o
    slab([(-1.5, .5), (-.5, .5), (-.5, -.5), (.5, -.5), (1.5, -.5)], (1, .72, .32)); slab([(.5, .5), (1.5, .5), (1.5, 1.5)], (.35, .92, .95)); slab([(-1.5, -.5), (-1.5, -1.5), (-.5, -1.5)], (.72, .58, 1))
    area((-5, 5, 6), (math.radians(-40), math.radians(-40), 0), 3, 620, (1, .95, .88)); area((6, -4, 4), (math.radians(45), math.radians(55), 0), 2, 160, (.5, .8, 1)); area((-6, 0, -.1), (0, math.radians(-90), 0), 1.4, 320, (1, .85, .5))
S.render.image_settings.color_mode = 'RGBA' if S.render.film_transparent else 'RGB'; S.render.filepath = f'{OUT}/{WHAT}.png'; bpy.ops.render.render(write_still=True)

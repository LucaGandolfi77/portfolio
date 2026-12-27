"""Cycles views of the kneading table: the pre-rendered half of the comparison, and the design image."""
import bpy, os, sys
from math import pi, sin, cos, radians
from mathutils import Vector, noise


def lin(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c]


def mat(name, hexa, rough=.6, metal=0, sss=0, check=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    n, link = m.node_tree.nodes, m.node_tree.links.new
    p = n['Principled BSDF']
    p.inputs['Base Color'].default_value = (*lin(hexa), 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if sss:
        p.inputs['Subsurface Weight'].default_value = sss
        p.inputs['Subsurface Radius'].default_value = (.12, .07, .03)
    if check == 'wood':
        tc = n.new('ShaderNodeTexCoord'); mp = n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (.6, 9, 3)
        t = n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = 2.2; t.inputs['Detail'].default_value = 5
        r = n.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].color = (*[c * .72 for c in lin(hexa)], 1); r.color_ramp.elements[1].color = (*[min(1, c * 1.15) for c in lin(hexa)], 1)
        r.color_ramp.elements[0].position = .3; r.color_ramp.elements[1].position = .7
        link(tc.outputs['Object'], mp.inputs[0]); link(mp.outputs[0], t.inputs[0]); link(t.outputs[0], r.inputs[0]); link(r.outputs[0], p.inputs[0])
    if check == 'check':
        uv = n.new('ShaderNodeTexCoord'); w = []
        for d in ('X', 'Y'):
            s = n.new('ShaderNodeSeparateXYZ'); link(uv.outputs['UV'], s.inputs[0])
            a = n.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; a.inputs[1].default_value = 9; link(s.outputs[d], a.inputs[0])
            b = n.new('ShaderNodeMath'); b.operation = 'FRACT'; link(a.outputs[0], b.inputs[0])
            c = n.new('ShaderNodeMath'); c.operation = 'GREATER_THAN'; c.inputs[1].default_value = .5; link(b.outputs[0], c.inputs[0]); w.append(c)
        add = n.new('ShaderNodeMath'); add.inputs[1].default_value = 0; link(w[0].outputs[0], add.inputs[0]); link(w[1].outputs[0], add.inputs[1])
        r = n.new('ShaderNodeValToRGB'); r.color_ramp.interpolation = 'CONSTANT'
        e = r.color_ramp.elements; e[0].color = (*lin('f6eee0'), 1); e[1].position = .25; e[1].color = (*lin('dd9d8d'), 1)
        x = e.new(.75); x.color = (*lin('bd5446'), 1)
        h = n.new('ShaderNodeMath'); h.operation = 'MULTIPLY'; h.inputs[1].default_value = .5; link(add.outputs[0], h.inputs[0]); link(h.outputs[0], r.inputs[0]); link(r.outputs[0], p.inputs[0])
    return m


def run(S, M, PAINT, out):
    os.makedirs(out, exist_ok=True)
    for o in S.objects:
        o.hide_render = True
    col = dict(board=[mat('b0', 'd9b083', .62, check='wood'), mat('b1', 'c99a6b', .62, check='wood')], pin=[mat('pin', 'cf9f6c', .5, check='wood')],
               egg=[mat('egg', 'e3b48f', .55, sss=.2)], shell=[mat('sh', 'e3b48f', .55), mat('sh2', 'faf3e6', .6)], yolk=[mat('yo', 'f0a026', .2, sss=.3)],
               bowl=[mat('bw', 'e9e1d0', .35), mat('bw1', '5f7f8f', .35), mat('bw2', 'f4eee0', .3)], bay=[mat('bay', '6f8354', .6), mat('tw', '7b5f43', .8)],
               cloth=[mat('cl', 'ffffff', .95, check='check')])
    def put(name, at, rz=0, k=1):
        o = M[name].copy(); o.data = M[name].data.copy(); S.collection.objects.link(o)
        for i, m in enumerate(col[name]): o.data.materials[i] = m
        o.location = at; o.rotation_euler = (0, 0, rz); o.scale = (k,) * 3; o.hide_render = False
        return o
    put('cloth', (1.15, -2.15, .004), .32)
    put('board', (0, 0, .02), .0)
    put('pin', (.35, 2.55, .2), .16)
    put('bowl', (-1.35, 3.6, 0)); put('egg', (-1.5, 3.55, .22), .6); put('egg', (-1.1, 3.75, .22), 2.2); put('egg', (-1.25, 3.3, .24), 3.9)
    put('bay', (1.75, 3.7, 0), -.5, 1.15); put('shell', (1.72, 1.15, .27), .5); put('shell', (1.5, .72, .27), 2.4)
    floor = bpy.ops.mesh.primitive_plane_add(size=60); f = bpy.context.object; f.data.materials.append(mat('fl', 'ece5d8', .9))
    import json, glob
    frames = sorted(glob.glob(os.path.join(out, 'dough-*.json')))
    if frames:
        return sequence(S, frames, out)
    # flour well
    dough, n, R = [], 220, 1.45
    v, fc = [], []
    for i in range(n):
        for j in range(n):
            x, y = (i / (n - 1) - .5) * 3.4, (j / (n - 1) - .5) * 3.2
            a = __import__('math').atan2(y, x); r = (x * x + y * y) ** .5
            e = 1.32 + .1 * sin(3 * a + 1) + .05 * sin(7 * a) + .06 * noise.noise(Vector((x * 4, y * 4, 1)))
            h = .52 * max(0, 1 - abs((r - .8) / (e - .8 if r > .8 else .62)) ** 1.7)
            h += (.05 * noise.noise(Vector((x * 5, y * 5, 2))) + .02 * noise.noise(Vector((x * 14, y * 14, 5)))) * min(1, h * 5)
            v.append((x, y, .255 + (h if r < e else -.02)))
    for i in range(n - 1):
        for j in range(n - 1): fc.append((i * n + j, (i + 1) * n + j, (i + 1) * n + j + 1, i * n + j + 1))
    m = bpy.data.meshes.new('fl'); m.from_pydata(v, [], fc); o = bpy.data.objects.new('fl', m); S.collection.objects.link(o)
    m.materials.append(mat('flour', 'fbf5ea', .95, sss=.1))
    for p in m.polygons: p.use_smooth = True
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=20, location=(0, 0, .33)); w = bpy.context.object; w.scale = (.62, .6, .09); w.data.materials.append(mat('white', 'f7d98a', .12, sss=.3))
    for p in w.data.polygons: p.use_smooth = True
    for x, y in ((-.24, .12), (.25, .17), (.02, -.25)): put('yolk', (x, y, .42), 0, .95)
    sun_and_camera(S)
    S.render.filepath = os.path.join(out, 'look.png')
    bpy.ops.render.render(write_still=True)


def sequence(S, frames, out):
    """the same dough the game is showing, frame by frame, rendered with Cycles"""
    import json
    sun_and_camera(S)
    S.render.resolution_y = 1100; S.render.resolution_percentage = 100; S.cycles.samples = 48
    S.render.use_border = S.render.use_crop_to_border = True
    S.render.border_min_x, S.render.border_max_x, S.render.border_min_y, S.render.border_max_y = .24, .76, .33, .68
    dough = mat('dough', 'e3ac68', .58, sss=.25); old = None
    for i, f in enumerate(frames):
        d = json.load(open(f)); v = [(d['pos'][k], -d['pos'][k + 2], d['pos'][k + 1] + .27) for k in range(0, len(d['pos']), 3)]
        ix = d['ix']; m = bpy.data.meshes.new('d'); m.from_pydata(v, [], [tuple(ix[k:k + 3]) for k in range(0, len(ix), 3)]); m.materials.append(dough)
        for p in m.polygons: p.use_smooth = True
        if old: bpy.data.objects.remove(old, do_unlink=True)
        old = bpy.data.objects.new('d', m); S.collection.objects.link(old)
        S.render.filepath = os.path.join(out, f'frame-{i:02}.png'); bpy.ops.render.render(write_still=True)


def sun_and_camera(S):
    # winter window light
    bpy.ops.object.light_add(type='SUN', rotation=(radians(52), 0, radians(-128))); L = bpy.context.object.data; L.energy = 3.4; L.angle = radians(7); L.color = (1, .93, .82)
    S.world.use_nodes = True; bg = S.world.node_tree.nodes.get('Background') or S.world.node_tree.nodes.new('ShaderNodeBackground')
    if not S.world.node_tree.nodes.get('World Output'):
        wo = S.world.node_tree.nodes.new('ShaderNodeOutputWorld'); S.world.node_tree.links.new(bg.outputs[0], wo.inputs[0])
    bg.inputs[0].default_value = (.78, .86, 1, 1); bg.inputs[1].default_value = .62
    # window bars between sun and table
    d = Vector((-sin(radians(52)) * sin(radians(52)), sin(radians(52)) * cos(radians(52)), cos(radians(52))))
    d = -(bpy.context.object.matrix_world.to_quaternion() @ Vector((0, 0, -1)))
    side = d.cross(Vector((0, 0, 1))).normalized(); up = side.cross(d).normalized(); c = d * 14
    def bar(u0, v0, w, h):
        q = [c + side * (u0 + a * w / 2) + up * (v0 + b * h / 2) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        mm = bpy.data.meshes.new('bar'); mm.from_pydata(q, [], [(0, 1, 2, 3)]); oo = bpy.data.objects.new('bar', mm); S.collection.objects.link(oo); oo.visible_camera = False
    bar(.3, 0, .55, 40); bar(.3, -.9, 40, .5)
    for sgn in (-1, 1): bar(.3 + sgn * 12.6, 0, 16, 40)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); S.collection.objects.link(cam); S.camera = cam
    t = Vector((0, .35, 0)); el = radians(60); cam.location = t + Vector((0, -cos(el), sin(el))) * 17; cam.rotation_euler = (t - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.sensor_fit = 'HORIZONTAL'; cam.data.angle = radians(18.6)
    S.render.resolution_x, S.render.resolution_y = 780, 1100
    S.cycles.samples = 96; S.cycles.use_denoising = True
    S.view_settings.view_transform = 'AgX'; S.view_settings.look = 'AgX - Medium High Contrast'; S.view_settings.exposure = .25
    S.render.image_settings.file_format = 'PNG'

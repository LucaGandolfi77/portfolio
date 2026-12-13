"""Vola! icons and hero art, rendered from the game's own models.   /opt/homebrew/bin/blender -b -P make_icons.py
Writes ../icons/{icon-512,icon-192,icon-maskable-512,apple-touch-icon,hero}.png. Needs models/bird.glb and models/props.glb (run make_bird.py / make_props.py first)."""
import bpy, os, math, sys
from mathutils import Vector, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
MODELS = os.path.normpath(os.path.join(HERE, '..', 'models'))
OUT = os.path.normpath(os.path.join(HERE, '..', 'icons'))
os.makedirs(OUT, exist_ok=True)

def lin(h):
    h = h.lstrip('#'); f = lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (1.0,)

def scene_setup(engine):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = engine
    sc.view_settings.view_transform = 'Standard'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGB'
    if engine == 'CYCLES':
        sc.cycles.samples = 48; sc.cycles.use_denoising = True; sc.cycles.device = 'CPU'
    else:
        try: sc.eevee.taa_render_samples = 48
        except Exception: pass
    return sc

def sky_world(sc):
    w = bpy.data.worlds.new('sky'); w.use_nodes = True; sc.world = w
    nt = w.node_tree; nt.nodes.clear()
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); ramp = nt.nodes.new('ShaderNodeValToRGB')
    bg = nt.nodes.new('ShaderNodeBackground'); out = nt.nodes.new('ShaderNodeOutputWorld')
    nt.links.new(tc.outputs['Window'], sep.inputs[0]); nt.links.new(sep.outputs['Y'], ramp.inputs[0])
    ramp.color_ramp.elements[0].position = 0.0; ramp.color_ramp.elements[0].color = lin('#ff8a5c')
    ramp.color_ramp.elements[1].position = 1.0; ramp.color_ramp.elements[1].color = lin('#3a6fd0')
    e = ramp.color_ramp.elements.new(0.45); e.color = lin('#ffd2a0')
    nt.links.new(ramp.outputs['Color'], bg.inputs['Color']); bg.inputs['Strength'].default_value = 1.0
    nt.links.new(bg.outputs['Background'], out.inputs['Surface'])

def build(sc):
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'bird.glb'))
    bird = bpy.data.objects['Bird']
    bpy.ops.import_scene.gltf(filepath=os.path.join(MODELS, 'props.glb'))
    ring = bpy.data.objects['ring']
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name not in ('Body', 'WingL', 'WingR', 'Tail', 'ring') and not o.name.startswith(('Body', 'Wing', 'Tail')) and o.parent is None and o is not ring:
            bpy.data.objects.remove(o)
    ring.location = (1.9, 6.0, -0.6); ring.scale = (1.55, 1.55, 1.55); ring.rotation_euler = (0, 0, math.radians(8))
    for m in bpy.data.materials:
        if m.name.startswith('Glow') and m.use_nodes:
            b = m.node_tree.nodes.get('Principled BSDF')
            if b: b.inputs['Emission Strength'].default_value = 0.35
    bird.rotation_mode = 'XYZ'; bird.rotation_euler = (math.radians(-6), math.radians(8), math.radians(-14))
    for n, a in (('WingR', 0.42), ('WingL', -0.42)):
        o = bpy.data.objects.get(n)
        if o: o.rotation_mode = 'XYZ'; o.rotation_euler = (0, a, 0)
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sc.collection.objects.link(sun)
    sun.data.energy = 4.0; sun.data.color = (1, 0.92, 0.78); sun.rotation_euler = (math.radians(55), math.radians(10), math.radians(-35))
    fill = bpy.data.objects.new('fill', bpy.data.lights.new('fill', 'SUN')); sc.collection.objects.link(fill)
    fill.data.energy = 1.2; fill.data.color = (0.7, 0.8, 1.0); fill.rotation_euler = (math.radians(70), 0, math.radians(150))
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
    return bird, ring, cam

def shot(sc, cam, name, w, h, loc, target, lens, sub=1.0):
    sc.render.resolution_x, sc.render.resolution_y = w, h
    cam.data.lens = lens
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)
    print('RENDERED', name, os.path.getsize(sc.render.filepath), 'bytes')

engine = 'BLENDER_EEVEE' if '--eevee' in sys.argv else 'CYCLES'
sc = scene_setup(engine); sky_world(sc)
bird, ring, cam = build(sc)
T = (0.2, 1.0, 0.4)
shot(sc, cam, 'icon-512.png', 512, 512, (-3.4, -8.2, 2.6), T, 50)
shot(sc, cam, 'icon-192.png', 192, 192, (-3.4, -8.2, 2.6), T, 50)
shot(sc, cam, 'apple-touch-icon.png', 180, 180, (-3.4, -8.2, 2.6), T, 50)
shot(sc, cam, 'icon-maskable-512.png', 512, 512, (-4.4, -10.6, 3.3), T, 50)     # more air around the subject: survives the circular mask
shot(sc, cam, 'hero.png', 640, 400, (-3.0, -8.6, 2.0), (0.2, 1.0, 0.5), 42)

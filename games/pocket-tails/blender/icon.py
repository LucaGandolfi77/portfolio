"""Renders the app icon: a sitting puppy and kitten from the shipped GLBs on a pastel tile.
Usage: blender -b -P blender/icon.py -- [out_dir]   (PNGs are written straight into icons/, replacing the procedural paw of scripts/make-icons.mjs)
"""
import bpy, sys, math, os
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = args[0] if args else os.path.join(ROOT, 'icons')

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

def toon(name, col):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    em = nt.nodes.new('ShaderNodeBsdfDiffuse'); em.inputs['Color'].default_value = (*col, 1)
    ramp = nt.nodes.new('ShaderNodeShaderToRGB'); cr = nt.nodes.new('ShaderNodeValToRGB')
    cr.color_ramp.interpolation = 'CONSTANT'
    cr.color_ramp.elements[0].position = 0.0; cr.color_ramp.elements[0].color = (0.62, 0.58, 0.62, 1)
    e = cr.color_ramp.elements.new(0.35); e.color = (0.84, 0.82, 0.86, 1)
    e = cr.color_ramp.elements.new(0.62); e.color = (1, 1, 1, 1)
    mix = nt.nodes.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs[0].default_value = 1
    mix.inputs[6].default_value = (*col, 1)
    nt.links.new(em.outputs['BSDF'], ramp.inputs['Shader'])
    nt.links.new(ramp.outputs['Color'], cr.inputs['Fac'])
    nt.links.new(cr.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], out.inputs['Surface'])
    return m

def face_mat(name):
    m = bpy.data.materials.new(name + 'Face'); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); em = nt.nodes.new('ShaderNodeEmission')
    va = nt.nodes.new('ShaderNodeVertexColor')
    nt.links.new(va.outputs['Color'], em.inputs['Color']); nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    return m

def load(species, x, yaw, body_col, clip='sitidle', frame=1):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(ROOT, 'models', species + '.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    arm = next(o for o in new if o.type == 'ARMATURE')
    arm.location.x = x
    arm.rotation_euler.z = yaw
    acts = [a for a in bpy.data.actions if a.name.startswith(clip) and a.users and any(a is o.animation_data.action for o in new if o.animation_data) or a.name.startswith(clip)]
    # pick the action that belongs to this armature
    act = None
    for a in bpy.data.actions:
        if a.name.split('.')[0] == clip and (species == 'dog' and a.name == clip or species == 'cat' and a.name.endswith('.001') or species == 'cat' and a.name == clip and False):
            act = a
    if act is None:
        act = bpy.data.actions.get(clip)
    arm.animation_data_create().action = act
    scene.frame_set(frame)
    for o in new:
        if o.type == 'MESH':
            for p in o.data.polygons: p.use_smooth = True
        if o.type == 'MESH' and o.name.startswith('Body'):
            o.data.materials.clear(); o.data.materials.append(toon(species + 'Coat', body_col))
        elif o.type == 'MESH':
            o.data.materials.clear(); o.data.materials.append(face_mat(species))
    return arm, new

dog, dnew = load('dog', -0.17, math.radians(-14), (0.93, 0.66, 0.36))
cat, cnew = load('cat', 0.17, math.radians(14), (0.78, 0.76, 0.84))

# background tile + soft light
bpy.ops.mesh.primitive_plane_add(size=6, location=(0, -0.4, 0.3), rotation=(math.radians(90), 0, 0))
bg = bpy.context.object
bgm = bpy.data.materials.new('bg'); bgm.use_nodes = True
bgm.node_tree.nodes.clear()
o = bgm.node_tree.nodes.new('ShaderNodeOutputMaterial'); e = bgm.node_tree.nodes.new('ShaderNodeEmission')
tc = bgm.node_tree.nodes.new('ShaderNodeTexCoord'); cr = bgm.node_tree.nodes.new('ShaderNodeValToRGB')
sep = bgm.node_tree.nodes.new('ShaderNodeSeparateXYZ')
bgm.node_tree.links.new(tc.outputs['Generated'], sep.inputs[0])
bgm.node_tree.links.new(sep.outputs['Y'], cr.inputs['Fac'])
cr.color_ramp.elements[0].color = (1.0, 0.76, 0.69, 1); cr.color_ramp.elements[1].color = (1.0, 0.90, 0.83, 1)
bgm.node_tree.links.new(cr.outputs['Color'], e.inputs['Color'])
bgm.node_tree.links.new(e.outputs['Emission'], o.inputs['Surface'])
bg.data.materials.append(bgm)

sun = bpy.data.lights.new('sun', 'SUN'); sun.energy = 3.0
so = bpy.data.objects.new('sun', sun); scene.collection.objects.link(so)
so.rotation_euler = (math.radians(-60), 0, math.radians(30))

cam = bpy.data.cameras.new('cam'); cam.type = 'ORTHO'; cam.ortho_scale = 1.0
co = bpy.data.objects.new('cam', cam); scene.collection.objects.link(co); scene.camera = co
co.location = (0.01, 3, 0.4); co.rotation_euler = (math.radians(90), 0, math.radians(180))

for eng in ('BLENDER_EEVEE_NEXT', 'BLENDER_EEVEE', 'BLENDER_WORKBENCH'):
    try:
        scene.render.engine = eng; break
    except TypeError:
        continue
scene.view_settings.view_transform = 'Standard'
scene.render.film_transparent = False
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGB'
scene.render.image_settings.compression = 100
scene.render.use_high_quality_normals = False
scene.render.dither_intensity = 0.0
scene.render.resolution_percentage = 100

def render(name, size, scale):
    cam.ortho_scale = scale
    scene.render.resolution_x = scene.render.resolution_y = size
    scene.render.filepath = os.path.join(OUT, name)
    bpy.ops.render.render(write_still=True)

os.makedirs(OUT, exist_ok=True)
render('icon-512.png', 512, 0.84)
render('icon-192.png', 192, 0.84)
render('icon-maskable-512.png', 512, 1.06)
render('apple-touch-icon.png', 180, 1.06)
print('ICONS', OUT, scene.render.engine)

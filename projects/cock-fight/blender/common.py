"""Shared helpers for the Cockpit Arena Blender scripts (Blender 5.3, run headless with --factory-startup).
Everything is built from code: parts are primitives coloured with a vertex-colour attribute, rigidly skinned
to one shared rooster skeleton, joined into a single mesh (one material, one draw call)."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Euler

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.dirname(HERE)
TMP = os.environ.get('COCKPIT_TMP', '/Volumes/PortableSSD/portfolio-cockpit-arena-tmp')
MODELS = os.path.join(TMP, 'raw')   # raw exports; tools/optimize-models.mjs compresses them into ../models
ART = os.path.join(PROJECT, 'art')


def args():
    """Arguments after `--` on the blender command line."""
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for c in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions, bpy.data.objects):
        for d in list(c):
            c.remove(d)


def hex2rgb(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    # sRGB -> linear, because the colour attribute is stored linear and three.js converts back
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c) + (1.0,)


def shade(h, k):
    """Lighten (k>0) or darken (k<0) a hex colour."""
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) for i in (0, 2, 4)]
    c = [max(0, min(255, int(x + (255 - x) * k if k > 0 else x * (1 + k)))) for x in c]
    return '#%02x%02x%02x' % tuple(c)


def vertex_material(name='toon'):
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    attr = nt.nodes.new('ShaderNodeVertexColor'); attr.layer_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.85
    return m


def _finish(obj, color, bone=None, smooth=True):
    me = obj.data
    if 'Col' not in me.color_attributes:
        me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    col = me.color_attributes['Col']
    rgba = hex2rgb(color)
    for d in col.data:
        d.color = rgba
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    if bone:
        vg = obj.vertex_groups.new(name=bone)
        vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    obj.data.materials.append(vertex_material())
    return obj


def apply_tf(obj):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)


def sphere(name, loc, scale, color, bone=None, seg=16, rings=10, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=1, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object; o.name = name; o.scale = scale
    apply_tf(o); return _finish(o, color, bone)


def cone(name, loc, r1, r2, depth, color, bone=None, rot=(0, 0, 0), verts=12):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object; o.name = name
    apply_tf(o); return _finish(o, color, bone)


def cyl(name, a, b, r, color, bone=None, verts=10, r2=None):
    """Cylinder (or tapered cone) from point a to point b."""
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r, radius2=r if r2 is None else r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.active_object; o.name = name
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    apply_tf(o); return _finish(o, color, bone)


def box(name, loc, size, color, bone=None, rot=(0, 0, 0), bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object; o.name = name; o.scale = size
    apply_tf(o)
    if bevel:
        m = o.modifiers.new('bev', 'BEVEL'); m.width = bevel; m.segments = 2
        bpy.ops.object.modifier_apply(modifier='bev')
    return _finish(o, color, bone, smooth=bevel > 0)


def torus(name, loc, R, r, color, bone=None, rot=(0, 0, 0), major=24, minor=8):
    bpy.ops.mesh.primitive_torus_add(major_segments=major, minor_segments=minor, major_radius=R, minor_radius=r, location=loc, rotation=[math.radians(a) for a in rot])
    o = bpy.context.active_object; o.name = name
    apply_tf(o); return _finish(o, color, bone)


def join(objs, name):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.active_object; o.name = name; o.data.name = name
    # merge the duplicated material slots into one
    o.data.materials.clear(); o.data.materials.append(vertex_material())
    for p in o.data.polygons:
        p.material_index = 0
    return o


def tris(obj):
    return sum(len(p.vertices) - 2 for p in obj.data.polygons)


def export_glb(path, objs=None, animations=True, selected=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for o in bpy.context.scene.objects:
        o.select_set(objs is None or o in objs)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', use_selection=selected and objs is not None,
        export_apply=True, export_animations=animations, export_animation_mode='ACTIONS',
        export_force_sampling=False, export_frame_step=1, export_optimize_animation_size=True,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_normals=True,
        export_texcoords=False, export_materials='EXPORT', export_yup=True, export_skins=True,
        export_morph=False, export_lights=False, export_cameras=False, export_extras=True,
        export_def_bones=False, export_rest_position_armature=True)
    print('exported', path, os.path.getsize(path))

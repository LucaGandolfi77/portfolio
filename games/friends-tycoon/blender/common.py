import math
import os
import bpy
from mathutils import Vector, Euler


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_to_rgba(hex_str, alpha=1.0):
    h = str(hex_str).lstrip('#')
    r = int(h[0:2], 16) / 255.0
    g = int(h[2:4], 16) / 255.0
    b = int(h[4:6], 16) / 255.0
    # sRGB to linear
    def lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (lin(r), lin(g), lin(b), alpha)


def make_mat(name, hex_color, roughness=0.45, metallic=0.0, emission=0.0, emission_color=None, alpha=1.0, coat=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    rgba = hex_to_rgba(hex_color, alpha)
    bsdf.inputs["Base Color"].default_value = rgba
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Emission Color" in bsdf.inputs and emission > 0:
        ec = hex_to_rgba(emission_color or hex_color, 1.0)
        bsdf.inputs["Emission Color"].default_value = ec
        bsdf.inputs["Emission Strength"].default_value = emission
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        if hasattr(mat, "blend_method"):
            mat.blend_method = 'BLEND'
    return mat


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def smooth_shade(obj):
    if obj.type != 'MESH':
        return
    for p in obj.data.polygons:
        p.use_smooth = True


def add_bevel(obj, width=0.03, segments=2):
    mod = obj.modifiers.new(name="Bevel", type='BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(30)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def add_box(name, loc, size, mat, rot=(0, 0, 0), bevel=0.025, segments=2):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel and bevel > 0:
        add_bevel(obj, width=min(bevel, min(size) * 0.25), segments=segments)
    smooth_shade(obj)
    assign_mat(obj, mat)
    return obj


def add_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=16, bevel=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    if bevel and bevel > 0:
        add_bevel(obj, width=min(bevel, radius * 0.3, depth * 0.2), segments=2)
    smooth_shade(obj)
    assign_mat(obj, mat)
    return obj


def add_sphere(name, loc, radius, mat, scale=(1, 1, 1), segs=16, rings=10):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segs, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if scale != (1, 1, 1):
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    smooth_shade(obj)
    assign_mat(obj, mat)
    return obj


def add_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    smooth_shade(obj)
    assign_mat(obj, mat)
    return obj


def add_torus(name, loc, major_r, minor_r, mat, rot=(0, 0, 0), major_seg=24, minor_seg=10):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major_r, minor_radius=minor_r,
        major_segments=major_seg, minor_segments=minor_seg,
        location=loc, rotation=rot
    )
    obj = bpy.context.active_object
    obj.name = name
    smooth_shade(obj)
    assign_mat(obj, mat)
    return obj


def export_glb(filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_lights=False,
        export_cameras=False,
    )
    print(f"Exported GLB: {filepath}")


def setup_cycles_studio(res=320, samples=28, transparent=True):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.render.resolution_x = res
    scene.render.resolution_y = res
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        pass
    world = bpy.data.worlds.new("StudioWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.95, 0.90, 0.96, 1.0)
        bg.inputs["Strength"].default_value = 0.75

    def add_area(name, loc, target, energy, color, size):
        ldata = bpy.data.lights.new(name=name, type='AREA')
        ldata.energy = energy
        ldata.color = color
        ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        direction = Vector(target) - Vector(loc)
        lobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
        return lobj

    add_area("Key", (4.2, -4.5, 5.2), (0, 0, 0.6), 420.0, (1.0, 0.95, 0.88), 3.0)
    add_area("Fill", (-4.5, -2.5, 3.0), (0, 0, 0.5), 180.0, (0.82, 0.90, 1.0), 4.0)
    add_area("Rim", (-1.5, 4.5, 4.0), (0, 0, 0.6), 280.0, (1.0, 0.82, 0.94), 2.5)
    return scene


def render_studio_png(filepath, cam_loc, target=(0, 0, 0.5), lens=48, ortho_scale=None, res=320, samples=24):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    scene = setup_cycles_studio(res=res, samples=samples, transparent=True)
    cdata = bpy.data.cameras.new("StudioCam")
    if ortho_scale:
        cdata.type = 'ORTHO'
        cdata.ortho_scale = ortho_scale
    else:
        cdata.type = 'PERSP'
        cdata.lens = lens
    cobj = bpy.data.objects.new("StudioCam", cdata)
    bpy.context.collection.objects.link(cobj)
    cobj.location = cam_loc
    direction = Vector(target) - Vector(cam_loc)
    cobj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cobj
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    print(f"Rendered PNG: {filepath}")

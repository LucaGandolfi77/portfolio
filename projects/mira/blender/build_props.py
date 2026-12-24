"""MIRA — 3D face props, built headless with Blender.

Run from the repository root:

    blender -b --factory-startup -P projects/mira/blender/build_props.py

Writes:
    projects/mira/assets/props3d.json   compact meshes for js/mesh3d.js
    projects/mira/assets/thumbs/*.png   192 px carousel thumbnails

Units and axes
--------------
One Blender unit is one centimetre of the canonical face. The origin is the
nose bridge (MediaPipe landmark 168). Blender is Z-up with -Y towards the
viewer; the exporter converts to face space: x right, y up, z towards the
camera, i.e. face = (bx, bz, -by).

Every prop is an original design made from primitives in this script.
"""

import base64
import json
import struct
import math
import os
import sys

import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.normpath(os.path.join(HERE, '..'))
ASSETS = os.path.join(ROOT, 'assets')
THUMBS = os.path.join(ASSETS, 'thumbs')
RENDER_THUMBS = '--no-thumbs' not in sys.argv


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def face(x, y, z):
    """Face-space point (x right, y up, z to camera) -> Blender location."""
    return Vector((x, -z, y))


def finish(obj, smooth=True):
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    for poly in obj.data.polygons:
        poly.use_smooth = smooth
    obj.select_set(False)
    return obj


def material(name, color, alpha=1.0, emission=0.0, glass=False):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    rgba = (color[0], color[1], color[2], 1.0)
    bsdf.inputs['Base Color'].default_value = rgba
    bsdf.inputs['Roughness'].default_value = 0.05 if glass else 0.35
    if glass:
        bsdf.inputs['Transmission Weight'].default_value = 0.95
        bsdf.inputs['IOR'].default_value = 1.2
    if emission > 0:
        bsdf.inputs['Emission Color'].default_value = rgba
        bsdf.inputs['Emission Strength'].default_value = emission * 0.7
    mat['mira'] = {'color': list(color), 'alpha': alpha, 'emissive': emission}
    return mat


def tag(obj, mat, **extra):
    obj.data.materials.clear()
    obj.data.materials.append(mat)
    obj['mira_part'] = json.dumps(extra)
    return obj


# ── prop builders ───────────────────────────────────────────────────────────

def head_occluder():
    """Depth-only ellipsoid: hides the parts of a prop that are behind the head."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=12, radius=1.0, location=face(0, 1.0, -7.0))
    obj = bpy.context.active_object
    obj.scale = (7.2, 8.6, 10.6)  # x, depth (Blender y), height (Blender z)
    bpy.ops.object.transform_apply(scale=True)
    obj.name = 'occluder'
    return tag(finish(obj), material('occluder', (0, 0, 0)), occluder=True)


def party_cone():
    parts = []
    base = face(2.4, 10.4, -4.6)
    tilt = Matrix.Rotation(math.radians(-16), 4, 'Y') @ Matrix.Rotation(math.radians(-10), 4, 'X')
    bpy.ops.mesh.primitive_cone_add(vertices=28, radius1=3.7, radius2=0.25, depth=9.0, location=(0, 0, 4.5))
    cone = bpy.context.active_object
    cone.data.transform(Matrix.Translation((0, 0, 4.5)))
    cone.location = (0, 0, 0)
    parts.append(tag(finish(cone), material('cone', (0.22, 0.82, 0.86)), name='cone'))
    for i, (h, r) in enumerate([(1.6, 3.06), (4.2, 2.0), (6.6, 1.04)]):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=0.34, major_segments=28, minor_segments=6, location=(0, 0, h))
        ring = bpy.context.active_object
        parts.append(tag(finish(ring), material('stripe', (1.0, 0.36, 0.62)), name='stripe%d' % i))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1.25, location=(0, 0, 9.3))
    pom = bpy.context.active_object
    parts.append(tag(finish(pom), material('pom', (1.0, 0.85, 0.32), emission=0.25), name='pom'))
    bpy.ops.mesh.primitive_torus_add(major_radius=3.7, minor_radius=0.5, major_segments=32, minor_segments=8, location=(0, 0, 0.2))
    brim = bpy.context.active_object
    parts.append(tag(finish(brim), material('brim', (0.97, 0.97, 1.0)), name='brim'))
    for obj in parts:
        obj.matrix_world = Matrix.Translation(base) @ tilt @ obj.matrix_world
    return parts


def pop_shades():
    parts = []
    for side in (-1, 1):
        cx = 3.3 * side
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=2.95, depth=0.55, location=face(cx, -0.5, 1.35),
                                            rotation=(math.radians(90), 0, math.radians(30)))
        frame = bpy.context.active_object
        bev = frame.modifiers.new('bevel', 'BEVEL')
        bev.width = 0.18
        bev.segments = 2
        parts.append(tag(finish(frame, smooth=False), material('frame', (0.08, 0.08, 0.12)), name='frame'))
        bpy.ops.mesh.primitive_cylinder_add(vertices=6, radius=2.45, depth=0.6, location=face(cx, -0.5, 1.5),
                                            rotation=(math.radians(90), 0, math.radians(30)))
        lens = bpy.context.active_object
        parts.append(tag(finish(lens, smooth=False), material('lens', (1.0, 0.3, 0.72), alpha=0.78, emission=0.18),
                         name='lens', tint='gradient'))
        bpy.ops.mesh.primitive_cube_add(size=1, location=face(6.0 * side, -0.2, -3.0))
        temple = bpy.context.active_object
        temple.scale = (0.32, 8.6, 0.5)
        bpy.ops.object.transform_apply(scale=True)
        parts.append(tag(finish(temple, smooth=False), material('frame', (0.08, 0.08, 0.12)), name='temple'))
    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.28, depth=1.4, location=face(0, 0.4, 1.45),
                                        rotation=(0, math.radians(90), 0))
    bridge = bpy.context.active_object
    parts.append(tag(finish(bridge), material('frame', (0.08, 0.08, 0.12)), name='bridge'))
    return parts


def astro_helmet():
    parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=18, radius=12.4, location=face(0, 0.6, -3.6))
    dome = bpy.context.active_object
    # Open the bottom so the collar reads as the seal.
    bm = bmesh.new()
    bm.from_mesh(dome.data)
    cut = [v for v in bm.verts if v.co.z < -9.2]
    bmesh.ops.delete(bm, geom=cut, context='VERTS')
    bm.to_mesh(dome.data)
    bm.free()
    parts.append(tag(finish(dome), material('dome', (0.62, 0.86, 1.0), alpha=0.16, emission=0.0, glass=True),
                     name='dome', glass=True))
    bpy.ops.mesh.primitive_torus_add(major_radius=8.2, minor_radius=1.5, major_segments=36, minor_segments=8,
                                     location=face(0, -8.4, -3.6))
    collar = bpy.context.active_object
    parts.append(tag(finish(collar), material('collar', (0.93, 0.94, 0.98)), name='collar'))
    for i in range(6):
        a = i / 6 * math.tau
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.55, depth=0.6,
                                            location=face(math.cos(a) * 8.2, -7.2, -3.6 + math.sin(a) * 8.2))
        bolt = bpy.context.active_object
        parts.append(tag(finish(bolt), material('bolt', (1.0, 0.55, 0.2), emission=0.3), name='bolt'))
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.22, depth=3.2, location=face(3.2, 13.8, -4.0))
    mast = bpy.context.active_object
    parts.append(tag(finish(mast), material('collar', (0.93, 0.94, 0.98)), name='mast'))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.75, location=face(3.2, 15.6, -4.0))
    tip = bpy.context.active_object
    parts.append(tag(finish(tip), material('beacon', (0.32, 1.0, 0.62), emission=0.9), name='beacon', blink=True))
    return parts


def quack_bill():
    parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1.0, location=face(0, -5.5, 3.6))
    upper = bpy.context.active_object
    upper.scale = (4.0, 4.6, 1.15)
    bpy.ops.object.transform_apply(scale=True)
    parts.append(tag(finish(upper), material('bill', (1.0, 0.62, 0.12)), name='upper'))
    for side in (-1, 1):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.32, location=face(0.9 * side, -4.55, 5.6))
        nostril = bpy.context.active_object
        parts.append(tag(finish(nostril), material('nostril', (0.35, 0.16, 0.04)), name='nostril'))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=1.0, location=face(0, -6.8, 3.1))
    lower = bpy.context.active_object
    lower.scale = (3.6, 4.1, 0.85)
    bpy.ops.object.transform_apply(scale=True)
    # The lower bill hinges at the corners of the mouth and opens with jawOpen.
    parts.append(tag(finish(lower), material('bill_low', (0.93, 0.45, 0.08)), name='lower',
                     hinge={'pivot': [0, -6.1, 0.4], 'axis': 'x', 'max': 0.62, 'driver': 'jaw'}))
    return parts


def orbit_gems():
    parts = []
    colors = [(0.3, 0.92, 1.0), (1.0, 0.4, 0.7), (1.0, 0.86, 0.3), (0.5, 1.0, 0.6),
              (0.72, 0.55, 1.0), (1.0, 0.58, 0.3), (0.92, 0.96, 1.0)]
    for i, color in enumerate(colors):
        a = i / len(colors) * math.tau
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.0,
                                              location=face(math.cos(a) * 9.4, 9.6 + math.sin(a * 2) * 0.6, -4.2 + math.sin(a) * 9.4))
        gem = bpy.context.active_object
        gem.scale = (0.85, 0.85, 1.5)
        bpy.ops.object.transform_apply(scale=True)
        parts.append(tag(finish(gem, smooth=False), material('gem%d' % i, color, emission=0.35), name='gem%d' % i,
                         spin={'center': [0, 0, -4.2], 'speed': 0.9}))
    bpy.ops.mesh.primitive_torus_add(major_radius=9.4, minor_radius=0.12, major_segments=48, minor_segments=4,
                                     location=face(0, 9.6, -4.2))
    ring = bpy.context.active_object
    parts.append(tag(finish(ring), material('orbit', (1.0, 1.0, 1.0), alpha=0.45, emission=0.6), name='orbit',
                     spin={'center': [0, 0, -4.2], 'speed': 0.9}))
    return parts


PROPS = [
    ('partyCone', party_cone),
    ('popShades', pop_shades),
    ('astroHelmet', astro_helmet),
    ('quackBill', quack_bill),
    ('orbitGems', orbit_gems),
]


# ── export ─────────────────────────────────────────────────────────────────

def mesh_arrays(obj):
    depsgraph = bpy.context.evaluated_depsgraph_get()
    evaluated = obj.evaluated_get(depsgraph)
    mesh = evaluated.to_mesh()
    mesh.transform(obj.matrix_world)
    mesh.calc_loop_triangles()
    normal_matrix = obj.matrix_world.to_3x3().inverted_safe().transposed()
    corner_normals = mesh.corner_normals
    # Indexed vertices: one entry per distinct (position, normal) pair.
    vertices, indices, lookup = [], [], {}
    for tri in mesh.loop_triangles:
        for loop_index in tri.loops:
            co = mesh.vertices[mesh.loops[loop_index].vertex_index].co
            n = corner_normals[loop_index].vector if tri.use_smooth else tri.normal
            # Blender -> face space: (x, z, -y), in 1/100 cm and 1/127 normals.
            key = (round(co.x * 100), round(co.z * 100), round(-co.y * 100),
                   round(n.x * 127), round(n.z * 127), round(-n.y * 127))
            if key not in lookup:
                lookup[key] = len(vertices)
                vertices.append(key)
            indices.append(lookup[key])
    evaluated.to_mesh_clear()
    return vertices, indices


def export_part(obj):
    mat = obj.data.materials[0]
    info = dict(mat['mira'].to_dict()) if hasattr(mat['mira'], 'to_dict') else dict(mat['mira'])
    extra = json.loads(obj.get('mira_part', '{}'))
    vertices, indices = mesh_arrays(obj)
    flat = [value for vertex in vertices for value in vertex]
    part = {
        'name': extra.pop('name', obj.name),
        'color': [round(c, 3) for c in info['color']],
        'alpha': round(float(info['alpha']), 3),
        'emissive': round(float(info['emissive']), 3),
        # base64 little-endian Int16: x,y,z,nx,ny,nz per vertex; Uint16 indices.
        'v': base64.b64encode(struct.pack('<%dh' % len(flat), *flat)).decode('ascii'),
        'i': base64.b64encode(struct.pack('<%dH' % len(indices), *indices)).decode('ascii'),
    }
    part.update(extra)
    return part


def render_thumb(name, objs):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 24
    scene.cycles.device = 'CPU'
    scene.render.resolution_x = 192
    scene.render.resolution_y = 192
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.view_settings.view_transform = 'Standard'
    for obj in scene.objects:
        obj.hide_render = obj not in objs
    # Frame the prop: 3/4 view from the front-left.
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in objs:
        for corner in obj.bound_box:
            world = obj.matrix_world @ Vector(corner)
            min_v = Vector(map(min, min_v, world))
            max_v = Vector(map(max, max_v, world))
    center = (min_v + max_v) / 2
    size = max((max_v - min_v).length, 1.0)
    cam_data = bpy.data.cameras.new('thumbCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = size * 0.95
    cam = bpy.data.objects.new('thumbCam', cam_data)
    scene.collection.objects.link(cam)
    direction = Vector((-0.55, -1.0, 0.35)).normalized()
    cam.location = center + direction * size * 3
    cam.rotation_euler = (-direction).to_track_quat('-Z', 'Y').to_euler()
    scene.camera = cam
    light_data = bpy.data.lights.new('thumbKey', 'SUN')
    light_data.energy = 4.5
    light = bpy.data.objects.new('thumbKey', light_data)
    light.rotation_euler = (math.radians(50), math.radians(-20), math.radians(-30))
    scene.collection.objects.link(light)
    world = bpy.data.worlds.new('thumbWorld')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.6, 0.7, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.45
    scene.world = world
    scene.render.filepath = os.path.join(THUMBS, name + '.png')
    bpy.ops.render.render(write_still=True)
    for extra in (cam, light):
        bpy.data.objects.remove(extra)


def main():
    os.makedirs(THUMBS, exist_ok=True)
    out = {'version': 1, 'units': 'cm', 'scale': 0.01, 'normalScale': 1 / 127, 'layout': 'xyz nxnynz int16', 'anchor': 168, 'faceWidth': 15.0, 'props': {}}
    reset()
    occ = head_occluder()
    out['occluder'] = export_part(occ)
    bpy.data.objects.remove(occ)
    for name, builder in PROPS:
        for obj in list(bpy.context.scene.objects):
            bpy.data.objects.remove(obj)
        objs = builder()
        bpy.context.view_layer.update()
        out['props'][name] = {'parts': [export_part(obj) for obj in objs]}
        if RENDER_THUMBS:
            render_thumb(name, objs)
    path = os.path.join(ASSETS, 'props3d.json')
    with open(path, 'w') as handle:
        json.dump(out, handle, separators=(',', ':'))
    tris = sum(len(base64.b64decode(p['i'])) // 6 for prop in out['props'].values() for p in prop['parts'])
    print('[mira] wrote %s (%d bytes, %d triangles)' % (path, os.path.getsize(path), tris))


main()

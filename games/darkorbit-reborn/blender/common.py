"""Shared Blender 5.3 helpers for DarkOrbit Reborn 3D models & animations."""
import math
import os
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = 48


def _get_or_create_material(name, base_color, metallic=0.5, roughness=0.45,
                            emission_color=None, emission_strength=0.0, alpha=1.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*base_color, 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Alpha" in bsdf.inputs and alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND" if hasattr(mat, "blend_method") else mat.blend_method
    if emission_color and emission_strength > 0:
        if "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission_color, 1.0)
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def mat_hull(hex_str, name=None, metallic=0.65, roughness=0.38):
    r, g, b = hex_rgb(hex_str)
    return _get_or_create_material(name or f"Hull_{hex_str}", (r, g, b), metallic=metallic, roughness=roughness)


def mat_glow(hex_str, name=None, strength=3.2):
    r, g, b = hex_rgb(hex_str)
    return _get_or_create_material(
        name or f"Glow_{hex_str}",
        (r, g, b),
        metallic=0.1,
        roughness=0.2,
        emission_color=(r, g, b),
        emission_strength=strength,
    )


def hex_rgb(h):
    h = h.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def make_mesh_obj(name, bm, mat, parent=None, location=(0, 0, 0)):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if mat:
        mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    if parent:
        obj.parent = parent
    return obj


def make_empty(name, parent=None, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    if parent:
        obj.parent = parent
    return obj


def add_box(bm, center=(0, 0, 0), size=(1, 1, 1), bevel=0.0, rot_euler=None):
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES", profile=0.5)
    mat = Matrix.Translation(center)
    if rot_euler:
        mat = mat @ Euler(rot_euler).to_matrix().to_4x4()
    bmesh.ops.transform(tmp, matrix=mat, verts=tmp.verts)
    _merge_bmesh(bm, tmp)


def add_cone(bm, p0, p1, r0, r1=0.0, segments=10):
    v0, v1 = Vector(p0), Vector(p1)
    d = v1 - v0
    if d.length < 1e-5:
        return
    tmp = bmesh.new()
    bmesh.ops.create_cone(tmp, cap_ends=True, cap_tris=False, segments=segments,
                          radius1=r0, radius2=r1, depth=d.length)
    rot = d.to_track_quat("Z", "Y").to_matrix().to_4x4()
    mat = Matrix.Translation((v0 + v1) * 0.5) @ rot
    bmesh.ops.transform(tmp, matrix=mat, verts=tmp.verts)
    _merge_bmesh(bm, tmp)


def add_sphere(bm, center=(0, 0, 0), scale=(1, 1, 1), subdivisions=2):
    tmp = bmesh.new()
    bmesh.ops.create_icosphere(tmp, subdivisions=subdivisions, radius=1.0)
    bmesh.ops.scale(tmp, vec=scale, verts=tmp.verts)
    bmesh.ops.transform(tmp, matrix=Matrix.Translation(center), verts=tmp.verts)
    _merge_bmesh(bm, tmp)


def add_ring(bm, center=(0, 0, 0), radius=1.0, thick=0.08, segments=24, sides=6, axis="Z"):
    tmp = bmesh.new()
    grid = []
    for i in range(segments):
        a = (i / segments) * TAU
        row = []
        for j in range(sides):
            b = (j / sides) * TAU
            rr = radius + math.cos(b) * thick
            row.append(tmp.verts.new((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * thick)))
        grid.append(row)
    for i in range(segments):
        p = grid[i]
        q = grid[(i + 1) % segments]
        for j in range(sides):
            tmp.faces.new((p[j], q[j], q[(j + 1) % sides], p[(j + 1) % sides]))
    rot = Matrix()
    if axis == "X":
        rot = Matrix.Rotation(math.pi / 2, 4, "Y")
    elif axis == "Y":
        rot = Matrix.Rotation(math.pi / 2, 4, "X")
    bmesh.ops.transform(tmp, matrix=Matrix.Translation(center) @ rot, verts=tmp.verts)
    _merge_bmesh(bm, tmp)


def _merge_bmesh(dst, src):
    vmap = {v: dst.verts.new(v.co) for v in src.verts}
    for f in src.faces:
        try:
            dst.faces.new([vmap[v] for v in f.verts])
        except ValueError:
            pass
    src.free()


def key_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert(data_path="location", frame=frame)


def key_rot(obj, frame, euler):
    obj.rotation_mode = "XYZ"
    obj.rotation_euler = euler
    obj.keyframe_insert(data_path="rotation_euler", frame=frame)


def key_scale(obj, frame, scale):
    obj.scale = scale
    obj.keyframe_insert(data_path="scale", frame=frame)


def push_nla_action(objects, clip_name):
    """Push active action on each animated object into an NLA track named clip_name."""
    for obj in objects:
        ad = obj.animation_data
        if not ad or not ad.action:
            continue
        track = ad.nla_tracks.new()
        track.name = clip_name
        start = int(ad.action.frame_range[0])
        track.strips.new(clip_name, start, ad.action)
        ad.action = None


def export_glb(filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format="GLB",
        export_animations=True,
        export_nla_strips=True,
        export_apply=False,
        export_yup=True,
    )

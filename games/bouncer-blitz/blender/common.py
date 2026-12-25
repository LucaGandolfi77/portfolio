"""Shared Blender 5.x realistic PBR materials, sculpted anatomical helpers, and sprite/GLB utilities."""
import math
import os
import tempfile
import bpy
import bmesh
import numpy as np
from mathutils import Vector


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles_scene(res_x=128, res_y=128, samples=16, ortho_scale=3.2, cam_z_center=0.95):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.025
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.cycles.transmission_bounces = 2
    scene.cycles.transparent_max_bounces = 4

    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 65

    # Natural cinematic color management (eliminates plastic over-saturated highlights!)
    try:
        scene.view_settings.view_transform = 'AgX'
        scene.view_settings.look = 'AgX - Punchy'
    except Exception:
        scene.view_settings.view_transform = 'Standard'
        scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0.22

    # Subtle urban dusk ambient dome
    world = bpy.data.worlds.new("UrbanWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (0.19, 0.22, 0.30, 1.0)
        bg.inputs["Strength"].default_value = 0.72

    # Orthographic 2.5D angled top-down camera (38 deg from vertical)
    cam_data = bpy.data.cameras.new("IsoCam")
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = ortho_scale
    cam_data.clip_start = 0.1
    cam_data.clip_end = 100.0
    cam_obj = bpy.data.objects.new("IsoCam", cam_data)
    scene.collection.objects.link(cam_obj)
    scene.camera = cam_obj

    tilt = math.radians(38.0)
    dist = 12.0
    cam_obj.location = (0.0, -dist * math.sin(tilt), cam_z_center + dist * math.cos(tilt))
    cam_obj.rotation_euler = (tilt, 0.0, 0.0)

    # Soft realistic 3-point urban lighting (broad light angles prevent shiny plastic hotspots)
    key_data = bpy.data.lights.new("KeyLight", type='SUN')
    key_data.energy = 3.1
    key_data.color = (1.0, 0.94, 0.86)
    key_data.angle = math.radians(22.0)
    key_obj = bpy.data.objects.new("KeyLight", key_data)
    scene.collection.objects.link(key_obj)
    key_obj.rotation_euler = (math.radians(38), math.radians(-30), math.radians(22))

    rim_data = bpy.data.lights.new("RimLight", type='SUN')
    rim_data.energy = 1.65
    rim_data.color = (0.55, 0.78, 1.0)
    rim_data.angle = math.radians(24.0)
    rim_obj = bpy.data.objects.new("RimLight", rim_data)
    scene.collection.objects.link(rim_obj)
    rim_obj.rotation_euler = (math.radians(-46), math.radians(32), math.radians(-148))

    fill_data = bpy.data.lights.new("FillLight", type='AREA')
    fill_data.energy = 95.0
    fill_data.size = 7.5
    fill_data.color = (0.95, 0.90, 0.85)
    fill_obj = bpy.data.objects.new("FillLight", fill_data)
    scene.collection.objects.link(fill_obj)
    fill_obj.location = (3.8, -5.8, 4.6)
    direction = Vector((0, 0, cam_z_center)) - fill_obj.location
    fill_obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()

    return scene, cam_obj


def make_mat(name, color, roughness=0.72, metallic=0.0, specular=0.22,
             emission=None, emission_strength=0.0, coat=0.0, kind=None):
    """
    Create realistic, non-plastic PBR materials tuned for both Blender Cycles and Three.js glTF export.
    Optional `kind`: 'skin', 'fabric', 'denim', 'leather', 'wood', 'metal', 'gold', 'fur', 'glass'
    """
    if name in bpy.data.materials:
        return bpy.data.materials[name]

    if kind == 'skin':
        roughness, metallic, specular, coat = 0.72, 0.0, 0.24, 0.0
    elif kind == 'fabric':
        roughness, metallic, specular, coat = 0.92, 0.0, 0.08, 0.0
    elif kind == 'denim':
        roughness, metallic, specular, coat = 0.90, 0.0, 0.10, 0.0
    elif kind == 'leather':
        roughness, metallic, specular, coat = 0.56, 0.05, 0.34, 0.06
    elif kind == 'wood':
        roughness, metallic, specular, coat = 0.66, 0.0, 0.22, 0.0
    elif kind == 'metal':
        roughness, metallic, specular, coat = 0.26, 0.92, 0.70, 0.0
    elif kind == 'gold':
        roughness, metallic, specular, coat = 0.24, 0.95, 0.78, 0.10
    elif kind == 'fur':
        roughness, metallic, specular, coat = 0.95, 0.0, 0.05, 0.0
    elif kind == 'glass':
        roughness, metallic, specular, coat = 0.05, 0.55, 0.96, 0.96

    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = specular
        if "Subsurface Weight" in bsdf.inputs and kind == 'skin':
            bsdf.inputs["Subsurface Weight"].default_value = 0.16
            if "Subsurface Scale" in bsdf.inputs:
                bsdf.inputs["Subsurface Scale"].default_value = 0.015
        if "Sheen Weight" in bsdf.inputs and kind in ('fabric', 'denim', 'fur'):
            bsdf.inputs["Sheen Weight"].default_value = 0.52 if kind == 'fur' else 0.30
            bsdf.inputs["Sheen Roughness"].default_value = 0.72
        if "Coat Weight" in bsdf.inputs and coat > 0:
            bsdf.inputs["Coat Weight"].default_value = coat
            bsdf.inputs["Coat Roughness"].default_value = 0.08
        if emission is not None and emission_strength > 0:
            if "Emission Color" in bsdf.inputs:
                bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
                bsdf.inputs["Emission Strength"].default_value = emission_strength

        # Richer procedural micro-surface bump & color variation for realistic Cycles renders
        if kind in ('skin', 'fabric', 'denim', 'leather', 'wood', 'fur'):
            tex_coord = nt.nodes.new("ShaderNodeTexCoord")
            noise = nt.nodes.new("ShaderNodeTexNoise")
            bump = nt.nodes.new("ShaderNodeBump")
            noise.inputs["Scale"].default_value = 54.0 if kind in ('fabric', 'denim', 'fur') else 28.0
            noise.inputs["Detail"].default_value = 6.0
            noise.inputs["Roughness"].default_value = 0.65
            bump.inputs["Strength"].default_value = 0.18 if kind in ('fur', 'denim', 'fabric', 'wood') else 0.08
            bump.inputs["Distance"].default_value = 0.016
            nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])
            nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
            nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def link_obj(obj, parent=None):
    bpy.context.scene.collection.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def make_empty(name, location=(0, 0, 0), rotation=(0, 0, 0), parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = location
    obj.rotation_euler = rotation
    return link_obj(obj, parent)


def set_smooth(mesh):
    for poly in mesh.polygons:
        poly.use_smooth = True


def add_sphere(name, radius=0.2, scale=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=24, rings=16):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_box(name, size=(0.2, 0.2, 0.2), loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, bevel=0.02):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.35), segments=3, affect='EDGES', clamp_overlap=True)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_cylinder(name, radius1=0.1, radius2=0.1, depth=0.4, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=24):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=radius1, radius2=radius2, depth=depth)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_tapered_limb(name, r_top=0.11, r_bot=0.08, length=0.38, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=20):
    """Anatomically tapered limb segment (broader at top joint, slimmer toward knee/wrist/ankle) with rounded caps."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    half = max(0.01, length * 0.5)
    bmesh.ops.create_cone(bm, cap_ends=False, segments=segs, radius1=r_bot, radius2=r_top, depth=length)
    res_top = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=10, radius=r_top)
    bmesh.ops.translate(bm, vec=(0, 0, half), verts=res_top['verts'])
    res_bot = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=10, radius=r_bot)
    bmesh.ops.translate(bm, vec=(0, 0, -half), verts=res_bot['verts'])
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_capsule(name, radius=0.1, length=0.4, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, parent=None, segs=14):
    return add_tapered_limb(name, radius, radius, length, loc, rot, mat, parent, segs)


def _catmull_rom_val(p0, p1, p2, p3, t):
    t2 = t * t
    t3 = t2 * t
    return 0.5 * (
        (2.0 * p1)
        + (-p0 + p2) * t
        + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
        + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
    )


def _interpolate_tuples(pts, substeps=2):
    if substeps <= 1 or len(pts) < 2:
        return list(pts)
    n = len(pts)
    dim = len(pts[0])
    out = []
    for i in range(n - 1):
        p0 = pts[max(0, i - 1)]
        p1 = pts[i]
        p2 = pts[i + 1]
        p3 = pts[min(n - 1, i + 2)]
        steps = substeps if i < n - 2 else substeps
        for s in range(steps):
            t = s / float(steps)
            out.append(tuple(_catmull_rom_val(p0[d], p1[d], p2[d], p3[d], t) for d in range(dim)))
    out.append(pts[-1])
    return out


def add_loft(name, rings, segs=24, substeps=2, cap_bottom=True, cap_top=True,
             mat=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0),
             flute_amp=0.0, flute_freq=0):
    """
    Build ONE continuous, linear, smooth watertight lofted mesh from anatomical cross-section rings.
    Each ring tuple: (cx, cy, cz, rx, ry) or (cx, cy, cz, rx, ry, front_push, squareness).
      - front_push > 0 subtly contours the -Y front (chest, nose/jaw, belly) without separate spheres.
      - squareness in [0..0.45] blends ellipse -> tailored super-ellipse for jackets/collars/torsos.
    """
    norm_rings = []
    for r in rings:
        if len(r) == 5:
            norm_rings.append((r[0], r[1], r[2], r[3], r[4], 0.0, 0.0))
        elif len(r) == 6:
            norm_rings.append((r[0], r[1], r[2], r[3], r[4], r[5], 0.0))
        else:
            norm_rings.append(tuple(r[:7]))

    interp = _interpolate_tuples(norm_rings, substeps=substeps)

    # Optional smooth dome caps (2 inset rings before pole so shading is silky continuous)
    full_rings = []
    if cap_bottom and len(interp) >= 2:
        b = interp[0]
        dz = max(0.008, abs(interp[1][2] - b[2]) * 0.55)
        full_rings.append((b[0], b[1], b[2] - dz * 0.85, max(0.003, b[3] * 0.38), max(0.003, b[4] * 0.38), b[5] * 0.3, b[6] * 0.3))
        full_rings.append((b[0], b[1], b[2] - dz * 0.25, max(0.004, b[3] * 0.78), max(0.004, b[4] * 0.78), b[5] * 0.7, b[6] * 0.7))
    full_rings.extend(interp)
    if cap_top and len(interp) >= 2:
        t = interp[-1]
        dz = max(0.008, abs(t[2] - interp[-2][2]) * 0.55)
        full_rings.append((t[0], t[1], t[2] + dz * 0.25, max(0.004, t[3] * 0.78), max(0.004, t[4] * 0.78), t[5] * 0.7, t[6] * 0.7))
        full_rings.append((t[0], t[1], t[2] + dz * 0.85, max(0.003, t[3] * 0.38), max(0.003, t[4] * 0.38), t[5] * 0.3, t[6] * 0.3))

    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    loops = []
    n_rings = len(full_rings)

    for ri, (cx, cy, cz, rx, ry, fpush, sq) in enumerate(full_rings):
        rx = max(0.002, rx)
        ry = max(0.002, ry)
        sq = max(0.0, min(0.48, sq))
        exp = 1.0 - sq * 0.45  # super-ellipse exponent
        # Taper fluting near caps
        flute_w = math.sin((ri / max(1, n_rings - 1)) * math.pi) if flute_freq > 0 else 0.0
        ring_verts = []
        for si in range(segs):
            ang = (si / float(segs)) * math.pi * 2.0
            ca = math.cos(ang)
            sa = math.sin(ang)
            sca = math.copysign(abs(ca) ** exp, ca)
            ssa = math.copysign(abs(sa) ** exp, sa)
            flute = 1.0 + flute_amp * flute_w * math.cos(flute_freq * ang) if flute_freq > 0 else 1.0
            px = cx + sca * rx * flute
            # Front is -Y (sa < 0)
            front_extra = (-sa) * fpush if sa < 0 else 0.0
            py = cy + ssa * ry * flute - front_extra
            ring_verts.append(bm.verts.new((px, py, cz)))
        loops.append(ring_verts)

    for ri in range(len(loops) - 1):
        r0 = loops[ri]
        r1 = loops[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))

    if cap_bottom and loops:
        b = full_rings[0]
        pole_b = bm.verts.new((b[0], b[1], b[2] - max(0.004, min(b[3], b[4]) * 0.35)))
        r0 = loops[0]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((pole_b, r0[sn], r0[si]))

    if cap_top and loops:
        t = full_rings[-1]
        pole_t = bm.verts.new((t[0], t[1], t[2] + max(0.004, min(t[3], t[4]) * 0.35)))
        rt = loops[-1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((rt[si], rt[sn], pole_t))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_tube_path(name, path_pts, segs=18, substeps=3, cap_start=True, cap_end=True,
                  mat=None, parent=None, loc=(0, 0, 0), rot=(0, 0, 0)):
    """
    Sweep ONE seamless smooth curved anatomical limb/sleeve/horn/chain along a 3D spline
    using parallel-transport frames (zero twist, zero sphere-joint seams!).
    Each point: (x, y, z, rx, ry) or (x, y, z, r).
    """
    norm_pts = []
    for p in path_pts:
        if len(p) == 4:
            norm_pts.append((p[0], p[1], p[2], p[3], p[3]))
        else:
            norm_pts.append(tuple(p[:5]))

    pts = _interpolate_tuples(norm_pts, substeps=substeps)
    n = len(pts)
    if n < 2:
        return None

    centers = [Vector((p[0], p[1], p[2])) for p in pts]
    radii = [(max(0.002, p[3]), max(0.002, p[4])) for p in pts]

    # Tangents
    tangents = []
    for i in range(n):
        if i == 0:
            t = centers[1] - centers[0]
        elif i == n - 1:
            t = centers[-1] - centers[-2]
        else:
            t = centers[i + 1] - centers[i - 1]
        if t.length < 1e-6:
            t = Vector((0, 0, -1))
        else:
            t.normalize()
        tangents.append(t)

    # Parallel transport frame (stable normal/binormal without twisting!)
    ref = Vector((1, 0, 0)) if abs(tangents[0].x) < 0.85 else Vector((0, 1, 0))
    normal = (ref - tangents[0] * ref.dot(tangents[0])).normalized()
    frames = []
    for i in range(n):
        t = tangents[i]
        if i > 0:
            prev_t = tangents[i - 1]
            axis = prev_t.cross(t)
            if axis.length > 1e-6:
                angle = math.acos(max(-1.0, min(1.0, prev_t.dot(t))))
                q = Vector(axis).normalized()
                # Rodrigues rotation of normal around q by angle
                ca = math.cos(angle)
                sa = math.sin(angle)
                normal = normal * ca + q.cross(normal) * sa + q * (q.dot(normal)) * (1.0 - ca)
            normal = (normal - t * normal.dot(t)).normalized()
        binorm = t.cross(normal).normalized()
        frames.append((centers[i], t, normal, binorm, radii[i][0], radii[i][1]))

    # Add smooth dome cap rings at start/end
    full_frames = []
    if cap_start:
        c, t, nm, bn, rx, ry = frames[0]
        r_avg = (rx + ry) * 0.5
        full_frames.append((c - t * (r_avg * 0.72), t, nm, bn, rx * 0.45, ry * 0.45))
        full_frames.append((c - t * (r_avg * 0.28), t, nm, bn, rx * 0.82, ry * 0.82))
    full_frames.extend(frames)
    if cap_end:
        c, t, nm, bn, rx, ry = frames[-1]
        r_avg = (rx + ry) * 0.5
        full_frames.append((c + t * (r_avg * 0.28), t, nm, bn, rx * 0.82, ry * 0.82))
        full_frames.append((c + t * (r_avg * 0.72), t, nm, bn, rx * 0.45, ry * 0.45))

    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    loops = []
    for c, t, nm, bn, rx, ry in full_frames:
        rv = []
        for si in range(segs):
            ang = (si / float(segs)) * math.pi * 2.0
            pos = c + nm * (math.cos(ang) * rx) + bn * (math.sin(ang) * ry)
            rv.append(bm.verts.new(pos))
        loops.append(rv)

    for ri in range(len(loops) - 1):
        r0 = loops[ri]
        r1 = loops[ri + 1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((r0[si], r0[sn], r1[sn], r1[si]))

    if cap_start:
        c, t, nm, bn, rx, ry = full_frames[0]
        pole = bm.verts.new(c - t * ((rx + ry) * 0.28))
        r0 = loops[0]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((pole, r0[sn], r0[si]))

    if cap_end:
        c, t, nm, bn, rx, ry = full_frames[-1]
        pole = bm.verts.new(c + t * ((rx + ry) * 0.28))
        rt = loops[-1]
        for si in range(segs):
            sn = (si + 1) % segs
            bm.faces.new((rt[si], rt[sn], pole))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    set_smooth(mesh)

    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    if mat:
        obj.data.materials.append(mat)
    return link_obj(obj, parent)


def add_sculpted_shoe(prefix, parent, loc=(0, 0, 0), scale=(1.0, 1.0, 1.0),
                      upper_mat=None, sole_mat=None, accent_mat=None, lace_mat=None, is_boot=False):
    """Build a realistic sculpted sneaker or boot (smooth curved vamp, layered sole, heel collar, tongue & laces)."""
    sx, sy, sz = scale
    shoe = make_empty(f"{prefix}_Root", loc, parent=parent)
    # Outsole & cushioned midsole
    add_loft(f"{prefix}_Sole", [
        (0, -0.045 * sy, -0.068 * sz, 0.066 * sx, 0.140 * sy, 0.012 * sy, 0.34),
        (0, -0.045 * sy, -0.044 * sz, 0.068 * sx, 0.143 * sy, 0.012 * sy, 0.34),
    ], segs=20, substeps=1, mat=sole_mat or upper_mat, parent=shoe)

    # Smooth continuous upper flowing from toe box up to ankle cuff
    top_h = 0.088 * sz if is_boot else 0.048 * sz
    add_loft(f"{prefix}_Upper", [
        (0, -0.045 * sy, -0.042 * sz, 0.064 * sx, 0.136 * sy, 0.012 * sy, 0.32),
        (0, -0.030 * sy, -0.008 * sz, 0.061 * sx, 0.122 * sy, 0.008 * sy, 0.28),
        (0, 0.012 * sy, 0.022 * sz, 0.055 * sx, 0.078 * sy, 0.0, 0.18),
        (0, 0.020 * sy, top_h, 0.052 * sx, 0.062 * sy, 0.0, 0.12),
    ], segs=20, substeps=2, mat=upper_mat, parent=shoe)

    # Heel counter & padded ankle collar
    if accent_mat:
        add_box(f"{prefix}_Heel", (0.105 * sx, 0.072 * sy, 0.062 * sz),
                (0, 0.058 * sy, -0.006 * sz), mat=accent_mat, parent=shoe, bevel=0.018)
    # Crisp laces / tongue detail across the instep
    lm = lace_mat or accent_mat or upper_mat
    for li, (ly, lz) in enumerate(((-0.075, 0.016), (-0.052, 0.026), (-0.030, 0.036))):
        add_box(f"{prefix}_Lace_{li}", (0.068 * sx, 0.016 * sy, 0.010 * sz),
                (0, ly * sy, lz * sz), (math.radians(18), 0, 0), mat=lm, parent=shoe, bevel=0.003)
    return shoe


def add_sculpted_hand(prefix, parent, loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, mat=None, is_fist=True):
    """Build a realistic sculpted hand (tapered palm, curled finger mass, thumb) instead of a bare sphere."""
    h = make_empty(f"{prefix}_Hand", loc, rot, parent=parent)
    s = scale
    # Sculpted palm
    add_loft(f"{prefix}_Palm", [
        (0, 0.042 * s, 0.0, 0.040 * s, 0.028 * s, 0.0, 0.22),
        (0, 0.0, 0.0, 0.048 * s, 0.034 * s, 0.0, 0.30),
        (0, -0.046 * s, -0.004 * s, 0.046 * s, 0.032 * s, 0.0, 0.32),
    ], segs=14, substeps=1, rot=(math.pi / 2, 0, 0), mat=mat, parent=h)
    # Curled fingers & thumb
    if is_fist:
        add_box(f"{prefix}_Fingers", (0.092 * s, 0.052 * s, 0.058 * s),
                (0, -0.052 * s, -0.016 * s), mat=mat, parent=h, bevel=0.016)
        add_tube_path(f"{prefix}_Thumb", [
            (0.042 * s, -0.010 * s, 0.008 * s, 0.019 * s),
            (0.056 * s, -0.046 * s, 0.002 * s, 0.017 * s),
            (0.024 * s, -0.068 * s, -0.014 * s, 0.015 * s),
        ], segs=10, substeps=2, mat=mat, parent=h)
    else:
        add_box(f"{prefix}_Fingers", (0.084 * s, 0.064 * s, 0.038 * s),
                (0, -0.058 * s, -0.008 * s), (math.radians(-16), 0, 0), mat=mat, parent=h, bevel=0.012)
        add_tube_path(f"{prefix}_Thumb", [
            (0.038 * s, -0.008 * s, 0.004 * s, 0.016 * s),
            (0.052 * s, -0.042 * s, -0.006 * s, 0.014 * s),
        ], segs=10, substeps=2, mat=mat, parent=h)
    return h


def add_sculpted_head(parent, radius=0.20, skin_mat=None, brow_mat=None, scale_body=1.0, heavy_jaw=True, add_mouth=True):
    """Build ONE continuous, smooth anatomical head loft (neck -> chin -> jaw -> cheeks -> brow -> crown) + nose & ears."""
    sb = scale_body
    jw = 1.06 if heavy_jaw else 0.80
    cw = 1.05 if heavy_jaw else 0.88
    # Continuous smooth head silhouette (zero overlapping cheek balls or blocky jaw boxes!)
    head_rings = [
        (0, 0.008 * sb, -0.155 * sb, 0.070 * sb * jw, 0.072 * sb, 0.0, 0.05),            # upper neck blend
        (0, -0.022 * sb, -0.118 * sb, 0.118 * sb * jw, 0.145 * sb, 0.018 * sb, 0.16),    # chin & lower jaw
        (0, -0.012 * sb, -0.055 * sb, 0.162 * sb * jw, 0.184 * sb, 0.014 * sb, 0.16),    # jaw angle / mouth
        (0, -0.004 * sb, 0.018 * sb, 0.184 * sb * cw, 0.204 * sb, 0.010 * sb, 0.10),     # cheekbones
        (0, 0.004 * sb, 0.095 * sb, 0.182 * sb * cw, 0.206 * sb, 0.006 * sb, 0.06),      # temples / brow
        (0, 0.012 * sb, 0.178 * sb, 0.164 * sb * cw, 0.190 * sb, 0.0, 0.04),             # forehead / upper skull
        (0, 0.016 * sb, 0.232 * sb, 0.108 * sb * cw, 0.132 * sb, 0.0, 0.02),             # crown
    ]
    add_loft("HeadMesh", head_rings, segs=26, substeps=2, cap_bottom=True, cap_top=True, mat=skin_mat, parent=parent)

    # Refined continuous nose ridge & subtle ears tucked into the sides
    add_loft("Nose", [
        (0, -0.195 * sb, 0.072 * sb, 0.016 * sb, 0.018 * sb, 0.0, 0.10),
        (0, -0.215 * sb, 0.026 * sb, 0.024 * sb, 0.024 * sb, 0.008 * sb, 0.12),
        (0, -0.206 * sb, -0.006 * sb, 0.026 * sb, 0.020 * sb, 0.004 * sb, 0.14),
    ], segs=12, substeps=1, mat=skin_mat, parent=parent)

    for side in (-1, 1):
        add_loft(f"Ear_{side}", [
            (side * 0.184 * sb * cw, 0.012 * sb, -0.015 * sb, 0.016 * sb, 0.026 * sb),
            (side * 0.194 * sb * cw, 0.016 * sb, 0.032 * sb, 0.020 * sb, 0.036 * sb),
            (side * 0.182 * sb * cw, 0.014 * sb, 0.076 * sb, 0.016 * sb, 0.026 * sb),
        ], segs=12, substeps=1, mat=skin_mat, parent=parent)

    if add_mouth and brow_mat is not None:
        add_tube_path("Mouth", [
            (-0.044 * sb, -0.186 * sb, -0.056 * sb, 0.008 * sb),
            (0.0, -0.196 * sb, -0.060 * sb, 0.010 * sb),
            (0.044 * sb, -0.186 * sb, -0.056 * sb, 0.008 * sb),
        ], segs=8, substeps=2, mat=brow_mat, parent=parent)


def add_glasses(parent, head_radius=0.22, style="wraparound", frame_color=(0.05, 0.05, 0.07),
                lens_color=(0.04, 0.06, 0.12), lens_emission=(0.12, 0.28, 0.48), lens_emit_str=0.35,
                glint_color=(0.85, 0.96, 1.0), y_offset=None, z_offset=0.02, scale_mul=1.0):
    """Build sleek realistic 3D glasses/sunglasses mounted on the front (-Y) of a character's head."""
    g_root = make_empty(f"Glasses_{style}", (0, 0, z_offset), parent=parent)
    y_front = y_offset if y_offset is not None else -(head_radius * 0.95)
    s = scale_mul

    frame_mat = make_mat(f"GFrame_{style}", frame_color, kind='metal')
    lens_mat = make_mat(f"GLens_{style}", lens_color, kind='glass',
                        emission=lens_emission, emission_strength=lens_emit_str)
    glint_mat = make_mat(f"GGlint_{style}", glint_color, roughness=0.05, metallic=0.0,
                         emission=glint_color, emission_strength=1.8)

    if style == "wraparound":
        add_box("ShadesBrow", (0.33 * s, 0.055 * s, 0.028 * s), (0, y_front - 0.012 * s, 0.04 * s), mat=frame_mat, parent=g_root, bevel=0.007)
        for side in (-1, 1):
            lx = side * 0.085 * s
            add_box(f"Lens_{side}", (0.135 * s, 0.04 * s, 0.082 * s), (lx, y_front - 0.01 * s, 0.0), (0, 0, side * -0.14), mat=lens_mat, parent=g_root, bevel=0.014)
            add_box(f"Rim_{side}", (0.148 * s, 0.028 * s, 0.092 * s), (lx, y_front + 0.006 * s, 0.0), (0, 0, side * -0.14), mat=frame_mat, parent=g_root, bevel=0.011)
            add_box(f"Glint_{side}", (0.058 * s, 0.01 * s, 0.015 * s), (lx - 0.018 * s, y_front - 0.032 * s, 0.016 * s), (0, math.radians(24), side * -0.14), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"Arm_{side}", (0.022 * s, 0.23 * s, 0.028 * s), (side * 0.16 * s, y_front + 0.105 * s, 0.014 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box("Bridge", (0.055 * s, 0.036 * s, 0.024 * s), (0, y_front - 0.014 * s, 0.02 * s), mat=frame_mat, parent=g_root, bevel=0.005)

    elif style == "aviator":
        add_box("TopBar", (0.30 * s, 0.024 * s, 0.016 * s), (0, y_front - 0.016 * s, 0.048 * s), mat=frame_mat, parent=g_root, bevel=0.004)
        add_box("MidBar", (0.075 * s, 0.022 * s, 0.014 * s), (0, y_front - 0.014 * s, 0.02 * s), mat=frame_mat, parent=g_root, bevel=0.004)
        for side in (-1, 1):
            lx = side * 0.088 * s
            add_sphere(f"AviLens_{side}", radius=0.074 * s, scale=(1.02, 0.34, 0.90), loc=(lx, y_front - 0.012 * s, -0.006 * s), rot=(0, 0, side * -0.12), mat=lens_mat, parent=g_root)
            add_sphere(f"AviRim_{side}", radius=0.081 * s, scale=(1.04, 0.26, 0.92), loc=(lx, y_front + 0.004 * s, -0.006 * s), rot=(0, 0, side * -0.12), mat=frame_mat, parent=g_root)
            add_box(f"AviGlint_{side}", (0.05 * s, 0.01 * s, 0.015 * s), (lx - 0.014 * s, y_front - 0.038 * s, 0.016 * s), (0, math.radians(28), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"AviArm_{side}", (0.018 * s, 0.24 * s, 0.02 * s), (side * 0.165 * s, y_front + 0.105 * s, 0.016 * s), mat=frame_mat, parent=g_root, bevel=0.004)

    elif style == "round":
        add_cylinder("RoundBridge", 0.011 * s, 0.011 * s, 0.085 * s, (0, y_front - 0.014 * s, 0.01 * s), (0, math.pi / 2, 0), mat=frame_mat, parent=g_root)
        for side in (-1, 1):
            lx = side * 0.084 * s
            add_cylinder(f"RoundRim_{side}", 0.074 * s, 0.074 * s, 0.026 * s, (lx, y_front - 0.002 * s, 0.0), (math.pi / 2, 0, side * -0.1), mat=frame_mat, parent=g_root)
            add_cylinder(f"RoundLens_{side}", 0.064 * s, 0.064 * s, 0.034 * s, (lx, y_front - 0.008 * s, 0.0), (math.pi / 2, 0, side * -0.1), mat=lens_mat, parent=g_root)
            add_box(f"RoundGlint_{side}", (0.046 * s, 0.01 * s, 0.014 * s), (lx - 0.012 * s, y_front - 0.029 * s, 0.016 * s), (0, math.radians(30), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"RoundArm_{side}", (0.016 * s, 0.24 * s, 0.016 * s), (side * 0.16 * s, y_front + 0.11 * s, 0.01 * s), mat=frame_mat, parent=g_root, bevel=0.004)

    elif style == "tactical":
        add_box("TacFrame", (0.36 * s, 0.065 * s, 0.11 * s), (0, y_front + 0.004 * s, 0.005 * s), mat=frame_mat, parent=g_root, bevel=0.016)
        add_box("TacShield", (0.32 * s, 0.06 * s, 0.084 * s), (0, y_front - 0.016 * s, 0.005 * s), mat=lens_mat, parent=g_root, bevel=0.014)
        add_box("TacGlintL", (0.10 * s, 0.012 * s, 0.018 * s), (-0.07 * s, y_front - 0.048 * s, 0.015 * s), (0, math.radians(22), 0), mat=glint_mat, parent=g_root, bevel=0.003)
        add_box("TacGlintR", (0.055 * s, 0.012 * s, 0.016 * s), (0.08 * s, y_front - 0.048 * s, 0.015 * s), (0, math.radians(22), 0), mat=glint_mat, parent=g_root, bevel=0.003)
        for side in (-1, 1):
            add_box(f"TacStrap_{side}", (0.032 * s, 0.26 * s, 0.05 * s), (side * 0.18 * s, y_front + 0.12 * s, 0.01 * s), mat=frame_mat, parent=g_root, bevel=0.007)

    elif style == "retro":
        add_box("RetroTop", (0.34 * s, 0.042 * s, 0.025 * s), (0, y_front - 0.015 * s, 0.044 * s), mat=frame_mat, parent=g_root, bevel=0.006)
        for side in (-1, 1):
            lx = side * 0.088 * s
            add_box(f"RetroRim_{side}", (0.148 * s, 0.036 * s, 0.098 * s), (lx, y_front, 0.0), (0, 0, side * -0.08), mat=frame_mat, parent=g_root, bevel=0.011)
            add_box(f"RetroLens_{side}", (0.126 * s, 0.044 * s, 0.078 * s), (lx, y_front - 0.01 * s, 0.0), (0, 0, side * -0.08), mat=lens_mat, parent=g_root, bevel=0.008)
            add_box(f"RetroGlint_{side}", (0.054 * s, 0.01 * s, 0.015 * s), (lx - 0.014 * s, y_front - 0.035 * s, 0.016 * s), (0, math.radians(26), 0), mat=glint_mat, parent=g_root, bevel=0.003)
            add_box(f"RetroArm_{side}", (0.022 * s, 0.23 * s, 0.028 * s), (side * 0.166 * s, y_front + 0.105 * s, 0.014 * s), mat=frame_mat, parent=g_root, bevel=0.005)

    elif style == "boss":
        add_box("BossBrow", (0.42 * s, 0.062 * s, 0.038 * s), (0, y_front - 0.02 * s, 0.054 * s), mat=frame_mat, parent=g_root, bevel=0.01)
        for side in (-1, 1):
            lx = side * 0.106 * s
            add_box(f"BossRim_{side}", (0.18 * s, 0.05 * s, 0.12 * s), (lx, y_front, 0.0), (0, 0, side * -0.14), mat=frame_mat, parent=g_root, bevel=0.015)
            add_box(f"BossLens_{side}", (0.154 * s, 0.058 * s, 0.096 * s), (lx, y_front - 0.014 * s, 0.0), (0, 0, side * -0.14), mat=lens_mat, parent=g_root, bevel=0.011)
            add_box(f"BossGlint_{side}", (0.08 * s, 0.014 * s, 0.02 * s), (lx - 0.018 * s, y_front - 0.045 * s, 0.018 * s), (0, math.radians(24), side * -0.14), mat=glint_mat, parent=g_root, bevel=0.004)
            add_box(f"BossArm_{side}", (0.03 * s, 0.27 * s, 0.04 * s), (side * 0.20 * s, y_front + 0.12 * s, 0.016 * s), mat=frame_mat, parent=g_root, bevel=0.008)

    return g_root


def load_png_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    arr = np.array(img.pixels[:], dtype=np.float32).reshape((h, w, 4))
    bpy.data.images.remove(img)
    return np.flipud(arr)


def save_png_rgba(arr_top_down, out_path):
    h, w, _ = arr_top_down.shape
    flipped = np.flipud(np.clip(arr_top_down, 0.0, 1.0)).astype(np.float32)
    img = bpy.data.images.new("OutSheet", width=w, height=h, alpha=True, float_buffer=False)
    img.pixels.foreach_set(flipped.ravel())
    img.filepath_raw = out_path
    img.file_format = 'PNG'
    img.save()
    bpy.data.images.remove(img)


def add_arcade_outline(rgba, thickness=2, outline_rgb=(0.04, 0.05, 0.08)):
    h, w, _ = rgba.shape
    alpha = rgba[:, :, 3]
    dilated = alpha.copy()
    for dy in range(-thickness, thickness + 1):
        for dx in range(-thickness, thickness + 1):
            if dx * dx + dy * dy > thickness * thickness + 1:
                continue
            shifted = np.zeros_like(alpha)
            src_y0 = max(0, -dy)
            src_y1 = min(h, h - dy)
            src_x0 = max(0, -dx)
            src_x1 = min(w, w - dx)
            dst_y0 = max(0, dy)
            dst_y1 = min(h, h + dy)
            dst_x0 = max(0, dx)
            dst_x1 = min(w, w + dx)
            shifted[dst_y0:dst_y1, dst_x0:dst_x1] = alpha[src_y0:src_y1, src_x0:src_x1]
            dilated = np.maximum(dilated, shifted)

    out_alpha = np.clip(dilated * 1.15, 0.0, 1.0)
    fg_a = alpha[:, :, None]
    bg_a = out_alpha[:, :, None]
    out_a = fg_a + bg_a * (1.0 - fg_a)
    bg_rgb = np.array(outline_rgb, dtype=np.float32)[None, None, :]
    fg_rgb = rgba[:, :, :3]
    safe_a = np.maximum(out_a, 1e-6)
    comp_rgb = (fg_rgb * fg_a + bg_rgb * bg_a * (1.0 - fg_a)) / safe_a
    result = np.zeros_like(rgba)
    result[:, :, :3] = np.where(out_a > 1e-5, comp_rgb, 0.0)
    result[:, :, 3] = out_a[:, :, 0]
    return result


def render_frame_to_array(scene, tmp_path, outline_px=2):
    scene.render.filepath = tmp_path
    bpy.ops.render.render(write_still=True)
    arr = load_png_rgba(tmp_path)
    if outline_px > 0:
        arr = add_arcade_outline(arr, thickness=outline_px)
    return arr


def render_spritesheet(scene, root_obj, pose_fn, num_dirs, num_frames, cell_w, cell_h, out_path, outline_px=2):
    sheet = np.zeros((num_dirs * cell_h, num_frames * cell_w, 4), dtype=np.float32)
    tmp_path = os.path.join(tempfile.gettempdir(), f"agy_render_{os.getpid()}.png")
    for d in range(num_dirs):
        canvas_angle = d * (2.0 * math.pi / num_dirs)
        root_obj.rotation_euler = (0.0, 0.0, (math.pi / 2.0) - canvas_angle)
        for f in range(num_frames):
            pose_fn(f)
            bpy.context.view_layer.update()
            frame_arr = render_frame_to_array(scene, tmp_path, outline_px=outline_px)
            y0 = d * cell_h
            x0 = f * cell_w
            sheet[y0:y0 + cell_h, x0:x0 + cell_w, :] = frame_arr
    if os.path.exists(tmp_path):
        os.remove(tmp_path)
    save_png_rgba(sheet, out_path)
    print(f"[OK] Saved sprite sheet {out_path} ({sheet.shape[1]}x{sheet.shape[0]})")

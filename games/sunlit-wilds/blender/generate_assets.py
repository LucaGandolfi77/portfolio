"""
Generate high-craft stylized, rigged, vertex-AO-shaded, and PBR-calibrated
3D .glb assets for Sunlit Wilds (games/sunlit-wilds) using Blender 5.3+.

Includes:
  - wayfarer.glb (with deployable Sun Glider bone + Idle/Run/Jump/Dash/Pulse/Glide)
  - sentinel.glb, archer.glb, brute.glb, colossus.glb (3-phase final boss)
  - shrine.glb, sanctuary_spire.glb, oak_tree.glb, cypress_tree.glb,
    ruin_arch.glb, boulder.glb, lantern_stone.glb, sun_shard.glb, bridge.glb, bird.glb

Usage:
  blender --background --python generate_assets.py
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (
        srgb_to_lin(((h >> 16) & 0xFF) / 255.0),
        srgb_to_lin(((h >> 8) & 0xFF) / 255.0),
        srgb_to_lin((h & 0xFF) / 255.0),
    )


def make_mat(name, color, roughness=0.75, metallic=0.05, emission=None, emission_strength=0.0, use_vcol=False):
    mat = bpy.data.materials.new(name=name)
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    if use_vcol:
        # Multiply base color by baked procedural vertex AO / moss / gradient color!
        vcol = nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        mix = nodes.new("ShaderNodeMix")
        mix.data_type = 'RGBA'
        mix.blend_type = 'MULTIPLY'
        mix.inputs["Factor"].default_value = 1.0
        mix.inputs["A"].default_value = (*color, 1.0)
        links.new(vcol.outputs["Color"], mix.inputs["B"])
        links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)

    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def bake_vertex_shading(mesh, mode="ao", z_min=0.0, z_max=3.0):
    """
    Bake procedural height AO, moss base tint, canopy sunlit top, or bark grain
    into a vertex color attribute exported natively as COLOR_0 in glTF 2.0!
    """
    attr = mesh.color_attributes.new(name="Col", type='BYTE_COLOR', domain='CORNER')
    verts = mesh.vertices
    span = max(0.01, z_max - z_min)
    for poly in mesh.polygons:
        for li in poly.loop_indices:
            v = verts[mesh.loops[li].vertex_index]
            co = v.co
            n = v.normal
            t = max(0.0, min(1.0, (co.z - z_min) / span))
            grain = math.sin(co.x * 7.5 + co.y * 6.3 + co.z * 5.1) * 0.06
            if mode == "stone_moss":
                # Darker mossy ground-contact AO at bottom, warm sunlit stone on top
                ao = 0.56 + 0.44 * (t ** 0.6) + max(0.0, n.z) * 0.14 + grain
                moss = max(0.0, 1.0 - t * 2.4) * 0.32 + max(0.0, n.z - 0.55) * 0.18
                r = max(0.2, min(1.0, ao * (1.0 - moss * 0.45)))
                g = max(0.2, min(1.0, ao * (1.0 + moss * 0.15)))
                b = max(0.2, min(1.0, ao * (1.0 - moss * 0.55)))
            elif mode == "canopy":
                # Rich deep shade beneath leaves, warm sunlit golden-green tips on top
                sun = 0.52 + 0.52 * (max(0.0, n.z * 0.5 + 0.5)) + t * 0.18 + grain
                r = max(0.25, min(1.0, sun * (0.94 + t * 0.18)))
                g = max(0.28, min(1.0, sun * 1.04))
                b = max(0.20, min(1.0, sun * 0.80))
            elif mode == "bark":
                # Vertical weathered bark grain + root AO
                v_grain = math.sin(math.atan2(co.y, co.x) * 14.0 + co.z * 2.2) * 0.10
                ao = 0.54 + 0.46 * (t ** 0.55) + v_grain
                r = max(0.2, min(1.0, ao))
                g = max(0.2, min(1.0, ao * 0.96))
                b = max(0.2, min(1.0, ao * 0.90))
            else:
                ao = 0.64 + 0.36 * (t ** 0.65) + max(0.0, n.z) * 0.10 + grain
                r = g = b = max(0.25, min(1.0, ao))
            attr.data[li].color = (r, g, b, 1.0)


def create_obj(bm_fn, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1),
               parent=None, smooth=True, vcol_mode=None, vcol_z=(0.0, 3.0)):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bm_fn(bm)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    if smooth:
        for p in mesh.polygons:
            p.use_smooth = True

    if vcol_mode:
        bake_vertex_shading(mesh, vcol_mode, vcol_z[0], vcol_z[1])

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def bind_part(bm_fn, name, mat, bone_name, arm_obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1),
              smooth=True, vcol_mode=None, vcol_z=(0.0, 2.0)):
    obj = create_obj(bm_fn, name, mat, loc=loc, rot=rot, scale=scale, smooth=smooth,
                     vcol_mode=vcol_mode, vcol_z=vcol_z)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')
    mod = obj.modifiers.new(name="Armature", type='ARMATURE')
    mod.object = arm_obj
    obj.parent = arm_obj
    return obj


# ═══════════════════════════════════════════════════════════
# PROCEDURAL BMESH SHAPES
# ═══════════════════════════════════════════════════════════

def bm_box(sx, sy, sz, bevel=0.02, segs=2):
    def fn(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
    return fn


def bm_lathe(profile, segs=16, oval_x=1.0, oval_y=1.0, cap_bot=True, cap_top=True, flute_amp=0.0, flute_freq=6):
    def fn(bm):
        rings = []
        for idx, (r, z) in enumerate(profile):
            ring = []
            fl = flute_amp if (0 < idx < len(profile) - 1) else 0.0
            for i in range(segs):
                a = (i / segs) * math.pi * 2
                rr = max(0.001, r * (1.0 + fl * math.cos(a * flute_freq)))
                ring.append(bm.verts.new((rr * math.cos(a) * oval_x, rr * math.sin(a) * oval_y, z)))
            rings.append(ring)
        for k in range(len(rings) - 1):
            r0, r1 = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((r0[i], r0[ni], r1[ni], r1[i]))
        if cap_bot and profile[0][0] > 0.002:
            bm.faces.new(list(reversed(rings[0])))
        if cap_top and profile[-1][0] > 0.002:
            bm.faces.new(rings[-1])
    return fn


def bm_sphere(rx, ry, rz, segs=14, rings=10):
    def fn(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    return fn


def bm_torus(major_r, minor_r, segs=24, minor_segs=8, axis='Z'):
    def fn(bm):
        rings = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(minor_segs):
                b = (j / minor_segs) * math.pi * 2
                r = major_r + minor_r * math.cos(b)
                w = minor_r * math.sin(b)
                if axis == 'Z':
                    ring.append(bm.verts.new((r * ca, r * sa, w)))
                else:
                    ring.append(bm.verts.new((r * ca, w, r * sa)))
            rings.append(ring)
        for i in range(segs):
            ni = (i + 1) % segs
            for j in range(minor_segs):
                nj = (j + 1) % minor_segs
                bm.faces.new((rings[i][j], rings[ni][j], rings[ni][nj], rings[i][nj]))
    return fn


def bm_crystal(r=0.18, h=0.58, sides=6):
    def fn(bm):
        top_r, bot_r = [], []
        for i in range(sides):
            a = (i / sides) * math.pi * 2
            top_r.append(bm.verts.new((r * math.cos(a), r * math.sin(a), h * 0.22)))
            bot_r.append(bm.verts.new((r * 0.85 * math.cos(a), r * 0.85 * math.sin(a), -h * 0.22)))
        vt = bm.verts.new((0, 0, h * 0.58))
        vb = bm.verts.new((0, 0, -h * 0.50))
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((bot_r[i], bot_r[ni], top_r[ni], top_r[i]))
            bm.faces.new((top_r[i], top_r[ni], vt))
            bm.faces.new((bot_r[ni], bot_r[i], vb))
    return fn


def bm_cloak(top_w, bot_w, length, curve_y=0.22, arch_depth=0.12, segs_z=7, segs_x=8):
    def fn(bm):
        grid_f, grid_b = [], []
        thick = 0.022
        for iz in range(segs_z + 1):
            tz = iz / segs_z
            z = -tz * length
            w = top_w * (1 - tz) + bot_w * tz
            y_base = curve_y * (tz ** 1.35)
            rf, rb = [], []
            for ix in range(segs_x + 1):
                tx = (ix / segs_x) * 2.0 - 1.0
                x = tx * w * 0.5
                wrap = -arch_depth * (1.0 - tx * tx) * (1.0 - tz * 0.4)
                fold = math.sin(tx * math.pi * 2.5) * 0.024 * tz
                y = y_base - wrap + fold
                rf.append(bm.verts.new((x, y - thick * 0.5, z)))
                rb.append(bm.verts.new((x, y + thick * 0.5, z)))
            grid_f.append(rf)
            grid_b.append(rb)
        for iz in range(segs_z):
            for ix in range(segs_x):
                bm.faces.new((grid_f[iz][ix], grid_f[iz][ix+1], grid_f[iz+1][ix+1], grid_f[iz+1][ix]))
                bm.faces.new((grid_b[iz][ix+1], grid_b[iz][ix], grid_b[iz+1][ix], grid_b[iz+1][ix+1]))
        for ix in range(segs_x):
            bm.faces.new((grid_f[0][ix+1], grid_f[0][ix], grid_b[0][ix], grid_b[0][ix+1]))
            bm.faces.new((grid_f[segs_z][ix], grid_f[segs_z][ix+1], grid_b[segs_z][ix+1], grid_b[segs_z][ix]))
        for iz in range(segs_z):
            bm.faces.new((grid_f[iz][0], grid_f[iz+1][0], grid_b[iz+1][0], grid_b[iz][0]))
            bm.faces.new((grid_f[iz+1][segs_x], grid_f[iz][segs_x], grid_b[iz][segs_x], grid_b[iz+1][segs_x]))
    return fn


def bm_glider_wing(span=2.3, chord=0.82):
    """Curved gull-wing cloth Sun Glider canopy centered on origin."""
    def fn(bm):
        sx, sy = 10, 4
        gf, gb = [], []
        for iy in range(sy + 1):
            ty = iy / sy
            y = (ty - 0.35) * chord
            rf, rb = [], []
            for ix in range(sx + 1):
                tx = (ix / sx) * 2.0 - 1.0  # -1..1
                x = tx * span * 0.5
                sweep = abs(tx) * 0.28
                arch = (1.0 - tx * tx) * 0.22 - abs(tx) * 0.08
                camber = math.sin(ty * math.pi) * 0.07
                z = arch + camber
                yy = y + sweep
                rf.append(bm.verts.new((x, yy, z + 0.012)))
                rb.append(bm.verts.new((x, yy, z - 0.012)))
            gf.append(rf)
            gb.append(rb)
        for iy in range(sy):
            for ix in range(sx):
                bm.faces.new((gf[iy][ix], gf[iy][ix+1], gf[iy+1][ix+1], gf[iy+1][ix]))
                bm.faces.new((gb[iy][ix+1], gb[iy][ix], gb[iy+1][ix], gb[iy+1][ix+1]))
    return fn


def bm_branch(points, radii, segs=7):
    def fn(bm):
        rings = []
        for idx, (pt, rad) in enumerate(zip(points, radii)):
            p = Vector(pt)
            tangent = (Vector(points[idx + 1]) - p).normalized() if idx < len(points) - 1 else (p - Vector(points[idx - 1])).normalized()
            ref = Vector((0, 1, 0)) if abs(tangent.y) < 0.9 else Vector((1, 0, 0))
            u = tangent.cross(ref).normalized()
            v = tangent.cross(u).normalized()
            ring = []
            for i in range(segs):
                a = (i / segs) * math.pi * 2
                ring.append(bm.verts.new(p + (u * math.cos(a) + v * math.sin(a)) * rad))
            rings.append(ring)
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((a[i], a[ni], b[ni], b[i]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return fn


def bm_displaced_blob(radius=1.0, subdiv=2, seed=1.0, sx=1.0, sy=1.0, sz=1.0, amp=0.18, flat_bot=False):
    def fn(bm):
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
        for v in bm.verts:
            x, y, z = v.co.x, v.co.y, v.co.z
            n = math.sin(x * 2.9 + seed) * math.cos(y * 2.5 - seed) + 0.5 * math.sin(z * 4.1 + x * 1.7)
            d = 1.0 + amp * n
            v.co.x *= d * sx
            v.co.y *= d * sy
            v.co.z *= d * sz
            if flat_bot and v.co.z < -radius * sz * 0.35:
                v.co.z = -radius * sz * 0.35
    return fn


def bm_arch_rib(span_half=2.2, rise=2.0, tx=0.52, ty=0.68, steps=12):
    def fn(bm):
        rings = []
        for s in range(steps + 1):
            a = math.pi * (s / steps)
            x = -math.cos(a) * span_half
            z = math.sin(a) * rise
            nx, nz = math.cos(a), -math.sin(a)
            hx, hy = tx * 0.5, ty * 0.5
            v0 = bm.verts.new((x - nx * hx, -hy, z - nz * hx))
            v1 = bm.verts.new((x + nx * hx, -hy, z + nz * hx))
            v2 = bm.verts.new((x + nx * hx,  hy, z + nz * hx))
            v3 = bm.verts.new((x - nx * hx,  hy, z - nz * hx))
            rings.append((v0, v1, v2, v3))
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(4):
                ni = (i + 1) % 4
                bm.faces.new((a[i], a[ni], b[ni], b[i]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return fn


def export_glb(filename, animate=False):
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_animations=animate,
        export_nla_strips=animate,
        export_yup=True,
        export_apply=False,
    )
    print(f"Exported {out_path}")


def set_pose_rot(arm, bname, rx=0, ry=0, rz=0):
    pb = arm.pose.bones.get(bname)
    if pb:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ')


def set_pose_loc(arm, bname, x=0, y=0, z=0):
    pb = arm.pose.bones.get(bname)
    if pb:
        pb.location = Vector((x, y, z))


def set_pose_scale(arm, bname, s):
    pb = arm.pose.bones.get(bname)
    if pb:
        pb.scale = Vector((s, s, s))


def reset_pose(arm):
    for pb in arm.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((0, 0, 0), 'XYZ')
        pb.location = Vector((0, 0, 0))
        pb.scale = Vector((1, 1, 1))
    # Glider is stowed by default except during Glide clip
    if "glider" in arm.pose.bones:
        arm.pose.bones["glider"].scale = Vector((0.001, 0.001, 0.001))


def key_all(arm, frame):
    for pb in arm.pose.bones:
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        pb.keyframe_insert(data_path="location", frame=frame)
        pb.keyframe_insert(data_path="scale", frame=frame)


# ═══════════════════════════════════════════════════════════
# 1. SOLAR WAYFARER (PLAYER WITH DEPLOYABLE SUN GLIDER)
# ═══════════════════════════════════════════════════════════

def build_wayfarer():
    clear_scene()
    arm_data = bpy.data.armatures.new("Wayfarer_Arm")
    arm = bpy.data.objects.new("Wayfarer_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones

    def bone(n, h, t, p=None, c=False):
        b = eb.new(n)
        b.head, b.tail = Vector(h), Vector(t)
        if p:
            b.parent = p
            b.use_connect = c
        return b

    root = bone("root", (0, 0, 0), (0, 0, 0.2))
    pelvis = bone("pelvis", (0, 0, 0.82), (0, 0, 0.96), root)
    spine = bone("spine", (0, 0, 0.96), (0, 0, 1.24), pelvis, True)
    chest = bone("chest", (0, 0, 1.24), (0, 0, 1.48), spine, True)
    head = bone("head", (0, 0, 1.48), (0, 0, 1.80), chest, True)
    cape = bone("cape", (0, 0.13, 1.44), (0, 0.28, 0.56), chest)
    glider = bone("glider", (0, 0.0, 2.08), (0, 0.0, 2.40), chest)
    sh_l = bone("shoulder_L", (0.14, 0, 1.41), (0.24, 0, 1.38), chest)
    ua_l = bone("upper_arm_L", (0.24, 0, 1.38), (0.27, 0, 1.11), sh_l, True)
    fa_l = bone("forearm_L", (0.27, 0, 1.11), (0.28, -0.05, 0.85), ua_l, True)
    sh_r = bone("shoulder_R", (-0.14, 0, 1.41), (-0.24, 0, 1.38), chest)
    ua_r = bone("upper_arm_R", (-0.24, 0, 1.38), (-0.27, 0, 1.11), sh_r, True)
    fa_r = bone("forearm_R", (-0.27, 0, 1.11), (-0.28, -0.05, 0.85), ua_r, True)
    th_l = bone("thigh_L", (0.11, 0, 0.82), (0.11, 0, 0.44), pelvis)
    sn_l = bone("shin_L", (0.11, 0, 0.44), (0.11, 0, 0.08), th_l, True)
    th_r = bone("thigh_R", (-0.11, 0, 0.82), (-0.11, 0, 0.44), pelvis)
    sn_r = bone("shin_R", (-0.11, 0, 0.44), (-0.11, 0, 0.08), th_r, True)
    bpy.ops.object.mode_set(mode='OBJECT')

    tunic = make_mat("IvoryTunic", hex_rgb(0xeae1d2), roughness=0.84, metallic=0.0, use_vcol=True)
    cape_mat = make_mat("SunCape", hex_rgb(0xc84a32), roughness=0.76, metallic=0.02, use_vcol=True)
    teal = make_mat("TealSash", hex_rgb(0x28666e), roughness=0.72, metallic=0.04)
    leather = make_mat("TravelLeather", hex_rgb(0x3a261c), roughness=0.66, metallic=0.06)
    brass = make_mat("PolishedBrass", hex_rgb(0xebc45c), roughness=0.20, metallic=0.95)
    skin = make_mat("Skin", hex_rgb(0xe4bc98), roughness=0.58)
    hair = make_mat("Hair", hex_rgb(0x2a1f1e), roughness=0.62)
    glow = make_mat("SunCrystal", hex_rgb(0xfff0a0), roughness=0.10, metallic=0.2, emission=hex_rgb(0xffc648), emission_strength=3.6)
    glider_cloth = make_mat("GliderSail", hex_rgb(0xf4c258), roughness=0.68, metallic=0.05, emission=hex_rgb(0xe09830), emission_strength=0.35)

    for side, sx in [("L", 0.11), ("R", -0.11)]:
        bind_part(bm_lathe([(0.056, -0.19), (0.072, 0.19)], 12), f"Thigh_{side}", teal, f"thigh_{side}", arm, loc=(sx, 0, 0.63))
        bind_part(bm_lathe([(0.056, -0.18), (0.066, 0.14), (0.074, 0.18)], 12), f"Boot_{side}", leather, f"shin_{side}", arm, loc=(sx, 0, 0.25))
        bind_part(bm_box(0.11, 0.20, 0.08, 0.02), f"Foot_{side}", leather, f"shin_{side}", arm, loc=(sx, -0.04, 0.04))

    bind_part(bm_lathe([(0.27, -0.24), (0.21, -0.02), (0.16, 0.14)], 16, oval_x=1.05, oval_y=0.92), "TunicSkirt", tunic, "pelvis", arm, loc=(0, 0, 0.78), vcol_mode="ao", vcol_z=(-0.25, 0.15))
    bind_part(bm_lathe([(0.172, -0.04), (0.178, 0.04)], 16, oval_x=1.05, oval_y=0.88), "Belt", leather, "pelvis", arm, loc=(0, 0, 0.93))
    bind_part(bm_box(0.08, 0.04, 0.07, 0.01), "Buckle", brass, "pelvis", arm, loc=(0, -0.15, 0.93))
    bind_part(bm_crystal(0.045, 0.12, 6), "HipLantern", glow, "pelvis", arm, loc=(0.18, -0.05, 0.87), smooth=False)

    bind_part(bm_lathe([(0.155, -0.14), (0.19, 0.15)], 16, oval_x=1.04, oval_y=0.84), "Torso", tunic, "spine", arm, loc=(0, 0, 1.10), vcol_mode="ao", vcol_z=(-0.15, 0.15))
    bind_part(bm_lathe([(0.19, -0.12), (0.21, 0.04), (0.15, 0.14)], 16, oval_x=1.06, oval_y=0.86), "Chest", teal, "chest", arm, loc=(0, 0, 1.36))
    bind_part(bm_torus(0.14, 0.05, 20, 10, axis='Z'), "TravelScarf", cape_mat, "chest", arm, loc=(0, 0, 1.48), vcol_mode="ao", vcol_z=(-0.05, 0.05))
    bind_part(bm_cloak(0.44, 0.68, 0.92, curve_y=0.22, arch_depth=0.14), "WayfarerCape", cape_mat, "cape", arm, loc=(0, 0.13, 1.46), vcol_mode="ao", vcol_z=(-0.95, 0.0))

    # Deployable Cloth Sun Glider bound to `glider` bone!
    bind_part(bm_glider_wing(2.45, 0.88), "SunGliderSail", glider_cloth, "glider", arm, loc=(0, 0.05, 2.15))
    bind_part(bm_box(2.35, 0.04, 0.04, 0.01), "GliderSpar", brass, "glider", arm, loc=(0, -0.02, 2.12))
    bind_part(bm_box(0.04, 0.85, 0.04, 0.01), "GliderSpine", brass, "glider", arm, loc=(0, 0.14, 2.14))
    bind_part(bm_box(0.42, 0.035, 0.035, 0.008), "GliderHandle", leather, "glider", arm, loc=(0, -0.05, 1.88))

    for side, sx in [("L", 0.24), ("R", -0.24)]:
        s = 1 if side == "L" else -1
        bind_part(bm_sphere(0.082, 0.078, 0.065, 12, 8), f"Pauldron_{side}", brass, f"shoulder_{side}", arm, loc=(sx, 0, 1.41))
        bind_part(bm_lathe([(0.048, -0.13), (0.058, 0.13)], 12), f"UArm_{side}", tunic, f"upper_arm_{side}", arm, loc=(sx + s * 0.025, 0, 1.24), vcol_mode="ao", vcol_z=(-0.13, 0.13))
        bind_part(bm_lathe([(0.040, -0.12), (0.050, 0.12)], 12), f"FArm_{side}", leather, f"forearm_{side}", arm, loc=(sx + s * 0.035, -0.025, 0.98))
        bind_part(bm_sphere(0.040, 0.042, 0.048, 10, 8), f"Hand_{side}", skin, f"forearm_{side}", arm, loc=(sx + s * 0.035, -0.045, 0.84))

    head_prof = [(0.032, -0.11), (0.074, -0.09), (0.10, -0.03), (0.108, 0.05), (0.082, 0.115), (0.01, 0.14)]
    bind_part(bm_lathe(head_prof, 16, oval_x=0.92, oval_y=1.02), "Head", skin, "head", arm, loc=(0, 0, 1.64))
    bind_part(bm_sphere(0.112, 0.118, 0.11, 14, 10), "Hair", hair, "head", arm, loc=(0, 0.015, 1.70))
    hat_prof = [(0.34, -0.02), (0.28, 0.03), (0.15, 0.12), (0.03, 0.22)]
    bind_part(bm_lathe(hat_prof, 20), "TravelerHat", cape_mat, "head", arm, loc=(0, 0.01, 1.76), rot=(math.radians(-6), 0, 0), vcol_mode="ao", vcol_z=(-0.02, 0.22))
    bind_part(bm_torus(0.155, 0.015, 20, 8, axis='Z'), "HatRing", brass, "head", arm, loc=(0, 0.01, 1.85), rot=(math.radians(-6), 0, 0))

    sr = (math.radians(78), 0, 0)
    bind_part(bm_lathe([(0.020, -0.68), (0.025, 0.72)], 10), "StaffPole", leather, "forearm_R", arm, loc=(-0.30, -0.25, 0.92), rot=sr)
    bind_part(bm_torus(0.13, 0.020, 20, 8, axis='Y'), "StaffSunRing", brass, "forearm_R", arm, loc=(-0.30, -1.06, 1.10), rot=sr)
    bind_part(bm_crystal(0.065, 0.16, 6), "StaffSunCore", glow, "forearm_R", arm, loc=(-0.30, -1.06, 1.10), rot=sr, smooth=False)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.animation_data_create()
    actions = []

    def new_act(name):
        a = bpy.data.actions.new(name=name)
        arm.animation_data.action = a
        reset_pose(arm)
        return a

    # Idle
    a = new_act("Idle")
    for f, p in [(1, 0.0), (13, 0.5), (25, 1.0), (37, 0.5), (49, 0.0)]:
        reset_pose(arm)
        set_pose_loc(arm, "pelvis", 0, 0, 0.02 * math.sin(p * math.pi))
        set_pose_rot(arm, "chest", rx=2.5 * p)
        set_pose_rot(arm, "upper_arm_R", rx=-18 + 4 * p, ry=-10)
        set_pose_rot(arm, "forearm_R", rx=-22)
        set_pose_rot(arm, "upper_arm_L", rx=4 * p, ry=8)
        set_pose_rot(arm, "cape", rx=8 + 10 * p)
        key_all(arm, f)
    actions.append((a, 1))

    # Run
    a = new_act("Run")
    for f, bob, tl, tr, sl, sr, al, ar, cp in [
        (1, 0.00, 38, -34, -26, 14, -32, 26, 26),
        (6, 0.06, 4, -8, 14, -38, 0, 0, 34),
        (11, 0.00, -34, 38, 14, -26, 26, -32, 26),
        (16, 0.06, -8, 4, -38, 14, 0, 0, 34),
        (21, 0.00, 38, -34, -26, 14, -32, 26, 26),
    ]:
        reset_pose(arm)
        set_pose_loc(arm, "pelvis", 0, 0, bob)
        set_pose_rot(arm, "chest", rx=14)
        set_pose_rot(arm, "thigh_L", rx=tl); set_pose_rot(arm, "thigh_R", rx=tr)
        set_pose_rot(arm, "shin_L", rx=sl); set_pose_rot(arm, "shin_R", rx=sr)
        set_pose_rot(arm, "upper_arm_L", rx=al, ry=10); set_pose_rot(arm, "upper_arm_R", rx=ar - 12, ry=-10)
        set_pose_rot(arm, "forearm_L", rx=-35); set_pose_rot(arm, "forearm_R", rx=-32)
        set_pose_rot(arm, "cape", rx=cp)
        key_all(arm, f)
    actions.append((a, 1))

    # Jump
    a = new_act("Jump")
    for f in (1, 12):
        reset_pose(arm)
        set_pose_loc(arm, "pelvis", 0, 0, 0.08)
        set_pose_rot(arm, "chest", rx=-6)
        set_pose_rot(arm, "thigh_L", rx=-28); set_pose_rot(arm, "shin_L", rx=42)
        set_pose_rot(arm, "thigh_R", rx=18)
        set_pose_rot(arm, "upper_arm_L", rx=-45, ry=28); set_pose_rot(arm, "upper_arm_R", rx=-55, ry=-24)
        set_pose_rot(arm, "cape", rx=48)
        key_all(arm, f)
    actions.append((a, 1))

    # Glide (Sun Glider deployed overhead!)
    a = new_act("Glide")
    for f, sway in [(1, -3), (13, 3), (25, -3)]:
        reset_pose(arm)
        set_pose_scale(arm, "glider", 1.0)
        set_pose_rot(arm, "glider", rx=-6, ry=sway)
        set_pose_rot(arm, "spine", rx=12)
        set_pose_rot(arm, "upper_arm_L", rx=-152, ry=16)
        set_pose_rot(arm, "upper_arm_R", rx=-152, ry=-16)
        set_pose_rot(arm, "forearm_L", rx=-18)
        set_pose_rot(arm, "forearm_R", rx=-18)
        set_pose_rot(arm, "thigh_L", rx=16); set_pose_rot(arm, "thigh_R", rx=24)
        set_pose_rot(arm, "shin_L", rx=-28); set_pose_rot(arm, "shin_R", rx=-22)
        set_pose_rot(arm, "cape", rx=62 + sway)
        key_all(arm, f)
    actions.append((a, 1))

    # Dash
    a = new_act("Dash")
    for f in (1, 12):
        reset_pose(arm)
        set_pose_rot(arm, "spine", rx=26); set_pose_rot(arm, "chest", rx=18)
        set_pose_rot(arm, "upper_arm_L", rx=45, ry=15); set_pose_rot(arm, "upper_arm_R", rx=38, ry=-15)
        set_pose_rot(arm, "cape", rx=65)
        key_all(arm, f)
    actions.append((a, 1))

    # Pulse
    a = new_act("Pulse")
    reset_pose(arm); key_all(arm, 1)
    reset_pose(arm)
    set_pose_loc(arm, "pelvis", 0, 0, 0.10)
    set_pose_rot(arm, "chest", rx=-14)
    set_pose_rot(arm, "upper_arm_R", rx=-138, ry=-18); set_pose_rot(arm, "upper_arm_L", rx=-110, ry=26)
    set_pose_rot(arm, "cape", rx=44)
    key_all(arm, 7)
    reset_pose(arm)
    set_pose_loc(arm, "pelvis", 0, -0.12, -0.06)
    set_pose_rot(arm, "chest", rx=22)
    set_pose_rot(arm, "upper_arm_R", rx=-42, ry=12); set_pose_rot(arm, "cape", rx=52)
    key_all(arm, 13)
    reset_pose(arm); key_all(arm, 20)
    actions.append((a, 1))

    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = None
    for act, s in actions:
        tr = arm.animation_data.nla_tracks.new(); tr.name = act.name
        tr.strips.new(act.name, s, act).name = act.name

    export_glb("wayfarer.glb", animate=True)


# ═══════════════════════════════════════════════════════════
# 2. ENEMIES & FINAL BOSS (SENTINEL, ARCHER, BRUTE, ECLIPSE COLOSSUS)
# ═══════════════════════════════════════════════════════════

def build_sentinel():
    clear_scene()
    arm_data = bpy.data.armatures.new("Sent_Arm")
    arm = bpy.data.objects.new("Sent_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    core = eb.new("core"); core.head = Vector((0, 0, 1.1)); core.tail = Vector((0, 0, 1.8))
    ring = eb.new("ring"); ring.head = Vector((0, 0, 1.25)); ring.tail = Vector((0, 0, 1.55)); ring.parent = core
    bpy.ops.object.mode_set(mode='OBJECT')

    obs = make_mat("ObsidianArmor", hex_rgb(0x181524), roughness=0.30, metallic=0.84)
    rust = make_mat("WeatheredIron", hex_rgb(0x2d2434), roughness=0.86, metallic=0.25)
    eye = make_mat("ShadowCore", hex_rgb(0xe85cff), roughness=0.1, emission=hex_rgb(0xc838ff), emission_strength=4.0)

    bind_part(bm_crystal(0.42, 1.25, 6), "BodyMonolith", obs, "core", arm, loc=(0, 0, 1.25), smooth=False)
    bind_part(bm_box(0.32, 0.14, 0.10, 0.02), "EyeVisor", eye, "core", arm, loc=(0, -0.34, 1.38))
    bind_part(bm_torus(0.68, 0.045, 24, 8, axis='Z'), "RuneRing", rust, "ring", arm, loc=(0, 0, 1.32))
    for i in range(4):
        ang = (i / 4) * math.pi * 2
        bind_part(bm_crystal(0.11, 0.44, 4), f"OrbitShard_{i}", obs, "ring", arm,
                  loc=(math.cos(ang) * 0.78, math.sin(ang) * 0.78, 1.32), rot=(0.25, 0.15, ang), smooth=False)
    bind_part(bm_crystal(0.14, 0.36, 6), "LowerTail", eye, "core", arm, loc=(0, 0, 0.52), smooth=False)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.animation_data_create()
    actions = []

    def mk(n):
        a = bpy.data.actions.new(name=n); arm.animation_data.action = a; reset_pose(arm); return a

    a = mk("Idle")
    for f, z, rz in [(1, 0.0, 0), (16, 0.18, 180), (31, 0.0, 360)]:
        reset_pose(arm); set_pose_loc(arm, "core", 0, 0, z); set_pose_rot(arm, "ring", rx=14, rz=rz); key_all(arm, f)
    actions.append((a, 1))

    a = mk("Attack")
    reset_pose(arm); key_all(arm, 1)
    reset_pose(arm); set_pose_loc(arm, "core", 0, 0.28, 0.2); set_pose_rot(arm, "core", rx=-22); key_all(arm, 7)
    reset_pose(arm); set_pose_loc(arm, "core", 0, -0.65, -0.1); set_pose_rot(arm, "core", rx=28); key_all(arm, 13)
    reset_pose(arm); key_all(arm, 20)
    actions.append((a, 1))

    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = None
    for act, s in actions:
        tr = arm.animation_data.nla_tracks.new(); tr.name = act.name; tr.strips.new(act.name, s, act).name = act.name
    export_glb("sentinel.glb", animate=True)


def build_archer():
    """Levitating Shadow Archer construct with crescent energy bow."""
    clear_scene()
    arm_data = bpy.data.armatures.new("Arch_Arm")
    arm = bpy.data.objects.new("Arch_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    body = eb.new("body"); body.head = Vector((0, 0, 1.4)); body.tail = Vector((0, 0, 2.1))
    bow = eb.new("bow"); bow.head = Vector((0, -0.5, 1.6)); bow.tail = Vector((0, -0.8, 1.6)); bow.parent = body
    bpy.ops.object.mode_set(mode='OBJECT')

    dark = make_mat("ArcherSlate", hex_rgb(0x1f1a32), roughness=0.35, metallic=0.80)
    gold = make_mat("ArcherTrim", hex_rgb(0xc89852), roughness=0.28, metallic=0.90)
    glow = make_mat("ArcherGlow", hex_rgb(0xff66d8), roughness=0.1, emission=hex_rgb(0xe040ff), emission_strength=4.2)

    bind_part(bm_lathe([(0.12, -0.55), (0.32, 0.0), (0.16, 0.55)], 8), "SpindleBody", dark, "body", arm, loc=(0, 0, 1.65), smooth=False)
    bind_part(bm_torus(0.42, 0.032, 20, 8, axis='Y'), "HaloCrest", gold, "body", arm, loc=(0, 0.14, 1.92))
    bind_part(bm_crystal(0.14, 0.34, 6), "FocusEye", glow, "body", arm, loc=(0, -0.26, 1.72), smooth=False)
    # Curved crescent bow floating in front
    bind_part(bm_arch_rib(0.75, 0.45, 0.10, 0.10, 10), "EnergyBow", gold, "bow", arm, loc=(0, -0.55, 1.65), rot=(math.radians(-90), 0, math.radians(90)))
    bind_part(bm_crystal(0.08, 0.48, 4), "ArrowCore", glow, "bow", arm, loc=(0, -0.78, 1.65), rot=(math.radians(90), 0, 0), smooth=False)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.animation_data_create()
    actions = []
    a = bpy.data.actions.new("Idle"); arm.animation_data.action = a
    for f, z in [(1, 0.0), (16, 0.22), (31, 0.0)]:
        reset_pose(arm); set_pose_loc(arm, "body", 0, 0, z); key_all(arm, f)
    actions.append((a, 1))
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = None
    for act, s in actions:
        tr = arm.animation_data.nla_tracks.new(); tr.name = act.name; tr.strips.new(act.name, s, act).name = act.name
    export_glb("archer.glb", animate=True)


def build_brute():
    """Heavy armored Gloom Brute requiring Charged Solar Pulse to shatter its iron shield armor."""
    clear_scene()
    arm_data = bpy.data.armatures.new("Brute_Arm")
    arm = bpy.data.objects.new("Brute_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    body = eb.new("body"); body.head = Vector((0, 0, 0.9)); body.tail = Vector((0, 0, 1.9))
    arm_l = eb.new("arm_L"); arm_l.head = Vector((0.65, 0, 1.6)); arm_l.tail = Vector((0.75, 0, 0.7)); arm_l.parent = body
    arm_r = eb.new("arm_R"); arm_r.head = Vector((-0.65, 0, 1.6)); arm_r.tail = Vector((-0.75, 0, 0.7)); arm_r.parent = body
    bpy.ops.object.mode_set(mode='OBJECT')

    iron = make_mat("BruteIron", hex_rgb(0x282634), roughness=0.52, metallic=0.82, use_vcol=True)
    rock = make_mat("BruteBasalt", hex_rgb(0x3a3644), roughness=0.88, metallic=0.1, use_vcol=True)
    ember = make_mat("BruteCore", hex_rgb(0xff6b42), roughness=0.15, emission=hex_rgb(0xff4c24), emission_strength=3.8)

    bind_part(bm_lathe([(0.48, -0.45), (0.68, 0.15), (0.52, 0.55)], 10), "TorsoShell", rock, "body", arm, loc=(0, 0, 1.32), smooth=False, vcol_mode="stone_moss", vcol_z=(-0.45, 0.55))
    bind_part(bm_box(0.85, 0.45, 0.65, 0.05), "ArmorPlate", iron, "body", arm, loc=(0, -0.25, 1.48), vcol_mode="ao", vcol_z=(-0.3, 0.3))
    bind_part(bm_box(0.36, 0.16, 0.14, 0.02), "VisorEye", ember, "body", arm, loc=(0, -0.49, 1.62))
    for sx, bn in [(0.72, "arm_L"), (-0.72, "arm_R")]:
        bind_part(bm_box(0.42, 0.48, 0.42, 0.04), f"Sh_{bn}", iron, bn, arm, loc=(sx, 0, 1.65), vcol_mode="ao")
        bind_part(bm_box(0.34, 0.36, 0.72, 0.04), f"Fist_{bn}", rock, bn, arm, loc=(sx * 1.08, -0.1, 0.95), vcol_mode="stone_moss")
    for sx in (-0.30, 0.30):
        bind_part(bm_lathe([(0.24, 0.0), (0.20, 0.82)], 8), f"Leg_{sx}", rock, "body", arm, loc=(sx, 0, 0.0), smooth=False, vcol_mode="stone_moss", vcol_z=(0, 0.8))

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.animation_data_create()
    actions = []
    a = bpy.data.actions.new("Idle"); arm.animation_data.action = a
    for f, z, ar in [(1, 0.0, 0), (16, 0.06, -12), (31, 0.0, 0)]:
        reset_pose(arm); set_pose_loc(arm, "body", 0, 0, z); set_pose_rot(arm, "arm_L", rx=ar); set_pose_rot(arm, "arm_R", rx=ar); key_all(arm, f)
    actions.append((a, 1))
    a = bpy.data.actions.new("Attack"); arm.animation_data.action = a
    reset_pose(arm); key_all(arm, 1)
    reset_pose(arm); set_pose_rot(arm, "arm_L", rx=-110); set_pose_rot(arm, "arm_R", rx=-110); key_all(arm, 8)
    reset_pose(arm); set_pose_rot(arm, "arm_L", rx=28); set_pose_rot(arm, "arm_R", rx=28); set_pose_loc(arm, "body", 0, -0.25, -0.15); key_all(arm, 14)
    reset_pose(arm); key_all(arm, 22)
    actions.append((a, 1))
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = None
    for act, s in actions:
        tr = arm.animation_data.nla_tracks.new(); tr.name = act.name; tr.strips.new(act.name, s, act).name = act.name
    export_glb("brute.glb", animate=True)


def build_colossus():
    """THE ECLIPSE COLOSSUS — Towering 4.5m Final Boss awakening at the Central Sanctuary!"""
    clear_scene()
    arm_data = bpy.data.armatures.new("Col_Arm")
    arm = bpy.data.objects.new("Col_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    core = eb.new("core"); core.head = Vector((0, 0, 2.2)); core.tail = Vector((0, 0, 3.6))
    halo = eb.new("halo"); halo.head = Vector((0, 0.35, 3.4)); halo.tail = Vector((0, 0.35, 4.2)); halo.parent = core
    arm_l = eb.new("arm_L"); arm_l.head = Vector((1.35, 0, 3.0)); arm_l.tail = Vector((1.65, -0.2, 1.4)); arm_l.parent = core
    arm_r = eb.new("arm_R"); arm_r.head = Vector((-1.35, 0, 3.0)); arm_r.tail = Vector((-1.65, -0.2, 1.4)); arm_r.parent = core
    bpy.ops.object.mode_set(mode='OBJECT')

    obs = make_mat("ColObsidian", hex_rgb(0x161322), roughness=0.28, metallic=0.86)
    stone = make_mat("ColStone", hex_rgb(0x2e2a3c), roughness=0.82, metallic=0.12, use_vcol=True)
    gold = make_mat("ColGold", hex_rgb(0xf2c85c), roughness=0.20, metallic=0.96)
    eclipse = make_mat("ColEclipse", hex_rgb(0xff52b8), roughness=0.10, emission=hex_rgb(0xd832ff), emission_strength=4.5)
    solar = make_mat("ColSolar", hex_rgb(0xffe488), roughness=0.10, emission=hex_rgb(0xffb838), emission_strength=4.0)

    # Lower hovering monolith skirt + armored chest + exposed Eclipse Eye core
    bind_part(bm_lathe([(0.32, -1.2), (0.85, -0.2), (1.05, 0.75), (0.72, 1.3)], 12), "MonolithBody", stone, "core", arm, loc=(0, 0, 2.3), smooth=False, vcol_mode="stone_moss", vcol_z=(-1.2, 1.3))
    bind_part(bm_torus(0.56, 0.08, 24, 10, axis='Y'), "CoreSocket", gold, "core", arm, loc=(0, -0.82, 2.85))
    bind_part(bm_crystal(0.36, 0.85, 8), "EclipseEye", eclipse, "core", arm, loc=(0, -0.86, 2.85), smooth=False)
    # Crowned Helm
    bind_part(bm_lathe([(0.48, 0.0), (0.56, 0.45), (0.34, 0.92), (0.06, 1.25)], 8), "CrownHelm", obs, "core", arm, loc=(0, 0, 3.55), smooth=False)
    bind_part(bm_box(0.58, 0.14, 0.14, 0.02), "HelmVisor", solar, "core", arm, loc=(0, -0.48, 3.92))
    # Triple Concentric Eclipse Astrolabe Halo
    bind_part(bm_torus(1.95, 0.075, 32, 10, axis='Y'), "HaloOuter", gold, "halo", arm, loc=(0, 0.45, 3.45))
    bind_part(bm_torus(1.42, 0.055, 28, 8, axis='Y'), "HaloMid", eclipse, "halo", arm, loc=(0, 0.45, 3.45))
    for i in range(8):
        a = (i / 8) * math.pi * 2
        bind_part(bm_crystal(0.11, 0.62, 4), f"Ray_{i}", gold, "halo", arm,
                  loc=(math.cos(a) * 2.25, 0.45, 3.45 + math.sin(a) * 2.25), rot=(0, math.pi / 2 - a, 0), smooth=False)
    # Massive Floating Runic Gauntlet Arms
    for sx, bn in [(1.55, "arm_L"), (-1.55, "arm_R")]:
        bind_part(bm_sphere(0.45, 0.42, 0.36, 12, 8), f"Pauldron_{bn}", gold, bn, arm, loc=(sx, 0, 3.15))
        bind_part(bm_box(0.42, 0.42, 0.95, 0.05), f"Upper_{bn}", obs, bn, arm, loc=(sx * 1.08, -0.08, 2.35))
        bind_part(bm_box(0.56, 0.62, 0.72, 0.06), f"Fist_{bn}", gold, bn, arm, loc=(sx * 1.12, -0.24, 1.45))
        bind_part(bm_crystal(0.16, 0.42, 6), f"Knuckle_{bn}", eclipse, bn, arm, loc=(sx * 1.12, -0.52, 1.45), smooth=False)

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.animation_data_create()
    actions = []

    def mk(n):
        a = bpy.data.actions.new(n); arm.animation_data.action = a; reset_pose(arm); return a

    a = mk("Idle")
    for f, z, ry in [(1, 0.0, 0), (20, 0.32, 180), (40, 0.0, 360)]:
        reset_pose(arm); set_pose_loc(arm, "core", 0, 0, z); set_pose_rot(arm, "halo", ry=ry); key_all(arm, f)
    actions.append((a, 1))

    a = mk("Slam")
    reset_pose(arm); key_all(arm, 1)
    reset_pose(arm); set_pose_loc(arm, "core", 0, 0, 0.65); set_pose_rot(arm, "arm_L", rx=-135); set_pose_rot(arm, "arm_R", rx=-135); key_all(arm, 10)
    reset_pose(arm); set_pose_loc(arm, "core", 0, -0.35, -0.55); set_pose_rot(arm, "arm_L", rx=32); set_pose_rot(arm, "arm_R", rx=32); key_all(arm, 16)
    reset_pose(arm); key_all(arm, 28)
    actions.append((a, 1))

    a = mk("Stagger")
    for f, rx in [(1, 0), (8, -26), (22, -22), (30, 0)]:
        reset_pose(arm); set_pose_loc(arm, "core", 0, 0.3, -0.65); set_pose_rot(arm, "core", rx=rx); key_all(arm, f)
    actions.append((a, 1))

    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = None
    for act, s in actions:
        tr = arm.animation_data.nla_tracks.new(); tr.name = act.name; tr.strips.new(act.name, s, act).name = act.name
    export_glb("colossus.glb", animate=True)


# ═══════════════════════════════════════════════════════════
# 3. LIVING FAUNA (SOARING VALLEY BIRD)
# ═══════════════════════════════════════════════════════════

def build_bird():
    clear_scene()
    arm_data = bpy.data.armatures.new("Bird_Arm")
    arm = bpy.data.objects.new("Bird_Rig", arm_data)
    bpy.context.collection.objects.link(arm)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    body = eb.new("body"); body.head = Vector((0, 0.2, 0)); body.tail = Vector((0, -0.25, 0))
    wl = eb.new("wing_L"); wl.head = Vector((0.08, 0, 0)); wl.tail = Vector((0.75, 0.08, 0)); wl.parent = body
    wr = eb.new("wing_R"); wr.head = Vector((-0.08, 0, 0)); wr.tail = Vector((-0.75, 0.08, 0)); wr.parent = body
    bpy.ops.object.mode_set(mode='OBJECT')

    plumage = make_mat("BirdWhite", hex_rgb(0xf4efe4), roughness=0.72)
    tips = make_mat("BirdGold", hex_rgb(0xc8643c), roughness=0.68)

    bind_part(bm_sphere(0.11, 0.28, 0.09, 10, 8), "Body", plumage, "body", arm, loc=(0, 0, 0))
    bind_part(bm_box(0.14, 0.22, 0.02, 0.004), "Tail", tips, "body", arm, loc=(0, 0.28, 0.02))
    bind_part(bm_box(0.68, 0.22, 0.022, 0.005), "WingL", plumage, "wing_L", arm, loc=(0.38, 0.02, 0))
    bind_part(bm_box(0.68, 0.22, 0.022, 0.005), "WingR", plumage, "wing_R", arm, loc=(-0.38, 0.02, 0))

    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode='POSE')
    arm.animation_data_create()
    a = bpy.data.actions.new("Flap"); arm.animation_data.action = a
    for f, ang in [(1, -24), (9, 32), (17, -24)]:
        reset_pose(arm)
        set_pose_rot(arm, "wing_L", ry=ang)
        set_pose_rot(arm, "wing_R", ry=-ang)
        key_all(arm, f)
    bpy.ops.object.mode_set(mode='OBJECT')
    arm.animation_data.action = None
    tr = arm.animation_data.nla_tracks.new(); tr.name = "Flap"; tr.strips.new("Flap", 1, a).name = "Flap"
    export_glb("bird.glb", animate=True)


# ═══════════════════════════════════════════════════════════
# 4. ENVIRONMENT & ARCHITECTURE PROPS (WITH BAKED VERTEX AO/MOSS/CANOPY!)
# ═══════════════════════════════════════════════════════════

def build_shrine():
    clear_scene()
    stone = make_mat("Limestone", hex_rgb(0xc6c0b0), roughness=0.88, metallic=0.02, use_vcol=True)
    bronze = make_mat("GildedBronze", hex_rgb(0xe6be5c), roughness=0.22, metallic=0.95)
    iron = make_mat("ForgedIron", hex_rgb(0x282a34), roughness=0.58, metallic=0.78)
    core = make_mat("ShrineCore", hex_rgb(0xffe696), roughness=0.12, emission=hex_rgb(0xffb840), emission_strength=3.6)

    create_obj(bm_lathe([(2.2, 0.0), (2.1, 0.24)], 8), "Step1", stone, smooth=False, vcol_mode="stone_moss", vcol_z=(0, 0.6))
    create_obj(bm_lathe([(1.75, 0.24), (1.65, 0.48)], 8), "Step2", stone, smooth=False, vcol_mode="stone_moss", vcol_z=(0.1, 0.8))
    for sx in (-1.35, 1.35):
        create_obj(bm_box(0.54, 0.54, 3.1, 0.04), f"Obelisk_{sx}", stone, loc=(sx, 0, 2.0), smooth=False, vcol_mode="stone_moss", vcol_z=(-1.5, 1.5))
        create_obj(bm_lathe([(0.38, 0.0), (0.04, 0.72)], 4), f"Cap_{sx}", bronze, loc=(sx, 0, 3.55), rot=(0, 0, math.pi / 4), smooth=False)
    create_obj(bm_arch_rib(1.35, 1.15, 0.36, 0.48, 12), "ShrineArch", stone, loc=(0, 0, 3.35), vcol_mode="stone_moss", vcol_z=(0, 1.2))
    create_obj(bm_torus(0.58, 0.048, 24, 8, axis='Y'), "SunHalo", bronze, loc=(0, 0, 4.75))
    create_obj(bm_lathe([(0.62, 0.48), (0.36, 0.95), (0.72, 1.35), (0.76, 1.52)], 12), "BrazierBowl", iron)
    create_obj(bm_crystal(0.28, 0.84, 6), "SunCrystal", core, loc=(0, 0, 2.35), smooth=False)
    export_glb("shrine.glb")


def build_sanctuary_spire():
    clear_scene()
    marble = make_mat("SanctuaryMarble", hex_rgb(0xdcd6c8), roughness=0.70, metallic=0.04, use_vcol=True)
    gold = make_mat("SanctuaryGold", hex_rgb(0xf0c85e), roughness=0.18, metallic=0.96)
    core = make_mat("BeaconCore", hex_rgb(0xfff2b2), roughness=0.10, emission=hex_rgb(0xffc648), emission_strength=4.2)

    create_obj(bm_lathe([(5.2, 0.0), (5.0, 0.45)], 16), "Terrace1", marble, smooth=False, vcol_mode="stone_moss", vcol_z=(0, 0.9))
    create_obj(bm_lathe([(4.3, 0.45), (4.1, 0.90)], 16), "Terrace2", marble, smooth=False, vcol_mode="stone_moss", vcol_z=(0.3, 1.2))
    for i in range(6):
        a = (i / 6) * math.pi * 2
        cx, cy = math.cos(a) * 3.35, math.sin(a) * 3.35
        create_obj(bm_lathe([(0.34, 0.9), (0.28, 5.2)], 12, flute_amp=0.06, flute_freq=8), f"Col_{i}", marble, loc=(cx, cy, 0), vcol_mode="stone_moss", vcol_z=(0.9, 5.2))
        create_obj(bm_torus(0.36, 0.06, 14, 6, axis='Z'), f"ColRing_{i}", gold, loc=(cx, cy, 5.15))
    create_obj(bm_torus(3.35, 0.24, 32, 10, axis='Z'), "Entablature", marble, loc=(0, 0, 5.35), vcol_mode="ao", vcol_z=(-0.25, 0.25))
    create_obj(bm_torus(2.3, 0.09, 32, 8, axis='Y'), "Astrolabe1", gold, loc=(0, 0, 6.8), rot=(0, 0, 0.4))
    create_obj(bm_torus(1.75, 0.07, 28, 8, axis='Y'), "Astrolabe2", gold, loc=(0, 0, 6.8), rot=(0.45, 0, -0.5))
    create_obj(bm_crystal(0.65, 2.2, 8), "GreatSunHeart", core, loc=(0, 0, 6.8), smooth=False)
    export_glb("sanctuary_spire.glb")


def build_oak_tree():
    clear_scene()
    bark = make_mat("OakBark", hex_rgb(0x5a422e), roughness=0.92, use_vcol=True)
    leaf1 = make_mat("LeafSun", hex_rgb(0x5aa048), roughness=0.74, use_vcol=True)
    leaf2 = make_mat("LeafMid", hex_rgb(0x42823c), roughness=0.78, use_vcol=True)
    leaf3 = make_mat("LeafGold", hex_rgb(0x8cb846), roughness=0.70, use_vcol=True)

    trunk_pts = [(0, 0, -0.1), (0.06, 0.04, 1.1), (-0.08, 0.06, 2.3), (0.04, -0.04, 3.4)]
    create_obj(bm_branch(trunk_pts, [0.46, 0.34, 0.26, 0.18], 8), "Trunk", bark, vcol_mode="bark", vcol_z=(0, 3.4))
    for i in range(4):
        a = i * (math.pi / 2) + 0.4
        rpts = [(math.cos(a) * 0.25, math.sin(a) * 0.25, 0.55), (math.cos(a) * 0.85, math.sin(a) * 0.85, -0.05)]
        create_obj(bm_branch(rpts, [0.18, 0.06], 6), f"Root_{i}", bark, vcol_mode="bark", vcol_z=(0, 0.6))

    limbs = [
        ([(0.0, 0.0, 2.5), (-1.1, 0.3, 3.6), (-1.7, 0.5, 4.2)], [0.18, 0.11, 0.05]),
        ([(0.0, 0.0, 2.7), (1.15, -0.35, 3.8), (1.8, -0.5, 4.4)], [0.17, 0.10, 0.05]),
        ([(0.0, 0.0, 3.0), (0.15, 1.1, 4.1)], [0.15, 0.08]),
        ([(0.0, 0.0, 2.9), (-0.25, -1.1, 3.9)], [0.15, 0.08]),
    ]
    for idx, (pts, rads) in enumerate(limbs):
        create_obj(bm_branch(pts, rads, 6), f"Limb_{idx}", bark, vcol_mode="bark", vcol_z=(2.4, 4.5))

    canopies = [
        (0.0, 0.0, 4.9, 1.75, leaf1, 1.1),
        (-1.45, 0.45, 4.45, 1.35, leaf3, 2.3),
        (1.5, -0.45, 4.55, 1.40, leaf1, 3.5),
        (0.2, 1.15, 4.35, 1.25, leaf2, 4.7),
        (-0.3, -1.15, 4.25, 1.28, leaf2, 5.9),
        (0.1, 0.1, 5.8, 1.18, leaf3, 7.1),
    ]
    for idx, (cx, cy, cz, r, m, seed) in enumerate(canopies):
        create_obj(bm_displaced_blob(r, 2, seed, 1.12, 1.08, 0.78, 0.16), f"Canopy_{idx}", m, loc=(cx, cy, cz),
                   vcol_mode="canopy", vcol_z=(-r, r))
    export_glb("oak_tree.glb")


def build_cypress_tree():
    clear_scene()
    bark = make_mat("CypBark", hex_rgb(0x523c2a), roughness=0.94, use_vcol=True)
    fol = make_mat("CypLeaf", hex_rgb(0x326e44), roughness=0.78, use_vcol=True)
    fol2 = make_mat("CypTip", hex_rgb(0x4c9054), roughness=0.74, use_vcol=True)
    create_obj(bm_lathe([(0.24, -0.1), (0.14, 1.6), (0.04, 5.4)], 8), "Trunk", bark, smooth=False, vcol_mode="bark", vcol_z=(0, 5.4))
    for i, (z, r, h) in enumerate([(1.7, 1.15, 1.4), (2.7, 0.96, 1.3), (3.65, 0.76, 1.2), (4.5, 0.54, 1.1), (5.25, 0.34, 1.0)]):
        prof = [(r, -h * 0.48), (r * 0.78, -h * 0.15), (0.03, h * 0.55)]
        create_obj(bm_lathe(prof, 10, flute_amp=0.14, flute_freq=5), f"Tier_{i}", fol if i < 3 else fol2,
                   loc=(0, 0, z), rot=(0, 0, i * 0.6), smooth=False, vcol_mode="canopy", vcol_z=(-h * 0.5, h * 0.55))
    export_glb("cypress_tree.glb")


def build_ruin_arch():
    clear_scene()
    stone = make_mat("RuinStone", hex_rgb(0xb2aea0), roughness=0.88, use_vcol=True)
    bronze = make_mat("RuinBronze", hex_rgb(0xd8b256), roughness=0.26, metallic=0.90)
    for sx in (-2.2, 2.2):
        create_obj(bm_box(1.15, 1.15, 0.42, 0.04), f"Plinth_{sx}", stone, loc=(sx, 0, 0.21), smooth=False, vcol_mode="stone_moss", vcol_z=(-0.2, 0.3))
        create_obj(bm_box(0.84, 0.88, 3.3, 0.04), f"Pier_{sx}", stone, loc=(sx, 0, 2.0), smooth=False, vcol_mode="stone_moss", vcol_z=(-1.65, 1.65))
        create_obj(bm_box(1.05, 1.08, 0.32, 0.03), f"Cap_{sx}", stone, loc=(sx, 0, 3.75), smooth=False, vcol_mode="stone_moss", vcol_z=(-0.15, 0.2))
    create_obj(bm_arch_rib(2.2, 2.0, 0.62, 0.78, 14), "ArchSpan", stone, loc=(0, 0, 3.85), vcol_mode="stone_moss", vcol_z=(0, 2.0))
    create_obj(bm_box(0.62, 0.96, 0.72, 0.04), "Keystone", bronze, loc=(0, 0, 5.85), smooth=False)
    export_glb("ruin_arch.glb")


def build_boulder():
    clear_scene()
    rock = make_mat("Granite", hex_rgb(0x888a8c), roughness=0.90, use_vcol=True)
    create_obj(bm_displaced_blob(1.15, 2, 1.4, 1.2, 0.95, 0.76, 0.20, flat_bot=True), "RockA", rock, loc=(0, 0.52, 0), smooth=False, vcol_mode="stone_moss", vcol_z=(-0.4, 0.9))
    create_obj(bm_displaced_blob(0.72, 2, 4.1, 1.1, 0.9, 0.72, 0.20, flat_bot=True), "RockB", rock, loc=(0.92, 0.32, 0.35), smooth=False, vcol_mode="stone_moss", vcol_z=(-0.3, 0.6))
    export_glb("boulder.glb")


def build_lantern_stone():
    clear_scene()
    stone = make_mat("LanternStone", hex_rgb(0xa29f94), roughness=0.88, use_vcol=True)
    iron = make_mat("LanternIron", hex_rgb(0x282a30), roughness=0.45, metallic=0.85)
    glow = make_mat("LanternGlow", hex_rgb(0xffe49a), roughness=0.14, emission=hex_rgb(0xffaa38), emission_strength=3.6)
    create_obj(bm_lathe([(0.44, 0.0), (0.36, 0.22), (0.18, 0.45), (0.16, 1.35), (0.36, 1.55)], 8), "Pedestal", stone, smooth=False, vcol_mode="stone_moss", vcol_z=(0, 1.6))
    create_obj(bm_lathe([(0.22, 1.55), (0.24, 1.98)], 6), "FlameCore", glow, smooth=False)
    create_obj(bm_lathe([(0.48, 1.98), (0.32, 2.18), (0.06, 2.42)], 6), "RoofCap", stone, smooth=False, vcol_mode="stone_moss", vcol_z=(1.9, 2.4))
    create_obj(bm_torus(0.24, 0.024, 12, 6, axis='Z'), "CageRing", iron, loc=(0, 0, 1.76))
    export_glb("lantern_stone.glb")


def build_sun_shard():
    clear_scene()
    gold = make_mat("ShardBrass", hex_rgb(0xf4cf68), roughness=0.18, metallic=0.94, emission=hex_rgb(0xd8a840), emission_strength=0.4)
    core = make_mat("ShardCore", hex_rgb(0xfff4b4), roughness=0.1, emission=hex_rgb(0xffc844), emission_strength=3.8)
    shard = create_obj(bm_crystal(0.28, 0.92, 6), "ShardBody", core, loc=(0, 0, 1.25), smooth=False)
    create_obj(bm_torus(0.54, 0.028, 24, 8, axis='Y'), "RingA", gold, loc=(0, 0, 0), parent=shard)
    create_obj(bm_torus(0.42, 0.022, 22, 8, axis='Z'), "RingB", gold, loc=(0, 0, 0), rot=(0.6, 0.4, 0), parent=shard)
    shard.animation_data_create()
    act = bpy.data.actions.new("ShardSpin"); shard.animation_data.action = act
    for f, z, rz in [(1, 1.18, 0), (30, 1.46, 180), (60, 1.18, 360)]:
        shard.location = Vector((0, 0, z)); shard.rotation_euler = Euler((0, 0, math.radians(rz)), 'XYZ')
        shard.keyframe_insert(data_path="location", frame=f); shard.keyframe_insert(data_path="rotation_euler", frame=f)
    tr = shard.animation_data.nla_tracks.new(); tr.name = "Idle"; tr.strips.new("Idle", 1, act).name = "Idle"
    shard.animation_data.action = None
    export_glb("sun_shard.glb", animate=True)


def build_bridge():
    clear_scene()
    wood = make_mat("BridgeWood", hex_rgb(0x78563a), roughness=0.84, use_vcol=True)
    post = make_mat("BridgePost", hex_rgb(0x523a26), roughness=0.88, use_vcol=True)
    rope = make_mat("BridgeRope", hex_rgb(0xc2aa7c), roughness=0.92)
    n, span = 14, 7.4
    for i in range(n):
        t = (i / (n - 1)) - 0.5
        z = t * span
        y = (1.0 - (t * 2) ** 2) * 0.52
        create_obj(bm_box(2.35, 0.44, 0.11, 0.015), f"Plank_{i}", wood, loc=(0, z, y), rot=(-t * 0.36, 0, 0), vcol_mode="bark", vcol_z=(-0.1, 0.1))
    for sx in (-1.12, 1.12):
        pts = []
        for k in range(5):
            t = (k / 4) - 0.5
            z = t * span
            y = (1.0 - (t * 2) ** 2) * 0.52
            create_obj(bm_box(0.14, 0.14, 1.05, 0.015), f"Post_{sx}_{k}", post, loc=(sx, z, y + 0.48), vcol_mode="bark", vcol_z=(-0.5, 0.5))
            pts.append((sx, z, y + 0.92))
        create_obj(bm_branch(pts, [0.036] * 5, 6), f"Rail_{sx}", rope)
    export_glb("bridge.glb")


if __name__ == "__main__":
    build_wayfarer()
    build_sentinel()
    build_archer()
    build_brute()
    build_colossus()
    build_bird()
    build_shrine()
    build_sanctuary_spire()
    build_oak_tree()
    build_cypress_tree()
    build_ruin_arch()
    build_boulder()
    build_lantern_stone()
    build_sun_shard()
    build_bridge()
    print("ALL_15_SUNLIT_WILDS_ASSETS_DONE")

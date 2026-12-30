"""
Generate high-craft stylized, rigged, and animated .glb character models for
Echoes of the Last Dawn (L'Ultimo Rintocco) using Blender 5.3+.

Usage:
  blender --background --python generate_characters.py
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler, Matrix

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models", "characters"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    # Convert sRGB hex to linear RGB for Blender Principled BSDF
    def srgb_to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    r = ((h >> 16) & 0xFF) / 255.0
    g = ((h >> 8) & 0xFF) / 255.0
    b = (h & 0xFF) / 255.0
    return (srgb_to_lin(r), srgb_to_lin(g), srgb_to_lin(b))


def make_mat(name, color, roughness=0.68, metallic=0.05, emission=None, emission_strength=0.0, coat=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Coat Weight" in bsdf.inputs and coat > 0:
        bsdf.inputs["Coat Weight"].default_value = coat
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_part(bm_fn, name, mat, bone_name, arm_obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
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

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    if mat:
        obj.data.materials.append(mat)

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
# PROCEDURAL SCULPTED BMESH PRIMITIVES
# ═══════════════════════════════════════════════════════════

def bm_box(sx, sy, sz, bevel=0.018, segs=2):
    def fn(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=segs, affect='EDGES', clamp_overlap=True)
    return fn


def bm_lathe(profile, segs=16, oval_x=1.0, oval_y=1.0, cap_bot=True, cap_top=True, scallop_amp=0.0, scallop_freq=6):
    """
    Revolve a list of (radius, z) points around the Z axis.
    Supports elliptical cross-section and decorative fluted/scalloped modulation.
    """
    def fn(bm):
        rings = []
        for idx, (r, z) in enumerate(profile):
            ring = []
            # apply scallop mostly at lower/flared rings
            sc_factor = scallop_amp if idx <= 1 else 0.0
            for i in range(segs):
                a = (i / segs) * math.pi * 2
                rr = max(0.0008, r * (1.0 + sc_factor * math.cos(a * scallop_freq)))
                v = bm.verts.new((rr * math.cos(a) * oval_x, rr * math.sin(a) * oval_y, z))
                ring.append(v)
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


def bm_sculpted_head():
    """Stylized anatomical head with jawline, cheek taper, brow, and rounded cranium."""
    profile = [
        (0.032, -0.115),  # chin tip
        (0.072, -0.095),  # lower jaw
        (0.098, -0.045),  # cheeks
        (0.106,  0.015),  # brow/temple
        (0.108,  0.068),  # upper cranium
        (0.092,  0.112),  # crown curve
        (0.052,  0.138),  # top
        (0.008,  0.148),
    ]
    return bm_lathe(profile, segs=16, oval_x=0.92, oval_y=1.04)


def bm_ribbon(width, thickness, length, curve_y=0.14, taper_tip=0.45, segs=8):
    """Curved flowing cloth ribbon / scarf tail / cape panel along -Z."""
    def fn(bm):
        rings = []
        for s in range(segs + 1):
            t = s / segs
            z = -t * length
            y = curve_y * (t ** 1.4) + math.sin(t * math.pi * 1.3) * 0.025
            w = (width * 0.5) * (1.0 - (1.0 - taper_tip) * (t ** 1.2))
            th = thickness * 0.5
            v0 = bm.verts.new((-w, y - th, z))
            v1 = bm.verts.new(( w, y - th, z))
            v2 = bm.verts.new(( w, y + th, z))
            v3 = bm.verts.new((-w, y + th, z))
            rings.append((v0, v1, v2, v3))
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(4):
                ni = (i + 1) % 4
                bm.faces.new((a[i], a[ni], b[ni], b[i]))
        bm.faces.new(list(reversed(rings[0])))
        bm.faces.new(rings[-1])
    return fn


def bm_cloak(top_w, bot_w, length, curve_y=0.22, arch_depth=0.12, segs_z=7, segs_x=8):
    """Curved draped gothic cloak with natural folds and arch around shoulders."""
    def fn(bm):
        grid_f = []
        grid_b = []
        thick = 0.022
        for iz in range(segs_z + 1):
            tz = iz / segs_z
            z = -tz * length
            w = top_w * (1 - tz) + bot_w * tz
            y_base = curve_y * (tz ** 1.35)
            row_f, row_b = [], []
            for ix in range(segs_x + 1):
                tx = (ix / segs_x) * 2.0 - 1.0  # -1..1
                x = tx * w * 0.5
                # wrap slightly around back + drapery folds
                wrap = -arch_depth * (1.0 - tx * tx) * (1.0 - tz * 0.4)
                fold = math.sin(tx * math.pi * 2.5) * 0.022 * tz
                y = y_base - wrap + fold
                row_f.append(bm.verts.new((x, y - thick * 0.5, z)))
                row_b.append(bm.verts.new((x, y + thick * 0.5, z)))
            grid_f.append(row_f)
            grid_b.append(row_b)

        for iz in range(segs_z):
            for ix in range(segs_x):
                bm.faces.new((grid_f[iz][ix], grid_f[iz][ix+1], grid_f[iz+1][ix+1], grid_f[iz+1][ix]))
                bm.faces.new((grid_b[iz][ix+1], grid_b[iz][ix], grid_b[iz+1][ix], grid_b[iz+1][ix+1]))
        # Stitch edges
        for ix in range(segs_x):
            bm.faces.new((grid_f[0][ix+1], grid_f[0][ix], grid_b[0][ix], grid_b[0][ix+1]))
            bm.faces.new((grid_f[segs_z][ix], grid_f[segs_z][ix+1], grid_b[segs_z][ix+1], grid_b[segs_z][ix]))
        for iz in range(segs_z):
            bm.faces.new((grid_f[iz][0], grid_f[iz+1][0], grid_b[iz+1][0], grid_b[iz][0]))
            bm.faces.new((grid_f[iz+1][segs_x], grid_f[iz][segs_x], grid_b[iz][segs_x], grid_b[iz+1][segs_x]))
    return fn


def bm_blade(length=0.86, base_w=0.048, tip_w=0.004, thick=0.016):
    """Diamond cross-section tapered sword blade pointing along +Z."""
    def fn(bm):
        sections = [
            (0.0,           base_w,        thick),
            (length * 0.15, base_w * 0.96, thick * 0.95),
            (length * 0.72, base_w * 0.72, thick * 0.78),
            (length * 0.90, base_w * 0.35, thick * 0.45),
        ]
        rings = []
        for z, w, th in sections:
            v_l = bm.verts.new((-w, 0, z))
            v_f = bm.verts.new((0, -th, z))
            v_r = bm.verts.new(( w, 0, z))
            v_b = bm.verts.new((0,  th, z))
            rings.append((v_l, v_f, v_r, v_b))
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(4):
                ni = (i + 1) % 4
                bm.faces.new((a[i], a[ni], b[ni], b[i]))
        tip = bm.verts.new((0, 0, length))
        last = rings[-1]
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((last[i], last[ni], tip))
        bm.faces.new(list(reversed(rings[0])))
    return fn


def bm_kite_shield(width=0.46, height=0.72, depth=0.055):
    """Curved gothic kite shield facing +X (mounted on left forearm)."""
    def fn(bm):
        # Outline in (y, z) plane, curved slightly along +X
        outline = [
            (0.0,          height * 0.50),
            (width * 0.44, height * 0.44),
            (width * 0.50, height * 0.14),
            (width * 0.36, -height * 0.22),
            (width * 0.16, -height * 0.42),
            (0.0,         -height * 0.55),
            (-width * 0.16,-height * 0.42),
            (-width * 0.36,-height * 0.22),
            (-width * 0.50, height * 0.14),
            (-width * 0.44, height * 0.44),
        ]
        front_ring = []
        back_ring = []
        for y, z in outline:
            curve_x = -0.05 * ((y / (width * 0.5)) ** 2)
            front_ring.append(bm.verts.new((depth * 0.5 + curve_x, y, z)))
            back_ring.append(bm.verts.new((-depth * 0.5 + curve_x, y, z)))
        cf = bm.verts.new((depth * 0.85, 0, 0.04))
        cb = bm.verts.new((-depth * 0.45, 0, 0.04))
        n = len(outline)
        for i in range(n):
            ni = (i + 1) % n
            bm.faces.new((front_ring[i], front_ring[ni], cf))
            bm.faces.new((back_ring[ni], back_ring[i], cb))
            bm.faces.new((front_ring[i], back_ring[i], back_ring[ni], front_ring[ni]))
    return fn


def bm_sphere(rx, ry, rz, segs=14, rings=10):
    def fn(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    return fn


def bm_torus(major_r, minor_r, segs=28, minor_segs=10, axis='Y'):
    def fn(bm):
        verts_ring = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(minor_segs):
                b = (j / minor_segs) * math.pi * 2
                r = major_r + minor_r * math.cos(b)
                w = minor_r * math.sin(b)
                if axis == 'Y':
                    v = bm.verts.new((r * ca, w, r * sa))
                else:
                    v = bm.verts.new((r * ca, r * sa, w))
                ring.append(v)
            verts_ring.append(ring)
        for i in range(segs):
            ni = (i + 1) % segs
            for j in range(minor_segs):
                nj = (j + 1) % minor_segs
                bm.faces.new((
                    verts_ring[i][j], verts_ring[ni][j],
                    verts_ring[ni][nj], verts_ring[i][nj]
                ))
    return fn


def bm_horn(length=0.34, r_base=0.052, curve=0.14, segs=8, steps=7):
    """Curved gothic horn tapering to a point along +Z with +X curve."""
    def fn(bm):
        rings = []
        for s in range(steps):
            t = s / steps
            r = r_base * ((1.0 - t) ** 1.15)
            cx = curve * (t ** 1.7)
            cy = 0.04 * math.sin(t * math.pi)
            cz = t * length
            ring = []
            for i in range(segs):
                a = (i / segs) * math.pi * 2
                ring.append(bm.verts.new((cx + r * math.cos(a), cy + r * math.sin(a), cz)))
            rings.append(ring)
        tip = bm.verts.new((curve, 0.0, length))
        for k in range(len(rings) - 1):
            a, b = rings[k], rings[k + 1]
            for i in range(segs):
                ni = (i + 1) % segs
                bm.faces.new((a[i], a[ni], b[ni], b[i]))
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[-1][i], rings[-1][ni], tip))
        bm.faces.new(list(reversed(rings[0])))
    return fn


def bm_crystal(r=0.08, h=0.26, sides=6):
    """Faceted double-terminated memory crystal."""
    def fn(bm):
        mid_top = []
        mid_bot = []
        for i in range(sides):
            a = (i / sides) * math.pi * 2
            mid_top.append(bm.verts.new((r * math.cos(a), r * math.sin(a), h * 0.25)))
            mid_bot.append(bm.verts.new((r * 0.85 * math.cos(a), r * 0.85 * math.sin(a), -h * 0.22)))
        vt = bm.verts.new((0, 0, h * 0.58))
        vb = bm.verts.new((0, 0, -h * 0.48))
        for i in range(sides):
            ni = (i + 1) % sides
            bm.faces.new((mid_bot[i], mid_bot[ni], mid_top[ni], mid_top[i]))
            bm.faces.new((mid_top[i], mid_top[ni], vt))
            bm.faces.new((mid_bot[ni], mid_bot[i], vb))
    return fn


# ═══════════════════════════════════════════════════════════
# ARMATURE & ANIMATIONS
# ═══════════════════════════════════════════════════════════

def create_armature(name="Rig", scale=1.0):
    arm_data = bpy.data.armatures.new(name + "_Armature")
    arm_obj = bpy.data.objects.new(name, arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='EDIT')

    eb = arm_data.edit_bones

    def add_bone(bname, head, tail, parent=None, connected=False):
        b = eb.new(bname)
        b.head = Vector(head) * scale
        b.tail = Vector(tail) * scale
        if parent:
            b.parent = parent
            b.use_connect = connected
        return b

    root = add_bone("root", (0, 0, 0), (0, 0, 0.2))
    pelvis = add_bone("pelvis", (0, 0, 0.84), (0, 0, 0.98), root)
    spine = add_bone("spine", (0, 0, 0.98), (0, 0, 1.25), pelvis, True)
    chest = add_bone("chest", (0, 0, 1.25), (0, 0, 1.50), spine, True)
    head = add_bone("head", (0, 0, 1.50), (0, 0, 1.84), chest, True)

    cape = add_bone("cape", (0, 0.13, 1.45), (0, 0.28, 0.55), chest)

    sh_l = add_bone("shoulder_L", (0.14, 0, 1.43), (0.24, 0, 1.40), chest)
    ua_l = add_bone("upper_arm_L", (0.24, 0, 1.40), (0.28, 0, 1.12), sh_l, True)
    fa_l = add_bone("forearm_L", (0.28, 0, 1.12), (0.29, -0.05, 0.85), ua_l, True)

    sh_r = add_bone("shoulder_R", (-0.14, 0, 1.43), (-0.24, 0, 1.40), chest)
    ua_r = add_bone("upper_arm_R", (-0.24, 0, 1.40), (-0.28, 0, 1.12), sh_r, True)
    fa_r = add_bone("forearm_R", (-0.28, 0, 1.12), (-0.29, -0.05, 0.85), ua_r, True)

    th_l = add_bone("thigh_L", (0.11, 0, 0.84), (0.11, 0, 0.44), pelvis)
    sn_l = add_bone("shin_L", (0.11, 0, 0.44), (0.11, 0, 0.08), th_l, True)

    th_r = add_bone("thigh_R", (-0.11, 0, 0.84), (-0.11, 0, 0.44), pelvis)
    sn_r = add_bone("shin_R", (-0.11, 0, 0.44), (-0.11, 0, 0.08), th_r, True)

    bpy.ops.object.mode_set(mode='OBJECT')
    return arm_obj


def set_pose_rot(arm_obj, bone_name, rx=0.0, ry=0.0, rz=0.0):
    pb = arm_obj.pose.bones.get(bone_name)
    if pb:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((math.radians(rx), math.radians(ry), math.radians(rz)), 'XYZ')


def set_pose_loc(arm_obj, bone_name, x=0.0, y=0.0, z=0.0):
    pb = arm_obj.pose.bones.get(bone_name)
    if pb:
        pb.location = Vector((x, y, z))


def reset_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = 'XYZ'
        pb.rotation_euler = Euler((0, 0, 0), 'XYZ')
        pb.location = Vector((0, 0, 0))


def key_all(arm_obj, frame):
    for pb in arm_obj.pose.bones:
        pb.keyframe_insert(data_path="rotation_euler", frame=frame)
        pb.keyframe_insert(data_path="location", frame=frame)


def build_animations(arm_obj, is_floating=False, weapon=None):
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode='POSE')

    if not arm_obj.animation_data:
        arm_obj.animation_data_create()

    actions = []

    def new_action(name):
        act = bpy.data.actions.new(name=name)
        arm_obj.animation_data.action = act
        reset_pose(arm_obj)
        return act

    # 1. Idle (1..49, smooth breathing + poise)
    act = new_action("Idle")
    for f, p in [(1, 0.0), (13, 0.5), (25, 1.0), (37, 0.5), (49, 0.0)]:
        reset_pose(arm_obj)
        bob = (0.06 if is_floating else 0.018) * math.sin(p * math.pi)
        sway = math.sin(p * math.pi * 2)
        set_pose_loc(arm_obj, "pelvis", 0, 0, bob)
        set_pose_rot(arm_obj, "spine", rx=2.0 * p, rz=1.5 * sway)
        set_pose_rot(arm_obj, "chest", rx=3.0 * p, ry=2.0 * (p - 0.5))
        set_pose_rot(arm_obj, "head", rx=-2.5 * p, rz=-1.5 * sway)
        if weapon == "sword":
            set_pose_rot(arm_obj, "upper_arm_R", rx=-18 + 4 * p, ry=-12)
            set_pose_rot(arm_obj, "forearm_R", rx=-22 - 4 * p)
            set_pose_rot(arm_obj, "upper_arm_L", rx=6 * p, ry=10)
            set_pose_rot(arm_obj, "forearm_L", rx=-16)
        elif weapon == "shield":
            set_pose_rot(arm_obj, "upper_arm_L", rx=-22 + 3 * p, ry=14)
            set_pose_rot(arm_obj, "forearm_L", rx=-32)
            set_pose_rot(arm_obj, "upper_arm_R", rx=5 * p, ry=-8)
            set_pose_rot(arm_obj, "forearm_R", rx=-15)
        elif weapon == "lute":
            set_pose_rot(arm_obj, "upper_arm_L", rx=-28, ry=16)
            set_pose_rot(arm_obj, "forearm_L", rx=-42)
            set_pose_rot(arm_obj, "upper_arm_R", rx=-24 + 4 * p, ry=-18)
            set_pose_rot(arm_obj, "forearm_R", rx=-48 + 8 * p)
        else:
            set_pose_rot(arm_obj, "upper_arm_L", rx=5 * p, ry=7)
            set_pose_rot(arm_obj, "upper_arm_R", rx=5 * p, ry=-7)
            set_pose_rot(arm_obj, "forearm_L", rx=-12 - 4 * p)
            set_pose_rot(arm_obj, "forearm_R", rx=-12 - 4 * p)
        set_pose_rot(arm_obj, "cape", rx=8 + 9 * p, ry=3 * sway)
        key_all(arm_obj, f)
    actions.append((act, 1, 49))

    # 2. Walk (1..25)
    act = new_action("Walk")
    walk_frames = [
        (1,  0,   0.00,  30, -26, -24,  10, -22,  22),
        (7,  1,   0.035,  2,  -6,  12, -28,   0,   0),
        (13, 0,   0.00, -26,  30,  10, -24,  22, -22),
        (19, -1,  0.035, -6,   2, -28,  12,   0,   0),
        (25, 0,   0.00,  30, -26, -24,  10, -22,  22),
    ]
    for f, twist, bob, tl, tr, sl, sr, al, ar in walk_frames:
        reset_pose(arm_obj)
        set_pose_loc(arm_obj, "pelvis", 0, 0, bob)
        set_pose_rot(arm_obj, "pelvis", rz=twist * 6)
        set_pose_rot(arm_obj, "chest", rx=7, rz=-twist * 7)
        if not is_floating:
            set_pose_rot(arm_obj, "thigh_L", rx=tl)
            set_pose_rot(arm_obj, "thigh_R", rx=tr)
            set_pose_rot(arm_obj, "shin_L", rx=sl)
            set_pose_rot(arm_obj, "shin_R", rx=sr)
        set_pose_rot(arm_obj, "upper_arm_L", rx=al, ry=8)
        set_pose_rot(arm_obj, "upper_arm_R", rx=ar, ry=-8)
        set_pose_rot(arm_obj, "forearm_L", rx=-24)
        set_pose_rot(arm_obj, "forearm_R", rx=-24)
        set_pose_rot(arm_obj, "cape", rx=22 + abs(twist) * 10)
        key_all(arm_obj, f)
    actions.append((act, 1, 25))

    # 3. Attack (1..23, dramatic anticipation + cleave + follow-through)
    act = new_action("Attack")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    # Wind-up
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0.12, -0.05)
    set_pose_rot(arm_obj, "spine", rx=-12, rz=-28)
    set_pose_rot(arm_obj, "chest", rx=-14, rz=-22)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-95, ry=-40)
    set_pose_rot(arm_obj, "forearm_R", rx=-40)
    set_pose_rot(arm_obj, "upper_arm_L", rx=28, ry=24)
    set_pose_rot(arm_obj, "cape", rx=30)
    key_all(arm_obj, 7)
    # Strike impact
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, -0.38, -0.08)
    set_pose_rot(arm_obj, "spine", rx=20, rz=30)
    set_pose_rot(arm_obj, "chest", rx=22, rz=26)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-125, ry=32)
    set_pose_rot(arm_obj, "forearm_R", rx=-8)
    set_pose_rot(arm_obj, "upper_arm_L", rx=-32, ry=18)
    if not is_floating:
        set_pose_rot(arm_obj, "thigh_L", rx=28)
        set_pose_rot(arm_obj, "thigh_R", rx=-28)
        set_pose_rot(arm_obj, "shin_L", rx=-22)
    set_pose_rot(arm_obj, "cape", rx=45)
    key_all(arm_obj, 12)
    # Recover
    reset_pose(arm_obj)
    key_all(arm_obj, 23)
    actions.append((act, 1, 23))

    # 4. Cast (1..27)
    act = new_action("Cast")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0, 0.10)
    set_pose_rot(arm_obj, "chest", rx=-12)
    set_pose_rot(arm_obj, "head", rx=-16)
    set_pose_rot(arm_obj, "upper_arm_L", rx=-132, ry=25)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-132, ry=-25)
    set_pose_rot(arm_obj, "forearm_L", rx=-22)
    set_pose_rot(arm_obj, "forearm_R", rx=-22)
    set_pose_rot(arm_obj, "cape", rx=28)
    key_all(arm_obj, 11)
    key_all(arm_obj, 18)
    reset_pose(arm_obj)
    key_all(arm_obj, 27)
    actions.append((act, 1, 27))

    # 5. Parry / Counter-Guard (1..18)
    act = new_action("Parry")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, -0.10, -0.06)
    set_pose_rot(arm_obj, "spine", rx=8, rz=-18)
    set_pose_rot(arm_obj, "chest", rx=8, rz=-14)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-85, ry=35)
    set_pose_rot(arm_obj, "forearm_R", rx=-55)
    set_pose_rot(arm_obj, "upper_arm_L", rx=-60, ry=-20)
    set_pose_rot(arm_obj, "forearm_L", rx=-45)
    set_pose_rot(arm_obj, "cape", rx=34)
    key_all(arm_obj, 5)
    key_all(arm_obj, 10)
    reset_pose(arm_obj)
    key_all(arm_obj, 18)
    actions.append((act, 1, 18))

    # 6. Hit (1..15)
    act = new_action("Hit")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0.16, -0.05)
    set_pose_rot(arm_obj, "spine", rx=-22, rz=12)
    set_pose_rot(arm_obj, "head", rx=-25)
    set_pose_rot(arm_obj, "upper_arm_L", rx=30, ry=35)
    set_pose_rot(arm_obj, "upper_arm_R", rx=30, ry=-35)
    set_pose_rot(arm_obj, "cape", rx=-18)
    key_all(arm_obj, 5)
    reset_pose(arm_obj)
    key_all(arm_obj, 15)
    actions.append((act, 1, 15))

    # 7. KO (1..24)
    act = new_action("KO")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0.12, -0.60)
    set_pose_rot(arm_obj, "pelvis", rx=-80, rz=18)
    set_pose_rot(arm_obj, "spine", rx=-15)
    set_pose_rot(arm_obj, "head", rx=25)
    set_pose_rot(arm_obj, "upper_arm_L", rx=32, ry=48)
    set_pose_rot(arm_obj, "upper_arm_R", rx=24, ry=-48)
    set_pose_rot(arm_obj, "thigh_L", rx=18)
    set_pose_rot(arm_obj, "thigh_R", rx=26)
    key_all(arm_obj, 20)
    key_all(arm_obj, 24)
    actions.append((act, 1, 24))

    bpy.ops.object.mode_set(mode='OBJECT')

    arm_obj.animation_data.action = None
    for act, s, e in actions:
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, int(s), act)
        strip.name = act.name


# ═══════════════════════════════════════════════════════════
# SCULPTED HUMANOIDS (PARTY + NPCs)
# ═══════════════════════════════════════════════════════════

def build_humanoid_body(arm_obj, cfg):
    cloth = make_mat("Cloth", hex_rgb(cfg["cloth"]), roughness=0.76)
    cloth_dark = make_mat("ClothDark", hex_rgb(cfg.get("cloth_dark", 0x1a1d2b)), roughness=0.84)
    accent = make_mat("Accent", hex_rgb(cfg["accent"]), roughness=0.36, metallic=0.55)
    gold = make_mat("GoldTrim", hex_rgb(0xdcb864), roughness=0.26, metallic=0.88)
    leather = make_mat("Leather", hex_rgb(0x281e1a), roughness=0.62, metallic=0.08)
    steel = make_mat("Steel", hex_rgb(0x8894a8), roughness=0.28, metallic=0.88)
    skin = make_mat("Skin", hex_rgb(cfg.get("skin", 0xe3c09b)), roughness=0.58)
    hair_mat = make_mat("Hair", hex_rgb(cfg.get("hair_color", 0x2b2228)), roughness=0.65)
    eye_col = cfg.get("eye_color", 0x222638)
    eye_emit = cfg.get("eye_emit", 0.35)
    eyes = make_mat("Eyes", hex_rgb(eye_col), roughness=0.15, emission=hex_rgb(eye_col), emission_strength=eye_emit)

    # Legs & cuffed gothic boots
    thigh_prof = [(0.056, -0.19), (0.068, 0.0), (0.078, 0.19)]
    boot_prof = [(0.056, -0.18), (0.052, -0.04), (0.066, 0.12), (0.074, 0.18), (0.064, 0.185)]
    for side, sx in [("L", 0.115), ("R", -0.115)]:
        add_part(bm_lathe(thigh_prof, 12), f"Thigh_{side}", cloth_dark, f"thigh_{side}", arm_obj, loc=(sx, 0, 0.64))
        add_part(bm_lathe(boot_prof, 12), f"Boot_{side}", leather, f"shin_{side}", arm_obj, loc=(sx, 0, 0.26))
        add_part(bm_box(0.11, 0.21, 0.085, 0.025), f"Foot_{side}", leather, f"shin_{side}", arm_obj, loc=(sx, -0.045, 0.045))
        # Knee guard / buckle
        add_part(bm_sphere(0.052, 0.042, 0.055, 10, 8), f"Knee_{side}", accent, f"shin_{side}", arm_obj, loc=(sx, -0.05, 0.44))

    # Sculpted flared longcoat skirt / tunic hem
    skirt_prof = [
        (0.285, -0.26),
        (0.245, -0.10),
        (0.185,  0.06),
        (0.160,  0.15),
    ]
    add_part(bm_lathe(skirt_prof, 16, oval_x=1.05, oval_y=0.92, scallop_amp=0.04, scallop_freq=6),
             "CoatSkirt", cloth, "pelvis", arm_obj, loc=(0, 0, 0.78))
    # Gold bottom hem trim
    add_part(bm_lathe([(0.292, -0.265), (0.286, -0.235)], 16, oval_x=1.05, oval_y=0.92, cap_bot=False, cap_top=False),
             "CoatHemTrim", gold, "pelvis", arm_obj, loc=(0, 0, 0.78))

    # Cinched leather belt with ornate buckle & side pouch
    add_part(bm_lathe([(0.172, -0.045), (0.178, 0.0), (0.172, 0.045)], 16, oval_x=1.06, oval_y=0.86),
             "Belt", leather, "pelvis", arm_obj, loc=(0, 0, 0.94))
    add_part(bm_box(0.085, 0.045, 0.075, 0.01), "BeltBuckle", gold, "pelvis", arm_obj, loc=(0, -0.148, 0.94))
    add_part(bm_box(0.07, 0.055, 0.095, 0.015), "HipPouch", leather, "pelvis", arm_obj, loc=(0.165, -0.04, 0.89))

    # Sculpted torso & chest with tailored lapel/breastplate
    torso_prof = [(0.155, -0.15), (0.162, 0.0), (0.195, 0.16)]
    chest_prof = [(0.195, -0.13), (0.215, 0.02), (0.165, 0.13), (0.082, 0.165)]
    add_part(bm_lathe(torso_prof, 16, oval_x=1.04, oval_y=0.82), "Torso", cloth, "spine", arm_obj, loc=(0, 0, 1.11))
    add_part(bm_lathe(chest_prof, 16, oval_x=1.08, oval_y=0.84), "Chest", cloth, "chest", arm_obj, loc=(0, 0, 1.37))

    # Front vest / tabard / chest clasp
    add_part(bm_box(0.11, 0.04, 0.34, 0.012), "ChestPlastron", accent, "chest", arm_obj, loc=(0, -0.155, 1.32))
    add_part(bm_sphere(0.036, 0.025, 0.036, 10, 8), "Brooch", gold, "chest", arm_obj, loc=(0, -0.175, 1.44))

    # Neck
    add_part(bm_lathe([(0.058, -0.04), (0.052, 0.05)], 12), "Neck", skin, "head", arm_obj, loc=(0, 0, 1.53))

    # Arms, layered pauldrons, bracers & hands
    arm_prof = [(0.048, -0.14), (0.056, 0.0), (0.062, 0.14)]
    fore_prof = [(0.040, -0.13), (0.050, 0.02), (0.052, 0.13)]
    for side, sx in [("L", 0.245), ("R", -0.245)]:
        s_sign = 1 if side == "L" else -1
        # Sculpted layered pauldron
        add_part(bm_sphere(0.095, 0.088, 0.072, 12, 8), f"Pauldron_{side}", accent, f"shoulder_{side}", arm_obj,
                 loc=(sx + s_sign * 0.015, 0, 1.43), rot=(0, math.radians(-16 * s_sign), 0))
        add_part(bm_lathe(arm_prof, 12), f"UpperArm_{side}", cloth, f"upper_arm_{side}", arm_obj,
                 loc=(sx + s_sign * 0.03, 0, 1.25))
        add_part(bm_lathe(fore_prof, 12), f"Forearm_{side}", leather, f"forearm_{side}", arm_obj,
                 loc=(sx + s_sign * 0.04, -0.025, 0.99))
        # Gold cuff ring
        add_part(bm_lathe([(0.052, -0.015), (0.052, 0.015)], 12), f"Cuff_{side}", gold, f"forearm_{side}", arm_obj,
                 loc=(sx + s_sign * 0.04, -0.032, 0.90))
        add_part(bm_sphere(0.042, 0.044, 0.052, 10, 8), f"Hand_{side}", skin, f"forearm_{side}", arm_obj,
                 loc=(sx + s_sign * 0.04, -0.045, 0.84))

    # Sculpted Head, Nose, Brows & Luminous Eyes
    add_part(bm_sculpted_head(), "Head", skin, "head", arm_obj, loc=(0, 0, 1.66))
    add_part(bm_box(0.022, 0.032, 0.038, 0.008), "Nose", skin, "head", arm_obj, loc=(0, -0.106, 1.645))
    add_part(bm_sphere(0.022, 0.014, 0.017, 10, 8), "Eye_L", eyes, "head", arm_obj, loc=(0.042, -0.096, 1.675))
    add_part(bm_sphere(0.022, 0.014, 0.017, 10, 8), "Eye_R", eyes, "head", arm_obj, loc=(-0.042, -0.096, 1.675))
    add_part(bm_box(0.048, 0.016, 0.014, 0.004), "Brow_L", hair_mat, "head", arm_obj, loc=(0.044, -0.102, 1.702), rot=(0, math.radians(-6), 0))
    add_part(bm_box(0.048, 0.016, 0.014, 0.004), "Brow_R", hair_mat, "head", arm_obj, loc=(-0.044, -0.102, 1.702), rot=(0, math.radians(6), 0))

    # Hair / Headwear / Mantle Accessories
    acc_type = cfg.get("accessory", "none")
    if acc_type == "scarf":
        # Styled traveler hair + lush layered scarf & flowing twin tails
        add_part(bm_sphere(0.115, 0.122, 0.118, 14, 10), "HairCrown", hair_mat, "head", arm_obj, loc=(0, 0.015, 1.715))
        add_part(bm_ribbon(0.11, 0.042, 0.16, curve_y=0.05, taper_tip=0.45, segs=5), "HairBack", hair_mat, "head", arm_obj, loc=(0, 0.095, 1.72))
        add_part(bm_ribbon(0.06, 0.028, 0.14, curve_y=-0.02, taper_tip=0.35, segs=4), "HairBangL", hair_mat, "head", arm_obj, loc=(0.065, -0.072, 1.745), rot=(0, 0, math.radians(18)))
        add_part(bm_ribbon(0.06, 0.028, 0.13, curve_y=-0.02, taper_tip=0.35, segs=4), "HairBangR", hair_mat, "head", arm_obj, loc=(-0.065, -0.072, 1.745), rot=(0, 0, math.radians(-18)))

        add_part(bm_torus(0.135, 0.048, 20, 10, axis='Z'), "ScarfWrap", accent, "chest", arm_obj, loc=(0, 0.005, 1.50))
        add_part(bm_ribbon(0.16, 0.028, 0.72, curve_y=0.18, taper_tip=0.65, segs=8), "ScarfTail1", accent, "cape", arm_obj, loc=(0.04, 0.14, 1.48))
        add_part(bm_ribbon(0.11, 0.022, 0.56, curve_y=0.24, taper_tip=0.5, segs=7), "ScarfTail2", cloth, "cape", arm_obj, loc=(-0.06, 0.15, 1.46))

    elif acc_type == "hood":
        # Deep sculpted gothic cowl + heavy draped cloak
        hood_prof = [
            (0.158, -0.09),
            (0.162,  0.02),
            (0.145,  0.11),
            (0.092,  0.175),
            (0.018,  0.22),
        ]
        add_part(bm_lathe(hood_prof, 16, oval_x=0.98, oval_y=1.18), "HoodCowl", cloth, "head", arm_obj, loc=(0, 0.032, 1.67))
        add_part(bm_torus(0.155, 0.025, 20, 8, axis='Z'), "HoodCollar", accent, "chest", arm_obj, loc=(0, 0.01, 1.50))
        add_part(bm_cloak(0.42, 0.62, 0.96, curve_y=0.22, arch_depth=0.14), "HeavyCloak", cloth, "cape", arm_obj, loc=(0, 0.14, 1.47))

    elif acc_type == "hair":
        # Flowing high ponytail + gold circlet + asymmetrical capelet
        add_part(bm_sphere(0.116, 0.122, 0.116, 14, 10), "HairCrown", hair_mat, "head", arm_obj, loc=(0, 0.012, 1.715))
        add_part(bm_torus(0.108, 0.012, 20, 8, axis='Z'), "Circlet", gold, "head", arm_obj, loc=(0, 0, 1.74))
        add_part(bm_ribbon(0.055, 0.026, 0.18, curve_y=-0.02, taper_tip=0.35, segs=5), "SideLockL", hair_mat, "head", arm_obj, loc=(0.075, -0.055, 1.73))
        add_part(bm_ribbon(0.055, 0.026, 0.18, curve_y=-0.02, taper_tip=0.35, segs=5), "SideLockR", hair_mat, "head", arm_obj, loc=(-0.075, -0.055, 1.73))
        add_part(bm_sphere(0.048, 0.048, 0.048, 10, 8), "HairClasp", gold, "head", arm_obj, loc=(0, 0.12, 1.73))
        add_part(bm_ribbon(0.11, 0.055, 0.56, curve_y=0.16, taper_tip=0.22, segs=8), "Ponytail", hair_mat, "cape", arm_obj, loc=(0, 0.13, 1.73))
        add_part(bm_cloak(0.36, 0.48, 0.52, curve_y=0.15, arch_depth=0.10), "Shawl", accent, "cape", arm_obj, loc=(0, 0.13, 1.46))

    elif acc_type == "beret":
        add_part(bm_sphere(0.112, 0.118, 0.110, 12, 8), "HairBase", hair_mat, "head", arm_obj, loc=(0, 0.015, 1.71))
        add_part(bm_sphere(0.155, 0.145, 0.058, 14, 8), "Beret", cloth, "head", arm_obj, loc=(0.03, 0.01, 1.79), rot=(math.radians(8), math.radians(-16), 0))
        add_part(bm_ribbon(0.14, 0.024, 0.55, curve_y=0.16, taper_tip=0.6, segs=6), "ArtistScarf", accent, "cape", arm_obj, loc=(0.04, 0.14, 1.48))

    # Iconic Weapons & Props
    weapon = cfg.get("weapon")
    if weapon == "sword":
        # Lama del Ricordo: diamond blade, glowing fuller, winged golden guard, jewel pommel
        blade_mat = make_mat("BladeSteel", hex_rgb(0xd8e0ec), roughness=0.18, metallic=0.95)
        rune_mat = make_mat("BladeRune", hex_rgb(0xf6da8a), roughness=0.15, metallic=0.6, emission=hex_rgb(0xf2d389), emission_strength=1.45)
        hilt_mat = make_mat("HiltWrap", hex_rgb(0x2a1820), roughness=0.65)
        rx = math.radians(82)
        add_part(bm_lathe([(0.020, -0.11), (0.022, 0.11)], 10), "SwordGrip", hilt_mat, "forearm_R", arm_obj, loc=(-0.29, -0.10, 0.84), rot=(rx, 0, 0))
        add_part(bm_crystal(0.034, 0.075, 6), "SwordPommel", rune_mat, "forearm_R", arm_obj, loc=(-0.29, 0.02, 0.82), rot=(rx, 0, 0), smooth=False)
        add_part(bm_box(0.22, 0.036, 0.032, 0.008), "SwordGuard", gold, "forearm_R", arm_obj, loc=(-0.29, -0.22, 0.86), rot=(rx, 0, 0))
        add_part(bm_blade(0.92, 0.046, 0.004, 0.015), "SwordBlade", blade_mat, "forearm_R", arm_obj, loc=(-0.29, -0.24, 0.86), rot=(rx, 0, 0), smooth=False)
        add_part(bm_blade(0.68, 0.015, 0.002, 0.018), "SwordFuller", rune_mat, "forearm_R", arm_obj, loc=(-0.29, -0.27, 0.865), rot=(rx, 0, 0), smooth=False)

    elif weapon == "shield":
        # Toma's Gothic Kite Shield + Iron Gauntlet
        sh_mat = make_mat("ShieldBlue", hex_rgb(0x253256), roughness=0.32, metallic=0.72)
        add_part(bm_kite_shield(0.48, 0.78, 0.06), "KiteShield", sh_mat, "forearm_L", arm_obj, loc=(0.37, -0.08, 0.98))
        add_part(bm_box(0.045, 0.06, 0.56, 0.008), "ShieldCrossV", gold, "forearm_L", arm_obj, loc=(0.41, -0.08, 1.00))
        add_part(bm_box(0.045, 0.34, 0.06, 0.008), "ShieldCrossH", gold, "forearm_L", arm_obj, loc=(0.41, -0.08, 1.08))
        add_part(bm_sphere(0.055, 0.075, 0.075, 12, 8), "ShieldBoss", gold, "forearm_L", arm_obj, loc=(0.42, -0.08, 1.08))
        # Heavy right iron gauntlet
        add_part(bm_box(0.11, 0.12, 0.14, 0.02), "WarGauntlet", steel, "forearm_R", arm_obj, loc=(-0.29, -0.05, 0.84))

    elif weapon == "lute":
        # Iria's sculpted Resonance Lute
        wood_mat = make_mat("LuteWood", hex_rgb(0x6e4326), roughness=0.45, coat=0.4)
        top_mat = make_mat("LuteTop", hex_rgb(0xc69d6e), roughness=0.55)
        glow_mat = make_mat("LuteGlow", hex_rgb(0xf6df96), roughness=0.2, emission=hex_rgb(0xf2d389), emission_strength=1.8)
        lute_rot = (math.radians(-12), math.radians(32), math.radians(10))
        lute_prof = [(0.02, -0.22), (0.12, -0.17), (0.165, -0.06), (0.145, 0.08), (0.075, 0.19), (0.032, 0.24)]
        add_part(bm_lathe(lute_prof, 16, oval_x=1.0, oval_y=0.48), "LuteBowl", wood_mat, "forearm_L", arm_obj, loc=(0.14, -0.20, 0.98), rot=lute_rot)
        add_part(bm_lathe(lute_prof, 16, oval_x=0.92, oval_y=0.06), "LuteFace", top_mat, "forearm_L", arm_obj, loc=(0.14, -0.245, 0.98), rot=lute_rot)
        add_part(bm_torus(0.048, 0.008, 16, 6, axis='Y'), "LuteRosette", glow_mat, "forearm_L", arm_obj, loc=(0.14, -0.255, 0.98), rot=lute_rot)
        add_part(bm_box(0.042, 0.022, 0.42, 0.005), "LuteNeck", wood_mat, "forearm_L", arm_obj, loc=(0.28, -0.22, 1.24), rot=lute_rot)
        add_part(bm_box(0.056, 0.008, 0.34, 0.002), "LuteStrings", glow_mat, "forearm_L", arm_obj, loc=(0.19, -0.26, 1.08), rot=lute_rot)

    elif weapon == "lantern":
        lan_mat = make_mat("LanternFlame", hex_rgb(0xffe092), roughness=0.15, emission=hex_rgb(0xffa838), emission_strength=3.0)
        iron_mat = make_mat("LanternIron", hex_rgb(0x242228), roughness=0.45, metallic=0.85)
        add_part(bm_lathe([(0.065, -0.09), (0.082, 0.0), (0.068, 0.09)], 6), "LanternGlass", lan_mat, "forearm_R", arm_obj, loc=(-0.29, -0.14, 0.70), smooth=False)
        add_part(bm_lathe([(0.092, 0.0), (0.055, 0.05), (0.015, 0.10)], 6), "LanternCap", iron_mat, "forearm_R", arm_obj, loc=(-0.29, -0.14, 0.79), smooth=False)
        add_part(bm_lathe([(0.085, -0.02), (0.072, 0.02)], 6), "LanternBase", iron_mat, "forearm_R", arm_obj, loc=(-0.29, -0.14, 0.60), smooth=False)

    elif weapon == "tuning_fork":
        fork_mat = make_mat("SilverFork", hex_rgb(0xc6d4e8), roughness=0.18, metallic=0.95, emission=hex_rgb(0x9bb8e8), emission_strength=0.45)
        add_part(bm_lathe([(0.016, -0.15), (0.018, 0.12)], 10), "ForkStem", fork_mat, "forearm_R", arm_obj, loc=(-0.29, -0.10, 0.92))
        add_part(bm_box(0.13, 0.026, 0.028, 0.008), "ForkBridge", fork_mat, "forearm_R", arm_obj, loc=(-0.29, -0.10, 1.05))
        add_part(bm_box(0.022, 0.022, 0.30, 0.005), "ForkL", fork_mat, "forearm_R", arm_obj, loc=(-0.235, -0.10, 1.21))
        add_part(bm_box(0.022, 0.022, 0.30, 0.005), "ForkR", fork_mat, "forearm_R", arm_obj, loc=(-0.345, -0.10, 1.21))

    elif weapon == "staff":
        staff_mat = make_mat("OracleWood", hex_rgb(0x4a4e68), roughness=0.4, metallic=0.4)
        orb_mat = make_mat("OracleOrb", hex_rgb(0xe8f0ff), roughness=0.1, emission=hex_rgb(0xc4d8ff), emission_strength=2.5)
        add_part(bm_lathe([(0.022, -0.75), (0.028, 0.75)], 10), "StaffShaft", staff_mat, "forearm_R", arm_obj, loc=(-0.32, -0.12, 1.05))
        add_part(bm_torus(0.095, 0.016, 18, 8, axis='Y'), "StaffRing", gold, "forearm_R", arm_obj, loc=(-0.32, -0.12, 1.88))
        add_part(bm_crystal(0.055, 0.14, 6), "StaffCrystal", orb_mat, "forearm_R", arm_obj, loc=(-0.32, -0.12, 1.88), smooth=False)


# ═══════════════════════════════════════════════════════════
# SCULPTED BOSSES
# ═══════════════════════════════════════════════════════════

def build_boss_body(arm_obj, kind, cfg):
    cloth = make_mat("BossCloth", hex_rgb(cfg["cloth"]), roughness=0.72)
    cloth_dark = make_mat("BossDark", hex_rgb(0x11131e), roughness=0.82)
    accent = make_mat("BossAccent", hex_rgb(cfg["accent"]), roughness=0.30, metallic=0.65,
                      emission=hex_rgb(cfg["accent"]), emission_strength=cfg.get("accent_emit", 0.35))
    gold = make_mat("BossGold", hex_rgb(0xe4c068), roughness=0.24, metallic=0.92)
    core_mat = make_mat("BossCore", hex_rgb(cfg["accent"]), roughness=0.12,
                        emission=hex_rgb(cfg["accent"]), emission_strength=3.2)

    if kind == "echo":
        # L'ECO DEL GUARDIANO: Spectral knight sentinel with horned crown-helm, glowing rib-core & greatsword
        robe_prof = [(0.56, -0.58), (0.44, -0.25), (0.30, 0.12), (0.24, 0.38)]
        add_part(bm_lathe(robe_prof, 18, scallop_amp=0.11, scallop_freq=7), "SpectralRobe", cloth, "pelvis", arm_obj, loc=(0, 0, 0.72))
        add_part(bm_lathe([(0.24, -0.22), (0.29, 0.04), (0.22, 0.24)], 16, oval_x=1.12, oval_y=0.85), "ArmorChest", cloth_dark, "chest", arm_obj, loc=(0, 0, 1.34))
        add_part(bm_crystal(0.11, 0.28, 6), "SpectralHeart", core_mat, "chest", arm_obj, loc=(0, -0.20, 1.36), smooth=False)
        # Rib armor bars
        for z_off in (-0.06, 0.02, 0.10):
            add_part(bm_torus(0.24, 0.018, 18, 6, axis='Z'), f"Rib_{z_off}", accent, "chest", arm_obj, loc=(0, -0.02, 1.34 + z_off))
        # Sculpted dark sallet helmet + visor + curved horns
        add_part(bm_lathe([(0.12, -0.14), (0.15, 0.02), (0.13, 0.15), (0.04, 0.24)], 16), "Helm", cloth_dark, "head", arm_obj, loc=(0, 0, 1.72))
        add_part(bm_box(0.19, 0.05, 0.045, 0.01), "VisorGlow", core_mat, "head", arm_obj, loc=(0, -0.14, 1.73))
        add_part(bm_horn(0.42, 0.052, 0.18), "HornL", accent, "head", arm_obj, loc=(0.11, 0.01, 1.84))
        add_part(bm_horn(0.42, 0.052, -0.18), "HornR", accent, "head", arm_obj, loc=(-0.11, 0.01, 1.84))
        # Pauldrons & tattered cape
        for side, sx in [("L", 0.34), ("R", -0.34)]:
            s = 1 if side == "L" else -1
            add_part(bm_lathe([(0.15, -0.08), (0.13, 0.06), (0.04, 0.14)], 12), f"Pauldron_{side}", cloth_dark, f"shoulder_{side}", arm_obj, loc=(sx, 0, 1.46), rot=(0, math.radians(-22 * s), 0))
            add_part(bm_lathe([(0.055, -0.18), (0.072, 0.18)], 10), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx + 0.02 * s, 0, 1.24))
            add_part(bm_lathe([(0.042, -0.17), (0.060, 0.17)], 10), f"Fore_{side}", cloth_dark, f"forearm_{side}", arm_obj, loc=(sx + 0.03 * s, -0.04, 0.92))
        add_part(bm_cloak(0.50, 0.78, 1.15, curve_y=0.28, arch_depth=0.18), "EchoCloak", cloth, "cape", arm_obj, loc=(0, 0.16, 1.48))
        # Spectral Greatsword
        rx = math.radians(78)
        add_part(bm_box(0.32, 0.05, 0.05, 0.01), "GreatswordGuard", accent, "forearm_R", arm_obj, loc=(-0.36, -0.22, 0.90), rot=(rx, 0, 0))
        add_part(bm_blade(1.38, 0.085, 0.008, 0.024), "GreatswordBlade", core_mat, "forearm_R", arm_obj, loc=(-0.36, -0.25, 0.91), rot=(rx, 0, 0), smooth=False)

    elif kind == "lament":
        # LA DIMENTICATA: Floating weeping wraith with porcelain sorrow mask, trailing veil & orbiting cyan tears
        shroud_prof = [(0.62, -0.62), (0.44, -0.22), (0.28, 0.18), (0.20, 0.44)]
        add_part(bm_lathe(shroud_prof, 20, scallop_amp=0.14, scallop_freq=9), "MourningShroud", cloth, "pelvis", arm_obj, loc=(0, 0, 0.78))
        add_part(bm_lathe([(0.21, -0.20), (0.22, 0.04), (0.14, 0.22)], 16), "Torso", cloth, "chest", arm_obj, loc=(0, 0, 1.38))
        add_part(bm_crystal(0.10, 0.24, 6), "TearCore", core_mat, "chest", arm_obj, loc=(0, -0.19, 1.38), smooth=False)
        # Porcelain mask & tall sweeping veil
        mask_mat = make_mat("TearMask", hex_rgb(0xdbe8ec), roughness=0.22, coat=0.6)
        add_part(bm_sculpted_head(), "PorcelainMask", mask_mat, "head", arm_obj, loc=(0, -0.02, 1.70))
        add_part(bm_ribbon(0.022, 0.012, 0.12, curve_y=-0.01, taper_tip=0.4, segs=4), "TearL", core_mat, "head", arm_obj, loc=(0.045, -0.105, 1.70))
        add_part(bm_ribbon(0.022, 0.012, 0.14, curve_y=-0.01, taper_tip=0.4, segs=4), "TearR", core_mat, "head", arm_obj, loc=(-0.045, -0.105, 1.70))
        veil_prof = [(0.36, -0.25), (0.24, 0.05), (0.14, 0.28), (0.03, 0.46)]
        add_part(bm_lathe(veil_prof, 16, oval_x=1.0, oval_y=1.18), "CrownVeil", accent, "head", arm_obj, loc=(0, 0.05, 1.84))
        add_part(bm_cloak(0.42, 0.72, 1.25, curve_y=0.30, arch_depth=0.14), "TrailingVeil", accent, "cape", arm_obj, loc=(0, 0.14, 1.76))
        # Orbiting memory teardrops behind shoulders
        for idx, (ox, oy, oz) in enumerate([(-0.46, 0.18, 1.62), (0.46, 0.18, 1.62), (-0.34, 0.26, 1.98), (0.34, 0.26, 1.98)]):
            add_part(bm_crystal(0.055, 0.18, 6), f"OrbitTear_{idx}", core_mat, "chest", arm_obj, loc=(ox, oy, oz), smooth=False)
        for side, sx in [("L", 0.28), ("R", -0.28)]:
            s = 1 if side == "L" else -1
            add_part(bm_lathe([(0.042, -0.22), (0.062, 0.22)], 10), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.24))
            add_part(bm_lathe([(0.018, -0.22), (0.044, 0.20)], 10), f"Claw_{side}", core_mat, f"forearm_{side}", arm_obj, loc=(sx + 0.02 * s, -0.06, 0.88))

    elif kind == "painter":
        # LA MAESTRA DEL CHIAROSCURO: Baroque aristocrat-painter, tilted wide cavalier hat, gilded mask, brush-halberd
        gown_prof = [(0.68, -0.64), (0.52, -0.26), (0.32, 0.12), (0.20, 0.36)]
        add_part(bm_lathe(gown_prof, 20, scallop_amp=0.06, scallop_freq=8), "CourtGown", cloth, "pelvis", arm_obj, loc=(0, 0, 0.68))
        add_part(bm_lathe([(0.22, -0.18), (0.26, 0.06), (0.18, 0.24)], 16), "Bodice", cloth_dark, "chest", arm_obj, loc=(0, 0, 1.36))
        # Baroque ruffled collar
        add_part(bm_lathe([(0.34, -0.02), (0.38, 0.04), (0.22, 0.09)], 20, scallop_amp=0.14, scallop_freq=10), "RuffCollar", accent, "chest", arm_obj, loc=(0, 0.02, 1.50))
        # Chiaroscuro mask (porcelain + gilded trim)
        porc = make_mat("Porcelain", hex_rgb(0xeaeaf4), roughness=0.18, coat=0.75)
        add_part(bm_sculpted_head(), "MaskFace", porc, "head", arm_obj, loc=(0, 0, 1.70))
        add_part(bm_box(0.06, 0.025, 0.025, 0.005), "EyeL", core_mat, "head", arm_obj, loc=(0.045, -0.10, 1.71))
        add_part(bm_box(0.06, 0.025, 0.025, 0.005), "EyeR", gold, "head", arm_obj, loc=(-0.045, -0.10, 1.71))
        # Wide dramatic tilted cavalier hat + plume
        hat_rot = (math.radians(10), math.radians(-14), 0)
        add_part(bm_lathe([(0.52, -0.015), (0.50, 0.015), (0.20, 0.04)], 20), "HatBrim", cloth_dark, "head", arm_obj, loc=(0, 0.02, 1.84), rot=hat_rot)
        add_part(bm_lathe([(0.20, 0.0), (0.17, 0.16), (0.11, 0.26)], 16), "HatCrown", cloth_dark, "head", arm_obj, loc=(0, 0.02, 1.86), rot=hat_rot)
        add_part(bm_torus(0.195, 0.018, 20, 8, axis='Z'), "HatBand", gold, "head", arm_obj, loc=(0, 0.02, 1.88), rot=hat_rot)
        add_part(bm_ribbon(0.10, 0.02, 0.44, curve_y=0.22, taper_tip=0.2, segs=7), "HatPlume", core_mat, "head", arm_obj, loc=(0.18, 0.06, 2.02), rot=(math.radians(-40), math.radians(-20), 0))
        add_part(bm_cloak(0.44, 0.68, 1.05, curve_y=0.24, arch_depth=0.14), "BaroqueCape", cloth, "cape", arm_obj, loc=(0, 0.15, 1.48))
        for side, sx in [("L", 0.30), ("R", -0.30)]:
            add_part(bm_lathe([(0.052, -0.18), (0.078, 0.16)], 10), f"Sleeve_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.24))
        # Ornate crescent Palette with glowing paint orbs
        add_part(bm_lathe([(0.26, -0.015), (0.26, 0.015)], 18, oval_x=1.2, oval_y=0.85), "Palette", make_mat("WoodPal", hex_rgb(0x6b4a30), 0.5),
                 "forearm_L", arm_obj, loc=(0.36, -0.16, 1.00), rot=(math.radians(68), 0, 0))
        for idx, (col, px, pz) in enumerate([(0xf2d389, 0.26, 1.08), (0xc14b3f, 0.36, 1.12), (0x7ad4d0, 0.45, 1.04)]):
            pm = make_mat(f"Paint_{idx}", hex_rgb(col), 0.2, emission=hex_rgb(col), emission_strength=1.8)
            add_part(bm_sphere(0.036, 0.036, 0.036, 8, 6), f"PaintOrb_{idx}", pm, "forearm_L", arm_obj, loc=(px, -0.18, pz))
        # Colossal gilded Brush-Halberd
        br = (math.radians(74), 0, 0)
        add_part(bm_lathe([(0.028, -0.70), (0.024, 0.72)], 10), "BrushShaft", make_mat("BrushWood", hex_rgb(0x4a3022), 0.55), "forearm_R", arm_obj, loc=(-0.34, -0.38, 1.00), rot=br)
        add_part(bm_lathe([(0.042, -0.06), (0.055, 0.06)], 12), "BrushFerrule", gold, "forearm_R", arm_obj, loc=(-0.34, -1.06, 1.18), rot=br)
        add_part(bm_lathe([(0.058, 0.0), (0.072, 0.08), (0.032, 0.22), (0.004, 0.32)], 12), "BrushTip", core_mat, "forearm_R", arm_obj, loc=(-0.34, -1.14, 1.20), rot=br)

    elif kind == "judge":
        # IL GIUDICE DI BRONZO: Monumental fluted Cathedral Bell-Golem with molten clapper & weighted scales
        bronze = make_mat("AgedBronze", hex_rgb(0x6e522e), roughness=0.32, metallic=0.88)
        patina = make_mat("Patina", hex_rgb(0x3a5a52), roughness=0.62, metallic=0.45)
        iron = make_mat("DarkIron", hex_rgb(0x23252f), roughness=0.42, metallic=0.85)
        # Heavy stone/bronze legs
        for side, sx in [("L", 0.24), ("R", -0.24)]:
            add_part(bm_lathe([(0.16, -0.32), (0.14, 0.0), (0.17, 0.28)], 10), f"PillarLeg_{side}", iron, f"thigh_{side}", arm_obj, loc=(sx, 0, 0.42))
            add_part(bm_box(0.24, 0.30, 0.14, 0.02), f"GolemFoot_{side}", bronze, f"shin_{side}", arm_obj, loc=(sx, -0.04, 0.07))
        # True cathedral bell silhouette for torso
        bell_prof = [
            (0.68, -0.52),  # flared sound bow lip
            (0.58, -0.36),
            (0.44, -0.10),  # concave waist
            (0.38,  0.22),
            (0.32,  0.45),  # shoulder
            (0.18,  0.54),  # crown
        ]
        add_part(bm_lathe(bell_prof, 24, scallop_amp=0.025, scallop_freq=12), "GreatBellTorso", bronze, "chest", arm_obj, loc=(0, 0, 1.32))
        add_part(bm_torus(0.66, 0.045, 24, 10, axis='Z'), "BellLipRing", gold, "chest", arm_obj, loc=(0, 0, 0.82))
        add_part(bm_torus(0.41, 0.026, 24, 8, axis='Z'), "BellMidBand", patina, "chest", arm_obj, loc=(0, 0, 1.36))
        # Molten golden clapper core visible beneath bell
        add_part(bm_sphere(0.20, 0.20, 0.24, 14, 10), "MoltenClapper", core_mat, "pelvis", arm_obj, loc=(0, -0.10, 0.78))
        # Crown Yoke & Blindfolded Justice Crest
        add_part(bm_box(0.46, 0.26, 0.22, 0.03), "BellYoke", iron, "head", arm_obj, loc=(0, 0, 1.94))
        add_part(bm_torus(0.16, 0.028, 18, 8, axis='Y'), "CrownHalo", gold, "head", arm_obj, loc=(0, 0, 2.12))
        add_part(bm_box(0.28, 0.05, 0.05, 0.01), "JudgeVisor", core_mat, "head", arm_obj, loc=(0, -0.14, 1.94))
        # Massive iron-armored golem arms & golden hammers/fists
        for side, sx in [("L", 0.56), ("R", -0.56)]:
            add_part(bm_sphere(0.16, 0.16, 0.16, 12, 8), f"GolemSh_{side}", bronze, f"shoulder_{side}", arm_obj, loc=(sx, 0, 1.52))
            add_part(bm_box(0.18, 0.18, 0.44, 0.025), f"GolemArm_{side}", iron, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.26))
            add_part(bm_box(0.22, 0.24, 0.36, 0.03), f"GolemFist_{side}", gold, f"forearm_{side}", arm_obj, loc=(sx, -0.06, 0.86))

    elif kind == "keeper":
        # IL CUSTODE DEL RINTOCCO: Sovereign Final Boss with triple astrolabe halo, cathedral mitre, exposed Memory Heart & Pendulum Scepter
        robe_prof = [(0.74, -0.68), (0.56, -0.28), (0.34, 0.12), (0.26, 0.44)]
        add_part(bm_lathe(robe_prof, 24, scallop_amp=0.05, scallop_freq=10), "SovereignRobe", cloth, "pelvis", arm_obj, loc=(0, 0, 0.72))
        add_part(bm_lathe([(0.75, -0.68), (0.74, -0.62)], 24, cap_bot=False, cap_top=False), "RobeGoldHem", gold, "pelvis", arm_obj, loc=(0, 0, 0.72))
        # Ornate gilded chest carapace with recessed glowing Cuore della Torre
        add_part(bm_lathe([(0.28, -0.22), (0.32, 0.06), (0.24, 0.28)], 18, oval_x=1.10, oval_y=0.88), "SovereignChest", cloth_dark, "chest", arm_obj, loc=(0, 0, 1.42))
        add_part(bm_torus(0.22, 0.025, 22, 8, axis='Y'), "CoreFrame", gold, "chest", arm_obj, loc=(0, -0.22, 1.44))
        add_part(bm_crystal(0.13, 0.30, 8), "MemoryHeart", core_mat, "chest", arm_obj, loc=(0, -0.23, 1.44), smooth=False)
        # Sculpted Golden Face Mask + Twin-Spire Cathedral Mitre
        add_part(bm_sculpted_head(), "GoldenMask", gold, "head", arm_obj, loc=(0, 0, 1.78))
        add_part(bm_box(0.055, 0.02, 0.02, 0.004), "EyeL", core_mat, "head", arm_obj, loc=(0.045, -0.10, 1.79))
        add_part(bm_box(0.055, 0.02, 0.02, 0.004), "EyeR", core_mat, "head", arm_obj, loc=(-0.045, -0.10, 1.79))
        add_part(bm_lathe([(0.22, -0.05), (0.20, 0.14), (0.12, 0.34), (0.02, 0.56)], 14, oval_x=0.85, oval_y=1.1), "CathedralMitre", cloth_dark, "head", arm_obj, loc=(0, 0.02, 1.92))
        add_part(bm_horn(0.38, 0.04, 0.09), "MitreSpireL", gold, "head", arm_obj, loc=(0.11, 0, 2.02))
        add_part(bm_horn(0.38, 0.04, -0.09), "MitreSpireR", gold, "head", arm_obj, loc=(-0.11, 0, 2.02))
        # Monumental Triple Concentric Astrolabe Halo with 8 clock-numeral rays
        add_part(bm_torus(0.68, 0.028, 32, 10, axis='Y'), "HaloOuter", gold, "chest", arm_obj, loc=(0, 0.22, 1.82))
        add_part(bm_torus(0.50, 0.018, 28, 8, axis='Y'), "HaloMid", core_mat, "chest", arm_obj, loc=(0, 0.22, 1.82))
        add_part(bm_torus(0.34, 0.014, 24, 8, axis='Y'), "HaloInner", gold, "chest", arm_obj, loc=(0, 0.22, 1.82))
        for i in range(8):
            a = (i / 8) * math.pi * 2
            rx = math.cos(a) * 0.78
            rz = 1.82 + math.sin(a) * 0.78
            add_part(bm_crystal(0.032, 0.22, 4), f"HaloRay_{i}", core_mat, "chest", arm_obj,
                     loc=(rx, 0.22, rz), rot=(0, math.pi / 2 - a, 0), smooth=False)
        # Sweeping Regal Mantle
        add_part(bm_cloak(0.58, 0.96, 1.38, curve_y=0.30, arch_depth=0.20), "SovereignMantle", cloth, "cape", arm_obj, loc=(0, 0.18, 1.54))
        for side, sx in [("L", 0.38), ("R", -0.38)]:
            s = 1 if side == "L" else -1
            add_part(bm_lathe([(0.16, -0.06), (0.14, 0.08), (0.04, 0.16)], 12), f"KeeperPauldron_{side}", gold, f"shoulder_{side}", arm_obj, loc=(sx, 0, 1.52), rot=(0, math.radians(-20 * s), 0))
            add_part(bm_lathe([(0.065, -0.20), (0.085, 0.20)], 10), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx + 0.02 * s, 0, 1.30))
            add_part(bm_lathe([(0.045, -0.18), (0.065, 0.18)], 10), f"Fore_{side}", gold, f"forearm_{side}", arm_obj, loc=(sx + 0.03 * s, -0.05, 0.94))
        # Tolling Pendulum Scepter in right hand
        sr = (math.radians(74), 0, 0)
        add_part(bm_lathe([(0.028, -0.80), (0.032, 0.85)], 10), "ScepterShaft", gold, "forearm_R", arm_obj, loc=(-0.40, -0.35, 0.98), rot=sr)
        add_part(bm_torus(0.16, 0.022, 22, 8, axis='Y'), "ScepterRing", gold, "forearm_R", arm_obj, loc=(-0.40, -1.24, 1.24), rot=sr)
        add_part(bm_crystal(0.085, 0.22, 6), "ScepterCore", core_mat, "forearm_R", arm_obj, loc=(-0.40, -1.24, 1.24), rot=sr, smooth=False)


CHARACTERS = [
    # Party
    ("elia", "humanoid", {
        "cloth": 0x7e2a2e, "cloth_dark": 0x1d1a24, "accent": 0xd8b15a, "skin": 0xe6c3a0,
        "hair_color": 0x2c1d24, "accessory": "scarf", "weapon": "sword",
        "eye_color": 0xf2d389, "eye_emit": 0.6
    }),
    ("toma", "humanoid", {
        "cloth": 0x2f3e68, "cloth_dark": 0x171b28, "accent": 0x7c9dd8, "skin": 0x8e6b4f,
        "hair_color": 0x1d1c22, "accessory": "hood", "weapon": "shield",
        "eye_color": 0x9ec0f5, "eye_emit": 0.4, "scale": 1.08
    }),
    ("iria", "humanoid", {
        "cloth": 0x255e43, "cloth_dark": 0x162420, "accent": 0xe4b862, "skin": 0xe2bc92,
        "hair_color": 0xc89348, "accessory": "hair", "weapon": "lute",
        "eye_color": 0x7ee0a8, "eye_emit": 0.45, "scale": 0.96
    }),
    # Bosses
    ("echo", "echo", {"cloth": 0x3b2c58, "accent": 0xc28ee8, "accent_emit": 0.75, "floating": True, "scale": 1.18}),
    ("dimenticata", "lament", {"cloth": 0x224c5a, "accent": 0x7ce6e2, "accent_emit": 0.85, "floating": True, "scale": 1.16}),
    ("velma", "painter", {"cloth": 0x2e3148, "accent": 0xdadff2, "accent_emit": 0.55, "scale": 1.18}),
    ("giudice", "judge", {"cloth": 0x523f26, "accent": 0xe8d08e, "accent_emit": 0.7, "scale": 1.24}),
    ("custode", "keeper", {"cloth": 0x221636, "accent": 0xf7d888, "accent_emit": 1.0, "scale": 1.28, "floating": True}),
    # NPCs
    ("npc_renzo", "humanoid", {"cloth": 0x5a4430, "accent": 0xd8b15a, "skin": 0xd4b692, "hair_color": 0x7c7672, "accessory": "hood", "weapon": "lantern"}),
    ("npc_adele", "humanoid", {"cloth": 0x6e4738, "accent": 0xffd98a, "skin": 0xdcb89a, "hair_color": 0x5c3e32, "accessory": "hair", "weapon": "lantern", "scale": 0.93}),
    ("npc_nino", "humanoid", {"cloth": 0x38586c, "accent": 0xe4b862, "skin": 0xe8c9a8, "hair_color": 0x4a3324, "accessory": "scarf", "scale": 0.80}),
    ("npc_cera", "humanoid", {"cloth": 0x624d78, "accent": 0xb8c8e0, "skin": 0xd4b898, "hair_color": 0x3a2e44, "accessory": "scarf", "weapon": "tuning_fork"}),
    ("npc_argo", "humanoid", {"cloth": 0x282d44, "accent": 0xd6dcf0, "skin": 0xc9a87f, "hair_color": 0x2a2428, "accessory": "beret", "scale": 1.04}),
    ("npc_araldo", "humanoid", {"cloth": 0x383d52, "accent": 0xb8af90, "skin": 0xc8a67e, "hair_color": 0x4e4a48, "accessory": "hood", "weapon": "shield"}),
    ("npc_notturno", "humanoid", {"cloth": 0x22283a, "accent": 0x8e9ab4, "skin": 0xb8a284, "hair_color": 0x22242c, "accessory": "hood", "weapon": "lantern", "scale": 1.08}),
    ("npc_sibilla", "humanoid", {"cloth": 0x7e88aa, "accent": 0xe6eaf8, "skin": 0xdfd0ba, "hair_color": 0xd8dce8, "accessory": "hood", "weapon": "staff", "eye_color": 0xe8f0ff, "eye_emit": 1.6}),
]


def export_character(name, kind, cfg):
    clear_scene()
    scale = cfg.get("scale", 1.0)
    arm_obj = create_armature(name + "_Rig", scale=1.0)
    if kind == "humanoid":
        build_humanoid_body(arm_obj, cfg)
    else:
        build_boss_body(arm_obj, kind, cfg)

    if scale != 1.0:
        arm_obj.scale = Vector((scale, scale, scale))

    build_animations(arm_obj, is_floating=cfg.get("floating", False), weapon=cfg.get("weapon"))

    out_path = os.path.join(OUT_DIR, f"{name}.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_animations=True,
        export_nla_strips=True,
        export_yup=True,
        export_apply=False,
    )
    print(f"Exported {out_path}")


if __name__ == "__main__":
    for name, kind, cfg in CHARACTERS:
        export_character(name, kind, cfg)
    print("ALL_CHARACTERS_DONE")

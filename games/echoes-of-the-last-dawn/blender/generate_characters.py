"""
Generate stylized, rigged, and animated .glb character models for
Echoes of the Last Dawn (L'Ultimo Rintocco) using Blender 5.3+.

Usage:
  blender --background --python generate_characters.py
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models", "characters"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, color, roughness=0.72, metallic=0.05, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def hex_rgb(h):
    return (
        ((h >> 16) & 0xFF) / 255.0,
        ((h >> 8) & 0xFF) / 255.0,
        (h & 0xFF) / 255.0,
    )


def add_part(bm_fn, name, mat, bone_name, arm_obj, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bm_fn(bm)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    if mat:
        obj.data.materials.append(mat)

    # Apply transforms so vertex positions are in armature space, then bind to bone
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    obj.select_set(False)

    # Assign all vertices to the target bone's vertex group
    vg = obj.vertex_groups.new(name=bone_name)
    vg.add(list(range(len(obj.data.vertices))), 1.0, 'REPLACE')

    mod = obj.modifiers.new(name="Armature", type='ARMATURE')
    mod.object = arm_obj
    obj.parent = arm_obj
    return obj


def bm_box(sx, sy, sz, bevel=0.02):
    def fn(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    return fn


def bm_taper_cyl(r_bot, r_top, height, segs=10):
    def fn(bm):
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=r_bot, radius2=r_top, depth=height
        )
    return fn


def bm_sphere(rx, ry, rz, segs=10, rings=8):
    def fn(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    return fn


def bm_torus(major_r, minor_r, segs=20, minor_segs=8):
    def fn(bm):
        verts_ring = []
        for i in range(segs):
            a = (i / segs) * math.pi * 2
            ca, sa = math.cos(a), math.sin(a)
            ring = []
            for j in range(minor_segs):
                b = (j / minor_segs) * math.pi * 2
                r = major_r + minor_r * math.cos(b)
                z = minor_r * math.sin(b)
                v = bm.verts.new((r * ca, z, r * sa))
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
    pelvis = add_bone("pelvis", (0, 0, 0.82), (0, 0, 0.96), root)
    spine = add_bone("spine", (0, 0, 0.96), (0, 0, 1.24), pelvis, True)
    chest = add_bone("chest", (0, 0, 1.24), (0, 0, 1.50), spine, True)
    head = add_bone("head", (0, 0, 1.50), (0, 0, 1.82), chest, True)

    cape = add_bone("cape", (0, 0.12, 1.44), (0, 0.25, 0.65), chest)

    # Arms (character faces -Y in Blender -> +Z in glTF)
    # Left is +X, Right is -X when facing -Y
    sh_l = add_bone("shoulder_L", (0.14, 0, 1.42), (0.24, 0, 1.40), chest)
    ua_l = add_bone("upper_arm_L", (0.24, 0, 1.40), (0.27, 0, 1.12), sh_l, True)
    fa_l = add_bone("forearm_L", (0.27, 0, 1.12), (0.28, -0.04, 0.86), ua_l, True)

    sh_r = add_bone("shoulder_R", (-0.14, 0, 1.42), (-0.24, 0, 1.40), chest)
    ua_r = add_bone("upper_arm_R", (-0.24, 0, 1.40), (-0.27, 0, 1.12), sh_r, True)
    fa_r = add_bone("forearm_R", (-0.27, 0, 1.12), (-0.28, -0.04, 0.86), ua_r, True)

    # Legs
    th_l = add_bone("thigh_L", (0.11, 0, 0.82), (0.11, 0, 0.44), pelvis)
    sn_l = add_bone("shin_L", (0.11, 0, 0.44), (0.11, 0, 0.08), th_l, True)

    th_r = add_bone("thigh_R", (-0.11, 0, 0.82), (-0.11, 0, 0.44), pelvis)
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


def build_animations(arm_obj, is_floating=False):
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

    # 1. Idle (1..49, seamless loop)
    act = new_action("Idle")
    for f, p in [(1, 0.0), (13, 0.5), (25, 1.0), (37, 0.5), (49, 0.0)]:
        reset_pose(arm_obj)
        bob = (0.04 if is_floating else 0.015) * (p * 2 - 1)
        set_pose_loc(arm_obj, "pelvis", 0, 0, bob)
        set_pose_rot(arm_obj, "chest", rx=2.5 * p, ry=1.5 * (p - 0.5))
        set_pose_rot(arm_obj, "head", rx=-2.0 * p)
        set_pose_rot(arm_obj, "upper_arm_L", rx=4 * p, ry=5)
        set_pose_rot(arm_obj, "upper_arm_R", rx=4 * p, ry=-5)
        set_pose_rot(arm_obj, "forearm_L", rx=-10 - 4 * p)
        set_pose_rot(arm_obj, "forearm_R", rx=-10 - 4 * p)
        set_pose_rot(arm_obj, "cape", rx=5 + 6 * p)
        key_all(arm_obj, f)
    actions.append((act, 1, 49))

    # 2. Walk (1..25, seamless loop)
    act = new_action("Walk")
    walk_frames = [
        (1,  0,   0.00,  28, -24, -22,  10, -20,  20),
        (7,  1,   0.03,   0,  -5,  10, -25,   0,   0),
        (13, 0,   0.00, -24,  28,  10, -22,  20, -20),
        (19, -1,  0.03,  -5,   0, -25,  10,   0,   0),
        (25, 0,   0.00,  28, -24, -22,  10, -20,  20),
    ]
    for f, twist, bob, tl, tr, sl, sr, al, ar in walk_frames:
        reset_pose(arm_obj)
        set_pose_loc(arm_obj, "pelvis", 0, 0, bob)
        set_pose_rot(arm_obj, "pelvis", rz=twist * 5)
        set_pose_rot(arm_obj, "chest", rx=6, rz=-twist * 6)
        if not is_floating:
            set_pose_rot(arm_obj, "thigh_L", rx=tl)
            set_pose_rot(arm_obj, "thigh_R", rx=tr)
            set_pose_rot(arm_obj, "shin_L", rx=sl)
            set_pose_rot(arm_obj, "shin_R", rx=sr)
        set_pose_rot(arm_obj, "upper_arm_L", rx=al, ry=6)
        set_pose_rot(arm_obj, "upper_arm_R", rx=ar, ry=-6)
        set_pose_rot(arm_obj, "forearm_L", rx=-22)
        set_pose_rot(arm_obj, "forearm_R", rx=-22)
        set_pose_rot(arm_obj, "cape", rx=18 + abs(twist) * 8)
        key_all(arm_obj, f)
    actions.append((act, 1, 25))

    # 3. Attack (1..21)
    act = new_action("Attack")
    # Frame 1: neutral
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    # Frame 6: wind-up
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0.08, -0.04)
    set_pose_rot(arm_obj, "spine", rx=-10, rz=-22)
    set_pose_rot(arm_obj, "chest", rx=-12, rz=-18)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-75, ry=-35)
    set_pose_rot(arm_obj, "forearm_R", rx=-35)
    set_pose_rot(arm_obj, "upper_arm_L", rx=25, ry=20)
    set_pose_rot(arm_obj, "cape", rx=25)
    key_all(arm_obj, 6)
    # Frame 11: strike forward lunge
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, -0.32, -0.06)
    set_pose_rot(arm_obj, "spine", rx=18, rz=24)
    set_pose_rot(arm_obj, "chest", rx=20, rz=22)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-110, ry=25)
    set_pose_rot(arm_obj, "forearm_R", rx=-10)
    set_pose_rot(arm_obj, "upper_arm_L", rx=-25, ry=15)
    set_pose_rot(arm_obj, "thigh_L", rx=24)
    set_pose_rot(arm_obj, "thigh_R", rx=-24)
    set_pose_rot(arm_obj, "cape", rx=38)
    key_all(arm_obj, 11)
    # Frame 21: recover
    reset_pose(arm_obj)
    key_all(arm_obj, 21)
    actions.append((act, 1, 21))

    # 4. Cast (1..25)
    act = new_action("Cast")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0, 0.06)
    set_pose_rot(arm_obj, "chest", rx=-10)
    set_pose_rot(arm_obj, "head", rx=-14)
    set_pose_rot(arm_obj, "upper_arm_L", rx=-125, ry=22)
    set_pose_rot(arm_obj, "upper_arm_R", rx=-125, ry=-22)
    set_pose_rot(arm_obj, "forearm_L", rx=-20)
    set_pose_rot(arm_obj, "forearm_R", rx=-20)
    set_pose_rot(arm_obj, "cape", rx=22)
    key_all(arm_obj, 10)
    key_all(arm_obj, 16)
    reset_pose(arm_obj)
    key_all(arm_obj, 25)
    actions.append((act, 1, 25))

    # 5. Hit (1..15)
    act = new_action("Hit")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0.14, -0.04)
    set_pose_rot(arm_obj, "spine", rx=-20, rz=10)
    set_pose_rot(arm_obj, "head", rx=-22)
    set_pose_rot(arm_obj, "upper_arm_L", rx=25, ry=30)
    set_pose_rot(arm_obj, "upper_arm_R", rx=25, ry=-30)
    set_pose_rot(arm_obj, "cape", rx=-15)
    key_all(arm_obj, 5)
    reset_pose(arm_obj)
    key_all(arm_obj, 15)
    actions.append((act, 1, 15))

    # 6. KO (1..24)
    act = new_action("KO")
    reset_pose(arm_obj)
    key_all(arm_obj, 1)
    reset_pose(arm_obj)
    set_pose_loc(arm_obj, "pelvis", 0, 0.1, -0.58)
    set_pose_rot(arm_obj, "pelvis", rx=-78, rz=18)
    set_pose_rot(arm_obj, "spine", rx=-15)
    set_pose_rot(arm_obj, "head", rx=25)
    set_pose_rot(arm_obj, "upper_arm_L", rx=30, ry=45)
    set_pose_rot(arm_obj, "upper_arm_R", rx=20, ry=-45)
    set_pose_rot(arm_obj, "thigh_L", rx=15)
    set_pose_rot(arm_obj, "thigh_R", rx=25)
    key_all(arm_obj, 20)
    key_all(arm_obj, 24)
    actions.append((act, 1, 24))

    bpy.ops.object.mode_set(mode='OBJECT')

    # Push all actions to NLA tracks so glTF exports every clip cleanly
    arm_obj.animation_data.action = None
    for act, s, e in actions:
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, int(s), act)
        strip.name = act.name


def build_humanoid_body(arm_obj, cfg):
    cloth = make_mat("Cloth", hex_rgb(cfg["cloth"]), roughness=0.78)
    accent = make_mat("Accent", hex_rgb(cfg["accent"]), roughness=0.45, metallic=0.35)
    skin = make_mat("Skin", hex_rgb(cfg.get("skin", 0xe3c09b)), roughness=0.65)
    dark = make_mat("Dark", hex_rgb(0x161924), roughness=0.85)
    eye_col = cfg.get("eye_color", 0x1a1e2e)
    eye_emit = cfg.get("eye_emit", 0.3)
    eyes = make_mat("Eyes", hex_rgb(eye_col), roughness=0.2, emission=hex_rgb(eye_col), emission_strength=eye_emit)

    # Legs & boots
    for side, sx in [("L", 0.11), ("R", -0.11)]:
        add_part(bm_taper_cyl(0.068, 0.058, 0.38, 8), f"Thigh_{side}", dark, f"thigh_{side}", arm_obj, loc=(sx, 0, 0.63))
        add_part(bm_taper_cyl(0.055, 0.068, 0.36, 8), f"Shin_{side}", dark, f"shin_{side}", arm_obj, loc=(sx, 0, 0.25))
        add_part(bm_box(0.11, 0.19, 0.08, 0.015), f"Foot_{side}", dark, f"shin_{side}", arm_obj, loc=(sx, -0.04, 0.04))

    # Pelvis & waist coat
    add_part(bm_taper_cyl(0.22, 0.17, 0.26, 10), "CoatTail", cloth, "pelvis", arm_obj, loc=(0, 0, 0.78))
    add_part(bm_box(0.32, 0.21, 0.08, 0.015), "Belt", accent, "pelvis", arm_obj, loc=(0, 0, 0.92))

    # Torso & Chest
    add_part(bm_taper_cyl(0.16, 0.19, 0.30, 10), "Torso", cloth, "spine", arm_obj, loc=(0, 0, 1.10))
    add_part(bm_taper_cyl(0.19, 0.15, 0.28, 10), "Chest", cloth, "chest", arm_obj, loc=(0, 0, 1.37))

    # Arms
    for side, sx in [("L", 0.25), ("R", -0.25)]:
        add_part(bm_sphere(0.075, 0.075, 0.075, 8, 6), f"Shoulder_{side}", accent, f"shoulder_{side}", arm_obj, loc=(sx, 0, 1.40))
        add_part(bm_taper_cyl(0.055, 0.048, 0.28, 8), f"UpperArm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx + (0.02 if side == "L" else -0.02), 0, 1.25))
        add_part(bm_taper_cyl(0.046, 0.038, 0.26, 8), f"Forearm_{side}", cloth, f"forearm_{side}", arm_obj, loc=(sx + (0.03 if side == "L" else -0.03), -0.02, 0.99))
        add_part(bm_sphere(0.042, 0.042, 0.05, 8, 6), f"Hand_{side}", skin, f"forearm_{side}", arm_obj, loc=(sx + (0.03 if side == "L" else -0.03), -0.04, 0.85))

    # Head & Eyes
    add_part(bm_box(0.22, 0.22, 0.25, 0.04), "Head", skin, "head", arm_obj, loc=(0, 0, 1.65))
    add_part(bm_box(0.045, 0.025, 0.035, 0.005), "Eye_L", eyes, "head", arm_obj, loc=(0.055, -0.11, 1.66))
    add_part(bm_box(0.045, 0.025, 0.035, 0.005), "Eye_R", eyes, "head", arm_obj, loc=(-0.055, -0.11, 1.66))

    # Accessories
    acc_type = cfg.get("accessory", "none")
    if acc_type == "scarf":
        add_part(bm_taper_cyl(0.17, 0.16, 0.11, 10), "ScarfCollar", accent, "chest", arm_obj, loc=(0, 0, 1.49))
        add_part(bm_box(0.14, 0.04, 0.52, 0.01), "ScarfTail", accent, "cape", arm_obj, loc=(0.04, 0.18, 1.22), rot=(math.radians(-12), 0, 0))
    elif acc_type == "hood":
        add_part(bm_sphere(0.16, 0.17, 0.18, 10, 8), "Hood", cloth, "head", arm_obj, loc=(0, 0.02, 1.68))
        add_part(bm_box(0.30, 0.04, 0.68, 0.01), "Cloak", cloth, "cape", arm_obj, loc=(0, 0.16, 1.12), rot=(math.radians(-10), 0, 0))
    elif acc_type == "hair":
        add_part(bm_sphere(0.14, 0.14, 0.14, 10, 8), "HairTop", accent, "head", arm_obj, loc=(0, 0.02, 1.72))
        add_part(bm_taper_cyl(0.08, 0.02, 0.36, 8), "Ponytail", accent, "cape", arm_obj, loc=(0, 0.16, 1.50), rot=(math.radians(-18), 0, 0))

    # Weapons / Props
    weapon = cfg.get("weapon")
    if weapon == "sword":
        blade_mat = make_mat("Blade", hex_rgb(0xd4af5a), roughness=0.25, metallic=0.85, emission=hex_rgb(0xf2d389), emission_strength=0.45)
        hilt_mat = make_mat("Hilt", hex_rgb(0x23263a), roughness=0.5, metallic=0.7)
        add_part(bm_box(0.04, 0.04, 0.22, 0.005), "SwordHilt", hilt_mat, "forearm_R", arm_obj, loc=(-0.28, -0.10, 0.85), rot=(math.radians(80), 0, 0))
        add_part(bm_box(0.14, 0.03, 0.03, 0.005), "SwordGuard", blade_mat, "forearm_R", arm_obj, loc=(-0.28, -0.20, 0.87), rot=(math.radians(80), 0, 0))
        add_part(bm_box(0.035, 0.018, 0.72, 0.004), "SwordBlade", blade_mat, "forearm_R", arm_obj, loc=(-0.28, -0.56, 0.93), rot=(math.radians(80), 0, 0))
    elif weapon == "shield":
        sh_mat = make_mat("Shield", hex_rgb(0x2a3352), roughness=0.4, metallic=0.65)
        trim_mat = make_mat("ShieldTrim", hex_rgb(0xd4af5a), roughness=0.3, metallic=0.85)
        add_part(bm_box(0.08, 0.42, 0.62, 0.015), "ShieldBody", sh_mat, "forearm_L", arm_obj, loc=(0.35, -0.06, 0.98))
        add_part(bm_box(0.09, 0.16, 0.16, 0.01), "ShieldBoss", trim_mat, "forearm_L", arm_obj, loc=(0.36, -0.06, 0.98))
    elif weapon == "lute":
        wood_mat = make_mat("LuteWood", hex_rgb(0x6b442a), roughness=0.55)
        glow_mat = make_mat("LuteStrings", hex_rgb(0xf2d389), roughness=0.2, emission=hex_rgb(0xf2d389), emission_strength=1.2)
        add_part(bm_sphere(0.14, 0.06, 0.18, 10, 8), "LuteBody", wood_mat, "forearm_L", arm_obj, loc=(0.14, -0.18, 0.95), rot=(0, math.radians(25), 0))
        add_part(bm_box(0.04, 0.025, 0.36, 0.005), "LuteNeck", wood_mat, "forearm_L", arm_obj, loc=(0.24, -0.18, 1.15), rot=(0, math.radians(25), 0))
        add_part(bm_box(0.06, 0.01, 0.24, 0.002), "LuteStrings", glow_mat, "forearm_L", arm_obj, loc=(0.15, -0.22, 0.98), rot=(0, math.radians(25), 0))
    elif weapon == "lantern":
        lan_mat = make_mat("Lantern", hex_rgb(0xffd98a), roughness=0.2, emission=hex_rgb(0xffb24d), emission_strength=2.2)
        frame_mat = make_mat("LanternFrame", hex_rgb(0x2a2622), roughness=0.5, metallic=0.8)
        add_part(bm_box(0.10, 0.10, 0.14, 0.01), "LanternCore", lan_mat, "forearm_R", arm_obj, loc=(-0.28, -0.12, 0.72))
        add_part(bm_box(0.12, 0.12, 0.03, 0.005), "LanternTop", frame_mat, "forearm_R", arm_obj, loc=(-0.28, -0.12, 0.80))
    elif weapon == "tuning_fork":
        fork_mat = make_mat("TuningFork", hex_rgb(0xb7c4d8), roughness=0.25, metallic=0.9)
        add_part(bm_box(0.025, 0.025, 0.25, 0.005), "ForkStem", fork_mat, "forearm_R", arm_obj, loc=(-0.28, -0.08, 0.95))
        add_part(bm_box(0.10, 0.025, 0.025, 0.005), "ForkCross", fork_mat, "forearm_R", arm_obj, loc=(-0.28, -0.08, 1.07))
        add_part(bm_box(0.02, 0.02, 0.20, 0.004), "ForkProngL", fork_mat, "forearm_R", arm_obj, loc=(-0.24, -0.08, 1.18))
        add_part(bm_box(0.02, 0.02, 0.20, 0.004), "ForkProngR", fork_mat, "forearm_R", arm_obj, loc=(-0.32, -0.08, 1.18))


def build_boss_body(arm_obj, kind, cfg):
    cloth = make_mat("BossCloth", hex_rgb(cfg["cloth"]), roughness=0.7)
    accent = make_mat("BossAccent", hex_rgb(cfg["accent"]), roughness=0.35, metallic=0.45,
                      emission=hex_rgb(cfg["accent"]), emission_strength=cfg.get("accent_emit", 0.3))
    dark = make_mat("BossDark", hex_rgb(0x11141f), roughness=0.8)
    core_mat = make_mat("BossCore", hex_rgb(cfg["accent"]), roughness=0.15,
                        emission=hex_rgb(cfg["accent"]), emission_strength=2.4)

    if kind == "echo":
        # Spectral armored sentinel
        add_part(bm_taper_cyl(0.45, 0.22, 1.15, 10), "Robe", cloth, "pelvis", arm_obj, loc=(0, 0, 0.65))
        add_part(bm_taper_cyl(0.24, 0.20, 0.45, 10), "Chest", cloth, "chest", arm_obj, loc=(0, 0, 1.35))
        add_part(bm_box(0.24, 0.24, 0.28, 0.03), "Helm", dark, "head", arm_obj, loc=(0, 0, 1.70))
        add_part(bm_taper_cyl(0.05, 0.01, 0.26, 6), "HornL", accent, "head", arm_obj, loc=(0.12, 0, 1.88), rot=(0, math.radians(-18), 0))
        add_part(bm_taper_cyl(0.05, 0.01, 0.26, 6), "HornR", accent, "head", arm_obj, loc=(-0.12, 0, 1.88), rot=(0, math.radians(18), 0))
        add_part(bm_box(0.06, 0.03, 0.03, 0.005), "VisorL", core_mat, "head", arm_obj, loc=(0.06, -0.12, 1.71))
        add_part(bm_box(0.06, 0.03, 0.03, 0.005), "VisorR", core_mat, "head", arm_obj, loc=(-0.06, -0.12, 1.71))
        for side, sx in [("L", 0.30), ("R", -0.30)]:
            add_part(bm_taper_cyl(0.07, 0.05, 0.36, 8), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.24))
            add_part(bm_taper_cyl(0.05, 0.03, 0.32, 8), f"Fore_{side}", dark, f"forearm_{side}", arm_obj, loc=(sx, -0.04, 0.94))
        add_part(bm_box(0.05, 0.025, 1.05, 0.005), "EchoBlade", core_mat, "forearm_R", arm_obj, loc=(-0.32, -0.45, 0.96), rot=(math.radians(78), 0, 0))

    elif kind == "lament":
        # Floating weeping veiled figure
        add_part(bm_taper_cyl(0.50, 0.20, 1.25, 12), "Shroud", cloth, "pelvis", arm_obj, loc=(0, 0, 0.72))
        add_part(bm_taper_cyl(0.22, 0.16, 0.42, 10), "Torso", cloth, "chest", arm_obj, loc=(0, 0, 1.38))
        add_part(bm_taper_cyl(0.32, 0.08, 0.65, 10), "Veil", accent, "head", arm_obj, loc=(0, 0.05, 1.78))
        add_part(bm_sphere(0.07, 0.07, 0.10, 8, 6), "TearCore", core_mat, "chest", arm_obj, loc=(0, -0.18, 1.38))
        for side, sx in [("L", 0.26), ("R", -0.26)]:
            add_part(bm_taper_cyl(0.05, 0.03, 0.45, 8), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.24))
            add_part(bm_taper_cyl(0.035, 0.015, 0.38, 8), f"Claw_{side}", accent, f"forearm_{side}", arm_obj, loc=(sx, -0.05, 0.90))

    elif kind == "painter":
        # Tall Chiaroscuro Master
        add_part(bm_taper_cyl(0.52, 0.24, 1.20, 12), "Robe", cloth, "pelvis", arm_obj, loc=(0, 0, 0.65))
        add_part(bm_taper_cyl(0.36, 0.18, 0.55, 10), "Mantle", accent, "chest", arm_obj, loc=(0, 0, 1.38))
        add_part(bm_box(0.22, 0.22, 0.25, 0.03), "MaskFace", make_mat("Porcelain", hex_rgb(0xdcdde8), 0.3), "head", arm_obj, loc=(0, 0, 1.68))
        add_part(bm_taper_cyl(0.42, 0.38, 0.05, 12), "HatBrim", dark, "head", arm_obj, loc=(0, 0, 1.82), rot=(math.radians(8), math.radians(-10), 0))
        add_part(bm_taper_cyl(0.20, 0.12, 0.24, 10), "HatCrown", dark, "head", arm_obj, loc=(0, 0, 1.94), rot=(math.radians(8), math.radians(-10), 0))
        for side, sx in [("L", 0.28), ("R", -0.28)]:
            add_part(bm_taper_cyl(0.06, 0.04, 0.34, 8), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.26))
        # Palette & Brush-Lance
        add_part(bm_taper_cyl(0.22, 0.22, 0.03, 12), "Palette", accent, "forearm_L", arm_obj, loc=(0.34, -0.15, 0.98), rot=(math.radians(70), 0, 0))
        add_part(bm_taper_cyl(0.025, 0.02, 1.25, 8), "BrushShaft", make_mat("Wood", hex_rgb(0x8a6440), 0.6), "forearm_R", arm_obj, loc=(-0.32, -0.35, 0.98), rot=(math.radians(75), 0, 0))
        add_part(bm_taper_cyl(0.06, 0.005, 0.22, 8), "BrushTip", core_mat, "forearm_R", arm_obj, loc=(-0.32, -0.98, 1.14), rot=(math.radians(75), 0, 0))

    elif kind == "judge":
        # Living Bronze Bell-Golem
        bronze = make_mat("Bronze", hex_rgb(0x6e5534), roughness=0.35, metallic=0.8)
        gold = make_mat("BronzeRim", hex_rgb(0xd4c48a), roughness=0.25, metallic=0.9)
        add_part(bm_taper_cyl(0.14, 0.12, 0.55, 8), "PillarL", bronze, "thigh_L", arm_obj, loc=(0.20, 0, 0.35))
        add_part(bm_taper_cyl(0.14, 0.12, 0.55, 8), "PillarR", bronze, "thigh_R", arm_obj, loc=(-0.20, 0, 0.35))
        add_part(bm_taper_cyl(0.58, 0.32, 1.05, 14), "BellBody", bronze, "chest", arm_obj, loc=(0, 0, 1.25))
        add_part(bm_taper_cyl(0.64, 0.60, 0.12, 14), "BellRim", gold, "chest", arm_obj, loc=(0, 0, 0.74))
        add_part(bm_sphere(0.18, 0.18, 0.18, 10, 8), "BellClapper", core_mat, "pelvis", arm_obj, loc=(0, -0.15, 0.78))
        for side, sx in [("L", 0.50), ("R", -0.50)]:
            add_part(bm_box(0.14, 0.14, 0.42, 0.02), f"GolemArm_{side}", bronze, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.32))
            add_part(bm_box(0.16, 0.16, 0.40, 0.02), f"GolemFist_{side}", gold, f"forearm_{side}", arm_obj, loc=(sx, -0.05, 0.90))

    elif kind == "keeper":
        # Il Custode del Rintocco — Regal final boss
        add_part(bm_taper_cyl(0.64, 0.24, 1.35, 14), "KeeperRobe", cloth, "pelvis", arm_obj, loc=(0, 0, 0.68))
        add_part(bm_taper_cyl(0.28, 0.22, 0.46, 12), "KeeperChest", cloth, "chest", arm_obj, loc=(0, 0, 1.42))
        add_part(bm_sphere(0.16, 0.16, 0.16, 12, 10), "MemoryCore", core_mat, "chest", arm_obj, loc=(0, -0.22, 1.44))
        add_part(bm_taper_cyl(0.22, 0.06, 0.45, 10), "MiterHood", dark, "head", arm_obj, loc=(0, 0, 1.84))
        add_part(bm_torus(0.52, 0.03, 24, 8), "GoldenHalo", core_mat, "chest", arm_obj, loc=(0, 0.18, 1.75))
        for side, sx in [("L", 0.34), ("R", -0.34)]:
            add_part(bm_taper_cyl(0.08, 0.05, 0.42, 8), f"Arm_{side}", cloth, f"upper_arm_{side}", arm_obj, loc=(sx, 0, 1.32))
            add_part(bm_taper_cyl(0.06, 0.03, 0.38, 8), f"Fore_{side}", accent, f"forearm_{side}", arm_obj, loc=(sx, -0.05, 0.96))


CHARACTERS = [
    # Party
    ("elia", "humanoid", {"cloth": 0x7a3030, "accent": 0xd4af5a, "skin": 0xe3c09b, "accessory": "scarf", "weapon": "sword", "eye_color": 0xd4af5a, "eye_emit": 0.4}),
    ("toma", "humanoid", {"cloth": 0x3b4a77, "accent": 0x6d8fd1, "skin": 0x8a6a4f, "accessory": "hood", "weapon": "shield", "scale": 1.06}),
    ("iria", "humanoid", {"cloth": 0x2f6b4a, "accent": 0xe0b45f, "skin": 0xdeb887, "accessory": "hair", "weapon": "lute", "scale": 0.96}),
    # Bosses
    ("echo", "echo", {"cloth": 0x4a3a63, "accent": 0xb78ad4, "accent_emit": 0.5, "floating": True}),
    ("dimenticata", "lament", {"cloth": 0x2f5f6b, "accent": 0x7ad4d0, "accent_emit": 0.6, "floating": True}),
    ("velma", "painter", {"cloth": 0x3a3f55, "accent": 0xcfd4e6, "accent_emit": 0.35, "scale": 1.08}),
    ("giudice", "judge", {"cloth": 0x4a3a28, "accent": 0xd4c48a, "accent_emit": 0.5, "scale": 1.15}),
    ("custode", "keeper", {"cloth": 0x241b33, "accent": 0xf2d389, "accent_emit": 0.8, "scale": 1.18, "floating": True}),
    # NPCs
    ("npc_renzo", "humanoid", {"cloth": 0x5a4632, "accent": 0xd4af5a, "skin": 0xd3b794, "accessory": "hood", "weapon": "lantern"}),
    ("npc_adele", "humanoid", {"cloth": 0x6b4a3a, "accent": 0xffd98a, "skin": 0xd9b89a, "accessory": "hair", "weapon": "lantern", "scale": 0.92}),
    ("npc_nino", "humanoid", {"cloth": 0x3f5a6b, "accent": 0xe0b45f, "skin": 0xe8c9a8, "accessory": "hair", "scale": 0.78}),
    ("npc_cera", "humanoid", {"cloth": 0x6a5a7a, "accent": 0xb7c4d8, "skin": 0xd3b794, "accessory": "scarf", "weapon": "tuning_fork"}),
    ("npc_argo", "humanoid", {"cloth": 0x2b2f45, "accent": 0xcfd4e6, "skin": 0xc9a87f, "accessory": "scarf", "scale": 1.04}),
    ("npc_araldo", "humanoid", {"cloth": 0x3a3f55, "accent": 0xb0a88a, "skin": 0xc9a87f, "accessory": "hood"}),
    ("npc_notturno", "humanoid", {"cloth": 0x2a2f3f, "accent": 0x8a93a8, "skin": 0xb8a284, "accessory": "hood", "weapon": "lantern", "scale": 1.08}),
    ("npc_sibilla", "humanoid", {"cloth": 0x8a93b0, "accent": 0xdfe2f0, "skin": 0xdccbb0, "accessory": "hood", "eye_color": 0xdfe2f0, "eye_emit": 1.2}),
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

    build_animations(arm_obj, is_floating=cfg.get("floating", False))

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

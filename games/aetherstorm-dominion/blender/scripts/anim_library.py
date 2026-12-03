import bpy
import math
from mathutils import Euler


def _clear_pose(arm_obj):
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)


def _key(arm_obj, frame, bone_rotations, bone_locs=None):
    for bname, rot_deg in bone_rotations.items():
        pb = arm_obj.pose.bones.get(bname)
        if pb:
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = Euler(
                (math.radians(rot_deg[0]), math.radians(rot_deg[1]), math.radians(rot_deg[2])),
                "XYZ",
            )
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
    if bone_locs:
        for bname, loc in bone_locs.items():
            pb = arm_obj.pose.bones.get(bname)
            if pb:
                pb.location = loc
                pb.keyframe_insert(data_path="location", frame=frame)


def _push_nla_action(arm_obj, action_name, end_frame, build_fn):
    if not arm_obj.animation_data:
        arm_obj.animation_data_create()
    action = bpy.data.actions.new(name=action_name)
    arm_obj.animation_data.action = action
    _clear_pose(arm_obj)
    build_fn(arm_obj)
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = action_name
    strip = track.strips.new(action_name, 1, action)
    strip.frame_end = end_frame
    arm_obj.animation_data.action = None
    _clear_pose(arm_obj)


def apply_humanoid_animations(arm_obj):
    bpy.context.scene.render.fps = 24
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    def anim_idle(a):
        _key(a, 1, {"Chest": (2, 0, 0), "UpperArm_L": (8, 0, 10), "UpperArm_R": (10, 0, -10)})
        _key(a, 16, {"Chest": (5, 0, 0), "UpperArm_L": (10, 0, 12), "UpperArm_R": (12, 0, -12)})
        _key(a, 32, {"Chest": (2, 0, 0), "UpperArm_L": (8, 0, 10), "UpperArm_R": (10, 0, -10)})

    def anim_run(a):
        _key(a, 1, {
            "Chest": (14, 0, 6),
            "Thigh_L": (-36, 0, 0), "Shin_L": (42, 0, 0),
            "Thigh_R": (32, 0, 0), "Shin_R": (12, 0, 0),
            "UpperArm_L": (28, 0, 10), "UpperArm_R": (-24, 0, -10),
        }, {"Pelvis": (0, 0, -0.04)})
        _key(a, 9, {
            "Chest": (14, 0, -6),
            "Thigh_L": (32, 0, 0), "Shin_L": (12, 0, 0),
            "Thigh_R": (-36, 0, 0), "Shin_R": (42, 0, 0),
            "UpperArm_L": (-24, 0, 10), "UpperArm_R": (28, 0, -10),
        }, {"Pelvis": (0, 0, 0.02)})
        _key(a, 17, {
            "Chest": (14, 0, 6),
            "Thigh_L": (-36, 0, 0), "Shin_L": (42, 0, 0),
            "Thigh_R": (32, 0, 0), "Shin_R": (12, 0, 0),
            "UpperArm_L": (28, 0, 10), "UpperArm_R": (-24, 0, -10),
        }, {"Pelvis": (0, 0, -0.04)})

    def anim_shoot(a):
        _key(a, 1, {
            "Chest": (6, 0, -14),
            "UpperArm_R": (-68, 0, -10), "Forearm_R": (-22, 0, 0),
            "UpperArm_L": (-58, 0, 26), "Forearm_L": (-35, 0, 0),
        })
        _key(a, 4, {
            "Chest": (2, 0, -14),
            "UpperArm_R": (-78, 0, -10), "Forearm_R": (-16, 0, 0),
            "UpperArm_L": (-64, 0, 26), "Forearm_L": (-30, 0, 0),
        })
        _key(a, 10, {
            "Chest": (6, 0, -14),
            "UpperArm_R": (-68, 0, -10), "Forearm_R": (-22, 0, 0),
            "UpperArm_L": (-58, 0, 26), "Forearm_L": (-35, 0, 0),
        })

    def anim_shoot_cover(a):
        _key(a, 1, {
            "Pelvis": (18, 0, 0), "Chest": (14, 0, -10),
            "Thigh_L": (-48, 0, 0), "Shin_L": (62, 0, 0),
            "Thigh_R": (-24, 0, 0), "Shin_R": (46, 0, 0),
            "UpperArm_R": (-64, 0, -10), "UpperArm_L": (-56, 0, 22),
        }, {"Pelvis": (0, 0, -0.26)})
        _key(a, 6, {
            "Pelvis": (18, 0, 0), "Chest": (10, 0, -10),
            "UpperArm_R": (-72, 0, -10), "UpperArm_L": (-62, 0, 22),
        }, {"Pelvis": (0, 0, -0.26)})
        _key(a, 12, {
            "Pelvis": (18, 0, 0), "Chest": (14, 0, -10),
            "UpperArm_R": (-64, 0, -10), "UpperArm_L": (-56, 0, 22),
        }, {"Pelvis": (0, 0, -0.26)})

    def anim_melee(a):
        _key(a, 1, {"Chest": (-10, 0, 24), "UpperArm_R": (-110, 0, -30), "UpperArm_L": (-35, 0, 25)})
        _key(a, 7, {"Chest": (26, 0, -34), "UpperArm_R": (-18, 0, 18), "UpperArm_L": (20, 0, 32)})
        _key(a, 14, {"Chest": (4, 0, 0), "UpperArm_R": (-35, 0, -10), "UpperArm_L": (-20, 0, 18)})

    def anim_capture(a):
        _key(a, 1, {"Chest": (16, 0, 0), "UpperArm_L": (-45, 0, 15), "UpperArm_R": (-45, 0, -15)})
        _key(a, 12, {"Chest": (22, 0, 0), "UpperArm_L": (-60, 0, 10), "UpperArm_R": (-60, 0, -10)})
        _key(a, 24, {"Chest": (16, 0, 0), "UpperArm_L": (-45, 0, 15), "UpperArm_R": (-45, 0, -15)})

    def anim_suppressed(a):
        _key(a, 1, {
            "Pelvis": (24, 0, 0), "Chest": (28, 0, 0), "Head": (-18, 0, 0),
            "Thigh_L": (-58, 0, 0), "Shin_L": (78, 0, 0),
            "Thigh_R": (-54, 0, 0), "Shin_R": (72, 0, 0),
            "UpperArm_L": (-55, 0, 35), "UpperArm_R": (-55, 0, -35),
        }, {"Pelvis": (0, 0, -0.38)})
        _key(a, 12, {
            "Pelvis": (26, 0, 4), "Chest": (32, 0, -4), "Head": (-22, 0, 8),
        }, {"Pelvis": (0, 0, -0.40)})
        _key(a, 24, {
            "Pelvis": (24, 0, 0), "Chest": (28, 0, 0), "Head": (-18, 0, 0),
        }, {"Pelvis": (0, 0, -0.38)})

    def anim_death(a):
        _key(a, 1, {"Pelvis": (0, 0, 0), "Chest": (0, 0, 0)}, {"Pelvis": (0, 0, 0)})
        _key(a, 10, {"Pelvis": (45, 0, 8), "Chest": (22, 0, -10), "UpperArm_L": (-30, 0, 45), "UpperArm_R": (-25, 0, -45)}, {"Pelvis": (0, 0, -0.35)})
        _key(a, 20, {"Pelvis": (86, 0, 12), "Chest": (10, 0, -14)}, {"Pelvis": (0, -0.3, -0.78)})

    _push_nla_action(arm_obj, "Idle", 32, anim_idle)
    _push_nla_action(arm_obj, "Run", 17, anim_run)
    _push_nla_action(arm_obj, "Shoot_Stand", 10, anim_shoot)
    _push_nla_action(arm_obj, "Shoot_Cover", 12, anim_shoot_cover)
    _push_nla_action(arm_obj, "Melee_A", 14, anim_melee)
    _push_nla_action(arm_obj, "Capture", 24, anim_capture)
    _push_nla_action(arm_obj, "Suppressed", 24, anim_suppressed)
    _push_nla_action(arm_obj, "Death_Fwd", 20, anim_death)

    bpy.ops.object.mode_set(mode="OBJECT")


def save_blend_and_export_glb(blend_path, glb_path):
    import os
    os.makedirs(os.path.dirname(blend_path), exist_ok=True)
    os.makedirs(os.path.dirname(glb_path), exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    bpy.ops.export_scene.gltf(
        filepath=glb_path,
        export_format="GLB",
        export_animations=True,
        export_nla_strips=True,
        export_apply=False,
        export_yup=True,
    )

"""Animation setup for ABISSO 300.

Timeline (24 fps, 240 frames = 10.0 s):
  S1   1-42   (1.75 s)  Wide studio establishing          -> 2.5D push-in on wide still
  S2  43-84   (1.75 s)  Hero 3D orbit                     -> ANIM_Cam_Hero (12 fps -> interpolated 24)
  S3  85-108  (1.00 s)  Dial / crown / bezel macro clip   -> ANIM_Cam_Macro (native 24 fps)
  S4 109-144  (1.50 s)  Bracelet & clasp detail           -> 2.5D push-in on bracelet still
  S5 145-180  (1.50 s)  Lume night shot                   -> 2.5D slow push-in on lume still
  S6 181-240  (2.50 s)  Final hero pull-back + title      -> 2.5D pull-back on hero still
"""
import bpy
import math
from mathutils import Vector

from watchlib import ensure_collection, empty
from build_watch import (
    POSE_CHRONO_DEG, POSE_SMALL_SEC_DEG, POSE_MIN_COUNT_DEG, POSE_HOUR_COUNT_DEG,
)

SHOTS = [
    ("S1_Wide",        1,  42, "CAM_Wide_Studio"),
    ("S2_HeroOrbit",  43,  84, "ANIM_Cam_Hero"),
    ("S3_DialMacro",  85, 108, "ANIM_Cam_Macro"),
    ("S4_Bracelet",  109, 144, "CAM_Bracelet_Clasp"),
    ("S5_LumeNight", 145, 180, "CAM_Lume_Night"),
    ("S6_HeroFinal", 181, 240, "CAM_Hero_Front"),
]


def _clear_collection(coll):
    for obj in list(coll.objects):
        otype = obj.type
        data = obj.data if otype == 'CAMERA' else None
        bpy.data.objects.remove(obj, do_unlink=True)
        if data is not None and getattr(data, "users", 0) == 0:
            try:
                bpy.data.cameras.remove(data)
            except Exception:
                pass


def _fcurves(obj):
    ad = obj.animation_data
    if not ad or not ad.action:
        return []
    action = ad.action
    fcs = []
    try:
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    fcs.extend(bag.fcurves)
    except Exception:
        pass
    if not fcs:
        fcs = list(getattr(action, "fcurves", []))
    return fcs


def _set_interp(obj, mode='BEZIER'):
    for fc in _fcurves(obj):
        for kp in fc.keyframe_points:
            if mode == 'LINEAR':
                kp.interpolation = 'LINEAR'
            else:
                kp.interpolation = 'BEZIER'
                kp.handle_left_type = 'AUTO_CLAMPED'
                kp.handle_right_type = 'AUTO_CLAMPED'
                kp.easing = 'AUTO'


def _key_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert("location", frame=frame)


def _key_rotz(obj, frame, val):
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler[2] = val
    obj.keyframe_insert("rotation_euler", index=2, frame=frame)


def _key_locx(obj, frame, val):
    obj.location.x = val
    obj.keyframe_insert("location", index=0, frame=frame)


def _make_tracked_camera(coll, name, lens, fstop, focus_obj=None):
    cd = bpy.data.cameras.new(name + "_data")
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.clip_end = 60.0
    cd.dof.use_dof = True
    cd.dof.aperture_fstop = fstop
    cd.dof.aperture_blades = 9
    if focus_obj is not None:
        cd.dof.focus_object = focus_obj
    ob = bpy.data.objects.new(name, cd)
    coll.objects.link(ob)
    return ob


def _add_track_to(cam, target, name=None):
    c = cam.constraints.new('TRACK_TO')
    c.target = target
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    if name:
        c.name = name
    return c


def build_animation(watch_info, studio_info):
    scene = bpy.context.scene
    coll = ensure_collection("ANIMATION")
    _clear_collection(coll)
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)

    root = watch_info['root']
    bpy.context.view_layer.update()
    rm = root.matrix_world.copy()
    r3 = rm.to_3x3()
    C = rm @ Vector((0.0, 0.0, 0.0015))
    N = (r3 @ Vector((0.0, 0.0, 1.0))).normalized()

    # ---------------- S2: hero 3D orbit ----------------
    tgt_hero = empty("ANIM_Target_Hero", coll, loc=(0.000, 0.005, 0.100), size=0.03)
    cam_hero = _make_tracked_camera(coll, "ANIM_Cam_Hero", 88.0, 9.0, focus_obj=tgt_hero)
    _add_track_to(cam_hero, tgt_hero, "Track_Hero")
    _key_loc(cam_hero, 43, (-0.075, -0.475, 0.205))
    _key_loc(cam_hero, 84, (0.205, -0.405, 0.192))
    _key_loc(tgt_hero, 43, (0.000, 0.005, 0.100))
    _key_loc(tgt_hero, 84, (0.004, 0.004, 0.102))
    _set_interp(cam_hero)
    _set_interp(tgt_hero)

    # ---------------- S3: dial / crown / bezel macro clip ----------------
    focus_dial = empty("ANIM_Focus_Dial", coll, loc=C + Vector((0.004, 0.0, 0.0008)), size=0.015)
    tgt_macro = empty("ANIM_Target_Macro", coll, loc=C + Vector((0.007, 0.0, 0.0005)), size=0.02)
    cam_macro = _make_tracked_camera(coll, "ANIM_Cam_Macro", 100.0, 11.0, focus_obj=focus_dial)
    _add_track_to(cam_macro, tgt_macro, "Track_Macro")
    _key_loc(cam_macro, 85, C + N * 0.245 + Vector((0.046, -0.033, 0.012)))
    _key_loc(cam_macro, 108, C + N * 0.212 + Vector((0.008, -0.010, 0.005)))
    _key_loc(tgt_macro, 85, C + Vector((0.007, 0.0, 0.0005)))
    _key_loc(tgt_macro, 108, C + Vector((0.001, -0.001, 0.0005)))
    _set_interp(cam_macro)
    _set_interp(tgt_macro)

    # ---------------- hands & chronograph animation ----------------
    ch = watch_info['chrono']
    ss = watch_info['small_seconds']
    mc = watch_info['min_counter']
    hc = watch_info['hour_counter']
    base_ch = -math.radians(POSE_CHRONO_DEG)
    base_ss = -math.radians(POSE_SMALL_SEC_DEG)
    base_mc = -math.radians(POSE_MIN_COUNT_DEG)
    base_hc = -math.radians(POSE_HOUR_COUNT_DEG)

    # chrono seconds: sweeps in S2 (linear), holds 85-91, sweeps during S3 after pusher start
    _key_rotz(ch, 43, base_ch)
    _key_rotz(ch, 84, base_ch - math.radians(60.0))
    _key_rotz(ch, 90, base_ch - math.radians(60.0))
    _key_rotz(ch, 108, base_ch - math.radians(85.5))
    _set_interp(ch, 'LINEAR')
    # small seconds: continuous slow sweep across both clips
    _key_rotz(ss, 43, base_ss)
    _key_rotz(ss, 84, base_ss - math.radians(14.0))
    _key_rotz(ss, 108, base_ss - math.radians(23.0))
    _set_interp(ss, 'LINEAR')
    # minute counter barely moves
    _key_rotz(mc, 43, base_mc)
    _key_rotz(mc, 84, base_mc - math.radians(1.2))
    _key_rotz(mc, 108, base_mc - math.radians(2.1))
    _set_interp(mc, 'LINEAR')
    # hour counter static (kept as object)

    # start/stop pusher (2H) press around frame 88-100
    pusher = watch_info['pusher2_moving']
    _key_locx(pusher, 85, 0.0)
    _key_locx(pusher, 88, 0.0)
    _key_locx(pusher, 92, -0.0015)
    _key_locx(pusher, 95, -0.0015)
    _key_locx(pusher, 99, 0.0)
    _key_locx(pusher, 108, 0.0)
    _set_interp(pusher)

    # rotating bezel: two distinct 6-degree clicks (counter-clockwise)
    bez = watch_info['bezel']
    _key_rotz(bez, 85, 0.0)
    _key_rotz(bez, 92, 0.0)
    _key_rotz(bez, 97, math.radians(6.0))
    _key_rotz(bez, 99, math.radians(6.0))
    _key_rotz(bez, 104, math.radians(12.0))
    _key_rotz(bez, 108, math.radians(12.0))
    _set_interp(bez)

    # ---------------- markers / camera switching ----------------
    for (label, start, end, cam_name) in SHOTS:
        mk = scene.timeline_markers.new(label, frame=start)
        cam = bpy.data.objects.get(cam_name)
        if cam is not None:
            mk.camera = cam

    scene.camera = bpy.data.objects.get("ANIM_Cam_Hero") or scene.camera
    scene.frame_start = 1
    scene.frame_end = 240
    scene.render.fps = 24
    scene.frame_set(43)

    return {
        'cameras': [cam_hero, cam_macro],
        'markers': [(s[0], s[1], s[2]) for s in SHOTS],
    }

"""Animation setup for OTTAGONO Moka.

Timeline (24 fps, 240 frames = 10.0 s):
  S1   1-42   (1.75 s)  Kitchen wide establishing      -> 2.5D push-in on kitchen still + title
  S2  43-84   (1.75 s)  Hero 3D orbit                  -> ANIM_Cam_Orbit (12 fps -> interpolated 24)
  S3  85-114  (1.25 s)  Octagon / valve macro          -> 2.5D push-in on octagon still
  S4 115-144  (1.25 s)  Lid opens + coffee rises       -> ANIM_Cam_Coffee (native 24 fps)
  S5 145-180  (1.50 s)  Breakfast still life           -> 2.5D push-in on breakfast still
  S6 181-240  (2.50 s)  Final hero pull-back + title   -> 2.5D pull-back on hero still
"""
import bpy
import math
from mathutils import Vector

from mokalib import ensure_collection, empty
from build_moka import LID_OPEN_DEG, Z_COFFEE_REST, Z_COFFEE_FULL

SHOTS = [
    ("S1_Wide",        1,  42, "CAM_Kitchen_Wide"),
    ("S2_HeroOrbit",  43,  84, "ANIM_Cam_Orbit"),
    ("S3_Octagon",    85, 114, "CAM_Octagon_Macro"),
    ("S4_CoffeeRise", 115, 144, "ANIM_Cam_Coffee"),
    ("S5_Breakfast", 145, 180, "CAM_Breakfast_Set"),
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


def _bezier(obj):
    for fc in _fcurves(obj):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'
            kp.easing = 'AUTO'


def _key_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert("location", frame=frame)


def _key_roty(obj, frame, val):
    obj.rotation_mode = 'XYZ'
    obj.rotation_euler[1] = val
    obj.keyframe_insert("rotation_euler", index=1, frame=frame)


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


def _add_track(cam, target, name=None):
    c = cam.constraints.new('TRACK_TO')
    c.target = target
    c.track_axis = 'TRACK_NEGATIVE_Z'
    c.up_axis = 'UP_Y'
    if name:
        c.name = name
    return c


def build_animation(moka_info, kitchen_info):
    scene = bpy.context.scene
    coll = ensure_collection("ANIMATION")
    _clear_collection(coll)
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)

    # ---------------- S2: hero 3D orbit camera ----------------
    tgt_orbit = empty("ANIM_Target_Orbit", coll, loc=(0.015, 0.0, 0.092), size=0.04)
    cam_orbit = _make_tracked_camera(coll, "ANIM_Cam_Orbit", 82.0, 8.0, focus_obj=tgt_orbit)
    _add_track(cam_orbit, tgt_orbit, "Track_Orbit")
    _key_loc(cam_orbit, 43, (-0.560, -0.930, 0.360))
    _key_loc(cam_orbit, 84, (0.585, -0.885, 0.335))
    _key_loc(tgt_orbit, 43, (0.012, 0.000, 0.092))
    _key_loc(tgt_orbit, 84, (0.020, -0.002, 0.094))
    _bezier(cam_orbit)
    _bezier(tgt_orbit)

    # ---------------- S4: coffee-rise macro camera ----------------
    focus_coffee = empty("ANIM_Focus_Coffee", coll, loc=(0.0, 0.0, 0.134), size=0.025)
    tgt_coffee = empty("ANIM_Target_Coffee", coll, loc=(0.0, 0.0, 0.133), size=0.03)
    cam_coffee = _make_tracked_camera(coll, "ANIM_Cam_Coffee", 95.0, 9.0, focus_obj=focus_coffee)
    _add_track(cam_coffee, tgt_coffee, "Track_Coffee")
    _key_loc(cam_coffee, 115, (0.148, -0.280, 0.318))
    _key_loc(cam_coffee, 144, (0.095, -0.228, 0.285))
    _key_loc(tgt_coffee, 115, (0.000, 0.000, 0.132))
    _key_loc(tgt_coffee, 144, (0.000, -0.002, 0.136))
    _bezier(cam_coffee)
    _bezier(tgt_coffee)

    # ---------------- lid opens (S4) ----------------
    lid = moka_info['lid']
    _key_roty(lid, 115, 0.0)
    _key_roty(lid, 126, math.radians(LID_OPEN_DEG))
    _key_roty(lid, 144, math.radians(LID_OPEN_DEG))
    _bezier(lid)

    # ---------------- coffee crema rises (S4) ----------------
    coffee = moka_info['coffee']
    z0, z1 = Z_COFFEE_REST, Z_COFFEE_FULL
    _key_loc(coffee, 115, (0.0, 0.0, z0))
    _key_loc(coffee, 120, (0.0, 0.0, z0))
    _key_loc(coffee, 137, (0.0, 0.0, z1))
    _key_loc(coffee, 144, (0.0, 0.0, z1 + 0.0004))
    _bezier(coffee)
    # scale x/y grows with the chamber as the crema rises
    for frame, sc in ((115, 0.86), (138, 1.0), (144, 1.0)):
        coffee.scale = (sc, sc, 1.0)
        coffee.keyframe_insert("scale", index=0, frame=frame)
        coffee.keyframe_insert("scale", index=1, frame=frame)
    _bezier(coffee)

    # ---------------- markers / cameras ----------------
    for (label, start, end, cam_name) in SHOTS:
        mk = scene.timeline_markers.new(label, frame=start)
        cam = bpy.data.objects.get(cam_name)
        if cam is not None:
            mk.camera = cam

    scene.camera = bpy.data.objects.get("ANIM_Cam_Orbit") or scene.camera
    scene.frame_start = 1
    scene.frame_end = 240
    scene.render.fps = 24
    scene.frame_set(43)
    return {'cameras': [cam_orbit, cam_coffee],
            'markers': [(s[0], s[1], s[2]) for s in SHOTS]}

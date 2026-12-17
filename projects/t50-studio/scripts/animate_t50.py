"""Animation setup for T-50 Studio: shot cameras, timeline markers and mechanical micro-animations.

Timeline (24 fps, 240 frames = 10.0 s):
  S1  1-42    (1.75 s)  Wide studio establishing       -> 2.5D push-in on CAM_Wide_Studio still
  S2 43-84    (1.75 s)  Hero 3D orbit                  -> ANIM_Cam_Hero (Cycles clip)
  S3 85-120   (1.50 s)  Top plate detail               -> 2.5D push/slide on CAM_Top_Plate still
  S4 121-156  (1.50 s)  Rear LCD & controls            -> 2.5D push-in on CAM_Rear_LCD still
  S5 157-180  (1.00 s)  Lens macro + rings rotating    -> ANIM_Cam_Lens (Cycles clip, 24 fps)
  S6 181-240  (2.50 s)  Final hero pull-back + title   -> 2.5D pull-back on CAM_Hero_Front still
"""
import bpy
import math
from mathutils import Vector

from t50lib import ensure_collection, empty

SHOTS = [
    # key, label, start, end, camera
    ("S1_Wide",     1,   42,  "CAM_Wide_Studio"),
    ("S2_HeroOrbit", 43,  84,  "ANIM_Cam_Hero"),
    ("S3_TopPlate", 85,  120, "CAM_Top_Plate"),
    ("S4_RearLCD",  121, 156, "CAM_Rear_LCD"),
    ("S5_LensMacro", 157, 180, "ANIM_Cam_Lens"),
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


def _key_loc(obj, frame, loc):
    obj.location = loc
    obj.keyframe_insert("location", frame=frame)


def _set_bezier(obj, easing='AUTO'):
    ad = obj.animation_data
    if not ad or not ad.action:
        return
    action = ad.action
    fcurves = []
    try:
        # Blender 4.4+/5.x layered actions
        for layer in action.layers:
            for strip in layer.strips:
                for bag in strip.channelbags:
                    fcurves.extend(bag.fcurves)
    except Exception:
        pass
    if not fcurves:
        fcurves = list(getattr(action, "fcurves", []))
    for fc in fcurves:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
            kp.handle_left_type = 'AUTO_CLAMPED'
            kp.handle_right_type = 'AUTO_CLAMPED'
            kp.easing = 'AUTO'


def _make_tracked_camera(coll, name, lens, fstop, focus_obj=None,
                         sensor=36.0):
    cd = bpy.data.cameras.new(name + "_data")
    cd.lens = lens
    cd.sensor_width = sensor
    cd.clip_start = 0.02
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


def build_animation(cam_info, studio_info):
    scene = bpy.context.scene
    coll = ensure_collection("ANIMATION")
    _clear_collection(coll)
    for m in list(scene.timeline_markers):
        scene.timeline_markers.remove(m)

    # ---------------- S2: Hero 3D orbit camera ----------------
    tgt_hero = empty("ANIM_Target_Hero", coll, loc=(0.004, -0.025, 0.122), size=0.04)
    cam_hero = _make_tracked_camera(coll, "ANIM_Cam_Hero", 82.0, 9.0, focus_obj=tgt_hero)
    _add_track_to(cam_hero, tgt_hero, "Track_Hero")
    _key_loc(cam_hero, 43, (-0.555, -0.725, 0.325))
    _key_loc(cam_hero, 84, (-0.300, -0.800, 0.292))
    _key_loc(tgt_hero, 43, (0.004, -0.020, 0.121))
    _key_loc(tgt_hero, 84, (0.002, -0.032, 0.123))
    _set_bezier(cam_hero)
    _set_bezier(tgt_hero)

    # ---------------- S5: Lens macro 3D camera ----------------
    focus_lens = empty("ANIM_Focus_Lens", coll, loc=(0.0, -0.086, 0.109), size=0.025)
    tgt_lens = empty("ANIM_Target_Lens", coll, loc=(0.006, -0.060, 0.122), size=0.03)
    cam_lens = _make_tracked_camera(coll, "ANIM_Cam_Lens", 94.0, 11.0,
                                    focus_obj=focus_lens)
    _add_track_to(cam_lens, tgt_lens, "Track_Lens")
    _key_loc(cam_lens, 157, (0.245, -0.505, 0.368))
    _key_loc(cam_lens, 180, (0.145, -0.435, 0.315))
    _key_loc(tgt_lens, 157, (0.010, -0.054, 0.125))
    _key_loc(tgt_lens, 180, (-0.004, -0.070, 0.114))
    _set_bezier(cam_lens)
    _set_bezier(tgt_lens)

    # ---------------- Mechanical micro-animations on the lens ----------------
    def animate_ring(obj, start, end, axis, angle_rad):
        obj.rotation_mode = 'XYZ'
        base = list(obj.rotation_euler)
        obj.rotation_euler = base
        obj.keyframe_insert("rotation_euler", frame=start)
        base[axis] = base[axis] + angle_rad
        obj.rotation_euler = base
        obj.keyframe_insert("rotation_euler", frame=end)
        _set_bezier(obj)

    fr = cam_info.get('focus_ring')
    ar = cam_info.get('aperture_ring')
    zr = cam_info.get('zoom_ring')
    if fr is not None:
        animate_ring(fr, 157, 180, 1, math.radians(-58.0))
    if ar is not None:
        animate_ring(ar, 157, 180, 1, math.radians(30.0))
    if zr is not None:
        animate_ring(zr, 157, 180, 1, math.radians(16.0))

    # tiny dial click on film dial during S3 (not visible in 2.5D, keeps blend alive for 3D renders)
    fd = cam_info.get('film_dial')
    if fd is not None:
        animate_ring(fd, 85, 120, 2, math.radians(30.0))

    # ---------------- Timeline markers / camera switching ----------------
    for (label, start, end, cam_name) in SHOTS:
        mk = scene.timeline_markers.new(label, frame=start)
        cam = bpy.data.objects.get(cam_name)
        if cam is not None:
            mk.camera = cam

    # Set active camera for the hero shot when opening the file
    scene.camera = bpy.data.objects.get("ANIM_Cam_Hero") or scene.camera
    scene.frame_start = 1
    scene.frame_end = 240
    scene.render.fps = 24
    scene.frame_set(43)

    return {
        'cameras': [cam_hero, cam_lens],
        'markers': [(s[0], s[1], s[2]) for s in SHOTS],
    }

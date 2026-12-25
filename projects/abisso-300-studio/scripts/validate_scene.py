"""Validate the saved ABISSO 300 .blend (run inside Blender).

Usage: blender -b abisso_300.blend --python scripts/validate_scene.py
"""
import bpy
import json
import sys
from mathutils import Vector


def main():
    scene = bpy.context.scene
    report = {}
    errors = []
    warnings = []

    report["scene"] = scene.name
    report["engine"] = scene.render.engine
    report["resolution"] = [scene.render.resolution_x, scene.render.resolution_y]
    report["fps"] = scene.render.fps
    report["frame_range"] = [scene.frame_start, scene.frame_end]
    if scene.frame_start != 1 or scene.frame_end != 240:
        errors.append(f"unexpected frame range {scene.frame_start}-{scene.frame_end}")
    if scene.render.fps != 24:
        errors.append(f"unexpected fps {scene.render.fps}")

    required_colls = ["WATCH_ABISSO", "STUDIO", "LIGHTS", "CAMERAS", "ANIMATION"]
    report["collections"] = {}
    for cname in required_colls:
        c = bpy.data.collections.get(cname)
        if c is None:
            errors.append(f"missing collection {cname}")
            report["collections"][cname] = 0
        else:
            report["collections"][cname] = len(c.objects)
            if len(c.objects) == 0:
                errors.append(f"empty collection {cname}")

    cams = {c: (bpy.data.objects.get(c) is not None) for c in
            ["CAM_Hero_Front", "CAM_Dial_Macro", "CAM_Bezel_Crown", "CAM_Bracelet_Clasp",
             "CAM_Lume_Night", "CAM_Wide_Studio", "ANIM_Cam_Hero", "ANIM_Cam_Macro"]}
    report["cameras"] = cams
    for k, v in cams.items():
        if not v:
            errors.append(f"missing camera {k}")

    markers = [(m.name, m.frame, m.camera.name if m.camera else None) for m in scene.timeline_markers]
    report["markers"] = markers
    expected = {"S1_Wide": 1, "S2_HeroOrbit": 43, "S3_DialMacro": 85,
                "S4_Bracelet": 109, "S5_LumeNight": 145, "S6_HeroFinal": 181}
    for name, frame in expected.items():
        match = [m for m in markers if m[0] == name]
        if not match:
            errors.append(f"missing marker {name}")
        elif match[0][1] != frame:
            errors.append(f"marker {name} at frame {match[0][1]} instead of {frame}")
    for m in markers:
        if m[2] is None:
            warnings.append(f"marker {m[0]} has no camera bound")

    anim_objs = ["ANIM_Cam_Hero", "ANIM_Target_Hero", "ANIM_Cam_Macro", "ANIM_Target_Macro",
                 "Hand_Chrono", "Hand_SmallSeconds", "Hand_MinCounter",
                 "Bezel_Root", "Pusher_2H_Moving"]
    anim_report = {}
    for name in anim_objs:
        o = bpy.data.objects.get(name)
        if o is None:
            errors.append(f"missing object {name}")
            continue
        ad = o.animation_data
        has_action = bool(ad and ad.action)
        n_curves = 0
        if has_action:
            try:
                for layer in ad.action.layers:
                    for strip in layer.strips:
                        for bag in strip.channelbags:
                            n_curves += len(bag.fcurves)
            except Exception:
                n_curves = len(getattr(ad.action, "fcurves", []))
        anim_report[name] = {"action": bool(has_action), "fcurves": n_curves}
        if not has_action or n_curves == 0:
            errors.append(f"no animation on {name}")
    report["animation"] = anim_report

    root = bpy.data.objects.get("ABISSO_Root")
    if root is None:
        errors.append("missing ABISSO_Root")
    else:
        report["root_location"] = [round(v, 4) for v in root.location]
        report["root_tilt_deg"] = round(root.rotation_euler.x * 180.0 / 3.14159265, 2)
        if abs(root.location.z - 0.075) > 0.08:
            errors.append("ABISSO_Root unexpectedly far from plinth")
        # bounds of the watch (excluding transformed empties)
        zmin, zmax, xmin, xmax, ymin, ymax = 1e9, -1e9, 1e9, -1e9, 1e9, -1e9
        for o in bpy.data.collections["WATCH_ABISSO"].objects:
            if o.type == 'MESH':
                for corner in o.bound_box:
                    p = o.matrix_world @ Vector(corner)
                    zmin = min(zmin, p.z); zmax = max(zmax, p.z)
                    xmin = min(xmin, p.x); xmax = max(xmax, p.x)
                    ymin = min(ymin, p.y); ymax = max(ymax, p.y)
        report["watch_bounds"] = {
            "x": [round(xmin, 4), round(xmax, 4)],
            "y": [round(ymin, 4), round(ymax, 4)],
            "z": [round(zmin, 4), round(zmax, 4)],
            "height_m": round(zmax - zmin, 4),
        }
        if abs(zmin - 0.075) > 0.004:
            warnings.append(f"watch lowest point at z={zmin:.4f}, plinth top is 0.075")
        if not (0.055 < (zmax - zmin) < 0.080):
            errors.append(f"unexpected watch height {zmax - zmin:.4f} m")

    fonts = []
    for f in bpy.data.fonts:
        if f.filepath and f.filepath != "<builtin>":
            fonts.append({"name": f.name, "packed": bool(f.packed_file)})
    report["fonts"] = fonts
    for f in fonts:
        if not f["packed"]:
            warnings.append(f"font not packed: {f['name']}")
    missing_images = [im.name for im in bpy.data.images if im.source == 'FILE' and not im.packed_file]
    report["unpacked_images"] = missing_images
    if missing_images:
        warnings.append(f"unpacked images: {missing_images}")

    report["object_count"] = len(bpy.data.objects)
    report["mesh_count"] = len(bpy.data.meshes)
    report["material_count"] = len(bpy.data.materials)
    report["text_count"] = sum(1 for o in bpy.data.objects if o.type == 'FONT')
    report["light_count"] = sum(1 for o in bpy.data.objects if o.type == 'LIGHT')
    report["camera_count"] = sum(1 for o in bpy.data.objects if o.type == 'CAMERA')
    tris = 0
    for o in bpy.data.objects:
        if o.type == 'MESH':
            tris += sum(max(0, len(p.vertices) - 2) for p in o.data.polygons)
    report["approx_base_tris"] = tris
    report["errors"] = errors
    report["warnings"] = warnings

    print("VALIDATION_REPORT_BEGIN")
    print(json.dumps(report, indent=2))
    print("VALIDATION_REPORT_END")
    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()

"""Validate the saved T-50 Studio .blend (run inside Blender).

Usage: blender -b t50_studio.blend --python scripts/validate_scene.py
"""
import bpy
import json
import math
import sys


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

    required_colls = ["CAMERA_T50", "STUDIO", "LIGHTS", "CAMERAS", "ANIMATION"]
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
            ["CAM_Hero_Front", "CAM_Top_Plate", "CAM_Detail_Knurl", "CAM_Rear_LCD",
             "CAM_Lens_Macro", "CAM_Wide_Studio", "ANIM_Cam_Hero", "ANIM_Cam_Lens"]}
    report["cameras"] = cams
    for k, v in cams.items():
        if not v:
            errors.append(f"missing camera {k}")

    markers = [(m.name, m.frame, m.camera.name if m.camera else None) for m in scene.timeline_markers]
    report["markers"] = markers
    if len(markers) < 6:
        errors.append("expected at least 6 timeline markers")
    for m in markers:
        if m[2] is None:
            warnings.append(f"marker {m[0]} has no camera bound")

    # animation curves check
    anim_objs = ["ANIM_Cam_Hero", "ANIM_Target_Hero", "ANIM_Cam_Lens", "ANIM_Target_Lens",
                 "Focus_Ring", "Aperture_Ring", "Zoom_Ring", "Dial_FilmSim"]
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

    # T50 root placement / camera dimensions
    root = bpy.data.objects.get("T50_Root")
    if root is None:
        errors.append("missing T50_Root")
    else:
        report["t50_root_location"] = [round(v, 4) for v in root.location]
        if abs(root.location.z - 0.075) > 0.002:
            errors.append("T50_Root not resting on plinth top")
    # bounds of camera collection
    zmin, zmax, xmin, xmax = 1e9, -1e9, 1e9, -1e9
    cam_coll = bpy.data.collections.get("CAMERA_T50")
    if cam_coll:
        for o in cam_coll.objects:
            if o.type == 'MESH':
                for corner in o.bound_box:
                    p = o.matrix_world @ __import__("mathutils").Vector(corner)
                    zmin = min(zmin, p.z); zmax = max(zmax, p.z)
                    xmin = min(xmin, p.x); xmax = max(xmax, p.x)
    report["camera_bounds"] = {"x": [round(xmin, 4), round(xmax, 4)],
                               "z": [round(zmin, 4), round(zmax, 4)]}
    # expected dimensions: body top ~ 0.075 + 0.0869 + hotshoe ~0.09 = 0.165
    if not (0.155 < zmax < 0.175):
        warnings.append(f"unexpected camera top zmax={zmax:.4f}")

    # fonts packed / external files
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

"""Build the complete T-50 Studio scene and save the editable .blend.

Usage:
  blender -b --factory-startup --python scripts/build_all.py
"""
import bpy
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from t50_materials import build_materials
import build_camera
import build_studio


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "T50_Studio"

    build_materials()
    cam_info = build_camera.build_camera()
    cam_info['root'].location = build_studio.ROOT_POS
    studio_info = build_studio.build_studio()

    # optional animation module
    try:
        import animate_t50
        anim_info = animate_t50.build_animation(cam_info, studio_info)
        print("ANIMATION", "ok", anim_info if anim_info else "")
    except ModuleNotFoundError:
        print("ANIMATION", "skipped (animate_t50.py not present)")
    except Exception as e:
        print("ANIMATION_ERROR", type(e).__name__, e)
        raise

    # friendly scene settings
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    scene.frame_start = 1
    scene.frame_end = 240
    scene.frame_set(1)

    # ensure all image/font resources are packed and no stray external deps
    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        print("pack_all warning:", e)

    # pack fonts (text objects) so the .blend is self-contained
    for f in bpy.data.fonts:
        try:
            if f.filepath and f.filepath != "<builtin>":
                f.pack()
        except Exception as e:
            print("font pack warning:", f.name, e)

    out_blend = os.path.join(ROOT, "t50_studio.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
    # save once more after optional relative remap to keep filepath clean
    bpy.ops.wm.save_mainfile()
    n_obj = len(bpy.data.objects)
    n_mesh = len(bpy.data.meshes)
    n_mat = len(bpy.data.materials)
    print(f"BUILD_DONE time={time.time() - t0:.2f}s objects={n_obj} meshes={n_mesh} materials={n_mat}")
    print("SAVED", out_blend)


if __name__ == "__main__":
    main()

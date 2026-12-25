"""Build the complete OTTAGONO Moka scene and save the editable .blend."""
import bpy
import os
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from moka_materials import build_materials
import build_moka
import build_kitchen


def main():
    t0 = time.time()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.name = "Ottagono_Kitchen"

    build_materials()
    moka_info = build_moka.build_moka()
    kitchen_info = build_kitchen.build_kitchen(moka_info['root'])

    try:
        import animate_moka
        anim_info = animate_moka.build_animation(moka_info, kitchen_info)
        print("ANIMATION", "ok", anim_info if anim_info else "")
    except ModuleNotFoundError:
        print("ANIMATION", "skipped (animate_moka.py not present)")
    except Exception as e:
        print("ANIMATION_ERROR", type(e).__name__, e)
        raise

    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0
    scene.frame_start = 1
    scene.frame_end = 240
    scene.frame_set(1)

    try:
        bpy.ops.file.pack_all()
    except Exception as e:
        print("pack_all warning:", e)
    for f in bpy.data.fonts:
        try:
            if f.filepath and f.filepath != "<builtin>":
                f.pack()
        except Exception as e:
            print("font pack warning:", f.name, e)

    out_blend = os.path.join(ROOT, "ottagono_moka.blend")
    bpy.ops.wm.save_as_mainfile(filepath=out_blend, compress=True)
    bpy.ops.wm.save_mainfile()
    print(f"BUILD_DONE time={time.time() - t0:.2f}s objects={len(bpy.data.objects)} "
          f"meshes={len(bpy.data.meshes)} materials={len(bpy.data.materials)}")
    print("SAVED", out_blend)


if __name__ == "__main__":
    main()

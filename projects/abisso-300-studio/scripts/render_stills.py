"""Render still images of the ABISSO 300 scene.

Usage:
  blender -b abisso_300.blend --python scripts/render_stills.py -- \
      --cams hero,dial,bezel,bracelet,lume,wide --res 1440x810 --spp 8 \
      --outdir renders/final_raw --adaptive 0 --lean
The 'lume' camera automatically uses the dark lume lighting setup.
"""
import bpy
import os
import sys
import time
import argparse

CAM_MAP = {
    'hero': ('CAM_Hero_Front', '01_hero_front'),
    'dial': ('CAM_Dial_Macro', '02_dial_macro'),
    'bezel': ('CAM_Bezel_Crown', '03_bezel_crown'),
    'bracelet': ('CAM_Bracelet_Clasp', '04_bracelet_clasp'),
    'lume': ('CAM_Lume_Night', '05_lume_night'),
    'wide': ('CAM_Wide_Studio', '06_studio_wide'),
    'profile': ('CAM_Profile', '07_profile'),
}

EXPOSURE_TRIMS = {
    'hero': 0.0, 'dial': -0.12, 'bezel': -0.20, 'bracelet': -0.12,
    'lume': 0.0, 'wide': 0.0, 'profile': 0.0,
}

_LUME_STATE = {}


def enter_lume_mode():
    scene = bpy.context.scene
    _LUME_STATE['lights'] = {}
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            _LUME_STATE['lights'][o.name] = o.data.energy
            if o.name.startswith("LIGHT_Lume"):
                continue
            o.data.energy *= 0.012
    # dedicated dim accent lights (if present)
    for nm, en in (("LIGHT_LumeRim", 1.6), ("LIGHT_LumeFill", 0.28)):
        o = bpy.data.objects.get(nm)
        if o is not None:
            o.data.energy = en
    w = scene.world
    if w and w.use_nodes:
        bg = w.node_tree.nodes.get("Background")
        _LUME_STATE['world'] = bg.inputs["Strength"].default_value
        bg.inputs["Strength"].default_value = 0.012
    mat = bpy.data.materials.get("Lume_Cream")
    if mat and mat.use_nodes:
        b = mat.node_tree.nodes.get("Principled BSDF")
        inp = b.inputs.get("Emission Strength")
        _LUME_STATE['lume'] = inp.default_value
        inp.default_value = 7.5
    scene.view_settings.exposure = 0.0


def exit_lume_mode():
    scene = bpy.context.scene
    for nm, en in _LUME_STATE.get('lights', {}).items():
        o = bpy.data.objects.get(nm)
        if o is not None:
            o.data.energy = en
    w = scene.world
    if w and w.use_nodes and 'world' in _LUME_STATE:
        w.node_tree.nodes.get("Background").inputs["Strength"].default_value = _LUME_STATE['world']
    mat = bpy.data.materials.get("Lume_Cream")
    if mat and mat.use_nodes and 'lume' in _LUME_STATE:
        mat.node_tree.nodes.get("Principled BSDF").inputs["Emission Strength"].default_value = _LUME_STATE['lume']


def parse():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--cams", default="hero,dial,bezel,bracelet,lume,wide")
    p.add_argument("--res", default="1440x810")
    p.add_argument("--spp", type=int, default=10)
    p.add_argument("--outdir", default="renders/final_raw")
    p.add_argument("--prefix", default="")
    p.add_argument("--format", default="PNG")
    p.add_argument("--exposure", type=float, default=None)
    p.add_argument("--only-out", default="")
    p.add_argument("--adaptive", type=float, default=None)
    p.add_argument("--no-auto-exposure", action="store_true")
    p.add_argument("--lean", action="store_true")
    return p.parse_args(argv)


def main():
    args = parse()
    scene = bpy.context.scene
    rx, ry = [int(v) for v in args.res.lower().split("x")]
    scene.render.resolution_x = rx
    scene.render.resolution_y = ry
    scene.render.resolution_percentage = 100
    scene.cycles.samples = args.spp
    if args.adaptive is not None and args.adaptive > 0:
        scene.cycles.use_adaptive_sampling = True
        scene.cycles.adaptive_threshold = args.adaptive
    else:
        scene.cycles.use_adaptive_sampling = False
    if args.lean:
        scene.cycles.max_bounces = 4
        scene.cycles.diffuse_bounces = 2
        scene.cycles.glossy_bounces = 3
        scene.cycles.transmission_bounces = 4
        scene.cycles.transparent_max_bounces = 8
        scene.cycles.volume_bounces = 0
        scene.cycles.sample_clamp_indirect = 4.0
    scene.cycles.use_denoising = True
    scene.render.image_settings.file_format = args.format
    if args.format == 'PNG':
        scene.render.image_settings.color_mode = 'RGB'
        scene.render.image_settings.color_depth = '8'
    elif args.format == 'JPEG':
        scene.render.image_settings.color_mode = 'RGB'
        scene.render.image_settings.quality = 92
    scene.render.use_persistent_data = True
    # still renders use the explicitly selected camera
    for m in scene.timeline_markers:
        m.camera = None
    scene.frame_set(1)

    outdir = args.outdir if os.path.isabs(args.outdir) else os.path.join(
        os.path.dirname(os.path.dirname(os.path.abspath(__file__))), args.outdir)
    os.makedirs(outdir, exist_ok=True)

    cams = [c.strip() for c in args.cams.split(",") if c.strip()]
    base_exp = args.exposure if args.exposure is not None else 0.0
    for key in cams:
        cam_name, base = CAM_MAP[key]
        cam = bpy.data.objects.get(cam_name)
        if cam is None:
            print("MISSING_CAMERA", cam_name)
            continue
        scene.camera = cam
        ext = ".png" if args.format == 'PNG' else ".jpg"
        fname = (args.prefix + ext) if (args.prefix and len(cams) == 1) else (base + ext)
        trim = 0.0 if args.no_auto_exposure else EXPOSURE_TRIMS.get(key, 0.0)
        scene.view_settings.exposure = base_exp + trim
        if key == 'lume':
            enter_lume_mode()
        scene.render.filepath = os.path.join(outdir, fname)
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        if key == 'lume':
            exit_lume_mode()
        print(f"STILL_DONE {key} {fname} {rx}x{ry} spp={args.spp} time={time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    main()

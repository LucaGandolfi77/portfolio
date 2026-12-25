"""Render still images of the T-50 Studio scene.

Usage:
  blender -b t50_studio.blend --python scripts/render_stills.py -- \
      --cams hero,top,detail,rear,lens,wide --res 1920x1080 --spp 96 \
      --outdir renders/final --prefix 01_hero_front --format PNG [--exposure 0.0]
"""
import bpy
import os
import sys
import time
import argparse

CAM_MAP = {
    'hero': ('CAM_Hero_Front', '01_hero_front'),
    'top': ('CAM_Top_Plate', '02_top_plate'),
    'detail': ('CAM_Detail_Knurl', '03_detail_knurling'),
    'rear': ('CAM_Rear_LCD', '04_rear_lcd'),
    'lens': ('CAM_Lens_Macro', '05_lens_macro'),
    'wide': ('CAM_Wide_Studio', '06_studio_wide'),
    'profile': ('CAM_Profile', '07_profile'),
}


def parse():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--cams", default="hero,top,detail,rear,lens,wide")
    p.add_argument("--res", default="1920x1080")
    p.add_argument("--spp", type=int, default=96)
    p.add_argument("--outdir", default="renders/final")
    p.add_argument("--prefix", default="")
    p.add_argument("--format", default="PNG")
    p.add_argument("--exposure", type=float, default=None)
    p.add_argument("--only-out", default="")
    p.add_argument("--adaptive", type=float, default=None)
    p.add_argument("--no-auto-exposure", action="store_true")
    p.add_argument("--lean", action="store_true", help="fewer light bounces for faster CPU renders")
    return p.parse_args(argv)


# Per-camera exposure trims (EV) tuned visually during QA iterations
EXPOSURE_TRIMS = {
    'hero': 0.0, 'top': -0.85, 'detail': -0.18, 'rear': 0.10,
    'lens': -0.05, 'wide': -0.05, 'profile': 0.0,
}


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
    if args.exposure is not None:
        scene.view_settings.exposure = args.exposure
    scene.render.image_settings.file_format = args.format
    if args.format == 'PNG':
        scene.render.image_settings.color_mode = 'RGB'
        scene.render.image_settings.color_depth = '8'
    elif args.format == 'JPEG':
        scene.render.image_settings.color_mode = 'RGB'
        scene.render.image_settings.quality = 92
    scene.render.use_persistent_data = True
    # still renders must use the explicitly selected camera: unbind timeline-marker cameras
    for m in scene.timeline_markers:
        m.camera = None
    scene.frame_set(1)

    try:
        outdir = args.outdir if os.path.isabs(args.outdir) else os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), args.outdir)
    except Exception:
        outdir = args.outdir
    os.makedirs(outdir, exist_ok=True)

    cams = [c.strip() for c in args.cams.split(",") if c.strip()]
    for key in cams:
        cam_name, base = CAM_MAP[key]
        cam = bpy.data.objects.get(cam_name)
        if cam is None:
            print("MISSING_CAMERA", cam_name)
            continue
        scene.camera = cam
        ext = ".png" if args.format == 'PNG' else ".jpg"
        suffix = f"_{args.prefix}" if args.prefix else ""
        base_name = base + suffix if key in ('hero', 'profile', 'wide', 'top', 'detail', 'rear', 'lens') else base
        # if a single camera is rendered with prefix, prefix wins as filename stem
        if args.prefix and len(cams) == 1:
            fname = args.prefix + ext
        else:
            fname = base + ext
        base_exp = args.exposure if args.exposure is not None else 0.0
        trim = 0.0 if args.no_auto_exposure else EXPOSURE_TRIMS.get(key, 0.0)
        scene.view_settings.exposure = base_exp + trim
        scene.render.filepath = os.path.join(outdir, fname)
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"STILL_DONE {key} {fname} {rx}x{ry} spp={args.spp} time={time.time() - t0:.1f}s", flush=True)


if __name__ == "__main__":
    main()

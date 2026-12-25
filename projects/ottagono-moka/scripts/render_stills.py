"""Render still images of OTTAGONO Moka. The 'openlid' camera evaluates the lid/coffee pose at frame 142."""
import bpy
import os
import sys
import time
import argparse

CAM_MAP = {
    'hero': ('CAM_Hero_Front', '01_hero_front'),
    'octagon': ('CAM_Octagon_Macro', '02_octagon_macro'),
    'handle': ('CAM_Handle_Lid', '03_handle_lid'),
    'openlid': ('CAM_Open_Lid_Coffee', '04_open_lid_coffee'),
    'breakfast': ('CAM_Breakfast_Set', '05_breakfast_set'),
    'kitchen': ('CAM_Kitchen_Wide', '06_kitchen_wide'),
    'profile': ('CAM_Profile', '07_profile'),
}

EXPOSURE_TRIMS = {
    'hero': -0.12, 'octagon': -0.15, 'handle': -0.10, 'openlid': -0.12,
    'breakfast': -0.10, 'kitchen': 0.0, 'profile': -0.10,
}


def parse():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--cams", default="hero,octagon,handle,openlid,breakfast,kitchen")
    p.add_argument("--res", default="1440x810")
    p.add_argument("--spp", type=int, default=6)
    p.add_argument("--outdir", default="renders/final_raw")
    p.add_argument("--prefix", default="")
    p.add_argument("--format", default="PNG")
    p.add_argument("--exposure", type=float, default=None)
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
    for m in scene.timeline_markers:
        m.camera = None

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
        # pose speciale per lo scatto con coperchio aperto e caffè salito
        scene.frame_set(142 if key == 'openlid' else 1)
        ext = ".png" if args.format == 'PNG' else ".jpg"
        fname = (args.prefix + ext) if (args.prefix and len(cams) == 1) else (base + ext)
        trim = 0.0 if args.no_auto_exposure else EXPOSURE_TRIMS.get(key, 0.0)
        scene.view_settings.exposure = base_exp + trim
        scene.render.filepath = os.path.join(outdir, fname)
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f"STILL_DONE {key} {fname} {rx}x{ry} spp={args.spp} time={time.time() - t0:.1f}s",
              flush=True)


if __name__ == "__main__":
    main()

"""Render the 3D animated clips of ABISSO 300 (hero orbit + dial/crown macro).

hero  orbit: frames 43..87 on twos (12 fps, 23 frames) -> interpolated to 24 fps in compositing
macro clip : frames 85..108 at native 24 fps (24 frames), pusher + bezel click + sweeping hand
"""
import bpy
import os
import sys
import time
import argparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

CLIPS = {
    'hero': ('ANIM_Cam_Hero', list(range(43, 88, 2)), 'hero3d', 'hero'),
    'macro': ('ANIM_Cam_Macro', list(range(85, 109)), 'macro3d', 'macro'),
}


def parse():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--clip", default="all")
    p.add_argument("--res", default="800x450")
    p.add_argument("--spp", type=int, default=3)
    p.add_argument("--adaptive", type=float, default=0.0)
    p.add_argument("--outdir", default="renders/clips")
    p.add_argument("--frames", default="")
    p.add_argument("--no-resume", action="store_true")
    p.add_argument("--exposure", type=float, default=None)
    p.add_argument("--quick", action="store_true")
    return p.parse_args(argv)


def main():
    args = parse()
    scene = bpy.context.scene
    rx, ry = [int(v) for v in args.res.lower().split("x")]
    scene.render.resolution_x = rx
    scene.render.resolution_y = ry
    scene.render.resolution_percentage = 100
    scene.cycles.samples = args.spp
    if args.adaptive and args.adaptive > 0:
        scene.cycles.use_adaptive_sampling = True
        scene.cycles.adaptive_threshold = args.adaptive
    else:
        scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.cycles.transparent_max_bounces = 8
    scene.cycles.volume_bounces = 0
    scene.cycles.sample_clamp_indirect = 4.0
    scene.cycles.use_light_tree = True
    scene.render.use_persistent_data = True
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 30
    scene.view_settings.exposure = 0.0 if args.exposure is None else args.exposure
    for m in scene.timeline_markers:
        m.camera = None

    outroot = args.outdir if os.path.isabs(args.outdir) else os.path.join(ROOT, args.outdir)
    os.makedirs(outroot, exist_ok=True)
    clips = ['hero', 'macro'] if args.clip == 'all' else [args.clip]
    for key in clips:
        cam_name, base_frames, subdir, prefix = CLIPS[key]
        cam = bpy.data.objects.get(cam_name)
        if cam is None:
            print("MISSING_ANIM_CAMERA", cam_name)
            continue
        scene.camera = cam
        cdir = os.path.join(outroot, subdir)
        os.makedirs(cdir, exist_ok=True)
        frames = list(base_frames)
        if args.frames:
            a, b = args.frames.split("-")
            frames = list(range(int(a), int(b) + 1))
        if args.quick:
            frames = [frames[len(frames) // 2]]
        for f in frames:
            fpath = os.path.join(cdir, f"{prefix}_{f:04d}.png")
            if os.path.exists(fpath) and not args.no_resume:
                print("SKIP_EXISTING", fpath, flush=True)
                continue
            scene.frame_set(f)
            scene.render.filepath = fpath
            t0 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f"CLIP_FRAME {key} f={f} time={time.time() - t0:.1f}s file={fpath}", flush=True)


if __name__ == "__main__":
    main()

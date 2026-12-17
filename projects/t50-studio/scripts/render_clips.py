"""Render the 3D animated clips (hero 3/4 orbit and lens macro) with Cycles CPU.

Usage:
  blender -b t50_studio.blend --python scripts/render_clips.py -- \
      --clip hero|lens|all --res 960x540 --spp 6 --outdir renders/clips [--frames 43-84]
"""
import bpy
import os
import sys
import time
import argparse

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)

# hero orbit: rendered on twos (12 fps, 23 frames 43..87) then interpolated to 24 fps
# lens macro: rendered at full 24 fps (24 frames 157..180) to keep the rotating knurls crisp
CLIPS = {
    'hero': ('ANIM_Cam_Hero', list(range(43, 88, 2)), 'hero3d', 'hero'),
    'lens': ('ANIM_Cam_Lens', list(range(157, 181)), 'lens3d', 'lens'),
}


def parse():
    argv = sys.argv
    argv = argv[argv.index("--") + 1:] if "--" in argv else []
    p = argparse.ArgumentParser()
    p.add_argument("--clip", default="all")
    p.add_argument("--res", default="960x540")
    p.add_argument("--spp", type=int, default=6)
    p.add_argument("--adaptive", type=float, default=0.12)
    p.add_argument("--outdir", default="renders/clips")
    p.add_argument("--frames", default="")
    p.add_argument("--no-resume", action="store_true")
    p.add_argument("--exposure", type=float, default=None)
    p.add_argument("--quick", action="store_true", help="render one midpoint frame per clip")
    p.add_argument("--step", type=int, default=1, help="render every Nth frame (2 = 12 fps, interpolated to 24)")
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
    # lean fast bounces for the animation clips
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
    scene.render.image_settings.compression = 35
    if args.exposure is not None:
        scene.view_settings.exposure = args.exposure
    else:
        scene.view_settings.exposure = 0.0

    # Explicit camera selection for clip rendering: unbind timeline-marker cameras so
    # scene.frame_set() cannot switch the active camera mid-clip.
    for m in scene.timeline_markers:
        m.camera = None

    outroot = args.outdir if os.path.isabs(args.outdir) else os.path.join(ROOT, args.outdir)
    os.makedirs(outroot, exist_ok=True)
    clips = ['hero', 'lens'] if args.clip == 'all' else [args.clip]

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

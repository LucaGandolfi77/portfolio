#!/usr/bin/env python3
"""Compose the 10-second OTTAGONO moka presentation video (hybrid 3D + 2.5D, CRF 25)."""
import os
import sys
import math
import shutil
import argparse
import subprocess
import tempfile

import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = "ffmpeg"

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
W, H, FPS, NFRAMES = 1920, 1080, 24, 240
FONT_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"

SHOTS = [
    ("wide", 1, 42),
    ("orbit3d", 43, 84),
    ("octagon", 85, 114),
    ("coffee3d", 115, 144),
    ("breakfast", 145, 180),
    ("final", 181, 240),
]


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def smoother(t):
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (6.0 * t - 15.0) + 10.0)


def load_rgb(path):
    return Image.open(path).convert("RGB")


def upscale_clip(img, sharpen=0.75):
    out = img.resize((W, H), Image.Resampling.LANCZOS)
    if sharpen > 0:
        out = out.filter(ImageFilter.UnsharpMask(radius=1.5, percent=int(sharpen * 100), threshold=2))
    return out


def kenburns(src, scale, cx, cy, sharpen=0.40):
    sw, sh = src.size
    scale = max(1.0, scale)
    cw, ch = sw / scale, sh / scale
    x0 = cx * sw - cw / 2.0
    y0 = cy * sh - ch / 2.0
    x0 = min(max(0.0, x0), sw - cw)
    y0 = min(max(0.0, y0), sh - ch)
    out = src.transform((W, H), Image.Transform.EXTENT, (x0, y0, x0 + cw, y0 + ch),
                        resample=Image.Resampling.BICUBIC)
    if sharpen > 0:
        out = out.filter(ImageFilter.UnsharpMask(radius=1.2, percent=int(sharpen * 100), threshold=2))
    return out


def prepare_clip(clips_dir, subdir, prefix, first_frame, last_frame, out_count):
    src_dir = os.path.join(clips_dir, subdir)
    frames = []
    for f in range(first_frame, last_frame + 1, 2):
        p = os.path.join(src_dir, f"{prefix}_{f:04d}.png")
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing clip frame: {p}")
        frames.append(p)
    tmp = tempfile.mkdtemp(prefix=f"ottagono_{prefix}_", dir="/tmp/opencode")
    try:
        for i, p in enumerate(frames):
            os.symlink(os.path.abspath(p), os.path.join(tmp, f"in_{i:04d}.png"))
        pattern = os.path.join(tmp, "out_%04d.png")
        vf = "minterpolate=fps=24:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1:scd=none"
        cmd = [FFMPEG, "-y", "-loglevel", "error", "-framerate", "12",
               "-i", os.path.join(tmp, "in_%04d.png"), "-vf", vf, "-frames:v", str(out_count),
               "-pix_fmt", "rgb24", pattern]
        subprocess.run(cmd, check=True)
        outs = []
        for i in range(1, out_count + 1):
            p = os.path.join(tmp, f"out_{i:04d}.png")
            if not os.path.exists(p):
                break
            outs.append(Image.open(p).convert("RGB"))
        if not outs:
            raise RuntimeError("minterpolate produced no frames")
        while len(outs) < out_count:
            outs.append(outs[-1].copy())
        return outs[:out_count]
    except Exception as e:
        print("  minterpolate fallback (frame duplication):", e)
        outs = []
        for p in frames:
            im = Image.open(p).convert("RGB")
            outs.append(im)
            outs.append(im)
        return outs[:out_count]
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ----------------------------------------------------------------------------
# Titles & finishing
# ----------------------------------------------------------------------------

def draw_tracked(draw, x, y, text, font, fill, tracking=0.0, align="left"):
    widths = [draw.textlength(ch, font=font) for ch in text]
    total = sum(widths) + tracking * max(0, len(text) - 1)
    if align == "center":
        x = x - total / 2.0
    elif align == "right":
        x = x - total
    cx = x
    for ch, w in zip(text, widths):
        draw.text((cx, y), ch, font=font, fill=fill)
        cx += w + tracking
    return total


def make_overlay(items, rects=()):
    SS = 2
    canvas = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    for rc in rects:
        x0, y0, x1, y1, col = rc
        d.rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], fill=col)
    for it in items:
        f = ImageFont.truetype(it["font"], int(it["size"] * SS))
        draw_tracked(d, it["x"] * SS, it["y"] * SS, it["text"], f, it["color"],
                     tracking=it.get("tracking", 0.0) * SS, align=it.get("align", "left"))
    return canvas.resize((W, H), Image.Resampling.LANCZOS)


def add_alpha(img, overlay, alpha):
    if alpha <= 0.001:
        return img
    ov = overlay
    if alpha < 0.999:
        a = np.asarray(overlay, dtype=np.float32).copy()
        a[..., 3] *= alpha
        ov = Image.fromarray(np.clip(a, 0, 255).astype(np.uint8), "RGBA")
    base = img.convert("RGBA")
    base.alpha_composite(ov)
    return base.convert("RGB")


def build_scrim():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    xn = xx / (W - 1.0)
    yn = yy / (H - 1.0)
    ax = np.clip((0.62 - xn) / 0.52, 0.0, 1.0)
    ay = np.clip((yn - 0.40) / 0.46, 0.0, 1.0)
    a = ax * ay
    a = a * a * (3.0 - 2.0 * a)
    arr = np.zeros((H, W, 4), dtype=np.uint8)
    arr[..., 0] = 9
    arr[..., 1] = 14
    arr[..., 2] = 11
    arr[..., 3] = np.clip(a * 0.74 * 255.0, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGBA")


def build_titles():
    off_white = (246, 243, 236, 255)
    soft_white = (234, 230, 222, 255)
    copper = (228, 146, 86, 255)
    dim = (210, 207, 198, 255)
    open_title = make_overlay([
        {"text": "OTTAGONO", "x": 116, "y": 802, "size": 96, "font": FONT_BOLD,
         "tracking": 7, "color": off_white},
        {"text": "MOKA 3 TAZZE  /  ALLUMINIO SATINATO", "x": 122, "y": 944, "size": 21,
         "font": FONT_REG, "tracking": 3.8, "color": soft_white},
        {"text": "CAFFÈ, ALLUMINIO, MATTINA", "x": 122, "y": 976, "size": 15,
         "font": FONT_REG, "tracking": 3.2, "color": dim},
    ], rects=[(122, 924, 194, 929, copper)])
    close_title = make_overlay([
        {"text": "OTTAGONO", "x": 112, "y": 782, "size": 102, "font": FONT_BOLD,
         "tracking": 7, "color": off_white},
        {"text": "IL CAFFÈ HA UN'ALTRA FORMA", "x": 120, "y": 938, "size": 21,
         "font": FONT_REG, "tracking": 3.8, "color": soft_white},
        {"text": "MOKA 3 TAZZE  —  DESIGN CONCEPT  /  STUDIO FILM", "x": 120, "y": 968, "size": 15,
         "font": FONT_REG, "tracking": 3.0, "color": dim},
    ], rects=[(120, 918, 196, 923, copper)])
    return open_title, close_title


def build_vignette():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx / (W - 1) - 0.5) * 2.0
    ny = (yy / (H - 1) - 0.5) * 2.0
    r = np.sqrt(nx * nx * 0.85 + ny * ny)
    v = 1.0 - 0.10 * np.clip((r - 0.35) / 0.95, 0, 1) ** 1.8
    return v[..., None]


def finish_frame(img, frame_no, vig, grain_strength=1.7):
    arr = np.asarray(img, dtype=np.float32)
    arr *= vig
    rng = np.random.default_rng(5000 + frame_no)
    noise = rng.normal(0.0, grain_strength, (H, W, 1)).astype(np.float32)
    arr += noise
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def fade_img(img, factor):
    if factor >= 0.999:
        return img
    arr = (np.asarray(img, dtype=np.float32) * factor).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", default=os.path.join(ROOT, "renders", "final"))
    ap.add_argument("--clips", default=os.path.join(ROOT, "renders", "clips"))
    ap.add_argument("--out", default=os.path.join(ROOT, "renders", "video_frames"))
    ap.add_argument("--video", default=os.path.join(ROOT, "video", "ottagono_presentation_1080p24.mp4"))
    ap.add_argument("--preview", action="store_true")
    ap.add_argument("--skip-existing", action="store_true")
    args = ap.parse_args()

    os.makedirs("/tmp/opencode", exist_ok=True)
    os.makedirs(args.out, exist_ok=True)
    os.makedirs(os.path.dirname(args.video), exist_ok=True)

    still_paths = {
        "hero": os.path.join(args.stills, "01_hero_front.png"),
        "octagon": os.path.join(args.stills, "02_octagon_macro.png"),
        "handle": os.path.join(args.stills, "03_handle_lid.png"),
        "openlid": os.path.join(args.stills, "04_open_lid_coffee.png"),
        "breakfast": os.path.join(args.stills, "05_breakfast_set.png"),
        "kitchen": os.path.join(args.stills, "06_kitchen_wide.png"),
    }
    for k, p in still_paths.items():
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing final still {k}: {p}")
    stills = {k: load_rgb(p) for k, p in still_paths.items()}
    for k in stills:
        if stills[k].size != (W, H):
            stills[k] = stills[k].resize((W, H), Image.Resampling.LANCZOS)

    print("Preparing 3D clips (orbit: minterpolate 12 -> 24 fps; coffee clip: native 24 fps)...")
    orbit_clip = prepare_clip(args.clips, "orbit3d", "orbit", 43, 87, 42)
    coffee_clip = []
    for f in range(115, 145):
        p = os.path.join(args.clips, "coffee3d", f"coffee_{f:04d}.png")
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing clip frame: {p}")
        coffee_clip.append(Image.open(p).convert("RGB"))
    orbit_clip = [upscale_clip(im) for im in orbit_clip]
    coffee_clip = [upscale_clip(im) for im in coffee_clip]

    open_title, close_title = build_titles()
    scrim = build_scrim()
    vig = build_vignette()

    def wide_frame(i):
        t = smooth(i / 41.0)
        return kenburns(stills["kitchen"], 1.03 + 0.085 * t, 0.50 - 0.030 * t, 0.50 + 0.095 * t, sharpen=0.40)

    def octagon_frame(i):
        t = smooth(i / 29.0)
        return kenburns(stills["octagon"], 1.00 + 0.10 * t, 0.50 + 0.0 * t, 0.50 + 0.030 * t, sharpen=0.45)

    def breakfast_frame(i):
        t = smooth(i / 35.0)
        return kenburns(stills["breakfast"], 1.00 + 0.085 * t, 0.50 + 0.015 * t, 0.50 + 0.025 * t, sharpen=0.40)

    def final_frame(i):
        t = smoother(i / 59.0)
        return kenburns(stills["hero"], 1.095 - 0.095 * t, 0.500, 0.478 + 0.022 * t, sharpen=0.40)

    total = NFRAMES
    if args.preview:
        frame_iter = [1, 20, 42, 43, 64, 84, 85, 100, 114, 115, 122, 132, 144, 145, 162, 180, 181, 210, 240]
    else:
        frame_iter = range(1, total + 1)
    fade_in_frames = 9
    fade_out_frames = 9

    for fno in frame_iter:
        out_path = os.path.join(args.out, f"frame_{fno:04d}.png")
        if args.skip_existing and os.path.exists(out_path):
            continue
        if fno <= 42:
            img = wide_frame(fno - 1)
            if fno <= 13:
                ta = smooth((fno - 2) / 9.0)
            elif fno >= 32:
                ta = 1.0 - smooth((fno - 31) / 7.0)
            else:
                ta = 1.0
            ta_c = max(0.0, min(1.0, ta))
            img = add_alpha(img, scrim, ta_c)
            img = add_alpha(img, open_title, ta_c)
            if fno <= fade_in_frames:
                img = fade_img(img, smooth((fno - 1) / float(fade_in_frames)))
        elif fno <= 84:
            img = orbit_clip[fno - 43]
        elif fno <= 114:
            img = octagon_frame(fno - 85)
        elif fno <= 144:
            img = coffee_clip[fno - 115]
        elif fno <= 180:
            img = breakfast_frame(fno - 145)
        else:
            img = final_frame(fno - 181)
            if fno < 194:
                ta = 0.0
            elif fno < 207:
                ta = smooth((fno - 194) / 12.0)
            else:
                ta = 1.0
            img = add_alpha(img, scrim, ta)
            img = add_alpha(img, close_title, ta)
            if fno > total - fade_out_frames:
                img = fade_img(img, 1.0 - smooth((fno - (total - fade_out_frames)) / float(fade_out_frames)))
        img = finish_frame(img, fno, vig)
        img.save(out_path, optimize=False, compress_level=3)
        if fno % 20 == 0 or args.preview:
            print(f"  frame {fno:03d}/{total}", flush=True)

    if args.preview:
        print("Preview frames composed.")
        return

    print("Encoding H.264 MP4 (CRF 25)...")
    cmd = [
        FFMPEG, "-y", "-loglevel", "warning",
        "-framerate", str(FPS), "-start_number", "1",
        "-i", os.path.join(args.out, "frame_%04d.png"),
        "-frames:v", str(NFRAMES),
        "-c:v", "libx264", "-preset", "slow", "-crf", "25",
        "-pix_fmt", "yuv420p", "-profile:v", "high", "-level", "4.2",
        "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-movflags", "+faststart", "-an", args.video,
    ]
    subprocess.run(cmd, check=True)
    print("VIDEO_SAVED", args.video, os.path.getsize(args.video))
    poster = os.path.join(os.path.dirname(args.video), "ottagono_poster.jpg")
    Image.open(os.path.join(args.out, "frame_0238.png")).convert("RGB").save(poster, quality=93)
    print("POSTER_SAVED", poster)


if __name__ == "__main__":
    main()

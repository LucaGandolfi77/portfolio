#!/usr/bin/env python3
"""Compose the 10-second T-50 presentation video.

Hybrid pipeline:
  * 2.5D moves (slow push-ins / pull-outs) from the high-res Cycles stills
  * 3D Cycles clips: hero orbit rendered on twos and interpolated to 24 fps with
    ffmpeg minterpolate; lens macro rendered at native 24 fps to keep knurls crisp
  * title overlays, vignette, film grain, fades and H.264 encoding via imageio-ffmpeg

Requires: pillow, numpy, imageio-ffmpeg (system Python, not Blender).
Usage:
  python3 scripts/compose_video.py [--stills renders/final] [--clips renders/clips]
                                   [--out renders/video_frames] [--preview]
"""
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
FONT_LIGHT = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"

# Shot ranges (1-based inclusive), matching animate_t50.py
SHOTS = [
    ("wide", 1, 42),
    ("hero3d", 43, 84),
    ("top", 85, 120),
    ("rear", 121, 156),
    ("lens3d", 157, 180),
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


def load_rgba(path):
    return Image.open(path).convert("RGBA")


def resize_cover(img, w=W, h=H):
    """Resize keeping aspect (assumes 16:9 input) with LANCZOS."""
    if img.size == (w, h):
        return img
    return img.resize((w, h), Image.Resampling.LANCZOS)


def upscale_clip(img, sharpen=0.65):
    out = img.resize((W, H), Image.Resampling.LANCZOS)
    if sharpen > 0:
        out = out.filter(ImageFilter.UnsharpMask(radius=1.3, percent=int(sharpen * 100), threshold=2))
    return out


def kenburns(src, scale, cx, cy, sharpen=0.35):
    """Sub-pixel crop + resize from a 1920x1080 source. cx, cy normalised (0..1)."""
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
        out = out.filter(ImageFilter.UnsharpMask(radius=1.1, percent=int(sharpen * 100), threshold=2))
    return out


# ----------------------------------------------------------------------------
# Clip interpolation 12 fps -> 24 fps
# ----------------------------------------------------------------------------

def prepare_clip(clips_dir, subdir, prefix, first_frame, last_frame, out_count):
    src_dir = os.path.join(clips_dir, subdir)
    frames = []
    for f in range(first_frame, last_frame + 1, 2):
        p = os.path.join(src_dir, f"{prefix}_{f:04d}.png")
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing clip frame: {p}")
        frames.append(p)
    if len(frames) != out_count // 2:
        print(f"  note: {len(frames)} source frames for {out_count} output frames")
    tmp = tempfile.mkdtemp(prefix=f"t50_{prefix}_", dir="/tmp/opencode")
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
        if len(outs) == 0:
            raise RuntimeError("minterpolate produced no frames")
        while len(outs) < out_count:
            outs.append(outs[-1].copy())
        return outs[:out_count]
    except Exception as e:
        print("  minterpolate fallback (frame duplication):", e)
        outs = []
        for im_path in frames:
            im = Image.open(im_path).convert("RGB")
            outs.append(im)
            outs.append(im)
        return outs[:out_count]
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


# ----------------------------------------------------------------------------
# Titles & overlays
# ----------------------------------------------------------------------------

def draw_tracked(draw, x, y, text, font, fill, tracking=0.0, align="left"):
    """Draw text with manual tracking on a 2x canvas. Returns width."""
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


def make_overlay(items, rects=(), lines=()):
    """items: list of dict(text, x, y, size, font, tracking, color, align).
    Coordinates are in 1080p pixels. Rendered supersampled 2x for crisp AA."""
    SS = 2
    canvas = Image.new("RGBA", (W * SS, H * SS), (0, 0, 0, 0))
    d = ImageDraw.Draw(canvas)
    for ln in lines:
        x0, y0, x1, y1, col = ln
        d.rectangle([x0 * SS, y0 * SS, x1 * SS, y1 * SS], fill=col)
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


def build_titles():
    off_white = (246, 243, 236, 255)
    soft_white = (228, 224, 216, 255)
    accent = (226, 156, 96, 255)
    dim = (190, 186, 178, 255)
    # Opening title (lower-left of wide establishing shot)
    open_title = make_overlay([
        {"text": "T-50", "x": 126, "y": 828, "size": 104, "font": FONT_BOLD,
         "tracking": 7, "color": off_white},
        {"text": "SATIN ALUMINIUM MIRRORLESS", "x": 132, "y": 972, "size": 21,
         "font": FONT_REG, "tracking": 4.6, "color": soft_white},
        {"text": "CONCEPT STUDY  /  STUDIO SERIES", "x": 132, "y": 1002, "size": 16,
         "font": FONT_REG, "tracking": 3.4, "color": dim},
    ], rects=[(132, 952, 202, 956, accent)])
    # Closing title (lower-left of final hero pull-back)
    close_title = make_overlay([
        {"text": "T-50", "x": 126, "y": 786, "size": 124, "font": FONT_BOLD,
         "tracking": 8, "color": off_white},
        {"text": "SATIN ALUMINIUM  /  18-55 mm F2.8-4 OIS", "x": 132, "y": 954, "size": 22,
         "font": FONT_REG, "tracking": 4.0, "color": soft_white},
        {"text": "DESIGN CONCEPT  —  STUDIO FILM", "x": 132, "y": 986, "size": 16,
         "font": FONT_REG, "tracking": 3.4, "color": dim},
    ], rects=[(132, 930, 212, 935, accent)])
    return open_title, close_title


# ----------------------------------------------------------------------------
# Frame finishing: vignette + grain
# ----------------------------------------------------------------------------

def build_vignette():
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = (xx / (W - 1) - 0.5) * 2.0
    ny = (yy / (H - 1) - 0.5) * 2.0
    r = np.sqrt(nx * nx * 0.85 + ny * ny)
    v = 1.0 - 0.11 * np.clip((r - 0.35) / 0.95, 0, 1) ** 1.8
    return v[..., None]


def finish_frame(img, frame_no, vig, grain_strength=2.3):
    arr = np.asarray(img, dtype=np.float32)
    arr *= vig
    rng = np.random.default_rng(1000 + frame_no)
    noise = rng.normal(0.0, grain_strength, (H, W, 1)).astype(np.float32)
    arr += noise
    arr = np.clip(arr, 0, 255).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


def fade_img(img, factor):
    if factor >= 0.999:
        return img
    arr = (np.asarray(img, dtype=np.float32) * factor).astype(np.uint8)
    return Image.fromarray(arr, "RGB")


# ----------------------------------------------------------------------------
# Main
# ----------------------------------------------------------------------------

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--stills", default=os.path.join(ROOT, "renders", "final"))
    ap.add_argument("--clips", default=os.path.join(ROOT, "renders", "clips"))
    ap.add_argument("--out", default=os.path.join(ROOT, "renders", "video_frames"))
    ap.add_argument("--video", default=os.path.join(ROOT, "video", "t50_presentation_1080p24.mp4"))
    ap.add_argument("--preview", action="store_true", help="compose only a few sample frames")
    ap.add_argument("--skip-existing", action="store_true")
    args = ap.parse_args()

    os.makedirs("/tmp/opencode", exist_ok=True)
    os.makedirs(args.out, exist_ok=True)
    os.makedirs(os.path.dirname(args.video), exist_ok=True)

    still_paths = {
        "hero": os.path.join(args.stills, "01_hero_front.png"),
        "top": os.path.join(args.stills, "02_top_plate.png"),
        "detail": os.path.join(args.stills, "03_detail_knurling.png"),
        "rear": os.path.join(args.stills, "04_rear_lcd.png"),
        "lens": os.path.join(args.stills, "05_lens_macro.png"),
        "wide": os.path.join(args.stills, "06_studio_wide.png"),
    }
    for k, p in still_paths.items():
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing final still {k}: {p}")

    stills = {k: load_rgb(p) for k, p in still_paths.items()}
    for k in stills:
        if stills[k].size != (W, H):
            stills[k] = resize_cover(stills[k])

    print("Preparing 3D clips (hero orbit: minterpolate 12 -> 24 fps; lens macro: native 24 fps)...")
    hero_clip = prepare_clip(args.clips, "hero3d", "hero", 43, 87, 42)
    lens_clip = []
    for f in range(157, 181):
        p = os.path.join(args.clips, "lens3d", f"lens_{f:04d}.png")
        if not os.path.exists(p):
            raise FileNotFoundError(f"Missing clip frame: {p}")
        lens_clip.append(Image.open(p).convert("RGB"))
    hero_clip = [upscale_clip(im) for im in hero_clip]
    lens_clip = [upscale_clip(im) for im in lens_clip]

    open_title, close_title = build_titles()
    vig = build_vignette()

    def wide_frame(i):
        t = smooth(i / 41.0)
        return kenburns(stills["wide"], 1.00 + 0.11 * t, 0.50 + (-0.035) * t, 0.50 + 0.14 * t, sharpen=0.35)

    def top_frame(i):
        t = smooth(i / 35.0)
        return kenburns(stills["top"], 1.00 + 0.09 * t, 0.50 + 0.012 * t, 0.50 - 0.085 * t, sharpen=0.35)

    def rear_frame(i):
        t = smooth(i / 35.0)
        return kenburns(stills["rear"], 1.00 + 0.085 * t, 0.50 - 0.012 * t, 0.50 + 0.055 * t, sharpen=0.35)

    def final_frame(i):
        t = smoother(i / 59.0)
        return kenburns(stills["hero"], 1.115 - 0.115 * t, 0.455 + 0.045 * t, 0.53 - 0.03 * t, sharpen=0.35)

    total = NFRAMES
    if args.preview:
        picks = [1, 20, 42, 43, 64, 84, 85, 100, 120, 121, 140, 156, 157, 168, 180, 181, 210, 240]
        frame_iter = picks
    else:
        frame_iter = range(1, total + 1)

    # opening fade-in and closing fade-out
    fade_in_frames = 9
    fade_out_frames = 9

    for fno in frame_iter:
        out_path = os.path.join(args.out, f"frame_{fno:04d}.png")
        if args.skip_existing and os.path.exists(out_path):
            continue
        if fno <= 42:
            i = fno - 1
            img = wide_frame(i)
            # opening title fade in / hold / out
            if fno <= 13:
                ta = smooth((fno - 2) / 9.0)
            elif fno >= 32:
                ta = 1.0 - smooth((fno - 31) / 7.0)
            else:
                ta = 1.0
            img = add_alpha(img, open_title, max(0.0, min(1.0, ta)))
            if fno <= fade_in_frames:
                img = fade_img(img, smooth((fno - 1) / float(fade_in_frames)))
        elif fno <= 84:
            img = hero_clip[fno - 43]
        elif fno <= 120:
            img = top_frame(fno - 85)
        elif fno <= 156:
            img = rear_frame(fno - 121)
        elif fno <= 180:
            img = lens_clip[fno - 157]
        else:
            i = fno - 181
            img = final_frame(i)
            # closing title fade in and hold
            if fno < 194:
                ta = 0.0
            elif fno < 207:
                ta = smooth((fno - 194) / 12.0)
            else:
                ta = 1.0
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

    # ---------------- Encode MP4 ----------------
    print("Encoding H.264 MP4...")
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
    # poster frame
    poster = os.path.join(os.path.dirname(args.video), "t50_poster.jpg")
    Image.open(os.path.join(args.out, "frame_0238.png")).convert("RGB").save(poster, quality=93)
    print("POSTER_SAVED", poster)


if __name__ == "__main__":
    main()

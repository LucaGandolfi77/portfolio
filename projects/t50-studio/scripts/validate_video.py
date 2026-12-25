#!/usr/bin/env python3
"""Validate the final MP4 and extract a few check frames for visual QA."""
import os
import re
import sys
import json
import subprocess

try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = "ffmpeg"

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
VIDEO = os.path.join(ROOT, "video", "t50_presentation_1080p24.mp4")
OUTDIR = os.path.join(ROOT, "renders", "video_check")


def main():
    os.makedirs(OUTDIR, exist_ok=True)
    p = subprocess.run([FFMPEG, "-hide_banner", "-i", VIDEO], capture_output=True, text=True)
    txt = p.stderr
    info = {}
    m = re.search(r"Duration: (\d+):(\d+):(\d+\.\d+)", txt)
    if m:
        info["duration_s"] = round(int(m.group(1)) * 3600 + int(m.group(2)) * 60 + float(m.group(3)), 3)
    m = re.search(r"Video: (\w+)", txt)
    if m:
        info["codec"] = m.group(1)
    m = re.search(r"\b(yuv\d+p)\b", txt)
    if m:
        info["pix_fmt"] = m.group(1)
    m = re.search(r"(\d{3,4})x(\d{3,4})", txt)
    if m:
        info["width"] = int(m.group(1))
        info["height"] = int(m.group(2))
    m = re.search(r"(\d+(?:\.\d+)?) fps", txt)
    if m:
        info["fps"] = float(m.group(1))
    info["size_bytes"] = os.path.getsize(VIDEO)
    try:
        nframes, secs = imageio_ffmpeg.count_frames_and_secs(VIDEO)
        info["frames"] = int(nframes)
        info["seconds"] = round(float(secs), 3)
    except Exception as e:
        info["frames_error"] = str(e)
    print(json.dumps(info, indent=2))

    ok = True
    if info.get("width") != 1920 or info.get("height") != 1080:
        ok = False
    if abs(info.get("fps", 0) - 24.0) > 0.05:
        ok = False
    if abs(info.get("duration_s", 0) - 10.0) > 0.08:
        ok = False
    if info.get("pix_fmt") != "yuv420p":
        ok = False
    # extract check frames
    times = [0.4, 1.5, 2.6, 4.3, 5.8, 7.3, 9.2, 9.8]
    for i, t in enumerate(times):
        out = os.path.join(OUTDIR, f"check_{i:02d}_{t:.1f}s.jpg")
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-ss", str(t), "-i", VIDEO,
                        "-frames:v", "1", "-q:v", "2", out], check=True)
    print("VIDEO_VALID" if ok else "VIDEO_INVALID", info)
    if not ok:
        sys.exit(1)


if __name__ == "__main__":
    main()

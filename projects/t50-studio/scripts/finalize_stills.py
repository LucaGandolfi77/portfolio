#!/usr/bin/env python3
"""Finalize raw Cycles stills: convert to 1920x1080, gentle sharpen if upscaled, save PNG.

Usage: python3 scripts/finalize_stills.py [--raw renders/final_raw] [--out renders/final]
       [--only 01_hero_front.png,...]
"""
import os
import sys
import argparse
from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw", default=os.path.join(ROOT, "renders", "final_raw"))
    ap.add_argument("--out", default=os.path.join(ROOT, "renders", "final"))
    ap.add_argument("--only", default="")
    ap.add_argument("--width", type=int, default=1920)
    ap.add_argument("--height", type=int, default=1080)
    args = ap.parse_args()
    os.makedirs(args.out, exist_ok=True)
    only = [x.strip() for x in args.only.split(",") if x.strip()]
    names = sorted(f for f in os.listdir(args.raw) if f.lower().endswith(".png"))
    for f in names:
        if only and f not in only:
            continue
        src = Image.open(os.path.join(args.raw, f)).convert("RGB")
        upscaled = False
        if src.size != (args.width, args.height):
            upscaled = True
            src = src.resize((args.width, args.height), Image.Resampling.LANCZOS)
            src = src.filter(ImageFilter.UnsharpMask(radius=1.15, percent=55, threshold=2))
        out = os.path.join(args.out, f)
        src.save(out, optimize=False)
        print("FINALIZED", f, f"upscaled={upscaled}", flush=True)


if __name__ == "__main__":
    main()

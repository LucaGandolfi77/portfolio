#!/usr/bin/env python3
"""Validate final still dimensions / files and write a small text report."""
import os
import sys
import json
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FINAL = os.path.join(ROOT, "renders", "final")
REPORTS = os.path.join(ROOT, "reports")
FILES = ["01_hero_front.png", "02_top_plate.png", "03_detail_knurling.png",
         "04_rear_lcd.png", "05_lens_macro.png", "06_studio_wide.png"]


def main():
    os.makedirs(REPORTS, exist_ok=True)
    rep = {"files": {}, "ok": True}
    for f in FILES:
        p = os.path.join(FINAL, f)
        if not os.path.exists(p):
            rep["files"][f] = {"exists": False}
            rep["ok"] = False
            continue
        with Image.open(p) as im:
            rep["files"][f] = {"exists": True, "size": list(im.size), "mode": im.mode,
                               "bytes": os.path.getsize(p)}
            if im.size != (1920, 1080):
                rep["ok"] = False
    for extra in ["contact_sheet.jpg"]:
        p = os.path.join(FINAL, extra)
        rep["files"][extra] = {"exists": os.path.exists(p),
                               "bytes": os.path.getsize(p) if os.path.exists(p) else 0}
    out = os.path.join(REPORTS, "stills_validation.json")
    with open(out, "w") as fh:
        json.dump(rep, fh, indent=2)
    print(json.dumps(rep, indent=2))
    if not rep["ok"]:
        sys.exit(1)


if __name__ == "__main__":
    main()

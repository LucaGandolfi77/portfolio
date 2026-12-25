#!/usr/bin/env python3
"""Create contact sheets and web-friendly JPEG versions of final ABISSO 300 renders."""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FINAL = os.path.join(ROOT, "renders", "final")
DRAFTS = os.path.join(ROOT, "renders", "drafts")
FONT_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"

ITEMS = [
    ("01_hero_front.png", "01  HERO — FOREST GREEN CHRONOGRAPH"),
    ("02_dial_macro.png", "02  DIAL MACRO — SUNBURST & SUBDIALS"),
    ("03_bezel_crown.png", "03  BEZEL, CROWN & CHRONO PUSHERS"),
    ("04_bracelet_clasp.png", "04  BRACELET & FOLDING CLASP"),
    ("05_lume_night.png", "05  LUME — NIGHT SHOT"),
    ("06_studio_wide.png", "06  STUDIO — SET & LIGHTING RIG"),
]


def tracked(draw, x, y, text, font, fill, tracking=0.0):
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking
    return x


def make_contact_sheet(path, items, title="ABISSO 300", subtitle="FINAL STILLS  /  CYCLES CPU  /  1920 × 1080",
                       base_dir=FINAL, tile_w=560, tile_h=315, margin=52, header=118, caption_h=38,
                       gap=26, title_size=34):
    cols, rows = 3, 2
    W = margin * 2 + cols * tile_w + (cols - 1) * gap
    H = margin + header + rows * (tile_h + caption_h) + (rows - 1) * gap + margin - 10
    sheet = Image.new("RGB", (W, H), (22, 24, 25))
    d = ImageDraw.Draw(sheet)
    f_title = ImageFont.truetype(FONT_BOLD, title_size)
    f_sub = ImageFont.truetype(FONT_REG, max(11, int(title_size * 0.44)))
    f_cap = ImageFont.truetype(FONT_BOLD, max(11, int(title_size * 0.41)))
    tracked(d, margin, margin, title, f_title, (238, 235, 228), 6 if title_size > 20 else 4.5)
    tracked(d, margin + 4, margin + int(title_size * 1.45), subtitle, f_sub, (162, 162, 160), 3.0)
    d.rectangle([margin + 4, margin + int(title_size * 2.35), margin + 86, margin + int(title_size * 2.35) + 4],
                fill=(226, 146, 88))
    for idx, (fname, cap) in enumerate(items):
        p = os.path.join(base_dir, fname)
        if not os.path.exists(p):
            print("MISSING", p)
            continue
        r, c = divmod(idx, cols)
        x = margin + c * (tile_w + gap)
        y = margin + header + r * (tile_h + caption_h + gap)
        im = Image.open(p).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        tracked(d, x + 2, y + tile_h + 13, cap, f_cap, (214, 212, 206), 1.6)
    sheet.save(path, quality=93, optimize=True)
    print("CONTACT_SHEET", path, sheet.size)


def main():
    make_contact_sheet(os.path.join(FINAL, "contact_sheet.jpg"), ITEMS)
    for fname, _ in ITEMS:
        p = os.path.join(FINAL, fname)
        if os.path.exists(p):
            jpg = os.path.join(FINAL, os.path.splitext(fname)[0] + ".jpg")
            Image.open(p).convert("RGB").save(jpg, quality=92, optimize=True, progressive=True)
    for folder, subtitle in [
        ("iter-02", "ITERATION 02  /  FIRST STUDIO LIGHT PASS"),
        ("iter-03", "ITERATION 03  /  DEEPER GREEN, LIGHT BALANCE"),
        ("iter-04", "ITERATION 04  /  CAMERA REFINEMENT"),
        ("iter-08", "ITERATION 08  /  BRACELET, CLASP & LUME CHECKS"),
    ]:
        base = os.path.join(DRAFTS, folder)
        if not os.path.isdir(base):
            continue
        items = [(f, c) for f, c in ITEMS if os.path.exists(os.path.join(base, f))]
        if not items:
            continue
        outp = os.path.join(DRAFTS, f"contact_sheet_{folder}.jpg")
        make_contact_sheet(outp, items, title="ABISSO 300 — DRAFT REVIEW", subtitle=subtitle,
                           base_dir=base, tile_w=560, tile_h=315, margin=44, header=96,
                           caption_h=26, gap=22, title_size=26)


if __name__ == "__main__":
    main()

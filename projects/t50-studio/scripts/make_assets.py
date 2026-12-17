#!/usr/bin/env python3
"""Create contact sheets and web-friendly JPEG versions of final renders."""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FINAL = os.path.join(ROOT, "renders", "final")
DRAFTS = os.path.join(ROOT, "renders", "drafts")
FONT_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
FONT_REG = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"

ITEMS = [
    ("01_hero_front.png", "01  HERO FRONT — SATIN ALUMINIUM"),
    ("02_top_plate.png", "02  TOP PLATE — KNURLED DIALS"),
    ("03_detail_knurling.png", "03  DETAIL — FILM SIMULATION DIAL"),
    ("04_rear_lcd.png", "04  REAR — LIVE LCD & CONTROLS"),
    ("05_lens_macro.png", "05  LENS — T 18-55mm F2.8-4 OIS"),
    ("06_studio_wide.png", "06  STUDIO — SET & LIGHTING RIG"),
]


def tracked(draw, x, y, text, font, fill, tracking=0.0):
    for ch in text:
        draw.text((x, y), ch, font=font, fill=fill)
        x += draw.textlength(ch, font=font) + tracking
    return x


def make_contact_sheet(path, items, title="T-50 STUDIO", subtitle="FINAL STILLS  /  CYCLES CPU  /  1920 × 1080"):
    tile_w, tile_h = 560, 315
    gap, margin, header, caption_h = 26, 52, 118, 38
    cols, rows = 3, 2
    W = margin * 2 + cols * tile_w + (cols - 1) * gap
    H = margin + header + rows * (tile_h + caption_h) + (rows - 1) * gap + margin - 10
    sheet = Image.new("RGB", (W, H), (24, 25, 27))
    d = ImageDraw.Draw(sheet)
    f_title = ImageFont.truetype(FONT_BOLD, 34)
    f_sub = ImageFont.truetype(FONT_REG, 15)
    f_cap = ImageFont.truetype(FONT_BOLD, 14)
    tracked(d, margin, margin, title, f_title, (238, 235, 228), 6)
    tracked(d, margin + 4, margin + 48, subtitle, f_sub, (162, 162, 160), 3.2)
    d.rectangle([margin + 4, margin + 80, margin + 86, margin + 84], fill=(224, 154, 96))
    errs = 0
    for idx, (fname, cap) in enumerate(items):
        p = os.path.join(FINAL, fname)
        if not os.path.exists(p):
            print("MISSING", p)
            errs += 1
            continue
        r, c = divmod(idx, cols)
        x = margin + c * (tile_w + gap)
        y = margin + header + r * (tile_h + caption_h + gap)
        im = Image.open(p).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        tracked(d, x + 2, y + tile_h + 13, cap, f_cap, (214, 212, 206), 1.6)
    sheet.save(path, quality=93, optimize=True)
    print("CONTACT_SHEET", path, sheet.size)
    return errs


def make_draft_sheet(path, folder_name, items, title, subtitle):
    tile_w, tile_h = 560, 315
    gap, margin, header, caption_h = 22, 44, 96, 26
    cols, rows = 3, 2
    W = margin * 2 + cols * tile_w + (cols - 1) * gap
    H = margin + header + rows * (tile_h + caption_h) + (rows - 1) * gap + margin
    sheet = Image.new("RGB", (W, H), (24, 25, 27))
    d = ImageDraw.Draw(sheet)
    f_title = ImageFont.truetype(FONT_BOLD, 26)
    f_sub = ImageFont.truetype(FONT_REG, 13)
    f_cap = ImageFont.truetype(FONT_BOLD, 12)
    tracked(d, margin, margin, title, f_title, (238, 235, 228), 4.5)
    tracked(d, margin + 2, margin + 38, subtitle, f_sub, (160, 160, 158), 2.4)
    d.rectangle([margin + 2, margin + 64, margin + 66, margin + 67], fill=(224, 154, 96))
    base = os.path.join(DRAFTS, folder_name)
    for idx, (fname, cap) in enumerate(items):
        p = os.path.join(base, fname)
        if not os.path.exists(p):
            print("MISSING_DRAFT", p)
            continue
        r, c = divmod(idx, cols)
        x = margin + c * (tile_w + gap)
        y = margin + header + r * (tile_h + caption_h + gap)
        im = Image.open(p).convert("RGB").resize((tile_w, tile_h), Image.Resampling.LANCZOS)
        sheet.paste(im, (x, y))
        tracked(d, x + 2, y + tile_h + 7, cap, f_cap, (206, 204, 198), 1.2)
    sheet.save(path, quality=92, optimize=True)
    print("DRAFT_SHEET", path, sheet.size)


def main():
    make_contact_sheet(os.path.join(FINAL, "contact_sheet.jpg"), ITEMS)
    # web JPEGs for final stills
    for fname, _ in ITEMS:
        p = os.path.join(FINAL, fname)
        if os.path.exists(p):
            jpg = os.path.join(FINAL, os.path.splitext(fname)[0] + ".jpg")
            Image.open(p).convert("RGB").save(jpg, quality=92, optimize=True, progressive=True)
    # optional draft contact sheets
    d_items = [(f, c) for f, c in ITEMS]
    for folder, title in [
        ("iter-02", "ITERATION 02  /  FIRST STUDIO LIGHT PASS"),
        ("iter-04", "ITERATION 04  /  ALL CAMERAS, RIG REFINEMENT"),
        ("iter-06", "ITERATION 06  /  DIAL FACE & LIGHT BALANCE"),
    ]:
        if os.path.isdir(os.path.join(DRAFTS, folder)):
            outp = os.path.join(DRAFTS, f"contact_sheet_{folder}.jpg")
            try:
                make_draft_sheet(outp, folder, d_items, "T-50 STUDIO — DRAFT REVIEW",
                                 title + "  /  CYCLES CPU  /  720 × 405")
            except Exception as e:
                print("draft sheet error", folder, e)


if __name__ == "__main__":
    main()

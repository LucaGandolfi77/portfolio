#!/usr/bin/env python3
"""Fashion Detect — local demo product illustrations (no external stock photos).

Usage: python3 projects/fashion-detect/tools/make_art.py
Writes assets/fashion/products/{sneakers,boots,dress,jeans,jacket,heels}.webp
"""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
OUT = PROJECT / 'assets' / 'fashion' / 'products'
OUT.mkdir(parents=True, exist_ok=True)


def gradient(w, h, top, bottom):
    img = Image.new('RGB', (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        c = tuple(int(top[i] + (bottom[i] - top[i]) * t) for i in range(3))
        for x in range(w):
            px[x, y] = c
    return img


def soft_plate(img, box, color, radius=34, blur=22):
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.ellipse(box, fill=color)
    layer = layer.filter(ImageFilter.GaussianBlur(blur))
    return Image.alpha_composite(img.convert('RGBA'), layer)


def base_card(top, bottom, glow):
    img = gradient(480, 600, top, bottom)
    img = soft_plate(img, (70, 280, 430, 560), glow, blur=46)
    # glass highlight card rim
    layer = Image.new('RGBA', img.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    d.rounded_rectangle((26, 26, 454, 574), radius=44, fill=(255, 255, 255, 14), outline=(255, 255, 255, 46), width=2)
    img = Image.alpha_composite(img, layer)
    return img


def draw_sneaker(d):
    white = (246, 248, 255, 255)
    shadow = (170, 185, 220, 255)
    mint = (110, 238, 200, 255)
    d.rounded_rectangle((96, 368, 388, 434), radius=28, fill=white)
    d.rounded_rectangle((96, 424, 388, 454), radius=16, fill=shadow)
    d.pieslice((150, 290, 338, 440), 180, 360, fill=white)
    d.polygon([(72, 428), (96, 384), (188, 398), (188, 452), (82, 448)], fill=white)
    d.polygon([(72, 432), (88, 408), (140, 418), (144, 448), (84, 446)], fill=shadow)
    d.rounded_rectangle((196, 336, 316, 384), radius=14, fill=shadow)
    d.line([(205, 352), (306, 352)], fill=white, width=7)
    d.line([(212, 368), (300, 368)], fill=white, width=7)
    d.polygon([(174, 380), (242, 344), (316, 382), (300, 398), (240, 368)], fill=mint)
    d.ellipse((86, 420, 140, 452), fill=mint)


def draw_boots(d):
    black = (22, 24, 38, 255)
    hi = (74, 82, 116, 255)
    gold = (255, 204, 120, 255)
    d.polygon([(208, 132), (300, 132), (314, 330), (336, 400), (336, 448), (166, 448), (176, 368), (206, 326)], fill=black)
    d.rounded_rectangle((160, 426, 342, 460), radius=14, fill=(10, 12, 22, 255))
    d.polygon([(214, 140), (232, 140), (236, 320), (210, 330)], fill=hi)
    d.rounded_rectangle((196, 136, 310, 158), radius=6, fill=hi)
    d.line([(248, 180), (258, 320)], fill=gold, width=3)
    d.ellipse((244, 176, 258, 190), fill=gold)


def draw_dress(d):
    red = (226, 48, 92, 255)
    dark = (155, 24, 68, 255)
    light = (255, 120, 158, 255)
    d.polygon([(218, 118), (262, 118), (272, 186), (330, 454), (150, 454), (208, 186)], fill=red)
    d.polygon([(206, 186), (238, 186), (214, 454), (150, 454)], fill=dark)
    d.polygon([(262, 118), (292, 138), (306, 176), (268, 186)], fill=red)
    d.polygon([(218, 118), (188, 138), (176, 176), (210, 186)], fill=red)
    d.line([(218, 186), (238, 186), (250, 330), (300, 454)], fill=light, width=5)
    d.arc((196, 208, 286, 266), 20, 160, fill=light, width=5)
    d.line([(206, 188), (270, 188)], fill=dark, width=7)


def draw_jeans(d):
    denim = (50, 98, 184, 255)
    dark = (26, 60, 128, 255)
    light = (120, 166, 236, 255)
    d.polygon([(166, 146), (314, 146), (338, 460), (270, 460), (240, 288), (210, 460), (142, 460)], fill=denim)
    d.rounded_rectangle((162, 136, 318, 188), radius=10, fill=denim)
    d.rounded_rectangle((160, 202, 180, 232), radius=5, fill=dark)
    d.rounded_rectangle((300, 202, 320, 232), radius=5, fill=dark)
    d.line([(240, 168), (240, 292)], fill=dark, width=5)
    d.line([(174, 196), (226, 196)], fill=light, width=4)
    d.line([(256, 196), (306, 196)], fill=light, width=4)
    d.line([(160, 232), (154, 440)], fill=dark, width=4)
    d.line([(320, 232), (326, 440)], fill=dark, width=4)
    d.ellipse((274, 162, 294, 182), fill=light)


def draw_jacket(d):
    leather = (128, 74, 42, 255)
    dark = (82, 44, 24, 255)
    light = (196, 128, 78, 255)
    gold = (255, 204, 120, 255)
    d.polygon([(160, 154), (320, 154), (372, 286), (336, 330), (308, 306), (308, 460), (172, 460), (172, 306), (144, 330), (108, 286)], fill=leather)
    d.polygon([(240, 154), (164, 160), (126, 300), (164, 306), (184, 210), (198, 460), (222, 460), (240, 250)], fill=dark)
    d.polygon([(240, 154), (316, 160), (354, 300), (316, 306), (296, 210), (282, 460), (258, 460), (240, 250)], fill=dark)
    d.polygon([(190, 154), (240, 206), (226, 154)], fill=light)
    d.polygon([(290, 154), (240, 206), (254, 154)], fill=light)
    d.line([(240, 206), (240, 454)], fill=gold, width=4)
    d.line([(240, 250), (232, 270)], fill=gold, width=3)
    d.line([(240, 306), (234, 328)], fill=gold, width=3)
    d.line([(240, 362), (234, 384)], fill=gold, width=3)
    d.line([(178, 348), (218, 348)], fill=dark, width=6)
    d.line([(262, 348), (302, 348)], fill=dark, width=6)


def draw_heels(d):
    black = (20, 22, 34, 255)
    hi = (86, 94, 132, 255)
    pink = (255, 122, 184, 255)
    d.polygon([(130, 380), (336, 330), (348, 374), (344, 426), (322, 388), (304, 448), (292, 448), (296, 374), (166, 420), (160, 454), (130, 454)], fill=black)
    d.polygon([(130, 380), (336, 330), (340, 348), (150, 400)], fill=hi)
    d.rounded_rectangle((130, 426, 164, 454), radius=8, fill=black)
    d.line([(340, 340), (346, 364)], fill=pink, width=4)


CARDS = [
    ('sneakers', 'White Sneakers', draw_sneaker, (24, 34, 76), (20, 66, 92), (90, 217, 255, 70)),
    ('boots', 'Black Leather Boots', draw_boots, (30, 22, 48), (42, 28, 72), (169, 139, 255, 80)),
    ('dress', 'Red Dress', draw_dress, (62, 16, 42), (118, 24, 62), (255, 105, 160, 85)),
    ('jeans', 'Blue Jeans', draw_jeans, (14, 30, 62), (20, 54, 98), (90, 160, 255, 80)),
    ('jacket', 'Brown Leather Jacket', draw_jacket, (44, 26, 18), (92, 48, 26), (255, 170, 96, 80)),
    ('heels', 'Black Heels', draw_heels, (20, 18, 36), (42, 26, 58), (255, 122, 184, 80)),
]

for name, title, fn, top, bottom, glow in CARDS:
    card = base_card(top, bottom, glow)
    layer = Image.new('RGBA', card.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(layer)
    fn(d)
    card = Image.alpha_composite(card, layer)
    card.convert('RGB').save(OUT / f'{name}.webp', 'WEBP', quality=86)
    print('ART', name)

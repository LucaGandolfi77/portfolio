#!/usr/bin/env python3
"""
Genera i decal e le carte stampate di AURORA in public/art/decal-*.webp.

    python3 scripts/generate-decals.py   (npm run decals)

Nessuna immagine esterna: poster, biglietti, etichette, quadrante
dell'orologio, spartito, insegna e macchie sono disegnati con PIL e i font
DejaVu di sistema. Output deterministico.
"""
import math
import os
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "public" / "art"
OUT.mkdir(parents=True, exist_ok=True)
FONTS = "/usr/share/fonts/truetype/dejavu"
SERIF = "DejaVuSerif.ttf"
SERIF_B = "DejaVuSerif-Bold.ttf"
SANS = "DejaVuSans.ttf"
SANS_B = "DejaVuSans-Bold.ttf"
MONO = "DejaVuSansMono-Bold.ttf"

AMBER = (242, 180, 94)
CREAM = (241, 228, 204)
CRIMSON = (184, 58, 52)
INK = (14, 11, 18)


def font(name, size):
    return ImageFont.truetype(os.path.join(FONTS, name), size)


def fit(draw, text, name, max_size, max_w, min_size=9):
    size = int(max_size)
    while size > min_size:
        f = font(name, size)
        box = draw.textbbox((0, 0), text, font=f)
        if box[2] - box[0] <= max_w:
            return f
        size -= 1
    return font(name, min_size)


def spaced(draw, cx, cy, text, f, fill, spacing=6):
    widths = [draw.textlength(ch, font=f) for ch in text]
    total = sum(widths) + spacing * max(0, len(text) - 1)
    x = cx - total / 2
    for ch, w in zip(text, widths):
        draw.text((x, cy), ch, font=f, fill=fill, anchor="lm")
        x += w + spacing


def vgradient(w, h, stops):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        t = y / max(1, h - 1)
        for i in range(len(stops) - 1):
            p0, c0 = stops[i]
            p1, c1 = stops[i + 1]
            if p0 <= t <= p1:
                k = (t - p0) / max(1e-6, p1 - p0)
                col = tuple(int(c0[j] + (c1[j] - c0[j]) * k) for j in range(3))
                break
        else:
            col = stops[-1][1]
        for x in range(w):
            px[x, y] = col
    return img


def overlay(img, draw_fn):
    ov = Image.new("RGBA", img.size, (0, 0, 0, 0))
    draw_fn(ImageDraw.Draw(ov), ov.size)
    return Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")


def paper(w, h, base, seed=1):
    rnd = random.Random(seed)
    img = vgradient(w, h, [(0, tuple(min(255, c + 10) for c in base)), (1, tuple(max(0, c - 18) for c in base))])
    d = ImageDraw.Draw(img, "RGBA")
    for _ in range(90):
        x, y = rnd.randrange(w), rnd.randrange(h)
        r = rnd.randint(8, 60)
        d.ellipse((x - r, y - r, x + r, y + r), fill=(60, 40, 20, rnd.randint(3, 10)))
    return img


def frame(d, w, h, color=AMBER, inset=16):
    d.rectangle((inset, inset, w - inset, h - inset), outline=color, width=3)
    d.rectangle((inset + 9, inset + 9, w - inset - 9, h - inset - 9), outline=color + (150,), width=1)


def grain(d, w, h, rnd, n=220, alpha=18):
    for _ in range(n):
        x, y = rnd.randrange(w), rnd.randrange(h)
        c = 255 if rnd.random() > 0.5 else 0
        d.point((x, y), fill=(c, c, c, alpha))


def save(img, name):
    path = OUT / f"{name}.webp"
    if img.mode == "RGBA":
        img.save(path, "WEBP", quality=88, method=6, exact=True)
    else:
        img.save(path, "WEBP", quality=86, method=6)
    print(f"wrote {path.name} ({path.stat().st_size} bytes)")


# ------------------------------------------------------------ posters

def poster_aurora():
    w, h = 512, 768
    img = vgradient(w, h, [(0, (8, 14, 32)), (0.5, (40, 26, 48)), (0.78, (150, 78, 48)), (1, (12, 8, 12))])

    def scene(od, _):
        od.ellipse((300, 330, 500, 530), fill=(255, 198, 120, 110))
        od.ellipse((352, 382, 448, 478), fill=(255, 222, 160, 200))
        # fascio dal proiettore
        od.polygon([(258, 430), (40, 250), (90, 210)], fill=(255, 214, 150, 70))
        # facciata
        od.rectangle((130, 420, 392, 600), fill=(24, 14, 20, 255))
        od.rectangle((118, 404, 404, 424), fill=(16, 9, 14, 255))
        od.rectangle((216, 384, 306, 404), fill=(16, 9, 14, 255))
        od.rectangle((158, 452, 364, 486), fill=(26, 16, 18, 255), outline=(242, 180, 94, 230), width=2)
        od.rectangle((174, 500, 230, 600), fill=(176, 110, 70, 90), outline=(242, 180, 94, 120))
        od.rectangle((236, 500, 286, 600), fill=(176, 110, 70, 90), outline=(242, 180, 94, 120))
        od.rectangle((292, 500, 348, 600), fill=(176, 110, 70, 90), outline=(242, 180, 94, 120))
        # poltrone
        for i in range(8):
            x = 40 + i * 56
            od.rounded_rectangle((x, 646, x + 40, 706), radius=8, fill=(122, 26, 34, 255))
            od.rectangle((x - 4, 696, x + 44, 708), fill=(20, 12, 16, 255))

    img = overlay(img, scene)
    d = ImageDraw.Draw(img, "RGBA")
    spaced(d, w / 2, 112, "AURORA", font(SERIF_B, 58), CREAM, 10)
    f2 = font(SANS_B, 13)
    spaced(d, w / 2, 162, "L'ULTIMA PELLICOLA", f2, AMBER, 4)
    d.line((150, 184, 362, 184), fill=AMBER + (150,), width=1)
    f3 = fit(d, "Cinema Aurora · Vignale di Sotto", SERIF, 18, 400)
    d.text((w / 2, 204), "Cinema Aurora · Vignale di Sotto", font=f3, fill=CREAM + (220,), anchor="mm")
    f4 = fit(d, "16 GIUGNO 1968 — ULTIMO SPETTACOLO", SANS_B, 13, 420)
    d.text((w / 2, 722), "16 GIUGNO 1968 — ULTIMO SPETTACOLO", font=f4, fill=AMBER, anchor="mm")
    frame(d, w, h)
    grain(d, w, h, random.Random(3))
    return img


def poster_ultimo():
    w, h = 512, 768
    img = vgradient(w, h, [(0, (18, 10, 16)), (0.55, (58, 26, 34)), (1, (16, 9, 12))])

    def scene(od, _):
        od.ellipse((60, 250, 420, 610), fill=(255, 214, 150, 38))
        od.ellipse((130, 330, 382, 582), fill=(255, 222, 165, 95))
        od.ellipse((226, 426, 312, 512), fill=(255, 232, 186, 220))
        od.polygon([(264, 462), (470, 300), (500, 370), (320, 520)], fill=(255, 214, 150, 85))
        # figura con cappello davanti allo schermo
        od.ellipse((66, 470, 138, 484), fill=(12, 7, 9, 255))
        od.rectangle((82, 460, 122, 484), fill=(12, 7, 9, 255))
        od.ellipse((84, 484, 120, 520), fill=(12, 7, 9, 255))
        od.polygon([(64, 520), (140, 520), (158, 648), (46, 648)], fill=(12, 7, 9, 255))
        # poltrone in primo piano
        for i in range(6):
            x = 260 + i * 44
            od.rounded_rectangle((x, 600, x + 32, 652), radius=7, fill=(104, 24, 32, 255))

    img = overlay(img, scene)
    d = ImageDraw.Draw(img, "RGBA")
    f1 = font(SERIF_B, 54)
    d.text((w / 2, 106), "L'ULTIMO", font=f1, fill=CREAM, anchor="mm")
    d.text((w / 2, 170), "SPETTACOLO", font=font(SERIF_B, 46), fill=AMBER, anchor="mm")
    d.line((130, 208, 382, 208), fill=CREAM + (140,), width=1)
    f2 = fit(d, "L'ultima notte del Cinema Aurora", SERIF, 19, 400)
    d.text((w / 2, 232), "L'ultima notte del Cinema Aurora", font=f2, fill=CREAM + (225,), anchor="mm")
    f3 = fit(d, "con Ada, Ettore, Nino, Pia e Mimo", SANS, 13, 380)
    d.text((w / 2, 690), "con Ada, Ettore, Nino, Pia e Mimo", font=f3, fill=CREAM + (190,), anchor="mm")
    f4 = fit(d, "SABATO 16 GIUGNO 1968 · ORE 21", SANS_B, 12, 400)
    d.text((w / 2, 720), "SABATO 16 GIUGNO 1968 · ORE 21", font=f4, fill=AMBER, anchor="mm")
    frame(d, w, h)
    grain(d, w, h, random.Random(5))
    return img


def poster_pellicola():
    w, h = 512, 768
    img = vgradient(w, h, [(0, (15, 9, 10)), (0.5, (44, 20, 18)), (1, (14, 8, 8))])
    ov = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    od = ImageDraw.Draw(ov)
    # fascia di pellicola diagonale
    od.polygon([(40, 470), (470, 250), (500, 318), (70, 538)], fill=(28, 16, 14, 255))
    od.polygon([(40, 470), (470, 250), (500, 318), (70, 538)], outline=(196, 142, 86, 130))
    for i in range(9):
        t = i / 8
        cx = 70 + t * 406
        cy = 500 - t * 210
        od.rounded_rectangle((cx - 22, cy - 22, cx + 22, cy + 22), radius=4, fill=(70, 42, 28, 255), outline=(214, 158, 96, 200))
    for i in range(16):
        t = i / 15
        cx = 52 + t * 426
        cy = 498 - t * 216
        od.ellipse((cx - 4, cy - 4, cx + 4, cy + 4), fill=(230, 196, 148, 220))
        od.ellipse((cx - 4, cy + 42, cx + 4, cy + 50), fill=(230, 196, 148, 220))
    # fiamma / alone
    for r, a in [(150, 30), (105, 50), (68, 90), (38, 160)]:
        od.ellipse((360 - r, 200 - r, 360 + r, 200 + r), fill=(255, 126, 52, a))
    od.polygon([(360, 120), (392, 190), (368, 168), (376, 214), (336, 190), (344, 152)], fill=(255, 178, 92, 220))
    img = Image.alpha_composite(img.convert("RGBA"), ov).convert("RGB")
    d = ImageDraw.Draw(img, "RGBA")
    f1 = font(SERIF_B, 50)
    d.text((w / 2, 86), "LA PELLICOLA", font=f1, fill=CREAM, anchor="mm")
    d.text((w / 2, 146), "CHE BRUCIA", font=font(SERIF_B, 54), fill=AMBER, anchor="mm")
    f2 = fit(d, "Trent'anni di Vignale in una bobina rossa", SERIF, 18, 410)
    d.text((w / 2, 196), "Trent'anni di Vignale in una bobina rossa", font=f2, fill=CREAM + (220,), anchor="mm")
    f3 = fit(d, "Non proiettare.", SERIF_B, 22, 300)
    d.text((w / 2, 640), "«Non proiettare.»", font=f3, fill=AMBER, anchor="mm")
    f4 = fit(d, "CINEMA AURORA · VIGNALE DI SOTTO · 1968", SANS_B, 12, 420)
    d.text((w / 2, 716), "CINEMA AURORA · VIGNALE DI SOTTO · 1968", font=f4, fill=CREAM + (190,), anchor="mm")
    frame(d, w, h)
    grain(d, w, h, random.Random(7))
    return img


def scaled(img, width):
    w, h = img.size
    return img.resize((width, int(h * width / w)), Image.LANCZOS)


def decal_board():
    w, h = 768, 576
    img = paper(w, h, (214, 196, 158), seed=11)
    d = ImageDraw.Draw(img, "RGBA")
    d.rectangle((10, 10, w - 10, h - 10), outline=(46, 30, 20, 255), width=14)
    d.rectangle((22, 22, w - 22, h - 22), outline=(122, 84, 52, 255), width=2)
    posters = [poster_ultimo(), poster_pellicola(), poster_aurora(), poster_ultimo()]
    rnd = random.Random(13)
    for i, p in enumerate(posters):
        small = scaled(p, 158)
        angle = rnd.uniform(-4, 4)
        rot = small.rotate(angle, expand=True, resample=Image.BICUBIC)
        x = 42 + i * 172
        y = 46 + (i % 2) * 10
        img.paste(rot, (x, y))
        d.rectangle((x + 4, y + 6, x + 154, y + 214), outline=(40, 26, 18, 160), width=1)
    # Avviso del Comune
    note = Image.new("RGBA", (420, 132), (240, 230, 206, 255))
    nd = ImageDraw.Draw(note)
    nd.rectangle((0, 0, 419, 131), outline=(90, 60, 40, 255), width=2)
    nd.text((210, 22), "COMUNE DI VIGNALE DI SOTTO", font=font(SANS_B, 14), fill=(52, 34, 24), anchor="mm")
    nd.text((210, 48), "Dal 17 giugno la sala comunale", font=font(SERIF, 15), fill=(60, 40, 28), anchor="mm")
    nd.text((210, 68), "sarà adibita a deposito.", font=font(SERIF, 15), fill=(60, 40, 28), anchor="mm")
    nd.text((210, 92), "Si ringrazia la cittadinanza.", font=font(SERIF, 13), fill=(84, 60, 44), anchor="mm")
    nd.ellipse((344, 78, 404, 122), outline=(150, 46, 40, 200), width=3)
    nd.text((374, 100), "VISTO", font=font(SANS_B, 9), fill=(150, 46, 40, 220), anchor="mm")
    note = note.rotate(-1.4, expand=True, resample=Image.BICUBIC, fillcolor=(0, 0, 0, 0))
    img.paste(note, (44, 398), note)
    # Nota manoscritta
    d.text((486, 430), "Ultimo spettacolo!", font=font(SERIF_B, 22), fill=(72, 34, 28, 230))
    d.text((486, 462), "Sabato 16 giugno, ore 21", font=font(SERIF, 16), fill=(72, 34, 28, 220))
    d.text((486, 488), "Cinema Aurora — Vignale", font=font(SERIF, 15), fill=(72, 34, 28, 210))
    grain(d, w, h, random.Random(15), n=400, alpha=16)
    return img


# ------------------------------------------------------------ piccoli stampati

def decal_sign():
    w, h = 640, 176
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((6, 6, w - 6, h - 6), radius=10, fill=(30, 18, 22, 255), outline=(201, 150, 78, 255), width=4)
    d.rounded_rectangle((16, 16, w - 16, h - 16), radius=6, outline=(201, 150, 78, 150), width=1)
    spaced(d, w / 2, h / 2 + 2, "BIGLIETTI", font(SERIF_B, 52), (255, 224, 164), 10)
    for x in (42, w - 42):
        d.ellipse((x - 7, h / 2 - 7, x + 7, h / 2 + 7), fill=(242, 180, 94, 255))
    return img


def decal_label():
    w, h = 640, 320
    label = paper(420, 190, (226, 206, 164), seed=21).convert("RGBA")
    d = ImageDraw.Draw(label, "RGBA")
    # bordo consumato
    d.rectangle((3, 3, 416, 186), outline=(120, 90, 60, 130), width=2)
    d.rectangle((46, 22, 374, 62), fill=(226, 206, 164, 255))
    d.line((46, 24, 374, 24), fill=(140, 110, 80, 120), width=1)
    d.line((46, 62, 374, 62), fill=(140, 110, 80, 120), width=1)
    # scritta a matita rossa
    red = (162, 48, 40, 235)
    f1 = font(SERIF_B, 46)
    d.text((210, 98), "AURORA", font=f1, fill=red, anchor="mm")
    f2 = font(SERIF_B, 24)
    spaced(d, 210, 142, "NON PROIETTARE", f2, red, 3)
    d.line((86, 162, 334, 160), fill=red, width=3)
    d.line((92, 168, 328, 165), fill=(162, 48, 40, 140), width=2)
    label = label.rotate(-4, expand=True, resample=Image.BICUBIC, fillcolor=(0, 0, 0, 0))
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    # ombra morbida
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    sd = ImageDraw.Draw(shadow)
    sd.rounded_rectangle((104, 66, 540, 262), radius=8, fill=(0, 0, 0, 90))
    shadow = shadow.filter(ImageFilter.GaussianBlur(6))
    img = Image.alpha_composite(img, shadow)
    img.paste(label, (98, 46), label)
    return img


def decal_ticket():
    w, h = 640, 300
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((10, 10, w - 10, h - 10), radius=14, fill=(233, 183, 176, 255), outline=(150, 78, 88, 255), width=4)
    d.rounded_rectangle((22, 22, w - 22, h - 22), radius=8, outline=(150, 78, 88, 130), width=1)
    # perforazioni
    for y in range(34, h - 28, 26):
        d.ellipse((4, y - 7, 16, y + 7), fill=(0, 0, 0, 0))
        d.ellipse((w - 16, y - 7, w - 4, y + 7), fill=(0, 0, 0, 0))
    for y in range(36, h - 28, 18):
        d.line((132, y, 132, y + 10), fill=(150, 78, 88, 150), width=2)
    ink = (74, 31, 36, 255)
    d.text((56, 72), "CINEMA AURORA", font=font(SERIF_B, 30), fill=ink, anchor="lm")
    d.text((56, 108), "Vignale di Sotto", font=font(SERIF, 18), fill=ink, anchor="lm")
    d.line((56, 128, 590, 128), fill=(150, 78, 88, 180), width=2)
    d.text((56, 166), "FILA 6  ·  POSTO 12", font=font(SANS_B, 26), fill=ink, anchor="lm")
    d.text((56, 206), "SABATO 16 GIUGNO 1968 — ORE 21", font=font(SANS_B, 16), fill=ink, anchor="lm")
    d.text((56, 240), "L'ULTIMO SPETTACOLO", font=font(SERIF, 17), fill=(120, 52, 56), anchor="lm")
    d.text((560, 244), "L. 120", font=font(SERIF_B, 22), fill=ink, anchor="rm")
    d.text((560, 74), "N. 0012", font=font(MONO, 18), fill=ink, anchor="rm")
    return img


def decal_sheet():
    w, h = 512, 360
    img = paper(w, h, (239, 226, 196), seed=31)
    d = ImageDraw.Draw(img, "RGBA")
    d.text((w / 2, 34), "NINNA NANNA", font=font(SERIF_B, 22), fill=(66, 42, 26), anchor="mm")
    d.text((w - 34, 34), "1949", font=font(SERIF, 14), fill=(100, 70, 48), anchor="rm")
    ink = (48, 30, 20, 235)
    rnd = random.Random(33)
    for s in range(4):
        top = 86 + s * 62
        for line in range(5):
            y = top + line * 7
            d.line((42, y, w - 42, y), fill=(90, 66, 46, 150), width=1)
        # note
        x = 70 + s * 14
        while x < w - 60:
            idx = rnd.randrange(5)
            y = top + idx * 7
            d.ellipse((x - 7, y - 5, x + 7, y + 5), fill=ink)
            d.line((x + 6, y, x + 6, y - 26), fill=ink, width=2)
            x += 26 + rnd.randint(0, 18)
    d.text((w - 44, 332), "per Ada", font=font(SERIF, 15), fill=(120, 50, 44, 230), anchor="rm")
    d.rectangle((3, 3, w - 4, h - 4), outline=(150, 120, 84, 120), width=2)
    return img


def decal_clock():
    size = 384
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    c = size / 2
    d.ellipse((12, 12, size - 12, size - 12), fill=(42, 26, 20, 255))
    d.ellipse((26, 26, size - 26, size - 26), fill=(239, 224, 196, 255), outline=(170, 128, 78, 255), width=3)
    ink = (44, 28, 22, 255)
    for i in range(60):
        a = math.radians(i * 6 - 90)
        r0 = 150 if i % 5 else 138
        wdt = 1 if i % 5 else 4
        d.line((c + math.cos(a) * r0, c + math.sin(a) * r0, c + math.cos(a) * 166, c + math.sin(a) * 166), fill=ink, width=wdt)
    fnum = font(SERIF_B, 36)
    for i in range(1, 13):
        a = math.radians(i * 30 - 90)
        r = 104
        d.text((c + math.cos(a) * r, c + math.sin(a) * r), str(i), font=fnum, fill=ink, anchor="mm")
    d.text((c, c - 46), "AURORA", font=font(SERIF_B, 16), fill=(120, 56, 44, 230), anchor="mm")
    d.text((c, c + 52), "VIGNALE", font=font(SANS_B, 11), fill=(120, 88, 62, 230), anchor="mm")
    d.ellipse((c - 8, c - 8, c + 8, c + 8), fill=(90, 58, 36, 255))
    return img


def decal_plate():
    w, h = 384, 128
    img = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((6, 6, w - 6, h - 6), radius=8, fill=(198, 150, 74, 255), outline=(92, 62, 30, 255), width=4)
    d.rounded_rectangle((16, 16, w - 16, h - 16), radius=5, outline=(92, 62, 30, 160), width=1)
    ink = (52, 32, 16, 255)
    spaced(d, w / 2, 48, "IMPERO 35", font(SERIF_B, 34), ink, 6)
    d.text((w / 2, 88), "CINEMA AURORA · VIGNALE", font=font(SANS_B, 15), fill=ink, anchor="mm")
    return img


def decal_grime():
    size = 512
    img = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    rnd = random.Random(41)
    for _ in range(34):
        x = rnd.randint(40, size - 40)
        y = rnd.choice([rnd.randint(20, 150), rnd.randint(150, size - 60)])
        rx = rnd.randint(24, 120)
        ry = rnd.randint(30, 110)
        a = rnd.randint(10, 34)
        layer = Image.new("RGBA", (size, size), (0, 0, 0, 0))
        ld = ImageDraw.Draw(layer)
        ld.ellipse((x - rx, y - ry, x + rx, y + ry), fill=(20, 12, 8, a))
        img = Image.alpha_composite(img, layer.filter(ImageFilter.GaussianBlur(12)))
    d = ImageDraw.Draw(img)
    for _ in range(18):
        x = rnd.randint(30, size - 30)
        y = rnd.randint(0, size // 2)
        length = rnd.randint(60, 240)
        d.line((x, y, x + rnd.randint(-10, 10), y + length), fill=(24, 14, 10, rnd.randint(14, 34)), width=rnd.randint(2, 6))
    return img


def main():
    save(poster_aurora(), "decal-poster-aurora")
    save(poster_ultimo(), "decal-poster-ultimo")
    save(poster_pellicola(), "decal-poster-pellicola")
    save(decal_board(), "decal-board-bacheca")
    save(decal_sign(), "decal-sign-biglietti")
    save(decal_label(), "decal-label-aurora")
    save(decal_ticket(), "decal-ticket")
    save(decal_sheet(), "decal-sheet-music")
    save(decal_clock(), "decal-clock-face")
    save(decal_plate(), "decal-projector-plate")
    save(decal_grime(), "decal-grime")


if __name__ == "__main__":
    main()

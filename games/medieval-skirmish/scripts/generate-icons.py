#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Medieval Skirmish -- PWA icon generator (pure Python standard library).

    python scripts/generate-icons.py

Draws a crisp blue shield on a parchment background with a gold castle
silhouette, encodes valid PNGs by hand (IHDR / IDAT / IEND + CRC32) and writes:

    public/icons/icon-192.png
    public/icons/icon-512.png
    public/icons/icon-maskable-512.png

Only struct, zlib and binascii are used. This is the dependency-free twin of
scripts/generate-icons.mjs; both produce the same visual motif.
"""

import binascii
import os
import struct
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(HERE, "..", "public", "icons"))

PNG_SIGNATURE = b"\x89PNG\r\n\x1a\n"

PARCHMENT = (236, 224, 194)
SHIELD = (47, 127, 224)        # #2f7fe0, matches TEAM_COLOR[0]
SHIELD_DARK = (27, 79, 145)
GOLD = (217, 164, 65)
GOLD_LIGHT = (240, 196, 92)
GOLD_DARK = (184, 134, 47)


def clamp(v):
    return 0 if v < 0 else (255 if v > 255 else int(v))


def png_chunk(tag, data):
    """PNG chunk = length + type + data + CRC32(type || data)."""
    return (
        struct.pack(">I", len(data))
        + tag
        + data
        + struct.pack(">I", binascii.crc32(tag + data) & 0xFFFFFFFF)
    )


def encode_png(size, pixels):
    """pixels is a bytearray of size*size*4 RGBA bytes."""
    stride = size * 4
    raw = bytearray()
    for y in range(size):
        raw.append(0)  # filter type: None
        raw.extend(pixels[y * stride:(y + 1) * stride])
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (
        PNG_SIGNATURE
        + png_chunk(b"IHDR", ihdr)
        + png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + png_chunk(b"IEND", b"")
    )


def shield_max_u(v):
    if v <= 0.58:
        return 1.0
    if v >= 1.0:
        return 0.0
    t = (v - 0.58) / 0.42
    return (1.0 - t) ** 0.65


def in_castle(u, v):
    # Left and right towers with crenellated tops.
    for lo, hi in ((-0.72, -0.42), (0.42, 0.72)):
        if lo <= u <= hi and 0.18 <= v <= 0.80:
            if v < 0.30 and int((u - lo) / 0.075) % 2 == 1:
                return False
            return True
    # Central keep wall.
    if abs(u) <= 0.55 and 0.38 <= v <= 0.80:
        return True
    # Tall center tower with crenellations.
    if abs(u) <= 0.20 and 0.06 <= v <= 0.80:
        if v < 0.18 and int((u + 0.20) / 0.066) % 2 == 1:
            return False
        return True
    return False


def draw_icon(size, scale):
    px = bytearray(size * size * 4)
    cx = size * 0.5
    top = size * (0.5 - 0.30 * scale)
    half_w = size * 0.29 * scale
    height = size * 0.60 * scale

    for y in range(size):
        uy = (y / size - 0.5) * 2.0
        for x in range(size):
            i = (y * size + x) * 4

            # Parchment with deterministic paper grain and a gentle vignette.
            grain = ((x * 37 + y * 91 + ((x * y) & 7)) % 17) - 8
            ux = (x / size - 0.5) * 2.0
            edge = max(abs(ux), abs(uy))
            vignette = clamp(max(0.0, edge - 0.55) * 28)
            px[i] = clamp(PARCHMENT[0] + grain - vignette)
            px[i + 1] = clamp(PARCHMENT[1] + grain - vignette)
            px[i + 2] = clamp(PARCHMENT[2] + grain - vignette)
            px[i + 3] = 255

            u = (x - cx) / half_w
            v = (y - top) / height
            if v < 0.0 or v > 1.0:
                continue
            max_u = shield_max_u(v)
            if abs(u) > max_u:
                continue

            # Gold rim and inner keyline.
            if v <= 0.045 or v >= 0.975 or abs(u) >= max_u - 0.055:
                color = GOLD_DARK
            elif abs(u) >= max_u - 0.095:
                color = GOLD_LIGHT
            else:
                color = SHIELD
                if in_castle(u, v):
                    color = GOLD
                    # Gate arch and arrow slits in shadowed blue.
                    if abs(u) <= 0.14 and 0.58 <= v <= 0.80:
                        color = SHIELD_DARK
                    for tc in (-0.57, 0.57):
                        if abs(u - tc) < 0.045 and 0.40 <= v <= 0.53:
                            color = SHIELD_DARK
                    # Brighten the center tower cap so the silhouette reads.
                    if v < 0.20 and abs(u) <= 0.20:
                        color = GOLD_LIGHT
            px[i] = color[0]
            px[i + 1] = color[1]
            px[i + 2] = color[2]
            px[i + 3] = 255
    return px


def verify_png(path):
    """Re-read the file and validate signature, chunks and CRCs."""
    with open(path, "rb") as handle:
        blob = handle.read()
    assert blob[:8] == PNG_SIGNATURE, "%s: bad signature" % path
    offset = 8
    seen = []
    while offset < len(blob):
        length = struct.unpack_from(">I", blob, offset)[0]
        tag = blob[offset + 4:offset + 8]
        data = blob[offset + 8:offset + 8 + length]
        stored = struct.unpack_from(">I", blob, offset + 8 + length)[0]
        actual = binascii.crc32(tag + data) & 0xFFFFFFFF
        assert stored == actual, "%s: CRC mismatch in %r" % (path, tag)
        seen.append(tag)
        offset += 12 + length
    assert seen == [b"IHDR", b"IDAT", b"IEND"], "%s: bad chunk order" % path
    return len(blob)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    targets = (
        ("icon-192.png", 192, 0.90),
        ("icon-512.png", 512, 0.90),
        ("icon-maskable-512.png", 512, 0.78),  # padding for circular masks
    )
    for name, size, scale in targets:
        path = os.path.join(OUT_DIR, name)
        with open(path, "wb") as handle:
            handle.write(encode_png(size, draw_icon(size, scale)))
        verified = verify_png(path)
        print("%s: %d bytes (verified) -> %s" % (name, verified, path))
    print("Done. Valid 8-bit RGBA PNGs (IHDR/IDAT/IEND + CRC32).")


if __name__ == "__main__":
    main()

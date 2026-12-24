#!/usr/bin/env python3
"""
Miraggio Hotel 0.2 — isometric character bakery (layered, recolourable, 2 views x mirror = 4 directions).

Re-uses the procedural chibi of tools/blender/miraggio_characters.py (loaded with exec, its main() is not
run) and changes what the 0.2 renderer needs:
  * camera elevation 30 degrees (2:1 dimetric, same as the rooms of miraggio_iso_rooms.py), PPU 110
  * two views: 'f' faces screen down-right, 'b' faces screen up-right (the game mirrors them for the left)
  * extra animations: talk, swim, serve (tray), sad, sleep
  * tight atlas: every frame is cropped to the union of all layers' alpha and shelf-packed, so a layer
    sheet holds only pixels that exist

Output (games/miraggio-hotel/assets/v2/chars/):
    <layer>.webp        one atlas per layer, both views
    meta.json           {ppu, anims{name:{frames,fps,loop}}, frames{"f:walk:3":[x,y,w,h,ox,oy]}, layers, order}
    _preview/*.png      contact sheets (not used by the game)

Usage (EEVEE, background):
    blender -b --factory-startup --python tools/blender/miraggio_iso_chars.py -- layers=_full,skin,top
    blender -b --factory-startup --python tools/blender/miraggio_iso_chars.py -- pack
    blender -b --factory-startup --python tools/blender/miraggio_iso_chars.py -- dev anim=serve view=f
Run several `layers=` processes in parallel (each writes _work/<layer>.npy), then `pack`.
"""
import math
import os
import sys
import time
import json
import shutil

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
V1 = os.path.join(HERE, "miraggio_characters.py")
src = open(V1, encoding="utf-8").read().rsplit("\nmain()", 1)[0]
ns = {"__name__": "miraggio_v1", "__file__": V1}
exec(compile(src, V1, "exec"), ns)

ROOT = ns["ROOT"]
OUT = os.path.join(ROOT, "games", "miraggio-hotel", "assets", "v2", "chars")
WORK = os.path.join(OUT, "_work")
PREV = os.path.join(OUT, "_preview")
CW, CH = 160, 200          # render cell (cropped later)
ANCHOR = (80, 186)         # feet point inside the render cell
PPU = 110
ELEV = math.radians(30)
VIEWS = {"f": math.radians(-45), "b": math.radians(45)}
TAU = math.tau
sin, cos = math.sin, math.cos
P = ns["P"]

ANIMS = [  # name, frames, fps, loop
    ("idle", 4, 4, True), ("walk", 8, 12, True), ("talk", 4, 7, True), ("wave", 6, 10, True),
    ("dance", 8, 10, True), ("sit", 2, 2, True), ("swim", 6, 6, True), ("serve", 4, 4, True),
    ("laugh", 4, 10, True), ("sad", 4, 3, True), ("heart", 4, 8, True), ("clap", 4, 10, True),
    ("jump", 6, 12, False), ("sleep", 2, 1, True),
]


def pose_talk(i, n):
    ph = TAU * i / n
    s = sin(ph)
    return P(head=(0.04 * s, 0.05 * cos(ph), 0.05 * s), tor=(0, 0.02, 0.03 * s),
             aR=(0.35, 0.55 + 0.25 * s, 0), eR=(0.9 + 0.2 * s, 0.0), aL=(0.13, 0.02, 0), eL=(0.12, 0),
             mouth="open" if i % 2 == 0 else "smile", eyes="closed" if i == 3 else "open",
             sq=(1 - 0.01 * s, 1 + 0.015 * s), bob=0.01 * s)


def pose_swim(i, n):
    ph = TAU * i / n
    s, c = sin(ph), cos(ph)
    return P(oy=0.0, lift=0.0, tor=(0, 0.35, 0), head=(0.04 * s, -0.42, 0),
             aL=(1.1 + 0.5 * s, 1.0 + 0.6 * c, 0), aR=(1.1 + 0.5 * s, 1.0 + 0.6 * c, 0),
             eL=(0.6 - 0.4 * c, 0), eR=(0.6 - 0.4 * c, 0),
             lL=(-0.3 + 0.4 * s, 0.1), lR=(-0.3 - 0.4 * s, 0.1), kL=0.6 + 0.4 * max(0, s), kR=0.6 + 0.4 * max(0, -s),
             eyes="happy" if i in (0, 3) else "open", mouth="smile", bob=0.03 * s)


def pose_serve(i, n):
    ph = TAU * i / n
    b = sin(ph)
    # both forearms forward, elbows bent: the tray (torso pivot) rests on the hands
    return P(aL=(0.10, 0.55, 0), aR=(0.10, 0.55, 0), eL=(1.35, 0), eR=(1.35, 0),
             tor=(0, -0.04, 0), head=(0.03 * b, -0.04, 0.0), sq=(1 - 0.01 * b, 1 + 0.015 * b),
             kL=0.05 + 0.08 * max(0, b), kR=0.05 + 0.08 * max(0, -b), mouth="smile", bob=0.012 * b)


def pose_sad(i, n):
    ph = TAU * i / n
    b = sin(ph)
    return P(head=(0.0, 0.30 + 0.03 * b, 0.05 * b), tor=(0, 0.12, 0), aL=(0.05, 0.0, 0), aR=(0.05, 0.0, 0),
             eL=(0.05, 0), eR=(0.05, 0), brow=(0.02, -0.45), mouth="frown", eyes="closed" if i == 2 else "open",
             sq=(1.01, 0.98), bob=-0.01 + 0.006 * b)


def pose_sleep(i, n):
    b = sin(TAU * i / n)
    p = ns["pose_sit"](0, 2)
    p.update(head=(0.22, 0.25 + 0.03 * b, 0.0), tor=(0.05, 0.10, 0), eyes="closed", mouth="o",
             aL=(0.2, 0.25, 0), aR=(0.2, 0.25, 0), eL=(0.9, 0), eR=(0.9, 0), bob=0.01 * b)
    return p


POSES = dict(ns["POSES"])
POSES.update(talk=pose_talk, swim=pose_swim, serve=pose_serve, sad=pose_sad, sleep=pose_sleep)
FRAMES = [(v, a[0], i) for v in VIEWS for a in ANIMS for i in range(a[1])]


DROP = {"acc_mask", "acc_antenna", "acc_propeller", "acc_pumpkin_hat"}


def inject():
    ns["ORDER"] = [n for n in ns["ORDER"] if n not in DROP]
    ns["ACCS"] = [n for n in ns["ACCS"] if n not in DROP]
    ns.update(OUT=OUT, WORK=WORK, PREV=PREV, CW=CW, CH=CH, ANCHOR=ANCHOR, PPU=PPU, ELEV=ELEV, HEAD_PITCH=0.0,
              ANIMS=ANIMS, POSES=POSES, ANIM_N={a[0]: a[1] for a in ANIMS}, ANIM_LOOP={a[0]: a[3] for a in ANIMS},
              ANIM_ROW={a[0]: k for k, a in enumerate(ANIMS)}, TMP_PNG=os.path.join(WORK, "_tmp_%d.png" % os.getpid()))


def add_tray():
    F = ns["mat"]
    part, ell = ns["part"], ns["ell"]
    tray = F((0.82, 0.84, 0.88), spec=0.6)
    # in front of the chest at hand height, on the torso pivot so it stays level
    ell("fixed", "torso", tray, (0.34, 0.0, 0.66), (0.19, 0.25, 0.018), grp="tray", n=(8, 28))
    ell("fixed", "torso", F((1.0, 0.55, 0.22), alpha=0.85, spec=0.6), (0.33, 0.08, 0.74), (0.045, 0.045, 0.08), grp="tray")
    ell("fixed", "torso", F((0.95, 0.95, 0.97), spec=0.4), (0.38, -0.10, 0.705), (0.05, 0.05, 0.04), grp="tray")


def apply(view, anim, i):
    ns["YAW"] = VIEWS[view]
    ns["apply_pose"](anim, i)
    ns["set_group"]("tray", anim == "serve")


def setup_camera():
    scene = ns["setup_scene"]("game")
    # setup_scene placed the camera for ELEV from ns; re-centre for the new cell
    cam = scene.camera
    cam.data.ortho_scale = CH / PPU
    up = Vector((0, sin(ELEV), cos(ELEV)))
    d = Vector((0, cos(ELEV), -sin(ELEV)))
    cam.location = up * ((ANCHOR[1] - CH / 2) / PPU) - d * 20
    cam.rotation_euler = (math.radians(90) - ELEV, 0, 0)
    scene.render.resolution_x = CW * ns["SS"]
    scene.render.resolution_y = CH * ns["SS"]
    return scene


def render_layers(layers):
    os.makedirs(WORK, exist_ok=True)
    for layer in layers:
        t0 = time.time()
        out = np.zeros((len(FRAMES), CH, CW, 4), np.uint8)
        for k, (v, anim, i) in enumerate(FRAMES):
            apply(v, anim, i)
            if layer == "_full":
                ns["set_visibility"]("alpha")
            else:
                ns["set_visibility"]("layer", layer=layer)
            out[k] = ns["to_u8"](ns["render_cell"]())
        np.save(os.path.join(WORK, layer + ".npy"), out)
        print("[miraggio-iso] layer %-16s %5.1fs" % (layer, time.time() - t0), flush=True)


def shelf_pack(rects, width=1024):
    """rects: list of (w,h); returns positions and total height (simple shelf packer, tallest first)."""
    order = sorted(range(len(rects)), key=lambda k: -rects[k][1])
    pos = [None] * len(rects)
    x = y = shelf_h = 0
    for k in order:
        w, h = rects[k]
        if x + w > width:
            y += shelf_h + 1
            x = shelf_h = 0
        pos[k] = (x, y)
        x += w + 1
        shelf_h = max(shelf_h, h)
    return pos, y + shelf_h


def pack():
    order = ns["ORDER"]
    arrs = {}
    for n in order + ["_full"]:
        pth = os.path.join(WORK, n + ".npy")
        if not os.path.exists(pth):
            raise SystemExit("[miraggio-iso] missing cache for %s" % n)
        arrs[n] = np.load(pth)
    arrs = ns["seam_fix"](arrs)
    # union alpha of every layer per frame -> crop rect shared by all layers (layers stay aligned)
    union = np.zeros(arrs["_full"].shape[:3], np.uint8)
    for n in order:
        union = np.maximum(union, arrs[n][..., 3])
    rects, offs = [], []
    for k in range(len(FRAMES)):
        ys, xs = np.nonzero(union[k] > 0)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        rects.append((int(x1 - x0), int(y1 - y0)))
        offs.append((int(x0), int(y0)))
    pos, total_h = shelf_pack(rects)
    os.makedirs(OUT, exist_ok=True)
    total = 0
    for n in order:
        a = arrs[n].copy()
        a[a[..., 3] == 0] = 0
        sheet = np.zeros((total_h, 1024, 4), np.uint8)
        for k in range(len(FRAMES)):
            (w, h), (ox, oy), (px, py) = rects[k], offs[k], pos[k]
            sheet[py:py + h, px:px + w] = a[k, oy:oy + h, ox:ox + w]
        path = os.path.join(OUT, n + ".webp")
        ns["save_rgba"](path, sheet, "WEBP", 86)
        total += os.path.getsize(path)
    frames = {}
    for k, (v, anim, i) in enumerate(FRAMES):
        (w, h), (ox, oy), (px, py) = rects[k], offs[k], pos[k]
        frames["%s:%s:%d" % (v, anim, i)] = [px, py, w, h, ox - ANCHOR[0], oy - ANCHOR[1]]
    meta = {
        "version": 2, "ppu": PPU, "atlas": [1024, total_h],
        "anims": {a[0]: {"frames": a[1], "fps": a[2], "loop": a[3]} for a in ANIMS},
        "frames": frames,
        "layers": {n: {"file": n + ".webp", "tint": ns["LAYER_TINT"][n]} for n in order},
        "order": order,
        "notes": "Generated by tools/blender/miraggio_iso_chars.py. Frame = [x,y,w,h,dx,dy]: draw the rect at "
                 "feet + (dx,dy). View 'f' faces down-right, 'b' up-right; mirror for the left. Tinted layers are "
                 "grey shading on white albedo: multiply by the colour.",
    }
    with open(os.path.join(OUT, "meta.json"), "w") as f:
        json.dump(meta, f, separators=(",", ":"))
    print("[miraggio-iso] atlas 1024x%d, payload %.2f MB" % (total_h, total / 1e6))
    contact(arrs)
    shutil.rmtree(WORK, ignore_errors=True)


def contact(arrs):
    """One frame of every anim in both views, debug-coloured, for a quick look."""
    os.makedirs(PREV, exist_ok=True)
    cfg = {"skin": "#f2c9a0", "top": "#ff5d9e", "pants": "#3b4a8c", "hair": "#6b3e1f"}
    hexrgb = ns["hex2rgb"]
    rows = []
    for v in VIEWS:
        row = []
        for a in ANIMS:
            k = FRAMES.index((v, a[0], min(1, a[1] - 1)))
            out = np.zeros((CH, CW, 3), np.float32) + np.array((0.86, 0.82, 0.74), np.float32)
            for n in ns["ORDER"]:
                if n.startswith("acc_") or (n.startswith("hair_") and n != "hair_short"):
                    continue
                cell = arrs[n][k].astype(np.float32) / 255.0
                rgb, al = cell[..., :3], cell[..., 3:4]
                t = ns["LAYER_TINT"][n]
                if t:
                    rgb = rgb * hexrgb(cfg[t])
                out = rgb * al + out * (1 - al)
            row.append(out)
        rows.append(np.concatenate(row, 1))
    img = np.concatenate(rows, 0)
    ns["save_rgba"](os.path.join(PREV, "contact_iso.png"), ns["to_u8"](np.concatenate([img, np.ones(img.shape[:2] + (1,))], -1)))


def dev(args):
    anim_sel = args.get("anim")
    views = [args["view"]] if args.get("view") in VIEWS else list(VIEWS)
    cells = []
    for v in views:
        for a in ANIMS:
            if anim_sel and a[0] != anim_sel:
                continue
            for i in range(a[1]):
                apply(v, a[0], i)
                ns["set_visibility"]("dev", hair=args.get("hair", "hair_short"), acc=args.get("acc"))
                cells.append(ns["render_cell"]())
    bg = np.array((0.86, 0.82, 0.74), np.float32)
    row = [c[..., :3] * c[..., 3:4] + bg * (1 - c[..., 3:4]) for c in cells[:16]]
    img = np.concatenate(row, 1)
    os.makedirs(PREV, exist_ok=True)
    path = os.path.join(PREV, "dev_%s_%s.png" % (anim_sel or "all", "".join(views)))
    ns["save_rgba"](path, ns["to_u8"](np.concatenate([img, np.ones(img.shape[:2] + (1,))], -1)))
    print("[miraggio-iso] wrote", path)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = {}
    for a in argv:
        k, _, v = a.partition("=")
        args[k] = v if _ else True
    inject()
    os.makedirs(WORK, exist_ok=True)
    if args.get("pack"):
        pack()
        return
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    dev_mode = bool(args.get("dev"))
    ns["DEBUG"] = dev_mode
    setup_camera()
    ns["build_character"]()
    add_tray()
    if dev_mode:
        dev(args)
    else:
        layers = [x for x in str(args.get("layers", "")).split(",") if x] or (["_full"] + ns["ORDER"])
        render_layers(layers)
    try:
        os.remove(ns["TMP_PNG"])
    except OSError:
        pass


main()

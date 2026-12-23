"""Miraggio Hotel 0.2 — isometric rooms and props (Blender, headless, reproducible).

Same camera as miraggio_iso_chars.py: orthographic, elevation 30 degrees (2:1), PPU 110 px per unit.
A floor tile is TS = 0.72 units, which projects to a 112 x 56 px diamond (assets are 2x; 56 x 28 CSS px).

Grid space: x_g = c * TS, y_g = -r * TS, then the whole room is turned -45 degrees around z, so that
c runs down-right and r runs down-left on screen. Back walls: 'R' along r = 0, 'L' along c = 0.

Input:  tools/blender/miraggio_rooms.json  (node tools/miraggio/export-rooms.mjs)
Output: games/miraggio-hotel/assets/v2/rooms/<id>_day.webp, <id>_night.webp, rooms.json
        games/miraggio-hotel/assets/v2/props/props.webp + props.json

Usage:
  blender -b --factory-startup -P tools/blender/miraggio_iso_world.py -- rooms [only=atrio,bar]
  blender -b --factory-startup -P tools/blender/miraggio_iso_world.py -- props [only=divano]
  blender -b --factory-startup -P tools/blender/miraggio_iso_world.py -- pack
Models reuse the builders of miraggio_environment.py (sofa, plants, arcade...) plus new ones below.
"""
import os
import sys
import json
import math
import time

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
V1 = os.path.join(HERE, "miraggio_environment.py")
src = open(V1, encoding="utf-8").read().split('\nif __name__ == "__main__":', 1)[0]
E = {"__name__": "miraggio_env", "__file__": V1}
exec(compile(src, V1, "exec"), E)

ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
GAME = os.path.join(ROOT, "games", "miraggio-hotel")
OUT_R = os.path.join(GAME, "assets", "v2", "rooms")
OUT_P = os.path.join(GAME, "assets", "v2", "props")
WORK = os.path.join(OUT_P, "_work")
DATA = json.load(open(os.path.join(HERE, "miraggio_rooms.json"), encoding="utf-8"))

PPU = 110.0
ELEV = math.radians(30)
TS = 112.0 / (PPU * math.sqrt(2))          # 0.72
WALL_H = 2.35
UP = Vector((0, math.sin(ELEV), math.cos(ELEV)))
VIEW = Vector((0, math.cos(ELEV), -math.sin(ELEV)))

M, EM, B, C, S = E["M"], E["EM"], E["B"], E["C"], E["S"]
panel, disc, leaf, empty = E["panel"], E["disc"], E["leaf"], E["empty"]
log = lambda *a: print("[miraggio-world]", *a, flush=True)


def lin_to_screen(p):
    """world point -> (x right, y down) px relative to the world origin"""
    return p.x * PPU, -(p.y * UP.y + p.z * UP.z) * PPU


def new_scene(w, h, samples=32):
    E["clear_scene"]()
    sc = E["setup_scene"](w, h, samples=samples, transparent=True)
    return sc


def camera_for(x0, y0, x1, y1):
    """Ortho camera framing the screen rect (px, y down, relative to world origin)."""
    w, h = int(math.ceil(x1 - x0)), int(math.ceil(y1 - y0))
    sc = bpy.context.scene
    sc.render.resolution_x, sc.render.resolution_y = w, h
    cd = bpy.data.cameras.new("IsoCam")
    cd.type = "ORTHO"
    cd.sensor_fit = "HORIZONTAL" if w >= h else "VERTICAL"
    cd.ortho_scale = max(w, h) / PPU
    cd.clip_start, cd.clip_end = 0.1, 200.0
    cam = bpy.data.objects.new("IsoCam", cd)
    bpy.context.collection.objects.link(cam)
    cx, cy = (x0 + x1) / 2.0 / PPU, -(y0 + y1) / 2.0 / PPU
    target = Vector((cx, 0, 0)) + UP * cy
    cam.location = target - VIEW * 60.0
    cam.rotation_euler = (math.radians(90) - ELEV, 0, 0)
    sc.camera = cam
    return w, h


def lights(night=False, outdoor=False):
    w = bpy.data.worlds.new("W")
    w.use_nodes = True
    bg = w.node_tree.nodes.get("Background")
    if night:
        bg.inputs[0].default_value = (0.10, 0.12, 0.30, 1)
        bg.inputs[1].default_value = 0.55
    else:
        bg.inputs[0].default_value = (0.92, 0.94, 1.0, 1)
        bg.inputs[1].default_value = 0.70
    bpy.context.scene.world = w

    def sun(name, frm, energy, color, angle):
        ld = bpy.data.lights.new(name, "SUN")
        ld.energy, ld.color, ld.angle = energy, color, angle
        ob = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(ob)
        ob.rotation_euler = Vector(frm).to_track_quat("Z", "Y").to_euler()
        return ld
    if night:
        sun("moon", (0.5, -0.4, 0.75), 0.35 if not outdoor else 0.6, (0.62, 0.70, 1.0), math.radians(20))
    else:
        sun("key", (-0.55, -0.62, 0.80), 2.3, (1.0, 0.97, 0.92), math.radians(25))
        f = sun("fill", (0.85, -0.25, 0.35), 0.75, (1.0, 0.90, 0.80), math.radians(40))
        f.use_shadow = False


def point(loc, energy, color, radius=0.12):
    ld = bpy.data.lights.new("pt", "POINT")
    ld.energy, ld.color, ld.shadow_soft_size = energy, color, radius
    ob = bpy.data.objects.new("pt", ld)
    bpy.context.collection.objects.link(ob)
    ob.location = loc
    return ob


def adopt(root, before):
    """Parent every new top-level object to root."""
    for ob in bpy.data.objects:
        if ob.name not in before and ob.parent is None and ob is not root and ob.type != "CAMERA":
            ob.parent = root


def render_rgba():
    return E["render_array"]()


def bbox_alpha(a, thr=4):
    ys, xs = np.nonzero(a[..., 3] > thr)
    if not len(xs):
        return None
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def screen_bbox(objs):
    xs, ys = [], []
    for ob in objs:
        if ob.type != "MESH":
            continue
        for v in ob.bound_box:
            p = ob.matrix_world @ Vector(v)
            x, y = lin_to_screen(p)
            xs.append(x)
            ys.append(y)
    return min(xs), min(ys), max(xs), max(ys)


# ═════════════════════════════════════════════════════════════
#  ROOM SHELLS
# ═════════════════════════════════════════════════════════════
FLOORS = {
    "marmo": lambda: E["MAT_checker"]("#f3e7d3", "#e2cfb2", TS, noise=0.05, rough=0.3, coat=0.15),
    "moquette": lambda: E["MAT_checker"]("#2b2350", "#332a5e", TS / 2, noise=0.08, rough=0.95, spec=0.1),
    "piastrelle": lambda: E["MAT_tiles"]("#e8f6fa", "#d6eef5", "#9fc7d3", tile=(TS / 2, TS / 2), rough=0.25, coat=0.3),
    "pista": lambda: E["MAT_checker"]("#2a1640", "#40205c", TS, noise=0.03, rough=0.2, coat=0.6),
    "prato": lambda: E["MAT_noise"]("#6fbf4a", "#4f9e36", scale=5.0, rough=0.9, bump_str=0.4),
    "legno": lambda: E["MAT_planks"]("#b77a45", "#a66a39", plank=(TS * 2, TS / 4), rough=0.45),
    "cotto": lambda: E["MAT_tiles"]("#d9825b", "#c97350", "#e9c7a4", tile=(TS / 2, TS / 2), rough=0.7, offset=0.5),
    "scacchi": lambda: E["MAT_checker"]("#f7f2ea", "#2f3640", TS / 2, noise=0.03, rough=0.3, coat=0.3),
    "parquet": lambda: E["MAT_planks"]("#d9a46a", "#c8925a", plank=(TS, TS / 5), rough=0.4),
    "stelle": lambda: E["MAT_checker"]("#1d2350", "#252c63", TS, noise=0.04, rough=0.4),
}
WALLS = {   # (main, lower band, trim)
    "crema": ("#f6e6c8", "#c98b5a", "#fff6e6"),
    "notte": ("#29295a", "#1c1c40", "#7b6cff"),
    "azzurro": ("#bfe6f2", "#6fb9d0", "#ffffff"),
    "viola": ("#3b1f5c", "#271440", "#ff5dc8"),
    "arancio": ("#f2a65a", "#a85a32", "#ffe0b0"),
    "piastrelle": ("#f4f7f7", "#6aa7a0", "#ffffff"),
    "carta": ("#f3d9e1", "#b98aa0", "#fff5f8"),
    "carta_antica": ("#e9d7a8", "#8a6a3a", "#fff1c4"),
}


def wall_material(main):
    return E["MAT_noise"](main, E["shade"](main, 0.93), scale=9.0, rough=0.85, bump_str=0.08)


def build_shell(room, night):
    W, H = room["size"]
    root = empty((0, 0, 0), "room")
    before = set(o.name for o in bpy.data.objects)
    fl = FLOORS.get(room["floor"], FLOORS["marmo"])()
    # floor slab (slightly thick so its front edges read as a diorama)
    B((W * TS, H * TS, 0.12), (W * TS / 2, -H * TS / 2, -0.12), fl, r=0.02)
    B((W * TS + 0.02, H * TS + 0.02, 0.3), (W * TS / 2, -H * TS / 2, -0.44), "#5b4a6e" if not room.get("outdoor") else "#6d5a3c", r=0.05)
    water = room.get("water")
    if water:
        c0, r0, c1, r1 = water["c0"], water["r0"], water["c1"] + 1, water["r1"] + 1
        wmat = M("#3fb8e0", 0.05, emit=0.25 if not night else 0.8, emit_color="#57d7ff", spec=0.9, coat=1.0)
        B(((c1 - c0) * TS, (r1 - r0) * TS, 0.04), ((c0 + c1) / 2 * TS, -(r0 + r1) / 2 * TS, -0.03), wmat, r=0.0)
        for (a, b2, horiz) in ((c0, r0, True), (c0, r1, True), (c0, r0, False), (c1, r0, False)):
            if horiz:
                B(((c1 - c0) * TS + 0.12, 0.12, 0.05), ((c0 + c1) / 2 * TS, -b2 * TS, 0.0), "#ffffff", r=0.4, rough=0.3)
            else:
                B((0.12, (r1 - r0) * TS + 0.12, 0.05), (a * TS, -(r0 + r1) / 2 * TS, 0.0), "#ffffff", r=0.4, rough=0.3)
        # ladder
        for k in (0, 1):
            C(0.025, 0.4, ((c1 - 0.6 + k * 0.25) * TS, -r0 * TS - 0.02, 0.0), "#dfe6ef", metal=0.8, rough=0.2, rd=0.5)
    dance = room.get("dance")
    if dance:
        cols = ["#ff5dc8", "#7b6cff", "#3ddc97", "#ffd166"]
        for c in range(dance["c0"], dance["c1"] + 1):
            for r in range(dance["r0"], dance["r1"] + 1):
                col = cols[(c * 3 + r) % 4]
                B((TS * 0.92, TS * 0.92, 0.02), ((c + 0.5) * TS, -(r + 0.5) * TS, 0.0), M(col, 0.2, emit=0.5 if not night else 1.6, coat=0.6), r=0.1)
    outdoor = room.get("outdoor")
    wall = room["wall"]
    if outdoor:
        if wall == "siepe":
            hedge = E["MAT_noise"]("#3f8f3a", "#2f6e2c", scale=7.0, rough=0.9, bump_str=0.6)
            B((W * TS + 0.4, 0.42, 0.75), (W * TS / 2 - 0.2, 0.17, -0.05), hedge, r=0.5)
            B((0.42, H * TS, 0.75), (-0.17, -H * TS / 2, -0.05), hedge, r=0.5)
        else:   # parapetto
            stone = M("#e9d6b8", 0.7)
            B((W * TS, 0.18, 0.5), (W * TS / 2, 0.09, 0), stone, r=0.2)
            B((0.18, H * TS, 0.5), (-0.09, -H * TS / 2, 0), stone, r=0.2)
            B((W * TS + 0.1, 0.26, 0.06), (W * TS / 2, 0.09, 0.5), "#fff3dc", r=0.4)
            B((0.26, H * TS + 0.1, 0.06), (-0.09, -H * TS / 2, 0.5), "#fff3dc", r=0.4)
            for i in range(W * 2 + 1):
                C(0.02, 0.55, (i * TS / 2, 0.09, 0.56), "#3a3a4a", metal=0.6, rd=0.5)
            for i in range(H * 2 + 1):
                C(0.02, 0.55, (-0.09, -i * TS / 2, 0.56), "#3a3a4a", metal=0.6, rd=0.5)
            B((W * TS, 0.05, 0.04), (W * TS / 2, 0.09, 1.1), "#3a3a4a", metal=0.6, r=0.5)
            B((0.05, H * TS, 0.04), (-0.09, -H * TS / 2, 1.1), "#3a3a4a", metal=0.6, r=0.5)
            # string lights
            for i in range(W):
                S(0.04, ((i + 0.5) * TS, 0.09, 1.0 - 0.05 * math.sin(i)), "#ffe7a0", emit=4.0 if night else 0.8)
    else:
        main, band, trim = WALLS.get(wall, WALLS["crema"])
        wm = wall_material(main)
        bm = M(band, 0.7)
        t = 0.16
        B((W * TS + t, t, WALL_H), (W * TS / 2 - t / 2, t / 2, 0), wm, r=0.05)                    # R wall
        B((t, H * TS, WALL_H), (-t / 2, -H * TS / 2, 0), wm, r=0.05)                              # L wall
        B((W * TS, 0.03, 0.62), (W * TS / 2, -0.01, 0), bm, r=0.1)                               # wainscot
        B((0.03, H * TS, 0.62), (0.01, -H * TS / 2, 0), bm, r=0.1)
        B((W * TS, 0.06, 0.05), (W * TS / 2, -0.03, 0.62), trim, r=0.4)
        B((0.06, H * TS, 0.05), (0.03, -H * TS / 2, 0.62), trim, r=0.4)
        B((W * TS + t, t + 0.06, 0.08), (W * TS / 2 - t / 2, t / 2 - 0.03, WALL_H), trim, r=0.3)  # crown
        B((t + 0.06, H * TS, 0.08), (-t / 2 + 0.03, -H * TS / 2, WALL_H), trim, r=0.3)
        for win in room.get("windows", []):
            window(win, night, trim)
    for d in room.get("doors", []):
        door(d, night, outdoor, WALLS.get(wall, ("", "", "#fff6e6"))[2])
    adopt(root, before)
    root.rotation_euler = (0, 0, math.radians(-45))
    bpy.context.view_layer.update()
    return root


def on_wall(wall, at, z):
    """centre of tile `at` on a back wall, slightly in front of it, and the yaw of the wall face"""
    if wall == "R":
        return Vector(((at + 0.5) * TS, -0.02, z)), 0.0
    return Vector((0.02, -(at + 0.5) * TS, z)), 90.0


def window(win, night, trim):
    p, yaw = on_wall(win["wall"], win["at"], 1.35)
    w, h = TS * 1.15, 1.05
    sky = EM("#22306a" if night else "#9fdcff", 1.4 if night else 1.2)
    rot = (0, 0, yaw)
    panel(w, h, tuple(p), rot, sky)
    if night:
        for k, (dx, dz) in enumerate(((-0.2, 0.25), (0.15, 0.32), (0.05, 0.05), (0.28, -0.1))):
            q = p + (Vector((dx, -0.005, dz)) if win["wall"] == "R" else Vector((0.005, -dx, dz)))
            S(0.012, tuple(q), "#ffffff", emit=6.0)
    else:
        q = p + (Vector((0.15, -0.005, -0.22)) if win["wall"] == "R" else Vector((0.005, -0.15, -0.22)))
        S(0.12, tuple(q), "#ffffff", sc=(1.6, 0.05, 0.5) if win["wall"] == "R" else (0.05, 1.6, 0.5), emit=1.6)
    fr = M(trim, 0.4)
    if win["wall"] == "R":
        B((w + 0.1, 0.06, 0.07), (p.x, p.y - 0.02, p.z - h / 2 - 0.07), fr, r=0.3)
        B((w + 0.1, 0.06, 0.07), (p.x, p.y - 0.02, p.z + h / 2), fr, r=0.3)
        for sx in (-1, 0, 1):
            B((0.05 if sx else 0.03, 0.05, h), (p.x + sx * w / 2, p.y - 0.02, p.z - h / 2), fr, r=0.3)
        B((w, 0.04, 0.03), (p.x, p.y - 0.02, p.z), fr, r=0.3)
        B((w + 0.2, 0.16, 0.05), (p.x, p.y - 0.08, p.z - h / 2 - 0.1), fr, r=0.4)      # sill
    else:
        B((0.06, w + 0.1, 0.07), (p.x + 0.02, p.y, p.z - h / 2 - 0.07), fr, r=0.3)
        B((0.06, w + 0.1, 0.07), (p.x + 0.02, p.y, p.z + h / 2), fr, r=0.3)
        for sy in (-1, 0, 1):
            B((0.05, 0.05 if sy else 0.03, h), (p.x + 0.02, p.y + sy * w / 2, p.z - h / 2), fr, r=0.3)
        B((0.04, w, 0.03), (p.x + 0.02, p.y, p.z), fr, r=0.3)
        B((0.16, w + 0.2, 0.05), (p.x + 0.08, p.y, p.z - h / 2 - 0.1), fr, r=0.4)
    if night:
        point(tuple(p + (Vector((0, -0.5, 0)) if win["wall"] == "R" else Vector((0.5, 0, 0)))), 6, (0.6, 0.7, 1.0), 0.4)


def door(d, night, outdoor, trim):
    h = 1.6 if not outdoor else 1.2
    w = TS * 0.92
    p, yaw = on_wall(d["wall"], d["at"], h / 2)
    p += Vector((0, -0.04, 0)) if d["wall"] == "R" else Vector((0.04, 0, 0))   # in front of the wainscot
    inner = EM("#2b2140" if not night else "#120d22", 1.0)
    rot = (0, 0, yaw)
    if outdoor:
        # a gap in the hedge / parapet: a little arch
        pass
    panel(w, h, tuple(p), rot, inner)
    # warm light spilling from the corridor
    glow = EM("#ffcf87", 0.55 if not night else 1.1)
    gp = p + Vector((0, 0, -h / 2 + 0.05))
    panel(w * 0.8, 0.1, tuple(gp + (Vector((0, -0.004, 0)) if d["wall"] == "R" else Vector((0.004, 0, 0)))), rot, glow)
    fr = M(trim if not outdoor else "#fff3dc", 0.4)
    col = M("#c98b5a", 0.5)
    if d["wall"] == "R":
        for sx in (-1, 1):
            B((0.09, 0.1, h + 0.05), (p.x + sx * (w / 2 + 0.03), p.y - 0.03, 0), fr, r=0.3)
        B((w + 0.26, 0.12, 0.12), (p.x, p.y - 0.03, h), fr, r=0.4)
        B((w, 0.2, 0.012), (p.x, p.y - 0.1, 0), col, r=0.2)
    else:
        for sy in (-1, 1):
            B((0.1, 0.09, h + 0.05), (p.x + 0.03, p.y + sy * (w / 2 + 0.03), 0), fr, r=0.3)
        B((0.12, w + 0.26, 0.12), (p.x + 0.03, p.y, h), fr, r=0.4)
        B((0.2, w, 0.012), (p.x + 0.1, p.y, 0), col, r=0.2)
    if d.get("lock"):
        # a small brass padlock plate; the game hides it once the room opens
        pass


def room_frame(room):
    """Screen rect (px) for a room, the same for day and night."""
    W, H = room["size"]
    wall = 0 if room.get("outdoor") else WALL_H
    pts = []
    for (c, r) in ((0, 0), (W, 0), (0, H), (W, H)):
        for z in (-0.6, wall + 0.15, 1.2):
            g = Vector((c * TS, -r * TS, z))
            q = Vector((g.x * math.cos(-math.pi / 4) - g.y * math.sin(-math.pi / 4),
                        g.x * math.sin(-math.pi / 4) + g.y * math.cos(-math.pi / 4), z))
            pts.append(lin_to_screen(q))
    xs, ys = [p[0] for p in pts], [p[1] for p in pts]
    pad = 24
    return math.floor(min(xs)) - pad, math.floor(min(ys)) - pad, math.ceil(max(xs)) + pad, math.ceil(max(ys)) + pad


def render_rooms(only=None):
    os.makedirs(OUT_R, exist_ok=True)
    meta_path = os.path.join(OUT_R, "rooms.json")
    meta = json.load(open(meta_path)) if os.path.exists(meta_path) else {}
    for rid, room in DATA["rooms"].items():
        if only and rid not in only:
            continue
        x0, y0, x1, y1 = room_frame(room)
        for night in (False, True):
            t0 = time.time()
            new_scene(10, 10, samples=48)
            lights(night, room.get("outdoor"))
            build_shell(room, night)
            if night and not room.get("outdoor"):
                W, H = room["size"]
                g = Vector((W * TS / 2, -H * TS / 2, WALL_H * 0.9))
                q = Vector((g.x * math.cos(-math.pi / 4) - g.y * math.sin(-math.pi / 4), g.x * math.sin(-math.pi / 4) + g.y * math.cos(-math.pi / 4), g.z))
                for (fx, fy) in ((0.3, 0.3), (0.75, 0.3), (0.3, 0.75), (0.7, 0.7)):
                    g = Vector((W * TS * fx, -H * TS * fy, WALL_H * 0.8))
                    q = Vector((0.7071 * (g.x + g.y), 0.7071 * (g.y - g.x), g.z))
                    point(tuple(q), 25 + 1.6 * W * H, (1.0, 0.76, 0.5), 1.6)
            w, h = camera_for(x0, y0, x1, y1)
            arr = render_rgba()
            name = "%s_%s.webp" % (rid, "night" if night else "day")
            size = E["save_webp"](arr, os.path.join(OUT_R, name), quality=84, alpha=True)
            log("room", rid, "night" if night else "day", "%dx%d" % (w, h), "%.1f KB" % (size / 1024), "%.1fs" % (time.time() - t0))
        meta[rid] = {"w": w, "h": h, "ox": -x0, "oy": -y0}
    json.dump(meta, open(meta_path, "w"), indent=1)


# ═════════════════════════════════════════════════════════════
#  PROPS — models in their own units, front towards -y, width along x, standing on z = 0, centred.
# ═════════════════════════════════════════════════════════════
ENV = {   # prop id -> (environment builder, extra scale)
    "divano": ("p_sofa", 1.0), "palma": ("p_palm", 1.0), "albero": ("p_tree", 1.0),
    "valigia": ("p_suitcase", 1.0), "cabinato": ("p_arcade", 1.0), "telescopio": ("p_telescope", 1.0),
    "sedia": ("p_chair", 1.0), "pianola": ("p_piano", 1.0), "orsetto": ("p_teddy", 0.8), "sveglia": ("p_alarm", 0.6),
    "vasca": ("p_bathtub", 1.0), "ombrellone": ("p_umbrella", 1.0), "console_dj": ("p_mixer", 1.0),
    "bancone_reception": ("p_desk", 1.0), "cabinato_b": ("p_slot", 1.0),
}
HMAX = {"palma": 3.2, "albero": 3.0, "ombrellone": 2.6, "telescopio": 1.9, "cabinato": 1.9, "cabinato_b": 1.9,
        "pianta": 1.3, "orsetto": 0.7, "sveglia": 0.55, "valigia": 0.8, "console_dj": 1.3}
WOOD, WOOD_D = "#b9743a", "#7a4a22"
NORM_H = {"palma": 2.3, "albero": 2.4, "ombrellone": 1.9, "telescopio": 1.45}   # these are sized by height, not by footprint


def m_pianta():
    C(0.17, 0.32, (0, 0, 0), M("#e0764a", 0.55), r2=0.21, rd=0.3)
    C(0.22, 0.05, (0, 0, 0.3), M("#c9603a", 0.55), rd=0.5)
    C(0.19, 0.02, (0, 0, 0.34), M("#5a3a22", 0.9), rd=0.0)
    import random
    rnd = random.Random(5)
    for i in range(11):
        a = i * 33 + rnd.uniform(-10, 10)
        tilt = rnd.uniform(58, 78)
        leaf(rnd.uniform(0.45, 0.7), 0.13, M(["#2fa84f", "#46c25f", "#1f8a45"][i % 3], 0.5), (0, 0, 0.34), (-tilt, 0, a), bend=0.35, fold=0.3)


def m_poltrona():
    E["sofa_model"]("#8e3b5e", "#6d2c48", "#ffd166", w=0.82)


def m_aiuola():
    B((TS * 0.9, TS * 0.9, 0.22), (0, 0, 0), M(WOOD, 0.6), r=0.2)
    B((TS * 0.8, TS * 0.8, 0.04), (0, 0, 0.2), M("#5a3a22", 0.95), r=0.3)
    import random
    rnd = random.Random(7)
    for i in range(7):
        x, y = rnd.uniform(-0.22, 0.22), rnd.uniform(-0.22, 0.22)
        C(0.012, 0.18, (x, y, 0.22), "#3f8f3a", rd=0.5)
        leaf(0.12, 0.05, M("#46c25f", 0.5), (x, y, 0.28), (-50, 0, rnd.uniform(0, 360)), bend=0.3)
        S(0.045, (x, y, 0.4), ["#ff8fb1", "#ffd166", "#b78cff"][i % 3], sc=(1, 1, 0.7))


def m_lampada():
    C(0.14, 0.03, (0, 0, 0), "#3a3a4a", rd=0.5, metal=0.6)
    C(0.018, 1.25, (0, 0, 0.03), "#c9a24a", metal=0.85, rough=0.25)
    C(0.2, 0.26, (0, 0, 1.22), M("#fff1c9", 0.6, emit=1.4, emit_color="#ffd27a"), r2=0.13, rd=0.2)


def m_registro():
    B((0.5, 0.42, 0.85), (0, 0, 0), M(WOOD_D, 0.5, coat=0.3), r=0.2)
    B((0.56, 0.48, 0.05), (0, 0, 0.85), M("#5a2e16", 0.4), r=0.4)
    B((0.46, 0.34, 0.06), (0, -0.02, 0.9), M("#8b1e2d", 0.5), r=0.5, rot=(-12, 0, 0))
    B((0.42, 0.3, 0.02), (0, -0.03, 0.955), "#fff4dc", r=0.3, rot=(-12, 0, 0))
    S(0.03, (0.12, -0.2, 0.96), "#ffc83d", emit=1.0)


def m_tavolo_giochi():
    C(0.32, 0.05, (0, 0, 0.62), M("#2f7d4f", 0.8), rd=0.4)
    C(0.34, 0.04, (0, 0, 0.6), M(WOOD_D, 0.4), rd=0.4)
    C(0.05, 0.6, (0, 0, 0), M(WOOD_D, 0.4))
    C(0.2, 0.03, (0, 0, 0), M(WOOD_D, 0.4))
    for i in range(6):
        a = i * 1.05
        B((0.07, 0.1, 0.01), (0.15 * math.cos(a), 0.15 * math.sin(a), 0.67), "#ffffff", r=0.3, rot=(0, 0, i * 30))


def m_lettino():
    B((0.5, 1.3, 0.06), (0, 0.0, 0.25), M("#ffffff", 0.4), r=0.4)
    for sx in (-1, 1):
        for sy in (-1, 1):
            C(0.02, 0.25, (sx * 0.2, sy * 0.55, 0), "#dfe6ef", metal=0.7, rd=0.5)
    B((0.46, 1.0, 0.06), (0, -0.12, 0.31), M("#4fc3f7", 0.7), r=0.6)
    B((0.46, 0.4, 0.06), (0, 0.5, 0.42), M("#4fc3f7", 0.7), r=0.6, rot=(35, 0, 0))
    B((0.3, 0.12, 0.1), (0, 0.45, 0.6), "#ffd166", r=0.8, rot=(35, 0, 0))


def m_bancone_bar():
    w = TS * 2.9
    B((w, 0.5, 0.9), (0, 0, 0), M("#a85a32", 0.45, coat=0.3), r=0.15)
    B((w + 0.06, 0.6, 0.06), (0, 0, 0.9), M("#f2e6d0", 0.25, coat=0.6), r=0.4)
    for i in range(7):
        B((w / 7 - 0.03, 0.02, 0.6), (-w / 2 + (i + 0.5) * w / 7, -0.26, 0.15), M("#c26b3c", 0.5), r=0.2)
    for i, col in enumerate(("#ff8f3d", "#ffd166", "#ff5d9e", "#3ddc97")):
        x = -w / 2 + 0.3 + i * 0.32
        C(0.04, 0.16, (x, 0.12, 0.96), M(col, 0.1, alpha=0.75, trans=0.4), r2=0.05)
        C(0.012, 0.1, (x + 0.02, 0.12, 1.1), "#ffffff", rd=0.4)


def m_sgabello():
    C(0.17, 0.08, (0, 0, 0.62), M("#ff5d9e", 0.5), rd=0.6)
    C(0.03, 0.62, (0, 0, 0), "#dfe6ef", metal=0.8, rough=0.2)
    E["torus"](0.12, 0.012, (0, 0, 0.25), M("#dfe6ef", 0.2, metal=0.8))
    C(0.16, 0.03, (0, 0, 0), "#dfe6ef", metal=0.8, rough=0.2, rd=0.5)


def m_cassa():
    B((0.42, 0.38, 1.0), (0, 0, 0), M("#1c1c28", 0.6), r=0.2)
    for z, rr in ((0.32, 0.15), (0.72, 0.09)):
        disc(rr, (0, -0.195, z), (90, 0, 0), M("#3a3a4a", 0.4))
        disc(rr * 0.4, (0, -0.2, z), (90, 0, 0), M("#7b6cff", 0.3, emit=1.5))


def m_panchina():
    w = TS * 1.8
    for sx in (-1, 1):
        B((0.06, 0.4, 0.42), (sx * (w / 2 - 0.1), 0, 0), "#3a3a4a", metal=0.6, r=0.3)
    for k in range(3):
        B((w, 0.11, 0.04), (0, -0.14 + k * 0.13, 0.4), M(WOOD, 0.6), r=0.4)
    for k in range(2):
        B((w, 0.04, 0.1), (0, 0.2, 0.55 + k * 0.15), M(WOOD, 0.6), r=0.4, rot=(-10, 0, 0))


def m_fornelli():
    w = TS * 1.9
    B((w, 0.55, 0.85), (0, 0, 0), M("#e8ecef", 0.3, metal=0.3), r=0.1)
    B((w + 0.04, 0.6, 0.05), (0, 0, 0.85), M("#3a3f45", 0.4, metal=0.6), r=0.3)
    for i in range(4):
        x, y = (-0.3 + (i % 2) * 0.6) * w / 1.4, -0.1 + (i // 2) * 0.24
        E["torus"](0.09, 0.012, (x, y, 0.9), M("#ff7043", 0.4, emit=0.8))
    B((w * 0.8, 0.02, 0.32), (0, -0.28, 0.3), M("#2d3136", 0.2, coat=0.6), r=0.2)
    C(0.16, 0.18, (-0.3, -0.05, 0.9), M("#c0c7ce", 0.25, metal=0.9))
    C(0.012, 0.3, (-0.25, -0.05, 1.05), M(WOOD, 0.5), rot=(0, 30, 0))
    B((w, 0.3, 0.06), (0, 0.15, 1.9), M("#c0c7ce", 0.3, metal=0.8), r=0.3)


def m_tavolo_cucina():
    w = TS * 1.85
    B((w, TS * 0.8, 0.06), (0, 0, 0.72), M(WOOD, 0.5), r=0.3)
    for sx in (-1, 1):
        for sy in (-1, 1):
            B((0.06, 0.06, 0.72), (sx * (w / 2 - 0.1), sy * (TS * 0.4 - 0.1), 0), M(WOOD_D, 0.5), r=0.3)
    B((w * 0.9, TS * 0.6, 0.008), (0, 0, 0.78), M("#e35d5d", 0.8), r=0.0)
    S(0.1, (-0.2, 0, 0.84), "#ffd166", sc=(1, 1, 0.5))
    C(0.08, 0.12, (0.25, 0.05, 0.78), "#ffffff", rd=0.3)


def m_giradischi():
    B((0.55, 0.45, 0.6), (0, 0, 0), M(WOOD_D, 0.45, coat=0.3), r=0.2)
    B((0.5, 0.42, 0.06), (0, 0, 0.6), M("#2d2d38", 0.4), r=0.3)
    C(0.16, 0.012, (-0.05, 0.0, 0.66), M("#111118", 0.2, coat=0.8), rd=0.2)
    C(0.05, 0.014, (-0.05, 0.0, 0.66), "#ff5d9e", rd=0.2)
    B((0.03, 0.22, 0.02), (0.16, 0.02, 0.7), "#dfe6ef", metal=0.8, r=0.4, rot=(0, 0, 20))
    for i in range(4):
        B((0.02, 0.36, 0.4), (-0.2 + i * 0.05, 0.0, 0.05), ["#ffd166", "#7b6cff", "#3ddc97", "#ff8f3d"][i], r=0.2)


def m_letto():
    w, d = TS * 1.9, TS * 1.9
    B((w, d, 0.32), (0, 0, 0), M(WOOD_D, 0.5), r=0.15)
    B((w - 0.06, d - 0.06, 0.18), (0, 0, 0.32), "#ffffff", r=0.5)
    B((w - 0.02, d * 0.62, 0.1), (0, -d * 0.18, 0.44), M("#7fb7ff", 0.8), r=0.7)
    for sx in (-1, 1):
        B((w * 0.38, 0.3, 0.14), (sx * w * 0.22, d * 0.33, 0.5), "#fff6e6", r=0.9)
    B((w, 0.08, 0.95), (0, d / 2 - 0.04, 0), M(WOOD_D, 0.45), r=0.2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            C(0.035, 1.75, (sx * (w / 2 - 0.04), sy * (d / 2 - 0.04), 0), M(WOOD_D, 0.45))
    for sy in (-1, 1):
        B((w, 0.05, 0.05), (0, sy * (d / 2 - 0.04), 1.72), M(WOOD_D, 0.45), r=0.3)
    for sx in (-1, 1):
        B((0.05, d, 0.05), (sx * (w / 2 - 0.04), 0, 1.72), M(WOOD_D, 0.45), r=0.3)
    veil = M("#fff0f6", 0.6, alpha=0.55)
    B((w, d, 0.02), (0, 0, 1.74), veil, r=0.1)
    for sx in (-1, 1):
        B((0.03, 0.3, 1.2), (sx * (w / 2 - 0.02), d / 2 - 0.2, 0.55), veil, r=0.5)


def m_quadro():
    y = TS / 2 - 0.03
    B((0.62, 0.05, 0.48), (0, y, 1.15), M("#c9a24a", 0.35, metal=0.6), r=0.3)
    panel(0.52, 0.38, (0, y - 0.03, 1.39), (0, 0, 0), M("#5fb8ff", 0.7))
    B((0.5, 0.012, 0.16), (0, y - 0.035, 1.2), "#2f6db5", r=0.0)
    B((0.06, 0.012, 0.22), (0.12, y - 0.04, 1.26), "#ffffff", r=0.2)
    S(0.035, (0.12, y - 0.045, 1.5), "#ffd166", emit=1.5)


def m_mappamondo():
    C(0.14, 0.04, (0, 0, 0), M(WOOD_D, 0.4), rd=0.5)
    C(0.02, 0.4, (0, 0, 0.04), "#c9a24a", metal=0.8)
    E["torus"](0.27, 0.014, (0, 0, 0.7), M("#c9a24a", 0.3, metal=0.8), rot=(90, 0, 23))
    S(0.25, (0, 0, 0.7), M("#3fa7e0", 0.4, emit=0.6, emit_color="#7fd0ff"))
    for (x, y, z, s) in ((0.12, -0.12, 0.8, 0.09), (-0.1, -0.15, 0.62, 0.11), (0.05, -0.2, 0.55, 0.07)):
        S(s, (x, y, z), "#6fbf4a", sc=(1, 0.5, 0.8))


def m_tappeto():
    w = TS * 1.9
    B((w, w, 0.02), (0, 0, 0), M("#4fc3f7", 0.95), r=0.6)
    for k in range(4):
        E["torus"](0.12 + k * 0.13, 0.025, (0, 0, 0.015), M(["#ffffff", "#ffd166", "#ffffff", "#2f6db5"][k], 0.9), seg=48)


def m_tavolino():
    C(0.3, 0.04, (0, 0, 0.45), M("#fff6e6", 0.3, coat=0.4), rd=0.5)
    C(0.03, 0.45, (0, 0, 0), M(WOOD_D, 0.4))
    C(0.16, 0.03, (0, 0, 0), M(WOOD_D, 0.4), rd=0.5)
    for (x, y, col) in ((-0.1, 0.05, "#ff8fb1"), (0.1, -0.06, "#ffd166"), (0.02, 0.12, "#b78cff")):
        E["torus"](0.055, 0.03, (x, y, 0.52), M("#d9a46a", 0.6))
        E["torus"](0.055, 0.02, (x, y, 0.545), M(col, 0.4))


def m_leggio():
    C(0.03, 1.0, (0, 0, 0), M(WOOD_D, 0.4))
    C(0.16, 0.03, (0, 0, 0), M(WOOD_D, 0.4), rd=0.5)
    B((0.44, 0.32, 0.03), (0, -0.02, 1.0), M(WOOD_D, 0.4), r=0.3, rot=(-28, 0, 0))
    B((0.4, 0.28, 0.025), (0, -0.04, 1.03), "#fff4dc", r=0.3, rot=(-28, 0, 0))


def m_fontana():
    C(0.34, 0.26, (0, 0, 0), M("#e9d6b8", 0.7), rd=0.3)
    C(0.3, 0.02, (0, 0, 0.24), M("#3fb8e0", 0.05, emit=0.3, emit_color="#57d7ff", coat=1.0))
    C(0.06, 0.55, (0, 0, 0.24), M("#e9d6b8", 0.7))
    C(0.16, 0.08, (0, 0, 0.72), M("#e9d6b8", 0.7), r2=0.1, rd=0.4)
    S(0.06, (0, 0, 0.86), M("#bdf0ff", 0.05, alpha=0.7, emit=0.6))


def m_gabbiano():
    white, grey = M("#f7f7f2", 0.6), M("#aeb7c2", 0.55)
    S(0.2, (0, 0.02, 0.42), white, sc=(0.85, 1.25, 0.9))                     # body
    S(0.13, (0, -0.2, 0.66), white)                                          # head
    for sx in (-1, 1):
        S(0.15, (sx * 0.16, 0.08, 0.47), grey, sc=(0.35, 1.3, 0.7), rot=(12, 0, sx * 8))   # wings
        S(0.026, (sx * 0.06, -0.3, 0.7), "#1c1c22")                        # eyes
        C(0.016, 0.24, (sx * 0.07, 0.04, 0.0), "#ffb03b")                   # legs
        B((0.08, 0.1, 0.015), (sx * 0.07, 0.0, 0.0), "#ffb03b", r=0.3)
    C(0.035, 0.16, (0, -0.32, 0.62), "#ffb03b", r2=0.01, rot=(90, 0, 0))     # beak
    S(0.012, (0, -0.4, 0.6), "#e0412b")
    S(0.12, (0, 0.28, 0.4), grey, sc=(0.7, 1.0, 0.35), rot=(-20, 0, 0))      # tail
    B((0.2, 0.012, 0.08), (0, -0.14, 0.76), "#ff5d9e", r=0.5, rot=(0, 0, 0))  # a tiny scarf


CUSTOM = {k[2:]: v for k, v in list(globals().items()) if k.startswith("m_")}


def build_model(pid):
    before = set(o.name for o in bpy.data.objects)
    model = empty((0, 0, 0), "model")
    if pid in CUSTOM:
        CUSTOM[pid]()
        adopt(model, before)
        bpy.context.view_layer.update()
        return model
    fn, extra = ENV[pid]
    import random
    random.seed(sum(map(ord, pid)))
    E[fn]()
    adopt(model, before)
    bpy.context.view_layer.update()
    # normalise to the footprint
    foot = DATA["props"][pid]["foot"]
    xs, ys, zs = [], [], []
    for ob in bpy.data.objects:
        if ob.type == "MESH":
            for v in ob.bound_box:
                p = ob.matrix_world @ Vector(v)
                xs.append(p.x), ys.append(p.y), zs.append(p.z)
    wx, wy, hz = max(xs) - min(xs), max(ys) - min(ys), max(zs) - min(zs)
    k = min(foot[0] * TS * 0.92 / wx, foot[1] * TS * 0.92 / wy)
    if pid in NORM_H:
        k = NORM_H[pid] / hz
    elif pid in HMAX:
        k = min(k, HMAX[pid] / hz) if k * hz > HMAX[pid] else k
    k *= extra
    model.scale = (k, k, k)
    model.location = (-(min(xs) + max(xs)) / 2 * k, -(min(ys) + max(ys)) / 2 * k, -min(zs) * k)
    bpy.context.view_layer.update()
    return model


def render_props(only=None):
    os.makedirs(WORK, exist_ok=True)
    for pid, spec in DATA["props"].items():
        if only and pid not in only:
            continue
        for d in (0, 1):
            t0 = time.time()
            new_scene(10, 10, samples=48)
            lights(False)
            model = build_model(pid)
            fc, fr = spec["foot"] if d == 0 else spec["foot"][::-1]
            grid = empty((0, 0, 0), "grid")
            model.parent = grid
            if d == 1:
                model.rotation_euler = (0, 0, math.radians(90))
            # footprint centre, in grid space
            off = empty((fc * TS / 2, -fr * TS / 2, 0), "off")
            model.parent = off
            off.parent = grid
            grid.rotation_euler = (0, 0, math.radians(-45))
            bpy.context.view_layer.update()
            x0, y0, x1, y1 = screen_bbox([o for o in bpy.data.objects if o.type == "MESH"])
            pad = 8
            x0, y0, x1, y1 = math.floor(x0) - pad, math.floor(y0) - pad, math.ceil(x1) + pad, math.ceil(y1) + pad
            camera_for(x0, y0, x1, y1)
            arr = render_rgba()
            bb = bbox_alpha(arr)
            X0, Y0, X1, Y1 = bb
            crop = arr[Y0:Y1, X0:X1]
            # anchor = the screen point of grid (0, 0), relative to the crop's top-left
            ax, ay = -x0 - X0, -y0 - Y0
            np.savez_compressed(os.path.join(WORK, "%s_%d.npz" % (pid, d)), px=crop, ax=ax, ay=ay)
            log("prop", pid, d, crop.shape[1], "x", crop.shape[0], "%.1fs" % (time.time() - t0))


def pack():
    """Shelf-pack every prop sprite into one atlas (2048 wide)."""
    items = []
    for f in sorted(os.listdir(WORK)):
        if f.endswith(".npz"):
            z = np.load(os.path.join(WORK, f))
            items.append((f[:-4], z["px"], int(z["ax"]), int(z["ay"])))
    items.sort(key=lambda t: -t[1].shape[0])
    W = 2048
    x = y = row = 0
    place = {}
    for name, px, ax, ay in items:
        h, w = px.shape[:2]
        if x + w > W:
            x, y, row = 0, y + row + 2, 0
        place[name] = (x, y, w, h, ax, ay)
        x += w + 2
        row = max(row, h)
    H = y + row
    atlas = np.zeros((H, W, 4), np.uint8)
    for name, px, ax, ay in items:
        X, Y, w, h, _, _ = place[name]
        atlas[Y:Y + h, X:X + w] = px
    os.makedirs(OUT_P, exist_ok=True)
    size = E["save_webp"](atlas, os.path.join(OUT_P, "props.webp"), quality=86, alpha=True)
    meta = {"version": 2, "ppu": PPU, "tile": [112, 56], "atlas": [W, H],
            "frames": {k: list(map(int, v)) for k, v in place.items()}}
    json.dump(meta, open(os.path.join(OUT_P, "props.json"), "w"), separators=(",", ":"))
    log("props atlas", W, "x", H, "%.0f KB" % (size / 1024), len(items), "sprites")


def preview(only=None):
    """Room + its props composited like the game does (checks anchors and depth order)."""
    meta = json.load(open(os.path.join(OUT_R, "rooms.json")))
    look = os.path.join(OUT_R, "_preview")
    os.makedirs(look, exist_ok=True)
    for rid, room in DATA["rooms"].items():
        if only and rid not in only:
            continue
        for tod in ("day", "night"):
            base = E["load_rgba"](os.path.join(OUT_R, "%s_%s.webp" % (rid, tod))).astype(np.float32)
            m = meta[rid]
            items = []
            for p in room["props"]:
                foot = DATA["props"][p["id"]]["foot"]
                fc, fr = foot if p.get("dir", 0) == 0 else foot[::-1]
                items.append((p["c"] + fc - 1 + p["r"] + fr - 1, p))
            for _, p in sorted(items, key=lambda t: t[0]):
                f = os.path.join(WORK, "%s_%d.npz" % (p["id"], p.get("dir", 0)))
                if not os.path.exists(f):
                    continue
                z = np.load(f)
                px = z["px"].astype(np.float32)
                x = int(round(m["ox"] + (p["c"] - p["r"]) * 56 - int(z["ax"])))
                y = int(round(m["oy"] + (p["c"] + p["r"]) * 28 - int(z["ay"])))
                h, w = px.shape[:2]
                x0, y0 = max(0, x), max(0, y)
                x1, y1 = min(base.shape[1], x + w), min(base.shape[0], y + h)
                if x1 <= x0 or y1 <= y0:
                    continue
                src = px[y0 - y:y1 - y, x0 - x:x1 - x]
                if tod == "night":
                    src = src.copy()
                    src[..., :3] *= np.array([0.55, 0.58, 0.85])
                a = src[..., 3:4] / 255.0
                dst = base[y0:y1, x0:x1]
                dst[..., :3] = src[..., :3] * a + dst[..., :3] * (1 - a)
                dst[..., 3:4] = np.maximum(dst[..., 3:4], src[..., 3:4])
            E["save_webp"](np.clip(base, 0, 255).astype(np.uint8), os.path.join(look, "%s_%s.webp" % (rid, tod)), quality=80)
            log("preview", rid, tod)


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    cmd = argv[0] if argv else "rooms"
    args = dict(a.split("=", 1) for a in argv[1:] if "=" in a)
    only = set(args["only"].split(",")) if args.get("only") else None
    if cmd == "rooms":
        render_rooms(only)
    elif cmd == "props":
        render_props(only)
    elif cmd == "preview":
        new_scene(10, 10)
        preview(only)
    elif cmd == "pack":
        new_scene(10, 10)
        pack()


main()

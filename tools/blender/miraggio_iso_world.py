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
    "ciottoli": lambda: E["MAT_tiles"]("#dccbb0", "#cbb796", "#a8967a", tile=(TS / 3, TS / 4), rough=0.8, offset=0.5),
    "sabbia": lambda: E["MAT_noise"]("#f4dca6", "#e9c988", scale=3.0, rough=0.95, bump_str=0.15),
    "scogliera": lambda: E["MAT_noise"]("#86b85a", "#a3a878", scale=1.6, rough=0.95, bump_str=0.35),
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
    if room.get("outdoor"):
        return build_outdoor(room, night)
    W, H = room["size"]
    root = empty((0, 0, 0), "room")
    before = set(o.name for o in bpy.data.objects)
    fl = FLOORS.get(room["floor"], FLOORS["marmo"])()
    # floor slab (slightly thick so its front edges read as a diorama)
    B((W * TS, H * TS, 0.12), (W * TS / 2, -H * TS / 2, -0.12), fl, r=0.0)
    B((W * TS + 0.02, H * TS + 0.02, 0.3), (W * TS / 2, -H * TS / 2, -0.44), "#5b4a6e" if not room.get("outdoor") else "#6d5a3c", r=0.0)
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
        B((W * TS + t, t, WALL_H), (W * TS / 2 - t / 2, t / 2, 0), wm, r=0.0)                    # R wall
        B((t, H * TS, WALL_H), (-t / 2, -H * TS / 2, 0), wm, r=0.0)                              # L wall
        B((W * TS, 0.03, 0.62), (W * TS / 2, -0.01, 0), bm, r=0.0)                               # wainscot
        B((0.03, H * TS, 0.62), (0.01, -H * TS / 2, 0), bm, r=0.0)
        B((W * TS, 0.06, 0.05), (W * TS / 2, -0.03, 0.62), trim, r=0.0)
        B((0.06, H * TS, 0.05), (0.03, -H * TS / 2, 0.62), trim, r=0.0)
        B((W * TS + t, t + 0.06, 0.08), (W * TS / 2 - t / 2, t / 2 - 0.03, WALL_H), trim, r=0.0)  # crown
        B((t + 0.06, H * TS, 0.08), (-t / 2 + 0.03, -H * TS / 2, WALL_H), trim, r=0.0)
        for win in room.get("windows", []):
            window(win, night, trim)
    for d in room.get("doors", []):
        if d["wall"] == "G":
            continue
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


def window(win, night, trim, z=1.35, warm=False):
    p, yaw = on_wall(win["wall"], win["at"], z)
    w, h = TS * 1.15, 1.05
    sky = EM("#ffc978" if warm and night else "#6fa9c9" if warm else "#22306a" if night else "#9fdcff", 1.0 if warm else 1.4 if night else 1.2)
    rot = (0, 0, yaw)
    panel(w, h, tuple(p), rot, sky)
    if warm:
        pass
    elif night:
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
    if night and not warm:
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


OUT_MARGIN = {"top": 400, "bottom": 280, "side": 170}


def poly(points, z, mat, depth=0.0, name="poly"):
    """Flat polygon from grid points (c, r), optionally extruded down by depth."""
    import bmesh
    bm = bmesh.new()
    top = [bm.verts.new((c * TS, -r * TS, z)) for c, r in points]
    f = bm.faces.new(top)
    if f.normal.z < 0 or f.calc_area() == 0:
        f.normal_update()
    if depth:
        low = [bm.verts.new((v.co.x, v.co.y, z - depth)) for v in top]
        n = len(top)
        for i in range(n):
            bm.faces.new((top[i], top[(i + 1) % n], low[(i + 1) % n], low[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if not depth and f.normal.z < 0:
        f.normal_flip()
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    ob.data.materials.append(mat)
    bpy.context.collection.objects.link(ob)
    return ob


def wob(t, k=0.0):
    return math.sin(t * 1.7 + k) * 0.5 + math.sin(t * 0.73 + k * 2.1) * 0.35 + math.sin(t * 3.9 + k) * 0.15


def blob(c0, r0, c1, r1, amp=0.12, seed=0.0, step=0.3, corner=0.5):
    """Rounded rectangle with a slightly irregular edge, in grid units."""
    k = max(0.01, min(corner, (c1 - c0) / 2, (r1 - r0) / 2))
    out = []
    corners = (((c1 - k, r0 + k), -90), ((c1 - k, r1 - k), 0), ((c0 + k, r1 - k), 90), ((c0 + k, r0 + k), 180))
    for i, ((cx, cy), a0) in enumerate(corners):
        n = max(3, int(k * 1.6 / step))
        for j in range(n + 1):
            a = math.radians(a0 + 90 * j / n)
            out.append((cx + k * math.cos(a), cy + k * math.sin(a), math.cos(a), math.sin(a)))
        (nx, ny), a1 = corners[(i + 1) % 4]
        p0 = out[-1]
        q = (nx + k * math.cos(math.radians(a1)), ny + k * math.sin(math.radians(a1)))
        L = math.hypot(q[0] - p0[0], q[1] - p0[1])
        m = int(L / step)
        for j in range(1, m):
            t = j / m
            out.append((p0[0] + (q[0] - p0[0]) * t, p0[1] + (q[1] - p0[1]) * t, p0[2], p0[3]))
    N = len(out)
    pts = []
    for i, (c, r, nx, ny) in enumerate(out):
        # periodic wobble, so the outline closes without a step
        w = 2 * math.pi * i / N
        f = max(3, round(N * step / 5))
        d = amp * (0.55 * math.sin(f * w + seed) + 0.3 * math.sin((2 * f + 1) * w + seed * 2) + 0.15 * math.sin((5 * f + 2) * w))
        pts.append((c + nx * d, r + ny * d))
    return pts


def duplicate(root, loc, scale=1.0, rotz=0.0):
    """Linked copy of a model hierarchy at a grid-space position."""
    holder = empty((0, 0, 0), "dup")
    def rec(ob, parent):
        c = ob.copy()
        bpy.context.collection.objects.link(c)
        c.parent = parent
        for ch in ob.children:
            rec(ch, c)
    rec(root, holder)
    holder.location = loc
    holder.scale = (scale,) * 3
    holder.rotation_euler = (0, 0, math.radians(rotz))
    return holder


def scatter(pid, spots, seed=1):
    """spots: (c, r[, scale])"""
    import random
    rnd = random.Random(seed)
    src_ = build_model(pid)
    for sp in spots:
        k = sp[2] if len(sp) > 2 else rnd.uniform(0.85, 1.25)
        duplicate(src_, (sp[0] * TS, -sp[1] * TS, 0), k, rnd.uniform(0, 360))
    for ob in [src_] + list(src_.children_recursive):
        bpy.data.objects.remove(ob, do_unlink=True)


def side_box(side, su, sv, sz, u, v, z, mat, r=0.1, **kw):
    """Box along a back side: u along the wall (units), v behind it (positive = away from the room)."""
    if side == "R":
        return B((su, sv, sz), (u, v, z), mat, r=r, **kw)
    return B((sv, su, sz), (-v, -u, z), mat, r=r, **kw)


def segments(room, side, a, b, gap=0.62):
    """Stretch [a, b] (tiles) of a side, interrupted at its doors."""
    cuts = sorted(d["at"] + 0.5 for d in room["doors"] if d["wall"] == side)
    out, x = [], a
    for c in cuts:
        out.append((x, c - gap))
        x = c + gap
    out.append((x, b))
    return [(p, q) for p, q in out if q - p > 0.1]


def archway(d, post, beam, h=1.45):
    """Free-standing passage in a hedge or between the dunes."""
    u = (d["at"] + 0.5) * TS
    for k in (-1, 1):
        side_box(d["wall"], 0.11, 0.13, h, u + k * TS * 0.58, 0.06, 0, post, r=0.3)
    side_box(d["wall"], TS * 1.5, 0.16, 0.11, u, 0.06, h, beam, r=0.4)
    side_box(d["wall"], TS * 1.2, 0.1, 0.09, u, 0.06, h - 0.2, beam, r=0.4)
    path = E["MAT_noise"]("#ead6aa", "#d9c193", scale=6.0, rough=0.95, bump_str=0.2)
    side_box(d["wall"], TS * 0.95, 5.0, 0.012, u, 2.3, 0, path, r=0.0)


def facade(room, side, n, night):
    """The hotel itself: two floors, windows, awnings over the doors, terracotta roof."""
    main = wall_material("#f7dcc0")
    band, trim = M("#d98a63", 0.7), M("#fffaf0", 0.45)
    a, b = -1.2, n + 14
    u, su = (a + b) / 2 * TS, (b - a) * TS
    top = 3.75
    side_box(side, su, 6.0, top, u, 3.0, 0, main, r=0.0)
    side_box(side, su, 0.05, 0.42, u, -0.015, 0, band, r=0.1)
    side_box(side, su, 0.1, 0.07, u, -0.03, 2.02, trim, r=0.3)
    side_box(side, su + 0.3, 6.5, 0.12, u, 3.05, top, trim, r=0.2)
    roof = E["MAT_tiles"]("#d9764f", "#c8653f", "#a14c2f", tile=(TS / 3, TS / 4), rough=0.8, offset=0.5)
    side_box(side, su + 0.1, 6.2, 0.1, u, 3.1, top + 0.12, roof, r=0.1)
    ats = [w["at"] for w in room["windows"] if w["wall"] == side]
    doors = [d["at"] for d in room["doors"] if d["wall"] == side]
    for at in ats + [n + 2, n + 5]:
        window({"wall": side, "at": at}, night, "#fffaf0", 1.18, warm=True)
    for at in ats + doors + [n + 2, n + 5]:
        window({"wall": side, "at": at}, night, "#fffaf0", 2.9, warm=True)
    for at in doors:
        uu = (at + 0.5) * TS
        for i in range(6):
            side_box(side, TS * 2.0 / 6, 0.62, 0.05, uu - TS + (i + 0.5) * TS / 3, -0.3, 1.78 - 0.0, ["#ff6f91", "#fff6ea"][i % 2], r=0.2)
        side_box(side, TS * 2.0, 0.05, 0.12, uu, -0.6, 1.68, "#fff6ea", r=0.3)
        side_box(side, TS * 1.5, 0.5, 0.03, uu, -0.32, 0, M("#b5475f", 0.9), r=0.2)


def build_outdoor(room, night):
    W, H = room["size"]
    land = room["land"]
    root = empty((0, 0, 0), "room")
    before = set(o.name for o in bpy.data.objects)
    grass = E["MAT_noise"]("#6fbf4a", "#4f9e36", scale=3.0, rough=0.95, bump_str=0.4)
    sea = E["MAT_noise"]("#2f9fd0", "#1f7fb8", scale=1.3, rough=0.12, spec=0.7, bump_str=0.12, stretch=(1, 2.2))
    foam = M("#f4fdff", 0.6, emit=0.15)
    fl = FLOORS[room["floor"]]()
    far = 34
    everywhere = [(-far, -far), (W + far, -far), (W + far, H + far), (-far, H + far)]
    sides = room.get("sides") or {}

    # ── the ground, from the walkable grid to the edge of the picture
    if land in ("prato", "bosco", "nebbia"):
        poly(everywhere, -0.03, grass)
        if room["floor"] != "prato":
            stone = M("#efe0c4", 0.7)
            B((W * TS + 0.3, H * TS + 0.3, 0.1), (W * TS / 2, -H * TS / 2, -0.1), stone, r=0.1)
            B((W * TS, H * TS, 0.1), (W * TS / 2, -H * TS / 2, -0.095), fl, r=0.0)
    elif land == "mare":
        shore = [(-far + i * 0.5, 11.0 + 0.28 * wob(i * 0.5, 1.0)) for i in range(int((W + 2 * far) * 2) + 1)]
        def beach(off):
            return [(-far, -far)] + [(c, r + off) for c, r in shore] + [(W + far, -far)]
        poly(everywhere, -0.10, sea)
        shallow = E["MAT_noise"]("#6fd6e2", "#48bdd6", scale=1.5, rough=0.1, spec=0.7, bump_str=0.1)
        poly(beach(2.1), -0.08, shallow)
        poly(beach(0.32), -0.05, foam)
        poly(beach(0.12), -0.03, M("#c9a56e", 0.35))
        poly(beach(-0.45), -0.01, fl)
    elif land == "isola":
        poly(everywhere, -1.35, sea)
        rock = E["MAT_noise"]("#a39a8c", "#7d766c", scale=2.4, rough=0.95, bump_str=0.8)
        poly(blob(-1.7, -1.7, W + 1.9, H + 1.9, amp=0.55, seed=2.0, corner=4), -1.30, foam)
        poly(blob(-1.2, -1.2, W + 1.3, H + 1.3, amp=0.5, seed=2.0, corner=4), -0.75, rock, depth=0.7)
        poly(blob(-0.6, -0.6, W + 0.6, H + 0.6, amp=0.22, seed=4.0, corner=2), -0.02, rock, depth=1.2)
        poly(blob(-0.15, -0.15, W + 0.15, H + 0.15, amp=0.12, seed=6.0, corner=1.6), 0.0, fl)
        import random
        rnd = random.Random(9)
        for i in range(46):
            a = i / 46 * 2 * math.pi
            c = W / 2 + math.cos(a) * (W / 2 + rnd.uniform(1.3, 3.2))
            r = H / 2 + math.sin(a) * (H / 2 + rnd.uniform(1.3, 3.2))
            S(rnd.uniform(0.2, 0.55), (c * TS, -r * TS, -1.25), rock, sc=(1, rnd.uniform(0.7, 1.2), rnd.uniform(0.5, 1.1)), rot=(0, 0, rnd.uniform(0, 180)))
    elif land == "tetti":
        poly(everywhere, -9.0, sea)
        poly([(-far, -far), (W + far, -far), (W + far, -4)] + [(W + far - i, 6 + 1.6 * wob(i * 0.4, 3)) for i in range(0, W + 2 * far)] + [(-far, 4)], -8.9, grass)
        wallm = wall_material("#f7dcc0")
        B((W * TS + 0.3, H * TS + 0.3, 9.0), (W * TS / 2, -H * TS / 2, -9.12), wallm, r=0.0)
        B((W * TS + 0.5, H * TS + 0.5, 0.16), (W * TS / 2, -H * TS / 2, -0.24), "#fffaf0", r=0.2)
        B((W * TS, H * TS, 0.1), (W * TS / 2, -H * TS / 2, -0.095), fl, r=0.0)
        warm = EM("#ffc978" if night else "#6fa9c9", 1.0)
        fr = M("#fffaf0", 0.5)
        for i in range(1, W, 3):
            x = (i + 0.5) * TS
            B((0.72, 0.05, 1.2), (x, -H * TS - 0.16, -2.1), fr, r=0.1)
            panel(0.56, 1.04, (x, -H * TS - 0.2, -1.5), (0, 0, 0), warm)
        for i in range(1, H, 3):
            y = -(i + 0.5) * TS
            B((0.05, 0.72, 1.2), (W * TS + 0.16, y, -2.1), fr, r=0.1)
            panel(0.56, 1.04, (W * TS + 0.2, y, -1.5), (0, 0, 90), warm)
        import random
        rnd = random.Random(4)
        for i in range(70):    # the village far below
            c, r = rnd.uniform(-far + 6, W + far - 6), rnd.uniform(-far + 4, 2)
            s_ = rnd.uniform(0.35, 0.6)
            x, y = c * TS, -r * TS
            B((s_, s_, s_ * 0.8), (x, y, -8.9), ["#f7ead2", "#f3cfa8", "#fff6ea"][i % 3], r=0.05)
            C(s_ * 0.78, s_ * 0.45, (x, y, -8.9 + s_ * 0.8), M("#cf6b45", 0.8), r2=0.03, seg=4, rot=(0, 0, 45), rd=0.0)
            if night:
                panel(s_ * 0.3, s_ * 0.3, (x, y - s_ / 2 - 0.01, -8.9 + s_ * 0.4), (0, 0, 0), EM("#ffd27a", 2.0))

    # ── gravel paths, pond, pool, sea deck
    if room.get("paths"):
        gravel = E["MAT_noise"]("#ead6aa", "#d9c193", scale=6.0, rough=0.95, bump_str=0.2)
        edge = M("#c9b283", 0.95)
        for k, (c0, r0, c1, r1) in enumerate(room["paths"]):
            poly(blob(c0 - 0.06, r0 - 0.06, c1 + 1.06, r1 + 1.06, amp=0.06, seed=k, corner=0.5), 0.003 + k * 0.0004, edge)
        for k, (c0, r0, c1, r1) in enumerate(room["paths"]):
            poly(blob(c0 + 0.04, r0 + 0.04, c1 + 0.96, r1 + 0.96, amp=0.06, seed=k, corner=0.45), 0.008 + k * 0.0004, gravel)
    pond = room.get("pond")
    if pond:
        c0, r0, c1, r1 = pond["c0"], pond["r0"], pond["c1"] + 1, pond["r1"] + 1
        ring = blob(c0 + 0.2, r0 + 0.2, c1 - 0.2, r1 - 0.2, amp=0.1, seed=5, corner=1.3)
        poly(ring, 0.012, E["MAT_noise"]("#4fb6c9", "#2f93b0", scale=2.0, rough=0.08, spec=0.8, bump_str=0.08))
        import random
        rnd = random.Random(3)
        for i, (c, r) in enumerate(ring[::2]):
            S(rnd.uniform(0.1, 0.17), (c * TS, -r * TS, 0.02), ["#cfc6b6", "#b5ac9d", "#ddd5c6"][i % 3], sc=(1.2, 1, 0.6), rot=(0, 0, rnd.uniform(0, 180)))
        for (c, r, q) in ((0.35, 0.4, 1), (0.6, 0.3, 0.8), (0.55, 0.7, 1.1), (0.25, 0.65, 0.7)):
            x, y = (c0 + (c1 - c0) * c) * TS, -(r0 + (r1 - r0) * r) * TS
            C(0.15 * q, 0.015, (x, y, 0.014), M("#3f9e4a", 0.6), rd=0.2)
            S(0.05 * q, (x + 0.05, y, 0.05), "#ff9fc4", sc=(1, 1, 0.8))
    water = room.get("water")
    if water and not water.get("sea"):
        c0, r0, c1, r1 = water["c0"], water["r0"], water["c1"] + 1, water["r1"] + 1
        wmat = E["MAT_tiles"]("#4cc3e6", "#43b8de", "#7fdcf2", tile=(TS / 2, TS / 2), rough=0.06, coat=1.0)
        rim = M("#ffffff", 0.35)
        B(((c1 - c0) * TS, (r1 - r0) * TS, 0.04), ((c0 + c1) / 2 * TS, -(r0 + r1) / 2 * TS, -0.03), M("#3fb8e0", 0.05, emit=0.25 if not night else 0.7, emit_color="#57d7ff", spec=0.9, coat=1.0), r=0.0)
        poly(blob(c0 + 0.5, r0 + 0.5, c1 - 0.5, r1 - 0.5, amp=0.0, corner=1.2), 0.013, M("#2fa3d6", 0.05, emit=0.2 if not night else 0.55, emit_color="#3fc4f5", spec=0.9, coat=1.0))
        for b2 in (r0, r1):
            B(((c1 - c0) * TS + 0.2, 0.2, 0.05), ((c0 + c1) / 2 * TS, -b2 * TS, 0.0), rim, r=0.4)
        for a in (c0, c1):
            B((0.2, (r1 - r0) * TS + 0.2, 0.05), (a * TS, -(r0 + r1) / 2 * TS, 0.0), rim, r=0.4)
        for k in (0, 1):
            C(0.025, 0.45, ((c1 - 0.6 + k * 0.4) * TS, -r0 * TS - 0.04, 0.0), "#dfe6ef", metal=0.8, rough=0.2, rd=0.5)
    deck = room.get("deck")
    if deck:
        c0, r0, c1, r1 = deck["c0"], deck["r0"], deck["c1"] + 1, deck["r1"] + 1.4
        n = int((r1 - r0) * 3.2)
        for i in range(n):
            y = -(r0 + (i + 0.5) * (r1 - r0) / n) * TS
            B(((c1 - c0) * TS, (r1 - r0) * TS / n - 0.02, 0.05), ((c0 + c1) / 2 * TS, y, -0.03), ["#b98652", "#ab7946", "#c4925c"][i % 3], r=0.2, rough=0.8)
        for i in range(4):
            for x in (c0 * TS, c1 * TS):
                y = -(r0 + 0.9 + i * 1.4) * TS
                C(0.06, 0.62, (x, y, -0.3), M("#8a5c34", 0.9), rd=0.3)

    # ── back sides
    for side, n in (("R", W), ("L", H)):
        kind = sides.get(side)
        if kind == "facciata":
            facade(room, side, n, night)
        elif kind == "siepe":
            hedge = E["MAT_noise"]("#3f8f3a", "#2f6e2c", scale=7.0, rough=0.9, bump_str=0.6)
            for (a, b) in segments(room, side, -0.5, n + 12):
                side_box(side, (b - a) * TS, 0.46, 0.85, (a + b) / 2 * TS, 0.27, -0.05, hedge, r=0.5)
        elif kind == "parapetto":
            stone = M("#e9d6b8", 0.7)
            iron = M("#3a3a4a", 0.4, metal=0.6)
            side_box(side, n * TS + 0.18, 0.18, 0.5, n * TS / 2, 0.09, 0, stone, r=0.2)
            side_box(side, n * TS + 0.3, 0.26, 0.06, n * TS / 2, 0.09, 0.5, "#fff3dc", r=0.4)
            side_box(side, n * TS, 0.05, 0.04, n * TS / 2, 0.09, 1.1, iron, r=0.5)
            for i in range(n * 2 + 1):
                u = i * TS / 2
                C(0.02, 0.55, (u, 0.09, 0.56) if side == "R" else (-0.09, -u, 0.56), iron, rd=0.5)
            for i in range(n * 2):
                u = (i + 0.5) * TS / 2
                z = 1.75 - 0.16 * math.sin((i % 6 + 0.5) / 6 * math.pi)
                S(0.045, (u, 0.09, z) if side == "R" else (-0.09, -u, z), "#ffe7a0", emit=4.0 if night else 1.0)
            for i in range(0, n + 1, 3):
                C(0.03, 1.3, (i * TS, 0.09, 0.5) if side == "R" else (-0.09, -i * TS, 0.5), iron, rd=0.5)
        elif kind == "dune":
            import random
            rnd = random.Random(11 if side == "R" else 12)
            for i in range(40):
                u = (-1.5 + i * (n + 14) / 40) if side == "R" else (-1.5 + i * (n - 3) / 40)
                v = rnd.uniform(0.9, 7.0)
                if any(d["wall"] == side and abs(d["at"] + 0.5 - u) < 1.5 for d in room["doors"]):
                    continue
                c, r = (u, -v) if side == "R" else (-v, u)
                S(rnd.uniform(0.6, 1.0), (c * TS, -r * TS, -0.1), fl, sc=(1.4, 1.1, rnd.uniform(0.25, 0.45)))
                for k in range(5):
                    leaf(rnd.uniform(0.3, 0.5), 0.035, M(["#8fae5a", "#a9bf6a"][k % 2], 0.8), (c * TS + rnd.uniform(-0.2, 0.2), -r * TS + rnd.uniform(-0.2, 0.2), 0.12), (rnd.uniform(55, 80), 0, rnd.uniform(0, 360)), bend=-0.3)
    for d in room["doors"]:
        if d["wall"] == "G":
            continue
        kind = sides.get(d["wall"])
        if kind == "facciata":
            door(d, night, False, "#fffaf0")
        elif kind in ("siepe", "dune"):
            archway(d, M("#fff3dc", 0.5) if kind == "siepe" else M("#b98652", 0.8), M("#fff3dc", 0.5) if kind == "siepe" else M("#a87545", 0.8))
        else:
            door(d, night, True, "#fff3dc")

    # ── things beyond the grid (never walkable, so they can live in the picture)
    if land == "bosco":
        scatter("albero", [(-3, 2), (-4, 8), (-3, 15), (-6, 5), (-6, 12), (3, -3), (7, -4), (12, -3), (16, -4), (5, -7), (10, -7), (20, -3), (23, 3), (23, 8), (23, 13), (-6, 20), (0, 21), (6, 21), (13, 21), (23, 17), (-8, 9), (-3, -3)], 3)
        scatter("cespuglio", [(-1.8, 9), (-2, 17), (19.5, 1), (19.3, 6), (19.6, 11), (5, 17.6), (11, 17.8), (0, 18), (17, 17.6), (14, 18.6)], 4)
    elif land == "prato":
        scatter("albero", [(3, -3), (7, -4), (11, -3), (18, -3), (21, 1), (21, 10), (21, 14), (10, 18), (4, 18), (-1, 18)], 5)
        scatter("cespuglio", [(17.5, 2), (18, 9), (12, 14.6), (5, 14.6), (0, 14.8), (17.6, 12)], 6)
        path = E["MAT_noise"]("#ead6aa", "#d9c193", scale=6.0, rough=0.95, bump_str=0.2)
        poly(blob(W - 0.2, 5.9, W + 12, 7.1, amp=0.08, corner=0.4), -0.01, path)
    elif land == "nebbia":
        scatter("albero", [(-3, 2), (-4, 7), (-3, 13), (-6, 10), (23, 5), (23, 8), (15, 20), (5, 20), (-1, 20)], 7)
        scatter("cespuglio", [(-2, 5), (-1.8, 12), (19, 1), (19, 9.5), (19, 14.5), (6, 16.5), (2, 16.4), (15, 16.6)], 8)
        gravel = E["MAT_noise"]("#cfc3b0", "#b9ad99", scale=5.0, rough=0.95, bump_str=0.2)
        poly(blob(W - 0.2, 10.7, W + 22, 13.3, amp=0.06, corner=0.3), -0.01, gravel)
        poly(blob(9.9, H - 0.2, 11.1, H + 14, amp=0.06, corner=0.3), -0.01, gravel)
    elif land == "mare":
        scatter("palma", [(-3, 1), (-4, 6), (-2.5, 9), (23, -1), (26, 4), (7, -4), (12, -5), (17, -4), (2, -5)], 9)
        for (c, r, q) in ((23, 13.5, 1.0), (24, 14.2, 0.7), (-3, 13, 0.9), (-4, 14.2, 0.6)):
            S(0.6 * q, (c * TS, -r * TS, -0.2), E["MAT_noise"]("#a39a8c", "#7d766c", scale=2.4, rough=0.95, bump_str=0.8), sc=(1.2, 1, 0.8))
    adopt(root, before)
    # lamps really light the ground at night
    if night:
        for p in room["props"]:
            z = {"lampione": 1.9, "lampada": 1.25}.get(p["id"])
            if z:
                pt = point(((p["c"] + 0.5) * TS, -(p["r"] + 0.5) * TS, z), 55, (1.0, 0.74, 0.42), 0.25)
                pt.parent = root
        for d in room["doors"]:
            if sides.get(d["wall"]) == "facciata":
                u = (d["at"] + 0.5) * TS
                pt = point((u, -0.7, 1.5) if d["wall"] == "R" else (0.7, -u, 1.5), 40, (1.0, 0.74, 0.42), 0.3)
                pt.parent = root
    root.rotation_euler = (0, 0, math.radians(-45))
    bpy.context.view_layer.update()
    return root


def mist(arr, room, x0, y0, night):
    """Beyond the gate there is nothing yet: the road fades into a pearly mist."""
    W, H = room["size"]
    h, w = arr.shape[:2]
    X, Y = np.meshgrid(np.arange(w) + x0, np.arange(h) + y0)
    c = (X / 56.0 + Y / 28.0) / 2
    k = np.clip((c - (W + 1.0)) / 4.5, 0, 1)
    k = (k * k * (3 - 2 * k) * 0.94)[..., None]
    col = np.array([86, 88, 140] if night else [236, 228, 240], np.float32)
    a = arr.astype(np.float32)
    a[..., :3] = a[..., :3] * (1 - k) + col * k
    return np.clip(a, 0, 255).astype(np.uint8)


def room_frame(room):
    """Screen rect (px) for a room, the same for day and night."""
    W, H = room["size"]
    if room.get("outdoor"):
        # the picture fills the whole screen: scenery continues past the walkable grid (HUD and dock sit on it)
        m = OUT_MARGIN
        return -H * 56 - m["side"], -m["top"], W * 56 + m["side"], (W + H) * 28 + m["bottom"]
    wall = WALL_H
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
            if room.get("land") == "nebbia":
                arr = mist(arr, room, x0, y0, night)
            name = "%s_%s.webp" % (rid, "night" if night else "day")
            size = E["save_webp"](arr, os.path.join(OUT_R, name), quality=78 if room.get("outdoor") else 84, alpha=not room.get("outdoor"))
            log("room", rid, "night" if night else "day", "%dx%d" % (w, h), "%.1f KB" % (size / 1024), "%.1fs" % (time.time() - t0))
        meta[rid] = {"w": w, "h": h, "ox": -x0, "oy": -y0}
    json.dump(meta, open(meta_path, "w"), indent=1)


# ═════════════════════════════════════════════════════════════
#  PROPS — models in their own units, front towards -y, width along x, standing on z = 0, centred.
# ═════════════════════════════════════════════════════════════
ENV = {   # prop id -> (environment builder, extra scale)
    "divano": ("p_sofa", 1.0), "albero": ("p_tree", 1.0),
    "valigia": ("p_suitcase", 1.0), "cabinato": ("p_arcade", 1.0), "telescopio": ("p_telescope", 1.0),
    "sedia": ("p_chair", 1.0), "pianola": ("p_piano", 1.0), "orsetto": ("p_teddy", 0.8), "sveglia": ("p_alarm", 0.6),
    "vasca": ("p_bathtub", 1.0), "salvagente": ("p_lifebuoy", 1.0), "console_dj": ("p_mixer", 1.0),
    "bancone_reception": ("p_desk", 1.0), "cabinato_b": ("p_slot", 1.0),
}
HMAX = {"palma": 3.2, "albero": 3.0, "ombrellone": 2.6, "telescopio": 1.9, "cabinato": 1.9, "cabinato_b": 1.9,
        "pianta": 1.3, "orsetto": 0.7, "sveglia": 0.55, "valigia": 0.8, "console_dj": 1.3}
WOOD, WOOD_D = "#b9743a", "#7a4a22"
NORM_H = {"albero": 2.4, "telescopio": 1.45, "salvagente": 1.0}   # these are sized by height, not by footprint


def m_pianta():
    C(0.17, 0.32, (0, 0, 0), M("#e0764a", 0.55), r2=0.21, rd=0.3)
    C(0.22, 0.05, (0, 0, 0.3), M("#c9603a", 0.55), rd=0.5)
    C(0.19, 0.02, (0, 0, 0.34), M("#5a3a22", 0.9), rd=0.0)
    import random
    rnd = random.Random(5)
    for i in range(11):
        a = i * 33 + rnd.uniform(-10, 10)
        tilt = rnd.uniform(58, 78)
        leaf(rnd.uniform(0.45, 0.7), 0.13, M(["#2fa84f", "#46c25f", "#1f8a45"][i % 3], 0.5), (0, 0, 0.34), (tilt, 0, a), bend=-0.45, fold=0.3)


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
        leaf(0.12, 0.05, M("#46c25f", 0.5), (x, y, 0.26), (45, 0, rnd.uniform(0, 360)), bend=-0.3)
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


def m_palma():
    import random
    rnd = random.Random(7)
    n, hgt = 8, 1.75
    for i in range(n):
        u = i / (n - 1)
        C(0.12 - 0.045 * u, hgt / n * 1.15, (0.2 * math.sin(u * 1.6), 0, hgt * u * 0.98), M(["#a8683a", "#c98d57"][i % 2], 0.8), rot=(0, 7, 0), rd=0.5)
    top = (0.2 * math.sin(1.6), 0, hgt + 0.12)
    for i in range(11):
        a = i * 360 / 11 + rnd.uniform(-9, 9)
        leaf(rnd.uniform(0.95, 1.15), 0.2, M(["#2fa84f", "#46c25f", "#1f8a45"][i % 3], 0.5), top, (rnd.uniform(20, 48), 0, a), bend=-0.62, fold=0.45, n=12)
    for i in range(3):
        a = math.radians(i * 120 + 30)
        S(0.075, (top[0] + 0.1 * math.cos(a), 0.1 * math.sin(a), top[2] - 0.05), "#8a4a1d")


def m_ombrellone():
    C(0.24, 0.07, (0, 0, 0), "#dfe6ef", rd=0.4)
    C(0.028, 1.75, (0, 0, 0.05), "#d9a066", rd=0.3)
    import bmesh
    cols = [M("#ff5964", 0.6), M("#fff8eb", 0.6)]
    n = 10
    for i in range(n):
        bm = bmesh.new()
        rows = []
        for j in range(5):
            u = j / 4
            rad, z = 0.88 * math.sin(u * 1.25) / math.sin(1.25), 1.86 - 0.42 * (1 - math.cos(u * 1.25)) / (1 - math.cos(1.25))
            rows.append([bm.verts.new((rad * math.cos(a), rad * math.sin(a), z)) for a in (2 * math.pi * (i + k / 3) / n for k in range(4))])
        for j in range(4):
            for k in range(3):
                f = bm.faces.new((rows[j][k], rows[j + 1][k], rows[j + 1][k + 1], rows[j][k + 1]))
                f.smooth = True
        bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
        me = bpy.data.meshes.new("shade")
        bm.to_mesh(me)
        bm.free()
        ob = bpy.data.objects.new("shade", me)
        me.materials.append(cols[i % 2])
        bpy.context.collection.objects.link(ob)
    S(0.05, (0, 0, 1.88), "#ffc83d")


def m_tappeto_persiano():
    w, d = TS * 3.9, TS * 2.9
    B((w, d, 0.015), (0, 0, 0), M("#a8324a", 0.95), r=0.1)
    B((w * 0.93, d * 0.91, 0.004), (0, 0, 0.014), M("#f0cf8e", 0.95), r=0.1)
    B((w * 0.89, d * 0.86, 0.004), (0, 0, 0.017), M("#2f4b7c", 0.95), r=0.1)
    B((w * 0.72, d * 0.64, 0.004), (0, 0, 0.02), M("#a8324a", 0.95), r=0.1)
    for (k, col, q) in ((0, "#f0cf8e", 0.62), (1, "#2f4b7c", 0.5), (2, "#ff9fb0", 0.3)):
        C(q, 0.003, (0, 0, 0.024 + k * 0.003), M(col, 0.95), seg=8, rd=0.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            C(0.14, 0.003, (sx * w * 0.29, sy * d * 0.24, 0.024), M("#f0cf8e", 0.95), seg=6, rd=0.0)


def m_libreria():
    import random
    rnd = random.Random(2)
    w, h = TS * 1.92, 1.85
    B((w, 0.06, h), (0, 0.2, 0), M(WOOD_D, 0.6), r=0.1)
    for sx in (-1, 1):
        B((0.06, 0.42, h), (sx * (w / 2 - 0.03), 0.02, 0), M(WOOD, 0.5), r=0.2)
    for k in range(5):
        B((w, 0.44, 0.05), (0, 0.02, k * (h - 0.05) / 4), M(WOOD, 0.5), r=0.2)
    for k in range(4):
        x = -w / 2 + 0.1
        while x < w / 2 - 0.16:
            bw, bh = rnd.uniform(0.05, 0.09), rnd.uniform(0.26, 0.36)
            if rnd.random() < 0.12:
                x += 0.12
                continue
            B((bw - 0.008, 0.26, bh), (x + bw / 2, -0.02, k * (h - 0.05) / 4 + 0.05), rnd.choice(["#c0392b", "#2f6db5", "#3b8f5a", "#e0a23b", "#7b4fa3", "#f0e2c0", "#d96f8e"]), r=0.15)
            x += bw


def m_biliardo():
    w, d = TS * 2.8, TS * 1.75
    B((w, d, 0.22), (0, 0, 0.5), M(WOOD_D, 0.35, coat=0.4), r=0.25)
    B((w - 0.2, d - 0.2, 0.02), (0, 0, 0.715), M("#1f8f6a", 0.95), r=0.05)
    for sx in (-1, 1):
        B((0.1, d, 0.06), (sx * (w / 2 - 0.05), 0, 0.71), M(WOOD, 0.35, coat=0.4), r=0.4)
        for sy in (-1, 1):
            C(0.07, 0.52, (sx * (w / 2 - 0.16), sy * (d / 2 - 0.16), 0), M(WOOD_D, 0.4), r2=0.09)
    for sy in (-1, 1):
        B((w, 0.1, 0.06), (0, sy * (d / 2 - 0.05), 0.71), M(WOOD, 0.35, coat=0.4), r=0.4)
        for sx in (-1, 0, 1):
            C(0.055, 0.012, (sx * (w / 2 - 0.1), sy * (d / 2 - 0.1), 0.765), "#15151c", rd=0.0)
    for i, (x, y) in enumerate(((0.45, 0), (0.53, 0.05), (0.53, -0.05), (0.61, 0.1), (0.61, 0), (0.61, -0.1), (-0.5, 0.05))):
        S(0.045, (x, y, 0.78), ["#ffd166", "#e0412b", "#2f6db5", "#3ddc97", "#15151c", "#ff8f3c", "#ffffff"][i], coat=1.0, rough=0.1)
    C(0.012, 1.1, (-0.95, -0.2, 0.8), "#e0b87a", rot=(0, 86, 20))


def m_frigo():
    B((TS * 0.88, 0.6, 1.7), (0, 0, 0), M("#f7a8a0", 0.3, coat=0.7), r=0.25)
    B((TS * 0.84, 0.02, 0.012), (0, -0.305, 1.1), "#b86a64", r=0.0)
    for z, hh in ((0.75, 0.28), (1.2, 0.22)):
        B((0.03, 0.05, hh), (-0.24, -0.32, z), "#eef2f5", metal=0.8, rough=0.2, r=0.5)
    for i, col in enumerate(("#ffd166", "#5b3bd6", "#3ddc97")):
        B((0.09, 0.012, 0.09), (0.02 + i * 0.08, -0.306, 1.35 - (i % 2) * 0.12), col, r=0.2)


def m_dispensa():
    w = TS * 1.9
    B((w, 0.42, 0.75), (0, 0.04, 0), M("#5f9e97", 0.5), r=0.12)
    B((w + 0.04, 0.48, 0.05), (0, 0.03, 0.75), M("#e8c795", 0.45), r=0.4)
    for sx in (-1, 1):
        B((w / 2 - 0.08, 0.02, 0.6), (sx * w / 4, -0.175, 0.08), M("#7fbab3", 0.5), r=0.2)
        S(0.025, (sx * 0.08, -0.2, 0.42), "#ffd98a", metal=0.8)
    for k in (0, 1):
        B((w, 0.24, 0.04), (0, 0.14, 1.2 + k * 0.42), M("#e8c795", 0.45), r=0.3)
    cols = ["#d9534f", "#f0ad4e", "#5cb85c", "#f7f2ea", "#c98b5a", "#8e6bbf"]
    for k, z in enumerate((0.8, 1.24, 1.66)):
        for i in range(5):
            x = -w / 2 + 0.17 + i * (w - 0.34) / 4
            C(0.07, 0.17, (x, 0.12, z), M(cols[(i + k * 2) % 6], 0.2, coat=0.6), rd=0.3)
            C(0.055, 0.03, (x, 0.12, z + 0.17), "#e0b87a", rd=0.4)


def m_lampione():
    iron = M("#2f3a4a", 0.4, metal=0.6)
    C(0.13, 0.14, (0, 0, 0), iron, r2=0.08, rd=0.4)
    C(0.035, 1.75, (0, 0, 0.1), iron, rd=0.3)
    S(0.06, (0, 0, 0.9), iron, sc=(1, 1, 0.7))
    C(0.1, 0.05, (0, 0, 1.82), iron, rd=0.5)
    S(0.16, (0, 0, 2.02), M("#fff3cf", 0.4, emit=1.5, emit_color="#ffd98a"))
    C(0.14, 0.07, (0, 0, 2.14), iron, r2=0.03, rd=0.3)


def m_cespuglio():
    import random
    rnd = random.Random(8)
    g = [E["MAT_noise"](a, b, scale=9.0, rough=0.9, bump_str=0.7) for a, b in (("#4fa845", "#3b8a35"), ("#62b84f", "#459a3e"))]
    for i in range(9):
        a = i * 40
        q = 0.17 if i else 0
        S(rnd.uniform(0.16, 0.22), (q * math.cos(math.radians(a)), q * math.sin(math.radians(a)), 0.18 + rnd.uniform(0, 0.12)), g[i % 2])
    S(0.2, (0, 0, 0.38), g[1])
    for i in range(9):
        a = math.radians(rnd.uniform(180, 360))
        S(0.032, (0.27 * math.cos(a), 0.27 * math.sin(a), rnd.uniform(0.22, 0.48)), ["#ffb3cf", "#fff2b0"][i % 2])


def m_fontana_grande():
    st, st2 = M("#efdfc4", 0.7), M("#d9c6a6", 0.75)
    wat = M("#4cc3e6", 0.05, emit=0.25, emit_color="#7fe3ff", coat=1.0)
    C(1.0, 0.1, (0, 0, 0), st2, seg=48, rd=0.3)
    C(0.92, 0.34, (0, 0, 0.06), st, seg=48, rd=0.2)
    C(0.8, 0.02, (0, 0, 0.385), wat, seg=48, rd=0.0)
    C(0.16, 0.75, (0, 0, 0.3), st, r2=0.1)
    C(0.18, 0.12, (0, 0, 0.98), st, r2=0.5, seg=40, rd=0.2)
    C(0.44, 0.02, (0, 0, 1.095), wat, seg=40, rd=0.0)
    C(0.07, 0.4, (0, 0, 1.08), st, r2=0.05)
    C(0.08, 0.07, (0, 0, 1.46), st, r2=0.22, seg=32, rd=0.2)
    jet = M("#dff8ff", 0.05, alpha=0.65, emit=0.5)
    S(0.07, (0, 0, 1.62), jet, sc=(1, 1, 1.6))
    for i in range(10):
        a = i * math.pi / 5
        C(0.018, 0.66, (0.45 * math.cos(a), 0.45 * math.sin(a), 0.4), jet, rd=0.4)


def m_carretto():
    w = TS * 1.7
    B((w, 0.56, 0.55), (0, 0, 0.32), M("#fff6ea", 0.4, coat=0.4), r=0.25)
    for i in range(6):
        B((w / 6 - 0.01, 0.02, 0.5), (-w / 2 + (i + 0.5) * w / 6, -0.285, 0.34), ["#ff8fb1", "#fff6ea"][i % 2], r=0.1)
    B((w + 0.06, 0.62, 0.05), (0, 0, 0.87), M("#c98b5a", 0.5), r=0.4)
    for i, col in enumerate(("#ffd6e2", "#c8f0d0", "#fff0b8", "#b98a6a")):
        S(0.09, (-0.36 + i * 0.2, 0.02, 0.95), col)
    for sx in (-1, 1):
        E["torus"](0.2, 0.035, (sx * 0.34, -0.31, 0.22), M("#7a4a22", 0.6), rot=(90, 0, 0))
        C(0.022, 1.0, (sx * (w / 2 - 0.05), 0.2, 0.88), "#fff6ea", rd=0.3)
        C(0.022, 0.9, (sx * (w / 2 - 0.05), -0.22, 0.88), "#fff6ea", rd=0.3)
    for i in range(8):
        B((w / 7.4, 0.78, 0.04), (-w / 2 - 0.02 + (i + 0.35) * w / 7.4, -0.02, 1.82), ["#ff6f91", "#fff6ea"][i % 2], r=0.3, rot=(9, 0, 0))
    C(0.07, 0.2, (w / 2 - 0.12, -0.1, 0.92), "#e8b06a", r2=0.02, rot=(180, 0, 0))


def _letters(lit):
    w = TS * 2.75
    post = M("#4a3a6a", 0.5)
    for sx in (-1, 1):
        B((0.1, 0.1, 1.55), (sx * (w / 2 - 0.12), 0.05, 0), post, r=0.3)
    B((w, 0.1, 0.62), (0, 0.05, 0.98), M("#3b2a7a", 0.5, coat=0.3), r=0.25)
    B((w - 0.08, 0.02, 0.54), (0, -0.01, 1.02), M("#4b38a0", 0.5), r=0.2)
    mat = M("#ff8fc4", 0.3, emit=3.2, emit_color="#ff7ab8") if lit else M("#f3e6ee", 0.5)
    for i, ch in enumerate("MIRAGGIO"):
        if not lit and i in (0, 5, 7):
            continue
        cu = bpy.data.curves.new("t", "FONT")
        cu.body = ch
        cu.size, cu.extrude, cu.bevel_depth = 0.4, 0.02, 0.008
        cu.align_x, cu.align_y = "CENTER", "CENTER"
        ob = bpy.data.objects.new("t", cu)
        bpy.context.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        bpy.data.objects.remove(ob, do_unlink=True)
        me.materials.clear()
        me.materials.append(mat)
        o2 = bpy.data.objects.new("letter", me)
        bpy.context.collection.objects.link(o2)
        o2.location = ((i - 3.5) * w / 8.6, -0.05, 1.29)
        o2.rotation_euler = (math.radians(90), math.radians(12 if i == 7 else 0), 0)
    for i in range(10):
        S(0.026, (-w / 2 + 0.08 + i * (w - 0.16) / 9, -0.01, 1.63), M("#ffe7a0", 0.4, emit=3.0 if lit else 0.1))


def m_insegna():
    _letters(False)


def m_insegna_on():
    _letters(True)


def m_cancello():
    d = TS * 1.95                      # footprint [1, 2]: the gate runs along y and looks towards +x
    iron = M("#2f3a4a", 0.4, metal=0.6)
    for sy in (-1, 1):
        B((0.26, 0.26, 1.25), (0.08, sy * d / 2, 0), M("#efdfc4", 0.7), r=0.15)
        S(0.13, (0.08, sy * d / 2, 1.38), M("#efdfc4", 0.7))
    for i in range(11):
        y = -d / 2 + 0.2 + i * (d - 0.4) / 10
        C(0.018, 0.95 + 0.25 * math.sin(i / 10 * math.pi), (0.08, y, 0.05), iron, rd=0.3)
    for z in (0.15, 0.8):
        B((0.035, d - 0.26, 0.035), (0.08, 0, z), iron, r=0.4)
    S(0.06, (0.03, 0, 0.7), "#ffc83d", metal=0.8)


def m_cartello():
    C(0.04, 1.25, (0, 0, 0), M(WOOD_D, 0.7), rd=0.3)
    for k, (col, a) in enumerate((("#fff3dc", 14), ("#ffd9a0", -18))):
        B((0.52, 0.04, 0.17), (0.03, -0.05, 0.98 - k * 0.24), M(col, 0.6), r=0.3, rot=(0, 0, a))
        B((0.34, 0.012, 0.025), (0.03, -0.078, 1.05 - k * 0.24), "#7a4a22", r=0.2, rot=(0, 0, a))


def m_torretta():
    red, wh = M("#ff5d5d", 0.5), M("#fff8ee", 0.5)
    for sx in (-1, 1):
        for sy in (-1, 1):
            B((0.06, 0.06, 1.05), (sx * 0.26, sy * 0.26, 0), wh, r=0.3, rot=(-sy * 3, sx * 3, 0))
    for k in range(4):
        B((0.5, 0.05, 0.04), (0, -0.27, 0.18 + k * 0.23), wh, r=0.3)
    B((0.6, 0.6, 0.06), (0, 0, 1.03), red, r=0.3)
    B((0.56, 0.06, 0.5), (0, 0.25, 1.08), red, r=0.3)
    for sx in (-1, 1):
        B((0.05, 0.5, 0.05), (sx * 0.27, 0, 1.3), wh, r=0.4)
    C(0.02, 0.9, (0.27, 0.27, 1.08), wh, rd=0.3)
    B((0.02, 0.3, 0.2), (0.27, 0.42, 1.75), "#ffd166", r=0.2)


def m_barca():
    import bmesh
    L, wd = TS * 2.75, 0.62
    bm = bmesh.new()
    rings = []
    for i in range(13):
        u = i / 12 * 2 - 1
        half = wd / 2 * (1 - abs(u) ** 2.6) + 0.015
        rise = 0.12 * u * u
        rings.append([bm.verts.new((u * L / 2, y * half, z + rise)) for y, z in ((-1.0, 0.42), (-0.82, 0.2), (-0.35, 0.05), (0.35, 0.05), (0.82, 0.2), (1.0, 0.42))])
    for a, b in zip(rings, rings[1:]):
        for k in range(5):
            f = bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
            f.smooth = True
    me = bpy.data.meshes.new("hull")
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new("hull", me)
    me.materials.append(M("#2f7fd0", 0.45, coat=0.4))
    bpy.context.collection.objects.link(ob)
    so = ob.modifiers.new("s", "SOLIDIFY")
    so.thickness = 0.05
    for i in range(12):
        u = (i + 0.5) / 12 * 2 - 1
        half = wd / 2 * (1 - abs(u) ** 2.6) + 0.02
        for sy in (-1, 1):
            B((L / 12 * 1.12, 0.06, 0.05), (u * L / 2, sy * half, 0.42 + 0.12 * u * u), "#fff6ea", r=0.4)
    for x in (-0.4, 0.3):
        B((0.16, wd * 0.86, 0.04), (x, 0, 0.3), M(WOOD, 0.6), r=0.3)
    C(0.018, 1.3, (-0.6, -0.12, 0.46), "#e0b87a", rot=(0, 86, 6))
    S(0.12, (0.62, 0.0, 0.3), "#ff8f3c")


def m_scoglio():
    rock = E["MAT_noise"]("#a39a8c", "#7d766c", scale=3.0, rough=0.95, bump_str=0.8)
    S(0.3, (0, 0, 0.12), rock, sc=(1.1, 0.95, 0.85), seg=9)
    S(0.19, (0.17, -0.12, 0.08), rock, sc=(1, 1, 0.8), seg=8)
    S(0.15, (-0.2, -0.1, 0.06), rock, seg=8)


def m_falo():
    import random
    rnd = random.Random(6)
    for i in range(9):
        a = i * 2 * math.pi / 9
        S(0.085, (0.27 * math.cos(a), 0.27 * math.sin(a), 0.03), ["#b5ac9d", "#8f877a"][i % 2], sc=(1, 1, 0.75))
    C(0.22, 0.012, (0, 0, 0), M("#4a4038", 0.95), rd=0.0)
    for i in range(5):
        a = i * 72
        C(0.035, 0.42, (0.16 * math.cos(math.radians(a)), 0.16 * math.sin(math.radians(a)), 0.02), M(["#7a4a22", "#8f5a2c"][i % 2], 0.9), rot=(0, -38, a), rd=0.3)


def m_castello():
    sand = E["MAT_noise"]("#e8c98c", "#d9b673", scale=14.0, rough=0.95, bump_str=0.3)
    C(0.32, 0.06, (0, 0, 0), sand, rd=0.4)
    B((0.34, 0.34, 0.2), (0, 0, 0.04), sand, r=0.1)
    for sx in (-1, 1):
        for sy in (-1, 1):
            C(0.085, 0.3, (sx * 0.17, sy * 0.17, 0.04), sand, r2=0.07, rd=0.1)
            C(0.085, 0.1, (sx * 0.17, sy * 0.17, 0.34), sand, r2=0.0, rd=0.0)
    C(0.1, 0.36, (0, 0, 0.1), sand, r2=0.08, rd=0.1)
    C(0.008, 0.2, (0, 0, 0.45), "#7a4a22")
    B((0.12, 0.01, 0.08), (0.06, 0, 0.57), "#ff5d9e", r=0.1)


def m_asciugamano():
    for i in range(8):
        B((TS * 0.8, TS * 1.7 / 8, 0.012), (0, -TS * 0.85 + (i + 0.5) * TS * 1.7 / 8, 0.0), ["#ffd166", "#ff8f3c"][i % 2], r=0.05, rough=0.95)
    B((0.3, 0.2, 0.08), (0, TS * 0.65, 0.01), "#fff6ea", r=0.8)


def m_staccionata():
    w = TS * 2.0
    for i in range(4):
        x = -w / 2 + (i + 0.5) * w / 4
        B((0.07, 0.07, 0.62), (x, 0, 0), M("#fff6ea", 0.7), r=0.3)
    for z in (0.22, 0.45):
        B((w, 0.035, 0.07), (0, -0.045, z), M("#fff6ea", 0.7), r=0.3)


def m_faro():
    wh, red = M("#fffaf0", 0.55), M("#e2504c", 0.5)
    C(1.0, 0.16, (0, 0, 0), M("#cfc6b6", 0.85), seg=48, rd=0.2)
    n, h0, hh = 6, 0.14, 3.6
    for i in range(n):
        r1 = 0.78 - 0.32 * i / n
        r2 = 0.78 - 0.32 * (i + 1) / n
        C(r1, hh / n + 0.002, (0, 0, h0 + i * hh / n), wh if i % 2 == 0 else red, r2=r2, seg=48, rd=0.0)
    B((0.4, 0.14, 0.72), (0, -0.74, h0), M("#3b2a7a", 0.5), r=0.25)
    B((0.5, 0.1, 0.09), (0, -0.76, h0 + 0.74), wh, r=0.3)
    for i, z in enumerate((1.55, 2.5)):
        B((0.2, 0.06, 0.3), (0, -0.66 + i * 0.09, z), M("#5fb8ff", 0.2, emit=0.2), r=0.3)
    z = h0 + hh
    C(0.66, 0.08, (0, 0, z), M("#3a3a4a", 0.5), seg=40, rd=0.3)
    for i in range(16):
        a = i * math.pi / 8
        C(0.014, 0.28, (0.6 * math.cos(a), 0.6 * math.sin(a), z + 0.08), "#3a3a4a", rd=0.3)
    E["torus"](0.6, 0.018, (0, 0, z + 0.36), M("#3a3a4a", 0.5))
    C(0.34, 0.5, (0, 0, z + 0.08), M("#bfeaff", 0.05, alpha=0.45, coat=1.0), seg=24, rd=0.0)
    S(0.17, (0, 0, z + 0.33), M("#fff3cf", 0.3, emit=1.6, emit_color="#ffe7a0"))
    C(0.44, 0.34, (0, 0, z + 0.58), red, r2=0.05, seg=32, rd=0.1)
    S(0.07, (0, 0, z + 0.96), "#ffc83d", metal=0.8)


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
        if ob.type == "MESH" and ob.name not in before:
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
    specs = dict(DATA["props"], insegna_on=DATA["props"]["insegna"])
    for pid, spec in specs.items():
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

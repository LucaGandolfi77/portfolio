"""Paints the textures shared by the whole hill, all procedural and reproducible:
  - foliage_{color,alpha}: leaf clusters, boughs, grasses and flowers modelled leaf by leaf and baked onto cards
  - turf_{color,normal}, gravel_{color,normal}: blades, clover and pebbles baked from above (height in the blue channel)
  - bark_{color,normal}, stone_detail: tileable relief made from filtered noise
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
import numpy as np  # noqa: E402

from common import TAU, reset, rgb  # noqa: E402
from kit import CELLS, Graph, aim, bake, canvas, clamp, game_material, half, lerp, pixels, save_webp, smooth, spread, to_srgb  # noqa: E402

DRAFT = "--draft" in sys.argv


class Soup:
    """A heap of small painted surfaces."""

    def __init__(self):
        self.v, self.f, self.c = [], [], []

    def quad_strip(self, rows, colours):
        n = len(rows[0])
        base = len(self.v)
        for r in rows:
            self.v.extend(r)
        for i in range(len(rows) - 1):
            for j in range(n - 1):
                a = base + i * n + j
                self.f.append((a, a + 1, a + n + 1, a + n))
                self.c.append(colours[i])

    def leaf(self, x, y, ang, length, width, color, z=0.0, fold=0.25, rise=0.15, seg=8, shape=None, curl=0.0):
        """A folded blade lying on the card, tip along `ang`; shape(t) gives its half-width."""
        shape = shape or (lambda t: math.sin(math.pi * t ** 0.8))
        rows, cols = [], []
        px, py, a = x, y, ang
        c = rgb(color) if isinstance(color, str) else color
        for i in range(seg + 1):
            t = i / seg
            w = width * max(0.02, shape(t))
            nx, ny = -math.sin(a), math.cos(a)
            h = z + rise * length * math.sin(t * math.pi * 0.7)
            rows.append([(px + nx * w, py + ny * w, h + fold * w), (px + nx * w * 0.5, py + ny * w * 0.5, h + fold * w * 0.65), (px, py, h),
                         (px - nx * w * 0.5, py - ny * w * 0.5, h + fold * w * 0.65), (px - nx * w, py - ny * w, h + fold * w)])
            cols.append([clamp(q * (0.86 + 0.24 * t)) for q in c])
            px += math.cos(a) * length / seg
            py += math.sin(a) * length / seg
            a += curl / seg
        self.quad_strip(rows, cols)

    def stem(self, pts, r, color, z=0.0):
        c = rgb(color) if isinstance(color, str) else color
        rows = []
        for i, (x, y) in enumerate(pts):
            x0, y0 = pts[max(0, i - 1)]
            x1, y1 = pts[min(len(pts) - 1, i + 1)]
            l = math.hypot(x1 - x0, y1 - y0) or 1
            nx, ny = -(y1 - y0) / l, (x1 - x0) / l
            w = r * (1 - 0.6 * i / (len(pts) - 1))
            rows.append([(x + nx * w, y + ny * w, z), (x, y, z + w), (x - nx * w, y - ny * w, z)])
        self.quad_strip(rows, [c] * len(rows))

    def dome(self, x, y, z, rx, ry, rz, color, ang=0.0, seg=10, rings=4, tilt=(0, 0)):
        base = len(self.v)
        c = rgb(color) if isinstance(color, str) else color
        ca, sa = math.cos(ang), math.sin(ang)
        for i in range(rings + 1):
            e = i / rings * math.pi / 2
            for j in range(seg):
                a = TAU * j / seg
                px, py = math.cos(a) * math.cos(e) * rx, math.sin(a) * math.cos(e) * ry
                pz = math.sin(e) * rz + px * tilt[0] + py * tilt[1]
                self.v.append((x + px * ca - py * sa, y + px * sa + py * ca, z + pz))
        for i in range(rings):
            for j in range(seg):
                a, b = base + i * seg + j, base + i * seg + (j + 1) % seg
                self.f.append((a, b, b + seg, a + seg))
                self.c.append(c)

    def build(self, name, mat):
        me = bpy.data.meshes.new(name)
        me.from_pydata(self.v, [], self.f)
        col = me.attributes.new("Col", "FLOAT_COLOR", "FACE")
        buf = np.ones((len(self.f), 4), "f4")
        s = np.array(self.c, "f4")
        buf[:, :3] = np.where(s <= 0.04045, s / 12.92, ((s + 0.055) / 1.055) ** 2.4)
        col.data.foreach_set("color", buf.ravel())
        me.polygons.foreach_set("use_smooth", [True] * len(self.f))
        me.materials.append(mat)
        o = bpy.data.objects.new(name, me)
        bpy.context.scene.collection.objects.link(o)
        print(f"SOUP {name} {len(self.f)} faces")
        return o


def leaf_material(name, shade, top):
    """Painted colour, a little darker where leaves crowd together; the height goes to the blue of `pack`."""
    mat = bpy.data.materials.new("hi_" + name)
    g = Graph(mat)
    base = g.node("ShaderNodeAttribute", attribute_name="Col").outputs["Color"]
    cav = g.cavity(shade)
    col = g.gain(base, g.ramp(cav, 0.15, 0.95, 1.05, 0.42))
    col = g.gain(col, g.ramp(g.noise(26, 3), 0.3, 0.7, 0.84, 1.14))
    pack = g.node("ShaderNodeCombineXYZ")
    pack.inputs[0].default_value = 1.0
    g.put(pack.inputs[1], g.ramp(cav, 0.0, 1.0, 1.0, 0.0))
    g.put(pack.inputs[2], g.m("DIVIDE", g.axis(g.pos, 2), top, clampit=True))
    emit, bsdf, out = g.node("ShaderNodeEmission"), g.node("ShaderNodeBsdfDiffuse"), g.node("ShaderNodeOutputMaterial")
    for k, sock in (("color", col), ("pack", pack.outputs[0])):
        r = g.node("NodeReroute", name="tap_" + k)
        g.nt.links.new(sock, r.inputs[0])
    emit.name, bsdf.name, out.name = "tap_emit", "tap_bsdf", "tap_out"
    return mat


def sheet(size):
    me = bpy.data.meshes.new("sheet")
    me.from_pydata([(0, 0, 0), (size, 0, 0), (size, size, 0), (0, size, 0)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    for i, p in enumerate(((0, 0), (1, 0), (1, 1), (0, 1))):
        uv.data[i].uv = p
    me.materials.append(game_material("blank", False))
    o = bpy.data.objects.new("sheet", me)
    bpy.context.scene.collection.objects.link(o)
    return o


def scan(hi, extent, px, passes):
    """Looks straight down on `hi` and returns the baked passes as arrays."""
    lo = sheet(extent)
    out = {}
    for name, (mode, kind, samples) in passes.items():
        img = canvas(name, px)
        aim(mode)
        bake(lo, [hi], img, kind, samples, 1.0, 3.0)
        out[name] = pixels(img)
        bpy.data.images.remove(img)
        print("SCANNED", name, flush=True)
    bpy.data.objects.remove(lo)
    return out


# --- foliage ---------------------------------------------------------------

def tone(rnd, *colours, spread_=0.16):
    a, b = rgb(rnd.choice(colours)), rgb(rnd.choice(colours))
    t, k = rnd.random(), 1 + rnd.uniform(-spread_, spread_)
    return [clamp((x + (y - x) * t) * k) for x, y in zip(a, b)]


oak_leaf = lambda t: math.sin(math.pi * min(1, t * 0.97 + 0.03)) ** 0.7 * (0.72 + 0.34 * math.cos((t * 4.2 + 0.5) * TAU)) * (0.55 + 0.6 * t)
ivy_leaf = lambda t: (1 - t) ** 0.8 * (0.9 + 0.35 * math.cos(t * 2.6 * TAU)) * smooth(-0.02, 0.10, t)


def clump(s, rnd, ox, oy, count, length, width, colours, shape, twig, radius=0.44):
    for k in range(7):
        a = TAU * k / 7 + rnd.uniform(-0.3, 0.3)
        pts = [(ox + 0.5 + math.cos(a + 0.3 * t) * radius * 0.8 * t, oy + 0.5 + math.sin(a + 0.3 * t) * radius * 0.8 * t) for t in (0, 0.25, 0.5, 0.75, 1)]
        s.stem(pts, 0.008, twig, 0.02)
    for i in range(count):
        q = i / count
        r = radius * math.sqrt((i + 0.5) / count) * 0.92
        a = i * 2.39996 + rnd.uniform(-0.3, 0.3)
        l = length * rnd.uniform(0.75, 1.2)
        d = a + rnd.uniform(-1.1, 1.1)
        r = min(r, 0.485 - l * max(0.15, math.cos(d - a)) * 0.95)
        s.leaf(ox + 0.5 + math.cos(a) * r, oy + 0.5 + math.sin(a) * r, d, l, width * l, tone(rnd, *colours),
               0.04 + 0.16 * (1 - q) * rnd.uniform(0.6, 1), fold=rnd.uniform(0.1, 0.6), rise=rnd.uniform(-0.1, 0.25), shape=shape, curl=rnd.uniform(-0.5, 0.5))


def needles(s, rnd, x0, y0, x1, y1, n, length, colours, z, spread_=0.75):
    a0 = math.atan2(y1 - y0, x1 - x0)
    s.stem([(x0, y0), ((x0 + x1) / 2, (y0 + y1) / 2), (x1, y1)], 0.006, "4a3a2c", z)
    for i in range(n):
        t = (i + rnd.random()) / n
        side = 1 if i % 2 else -1
        a = a0 + side * rnd.uniform(0.25, spread_) * (1 - 0.5 * t)
        s.leaf(lerp(x0, x1, t), lerp(y0, y1, t), a, length * rnd.uniform(0.7, 1.15) * (1 - 0.35 * t), 0.0042, tone(rnd, *colours), z + rnd.uniform(0, 0.03), seg=3, fold=0, shape=lambda q: 1 - q * 0.8)


def paint_foliage():
    reset()
    s = Soup()
    at = {k: (c, r) for k, (c, r, *_ ) in CELLS.items()}
    R = random.Random
    clump(s, R(1), *at["oak_a"], 95, 0.19, 0.46, ("e8b98a", "d99a66", "f0cf9a", "c98658"), oak_leaf, "4a3626")
    clump(s, R(2), *at["oak_b"], 74, 0.21, 0.46, ("dfa878", "eec48e", "c88a60", "f4dcae"), oak_leaf, "4a3626", 0.43)
    clump(s, R(3), *at["green"], 210, 0.12, 0.20, ("8fa560", "a9bb72", "75904e", "c2c886"), None, "4d4630", 0.45)

    # willow: two cells tall, strands hanging from the top edge
    r, (ox, oy) = R(4), at["willow"]
    for k in range(19):
        x = ox + 0.07 + 0.86 * (k + 0.5) / 19 + r.uniform(-0.02, 0.02)
        end = oy + r.uniform(0.04, 0.85) * (0.6 + 0.8 * abs(k / 9 - 1))
        sway = r.uniform(-0.05, 0.05)
        pts = [(clamp(x + sway * math.sin(t * 3), ox + 0.04, ox + 0.96), lerp(oy + 1.985, end, t)) for t in [i / 12 for i in range(13)]]
        z = r.uniform(0.02, 0.15)
        s.stem(pts, 0.0055, "6b6a3c", z)
        n = int((oy + 2 - end) * 34)
        for i in range(n):
            t = (i + r.random()) / n
            px, py = pts[min(12, int(t * 12))]
            py = lerp(oy + 1.97, end, t)
            a = -math.pi / 2 + (1 if i % 2 else -1) * r.uniform(0.15, 0.75)
            l = min(r.uniform(0.07, 0.13), (py - oy - 0.01), (px - ox - 0.01) / max(0.05, abs(math.cos(a))), (ox + 0.99 - px) / max(0.05, abs(math.cos(a))))
            if l > 0.03:
                s.leaf(px, py, a, l, 0.0115, tone(r, "93a764", "b3bd78", "7b9152", "cfcf8c"), z + r.uniform(0, 0.02), seg=4)

    # pine bough: needles on ranked side twigs
    green = ("5c8467", "4a7057", "7a9d78", "3f6350")
    r, (ox, oy) = R(5), at["pine"]
    s.stem([(ox + 0.5, oy + 0.01), (ox + 0.5, oy + 0.5), (ox + 0.5, oy + 0.93)], 0.014, "4c3b2d", 0.03)
    for i in range(15):
        t = (i + 0.6) / 15
        y = oy + 0.03 + t * 0.84
        for side in (1, -1):
            l = 0.44 * math.sin(min(1, t * 1.25 + 0.16) * math.pi * 0.62 + 0.25) * (1 - 0.72 * t ** 1.6) * r.uniform(0.88, 1.05)
            a = math.pi / 2 - side * (1.02 - 0.35 * t)
            needles(s, r, ox + 0.5, y, clamp(ox + 0.5 + math.cos(a) * l, ox + 0.05, ox + 0.95), min(oy + 0.96, y + math.sin(a) * l), int(30 + l * 130), 0.085, green, r.uniform(0.03, 0.10))
    needles(s, r, ox + 0.5, oy + 0.72, ox + 0.5, oy + 0.95, 60, 0.08, green, 0.11)
    r, (ox, oy) = R(6), at["pine_tip"]
    s.stem([(ox + 0.5, oy), (ox + 0.5, oy + 0.5), (ox + 0.5, oy + 0.95)], 0.016, "4c3b2d", 0.03)
    for i in range(10):
        t = i / 10
        for side in (1, -1):
            l = 0.42 * (1 - t) ** 0.9 * r.uniform(0.8, 1.05) + 0.03
            a = math.pi / 2 - side * 0.85
            y = oy + 0.03 + t * 0.78
            needles(s, r, ox + 0.5, y, ox + 0.5 + math.cos(a) * l, y + math.sin(a) * l, int(26 + l * 120), 0.08, green, r.uniform(0.03, 0.09))
    needles(s, r, ox + 0.5, oy + 0.6, ox + 0.5, oy + 0.95, 80, 0.07, green, 0.1)

    # cypress: flame-shaped sprays of scale leaves
    r, (ox, oy) = R(7), at["cypress"]
    for i in range(1500):
        t = r.random() ** 0.85
        w = 0.44 * math.sin(min(1, t * 0.93 + 0.12) * math.pi) ** 0.75
        x = r.uniform(-1, 1)
        l = r.uniform(0.05, 0.11)
        y = oy + 0.02 + t * 0.86
        px = clamp(ox + 0.5 + x * w, ox + 0.05, ox + 0.95)
        s.leaf(px, y, math.pi / 2 - x * 0.55 + r.uniform(-0.35, 0.35), min(l, oy + 0.985 - y), 0.010, tone(r, "557a5c", "44664e", "6d8f68", "385642"), r.uniform(0, 0.16), seg=3, fold=0.8)

    # grasses
    for key, seed, n, tall, cols in (("grass_a", 8, 46, 0.95, ("71833f", "8c9650", "566b34", "b5a662")), ("grass_b", 9, 60, 0.62, ("647a3a", "7f8f48", "50642f", "98994f")), ("grass_c", 10, 38, 0.97, ("b9a468", "cdb980", "9c8b52", "8b8a4a"))):
        r, (ox, oy) = R(seed), at[key]
        for i in range(n):
            x = ox + 0.5 + r.gauss(0, 0.17)
            h = tall * r.uniform(0.32, 1.0)
            lean = (x - ox - 0.5) * 1.6 + r.uniform(-0.45, 0.45)
            x = clamp(x, ox + 0.12, ox + 0.88)
            dx = clamp(x + lean * h * 0.55, ox + 0.05, ox + 0.95) - x
            a0 = math.pi / 2 - math.atan2(dx * 0.5, h)
            s.leaf(x, oy + 0.004, a0, math.hypot(dx, h) * 0.97, r.uniform(0.007, 0.013), tone(r, *cols), r.uniform(0, 0.12), seg=9, fold=0.7, rise=0.05, shape=lambda t: (1 - t ** 1.7) * (0.75 + 0.5 * t), curl=clamp(-dx * 1.2, -0.6, 0.6))
        if key == "grass_c":        # seed heads
            for i in range(9):
                x, h = ox + 0.5 + r.gauss(0, 0.11), r.uniform(0.62, 0.9)
                top = clamp(x + r.uniform(-0.15, 0.15), ox + 0.08, ox + 0.92)
                s.stem([(x, oy), ((x + top) / 2 - 0.01, oy + h / 2), (top, oy + h)], 0.005, "b3a064", 0.12)
                for k in range(22):
                    s.leaf(top + r.uniform(-0.012, 0.012), oy + h - k * 0.007, math.pi / 2 + (1 if k % 2 else -1) * 0.5, 0.045, 0.006, tone(r, "d8c48c", "c0a768"), 0.13, seg=2)

    # goldenrod, asters, broad leaves, one bloom, ivy
    r, (ox, oy) = R(11), at["goldenrod"]
    for i in range(6):
        x, h = ox + 0.5 + (i - 2.5) * 0.07, r.uniform(0.6, 0.93)
        top = clamp(x + (i - 2.5) * 0.06, ox + 0.14, ox + 0.86)
        s.stem([(x, oy), ((x + top) / 2, oy + h * 0.5), (top, oy + h)], 0.008, "5f7038", 0.05)
        for k in range(17):
            t = k / 17 * 0.72
            s.leaf(lerp(x, top, t), oy + h * t, math.pi / 2 + (1 if k % 2 else -1) * r.uniform(0.6, 1.1), 0.12, 0.012, tone(r, "66793c", "7e8d4a"), 0.06 + 0.002 * k, seg=4)
        for k in range(190):
            t = r.random()
            w = 0.085 * (1 - t) + 0.012
            s.dome(clamp(top + r.uniform(-w, w), ox + 0.02, ox + 0.98), oy + min(0.975, h - 0.20 + t * 0.25), 0.07 + r.uniform(0, 0.05), 0.0085, 0.0085, 0.008, tone(r, "f0c63a", "e0ac2a", "f9dd6a"), seg=6, rings=2)
    r, (ox, oy) = R(12), at["aster"]
    for i in range(11):
        x, h = ox + 0.5 + r.gauss(0, 0.06), r.uniform(0.40, 0.88)
        top = clamp(ox + 0.5 + (i - 5) * 0.075 + r.uniform(-0.03, 0.03), ox + 0.1, ox + 0.9)
        s.stem([(x, oy), ((x + top) / 2, oy + h * 0.55), (top, oy + h)], 0.006, "5b6a3a", 0.03)
        for k in range(12):
            t = k / 12 * 0.85
            s.leaf(lerp(x, top, t), oy + h * t, math.pi / 2 + (1 if k % 2 else -1) * r.uniform(0.5, 1.2), 0.085, 0.010, tone(r, "61753c", "7a8a4a"), 0.05, seg=3)
        col = r.choice((("b79ae0", "9f80d0"), ("c9b4ec", "ab8fdb"), ("ece6f4", "d8cdea")))
        for k in range(16):
            s.leaf(top, oy + h, TAU * k / 16 + r.uniform(-0.1, 0.1), 0.066, 0.0095, tone(r, *col), 0.12 + 0.004 * (k % 2), seg=4, shape=lambda t: 0.5 + 0.6 * math.sin(t * math.pi * 0.85))
        s.dome(top, oy + h, 0.125, 0.017, 0.017, 0.014, "e0aa34")
    r, (ox, oy) = R(13), at["weed"]
    for i in range(21):
        a = math.pi / 2 + (i - 10) * 0.145 + r.uniform(-0.08, 0.08)
        l = r.uniform(0.34, 0.62) if abs(i - 10) < 7 else r.uniform(0.26, 0.40)
        s.leaf(ox + 0.5 + (i - 10) * 0.004, oy + 0.01, max(0.10, min(math.pi - 0.10, a)), l, 0.060, tone(r, "6d8a44", "84a055", "577538", "9aa85c"), 0.02 + 0.12 * r.random(), fold=0.5, rise=0.2, seg=10, shape=lambda t: math.sin(math.pi * t ** 1.25) * (1 + 0.10 * math.sin(t * 46)), curl=r.uniform(-0.4, 0.4))
    r, (ox, oy) = R(14), at["bloom"]
    for lay in range(3):
        for k in range(17):
            a = TAU * (k + lay * 0.33) / 17 + r.uniform(-0.06, 0.06)
            s.leaf(ox + 0.5 + math.cos(a) * 0.09, oy + 0.5 + math.sin(a) * 0.09, a, 0.37 - lay * 0.045, 0.050, tone(r, "f2c43a", "e8ae2c", "f8d860", spread_=0.08), 0.02 + lay * 0.03, fold=0.3, rise=0.2, shape=lambda t: 0.55 + 0.5 * math.sin(t * math.pi * 0.9) - 0.55 * smooth(0.85, 1, t))
    for k in range(260):
        q = math.sqrt(k / 260) * 0.125
        a = k * 2.39996
        s.dome(ox + 0.5 + math.cos(a) * q, oy + 0.5 + math.sin(a) * q, 0.14 + 0.05 * (1 - (q / 0.125) ** 2), 0.008, 0.008, 0.012, tone(r, "6b3f1c", "4a2a14", "8a5626"), seg=5, rings=2)
    r, (ox, oy) = R(15), at["ivy"]
    for i in range(6):
        x = ox + 0.3 + i * 0.08
        pts = [(clamp(x + 0.10 * math.sin(t * 5 + i * 2) + (i - 2.5) * 0.07 * t, ox + 0.09, ox + 0.91), oy + t * r.uniform(0.86, 0.9) * (1 - 0.10 * abs(i - 2.5))) for t in [k / 14 for k in range(15)]]
        s.stem(pts, 0.007, "5a4530", 0.02)
        for k in range(1, 15):
            for side in (1, -1):
                a = math.pi / 2 + side * r.uniform(0.5, 1.5)
                s.leaf(pts[k][0], min(pts[k][1], oy + 0.88), a, r.uniform(0.075, 0.10), 0.062, tone(r, "46683a", "5c7d46", "38552f", "7b8f50"), 0.04 + 0.06 * r.random(), fold=0.35, shape=ivy_leaf)

    hi = s.build("foliage_hi", leaf_material("foliage", 0.05, 0.3))
    px = 1024 if DRAFT else 4096
    out = scan(hi, 4.0, px, {"color": ("color", "EMIT", 2), "pack": ("pack", "EMIT", 1)})
    hit = out["pack"][..., 0] > 0.5
    soft = half(hit.astype("f4"))
    col = half(spread(out["color"][..., :3], hit, 3))
    col = spread(col, soft > 0.2, 40)
    save_webp("foliage_color", to_srgb(col), 86)
    save_webp("foliage_alpha", np.repeat(soft[..., None], 3, -1), 80)


# --- ground ------------------------------------------------------------------

def wrap(items, size, margin):
    """Repeats whatever stands near an edge on the opposite side, so that the tile has no seams."""
    for it in items:
        for dx in (-size, 0, size):
            for dy in (-size, 0, size):
                x, y = it[0] + dx, it[1] + dy
                if -margin < x < size + margin and -margin < y < size + margin:
                    yield (x, y, *it[2:])


def ground(name, s, size, top, rough):
    hi = s.build(name + "_hi", leaf_material(name, 0.05, top))
    px = 512 if DRAFT else 2048
    out = scan(hi, size, px, {"color": ("color", "EMIT", 2), "pack": ("pack", "EMIT", 1), "relief": ("relief", "NORMAL", 2)})
    col, pack, rel = half(out["color"][..., :3]), half(out["pack"][..., :3]), half(out["relief"][..., :3])
    n = rel * 2 - 1
    n /= np.maximum(np.linalg.norm(n, axis=-1, keepdims=True), 1e-4)
    n[..., :2] *= rough
    h = pack[..., 2]
    h = np.clip((h - np.percentile(h, 1)) / (np.percentile(h, 99) - np.percentile(h, 1)), 0, 1)
    save_webp(f"{name}_color", to_srgb(col), 84)
    save_webp(f"{name}_normal", np.stack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, h], -1), 86)


def paint_turf():
    reset()
    r, s, size = random.Random(21), Soup(), 2.0
    s.quad_strip([[(x, y, 0.012 * math.sin(x * math.pi * 2) * math.cos(y * math.pi * 3)) for x in np.linspace(-0.3, 2.3, 30)] for y in np.linspace(-0.3, 2.3, 30)][::-1], [rgb("4b3f2c")] * 30)
    blades = []
    for i in range(15000):
        x, y = r.uniform(0, size), r.uniform(0, size)
        dry = 0.5 + 0.5 * math.sin(x * math.pi * 2 + 1) * math.sin(y * math.pi * 2 + 2)
        cols = ("7c8a45", "5d7038", "94984f", "4c6130") if r.random() > 0.20 + 0.28 * dry else ("b3a266", "9c8a52", "c4b47c")
        blades.append((x, y, r.uniform(0, TAU), r.uniform(0.05, 0.13), r.uniform(0.0022, 0.0042), tone(r, *cols), r.uniform(0.0, 0.05), r.uniform(-0.9, 0.9)))
    for x, y, a, l, w, c, z, k in wrap(blades, size, 0.15):
        s.leaf(x, y, a, l, w, c, z, fold=0.6, rise=0.35, seg=3, shape=lambda t: 1 - t ** 2, curl=k)
    clover = [(r.uniform(0, size), r.uniform(0, size), r.uniform(0, TAU), r.uniform(0.013, 0.022), tone(r, "6f8d4a", "5a7a3e", "86a05a")) for _ in range(520)]
    for x, y, a, l, c in wrap(clover, size, 0.05):
        for k in range(3):
            s.leaf(x, y, a + k * TAU / 3, l, l * 0.55, c, 0.055, fold=0.3, rise=0.1, seg=4, shape=lambda t: math.sin(math.pi * t ** 0.7 * 0.92))
    fallen = [(r.uniform(0, size), r.uniform(0, size), r.uniform(0, TAU), r.uniform(0.07, 0.11), tone(r, "b5642f", "c98a3c", "8f4526", "a8763c")) for _ in range(26)]
    for x, y, a, l, c in wrap(fallen, size, 0.15):
        s.leaf(x, y, a, l, l * 0.44, c, 0.07, fold=r.uniform(0.1, 0.5), rise=0.1, seg=12, shape=oak_leaf, curl=r.uniform(-0.4, 0.4))
    ground("turf", s, size, 0.11, 0.75)


def paint_gravel():
    reset()
    r, s, size = random.Random(31), Soup(), 2.0
    s.quad_strip([[(x, y, 0.004 * math.sin(x * math.pi * 3) * math.cos(y * math.pi * 2)) for x in np.linspace(-0.3, 2.3, 30)] for y in np.linspace(-0.3, 2.3, 30)][::-1], [rgb("6f624d")] * 30)
    stones = []
    for i in range(7200):
        big = r.random() ** 7
        rad = 0.0065 + 0.030 * big
        stones.append((r.uniform(0, size), r.uniform(0, size), rad, rad * r.uniform(0.6, 1), r.uniform(0.35, 0.7) * rad, tone(r, "a39a86", "8b806c", "bdb39c", "77706a", "9c8466", "c9c0ab"), r.uniform(0, TAU), (r.uniform(-0.3, 0.3), r.uniform(-0.3, 0.3))))
    for x, y, a, b, h, c, an, tl in wrap(stones, size, 0.06):
        s.dome(x, y, 0.002, a, b, h, c, an, 9, 3, tl)
    litter = [(r.uniform(0, size), r.uniform(0, size), r.uniform(0, TAU), r.uniform(0.05, 0.085), tone(r, "a86430", "b98544", "7c4a2a")) for _ in range(9)]
    for x, y, a, l, c in wrap(litter, size, 0.15):
        s.leaf(x, y, a, l, l * 0.44, c, 0.02, fold=0.3, rise=0.1, seg=12, shape=oak_leaf)
    ground("gravel", s, size, 0.03, 0.8)


# --- filtered noise -----------------------------------------------------------

def field(n, seed, lo, hi, slope=1.0, stretch=1.0):
    """Tileable noise between two frequencies (cycles per tile); stretch > 1 draws it out along v."""
    rng = np.random.default_rng(seed)
    fy, fx = np.meshgrid(np.fft.fftfreq(n) * n, np.fft.fftfreq(n) * n, indexing="ij")
    f = np.hypot(fx, fy * stretch)
    amp = np.where((f >= lo) & (f <= hi), np.maximum(f, 1) ** -slope, 0)
    a = np.fft.ifft2(np.fft.fft2(rng.standard_normal((n, n))) * amp).real
    return (a - a.mean()) / a.std()


def normals(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    l = np.sqrt(dx * dx + dy * dy + 1)
    return np.stack([-dx / l, -dy / l, 1 / l], -1)


def paint_noise():
    n = 256 if DRAFT else 1024
    grain, soft = field(n, 1, 40, n / 2.5, 0.7), field(n, 2, 2, 30, 1.2)
    pits = np.clip(field(n, 3, 24, 90, 0.4) - 1.5, 0, 1.2)
    nrm = normals(grain * 0.5 + soft * 1.4 - pits * 2.6, 0.32)
    tone_ = 0.5 + 0.055 * grain + 0.075 * soft - 0.20 * pits
    save_webp("stone_detail", np.stack([nrm[..., 0] * 0.5 + 0.5, nrm[..., 1] * 0.5 + 0.5, np.clip(tone_, 0, 1)], -1), 84)

    warp = field(n, 5, 2, 9, 1.4)
    ridge = field(n, 6, 5, 60, 0.9, stretch=5.5)
    plates = 1 - np.abs(np.tanh(ridge * 1.1 + warp * 0.25))           # deep cracks where the field crosses zero
    fibre = field(n, 7, 30, n / 2.5, 0.6, stretch=4)
    h = -plates ** 2.2 * 3.0 + fibre * 0.22 + field(n, 8, 8, 50, 1, 2.5) * 0.35
    save_webp("bark_normal", normals(h, 1.1) * 0.5 + 0.5, 86)
    k = np.clip(0.60 + 0.16 * h, 0.10, 1.1)[..., None]
    moss = np.clip(field(n, 9, 2, 40, 1.3) - 0.7, 0, 1)[..., None] * 0.5
    col = np.array(rgb("8a7560")) * k * (1 + 0.06 * warp[..., None])
    col = col * (1 - moss) + np.array(rgb("6f7a52")) * k * moss
    save_webp("bark_color", col, 84)


if __name__ == "__main__":
    args = [a for a in sys.argv[sys.argv.index("--") + 2:] if not a.startswith("--")]
    for name, fn in (("foliage", paint_foliage), ("turf", paint_turf), ("gravel", paint_gravel), ("noise", paint_noise)):
        if not args or name in args:
            fn()

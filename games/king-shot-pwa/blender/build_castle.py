"""The last wall: wall segment, gatehouse, flank turret, banner and the castle behind the king.

Units are 10 game pixels. The wall walk is z = 0, the courtyard side faces -Y (the camera in play) and
the battlements face the hill at +Y. Stone parts carry tiled UVs for the baked block texture.

blender --background --factory-startup --python build_castle.py -- <out dir>
"""
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *   # noqa: E402,F403
from build_characters import mir, star   # noqa: E402

TILE = 8.0
DEEP = 34.0


def stone(m, **kw):
    o = m.build(ao_dist=3.2, ao_min=.18, **kw)
    box_uv(o, TILE)
    return o


def trim(m, **kw):
    o = m.build(ao_dist=2.0, ao_min=.3, **kw)
    box_uv(o, TILE)
    return o


def merlon(m, x, y=5.9, w=3.3):
    m.box((x, y, 1.75), (w, 1.5, 1.7), "stone", .14, seg=2)
    m.box((x, y, 2.72), (w + .36, 1.86, .36), "stoneLight", .12, seg=2, taper=.88)


def parapet(m, x0, x1, y=5.9):
    m.box(((x0 + x1) / 2, y, .45), (x1 - x0, 1.5, 1.1), "stone", .08)
    m.box(((x0 + x1) / 2, y - .80, .98), (x1 - x0, .34, .24), "stoneLight", .07)


def arch_ring(m, cx, y, z, r, n, size, depth, slot="stoneLight"):
    for i in range(n):
        a = math.pi * (i + .5) / n
        big = 1.25 if i == n // 2 else 1.0
        m.box((cx + math.cos(a) * r, y, z + math.sin(a) * r), (size * big, depth * (1.15 if big > 1 else 1), math.pi * r / n * .93),
              slot, .10, R(0, -math.degrees(a)), seg=2)


def face_grid(m, x0, x1, z0, z1, y, slot="stone", nx=6, nz=10):
    """Flat wall face with enough vertices to carry baked occlusion."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=nx, y_segments=nz, size=.5)
    m.add(bm, slot, T((x0 + x1) / 2, y, (z0 + z1) / 2) @ S(x1 - x0, 1, z1 - z0) @ R(90))


def wall():
    m = Model("wall_stone")
    face_grid(m, -5.5, 5.5, -DEEP, -.3, -3.2, nz=16)
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=6, y_segments=5, size=.5)
    m.add(bm, "stoneLight", T(0, .9, 0) @ S(11, 8.6, 1))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=4, y_segments=6, size=.5)
    m.add(bm, "stone", T(0, 6.65, -DEEP / 2 + .9) @ S(11, 1, DEEP) @ R(-90))
    m.box((0, -3.25, -.34), (11, .9, .62), "stoneLight", .14, seg=2)
    m.box((0, -3.25, -1.0), (11, .45, .5), "stone", .10)
    for i in range(7):      # corbels under the walk
        m.box((-4.71 + i * 1.571, -3.45, -1.05), (.55, .7, .85), "stoneLight", .12)
    for x in (-5.5, 5.5):   # half buttress on each joint
        m.box((x, -3.6, -DEEP / 2 - 2.2), (1.5, 1.5, DEEP - 2.6), "stone", .16, seg=2)
        m.box((x, -3.62, -2.2), (1.8, 1.7, .6), "stoneLight", .14, seg=2, taper=.8)
    arch_ring(m, 0, -3.35, -5.4, 2.0, 9, .8, .7)
    for s in (-1, 1):
        for k in range(4):
            m.box((s * 2.0, -3.35, -6.1 - k * 1.25), (.86, .7, 1.14), "stoneLight", .10, seg=2)
    m.box((0, -3.3, -11.2), (5.3, .8, .6), "stoneLight", .12)
    parapet(m, -5.5, 5.5)
    merlon(m, -2.75)
    merlon(m, 2.75)
    for x in (-2.75, 2.75):
        m.box((x, 6.72, -6.5), (.5, .2, 3.2), "black", .05)
    t = Model("wall_trim")
    t.plate([(1.62 * math.cos(math.pi * i / 10), 1.62 * math.sin(math.pi * i / 10)) for i in range(11)] + [(-1.62, -5.6), (1.62, -5.6)],
            .1, "window", T(0, -3.15, -5.4), .0, shade=lambda co: .35 + .65 * smooth01(-11, -5, co.z))
    for x in (-.8, 0, .8):
        t.box((x, -3.25, -7.2), (.13, .13, 7.4), "iron", .03)
    for z in (-6, -8, -10):
        t.box((0, -3.25, z), (3.2, .13, .13), "iron", .03)
    lantern(t, 5.5, -4.75, -4.4)
    return stone(m), trim(t)


def lantern(t, x, y, z):
    t.loft([(x, y + .5, z + 1.1), (x, y - .25, z + 1.3), (x, y - .45, z + 1.0)], .09, "iron", 6, steps=3)
    t.lathe([(0, .85), (.20, .75), (.50, .42), (.42, .36), (0, .36)], "iron", 8, T(x, y - .45, z), smooth=False)
    t.lathe([(0, -.52), (.30, -.50), (.42, .36), (0, .38)], "ember", 8, T(x, y - .45, z), smooth=False)
    t.lathe([(0, -.70), (.38, -.62), (.36, -.48), (0, -.48)], "iron", 8, T(x, y - .45, z), smooth=False)
    for i in range(4):
        a = TAU * (i + .5) / 4
        t.loft([(x + math.cos(a) * .32, y - .45 + math.sin(a) * .32, z - .5), (x + math.cos(a) * .44, y - .45 + math.sin(a) * .44, z + .38)],
               .05, "iron", 5, steps=1)


def gatehouse():
    m = Model("gate_stone")
    W, spring, r = 10.0, -7.4, 4.3
    arc = [(r * math.cos(math.pi * i / 16), spring + r * math.sin(math.pi * i / 16)) for i in range(17)]
    outline = [(W, -.3), (-W, -.3), (-W, -DEEP), (-r, -DEEP)] + arc[::-1] + [(r, -DEEP), (W, -DEEP)]
    m.plate(outline[::-1], 1.6, "stone", T(0, -4.1, 0), .0)
    for s in (-1, 1):       # reveals of the passage
        bm = bmesh.new()
        bmesh.ops.create_grid(bm, x_segments=3, y_segments=8, size=.5)
        m.add(bm, "stoneDark", T(s * r, -3.0, spring - 13) @ S(1, 2.6, 26) @ R(0, -90 * s))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=10, y_segments=6, size=.5)
    m.add(bm, "stoneLight", T(0, .5, 0) @ S(20, 10.6, 1))
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=4, y_segments=6, size=.5)
    m.add(bm, "stone", T(0, 7.0, -DEEP / 2 + .9) @ S(20, 1, DEEP) @ R(-90))
    for s in (-1, 1):
        m.box((s * W, 1.0, -DEEP / 2), (.6, 11.6, DEEP), "stone", .1)
        m.box((s * 8.0, -5.1, -DEEP / 2 - 1.5), (2.6, 1.2, DEEP - 2.4), "stone", .18, seg=2)
        m.box((s * 8.0, -5.1, -2.55), (3.0, 1.5, .7), "stoneLight", .16, seg=2, taper=.84)
    m.box((0, -5.0, -.36), (20.5, 1.0, .72), "stoneLight", .16, seg=2)
    for i in range(12):
        m.box((-9.35 + i * 1.7, -5.15, -1.15), (.62, .8, .95), "stoneLight", .12)
    arch_ring(m, 0, -5.05, spring, r + .55, 15, 1.25, .8)
    for s in (-1, 1):
        for k in range(8):
            m.box((s * (r + .55), -5.05, spring - .75 - k * 1.5), (1.3 if k % 2 else 1.6, .8, 1.4), "stoneLight", .12, seg=2)
    parapet(m, -10, 10, 6.2)
    for x in (-8.3, -3.9, 3.9, 8.3):
        merlon(m, x, 6.2, 3.1)
    # round dais the king stands on
    m.lathe([(3.5, -.1), (3.5, .22), (3.36, .34), (3.0, .34), (3.0, .50), (2.9, .58), (0, .58)], "stoneLight", 30, smooth=False)

    t = Model("gate_trim")
    t.lathe([(2.62, .58), (2.62, .66), (0, .66)], "cape", 30, smooth=False)
    t.ring((0, 0, .64), 2.62, .09, "gold", 36, 5)
    for i in range(8):      # oak doors with iron straps
        x = -3.78 + i * 1.08
        top = spring + math.sqrt(max(0, (r - .05) ** 2 - x * x))
        t.box((x, -2.9 - .05 * (i % 2), (top - 32) / 2), (1.04, .5, top + 32), "wood", .09, seg=1)
    for z in (spring - 1.6, spring + 1.2, spring - 6.2, spring - 11):
        t.box((0, -3.25, z), (8.3, .22, .62), "iron", .07)
        for k in range(8):
            t.ball((-3.78 + k * 1.08, -3.4, z), (.17, .12, .17), "steel", 7, 4)
    t.box((0, -3.28, spring - 12), (.3, .3, 30), "iron", .06)
    mir(lambda s: t.ring((s * .95, -3.55, spring - 3.9), .50, .10, "gold", 16, 6, R(78)))
    mir(lambda s: t.ball((s * .95, -3.45, spring - 3.4), (.22, .18, .22), "gold", 8, 6))
    # royal shield over the keystone
    shield = [(-1.25, 1.25), (-1.3, 0), (-.9, -1.0), (0, -1.75), (.9, -1.0), (1.3, 0), (1.25, 1.25), (0, 1.0)][::-1]
    t.plate([(x * 1.18, z * 1.18) for x, z in shield], .3, "gold", T(0, -5.75, -2.0), .08)
    t.plate(shield, .4, "cape", T(0, -5.85, -2.0), .08)
    t.plate([(.8, -.45), (.85, .5), (.4, .05), (0, .7), (-.4, .05), (-.85, .5), (-.8, -.45)], .25, "gold", T(0, -6.1, -2.0), .05)
    lantern(t, 8.0, -5.9, -6.2)
    lantern(t, -8.0, -5.9, -6.2)
    return stone(m), trim(t)


def turret():
    m = Model("turret_stone")
    m.lathe([(3.7, -DEEP), (3.7, -1.2), (4.1, -.4), (4.25, .2), (4.25, .9), (3.2, .9), (3.2, .1), (0, .1)], "stone", 24, smooth=False)
    m.ring((0, 0, -.5), 4.05, .22, "stoneLight", 28, 6)
    m.ring((0, 0, -9), 3.75, .25, "stoneLight", 28, 6)
    for i in range(8):
        mm = R(0, 0, 45 * i + 22.5)
        m.box((0, 0, 0), (1.9, 1.1, 1.6), "stone", .13, mm @ T(0, -3.7, 1.6), seg=2)
        m.box((0, 0, 0), (2.15, 1.35, .32), "stoneLight", .1, mm @ T(0, -3.7, 2.5), seg=2, taper=.88)
    t = Model("turret_trim")
    t.box((0, -3.72, -5.0), (.7, .2, 2.6), "window", .08)
    t.box((0, -3.72, -13.5), (.7, .2, 2.6), "window", .08)
    t.lathe([(0, .1), (.9, .1), (.35, .5), (.28, 1.3), (1.0, 1.9), (1.15, 2.5), (.95, 2.5), (.7, 2.1), (0, 2.1)], "iron", 14, smooth=False)
    for i in range(7):
        a = i * 2.4
        t.ball((math.cos(a) * .5, math.sin(a) * .5, 2.35), (.36, .36, .28), "ember" if i % 2 else "black", 7, 5)
    return stone(m), trim(t)


def banner():
    """Pole with the star standard; the cloth carries sway weights."""
    m = Model("banner")
    m.loft([(0, 0, 0), (0, 0, 9.2)], .13, "gold", 7, steps=1)
    m.ball((0, 0, 9.5), .32, "gold", 10, 7)
    m.loft([(-1.7, -.1, 8.3), (1.7, -.1, 8.3)], .10, "wood", 6, steps=1)
    mir(lambda s: m.ball((s * 1.75, -.1, 8.3), .18, "gold", 8, 5))

    def cloth(u, v):
        a = (u - .5) * 2
        low = 5.6 - .9 * (1 - abs(a))
        return (a * 1.42, -.22 + .10 * math.sin(a * 5 + v * 3) * v, 8.25 - v * low)
    sway = lambda co: max(0.0, min(1.0, (8.25 - co.z) / 5.6))
    m.sheet(cloth, 8, 9, .09, "cape", sway=sway)
    for x in (-1.36, 1.36):
        m.loft([V(cloth(.5 + x / 2.84, v / 8)) + V((0, -.03, 0)) for v in range(9)], .10, "gold", 5, steps=1, sway=sway)
    m.plate(star(1.05, .46), .10, "gold", T(0, -.33, 5.7), .03, sway=sway)
    o = m.build(ao_dist=1.5, ao_min=.45)
    box_uv(o, TILE)
    return o


def castle():
    """Keep and towers behind the king, seen only on the title screen: its front is +Y."""
    m, t = Model("castle_stone"), Model("castle_trim")

    def round_tower(x, y, r, h, roof):
        m.lathe([(r * 1.08, -DEEP), (r, -4), (r * .96, h - 2.2), (r * 1.22, h - .6), (r * 1.22, h + .6), (0, h + .6)], "stone", 22, T(x, y, 0),
                smooth=False)
        m.ring((x, y, h - .5), r * 1.22, .24, "stoneLight", 24, 6)
        m.ring((x, y, h * .45), r * 1.02, .20, "stoneLight", 24, 5)
        for i in range(9):
            m.box((0, 0, 0), (r * .46, .8, 1.2), "stone", .1, T(x, y, h + 1.1) @ R(0, 0, 40 * i) @ T(0, r * 1.08, 0))
        if roof:
            t.lathe([(r * 1.1, h + .6), (r * 1.18, h + .8), (r * .62, h + roof * .42), (r * .22, h + roof * .8), (0, h + roof)], "roof", 20,
                    T(x, y, 0))
            t.loft([(x, y, h + roof - .4), (x, y, h + roof + 3.2)], .10, "gold", 6, steps=1)
            t.sheet(lambda u, v: (x + .1 + u * 3.0, y + .22 * math.sin(u * 5), h + roof + 3.0 - v * 1.7 * (1 - .55 * u) - u * .25),
                    6, 2, .07, "cape", sway=lambda co: max(0, min(1, (co.x - x) / 3.0)))
        for k, z in enumerate([q for q in (h * .28, h * .62, h * .84) if q > 2]):
            a = (-.25, .35, .05)[k % 3]
            window(t, x + math.sin(a) * r * .98, y + math.cos(a) * r * .98, z, .42, -math.degrees(a))

    def window(t, x, y, z, w, turn=0.0):
        mm = T(x, y, z) @ R(0, 0, turn)
        t.plate([(w * math.cos(math.pi * i / 6), w * math.sin(math.pi * i / 6)) for i in range(7)] + [(-w, -w * 2.4), (w, -w * 2.4)],
                .34, "window", mm, .0)
        t.box((0, 0, 0), (w * 2.9, .6, .28), "stoneLight", .06, mm @ T(0, 0, -w * 2.6))

    # the great keep
    m.box((0, -20, 8), (17, 11, 50), "stone", .5, seg=2)
    m.box((0, -20, 33.4), (19, 13, 1.6), "stoneLight", .3, seg=2)
    for i in range(6):
        m.box((-8.2 + i * 3.28, -13.9, 35.0), (1.9, 1.0, 1.8), "stone", .14)
    for x in (-5.2, 0, 5.2):
        window(t, x, -14.45, 26, .9)
        window(t, x, -14.45, 17.5, .75)
    t.lathe([(3.4, 34), (3.8, 34.4), (2.2, 40), (.7, 45), (0, 47)], "roof", 20, T(0, -20, 0))
    t.loft([(0, -20, 46), (0, -20, 52)], .16, "gold", 6, steps=1)
    t.sheet(lambda u, v: (.1 + u * 5.2, -20 + .35 * math.sin(u * 5), 51.6 - v * 3.0 * (1 - .5 * u) - u * .4), 7, 3, .08, "cape",
            sway=lambda co: max(0, min(1, co.x / 5.2)))
    round_tower(-12.5, -16.5, 3.6, 24, 11)
    round_tower(12.5, -16.5, 3.6, 29, 12)
    round_tower(-24, -12, 3.0, 13, 9)
    round_tower(25, -12, 3.2, 17, 10)
    round_tower(-37, -15, 3.8, 20, 11)
    round_tower(39, -17, 3.6, 12, 0)
    # halls between the towers, with pitched roofs
    for x, w, h in ((-18.5, 11, 9), (18.8, 11, 11), (-31, 12, 7), (32, 13, 6)):
        m.box((x, -17, h / 2 - 10), (w, 6, h + 20), "stone", .2)
        t.plate([(-4.0, 0), (0, 4.6), (4.0, 0)][::-1], w + .6, "roof", T(x, -17, h) @ R(0, 0, 90), .12)
        for k in (-1, 0, 1):
            window(t, x + k * w * .29, -13.95, h - 3, .5)
    return stone(m), trim(t)


if __name__ == "__main__":
    reset()
    objs = []
    for fn in (wall, gatehouse, turret, castle):
        objs += fn()
    objs.append(banner())
    for o in objs:
        print("KS", o.name, "tris", sum(len(p.vertices) - 2 for p in o.data.polygons))
    export("castle.glb", objs)

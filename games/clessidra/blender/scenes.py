"""CLESSIDRA: full-screen backdrops (title, world map, camp, battle arenas).

    blender -b --factory-startup --python games/clessidra/blender/scenes.py -- [names...]

Rendered at 2x and shrunk by the converter. The GBA keeps at most 512 unique 8bpp tiles
per backdrop, so the frames are 240x136 (title, map) or 240x112 (battles, camp).
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from common import ART, ball, box, lin, ortho_cam, persp_cam, render, reset, sun, toon, torus, tube  # noqa: E402

R = math.radians


def sky(top, bottom, strength=1.0):
    w = bpy.context.scene.world
    nt = w.node_tree
    bg = nt.nodes["Background"]
    tc = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    els = ramp.color_ramp.elements
    els[0].position = 0.0
    els[0].color = lin(bottom)
    els[1].position = 0.06
    mid = lin("".join(f"{(int(bottom[i:i+2],16)*2+int(top[i:i+2],16))//3:02x}" for i in (0, 2, 4)))
    els[1].color = tuple(mid)
    e = els.new(0.16)
    e.color = lin(top)
    nt.links.new(tc.outputs["Window"] if False else tc.outputs["Generated"], sep.inputs[0])
    # use the view direction's z for a horizon gradient
    geo = nt.nodes.new("ShaderNodeNewGeometry") if False else None
    lp = nt.nodes.new("ShaderNodeLightPath")
    nt.links.new(sep.outputs["Z"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = strength
    bpy.context.scene.render.film_transparent = False
    return lp


def sand_plane(size=80, color_a="d8b47a", color_b="c49e64", z=0.0, scale=1.2, ripples=True):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    o = bpy.context.object
    m = bpy.data.materials.new("sand")
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    tex = nt.nodes.new("ShaderNodeTexWave" if ripples else "ShaderNodeTexNoise")
    tex.inputs["Scale"].default_value = scale
    if ripples:
        tex.inputs["Distortion"].default_value = 4.0
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Object"], tex.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].color = lin(color_a)
    ramp.color_ramp.elements[1].position = 0.6
    ramp.color_ramp.elements[1].color = lin(color_b)
    nt.links.new(tex.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], emit.inputs["Color"])
    nt.links.new(emit.outputs[0], out.inputs[0])
    o.data.materials.append(m)
    return o


def hourglass(loc, s, glow=0.6):
    x, y, z = loc
    frame = toon("5a3a22")
    glass = toon("bff4ff", 0.35)
    sandc = toon("ffcf6a", glow)
    box((x, y, z), (1.4 * s, 1.4 * s, 0.15 * s), frame)
    box((x, y, z + 4.2 * s), (1.4 * s, 1.4 * s, 0.15 * s), frame)
    for dx in (-1.2, 1.2):
        for dy in (-1.2, 1.2):
            tube((x + dx * s, y + dy * s, z), (x + dx * s, y + dy * s, z + 4.2 * s), 0.1 * s, 0.1 * s, frame)
    tube((x, y, z + 4.1 * s), (x, y, z + 2.1 * s), 1.05 * s, 0.08 * s, glass, verts=20)
    tube((x, y, z + 2.1 * s), (x, y, z + 0.1 * s), 0.08 * s, 1.05 * s, glass, verts=20)
    tube((x, y, z + 0.12 * s), (x, y, z + 0.9 * s), 0.95 * s, 0.25 * s, sandc, verts=20)
    tube((x, y, z + 3.3 * s), (x, y, z + 2.2 * s), 0.6 * s, 0.05 * s, sandc, verts=20)
    tube((x, y, z + 2.2 * s), (x, y, z + 0.8 * s), 0.03 * s, 0.03 * s, toon("ffefa0", 1.0))


def mountain(loc, r, h, col="8a6a4a"):
    x, y, z = loc
    tube((x, y, z), (x, y, z + h), r, r * 0.12, toon(col), verts=9)


def dune(x, y, sx, sy, sz, col="d8b47a"):
    ball((x, y, 0), (sx, sy, sz), toon(col), seg=20)


def title():
    reset()
    sky("2a1a4a", "f08a4a", 1.0)
    sun(rot=(R(80), 0, R(160)), energy=2.5)
    sand_plane(200, "c89a5a", "b0844a", 0, 0.25)
    mountain((0, 60, -1), 22, 24, "6a4a3a")
    mountain((-28, 70, -1), 16, 14, "5a3e30")
    mountain((30, 75, -1), 18, 12, "5a3e30")
    hourglass((0, 60, 22.5), 3.6, 1.0)
    rnd = random.Random(2)
    for i in range(90):
        ball((rnd.uniform(-90, 90), 120, rnd.uniform(30, 80)), 0.35, toon("fff4d0", 1.0), seg=6)
    for i in range(9):
        dune(-30 + i * 8, 20 + (i % 3) * 6, 6, 3, 1.2, "c89a5a")
    persp_cam((0, -20, 6), (0, 40, 14), lens=32)
    render(os.path.join(ART, "scenes", "title.png"), 480, 272)


def worldmap():
    reset()
    sky("3a5a8a", "e8c088", 1.0)
    sun(rot=(R(40), R(15), R(-30)), energy=3.0)
    sand_plane(260, "d8b47a", "c8a46a", 0, 0.3)
    rnd = random.Random(7)
    # Vetraria: the glass island, bottom left
    ball((-22, -8, -0.8), (11, 7, 2.4), toon("8a9a8a"))
    for i in range(22):
        x, y = -22 + rnd.uniform(-7, 7), -8 + rnd.uniform(-4, 4)
        box((x, y, 2.0), (1.0, 1.0, rnd.uniform(0.8, 2.6)), toon(rnd.choice(["c8e8f0", "9fd8e8", "e8d8c8"]), 0.2))
    tube((-22, -8, 2), (-22, -8, 9), 1.2, 0.3, toon("c8f0ff", 0.4), verts=8)
    # the shard beach: glitter
    for i in range(60):
        x, y = rnd.uniform(-10, 2), rnd.uniform(-2, 6)
        tube((x, y, 0), (x, y, 1.0), 0.45, 0, toon("9ff0ff", 0.6), verts=4, smooth=False)
    # the reed marsh, right
    ball((18, 8, -0.3), (12, 7, 0.8), toon("6a7a3a"))
    for i in range(160):
        x, y = 18 + rnd.uniform(-10, 10), 8 + rnd.uniform(-5.5, 5.5)
        tube((x, y, 0), (x, y, rnd.uniform(1.0, 2.6)), 0.25, 0.08, toon(rnd.choice(["5a7a30", "7a9a44"])), verts=4)
    # the wreck of the eighteenth caravan, left
    box((-24, 20, 0.8), (6, 2, 1.4), toon("5a3a20"), rot=(R(14), 0, R(30)))
    tube((-23, 20, 0.8), (-21, 21, 9), 0.3, 0.2, toon("4a3018"))
    box((-21.5, 20.8, 7), (0.1, 3.2, 2.2), toon("d8c8a8"), rot=(0, R(8), 0))
    # the bell gap: two cliffs with a fallen tower
    mountain((-6, 30, -1), 9, 12, "8a7a6a")
    mountain((14, 31, -1), 10, 14, "7a6a5a")
    tube((1, 28, 0.8), (7, 33, 2.5), 2.0, 1.7, toon("b0a898"), verts=8)
    tube((5, 30, 0.5), (5, 30, 4.0), 1.6, 0.9, toon("c08a32", 0.1))
    # the dunes of the diaries, right: tall dunes, the observatory and the statues of the Twelfth
    for i, (x, y, sx) in enumerate(((30, 16, 6), (38, 22, 7), (44, 14, 5), (33, 27, 5))):
        dune(x, y, sx, sx * 0.6, 2.2 + i % 2, "e0bc80")
    tube((36, 20, 0), (36, 20, 7.5), 1.4, 1.0, toon("9a8a7a"), verts=8)
    ball((36, 20, 7.6), (1.5, 1.5, 1.1), toon("b07a2a", 0.1))
    for i in range(7):
        x, y = 29 + i * 1.6, 11 + (i % 2) * 1.2
        tube((x, y, 0.5), (x, y, 2.1), 0.35, 0.25, toon("bff4ff", 0.4), verts=6)
    # the white salt flats, upper right, with the Council station
    box((44, 41, 0.05), (11, 7, 0.1), toon("f0ece0", 0.15), rot=(0, 0, R(-8)))
    for i in range(9):
        box((37 + (i % 3) * 5.5, 37 + (i // 3) * 3.6, 0.1), (2.0, 1.2, 0.08), toon("9ac8d0", 0.2), rot=(0, 0, R(-8)))
    box((50, 45, 1.6), (2.6, 2.0, 1.6), toon("d8d0c0"))
    box((50, 45, 3.5), (2.8, 2.2, 0.3), toon("7a5a3a"))
    # the Maw: a sinking whirl ringed with glass teeth, upper left
    ball((-27, 42, -0.6), (9, 7, 0.9), toon("a8844a"))
    ball((-27, 42, -0.2), (6.5, 5, 0.6), toon("7a5a30"))
    ball((-27, 42, 0.0), (3.5, 2.8, 0.5), toon("2a1a10", 1.0))
    for i in range(18):
        a = i / 18 * math.tau
        x, y = -27 + math.cos(a) * 4.6, 42 + math.sin(a) * 3.6
        tube((x, y, 0), (x * 0.98 - 27 * 0.02, y, 1.6), 0.4, 0, toon("d8f8ff", 0.5), verts=4, smooth=False)
    for i in range(3):
        tube((-36 + i * 2, 49, 0), (-35 + i * 2, 50, 3 + i), 0.12, 0.08, toon("4a3018"))
    # the far mountain and the hourglass
    mountain((2, 52, -2), 16, 16, "6a4a3a")
    hourglass((2, 52, 13.6), 2.6, 0.9)
    ortho_cam(target=(-1, 21, 12), dist=200, elev=58, azim=0, scale=124)
    render(os.path.join(ART, "scenes", "worldmap.png"), 480, 272)


def arena(name, ground_a, ground_b, sky_top, sky_bottom, props):
    reset()
    sky(sky_top, sky_bottom, 1.0)
    sun(rot=(R(55), R(10), R(-40)), energy=3.0)
    sand_plane(120, ground_a, ground_b, 0, 0.6)
    props()
    persp_cam((0, -16, 3.6), (0, 4, 1.4), lens=26)
    render(os.path.join(ART, "scenes", f"arena_{name}.png"), 480, 224)


def beach_props():
    rnd = random.Random(3)
    for i in range(60):
        x, y = rnd.uniform(-20, 20), rnd.uniform(-4, 30)
        h = rnd.uniform(0.2, 1.6)
        tube((x, y, 0), (x + rnd.uniform(-0.3, 0.3), y, h), rnd.uniform(0.15, 0.5), 0, toon("8fe6f0", 0.5), verts=4,
             smooth=False)
    box((-14, 22, 1.2), (5, 1.4, 1.5), toon("5a3a20"), rot=(R(12), R(5), R(20)))
    tube((-12, 22, 1.0), (-10, 23, 9), 0.3, 0.2, toon("4a3018"))
    box((-10.5, 22.8, 7), (0.08, 2.2, 1.6), toon("d8c8a8"), rot=(0, R(8), 0))
    mountain((10, 50, -1), 14, 9, "8a6a4a")
    hourglass((10, 50, 7.8), 0.8, 0.9)


def reeds_props():
    rnd = random.Random(5)
    for i in range(260):
        x, y = rnd.uniform(-24, 24), rnd.uniform(2, 34)
        if abs(x) < 6 and y < 9:
            continue
        h = rnd.uniform(1.5, 4.5)
        tube((x, y, 0), (x + rnd.uniform(-0.4, 0.4), y, h), 0.1, 0.04,
             toon(rnd.choice(["5a7a30", "6a8a3a", "4a6a2a"])), verts=4)
        ball((x, y, h), (0.12, 0.12, 0.3), toon("a8743a"))
    for i in range(6):
        ball((rnd.uniform(-8, 8), rnd.uniform(1, 6), -0.05), (1.6, 0.9, 0.1), toon("4a7a8a", 0.2))


def belfry_props():
    stone = toon("9a9288")
    for x in (-9, 9):
        tube((x, 10, 0), (x, 10, 9), 1.3, 1.1, stone, verts=8)
    box((0, 14, 0.3), (12, 1.2, 0.3), toon("7a7268"))
    tube((-6, 16, 0.5), (6, 18, 3.5), 2.0, 1.6, toon("aaa298"), verts=8)
    tube((0, 22, 0), (0, 22, 14), 3.0, 2.2, stone, verts=8)
    box((0, 19.5, 10), (1.6, 0.4, 2.2), toon("1a1420", 1.0))
    rnd = random.Random(11)
    for i in range(30):
        box((rnd.uniform(-14, 14), rnd.uniform(0, 12), 0.2), (rnd.uniform(0.2, 0.7),) * 3,
            toon(rnd.choice(["8a8278", "9a9288"])), rot=(0, 0, rnd.uniform(0, 3)))
    tube((5, 6, 0), (5.5, 6.5, 1.4), 1.6, 1.0, toon("b07a2a", 0.1), verts=12)


def dunes_props():
    rnd = random.Random(13)
    for i in range(10):
        dune(rnd.uniform(-26, 26), rnd.uniform(12, 40), rnd.uniform(5, 10), rnd.uniform(3, 5), rnd.uniform(1.5, 3.5),
             rnd.choice(["e0bc80", "d4ae72"]))
    tube((-9, 18, 0), (-9, 18, 8), 1.6, 1.2, toon("9a8a7a"), verts=8)
    ball((-9, 18, 8.1), (1.7, 1.7, 1.3), toon("b07a2a", 0.1))
    tube((-9, 16.4, 8.6), (-6, 14, 10.5), 0.25, 0.18, toon("5a3a1a"))
    for i in range(5):
        x = 3 + i * 2.2
        tube((x, 10 + (i % 2), 0), (x, 10 + (i % 2), 1.6), 0.35, 0.3, toon("bff4ff", 0.4), verts=6)
        ball((x, 10 + (i % 2), 1.9), 0.3, toon("bff4ff", 0.4))
    for i in range(30):
        box((rnd.uniform(-18, 18), rnd.uniform(2, 14), 0.05), (0.4, 0.3, 0.02), toon("f4ead0"),
            rot=(0, 0, rnd.uniform(0, 3)))


def salt_props():
    rnd = random.Random(17)
    for i in range(16):
        box((rnd.uniform(-22, 22), rnd.uniform(4, 34), 0.03), (rnd.uniform(1.5, 3.5), rnd.uniform(0.8, 1.6), 0.03),
            toon("9ac8d0", 0.25), rot=(0, 0, rnd.uniform(-0.2, 0.2)))
    for i in range(24):
        x, y = rnd.uniform(-20, 20), rnd.uniform(3, 30)
        tube((x, y, 0), (x, y, rnd.uniform(0.4, 1.4)), rnd.uniform(0.3, 0.6), 0, toon("ffffff", 0.2), verts=5)
    box((7, 24, 2.5), (5, 3, 2.5), toon("d8d0c0"))
    box((7, 24, 5.3), (5.4, 3.4, 0.4), toon("7a5a3a"))
    box((7, 20.9, 1.6), (1.1, 0.1, 1.6), toon("b07a2a", 0.15))
    tube((7, 24, 5.6), (7, 24, 8.4), 0.1, 0.1, toon("5a3a1a"))
    ball((7, 24, 8.6), 0.4, toon("b07a2a", 0.2))


def maw_props():
    rnd = random.Random(19)
    ball((0, 26, -2.5), (16, 12, 3.2), toon("7a5a30"))
    ball((0, 24, -1.0), (8, 6, 1.6), toon("2a1a10", 1.0))
    for i in range(26):
        a = i / 26 * math.pi
        x, y = math.cos(a) * 11, 26 + math.sin(a) * 9
        tube((x, y, 0), (x * 0.95, y - 0.5, rnd.uniform(2.0, 4.0)), 0.7, 0, toon("d8f8ff", 0.5), verts=4, smooth=False)
    box((-12, 14, 0.8), (4, 1.4, 1.2), toon("5a3a20"), rot=(R(20), R(-10), R(40)))
    tube((-11, 15, 0.5), (-14, 17, 6), 0.25, 0.18, toon("4a3018"))
    for i in range(40):
        ball((rnd.uniform(-20, 20), rnd.uniform(2, 20), 0), rnd.uniform(0.2, 0.6), toon("a8844a"))


def slope_props():
    rnd = random.Random(23)
    mountain((0, 40, -1), 30, 26, "6a4a3a")
    hourglass((0, 40, 24.5), 2.2, 1.0)
    for i in range(30):
        box((rnd.uniform(-20, 20), rnd.uniform(4, 24), rnd.uniform(0, 1)), (rnd.uniform(0.4, 1.6),) * 3,
            toon(rnd.choice(["7a5a42", "8a6a4a", "6a4a3a"])), rot=(rnd.uniform(0, 1), 0, rnd.uniform(0, 3)))
    for i in range(10):
        x = rnd.uniform(-14, 14)
        tube((x, 30, 18), (x + rnd.uniform(-1, 1), 12, 0), 0.4, 0.8, toon("e8c060", 0.5), verts=6)
    for i in range(40):
        ball((rnd.uniform(-30, 30), 60, rnd.uniform(10, 40)), 0.25, toon("fff4d0", 1.0), seg=6)


def archive_props():
    rnd = random.Random(29)
    for side in (-1, 1):
        for row in range(4):
            y = 6 + row * 6
            box((side * 9, y, 3.5), (1.2, 2.6, 3.5), toon("5a3a22"))
            for sh in range(4):
                box((side * 8.3, y, 0.9 + sh * 1.8), (0.9, 2.6, 0.06), toon("7a5a32"))
                for j in range(4):
                    ball((side * 8.2, y - 1.8 + j * 1.2, 1.35 + sh * 1.8), (0.32, 0.32, 0.42),
                         toon(rnd.choice(["bff4ff", "9fd8e8", "ffe9a8"]), rnd.choice([0.3, 0.6, 1.0])))
    hourglass((0, 34, 0), 3.4, 1.0)
    for i in range(8):
        a = i / 8 * math.tau
        torus((math.cos(a) * 6, 30 + math.sin(a) * 2, 8 + math.sin(a) * 4), 1.4, 0.2, toon("b07a2a", 0.15),
              rot=(R(90), 0, a))
    for i in range(60):
        ball((rnd.uniform(-14, 14), rnd.uniform(4, 30), rnd.uniform(4, 14)), 0.08, toon("ffe9a8", 1.0), seg=6)


def camp():
    reset()
    sky("0a0a2a", "3a2a5a", 1.0)
    sun(rot=(R(60), 0, R(30)), energy=0.8)
    sand_plane(120, "5a4a5a", "4a3e4e", 0, 0.6)
    # fire
    for i in range(6):
        a = i / 6 * math.tau
        tube((math.cos(a) * 0.9, 4 + math.sin(a) * 0.9, 0.1), (math.cos(a) * 0.2, 4 + math.sin(a) * 0.2, 0.9), 0.12,
             0.1, toon("4a2a1a"))
    tube((0, 4, 0.1), (0, 4, 1.8), 0.6, 0.0, toon("ff8a2a", 1.0), verts=7)
    tube((0, 4, 0.1), (0, 4, 1.2), 0.4, 0.0, toon("ffe07a", 1.0), verts=7)
    ball((0, 4, 0.4), (2.4, 2.4, 0.05), toon("ffb04a", 0.6))
    # tent and the caravan cart
    tube((-6, 9, 0), (-6, 9, 3.2), 2.6, 0.05, toon("8a6a4a"), verts=4)
    box((6, 10, 1.1), (2.2, 1.2, 0.8), toon("5a3a20"))
    torus((4.2, 9.2, 0.9), 0.9, 0.12, toon("4a3018"), rot=(R(90), 0, 0))
    hourglass((-1, 60, 12), 1.4, 1.0)
    mountain((-1, 62, -1), 14, 13, "2a1e3a")
    rnd = random.Random(1)
    for i in range(70):
        ball((rnd.uniform(-60, 60), 80, rnd.uniform(14, 40)), 0.15, toon("ffffff", 1.0), seg=6)
    persp_cam((0, -10, 3.4), (0, 6, 1.6), lens=28)
    render(os.path.join(ART, "scenes", "camp.png"), 480, 224)


ALL = {
    "title": title,
    "worldmap": worldmap,
    "camp": camp,
    "beach": lambda: arena("beach", "dcb87a", "cca86a", "6a9ac8", "f0d8a8", beach_props),
    "reeds": lambda: arena("reeds", "7a8a4a", "6a7a3e", "8ab0a8", "e8e0b0", reeds_props),
    "belfry": lambda: arena("belfry", "8a8278", "7a7268", "4a3a6a", "d88a5a", belfry_props),
    "dunes": lambda: arena("dunes", "e0bc80", "d4ae72", "4a8ac8", "f8e0b0", dunes_props),
    "salt": lambda: arena("salt", "f4f0e6", "e6e0d2", "7ab0d8", "f0f4f4", salt_props),
    "maw": lambda: arena("maw", "a8844a", "967440", "2a1a3a", "b8603a", maw_props),
    "slope": lambda: arena("slope", "7a5a42", "6a4c38", "1a1030", "8a4a6a", slope_props),
    "archive": lambda: arena("archive", "3a2a22", "32241e", "0a0814", "2a1a2a", archive_props),
}

for n in (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []) or list(ALL):
    ALL[n]()

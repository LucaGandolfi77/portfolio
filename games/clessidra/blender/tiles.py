"""CLESSIDRA: 16x16 field metatiles and small field props, rendered top-down.

    blender -b --factory-startup --python games/clessidra/blender/tiles.py

Outputs (4x):
    art/tiles/<name>.png    64x64  -> 16x16 metatile
    art/props/<name>.png    64x64 or 64x128 -> 16x16 / 16x32 sprite
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from common import ART, argv, ball, box, clear_objects, lin, ortho_cam, render, reset, sun, toon, torus, tube  # noqa: E402

R = math.radians


def ground(color_a, color_b, scale=18.0, detail=4.0, name="g", bump=0.0, ripples=False):
    """A 1x1 plane with a two-colour noise (or ripple) material, cel-banded."""
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0, 0))
    o = bpy.context.object
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    emit = nt.nodes.new("ShaderNodeEmission")
    tc = nt.nodes.new("ShaderNodeTexCoord")
    if ripples:
        tex = nt.nodes.new("ShaderNodeTexWave")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Distortion"].default_value = 3.0
        tex.inputs["Detail"].default_value = detail
    else:
        tex = nt.nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = scale
        tex.inputs["Detail"].default_value = detail
    nt.links.new(tc.outputs["Object"], tex.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    els = ramp.color_ramp.elements
    els[0].position = 0.0
    els[0].color = lin(color_a)
    els[1].position = 0.55
    els[1].color = lin(color_b)
    nt.links.new(tex.outputs[0] if ripples else tex.outputs["Fac"], ramp.inputs[0])
    # light from the sun on top, so objects on the tile cast shade
    diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
    s2r = nt.nodes.new("ShaderNodeShaderToRGB")
    band = nt.nodes.new("ShaderNodeValToRGB")
    band.color_ramp.interpolation = "CONSTANT"
    band.color_ramp.elements[0].color = (0.62, 0.62, 0.66, 1)
    band.color_ramp.elements[1].position = 0.1
    band.color_ramp.elements[1].color = (1, 1, 1, 1)
    mix = nt.nodes.new("ShaderNodeMixRGB")
    mix.blend_type = "MULTIPLY"
    mix.inputs[0].default_value = 1.0
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs[0], band.inputs[0])
    nt.links.new(ramp.outputs[0], mix.inputs[1])
    nt.links.new(band.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], emit.inputs["Color"])
    nt.links.new(emit.outputs[0], out.inputs[0])
    o.data.materials.append(m)
    return o


def scatter(n, fn, seed, margin=0.08):
    rnd = random.Random(seed)
    for i in range(n):
        x = rnd.uniform(-0.5 + margin, 0.5 - margin)
        y = rnd.uniform(-0.5 + margin, 0.5 - margin)
        fn(x, y, rnd)


def shard(x, y, rnd, s=1.0, col="8fe6f0"):
    h = rnd.uniform(0.05, 0.14) * s
    tube((x, y, 0), (x + rnd.uniform(-0.04, 0.04), y + rnd.uniform(-0.04, 0.04), h),
         rnd.uniform(0.025, 0.05) * s, 0, toon(col, 0.5), verts=4, smooth=False)


def pebble(x, y, rnd, col="8a7a6a"):
    ball((x, y, 0), (rnd.uniform(0.03, 0.06),) * 2 + (0.03,), toon(col))


def reed(x, y, rnd):
    h = rnd.uniform(0.5, 0.9)
    tube((x, y, 0), (x + rnd.uniform(-0.08, 0.08), y + rnd.uniform(-0.08, 0.08), h), 0.035, 0.015,
         toon(rnd.choice(["6a8a3a", "7a9a44", "5a7a30"])), verts=5)
    ball((x, y, h), (0.04, 0.04, 0.08), toon("a8743a"))


TILES = {}


def tile(fn):
    TILES[fn.__name__] = fn
    return fn


@tile
def sand():
    ground("e2c38a", "d4b276", 9, 2)


@tile
def sand2():
    ground("e2c38a", "cfae72", 22, 1, ripples=True)


@tile
def shards():
    ground("e2c38a", "d4b276", 9, 2)
    scatter(7, shard, 3)


@tile
def stillsea():
    ground("b8925a", "a07c48", 16, 2, ripples=True)


@tile
def stillsea2():
    ground("b8925a", "a8844e", 12, 3, ripples=True)
    scatter(3, lambda x, y, r: pebble(x, y, r, "7a6040"), 9)


@tile
def rock():
    ground("d4b276", "c4a066", 9, 2)
    ball((0.02, 0.03, 0.0), (0.42, 0.38, 0.32), toon("8a7a6e"))
    ball((-0.18, -0.12, 0.12), (0.2, 0.18, 0.2), toon("a8988a"))
    ball((0.2, 0.18, 0.1), (0.16, 0.15, 0.14), toon("7a6a5e"))


@tile
def plank():
    ground("8a6038", "7a5230", 30, 1, ripples=True)
    for i in range(4):
        box((0, -0.375 + i * 0.25, 0.01), (0.5, 0.005, 0.005), toon("4a3018"))


@tile
def hull():
    ground("4a3018", "3a2410", 10, 2)
    for i in range(3):
        box((0, -0.33 + i * 0.33, 0.05), (0.5, 0.12, 0.05), toon("6a4424"), bevel=0.02)
    for x in (-0.3, 0.3):
        ball((x, 0, 0.12), 0.03, toon("c0a060", 0.2))


@tile
def crystal():
    ground("e2c38a", "d4b276", 9, 2)
    rnd = random.Random(5)
    for i in range(6):
        a = i / 6 * math.tau
        x, y = math.cos(a) * 0.15, math.sin(a) * 0.15
        tube((x, y, 0), (x * 2.2, y * 2.2, 0.5 + rnd.random() * 0.3), 0.12, 0, toon("8fe6f0", 0.45), verts=5,
             smooth=False)
    tube((0, 0, 0), (0, 0, 0.8), 0.15, 0, toon("c8f8ff", 0.7), verts=5, smooth=False)


@tile
def grass():
    ground("7a8a4a", "6a7a3e", 14, 3)
    scatter(6, lambda x, y, r: tube((x, y, 0), (x + 0.03, y, 0.12), 0.02, 0, toon("8aa050"), verts=3), 11)


@tile
def reeds():
    ground("5a6a34", "4a5a2a", 14, 3)
    scatter(16, reed, 13, 0.04)


@tile
def mud():
    ground("6a5236", "5a4430", 12, 3)
    scatter(2, lambda x, y, r: ball((x, y, -0.02), (0.08, 0.06, 0.03), toon("4a5a5a", 0.2)), 17)


@tile
def water():
    ground("4a7a8a", "3a6a7a", 14, 2, ripples=True)
    scatter(2, lambda x, y, r: ball((x, y, 0), (0.06, 0.02, 0.01), toon("a8e0e8", 0.5)), 19)


@tile
def cobble():
    ground("9a8a7a", "8a7a6c", 8, 1)
    for i in range(4):
        for j in range(4):
            off = 0.06 if j % 2 else 0
            ball((-0.375 + i * 0.25 + off, -0.375 + j * 0.25, 0.0), (0.1, 0.1, 0.03), toon("b0a090"))


@tile
def roof():
    ground("8a3a2a", "7a3224", 8, 1)
    for j in range(5):
        box((0, -0.4 + j * 0.2, 0.02 + j * 0.0), (0.5, 0.07, 0.02), toon("a8483a"))


@tile
def wall():
    ground("c8b8a0", "b8a890", 6, 1)
    for j in range(4):
        for i in range(3):
            off = 0.165 if j % 2 else 0
            box((-0.33 + i * 0.33 + off, -0.375 + j * 0.25, 0.02), (0.15, 0.11, 0.02), toon("d8ccb4"))


@tile
def floor():
    ground("8a8278", "7a7268", 7, 2)
    for i in range(2):
        box((0, -0.25 + i * 0.5, 0.005), (0.5, 0.004, 0.004), toon("5a544c"))
        box((-0.25 + i * 0.5, 0, 0.005), (0.004, 0.5, 0.004), toon("5a544c"))


@tile
def rubble():
    ground("8a8278", "7a7268", 7, 2)
    rnd = random.Random(23)
    for i in range(6):
        box((rnd.uniform(-0.3, 0.3), rnd.uniform(-0.3, 0.3), 0.08), (rnd.uniform(0.08, 0.16),) * 2 + (0.08,),
            toon(rnd.choice(["9a9288", "7a7268", "aaa298"])), rot=(0, 0, rnd.uniform(0, 3)), bevel=0.02)


@tile
def ruin():
    ground("5a544c", "4a443c", 7, 2)
    for j in range(3):
        for i in range(2):
            off = 0.25 if j % 2 else 0
            box((-0.25 + i * 0.5 + off - 0.12, -0.33 + j * 0.33, 0.1), (0.22, 0.14, 0.1), toon("8a8478"), bevel=0.02)


@tile
def bellshard():
    ground("8a8278", "7a7268", 7, 2)
    tube((0, 0, 0.0), (0.1, 0.05, 0.35), 0.4, 0.25, toon("b07a2a", 0.1), verts=10)
    box((0.05, -0.2, 0.3), (0.04, 0.2, 0.02), toon("2a1408", 1.0), rot=(0, 0, R(30)))


@tile
def path():
    ground("c8a070", "b89060", 10, 2)
    scatter(3, pebble, 29)


@tile
def flowers():
    ground("7a8a4a", "6a7a3e", 14, 3)
    scatter(5, lambda x, y, r: shard(x, y, r, 0.8, r.choice(["ffb0d0", "b0f0ff", "fff0a0"])), 31)


@tile
def void():
    ground("1a1420", "1a1420", 4, 1)


# ---------------------------------------------------------------- Acts II and III

@tile
def salt():
    ground("eeeae0", "dcd8cc", 7, 2)
    for i in range(3):
        a = i * 2.1
        box((math.cos(a) * 0.18, math.sin(a) * 0.18, 0.005), (0.3, 0.006, 0.004), toon("b8b4a8"), rot=(0, 0, a + 0.6))
    scatter(3, lambda x, y, r: tube((x, y, 0), (x, y, 0.05), 0.03, 0, toon("ffffff", 0.5), verts=4,
                                    smooth=False), 41)


@tile
def brine():
    ground("8ab8c0", "7aa8b4", 12, 2, ripples=True)
    scatter(3, lambda x, y, r: ball((x, y, 0), (0.07, 0.03, 0.01), toon("e8fbff", 0.6)), 43)


@tile
def dune():
    ground("d8b27a", "c49e66", 26, 1, ripples=True)
    scatter(2, lambda x, y, r: pebble(x, y, r, "a88a5a"), 45)


@tile
def obsfloor():
    ground("6a5a7a", "5a4c6a", 6, 1)
    for i in range(4):
        a = i / 4 * math.tau
        box((math.cos(a) * 0.22, math.sin(a) * 0.22, 0.004), (0.12, 0.012, 0.004), toon("d8c070", 0.3),
            rot=(0, 0, a))
    ball((0, 0, 0), (0.1, 0.1, 0.01), toon("d8c070", 0.4))


@tile
def glasswall():
    ground("7ab8c8", "6aa8b8", 6, 1)
    for j in range(3):
        for i in range(2):
            off = 0.25 if j % 2 else 0
            box((-0.25 + i * 0.5 + off - 0.12, -0.33 + j * 0.33, 0.12), (0.22, 0.14, 0.12), toon("a8f0ff", 0.4),
                bevel=0.03)


@tile
def gear():
    ground("4a3a30", "3e3028", 8, 1)
    torus((0, 0, 0.02), 0.3, 0.06, toon("b07a2a", 0.15))
    for i in range(8):
        a = i / 8 * math.tau
        box((math.cos(a) * 0.38, math.sin(a) * 0.38, 0.02), (0.05, 0.04, 0.02), toon("b07a2a", 0.15),
            rot=(0, 0, a))
    ball((0, 0, 0.02), (0.08, 0.08, 0.03), toon("ffd070", 0.5))


@tile
def shelf():
    ground("3a2a20", "32241a", 8, 1)
    for j in range(2):
        box((0, -0.22 + j * 0.44, 0.05), (0.5, 0.12, 0.05), toon("6b4428"))
        for i in range(4):
            col = ["9ff0ff", "ffd070", "c8b0ff", "a8f0c8"][(i + j) % 4]
            ball((-0.36 + i * 0.24, -0.22 + j * 0.44, 0.18), (0.08, 0.08, 0.1), toon(col, 0.6))


@tile
def sandfall():
    ground("c8a060", "e8c888", 30, 2, ripples=True)
    scatter(4, lambda x, y, r: ball((x, y, 0), (0.02, 0.12, 0.01), toon("fff0c0", 0.5)), 47)


@tile
def maw():
    ground("3a2a1a", "2a1e12", 10, 3, ripples=True)
    scatter(5, lambda x, y, r: shard(x, y, r, 1.2, "d8f8ff"), 49)


@tile
def scree():
    ground("8a7a6e", "7a6a5e", 10, 3)
    scatter(5, lambda x, y, r: pebble(x, y, r, "5a4e44"), 51)


PROPS = {}


def prop(size):
    def deco(fn):
        PROPS[fn.__name__] = (fn, size)
        return fn
    return deco


@prop((64, 64))
def chest():
    box((0, 0, 0.18), (0.32, 0.22, 0.18), toon("8a5a2a"), bevel=0.02)
    box((0, 0, 0.38), (0.33, 0.23, 0.06), toon("a8743a"), bevel=0.02)
    box((0, -0.235, 0.3), (0.06, 0.02, 0.07), toon("ffd070", 0.6))
    for x in (-0.22, 0.22):
        box((x, 0, 0.25), (0.03, 0.235, 0.21), toon("5a5a6a"))


@prop((64, 64))
def chest_open():
    box((0, 0, 0.18), (0.32, 0.22, 0.18), toon("8a5a2a"), bevel=0.02)
    box((0, 0.24, 0.5), (0.33, 0.05, 0.2), toon("a8743a"), bevel=0.02)
    box((0, 0, 0.34), (0.28, 0.18, 0.02), toon("2a1a10", 1.0))


@prop((64, 128))
def lantern():
    tube((0, 0, 0), (0, 0, 1.3), 0.05, 0.04, toon("4a3a2a"))
    box((0, 0, 0.02), (0.16, 0.16, 0.04), toon("4a3a2a"))
    tube((0, 0, 1.25), (0, -0.18, 1.35), 0.03, 0.03, toon("4a3a2a"))
    ball((0, -0.25, 1.15), (0.14, 0.14, 0.2), toon("ffd070", 1.0))
    tube((0, -0.25, 1.38), (0, -0.25, 1.32), 0.1, 0.16, toon("4a3a2a"))
    ball((0, -0.25, 1.15), (0.22, 0.22, 0.28), toon("ffb040", 0.5))


@prop((64, 128))
def bellpost():
    tube((0, 0, 0), (0, 0, 1.4), 0.06, 0.05, toon("6b4428"))
    tube((-0.3, 0, 1.4), (0.3, 0, 1.4), 0.05, 0.05, toon("6b4428"))
    tube((0, 0, 1.35), (0, 0, 0.95), 0.1, 0.25, toon("c08a32", 0.1), verts=16)


@prop((64, 64))
def flask():
    ball((0, 0, 0.2), (0.18, 0.18, 0.2), toon("9ff0ff", 0.5))
    ball((0, 0, 0.18), (0.13, 0.13, 0.13), toon("ff6a8a", 0.7))
    tube((0, 0, 0.35), (0, 0, 0.5), 0.06, 0.05, toon("9ff0ff", 0.5))
    tube((0, 0, 0.5), (0, 0, 0.56), 0.065, 0.065, toon("8a5a2a"))


@prop((64, 128))
def door():
    """The sealed door of the Council station: salt blocks with a bronze bell-lock."""
    box((0, 0, 0.7), (0.42, 0.14, 0.7), toon("e8e4d8"), bevel=0.04)
    box((0, -0.15, 0.6), (0.28, 0.02, 0.55), toon("8a8478"))
    tube((0, -0.2, 1.05), (0, -0.2, 0.8), 0.06, 0.16, toon("c08a32", 0.15), verts=14)
    ball((0, -0.2, 0.75), 0.05, toon("ffd070", 0.6))


@prop((64, 128))
def door_open():
    box((-0.34, 0, 0.7), (0.08, 0.14, 0.7), toon("e8e4d8"), bevel=0.04)
    box((0.34, 0, 0.7), (0.08, 0.14, 0.7), toon("e8e4d8"), bevel=0.04)
    box((0, 0, 1.35), (0.42, 0.14, 0.06), toon("e8e4d8"))
    box((0, 0.05, 0.62), (0.26, 0.02, 0.62), toon("1a1420", 1.0))


@prop((64, 64))
def voicejar():
    ball((0, 0, 0.22), (0.2, 0.2, 0.24), toon("bff4ff", 0.45))
    ball((0, 0, 0.2), (0.11, 0.11, 0.11), toon("ffe9a8", 1.0))
    tube((0, 0, 0.42), (0, 0, 0.52), 0.08, 0.07, toon("bff4ff", 0.45))
    tube((0, 0, 0.52), (0, 0, 0.57), 0.09, 0.09, toon("6b4428"))


def main():
    only = set(argv())
    for name, fn in TILES.items():
        if only and name not in only:
            continue
        reset()
        sun(rot=(R(35), R(-20), R(-30)), energy=3.0)
        fn()
        ortho_cam(target=(0, 0, 0), dist=10, elev=90, azim=0, scale=1.0)
        render(os.path.join(ART, "tiles", f"{name}.png"), 64, 64)
    for name, (fn, size) in PROPS.items():
        if only and name not in only:
            continue
        reset()
        sun()
        fn()
        w, h = size
        if h == 64:
            ortho_cam(target=(0, 0, 0.3), dist=10, elev=35, azim=0, scale=1.0)
        else:
            ortho_cam(target=(0, 0, 0.75), dist=10, elev=28, azim=0, scale=1.9)
        render(os.path.join(ART, "props", f"{name}.png"), w, h)


main()

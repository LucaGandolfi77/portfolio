"""Builds every DUAT model, one .glb per model, into assets/models/{weapons,enemies,npcs,architecture}/.

    blender -b --factory-startup -P blender/build_duat.py -- <assets/models dir> [model ids...]

All shapes are original: built from primitives in the palette of the Duat (alabaster, limestone,
gold leaf, lapis, turquoise faience, sand). Coordinates follow three.js (y up, front +z).
"""
import math
import random
import sys
import os

sys.path.insert(0, os.path.dirname(__file__))
from common import Part, node, reset, export, TAU  # noqa: E402
from mathutils import Matrix  # noqa: E402

MODELS = {}


def model(category):
    def wrap(fn):
        MODELS[fn.__name__] = (category, fn)
        return fn
    return wrap


# ------------------------------------------------------------------ shared figure parts

def jackal_head(p, s, color="jackal", eyes="sun"):
    p.ball((0, 1.84 * s, 0), (0.17 * s, 0.16 * s, 0.18 * s), color)
    p.tube((0, 1.8 * s, 0.08 * s), (0, 1.75 * s, 0.42 * s), 0.085 * s, color, r2=0.03 * s, sides=8)
    p.ball((0, 1.73 * s, 0.4 * s), 0.03 * s, "black")
    for x in (-1, 1):
        p.wedge((x * 0.08 * s, 1.95 * s, -0.02 * s), (x * 0.11 * s, 2.25 * s, -0.04 * s), 0.06 * s, color)
        p.ball((x * 0.07 * s, 1.88 * s, 0.13 * s), 0.024 * s, eyes, kind="glow", seg=6, rings=4)
    # striped nemes-like headcloth
    p.box((0, 1.82 * s, -0.12 * s), (0.36 * s, 0.26 * s, 0.14 * s), "lapis", kind="glaze")
    for x in (-1, 1):
        p.box((x * 0.16 * s, 1.62 * s, 0.02 * s), (0.08 * s, 0.32 * s, 0.1 * s), "lapis", kind="glaze")
        p.box((x * 0.16 * s, 1.62 * s, 0.075 * s), (0.085 * s, 0.05 * s, 0.01 * s), "gold", kind="gold")


def humanoid(name, h, skin, kilt, head_fn, weapon_fn=None, wide=1.0, collar="gold", kilt_kind="cloth", left_fn=None):
    s = h / 2
    root = node(name)
    body = Part("body")
    for x in (-1, 1):
        body.tube((x * 0.14 * s, 0.04 * s, 0.02 * s), (x * 0.13 * s, 0.86 * s, 0), 0.1 * s, skin, r2=0.12 * s, sides=8)
        body.box((x * 0.14 * s, 0.03 * s, 0.07 * s), (0.13 * s, 0.06 * s, 0.26 * s), skin)
        body.cyl((x * 0.14 * s, 0.16 * s, 0), 0.105 * s, 0.05 * s, "gold", kind="gold", sides=8)
    body.lathe([(0.2 * s * wide, 0.72 * s), (0.33 * s * wide, 0.8 * s), (0.31 * s * wide, 1.08 * s), (0.22 * s * wide, 1.1 * s)], kilt, kind=kilt_kind, sides=12)
    body.box((0, 0.85 * s, 0.29 * s * wide), (0.14 * s, 0.32 * s, 0.03 * s), "gold", kind="gold")
    body.lathe([(0.2 * s * wide, 1.05 * s), (0.25 * s * wide, 1.35 * s), (0.27 * s * wide, 1.55 * s), (0.12 * s, 1.68 * s)], skin, sides=12)
    body.lathe([(0.3 * s * wide, 1.53 * s), (0.31 * s * wide, 1.6 * s), (0.13 * s, 1.68 * s)], collar, kind="gold", sides=16)
    body.torus((0, 1.56 * s, 0), 0.27 * s * wide, 0.02 * s, "lapis", kind="glaze", seg=16, sides=4)
    body.torus((0, 1.49 * s, 0), 0.25 * s * wide, 0.018 * s, "faience", kind="glaze", seg=16, sides=4)
    bo = body.build(root)
    head = Part("head", (0, 1.68 * s, 0))
    head_fn(head, s)
    head.build(bo)
    for side, nm in ((-1, "armR"), (1, "armL")):
        sh = (side * 0.33 * s * wide, 1.6 * s, 0)
        arm = Part(nm, sh)
        arm.ball(sh, 0.1 * s, skin)
        arm.tube(sh, (sh[0], sh[1] - 0.38 * s, sh[2] + 0.02 * s), 0.075 * s, skin, r2=0.065 * s, sides=8)
        arm.tube((sh[0], sh[1] - 0.38 * s, sh[2] + 0.02 * s), (sh[0], sh[1] - 0.68 * s, sh[2] + 0.06 * s), 0.065 * s, skin, r2=0.055 * s, sides=8)
        arm.cyl((sh[0], sh[1] - 0.55 * s, sh[2] + 0.04 * s), 0.075 * s, 0.07 * s, "gold", kind="gold", sides=8)
        arm.ball((sh[0], sh[1] - 0.72 * s, sh[2] + 0.07 * s), 0.07 * s, skin, seg=8, rings=6)
        ao = arm.build(bo)
        hand_at = (sh[0], sh[1] - 0.72 * s, sh[2] + 0.07 * s)
        hand = node("hand" if nm == "armR" else "handL", ao, hand_at)
        if nm == "armR" and weapon_fn:
            weapon_fn(hand, hand_at, s)
        if nm == "armL" and left_fn:
            left_fn(hand, hand_at, s)
    return root


def glaive(length, blade_color="gold"):
    def make(hand, at, s):
        w = Part("weapon", at)
        x, y, z = at
        w.tube((x, y, z - 0.35 * s), (x, y, z + length * s * 0.75), 0.022 * s, "wood", sides=6)
        w.cyl((x, y, z + length * s * 0.74), 0.04 * s, 0.06 * s, "gold", kind="gold", sides=8)
        wo = w.build(hand)
        b = Part("blade", (x, y, z + length * s * 0.85))
        b.box((x, y + 0.05 * s, z + length * s * 0.9), (0.025 * s, 0.18 * s, 0.42 * s), blade_color, kind="gold")
        b.wedge((x, y + 0.05 * s, z + length * s * 1.1), (x, y + 0.02 * s, z + length * s * 1.28), 0.07 * s, blade_color, kind="gold", sides=4)
        b.box((x, y - 0.06 * s, z + length * s * 0.84), (0.03 * s, 0.1 * s, 0.12 * s), blade_color, kind="gold")
        b.build(wo)
    return make


# ------------------------------------------------------------------ hieroglyphs
# Original sign-like shapes (not a real text): carved and painted columns of small signs, the way
# temple walls carry registers of writing. place(u, v) -> (x, y, z, yaw) on the surface.

GLYPH_COLORS = ("ink", "lapis", "red", "faience", "golddeep")


def glyph_field(p, place, cols, rows, cell, seed, depth=0.012):
    rng = random.Random(seed)
    for c in range(cols):
        for r in range(rows):
            x, y, z, yaw = place((c + 0.5) / cols, (r + 0.5) / rows)
            rot = Matrix.Rotation(yaw, 4, "Z")
            col = rng.choice(GLYPH_COLORS)
            kind = rng.choice(("bar", "sq", "disc", "reed", "wave", "eye", "bar", "sq"))
            s = cell
            def at(dx, dy):
                return (x + math.cos(yaw) * dx, y + dy, z - math.sin(yaw) * dx)
            if kind == "bar":
                p.box(at(0, 0), (s * 0.22, s * 0.8, depth), col, kind="glaze", rot=rot)
            elif kind == "sq":
                p.box(at(0, 0), (s * 0.55, s * 0.45, depth), col, kind="glaze", rot=rot)
            elif kind == "disc":
                p.box(at(0, 0), (s * 0.5, s * 0.5, depth), "gold" if col == "golddeep" else col, kind="gold" if col == "golddeep" else "glaze", rot=rot)
            elif kind == "reed":
                p.box(at(-s * 0.12, 0), (s * 0.12, s * 0.85, depth), col, kind="glaze", rot=rot)
                p.box(at(s * 0.12, s * 0.25), (s * 0.3, s * 0.12, depth), col, kind="glaze", rot=rot)
            elif kind == "wave":
                for k in (-1, 0, 1):
                    p.box(at(0, k * s * 0.22), (s * 0.7, s * 0.08, depth), "lapis", kind="glaze", rot=rot)
            else:  # eye
                p.box(at(0, 0), (s * 0.7, s * 0.22, depth), col, kind="glaze", rot=rot)
                p.box(at(s * 0.05, -s * 0.22), (s * 0.08, s * 0.25, depth), col, kind="glaze", rot=rot)


# ------------------------------------------------------------------ weapons

@model("weapons")
def khopesh_gold():
    root = node("khopesh_gold")
    p = Part("khopesh")
    p.tube((0, -0.11, 0), (0, 0.1, 0), 0.03, "wood", r2=0.034, sides=8)
    for y in (-0.08, -0.02, 0.04):
        p.cyl((0, y, 0), 0.036, 0.012, "gold", kind="gold", sides=8)
    p.ball((0, -0.125, 0), 0.04, "lapis", kind="glaze", seg=8, rings=6)
    p.box((0, 0.12, 0), (0.13, 0.03, 0.06), "gold", kind="gold", bevel=0.006)
    p.box((0, 0.3, 0), (0.05, 0.34, 0.016), "gold", kind="gold")
    # the sickle: a flat crescent built from segments
    prev = None
    for i in range(10):
        a = math.pi * (1.05 - i * 0.105)
        c = (0.17 + math.cos(a) * 0.17, 0.5 + math.sin(a) * 0.17, 0)
        w = 0.05 - i * 0.004
        if prev:
            p.tube(prev, c, w * 0.5, "gold", kind="gold", r2=w * 0.45, sides=4, smooth=False)
        prev = c
    p.box((0.0, 0.32, 0.009), (0.02, 0.22, 0.004), "lapis", kind="glaze")
    p.build(root)
    export("weapons/khopesh_gold.glb", ao=False)


@model("weapons")
def ankh_buckler():
    root = node("ankh_buckler")
    p = Part("buckler")
    p.tube((0, 0, -0.03), (0, 0, 0.0), 0.27, "gold", kind="gold", r2=0.27, sides=24)
    p.tube((0, 0, 0.0), (0, 0, 0.012), 0.21, "lapis", kind="glaze", sides=24)
    p.torus((0, 0, 0.005), 0.245, 0.018, "gold", kind="gold", seg=24, sides=4, axis="z")
    # the ankh mirror
    p.torus((0, 0.08, 0.025), 0.065, 0.02, "gold", kind="gold", seg=16, sides=5, axis="z")
    p.box((0, -0.06, 0.025), (0.036, 0.18, 0.02), "gold", kind="gold")
    p.box((0, 0.0, 0.025), (0.17, 0.034, 0.02), "gold", kind="gold")
    p.tube((0, 0.08, 0.02), (0, 0.08, 0.03), 0.048, "white", kind="glaze", sides=12)
    for i in range(12):
        a = TAU * i / 12
        p.ball((math.cos(a) * 0.235, math.sin(a) * 0.235, 0.012), 0.012, "faience", kind="glaze", seg=6, rings=4)
    p.build(root)
    export("weapons/ankh_buckler.glb", ao=False)


@model("weapons")
def papyrus_book():
    root = node("papyrus_book")
    p = Part("papyrus")
    p.box((0, 0, 0), (0.34, 0.24, 0.008), "#f1deb0", kind="cloth")
    for x in (-0.18, 0.18):
        p.cyl((x, 0, 0), 0.028, 0.27, "#e9d3a0", sides=10)
        p.cyl((x, 0.14, 0), 0.02, 0.02, "gold", kind="gold", sides=8)
        p.cyl((x, -0.14, 0), 0.02, 0.02, "gold", kind="gold", sides=8)
    for i, (w, c) in enumerate(((0.24, "ink"), (0.2, "ink"), (0.22, "red"), (0.16, "ink"), (0.2, "ink"))):
        p.box((-0.02 + (0.24 - w) * 0.3, 0.08 - i * 0.04, 0.006), (w, 0.012, 0.004), c, kind="cloth")
    p.box((0.1, 0.0, 0.007), (0.05, 0.07, 0.004), "lapis", kind="glaze")
    p.build(root)
    export("weapons/papyrus_book.glb", ao=False)


@model("weapons")
def glaive_waset():
    """A long glaive on a was-sceptre shaft: forked foot, angled head, a crescent blade on top."""
    root = node("glaive_waset")
    p = Part("glaive")
    p.tube((0, -0.78, 0), (0, 1.06, 0), 0.022, "wood", r2=0.02, sides=8)
    for y in (-0.62, -0.08, 0.0, 0.08, 0.9):
        p.cyl((0, y, 0), 0.03, 0.02, "gold", kind="gold", sides=8)
    for sx in (-1, 1):
        p.tube((0, -0.78, 0), (0.055 * sx, -0.9, 0), 0.016, "gold", kind="gold", r2=0.012, sides=6)
    # the was head, tilted like the animal-headed sceptre
    p.tube((0, 1.04, 0), (0.12, 1.16, 0), 0.034, "gold", kind="gold", r2=0.026, sides=8)
    p.box((0.05, 1.12, 0.0), (0.07, 0.05, 0.05), "lapis", kind="glaze", bevel=0.006)
    # crescent blade rising from the head
    prev = None
    for i in range(11):
        a = math.radians(-80 + i * 16)
        c = (0.06 + math.cos(a) * 0.2, 1.33 + math.sin(a) * 0.24, 0)
        w = 0.055 - abs(i - 5) * 0.006
        if prev:
            p.tube(prev, c, w * 0.5, "gold", kind="gold", r2=w * 0.45, sides=4, smooth=False)
        prev = c
    p.tube((0.12, 1.16, 0), (0.06, 1.33, 0), 0.014, "gold", kind="gold", sides=6)
    p.box((0.2, 1.33, 0.006), (0.02, 0.22, 0.004), "faience", kind="glaze")
    p.build(root)
    export("weapons/glaive_waset.glb", ao=False)


@model("weapons")
def bow_sekhmet():
    """A recurved composite bow of gold and red, with Sekhmet's sun disc at the grip."""
    root = node("bow_sekhmet")
    p = Part("bow")
    tips = []
    for sy in (-1, 1):
        prev = (0, 0, 0)
        for i in range(1, 10):
            t = i / 9
            c = (0.1 * math.sin(t * math.pi * 0.85) - 0.05 * t ** 4, sy * 0.66 * t, 0)
            r = 0.022 - 0.012 * t
            p.tube(prev, c, r * 1.05, "red" if i in (3, 6) else "gold", kind="glaze" if i in (3, 6) else "gold", r2=r, sides=6)
            prev = c
        tips.append(prev)
    p.tube(tips[0], tips[1], 0.004, "white", kind="cloth", sides=4)
    p.cyl((0.0, 0, 0), 0.03, 0.14, "#5a2a1a", kind="cloth", sides=8)
    p.tube((0.03, 0.0, 0.0), (0.045, 0.0, 0.0), 0.05, "red", kind="glaze", sides=14)
    p.torus((0.045, 0, 0), 0.05, 0.008, "gold", kind="gold", seg=14, sides=4, axis="x")
    p.build(root)
    export("weapons/bow_sekhmet.glb", ao=False)


# ------------------------------------------------------------------ enemies

@model("enemies")
def jackal_sentinel():
    humanoid("jackal_sentinel", 2.15, "jackal", "white", jackal_head, glaive(1.5))
    export("enemies/jackal_sentinel.glb", scale=0.83)


@model("enemies")
def anubis_guardian():
    def head(p, s):
        jackal_head(p, s, "#141110", "#fff0a0")
        p.cyl((0, 2.05 * s, -0.05 * s), 0.12 * s, 0.08 * s, "gold", kind="gold", sides=10)
        p.ball((0, 2.12 * s, -0.05 * s), 0.05 * s, "sun", kind="glow", seg=8, rings=6)

    def shield(hand, at, s):
        p = Part("shield", at)
        x, y, z = at
        p.tube((x + 0.05 * s, y + 0.1 * s, z - 0.05), (x + 0.08 * s, y + 0.1 * s, z + 0.02), 0.32 * s, "golddeep", kind="gold", sides=6)
        p.torus((x + 0.081 * s, y + 0.1 * s, z + 0.02), 0.22 * s, 0.025 * s, "lapis", kind="glaze", seg=6, sides=4, axis="x")
        p.build(hand)
    humanoid("anubis_guardian", 2.8, "#141110", "gold", head, glaive(2.1), wide=1.15, kilt_kind="gold", left_fn=shield)
    export("enemies/anubis_guardian.glb", scale=0.72)


@model("enemies")
def ushabti_warden():
    def head(p, s):
        p.ball((0, 1.83 * s, 0), (0.17 * s, 0.19 * s, 0.17 * s), "faience", kind="glaze")
        p.box((0, 1.86 * s, -0.05 * s), (0.44 * s, 0.34 * s, 0.3 * s), "lapis", kind="glaze", bevel=0.02)
        for x in (-1, 1):
            p.box((x * 0.17 * s, 1.66 * s, 0.03 * s), (0.1 * s, 0.34 * s, 0.12 * s), "lapis", kind="glaze")
            p.ball((x * 0.06 * s, 1.86 * s, 0.155 * s), 0.022 * s, "white", kind="glow", seg=6, rings=4)
        p.box((0, 1.7 * s, 0.14 * s), (0.05 * s, 0.14 * s, 0.04 * s), "lapis", kind="glaze")

    def hoe(hand, at, s):
        x, y, z = at
        w = Part("weapon", at)
        w.tube((x, y, z - 0.25 * s), (x, y, z + 0.7 * s), 0.03 * s, "lapis", kind="glaze", sides=6)
        wo = w.build(hand)
        b = Part("blade", (x, y, z + 0.7 * s))
        b.box((x, y - 0.08 * s, z + 0.75 * s), (0.34 * s, 0.22 * s, 0.06 * s), "faience", kind="glaze", bevel=0.01)
        b.build(wo)

    def flail(hand, at, s):
        x, y, z = at
        f = Part("flail", at)
        f.tube((x, y, z), (x, y + 0.4 * s, z + 0.1 * s), 0.025 * s, "lapis", kind="glaze", sides=6)
        for i in range(3):
            f.tube((x, y + 0.4 * s, z + 0.1 * s), (x + (i - 1) * 0.08 * s, y + 0.1 * s, z + 0.2 * s), 0.02 * s, "gold", kind="gold", sides=4)
        f.build(hand)
    root = humanoid("ushabti_warden", 2.25, "faience", "faience", head, hoe, kilt_kind="glaze", left_fn=flail)
    # hieroglyph columns on the kilt: little lapis marks
    p = Part("glyphs")
    for i in range(5):
        p.box((0, 0.88 - i * 0.05 + 0.35, 0.37), (0.05, 0.025, 0.01), "lapis", kind="glaze")
    p.build(root)
    export("enemies/ushabti_warden.glb")


@model("enemies")
def wandering_shade():
    """A Ba: a bird of light with a human face."""
    root = node("wandering_shade")
    body = Part("body", (0, 0.95, 0))
    body.ball((0, 0.95, -0.05), (0.3, 0.26, 0.42), "#ffe9b0", kind="glow", seg=12, rings=8)
    body.ball((0, 0.92, 0.0), (0.24, 0.2, 0.34), "#ffd879", kind="glaze", seg=12, rings=8)
    for x in (-1, 1):
        body.tube((x * 0.08, 0.72, 0), (x * 0.09, 0.05, 0.02), 0.018, "gold", kind="gold", sides=5)
        body.box((x * 0.09, 0.03, 0.06), (0.05, 0.02, 0.14), "gold", kind="gold")
    bo = body.build(root)
    head = Part("head", (0, 1.22, 0.27))
    head.ball((0, 1.22, 0.27), (0.15, 0.17, 0.15), "skin", seg=10, rings=8)
    head.box((0, 1.27, 0.22), (0.3, 0.2, 0.22), "lapis", kind="glaze", bevel=0.01)
    head.box((0, 1.12, 0.37), (0.05, 0.1, 0.03), "lapis", kind="glaze")
    for x in (-1, 1):
        head.ball((x * 0.055, 1.24, 0.41), 0.02, "black", seg=6, rings=4)
    head.build(bo)
    for side, nm in ((-1, "armR"), (1, "armL")):
        w = Part(nm, (side * 0.22, 1.0, 0))
        for i in range(5):
            w.box((side * (0.3 + i * 0.07), 1.0 - i * 0.02, -0.08 - i * 0.03), (0.16, 0.02, 0.36 - i * 0.04), "#fff3cc" if i % 2 else "gold", kind="glow" if i % 2 else "gold")
        w.build(bo)
    tail = Part("tail", (0, 0.95, -0.4))
    for i in range(3):
        tail.box(((i - 1) * 0.06, 0.95, -0.55), (0.05, 0.015, 0.32), "gold", kind="gold")
    tail.build(bo)
    export("enemies/wandering_shade.glb")


@model("enemies")
def ammit_herald():
    """Crocodile jaws, a lion's mane, a hippopotamus's bulk: the herald of the Devourer."""
    root = node("ammit_herald")
    body = Part("body")
    hippo, croc, mane = "#9a6a3a", "#4f6a3a", "#c98a2e"
    body.ball((0, 1.55, -0.4), (1.05, 0.9, 1.55), hippo, seg=16, rings=10)
    body.ball((0, 1.25, -0.4), (0.95, 0.55, 1.45), "#b88a55", seg=14, rings=8)
    for x, z in ((-0.72, 0.55), (0.72, 0.55), (-0.72, -1.25), (0.72, -1.25)):
        body.tube((x, 1.2, z), (x, 0.1, z + 0.05), 0.33, hippo, r2=0.3, sides=10)
        body.cyl((x, 0.07, z + 0.1), 0.34, 0.14, "#6a4a2a", sides=10)
        for k in (-1, 0, 1):
            body.ball((x + k * 0.14, 0.06, z + 0.38), 0.07, "#e8dcc0", seg=6, rings=4)
    # lion's mane, a ruff of overlapping cones
    for i in range(22):
        a = TAU * i / 22
        r = 0.95
        body.wedge((math.cos(a) * 0.45, 2.1 + math.sin(a) * 0.55, 0.75), (math.cos(a) * r * 1.3, 2.1 + math.sin(a) * r, 0.45), 0.22, mane, sides=5)
    body.ball((0, 2.1, 0.75), (0.75, 0.75, 0.5), mane, seg=14, rings=8)
    # a gold and lapis broad collar
    body.torus((0, 1.75, 0.95), 0.62, 0.07, "gold", kind="gold", seg=20, sides=6, axis="z")
    body.torus((0, 1.75, 0.98), 0.5, 0.05, "lapis", kind="glaze", seg=20, sides=6, axis="z")
    for i in range(9):
        a = math.pi + math.pi * (i + 0.5) / 9
        body.ball((math.cos(a) * 0.72, 1.75 + math.sin(a) * 0.72, 0.96), 0.07, "faience", kind="glaze", seg=6, rings=4)
    bo = body.build(root)
    head = Part("head", (0, 2.1, 1.3))
    head.box((0, 2.2, 1.95), (0.8, 0.42, 1.5), croc, bevel=0.08)
    head.ball((0, 2.3, 1.3), (0.52, 0.42, 0.45), croc)
    for x in (-1, 1):
        head.ball((x * 0.28, 2.48, 1.45), 0.1, "#2c3a20", seg=8, rings=6)
        head.ball((x * 0.28, 2.52, 1.5), 0.06, "#ff9a3a", kind="glow", seg=6, rings=4)
        for i in range(7):
            head.wedge((x * 0.33, 2.03, 1.4 + i * 0.2), (x * 0.34, 1.9, 1.42 + i * 0.2), 0.04, "white", sides=4)
    for i in range(5):
        head.box((0, 2.43, 1.45 + i * 0.25), (0.25, 0.06, 0.12), "#3a4f2a")
    ho = head.build(bo)
    jaw = Part("jaw", (0, 1.98, 1.3))
    jaw.box((0, 1.88, 1.92), (0.74, 0.18, 1.45), "#435a31", bevel=0.05)
    jaw.box((0, 1.97, 1.92), (0.6, 0.02, 1.35), "#a0302a", kind="cloth")
    for x in (-1, 1):
        for i in range(7):
            jaw.wedge((x * 0.31, 1.95, 1.35 + i * 0.2), (x * 0.32, 2.1, 1.36 + i * 0.2), 0.04, "white", sides=4)
    jaw.build(ho)
    tail = Part("tail", (0, 1.5, -1.8))
    pts = [(0, 1.5, -1.8), (0, 1.3, -2.5), (0.1, 1.0, -3.1), (0.25, 0.6, -3.6), (0.35, 0.3, -4.0)]
    for i in range(len(pts) - 1):
        r = 0.36 - i * 0.08
        tail.tube(pts[i], pts[i + 1], r, croc, r2=r - 0.07, sides=8)
        tail.wedge((pts[i][0], pts[i][1] + r * 0.8, pts[i][2]), (pts[i][0], pts[i][1] + r + 0.18, pts[i][2] - 0.1), 0.08, "#3a4f2a", sides=4)
    tail.build(bo)
    node("armR", bo, (-0.7, 1.4, 0.6))
    export("enemies/ammit_herald.glb")


@model("enemies")
def apep_serpent():
    """Apep, the serpent of the night that attacks the sun's barque: coils on the ground, a neck
    rising to a broad flat head. Lapis-black scales, gold bands, a faience belly."""
    root = node("apep_serpent")
    dark, belly = "#1d2240", "#2f6f73"
    body = Part("body")
    # two and a half coils, spiralling inward and upward
    prev = None
    n = 36
    for i in range(n + 1):
        t = i / n
        a = t * TAU * 2.4
        r = 2.0 - 1.15 * t
        c = (math.cos(a) * r, 0.42 + 0.35 * t, math.sin(a) * r - 0.4)
        rad = 0.46 - 0.12 * t
        if prev:
            band = i % 4 == 0
            body.tube(prev, c, rad + (0.02 if band else 0), "gold" if band else dark, kind="gold" if band else "glaze", r2=rad, sides=10)
            if not band and i % 2:
                body.ball((c[0], c[1] - rad * 0.55, c[2]), (rad * 0.8, rad * 0.4, rad * 0.8), belly, kind="glaze", seg=8, rings=4)
        prev = c
    # the neck: from the heart of the coil up and forward
    neck = [prev, (0.0, 1.3, 0.0), (0.0, 2.1, 0.35), (0.0, 2.75, 0.75)]
    for i in range(len(neck) - 1):
        r = 0.38 - i * 0.03
        body.tube(neck[i], neck[i + 1], r + 0.02, dark, kind="glaze", r2=r, sides=10)
        body.torus(neck[i + 1], r + 0.01, 0.05, "gold", kind="gold", seg=14, sides=4, axis="y")
    # a hood of scales behind the head
    for i in range(9):
        a = math.pi * (0.15 + 0.7 * i / 8)
        body.wedge((0, 2.7, 0.62), (math.cos(a) * 0.75, 2.7 + math.sin(a) * 0.55, 0.5), 0.16, dark if i % 2 else "lapis", kind="glaze", sides=4)
    bo = body.build(root)
    head = Part("head", (0, 2.8, 0.8))
    head.box((0, 2.9, 1.3), (0.62, 0.3, 0.95), dark, kind="glaze", bevel=0.08)
    head.ball((0, 2.92, 0.95), (0.42, 0.24, 0.32), dark, kind="glaze")
    head.box((0, 3.06, 1.3), (0.4, 0.04, 0.8), "gold", kind="gold")
    for x in (-1, 1):
        head.ball((x * 0.22, 3.04, 1.1), 0.09, "#ff5a1a", kind="glow", seg=8, rings=6)
        head.wedge((x * 0.2, 2.78, 1.66), (x * 0.2, 2.55, 1.7), 0.05, "white", sides=4)
    ho = head.build(bo)
    jaw = Part("jaw", (0, 2.75, 0.85))
    jaw.box((0, 2.7, 1.3), (0.56, 0.14, 0.9), belly, kind="glaze", bevel=0.04)
    jaw.box((0, 2.78, 1.3), (0.46, 0.02, 0.8), "#a0302a", kind="cloth")
    jaw.tube((0, 2.78, 1.6), (0, 2.76, 2.05), 0.03, "#a0302a", kind="cloth", r2=0.01, sides=4)
    jaw.build(ho)
    tail = Part("tail", (2.0, 0.42, -0.4))
    pts = [(2.0, 0.42, -0.4), (2.1, 0.35, -1.3), (1.6, 0.3, -2.0), (0.9, 0.25, -2.4)]
    for i in range(len(pts) - 1):
        r = 0.4 - i * 0.1
        tail.tube(pts[i], pts[i + 1], r, dark, kind="glaze", r2=r - 0.09, sides=8)
    tail.build(bo)
    export("enemies/apep_serpent.glb")


@model("npcs")
def ra_barque():
    """The barque of the sun: a papyrus hull with raised ends, a shrine amidships under a canopy,
    the sun disc on top and a steering oar at the stern."""
    root = node("ra_barque")
    p = Part("barque")
    hull = []
    for i in range(15):
        t = i / 14
        z = -3.6 + 7.2 * t
        y = 0.6 + 1.3 * (2 * t - 1) ** 6
        w = 0.95 * (1 - (2 * t - 1) ** 2) + 0.12
        hull.append((z, y, w))
    for i in range(len(hull) - 1):
        z0, y0, w0 = hull[i]
        z1, y1, w1 = hull[i + 1]
        for x in (-1, 0, 1):
            p.tube((x * w0 * 0.55, y0 - 0.12 * (1 - abs(x)), z0), (x * w1 * 0.55, y1 - 0.12 * (1 - abs(x)), z1), 0.2 * (w0 + 0.3), "gold" if x == 0 else "#d8b25a", kind="gold" if x == 0 else "stone", r2=0.2 * (w1 + 0.3), sides=8)
    for z in (-3.2, 3.2):
        p.cone((0, 1.55 if z > 0 else 1.6, z * 1.05), 0.16, 0.5, "faience", kind="glaze", sides=8)
    p.box((0, 0.62, 0), (1.3, 0.08, 5.0), "#b8863a")
    # shrine and canopy
    p.box((0, 1.15, -0.2), (0.9, 1.0, 1.3), "white", kind="glaze", bevel=0.03)
    p.box((0, 1.15, 0.47), (0.5, 0.7, 0.02), "lapis", kind="glaze")
    for x in (-0.75, 0.75):
        for z in (-1.1, 0.7):
            p.cyl((x, 1.35, z), 0.05, 1.5, "gold", kind="gold", sides=6)
    p.box((0, 2.12, -0.2), (1.7, 0.08, 2.0), "faience", kind="glaze")
    for i in range(8):
        p.box((-0.75 + i * 0.214, 2.04, 0.82), (0.1, 0.1, 0.04), "red" if i % 2 else "lapis", kind="glaze")
    # the sun disc held by a serpent ring
    p.tube((0, 2.75, -0.2), (0, 2.75, -0.12), 0.48, "#ffb43a", kind="glow", sides=24)
    p.torus((0, 2.75, -0.16), 0.52, 0.05, "gold", kind="gold", seg=24, sides=4, axis="z")
    p.cyl((0, 2.25, -0.2), 0.06, 0.25, "gold", kind="gold", sides=6)
    # steering oar
    p.tube((0.5, 1.6, -2.6), (0.75, 0.4, -3.7), 0.05, "wood", sides=6)
    p.box((0.78, 0.38, -3.8), (0.06, 0.6, 0.35), "wood")
    p.cyl((0.5, 1.2, -2.6), 0.05, 0.9, "gold", kind="gold", sides=6)
    p.build(root)
    export("npcs/ra_barque.glb")


@model("enemies")
def ulyses_pillar():
    root = node("ulyses_pillar")
    base = Part("base")
    base.lathe([(0, 0), (1.95, 0), (1.95, 0.25), (1.7, 0.4), (1.7, 0.6), (0, 0.6)], "gold", kind="gold", sides=24)
    base.torus((0, 0.4, 0), 1.75, 0.07, "lapis", kind="glaze", seg=24, sides=4)
    for i in range(8):
        a = TAU * i / 8
        base.box((math.cos(a) * 1.9, 0.3, math.sin(a) * 1.9), (0.25, 0.4, 0.25), "faience", kind="glaze")
    base.build(root)
    flame = Part("flame", (0, 0.6, 0))
    flame.lathe([(1.25, 0.6), (1.35, 3), (1.25, 6), (1.05, 8.5), (0.7, 9.6), (0, 10.0)], "#ffd56a", kind="glow", sides=20)
    flame.build(root)
    fig = Part("figure", (0, 2.2, 0))
    skin = "bronze"
    fig.lathe([(0.25, 2.2), (0.32, 2.8), (0.28, 3.3), (0.12, 3.4)], "white", kind="cloth", sides=12)
    fig.ball((0, 3.6, 0), 0.22, skin, seg=10, rings=8)
    fig.lathe([(0.24, 3.7), (0.2, 3.95), (0.05, 4.05)], "gold", kind="gold", sides=10)
    fig.tube((-0.1, 2.2, 0), (-0.12, 1.4, 0.05), 0.09, skin, sides=8)
    fig.tube((0.1, 2.2, 0), (0.12, 1.4, -0.05), 0.09, skin, sides=8)
    fo = fig.build(root)
    for side, nm in ((-1, "armR"), (1, "armL")):
        sh = (side * 0.33, 3.2, 0)
        a = Part(nm, sh)
        a.tube(sh, (sh[0] * 1.1, sh[1] - 0.75, 0.1), 0.07, skin, sides=8)
        if nm == "armR":
            a.tube((sh[0] * 1.1, sh[1] - 1.9, 0.6), (sh[0] * 1.1, sh[1] + 0.6, -0.2), 0.05, "wood", sides=6)
            a.box((sh[0] * 1.1, sh[1] - 2.0, 0.66), (0.06, 0.6, 0.3), "gold", kind="gold")
        a.build(fo)
    export("enemies/ulyses_pillar.glb")


# ------------------------------------------------------------------ NPCs

@model("npcs")
def behemoth_cat():
    """Huge black cat sacred to Bastet, on his hind legs, golden pectoral collar, bronze oil lamp."""
    root = node("behemoth_cat")
    fur, eye = "#151311", "#f2d24a"
    body = Part("body")
    body.ball((0, 0.98, 0), (0.37, 0.5, 0.33), fur, seg=16, rings=10)
    body.ball((0, 0.56, -0.02), (0.38, 0.3, 0.34), fur, seg=14, rings=8)
    body.ball((0, 0.98, 0.16), (0.2, 0.3, 0.16), "#22201c", seg=10, rings=8)
    for x in (-1, 1):
        body.tube((x * 0.18, 0.5, 0.0), (x * 0.19, 0.12, 0.1), 0.11, fur, r2=0.07, sides=10)
        body.ball((x * 0.19, 0.05, 0.16), (0.1, 0.06, 0.15), fur, seg=8, rings=6)
    # the pectoral: a broad gold collar with lapis and faience rows and a scarab pendant
    body.lathe([(0.37, 1.24), (0.39, 1.31), (0.3, 1.44), (0.18, 1.5)], "gold", kind="gold", sides=20)
    body.torus((0, 1.33, 0), 0.36, 0.022, "lapis", kind="glaze", seg=20, sides=4)
    body.torus((0, 1.39, 0), 0.31, 0.02, "faience", kind="glaze", seg=20, sides=4)
    body.ball((0, 1.18, 0.33), (0.08, 0.06, 0.04), "lapis", kind="glaze", seg=8, rings=6)
    body.box((0, 1.18, 0.37), (0.16, 0.03, 0.02), "gold", kind="gold")
    bo = body.build(root)
    head = Part("head", (0, 1.55, 0.04))
    head.ball((0, 1.6, 0.04), (0.3, 0.26, 0.27), fur, seg=16, rings=10)
    head.ball((0, 1.52, 0.24), (0.14, 0.1, 0.1), fur, seg=10, rings=6)
    head.ball((0, 1.56, 0.33), (0.03, 0.022, 0.02), "#c96b6b", seg=6, rings=4)
    for x in (-1, 1):
        head.wedge((x * 0.15, 1.78, 0.0), (x * 0.22, 2.0, -0.04), 0.1, fur, sides=4)
        head.wedge((x * 0.15, 1.79, 0.03), (x * 0.205, 1.95, 0.0), 0.05, "#5a3a3a", sides=4)
        head.ball((x * 0.11, 1.64, 0.24), (0.06, 0.05, 0.03), eye, kind="glow", seg=8, rings=6)
        head.box((x * 0.11, 1.64, 0.27), (0.015, 0.06, 0.01), "black", kind="stone")
        for k in range(3):
            head.box((x * 0.21, 1.5 + k * 0.03, 0.28), (0.24, 0.006, 0.006), "#eeeeee", kind="cloth")
    head.build(bo)
    for side, nm in ((-1, "armR"), (1, "armL")):
        sh = (side * 0.32, 1.2, 0.05)
        a = Part(nm, sh)
        a.tube(sh, (side * 0.34, 0.8, 0.12), 0.075, fur, r2=0.06, sides=8)
        a.ball((side * 0.34, 0.76, 0.14), 0.07, fur, seg=8, rings=6)
        ao = a.build(bo)
        if nm == "armR":
            lamp = Part("lamp", (side * 0.34, 0.7, 0.24))
            lamp.ball((side * 0.34, 0.7, 0.24), (0.08, 0.05, 0.14), "bronze", kind="gold", seg=10, rings=6)
            lamp.torus((side * 0.34, 0.74, 0.18), 0.05, 0.012, "bronze", kind="gold", seg=10, sides=4)
            lamp.wedge((side * 0.34, 0.72, 0.33), (side * 0.34, 0.73, 0.4), 0.03, "bronze", kind="gold", sides=6)
            lo = lamp.build(ao)
            f = Part("flame", (side * 0.34, 0.8, 0.4))
            f.ball((side * 0.34, 0.8, 0.4), (0.03, 0.06, 0.03), "#ffb43a", kind="glow", seg=6, rings=4)
            f.build(lo)
    tail = Part("tail", (0, 0.45, -0.28))
    pts = [(0, 0.45, -0.28), (0, 0.4, -0.55), (0.05, 0.6, -0.75), (0.12, 0.95, -0.8), (0.12, 1.15, -0.68)]
    for i in range(len(pts) - 1):
        tail.tube(pts[i], pts[i + 1], 0.055 - i * 0.006, fur, r2=0.05 - i * 0.006, sides=8)
    tail.build(bo)
    export("npcs/behemoth_cat.glb", scale=0.46)


@model("npcs")
def ba_player():
    """The player in third person: a Ba, a human soul with folded golden wings, 1.75 m tall.
    hand / handL are anchors: the game hangs the khopesh, buckler or papyrus glbs on them."""
    root = node("ba_player")
    skin, wig, linen = "skin", "#14110e", "#f2eadb"
    body = Part("body", (0, 0.95, 0))
    body.lathe([(0.15, 0.9), (0.24, 0.95), (0.27, 1.12), (0.25, 1.12)], linen, kind="cloth", sides=12)
    body.lathe([(0.25, 0.62), (0.31, 0.66), (0.26, 0.95), (0.16, 0.97)], linen, kind="cloth", sides=12)
    body.box((0, 0.78, 0.28), (0.1, 0.3, 0.02), "gold", kind="gold")
    body.torus((0, 0.95, 0), 0.25, 0.025, "gold", kind="gold", seg=14, sides=4)
    body.lathe([(0.17, 1.1), (0.21, 1.25), (0.22, 1.38), (0.09, 1.48)], skin, sides=12)
    body.lathe([(0.24, 1.36), (0.25, 1.41), (0.1, 1.48)], "gold", kind="gold", sides=16)
    body.torus((0, 1.39, 0), 0.22, 0.016, "lapis", kind="glaze", seg=16, sides=4)
    body.torus((0, 1.34, 0), 0.2, 0.014, "faience", kind="glaze", seg=16, sides=4)
    # folded wings on the back: rows of golden feathers, lapis tips
    for x in (-1, 1):
        for k in range(5):
            y0 = 1.38 - k * 0.12
            body.wedge((x * (0.1 + k * 0.012), y0, -0.2), (x * (0.2 + k * 0.03), y0 - 0.32, -0.27), 0.07, "gold" if k % 2 == 0 else "golddeep", kind="gold", sides=4)
        body.wedge((x * 0.17, 0.82, -0.26), (x * 0.22, 0.6, -0.27), 0.05, "lapis", kind="glaze", sides=4)
    bo = body.build(root)
    head = Part("head", (0, 1.48, 0))
    head.tube((0, 1.44, 0), (0, 1.55, 0.01), 0.055, skin, sides=8)
    head.ball((0, 1.64, 0.02), (0.1, 0.12, 0.11), skin, seg=12, rings=8)
    head.ball((0, 1.6, 0.115), (0.022, 0.03, 0.02), skin, seg=6, rings=4)
    head.ball((0, 1.68, -0.01), (0.125, 0.12, 0.125), wig, seg=12, rings=8)
    head.box((0, 1.56, -0.06), (0.25, 0.2, 0.1), wig)
    head.torus((0, 1.7, 0.0), 0.118, 0.012, "gold", kind="gold", seg=16, sides=4)
    head.ball((0, 1.71, 0.12), 0.018, "faience", kind="glaze", seg=6, rings=4)
    for x in (-1, 1):
        head.box((x * 0.04, 1.65, 0.105), (0.035, 0.012, 0.01), "ink", kind="stone")
    head.build(bo)
    for side, nm in ((-1, "armR"), (1, "armL")):
        sh = (side * 0.25, 1.38, 0)
        arm = Part(nm, sh)
        arm.ball(sh, 0.07, skin, seg=8, rings=6)
        arm.tube(sh, (side * 0.27, 1.12, 0.02), 0.052, skin, r2=0.045, sides=8)
        arm.tube((side * 0.27, 1.12, 0.02), (side * 0.28, 0.9, 0.06), 0.045, skin, r2=0.038, sides=8)
        arm.cyl((side * 0.27, 1.22, 0.01), 0.058, 0.05, "gold", kind="gold", sides=8)
        arm.cyl((side * 0.28, 0.94, 0.05), 0.05, 0.04, "gold", kind="gold", sides=8)
        arm.ball((side * 0.28, 0.87, 0.07), 0.045, skin, seg=8, rings=6)
        ao = arm.build(bo)
        node("hand" if nm == "armR" else "handL", ao, (side * 0.28, 0.86, 0.08))
    for side, nm in ((-1, "legR"), (1, "legL")):
        hip = (side * 0.1, 0.9, 0)
        leg = Part(nm, hip)
        leg.tube(hip, (side * 0.11, 0.48, 0.01), 0.075, skin, r2=0.055, sides=8)
        leg.tube((side * 0.11, 0.48, 0.01), (side * 0.11, 0.08, -0.01), 0.055, skin, r2=0.04, sides=8)
        leg.cyl((side * 0.11, 0.12, -0.01), 0.048, 0.04, "gold", kind="gold", sides=8)
        leg.box((side * 0.11, 0.03, 0.05), (0.09, 0.05, 0.22), "#c9a26a", kind="cloth")
        leg.box((side * 0.11, 0.065, 0.06), (0.03, 0.02, 0.12), "gold", kind="gold")
        leg.build(root)
    export("npcs/ba_player.glb")


@model("npcs")
def kharon_skiff():
    """A solar skiff of gold with a gilded skeleton at the oar."""
    root = node("kharon_skiff")
    boat = Part("skiff")
    n = 12
    for i in range(n):
        z0, z1 = -3.2 + 6.4 * i / n, -3.2 + 6.4 * (i + 1) / n
        w0, w1 = 0.95 * math.sin(math.pi * (0.08 + 0.84 * i / n)), 0.95 * math.sin(math.pi * (0.08 + 0.84 * (i + 1) / n))
        boat.box((0, 0.28, (z0 + z1) / 2), ((w0 + w1), 0.45, z1 - z0 + 0.02), "gold", kind="gold")
        boat.box((0, 0.52, (z0 + z1) / 2), ((w0 + w1) + 0.06, 0.06, z1 - z0 + 0.02), "lapis", kind="glaze")
    for z, d in ((3.4, 1), (-3.4, -1)):
        boat.tube((0, 0.45, z - d * 0.4), (0, 1.5, z + d * 0.4), 0.16, "gold", kind="gold", r2=0.08, sides=8)
        boat.ball((0, 1.55, z + d * 0.45), 0.14, "faience", kind="glaze", seg=8, rings=6)
    boat.cyl((0, 1.25, 2.4), 0.55, 0.06, "sun", kind="glow", sides=20)
    boat.tube((0, 0.5, 2.4), (0, 1.2, 2.4), 0.04, "gold", kind="gold", sides=6)
    boat.box((0, 0.55, 0.2), (1.2, 0.08, 1.4), "#8a5a2a")
    boat.build(root)
    fig = Part("body", (0, 0.55, -1.5))
    bone = "#ffe39a"
    fig.lathe([(0.16, 1.2), (0.19, 1.55), (0.14, 1.9), (0.08, 2.0)], bone, kind="gold", sides=10)
    for i in range(4):
        fig.torus((0, 1.35 + i * 0.13, -1.5), 0.2, 0.025, bone, kind="gold", seg=12, sides=4)
    fig.lathe([(0.24, 0.9), (0.3, 1.15), (0.2, 1.25)], "lapis", kind="glaze", sides=12, centre=(0, 0, -1.5))
    for x in (-1, 1):
        fig.tube((x * 0.12, 1.0, -1.5), (x * 0.13, 0.58, -1.45), 0.05, bone, kind="gold", sides=6)
    fo = fig.build(root)
    head = Part("head", (0, 2.2, -1.5))
    head.ball((0, 2.2, -1.5), (0.18, 0.21, 0.2), bone, kind="gold", seg=10, rings=8)
    head.box((0, 2.08, -1.36), (0.18, 0.08, 0.1), bone, kind="gold")
    for x in (-1, 1):
        head.ball((x * 0.07, 2.24, -1.33), 0.05, "#ff8a2a", kind="glow", seg=6, rings=4)
    head.box((0, 2.32, -1.56), (0.48, 0.14, 0.42), "lapis", kind="glaze", bevel=0.02)
    head.build(fo)
    arm = Part("armR", (-0.25, 1.85, -1.5))
    arm.tube((-0.25, 1.85, -1.5), (-0.3, 1.45, -1.35), 0.045, bone, kind="gold", sides=6)
    arm.tube((-0.3, 3.2, -1.95), (-0.3, -0.2, -0.75), 0.05, "wood", sides=6)
    arm.box((-0.3, -0.35, -0.68), (0.06, 0.8, 0.4), "gold", kind="gold")
    arm.build(fo)
    export("npcs/kharon_skiff.glb")


@model("npcs")
def minos_judge():
    root = humanoid("minos_judge", 2.6, "jackal", "lapis", lambda p, s: (jackal_head(p, s, "jackal", "#7ff0e0"), p.cyl((0, 2.07 * s, -0.02 * s), 0.09 * s, 0.1 * s, "white", kind="cloth", r2=0.05 * s)), lambda hand, at, s: was_staff(hand, at, s), kilt_kind="glaze")
    seat = Part("seat")
    seat.box((0, 0.5, -0.65), (1.3, 1.0, 0.9), "limestone", bevel=0.03)
    seat.box((0, 0.98, -0.65), (1.36, 0.06, 0.96), "gold", kind="gold")
    for x in (-1, 1):
        seat.box((x * 0.6, 0.55, -0.2), (0.06, 0.6, 0.08), "lapis", kind="glaze")
    seat.build(root)
    tail = Part("tail", (0, 0.5, -0.4))
    for i in range(7):
        tail.torus((0, 0.15 + i * 0.16, -0.5 - math.sin(i) * 0.05), 0.48 - i * 0.04, 0.08, "gold", kind="gold", seg=14, sides=5)
    to = tail.build(root)
    cobra = Part("cobra", (0, 1.4, -0.5))
    cobra.ball((0, 1.4, -0.5), (0.22, 0.06, 0.16), "gold", kind="gold", seg=10, rings=6)
    cobra.ball((0, 1.43, -0.38), (0.08, 0.06, 0.12), "gold", kind="gold", seg=8, rings=6)
    for x in (-1, 1):
        cobra.ball((x * 0.04, 1.47, -0.3), 0.02, "#ff5030", kind="glow", seg=6, rings=4)
    cobra.box((0, 1.4, -0.5), (0.12, 0.1, 0.02), "lapis", kind="glaze")
    cobra.build(to)
    export("npcs/minos_judge.glb")


def was_staff(hand, at, s):
    x, y, z = at
    w = Part("weapon", at)
    w.tube((x, y - 0.9 * s, z), (x, y + 0.5 * s, z), 0.025 * s, "gold", kind="gold", sides=6)
    w.wedge((x, y + 0.5 * s, z), (x, y + 0.65 * s, z + 0.12 * s), 0.05 * s, "gold", kind="gold", sides=5)
    w.build(hand)


@model("npcs")
def lovers_scribes():
    root = node("lovers_scribes")
    for nm, x, dress, rot in (("pahotep", -0.45, "white", 0.5), ("franseshet", 0.45, "#f0e2c0", -0.5)):
        p = Part(nm, (x, 0, 0))
        dx = math.sin(rot) * 0.0
        p.lathe([(0.12, 0.0), (0.16, 0.4), (0.24, 0.8), (0.22, 1.0), (0.19, 1.3), (0.24, 1.42), (0.1, 1.5)], dress, kind="cloth", sides=12, centre=(x + dx, 0, 0))
        p.lathe([(0.26, 1.36), (0.27, 1.42), (0.1, 1.5)], "gold", kind="gold", sides=14, centre=(x, 0, 0))
        p.ball((x, 1.62, 0), (0.13, 0.15, 0.14), "skin", seg=10, rings=8)
        p.box((x, 1.66, -0.05), (0.32, 0.3, 0.28), "black", bevel=0.02)
        p.box((x, 1.48, -0.02), (0.3, 0.18, 0.12), "black")
        for k in range(4):
            p.box((x, 1.42 - k * 0.04, -0.02), (0.31, 0.012, 0.13), "gold", kind="gold")
        p.tube((x - 0.2 * (1 if x > 0 else -1), 1.35, 0), (x * 0.4, 1.05, 0.32), 0.05, "skin", sides=6)
        p.tube((x + 0.2 * (1 if x > 0 else -1), 1.35, 0), (x * 0.8, 1.0, 0.25), 0.05, "skin", sides=6)
        p.ball((x * 0.1, 1.68, 0.14), 0.01, "black", seg=4, rings=3)
        p.build(root)
    sc = Part("scroll", (0, 1.05, 0.33))
    sc.box((0, 1.05, 0.33), (0.62, 0.008, 0.32), "#f1deb0", kind="cloth")
    for x in (-0.31, 0.31):
        sc.tube((x, 1.05, 0.17), (x, 1.05, 0.49), 0.025, "#e9d3a0", sides=8)
    for i in range(4):
        sc.box((0, 1.056, 0.24 + i * 0.06), (0.45, 0.002, 0.012), "red" if i == 1 else "ink", kind="cloth")
    sc.build(root)
    export("npcs/lovers_scribes.glb")


@model("npcs")
def farinata_sarcophagus():
    root = node("farinata_sarcophagus")
    sar = Part("sarcophagus")
    sar.box((0, 0.5, 0), (1.3, 1.0, 2.6), "alabaster", kind="glaze", bevel=0.05)
    sar.box((0, 1.0, 0), (1.42, 0.1, 2.72), "gold", kind="gold")
    for x in (-1, 1):
        for i in range(5):
            sar.box((x * 0.66, 0.45, -1.0 + i * 0.5), (0.02, 0.5, 0.06), "lapis", kind="glaze")
    lid = Part("lid", (0.95, 0.3, 0.7))
    lid.box((0.95, 0.3, 0.7), (1.2, 0.2, 1.7), "alabaster", kind="glaze", bevel=0.04)
    lid.box((0.95, 0.42, 0.7), (0.5, 0.04, 1.2), "gold", kind="gold")
    sar.build(root)
    lo = lid.build(root)
    lo.rotation_euler[1] = -0.35
    fig = Part("body", (0, 0.9, 0.3))
    skin = "bronze"
    fig.lathe([(0.3, 0.9), (0.27, 1.3), (0.3, 1.6), (0.14, 1.75)], skin, sides=12, centre=(0, 0, 0.3))
    fig.lathe([(0.36, 1.55), (0.37, 1.62), (0.15, 1.75)], "gold", kind="gold", sides=16, centre=(0, 0, 0.3))
    fig.torus((0, 1.6, 0.3), 0.33, 0.02, "lapis", kind="glaze", seg=16, sides=4)
    for x in (-1, 1):
        fig.tube((x * 0.32, 1.6, 0.3), (x * 0.45, 1.15, 0.55), 0.07, skin, sides=8)
    fo = fig.build(root)
    head = Part("head", (0, 1.95, 0.3))
    head.ball((0, 1.95, 0.3), (0.17, 0.2, 0.18), skin, seg=10, rings=8)
    head.lathe([(0.17, 2.05), (0.2, 2.3), (0.12, 2.5), (0.07, 2.58)], "white", kind="cloth", sides=12, centre=(0, 0, 0.3))
    head.ball((0, 2.6, 0.3), 0.05, "white", kind="cloth", seg=6, rings=4)
    head.box((0, 1.98, 0.22), (0.46, 0.26, 0.26), "lapis", kind="glaze")
    head.box((0, 1.74, 0.42), (0.05, 0.16, 0.04), "lapis", kind="glaze")
    head.cyl((0, 2.16, 0.47), 0.03, 0.08, "gold", kind="gold", sides=6)
    head.build(fo)
    export("npcs/farinata_sarcophagus.glb")


@model("npcs")
def ugonebu_tomb():
    root = node("ugonebu_tomb")
    salt = Part("salt")
    for i in range(11):
        a = TAU * i / 11 + 0.3
        r = 1.05 + (i % 3) * 0.12
        h = 1.6 + (i * 7 % 5) * 0.4
        salt.wedge((math.cos(a) * r, 0.0, math.sin(a) * r), (math.cos(a) * (r + 0.25), h, math.sin(a) * (r + 0.25)), 0.3 + (i % 2) * 0.1, "salt", kind="glaze", sides=6)
    for i in range(7):
        a = TAU * i / 7
        salt.wedge((math.cos(a) * 0.8, 0.0, math.sin(a) * 0.8), (math.cos(a) * 1.4, 0.9, math.sin(a) * 1.4), 0.22, "#dfeaf0", kind="glaze", sides=5)
    salt.cyl((0, 0.05, 0), 1.6, 0.1, "#e6eef0", kind="glaze", sides=16)
    salt.build(root)
    fig = Part("body", (0, 0, 0))
    skin = "#8a5a2e"
    fig.lathe([(0.28, 0.1), (0.32, 0.5), (0.3, 0.8), (0.16, 1.0)], "white", kind="cloth", sides=12)
    fig.lathe([(0.24, 0.75), (0.26, 0.95), (0.12, 1.05)], skin, sides=12)
    for x in (-1, 1):
        fig.tube((x * 0.25, 0.95, 0), (x * 0.12, 0.85, 0.3), 0.06, skin, sides=6)
    fo = fig.build(root)
    head = Part("head", (0, 1.18, 0))
    head.ball((0, 1.18, 0.02), (0.15, 0.18, 0.16), skin, seg=10, rings=8)
    head.box((0, 1.26, -0.04), (0.36, 0.2, 0.3), "white", kind="cloth")
    head.build(fo)
    mask = Part("mask", (0, 1.0, 0.32))
    mask.ball((0, 1.0, 0.32), (0.17, 0.21, 0.08), "gold", kind="gold", seg=12, rings=8)
    mask.box((0, 1.06, 0.36), (0.3, 0.06, 0.04), "lapis", kind="glaze")
    mask.box((0, 0.93, 0.37), (0.04, 0.14, 0.04), "lapis", kind="glaze")
    mask.build(fo)
    export("npcs/ugonebu_tomb.glb")


@model("npcs")
def osiris_throne():
    root = node("osiris_throne")
    dais = Part("dais")
    dais.box((0, 0.3, 0), (5, 0.6, 4), "alabaster", kind="glaze", bevel=0.04)
    dais.box((0, 0.65, -0.2), (4.2, 0.1, 3.2), "gold", kind="gold")
    for i in range(3):
        dais.box((0, 0.1 + i * 0.2, 2.1 + i * 0.25), (3, 0.2, 0.25), "limestone")
    dais.box((0, 1.15, -0.6), (1.9, 1.0, 1.5), "lapis", kind="glaze", bevel=0.03)
    dais.box((0, 2.9, -1.35), (1.9, 3.4, 0.35), "gold", kind="gold", bevel=0.03)
    for i in range(6):
        dais.box((0, 1.6 + i * 0.5, -1.15), (1.6, 0.06, 0.02), "lapis" if i % 2 else "faience", kind="glaze")
    for x in (-1, 1):
        dais.box((x * 1.05, 1.55, -0.6), (0.2, 0.8, 1.5), "gold", kind="gold")
        dais.lathe([(0.15, 0), (0.12, 2.6), (0.4, 3.0), (0.42, 3.05)], "faience", kind="glaze", sides=10, centre=(x * 2.2, 0.6, -1.4))
    dais.build(root)
    skin = "#3f8a52"
    fig = Part("body", (0, 1.65, -0.5))
    fig.lathe([(0.42, 1.65), (0.45, 2.1), (0.4, 2.8), (0.3, 3.35), (0.15, 3.5)], "white", kind="cloth", sides=14, centre=(0, 0, -0.5))
    fig.box((0, 1.75, 0.1), (0.85, 0.32, 1.1), "white", kind="cloth", bevel=0.05)
    for x in (-1, 1):
        fig.tube((x * 0.22, 1.7, 0.55), (x * 0.22, 0.75, 0.75), 0.13, "white", kind="cloth", sides=10)
        fig.box((x * 0.22, 0.72, 0.88), (0.18, 0.1, 0.3), skin)
    fig.lathe([(0.48, 3.15), (0.5, 3.25), (0.18, 3.42)], "gold", kind="gold", sides=18, centre=(0, 0, -0.5))
    fig.torus((0, 3.2, -0.5), 0.45, 0.025, "lapis", kind="glaze", seg=18, sides=4)
    fo = fig.build(root)
    head = Part("head", (0, 3.75, -0.5))
    head.ball((0, 3.75, -0.5), (0.25, 0.3, 0.26), skin, seg=12, rings=10)
    head.lathe([(0.24, 3.9), (0.26, 4.2), (0.16, 4.6), (0.06, 4.75)], "white", kind="cloth", sides=12, centre=(0, 0, -0.5))
    head.ball((0, 4.78, -0.5), 0.08, "gold", kind="gold", seg=8, rings=6)
    for x in (-1, 1):
        head.box((x * 0.3, 4.3, -0.5), (0.12, 0.75, 0.05), "#fff2d0", kind="cloth")
        head.ball((x * 0.09, 3.8, -0.27), 0.03, "white", kind="glow", seg=6, rings=4)
    head.box((0, 3.4, -0.3), (0.06, 0.3, 0.06), "lapis", kind="glaze")
    head.ball((0, 3.98, -0.26), (0.05, 0.08, 0.04), "gold", kind="gold", seg=6, rings=4)
    head.build(fo)
    for side, nm in ((-1, "armR"), (1, "armL")):
        sh = (side * 0.45, 3.1, -0.4)
        a = Part(nm, sh)
        a.tube(sh, (side * 0.35, 2.45, 0.05), 0.1, skin, sides=8)
        a.tube((side * 0.35, 2.45, 0.05), (side * 0.08, 2.75, 0.2), 0.08, skin, sides=8)
        if nm == "armR":
            a.tube((side * 0.1, 2.0, 0.22), (side * 0.12, 3.5, 0.2), 0.035, "lapis", kind="glaze", sides=6)
            a.torus((side * 0.04, 3.55, 0.2), 0.08, 0.035, "gold", kind="gold", seg=8, sides=4, arc=math.pi * 1.3, axis="z")
        else:
            a.tube((side * 0.1, 2.6, 0.22), (side * 0.15, 3.5, 0.1), 0.03, "gold", kind="gold", sides=6)
            for k in range(3):
                a.tube((side * 0.15, 3.5, 0.1), (side * (0.25 + k * 0.05), 3.1, 0.0 + k * 0.05), 0.025, "lapis" if k % 2 else "gold", kind="glaze" if k % 2 else "gold", sides=4)
        a.build(fo)
    export("npcs/osiris_throne.glb")


# ------------------------------------------------------------------ architecture

@model("architecture")
def solar_brazier():
    root = node("solar_brazier")
    p = Part("brazier")
    p.lathe([(0, 0), (0.72, 0), (0.72, 0.18), (0.55, 0.3), (0.3, 0.38), (0, 0.38)], "limestone", sides=14)
    p.lathe([(0.2, 0.38), (0.24, 0.5), (0.17, 1.05), (0.22, 1.15), (0.0, 1.15)], "gold", kind="gold", sides=12)
    p.lathe([(0.2, 1.1), (0.5, 1.25), (0.68, 1.5), (0.7, 1.62), (0.6, 1.6), (0.0, 1.45)], "gold", kind="gold", sides=18)
    p.torus((0, 1.6, 0), 0.66, 0.04, "lapis", kind="glaze", seg=18, sides=4)
    for i in range(6):
        a = TAU * i / 6
        p.ball((math.cos(a) * 0.62, 1.38, math.sin(a) * 0.62), 0.06, "faience", kind="glaze", seg=6, rings=4)
        p.box((math.cos(a) * 0.5, 0.25, math.sin(a) * 0.5), (0.08, 0.12, 0.08), "lapis", kind="glaze")
    p.build(root)
    f = Part("flame", (0, 1.6, 0))
    f.lathe([(0.5, 1.55), (0.42, 1.9), (0.25, 2.3), (0.0, 2.75)], "#ffb43a", kind="glow", sides=10)
    f.lathe([(0.28, 1.6), (0.22, 1.85), (0.1, 2.15), (0.0, 2.35)], "#fff0b0", kind="glow", sides=8)
    f.build(root)
    export("architecture/solar_brazier.glb")


@model("architecture")
def column_lotus():
    root = node("column_lotus")
    p = Part("column")
    p.lathe([(0, 0), (0.85, 0), (0.85, 0.2), (0.75, 0.4), (0.62, 0.45), (0, 0.45)], "sandstone", sides=14)
    p.lathe([(0.62, 0.45), (0.58, 3.0), (0.55, 5.6), (0, 5.6)], "limestone", sides=14)
    for y, c in ((1.2, "faience"), (2.4, "lapis"), (3.6, "faience"), (5.3, "gold")):
        p.lathe([(0.6 - y * 0.005, y - 0.07), (0.61 - y * 0.005, y + 0.07)], c, kind="gold" if c == "gold" else "glaze", sides=14)
    # lotus capital: flaring cup with petals
    p.lathe([(0.55, 5.55), (0.75, 5.9), (0.95, 6.35), (0.97, 6.5), (0, 6.5)], "sandstone", sides=14)
    for i in range(8):
        a = TAU * i / 8
        p.wedge((math.cos(a) * 0.6, 5.6, math.sin(a) * 0.6), (math.cos(a) * 1.0, 6.45, math.sin(a) * 1.0), 0.12, "faience", kind="glaze", sides=4)
    p.cyl((0, 6.56, 0), 0.92, 0.12, "gold", kind="gold", sides=14)
    p.box((0, 6.85, 0), (1.6, 0.45, 1.6), "limestone")
    p.box((0, 6.85, 0.81), (1.2, 0.2, 0.02), "lapis", kind="glaze")
    for side in (0, math.pi):
        def place(u, v, side=side):
            a = side + (u - 0.5) * 0.5
            r = 0.6 - (1.6 + v * 3.2) * 0.0105
            return (math.sin(a) * r, 1.6 + (1 - v) * 3.2 * 0.92 + 0.1, math.cos(a) * r, a)
        glyph_field(p, place, 2, 7, 0.32, f"col{side}")
    p.build(root)
    export("architecture/column_lotus.glb")


@model("architecture")
def column_broken():
    root = node("column_broken")
    p = Part("column")
    p.lathe([(0, 0), (0.85, 0), (0.85, 0.2), (0.75, 0.4), (0.62, 0.45), (0, 0.45)], "sandstone", sides=14)
    p.lathe([(0.62, 0.45), (0.6, 2.3), (0.5, 2.55), (0.3, 2.75), (0.0, 2.7)], "limestone", sides=14)
    p.lathe([(0.6, 1.13), (0.61, 1.27)], "faience", kind="glaze", sides=14)
    p.tube((1.1, 0.55, 0.5), (2.2, 0.55, 0.9), 0.55, "limestone", sides=14)
    p.lathe([(0.56, 0), (0.56, 0.14)], "lapis", kind="glaze", sides=14, centre=(1.6, 0.0, 0.7))
    for x, z, r in ((-0.9, 0.7, 0.18), (1.0, -0.8, 0.25), (-0.4, -1.0, 0.14)):
        p.ball((x, r * 0.6, z), (r, r * 0.7, r * 1.2), "limestone", seg=6, rings=4)
    p.build(root)
    export("architecture/column_broken.glb")


@model("architecture")
def obelisk():
    root = node("obelisk")
    p = Part("obelisk")
    p.box((0, 0.25, 0), (1.5, 0.5, 1.5), "sandstone", bevel=0.03)
    p.tube((0, 0.5, 0), (0, 6.5, 0), 0.62, "limestone", r2=0.42, sides=4, smooth=False)
    p.tube((0, 6.5, 0), (0, 7.3, 0), 0.42, "gold", kind="gold", r2=0.001, sides=4, smooth=False)
    for f in range(4):
        a = f * math.pi / 2
        def place(u, v, a=a):
            y = 1.2 + (1 - v) * 4.6
            d = (0.62 - (y - 0.5) / 6.0 * 0.2) * 0.707 + 0.006
            return (math.sin(a) * d, y, math.cos(a) * d, a)
        glyph_field(p, place, 1, 9, 0.34, f"ob{f}")
    p.build(root)
    export("architecture/obelisk.glb")


@model("architecture")
def gate_pylon():
    root = node("gate_pylon")
    p = Part("pylon")
    for s in (-1, 1):
        p.tube((s * 4.2, 0, 0), (s * 4.2, 9, 0), 2.6, "limestone", r2=2.1, sides=4, smooth=False)
        p.box((s * 4.2, 9.2, 0), (3.4, 0.5, 2.6), "sandstone", bevel=0.05)
        p.box((s * 4.2, 6.5, 1.5), (2.6, 1.3, 0.1), "lapis", kind="glaze")
        p.box((s * 4.2, 7.4, 1.45), (2.2, 0.3, 0.1), "gold", kind="gold")
        p.ball((s * 4.2, 6.5, 1.56), (0.5, 0.5, 0.05), "sun", kind="glow", seg=12, rings=8)
        for x in (-0.6, 0.6):
            p.box((s * 4.2 + x, 3.5, 1.7), (0.3, 7, 0.1), "faience", kind="glaze")
        def place(u, v, s=s):
            y = 0.9 + (1 - v) * 4.6
            front = (2.6 - 0.5 * y / 9) * 0.7071 + 0.012   # the battered face leans back as it rises
            return (s * 4.2 + (-1.05, -0.25, 0.25, 1.05)[min(3, int(u * 4))], y, front, 0)
        glyph_field(p, place, 4, 7, 0.42, f"py{s}", depth=0.03)
    p.box((0, 7.6, 0), (4.6, 1.4, 3), "sandstone", bevel=0.05)
    p.box((0, 7.6, 1.52), (2.2, 0.7, 0.05), "gold", kind="gold")
    for x in (-1, 1):
        p.wedge((x * 0.6, 7.6, 1.55), (x * 1.4, 7.6, 1.55), 0.25, "lapis", kind="glaze", sides=4)
    p.build(root)
    door = node("door", root, (0, 0, 0))
    for nm, x in (("leafL", -1.1), ("leafR", 1.1)):
        d = Part(nm, (x, 3.4, 0))
        d.box((x, 3.4, 0), (2.2, 6.8, 0.3), "gold", kind="gold")
        for k in range(4):
            d.box((x, 1.2 + k * 1.6, 0.16), (1.8, 0.1, 0.04), "golddeep", kind="gold")
        d.ball((x * 0.5, 3.4, 0.18), 0.12, "lapis", kind="glaze", seg=8, rings=6)
        d.build(door)
    export("architecture/gate_pylon.glb")


@model("architecture")
def wall_block():
    root = node("wall_block")
    p = Part("wall")
    p.box((0, 1.5, 0), (4, 3, 1), "limestone")
    p.box((0, 3.1, 0), (4.1, 0.25, 1.1), "sandstone")
    p.box((0, 2.2, 0.51), (3.4, 0.3, 0.05), "lapis", kind="glaze")
    p.build(root)
    export("architecture/wall_block.glb")


@model("architecture")
def confession_altar():
    root = node("confession_altar")
    p = Part("altar")
    p.box((0, 0.45, 0), (1.0, 0.9, 0.7), "alabaster", kind="glaze", bevel=0.03)
    p.box((0, 0.96, 0), (1.15, 0.12, 0.85), "gold", kind="gold", bevel=0.02)
    p.box((0, 0.5, 0.36), (0.7, 0.5, 0.02), "limestone")
    glyph_field(p, lambda u, v: (-0.27 + u * 0.54, 0.35 + (1 - v) * 0.36, 0.375, 0), 4, 2, 0.13, "altar", depth=0.008)
    # the feather of Ma'at standing on the altar
    p.tube((0.0, 1.02, -0.2), (0.06, 1.62, -0.2), 0.012, "gold", kind="gold", sides=4)
    p.ball((0.04, 1.35, -0.2), (0.09, 0.27, 0.015), "white", kind="cloth", seg=8, rings=8)
    p.build(root)
    f = Part("flame", (0, 1.05, 0.15))
    f.lathe([(0.12, 1.02), (0.1, 1.12), (0.05, 1.22), (0, 1.32)], "#ffe08a", kind="glow", sides=8, centre=(0, 0, 0.15))
    f.build(root)
    export("architecture/confession_altar.glb")


@model("architecture")
def golden_scales():
    root = node("golden_scales")
    p = Part("stand")
    p.box((0, 0.15, 0), (1.6, 0.3, 1.6), "alabaster", kind="glaze", bevel=0.03)
    p.lathe([(0.2, 0.3), (0.14, 0.6), (0.12, 3.6), (0.16, 3.7), (0, 3.7)], "gold", kind="gold", sides=12)
    p.torus((0, 4.05, 0), 0.22, 0.045, "gold", kind="gold", seg=14, sides=5, axis="z")
    p.wedge((0, 4.2, 0), (0, 4.6, 0), 0.1, "gold", kind="gold", sides=6)
    # Ma'at's feather crowns the post
    p.ball((0, 4.85, 0), (0.08, 0.28, 0.015), "white", kind="cloth", seg=8, rings=8)
    p.build(root)
    beam = Part("beam", (0, 3.9, 0))
    beam.tube((-1.8, 3.9, 0), (1.8, 3.9, 0), 0.06, "gold", kind="gold", sides=6)
    for x in (-1.8, 1.8):
        beam.ball((x, 3.9, 0), 0.08, "lapis", kind="glaze", seg=8, rings=6)
    bo = beam.build(root)
    for nm, x in (("panL", -1.7), ("panR", 1.7)):
        pan = Part(nm, (x, 3.9, 0))
        for k in range(3):
            a = TAU * k / 3
            pan.tube((x, 3.9, 0), (x + math.cos(a) * 0.4, 2.42, math.sin(a) * 0.4), 0.012, "gold", kind="gold", sides=4)
        pan.lathe([(0.0, 2.3), (0.35, 2.33), (0.5, 2.42), (0.52, 2.45)], "gold", kind="gold", sides=18, centre=(x, 0, 0))
        po = pan.build(bo)
        node("seat", po, (x, 2.42, 0))
    export("architecture/golden_scales.glb")


@model("architecture")
def canopic_jar():
    root = node("canopic_jar")
    p = Part("jar")
    p.lathe([(0, 0), (0.12, 0.0), (0.17, 0.1), (0.18, 0.28), (0.14, 0.42), (0.15, 0.44), (0, 0.44)], "alabaster", kind="glaze", sides=14)
    p.cyl((0, 0.44, 0), 0.16, 0.04, "gold", kind="gold", sides=14)
    p.ball((0, 0.54, 0), (0.12, 0.12, 0.12), "faience", kind="glaze", seg=10, rings=8)
    p.box((0, 0.24, 0.17), (0.08, 0.14, 0.02), "lapis", kind="glaze")
    p.build(root)
    export("architecture/canopic_jar.glb")


@model("architecture")
def heart_scarab():
    root = node("heart_scarab")
    p = Part("scarab")
    p.ball((0, 0.12, -0.02), (0.18, 0.1, 0.24), "lapis", kind="glaze", seg=12, rings=8)
    p.ball((0, 0.1, 0.22), (0.1, 0.07, 0.08), "lapis", kind="glaze", seg=10, rings=6)
    p.box((0, 0.2, -0.02), (0.012, 0.02, 0.4), "gold", kind="gold")
    p.box((0, 0.17, 0.14), (0.3, 0.015, 0.012), "gold", kind="gold")
    p.torus((0, 0.05, 0), 0.24, 0.018, "gold", kind="gold", seg=16, sides=4)
    for x in (-1, 1):
        for k in range(3):
            p.tube((x * 0.12, 0.06, -0.12 + k * 0.12), (x * 0.24, 0.0, -0.16 + k * 0.14), 0.012, "gold", kind="gold", sides=4)
    p.build(root)
    export("architecture/heart_scarab.glb")


@model("architecture")
def palm_tree():
    root = node("palm_tree")
    p = Part("palm")
    prev = (0, 0, 0)
    for i in range(1, 8):
        c = (math.sin(i * 0.35) * 0.12 * i * 0.3, i * 0.95, 0)
        p.tube(prev, c, 0.22 - i * 0.012, "#8a6a3e", r2=0.2 - i * 0.012, sides=7, smooth=False)
        prev = c
    top = prev
    for i in range(10):
        a = TAU * i / 10
        mid = (top[0] + math.cos(a) * 1.1, top[1] + 0.25, top[2] + math.sin(a) * 1.1)
        tip = (top[0] + math.cos(a) * 2.2, top[1] - 0.6, top[2] + math.sin(a) * 2.2)
        p.tube(top, mid, 0.18, "#5e9a3e", r2=0.16, sides=3, smooth=False)
        p.tube(mid, tip, 0.16, "#4f8a36", r2=0.02, sides=3, smooth=False)
    for k in range(4):
        a = TAU * k / 4 + 0.3
        p.ball((top[0] + math.cos(a) * 0.2, top[1] - 0.2, top[2] + math.sin(a) * 0.2), 0.1, "#7a3a1a", seg=6, rings=4)
    p.build(root)
    export("architecture/palm_tree.glb")


@model("architecture")
def sphinx_statue():
    root = node("sphinx_statue")
    p = Part("sphinx")
    p.box((0, 0.5, 0), (2.4, 1.0, 5.2), "sandstone", bevel=0.04)
    p.ball((0, 1.6, -0.9), (1.0, 0.75, 1.7), "sand", seg=14, rings=8)
    for x in (-1, 1):
        p.box((x * 0.62, 1.2, 1.4), (0.5, 0.42, 2.0), "sand", bevel=0.05)
        p.ball((x * 0.62, 1.15, 2.42), (0.26, 0.2, 0.18), "sand", seg=8, rings=6)
        p.box((x * 0.5, 2.3, 0.7), (0.42, 0.95, 0.3), "lapis", kind="glaze")
        for k in range(4):
            p.box((x * 0.5, 2.0 + k * 0.22, 0.86), (0.43, 0.05, 0.02), "gold", kind="gold")
    p.ball((0, 2.65, 0.8), (0.5, 0.58, 0.5), "sand", seg=12, rings=10)
    p.box((0, 2.85, 0.65), (1.1, 0.75, 0.85), "lapis", kind="glaze", bevel=0.03)
    for k in range(5):
        p.box((0, 2.6 + k * 0.13, 1.08), (1.12, 0.04, 0.02), "gold", kind="gold")
    p.cyl((0, 3.3, 1.05), 0.06, 0.25, "gold", kind="gold", sides=6)
    p.box((0, 2.25, 1.25), (0.1, 0.3, 0.1), "lapis", kind="glaze")
    p.build(root)
    export("architecture/sphinx_statue.glb")


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 2:]
    for name, (cat, fn) in MODELS.items():
        if args and name not in args:
            continue
        reset()
        fn()
        print(f"built {cat}/{name}")

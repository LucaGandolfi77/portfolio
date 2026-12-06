"""CLESSIDRA: creatures of the Still Sea and the Sand Sexton boss.

    blender -b --factory-startup --python games/clessidra/blender/enemies.py -- [names...]

Outputs (4x the GBA size):
    art/enemy/<name>_<pose>.png   256x256 -> 64x64   (idle0 idle1 windup strike hurt)
    art/boss/sexton_<pose>.png    512x512 -> 128x128
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from common import ART, argv, ball, box, empty, ortho_cam, render, reset, sun, toon, torus, tube  # noqa: E402

R = math.radians
POSES = ("idle0", "idle1", "windup", "strike", "hurt")


def setp(o, loc=None, rot=None):
    if loc is not None:
        o.location = loc
    if rot is not None:
        o.rotation_euler = tuple(R(a) for a in rot)


def crab():
    """Scheggione: a crab whose shell is made of old caravan glass."""
    root = empty("root")
    shell = toon("9a7a52")
    glass = toon("8fe6f0", 0.35)
    body = ball((0, 0, 0.55), (0.85, 0.65, 0.42), shell)
    body.parent = root
    belly = ball((0, -0.05, 0.38), (0.6, 0.5, 0.22), toon("d8fbff", 0.6))
    belly.parent = root
    for i, (x, y, h) in enumerate(((-0.4, 0.1, 0.5), (0.0, 0.2, 0.7), (0.35, 0.05, 0.55), (0.1, -0.25, 0.4),
                                   (-0.15, 0.35, 0.45))):
        c = tube((x, y, 0.8), (x * 1.3, y * 1.2, 0.8 + h), 0.14, 0.0, glass, verts=5, smooth=False)
        c.parent = root
    for side in (-1, 1):
        st = tube((0.18 * side, -0.45, 0.8), (0.22 * side, -0.55, 1.15), 0.03, 0.03, shell)
        st.parent = root
        e = ball((0.22 * side, -0.56, 1.18), 0.08, toon("1a1420", 1.0))
        e.parent = root
        for j in range(3):
            lg = tube((0.6 * side, -0.2 + j * 0.3, 0.45), (1.05 * side, -0.25 + j * 0.35, 0.0), 0.05, 0.03, shell)
            lg.parent = root
    claws = []
    for side in (-1, 1):
        piv = empty(f"claw{side}", (0.7 * side, -0.5, 0.6), root)
        arm = tube((0, 0, 0), (0.15 * side, -0.45, 0.25), 0.08, 0.07, shell)
        arm.parent = piv
        arm.location = (0.075 * side, -0.225, 0.125)
        top = ball((0.2 * side, -0.75, 0.38), (0.2, 0.32, 0.12), glass)
        top.parent = piv
        bot = ball((0.2 * side, -0.72, 0.2), (0.16, 0.28, 0.09), shell)
        bot.parent = piv
        claws.append(piv)

    def pose(p):
        sq = {"idle0": 0, "idle1": 0.04, "windup": -0.05, "strike": 0.0, "hurt": 0.0}[p]
        root.location = (0, 0, -sq)
        root.rotation_euler = (0, 0, 0)
        for c in claws:
            c.rotation_euler = (0, 0, 0)
        if p == "windup":
            for c in claws:
                c.rotation_euler = (R(-55), 0, 0)
        elif p == "strike":
            root.location = (0, -0.3, 0)
            for c in claws:
                c.rotation_euler = (R(35), 0, 0)
        elif p == "hurt":
            root.rotation_euler = (R(-12), R(10), 0)
    return pose


def bellows_bird():
    """Mantice: a bird whose chest is a forge bellows; the bronze beak is armour, the air sac is weak."""
    root = empty("root")
    leather = toon("7a4a2e")
    body = empty("body", (0, 0, 1.0), root)
    for i in range(4):
        t = torus((0, 0.05 * i, 0.15 * i - 0.2), 0.5 - 0.06 * i, 0.12, leather)
        t.parent = body
    core = ball((0, 0.05, 0.0), (0.45, 0.5, 0.45), toon("9a6040"))
    core.parent = body
    sac = ball((0, -0.42, -0.1), (0.3, 0.18, 0.28), toon("f0a0a8", 0.25))
    sac.parent = body
    head = ball((0, -0.25, 0.55), 0.3, leather)
    head.parent = body
    beak = tube((0, -0.45, 0.55), (0, -1.05, 0.48), 0.13, 0.0, toon("c89a3a", 0.15), verts=12)
    beak.parent = body
    for side in (-1, 1):
        e = ball((0.16 * side, -0.48, 0.65), 0.06, toon("ffcf4a", 1.0))
        e.parent = body
    wings = []
    for side in (-1, 1):
        piv = empty(f"w{side}", (0.4 * side, 0.1, 0.25), body)
        w = box((0.55 * side, 0.15, 0.0), (0.55, 0.3, 0.04), leather, rot=(0, R(8 * side), 0))
        w.parent = piv
        for j in range(3):
            f = box((0.9 * side, -0.05 + 0.18 * j, -0.05), (0.35, 0.07, 0.03), toon("5a3220"))
            f.parent = piv
        wings.append((piv, side))
    tail = tube((0, 0.45, -0.1), (0, 0.95, 0.15), 0.1, 0.25, toon("5a3220"), verts=8)
    tail.parent = body
    for side in (-1, 1):
        lg = tube((0.15 * side, 0, -0.4), (0.2 * side, -0.05, -0.95), 0.04, 0.03, toon("c89a3a"))
        lg.parent = body

    def pose(p):
        flap = {"idle0": 25, "idle1": -20, "windup": 60, "strike": -40, "hurt": 10}[p]
        for piv, side in wings:
            piv.rotation_euler = (0, R(-flap * side), 0)
        body.location = (0, 0, 1.0 + (0.1 if p == "idle1" else 0) + (0.25 if p == "windup" else 0))
        body.rotation_euler = (R({"windup": -20, "strike": 35, "hurt": -25}.get(p, 0)), 0, 0)
        root.location = (0, -0.35 if p == "strike" else 0, -0.2 if p == "strike" else 0)
    return pose


def glass_lizard():
    """Fuso: a lizard of still-molten glass. Its tail has cooled and cracked: that is where it breaks."""
    root = empty("root")
    hot = toon("ff7a2a", 0.6)
    hot2 = toon("ffb04a", 0.9)
    segs = []
    for i in range(5):
        s = ball((0, 0.32 * i - 0.2, 0.42 - 0.03 * i), (0.36 - 0.03 * i, 0.3, 0.27 - 0.02 * i), hot)
        s.parent = root
        segs.append(s)
    head = empty("head", (0, -0.55, 0.5), root)
    ball((0, -0.12, 0.05), (0.33, 0.42, 0.24), hot2).parent = head
    jaw = empty("jaw", (0, -0.05, -0.05), head)
    ball((0, -0.25, -0.06), (0.26, 0.38, 0.1), hot).parent = jaw
    for side in (-1, 1):
        ball((0.2 * side, -0.25, 0.18), 0.07, toon("2a0a0a", 1.0)).parent = head
    tail = empty("tail", (0, 1.2, 0.3), root)
    cool = toon("8fb8c8", 0.2)
    crack = toon("3a3a4a", 1.0)
    for i in range(4):
        tb = ball((0.12 * i * i * 0.3, 0.25 * i, 0.05 * i), (0.2 - 0.04 * i, 0.2, 0.17 - 0.03 * i), cool)
        tb.parent = tail
    box((0.05, 0.3, 0.12), (0.18, 0.02, 0.02), crack, rot=(0, 0, R(30))).parent = tail
    for side in (-1, 1):
        for j in (0, 1):
            lg = tube((0.3 * side, 0.5 * j - 0.1, 0.35), (0.55 * side, 0.5 * j - 0.2, 0.0), 0.08, 0.06, hot)
            lg.parent = root
    for k in range(3):
        sp = tube((0, 0.3 * k - 0.1, 0.65), (0, 0.3 * k, 0.9), 0.07, 0.0, hot2, verts=6, smooth=False)
        sp.parent = root

    def pose(p):
        head.rotation_euler = (R({"windup": -25, "strike": 15, "hurt": -10}.get(p, 0)), 0, 0)
        jaw.rotation_euler = (R({"windup": 35, "strike": 5}.get(p, 0)), 0, 0)
        tail.rotation_euler = (R(5 if p == "idle1" else 0), 0, R({"idle1": 15, "windup": -30, "strike": 40}.get(p, 0)))
        root.location = (0, -0.35 if p == "strike" else 0, 0.0)
        root.rotation_euler = (0, R(12 if p == "hurt" else 0), 0)
    return pose


def lost_singer():
    """Cantore Perduto: the glass shape of someone taken long ago, still singing."""
    root = empty("root")
    g = toon("a8f0ff", 0.45)
    g2 = toon("e0fcff", 0.8)
    robe = tube((0, 0, 0.1), (0, 0, 1.3), 0.6, 0.3, g, verts=8, smooth=False)
    robe.parent = root
    head = empty("head", (0, 0, 1.6), root)
    ball((0, 0, 0), (0.36, 0.34, 0.4), g2).parent = head
    mouth = ball((0, -0.32, -0.08), (0.11, 0.05, 0.15), toon("1a3a5a", 1.0))
    mouth.parent = head
    for side in (-1, 1):
        ball((0.13 * side, -0.31, 0.08), (0.06, 0.03, 0.04), toon("1a3a5a", 1.0)).parent = head
    arms = []
    for side in (-1, 1):
        piv = empty(f"a{side}", (0.32 * side, 0, 1.2), root)
        tube((0, 0, 0), (0.1 * side, -0.1, -0.6), 0.09, 0.05, g).parent = piv
        bpy.context.object.location = (0.05 * side, -0.05, -0.3)
        arms.append((piv, side))
    for i in range(6):
        a = i / 6 * math.tau
        sh = tube((math.cos(a) * 0.55, math.sin(a) * 0.55, 0.1), (math.cos(a) * 0.8, math.sin(a) * 0.8, -0.05),
                  0.06, 0.0, g2, verts=4, smooth=False)
        sh.parent = root
    notes = []
    for i in range(3):
        n = ball((0.25 * i - 0.25, -0.7, 1.9 + 0.2 * (i % 2)), 0.07, toon("ffe9a8", 1.0))
        n.parent = root
        notes.append(n)

    def pose(p):
        lift = {"idle0": 0, "idle1": 0.1, "windup": 0.2, "strike": 0.0, "hurt": -0.05}[p]
        root.location = (0, -0.3 if p == "strike" else 0, lift)
        for piv, side in arms:
            piv.rotation_euler = (R({"windup": -150, "strike": -80, "hurt": 30}.get(p, -20)), R(20 * side), 0)
        head.rotation_euler = (R({"windup": -25, "strike": 10, "hurt": -20}.get(p, 0)), 0, 0)
        for n in notes:
            n.hide_render = p in ("hurt", "idle1")
    return pose


def sexton(cracked=False):
    """Il Sagrestano di Sabbia: a hooded giant of sand who rings a cracked bell."""
    root = empty("root")
    sand = toon("c8a060")
    sand_d = toon("9a7440")
    robe = tube((0, 0, 0.0), (0, 0, 2.2), 1.2, 0.55, sand, verts=10, smooth=False)
    robe.parent = root
    for i in range(7):
        a = i / 7 * math.tau
        fold = tube((math.cos(a) * 1.0, math.sin(a) * 1.0, 0.0), (math.cos(a) * 0.5, math.sin(a) * 0.5, 2.0),
                    0.16, 0.05, sand_d, verts=6)
        fold.parent = root
    hood = empty("hood", (0, 0, 2.45), root)
    ball((0, 0.05, 0.1), (0.62, 0.6, 0.7), sand).parent = hood
    ball((0, -0.34, 0.0), (0.42, 0.25, 0.48), toon("1a120c", 1.0)).parent = hood
    for side in (-1, 1):
        ball((0.16 * side, -0.52, 0.06), (0.08, 0.04, 0.05), toon("7ff8ff", 1.0)).parent = hood
    # free arm (left)
    larm = empty("larm", (0.75, -0.1, 1.9), root)
    tube((0, 0, 0), (0.3, -0.25, -0.9), 0.22, 0.16, sand).parent = larm
    bpy.context.object.location = (0.15, -0.125, -0.45)
    ball((0.33, -0.3, -1.0), 0.22, sand_d).parent = larm
    # bell arm (right on screen = towards camera side)
    rarm = empty("rarm", (-0.75, -0.1, 1.9), root)
    tube((0, 0, 0), (-0.2, -0.75, -0.1), 0.22, 0.16, sand).parent = rarm
    bpy.context.object.location = (-0.1, -0.375, -0.05)
    bell = empty("bell", (-0.25, -0.95, -0.15), rarm)
    bronze = toon("b07a2a", 0.1)
    tube((0, 0, 0.1), (0, 0, -0.25), 0.08, 0.08, sand_d).parent = bell
    body = tube((0, 0, -0.2), (0, 0, -1.15), 0.32, 0.72, bronze, verts=24)
    body.parent = bell
    torus((0, 0, -1.15), 0.7, 0.07, toon("7a4a12")).parent = bell
    if cracked:
        dark = toon("2a1408", 1.0)
        glow = toon("7ff8ff", 1.0)
        box((-0.2, -0.5, -0.7), (0.03, 0.02, 0.35), dark, rot=(0, R(20), 0)).parent = bell
        box((-0.1, -0.55, -0.9), (0.02, 0.02, 0.25), glow, rot=(0, R(-35), 0)).parent = bell
        box((0.15, -0.55, -0.6), (0.02, 0.02, 0.22), dark, rot=(0, R(50), 0)).parent = bell
    clap = empty("clap", (0, 0, -0.6), bell)
    tube((0, 0, 0), (0, 0, -0.75), 0.04, 0.04, toon("4a2a10")).parent = clap
    ball((0, 0, -0.8), 0.17, toon("ff9a3a", 0.5)).parent = clap
    for i in range(10):
        a = i * 2.39
        sd = ball((math.cos(a) * 1.3, math.sin(a) * 1.3 - 0.3, 0.1 + (i % 3) * 0.08), 0.1 + 0.05 * (i % 3), sand_d)
        sd.parent = root

    def pose(p):
        rarm.rotation_euler = (R({"windup": -70, "strike": 30, "hurt": 20, "idle1": -8}.get(p, 0)), 0,
                               R({"windup": 25, "strike": -20}.get(p, 0)))
        bell.rotation_euler = (R({"windup": 30, "strike": -40, "idle1": 10, "hurt": 15}.get(p, 0)), 0, 0)
        clap.rotation_euler = (R({"windup": -20, "strike": 35, "idle1": -12}.get(p, 0)), 0, 0)
        larm.rotation_euler = (R({"windup": -40, "strike": 25, "hurt": 40}.get(p, 0)), 0, 0)
        hood.rotation_euler = (R({"windup": -15, "strike": 20, "hurt": -25}.get(p, 0)), 0, 0)
        root.location = (0, -0.25 if p == "strike" else 0, 0.05 if p == "idle1" else 0)
        root.rotation_euler = (R(-6 if p == "hurt" else 0), 0, 0)
    return pose


# ---------------------------------------------------------------- Acts II and III

def lucerna():
    """Lucerna: a moth whose body is a caravan lantern still burning."""
    root = empty("root")
    glass = toon("bff4ff", 0.4)
    frame = toon("4a3a2a")
    body = empty("body", (0, 0, 1.0), root)
    ball((0, 0, 0), (0.28, 0.28, 0.4), glass).parent = body
    ball((0, 0, 0), (0.17, 0.17, 0.24), toon("ffd070", 1.0)).parent = body
    tube((0, 0, 0.38), (0, 0, 0.5), 0.2, 0.12, frame).parent = body
    tube((0, 0, -0.38), (0, 0, -0.48), 0.2, 0.14, frame).parent = body
    for side in (-1, 1):
        tube((0.08 * side, -0.1, 0.5), (0.25 * side, -0.35, 0.85), 0.015, 0.01, frame).parent = body
        ball((0.25 * side, -0.35, 0.86), 0.04, toon("ffd070", 1.0)).parent = body
    wings = []
    for side in (-1, 1):
        for up in (0, 1):
            piv = empty(f"w{side}{up}", (0.2 * side, 0.05, 0.12 - 0.3 * up), body)
            w = ball((0.45 * side, 0.1, 0.15 - 0.1 * up), (0.5, 0.05, 0.32 - 0.08 * up),
                     toon("e8d8b0" if up == 0 else "c8b890", 0.3))
            w.parent = piv
            ball((0.5 * side, 0.08, 0.15 - 0.1 * up), (0.12, 0.06, 0.1), toon("8a5a2a")).parent = piv
            wings.append((piv, side, up))

    def pose(p):
        flap = {"idle0": 10, "idle1": -25, "windup": 45, "strike": -40, "hurt": 5}[p]
        for piv, side, up in wings:
            piv.rotation_euler = (0, R(flap * side * (1 if up == 0 else 0.7)), 0)
        body.location = (0, -0.35 if p == "strike" else 0, 1.0 + {"idle1": 0.1, "windup": 0.25, "hurt": -0.1}.get(p, 0))
        body.rotation_euler = (R({"strike": 30, "windup": -20, "hurt": -25}.get(p, 0)), 0, 0)
    return pose


def risucchio():
    """Risucchio: a sand worm with a ring of glass teeth, rising from a whirl."""
    root = empty("root")
    sand = toon("c8a060")
    dark = toon("8a6a38")
    mound = ball((0, 0, 0.0), (0.9, 0.9, 0.25), dark)
    mound.parent = root
    segs = []
    for i in range(5):
        sg = ball((0, 0, 0), (0.36 - i * 0.02, 0.36 - i * 0.02, 0.24), sand if i % 2 == 0 else dark)
        sg.parent = root
        segs.append(sg)
    head = empty("head", (0, 0, 1.4), root)
    ball((0, 0, 0), (0.4, 0.4, 0.3), sand).parent = head
    ball((0, -0.3, 0.0), (0.26, 0.1, 0.22), toon("1a0c06", 1.0)).parent = head
    for i in range(8):
        a = i / 8 * math.tau
        tube((math.cos(a) * 0.24, -0.36, math.sin(a) * 0.2), (math.cos(a) * 0.12, -0.44, math.sin(a) * 0.1),
             0.05, 0.0, toon("d8f8ff", 0.5), verts=4, smooth=False).parent = head
    ball((0, -0.32, 0.0), 0.06, toon("ffd070", 1.0)).parent = head

    def pose(p):
        rise = {"idle0": 1.0, "idle1": 0.92, "windup": 1.15, "strike": 0.9, "hurt": 0.8}[p]
        lean = {"windup": -18, "strike": 38, "hurt": -15}.get(p, 0)
        for i, sg in enumerate(segs):
            t = (i + 1) / 6
            sg.location = (0, -math.sin(R(lean)) * t * 1.3 * rise, t * 1.3 * rise)
        head.location = (0, -math.sin(R(lean)) * 1.4 * rise, 1.45 * rise)
        head.rotation_euler = (R(lean), 0, 0)
    return pose


def bilancia():
    """Bilancia: a golem of salt blocks holding up the Council's scales."""
    root = empty("root")
    salt = toon("ece8dc")
    salt_d = toon("c8c4b4")
    bronze = toon("b07a2a", 0.1)
    for i, (x, z, s) in enumerate(((0, 0.45, 0.45), (0, 1.15, 0.4), (-0.12, 1.7, 0.28))):
        box((x, 0, z), (s, s * 0.8, s * 0.8), salt if i % 2 == 0 else salt_d, rot=(0, 0, R(8 * i)), bevel=0.05)
    for side in (-1, 1):
        box((0.3 * side, 0, 0.1), (0.15, 0.2, 0.15), salt_d, bevel=0.03)
    ball((0.0, -0.3, 1.75), (0.06, 0.04, 0.06), toon("7ff8ff", 1.0))
    arms = empty("arms", (0, 0, 1.4), root)
    for side in (-1, 1):
        tube((0.45 * side, 0, 0), (0.45 * side, -0.1, 0.8), 0.1, 0.08, salt_d).parent = arms
    beam = empty("beam", (0, -0.1, 0.85), arms)
    tube((-0.9, 0, 0), (0.9, 0, 0), 0.05, 0.05, bronze).parent = beam
    ball((0, 0, 0), 0.12, toon("ffd070", 0.6)).parent = beam
    for side in (-1, 1):
        tube((0.85 * side, 0, 0), (0.85 * side, 0, -0.45), 0.012, 0.012, bronze).parent = beam
        tube((0.85 * side, 0, -0.45), (0.85 * side, 0, -0.55), 0.28, 0.2, bronze, verts=16).parent = beam
        ball((0.85 * side, 0, -0.42), (0.18, 0.18, 0.08), salt).parent = beam

    def pose(p):
        arms.rotation_euler = (R({"windup": -35, "strike": 40, "hurt": 15}.get(p, 0)), 0, 0)
        beam.rotation_euler = (0, R({"idle0": 8, "idle1": -8, "windup": 20, "strike": -25, "hurt": 15}[p]), 0)
        root.location = (0, -0.25 if p == "strike" else 0, 0)
        root.rotation_euler = (R(-8 if p == "hurt" else 0), 0, 0)
    return pose


def ingranaggio():
    """Ingranaggio: a bronze wheel with a glass eye, one of the Hourglass's keepers."""
    root = empty("root")
    bronze = toon("b07a2a", 0.15)
    dark = toon("5a3a1a")
    wheel = empty("wheel", (0, 0, 0.75), root)
    torus((0, 0, 0), 0.6, 0.12, bronze, rot=(R(90), 0, 0)).parent = wheel
    for i in range(10):
        a = i / 10 * math.tau
        box((math.cos(a) * 0.75, 0, math.sin(a) * 0.75), (0.08, 0.1, 0.08), bronze, rot=(0, -a, 0)).parent = wheel
    for i in range(4):
        a = i / 4 * math.tau
        tube((0, 0, 0), (math.cos(a) * 0.55, 0, math.sin(a) * 0.55), 0.05, 0.05, dark).parent = wheel
    dome = ball((0, -0.05, 0.75), (0.3, 0.3, 0.3), toon("bff4ff", 0.45))
    dome.parent = root
    ball((0, -0.3, 0.75), (0.1, 0.05, 0.1), toon("ff6a3a", 1.0)).parent = root
    arms = []
    for side in (-1, 1):
        piv = empty(f"a{side}", (0.4 * side, -0.1, 1.2), root)
        tube((0, 0, 0), (0.4 * side, -0.3, 0.3), 0.06, 0.05, dark).parent = piv
        ball((0.42 * side, -0.32, 0.32), 0.12, bronze).parent = piv
        arms.append((piv, side))

    def pose(p):
        wheel.rotation_euler = (0, R({"idle0": 0, "idle1": 18, "windup": -30, "strike": 60, "hurt": 10}[p]), 0)
        for piv, side in arms:
            piv.rotation_euler = (R({"windup": -60, "strike": 50, "hurt": 30}.get(p, 0)), 0, R(10 * side))
        root.location = (0, -0.35 if p == "strike" else 0, 0.05 if p == "idle1" else 0)
    return pose


def eco():
    """Eco: what is left of a voice, a glass ghost that sings one note."""
    root = empty("root")
    glass = toon("c8f4ff", 0.5)
    body = empty("body", (0, 0, 1.0), root)
    tube((0, 0, -0.9), (0, 0, 0.3), 0.05, 0.42, glass, verts=18).parent = body
    ball((0, 0, 0.45), (0.38, 0.36, 0.4), glass).parent = body
    for side in (-1, 1):
        ball((0.13 * side, -0.32, 0.5), (0.05, 0.03, 0.08), toon("1a1420", 1.0)).parent = body
    mouth = ball((0, -0.33, 0.3), (0.09, 0.03, 0.12), toon("ffe9a8", 1.0))
    mouth.parent = body
    arms = []
    for side in (-1, 1):
        piv = empty(f"a{side}", (0.3 * side, 0, 0.15), body)
        tube((0, 0, 0), (0.45 * side, -0.2, -0.3), 0.08, 0.03, glass).parent = piv
        arms.append((piv, side))
    notes = []
    for i in range(3):
        n = ball((0.3 * i - 0.3, -0.6, 1.75 + 0.15 * (i % 2)), 0.06, toon("ffe9a8", 1.0))
        n.parent = root
        notes.append(n)

    def pose(p):
        body.location = (0, -0.3 if p == "strike" else 0, 1.0 + {"idle1": 0.1, "windup": 0.2, "hurt": -0.05}.get(p, 0))
        mouth.scale = (0.09, 0.03, {"windup": 0.2, "strike": 0.22}.get(p, 0.12))
        for piv, side in arms:
            piv.rotation_euler = (R({"windup": -90, "strike": -40, "hurt": 40}.get(p, 0)), R(15 * side), 0)
        for n in notes:
            n.hide_render = p in ("hurt",)
    return pose


def gola(spent=False):
    """La Gola: the mouth of sand that sank the Lanterna; the ship's lantern still burns in its throat."""
    root = empty("root")
    sand = toon("c8a060")
    dark = toon("8a6a38")
    ball((0, 0.2, 0.0), (2.0, 1.6, 0.5), dark).parent = root
    head = empty("head", (0, 0, 1.2), root)
    ball((0, 0.2, 0.0), (1.4, 1.2, 1.25), sand).parent = head
    ball((0, -0.35, 0.0), (0.95, 0.9, 0.85), toon("1a0c06", 1.0)).parent = head
    for ring, (r, z) in enumerate(((0.95, 0.0), (0.7, 0.05))):
        for i in range(14):
            a = i / 14 * math.tau
            x, y = math.cos(a) * r, math.sin(a) * r * 0.9
            tube((x, -0.95 - ring * 0.1, y + z), (x * 0.7, -1.15 - ring * 0.1, (y + z) * 0.7), 0.1, 0.0,
                 toon("d8f8ff", 0.5), verts=4, smooth=False).parent = head
    lamp = empty("lamp", (0, -1.05, 0.15), head)
    tube((0, 0, 0.5), (0, 0, 0.1), 0.02, 0.02, toon("4a3a2a")).parent = lamp
    ball((0, 0, -0.05), (0.18, 0.18, 0.24), toon("bff4ff", 0.4) if not spent else toon("6a8a90")).parent = lamp
    if not spent:
        ball((0, 0, -0.05), (0.12, 0.12, 0.16), toon("ffd070", 1.0)).parent = lamp
        ball((0, 0, -0.05), (0.3, 0.3, 0.34), toon("ffb040", 0.6)).parent = lamp
    else:
        box((0.05, -0.15, -0.05), (0.02, 0.02, 0.15), toon("1a1420", 1.0), rot=(0, R(30), 0)).parent = lamp
    for i in range(8):
        a = i * 2.39
        ball((math.cos(a) * 1.9, math.sin(a) * 1.4, 0.2 + (i % 3) * 0.15), 0.12 + 0.05 * (i % 3), dark).parent = root
    for side in (-1, 1):
        ball((0.75 * side, -0.55, 1.0), (0.12, 0.06, 0.1), toon("7ff8ff", 1.0)).parent = head

    def pose(p):
        head.location = (0, -0.4 if p == "strike" else 0,
                         1.2 + {"idle1": -0.08, "windup": 0.35, "strike": -0.05, "hurt": -0.15}.get(p, 0))
        head.rotation_euler = (R({"windup": -18, "strike": 22, "hurt": -10}.get(p, 0)), 0, 0)
        sc = {"windup": 1.15, "strike": 0.95, "idle1": 1.03}.get(p, 1.0)
        head.scale = (sc, sc, sc)
    return pose


def rovescio(cracked=False):
    """Il Rovescio: the mechanism that turns the Hourglass, bronze arms and two bulbs of glass."""
    root = empty("root")
    bronze = toon("b07a2a", 0.15)
    dark = toon("5a3a1a")
    glass = toon("bff4ff", 0.35)
    core = empty("core", (0, 0, 1.9), root)
    ball((0, 0, 0.8), (0.75, 0.75, 0.8), glass).parent = core
    ball((0, 0, -0.8), (0.75, 0.75, 0.8), glass).parent = core
    ball((0, 0, 0.55), (0.73, 0.73, 0.42), toon("e8c060", 0.4)).parent = core
    ball((0, 0, -1.25), (0.66, 0.66, 0.3), toon("e8c060", 0.4)).parent = core
    tube((0, 0, 0.15), (0, 0, -1.1), 0.04, 0.02, toon("fff0a0", 1.0)).parent = core
    ball((0, -0.2, 0.0), (0.16, 0.1, 0.16), toon("ff6a3a", 1.0)).parent = core
    for z in (1.65, -1.65):
        box((0, 0, z), (0.95, 0.95, 0.08), bronze, bevel=0.03).parent = core
    for i in range(4):
        a = i / 4 * math.tau + 0.78
        tube((math.cos(a) * 0.85, math.sin(a) * 0.85, -1.65), (math.cos(a) * 0.85, math.sin(a) * 0.85, 1.65),
             0.06, 0.06, bronze).parent = core
    if cracked:
        for (x, z, rot) in ((-0.3, 0.9, 30), (0.25, -0.7, -40), (0.4, 0.6, 70), (-0.2, -0.95, -15)):
            box((x, -0.72, z), (0.025, 0.02, 0.3), toon("1a1420", 1.0), rot=(0, R(rot), 0)).parent = core
        for i in range(6):
            ball((0.2 * i - 0.5, -0.4, -1.8 - 0.1 * (i % 2)), 0.08, toon("e8c060", 0.4)).parent = root
    arms = []
    for side in (-1, 1):
        piv = empty(f"arm{side}", (1.0 * side, 0, 2.6), core)
        piv.location = (1.0 * side, 0, 0.7)
        tube((0, 0, 0), (0.7 * side, -0.4, -1.1), 0.1, 0.08, dark).parent = piv
        tube((0.7 * side, -0.4, -1.1), (0.75 * side, -0.6, -1.9), 0.04, 0.04, bronze).parent = piv
        ball((0.75 * side, -0.6, -2.0), (0.3, 0.12, 0.3), bronze).parent = piv
        arms.append((piv, side))

    def pose(p):
        core.location = (0, -0.3 if p == "strike" else 0, 1.9 + {"idle1": 0.08, "windup": 0.2}.get(p, 0))
        core.rotation_euler = (R({"hurt": -8, "strike": 10}.get(p, 0)), R({"idle1": 4, "windup": -8}.get(p, 0)), 0)
        for piv, side in arms:
            piv.rotation_euler = (R({"windup": -70, "strike": 45, "hurt": 25, "idle1": -10}.get(p, 0)), 0,
                                  R({"windup": 20, "strike": -10}.get(p, 0) * side))
    return pose


ENEMIES = {
    "crab": (crab, 3.0, 0.6),
    "bird": (bellows_bird, 3.2, 1.0),
    "lizard": (glass_lizard, 3.3, 0.5),
    "singer": (lost_singer, 3.0, 1.1),
    "lucerna": (lucerna, 3.0, 1.0),
    "risucchio": (risucchio, 3.4, 0.9),
    "bilancia": (bilancia, 3.6, 1.15),
    "ingranaggio": (ingranaggio, 3.0, 0.9),
    "eco": (eco, 3.0, 1.0),
}

BOSSES = {
    "sexton": (lambda: sexton(False), (0, -0.2, 1.75), 4.9),
    "sexton2": (lambda: sexton(True), (0, -0.2, 1.75), 4.9),
    "gola": (lambda: gola(False), (0, -0.3, 1.2), 4.6),
    "gola2": (lambda: gola(True), (0, -0.3, 1.2), 4.6),
    "rovescio": (lambda: rovescio(False), (0, -0.2, 1.9), 5.2),
    "rovescio2": (lambda: rovescio(True), (0, -0.2, 1.9), 5.2),
}


def main():
    names = argv() or list(ENEMIES) + list(BOSSES)
    for name in names:
        reset()
        sun()
        if name in BOSSES:
            build, target, scale = BOSSES[name]
            pose = build()
            ortho_cam(target=target, dist=30, elev=12, azim=55, scale=scale)
            for p in POSES:
                pose(p)
                bpy.context.view_layer.update()
                render(os.path.join(ART, "boss", f"{name}_{p}.png"), 512, 512)
            continue
        build, scale, tz = ENEMIES[name]
        pose = build()
        ortho_cam(target=(0, -0.1, tz), dist=30, elev=16, azim=55, scale=scale)
        for p in POSES:
            pose(p)
            bpy.context.view_layer.update()
            render(os.path.join(ART, "enemy", f"{name}_{p}.png"), 256, 256)


main()

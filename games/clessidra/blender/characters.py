"""CLESSIDRA: party members and NPCs, rendered for the field, the battles and the portraits.

    blender -b --factory-startup --python games/clessidra/blender/characters.py -- [names...]

Outputs (4x the GBA size; the converter shrinks, outlines and quantizes):
    art/field/<name>_<dir><frame>.png    64x128  -> 16x32  (dir: d, u, s; frame 0..2)
    art/battle/<name>_<pose>.png         128x128 -> 32x32
    art/portrait/<name>.png              256x256 -> 64x64
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from common import (ART, argv, ball, box, empty, ortho_cam, persp_cam, place_cam, render,  # noqa: E402
                    reset, sun, toon, torus, tube)

R = math.radians

CAST = {
    "tessa": dict(skin="e0a47c", hair="8c3a1e", style="bun", tunic="2a8c8c", apron="6b4428", pants="3b2f3a",
                  boots="4a2e1c", goggles=True, prop="pipe", height=1.0),
    "bruno": dict(skin="c98b63", hair="2b1d16", style="short", tunic="7a2433", apron=None, pants="2f3550",
                  boots="2b1d16", beard=True, prop="mallet", back="bell", height=1.12, wide=1.22),
    "nini": dict(skin="f0c8a0", hair="eeeadf", style="bob", tunic="d9a441", apron=None, pants="8a6a3a",
                 boots="6b4a2a", hood="c98a2e", prop="hourglass", height=0.86),
    "aurelio": dict(skin="d9a07a", hair="b8b8b8", style="bald", tunic="5a4a6a", apron="6b4428", pants="3b2f3a",
                    boots="3a2a20", beard=True, beard_col="cfcfcf", prop=None, height=0.98),
    "aurelio_glass": dict(skin="9fe8f0", hair="dff8ff", style="bald", tunic="7fd0e8", apron="5fb8d8",
                          pants="6fc0e0", boots="5fb0d0", beard=True, beard_col="e8ffff", prop=None, height=0.98,
                          glass=True),
    "ottavio": dict(skin="d8a07a", hair="6a5a4a", style="short", tunic="2a3a6a", apron=None, pants="3a3446",
                    boots="3a2a20", beard=True, beard_col="8a7a6a", prop="spyglass", height=1.05, half_glass=True),
    "bruno_glass": dict(skin="9fe8f0", hair="dff8ff", style="short", tunic="7fd0e8", apron=None, pants="6fc0e0",
                        boots="5fb0d0", beard=True, beard_col="e8ffff", prop="mallet", back="bell", height=1.12,
                        wide=1.22, glass=True),
    "bruno_sand": dict(skin="c8a060", hair="9a7440", style="short", tunic="b89050", apron=None, pants="9a7440",
                       boots="7a5a30", beard=True, beard_col="8a6a38", prop="mallet", back="bell", height=1.12,
                       wide=1.22, eyes="7ff8ff", cheek="a88050"),
    "carovaniere": dict(skin="b97a55", hair="3a2a1e", style="short", tunic="2f5f9a", apron=None, pants="3a3a4a",
                        boots="3a2a20", hood="2a4a7a", prop=None, height=1.0),
}


class Figure:
    def __init__(self, name, s):
        self.s = s
        self.name = name
        k = s.get("height", 1.0)
        w = s.get("wide", 1.0)
        glow = 0.25 if s.get("glass") else 0.0
        M = lambda c: toon(c, glow)  # noqa: E731
        self.root = empty("root")
        root = self.root
        skin, hair = M(s["skin"]), M(s["hair"])
        # legs
        self.hips = []
        G = toon("9fe8f0", 0.35)
        half = s.get("half_glass")
        for side in (-1, 1):
            hip = empty(f"hip{side}", (0.15 * side * w, 0, 0.55 * k), root)
            tube((0, 0, 0), (0, 0, -0.42 * k), 0.12 * w, 0.10 * w, G if half and side < 0 else M(s["pants"]))
            leg = bpy.context.object
            leg.parent = hip
            leg.location = (0, 0, -0.21 * k)
            boot = ball((0, -0.06, -0.47 * k), (0.13 * w, 0.19, 0.09), M(s["boots"]))
            boot.parent = hip
            self.hips.append(hip)
        # torso
        self.torso = empty("torso", (0, 0, 0.55 * k), root)
        t = tube((0, 0, 0), (0, 0, 0.62 * k), 0.36 * w, 0.24 * w, M(s["tunic"]), verts=20)
        t.parent = self.torso
        t.location = (0, 0, 0.31 * k)
        belt = torus((0, 0, 0.08 * k), 0.33 * w, 0.045, M("3a2418"))
        belt.parent = self.torso
        if s.get("apron"):
            ap = box((0, -0.27 * w, 0.2 * k), (0.25 * w, 0.06, 0.32 * k), M(s["apron"]), rot=(R(-8), 0, 0))
            ap.parent = self.torso
        if s.get("back") == "bell":
            bell = tube((0, 0.34 * w, 0.75 * k), (0, 0.34 * w, 0.30 * k), 0.12, 0.30, toon("c08a32", 0.05), verts=20)
            bell.parent = self.torso
            rim = torus((0, 0.34 * w, 0.30 * k), 0.29, 0.04, toon("8a5a1a"))
            rim.parent = self.torso
            strap = torus((0, 0.05, 0.55 * k), 0.33 * w, 0.03, M("3a2418"), rot=(R(70), 0, 0))
            strap.parent = self.torso
        if s.get("hood"):
            cape = tube((0, 0.08, 0.66 * k), (0, 0.14, -0.05 * k), 0.30 * w, 0.42 * w, M(s["hood"]), verts=20)
            cape.parent = self.torso
        # head
        self.head = empty("head", (0, 0, 1.17 * k + 0.0), self.torso)
        self.head.location = (0, 0, 0.62 * k)
        hz = 0.42
        h = ball((0, 0, hz), (0.44, 0.42, 0.42), skin)
        h.parent = self.head
        for side in (-1, 1):
            eye = ball((0.15 * side, -0.385, hz + 0.02), (0.055, 0.03, 0.085), toon(s.get("eyes", "1a1420"), 1.0))
            eye.parent = self.head
            shine = ball((0.15 * side + 0.02, -0.41, hz + 0.05), (0.02, 0.01, 0.02), toon("ffffff", 1.0))
            shine.parent = self.head
            ear = ball((0.43 * side, 0.0, hz), (0.07, 0.08, 0.1), skin)
            ear.parent = self.head
        cheek_col = s.get("cheek") or ("e88a7a" if not s.get("glass") else "c8f8ff")
        for side in (-1, 1):
            c = ball((0.24 * side, -0.35, hz - 0.1), (0.06, 0.02, 0.035), toon(cheek_col, 0.0))
            c.parent = self.head
        if half:
            for (x, z, r) in ((-0.3, 0.05, 0.16), (-0.36, 0.25, 0.12), (-0.22, -0.12, 0.1)):
                patch = ball((x, -0.3, hz + z), (r, 0.12, r), G)
                patch.parent = self.head
        mouth = ball((0, -0.405, hz - 0.17), (0.06, 0.02, 0.02), toon("6a2a2a", 1.0))
        mouth.parent = self.head
        style = s.get("style")
        if style != "bald":
            cap = ball((0, 0.06, hz + 0.1), (0.47, 0.45, 0.42), hair)
            cap.parent = self.head
            fringe = ball((0, -0.24, hz + 0.27), (0.38, 0.18, 0.14), hair)
            fringe.parent = self.head
        else:
            ring = ball((0, 0.12, hz - 0.03), (0.46, 0.38, 0.24), hair)
            ring.parent = self.head
        if style == "bun":
            b = ball((0, 0.28, hz + 0.42), 0.19, hair)
            b.parent = self.head
            pin = tube((-0.25, 0.3, hz + 0.45), (0.25, 0.3, hz + 0.52), 0.025, 0.025, toon("9ff0ff", 0.6))
            pin.parent = self.head
        elif style == "bob":
            for side in (-1, 1):
                lock = ball((0.36 * side, -0.05, hz - 0.12), (0.14, 0.3, 0.3), hair)
                lock.parent = self.head
        if s.get("goggles"):
            g = torus((0, 0, hz + 0.2), 0.44, 0.04, toon("6a4a2a"), rot=(R(-12), 0, 0))
            g.parent = self.head
            for side in (-1, 1):
                lens = ball((0.15 * side, -0.4, hz + 0.25), (0.085, 0.04, 0.07), toon("ffb84a", 0.5))
                lens.parent = self.head
        if s.get("beard"):
            bc = toon(s.get("beard_col", s["hair"]), glow)
            bd = ball((0, -0.3, hz - 0.22), (0.34, 0.2, 0.24), bc)
            bd.parent = self.head
            mustache = ball((0, -0.4, hz - 0.1), (0.2, 0.06, 0.05), bc)
            mustache.parent = self.head
        if s.get("hood"):
            hd = ball((0, 0.1, hz + 0.05), (0.52, 0.5, 0.52), M(s["hood"]))
            hd.parent = self.head
            for side in (-1, 1):
                fr = ball((0.4 * side, -0.18, hz), (0.12, 0.2, 0.42), M(s["hood"]))
                fr.parent = self.head
        # arms
        self.shoulders = []
        for side in (-1, 1):
            sh = empty(f"sh{side}", (0.36 * side * w, 0, 0.56 * k), self.torso)
            a = tube((0, 0, 0), (0, 0, -0.42 * k), 0.09 * w, 0.075 * w, G if half and side < 0 else M(s["tunic"]))
            a.parent = sh
            a.location = (0, 0, -0.2 * k)
            hand = ball((0, 0, -0.45 * k), 0.09 * w, G if half and side < 0 else skin)
            hand.parent = sh
            self.shoulders.append(sh)
        self.prop = None
        hand_r = self.shoulders[1]
        p = s.get("prop")
        if p == "pipe":
            self.prop = empty("prop", (0, 0, -0.45 * k), hand_r)
            tube((0, 0.1, 0.25), (0, -0.85, -0.25), 0.03, 0.03, toon("c8a040", 0.15)).parent = self.prop
            ball((0, -0.92, -0.3), 0.13, toon("ff8a2a", 1.0)).parent = self.prop
            ball((0, -0.92, -0.3), 0.18, toon("ffd070", 0.6)).parent = self.prop
            bpy.data.objects[-1].hide_render = False
        elif p == "mallet":
            self.prop = empty("prop", (0, 0, -0.45 * k), hand_r)
            tube((0, 0, 0.1), (0, -0.05, -0.6), 0.035, 0.035, toon("6b4428")).parent = self.prop
            tube((-0.18, -0.05, -0.62), (0.18, -0.05, -0.62), 0.12, 0.12, toon("a07a3a", 0.1)).parent = self.prop
        elif p == "spyglass":
            self.prop = empty("prop", (0, 0, -0.45 * k), hand_r)
            tube((0, 0.15, 0.05), (0, -0.55, -0.1), 0.07, 0.05, toon("c8a040", 0.2)).parent = self.prop
            torus((0, -0.2, -0.03), 0.075, 0.02, toon("6b4428")).parent = self.prop
            ball((0, -0.57, -0.1), (0.05, 0.02, 0.05), toon("bff4ff", 0.6)).parent = self.prop
        elif p == "hourglass":
            self.prop = empty("prop", (0, 0, -0.45 * k), hand_r)
            tube((0, -0.12, -0.02), (0, -0.12, -0.17), 0.12, 0.02, toon("bff4ff", 0.35)).parent = self.prop
            tube((0, -0.12, -0.17), (0, -0.12, -0.32), 0.02, 0.12, toon("bff4ff", 0.35)).parent = self.prop
            ball((0, -0.12, -0.27), (0.08, 0.08, 0.04), toon("ffcf4a", 1.0)).parent = self.prop
            box((0, -0.12, 0.0), (0.14, 0.14, 0.02), toon("6b4428")).parent = self.prop
            box((0, -0.12, -0.34), (0.14, 0.14, 0.02), toon("6b4428")).parent = self.prop

    def pose(self, arm_l=0.0, arm_r=0.0, leg_l=0.0, leg_r=0.0, lean=0.0, twist=0.0, lift=0.0, spread=0.0,
             head=0.0, roll=0.0, prop=0.0, dx=0.0):
        self.root.rotation_euler = (R(lean), R(roll), R(twist))
        self.root.location = (dx, 0, lift)
        self.shoulders[0].rotation_euler = (R(arm_l), R(-spread), 0)
        self.shoulders[1].rotation_euler = (R(arm_r), R(spread), 0)
        self.hips[0].rotation_euler = (R(leg_l), 0, 0)
        self.hips[1].rotation_euler = (R(leg_r), 0, 0)
        self.head.rotation_euler = (R(head), 0, 0)
        if self.prop:
            self.prop.rotation_euler = (R(prop), 0, 0)
        bpy.context.view_layer.update()


WALK = [dict(), dict(arm_l=-28, arm_r=28, leg_l=30, leg_r=-30, lift=0.03),
        dict(arm_l=28, arm_r=-28, leg_l=-30, leg_r=30, lift=0.03)]

BATTLE = {
    "idle0": dict(arm_r=-15, spread=8),
    "idle1": dict(arm_r=-20, spread=10, lift=-0.03, head=4),
    "windup": dict(arm_r=150, arm_l=-30, lean=-8, leg_l=-10, leg_r=10, prop=20),
    "strike": dict(arm_r=-95, arm_l=30, lean=18, leg_l=25, leg_r=-20, dx=0.0, prop=-20),
    "hurt": dict(arm_r=40, arm_l=40, lean=-22, head=-15, spread=25),
    "dodge": dict(arm_r=20, arm_l=20, lean=-30, lift=0.25, leg_l=-40, leg_r=20, spread=30),
    "parry": dict(arm_r=-80, arm_l=-80, spread=-15, lean=6, prop=60),
    "cast": dict(arm_r=-160, arm_l=-160, spread=20, head=-12, lift=0.06),
    "ko": dict(lean=-80, arm_r=60, arm_l=60, lift=-0.3, spread=40),
}


def field_frames(fig, name, out):
    cam = ortho_cam(target=(0, 0, 1.05), dist=20, elev=28, azim=0, scale=2.9)
    for d, az in (("d", 0), ("u", 180), ("s", 90)):
        place_cam(cam, (0, 0, 1.05), 20, 28, az)
        for i, p in enumerate(WALK):
            fig.pose(**p)
            render(os.path.join(out, "field", f"{name}_{d}{i}.png"), 64, 128)


def battle_frames(fig, name, out):
    cam = ortho_cam(target=(0, 0, 1.05), dist=20, elev=14, azim=-58, scale=2.75)
    for pose, p in BATTLE.items():
        fig.pose(**p)
        render(os.path.join(out, "battle", f"{name}_{pose}.png"), 128, 128)
    del cam


def portrait(fig, name, out):
    fig.pose(arm_r=-10, spread=6)
    hz = fig.head.matrix_world.translation.z + 0.4
    persp_cam(loc=(-0.8, -2.4, hz + 0.1), look=(0, 0, hz - 0.12), lens=62)
    render(os.path.join(out, "portrait", f"{name}.png"), 256, 256)


def main():
    names = argv() or list(CAST)
    for name in names:
        reset()
        sun()
        fig = Figure(name, CAST[name])
        if name in ("tessa", "bruno", "nini", "carovaniere", "aurelio", "ottavio"):
            field_frames(fig, name, ART)
        if name in ("tessa", "bruno", "nini", "ottavio"):
            battle_frames(fig, name, ART)
        if name in ("tessa", "bruno", "nini", "aurelio", "aurelio_glass", "ottavio", "bruno_glass"):
            portrait(fig, name, ART)
        if name == "bruno_glass":
            ortho_cam(target=(0, 0, 1.05), dist=20, elev=28, azim=0, scale=2.9)
            fig.pose(arm_r=-150, arm_l=-20, head=-12, spread=12, prop=40)
            render(os.path.join(ART, "field", "bruno_glass_d0.png"), 64, 128)
        if name == "bruno_sand":
            # Act III mini-boss: Bruno's sand, put back together by the Still Sea, as a 128x128 enemy
            for i in range(14):
                a = i * 2.39
                ball((math.cos(a) * 0.9, math.sin(a) * 0.6, 0.15 + (i % 5) * 0.12), 0.05 + 0.03 * (i % 3),
                     toon("9a7440"))
            ortho_cam(target=(0, 0, 1.15), dist=20, elev=12, azim=58, scale=2.5)
            for pose in ("idle0", "idle1", "windup", "strike", "hurt"):
                fig.pose(**BATTLE[pose])
                render(os.path.join(ART, "boss", f"brunosand_{pose}.png"), 512, 512)
        if name == "aurelio_glass":
            # the singing glass statue on the plaza, seen from the field camera, standing frame only
            ortho_cam(target=(0, 0, 1.05), dist=20, elev=28, azim=0, scale=2.9)
            fig.pose(arm_l=-150, arm_r=-30, head=-10, spread=10)
            render(os.path.join(ART, "field", "aurelio_glass_d0.png"), 64, 128)


main()

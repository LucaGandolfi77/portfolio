"""Builds the three airships: skiff_corsair, cruiser_tesla, dreadnought_sovereign.
Run: blender -b --factory-startup -P games/aether-dreadnoughts/blender/build_ships.py -- <out dir>
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import Piece, empty, root, propeller, export, reset, out_dir, TAU

SHIPS = {
    "skiff_corsair": dict(L=70, W=18, H=20, bags=[(0, 0.40, 0, 0.47, 0.2, 0.46)], bands=5, chimneys=[(0.5, -6, 0.42)],
                          turrets=[22, -20], prop=3.6, hull=0.32, rivets=0, torp=True, coil=None, bridge=(6, 0.16)),
    "cruiser_tesla": dict(L=120, W=26, H=30, bags=[(0, 0.40, 0, 0.47, 0.2, 0.44)], bands=7, chimneys=[(0.5, 10, 0.44), (-0.5, 10, 0.44)],
                          turrets=[38, -30, 6], prop=5.5, hull=0.34, rivets=18, torp=False, coil=(0, 0.6, -10), bridge=(24, 0.2)),
    "dreadnought_sovereign": dict(L=190, W=40, H=48, bags=[(0, 0.41, 0, 0.48, 0.19, 0.45)], bands=10,
                                  chimneys=[(0.5, 20, 0.5), (-0.5, 20, 0.5), (0.5, -18, 0.5), (-0.5, -18, 0.5)],
                                  turrets=[58, -52], prop=8, hull=0.36, rivets=40, torp=False, coil=None, bridge=(0, 0.3), gatling=[(0.44, 20), (-0.44, 20)]),
}


def build(name, c):
    L, W, H = c["L"], c["W"], c["H"]
    r = root(name)
    deck, keel = -0.06 * H, -0.4 * H
    hw = W * c["hull"]
    P = Piece(name + "_body")
    st = [(-L * .5, hw * .72, deck - 1, keel * .6), (-L * .42, hw * .96, deck - .2, keel * .88), (-L * .1, hw, deck, keel),
          (L * .25, hw * .96, deck + .3, keel * .9), (L * .42, hw * .62, deck + .9, keel * .5), (L * .5, hw * .12, deck + H * .1, keel * .15)]
    P.loft(st, "mahogany")
    # armour belt and trim (iron), brass rails
    belt_y = (deck + keel) / 2 + H * 0.02
    P.box((hw * 0.94, belt_y, -L * 0.02), (1.2 + W * 0.02, abs(keel - deck) * 0.42, L * 0.62), "iron")
    P.box((-hw * 0.94, belt_y, -L * 0.02), (1.2 + W * 0.02, abs(keel - deck) * 0.42, L * 0.62), "iron")
    for s in (-1, 1):
        P.box((s * hw * 0.98, deck + 0.5, 0), (0.5, 0.9, L * 0.78), "brass")
    # rivet rows on the belt
    for i in range(c["rivets"]):
        z = -L * 0.3 + i * (L * 0.6 / max(1, c["rivets"] - 1))
        for s in (-1, 1):
            P.box((s * (hw * 0.94 + 0.9 + W * 0.01), belt_y + abs(keel - deck) * 0.13, z), (0.5, 0.5, 0.5), "brass")
    # sponsons carry the chimneys, outside the gasbag
    for cx, cz, ch in c["chimneys"]:
        sx = cx * W
        P.box((sx * 0.86, deck + 0.4, cz), (W * 0.1, 1.4, L * 0.08), "iron")
        P.cyl((sx, deck + 0.6, cz), (sx, ch * H, cz), W * 0.034, "iron", 8, W * 0.04)
        P.cyl((sx, ch * H - 0.1, cz), (sx, ch * H + 0.9, cz), W * 0.05, "brass", 8, W * 0.052)
        P.cyl((sx, deck + 0.6, cz), (sx, deck + 2.2, cz), W * 0.05, "copper", 8, W * 0.045)
    # gasbag(s) with brass bands and rigging
    for bx, by, bz, rx, ry, rz in c["bags"]:
        P.ellipsoid((bx * W, by * H, bz * L), (rx * W, ry * H, rz * L), "canvas", lat=9, lon=16)
    bx, by, bz, rx, ry, rz = c["bags"][0]
    for i in range(c["bands"]):
        t = (i + 0.5) / c["bands"] * 1.7 - 0.85
        k = math.sqrt(max(0.05, 1 - t * t))
        P.band((0, by * H, t * rz * L), rx * W * k, ry * H * k, 0.35 + W * 0.012, "brass", 18, 4)
    for s in (-1, 1):
        for z in (-0.3, 0.0, 0.3):
            P.cyl((s * hw * 0.8, deck + 0.4, z * L), (s * rx * W * 0.74, by * H - ry * H * 0.55, z * L), 0.18 + W * 0.004, "brass", 5)
    # keel line, stern fins
    P.box((0, keel * 0.95, -L * 0.1), (0.6, 0.8, L * 0.7), "iron")
    P.box((0, 0.2 * H, -L * 0.47), (0.6, H * 0.42, L * 0.1), "verdigris")
    P.box((0, deck - 0.2, -L * 0.52), (W * 0.9, 0.5, L * 0.07), "verdigris")
    # bridge
    bz, bh = c["bridge"]
    P.box((0, deck + H * bh * 0.5, bz), (W * 0.26, H * bh, L * 0.1), "iron")
    P.box((0, deck + H * bh + 0.3, bz), (W * 0.3, 0.6, L * 0.115), "verdigris")
    for s in (-1, 1):
        P.box((s * W * 0.131, deck + H * bh * 0.6, bz + L * 0.02), (0.3, H * bh * 0.3, L * 0.05), "glow")
    # torpedo racks (skiff)
    if c["torp"]:
        for s in (-1, 1):
            P.cyl((s * hw * 1.05, keel * 0.35, L * 0.1), (s * hw * 1.05, keel * 0.35, L * 0.34), 0.9, "brass", 8, 0.8)
            P.cyl((s * hw * 1.05, keel * 0.35, -L * 0.02), (s * hw * 1.05, keel * 0.35, L * 0.1), 0.95, "iron", 8)
    # lamps
    for z in (-0.4, 0.0, 0.4):
        for s in (-1, 1):
            P.box((s * hw * 0.99, deck - 0.4, z * L), (0.5, 0.5, 0.5), "glow")
    body = P.build(parent=r, name="hull")

    # hardpoints
    for i, z in enumerate(c["turrets"], 1):
        empty("mount_turret_%d" % i, (0, deck + 0.3, z), r)
    if c["coil"]:
        cx, cy, cz = c["coil"]
        empty("mount_tesla_1", (cx * W, cy * H, cz), r)
    for i, (gx, gz) in enumerate(c.get("gatling", []), 1):
        empty("mount_gatling_%d" % i, (gx * W, deck + 0.3, gz), r)
    for i, (cx, cz, ch) in enumerate(c["chimneys"], 1):
        empty("chimney_%d" % i, (cx * W, ch * H + 0.9, cz), r)
    empty("figurehead_1", (0, deck + H * 0.1 + 1.0, L * 0.5 - 1.0), r)
    propeller(r, "propeller_left", (hw * 1.18, keel * 0.38, -L * 0.5 + 1.5), c["prop"])
    propeller(r, "propeller_right", (-hw * 1.18, keel * 0.38, -L * 0.5 + 1.5), c["prop"])
    for s, n in ((1, "pod_l"), (-1, "pod_r")):
        pp = Piece(n)
        pp.cyl((s * hw * 1.18, keel * 0.38, -L * 0.5 + 6), (s * hw * 1.18, keel * 0.38, -L * 0.5 + 1.0), c["prop"] * 0.17, "iron", 8)
        pp.box((s * hw * 1.08, keel * 0.38 + 1, -L * 0.5 + 6), (hw * 0.18, 0.5, 1.2), "iron")
        pp.build(parent=r, name=n)
    return r


reset()
out = out_dir()
for name, cfg in SHIPS.items():
    reset()
    build(name, cfg)
    export(os.path.join(out, "airships"), name + ".glb")
    print("built", name)

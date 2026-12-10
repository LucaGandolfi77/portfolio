"""Builds the Naval Command hulls: destroyer_kestrel, lcruiser_marlin, hcruiser_warden, battleship_monarch.
Original 1940s-style warship designs (no real class is copied). Origin = the waterline at midships, bow = +z.
Materials `hullgrey` and `band` are tinted per team by the game. One material per palette key keeps a ship at ~14 draw calls.
Run: blender -b --factory-startup -P games/aether-dreadnoughts/blender/build_naval.py -- <out dir>
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import Piece, empty, root, propeller, export, reset, out_dir, TAU

# station fractions along the hull (stern -> bow) and width / depth fractions
ZS = [-.50, -.485, -.45, -.39, -.30, -.20, -.08, .05, .18, .29, .38, .44, .48, .50]
WF = [.50, .74, .88, .96, 1.0, 1.0, 1.0, 1.0, .97, .86, .62, .36, .14, .03]
KF = [.45, .70, .85, .95, 1.0, 1.0, 1.0, 1.0, .95, .80, .55, .32, .14, .06]


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


SHIPS = {
    "destroyer_kestrel": dict(
        L=108, W=13, draft=4.2, F=6.0, bow=0.55, stern=0.08,
        turrets=[(37, 0.0), (23, 2.2), (-25, 1.6), (-38, 0.0)],
        bridge=[(15, 8.0, 9.0, 4.4), (15, 6.2, 6.4, 3.2), (15, 3.8, 3.6, 1.8)],
        funnels=[(3, 2.0, 8.6, 0.10), (-9, 2.0, 7.6, 0.10)],
        masts=[(14, 13, 2), (-30, 8, 1)],
        torp=[(-17, 0)], aa=[(-1, 3.6), (-1, -3.6), (-33, 3.0), (-33, -3.0)],
        statics=[], plane=None, boats=[(-4, 4.6), (-4, -4.6)], racks=True, prop=2.3, props_x=2.6, prop_y=-3.2, dir_h=2.4),
    "lcruiser_marlin": dict(
        L=152, W=16.5, draft=5.2, F=7.0, bow=0.5, stern=0.1,
        turrets=[(54, 0.0), (36, 2.6), (-34, 2.0), (-52, 0.0)],
        bridge=[(15, 10.0, 12.0, 5.0), (15, 8.0, 8.5, 3.6), (15, 5.4, 5.4, 2.6), (15, 3.2, 3.2, 1.8)],
        funnels=[(-2, 2.7, 10.5, 0.10), (-17, 2.7, 9.5, 0.10)],
        masts=[(13, 16, 3), (-28, 10, 2)],
        torp=[(-24, 0)], aa=[(5, 4.8), (5, -4.8), (-10, 4.8), (-10, -4.8), (-41, 4.4), (-41, -4.4)],
        statics=[], plane=(-6, 0), boats=[(-12, 6.0), (-12, -6.0)], racks=False, prop=3.0, props_x=3.4, prop_y=-4.2, dir_h=3.0),
    "hcruiser_warden": dict(
        L=188, W=20.5, draft=6.4, F=8.4, bow=0.42, stern=0.1,
        turrets=[(64, 0.0), (44, 3.2), (-56, 1.4)],
        bridge=[(24, 12.0, 14.0, 6.0), (24, 9.6, 10.0, 4.4), (24, 7.0, 7.0, 3.4), (24, 4.4, 4.4, 2.6), (24, 2.6, 2.6, 1.8)],
        funnels=[(6, 3.2, 12.5, 0.12), (-12, 3.2, 11.5, 0.12)],
        masts=[(22, 20, 3), (-34, 12, 2)],
        torp=[], aa=[(12, 6.4), (12, -6.4), (-4, 6.4), (-4, -6.4), (-22, 6.2), (-22, -6.2), (-44, 5.6), (-44, -5.6)],
        statics=[(30, 7.0), (30, -7.0), (-30, 7.2), (-30, -7.2)], plane=(-24, 0), boats=[(-6, 7.4), (-6, -7.4)], racks=False, prop=3.6, props_x=4.0, prop_y=-5.0, dir_h=3.6),
    "battleship_monarch": dict(
        L=252, W=33, draft=9.0, F=10.5, bow=0.38, stern=0.08,
        turrets=[(88, 0.0), (58, 4.4), (-82, 1.8)],
        bridge=[(30, 17.0, 20.0, 6.5), (30, 13.5, 14.0, 5.0), (30, 10.0, 10.0, 4.4), (30, 7.2, 7.2, 4.0), (30, 5.0, 5.0, 3.2), (30, 3.0, 3.0, 2.4)],
        funnels=[(4, 4.6, 14.0, 0.12), (-22, 4.4, 13.0, 0.12)],
        masts=[(28, 28, 4), (-44, 16, 3)],
        torp=[], aa=[(16, 9.5), (16, -9.5), (-6, 10.5), (-6, -10.5), (-36, 10.0), (-36, -10.0), (-58, 9.0), (-58, -9.0)],
        statics=[(40, 12.0), (40, -12.0), (-4, 13.5), (-4, -13.5), (-48, 12.0), (-48, -12.0)], plane=(-36, 0), boats=[(-14, 14.5), (-14, -14.5)], racks=False, prop=4.6, props_x=7.0, prop_y=-6.6, dir_h=4.6),
}


def deck_y(c, z):
    """Deck height above the waterline at game z (sheer: higher at the bow, a touch at the stern)."""
    u = z / c["L"]
    return c["F"] * (1 + c["bow"] * smooth(0.0, 0.5, u) ** 2 + c["stern"] * smooth(-0.2, -0.5, u))


def half_w(c, z):
    u = z / c["L"]
    for i in range(len(ZS) - 1):
        if ZS[i] <= u <= ZS[i + 1]:
            t = (u - ZS[i]) / (ZS[i + 1] - ZS[i])
            return c["W"] / 2 * (WF[i] + (WF[i + 1] - WF[i]) * t)
    return c["W"] / 2 * WF[-1]


def funnel(P, c, x, z, rx, h, rake, y0):
    top = (x, y0 + h, z - rake * h)
    P.cyl((x, y0, z), top, rx, "navy", 12, rx * 0.78, smooth=True)
    a, b = 0.62, 0.84                                          # painted band
    P.cyl((x, y0 + h * a, z - rake * h * a), (x, y0 + h * b, z - rake * h * b), rx * (1 - (1 - 0.78) * (a + b) / 2) * 1.04, "band", 12, smooth=True)
    P.cyl((x, y0 + h * 0.93, z - rake * h * 0.93), (x, y0 + h * 1.03, z - rake * h * 1.03), rx * 0.8, "gunmetal", 12, rx * 0.74)
    P.cyl((x, y0 - 0.2, z), (x, y0 + 0.6, z), rx * 1.25, "navydark", 12)
    for k in (-1, 1):                                          # steam pipes up the forward face
        P.cyl((x + k * rx * 0.55, y0, z + rx * 0.9), (x + k * rx * 0.45, y0 + h * 0.9, z - rake * h * 0.9 + rx * 0.7), 0.16, "gunmetal", 5)
    return top


def mast(P, c, x, z, h, yards, y0, bow_z, stern_z):
    P.cyl((x, y0, z), (x, y0 + h, z), 0.32, "navydark", 8, 0.14)
    for k in range(yards):
        yh = y0 + h * (0.5 + 0.17 * k)
        P.box((x, yh, z), (h * (0.34 - 0.07 * k), 0.16, 0.16), "navydark")
    P.box((x, y0 + h * 0.74, z + 0.5), (1.2, 1.0, 1.2), "navy")                  # crow's nest
    P.box((x, y0 + h + 0.8, z), (h * 0.19, 0.9, 0.3), "gunmetal", turn=0.0)      # search radar plate
    P.cyl((x, y0 + h + 0.2, z), (x, y0 + h + 1.4, z), 0.12, "gunmetal", 5)
    for tz, ty in ((bow_z, deck_y(c, bow_z) + 0.8), (stern_z, deck_y(c, stern_z) + 0.8)):   # stays
        P.cyl((x, y0 + h * 0.92, z), (0, ty, tz), 0.05, "rope", 3)


def aa_mount(P, c, x, z, y):
    P.cyl((x, y, z), (x, y + 0.5, z), 0.95, "navydark", 8)
    for k in (-1, 1):
        P.cyl((x + k * 0.28, y + 0.9, z), (x + k * 0.28, y + 1.5, z + 2.3), 0.09, "gunmetal", 4)
    P.box((x, y + 0.85, z - 0.1), (1.1, 0.5, 0.9), "navy")


def torp_mount(P, x, z, y, heading=0.0):
    for i in range(2):
        for j in range(2):
            yy = y + 0.9 + i * 0.95
            xx = (j - 0.5) * 0.95
            P.cyl((x - 2.6, yy, z + xx), (x + 2.6, yy, z + xx), 0.4, "gunmetal", 8, 0.38)
    P.box((x, y + 0.25, z), (5.6, 0.5, 2.6), "navydark")
    P.cyl((x, y + 2.6, z), (x, y + 3.0, z), 0.5, "navydark", 6)


def static_twin(P, x, z, y, size):
    """A fixed secondary mount (5-inch twin): drawn into the hull, it does not train."""
    P.cyl((x, y, z), (x, y + size * 0.45, z), size * 0.62, "navydark", 10)
    P.box((x, y + size * 0.85, z), (size * 1.5, size * 0.8, size * 1.35), "navy", taper=0.82)
    dz = 1 if True else -1
    for k in (-1, 1):
        P.cyl((x + k * size * 0.32, y + size * 0.9, z + size * 0.5), (x + k * size * 0.32, y + size * 0.98, z + size * 3.0), size * 0.09, "gunmetal", 5)


def seaplane(P, x, z, y):
    P.box((x, y + 0.5, z), (5.4, 0.35, 1.6), "navydark")                    # catapult
    P.ellipsoid((x, y + 1.4, z), (0.7, 0.7, 2.7), "navy", lat=5, lon=8)
    P.box((x, y + 1.5, z + 0.3), (6.4, 0.12, 1.5), "navy")
    P.box((x, y + 2.0, z - 2.3), (2.2, 0.1, 0.7), "navy")
    P.box((x, y + 2.3, z - 2.3), (0.1, 1.0, 0.8), "navy")
    P.ellipsoid((x, y + 1.0, z), (0.5, 0.3, 2.2), "navydark", lat=4, lon=6)   # float


def build(name, c):
    r = root(name)
    L, W, D = c["L"], c["W"], c["draft"]
    # ---- hull
    stations = []
    for u, wf, kf in zip(ZS, WF, KF):
        z = u * L
        stations.append((z, W / 2 * wf, deck_y(c, z), -D * kf))
    H = Piece(name + "_hull")
    rings = H.hull(stations, "hullgrey", q=6, p=3.0, smooth=False)
    # planked deck plates between stations
    dv, df = [], []
    for z, hw, yt, yb in stations:
        dv.append((-hw * 0.95, yt + 0.03, z))
        dv.append((hw * 0.95, yt + 0.03, z))
    for k in range(len(stations) - 1):
        a, b = 2 * k, 2 * k + 2
        df.append((a, a + 1, b + 1, b))
    H._emit("deck", dv, df)
    # bulwark rails along both edges
    for k in range(len(stations) - 1):
        for sd in (-1, 1):
            z0, hw0, y0 = stations[k][0], stations[k][1], stations[k][2]
            z1, hw1, y1 = stations[k + 1][0], stations[k + 1][1], stations[k + 1][2]
            H.cyl((sd * hw0 * 0.95, y0 + 0.95, z0), (sd * hw1 * 0.95, y1 + 0.95, z1), 0.1, "navydark", 4)
    # waterline sheer strake (a pale boot topping reads from afar)
    for sd in (-1, 1):
        for k in range(len(stations) - 1):
            z0, hw0, z1, hw1 = stations[k][0], stations[k][1], stations[k + 1][0], stations[k + 1][1]
            H.cyl((sd * hw0 * 0.98, 0.4, z0), (sd * hw1 * 0.98, 0.4, z1), 0.14, "navydark", 4)
    # raked stem: a thin plate that carries the bow forward above the waterline
    zb = L * 0.5
    yb_ = deck_y(c, zb)
    H.prism([(0, -D * 0.1, zb - 2.0), (0, yb_ + 0.25, zb - 2.0), (0, yb_ + 0.25, zb + yb_ * 0.55), (0, yb_ * 0.2, zb + yb_ * 0.05)], 0.34, "hullgrey")
    # ---- superstructure
    bz = c["bridge"][0][0]
    yb = deck_y(c, bz)
    cum = yb
    for i, (z, w, l, h) in enumerate(c["bridge"]):
        zc = z - (i * 0.35 if i else 0)
        H.box((0, cum + h / 2, zc), (w, h, l), "navy", taper=0.86 if i < 3 else 0.92)
        if h > 1.6:                                              # bridge windows
            H.box((0, cum + h * 0.62, zc + l / 2 + 0.04), (w * 0.86, h * 0.26, 0.08), "glass")
            for sd in (-1, 1):
                H.box((sd * (w / 2 + 0.04), cum + h * 0.62, zc), (0.08, h * 0.22, l * 0.6), "glass")
        cum += h
        if i < len(c["bridge"]) - 1 and i < 2:
            H.box((0, cum + 0.05, zc), (w * 1.06, 0.18, l * 1.04), "navydark")           # wing deck
    bz_top = bz
    H.box((0, cum + 0.9, bz_top + 0.3), (c["bridge"][-1][1] * 0.9, 1.4, 1.2), "gunmetal")  # director and rangefinder hood
    H.box((0, cum + 1.7, bz_top), (c["bridge"][-1][1] * 2.6, 0.32, 0.55), "gunmetal")
    # aft deckhouse
    ah = deck_y(c, -c["L"] * 0.2)
    H.box((0, ah + 1.1, -c["L"] * 0.2 - 4), (W * 0.46, 2.2, 7.0), "navy", taper=0.9)
    funnel_tops = []
    for (z, rx, h, rake) in c["funnels"]:
        funnel_tops.append(funnel(H, c, 0, z, rx, h, rake, deck_y(c, z)))
    bow_z, stern_z = L * 0.47, -L * 0.45
    for (z, h, yards) in c["masts"]:
        base = deck_y(c, z) + (sum(b[3] for b in c["bridge"]) if abs(z - bz) < 8 else 0.0)
        mast(H, c, 0, z, h, yards, base, bow_z, stern_z)
    for (z, x) in c["aa"]:
        aa_mount(H, c, x, z, deck_y(c, z))
    for (z, x) in c["torp"]:
        torp_mount(H, x, z, deck_y(c, z))
    for (z, x) in c["statics"]:
        static_twin(H, x, z, deck_y(c, z), 1.7 if L < 220 else 2.1)
    if c["plane"]:
        seaplane(H, c["plane"][1], c["plane"][0], deck_y(c, c["plane"][0]) + 0.2)
    for (z, x) in c["boats"]:
        H.ellipsoid((x, deck_y(c, z) + 1.0, z), (1.2, 0.9, 3.2), "band", lat=5, lon=8)
    if c["racks"]:
        for k in range(4):
            H.cyl((-1.6 + k * 1.05, deck_y(c, -L * 0.46) + 0.5, -L * 0.46), (-1.6 + k * 1.05, deck_y(c, -L * 0.46) + 1.5, -L * 0.46), 0.42, "gunmetal", 7)
    # anchor and capstan on the forecastle, hawse pipes
    zf = L * 0.4
    H.cyl((0, deck_y(c, zf), zf), (0, deck_y(c, zf) + 0.9, zf), 0.7, "navydark", 8)
    for sd in (-1, 1):
        H.ellipsoid((sd * half_w(c, L * 0.44) * 0.9, deck_y(c, L * 0.44) - 0.9, L * 0.44), (0.4, 0.7, 0.4), "gunmetal", lat=4, lon=6)
    # screws and shafts (hidden below the waterline, the game spins the propeller empties)
    for sd in (-1, 1):
        H.cyl((sd * c["props_x"], c["prop_y"], -L * 0.5 + 6), (sd * c["props_x"], c["prop_y"], -L * 0.5 + 1.0), 0.35, "gunmetal", 6)
    H.box((0, -D * 0.5, -L * 0.5 + 1.2), (0.4, D, 2.4), "navydark")                      # rudder
    H.build(parent=r, name="hull")
    # ---- hardpoints
    for i, (z, rise) in enumerate(c["turrets"], 1):
        empty("mount_turret_%d" % i, (0, deck_y(c, z) + rise + 0.45, z), r)
    for i, (z, rx, h, rake) in enumerate(c["funnels"], 1):
        empty("chimney_%d" % i, (0, deck_y(c, z) + h * 1.03, z - rake * h * 1.03), r)
    empty("figurehead_1", (0, deck_y(c, L * 0.5) + 0.6, L * 0.5), r)
    propeller(r, "propeller_left", (c["props_x"], c["prop_y"], -L * 0.5), c["prop"], 3, "gunmetal")
    propeller(r, "propeller_right", (-c["props_x"], c["prop_y"], -L * 0.5), c["prop"], 3, "gunmetal")
    return r


reset()
out = out_dir()
for name, cfg in SHIPS.items():
    reset()
    root_ = build(name, cfg)
    # barbettes for raised turrets
    P = Piece(name + "_barb")
    for (z, rise) in cfg["turrets"]:
        if rise > 0.05:
            y = deck_y(cfg, z)
            P.cyl((0, y, z), (0, y + rise, z), cfg["dir_h"] * 0.82, "navy", 14)
            P.cyl((0, y + rise - 0.12, z), (0, y + rise + 0.05, z), cfg["dir_h"] * 0.9, "navydark", 14)
        else:
            y = deck_y(cfg, z)
            P.cyl((0, y, z), (0, y + 0.45, z), cfg["dir_h"] * 0.86, "navydark", 14)
    P.build(parent=root_, name="barbettes")
    export(os.path.join(out, "airships"), name + ".glb")
    print("built", name)

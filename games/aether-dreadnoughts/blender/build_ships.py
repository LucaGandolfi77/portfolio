"""Builds the three airships: skiff_corsair, cruiser_tesla, dreadnought_sovereign.
Rounded wooden hull with tumblehome, iron belt with rivets, portholes, planked deck, bulwark and rail, a lathe-built
envelope with brass bands, stern fins, rigging, sponsons with flared chimneys, bridge tiers, barbettes, lifeboats,
propeller shrouds. One material per palette key, so a whole ship is still ~12 draw calls.
Run: blender -b --factory-startup -P games/aether-dreadnoughts/blender/build_ships.py -- <out dir>
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import Piece, empty, root, propeller, export, reset, out_dir, TAU

SHIPS = {
    "skiff_corsair": dict(L=70, W=18, H=20, envs=[(0, 0.44, 0.30, 0.16, 0.46)], bands=7, chimneys=[(0.5, -6, 0.42)],
                          turrets=[22, -20], prop=3.6, hull=0.32, belt=6, ports=9, boats=1, torp=True, coil=None,
                          bridge=(6, 0.16, 1), barb=3.0, casemates=0, rig=4, seams=8),
    "cruiser_tesla": dict(L=120, W=26, H=30, envs=[(0, 0.44, 0.30, 0.16, 0.44)], bands=10, chimneys=[(0.5, 10, 0.44), (-0.5, 10, 0.44)],
                          turrets=[38, -30, 6], prop=5.5, hull=0.34, belt=8, ports=14, boats=2, torp=False, coil=(0, 0.6, -10),
                          bridge=(24, 0.2, 2), barb=4.0, casemates=0, rig=6, seams=10),
    "dreadnought_sovereign": dict(L=190, W=40, H=48, envs=[(0, 0.44, 0.30, 0.16, 0.45)], bands=14,
                                  chimneys=[(0.5, 20, 0.5), (-0.5, 20, 0.5), (0.5, -18, 0.5), (-0.5, -18, 0.5)],
                                  turrets=[58, -52], prop=8, hull=0.36, belt=9, ports=22, boats=3, torp=False, coil=None,
                                  bridge=(0, 0.34, 3), barb=6.5, casemates=5, rig=8, seams=12, gatling=[(0.44, 20), (-0.44, 20)]),
    "frigate_gale": dict(L=96, W=22, H=26, envs=[(0, 0.44, 0.27, 0.165, 0.47)], bands=8, chimneys=[(0.5, -14, 0.46), (-0.5, -14, 0.46)],
                         turrets=[34, -32, -4], prop=4.4, hull=0.29, belt=7, ports=11, boats=1, torp=True, coil=None,
                         bridge=(18, 0.2, 2), barb=3.2, casemates=0, rig=5, seams=8,
                         wf=[.62, .78, .9, .97, 1, 1, 1, .94, .82, .56, .3, .08], kf=[.55, .7, .84, .94, 1, 1, 1, .95, .78, .52, .3, .14]),
    "battlecruiser_tempest": dict(L=158, W=33, H=39, envs=[(0, 0.45, 0.28, 0.155, 0.46), (0.3, 0.34, 0.09, 0.085, 0.30), (-0.3, 0.34, 0.09, 0.085, 0.30)],
                                  bands=11, chimneys=[(0.5, -2, 0.5), (-0.5, -2, 0.5)], turrets=[52, 20, -20, -52], prop=6.4, hull=0.35,
                                  belt=9, ports=17, boats=2, torp=False, coil=(0, 0.6, -14), bridge=(2, 0.3, 3), barb=4.2, casemates=0, rig=7, seams=10),
    "leviathan_colossus": dict(L=330, W=84, H=74,
                               envs=[(0, 0.52, 0.27, 0.2, 0.46), (0.31, 0.4, 0.1, 0.11, 0.25, 0.2), (-0.31, 0.4, 0.1, 0.11, 0.25, 0.2),
                                     (0.31, 0.4, 0.1, 0.11, 0.25, -0.22), (-0.31, 0.4, 0.1, 0.11, 0.25, -0.22)],
                               bands=15, chimneys=[(0.5, 30, 0.5), (-0.5, 30, 0.5), (0.5, -62, 0.5), (-0.5, -62, 0.5)],
                               turrets=[120, 70, 20, -30, -80, -130], prop=11, hull=0.4, belt=12, ports=24, boats=3, torp=False, coil=None,
                               bridge=(-8, 0.2, 3), barb=9.0, casemates=0, rig=9, seams=12, boss=True, gatling=[(0.4, 60), (-0.4, 60)],
                               wf=[.7, .86, .95, 1, 1, 1, 1, 1, .96, .82, .5, .16], kf=[.62, .78, .9, .97, 1, 1, 1, 1, .92, .74, .5, .24]),
    "carrier_halcyon": dict(L=300, W=100, H=58,
                            envs=[(0, 0.5, 0.24, 0.2, 0.46), (0.36, 0.44, 0.12, 0.15, 0.4, 0.02), (-0.36, 0.44, 0.12, 0.15, 0.4, 0.02)],
                            bands=12, chimneys=[(0.46, -70, 0.5), (-0.46, -70, 0.5)],
                            turrets=[95, 40, -40, -95], prop=9, hull=0.4, belt=10, ports=22, boats=4, torp=False, coil=None,
                            bridge=(-20, 0.2, 3), barb=8.0, casemates=0, rig=8, seams=12, carrier=True, gatling=[(0.38, 70), (-0.38, 70)],
                            wf=[.7, .88, .97, 1, 1, 1, 1, 1, .97, .85, .55, .2], kf=[.62, .8, .92, .98, 1, 1, 1, 1, .94, .78, .52, .26]),
    "monitor_bastion": dict(L=170, W=46, H=42, envs=[(0.3, 0.44, 0.13, 0.16, 0.46), (-0.3, 0.44, 0.13, 0.16, 0.46)], bands=9,
                            chimneys=[(0.08, -36, 0.5), (-0.08, -36, 0.5)], turrets=[60, 30], prop=7, hull=0.4, belt=10, ports=6, boats=0,
                            torp=False, coil=None, bridge=(-14, 0.22, 3), barb=8.2, casemates=0, rig=6, seams=8, bridge_clear=14.0,
                            case=(-14, 0.28, 0.55, 0.2), gatling=[(0.34, -52), (-0.34, -52)],
                            wf=[.8, .9, .96, 1, 1, 1, 1, 1, .98, .9, .62, .22], kf=[.7, .82, .92, .98, 1, 1, 1, 1, .92, .75, .5, .25]),
}

ZS = [-.50, -.47, -.42, -.34, -.22, -.08, .06, .20, .31, .40, .46, .50]
WF = [.72, .84, .93, .98, 1.0, 1.0, 1.0, .97, .88, .68, .40, .10]
KF = [.60, .74, .86, .95, 1.0, 1.0, 1.0, .96, .80, .58, .34, .16]


def lerp_tab(tab, u):
    if u <= ZS[0]:
        return tab[0]
    for i in range(len(ZS) - 1):
        if u <= ZS[i + 1]:
            f = (u - ZS[i]) / (ZS[i + 1] - ZS[i])
            return tab[i] + (tab[i + 1] - tab[i]) * f
    return tab[-1]


def build(name, c):
    L, W, H = c["L"], c["W"], c["H"]
    r = root(name)
    deck, keel = -0.06 * H, -0.4 * H
    hw = W * c["hull"]

    def sheer(z):
        u = z / L
        k = max(0.0, (abs(u) - 0.3) / 0.2)
        return H * ((0.10 if u > 0 else 0.035) * k * k)

    WFt, KFt = c.get("wf", WF), c.get("kf", KF)

    def half(z):
        return hw * lerp_tab(WFt, z / L)

    P = Piece(name + "_body")
    st = [(z * L, hw * w, deck + sheer(z * L), keel * k) for z, w, k in zip(ZS, WFt, KFt)]
    P.hull(st, "mahogany", q=7, low_mat="copper")

    # --- planked deck, bulwark, rail
    for j in range(8):
        xa, xb = -0.93 + j * 0.2325, -0.93 + (j + 1) * 0.2325
        verts, faces = [], []
        for i, (z, w, yt, yb) in enumerate(st):
            verts += [(xa * w, yt + 0.12, z), (xb * w, yt + 0.12, z)]
            if i:
                a = 2 * (i - 1)
                faces.append((a, a + 1, a + 3, a + 2))
        P._emit("teak" if j % 2 else "teak2", verts, faces)
    for s in (-1, 1):
        verts, faces = [], []
        for i, (z, w, yt, yb) in enumerate(st[:-1]):
            hh = 0.8 + H * 0.01
            verts += [(s * w * 0.955, yt, z), (s * w * 0.955, yt + hh, z)]
            if i:
                a = 2 * (i - 1)
                faces.append((a, a + 1, a + 3, a + 2))
        P._emit("mahogany", verts, faces)
        for i in range(len(st) - 2):
            z0, w0, y0, _ = st[i]
            z1, w1, y1, _ = st[i + 1]
            hh = 0.8 + H * 0.01
            P.cyl((s * w0 * 0.955, y0 + hh, z0), (s * w1 * 0.955, y1 + hh, z1), 0.16 + W * 0.004, "brass", 5, caps=False)
        # stanchions
        for i in range(1, len(st) - 2):
            z0, w0, y0, _ = st[i]
            P.cyl((s * w0 * 0.955, y0 + 0.2, z0), (s * w0 * 0.955, y0 + 0.8 + H * 0.01 + 0.2, z0), 0.1, "brass", 4)

    # --- iron belt: plates that follow the hull curve, with brass rivets
    def prof(z):
        u = z / L
        hwz, yt, yb = hw * lerp_tab(WFt, u), deck + sheer(z), keel * lerp_tab(KFt, u)
        return Piece.ring(hwz, yt, yb, z, 7, 2.3), hwz, yt - 0.36 * (yt - yb), yt - 0.36 * (yt - yb) - yb

    def side_pt(z, idx, out=0.0):
        rg, hwz, ym, dep = prof(z)
        x, y, _ = rg[idx]
        nx, ny = x / hwz, (y - ym) / dep
        ln = math.hypot(nx, ny) or 1.0
        return (x + nx / ln * out, y + ny / ln * out, z)

    off = 0.45 + W * 0.012
    n = c["belt"]
    z0, z1 = -L * 0.32, L * 0.32
    seg = (z1 - z0) / n
    for i in range(n):
        za, zb = z0 + seg * i + seg * 0.012, z0 + seg * (i + 1) - seg * 0.012
        zz = (za, (za + zb) / 2, zb)
        for sgn in (-1, 1):
            outer = [side_pt(z, rr, off) for z in zz for rr in (1, 2, 3, 4)]
            inner = [side_pt(z, rr, 0.0) for z in zz for rr in (1, 2, 3, 4)]
            verts = [(-sgn * x, y, z) for x, y, z in outer + inner]
            faces = []
            for si in range(2):
                for rr in range(3):
                    a_ = si * 4 + rr
                    faces.append((a_, a_ + 1, a_ + 5, a_ + 4))
                    faces.append((12 + a_, 12 + a_ + 1, 12 + a_ + 5, 12 + a_ + 4))
            for si in range(2):
                for rr in (0, 3):
                    a_ = si * 4 + rr
                    faces.append((a_, a_ + 4, 12 + a_ + 4, 12 + a_))
            for si in (0, 2):
                for rr in range(3):
                    a_ = si * 4 + rr
                    faces.append((a_, a_ + 1, 12 + a_ + 1, 12 + a_))
            P._emit("iron", verts, faces)
            for si in (0, 2):
                for rr in (1, 2):
                    ox, oy, oz = verts[si * 4 + rr]
                    P.box((ox + (-sgn) * 0.06, oy, oz + (0.35 if si == 0 else -0.35)), (0.34, 0.34, 0.34), "brass")
    belt_y = side_pt(0, 2)[1]
    # portholes
    for i in range(c["ports"]):
        z = -L * 0.34 + i * (L * 0.68 / max(1, c["ports"] - 1))
        y = deck - 0.045 * H - 0.7
        for s in (-1, 1):
            xs = half(z) * 0.985
            rr = 0.26 + W * 0.005
            P.cyl((s * (xs - 0.1), y, z), (s * (xs + 0.22), y, z), rr, "lamp", 6)
            P.cyl((s * xs, y, z), (s * (xs + 0.14), y, z), rr * 1.55, "brass", 8)
    # casemate guns (dreadnought)
    for i in range(c["casemates"]):
        z = -L * 0.26 + i * (L * 0.52 / max(1, c["casemates"] - 1))
        for s in (-1, 1):
            xs = abs(side_pt(z, 2, off)[0]) + 0.3
            P.cyl((s * xs, belt_y, z), (s * (xs + 2.4), belt_y, z), 0.5, "iron", 6, 0.4)
            P.cyl((s * (xs + 2.0), belt_y, z), (s * (xs + 2.7), belt_y, z), 0.6, "brass", 6, 0.52)

    # --- keel, stern: rudder, elevators, gallery windows, lanterns
    P.box((0, keel * 0.97, -L * 0.08), (0.7, 1.1, L * 0.62), "iron", taper=0.8)
    for z in (-L * 0.3, L * 0.1):
        P.box((0, keel * 0.97 - 0.5, z), (0.4, 0.9, 1.4), "brass")
    zs = -L * 0.5
    P.prism([(0, deck - H * 0.2, zs + 4), (0, deck - H * 0.2, zs - 2.6), (0, deck + H * 0.04, zs - 3.4), (0, deck + H * 0.075, zs + 1)], 0.45, "verdigris")
    for s in (-1, 1):
        P.prism([(s * hw * 0.15, deck - H * 0.08, zs + 4), (s * hw * 0.7, deck - H * 0.08, zs + 3), (s * hw * 0.85, deck - H * 0.08, zs - 2.4), (s * hw * 0.15, deck - H * 0.08, zs - 3.8)], 0.3, "verdigris")
    for k in range(-2, 3):
        P.box((k * hw * 0.26, deck - H * 0.07, zs - 0.15), (hw * 0.16, H * 0.07, 0.3), "lamp")
    for s in (-1, 1):
        P.cyl((s * hw * 0.62, deck + 0.8, zs + 1), (s * hw * 0.62, deck + 2.6, zs + 1), 0.12, "brass", 4)
        P.ellipsoid((s * hw * 0.62, deck + 3.0, zs + 1), (0.5, 0.6, 0.5), "lamp", lat=4, lon=6)
    # bowsprit and ram
    bz = L * 0.5
    byt = deck + sheer(bz)
    P.cyl((0, byt - 0.3, bz - 4), (0, byt + H * 0.025, bz + L * 0.06), 0.4 + W * 0.008, "iron", 6, 0.12)
    P.cyl((0, byt - H * 0.17, bz - 1.5), (0, byt - H * 0.17, bz + 3.5), 0.5, "brass", 6, 0.05)
    for s in (-1, 1):
        P.ellipsoid((s * half(bz - 3) * 0.9, byt + 1.0, bz - 3), (0.45, 0.55, 0.45), "lamp", lat=4, lon=6)

    # --- sponsons + chimneys
    for cx, cz, ch in c["chimneys"]:
        sx = cx * W
        outboard = abs(cx) >= 0.4
        P.box((sx * 0.86, deck + 0.4, cz), (W * 0.16, 1.2, L * 0.1), "iron", taper=0.9) if outboard else None
        if outboard:
            P.box((sx * 0.86, deck + 1.1, cz), (W * 0.17, 0.2, L * 0.105), "brass")
            for dz in (-L * 0.025, L * 0.025):
                P.cyl((sx * 0.66, deck - H * 0.09, cz + dz), (sx * 0.9, deck + 0.1, cz + dz), 0.25, "brass", 5)
        P.cyl((sx, deck + 1.1, cz), (sx, ch * H, cz), W * 0.05, "iron", 12, W * 0.056)
        P.cyl((sx, deck + 0.9, cz), (sx, deck + 2.3, cz), W * 0.07, "copper", 12, W * 0.06)
        P.cyl((sx, ch * H * 0.62, cz), (sx, ch * H * 0.62 + 0.5, cz), W * 0.062, "brass", 12)
        P.cyl((sx, ch * H * 0.3, cz), (sx, ch * H * 0.3 + 0.4, cz), W * 0.06, "brass", 12)
        P.cyl((sx, ch * H - 0.2, cz), (sx, ch * H + 0.9, cz), W * 0.062, "brass", 12, W * 0.078)
        P.cyl((sx, ch * H + 0.85, cz), (sx, ch * H + 0.9, cz), W * 0.065, "iron", 12)
        P.cyl((sx, deck + 2.0, cz), (sx * 0.8, ch * H * 0.4, cz + 0.5), 0.1, "copper", 4)

    # --- envelopes (one, or several side by side) with bands, seams, caps, fins and rigging
    envs = c["envs"]
    ks = []
    for ei, ev in enumerate(envs):
        ex, by, brx, bry, brz = ev[:5]
        ezo = (ev[5] if len(ev) > 5 else 0.0) * L              # optional lengthwise offset: gasbags in tandem
        cx_, cy_, rx, ry, rz = ex * W, by * H, brx * W, bry * H, brz * L
        main = ei == 0
        k = P.envelope((cx_, cy_, ezo), rx, ry, rz, "canvas", rings=24 if main else 16, sides=28 if main else 20)
        ks.append((k, cx_, cy_, rx, ry, rz))
        nb = c["bands"] if main else max(3, c["bands"] // 2)
        for i in range(nb):
            t = -0.84 + i * (1.62 / max(1, nb - 1))
            kk = k(t) * 1.012
            P.band((cx_, cy_, t * rz + ezo), rx * kk, ry * kk, 0.32 + W * 0.011, "brass", 26 if main else 18, 4)
        ns = c["seams"] if main else max(4, c["seams"] // 2)
        for j in range(ns):
            a_ = j / ns * TAU
            prev = None
            for i in range(15):
                t = -0.9 + i * 1.8 / 14
                kk = k(t) * 1.006
                pt_ = (cx_ + rx * kk * math.cos(a_), cy_ + ry * kk * math.sin(a_), t * rz + ezo)
                if prev:
                    P.cyl(prev, pt_, 0.1 + W * 0.002, "seam", 4, caps=False)
                prev = pt_
        P.ellipsoid((cx_, cy_, rz * 0.985 + ezo), (rx * 0.2, ry * 0.2, rz * 0.035), "brass", lat=6, lon=10)
        P.ellipsoid((cx_, cy_, -rz * 0.985 + ezo), (rx * 0.12, ry * 0.12, rz * 0.04), "brass", lat=6, lon=10)
        for t in (-0.45, -0.1, 0.25):
            kk = k(t)
            P.band((cx_, cy_, t * rz + ezo), rx * kk * 1.02, ry * kk * 1.02, 0.18, "rope", 26 if main else 18, 4)
        # tail fins: a cross on the main envelope, a single top fin on the others
        for dx, dy, span in (((0.0, 1.0, 0.62 * ry), (1.0, 0.12, 0.8 * rx), (-1.0, 0.12, 0.8 * rx)) if main else ((0.0, 1.0, 0.5 * ry),)):
            ln = math.hypot(dx, dy)
            dx, dy = dx / ln, dy / ln

            def rad(t):
                kk = max(0.02, k(t))
                return 1.0 / math.sqrt((dx / (rx * kk)) ** 2 + (dy / (ry * kk)) ** 2)
            tf, tb = -0.52, -0.9
            pt = lambda t, rr: (cx_ + dx * rr, cy_ + dy * rr, t * rz + ezo)
            P.prism([pt(tf, rad(tf)), pt(-0.7, rad(-0.7) + span), pt(-0.93, rad(-0.93) + span * 0.75), pt(tb, rad(tb))], 0.35, "verdigris")
        # rigging from the rail to the envelope (only the outer side of a flanking envelope)
        for s in ((-1, 1) if ex == 0 else (1 if ex > 0 else -1,)):
            for i in range(c["rig"]):
                t = -0.62 + i * (1.24 / max(1, c["rig"] - 1))
                z = t * rz + ezo
                kk = k(t)
                P.cyl((s * half(z) * 0.95, deck + 1.0, z), (cx_ + s * rx * kk * 0.76, cy_ - ry * kk * 0.64, z), 0.12 + W * 0.003, "rope", 4)
                if i:
                    zp = (-0.62 + (i - 1) * (1.24 / max(1, c["rig"] - 1))) * rz + ezo
                    P.cyl((s * half(zp) * 0.95, deck + 1.0, zp), (cx_ + s * rx * k(t) * 0.76, cy_ - ry * k(t) * 0.64, z), 0.08, "rope", 3)
    k, cx0, cy_, rx, ry, rz = ks[0]
    centered = envs[0][0] == 0

    by0 = deck
    if c.get("case"):
        zc, lf, wfr, hf = c["case"]
        chh = H * hf
        P.box((0, deck + chh / 2, zc), (W * wfr, chh, L * lf), "iron", taper=0.8)
        P.box((0, deck + chh + 0.3, zc), (W * wfr * 1.04, 0.6, L * lf * 1.04), "verdigris", taper=0.8)
        for sd in (-1, 1):
            for i in range(7):
                P.box((sd * W * wfr * 0.5, deck + chh * 0.6, zc - L * lf * 0.42 + i * L * lf * 0.14), (0.3, chh * 0.2, L * lf * 0.06), "lamp")
            for i in range(9):
                P.box((sd * (W * wfr * 0.5 + 0.1), deck + chh * 0.2, zc - L * lf * 0.45 + i * L * lf * 0.11), (0.3, 0.4, 0.4), "brass")
        for i in range(-2, 3):
            P.box((i * W * wfr * 0.18, deck + chh * 0.6, zc + L * lf * 0.5 * 0.9), (W * wfr * 0.1, chh * 0.2, 0.3), "lamp")
        by0 = deck + chh + 0.6
    # --- bridge: tiers fit in the gap between the deck and the envelope belly
    bzp, bh, tiers = c["bridge"]
    top = by0 + H * bh
    clear = max(0.0, cy_ - ry * k(bzp / rz) - top - 0.5) if centered else c.get("bridge_clear", 14.0)
    P.box((0, by0 + H * bh * 0.5, bzp), (W * 0.26, H * bh, L * 0.1), "iron", taper=0.82)
    P.box((0, top + 0.3, bzp), (W * 0.31, 0.6, L * 0.118), "verdigris", taper=0.84)
    for dxw in (-1, 0, 1):
        P.box((dxw * W * 0.075, by0 + H * bh * 0.66, bzp + L * 0.05 * 0.86), (W * 0.055, H * bh * 0.2, 0.25), "lamp")
    for sd in (-1, 1):
        for dzw in (-1, 1):
            P.box((sd * W * 0.131, by0 + H * bh * 0.6, bzp + dzw * L * 0.02), (0.25, H * bh * 0.22, L * 0.03), "lamp")
        for zq in (-0.03, 0.0, 0.03):
            P.box((sd * W * 0.131, by0 + H * bh * 0.25, bzp + zq * L), (0.2, 0.5, 0.5), "brass")
    h2 = min(2.6, clear * 0.5)
    if h2 > 0.8:
        P.box((0, top + 0.6 + h2 / 2, bzp), (W * 0.2, h2, L * 0.07), "iron")
        P.box((0, top + 0.6 + h2 + 0.1, bzp), (W * 0.22, 0.2, L * 0.078), "brass")
        P.box((0, top + 0.6 + h2 * 0.6, bzp + L * 0.035), (W * 0.14, h2 * 0.35, 0.2), "lamp")
        top2 = top + 0.8 + h2
        if tiers >= 2 and clear > h2 + 2:
            h3 = min(2.2, (clear - h2) * 0.5)
            P.box((0, top2 + h3 / 2, bzp), (W * 0.15, h3, L * 0.05), "iron", taper=0.85)
            P.box((0, top2 + h3 + 0.2, bzp), (W * 0.17, 0.4, L * 0.058), "verdigris")
            P.box((0, top2 + h3 * 0.6, bzp + L * 0.024), (W * 0.09, h3 * 0.4, 0.2), "lamp")
            if tiers >= 3 and clear > h2 + h3 + 2:
                P.cyl((0, top2 + h3 + 0.4, bzp), (0, top2 + h3 + 4.0 if not centered else min(top2 + h3 + 4.0, cy_ - ry * k(bzp / rz) - 0.2), bzp), 0.2, "brass", 5, 0.1)
    # funnel-side vents and searchlight
    P.cyl((W * 0.07, top + 0.6, bzp - L * 0.03), (W * 0.07, top + 0.6 + max(0.8, h2 * 0.9), bzp - L * 0.03), 0.18, "iron", 5)
    P.cyl((-W * 0.09, top + 0.6, bzp + L * 0.02), (-W * 0.09, top + 1.2, bzp + L * 0.02), 0.4, "iron", 6)
    P.cyl((-W * 0.09, top + 1.2, bzp + L * 0.02), (-W * 0.09, top + 1.3, bzp + L * 0.045), 0.6, "brass", 8, 0.75)
    P.cyl((-W * 0.09, top + 1.3, bzp + L * 0.045), (-W * 0.09, top + 1.34, bzp + L * 0.047), 0.5, "lamp", 8)

    # --- barbettes, tesla pedestal
    for z in c["turrets"]:
        P.cyl((0, deck - 0.3, z), (0, deck + 0.3, z), c["barb"], "iron", 14)
        P.torus((0, deck + 0.3, z), c["barb"], 0.26, "brass", axis=(0, 1, 0), segs=18, sides=5)
    for i, (gx, gz) in enumerate(c.get("gatling", [])):
        P.cyl((gx * W, deck - 0.2, gz), (gx * W, deck + 0.3, gz), 1.7, "iron", 10)
    if c["coil"]:
        P.cyl((0, c["coil"][1] * H - 1.3, c["coil"][2]), (0, c["coil"][1] * H + 0.1, c["coil"][2]), 4.1, "brass", 14, 3.6)

    # --- torpedo racks (skiff)
    if c["torp"]:
        for s in (-1, 1):
            xt = s * hw * 1.07
            yt = keel * 0.35
            P.cyl((xt, yt, -L * 0.02), (xt, yt, L * 0.1), 0.95, "iron", 10)
            P.cyl((xt, yt, L * 0.1), (xt, yt, L * 0.3), 0.9, "brass", 10, 0.85)
            P.cyl((xt, yt, L * 0.3), (xt, yt, L * 0.34), 0.85, "brass", 10, 0.2)
            for z in (L * 0.0, L * 0.16, L * 0.26):
                P.torus((xt, yt, z), 0.95, 0.14, "iron", axis=(0, 0, 1), segs=14, sides=4)
            for k2 in range(4):
                a = k2 / 4 * TAU + 0.78
                P.prism([(xt + math.cos(a) * 0.9, yt + math.sin(a) * 0.9, -L * 0.02), (xt + math.cos(a) * 1.9, yt + math.sin(a) * 1.9, -L * 0.04),
                         (xt + math.cos(a) * 1.9, yt + math.sin(a) * 1.9, L * 0.01), (xt + math.cos(a) * 0.9, yt + math.sin(a) * 0.9, L * 0.03)], 0.18, "verdigris")
            for z in (L * 0.04, L * 0.2):
                P.cyl((s * hw * 0.8, keel * 0.2, z), (xt, yt + 0.8, z), 0.22, "brass", 5)

    # --- lifeboats on davits
    for i in range(c["boats"]):
        z = -L * 0.12 + i * (L * 0.22) - (c["boats"] - 1) * L * 0.05
        for s in (-1, 1):
            xs = half(z) * 0.98
            P.ellipsoid((s * (xs + 1.2), deck + 2.4, z), (0.9 + W * 0.02, 0.6 + W * 0.012, 2.6 + L * 0.014), "teak2", lat=6, lon=10)
            P.cyl((s * (xs + 1.2), deck + 2.9, z - 1.0), (s * (xs + 1.2), deck + 2.9, z + 1.0), 0.12, "brass", 4)
            for dz in (-1.2, 1.2):
                P.cyl((s * xs * 0.97, deck + 0.8, z + dz), (s * (xs + 1.2), deck + 3.4, z + dz), 0.1, "brass", 4)

    if c.get("boss"):
        # the glowing Aether Core in a brass cage under the keel, bow mandibles, ribbed flanks and tail exhausts
        cy0 = keel - 7.0
        P.ellipsoid((0, cy0, 0), (9.5, 9.5, 9.5), "lamp", lat=10, lon=16)
        for a_ in (0, 1, 2):
            P.torus((0, cy0, 0), 12.0, 0.9, "brass", axis=(math.cos(a_ * 1.05), 0, math.sin(a_ * 1.05)), segs=28, sides=5)
        P.torus((0, cy0, 0), 14.5, 1.1, "brass", axis=(0, 1, 0), segs=32, sides=5)
        for sx in (-1, 1):
            for sz in (-1, 1):
                P.cyl((sx * 6.0, keel * 0.95, sz * 14.0), (sx * 7.5, cy0 + 8.0, sz * 9.0), 0.8, "iron", 5)
        for s in (-1, 1):
            for dz in (0.0, 1.0):
                P.prism([(s * W * 0.10, deck - H * 0.10, L * 0.46 + dz * 6), (s * W * (0.30 + dz * 0.04), deck - H * 0.20, L * 0.5 + 20 + dz * 8), (s * W * (0.34 + dz * 0.04), deck - H * 0.22, L * 0.5 + 34 + dz * 10), (s * W * 0.16, deck - H * 0.12, L * 0.5 + 4)], 1.4, "iron")
        for i in range(11):
            z = -L * 0.38 + i * L * 0.084
            for s in (-1, 1):
                xs = half(z) * 0.98
                P.cyl((s * xs, deck - H * 0.1, z), (s * (xs + 1.4), keel * 0.78, z), 0.9, "brass", 5)
        for s in (-1, 1):
            for zz in (-L * 0.46, -L * 0.41):
                P.cyl((s * W * 0.18, deck + 1.0, zz), (s * W * 0.18, deck + H * 0.55, zz), W * 0.032, "iron", 10, W * 0.04)
                P.cyl((s * W * 0.18, deck + H * 0.55 - 0.3, zz), (s * W * 0.18, deck + H * 0.55 + 0.9, zz), W * 0.042, "brass", 10, W * 0.05)
    if c.get("carrier"):
        # hangar blocks on both flanks with glowing door strips, a landing pad amidships and four Aegis pylons
        for s in (-1, 1):
            P.box((s * W * 0.34, deck + H * 0.05, L * 0.02), (W * 0.2, H * 0.12, L * 0.34), "iron")
            P.box((s * W * 0.34, deck + H * 0.115, L * 0.02), (W * 0.22, 0.7, L * 0.36), "brass")
            for k in range(5):
                P.box((s * W * 0.445, deck + H * 0.05, L * 0.02 + (k - 2) * L * 0.065), (0.5, H * 0.09, L * 0.045), "glass")
                P.box((s * W * 0.447, deck + H * 0.015, L * 0.02 + (k - 2) * L * 0.065), (0.4, 0.4, L * 0.04), "lamp")
        P.cyl((0, deck + 0.4, 0), (0, deck + 1.0, 0), W * 0.12, "iron", 28)
        P.torus((0, deck + 1.05, 0), W * 0.12, 0.35, "brass", axis=(0, 1, 0), segs=32, sides=5)
        P.torus((0, deck + 1.05, 0), W * 0.06, 0.25, "lamp", axis=(0, 1, 0), segs=24, sides=4)
        for a_ in range(8):
            P.ellipsoid((W * 0.12 * math.cos(a_ * TAU / 8), deck + 1.3, W * 0.12 * math.sin(a_ * TAU / 8)), (0.4, 0.4, 0.4), "lamp", lat=4, lon=6)
        for sx in (-1, 1):
            for sz in (-1, 1):
                px, pz = sx * W * 0.3, sz * L * 0.3
                P.cyl((px, deck + 0.5, pz), (px, deck + H * 0.42, pz), 0.9, "iron", 8, 0.6)
                P.cyl((px, deck + H * 0.3, pz), (px, deck + H * 0.32, pz), 1.6, "brass", 10)
                P.ellipsoid((px, deck + H * 0.46, pz), (2.4, 2.4, 2.4), "glow", lat=6, lon=10)
    P.build(parent=r, name="hull")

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
    for s, n_ in ((1, "pod_l"), (-1, "pod_r")):
        pp = Piece(n_)
        pr = c["prop"]
        px, py, pz = s * hw * 1.18, keel * 0.38, -L * 0.5
        pp.ellipsoid((px, py, pz + 4.4), (pr * 0.17, pr * 0.17, 3.6), "iron", lat=8, lon=12)
        pp.cyl((px, py, pz + 0.8), (px, py, pz + 1.3), pr * 0.12, "brass", 8)
        pp.torus((px, py, pz + 1.7), pr * 1.1, 0.2 + pr * 0.012, "brass", axis=(0, 0, 1), segs=26, sides=4)
        for k2 in range(4):
            a = k2 / 4 * TAU + 0.78
            pp.cyl((px, py, pz + 1.7), (px + math.cos(a) * pr * 1.1, py + math.sin(a) * pr * 1.1, pz + 1.7), 0.09, "iron", 4)
        pp.cyl((s * hw * 0.8, py + 2.5, pz + 7), (px, py + 0.4, pz + 4.4), 0.3 + pr * 0.02, "brass", 6)
        pp.cyl((s * hw * 0.8, py - 0.6, pz + 5), (px, py - 0.3, pz + 4.4), 0.25 + pr * 0.015, "iron", 5)
        pp.build(parent=r, name=n_)
    return r


reset()
out = out_dir()
for name, cfg in SHIPS.items():
    reset()
    build(name, cfg)
    export(os.path.join(out, "airships"), name + ".glb")
    print("built", name)

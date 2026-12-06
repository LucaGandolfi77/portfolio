"""Builds one .glb per fictional SKU: assets/models/shoes/{sku}.glb, and writes assets/manifest.json entries.

  blender -b --factory-startup --python-exit-code 1 -P blender/build_shoes.py -- <data dir> <assets dir> [SKU ...]

Materials are named after the zones the game recolours (upper, overlay, midsole, outsole, lining,
laces, accent) so a colourway or flair still applies on top of the Blender model.
No SKU arguments builds the shoes listed in FIRST_SET; "all" builds the whole catalogue.
"""
import json
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import common as C  # noqa: E402

FIRST_SET = ["HAL-COUR84-001", "TMP-PACE82-001", "GRD-PUFF03-001", "PLS-DECK58-001", "MNL-OVER18-001", "NSC-SCRE13-001", "TMP-VECT19-002", "KTF-HYPE00-002"]
NT, NV = 36, 7          # grid density: keeps a shoe near 3-4k triangles


def zone_materials(s):
    c, m = s["colors"], s["materials"]
    rough = {"leather": 0.5, "tumbled": 0.6, "suede": 0.95, "nubuck": 0.9, "mesh": 0.8, "canvas": 0.92, "knit": 0.85, "ripstop": 0.7, "patent": 0.08}
    icy = m["sole"] == "icy"
    return {
        "upper": C.material("upper", c["upper"], rough.get(m["upper"], 0.7), coat=1.0 if m["upper"] == "patent" else 0.0),
        "overlay": C.material("overlay", c["overlay"], rough.get(m["overlay"], 0.7), coat=1.0 if m["overlay"] == "patent" else 0.0),
        "midsole": C.material("midsole", c["midsole"], 0.75),
        "outsole": C.material("outsole", c["outsole"], 0.1 if icy else 0.85, alpha=0.8 if icy else 1.0),
        "lining": C.material("lining", c["lining"], 0.95),
        "laces": C.material("laces", c["laces"], 0.9),
        "accent": C.material("accent", c["accent"], 0.5),
    }


def build(s, sil):
    mesh = C.Mesh(s["sku"], C.ZONES)
    T2 = math.tau
    P = lambda th, v, off=0.0: C.upper_point(sil, th, v, off)

    # upper walls: loft around the footprint
    mesh.grid(lambda i, j: P(T2 * i / NT, C.TOP_V * j / NV), NT, NV, "upper")

    # overlay panels, a hair outside the upper
    def panel(t0, t1, v0, v1, off=0.004, zone="overlay"):
        nt = max(4, int(NT * abs(t1 - t0) / T2))
        nv = max(2, int(NV * (v1 - v0)))
        mesh.grid(lambda i, j: P(t0 + (t1 - t0) * i / nt, v0 + (v1 - v0) * j / nv, off), nt, nv, zone)

    th = C.theta_of
    for name in sil["panels"]:
        if name == "toe":
            panel(th(0.8), T2 - th(0.8), 0, C.TOP_V)
        elif name == "heel":
            panel(-th(0.2), th(0.2), 0, 0.7)
        elif name == "mudguard":
            panel(0, T2, 0, 0.17)
        elif name == "eyestay":
            a, b = th(sil["laces"][0] - 0.03), th(sil["laces"][1] + 0.03)
            panel(a, b, 0.7, C.TOP_V)
            panel(T2 - b, T2 - a, 0.7, C.TOP_V)
        elif name == "quarter":
            panel(th(0.3), th(0.62), 0.2, 0.6)
            panel(T2 - th(0.62), T2 - th(0.3), 0.2, 0.6)
        elif name == "ankle":
            panel(-th(0.33), th(0.33), 0.5, C.TOP_V)
    if sil.get("toeCap"):
        panel(th(0.86), T2 - th(0.86), 0, 0.42, 0.006, "midsole")
    if sil.get("foxing"):
        panel(0, T2, 0.05, 0.1, 0.008, "accent")

    # top: collar opening (lining), tongue, vamp
    def cap(u0, u1, crown, zone, nu=8, nw=4):
        def fn(i, j):
            u = u0 + (u1 - u0) * j / nu
            t = C.theta_of(u)
            L, R = P(t, C.TOP_V), P(T2 - t, C.TOP_V)
            k = 1 - (2 * i / nw - 1) ** 2
            fade = math.sin(math.pi * ((j / nu) * 0.9 + 0.05))
            a = i / nw
            return (L[0] + (R[0] - L[0]) * a, L[1] + (R[1] - L[1]) * a + crown * k * fade, L[2] + (R[2] - L[2]) * a)
        mesh.grid(fn, nw, nu, zone, flip=True)

    o0, o1 = sil["opening"]
    l1 = sil["laces"][1]
    cap(o0, o1, -0.05, "lining")
    cap(o1 - 0.01, l1 + 0.04, 0.01 + sil["tongue"] * 0.5, "upper")
    cap(l1 + 0.03, 0.995, 0.012, "upper", nu=5)

    # soles as slabs between two height curves
    def slab(lower, upper, flare, zone, n=40, rows=3):
        ring = []
        for i in range(n):
            t = T2 * i / n
            u = C.u_of(t)
            side = 1.0 if math.sin(t) >= 0 else -1.0
            w = (C.curve(sil["W"], u) + flare) * abs(math.sin(t)) ** 0.38
            ring.append(((u - 0.5) * (1 + flare * 1.4), side * w, u))
        for r in range(rows):
            for i in range(n):
                a, b = ring[i], ring[(i + 1) % n]
                y0 = lambda p, k: lower(p[2]) + (upper(p[2]) - lower(p[2])) * k
                mesh.face([(a[0], y0(a, r / rows), a[1]), (b[0], y0(b, r / rows), b[1]), (b[0], y0(b, (r + 1) / rows), b[1]), (a[0], y0(a, (r + 1) / rows), a[1])], zone)
        # caps
        for k, y in ((0, lower), (1, upper)):
            for i in range(n // 2 - 1):
                a, b, c, d = ring[i], ring[i + 1], ring[(n - i - 1) % n], ring[(n - i - 2) % n]
                quad = [(a[0], y(a[2]), a[1]), (b[0], y(b[2]), b[1]), (d[0], y(d[2]), d[1]), (c[0], y(c[2]), c[1])]
                mesh.face(quad if k else quad[::-1], zone)

    sp = lambda u: C.sole_profile(sil, u)
    flare = sil["sole"]["flare"]
    slab(lambda u: sp(u)[1], lambda u: sp(u)[2], flare, "midsole")
    slab(lambda u: sp(u)[0], lambda u: sp(u)[1], flare + 0.003, "outsole", rows=1)

    # laces as thin ribbons across the throat
    pts = []
    u0, u1, count = sil["laces"]
    for k in range(count):
        u = u0 + (u1 - u0) * k / max(1, count - 1)
        pts.append((P(th(u), C.TOP_V - 0.03, 0.006), P(T2 - th(u), C.TOP_V - 0.03, 0.006)))
    for (L, R) in pts:
        mid = ((L[0] + R[0]) / 2, (L[1] + R[1]) / 2 + 0.012, (L[2] + R[2]) / 2)
        mesh.face([(L[0] - 0.006, L[1], L[2]), (mid[0] - 0.006, mid[1], mid[2]), (mid[0] + 0.006, mid[1], mid[2]), (L[0] + 0.006, L[1], L[2])], "laces")
        mesh.face([(R[0] - 0.006, R[1], R[2]), (mid[0] - 0.006, mid[1], mid[2]), (mid[0] + 0.006, mid[1], mid[2]), (R[0] + 0.006, R[1], R[2])], "laces")

    # heel tab
    h = P(0, C.TOP_V * 0.92, 0.004)
    for z in (-0.022, 0.022):
        pass
    mesh.face([(h[0] - 0.012, h[1] - 0.045, -0.022), (h[0] - 0.012, h[1] + 0.025, -0.022), (h[0] - 0.012, h[1] + 0.025, 0.022), (h[0] - 0.012, h[1] - 0.045, 0.022)], "accent")

    obj = mesh.finish(zone_materials(s))
    obj.name = s["sku"]
    return obj


def main():
    data_dir, assets_dir = C.args()
    wanted = sys.argv[sys.argv.index("--") + 3:]
    cat = C.load_json(os.path.join(data_dir, "sneakers.json"))
    sil = C.load_json(os.path.join(data_dir, "silhouettes.json"))["types"]
    if wanted == ["all"]:
        wanted = [s["sku"] for s in cat["sneakers"]]
    elif not wanted:
        wanted = FIRST_SET
    manifest_path = os.path.join(assets_dir, "manifest.json")
    manifest = C.load_json(manifest_path) if os.path.exists(manifest_path) else {"version": 1, "shoes": {}, "crates": {}, "textures": {}}
    for s in cat["sneakers"]:
        if s["sku"] not in wanted:
            continue
        C.reset()
        obj = build(s, sil[s["silhouette"]])
        tris = C.triangle_count([obj])
        rel = f"models/shoes/{s['sku']}.glb"
        out = os.path.join(assets_dir, rel)
        C.export_glb(out)
        manifest["shoes"][s["sku"]] = {"file": rel, "tris": tris, "bytes": os.path.getsize(out)}
        print(f"{s['sku']}: {tris} tris, {os.path.getsize(out)} bytes")
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2, sort_keys=True)


main()

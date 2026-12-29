"""
Seta e Silicio: le persone (npm run people, compreso in npm run kit).

    blender -b --factory-startup --python blender/build_people.py [-- mei nainai ...]

Scrive blender/people/<id>.glb, uno per personaggio, che scripts/pack-people.mjs
comprime in public/models/people/. Senza argomenti li rifà tutti.
"""
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from people import (Body, V, cap, chain, disc, ell, hair_color, lin, loft, mirror, noise, rbox, rotate, smax, smin,  # noqa: E402
                    smooth, strands, sub)

OUT = os.path.join(HERE, "people")


def material(name, rough, metal=0.0, glow=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    if glow:
        b.inputs["Emission Color"].default_value = (*lin(glow), 1)
        b.inputs["Emission Strength"].default_value = 1.0
    return m


def mei():
    """Ingegnera, trent'anni: giacca corta color tè verde, coda bassa legata con un filo d'oro."""
    b = Body("mei", head=1.09, skin=0xF7D8BE, hair=0x3A2B27,
             extra={"tail1": ("head", (0, 1.455, -.115)), "tail2": ("tail1", (0, 1.335, -.150))})
    b.head(jaw=.93, cheek=1.05, lip=0xC0675C, lashes=1.0, eye=1.17, brow_w=.0023)

    def hair(q):
        m = mirror(q)
        d = cap(q, .007, face=(.004, -.062, .116), fr=(.083, .104, .088), low=-.045)
        # frangia aperta da un lato e ciocche che scendono davanti alle orecchie
        for pts in ([(.022, .106, .056, .030), (.056, .080, .086, .024), (.083, .038, .072, .018), (.092, -.008, .042, .009), (.090, -.052, .034, .003)],
                    [(.018, .108, .056, .030), (-.028, .086, .092, .027), (-.069, .046, .083, .020), (-.090, .000, .048, .010), (-.091, -.058, .036, .003)],
                    [(.020, .110, .060, .024), (-.006, .084, .100, .017), (-.030, .054, .105, .011), (-.044, .030, .102, .003)],
                    [(.024, .108, .060, .020), (.030, .080, .100, .014), (.044, .052, .099, .009), (.054, .034, .094, .003)]):
            d = smin(d, chain(q, pts, 6), .012)
        d = smin(d, chain(m, [(.084, .028, -.020, .022), (.082, -.016, -.048, .022), (.052, -.034, -.082, .024), (.014, -.026, -.108, .022)]), .022)
        return d + strands(q, .0011, 30)
    b.hsolid(hair, (-.13, -.10, -.16), (.13, .16, .13), .0036, 3000, hair_color(b.hair))

    def tail(p):
        d = chain(p, [(0, 1.462, -.108, .024), (0, 1.452, -.140, .030), (.004, 1.390, -.166, .036), (.010, 1.300, -.160, .034),
                      (.016, 1.215, -.146, .024), (.020, 1.150, -.142, .006)], 6, flat=((0, 0, 1), .8))
        a = np.arctan2(p[..., 0] - .006, p[..., 2] + .15)
        return d + .0022 * np.sin(a * 7 + p[..., 1] * 26)

    def tw(v):
        t2 = 1 - smooth(1.27, 1.37, v[:, 1])
        h = smooth(1.445, 1.47, v[:, 1])
        return {"head": h, "tail1": (1 - h) * (1 - t2), "tail2": t2 * (1 - h)}
    b.solid(tail, (-.07, 1.13, -.22), (.08, 1.50, -.07), .0045, 700, lambda v, n: hair_color(b.hair)((v - b.H), n), tw)
    b.ring(lambda p: chain(p, [(.024 * np.cos(a), 1.456 + .004 * np.sin(a), -.131 + .026 * np.sin(a) * .5, .0065) for a in np.linspace(0, 6.283, 10)], 2),
           0xD9A441, 160, (-.05, 1.42, -.17), (.05, 1.49, -.09), "head", voxel=.004)

    # maglietta chiara sotto, giacca a tre quarti con chiusura in diagonale
    b.trousers(0x4A5C78, r=(.078, .077, .062, .056, .054), end=.085, tris=1300)
    b.shoes(0xE8E1D4, sole=0xF6F1E6, toe=1.0)
    sl = b.sleeve(r=(.053, .046, .043, .044, .049), end=.90)
    f = b.top([(.755, 0, .002, .163, .124, 2.2), (.86, 0, .000, .149, .115, 2.2), (.99, 0, .002, .117, .093, 2.2),
               (1.13, 0, .010, .130, .106, 2.2), (1.215, 0, .000, .132, .090, 2.2), (1.275, 0, -.010, .100, .070, 2.1),
               (1.318, 0, -.014, .060, .056, 2.0)], 0x69ADA3, sl, 3000, hem=.0030, hem_n=5)
    b.cuffs(sl, 0xF1E6CF, .032, end=.90)
    b.band(b.body_sdf, .754, .770, 0xF1E6CF, .0024, 420)
    b.band(b.body_sdf, .779, .783, 0xE0AE4C, .0020, 300, voxel=.0035)
    b.on_torso([(.030, 1.300, 1), (.012, 1.268, 1), (-.038, 1.222, 1), (-.086, 1.160, 1), (-.098, 1.06, 1), (-.108, .93, 1), (-.120, .775, 1)],
               .0052, 0xF1E6CF, 420)
    for x, y in ((-.046, 1.212), (-.089, 1.142), (-.098, 1.05)):       # alamari
        b.on_torso([(x - .020, y + .003, 1), (x, y, 1), (x + .020, y - .003, 1)], .0050, 0xD9A441, 70, lift=.004)
    st = b.stoop

    def collar(p):
        ring = loft(p, [(1.285, 0, -.015, .066, .062, 2), (1.318, 0, -.016, .060, .058, 2), (1.350, 0, -.018, .0575, .0565, 2)], .005)
        ring = sub(ring, loft(p, [(1.27, 0, -.016, .060, .056, 2), (1.36, 0, -.018, .0525, .0515, 2)], .001), .003)
        return sub(ring, ell(p, (.012, 1.352, .050), (.020, .034, .03)), .006)
    b.ring(collar, 0xF1E6CF, 700, (-.08, 1.27, -.09), (.08, 1.37, .06), "neck", voxel=.0028)

    # borsa a tracolla
    b.on_torso([(-.090, 1.262, 1), (-.040, 1.17, 1), (.050, 1.03, 1), (.128, .915, 1)], .0120, 0x8A5A3C, 300, lift=.003, flat=((0, 0, 1), .42))
    b.on_torso([(-.085, 1.262, -1), (-.030, 1.17, -1), (.060, 1.03, -1), (.128, .915, -1)], .0120, 0x8A5A3C, 300, lift=.003, flat=((0, 0, 1), .42))
    b.solid(lambda p: rbox(rotate(p, (.188, .845, .012), rz=.10, ry=0), (.026, .062, .080), .022), (.13, .76, -.09), (.25, .93, .11), .006, 420,
            lambda v, n: np.where((v[:, 1] > .858 - .0)[:, None], lin(0x7A4C31), lin(0x9A6847)), lambda v: {"hips": np.ones(len(v))})
    b.hands(1500)
    return b


def nainai():
    """Ah-Xiu, ottantadue anni: tunica di cotone stampato a indaco del Jiangnan, crocchia con spillone d'argento."""
    b = Body("nainai", s=.925, wide=1.08, stoop=.030, head=1.05, skin=0xEFCBAE, hair=0xDDDAD4)
    b.head(jaw=1.05, cheek=1.18, age=1.0, lip=0xB56E62, lashes=.72, eye=.86, smile=1.5, nose=1.08, brow_c=0xA9A39B, brow_w=.0026,
           iris=0x33221A, brow_arch=.001)

    def hair(q):
        d = cap(q, .006, face=(0, -.048, .112), fr=(.088, .108, .086), low=-.035)
        m = mirror(q)
        d = smin(d, chain(m, [(.012, .124, .058, .022), (.056, .098, .070, .020), (.090, .040, .036, .018), (.088, -.004, -.014, .015),
                              (.050, -.010, -.080, .016)]), .02)
        a = q[..., 0] * 46 / (1 + 3 * np.abs(q[..., 2] - .06))
        d = d + .0013 * np.sin(a * 3 + 1.5 * np.sin(q[..., 1] * 20))
        bun = ell(q, (0, .058, -.132), (.046, .044, .036))
        t = np.arctan2(q[..., 1] - .058, q[..., 0])
        r = np.hypot(q[..., 1] - .058, q[..., 0])
        bun = bun + .0028 * np.sin(t * 2 + r * 330)
        return smin(d, bun, .012)
    b.hsolid(hair, (-.13, -.08, -.19), (.13, .17, .13), .0042, 1900, hair_color(b.hair, 1.10, centre=(0, .058), streak=.30, freq=30))
    b.hsolid(lambda q: smin(chain(q, [(-.062, .086, -.128, .0028), (.066, .040, -.140, .0034)], 1), ell(q, (.070, .038, -.141), .0085), .004),
             (-.08, .02, -.17), (.09, .10, -.10), .0026, 150, lambda q, n: np.where((q[:, 0] > .060)[:, None], lin(0x7FB79A), lin(0xD7DADB)),
             mat="shell", ao=False)

    b.trousers(0x555B69, r=(.086, .088, .074, .072, .074), end=.095, tris=1200)
    b.shoes(0x3A3940, sole=0xEDE6D8, sole_h=.016, strap=None)
    sl = b.sleeve(r=(.060, .054, .052, .054, .060), end=.93)
    a0, b0, c0 = b.arm_axis()
    ax = (c0 - b0) / np.linalg.norm(c0 - b0)
    b.top([(.640, 0, .000, .178, .142, 2.2), (.78, 0, .004, .168, .136, 2.2), (.92, 0, .010, .156, .130, 2.2), (1.06, 0, .010, .150, .126, 2.2),
           (1.17, 0, .000, .146, .112, 2.2), (1.255, 0, -.010, .116, .082, 2.1), (1.315, 0, -.012, .066, .060, 2)],
          0x46689C, sl, 2800, hem=.004, hem_n=5, skirt=.7)
    b.cuffs(sl, 0x2F4A73, .040, end=.93)
    b.band(b.body_sdf, .638, .668, 0x2F4A73, .0026, 520)
    # fiorellini riservati in bianco sul fondo indaco (lan yin hua bu)
    b.print_flowers(.056, .0130, 0xE6EDF2, keep=lambda v: v[:, 1] > .69)
    b.print_flowers(.034, .0034, 0xE6EDF2, keep=lambda v: v[:, 1] > .69, seed=9)
    # chiusura sul fianco destro, bordata di chiaro
    b.on_torso([(.000, 1.292, 1), (-.020, 1.245, 1), (-.075, 1.212, 1), (-.124, 1.165, 1), (-.143, 1.06, 1), (-.150, .92, 1)], .0055, 0xDCE3EA, 380)
    for x, y in ((-.036, 1.228), (-.104, 1.188), (-.142, 1.08)):
        b.on_torso([(x - .016, y + .012, 1), (x, y, 1), (x + .014, y - .012, 1)], .0055, 0xC9785A, 70, lift=.004)
    s0 = b.stoop

    def collar(p):
        ring = loft(p, [(1.285, 0, -.014 + s0, .072, .066, 2), (1.345, 0, -.016 + s0 * 1.2, .061, .060, 2)], .005)
        ring = sub(ring, loft(p, [(1.26, 0, -.014 + s0, .067, .060, 2), (1.36, 0, -.016 + s0 * 1.2, .055, .054, 2)], .001), .003)
        return sub(ring, ell(p, (0, 1.350, .074), (.014, .040, .03)), .006)
    b.ring(collar, 0x2F4A73, 700, (-.09, 1.27, -.08), (.09, 1.36, .10), "neck", voxel=.0030)
    # bracciale di giada
    w = b0 + (c0 - b0) * .985
    e1 = V(0, 0, 1)
    e2 = np.cross(ax, e1)
    b.solid(lambda p: chain(p, [(*(w + (e1 * np.cos(t) + e2 * np.sin(t)) * .029), .0062) for t in np.linspace(0, 6.283, 12)], 2),
            w - .045, w + .045, .0040, 220, lambda v, n: np.tile(lin(0x86BFA0), (len(v), 1)), lambda v: {"handL": np.ones(len(v))}, "shell", ao=False)
    b.hands(1500, size=.96)
    return b


CAST = {f.__name__: f for f in (mei, nainai)}


def main():
    want = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(CAST)
    os.makedirs(OUT, exist_ok=True)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    mats = {"soft": material("soft", .86), "shell": material("shell", .30, .12), "glow": material("glow", .4, 0, 0x7FE3D4)}
    for cid in want:
        CAST[cid]().p.export(os.path.join(OUT, f"{cid}.glb"), mats)


main()

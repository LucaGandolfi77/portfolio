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
from people import (Body, V, cap, chain, disc, ell, flower, hair_color, lin, loft, mirror, noise, rbox, rotate, smax, smin,  # noqa: E402
                    smooth, strands, stroke, sub)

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
    b.trousers(0x4A5C78, r=(.078, .077, .062, .056, .054), end=.085, tris=1700)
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

    b.trousers(0x555B69, top=0.8, r=(.086, .088, .074, .072, .074), end=.095, tris=1200)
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


def flat_color(h):
    c = lin(h)
    return lambda v, n: np.tile(c, (len(v), 1))


def hao7():
    """Androide di cura: gusci di ceramica bianca, giunti di grafite, occhi di luce, un foulard a indaco cucito da Ah-Xiu."""
    b = Body("hao7", s=1.02, wide=.98, head=1.06, skin=0xF1F0EA, hair=0xDCE1E0)
    white, dark = 0xF1F0EA, 0x3E5057

    def skull(q):
        d = ell(q, (0, .020, -.004), (.098, .110, .104))
        d = smin(d, ell(q, (0, -.050, .022), (.070, .058, .070)), .06)
        return d

    b.hsolid(skull, (-.12, -.13, -.13), (.12, .15, .13), .0040, 1900, flat_color(white), mat="shell")
    # visiera scura: un ovale morbido sul davanti
    def visor(q):
        r = ell(q, (0, .004, .100), (.076, .047, .080))
        return smax(skull(q) - .0016, r, .004)
    b.hsolid(visor, (-.09, -.055, .02), (.09, .065, .12), .0030, 1100, flat_color(0x20343B), mat="shell", ao=False)
    # orecchie-antenna e piuma dell'airone
    for m in (1, -1):
        b.hsolid(lambda q, m=m: smin(ell(q, (m * .098, .004, -.012), (.011, .030, .030)), ell(q, (m * .108, .004, -.012), (.006, .016, .016)), .006),
                 (min(m * .08, m * .12), -.035, -.05), (max(m * .08, m * .12), .042, .026), .0032, 260, flat_color(0x4E8F9C), mat="shell")
    for x, l in ((-.012, 1.0), (.012, .82)):
        b.hsolid(lambda q, x=x, l=l: chain(q, [(x, .104, -.052, .0085), (x * 1.5, .112, -.098, .0080), (x * 2.0, .092, -.098 - .050 * l, .0056), (x * 2.4, .056, -.098 - .082 * l, .0014)], 5),
                 (-.05, .04, -.21), (.05, .13, -.03), .0032, 170, flat_color(0x5FA9B4), mat="shell")
    b.p.bones["mouth"] = ("head", tuple((b.H + V(0, -.0282, .09) * b.hs) * b.s))
    st = b.S(lambda p: smin(visor(b.to_head(p)), skull(b.to_head(p)), 0) * b.hs)
    k, H = b.hs * b.s, b.H * b.s

    def put(uvt, bone, lift, h=0xFFFFFF, mat="glow"):
        uv, tr = uvt
        b.p.decal(st, [(H[0] + x * k, H[1] + y * k) for x, y in uv], tr, lin(h), {bone: 1.0}, lift * k, mat, z0=H[2] + .14 * k)
    for m in (1, -1):
        put(disc(m * .034, .003, .0125, .0165, 3, 26, 2.2), "gaze", .0014)
    put(stroke([(-.0135, -.0225, .0003), (-.007, -.0262, .0013), (0, -.0274, .0015), (.007, -.0262, .0013), (.0135, -.0225, .0003)], 5), "head", .0013)
    put(disc(0, -.0282, .0080, .0062, 2, 18), "mouth", .0016)

    # collo a soffietto, foulard annodato con i fiorellini di Ah-Xiu
    def neck(p):
        y = p[..., 1]
        return chain(p, [(0, 1.27, -.012, .046), (0, 1.345, -.010, .040), (0, 1.40, -.004, .040)]) + .0022 * np.sin(y * 330)
    b.plain(neck, (-.07, 1.24, -.08), (.07, 1.42, .06), .0044, 420, dark, "neck")

    # busto: guscio a uovo, addome di grafite, bacino
    chest_rows = [(1.020, 0, .002, .098, .082, 2.2), (1.09, 0, .008, .132, .104, 2.3), (1.18, 0, .006, .148, .108, 2.3),
                  (1.255, 0, -.004, .126, .088, 2.2), (1.312, 0, -.012, .062, .056, 2)]
    T = lambda p: loft(p, chest_rows, .020)
    b.torso = b.body_sdf = T

    chest_w = lambda v: {"chest": np.ones(len(v), np.float32)}
    b.solid(T, (-.18, .99, -.13), (.18, 1.34, .14), .0068, 1500, flat_color(white), chest_w, "shell")

    b.band(T, 1.024, 1.036, 0x4E8F9C, .0024, 320, chest_w, .0050, "shell")
    b.band(T, 1.1065, 1.1095, 0x9FB0B0, .0012, 260, chest_w, .0036, "shell")

    def belly(p):
        return loft(p, [(.905, 0, .000, .096, .078, 2), (.98, 0, .002, .084, .070, 2), (1.055, 0, .002, .090, .074, 2)], .01) + .0024 * np.sin(p[..., 1] * 230)
    b.solid(belly, (-.12, .88, -.10), (.12, 1.08, .10), .0060, 620, flat_color(dark),
            lambda v: {"hips": 1 - smooth(.93, 1.0, v[:, 1]), "spine": smooth(.93, 1.0, v[:, 1])})
    pelvis = lambda p: smin(loft(p, [(.835, 0, 0, .100, .078, 2.2), (.90, 0, 0, .128, .098, 2.3), (.945, 0, 0, .108, .086, 2.2)], .018),
                            ell(p, (0, .830, 0), (.052, .050, .062)), .04)
    b.solid(pelvis, (-.15, .77, -.12), (.15, .97, .12), .0066, 760, flat_color(white), lambda v: {"hips": np.ones(len(v), np.float32)}, "shell")

    # luce sul petto: un cerchio sottile che respira
    ts = b.S(T)
    ring_uv, ring_tr = [], []
    for i in range(28):
        a = i / 28 * 6.28318
        for r in (.0145, .0190):
            ring_uv.append(((-.062 + np.cos(a) * r) * b.s, (1.200 + np.sin(a) * r) * b.s))
        j = (i + 1) % 28
        ring_tr += [(2 * i, 2 * i + 1, 2 * j + 1), (2 * i, 2 * j + 1, 2 * j)]
    b.p.decal(ts, ring_uv, ring_tr, lin(0xFFFFFF), {"chest": 1.0}, .0016, "glow", z0=.2)

    # arti: giunti scuri e gusci
    a, e, w = b.arm_axis()
    d1, d2 = (e - a) / np.linalg.norm(e - a), (w - e) / np.linalg.norm(w - e)
    P = lambda q, r: (*q, r)
    b.pair(lambda q: smin(ell(q, tuple(a + V(-.004, -.008, 0)), (.047, .047, .047)), chain(q, [P(a, .030), P(e, .027)]), .01), (.09, 1.02, -.07), (.31, 1.31, .06), .0055, 520, dark, "arm")
    b.pair(lambda q: chain(q, [P(a + d1 * .048, .046), P(a + d1 * .10, .049), P(a + d1 * .175, .042)]), (.11, 1.04, -.07), (.31, 1.27, .06), .0055, 520, white, "arm", "shell")
    b.pair(lambda q: smin(ell(q, tuple(e), (.034, .034, .034)), chain(q, [P(e, .025), P(w, .022)]), .008), (.22, .83, -.05), (.44, 1.10, .06), .0050, 420, dark, "fore")

    guard = lambda q: chain(q, [P(e + d2 * .040, .037), P(e + d2 * .095, .043), P(e + d2 * .170, .034)])
    b.pair(guard, (.22, .85, -.05), (.44, 1.06, .06), .0052, 520, white, "fore", "shell")
    b.pair(lambda q: smax(guard(q) - .0022, np.abs((q - e) @ d2 - .150) - .006, .003), (.30, .84, -.05), (.44, .96, .06), .0040, 200, 0x4E8F9C, "fore", "shell")
    b.hands(1500, size=1.0, mat="shell", col=0xE7EAE6)
    lx = .083 * b.wide
    b.pair(lambda q: smin(chain(q, [(lx - .008, .835, 0, .050), (lx, .50, .008, .034)]), ell(q, (lx, .475, .010), (.043, .043, .043)), .01), (.02, .42, -.07), (.16, .90, .08), .0065, 460, dark, "leg")
    b.pair(lambda q: chain(q, [(lx - .004, .775, .002, .066), (lx - .002, .67, .006, .066), (lx, .555, .008, .050)]), (.0, .48, -.09), (.17, .86, .09), .0065, 620, white, "leg", "shell")
    b.pair(lambda q: chain(q, [(lx, .46, .008, .031), (lx, .09, -.006, .028)]), (.03, .04, -.06), (.15, .50, .07), .0060, 300, dark, "shin")
    b.pair(lambda q: chain(q, [(lx, .395, .012, .047), (lx, .31, .004, .055), (lx, .165, -.004, .040)]), (.02, .11, -.08), (.16, .46, .09), .0060, 620, white, "shin", "shell")
    b.shoes(white, sole=0x4E8F9C, tris=900, toe=1.06, mat="shell")

    # foulard: anello morbido, nodo di lato e due punte
    def scarf(p):
        r = chain(p, [(np.cos(t) * .066, 1.312 + .010 * np.sin(t * 2 + 1) - .012 * np.sin(t), -.010 + np.sin(t) * .064, .0205 + .003 * np.sin(t * 3)) for t in np.linspace(0, 6.2832, 15)], 3)
        a = np.arctan2(p[..., 2] + .01, p[..., 0])
        r = r + .0028 * np.sin(a * 5 + p[..., 1] * 190)
        r = smin(r, ell(p, (.044, 1.288, .062), (.020, .018, .016)), .006)
        r = smin(r, chain(p, [(.046, 1.280, .068, .012), (.062, 1.235, .092, .021), (.070, 1.180, .104, .024), (.074, 1.150, .106, .010)], 5, flat=((.25, .1, 1), .34)), .006)
        return smin(r, chain(p, [(.040, 1.282, .070, .011), (.030, 1.245, .098, .018), (.022, 1.205, .112, .020), (.018, 1.180, .114, .008)], 5, flat=((-.2, .1, 1), .34)), .006)
    part = b.solid(scarf, (-.11, 1.13, -.10), (.12, 1.35, .13), .0040, 1700, flat_color(0x46689C),
                   lambda v: {"neck": .5 * smooth(1.27, 1.30, v[:, 1]), "chest": 1 - .5 * smooth(1.27, 1.30, v[:, 1])})
    f1 = flower(.0100 * b.s)
    b.p.scatter(part, b.S(scarf), f1, .034 * b.s, lin(0xE6EDF2), lambda v: {"neck": .5 * smooth(1.27, 1.30, v[:, 1] / b.s), "chest": 1 - .5 * smooth(1.27, 1.30, v[:, 1] / b.s)}, lift=.0014)
    return b


def short_hair(b, col=None, grow=.007, face=(0, -.050, .116), fr=(.086, .110, .088), low=-.030, tris=1900, locks=(), k=.014, light=1.35, **kw):
    """Taglio corto: calotta più ciocche appoggiate."""
    def f(q):
        d = cap(q, grow, face, fr, low)
        for pts in locks:
            d = smin(d, chain(q, pts, 5), k)
        return d + strands(q, .0012, 28)
    b.hsolid(f, (-.14, -.12, -.16), (.14, .19, .14), .0040, tris, hair_color(b.hair if col is None else lin(col), light, **kw))


def chen():
    """Calligrafo di ottant'anni: veste di lino lunga, barba sottile, un esoscheletro leggero che aiuta il braccio destro."""
    b = Body("chen", s=1.03, wide=.97, stoop=.018, head=1.03, skin=0xE9C5A4, hair=0xE6E2DA)
    b.head(jaw=.94, chin=.006, cheek=.92, age=1.0, lip=0xA9675A, lashes=.55, eye=.88, nose=1.14, brow_c=0xE2DED6, brow_w=.0042, iris=0x3A2A1F, brow_arch=.002)
    short_hair(b, face=(0, -.040, .112), fr=(.090, .122, .096), low=-.050, tris=1700, light=1.08, centre=(0, .02),
               locks=[[(.020, .128, .010, .018), (.060, .108, .002, .020), (.090, .050, -.018, .016), (.094, -.010, -.030, .010)],
                      [(-.020, .128, .010, .018), (-.060, .108, .002, .020), (-.090, .050, -.018, .016), (-.094, -.010, -.030, .010)]])

    def beard(q):
        d = chain(q, [(0, -.080, .090, .007), (0, -.100, .086, .018), (0, -.132, .086, .019), (.002, -.175, .084, .013), (.004, -.228, .080, .003)], 6, flat=((0, 0, 1), .62))
        m = mirror(q)
        d = smin(d, chain(m, [(.006, -.046, .108, .0050), (.022, -.053, .103, .0050), (.034, -.074, .092, .0034), (.038, -.098, .083, .0010)], 5), .004)
        return d + .0015 * np.sin(q[..., 0] * 420 + 2 * np.sin(q[..., 1] * 40))
    b.hsolid(beard, (-.055, -.24, .055), (.055, -.030, .125), .0030, 900, hair_color(b.hair, 1.0, streak=.2), ao=False)

    b.trousers(0x6B6458, top=0.61, r=(.080, .078, .066, .064, .066), end=.090, tris=1100)
    b.shoes(0x3B3632, sole=0xEDE6D8, sole_h=.018, toe=.98)
    sl = b.sleeve(r=(.056, .050, .050, .056, .066), end=.94)
    b.top([(.470, 0, .002, .176, .140, 2.2), (.62, 0, .002, .164, .130, 2.2), (.80, 0, .002, .150, .120, 2.2), (.97, 0, .004, .134, .108, 2.2),
           (1.12, 0, .006, .138, .108, 2.2), (1.22, 0, -.004, .138, .096, 2.2), (1.280, 0, -.010, .098, .070, 2.1), (1.318, 0, -.012, .062, .057, 2)],
          0xCBB993, sl, 3200, hem=.0050, hem_n=6, skirt=.8, knee=.55)
    b.cuffs(sl, 0xEDE4CF, .034, end=.94)
    b.band(b.body_sdf, .470, .484, 0x8A7A5C, .0024, 420)
    b.collar(0x8A7A5C)
    b.on_torso([(.000, 1.292, 1), (-.026, 1.244, 1), (-.082, 1.200, 1), (-.112, 1.14, 1), (-.120, 1.0, 1), (-.130, .80, 1), (-.142, .60, 1), (-.150, .48, 1)], .0050, 0x8A7A5C, 460)
    for x, y in ((-.040, 1.228), (-.094, 1.186), (-.116, 1.08), (-.121, .96)):
        b.on_torso([(x - .018, y + .008, 1), (x, y, 1), (x + .016, y - .008, 1)], .0052, 0x5E5040, 70, lift=.004)
    # macchia d'inchiostro e pennello nel taschino
    b.on_torso([(.062, 1.215, 1), (.066, 1.150, 1), (.068, 1.115, 1)], .0050, 0x5A3E2C, 90, lift=.006)
    b.on_torso([(.061, 1.222, 1), (.0605, 1.238, 1), (.0600, 1.250, 1)], .0060, 0x23262B, 60, lift=.006)

    # esoscheletro: due guide di bronzo, snodo al gomito, bracciali (solo a destra, x < 0)
    a, e, w = b.arm_axis()
    d1, d2 = (e - a) / np.linalg.norm(e - a), (w - e) / np.linalg.norm(w - e)
    out = np.cross(d1, V(0, 0, 1)); out = out / np.linalg.norm(out); out = out if out[0] > 0 else -out
    flip = V(-1, 1, 1)
    R = lambda q, r: (*(q * flip), r)

    def cuff(c, axis, r, rr):
        u = np.cross(axis, V(0, 0, 1)); u /= np.linalg.norm(u); z = np.cross(axis, u)
        return [R(c + (u * np.cos(t) + z * np.sin(t)) * r, rr) for t in np.linspace(0, 6.2832, 13)]
    bronze = 0xB98A4E
    box = lambda c, m=.10: ((c * flip - m), (c * flip + m))
    m1, m2 = (a + e) / 2, (e + w) / 2
    b.plain(lambda p: smin(chain(p, [R(a + d1 * .03 + out * .060, .0068), R(m1 + out * .058, .0068), R(e + out * .056, .0068)], 3),
                           np.minimum(chain(p, cuff(a + d1 * .055, d1, .060, .0062), 2), chain(p, cuff(a + d1 * .165, d1, .056, .0062), 2)), .006),
            *box(m1, .16), .0042, 900, bronze, "armR", "shell")
    b.plain(lambda p: smin(smin(chain(p, [R(e + out * .056, .0068), R(m2 + out * .064, .0068), R(w - d2 * .015 + out * .070, .0068)], 3),
                                ell(p, tuple((e + out * .058) * flip), (.0165, .0165, .0165)), .006),
                           chain(p, cuff(w - d2 * .035, d2, .068, .0062), 2), .006),
            *box(m2, .16), .0042, 800, bronze, "foreR", "shell")
    b.plain(lambda p: ell(p, tuple((e + out * .066) * flip), (.0105, .0105, .0105)), *box(e + out * .066, .02), .0030, 90, 0xFFFFFF, "foreR", "glow")
    b.hands(1500, size=1.0)
    return b


def feng():
    """Corriere di diciannove anni: giacca gialla da pioggia con strisce chiare, capelli arruffati, scarpe da ginnastica."""
    b = Body("feng", s=1.04, wide=1.0, head=1.06, skin=0xEFC9A5, hair=0x2F2523)
    b.head(jaw=1.0, cheek=.96, lip=0xB9705F, lashes=.6, eye=1.08, brow_w=.0036, brow_arch=.002, smile=1.35, nose=1.05)
    tufts = []
    for i, (x, y, z, tx, ty, tz) in enumerate((
            (.010, .112, .062, -.030, .070, .110), (.030, .110, .058, .030, .066, .112), (.050, .100, .045, .076, .054, .084),
            (-.020, .114, .058, -.068, .066, .090), (-.040, .108, .020, -.108, .090, .026), (.050, .112, .010, .112, .098, .010),
            (.000, .122, .030, .030, .146, -.020), (-.034, .118, .010, -.064, .134, -.050), (.040, .116, .004, .078, .126, -.050),
            (.000, .122, -.040, -.014, .128, -.112), (-.050, .090, -.070, -.090, .084, -.110), (.050, .090, -.070, .092, .078, -.106),
            (.070, .040, -.060, .106, .010, -.060), (-.070, .040, -.060, -.106, .012, -.060), (.000, .040, -.100, .006, -.040, -.118))):
        mid = ((x + tx) / 2, (y + ty) / 2 + .012, (z + tz) / 2)
        tufts.append([(x, y, z, .026), (*mid, .021), (tx, ty, tz, .003)])
    short_hair(b, low=-.045, locks=tufts, tris=3000, k=.018)
    b.trousers(0x4A5662, r=(.084, .080, .068, .062, .056), end=.105, tris=1300, cuff=0x39434D)
    b.shoes(0xEDE8DC, sole=0xD9674A, tris=1000, toe=1.10, high=.012, strap=0x4FB5A8)
    sl = b.sleeve(r=(.062, .058, .056, .054, .048), end=.93)

    def paint(v, n, base):
        return base
    b.top([(.780, 0, .000, .150, .122, 2.3), (.82, 0, .000, .166, .134, 2.3), (.93, 0, .002, .162, .130, 2.3), (1.08, 0, .008, .160, .126, 2.3),
           (1.20, 0, .000, .154, .110, 2.3), (1.275, 0, -.010, .108, .078, 2.1), (1.318, 0, -.014, .066, .062, 2)],
          0xF0C24A, sl, 3000, hem=.002, hem_n=9, color=paint)
    b.cuffs(sl, 0x4A5662, .030, end=.93)
    b.band(b.body_sdf, .778, .806, 0x4A5662, .0016, 460)
    b.on_torso([(0, 1.30, 1), (0, 1.15, 1), (0, .98, 1), (0, .81, 1)], .0048, 0x9A7626, 160, lift=.0)
    b.band(b.body_sdf, .905, .930, 0xF6F3E8, .0022, 520)
    e0 = b.arm_axis()
    ax = (e0[1] - e0[0]) / np.linalg.norm(e0[1] - e0[0])
    b.pair(lambda q: smax(sl(q) - .0024, np.abs((q - e0[0]) @ ax - .155) - .013, .003), (.15, 1.04, -.09), (.32, 1.22, .08), .0056, 260, 0xF6F3E8, "arm", ao=False)
    b.collar(0x4A5662, 520, top=1.350, r=.060, notch=.016)

    def hood(p):                                       # cappuccio ripiegato sulla nuca
        d = chain(p, [(np.sin(t) * .078, 1.300 + .010 * np.cos(t * 2) - .012 * np.cos(t), -.020 + -np.cos(t) * .070, .006 + .025 * smooth(-.75, .5, np.cos(t))) for t in np.linspace(-2.35, 2.35, 13)], 3)
        return smin(d, ell(p, (0, 1.272, -.098), (.072, .044, .034)), .02)
    b.plain(hood, (-.13, 1.19, -.16), (.13, 1.36, .07), .0050, 1000, 0xE7B63E, "chest", ao=True)
    # radio sulla spalla, borsa a tracolla sottile
    b.on_torso([(.100, 1.262, 1), (.040, 1.16, 1), (-.060, 1.00, 1), (-.150, .86, 1)], .0105, 0x3D4852, 260, lift=.003, flat=((0, 0, 1), .42))
    b.on_torso([(.096, 1.262, -1), (.030, 1.16, -1), (-.070, 1.00, -1), (-.150, .86, -1)], .0105, 0x3D4852, 260, lift=.003, flat=((0, 0, 1), .42))
    b.plain(lambda p: rbox(rotate(p, (-.192, .800, .010), rz=-.08), (.030, .070, .085), .020), (-.26, .70, -.10), (-.13, .90, .12), .0062, 380, 0x4FB5A8, "hips", ao=True)
    b.hands(1500)
    return b


def shen():
    """Medico di quartiere: camice chiaro sopra una blusa verde acqua, caschetto, occhiali sottili."""
    b = Body("shen", s=1.0, wide=.97, head=1.07, skin=0xF4D4BA, hair=0x33292A)
    b.head(jaw=.93, cheek=1.0, lip=0xB8625A, lashes=.9, eye=1.10, brow_w=.0023, smile=1.1)

    def hair(q):
        m = mirror(q)
        d = cap(q, .010, face=(-.004, -.060, .118), fr=(.083, .114, .092), low=-.075)
        for pts in ([(-.026, .116, .050, .028), (.030, .100, .084, .022), (.072, .056, .078, .018), (.088, -.010, .060, .017), (.086, -.066, .046, .012), (.074, -.098, .044, .004)],
                    [(-.026, .116, .050, .026), (-.062, .088, .072, .020), (-.087, .034, .064, .017), (-.092, -.020, .050, .016), (-.086, -.070, .044, .012), (-.074, -.100, .042, .004)]):
            d = smin(d, chain(q, pts, 6), .012)
        d = smin(d, chain(m, [(.086, .040, -.010, .030), (.094, -.020, -.014, .030), (.088, -.072, -.010, .024), (.074, -.100, .006, .008)]), .03)
        d = smin(d, chain(m, [(.040, .040, -.090, .040), (.050, -.030, -.086, .042), (.046, -.084, -.070, .026)]), .03)
        d = smin(d, ell(q, (0, -.040, -.080), (.060, .062, .040)), .03)
        return d + strands(q, .0013, 30)
    b.hsolid(hair, (-.14, -.13, -.16), (.14, .16, .14), .0040, 3000, hair_color(b.hair, 1.6, centre=(0, .09)))
    b.glasses(0xB98A4E, arms=False)
    b.trousers(0x5C7078, top=0.74, r=(.078, .074, .060, .056, .056), end=.085, tris=1200)
    b.shoes(0xE6DDD0, sole=0xF6F1E6, toe=.96)
    sl = b.sleeve(r=(.054, .049, .046, .048, .053), end=.92)
    V0 = lambda y: .006 + .046 * smooth(1.06, 1.27, y)              # apertura del camice, dal bottone in su

    b.top([(.590, 0, .004, .166, .132, 2.2), (.72, 0, .004, .158, .126, 2.2), (.86, 0, .002, .148, .117, 2.2), (.99, 0, .002, .121, .097, 2.2),
           (1.13, 0, .010, .132, .108, 2.2), (1.215, 0, .000, .134, .092, 2.2), (1.275, 0, -.010, .098, .070, 2.1), (1.318, 0, -.014, .060, .056, 2.0)],
          0xF6F3EA, sl, 2800, hem=.0045, hem_n=5, skirt=.7)

    def blouse(p):
        y = p[..., 1]
        return smax(b.body_sdf(p) - .0020, np.maximum(np.maximum(np.abs(p[..., 0]) - V0(y), 1.075 - y), .01 - p[..., 2]), .003)
    b.solid(blouse, (-.07, 1.06, 0), (.07, 1.33, .15), .0046, 420, flat_color(0x7DBCAE), b.w_top(b.body_sdf, None), ao=False)
    b.on_torso([(0, 1.072, 1), (0, .92, 1), (0, .76, 1), (0, .60, 1)], .0032, 0xC9C4B8, 150)
    for m in (1, -1):
        b.on_torso([(m * .040, .872, 1), (m * .072, .874, 1), (m * .102, .872, 1)], .0052, 0xE2DDD0, 90)
    b.cuffs(sl, 0x7DBCAE, .016, end=.94)
    for m in (1, -1):                                               # risvolti
        b.on_torso([(m * .050, 1.290, 1), (m * .056, 1.235, 1), (m * .036, 1.150, 1), (m * .006, 1.072, 1)], .0125, 0xFBF9F2, 260, lift=.002, flat=((0, 0, 1), .40))
    for y in (1.045, .960, .875):
        b.on_torso([(.0095, y + .001, 1), (.0100, y, 1), (.0105, y - .001, 1)], .0062, 0x8FA59C, 50, lift=.002)
    b.collar(0x7DBCAE, 520, top=1.340, r=.0605)
    # aghi d'argento nel taschino e tesserino
    b.on_torso([(.076, 1.200, 1), (.077, 1.176, 1), (.078, 1.150, 1)], .0140, 0xE9E5DA, 120, lift=.004, flat=((0, 0, 1), .3))
    b.on_torso([(.070, 1.222, 1), (.071, 1.205, 1), (.072, 1.190, 1)], .0030, 0x9FB4B0, 50, lift=.007)
    b.on_torso([(.080, 1.226, 1), (.080, 1.205, 1), (.080, 1.190, 1)], .0030, 0xC9A24E, 50, lift=.007)
    b.hands(1500, size=.96)
    return b


def zhou():
    """Direttore dell'archivio, cinquantacinque anni: giacca blu a collo alto, capelli grigi pettinati all'indietro."""
    b = Body("zhou", s=1.06, wide=1.06, head=1.02, skin=0xEDC8A6, hair=0x6A6869)
    b.head(jaw=1.04, chin=.002, cheek=1.0, age=.45, lip=0xAA6759, lashes=.55, eye=.94, nose=1.12, brow_c=0x55504F, brow_w=.0036, brow_arch=.001)
    back = []
    for x in (-.060, -.036, -.012, .014, .040, .062):
        back.append([(x * .85, .100 - abs(x) * .35, .070, .018), (x, .134 - abs(x) * .30, .026, .020), (x * 1.05, .128 - abs(x) * .3, -.040, .020), (x * .9, .070, -.104, .016), (x * .8, .0, -.112, .010)])
    short_hair(b, face=(0, -.046, .114), fr=(.088, .118, .092), low=-.040, locks=back, tris=2400, k=.010, light=1.25, centre=(0, -.10), freq=60)
    b.glasses(0x3A3F46, rx=.0255, ry=.0180, power=3.0, half=True)
    b.trousers(0x48536A, r=(.090, .084, .068, .062, .060), end=.080, tris=1700)
    b.shoes(0x35302E, sole=0x25211F, toe=.98, mat="shell")
    sl = b.sleeve(r=(.060, .055, .051, .049, .050), end=.95)

    b.top([(.735, 0, .002, .152, .122, 2.3), (.86, 0, .004, .149, .122, 2.3), (.99, 0, .010, .140, .118, 2.3), (1.12, 0, .010, .148, .118, 2.3),
           (1.215, 0, .000, .148, .102, 2.3), (1.280, 0, -.010, .108, .076, 2.1), (1.320, 0, -.014, .066, .061, 2)],
          0x5A6C88, sl, 2800, hem=.0016, hem_n=4)
    b.on_torso([(0, 1.30, 1), (0, 1.15, 1), (0, .95, 1), (0, .745, 1)], .0036, 0x44546E, 170)
    b.cuffs(sl, 0xEDEBE4, .008, end=.956, grow=.0010)
    b.collar(0x53647F, top=1.356, r=.0585, notch=.009)
    for y in (1.205, 1.115, 1.025, .935, .845):
        b.on_torso([(-.001, y + .001, 1), (0, y, 1), (.001, y - .001, 1)], .0066, 0x39465C, 50, lift=.002)
    # spilla dell'archivio: un filo d'oro
    b.on_torso([(.066, 1.205, 1), (.076, 1.216, 1), (.088, 1.206, 1), (.098, 1.214, 1)], .0032, 0xE0B457, 90, lift=.004)
    b.hands(1500, size=1.04)
    return b


# ---------------------------------------------------------------- passanti: più leggeri, sempre anonimi

def lin_():
    """Signora con cappotto color corallo e capelli raccolti in una pinza."""
    b = Body("lin", s=.98, wide=.98, head=1.05, skin=0xF3D1B3, hair=0x4A342C)
    b.head(jaw=.94, lip=0xB9655A, lashes=.8, eye=1.05, tris=1700)

    def hair(q):
        d = cap(q, .008, face=(.004, -.058, .116), fr=(.084, .108, .088), low=-.050)
        for pts in ([(.022, .108, .054, .028), (.058, .080, .080, .022), (.086, .034, .064, .016), (.093, -.018, .036, .008)],
                    [(.018, .108, .054, .028), (-.034, .088, .086, .024), (-.076, .042, .074, .018), (-.092, -.012, .040, .008)]):
            d = smin(d, chain(q, pts, 5), .012)
        d = smin(d, ell(q, (0, .046, -.138), (.044, .050, .036)), .016)
        return d + strands(q, .0012, 28)
    b.hsolid(hair, (-.13, -.09, -.18), (.13, .16, .13), .0046, 1500, hair_color(b.hair))
    b.trousers(0x7A6A64, top=0.64, r=(.076, .072, .058, .054, .054), end=.085, tris=700)
    b.shoes(0xB8775A, sole=0xE9DFD0, tris=500)
    sl = b.sleeve(r=(.054, .050, .048, .050, .056), end=.93)
    b.top([(.500, 0, .002, .172, .138, 2.2), (.66, 0, .002, .160, .128, 2.2), (.84, 0, .002, .146, .116, 2.2), (.99, 0, .002, .120, .096, 2.2),
           (1.13, 0, .010, .134, .108, 2.2), (1.215, 0, .000, .134, .092, 2.2), (1.275, 0, -.010, .100, .072, 2.1), (1.318, 0, -.014, .062, .058, 2)],
          0xDB9279, sl, 2000, hem=.006, hem_n=6, skirt=.75, voxel=.0095)
    b.band(b.body_sdf, .972, .998, 0xB56A54, .0040, 300)
    b.collar(0xF3E4CC, 380)
    b.on_torso([(.010, 1.290, 1), (-.010, 1.20, 1), (-.018, 1.0, 1), (-.022, .75, 1), (-.026, .51, 1)], .0048, 0xB56A54, 220)
    b.hands(900, size=.95)
    return b


def bo():
    """Signore anziano a passeggio: gilet di lana verde salvia, berretto morbido."""
    b = Body("bo", s=1.0, wide=1.08, stoop=.022, head=1.03, skin=0xE3BC96, hair=0xC9C5BE)
    b.head(jaw=1.04, cheek=1.06, age=.9, lip=0xA5665A, lashes=.5, eye=.86, nose=1.14, brow_c=0xB5B0A8, brow_w=.0036, tris=1700)
    short_hair(b, face=(0, -.046, .112), fr=(.090, .116, .092), low=-.045, tris=900, light=1.05)

    def beret(q):
        d = ell(rotate(q, (0, .094, -.012), rx=-.16), (0, 0, 0), (.120, .046, .122))
        return smin(d, ell(q, (0, .141, -.020), (.008, .008, .008)), .006)
    b.hsolid(beret, (-.14, .02, -.15), (.14, .18, .13), .0050, 900, flat_color(0x6B5A4A))
    b.trousers(0x5B5A58, r=(.088, .084, .072, .068, .068), end=.085, tris=700)
    b.shoes(0x3B3632, sole=0xD9D2C4, tris=500)
    sl = b.sleeve(r=(.058, .054, .052, .052, .056), end=.93)

    b.top([(.765, 0, .002, .160, .134, 2.2), (.86, 0, .008, .164, .140, 2.2), (.99, 0, .014, .154, .134, 2.2), (1.13, 0, .010, .148, .120, 2.2),
           (1.215, 0, .000, .144, .100, 2.2), (1.278, 0, -.010, .106, .076, 2.1), (1.318, 0, -.012, .066, .060, 2)],
          0xE9E1CC, sl, 1700, hem=.002, hem_n=8, voxel=.0095)

    def vest(p):
        x, y = np.abs(p[..., 0]), p[..., 1]
        d = smax(b.body_sdf(p) - .0050, np.maximum(y - 1.285, .760 - y), .004)
        d = sub(d, np.where(p[..., 2] > 0, x - .052 * smooth(1.12, 1.28, y), 1), .004)
        return smax(d, x - (.118 + .06 * smooth(1.19, 1.08, y)), .006)
    b.solid(vest, (-.20, .75, -.17), (.20, 1.30, .18), .0070, 1100, flat_color(0x7F9478), b.w_top(b.body_sdf, None))
    for y in (1.09, 1.0, .91, .82):
        b.on_torso([(-.001, y + .001, 1), (0, y, 1), (.001, y - .001, 1)], .0070, 0x54493D, 40, lift=.006)
    b.band(b.body_sdf, .765, .795, 0x6B7F65, .0024, 280)
    b.collar(0xE9E1CC, 360)
    b.hands(900)
    return b


def jia():
    """Ragazzo con felpa color glicine, cuffie al collo e telefono in mano."""
    b = Body("jia", s=1.05, wide=1.0, head=1.04, skin=0xEEC8A5, hair=0x352A29)
    b.head(jaw=.99, lip=0xB06C5F, lashes=.55, eye=1.0, brow_w=.0034, tris=1700)
    short_hair(b, low=-.045, tris=1500, k=.016,
               locks=[[(-.050, .104, .040, .026), (.000, .102, .086, .026), (.052, .078, .092, .018), (.080, .046, .078, .004)],
                      [(-.050, .104, .040, .026), (-.070, .074, .070, .020), (-.086, .036, .060, .006)],
                      [(.0, .128, -.01, .026), (.05, .118, -.02, .026), (.088, .07, -.02, .018), (.096, .01, -.02, .006)]])
    b.trousers(0x4C566B, r=(.084, .082, .072, .070, .068), end=.080, tris=700)
    b.shoes(0xE9E4DA, sole=0x8F7FB0, tris=500, toe=1.08)
    sl = b.sleeve(r=(.060, .058, .056, .056, .050), end=.94)
    b.top([(.755, 0, .000, .148, .122, 2.3), (.80, 0, .000, .164, .134, 2.3), (.93, 0, .002, .158, .128, 2.3), (1.08, 0, .008, .154, .122, 2.3),
           (1.20, 0, .000, .150, .106, 2.3), (1.275, 0, -.010, .106, .076, 2.1), (1.318, 0, -.014, .064, .060, 2)], 0x9A8ABA, sl, 2000, hem=.002, hem_n=9, voxel=.0095)
    b.band(b.body_sdf, .754, .782, 0x7F709E, .0016, 260)
    b.plain(lambda p: chain(p, [(np.sin(t) * .072, 1.300 - .010 * np.cos(t), -.018 - np.cos(t) * .066, .006 + .018 * smooth(-.8, .3, np.cos(t))) for t in np.linspace(-2.4, 2.4, 11)], 3), (-.11, 1.25, -.12), (.11, 1.34, .06), .0058, 500, 0x8A7AAA, "chest", ao=True)
    b.plain(lambda p: smin(chain(p, [(np.sin(t) * .066, 1.338 - .010 * np.cos(t), -.018 - np.cos(t) * .062, .0055) for t in np.linspace(-2.1, 2.1, 9)], 3),
                           ell(mirror(p), (.062, 1.336, .026), (.013, .024, .022)), .004), (-.09, 1.30, -.10), (.09, 1.38, .06), .0045, 420, 0x37424D, "neck")
    b.hands(900)
    a, e, w = b.arm_axis()                                            # telefono nella destra
    d = (w - e) / np.linalg.norm(w - e)
    c = (w + d * .062 + V(-.010, 0, .012)) * V(-1, 1, 1)
    b.plain(lambda p: rbox(rotate(p, tuple(c), rz=-.55, ry=0), (.0045, .062, .034), .004), c - .08, c + .08, .0036, 160, 0x2E3A44, "handR", "shell")
    return b


def rui():
    """Ragazzina con giacchino giallo grano, due codini bassi e zainetto."""
    b = Body("rui", s=.92, wide=.95, head=1.13, skin=0xF6D6BB, hair=0x2E2423)
    b.head(jaw=.96, cheek=1.12, lip=0xC4685D, lashes=.8, eye=1.18, brow_w=.0026, smile=1.4, tris=1700)

    def hair(q):
        d = cap(q, .008, face=(0, -.062, .116), fr=(.083, .100, .088), low=-.045)
        for x in (-.050, -.026, 0, .026, .050):                      # frangetta
            d = smin(d, chain(q, [(x * .5, .112, .050, .026), (x, .078, .094, .018), (x * 1.18, .040, .101, .005)], 5), .010)
        m = mirror(q)
        d = smin(d, chain(m, [(.080, .030, .010, .024), (.096, -.024, -.010, .020), (.104, -.052, -.012, .015)]), .02)
        d = smin(d, chain(m, [(.104, -.052, -.012, .013), (.120, -.090, -.004, .026), (.122, -.140, .002, .021), (.112, -.182, .006, .003)], 5), .006)
        return d + strands(q, .0012, 28)
    b.hsolid(hair, (-.16, -.20, -.15), (.16, .16, .13), .0050, 1900, hair_color(b.hair))
    b.hsolid(lambda q: ell(mirror(q), (.104, -.054, -.012), (.019, .008, .019)), (-.13, -.07, -.04), (.13, -.04, .02), .0036, 200, flat_color(0xD9674A), ao=False)
    b.trousers(0x5F7F86, r=(.076, .072, .060, .058, .060), end=.100, tris=700)
    b.shoes(0xF2ECE0, sole=0xD9674A, tris=500, toe=1.08)
    sl = b.sleeve(r=(.054, .051, .049, .050, .050), end=.91)
    b.top([(.770, 0, .000, .160, .130, 2.2), (.86, 0, .000, .152, .122, 2.2), (.99, 0, .004, .134, .108, 2.2), (1.13, 0, .010, .136, .108, 2.2),
           (1.215, 0, .000, .136, .094, 2.2), (1.275, 0, -.010, .100, .072, 2.1), (1.318, 0, -.014, .062, .058, 2)], 0xEBBE5E, sl, 2000, hem=.004, hem_n=6, voxel=.0095)
    b.cuffs(sl, 0xFAF0DC, .024, end=.91, tris=240)
    b.band(b.body_sdf, .768, .786, 0xFAF0DC, .0022, 260)
    b.collar(0xFAF0DC, 360)
    for y in (1.21, 1.11, 1.01, .91):
        b.on_torso([(-.001, y + .001, 1), (0, y, 1), (.001, y - .001, 1)], .0078, 0xD9674A, 40, lift=.002)
    b.plain(lambda p: smin(rbox(rotate(p, (0, 1.09, -.150), rx=.03), (.092, .125, .046), .038), rbox(rotate(p, (0, 1.045, -.198), rx=.03), (.064, .056, .020), .018), .01),
            (-.12, .94, -.24), (.12, 1.24, -.08), .0070, 700, 0x5FA39A, "chest", ao=True)
    for m in (1, -1):
        b.on_torso([(m * .078, 1.272, 1), (m * .084, 1.20, 1), (m * .088, 1.10, 1), (m * .110, 1.00, 1)], .0100, 0x4A8A82, 130, lift=.003, flat=((0, 0, 1), .42))
    b.hands(900, size=.92)
    return b


lin_.__name__ = "lin"
CAST = {f.__name__: f for f in (mei, nainai, hao7, chen, feng, shen, zhou, lin_, bo, jia, rui)}


def main():
    want = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(CAST)
    os.makedirs(OUT, exist_ok=True)
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    mats = {"soft": material("soft", .86), "shell": material("shell", .30, .12), "glow": material("glow", .4, 0, 0x7FE3D4)}
    for cid in want:
        CAST[cid]().p.export(os.path.join(OUT, f"{cid}.glb"), mats)


main()

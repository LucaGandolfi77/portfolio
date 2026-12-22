"""Vetralia — modelli originali degli automi e degli oggetti di scena.

Uso:  blender -b --factory-startup -P games/vetralia/blender/build_models.py

Ogni automa è fatto di parti rigide (body, head, legL, legR, armL, armR, key):
il gioco le anima ruotandole, senza scheletro. Il materiale "team" viene
ricolorato in partita; quelli che iniziano per "glow" non ricevono ombre.
Il fronte guarda verso -Y, che nel GLB diventa +Z.
"""
import math
import os

import bpy

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "models")
os.makedirs(OUT, exist_ok=True)
PI = math.pi

PALETTE = {
    "team": "#3f7fd0", "brass": "#d9a441", "copper": "#c8693a", "iron": "#3d4350",
    "cream": "#f3e3c3", "teal": "#2f9c95", "plum": "#7a3f63", "glass": "#a9e4e0",
    "glow_fire": "#ffb347", "glow_eye": "#fff3c4", "glow_cool": "#9ff5e6",
    "wood": "#8a5a3a", "dark": "#2a2430", "stone": "#c9b79c", "coral": "#d9472f",
}


def lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def mat(name):
    m = bpy.data.materials.get(name)
    if m:
        return m
    h = PALETTE[name].lstrip("#")
    rgb = [lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*rgb, 1)
    b.inputs["Roughness"].default_value = 0.45
    m.diffuse_color = (*rgb, 1)
    return m


def done(material, smooth=True, bevel=0.0):
    o = bpy.context.object
    o.data.materials.clear()
    o.data.materials.append(mat(material))
    if bevel:
        md = o.modifiers.new("bevel", "BEVEL")
        md.width = bevel
        md.segments = 2
        bpy.ops.object.modifier_apply(modifier=md.name)
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o


def ball(m, loc, r, scale=(1, 1, 1), seg=18, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(6, seg // 2), radius=r, location=loc, rotation=rot)
    bpy.context.object.scale = scale
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return done(m)


def cyl(m, loc, r1, depth, r2=None, rot=(0, 0, 0), seg=18, bevel=0.0, smooth=False):
    bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=r1, radius2=r1 if r2 is None else r2, depth=depth, location=loc, rotation=rot)
    return done(m, smooth, bevel)


def box(m, loc, size, rot=(0, 0, 0), bevel=0.02):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    bpy.context.object.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return done(m, False, bevel)


def ring(m, loc, r, t, rot=(0, 0, 0), seg=22):
    bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, major_segments=seg, minor_segments=8, location=loc, rotation=rot)
    return done(m)


def part(name, pivot, objs):
    """Unisce gli oggetti in una parte con il perno nel punto indicato."""
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.scene.cursor.location = pivot
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    o.name = o.data.name = name
    return o


def wind_key(z, y, s):
    """La chiave sulla schiena: gambo più due anelli, gira attorno al gambo."""
    return part("key", (0, y, z), [
        cyl("brass", (0, y + 0.12 * s, z), 0.04 * s, 0.26 * s, rot=(PI / 2, 0, 0), seg=10),
        ring("brass", (-0.15 * s, y + 0.27 * s, z), 0.12 * s, 0.04 * s, rot=(PI / 2, 0, 0)),
        ring("brass", (0.15 * s, y + 0.27 * s, z), 0.12 * s, 0.04 * s, rot=(PI / 2, 0, 0)),
    ])


def ottavia():
    """Governante-caldaia: largo corpo a barile, gonna di lamelle, ventaglio di bulloni."""
    body = [
        ball("team", (0, 0, 0.72), 0.44, (1.08, 0.94, 0.92), 22),
        ring("brass", (0, 0, 0.74), 0.455, 0.035, seg=26),
        ring("brass", (0, 0, 1.03), 0.26, 0.04),
        cyl("iron", (0, -0.4, 0.78), 0.15, 0.08, rot=(PI / 2, 0, 0)),
        cyl("glow_fire", (0, -0.44, 0.78), 0.105, 0.04, rot=(PI / 2, 0, 0)),
    ]
    for i in range(12):                                   # gonna a lamelle
        a = i / 12 * 2 * PI
        body.append(box("cream" if i % 2 else "copper", (math.sin(a) * 0.44, math.cos(a) * 0.4, 0.43), (0.21, 0.035, 0.34), rot=(-0.32, 0, -a), bevel=0.012))
    part("body", (0, 0, 0.3), body)
    head = [
        ball("copper", (0, 0, 1.24), 0.25, (1, 1, 0.9)),
        cyl("iron", (0, -0.16, 1.24), 0.15, 0.16, rot=(PI / 2, 0, 0)),
        cyl("glow_eye", (0, -0.235, 1.24), 0.115, 0.04, rot=(PI / 2, 0, 0)),
        ring("brass", (0, -0.24, 1.24), 0.13, 0.025, rot=(PI / 2, 0, 0)),
        cyl("cream", (0, 0.02, 1.47), 0.21, 0.05, seg=20),
        cyl("cream", (0, 0.02, 1.54), 0.12, 0.13, 0.09),
        ball("brass", (0, 0.02, 1.64), 0.05, seg=10),
    ]
    part("head", (0, 0, 1.05), head)
    for side, name in ((-1, "R"), (1, "L")):
        x = 0.2 * side
        part("leg" + name, (x, 0, 0.4), [cyl("iron", (x, 0, 0.24), 0.09, 0.32), box("dark", (x, -0.05, 0.06), (0.21, 0.32, 0.12), bevel=0.03)])
    part("armL", (0.45, 0, 0.92), [ball("brass", (0.47, 0, 0.92), 0.14, seg=14), cyl("copper", (0.54, -0.06, 0.74), 0.075, 0.32, rot=(-0.25, -0.18, 0)), ball("cream", (0.57, -0.12, 0.57), 0.11, seg=12)])
    arm = [ball("brass", (-0.47, 0, 0.92), 0.15, seg=14), cyl("copper", (-0.53, -0.14, 0.86), 0.09, 0.32, rot=(PI / 2, 0, 0)), cyl("iron", (-0.53, -0.32, 0.86), 0.13, 0.12, rot=(PI / 2, 0, 0))]
    for i in range(5):                                    # cinque canne a ventaglio
        k = (i - 2) * 0.24
        arm.append(cyl("brass", (-0.53 + math.sin(k) * 0.2, -0.36 - math.cos(k) * 0.17, 0.86), 0.042, 0.34, rot=(PI / 2, 0, k), seg=10))
    part("armR", (-0.45, 0, 0.92), arm)
    wind_key(0.84, 0.38, 1.15)


def soffiotto():
    """Soffiatore di vetro: corpo a mantice, testa a bolla con la brace dentro."""
    body = [cyl("wood", (0, 0, 0.42), 0.27, 0.08, bevel=0.02), cyl("wood", (0, 0, 0.98), 0.3, 0.08, bevel=0.02)]
    for i in range(5):                                    # pieghe del mantice
        z = 0.5 + i * 0.1
        body += [ring("team", (0, 0, z), 0.235 + 0.012 * i, 0.062, seg=20)]
    body += [cyl("dark", (0, 0, 0.7), 0.22, 0.5), box("cream", (0, -0.27, 0.62), (0.3, 0.05, 0.42), bevel=0.02), ring("brass", (0, 0, 1.04), 0.19, 0.035)]
    part("body", (0, 0, 0.35), body)
    head = [
        ball("glow_fire", (0, 0, 1.3), 0.245, (1, 1, 1.05), 20),
        cyl("copper", (0, 0, 1.1), 0.2, 0.12, 0.16),
        ring("copper", (0, 0, 1.3), 0.255, 0.024, rot=(0, PI / 2, 0)),
        cyl("copper", (0, 0, 1.57), 0.13, 0.08, 0.07), cyl("copper", (0, 0, 1.65), 0.05, 0.12),
        ball("dark", (-0.09, -0.22, 1.33), 0.045, seg=10), ball("dark", (0.09, -0.22, 1.33), 0.045, seg=10),
    ]
    for s in (-1, 1):                                     # baffi di rame
        head.append(cyl("copper", (0.09 * s, -0.245, 1.21), 0.05, 0.2, 0.012, rot=(0, s * (PI / 2 + 0.3), 0), seg=10))
    part("head", (0, 0, 1.06), head)
    for side, name in ((-1, "R"), (1, "L")):
        x = 0.14 * side
        part("leg" + name, (x, 0, 0.4), [cyl("copper", (x, 0, 0.23), 0.06, 0.36), ball("dark", (x, -0.04, 0.07), 0.12, (0.9, 1.35, 0.6), 12)])
    part("armL", (0.32, 0, 0.92), [ball("copper", (0.33, 0, 0.92), 0.1, seg=12), cyl("wood", (0.37, -0.08, 0.78), 0.055, 0.3, rot=(-0.5, -0.15, 0)), ball("cream", (0.39, -0.17, 0.64), 0.09, seg=12)])
    part("armR", (-0.32, 0, 0.92), [                       # la canna da soffio
        ball("copper", (-0.33, 0, 0.92), 0.1, seg=12), cyl("wood", (-0.36, -0.12, 0.88), 0.055, 0.28, rot=(PI / 2, 0, 0)), ball("cream", (-0.36, -0.27, 0.88), 0.09, seg=12),
        cyl("iron", (-0.36, -0.38, 0.94), 0.035, 0.95, rot=(PI / 2 - 0.16, 0, 0), seg=10), ball("glow_fire", (-0.36, -0.88, 1.02), 0.135, (1, 1.15, 1), 14),
    ])
    wind_key(0.76, 0.28, 1.0)


def silfo():
    """Banderuola fuggita da un campanile: corpo a goccia, trampoli e pinne."""
    body = [
        cyl("team", (0, 0, 0.8), 0.09, 0.42, 0.24, seg=20, smooth=True), ball("team", (0, 0, 1.01), 0.24, (1, 1, 0.45), 20),
        ring("cream", (0, 0, 0.95), 0.235, 0.028), ball("brass", (0, 0, 0.58), 0.1, seg=12),
        cyl("glow_cool", (0, -0.2, 0.86), 0.06, 0.05, rot=(PI / 2, 0, 0)),
    ]
    for s in (-1, 1):                                     # pinne sulla schiena
        body += [box("teal", (0.17 * s, 0.25, 0.98), (0.05, 0.36, 0.17), rot=(0.55, 0, -0.5 * s), bevel=0.02), box("brass", (0.21 * s, 0.32, 0.8), (0.035, 0.26, 0.1), rot=(0.35, 0, -0.5 * s), bevel=0.015)]
    part("body", (0, 0, 0.55), body)
    head = [
        ball("teal", (0, 0.01, 1.25), 0.2, (0.95, 1.12, 0.92), 18), box("dark", (0, -0.16, 1.26), (0.3, 0.12, 0.11), bevel=0.03),
        box("glow_cool", (0, -0.215, 1.26), (0.23, 0.035, 0.05), bevel=0.01), cyl("brass", (0, 0.02, 1.52), 0.018, 0.2, seg=8),
        box("brass", (0, 0.04, 1.6), (0.03, 0.44, 0.035), bevel=0.005), cyl("brass", (0, -0.24, 1.6), 0.085, 0.16, 0.0, rot=(PI / 2, 0, 0), seg=4),
        box("cream", (0, 0.27, 1.62), (0.02, 0.15, 0.17), bevel=0.005),
    ]
    part("head", (0, 0, 1.08), head)
    for side, name in ((-1, "R"), (1, "L")):
        x = 0.1 * side
        part("leg" + name, (x, 0, 0.6), [cyl("iron", (x, 0, 0.36), 0.035, 0.5, seg=10), ball("brass", (x, 0, 0.36), 0.06, seg=10), cyl("teal", (x, -0.05, 0.05), 0.11, 0.09, 0.05, seg=12)])
        a = 0.27 * side
        part("arm" + name, (a, 0, 0.98), [
            ball("brass", (a, 0, 0.98), 0.075, seg=12), cyl("iron", (a + 0.04 * side, -0.1, 0.9), 0.035, 0.26, rot=(PI / 2 - 0.5, 0, 0), seg=10),
            cyl("teal", (a + 0.05 * side, -0.27, 0.86), 0.065, 0.24, rot=(PI / 2, 0, 0), seg=12), cyl("cream", (a + 0.05 * side, -0.44, 0.86), 0.045, 0.14, 0.004, rot=(PI / 2, 0, 0), seg=10),
        ])
    wind_key(0.86, 0.2, 0.95)


def ghisa():
    """Madre Ghisa: stufa di ghisa con lo sportello acceso e un manometro per volto."""
    body = [
        box("iron", (0, 0, 0.68), (0.74, 0.62, 0.66), bevel=0.12),
        box("team", (0, 0, 1.0), (0.84, 0.72, 0.1), bevel=0.035), box("team", (0, 0, 0.36), (0.82, 0.7, 0.1), bevel=0.035),
        box("copper", (0, -0.315, 0.66), (0.42, 0.05, 0.34), bevel=0.02), box("glow_fire", (0, -0.335, 0.66), (0.32, 0.04, 0.24), bevel=0.01),
        cyl("iron", (0.27, 0.22, 1.32), 0.085, 0.62, seg=14), cyl("copper", (0.27, 0.22, 1.64), 0.14, 0.09, 0.1, seg=14),
    ]
    for i in range(4):                                    # griglia dello sportello
        body.append(box("iron", (-0.12 + i * 0.08, -0.362, 0.66), (0.022, 0.02, 0.26), bevel=0.0))
    for i in range(7):                                    # frangia dello scialle
        a = (i - 3) * 0.42
        body.append(ball("cream", (math.sin(a) * 0.36, -math.cos(a) * 0.3, 1.05), 0.075, seg=10))
    part("body", (0, 0, 0.3), body)
    face = (PI / 2, 0, 0)
    head = [
        cyl("brass", (0, 0, 1.31), 0.25, 0.24, rot=face, seg=26, bevel=0.02), cyl("cream", (0, -0.125, 1.31), 0.205, 0.02, rot=face, seg=26),
        ring("brass", (0, -0.13, 1.31), 0.215, 0.028, rot=face, seg=28), box("coral", (0.045, -0.145, 1.355), (0.15, 0.015, 0.032), rot=(0, -0.75, 0), bevel=0.0), ball("dark", (0, -0.145, 1.31), 0.035, seg=10),
        ball("dark", (-0.085, -0.14, 1.335), 0.028, seg=8), ball("dark", (0.1, -0.14, 1.27), 0.02, seg=8),
        cyl("team", (-0.02, 0.05, 1.56), 0.17, 0.07, 0.13, seg=18), ball("cream", (-0.02, 0.05, 1.62), 0.075, seg=12),
    ]
    for i in range(7):                                    # tacche del quadrante
        a = (i - 3) * 0.55
        head.append(box("dark", (math.sin(a) * 0.165, -0.14, 1.31 + math.cos(a) * 0.165), (0.016, 0.01, 0.045), rot=(0, a, 0), bevel=0.0))
    part("head", (0, 0, 1.08), head)
    for side, name in ((-1, "R"), (1, "L")):
        x = 0.23 * side
        part("leg" + name, (x, 0, 0.36), [cyl("brass", (x, 0, 0.23), 0.1, 0.26, 0.06, seg=12), ball("brass", (x, -0.07, 0.08), 0.13, (1, 1.2, 0.62), 12)])
    part("armL", (0.42, 0, 0.88), [ball("brass", (0.44, 0, 0.88), 0.12, seg=12), cyl("iron", (0.5, -0.09, 0.74), 0.065, 0.32, rot=(-0.5, -0.2, 0)), ball("cream", (0.53, -0.19, 0.6), 0.11, seg=12)])
    arm = [ball("brass", (-0.44, 0, 0.88), 0.13, seg=12)]
    for i in range(4):                                    # tubo snodato fino all'ugello
        arm.append(ring("copper", (-0.48, -0.1 - i * 0.075, 0.84), 0.07, 0.036, rot=face, seg=14))
    arm += [cyl("iron", (-0.48, -0.42, 0.84), 0.07, 0.16, rot=face), cyl("brass", (-0.48, -0.56, 0.84), 0.15, 0.17, 0.07, rot=face, seg=18), cyl("glow_cool", (-0.48, -0.647, 0.84), 0.105, 0.012, rot=face, seg=16)]
    part("armR", (-0.42, 0, 0.88), arm)
    wind_key(0.72, 0.3, 1.1)


def cardano():
    """Cardano: strumento da astronomo, con giunto cardanico per testa e un lungo cannocchiale."""
    face = (PI / 2, 0, 0)
    body = [
        cyl("team", (0, 0, 0.78), 0.3, 0.62, 0.15, seg=8, bevel=0.015), ring("brass", (0, 0, 0.5), 0.285, 0.03, seg=24),
        cyl("plum", (0, 0, 1.06), 0.24, 0.1, 0.3, seg=8), ring("brass", (0, 0, 1.12), 0.2, 0.03),
        cyl("cream", (0, -0.21, 0.82), 0.1, 0.05, rot=(PI / 2 - 0.2, 0, 0), seg=18), cyl("dark", (0, -0.24, 0.825), 0.012, 0.03, rot=face, seg=6),
    ]
    part("body", (0, 0, 0.45), body)
    head = [
        cyl("brass", (0, 0, 1.17), 0.045, 0.12, seg=10), ball("glass", (0, 0, 1.42), 0.145, seg=18), cyl("glow_eye", (0, -0.125, 1.42), 0.07, 0.05, rot=face, seg=16),
        ring("brass", (0, 0, 1.42), 0.25, 0.024, rot=(0.35, 0, 0), seg=30), ring("copper", (0, 0, 1.42), 0.215, 0.022, rot=(PI / 2, 0.5, 0), seg=28), ring("iron", (0, 0, 1.42), 0.185, 0.018, rot=(PI / 2, 0, PI / 2), seg=26),
        ball("copper", (0.25, 0, 1.42), 0.045, seg=10), ball("copper", (-0.25, 0, 1.42), 0.045, seg=10), cyl("brass", (0, 0, 1.72), 0.03, 0.1, 0.0, seg=8),
    ]
    part("head", (0, 0, 1.12), head)
    for side, name in ((-1, "R"), (1, "L")):
        x = 0.13 * side
        part("leg" + name, (x, 0, 0.48), [cyl("wood", (x, 0, 0.27), 0.03, 0.46, 0.055, seg=8), ring("brass", (x, 0, 0.3), 0.05, 0.016, seg=12), ball("iron", (x, -0.04, 0.05), 0.09, (0.85, 1.5, 0.6), 10)])
    part("armL", (0.27, 0, 1.0), [ball("brass", (0.28, 0, 1.0), 0.08, seg=12), cyl("wood", (0.22, -0.17, 0.94), 0.035, 0.36, rot=(PI / 2 - 0.3, 0, 0.35), seg=8), ball("cream", (0.13, -0.33, 0.93), 0.07, seg=10)])
    part("armR", (-0.27, 0, 1.0), [                        # il cannocchiale a tre canne
        ball("brass", (-0.28, 0, 1.0), 0.09, seg=12), cyl("plum", (-0.28, -0.12, 1.0), 0.085, 0.34, rot=face, seg=14), cyl("brass", (-0.28, -0.4, 1.0), 0.065, 0.3, rot=face, seg=14), cyl("copper", (-0.28, -0.66, 1.0), 0.048, 0.28, rot=face, seg=14),
        ring("brass", (-0.28, -0.29, 1.0), 0.082, 0.02, rot=face), ring("brass", (-0.28, -0.8, 1.0), 0.06, 0.022, rot=face), cyl("glow_cool", (-0.28, -0.81, 1.0), 0.045, 0.02, rot=face, seg=12), cyl("glass", (-0.28, 0.08, 1.0), 0.06, 0.08, rot=face, seg=12),
    ])
    wind_key(0.86, 0.2, 0.95)


def pinna():
    """Pinna: pompa di canale con un acquario per pancia, cresta di pesce e tromba da bolle."""
    face = (PI / 2, 0, 0)
    body = [
        ball("glow_cool", (0, 0, 0.72), 0.31, (1, 1, 0.98), 20), cyl("team", (0, 0, 0.44), 0.27, 0.12, 0.33, seg=22, bevel=0.015), cyl("team", (0, 0, 1.0), 0.29, 0.1, 0.2, seg=22),
        ring("brass", (0, 0, 0.72), 0.32, 0.026, seg=28), ring("brass", (0, 0, 0.5), 0.31, 0.03, seg=26),
    ]
    for i in range(4):                                    # montanti della vasca
        a = i * PI / 2 + PI / 4
        body.append(ring("brass", (0, 0, 0.72), 0.32, 0.018, rot=(PI / 2, 0, a), seg=26) if i < 2 else ball("cream", (math.cos(a) * 0.16, -0.27, 0.62 + (i - 2) * 0.17), 0.035, seg=8))
    body += [ball("copper", (0.05, -0.3, 0.72), 0.075, (1.3, 0.5, 0.8), 12), box("copper", (0.16, -0.29, 0.72), (0.06, 0.02, 0.11), rot=(0, 0.3, 0), bevel=0.008)]   # il pesciolino di rame
    part("body", (0, 0, 0.4), body)
    head = [ball("plum", (0, 0.01, 1.24), 0.22, (1, 1.1, 0.88), 20), cyl("brass", (-0.1, -0.19, 1.27), 0.085, 0.09, rot=face), cyl("brass", (0.1, -0.19, 1.27), 0.085, 0.09, rot=face),
            cyl("glow_eye", (-0.1, -0.24, 1.27), 0.062, 0.02, rot=face), cyl("glow_eye", (0.1, -0.24, 1.27), 0.062, 0.02, rot=face), ring("brass", (0, 0, 1.1), 0.17, 0.03)]
    for i in range(5):                                    # cresta di raggi
        k = i / 4
        head.append(box("teal" if i % 2 else "team", (0, -0.13 + k * 0.33, 1.47 - abs(k - 0.45) * 0.16), (0.035, 0.09, 0.27 - abs(k - 0.4) * 0.22), rot=(-0.5 * (k - 0.2), 0, 0), bevel=0.012))
    part("head", (0, 0, 1.08), head)
    for side, name in ((-1, "R"), (1, "L")):
        x = 0.15 * side
        part("leg" + name, (x, 0, 0.4), [cyl("brass", (x, 0, 0.23), 0.05, 0.34, seg=10), box("teal", (x, -0.09, 0.05), (0.2, 0.38, 0.06), rot=(0, 0, -0.18 * side), bevel=0.025)])
    part("armL", (0.33, 0, 0.94), [ball("brass", (0.34, 0, 0.94), 0.09, seg=12), cyl("copper", (0.39, -0.06, 0.8), 0.05, 0.28, rot=(-0.4, -0.2, 0), seg=10), box("teal", (0.43, -0.13, 0.63), (0.05, 0.2, 0.17), rot=(0.4, 0, 0), bevel=0.02)])
    part("armR", (-0.33, 0, 0.94), [                       # la tromba da bolle
        ball("brass", (-0.34, 0, 0.94), 0.09, seg=12), cyl("copper", (-0.36, -0.14, 0.9), 0.05, 0.28, rot=face, seg=10), ring("brass", (-0.36, -0.28, 0.9), 0.07, 0.024, rot=face),
        cyl("brass", (-0.36, -0.42, 0.9), 0.19, 0.28, 0.055, rot=face, seg=22, smooth=True), ring("copper", (-0.36, -0.56, 0.9), 0.19, 0.022, rot=face, seg=24), cyl("glow_cool", (-0.36, -0.555, 0.9), 0.165, 0.01, rot=face, seg=20),
    ])
    wind_key(0.76, 0.28, 1.0)


def gear_mesh(m, z, r, teeth=10, depth=0.13, hub="iron"):
    out = [cyl(m, (0, 0, z), r * 0.8, depth, seg=24), cyl(hub, (0, 0, z), r * 0.3, depth * 1.35, seg=14)]
    for i in range(teeth):
        a = i / teeth * 2 * PI
        out.append(box(m, (math.cos(a) * r * 0.86, math.sin(a) * r * 0.86, z), (r * 0.36, r * 0.27, depth), rot=(0, 0, a), bevel=0.01))
    return out


def props():
    """Ingranaggio, carillon, specchio e fornace; ogni nome è un nodo del GLB."""
    part("gear", (0, 0, 0), gear_mesh("brass", 0, 0.34))
    base = [cyl("wood", (0, 0, 0.12), 1.15, 0.24, 1.08, seg=32, bevel=0.03), ring("brass", (0, 0, 0.25), 1.05, 0.04, seg=36), cyl("team", (0, 0, 0.27), 0.98, 0.05, seg=32), cyl("brass", (0, 0, 0.5), 0.1, 0.5, seg=12)]
    for i in range(4):
        a = i / 4 * 2 * PI + PI / 4
        base += [cyl("cream", (math.cos(a) * 0.85, math.sin(a) * 0.85, 0.75), 0.06, 1.0, seg=12), ball("brass", (math.cos(a) * 0.85, math.sin(a) * 0.85, 1.28), 0.085, seg=10)]
    part("carillon", (0, 0, 0), base)
    drum = [cyl("brass", (0, 0, 0.78), 0.4, 0.5, seg=28), cyl("copper", (0, 0, 1.06), 0.43, 0.06, seg=28), cyl("copper", (0, 0, 0.51), 0.43, 0.06, seg=28)]
    for i in range(22):                                   # i pioli della melodia
        a, z = i * 2.4, 0.58 + (i * 7 % 9) / 9 * 0.42
        drum.append(ball("cream", (math.cos(a) * 0.41, math.sin(a) * 0.41, z), 0.032, seg=6))
    part("drum", (0, 0, 0), drum)
    m = [cyl("brass", (0, 0, 0.09), 0.3, 0.18, 0.16, seg=20), cyl("iron", (0, 0, 0.4), 0.045, 0.5, seg=10)]
    for i in range(3):                                    # specchio di Cardano: tre lastre su un perno
        a = i * 2 * PI / 3
        m += [box("glass", (math.cos(a) * 0.3, math.sin(a) * 0.3, 0.92), (0.5, 0.05, 0.86), rot=(0, 0, a), bevel=0.01), box("brass", (math.cos(a) * 0.3, math.sin(a) * 0.3, 1.38), (0.56, 0.09, 0.07), rot=(0, 0, a), bevel=0.01), box("brass", (math.cos(a) * 0.56, math.sin(a) * 0.56, 0.92), (0.05, 0.09, 0.96), rot=(0, 0, a), bevel=0.01)]
    part("mirror", (0, 0, 0), m)
    f = [cyl("stone", (0, 0, 0.45), 1.62, 0.9, 1.45, seg=24, bevel=0.05), cyl("copper", (0, 0, 1.25), 1.3, 0.75, 0.75, seg=24, smooth=True), ring("brass", (0, 0, 0.92), 1.38, 0.07, seg=36), cyl("iron", (0, 0, 1.95), 0.5, 0.75, 0.42, seg=20), ring("brass", (0, 0, 2.3), 0.45, 0.06), cyl("glow_fire", (0, 0, 2.31), 0.38, 0.05, seg=20)]
    for i in range(4):
        a = i * PI / 2
        f += [ball("iron", (math.cos(a) * 1.42, math.sin(a) * 1.42, 0.52), 0.36, (1, 1, 1), 16), ball("glow_fire", (math.cos(a) * 1.55, math.sin(a) * 1.55, 0.52), 0.27, (1, 1, 1), 14)]
    part("furnace", (0, 0, 0), f)


for name, build in (("ottavia", ottavia), ("soffiotto", soffiotto), ("silfo", silfo), ("ghisa", ghisa), ("cardano", cardano), ("pinna", pinna), ("props", props)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    tris = sum(len(p.vertices) - 2 for o in bpy.data.objects if o.type == "MESH" for p in o.data.polygons)
    path = os.path.join(OUT, name + ".glb")
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", export_yup=True, export_texcoords=False, export_apply=True)
    print(f"MODEL {name}: {tris} tris, {os.path.getsize(path) // 1024} KB")

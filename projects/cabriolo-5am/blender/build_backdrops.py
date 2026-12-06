"""Cabriolo, 5:00 — fondali renderizzati con Blender (headless).

    blender -b --factory-startup --python-exit-code 1 -P blender/build_backdrops.py -- <out_dir> [--quick] [--only name]

La collina di Cabriolo vista da dietro il muretto, verso est: la Bassa in fondo, Fidenza
accesa a sinistra, il sole che deve ancora sorgere poco a destra del centro.
Ogni fondale è diviso in tre strati con il cielo trasparente, così il gioco disegna
il cielo e l'alba in tempo reale e mette nebbia e particelle tra uno strato e l'altro:

  far   la pianura, i filari di pioppi, le luci della città   (sfocata dalla profondità di campo)
  hill  il prato della collina e la mulattiera
  near  il muretto, il cachi, chi è seduto sul muretto

Stagioni: summer (giugno-agosto), autumn (settembre-ottobre), winter (dicembre 2026, buio).
Persone sul muretto: 3 (Luca, Thomas, Valentina), 2 (dopo la partenza), 1 (Luca, da solo).
Tutto è generato qui: nessun modello o texture esterna.
"""
import json
import math
import os
import random
import sys

import bmesh
import bpy
from mathutils import Vector, Matrix, Euler, noise

ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = os.path.abspath(ARGS[0] if ARGS else "render")
QUICK = "--quick" in ARGS
ONLY = ARGS[ARGS.index("--only") + 1] if "--only" in ARGS else None
os.makedirs(OUT, exist_ok=True)

SUN_DIR = Vector((0.22, 1.0, 0.018)).normalized()   # verso il sole, appena sotto/sopra l'orizzonte
CAM_LOC = Vector((0.15, -3.0, 2.35))
CAM_ROT = Euler((math.radians(84.5), 0.0, 0.0))     # guarda verso +Y, poco in giù
FOCUS = 9.2

SEASONS = {
    "summer": dict(grass=[(0.20, 0.30, 0.08), (0.36, 0.38, 0.12), (0.46, 0.40, 0.16)],
                   ground=(0.22, 0.18, 0.10), path=(0.46, 0.38, 0.26),
                   fields=[(0.42, 0.36, 0.12), (0.24, 0.32, 0.10), (0.50, 0.42, 0.18), (0.20, 0.26, 0.09)],
                   poplar=(0.10, 0.18, 0.06), leaves=[(0.12, 0.26, 0.05), (0.18, 0.32, 0.07)],
                   fruit=0, leaf_amount=1.0,
                   sun=(1.0, 0.56, 0.30), sun_strength=4.2, world=(0.050, 0.046, 0.085), world_strength=1.0,
                   lights=4.0),
    "autumn": dict(grass=[(0.38, 0.30, 0.12), (0.48, 0.36, 0.16), (0.30, 0.24, 0.10)],
                   ground=(0.24, 0.15, 0.09), path=(0.42, 0.32, 0.22),
                   fields=[(0.30, 0.20, 0.12), (0.22, 0.17, 0.10), (0.36, 0.30, 0.16), (0.18, 0.20, 0.10)],
                   poplar=(0.42, 0.30, 0.06), leaves=[(0.62, 0.26, 0.04), (0.70, 0.42, 0.06)],
                   fruit=26, leaf_amount=0.55,
                   sun=(1.0, 0.42, 0.20), sun_strength=3.4, world=(0.060, 0.042, 0.060), world_strength=1.0,
                   lights=5.0),
    "winter": dict(grass=[(0.26, 0.28, 0.30), (0.34, 0.36, 0.38), (0.22, 0.24, 0.22)],
                   ground=(0.18, 0.18, 0.20), path=(0.36, 0.36, 0.38),
                   fields=[(0.22, 0.23, 0.26), (0.18, 0.19, 0.22), (0.26, 0.26, 0.28), (0.16, 0.17, 0.18)],
                   poplar=(0.08, 0.08, 0.09), leaves=[],
                   fruit=9, leaf_amount=0.0,
                   sun=(0.55, 0.66, 1.0), sun_strength=0.55, world=(0.018, 0.024, 0.050), world_strength=1.0,
                   lights=14.0),
}

# fondali da produrre: (stagione, persone sul muretto)
SETS = [("summer", 3), ("summer", 1), ("autumn", 3), ("autumn", 2), ("winter", 1)]
ORIENT = {"land": (1600, 900), "port": (900, 1600)}
if QUICK:
    ORIENT = {"land": (640, 360), "port": (360, 640)}


# ------------------------------------------------------------------ utilità
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def mesh_object(name, bm, coll, mat=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    coll.objects.link(ob)
    if mat:
        me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def vcol_layer(bm):
    return bm.loops.layers.color.new("Col")


def paint(bm, layer, faces, rgb):
    for f in faces:
        for l in f.loops:
            l[layer] = (*rgb, 1.0)


def mat_vcol(name, rough=0.85, sss=0.0, emit=0.0, translucent=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    attr = nt.nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    nt.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = rough
    if sss:
        bsdf.inputs["Subsurface Weight"].default_value = sss
    if translucent:
        # foglie e fili d'erba controluce: mescola un BSDF translucido
        tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
        nt.links.new(attr.outputs["Color"], tr.inputs["Color"])
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = translucent
        out = nt.nodes["Material Output"]
        nt.links.new(bsdf.outputs[0], mix.inputs[1])
        nt.links.new(tr.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def mat_flat(name, rgb, rough=0.8, emit=0.0, emit_rgb=None, translucent=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = rough
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*(emit_rgb or rgb), 1)
        bsdf.inputs["Emission Strength"].default_value = emit
    if translucent:
        tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
        tr.inputs["Color"].default_value = (*rgb, 1)
        mix = nt.nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = translucent
        out = nt.nodes["Material Output"]
        nt.links.new(bsdf.outputs[0], mix.inputs[1])
        nt.links.new(tr.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def mat_instance_random(name, colors, translucent=0.35):
    """Colore scelto per istanza (Object Info > Random) tra quelli della stagione."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.7
    info = nt.nodes.new("ShaderNodeObjectInfo")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    els = ramp.color_ramp.elements
    els[0].color = (*colors[0], 1)
    els[1].color = (*colors[-1], 1)
    if len(colors) > 2:
        e = els.new(0.5)
        e.color = (*colors[1], 1)
    nt.links.new(info.outputs["Random"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
    nt.links.new(ramp.outputs["Color"], tr.inputs["Color"])
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs[0].default_value = translucent
    nt.links.new(bsdf.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


# ------------------------------------------------------------------ terreno
def hill_height(x, y):
    """La cima è piatta dietro il muretto, poi il prato scende verso la Bassa."""
    t = min(max((y - 11.0) / 120.0, 0.0), 1.0)
    fall = 58.0 * (t * t * (3 - 2 * t))
    side = 0.0035 * x * x * (1 + y / 40.0)
    n = noise.noise(Vector((x * 0.08, y * 0.08, 0.3))) * 0.45 + noise.noise(Vector((x * 0.4, y * 0.4, 1.7))) * 0.08
    return -fall - side + n


def build_hill(coll, season):
    s = SEASONS[season]
    bm = bmesh.new()
    nx, ny = 120, 110
    xs = [-70 + 140 * i / nx for i in range(nx + 1)]
    # più densità vicino alla camera
    ys = [-6 + 146 * ((j / ny) ** 1.8) for j in range(ny + 1)]
    verts = [[bm.verts.new((x, y, hill_height(x, y))) for x in xs] for y in ys]
    col = vcol_layer(bm)
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((verts[j][i], verts[j][i + 1], verts[j + 1][i + 1], verts[j + 1][i]))
            cx = (xs[i] + xs[i + 1]) / 2
            cy = (ys[j] + ys[j + 1]) / 2
            # la mulattiera: una striscia chiara che scende a destra verso valle
            path_x = 1.6 + cy * 0.18 + math.sin(cy * 0.09) * 3.0
            on_path = abs(cx - path_x) < (0.9 + cy * 0.01) and cy > 6.5
            k = noise.noise(Vector((cx * 0.15, cy * 0.15, 4.0))) * 0.5 + 0.5
            if on_path:
                c = s["path"]
            else:
                g = s["grass"]
                c = tuple(g[0][q] * (1 - k) + g[1][q] * k for q in range(3))
            paint(bm, col, [f], c)
    ob = mesh_object("Hill", bm, coll, mat_vcol("Hill", rough=0.95))
    return ob


def blade_objects(coll):
    """Tre fili d'erba diversi, nascosti: li istanzia il Geometry Nodes."""
    blades = []
    for k, (h, w, bend) in enumerate([(0.20, 0.012, 0.06), (0.30, 0.010, 0.10), (0.14, 0.016, 0.03)]):
        bm = bmesh.new()
        segs = 4
        prev = None
        for i in range(segs + 1):
            t = i / segs
            ww = w * (1 - t) + 0.002
            y = bend * t * t
            a = bm.verts.new((-ww, y, h * t))
            b = bm.verts.new((ww, y, h * t))
            if prev:
                bm.faces.new((prev[0], prev[1], b, a))
            prev = (a, b)
        ob = mesh_object(f"Blade{k}", bm, coll)
        ob.hide_render = True
        ob.hide_viewport = True
        blades.append(ob)
    return blades


def rand_node(N, kind, mn, mx):
    """Random Value: sceglie le prese Min/Max/Value del tipo giusto (gli indici cambiano tra versioni)."""
    node = N.new("FunctionNodeRandomValue")
    node.data_type = kind
    st = {"FLOAT_VECTOR": "VECTOR", "FLOAT": "VALUE", "INT": "INT"}[kind]
    for sock in node.inputs:
        if sock.type == st and sock.name == "Min":
            sock.default_value = mn
        if sock.type == st and sock.name == "Max":
            sock.default_value = mx
    out = next(o for o in node.outputs if o.type == st)
    return node, out


def grass_modifier(target, blades_coll, density, mat, seed=3, max_y=60.0):
    """Geometry Nodes: distribuisce fili d'erba sulle facce del prato."""
    ng = bpy.data.node_groups.new("Grass", "GeometryNodeTree")
    ng.interface.new_socket("Geometry", in_out="INPUT", socket_type="NodeSocketGeometry")
    ng.interface.new_socket("Geometry", in_out="OUTPUT", socket_type="NodeSocketGeometry")
    N = ng.nodes
    L = ng.links
    gi = N.new("NodeGroupInput")
    go = N.new("NodeGroupOutput")
    # solo la parte vicina: oltre max_y i fili sarebbero più piccoli di un pixel
    pos = N.new("GeometryNodeInputPosition")
    sep = N.new("ShaderNodeSeparateXYZ")
    cmp = N.new("FunctionNodeCompare")
    cmp.data_type = "FLOAT"
    cmp.operation = "LESS_THAN"
    cmp.inputs[1].default_value = max_y
    L.new(pos.outputs[0], sep.inputs[0])
    L.new(sep.outputs["Y"], cmp.inputs[0])
    near_cut = N.new("FunctionNodeCompare")
    near_cut.data_type = "FLOAT"
    near_cut.operation = "GREATER_THAN"
    near_cut.inputs[1].default_value = 1.0
    L.new(sep.outputs["Y"], near_cut.inputs[0])
    both = N.new("FunctionNodeBooleanMath")
    both.operation = "AND"
    L.new(cmp.outputs[0], both.inputs[0])
    L.new(near_cut.outputs[0], both.inputs[1])
    dist = N.new("GeometryNodeDistributePointsOnFaces")
    dist.distribute_method = "RANDOM"
    dist.inputs["Density"].default_value = density
    dist.inputs["Seed"].default_value = seed
    L.new(gi.outputs[0], dist.inputs["Mesh"])
    L.new(both.outputs[0], dist.inputs["Selection"])
    coll_info = N.new("GeometryNodeCollectionInfo")
    coll_info.inputs["Collection"].default_value = blades_coll
    coll_info.inputs["Separate Children"].default_value = True
    coll_info.inputs["Reset Children"].default_value = True
    inst = N.new("GeometryNodeInstanceOnPoints")
    inst.inputs["Pick Instance"].default_value = True
    L.new(dist.outputs["Points"], inst.inputs["Points"])
    L.new(coll_info.outputs[0], inst.inputs["Instance"])
    _, rot = rand_node(N, "FLOAT_VECTOR", (-0.25, -0.25, 0.0), (0.25, 0.25, math.tau))
    L.new(rot, inst.inputs["Rotation"])
    _, sc = rand_node(N, "FLOAT", 0.55, 1.5)
    L.new(sc, inst.inputs["Scale"])
    _, idx = rand_node(N, "INT", 0, 2)
    L.new(idx, inst.inputs["Instance Index"])
    setm = N.new("GeometryNodeSetMaterial")
    setm.inputs["Material"].default_value = mat
    L.new(inst.outputs[0], setm.inputs["Geometry"])
    join = N.new("GeometryNodeJoinGeometry")
    L.new(gi.outputs[0], join.inputs[0])
    L.new(setm.outputs[0], join.inputs[0])
    L.new(join.outputs[0], go.inputs[0])
    mod = target.modifiers.new("Grass", "NODES")
    mod.node_group = ng
    return mod


# ------------------------------------------------------------------ pianura
def build_far(coll, season):
    s = SEASONS[season]
    rnd = random.Random(21)
    bm = bmesh.new()
    col = vcol_layer(bm)
    # campi: rettangoli irregolari di colore diverso
    nx, ny = 48, 30
    x0, x1, y0, y1 = -2600.0, 2600.0, 110.0, 4200.0
    ys = [y0 + (y1 - y0) * ((j / ny) ** 1.6) for j in range(ny + 1)]
    xs = [x0 + (x1 - x0) * i / nx for i in range(nx + 1)]
    vv = [[bm.verts.new((x, y, -60.0 + noise.noise(Vector((x * 0.003, y * 0.003, 2))) * 2.0)) for x in xs] for y in ys]
    for j in range(ny):
        for i in range(nx):
            f = bm.faces.new((vv[j][i], vv[j][i + 1], vv[j + 1][i + 1], vv[j + 1][i]))
            paint(bm, col, [f], rnd.choice(s["fields"]))
    mesh_object("Plain", bm, coll, mat_vcol("Plain", rough=1.0))

    # filari di pioppi lungo i fossi
    bm = bmesh.new()
    for row in range(16):
        y = 160 + row * row * 14 + rnd.uniform(-20, 20)
        xa = rnd.uniform(-1600, 400)
        n = rnd.randint(8, 26)
        ang = rnd.uniform(-0.25, 0.25)
        for k in range(n):
            x = xa + k * 22 * math.cos(ang)
            yy = y + k * 22 * math.sin(ang)
            h = rnd.uniform(18, 26)
            m = Matrix.Translation((x, yy, -60 + h * 0.5)) @ Matrix.Diagonal((h * 0.16, h * 0.16, h * 0.5, 1))
            bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=1.0, matrix=m)
    mesh_object("Poplars", bm, coll, mat_flat("Poplar", s["poplar"], rough=0.9))

    # cascine sparse
    bm = bmesh.new()
    for k in range(40):
        x = rnd.uniform(-2000, 2000)
        y = rnd.uniform(200, 2600)
        m = Matrix.Translation((x, y, -55)) @ Matrix.Diagonal((rnd.uniform(14, 30), rnd.uniform(8, 14), 10, 1))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    mesh_object("Farms", bm, coll, mat_flat("Farm", (0.40, 0.30, 0.24), rough=0.9))

    # Fidenza: un grappolo di luci a sinistra, con il campanile del Duomo come punto più alto
    bm = bmesh.new()
    for k in range(260):
        r = abs(rnd.gauss(0, 1)) * 260
        a = rnd.uniform(0, math.tau)
        x = -520 + math.cos(a) * r * 1.6
        y = 1300 + math.sin(a) * r * 0.7
        m = Matrix.Translation((x, y, -57 + rnd.uniform(0, 6)))
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=rnd.uniform(1.6, 3.2), matrix=m)
    # lampioni della statale
    for k in range(70):
        x = -1900 + k * 52
        y = 820 + math.sin(k * 0.21) * 60
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=1.5, matrix=Matrix.Translation((x, y, -54)))
    mesh_object("Lights", bm, coll, mat_flat("Light", (1.0, 0.72, 0.38), emit=s["lights"], emit_rgb=(1.0, 0.66, 0.32)))

    bm = bmesh.new()
    m = Matrix.Translation((-560, 1320, -60 + 24)) @ Matrix.Diagonal((5, 5, 48, 1))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    mesh_object("Tower", bm, coll, mat_flat("Tower", (0.30, 0.24, 0.22)))


# ------------------------------------------------------------------ primo piano
def build_wall(coll, season):
    """Il muretto a secco: pietre irregolari in tre corsi."""
    rnd = random.Random(7)
    bm = bmesh.new()
    col = vcol_layer(bm)
    base = (0.36, 0.33, 0.30) if season != "winter" else (0.30, 0.31, 0.34)
    for course in range(4):
        z = 0.08 + course * 0.17
        x = -4.6 + rnd.uniform(0, 0.2)
        while x < 4.4:
            w = rnd.uniform(0.28, 0.55)
            h = rnd.uniform(0.14, 0.19)
            d = rnd.uniform(0.40, 0.50)
            yy = 6.0 + rnd.uniform(-0.03, 0.03)
            m = (Matrix.Translation((x + w / 2, yy, z + hill_height(x, 6.0)))
                 @ Euler((rnd.uniform(-.05, .05), rnd.uniform(-.06, .06), rnd.uniform(-.04, .04))).to_matrix().to_4x4()
                 @ Matrix.Diagonal((w * 0.96, d, h, 1)))
            res = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
            k = rnd.uniform(0.75, 1.15)
            for f in {f for v in res["verts"] for f in v.link_faces}:
                for l in f.loops:
                    l[col] = (base[0] * k, base[1] * k, base[2] * k * 0.96, 1)
            x += w
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.025, segments=1, affect="EDGES")
    ob = mesh_object("Wall", bm, coll, mat_vcol("Stone", rough=0.95))
    # copertina in lastre piatte, dove ci si siede
    bm = bmesh.new()
    x = -4.6
    while x < 4.4:
        w = rnd.uniform(0.5, 0.9)
        m = Matrix.Translation((x + w / 2, 6.0, 0.74 + hill_height(x, 6.0))) @ Matrix.Diagonal((w * 0.98, 0.56, 0.07, 1))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
        x += w
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.015, segments=1, affect="EDGES")
    mesh_object("WallTop", bm, coll, mat_flat("Slab", (0.42, 0.39, 0.36) if season != "winter" else (0.40, 0.42, 0.46), rough=0.9))
    return ob


def branch(bm, a, b, r1, r2):
    d = b - a
    ln = d.length
    q = d.to_track_quat("Z", "Y")
    m = Matrix.Translation((a + b) / 2) @ q.to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=7, radius1=r1, radius2=r2, depth=ln, matrix=m)


def build_tree(coll, season):
    """Il cachi sulla cima: tronco storto, rami che si aprono, frutti che restano anche senza foglie."""
    s = SEASONS[season]
    rnd = random.Random(5)
    root = Vector((-3.4, 8.4, hill_height(-3.4, 8.4) - 0.1))
    bm = bmesh.new()
    tips = []

    def grow(p, d, length, r, depth):
        e = p + d * length
        branch(bm, p, e, r, r * 0.68)
        if depth == 0:
            tips.append(e)
            return
        for _ in range(2 if depth < 3 else 3):
            nd = (d + Vector((rnd.uniform(-.75, .75), rnd.uniform(-.55, .55), rnd.uniform(.05, .6)))).normalized()
            grow(e, nd, length * rnd.uniform(.62, .8), r * .66, depth - 1)

    grow(root, Vector((0.12, 0.05, 1)).normalized(), 1.5, 0.17, 4)
    mesh_object("Tree", bm, coll, mat_flat("Bark", (0.10, 0.08, 0.07), rough=0.95))

    if s["leaf_amount"] > 0:
        bm = bmesh.new()
        col = vcol_layer(bm)
        for t in tips:
            if rnd.random() > s["leaf_amount"]:
                continue
            for _ in range(5):
                c = t + Vector((rnd.uniform(-.45, .45), rnd.uniform(-.45, .45), rnd.uniform(-.2, .35)))
                res = bmesh.ops.create_icosphere(bm, subdivisions=2, radius=rnd.uniform(.12, .26), matrix=Matrix.Translation(c))
                for v in res["verts"]:
                    v.co += (v.co - c).normalized() * noise.noise(v.co * 6.1) * 0.09
                rgb = rnd.choice(s["leaves"])
                for f in {f for v in res["verts"] for f in v.link_faces}:
                    for l in f.loops:
                        l[col] = (*rgb, 1)
        mesh_object("Leaves", bm, coll, mat_vcol("Leaf", rough=0.7, translucent=0.45))

    if s["fruit"]:
        bm = bmesh.new()
        chosen = rnd.sample(tips, min(s["fruit"], len(tips)))
        for t in chosen:
            c = t + Vector((rnd.uniform(-.15, .15), rnd.uniform(-.15, .15), -0.09))
            m = Matrix.Translation(c) @ Matrix.Diagonal((1, 1, 0.82, 1))
            bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=7, radius=0.075, matrix=m)
        mesh_object("Fruit", bm, coll, mat_flat("Kaki", (0.92, 0.36, 0.05), rough=0.35, translucent=0.15))


def build_person(coll, x, kind, season):
    """Una persona seduta sul muretto, di spalle, che guarda verso l'alba."""
    top = 0.78 + hill_height(x, 6.0)
    bm = bmesh.new()
    lean = {"luca": 0.10, "thomas": -0.04, "valentina": 0.16}[kind]
    tilt = Matrix.Rotation(lean, 4, "X")
    # busto
    base = Vector((x, 6.0, top))
    m = Matrix.Translation(base + Vector((0, 0, 0.30))) @ tilt @ Matrix.Diagonal((0.20, 0.13, 0.30, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=1.0, matrix=m)
    # spalle
    m = Matrix.Translation(base + Vector((0, 0.03, 0.52))) @ tilt @ Matrix.Diagonal((0.23, 0.12, 0.09, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=8, radius=1.0, matrix=m)
    # testa
    head = base + Vector((0, 0.09, 0.73))
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.11, matrix=Matrix.Translation(head))
    if kind == "valentina":
        # capelli raccolti
        m = Matrix.Translation(head + Vector((0, -0.05, -0.08))) @ Matrix.Diagonal((0.08, 0.06, 0.14, 1))
        bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=1.0, matrix=m)
    if kind == "thomas":
        # cuffie al collo
        m = Matrix.Translation(head + Vector((0, 0, -0.14))) @ Matrix.Rotation(math.pi / 2, 4, "X")
        bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.10, radius2=0.10, depth=0.04, matrix=m)
    # braccia
    for sgn in (-1, 1):
        a = base + Vector((sgn * 0.22, 0.04, 0.5))
        b = base + Vector((sgn * 0.26, 0.20, 0.12))
        branch(bm, a, b, 0.05, 0.04)
    # gambe che pendono oltre il muretto
    for sgn in (-1, 1):
        a = base + Vector((sgn * 0.09, 0.10, 0.04))
        b = base + Vector((sgn * 0.10, 0.42, 0.02))
        branch(bm, a, b, 0.07, 0.06)
        c = b + Vector((0, 0.04, -0.42))
        branch(bm, b, c, 0.06, 0.05)
    rgb = {"luca": (0.10, 0.12, 0.16), "thomas": (0.16, 0.10, 0.08), "valentina": (0.30, 0.10, 0.12)}[kind]
    if season == "winter":
        rgb = (0.08, 0.09, 0.12)
    ob = mesh_object(f"Person_{kind}", bm, coll, mat_flat(f"Cloth_{kind}", rgb, rough=0.9, translucent=0.05))
    return ob


def build_props(coll, people):
    """La cassa bluetooth sul muretto, accanto a Thomas, finché Thomas c'è."""
    if people < 3:
        return
    bm = bmesh.new()
    top = 0.78 + hill_height(0.55, 6.0)
    m = Matrix.Translation((0.52, 5.92, top + 0.06)) @ Matrix.Diagonal((0.18, 0.07, 0.11, 1))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=2, affect="EDGES")
    mesh_object("Speaker", bm, coll, mat_flat("Speaker", (0.05, 0.05, 0.06), rough=0.5))


# ------------------------------------------------------------------ luce e camera
def setup_world(season):
    s = SEASONS[season]
    sc = bpy.context.scene
    w = bpy.data.worlds.new("World")
    sc.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*s["world"], 1)
    bg.inputs["Strength"].default_value = s["world_strength"]

    sun = bpy.data.lights.new("Sun", "SUN")
    sun.energy = s["sun_strength"]
    sun.color = s["sun"]
    sun.angle = math.radians(1.2)
    ob = bpy.data.objects.new("Sun", sun)
    sc.collection.objects.link(ob)
    if season == "winter":
        moon = Vector((-0.5, 0.6, 0.62)).normalized()
        ob.rotation_euler = (-moon).to_track_quat("-Z", "Y").to_euler()
    else:
        # il sole è basso, appena sopra l'orizzonte: tutto è in controluce
        d = Vector((SUN_DIR.x, SUN_DIR.y, 0.035)).normalized()
        ob.rotation_euler = (-d).to_track_quat("-Z", "Y").to_euler()
    # cielo freddo dall'alto, come riflesso della volta ancora blu
    fill = bpy.data.lights.new("Fill", "SUN")
    fill.energy = 0.35 if season != "winter" else 0.12
    fill.color = (0.55, 0.62, 1.0)
    fob = bpy.data.objects.new("Fill", fill)
    fob.rotation_euler = (math.radians(-30), 0, math.radians(180))
    sc.collection.objects.link(fob)


def setup_camera():
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("Cam")
    ob = bpy.data.objects.new("Cam", cam)
    sc.collection.objects.link(ob)
    sc.camera = ob
    ob.location = CAM_LOC
    ob.rotation_euler = CAM_ROT
    cam.lens = 30
    cam.sensor_fit = "HORIZONTAL"
    cam.sensor_width = 36
    cam.clip_end = 6000
    cam.dof.use_dof = True
    cam.dof.focus_distance = FOCUS
    cam.dof.aperture_fstop = 3.2
    return ob


def setup_render(w, h):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "METAL"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        cy.device = "GPU"
    except Exception:
        cy.device = "CPU"
    cy.samples = 24 if QUICK else 48
    cy.use_adaptive_sampling = True
    cy.use_denoising = True
    cy.max_bounces = 4
    sc.render.film_transparent = True
    sc.render.resolution_x = w
    sc.render.resolution_y = h
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.view_settings.exposure = 0.35


def project(cam_ob, p):
    from bpy_extras.object_utils import world_to_camera_view
    v = world_to_camera_view(bpy.context.scene, cam_ob, p)
    return [round(v.x, 4), round(1 - v.y, 4)]


# ------------------------------------------------------------------ main
def build_scene(season, people):
    reset()
    far = collection("far")
    hill = collection("hill")
    near = collection("near")
    blades = collection("blades")
    build_far(far, season)
    h = build_hill(hill, season)
    blade_objects(blades)
    blades.hide_render = True
    s = SEASONS[season]
    grass_modifier(h, blades, 30 if QUICK else 160, mat_instance_random("Grass", s["grass"]))
    build_wall(near, season)
    build_tree(near, season)
    who = {3: [("valentina", -0.85), ("luca", 0.0), ("thomas", 0.82)],
           2: [("valentina", -0.6), ("luca", 0.35)],
           1: [("luca", 0.1)]}[people]
    for kind, x in who:
        build_person(near, x, kind, season)
    build_props(near, people)
    setup_world(season)
    cam = setup_camera()
    return cam, {"far": far, "hill": hill, "near": near}


def render_layers(season, people, cam, colls, meta, layers):
    layer = bpy.context.view_layer
    for orient, (w, h) in ORIENT.items():
        setup_render(w, h)
        # in verticale: obiettivo più largo e decentramento in basso, così sopra resta il cielo
        cam.data.lens = 30 if orient == "land" else 24
        cam.data.shift_y = 0.0 if orient == "land" else -0.06
        for lname in layers:
            # ogni strato vede la scena intera per luce e ombre, ma rende solo se stesso
            for k, c in colls.items():
                lc = layer.layer_collection.children[c.name]
                lc.holdout = False
                c.hide_render = False
                if k != lname:
                    lc.indirect_only = True
            # gli strati davanti a questo non devono coprirlo
            for k, c in colls.items():
                if k == lname:
                    layer.layer_collection.children[c.name].indirect_only = False
            # pianura e prato cambiano solo con la stagione; il primo piano anche con le persone
            stem = f"{season}-{people}" if lname == "near" else season
            out = os.path.join(OUT, f"{stem}-{lname}-{orient}.png")
            if ONLY and ONLY not in out:
                continue
            bpy.context.scene.render.filepath = out
            bpy.ops.render.render(write_still=True)
            print("wrote", out, flush=True)
        if orient not in meta:
            bpy.context.view_layer.update()
            horizon = CAM_LOC + Vector((0, 4000, -60 - CAM_LOC.z))
            sunp = CAM_LOC + SUN_DIR * 4000
            meta[orient] = {"horizon": project(cam, horizon)[1], "sun": project(cam, sunp),
                            "size": [w, h]}


def main():
    meta = {}
    done = set()
    for season, people in SETS:
        layers = ["near"] if season in done else ["far", "hill", "near"]
        done.add(season)
        cam, colls = build_scene(season, people)
        render_layers(season, people, cam, colls, meta, layers)
    if meta and not ONLY:
        with open(os.path.join(OUT, "scene-meta.json"), "w") as f:
            json.dump(meta, f, indent=1)


main()

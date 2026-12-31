"""
Seta e Silicio — luce precalcolata di un capitolo (Cycles, headless).

    node scripts/bake-light.mjs lanterne        (npm run light)

Ricostruisce la scena ferma da blender/light/<id>.json (scritto dallo script,
a partire da src/world/layout.ts) e calcola, con ombre e rimbalzi, quanta luce
arriva:
  - al terreno, su un piano invisibile appena sopra le lastre;
  - in un volume di punti a un metro l'uno dall'altro, in sei direzioni.
Lampade, cielo e sole che rimbalza sono salvati separati (float) in
blender/light/, così mix_light.py li ribilancia senza ricalcolare. Luna e sole
diretti restano in tempo reale: del sole qui si tiene solo il rimbalzo.
"""
import json
import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402

WORK = os.path.join(HERE, "light")
ARGS = sys.argv[sys.argv.index("--") + 1:]
NAME = ARGS[0]
DRAFT = "--draft" in ARGS
SCENE = json.load(open(os.path.join(WORK, f"{NAME}.json")))
GROUND_PX = (256, 128) if DRAFT else (1024, 512)
SAMPLES = 32 if DRAFT else 384
RECEIVER_Y = 0.115        # sopra lastre e cordoli
DIRS = [(1, 0, 0), (-1, 0, 0), (0, 1, 0), (0, -1, 0), (0, 0, 1), (0, 0, -1)]   # assi del gioco


def to_bl(x, y, z):
    return (x, -z, y)


BUILD = {
    "house": K.build_house, "willow": K.build_willow, "bamboo": K.build_bamboo, "bush": K.build_bush,
    "lanternPost": K.build_lantern_post, "lanternPole": K.build_lantern_pole, "stoneLantern": K.build_stone_lantern,
    "loom": K.build_loom, "calligraphyTable": K.build_calligraphy_table, "gardenWall": K.build_garden_wall,
    "banner": K.build_banner, "clinic": K.build_clinic, "teaHouse": K.build_tea_house, "teaTable": K.build_tea_table,
    "photo": K.build_photo, "deliveryBike": K.build_delivery_bike, "labPavilion": K.build_lab_pavilion,
    "terminal": K.build_terminal, "wallSide": K.build_wall_side, "parapet": K.build_parapet, "umbrella": K.build_umbrella,
}
_built = {}


def drop_glass(ob):
    """Il vetro chiaro lascia passare la luce: per il calcolo è come se non ci fosse."""
    me = ob.data
    clear = {i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] in ("glass", "glass_lab")}
    if not clear:
        return
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.material_index in clear], context='FACES')
    bm.to_mesh(me)
    bm.free()


def put(kind, x, z, rot=0.0, scale=(1, 1, 1)):
    """Copia (stessa mesh) di un oggetto del kit, nelle coordinate del gioco."""
    if kind not in BUILD:
        print(f"[light] {kind}: oggetto animato, non partecipa", flush=True)
        return
    if kind not in _built:
        _built[kind] = BUILD[kind]()
        ob = _built[kind]
        drop_glass(ob)
    else:
        ob = _built[kind].copy()
        bpy.context.scene.collection.objects.link(ob)
    ob.location = to_bl(x, 0, z)
    ob.rotation_euler = Euler((0, 0, rot), 'XYZ')
    ob.scale = (scale[0], scale[2], scale[1])


def see_through_glow():
    """Carta e fiamme non fanno ombra alla lampada che contengono; le finestre illuminano."""
    for m in bpy.data.materials:
        if not m.use_nodes or m.name.split(".")[0] not in ("accent_glow", "window_glow", "gold_glow"):
            continue
        nt = m.node_tree
        nt.nodes.clear()
        out = nt.nodes.new('ShaderNodeOutputMaterial')
        mix = nt.nodes.new('ShaderNodeMixShader')
        path = nt.nodes.new('ShaderNodeLightPath')
        glow = nt.nodes.new('ShaderNodeEmission')
        clear = nt.nodes.new('ShaderNodeBsdfTransparent')
        glow.inputs[0].default_value = K.lin(0xF2B45E)
        glow.inputs[1].default_value = 0.0 if m.name.startswith("accent") else 1.6
        nt.links.new(path.outputs['Is Shadow Ray'], mix.inputs[0])
        nt.links.new(glow.outputs[0], mix.inputs[1])
        nt.links.new(clear.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])


def lit_surfaces():
    """Insegne e schermi (vetro freddo, celadon, ciano) accesi: restano nei materiali del kit."""
    return [n.inputs["Emission Strength"] for m in bpy.data.materials if m.use_nodes
            for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED' and n.inputs["Emission Strength"].default_value > 0]


def flat(name, color):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = 1.0
    b.inputs["Specular IOR Level"].default_value = 0.0
    return m


def plane(name, minx, maxx, minz, maxz, y, mat):
    me = bpy.data.meshes.new(name)
    me.from_pydata([to_bl(minx, y, maxz), to_bl(maxx, y, maxz), to_bl(maxx, y, minz), to_bl(minx, y, minz)], [], [(0, 1, 2, 3)])
    uv = me.uv_layers.new(name="UVMap")
    # u cresce con x, v cresce verso z minori: riga 0 dell'immagine = z massima
    for loop, value in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]):
        loop.uv = value
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def ghost(ob):
    """Riceve luce senza bloccarla né rimandarla."""
    for ray in ("camera", "diffuse", "glossy", "transmission", "volume_scatter", "shadow"):
        setattr(ob, f"visible_{ray}", False)


def build_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    plane("ground", -40, 40, -25, 25, -0.02, flat("ground_bake", K.lin(SCENE["groundColor"])))
    plane("water", -29, 29, -12.6, -5.4, 0.02, flat("water_bake", K.lin(SCENE.get("water", 0x16343D))))
    K.build_embankment()
    K.build_stone_path()
    K.build_bridge().location = to_bl(0, 0, -9)
    for p in SCENE["places"]:
        s = p.get("scale", 1)
        put(p["kind"], p["x"], p["z"], p.get("rot", 0), (s, s, s))
    for h in SCENE["houses"]:
        put("house", h["x"], h["z"], h["rot"], (h["width"] / 5, h["height"] / 3.4, h["depth"] / 4.2))
    see_through_glow()
    lamps = []
    for i, lamp in enumerate(SCENE["lamps"]):
        light = bpy.data.lights.new(f"lamp{i}", 'POINT')
        # la carta tinge, ma la fiamma dentro è ambra: due terzi fiamma, un terzo carta
        light.color = [f * .65 + c * .35 for f, c in zip(K.lin(0xFFAE5C)[:3], K.lin(lamp["color"])[:3])]
        light.energy = 60 * lamp["power"]
        light.shadow_soft_size = lamp["radius"]
        ob = bpy.data.objects.new(f"lamp{i}", light)
        ob.location = to_bl(lamp["x"], lamp["y"], lamp["z"])
        bpy.context.scene.collection.objects.link(ob)
        lamps.append(ob)
    return lamps


def probe_mesh():
    """Un triangolino per punto e direzione; colore per vertice in float."""
    v = SCENE["volume"]
    nx, ny, nz = v["size"]
    verts, faces = [], []
    r = 0.004
    for d in DIRS:
        n = Vector(to_bl(*d))
        a = n.orthogonal().normalized()
        b = n.cross(a)
        tri = [a * r * math.cos(t) + b * r * math.sin(t) for t in (0, math.tau / 3, 2 * math.tau / 3)]
        for iy in range(ny):
            for iz in range(nz):
                for ix in range(nx):
                    c = Vector(to_bl(v["min"][0] + ix * v["step"][0], v["min"][1] + iy * v["step"][1], v["min"][2] + iz * v["step"][2]))
                    k = len(verts)
                    verts += [c + t for t in tri]
                    faces.append((k, k + 1, k + 2))
    me = bpy.data.meshes.new("probes")
    me.from_pydata(verts, [], faces)
    attr = me.color_attributes.new("Light", 'FLOAT_COLOR', 'CORNER')
    me.color_attributes.active_color = attr
    me.materials.append(flat("probe", (1, 1, 1, 1)))
    ob = bpy.data.objects.new("probes", me)
    bpy.context.scene.collection.objects.link(ob)
    ghost(ob)
    return ob


def inside_mask():
    """Punti chiusi dentro un oggetto (da lì si vedono solo retri) e punti con un tetto subito sopra."""
    dg = bpy.context.evaluated_depsgraph_get()
    sc = bpy.context.scene
    v = SCENE["volume"]
    nx, ny, nz = v["size"]
    dirs = [Vector(d).normalized() for d in ((1, .13, .21), (-1, .17, .11), (.12, 1, .2), (.16, -1, .14), (.1, .2, 1))]
    mask = np.zeros((ny, nz, nx), bool)
    lid = np.zeros((ny, nz, nx), bool)
    for iy in range(ny):
        for iz in range(nz):
            for ix in range(nx):
                c = Vector(to_bl(v["min"][0] + ix * v["step"][0], v["min"][1] + iy * v["step"][1], v["min"][2] + iz * v["step"][2]))
                back = 0
                for d in dirs:
                    hit, _, normal, _, _, _ = sc.ray_cast(dg, c, d, distance=12)
                    back += bool(hit and normal.dot(d) > 0)
                mask[iy, iz, ix] = back >= 3
                lid[iy, iz, ix] = sc.ray_cast(dg, c, Vector((0, 0, 1)), distance=0.8)[0]
    return mask, lid


def bake(target_ob, target, passes):
    bpy.ops.object.select_all(action='DESELECT')
    target_ob.select_set(True)
    bpy.context.view_layer.objects.active = target_ob
    bpy.ops.object.bake(type='DIFFUSE', pass_filter=passes, target=target, margin=0, use_clear=True)


def main():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 4
    sc.cycles.sample_clamp_indirect = 4
    sc.cycles.use_fast_gi = False
    sc.world = sc.world or bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    sky = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND')
    lamps = build_scene()
    t = time.time()
    bpy.context.view_layer.update()
    mask, lid = inside_mask()
    print(f"[light] {int(mask.sum())} punti su {mask.size} dentro gli oggetti ({time.time() - t:.0f}s)", flush=True)

    g = SCENE["ground"]
    gm = flat("receiver", (1, 1, 1, 1))
    image = bpy.data.images.new("ground_light", *GROUND_PX, float_buffer=True, is_data=True)
    node = gm.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    gm.node_tree.nodes.active = node
    receiver = plane("receiver", g["minX"], g["maxX"], g["minZ"], g["maxZ"], RECEIVER_Y, gm)
    ghost(receiver)
    probes = probe_mesh()
    glows = [n for m in bpy.data.materials if m.use_nodes for n in m.node_tree.nodes if n.type == 'EMISSION']
    emitters = [n.inputs[1] for n in glows] + lit_surfaces()
    power = [e.default_value for e in emitters]
    sun = None
    if "sun" in SCENE:
        light = bpy.data.lights.new("sun", 'SUN')
        light.energy = 1
        light.angle = math.radians(2)
        sun = bpy.data.objects.new("sun", light)
        sun.rotation_mode = 'QUATERNION'
        sun.rotation_quaternion = Vector(to_bl(*SCENE["sun"]["toward"])).to_track_quat('Z', 'Y')
        sc.collection.objects.link(sun)
    v = SCENE["volume"]
    nx, ny, nz = v["size"]
    out = {"mask": mask, "lid": lid}
    # il padiglione è al coperto: anche di giorno lo schiariscono i suoi schermi
    lit = bool(lamps) or any(p["kind"] == "labPavilion" for p in SCENE["places"])
    for source in ["lamps"] * lit + ["sky"] + ["sun"] * bool(sun):
        on = source == "lamps"
        passes = {'INDIRECT'} if source == "sun" else {'DIRECT', 'INDIRECT'}
        if sun:
            sun.hide_render = source != "sun"
        for ob in lamps:
            ob.hide_render = not on
        for e, p in zip(emitters, power):
            e.default_value = p if on else 0
        sky.inputs[0].default_value = (1, 1, 1, 1)
        sky.inputs[1].default_value = 1 if source == "sky" else 0
        t = time.time()
        bake(receiver, 'IMAGE_TEXTURES', passes)
        px = np.empty(GROUND_PX[0] * GROUND_PX[1] * 4, np.float32)
        image.pixels.foreach_get(px)
        out[f"ground_{source}"] = px.reshape(GROUND_PX[1], GROUND_PX[0], 4)[..., :3].copy()
        print(f"[light] terreno, {source}: {time.time() - t:.0f}s", flush=True)
        t = time.time()
        bake(probes, 'VERTEX_COLORS', passes)
        data = probes.data.color_attributes["Light"].data
        px = np.empty(len(data) * 4, np.float32)
        data.foreach_get("color", px)
        out[f"volume_{source}"] = px.reshape(6, ny, nz, nx, 3, 4)[..., :3].mean(axis=4)
        print(f"[light] volume, {source}: {time.time() - t:.0f}s", flush=True)
    np.savez(os.path.join(WORK, f"{NAME}.npz"), **out)
    for k, a in out.items():
        print(f"[light] {k}: {a.shape} media {a.mean():.4f} max {a.max():.3f}", flush=True)


main()

"""
Seta e Silicio — cinematic backdrops (Cycles, headless).

    blender -b --factory-startup --python blender/render_backdrops.py

Renders five 1440x810 stills of Suzhou with the kit builders of
build_kit.py and the people of build_people.py (run `npm run people` first), lit with the chapter palettes of src/data/story.ts:

    public/art/backdrop-alba.webp      title / intro
    public/art/backdrop-piazza.webp    chapter 2
    public/art/backdrop-giardino.webp  chapter 3
    public/art/backdrop-pioggia.webp   chapter 4, rain
    public/art/backdrop-lanterne.webp  chapter 5 / ending

Deterministic; textures are the procedural PBR maps of build_kit.py.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402  (creates the kit materials once)

ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "public", "art")
os.makedirs(OUT, exist_ok=True)

PALETTES = {
    "alba": dict(sky=0xF7C98E, fog=0xF1C19A, ground=0xC8B18A, water=0x6FA6A4,
                 sun=0xFFD9A0, ambient=0xFFE3C2, accent=0xD98B5A,
                 zenith=0x6C7EAA, halo=0xFFB56B, el=10, az=25),
    "piazza": dict(sky=0xA8D8E0, fog=0xBFE0DF, ground=0xD6CDB4, water=0x4F9FA8,
                   sun=0xFFF0C0, ambient=0xE6F2EB, accent=0xC65D3B,
                   zenith=0x4E8FB4, halo=0xFFE9B0, el=38, az=-20),
    "giardino": dict(sky=0xD7E8D8, fog=0xC9DFD2, ground=0xA9B79A, water=0x5F9B86,
                     sun=0xFFF4D6, ambient=0xDCEFE4, accent=0xD9A441,
                     zenith=0x6FA396, halo=0xE8F0C4, el=32, az=25),
    "pioggia": dict(sky=0x647C8A, fog=0x536A76, ground=0x6E6D63, water=0x3D6877,
                    sun=0xA8C4D4, ambient=0x7F99A6, accent=0xC65D3B,
                    zenith=0x3E5263, halo=0xA8BCC6, el=22, az=-15),
    "lanterne": dict(sky=0x1B2E3A, fog=0x243846, ground=0x2B3736, water=0x1E4955,
                     sun=0xF6C35C, ambient=0x3B5A66, accent=0xF2B45E,
                     zenith=0x0C1B2A, halo=0xF2B45E, el=6, az=18),
}


def sun_direction(pal):
    el, az = math.radians(pal["el"]), math.radians(pal["az"])
    return (math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el))


def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            block.remove(item)


def setup_render(samples=20, res=(1440, 810)):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    # v4: 24 campioni + adaptive sampling + denoise OIDN (prima 64 fissi:
    # ~15 min per immagine). Stessa pulizia in un quarto del tempo.
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.08
    sc.cycles.adaptive_min_samples = 8
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    sc.render.resolution_x = res[0]
    sc.render.resolution_y = res[1]
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.quality = 86
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True


def _mix(nt, blend='MULTIPLY', fac=1.0):
    node = nt.nodes.new('ShaderNodeMix')
    node.data_type = 'RGBA'
    node.blend_type = blend
    node.inputs[0].default_value = fac
    return node


def setup_world(pal, name):
    """Cielo per la camera: gradiente zenit→orizzonte + alone del sole;
    per l'illuminazione globale resta il fondo piatto del colore sky."""
    w = bpy.context.scene.world
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = K.lin(pal["sky"])
    bg.inputs[1].default_value = 0.85 if name == "lanterne" else 1.35
    coord = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(coord.outputs["Generated"], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs[1].default_value = -1.0
    mr.inputs[2].default_value = 1.0
    nt.links.new(sep.outputs["Z"], mr.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position = 0.44
    el[0].color = K.lin(pal["fog"])
    el[1].position = 0.88
    el[1].color = K.lin(pal["zenith"])
    mid = el.new(0.535)
    mid.color = K.lin(pal["sky"])
    nt.links.new(mr.outputs[0], ramp.inputs[0])
    sky_bg = nt.nodes.new('ShaderNodeBackground')
    sky_bg.inputs[1].default_value = 1.55 if name == "lanterne" else 1.15
    nt.links.new(ramp.outputs["Color"], sky_bg.inputs[0])
    # alone del sole lungo la direzione del cielo
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = sun_direction(pal)
    nt.links.new(coord.outputs["Generated"], dot.inputs[0])
    clamp = nt.nodes.new('ShaderNodeMapRange')
    clamp.clamp = True
    clamp.inputs[1].default_value = 0.82
    clamp.inputs[2].default_value = 1.0
    clamp.inputs[4].default_value = 0.0
    clamp.inputs[5].default_value = 1.0
    nt.links.new(dot.outputs["Value"], clamp.inputs[0])
    pw = nt.nodes.new('ShaderNodeMath')
    pw.operation = 'POWER'
    pw.inputs[1].default_value = 3.0
    nt.links.new(clamp.outputs[0], pw.inputs[0])
    mul = _mix(nt, 'MULTIPLY')
    mul.inputs[6].default_value = K.lin(pal["halo"])
    nt.links.new(pw.outputs[0], mul.inputs[7])
    add = _mix(nt, 'ADD')
    nt.links.new(ramp.outputs["Color"], add.inputs[6])
    nt.links.new(mul.outputs[2], add.inputs[7])
    nt.links.new(add.outputs[2], sky_bg.inputs[0])
    lp = nt.nodes.new('ShaderNodeLightPath')
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(lp.outputs["Is Camera Ray"], mix.inputs["Fac"])
    nt.links.new(bg.outputs["Background"], mix.inputs[1])
    nt.links.new(sky_bg.outputs["Background"], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs["Surface"])


def set_palette(name):
    pal = PALETTES[name]
    M = bpy.data.materials
    mapping = {
        "stone": pal["ground"], "stone_dark": pal["fog"], "wall": 0xE8DDC8,
        "roof": 0x394240, "accent": pal["accent"], "accent_glow": pal["accent"],
        "foliage": 0x6F8F62, "foliage_dark": 0x526E4A,
        "sky_a": pal["sky"], "sky_b": pal["fog"], "sky_c": pal["sky"],
        "window_glow": pal["sun"], "gold_glow": pal["sun"],
    }
    for mat_name, hexv in mapping.items():
        m = M.get(mat_name)
        if not m or not m.use_nodes:
            continue
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = K.lin(hexv)
    # cielo cinematico per la camera (gradiente + alone) e fondo piatto per la luce
    setup_world(pal, name)


def _mapped_image(nt, image, scale, non_color=False):
    coord = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (scale, scale, scale)
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = image
    if non_color:
        tex.image.colorspace_settings.name = 'Non-Color'
    tex.interpolation = 'Linear'
    nt.links.new(coord.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], tex.inputs['Vector'])
    return tex


def place(ob, x=0.0, y=0.0, z=0.0, ry=0.0):
    """Place a kit object: game frame (x, y up, z front) -> Blender."""
    ob.location = (x, -z, y)
    ob.rotation_euler = Euler((0, 0, ry), 'XYZ')
    return ob


def ground_and_water(pal):
    name = next((k for k, v in PALETTES.items() if v is pal), "alba")
    bpy.ops.mesh.primitive_plane_add(size=220)
    g = bpy.context.active_object
    gm = bpy.data.materials.new('ground_render')
    gm.use_nodes = True
    nt = gm.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.4 if name == "pioggia" else 0.62 if name == "lanterne" else 0.9
    detail = getattr(K, 'TEX_DETAIL', {}).get('ground')
    normal = getattr(K, 'TEX_NORMAL', {}).get('ground')
    if detail and normal:
        tex_c = _mapped_image(nt, detail, 0.34)
        mix = _mix(nt, 'MULTIPLY')
        mix.inputs[6].default_value = K.lin(pal["ground"])
        nt.links.new(tex_c.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        tex_n = _mapped_image(nt, normal, 0.34, non_color=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = 0.65
        nt.links.new(tex_n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs["Normal"])
    else:
        bsdf.inputs["Base Color"].default_value = K.lin(pal["ground"])
    g.data.materials.append(gm)
    bpy.ops.mesh.primitive_plane_add(size=1)
    w = bpy.context.active_object
    w.scale = (30, 3.4, 1)
    w.location = (0, 9, 0.04)  # canal: game z -12.4..-5.6
    wm = bpy.data.materials.new('water_render')
    wm.use_nodes = True
    b = wm.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = K.lin(pal["water"])
    b.inputs["Roughness"].default_value = 0.09
    b.inputs["Metallic"].default_value = 0.35
    try:
        b.inputs["Coat Weight"].default_value = 0.6
    except Exception:
        pass
    w.data.materials.append(wm)


def add_sun(pal, energy=3.4, angle=(-0.9, -0.5, 1.0)):
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = energy
    light.color = Vector(((pal["sun"] >> 16 & 255) / 255, (pal["sun"] >> 8 & 255) / 255, (pal["sun"] & 255) / 255))
    light.angle = math.radians(8)
    ob = bpy.data.objects.new('sun', light)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = Euler((math.radians(52), 0, math.radians(-38)), 'XYZ')
    return ob


def add_point(x, y, z, color, power=60.0, radius=0.4):
    light = bpy.data.lights.new('pool', 'POINT')
    light.energy = power
    light.color = Vector(((color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255))
    light.shadow_soft_size = radius
    ob = bpy.data.objects.new('pool', light)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = (x, -z, y)
    return ob


def camera(game_pos, game_look, lens=38):
    cam = bpy.data.cameras.new('cam')
    cam.lens = lens
    cam.sensor_width = 36
    ob = bpy.data.objects.new('cam', cam)
    bpy.context.scene.collection.objects.link(ob)
    pos = Vector((game_pos[0], -game_pos[2], game_pos[1]))
    look = Vector((game_look[0], -game_look[2], game_look[1]))
    ob.location = pos
    ob.rotation_euler = (look - pos).to_track_quat('-Z', 'Y').to_euler()
    # Profondità di campo: fuoco sul punto osservato, apertura discreta.
    cam.dof.use_dof = True
    cam.dof.focus_distance = (look - pos).length
    cam.dof.aperture_fstop = 5.6
    bpy.context.scene.camera = ob
    return ob


def turn(rig, bone, axis, angle):
    """Ruota un osso attorno a un asse della persona, passando per la sua giuntura."""
    pb = rig.pose.bones[bone]
    at = Matrix.Translation(pb.matrix.to_translation())
    pb.matrix = at @ Matrix.Rotation(angle, 4, axis) @ at.inverted() @ pb.matrix
    bpy.context.view_layer.update()


def character(cid, x, z, ry=0.0, reach=0.0, look=0.0):
    """Porta in scena una persona modellata (blender/people/<id>.glb, da `npm run people`)."""
    path = os.path.join(HERE, "people", f"{cid}.glb")
    if not os.path.exists(path):
        raise SystemExit(f"manca {path}: lancia prima `npm run people`")
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for ob in new:
        if ob.type != 'MESH':
            continue
        if not any(m.type == 'ARMATURE' for m in ob.modifiers):   # forme di servizio dell'importatore
            ob.hide_render = True
            continue
        for slot in ob.material_slots:
            m = slot.material.copy()
            slot.material = m
            bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
            color = m.node_tree.nodes.new('ShaderNodeVertexColor')
            color.layer_name = ob.data.color_attributes[0].name
            for link in list(bsdf.inputs["Base Color"].links):
                m.node_tree.links.remove(link)
            m.node_tree.links.new(color.outputs["Color"], bsdf.inputs["Base Color"])
    rig = next(o for o in new if o.type == 'ARMATURE')
    for side, m in (("L", 1), ("R", -1)):          # braccia lungo i fianchi, gomiti morbidi
        turn(rig, f"arm{side}", 'Y', m * .40)
        turn(rig, f"arm{side}", 'X', -.06 - (reach * .45 if m < 0 else 0))
        turn(rig, f"fore{side}", 'X', -.30 - (reach * .9 if m < 0 else 0))
    turn(rig, "head", 'Z', look)
    for ob in new:
        if ob.parent is None:
            ob.rotation_mode = 'XYZ'
            ob.location = (x, -z, 0)
            ob.rotation_euler = Euler((0, 0, ry), 'XYZ')


def floating_lanterns(pal, count=26):
    import random
    rnd = random.Random(5)
    for i in range(count):
        x = rnd.uniform(-18, 18)
        z = rnd.uniform(-11.2, -6.8)
        p = K.Prop(f'float-{i}')
        p.add(K.box(0.34, 0.04, 0.34), "wood")
        p.add(K.sphere(0.16, 20, 14), "accent_glow", y=0.14, sy=0.8)
        ob = p.build()
        place(ob, x, 0.1, z)
        if i % 4 == 0:
            add_point(x, 0.5, z, pal["accent"], power=18, radius=0.5)


# ------------------------------------------------------------ scenes

def quarter():
    """Canale, ponte e case: comuni a tutte le scene, come nel gioco."""
    place(K.build_embankment())
    place(K.build_stone_path())
    place(K.build_bridge(), 0, 0, -9)
    place(K.build_skyline())
    place(K.build_grass_tufts())
    place(K.build_lily_pads())
    for i, x in enumerate((-21, -12.6, -4.2, 4.2, 12.6, 21)):
        place(K.build_house(), x, 0, -15.5 - (i % 2) * 0.8, ry=0.03 * (i - 2.5))
    for x, z, ry in ((-10.5, -2.4, .3), (10.2, -2.6, 1.1)):
        place(K.build_willow(), x, 0, z, ry=ry)
    for x in (-2.7, 2.7):
        place(K.build_stone_lantern(), x, 0, -3.6)


def lamps(pal, power):
    place(K.build_lantern_post(), -6.6, 0, 0.4)
    place(K.build_lantern_post(), 6.6, 0, 0.4, ry=math.pi)
    for x in (-6.0, 6.0):
        add_point(x, 1.9, 0.7, pal["accent"], power=power)


def begin(name, energy):
    pal = PALETTES[name]
    set_palette(name)
    ground_and_water(pal)
    add_sun(pal, energy=energy)
    quarter()
    return pal


def scene_alba():
    pal = begin("alba", 3.0)
    lamps(pal, 20)
    place(K.build_loom(), 3.7, 0, 2.6, ry=-0.35)
    place(K.build_tea_table(), -4.2, 0, 2.2)
    place(K.build_bush(), -5.6, 0, 4.4)
    character("nainai", 1.9, 3.6, ry=-0.5, reach=.8, look=-.3)
    character("mei", -0.9, 4.4, ry=0.45, look=.4)
    character("hao7", 0.4, 1.4, ry=0.05)
    camera((0.2, 2.5, 11.6), (0.2, 1.75, -2.5), lens=32)


def scene_piazza():
    pal = begin("piazza", 3.6)
    lamps(pal, 10)
    place(K.build_tea_house(), 8.6, 0, 2.6, ry=-0.45)
    place(K.build_calligraphy_table(), -4.6, 0, 2.4, ry=0.2)
    place(K.build_delivery_bike(), 4.0, 0, 1.2, ry=-0.6)
    place(K.build_bush(), -6.4, 0, 4.6)
    character("chen", -4.4, 1.3, ry=0.15, reach=.9)
    character("feng", 2.9, 2.6, ry=-0.45, reach=1, look=-.2)
    character("mei", -0.8, 4.2, ry=0.7, look=.4)
    character("shen", 0.5, 0.6, ry=0.1)
    camera((0.2, 2.5, 11.6), (0.2, 1.75, -2.5), lens=32)


def scene_giardino():
    pal = begin("giardino", 3.2)
    place(K.build_lab_pavilion(), -6.4, 0, 0.8)
    place(K.build_loom(), 4.7, 0, 2.4, ry=-0.4)
    place(K.build_bamboo(), 8.6, 0, 1.0)
    place(K.build_bush(), 6.4, 0, 4.4)
    character("zhou", 1.0, 0.8, ry=-0.1)
    character("mei", -0.9, 4.2, ry=0.6)
    character("hao7", 2.6, 3.4, ry=-0.5, reach=.9, look=-.2)
    camera((0.2, 2.5, 11.6), (0.2, 1.75, -2.5), lens=32)


def scene_pioggia():
    pal = begin("pioggia", 1.8)
    lamps(pal, 90)
    place(K.build_calligraphy_table(), -4.6, 0, 1.6, ry=0.2)
    place(K.build_delivery_bike(), 4.6, 0, 1.6, ry=-0.6)
    character("nainai", 0.3, -1.2, ry=0.1)
    place(K.build_umbrella(), 1.5, 0, 2.6, ry=0.4)
    character("mei", -0.9, 3.6, ry=0.4)
    character("feng", 3.3, 2.5, ry=-0.5)
    add_point(0.3, 3.0, 1.2, pal["accent"], power=60)
    camera((0.2, 2.5, 11.6), (0.2, 1.75, -2.5), lens=32)


def scene_lanterne():
    pal = begin("lanterne", 1.1)
    lamps(pal, 160)
    place(K.build_loom(), 3.6, 0, 2.2, ry=-0.35)
    for x in (-3.9, 6.2):
        for z in (-2.4, 3.2):
            place(K.build_lantern_pole(), x, 0, z)
        for i in range(5):
            t = (i + .5) / 5
            place(K.build_lantern(), x, 3.2 - math.sin(t * math.pi) * .28, -2.4 + 5.6 * t)
            add_point(x + (.4 if x < 0 else -.4), 2.9, -2.4 + 5.6 * t, pal["accent"], power=36)
    character("nainai", 2.0, 3.3, ry=-0.45, reach=.8, look=-.3)
    character("mei", -0.9, 4.2, ry=0.5, look=.4)
    character("hao7", 0.5, 1.2, ry=0.05)
    floating_lanterns(pal)
    camera((0.2, 2.5, 11.6), (0.2, 1.75, -2.5), lens=32)


SCENES = {
    "alba": scene_alba,
    "piazza": scene_piazza,
    "giardino": scene_giardino,
    "pioggia": scene_pioggia,
    "lanterne": scene_lanterne,
}


def main():
    only = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(SCENES)
    for name, build in SCENES.items():
        if name not in only:
            continue
        clear()
        setup_render()
        build()
        path = os.path.join(OUT, f"backdrop-{name}.webp")
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[seta-backdrop] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


if __name__ == "__main__":
    main()

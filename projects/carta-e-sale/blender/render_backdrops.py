"""
Carta e Sale — cinematic backdrops (Cycles, headless).

    blender -b --factory-startup --python blender/render_backdrops.py

Renders five 1280x720 stills of Salt Island with the kit builders of
build_kit.py, one per chapter palette of src/data/story.ts:

    public/art/backdrop-bassaMarea.webp      title / intro
    public/art/backdrop-paese.webp
    public/art/backdrop-temporale.webp
    public/art/backdrop-tavola.webp
    public/art/backdrop-ultimaGuardia.webp   final episode / ending

Deterministic; textures are the procedural PBR maps of build_kit.py.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402  (creates the kit materials once)

ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "public", "art")
os.makedirs(OUT, exist_ok=True)

PALETTES = {
    "bassaMarea": dict(sky=0xF2D7B6, fog=0xE6C9A8, ground=0xC9B79A, water=0x5A93A0,
                       sun=0xFFE2B8, ambient=0xF4E3CF, accent=0xC96F4A,
                       zenith=0x5F88A8, halo=0xFFB56B, el=12, az=25),
    "paese": dict(sky=0xA9D2D6, fog=0xBFD9D6, ground=0xB6BE9E, water=0x3F8E9C,
                  sun=0xFFF0CE, ambient=0xE2EFE8, accent=0xC8553C,
                  zenith=0x4E8FB4, halo=0xFFE9B0, el=38, az=-20),
    "temporale": dict(sky=0x4F5F6F, fog=0x53606D, ground=0x6F6D63, water=0x2E5563,
                      sun=0xA8BFD2, ambient=0x788895, accent=0xE0A14A,
                      zenith=0x2C3A48, halo=0xA8BCC6, el=22, az=-15),
    "tavola": dict(sky=0xF0C48F, fog=0xE4B98D, ground=0xCDB493, water=0x4F8F98,
                   sun=0xFFD49A, ambient=0xF1D6B8, accent=0xDB8A3F,
                   zenith=0x6C7BA6, halo=0xFFB56B, el=14, az=28),
    "ultimaGuardia": dict(sky=0x142634, fog=0x1D3342, ground=0x2C3438, water=0x163A47,
                          sun=0xF7C765, ambient=0x37505E, accent=0xF2B45E,
                          zenith=0x081420, halo=0xF7C765, el=8, az=18),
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


def setup_render(samples=12, res=(1280, 720)):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.09
    sc.cycles.adaptive_min_samples = 6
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


def set_mat_color(mat, hexv):
    """Aggiorna il colore base sia sul BSDF sia sul nodo Mix della texture
    (i materiali testurizzati moltiplicano la trama per il colore nel Mix)."""
    rgba = K.lin(hexv)
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
    for node in nt.nodes:
        if node.bl_idname == 'ShaderNodeMix' and node.data_type == 'RGBA' and node.blend_type == 'MULTIPLY':
            node.inputs[6].default_value = rgba
            break


def setup_world(pal, name):
    w = bpy.context.scene.world
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = K.lin(pal["sky"])
    bg.inputs[1].default_value = 0.8 if name == "ultimaGuardia" else 1.3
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
    sky_bg.inputs[1].default_value = 1.6 if name == "ultimaGuardia" else 1.1
    nt.links.new(ramp.outputs["Color"], sky_bg.inputs[0])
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
        "stone": pal["ground"], "stone_dark": 0x55584F, "wall": 0xEFE6D2,
        "roof": 0x39464A, "accent": pal["accent"], "accent_glow": pal["accent"],
        "foliage": 0x6F8F62, "foliage_dark": 0x526E4A,
        "window_glow": pal["sun"], "gold_glow": pal["sun"],
    }
    for mat_name, hexv in mapping.items():
        m = M.get(mat_name)
        if not m or not m.use_nodes:
            continue
        set_mat_color(m, hexv)
    setup_world(pal, name)


def place(ob, x=0.0, y=0.0, z=0.0, ry=0.0):
    ob.location = (x, -z, y)
    ob.rotation_euler = Euler((0, 0, ry), 'XYZ')
    return ob


def ground_and_water(name):
    pal = PALETTES[name]
    # mare
    bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, -0.22))
    sea = bpy.context.active_object
    sm = bpy.data.materials.new('sea_render')
    sm.use_nodes = True
    b = sm.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = K.lin(pal["water"])
    b.inputs["Roughness"].default_value = 0.09
    b.inputs["Metallic"].default_value = 0.3
    try:
        b.inputs["Coat Weight"].default_value = 0.5
    except Exception:
        pass
    sea.data.materials.append(sm)
    # spiaggia
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=13.1, depth=0.3, location=(0, 0, -0.1))
    sand = bpy.context.active_object
    sand.scale = (1, 10.8 / 13.1, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    smat = bpy.data.materials.new('sand_render')
    smat.use_nodes = True
    smat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = K.lin(0xD9C7A4)
    smat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.96
    sand.data.materials.append(smat)
    # lastricato dell'isola
    bpy.ops.mesh.primitive_cylinder_add(vertices=64, radius=12.4, depth=0.7, location=(0, 0, 0.02))
    g = bpy.context.active_object
    g.scale = (1, 10.9 / 12.4, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    gm = bpy.data.materials.new('ground_render')
    gm.use_nodes = True
    nt = gm.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.4 if name == "temporale" else 0.62 if name == "ultimaGuardia" else 0.9
    detail = getattr(K, 'TEX_DETAIL', {}).get('ground')
    normal = getattr(K, 'TEX_NORMAL', {}).get('ground')
    if detail and normal:
        tex_c = _mapped_image(nt, detail, 0.37)
        mix = _mix(nt, 'MULTIPLY')
        mix.inputs[6].default_value = K.lin(pal["ground"])
        nt.links.new(tex_c.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
        tex_n = _mapped_image(nt, normal, 0.37, non_color=True)
        nm = nt.nodes.new('ShaderNodeNormalMap')
        nm.inputs['Strength'].default_value = 0.65
        nt.links.new(tex_n.outputs['Color'], nm.inputs['Color'])
        nt.links.new(nm.outputs['Normal'], bsdf.inputs["Normal"])
    else:
        bsdf.inputs["Base Color"].default_value = K.lin(pal["ground"])
    g.data.materials.append(gm)


def add_sun(pal, energy=3.4):
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = energy
    light.color = Vector(((pal["sun"] >> 16 & 255) / 255, (pal["sun"] >> 8 & 255) / 255, (pal["sun"] & 255) / 255))
    light.angle = math.radians(10)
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


def camera(game_pos, game_look, lens=32):
    cam = bpy.data.cameras.new('cam')
    cam.lens = lens
    cam.sensor_width = 36
    ob = bpy.data.objects.new('cam', cam)
    bpy.context.scene.collection.objects.link(ob)
    pos = Vector((game_pos[0], -game_pos[2], game_pos[1]))
    look = Vector((game_look[0], -game_look[2], game_look[1]))
    ob.location = pos
    ob.rotation_euler = (look - pos).to_track_quat('-Z', 'Y').to_euler()
    cam.dof.use_dof = True
    cam.dof.focus_distance = (look - pos).length
    cam.dof.aperture_fstop = 5.6
    bpy.context.scene.camera = ob
    return ob


CHAR_PALETTES = {
    "vittoria": dict(cloth=0xC96F4A, cloth2=0xE8C07A, pants=0x33475A, skin=0xE8C6A6, hair=0x241A15),
    "ada": dict(cloth=0x35506A, cloth2=0x9FB7C4, pants=0x2C3945, skin=0xE3BE9E, hair=0xD3D6D3),
    "rina": dict(cloth=0x7A8A4F, cloth2=0xE2B66C, pants=0x4B3A2F, skin=0xE6BE9A, hair=0x6B3A2A),
    "elia": dict(cloth=0x3F7C8C, cloth2=0xD9A94F, pants=0x2A3640, skin=0xE0B18E, hair=0x3A2A20),
    "nino": dict(cloth=0x6A6250, cloth2=0x8E7A5E, pants=0x3B3832, skin=0xDDB490, hair=0xD0CBC0),
    "lia": dict(cloth=0xE3B23C, cloth2=0x5D8F9C, pants=0x32444F, skin=0xEBC8A8, hair=0x231A15),
}


def character(cid, x, z, ry=0.0, pose=0.0):
    palette = CHAR_PALETTES[cid]

    def world_offset(lx, ly, lz):
        wx = x + lx * math.cos(ry) + lz * math.sin(ry)
        wz = z - lx * math.sin(ry) + lz * math.cos(ry)
        return (wx, -wz, ly)

    def palette_apply(ob):
        for slot in ob.material_slots:
            m = slot.material
            if not m:
                continue
            key = m.name.split('.')[0]
            if key in palette:
                dup = m.copy()
                dup.name = f"{key}_{cid}"
                set_mat_color(dup, palette[key])
                slot.material = dup

    parts = [("torso", 0, 0, 0), ("head", 0, 1.46, 0),
             ("arm", -0.3, 1.26, -pose), ("arm", 0.3, 1.26, pose),
             ("leg", -0.12, 0.78, 0), ("leg", 0.12, 0.78, 0)]
    for part, lx, ly, rx in parts:
        ob = getattr(K, f"_char_{part}")(cid)()
        ob.location = world_offset(lx, ly, 0)
        ob.rotation_euler = Euler((rx, 0, ry), 'XYZ')
        palette_apply(ob)
    if cid == "vittoria":
        sat = K.build_vittoria_satchel()
        sat.location = world_offset(0, 0, 0)
        sat.rotation_euler = Euler((0, 0, ry), 'XYZ')
        palette_apply(sat)
    if cid == "lia":
        torch = K.build_lia_torch()
        torch.location = world_offset(0.3, 1.26, 0)
        torch.rotation_euler = Euler((0, 0, ry), 'XYZ')
        palette_apply(torch)


def island_props(name):
    pal = PALETTES[name]
    place(K.build_keeper_house(), -4.6, 0, -0.6)
    place(K.build_lens_workshop(), 4.7, 0, -1.0)
    place(K.build_shop(), -6.2, 0, 5.0, ry=-0.32)
    place(K.build_pier(), 4.6, 0, 8.6)
    place(K.build_gozzo(), 8.4, 0, 11.2, ry=2.6)
    place(K.build_fortune(), 7.9, 0, 4.4, ry=-0.5)
    place(K.build_salt_pan(), -7.2, 0, 8.0, ry=0.2)
    place(K.build_bench(), 6.9, 0, 1.3, ry=-0.4)
    place(K.build_net_rack(), -8.3, 0, 1.2, ry=0.35)
    place(K.build_crates(), 7.5, 0, 7.5, ry=-0.3)
    place(K.build_jar_shelf(), -2.8, 0, 1.5, ry=0.18)
    place(K.build_signpost(), 1.9, 0, 6.4, ry=0.12)
    place(K.build_tide_pools(), -2.0, 0, 8.1, ry=0.4)
    place(K.build_clothesline(), -8.4, 0, -1.0, ry=math.pi / 2)
    place(K.build_buoys(), 6.9, 0, 8.6, ry=0.5)
    place(K.build_driftwood(), -8.6, 0, 7.2, ry=0.8)
    place(K.build_driftwood(), 8.9, 0, -0.4, ry=2.1)
    for x, z, ry in ((-10.3, -3.2, 0.4), (-9.8, 4.2, 1.3), (-9.0, 8.4, 2.2), (-2.0, 10.1, 0.9),
                     (7.8, 9.6, 1.7), (10.6, 1.2, 2.6), (9.9, -3.8, 1.1), (0.0, -9.8, 1.9),
                     (-6.2, -8.4, 2.8)):
        place(K.build_rocks(), x, 0, z, ry=ry)
    for x, z, ry in ((7.0, 8.3, 0.8), (-2.6, 9.0, 2.2), (-8.9, -3.9, -0.5)):
        place(K.build_gulls(), x, 0, z, ry=ry)
    place(K.build_sea_grass(), 0, 0, 0)
    place(K.build_lamp_post(), -2.3, 0, 4.9, ry=0.2)
    place(K.build_lamp_post(), 2.4, 0, 2.0, ry=2.9)
    for x, z in ((-1.3, -0.3), (2.7, 6.3), (-4.1, 3.0)):
        ob = K.build_lantern()
        place(ob, x, 0, z)
        ob.scale = (0.82, 0.82, 0.82)


def floating_lanterns(count=18):
    import random
    rnd = random.Random(5)
    for i in range(count):
        x = rnd.uniform(2.0, 13.0)
        z = rnd.uniform(9.8, 14.5)
        p = K.Prop(f'float-{i}')
        p.add(K.box(0.3, 0.04, 0.3), "wood")
        p.add(K.box(0.3, 0.14, 0.3), "lamp_glow", y=0.12)
        p.add(K.cone(0.22, 0.22, 4), "paper_white", y=0.3)
        ob = p.build()
        place(ob, x, -0.08, z)
        if i % 3 == 0:
            add_point(x, 0.6, z, 0xFFD27A, power=24, radius=0.45)


# ------------------------------------------------------------ scene

def scene_bassaMarea():
    pal = PALETTES["bassaMarea"]
    set_palette("bassaMarea")
    ground_and_water("bassaMarea")
    add_sun(pal, energy=3.6)
    island_props("bassaMarea")
    place(K.build_lighthouse(), 0, 0, -5.2)
    character("vittoria", 0.5, 4.4, ry=2.7, pose=0.2)
    character("ada", -1.6, -1.2, ry=0.4)
    character("lia", 2.6, 4.6, ry=-0.4)
    character("nino", 6.2, 2.2, ry=-0.7)
    character("rina", -5.2, 3.0, ry=0.5)
    add_point(-2.3, 2.3, 4.9, 0xFFD27A, power=42)
    add_point(0, 5.0, -5.2, 0xFFD27A, power=80)
    camera((1.0, 5.8, 17.6), (0, 3.2, -5.6), lens=27)


def scene_paese():
    pal = PALETTES["paese"]
    set_palette("paese")
    ground_and_water("paese")
    add_sun(pal, energy=3.5)
    island_props("paese")
    place(K.build_lighthouse(), 0, 0, -5.2)
    character("vittoria", 0.3, 5.2, ry=2.4, pose=0.15)
    character("rina", -4.4, 3.1, ry=0.5)
    character("elia", 4.4, 7.6, ry=-0.2)
    character("lia", 2.8, 4.6, ry=-0.5)
    character("ada", 1.4, -2.2, ry=0.2)
    add_point(-5.6, 2.3, 3.2, 0xFFD27A, power=38)
    add_point(4.6, 2.4, 8.4, 0xFFD27A, power=38)
    camera((-1.5, 6.0, 17.5), (0, 3.0, -5.0), lens=27)


def scene_temporale():
    pal = PALETTES["temporale"]
    set_palette("temporale")
    ground_and_water("temporale")
    add_sun(pal, energy=1.2)
    island_props("temporale")
    place(K.build_lighthouse(), 0, 0, -5.2)
    character("vittoria", -1.2, 1.5, ry=0.5, pose=0.2)
    character("ada", -2.3, 1.8, ry=0.4)
    character("lia", 2.9, 4.5, ry=-0.4)
    character("nino", 6.2, 2.3, ry=-0.7)
    add_point(-2.3, 2.3, 4.9, 0xFFD27A, power=55)
    add_point(-3.6, 2.2, 1.2, 0xFFD27A, power=45)
    add_point(0, 5.2, -5.2, 0xFFD27A, power=140, radius=0.6)
    add_point(4.7, 2.6, 0.4, 0xFFD27A, power=36)
    camera((1.4, 5.6, 17.2), (0, 3.1, -5.2), lens=27)


def scene_tavola():
    pal = PALETTES["tavola"]
    set_palette("tavola")
    ground_and_water("tavola")
    add_sun(pal, energy=3.1)
    island_props("tavola")
    place(K.build_lighthouse(), 0, 0, -5.2)
    character("vittoria", 4.2, 1.6, ry=-0.4, pose=0.2)
    character("ada", 1.5, -1.6, ry=-0.5)
    character("lia", 2.7, 4.5, ry=-0.5)
    add_point(4.7, 2.2, 0.6, 0xFFD27A, power=50)
    add_point(0, 5.0, -5.2, 0xFFD27A, power=70)
    camera((1.5, 5.2, 16.2), (1.4, 2.9, -2.4), lens=28)


def scene_ultimaGuardia():
    pal = PALETTES["ultimaGuardia"]
    set_palette("ultimaGuardia")
    ground_and_water("ultimaGuardia")
    add_sun(pal, energy=0.8)
    island_props("ultimaGuardia")
    place(K.build_lighthouse(), 0, 0, -5.2)
    character("vittoria", -0.9, 2.0, ry=0.3, pose=0.1)
    character("ada", -1.6, -1.3, ry=0.2)
    character("lia", 3.0, 4.8, ry=-0.4, pose=0.3)
    character("elia", 4.4, 7.6, ry=-0.2)
    character("nino", 6.2, 2.4, ry=-0.7)
    character("rina", -4.9, 3.2, ry=0.5)
    floating_lanterns(20)
    for x, z in ((-2.3, 4.9), (2.4, 2.0)):
        add_point(x, 2.4, z, 0xFFD27A, power=85)
    add_point(0, 5.2, -5.2, 0xFFD27A, power=300, radius=0.7)
    add_point(-4.6, 2.7, 1.3, 0xFFD27A, power=75)
    add_point(4.7, 2.7, 0.6, 0xFFD27A, power=85)
    add_point(4.6, 2.3, 12.4, 0xFFD27A, power=70)
    add_point(-5.6, 2.4, 3.4, 0xFFD27A, power=70)
    camera((0.9, 5.7, 17.4), (0, 3.0, -5.2), lens=27)


SCENES = {
    "bassaMarea": scene_bassaMarea,
    "paese": scene_paese,
    "temporale": scene_temporale,
    "tavola": scene_tavola,
    "ultimaGuardia": scene_ultimaGuardia,
}


def main():
    for name, build in SCENES.items():
        clear()
        setup_render()
        build()
        path = os.path.join(OUT, f"backdrop-{name}.webp")
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[carta-backdrop] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


if __name__ == "__main__":
    main()

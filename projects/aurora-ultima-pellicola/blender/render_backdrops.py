"""
Aurora — L'ultima pellicola — cinematic backdrops (Cycles, headless).

    blender -b --factory-startup --python blender/render_backdrops.py

Renders five 1280x720 stills of Vignale di Sotto and the Cinema Aurora with
the kit builders of build_kit.py, lit with the reel palettes of
src/data/story.ts:

    public/art/backdrop-cabina.webp      title / intro / reel I
    public/art/backdrop-paese.webp       reel II
    public/art/backdrop-biglietto.webp   reel III
    public/art/backdrop-brucia.webp      reel IV, storm
    public/art/backdrop-luce.webp        reel V / endings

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
    "cabina": dict(sky=0x5A3220, fog=0x2A160E, zenith=0x160B08, ground=0x4A2F20,
                   sun=0xFFB45E, ambient=0xFFD9B0, accent=0xFFC070, halo=0xFF9A4A,
                   energy=2.2, el=40, az=35, exposure=1.0),
    "paese": dict(sky=0x4A5F9A, fog=0xD98A5A, zenith=0x141C3A, ground=0x6B6D72,
                  sun=0xFFB47A, ambient=0x6A7DB0, accent=0xF2A65A, halo=0xFF9A5A,
                  energy=2.6, el=7, az=-35, exposure=1.0),
    "biglietto": dict(sky=0x2A2038, fog=0x1A1424, zenith=0x0C0A18, ground=0x3A2A2A,
                      sun=0xFFC57A, ambient=0x5A4A6A, accent=0xD94B4B, halo=0xFF9A4A,
                      energy=2.0, el=14, az=25, exposure=1.05),
    "brucia": dict(sky=0x263248, fog=0x141A28, zenith=0x0A0E1A, ground=0x33282A,
                   sun=0xFF7A4A, ambient=0x4A5674, accent=0xFF5A3C, halo=0xFF5A3C,
                   energy=1.7, el=20, az=110, exposure=0.95),
    "luce": dict(sky=0x141E3A, fog=0x0A1024, zenith=0x050814, ground=0x2A2433,
                 sun=0xFFD08A, ambient=0x3A4666, accent=0xFFC46A, halo=0xFFB45E,
                 energy=2.2, el=6, az=10, exposure=1.12),
}

CHAR_PALETTES = {
    "ada": dict(cloth=0xD8C7A3, cloth2=0x9A4A3C, pants=0x2E3A4A, skin=0xF0CFAE, hair=0x3A2A20),
    "ettore": dict(cloth=0x6A6558, cloth2=0x8A7F68, pants=0x2C2F36, skin=0xE8C6A6, hair=0x9A9790),
    "nino": dict(cloth=0x3F5F7F, cloth2=0x4D7194, pants=0x2A3542, skin=0xE6C2A0, hair=0x211915),
    "pia": dict(cloth=0x7A3545, cloth2=0xA85A68, pants=0x3A2A30, skin=0xE9C9AB, hair=0xCFCAC0),
    "mimo": dict(cloth=0x6A4F3A, cloth2=0x8A6A4C, pants=0x332C28, skin=0xE6C4A2, hair=0xD8D4CA),
}


def lin(hexv):
    return K.lin(hexv)


def make_mat(name, hexv, rough=0.85, metal=0.0, emission=None, estr=0.0, alpha=1.0):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = lin(hexv)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "DITHERED"
        except Exception:
            pass
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = lin(emission)
        bsdf.inputs["Emission Strength"].default_value = estr
    nt.links.new(bsdf.outputs[0], out.inputs[0])
    return m


def emat(name, hexv, strength=2.0, alpha=1.0):
    return make_mat(name, hexv, 0.4, 0.0, emission=hexv, estr=strength, alpha=alpha)


def beam_material(name, hexv, density=0.045, strength=1.1):
    """Fascio volumetrico finto: mix Trasparente/Emission, stabile in Cycles."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    transp = nt.nodes.new("ShaderNodeBsdfTransparent")
    em = nt.nodes.new("ShaderNodeEmission")
    em.inputs["Color"].default_value = lin(hexv)
    em.inputs["Strength"].default_value = strength
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = density
    nt.links.new(transp.outputs[0], mix.inputs[1])
    nt.links.new(em.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
    return m


def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            block.remove(item)


def setup_render(samples=20, res=(1280, 720)):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.09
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


def sun_dir(pal):
    el, az = math.radians(pal["el"]), math.radians(pal["az"])
    return (math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el))


def setup_world(pal, name):
    w = bpy.context.scene.world
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputWorld')
    bg = nt.nodes.new('ShaderNodeBackground')
    bg.inputs[0].default_value = lin(pal["sky"])
    bg.inputs[1].default_value = 1.0
    coord = nt.nodes.new('ShaderNodeTexCoord')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(coord.outputs["Generated"], sep.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange')
    mr.inputs[1].default_value = -1.0
    mr.inputs[2].default_value = 1.0
    nt.links.new(sep.outputs["Z"], mr.inputs[0])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    el = ramp.color_ramp.elements
    el[0].position = 0.46
    el[0].color = lin(pal["fog"])
    el[1].position = 0.86
    el[1].color = lin(pal["zenith"])
    mid = el.new(0.535)
    mid.color = lin(pal["sky"])
    nt.links.new(mr.outputs[0], ramp.inputs[0])
    sky_bg = nt.nodes.new('ShaderNodeBackground')
    sky_bg.inputs[1].default_value = 1.2 if name in ("cabina", "luce") else 1.05
    nt.links.new(ramp.outputs["Color"], sky_bg.inputs[0])
    dot = nt.nodes.new('ShaderNodeVectorMath')
    dot.operation = 'DOT_PRODUCT'
    dot.inputs[1].default_value = sun_dir(pal)
    nt.links.new(coord.outputs["Generated"], dot.inputs[0])
    clamp = nt.nodes.new('ShaderNodeMapRange')
    clamp.clamp = True
    clamp.inputs[1].default_value = 0.84
    clamp.inputs[2].default_value = 1.0
    clamp.inputs[4].default_value = 0.0
    clamp.inputs[5].default_value = 1.0
    nt.links.new(dot.outputs["Value"], clamp.inputs[0])
    pw = nt.nodes.new('ShaderNodeMath')
    pw.operation = 'POWER'
    pw.inputs[1].default_value = 3.0
    nt.links.new(clamp.outputs[0], pw.inputs[0])
    mul = _mix(nt, 'MULTIPLY')
    mul.inputs[6].default_value = lin(pal["halo"])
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


def block(name, mat, w, h, d, x=0.0, y=0.0, z=0.0, rx=0.0, ry=0.0, rz=0.0, bevel=0.0):
    """Box in game frame (x right, y up, z front), placed in the scene."""
    p = K.Prop(name)
    p.add(K.box(w, h, d), mat, x=x, y=y, z=z, rx=rx, ry=ry, rz=rz, bevel=bevel)
    return p.build()


def place(ob, x=0.0, y=0.0, z=0.0, ry=0.0, scale=1.0):
    ob.location = (x, -z, y)
    ob.rotation_euler = Euler((0, 0, ry), 'XYZ')
    if scale != 1.0:
        ob.scale = (scale, scale, scale)
    return ob


def add_sun(pal, energy=2.8):
    light = bpy.data.lights.new('sun', 'SUN')
    light.energy = energy
    light.color = Vector(((pal["sun"] >> 16 & 255) / 255, (pal["sun"] >> 8 & 255) / 255, (pal["sun"] & 255) / 255))
    light.angle = math.radians(6)
    ob = bpy.data.objects.new('sun', light)
    bpy.context.scene.collection.objects.link(ob)
    el = math.radians(90 - pal["el"])
    ob.rotation_euler = Euler((el * 0.55, 0, math.radians(pal["az"] + 140)), 'XYZ')
    return ob


def add_point(x, y, z, color, power=120.0, radius=0.4, name="pool"):
    light = bpy.data.lights.new(name, 'POINT')
    light.energy = power
    light.color = Vector(((color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255))
    light.shadow_soft_size = radius
    ob = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(ob)
    ob.location = (x, -z, y)
    return ob


def add_spot(x, y, z, tx, ty, tz, color, power=300.0, angle=40.0, blend=0.5):
    light = bpy.data.lights.new('spot', 'SPOT')
    light.energy = power
    light.color = Vector(((color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255))
    light.spot_size = math.radians(angle)
    light.spot_blend = blend
    light.shadow_soft_size = 0.3
    ob = bpy.data.objects.new('spot', light)
    bpy.context.scene.collection.objects.link(ob)
    pos = Vector((x, -z, y))
    look = Vector((tx, -tz, ty))
    ob.location = pos
    ob.rotation_euler = (look - pos).to_track_quat('-Z', 'Y').to_euler()
    return ob


def camera(game_pos, game_look, lens=32, fstop=6.3):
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
    cam.dof.aperture_fstop = fstop
    bpy.context.scene.camera = ob
    return ob


def palette_apply(ob, palette, cid):
    for slot in ob.material_slots:
        m = slot.material
        if not m:
            continue
        key = m.name.split('.')[0]
        if key in palette:
            dup = m.copy()
            dup.name = f"{key}_{cid}"
            bsdf = dup.node_tree.nodes.get("Principled BSDF")
            if bsdf:
                bsdf.inputs["Base Color"].default_value = lin(palette[key])
            for node in dup.node_tree.nodes:
                if node.type == 'MIX' and getattr(node, 'data_type', '') == 'RGBA':
                    node.inputs[6].default_value = lin(palette[key])
            slot.material = dup


def character(cid, x, z, ry=0.0, pose=0.0):
    palette = CHAR_PALETTES[cid]

    def world_offset(lx, ly, lz):
        wx = x + lx * math.cos(ry) + lz * math.sin(ry)
        wz = z - lx * math.sin(ry) + lz * math.cos(ry)
        return (wx, -wz, ly)

    parts = [("torso", 0, 0, 0), ("head", 0, 1.46, 0),
             ("arm", -0.3, 1.26, -pose), ("arm", 0.3, 1.26, pose),
             ("leg", -0.12, 0.78, 0), ("leg", 0.12, 0.78, 0)]
    for part, lx, ly, rx in parts:
        ob = getattr(K, f"_{part}_builder")(cid)()
        palette_apply(ob, palette, cid)
        ob.location = world_offset(lx, ly, 0)
        ob.rotation_euler = Euler((rx, 0, ry), 'XYZ')


def place_kit(builder_name, x=0.0, y=0.0, z=0.0, ry=0.0, scale=1.0, **kwargs):
    ob = getattr(K, builder_name)()
    return place(ob, x, y, z, ry, scale)


def place_letters(z=-6.38, y=5.1, skip=()):
    for i, ch in enumerate("AURORA"):
        if i in skip:
            continue
        ob = getattr(K, f"_letter_builder")(i, ch)()
        place(ob, 0.0, y, z, 0.0)


def set_mat_color(name, hexv):
    m = bpy.data.materials.get(name)
    if not m or not m.use_nodes:
        return
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = lin(hexv)


def floor_and_world(name, pal, size=90, rough=0.8):
    mat = make_mat(f"floor_{name}", pal["ground"], rough)
    block(f"floor_{name}", mat.name, size, 0.1, size, 0, -0.05, 0)


# ------------------------------------------------------------ scenes

def scene_cabina():
    pal = PALETTES["cabina"]
    setup_world(pal, "cabina")
    bpy.context.scene.view_settings.exposure = pal["exposure"]
    floor_and_world("cabina", pal, rough=0.62)
    warm = 0xFFC070
    # Pareti e travi.
    wall = make_mat("booth_wall", 0x6A4632, 0.95)
    wains = make_mat("booth_wains", 0x3C261B, 0.88)
    wood = make_mat("booth_wood", 0x4A2F22, 0.75)
    block("booth_back", wall.name, 17.4, 4.9, 0.5, 0, 2.45, -6.0)
    block("booth_left", wall.name, 0.5, 4.9, 13.0, -8.5, 2.45, 0.2)
    block("booth_right", wall.name, 0.5, 4.9, 13.0, 8.5, 2.45, 0.2)
    block("booth_dado", wains.name, 17.0, 1.25, 0.56, 0, 0.63, -5.94)
    for z in (-4.2, -1.4, 1.4, 4.2):
        block("booth_beam", wood.name, 17.0, 0.28, 0.32, 0, 4.82, z)
    block("booth_rug", make_mat("rug", 0x6E2622, 0.96).name, 4.6, 0.04, 3.4, -1.2, 0.02, 1.4)
    # Spioncino luminoso.
    glow = emat("porthole_glow", 0xFFD58A, strength=7.0)
    block("porthole", glow.name, 1.35, 1.05, 0.08, 0.2, 2.35, -5.7)
    frame = make_mat("porthole_frame", 0x2A1C16, 0.85)
    block("porthole_f_top", frame.name, 1.7, 0.16, 0.2, 0.2, 3.0, -5.68)
    block("porthole_f_bot", frame.name, 1.7, 0.16, 0.2, 0.2, 1.7, -5.68)
    block("porthole_f_l", frame.name, 0.16, 1.5, 0.2, -0.65, 2.35, -5.68)
    block("porthole_f_r", frame.name, 0.16, 1.5, 0.2, 1.05, 2.35, -5.68)
    # Proiettore, armadio, scrivania.
    place_kit("build_projector", -0.2, 0, -1.3, ry=math.pi, scale=1.08)
    place_kit("build_reel_cabinet", 6.7, 0, -1.4, ry=-math.pi / 2, scale=1.06)
    place_kit("build_desk_lamp", -5.0, 0, -2.8, ry=0.42, scale=1.05)
    place_kit("build_crate", 6.8, 0, 3.2, ry=-0.2, scale=1.05)
    place_kit("build_crate", 6.4, 0.64, 3.3, ry=0.35, scale=0.92)
    place_kit("build_film_reel", 5.6, 0, 4.0, scale=1.05)
    place_kit("build_film_reel", -3.9, 0.86, -2.5, scale=0.55)
    place_kit("build_film_reel", -3.25, 0.86, -2.65, scale=0.5)
    place_kit("build_booth_window", 0.2, 2.35, -5.62)
    place_kit("build_wall_clock", 4.0, 3.85, -5.72, ry=0.0, scale=0.75)
    # Locandine sulla parete.
    for x, y, w, h, col in ((3.6, 2.95, 1.1, 1.5, 0x7A2F36), (4.9, 3.0, 0.9, 1.3, 0xC9B48C), (2.5, 2.85, 0.8, 1.1, 0x2F4660)):
        block("poster", make_mat(f"poster_{col}", col, 0.9).name, w, h, 0.06, x, y, -5.7)
    # Personaggi.
    character("ada", -2.6, 2.0, ry=2.55, pose=0.12)
    character("ettore", 1.9, -0.6, ry=-2.35, pose=0.2)
    # Luce calda della lampada e controluce freddo dalla sala.
    add_point(0.4, 2.3, -0.6, warm, power=320, radius=0.6, name="lamp_booth")
    add_point(-4.4, 1.5, -2.3, 0xFFC57A, power=70, radius=0.25, name="desk_lamp")
    add_point(0.2, 2.4, -5.2, 0xFFD58A, power=90, radius=0.5, name="porthole_glow_l")
    add_point(3.0, 3.2, 5.0, 0x5A7AB0, power=180, radius=1.5, name="cool_fill")
    add_sun(dict(pal, sun=0xFFB45E, el=55, az=20), energy=1.3)
    camera((2.2, 3.9, 9.8), (-0.2, 1.9, -1.8), lens=33, fstop=5.0)


def scene_paese():
    pal = PALETTES["paese"]
    setup_world(pal, "paese")
    bpy.context.scene.view_settings.exposure = pal["exposure"]
    floor_and_world("paese", pal, rough=0.55)
    place_kit("build_cinema_facade", 0, 0, -8.0)
    place_kit("build_marquee_sign", 0, 5.95, -6.32)
    place_letters(z=-6.21, y=5.95)
    place_kit("build_ticket_booth", -4.6, 0, -5.0, ry=0.08)
    place_kit("build_poster_board", 5.2, 0, -5.3, ry=-0.12)
    place_kit("build_fountain", 4.8, 0, 0.8)
    place_kit("build_bicycle", -6.2, 0, 1.6, ry=0.5)
    place_kit("build_bench", 7.4, 0, 2.4, ry=-2.2)
    place_kit("build_bench", -8.6, 0, -3.4, ry=1.1)
    place_kit("build_plane_tree", -10.2, 0, -1.4, ry=0.2, scale=0.98)
    place_kit("build_plane_tree", 10.3, 0, 0.2, ry=-0.4, scale=0.9)
    for x, z, ry in ((-8.8, 3.4, 0.5), (8.9, -2.8, -0.5), (-2.2, 7.0, 0.4), (6.6, 7.2, -0.4)):
        place_kit("build_street_lamp", x, 0, z, ry=ry)
        add_point(x + (0.3 if x < 0 else -0.3), 4.0, z, pal["accent"], power=95, radius=0.5, name="street")
    place_kit("build_distant_houses", 0, 0, -14.8, scale=1.12)
    place_kit("build_church_tower", 11.4, 0, -13.8, scale=0.85)
    place_kit("build_distant_houses", -13.6, 0, 0.8, ry=math.pi / 2, scale=0.94)
    place_kit("build_distant_houses", 13.8, 0, 3.2, ry=-math.pi / 2, scale=0.94)
    # Personaggi in piazza.
    character("ada", -0.6, 3.2, ry=2.85, pose=0.1)
    character("nino", 1.4, 1.9, ry=-2.4, pose=0.15)
    # Luci: tramonto basso, neon e lampioni.
    add_sun(pal, energy=3.2)
    add_point(0, 4.6, -5.4, pal["accent"], power=220, radius=0.8, name="marquee")
    add_point(-4.6, 2.2, -4.0, 0xFFC878, power=70, radius=0.4, name="booth")
    add_point(4.8, 2.6, 0.8, 0x9FC0E8, power=50, radius=0.8, name="fountain")
    # Lucine della festa.
    bulb = emat("festa_bulb", 0xFFD9A0, strength=10.0)
    for i in range(12):
        t = i / 11.0
        x = -8.8 + t * 17.5
        z = 3.4 + math.sin(t * math.pi) * 1.3 - t * 6.0
        y = 4.15 - math.sin(t * math.pi) * 0.45
        block("festa", bulb.name, 0.11, 0.11, 0.11, x, y, z)
    camera((1.5, 4.4, 14.8), (0.0, 2.9, -5.5), lens=29, fstop=7.1)


def hall_set(pal):
    warm_wall = make_mat("hall_wall", 0x4A2A34, 0.95)
    dark_wall = make_mat("hall_dark", 0x2C1A22, 0.95)
    trim = make_mat("hall_trim", 0x26151A, 0.85)
    gold = make_mat("hall_gold", 0xC9964A, 0.45, metal=0.45)
    block("hall_floor", make_mat("hall_floor", pal["ground"], 0.7).name, 60, 0.1, 50, 0, -0.05, 0)
    block("hall_runner", make_mat("runner", 0x6E2026, 0.95).name, 2.7, 0.04, 10.6, 0, 0.02, 2.2)
    block("hall_stage", make_mat("stage", 0x3A2228, 0.9).name, 16.4, 0.18, 3.0, 0, 0.09, -6.2)
    block("hall_back", dark_wall.name, 20.8, 8.6, 0.5, 0, 4.3, -8.35)
    block("hall_left", warm_wall.name, 0.5, 8.6, 16.8, -10.2, 4.3, -0.2)
    block("hall_right", warm_wall.name, 0.5, 8.6, 11.8, 10.2, 4.3, -2.3)
    block("hall_right2", warm_wall.name, 0.5, 8.6, 1.4, 10.2, 4.3, 7.2)
    block("hall_right_top", warm_wall.name, 0.5, 5.2, 3.2, 10.2, 6.0, 5.0)
    for x in (-8.6, -4.4, 4.4, 8.6):
        block("hall_pilaster", trim.name, 0.36, 8.3, 0.18, x, 4.15, -8.06)
    block("hall_cornice", gold.name, 19.6, 0.2, 0.22, 0, 7.4, -8.02)
    for z in (-5.4, -1.6, 2.2, 6.0):
        block("hall_beam", trim.name, 20.2, 0.26, 0.3, 0, 8.35, z)
    place_kit("build_screen_frame", 0, 0, -7.42)
    for z in (-2.3, -1.0, 0.3, 1.6, 2.9):
        for x in (-5.5, -3.1, 3.1, 5.5):
            place_kit("build_seat_row", x, 0, z)
    place_kit("build_piano", -5.0, 0, -5.9)
    # Locandine sulla parete sinistra.
    for i, col in enumerate((0x7A2F36, 0xD8C7A3, 0x2F4660, 0xA85A34)):
        z = 0.0 + i * 0.8
        block("hall_poster", make_mat(f"hall_p_{col}", col, 0.9).name, 0.06, 1.34, 0.52, -9.9, 2.8, z)
    # Lampade appese.
    for x, z in ((0, -1.2), (0, 4.2), (-6.2, -0.4), (6.2, 2.2)):
        block("hall_pendant", gold.name, 0.72, 0.26, 0.72, x, 7.15, z)
    return warm_wall, trim, gold


def scene_biglietto():
    pal = PALETTES["biglietto"]
    setup_world(pal, "biglietto")
    bpy.context.scene.view_settings.exposure = pal["exposure"]
    hall_set(pal)
    character("pia", 1.65, 0.5, ry=-1.4)
    character("mimo", -5.0, -4.85, ry=math.pi)
    character("ada", 0.3, 4.6, ry=math.pi, pose=0.1)
    # Luce calda della sala, candele del piano, lampada di servizio.
    add_point(0, 6.2, -1.0, 0xFFC57A, power=380, radius=1.2, name="house_a")
    add_point(0, 6.0, 4.0, 0xFFC57A, power=240, radius=1.2, name="house_b")
    add_point(-5.0, 1.95, -5.3, 0xFFCF86, power=95, radius=0.3, name="candle")
    add_spot(-1.5, 5.8, -3.5, 0.6, 1.2, -1.5, 0xFFD9A0, power=420, angle=46, blend=0.6)
    add_point(8.5, 3.2, 8.0, 0x5A6AA8, power=130, radius=1.5, name="cool_fill")
    add_sun(dict(pal, sun=0xFFC57A, el=55, az=25), energy=0.9)
    # Schermo lievemente acceso.
    m = bpy.data.materials.get("screen_glow")
    if m:
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Emission Strength"].default_value = 1.2
    camera((0.8, 4.5, 11.8), (0, 2.7, -3.2), lens=29, fstop=6.3)


def scene_brucia():
    pal = PALETTES["brucia"]
    setup_world(pal, "brucia")
    bpy.context.scene.view_settings.exposure = pal["exposure"]
    hall_set(pal)
    character("ettore", -0.6, -4.9, ry=0.1)
    character("nino", 3.0, -4.0, ry=-0.6)
    character("ada", 0.8, -2.4, ry=0.9, pose=0.15)
    # Lampada incandescente su un carrello.
    ember = emat("ember", 0xFF6A3A, strength=14.0)
    block("lamp_cart", make_mat("cart", 0x2A2428, 0.6, metal=0.3).name, 1.2, 0.5, 0.9, 2.6, 0.3, -4.3)
    block("lamp_body", make_mat("lamp_body", 0x2A2428, 0.6, metal=0.3).name, 0.9, 0.8, 0.7, 2.6, 0.95, -4.3)
    block("lamp_core", ember.name, 0.6, 0.5, 0.1, 2.6, 0.95, -3.92)
    # Finestra laterale blu temporale.
    storm = emat("storm_window", 0x2A4A7A, strength=1.4)
    block("storm_pane", storm.name, 0.08, 4.4, 2.8, 10.2, 2.3, 5.0)
    add_point(2.4, 1.6, -3.4, 0xFF5A3C, power=420, radius=0.6, name="crisis")
    add_point(9.4, 3.2, 5.0, 0x7A9EE0, power=160, radius=1.0, name="storm")
    add_point(0, 6.0, -1.0, 0x8FA8D0, power=70, radius=1.5, name="cold_house")
    add_point(-5.0, 1.8, -5.2, 0xFF8A4A, power=60, radius=0.3, name="candle")
    add_sun(dict(pal, sun=0x8FA8D0, el=50, az=90), energy=0.7)
    m = bpy.data.materials.get("screen_glow")
    if m:
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Emission Color"].default_value = lin(0xFF8A5A)
            bsdf.inputs["Emission Strength"].default_value = 2.2
    camera((1.6, 3.6, 10.6), (-0.2, 2.4, -3.4), lens=30, fstop=5.6)


def scene_luce():
    pal = PALETTES["luce"]
    setup_world(pal, "luce")
    bpy.context.scene.view_settings.exposure = pal["exposure"]
    hall_set(pal)
    character("pia", 1.65, 0.5, ry=-1.4)
    character("mimo", -5.0, -4.85, ry=math.pi)
    character("ettore", -1.05, 2.7, ry=math.pi)
    character("nino", 1.05, 3.2, ry=math.pi)
    character("ada", 0.0, -2.6, ry=math.pi, pose=0.1)
    # Schermo acceso ma non bruciato.
    m = bpy.data.materials.get("screen_glow")
    if m:
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Emission Color"].default_value = lin(0xFFD49A)
            bsdf.inputs["Emission Strength"].default_value = 3.6
    # Fascio dal proiettore in fondo alla sala (leggero, trasparente).
    origin = Vector((0, -8.7, 6.0))
    target = Vector((0, 7.0, 3.8))
    try:
        bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.1, radius2=3.65, depth=16.5)
        beam = bpy.context.active_object
        beam.name = "beam"
        mid = (origin + target) * 0.5
        beam.location = mid
        beam.rotation_euler = (target - origin).to_track_quat('Z', 'Y').to_euler()
        beam.data.materials.append(beam_material("beam_mat", 0xFFD08A, density=0.05, strength=0.85))
    except Exception as exc:
        print("beam skipped:", exc)
    dust = emat("dust_mote", 0xFFE2A8, strength=4.0)
    import random
    rnd = random.Random(11)
    for _ in range(42):
        t = rnd.random()
        x = (rnd.random() - 0.5) * (0.4 + t * 5.8)
        z = 8.6 - t * 14.9
        y = 5.8 - t * 2.0 + (rnd.random() - 0.5) * (0.3 + t * 2.0)
        s = 0.014 + rnd.random() * 0.014
        block("mote", dust.name, s, s, s, x, y, z)
    add_point(0, 5.6, 8.2, 0xFFCF86, power=620, radius=0.8, name="projector")
    add_spot(0, 5.8, 8.4, 0, 3.6, -7.0, 0xFFD08A, power=1500, angle=32, blend=0.5)
    add_point(0, 3.4, -5.4, 0xFFDC9A, power=180, radius=1.0, name="screen_wash")
    add_point(-5.0, 1.9, -5.3, 0xFFCF86, power=75, radius=0.3, name="candle")
    add_point(-8.5, 3.0, 7.5, 0x4A62B0, power=190, radius=1.5, name="cool_fill")
    add_sun(dict(pal, sun=0x8FA8E0, el=50, az=20), energy=0.6)
    camera((3.4, 4.6, 11.6), (-0.2, 2.8, -4.0), lens=29, fstop=6.3)


SCENES = {
    "cabina": scene_cabina,
    "paese": scene_paese,
    "biglietto": scene_biglietto,
    "brucia": scene_brucia,
    "luce": scene_luce,
}


def main():
    only = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else []
    for name, build in SCENES.items():
        if only and name not in only:
            continue
        clear()
        setup_render()
        build()
        path = os.path.join(OUT, f"backdrop-{name}.webp")
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[aurora-backdrop] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


if __name__ == "__main__":
    main()

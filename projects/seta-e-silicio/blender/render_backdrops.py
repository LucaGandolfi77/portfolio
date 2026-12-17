"""
Seta e Silicio — cinematic backdrops (Cycles, headless).

    blender -b --factory-startup --python blender/render_backdrops.py

Renders three 1600x900 stills of Suzhou with the kit builders of
build_kit.py, lit with the chapter palettes of src/data/story.ts:

    public/art/backdrop-alba.webp      title / intro
    public/art/backdrop-pioggia.webp   chapter card, rain
    public/art/backdrop-lanterne.webp  ending

Deterministic; no textures, no external assets.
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
    "alba": dict(sky=0xF7C98E, fog=0xF1C19A, ground=0xC8B18A, water=0x6FA6A4,
                 sun=0xFFD9A0, ambient=0xFFE3C2, accent=0xD98B5A),
    "piazza": dict(sky=0xA8D8E0, fog=0xBFE0DF, ground=0xD6CDB4, water=0x4F9FA8,
                   sun=0xFFF0C0, ambient=0xE6F2EB, accent=0xC65D3B),
    "giardino": dict(sky=0xD7E8D8, fog=0xC9DFD2, ground=0xA9B79A, water=0x5F9B86,
                     sun=0xFFF4D6, ambient=0xDCEFE4, accent=0xD9A441),
    "pioggia": dict(sky=0x647C8A, fog=0x536A76, ground=0x6E6D63, water=0x3D6877,
                    sun=0xA8C4D4, ambient=0x7F99A6, accent=0xC65D3B),
    "lanterne": dict(sky=0x1B2E3A, fog=0x243846, ground=0x2B3736, water=0x1E4955,
                     sun=0xF6C35C, ambient=0x3B5A66, accent=0xF2B45E),
}


def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for block in (bpy.data.lights, bpy.data.cameras):
        for item in list(block):
            block.remove(item)


def setup_render():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 64
    sc.cycles.use_denoising = True
    try:
        sc.cycles.denoiser = 'OPENIMAGEDENOISE'
    except Exception:
        pass
    sc.render.resolution_x = 1600
    sc.render.resolution_y = 900
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.quality = 88
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True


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
    # world: riempimento piatto per l'illuminazione + cielo Nishita visibile
    # solo alla camera (il fondale guadagna atmosfera senza cambiare l'esposizione).
    w = bpy.context.scene.world
    nt = w.node_tree
    out = nt.nodes.get('World Output')
    bg = nt.nodes.get('Background')
    if bg:
        bg.inputs[0].default_value = K.lin(pal["sky"])
        bg.inputs[1].default_value = 0.9 if name == "lanterne" else 1.4
    if bg and out and not w.get('sky_visible'):
        sky = nt.nodes.new('ShaderNodeTexSky')
        try:
            sky.sky_type = 'NISHITA'
        except Exception:
            pass
        sky_bg = nt.nodes.new('ShaderNodeBackground')
        sky_bg.inputs[1].default_value = 0.45
        lp = nt.nodes.new('ShaderNodeLightPath')
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(sky.outputs['Color'], sky_bg.inputs[0])
        nt.links.new(lp.outputs['Is Camera Ray'], mix.inputs['Fac'])
        nt.links.new(bg.outputs['Background'], mix.inputs[1])
        nt.links.new(sky_bg.outputs['Background'], mix.inputs[2])
        nt.links.new(mix.outputs[0], out.inputs['Surface'])
        w['sky_visible'] = True
    for node in nt.nodes:
        if node.bl_idname == 'ShaderNodeTexSky':
            node.sun_elevation = math.radians({"alba": 10, "piazza": 45, "giardino": 38, "pioggia": 26, "lanterne": 5}[name])
            node.sun_rotation = math.radians({"alba": 63, "piazza": 220, "giardino": -110, "pioggia": 150, "lanterne": -35}[name])
            node.altitude = 120.0
            for attr, value in (("dust_density", 2.6 if name in ("alba", "lanterne") else 1.5),
                                ("aerosol_density", 2.6 if name in ("alba", "lanterne") else 1.5)):
                try:
                    setattr(node, attr, value)
                except Exception:
                    pass


def place(ob, x=0.0, y=0.0, z=0.0, ry=0.0):
    """Place a kit object: game frame (x, y up, z front) -> Blender."""
    ob.location = (x, -z, y)
    ob.rotation_euler = Euler((0, 0, ry), 'XYZ')
    return ob


def ground_and_water(pal):
    bpy.ops.mesh.primitive_plane_add(size=220)
    g = bpy.context.active_object
    gm = bpy.data.materials.new('ground_render')
    gm.use_nodes = True
    gm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = K.lin(pal["ground"])
    gm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.95
    g.data.materials.append(gm)
    bpy.ops.mesh.primitive_plane_add(size=1)
    w = bpy.context.active_object
    w.scale = (30, 3.4, 1)
    w.location = (0, 9, 0.04)  # canal: game z -12.4..-5.6
    wm = bpy.data.materials.new('water_render')
    wm.use_nodes = True
    b = wm.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = K.lin(pal["water"])
    b.inputs["Roughness"].default_value = 0.18
    b.inputs["Metallic"].default_value = 0.1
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
    cam.dof.aperture_fstop = 4.0
    bpy.context.scene.camera = ob
    return ob


CHAR_PALETTES = {
    "mei": dict(cloth=0x2F6F6B, cloth2=0x397F78, pants=0x273B4A, skin=0xE8C6A6, hair=0x191C20),
    "nainai": dict(cloth=0x355B72, cloth2=0x2F4F63, pants=0x26323B, skin=0xE8C6A6, hair=0xD8D5CC),
    "hao7": dict(cloth=0xD7E2E6, cloth2=0xB9C8CE, pants=0xAEBFC4, skin=0xE8C6A6, hair=0xB9C8CE),
    "chen": dict(cloth=0x6F6554, cloth2=0x7D735F, pants=0x3C3933, skin=0xE8C6A6, hair=0xD8D4C7),
    "feng": dict(cloth=0xD9B53D, cloth2=0xE3C04F, pants=0x2D3942, skin=0xE8C6A6, hair=0x191C20),
    "shen": dict(cloth=0xE6ECE7, cloth2=0xE8F0EB, pants=0x3C4F55, skin=0xE8C6A6, hair=0x191C20),
    "zhou": dict(cloth=0x39465A, cloth2=0x43546A, pants=0x252C35, skin=0xE8C6A6, hair=0x2B2F36),
}


def character(cid, x, z, ry=0.0, pose=0.0):
    """Assemble the segmented kit parts at the rig pivots (characters.ts).

    Local rig offsets: head (0,1.46,0), arms (±0.3,1.26,0),
    legs (±0.12,0.78,0). `ry` is the game-frame yaw, `pose` the arm swing.
    """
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
                dup.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = K.lin(palette[key])
                slot.material = dup

    parts = [("torso", 0, 0, 0), ("head", 0, 1.46, 0),
             ("arm", -0.3, 1.26, -pose), ("arm", 0.3, 1.26, pose),
             ("leg", -0.12, 0.78, 0), ("leg", 0.12, 0.78, 0)]
    for part, lx, ly, rx in parts:
        ob = getattr(K, f"_char_{part}")(cid)()
        ob.location = world_offset(lx, ly, 0)
        ob.rotation_euler = Euler((rx, 0, ry), 'XYZ')
        palette_apply(ob)
    if cid == "chen":
        exo = K.build_chen_exo()
        exo.location = world_offset(0.3, 1.06, 0)
        exo.rotation_euler = Euler((0, 0, ry), 'XYZ')


def floating_lanterns(pal, count=26):
    import random
    rnd = random.Random(5)
    for i in range(count):
        x = rnd.uniform(-18, 18)
        z = rnd.uniform(-11.2, -6.8)
        p = K.Prop(f'float-{i}')
        p.add(K.box(0.34, 0.04, 0.34), "wood")
        p.add(K.ico(0.16, 1), "accent_glow", y=0.14, sy=0.8)
        ob = p.build()
        place(ob, x, 0.1, z)
        if i % 4 == 0:
            add_point(x, 0.5, z, pal["accent"], power=18, radius=0.5)


# ------------------------------------------------------------ scenes

def scene_alba():
    pal = PALETTES["alba"]
    set_palette("alba")
    ground_and_water(pal)
    add_sun(pal, energy=3.8)
    place(K.build_embankment(), 0, 0, 0)
    place(K.build_stone_path(), 0, 0, 0)
    place(K.build_bridge(), 0, 0, 0)
    place(K.build_skyline(), 0, 0, 0)
    for i, x in enumerate((-21, -12.6, -4.2, 4.2, 12.6, 21)):
        place(K.build_house(), x, 0, -15.5 - (i % 2) * 0.8, ry=0.03 * (i - 2.5))
    for x, z, s in ((-12, -3.2, 1.1), (8.5, -3.4, 1.0), (13.5, 6.2, 0.86)):
        ob = K.build_willow()
        place(ob, x, 0, z)
        ob.scale = (s, s, s)
    place(K.build_tea_house(), 6.5, 0, 6.4, ry=-0.3)
    place(K.build_lantern_post(), -7.4, 0, 1.5)
    place(K.build_lantern_post(), 7.4, 0, 1.5)
    for x, z in ((-7, 7), (7, 7), (-7.2, -2), (7.2, -2)):
        place(K.build_bush(), x, 0, z)
    place(K.build_grass_tufts(), 0, 0, 0)
    place(K.build_lily_pads(), 0, 0, 0)
    character("mei", -1.2, 4.2, ry=0.15, pose=0.25)
    character("nainai", 5.2, 5.0, ry=-0.9)
    character("hao7", 4.0, 3.6, ry=-0.4)
    for x, y, z in ((-18, 3.4, -12.4), (-10, 3.2, -12.4), (10, 3.2, -12.4), (18, 3.4, -12.4)):
        place(K.build_lantern(), x, y, z)
    add_point(6.5, 2.5, 6.4, pal["accent"], power=40)
    camera((0.6, 2.6, 10.5), (0, 1.5, -10), lens=40)


def scene_pioggia():
    pal = PALETTES["pioggia"]
    set_palette("pioggia")
    ground_and_water(pal)
    add_sun(pal, energy=1.6)
    place(K.build_embankment(), 0, 0, 0)
    place(K.build_stone_path(), 0, 0, 0)
    place(K.build_bridge(), 0, 0, 0)
    place(K.build_skyline(), 0, 0, 0)
    for i, x in enumerate((-21, -12.6, -4.2, 4.2, 12.6, 21)):
        place(K.build_house(), x, 0, -15.5 - (i % 2) * 0.8, ry=0.03 * (i - 2.5))
    ob = K.build_willow()
    place(ob, -9, 0, -2.0)
    place(K.build_calligraphy_table(), -5, 0, 4)
    place(K.build_clinic(), -1, 0, 8)
    place(K.build_delivery_bike(), 5, 0, 3.2, ry=-0.5)
    place(K.build_lantern_post(), -7.4, 0, 1.5)
    place(K.build_lantern_post(), 7.4, 0, 1.5)
    place(K.build_grass_tufts(), 0, 0, 0)
    character("chen", -3.5, 5.2, ry=0.6)
    character("feng", 4.2, 4.6, ry=-0.5)
    add_point(-1, 2.4, 8, 0x73B7A8, power=50)
    camera((2.4, 2.4, 9.2), (-1, 1.6, -6), lens=36)


def scene_lanterne():
    pal = PALETTES["lanterne"]
    set_palette("lanterne")
    ground_and_water(pal)
    add_sun(pal, energy=0.7)
    place(K.build_embankment(), 0, 0, 0)
    place(K.build_stone_path(), 0, 0, 0)
    place(K.build_bridge(), 0, 0, 0)
    place(K.build_skyline(), 0, 0, 0)
    for i, x in enumerate((-21, -12.6, -4.2, 4.2, 12.6, 21)):
        place(K.build_house(), x, 0, -15.5 - (i % 2) * 0.8, ry=0.03 * (i - 2.5))
    place(K.build_tea_house(), 6.5, 0, 6.4, ry=-0.3)
    ob = K.build_willow()
    place(ob, -9, 0, 2.2)
    place(K.build_lantern_post(), -7.4, 0, 1.5)
    place(K.build_lantern_post(), 7.4, 0, 1.5)
    place(K.build_lily_pads(), 0, 0, 0)
    character("mei", -1.0, 4.6, ry=0.2, pose=0.2)
    character("nainai", 2.2, 3.4, ry=-0.7)
    character("hao7", 3.6, 2.4, ry=-0.5)
    for x, y, z in ((-18, 3.4, -12.4), (-10, 3.2, -12.4), (10, 3.2, -12.4), (18, 3.4, -12.4), (-7, 4.6, 9.5), (7, 4.6, 9.5)):
        place(K.build_lantern(), x, y, z)
    floating_lanterns(pal)
    for x, z in ((-7, 7), (7, 7)):
        place(K.build_bush(), x, 0, z)
    add_point(-7.4, 2.2, 1.5, pal["accent"], power=50)
    add_point(7.4, 2.2, 1.5, pal["accent"], power=50)
    add_point(6.5, 2.5, 6.4, pal["accent"], power=60)
    camera((0.4, 2.5, 10.2), (0, 1.4, -9), lens=40)


def scene_piazza():
    pal = PALETTES["piazza"]
    set_palette("piazza")
    ground_and_water(pal)
    add_sun(pal, energy=3.6)
    place(K.build_embankment(), 0, 0, 0)
    place(K.build_stone_path(), 0, 0, 0)
    place(K.build_bridge(), 0, 0, 0)
    place(K.build_skyline(), 0, 0, 0)
    for i, x in enumerate((-21, -12.6, -4.2, 4.2, 12.6, 21)):
        place(K.build_house(), x, 0, -15.5 - (i % 2) * 0.8, ry=0.03 * (i - 2.5))
    place(K.build_tea_house(), 7.6, 0, 6.6, ry=-0.3)
    place(K.build_calligraphy_table(), -5, 0, 4, ry=0.2)
    place(K.build_clinic(), -1, 0, 8)
    place(K.build_delivery_bike(), 5, 0, 3.2, ry=-0.5)
    place(K.build_lantern_post(), -7.4, 0, 1.5)
    place(K.build_lantern_post(), 7.4, 0, 1.5)
    place(K.build_grass_tufts(), 0, 0, 0)
    place(K.build_stone_lantern(), -2.7, 0, 4.6)
    place(K.build_stone_lantern(), 2.7, 0, 4.6)
    character("feng", 3.4, 2.0, ry=-0.5)
    character("zhou", -4.2, 6.4, ry=0.4)
    add_point(-1, 2.4, 8, 0x73B7A8, power=45)
    camera((1.6, 2.5, 10.4), (0, 1.5, -6), lens=38)


def scene_giardino():
    pal = PALETTES["giardino"]
    set_palette("giardino")
    ground_and_water(pal)
    add_sun(pal, energy=3.2)
    place(K.build_embankment(), 0, 0, 0)
    place(K.build_stone_path(), 0, 0, 0)
    place(K.build_bridge(), 0, 0, 0)
    place(K.build_skyline(), 0, 0, 0)
    for i, x in enumerate((-21, -12.6, -4.2, 4.2, 12.6, 21)):
        place(K.build_house(), x, 0, -15.5 - (i % 2) * 0.8, ry=0.03 * (i - 2.5))
    place(K.build_lab_pavilion(), 0, 0, 7)
    place(K.build_loom(), 4.3, 0, 7.5)
    place(K.build_garden_wall(), -11.6, 0, 6, ry=math.pi / 2)
    place(K.build_willow(), -9, 0, -1.5)
    place(K.build_lotus(), 2.5, 0, -6.3)
    place(K.build_bamboo(), 11, 0, 4)
    place(K.build_grass_tufts(), 0, 0, 0)
    place(K.build_lily_pads(), 0, 0, 0)
    character("mei", -1.6, 4.0, ry=0.2, pose=0.2)
    character("nainai", 3.0, 4.6, ry=-0.8)
    camera((-0.6, 2.5, 10.2), (0, 1.4, -5), lens=38)


SCENES = {
    "alba": scene_alba,
    "piazza": scene_piazza,
    "giardino": scene_giardino,
    "pioggia": scene_pioggia,
    "lanterne": scene_lanterne,
}


def main():
    for name, build in SCENES.items():
        clear()
        setup_render()
        build()
        path = os.path.join(OUT, f"backdrop-{name}.webp")
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[seta-backdrop] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


main()

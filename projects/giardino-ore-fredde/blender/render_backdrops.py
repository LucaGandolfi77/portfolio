"""
Il Giardino delle Ore Fredde — fondali cinematografici (Cycles, headless).

    blender -b --factory-startup --python blender/render_backdrops.py

Cinque still 1280x720 del Colle delle Ore Fredde con i builder di
build_kit.py:
    public/art/backdrop-ultimaEstate.webp
    public/art/backdrop-vendemmiaApi.webp
    public/art/backdrop-oraFredda.webp
    public/art/backdrop-primaGelata.webp
    public/art/backdrop-disgelo.webp
Deterministico; texture PBR procedurali di build_kit.py.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "public", "art")
os.makedirs(OUT, exist_ok=True)

PALETTES = {
    "ultimaEstate": dict(sky=0xF2D2A2, fog=0xE6C79C, ground=0x89985F, water=0xD6C8B0,
                         sun=0xFFE4AD, ambient=0xF3E2C8, accent=0xC96F4A,
                         zenith=0x7C9EC0, halo=0xFFB56B, el=14, az=28),
    "vendemmiaApi": dict(sky=0xE8BD84, fog=0xD8B184, ground=0x81864F, water=0xCDBEA6,
                         sun=0xFFD08A, ambient=0xEFD6B6, accent=0xB8663A,
                         zenith=0x6E86A8, halo=0xFF9E52, el=16, az=-22),
    "oraFredda": dict(sky=0x7F96B4, fog=0x93A6BC, ground=0x566852, water=0xB6C3D2,
                      sun=0xCFE0F2, ambient=0x9FB2C8, accent=0x6D8AA3,
                      zenith=0x2E4260, halo=0xE8B37A, el=6, az=-12),
    "primaGelata": dict(sky=0x172433, fog=0x243445, ground=0x8C9AA0, water=0x8FA2B4,
                        sun=0xD7E6FF, ambient=0x4D6278, accent=0xF2B45E,
                        zenith=0x070F1A, halo=0xF2B45E, el=8, az=18),
    "disgelo": dict(sky=0xD6E6E8, fog=0xDCE9E4, ground=0x91A771, water=0xE2E9E2,
                    sun=0xFFF3D6, ambient=0xE8F0E4, accent=0xD98A6A,
                    zenith=0x7CA8C4, halo=0xFFD2B8, el=24, az=34),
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
    sc.cycles.use_denoising = False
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
    bg.inputs[1].default_value = 0.8 if name == "primaGelata" else 1.25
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
    sky_bg.inputs[1].default_value = 1.45 if name == "primaGelata" else 1.05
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
        "stone": 0xF0E6D2, "stone_dark": pal["ground"], "wall": 0xEFE6D2,
        "roof": pal["accent"], "accent": pal["accent"], "accent_glow": pal["accent"],
        "foliage": 0x6F8F62, "foliage_dark": 0x526E4A,
        "lamp_glow": pal["sun"], "gold_glow": pal["sun"], "window_glow": pal["sun"],
        "glass": 0xBFE6E0, "glass_lab": 0xBFE6E0, "paint_blue": 0x3E6B7A,
        "canvas_blue": 0x5C8FA3, "trunk": 0x4A3828
    }
    for mat_name, hexv in mapping.items():
        m = M.get(mat_name)
        if not m or not m.use_nodes:
            continue
        set_mat_color(m, hexv)
    setup_world(pal, name)


def place(ob, x=0.0, y=0.0, z=0.0, ry=0.0, s=1.0):
    ob.location = (x, -z, y)
    ob.rotation_euler = Euler((0, 0, ry), 'XYZ')
    ob.scale = (s, s, s)
    return ob


def ground_and_fog(name):
    pal = PALETTES[name]
    # mare di nebbia in valle
    bpy.ops.mesh.primitive_plane_add(size=240, location=(0, 0, -3.35))
    fog = bpy.context.active_object
    fm = bpy.data.materials.new('fog_sea')
    fm.use_nodes = True
    fb = fm.node_tree.nodes["Principled BSDF"]
    fb.inputs["Base Color"].default_value = K.lin(pal["water"])
    fb.inputs["Roughness"].default_value = 0.95
    if "Emission Color" in fb.inputs:
        fb.inputs["Emission Color"].default_value = K.lin(pal["water"])
        fb.inputs["Emission Strength"].default_value = 0.45
    fog.data.materials.append(fm)
    # collina: cilindro con fianchi di terra/roccia e prato in cima
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=8.9, depth=3.6, location=(0, 0, -1.8))
    hill = bpy.context.active_object
    hill.scale = (1.0, 7.8 / 8.9, 1.0)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    hm = bpy.data.materials.new('hill_cliff')
    hm.use_nodes = True
    hb = hm.node_tree.nodes["Principled BSDF"]
    hb.inputs["Base Color"].default_value = K.lin(0x5C564A if name != "primaGelata" else 0x596672)
    hb.inputs["Roughness"].default_value = 0.95
    hill.data.materials.append(hm)
    # prato (leggero rigonfiamento ellittico sopra la collina)
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=(0, 0, 0.035))
    grass = bpy.context.active_object
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.subdivide(number_cuts=6)
    bpy.ops.object.mode_set(mode='OBJECT')
    for v in grass.data.vertices:
        r = math.hypot(v.co.x, v.co.y)
        v.co.x *= 17.2
        v.co.y *= 15.1
        v.co.z = -0.05 * (math.hypot(v.co.x / 8.6, v.co.y / 7.55) ** 2)
    gm = bpy.data.materials.new('ground_render')
    gm.use_nodes = True
    nt = gm.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = 0.92
    detail = getattr(K, 'TEX_DETAIL', {}).get('ground')
    normal = getattr(K, 'TEX_NORMAL', {}).get('ground')
    if detail and normal:
        tex_c = _mapped_image(nt, detail, 0.37)
        mix = _mix(nt, 'MULTIPLY')
        mix.inputs[6].default_value = K.lin(pal["ground"] if name != "primaGelata" else 0xD7E0E8)
        nt.links.new(tex_c.outputs['Color'], mix.inputs[7])
        nt.links.new(mix.outputs[2], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = K.lin(pal["ground"])
    grass.data.materials.append(gm)
    # colline lontane nella nebbia
    far = bpy.data.materials.new('far_hills')
    far.use_nodes = True
    fb2 = far.node_tree.nodes["Principled BSDF"]
    fb2.inputs["Base Color"].default_value = K.lin(pal["fog"])
    if "Emission Color" in fb2.inputs:
        fb2.inputs["Emission Color"].default_value = K.lin(pal["fog"])
        fb2.inputs["Emission Strength"].default_value = 0.55
    for (x, z, r, h) in ((-32, -30, 22, 9), (26, -38, 26, 12), (-42, 4, 20, 8), (38, -12, 18, 10)):
        bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=r, depth=h, location=(x, -z, -3.4 + h / 2))
        bpy.context.active_object.data.materials.append(far)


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
    "nella": dict(cloth=0xC96F4A, cloth2=0xE8C07A, pants=0x33475A, skin=0xE8C6A6, hair=0x241A15),
    "sami": dict(cloth=0x8A6A3C, cloth2=0xD9C27A, pants=0x3D3A32, skin=0xE0B490, hair=0x4A3626),
    "rosa": dict(cloth=0x6F7F6A, cloth2=0xD9C7A8, pants=0x3C3A36, skin=0xE6C2A2, hair=0xD0D4D2),
    "mira": dict(cloth=0xE3B23C, cloth2=0x6F8FA0, pants=0x32444F, skin=0xEBC8A8, hair=0x2A1B14),
    "teo": dict(cloth=0x4F7F8C, cloth2=0xD9A94F, pants=0x2C3945, skin=0xDFB18E, hair=0x3A2A20),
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
    if cid == "nella":
        sat = K.build_nella_satchel()
        sat.location = world_offset(0, 0, 0)
        sat.rotation_euler = Euler((0, 0, ry), 'XYZ')
        palette_apply(sat)
    if cid == "mira":
        nb = K.build_mira_notebook()
        nb.location = world_offset(-0.3, 1.26, 0)
        nb.rotation_euler = Euler((0, 0, ry), 'XYZ')
        palette_apply(nb)
    if cid == "teo":
        lt = K.build_teo_lantern()
        lt.location = world_offset(0.3, 1.26, 0)
        lt.rotation_euler = Euler((0, 0, ry), 'XYZ')
        palette_apply(lt)


def garden_props(name, flowers=True, blossoms=False, frost=False, extra_lanterns=False):
    p = PALETTES[name]
    place(K.build_greenhouse(), -2.2, 0, -2.5, ry=0.12)
    place(K.build_pear_tree(), 1.8, 0, -2.7, ry=0.3)
    place(K.build_seed_table(), -0.2, 0, -1.5, ry=0.12)
    place(K.build_seed_box(), -0.7, 0, -1.05, ry=0.5)
    place(K.build_flower_beds(), 0.2, 0, 0.9, ry=-0.2)
    place(K.build_beehives(), 5.0, 0, 1.3, ry=-0.5)
    place(K.build_bee_hotel(), -3.9, 0, -0.5, ry=0.7)
    place(K.build_compost(), -4.3, 0, 2.3, ry=0.4)
    place(K.build_wheelbarrow(), 1.1, 0, 2.0, ry=0.8)
    place(K.build_bench(), -2.6, 0, 1.9, ry=0.25)
    place(K.build_watering_can(), -1.3, 0, -0.9, ry=0.6)
    place(K.build_rain_barrel(), -3.9, 0, -1.9, ry=0.4)
    place(K.build_crates(), -3.4, 0, -1.2, ry=0.3)
    place(K.build_birdhouse(), 2.7, 0, -2.1, ry=-0.3)
    place(K.build_garden_arch(), 0.2, 0, 5.6, ry=0.0)
    place(K.build_funicular_car(), 5.9, 0, 5.5, ry=-0.95)
    place(K.build_station(), 4.9, 0, 4.6, ry=-0.78)
    place(K.build_noticeboard(), 0.9, 0, 4.5, ry=-0.3)
    place(K.build_signpost(), -1.0, 0, 4.9, ry=0.25)
    place(K.build_ivy_patch(), 0.6, 0, 5.3, ry=0.1)
    place(K.build_ivy_patch(), -1.4, 0, 5.5, ry=0.0)
    for (x, z, ry, s) in ((-4.9, -3.0, 0.5, 1.15), (4.6, -2.6, 0.3, 1.1), (6.1, 2.7, 0.8, 1.0),
                          (-6.0, 0.2, 0.2, 1.0), (-4.6, 4.2, 0.6, 0.9), (2.9, 4.9, 0.5, 0.95)):
        place(K.build_stone_wall(), x, 0, z, ry=ry, s=s)
    for (x, z, ry) in ((-3.5, 3.2, 0.35), (3.7, 2.5, 0.5), (-0.5, 5.9, 0.1), (3.6, -0.2, 0.8),
                       (-5.2, 1.4, 0.6), (6.3, 3.6, 0.4), (-2.9, -3.4, 0.2)):
        place(K.build_fence(), x, 0, z, ry=ry, s=0.95)
    for (x, z) in ((-3.4, 3.6), (3.8, 2.9), (0.0, 4.4), (-0.4, -0.2)):
        place(K.build_lantern_post(), x, 0, z)
        add_point(x, 2.1, z, 0xFFD27A, power=42 if name != "primaGelata" else 70)
    for (x, z, s) in ((-1.7, -0.7, 0.85), (2.6, 3.4, 0.85), (5.5, 3.2, 0.8), (-4.8, 0.9, 0.8)):
        place(K.build_lantern(), x, 0, z, s=s)
    for (x, z, s, ry) in ((-7.4, -2.2, 0.95, 0.4), (7.2, -3.0, 0.9, 1.3), (-6.9, 4.9, 0.85, 2.2),
                          (6.9, 5.9, 0.9, 0.9), (-3.2, -5.2, 1.0, 1.7), (3.9, -5.1, 0.95, 2.6),
                          (0.0, -5.4, 0.9, 0.5), (-7.9, 1.8, 0.8, 1.0)):
        place(K.build_rocks(), x, 0, z, ry=ry, s=s)
    for (x, z, ry, s) in ((-5.1, -1.8, 0.3, 1.1), (2.9, -1.3, 1.4, 1.0), (4.1, 3.2, 2.1, 1.1),
                          (-1.9, 3.6, 0.8, 1.0), (-5.7, 3.8, 1.7, 1.0), (6.4, 0.4, 0.2, 1.0), (0.8, -3.4, 1.2, 0.9)):
        place(K.build_ferns(), x, 0, z, ry=ry, s=s)
    rnd = random.Random(3)
    for (x, z) in ((-5.9, -1.2), (-2.7, -4.1), (3.2, -3.8), (6.4, 4.3), (-6.3, 2.8), (1.9, 5.2), (-0.8, 3.2), (4.7, -0.4)):
        place(K.build_grass_tufts(), x, 0, z, ry=rnd.uniform(0, 6), s=1.05)
    # fiori di campo
    if flowers:
        petal_mats = [bpy.data.materials.get(m) for m in ("accent_glow", "gold_glow", "white_enamel", "accent")]
        petal_mats = [m for m in petal_mats if m]
        if petal_mats:
            for i in range(42):
                a = rnd.uniform(0, math.tau)
                r = rnd.uniform(1.6, 7.2)
                x, z = math.cos(a) * r, math.sin(a) * r * 0.85 + 0.6
                if abs(x + 2.2) < 2.2 and abs(z + 2.5) < 1.6:
                    continue
                # fiorellino semplice
                bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.075 if not blossoms else 0.095,
                                                      location=(x, -z, 0.26 + rnd.uniform(0, 0.08)))
                ob = bpy.context.active_object
                ob.data.materials.append(petal_mats[i % len(petal_mats)])
                bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.012, depth=0.26, location=(x, -z, 0.13))
                stem = bpy.context.active_object
                if bpy.data.materials.get("foliage_dark"):
                    stem.data.materials.append(bpy.data.materials["foliage_dark"])
    if extra_lanterns:
        for (x, z) in ((1.4, 3.0), (-2.0, 4.6), (4.6, 2.0), (-4.8, 3.4), (2.4, 0.6), (-0.6, 4.0)):
            place(K.build_lantern(), x, 0, z, s=0.8)


def scene_ultimaEstate():
    pal = PALETTES["ultimaEstate"]
    set_palette("ultimaEstate")
    ground_and_fog("ultimaEstate")
    add_sun(pal, energy=3.7)
    garden_props("ultimaEstate")
    character("nella", 0.4, 4.4, ry=2.9, pose=0.12)
    character("mira", 3.1, -0.4, ry=2.3)
    character("sami", 4.9, 1.3, ry=-1.4)
    character("rosa", -2.5, 1.6, ry=0.6)
    add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=90, radius=0.5)
    camera((1.8, 5.2, 12.8), (0.2, 1.7, -1.2), lens=28)


def scene_vendemmiaApi():
    pal = PALETTES["vendemmiaApi"]
    set_palette("vendemmiaApi")
    ground_and_fog("vendemmiaApi")
    add_sun(pal, energy=3.4)
    garden_props("vendemmiaApi")
    character("nella", 1.0, 2.6, ry=3.0, pose=0.1)
    character("sami", 4.9, 1.3, ry=-1.4)
    character("rosa", -2.5, 1.6, ry=0.6)
    character("teo", 4.4, 4.0, ry=2.5)
    add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=95, radius=0.5)
    add_point(4.9, 2.4, 4.4, 0xFFD27A, power=55)
    camera((0.8, 5.0, 12.6), (1.2, 1.7, 0.2), lens=28)


def scene_oraFredda():
    pal = PALETTES["oraFredda"]
    set_palette("oraFredda")
    ground_and_fog("oraFredda")
    add_sun(pal, energy=1.0)
    garden_props("oraFredda", extra_lanterns=True)
    character("nella", -0.6, 3.0, ry=3.1, pose=0.1)
    character("rosa", -2.5, 1.6, ry=0.6)
    character("mira", 1.6, -0.6, ry=1.4)
    character("teo", 4.4, 4.0, ry=2.5)
    add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=160, radius=0.5)
    add_point(-3.4, 2.2, 3.6, 0xFFD27A, power=65)
    add_point(3.8, 2.2, 2.9, 0xFFD27A, power=65)
    add_point(0.0, 2.2, 4.4, 0xFFD27A, power=55)
    camera((-0.6, 4.6, 12.6), (0.2, 1.8, -0.6), lens=27)


def scene_primaGelata():
    pal = PALETTES["primaGelata"]
    set_palette("primaGelata")
    ground_and_fog("primaGelata")
    add_sun(pal, energy=0.7)
    garden_props("primaGelata", flowers=False, extra_lanterns=True)
    character("nella", -1.0, 1.0, ry=2.6, pose=0.1)
    character("rosa", -2.5, 1.6, ry=0.6)
    add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=240, radius=0.6)
    add_point(-3.4, 2.2, 3.6, 0xFFD27A, power=85)
    add_point(3.8, 2.2, 2.9, 0xFFD27A, power=85)
    add_point(0.0, 2.2, 4.4, 0xFFD27A, power=70)
    add_point(1.8, 2.4, -2.2, 0xD7E6FF, power=45, radius=0.8)
    camera((1.0, 4.8, 12.8), (0.2, 1.8, -0.8), lens=28)


def scene_disgelo():
    pal = PALETTES["disgelo"]
    set_palette("disgelo")
    ground_and_fog("disgelo")
    add_sun(pal, energy=3.2)
    garden_props("disgelo", blossoms=True)
    character("nella", 0.2, 3.8, ry=2.9, pose=0.12)
    character("mira", 1.6, -0.4, ry=1.6)
    character("rosa", -2.5, 1.6, ry=0.6)
    character("teo", 4.4, 4.0, ry=2.5)
    character("sami", 4.9, 1.3, ry=-1.4)
    add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=70, radius=0.5)
    add_point(1.8, 3.2, -2.4, 0xFFC7D2, power=55, radius=0.7)
    camera((0.8, 4.8, 12.8), (0.4, 1.9, -0.8), lens=28)


SCENES = {
    "ultimaEstate": scene_ultimaEstate,
    "vendemmiaApi": scene_vendemmiaApi,
    "oraFredda": scene_oraFredda,
    "primaGelata": scene_primaGelata,
    "disgelo": scene_disgelo,
}


def main():
    wanted = [a for a in sys.argv[sys.argv.index("--") + 1:]] if "--" in sys.argv else []
    for name, build in SCENES.items():
        if wanted and name not in wanted:
            continue
        clear()
        setup_render()
        build()
        path = os.path.join(OUT, f"backdrop-{name}.webp")
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[giardino-backdrop] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


if __name__ == "__main__":
    main()

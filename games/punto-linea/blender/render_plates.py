"""
PUNTO · LINEA — illustrated plates (Cycles, headless).

    blender -b --factory-startup --python blender/render_plates.py [-- --only title,notte1,...]

Renders 1280x720 WebP stills into public/art:
    backdrop-title.webp   the snowbound Radio Ronciglio cabin at dusk
    backdrop-notte1..5    the view from the station window across five nights
Deterministic; uses the materials and helpers of build_kit.py.
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "public", "art")
os.makedirs(OUT, exist_ok=True)

# Extra render-only materials
K.make_mat("snow_mote", 0xF2F7FF, 0.9, emission=0xF2F7FF, estr=1.4)
K.make_mat("cloud_storm", 0x1B2B3F, 1.0, emission=0x2A3D55, estr=0.35)
K.make_mat("cloud_pale", 0xB7C6D6, 1.0, emission=0x9FB2C6, estr=0.45)
K.make_mat("cloud_dawn", 0xF2B49A, 1.0, emission=0xE89C84, estr=0.5)
K.make_mat("lightning", 0xEAF4FF, 0.4, emission=0xEAF4FF, estr=9.0)
K.make_mat("sun_orb", 0xFFE7C2, 0.5, emission=0xFFE0B0, estr=5.0)
K.make_mat("moon_orb", 0xEAF3FF, 0.5, emission=0xEAF3FF, estr=3.0)
K.make_mat("mist_valley", 0xE2EBF3, 1.0, emission=0xD2DEEA, estr=0.25)
K.make_mat("window_warm", 0xFFD07A, 0.4, emission=0xFFD07A, estr=4.6)

# ------------------------------------------------------------------ utilities


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    for coll in (bpy.data.lights, bpy.data.cameras):
        for item in list(coll):
            coll.remove(item)
    for block in list(bpy.data.worlds):
        if block.users == 0:
            bpy.data.worlds.remove(block)


def rgb(hexv):
    return K.lin(hexv)[:3]


def setup_render(samples=14):
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.12
    sc.cycles.adaptive_min_samples = 6
    sc.cycles.use_denoising = False
    sc.cycles.max_bounces = 4
    sc.cycles.diffuse_bounces = 2
    sc.cycles.glossy_bounces = 2
    sc.cycles.transmission_bounces = 2
    sc.cycles.volume_bounces = 0
    sc.render.resolution_x = 1280
    sc.render.resolution_y = 720
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.quality = 86
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    if not sc.world:
        sc.world = bpy.data.worlds.new('sky')
    return sc


def make_sky(top, mid, horizon, cloud_col, amount=0.35, strength=1.0):
    """Gradient world (Generated coordinates ~ view direction) plus noise clouds."""
    w = bpy.data.worlds.new("sky")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = strength
    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = 'EASE'
    e = ramp.color_ramp.elements
    e[0].position = 0.30
    e[0].color = (*rgb(horizon), 1)
    e[1].position = 0.96
    e[1].color = (*rgb(top), 1)
    m1 = ramp.color_ramp.elements.new(0.46)
    m1.color = (*rgb(horizon), 1)
    m2 = ramp.color_ramp.elements.new(0.62)
    m2.color = (*rgb(mid), 1)
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 3.2
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.58
    cramp = nt.nodes.new("ShaderNodeValToRGB")
    cramp.color_ramp.elements[0].position = 0.48
    cramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    cramp.color_ramp.elements[1].position = 0.70
    cramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    fac = nt.nodes.new("ShaderNodeMath")
    fac.operation = 'MULTIPLY'
    fac.inputs[1].default_value = amount
    mix2 = nt.nodes.new("ShaderNodeMix")
    mix2.data_type = 'RGBA'
    mix2.blend_type = 'MIX'
    mix2.inputs[7].default_value = (*rgb(cloud_col), 1)
    L = nt.links.new
    L(coord.outputs["Generated"], sep.inputs["Vector"])
    L(sep.outputs["Z"], ramp.inputs[0])
    L(coord.outputs["Generated"], noise.inputs["Vector"])
    L(noise.outputs["Fac"], cramp.inputs[0])
    L(cramp.outputs["Color"], fac.inputs[0])
    L(fac.outputs[0], mix2.inputs[0])
    L(ramp.outputs["Color"], mix2.inputs[6])
    L(mix2.outputs[2], bg.inputs["Color"])
    L(bg.outputs["Background"], out.inputs["Surface"])
    return w


def add_sun(direction_game, color_hex, energy, angle=0.2):
    data = bpy.data.lights.new("sun", 'SUN')
    data.energy = energy
    data.color = rgb(color_hex)
    data.angle = angle
    ob = bpy.data.objects.new("sun", data)
    bpy.context.scene.collection.objects.link(ob)
    d = Vector((direction_game[0], -direction_game[2], direction_game[1]))
    ob.rotation_euler = d.normalized().to_track_quat('-Z', 'Y').to_euler()
    return ob


def add_point(x, y, z, color_hex, energy, radius=0.6):
    data = bpy.data.lights.new("pt", 'POINT')
    data.energy = energy
    data.color = rgb(color_hex)
    data.shadow_soft_size = radius
    ob = bpy.data.objects.new("pt", data)
    bpy.context.scene.collection.objects.link(ob)
    # game (x, y up, z front) -> Blender (x, -z, y)
    ob.location = (x, -z, y)
    return ob


def set_camera(pos, look, lens=40, name="cam"):
    cam_data = bpy.data.cameras.new(name)
    cam_data.lens = lens
    cam_data.sensor_width = 36
    cam = bpy.data.objects.new(name, cam_data)
    bpy.context.scene.collection.objects.link(cam)
    p = Vector((pos[0], -pos[2], pos[1]))
    t = Vector((look[0], -look[2], look[1]))
    cam.location = p
    cam.rotation_euler = (t - p).normalized().to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = cam
    return cam


def render_to(path):
    sc = bpy.context.scene
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f"[punto-linea-plate] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


def dome(p, x, y, z, sx, sy, sz, mat="snow_mat", seed=0):
    """Low-poly snow mound / hill."""
    p.add(K.ico(1.0, 2, 0.10, seed), mat, x=x, y=y, z=z, sx=sx, sy=sy, sz=sz)


def mountain(p, x, z, r, h, mat="rock", seed=0, snow=True, cap=0.46):
    rnd = random.Random(seed)
    p.add(K.cone(r, h, 10), mat, x=x + rnd.uniform(-0.3, 0.3), y=h / 2 - 0.2, z=z, ry=rnd.uniform(0, 1.2))
    if snow:
        p.add(K.cone(r * cap, h * (cap + 0.02), 10), "snow_mat", x=x, y=h - h * cap / 2 + 0.02, z=z, ry=rnd.uniform(0, 1.2))
        # irregular snow tongues
        for k in range(3):
            a = rnd.uniform(0, math.tau)
            rr = r * (0.3 + 0.12 * k)
            p.add(K.sphere(0.1, 8, 5), "snow_mat", x=x + math.cos(a) * rr, y=h * (0.68 - 0.1 * k), z=z + math.sin(a) * rr * 0.6,
                  sx=rr * 3.5, sy=rr * 0.8, sz=rr * 1.2)


def scatter_motes(p, count, seed, xr=(-40, 40), yr=(3, 20), zr=(-52, 6), size=(0.07, 0.22), streak=1.0):
    rnd = random.Random(seed)
    for _ in range(count):
        x = rnd.uniform(*xr)
        y = rnd.uniform(*yr)
        z = rnd.uniform(*zr)
        r = rnd.uniform(*size)
        p.add(K.sphere(1.0, 6, 4), "snow_mote", x=x, y=y, z=z, sx=r, sy=r * (1.0 + 0.5 * (streak - 1.0)), sz=r * streak)


def add_pines(scene_pines, specs, seed=0):
    for i, (x, z, s) in enumerate(specs):
        K.build_pine(x, z, s=s, seed=seed + i, name=f"pine-{seed}-{i}")


# ------------------------------------------------------------------ title plate

def render_title(samples=14):
    clear_scene()
    sc = setup_render(samples)
    sc.world = make_sky(top=0x0C1C34, mid=0x25446A, horizon=0xD9915F, cloud_col=0x6E7F98, amount=0.42, strength=0.9)
    add_sun((0.45, -0.5, -0.75), 0x9FB9E8, 1.4, angle=0.25)
    add_point(-1.6, 2.1, 1.7, 0xFFC06A, 240, 0.5)
    add_point(1.95, 2.1, 1.7, 0xFFC06A, 220, 0.5)
    add_point(0.25, 2.35, 2.2, 0xFFB65A, 120, 0.4)

    p = K.Prop("title-plate")
    # snow field
    p.add(K.box(160, 0.5, 160), "snow_mat", x=0, y=-0.45, z=-30)
    # rolling drifts around the cabin
    for (x, y, z, sx, sy, sz, seed) in (
        (-8, 0.2, 5.5, 6.2, 1.1, 4.2, 1), (8.0, 0.1, 4.0, 6.4, 1.2, 4.0, 2),
        (-4.6, 0.25, 3.6, 3.4, 0.9, 2.2, 3), (5.0, 0.2, 3.2, 3.2, 0.8, 2.1, 4),
        (-10, 0.3, -2.0, 8, 1.8, 6.5, 5), (10.5, 0.2, -3.5, 8.5, 2.0, 7.0, 6),
        (-1.2, 0.15, 5.8, 3.4, 0.75, 1.9, 7), (3.4, 0.12, 5.4, 2.6, 0.6, 1.5, 8),
    ):
        dome(p, x, y, z, sx, sy, sz, "snow_mat", seed)

    # cabin base
    p.add(K.box(6.4, 0.9, 4.6), "stone", x=0, y=0.45, z=-1.0, bevel=0.07, seg=2)
    p.add(K.box(6.0, 2.8, 4.2), "wood", x=0, y=2.3, z=-1.0, bevel=0.04)
    for k in range(15):
        p.add(K.box(0.05, 2.72, 0.06), "wood_dark", x=-2.52 + k * 0.36, y=2.3, z=1.115)
    for yy in (1.25, 3.55):
        p.add(K.box(6.2, 0.16, 4.4), "wood_dark", x=0, y=yy, z=-1.0, bevel=0.03)
    for sx in (-1, 1):
        p.add(K.box(0.22, 2.9, 0.22), "wood_dark", x=sx * 2.95, y=2.3, z=1.12, bevel=0.03)
        p.add(K.box(0.22, 2.9, 0.22), "wood_dark", x=sx * 2.95, y=2.3, z=-3.12, bevel=0.03)
    # gable front (stacked beams)
    for (w, yy) in ((5.7, 3.86), (4.55, 4.22), (3.25, 4.58), (1.75, 4.94)):
        p.add(K.box(w, 0.36, 0.28), "wood_dark", x=0, y=yy, z=1.12, bevel=0.025)
    # roof panels and thick snow
    ang = math.atan2(1.9, 2.95)
    for sz in (-1, 1):
        p.add(K.box(7.25, 0.22, 3.6), "roof", x=0, y=4.6, z=-1.0 + sz * 1.475, rx=sz * ang, bevel=0.03)
        p.add(K.box(7.4, 0.34, 3.3), "snow_mat", x=0, y=4.82, z=-1.0 + sz * 1.42, rx=sz * ang, bevel=0.11, seg=2)
        for k in range(5):
            p.add(K.sphere(0.3, 10, 7), "snow_mat", x=-3.1 + k * 1.55, y=3.78, z=-1.0 + sz * 2.78, sx=1.5, sy=0.55, sz=0.95)
    p.add(K.box(7.45, 0.34, 0.55), "snow_mat", x=0, y=5.72, z=-1.0, bevel=0.12, seg=2)
    # icicles under the front eave
    rnd = random.Random(31)
    for k in range(13):
        xx = -3.15 + k * 0.52
        ln = rnd.uniform(0.28, 0.62)
        p.add(K.cone(0.055, ln, 6), "snow_mat", x=xx, y=3.5 - ln / 2, z=1.95, rx=math.pi)
    # chimney + smoke
    p.add(K.box(0.72, 1.8, 0.72), "stone", x=1.85, y=5.45, z=-1.65, bevel=0.06)
    p.add(K.box(0.86, 0.2, 0.86), "stone_dark", x=1.85, y=6.37, z=-1.65, bevel=0.05)
    p.add(K.box(0.96, 0.2, 0.96), "snow_mat", x=1.85, y=6.56, z=-1.65, bevel=0.08, seg=2)
    for k, (dx, dy, dz, r) in enumerate(((0.05, 0.8, 0.05, 0.32), (0.32, 1.3, 0.1, 0.42), (0.7, 1.9, 0.14, 0.55), (1.15, 2.6, 0.1, 0.7))):
        p.add(K.sphere(r, 12, 8), "cloud_pale", x=1.85 + dx, y=6.7 + dy, z=-1.65 + dz, sy=0.8)
    # front windows
    for wx in (-1.62, 1.95):
        p.add(K.box(1.32, 1.26, 0.16), "wood_dark", x=wx, y=2.1, z=1.13, bevel=0.04)
        p.add(K.box(1.08, 1.02, 0.08), "window_warm", x=wx, y=2.1, z=1.2)
        p.add(K.box(0.08, 1.06, 0.1), "wood_dark", x=wx, y=2.1, z=1.23)
        p.add(K.box(1.1, 0.08, 0.1), "wood_dark", x=wx, y=2.1, z=1.23)
        p.add(K.box(1.5, 0.16, 0.46), "snow_mat", x=wx, y=1.4, z=1.34, bevel=0.07, seg=2)
        for sx in (-1, 1):
            p.add(K.box(0.34, 1.24, 0.08), "accent", x=wx + sx * 0.86, y=2.1, z=1.15, bevel=0.025)
            for k in range(5):
                p.add(K.box(0.28, 0.035, 0.09), "wood_dark", x=wx + sx * 0.86, y=1.68 + k * 0.2, z=1.19)
    # door + porch
    p.add(K.box(1.18, 2.26, 0.16), "wood_dark", x=0.25, y=1.12, z=1.13, bevel=0.04)
    p.add(K.box(0.96, 2.04, 0.09), "accent", x=0.25, y=1.02, z=1.2, bevel=0.04)
    p.add(K.box(0.5, 0.52, 0.04), "window_warm", x=0.25, y=1.58, z=1.25)
    p.add(K.box(0.055, 0.56, 0.05), "wood_dark", x=0.25, y=1.58, z=1.27)
    p.add(K.box(0.54, 0.055, 0.05), "wood_dark", x=0.25, y=1.58, z=1.27)
    p.add(K.torus(0.26, 0.055, 16, 6), "foliage_dark", x=0.25, y=1.55, z=1.3, rx=math.pi / 2)
    for k in range(7):
        a = k / 7 * math.tau
        p.add(K.sphere(0.065, 8, 6), "accent", x=0.25 + math.cos(a) * 0.26, y=1.55 + math.sin(a) * 0.26, z=1.34)
    p.add(K.sphere(0.07, 10, 7), "brass", x=0.58, y=0.98, z=1.28)
    # porch roof + posts
    p.add(K.box(2.15, 0.18, 1.2), "roof", x=0.25, y=2.76, z=1.55, rx=0.22, bevel=0.03)
    p.add(K.box(2.25, 0.22, 1.1), "snow_mat", x=0.25, y=2.94, z=1.52, rx=0.22, bevel=0.08, seg=2)
    for sx in (-0.66, 1.16):
        p.add(K.box(0.15, 2.72, 0.15), "wood_dark", x=sx, y=1.36, z=2.02, bevel=0.025)
        p.add(K.box(0.3, 0.32, 0.3), "snow_mat", x=sx, y=2.78, z=2.02, bevel=0.08)
    # hanging lantern
    p.add(K.tube([(0.25, 2.78, 1.92), (0.25, 2.6, 1.92)], 0.025, 6), "iron")
    p.add(K.sphere(0.15, 12, 8), "window_warm", x=0.25, y=2.44, z=1.92)
    p.add(K.torus(0.16, 0.025, 12, 5), "brass", x=0.25, y=2.34, z=1.92, rx=math.pi / 2)
    # sign "PUNTO · LINEA" in Morse (dot dash marks)
    p.add(K.box(2.7, 0.5, 0.1), "wood_dark", x=0.25, y=3.27, z=1.24, bevel=0.03)
    p.add(K.box(2.46, 0.3, 0.04), "paper", x=0.25, y=3.27, z=1.31)
    marks = [".", "-", "-", "-", ".", ".", "-", ".", "."]  # playful signal stripe
    mx = -0.82
    for m in marks:
        if m == ".":
            p.add(K.sphere(0.055, 8, 6), "ink", x=0.25 + mx, y=3.27, z=1.345, sz=0.4)
            mx += 0.16
        else:
            p.add(K.box(0.26, 0.07, 0.04), "ink", x=0.25 + mx + 0.08, y=3.27, z=1.345)
            mx += 0.32
    # steps + snow at the door
    p.add(K.box(1.6, 0.2, 0.7), "stone_dark", x=0.25, y=0.1, z=1.75, bevel=0.04)
    p.add(K.box(1.75, 0.14, 0.5), "snow_mat", x=0.25, y=0.04, z=2.35, bevel=0.06, seg=2)
    # woodpile under the left window
    for r in range(3):
        for c in range(4 - r):
            p.add(K.cyl(0.11, 0.11, 0.7, 8), "trunk" if (r + c) % 2 else "wood_light",
                  x=-2.45 + (c - (3 - r) * 0.5) * 0.2, y=0.11 + r * 0.19, z=1.35, rx=math.pi / 2)
    p.add(K.box(1.1, 0.12, 0.85), "snow_mat", x=-2.42, y=0.62, z=1.35, bevel=0.06)
    # fence posts on the right
    for k in range(4):
        p.add(K.box(0.14, 1.1, 0.14), "wood_dark", x=4.4 + k * 1.15, y=0.55, z=2.4 - k * 0.35, bevel=0.03)
        p.add(K.box(0.34, 0.16, 0.34), "snow_mat", x=4.4 + k * 1.15, y=1.16, z=2.4 - k * 0.35, bevel=0.06)
    p.add(K.box(3.8, 0.14, 0.08), "wood", x=5.9, y=0.8, z=1.95, ry=-0.3)

    obj = p.build()

    # distant peaks and pine woods
    mp = K.Prop("title-mountains")
    for i, (x, z, r, h) in enumerate((
        (-34, -52, 21, 21), (-17, -58, 19, 24), (2, -62, 22, 25), (20, -56, 20, 22), (36, -48, 18, 18),
        (-24, -34, 13, 12), (-6, -40, 14, 13), (12, -36, 13, 12), (28, -32, 12, 10),
    )):
        mountain(mp, x, z, r, h, "rock", seed=i + 4)
    for (x, z, sx, sy, sz, seed) in ((-17, -22, 11, 3.4, 6, 11), (15, -20, 10, 3.0, 5.5, 12), (-2, -26, 14, 2.8, 5, 13)):
        dome(mp, x, 0, z, sx, sy, sz, "snow_mat", seed)
    mp.build()

    add_pines(None, [(-5.6, -0.6, 1.85), (-6.9, 1.7, 1.45), (5.1, 0.4, 1.7), (6.7, -1.8, 2.1), (-8.8, -3.5, 2.2),
                     (8.6, -4.5, 2.3), (-4.2, 4.4, 0.65), (4.6, 4.7, 0.6), (-11, 2.5, 1.6), (11.4, 1.5, 1.55)], seed=5)
    K.build_antenna(-4.9, -3.4, base=0.0, h=7.0, name="title-antenna")

    # falling snow in the foreground
    sp = K.Prop("title-snow")
    scatter_motes(sp, 70, seed=8, xr=(-11, 11), yr=(0.6, 8), zr=(-2, 8), size=(0.025, 0.065), streak=0.8)
    sp.build()

    set_camera((9.6, 3.1, 12.6), (0.0, 2.75, 0.0), lens=39)
    render_to(os.path.join(OUT, "backdrop-title.webp"))


# ------------------------------------------------------------------ window vistas

VISTAS = {
    "notte1": dict(
        sky_top=0x06142B, sky_mid=0x17335A, horizon=0x4E7096, cloud_col=0x5E7390, cloud=0.14,
        light_dir=(-0.45, -0.55, -0.7), light_col=0xBFD4FF, light_energy=1.7, world=0.8,
        orb=(-20.5, 25.0, -69.0, 1.4, "moon_orb"), orb2=None, stars=60, motes=10, lights=20,
        cloud_mat=None, clouds=0, streak=1.0, fog=2, look_y=8.7,
    ),
    "notte2": dict(
        sky_top=0x1A2C44, sky_mid=0x3C566F, horizon=0x91A2B3, cloud_col=0xB3C0CD, cloud=0.60,
        light_dir=(-0.3, -0.5, -0.8), light_col=0xD2DDEE, light_energy=1.35, world=0.9,
        orb=None, orb2=None, stars=0, motes=70, lights=12,
        cloud_mat="cloud_pale", clouds=3, streak=1.2, fog=2, look_y=8.5,
    ),
    "notte3": dict(
        sky_top=0x050D18, sky_mid=0x15253A, horizon=0x334A63, cloud_col=0x2D4058, cloud=0.84,
        light_dir=(0.2, -0.55, -0.8), light_col=0x9FB5D6, light_energy=0.9, world=0.65,
        orb=None, orb2=None, stars=0, motes=90, lights=8,
        cloud_mat="cloud_storm", clouds=5, streak=1.8, fog=0, look_y=8.7,
    ),
    "notte4": dict(
        sky_top=0x35485E, sky_mid=0x667A90, horizon=0xB4C2CF, cloud_col=0xD2DDE6, cloud=0.72,
        light_dir=(-0.2, -0.55, -0.8), light_col=0xDCE6F2, light_energy=1.5, world=1.05,
        orb=None, orb2=None, stars=0, motes=190, lights=5,
        cloud_mat=None, clouds=0, streak=2.4, fog=3, look_y=8.2,
    ),
    "notte5": dict(
        sky_top=0x274A74, sky_mid=0x7E88A0, horizon=0xFFC79B, cloud_col=0xF6C0A4, cloud=0.36,
        light_dir=(0.35, -0.35, -0.85), light_col=0xFFD6B2, light_energy=2.6, world=1.0,
        orb=(15.0, 23.0, -72.0, 1.85, "sun_orb"), orb2=None, stars=0, motes=14, lights=6,
        cloud_mat="cloud_dawn", clouds=4, streak=1.0, fog=2, look_y=9.0,
    ),
}


def render_vista(mood, samples=14):
    cfg = VISTAS[mood]
    clear_scene()
    sc = setup_render(samples)
    sc.world = make_sky(cfg["sky_top"], cfg["sky_mid"], cfg["horizon"], cfg["cloud_col"], amount=cfg["cloud"], strength=cfg["world"])
    add_sun(cfg["light_dir"], cfg["light_col"], cfg["light_energy"], angle=0.3)

    p = K.Prop(f"vista-{mood}")
    # snow valley floor
    p.add(K.box(240, 0.8, 150), "snow_mat", x=0, y=-0.5, z=-30)
    # foreground ridge framing the bottom of the window view
    dome(p, -13.5, -0.2, 7.5, 10.5, 2.6, 6.0, "snow_mat", 21)
    dome(p, 13.8, -0.3, 6.5, 10.5, 2.8, 6.2, "snow_mat", 22)
    dome(p, -4.8, -0.15, 9.0, 4.2, 1.25, 2.6, "snow_mat", 23)
    dome(p, 4.6, -0.2, 9.2, 3.8, 1.1, 2.3, "snow_mat", 24)
    # snowy shoulders in the middle distance
    for (x, z, sx, sy, sz, seed) in ((-22, -24, 15, 4.0, 6.5, 71), (21, -23, 14, 3.8, 6.0, 72), (-2, -28, 13, 2.6, 5.0, 73)):
        dome(p, x, 0.0, z, sx, sy, sz, "snow_mat", seed)
    p.build()

    # framing pines close to the viewer
    add_pines(None, [(-6.7, 1.8, 1.65), (-8.1, -0.6, 1.9), (-5.3, 3.4, 0.95),
                     (6.8, 1.4, 1.6), (8.2, -1.0, 1.95), (5.2, 3.2, 0.9),
                     (-10.5, -5.0, 1.8), (10.8, -5.5, 1.85)], seed=30)

    # far mountain ranges (kept low enough to leave sky above the ridge)
    mp = K.Prop(f"vista-{mood}-peaks")
    ranges = [
        (-44, -62, 22, 20), (-27, -68, 21, 24), (-8, -72, 24, 27), (12, -70, 22, 25), (31, -64, 22, 23), (48, -56, 19, 18),
        (-33, -46, 14, 13), (-17, -50, 15, 14), (-1, -47, 13, 12), (15, -48, 14, 13), (31, -44, 13, 11),
    ]
    for i, (x, z, r, h) in enumerate(ranges):
        mountain(mp, x, z, r, h, "rock", seed=i + 60, cap=0.48)
    mp.build()

    # tiny snowbound hamlet in the valley
    vp = K.Prop(f"vista-{mood}-village")
    rnd = random.Random(44)
    for i in range(7):
        hx = -1.8 + i * 1.15 + rnd.uniform(-0.35, 0.35)
        hz = -14.5 - (i % 3) * 1.3 + rnd.uniform(-0.4, 0.4)
        hw = rnd.uniform(0.62, 0.9)
        hh = rnd.uniform(0.42, 0.62)
        vp.add(K.box(hw, hh, hw * 0.8), "wood_dark", x=hx, y=hh / 2, z=hz, ry=rnd.uniform(-0.25, 0.25))
        vp.add(K.box(hw * 1.18, hh * 0.42, hw * 1.0), "snow_mat", x=hx, y=hh + hh * 0.16, z=hz, ry=rnd.uniform(-0.25, 0.25), rx=0.12)
        vp.add(K.box(hw * 0.28, hh * 0.32, 0.05), "window_warm", x=hx + rnd.uniform(-0.1, 0.1), y=hh * 0.5, z=hz + hw * 0.41)
    vp.build()

    # warm valley lamps
    lp = K.Prop(f"vista-{mood}-lights")
    rnd = random.Random(71)
    positions = []
    for i in range(cfg["lights"]):
        lx = rnd.uniform(-8.0, 9.0)
        lz = rnd.uniform(-26.0, -9.5)
        ly = 0.28 + rnd.uniform(0, 0.75)
        positions.append((lx, ly, lz))
        lp.add(K.sphere(rnd.uniform(0.11, 0.2), 8, 6), "window_warm", x=lx, y=ly, z=lz, sy=0.8)
    lp.build()
    for (lx, ly, lz) in positions[:2]:
        add_point(lx, ly + 0.5, lz, 0xFFB45E, 60, 1.5)

    # far sky orb (moon / rising sun), stars and high clouds
    sp = K.Prop(f"vista-{mood}-sky")
    if cfg["orb"]:
        ox, oy, oz, orad, omat = cfg["orb"]
        sp.add(K.sphere(orad, 28, 18), omat, x=ox, y=oy, z=oz)
        halo = K.make_mat(f"orb_halo_{mood}", 0xFFE2B8 if "sun" in omat else 0xCFE0FF, 0.5,
                          emission=0xFFD6A0 if "sun" in omat else 0xC8DCFF, estr=1.2)
        sp.add(K.sphere(orad * 2.4, 24, 14), halo.name, x=ox, y=oy, z=oz + 1.0, sx=1, sy=1, sz=0.15)
    rnd = random.Random(83)
    for _ in range(cfg["stars"]):
        sx = rnd.uniform(-36, 36)
        sy = rnd.uniform(15, 34)
        sz = rnd.uniform(-72, -62)
        sr = rnd.uniform(0.12, 0.3)
        sp.add(K.sphere(sr, 6, 4), "snow_mote", x=sx, y=sy, z=sz)
    sp.build()

    if cfg["clouds"]:
        cp = K.Prop(f"vista-{mood}-clouds")
        rnd = random.Random(97)
        for i in range(cfg["clouds"]):
            cx = -32 + i * (64 / max(1, cfg["clouds"] - 1)) + rnd.uniform(-4, 4)
            cy = rnd.uniform(25.0, 33.0)
            cz = rnd.uniform(-90, -78)
            wide = rnd.uniform(9.0, 15.0)
            cp.add(K.sphere(1.0, 14, 9), cfg["cloud_mat"], x=cx, y=cy, z=cz, sx=wide, sy=wide * 0.2, sz=wide * 0.36)
            for k in range(2):
                cp.add(K.sphere(1.0, 12, 8), cfg["cloud_mat"], x=cx + rnd.uniform(-wide * 0.55, wide * 0.55),
                      y=cy + rnd.uniform(-0.8, 1.2), z=cz + rnd.uniform(-0.5, 0.5),
                      sx=wide * 0.52, sy=wide * 0.17, sz=wide * 0.3)
        cp.build()

    # low mist banks hugging the valley floor
    if cfg["fog"]:
        fp = K.Prop(f"vista-{mood}-mist")
        rnd = random.Random(113)
        for i in range(cfg["fog"] * 3):
            fx = -24 + i * 8.0 + rnd.uniform(-2, 2)
            fy = rnd.uniform(0.4, 1.2)
            fz = rnd.uniform(-26, -15)
            fp.add(K.sphere(1.0, 14, 7), "mist_valley", x=fx, y=fy, z=fz, sx=rnd.uniform(7, 12), sy=rnd.uniform(0.4, 0.75), sz=rnd.uniform(2.5, 4.0))
        fp.build()

    # storm lightning
    if mood == "notte3":
        bp = K.Prop("vista-lightning")
        pts = [(-7.0, 24, -50), (-4.8, 20.0, -49), (-6.6, 17.2, -49), (-3.8, 14.0, -48), (-5.6, 11.2, -48), (-3.2, 8.8, -47)]
        bp.add(K.tube(pts, 0.22, 6), "lightning")
        bp.build()
        add_point(-5.0, 14.0, -44.0, 0xCFE0FF, 1600, 2.0)

    # snowflakes: distant motes plus a few tiny near flakes for depth
    if cfg["motes"]:
        sn = K.Prop(f"vista-{mood}-snow")
        scatter_motes(sn, cfg["motes"], seed=120 + len(mood), xr=(-15, 15), yr=(0.6, 13), zr=(-22, 2), size=(0.03, 0.075), streak=cfg["streak"])
        n_near = min(40, cfg["motes"] // 4)
        scatter_motes(sn, n_near, seed=220 + len(mood), xr=(-7, 7), yr=(1.5, 9), zr=(5, 10), size=(0.012, 0.028), streak=cfg["streak"] * 0.6)
        sn.build()

    look_y = cfg.get("look_y", 8.6)
    set_camera((0.0, 5.4, 16.0), (0.0, look_y, -25.0), lens=38)
    render_to(os.path.join(OUT, f"backdrop-{mood}.webp"))


def main():
    only = None
    argv = sys.argv
    if "--" in argv:
        args = argv[argv.index("--") + 1:]
        if "--only" in args:
            only = set(args[args.index("--only") + 1].split(","))
    names = ["title", "notte1", "notte2", "notte3", "notte4", "notte5"]
    for name in names:
        if only and name not in only:
            continue
        if name == "title":
            render_title(14)
        else:
            render_vista(name, 14)


if __name__ == "__main__":
    main()

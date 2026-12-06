"""Solar System Tracker 3D - Blender scene bakery.

Builds the whole solar system (planets, major moons, orbit paths, Saturn rings)
from the same JPL approximate elements used by the web app, animates one frame
per year and optionally saves a .blend and renders a preview.

Run headless:
    blender -b --factory-startup -P tools/blender/solar_system_scene.py -- \
        --date 2026-12-06 --save projects/solar-system-tracker/assets/blender/solar-system.blend \
        --render projects/solar-system-tracker/assets/blender/solar-system-preview.png
"""

import argparse
import math
import os
import sys
from datetime import datetime, timedelta, timezone

import bpy
from mathutils import Vector

# ─────────────────────────────────────────────────────────────────────────────
# JPL approximate elements (Table 1, 1800-2050) - same data as the web app
# ─────────────────────────────────────────────────────────────────────────────
ELEMENTS = {
    "mercury": {"a": (0.38709927, 0.00000037), "e": (0.20563593, 0.00001906),
                "i": (7.00497902, -0.00594749), "L": (252.25032350, 149472.67411175),
                "peri": (77.45779628, 0.16047689), "node": (48.33076593, -0.12534081)},
    "venus": {"a": (0.72333566, 0.00000390), "e": (0.00677672, -0.00004107),
              "i": (3.39467605, -0.00078890), "L": (181.97909950, 58517.81538729),
              "peri": (131.60246718, 0.00268329), "node": (76.67984255, -0.27769418)},
    "earth": {"a": (1.00000261, 0.00000562), "e": (0.01671123, -0.00004392),
              "i": (-0.00001531, -0.01294668), "L": (100.46457166, 35999.37244981),
              "peri": (102.93768193, 0.32327364), "node": (0.0, 0.0)},
    "mars": {"a": (1.52371034, 0.00001847), "e": (0.09339410, 0.00007882),
             "i": (1.84969142, -0.00813131), "L": (-4.55343205, 19140.30268499),
             "peri": (-23.94362959, 0.44441088), "node": (49.55953891, -0.29257343)},
    "jupiter": {"a": (5.20288700, -0.00011607), "e": (0.04838624, -0.00013253),
                "i": (1.30439695, -0.00183714), "L": (34.39644051, 3034.74612775),
                "peri": (14.72847983, 0.21252668), "node": (100.47390909, 0.20469106)},
    "saturn": {"a": (9.53667594, -0.00125060), "e": (0.05386179, -0.00050991),
               "i": (2.48599187, 0.00193609), "L": (49.95424423, 1222.49362201),
               "peri": (92.59887831, -0.41897216), "node": (113.66242448, -0.28867794)},
    "uranus": {"a": (19.18916464, -0.00196176), "e": (0.04725744, -0.00004397),
               "i": (0.77263783, -0.00242939), "L": (313.23810451, 428.48202785),
               "peri": (170.95427630, 0.40805281), "node": (74.01692503, 0.04240589)},
    "neptune": {"a": (30.06992276, 0.00026291), "e": (0.00859048, 0.00005105),
                "i": (1.77004347, 0.00035372), "L": (-55.12002969, 218.45945325),
                "peri": (44.96476227, -0.32241464), "node": (131.78422574, -0.00508664)},
    "pluto": {"a": (39.48211675, -0.00031596), "e": (0.24882730, 0.00005170),
              "i": (17.14001206, 0.00004818), "L": (238.92903833, 145.20780515),
              "peri": (224.06891629, -0.04062942), "node": (110.30393684, -0.01183482)},
}

PLANETS = {
    "mercury": {"name": "Mercurio", "color": "#b9aa97", "radius": 2439.7},
    "venus": {"name": "Venere", "color": "#e8c48b", "radius": 6051.8},
    "earth": {"name": "Terra", "color": "#4da6ff", "radius": 6371.0},
    "mars": {"name": "Marte", "color": "#d06836", "radius": 3389.5},
    "jupiter": {"name": "Giove", "color": "#d8a06a", "radius": 69911.0},
    "saturn": {"name": "Saturno", "color": "#e3cc98", "radius": 58232.0},
    "uranus": {"name": "Urano", "color": "#8fd8d8", "radius": 25362.0},
    "neptune": {"name": "Nettuno", "color": "#4a6ae8", "radius": 24622.0},
    "pluto": {"name": "Plutone", "color": "#b8a08a", "radius": 1188.0},
}
ORDER = ["mercury", "venus", "earth", "mars", "jupiter", "saturn", "uranus", "neptune", "pluto"]

MOONS = {
    "earth": [("Luna", 1737.4)],
    "mars": [("Phobos", 11.3), ("Deimos", 6.2)],
    "jupiter": [("Io", 1821.6), ("Europa", 1560.8), ("Ganimede", 2634.1), ("Callisto", 2410.3)],
    "saturn": [("Mimas", 198), ("Encelado", 252), ("Teti", 531), ("Dione", 561),
               ("Rea", 764), ("Titano", 2574), ("Giapeto", 735)],
    "uranus": [("Miranda", 236), ("Ariel", 579), ("Umbriel", 585), ("Titania", 789), ("Oberon", 761)],
    "neptune": [("Proteo", 210), ("Tritone", 1353), ("Nereide", 170)],
    "pluto": [("Caronte", 606), ("Stige", 8), ("Notte", 19), ("Cerbero", 6), ("Idra", 20.5)],
}

DEG = math.pi / 180.0
J2000_JD = 2451545.0
AU_UNITS = 8.0  # 1 UA in Blender units


# ─────────────────────────────────────────────────────────────────────────────
# orbital math
# ─────────────────────────────────────────────────────────────────────────────

def jd_from_datetime(dt):
    unix = dt.replace(tzinfo=timezone.utc).timestamp()
    return unix / 86400.0 + 2440587.5


def kepler_solve(M, e):
    M = M % (2 * math.pi)
    E = M + e * math.sin(M)
    for _ in range(60):
        dE = (E - e * math.sin(E) - M) / (1 - e * math.cos(E))
        E -= dE
        if abs(dE) < 1e-10:
            break
    return E


def elements_at(key, jd):
    T = (jd - J2000_JD) / 36525.0
    el = ELEMENTS[key]
    val = lambda pair: pair[0] + pair[1] * T
    node = val(el["node"]) * DEG
    peri = val(el["peri"]) * DEG
    return {"a": val(el["a"]), "e": val(el["e"]), "i": val(el["i"]) * DEG,
            "L": val(el["L"]) * DEG, "peri": peri, "node": node, "omega": peri - node}


def planet_pos(jd, key):
    el = elements_at(key, jd)
    M = el["L"] - el["peri"]
    E = kepler_solve(M, el["e"])
    xp = el["a"] * (math.cos(E) - el["e"])
    yp = el["a"] * math.sqrt(1 - el["e"] * el["e"]) * math.sin(E)
    cw, sw = math.cos(el["omega"]), math.sin(el["omega"])
    cO, sO = math.cos(el["node"]), math.sin(el["node"])
    ci, si = math.cos(el["i"]), math.sin(el["i"])
    x = (cw * cO - sw * sO * ci) * xp + (-sw * cO - cw * sO * ci) * yp
    y = (cw * sO + sw * cO * ci) * xp + (-sw * sO + cw * cO * ci) * yp
    z = (sw * si) * xp + (cw * si) * yp
    return Vector((x, y, z))  # AU, ecliptic J2000


def orbit_points(key, n=360):
    el = elements_at(key, J2000_JD)
    pts = []
    cw, sw = math.cos(el["omega"]), math.sin(el["omega"])
    cO, sO = math.cos(el["node"]), math.sin(el["node"])
    ci, si = math.cos(el["i"]), math.sin(el["i"])
    for k in range(n + 1):
        E = k / n * 2 * math.pi
        xp = el["a"] * (math.cos(E) - el["e"])
        yp = el["a"] * math.sqrt(1 - el["e"] * el["e"]) * math.sin(E)
        x = (cw * cO - sw * sO * ci) * xp + (-sw * cO - cw * sO * ci) * yp
        y = (cw * sO + sw * cO * ci) * xp + (-sw * sO + cw * cO * ci) * yp
        z = (sw * si) * xp + (cw * si) * yp
        pts.append(Vector((x * AU_UNITS, y * AU_UNITS, z * AU_UNITS)))
    return pts


# ─────────────────────────────────────────────────────────────────────────────
# Blender helpers
# ─────────────────────────────────────────────────────────────────────────────

def srgb(value):
    value = value.lstrip("#")
    channels = [int(value[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in channels)


def rgba(value, alpha=1.0):
    return (*srgb(value), alpha)


def material(name, color, rough=0.7, metallic=0.0, emission=None, strength=0.0,
             alpha=1.0, noise=0.0, noise_scale=4.0, bands=0.0):
    node = bpy.data.materials.new(name)
    node.use_nodes = True
    bsdf = next(n for n in node.node_tree.nodes if n.type == "BSDF_PRINCIPLED")

    def put(key, value):
        socket = bsdf.inputs.get(key)
        if socket is not None:
            socket.default_value = value

    put("Base Color", rgba(color))
    put("Roughness", rough)
    put("Metallic", metallic)
    put("Alpha", alpha)
    if emission:
        put("Emission Color", rgba(emission))
        put("Emission Strength", strength)
    if alpha < 1.0:
        for attribute, value in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
            try:
                setattr(node, attribute, value)
            except Exception:
                pass
    if noise > 0 and bands <= 0:
        nodes, links = node.node_tree.nodes, node.node_tree.links
        tex = nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = noise_scale
        tex.inputs["Detail"].default_value = 6.0
        tex.inputs["Roughness"].default_value = 0.55
        ramp = nodes.new("ShaderNodeValToRGB")
        dark = tuple(c * (1 - noise) for c in srgb(color))
        ramp.color_ramp.elements[0].color = (*dark, 1.0)
        ramp.color_ramp.elements[1].color = (*srgb(color), 1.0)
        links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    if bands > 0:
        nodes, links = node.node_tree.nodes, node.node_tree.links
        tex = nodes.new("ShaderNodeTexWave")
        tex.wave_type = "BANDS"
        try:
            tex.bands_direction = "Z"
        except Exception:
            pass
        tex.inputs["Scale"].default_value = bands
        tex.inputs["Distortion"].default_value = 6.0
        tex.inputs["Detail"].default_value = 3.0
        ramp = nodes.new("ShaderNodeValToRGB")
        dark = tuple(c * 0.55 for c in srgb(color))
        light = tuple(min(1.0, c * 1.25 + 0.08) for c in srgb(color))
        ramp.color_ramp.elements[0].color = (*dark, 1.0)
        ramp.color_ramp.elements[1].color = (*light, 1.0)
        links.new(tex.outputs["Fac"], ramp.inputs["Fac"])
        links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    return node


def assign(obj, mat):
    obj.data.materials.append(mat)
    return obj


def smooth(obj):
    for polygon in obj.data.polygons:
        polygon.use_smooth = True


def sphere(name, radius, location, mat, segments=32, rings=16):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=radius, segments=segments,
                                        ring_count=rings, location=location)
    obj = bpy.context.object
    obj.name = name
    assign(obj, mat)
    smooth(obj)
    return obj


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def clear_scene():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for collection in (bpy.data.meshes, bpy.data.curves, bpy.data.materials,
                       bpy.data.lights, bpy.data.cameras, bpy.data.images):
        for block in list(collection):
            try:
                if block.users == 0:
                    collection.remove(block)
            except Exception:
                pass


def visual_radius(km):
    return max(0.5, 1.6 * math.pow(km / 6371.0, 0.4))


def orbit_curve(key, color):
    curve = bpy.data.curves.new("orbit-" + key, "CURVE")
    curve.dimensions = "3D"
    spline = curve.splines.new("POLY")
    pts = orbit_points(key)
    spline.points.add(len(pts) - 1)
    for index, p in enumerate(pts):
        spline.points[index].co = (p.x, p.y, p.z, 1.0)
    curve.bevel_depth = 0.05
    obj = bpy.data.objects.new("orbit-" + key, curve)
    bpy.context.collection.objects.link(obj)
    assign(obj, material("orbit-" + key, color, rough=1.0, emission=color, strength=0.6, alpha=0.55))
    return obj


def planet_label(text, parent, offset, cam):
    curve = bpy.data.curves.new("label-" + text, "FONT")
    curve.body = text
    curve.align_x = "CENTER"
    curve.size = 9.0
    curve.align_y = "CENTER"
    obj = bpy.data.objects.new("label-" + text, curve)
    bpy.context.collection.objects.link(obj)
    obj.location = offset
    obj.parent = parent
    obj.data.materials.append(material("label-" + text, "#dfe8ff", emission="#dfe8ff", strength=0.9))
    con = obj.constraints.new("TRACK_TO")
    con.target = cam
    con.track_axis = "TRACK_Z"
    con.up_axis = "UP_Y"
    return obj


# ─────────────────────────────────────────────────────────────────────────────
# scene
# ─────────────────────────────────────────────────────────────────────────────

def build(start_dt, years, render_size=(1600, 900), closeup=False):
    clear_scene()
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = render_size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.fps = 24
    scene.frame_start = 1
    scene.frame_end = max(2, years)
    try:
        scene.eevee.taa_render_samples = 48
    except Exception:
        pass
    try:
        scene.view_settings.view_transform = "AgX"
        scene.view_settings.look = "AgX - Punchy"
    except Exception:
        pass

    world = bpy.data.worlds.new("SolarWorld")
    world.use_nodes = True
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.004, 0.008, 0.03, 1.0)
    bg.inputs[1].default_value = 0.6
    scene.world = world

    # camera
    cam_data = bpy.data.cameras.new("camera")
    cam_data.lens = 35.0 if closeup else 24.0
    cam = bpy.data.objects.new("camera", cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = (0, -180, 260) if closeup else (0, -300, 740)
    look_at(cam, (0, 0, 0))
    scene.camera = cam

    # sun
    sun = sphere("Sole", 8.0 if closeup else 6.0, (0, 0, 0),
                 material("sun", "#ffcf5a", rough=0.3, emission="#ffcf5a", strength=9.0),
                 segments=48, rings=24)
    light_data = bpy.data.lights.new("sun light", "POINT")
    light_data.energy = 120000
    light_data.color = (1.0, 0.86, 0.6)
    light_data.shadow_soft_size = 6.0
    light = bpy.data.objects.new("sun light", light_data)
    bpy.context.collection.objects.link(light)
    light.location = (0, 0, 0)

    fill_data = bpy.data.lights.new("fill", "SUN")
    fill_data.energy = 1.4
    fill_data.color = (0.6, 0.75, 1.0)
    fill = bpy.data.objects.new("fill", fill_data)
    bpy.context.collection.objects.link(fill)
    fill.location = (-300, 260, 420)
    look_at(fill, (0, 0, 0))

    start_jd = jd_from_datetime(start_dt)
    planet_objects = {}

    for key in ORDER:
        info = PLANETS[key]
        radius = visual_radius(info["radius"])
        gas = key in ("jupiter", "saturn", "uranus", "neptune")
        mat = material(key, info["color"], rough=0.75, emission=info["color"],
                       strength=0.18, noise=0.35, noise_scale=3.5 + radius,
                       bands=9.0 if gas else 0.0)
        pos = planet_pos(start_jd, key) * AU_UNITS
        obj = sphere(info["name"], radius, pos, mat)
        planet_objects[key] = obj
        orbit_curve(key, info["color"])

        if key == "saturn":
            bpy.ops.mesh.primitive_torus_add(major_radius=radius * 1.75, minor_radius=radius * 0.35,
                                            major_segments=64, minor_segments=8, location=pos)
            ring = bpy.context.object
            ring.name = "anelli di Saturno"
            ring.scale = (1.0, 1.0, 0.05)
            assign(ring, material("saturn rings", "#e3cc98", rough=0.9, alpha=0.55,
                                  emission="#e3cc98", strength=0.2))
            ring.parent = obj
            ring.matrix_parent_inverse = obj.matrix_world.inverted()

        # moons
        for index, (mname, mradius) in enumerate(MOONS.get(key, [])):
            orbit_r = radius * (2.2 + index * 0.55)
            msize = max(0.06, 0.2 * math.pow(mradius / 1737.4, 0.4) * max(0.7, radius))
            angle = index * 1.7
            moon = sphere(mname, msize,
                          pos + Vector((math.cos(angle) * orbit_r, math.sin(angle) * orbit_r, 0)),
                          material("moon-" + mname, "#cfcfcf", rough=0.9, noise=0.3))
            moon.parent = obj
            moon.matrix_parent_inverse = obj.matrix_world.inverted()

        planet_label(info["name"], obj, Vector((0, 0, radius + 3.0)), cam)

    # animation: one frame per year
    for frame in range(1, years + 1):
        jd = start_jd + (frame - 1) * 365.25
        for key in ORDER:
            obj = planet_objects[key]
            obj.location = planet_pos(jd, key) * AU_UNITS
            obj.keyframe_insert("location", frame=frame)
    try:
        for action in bpy.data.actions:
            for fcurve in action.fcurves:
                for kp in fcurve.keyframe_points:
                    kp.interpolation = "LINEAR"
    except Exception:
        pass
    scene.frame_set(1)
    return scene


def main():
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--date", default=datetime.now(timezone.utc).strftime("%Y-%m-%d"))
    parser.add_argument("--years", type=int, default=120)
    parser.add_argument("--save", default="")
    parser.add_argument("--render", default="")
    parser.add_argument("--render-close", default="")
    parser.add_argument("--width", type=int, default=1600)
    parser.add_argument("--height", type=int, default=900)
    args = parser.parse_args(argv)

    start = datetime.strptime(args.date, "%Y-%m-%d").replace(tzinfo=timezone.utc)
    scene = build(start, args.years, (args.width, args.height))
    print("[solar] built scene for", args.date)

    if args.save:
        os.makedirs(os.path.dirname(os.path.abspath(args.save)), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.save))
        print("[solar] saved", args.save)
    if args.render:
        os.makedirs(os.path.dirname(os.path.abspath(args.render)), exist_ok=True)
        scene.render.filepath = os.path.abspath(args.render)
        scene.frame_set(1)
        bpy.ops.render.render(write_still=True)
        print("[solar] rendered", args.render)
    if args.render_close:
        scene = build(start, args.years, (args.width, args.height), closeup=True)
        os.makedirs(os.path.dirname(os.path.abspath(args.render_close)), exist_ok=True)
        scene.render.filepath = os.path.abspath(args.render_close)
        scene.frame_set(1)
        bpy.ops.render.render(write_still=True)
        print("[solar] rendered", args.render_close)


if __name__ == "__main__":
    main()

"""Render crisp orthographic top-down transparent 2D sprites from all Ember Meridian GLB models.

Orientation convention:
- In Blender, ships/aliens face +Y with dorsal +Z.
- Rotating the top-down orthographic camera by +90 deg around Z maps world +Y (nose)
  to image +X (right) and world +X (starboard) to image +Y (canvas down), matching
  HTML5 Canvas 2D `ctx.rotate(angle)` with zero angular offset!
"""
import math
import os
import bpy
from mathutils import Vector

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MODELS_DIR = os.path.join(BASE_DIR, "assets", "models")
OUT_DIR = os.path.join(BASE_DIR, "assets", "sprites2d")

# (key, relative glb path, pixel size, mode)
SPRITE_SPECS = [
    # Playable ships + drones + P.E.T.
    ("phoenix",            "ships/phoenix.glb",              128, "top"),
    ("liberator",          "ships/liberator.glb",            128, "top"),
    ("piranha",            "ships/piranha.glb",              128, "top"),
    ("vengeance",          "ships/vengeance.glb",            128, "top"),
    ("bigboy",             "ships/bigboy.glb",               128, "top"),
    ("hecate",             "ships/hecate.glb",               128, "top"),
    ("spearhead",          "ships/spearhead.glb",            128, "top"),
    ("goliath",            "ships/goliath.glb",              144, "top"),
    ("aegis",              "ships/aegis.glb",                144, "top"),
    ("citadel",            "ships/citadel.glb",              144, "top"),
    ("drone_iris",         "ships/drone_iris.glb",            64, "top"),
    ("pet10",              "ships/pet10.glb",                 80, "top"),
    # Aliens, Pirates & Bosses
    ("streuner",           "aliens/streuner.glb",            112, "top"),
    ("lordakia",           "aliens/lordakia.glb",            112, "top"),
    ("saimon",             "aliens/saimon.glb",              112, "top"),
    ("mordon",             "aliens/mordon.glb",              128, "top"),
    ("devolarium",         "aliens/devolarium.glb",          128, "top"),
    ("sibelon",            "aliens/sibelon.glb",             128, "top"),
    ("kristallin",         "aliens/kristallin.glb",          112, "top"),
    ("kristallon",         "aliens/kristallon.glb",          144, "top"),
    ("cubikon",            "aliens/cubikon.glb",             144, "top"),
    ("protegit",           "aliens/protegit.glb",             80, "top"),
    ("singularitas",       "aliens/singularitas.glb",        160, "top"),
    ("interceptor",        "aliens/interceptor.glb",         112, "top"),
    ("barracuda",          "aliens/barracuda.glb",           112, "top"),
    ("saboteur",           "aliens/saboteur.glb",            128, "top"),
    ("annihilator",        "aliens/annihilator.glb",         144, "top"),
    ("battleray",          "aliens/battleray.glb",           160, "top"),
    ("umbral_stalker",     "aliens/umbral_stalker.glb",      160, "top"),
    ("umbral_colossus",    "aliens/umbral_colossus.glb",     192, "top"),
    ("rimeshard",          "aliens/rimeshard.glb",           160, "top"),
    ("blacklight_invoke",  "aliens/blacklight_invoke.glb",   160, "top"),
    ("ice_meteoroid",      "aliens/ice_meteoroid.glb",       144, "top"),
    ("emperor_kristallon", "aliens/emperor_kristallon.glb",  160, "top"),
    ("leviathan_head",     "aliens/leviathan_head.glb",      144, "top"),
    ("leviathan_segment",  "aliens/leviathan_segment.glb",   128, "top"),
    # Structures & Props
    ("station",            "structures/station.glb",         192, "top"),
    ("portal",             "structures/portal.glb",          160, "top"),
    ("cbs_station",        "structures/cbs_station.glb",     160, "top"),
    ("spaceball",          "structures/spaceball.glb",        96, "top"),
    ("beacon",             "structures/beacon.glb",          112, "top"),
    ("dreadnought_titan",  "structures/dreadnought_titan.glb", 256, "top"),
    ("dreadnought_node",   "structures/dreadnought_node.glb", 96, "top"),
    ("bonus_box",          "props/bonus_box.glb",             64, "top"),
    ("cargo_box",          "props/cargo_box.glb",             64, "top"),
    ("repair_pod",         "vfx/repair_pod.glb",              96, "top"),
]

PLANET_SPECS = [
    ("planet_earth",  (0.06, 0.24, 0.62), (0.14, 0.48, 0.26), (0.35, 0.72, 1.00), False, 5.2),
    ("planet_mars",   (0.56, 0.16, 0.08), (0.82, 0.36, 0.14), (1.00, 0.48, 0.22), False, 6.8),
    ("planet_venus",  (0.14, 0.44, 0.26), (0.64, 0.76, 0.24), (0.45, 0.95, 0.52), True,  4.4),
    ("planet_nebula", (0.24, 0.10, 0.48), (0.16, 0.56, 0.84), (0.78, 0.42, 1.00), True,  3.8),
]


def _reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def _setup_cycles(size, samples=16, exposure=-0.15):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 2
    scene.render.resolution_x = size
    scene.render.resolution_y = size
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 90
    scene.render.film_transparent = True
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = exposure

    world = bpy.data.worlds.new("SpriteWorld")
    scene.world = world
    if world.node_tree:
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs[0].default_value = (0.08, 0.12, 0.22, 1.0)
            bg.inputs[1].default_value = 0.45


def _tame_emissions():
    """Prevent overbright emissive materials from blowing out to solid white in 2D sprites."""
    for mat in bpy.data.materials:
        if not mat.node_tree:
            continue
        for node in mat.node_tree.nodes:
            if node.type == "BSDF_PRINCIPLED":
                es = node.inputs.get("Emission Strength")
                if es and es.default_value > 1.35:
                    es.default_value = 1.35
            elif node.type == "EMISSION":
                st = node.inputs.get("Strength")
                if st and st.default_value > 1.35:
                    st.default_value = 1.35


def _add_area_light(name, loc, target, energy, color, size=6.0):
    ld = bpy.data.lights.new(name=name, type="AREA")
    ld.energy = energy
    ld.color = color
    ld.size = size
    obj = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def _compute_world_bounds():
    bpy.context.view_layer.update()
    xs, ys, zs = [], [], []
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        for corner in obj.bound_box:
            w = obj.matrix_world @ Vector(corner)
            xs.append(w.x)
            ys.append(w.y)
            zs.append(w.z)
    if not xs:
        return Vector((0, 0, 0)), Vector((2, 2, 2))
    mn = Vector((min(xs), min(ys), min(zs)))
    mx = Vector((max(xs), max(ys), max(zs)))
    return (mn + mx) * 0.5, mx - mn


def render_sprite(key, rel_glb, size):
    glb_path = os.path.join(MODELS_DIR, rel_glb)
    if not os.path.exists(glb_path):
        print(f"[sprites2d] SKIP missing {glb_path}")
        return
    _reset_scene()
    _setup_cycles(size, samples=16 if size <= 160 else 20, exposure=-0.12)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    _tame_emissions()

    center, span = _compute_world_bounds()
    max_xy = max(span.x, span.y, 0.5)

    cd = bpy.data.cameras.new("OrthoCam")
    cam = bpy.data.objects.new("OrthoCam", cd)
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam

    cd.type = "ORTHO"
    cd.ortho_scale = max_xy * 1.15
    z_cam = center.z + max(span.z, 2.0) + max_xy * 2.2
    cam.location = (center.x, center.y, z_cam)
    # Rotate +90 deg around Z so Blender +Y (ship nose) points to image +X (right)!
    cam.rotation_euler = (0.0, 0.0, math.pi / 2.0)

    # Studio metallic top-down lighting with crisp specular contrast
    s2 = max(1.0, (max_xy / 2.6) ** 2)
    d = max(4.0, max_xy * 2.2)
    _add_area_light("KeyTop",  center + Vector((-d * 0.60, d * 0.75, d * 1.35)), center, 440 * s2, (0.98, 0.99, 1.0), size=d * 0.9)
    _add_area_light("FillRim", center + Vector((d * 0.95, -d * 0.55, d * 0.75)), center, 210 * s2, (0.48, 0.78, 1.0), size=d * 1.0)
    _add_area_light("BackRim", center + Vector((0.0, -d * 1.25, d * 0.55)), center, 160 * s2, (1.0, 0.80, 0.52), size=d * 0.8)

    out_path = os.path.join(OUT_DIR, f"{key}.png")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def render_planet(key, col_a, col_b, rim_col, has_ring, noise_scale):
    """Render high-detail smooth procedural parallax space planets."""
    _reset_scene()
    _setup_cycles(256, samples=24, exposure=-0.1)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=1.0, location=(0, 0, 0))
    sphere = bpy.context.active_object
    sphere.data.polygons.foreach_set("use_smooth", [True] * len(sphere.data.polygons))

    mat = bpy.data.materials.new(f"Mat_{key}")
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Metallic"].default_value = 0.05

    texcoord = nt.nodes.new("ShaderNodeTexCoord")
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 8.0
    noise.inputs["Roughness"].default_value = 0.58
    noise.inputs["Distortion"].default_value = 0.85

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.36
    ramp.color_ramp.elements[0].color = (*col_a, 1.0)
    ramp.color_ramp.elements[1].position = 0.64
    ramp.color_ramp.elements[1].color = (*col_b, 1.0)

    # Atmospheric Fresnel rim glow (planet halo)
    lw = nt.nodes.new("ShaderNodeLayerWeight")
    lw.inputs["Blend"].default_value = 0.38
    rim_mix = nt.nodes.new("ShaderNodeMix")
    rim_mix.data_type = "RGBA"
    rim_mix.inputs["B"].default_value = (*rim_col, 1.0)

    nt.links.new(texcoord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(lw.outputs["Facing"], rim_mix.inputs["Factor"])
    nt.links.new(ramp.outputs["Color"], rim_mix.inputs["A"])
    nt.links.new(rim_mix.outputs["Result"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 0.32
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    sphere.data.materials.append(mat)

    ortho_scale = 2.35
    if has_ring:
        bpy.ops.mesh.primitive_torus_add(
            major_segments=64, minor_segments=12,
            major_radius=1.48, minor_radius=0.14,
            location=(0, 0, 0),
        )
        ring = bpy.context.active_object
        ring.scale = (1.0, 1.0, 0.08)
        ring.rotation_euler = (0.48, -0.25, 0.2)
        ring.data.polygons.foreach_set("use_smooth", [True] * len(ring.data.polygons))
        rmat = bpy.data.materials.new(f"MatRing_{key}")
        rnt = rmat.node_tree
        rbsdf = rnt.nodes.get("Principled BSDF")
        rbsdf.inputs["Base Color"].default_value = (*rim_col, 1.0)
        rbsdf.inputs["Alpha"].default_value = 0.55
        rbsdf.inputs["Roughness"].default_value = 0.4
        rbsdf.inputs["Emission Color"].default_value = (*rim_col, 1.0)
        rbsdf.inputs["Emission Strength"].default_value = 0.35
        ring.data.materials.append(rmat)
        ortho_scale = 3.45

    cd = bpy.data.cameras.new("PlanetCam")
    cd.type = "ORTHO"
    cd.ortho_scale = ortho_scale
    cam = bpy.data.objects.new("PlanetCam", cd)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = (0.0, -4.5, 1.2)
    cam.rotation_euler = (Vector((0, 0, 0)) - cam.location).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam

    # Dramatic crescent sun + subtle opposite atmospheric bounce
    _add_area_light("Sun", (4.5, -2.5, 3.2), (0, 0, 0), 920, (1.0, 0.96, 0.90), size=2.4)
    _add_area_light("AtmosBounce", (-4.2, -1.8, -1.5), (0, 0, 0), 85, rim_col, size=4.0)

    out_path = os.path.join(OUT_DIR, f"{key}.png")
    bpy.context.scene.render.filepath = out_path
    bpy.ops.render.render(write_still=True)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for key, rel_glb, size, _mode in SPRITE_SPECS:
        render_sprite(key, rel_glb, size)
    for key, col_a, col_b, rim_col, has_ring, nscale in PLANET_SPECS:
        render_planet(key, col_a, col_b, rim_col, has_ring, nscale)
    print(f"[sprites2d] Rendered {len(SPRITE_SPECS)} sprites + {len(PLANET_SPECS)} planets -> {OUT_DIR}")


if __name__ == "__main__":
    main()

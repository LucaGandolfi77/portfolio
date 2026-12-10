import math
import os
import random
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_eevee, make_mat, make_toon_mat, add_ink_outline,
    hex_to_rgba, add_persp_camera, add_ortho_camera, add_three_point_lights
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "assets", "stages"))

STAGES = [
    {"id": "shore",  "sky_top": "#1c2d5e", "sky_bot": "#f29a6b", "far": "#5c4d7a", "near": "#3a4566", "plat": "#9a7248", "accent": "#ffd97d", "kind": "shore"},
    {"id": "prison", "sky_top": "#091c1c", "sky_bot": "#184e42", "far": "#143832", "near": "#0c2422", "plat": "#3d544c", "accent": "#6bf2a8", "kind": "prison"},
    {"id": "dock",   "sky_top": "#2b5b9e", "sky_bot": "#9fd8f5", "far": "#4e7094", "near": "#2b4666", "plat": "#586f85", "accent": "#ffffff", "kind": "dock"},
    {"id": "market", "sky_top": "#492b66", "sky_bot": "#e89860", "far": "#6a4c85", "near": "#3c2956", "plat": "#a67b52", "accent": "#ffd97d", "kind": "market"},
    {"id": "forge",  "sky_top": "#1f0c10", "sky_bot": "#a8331c", "far": "#591d18", "near": "#2e1214", "plat": "#52322b", "accent": "#ff8c3a", "kind": "forge"},
    {"id": "sky",    "sky_top": "#23438f", "sky_bot": "#bfe3ff", "far": "#7595c9", "near": "#44639c", "plat": "#7a95bd", "accent": "#ffffff", "kind": "sky"},
    {"id": "frozen", "sky_top": "#1e3a59", "sky_bot": "#bfe3f2", "far": "#5f88a8", "near": "#355575", "plat": "#76b0cf", "accent": "#a6e8ff", "kind": "frozen"},
    {"id": "ruins",  "sky_top": "#16202e", "sky_bot": "#6e807b", "far": "#405056", "near": "#243038", "plat": "#686954", "accent": "#d8e6a3", "kind": "ruins"},
]


def setup_world_sky(sky_top, sky_bot):
    world = bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    tex = nt.nodes.new("ShaderNodeTexCoord")

    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = hex_to_rgba(sky_bot)
    ramp.color_ramp.elements[1].position = 0.58
    ramp.color_ramp.elements[1].color = hex_to_rgba(sky_top)

    nt.links.new(tex.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def add_stage_lights(accent):
    sun_data = bpy.data.lights.new("Sun", type='SUN')
    sun_data.energy = 3.5
    sun_data.color = hex_to_rgba(accent)[:3]
    sun_obj = bpy.data.objects.new("Sun", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(52), math.radians(15), math.radians(-25))


def build_midground_objects(st):
    rng = random.Random(hash(st["id"]) & 0xffffffff)
    far_mat = make_toon_mat("Far", st["far"])
    near_mat = make_toon_mat("Near", st["near"])
    acc_mat = make_mat("Acc", st["accent"], roughness=0.2, emission=2.0)
    kind = st["kind"]

    for i in range(13):
        x = -21 + i * 3.5 + rng.uniform(-0.7, 0.7)
        y = rng.uniform(10, 22)
        h = rng.uniform(2.6, 7.8)
        if kind == "shore":
            bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=rng.uniform(1.8, 3.2), radius2=0.35, depth=h, location=(x, y, h * 0.35 - 1.0))
            o = bpy.context.active_object
            o.data.materials.append(far_mat if y > 16 else near_mat)
            add_ink_outline(o, 0.06)
        elif kind == "prison":
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.4 - 1.0))
            o = bpy.context.active_object
            o.scale = (2.2, 2.2, h)
            o.data.materials.append(near_mat)
            add_ink_outline(o, 0.05)
            bpy.ops.mesh.primitive_cube_add(size=0.5, location=(x, y - 1.15, h * 0.5))
            w = bpy.context.active_object
            w.scale = (0.9, 0.2, 0.5)
            w.data.materials.append(acc_mat)
        elif kind == "forge":
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=2.9, radius2=0.9, depth=h, location=(x, y, h * 0.35 - 1.0))
            o = bpy.context.active_object
            o.data.materials.append(near_mat)
            add_ink_outline(o, 0.06)
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.55, depth=0.6, location=(x, y, h * 0.7 - 0.8))
            bpy.context.active_object.data.materials.append(acc_mat)
        elif kind == "sky":
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rng.uniform(1.6, 2.9), location=(x, y, rng.uniform(0.5, 5.2)))
            c = bpy.context.active_object
            c.scale = (1.85, 1.0, 0.65)
            c.data.materials.append(acc_mat if i % 3 == 0 else far_mat)
        elif kind == "frozen":
            bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=rng.uniform(1.4, 2.6), radius2=0.1, depth=h * 1.15, location=(x, y, h * 0.4 - 1.0), rotation=(0, 0, rng.uniform(0, 3)))
            o = bpy.context.active_object
            o.data.materials.append(acc_mat if i % 2 == 0 else far_mat)
            add_ink_outline(o, 0.05)
        elif kind == "ruins":
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.55, depth=h, location=(x, y, h * 0.4 - 1.0))
            o = bpy.context.active_object
            o.data.materials.append(near_mat)
            add_ink_outline(o, 0.04)
            if i % 2 == 0:
                bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.85 - 1.0))
                cap = bpy.context.active_object
                cap.scale = (1.9, 1.2, 0.4)
                cap.data.materials.append(far_mat)
                add_ink_outline(cap, 0.04)
        else:  # dock / market
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.35 - 1.0))
            o = bpy.context.active_object
            o.scale = (2.0, 1.6, h * 0.7)
            o.data.materials.append(near_mat)
            add_ink_outline(o, 0.05)
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.75, radius2=0.1, depth=1.4, location=(x, y, h * 0.7 - 0.3), rotation=(0, 0, math.radians(45)))
            r = bpy.context.active_object
            r.data.materials.append(far_mat)
            add_ink_outline(r, 0.05)


def render_stage_layers(st):
    os.makedirs(OUT_DIR, exist_ok=True)

    # 1. Sky + Sea + Celestial Orb (Layer 0)
    clear_scene()
    scene = setup_eevee(samples=12, transparent=False)
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    setup_world_sky(st["sky_top"], st["sky_bot"])
    add_persp_camera(loc=(0, -16, 2.8), target=(0, 8, 2.2), lens=32)
    add_stage_lights(st["accent"])

    sun_x = 6.5 if st["kind"] in ("prison", "forge") else -6.5
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=2.5, location=(sun_x, 26, 7.6))
    orb = bpy.context.active_object
    orb.data.materials.append(make_mat("Celestial", st["accent"], roughness=0.2, emission=3.2))

    bpy.ops.mesh.primitive_plane_add(size=90, location=(0, 18, -1.2))
    sea = bpy.context.active_object
    sea.data.materials.append(make_mat("Sea", st["near"], roughness=0.26, metallic=0.35))

    scene.render.filepath = os.path.join(OUT_DIR, f"{st['id']}_sky.png")
    bpy.ops.render.render(write_still=True)

    # 2. Transparent 3D Midground Silhouette Layer (Layer 1 — parallax!)
    clear_scene()
    scene = setup_eevee(samples=12, transparent=True)
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    add_persp_camera(loc=(0, -16, 2.8), target=(0, 8, 2.2), lens=32)
    add_stage_lights(st["accent"])
    build_midground_objects(st)
    scene.render.filepath = os.path.join(OUT_DIR, f"{st['id']}_mid.png")
    bpy.ops.render.render(write_still=True)

    # 3. 3D Themed Floating Platform Slab (256x48 transparent PNG!)
    clear_scene()
    scene = setup_eevee(samples=12, transparent=True)
    scene.render.resolution_x = 256
    scene.render.resolution_y = 48
    add_three_point_lights(key_energy=420.0, fill_energy=220.0, rim_energy=320.0)
    add_ortho_camera(loc=(0, -5.0, 0.2), ortho_scale=4.2, rot=(math.radians(84), 0, 0))

    p_mat = make_toon_mat("PlatMain", st["plat"])
    trim_mat = make_mat("PlatAccent", st["accent"], roughness=0.25, emission=1.4)
    dark_mat = make_toon_mat("PlatUnder", st["near"])

    # Main slab
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.12))
    slab = bpy.context.active_object
    slab.scale = (3.8, 0.85, 0.24)
    slab.data.materials.append(p_mat)
    add_ink_outline(slab, 0.03)

    # Underside girder
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, -0.08))
    under = bpy.context.active_object
    under.scale = (3.2, 0.65, 0.22)
    under.data.materials.append(dark_mat)
    add_ink_outline(under, 0.03)

    # Glowing side caps / rivets
    for sx in (-1.85, 1.85):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(sx, -0.1, 0.12))
        cap = bpy.context.active_object
        cap.scale = (0.24, 0.92, 0.28)
        cap.data.materials.append(trim_mat)
        add_ink_outline(cap, 0.025)

    # Top glowing highlight strip
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, -0.1, 0.24))
    top = bpy.context.active_object
    top.scale = (3.7, 0.72, 0.05)
    top.data.materials.append(trim_mat)

    scene.render.filepath = os.path.join(OUT_DIR, f"{st['id']}_platform.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    for st in STAGES:
        render_stage_layers(st)
        print("Rendered 3D parallax + platform for stage:", st["id"])
    print("All 8 multi-layer Blender stages complete!")

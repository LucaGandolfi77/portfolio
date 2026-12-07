import math
import os
import random
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common import clear_scene, setup_eevee, make_mat, hex_to_rgba, add_persp_camera

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "assets", "stages"))

STAGES = [
    {"id": "shore", "sky_top": "#1c2d5e", "sky_bot": "#f29a6b", "far": "#5c4d7a", "near": "#3a4566", "accent": "#ffd97d", "kind": "shore"},
    {"id": "prison", "sky_top": "#091c1c", "sky_bot": "#184e42", "far": "#143832", "near": "#0c2422", "accent": "#6bf2a8", "kind": "prison"},
    {"id": "dock", "sky_top": "#2b5b9e", "sky_bot": "#9fd8f5", "far": "#4e7094", "near": "#2b4666", "accent": "#ffffff", "kind": "dock"},
    {"id": "market", "sky_top": "#492b66", "sky_bot": "#e89860", "far": "#6a4c85", "near": "#3c2956", "accent": "#ffd97d", "kind": "market"},
    {"id": "forge", "sky_top": "#1f0c10", "sky_bot": "#a8331c", "far": "#591d18", "near": "#2e1214", "accent": "#ff8c3a", "kind": "forge"},
    {"id": "sky", "sky_top": "#23438f", "sky_bot": "#bfe3ff", "far": "#7595c9", "near": "#44639c", "accent": "#ffffff", "kind": "sky"},
    {"id": "frozen", "sky_top": "#1e3a59", "sky_bot": "#bfe3f2", "far": "#5f88a8", "near": "#355575", "accent": "#a6e8ff", "kind": "frozen"},
    {"id": "ruins", "sky_top": "#16202e", "sky_bot": "#6e807b", "far": "#405056", "near": "#243038", "accent": "#d8e6a3", "kind": "ruins"},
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
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = hex_to_rgba(sky_top)

    nt.links.new(tex.outputs["Generated"], sep.inputs["Vector"])
    nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])


def render_stage(st):
    clear_scene()
    scene = setup_eevee(samples=16, transparent=False)
    scene.render.resolution_x = 960
    scene.render.resolution_y = 540
    setup_world_sky(st["sky_top"], st["sky_bot"])
    add_persp_camera(loc=(0, -16, 2.8), target=(0, 8, 2.2), lens=32)

    # Sun / Moon directional + glowing orb
    sun_data = bpy.data.lights.new("Sun", type='SUN')
    sun_data.energy = 3.2
    sun_data.color = hex_to_rgba(st["accent"])[:3]
    sun_obj = bpy.data.objects.new("Sun", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (math.radians(55), math.radians(15), math.radians(-25))

    # Glowing celestial body in background
    sun_x = 6.5 if st["kind"] in ("prison", "forge") else -6.5
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=2.4, location=(sun_x, 26, 7.5))
    orb = bpy.context.active_object
    orb.data.materials.append(make_mat("Celestial", st["accent"], roughness=0.2, emission=3.0))

    # Distant sea / floor plane
    bpy.ops.mesh.primitive_plane_add(size=80, location=(0, 18, -1.2))
    sea = bpy.context.active_object
    sea.data.materials.append(make_mat("Sea", st["near"], roughness=0.28, metallic=0.35))

    rng = random.Random(hash(st["id"]) & 0xffffffff)
    far_mat = make_mat("Far", st["far"], roughness=0.75)
    near_mat = make_mat("Near", st["near"], roughness=0.6)
    acc_mat = make_mat("Acc", st["accent"], roughness=0.25, emission=1.6)

    kind = st["kind"]
    # Far silhouettes + Near scenic 3D props
    for i in range(11):
        x = -18 + i * 3.6 + rng.uniform(-0.8, 0.8)
        y = rng.uniform(10, 22)
        h = rng.uniform(2.5, 7.5)
        if kind == "shore":
            bpy.ops.mesh.primitive_cone_add(vertices=7, radius1=rng.uniform(1.8, 3.2), radius2=0.3, depth=h, location=(x, y, h * 0.35 - 1.0))
            bpy.context.active_object.data.materials.append(far_mat if y > 16 else near_mat)
        elif kind == "prison":
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.4 - 1.0))
            o = bpy.context.active_object
            o.scale = (2.2, 2.2, h)
            o.data.materials.append(near_mat)
            bpy.ops.mesh.primitive_cube_add(size=0.5, location=(x, y - 1.15, h * 0.5))
            w = bpy.context.active_object
            w.scale = (0.9, 0.2, 0.5)
            w.data.materials.append(acc_mat)
        elif kind == "forge":
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=2.8, radius2=0.9, depth=h, location=(x, y, h * 0.35 - 1.0))
            bpy.context.active_object.data.materials.append(near_mat)
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.5, depth=0.6, location=(x, y, h * 0.7 - 0.8))
            bpy.context.active_object.data.materials.append(acc_mat)
        elif kind == "sky":
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=rng.uniform(1.5, 2.8), location=(x, y, rng.uniform(0.5, 5.0)))
            c = bpy.context.active_object
            c.scale = (1.8, 1.0, 0.65)
            c.data.materials.append(acc_mat if i % 3 == 0 else far_mat)
        elif kind == "frozen":
            bpy.ops.mesh.primitive_cone_add(vertices=5, radius1=rng.uniform(1.4, 2.5), radius2=0.1, depth=h * 1.1, location=(x, y, h * 0.4 - 1.0), rotation=(0, 0, rng.uniform(0, 3)))
            bpy.context.active_object.data.materials.append(acc_mat if i % 2 == 0 else far_mat)
        elif kind == "ruins":
            bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.55, depth=h, location=(x, y, h * 0.4 - 1.0))
            bpy.context.active_object.data.materials.append(near_mat)
            if i % 2 == 0:
                bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.85 - 1.0))
                cap = bpy.context.active_object
                cap.scale = (1.9, 1.2, 0.4)
                cap.data.materials.append(far_mat)
        else:  # dock / market
            bpy.ops.mesh.primitive_cube_add(size=1.0, location=(x, y, h * 0.35 - 1.0))
            o = bpy.context.active_object
            o.scale = (2.0, 1.6, h * 0.7)
            o.data.materials.append(near_mat)
            bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.7, radius2=0.1, depth=1.4, location=(x, y, h * 0.7 - 0.3), rotation=(0, 0, math.radians(45)))
            bpy.context.active_object.data.materials.append(far_mat)

    os.makedirs(OUT_DIR, exist_ok=True)
    scene.render.filepath = os.path.join(OUT_DIR, f"{st['id']}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    for st in STAGES:
        render_stage(st)
    print("Rendered all 8 Blender stage backdrops to", OUT_DIR)

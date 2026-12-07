import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_eevee, make_mat, add_three_point_lights, add_persp_camera
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "assets", "items"))


def render_item(name, build_fn):
    clear_scene()
    scene = setup_eevee(samples=16, transparent=True)
    scene.render.resolution_x = 96
    scene.render.resolution_y = 96
    add_three_point_lights(key_energy=5.0, fill_energy=2.0, rim_energy=4.0)
    add_persp_camera(loc=(0.0, -3.2, 0.8), target=(0, 0, 0), lens=45)
    build_fn()
    os.makedirs(OUT_DIR, exist_ok=True)
    scene.render.filepath = os.path.join(OUT_DIR, f"{name}.png")
    bpy.ops.render.render(write_still=True)


def build_smash_ball():
    # Glowing core sphere
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.68, location=(0, 0, 0))
    sphere = bpy.context.active_object
    sphere.data.materials.append(make_mat("Core", "#ffea70", roughness=0.15, metallic=0.2, emission=2.4))

    # Crossing Smash-style bands (vertical thick, horizontal thin, offset)
    band_mat = make_mat("Band", "#1b1f3b", roughness=0.25, metallic=0.8)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.69, minor_radius=0.075, location=(-0.15, 0, 0), rotation=(0, math.radians(90), 0))
    b1 = bpy.context.active_object
    b1.data.materials.append(band_mat)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.69, minor_radius=0.045, location=(0, 0, -0.15), rotation=(0, 0, 0))
    b2 = bpy.context.active_object
    b2.data.materials.append(band_mat)

    # Outer rainbow-cyan halo ring
    bpy.ops.mesh.primitive_torus_add(major_radius=0.86, minor_radius=0.028, location=(0, 0, 0), rotation=(math.radians(72), math.radians(20), 0))
    halo = bpy.context.active_object
    halo.data.materials.append(make_mat("Halo", "#5fd6e8", roughness=0.1, emission=3.5))


def build_crate():
    bpy.ops.mesh.primitive_cube_add(size=1.05, location=(0, 0, 0), rotation=(0, 0, math.radians(22)))
    box = bpy.context.active_object
    box.data.materials.append(make_mat("Wood", "#9b6434", roughness=0.65))

    iron = make_mat("Iron", "#4b5568", roughness=0.35, metallic=0.85)
    for z in (-0.38, 0.38):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z), rotation=(0, 0, math.radians(22)))
        band = bpy.context.active_object
        band.scale = (1.10, 1.10, 0.14)
        band.data.materials.append(iron)

    # Diagonal brace
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0), rotation=(math.radians(45), 0, math.radians(22)))
    brace = bpy.context.active_object
    brace.scale = (1.08, 0.14, 1.25)
    brace.data.materials.append(make_mat("Brace", "#c78b4b", roughness=0.55))


def build_bomb():
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.62, location=(0, 0, -0.05))
    body = bpy.context.active_object
    body.data.materials.append(make_mat("BombBody", "#181d29", roughness=0.22, metallic=0.65))

    # Fuse cap
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.18, depth=0.18, location=(0, 0, 0.56))
    cap = bpy.context.active_object
    cap.data.materials.append(make_mat("Cap", "#8d99ae", roughness=0.3, metallic=0.85))

    # Glowing eyes
    eye_mat = make_mat("Eye", "#ffffff", roughness=0.1, emission=1.8)
    for sx in (-0.18, 0.18):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.09, location=(sx, -0.56, 0.05))
        e = bpy.context.active_object
        e.scale = (0.8, 0.4, 1.3)
        e.data.materials.append(eye_mat)

    # Spark at fuse tip
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.16, location=(0.15, 0, 0.80))
    spark = bpy.context.active_object
    spark.data.materials.append(make_mat("Spark", "#ff7b29", roughness=0.1, emission=4.5))


def build_heart():
    heart_mat = make_mat("Heart", "#ef233c", roughness=0.18, metallic=0.1, emission=0.8)
    for sx in (-0.28, 0.28):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.36, location=(sx, 0, 0.2))
        s = bpy.context.active_object
        s.data.materials.append(heart_mat)
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.61, radius2=0.02, depth=0.78, location=(0, 0, -0.22), rotation=(math.radians(180), 0, 0))
    c = bpy.context.active_object
    c.scale = (1.0, 0.65, 1.0)
    c.data.materials.append(heart_mat)


def build_energy():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.55, location=(0, 0, 0), rotation=(math.radians(25), math.radians(15), 0))
    crystal = bpy.context.active_object
    crystal.scale = (0.75, 0.75, 1.25)
    crystal.data.materials.append(make_mat("Crystal", "#38e8ff", roughness=0.1, metallic=0.15, emission=2.8))

    bpy.ops.mesh.primitive_torus_add(major_radius=0.72, minor_radius=0.035, location=(0, 0, 0), rotation=(math.radians(65), math.radians(-20), 0))
    ring = bpy.context.active_object
    ring.data.materials.append(make_mat("Ring", "#f7d34a", roughness=0.2, emission=2.2))


if __name__ == "__main__":
    render_item("smash_ball", build_smash_ball)
    render_item("crate", build_crate)
    render_item("bomb", build_bomb)
    render_item("heart", build_heart)
    render_item("energy", build_energy)
    print("Rendered all 5 Smash Brawl items to", OUT_DIR)

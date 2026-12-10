import math
import os
import sys
import tempfile
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_eevee, make_mat, make_toon_mat, add_ink_outline,
    add_three_point_lights, add_persp_camera, render_to_array, save_rgba_array, pack_strip
)

OUT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, "..", "public", "assets", "items"))


def make_pivot(name):
    emp = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(emp)
    return emp


def render_animated_item(name, build_fn, animate_fn, frames_count=6, tmp_dir="/tmp"):
    clear_scene()
    scene = setup_eevee(samples=14, transparent=True)
    scene.render.resolution_x = 96
    scene.render.resolution_y = 96
    add_three_point_lights(key_energy=480.0, fill_energy=240.0, rim_energy=380.0)
    add_persp_camera(loc=(0.0, -3.25, 0.78), target=(0, 0, 0), lens=45)

    rig = build_fn()
    os.makedirs(OUT_DIR, exist_ok=True)
    tmp_path = os.path.join(tmp_dir, f"{name}.png")
    frames = []
    for i in range(frames_count):
        t = i / frames_count
        animate_fn(rig, t)
        arr = render_to_array(scene, tmp_path)
        frames.append(arr)
        if i == 0:
            # Also save static single frame for fallback/icon
            save_rgba_array(arr, os.path.join(OUT_DIR, f"{name}.png"))

    strip = pack_strip(frames)
    save_rgba_array(strip, os.path.join(OUT_DIR, f"{name}_strip.png"))


def build_smash_ball():
    root = make_pivot("Root")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=20, radius=0.66, location=(0, 0, 0))
    sphere = bpy.context.active_object
    sphere.data.materials.append(make_mat("Core", "#ffea70", roughness=0.12, metallic=0.15, emission=2.6))
    sphere.parent = root

    band_mat = make_mat("Band", "#161a33", roughness=0.22, metallic=0.85)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.67, minor_radius=0.075, location=(-0.15, 0, 0), rotation=(0, math.radians(90), 0))
    b1 = bpy.context.active_object
    b1.data.materials.append(band_mat)
    b1.parent = root

    bpy.ops.mesh.primitive_torus_add(major_radius=0.67, minor_radius=0.045, location=(0, 0, -0.15), rotation=(0, 0, 0))
    b2 = bpy.context.active_object
    b2.data.materials.append(band_mat)
    b2.parent = root

    bpy.ops.mesh.primitive_torus_add(major_radius=0.88, minor_radius=0.032, location=(0, 0, 0), rotation=(math.radians(72), math.radians(20), 0))
    halo = bpy.context.active_object
    halo.data.materials.append(make_mat("Halo", "#5fd6e8", roughness=0.1, emission=3.8))
    return {"root": root, "halo": halo}


def anim_smash_ball(rig, t):
    rig["root"].rotation_euler = (math.sin(t * math.tau) * 0.25, math.cos(t * math.tau) * 0.2, t * math.tau)
    rig["halo"].rotation_euler = (math.radians(72) + math.sin(t * math.tau) * 0.35, -t * math.tau, 0)


def build_crate():
    root = make_pivot("Root")
    bpy.ops.mesh.primitive_cube_add(size=1.05, location=(0, 0, 0), rotation=(0, 0, math.radians(22)))
    box = bpy.context.active_object
    box.data.materials.append(make_toon_mat("Wood", "#a86c38"))
    add_ink_outline(box, 0.03)
    box.parent = root

    iron = make_mat("Iron", "#4b5568", roughness=0.35, metallic=0.85)
    for z in (-0.38, 0.38):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, z), rotation=(0, 0, math.radians(22)))
        band = bpy.context.active_object
        band.scale = (1.10, 1.10, 0.14)
        band.data.materials.append(iron)
        band.parent = root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0), rotation=(math.radians(45), 0, math.radians(22)))
    brace = bpy.context.active_object
    brace.scale = (1.08, 0.14, 1.25)
    brace.data.materials.append(make_toon_mat("Brace", "#d19352"))
    brace.parent = root
    return {"root": root}


def anim_crate(rig, t):
    rig["root"].rotation_euler = (0, 0, math.sin(t * math.tau) * 0.08)


def build_bomb():
    root = make_pivot("Root")
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.58, location=(0, 0, 0.02))
    body = bpy.context.active_object
    body.data.materials.append(make_mat("BombBody", "#181d29", roughness=0.2, metallic=0.65))
    add_ink_outline(body, 0.028)
    body.parent = root

    # Brass wind-up key on back
    key_mat = make_mat("Key", "#f4c542", roughness=0.25, metallic=0.8)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.20, minor_radius=0.05, location=(0, 0.65, 0.05), rotation=(math.radians(90), 0, 0))
    key = bpy.context.active_object
    key.data.materials.append(key_mat)
    key.parent = root

    # Little yellow feet for Bob-omb waddle!
    foot_mat = make_toon_mat("Foot", "#f4b942")
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-0.22, -0.05, -0.58))
    fl = bpy.context.active_object
    fl.scale = (0.24, 0.34, 0.16)
    fl.data.materials.append(foot_mat)
    add_ink_outline(fl, 0.025)
    fl.parent = root

    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.22, -0.05, -0.58))
    fr = bpy.context.active_object
    fr.scale = (0.24, 0.34, 0.16)
    fr.data.materials.append(foot_mat)
    add_ink_outline(fr, 0.025)
    fr.parent = root

    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.17, depth=0.18, location=(0, 0, 0.60))
    cap = bpy.context.active_object
    cap.data.materials.append(make_mat("Cap", "#8d99ae", roughness=0.3, metallic=0.85))
    cap.parent = root

    eye_mat = make_mat("Eye", "#ffffff", roughness=0.1, emission=2.0)
    for sx in (-0.17, 0.17):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12, ring_count=8, radius=0.09, location=(sx, -0.53, 0.10))
        e = bpy.context.active_object
        e.scale = (0.8, 0.4, 1.35)
        e.data.materials.append(eye_mat)
        e.parent = root

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.17, location=(0.14, 0, 0.84))
    spark = bpy.context.active_object
    spark.data.materials.append(make_mat("Spark", "#ff7b29", roughness=0.1, emission=5.0))
    spark.parent = root
    return {"root": root, "fl": fl, "fr": fr, "spark": spark, "key": key}


def anim_bomb(rig, t):
    s = math.sin(t * math.tau)
    rig["root"].rotation_euler = (0, s * 0.16, 0)
    rig["fl"].location.y = -0.05 + s * 0.16
    rig["fr"].location.y = -0.05 - s * 0.16
    sc = 0.85 + abs(math.cos(t * math.tau * 2)) * 0.55
    rig["spark"].scale = (sc, sc, sc)
    rig["key"].rotation_euler = (math.radians(90), t * math.tau, 0)


def build_heart():
    root = make_pivot("Root")
    heart_mat = make_toon_mat("Heart", "#ef233c", emission=0.3)
    for sx in (-0.28, 0.28):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.36, location=(sx, 0, 0.2))
        s = bpy.context.active_object
        s.data.materials.append(heart_mat)
        add_ink_outline(s, 0.025)
        s.parent = root
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.61, radius2=0.02, depth=0.78, location=(0, 0, -0.22), rotation=(math.radians(180), 0, 0))
    c = bpy.context.active_object
    c.scale = (1.0, 0.65, 1.0)
    c.data.materials.append(heart_mat)
    add_ink_outline(c, 0.025)
    c.parent = root
    return {"root": root}


def anim_spin(rig, t):
    rig["root"].rotation_euler = (0, 0, t * math.tau)
    rig["root"].location.z = math.sin(t * math.tau) * 0.08


def build_energy():
    root = make_pivot("Root")
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.55, location=(0, 0, 0), rotation=(math.radians(25), math.radians(15), 0))
    crystal = bpy.context.active_object
    crystal.scale = (0.75, 0.75, 1.25)
    crystal.data.materials.append(make_mat("Crystal", "#38e8ff", roughness=0.1, metallic=0.15, emission=3.0))
    crystal.parent = root

    bpy.ops.mesh.primitive_torus_add(major_radius=0.74, minor_radius=0.04, location=(0, 0, 0), rotation=(math.radians(65), math.radians(-20), 0))
    ring = bpy.context.active_object
    ring.data.materials.append(make_mat("Ring", "#f7d34a", roughness=0.2, emission=2.4))
    ring.parent = root
    return {"root": root}


if __name__ == "__main__":
    with tempfile.TemporaryDirectory() as tmp_dir:
        render_animated_item("smash_ball", build_smash_ball, anim_smash_ball, 6, tmp_dir)
        render_animated_item("crate", build_crate, anim_crate, 1, tmp_dir)
        render_animated_item("bomb", build_bomb, anim_bomb, 6, tmp_dir)
        render_animated_item("heart", build_heart, anim_spin, 6, tmp_dir)
        render_animated_item("energy", build_energy, anim_spin, 6, tmp_dir)
    print("Rendered animated Smash Brawl 3D item strips to", OUT_DIR)

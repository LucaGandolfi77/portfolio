import os
import math
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
BLEND_DIR = os.path.join(ROOT_DIR, "blender", "src")
GLB_DIR = os.path.join(ROOT_DIR, "public", "models")
SPRITE_DIR = os.path.join(ROOT_DIR, "public", "sprites")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, metallic=0.2, roughness=0.5, emission_rgba=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission_rgba and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_rgba
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_box(name, loc, size, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(mat)
    return o


def add_cyl(name, loc, r, d, mat, rot=(0, 0, 0), verts=14):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.name = name
    o.data.materials.append(mat)
    return o


def build_kharkovchanka():
    reset_scene()
    hull_red = make_mat("MAT_HullOrange", (0.86, 0.24, 0.08, 1.0), metallic=0.25, roughness=0.48)
    hull_dark = make_mat("MAT_ChassisDark", (0.28, 0.12, 0.08, 1.0), metallic=0.45, roughness=0.55)
    steel = make_mat("MAT_TrackSteel", (0.12, 0.14, 0.18, 1.0), metallic=0.75, roughness=0.42)
    wheel_gray = make_mat("MAT_WheelGray", (0.36, 0.40, 0.46, 1.0), metallic=0.6, roughness=0.4)
    amber_glow = make_mat(
        "MAT_CabinGlow",
        (1.0, 0.80, 0.28, 1.0),
        metallic=0.05,
        roughness=0.2,
        emission_rgba=(1.0, 0.72, 0.20, 1.0),
        emission_strength=3.8,
    )
    white_snow = make_mat("MAT_RoofFrost", (0.88, 0.92, 0.96, 1.0), metallic=0.05, roughness=0.75)

    # Main insulated polar cabin (X = length, Y = width, Z = height)
    add_box("MainCabin", (0.0, 0.0, 1.75), (5.8, 2.75, 1.85), hull_red)
    add_box("LowerSkirt", (0.0, 0.0, 0.85), (6.0, 2.82, 0.42), hull_dark)
    add_box("NoseSlope", (3.0, 0.0, 1.55), (0.65, 2.65, 1.45), hull_red, (0, 0.18, 0))
    add_box("RoofFrost", (0.0, 0.0, 2.71), (5.5, 2.55, 0.10), white_snow)

    # Warm glowing cabin windows (both sides + front windshield)
    for sy in (-1.39, 1.39):
        for wx in (-1.75, -0.55, 0.65):
            add_box(f"SideWin_{sy}_{wx}", (wx, sy, 1.88), (0.68, 0.06, 0.52), amber_glow)
    for wy in (-0.65, 0.65):
        add_box(f"FrontWin_{wy}", (3.24, wy, 1.98), (0.10, 0.72, 0.52), amber_glow, (0, 0.18, 0))

    # Roof rack, fuel drums, radar dish, antenna & spotlight
    add_box("RoofRack", (-0.8, 0.0, 2.86), (2.4, 2.1, 0.18), steel)
    add_cyl("FuelDrum1", (-1.3, -0.45, 3.12), 0.32, 0.85, hull_dark, (0, math.pi / 2, 0))
    add_cyl("FuelDrum2", (-1.3, 0.45, 3.12), 0.32, 0.85, hull_dark, (0, math.pi / 2, 0))
    add_cyl("RadarMast", (1.4, 0.0, 3.05), 0.10, 0.65, steel)
    add_cyl("RadarDish", (1.45, 0.0, 3.45), 0.48, 0.14, white_snow, (0, 1.15, 0))
    add_cyl("RadioAntenna", (-2.4, 0.9, 3.65), 0.025, 1.95, steel)
    add_box("SearchLightPod", (2.6, 0.0, 2.88), (0.38, 0.42, 0.30), steel)
    add_box("SearchLightLens", (2.82, 0.0, 2.88), (0.08, 0.32, 0.22), amber_glow)
    add_cyl("ExhaustPipe", (-2.6, -0.95, 3.1), 0.09, 0.95, steel)

    # Wide AT-T Polar Tracks & 7 Roadwheels per side
    for side_y in (-1.42, 1.42):
        add_box(f"TrackUpper_{side_y}", (0.0, side_y, 0.70), (6.1, 0.82, 0.16), steel)
        add_box(f"TrackLower_{side_y}", (0.0, side_y, 0.10), (5.5, 0.82, 0.16), steel)
        add_box(f"TrackFront_{side_y}", (2.9, side_y, 0.40), (0.65, 0.82, 0.56), steel, (0, 0.52, 0))
        add_box(f"TrackRear_{side_y}", (-2.9, side_y, 0.40), (0.65, 0.82, 0.56), steel, (0, -0.52, 0))
        for i in range(7):
            wx = -2.4 + i * 0.80
            add_cyl(f"RoadWheel_{side_y}_{i}", (wx, side_y, 0.38), 0.30, 0.72, wheel_gray, (math.pi / 2, 0, 0), verts=12)

    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(GLB_DIR, exist_ok=True)
    os.makedirs(SPRITE_DIR, exist_ok=True)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "kharkovchanka.blend"))
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(GLB_DIR, "kharkovchanka.glb"),
        export_format="GLB",
        export_yup=True,
    )

    # Render crisp pixel-art orthographic side sprite from Blender!
    cam_data = bpy.data.cameras.new("PixelCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 7.4
    cam_obj = bpy.data.objects.new("PixelCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = (0.0, -14.0, 1.85)
    cam_obj.rotation_euler = (math.pi / 2, 0.0, 0.0)
    bpy.context.scene.camera = cam_obj

    sun_data = bpy.data.lights.new("Sun", type="SUN")
    sun_data.energy = 3.2
    sun_obj = bpy.data.objects.new("Sun", sun_data)
    bpy.context.collection.objects.link(sun_obj)
    sun_obj.rotation_euler = (0.6, 0.3, -0.5)

    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = False
    scene.render.resolution_x = 128
    scene.render.resolution_y = 72
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.filter_size = 0.01
    scene.render.filepath = os.path.join(SPRITE_DIR, "kharkovchanka_side.png")
    bpy.ops.render.render(write_still=True)
    print("[blender] exported kharkovchanka.glb & pixel-art sprite kharkovchanka_side.png")


def build_pole_monument():
    reset_scene()
    wood = make_mat("MAT_HutWood", (0.42, 0.25, 0.14, 1.0), roughness=0.8)
    snow = make_mat("MAT_SnowDrift", (0.90, 0.94, 0.98, 1.0), roughness=0.7)
    bronze = make_mat("MAT_BronzeBust", (0.72, 0.56, 0.24, 1.0), metallic=0.85, roughness=0.35)
    beacon = make_mat("MAT_Beacon", (0.22, 0.88, 0.98, 1.0), emission_rgba=(0.22, 0.88, 0.98, 1.0), emission_strength=3.5)

    add_box("HutBody", (0, 0, 0.9), (3.4, 2.8, 1.8), wood)
    add_box("HutRoofSnow", (0, 0, 1.9), (3.6, 3.0, 0.28), snow)
    add_box("Plinth", (0, 0, 2.55), (0.8, 0.8, 1.1), bronze)
    add_cyl("BustHead", (0, 0, 3.35), 0.32, 0.65, bronze)
    add_cyl("WeatherMast", (1.2, 0.0, 3.1), 0.05, 2.4, bronze)
    add_box("MastLight", (1.2, 0.0, 4.35), (0.24, 0.24, 0.24), beacon)

    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, "pole_monument.blend"))
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(GLB_DIR, "pole_monument.glb"),
        export_format="GLB",
        export_yup=True,
    )
    print("[blender] exported pole_monument.glb")


if __name__ == "__main__":
    build_kharkovchanka()
    build_pole_monument()

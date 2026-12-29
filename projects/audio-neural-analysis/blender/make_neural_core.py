"""Generate the Audio Neural 3D neural core and export models/neural-core.glb.

Run headless from the repository root:
  blender --background --python projects/audio-neural-analysis/blender/make_neural_core.py

Scene nodes (Blender Z-up -> glTF Y-up):
  NeuralRoot
    Core > Core_Glass, Core_Inner, Core_Spark
    Rings > Ring_A, Ring_B, Ring_C
    Features > Feature_00..11 (12 spectral inputs)
    Neurons > Neuron_00..15 (hidden layer, Fibonacci sphere)
    Genres > Genre_Rock / Genre_Classical / Genre_Jazz / Genre_Electronic
    Synapse_Web (thin glowing links)
    Particles > Particles_Mesh (floating dust)
Also renders blender/preview.png and saves blender/src/neural-core.blend.
"""
import math
import os
import random
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F401,F403

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_GLB = os.path.normpath(os.path.join(HERE, '..', 'models', 'neural-core.glb'))
OUT_PREVIEW = os.path.join(HERE, 'preview.png')
OUT_BLEND = os.path.join(HERE, 'src', 'neural-core.blend')


def beveled_cube_bm(size=0.6, bevel=0.09):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=size)
    bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=bevel, segments=1, affect='EDGES')
    return bm


def build_scene():
    reset()
    root = make_empty('NeuralRoot')

    m_glass = mat('CoreGlass', '#b8d8ff', rough=0.08, metal=0.15, alpha=0.34, emit='#5aa8ff', emit_strength=0.25)
    m_inner = mat('CoreInner', '#7c5cff', rough=0.25, emit='#7c5cff', emit_strength=1.7)
    m_spark = mat('CoreSpark', '#e8f6ff', rough=0.2, emit='#bfe9ff', emit_strength=2.2)
    m_ring_accent = mat('RingAccent', '#8fe8ff', rough=0.22, metal=0.5, emit='#00d4ff', emit_strength=0.9)
    m_ring_glass = mat('RingGlass', '#c9d8ff', rough=0.15, metal=0.65, emit='#6b8cff', emit_strength=0.2)
    m_feature = mat('Feature', '#bda8ff', rough=0.3, metal=0.2, emit='#7c5cff', emit_strength=0.6)
    m_neuron = mat('Neuron', '#d8f4ff', rough=0.25, metal=0.2, emit='#00d4ff', emit_strength=0.55)
    m_synapse = mat('Synapse', '#78d8ff', rough=0.35, alpha=0.42, emit='#58c8ff', emit_strength=0.7)
    m_dust = mat('Dust', '#9fb8ff', rough=0.4, alpha=0.8, emit='#8fa8ff', emit_strength=0.8)
    m_rock = mat('GenreRock', '#ff6b35', rough=0.28, metal=0.15, emit='#ff6b35', emit_strength=0.75)
    m_classical = mat('GenreClassical', '#a855f7', rough=0.22, metal=0.2, emit='#a855f7', emit_strength=0.8)
    m_jazz = mat('GenreJazz', '#2dd4a0', rough=0.26, metal=0.2, emit='#2dd4a0', emit_strength=0.75)
    m_electronic = mat('GenreElectronic', '#00d4ff', rough=0.24, metal=0.2, emit='#00d4ff', emit_strength=0.85)

    # --- Core -----------------------------------------------------------
    core = make_empty('Core', root)
    make_mesh('Core_Glass', sphere_bm(0.62, (28, 18)), m_glass, core, smooth=True)
    make_mesh('Core_Inner', sphere_bm(0.37, (22, 14)), m_inner, core, smooth=True)
    make_mesh('Core_Spark', octa_bm(0.23, (1.0, 1.0, 1.35)), m_spark, core, smooth=False)

    # --- Rings ----------------------------------------------------------
    rings = make_empty('Rings', root)
    make_mesh('Ring_A', torus_bm(1.06, 0.022, 72, 8), m_ring_accent, rings,
              rot=(1.05, 0.35, 0.2))
    make_mesh('Ring_B', torus_bm(1.36, 0.015, 84, 8), m_ring_glass, rings,
              rot=(0.5, 0.78, 0.25))
    make_mesh('Ring_C', torus_bm(1.88, 0.016, 96, 8), m_ring_glass, rings)

    # --- 12 spectral feature nodes -------------------------------------
    features = make_empty('Features', root)
    feature_pos = []
    for i in range(12):
        a = TAU * i / 12
        pos = (math.cos(a) * 0.94, math.sin(a) * 0.94, 0.0)
        feature_pos.append(pos)
        make_mesh(f'Feature_{i:02d}', octa_bm(0.055), m_feature, features, loc=pos)

    # --- 16 hidden neurons on a Fibonacci sphere -----------------------
    neurons = make_empty('Neurons', root)
    neuron_pos = []
    for i in range(16):
        # Fibonacci sphere
        y = 1 - (i / 15.0) * 2
        r = math.sqrt(max(0.0, 1 - y * y))
        theta = math.pi * (3 - math.sqrt(5)) * i
        pos = (math.cos(theta) * r * 1.32, math.sin(theta) * r * 1.32, y * 1.32)
        neuron_pos.append(pos)
        make_mesh(f'Neuron_{i:02d}', sphere_bm(0.068, (10, 7)), m_neuron, neurons, loc=pos, smooth=True)

    # --- 4 genre crystals on the outer orbit ---------------------------
    genres = make_empty('Genres', root)
    orbit_r = 1.86
    genre_specs = [
        ('Genre_Rock', 30, m_rock),
        ('Genre_Classical', 120, m_classical),
        ('Genre_Jazz', 210, m_jazz),
        ('Genre_Electronic', 300, m_electronic),
    ]
    genre_pos = {}
    for name, deg, material in genre_specs:
        a = math.radians(deg)
        pos = (math.cos(a) * orbit_r, math.sin(a) * orbit_r, 0.04)
        genre_pos[name] = pos
        g = make_empty(name, genres, loc=pos)
        if name == 'Genre_Rock':
            make_mesh('Genre_Rock_Shard', octa_bm(0.34, (0.62, 0.62, 1.35)), material, g,
                      loc=(0.0, 0.0, 0.08), rot=(0.15, 0.35, 0.2))
            make_mesh('Genre_Rock_Shard2', octa_bm(0.2, (0.55, 0.55, 1.1)), material, g,
                      loc=(-0.2, 0.12, -0.08), rot=(0.4, -0.3, 0.6))
        elif name == 'Genre_Classical':
            bm = bmesh.new()
            bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.38)
            bmesh.ops.scale(bm, vec=(0.85, 0.85, 1.2), verts=bm.verts)
            make_mesh('Genre_Classical_Gem', bm, material, g, smooth=False)
            make_mesh('Genre_Classical_Orbit', torus_bm(0.5, 0.02, 40, 6), material, g,
                      rot=(0.9, 0.35, 0.0))
        elif name == 'Genre_Jazz':
            make_mesh('Genre_Jazz_Horn', cone_bm(0.3, 0.11, 0.62, 10), material, g,
                      loc=(0.0, 0.0, 0.0), rot=(0.9, 0.4, 0.2), smooth=True)
            make_mesh('Genre_Jazz_Bell', sphere_bm(0.17, (14, 10)), material, g,
                      loc=(0.22, -0.14, 0.2), smooth=True)
            make_mesh('Genre_Jazz_Orbit', torus_bm(0.46, 0.018, 40, 6), material, g,
                      rot=(0.35, 0.8, 0.2))
        else:
            make_mesh('Genre_Electronic_Cube', beveled_cube_bm(0.56, 0.09), material, g,
                      rot=(0.65, 0.5, 0.4))
            make_mesh('Genre_Electronic_Orbit', torus_bm(0.52, 0.02, 48, 6), material, g,
                      rot=(0.25, 0.5, 0.2))

    # --- Synapse web: features -> neurons -> genres --------------------
    rng = random.Random(19)
    bm = bmesh.new()
    for i in range(12):
        for _ in range(2):
            j = rng.randrange(16)
            add_cylinder_between(bm, feature_pos[i], neuron_pos[j], 0.0075, 5)
    for j in range(16):
        target = list(genre_pos.values())[j % 4]
        # pull endpoint slightly toward the centre so the crystal stays readable
        end = (target[0] * 0.84, target[1] * 0.84, target[2])
        add_cylinder_between(bm, neuron_pos[j], end, 0.006, 5)
    make_mesh('Synapse_Web', bm, m_synapse, root, smooth=False)

    # --- Floating dust -------------------------------------------------
    particles = make_empty('Particles', root)
    bm = bmesh.new()
    for i in range(44):
        a = rng.uniform(0, TAU)
        z = rng.uniform(-1.1, 1.4)
        r = rng.uniform(1.35, 2.45)
        add_octa(bm, (math.cos(a) * r, math.sin(a) * r, z), rng.uniform(0.018, 0.045))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    make_mesh('Particles_Mesh', bm, m_dust, particles, smooth=False)
    return root


def render_preview():
    scene = bpy.context.scene
    setup_eevee(scene, 900, 700, 24)
    world_color(scene, '#05071a', 0.5)
    cam_data = bpy.data.cameras.new('PreviewCam')
    cam_data.lens = 52
    cam = bpy.data.objects.new('PreviewCam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -6.6, 2.35)
    look_at(cam, (0.0, 0.0, 0.04))
    scene.camera = cam
    add_light(scene, 'KeyWarm', 'AREA', (3.4, 3.2, 4.2), '#ffbe86', 520, 4.0)
    add_light(scene, 'RimBlue', 'AREA', (-4.0, 2.4, 2.8), '#6b9dff', 420, 4.0)
    add_light(scene, 'CyanCore', 'POINT', (0.0, -2.2, 0.6), '#7fe8ff', 160)
    scene.render.filepath = OUT_PREVIEW
    try:
        bpy.ops.render.render(write_still=True)
        print('Rendered', OUT_PREVIEW)
    except Exception as exc:
        print('Preview render skipped:', exc)


def main():
    build_scene()
    export_glb(OUT_GLB)
    try:
        os.makedirs(os.path.dirname(OUT_BLEND), exist_ok=True)
        bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)
        print('Saved', OUT_BLEND)
    except Exception as exc:
        print('Blend save skipped:', exc)
    render_preview()


if __name__ == '__main__':
    main()

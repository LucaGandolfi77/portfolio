"""Render 512x512 liquid-glass genre tokens for the gallery.

Run headless from the repository root:
  blender --background --python projects/audio-neural-analysis/blender/make_genre_art.py
Writes examples/genre-{rock,classical,jazz,electronic}.png.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F401,F403

HERE = os.path.dirname(os.path.abspath(__file__))
EXAMPLES = os.path.normpath(os.path.join(HERE, '..', 'examples'))

GENRES = {
    'rock': {
        'primary': '#ff6b35', 'secondary': '#ffd166', 'dark': '#2a1014',
        'bg': ['#06131c', '#2a1418', '#5e2118']
    },
    'classical': {
        'primary': '#a855f7', 'secondary': '#e9d5ff', 'dark': '#1e1038',
        'bg': ['#0a1028', '#24123f', '#4a2162']
    },
    'jazz': {
        'primary': '#2dd4a0', 'secondary': '#c8ffe9', 'dark': '#0b2824',
        'bg': ['#06141c', '#0e2b2c', '#1f4d3d']
    },
    'electronic': {
        'primary': '#00d4ff', 'secondary': '#b7f4ff', 'dark': '#071c35',
        'bg': ['#050c22', '#0f1e4a', '#153c66']
    }
}


def gradient_backdrop(stops):
    mat_bg = bpy.data.materials.new('GenreBG')
    mat_bg.use_nodes = True
    nt = mat_bg.node_tree
    nodes, links = nt.nodes, nt.links
    for n in list(nodes):
        nodes.remove(n)
    out = nodes.new('ShaderNodeOutputMaterial')
    emission = nodes.new('ShaderNodeEmission')
    ramp = nodes.new('ShaderNodeValToRGB')
    sep = nodes.new('ShaderNodeSeparateXYZ')
    coord = nodes.new('ShaderNodeTexCoord')
    mul_x = nodes.new('ShaderNodeMath'); mul_x.operation = 'MULTIPLY'; mul_x.inputs[1].default_value = 0.56
    mul_z = nodes.new('ShaderNodeMath'); mul_z.operation = 'MULTIPLY'; mul_z.inputs[1].default_value = 0.44
    add = nodes.new('ShaderNodeMath'); add.operation = 'ADD'
    links.new(coord.outputs['Generated'], sep.inputs['Vector'])
    links.new(sep.outputs['X'], mul_x.inputs[0])
    links.new(sep.outputs['Z'], mul_z.inputs[0])
    links.new(mul_x.outputs[0], add.inputs[0])
    links.new(mul_z.outputs[0], add.inputs[1])
    links.new(add.outputs[0], ramp.inputs['Fac'])
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = 0.0, hexrgb(stops[0])
    el[1].position, el[1].color = 1.0, hexrgb(stops[2])
    mid = el.new(0.52)
    mid.color = hexrgb(stops[1])
    links.new(ramp.outputs['Color'], emission.inputs['Color'])
    links.new(emission.outputs['Emission'], out.inputs['Surface'])
    return mat_bg


def add_backdrop(stops):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(7.5, 0.04, 7.5), verts=bm.verts)
    return make_mesh('Backdrop', bm, gradient_backdrop(stops), loc=(0, 3.2, 0))


def prism_xz(points, depth):
    bm = bmesh.new()
    front = [bm.verts.new((x, -depth / 2, z)) for x, z in points]
    back = [bm.verts.new((x, depth / 2, z)) for x, z in points]
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    n = len(points)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=list(bm.faces))
    return bm


def add_sphere_to(bm, center, radius, segs=(10, 7)):
    bmesh.ops.create_uvsphere(
        bm, u_segments=segs[0], v_segments=segs[1], radius=radius,
        matrix=Matrix.Translation(center)
    )


def sparkle_mesh(name, cx, cz, r, material, y=-1.2):
    verts = [(cx, y, cz + r), (cx + r * 0.22, y, cz + r * 0.22),
             (cx + r, y, cz), (cx + r * 0.22, y, cz - r * 0.22),
             (cx, y, cz - r), (cx - r * 0.22, y, cz - r * 0.22),
             (cx - r, y, cz), (cx - r * 0.22, y, cz + r * 0.22)]
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(v) for v in verts])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material)


def build_rock(primary, secondary, ring_mat, glass_mat):
    m_rock = mat('RockCore', '#ff8a4c', rough=0.22, metal=0.2, emit=primary, emit_strength=1.15)
    m_shard = mat('RockShard', primary, rough=0.2, metal=0.25, emit=primary, emit_strength=0.7)
    # cluster of sharp glass shards
    make_mesh('Rock_Shard_A', octa_bm(0.62, (0.48, 0.56, 1.42)), m_rock, loc=(0.02, -0.05, 0.04), rot=(0.18, 0.32, 0.18), smooth=False)
    make_mesh('Rock_Shard_B', octa_bm(0.42, (0.42, 0.55, 1.18)), m_shard, loc=(-0.48, 0.02, -0.18), rot=(0.3, -0.52, 0.45), smooth=False)
    make_mesh('Rock_Shard_C', octa_bm(0.36, (0.44, 0.55, 1.05)), m_shard, loc=(0.46, 0.05, -0.26), rot=(-0.2, 0.62, 0.4), smooth=False)
    make_mesh('Rock_Halo', torus_bm(0.82, 0.022, 72, 6), ring_mat, rot=(1.05, 0.2, 0.1))
    make_mesh('Rock_Halo2', torus_bm(0.98, 0.014, 72, 6), ring_mat, rot=(1.25, -0.35, 0.5))
    # small glass base
    make_mesh('Rock_Base', sphere_bm(0.24, (18, 10), scale=(1.3, 0.55, 0.26)), glass_mat, loc=(0, 0.15, -0.92))


def build_classical(primary, secondary, ring_mat, glass_mat):
    m_gem = mat('ClassicalGem', '#c084fc', rough=0.18, metal=0.25, emit=primary, emit_strength=1.1)
    m_frame = mat('ClassicalFrame', '#e8d5ff', rough=0.25, metal=0.6, emit='#c084fc', emit_strength=0.5)
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.55)
    bmesh.ops.scale(bm, vec=(0.78, 0.86, 1.16), verts=bm.verts)
    make_mesh('Classical_Gem', bm, m_gem, loc=(0.0, -0.1, 0.04))
    # two crescent-like arcs flanking the gem
    make_mesh('Classical_ArcL', torus_bm(0.86, 0.045, 64, 8), m_frame, rot=(1.0, 0.55, 0.35))
    make_mesh('Classical_ArcR', torus_bm(0.86, 0.045, 64, 8), m_frame, rot=(1.0, -0.55, 0.35))
    # strings
    bm = bmesh.new()
    for i, dx in enumerate((-0.16, -0.05, 0.06, 0.17)):
        add_cylinder_between(bm, (dx, -0.28, -0.66), (dx, -0.28, 0.7), 0.015, 6)
    make_mesh('Classical_Strings', bm, mat('ClassicalStrings', '#f5e8ff', rough=0.2, emit=secondary, emit_strength=1.2))
    make_mesh('Classical_Halo', torus_bm(1.08, 0.016, 72, 6), ring_mat, rot=(1.35, 0.2, 0.2))


def build_jazz(primary, secondary, ring_mat, glass_mat):
    m_horn = mat('JazzHorn', '#3ee6b0', rough=0.22, metal=0.3, emit=primary, emit_strength=1.05)
    m_bell = mat('JazzBell', '#9ef7d8', rough=0.2, metal=0.25, emit=secondary, emit_strength=0.95)
    # curved horn: sweeping arc of joints with growing radius, ending in a flared bell
    pts = []
    for i in range(15):
        t = i / 14.0
        a = -0.9 + t * 2.8
        r = 0.52 + 0.42 * math.sin(t * math.pi * 0.9)
        pts.append((math.sin(a) * r, -0.1 + 0.16 * math.sin(t * 2.2), -0.66 + t * 1.42))
    bm = bmesh.new()
    for i in range(len(pts)):
        rad = 0.085 + (i / 14.0) * 0.14
        add_sphere_to(bm, pts[i], rad, (10, 7))
        if i:
            add_cylinder_between(bm, pts[i - 1], pts[i], rad * 0.9, 8)
    make_mesh('Jazz_Horn', bm, m_horn, smooth=True)
    # flared bell at the end of the curve
    last = pts[-1]
    bell = cone_bm(0.36, 0.12, 0.34, 18)
    make_mesh('Jazz_Bell', bell, m_bell, loc=(last[0] + 0.16, last[1] - 0.03, last[2] + 0.1),
              rot=(0.7, -0.2, -0.5), smooth=True)
    # floating notes / smoke rings
    make_mesh('Jazz_RingA', torus_bm(0.26, 0.03, 44, 7), ring_mat, loc=(0.62, -0.38, 0.62), rot=(1.0, 0.3, 0.2))
    make_mesh('Jazz_RingB', torus_bm(0.17, 0.022, 36, 7), ring_mat, loc=(0.86, -0.42, 0.95), rot=(1.1, 0.5, 0.1))
    make_mesh('Jazz_Halo', torus_bm(1.08, 0.015, 72, 6), ring_mat, rot=(1.28, 0.28, 0.4))
    # small base
    make_mesh('Jazz_Base', sphere_bm(0.3, (18, 10), scale=(1.4, 0.55, 0.25)), glass_mat, loc=(0.05, 0.1, -0.94))


def build_electronic(primary, secondary, ring_mat, glass_mat):
    m_bars = mat('ElectronicBars', '#40dcff', rough=0.18, metal=0.3, emit=primary, emit_strength=1.1)
    m_bar2 = mat('ElectronicBarsAlt', '#b58cff', rough=0.2, metal=0.25, emit='#b58cff', emit_strength=0.65)
    heights = [0.48, 0.95, 0.68, 1.34, 0.86, 1.1, 0.56]
    for i, h in enumerate(heights):
        x = (i - 3) * 0.255
        z = -0.88 + h / 2
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.17, 0.24, h), verts=bm.verts)
        bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=0.055, segments=2, affect='EDGES')
        make_mesh(f'Electronic_Bar_{i}', bm, m_bars if i % 2 == 0 else m_bar2, loc=(x, 0.0, z),
                  smooth=True)
    # orbiting cube and ring
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=0.38)
    bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=0.06, segments=1, affect='EDGES')
    make_mesh('Electronic_Cube', bm, glass_mat, loc=(0.58, -0.35, 0.62), rot=(0.6, 0.5, 0.4))
    make_mesh('Electronic_RingA', torus_bm(0.78, 0.028, 64, 7), ring_mat, rot=(1.12, 0.25, 0.1))
    make_mesh('Electronic_RingB', torus_bm(1.06, 0.016, 72, 6), ring_mat, rot=(1.3, -0.3, 0.35))
    make_mesh('Electronic_Base', sphere_bm(0.32, (18, 10), scale=(1.45, 0.55, 0.24)), glass_mat, loc=(0, 0.12, -0.95))


def render_genre(name, spec):
    reset()
    scene = bpy.context.scene
    setup_eevee(scene, 512, 512, 28)
    world_color(scene, '#05071a', 0.35)
    add_backdrop(spec['bg'])

    ring_mat = mat('GenreRing', spec['secondary'], rough=0.22, metal=0.55, emit=spec['primary'], emit_strength=0.75)
    glass_mat = mat('GenreGlass', spec['primary'], rough=0.16, metal=0.35, alpha=0.75, emit=spec['primary'], emit_strength=0.35)
    builders = {
        'rock': build_rock,
        'classical': build_classical,
        'jazz': build_jazz,
        'electronic': build_electronic
    }
    builders[name](spec['primary'], spec['secondary'], ring_mat, glass_mat)

    spark_mat = mat('GenreSpark', '#ffffff', rough=0.2, emit='#ffffff', emit_strength=2.4)
    sparkle_mesh('SparkA', 0.93, 0.9, 0.15, spark_mat)
    sparkle_mesh('SparkB', -1.02, -0.72, 0.09, spark_mat)
    sparkle_mesh('SparkC', -0.88, 0.96, 0.06, mat('GenreSparkTint', spec['secondary'], emit=spec['secondary'], emit_strength=2.0))

    cam_data = bpy.data.cameras.new('GenreCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 3.15
    cam = bpy.data.objects.new('GenreCam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -8.0, 0.0)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = cam

    add_light(scene, 'GenreKey', 'AREA', (-3.0, -4.0, 3.4), '#ffe0bd', 420, 4.0)
    add_light(scene, 'GenreRim', 'AREA', (3.2, -3.0, -2.4), spec['primary'], 360, 4.0)

    out = os.path.join(EXAMPLES, f'genre-{name}.png')
    scene.render.filepath = out
    bpy.ops.render.render(write_still=True)
    print('Rendered', out)


def main():
    os.makedirs(EXAMPLES, exist_ok=True)
    for name, spec in GENRES.items():
        render_genre(name, spec)


if __name__ == '__main__':
    main()

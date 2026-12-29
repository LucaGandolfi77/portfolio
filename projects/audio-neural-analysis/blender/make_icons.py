"""Render the Audio Neural PWA icon with Blender.

Run:
  blender --background --python projects/audio-neural-analysis/blender/make_icons.py
Writes icons/icon-512.png; resize with sips for 192 / apple-touch and copy maskable.
"""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa: E402,F401,F403

HERE = os.path.dirname(os.path.abspath(__file__))
ICONS = os.path.normpath(os.path.join(HERE, '..', 'icons'))
OUT = os.path.join(ICONS, 'icon-512.png')


def gradient_bg():
    mat_bg = bpy.data.materials.new('IconBG')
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
    mul_x = nodes.new('ShaderNodeMath'); mul_x.operation = 'MULTIPLY'; mul_x.inputs[1].default_value = 0.58
    mul_z = nodes.new('ShaderNodeMath'); mul_z.operation = 'MULTIPLY'; mul_z.inputs[1].default_value = 0.42
    add = nodes.new('ShaderNodeMath'); add.operation = 'ADD'
    links.new(coord.outputs['Generated'], sep.inputs['Vector'])
    links.new(sep.outputs['X'], mul_x.inputs[0])
    links.new(sep.outputs['Z'], mul_z.inputs[0])
    links.new(mul_x.outputs[0], add.inputs[0])
    links.new(mul_z.outputs[0], add.inputs[1])
    links.new(add.outputs[0], ramp.inputs['Fac'])
    stops = [(0.0, '#052a3d'), (0.3, '#0b1238'), (0.62, '#271650'), (0.86, '#53206a'), (1.0, '#8a315f')]
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = stops[0][0], hexrgb(stops[0][1])
    el[1].position, el[1].color = stops[-1][0], hexrgb(stops[-1][1])
    for pos, col in stops[1:-1]:
        e = el.new(pos)
        e.color = hexrgb(col)
    links.new(ramp.outputs['Color'], emission.inputs['Color'])
    links.new(emission.outputs['Emission'], out.inputs['Surface'])
    return mat_bg


def sparkle(name, cx, cz, r, material, y=-1.0):
    verts = [(cx, y, cz + r), (cx + r * 0.22, y, cz + r * 0.22),
             (cx + r, y, cz), (cx + r * 0.22, y, cz - r * 0.22),
             (cx, y, cz - r), (cx - r * 0.22, y, cz - r * 0.22),
             (cx - r, y, cz), (cx - r * 0.22, y, cz + r * 0.22)]
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(v) for v in verts])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material)


def main():
    reset()
    scene = bpy.context.scene
    setup_eevee(scene, 512, 512, 32)
    scene.render.film_transparent = False
    world_color(scene, '#05071a', 0.35)

    # backdrop
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(8.0, 0.04, 8.0), verts=bm.verts)
    make_mesh('Backdrop', bm, gradient_bg(), loc=(0, 3.2, 0))

    m_glass = mat('IconGlass', '#b8d8ff', rough=0.08, metal=0.18, alpha=0.28, emit='#5aa8ff', emit_strength=0.3)
    m_inner = mat('IconCore', '#9b7dff', rough=0.22, emit='#7c5cff', emit_strength=1.35)
    m_spark = mat('IconSparkCore', '#f0fbff', rough=0.2, emit='#c8f4ff', emit_strength=2.0)
    m_ring = mat('IconRing', '#e8f2ff', rough=0.2, metal=0.55, emit='#7fe8ff', emit_strength=0.55)
    m_ring2 = mat('IconRing2', '#c6b3ff', rough=0.24, metal=0.4, emit='#a855f7', emit_strength=0.45)

    # central orb (front of cube, near camera)
    make_mesh('Orb_Glass', sphere_bm(0.62, (30, 20)), m_glass, loc=(0, -0.1, 0), smooth=True)
    make_mesh('Orb_Core', sphere_bm(0.36, (24, 16)), m_inner, loc=(0, -0.1, 0), smooth=True)
    make_mesh('Orb_Spark', octa_bm(0.2, (1.0, 1.0, 1.35)), m_spark, loc=(0, -0.35, 0), smooth=False)

    # tilted orbit rings
    make_mesh('Orbit_A', torus_bm(0.86, 0.032, 80, 8), m_ring, loc=(0, 0.0, 0), rot=(1.0, 0.45, 0.2))
    make_mesh('Orbit_B', torus_bm(1.06, 0.022, 80, 8), m_ring2, loc=(0, 0.0, 0), rot=(0.45, 0.78, 0.3))

    # four genre nodes around the orb
    colors = [
        ('Node_Rock', '#ff6b35', 45),
        ('Node_Classical', '#a855f7', 135),
        ('Node_Jazz', '#2dd4a0', 225),
        ('Node_Electronic', '#00d4ff', 315),
    ]
    for name, color, deg in colors:
        a = math.radians(deg)
        material = mat(name + '_Mat', color, rough=0.22, metal=0.2, emit=color, emit_strength=1.25)
        pos = (math.cos(a) * 1.02, -0.35, math.sin(a) * 1.02)
        make_mesh(name, octa_bm(0.2, (0.85, 0.85, 1.25)), material, loc=pos, smooth=False)

    # small companion nodes
    m_dust = mat('IconDust', '#cfe8ff', rough=0.3, emit='#a8d8ff', emit_strength=1.0)
    for idx, (x, z) in enumerate(((-0.72, 0.55), (0.7, -0.58), (0.25, 0.86), (-0.58, -0.78))):
        make_mesh(f'Dust_{idx}', octa_bm(0.07), m_dust, loc=(x, -0.2, z), smooth=False)

    m_star = mat('IconStar', '#ffffff', rough=0.2, emit='#ffffff', emit_strength=2.4)
    sparkle('SparkA', 0.92, 0.92, 0.16, m_star)
    sparkle('SparkB', -1.02, -0.78, 0.09, m_star)

    cam_data = bpy.data.cameras.new('IconCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 3.25
    cam = bpy.data.objects.new('IconCam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -8.0, 0.0)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = cam

    add_light(scene, 'IconKey', 'AREA', (-3.0, -4.2, 3.2), '#ffd9ad', 420, 4.0)
    add_light(scene, 'IconRim', 'AREA', (3.2, -3.0, -2.4), '#8fb8ff', 360, 4.0)

    os.makedirs(ICONS, exist_ok=True)
    scene.render.filepath = OUT
    bpy.ops.render.render(write_still=True)
    print('Rendered', OUT)


if __name__ == '__main__':
    main()

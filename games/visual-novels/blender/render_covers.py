"""Renders the five volume covers (960x600) from the Blender sets and cast GLBs."""
import math
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import common as C  # noqa: E402
import build_sets as S  # noqa: E402

DIR = os.path.dirname(os.path.dirname(__file__))
CAST_DIR = os.path.join(DIR, 'models', 'cast')
OUT = os.path.join(DIR, 'covers')


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


def add_area(name, loc, energy, color, size, target=(0, 0, 1.1)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.color = color
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    look_at(obj, target)
    return obj


def add_point(name, loc, energy, color, radius=0.4):
    data = bpy.data.lights.new(name, 'POINT')
    data.energy = energy
    data.color = color
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = loc
    return obj


def setup_world(color=(0.02, 0.025, 0.05), strength=0.45):
    world = bpy.data.worlds.new('VNWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (*color, 1.0)
    bg.inputs['Strength'].default_value = strength
    bpy.context.scene.world = world


def import_cast(cid, loc, rot=0.0, scale=1.0):
    before = set(bpy.data.objects)
    path = os.path.join(CAST_DIR, cid + '.glb')
    bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    roots = [o for o in new if o.parent is None]
    for root in roots:
        root.location = loc
        root.rotation_euler = (root.rotation_euler[0], root.rotation_euler[1], rot)
        root.scale = (root.scale[0] * scale, root.scale[1] * scale, root.scale[2] * scale)
    return new


def render_cover(name, builder, casts, camera_loc, camera_target, lens=38, lights=None, world=None):
    builder()
    setup_world(**(world or {}))
    for cid, loc, rot, scale in casts:
        import_cast(cid, loc, rot, scale)
    cam_data = bpy.data.cameras.new('CoverCamera')
    cam_data.lens = lens
    cam = bpy.data.objects.new('CoverCamera', cam_data)
    bpy.context.collection.objects.link(cam)
    cam.location = camera_loc
    look_at(cam, camera_target)
    bpy.context.scene.camera = cam

    for spec in (lights or []):
        if spec[0] == 'area':
            add_area(*spec[1:])
        else:
            add_point(*spec[1:])

    scene = bpy.context.scene
    try:
        scene.render.engine = 'BLENDER_EEVEE_NEXT'
    except Exception:
        scene.render.engine = 'BLENDER_EEVEE'
    scene.render.resolution_x = 960
    scene.render.resolution_y = 600
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.film_transparent = False
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name + '.png')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('cover %-10s %d bytes' % (name, os.path.getsize(path)))


COVERS = {
    'fidenza': dict(
        builder=S.set_fidenza_round,
        casts=[('matteo', (-1.35, -0.95, 0), 0.08, 1.3), ('giulia', (1.2, -0.7, 0), -0.12, 1.25)],
        camera_loc=(0, -6.7, 3.1), camera_target=(0, 0, 1.42), lens=40,
        world=dict(color=(0.045, 0.035, 0.09), strength=0.7),
        lights=[
            ('area', 'Key', (-3.5, -4.5, 6.0), 750, (1.0, 0.62, 0.38), 4.5, (0, 0, 1.25)),
            ('area', 'Fill', (4.0, -3.0, 3.5), 280, (0.4, 0.62, 1.0), 4.0, (0, 0, 1.2)),
            ('point', 'WarmLamp', (-2.0, -1.2, 2.35), 120, (1.0, 0.72, 0.4), 0.5),
        ],
    ),
    'aitale': dict(
        builder=S.set_aitale_lab,
        casts=[('unit', (-1.0, -0.95, 0), 0.05, 1.28), ('vance', (1.05, -0.7, 0), -0.15, 1.22)],
        camera_loc=(0.2, -6.5, 2.9), camera_target=(0.05, 0, 1.35), lens=40,
        world=dict(color=(0.015, 0.04, 0.06), strength=0.55),
        lights=[
            ('area', 'Key', (-2.5, -4.0, 5.0), 420, (0.45, 0.86, 1.0), 4.0, (0, 0, 1.3)),
            ('area', 'Fill', (3.0, -3.0, 3.0), 220, (0.4, 0.55, 1.0), 3.0, (0, 0, 1.2)),
            ('point', 'CoreGlow', (-0.9, 0.0, 2.2), 140, (0.3, 0.88, 1.0), 0.5),
        ],
    ),
    'proust': dict(
        builder=S.set_proust_combray,
        casts=[('marcel', (-1.2, -0.95, 0), 0.1, 1.28), ('maman', (1.25, -0.7, 0), -0.12, 1.2)],
        camera_loc=(-0.1, -6.5, 3.0), camera_target=(-0.05, 0, 1.25), lens=40,
        world=dict(color=(0.03, 0.045, 0.03), strength=0.55),
        lights=[
            ('area', 'Key', (-4.0, -4.2, 6.0), 680, (1.0, 0.78, 0.45), 4.5, (0, 0, 1.2)),
            ('area', 'Fill', (3.5, -3.5, 3.0), 240, (0.55, 0.72, 0.9), 3.5, (0, 0, 1.1)),
            ('point', 'TeaGlow', (-0.9, -0.2, 1.0), 30, (1.0, 0.8, 0.55), 0.25),
        ],
    ),
    'karamazov': dict(
        builder=S.set_karamazov_monastery,
        casts=[('alyosha', (-1.05, -0.95, 0), 0.1, 1.28), ('zosima', (0.95, -0.75, 0), -0.12, 1.25)],
        camera_loc=(0, -6.4, 2.9), camera_target=(-0.05, 0, 1.32), lens=40,
        world=dict(color=(0.04, 0.028, 0.02), strength=0.5),
        lights=[
            ('area', 'Key', (-3.0, -4.2, 5.2), 520, (1.0, 0.74, 0.46), 4.0, (-0.3, 0, 1.3)),
            ('area', 'Fill', (3.5, -3.0, 3.2), 220, (0.45, 0.6, 0.9), 3.0, (0, 0, 1.2)),
            ('point', 'CandleGlow', (-0.55, 1.4, 1.55), 65, (1.0, 0.7, 0.35), 0.3),
        ],
    ),
    'luca': dict(
        builder=S.set_luca_mirror,
        casts=[('luca', (-0.95, -0.95, 0), 0.12, 1.32), ('riflesso', (1.05, -0.7, 0), -0.1, 1.28)],
        camera_loc=(0, -6.2, 2.8), camera_target=(0.05, 0, 1.35), lens=40,
        world=dict(color=(0.035, 0.012, 0.02), strength=0.5),
        lights=[
            ('area', 'Key', (-2.8, -4.0, 5.0), 440, (0.86, 0.9, 1.0), 3.5, (0, 0, 1.4)),
            ('area', 'RedRim', (3.0, -2.6, 3.0), 360, (1.0, 0.25, 0.3), 2.8, (0.3, 0, 1.3)),
            ('point', 'MirrorGlow', (0.25, 2.05, 1.75), 55, (0.35, 0.7, 1.0), 0.3),
        ],
    ),
}


def main():
    ids = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    targets = ids or sorted(COVERS.keys())
    for name in targets:
        render_cover(name, **COVERS[name])
    print('covers done: %d' % len(targets))


if __name__ == '__main__':
    main()

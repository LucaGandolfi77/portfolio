"""2D art rendered from the same Blender models: portraits, PWA icons, title and story pictures.
blender -b --factory-startup -P make_art.py [-- --only portraits|icons|title|story]
Writes art/portraits/<id>.webp, art/title.webp, art/story_*.webp, icons/icon-*.png."""
import math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from common import *
import make_roosters as MR
import make_arenas as MA

POSES = {  # character poses for the portraits (bone: world-axis degrees)
    'pepe': MR.P(wing_l=(0, -95, -15), hand_l=(0, -40, 0), wing_r=(0, -70, 10), neck=(0, -12, 0)),
    'duchessa': MR.P(wing_l=(0, -150, 20), hand_l=(0, -30, 0), wing_r=(0, 10, 0), neck=(0, -20, 0), head=(0, -10, 0)),
    'bruno': MR.P(wing_l=(-30, -60, 0), wing_r=(30, -60, 0), hand_l=(0, -80, 0), hand_r=(0, -80, 0), body=(0, 10, 0)),
    'kiki': MR.P(wing_l=(-20, -170, 0), wing_r=(0, -40, 0), neck=(0, -15, 0), head=(10, -10, 0)),
    'ovidio': MR.P(wing_l=(0, -95, 0), hand_l=(0, -80, 0), wing_r=(0, -10, 0), hand_r=(0, -90, 0), neck=(0, -5, 0)),
    'rocco': MR.P(wing_l=(0, -170, 30), hand_l=(0, -60, 0), wing_r=(0, 10, 0), body=(0, -15, 0), neck=(0, -25, 0), head=(0, -15, 0)),
    'nebbia': MR.P(wing_l=(0, -100, 30), hand_l=(0, -90, 0), wing_r=(0, -100, -30), hand_r=(0, -90, 0), body=(0, 20, 0), neck=(0, 10, 0)),
    'corona': MR.P(wing_l=(0, 10, 0), wing_r=(0, 10, 0), body=(0, -12, 0), neck=(0, -25, 0), head=(0, -20, 0)),
}


def setup_render(w, h, transparent=True):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'None'
    try:
        sc.eevee.taa_render_samples = 32
    except Exception:
        pass
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    sc.world.use_nodes = True
    bg = sc.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = hex2rgb('#ffd9b0'); bg.inputs['Strength'].default_value = 0.9


def light(kind, loc, energy, color='#fff1dd', size=1.0, rot=None, target=(0, 0, 0.6)):
    d = bpy.data.lights.new(kind + str(len(bpy.data.lights)), kind)
    d.energy = energy; d.color = hex2rgb(color)[:3]
    if kind == 'AREA':
        d.size = size
    o = bpy.data.objects.new(d.name, d); bpy.context.scene.collection.objects.link(o); o.location = loc
    tr = o.constraints.new('TRACK_TO'); tgt = bpy.data.objects.new('t' + d.name, None); bpy.context.scene.collection.objects.link(tgt); tgt.location = target
    tr.target = tgt; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
    return o


def camera(loc, target, lens=50, ortho=None):
    c = bpy.data.cameras.new('cam'); c.lens = lens
    if ortho:
        c.type = 'ORTHO'; c.ortho_scale = ortho
    o = bpy.data.objects.new('cam', c); bpy.context.scene.collection.objects.link(o); o.location = loc
    tgt = bpy.data.objects.new('camt', None); bpy.context.scene.collection.objects.link(tgt); tgt.location = target
    tr = o.constraints.new('TRACK_TO'); tr.target = tgt; tr.track_axis = 'TRACK_NEGATIVE_Z'; tr.up_axis = 'UP_Y'
    bpy.context.scene.camera = o
    return o


def render(path, fmt='WEBP', quality=82):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = fmt
    if fmt in ('WEBP', 'JPEG'):
        sc.render.image_settings.quality = quality
    sc.render.image_settings.color_mode = 'RGBA' if sc.render.film_transparent and fmt != 'JPEG' else 'RGB'
    os.makedirs(os.path.dirname(path), exist_ok=True)
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('art', path, os.path.getsize(path))


def place(rig, x=0.0, y=0.0, rz=0.0, s=1.0):
    rig.location = (x, y, 0); rig.rotation_euler = (0, 0, math.radians(rz)); rig.scale = (s, s, s)


def rooster(R, pose=None, x=0.0, y=0.0, rz=0.0):
    rig = MR.make_armature(); rig.name = 'rig_' + R['id']
    MR.build_rooster(R, rig)
    bpy.context.view_layer.update()
    MR.set_pose(rig, pose or POSES.get(R['id'], MR.P()))
    place(rig, x, y, rz, R['size'])
    return rig


def portraits():
    for R in MR.ROSTER:
        reset(); setup_render(384, 384)
        pose = dict(POSES.get(R['id'], MR.P())); pose['neck'] = (0, -8, 0); pose['head'] = (0, -4, 0)
        rooster(R, pose, rz=-12)
        s = R['size']
        camera((1.5 * s, -1.25 * s, 1.0 * s), (0.08 * s, 0, 0.84 * s), lens=52)
        light('SUN', (3, -2, 4), 2.0); light('AREA', (-1, -2, 1.5), 60, '#ffc0d0', 2); light('AREA', (0.2, 2, 1.8), 80, '#a0d8ff', 2)
        render(os.path.join(ART, 'portraits', f'{R["id"]}.webp'), quality=80)


def icons():
    reset(); setup_render(512, 512, transparent=False)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = hex2rgb('#ffd23c')
    R = MR.ROSTER[0]
    rooster(R, MR.P(neck=(0, -15, 0), head=(0, -10, 0), wing_l=(0, -110, -10), hand_l=(0, -30, 0)), rz=0)
    camera((0.95, -0.75, 1.12), (0.14, 0, 1.02), lens=75)
    light('SUN', (2, -3, 4), 3.5); light('AREA', (-2, -1, 2), 150, '#ff9fb0', 3)
    render(os.path.join(PROJECT, 'icons', 'icon-512.png'), fmt='PNG')
    bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 192
    render(os.path.join(PROJECT, 'icons', 'icon-192.png'), fmt='PNG')
    # maskable: more margin around the head
    bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 512
    bpy.context.scene.camera.data.lens = 52
    render(os.path.join(PROJECT, 'icons', 'icon-maskable-512.png'), fmt='PNG')


def venue(fn):
    MA_parts = fn()
    join(MA_parts, 'venue')


def title():
    reset(); setup_render(960, 600, transparent=False)
    venue(MA.barn)
    ids = ['duchessa', 'bruno', 'pepe', 'kiki', 'rocco']
    xs = [-1.5, -0.75, 0.0, 0.75, 1.5]
    for i, (rid, x) in enumerate(zip(ids, xs)):
        R = next(r for r in MR.ROSTER if r['id'] == rid)
        rooster(R, x=x, y=(-0.25 if rid == 'pepe' else 0.15 * abs(i - 2)), rz=-90 + (x * 14))
    camera((0, -4.3, 1.35), (0, 0, 0.75), lens=34)
    light('SUN', (2, -3, 5), 3.0); light('AREA', (-3, -2, 3), 300, '#ffb0c0', 5); light('AREA', (3, -2, 2), 200, '#a0d8ff', 4)
    render(os.path.join(ART, 'title.webp'), quality=78)


def story():
    # the reigning champion on the hilltop at dawn
    reset(); setup_render(800, 500, transparent=False)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = hex2rgb('#ffd6a0')
    venue(MA.hill)
    R = next(r for r in MR.ROSTER if r['id'] == 'corona')
    rooster(R, MR.P(wing_l=(-25, -165, 0), wing_r=(25, -160, 0), neck=(0, -30, 0), head=(0, -25, 0)), x=0, rz=-90)
    camera((0.3, -3.6, 1.0), (0, 0, 0.95), lens=38)
    light('SUN', (3, 2, 2), 3.5, '#ffd8a0'); light('AREA', (-2, -2, 2), 200, '#ffb0c0', 4)
    render(os.path.join(ART, 'story_intro.webp'), quality=76)
    # the ending: Corona bows and offers his crown
    reset(); setup_render(800, 500, transparent=False)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = hex2rgb('#ffe0b0')
    venue(MA.hill)
    rooster(R, MR.P(body=(0, 35, 0), neck=(0, 20, 0), wing_l=(0, -80, -20), wing_r=(0, -80, 20), hand_l=(0, -40, 0), hand_r=(0, -40, 0)), x=0.6, rz=180)
    camera((-0.2, -3.4, 1.1), (0.2, 0, 0.8), lens=36)
    light('SUN', (3, 2, 2), 3.5, '#ffd8a0'); light('AREA', (-2, -2, 2), 200, '#ffb0c0', 4)
    render(os.path.join(ART, 'story_end.webp'), quality=76)
    # the barn before the first bout
    reset(); setup_render(800, 500, transparent=False)
    venue(MA.barn)
    camera((0, -4.6, 1.6), (0, 0, 1.2), lens=30)
    light('SUN', (2, -3, 5), 3.0); light('AREA', (-3, -2, 3), 300, '#ffb0c0', 5)
    render(os.path.join(ART, 'story_barn.webp'), quality=72)
    reset(); setup_render(800, 500, transparent=False)
    bpy.context.scene.world.node_tree.nodes['Background'].inputs['Color'].default_value = hex2rgb('#4a3a6a')
    venue(MA.square)
    camera((0, -4.6, 1.6), (0, 0, 1.3), lens=30)
    light('SUN', (2, -3, 5), 1.6, '#ffc890'); light('AREA', (-3, -2, 3), 260, '#ff9a6a', 5)
    render(os.path.join(ART, 'story_square.webp'), quality=72)


def main():
    a = args()
    only = a[a.index('--only') + 1] if '--only' in a else None
    for name, fn in (('portraits', portraits), ('icons', icons), ('title', title), ('story', story)):
        if not only or only == name:
            fn()


if __name__ == '__main__':
    main()

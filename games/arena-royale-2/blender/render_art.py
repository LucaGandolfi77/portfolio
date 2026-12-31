"""Arena Royale 2 — Blender EEVEE renders for menu art, enemy/weapon thumbnails and icons.

Usage: blender -b -P games/arena-royale-2/blender/render_art.py
"""
import bpy
import math
import os
import sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import common as C

ENEMY_ROOTS = ['Enemy_Runner', 'Enemy_Bruiser', 'Enemy_Sniper', 'Enemy_Bomber', 'Enemy_Warden', 'Enemy_Captain']
WEAPON_KEYS = ['fists', 'peacemaker', 'ar', 'smg', 'shotgun', 'sniper', 'dbs', 'scar', 'kar99', 'minigun',
               'bazooka', 'quadzooka', 'revolver', 'burst', 'crossbow', 'flame', 'launcher', 'laser', 'frost', 'plasma']


def setup_eevee(width, height, transparent=False, bg=(0.035, 0.055, 0.11)):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    try:
        sc.eevee.taa_render_samples = 16
    except Exception:
        pass
    try:
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    w = bpy.data.worlds.new('ArWorld')
    w.use_nodes = True
    b = w.node_tree.nodes.get('Background')
    b.inputs['Color'].default_value = (*bg, 1.0)
    b.inputs['Strength'].default_value = 0.8
    sc.world = w
    return sc


def add_lights():
    data = bpy.data.lights.new('Sun', 'SUN')
    data.energy = 3.2
    o = bpy.data.objects.new('Sun', data)
    bpy.context.scene.collection.objects.link(o)
    o.rotation_euler = (math.radians(48), math.radians(8), math.radians(-32))

    for name, loc, energy, color, size in (
        ('Key', (-4.5, -5.5, 6), 700, (1.0, 0.93, 0.82), 5),
        ('Fill', (5, -4, 3.5), 380, (0.65, 0.85, 1.0), 4),
        ('Rim', (0, 5, 5.5), 650, (1.0, 0.6, 0.45), 4),
    ):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.color = color
        ld.size = size
        lo = bpy.data.objects.new(name, ld)
        bpy.context.scene.collection.objects.link(lo)
        lo.location = loc
        C.look_at(lo, (0, 0, 1.0))


def camera(loc, target, type_='PERSP', lens=50, ortho=4.0):
    cam_data = bpy.data.cameras.new('ArtCam')
    cam_data.type = type_
    if type_ == 'ORTHO':
        cam_data.ortho_scale = ortho
    else:
        cam_data.lens = lens
    cam = bpy.data.objects.new('ArtCam', cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = loc
    C.look_at(cam, target)
    bpy.context.scene.camera = cam
    return cam


def import_glb(name):
    path = os.path.join(C.MODELS, name)
    bpy.ops.import_scene.gltf(filepath=path)
    return [o for o in bpy.context.scene.objects]


def root_named(name):
    for o in bpy.context.scene.objects:
        if o.name == name:
            return o
    for o in bpy.context.scene.objects:
        if o.name.startswith(name):
            return o
    return None


def subtree(root):
    out = [root]
    for c in root.children:
        out.extend(subtree(c))
    return out


def hide_all_meshes():
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            o.hide_render = True


def show_root(root, loc=None, rot=None, scale=None, hide_rest=True):
    if hide_rest:
        hide_all_meshes()
    if root is None:
        return
    for o in subtree(root):
        if o.type == 'MESH':
            o.hide_render = False
    if loc is not None:
        root.location = loc
    if rot is not None:
        root.rotation_euler = rot
    if scale is not None:
        root.scale = scale


def render_hero_and_og():
    C.reset()
    setup_eevee(1200, 630, transparent=False)
    add_lights()
    # floor + storm ring
    C.box('Floor', (30, 30, 0.2), '#10172c', (0, 0, -0.1), bevel=0.0, rough=0.55)
    C.torus_like('StormRing', 4.4, 0.06, '#ff5a45', (0, 1.2, 0.04), rot=(0, 0, 0), emit='#ff5a45', strength=2.6)
    C.torus_like('StormRing2', 5.4, 0.03, '#ff9a3a', (0, 1.2, 0.04), rot=(0, 0, 0), emit='#ff9a3a', strength=1.6)
    import_glb('hero.glb')
    hero = root_named('Hero')
    import_glb('enemies.glb')
    import_glb('weapons.glb')
    import_glb('props.glb')
    hide_all_meshes()
    for root in (hero, root_named('Enemy_Runner'), root_named('Enemy_Bruiser'), root_named('Enemy_Captain')):
        if root:
            for o in subtree(root):
                if o.type == 'MESH':
                    o.hide_render = False
    runner = root_named('Enemy_Runner')
    bruiser = root_named('Enemy_Bruiser')
    captain = root_named('Enemy_Captain')
    ar = root_named('Weapon_ar')
    pistol = root_named('Weapon_revolver')
    launcher = root_named('Weapon_launcher')
    if runner:
        runner.location = (-2.4, 1.2, 0)
        runner.rotation_euler = (0, 0, math.radians(-22))
    if bruiser:
        bruiser.location = (2.6, 1.0, 0)
        bruiser.rotation_euler = (0, 0, math.radians(24))
    if captain:
        captain.location = (0.1, 3.6, 0)
        captain.rotation_euler = (0, 0, 0)
    if hero:
        hero.location = (0, -0.4, 0)
        hero.rotation_euler = (0, 0, math.radians(-10))
        anchor = root_named('Hero_weaponAnchor')
        if anchor and ar:
            for o in subtree(ar):
                if o.type == 'MESH':
                    o.hide_render = False
            ar.parent = anchor
            ar.location = (0, 0, 0)
            ar.rotation_euler = (0, 0, 0)
    if pistol:
        for o in subtree(pistol):
            if o.type == 'MESH':
                o.hide_render = False
        pistol.location = (-1.0, -1.2, 0.25)
        pistol.rotation_euler = (0, 0, math.radians(30))
    if launcher:
        for o in subtree(launcher):
            if o.type == 'MESH':
                o.hide_render = False
        launcher.location = (1.15, -1.1, 0.28)
        launcher.rotation_euler = (0, 0, math.radians(-28))
    duck = root_named('Prop_GoldenDuck')
    if duck:
        for o in subtree(duck):
            if o.type == 'MESH':
                o.hide_render = False
        duck.location = (0.9, -1.6, 0.05)
        duck.scale = (0.6, 0.6, 0.6)

    camera((0.4, -10.4, 4.3), (0, 0.8, 1.2), lens=50)
    C.render_png(os.path.join(C.TMP, 'og.png'), 1200, 630, transparent=False)
    C.convert_webp(os.path.join(C.TMP, 'og.png'), os.path.join(C.ART, 'og.webp'), quality=84, alpha=False)

    camera((-0.2, -8.8, 3.9), (0, 0.45, 1.15), lens=52)
    C.render_png(os.path.join(C.TMP, 'hero.png'), 960, 600, transparent=False)
    C.convert_webp(os.path.join(C.TMP, 'hero.png'), os.path.join(C.ART, 'hero.webp'), quality=84, alpha=False)


def render_portrait(root_name, out_path, width=220, height=240, scale=1.0):
    root = root_named(root_name)
    hide_all_meshes()
    show_root(root, loc=(0, 0, 0), rot=(0, 0, math.radians(-18)), scale=None, hide_rest=False)
    if root:
        root.scale = (scale, scale, scale)
    camera((0.2, -6.2, 2.6), (0, 0, 1.25), type_='ORTHO', ortho=3.5)
    C.render_png(os.path.join(C.TMP, os.path.basename(out_path) + '.png'), width, height, transparent=True)
    C.convert_webp(os.path.join(C.TMP, os.path.basename(out_path) + '.png'), out_path, quality=84, alpha=True)


def render_enemies():
    C.reset()
    setup_eevee(220, 240, transparent=True)
    add_lights()
    import_glb('enemies.glb')
    canv = bpy.data.objects.new('PortraitCam', bpy.data.cameras.new('PortraitCam'))
    bpy.context.scene.collection.objects.link(canv)
    for name, file in (
        ('Enemy_Runner', 'runner.webp'), ('Enemy_Bruiser', 'bruiser.webp'), ('Enemy_Sniper', 'sniper.webp'),
        ('Enemy_Bomber', 'bomber.webp'), ('Enemy_Warden', 'warden.webp'), ('Enemy_Captain', 'captain.webp'),
    ):
        render_portrait(name, os.path.join(C.ART, 'enemies', file))


def render_weapons():
    C.reset()
    setup_eevee(160, 112, transparent=True)
    add_lights()
    import_glb('weapons.glb')
    for key in WEAPON_KEYS:
        root = root_named('Weapon_' + key)
        hide_all_meshes()
        show_root(root, loc=(0, 0, 0), rot=(0, 0, math.radians(-28)), scale=None, hide_rest=False)
        if key == 'fists':
            cam = camera((0.2, -3.8, 1.4), (0, -0.1, 0.05), type_='ORTHO', ortho=1.1)
        elif key in ('sniper', 'kar99', 'bazooka', 'minigun', 'crossbow'):
            cam = camera((0.2, -4.5, 1.8), (0, -0.35, 0.12), type_='ORTHO', ortho=2.3)
        else:
            cam = camera((0.2, -4.0, 1.6), (0, -0.2, 0.1), type_='ORTHO', ortho=1.8)
        C.render_png(os.path.join(C.TMP, 'w_' + key + '.png'), 160, 112, transparent=True)
        C.convert_webp(os.path.join(C.TMP, 'w_' + key + '.png'), os.path.join(C.ART, 'weapons', key + '.webp'),
                       quality=82, alpha=True)


def render_icon_and_duck():
    C.reset()
    setup_eevee(512, 512, transparent=True)
    add_lights()
    import_glb('hero.glb')
    hero = root_named('Hero')
    hide_all_meshes()
    show_root(hero, loc=(0, 0, 0), rot=(0, 0, math.radians(-22)), scale=None, hide_rest=False)
    camera((0.4, -5.4, 3.0), (0, 0, 1.55), type_='ORTHO', ortho=2.65)
    C.render_png(os.path.join(C.TMP, 'icon-hero.png'), 512, 512, transparent=True)
    icons_dir = os.path.join(C.ROOT, 'icons')
    os.makedirs(icons_dir, exist_ok=True)
    C.convert_webp(os.path.join(C.TMP, 'icon-hero.png'), os.path.join(C.ART, 'icon-hero.webp'), quality=86, alpha=True)
    # Also keep a PNG source for icons/make_icons.py (Pillow-friendly).
    import shutil
    shutil.copyfile(os.path.join(C.TMP, 'icon-hero.png'), os.path.join(C.ART, 'icon-hero.png'))

    C.reset()
    setup_eevee(200, 180, transparent=True)
    add_lights()
    import_glb('props.glb')
    duck = root_named('Prop_GoldenDuck')
    hide_all_meshes()
    show_root(duck, loc=(0, 0, 0), rot=(0, 0, math.radians(-18)), hide_rest=False)
    camera((0.5, -4.0, 2.0), (0, 0, 0.45), type_='ORTHO', ortho=1.85)
    C.render_png(os.path.join(C.TMP, 'duck.png'), 200, 180, transparent=True)
    C.convert_webp(os.path.join(C.TMP, 'duck.png'), os.path.join(C.ART, 'duck.webp'), quality=84, alpha=True)


def main():
    render_hero_and_og()
    render_enemies()
    render_weapons()
    render_icon_and_duck()
    print('ART DONE')


main()

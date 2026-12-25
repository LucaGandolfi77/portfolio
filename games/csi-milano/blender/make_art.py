"""Key art and app icons of Nebbia e Reperti: blender -b --factory-startup -P make_art.py [-- title icons]
title  -> ../art/title.webp       dawn fog on an invented stretch of the Naviglio, the Unit's three on the quay
icons  -> ../icons/icon-192.png, icon-512.png, icon-maskable-512.png   a lens over a fingerprint, amber on ink
Everything is built from primitives here; no external textures or fonts."""
import sys, os, math, random
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from common import *
from make_scenes import facade, evidence_bag
from make_chars import build

R = random.Random(11)
ICONS = os.path.join(HERE, '..', 'icons')


def eevee(w, h, fmt='WEBP', quality=80, samples=48):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = fmt
    if fmt == 'WEBP': sc.render.image_settings.quality = quality
    else: sc.render.image_settings.color_mode = 'RGB'; sc.render.image_settings.compression = 90
    sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
    try: sc.eevee.taa_render_samples = samples
    except Exception: pass
    return sc


def world(color, strength, fog_density=0.0, fog_color='#c9d2d6'):
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; nt = wd.node_tree
    bg = nt.nodes['Background']; bg.inputs[0].default_value = rgb(color); bg.inputs[1].default_value = strength
    if fog_density:
        vs = nt.nodes.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value = fog_density
        vs.inputs['Color'].default_value = rgb(fog_color)
        nt.links.new(vs.outputs[0], nt.nodes['World Output'].inputs['Volume'])
    bpy.context.scene.world = wd


def lamp(name, kind, loc, energy, color, size=1.0, rot=None, target=None, shadow=True):
    ld = bpy.data.lights.new(name, kind); ld.energy = energy; ld.color = rgb(color)[:3]; ld.use_shadow = shadow
    if kind == 'AREA': ld.size = size
    elif kind in ('POINT', 'SPOT'): ld.shadow_soft_size = size
    lo = bpy.data.objects.new(name, ld); link(lo); lo.location = loc
    if rot: lo.rotation_euler = [math.radians(a) for a in rot]
    if target:
        t = pivot(f'{name}_t', loc=target); c = lo.constraints.new('TRACK_TO'); c.target = t; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    return lo


def cam(loc, target, lens=35, ortho=None):
    cd = bpy.data.cameras.new('cam'); cd.lens = lens
    if ortho: cd.type = 'ORTHO'; cd.ortho_scale = ortho
    co = bpy.data.objects.new('cam', cd); link(co); co.location = loc
    t = pivot('cam_t', loc=target); c = co.constraints.new('TRACK_TO'); c.target = t; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'
    bpy.context.scene.camera = co
    return co


def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('art', os.path.basename(path), os.path.getsize(path), 'bytes')


# ------------------------------------------------------------------ title key art
def title():
    reset()
    sc = eevee(1600, 900, samples=64)
    try:
        sc.eevee.volumetric_tile_size = '4'; sc.eevee.volumetric_end = 60
    except Exception: pass
    world('#b9c6cc', 2.2, fog_density=0.018, fog_color='#e6ebee')
    # the canal runs away from the camera (+Y); quays left and right
    box('water', (6, 80, 0.1), '#1d2a30', loc=(0, 30, -0.9), m=mat('#24343a', rough=0.04))
    for side in (-1, 1):
        box(f'quay{side}', (5, 80, 0.9), '#6f6a62', loc=(side * 5.5, 30, -0.45), m=mat('#77716a', rough=0.7))
        box(f'kerb{side}', (0.35, 80, 0.12), '#9a948a', loc=(side * 3.18, 30, 0.06))
        for i in range(10):
            facade(f'house{side}_{i}', side * 9.2, 2 + i * 7.2, 7.0, R.uniform(10, 14), R.choice(['#c98a5a', '#d9b07a', '#b97a5a', '#e0c49a', '#a8785a']),
                   floors=4, face=-90 * side, ringhiera=R.random() < 0.6, shutters=R.choice(['#3f5a46', '#5a4a3a', '#4a5a6a']),
                   lit=tuple((R.randrange(4), R.randrange(5)) for _ in range(R.randrange(0, 3))))
        for i in range(7):
            x = side * 3.6; y = 1 + i * 9
            cyl(f'post{side}{i}', 0.05, 3.6, '#1a1a1a', loc=(x, y, 1.8))
            sph(f'post_head{side}{i}', 0.17, '#ffd9a0', loc=(x, y, 3.65), m=mat('#ffd9a0', emit='#ffb860', strength=12))
            lamp(f'post_l{side}{i}', 'POINT', (x, y, 3.4), 600, '#ffb060', size=0.3, shadow=i < 2)
        for i in range(12): limb(f'rail{side}{i}', (side * 3.3, i * 6.5, 0.0), (side * 3.3, i * 6.5, 1.0), 0.02, '#1e1e1e')
        box(f'railtop{side}', (0.05, 80, 0.05), '#1e1e1e', loc=(side * 3.3, 30, 1.0))
    # a footbridge in the fog
    box('bridge_deck', (7.5, 1.6, 0.2), '#3a3a3a', loc=(0, 26, 1.6), m=mat('#2a2a2a', rough=0.5, metal=0.6))
    for x in (-3.6, 3.6): box(f'bridge_side{x}', (0.06, 1.6, 0.9), '#2a2a2a', loc=(0, 26.7 if x > 0 else 25.3, 2.15), rot=(0, 0, 90))
    # boats moored on the right
    for i, y in enumerate((8, 15)):
        b = pivot(f'boat{i}', loc=(2.2, y, -0.75), rot=(0, 0, 2))
        box(f'boat_hull{i}', (1.3, 4.2, 0.45), R.choice(['#3a5a6a', '#6a3a2a']), loc=(0, 0, 0), parent=b, bevel=0.12)
        box(f'boat_in{i}', (1.0, 3.6, 0.1), '#6b4a33', loc=(0, 0, 0.2), parent=b)
    # the Unit's three on the left quay, looking at a marked spot by the railing
    for pid, loc, face in (('brivio', (-1.9, 3.6, 0), 200), ('sangalli', (-2.9, 4.6, 0), 225), ('colombo', (-1.1, 4.9, 0), 170)):
        r = build(pid); r.location = loc; r.rotation_euler = (0, 0, math.radians(face))
    box('marker_a', (0.14, 0.14, 0.22), '#e9b23a', loc=(-2.6, 7.2, 0.11)); box('marker_a_n', (0.1, 0.01, 0.06), '#1a1a1a', loc=(-2.6, 7.13, 0.15))
    evidence_bag('bag_title', (-2.2, 7.0, 0.02), rot=20)
    cyl('lamp_case', 0.11, 0.2, '#c9c9c4', loc=(-1.6, 6.4, 0.1))
    lamp('case_light', 'SPOT', (-1.6, 6.4, 0.3), 300, '#e8f2ff', size=0.05, target=(-2.4, 7.4, 0))
    # dawn: low cold sky, a warm sun hidden far down the canal
    lamp('sun', 'SUN', (0, 0, 10), 4.5, '#ffd2a0', rot=(70, 0, 160))
    lamp('sky_fill', 'AREA', (0, -4, 8), 3000, '#9fb6c8', size=12, target=(-1, 5, 0))
    lamp('key_team', 'AREA', (1.5, 0.5, 3.5), 900, '#ffe2bd', size=3, target=(-2, 4.4, 1.2))
    cam((0.4, -2.2, 1.45), (-1.4, 8, 1.7), lens=32)
    render(os.path.join(ART, 'title.webp'))


# ------------------------------------------------------------------ icons
def emblem(scale=1.0):
    """A lens over fingerprint ridges, seen from above, centred on the origin, radius about 0.9*scale."""
    amber = mat('#f0a43a', rough=0.35, emit='#f0a43a', strength=0.6)
    paper = mat('#e9dfc9', rough=0.6, emit='#e9dfc9', strength=0.35)
    s = scale
    for i in range(6):  # ridges: open arcs, slightly squashed
        r = (0.12 + i * 0.085) * s
        bpy.ops.curve.primitive_bezier_circle_add(radius=r, location=(-0.08 * s, 0.06 * s, 0.02))
        c = bpy.context.object; c.name = f'ridge{i}'; c.data.bevel_depth = 0.017 * s; c.scale = (0.86, 1.08, 1)
        c.data.materials.append(paper); c.rotation_euler = (0, 0, math.radians(20 + i * 23))
        sp = c.data.splines[0]; sp.use_cyclic_u = False  # open the loop: a ridge, not a ring
    torus('lens_ring', 0.62 * s, 0.075 * s, '#f0a43a', loc=(-0.08 * s, 0.06 * s, 0.1), m=amber, major=48, minor=12)
    cyl('lens_glass', 0.6 * s, 0.01, '#1f3a44', loc=(-0.08 * s, 0.06 * s, 0.0), m=mat('#1f3a44', rough=0.1, alpha=0.35), seg=48)
    a = math.radians(-45); x0, y0 = (-0.08 + 0.66 * math.cos(a)) * s, (0.06 + 0.66 * math.sin(a)) * s
    limb('handle', (x0, y0, 0.1), (x0 + 0.42 * s * math.cos(a), y0 + 0.42 * s * math.sin(a), 0.1), 0.085 * s, '#f0a43a', m=amber)


def icons():
    for name, size, scale in (('icon-512.png', 512, 1.0), ('icon-192.png', 192, 1.0), ('icon-maskable-512.png', 512, 0.72)):
        reset(); eevee(size, size, fmt='PNG', samples=32)
        world('#10181d', 0.0)
        box('bg', (4, 4, 0.02), '#10181d', loc=(0, 0, -0.05), m=mat('#10181d', rough=1, emit='#10181d', strength=1.0))
        if 'maskable' not in name:
            cyl('disc', 1.0, 0.02, '#1b2a31', loc=(0, 0, -0.03), m=mat('#1b2a31', rough=1, emit='#1b2a31', strength=1.0), seg=64)
        emblem(scale)
        lamp('key', 'SUN', (0, 0, 5), 3.0, '#fff2dc', rot=(20, -15, 0))
        cam((0, 0, 5), (0, 0, 0), ortho=2.3 if 'maskable' not in name else 2.0)
        render(os.path.join(ICONS, name))


if __name__ == '__main__':
    want = args() or ['title', 'icons']
    if 'icons' in want: icons()
    if 'title' in want: title()

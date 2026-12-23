"""Key art and case posters: the real sets and cast, lit in colour, then pushed through a painterly filter. ./bl.sh posters.py [ids]"""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rushes import *
import gear
def grade(contrast=1.0, size=9):
    sc = bpy.context.scene; ng = bpy.data.node_groups.new('paint', 'CompositorNodeTree'); ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor'); N, L = ng.nodes, ng.links
    r = N.new('CompositorNodeRLayers'); k = N.new('CompositorNodeKuwahara'); o = N.new('NodeGroupOutput')
    for n, v in (('Type', 'Anisotropic'), ('Size', size), ('Uniformity', 5), ('Sharpness', .8), ('Eccentricity', 1.2)):
        if n in k.inputs:
            try: k.inputs[n].default_value = v
            except Exception as e: print(n, e)
    L.new(r.outputs['Image'], k.inputs[0]); L.new(k.outputs[0], o.inputs[0]); sc.compositing_node_group = ng; sc.render.use_compositing = True
def shoot(name, w=900, h=1200, q=78):
    sc = bpy.context.scene; sc.render.resolution_x, sc.render.resolution_y = w, h; p = os.path.join(TMP, 'tmp', 'post', name + '.png'); sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = p; bpy.ops.render.render(write_still=True)
    d = os.path.join(GAME, 'art', 'key.webp') if name == 'key' else os.path.join(GAME, 'art', 'posters', name + '.webp'); os.system(f'cwebp -quiet -q {q} -m 6 "{p}" -o "{d}"')
def glow(loc, power, color, r=.05):
    l = bpy.data.lights.new('g', 'POINT'); l.energy = power; l.color = rgb(color); l.shadow_soft_size = r; o = bpy.data.objects.new('g', l); bpy.context.scene.collection.objects.link(o); o.location = loc; return o
def lum(loc, s=1.25, power=6):
    gear.lumino(loc, s); e = mat('lumglow', '#ff4a2a', kind='flat', emit=5)
    lathe(e, [(0, .01), (.026 * s, .014 * s), (.028 * s, .06 * s), (0, .07 * s)], loc, 12); return glow((loc[0], loc[1] - .12, loc[2] + .1), power, '#ff5a30')

def key():
    sc = stage('foro', amb=('#7f9db4', .7)); s = sun(9, -62); s.data.color = rgb('#ffb060'); s.data.energy = 6
    a = who('alba', (.42, -2.9, .03), (.2, 6, 0), hair=('bob', '#3a261a'), haird='#22150e', glasses=None, top=('coat', '#c9a86a'), shirt='#efe6d4', bottom=('trousers', '#3a3a34'), beads=None, gloves=None, stockings=None, hem=None, scarf='#a3271f', hat=('fedora', '#5a4632')); pose(a, 'idle2', .5)
    q = who('quaranta', (-1.5, .2, .03), (0, -5, 0)); pose(q, 'listen', 1); p = who('primo', (1.5, .8, .03), (0, -5, 0)); pose(p, 'think', 1)
    lum((-.62, -4.2, .47), 1.7, 9); gear.crate((-.62, -4.15, 0), (.7, .45, .47), 8); cam((-.05, -7.2, 1.15), (.0, 1.5, 1.15), 58); sc.view_settings.exposure = .55; grade(); shoot('key', 960, 1500, 74)
def cuma():
    sc = stage('foro', amb=('#8aa6b8', .6)); s = sun(14, -30); s.data.color = rgb('#ffbe78'); s.data.energy = 7
    col = who('colter', (.62, .55, .03), (-1, .2, 0)); pose(col, 'stab', .24, browDown=1, open=.5); g = who('gino', (-.5, .35, .03), (1.0, -.5, 0), top=('tunic', '#e6dcc4'), tunic='#e6dcc4', bottom=('roman', '#e6dcc4'), sleeve='short'); pose(g, 'stop', .5, browUp=1, open=.6)
    held(col[0], 'handR', lambda g: (props.blade(g, -.31, .82, .1, .03, '#e8eef2'), props.hilt(g, '#3a2416')), (-.02, -.05, .165), (90, -90, 0), .36)
    cam((-.35, -1.35, 1.0), (.1, .9, 1.66), 58); sc.view_settings.exposure = .5; grade(); shoot('cuma')
def collana():
    sc = stage('sartoria', amb=('#4a5f86', .55)); C = (.35, 1.0, 1.45); area((-1.0, 1.4, 2.1), (0, 3, 1.5), 40, .4, '#ffd9a0'); area((1.0, 4.2, 2.2), (0, 3, 1.5), 40, .4, '#7fb0ff'); area((.4, 2.2, .6), (0, 3, 1.4), 5, .5, '#ff8a6a')
    v = who('vera', (.12, 3.0, 0), (.4, 0, 0), beads=None); pose(v, 'idle2', .4, smile=.4, browUp=.6); bpy.context.view_layer.update(); jewel(v[0], 9, C, 5)
    t = who('dino', (-.52, 3.75, 0), (.2, 1.6, 0), glasses=None, hat=('fedora', '#14110f'), top=('coat', '#1a1a20'), shirt='#1a1a20', inner=None, nocollar=None, bottom=('trousers', '#14110f'), scarf='#14110f'); pose(t, 'sneak', .2, blink=.4, smile=.6)
    cam(C, (-.08, 3.0, 1.42), 38); sc.view_settings.exposure = .5; grade(); shoot('collana')
def rosa():
    sc = stage('western', amb=('#5a78b4', .8)); area((-3, -1.5, 2.6), (-.3, 1, 1.1), 320, .5, '#ffb468'); area((2.5, 3, 3), (0, .8, 1.2), 260, .5, '#8fb4ff'); glow((0, 6.2, 1.9), 160, '#ffb45a', .3)
    a = who('remo', (-.28, -.2, 0), (.2, 4, 0), hat=('cowboy', '#efe4cc')); gunbelt(a[0], True); pose(a, 'idle', .3); b = who('harlan', (.62, 3.0, 0), (0, -2, 0)); pose(b, 'shoot', .4, browDown=1)
    cam((.35, -2.75, .8), (.05, 2.6, 1.62), 52); sc.view_settings.exposure = .55; grade(); shoot('rosa')
def lumini():
    sc = stage('teatro3', amb=('#38507f', .6)); m = bpy.data.materials.get('lumdead')
    if m: b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .16, .06, 1); b.inputs['Emission Strength'].default_value = 6
    area((-.4, 3.0, .5), (0, 2.4, 1.4), 26, .5, '#ff6a3a'); area((1.8, 1.0, 2.8), (0, 2.5, 1.5), 50, .4, '#8fb0ff'); area((-1.6, 1.2, 2.0), (0, 2.5, 1.5), 16, .5, '#ffd9b0')
    l = who('livia', (.12, 2.5, 0), (-.5, .6, 0)); pose(l, 'listen', .4, smile=.5, blink=.12); lum((-.45, 1.75, .02), 2.4, 5)
    cam((-.35, .15, 1.15), (.05, 3.4, 1.42), 50); sc.view_settings.exposure = .6; grade(); shoot('lumini')
def veneto():
    """The alibi photograph of case 4, printed the wrong way round on purpose: hflip at the end."""
    sc = begin(); sc.render.engine = 'BLENDER_EEVEE'; world('scena', '#1c2028', .6); sc.world = bpy.data.worlds[-1]; wall = mat('vw', '#8a8478', '#6a6458', 3, 6); dark = mat('vd', '#1a1816', kind='flat'); pale = mat('vp', '#f2ead6', kind='flat'); lit = mat('vl', '#fff0cc', kind='flat', emit=2.2)
    box(wall, (6, .1, 4), (0, 1.2, 2)); box(dark, (1.5, .1, 2.3), (.85, 1.15, 1.15)); box(lit, (1.2, .06, 1.7), (.85, 1.11, 1.2)); [box(dark, (.05, .08, 1.8), (x, 1.07, 1.2)) for x in (.45, .85, 1.25)]; box(mat('pav', '#6a6660', '#4a4640', 6, kind='pave', size=(.3, .3)), (6, 5, .1), (0, -1, -.05)); box(dark, (1.9, .1, .46), (.8, 1.05, 2.5))
    def text(s, size, loc, m):
        c = bpy.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = c.align_y = 'CENTER'; c.extrude = .01; o = bpy.data.objects.new('t', c); sc.collection.objects.link(o); c.materials.append(m); o.location = loc; o.rotation_euler = (math.pi / 2, 0, 0)
    text('CAFFÈ AURORA', .24, (.8, .98, 2.5), lit); k = (-1.12, 1.0, 2.35); cyl(dark, .36, .1, k, (90, 0, 0), seg=40); cyl(pale, .32, .12, (k[0], k[1] - .01, k[2]), (90, 0, 0), seg=40)
    for h_ in range(1, 13): a = math.radians(30 * h_); text(str(h_), .085, (k[0] + .255 * math.sin(a), .92, k[2] + .255 * math.cos(a)), dark)
    for deg, L, r in ((15, .14, .014), (180, .21, .009)): a = math.radians(deg); rod(dark, (k[0], .91, k[2]), (k[0] + L * math.sin(a), .91, k[2] + L * math.cos(a)), r)
    p = who('rovere', (-.1, .1, 0), (-.05, -3, 0), hair=('slick', '#3a3430'), haird='#241f1c', top=('suit', '#2a2826'), bottom=('trousers', '#2a2826'), hanky='#f0eadc'); pose(p, 'idle', .5, smile=.6)
    [held(p[0], 'chest', lambda g, i=i: g.ball((0, 0, 0), .012, '#f0eadc', seg=8), (-.035, .02 - .075 * i, .165 + .006 * i), s=1) for i in range(3)]
    lathe(pale, [(0, .7), (.34, .7), (.34, .73), (0, .73)], (.62, -.2, 0), 24); rod(dark, (.62, -.2, 0), (.62, -.2, .7), .025); lathe(pale, [(0, 0), (.03, 0), (.045, .06), (.04, .06), (0, .01)], (.55, -.3, .73), 12)
    area((-1.2, -2.2, 2.2), (0, .1, 1.3), 90, .15); area((1.5, .4, 2.2), (0, .1, 1.4), 24, .5); cam((-.1, -3.2, 1.5), (-.12, 1, 1.62), 44); sc.render.resolution_x, sc.render.resolution_y = 800, 600; f = os.path.join(TMP, 'tmp', 'post', 'veneto.png'); sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = f; bpy.ops.render.render(write_still=True)
    g = f.replace('.png', '_g.png'); os.system(f'ffmpeg -v error -y -i "{f}" -vf "hflip,hue=s=0,eq=contrast=1.2:brightness=.03,noise=alls=10:all_seed=4,vignette=PI/5" -frames:v 1 "{g}" && cwebp -quiet -q 76 -m 6 "{g}" -o "{os.path.join(GAME, "art", "photo-veneto.webp")}"')
def icon():
    sc = begin(); sc.render.engine = 'BLENDER_EEVEE'; world('scena', '#2a6a70', .7); sc.world = bpy.data.worlds[-1]; box(mat('ib', '#0f5f63', '#0c4d52', 1.5), (4, .05, 4), (0, .6, 0)); ring = mat('ir', '#e9a12b', kind='flat', emit=.55)
    pts = [(.158 * (1 + .03 * math.sin(3 * a)) * math.cos(a), -.02, .068 + .158 * math.sin(a)) for a in np.linspace(.5, 6.95, 60)]; cable(ring, pts, .0085); lum((0, 0, -.034), 1.62, .6); sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'
    area((-.4, -.6, .5), (0, 0, .06), 5, .25, '#fff0d8'); area((.5, .3, .4), (0, 0, .06), 4, .2, '#7fd0ff'); sc.view_settings.exposure = .3
    for n, fov in (('icon', 24), ('mask', 31)): cam((0, -.95, .085), (0, 0, .068), fov); sc.render.resolution_x = sc.render.resolution_y = 1024; sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = os.path.join(TMP, 'tmp', 'post', n + '.png'); bpy.ops.render.render(write_still=True)
    os.makedirs(os.path.join(GAME, 'icons'), exist_ok=True); [os.system(f'ffmpeg -v error -y -i "{os.path.join(TMP, "tmp", "post", a + ".png")}" -vf "scale={z}:{z}:flags=lanczos,format=rgb24" "{os.path.join(GAME, "icons", b)}.png"') for a, z, b in (('icon', 512, 'icon-512'), ('icon', 192, 'icon-192'), ('icon', 180, 'icon-180'), ('mask', 512, 'icon-maskable-512'))]
P_ = {'key': key, 'cuma': cuma, 'collana': collana, 'rosa': rosa, 'lumini': lumini, 'veneto': veneto, 'icon': icon}
if __name__ == '__main__':
    for i in args() or P_: P_[i]()

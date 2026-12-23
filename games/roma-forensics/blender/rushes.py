"""Black-and-white rushes: posed cast on the real sets, framed from the film camera. ./bl.sh rushes.py <case> [frame ids]
Every frame is defined by code, so a continuity slip is a deliberate, documented difference and never a rendering accident."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from setlib import *
import body, anims, people, props
OUT = os.path.join(GAME, 'art', 'rush'); TD = os.path.join(TMP, 'tmp', 'rush'); os.makedirs(TD, exist_ok=True)

def stage(name, mode='scena', amb=('#aebccb', .55), clear=None):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(TMP, 'blend', f'set_{name}.blend')); sc = bpy.context.scene
    for o in sc.objects:
        o.hide_render = o.type == 'LIGHT' and o.get('mode') not in (mode, 'both')
    world(mode, *amb); sc.world = bpy.data.worlds['W_' + mode] if 'W_' + mode in bpy.data.worlds else bpy.data.worlds[-1]; sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 24; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .45
    if clear:   # drop far buildings that would only throw their shadow over the scene
        me = sc.objects['set'].data; bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.delete(bm, geom=[f for f in bm.faces if clear(f.calc_center_median())], context='FACES'); bm.to_mesh(me); bm.free()
    k = next((o for o in sc.objects if o.name.startswith('sky')), None)
    if k:   # the dome is only a backdrop: it glows by itself and lets the sun through
        k.visible_shadow = k.visible_diffuse = False; m = bpy.data.materials.new('glow'); m.use_nodes = True; nt = m.node_tree; a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'; e = nt.nodes.new('ShaderNodeEmission'); nt.links.new(a.outputs[0], e.inputs[0]); nt.links.new(e.outputs[0], nt.nodes['Material Output'].inputs[0]); k.data.materials.clear(); k.data.materials.append(m)
    for m in bpy.data.materials:
        if m.name.startswith('em_') and m.node_tree: m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = m.get('s0', 5) if m.name.startswith(('em_' + mode, 'em_both')) else 0
    sc.render.resolution_x, sc.render.resolution_y = 720, 540; return sc
def who(pid, loc, face, **over):
    P = dict(people.get(pid), ao=10); P.update(over); P = {k: v for k, v in P.items() if v is not None}; arm, b, f = body.person(P); arm.scale = (P['h'],) * 3; arm.location = loc; v = Vector(face) - Vector(loc); arm.rotation_euler = (0, 0, math.atan2(v.x, -v.y)); return arm, b, f
def pose(p, clip, t, **m):
    anims.apply(p[0], clip, t)
    for k in p[2].data.shape_keys.key_blocks[1:]: k.value = m.get(k.name, 0)
def held(arm, bone, build, loc=(0, .06, 0), rot=(0, 0, 0), s=.3):
    """Hang a small vertex-coloured prop on a bone (offset from the bone's tail, Y along the bone)."""
    g = Geo(); build(g); o = g.mesh('held'); o.data.materials.append(vc_material()); o.parent = arm; o.parent_type = 'BONE'; o.parent_bone = bone; o.location = loc; o.rotation_euler = tuple(math.radians(a) for a in rot); o.scale = (s,) * 3; return o
def cam(pos, tgt, fov=30):
    c = bpy.data.objects.new('rc', bpy.data.cameras.new('rc')); sc = bpy.context.scene; sc.collection.objects.link(c); c.location = pos; c.rotation_euler = (Vector(pos) - Vector(tgt)).to_track_quat('Z', 'Y').to_euler(); c.data.angle = math.radians(fov); sc.camera = c; return c
def snap(case, name, seed=1):
    sc = bpy.context.scene; p = os.path.join(TD, f'{case}_{name}.png'); sc.render.image_settings.file_format = 'PNG'; sc.render.filepath = p; bpy.ops.render.render(write_still=True); d = os.path.join(OUT, case); os.makedirs(d, exist_ok=True)
    q = p.replace('.png', '_g.png'); os.system(f'ffmpeg -v error -y -i "{p}" -vf "hue=s=0,eq=contrast=1.12:brightness=0.02,noise=alls=9:allf=t:all_seed={seed},vignette=PI/5,colorbalance=rm=.03:bm=-.03" -frames:v 1 "{q}"'); os.system(f'cwebp -quiet -q 72 -m 6 "{q}" -o "{os.path.join(d, name)}.webp"')
def sun(elev, az=-38):
    """Point the set's sun at a given height (degrees); az is measured from -Y, negative to the left."""
    o = next(o for o in bpy.context.scene.objects if o.type == 'LIGHT' and o.data.type == 'SUN' and not o.hide_render); e, a = math.radians(elev), math.radians(az); v = Vector((math.cos(e) * math.sin(a), -math.cos(e) * math.cos(a), math.sin(e))); o.rotation_euler = v.to_track_quat('Z', 'Y').to_euler(); return o

def patch(arm, col='#3a0e0a', at=(.0, .13, .105), r=(.045, .05, .012), bone='chest'):
    return held(arm, bone, lambda g: [g.ball((dx * r[0], dy * r[1], 0), (r[0] * k, r[1] * k, r[2]), col, seg=12) for dx, dy, k in ((0, 0, 1), (.5, -.9, .5), (-.7, -.5, .55), (.2, -1.5, .3))], at, s=1)

def cuma(only):
    stage('foro', clear=lambda c: c.z > .1 and c.y < -6); cam((-1.35, -3.9, 1.55), (.1, .9, 1.22), 37)
    col = who('colter', (.62, .55, .03), (-1, .35, 0)); gin = who('gino', (-.42, .42, .03), (1.0, -1.5, 0), top=('tunic', '#e6dcc4'), tunic='#e6dcc4', bottom=('roman', '#e6dcc4'), sleeve='short')
    ex = [who('remo', (-1.75, 2.5, .03), (0, -2, 0), top=('tunic', '#a8762e'), armor='#a8762e', tunic='#d9cdb0', bottom=('roman', '#d9cdb0'), cape='#7a2018', sleeve='short', hat=None), who('nello', (2.0, 2.4, .03), (0, -2, 0), top=('tunic', '#a8762e'), armor='#a8762e', tunic='#d9cdb0', bottom=('roman', '#d9cdb0'), cape='#7a2018', sleeve='short', hat=None)]
    def dag(L):
        def b(g): props.blade(g, -.31, -.31 + 1.13 * L, .1, .03, '#d6dbde', n=10); props.hilt(g, '#3a2416')
        return b
    K = [(.02, 0), (.22, 0), (.42, 0), (.6, .16), (.85, .5), (1.3, 1.2)]; st = patch(gin[0], at=(-.085, -.075, .112), r=(.05, .062, .02))
    for reel, el in (('t2', 23), ('t3', 11.5)):
        sun(el)
        for f, (tc, tg) in enumerate(K):
            n = f'{reel}_{f}'
            if only and n not in only: continue
            pose(col, 'stab', tc, browDown=1, open=.4 if f == 3 else 0); pose(gin, 'hit' if f > 2 else 'idle', tg, open=.7 if f in (3, 4) else 0, sad=.8 if f > 3 else .5 if reel == 't3' else .1, browUp=.6 if f == 3 else 0)
            for i, e in enumerate(ex): pose(e, 'idle', f * .3 + i)
            st.hide_render = not (reel == 't3' or f > 3); L = .3 if f == 3 else 1; d = held(col[0], 'handR', dag(L), (-.02, -.05, .165), (90, -90, 0), .3); snap('cuma', n, f + 7); bpy.data.objects.remove(d)
def area(loc, tgt, power, size=.6, color='#ffffff'):
    l = bpy.data.lights.new('k', 'AREA'); l.energy = power; l.size = size; l.color = rgb(color); o = bpy.data.objects.new('k', l); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(loc) - Vector(tgt)).to_track_quat('Z', 'Y').to_euler(); return o
def star(loc, r, camloc):
    """A four-pointed glint facing the camera, with a small round heart."""
    m = bpy.data.materials.get('glint') or mat('glint', '#ffffff', kind='flat', emit=14); bm = bmesh.new(); n = 8; V = [bm.verts.new((r * (1 if i % 2 == 0 else .1) * math.cos(i * math.pi / 4), r * (1 if i % 2 == 0 else .1) * math.sin(i * math.pi / 4), 0)) for i in range(n)]; bm.faces.new(V)
    me = bpy.data.meshes.new('star'); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new('star', me); me.materials.append(m); bpy.context.scene.collection.objects.link(o); o.location = loc; o.rotation_euler = (Vector(camloc) - Vector(loc)).to_track_quat('Z', 'Y').to_euler(); return o
def jewel(arm, sparks, camloc, seed=0):
    """Two rows of stones and a pendant round the neck; `sparks` stones throw light."""
    r = np.random.default_rng(seed); st = [];
    def b(g):
        for row, (rx, rz, k) in enumerate(((.074, .07, 15), (.088, .098, 17))):
            for i in range(k): a = -math.pi * i / (k - 1); p = (rx * math.cos(a), rz * math.sin(a), .055 + .05 * -math.sin(a)); st.append(p); g.ball(p, .0095 + .003 * row * -math.sin(a), '#e8eef2' if (i + row) % 2 else '#b9c4cc', seg=8)
        for i in range(3): p = (0, -.115 - .02 * i, .112 + .002 * i); st.append(p); g.ball(p, (.013 - .001 * i, .017, .008), '#eef4f8', seg=8)
    o = held(arm, 'chest', b, (0, .108, -.004), s=1); bpy.context.view_layer.update(); out = [o]
    for i in r.permutation(len(st))[:sparks]: w = o.matrix_world @ Vector(st[i]); w += (Vector(camloc) - w).normalized() * .03; out.append(star(w, r.uniform(.018, .042), camloc))
    return out
def want(only, n): return not only or n in only

def collana(only):
    stage('sartoria', 'scena', amb=('#7f8fa4', .5)); C = (.12, 1.3, 1.56); cam(C, (.0, 3.0, 1.5), 27); area((-.9, 1.5, 2.2), (0, 3, 1.5), 34, .5, '#fff0dc'); area((1.1, 3.9, 2.0), (0, 3, 1.5), 22, .3); area((.8, 1.6, 1.2), (0, 3, 1.4), 7, .8)
    v = who('vera', (0, 3.0, 0), (.1, 0, 0), beads=None)
    for reel, sp in (('s12', 7), ('s14', 0)):
        for f in range(6):
            n = f'{reel}_{f}'
            if not want(only, n): continue
            pose(v, 'idle2', .2 + f * .16, smile=.5, browUp=.2 * (f % 3), blink=.9 if f == 4 else 0); v[0].rotation_euler = (0, 0, math.radians(-14 + f * 5.5)); bpy.context.view_layer.update(); x = jewel(v[0], sp and sp + (f * 3) % 4, C, f + 3); snap('collana', n, f + (20 if sp else 40))
            for o in x: bpy.data.objects.remove(o)
def gunbelt(arm, left):
    s = 1 if left else -1   # the bone's x runs to the wearer's left
    def b(g):
        n = 22; ring = lambda k, y: [(.168 * k * math.cos(2 * math.pi * i / n), y - .03 * math.cos(2 * math.pi * i / n) * s, .128 * k * math.sin(2 * math.pi * i / n)) for i in range(n)]; g.grid([ring(1, -.02), ring(1.04, -.02), ring(1.04, .03), ring(1, .03)], '#d8b98a', wrap=True)
        g.box((s * .19, -.13, -.07), (.075, .3, .1), '#d8b98a', bevel=.02); g.box((s * .19, .055, -.075), (.045, .1, .055), '#f6efdc', bevel=.012); g.box((s * .19, -.06, -.07), (.08, .03, .106), '#3a2416')
    return held(arm, 'hips', b, (0, -.1, 0), s=1)
def rosa(only):
    stage('western', 'scena', amb=('#6d83a8', .9)); C = (.55, -3.6, 1.35); cam(C, (-.02, 2.0, 1.12), 27); area((-2.2, -2.4, 3.0), (-.2, .6, 1), 260, .6, '#fff0d8'); area((2.6, 2.6, 2.6), (-.2, .6, 1.1), 120, .5)
    foe = who('dino', (.95, 3.4, 0), (0, -3, 0), hat=('cowboy', '#1c1814'), glasses=None, top=('vest', '#6a5a48'), vest='#1f1a16'); pose(foe, 'idle', .4)
    for reel, pid, left in (('r28', 'harlan', False), ('r31', 'remo', True)):
        a = who(pid, (-.32, .1, 0), (.3, 4, 0), hat=('cowboy', '#efe8d8')); gunbelt(a[0], left)
        for f in range(5):
            n = f'{reel}_{f}'
            if not want(only, n): continue
            pose(a, 'idle' if f < 4 else 'idle2', f * .5); a[0].location.x = -.32 + f * .012; pose(foe, 'idle', .4 + f * .4); snap('rosa', n, f + (60 if left else 80))
        for o in [a[0], *a[0].children_recursive]: bpy.data.objects.remove(o)
def lumini(only):
    stage('teatro3', 'scena', amb=('#6f7f98', .55)); 
    m = bpy.data.materials.get('lumdead')
    if m: b = m.node_tree.nodes['Principled BSDF']; b.inputs['Emission Color'].default_value = (1, .25, .1, 1); b.inputs['Emission Strength'].default_value = 5
    C = (-1.5, .85, 1.5); cam(C, (.35, 3.6, 1.12), 40); area((-1.6, 2.2, 2.6), (-.3, 2.7, 1.3), 46, .4, '#fff0e0'); area((1.8, 3.0, .7), (-.2, 2.7, 1.3), 30, .6, '#ffb48a'); area((2.4, 1.6, 2.6), (1.55, 3.0, 1.4), 26, .4)
    l = who('livia', (-.42, 2.45, 0), (.5, 4.4, 0)); r = who('rovere', (1.72, 3.15, 0), (4, 3.4, 0), hair=('slick', '#3a3430'), haird='#241f1c', top=('suit', '#4a4640'), bottom=('trousers', '#4a4640'))
    held(r[0], 'handL', lambda g: (g.tube([(0, 0, -.12), (0, 0, .08), (0, 0, .13), (0, 0, .2)], [.05, .05, .02, .02], '#4a2a14', seg=12), g.box((0, -.05, -.02), (.06, .01, .09), '#efe6d0')), (0, -.02, .05), (90, 0, 0), 1.1)
    for reel in ('k2', 'k3'):
        for f in range(6):
            n = f'{reel}_{f}'
            if not want(only, n): continue
            pose(l, 'listen', f * .25, blink=.6 if f % 4 == 1 else .15, sad=.2, smile=.9 if (reel, f) == ('k3', 5) else 0)
            on = reel == 'k3' and f > 1
            for o in [r[0], *r[0].children_recursive]: o.hide_render = not on
            r[0].location.x = 1.62 + .035 * f; pose(r, 'sneak' if f % 2 else 'idle', .1 + f * .2); snap('lumini', n, f + (100 if reel == 'k2' else 120))
CASES = {'cuma': cuma, 'collana': collana, 'rosa': rosa, 'lumini': lumini}
if __name__ == '__main__': a = args(); CASES[a[0]](a[1:])

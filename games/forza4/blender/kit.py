"""Shared helpers. 1 unit = one cell of the board. Blender is Z up; the board faces -Y."""
import bpy, bmesh, math, os, sys
from mathutils import Vector, Matrix, Euler, noise

OUT = os.path.normpath(os.path.join(os.path.dirname(__file__), '..', 'assets'))
TMP = os.environ.get('BUILD_TMP', '/tmp')

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'
    sc.cycles.samples = 32; sc.cycles.use_denoising = True
    sc.view_settings.view_transform = 'AgX'
    if not sc.world: sc.world = bpy.data.worlds.new('W')
    return sc

def lin(h):
    h = h.lstrip('#'); v = [int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v]

def mat(name, color, rough=.6, metal=0, emit=None, vcol=False, **kw):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*lin(color), 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*lin(emit[0]), 1)
        b.inputs['Emission Strength'].default_value = emit[1]
    for k, v in kw.items(): b.inputs[k].default_value = v
    if vcol:
        n = m.node_tree.nodes.new('ShaderNodeVertexColor'); n.layer_name = 'Col'
        m.node_tree.links.new(n.outputs['Color'], b.inputs['Base Color'])
    return m

def mesh(name, verts, faces, material=None, smooth=True, col=None):
    me = bpy.data.meshes.new(name); me.from_pydata(verts, [], faces); me.validate()
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    if smooth: me.shade_smooth()
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(material)
    return o

def lathe(name, profile, seg=48, material=None, axis='Z', close=False):
    """Revolve (radius, height) points."""
    vs, fs = [], []; n = len(profile)
    for i in range(seg):
        a = 2 * math.pi * i / seg
        for r, z in profile: vs.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(seg):
        j = (i + 1) % seg
        for k in range(n if close else n - 1):
            l = (k + 1) % n
            fs.append((i * n + k, j * n + k, j * n + l, i * n + l))
    o = mesh(name, vs, fs, material)
    if axis == 'Y': o.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    return o

def box(name, size, loc=(0, 0, 0), material=None, bevel=.05, seg=2, rot=(0, 0, 0)):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * size[0], v.co.y * size[1], v.co.z * size[2]))
    if bevel: bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=seg, profile=.6, affect='EDGES')
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    me.transform(Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4())
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    if material: me.materials.append(material)
    return o

def apply_mods(o):
    bpy.context.view_layer.objects.active = o
    dg = bpy.context.evaluated_depsgraph_get(); dg.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    return o

def sharp(o, angle=38):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth_by_angle(angle=math.radians(angle)); apply_mods(o) if o.modifiers else None
    return o

def join(objs, name):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active; o.name = name; o.data.name = name
    return o

def tris(o): return sum(len(p.vertices) - 2 for p in o.data.polygons)

def export(objs, file, fmt='WEBP', q=82):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
        for c in o.children_recursive: c.select_set(True)
    path = os.path.join(OUT, file)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_yup=True,
        export_apply=True, export_animations=False, export_image_format=fmt, export_image_quality=q,
        export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    print('EXPORT', file, os.path.getsize(path), 'bytes', sum(tris(o) for o in objs if o.type == 'MESH') + sum(tris(c) for o in objs for c in o.children_recursive if c.type == 'MESH'), 'tris')

def wood(name, dark, light, scale=1.0, rough=.55, grain='X'):
    """Procedural wood; only for baking and renders."""
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree; N, L = t.nodes, t.links
    b = N['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    c = N.new('ShaderNodeTexCoord'); mp = N.new('ShaderNodeMapping')
    st = {'X': (.13, 1.6, 1.6), 'Z': (1.6, 1.6, .13), 'Y': (1.6, .13, 1.6)}[grain]
    mp.inputs['Scale'].default_value = [s * scale for s in st]
    n1 = N.new('ShaderNodeTexNoise'); n1.inputs['Scale'].default_value = 2.2; n1.inputs['Detail'].default_value = 8; n1.inputs['Distortion'].default_value = .6
    w = N.new('ShaderNodeTexWave'); w.wave_type = 'RINGS'; w.inputs['Scale'].default_value = 1.1; w.inputs['Distortion'].default_value = 5; w.inputs['Detail'].default_value = 3
    n2 = N.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value = 26; n2.inputs['Detail'].default_value = 3
    mx = N.new('ShaderNodeMix'); mx.data_type = 'FLOAT'; mx.inputs[0].default_value = .45
    mx2 = N.new('ShaderNodeMix'); mx2.data_type = 'FLOAT'; mx2.inputs[0].default_value = .28
    r = N.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (*lin(dark), 1); r.color_ramp.elements[1].color = (*lin(light), 1)
    r.color_ramp.elements[0].position = .28; r.color_ramp.elements[1].position = .74
    L.new(c.outputs['Object'], mp.inputs['Vector'])
    for x in (n1, w, n2): L.new(mp.outputs['Vector'], x.inputs['Vector'])
    L.new(n1.outputs['Fac'], mx.inputs[2]); L.new(w.outputs['Fac'], mx.inputs[3])
    L.new(mx.outputs[0], mx2.inputs[2]); L.new(n2.outputs['Fac'], mx2.inputs[3])
    L.new(mx2.outputs[0], r.inputs['Fac']); L.new(r.outputs['Color'], b.inputs['Base Color'])
    return m

def bake_albedo(o, size, name, ao=.8, samples=24):
    """Bake colour x ambient occlusion into one texture and leave a plain PBR material."""
    sc = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
    if not o.data.uv_layers:
        bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(60), island_margin=.004); bpy.ops.object.mode_set(mode='OBJECT')
    def run(kind, cs):
        im = bpy.data.images.new(name + kind, size, size); im.colorspace_settings.name = cs
        for s in o.material_slots:
            n = s.material.node_tree.nodes.new('ShaderNodeTexImage'); n.image = im; s.material.node_tree.nodes.active = n
        sc.cycles.samples = samples if kind == 'AO' else 4
        kw = dict(pass_filter={'COLOR'}) if kind == 'DIFFUSE' else {}
        bpy.ops.object.bake(type=kind, margin=6, **kw)
        return im
    import numpy as np
    a = run('DIFFUSE', 'sRGB'); b = run('AO', 'Non-Color')
    A = np.empty(size * size * 4, np.float32); B = A.copy(); a.pixels.foreach_get(A); b.pixels.foreach_get(B)
    A = A.reshape(-1, 4); B = B.reshape(-1, 4)
    A[:, :3] *= (1 - ao) + ao * B[:, :1]; A[:, 3] = 1
    im = bpy.data.images.new(name, size, size); im.pixels.foreach_set(A.ravel()); im.update()
    im.filepath_raw = os.path.join(TMP, name + '.png'); im.file_format = 'PNG'; im.save(); im.pack()
    return im

def textured(name, im, rough=.55, metal=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; t = m.node_tree
    n = t.nodes.new('ShaderNodeTexImage'); n.image = im; b = t.nodes['Principled BSDF']
    t.links.new(n.outputs['Color'], b.inputs['Base Color']); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    return m

def set_mat(o, m): o.data.materials.clear(); o.data.materials.append(m)

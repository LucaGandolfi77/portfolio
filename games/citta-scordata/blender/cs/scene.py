"""Puts finished meshes into a Blender scene for looking at them: contact sheets, portraits, icons."""
import math
import bpy
import numpy as np
from . import geo as G
from .rig import quat


def lin(c):
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def reset(w=1200, h=700, sky=(.16, .20, .24), strength=.9, transparent=False, engine='BLENDER_EEVEE'):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    try:
        sc.render.engine = engine
    except TypeError:
        sc.render.engine = 'BLENDER_EEVEE_NEXT'
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    w_ = bpy.data.worlds.new('w')
    sc.world = w_
    w_.use_nodes = True
    n = w_.node_tree.nodes['Background']
    n.inputs[0].default_value = (*sky, 1)
    n.inputs[1].default_value = strength
    return sc


MATS = {}


def material(m):
    k = f'm{m}'
    if k in bpy.data.materials:
        return bpy.data.materials[k]
    mt = bpy.data.materials.new(k)
    mt.use_nodes = True
    nt = mt.node_tree
    b = nt.nodes['Principled BSDF']
    a = nt.nodes.new('ShaderNodeVertexColor')
    a.layer_name = 'col'
    nt.links.new(a.outputs[0], b.inputs['Base Color'])
    metal, rough = {G.BRASS: (1, .3), G.COPPER: (1, .4), G.IRON: (.2, .45), G.ZINC: (.5, .5), G.ENAMEL: (0, .2), G.GLASS: (0, .05), G.WINDOW: (0, .08), G.HAIR: (0, .45), G.SKIN: (0, .5)}.get(m, (0, .8))
    b.inputs['Metallic'].default_value, b.inputs['Roughness'].default_value = metal, rough
    if m == G.SKIN and 'Subsurface Weight' in b.inputs:
        b.inputs['Subsurface Weight'].default_value = .12
        b.inputs['Subsurface Radius'].default_value = (.02, .008, .004)
    if m == G.GLOW:
        nt.links.new(a.outputs[0], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 3
    mt.use_backface_culling = False
    return mt


def zup(P):
    """game (+Y up, +Z front) -> Blender (+Z up, front at -Y)"""
    return np.column_stack([P[:, 0], -P[:, 2], P[:, 1]])


def add(mesh, pos=None, nor=None, at=(0, 0, 0), yaw=0.0, scale=1.0, hide=()):
    P = (mesh['pos'] if pos is None else pos) * scale
    N = mesh['nor'] if nor is None else nor
    c, s = math.cos(yaw), math.sin(yaw)
    M = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    P, N = zup(P @ M.T + np.array(at, float)), zup(N @ M.T)
    T = mesh['idx'].reshape(-1, 3)
    if len(hide):
        T = T[~np.isin(mesh['part'][T[:, 0]], list(hide))]
    me = bpy.data.meshes.new('m')
    me.from_pydata(P.tolist(), [], T.tolist())
    ca = me.color_attributes.new('col', 'FLOAT_COLOR', 'POINT')
    col = lin(mesh['col'] / 255.0) * np.clip(mesh.get('ao', np.ones(len(P))), 0, 1)[:, None]
    ca.data.foreach_set('color', np.column_stack([col, np.ones(len(P))]).astype(np.float32).ravel())
    used = sorted(set(mesh['mat'].tolist()))
    for m in used:
        me.materials.append(material(m))
    look = {m: i for i, m in enumerate(used)}
    me.polygons.foreach_set('material_index', [look[int(mesh['mat'][t[0]])] for t in T])
    me.polygons.foreach_set('use_smooth', [True] * len(T))
    me.normals_split_custom_set_from_vertices(N.tolist())
    ob = bpy.data.objects.new('o', me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def skin(mesh, W, P, rest, Sc=None):
    """Linear blend of the two bones of every vertex."""
    b = mesh['bone']
    out, no = np.zeros_like(mesh['pos']), np.zeros_like(mesh['nor'])
    for k, w in ((0, b[:, 2]), (1, 1 - b[:, 2])):
        ids = b[:, k].astype(int)
        for i in set(ids.tolist()):
            s = (ids == i) & (w > 0)
            q = mesh['pos'][s] - rest[i]
            if Sc is not None:
                q = q * Sc[i]
            out[s] += (q @ W[i].T + P[i]) * w[s, None]
            no[s] += (mesh['nor'][s] @ W[i].T) * w[s, None]
    return out, no / (np.linalg.norm(no, axis=1, keepdims=True) + 1e-9)


def light(kind, at, energy, color=(1, 1, 1), size=1.0, look=(0, 0, 1)):
    from mathutils import Vector
    d = bpy.data.lights.new('l', kind)
    d.energy, d.color = energy, color
    if kind == 'AREA':
        d.size = size
    if kind == 'SUN':
        d.angle = .1
    o = bpy.data.objects.new('l', d)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    return o


def camera(at, look, lens=50, ortho=None):
    from mathutils import Vector
    d = bpy.data.cameras.new('c')
    d.lens = lens
    if ortho:
        d.type = 'ORTHO'
        d.ortho_scale = ortho
    o = bpy.data.objects.new('c', d)
    o.location = at
    o.rotation_euler = (Vector(look) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o
    return o


def floor(size=60, color=(.10, .10, .10)):
    bpy.ops.mesh.primitive_plane_add(size=size)
    o = bpy.context.object
    m = bpy.data.materials.new('floor')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*color, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5
    o.data.materials.append(m)


def shoot(path, samples=32):
    sc = bpy.context.scene
    try:
        sc.eevee.taa_render_samples = samples
    except AttributeError:
        pass
    sc.render.filepath = path
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)

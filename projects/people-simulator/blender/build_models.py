#!/usr/bin/env python3
"""People Simulator 3D — Blender 5.3.1 model generator.

Builds `models/people.glb`: a 51-state extruded USA map generated from the
vendored TopoJSON (`data/us-states-10m.json`), a rounded observatory board,
a golden selector ring, plus hero + icon renders.

Usage:
  blender -b -P projects/people-simulator/blender/build_models.py
  blender -b -P projects/people-simulator/blender/build_models.py -- --no-render
  blender -b -P projects/people-simulator/blender/build_models.py -- --render-only
"""
import json
import math
import os
import re
import sys
from pathlib import Path

import bpy
from mathutils import Vector, Euler
from mathutils.geometry import tessellate_polygon

HERE = Path(__file__).resolve().parent
PROJECT = HERE.parent
ROOT = PROJECT.parent.parent
TOPO_PATH = PROJECT / 'data' / 'us-states-10m.json'
CONFIG_PATH = PROJECT / 'js' / 'config.js'
MODEL_PATH = PROJECT / 'models' / 'people.glb'
RENDERS = HERE / 'renders'

# Map composition in Blender XY (exported to Three.js XZ, Y up).
MAP_WIDTH = 5.5
LOWER_CENTER = (0.2, 0.18)
ALASKA_BOX = {'cx': -2.42, 'cy': -1.70, 'w': 1.08}
HAWAII_BOX = {'cx': -1.35, 'cy': -1.64, 'w': 0.36}
BOARD_W = 6.9
BOARD_D = 4.7
BOARD_THICK = 0.24

ACTIVITY_COLORS = [
    '#6366f1', '#f59e0b', '#ec4899', '#eab308', '#0ea5e9', '#fb7185', '#a855f7',
    '#f97316', '#22c55e', '#2dd4bf', '#94a3b8', '#84cc16', '#c084fc'
]
HERO_PALETTE = [
    '#38bdf8', '#818cf8', '#c084fc', '#f472b6', '#fb923c', '#fbbf24', '#34d399', '#2dd4bf'
]


def s2l(c):
    c = c / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgba(color, alpha=1.0):
    h = color.lstrip('#')
    return (s2l(int(h[0:2], 16)), s2l(int(h[2:4], 16)), s2l(int(h[4:6], 16)), alpha)


def reset_scene(res_x=1280, res_y=900, samples=26):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    return scene


def make_mat(name, color, metallic=0.0, roughness=0.4, emission=None, emission_strength=0.0, coat=0.0):
    existing = bpy.data.materials.get(name)
    if existing:
        return existing
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = rgba(color)
    bsdf.inputs['Metallic'].default_value = metallic
    bsdf.inputs['Roughness'].default_value = roughness
    if coat and 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
    if emission:
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = rgba(emission)
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = emission_strength
    mat.use_backface_culling = False
    return mat


def load_states():
    text = CONFIG_PATH.read_text(encoding='utf8')
    rows = re.findall(r"^\s*\['([^']+)','([A-Z]{2})',(\d+),", text, re.M)
    return [{'name': n, 'abbr': a, 'pop': int(p)} for n, a, p in rows]


def load_topology():
    data = json.loads(TOPO_PATH.read_text(encoding='utf8'))
    tr = data['transform']
    sx, sy = tr['scale']
    tx, ty = tr['translate']
    arcs = []
    for arc in data['arcs']:
        x = y = 0.0
        pts = []
        for dx, dy in arc:
            x += dx
            y += dy
            pts.append((x * sx + tx, y * sy + ty))
        arcs.append(pts)
    return data, arcs


def albers_raw(lon, lat, lon0, phi0, phi1, phi2):
    lam = math.radians(lon)
    phi = math.radians(lat)
    lam0 = math.radians(lon0)
    phi0r = math.radians(phi0)
    p1 = math.radians(phi1)
    p2 = math.radians(phi2)
    n = (math.sin(p1) + math.sin(p2)) / 2.0
    C = math.cos(p1) ** 2 + 2.0 * n * math.sin(p1)
    rho = math.sqrt(max(0.0, C - 2.0 * n * math.sin(phi))) / n
    rho0 = math.sqrt(max(0.0, C - 2.0 * n * math.sin(phi0r))) / n
    th = n * (lam - lam0)
    return rho * math.sin(th), rho0 - rho * math.cos(th)


def stitch_ring(arc_indices, arcs):
    pts = []
    for ai in arc_indices:
        seq = arcs[ai] if ai >= 0 else list(reversed(arcs[-ai - 1]))
        if not seq:
            continue
        if pts and abs(pts[-1][0] - seq[0][0]) < 1e-9 and abs(pts[-1][1] - seq[0][1]) < 1e-9:
            pts.extend(seq[1:])
        else:
            pts.extend(seq)
    if len(pts) > 1 and abs(pts[0][0] - pts[-1][0]) < 1e-9 and abs(pts[0][1] - pts[-1][1]) < 1e-9:
        pts = pts[:-1]
    return pts


def geometry_polygons(geom, arcs):
    if geom.get('type') == 'Polygon':
        return [[stitch_ring(r, arcs) for r in geom['arcs']]]
    if geom.get('type') == 'MultiPolygon':
        return [[stitch_ring(r, arcs) for r in poly] for poly in geom['arcs']]
    return []


def build_projections(geoms, states):
    wanted = {s['name'] for s in states}
    lower_names = wanted - {'Alaska', 'Hawaii'}
    lo = [1e9, -1e9, 1e9, -1e9]
    for geom in geoms:
        if geom['properties']['name'] not in lower_names:
            continue
        for poly in geometry_polygons(geom, ARC_CACHE):
            for ring in poly:
                for lon, lat in ring:
                    x, y = albers_raw(lon, lat, -96, 37.5, 29.5, 45.5)
                    lo[0] = min(lo[0], x); lo[1] = max(lo[1], x)
                    lo[2] = min(lo[2], y); lo[3] = max(lo[3], y)
    lower_scale = MAP_WIDTH / (lo[1] - lo[0])
    lower_mx = (lo[0] + lo[1]) / 2.0
    lower_my = (lo[2] + lo[3]) / 2.0

    def lower(lon, lat):
        x, y = albers_raw(lon, lat, -96, 37.5, 29.5, 45.5)
        return (LOWER_CENTER[0] + (x - lower_mx) * lower_scale,
                LOWER_CENTER[1] + (y - lower_my) * lower_scale)

    def inset_mapper(target, rotate, phi0, p1, p2):
        bounds = [1e9, -1e9, 1e9, -1e9]
        for geom in geoms:
            if geom['properties']['name'] != target:
                continue
            for poly in geometry_polygons(geom, ARC_CACHE):
                for ring in poly:
                    for lon, lat in ring:
                        x, y = albers_raw(lon + rotate, lat, 0, phi0, p1, p2)
                        bounds[0] = min(bounds[0], x); bounds[1] = max(bounds[1], x)
                        bounds[2] = min(bounds[2], y); bounds[3] = max(bounds[3], y)
        scale = INSET_BOX[target]['w'] / (bounds[1] - bounds[0])
        mx = (bounds[0] + bounds[1]) / 2.0
        my = (bounds[2] + bounds[3]) / 2.0
        box = INSET_BOX[target]

        def mapper(lon, lat):
            x, y = albers_raw(lon + rotate, lat, 0, phi0, p1, p2)
            return (box['cx'] + (x - mx) * scale, box['cy'] + (y - my) * scale)
        return mapper

    return {
        'Alaska': inset_mapper('Alaska', 154, 60, 55, 65),
        'Hawaii': inset_mapper('Hawaii', 157, 20, 8, 18),
        'lower': lower,
    }


def signed_area(ring):
    area = 0.0
    for i in range(len(ring)):
        x1, y1 = ring[i]
        x2, y2 = ring[(i + 1) % len(ring)]
        area += x1 * y2 - x2 * y1
    return area / 2.0


def state_mesh(name, polygons, height, material):
    """Build one extruded mesh (multiple polygon islands, holes supported)."""
    verts = []
    faces = []
    for poly in polygons:
        rings = []
        for idx, ring in enumerate(poly):
            if len(ring) < 3:
                continue
            pts = list(ring)
            area = signed_area(pts)
            if idx == 0 and area < 0:
                pts.reverse()
            elif idx > 0 and area > 0:
                pts.reverse()
            rings.append(pts)
        if not rings:
            continue
        flat = [p for r in rings for p in r]
        tri = tessellate_polygon([[Vector((x, y, 0.0)) for x, y in r] for r in rings])
        if not tri:
            continue
        base = len(verts)
        # top cap
        for x, y in flat:
            verts.append((x, y, height))
        for a, b, c in tri:
            faces.append((base + a, base + b, base + c))
        # bottom cap (reverse winding, needed for correct normals)
        base_bot = len(verts)
        for x, y in flat:
            verts.append((x, y, 0.0))
        for a, b, c in tri:
            faces.append((base_bot + c, base_bot + b, base_bot + a))
        # side walls
        offset = 0
        for r in rings:
            n = len(r)
            for i in range(n):
                j = (i + 1) % n
                x1, y1 = r[i]
                x2, y2 = r[j]
                b0 = base + offset + i
                b1 = base + offset + j
                t0 = len(verts); verts.append((x1, y1, 0.0))
                t1 = len(verts); verts.append((x2, y2, 0.0))
                faces.append((b0, b1, t1, t0))
            offset += n
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(material)
    # outward-facing normals
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return obj


def rounded_rect_points(w, d, r, segments=6):
    pts = []
    hw, hd = w / 2.0, d / 2.0
    corners = [
        (hw - r, hd - r, 0.0),
        (-hw + r, hd - r, math.pi / 2),
        (-hw + r, -hd + r, math.pi),
        (hw - r, -hd + r, 3 * math.pi / 2),
    ]
    for cx, cy, start in corners:
        for i in range(segments + 1):
            ang = start + (math.pi / 2) * (i / segments)
            pts.append((cx + math.cos(ang) * r, cy + math.sin(ang) * r))
    return pts


def rounded_slab(name, w, d, r, thickness, bevel, material):
    import bmesh
    pts = rounded_rect_points(w, d, r, 8)
    n = len(pts)
    verts = [(x, y, 0.0) for x, y in pts] + [(x, y, -thickness) for x, y in pts]
    faces = [list(range(n)), list(reversed(range(n, 2 * n)))]
    for i in range(n):
        j = (i + 1) % n
        faces.append((i, j, n + j, n + i))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(material)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh)
    bm.free()
    if bevel > 0:
        mod = obj.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(40)
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        bpy.ops.object.modifier_apply(modifier=mod.name)
        obj.select_set(False)
    return obj


def torus_mesh(name, major, minor, major_seg, minor_seg, material, location):
    verts = []
    faces = []
    for i in range(major_seg):
        a = 2 * math.pi * i / major_seg
        for j in range(minor_seg):
            b = 2 * math.pi * j / minor_seg
            r = major + minor * math.cos(b)
            verts.append((math.cos(a) * r, math.sin(a) * r, minor * math.sin(b)))
    for i in range(major_seg):
        ni = (i + 1) % major_seg
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            faces.append((i * minor_seg + j, ni * minor_seg + j, ni * minor_seg + nj, i * minor_seg + nj))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(location)
    obj.data.materials.append(material)
    return obj


def build_model():
    global ARC_CACHE, INSET_BOX
    states = load_states()
    data, arcs = load_topology()
    ARC_CACHE = arcs
    geoms = {g['properties']['name']: g for g in data['objects']['states']['geometries']}
    INSET_BOX = {'Alaska': ALASKA_BOX, 'Hawaii': HAWAII_BOX}
    proj = build_projections(list(geoms.values()), states)

    board_mat = make_mat('BoardMat', '#101a33', metallic=0.35, roughness=0.32, coat=0.55)
    rim_mat = make_mat('BoardRimMat', '#26365c', metallic=0.55, roughness=0.28, coat=0.6)
    ring_mat = make_mat('SelectorMat', '#ffd166', metallic=0.25, roughness=0.24,
                        emission='#ffd166', emission_strength=1.6)

    root = bpy.data.objects.new('PeopleRoot', None)
    bpy.context.scene.collection.objects.link(root)

    board = rounded_slab('UsaBoard', BOARD_W, BOARD_D, 0.42, BOARD_THICK, 0.055, board_mat)
    board.parent = root
    # subtle raised rim plate under the map for depth
    base = rounded_slab('BoardBase', BOARD_W + 0.28, BOARD_D + 0.28, 0.5, 0.16, 0.05, rim_mat)
    base.location = Vector((0, 0, -BOARD_THICK - 0.02))
    base.parent = root

    pops = [s['pop'] for s in states]
    lp_min, lp_max = math.log10(min(pops)), math.log10(max(pops))

    state_objs = []
    for state in states:
        name = state['name']
        geom = geoms.get(name)
        if not geom:
            print(f'[people] WARNING missing geometry for {name}')
            continue
        mapper = proj.get(name, proj['lower'])
        polygons = []
        for poly in geometry_polygons(geom, arcs):
            rings = []
            for ring in poly:
                mapped = [mapper(lon, lat) for lon, lat in ring]
                if len(mapped) >= 3:
                    rings.append(mapped)
            if rings:
                polygons.append(rings)
        height = 0.13 + 0.48 * ((math.log10(state['pop']) - lp_min) / (lp_max - lp_min))
        mat = make_mat(f"State_{state['abbr']}", '#5b6b8c', metallic=0.05, roughness=0.46)
        obj = state_mesh(f"State_{state['abbr']}", polygons, height, mat)
        obj.parent = root
        obj['state_name'] = name
        obj['state_abbr'] = state['abbr']
        obj['population'] = state['pop']
        state_objs.append(obj)

    ring = torus_mesh('SelectorRing', 0.5, 0.022, 64, 10, ring_mat, (0.0, 0.55, 0.0))

    return root, state_objs, ring, board_mat, ring_mat


def export_glb(root, filepath):
    model_root = bpy.data.objects.get('PeopleRoot')
    if model_root:
        root = model_root
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for child in root.children_recursive:
        child.select_set(True)
    ring = bpy.data.objects.get('SelectorRing')
    if ring and ring.parent is None:
        ring.select_set(True)
    bpy.context.view_layer.objects.active = root
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(filepath), export_format='GLB', use_selection=True,
        export_apply=True, export_yup=True, export_cameras=False, export_lights=False
    )
    print(f'[people] exported {filepath} ({os.path.getsize(filepath)} bytes)')


def add_area(name, loc, energy, size, color, target=(0, 0, 0.35)):
    data = bpy.data.lights.new(name, 'AREA')
    data.energy = energy
    data.size = size
    data.color = rgba(color)[:3]
    obj = bpy.data.objects.new(name, data)
    obj.location = Vector(loc)
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(obj)
    return obj


def setup_world(bg='#0b1328', floor_color='#0a1024'):
    world = bpy.data.worlds.new('World')
    bpy.context.scene.world = world
    world.use_nodes = True
    node = world.node_tree.nodes['Background']
    node.inputs['Color'].default_value = rgba(bg)
    node.inputs['Strength'].default_value = 0.55
    floor_mat = make_mat('RenderFloor', floor_color, metallic=0.25, roughness=0.42)
    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 0, -BOARD_THICK - 0.19))
    plane = bpy.context.active_object
    plane.name = 'RenderFloor'
    plane.data.materials.append(floor_mat)


def setup_camera(loc, target, lens=52):
    data = bpy.data.cameras.new('PreviewCam')
    data.lens = lens
    cam = bpy.data.objects.new('PreviewCam', data)
    cam.location = Vector(loc)
    cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(cam)
    bpy.context.scene.camera = cam
    return cam


def lights():
    add_area('Key', (-2.8, -4.2, 5.6), 1050, 5.0, '#eef6ff')
    add_area('Fill', (4.6, -1.2, 3.4), 620, 4.2, '#c4b5fd')
    add_area('Rim', (1.2, 4.8, 4.2), 700, 4.0, '#67e8f9')
    add_area('Warm', (2.0, -3.4, 2.2), 260, 2.6, '#ffd166')


def style_states_for_render(state_objs, ring):
    """A vivid data-like palette for marketing renders (runtime colors come from Three.js)."""
    for i, obj in enumerate(state_objs):
        mat = obj.data.materials[0]
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        # deterministic varied palette based on position hash
        co = obj.bound_box[0]
        key = int(abs(co[0] * 31 + co[1] * 57 + i * 0.13) * 10) % len(HERO_PALETTE)
        color = HERO_PALETTE[key]
        bsdf.inputs['Base Color'].default_value = rgba(color)
        bsdf.inputs['Roughness'].default_value = 0.42
        bsdf.inputs['Metallic'].default_value = 0.08
        if 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = rgba(color)
            bsdf.inputs['Emission Strength'].default_value = 0.12
    # place selector ring around a prominent state (Texas = State_TX)
    tx = bpy.data.objects.get('State_TX')
    if tx:
        xs = [v.co.x for v in tx.data.vertices]
        ys = [v.co.y for v in tx.data.vertices]
        zs = [v.co.z for v in tx.data.vertices]
        cx, cy = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2
        sx = (max(xs) - min(xs)) / 2 * 1.08
        sy = (max(ys) - min(ys)) / 2 * 1.08
        ring.location = Vector((cx, cy, max(zs) + 0.03))
        ring.scale = Vector((sx / 0.5, sy / 0.5, 1.0))
    if ring.data.materials:
        bsdf = ring.data.materials[0].node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Emission Strength'].default_value = 3.5


def render_hero(state_objs, ring):
    setup_world()
    lights()
    setup_camera((0.3, -9.4, 7.7), (0.0, 0.05, 0.18), lens=50)
    style_states_for_render(state_objs, ring)
    os.makedirs(RENDERS, exist_ok=True)
    path = os.path.join(RENDERS, 'hero.png')
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f'[people] rendered {path}')


def render_icon(state_objs, ring):
    scene = bpy.context.scene
    scene.render.resolution_x = 720
    scene.render.resolution_y = 720
    cam = scene.camera
    old_loc, old_rot = cam.location.copy(), cam.rotation_euler.copy()
    old_lens = cam.data.lens
    cam.data.lens = 48
    cam.location = Vector((0.0, -2.4, 11.4))
    cam.rotation_euler = (Vector((0.0, 0.0, 0.12)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    path = os.path.join(RENDERS, 'icon.png')
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print(f'[people] rendered {path}')
    cam.location, cam.rotation_euler, cam.data.lens = old_loc, old_rot, old_lens
    scene.render.resolution_x = 1280
    scene.render.resolution_y = 900


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    no_render = '--no-render' in argv
    render_only = '--render-only' in argv
    if not render_only:
        reset_scene()
        root, state_objs, ring, board_mat, ring_mat = build_model()
        export_glb(root, MODEL_PATH)
    if not no_render:
        if render_only:
            reset_scene()
            root, state_objs, ring, board_mat, ring_mat = build_model()
        render_hero(state_objs, ring)
        render_icon(state_objs, ring)


if __name__ == '__main__':
    main()

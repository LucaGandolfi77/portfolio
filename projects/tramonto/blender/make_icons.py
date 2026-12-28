"""Render the Sunset Compass PWA icons from a small Blender scene.

Run headless from the repository root:
  blender --background --python projects/tramonto/blender/make_icons.py
Then resize with sips (see README) to produce 192 / 180 variants.
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ICONS = os.path.normpath(os.path.join(HERE, '..', 'icons'))
OUT = os.path.join(ICONS, 'icon-512.png')


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def mat(name, color, rough=0.4, metal=0.0, alpha=1.0, emit=None, emit_strength=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexrgb(color)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if alpha < 1.0:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            try:
                m.blend_method = 'BLEND'
            except Exception:
                pass
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(emit)
        b.inputs['Emission Strength'].default_value = emit_strength
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    return scene


def add_mesh(name, bm, material, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if material is not None:
        me.materials.append(material)
    return obj


def ring_bm(r_in, r_out, z0, z1, segs=72):
    bm = bmesh.new()
    rings = {k: [] for k in ('ib', 'ob', 'it', 'ot')}
    for i in range(segs):
        a = math.tau * i / segs
        s, c = math.sin(a), math.cos(a)
        rings['ib'].append(bm.verts.new((r_in * s, r_in * c, z0)))
        rings['ob'].append(bm.verts.new((r_out * s, r_out * c, z0)))
        rings['it'].append(bm.verts.new((r_in * s, r_in * c, z1)))
        rings['ot'].append(bm.verts.new((r_out * s, r_out * c, z1)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((rings['it'][i], rings['ot'][i], rings['ot'][j], rings['it'][j]))
        bm.faces.new((rings['ib'][j], rings['ob'][j], rings['ob'][i], rings['ib'][i]))
        bm.faces.new((rings['ob'][i], rings['ob'][j], rings['ot'][j], rings['ot'][i]))
        bm.faces.new((rings['ib'][j], rings['ib'][i], rings['it'][i], rings['it'][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def disc_bm(radius, depth, segs=64):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs,
                          radius1=radius, radius2=radius, depth=depth)
    return bm


def sphere_bm(radius, segs=(20, 14)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs[0], v_segments=segs[1], radius=radius)
    return bm


def ridge_poly(name, xs, ys, material, y):
    bm = bmesh.new()
    pts = list(zip(xs, ys))
    front = [bm.verts.new((x, y, z)) for x, z in pts]
    bm.faces.new(front)
    # thin extrusion along +Y
    back = [bm.verts.new((x, y + 0.08, z)) for x, z in pts]
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], back[i], back[j], front[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add_mesh(name, bm, material)


def sparkle(name, cx, cz, r, material, y=-0.6):
    verts = [(cx, y, cz + r), (cx + r * 0.24, y, cz + r * 0.24),
             (cx + r, y, cz), (cx + r * 0.24, y, cz - r * 0.24),
             (cx, y, cz - r), (cx - r * 0.24, y, cz - r * 0.24),
             (cx - r, y, cz), (cx - r * 0.24, y, cz + r * 0.24)]
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in verts]
    bm.faces.new(vs)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return add_mesh(name, bm, material)


def main():
    reset()
    scene = bpy.context.scene
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except Exception:
        pass
    try:
        scene.eevee.taa_render_samples = 32
    except Exception:
        pass
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGBA'
    scene.render.film_transparent = False

    # --- Gradient backdrop -------------------------------------------------
    bg_mat = bpy.data.materials.new('IconBackground')
    bg_mat.use_nodes = True
    nt = bg_mat.node_tree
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
    stops = [(0.0, '#052a3d'), (0.35, '#0b1238'), (0.68, '#2c1754'), (1.0, '#8a315f')]
    el = ramp.color_ramp.elements
    el[0].position, el[0].color = stops[0][0], hexrgb(stops[0][1])
    el[1].position, el[1].color = stops[3][0], hexrgb(stops[3][1])
    for pos, col in stops[1:3]:
        e = el.new(pos)
        e.color = hexrgb(col)
    links.new(ramp.outputs['Color'], emission.inputs['Color'])
    links.new(emission.outputs['Emission'], out.inputs['Surface'])

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(8.0, 0.04, 8.0), verts=bm.verts)
    add_mesh('Backdrop', bm, bg_mat, loc=(0, 3.2, 0))

    # --- Glass medallion petto --------------------------------------------
    glass_rim = mat('IconRim', '#e8c58f', rough=0.22, metal=0.85, emit='#ffbf70', emit_strength=0.25)
    glass_face = mat('IconGlass', '#1a2a68', rough=0.18, metal=0.55, alpha=0.78, emit='#1a2a68', emit_strength=0.35)
    glass_ring_dark = mat('IconRingDark', '#0a102c', rough=0.32, metal=0.6)
    glow_ring = mat('IconGlow', '#ffb36b', rough=0.4, alpha=0.32, emit='#ff9d5c', emit_strength=1.8)

    # Outer bezel ring in XZ plane (built in XY, rotated 90° around X)
    add_mesh('Bezel', ring_bm(1.04, 1.18, -0.06, 0.06, 96), glass_rim, rot=(math.pi / 2, 0, 0))
    add_mesh('BezelInner', ring_bm(0.96, 1.04, -0.04, 0.05, 96), glass_ring_dark, rot=(math.pi / 2, 0, 0))
    add_mesh('GlassFace', disc_bm(0.96, 0.05, 72), glass_face, loc=(0, 0.0, 0), rot=(math.pi / 2, 0, 0))
    # subtle gloss highlight on upper-left of the glass
    gloss = mat('IconGloss', '#ffffff', rough=0.2, alpha=0.28, emit='#ffffff', emit_strength=0.4)
    gloss_obj = add_mesh('GlossA', sphere_bm(0.5, (18, 10)), gloss, loc=(-0.34, -0.16, 0.4))
    gloss_obj.scale = (0.55, 0.05, 0.16)
    gloss_obj.rotation_euler = (0, -0.7, 0)

    # --- Sunset glow + sun -------------------------------------------------
    halo = mat('IconHalo', '#ff9d5c', rough=0.4, alpha=0.26, emit='#ff9450', emit_strength=2.4)
    add_mesh('Halo', disc_bm(0.56, 0.02, 48), halo, loc=(0.05, -0.14, 0.18), rot=(math.pi / 2, 0, 0))
    sun_mat = mat('IconSun', '#ffc45c', rough=0.25, emit='#ff9d3f', emit_strength=2.2)
    add_mesh('Sun', sphere_bm(0.30, (28, 18)), sun_mat, loc=(0.05, -0.3, 0.16))

    # --- Layered mountain silhouettes in front of the sun -----------------
    far_mat = mat('IconRidgeFar', '#302b68', rough=0.7, emit='#302b68', emit_strength=0.18)
    near_mat = mat('IconRidgeNear', '#141638', rough=0.8, emit='#141638', emit_strength=0.1)
    pts_far = [(-0.82, -0.5), (-0.82, -0.14), (-0.58, -0.34), (-0.36, -0.04), (-0.12, -0.32),
               (0.10, -0.02), (0.32, -0.28), (0.56, -0.08), (0.82, -0.3), (0.82, -0.5)]
    ridge_poly('RidgeFar', [p[0] for p in pts_far], [p[1] for p in pts_far], far_mat, y=-0.38)
    pts_near = [(-0.72, -0.62), (-0.72, -0.34), (-0.44, -0.5), (-0.2, -0.24), (0.04, -0.46),
                (0.26, -0.2), (0.48, -0.42), (0.72, -0.3), (0.72, -0.62)]
    ridge_poly('RidgeNear', [p[0] for p in pts_near], [p[1] for p in pts_near], near_mat, y=-0.46)

    # --- Compass tick accents (top arc) ------------------------------------
    tick_mat = mat('IconTicks', '#ffe2ad', rough=0.3, metal=0.3, emit='#ffd38a', emit_strength=1.1)
    for i in range(11):
        a = math.radians(90 + (i - 5) * 9.5)
        r = 0.78
        cx, cz = math.cos(a) * r, math.sin(a) * r
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.035, 0.03, 0.13 if i == 5 else 0.085), verts=bm.verts)
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(math.pi / 2 - a, 4, 'Y'), verts=bm.verts)
        add_mesh(f'Tick_{i}', bm, tick_mat, loc=(cx, -0.3, cz))

    # north pointer at top of bezel
    ptr_mat = mat('IconPointer', '#ffd166', rough=0.25, emit='#ffb347', emit_strength=2.6)
    bm = bmesh.new()
    v = [bm.verts.new(p) for p in ((0, 0, 1.34), (0.13, 0, 1.48), (0, 0.05, 1.56), (-0.13, 0, 1.48))]
    bm.faces.new(v)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    add_mesh('NorthPointer', bm, ptr_mat, rot=(0, 0, 0))

    # --- Sparkles ----------------------------------------------------------
    spark_mat = mat('IconSpark', '#ffffff', rough=0.2, emit='#ffffff', emit_strength=2.5)
    sparkle('SparkA', 0.86, 0.86, 0.2, spark_mat, y=-0.7)
    sparkle('SparkB', -0.98, -0.55, 0.11, spark_mat, y=-0.7)
    sparkle('SparkC', -0.72, 0.95, 0.08, mat('IconSparkBlue', '#8fe9ff', emit='#8fe9ff', emit_strength=2.2), y=-0.7)

    # --- Lights & camera ---------------------------------------------------
    world = bpy.data.worlds.new('IconWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = hexrgb('#070a20')
        bg.inputs['Strength'].default_value = 0.4
    scene.world = world

    def light(name, kind, loc, color, energy, size=3.0):
        ld = bpy.data.lights.new(name, kind)
        ld.color = hexrgb(color)[:3]
        ld.energy = energy
        if kind == 'AREA':
            ld.size = size
        obj = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(obj)
        obj.location = loc
        d = Vector((0, 0, 0)) - obj.location
        obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        return obj

    light('IconKey', 'AREA', (-2.8, -4.0, 3.2), '#ffd9ad', 380, 4.0)
    light('IconRim', 'AREA', (3.0, -3.0, -2.2), '#7ab8ff', 260, 4.0)

    cam_data = bpy.data.cameras.new('IconCamera')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 3.35
    cam = bpy.data.objects.new('IconCamera', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -8.0, 0.0)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    scene.camera = cam

    os.makedirs(ICONS, exist_ok=True)
    scene.render.filepath = OUT
    bpy.ops.render.render(write_still=True)
    print('Rendered', OUT)


if __name__ == '__main__':
    main()

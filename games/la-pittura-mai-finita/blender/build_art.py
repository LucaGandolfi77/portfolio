"""
La Pittura Mai Finita - Blender cover pipeline.

Renders the palette/studio still life used as the game cover. The game stays
Canvas 2D, zero-dependency and offline; the cover is pre-rendered 2D.

Run:
    /Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
        --background --factory-startup --python blender/build_art.py
    bash blender/export_art.sh

Outputs (after export):
    art/cover-portrait.webp   1200x1600 cover
    art/cover-wide.webp       1600x900 cover
    art/og.webp               1200x630 social image
    icons/icon-*.png          PWA icons derived from the cover
"""
import bpy
import math
import os
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "art")
TMP = os.path.join(ROOT, "blender", "renders")
os.makedirs(os.path.join(OUT, "ritratti"), exist_ok=True)
os.makedirs(TMP, exist_ok=True)

# sRGB palette
INK = "#12100e"
PAPER = "#efe6d4"
CLAY = "#d7c3a8"
CLAY_LIGHT = "#e6d5bd"
CLAY_DARK = "#b49d82"
COAT = "#75604b"
COAT_LIGHT = "#8d745b"
COAT_DARK = "#5a493a"
SAGE = "#8c9d82"
SAGE_DARK = "#697b61"
OCHRE = "#c9a76a"
TERRA = "#b56a50"
HAIR = "#4d3a2b"
NIGHT = "#3d3630"

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "BLENDER_WORKBENCH"
scene.display.render_aa = "16"
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.compression = 100
scene.view_settings.view_transform = "Standard"
sh = scene.display.shading
sh.light = "FLAT"
sh.color_type = "MATERIAL"
sh.show_shadows = False
sh.show_cavity = True
sh.cavity_type = "BOTH"
sh.show_object_outline = True
sh.object_outline_color = (0.035, 0.03, 0.025)
if hasattr(sh, "show_specular_highlight"):
    sh.show_specular_highlight = False
for _studio in ("paint.sl", "basic.sl", "studio.sl"):
    try:
        sh.studio_light = _studio
        break
    except Exception:
        continue

cam_data = bpy.data.cameras.new("Cam")
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
cam_data.type = "ORTHO"
scene.camera = cam


def srgb(hexstr):
    h = hexstr.lstrip("#")
    v = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


_mats = {}


def mat(hexstr):
    if hexstr not in _mats:
        m = bpy.data.materials.new(hexstr)
        m.diffuse_color = (*srgb(hexstr), 1)
        _mats[hexstr] = m
    return _mats[hexstr]


def clear():
    for o in list(bpy.data.objects):
        if o is cam:
            continue
        bpy.data.objects.remove(o, do_unlink=True)


def empty(name, loc=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.2
    scene.collection.objects.link(o)
    if parent:
        o.parent = parent
    o.location = loc
    return o


def attach(o, parent, loc):
    o.parent = parent
    o.location = loc
    return o


def cube(name, loc, size, color, parent=None, rot=None, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1)
    o = bpy.context.object
    o.name = name
    o.scale = size
    if rot:
        o.rotation_euler = rot
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def sphere(name, loc, r, color, scale=(1, 1, 1), parent=None, seg=24, ring=14, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def cyl(name, loc, r, d, color, verts=16, rot=(0, 0, 0), parent=None, smooth=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def cone(name, loc, r1, r2, d, color, verts=16, rot=(0, 0, 0), parent=None, smooth=True):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    if smooth:
        for p in o.data.polygons:
            p.use_smooth = True
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def torus(name, loc, major, minor, color, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=32, minor_segments=8)
    o = bpy.context.object
    o.name = name
    o.rotation_euler = rot
    o.data.materials.append(mat(color))
    if parent:
        attach(o, parent, loc)
    else:
        o.location = loc
    return o


def limb(name, p1, p2, r, color, parent=None):
    p1, p2 = Vector(p1), Vector(p2)
    mid = (p1 + p2) / 2
    d = p2 - p1
    o = cyl(name, mid, r, d.length, color, verts=12, parent=parent, smooth=True)
    o.rotation_euler = d.to_track_quat("Z", "Y").to_euler()
    sphere(name + "_a", p1, r, color, parent=parent, seg=12, ring=8)
    sphere(name + "_b", p2, r, color, parent=parent, seg=12, ring=8)
    return o


def set_camera(angle_deg, ortho, center_z):
    a = math.radians(angle_deg)
    cam_data.ortho_scale = ortho
    cam.location = (0, -20 * math.cos(a), center_z + 20 * math.sin(a))
    cam.rotation_euler = (math.radians(90) - a, 0, 0)


def render(path, w, h, transparent, bg=(0.02, 0.018, 0.015, 1)):
    scene.render.film_transparent = transparent
    if not transparent:
        world = scene.world
        if world is None:
            world = bpy.data.worlds.new("World")
            scene.world = world
        world.color = bg[:3]
        sh.background_type = "VIEWPORT"
        sh.background_color = bg[:3]
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ---------------------------------------------------------------------------
# figures
# ---------------------------------------------------------------------------
def figure(
    head_z=3.4,
    coat=COAT,
    dress=None,
    hair=HAIR,
    hood=False,
    raised_left=False,
    arm_out_right=False,
    arms_wide=False,
    hands_lap=False,
    lapels=False,
    head_scale=(0.95, 0.9, 1.05),
    skin=CLAY,
):
    root = empty("root")
    body_top = head_z - 0.72
    body_bottom = 1.05 if dress is None else 0.18

    # legs / dress
    if dress is None:
        cube("leg_l", (-0.28, 0, 0.55), (0.44, 0.55, 1.0), COAT_DARK, root)
        cube("leg_r", (0.28, 0, 0.55), (0.44, 0.55, 1.0), COAT_DARK, root)
        cube("shoe_l", (-0.28, -0.15, 0.1), (0.52, 0.78, 0.2), INK, root)
        cube("shoe_r", (0.28, -0.15, 0.1), (0.52, 0.78, 0.2), INK, root)
        cone("coat", (0, 0, (body_bottom + body_top) / 2), 0.9, 0.72,
             body_top - body_bottom, coat, verts=20, parent=root)
        cube("coat_opening", (0, -0.69, (body_bottom + body_top) / 2),
             (0.06, 0.06, body_top - body_bottom - 0.15), shade(coat, 0.7), root)
    else:
        cone("dress", (0, 0, (body_bottom + body_top) / 2), 1.12, 0.68,
             body_top - body_bottom, dress, verts=20, parent=root)
        for x, r in ((-0.5, 0.07), (-0.18, 0.05), (0.2, 0.05), (0.52, 0.07)):
            cube("fold", (x, -0.78, (body_bottom + 0.55)), (r, 0.06, 1.35), shade(dress, 0.88), root)
        cube("belt", (0, -0.72, body_top - 0.55), (1.3, 0.08, 0.12), OCHRE, root)

    # shoulders
    for side in (-1, 1):
        sphere("shoulder", (side * 0.62, 0, body_top - 0.02), 0.28, coat,
               scale=(1.15, 0.9, 0.8), parent=root)

    # shirt / lapels
    if lapels:
        cube("shirt", (0, -0.6, body_top - 0.25), (0.48, 0.08, 0.55), PAPER, root)
        cube("lapel_l", (-0.3, -0.63, body_top - 0.35), (0.17, 0.08, 0.9), COAT_LIGHT, root,
             rot=(0, math.radians(-14), 0))
        cube("lapel_r", (0.3, -0.63, body_top - 0.35), (0.17, 0.08, 0.9), COAT_LIGHT, root,
             rot=(0, math.radians(14), 0))
        for z in (body_top - 0.55, body_top - 0.85, body_top - 1.15):
            sphere("button", (0, -0.69, z), 0.07, OCHRE, parent=root, seg=10, ring=6)
    else:
        cube("collar_l", (-0.18, -0.62, body_top + 0.14), (0.22, 0.08, 0.12), PAPER, root,
             rot=(0, 0, math.radians(18)))
        cube("collar_r", (0.18, -0.62, body_top + 0.14), (0.22, 0.08, 0.12), PAPER, root,
             rot=(0, 0, math.radians(-18)))

    # neck + head
    cyl("neck", (0, 0, head_z - 0.55), 0.24, 0.42, skin, verts=12, parent=root)
    sphere("head", (0, 0, head_z), 0.62, skin, scale=head_scale, parent=root, seg=28, ring=18)
    if hood:
        sphere("hood", (0, 0.3, head_z + 0.03), 0.78, NIGHT,
               scale=(1.05, 0.95, 1.12), parent=root, seg=24, ring=14)
        cone("hood_peak", (0, 0.38, head_z + 0.58), 0.52, 0, 0.75, NIGHT, verts=12, parent=root)
    elif hair:
        sphere("hair", (0, 0.3, head_z + 0.05), 0.66, hair,
               scale=(1.02, 0.88, 1.03), parent=root, seg=24, ring=14)

    # arms
    sh_l = (-0.62, 0, body_top)
    sh_r = (0.62, 0, body_top)
    hands = {}

    def arm(side, pts):
        for i in range(len(pts) - 1):
            limb(f"arm_{side}_{i}", pts[i], pts[i + 1], 0.16 if i == 0 else 0.14, coat, root)
        hands[side] = pts[-1]

    if raised_left:
        arm("l", [sh_l, (-0.92, -0.12, body_top + 0.25), (-1.02, -0.25, body_top + 0.85)])
        arm("r", [sh_r, (0.98, -0.16, body_top - 1.12)])
    elif arms_wide:
        arm("l", [sh_l, (-1.02, -0.1, body_top - 0.15), (-1.25, -0.22, body_top - 0.2)])
        arm("r", [sh_r, (1.02, -0.1, body_top - 0.15), (1.25, -0.22, body_top - 0.2)])
    elif arm_out_right:
        arm("l", [sh_l, (-0.98, -0.16, body_top - 1.12)])
        arm("r", [sh_r, (0.95, -0.25, body_top - 0.12), (1.28, -0.5, body_top - 0.24)])
    elif hands_lap:
        arm("l", [sh_l, (-0.5, -0.3, body_top - 0.35), (-0.1, -0.58, body_top - 0.58)])
        arm("r", [sh_r, (0.5, -0.3, body_top - 0.35), (0.1, -0.58, body_top - 0.58)])
    else:
        arm("l", [sh_l, (-0.98, -0.16, body_top - 1.12)])
        arm("r", [sh_r, (0.98, -0.16, body_top - 1.12)])

    for side, p in hands.items():
        sphere("hand_" + side, p, 0.2, skin, scale=(0.9, 0.9, 0.8), parent=root)
    return root

def shade(hexstr, factor):
    h = hexstr.lstrip("#")
    v = [max(0, min(255, round(int(h[i:i + 2], 16) * factor))) for i in (0, 2, 4)]
    return "#%02x%02x%02x" % tuple(v)


# ---------------------------------------------------------------------------
# scenes
# ---------------------------------------------------------------------------
# head_z chosen to roughly match each enemy's volto ellipse in nemici.js
PORTRAITS = [
    ("tela-bianca", dict(head_z=3.4, coat=CLAY_DARK, dress=COAT, raised_left=False, lapels=False), "il primo corpo, ancora senza volto"),
    ("il-commiato", dict(head_z=3.45, coat=COAT, raised_left=True, lapels=True), "l'uomo che saluta mentre ti cancella"),
    ("l-attesa", dict(head_z=3.0, coat=COAT, dress=SAGE, hands_lap=True, hair=HAIR), "la donna seduta, le mani in grembo"),
    ("il-male-in-figura", dict(head_z=3.45, coat=NIGHT, hood=True, arms_wide=True), "la marea con un volto"),
    ("tecla", dict(head_z=3.25, coat=COAT, dress=TERRA, arm_out_right=True), "la mano tesa verso di te"),
]


def make_portrait(name, kwargs):
    clear()
    figure(**kwargs)
    set_camera(6, 4.6, 2.12)
    render(os.path.join(TMP, f"ritratto-{name}.png"), 900, 1200, True)


def make_empty_frame():
    clear()
    root = empty("root")
    # ornate wooden frame
    cube("frame_t", (0, 0, 3.9), (3.3, 0.36, 0.3), OCHRE, root)
    cube("frame_b", (0, 0, 0.55), (3.3, 0.36, 0.3), OCHRE, root)
    cube("frame_l", (-1.55, 0, 2.2), (0.3, 0.36, 3.6), OCHRE, root)
    cube("frame_r", (1.55, 0, 2.2), (0.3, 0.36, 3.6), OCHRE, root)
    cube("frame_in_t", (0, -0.12, 3.72), (2.7, 0.08, 0.08), INK, root)
    cube("frame_in_b", (0, -0.12, 0.73), (2.7, 0.08, 0.08), INK, root)
    cube("frame_in_l", (-1.37, -0.12, 2.2), (0.08, 0.08, 2.9), INK, root)
    cube("frame_in_r", (1.37, -0.12, 2.2), (0.08, 0.08, 2.9), INK, root)
    # dark canvas, with the horizon line that the game's geometry uses
    cube("canvas", (0, 0.12, 2.2), (2.7, 0.06, 2.9), "#26211c", root)
    cube("horizon", (0, -0.01, 2.2), (2.7, 0.04, 0.08), COAT_LIGHT, root)
    set_camera(4, 4.6, 2.15)
    render(os.path.join(TMP, "ritratto-il-male.png"), 900, 1200, True)


def make_cover():
    clear()
    root = empty("root")

    # table / cloth
    cube("table", (0, 0, -0.12), (9.0, 11.0, 0.2), "#3a2e24", root)
    sphere("cloth", (0.9, -1.6, 0.02), 1.9, SAGE_DARK,
           scale=(1.4, 1.0, 0.04), parent=root, seg=24, ring=12)

    # palette
    sphere("palette", (-0.7, 0.1, 0.1), 1.7, "#c9b089",
           scale=(1.25, 1.0, 0.07), parent=root, seg=28, ring=14)
    sphere("thumb_hole", (-1.55, 0.72, 0.18), 0.3, "#3a2e24",
           scale=(1, 0.8, 0.08), parent=root, seg=18, ring=10)
    daubs = [
        (-1.05, 0.65, TERRA, 0.24), (-1.5, -0.1, OCHRE, 0.28),
        (-0.3, 0.55, SAGE, 0.2), (0.25, -0.15, "#e8dcc8", 0.22),
        (-0.75, -0.55, "#8a5a44", 0.18), (0.1, 0.85, TERRA, 0.16),
        (-1.8, -0.55, "#b8a24a", 0.15),
    ]
    for i, (x, y, col, r) in enumerate(daubs):
        sphere("daub", (x, y, 0.2), r, col, scale=(1.0, 0.8, 0.25),
               parent=root, seg=16, ring=10)

    # brushes on the table
    for i, (x, y, ang, length, tip) in enumerate((
        (-2.3, -1.6, 0.55, 3.6, OCHRE),
        (-1.6, -2.2, 0.95, 3.2, TERRA),
        (1.1, -1.4, -0.35, 3.8, PAPER),
        (2.0, 0.4, -0.8, 3.0, OCHRE),
    )):
        cyl("handle", (x, y, 0.22), 0.075, length, "#6a4f37", verts=8,
            rot=(math.radians(90), 0, ang), parent=root)
        cone("tip", (x + math.sin(ang) * length / 2, y - math.cos(ang) * length / 2, 0.22),
             0.12, 0, 0.42, tip, verts=10, rot=(math.radians(90), 0, ang), parent=root)

    # a jar with more brushes, top right
    cyl("jar", (2.0, 1.8, 0.45), 0.5, 0.9, "#8f7d67", verts=16, parent=root)
    for i, (dx, dy, ang) in enumerate(((-0.2, 0.2, 0.15), (0.1, -0.1, -0.2), (0.25, 0.15, 0.35))):
        cyl("jar_brush", (2.0 + dx, 1.8 + dy, 1.1), 0.04, 1.8, COAT, verts=8,
            rot=(math.radians(90), 0, ang), parent=root)

    # a raw canvas corner, top left
    cube("canvas_board", (-2.4, 1.9, 0.05), (2.0, 2.4, 0.12), PAPER, root)
    cube("canvas_frame", (-2.4, 3.15, 0.05), (2.2, 0.16, 0.12), OCHRE, root)
    cube("canvas_frame2", (-3.45, 1.9, 0.05), (0.16, 2.4, 0.12), OCHRE, root)

    set_top_camera(6.6)
    render(os.path.join(TMP, "cover-portrait.png"), 1200, 1600, False, (0.018, 0.015, 0.012, 1))
    set_top_camera(7.2)
    render(os.path.join(TMP, "cover-wide.png"), 1600, 900, False, (0.018, 0.015, 0.012, 1))


def set_top_camera(ortho):
    cam_data.ortho_scale = ortho
    cam.location = (0, 0, 12)
    cam.rotation_euler = (0, 0, 0)

def make_icon():
    clear()
    root = empty("root")
    # dark square, framed painted stroke + brush
    cube("bg", (0, 2.0, 0), (5.6, 0.2, 5.6), "#1a1714", root)
    cube("frame_t", (0, 1.4, 1.7), (3.4, 0.3, 0.34), OCHRE, root)
    cube("frame_b", (0, 1.4, -1.7), (3.4, 0.3, 0.34), OCHRE, root)
    cube("frame_l", (-1.7, 1.4, 0), (0.34, 0.3, 3.4), OCHRE, root)
    cube("frame_r", (1.7, 1.4, 0), (0.34, 0.3, 3.4), OCHRE, root)
    # rough painted stroke inside the frame
    for i, (x, z, w, h, rot) in enumerate((
        (-0.65, 0.6, 1.5, 0.55, 18), (-0.2, 0.25, 1.8, 0.65, -8),
        (0.25, -0.35, 1.6, 0.6, 12), (0.7, -0.75, 1.0, 0.5, -18)
    )):
        cube("stroke", (x, 1.25, z), (w, 0.12, h), TERRA if i % 2 else OCHRE, root,
             rot=(0, 0, math.radians(rot)))
    # brush
    cyl("brush", (0.9, 1.15, -0.2), 0.1, 3.2, COAT, verts=8,
        rot=(0, math.radians(55), 0), parent=root)
    cone("brush_tip", (1.35, 1.1, 1.05), 0.22, 0, 0.55, PAPER, verts=8,
         rot=(0, math.radians(55), 0), parent=root)
    set_camera(0, 5.6, 0)
    render(os.path.join(TMP, "icon-512.png"), 512, 512, False, (0.02, 0.018, 0.015, 1))


if __name__ == "__main__":
    make_cover()
    print("DONE", TMP)

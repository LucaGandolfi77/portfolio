import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "3d"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_render(res_x=320, res_y=320, samples=16):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = samples
    scene.render.resolution_x = res_x
    scene.render.resolution_y = res_y
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.view_settings.view_transform = "Standard"
    scene.view_settings.look = "None"
    return scene


def setup_lighting():
    # World ambient
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (1.0, 0.96, 1.0, 1.0)
        bg.inputs["Strength"].default_value = 0.55

    def add_light(name, ltype, loc, rot_deg, energy, color=(1, 1, 1), size=3.0):
        ldata = bpy.data.lights.new(name=name, type=ltype)
        ldata.energy = energy
        ldata.color = color
        if ltype == "AREA":
            ldata.size = size
        lobj = bpy.data.objects.new(name=name, object_data=ldata)
        bpy.context.collection.objects.link(lobj)
        lobj.location = loc
        lobj.rotation_euler = Euler([math.radians(a) for a in rot_deg], "XYZ")
        return lobj

    add_light("KeyLight", "AREA", (3.2, -3.5, 4.5), (45, 0, 42), 180, (1.0, 0.97, 0.93), size=3.5)
    add_light("FillLight", "AREA", (-3.5, -2.5, 2.5), (60, 0, -50), 95, (0.88, 0.92, 1.0), size=4.0)
    add_light("RimLight", "AREA", (0.0, 3.8, 3.8), (-50, 0, 180), 120, (1.0, 0.9, 1.0), size=3.0)


def setup_camera(loc, target=(0, 0, 0), ortho_scale=3.2, lens=45, ortho=True):
    cam_data = bpy.data.cameras.new("Cam")
    if ortho:
        cam_data.type = "ORTHO"
        cam_data.ortho_scale = ortho_scale
    else:
        cam_data.type = "PERSP"
        cam_data.lens = lens
    cam_obj = bpy.data.objects.new("Cam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    cam_obj.location = Vector(loc)
    direction = Vector(target) - cam_obj.location
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_obj
    return cam_obj


def make_mat(name, color, roughness=0.35, metallic=0.0, coat=0.15, emission=None):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color[:3], 1.0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if emission and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission[:3], 1.0)
            bsdf.inputs["Emission Strength"].default_value = emission[3] if len(emission) > 3 else 1.5
    return mat


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def srgb_to_linear(rgb):
    return tuple(pow((c + 0.055) / 1.055, 2.4) if c > 0.04045 else c / 12.92 for c in rgb)


def mat_hex(name, hex_str, roughness=0.35, metallic=0.0, coat=0.15, emission=None):
    lin = srgb_to_linear(hex_rgb(hex_str))
    em = None
    if emission:
        em_lin = srgb_to_linear(hex_rgb(emission[0]))
        em = (*em_lin, emission[1])
    return make_mat(name, lin, roughness=roughness, metallic=metallic, coat=coat, emission=em)


def clear_meshes():
    for obj in list(bpy.data.objects):
        if obj.type in {"MESH", "CURVE"}:
            bpy.data.objects.remove(obj, do_unlink=True)
    for m in list(bpy.data.meshes):
        if m.users == 0:
            bpy.data.meshes.remove(m)


def set_smooth(obj):
    if obj.type == "MESH":
        for p in obj.data.polygons:
            p.use_smooth = True


def add_bevel(obj, width=0.03, segments=3):
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    mod.limit_method = "ANGLE"
    return mod


def render_to(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)


# ==================== CAKE GEOMETRY ====================
def create_cake_prism(shape, radius=0.82, height=0.52, z_base=0.08, name="CakeBody"):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()

    pts = []
    if shape == "circle":
        segs = 40
        for i in range(segs):
            a = 2 * math.pi * i / segs
            pts.append((radius * math.cos(a), radius * math.sin(a)))
    elif shape == "square":
        r = radius * 0.86
        # Rounded square
        corner = 0.16
        segs_c = 5
        centers = [(r - corner, r - corner), (-r + corner, r - corner), (-r + corner, -r + corner), (r - corner, -r + corner)]
        for ci, (cx, cy) in enumerate(centers):
            a0 = ci * math.pi / 2
            for s in range(segs_c + 1):
                a = a0 + (math.pi / 2) * (s / segs_c)
                pts.append((cx + corner * math.cos(a), cy + corner * math.sin(a)))
    elif shape == "heart":
        segs = 48
        for i in range(segs):
            t = 2 * math.pi * i / segs
            x = 16 * (math.sin(t) ** 3)
            y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
            pts.append((x * 0.052, (y + 1.5) * 0.052))
    elif shape == "star":
        pts_count = 10
        for i in range(pts_count):
            a = math.pi / 2 + 2 * math.pi * i / pts_count
            r = radius * (1.02 if i % 2 == 0 else 0.54)
            pts.append((r * math.cos(a), r * math.sin(a)))
    elif shape == "hexagon":
        for i in range(6):
            a = math.pi / 6 + 2 * math.pi * i / 6
            pts.append((radius * 0.94 * math.cos(a), radius * 0.94 * math.sin(a)))

    bottom_verts = [bm.verts.new((x, y, z_base)) for (x, y) in pts]
    top_verts = [bm.verts.new((x, y, z_base + height)) for (x, y) in pts]
    bm.faces.new(list(reversed(bottom_verts)))
    bm.faces.new(top_verts)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new([bottom_verts[i], bottom_verts[j], top_verts[j], top_verts[i]])

    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()
    add_bevel(obj, width=0.04, segments=3)
    set_smooth(obj)
    return obj


def render_cakes():
    clear_scene()
    setup_render(320, 320, samples=16)
    setup_lighting()
    setup_camera(loc=(0.0, -3.2, 2.2), target=(0.0, 0.0, 0.42), ortho_scale=2.55, ortho=True)

    # 1. Platter
    clear_meshes()
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=1.08, depth=0.08, location=(0, 0, 0.04))
    platter = bpy.context.active_object
    add_bevel(platter, 0.025, 3)
    set_smooth(platter)
    platter.data.materials.append(mat_hex("PlatterMat", "#fff5fb", roughness=0.18, coat=0.5))

    bpy.ops.mesh.primitive_torus_add(major_radius=1.02, minor_radius=0.035, location=(0, 0, 0.08))
    rim = bpy.context.active_object
    set_smooth(rim)
    rim.data.materials.append(mat_hex("RimMat", "#d8b4fe", roughness=0.25, coat=0.3))
    render_to("cake_platter.png")

    batters = {
        "vanilla": "#f5d08a",
        "chocolate": "#6e3f23",
        "strawberry": "#f48fb1",
        "matcha": "#84cc7e",
        "redvelvet": "#b91c3c",
    }
    icings = {
        "cream": ("#fffaf0", 0.25),
        "pink": ("#ff82b2", 0.22),
        "choco": ("#4a2815", 0.16),
        "caramel": ("#e08a24", 0.14),
        "blueberry": ("#7c6cf0", 0.20),
    }
    shapes = ["circle", "square", "heart", "star", "hexagon"]

    # 2. Cake bases
    for sh in shapes:
        for b_id, b_hex in batters.items():
            clear_meshes()
            body = create_cake_prism(sh, radius=0.78, height=0.50, z_base=0.08)
            body.data.materials.append(mat_hex(f"Bat_{b_id}", b_hex, roughness=0.62, coat=0.05))
            render_to(f"cake_base_{sh}_{b_id}.png")

    # 3. Cake icings
    for sh in shapes:
        for i_id, (i_hex, rough) in icings.items():
            clear_meshes()
            icing = create_cake_prism(sh, radius=0.81, height=0.18, z_base=0.50)
            icing.data.materials.append(mat_hex(f"Ice_{i_id}", i_hex, roughness=rough, coat=0.45))
            # Add cute frosting dollops around rim
            dollop_mat = mat_hex(f"Dol_{i_id}", i_hex, roughness=rough, coat=0.45)
            for k in range(8):
                a = 2 * math.pi * k / 8
                dx = 0.56 * math.cos(a)
                dy = 0.56 * math.sin(a)
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.075, location=(dx, dy, 0.68))
                sp = bpy.context.active_object
                sp.scale = (1.0, 1.0, 0.7)
                set_smooth(sp)
                sp.data.materials.append(dollop_mat)
            render_to(f"cake_icing_{sh}_{i_id}.png")

    # 4. Toppings (compact ring on z=0.71)
    toppings = ["stars", "berries", "sprinkles", "chocochips", "pearls"]
    for t_id in toppings:
        clear_meshes()
        ring_pts = [(0.36 * math.cos(2 * math.pi * k / 6), 0.36 * math.sin(2 * math.pi * k / 6)) for k in range(6)]
        if t_id == "stars":
            m_star = mat_hex("StarTop", "#fbbf24", roughness=0.22, metallic=0.25, coat=0.4)
            for idx, (x, y) in enumerate(ring_pts):
                bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.085, depth=0.04, location=(x, y, 0.72))
                st = bpy.context.active_object
                st.rotation_euler = (0.15 * math.sin(idx), 0.15 * math.cos(idx), idx * 0.6)
                add_bevel(st, 0.01, 2)
                set_smooth(st)
                st.data.materials.append(m_star)
        elif t_id == "berries":
            m_red = mat_hex("BerryR", "#e11d48", roughness=0.2, coat=0.5)
            m_blue = mat_hex("BerryB", "#2563eb", roughness=0.25, coat=0.4)
            for idx, (x, y) in enumerate(ring_pts):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.085, location=(x, y, 0.73))
                sp = bpy.context.active_object
                set_smooth(sp)
                sp.data.materials.append(m_red if idx % 2 == 0 else m_blue)
        elif t_id == "sprinkles":
            cols = ["#ec4899", "#38bdf8", "#22c55e", "#f59e0b", "#a855f7", "#ef4444"]
            for idx, (x, y) in enumerate(ring_pts):
                bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.025, depth=0.15, location=(x, y, 0.71))
                sp = bpy.context.active_object
                sp.rotation_euler = (math.pi / 2, 0.1, idx * 0.9)
                set_smooth(sp)
                sp.data.materials.append(mat_hex(f"Spr_{idx}", cols[idx], roughness=0.25, coat=0.4))
        elif t_id == "chocochips":
            m_ch = mat_hex("ChocChip", "#3b1d0e", roughness=0.28, coat=0.25)
            for idx, (x, y) in enumerate(ring_pts):
                bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.07, radius2=0.01, depth=0.11, location=(x, y, 0.73))
                cn = bpy.context.active_object
                set_smooth(cn)
                cn.data.materials.append(m_ch)
        elif t_id == "pearls":
            m_pr = mat_hex("Pearl", "#f8fafc", roughness=0.12, metallic=0.15, coat=0.7)
            for idx, (x, y) in enumerate(ring_pts):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.072, location=(x, y, 0.73))
                sp = bpy.context.active_object
                set_smooth(sp)
                sp.data.materials.append(m_pr)
        render_to(f"cake_topping_{t_id}.png")

    # 5. Garnishes (centered at 0, 0, z=0.76)
    garnishes = ["cherry", "candle", "flower", "macaron", "crown_top"]
    for g_id in garnishes:
        clear_meshes()
        if g_id == "cherry":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.16, location=(0, 0, 0.84))
            ch = bpy.context.active_object
            set_smooth(ch)
            ch.data.materials.append(mat_hex("Cherry", "#ef4444", roughness=0.12, coat=0.7))
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.02, depth=0.28, location=(0.06, 0, 1.05))
            st = bpy.context.active_object
            st.rotation_euler = (0, 0.4, 0)
            set_smooth(st)
            st.data.materials.append(mat_hex("Stem", "#16a34a", roughness=0.4))
        elif g_id == "candle":
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.08, depth=0.42, location=(0, 0, 0.89))
            c = bpy.context.active_object
            add_bevel(c, 0.01, 2)
            set_smooth(c)
            c.data.materials.append(mat_hex("Candle", "#fef08a", roughness=0.3, coat=0.2))
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.07, location=(0, 0, 1.18))
            fl = bpy.context.active_object
            fl.scale = (0.7, 0.7, 1.45)
            set_smooth(fl)
            fl.data.materials.append(mat_hex("Flame", "#f97316", roughness=0.2, emission=("#fb923c", 2.8)))
        elif g_id == "flower":
            m_pet = mat_hex("Petal", "#f472b6", roughness=0.25, coat=0.3)
            m_mid = mat_hex("FlMid", "#fde047", roughness=0.3)
            for k in range(5):
                a = 2 * math.pi * k / 5
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.10, location=(0.14 * math.cos(a), 0.14 * math.sin(a), 0.78))
                p = bpy.context.active_object
                p.scale = (1.0, 1.0, 0.45)
                set_smooth(p)
                p.data.materials.append(m_pet)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.09, location=(0, 0, 0.80))
            m = bpy.context.active_object
            m.scale = (1.0, 1.0, 0.6)
            set_smooth(m)
            m.data.materials.append(m_mid)
        elif g_id == "macaron":
            m_mac = mat_hex("MacShell", "#38bdf8", roughness=0.28, coat=0.25)
            m_fil = mat_hex("MacFill", "#fff1f2", roughness=0.35)
            for zoff in (0.76, 0.90):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=0.20, location=(0, 0, zoff))
                s = bpy.context.active_object
                s.scale = (1.0, 1.0, 0.42)
                s.rotation_euler = (0.2, 0, 0)
                set_smooth(s)
                s.data.materials.append(m_mac)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.18, depth=0.06, location=(0, 0, 0.83))
            f = bpy.context.active_object
            f.rotation_euler = (0.2, 0, 0)
            set_smooth(f)
            f.data.materials.append(m_fil)
        elif g_id == "crown_top":
            m_gold = mat_hex("CrownG", "#fbbf24", roughness=0.18, metallic=0.65, coat=0.4)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.18, depth=0.12, location=(0, 0, 0.76))
            b = bpy.context.active_object
            set_smooth(b)
            b.data.materials.append(m_gold)
            for k in range(5):
                a = 2 * math.pi * k / 5
                bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.055, radius2=0.01, depth=0.16, location=(0.14 * math.cos(a), 0.14 * math.sin(a), 0.88))
                pt = bpy.context.active_object
                set_smooth(pt)
                pt.data.materials.append(m_gold)
        render_to(f"cake_garnish_{g_id}.png")


# ==================== PURBLE SHOP GEOMETRY ====================
def build_shop_feature(cat, opt_id):
    if cat == "hat":
        if opt_id == "crown":
            m = mat_hex("Crown", "#fbbf24", roughness=0.18, metallic=0.6, coat=0.4)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.34, depth=0.16, location=(0, 0, 0.74))
            o = bpy.context.active_object
            set_smooth(o)
            o.data.materials.append(m)
            for k in range(5):
                a = 2 * math.pi * k / 5
                bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.09, radius2=0.01, depth=0.24, location=(0.27 * math.cos(a), 0.27 * math.sin(a), 0.90))
                p = bpy.context.active_object
                set_smooth(p)
                p.data.materials.append(m)
        elif opt_id == "beret":
            m = mat_hex("Beret", "#ef4444", roughness=0.45)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.46, location=(0.06, 0, 0.76))
            o = bpy.context.active_object
            o.scale = (1.1, 0.95, 0.36)
            o.rotation_euler = (0, -0.18, 0)
            set_smooth(o)
            o.data.materials.append(m)
            bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.03, depth=0.14, location=(0.04, 0, 0.94))
            st = bpy.context.active_object
            set_smooth(st)
            st.data.materials.append(m)
        elif opt_id == "cap":
            m = mat_hex("Cap", "#3b82f6", roughness=0.35)
            m2 = mat_hex("CapBrim", "#1d4ed8", roughness=0.35)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.40, location=(0, 0, 0.70))
            o = bpy.context.active_object
            o.scale = (1.0, 1.0, 0.72)
            set_smooth(o)
            o.data.materials.append(m)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.36, depth=0.05, location=(0, -0.26, 0.68))
            br = bpy.context.active_object
            br.scale = (1.05, 0.75, 1.0)
            set_smooth(br)
            br.data.materials.append(m2)
        elif opt_id == "bow":
            m = mat_hex("Bow", "#ec4899", roughness=0.28, coat=0.2)
            for sx in (-0.22, 0.22):
                bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.18, radius2=0.04, depth=0.28, location=(sx, -0.05, 0.80))
                c = bpy.context.active_object
                c.rotation_euler = (0, math.pi / 2 if sx < 0 else -math.pi / 2, 0)
                set_smooth(c)
                c.data.materials.append(m)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.10, location=(0, -0.05, 0.80))
            k = bpy.context.active_object
            set_smooth(k)
            k.data.materials.append(mat_hex("BowMid", "#f9a8d4", roughness=0.25))
        elif opt_id == "wizard":
            m = mat_hex("Wiz", "#7c3aed", roughness=0.35)
            bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.56, depth=0.05, location=(0, 0, 0.72))
            br = bpy.context.active_object
            set_smooth(br)
            br.data.materials.append(m)
            bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=0.34, radius2=0.03, depth=0.68, location=(0, 0, 1.05))
            cn = bpy.context.active_object
            cn.rotation_euler = (0.12, 0.1, 0)
            set_smooth(cn)
            cn.data.materials.append(m)
        elif opt_id == "chef":
            m = mat_hex("Chef", "#f8fafc", roughness=0.4)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.35, depth=0.24, location=(0, 0, 0.78))
            b = bpy.context.active_object
            set_smooth(b)
            b.data.materials.append(m)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.42, location=(0, 0, 0.98))
            p = bpy.context.active_object
            p.scale = (1.05, 1.05, 0.72)
            set_smooth(p)
            p.data.materials.append(m)
        elif opt_id == "astro":
            m = mat_hex("Astro", "#e2e8f0", roughness=0.2, metallic=0.2, coat=0.5)
            m_v = mat_hex("Visor", "#38bdf8", roughness=0.08, metallic=0.4, coat=0.8)
            bpy.ops.mesh.primitive_torus_add(major_radius=0.42, minor_radius=0.08, location=(0, 0, 0.74))
            r = bpy.context.active_object
            set_smooth(r)
            r.data.materials.append(m)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.34, location=(0, -0.18, 0.86))
            v = bpy.context.active_object
            v.scale = (1.1, 0.6, 0.6)
            set_smooth(v)
            v.data.materials.append(m_v)

    elif cat == "eyes":
        m_w = mat_hex("EyeW", "#ffffff", roughness=0.15, coat=0.5)
        m_b = mat_hex("EyeB", "#1e1b4b", roughness=0.1, coat=0.6)
        if opt_id == "classic":
            for sx in (-0.20, 0.20):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.12, location=(sx, -0.58, 0.20))
                w = bpy.context.active_object
                w.scale = (1.0, 0.6, 1.0)
                set_smooth(w)
                w.data.materials.append(m_w)
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.065, location=(sx, -0.64, 0.20))
                p = bpy.context.active_object
                set_smooth(p)
                p.data.materials.append(m_b)
        elif opt_id == "starry":
            m_y = mat_hex("EyeY", "#fde047", roughness=0.18, emission=("#fbbf24", 0.5))
            for sx in (-0.20, 0.20):
                bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.13, depth=0.06, location=(sx, -0.60, 0.20))
                st = bpy.context.active_object
                st.rotation_euler = (math.pi / 2, 0, 0)
                set_smooth(st)
                st.data.materials.append(m_y)
        elif opt_id == "glasses":
            m_g = mat_hex("Glass", "#38bdf8", roughness=0.1, coat=0.8)
            m_fr = mat_hex("Frame", "#0369a1", roughness=0.25, metallic=0.4)
            for sx in (-0.21, 0.21):
                bpy.ops.mesh.primitive_cube_add(size=0.24, location=(sx, -0.62, 0.20))
                c = bpy.context.active_object
                c.scale = (1.1, 0.25, 0.85)
                add_bevel(c, 0.03, 2)
                set_smooth(c)
                c.data.materials.append(m_g)
            bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.025, depth=0.18, location=(0, -0.63, 0.22))
            br = bpy.context.active_object
            br.rotation_euler = (0, math.pi / 2, 0)
            set_smooth(br)
            br.data.materials.append(m_fr)
        elif opt_id == "wink":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.12, location=(-0.20, -0.58, 0.20))
            w = bpy.context.active_object
            w.scale = (1.0, 0.6, 1.0)
            set_smooth(w)
            w.data.materials.append(m_w)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.065, location=(-0.20, -0.64, 0.20))
            p = bpy.context.active_object
            set_smooth(p)
            p.data.materials.append(m_b)
            bpy.ops.mesh.primitive_torus_add(major_radius=0.11, minor_radius=0.025, location=(0.20, -0.60, 0.18))
            arc = bpy.context.active_object
            arc.rotation_euler = (math.pi / 2, 0, 0)
            arc.scale = (1.0, 0.5, 1.0)
            set_smooth(arc)
            arc.data.materials.append(m_b)
        elif opt_id == "sleepy":
            for sx in (-0.20, 0.20):
                bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.03, depth=0.20, location=(sx, -0.61, 0.18))
                lid = bpy.context.active_object
                lid.rotation_euler = (0, math.pi / 2, 0)
                set_smooth(lid)
                lid.data.materials.append(m_b)
        elif opt_id == "heart_eyes":
            m_h = mat_hex("HeartE", "#f43f5e", roughness=0.2, coat=0.5)
            for sx in (-0.20, 0.20):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.11, location=(sx, -0.60, 0.20))
                h = bpy.context.active_object
                h.scale = (1.05, 0.6, 0.95)
                set_smooth(h)
                h.data.materials.append(m_h)
        elif opt_id == "cyber":
            m_cy = mat_hex("Cyber", "#0f172a", roughness=0.08, metallic=0.6, coat=0.9)
            bpy.ops.mesh.primitive_cube_add(size=0.3, location=(0, -0.63, 0.21))
            v = bpy.context.active_object
            v.scale = (2.1, 0.3, 0.55)
            add_bevel(v, 0.04, 3)
            set_smooth(v)
            v.data.materials.append(m_cy)

    elif cat == "nose":
        if opt_id == "button":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.085, location=(0, -0.65, 0.02))
            o = bpy.context.active_object
            set_smooth(o)
            o.data.materials.append(mat_hex("NBut", "#f472b6", roughness=0.25, coat=0.4))
        elif opt_id == "round":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.11, location=(0, -0.66, 0.02))
            o = bpy.context.active_object
            o.scale = (1.2, 0.9, 0.9)
            set_smooth(o)
            o.data.materials.append(mat_hex("NRnd", "#fb923c", roughness=0.3))
        elif opt_id == "carrot":
            bpy.ops.mesh.primitive_cone_add(vertices=18, radius1=0.085, radius2=0.015, depth=0.32, location=(0, -0.76, 0.02))
            o = bpy.context.active_object
            o.rotation_euler = (math.pi / 2, 0, 0)
            set_smooth(o)
            o.data.materials.append(mat_hex("NCar", "#f97316", roughness=0.35))
        elif opt_id == "heart":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.10, location=(0, -0.66, 0.02))
            o = bpy.context.active_object
            o.scale = (1.1, 0.7, 1.0)
            set_smooth(o)
            o.data.materials.append(mat_hex("NHrt", "#e11d48", roughness=0.2, coat=0.4))
        elif opt_id == "clown":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.13, location=(0, -0.68, 0.02))
            o = bpy.context.active_object
            set_smooth(o)
            o.data.materials.append(mat_hex("NClw", "#ef4444", roughness=0.12, coat=0.7))
        elif opt_id == "star_nose":
            bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.11, depth=0.08, location=(0, -0.65, 0.02))
            o = bpy.context.active_object
            o.rotation_euler = (math.pi / 2, 0, 0)
            add_bevel(o, 0.015, 2)
            set_smooth(o)
            o.data.materials.append(mat_hex("NStr", "#facc15", roughness=0.2, metallic=0.25))

    elif cat == "mouth":
        m_m = mat_hex("MouthD", "#831843", roughness=0.25)
        if opt_id == "smile":
            bpy.ops.mesh.primitive_torus_add(major_radius=0.18, minor_radius=0.032, location=(0, -0.61, -0.14))
            o = bpy.context.active_object
            o.rotation_euler = (math.pi / 2, 0, 0)
            o.scale = (1.0, 0.55, 1.0)
            set_smooth(o)
            o.data.materials.append(m_m)
        elif opt_id == "grin":
            bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.18, depth=0.06, location=(0, -0.62, -0.18))
            o = bpy.context.active_object
            o.rotation_euler = (math.pi / 2, 0, 0)
            o.scale = (1.1, 0.55, 1.0)
            set_smooth(o)
            o.data.materials.append(mat_hex("GrinW", "#ffffff", roughness=0.15))
        elif opt_id == "mustache":
            m_mu = mat_hex("Must", "#451a03", roughness=0.45)
            for sx, rot in ((-0.12, -0.25), (0.12, 0.25)):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.12, location=(sx, -0.63, -0.12))
                o = bpy.context.active_object
                o.scale = (1.3, 0.5, 0.55)
                o.rotation_euler = (0, rot, 0)
                set_smooth(o)
                o.data.materials.append(m_mu)
        elif opt_id == "tongue":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.11, location=(0, -0.63, -0.20))
            o = bpy.context.active_object
            o.scale = (0.95, 0.6, 1.15)
            set_smooth(o)
            o.data.materials.append(mat_hex("Tong", "#fb7185", roughness=0.25, coat=0.4))
        elif opt_id == "surprised":
            bpy.ops.mesh.primitive_torus_add(major_radius=0.10, minor_radius=0.035, location=(0, -0.63, -0.18))
            o = bpy.context.active_object
            o.rotation_euler = (math.pi / 2, 0, 0)
            set_smooth(o)
            o.data.materials.append(m_m)
        elif opt_id == "whistle":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.075, location=(0, -0.65, -0.16))
            o = bpy.context.active_object
            set_smooth(o)
            o.data.materials.append(mat_hex("Whis", "#f43f5e", roughness=0.2))
        elif opt_id == "royal_beard":
            m_b = mat_hex("Beard", "#cbd5e1", roughness=0.45)
            bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.28, radius2=0.06, depth=0.34, location=(0, -0.58, -0.26))
            o = bpy.context.active_object
            o.rotation_euler = (math.pi, 0, 0)
            o.scale = (1.0, 0.45, 1.0)
            set_smooth(o)
            o.data.materials.append(m_b)


def render_shop():
    clear_scene()
    setup_render(320, 320, samples=16)
    setup_lighting()
    setup_camera(loc=(0.0, -3.4, 0.32), target=(0.0, 0.0, 0.22), ortho_scale=2.25, ortho=True)

    # 1. Purble Body
    clear_meshes()
    bpy.ops.mesh.primitive_uv_sphere_add(segments=36, ring_count=24, radius=0.66, location=(0, 0, 0.12))
    body = bpy.context.active_object
    body.scale = (1.02, 0.92, 1.06)
    set_smooth(body)
    body.data.materials.append(mat_hex("PurbleSkin", "#a855f7", roughness=0.35, coat=0.2))

    # Cheeks
    m_chk = mat_hex("Cheeks", "#f472b6", roughness=0.4)
    for sx in (-0.36, 0.36):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.11, location=(sx, -0.52, -0.02))
        c = bpy.context.active_object
        c.scale = (1.1, 0.4, 0.7)
        set_smooth(c)
        c.data.materials.append(m_chk)
    render_to("purble_body.png")

    shop_opts = {
        "hat": ["crown", "beret", "cap", "bow", "wizard", "chef", "astro"],
        "eyes": ["classic", "starry", "glasses", "wink", "sleepy", "heart_eyes", "cyber"],
        "nose": ["button", "round", "carrot", "heart", "clown", "star_nose"],
        "mouth": ["smile", "grin", "mustache", "tongue", "surprised", "whistle", "royal_beard"],
    }

    # 2. Overlay sprites (exact character coords)
    for cat, opts in shop_opts.items():
        for opt_id in opts:
            clear_meshes()
            build_shop_feature(cat, opt_id)
            render_to(f"shop_{cat}_{opt_id}.png")

    # 3. Centered picker button icons (128x128)
    setup_render(128, 128, samples=12)
    targets = {
        "hat": (0.0, 0.0, 0.80, 1.25),
        "eyes": (0.0, -0.60, 0.20, 0.95),
        "nose": (0.0, -0.66, 0.02, 0.65),
        "mouth": (0.0, -0.62, -0.16, 0.95),
    }
    for cat, opts in shop_opts.items():
        tx, ty, tz, scale = targets[cat]
        setup_camera(loc=(tx, ty - 2.2, tz + 0.15), target=(tx, ty, tz), ortho_scale=scale, ortho=True)
        for opt_id in opts:
            clear_meshes()
            build_shop_feature(cat, opt_id)
            render_to(f"shop_btn_{cat}_{opt_id}.png")


# ==================== PURBLE PAIRS 3D TILES ====================
def render_pairs():
    clear_scene()
    setup_render(256, 256, samples=16)
    setup_lighting()
    setup_camera(loc=(0.0, -2.8, 1.6), target=(0.0, 0.0, 0.15), ortho_scale=1.65, ortho=True)

    tiles = ["cake", "purble", "crown", "cherry", "star", "cupcake", "donut", "cookie", "candy", "flower", "diamond", "moon", "trophy", "rainbow", "clock", "peek"]
    for t_id in tiles:
        clear_meshes()
        if t_id == "cake":
            b = create_cake_prism("circle", radius=0.46, height=0.34, z_base=0.0)
            b.data.materials.append(mat_hex("PCake", "#f48fb1", roughness=0.4))
            ic = create_cake_prism("circle", radius=0.48, height=0.12, z_base=0.30)
            ic.data.materials.append(mat_hex("PIce", "#fffaf0", roughness=0.2, coat=0.4))
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.11, location=(0, 0, 0.48))
            ch = bpy.context.active_object
            set_smooth(ch)
            ch.data.materials.append(mat_hex("PCh", "#ef4444", roughness=0.15, coat=0.6))
        elif t_id == "purble":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.44, location=(0, 0, 0.18))
            p = bpy.context.active_object
            set_smooth(p)
            p.data.materials.append(mat_hex("PPurb", "#a855f7", roughness=0.3, coat=0.25))
            for sx in (-0.15, 0.15):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=14, ring_count=10, radius=0.08, location=(sx, -0.38, 0.24))
                e = bpy.context.active_object
                set_smooth(e)
                e.data.materials.append(mat_hex("PEye", "#ffffff", roughness=0.15))
        elif t_id == "crown":
            m = mat_hex("PCrown", "#fbbf24", roughness=0.18, metallic=0.6, coat=0.4)
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.38, depth=0.18, location=(0, 0, 0.08))
            b = bpy.context.active_object
            set_smooth(b)
            b.data.materials.append(m)
            for k in range(5):
                a = 2 * math.pi * k / 5
                bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.1, radius2=0.01, depth=0.28, location=(0.30 * math.cos(a), 0.30 * math.sin(a), 0.26))
                pt = bpy.context.active_object
                set_smooth(pt)
                pt.data.materials.append(m)
        elif t_id == "cherry":
            m_r = mat_hex("PCher", "#ef4444", roughness=0.12, coat=0.7)
            for sx in (-0.18, 0.18):
                bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.20, location=(sx, 0, 0.10))
                c = bpy.context.active_object
                set_smooth(c)
                c.data.materials.append(m_r)
                bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.025, depth=0.36, location=(sx * 0.5, 0, 0.36))
                s = bpy.context.active_object
                s.rotation_euler = (0, -0.35 if sx < 0 else 0.35, 0)
                set_smooth(s)
                s.data.materials.append(mat_hex("PStem", "#16a34a", roughness=0.4))
        elif t_id == "star":
            bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.48, depth=0.18, location=(0, 0, 0.15))
            o = bpy.context.active_object
            o.rotation_euler = (0.35, 0, 0)
            add_bevel(o, 0.03, 3)
            set_smooth(o)
            o.data.materials.append(mat_hex("PStar", "#fbbf24", roughness=0.18, metallic=0.3, coat=0.4))
        elif t_id == "cupcake":
            bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.26, radius2=0.36, depth=0.30, location=(0, 0, 0.08))
            w = bpy.context.active_object
            set_smooth(w)
            w.data.materials.append(mat_hex("PCupW", "#38bdf8", roughness=0.4))
            bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.33, location=(0, 0, 0.30))
            fr = bpy.context.active_object
            fr.scale = (1.0, 1.0, 0.75)
            set_smooth(fr)
            fr.data.materials.append(mat_hex("PCupF", "#f472b6", roughness=0.25, coat=0.3))
        elif t_id == "donut":
            bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.16, location=(0, 0, 0.16))
            d = bpy.context.active_object
            d.rotation_euler = (0.4, 0, 0)
            set_smooth(d)
            d.data.materials.append(mat_hex("PDon", "#f59e0b", roughness=0.45))
            bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.14, location=(0, 0, 0.21))
            ic = bpy.context.active_object
            ic.rotation_euler = (0.4, 0, 0)
            set_smooth(ic)
            ic.data.materials.append(mat_hex("PDonI", "#ec4899", roughness=0.2, coat=0.5))
        elif t_id == "cookie":
            bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.44, depth=0.14, location=(0, 0, 0.12))
            ck = bpy.context.active_object
            ck.rotation_euler = (0.35, 0, 0)
            add_bevel(ck, 0.04, 3)
            set_smooth(ck)
            ck.data.materials.append(mat_hex("PCook", "#d97706", roughness=0.6))
        elif t_id == "candy":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.28, location=(0, 0, 0.18))
            cn = bpy.context.active_object
            set_smooth(cn)
            cn.data.materials.append(mat_hex("PCand", "#ec4899", roughness=0.15, coat=0.6))
            for sx in (-0.34, 0.34):
                bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.18, radius2=0.04, depth=0.22, location=(sx, 0, 0.18))
                w = bpy.context.active_object
                w.rotation_euler = (0, math.pi / 2 if sx < 0 else -math.pi / 2, 0)
                set_smooth(w)
                w.data.materials.append(mat_hex("PCandW", "#fef08a", roughness=0.3))
        elif t_id == "flower":
            m_p = mat_hex("PFl", "#f472b6", roughness=0.25)
            for k in range(5):
                a = 2 * math.pi * k / 5
                bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.18, location=(0.24 * math.cos(a), 0.24 * math.sin(a), 0.16))
                p = bpy.context.active_object
                p.scale = (1.0, 1.0, 0.5)
                set_smooth(p)
                p.data.materials.append(m_p)
            bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=12, radius=0.16, location=(0, 0, 0.18))
            m = bpy.context.active_object
            set_smooth(m)
            m.data.materials.append(mat_hex("PFlM", "#fde047", roughness=0.3))
        elif t_id == "diamond":
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.40, radius2=0.20, depth=0.16, location=(0, 0, 0.26))
            t = bpy.context.active_object
            t.data.materials.append(mat_hex("PDia", "#38bdf8", roughness=0.06, metallic=0.15, coat=0.9))
            bpy.ops.mesh.primitive_cone_add(vertices=8, radius1=0.40, radius2=0.01, depth=0.34, location=(0, 0, 0.01))
            b = bpy.context.active_object
            b.rotation_euler = (math.pi, 0, 0)
            b.data.materials.append(mat_hex("PDia2", "#0284c7", roughness=0.08, metallic=0.15, coat=0.9))
        elif t_id == "moon":
            bpy.ops.mesh.primitive_torus_add(major_radius=0.34, minor_radius=0.13, location=(0, 0, 0.18))
            m = bpy.context.active_object
            m.rotation_euler = (0.35, 0, 0)
            m.scale = (0.85, 1.1, 1.0)
            set_smooth(m)
            m.data.materials.append(mat_hex("PMoon", "#fde047", roughness=0.22, emission=("#facc15", 0.35)))
        elif t_id == "trophy":
            m_g = mat_hex("PTrop", "#fbbf24", roughness=0.16, metallic=0.75, coat=0.5)
            bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=0.14, radius2=0.32, depth=0.38, location=(0, 0, 0.28))
            cup = bpy.context.active_object
            set_smooth(cup)
            cup.data.materials.append(m_g)
            bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.22, depth=0.10, location=(0, 0, 0.02))
            bs = bpy.context.active_object
            set_smooth(bs)
            bs.data.materials.append(mat_hex("PTropB", "#78350f", roughness=0.3))
        elif t_id == "rainbow":
            cols = ["#ef4444", "#f59e0b", "#22c55e", "#3b82f6", "#a855f7"]
            for idx, col in enumerate(cols):
                bpy.ops.mesh.primitive_torus_add(major_radius=0.44 - idx * 0.06, minor_radius=0.04, location=(0, 0, 0.12))
                arc = bpy.context.active_object
                arc.rotation_euler = (0.5, 0, 0)
                set_smooth(arc)
                arc.data.materials.append(mat_hex(f"PRb_{idx}", col, roughness=0.22, coat=0.3))
        elif t_id == "clock":
            bpy.ops.mesh.primitive_cylinder_add(vertices=28, radius=0.42, depth=0.16, location=(0, 0, 0.16))
            c = bpy.context.active_object
            c.rotation_euler = (0.4, 0, 0)
            add_bevel(c, 0.03, 3)
            set_smooth(c)
            c.data.materials.append(mat_hex("PClk", "#18a999", roughness=0.2, coat=0.4))
            bpy.ops.mesh.primitive_cylinder_add(vertices=24, radius=0.33, depth=0.18, location=(0, 0, 0.16))
            f = bpy.context.active_object
            f.rotation_euler = (0.4, 0, 0)
            set_smooth(f)
            f.data.materials.append(mat_hex("PClkF", "#ffffff", roughness=0.15))
        elif t_id == "peek":
            bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.36, location=(0, 0, 0.18))
            e = bpy.context.active_object
            e.scale = (1.25, 0.75, 0.9)
            set_smooth(e)
            e.data.materials.append(mat_hex("PEyeW", "#ffffff", roughness=0.12, coat=0.6))
            bpy.ops.mesh.primitive_uv_sphere_add(segments=18, ring_count=12, radius=0.18, location=(0, -0.24, 0.18))
            ir = bpy.context.active_object
            set_smooth(ir)
            ir.data.materials.append(mat_hex("PEyeI", "#6b4ce6", roughness=0.12, coat=0.7))

        render_to(f"pair_{t_id}.png")


# ==================== TOWN HUB HOUSES ====================
def render_town_houses():
    clear_scene()
    setup_render(384, 384, samples=20)
    setup_lighting()
    setup_camera(loc=(0.0, -4.2, 2.2), target=(0.0, 0.0, 0.45), ortho_scale=2.7, ortho=True)

    # 1. House Cakes (Bakery)
    clear_meshes()
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.82, depth=0.75, location=(0, 0, 0.375))
    base = bpy.context.active_object
    add_bevel(base, 0.04, 3)
    set_smooth(base)
    base.data.materials.append(mat_hex("HBak", "#ffd6e7", roughness=0.35))
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=0.95, radius2=0.18, depth=0.58, location=(0, 0, 1.02))
    roof = bpy.context.active_object
    add_bevel(roof, 0.04, 3)
    set_smooth(roof)
    roof.data.materials.append(mat_hex("HBakR", "#ff6b9d", roughness=0.25, coat=0.4))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.18, location=(0, 0, 1.38))
    ch = bpy.context.active_object
    set_smooth(ch)
    ch.data.materials.append(mat_hex("HBakC", "#ef4444", roughness=0.12, coat=0.7))
    render_to("house_cakes.png")

    # 2. House Shop (Purple Boutique)
    clear_meshes()
    bpy.ops.mesh.primitive_cube_add(size=1.2, location=(0, 0, 0.45))
    base = bpy.context.active_object
    base.scale = (1.15, 0.95, 0.72)
    add_bevel(base, 0.06, 3)
    set_smooth(base)
    base.data.materials.append(mat_hex("HShp", "#c4b5fd", roughness=0.35))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=1.08, radius2=0.05, depth=0.65, location=(0, 0, 1.15))
    roof = bpy.context.active_object
    roof.rotation_euler = (0, 0, math.pi / 4)
    add_bevel(roof, 0.04, 3)
    set_smooth(roof)
    roof.data.materials.append(mat_hex("HShpR", "#6b4ce6", roughness=0.25, coat=0.35))
    bpy.ops.mesh.primitive_uv_sphere_add(segments=20, ring_count=14, radius=0.24, location=(0, -0.58, 0.42))
    purb = bpy.context.active_object
    set_smooth(purb)
    purb.data.materials.append(mat_hex("HShpP", "#a855f7", roughness=0.3))
    render_to("house_shop.png")

    # 3. House Pairs (Memory Cards Castle)
    clear_meshes()
    for sx, rot, col in ((-0.26, 0.18, "#2dd4bf"), (0.26, -0.18, "#f59e0b")):
        bpy.ops.mesh.primitive_cube_add(size=0.9, location=(sx, 0, 0.55))
        c = bpy.context.active_object
        c.scale = (0.72, 0.12, 1.05)
        c.rotation_euler = (0.15, rot, 0)
        add_bevel(c, 0.04, 3)
        set_smooth(c)
        c.data.materials.append(mat_hex(f"HCrd_{sx}", col, roughness=0.22, coat=0.4))
    bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.32, depth=0.14, location=(0, -0.25, 0.92))
    st = bpy.context.active_object
    st.rotation_euler = (math.pi / 2, 0, 0)
    add_bevel(st, 0.02, 2)
    set_smooth(st)
    st.data.materials.append(mat_hex("HCrdS", "#fde047", roughness=0.18, metallic=0.35))
    render_to("house_pairs.png")

    # 4. Time Rush Trophy / Stopwatch
    clear_meshes()
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.68, depth=0.24, location=(0, 0, 0.52))
    sw = bpy.context.active_object
    sw.rotation_euler = (math.pi / 2 - 0.15, 0, 0)
    add_bevel(sw, 0.05, 3)
    set_smooth(sw)
    sw.data.materials.append(mat_hex("HRsh", "#f59e0b", roughness=0.18, metallic=0.6, coat=0.5))
    bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=0.54, depth=0.27, location=(0, 0, 0.52))
    fc = bpy.context.active_object
    fc.rotation_euler = (math.pi / 2 - 0.15, 0, 0)
    set_smooth(fc)
    fc.data.materials.append(mat_hex("HRshF", "#fffbeb", roughness=0.2))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.22, radius2=0.02, depth=0.55, location=(0, -0.18, 0.52))
    bolt = bpy.context.active_object
    bolt.scale = (0.6, 0.3, 1.0)
    bolt.rotation_euler = (0, 0.35, 0)
    set_smooth(bolt)
    bolt.data.materials.append(mat_hex("HRshB", "#ef4444", roughness=0.2, emission=("#f97316", 0.6)))
    render_to("house_rush.png")


if __name__ == "__main__":
    print("Rendering Purble Place 3D assets to:", OUT_DIR)
    render_town_houses()
    render_cakes()
    render_shop()
    render_pairs()
    print("Done rendering all 3D assets!")

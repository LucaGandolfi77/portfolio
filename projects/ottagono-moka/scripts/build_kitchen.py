"""Bright Italian kitchen set, props, lights and still cameras for OTTAGONO Moka."""
import bpy
import math
from mathutils import Vector

from mokalib import (
    ensure_collection, empty, mesh_object, add_bevel, box, rounded_box, cylinder,
    revolve_solid, loft_rings, add_text, FONT_BOLD,
)
from moka_materials import M

MOKA_ROT_Z_DEG = 10.0
SAUCER_POS = Vector((0.150, -0.052, 0.0))
CUP_POS_LOCAL = Vector((0.0, 0.0, 0.0068))   # cup local offset on saucer
NAPKIN_POS = Vector((-0.165, -0.095, 0.0))


# ============================================================================
# Kitchen architecture
# ============================================================================

def build_counter_and_walls(coll):
    # marble countertop: top surface z = 0
    top = rounded_box("Counter_Marble", (2.6, 1.36, 0.046), (0.0, 0.0, -0.023), coll,
                      mat=M("Marble_Cream"), bevel=0.005, segments=3)
    # green lacquer cabinet front + floor + side
    rounded_box("Cabinet_Front", (2.6, 0.035, 0.42), (0.0, -0.685, -0.257), coll,
                mat=M("Cabinet_Green"), bevel=0.004, segments=2)
    rounded_box("Cabinet_Plinth", (2.6, 0.05, 0.07), (0.0, -0.672, -0.455), coll,
                mat=M("Dark_Wood"), bevel=0.004, segments=2)
    # floor (for wide shot context)
    mesh_object("Kitchen_Floor", [(-3, -3, -0.49), (3, -3, -0.49), (3, 2, -0.49), (-3, 2, -0.49)],
                [(0, 1, 2, 3)], coll, mat=M("Marble_Cream"), recalc=True)

    # tile backsplash: plane in local XY rotated to vertical at y=+0.705
    w = 3.0
    ywall = 0.705
    def wall_plane(name, y0, y1, mat, z_base):
        verts = [(-w / 2, y0, 0.0), (w / 2, y0, 0.0), (w / 2, y1, 0.0), (-w / 2, y1, 0.0)]
        obj = mesh_object(name, verts, [(0, 1, 2, 3)], coll, mat=mat, smooth=False, recalc=False)
        obj.rotation_euler = (math.pi / 2.0, 0.0, 0.0)
        obj.location = (0.0, ywall, z_base)
        return obj

    wall_plane("Wall_Tiles", 0.0, 0.98, M("Tiles_Green"), 0.0)
    wall_plane("Wall_Plaster", 0.98, 2.5, M("Plaster_Cream"), 0.0)
    # thin brass/steel trim between tiles and plaster
    rounded_box("Wall_Trim", (w, 0.016, 0.012), (0.0, ywall - 0.010, 0.986), coll,
                mat=M("Al_Machined"), bevel=0.003, segments=2)
    # side return wall (left) for wide shot
    sw = mesh_object("Wall_Side", [(0, 0, 0), (0.8, 0, 0), (0.8, 0, 2.5), (0, 0, 2.5)],
                     [(0, 1, 2, 3)], coll, mat=M("Plaster_Cream"), smooth=False, recalc=False)
    sw.rotation_euler = (math.pi / 2.0, 0.0, math.radians(-90.0))
    sw.location = (-1.42, ywall, 0.0)
    # wooden wall shelf with ceramic canisters (left background in the wide shot)
    sx, sy, sz = -0.60, 0.615, 0.560
    rounded_box("Set_Shelf", (0.86, 0.155, 0.028), (sx, sy, sz), coll, mat=M("Dark_Wood"),
                bevel=0.004, segments=2)
    for bx in (sx - 0.32, sx + 0.32):
        rounded_box(f"Set_ShelfBracket_{bx:.2f}", (0.022, 0.13, 0.075), (bx, sy + 0.01, sz - 0.048),
                    coll, mat=M("Brass"), bevel=0.004, segments=2)
    jars = [(-0.84, 0.135, "Porcelain_White"), (-0.65, 0.095, "Cabinet_Green"),
            (-0.46, 0.160, "Porcelain_White")]
    for i, (jx, jh, jm) in enumerate(jars):
        jprof = [(0.0, 0.0), (0.045, 0.0), (0.049, 0.006), (0.049, jh - 0.022),
                 (0.044, jh - 0.012), (0.040, jh - 0.010), (0.041, jh), (0.0, jh)]
        revolve_solid(f"Set_Jar{i}", jprof, 48, coll, mat=M(jm), loc=(jx, 0.605, sz + 0.014),
                      sharp_angle=40.0)
        cylinder(f"Set_JarLid{i}", 0.0435, 0.013, (jx, 0.605, sz + 0.014 + jh + 0.0055), 'Z', coll,
                 mat=M("Brass"), segs=48, chamfer=0.002)
        cylinder(f"Set_JarKnob{i}", 0.007, 0.012, (jx, 0.605, sz + 0.014 + jh + 0.018), 'Z', coll,
                 mat=M("Brass"), segs=24, chamfer=0.003)
    # dark negative-fill card on camera-right: gives cast aluminium definition
    flag = box("Flag_NegFill_R", (0.02, 0.55, 0.62), (1.16, 0.46, 0.33), coll, mat=M("Gobo_Black"))
    try:
        flag.visible_camera = False
    except Exception:
        pass
    return top


# ============================================================================
# Props
# ============================================================================

def _d_loop(name, path_xz, half_d, half_t, coll, mat, parent, segs=18, per=7,
            subsurf=1, taper=0.72, n_exp=2.5):
    from build_moka import catmull_rom
    pts = catmull_rom([(x, 0.0, z) for (x, z) in path_xz], per_seg=per)
    rings = []
    n = len(pts)
    for i, p in enumerate(pts):
        u = i / (n - 1.0)
        ew = min(1.0, min(u, 1.0 - u) * 6.0 + 0.30)
        hd = half_d * (taper + (1 - taper) * ew)
        ht = half_t * (taper * 0.9 + (1 - taper * 0.9) * min(1.0, min(u, 1.0 - u) * 5.0 + 0.40))
        t = (pts[min(n - 1, i + 1)] - pts[max(0, i - 1)]).normalized()
        nrm = Vector((-t.z, 0.0, t.x))
        ring = []
        for k in range(segs):
            a = 2.0 * math.pi * k / segs
            c, s = math.cos(a), math.sin(a)
            py = hd * math.copysign(abs(c) ** (2.0 / n_exp), c)
            pn = ht * math.copysign(abs(s) ** (2.0 / n_exp), s)
            q = p + Vector((0, py, 0)) + nrm * pn
            ring.append((q.x, q.y, q.z))
        rings.append(ring)
    obj = loft_rings(name, rings, coll, mat=mat, parent=parent,
                     cap_bottom=True, cap_top=True, smooth=True)
    if subsurf > 0:
        sub = obj.modifiers.new("Subdivision", 'SUBSURF')
        sub.levels = subsurf
        sub.render_levels = subsurf + 1
    return obj


def build_cup_and_saucer(coll, prop_coll):
    props = prop_coll
    saucer_prof = [
        (0.0, 0.0000), (0.032, 0.0000), (0.052, 0.0022), (0.060, 0.0068),
        (0.0615, 0.0095), (0.0590, 0.0110), (0.0520, 0.0088), (0.040, 0.0058),
        (0.027, 0.0045), (0.0, 0.0042),
    ]
    saucer = empty("Saucer_Root", props, loc=SAUCER_POS, size=0.03)
    revolve_solid("Saucer", saucer_prof, 72, props, mat=M("Porcelain_White"), parent=saucer)
    # thin brass rim line on saucer
    # cup
    cup = empty("Cup_Root", props, loc=SAUCER_POS + Vector((0.0, 0.0, 0.0042)), size=0.03)
    cup.rotation_euler = (0.0, 0.0, math.radians(-28.0))
    cup_prof = [
        (0.0, 0.0000), (0.0200, 0.0000), (0.0262, 0.0028), (0.0302, 0.0140),
        (0.0332, 0.0390), (0.0346, 0.0500), (0.0340, 0.0540), (0.0322, 0.0530),
        (0.0314, 0.0400), (0.0280, 0.0170), (0.0232, 0.0080), (0.0150, 0.0072),
        (0.0, 0.0072),
    ]
    revolve_solid("Cup_Body", cup_prof, 72, props, mat=M("Porcelain_White"), parent=cup)
    # coffee inside the cup
    coffee_prof = [(0.0, 0.0492), (0.0308, 0.0492), (0.0308, 0.0488), (0.0, 0.0488)]
    coffee = revolve_solid("Cup_Coffee", [(0.0, 0.0491), (0.0150, 0.0492), (0.0312, 0.0492),
                                          (0.0312, 0.0486), (0.0, 0.0486)],
                           72, props, mat=M("Coffee_Crema"), parent=cup)
    # small crema foam highlight disc (radial material already on Cup_Coffee; object coords local)
    cup_handle_path = [(0.031, 0.044), (0.044, 0.047), (0.054, 0.040),
                       (0.055, 0.028), (0.046, 0.017), (0.030, 0.013)]
    _d_loop("Cup_Handle", cup_handle_path, 0.0038, 0.0030, props, M("Porcelain_White"),
            cup, segs=16, per=6, subsurf=1, taper=0.78)
    return saucer, cup


def build_spoon(coll, prop_coll):
    props = prop_coll
    sp = empty("Spoon_Root", props, loc=SAUCER_POS + Vector((-0.052, -0.018, 0.0110)), size=0.02)
    sp.rotation_euler = (math.radians(-6.0), 0.0, math.radians(68.0))
    # bowl: squashed UV sphere
    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=14, radius=1.0, location=(0, 0, 0))
    bowl = bpy.context.object
    bowl.name = "Spoon_Bowl"
    for c in list(bowl.users_collection):
        c.objects.unlink(bowl)
    props.objects.link(bowl)
    bowl.data.transform(__import__("mathutils").Matrix.Diagonal((0.0125, 0.0175, 0.0032, 1.0)))
    bowl.data.materials.append(M("Brass"))
    bowl.parent = sp
    bowl.location = (0, 0.010, 0.0015)
    for p in bowl.data.polygons:
        p.use_smooth = True
    # handle
    handle = rounded_box("Spoon_Handle", (0.0068, 0.085, 0.0028), (0, -0.046, 0.0042),
                         props, mat=M("Brass"), parent=sp, bevel=0.0012, segments=3,
                         rot=(math.radians(-5.0), 0, 0))
    return sp


def build_beans(coll, prop_coll, seed=3):
    props = prop_coll
    # base bean mesh (long axis X, crease across top along X)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=14, radius=1.0, location=(0, 0, 0))
    bean = bpy.context.object
    bean.name = "Bean_Base"
    for c in list(bean.users_collection):
        c.objects.unlink(bean)
    props.objects.link(bean)
    me = bean.data
    for v in me.vertices:
        x, y, z = v.co
        # ellipsoid dims: half 6.2 x 4.2 x 3.6 mm
        X, Y, Z = x * 0.0062, y * 0.0042, z * 0.0036
        # crease on the top side along X
        if Z > 0:
            crease = math.exp(-(Y / 0.00135) ** 2) * (1.0 - 0.35 * abs(X) / 0.0062)
            Z -= 0.0021 * crease
        # slightly flat bottom
        if Z < -0.0024:
            Z = -0.0024 + (Z + 0.0024) * 0.55
        v.co = (X, Y, Z)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(M("Bean_Roasted"))
    # remove the template object; use its mesh datablock
    mesh = bean.data
    bpy.data.objects.remove(bean, do_unlink=True)

    # placements: (x, y, z, rot_z, tilt_x, tilt_y, scale)
    placements = [
        (0.085, -0.075, 0.0032, 0.4, 0.1, 0.05, 1.0),
        (0.102, -0.092, 0.0031, 1.8, -0.05, 0.12, 0.92),
        (0.115, -0.058, 0.0033, 2.6, 0.08, -0.06, 1.05),
        (0.055, -0.105, 0.0031, 0.9, 0.02, 0.10, 0.95),
        (-0.070, -0.048, 0.0032, 1.2, -0.08, 0.04, 1.0),
        (-0.092, -0.070, 0.0031, 2.4, 0.06, -0.05, 0.90),
        (-0.058, -0.082, 0.0031, 0.2, -0.04, 0.08, 1.02),
        (-0.030, -0.128, 0.0032, 2.9, 0.07, 0.03, 0.96),
        (0.020, -0.112, 0.0031, 1.6, -0.03, -0.07, 1.03),
        (0.045, -0.140, 0.0031, 0.6, 0.09, 0.02, 0.94),
        (-0.110, -0.025, 0.0032, 2.1, -0.06, 0.05, 1.0),
        (0.130, -0.110, 0.0032, 1.1, 0.03, -0.08, 0.97),
        (0.195, -0.135, 0.0120, 0.7, 0.15, 0.10, 0.95),   # on the saucer rim
        (0.225, -0.095, 0.0085, 2.2, 0.25, -0.20, 0.90),  # on the saucer rim
    ]
    beans = []
    for i, (x, y, z, rz, tx, ty, sc) in enumerate(placements):
        ob = bpy.data.objects.new(f"Bean_{i:02d}", mesh)
        ob.location = (x, y, z)
        ob.rotation_euler = (tx, ty, rz)
        ob.scale = (sc, sc, sc)
        props.objects.link(ob)
        beans.append(ob)
    return beans


def build_napkin(coll, prop_coll):
    props = prop_coll
    ng = empty("Napkin_Root", props, loc=NAPKIN_POS, size=0.04)
    ng.rotation_euler = (0.0, 0.0, math.radians(-12.0))
    rounded_box("Napkin_Layer0", (0.195, 0.125, 0.0048), (0.0, 0.0, 0.0024), props,
                mat=M("Linen_Cream"), parent=ng, bevel=0.0032, segments=3)
    rounded_box("Napkin_Layer1", (0.184, 0.114, 0.0046), (0.004, 0.002, 0.0068), props,
                mat=M("Linen_Cream"), parent=ng, bevel=0.0038, segments=3,
                rot=(0.0, 0.0, math.radians(4.0)))
    rounded_box("Napkin_Layer2", (0.150, 0.070, 0.0040), (-0.008, 0.010, 0.0108), props,
                mat=M("Linen_Cream"), parent=ng, bevel=0.0034, segments=3,
                rot=(0.0, 0.0, math.radians(-3.0)))
    return ng


# ============================================================================
# Window gobo + lights
# ============================================================================

SUN_DIR = Vector((0.544, 0.445, -0.712)).normalized()   # direction light travels


def build_window_gobo(coll):
    """Window-frame gobo placed between the sun and the set (hidden from camera)."""
    tgt_wall = Vector((0.10, 0.705, 0.42))
    P = tgt_wall - SUN_DIR * 1.55
    root = empty("Window_Gobo_Root", coll, loc=P, size=0.3)
    root.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler()
    pw, ph, bar = 0.285, 0.345, 0.038
    cols, rows = 2, 3
    W = cols * pw + (cols + 1) * bar
    H = rows * ph + (rows + 1) * bar
    bars = []
    # vertical bars
    for i in range(cols + 1):
        x = -W / 2 + bar / 2 + i * (pw + bar)
        o = box(f"Gobo_V{i}", (bar, H, 0.02), (x, 0.0, 0.0), coll, mat=M("Gobo_Black"),
                parent=root)
        bars.append(o)
    # horizontal bars
    for j in range(rows + 1):
        y = -H / 2 + bar / 2 + j * (ph + bar)
        o = box(f"Gobo_H{j}", (W, bar, 0.02), (0.0, y, 0.0), coll, mat=M("Gobo_Black"),
                parent=root)
        bars.append(o)
    for o in bars:
        try:
            o.visible_camera = False
            o.visible_glossy = False
            o.visible_diffuse = False
        except Exception:
            pass
    return root


def add_sun(name, coll, energy, color, angle_rad):
    ld = bpy.data.lights.new(name, 'SUN')
    ld.energy = energy
    ld.color = color
    ld.angle = angle_rad
    ob = bpy.data.objects.new(name, ld)
    coll.objects.link(ob)
    ob.rotation_euler = SUN_DIR.to_track_quat('-Z', 'Y').to_euler()
    return ob


def add_area_light(name, loc, target, size_x, size_y, power, color, coll,
                   spread=math.radians(150)):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.shape = 'RECTANGLE'
    ld.size = size_x
    ld.size_y = size_y
    ld.energy = power
    ld.color = color
    try:
        ld.spread = spread
    except Exception:
        pass
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    coll.objects.link(ob)
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob


def build_lights(coll):
    target = (0.02, 0.0, 0.095)
    lights = {}
    lights['sun'] = add_sun("LIGHT_SunWindow", coll, 3.6, (1.0, 0.84, 0.66), math.radians(0.8))
    lights['window'] = add_area_light("LIGHT_WindowSoft", (-1.35, -0.78, 1.25), target,
                                      1.4, 1.6, 19.0, (1.0, 0.94, 0.86), coll)
    lights['fill'] = add_area_light("LIGHT_Fill", (1.15, -0.72, 0.86), target, 1.15, 1.0, 4.5,
                                    (0.82, 0.90, 1.0), coll)
    lights['top'] = add_area_light("LIGHT_TopStrip", (0.05, 0.02, 0.68), (0.0, 0.0, 0.11),
                                   0.85, 0.25, 4.5, (1.0, 0.96, 0.90), coll)
    lights['rim'] = add_area_light("LIGHT_RimStrip", (0.62, 0.42, 0.56), target, 0.14, 0.72,
                                   14.0, (0.85, 0.92, 1.0), coll)
    lights['bounce'] = add_area_light("LIGHT_Bounce", (0.0, -0.78, 0.20), target, 0.9, 0.45,
                                      3.0, (1.0, 0.82, 0.64), coll)
    lights['wallwash'] = add_area_light("LIGHT_WallWash", (0.35, 0.30, 1.65), (0.05, 0.70, 0.62),
                                        1.6, 1.0, 4.0, (1.0, 0.90, 0.78), coll)
    return lights


# ============================================================================
# Cameras
# ============================================================================

def _cam(coll, name, loc, target, lens, fstop, focus_point=None):
    cd = bpy.data.cameras.new(name + "_data")
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.clip_start = 0.01
    cd.clip_end = 60.0
    ob = bpy.data.objects.new(name, cd)
    coll.objects.link(ob)
    ob.location = loc
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    fp = Vector(focus_point) if focus_point is not None else Vector(target)
    cd.dof.use_dof = True
    cd.dof.focus_distance = max(0.05, (fp - Vector(loc)).length)
    cd.dof.aperture_fstop = fstop
    cd.dof.aperture_blades = 9
    return ob


def build_cameras(coll):
    cams = {}
    cams['hero'] = _cam(coll, "CAM_Hero_Front", (-0.170, -1.010, 0.335), (0.018, 0.0, 0.094),
                        85.0, 8.0, focus_point=(0.006, 0.0, 0.095))
    cams['octagon'] = _cam(coll, "CAM_Octagon_Macro", (0.165, -0.292, 0.108),
                           (0.008, -0.028, 0.045), 100.0, 9.0,
                           focus_point=(0.010, -0.042, 0.046))
    cams['handle'] = _cam(coll, "CAM_Handle_Lid", (0.245, -0.430, 0.265),
                          (0.040, 0.0, 0.134), 85.0, 9.0,
                          focus_point=(0.058, 0.0, 0.128))
    cams['openlid'] = _cam(coll, "CAM_Open_Lid_Coffee", (0.125, -0.270, 0.300),
                           (0.0, -0.003, 0.128), 95.0, 9.0,
                           focus_point=(0.0, 0.0, 0.134))
    cams['breakfast'] = _cam(coll, "CAM_Breakfast_Set", (-0.180, -0.880, 0.440),
                             (-0.005, -0.035, 0.062), 55.0, 8.0,
                             focus_point=(0.02, -0.02, 0.085))
    cams['kitchen'] = _cam(coll, "CAM_Kitchen_Wide", (0.300, -1.300, 0.565),
                           (0.01, 0.20, 0.285), 30.0, 8.0,
                           focus_point=(0.0, 0.0, 0.10))
    cams['profile'] = _cam(coll, "CAM_Profile", (0.46, -0.02, 0.145),
                           (0.020, 0.0, 0.095), 85.0, 8.0,
                           focus_point=(0.02, 0.0, 0.10))
    return cams


def setup_world_and_render(scene):
    world = bpy.data.worlds.get("Ottagono_KitchenWorld")
    if world is None:
        world = bpy.data.worlds.new("Ottagono_KitchenWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.060, 0.055, 0.048, 1.0)
    bg.inputs["Strength"].default_value = 0.22
    scene.world = world

    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0

    scene.render.engine = 'CYCLES'
    cy = scene.cycles
    cy.device = 'CPU'
    cy.samples = 96
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.03
    cy.use_denoising = True
    try:
        cy.denoiser = 'OPENIMAGEDENOISE'
        cy.denoising_input_passes = 'RGB_ALBEDO_NORMAL'
        cy.denoising_prefilter = 'ACCURATE'
    except Exception:
        pass
    cy.max_bounces = 6
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 4
    cy.transmission_bounces = 4
    cy.transparent_max_bounces = 8
    cy.volume_bounces = 0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.sample_clamp_indirect = 6.0
    cy.use_light_tree = True
    cy.blur_glossy = 0.6
    scene.render.use_persistent_data = True
    scene.render.resolution_x = 1920
    scene.render.resolution_y = 1080
    scene.render.resolution_percentage = 100
    scene.render.fps = 24
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.film_transparent = False
    scene.render.use_motion_blur = False
    scene.render.threads_mode = 'AUTO'


def build_kitchen(moka_root):
    scene = bpy.context.scene
    set_coll = ensure_collection("KITCHEN_SET")
    prop_coll = ensure_collection("KITCHEN_PROPS")
    light_coll = ensure_collection("LIGHTS")
    cam_coll = ensure_collection("CAMERAS")
    for c in (set_coll, light_coll, cam_coll):
        for obj in list(c.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
    for cname in ("KITCHEN_PROPS",):
        c = bpy.data.collections.get(cname)
        if c is not None:
            for obj in list(c.objects):
                bpy.data.objects.remove(obj, do_unlink=True)

    # place moka on the counter
    moka_root.location = (0.0, 0.0, 0.0)
    moka_root.rotation_euler = (0.0, 0.0, math.radians(MOKA_ROT_Z_DEG))
    bpy.context.view_layer.update()

    build_counter_and_walls(set_coll)
    gobo = build_window_gobo(set_coll)
    lights = build_lights(light_coll)
    build_cup_and_saucer(set_coll, prop_coll)
    build_spoon(set_coll, prop_coll)
    build_beans(set_coll, prop_coll)
    build_napkin(set_coll, prop_coll)
    cams = build_cameras(cam_coll)
    setup_world_and_render(scene)
    scene.camera = cams['hero']
    return {'lights': lights, 'cameras': cams, 'gobo': gobo}

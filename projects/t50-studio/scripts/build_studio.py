"""Photo studio set, lighting rig and still cameras for T-50 Studio."""
import bpy
import math
from mathutils import Vector, Euler, Quaternion

from t50lib import (
    ensure_collection, empty, mesh_object, add_bevel, superellipse_pts,
    loft_rings, box, rounded_box, lathe, cylinder, torus, add_text,
)
from t50_materials import M

PLINTH_C = (0.0, 0.012)
PLINTH_TOP = 0.075
PLINTH_R = 0.190
ROOT_POS = (0.0, 0.012, PLINTH_TOP)


# ----------------------------------------------------------------------------
# Set pieces
# ----------------------------------------------------------------------------

def build_cyc(coll):
    """Seamless curved backdrop: floor from y=-4.6 to 0.85 + quarter-circle sweep + wall."""
    W = 5.2
    prof = []
    # floor
    y0, y1 = -4.8, 0.85
    for i in range(7):
        prof.append((y0 + (y1 - y0) * i / 6.0, 0.0))
    # sweep (center 0.85, 0.85, radius 0.85)
    Rc = 0.85
    n_arc = 22
    for k in range(1, n_arc + 1):
        a = -math.pi / 2.0 + (math.pi / 2.0) * k / n_arc
        prof.append((y1 + Rc * math.cos(a), Rc + Rc * math.sin(a)))
    # wall
    for z in (1.5, 2.4, 3.6, 4.6):
        prof.append((y1 + Rc, z))
    xs = [-W, -W / 2.0, 0.0, W / 2.0, W]
    verts = [(x, y, z) for (y, z) in prof for x in xs]
    nx = len(xs)
    faces = []
    for j in range(len(prof) - 1):
        for i in range(nx - 1):
            a = j * nx + i
            b = j * nx + i + 1
            c = (j + 1) * nx + i + 1
            d = (j + 1) * nx + i
            faces.append((a, b, c, d))
    obj = mesh_object("Studio_CycSweep", verts, faces, coll, mat=M("Studio_Cyc"),
                      smooth=True, recalc=True)
    return obj


def arch_mesh(name, cx, y, width, straight_h, thickness, coll, mat, bevel=0.008):
    r = width / 2.0
    pts = [(-r, 0.0), (-r, straight_h)]
    n = 40
    for i in range(1, n):
        a = math.pi - math.pi * i / n
        pts.append((r * math.cos(a), straight_h + r * math.sin(a)))
    pts += [(r, straight_h), (r, 0.0)]
    npts = len(pts)
    yf, yb = y - thickness / 2.0, y + thickness / 2.0
    verts = [(cx + px, yf, pz) for (px, pz) in pts] + [(cx + px, yb, pz) for (px, pz) in pts]
    faces = [tuple(range(npts)), tuple(reversed(range(npts, 2 * npts)))]
    for i in range(npts):
        a = i
        b = (i + 1) % npts
        c = npts + (i + 1) % npts
        d = npts + i
        faces.append((a, d, c, b))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=None, smooth=True,
                      sharp_angle=40, recalc=True)
    add_bevel(obj, width=bevel, segments=3, angle=35)
    return obj


def build_plinth(coll):
    cx, cy = PLINTH_C
    prof = [
        (PLINTH_R - 0.006, 0.000), (PLINTH_R, 0.004), (PLINTH_R, 0.064),
        (PLINTH_R - 0.004, 0.071), (PLINTH_R - 0.011, PLINTH_TOP),
    ]
    plinth = lathe("Plinth_Stone", prof, 128, 'Z', coll, mat=M("Studio_Stone"),
                   loc=(cx, cy, 0.0), cap_start=True, cap_end=True, sharp_angle=34)
    add_bevel(plinth, width=0.0018, segments=2, angle=35)
    # thin brass inlay ring near the top edge
    torus("Plinth_BrassInlay", 0.158, 0.0011, (cx, cy, PLINTH_TOP + 0.0002), coll,
          mat=M("Brass"), major_segments=128, minor_segments=10)
    return plinth


def build_decor(coll):
    # deep green arched backdrop panel on the right/rear
    arch = arch_mesh("Set_GreenArch", cx=0.27, y=0.62, width=0.98, straight_h=0.66,
                     thickness=0.036, coll=coll, mat=M("Studio_Green"), bevel=0.008)
    # sand travertine pillar
    prof = [(0.072, 0.0), (0.075, 0.004), (0.075, 0.236), (0.071, 0.242)]
    pillar = lathe("Set_SandPillar", prof, 80, 'Z', coll, mat=M("Studio_Sand"),
                   loc=(0.43, 0.24, 0.0), cap_start=True, cap_end=True, sharp_angle=34)
    add_bevel(pillar, width=0.002, segments=2, angle=35)
    # low dark stone block at the left/rear as counterweight in the wide frame
    blk = rounded_box("Set_DarkBlock", (0.36, 0.24, 0.10), (-0.42, 0.34, 0.05), coll,
                      mat=M("Studio_Stone"), bevel=0.007, segments=4)
    # a minimal brass/black sphere paperweight prop on the block
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=0.045,
                                          location=(-0.40, 0.33, 0.145))
    sph = bpy.context.object
    sph.name = "Set_BrassSphere"
    for c in list(sph.users_collection):
        c.objects.unlink(sph)
    coll.objects.link(sph)
    sph.data.materials.append(M("Brass"))
    bpy.ops.object.shade_smooth()
    return arch, pillar, blk, sph


def build_cyc_floor_rear(coll):
    # distant wall behind the rear-shot camera (soft backdrop for rear 3/4 views)
    W = 5.2
    y = -4.4
    verts = [(-W, y, 0.0), (W, y, 0.0), (W, y, 4.5), (-W, y, 4.5)]
    return mesh_object("Studio_RearWall", verts, [(0, 1, 2, 3)], coll, mat=M("Studio_Cyc"),
                       smooth=False, recalc=True)


# ----------------------------------------------------------------------------
# Softbox props & light stands (camera-visible studio equipment)
# ----------------------------------------------------------------------------

def _face_target(obj, target):
    d = Vector(target) - Vector(obj.location)
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def make_stand(name, loc, top_z, coll, radius=0.012, leg_r=0.27):
    x, y, z = loc
    grp = empty(name + "_Grp", coll, loc=(x, y, 0.0), size=0.05)
    cylinder(name + "_Pole", radius, top_z, (0, 0, top_z / 2.0), 'Z', coll,
             mat=M("Studio_Metal"), parent=grp, segs=16)
    # tripod legs
    for k in range(3):
        a = 2 * math.pi * k / 3 + math.pi / 6
        foot = Vector((leg_r * math.cos(a), leg_r * math.sin(a), 0.012))
        top = Vector((0.0, 0.0, 0.48))
        mid = (foot + top) / 2.0
        d = top - foot
        leg = cylinder(f"{name}_Leg{k}", 0.010, d.length, mid, 'Z', coll,
                       mat=M("Studio_Black"), parent=grp, segs=12)
        leg.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        # rubber foot
        cylinder(f"{name}_Foot{k}", 0.016, 0.03, (foot.x, foot.y, 0.015), 'Z', coll,
                 mat=M("Studio_Black"), parent=grp, segs=16)
    # column collar
    cylinder(name + "_Collar", radius * 2.0, 0.035, (0, 0, 0.50), 'Z', coll,
             mat=M("Studio_Black"), parent=grp, segs=20)
    return grp


def make_softbox(name, loc, target, w, h, depth, coll, stand_top=None):
    """w = local X width, h = local Y height; front diffuser faces target (-Z)."""
    grp = empty(name + "_Grp", coll, loc=loc, size=0.08)
    _face_target(grp, target)
    # housing: tapered-ish box (simple rounded box)
    box(name + "_Body", (w, h, depth), (0, 0, depth / 2.0), coll,
        mat=M("Studio_BlackCloth"), parent=grp, bevel=min(0.018, depth * 0.12), segments=3)
    # silver rim around the front
    t = 0.018
    for (sx, sy, ox, oy) in [(w, t, 0, h / 2 - t / 2), (w, t, 0, -h / 2 + t / 2),
                             (t, h, w / 2 - t / 2, 0), (t, h, -w / 2 + t / 2, 0)]:
        box(f"{name}_Rim_{ox:.2f}_{oy:.2f}", (sx + 0.006, sy + 0.006, 0.018),
            (ox, oy, -0.004), coll, mat=M("Studio_Black"), parent=grp,
            bevel=0.003, segments=2)
    # glowing front diffuser (camera-ray emission only, rig lighting is via area lights)
    box(name + "_Diffuser", (w - 0.036, h - 0.036, 0.008), (0, 0, -0.006), coll,
        mat=M("Softbox_Glow"), parent=grp, bevel=0.002, segments=2)
    # back cap & mount
    box(name + "_BackPlate", (w * 0.55, h * 0.55, 0.03), (0, 0, depth + 0.012), coll,
        mat=M("Studio_Black"), parent=grp, bevel=0.01, segments=2)
    cylinder(name + "_MountBoss", 0.035, 0.10, (0, 0, depth + 0.055), 'Z', coll,
             mat=M("Studio_Metal"), parent=grp, segs=24)
    return grp


def make_reflector(name, loc, target, radius, coll, stand_top=None):
    grp = empty(name + "_Grp", coll, loc=loc, size=0.08)
    _face_target(grp, target)
    # silver reflector disc facing target (-Z), black back rim
    prof = [(radius * 0.94, 0.010), (radius, 0.006), (radius, -0.004),
            (radius * 0.95, -0.008), (radius * 0.94, 0.010)]
    lathe(name + "_Rim", prof, 72, 'Z', coll, mat=M("Studio_Black"), parent=grp,
          closed_profile=True, sharp_angle=35)
    cylinder(name + "_Face", radius * 0.945, 0.006, (0, 0, -0.007), 'Z', coll,
             mat=M("Studio_Reflector"), parent=grp, segs=72, chamfer=0.002)
    cylinder(name + "_Housing", radius * 0.45, 0.05, (0, 0, 0.03), 'Z', coll,
             mat=M("Studio_Black"), parent=grp, segs=40, chamfer=0.01)
    return grp


# ----------------------------------------------------------------------------
# Lights
# ----------------------------------------------------------------------------

def add_area_light(name, loc, target, size_x, size_y, power, color, coll,
                   spread=math.radians(140)):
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


def add_spot_light(name, loc, target, power, color, size, blend, coll):
    ld = bpy.data.lights.new(name, 'SPOT')
    ld.energy = power
    ld.color = color
    ld.spot_size = size
    ld.spot_blend = blend
    ld.shadow_soft_size = 0.12
    ob = bpy.data.objects.new(name, ld)
    ob.location = loc
    coll.objects.link(ob)
    d = Vector(target) - Vector(loc)
    ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return ob


def build_lights(coll):
    target = (0.0, 0.02, 0.15)
    lights = {}
    # High key softbox (camera left/back) - visible as glowing prop in the wide shot
    key_loc = (-0.68, -0.16, 0.98)
    lights['key'] = add_area_light("LIGHT_HighKey", key_loc, target, 0.74, 0.54, 24.0,
                                   (1.0, 0.915, 0.82), coll)
    # Large beauty key from camera-left/front
    lights['front'] = add_area_light("LIGHT_FrontSoft", (-0.72, -1.00, 0.56), target,
                                     0.86, 0.68, 42.0, (1.0, 0.93, 0.85), coll)
    # Fill (camera right, large & soft, cool)
    lights['fill'] = add_area_light("LIGHT_Fill", (0.86, -0.95, 0.62), target, 0.95, 0.80,
                                    20.0, (0.80, 0.89, 1.0), coll)
    # Slim frontal strip for crisp highlights on lens glass and bevels
    lights['strip'] = add_area_light("LIGHT_FrontStrip", (-0.24, -1.18, 0.64),
                                     (0.0, -0.06, 0.13), 0.12, 0.46, 11.0,
                                     (0.94, 0.97, 1.0), coll)
    # Rim strips
    lights['rim_r'] = add_area_light("LIGHT_RimR", (0.82, 0.62, 0.84), target, 0.15, 0.86,
                                     55.0, (0.83, 0.91, 1.0), coll)
    lights['rim_l'] = add_area_light("LIGHT_RimL", (-0.82, 0.56, 0.96), target, 0.15, 0.80,
                                     42.0, (1.0, 0.92, 0.82), coll)
    # Top strip (highlights dials and bevels)
    lights['top'] = add_area_light("LIGHT_Top", (0.02, 0.04, 1.34), (0.0, 0.02, 0.14),
                                   0.95, 0.20, 6.0, (1.0, 0.97, 0.93), coll)
    # Rear fill (lights the LCD side for rear shots and adds separation)
    lights['rear'] = add_area_light("LIGHT_RearFill", (0.42, 1.28, 0.78), (0.0, 0.10, 0.16),
                                    0.85, 0.60, 22.0, (0.90, 0.94, 1.0), coll)
    # Background wash (warm pool on cyc + green arch)
    lights['bg'] = add_spot_light("LIGHT_BackWash", (0.55, -0.85, 2.20),
                                  (0.42, 1.72, 1.05), 320.0, (1.0, 0.74, 0.50),
                                  math.radians(58), 0.85, coll)
    # broad, gentle wash on the cyclorama wall for the wide shot
    lights['cyc'] = add_area_light("LIGHT_CycWash", (0.4, -1.3, 2.5), (0.3, 1.75, 1.25),
                                   2.2, 2.2, 11.0, (1.0, 0.90, 0.80), coll)
    # low front catch light: crisp specular glint on lens glass and front chamfers
    lights['lenscatch'] = add_area_light("LIGHT_LensCatch", (-0.16, -1.02, 0.30),
                                         (0.0, -0.075, 0.115), 0.20, 0.11, 7.0,
                                         (0.92, 0.95, 1.0), coll)
    # low kicker for plinth / front edge
    lights['kick'] = add_area_light("LIGHT_PlinthKick", (0.35, -1.25, 0.28),
                                    (0.0, -0.08, 0.12), 0.7, 0.25, 4.0,
                                    (0.92, 0.95, 1.0), coll)
    return lights


def build_equipment(coll):
    equip = ensure_collection("STUDIO_EQUIPMENT", parent=coll)
    # Key softbox prop + stand
    key_loc = (-0.68, -0.16, 0.98)
    make_softbox("Prop_KeySoftbox", key_loc, (0.0, 0.02, 0.15), 0.78, 0.58, 0.38, equip)
    make_stand("Prop_KeyStand", key_loc, key_loc[2] - 0.16, equip, radius=0.016, leg_r=0.30)
    # Rim strip right prop + stand
    r_loc = (0.82, 0.62, 0.86)
    make_softbox("Prop_RimStripR", r_loc, (0.0, 0.02, 0.15), 0.22, 0.90, 0.20, equip)
    make_stand("Prop_RimStandR", r_loc, r_loc[2] - 0.34, equip, radius=0.013, leg_r=0.28)
    # Rim strip left prop + stand
    l_loc = (-0.82, 0.56, 0.96)
    make_softbox("Prop_RimStripL", l_loc, (0.0, 0.02, 0.15), 0.20, 0.84, 0.18, equip)
    make_stand("Prop_RimStandL", l_loc, l_loc[2] - 0.34, equip, radius=0.013, leg_r=0.28)
    # Large silver reflector (fill side) + stand
    ref_loc = (-0.98, -0.40, 0.68)
    make_reflector("Prop_Reflector", ref_loc, (0.0, 0.02, 0.16), 0.33, equip)
    make_stand("Prop_ReflectorStand", (ref_loc[0] + 0.03, ref_loc[1], 0.0),
               ref_loc[2] - 0.26, equip, radius=0.013, leg_r=0.26)
    # Rear fill softbox behind camera (visible only from rear-facing views, subtle in wide)
    rf_loc = (0.42, 1.30, 0.80)
    make_softbox("Prop_RearFill", rf_loc, (0.0, 0.10, 0.16), 0.75, 0.55, 0.28, equip)
    make_stand("Prop_RearFillStand", rf_loc, rf_loc[2] - 0.22, equip, radius=0.014, leg_r=0.28)
    return equip


# ----------------------------------------------------------------------------
# Cameras
# ----------------------------------------------------------------------------

def _cam(coll, name, loc, target, lens, fstop, focus_point=None, roll=0.0,
         straight_down=False):
    cd = bpy.data.cameras.new(name + "_data")
    cd.lens = lens
    cd.sensor_width = 36.0
    cd.clip_start = 0.02
    cd.clip_end = 60.0
    ob = bpy.data.objects.new(name, cd)
    coll.objects.link(ob)
    locv = Vector(loc)
    tgtv = Vector(target)
    ob.location = locv
    if straight_down:
        ob.rotation_euler = (0.0, 0.0, math.radians(roll))
    else:
        d = tgtv - locv
        ob.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
        if abs(roll) > 1e-9:
            ob.rotation_euler.rotate_axis('Z', math.radians(roll))
    fp = Vector(focus_point) if focus_point is not None else tgtv
    cd.dof.use_dof = True
    cd.dof.focus_distance = max(0.05, (fp - locv).length)
    cd.dof.aperture_fstop = fstop
    cd.dof.aperture_blades = 9
    return ob


def build_cameras(coll):
    cams = {}
    cams['hero'] = _cam(coll, "CAM_Hero_Front",
                        (-0.405, -0.765, 0.292), (0.008, -0.026, 0.124), 88.0, 9.0,
                        focus_point=(0.0, -0.05, 0.112))
    cams['top'] = _cam(coll, "CAM_Top_Plate",
                       (-0.003, -0.028, 0.94), (-0.003, -0.028, 0.15), 82.0, 9.0,
                       focus_point=(0.020, 0.012, 0.149), roll=-12.0, straight_down=True)
    cams['detail'] = _cam(coll, "CAM_Detail_Knurl",
                          (0.198, -0.292, 0.278), (0.020, 0.006, 0.148), 92.0, 9.5,
                          focus_point=(0.039, 0.0155, 0.149))
    cams['rear'] = _cam(coll, "CAM_Rear_LCD",
                        (0.245, 0.475, 0.292), (-0.010, 0.020, 0.133), 70.0, 8.0,
                        focus_point=(0.008, 0.040, 0.112))
    cams['lens'] = _cam(coll, "CAM_Lens_Macro",
                        (0.200, -0.465, 0.335), (0.000, -0.060, 0.120), 98.0, 10.0,
                        focus_point=(0.0, -0.082, 0.109))
    cams['wide'] = _cam(coll, "CAM_Wide_Studio",
                        (0.48, -1.50, 0.86), (0.02, 0.18, 0.31), 39.0, 8.0,
                        focus_point=(0.0, 0.02, 0.15))
    cams['profile'] = _cam(coll, "CAM_Profile",
                           (0.84, -0.15, 0.235), (0.0, -0.035, 0.135), 85.0, 8.0,
                           focus_point=(0.0, -0.05, 0.115))
    return cams


# ----------------------------------------------------------------------------
# World, render settings
# ----------------------------------------------------------------------------

def setup_world_and_render(scene):
    world = bpy.data.worlds.get("T50_StudioWorld")
    if world is None:
        world = bpy.data.worlds.new("T50_StudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs["Color"].default_value = (0.032, 0.029, 0.026, 1.0)
    bg.inputs["Strength"].default_value = 0.30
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
    cy.transmission_bounces = 6
    cy.transparent_max_bounces = 10
    cy.volume_bounces = 0
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.sample_clamp_indirect = 6.0
    cy.sample_clamp_direct = 0.0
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


def build_studio():
    scene = bpy.context.scene
    set_coll = ensure_collection("STUDIO")
    light_coll = ensure_collection("LIGHTS")
    cam_coll = ensure_collection("CAMERAS")

    # clean rebuild
    for c in (set_coll, light_coll, cam_coll):
        for obj in list(c.objects):
            bpy.data.objects.remove(obj, do_unlink=True)
    for cname in ("STUDIO_EQUIPMENT",):
        c = bpy.data.collections.get(cname)
        if c is not None:
            for obj in list(c.objects):
                bpy.data.objects.remove(obj, do_unlink=True)

    build_cyc(set_coll)
    build_cyc_floor_rear(set_coll)
    build_plinth(set_coll)
    build_decor(set_coll)

    lights = build_lights(light_coll)
    build_equipment(set_coll)
    cams = build_cameras(cam_coll)
    setup_world_and_render(scene)
    scene.camera = cams['hero']
    return {'lights': lights, 'cameras': cams}

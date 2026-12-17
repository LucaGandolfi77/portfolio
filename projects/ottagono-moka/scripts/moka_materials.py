"""Procedural PBR materials for OTTAGONO moka and the Italian kitchen set (Cycles)."""
import bpy
import math

MATS = {}


def _new_mat(name):
    m = bpy.data.materials.get(name)
    if m is not None:
        return m, m.node_tree, False
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    return m, nt, True


def _principled(nt, loc=(-260, 0)):
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.location = loc
    return b


def _connect_output(nt, shader_socket):
    out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
    nt.links.new(shader_socket, out.inputs["Surface"])


_SOCK = {
    "base": "Base Color", "metallic": "Metallic", "rough": "Roughness",
    "ior": "IOR", "aniso": "Anisotropic", "aniso_rot": "Anisotropic Rotation",
    "spec": "Specular IOR Level", "coat": "Coat Weight", "coat_rough": "Coat Roughness",
    "sheen": "Sheen Weight", "sheen_rough": "Sheen Roughness",
    "transmission": "Transmission Weight", "emission": "Emission Color",
    "emission_strength": "Emission Strength", "alpha": "Alpha",
}


def _set(bsdf, **kwargs):
    for k, v in kwargs.items():
        sock = bsdf.inputs.get(_SOCK.get(k, k))
        if sock is not None:
            sock.default_value = v


def _noise_bump(nt, bsdf, scale=1500.0, strength=0.12, distance=0.00004,
                detail=2.5, rough=0.55, distortion=0.0, loc=(-660, -220)):
    tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1000, -220)
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.location = loc
    ns.inputs["Scale"].default_value = scale
    ns.inputs["Detail"].default_value = detail
    ns.inputs["Roughness"].default_value = rough
    ns.inputs["Distortion"].default_value = distortion
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump"); bump.location = (loc[0] + 240, loc[1] - 40)
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(ns.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return tc, ns, bump


def _rough_var(nt, bsdf, base_rough, amount=0.04, scale=50.0):
    tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-920, 180)
    ns = nt.nodes.new("ShaderNodeTexNoise"); ns.location = (-680, 180)
    ns.inputs["Scale"].default_value = scale
    ns.inputs["Detail"].default_value = 3.0
    ns.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-440, 180)
    mr.inputs["From Min"].default_value = 0.25
    mr.inputs["From Max"].default_value = 0.75
    mr.inputs["To Min"].default_value = max(0.01, base_rough - amount)
    mr.inputs["To Max"].default_value = base_rough + amount
    nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    return mr


def _simple(name, base, rough, metallic=0.0, spec=0.5, coat=0.0, coat_rough=0.03,
            sheen=0.0, sheen_rough=0.5):
    m, nt, new = _new_mat(name)
    if not new:
        return m
    b = _principled(nt)
    _set(b, base=(*base, 1.0), metallic=metallic, rough=rough, spec=spec, coat=coat,
         coat_rough=coat_rough, sheen=sheen, sheen_rough=sheen_rough)
    _connect_output(nt, b.outputs["BSDF"])
    m.diffuse_color = (*base, 1.0)
    return m


def build_materials():
    if MATS.get("_built"):
        return MATS

    # ---------------- Cast aluminium (boiler / upper chamber / lid)
    m, nt, new = _new_mat("Al_Cast")
    if new:
        b = _principled(nt)
        _set(b, base=(0.625, 0.635, 0.650, 1.0), metallic=1.0, rough=0.395, aniso=0.22, spec=0.5)
        _rough_var(nt, b, 0.395, amount=0.055, scale=35.0)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1250, -160)
        # sand-cast micro pitting (two scales)
        n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.location = (-1000, -140)
        n1.inputs["Scale"].default_value = 1350.0
        n1.inputs["Detail"].default_value = 4.0
        n1.inputs["Roughness"].default_value = 0.62
        nt.links.new(tc.outputs["Object"], n1.inputs["Vector"])
        v1 = nt.nodes.new("ShaderNodeTexVoronoi"); v1.location = (-1000, -400)
        v1.feature = 'SMOOTH_F1'
        v1.inputs["Scale"].default_value = 820.0
        v1.inputs["Smoothness"].default_value = 0.55
        nt.links.new(tc.outputs["Object"], v1.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.location = (-740, -240)
        mix.blend_type = 'ADD'; mix.inputs["Fac"].default_value = 0.42
        nt.links.new(n1.outputs["Fac"], mix.inputs["Color1"])
        nt.links.new(v1.outputs["Distance"], mix.inputs["Color2"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-460, -240)
        bump.inputs["Strength"].default_value = 0.26
        bump.inputs["Distance"].default_value = 0.00013
        nt.links.new(mix.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.625, 0.635, 0.65, 1.0)
    MATS["Al_Cast"] = m

    # machined brighter aluminium for hinge/rims/spout edges
    m, nt, new = _new_mat("Al_Machined")
    if new:
        b = _principled(nt)
        _set(b, base=(0.69, 0.70, 0.715, 1.0), metallic=1.0, rough=0.27, aniso=0.32)
        _rough_var(nt, b, 0.27, amount=0.035, scale=55.0)
        _noise_bump(nt, b, scale=1800, strength=0.10, distance=0.00003, detail=3.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.69, 0.70, 0.715, 1.0)
    MATS["Al_Machined"] = m

    # ---------------- Bakelite handle & knob
    m, nt, new = _new_mat("Bakelite")
    if new:
        b = _principled(nt)
        _set(b, base=(0.012, 0.009, 0.007, 1.0), metallic=0.0, rough=0.29, spec=0.48,
             coat=0.18, coat_rough=0.10)
        _rough_var(nt, b, 0.27, amount=0.045, scale=90.0)
        _noise_bump(nt, b, scale=420, strength=0.05, distance=0.00007, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.02, 0.016, 0.013, 1.0)
    MATS["Bakelite"] = m

    # ---------------- Brass (safety valve, spoon)
    m, nt, new = _new_mat("Brass")
    if new:
        b = _principled(nt)
        _set(b, base=(0.82, 0.56, 0.21, 1.0), metallic=1.0, rough=0.23, aniso=0.2)
        _rough_var(nt, b, 0.23, amount=0.035, scale=60.0)
        _noise_bump(nt, b, scale=1700, strength=0.06, distance=0.00003, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.82, 0.56, 0.21, 1.0)
    MATS["Brass"] = m

    MATS["Rubber_Dark"] = _simple("Rubber_Dark", (0.010, 0.010, 0.011), 0.62, spec=0.36)
    MATS["Ink_Engrave"] = _simple("Ink_Engrave", (0.014, 0.014, 0.016), 0.56, spec=0.32)

    # ---------------- Porcelain cup & saucer
    m, nt, new = _new_mat("Porcelain_White")
    if new:
        b = _principled(nt)
        _set(b, base=(0.80, 0.78, 0.72, 1.0), metallic=0.0, rough=0.12, spec=0.52,
             coat=0.55, coat_rough=0.035)
        _rough_var(nt, b, 0.11, amount=0.025, scale=70.0)
        _noise_bump(nt, b, scale=1600, strength=0.025, distance=0.00002, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.80, 0.78, 0.72, 1.0)
    MATS["Porcelain_White"] = m

    # ---------------- Coffee & crema
    m, nt, new = _new_mat("Coffee_Crema")
    if new:
        b = _principled(nt)
        _set(b, base=(0.20, 0.09, 0.03, 1.0), metallic=0.0, rough=0.26, spec=0.55,
             coat=0.15, coat_rough=0.18)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1250, 200)
        vec = nt.nodes.new("ShaderNodeVectorMath"); vec.location = (-1040, 220)
        vec.operation = 'MULTIPLY'; vec.inputs[1].default_value = (1.0, 1.0, 0.0)
        nt.links.new(tc.outputs["Object"], vec.inputs[0])
        leng = nt.nodes.new("ShaderNodeVectorMath"); leng.location = (-860, 220)
        leng.operation = 'LENGTH'
        nt.links.new(vec.outputs[0], leng.inputs[0])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-680, 220)
        mr.inputs["From Min"].default_value = 0.007
        mr.inputs["From Max"].default_value = 0.042
        nt.links.new(leng.outputs["Value"], mr.inputs["Value"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-480, 240)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.0; cr.elements[0].color = (0.012, 0.004, 0.0012, 1.0)
        cr.elements[1].position = 1.0; cr.elements[1].color = (0.22, 0.095, 0.026, 1.0)
        e = cr.elements.new(0.45); e.color = (0.050, 0.018, 0.005, 1.0)
        nt.links.new(mr.outputs["Result"], ramp.inputs["Fac"])
        # foam flecks from Voronoi
        vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.location = (-1000, -120)
        vor.feature = 'F1'
        vor.inputs["Scale"].default_value = 520.0
        vor.inputs["Randomness"].default_value = 1.0
        nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
        vr = nt.nodes.new("ShaderNodeValToRGB"); vr.location = (-760, -120)
        vc = vr.color_ramp
        vc.elements[0].position = 0.05; vc.elements[0].color = (1.0, 1.0, 1.0, 1.0)
        vc.elements[1].position = 0.26; vc.elements[1].color = (0.0, 0.0, 0.0, 1.0)
        nt.links.new(vor.outputs["Distance"], vr.inputs["Fac"])
        mixc = nt.nodes.new("ShaderNodeMixRGB"); mixc.location = (-200, 140)
        mixc.blend_type = 'MIX'; mixc.inputs["Fac"].default_value = 0.38
        mixc.inputs["Color2"].default_value = (0.31, 0.165, 0.060, 1.0)
        nt.links.new(ramp.outputs["Color"], mixc.inputs["Color1"])
        nt.links.new(vr.outputs["Color"], mixc.inputs["Fac"])
        nt.links.new(mixc.outputs["Color"], b.inputs["Base Color"])
        # foam bump + roughness variation
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-200, -180)
        bump.inputs["Strength"].default_value = 0.30
        bump.inputs["Distance"].default_value = 0.00028
        nt.links.new(vor.outputs["Distance"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.2, 0.09, 0.03, 1.0)
    MATS["Coffee_Crema"] = m

    m, nt, new = _new_mat("Bean_Roasted")
    if new:
        b = _principled(nt)
        _set(b, base=(0.028, 0.014, 0.007, 1.0), metallic=0.0, rough=0.36, spec=0.48,
             coat=0.12, coat_rough=0.2)
        _rough_var(nt, b, 0.36, amount=0.06, scale=120.0)
        _noise_bump(nt, b, scale=900, strength=0.18, distance=0.00012, detail=3.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.03, 0.015, 0.008, 1.0)
    MATS["Bean_Roasted"] = m

    # ---------------- Linen napkin
    m, nt, new = _new_mat("Linen_Cream")
    if new:
        b = _principled(nt)
        _set(b, base=(0.56, 0.51, 0.43, 1.0), metallic=0.0, rough=0.84, spec=0.30,
             sheen=0.35, sheen_rough=0.55)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1150, -100)
        w1 = nt.nodes.new("ShaderNodeTexWave"); w1.location = (-900, -40)
        w1.wave_type = 'BANDS'; w1.bands_direction = 'X'
        w1.inputs["Scale"].default_value = 520.0
        w1.inputs["Distortion"].default_value = 0.8
        nt.links.new(tc.outputs["Object"], w1.inputs["Vector"])
        w2 = nt.nodes.new("ShaderNodeTexWave"); w2.location = (-900, -270)
        w2.wave_type = 'BANDS'; w2.bands_direction = 'Y'
        w2.inputs["Scale"].default_value = 520.0
        w2.inputs["Distortion"].default_value = 0.8
        nt.links.new(tc.outputs["Object"], w2.inputs["Vector"])
        add = nt.nodes.new("ShaderNodeMixRGB"); add.location = (-650, -150)
        add.blend_type = 'ADD'; add.inputs["Fac"].default_value = 0.5
        nt.links.new(w1.outputs["Fac"], add.inputs["Color1"])
        nt.links.new(w2.outputs["Fac"], add.inputs["Color2"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-400, -180)
        bump.inputs["Strength"].default_value = 0.36
        bump.inputs["Distance"].default_value = 0.00045
        nt.links.new(add.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _rough_var(nt, b, 0.84, amount=0.05, scale=18.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.56, 0.51, 0.43, 1.0)
    MATS["Linen_Cream"] = m

    # ---------------- Kitchen materials
    # Cream marble countertop
    m, nt, new = _new_mat("Marble_Cream")
    if new:
        b = _principled(nt)
        _set(b, base=(0.40, 0.36, 0.30, 1.0), metallic=0.0, rough=0.26, spec=0.5,
             coat=0.18, coat_rough=0.15)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1350, 0)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.location = (-1150, 80)
        mp.inputs["Scale"].default_value = (1.35, 1.35, 1.35)
        mp.inputs["Rotation"].default_value = (0.25, 0.4, 0.55)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.location = (-920, 120)
        wv.wave_type = 'BANDS'; wv.bands_direction = 'DIAGONAL'; wv.wave_profile = 'SIN'
        wv.inputs["Scale"].default_value = 1.3
        wv.inputs["Distortion"].default_value = 9.0
        wv.inputs["Detail"].default_value = 2.0
        wv.inputs["Detail Scale"].default_value = 1.4
        wv.inputs["Detail Roughness"].default_value = 0.55
        nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
        n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.location = (-920, -190)
        n2.inputs["Scale"].default_value = 3.6
        n2.inputs["Detail"].default_value = 5.0
        n2.inputs["Roughness"].default_value = 0.62
        n2.inputs["Distortion"].default_value = 1.0
        nt.links.new(mp.outputs["Vector"], n2.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.location = (-680, 0)
        mix.blend_type = 'ADD'; mix.inputs["Fac"].default_value = 0.45
        nt.links.new(wv.outputs["Fac"], mix.inputs["Color1"])
        nt.links.new(n2.outputs["Fac"], mix.inputs["Color2"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-460, 60)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.36; cr.elements[0].color = (0.28, 0.25, 0.20, 1.0)
        cr.elements[1].position = 1.0; cr.elements[1].color = (0.54, 0.50, 0.43, 1.0)
        e = cr.elements.new(0.62); e.color = (0.43, 0.39, 0.33, 1.0)
        # subtle taupe veins (narrow)
        v1 = cr.elements.new(0.77); v1.color = (0.24, 0.21, 0.17, 1.0)
        v2 = cr.elements.new(0.80); v2.color = (0.31, 0.28, 0.23, 1.0)
        v3 = cr.elements.new(0.83); v3.color = (0.42, 0.38, 0.32, 1.0)
        nt.links.new(mix.outputs["Color"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-440, 330)
        mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.75
        mr.inputs["To Min"].default_value = 0.20; mr.inputs["To Max"].default_value = 0.32
        nt.links.new(n2.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
        _noise_bump(nt, b, scale=260, strength=0.04, distance=0.0002, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.42, 0.38, 0.32, 1.0)
    MATS["Marble_Cream"] = m

    # Glossy green zellige tiles (Brick texture in local XY of wall plane)
    m, nt, new = _new_mat("Tiles_Green")
    if new:
        b = _principled(nt)
        _set(b, metallic=0.0, spec=0.55, coat=0.55, coat_rough=0.05)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1350, 0)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.location = (-1150, 0)
        mp.inputs["Location"].default_value = (0.012, 0.018, 0.0)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        brick = nt.nodes.new("ShaderNodeTexBrick"); brick.location = (-920, 80)
        brick.offset = 0.5
        brick.squash = 1.0
        brick.inputs["Color1"].default_value = (0.25, 0.9, 0.55, 1.0)
        brick.inputs["Color2"].default_value = (0.55, 0.25, 0.35, 1.0)
        brick.inputs["Mortar"].default_value = (0.90, 0.80, 0.60, 1.0)
        brick.inputs["Scale"].default_value = 1.0
        brick.inputs["Mortar Size"].default_value = 0.0059
        brick.inputs["Mortar Smooth"].default_value = 0.25
        brick.inputs["Bias"].default_value = 0.0
        brick.inputs["Brick Width"].default_value = 0.112
        brick.inputs["Row Height"].default_value = 0.112
        nt.links.new(mp.outputs["Vector"], brick.inputs["Vector"])
        # tile colour ramp driven by Brick Color
        tile_ramp = nt.nodes.new("ShaderNodeValToRGB"); tile_ramp.location = (-640, 170)
        tc_ = tile_ramp.color_ramp
        tc_.elements[0].position = 0.20; tc_.elements[0].color = (0.0060, 0.036, 0.022, 1.0)
        tc_.elements[1].position = 0.85; tc_.elements[1].color = (0.024, 0.095, 0.060, 1.0)
        te = tc_.elements.new(0.50); te.color = (0.012, 0.060, 0.037, 1.0)
        nt.links.new(brick.outputs["Color"], tile_ramp.inputs["Fac"])
        # mortar mask: Brick Fac = 0 on brick, 1 on mortar
        mixc = nt.nodes.new("ShaderNodeMixRGB"); mixc.location = (-380, 80)
        mixc.inputs["Color1"].default_value = (0.010, 0.052, 0.032, 1.0)
        mixc.inputs["Color2"].default_value = (0.46, 0.42, 0.35, 1.0)
        nt.links.new(tile_ramp.outputs["Color"], mixc.inputs["Color1"])
        nt.links.new(brick.outputs["Fac"], mixc.inputs["Fac"])
        nt.links.new(mixc.outputs["Color"], b.inputs["Base Color"])
        # roughness: tile glossy, mortar matte
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-380, 330)
        mr.inputs["From Min"].default_value = 0.0; mr.inputs["From Max"].default_value = 1.0
        mr.inputs["To Min"].default_value = 0.13; mr.inputs["To Max"].default_value = 0.72
        nt.links.new(brick.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
        # slight hand-made waviness per tile + grout bump
        ns = nt.nodes.new("ShaderNodeTexNoise"); ns.location = (-920, -270)
        ns.inputs["Scale"].default_value = 26.0
        ns.inputs["Detail"].default_value = 2.0
        ns.inputs["Roughness"].default_value = 0.5
        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        addh = nt.nodes.new("ShaderNodeMixRGB"); addh.location = (-640, -220)
        addh.blend_type = 'ADD'; addh.inputs["Fac"].default_value = 0.16
        nt.links.new(brick.outputs["Fac"], addh.inputs["Color1"])
        nt.links.new(ns.outputs["Fac"], addh.inputs["Color2"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-380, -220)
        bump.invert = True
        bump.inputs["Strength"].default_value = 0.42
        bump.inputs["Distance"].default_value = 0.0032
        nt.links.new(addh.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.01, 0.05, 0.032, 1.0)
    MATS["Tiles_Green"] = m

    # Warm plaster wall
    m, nt, new = _new_mat("Plaster_Cream")
    if new:
        b = _principled(nt)
        _set(b, base=(0.42, 0.36, 0.29, 1.0), metallic=0.0, rough=0.86, spec=0.30)
        _rough_var(nt, b, 0.86, amount=0.04, scale=6.0)
        _noise_bump(nt, b, scale=60.0, strength=0.14, distance=0.0012, detail=4.0, rough=0.6)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.42, 0.36, 0.29, 1.0)
    MATS["Plaster_Cream"] = m

    # Cabinet front, deep green lacquer
    m, nt, new = _new_mat("Cabinet_Green")
    if new:
        b = _principled(nt)
        _set(b, base=(0.010, 0.036, 0.025, 1.0), metallic=0.0, rough=0.36, spec=0.48, coat=0.25,
             coat_rough=0.12)
        _rough_var(nt, b, 0.36, amount=0.04, scale=30.0)
        _noise_bump(nt, b, scale=350, strength=0.04, distance=0.00015, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.01, 0.036, 0.025, 1.0)
    MATS["Cabinet_Green"] = m

    # Countertop cabinets under-plane dark
    MATS["Dark_Wood"] = _simple("Dark_Wood", (0.030, 0.020, 0.014), 0.55, spec=0.35)
    MATS["Gobo_Black"] = _simple("Gobo_Black", (0.004, 0.004, 0.004), 0.9, spec=0.1)
    MATS["Steel_Dark"] = _simple("Steel_Dark", (0.08, 0.08, 0.085), 0.35, metallic=0.8)
    MATS["_built"] = True
    return MATS


def M(name):
    if not MATS:
        build_materials()
    return MATS[name]

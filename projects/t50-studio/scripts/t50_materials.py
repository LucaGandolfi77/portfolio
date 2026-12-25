"""Procedural PBR materials for T-50 Studio (Cycles oriented, EEVEE friendly)."""
import bpy
import math

# ----------------------------------------------------------------------------
# Low-level helpers
# ----------------------------------------------------------------------------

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


def _principled(nt, loc=(-260, 0), name="Principled BSDF"):
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.location = loc
    b.name = name
    return b


def _connect_output(nt, shader_socket, out_node=None):
    if out_node is None:
        out_node = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
    nt.links.new(shader_socket, out_node.inputs["Surface"])


def _set(bsdf, **kwargs):
    names = {
        "base": "Base Color", "metallic": "Metallic", "rough": "Roughness",
        "ior": "IOR", "aniso": "Anisotropic", "aniso_rot": "Anisotropic Rotation",
        "spec": "Specular IOR Level", "coat": "Coat Weight", "coat_rough": "Coat Roughness",
        "coat_tint": "Coat Tint", "sheen": "Sheen Weight", "sheen_rough": "Sheen Roughness",
        "transmission": "Transmission Weight", "emission": "Emission Color",
        "emission_strength": "Emission Strength", "alpha": "Alpha",
    }
    for k, v in kwargs.items():
        sock = bsdf.inputs.get(names[k])
        if sock is not None:
            sock.default_value = v


def _noise_bump(nt, bsdf, scale=1500.0, strength=0.12, distance=0.00004,
                detail=2.5, rough=0.55, distortion=0.0, coord="Object"):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-900, -220)
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.location = (-660, -220)
    ns.inputs["Scale"].default_value = scale
    ns.inputs["Detail"].default_value = detail
    ns.inputs["Roughness"].default_value = rough
    ns.inputs["Distortion"].default_value = distortion
    nt.links.new(tc.outputs[coord], ns.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (-420, -260)
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(ns.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return tc, ns, bump


def _rough_variation(nt, bsdf, base_rough, amount=0.05, scale=45.0, coord="Object"):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-900, 180)
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.location = (-660, 180)
    ns.inputs["Scale"].default_value = scale
    ns.inputs["Detail"].default_value = 3.0
    ns.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs[coord], ns.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.location = (-420, 180)
    mr.inputs["From Min"].default_value = 0.25
    mr.inputs["From Max"].default_value = 0.75
    mr.inputs["To Min"].default_value = max(0.01, base_rough - amount)
    mr.inputs["To Max"].default_value = base_rough + amount
    nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    return mr


def _metal(name, base, rough, aniso=0.3, bump_scale=1800.0, bump_strength=0.10,
           bump_dist=0.000035, rough_var=0.035):
    m, nt, new = _new_mat(name)
    if not new:
        return m
    b = _principled(nt)
    _set(b, base=(*base, 1.0), metallic=1.0, rough=rough, aniso=aniso)
    _rough_variation(nt, b, rough, amount=rough_var, scale=55.0)
    _noise_bump(nt, b, scale=bump_scale, strength=bump_strength, distance=bump_dist)
    _connect_output(nt, b.outputs["BSDF"])
    m.diffuse_color = (*base, 1.0)
    return m


def _simple(name, base, rough, metallic=0.0, spec=0.5, coat=0.0, coat_rough=0.03,
            emission=None, emission_strength=0.0, alpha=1.0):
    m, nt, new = _new_mat(name)
    if not new:
        return m
    b = _principled(nt)
    _set(b, base=(*base, 1.0), metallic=metallic, rough=rough, spec=spec, coat=coat,
         coat_rough=coat_rough, alpha=alpha)
    if emission is not None:
        _set(b, emission=(*emission, 1.0), emission_strength=emission_strength)
    _connect_output(nt, b.outputs["BSDF"])
    m.diffuse_color = (*base, 1.0)
    return m


def _emission(name, color, strength=2.0):
    m, nt, new = _new_mat(name)
    if not new:
        return m
    e = nt.nodes.new("ShaderNodeEmission")
    e.location = (150, 0)
    e.inputs["Color"].default_value = (*color, 1.0)
    e.inputs["Strength"].default_value = strength
    _connect_output(nt, e.outputs["Emission"])
    m.diffuse_color = (*color, 1.0)
    return m


# ----------------------------------------------------------------------------
# Public material library
# ----------------------------------------------------------------------------

MATS = {}


def build_materials():
    """Create all project materials once and cache them in MATS."""
    if MATS.get("_built"):
        return MATS

    # --- Metals
    MATS["AL_Satin"] = _metal("AL_Satin", (0.560, 0.575, 0.595), 0.345, aniso=0.35,
                              bump_scale=2100, bump_strength=0.10, bump_dist=0.00003,
                              rough_var=0.035)
    MATS["AL_SatinBody"] = _metal("AL_SatinBody", (0.520, 0.535, 0.555), 0.350, aniso=0.25,
                                  bump_scale=1700, bump_strength=0.12, bump_dist=0.000035,
                                  rough_var=0.04)
    m, nt, new = _new_mat("AL_DialFace")
    if new:
        b = _principled(nt)
        _set(b, base=(0.435, 0.450, 0.470, 1.0), metallic=0.40, rough=0.46, aniso=0.10)
        _rough_variation(nt, b, 0.46, amount=0.035, scale=60.0)
        _noise_bump(nt, b, scale=2500, strength=0.09, distance=0.000025)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.46, 0.475, 0.495, 1.0)
    MATS["AL_DialFace"] = m
    MATS["AL_Machined"] = _metal("AL_Machined", (0.645, 0.660, 0.680), 0.240, aniso=0.45,
                                 bump_scale=2600, bump_strength=0.06, bump_dist=0.00002,
                                 rough_var=0.025)
    MATS["AL_Dark"] = _metal("AL_Dark", (0.034, 0.035, 0.039), 0.295, aniso=0.30,
                             bump_scale=2200, bump_strength=0.08, bump_dist=0.000025,
                             rough_var=0.035)
    MATS["AL_DarkMatte"] = _metal("AL_DarkMatte", (0.012, 0.012, 0.014), 0.46, aniso=0.15,
                                  bump_scale=1600, bump_strength=0.10, bump_dist=0.00003,
                                  rough_var=0.04)
    MATS["Steel"] = _metal("Steel", (0.690, 0.695, 0.705), 0.185, aniso=0.20,
                           bump_scale=2400, bump_strength=0.05, bump_dist=0.000018,
                           rough_var=0.02)
    MATS["Steel_Dark"] = _metal("Steel_Dark", (0.21, 0.215, 0.225), 0.26, aniso=0.2,
                                bump_scale=2200, bump_strength=0.06, bump_dist=0.00002,
                                rough_var=0.03)
    MATS["Brass"] = _metal("Brass", (0.83, 0.56, 0.21), 0.24, aniso=0.25,
                           bump_scale=2000, bump_strength=0.06, bump_dist=0.00002,
                           rough_var=0.03)
    MATS["Gold_Contact"] = _metal("Gold_Contact", (0.95, 0.68, 0.24), 0.17, aniso=0.0,
                                  bump_scale=2000, bump_strength=0.02, bump_dist=0.00001,
                                  rough_var=0.01)

    # --- Soft / polymer
    # Rubber grip: pebbled elastomer
    m, nt, new = _new_mat("Rubber_Grip")
    if new:
        b = _principled(nt)
        _set(b, base=(0.017, 0.017, 0.019, 1.0), metallic=0.0, rough=0.70, spec=0.42,
             sheen=0.15, sheen_rough=0.6)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-980, -200)
        # large soft bumps
        n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.location = (-740, -60)
        n1.inputs["Scale"].default_value = 520.0
        n1.inputs["Detail"].default_value = 3.0
        n1.inputs["Roughness"].default_value = 0.55
        n1.inputs["Distortion"].default_value = 0.35
        nt.links.new(tc.outputs["Object"], n1.inputs["Vector"])
        # fine grain
        n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.location = (-740, -320)
        n2.inputs["Scale"].default_value = 1900.0
        n2.inputs["Detail"].default_value = 2.0
        n2.inputs["Roughness"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.location = (-480, -180)
        mix.blend_type = 'ADD'; mix.inputs["Fac"].default_value = 0.35
        nt.links.new(n1.outputs["Fac"], mix.inputs["Color1"])
        nt.links.new(n2.outputs["Fac"], mix.inputs["Color2"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-220, -220)
        bump.inputs["Strength"].default_value = 0.42
        bump.inputs["Distance"].default_value = 0.00045
        nt.links.new(mix.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.03, 0.03, 0.035, 1.0)
    MATS["Rubber_Grip"] = m

    # Ribbed rubber for lens zoom ring
    m, nt, new = _new_mat("Rubber_Lens")
    if new:
        b = _principled(nt)
        _set(b, base=(0.020, 0.020, 0.022, 1.0), rough=0.58, spec=0.45, sheen=0.08)
        _noise_bump(nt, b, scale=1600, strength=0.22, distance=0.00020, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.03, 0.03, 0.035, 1.0)
    MATS["Rubber_Lens"] = m

    # Leatherette: Voronoi pebble grain
    m, nt, new = _new_mat("Leatherette")
    if new:
        b = _principled(nt)
        _set(b, base=(0.018, 0.018, 0.020, 1.0), rough=0.56, spec=0.42, sheen=0.10,
             sheen_rough=0.5)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1050, -180)
        vor = nt.nodes.new("ShaderNodeTexVoronoi"); vor.location = (-800, -180)
        vor.feature = 'DISTANCE_TO_EDGE'
        vor.inputs["Scale"].default_value = 360.0
        vor.inputs["Randomness"].default_value = 0.95
        nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-560, -180)
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (0.05, 0.05, 0.05, 1.0)
        ramp.color_ramp.elements[1].position = 0.22
        ramp.color_ramp.elements[1].color = (1.0, 1.0, 1.0, 1.0)
        nt.links.new(vor.outputs["Distance"], ramp.inputs["Fac"])
        ns = nt.nodes.new("ShaderNodeTexNoise"); ns.location = (-800, -480)
        ns.inputs["Scale"].default_value = 1500.0
        ns.inputs["Detail"].default_value = 2.0
        nt.links.new(tc.outputs["Object"], ns.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.location = (-330, -260)
        mix.blend_type = 'ADD'; mix.inputs["Fac"].default_value = 0.22
        nt.links.new(ramp.outputs["Color"], mix.inputs["Color1"])
        nt.links.new(ns.outputs["Fac"], mix.inputs["Color2"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-100, -220)
        bump.inputs["Strength"].default_value = 0.50
        bump.inputs["Distance"].default_value = 0.00055
        nt.links.new(mix.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _rough_variation(nt, b, 0.56, amount=0.06, scale=70.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.03, 0.03, 0.035, 1.0)
    MATS["Leatherette"] = m

    # Plastic / seams / rubber eyecup
    MATS["Plastic_Black"] = _simple("Plastic_Black", (0.012, 0.012, 0.014), 0.36,
                                    metallic=0.0, spec=0.5, coat=0.0)
    MATS["Rubber_Soft"] = _simple("Rubber_Soft", (0.016, 0.016, 0.018), 0.64, spec=0.38)
    MATS["Seam"] = _simple("Seam", (0.003, 0.003, 0.004), 0.72, spec=0.3)
    MATS["Dial_Back"] = _simple("Dial_Back", (0.010, 0.010, 0.012), 0.42, spec=0.45)

    # --- Inks / paints
    MATS["Ink_White"] = _simple("Ink_White", (0.84, 0.85, 0.84), 0.48)
    MATS["Ink_Silver"] = _simple("Ink_Silver", (0.58, 0.60, 0.62), 0.42, metallic=0.35)
    MATS["Ink_Dark"] = _simple("Ink_Dark", (0.008, 0.009, 0.012), 0.48)
    MATS["Ink_Engrave"] = _simple("Ink_Engrave", (0.0015, 0.0016, 0.0020), 0.86, spec=0.10)
    MATS["Ink_Grey"] = _simple("Ink_Grey", (0.16, 0.165, 0.175), 0.5)
    MATS["Ink_Orange"] = _simple("Ink_Orange", (0.86, 0.145, 0.025), 0.42,
                                 emission=(0.86, 0.145, 0.025), emission_strength=0.15)
    MATS["Ink_Red"] = _simple("Ink_Red", (0.62, 0.02, 0.018), 0.4,
                              emission=(0.62, 0.02, 0.018), emission_strength=0.12)

    # --- Glass
    # Anti-reflective coated front element: transparent + tinted glossy
    m, nt, new = _new_mat("Glass_Coated")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.location = (-880, 120)
        lw.inputs["Blend"].default_value = 0.38
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-640, 180)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.0
        cr.elements[0].color = (0.060, 0.030, 0.200, 1.0)      # face-on: violet-blue
        cr.elements[1].position = 0.45
        cr.elements[1].color = (0.024, 0.140, 0.210, 1.0)      # mid: teal / blue
        e2 = cr.elements.new(0.72); e2.color = (0.040, 0.200, 0.110, 1.0)   # green
        e3 = cr.elements.new(1.0); e3.color = (0.150, 0.045, 0.190, 1.0)    # violet rim
        nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])

        glossy = nt.nodes.new("ShaderNodeBsdfAnisotropic"); glossy.location = (-340, 160)
        glossy.inputs["Roughness"].default_value = 0.022
        glossy.inputs["Anisotropy"].default_value = 0.0
        nt.links.new(ramp.outputs["Color"], glossy.inputs["Color"])

        transp = nt.nodes.new("ShaderNodeBsdfTransparent"); transp.location = (-340, -60)
        transp.inputs["Color"].default_value = (0.86, 0.88, 0.94, 1.0)

        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-620, -180)
        mr.inputs["From Min"].default_value = 0.0
        mr.inputs["From Max"].default_value = 1.0
        mr.inputs["To Min"].default_value = 0.010
        mr.inputs["To Max"].default_value = 0.110
        nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])

        mixs = nt.nodes.new("ShaderNodeMixShader"); mixs.location = (-40, 40)
        nt.links.new(mr.outputs["Result"], mixs.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
        nt.links.new(glossy.outputs["BSDF"], mixs.inputs[2])
        nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
        m.diffuse_color = (0.08, 0.16, 0.28, 1.0)
    MATS["Glass_Coated"] = m

    # secondary / inner elements: softer coated glass
    m, nt, new = _new_mat("Glass_Inner")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.location = (-800, 120)
        lw.inputs["Blend"].default_value = 0.30
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-560, 180)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.0; cr.elements[0].color = (0.020, 0.040, 0.100, 1.0)
        cr.elements[1].position = 0.55; cr.elements[1].color = (0.025, 0.095, 0.070, 1.0)
        e2 = cr.elements.new(1.0); e2.color = (0.090, 0.035, 0.110, 1.0)
        nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
        glossy = nt.nodes.new("ShaderNodeBsdfAnisotropic"); glossy.location = (-300, 160)
        glossy.inputs["Roughness"].default_value = 0.035
        nt.links.new(ramp.outputs["Color"], glossy.inputs["Color"])
        transp = nt.nodes.new("ShaderNodeBsdfTransparent"); transp.location = (-300, -40)
        transp.inputs["Color"].default_value = (0.72, 0.75, 0.84, 1.0)
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-560, -120)
        mr.inputs["To Min"].default_value = 0.012; mr.inputs["To Max"].default_value = 0.075
        nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])
        mixs = nt.nodes.new("ShaderNodeMixShader"); mixs.location = (-20, 60)
        nt.links.new(mr.outputs["Result"], mixs.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
        nt.links.new(glossy.outputs["BSDF"], mixs.inputs[2])
        nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
    MATS["Glass_Inner"] = m

    MATS["Glass_Dark"] = _simple("Glass_Dark", (0.006, 0.007, 0.010), 0.055,
                                 metallic=0.15, spec=0.75, coat=0.75, coat_rough=0.02)

    # Clear cover glass in front of the LCD UI: lets emission through, adds reflections
    m, nt, new = _new_mat("LCD_Cover")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.location = (-780, 100)
        lw.inputs["Blend"].default_value = 0.30
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-560, -40)
        mr.inputs["From Min"].default_value = 0.0
        mr.inputs["From Max"].default_value = 1.0
        mr.inputs["To Min"].default_value = 0.035
        mr.inputs["To Max"].default_value = 0.30
        nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])
        transp = nt.nodes.new("ShaderNodeBsdfTransparent"); transp.location = (-320, -100)
        transp.inputs["Color"].default_value = (0.92, 0.95, 1.0, 1.0)
        glossy = nt.nodes.new("ShaderNodeBsdfAnisotropic"); glossy.location = (-320, 80)
        glossy.inputs["Color"].default_value = (0.55, 0.62, 0.72, 1.0)
        glossy.inputs["Roughness"].default_value = 0.055
        mixs = nt.nodes.new("ShaderNodeMixShader"); mixs.location = (-40, 20)
        nt.links.new(mr.outputs["Result"], mixs.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
        nt.links.new(glossy.outputs["BSDF"], mixs.inputs[2])
        nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
    MATS["LCD_Cover"] = m
    MATS["Glass_Amber"] = _simple("Glass_Amber", (0.42, 0.25, 0.035), 0.07, metallic=0.0,
                                  spec=0.75, coat=0.8, coat_rough=0.008,
                                  emission=(1.0, 0.58, 0.12), emission_strength=0.45)
    MATS["Glass_Flash"] = _simple("Glass_Flash", (0.36, 0.38, 0.42), 0.04, metallic=0.25,
                                  spec=0.8, coat=0.8, coat_rough=0.01)
    MATS["EVF_Display"] = _emission("EVF_Display", (0.02, 0.035, 0.05), 0.6)

    # --- LCD UI emission materials
    MATS["UI_Bg"] = _emission("UI_Bg", (0.006, 0.020, 0.028), 0.85)
    MATS["UI_Panel"] = _emission("UI_Panel", (0.012, 0.035, 0.048), 1.0)
    MATS["UI_White"] = _emission("UI_White", (0.82, 0.93, 0.97), 2.4)
    MATS["UI_Dim"] = _emission("UI_Dim", (0.28, 0.42, 0.48), 1.5)
    MATS["UI_Amber"] = _emission("UI_Amber", (1.0, 0.46, 0.08), 2.8)
    MATS["UI_Sun"] = _emission("UI_Sun", (1.0, 0.62, 0.28), 3.2)
    MATS["UI_Cyan"] = _emission("UI_Cyan", (0.10, 0.62, 0.86), 2.2)
    MATS["UI_Red"] = _emission("UI_Red", (0.95, 0.10, 0.07), 2.6)
    MATS["UI_Green"] = _emission("UI_Green", (0.20, 0.78, 0.38), 2.2)
    MATS["UI_Mountain_Far"] = _emission("UI_Mountain_Far", (0.06, 0.085, 0.16), 1.0)
    MATS["UI_Mountain_Mid"] = _emission("UI_Mountain_Mid", (0.030, 0.040, 0.085), 0.9)
    MATS["UI_Mountain_Near"] = _emission("UI_Mountain_Near", (0.012, 0.014, 0.032), 0.8)
    MATS["UI_Water"] = _emission("UI_Water", (0.035, 0.065, 0.10), 1.0)

    # Gradient "live view" sky (UV-less generated Z gradient)
    m, nt, new = _new_mat("UI_Sky")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-800, 0)
        sep = nt.nodes.new("ShaderNodeSeparateXYZ"); sep.location = (-600, 0)
        nt.links.new(tc.outputs["Generated"], sep.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-380, 0)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.0; cr.elements[0].color = (0.95, 0.58, 0.30, 1.0)   # horizon warm
        cr.elements[1].position = 1.0; cr.elements[1].color = (0.06, 0.13, 0.34, 1.0)   # top blue
        e = cr.elements.new(0.45); e.color = (0.42, 0.22, 0.33, 1.0)
        e2 = cr.elements.new(0.72); e2.color = (0.12, 0.15, 0.36, 1.0)
        nt.links.new(sep.outputs["Z"], ramp.inputs["Fac"])
        em = nt.nodes.new("ShaderNodeEmission"); em.location = (-80, 0)
        em.inputs["Strength"].default_value = 1.15
        nt.links.new(ramp.outputs["Color"], em.inputs["Color"])
        nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
    MATS["UI_Sky"] = m

    # --- Studio set materials
    # Warm seamless cyc paper / plaster
    m, nt, new = _new_mat("Studio_Cyc")
    if new:
        b = _principled(nt)
        _set(b, base=(0.215, 0.198, 0.176, 1.0), rough=0.88, spec=0.30)
        _rough_variation(nt, b, 0.88, amount=0.05, scale=3.0)
        _noise_bump(nt, b, scale=45.0, strength=0.10, distance=0.0015, detail=3.0, rough=0.6)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.215, 0.198, 0.176, 1.0)
    MATS["Studio_Cyc"] = m

    # Deep muted green backdrop panel
    m, nt, new = _new_mat("Studio_Green")
    if new:
        b = _principled(nt)
        _set(b, base=(0.007, 0.032, 0.022, 1.0), rough=0.50, spec=0.42)
        _rough_variation(nt, b, 0.52, amount=0.05, scale=9.0)
        _noise_bump(nt, b, scale=110.0, strength=0.12, distance=0.0008, detail=3.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.007, 0.032, 0.022, 1.0)
    MATS["Studio_Green"] = m

    # Honed dark stone plinth
    m, nt, new = _new_mat("Studio_Stone")
    if new:
        b = _principled(nt)
        _set(b, base=(0.036, 0.035, 0.034, 1.0), rough=0.42, spec=0.5)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-980, -180)
        n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.location = (-740, -80)
        n1.inputs["Scale"].default_value = 24.0
        n1.inputs["Detail"].default_value = 6.0
        n1.inputs["Roughness"].default_value = 0.62
        nt.links.new(tc.outputs["Object"], n1.inputs["Vector"])
        n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.location = (-740, -340)
        n2.inputs["Scale"].default_value = 260.0
        n2.inputs["Detail"].default_value = 3.0
        n2.inputs["Roughness"].default_value = 0.6
        nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-500, -80)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.30; cr.elements[0].color = (0.018, 0.018, 0.018, 1.0)
        cr.elements[1].position = 0.72; cr.elements[1].color = (0.060, 0.056, 0.052, 1.0)
        e = cr.elements.new(0.52); e.color = (0.032, 0.031, 0.030, 1.0)
        nt.links.new(n1.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.location = (-460, -340)
        mix.blend_type = 'ADD'; mix.inputs["Fac"].default_value = 0.30
        nt.links.new(n1.outputs["Fac"], mix.inputs["Color1"])
        nt.links.new(n2.outputs["Fac"], mix.inputs["Color2"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-200, -280)
        bump.inputs["Strength"].default_value = 0.25
        bump.inputs["Distance"].default_value = 0.0006
        nt.links.new(mix.outputs["Color"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-460, 180)
        mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.7
        mr.inputs["To Min"].default_value = 0.34; mr.inputs["To Max"].default_value = 0.48
        nt.links.new(n1.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.04, 0.04, 0.04, 1.0)
    MATS["Studio_Stone"] = m

    # Sand travertine pillar
    m, nt, new = _new_mat("Studio_Sand")
    if new:
        b = _principled(nt)
        _set(b, base=(0.52, 0.43, 0.32, 1.0), rough=0.72, spec=0.35)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-950, -180)
        n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.location = (-720, -140)
        n1.inputs["Scale"].default_value = 9.0
        n1.inputs["Detail"].default_value = 5.0
        n1.inputs["Roughness"].default_value = 0.62
        nt.links.new(tc.outputs["Object"], n1.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-480, -40)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.30; cr.elements[0].color = (0.33, 0.25, 0.17, 1.0)
        cr.elements[1].position = 0.72; cr.elements[1].color = (0.66, 0.56, 0.43, 1.0)
        nt.links.new(n1.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
        _noise_bump(nt, b, scale=140.0, strength=0.18, distance=0.0008, detail=3.0, rough=0.6)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.52, 0.43, 0.32, 1.0)
    MATS["Studio_Sand"] = m

    MATS["Studio_Floor"] = _simple("Studio_Floor", (0.40, 0.38, 0.35), 0.78, spec=0.32)
    MATS["Studio_Black"] = _simple("Studio_Black", (0.014, 0.014, 0.016), 0.62, spec=0.38)
    MATS["Studio_BlackCloth"] = _simple("Studio_BlackCloth", (0.010, 0.010, 0.012), 0.82, spec=0.25)
    MATS["Studio_Metal"] = _metal("Studio_Metal", (0.18, 0.185, 0.195), 0.32, aniso=0.2,
                                  bump_scale=900, bump_strength=0.06, bump_dist=0.0005,
                                  rough_var=0.04)
    MATS["Studio_Chrome"] = _metal("Studio_Chrome", (0.72, 0.73, 0.75), 0.12, aniso=0.0,
                                   bump_scale=900, bump_strength=0.02, bump_dist=0.0002,
                                   rough_var=0.01)
    MATS["Studio_Diffuser"] = _simple("Studio_Diffuser", (0.85, 0.85, 0.84), 0.55, spec=0.3)
    MATS["Studio_Reflector"] = _metal("Studio_Reflector", (0.82, 0.83, 0.84), 0.26, aniso=0.25,
                                      bump_scale=800, bump_strength=0.06, bump_dist=0.0004,
                                      rough_var=0.04)

    # Camera-ray-only glowing softbox front (keeps rig lighting controlled)
    m, nt, new = _new_mat("Softbox_Glow")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        lp = nt.nodes.new("ShaderNodeLightPath"); lp.location = (-620, 180)
        em = nt.nodes.new("ShaderNodeEmission"); em.location = (-360, 60)
        em.inputs["Color"].default_value = (1.0, 0.94, 0.86, 1.0)
        em.inputs["Strength"].default_value = 8.0
        diff = nt.nodes.new("ShaderNodeBsdfDiffuse"); diff.location = (-360, -120)
        diff.inputs["Color"].default_value = (0.35, 0.35, 0.35, 1.0)
        mixs = nt.nodes.new("ShaderNodeMixShader"); mixs.location = (-80, 40)
        nt.links.new(lp.outputs["Is Camera Ray"], mixs.inputs["Fac"])
        nt.links.new(diff.outputs["BSDF"], mixs.inputs[1])
        nt.links.new(em.outputs["Emission"], mixs.inputs[2])
        nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
    MATS["Softbox_Glow"] = m

    # Title / overlay emission (white)
    MATS["Title_White"] = _emission("Title_White", (1.0, 1.0, 1.0), 3.0)
    MATS["Title_Accent"] = _emission("Title_Accent", (0.95, 0.50, 0.22), 3.0)

    MATS["_built"] = True
    return MATS


def M(name):
    if not MATS:
        build_materials()
    return MATS[name]

"""Procedural PBR materials for ABISSO 300 (Cycles oriented)."""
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


def _principled(nt, loc=(-260, 0), name="Principled BSDF"):
    b = nt.nodes.new("ShaderNodeBsdfPrincipled")
    b.location = loc
    b.name = name
    return b


def _connect_output(nt, shader_socket, out_node=None):
    if out_node is None:
        out_node = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
    nt.links.new(shader_socket, out_node.inputs["Surface"])


_SOCK = {
    "base": "Base Color", "metallic": "Metallic", "rough": "Roughness",
    "ior": "IOR", "aniso": "Anisotropic", "aniso_rot": "Anisotropic Rotation",
    "spec": "Specular IOR Level", "coat": "Coat Weight", "coat_rough": "Coat Roughness",
    "coat_tint": "Coat Tint", "sheen": "Sheen Weight", "sheen_rough": "Sheen Roughness",
    "transmission": "Transmission Weight", "emission": "Emission Color",
    "emission_strength": "Emission Strength", "alpha": "Alpha", "tangent": "Tangent",
    "normal": "Normal", "weight": "Weight",
}


def _set(bsdf, **kwargs):
    for k, v in kwargs.items():
        sock = bsdf.inputs.get(_SOCK.get(k, k))
        if sock is not None:
            sock.default_value = v


def _noise_bump(nt, bsdf, scale=1500.0, strength=0.12, distance=0.00004,
                detail=2.5, rough=0.55, distortion=0.0, coord="Object",
                scale_vec=None, loc=(-660, -220)):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-1100, -220)
    vec_out = tc.outputs[coord]
    if scale_vec is not None:
        mp = nt.nodes.new("ShaderNodeMapping")
        mp.location = (-900, -220)
        mp.inputs["Scale"].default_value = scale_vec
        nt.links.new(vec_out, mp.inputs["Vector"])
        vec_out = mp.outputs["Vector"]
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.location = loc
    ns.inputs["Scale"].default_value = scale
    ns.inputs["Detail"].default_value = detail
    ns.inputs["Roughness"].default_value = rough
    ns.inputs["Distortion"].default_value = distortion
    nt.links.new(vec_out, ns.inputs["Vector"])
    bump = nt.nodes.new("ShaderNodeBump")
    bump.location = (loc[0] + 240, loc[1] - 40)
    bump.inputs["Strength"].default_value = strength
    bump.inputs["Distance"].default_value = distance
    nt.links.new(ns.outputs["Fac"], bump.inputs["Height"])
    nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return tc, ns, bump


def _rough_variation(nt, bsdf, base_rough, amount=0.04, scale=45.0, coord="Object"):
    tc = nt.nodes.new("ShaderNodeTexCoord")
    tc.location = (-900, 190)
    ns = nt.nodes.new("ShaderNodeTexNoise")
    ns.location = (-660, 190)
    ns.inputs["Scale"].default_value = scale
    ns.inputs["Detail"].default_value = 3.0
    ns.inputs["Roughness"].default_value = 0.6
    nt.links.new(tc.outputs[coord], ns.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.location = (-420, 190)
    mr.inputs["From Min"].default_value = 0.25
    mr.inputs["From Max"].default_value = 0.75
    mr.inputs["To Min"].default_value = max(0.01, base_rough - amount)
    mr.inputs["To Max"].default_value = base_rough + amount
    nt.links.new(ns.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], bsdf.inputs["Roughness"])
    return mr


def _metal(name, base, rough, aniso=0.3, bump_scale=2000.0, bump_strength=0.08,
           bump_dist=0.00003, rough_var=0.03, streak=False):
    m, nt, new = _new_mat(name)
    if not new:
        return m
    b = _principled(nt)
    _set(b, base=(*base, 1.0), metallic=1.0, rough=rough, aniso=aniso)
    _rough_variation(nt, b, rough, amount=rough_var, scale=55.0)
    if streak:
        # elongated streaks along local X (brushed steel look)
        _noise_bump(nt, b, scale=1.0, strength=bump_strength, distance=bump_dist,
                    detail=3.0, rough=0.6, scale_vec=(28.0, 1500.0, 1500.0))
    else:
        _noise_bump(nt, b, scale=bump_scale, strength=bump_strength, distance=bump_dist)
    _connect_output(nt, b.outputs["BSDF"])
    m.diffuse_color = (*base, 1.0)
    return m


def _simple(name, base, rough, metallic=0.0, spec=0.5, coat=0.0, coat_rough=0.03,
            emission=None, emission_strength=0.0):
    m, nt, new = _new_mat(name)
    if not new:
        return m
    b = _principled(nt)
    _set(b, base=(*base, 1.0), metallic=metallic, rough=rough, spec=spec, coat=coat,
         coat_rough=coat_rough)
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


def build_materials():
    if MATS.get("_built"):
        return MATS

    # ---------------- Watch metals ----------------
    MATS["Steel_Brushed"] = _metal("Steel_Brushed", (0.585, 0.598, 0.620), 0.295, aniso=0.42,
                                   bump_strength=0.11, bump_dist=0.000022, rough_var=0.035,
                                   streak=True)
    MATS["Steel_Satin"] = _metal("Steel_Satin", (0.520, 0.532, 0.552), 0.36, aniso=0.30,
                                 bump_scale=1600, bump_strength=0.12, bump_dist=0.00003,
                                 rough_var=0.035, streak=True)
    MATS["Steel_Clasp"] = _metal("Steel_Clasp", (0.660, 0.672, 0.692), 0.43, aniso=0.18,
                                 bump_scale=1600, bump_strength=0.08, bump_dist=0.00003,
                                 rough_var=0.04, streak=True)
    MATS["Steel_Polished"] = _metal("Steel_Polished", (0.740, 0.752, 0.772), 0.075, aniso=0.05,
                                    bump_scale=2600, bump_strength=0.015, bump_dist=0.00001,
                                    rough_var=0.015)
    MATS["Steel_Dark"] = _metal("Steel_Dark", (0.20, 0.205, 0.215), 0.27, aniso=0.25,
                                bump_scale=1800, bump_strength=0.07, bump_dist=0.000025,
                                rough_var=0.03)
    MATS["Brass"] = _metal("Brass", (0.84, 0.56, 0.20), 0.22, aniso=0.25,
                           bump_scale=1800, bump_strength=0.05, bump_dist=0.00002,
                           rough_var=0.03)
    MATS["Brass_Brushed"] = _metal("Brass_Brushed", (0.70, 0.46, 0.17), 0.32, aniso=0.35,
                                   bump_strength=0.08, bump_dist=0.00003, rough_var=0.035,
                                   streak=True)

    # ---------------- Ceramic & dials ----------------
    m, nt, new = _new_mat("Ceramic_Green")
    if new:
        b = _principled(nt)
        _set(b, base=(0.0028, 0.016, 0.009, 1.0), metallic=0.0, rough=0.115, spec=0.55,
             coat=0.85, coat_rough=0.018)
        _rough_variation(nt, b, 0.115, amount=0.02, scale=40.0)
        _noise_bump(nt, b, scale=1800, strength=0.035, distance=0.000015, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.0028, 0.016, 0.009, 1.0)
    MATS["Ceramic_Green"] = m

    # Sunburst forest-green metallic dial with radial anisotropy
    m, nt, new = _new_mat("Dial_Sunburst")
    if new:
        b = _principled(nt)
        _set(b, base=(0.006, 0.028, 0.014, 1.0), metallic=0.95, rough=0.30, aniso=0.85,
             aniso_rot=0.0)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1250, -80)
        vm = nt.nodes.new("ShaderNodeVectorMath"); vm.location = (-1040, -80)
        vm.operation = 'MULTIPLY'
        vm.inputs[1].default_value = (1.0, 1.0, 0.0)
        nt.links.new(tc.outputs["Object"], vm.inputs[0])
        nm = nt.nodes.new("ShaderNodeVectorMath"); nm.location = (-860, -80)
        nm.operation = 'NORMALIZE'
        nt.links.new(vm.outputs[0], nm.inputs[0])
        nt.links.new(nm.outputs[0], b.inputs["Tangent"])
        # roughness modulation (sunburst rays feel)
        n1 = nt.nodes.new("ShaderNodeTexNoise"); n1.location = (-900, 170)
        n1.inputs["Scale"].default_value = 19.0
        n1.inputs["Detail"].default_value = 3.0
        n1.inputs["Roughness"].default_value = 0.55
        nt.links.new(tc.outputs["Object"], n1.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-640, 170)
        mr.inputs["From Min"].default_value = 0.25
        mr.inputs["From Max"].default_value = 0.75
        mr.inputs["To Min"].default_value = 0.235
        mr.inputs["To Max"].default_value = 0.345
        nt.links.new(n1.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
        # subtle base colour depth modulation
        n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.location = (-900, -380)
        n2.inputs["Scale"].default_value = 4.0
        n2.inputs["Detail"].default_value = 2.0
        nt.links.new(tc.outputs["Object"], n2.inputs["Vector"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-640, -380)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.25; cr.elements[0].color = (0.0035, 0.020, 0.010, 1.0)
        cr.elements[1].position = 0.75; cr.elements[1].color = (0.0090, 0.042, 0.021, 1.0)
        nt.links.new(n2.outputs["Fac"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
        # very fine polish texture
        _noise_bump(nt, b, scale=3000, strength=0.04, distance=0.000012, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.006, 0.028, 0.014, 1.0)
    MATS["Dial_Sunburst"] = m

    # Subdial snail finish
    m, nt, new = _new_mat("Dial_Subdial")
    if new:
        b = _principled(nt)
        _set(b, base=(0.004, 0.019, 0.011, 1.0), metallic=0.85, rough=0.32, aniso=0.25)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-920, -220)
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.location = (-680, -220)
        wv.wave_type = 'RINGS'
        wv.rings_direction = 'Z'
        wv.inputs["Scale"].default_value = 260.0
        wv.inputs["Distortion"].default_value = 0.0
        nt.links.new(tc.outputs["Object"], wv.inputs["Vector"])
        bump = nt.nodes.new("ShaderNodeBump"); bump.location = (-400, -240)
        bump.inputs["Strength"].default_value = 0.35
        bump.inputs["Distance"].default_value = 0.00012
        nt.links.new(wv.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], b.inputs["Normal"])
        _rough_variation(nt, b, 0.32, amount=0.04, scale=70.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.004, 0.019, 0.011, 1.0)
    MATS["Dial_Subdial"] = m

    # Rehaut / chapter ring dark steel-green
    MATS["Rehaut"] = _simple("Rehaut", (0.007, 0.020, 0.015), 0.30, metallic=0.8, spec=0.5)

    # ---------------- Lume & inks ----------------
    m, nt, new = _new_mat("Lume_Cream")
    if new:
        b = _principled(nt)
        _set(b, base=(0.82, 0.80, 0.62, 1.0), metallic=0.0, rough=0.56, spec=0.38,
             emission=(0.48, 0.95, 0.68, 1.0), emission_strength=0.25)
        _noise_bump(nt, b, scale=1400, strength=0.10, distance=0.00003, detail=2.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.82, 0.80, 0.62, 1.0)
    MATS["Lume_Cream"] = m

    MATS["Ink_Cream"] = _simple("Ink_Cream", (0.84, 0.82, 0.70), 0.48, spec=0.4)
    MATS["Ink_Copper"] = _simple("Ink_Copper", (0.82, 0.26, 0.065), 0.42, spec=0.5,
                                 emission=(0.82, 0.26, 0.065), emission_strength=0.08)
    MATS["Ink_Black"] = _simple("Ink_Black", (0.006, 0.006, 0.008), 0.52, spec=0.35)
    MATS["Date_Card"] = _simple("Date_Card", (0.80, 0.785, 0.70), 0.45, spec=0.4)
    MATS["Seam"] = _simple("Seam", (0.003, 0.003, 0.004), 0.72, spec=0.3)
    MATS["Rubber_Black"] = _simple("Rubber_Black", (0.012, 0.012, 0.014), 0.68, spec=0.36)

    # ---------------- Sapphire crystal (fake glass, clear) ----------------
    m, nt, new = _new_mat("Crystal_Sapphire")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        lw = nt.nodes.new("ShaderNodeLayerWeight"); lw.location = (-880, 120)
        lw.inputs["Blend"].default_value = 0.32
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-640, 180)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.0; cr.elements[0].color = (0.018, 0.040, 0.095, 1.0)
        cr.elements[1].position = 0.45; cr.elements[1].color = (0.010, 0.050, 0.070, 1.0)
        e2 = cr.elements.new(0.75); e2.color = (0.020, 0.075, 0.050, 1.0)
        e3 = cr.elements.new(1.0); e3.color = (0.060, 0.022, 0.085, 1.0)
        nt.links.new(lw.outputs["Facing"], ramp.inputs["Fac"])
        glossy = nt.nodes.new("ShaderNodeBsdfAnisotropic"); glossy.location = (-340, 160)
        glossy.inputs["Roughness"].default_value = 0.008
        glossy.inputs["Anisotropy"].default_value = 0.0
        nt.links.new(ramp.outputs["Color"], glossy.inputs["Color"])
        transp = nt.nodes.new("ShaderNodeBsdfTransparent"); transp.location = (-340, -60)
        transp.inputs["Color"].default_value = (0.975, 0.985, 1.0, 1.0)
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-620, -180)
        mr.inputs["From Min"].default_value = 0.0
        mr.inputs["From Max"].default_value = 1.0
        mr.inputs["To Min"].default_value = 0.0045
        mr.inputs["To Max"].default_value = 0.070
        nt.links.new(lw.outputs["Facing"], mr.inputs["Value"])
        mixs = nt.nodes.new("ShaderNodeMixShader"); mixs.location = (-40, 40)
        nt.links.new(mr.outputs["Result"], mixs.inputs["Fac"])
        nt.links.new(transp.outputs["BSDF"], mixs.inputs[1])
        nt.links.new(glossy.outputs["BSDF"], mixs.inputs[2])
        nt.links.new(mixs.outputs["Shader"], out.inputs["Surface"])
        m.diffuse_color = (0.08, 0.16, 0.28, 1.0)
    MATS["Crystal_Sapphire"] = m

    MATS["Crystal_Cover"] = _simple("Crystal_Cover", (0.01, 0.012, 0.015), 0.4, spec=0.5)

    # ---------------- Studio set ----------------
    # warm greige cyclorama
    m, nt, new = _new_mat("Studio_Cyc")
    if new:
        b = _principled(nt)
        _set(b, base=(0.200, 0.184, 0.162, 1.0), rough=0.88, spec=0.30)
        _rough_variation(nt, b, 0.88, amount=0.05, scale=3.0)
        _noise_bump(nt, b, scale=45.0, strength=0.10, distance=0.0015, detail=3.0, rough=0.6)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.20, 0.184, 0.162, 1.0)
    MATS["Studio_Cyc"] = m

    # deep forest green arch panel
    m, nt, new = _new_mat("Studio_GreenArch")
    if new:
        b = _principled(nt)
        _set(b, base=(0.004, 0.021, 0.013, 1.0), rough=0.50, spec=0.42)
        _rough_variation(nt, b, 0.50, amount=0.05, scale=7.0)
        _noise_bump(nt, b, scale=95.0, strength=0.12, distance=0.0008, detail=3.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.004, 0.021, 0.013, 1.0)
    MATS["Studio_GreenArch"] = m

    # Green marble plinth with pale veins
    m, nt, new = _new_mat("Marble_Green")
    if new:
        out = next(n for n in nt.nodes if n.bl_idname == "ShaderNodeOutputMaterial")
        b = _principled(nt)
        _set(b, metallic=0.0, rough=0.30, spec=0.5)
        tc = nt.nodes.new("ShaderNodeTexCoord"); tc.location = (-1300, 0)
        mp = nt.nodes.new("ShaderNodeMapping"); mp.location = (-1100, 80)
        mp.inputs["Scale"].default_value = (2.6, 2.6, 2.6)
        mp.inputs["Rotation"].default_value = (0.55, 0.25, 0.75)
        nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
        wv = nt.nodes.new("ShaderNodeTexWave"); wv.location = (-880, 130)
        wv.wave_type = 'BANDS'; wv.bands_direction = 'X'; wv.wave_profile = 'SIN'
        wv.inputs["Scale"].default_value = 1.6
        wv.inputs["Distortion"].default_value = 13.0
        wv.inputs["Detail"].default_value = 2.5
        wv.inputs["Detail Scale"].default_value = 1.6
        wv.inputs["Detail Roughness"].default_value = 0.55
        nt.links.new(mp.outputs["Vector"], wv.inputs["Vector"])
        n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.location = (-880, -180)
        n2.inputs["Scale"].default_value = 4.5
        n2.inputs["Detail"].default_value = 5.0
        n2.inputs["Roughness"].default_value = 0.62
        n2.inputs["Distortion"].default_value = 0.9
        nt.links.new(mp.outputs["Vector"], n2.inputs["Vector"])
        mix = nt.nodes.new("ShaderNodeMixRGB"); mix.location = (-640, 0)
        mix.blend_type = 'ADD'; mix.inputs["Fac"].default_value = 0.38
        nt.links.new(wv.outputs["Fac"], mix.inputs["Color1"])
        nt.links.new(n2.outputs["Fac"], mix.inputs["Color2"])
        ramp = nt.nodes.new("ShaderNodeValToRGB"); ramp.location = (-430, 60)
        cr = ramp.color_ramp
        cr.elements[0].position = 0.30; cr.elements[0].color = (0.0022, 0.011, 0.0065, 1.0)
        cr.elements[1].position = 1.0; cr.elements[1].color = (0.022, 0.055, 0.036, 1.0)
        e = cr.elements.new(0.56); e.color = (0.0035, 0.017, 0.010, 1.0)
        e2 = cr.elements.new(0.67); e2.color = (0.006, 0.027, 0.016, 1.0)
        e3 = cr.elements.new(0.74); e3.color = (0.008, 0.034, 0.021, 1.0)
        # thin pale veins
        v1 = cr.elements.new(0.772); v1.color = (0.06, 0.085, 0.07, 1.0)
        v2 = cr.elements.new(0.790); v2.color = (0.125, 0.145, 0.12, 1.0)
        v3 = cr.elements.new(0.808); v3.color = (0.065, 0.09, 0.075, 1.0)
        v4 = cr.elements.new(0.835); v4.color = (0.010, 0.040, 0.026, 1.0)
        nt.links.new(mix.outputs["Color"], ramp.inputs["Fac"])
        nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
        # roughness variation & micro bump
        mr = nt.nodes.new("ShaderNodeMapRange"); mr.location = (-420, 320)
        mr.inputs["From Min"].default_value = 0.3; mr.inputs["From Max"].default_value = 0.75
        mr.inputs["To Min"].default_value = 0.20; mr.inputs["To Max"].default_value = 0.34
        nt.links.new(n2.outputs["Fac"], mr.inputs["Value"])
        nt.links.new(mr.outputs["Result"], b.inputs["Roughness"])
        _noise_bump(nt, b, scale=180.0, strength=0.08, distance=0.0004, detail=3.0)
        _connect_output(nt, b.outputs["BSDF"])
        m.diffuse_color = (0.01, 0.05, 0.03, 1.0)
    MATS["Marble_Green"] = m

    # sand travertine pillar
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

    # dark honed stone for the left counterweight block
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

    MATS["Studio_Floor"] = _simple("Studio_Floor", (0.35, 0.33, 0.30), 0.78, spec=0.32)
    MATS["Studio_Black"] = _simple("Studio_Black", (0.014, 0.014, 0.016), 0.62, spec=0.38)
    MATS["Studio_BlackCloth"] = _simple("Studio_BlackCloth", (0.010, 0.010, 0.012), 0.82, spec=0.25)
    MATS["Studio_Metal"] = _metal("Studio_Metal", (0.18, 0.185, 0.195), 0.32, aniso=0.2,
                                  bump_scale=900, bump_strength=0.06, bump_dist=0.0005,
                                  rough_var=0.04)
    MATS["Studio_Reflector"] = _metal("Studio_Reflector", (0.82, 0.83, 0.84), 0.26, aniso=0.25,
                                      bump_scale=800, bump_strength=0.06, bump_dist=0.0004,
                                      rough_var=0.04)

    # Camera-ray-only glowing softbox front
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

    MATS["Title_White"] = _emission("Title_White", (1.0, 1.0, 1.0), 3.0)
    MATS["Title_Accent"] = _emission("Title_Accent", (0.95, 0.50, 0.22), 3.0)
    MATS["_built"] = True
    return MATS


def M(name):
    if not MATS:
        build_materials()
    return MATS[name]

"""
Carta e Sale — environment maps (Cycles, headless).

    blender -b --factory-startup --python blender/render_env.py   (npm run env)

Renders a 1024x512 equirectangular sky for every chapter palette of
src/data/story.ts into public/art/env-<capitolo>.webp. The runtime
(src/world/environment.ts) feeds it to PMREMGenerator so glass, metal,
water and wet stone reflect the chapter sky. Deterministic; world shader
only (no geometry), so each frame takes seconds.
"""
import math
import os
import sys

import bpy
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402  (color helpers)

ROOT = os.path.abspath(os.path.join(HERE, ".."))
OUT = os.path.join(ROOT, "public", "art")
os.makedirs(OUT, exist_ok=True)

# Stesse palette dei capitoli (story.ts) + direzione del sole.
PALETTES = {
    "bassaMarea": dict(sky=0xF2D7B6, fog=0xE6C9A8, sun=0xFFE2B8, halo=0xFFB877,
                       elevation=12, azimuth=62, power=2.0, clouds=0.22),
    "paese": dict(sky=0xA9D2D6, fog=0xBFD9D6, sun=0xFFF0CE, halo=0xFFE7B0,
                  elevation=44, azimuth=140, power=2.8, clouds=0.30),
    "temporale": dict(sky=0x4F5F6F, fog=0x53606D, sun=0xA8BFD2, halo=0x8FA5B4,
                      elevation=28, azimuth=120, power=1.1, clouds=0.48),
    "tavola": dict(sky=0xF0C48F, fog=0xE4B98D, sun=0xFFD49A, halo=0xFFB56B,
                   elevation=16, azimuth=-40, power=2.2, clouds=0.24),
    "ultimaGuardia": dict(sky=0x142634, fog=0x1D3342, sun=0xF7C765, halo=0xF2B45E,
                          elevation=7, azimuth=18, power=0.9, clouds=0.12)
}


def sun_vector(pal):
    el = math.radians(pal["elevation"])
    az = math.radians(pal["azimuth"])
    return Vector((math.cos(el) * math.sin(az), math.cos(el) * math.cos(az), math.sin(el)))


def make_world(pal):
    w = bpy.data.worlds.new("env")
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs["Strength"].default_value = 1.0
    coord = nt.nodes.new("ShaderNodeTexCoord")
    sep = nt.nodes.new("ShaderNodeSeparateXYZ")

    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = K.lin(pal["fog"])
    ramp.color_ramp.elements[1].position = 0.55
    ramp.color_ramp.elements[1].color = K.lin(pal["sky"])

    # direzione del sole (dot con la direzione di vista)
    sun = nt.nodes.new("ShaderNodeVectorMath")
    sun.operation = 'DOT_PRODUCT'
    sun.inputs[1].default_value = sun_vector(pal)
    dot_ramp = nt.nodes.new("ShaderNodeMapRange")
    dot_ramp.inputs[1].default_value = 0.86
    dot_ramp.inputs[2].default_value = 1.0
    power = nt.nodes.new("ShaderNodeMath")
    power.operation = 'POWER'
    power.inputs[1].default_value = 3.0
    sun_col = nt.nodes.new("ShaderNodeMixRGB")
    sun_col.blend_type = 'MULTIPLY'
    sun_col.inputs["Color1"].default_value = K.lin(pal["sun"])
    sun_col.inputs["Fac"].default_value = 1.0

    # bagliore caldo dell'orizzonte (in particolare di notte)
    sep_z = nt.nodes.new("ShaderNodeMath")
    sep_z.operation = 'ABSOLUTE'
    horizon = nt.nodes.new("ShaderNodeMapRange")
    horizon.inputs[1].default_value = 0.35
    horizon.inputs[2].default_value = 0.0
    horizon.inputs[4].default_value = 1.0
    horizon.inputs[5].default_value = 0.0
    halo = nt.nodes.new("ShaderNodeMixRGB")
    halo.blend_type = 'ADD'
    halo.inputs["Color2"].default_value = K.lin(pal["halo"])
    halo_strength = nt.nodes.new("ShaderNodeMath")
    halo_strength.operation = 'MULTIPLY'
    halo_strength.inputs[1].default_value = 0.18 if pal["elevation"] > 20 else 0.4

    # nuvole soft: noise scalato sulla direzione
    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 2.6
    noise.inputs["Detail"].default_value = 5.0
    noise.inputs["Roughness"].default_value = 0.55
    cloud_ramp = nt.nodes.new("ShaderNodeValToRGB")
    cloud_ramp.color_ramp.elements[0].position = 0.52
    cloud_ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    cloud_ramp.color_ramp.elements[1].position = 0.75
    cloud_ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    cloud_mix = nt.nodes.new("ShaderNodeMixRGB")
    cloud_mix.blend_type = 'SCREEN'
    cloud_mix.inputs["Fac"].default_value = pal["clouds"]
    cloud_col = nt.nodes.new("ShaderNodeMixRGB")
    cloud_col.blend_type = 'MIX'
    cloud_col.inputs["Color1"].default_value = K.lin(pal["fog"])
    cloud_col.inputs["Color2"].default_value = K.lin(pal["sky"])

    L = nt.links.new
    L(coord.outputs["Generated"], sep.inputs["Vector"])
    L(coord.outputs["Generated"], sun.inputs[0])
    L(coord.outputs["Generated"], noise.inputs["Vector"])
    L(sep.outputs["Z"], horizon.inputs[0])
    L(horizon.outputs[0], halo_strength.inputs[0])
    L(halo_strength.outputs[0], halo.inputs["Fac"])
    L(sep.outputs["Z"], dot_ramp.inputs[0])
    # MapRange Z (-1..1) -> 0..1 per il gradiente
    zmap = nt.nodes.new("ShaderNodeMapRange")
    zmap.inputs[1].default_value = -1.0
    zmap.inputs[2].default_value = 1.0
    L(sep.outputs["Z"], zmap.inputs[0])
    L(zmap.outputs[0], ramp.inputs[0])
    L(noise.outputs["Fac"], cloud_ramp.inputs[0])
    L(cloud_ramp.outputs["Color"], cloud_mix.inputs["Fac"])
    L(cloud_col.outputs["Color"], cloud_mix.inputs["Color1"])
    L(ramp.outputs["Color"], cloud_mix.inputs["Color2"])
    L(dot_ramp.outputs[0], power.inputs[0])
    L(power.outputs[0], sun_col.inputs["Color2"])
    L(cloud_mix.outputs["Color"], halo.inputs["Color1"])
    L(halo.outputs["Color"], sun_col.inputs["Color1"])
    L(sun_col.outputs["Color"], bg.inputs["Color"])
    L(bg.outputs["Background"], out.inputs["Surface"])
    return w


def setup_render():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 32
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 1024
    sc.render.resolution_y = 512
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = 'WEBP'
    sc.render.image_settings.quality = 85
    sc.view_settings.view_transform = 'AgX'
    cam_data = bpy.data.cameras.new("env_cam")
    cam_data.type = 'PANO'
    cam_data.panorama_type = 'EQUIRECTANGULAR'
    cam = bpy.data.objects.new("env_cam", cam_data)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = (0, 0, 1.5)
    return sc


def main():
    sc = setup_render()
    for name, pal in PALETTES.items():
        sc.world = make_world(pal)
        path = os.path.join(OUT, f"env-{name}.webp")
        sc.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[carta-env] wrote {path} ({os.path.getsize(path)} bytes)", flush=True)


main()

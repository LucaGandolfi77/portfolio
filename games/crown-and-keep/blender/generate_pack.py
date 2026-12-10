#!/usr/bin/env python3
"""
Crown & Keep — procedural Blender asset pack generator.

Builds and exports a stylized low-poly medieval RTS starter kit:
  • 5 units with a minimal 7-bone rig and Idle/Walk/Work/Attack/Death clips
  • 8 buildings × Foundation / Scaffold / Complete / Rubble stages
  • Pine, oak, berry bush, gold mine, stone quarry
  • Age-up banner prop
  • Shared 1024² colour atlas + packed ORM atlas, UV unwrapped
  • glTF 2.0 .glb exports, Draco-compressed, WebP textures
  • public/models/manifest.json for the runtime AssetManager

Tested with Blender 5.3. Run:

  blender --background --python blender/generate_pack.py -- \
      --out public/models

Optional:
  --no-draco      export uncompressed glTF geometry
  --preview       save a .blend with the complete assets laid out
  --only village  export a comma-separated subset (debug)
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from dataclasses import dataclass

import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix, Vector

# ───────────────────────────────────────── CLI ─────────────────────────────────────────

def parse_args() -> argparse.Namespace:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser(description="Generate the Crown & Keep starter asset pack")
    parser.add_argument("--out", default="public/models", help="Output folder for .glb and manifest")
    parser.add_argument("--no-draco", action="store_true", help="Disable Draco geometry compression")
    parser.add_argument("--preview", action="store_true", help="Save a preview .blend")
    parser.add_argument("--only", default="", help="Comma-separated asset key filter")
    return parser.parse_args(argv)


ARGS = parse_args()
OUT_DIR = os.path.abspath(ARGS.out)
os.makedirs(OUT_DIR, exist_ok=True)
START = time.time()

# ───────────────────────────────────────── Materials ─────────────────────────────────────────

@dataclass(frozen=True)
class MatSpec:
    name: str
    hex: int
    roughness: float = 0.82
    metallic: float = 0.0
    team: bool = False


PALETTE: list[MatSpec] = [
    MatSpec("M_Wood", 0x764b2b, 0.82),
    MatSpec("M_WoodLight", 0xa97844, 0.8),
    MatSpec("M_WoodDark", 0x4a2e1c, 0.88),
    MatSpec("M_Timber", 0x5c3c23, 0.85),
    MatSpec("M_Stone", 0x94958a, 0.92),
    MatSpec("M_StoneLight", 0xb7b8ab, 0.9),
    MatSpec("M_StoneDark", 0x63655d, 0.95),
    MatSpec("M_Plaster", 0xe3d3ae, 0.88),
    MatSpec("M_PlasterDark", 0xc6b690, 0.9),
    MatSpec("M_Thatch", 0xc7a05b, 0.94),
    MatSpec("M_ThatchDark", 0x94703d, 0.94),
    MatSpec("M_Metal", 0xb7bfc3, 0.36, 0.78),
    MatSpec("M_MetalDark", 0x7a858b, 0.46, 0.62),
    MatSpec("M_Skin", 0xd6a278, 0.72),
    MatSpec("M_SkinDark", 0xb37f56, 0.74),
    MatSpec("M_Hair", 0x4a3120, 0.86),
    MatSpec("M_Leather", 0x6b472d, 0.8),
    MatSpec("M_LeatherDark", 0x47301f, 0.84),
    MatSpec("M_Green", 0x567c45, 0.9),
    MatSpec("M_GreenLight", 0x77985a, 0.9),
    MatSpec("M_GreenDark", 0x345132, 0.92),
    MatSpec("M_Crop", 0xd4b35c, 0.9),
    MatSpec("M_Gold", 0xeac454, 0.32, 0.55),
    MatSpec("M_GoldDark", 0xb38a2b, 0.4, 0.45),
    MatSpec("M_Red", 0x9b3b2e, 0.82),
    MatSpec("M_White", 0xf1e9d7, 0.9),
    MatSpec("M_Dirt", 0x7b6446, 0.97),
    MatSpec("M_DirtDark", 0x594834, 0.98),
    MatSpec("M_Charcoal", 0x312c28, 0.96),
    MatSpec("M_Team", 0xe7edf2, 0.72, 0.0, True),
]
MAT_ORDER = [m.name for m in PALETTE]
MAT_INDEX = {name: i for i, name in enumerate(MAT_ORDER)}
MAT_SPEC = {m.name: m for m in PALETTE}

ATLAS_SIZE = 512
ATLAS_COLS = 8
ATLAS_ROWS = 8
SWATCH = ATLAS_SIZE // ATLAS_COLS
TEAM_SWATCH = (7, 7)  # bottom-right corner is reserved for team white
SWATCHES: dict[str, tuple[int, int]] = {}
for index, spec in enumerate(PALETTE[:-1]):
    SWATCHES[spec.name] = (index % ATLAS_COLS, (index // ATLAS_COLS) % ATLAS_ROWS)
SWATCHES["M_Team"] = TEAM_SWATCH


def srgb_to_linear(component: float) -> float:
    c = component / 255.0
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hex_linear(value: int) -> tuple[float, float, float]:
    return (
        srgb_to_linear((value >> 16) & 255),
        srgb_to_linear((value >> 8) & 255),
        srgb_to_linear(value & 255),
    )


def build_atlas() -> tuple[bpy.types.Image, bpy.types.Image]:
    """Generate a painterly shared colour atlas and its packed ORM companion."""
    base = np.zeros((ATLAS_SIZE, ATLAS_SIZE, 4), dtype=np.float32)
    base[:, :, 3] = 1.0
    orm = np.zeros((ATLAS_SIZE, ATLAS_SIZE, 4), dtype=np.float32)
    orm[:, :, 3] = 1.0
    rng = np.random.default_rng(0xC0FFEE)
    for name, (col, row) in SWATCHES.items():
        spec = MAT_SPEC[name]
        x0 = col * SWATCH
        y0 = row * SWATCH
        color = np.array(hex_linear(spec.hex), dtype=np.float32)
        # Painterly noise plus a subtle vertical wash.
        noise = rng.normal(0.0, 0.016, (SWATCH, SWATCH, 1)).astype(np.float32)
        gradient = np.linspace(0.93, 1.06, SWATCH, dtype=np.float32)[None, :, None]
        swatch = np.clip(color[None, None, :] * gradient + noise, 0.0, 1.0)
        base[y0 : y0 + SWATCH, x0 : x0 + SWATCH, :3] = swatch
        orm[y0 : y0 + SWATCH, x0 : x0 + SWATCH, 0] = 1.0
        orm[y0 : y0 + SWATCH, x0 : x0 + SWATCH, 1] = spec.roughness
        orm[y0 : y0 + SWATCH, x0 : x0 + SWATCH, 2] = spec.metallic

    base_img = bpy.data.images.new("CK_BaseColorAtlas", width=ATLAS_SIZE, height=ATLAS_SIZE, alpha=True)
    base_img.colorspace_settings.name = "sRGB"
    base_img.pixels.foreach_set(base.ravel())
    base_img.filepath_raw = os.path.join(OUT_DIR, "atlas_basecolor.png")
    base_img.file_format = "PNG"
    base_img.save()
    base_img.pack()
    base_img.use_fake_user = True

    orm_img = bpy.data.images.new("CK_ORMAtlas", width=ATLAS_SIZE, height=ATLAS_SIZE, alpha=False)
    orm_img.colorspace_settings.name = "Non-Color"
    orm_img.pixels.foreach_set(orm.ravel())
    orm_img.filepath_raw = os.path.join(OUT_DIR, "atlas_orm.png")
    orm_img.file_format = "PNG"
    orm_img.save()
    orm_img.pack()
    orm_img.use_fake_user = True
    print(f"[atlas] {ATLAS_SIZE}² colour + ORM -> {OUT_DIR}")
    return base_img, orm_img


def create_materials(base_img: bpy.types.Image, orm_img: bpy.types.Image) -> dict[str, bpy.types.Material]:
    materials: dict[str, bpy.types.Material] = {}
    gltf_group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    try:
        gltf_group.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        group_in = gltf_group.nodes.new("NodeGroupInput")
        group_out = gltf_group.nodes.new("NodeGroupOutput")
        gltf_group.links.new(group_in.outputs[0], group_out.inputs[0])
    except Exception:
        pass

    for spec in PALETTE:
        mat = bpy.data.materials.new(spec.name)
        mat.use_nodes = True
        mat.diffuse_color = (*hex_linear(spec.hex), 1.0)
        nodes = mat.node_tree.nodes
        links = mat.node_tree.links
        principled = nodes.get("Principled BSDF")
        principled.inputs["Base Color"].default_value = (*hex_linear(spec.hex), 1.0)
        principled.inputs["Roughness"].default_value = spec.roughness
        principled.inputs["Metallic"].default_value = spec.metallic
        if not spec.team:
            tex = nodes.new("ShaderNodeTexImage")
            tex.name = "BaseColorAtlas"
            tex.image = base_img
            tex.interpolation = "Linear"
            tex.location = (-640, 300)
            links.new(tex.outputs["Color"], principled.inputs["Base Color"])

            orm_tex = nodes.new("ShaderNodeTexImage")
            orm_tex.name = "ORMAtlas"
            orm_tex.image = orm_img
            orm_tex.interpolation = "Linear"
            orm_tex.location = (-640, -20)
            separate = nodes.new("ShaderNodeSeparateColor")
            separate.location = (-360, -20)
            links.new(orm_tex.outputs["Color"], separate.inputs[0])
            links.new(separate.outputs["Green"], principled.inputs["Roughness"])
            links.new(separate.outputs["Blue"], principled.inputs["Metallic"])
            try:
                occ = nodes.new("ShaderNodeGroup")
                occ.node_tree = gltf_group
                occ.location = (-360, -260)
                links.new(separate.outputs["Red"], occ.inputs[0])
            except Exception:
                pass
        else:
            principled.inputs["Base Color"].default_value = (1.0, 1.0, 1.0, 1.0)
        materials[spec.name] = mat
    return materials


# ───────────────────────────────────────── Mesh builder ─────────────────────────────────────────

class MeshBuilder:
    """Accumulates low-poly primitives into one UV-unwrapped mesh."""

    def __init__(self, name: str):
        self.name = name
        self.bm = bmesh.new()
        self.triangles = 0

    def _new_faces(self, verts) -> set[bmesh.types.BMFace]:
        faces: set[bmesh.types.BMFace] = set()
        for vert in verts:
            for face in vert.link_faces:
                faces.add(face)
        return faces

    def _assign(self, verts, material: str):
        index = MAT_INDEX[material]
        for face in self._new_faces(verts):
            face.material_index = index
        self.triangles += len(self._new_faces(verts))

    def box(
        self,
        loc: tuple[float, float, float],
        size: tuple[float, float, float],
        material: str,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    ):
        matrix = Matrix.LocRotScale(Vector(loc), Euler(rot, "XYZ"), Vector(size))
        result = bmesh.ops.create_cube(self.bm, size=1.0, matrix=matrix, calc_uvs=False)
        self._assign(result["verts"], material)

    def cylinder(
        self,
        loc: tuple[float, float, float],
        radius: float,
        height: float,
        material: str,
        segments: int = 7,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
        radius_top: float | None = None,
        scale: tuple[float, float, float] = (1.0, 1.0, 1.0),
    ):
        top = radius if radius_top is None else radius_top
        matrix = Matrix.LocRotScale(Vector(loc), Euler(rot, "XYZ"), Vector(scale))
        result = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segments,
            radius1=radius,
            radius2=top,
            depth=height,
            matrix=matrix,
            calc_uvs=False,
        )
        self._assign(result["verts"], material)

    def cone(
        self,
        loc: tuple[float, float, float],
        radius: float,
        height: float,
        material: str,
        segments: int = 7,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    ):
        self.cylinder(loc, radius, height, material, segments, rot, radius_top=0.0)

    def blob(
        self,
        loc: tuple[float, float, float],
        scale: tuple[float, float, float],
        material: str,
        subdivisions: int = 1,
        rot: tuple[float, float, float] = (0.0, 0.0, 0.0),
    ):
        matrix = Matrix.LocRotScale(Vector(loc), Euler(rot, "XYZ"), Vector(scale))
        result = bmesh.ops.create_icosphere(
            self.bm, subdivisions=subdivisions, radius=1.0, matrix=matrix, calc_uvs=False
        )
        self._assign(result["verts"], material)

    def roof(self, width: float, depth: float, height: float, loc=(0, 0, 0), material="M_Team"):
        """Four-sided hip roof with outward-facing normals."""
        x, y, z = loc
        hw, hd = width / 2, depth / 2
        verts = [
            self.bm.verts.new((x - hw, y - hd, z)),
            self.bm.verts.new((x + hw, y - hd, z)),
            self.bm.verts.new((x + hw, y + hd, z)),
            self.bm.verts.new((x - hw, y + hd, z)),
            self.bm.verts.new((x, y, z + height)),
        ]
        faces = [
            self.bm.faces.new((verts[0], verts[1], verts[4])),
            self.bm.faces.new((verts[1], verts[2], verts[4])),
            self.bm.faces.new((verts[2], verts[3], verts[4])),
            self.bm.faces.new((verts[3], verts[0], verts[4])),
        ]
        for face in faces:
            face.material_index = MAT_INDEX[material]
        self.triangles += 4

    def gable(self, width: float, depth: float, height: float, loc=(0, 0, 0), material="M_Team", ridge_axis="X"):
        """Gable roof; ridge along local X or Y."""
        x, y, z = loc
        hw, hd = width / 2, depth / 2
        if ridge_axis == "X":
            v = [
                self.bm.verts.new((x - hw, y - hd, z)),
                self.bm.verts.new((x + hw, y - hd, z)),
                self.bm.verts.new((x - hw, y + hd, z)),
                self.bm.verts.new((x + hw, y + hd, z)),
                self.bm.verts.new((x - hw, y, z + height)),
                self.bm.verts.new((x + hw, y, z + height)),
            ]
            faces = [
                (v[0], v[1], v[5]),
                (v[0], v[5], v[4]),
                (v[2], v[4], v[5]),
                (v[2], v[5], v[3]),
                (v[0], v[4], v[2]),
                (v[1], v[3], v[5]),
                (v[0], v[2], v[3], v[1]),
            ]
        else:
            v = [
                self.bm.verts.new((x - hw, y - hd, z)),
                self.bm.verts.new((x + hw, y - hd, z)),
                self.bm.verts.new((x - hw, y + hd, z)),
                self.bm.verts.new((x + hw, y + hd, z)),
                self.bm.verts.new((x, y - hd, z + height)),
                self.bm.verts.new((x, y + hd, z + height)),
            ]
            faces = [
                (v[0], v[4], v[5]),
                (v[0], v[5], v[2]),
                (v[1], v[3], v[5]),
                (v[1], v[5], v[4]),
                (v[0], v[1], v[4]),
                (v[3], v[2], v[5]),
                (v[0], v[3], v[1]),
                (v[0], v[2], v[3]),
            ]
        for face_verts in faces:
            face = self.bm.faces.new(face_verts)
            face.material_index = MAT_INDEX[material]
        self.triangles += len(faces)

    def banner(self, x: float, y: float, z: float, height=2.4, side=1.0, material="M_Team"):
        self.cylinder((x, y, z + height / 2), 0.045, height, "M_WoodDark", 5)
        self.box((x + 0.42 * side, y, z + height * 0.82), (0.8, 0.035, 0.58), material)
        self.box((x + 0.42 * side, y, z + height * 0.82), (0.5, 0.02, 0.3), "M_Gold")
        self.cone((x, y, z + height + 0.12), 0.08, 0.22, "M_Gold", 5)

    def finish(self) -> bpy.types.Object:
        # Triangulate to guarantee clean glTF primitives and valid ngons.
        bmesh.ops.triangulate(self.bm, faces=list(self.bm.faces), quad_method="SHORT_EDGE", ngon_method="BEAUTY")
        mesh = bpy.data.meshes.new(f"{self.name}_Mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()
        changed = mesh.validate(verbose=False)
        if changed:
            print(f"[mesh] fixed invalid geometry in {self.name}")
        for poly in mesh.polygons:
            poly.use_smooth = False
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for name in MAT_ORDER:
            mesh.materials.append(bpy.data.materials[name])
        unwrap_box(obj)
        obj["asset_key"] = self.name
        obj["forward"] = "-Z after glTF conversion"
        return obj


def unwrap_box(obj: bpy.types.Object) -> None:
    """Box-project each face into its material's atlas swatch."""
    mesh = obj.data
    uv_layer = mesh.uv_layers.new(name="UVMap")
    bounds_min = Vector((1e9, 1e9, 1e9))
    bounds_max = Vector((-1e9, -1e9, -1e9))
    for vert in mesh.vertices:
        for axis in range(3):
            bounds_min[axis] = min(bounds_min[axis], vert.co[axis])
            bounds_max[axis] = max(bounds_max[axis], vert.co[axis])
    size = Vector(
        (
            max(0.001, bounds_max.x - bounds_min.x),
            max(0.001, bounds_max.y - bounds_min.y),
            max(0.001, bounds_max.z - bounds_min.z),
        )
    )
    margin = 0.025
    for poly in mesh.polygons:
        material = mesh.materials[poly.material_index]
        name = material.name if material else "M_Plaster"
        col, row = SWATCHES.get(name, SWATCHES["M_Plaster"])
        u0 = (col + margin) / ATLAS_COLS
        v0 = (row + margin) / ATLAS_ROWS
        du = (1.0 - margin * 2) / ATLAS_COLS
        dv = (1.0 - margin * 2) / ATLAS_ROWS
        normal = poly.normal
        axis = max(range(3), key=lambda i: abs(normal[i]))
        for loop_index in poly.loop_indices:
            vertex = mesh.vertices[mesh.loops[loop_index].vertex_index]
            if axis == 0:
                u = (vertex.co.y - bounds_min.y) / size.y
                v = (vertex.co.z - bounds_min.z) / size.z
            elif axis == 1:
                u = (vertex.co.x - bounds_min.x) / size.x
                v = (vertex.co.z - bounds_min.z) / size.z
            else:
                u = (vertex.co.x - bounds_min.x) / size.x
                v = (vertex.co.y - bounds_min.y) / size.y
            uv_layer.data[loop_index].uv = (u0 + u * du, v0 + v * dv)


# ───────────────────────────────────────── Shared shapes ─────────────────────────────────────────

def foundation(mb: MeshBuilder, w: float, d: float, team=True):
    mb.box((0, 0, 0.06), (w, d, 0.12), "M_Dirt")
    mb.box((0, 0, 0.15), (w * 0.86, d * 0.86, 0.08), "M_DirtDark")
    for x in (-w / 2, w / 2, 0):
        for y in (-d / 2, d / 2):
            mb.box((x, y, 0.48), (0.11, 0.11, 0.9), "M_Wood")
            mb.box((x, y, 0.94), (0.15, 0.15, 0.06), "M_WoodLight")
    mb.box((0, -d / 2, 0.33), (w * 0.95, 0.025, 0.025), "M_White")
    mb.box((0, d / 2, 0.33), (w * 0.95, 0.025, 0.025), "M_White")
    mb.box((-w / 2, 0, 0.33), (0.025, d * 0.95, 0.025), "M_White")
    mb.box((w / 2, 0, 0.33), (0.025, d * 0.95, 0.025), "M_White")
    for i in range(3):
        mb.box((-w / 2 + 0.5 + i * 0.35, d / 2 + 0.35, 0.24), (0.18, 0.8, 0.12), "M_Wood")
    mb.box((w * 0.25, 0.25, d * 0.24), (0.6, 0.35, 0.35), "M_Team" if team else "M_WoodDark")


def scaffold(mb: MeshBuilder, w: float, d: float, h: float, team=True):
    foundation(mb, w, d, team)
    post_x = (-w / 2, 0.0, w / 2)
    post_y = (-d / 2, 0.0, d / 2)
    for x in post_x:
        for y in post_y:
            mb.box((x, y, h / 2 + 0.25), (0.14, 0.14, h), "M_Wood")
            mb.box((x, y, h + 0.25), (0.2, 0.2, 0.07), "M_WoodLight")
    levels = max(1, int(h // 1.3))
    for level in range(1, levels + 1):
        z = 0.3 + (h / (levels + 0.4)) * level
        mb.box((0, -d / 2, z), (w, 0.09, 0.1), "M_WoodLight")
        mb.box((0, d / 2, z), (w, 0.09, 0.1), "M_WoodLight")
        mb.box((-w / 2, 0, z), (0.1, 0.09, d), "M_WoodLight")
        mb.box((w / 2, 0, z), (0.1, 0.09, d), "M_WoodLight")
        if level % 2 == 0:
            mb.box((-w / 4, -d / 2, z - 0.6), (0.09, h * 0.4, 0.09), "M_Wood", rot=(0.5, 0, 0))
    mb.box((-w * 0.3, 0, 0.6), (w * 0.26, d * 0.72, 0.9), "M_Stone")
    mb.box((w * 0.3, 0, 0.5), (w * 0.2, d * 0.65, 0.6), "M_StoneDark")
    mb.banner(0, -d / 2 - 0.08, h * 0.55, 1.3, 1.0, "M_Team")


def rubble(mb: MeshBuilder, w: float, d: float, team=True):
    mb.box((0, 0, 0.04), (w * 0.95, d * 0.95, 0.08), "M_Charcoal")
    for i in range(7):
        angle = i * 1.83
        radius = 0.18 + (i % 3) * 0.09
        x = math.cos(angle) * w * radius
        y = math.sin(angle) * d * radius
        mb.box(
            (x, y, 0.17 + (i % 3) * 0.09),
            (0.35 + (i % 2) * 0.25, 0.22 + (i % 3) * 0.14, 0.3 + (i % 2) * 0.16),
            "M_Stone" if i % 2 else "M_StoneDark",
            rot=(0.1 * i, angle, 0.3 if i % 2 else -0.15),
        )
    for i in range(5):
        angle = i * 1.32 + 0.3
        mb.box(
            (math.cos(angle) * w * 0.25, math.sin(angle) * d * 0.25, 0.4),
            (0.09, 1.0 + (i % 2) * 0.4, 0.09),
            "M_Charcoal",
            rot=(math.cos(angle) * 0.5, 0, math.sin(angle) * 0.55),
        )
    mb.box((0, 0, 0.14), (0.8, 0.7, 0.08), "M_Team" if team else "M_Wood")


# ───────────────────────────────────────── Buildings ─────────────────────────────────────────

BUILDING_SIZES = {
    "towncenter": 8.0,
    "house": 4.0,
    "barracks": 6.0,
    "archery": 6.0,
    "stable": 6.0,
    "lumbercamp": 4.0,
    "miningcamp": 4.0,
    "farm": 4.0,
}


def towncenter_complete() -> bpy.types.Object:
    mb = MeshBuilder("towncenter_complete")
    w = d = 8.0
    mb.box((0, 0, 0.2), (w, d, 0.4), "M_Stone")
    mb.box((0, 0, 0.47), (w * 0.9, d * 0.9, 0.14), "M_StoneLight")
    # Steps at the front (+Y, becomes -Z in glTF).
    for i in range(3):
        mb.box((0, d / 2 + 0.35 + i * 0.28, 0.16 + i * 0.12), (2.3 + i * 0.5, 0.55, 0.16), "M_StoneDark")
    # Lower hall.
    mb.box((0, 0, 2.15), (6.9, 6.9, 3.4), "M_Plaster")
    mb.box((0, 0, 3.95), (7.25, 7.25, 0.25), "M_WoodDark")
    for x in (-3.35, -1.7, 0, 1.7, 3.35):
        mb.box((x, d / 2 - 0.03, 2.2), (0.15, 0.16, 3.4), "M_Timber")
        mb.box((x, -d / 2 + 0.03, 2.2), (0.15, 0.16, 3.4), "M_Timber")
    for y in (-2.7, -0.9, 0.9, 2.7):
        mb.box((w / 2 - 0.03, y, 2.2), (0.16, 0.15, 3.4), "M_Timber")
        mb.box((-w / 2 + 0.03, y, 2.2), (0.16, 0.15, 3.4), "M_Timber")
    mb.box((0, d / 2 - 0.05, 2.7), (6.9, 0.14, 0.16), "M_Timber")
    mb.box((0, d / 2 - 0.05, 1.3), (6.9, 0.14, 0.16), "M_Timber")
    # Corner towers.
    for x in (-3.65, 3.65):
        for y in (-3.35, 3.35):
            mb.cylinder((x, y, 2.35), 0.72, 4.7, "M_Stone", 8)
            mb.cylinder((x, y, 4.82), 0.92, 0.25, "M_StoneLight", 8)
            mb.cylinder((x, y, 5.03), 0.86, 0.2, "M_StoneDark", 8)
            mb.box((x, y, 5.85), (0.09, 0.09, 1.45), "M_WoodDark")
            mb.box((x, y, 6.58), (0.55, 0.055, 0.45), "M_Team")
    # Front door and windows.
    mb.box((0, d / 2 + 0.04, 1.65), (1.65, 0.16, 2.6), "M_WoodDark")
    mb.box((0, d / 2 + 0.12, 1.65), (1.25, 0.08, 2.25), "M_Wood")
    mb.box((0, d / 2 + 0.17, 1.72), (0.09, 0.06, 1.8), "M_MetalDark")
    mb.box((0, d / 2 + 0.19, 2.65), (0.32, 0.08, 0.32), "M_Gold")
    for x in (-1.85, 1.85):
        mb.box((x, d / 2 + 0.03, 2.75), (1.1, 0.12, 0.9), "M_WoodDark")
        mb.box((x, d / 2 + 0.11, 2.75), (0.9, 0.06, 0.7), "M_MetalDark")
    # Crenellations.
    for i in range(7):
        x = -3.3 + i * 1.1
        mb.box((x, d / 2 - 0.05, 4.28), (0.5, 0.35, 0.5), "M_StoneDark")
        mb.box((x, -d / 2 + 0.05, 4.28), (0.5, 0.35, 0.5), "M_StoneDark")
    for i in range(6):
        y = -2.75 + i * 1.1
        mb.box((w / 2 - 0.05, y, 4.28), (0.35, 0.5, 0.5), "M_StoneDark")
        mb.box((-w / 2 + 0.05, y, 4.28), (0.35, 0.5, 0.5), "M_StoneDark")
    # Upper storey and roof.
    mb.box((0, 0, 5.15), (5.4, 5.0, 2.0), "M_PlasterDark")
    for x in (-2.5, 0, 2.5):
        mb.box((x, 2.51, 5.2), (0.15, 0.12, 2.0), "M_Timber")
        mb.box((x, -2.51, 5.2), (0.15, 0.12, 2.0), "M_Timber")
    for x in (-1.7, 1.7):
        mb.box((x, 2.56, 5.55), (0.8, 0.08, 0.7), "M_WoodDark")
        mb.box((x, 2.61, 5.55), (0.65, 0.04, 0.55), "M_MetalDark")
    mb.box((0, 2.56, 5.6), (0.9, 0.1, 1.4), "M_WoodDark")
    mb.box((0, 0, 4.2), (5.8, 5.5, 0.18), "M_WoodDark")
    mb.roof(6.7, 6.2, 2.7, (0, 0, 6.15), "M_Team")
    mb.box((0, 0, 8.9), (0.3, 0.3, 0.8), "M_Gold")
    mb.cone((0, 0, 9.5), 0.37, 0.7, "M_Team", 4)
    # Banners and courtyard props.
    mb.banner(0, 2.95, 6.4, 2.2, 1.0, "M_Team")
    mb.banner(0, -2.95, 6.4, 2.2, -1.0, "M_Team")
    mb.cylinder((-2.0, 3.2, 0.5), 0.62, 0.8, "M_StoneDark", 8)
    mb.cylinder((-2.0, 3.2, 0.62), 0.48, 0.82, "M_Charcoal", 8)
    mb.box((2.7, -3.0, 0.4), (0.7, 0.5, 0.7), "M_WoodLight")
    mb.box((2.7, -3.0, 0.8), (0.72, 0.52, 0.08), "M_WoodDark")
    for i in range(4):
        mb.cylinder((2.7 + (i % 2) * 0.35, -3.0 + (i // 2) * 0.35, 0.3), 0.16, 0.7, "M_Wood", 6, (math.pi / 2, 0, 0.1))
    mb.box((-2.6, -3.0, 0.55), (1.0, 0.7, 0.55), "M_Wood")
    return mb.finish()


def house_complete() -> bpy.types.Object:
    mb = MeshBuilder("house_complete")
    w = d = 4.0
    mb.box((0, 0, 0.16), (w, d, 0.32), "M_Stone")
    mb.box((0, 0, 1.08), (3.6, 3.4, 1.65), "M_Plaster")
    for x in (-1.75, -0.6, 0.6, 1.75):
        mb.box((x, d / 2 - 0.08, 1.15), (0.13, 0.12, 1.7), "M_Timber")
        mb.box((x, -d / 2 + 0.08, 1.15), (0.13, 0.12, 1.7), "M_Timber")
    for y in (-1.35, 0, 1.35):
        mb.box((-w / 2 + 0.1, y, 1.15), (0.12, 0.12, 1.65), "M_Timber")
        mb.box((w / 2 - 0.1, y, 1.15), (0.12, 0.12, 1.65), "M_Timber")
    mb.box((0, d / 2 - 0.1, 1.95), (3.55, 0.12, 0.13), "M_Timber")
    mb.box((0, d / 2 - 0.1, 0.45), (3.55, 0.12, 0.13), "M_Timber")
    mb.box((0, d / 2 + 0.02, 0.85), (0.85, 0.12, 1.25), "M_WoodDark")
    mb.box((0, d / 2 + 0.1, 0.85), (0.65, 0.06, 1.05), "M_Wood")
    for x in (-1.1, 1.1):
        mb.box((x, d / 2 + 0.01, 1.35), (0.5, 0.08, 0.5), "M_WoodDark")
        mb.box((x, d / 2 + 0.07, 1.35), (0.38, 0.04, 0.38), "M_MetalDark")
    mb.gable(4.5, 4.15, 1.55, (0, 0, 1.9), "M_Team", "X")
    mb.box((1.15, 0.8, 2.9), (0.55, 0.55, 1.2), "M_StoneDark")
    mb.box((1.15, 0.8, 3.5), (0.68, 0.68, 0.1), "M_Stone")
    mb.banner(-1.85, 1.6, 1.95, 2.1, 1.0, "M_Team")
    for i in range(4):
        mb.box((2.0 + 0.38 * (i % 2), 1.2 - i * 0.65, 0.35), (0.55, 0.08, 0.08), "M_Wood")
        mb.box((2.2, 1.2 - i * 0.65, 0.25), (0.07, 0.6, 0.07), "M_WoodDark")
    mb.box((-1.2, -1.45, 0.4), (0.8, 0.5, 0.6), "M_ThatchDark")
    # Yard fence, shutters, woodpile and chimney courses.
    for i in range(6):
        mb.box((-2.0 + i * 0.8, 2.35, 0.35), (0.07, 0.07, 0.7), "M_Wood")
        mb.box((-2.0 + i * 0.8, 2.35, 0.5), (0.07, 0.07, 0.2), "M_WoodDark")
    mb.box((0.15, 2.36, 0.28), (4.0, 0.06, 0.06), "M_WoodLight")
    mb.box((0.15, 2.36, 0.48), (4.0, 0.06, 0.06), "M_WoodLight")
    for i in range(3):
        mb.cylinder((-1.55, 1.75, 0.24 + i * 0.3), 0.16, 0.65, "M_Wood", 6, (0, math.pi / 2, 0))
        mb.cylinder((-1.55, 1.9, 0.24 + i * 0.3), 0.28, 0.08, "M_WoodLight", 6, (0, math.pi / 2, 0))
    for x in (-1.0, 1.0):
        mb.box((x, d / 2 + 0.16, 1.42), (0.42, 0.04, 0.32), "M_WoodDark", rot=(0, 0, 0.25 if x > 0 else -0.25))
    for i in range(4):
        mb.box((1.15, 0.8, 2.65 + i * 0.22), (0.5 - i * 0.05, 0.5 - i * 0.05, 0.12), "M_StoneDark")
    mb.box((0.6, -1.5, 0.65), (0.6, 0.55, 0.12), "M_WoodDark", rot=(0, 0, 0.3))
    mb.box((0.6, -1.5, 0.8), (0.5, 0.5, 0.08), "M_PlasterDark", rot=(0, 0, 0.3))
    return mb.finish()


def barracks_complete() -> bpy.types.Object:
    mb = MeshBuilder("barracks_complete")
    w = d = 6.0
    mb.box((0, 0, 0.15), (w, d, 0.3), "M_StoneDark")
    mb.box((0, 0.2, 1.25), (5.0, 4.2, 2.0), "M_Plaster")
    for x in (-2.5, -1.2, 0, 1.2, 2.5):
        mb.box((x, 2.22, 1.3), (0.14, 0.14, 2.1), "M_Timber")
        mb.box((x, -1.82, 1.3), (0.14, 0.14, 2.1), "M_Timber")
    mb.box((0, 2.23, 2.2), (4.9, 0.12, 0.16), "M_Timber")
    mb.gable(6.4, 5.8, 2.1, (0, 0.2, 2.25), "M_Team", "X")
    mb.box((0, d / 2 - 0.2, 1.15), (1.4, 0.12, 1.9), "M_WoodDark")
    mb.banner(-2.7, 2.6, 2.0, 2.4, 1.0, "M_Team")
    # Open training wing.
    for x in (1.9, 2.9):
        for y in (-1.8, 1.8):
            mb.box((x, y, 1.4), (0.14, 0.14, 2.8), "M_Wood")
    mb.gable(2.4, 4.0, 1.2, (2.4, 0, 2.75), "M_Thatch", "Y")
    mb.box((2.4, 0, 2.72), (0.12, 3.8, 0.12), "M_WoodDark")
    # Rack and shields.
    for i in range(4):
        mb.box((1.9 + i * 0.3, 2.45, 1.0), (0.06, 0.06, 1.8), "M_Wood")
        mb.box((1.9 + i * 0.3, 2.45, 1.9), (0.06, 0.2, 0.32), "M_Metal")
    mb.cylinder((-1.9, 2.65, 1.0), 0.45, 0.12, "M_WoodDark", 8, (math.pi / 2, 0, 0))
    mb.cylinder((-1.9, 2.62, 1.0), 0.34, 0.04, "M_Team", 8, (math.pi / 2, 0, 0))
    for i in range(3):
        mb.box((-2.5 + i * 0.5, 2.2 - i * 0.35, 0.35), (0.43, 0.43, 0.5), "M_WoodLight")
    mb.box((2.6, -2.6, 1.1), (0.12, 0.12, 2.2), "M_WoodDark")
    mb.box((2.6, -2.6, 1.7), (0.8, 0.5, 0.5), "M_ThatchDark")
    # Palisade, training dummies, supplies and roof ridge.
    for i in range(7):
        mb.box((-2.7 + i * 0.9, 2.95, 0.6), (0.12, 0.12, 1.2), "M_Wood")
        mb.cone((-2.7 + i * 0.9, 2.95, 1.24), 0.11, 0.2, "M_WoodLight", 4)
    mb.box((0, 2.96, 0.95), (5.8, 0.1, 0.1), "M_WoodDark")
    for i in range(3):
        mb.box((-2.7 + i * 0.9, 2.96, 0.45), (0.1, 0.1, 0.9), "M_WoodDark")
    for i in range(2):
        x = 1.0 + i * 1.0
        mb.box((x, 2.1, 1.0), (0.1, 0.1, 2.0), "M_WoodDark")
        mb.box((x, 2.1, 1.55), (0.7, 0.52, 0.55), "M_ThatchDark")
        mb.cylinder((x, 1.82, 1.35), 0.3, 0.05, "M_Team", 7, (math.pi / 2, 0, 0))
        mb.box((x, 1.6, 0.25), (0.08, 0.08, 0.6), "M_WoodDark")
    for i in range(3):
        mb.cylinder((-3.1, 2.0 + i * 0.02, 0.3 + i * 0.32), 0.22, 0.7, "M_Wood", 6, (0, math.pi / 2, 0))
    mb.box((3.25, 0.5, 0.35), (0.6, 0.5, 0.7), "M_WoodLight")
    mb.box((0, 2.78, -0.2), (0.16, 0.35, 5.2), "M_WoodDark")
    for i in range(2):
        mb.banner(-2.7 + i * 5.4, 2.7, 2.0, 2.3, -1.0 if i else 1.0, "M_Team")
    return mb.finish()


def archery_complete() -> bpy.types.Object:
    mb = MeshBuilder("archery_complete")
    w = d = 6.0
    mb.box((0, 0, 0.1), (w, d, 0.2), "M_Dirt")
    for x in (-2.6, -0.9, 0.9, 2.6):
        for y in (-2.2, 2.2):
            mb.box((x, y, 1.3), (0.14, 0.14, 2.6), "M_Wood")
    for y in (-2.2, 2.2):
        mb.box((0, y, 2.55), (6.1, 0.16, 0.16), "M_WoodDark")
    mb.gable(6.4, 5.8, 1.5, (0, 0, 2.65), "M_Team", "X")
    for i in range(3):
        x = -1.9 + i * 1.9
        mb.box((x, 2.3, 0.85), (0.8, 0.35, 1.4), "M_Thatch")
        mb.cylinder((x, 2.11, 1.1), 0.32, 0.06, "M_White", 10, (math.pi / 2, 0, 0))
        mb.cylinder((x, 2.07, 1.1), 0.2, 0.06, "M_Red", 10, (math.pi / 2, 0, 0))
        mb.cylinder((x, 2.03, 1.1), 0.08, 0.06, "M_Gold", 10, (math.pi / 2, 0, 0))
        mb.box((x, 2.2, 1.1), (0.05, 0.05, 0.8), "M_WoodDark")
    for i in range(3):
        mb.box((-2.6, -1.8 + i * 0.4, 0.8), (1.0, 0.06, 0.06), "M_WoodDark")
        for j in range(3):
            mb.box((-2.9 + j * 0.28, -1.8 + i * 0.4, 1.2), (0.04, 1.8, 0.04), "M_WoodLight")
            mb.cone((-2.9 + j * 0.28, -1.8 + i * 0.4, 2.16), 0.05, 0.18, "M_Metal", 4)
    mb.cylinder((2.6, 1.8, 0.45), 0.36, 0.8, "M_WoodDark", 8)
    mb.banner(-2.7, 2.7, 2.2, 2.1, 1.0, "M_Team")
    return mb.finish()


def stable_complete() -> bpy.types.Object:
    mb = MeshBuilder("stable_complete")
    w = d = 6.0
    mb.box((0, 0, 0.12), (w, d, 0.24), "M_Dirt")
    mb.box((0, 0.3, 1.45), (4.8, 4.0, 2.5), "M_Wood")
    for i in range(6):
        mb.box((-2.3 + i * 0.92, 2.35, 1.5), (0.14, 0.12, 2.6), "M_WoodDark")
        mb.box((-2.3 + i * 0.92, -1.65, 1.5), (0.14, 0.12, 2.6), "M_WoodDark")
    mb.gable(6.4, 5.8, 1.9, (0, 0, 2.7), "M_Team", "X")
    mb.box((0, 2.5, 2.3), (4.5, 0.4, 0.35), "M_WoodLight")
    mb.box((-1.2, 2.45, 1.25), (1.0, 0.12, 2.1), "M_WoodDark")
    for i in range(4):
        mb.box((-3.5, -1.5 + i * 1.15, 0.6), (0.12, 0.12, 1.2), "M_Wood")
        mb.box((-2.2, -1.5 + i * 1.15, 0.6), (0.12, 0.12, 1.2), "M_Wood")
    mb.box((-2.85, -1.5 + 1.7, 0.8), (0.08, 3.6, 0.08), "M_WoodLight", rot=(0, 0, 0))
    mb.box((2.0, -1.7, 0.45), (1.1, 0.6, 0.8), "M_Thatch")
    mb.box((2.0, -0.8, 0.45), (1.1, 0.6, 0.8), "M_Thatch")
    mb.cylinder((2.0, 1.4, 0.4), 0.5, 0.35, "M_Wood", 8)
    mb.banner(0, 2.8, 2.8, 2.0, 1.0, "M_Team")
    # Paddock fence, extra hay, trough and tack.
    for i in range(5):
        mb.box((-3.2, -2.9 + i * 0.9, 0.55), (0.1, 0.1, 1.1), "M_Wood")
        mb.box((-3.2, -2.9 + i * 0.9, 0.75), (0.1, 0.1, 0.2), "M_WoodDark")
        mb.box((3.2, -2.9 + i * 0.9, 0.55), (0.1, 0.1, 1.1), "M_Wood")
        mb.box((3.2, -2.9 + i * 0.9, 0.75), (0.1, 0.1, 0.2), "M_WoodDark")
    for i in range(2):
        mb.box((-3.2, -2.7 + i * 3.4, 0.72), (6.4, 0.07, 0.07), "M_WoodLight")
        mb.box((3.2, -2.7 + i * 3.4, 0.42), (6.4, 0.07, 0.07), "M_WoodLight")
    for i in range(3):
        mb.box((2.0, -2.3 + i * 0.42, 0.3 + i * 0.02), (1.1, 0.55, 0.5), "M_Thatch")
        mb.box((2.0, -2.3 + i * 0.42, 0.58), (1.1, 0.5, 0.06), "M_ThatchDark")
    mb.cylinder((-2.0, 2.6, 0.35), 0.55, 0.2, "M_WoodDark", 8)
    mb.cylinder((-2.0, 2.6, 0.38), 0.45, 0.2, "M_Charcoal", 8)
    for i in range(3):
        mb.box((-1.4 + i * 0.7, 2.45, 0.65), (0.07, 0.07, 1.2), "M_WoodDark")
    for i in range(2):
        mb.box((-1.2 + i * 1.1, 2.45, 0.85), (0.5, 0.04, 0.35), "M_Team")
    for i in range(3):
        mb.box((2.9, 1.9 - i * 0.5, 0.3), (0.4, 0.35, 0.4), "M_LeatherDark")
    return mb.finish()


def lumbercamp_complete() -> bpy.types.Object:
    mb = MeshBuilder("lumbercamp_complete")
    w = d = 4.0
    mb.box((0, 0, 0.08), (w, d, 0.16), "M_Dirt")
    for x in (-1.2, 1.2):
        for y in (-1.2, 1.2):
            mb.box((x, y, 1.0), (0.14, 0.14, 2.0), "M_Wood")
    mb.gable(3.3, 3.3, 0.95, (0, 0, 2.0), "M_Team", "X")
    mb.box((0, 1.0, 0.6), (2.3, 1.2, 1.1), "M_WoodDark")
    for i in range(2):
        mb.box((-1.4 + i * 0.7, -1.3, 0.45), (0.12, 0.12, 0.9), "M_WoodDark")
    mb.box((-1.05, -1.3, 0.9), (1.1, 0.1, 0.25), "M_WoodLight")
    for i in range(4):
        mb.cylinder((1.6, -0.75 + (i // 2) * 0.5, 0.32 + (i % 2) * 0.45), 0.3, 1.7, "M_Wood", 7, (0, math.pi / 2, 0))
        mb.cylinder((1.6, -0.75 + (i // 2) * 0.5, 0.32 + (i % 2) * 0.45), 0.14, 1.72, "M_WoodLight", 7, (0, math.pi / 2, 0))
    mb.box((1.75, 1.25, 0.45), (1.0, 0.7, 0.75), "M_WoodLight")
    mb.banner(0.2, -1.5, 2.2, 1.9, 1.0, "M_Team")
    # Lumber stacks, chopping block, bench and fence.
    for i in range(4):
        mb.cylinder((-1.6 + i * 0.25, 1.2, 0.22), 0.18, 1.4, "M_Wood", 6, (0, math.pi / 2, 0))
        mb.cylinder((-1.6 + i * 0.25, 1.2, 0.55), 0.18, 1.4, "M_WoodLight", 6, (0, math.pi / 2, 0))
    mb.cylinder((1.55, -1.4, 0.28), 0.32, 0.56, "M_Wood", 7)
    mb.cylinder((1.55, -1.4, 0.58), 0.3, 0.06, "M_WoodLight", 7)
    mb.box((1.3, -1.4, 0.85), (0.1, 0.1, 0.65), "M_WoodDark", rot=(0, 0, 0.3))
    mb.box((1.45, -1.43, 1.18), (0.4, 0.06, 0.3), "M_MetalDark", rot=(0, 0, 0.3))
    mb.box((-1.7, -1.3, 0.55), (1.0, 0.55, 0.1), "M_WoodLight")
    mb.box((-1.7, -1.3, 0.32), (0.1, 0.1, 0.6), "M_WoodDark")
    mb.box((-1.7, -0.85, 0.32), (0.1, 0.1, 0.6), "M_WoodDark")
    for i in range(5):
        mb.box((-2.1 + i * 0.85, -1.9, 0.3), (0.1, 0.1, 0.6), "M_Wood")
    mb.box((0, -1.9, 0.42), (3.8, 0.06, 0.06), "M_WoodLight")
    mb.box((0.8, 1.5, 0.75), (0.08, 0.08, 1.5), "M_WoodDark")
    mb.box((0.8, 1.82, 0.45), (1.5, 0.05, 0.35), "M_Team")
    for i in range(2):
        mb.box((1.1 + i * 0.45, 0.8, 0.3), (0.4, 0.45, 0.5), "M_WoodDark")
    for i in range(3):
        mb.box((-2.0 + i * 0.45, 1.7, 0.3), (0.35, 0.28, 0.4), "M_Wood")
        mb.box((-2.0 + i * 0.45, 1.86, 0.3), (0.38, 0.06, 0.45), "M_WoodLight")
    mb.box((-2.2, 0.3, 1.75), (0.1, 0.1, 1.5), "M_WoodDark")
    mb.box((0.0, 0.3, 1.75), (0.1, 0.1, 1.5), "M_WoodDark")
    mb.box((-1.1, 1.05, 1.75), (2.4, 0.1, 0.1), "M_Wood")
    return mb.finish()


def miningcamp_complete() -> bpy.types.Object:
    mb = MeshBuilder("miningcamp_complete")
    w = d = 4.0
    mb.box((0, 0, 0.08), (w, d, 0.16), "M_Dirt")
    mb.box((-0.6, 0, 1.0), (2.3, 2.3, 1.8), "M_Wood")
    for x in (-1.6, -0.6, 0.4):
        mb.box((x, 1.16, 1.05), (0.13, 0.12, 2.0), "M_WoodDark")
    mb.gable(3.2, 3.2, 1.0, (-0.6, 0, 1.95), "M_Team", "X")
    mb.box((-0.6, 1.2, 0.85), (1.1, 0.1, 1.5), "M_WoodDark")
    mb.box((1.4, -0.7, 0.65), (1.2, 1.1, 1.3), "M_StoneDark")
    for i in range(3):
        mb.box((1.0 + i * 0.4, -1.3, 1.1), (0.1, 0.1, 1.5), "M_Wood")
    mb.box((1.4, -1.35, 1.75), (1.4, 0.12, 0.12), "M_Wood")
    mb.box((1.4, 0.8, 0.4), (1.0, 0.6, 0.55), "M_WoodDark")
    for x in (1.0, 1.8):
        for y in (0.65, 1.0):
            mb.cylinder((x, y, 0.18), 0.15, 0.05, "M_MetalDark", 7, (math.pi / 2, 0, 0))
    for i in range(4):
        mb.blob((1.0 + i * 0.2, 0.82, 0.75 + (i % 2) * 0.1), (0.13, 0.1, 0.16), "M_Gold" if i % 2 else "M_GoldDark")
    for i in range(4):
        mb.blob((0.7 + i * 0.25, 0.22 + (i % 2) * 0.14, 1.55), (0.2, 0.14, 0.2), "M_Gold" if i % 2 else "M_StoneDark")
    mb.banner(0.1, 1.5, 2.1, 1.9, 1.0, "M_Team")
    # Ore rail, cart load, timber supports and crates.
    for i in range(2):
        mb.box((0.2, 1.9 + i * 0.18, 0.12), (3.4, 0.07, 0.06), "M_MetalDark")
    for i in range(4):
        mb.box((-1.35 + i * 0.9, 1.95, 0.13), (0.1, 0.2, 0.08), "M_WoodDark")
    for i in range(4):
        mb.box((1.0 + i * 0.25, -0.6, 0.55 + (i % 2) * 0.12), (0.35, 0.3, 0.35), "M_Gold" if i % 2 else "M_GoldDark")
    for i in range(4):
        mb.box((0.75 + i * 0.3, 0.35, 0.6 + (i % 2) * 0.15), (0.28, 0.24, 0.28), "M_StoneDark" if i % 2 else "M_Gold")
    for i in range(3):
        mb.box((0.9 + i * 0.35, -1.2, 0.65), (0.1, 0.1, 1.4), "M_Wood")
    mb.box((1.25, -1.2, 1.3), (1.25, 0.1, 0.1), "M_WoodDark")
    mb.box((-1.4, 1.55, 0.3), (0.5, 0.45, 0.6), "M_Wood")
    mb.cylinder((-1.3, 1.3, 0.55), 0.18, 0.25, "M_Gold", 6)
    mb.box((1.9, 1.2, 0.32), (0.45, 0.4, 0.64), "M_WoodLight")
    mb.box((1.1, 1.4, 0.6), (0.1, 0.1, 1.2), "M_WoodDark")
    for i in range(3):
        mb.box((-1.8 + i * 0.35, 0.8, 1.7), (0.08, 0.08, 1.2), "M_Wood")
        mb.box((-1.8 + i * 0.35, 0.8, 0.3), (0.08, 0.08, 0.6), "M_WoodDark")
    mb.box((-1.45, 1.35, 1.7), (1.0, 0.08, 0.08), "M_WoodLight")
    mb.box((2.3, 0.9, 0.35), (0.45, 0.5, 0.55), "M_WoodLight")
    mb.box((2.3, 1.17, 0.35), (0.48, 0.08, 0.58), "M_WoodDark")
    mb.cylinder((0.5, 1.7, 0.25), 0.12, 0.12, "M_Gold", 6)
    return mb.finish()


def farm_complete() -> bpy.types.Object:
    mb = MeshBuilder("farm_complete")
    w = d = 6.0
    mb.box((0, 0, 0.05), (w, d, 0.1), "M_DirtDark")
    for i in range(6):
        mb.box((0, -2.1 + i * 0.84, 0.12), (5.4, 0.28, 0.06), "M_Dirt")
        for j in range(5):
            x = -2.2 + j * 1.1 + (i % 2) * 0.2
            mb.box((x, -2.1 + i * 0.84, 0.3), (0.04, 0.28, 0.36), "M_Crop", rot=(0, 0, (0.1 if j % 2 else -0.1)))
            mb.blob((x, -2.1 + i * 0.84, 0.48), (0.11, 0.13, 0.09), "M_GreenLight" if i % 3 else "M_Crop")
    for i in range(8):
        mb.box((-3.0 + i * 0.85, -3.0, 0.35), (0.07, 0.07, 0.7), "M_Wood")
        mb.box((-3.0 + i * 0.85, 3.0, 0.35), (0.07, 0.07, 0.7), "M_Wood")
    for i in range(8):
        mb.box((-3.0, -3.0 + i * 0.85, 0.35), (0.07, 0.07, 0.7), "M_Wood")
        mb.box((3.0, -3.0 + i * 0.85, 0.35), (0.07, 0.07, 0.7), "M_Wood")
    mb.box((0, -3.02, 0.55), (6.2, 0.06, 0.12), "M_WoodLight")
    mb.box((0, 3.02, 0.55), (6.2, 0.06, 0.12), "M_WoodLight")
    mb.box((1.9, -1.3, 1.0), (0.1, 0.1, 2.0), "M_WoodDark")
    mb.box((1.9, -1.3, 1.55), (1.2, 0.08, 0.08), "M_Wood")
    mb.box((1.9, -1.3, 1.45), (0.85, 0.12, 0.65), "M_Team")
    mb.blob((1.9, -1.3, 1.95), (0.22, 0.24, 0.22), "M_Thatch")
    mb.cone((1.9, -1.3, 2.26), 0.3, 0.28, "M_ThatchDark", 5)
    mb.banner(2.8, 2.4, 0.9, 1.8, 1.0, "M_Team")
    return mb.finish()


COMPLETE_BUILDERS = {
    "towncenter": towncenter_complete,
    "house": house_complete,
    "barracks": barracks_complete,
    "archery": archery_complete,
    "stable": stable_complete,
    "lumbercamp": lumbercamp_complete,
    "miningcamp": miningcamp_complete,
    "farm": farm_complete,
}


def build_building_stages(kind: str) -> list[bpy.types.Object]:
    size = BUILDING_SIZES[kind]
    objects: list[bpy.types.Object] = []
    for stage in ("foundation", "scaffold", "rubble"):
        mb = MeshBuilder(f"{kind}_{stage}")
        if stage == "foundation":
            foundation(mb, size * 0.9, size * 0.9)
        elif stage == "scaffold":
            scaffold(mb, size * 0.9, size * 0.9, 3.8 if kind != "towncenter" else 7.0)
        else:
            rubble(mb, size * 0.9, size * 0.9)
        obj = mb.finish()
        obj["grid_footprint"] = int(size / 2)
        objects.append(obj)
    complete = COMPLETE_BUILDERS[kind]()
    complete["grid_footprint"] = int(size / 2)
    objects.append(complete)
    return objects


# ───────────────────────────────────────── Environment props ─────────────────────────────────────────

def tree_pine() -> bpy.types.Object:
    mb = MeshBuilder("tree_pine")
    mb.cylinder((0, 0, 1.2), 0.28, 2.4, "M_Wood", 6, radius_top=0.2)
    mb.cylinder((0, 0, 0.12), 0.48, 0.24, "M_WoodDark", 6)
    mb.cone((0, 0, 2.6), 1.55, 2.0, "M_GreenDark", 7)
    mb.cone((0, 0, 3.55), 1.25, 1.8, "M_Green", 7)
    mb.cone((0, 0, 4.4), 0.95, 1.55, "M_GreenDark", 7)
    mb.cone((0, 0, 5.15), 0.62, 1.1, "M_Green", 7)
    for i in range(3):
        angle = i * 2.1
        mb.box((math.cos(angle) * 0.8, math.sin(angle) * 0.8, 1.9 + i * 0.6), (0.06, 0.5, 0.06), "M_Wood", rot=(0.8, 0, angle))
    mb.blob((0.7, 0.2, 2.2), (0.4, 0.22, 0.4), "M_GreenDark")
    mb.cone((0, 0, 1.9), 1.7, 1.15, "M_GreenDark", 8)
    mb.cylinder((0.4, 0.3, 0.2), 0.2, 0.2, "M_StoneDark", 5)
    return mb.finish()


def tree_oak() -> bpy.types.Object:
    mb = MeshBuilder("tree_oak")
    mb.cylinder((0, 0, 1.6), 0.36, 3.2, "M_Wood", 6, radius_top=0.25)
    mb.cylinder((0, 0, 0.15), 0.7, 0.3, "M_WoodDark", 6)
    mb.blob((-0.7, 0.2, 3.45), (1.25, 0.85, 1.1), "M_Green")
    mb.blob((0.8, -0.2, 3.7), (1.2, 0.9, 1.15), "M_GreenDark")
    mb.blob((0.1, 0.5, 4.35), (1.05, 0.8, 1.0), "M_GreenLight")
    mb.blob((0.1, -0.8, 3.15), (0.9, 0.65, 0.85), "M_GreenDark")
    mb.box((-0.7, 0, 2.7), (0.14, 0.14, 1.0), "M_Wood", rot=(0, 0, 0.7))
    mb.box((0.65, 0, 2.6), (0.13, 0.13, 0.9), "M_Wood", rot=(0, 0, -0.7))
    for i in range(3):
        angle = i * 2.4
        mb.blob((math.cos(angle) * 0.75, math.sin(angle) * 0.75, 4.6), (0.35, 0.25, 0.35), "M_GreenLight")
    return mb.finish()


def berry_bush() -> bpy.types.Object:
    mb = MeshBuilder("berry")
    mb.blob((0, 0, 0.5), (0.9, 0.55, 0.8), "M_GreenDark")
    mb.blob((-0.45, 0.25, 0.62), (0.6, 0.48, 0.55), "M_Green")
    mb.blob((0.5, -0.2, 0.65), (0.65, 0.5, 0.6), "M_GreenLight")
    mb.blob((0.1, 0.1, 0.9), (0.56, 0.42, 0.5), "M_Green")
    mb.cylinder((0, 0, 0.22), 0.08, 0.44, "M_WoodDark", 5)
    for i in range(10):
        angle = i * 2.3
        radius = 0.3 + (i % 3) * 0.18
        mb.blob((math.cos(angle) * radius, math.sin(angle) * radius, 0.62 + (i % 4) * 0.1), (0.075, 0.075, 0.075), "M_Red" if i % 3 else "M_Gold")
    return mb.finish()


def gold_mine() -> bpy.types.Object:
    mb = MeshBuilder("gold")
    for i in range(4):
        angle = i * 1.65
        mb.blob((math.cos(angle) * 0.62, math.sin(angle) * 0.58, 0.4 + (i % 2) * 0.2), (0.72, 0.52, 0.65), "M_Stone" if i % 2 else "M_StoneDark")
    mb.blob((0, 0, 0.8), (0.6, 0.5, 0.58), "M_StoneLight")
    for i in range(7):
        angle = i * 2.4
        radius = 0.2 + (i % 4) * 0.16
        mb.blob((math.cos(angle) * radius, math.sin(angle) * radius + 0.25, 0.65 + (i % 3) * 0.2), (0.13, 0.09, 0.12), "M_Gold" if i % 2 else "M_GoldDark")
    mb.box((-0.35, 0.35, 0.8), (0.07, 0.07, 0.45), "M_WoodDark")
    mb.box((0.75, -0.55, 0.3), (0.7, 0.18, 0.18), "M_StoneDark")
    return mb.finish()


def stone_quarry() -> bpy.types.Object:
    mb = MeshBuilder("stone")
    for i in range(6):
        angle = i * 1.4
        radius = 0.25 + (i % 3) * 0.28
        mb.blob(
            (math.cos(angle) * radius, math.sin(angle) * radius, 0.3 + (i % 3) * 0.14),
            (0.58 - (i % 2) * 0.12, 0.42 + (i % 2) * 0.16, 0.54),
            "M_StoneDark" if i % 3 == 0 else ("M_StoneLight" if i % 2 == 0 else "M_Stone"),
        )
    mb.box((0.95, 0.45, 0.45), (0.08, 0.08, 0.9), "M_WoodDark")
    mb.box((0.95, 0.45, 0.8), (0.8, 0.1, 0.1), "M_Wood")
    mb.box((0.45, 0.45, 0.35), (0.5, 0.4, 0.5), "M_WoodDark")
    mb.box((0.45, 0.18, 0.58), (0.62, 0.1, 0.6), "M_StoneDark")
    return mb.finish()


def age_banner() -> bpy.types.Object:
    mb = MeshBuilder("agebanner")
    mb.cylinder((0, 0, 1.2), 0.05, 2.4, "M_WoodDark", 5)
    mb.box((0.5, 0, 2.05), (1.0, 0.04, 0.82), "M_Team")
    mb.box((0.5, 0, 2.05), (0.6, 0.03, 0.45), "M_Gold")
    mb.cone((0, 0, 2.55), 0.09, 0.28, "M_Gold", 5)
    return mb.finish()


# ───────────────────────────────────────── Units & rigging ─────────────────────────────────────────

def add_rig(mesh_obj: bpy.types.Object, bones_spec: list[tuple[str, str | None, tuple[float, float, float], tuple[float, float, float]]]):
    arm_data = bpy.data.armatures.new(f"{mesh_obj.name}_Armature")
    arm_obj = bpy.data.objects.new(f"{mesh_obj.name}_rig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    arm_obj.select_set(True)
    bpy.ops.object.mode_set(mode="EDIT")
    edit_bones = {}
    for name, parent, head, tail in bones_spec:
        bone = arm_data.edit_bones.new(name)
        bone.head = head
        bone.tail = tail
        if parent:
            bone.parent = edit_bones[parent]
            bone.use_connect = False
        edit_bones[name] = bone
    bpy.ops.object.mode_set(mode="OBJECT")

    # Deterministic distance-based skinning. Automatic bone heat can fail on
    # stylized multi-shell meshes (as we saw with the horse and militia), while
    # this always produces a valid, predictable 4-influence skin.
    segments: list[tuple[str, Vector, Vector]] = []
    for name, _parent, head, tail in bones_spec:
        segments.append((name, Vector(head), Vector(tail)))
    groups = {name: mesh_obj.vertex_groups.new(name=name) for name, _, _ in segments}
    for vert in mesh_obj.data.vertices:
        point = vert.co
        weighted: list[tuple[float, str]] = []
        for name, head, tail in segments:
            direction = tail - head
            denom = max(1e-5, direction.length_squared)
            t = max(0.0, min(1.0, (point - head).dot(direction) / denom))
            closest = head + direction * t
            dist = (point - closest).length
            weighted.append((1.0 / ((dist + 0.09) ** 3), name))
        weighted.sort(reverse=True)
        total = sum(weight for weight, _ in weighted[:4])
        for weight, name in weighted[:4]:
            if weight / total < 0.04:
                continue
            groups[name].add([vert.index], weight / total, "REPLACE")
    mesh_obj.parent = arm_obj
    mesh_obj.parent_type = "OBJECT"
    mesh_obj.matrix_parent_inverse = Matrix.Identity(4)
    modifier = mesh_obj.modifiers.new("Armature", "ARMATURE")
    modifier.object = arm_obj
    modifier.use_vertex_groups = True
    return arm_obj


HUMANOID_BONES = [
    ("root", None, (0, 0, 0.0), (0, 0.18, 0.0)),
    ("spine", "root", (0, 0, 0.45), (0, 0, 1.05)),
    ("head", "spine", (0, 0, 1.05), (0, 0, 1.45)),
    ("arm.L", "spine", (0.28, 0, 1.0), (0.48, 0.05, 0.62)),
    ("arm.R", "spine", (-0.28, 0, 1.0), (-0.48, 0.05, 0.62)),
    ("leg.L", "root", (0.16, 0, 0.5), (0.16, 0.03, 0.03)),
    ("leg.R", "root", (-0.16, 0, 0.5), (-0.16, 0.03, 0.03)),
]

HORSE_BONES = [
    ("root", None, (0, 0, 0.0), (0, 0.2, 0.0)),
    ("spine", "root", (0, -0.35, 0.95), (0, 0.4, 1.15)),
    ("head", "spine", (0, 0.45, 1.3), (0, 0.9, 1.7)),
    ("arm.L", "spine", (0.3, 0.35, 1.05), (0.42, 0.45, 0.75)),
    ("arm.R", "spine", (-0.3, 0.35, 1.05), (-0.42, 0.45, 0.75)),
    ("leg.L", "root", (0.3, -0.45, 0.75), (0.3, -0.45, 0.05)),
    ("leg.R", "root", (-0.3, -0.45, 0.75), (-0.3, -0.45, 0.05)),
]


def villager_mesh() -> bpy.types.Object:
    mb = MeshBuilder("villager")
    # Legs, boots, tunic, arms, head, hat, tool.
    mb.box((-0.16, 0, 0.42), (0.2, 0.22, 0.7), "M_LeatherDark")
    mb.box((0.16, 0, 0.42), (0.2, 0.22, 0.7), "M_LeatherDark")
    mb.box((-0.16, 0.05, 0.08), (0.22, 0.34, 0.16), "M_Leather")
    mb.box((0.16, 0.05, 0.08), (0.22, 0.34, 0.16), "M_Leather")
    mb.cylinder((0, 0, 1.02), 0.42, 0.86, "M_Team", 7, radius_top=0.33)
    mb.box((0, 0, 0.78), (0.7, 0.5, 0.14), "M_LeatherDark")
    mb.box((0, -0.27, 0.8), (0.14, 0.08, 0.18), "M_Gold")
    mb.cylinder((0, 0, 1.43), 0.32, 0.13, "M_Team", 7)
    for side in (-1, 1):
        mb.box((side * 0.43, 0, 1.05), (0.17, 0.18, 0.6), "M_Team", rot=(0, 0, side * 0.15))
        mb.box((side * 0.48, 0.03, 0.76), (0.15, 0.16, 0.26), "M_Skin")
        mb.box((side * 0.48, 0.04, 0.59), (0.17, 0.18, 0.14), "M_SkinDark")
    mb.blob((0, 0, 1.68), (0.29, 0.31, 0.29), "M_Skin")
    mb.blob((0, -0.04, 1.79), (0.3, 0.22, 0.29), "M_Hair")
    mb.cylinder((0, 0, 1.91), 0.42, 0.1, "M_Leather", 8)
    mb.cylinder((0, 0, 2.0), 0.25, 0.18, "M_Leather", 7)
    mb.box((0, 0.27, 1.68), (0.09, 0.1, 0.11), "M_SkinDark")
    mb.box((-0.37, -0.18, 0.7), (0.2, 0.18, 0.26), "M_LeatherDark")
    mb.cylinder((0.65, -0.07, 0.95), 0.035, 1.1, "M_WoodLight", 5, (0, 0, 0.15))
    mb.box((0.65, -0.08, 1.48), (0.07, 0.22, 0.3), "M_Metal", rot=(0, 0, 0.3))
    mb.box((0.65, -0.08, 1.62), (0.05, 0.35, 0.08), "M_MetalDark", rot=(0, 0, 0.3))
    mb.box((0, -0.24, 1.35), (0.6, 0.06, 0.3), "M_Team", rot=(0.1, 0, 0))
    mb.box((-0.28, 0.26, 1.18), (0.36, 0.18, 0.42), "M_LeatherDark", rot=(0, 0, 0.1))
    mb.box((-0.28, 0.34, 1.18), (0.26, 0.1, 0.3), "M_Gold")
    for side in (-1, 1):
        mb.box((side * 0.16, 0, 0.64), (0.21, 0.24, 0.08), "M_Leather")
        mb.box((side * 0.16, 0.12, 0.27), (0.22, 0.06, 0.1), "M_LeatherDark")
    mb.cylinder((0.3, 0.1, 0.55), 0.18, 0.3, "M_WoodLight", 5, (0, 0, 0.2))
    mesh = mb.finish()
    rig = add_rig(mesh, HUMANOID_BONES)
    attach_actions(rig, "villager")
    return mesh


def militia_mesh() -> bpy.types.Object:
    mb = MeshBuilder("militia")
    for side in (-1, 1):
        mb.box((side * 0.17, 0, 0.42), (0.21, 0.23, 0.72), "M_MetalDark")
        mb.box((side * 0.17, 0.04, 0.08), (0.23, 0.35, 0.16), "M_LeatherDark")
    mb.cylinder((0, 0, 1.05), 0.46, 0.84, "M_Team", 7, radius_top=0.37)
    mb.box((0, -0.22, 1.16), (0.62, 0.12, 0.52), "M_Metal")
    mb.box((0, 0, 0.8), (0.73, 0.5, 0.14), "M_LeatherDark")
    for side in (-1, 1):
        mb.blob((side * 0.5, 0, 1.37), (0.22, 0.2, 0.26), "M_Metal")
        mb.box((side * 0.48, 0, 1.02), (0.18, 0.19, 0.55), "M_Team", rot=(0, 0, side * 0.12))
        mb.box((side * 0.52, 0.03, 0.75), (0.16, 0.16, 0.26), "M_Skin")
    mb.blob((0, 0, 1.65), (0.28, 0.3, 0.28), "M_Skin")
    mb.cylinder((0, 0, 1.87), 0.3, 0.24, "M_Metal", 8)
    mb.box((0, 0.29, 1.92), (0.08, 0.06, 0.2), "M_MetalDark")
    mb.cone((0, 0, 2.09), 0.28, 0.26, "M_Metal", 8)
    mb.box((0, -0.05, 2.26), (0.07, 0.08, 0.3), "M_Team")
    # Round shield on the left arm.
    mb.cylinder((-0.58, -0.2, 1.0), 0.46, 0.1, "M_WoodDark", 9, (math.pi / 2, 0, 0))
    mb.cylinder((-0.58, -0.25, 1.0), 0.37, 0.06, "M_Team", 9, (math.pi / 2, 0, 0))
    mb.box((-0.58, -0.3, 1.0), (0.11, 0.07, 0.4), "M_Metal")
    # Sword and scabbard.
    mb.box((0.6, -0.15, 0.98), (0.06, 0.1, 0.16), "M_LeatherDark", rot=(0, 0, 0.2))
    mb.box((0.67, -0.15, 1.28), (0.05, 0.08, 0.7), "M_Metal", rot=(0, 0, 0.2))
    mb.box((0.76, -0.15, 1.65), (0.04, 0.06, 0.2), "M_MetalDark", rot=(0, 0, 0.2))
    mb.box((0, 0.02, 0.9), (0.8, 0.1, 0.06), "M_Team")
    for side in (-1, 1):
        mb.box((side * 0.24, 0.23, 0.85), (0.18, 0.1, 0.46), "M_Team")
        mb.box((side * 0.18, 0.06, 0.58), (0.23, 0.25, 0.06), "M_MetalDark")
    mb.box((0.48, -0.15, 0.64), (0.12, 0.12, 0.42), "M_LeatherDark", rot=(0, 0, 0.2))
    mb.box((0.17, -0.25, 1.2), (0.3, 0.06, 0.3), "M_Gold")
    mesh = mb.finish()
    rig = add_rig(mesh, HUMANOID_BONES)
    attach_actions(rig, "militia")
    return mesh


def spearman_mesh() -> bpy.types.Object:
    mb = MeshBuilder("spearman")
    for side in (-1, 1):
        mb.box((side * 0.16, 0, 0.42), (0.19, 0.22, 0.72), "M_Leather")
        mb.box((side * 0.16, 0.04, 0.08), (0.21, 0.33, 0.16), "M_LeatherDark")
    mb.cylinder((0, 0, 1.04), 0.4, 0.88, "M_Team", 7, radius_top=0.31)
    mb.box((0, 0, 0.8), (0.7, 0.5, 0.13), "M_LeatherDark")
    mb.cylinder((0, 0, 1.44), 0.3, 0.13, "M_Team", 7)
    mb.box((0, -0.23, 1.3), (0.56, 0.1, 0.34), "M_MetalDark")
    for side in (-1, 1):
        mb.box((side * 0.42, 0, 1.04), (0.16, 0.18, 0.56), "M_Leather", rot=(0, 0, side * 0.14))
        mb.box((side * 0.47, 0.03, 0.77), (0.15, 0.16, 0.26), "M_Skin")
    mb.blob((0, 0, 1.64), (0.27, 0.29, 0.27), "M_Skin")
    mb.cylinder((0, 0, 1.85), 0.3, 0.2, "M_Leather", 8)
    mb.cone((0, 0, 2.05), 0.27, 0.27, "M_MetalDark", 7)
    mb.box((0, 0.29, 1.88), (0.07, 0.05, 0.2), "M_Metal")
    # Spear and round shield.
    mb.cylinder((0.62, -0.08, 1.5), 0.035, 2.7, "M_WoodLight", 5, (0, 0, 0.08))
    mb.cone((0.73, -0.08, 2.95), 0.09, 0.4, "M_Metal", 5, (0, 0, 0.08))
    mb.box((0.66, -0.08, 2.72), (0.25, 0.05, 0.05), "M_Gold", rot=(0, 0, 0.08))
    mb.cylinder((-0.57, -0.2, 1.0), 0.4, 0.1, "M_WoodDark", 9, (math.pi / 2, 0, 0))
    mb.cylinder((-0.57, -0.25, 1.0), 0.3, 0.06, "M_Team", 9, (math.pi / 2, 0, 0))
    mb.box((-0.57, -0.3, 1.0), (0.1, 0.06, 0.36), "M_Metal")
    for side in (-1, 1):
        mb.blob((side * 0.41, 0.02, 1.32), (0.17, 0.15, 0.18), "M_LeatherDark")
        mb.box((side * 0.17, 0.24, 0.8), (0.17, 0.08, 0.42), "M_Team")
        mb.box((side * 0.17, 0.25, 0.8), (0.06, 0.04, 0.3), "M_Gold")
    mb.box((0.43, -0.08, 2.38), (0.22, 0.04, 0.16), "M_Red")
    mb.box((-0.2, -0.2, 1.38), (0.32, 0.08, 0.3), "M_LeatherDark")
    mesh = mb.finish()
    rig = add_rig(mesh, HUMANOID_BONES)
    attach_actions(rig, "spearman")
    return mesh


def archer_mesh() -> bpy.types.Object:
    mb = MeshBuilder("archer")
    for side in (-1, 1):
        mb.box((side * 0.15, 0, 0.42), (0.18, 0.21, 0.7), "M_Leather")
        mb.box((side * 0.15, 0.04, 0.08), (0.2, 0.31, 0.16), "M_LeatherDark")
    mb.cylinder((0, 0, 1.03), 0.38, 0.86, "M_Team", 7, radius_top=0.3)
    mb.box((0, 0, 0.8), (0.67, 0.48, 0.13), "M_LeatherDark")
    for side in (-1, 1):
        mb.box((side * 0.4, 0, 1.06), (0.15, 0.17, 0.55), "M_Team", rot=(0, 0, side * 0.16))
        mb.box((side * 0.45, 0.03, 0.78), (0.14, 0.15, 0.25), "M_Skin")
        mb.box((side * 0.45, 0.02, 0.94), (0.16, 0.17, 0.12), "M_LeatherDark")
    mb.blob((0, 0, 1.63), (0.26, 0.28, 0.26), "M_Skin")
    mb.cone((0, 0, 1.82), 0.32, 0.46, "M_Team", 7)
    mb.box((0, 0.27, 1.8), (0.07, 0.06, 0.26), "M_SkinDark")
    # Quiver and bow.
    mb.cylinder((0.3, -0.25, 1.44), 0.15, 0.8, "M_LeatherDark", 6, (0.25, 0, 0.2))
    for i in range(3):
        mb.cylinder((0.22 + i * 0.09, -0.24, 1.85 + i * 0.02), 0.018, 0.25, "M_WoodLight", 4)
        mb.box((0.22 + i * 0.09, -0.24, 1.98 + i * 0.02), (0.1, 0.1, 0.03), "M_White")
    mb.cylinder((0.55, -0.05, 1.05), 0.03, 1.0, "M_WoodLight", 4)
    mb.box((0.62, -0.05, 1.55), (0.04, 0.04, 0.45), "M_Wood", rot=(0.35, 0, 0))
    mb.box((0.62, -0.05, 0.55), (0.04, 0.04, 0.45), "M_Wood", rot=(-0.35, 0, 0))
    mb.box((0.57, -0.05, 1.05), (0.02, 0.02, 1.45), "M_White")
    mb.box((0, -0.22, 1.3), (0.55, 0.06, 0.34), "M_Team", rot=(0, 0, 0.02))
    mb.box((0, -0.3, 1.08), (0.32, 0.12, 0.35), "M_LeatherDark")
    mb.box((0.34, -0.26, 1.38), (0.1, 0.08, 0.28), "M_Gold")
    for side in (-1, 1):
        mb.box((side * 0.15, 0.23, 0.58), (0.17, 0.06, 0.34), "M_LeatherDark")
        mb.box((side * 0.42, 0.02, 1.17), (0.15, 0.16, 0.08), "M_LeatherDark")
    mesh = mb.finish()
    rig = add_rig(mesh, HUMANOID_BONES)
    attach_actions(rig, "archer")
    return mesh


def scout_mesh() -> bpy.types.Object:
    mb = MeshBuilder("scout")
    # Horse body and legs.
    mb.blob((0, 0, 1.1), (0.55, 1.0, 0.48), "M_Leather")
    mb.blob((0, 0.08, 1.25), (0.4, 0.62, 0.42), "M_Wood")
    for x in (-0.34, 0.34):
        for y in (-0.5, 0.45):
            mb.box((x, y, 0.55), (0.17, 0.18, 1.05), "M_LeatherDark")
            mb.box((x, y + 0.06, 0.08), (0.2, 0.28, 0.16), "M_WoodDark")
    mb.box((0, 0.63, 1.62), (0.28, 0.38, 0.8), "M_Leather", rot=(-0.45, 0, 0))
    mb.box((0, 0.9, 1.98), (0.3, 0.6, 0.34), "M_Wood")
    mb.box((0, 1.16, 2.14), (0.24, 0.28, 0.24), "M_LeatherDark")
    for x in (-0.11, 0.11):
        mb.box((x, 1.05, 2.3), (0.06, 0.07, 0.2), "M_Wood", rot=(0, 0, x * 2))
    mb.box((0, 1.19, 1.98), (0.19, 0.1, 0.11), "M_Charcoal")
    mb.blob((0, -1.0, 1.1), (0.13, 0.32, 0.14), "M_Hair")
    # Harness and saddle.
    mb.box((0, 0.12, 1.53), (0.58, 0.7, 0.14), "M_LeatherDark")
    mb.box((0, 0.2, 1.4), (0.75, 0.9, 0.38), "M_Team")
    # Rider.
    mb.box((0, 0.15, 1.85), (0.32, 0.36, 0.5), "M_Team")
    mb.box((0, 0.15, 2.15), (0.4, 0.32, 0.26), "M_TeamDark" if "M_TeamDark" in MAT_INDEX else "M_LeatherDark")
    for side in (-1, 1):
        mb.box((side * 0.24, 0.06, 1.8), (0.14, 0.16, 0.45), "M_Team", rot=(0, 0, side * 0.2))
        mb.box((side * 0.38, -0.02, 1.82), (0.12, 0.15, 0.2), "M_Skin")
        mb.box((side * 0.24, 0.02, 1.55), (0.15, 0.18, 0.5), "M_LeatherDark")
    mb.blob((0, 0.15, 2.48), (0.24, 0.26, 0.24), "M_Skin")
    mb.cylinder((0, 0.15, 2.65), 0.27, 0.2, "M_Metal", 8)
    mb.box((0, 0.15, 2.55), (0.07, 0.06, 0.2), "M_MetalDark")
    mb.cone((0, 0.15, 2.87), 0.18, 0.26, "M_Team", 6)
    mb.cylinder((-0.35, 0.15, 2.2), 0.03, 2.5, "M_WoodDark", 5, (0, 0, 0.1))
    mb.box((-0.18, 0.15, 3.05), (0.75, 0.04, 0.6), "M_Team")
    mb.box((-0.35, 0.15, 2.1), (0.5, 0.05, 0.05), "M_Gold", rot=(0, 0, 0.1))
    mb.box((0, -1.14, 1.1), (0.24, 0.2, 0.4), "M_Hair")
    for side in (-1, 1):
        mb.box((side * 0.34, 0.08, 0.18), (0.21, 0.28, 0.05), "M_LeatherDark")
    mb.box((0, 0.42, 1.4), (0.62, 0.3, 0.08), "M_Gold")
    mesh = mb.finish()
    rig = add_rig(mesh, HORSE_BONES)
    attach_actions(rig, "scout")
    return mesh


# ───────────────────────────────────────── Animation ─────────────────────────────────────────

def reset_pose(arm_obj: bpy.types.Object):
    for bone in arm_obj.pose.bones:
        bone.rotation_mode = "XYZ"
        bone.rotation_euler = (0, 0, 0)
        bone.location = (0, 0, 0)
        bone.scale = (1, 1, 1)


def make_action(arm_obj: bpy.types.Object, name: str, keys: list[tuple[int, dict[str, tuple]]], end_frame: int):
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = None
    reset_pose(arm_obj)
    bpy.context.scene.frame_set(1)
    for frame, pose in keys:
        bpy.context.scene.frame_set(frame)
        for bone_name, values in pose.items():
            bone = arm_obj.pose.bones.get(bone_name)
            if not bone:
                continue
            if "rotation" in values:
                bone.rotation_mode = "XYZ"
                bone.rotation_euler = values["rotation"]
                bone.keyframe_insert(data_path="rotation_euler", frame=frame)
            if "location" in values:
                bone.location = values["location"]
                bone.keyframe_insert(data_path="location", frame=frame)
    action = arm_obj.animation_data.action
    if action:
        action.name = name
        action.use_fake_user = True
        try:
            action.frame_end = end_frame
        except Exception:
            pass
    arm_obj.animation_data.action = None
    reset_pose(arm_obj)


def attach_actions(arm_obj: bpy.types.Object, asset: str) -> None:
    stride = 1.0 if asset != "scout" else 1.35
    make_action(
        arm_obj,
        "Idle",
        [
            (1, {"spine": {"rotation": (0.02, 0, 0)}}),
            (20, {"spine": {"rotation": (-0.02, 0, 0)}, "head": {"rotation": (0.03, 0, 0)}}),
            (40, {"spine": {"rotation": (0.02, 0, 0)}}),
        ],
        40,
    )
    make_action(
        arm_obj,
        "Walk",
        [
            (1, {"leg.L": {"rotation": (0.55 * stride, 0, 0)}, "leg.R": {"rotation": (-0.55 * stride, 0, 0)}, "arm.L": {"rotation": (-0.35, 0, 0)}, "arm.R": {"rotation": (0.35, 0, 0)}}),
            (7, {"leg.L": {"rotation": (-0.55 * stride, 0, 0)}, "leg.R": {"rotation": (0.55 * stride, 0, 0)}, "arm.L": {"rotation": (0.35, 0, 0)}, "arm.R": {"rotation": (-0.35, 0, 0)}}),
            (14, {"leg.L": {"rotation": (0.55 * stride, 0, 0)}, "leg.R": {"rotation": (-0.55 * stride, 0, 0)}, "arm.L": {"rotation": (-0.35, 0, 0)}, "arm.R": {"rotation": (0.35, 0, 0)}}),
        ],
        18,
    )
    make_action(
        arm_obj,
        "Work",
        [
            (1, {"arm.R": {"rotation": (-1.0, 0, 0)}, "spine": {"rotation": (0.12, 0, 0)}}),
            (6, {"arm.R": {"rotation": (0.35, 0, 0)}, "spine": {"rotation": (-0.08, 0, 0)}}),
            (11, {"arm.R": {"rotation": (-1.0, 0, 0)}, "spine": {"rotation": (0.12, 0, 0)}}),
            (16, {"arm.R": {"rotation": (0.2, 0, 0)}}),
        ],
        20,
    )
    make_action(
        arm_obj,
        "Attack",
        [
            (1, {"arm.R": {"rotation": (-0.2, 0, 0)}, "spine": {"rotation": (0.05, 0, 0)}}),
            (5, {"arm.R": {"rotation": (-1.7, 0, 0)}, "spine": {"rotation": (0.22, 0, 0.15)}}),
            (9, {"arm.R": {"rotation": (0.5, 0, 0)}, "spine": {"rotation": (-0.14, 0, -0.12)}}),
            (16, {"arm.R": {"rotation": (-0.15, 0, 0)}}),
        ],
        18,
    )
    make_action(
        arm_obj,
        "Death",
        [
            (1, {"root": {"rotation": (0, 0, 0), "location": (0, 0, 0)}}),
            (10, {"root": {"rotation": (-0.7, 0.2, 0), "location": (0, 0, -0.1)}}),
            (24, {"root": {"rotation": (-1.5, 0.2, 0), "location": (0, 0, -0.45)}}),
        ],
        28,
    )
    # Leave Idle active for viewport preview.
    idle = bpy.data.actions.get("Idle")
    if idle:
        arm_obj.animation_data_create()
        arm_obj.animation_data.action = idle


# ───────────────────────────────────────── Export ─────────────────────────────────────────

def export_options(animation: bool) -> dict:
    options = {
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": False,
        "export_yup": True,
        "export_animations": animation,
        "export_cameras": False,
        "export_lights": False,
        "export_extras": True,
        "export_draco_mesh_compression_enable": not ARGS.no_draco,
        "export_draco_mesh_compression_level": 6,
        "export_image_format": "WEBP",
        "export_image_quality": 82,
        "export_texcoords": True,
        "export_normals": True,
        "export_anim_slide_to_zero": True,
        "export_animation_mode": "ACTIONS",
    }
    rna = bpy.ops.export_scene.gltf.get_rna_type().properties
    filtered = {}
    for key, value in options.items():
        prop = rna.get(key)
        if not prop:
            continue
        if key == "export_image_format":
            identifiers = [item.identifier for item in prop.enum_items]
            if value not in identifiers:
                value = identifiers[0]
        filtered[key] = value
    return filtered


def select_only(objects: list[bpy.types.Object]):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.hide_set(False)
        obj.hide_viewport = False
        obj.select_set(True)
    if objects:
        bpy.context.view_layer.objects.active = objects[0]


def export_glb(key: str, objects: list[bpy.types.Object], animation: bool) -> int:
    filepath = os.path.join(OUT_DIR, f"{key}.glb")
    select_only(objects)
    bpy.context.scene.frame_set(1)
    options = export_options(animation)
    try:
        bpy.ops.export_scene.gltf(filepath=filepath, **options)
    except Exception as exc:
        print(f"[export] first attempt failed for {key}: {exc}; retrying without Draco/WebP")
        options["export_draco_mesh_compression_enable"] = False
        options["export_image_format"] = "AUTO"
        bpy.ops.export_scene.gltf(filepath=filepath, **options)
    triangles = 0
    for obj in objects:
        if obj.type == "MESH":
            mesh = obj.data
            triangles += sum(max(1, len(p.vertices) - 2) for p in mesh.polygons)
    size = os.path.getsize(filepath) if os.path.exists(filepath) else 0
    print(f"  ✓ {key:<30} {triangles:5d} tris  {size/1024:7.1f} KB")
    return triangles


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [
        item.identifier for item in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items
    ] else "BLENDER_EEVEE"
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    scene.frame_start = 1
    scene.frame_end = 40
    bpy.context.preferences.filepaths.save_version = 0


def main():
    reset_scene()
    print("═" * 78)
    print("  Crown & Keep — procedural asset pack")
    print(f"  Blender {bpy.app.version_string} · output {OUT_DIR}")
    print("═" * 78)
    base_img, orm_img = build_atlas()
    create_materials(base_img, orm_img)

    only = {item.strip() for item in ARGS.only.split(",") if item.strip()}
    manifest_assets: list[dict] = []
    all_objects: list[bpy.types.Object] = []

    def wanted(key: str) -> bool:
        return not only or key in only

    print("\nUnits")
    unit_builders = {
        "villager": villager_mesh,
        "militia": militia_mesh,
        "spearman": spearman_mesh,
        "archer": archer_mesh,
        "scout": scout_mesh,
    }
    for key, builder in unit_builders.items():
        if not wanted(key):
            continue
        mesh = builder()
        arm = bpy.data.objects.get(f"{key}_rig")
        objects = [mesh] + ([arm] if arm else [])
        triangles = export_glb(key, objects, animation=True)
        manifest_assets.append({"key": key, "file": f"{key}.glb", "triangles": triangles, "category": "unit"})
        all_objects.extend(objects)
        # Each exported GLB should contain exactly this unit's five clean clips.
        if arm and arm.animation_data:
            arm.animation_data.action = None
        for action in list(bpy.data.actions):
            action.use_fake_user = False
            try:
                bpy.data.actions.remove(action)
            except Exception:
                pass

    print("\nBuildings")
    for kind in BUILDING_SIZES:
        stages = build_building_stages(kind)
        for obj in stages:
            key = obj.name
            if not wanted(key):
                continue
            triangles = export_glb(key, [obj], animation=False)
            manifest_assets.append(
                {
                    "key": key,
                    "file": f"{key}.glb",
                    "triangles": triangles,
                    "category": "building",
                    "stage": key.split("_")[-1],
                    "footprint": obj.get("grid_footprint", 0),
                }
            )
            all_objects.append(obj)

    print("\nEnvironment")
    prop_builders = {
        "tree_pine": tree_pine,
        "tree_oak": tree_oak,
        "berry": berry_bush,
        "gold": gold_mine,
        "stone": stone_quarry,
        "agebanner": age_banner,
    }
    for key, builder in prop_builders.items():
        if not wanted(key):
            continue
        obj = builder()
        triangles = export_glb(key, [obj], animation=False)
        manifest_assets.append({"key": key, "file": f"{key}.glb", "triangles": triangles, "category": "prop"})
        all_objects.append(obj)

    manifest = {
        "name": "Crown & Keep — Starter Medieval Pack",
        "generator": "blender/generate_pack.py",
        "blenderVersion": bpy.app.version_string,
        "atlas": {
            "baseColor": "atlas_basecolor.png",
            "orm": "atlas_orm.png",
            "size": ATLAS_SIZE,
            "packedChannels": "R=AO, G=Roughness, B=Metallic",
        },
        "teamColorMaterial": "M_Team",
        "forwardAxis": "-Z after glTF conversion",
        "origin": "ground center",
        "assets": sorted(manifest_assets, key=lambda item: item["key"]),
    }
    with open(os.path.join(OUT_DIR, "manifest.json"), "w", encoding="utf-8") as handle:
        json.dump(manifest, handle, indent=2)
    if ARGS.preview:
        preview_path = os.path.join(OUT_DIR, "crown-and-keep-pack.blend")
        bpy.ops.wm.save_as_mainfile(filepath=preview_path)
        print(f"[preview] saved {preview_path}")

    total_tris = sum(item["triangles"] for item in manifest_assets)
    print("\n" + "═" * 78)
    print(f"  Exported {len(manifest_assets)} assets · {total_tris:,} triangles")
    print(f"  Manifest: {os.path.join(OUT_DIR, 'manifest.json')}")
    print(f"  Completed in {time.time() - START:.1f}s")
    print("═" * 78)


if __name__ == "__main__":
    main()

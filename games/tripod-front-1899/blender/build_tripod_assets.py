import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
GLB_DIR = os.path.join(ROOT_DIR, "public", "models")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(
    name,
    rgba,
    metallic=0.2,
    roughness=0.45,
    emission_rgba=None,
    emission_strength=0.0,
    coat=0.0,
):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    if not getattr(mat, "use_nodes", True):
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if coat > 0 and "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = coat
        if emission_rgba and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_rgba
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def create_materials():
    return {
        "brass": make_mat("MAT_Brass", (0.86, 0.62, 0.21, 1.0), metallic=0.90, roughness=0.24, coat=0.2),
        "brass_dark": make_mat("MAT_BrassDark", (0.52, 0.36, 0.14, 1.0), metallic=0.84, roughness=0.38),
        "copper": make_mat("MAT_Copper", (0.76, 0.36, 0.18, 1.0), metallic=0.88, roughness=0.26),
        "iron": make_mat("MAT_Iron", (0.19, 0.22, 0.26, 1.0), metallic=0.78, roughness=0.42),
        "steel": make_mat("MAT_Steel", (0.42, 0.46, 0.52, 1.0), metallic=0.86, roughness=0.28),
        "khaki": make_mat("MAT_Khaki", (0.58, 0.49, 0.34, 1.0), metallic=0.04, roughness=0.84),
        "navy": make_mat("MAT_Navy", (0.12, 0.20, 0.32, 1.0), metallic=0.10, roughness=0.68),
        "canvas": make_mat("MAT_Canvas", (0.76, 0.69, 0.54, 1.0), metallic=0.02, roughness=0.86),
        "oak": make_mat("MAT_Oak", (0.28, 0.16, 0.09, 1.0), metallic=0.05, roughness=0.72),
        "stone": make_mat("MAT_Stone", (0.46, 0.43, 0.39, 1.0), metallic=0.04, roughness=0.86),
        "stone_dark": make_mat("MAT_StoneDark", (0.26, 0.25, 0.24, 1.0), metallic=0.06, roughness=0.88),
        "brick": make_mat("MAT_Brick", (0.52, 0.24, 0.18, 1.0), metallic=0.02, roughness=0.88),
        "slate": make_mat("MAT_Slate", (0.20, 0.23, 0.28, 1.0), metallic=0.08, roughness=0.65),
        "foliage": make_mat("MAT_Foliage", (0.15, 0.28, 0.14, 1.0), metallic=0.02, roughness=0.85),
        "sandbag": make_mat("MAT_Sandbag", (0.62, 0.54, 0.38, 1.0), metallic=0.0, roughness=0.92),
        "bronze": make_mat("MAT_MartianBronze", (0.58, 0.20, 0.14, 1.0), metallic=0.86, roughness=0.26, coat=0.25),
        "obsidian": make_mat("MAT_MartianObsidian", (0.14, 0.09, 0.10, 1.0), metallic=0.65, roughness=0.24, coat=0.35),
        "weed": make_mat(
            "MAT_RedWeed",
            (0.65, 0.08, 0.10, 1.0),
            metallic=0.08,
            roughness=0.52,
            emission_rgba=(0.75, 0.08, 0.06, 1.0),
            emission_strength=0.65,
        ),
        "glow_blue": make_mat(
            "MAT_AetherBlue",
            (0.22, 0.78, 1.0, 1.0),
            metallic=0.08,
            roughness=0.14,
            emission_rgba=(0.20, 0.76, 1.0, 1.0),
            emission_strength=2.8,
        ),
        "glow_red": make_mat(
            "MAT_HeatCrimson",
            (1.0, 0.32, 0.10, 1.0),
            metallic=0.08,
            roughness=0.14,
            emission_rgba=(1.0, 0.28, 0.08, 1.0),
            emission_strength=3.2,
        ),
        "glow_green": make_mat(
            "MAT_PlasmaEmerald",
            (0.18, 0.96, 0.56, 1.0),
            metallic=0.08,
            roughness=0.14,
            emission_rgba=(0.15, 0.95, 0.52, 1.0),
            emission_strength=2.8,
        ),
        "glow_lamp": make_mat(
            "MAT_GasLamp",
            (1.0, 0.86, 0.48, 1.0),
            metallic=0.05,
            roughness=0.18,
            emission_rgba=(1.0, 0.80, 0.38, 1.0),
            emission_strength=2.4,
        ),
    }


class AssetBuilder:
    """Builds a single multi-material mesh object with clean local origin (0,0,0), Z-up, +Y forward."""

    def __init__(self, name, mats):
        self.name = name
        self.mats = mats
        self.bm = bmesh.new()
        self.mat_slots = []
        self.mat_index = {}

    def _slot(self, mat_key):
        if mat_key not in self.mat_index:
            self.mat_index[mat_key] = len(self.mat_slots)
            self.mat_slots.append(self.mats[mat_key])
        return self.mat_index[mat_key]

    def _apply_xform(self, verts, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        mat_s = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
        mat_r = Euler(rot, "XYZ").to_matrix().to_4x4()
        mat_t = Matrix.Translation(Vector(loc))
        m = mat_t @ mat_r @ mat_s
        bmesh.ops.transform(self.bm, matrix=m, verts=verts)

    def _assign_faces(self, verts, mat_key, smooth=False):
        slot = self._slot(mat_key)
        vset = set(verts)
        for f in self.bm.faces:
            if all(v in vset for v in f.verts):
                f.material_index = slot
                f.smooth = smooth

    def add_box(self, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), mat="iron", bevel=0.0, smooth=False):
        ret = bmesh.ops.create_cube(self.bm, size=1.0)
        verts = ret["verts"]
        self._apply_xform(verts, loc=(0, 0, 0), rot=(0, 0, 0), scale=size)
        if bevel > 0:
            vset = set(verts)
            edges = [e for e in self.bm.edges if e.verts[0] in vset and e.verts[1] in vset]
            bev = bmesh.ops.bevel(
                self.bm,
                geom=edges,
                offset=bevel,
                segments=1,
                affect="EDGES",
                clamp_overlap=True,
            )
            verts = [v for v in (set(verts) | set(bev["verts"])) if v.is_valid]
        self._apply_xform(verts, loc=loc, rot=rot)
        self._assign_faces(verts, mat, smooth=smooth)

    def add_cyl(
        self,
        r1=0.5,
        r2=0.5,
        depth=1.0,
        segs=12,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        scale=(1, 1, 1),
        mat="brass",
        smooth=True,
    ):
        ret = bmesh.ops.create_cone(
            self.bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r1,
            radius2=r2,
            depth=depth,
        )
        verts = ret["verts"]
        self._apply_xform(verts, loc=loc, rot=rot, scale=scale)
        self._assign_faces(verts, mat, smooth=smooth)

    def add_sphere(
        self,
        radius=0.5,
        u_segs=14,
        v_segs=10,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        scale=(1, 1, 1),
        mat="bronze",
        smooth=True,
    ):
        ret = bmesh.ops.create_uvsphere(self.bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
        verts = ret["verts"]
        self._apply_xform(verts, loc=loc, rot=rot, scale=scale)
        self._assign_faces(verts, mat, smooth=smooth)

    def add_icosphere(
        self,
        radius=0.5,
        subdiv=1,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        scale=(1, 1, 1),
        mat="weed",
        smooth=False,
    ):
        ret = bmesh.ops.create_icosphere(self.bm, subdivisions=subdiv, radius=radius)
        verts = ret["verts"]
        self._apply_xform(verts, loc=loc, rot=rot, scale=scale)
        self._assign_faces(verts, mat, smooth=smooth)

    def add_torus(
        self,
        major_r=0.5,
        minor_r=0.08,
        major_segs=18,
        minor_segs=8,
        loc=(0, 0, 0),
        rot=(0, 0, 0),
        scale=(1, 1, 1),
        mat="brass",
        smooth=True,
    ):
        verts = []
        rings = []
        for i in range(major_segs):
            theta = (i / major_segs) * math.tau
            ct, st = math.cos(theta), math.sin(theta)
            ring = []
            for j in range(minor_segs):
                phi = (j / minor_segs) * math.tau
                cp, sp = math.cos(phi), math.sin(phi)
                r = major_r + minor_r * cp
                v = self.bm.verts.new((r * ct, r * st, minor_r * sp))
                ring.append(v)
                verts.append(v)
            rings.append(ring)
        slot = self._slot(mat)
        for i in range(major_segs):
            r_cur = rings[i]
            r_nxt = rings[(i + 1) % major_segs]
            for j in range(minor_segs):
                jn = (j + 1) % minor_segs
                f = self.bm.faces.new((r_cur[j], r_nxt[j], r_nxt[jn], r_cur[jn]))
                f.material_index = slot
                f.smooth = smooth
        self._apply_xform(verts, loc=loc, rot=rot, scale=scale)

    def add_octahedron(self, radius=0.5, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), mat="bronze"):
        # Clean diamond / obelisk crystal
        top = self.bm.verts.new((0, 0, radius))
        bot = self.bm.verts.new((0, 0, -radius))
        ring = [
            self.bm.verts.new((radius * 0.72, 0, 0)),
            self.bm.verts.new((0, radius * 0.72, 0)),
            self.bm.verts.new((-radius * 0.72, 0, 0)),
            self.bm.verts.new((0, -radius * 0.72, 0)),
        ]
        verts = [top, bot] + ring
        slot = self._slot(mat)
        for i in range(4):
            inext = (i + 1) % 4
            f1 = self.bm.faces.new((ring[i], ring[inext], top))
            f2 = self.bm.faces.new((ring[inext], ring[i], bot))
            f1.material_index = slot
            f2.material_index = slot
            f1.smooth = False
            f2.smooth = False
        self._apply_xform(verts, loc=loc, rot=rot, scale=scale)

    def finalize(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        mesh = bpy.data.meshes.new(self.name + "_Mesh")
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in self.mat_slots:
            mesh.materials.append(m)
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


# ==============================================================================
# MARTIAN MINIATURES (facing +Y in Blender -> -Z forward in Three.js)
# ==============================================================================

def build_tripod_apex_hood(mats):
    b = AssetBuilder("Tripod_Apex_Hood", mats)
    # Sculpted armored Wellsian dome carapace
    b.add_sphere(0.48, 18, 12, loc=(0, 0, 0.08), scale=(1.12, 1.18, 0.76), mat="bronze", smooth=True)
    # Upper armor crown ridge + fluted vents
    b.add_cyl(0.32, 0.14, 0.24, segs=12, loc=(0, -0.04, 0.42), mat="obsidian", smooth=False)
    b.add_box((0.10, 0.48, 0.26), loc=(0, -0.06, 0.50), mat="brass", bevel=0.02)
    # Riveted brass collar ring
    b.add_torus(0.50, 0.065, 20, 8, loc=(0, 0, -0.10), mat="brass")
    for i in range(8):
        a = (i / 8.0) * math.tau
        b.add_sphere(0.04, 6, 4, loc=(math.cos(a) * 0.52, math.sin(a) * 0.52, -0.10), mat="copper")
    # Armored underside chassis + 3 hip ball-sockets
    b.add_cyl(0.38, 0.44, 0.24, segs=12, loc=(0, 0, -0.22), mat="obsidian", smooth=True)
    for i in range(3):
        a = (i / 3.0) * math.tau
        b.add_sphere(0.11, 8, 6, loc=(math.sin(a) * 0.35, math.cos(a) * 0.35, -0.20), mat="brass")
    # Forward Heat-Ray cowl & blazing crimson lens (+Y forward)
    b.add_cyl(0.22, 0.18, 0.28, segs=12, loc=(0, 0.48, 0.05), rot=(math.pi * 0.5, 0, 0), mat="brass", smooth=True)
    b.add_torus(0.19, 0.035, 14, 6, loc=(0, 0.60, 0.05), rot=(math.pi * 0.5, 0, 0), mat="copper")
    b.add_sphere(0.16, 12, 8, loc=(0, 0.58, 0.05), scale=(1.0, 0.65, 1.0), mat="glow_red", smooth=True)
    # Side thermal radiator fins
    for sx in (-1, 1):
        b.add_box((0.10, 0.34, 0.18), loc=(sx * 0.48, -0.05, 0.12), rot=(0, sx * 0.35, 0), mat="copper", bevel=0.02)
        b.add_cyl(0.05, 0.04, 0.24, segs=8, loc=(sx * 0.28, 0.32, 0.16), rot=(math.pi * 0.48, 0, -sx * 0.25), mat="glow_red")
    return b.finalize()


def build_tripod_scout_hood(mats):
    b = AssetBuilder("Tripod_Scout_Hood", mats)
    # Sleek angular recon carapace
    b.add_sphere(0.38, 14, 10, loc=(0, 0.04, 0.05), scale=(0.95, 1.32, 0.66), mat="iron", smooth=True)
    b.add_box((0.26, 0.52, 0.14), loc=(0, -0.04, 0.26), mat="bronze", bevel=0.03)
    b.add_torus(0.36, 0.048, 16, 6, loc=(0, 0, -0.10), mat="brass")
    # Twin crimson optic lenses facing +Y
    for sx in (-0.12, 0.12):
        b.add_cyl(0.09, 0.07, 0.18, segs=10, loc=(sx, 0.44, 0.05), rot=(math.pi * 0.5, 0, 0), mat="brass")
        b.add_sphere(0.07, 8, 6, loc=(sx, 0.52, 0.05), mat="glow_red")
    # Swept rear sensor antennae
    for sx in (-0.16, 0.16):
        b.add_cyl(0.025, 0.012, 0.48, segs=6, loc=(sx, -0.28, 0.32), rot=(-0.55, sx * 0.5, 0), mat="brass")
    return b.finalize()


def build_tripod_harvester_hood(mats):
    b = AssetBuilder("Tripod_Harvester_Hood", mats)
    # Industrial bronze hood
    b.add_cyl(0.46, 0.34, 0.36, segs=8, loc=(0, 0, 0.12), mat="bronze", smooth=False)
    b.add_sphere(0.34, 12, 8, loc=(0, 0, 0.30), scale=(1.0, 1.0, 0.55), mat="copper", smooth=True)
    b.add_torus(0.46, 0.055, 16, 6, loc=(0, 0, -0.06), mat="iron")
    # Wide amber-crimson scanner slit (+Y)
    b.add_box((0.36, 0.16, 0.10), loc=(0, 0.42, 0.14), mat="glow_red", bevel=0.02)
    # Hanging specimen cage under chassis
    b.add_torus(0.28, 0.03, 12, 6, loc=(0, 0, -0.24), mat="iron")
    b.add_torus(0.24, 0.03, 12, 6, loc=(0, 0, -0.58), mat="iron")
    for i in range(6):
        a = (i / 6.0) * math.tau
        b.add_cyl(0.022, 0.022, 0.36, segs=6, loc=(math.cos(a) * 0.25, math.sin(a) * 0.25, -0.41), mat="steel")
    # Glowing core inside cage
    b.add_sphere(0.14, 8, 6, loc=(0, 0, -0.40), mat="glow_red")
    # Twin articulated pincer arms facing +Y
    for sx in (-1, 1):
        b.add_cyl(0.04, 0.03, 0.42, segs=6, loc=(sx * 0.30, 0.28, -0.18), rot=(1.05, 0, -sx * 0.35), mat="brass")
    return b.finalize()


def build_tripod_legs(mats):
    # Upper leg: origin at hip (0,0,0), extends to Z = -1.0
    bu = AssetBuilder("Tripod_Leg_Upper", mats)
    bu.add_sphere(0.11, 8, 6, loc=(0, 0, 0), mat="iron")
    bu.add_cyl(0.065, 0.085, 0.96, segs=8, loc=(0, 0, -0.50), mat="brass", smooth=True)
    # Armored hydraulic guard plate along outer side
    bu.add_box((0.12, 0.11, 0.56), loc=(0, 0.04, -0.46), mat="bronze", bevel=0.02)
    bu.add_torus(0.088, 0.024, 10, 6, loc=(0, 0, -0.22), mat="copper")
    bu.add_torus(0.080, 0.024, 10, 6, loc=(0, 0, -0.78), mat="copper")
    bu.finalize()

    # Lower leg: origin at knee (0,0,0), extends to Z = -1.0 with clawed footpad
    bl = AssetBuilder("Tripod_Leg_Lower", mats)
    bl.add_sphere(0.12, 10, 8, loc=(0, 0, 0), mat="brass")
    bl.add_cyl(0.038, 0.072, 0.94, segs=8, loc=(0, 0, -0.48), mat="bronze", smooth=True)
    bl.add_torus(0.075, 0.022, 10, 6, loc=(0, 0, -0.35), mat="iron")
    # Tri-claw armored footpad at Z = -0.96
    bl.add_cyl(0.14, 0.07, 0.09, segs=6, loc=(0, 0, -0.96), mat="obsidian", smooth=False)
    for i in range(3):
        a = (i / 3.0) * math.tau
        bl.add_box((0.05, 0.14, 0.05), loc=(math.sin(a) * 0.10, math.cos(a) * 0.10, -0.98), rot=(0, 0, -a), mat="brass")
    bl.finalize()


def build_martian_mite(mats):
    b = AssetBuilder("Martian_Mite", mats)
    # Compact arachnid probe drone
    b.add_sphere(0.22, 10, 8, loc=(0, -0.02, 0.24), scale=(1.1, 1.25, 0.72), mat="bronze", smooth=True)
    b.add_sphere(0.11, 8, 6, loc=(0, 0.22, 0.24), mat="glow_red")
    b.add_box((0.12, 0.24, 0.08), loc=(0, -0.04, 0.37), mat="brass", bevel=0.015)
    # 4 splayed mechanical legs
    for sx in (-1, 1):
        for sy in (-0.12, 0.12):
            b.add_cyl(0.028, 0.016, 0.34, segs=6, loc=(sx * 0.22, sy, 0.14), rot=(sy * 1.4, -sx * 0.65, 0), mat="obsidian")
    return b.finalize()


def build_martian_skimmer(mats):
    b = AssetBuilder("Martian_Skimmer", mats)
    # Flying saucer craft centered at Z = 0 (renderer sets hover altitude)
    b.add_cyl(0.62, 0.44, 0.16, segs=16, loc=(0, 0, 0.04), mat="bronze", smooth=True)
    b.add_cyl(0.44, 0.62, 0.12, segs=16, loc=(0, 0, -0.08), mat="obsidian", smooth=True)
    b.add_torus(0.58, 0.045, 20, 6, loc=(0, 0, 0.0), mat="brass")
    # Emerald plasma propulsion ring underneath
    b.add_torus(0.32, 0.055, 16, 6, loc=(0, 0, -0.14), mat="glow_green")
    # Upper cupola dome + forward plasma cannon (+Y)
    b.add_sphere(0.24, 12, 8, loc=(0, 0.02, 0.14), scale=(1.0, 1.15, 0.72), mat="glow_green", smooth=True)
    b.add_cyl(0.05, 0.035, 0.36, segs=8, loc=(0, 0.56, -0.02), rot=(math.pi * 0.5, 0, 0), mat="brass")
    return b.finalize()


def build_martian_monolith(mats):
    b = AssetBuilder("Martian_Monolith", mats)
    # Floating Martian Eclipse Obelisk
    b.add_octahedron(0.62, loc=(0, 0, 0.15), scale=(0.75, 0.75, 1.75), mat="obsidian")
    b.add_octahedron(0.45, loc=(0, 0, 0.15), scale=(0.95, 0.95, 1.15), mat="bronze")
    # Glowing crimson eclipse core + orbiting brass gyroscope rings
    b.add_sphere(0.24, 12, 8, loc=(0, 0, 0.15), mat="glow_red")
    b.add_torus(0.56, 0.042, 20, 6, loc=(0, 0, 0.15), rot=(0.45, 0.35, 0), mat="brass")
    b.add_torus(0.46, 0.032, 18, 6, loc=(0, 0, 0.15), rot=(-0.55, -0.25, 0.4), mat="copper")
    return b.finalize()


def build_martian_red_weed(mats):
    b = AssetBuilder("Martian_RedWeed", mats)
    # Scorched rock base mound
    b.add_icosphere(0.64, subdiv=1, loc=(0, 0, 0.14), scale=(1.2, 1.2, 0.38), mat="stone_dark")
    # Organic Martian crimson tendril cluster + pulsing spore bulbs
    b.add_sphere(0.26, 10, 8, loc=(0, 0, 0.36), scale=(1.0, 1.0, 1.2), mat="weed", smooth=True)
    for i in range(6):
        a = (i / 6.0) * math.tau
        r = 0.34
        b.add_cyl(0.07, 0.03, 0.52, segs=6, loc=(math.cos(a) * r, math.sin(a) * r, 0.32), rot=(math.sin(a) * 0.55, -math.cos(a) * 0.55, 0), mat="weed")
        b.add_sphere(0.11, 8, 6, loc=(math.cos(a) * (r + 0.10), math.sin(a) * (r + 0.10), 0.56), mat="glow_red")
    return b.finalize()


def build_martian_prism_pylon(mats):
    b = AssetBuilder("Martian_PrismPylon", mats)
    # Tri-fin bronze spire base
    b.add_cyl(0.62, 0.42, 0.32, segs=6, loc=(0, 0, 0.16), mat="obsidian", smooth=False)
    b.add_cyl(0.32, 0.18, 0.85, segs=6, loc=(0, 0, 0.70), mat="bronze", smooth=False)
    for i in range(3):
        a = (i / 3.0) * math.tau
        b.add_box((0.12, 0.36, 0.92), loc=(math.sin(a) * 0.36, math.cos(a) * 0.36, 0.58), rot=(0, 0, -a), mat="copper", bevel=0.02)
    # Gyroscopic brass focusing ring + floating crimson prism crystal
    b.add_torus(0.36, 0.04, 16, 6, loc=(0, 0, 1.38), rot=(math.pi * 0.5, 0, 0), mat="brass")
    b.add_octahedron(0.26, loc=(0, 0, 1.38), scale=(0.8, 0.8, 1.35), mat="glow_red")
    return b.finalize()


def build_martian_bastion(mats):
    b = AssetBuilder("Bastion_Martian", mats)
    # Heavy scorched hexagonal crater base
    b.add_cyl(1.18, 0.98, 0.28, segs=6, loc=(0, 0, 0.14), mat="stone_dark", smooth=False)
    # Armored Martian spire
    b.add_cyl(0.92, 0.42, 1.38, segs=6, loc=(0, 0, 0.94), mat="bronze", smooth=False)
    # 6 radial buttress fins
    for i in range(6):
        a = (i / 6.0) * math.tau
        b.add_box((0.14, 0.42, 1.05), loc=(math.sin(a) * 0.72, math.cos(a) * 0.72, 0.72), rot=(0.22, 0, -a), mat="obsidian", bevel=0.02)
    # Copper energy collars
    b.add_torus(0.68, 0.06, 18, 6, loc=(0, 0, 0.98), mat="brass")
    b.add_torus(0.46, 0.055, 16, 6, loc=(0, 0, 1.54), mat="copper")
    # Blazing crimson apex Heat-Ray orb
    b.add_sphere(0.30, 14, 10, loc=(0, 0, 1.88), mat="glow_red", smooth=True)
    return b.finalize()


def build_martian_citadel(mats):
    b = AssetBuilder("Citadel_Martian", mats)
    # Monumental Primrose Hill Crater Command Spire
    b.add_cyl(1.62, 1.38, 0.34, segs=8, loc=(0, 0, 0.17), mat="stone_dark", smooth=False)
    b.add_cyl(1.26, 0.56, 2.05, segs=6, loc=(0, 0, 1.32), mat="bronze", smooth=False)
    # Three massive armored buttress legs gripping the crater
    for i in range(3):
        a = (i / 3.0) * math.tau + 0.3
        b.add_box((0.26, 0.65, 1.80), loc=(math.sin(a) * 1.08, math.cos(a) * 1.08, 1.05), rot=(0.28, 0, -a), mat="obsidian", bevel=0.03)
        b.add_sphere(0.18, 8, 6, loc=(math.sin(a) * 0.90, math.cos(a) * 0.90, 1.92), mat="brass")
    # Concentric thermal coils
    b.add_torus(1.02, 0.08, 20, 6, loc=(0, 0, 1.15), mat="brass")
    b.add_torus(0.76, 0.07, 18, 6, loc=(0, 0, 1.88), mat="copper")
    b.add_torus(0.54, 0.06, 16, 6, loc=(0, 0, 2.38), mat="brass")
    # Grand Apex Heat-Ray Crystal Core
    b.add_octahedron(0.44, loc=(0, 0, 2.82), scale=(0.95, 0.95, 1.35), mat="glow_red")
    return b.finalize()


# ==============================================================================
# ROYAL BRASS COALITION MINIATURES (facing +Y in Blender -> -Z forward in Three.js)
# ==============================================================================

def build_coalition_fusilier(mats):
    b = AssetBuilder("Coalition_Fusilier", mats)
    # Beveled miniature base disc
    b.add_cyl(0.28, 0.31, 0.06, segs=12, loc=(0, 0, 0.03), mat="brass_dark", smooth=False)
    # Boots & legs
    for sx in (-0.08, 0.08):
        b.add_cyl(0.055, 0.05, 0.30, segs=8, loc=(sx, 0, 0.21), mat="navy")
    # Greatcoat torso + brass breastplate + backpack
    b.add_cyl(0.16, 0.14, 0.34, segs=10, loc=(0, 0, 0.50), mat="khaki", smooth=True)
    b.add_box((0.20, 0.14, 0.22), loc=(0, 0.06, 0.54), mat="brass", bevel=0.02)
    b.add_box((0.18, 0.12, 0.22), loc=(0, -0.14, 0.54), mat="oak", bevel=0.02)
    # Head + Victorian pith helmet with brass spike
    b.add_sphere(0.11, 10, 8, loc=(0, 0, 0.77), mat="khaki")
    b.add_cyl(0.17, 0.12, 0.10, segs=10, loc=(0, 0.01, 0.85), mat="canvas", smooth=True)
    b.add_cyl(0.02, 0.005, 0.09, segs=6, loc=(0, 0, 0.94), mat="brass")
    # Long Lee-Metford rifle + steel bayonet aimed +Y
    b.add_box((0.05, 0.52, 0.06), loc=(0.14, 0.22, 0.56), mat="oak")
    b.add_cyl(0.022, 0.018, 0.42, segs=6, loc=(0.14, 0.48, 0.58), rot=(math.pi * 0.5, 0, 0), mat="steel")
    return b.finalize()


def build_coalition_hound(mats):
    b = AssetBuilder("Coalition_Hound", mats)
    # Clockwork brass boiler torso
    b.add_cyl(0.16, 0.15, 0.52, segs=10, loc=(0, 0, 0.36), rot=(math.pi * 0.5, 0, 0), mat="brass", smooth=True)
    b.add_torus(0.165, 0.028, 12, 6, loc=(0, 0.12, 0.36), rot=(math.pi * 0.5, 0, 0), mat="copper")
    b.add_torus(0.165, 0.028, 12, 6, loc=(0, -0.12, 0.36), rot=(math.pi * 0.5, 0, 0), mat="copper")
    # Dorsal wind-up brass cogwheel
    b.add_cyl(0.13, 0.13, 0.04, segs=10, loc=(0, -0.02, 0.52), rot=(0, math.pi * 0.5, 0), mat="brass_dark", smooth=False)
    # Angular armored hound head facing +Y + twin aether blue optic eyes
    b.add_box((0.18, 0.24, 0.16), loc=(0, 0.34, 0.44), mat="iron", bevel=0.02)
    b.add_box((0.12, 0.14, 0.09), loc=(0, 0.48, 0.40), mat="brass", bevel=0.015)
    for sx in (-0.05, 0.05):
        b.add_sphere(0.035, 6, 4, loc=(sx, 0.46, 0.48), mat="glow_blue")
    # 4 mechanical legs
    for sx in (-0.13, 0.13):
        for sy in (-0.18, 0.18):
            b.add_cyl(0.035, 0.026, 0.34, segs=6, loc=(sx, sy, 0.18), mat="iron")
    return b.finalize()


def build_coalition_lancer(mats):
    b = AssetBuilder("Coalition_Lancer", mats)
    # Armored clockwork steed / steam-tricycle chassis
    b.add_box((0.36, 0.78, 0.28), loc=(0, 0, 0.34), mat="iron", bevel=0.04)
    b.add_cyl(0.15, 0.14, 0.46, segs=10, loc=(0, 0.08, 0.48), rot=(math.pi * 0.5, 0, 0), mat="copper", smooth=True)
    # Front & rear spoked iron wheels
    for sy in (-0.28, 0.28):
        for sx in (-0.22, 0.22):
            b.add_cyl(0.16, 0.16, 0.07, segs=10, loc=(sx, sy, 0.16), rot=(0, math.pi * 0.5, 0), mat="brass_dark")
    # Rear brass steam funnel
    b.add_cyl(0.055, 0.045, 0.36, segs=8, loc=(0, -0.34, 0.60), mat="brass")
    # Armored Victorian rider + helmet
    b.add_cyl(0.14, 0.12, 0.30, segs=8, loc=(0, -0.04, 0.74), mat="navy")
    b.add_sphere(0.11, 8, 6, loc=(0, -0.02, 0.96), mat="brass")
    # Long couched steam-lance pointing +Y with glowing aether tip
    b.add_cyl(0.045, 0.012, 1.15, segs=8, loc=(0.20, 0.42, 0.72), rot=(math.pi * 0.5, 0, 0), mat="steel")
    b.add_sphere(0.05, 8, 6, loc=(0.20, 0.98, 0.72), mat="glow_blue")
    return b.finalize()


def build_coalition_landship(mats):
    b = AssetBuilder("Landship_Mk4", mats)
    # Iconic 1899 Mark-IV rhomboidal twin-track ironclad hull
    b.add_box((0.92, 1.44, 0.48), loc=(0, 0, 0.34), mat="iron", bevel=0.05)
    # Twin side caterpillar track sponsons
    for sx in (-0.56, 0.56):
        b.add_box((0.26, 1.62, 0.44), loc=(sx, 0, 0.24), mat="stone_dark", bevel=0.08)
        b.add_box((0.29, 1.24, 0.24), loc=(sx, 0, 0.28), mat="brass_dark", bevel=0.03)
        # Side sponson mini-barrels
        b.add_cyl(0.038, 0.032, 0.42, segs=8, loc=(sx * 1.12, 0.34, 0.34), rot=(math.pi * 0.5, 0, 0), mat="brass")
    # Sloped armored glacis prow facing +Y
    b.add_box((0.86, 0.36, 0.34), loc=(0, 0.72, 0.26), rot=(-0.45, 0, 0), mat="steel", bevel=0.03)
    # Rear twin brass boiler smokestacks
    for sx in (-0.24, 0.24):
        b.add_cyl(0.075, 0.065, 0.52, segs=10, loc=(sx, -0.52, 0.74), mat="copper")
        b.add_torus(0.075, 0.02, 10, 6, loc=(sx, -0.52, 0.98), mat="brass")
    # Rotating central brass dome turret + heavy rifled main cannon facing +Y
    b.add_cyl(0.38, 0.34, 0.30, segs=14, loc=(0, 0.04, 0.72), mat="brass", smooth=True)
    b.add_sphere(0.32, 12, 8, loc=(0, 0.04, 0.86), scale=(1.0, 1.0, 0.48), mat="brass", smooth=True)
    b.add_cyl(0.078, 0.062, 0.92, segs=10, loc=(0, 0.66, 0.76), rot=(math.pi * 0.5, 0, 0), mat="steel", smooth=True)
    b.add_torus(0.078, 0.022, 10, 6, loc=(0, 1.10, 0.76), rot=(math.pi * 0.5, 0, 0), mat="brass")
    # Forward aether headlamp
    b.add_sphere(0.07, 8, 6, loc=(0, 0.82, 0.44), mat="glow_blue")
    return b.finalize()


def build_coalition_zeppelin(mats):
    b = AssetBuilder("Zeppelin_Gunboat", mats)
    # Rigid Victorian cigar dirigible centered at Z = 0 (renderer sets altitude)
    b.add_sphere(0.46, 18, 12, loc=(0, 0, 0.26), scale=(0.82, 1.95, 0.80), mat="canvas", smooth=True)
    # Brass structural girth ribs around envelope
    for sy, rad in [(-0.48, 0.34), (0.0, 0.39), (0.48, 0.34)]:
        b.add_torus(rad, 0.026, 16, 6, loc=(0, sy, 0.26), rot=(math.pi * 0.5, 0, 0), mat="brass")
    # Brass nose cone (+Y) & cruciform tail stabilizer fins (-Y)
    b.add_cyl(0.14, 0.02, 0.22, segs=10, loc=(0, 0.94, 0.26), rot=(-math.pi * 0.5, 0, 0), mat="brass")
    b.add_box((0.76, 0.36, 0.04), loc=(0, -0.72, 0.26), mat="brass_dark", bevel=0.01)
    b.add_box((0.04, 0.36, 0.66), loc=(0, -0.72, 0.26), mat="brass_dark", bevel=0.01)
    # Suspended armored gunboat gondola + twin Gatling barrels (+Y)
    b.add_box((0.30, 0.92, 0.24), loc=(0, 0.02, -0.24), mat="iron", bevel=0.03)
    b.add_box((0.34, 0.64, 0.10), loc=(0, 0.02, -0.14), mat="brass", bevel=0.015)
    for sx in (-0.12, 0.12):
        b.add_cyl(0.026, 0.022, 0.36, segs=6, loc=(sx, 0.58, -0.26), rot=(math.pi * 0.5, 0, 0), mat="steel")
    # Twin side engine pods + glowing aether thrusters
    for sx in (-0.34, 0.34):
        b.add_cyl(0.08, 0.07, 0.32, segs=8, loc=(sx, -0.12, -0.18), rot=(math.pi * 0.5, 0, 0), mat="copper")
        b.add_sphere(0.065, 8, 6, loc=(sx, -0.30, -0.18), mat="glow_blue")
    return b.finalize()


def build_coalition_valkyrie(mats):
    b = AssetBuilder("Coalition_Valkyrie", mats)
    # Rocket-pack aerial trooper centered at Z = 0
    b.add_cyl(0.14, 0.12, 0.42, segs=10, loc=(0, 0, 0.0), mat="navy", smooth=True)
    b.add_sphere(0.11, 8, 6, loc=(0, 0.02, 0.28), mat="brass")
    # Swept brass-and-canvas glider wings
    for sx in (-1, 1):
        b.add_box((0.52, 0.22, 0.04), loc=(sx * 0.34, -0.06, 0.12), rot=(0, -sx * 0.18, -sx * 0.22), mat="canvas", bevel=0.01)
        b.add_box((0.54, 0.05, 0.05), loc=(sx * 0.34, 0.04, 0.12), rot=(0, -sx * 0.18, -sx * 0.22), mat="brass")
    # Twin glowing aether rocket pack nozzles (-Y)
    for sx in (-0.10, 0.10):
        b.add_cyl(0.06, 0.05, 0.28, segs=8, loc=(sx, -0.16, 0.04), mat="copper")
        b.add_sphere(0.055, 8, 6, loc=(sx, -0.16, -0.12), mat="glow_blue")
    # Anti-armor harpoon gun aimed +Y
    b.add_cyl(0.032, 0.018, 0.58, segs=6, loc=(0.14, 0.32, 0.02), rot=(math.pi * 0.5, 0, 0), mat="steel")
    return b.finalize()


def build_coalition_tesla_tower(mats):
    b = AssetBuilder("Coalition_TeslaTower", mats)
    # Stone & iron octagonal pedestal
    b.add_cyl(0.66, 0.54, 0.34, segs=8, loc=(0, 0, 0.17), mat="stone", smooth=False)
    b.add_cyl(0.42, 0.26, 0.65, segs=8, loc=(0, 0, 0.64), mat="iron", smooth=False)
    # Stacked copper induction coil rings
    for z, r in [(0.62, 0.38), (0.82, 0.34), (1.02, 0.30)]:
        b.add_torus(r, 0.048, 16, 6, loc=(0, 0, z), mat="copper")
    # Central insulated brass mast + blazing aether plasma crown
    b.add_cyl(0.10, 0.08, 0.45, segs=10, loc=(0, 0, 1.18), mat="brass")
    b.add_torus(0.28, 0.055, 16, 8, loc=(0, 0, 1.38), mat="steel")
    b.add_sphere(0.22, 12, 10, loc=(0, 0, 1.48), mat="glow_blue", smooth=True)
    return b.finalize()


def build_coalition_mortar(mats):
    b = AssetBuilder("Coalition_Mortar", mats)
    # Sandbagged circular artillery emplacement
    for i in range(10):
        a = (i / 10.0) * math.tau
        b.add_box((0.28, 0.16, 0.16), loc=(math.cos(a) * 0.56, math.sin(a) * 0.56, 0.08), rot=(0, 0, a + math.pi * 0.5), mat="sandbag", bevel=0.04)
        if i % 2 == 0:
            b.add_box((0.26, 0.14, 0.14), loc=(math.cos(a) * 0.54, math.sin(a) * 0.54, 0.22), rot=(0, 0, a + math.pi * 0.5), mat="sandbag", bevel=0.04)
    # Wooden recoil deck + iron gun carriage + wheels
    b.add_cyl(0.50, 0.52, 0.08, segs=10, loc=(0, 0, 0.04), mat="oak", smooth=False)
    b.add_box((0.40, 0.52, 0.22), loc=(0, -0.04, 0.20), mat="iron", bevel=0.02)
    for sx in (-0.28, 0.28):
        b.add_cyl(0.22, 0.22, 0.07, segs=10, loc=(sx, 0.0, 0.22), rot=(0, math.pi * 0.5, 0), mat="brass_dark")
    # Heavy elevated brass siege mortar tube pitched 45 deg toward +Y
    b.add_cyl(0.18, 0.14, 0.72, segs=12, loc=(0, 0.10, 0.54), rot=(-0.78, 0, 0), mat="brass", smooth=True)
    b.add_torus(0.16, 0.032, 12, 6, loc=(0, 0.34, 0.78), rot=(-0.78, 0, 0), mat="copper")
    return b.finalize()


def build_coalition_bastion(mats):
    b = AssetBuilder("Bastion_Coalition", mats)
    # Octagonal Victorian stone-and-brass fortress bastion
    b.add_cyl(1.16, 1.04, 0.32, segs=8, loc=(0, 0, 0.16), mat="stone_dark", smooth=False)
    b.add_cyl(0.98, 0.90, 1.05, segs=8, loc=(0, 0, 0.82), mat="stone", smooth=False)
    # Crenellated stone merlons around roof rim
    for i in range(8):
        a = (i / 8.0) * math.tau
        b.add_box((0.26, 0.16, 0.22), loc=(math.sin(a) * 0.84, math.cos(a) * 0.84, 1.44), rot=(0, 0, -a), mat="stone_dark", bevel=0.02)
    # Armored brass gun cupola + twin brass cannon embrasures
    b.add_cyl(0.58, 0.52, 0.36, segs=12, loc=(0, 0, 1.50), mat="brass", smooth=True)
    b.add_sphere(0.50, 14, 10, loc=(0, 0, 1.66), scale=(1.0, 1.0, 0.52), mat="copper", smooth=True)
    b.add_sphere(0.24, 12, 8, loc=(0, 0, 1.98), mat="glow_blue", smooth=True)
    return b.finalize()


def build_coalition_citadel(mats):
    b = AssetBuilder("Citadel_Coalition", mats)
    # Grand Royal Brass Citadel Keep
    b.add_cyl(1.60, 1.46, 0.38, segs=8, loc=(0, 0, 0.19), mat="stone_dark", smooth=False)
    b.add_box((2.10, 2.10, 1.25), loc=(0, 0, 0.96), mat="stone", bevel=0.06)
    # Four corner watch-turrets
    for sx in (-0.98, 0.98):
        for sy in (-0.98, 0.98):
            b.add_cyl(0.34, 0.30, 1.55, segs=8, loc=(sx, sy, 1.08), mat="stone_dark", smooth=False)
            b.add_cyl(0.32, 0.04, 0.42, segs=8, loc=(sx, sy, 2.04), mat="brass", smooth=False)
    # Central clockwork brass observatory dome + aether beacon spire
    b.add_cyl(0.84, 0.76, 0.55, segs=12, loc=(0, 0, 1.82), mat="brass", smooth=True)
    b.add_sphere(0.74, 16, 10, loc=(0, 0, 2.08), scale=(1.0, 1.0, 0.58), mat="copper", smooth=True)
    b.add_torus(0.76, 0.06, 18, 6, loc=(0, 0, 2.06), mat="brass")
    b.add_cyl(0.10, 0.05, 0.62, segs=8, loc=(0, 0, 2.54), mat="brass")
    b.add_sphere(0.34, 14, 10, loc=(0, 0, 2.90), mat="glow_blue", smooth=True)
    return b.finalize()


def build_hms_thunder_child(mats):
    b = AssetBuilder("HMS_ThunderChild", mats)
    # Victorian torpedo-ram ironclad warship facing +Y (rotated in Three.js to steam across Thames)
    b.add_box((1.05, 2.80, 0.48), loc=(0, 0, 0.24), mat="iron", bevel=0.08)
    # Armored pointed ram bow (+Y)
    b.add_cyl(0.52, 0.06, 0.95, segs=4, loc=(0, 1.80, 0.22), rot=(-math.pi * 0.5, 0, math.pi * 0.25), mat="steel", smooth=False)
    # Timber main deck & armored citadel casemate
    b.add_box((0.92, 2.40, 0.08), loc=(0, -0.05, 0.50), mat="oak")
    b.add_box((0.72, 1.25, 0.38), loc=(0, 0.05, 0.70), mat="navy", bevel=0.03)
    # Twin raked brass-banded smokestacks
    for sy in (-0.28, 0.32):
        b.add_cyl(0.14, 0.12, 0.92, segs=10, loc=(0, sy, 1.18), rot=(-0.12, 0, 0), mat="iron")
        b.add_torus(0.135, 0.03, 12, 6, loc=(0, sy - 0.04, 1.48), rot=(-0.12, 0, 0), mat="brass")
    # Fore & aft broadside gun turrets
    for sy in (-0.98, 0.95):
        b.add_cyl(0.28, 0.24, 0.24, segs=10, loc=(0, sy, 0.64), mat="brass")
        for sx in (-1, 1):
            b.add_cyl(0.04, 0.03, 0.52, segs=6, loc=(sx * 0.36, sy, 0.68), rot=(0, math.pi * 0.5, 0), mat="steel")
    # Signal mast & glowing blue searchlight
    b.add_cyl(0.04, 0.02, 1.10, segs=6, loc=(0, 0.62, 1.32), mat="brass")
    b.add_sphere(0.11, 8, 6, loc=(0, 0.66, 1.56), mat="glow_blue")
    return b.finalize()


# ==============================================================================
# BATTLEFIELD ARCHITECTURE & DIORAMA PROPS
# ==============================================================================

def build_bridge_span(mats):
    b = AssetBuilder("Bridge_Span", mats)
    # Arched Victorian stone-and-iron Thames bridge (width ~2.8 X, span ~3.3 Y)
    b.add_box((2.74, 3.28, 0.20), loc=(0, 0, 0.12), mat="stone", bevel=0.03)
    # Cobblestone road strip down center
    b.add_box((2.10, 3.30, 0.04), loc=(0, 0, 0.23), mat="stone_dark")
    # Side iron truss parapets + arch ribs
    for sx in (-1.28, 1.28):
        b.add_box((0.16, 3.30, 0.32), loc=(sx, 0, 0.34), mat="iron", bevel=0.02)
        b.add_box((0.20, 3.32, 0.06), loc=(sx, 0, 0.51), mat="brass_dark")
        # 4 stone corner piers + Victorian gas-lamp posts
        for sy in (-1.48, 1.48):
            b.add_box((0.34, 0.34, 0.56), loc=(sx, sy, 0.28), mat="stone_dark", bevel=0.03)
            b.add_cyl(0.035, 0.025, 0.55, segs=6, loc=(sx, sy, 0.80), mat="iron")
            b.add_sphere(0.085, 8, 6, loc=(sx, sy, 1.10), mat="glow_lamp")
    # Under-bridge stone piers in river
    for sy in (-0.95, 0.95):
        b.add_box((2.60, 0.36, 0.45), loc=(0, sy, -0.14), mat="stone_dark", bevel=0.03)
    return b.finalize()


def build_bridge_rubble(mats):
    b = AssetBuilder("Bridge_Rubble", mats)
    # Shattered masonry abutments on both banks when bridge collapses
    for sy in (-1.35, 1.35):
        b.add_box((2.50, 0.58, 0.26), loc=(0, sy, 0.10), rot=(0.08 * (1 if sy > 0 else -1), 0.04, 0), mat="stone_dark", bevel=0.04)
    # Fallen iron girders & rubble chunks in river
    b.add_box((0.22, 1.45, 0.14), loc=(-0.75, -0.20, 0.04), rot=(0.24, 0.18, 0.35), mat="iron")
    b.add_box((0.22, 1.35, 0.14), loc=(0.68, 0.25, 0.05), rot=(-0.22, -0.15, -0.42), mat="iron")
    for loc in [(-0.4, 0.5, 0.06), (0.35, -0.6, 0.05), (0.1, 0.1, 0.04)]:
        b.add_icosphere(0.24, subdiv=1, loc=loc, scale=(1.2, 0.9, 0.55), mat="stone")
    return b.finalize()


def build_relay_tower(mats):
    b = AssetBuilder("Relay_Tower", mats)
    # Stone Thames quay island base
    b.add_cyl(1.88, 1.72, 0.28, segs=12, loc=(0, 0, 0.14), mat="stone", smooth=False)
    b.add_torus(1.75, 0.06, 16, 6, loc=(0, 0, 0.28), mat="brass_dark")
    # Victorian Telegraph Relay brick & iron turret
    b.add_cyl(0.68, 0.52, 0.68, segs=8, loc=(0, 0, 0.60), mat="brick", smooth=False)
    b.add_cyl(0.56, 0.22, 0.36, segs=8, loc=(0, 0, 1.12), mat="brass", smooth=False)
    # Telegraph lattice mast + crossbars
    b.add_cyl(0.08, 0.04, 0.95, segs=8, loc=(0, 0, 1.65), mat="iron")
    b.add_box((0.72, 0.06, 0.06), loc=(0, 0, 1.85), mat="brass")
    b.add_box((0.52, 0.06, 0.06), loc=(0, 0, 2.02), mat="brass")
    return b.finalize()


def build_diorama_props(mats):
    # 1. Miniature 1899 Surrey Victorian brick cottage
    h = AssetBuilder("Prop_VictorianHouse", mats)
    h.add_box((0.92, 0.72, 0.66), loc=(0, 0, 0.33), mat="brick", bevel=0.02)
    # Pitched slate gable roof (triangular prism via 4-sided rotated cylinder / wedges)
    h.add_cyl(0.56, 0.56, 0.98, segs=3, loc=(0, 0, 0.80), rot=(0, math.pi * 0.5, 0), scale=(0.68, 0.90, 1.0), mat="slate", smooth=False)
    h.add_box((0.16, 0.16, 0.42), loc=(0.24, -0.14, 0.96), mat="brick")
    # Warm lit windows
    for sx in (-0.22, 0.22):
        h.add_box((0.16, 0.04, 0.18), loc=(sx, 0.36, 0.38), mat="glow_lamp")
    h.finalize()

    # 2. Stylized Surrey Tabletop Pine/Cypress Tree
    t = AssetBuilder("Prop_PineTree", mats)
    t.add_cyl(0.09, 0.06, 0.34, segs=6, loc=(0, 0, 0.17), mat="oak", smooth=False)
    t.add_cyl(0.42, 0.06, 0.58, segs=7, loc=(0, 0, 0.56), mat="foliage", smooth=False)
    t.add_cyl(0.32, 0.04, 0.50, segs=7, loc=(0, 0, 0.92), mat="foliage", smooth=False)
    t.add_cyl(0.20, 0.01, 0.38, segs=7, loc=(0, 0, 1.22), mat="foliage", smooth=False)
    t.finalize()

    # 3. Brass War-Table Corner Bracket Plaque
    c = AssetBuilder("Prop_CornerPlaque", mats)
    c.add_box((1.35, 0.38, 0.32), loc=(0.55, 0.0, 0.0), mat="brass", bevel=0.03)
    c.add_box((0.38, 1.35, 0.32), loc=(0.0, 0.55, 0.0), mat="brass", bevel=0.03)
    c.add_cyl(0.24, 0.24, 0.38, segs=12, loc=(0, 0, 0.02), mat="copper")
    c.finalize()


def build_kit():
    reset_scene()
    mats = create_materials()

    # Martian units & buildings
    build_tripod_apex_hood(mats)
    build_tripod_scout_hood(mats)
    build_tripod_harvester_hood(mats)
    build_tripod_legs(mats)
    build_martian_mite(mats)
    build_martian_skimmer(mats)
    build_martian_monolith(mats)
    build_martian_red_weed(mats)
    build_martian_prism_pylon(mats)
    build_martian_bastion(mats)
    build_martian_citadel(mats)

    # Coalition units & buildings
    build_coalition_fusilier(mats)
    build_coalition_hound(mats)
    build_coalition_lancer(mats)
    build_coalition_landship(mats)
    build_coalition_zeppelin(mats)
    build_coalition_valkyrie(mats)
    build_coalition_tesla_tower(mats)
    build_coalition_mortar(mats)
    build_coalition_bastion(mats)
    build_coalition_citadel(mats)
    build_hms_thunder_child(mats)

    # Battlefield architecture & diorama props
    build_bridge_span(mats)
    build_bridge_rubble(mats)
    build_relay_tower(mats)
    build_diorama_props(mats)

    os.makedirs(GLB_DIR, exist_ok=True)
    out_path = os.path.join(GLB_DIR, "tripod_kit.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print(f"[blender] exported {len(bpy.data.objects)} miniatures to {out_path}")


if __name__ == "__main__":
    build_kit()

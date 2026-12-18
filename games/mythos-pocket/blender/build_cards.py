"""Relief card models for every Mythos Pocket card (one root `card_<id>` each).

Each card is a low-poly bas-relief plaque built in Blender:
- rounded slab (or an open window frame for mythic portal cards),
- raised outer border + inner ridge + corner jewels,
- sculpted central emblem chosen from the 12 emblem types,
- medallion disc, halo ring and seed-varied radiating rays,
- raised nameplate, cost pips (left), power pips (right), rarity studs and
  a small pantheon sigil.

Materials are shared PBR materials driven by vertex colours, named by rarity:
  `card_bronze` is matte (high roughness, no metalness) for the commons, while
  `card_silver`, `card_gold` and `card_mythic` get progressively glossier and
  more metallic (lower roughness, higher metallic factor).
"""
import math
import os
import re
import sys

sys.path.insert(0, os.path.dirname(__file__))
import bpy  # noqa: E402
from common import Piece, empty, export, reset, rgb, rot  # noqa: E402

W = 1.52
H = 2.12
HW = W / 2.0
HH = H / 2.0
CARD_T = 0.10
FRONT = -CARD_T / 2.0
EZ = 0.20  # emblem / portal centre height on the card

PANTHEONS = {
    "olympus": {"dark": "#101d3b", "primary": "#3b82f6", "accent": "#fbbf24"},
    "asgard": {"dark": "#0c2233", "primary": "#06b6d4", "accent": "#e2e8f0"},
    "duat": {"dark": "#1f160c", "primary": "#d97706", "accent": "#fef08a"},
    "jade": {"dark": "#09261d", "primary": "#10b981", "accent": "#f43f5e"},
}
RARITY_COLOR = {
    "bronze": "#c98a4f",
    "silver": "#dfe5ef",
    "gold": "#f6c453",
    "mythic": "#d9a8ff",
}
RARITY_PIPS = {"bronze": 1, "silver": 2, "gold": 3, "mythic": 4}
MATERIAL_SPECS = (
    # name, roughness, metallic
    ("card_bronze", 0.94, 0.00),   # matte common
    ("card_silver", 0.56, 0.35),
    ("card_gold", 0.34, 0.55),
    ("card_mythic", 0.18, 0.68),   # glossy lacquer
)


def mix_hex(a, b, t):
    ca, cb = rgb(a), rgb(b)
    return "#%02x%02x%02x" % tuple(
        int(round((ca[i] * (1.0 - t) + cb[i] * t) * 255.0)) for i in range(3)
    )


def scale_profile(points, factor):
    return [(x * factor, z * factor) for x, z in points]


def rounded_rect(w, h, r, seg=3):
    pts = []
    corners = (
        (w / 2.0 - r, h / 2.0 - r, 0.0),
        (-(w / 2.0 - r), h / 2.0 - r, math.pi / 2.0),
        (-(w / 2.0 - r), -(h / 2.0 - r), math.pi),
        (w / 2.0 - r, -(h / 2.0 - r), math.pi * 1.5),
    )
    for cx, cz, a0 in corners:
        for i in range(seg + 1):
            a = a0 + (math.pi / 2.0) * i / seg
            pts.append((cx + math.cos(a) * r, cz + math.sin(a) * r))
    return pts


def circle_profile(radius, seg=12):
    return [(math.cos(i * math.tau / seg) * radius, math.sin(i * math.tau / seg) * radius) for i in range(seg)]


def diamond_profile(w, h):
    return [(0.0, -h), (w, 0.0), (0.0, h), (-w, 0.0)]


def ry(depth):
    """Y centre for a relief element of `depth` protruding toward -Y (front)."""
    return FRONT - depth * 0.5 + 0.008


def card_materials():
    mats = {}
    for name, roughness, metallic in MATERIAL_SPECS:
        m = bpy.data.materials.get(name)
        if not m:
            m = bpy.data.materials.new(name)
            m.use_nodes = True
        nodes = m.node_tree.nodes
        attr = nodes.new("ShaderNodeVertexColor")
        attr.layer_name = "Col"
        bsdf = nodes["Principled BSDF"]
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
        mats[name] = m
    return mats


def load_cards():
    ts_path = os.path.normpath(
        os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "src", "data", "cards.ts")
    )
    with open(ts_path, encoding="utf-8") as handle:
        text = handle.read()
    chunks = text.split("\n  {\n")[1:]
    cards = []
    for chunk in chunks:
        def grab(pattern):
            match = re.search(pattern, chunk)
            return match.group(1) if match else None

        cid = grab(r"id: '([a-z0-9_]+)'")
        if not cid:
            continue
        cards.append(
            {
                "id": cid,
                "pantheon": grab(r"pantheon: '([a-z]+)'"),
                "cost": int(grab(r"cost: (\d+)")),
                "power": int(grab(r"power: (\d+)")),
                "rarity": grab(r"rarity: '(bronze|silver|gold|mythic)'"),
                "emblem": grab(r"emblemType: '([a-z]+)'"),
                "artSeed": int(grab(r"artSeed: (\d+)")),
            }
        )
    for card in cards:
        for key in ("id", "pantheon", "cost", "power", "rarity", "emblem", "artSeed"):
            if card.get(key) is None:
                raise RuntimeError(f"incomplete card spec: {card}")
        if card["pantheon"] not in PANTHEONS:
            raise RuntimeError(f"unknown pantheon in {card}")
        if card["rarity"] not in RARITY_COLOR:
            raise RuntimeError(f"unknown rarity in {card}")
    if len(cards) < 60:
        raise RuntimeError(f"card parser failed: found only {len(cards)} cards")
    return cards


class CardRelief:
    def __init__(self, card, material):
        self.card = card
        self.pal = PANTHEONS[card["pantheon"]]
        self.dark = self.pal["dark"]
        self.prim = self.pal["primary"]
        self.acc = self.pal["accent"]
        self.field = mix_hex(self.dark, self.prim, 0.32)
        self.deep = mix_hex(self.dark, "#04050a", 0.45)
        self.rim = RARITY_COLOR[card["rarity"]]
        self.hi = mix_hex(self.acc, "#ffffff", 0.62)
        self.ex = 0.0
        self.ez = EZ
        self.p = Piece(f"card_{card['id']}_relief", default_mat=material.name, materials=[material])

    # ---------- relief primitives ----------
    def box(self, cx, cz, w, h, depth, color):
        self.p.box((cx, ry(depth), cz), (w, depth, h), color)

    def prism(self, profile, depth, color, cx=0.0, cz=0.0, angle=0.0):
        self.p.prism(
            profile,
            depth,
            (cx, ry(depth), cz),
            color,
            r=rot(0.0, angle, 0.0) if angle else None,
        )

    def diamond(self, cx, cz, w, h, depth, color):
        self.prism(diamond_profile(w, h), depth, color, cx, cz)

    def gem(self, cx, cz, w, h, depth, color):
        """Low-poly smooth octahedron stud (6 vertices, 8 triangles)."""
        self.p.ball((cx, ry(depth), cz), (w, depth * 0.5, h), color, seg=4, rings=2)

    def em_box(self, dx, dz, w, h, depth, color):
        self.box(self.ex + dx, self.ez + dz, w, h, depth, color)

    def em_prism(self, profile, depth, color, angle=0.0):
        self.prism(profile, depth, color, self.ex, self.ez, angle)

    def em_diamond(self, dx, dz, w, h, depth, color):
        self.diamond(self.ex + dx, self.ez + dz, w, h, depth, color)

    def ball(self, dx, dz, rx, rz, color, thickness=0.024, front=0.0, seg=8, rings=4):
        self.p.ball(
            (self.ex + dx, FRONT - front - thickness * 0.55, self.ez + dz),
            (rx, thickness, rz),
            color,
            seg=seg,
            rings=rings,
        )

    def ring(self, dx, dz, radius, thick, color, front=0.0):
        self.p.torus(
            (self.ex + dx, FRONT - front - thick * 0.35, self.ez + dz),
            radius,
            thick,
            color,
            seg=10,
            sides=4,
            r=rot(math.pi / 2.0, 0.0, 0.0),
        )

    def tube(self, x1, z1, x2, z2, radius, color, front=0.0, sides=6, r2=None):
        y = FRONT - front - radius * 0.4
        self.p.tube(
            (self.ex + x1, y, self.ez + z1),
            (self.ex + x2, y, self.ez + z2),
            radius,
            color,
            r2=r2,
            sides=sides,
        )

    # ---------- emblems (profiles/coordinates are emblem-local) ----------
    def draw_emblem(self, kind):
        fn = getattr(self, f"emblem_{kind}", None)
        if fn is None:
            fn = self.emblem_shield
        fn()

    def emblem_bolt(self):
        base = [(-0.09, 0.45), (0.11, 0.45), (0.02, 0.12), (0.20, 0.12),
                (-0.04, -0.46), (0.055, -0.04), (-0.14, -0.04)]
        self.em_prism(scale_profile(base, 0.86), 0.050, self.acc)
        self.em_prism(scale_profile(base, 0.48), 0.064, self.hi)

    def emblem_shield(self):
        base = [(-0.30, 0.28), (0.30, 0.28), (0.34, 0.06), (0.20, -0.32),
                (0.0, -0.44), (-0.20, -0.32), (-0.34, 0.06)]
        self.em_prism(scale_profile(base, 0.84), 0.050, self.acc)
        self.em_prism(scale_profile(base, 0.58), 0.060, self.field)
        self.ball(0.0, 0.02, 0.10, 0.10, self.hi, 0.028, 0.045, 8, 4)
        self.em_diamond(0.0, 0.02, 0.055, 0.075, 0.066, self.rim)

    def emblem_trident(self):
        self.em_box(0.0, 0.02, 0.055, 0.84, 0.044, self.acc)
        self.em_box(0.0, -0.08, 0.46, 0.060, 0.050, self.acc)
        for dx, dz, hh in ((0.0, 0.36, 0.26), (-0.20, 0.30, 0.32), (0.20, 0.30, 0.32)):
            self.em_box(dx, dz, 0.055, hh, 0.052, self.acc)
            self.em_diamond(dx, dz + hh / 2.0, 0.045, 0.055, 0.058, self.hi)
        self.em_diamond(0.0, -0.42, 0.055, 0.060, 0.056, self.hi)

    def emblem_owl(self):
        self.em_box(0.0, -0.46, 0.46, 0.045, 0.044, self.rim)
        self.ball(0.0, -0.16, 0.22, 0.23, self.acc, 0.028, 0.010, 8, 4)
        self.ball(0.0, 0.16, 0.22, 0.19, self.acc, 0.030, 0.015, 8, 4)
        for dx, dz in ((-0.09, -0.20), (0.09, -0.20), (0.0, -0.32)):
            self.em_diamond(dx, dz, 0.045, 0.065, 0.058, self.hi)
        for sx in (-1, 1):
            self.ball(sx * 0.23, -0.14, 0.075, 0.16, self.prim, 0.024, 0.012, 6, 3)
            self.em_prism([(sx * 0.12, 0.30), (sx * 0.22, 0.30), (sx * 0.18, 0.44)], 0.048, self.acc)
            self.ball(sx * 0.085, 0.17, 0.070, 0.070, "#fff3d0", 0.020, 0.035, 6, 3)
            self.ball(sx * 0.085, 0.17, 0.030, 0.030, self.dark, 0.016, 0.052, 6, 2)
        self.em_prism([(0.0, 0.13), (0.045, 0.06), (-0.045, 0.06)], 0.060, self.rim)

    def emblem_hammer(self):
        self.em_box(0.0, 0.28, 0.48, 0.20, 0.052, self.acc)
        self.em_box(0.0, 0.28, 0.16, 0.22, 0.063, self.hi)
        self.em_box(0.0, -0.16, 0.07, 0.56, 0.044, self.prim)
        self.em_diamond(0.0, -0.47, 0.07, 0.07, 0.054, self.rim)
        self.em_diamond(0.0, -0.16, 0.06, 0.085, 0.062, self.hi)

    def emblem_wolf(self):
        self.ball(0.0, -0.26, 0.24, 0.21, self.prim, 0.026, 0.008, 8, 4)
        self.ball(0.0, 0.10, 0.20, 0.20, self.acc, 0.028, 0.017, 8, 4)
        self.ball(0.0, -0.04, 0.105, 0.13, self.hi, 0.022, 0.032, 6, 3)
        self.em_diamond(0.0, -0.17, 0.055, 0.050, 0.052, self.dark)
        for sx in (-1, 1):
            self.em_prism([(sx * 0.08, 0.27), (sx * 0.20, 0.27), (sx * 0.18, 0.44)], 0.050, self.acc)
            self.em_diamond(sx * 0.075, 0.17, 0.036, 0.036, 0.054, self.dark)
            self.em_box(sx * 0.085, -0.03, 0.045, 0.11, 0.048, self.hi)

    def emblem_sun(self):
        for i in range(12):
            angle = i * math.tau / 12.0
            color = self.acc if i % 2 else self.hi
            self.em_prism([(0.0, 0.42), (0.045, 0.24), (-0.045, 0.24)], 0.046, color, angle=angle)
        self.ball(0.0, 0.0, 0.20, 0.20, self.acc, 0.030, 0.016, 8, 4)
        self.ball(0.0, 0.0, 0.105, 0.105, self.hi, 0.022, 0.045, 6, 3)

    def emblem_ankh(self):
        self.ring(0.0, 0.20, 0.15, 0.042, self.acc, front=0.012)
        self.em_box(0.0, -0.10, 0.10, 0.46, 0.050, self.acc)
        self.em_box(0.0, 0.045, 0.48, 0.090, 0.054, self.acc)
        self.em_box(0.0, 0.045, 0.34, 0.035, 0.062, self.hi)
        self.em_box(0.0, -0.10, 0.035, 0.36, 0.060, self.hi)

    def emblem_scarab(self):
        self.ball(0.0, -0.06, 0.19, 0.24, self.acc, 0.028, 0.010, 8, 4)
        self.ball(0.0, 0.14, 0.15, 0.11, self.prim, 0.026, 0.016, 6, 3)
        self.ball(0.0, 0.25, 0.09, 0.08, self.hi, 0.022, 0.024, 6, 3)
        for sx in (-1, 1):
            self.ball(sx * 0.085, -0.06, 0.075, 0.17, self.hi, 0.020, 0.028, 6, 3)
            for dz in (-0.18, -0.05, 0.08):
                self.em_box(sx * 0.235, dz, 0.14, 0.036, 0.044, self.prim)
            self.tube(sx * 0.06, 0.29, sx * 0.14, 0.40, 0.016, self.rim, front=0.02, sides=4)
        self.ball(0.0, 0.38, 0.075, 0.075, self.hi, 0.020, 0.012, 6, 3)

    def emblem_staff(self):
        self.em_box(0.0, -0.16, 0.06, 0.62, 0.046, self.prim)
        self.em_box(0.0, 0.06, 0.22, 0.045, 0.050, self.acc)
        self.ring(0.0, 0.24, 0.18, 0.024, self.hi, front=0.006)
        self.ball(0.0, 0.24, 0.13, 0.13, self.acc, 0.028, 0.018, 8, 4)
        self.ball(0.0, 0.24, 0.065, 0.065, self.hi, 0.020, 0.045, 6, 3)
        self.em_diamond(0.0, -0.47, 0.055, 0.060, 0.052, self.rim)

    def emblem_lotus(self):
        base_z = self.ez - 0.34
        leaf = [(0.0, 0.0), (0.095, 0.22), (0.06, 0.48), (0.0, 0.62),
                (-0.06, 0.48), (-0.095, 0.22)]
        for angle, color, depth in (
            (-0.72, self.prim, 0.044),
            (0.72, self.prim, 0.044),
            (-0.36, self.acc, 0.050),
            (0.36, self.acc, 0.050),
            (0.0, self.hi, 0.058),
        ):
            self.p.prism(
                leaf,
                depth,
                (self.ex, ry(depth), base_z),
                color,
                r=rot(0.0, angle, 0.0),
            )
        self.ball(0.0, -0.32, 0.13, 0.07, self.acc, 0.028, 0.030, 6, 3)
        self.em_box(0.0, -0.43, 0.42, 0.05, 0.044, self.rim)

    def emblem_dragon(self):
        segments = (
            (-0.28, -0.30, 0.055, self.prim),
            (-0.12, -0.20, 0.062, self.acc),
            (0.10, -0.13, 0.068, self.prim),
            (0.02, 0.06, 0.072, self.acc),
            (0.15, 0.20, 0.075, self.prim),
        )
        for i, (dx, dz, radius, color) in enumerate(segments):
            self.ball(dx, dz, radius * 1.3, radius * 1.3, color, 0.024, 0.010 + i * 0.002, 6, 3)
        self.ball(0.18, 0.33, 0.12, 0.10, self.acc, 0.028, 0.024, 6, 3)
        self.tube(0.18, 0.33, 0.32, 0.30, 0.045, self.acc, front=0.022, sides=5, r2=0.012)
        for sx in (-1, 1):
            self.tube(0.18 + sx * 0.06, 0.41, 0.18 + sx * 0.10, 0.52, 0.020, self.rim,
                      front=0.02, sides=4, r2=0.004)
            self.em_diamond(0.18 + sx * 0.065, 0.36, 0.028, 0.028, 0.054, self.hi)
        self.em_diamond(-0.34, -0.36, 0.055, 0.040, 0.046, self.hi)

    # ---------- whole card ----------
    def build(self):
        card = self.card
        p = self.p
        mythic = card["rarity"] == "mythic"

        if mythic:
            # Open portal window: body is built from four thick slabs around a
            # 0.90 x 0.90 opening centred on the emblem height, leaving a real
            # 3D niche for the stencil diorama in Three.js.
            post_w = HW - 0.45
            for sx in (-1, 1):
                p.box((sx * (0.45 + post_w / 2.0), 0.0, 0.0), (post_w, CARD_T, H), self.dark)
            top_h = HH - (EZ + 0.45)
            p.box((0.0, 0.0, EZ + 0.45 + top_h / 2.0), (0.90, CARD_T, top_h), self.dark)
            bottom_h = (EZ - 0.45) + HH
            p.box((0.0, 0.0, -HH + bottom_h / 2.0), (0.90, CARD_T, bottom_h), self.dark)
        else:
            p.prism(rounded_rect(W, H, 0.10, 3), CARD_T, (0.0, 0.0, 0.0), self.dark)

        # Outer raised border
        fw, fd = 0.065, 0.044
        edge_x = HW - 0.105
        edge_z = HH - 0.105
        inner_w = W - 0.17
        inner_h = H - 0.17
        self.box(0.0, edge_z, inner_w, fw, fd, self.rim)
        self.box(0.0, -edge_z, inner_w, fw, fd, self.rim)
        self.box(-edge_x, 0.0, fw, inner_h, fd, self.rim)
        self.box(edge_x, 0.0, fw, inner_h, fd, self.rim)

        # Inner hairline ridge
        fw2, fd2 = 0.024, 0.028
        x2 = HW - 0.175
        z2 = HH - 0.175
        self.box(0.0, z2, W - 0.36, fw2, fd2, self.acc)
        self.box(0.0, -z2, W - 0.36, fw2, fd2, self.acc)
        self.box(-x2, 0.0, fw2, H - 0.36, fd2, self.acc)
        self.box(x2, 0.0, fw2, H - 0.36, fd2, self.acc)

        # Corner jewels
        for sx in (-1, 1):
            for sz in (-1, 1):
                self.gem(sx * edge_x, sz * edge_z, 0.056, 0.056, 0.062, self.rim)
                self.gem(sx * edge_x, sz * edge_z, 0.028, 0.028, 0.072, self.hi)

        # Bottom nameplate with raised rails and inscription bars
        nz = -0.66
        nw, nh = 1.02, 0.15
        self.box(0.0, nz, nw, nh, 0.036, self.field)
        self.box(0.0, nz + 0.060, nw - 0.07, 0.022, 0.048, self.rim)
        self.box(0.0, nz - 0.060, nw - 0.07, 0.022, 0.048, self.rim)
        for sx in (-1, 1):
            self.gem(sx * (nw / 2.0), nz, 0.050, 0.040, 0.060, self.rim)
        self.box(-0.17, nz, 0.36, 0.030, 0.046, self.hi)
        self.box(0.20, nz, 0.24, 0.030, 0.046, mix_hex(self.acc, self.prim, 0.45))

        # Rarity studs (top centre)
        count = RARITY_PIPS[card["rarity"]]
        row_w = (count - 1) * 0.075
        for i in range(count):
            self.gem(-row_w / 2.0 + i * 0.075, 0.865, 0.048, 0.038, 0.064, self.rim)
        # Pantheon sigil at top right
        sig_x, sig_z = 0.40, 0.865
        if card["pantheon"] == "olympus":
            self.gem(sig_x, sig_z, 0.054, 0.054, 0.058, self.acc)
        elif card["pantheon"] == "asgard":
            self.box(sig_x, sig_z, 0.070, 0.070, 0.056, self.acc)
        elif card["pantheon"] == "duat":
            self.gem(sig_x, sig_z, 0.062, 0.040, 0.056, self.acc)
        else:
            self.gem(sig_x, sig_z, 0.050, 0.066, 0.056, self.acc)

        # Cost pips (left column, bright) and power pips (right column)
        for i in range(card["cost"]):
            self.gem(-0.585, 0.80 - i * 0.072, 0.036, 0.046, 0.052, self.hi)
        for i in range(min(card["power"], 12)):
            self.gem(0.585, 0.80 - i * 0.062, 0.034, 0.042, 0.050, self.rim)

        # Central medallion & emblem (or open portal frame for mythic)
        if mythic:
            cx, cz = 0.0, EZ
            wx = wy = 0.45
            # Window frame + inner trim + corner jewels
            self.box(0.0, cz + wy + 0.040, 1.04, 0.075, 0.056, self.rim)
            self.box(0.0, cz - wy - 0.040, 1.04, 0.075, 0.056, self.rim)
            self.box(-wx - 0.040, cz, 0.075, 0.90, 0.056, self.rim)
            self.box(wx + 0.040, cz, 0.075, 0.90, 0.056, self.rim)
            self.box(0.0, cz + wy, 0.90, 0.030, 0.064, self.acc)
            self.box(0.0, cz - wy, 0.90, 0.030, 0.064, self.acc)
            self.box(-wx, cz, 0.030, 0.90, 0.064, self.acc)
            self.box(wx, cz, 0.030, 0.90, 0.064, self.acc)
            for sx in (-1, 1):
                for sz in (-1, 1):
                    self.diamond(sx * (wx + 0.04), cz + sz * (wy + 0.04), 0.058, 0.058, 0.070, self.hi)
                # side relief columns
                self.box(sx * 0.605, cz, 0.045, 0.58, 0.046, self.acc)
                for k in (-0.19, 0.0, 0.19):
                    self.diamond(sx * 0.605, cz + k, 0.048, 0.055, 0.058, self.rim)
        else:
            # medallion disc
            self.prism(circle_profile(0.43, 12), 0.030, self.deep, self.ex, self.ez)
            # seed-varied rays (8..10)
            ray_count = 8 + (card["artSeed"] % 3)
            for i in range(ray_count):
                angle = i * math.tau / ray_count + (card["artSeed"] % 7) * 0.025
                color = self.acc if i % 2 == 0 else mix_hex(self.acc, self.rim, 0.55)
                self.em_prism([(0.0, 0.415), (0.040, 0.255), (-0.040, 0.255)], 0.038, color, angle=angle)
            # halo ring
            self.ring(0.0, 0.0, 0.455, 0.022, self.acc, front=0.012)
            self.draw_emblem(card["emblem"])

        root = empty(f"card_{card['id']}")
        p.build(parent=root, name=f"card_{card['id']}_relief")
        return root


def build():
    cards = load_cards()
    for pantheon in PANTHEONS:
        reset()
        materials = card_materials()
        subset = [card for card in cards if card["pantheon"] == pantheon]
        for card in subset:
            mat = materials[f"card_{card['rarity']}"]
            CardRelief(card, mat).build()
        export(f"cards_{pantheon}.glb")
        print(f"Built cards_{pantheon}.glb with {len(subset)} relief cards")


if __name__ == "__main__":
    build()

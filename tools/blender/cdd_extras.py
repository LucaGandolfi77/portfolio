#!/usr/bin/env python3
"""
Cena della Ditta 2026 — 3.0 extras (Red Curtain Edition).

Renders ONLY the new assets used by the four 3.0 minigames, reusing the
helpers of cdd_assets.py (sprites) and cdd_stage.py (Red Curtain backdrops).
It never writes the files owned by those two scripts.

Backdrops (1600x1000 WebP):  bar, gifts, photo, kitchen
Sprites (RGBA WebP):         flute (fixed ortho frame, see FLUTE_FRAME),
                             tray, camera, gift_green, gift_gold, gift_blue,
                             gift_cream

Usage:
    blender -b --factory-startup --python tools/blender/cdd_extras.py -- all
    blender -b --factory-startup --python tools/blender/cdd_extras.py -- bar flute
"""
import math
import os
import sys

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BASE_DIR)
import bpy  # noqa: E402
import cdd_assets as base  # noqa: E402
import cdd_stage as stage  # noqa: E402

BG_DIR = base.BG_DIR
ITEM_DIR = base.ITEM_DIR
PROP_DIR = base.PROP_DIR

# The flute is rendered with a fixed orthographic frame so the game can pour
# liquid exactly inside the bowl. games/cdd/games/toast.js mirrors these numbers.
FLUTE_FRAME = {
    "width": 256, "height": 512,
    "ortho": 1.6,          # vertical world span
    "center_z": 0.72,      # world z at image centre
    "bowl_bottom_z": 0.55, "bowl_top_z": 1.35,
    "bowl_bottom_r": 0.085, "bowl_top_r": 0.155,
}


def glass_mat(name, tint=(0.92, 0.95, 1.0), alpha=0.22):
    m = base.make_mat(name, tint, roughness=0.04)
    bsdf = m.node_tree.nodes.get("Principled BSDF")
    try:
        bsdf.inputs["Alpha"].default_value = alpha
    except Exception:
        pass
    for attr, value in (("surface_render_method", "BLENDED"), ("blend_method", "BLEND")):
        try:
            setattr(m, attr, value)
        except Exception:
            pass
    return m


def gold_mat(name="XGold"):
    return base.make_mat(name, (0.86, 0.58, 0.14), roughness=0.28, metallic=0.75)


# ─────────────────────────────────────────────────────────────
# Sprites
# ─────────────────────────────────────────────────────────────

def sprite_flute():
    f = FLUTE_FRAME
    base.clear_objects()
    base.setup_render(f["width"], f["height"], True, 48)
    glass = glass_mat("FluteGlass")
    rim = gold_mat("FluteRim")
    depth = f["bowl_top_z"] - f["bowl_bottom_z"]
    base.cone("Bowl", (0, 0, f["bowl_bottom_z"] + depth / 2), f["bowl_bottom_r"], f["bowl_top_r"], depth,
              glass, vertices=40)
    base.sphere("BowlBase", (0, 0, f["bowl_bottom_z"]), (f["bowl_bottom_r"], f["bowl_bottom_r"], 0.05), glass,
                segments=24, rings=10)
    base.torus("Rim", (0, 0, f["bowl_top_z"]), f["bowl_top_r"], 0.008, rim, major_segments=40, minor_segments=6)
    base.cylinder("Stem", (0, 0, 0.30), 0.016, 0.50, glass_mat("FluteStem", alpha=0.45), vertices=16)
    base.cylinder("Foot", (0, 0, 0.035), 0.19, 0.022, glass_mat("FluteFoot", alpha=0.4), vertices=40)
    base.torus("FootRim", (0, 0, 0.045), 0.19, 0.006, rim, major_segments=40, minor_segments=5)
    # A gold "fill line" band sits on the bowl: the game draws the target line itself.
    bpy.ops.object.camera_add(location=(0, -8.0, f["center_z"]))
    cam = bpy.context.object
    cam.data.type = "ORTHO"
    cam.data.sensor_fit = "VERTICAL"
    cam.data.ortho_scale = f["ortho"]
    base.look_at(cam, (0, 0, f["center_z"]))
    bpy.context.scene.camera = cam
    base.add_light("FluteKey", (-2.4, -3.6, 2.6), 380, (1.0, 0.86, 0.68), 3.0, (0, 0, 0.8))
    base.add_light("FluteRimL", (2.2, 2.4, 1.6), 520, (1.0, 0.6, 0.3), 2.0, (0, 0, 0.8))
    base.add_light("FluteFill", (2.6, -3.0, 0.8), 160, (0.7, 0.8, 1.0), 3.0, (0, 0, 0.8))
    base.render_to(os.path.join(ITEM_DIR, "flute.webp"), f["width"], f["height"], True, 48)


def render_sprite(folder, filename, build, size=384, samples=40, camera="prop", padding=1.14):
    base.clear_objects()
    base.setup_render(size, size, True, samples)
    cam = base.prop_camera() if camera == "prop" else base.front_camera()
    base.studio_lights(True)
    build()
    base.fit_sprite_camera(cam, padding)
    base.render_to(os.path.join(folder, filename + ".webp"), size, size, True, samples)


def build_tray():
    silver = base.make_mat("TraySilver", (0.78, 0.76, 0.72), roughness=0.18, metallic=0.95)
    base.cylinder("TrayBase", (0, 0, 0.03), 0.72, 0.035, silver, vertices=64)
    base.torus("TrayRim", (0, 0, 0.06), 0.72, 0.035, silver, major_segments=64, minor_segments=10)
    base.torus("TrayEngrave", (0, 0, 0.051), 0.52, 0.008, gold_mat("TrayGold"), major_segments=48, minor_segments=5)
    doily = base.make_mat("TrayDoily", (0.95, 0.92, 0.84), roughness=0.8)
    base.cylinder("Doily", (0, 0, 0.05), 0.42, 0.006, doily, vertices=24)


def build_camera():
    body = base.make_mat("CamBody", (0.03, 0.025, 0.025), roughness=0.45)
    leather = base.make_mat("CamLeather", (0.32, 0.04, 0.05), roughness=0.75)
    chrome = base.make_mat("CamChrome", (0.82, 0.80, 0.76), roughness=0.15, metallic=0.95)
    lens_glass = base.make_mat("CamLens", (0.05, 0.08, 0.12), roughness=0.05, metallic=0.2)
    base.box("CamMain", (0, 0, 0.42), (0.96, 0.42, 0.58), body, bevel=0.05)
    base.box("CamWrap", (0, -0.215, 0.38), (0.94, 0.01, 0.36), leather)
    base.box("CamTop", (0, 0, 0.76), (0.98, 0.40, 0.10), chrome, bevel=0.03)
    base.box("CamPrism", (0, 0, 0.86), (0.34, 0.30, 0.20), body, bevel=0.04)
    base.cylinder("CamLensBarrel", (0, -0.34, 0.42), 0.21, 0.32, chrome, rot=(math.radians(90), 0, 0), vertices=40)
    base.cylinder("CamLensGlass", (0, -0.51, 0.42), 0.16, 0.03, lens_glass, rot=(math.radians(90), 0, 0), vertices=40)
    base.torus("CamLensRing", (0, -0.50, 0.42), 0.18, 0.018, chrome, rot=(math.radians(90), 0, 0), major_segments=40, minor_segments=6)
    base.cylinder("CamShutter", (0.34, 0, 0.84), 0.05, 0.06, base.make_mat("CamRed", (0.75, 0.06, 0.08), 0.3), vertices=16)
    # vintage flash bulb dish
    base.cylinder("FlashArm", (-0.40, 0, 0.98), 0.025, 0.30, chrome, vertices=12)
    base.cone("FlashDish", (-0.40, -0.08, 1.22), 0.06, 0.24, 0.14, chrome, rot=(math.radians(80), 0, 0), vertices=32)
    base.sphere("FlashBulb", (-0.40, -0.12, 1.22), (0.06, 0.06, 0.06),
                base.make_mat("CamBulb", (1.0, 0.9, 0.6), 0.2, emission=(1.0, 0.85, 0.5), emission_strength=4.0),
                segments=16, rings=8)


def gift_builder(color, ribbon, shape):
    def build():
        wrap = base.make_mat("Wrap", color, roughness=0.45, coat=0.4)
        rib = base.make_mat("Ribbon", ribbon, roughness=0.3, metallic=0.4)
        if shape == "tall":
            base.box("Gift", (0, 0, 0.48), (0.42, 0.42, 0.96), wrap, bevel=0.03)
            base.box("RibV", (0, -0.215, 0.48), (0.08, 0.02, 1.0), rib)
            base.box("RibH", (0, -0.215, 0.62), (0.44, 0.02, 0.08), rib)
            top = 0.98
        elif shape == "hat":
            base.cylinder("Gift", (0, 0, 0.32), 0.42, 0.64, wrap, vertices=48)
            base.cylinder("Lid", (0, 0, 0.66), 0.45, 0.12, wrap, vertices=48)
            base.torus("RibH", (0, 0, 0.44), 0.425, 0.03, rib, major_segments=48, minor_segments=6)
            top = 0.74
        elif shape == "flat":
            base.box("Gift", (0, 0, 0.18), (0.86, 0.56, 0.36), wrap, bevel=0.03)
            base.box("RibV", (0, -0.29, 0.18), (0.09, 0.02, 0.38), rib)
            base.box("RibTop", (0, 0, 0.365), (0.09, 0.58, 0.02), rib)
            top = 0.38
        else:  # stripes cube
            base.box("Gift", (0, 0, 0.30), (0.58, 0.58, 0.60), wrap, bevel=0.03)
            stripe = base.make_mat("Stripe", (0.62, 0.05, 0.07), roughness=0.45)
            for i in range(5):
                base.box("Stripe%d" % i, (-0.22 + i * 0.11, -0.295, 0.30), (0.035, 0.01, 0.60), stripe,
                         rot=(0, math.radians(18), 0))
            base.box("RibH", (0, -0.30, 0.42), (0.60, 0.02, 0.08), rib)
            top = 0.61
        base.sphere("BowL", (-0.10, -0.02, top + 0.05), (0.13, 0.05, 0.08), rib, segments=16, rings=8)
        base.sphere("BowR", (0.10, -0.02, top + 0.05), (0.13, 0.05, 0.08), rib, segments=16, rings=8)
        base.sphere("BowKnot", (0, -0.03, top + 0.05), (0.05, 0.05, 0.05), rib, segments=12, rings=6)
    return build


GIFTS = {
    "gift_green": ((0.04, 0.30, 0.12), (0.95, 0.75, 0.22), "tall"),
    "gift_gold": ((0.85, 0.55, 0.10), (0.62, 0.04, 0.07), "hat"),
    "gift_blue": ((0.05, 0.12, 0.42), (0.92, 0.90, 0.85), "flat"),
    "gift_cream": ((0.93, 0.88, 0.76), (0.86, 0.58, 0.14), "stripes"),
}


# ─────────────────────────────────────────────────────────────
# Red Curtain backdrops
# ─────────────────────────────────────────────────────────────

def bg_begin(h=6.2):
    base.clear_objects()
    base.setup_render(1600, 1000, False, 32)
    p = stage.bg_palette()
    base.room_shell(w=14, d=12, h=h, wall_mat=p["black"], floor_mat=p["wood"])
    return p


def bg_finish(name, cam_loc=(0, -7.8, 3.2), target=(0, 3.0, 3.0), lens=34):
    stage.warm_stage_lights()
    base.bg_camera(cam_loc, target, lens)
    base.render_to(os.path.join(BG_DIR, name + ".webp"), 1600, 1000, False, 32)


def bg_bar():
    """BRINDISI: mirrored bar with bottles; the counter stays clear for the flutes."""
    p = bg_begin()
    stage.curtain_wall(p, 13.0, 5.8, 4.9, folds=23)
    # back bar: shelves with bottles and glowing mirror
    base.box("BackMirror", (0, 4.55, 2.4), (7.8, 0.05, 1.9), p["glow"])
    for k, z in enumerate((1.65, 2.55, 3.35)):
        base.box("Shelf", (0, 4.45, z), (8.2, 0.34, 0.07), p["gold"], bevel=0.02)
        for i in range(11):
            x = -3.6 + i * 0.72
            green = stage.mat("XBottle%d" % ((i + k) % 3), ((0.03, 0.14, 0.06), (0.16, 0.05, 0.02), (0.05, 0.05, 0.07))[(i + k) % 3], 0.18)
            base.cylinder("Bottle", (x, 4.42, z + 0.27), 0.07 + 0.01 * (i % 2), 0.46, green, vertices=14)
            base.cylinder("Neck", (x, 4.42, z + 0.58), 0.028, 0.16, green, vertices=10)
            base.cylinder("Foil", (x, 4.42, z + 0.66), 0.034, 0.06, p["gold"], vertices=10)
    # counter
    base.box("BarCounter", (0, 0.4, 0.62), (11.0, 1.4, 1.24), p["wood"], bevel=0.05)
    base.box("BarTop", (0, 0.4, 1.28), (11.3, 1.6, 0.10), p["crimson"], bevel=0.04)
    base.box("BarRail", (0, -0.42, 0.22), (11.0, 0.08, 0.08), p["gold"], bevel=0.02)
    for i in range(7):
        x = -4.5 + i * 1.5
        base.box("BarPanel", (x, -0.31, 0.70), (1.2, 0.02, 0.8), p["red_dark"], bevel=0.02)
        base.box("BarPanelTrim", (x, -0.32, 0.70), (1.26, 0.01, 0.86), p["gold"])
    # ice bucket on the side with a bottle
    base.cylinder("Bucket", (4.4, 0.5, 1.55), 0.26, 0.46, p["gold"], vertices=24)
    base.cylinder("BucketBottle", (4.4, 0.5, 1.92), 0.08, 0.62, stage.mat("XBucketBottle", (0.03, 0.14, 0.06), 0.18), rot=(math.radians(-14), 0, 0), vertices=14)
    stage.sign_board(p, "BRINDISI", "SPUMANTE  ·  CENA DELLA DITTA '26", 4.95, y=2.35, width=5.6, size=0.78, sub_size=0.15)
    stage.footlights(p, 2.9, z=0.22, count=9, span=10.8)
    bg_finish("bar")


def bg_gifts():
    """SCAMBIO DI REGALI: tree and wrapped presents under the curtain."""
    p = bg_begin()
    stage.curtain_wall(p, 13.0, 5.8, 4.9, folds=23)
    base.box("Stage", (0, 1.6, 0.30), (11.6, 5.4, 0.60), p["wood"], bevel=0.05)
    base.box("StageRim", (0, -1.12, 0.62), (11.6, 0.12, 0.10), p["gold"])
    for sx in (-1, 1):
        base.christmas_tree(sx * 4.3, 3.2, 0.6, scale=2.2,
                            mat=base.make_mat("XTree", (0.02, 0.16, 0.07), roughness=0.8))
    palette = [(0.55, 0.05, 0.07), (0.04, 0.30, 0.12), (0.85, 0.55, 0.10), (0.05, 0.12, 0.42), (0.93, 0.88, 0.76)]
    for i in range(9):
        x = -4.9 + (i % 5) * 0.5 + (0 if i < 5 else 8.0)
        if i >= 5:
            x = 3.1 + (i - 5) * 0.55
        size = 0.32 + 0.08 * (i % 3)
        col = base.make_mat("XGift%d" % i, palette[i % len(palette)], roughness=0.45)
        base.box("Gift", (x, 2.2 + 0.25 * (i % 2), 0.6 + size / 2), (size, size, size), col, bevel=0.02)
        base.box("GiftRib", (x, 2.2 + 0.25 * (i % 2) - size / 2 - 0.005, 0.6 + size / 2), (0.05, 0.01, size), p["gold"])
    # long gift table in the middle, left clear above for the cards
    base.box("GiftTable", (0, 0.6, 0.95), (6.4, 1.2, 0.10), p["wood"], bevel=0.03)
    base.box("GiftCloth", (0, 0.6, 1.02), (6.6, 1.35, 0.05), base.make_mat("XFelt", (0.03, 0.18, 0.08), 0.9), bevel=0.02)
    stage.sign_board(p, "SCAMBIO DI REGALI", "BABBO SEGRETO  ·  CENA DELLA DITTA '26", 4.95, y=2.35, width=7.2, size=0.56, sub_size=0.14)
    bg_finish("gifts")


def bg_photo():
    """FOTO DI GRUPPO: two-step risers, softboxes and a gold photo frame."""
    p = bg_begin()
    stage.curtain_wall(p, 13.0, 5.8, 4.9, folds=23)
    for k in range(3):
        base.box("Riser", (0, 2.6 - k * 0.9, 0.25 + k * 0.0), (9.0 - k * 0.0, 0.9, 0.5 + (2 - k) * 0.35), p["wood"], bevel=0.03)
        base.box("RiserTrim", (0, 2.6 - k * 0.9 - 0.46, 0.5 + (2 - k) * 0.35), (9.0, 0.04, 0.05), p["gold"])
    base.box("RiserCarpet", (0, 0.5, 0.02), (9.4, 2.4, 0.03), p["crimson"])
    for sx in (-1, 1):
        base.cylinder("StandPole", (sx * 5.3, 1.0, 1.4), 0.04, 2.8, p["black"], vertices=10)
        base.box("Softbox", (sx * 5.3, 0.95, 2.95), (1.1, 0.3, 1.3), p["black"], rot=(0, 0, math.radians(sx * -24)), bevel=0.03)
        base.box("SoftboxFace", (sx * 5.22, 0.78, 2.95), (0.95, 0.02, 1.12), stage.mat("XSoftbox", (1.0, 0.92, 0.8), 0.4, emission=(1.0, 0.9, 0.75), emission_strength=2.6), rot=(0, 0, math.radians(sx * -24)))
    # gold photo frame hanging above the risers
    frame = p["gold"]
    base.box("FrameTop", (0, 3.9, 4.25), (8.6, 0.10, 0.14), frame)
    base.box("FrameL", (-4.3, 3.9, 2.6), (0.14, 0.10, 3.4), frame)
    base.box("FrameR", (4.3, 3.9, 2.6), (0.14, 0.10, 3.4), frame)
    stage.sign_board(p, "FOTO DI GRUPPO", "SORRIDETE!  ·  CENA DELLA DITTA '26", 5.05, y=2.35, width=6.6, size=0.60, sub_size=0.14)
    bg_finish("photo")


def bg_kitchen():
    """TORTELLI AL VOLO: kitchen pass with heat lamps behind the curtain."""
    p = bg_begin()
    stage.curtain_wall(p, 13.0, 5.8, 5.2, folds=23)
    steel = base.make_mat("XSteel", (0.55, 0.54, 0.52), roughness=0.28, metallic=0.9)
    tile = base.checker_mat("XTile", (0.80, 0.74, 0.62), (0.68, 0.60, 0.48), scale=18.0)
    base.box("KitchenWall", (0, 4.75, 2.2), (8.4, 0.05, 3.2), tile)
    base.box("PassCounter", (0, 3.9, 1.1), (8.6, 0.9, 0.10), steel, bevel=0.02)
    base.box("PassShelf", (0, 3.95, 2.55), (8.6, 0.6, 0.06), steel, bevel=0.01)
    for i in range(5):
        x = -3.4 + i * 1.7
        base.cylinder("HeatLampCord", (x, 3.95, 3.6), 0.012, 1.0, p["black"], vertices=6)
        base.cone("HeatLamp", (x, 3.95, 3.02), 0.30, 0.08, 0.32, p["crimson"], vertices=24)
        base.sphere("HeatBulb", (x, 3.95, 2.86), (0.10, 0.10, 0.06),
                    stage.mat("XHeat", (1.0, 0.4, 0.1), 0.3, emission=(1.0, 0.35, 0.06), emission_strength=6.0), segments=12, rings=6)
        base.cylinder("PassPlate", (x, 3.85, 1.18), 0.26, 0.03, p["cream"], vertices=24)
    for i in range(6):
        x = -3.6 + i * 1.45
        base.cylinder("Pan", (x, 4.65, 3.75), 0.22, 0.05, steel, rot=(math.radians(90), 0, 0), vertices=24)
        base.cylinder("PanHandle", (x, 4.65, 4.1), 0.025, 0.5, steel, vertices=8)
    # dining-room floor in front: catch zone stays clear
    base.box("Floor", (0, 0.5, 0.012), (11.0, 6.0, 0.02), p["crimson"])
    stage.sign_board(p, "TORTELLI AL VOLO", "DALLA CUCINA  ·  CENA DELLA DITTA '26", 5.35, y=2.35, width=6.8, size=0.58, sub_size=0.14)
    stage.footlights(p, 2.2, z=0.22, count=9, span=10.8)
    bg_finish("kitchen")


TARGETS = {
    "bar": bg_bar,
    "gifts": bg_gifts,
    "photo": bg_photo,
    "kitchen": bg_kitchen,
    "flute": sprite_flute,
    "tray": lambda: render_sprite(PROP_DIR, "tray", build_tray),
    "camera": lambda: render_sprite(PROP_DIR, "camera", build_camera),
}
for _name, (_c, _r, _s) in GIFTS.items():
    TARGETS[_name] = (lambda n=_name, c=_c, r=_r, s=_s: render_sprite(ITEM_DIR, n, gift_builder(c, r, s)))


def run(args):
    selected = list(TARGETS.keys()) if "all" in args else [t for t in args if t in TARGETS]
    print("[cdd-extras] targets:", selected)
    for name in selected:
        TARGETS[name]()


if __name__ == "__main__":
    argv = sys.argv
    run(argv[argv.index("--") + 1:] if "--" in argv else ["all"])
    print("[cdd-extras] done")

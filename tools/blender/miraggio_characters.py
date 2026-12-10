#!/usr/bin/env python3
"""
Miraggio Hotel — Blender character sprite bakery (layered, recolourable sheets).

Builds ONE procedural chibi toy character (UV-sphere / super-quadric primitives,
rigid body-part pivots, no armature), poses it frame by frame for the 9 animations of
the contract (tools/blender/MIRAGGIO_ASSETS.md, section 2) and renders every *layer*
(skin, pants, top, fixed, hair_*, acc_*) into its own transparent WebP sheet.

Layer isolation: for each layer all other body parts are set to *holdout* (right
occlusion, only the layer's own pixels survive); optional layers (hair, accessories)
are simply hidden while rendering the body, and the body is holdout while rendering them.
Tinted layers are rendered as shading on a WHITE albedo (0.56 … 1.0) — the game multiplies
by a colour. 'fixed' & accessories use final colours.

Output  (games/miraggio-hotel/assets/generated/chars/):
    <layer>.webp  ×16     1024×1440 RGBA, cell 128×160, 8 cols × 9 anim rows
    meta.json             {cell, anchor, cols, ppu, anims{name:{row,frames,fps,loop}},
                           layers{name:{file,tint}}, order[], notes}
    _preview/*.png        contact sheets (NOT used by the game)
    _work/                temporary per-layer frame caches (deleted after `pack`)

Usage (EEVEE needs the GPU):
    blender -b --factory-startup --python tools/blender/miraggio_characters.py -- all
    blender -b --factory-startup --python tools/blender/miraggio_characters.py -- preview
    blender -b --factory-startup --python tools/blender/miraggio_characters.py -- layers=hair_short,fixed
    blender -b --factory-startup --python tools/blender/miraggio_characters.py -- pack
    blender -b --factory-startup --python tools/blender/miraggio_characters.py -- dev anim=walk view=front

Sub-commands (after `--`, any combination):
    all                 render every layer then pack            (~3-5 min single process)
    layers=a,b,...      render only these layers (cache in _work/); '_full' = alpha silhouette.
                        Run several processes in parallel with different subsets, then `pack`.
    pack                seam-fix, build the WebP sheets, meta.json, contact sheets, clean _work
    preview             quick composite of every frame (debug colours) -> _preview/dev_*.png
    dev                 like preview with options: anim=NAME  view=game|front|side  hair=LAYER acc=LAYER
    contact             rebuild the tinted contact sheets from the existing WebP sheets
"""

import bpy
import bmesh
import json
import math
import os
import shutil
import sys
import time

import numpy as np
from mathutils import Euler, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "games", "miraggio-hotel", "assets", "generated", "chars")
WORK = os.path.join(OUT, "_work")
PREV = os.path.join(OUT, "_preview")

# ─────────────────────────────────────────────────────────────
# Contract constants
# ─────────────────────────────────────────────────────────────
CW, CH = 128, 160
ANCHOR = (64, 148)
COLS = 8
PPU = 100
SS = 2                      # supersampling factor (render 2x, box-downsample)
ELEV = math.radians(55)
YAW = math.radians(-45)     # character heading: +X turned towards the camera
WEBP_QUALITY = 88
CHAR_SCALE = 0.84           # whole character scale (see notes: keeps hats/jump inside the 128x160 cell)
HEAD_PITCH = -0.15          # constant chin-up tilt: shows more face from the 55-degree camera

ANIMS = [  # name, frames, fps, loop
    ("idle", 4, 5, True),
    ("walk", 8, 12, True),
    ("wave", 6, 10, True),
    ("dance", 8, 10, True),
    ("jump", 6, 12, False),
    ("clap", 4, 10, True),
    ("laugh", 4, 10, True),
    ("angry", 4, 10, True),
    ("heart", 4, 8, True),
    ("sit", 2, 2, True),
]
ANIM_ROW = {a[0]: i for i, a in enumerate(ANIMS)}
FRAMES = [(a[0], i) for a in ANIMS for i in range(a[1])]

BODY = ["skin", "pants", "top", "fixed"]
HAIRS = ["hair_short", "hair_long", "hair_curly", "hair_puff"]
ACCS = ["acc_glasses", "acc_cap", "acc_headphones", "acc_crown", "acc_hat",
        "acc_santa_hat", "acc_bunny_ears", "acc_pumpkin_hat",
        "acc_visor", "acc_mask", "acc_bowtie", "acc_monocle", "acc_antenna", "acc_propeller"]
LAYER_TINT = {
    "skin": "skin", "pants": "pants", "top": "top", "fixed": None,
    "hair_short": "hair", "hair_long": "hair", "hair_curly": "hair", "hair_puff": "hair",
    "acc_cap": "top", "acc_glasses": None, "acc_headphones": None, "acc_crown": None,
    "acc_hat": None, "acc_santa_hat": None, "acc_bunny_ears": None, "acc_pumpkin_hat": None,
    "acc_visor": None, "acc_mask": None, "acc_bowtie": None, "acc_monocle": None,
    "acc_antenna": None, "acc_propeller": None,
}
ORDER = ["skin", "pants", "top", "fixed", "acc_glasses", "acc_monocle", "acc_visor", "acc_mask", "acc_bowtie"] + HAIRS + [
    "acc_cap", "acc_headphones", "acc_crown", "acc_hat", "acc_santa_hat",
    "acc_bunny_ears", "acc_pumpkin_hat", "acc_antenna", "acc_propeller"]

DEBUG_COL = {"skin": (1.0, 0.80, 0.64), "pants": (0.22, 0.28, 0.62),
             "top": (1.0, 0.36, 0.62), "hair": (0.85, 0.62, 0.22)}

TAU = math.tau
sin, cos = math.sin, math.cos

DEBUG = False          # tinted layers use debug colours instead of white albedo
PIV = {}               # name -> {obj, rest, base}
PARTS = []             # {obj, layer, grp}
STATE = {}             # group -> bool (expression state visibility)
SOLES = []             # (obj) sample empties for ground contact


# ─────────────────────────────────────────────────────────────
# Mesh generators
# ─────────────────────────────────────────────────────────────

def spow(v, e):
    return math.copysign(abs(v) ** e, v)


def _mesh_from(name, verts, faces):
    me = bpy.data.meshes.new(name)
    me.from_pydata([tuple(v) for v in verts], [], faces)
    me.update()
    for p in me.polygons:
        p.use_smooth = True
    return me


def superquad(rx, ry, rz, e1=1.0, e2=1.0, nlat=14, nlon=28, lat0=-math.pi / 2,
              lat1=math.pi / 2, deform=None, name="sq"):
    """Ellipsoid / rounded-box (super-ellipsoid). Polar axis = Z. e=1 sphere, <1 boxy."""
    verts, rings = [], []
    for i in range(nlat + 1):
        lat = lat0 + (lat1 - lat0) * i / nlat
        pole = abs(abs(lat) - math.pi / 2) < 1e-9
        ring = []
        for j in range(1 if pole else nlon):
            lon = TAU * j / nlon
            cl = spow(cos(lat), e1) if not pole else 0.0
            x = rx * cl * spow(cos(lon), e2)
            y = ry * cl * spow(sin(lon), e2)
            z = rz * spow(sin(lat), e1)
            p = (x, y, z)
            if deform:
                p = deform(*p)
            ring.append(len(verts))
            verts.append(p)
        rings.append(ring)
    faces = []
    for a, b in zip(rings[:-1], rings[1:]):
        for j in range(nlon):
            j2 = (j + 1) % nlon
            if len(a) == 1:
                faces.append((a[0], b[j2], b[j]))
            elif len(b) == 1:
                faces.append((a[j], a[j2], b[0]))
            else:
                faces.append((a[j], a[j2], b[j2], b[j]))
    return _mesh_from(name, verts, faces)


def tube(points, radius, closed=False, nseg=8, name="tube"):
    """Round tube along a polyline (radius const or list), rounded end caps."""
    pts = [Vector(p) for p in points]
    n = len(pts)
    rads = radius if isinstance(radius, (list, tuple)) else [radius] * n
    tans = []
    for i in range(n):
        if closed:
            t = pts[(i + 1) % n] - pts[(i - 1) % n]
        else:
            t = pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]
        tans.append(t.normalized())
    ref = Vector((0, 0, 1)) if abs(tans[0].z) < 0.9 else Vector((1, 0, 0))
    nrm = tans[0].cross(ref).normalized()
    frames = []
    for i in range(n):
        nrm = (nrm - tans[i] * nrm.dot(tans[i])).normalized()
        frames.append((nrm.copy(), tans[i].cross(nrm).normalized()))
    verts, rings = [], []

    def ring(center, nn, bb, r):
        idx = []
        for k in range(nseg):
            a = TAU * k / nseg
            verts.append(center + (nn * cos(a) + bb * sin(a)) * r)
            idx.append(len(verts) - 1)
        return idx

    for i in range(n):
        rings.append(ring(pts[i], frames[i][0], frames[i][1], rads[i]))
    faces = []
    last = n if closed else n - 1
    for i in range(last):
        a, b = rings[i], rings[(i + 1) % n]
        for k in range(nseg):
            k2 = (k + 1) % nseg
            faces.append((a[k], a[k2], b[k2], b[k]))
    if not closed:
        for end, sgn in ((0, -1), (n - 1, 1)):
            r = rads[end]
            nn, bb = frames[end]
            c1 = ring(pts[end] + tans[end] * sgn * r * 0.35, nn, bb, r * 0.8)
            verts.append(pts[end] + tans[end] * sgn * r * 0.75)
            tip = len(verts) - 1
            base = rings[end]
            for k in range(nseg):
                k2 = (k + 1) % nseg
                if sgn > 0:
                    faces.append((base[k], base[k2], c1[k2], c1[k]))
                    faces.append((c1[k], c1[k2], tip))
                else:
                    faces.append((base[k2], base[k], c1[k], c1[k2]))
                    faces.append((c1[k2], c1[k], tip))
    return _mesh_from(name, verts, faces)


def ellipse_path(rx, ry, n=32, a0=0.0, a1=TAU, plane="xy"):
    pts = []
    closed = abs((a1 - a0) - TAU) < 1e-6
    cnt = n if closed else n + 1
    for i in range(cnt):
        a = a0 + (a1 - a0) * i / n
        u, v = rx * cos(a), ry * sin(a)
        pts.append((u, v, 0) if plane == "xy" else ((0, u, v) if plane == "yz" else (u, 0, v)))
    return pts, closed


# ─────────────────────────────────────────────────────────────
# Materials
# ─────────────────────────────────────────────────────────────
_MATS = {}
LEVELS = [(0.26, 0.56), (0.60, 0.80), (0.95, 1.0)]


def mat(color=(1, 1, 1), tone=1.0, spec=0.0, alpha=1.0, flat=False):
    key = (tuple(round(c, 3) for c in color[:3]), round(tone, 3), spec, alpha, flat)
    if key in _MATS:
        return _MATS[key]
    m = bpy.data.materials.new("m%d" % len(_MATS))
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    col = tuple(min(1.0, c * tone) for c in color[:3])
    if flat:
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col + (1,)
        final = em.outputs[0]
    else:
        diff = nt.nodes.new("ShaderNodeBsdfDiffuse")
        diff.inputs["Color"].default_value = (1, 1, 1, 1)
        s2r = nt.nodes.new("ShaderNodeShaderToRGB")
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        nt.links.new(diff.outputs[0], s2r.inputs[0])
        nt.links.new(s2r.outputs[0], ramp.inputs[0])
        els = ramp.color_ramp.elements
        while len(els) < len(LEVELS):
            els.new(0.5)
        for e, (pos, lvl) in zip(els, LEVELS):
            e.position = pos
            e.color = (col[0] * lvl, col[1] * lvl, col[2] * lvl, 1)
        colsock = ramp.outputs[0]
        if spec > 0:
            gl = nt.nodes.new("ShaderNodeBsdfGlossy")
            gl.inputs["Roughness"].default_value = 0.22
            s2 = nt.nodes.new("ShaderNodeShaderToRGB")
            r2 = nt.nodes.new("ShaderNodeValToRGB")
            nt.links.new(gl.outputs[0], s2.inputs[0])
            nt.links.new(s2.outputs[0], r2.inputs[0])
            r2.color_ramp.elements[0].position = 0.55
            r2.color_ramp.elements[0].color = (0, 0, 0, 1)
            r2.color_ramp.elements[1].position = 1.0
            r2.color_ramp.elements[1].color = (spec, spec, spec, 1)
            add = nt.nodes.new("ShaderNodeVectorMath")
            add.operation = "ADD"
            nt.links.new(colsock, add.inputs[0])
            nt.links.new(r2.outputs[0], add.inputs[1])
            colsock = add.outputs[0]
        em = nt.nodes.new("ShaderNodeEmission")
        nt.links.new(colsock, em.inputs["Color"])
        final = em.outputs[0]
    if alpha < 1.0:
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mx = nt.nodes.new("ShaderNodeMixShader")
        mx.inputs[0].default_value = alpha
        nt.links.new(tr.outputs[0], mx.inputs[1])
        nt.links.new(final, mx.inputs[2])
        final = mx.outputs[0]
    nt.links.new(final, out.inputs["Surface"])
    _MATS[key] = m
    return m


def tmat(tint, tone=1.0):
    """Tinted material: white albedo (or debug colour)."""
    return mat(DEBUG_COL[tint] if DEBUG else (1, 1, 1), tone=tone)


# ─────────────────────────────────────────────────────────────
# Rig helpers
# ─────────────────────────────────────────────────────────────

def piv(name, parent, rest, mode="XYZ"):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.02
    bpy.context.scene.collection.objects.link(e)
    rest = Vector(rest)
    if parent:
        e.parent = PIV[parent]["obj"]
        e.location = rest - PIV[parent]["rest"]
    else:
        e.location = rest
    e.rotation_mode = mode
    PIV[name] = {"obj": e, "rest": rest, "base": e.location.copy()}
    return e


def setp(name, rot=(0, 0, 0), off=(0, 0, 0), scale=None):
    p = PIV[name]
    p["obj"].rotation_euler = rot
    p["obj"].location = p["base"] + Vector(off)
    if scale is not None:
        p["obj"].scale = scale


def part(layer, pivot, mesh, material, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), grp=None):
    o = bpy.data.objects.new(layer, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.parent = PIV[pivot]["obj"]
    o.location = Vector(loc) - PIV[pivot]["rest"]
    o.rotation_euler = rot
    o.scale = scale
    mesh.materials.append(material)
    PARTS.append({"obj": o, "layer": layer, "grp": grp})
    return o


def ell(layer, pivot, material, loc, r, rot=(0, 0, 0), grp=None, e=(1, 1), n=(12, 20), deform=None):
    return part(layer, pivot, superquad(r[0], r[1], r[2], e[0], e[1], n[0], n[1], deform=deform),
                material, loc, rot, grp=grp)


# head geometry
HC = Vector((0, 0, 1.43))
HR = (0.40, 0.44, 0.41)


def head_surf(y, z, k=1.0):
    t = 1 - (y / (HR[1] * k)) ** 2 - ((z - HC.z) / (HR[2] * k)) ** 2
    return HR[0] * k * math.sqrt(max(t, 0.0))


def head_pt(theta, lat, k=1.0, extra=0.0):
    """Point on head ellipsoid (theta around z from +x, lat above equator)."""
    return Vector((HR[0] * k * cos(lat) * cos(theta) + extra * cos(theta),
                   HR[1] * k * cos(lat) * sin(theta) + extra * sin(theta),
                   HC.z + HR[2] * k * sin(lat)))


# ─────────────────────────────────────────────────────────────
# Character construction
# ─────────────────────────────────────────────────────────────

def build_character():
    S = lambda *a, **k: tmat(*a, **k)
    F = mat

    # ----- pivots
    piv("world", None, (0, 0, 0))
    piv("root", "world", (0, 0, 0))
    piv("squash", "root", (0, 0, 0))
    piv("hips", "squash", (0, 0, 0.50))
    piv("torso", "hips", (0, 0, 0.56))
    piv("head", "torso", (0, 0, 1.04))
    piv("hair", "head", tuple(HC))
    piv("tail", "head", (0, 0, 1.32))
    for s, n in ((1, "L"), (-1, "R")):
        piv("sh" + n, "torso", (0, s * 0.30, 0.95), "YXZ")
        piv("el" + n, "sh" + n, (0, s * 0.30, 0.75))
        piv("th" + n, "hips", (0, s * 0.12, 0.50), "YXZ")
        piv("kn" + n, "th" + n, (0, s * 0.12, 0.30))
        # brows
        by, bz = s * 0.175, 1.545
        piv("brow" + n, "head", (head_surf(by, bz), by, bz))
    piv("heartp", "world", (0.50, 0.0, 1.90))
    PIV["heartp"]["obj"].rotation_euler = (math.radians(-55), 0, 0)

    skin = S("skin")
    # ----- HEAD (skin) -------------------------------------------------
    ell("skin", "head", skin, HC, HR, n=(18, 36))
    ell("skin", "torso", skin, (0.0, 0, 1.03), (0.10, 0.10, 0.06))               # neck
    ell("skin", "head", skin, (0.0, 0.43, 1.43), (0.06, 0.04, 0.085))             # ears
    ell("skin", "head", skin, (0.0, -0.43, 1.43), (0.06, 0.04, 0.085))
    ell("skin", "head", skin, (head_surf(0, 1.335) + 0.004, 0, 1.335), (0.026, 0.024, 0.02))  # nose

    # ----- FACE (fixed) ------------------------------------------------
    eye_dark = F((0.07, 0.045, 0.09), spec=0.2)
    iris = F((0.36, 0.20, 0.10), spec=0.2)
    white = F((1, 1, 1), flat=True)
    brow_m = F((0.20, 0.11, 0.08))
    for s, n in ((1, "L"), (-1, "R")):
        ey, ez = s * 0.168, 1.385
        ex = head_surf(ey, ez) - 0.018
        psi = math.atan2(ey / HR[1] ** 2, ex / HR[0] ** 2)
        piv("eye" + n, "head", (ex, ey, ez))
        PIV["eye" + n]["obj"].rotation_euler = (0, 0, psi)
        pv = "eye" + n
        c = PIV[pv]["rest"]
        ell("fixed", pv, eye_dark, c, (0.052, 0.068, 0.098), grp="eye_open")
        ell("fixed", pv, iris, c + Vector((0.012, 0, -0.032)), (0.046, 0.056, 0.062), grp="eye_open")
        ell("fixed", pv, white, c + Vector((0.040, -s * 0.020, 0.040)), (0.022, 0.026, 0.032), grp="eye_open")
        ell("fixed", pv, white, c + Vector((0.034, s * 0.026, -0.052)), (0.013, 0.015, 0.017), grp="eye_open")
        # happy arc  ^ ^   and closed line
        pts = [(0.02, s * 0.0 + 0.07 * u, 0.025 * (1 - u * u) - 0.015) for u in (-1, -0.5, 0, 0.5, 1)]
        part("fixed", pv, tube(pts, 0.014, name="happy"), eye_dark,
             loc=c + Vector((0.0, 0, 0.0)), grp="eye_happy")
        pts = [(0.02, 0.07 * u, -0.012 * (1 - u * u) - 0.02) for u in (-1, -0.5, 0, 0.5, 1)]
        part("fixed", pv, tube(pts, 0.013, name="closed"), eye_dark, loc=c, grp="eye_closed")
        # brow
        pb = "brow" + n
        pts = []
        for u in (-1, -0.5, 0, 0.5, 1):
            yy = u * 0.065
            zz = 0.012 * (1 - u * u)
            pts.append((head_surf(PIV[pb]["rest"].y + yy, PIV[pb]["rest"].z + zz) - PIV[pb]["rest"].x + 0.004,
                        yy, zz))
        part("fixed", pb, tube(pts, 0.0115, name="brow"), brow_m, loc=PIV[pb]["rest"])
        # blush
        by, bz = s * 0.285, 1.285
        bx = head_surf(by, bz) - 0.004
        bpsi = math.atan2(by / HR[1] ** 2, bx / HR[0] ** 2)
        ell("fixed", "head", F((1.0, 0.42, 0.50), alpha=0.62, flat=True), (bx, by, bz),
            (0.012, 0.052, 0.033), rot=(0, 0, bpsi))

    mouth_c = F((0.34, 0.10, 0.11))
    mouth_in = F((0.42, 0.06, 0.09))
    tongue = F((1.0, 0.45, 0.52))
    teeth = F((1, 1, 1), flat=True)
    mz = 1.235

    def mpath(w, dz, nn=9):
        pts = []
        for i in range(nn):
            u = -1 + 2 * i / (nn - 1)
            yy, zz = u * w, mz + dz * (1 - u * u)
            pts.append((head_surf(yy, zz) + 0.004, yy, zz))
        return pts

    part("fixed", "head", tube(mpath(0.075, -0.026), 0.0115, name="smile"), mouth_c, grp="m_smile")
    part("fixed", "head", tube(mpath(0.055, 0.020), 0.0115, name="frown"), mouth_c, loc=(0, 0, -0.012),
         grp="m_frown")
    part("fixed", "head", tube(mpath(0.045, 0.0), 0.011, name="flat"), mouth_c, loc=(0, 0, -0.005), grp="m_flat")

    def open_mouth(grp, w, h, depth, zc, tw=0.6, boxy=0.8):
        xs = head_surf(0, zc) - depth * 0.35
        ell("fixed", "head", mouth_in, (xs, 0, zc), (depth, w, h), e=(boxy, 1), grp=grp, n=(10, 20))
        ell("fixed", "head", tongue, (xs + 0.004, 0, zc - h * 0.45), (depth * 0.8, w * tw, h * 0.5), grp=grp,
            n=(8, 14))

    open_mouth("m_open", 0.062, 0.050, 0.03, mz - 0.01)
    open_mouth("m_big", 0.085, 0.072, 0.034, mz - 0.015, boxy=0.7)
    open_mouth("m_shout", 0.06, 0.042, 0.03, mz - 0.01, boxy=0.5)
    ell("fixed", "head", teeth, (head_surf(0, mz + 0.03) - 0.002, 0, mz + 0.034), (0.012, 0.055, 0.012),
        e=(0.6, 0.6), grp="m_shout", n=(6, 12))
    ell("fixed", "head", mouth_in, (head_surf(0, mz - 0.005) - 0.004, 0, mz - 0.005), (0.022, 0.032, 0.036),
        grp="m_o", n=(10, 16))
    ell("fixed", "head", tongue, (head_surf(0, mz - 0.025) - 0.004, 0, mz - 0.024), (0.014, 0.02, 0.014),
        grp="m_o", n=(6, 10))

    # ----- TORSO / JACKET (top) -----------------------------------------
    top = S("top")
    top_d = S("top", 0.84)
    top_dd = S("top", 0.72)
    ell("top", "torso", top, (0, 0, 0.80), (0.235, 0.27, 0.275), n=(16, 32))
    pts, cl = ellipse_path(0.238, 0.274, 40)
    part("top", "torso", tube(pts, 0.036, closed=cl, name="hem"), top_dd, loc=(0, 0, 0.585))  # hem band
    pts, cl = ellipse_path(0.115, 0.13, 28)
    part("top", "torso", tube(pts, 0.04, closed=cl, name="collar"), top_d, loc=(0.012, 0, 1.045),
         rot=(0, 0.28, 0))
    # zip (fixed)
    zp = []
    for z in [1.04 - 0.05 * i for i in range(10)]:
        t = 1 - ((z - 0.80) / 0.275) ** 2
        zp.append((0.235 * math.sqrt(max(t, 0)) + 0.002, 0, z))
    part("fixed", "torso", tube(zp, 0.0105, name="zip"), F((0.88, 0.88, 0.92), spec=0.3))
    ell("fixed", "torso", F((0.95, 0.80, 0.30), spec=0.5), (zp[0][0] + 0.008, 0, 1.0), (0.014, 0.016, 0.035))
    # pockets seams
    for s in (1, -1):
        pp = []
        for u in (0, 0.5, 1):
            zz = 0.70 - 0.08 * u
            yy = s * (0.14 + 0.05 * u)
            xx = 0.235 * math.sqrt(max(1 - (yy / 0.27) ** 2 - ((zz - 0.8) / 0.275) ** 2, 0)) + 0.002
            pp.append((xx, yy, zz))
        part("fixed", "torso", tube(pp, 0.007, name="pocket"), F((0.85, 0.85, 0.9)))

    # ----- ARMS ---------------------------------------------------------
    stripe = F((1, 1, 1))
    for s, n in ((1, "L"), (-1, "R")):
        sh, el = "sh" + n, "el" + n
        ell("top", sh, top, (0, s * 0.30, 0.95), (0.088, 0.088, 0.088))                   # shoulder ball
        ell("top", sh, top, (0, s * 0.30, 0.845), (0.077, 0.077, 0.135))                   # upper sleeve
        ell("top", el, top, (0, s * 0.30, 0.75), (0.07, 0.07, 0.07))                       # elbow ball
        ell("top", el, top, (0, s * 0.30, 0.655), (0.073, 0.073, 0.115))                   # forearm sleeve
        ell("top", el, top_dd, (0, s * 0.30, 0.578), (0.082, 0.082, 0.028))                 # cuff
        ell("skin", el, skin, (0, s * 0.30, 0.545), (0.088, 0.088, 0.085))                  # mitten hand
        ell("skin", el, skin, (0.055, s * 0.285, 0.565), (0.03, 0.03, 0.045), rot=(0, 0.5, 0))  # thumb
        # white sleeve stripes
        ell("fixed", sh, stripe, (0, s * 0.30 + s * 0.073, 0.85), (0.010, 0.010, 0.12))
        ell("fixed", el, stripe, (0, s * 0.30 + s * 0.071, 0.66), (0.010, 0.010, 0.095))

    # ----- LEGS / PANTS ---------------------------------------------------
    pants = S("pants")
    pants_d = S("pants", 0.82)
    ell("pants", "hips", pants, (0, 0, 0.50), (0.215, 0.255, 0.165), n=(14, 28))
    shoe_up = F((0.97, 0.97, 0.99), spec=0.35)
    shoe_sole = F((0.74, 0.77, 0.86))
    shoe_acc = F((1.0, 0.62, 0.30), spec=0.2)
    for s, n in ((1, "L"), (-1, "R")):
        th, kn = "th" + n, "kn" + n
        y = s * 0.12
        ell("pants", th, pants, (0, y, 0.40), (0.105, 0.105, 0.135))
        ell("pants", kn, pants, (0, y, 0.30), (0.096, 0.096, 0.096))
        ell("pants", kn, pants, (0, y, 0.20), (0.098, 0.098, 0.115))
        ell("pants", kn, pants_d, (0, y, 0.115), (0.104, 0.104, 0.03))      # ankle cuff
        ell("fixed", th, stripe, (0, s * 0.222, 0.40), (0.010, 0.010, 0.115))
        ell("fixed", kn, stripe, (0, s * 0.215, 0.20), (0.010, 0.010, 0.09))
        ell("fixed", kn, shoe_sole, (0.045, y, 0.028), (0.162, 0.108, 0.034), e=(0.7, 0.8))
        ell("fixed", kn, shoe_up, (0.05, y, 0.078), (0.150, 0.10, 0.075), e=(0.9, 0.9))
        ell("fixed", kn, shoe_acc, (0.15, y, 0.065), (0.055, 0.075, 0.05))
        ell("fixed", kn, shoe_up, (0.0, y, 0.12), (0.075, 0.085, 0.045))
        for sx in (-0.045, 0.0, 0.045):  # sole sampling points for ground contact
            d = 0.045 + sx
            sz = 0.0 if abs(sx) < 0.01 else 0.016
            e = bpy.data.objects.new("sole", None)
            bpy.context.scene.collection.objects.link(e)
            e.parent = PIV[kn]["obj"]
            e.location = Vector((0.045 + sx * 2.3, y, sz)) - PIV[kn]["rest"]
            SOLES.append(e)

    # ----- floating heart (fixed) ---------------------------------------
    hm = F((0.98, 0.20, 0.34), spec=0.45)
    s = 0.075
    hp = "heartp"
    part("fixed", hp, superquad(s, s * 0.75, s, 0.5, 0.5, 12, 20), hm, rot=(0, math.radians(45), 0),
         grp="heart")
    for sx in (-1, 1):
        ell("fixed", hp, hm, (0.707 * s * sx, 0, 0.707 * s), (s, s * 0.75, s), grp="heart")
    PIV[hp]["rest"] = Vector((0.50, 0.0, 1.90))

    # ===== HAIR ==========================================================
    def cap(layer, pivot, mat_, k, lat0, tilt, flare=0.075, center=(0, 0, 0)):
        sl0 = sin(lat0)

        def d(x, y, z):
            f = 1.0 + flare * min(1.0, max(0.0, (z / (HR[2] * k) - sl0) / 0.45))
            return (x * f, y * f, z)

        o = part(layer, pivot, superquad(HR[0] * k, HR[1] * k, HR[2] * k, 1, 1, 16, 32, lat0=lat0,
                                          deform=d), mat_, loc=tuple(HC + Vector(center)),
                 rot=(0, -tilt, 0))
        return o

    hair = S("hair")
    hair_d = S("hair", 0.8)
    # -- short: cap + fringe + tuft + sideburns
    cap("hair_short", "hair", hair, 1.075, 0.06, 0.45, center=(-0.01, 0, 0.0))
    for y, rr in ((0.0, 0.0), (0.14, 0.1), (-0.14, -0.1), (0.27, 0.2), (-0.27, -0.2)):
        ell("hair_short", "hair", hair, (0.31 - abs(y) * 0.35, y, 1.665 - abs(y) * 0.12),
            (0.085, 0.085, 0.065), rot=(rr, 0.55, 0))
    ell("hair_short", "hair", hair, (-0.03, 0.04, 1.90), (0.065, 0.05, 0.12), rot=(0.0, 0.5, 0.3))
    ell("hair_short", "hair", hair, (0.06, -0.06, 1.88), (0.055, 0.045, 0.10), rot=(0.0, -0.6, -0.4))
    for s_ in (1, -1):
        ell("hair_short", "hair", hair, (0.10, s_ * 0.405, 1.54), (0.075, 0.05, 0.11), rot=(s_ * 0.1, 0, 0))

    # -- long
    cap("hair_long", "hair", hair, 1.075, -0.05, 0.62, center=(-0.01, 0, 0.0))
    for y in (-0.30, -0.15, 0.0, 0.15, 0.30):
        ell("hair_long", "hair", hair, (0.33 - abs(y) * 0.40, y, 1.67 - abs(y) * 0.12),
            (0.09, 0.10, 0.07), rot=(0.0, 0.55, 0))
    for s_ in (1, -1):
        ell("hair_long", "tail", hair, (0.02, s_ * 0.435, 1.20), (0.10, 0.075, 0.30), rot=(s_ * -0.08, 0, 0))
        ell("hair_long", "tail", hair_d, (-0.08, s_ * 0.40, 0.86), (0.10, 0.09, 0.22), rot=(s_ * -0.1, 0, 0))
    ell("hair_long", "tail", hair, (-0.30, 0, 1.12), (0.14, 0.40, 0.46), n=(14, 28))
    ell("hair_long", "tail", hair_d, (-0.30, 0, 0.78), (0.13, 0.38, 0.22), n=(12, 24))
    ell("hair_long", "tail", hair, (-0.29, 0, 0.64), (0.11, 0.30, 0.1), n=(10, 20))

    # -- curly
    cap("hair_curly", "hair", hair, 1.04, 0.1, 0.5, center=(-0.01, 0, 0.0), flare=0.04)
    rings = [(1.30, 3, 0.0, 0.14), (0.95, 5, 0.3, 0.155), (0.58, 8, 0.1, 0.155), (0.22, 10, 0.0, 0.14)]
    for lat, cnt, off, rr in rings:
        for j in range(cnt):
            th = TAU * (j + off) / cnt
            if abs(math.atan2(sin(th), cos(th))) < math.radians(62) and lat < 0.5:
                continue
            p = head_pt(th, lat, 1.0, 0.015)
            ell("hair_curly", "hair", hair if (j + int(lat * 10)) % 2 else hair_d, tuple(p),
                (rr, rr, rr), n=(8, 14))
    for y in (-0.22, -0.07, 0.07, 0.22):    # fringe curls
        p = head_pt(math.atan2(y, 0.34), 0.58, 1.0, 0.02)
        ell("hair_curly", "hair", hair, tuple(p), (0.085, 0.085, 0.085), n=(8, 14))
    ell("hair_curly", "hair", hair, (-0.05, 0, 1.90), (0.15, 0.16, 0.11), n=(10, 18))

    # -- puffs + bow
    cap("hair_puff", "hair", hair, 1.075, 0.06, 0.45, center=(-0.01, 0, 0.0))
    for y, rr in ((0.0, 0.0), (0.14, 0.1), (-0.14, -0.1), (0.27, 0.2), (-0.27, -0.2)):
        ell("hair_puff", "hair", hair, (0.31 - abs(y) * 0.35, y, 1.665 - abs(y) * 0.12),
            (0.085, 0.085, 0.065), rot=(rr, 0.55, 0))
    for s_ in (1, -1):
        ell("hair_puff", "hair", hair, (-0.06, s_ * 0.30, 1.93), (0.20, 0.20, 0.20), n=(14, 24))
        ell("hair_puff", "hair", hair_d, (-0.08, s_ * 0.19, 1.80), (0.075, 0.075, 0.06))
        ell("hair_puff", "hair", hair, (0.10, s_ * 0.04, 1.93), (0.05, 0.09, 0.055), rot=(s_ * 0.9, 0, 0))
    ell("hair_puff", "hair", hair_d, (0.14, 0, 1.935), (0.05, 0.045, 0.045))

    # ===== ACCESSORIES =====================================================
    # glasses
    frame = F((0.12, 0.09, 0.17), spec=0.5)
    lens = F((0.85, 0.95, 1.0), alpha=0.16, flat=True)
    for s, n in ((1, "L"), (-1, "R")):
        pv = "eye" + n
        c = PIV[pv]["rest"] + Vector((0.03, 0, -0.005))
        pts, cl = ellipse_path(0.125, 0.135, 28, plane="yz")
        part("acc_glasses", pv, tube(pts, 0.0125, closed=cl, name="rim"), frame, loc=c)
        part("acc_glasses", pv, superquad(0.004, 0.12, 0.13, 1, 1, 8, 20), lens, loc=c + Vector((0.0, 0, 0)))
        # glint
        ell("acc_glasses", pv, F((1, 1, 1), flat=True, alpha=0.7), c + Vector((0.012, -s * 0.05, 0.075)),
            (0.004, 0.012, 0.03), rot=(0.6 * s, 0, 0))
        # temple (to ear)
        ty = s * 0.40
        pts = [(PIV[pv]["rest"].x + 0.03 - 0.0, s * 0.125, 0.03),
               (0.30, s * 0.40, 1.43), (0.0, s * 0.455, 1.45)]
        part("acc_glasses", "head", tube([(p[0], PIV[pv]["rest"].y + p[1], PIV[pv]["rest"].z + p[2]) if i == 0
                                           else p for i, p in enumerate(pts)], 0.010, nseg=6), frame)
    pts = [(0.37, 0.05, 1.41), (0.40, 0.0, 1.425), (0.37, -0.05, 1.41)]
    part("acc_glasses", "head", tube(pts, 0.011, nseg=6), frame)

    # cap (tinted like the jacket)
    cap_m = S("top", 0.97)
    cap("acc_cap", "hair", cap_m, 1.14, 0.12, 0.38, center=(-0.02, 0, 0.0), flare=0.05)
    ell("acc_cap", "hair", S("top", 0.8), (-0.04, 0, 1.43 + 0.405 * 1.14 + 0.0), (0.04, 0.04, 0.03))
    ell("acc_cap", "hair", cap_m, (0.50, 0, 1.64), (0.20, 0.215, 0.026), rot=(0, 0.12, 0), e=(0.8, 0.7),
        deform=lambda x, y, z: (x, y, z - 0.028 * (y / 0.215) ** 2))
    pts, cl = ellipse_path(0.35, 0.40, 36)
    part("acc_cap", "hair", tube([p for p in pts], 0.022, closed=cl, name="capband"), S("top", 0.78),
         loc=(-0.02, 0, 1.585), rot=(0, -0.38, 0))

    # headphones
    h_band = F((0.17, 0.18, 0.24), spec=0.45)
    h_cup = F((0.97, 0.38, 0.45), spec=0.5)
    h_pad = F((0.30, 0.32, 0.42))
    pts, cl = ellipse_path(0.51, 0.49, 28, 0.0, math.pi, plane="yz")
    pts = [(0.0, p[1], p[2] * 1.0) for p in pts]
    part("acc_headphones", "hair", tube(pts, 0.026, nseg=8, name="hband"), h_band, loc=(0.0, 0, 1.45))
    for s_ in (1, -1):
        ell("acc_headphones", "hair", h_cup, (0.0, s_ * 0.485, 1.43), (0.115, 0.05, 0.125), e=(0.8, 1.0),
            rot=(0, 0, 0), n=(10, 20))
        ell("acc_headphones", "hair", h_pad, (0.0, s_ * 0.45, 1.43), (0.12, 0.03, 0.13), n=(10, 18))
        ell("acc_headphones", "hair", F((1, 0.85, 0.9), spec=0.3), (0.0, s_ * 0.525, 1.43), (0.06, 0.012, 0.065))

    # crown
    gold = F((1.0, 0.78, 0.22), spec=0.6)
    gold_d = F((0.95, 0.62, 0.12), spec=0.5)
    cz = 1.80
    crown_rot = (0, -0.18, 0)
    part("acc_crown", "hair", superquad(0.255, 0.265, 0.075, 1, 0.9, 10, 36), gold_d, loc=(-0.02, 0, cz),
         rot=crown_rot)
    gems = [F((0.95, 0.15, 0.25), spec=0.7), F((0.20, 0.55, 1.0), spec=0.7), F((0.2, 0.85, 0.45), spec=0.7)]
    for i in range(5):
        a = TAU * i / 5 + 0.3
        x, y = 0.245 * cos(a) - 0.02, 0.255 * sin(a)
        part("acc_crown", "hair", superquad(0.07, 0.07, 0.13, 1, 1, 8, 16,
                                           deform=lambda xx, yy, zz: (xx * (1 - 0.8 * max(0, zz / 0.13)),
                                                                     yy * (1 - 0.8 * max(0, zz / 0.13)), zz)),
             gold, loc=(x, y, cz + 0.11), rot=(0, 0, 0))
        ell("acc_crown", "hair", gems[i % 3], (x, y, cz + 0.235), (0.032, 0.032, 0.032), n=(8, 12))
        # gem on band
    ell("acc_crown", "hair", gems[0], (0.255 - 0.02, 0, cz + 0.005), (0.025, 0.04, 0.045), n=(8, 12))

    # chef hat
    chef = F((0.98, 0.98, 1.0))
    part("acc_hat", "hair", superquad(0.285, 0.30, 0.085, 0.6, 1, 10, 32), F((0.93, 0.94, 0.98)),
         loc=(-0.02, 0, 1.815), rot=(0, -0.12, 0))
    for i in range(6):
        a = TAU * i / 6
        ell("acc_hat", "hair", chef, (-0.02 + 0.18 * cos(a), 0.19 * sin(a), 1.97), (0.14, 0.14, 0.13),
            n=(10, 16))
    ell("acc_hat", "hair", chef, (-0.02, 0, 2.03), (0.20, 0.2, 0.14), n=(12, 20))

    # santa hat
    red = F((0.90, 0.10, 0.14), spec=0.15)
    fluff = F((1, 1, 1))

    def bend(x, y, z):
        t = max(0.0, (z + 0.2) / 0.4)    # 0..1
        return (x * (1 - 0.88 * t) - 0.30 * t * t, y * (1 - 0.88 * t), z)

    ell("acc_santa_hat", "hair", red, (-0.02, 0, 1.99), (0.31, 0.32, 0.2), e=(1.0, 1.0), deform=bend, n=(14, 28),
        rot=(0, -0.05, 0))
    pts, cl = ellipse_path(0.31, 0.33, 36)
    part("acc_santa_hat", "hair", tube(pts, 0.055, closed=cl, name="fluff", nseg=10), fluff, loc=(-0.02, 0, 1.83),
         rot=(0, -0.2, 0))
    ell("acc_santa_hat", "hair", fluff, (-0.29, 0, 1.99), (0.075, 0.075, 0.075), n=(10, 16))

    # bunny ears
    ear = F((0.99, 0.97, 0.97))
    ear_in = F((1.0, 0.65, 0.76))
    for s_ in (1, -1):
        ell("acc_bunny_ears", "hair", ear, (-0.06, s_ * 0.17, 2.0), (0.062, 0.095, 0.27), rot=(s_ * -0.22, 0.1, 0),
            n=(12, 20))
        ell("acc_bunny_ears", "hair", ear_in, (-0.045, s_ * 0.17 + s_ * 0.005, 2.0), (0.052, 0.062, 0.24),
            rot=(s_ * -0.22, 0.1, 0), n=(12, 20))
    pts, cl = ellipse_path(0.43, 0.46, 24, math.radians(20), math.radians(160), plane="yz")
    part("acc_bunny_ears", "hair", tube([(0.0, p[1], p[2]) for p in pts], 0.022, nseg=6), F((0.95, 0.5, 0.65)),
         loc=(0.0, 0, 1.46))

    # pumpkin hat
    pump = F((1.0, 0.50, 0.08), spec=0.2)
    pump_d = F((0.92, 0.38, 0.05), spec=0.2)
    pz = 1.93
    for i in range(7):
        a = TAU * i / 7
        part("acc_pumpkin_hat", "hair", superquad(0.115, 0.095, 0.165, 1, 1, 10, 16),
             pump if i % 2 else pump_d,
             loc=(-0.02 + 0.115 * cos(a), 0.115 * sin(a), pz), rot=(0, 0, a))
    ell("acc_pumpkin_hat", "hair", pump, (-0.02, 0, pz), (0.2, 0.2, 0.17), n=(12, 20))
    green = F((0.28, 0.62, 0.20), spec=0.2)
    ell("acc_pumpkin_hat", "hair", green, (-0.02, 0, pz + 0.19), (0.04, 0.04, 0.07),
        deform=lambda x, y, z: (x + 0.5 * z * z * 3, y, z), n=(8, 12))
    part("acc_pumpkin_hat", "hair", tube([(-0.0, 0.03, pz + 0.11), (0.06, 0.12, pz + 0.17), (0.04, 0.18, pz + 0.11)],
                                         0.012, nseg=6), green)
    # jack-o-lantern face
    face_c = F((0.25, 0.08, 0.02))
    for s_ in (1, -1):
        ell("acc_pumpkin_hat", "hair", face_c, (0.185, s_ * 0.08, pz + 0.03), (0.02, 0.045, 0.04), e=(0.5, 0.7),
            n=(6, 3 + 3))

    # -- visor (sci-fi neon visor)
    visor_m = F((0.18, 0.88, 0.96), spec=0.7)
    part("acc_visor", "head", superquad(0.06, 0.24, 0.075, 0.8, 0.5, 10, 18), visor_m,
         loc=(0.35, 0, HC.z - 0.02), rot=(0, 0.05, 0))
    frame_v = F((0.18, 0.16, 0.28), spec=0.4)
    part("acc_visor", "head", tube([(0.30, 0.24, HC.z - 0.01), (0.0, 0.36, HC.z + 0.02)], 0.016, nseg=6), frame_v)
    part("acc_visor", "head", tube([(0.30, -0.24, HC.z - 0.01), (0.0, -0.36, HC.z + 0.02)], 0.016, nseg=6), frame_v)

    # -- mask (masquerade party mask)
    mask_m = F((0.55, 0.22, 0.85), spec=0.45)
    part("acc_mask", "head", superquad(0.05, 0.26, 0.11, 0.6, 0.4, 10, 18), mask_m, loc=(0.35, 0, HC.z - 0.01))
    gold_m = F((0.98, 0.80, 0.22), spec=0.6)
    for s_ in (1, -1):
        pts_m, cl_m = ellipse_path(0.06, 0.06, 20, plane="yz")
        part("acc_mask", "head", tube(pts_m, 0.012, closed=cl_m), gold_m, loc=(0.37, s_ * 0.13, HC.z - 0.01))

    # -- bowtie (on torso collar)
    bow_m = F((0.95, 0.22, 0.42), spec=0.3)
    for s_ in (1, -1):
        ell("acc_bowtie", "torso", bow_m, (0.24, s_ * 0.065, 1.06), (0.03, 0.06, 0.045), rot=(s_ * 0.25, 0, 0))
    ell("acc_bowtie", "torso", bow_m, (0.25, 0.0, 1.06), (0.025, 0.025, 0.025))

    # -- monocle
    mon_rim = F((0.98, 0.80, 0.22), spec=0.6)
    pts_mo, cl_mo = ellipse_path(0.082, 0.082, 24, plane="yz")
    part("acc_monocle", "head", tube(pts_mo, 0.012, closed=cl_mo), mon_rim, loc=(0.36, -0.145, HC.z - 0.01))
    part("acc_monocle", "head", tube([(0.35, -0.22, HC.z - 0.04), (0.28, -0.28, 1.15)], 0.008, nseg=5), mon_rim)

    # -- antenna (cute glowing bobble antenna)
    ant_m = F((0.25, 0.28, 0.42), spec=0.5)
    part("acc_antenna", "hair", tube([(0.0, 0.0, 1.88), (-0.02, 0.04, 2.10)], 0.015, nseg=6), ant_m)
    ell("acc_antenna", "hair", F((0.25, 0.95, 0.72), spec=0.5), (-0.02, 0.04, 2.13), (0.055, 0.055, 0.055))

    # -- propeller (colorful propeller beanie)
    beanie_m = F((0.22, 0.65, 0.98), spec=0.25)
    cap("acc_propeller", "hair", beanie_m, 1.08, 0.14, 0.45, center=(-0.01, 0, 0.02))
    prop_m = F((0.98, 0.82, 0.22), spec=0.4)
    ell("acc_propeller", "hair", prop_m, (-0.01, 0, 1.94), (0.18, 0.035, 0.018), rot=(0, 0, 0.4))
    ell("acc_propeller", "hair", F((0.96, 0.28, 0.48), spec=0.4), (-0.01, 0, 1.96), (0.035, 0.035, 0.035))


# ─────────────────────────────────────────────────────────────
# Animation
# ─────────────────────────────────────────────────────────────

def P(**kw):
    d = dict(lift=0.0, ox=0.0, oy=0.0, yaw=0.0, sq=(1.0, 1.0), hip=(0, 0, 0), tor=(0, 0, 0), head=(0, 0, 0),
             aL=(0.12, 0.0, 0.0), aR=(0.12, 0.0, 0.0), eL=(0.0, 0.0), eR=(0.0, 0.0),
             lL=(0.0, 0.0), lR=(0.0, 0.0), kL=0.0, kR=0.0, eyes="open", mouth="smile", brow=(0.0, 0.0),
             heart=0.0, bob=0.0)
    d.update(kw)
    return d


def pose_idle(i, n):
    ph = TAU * i / n
    b = sin(ph)
    return P(sq=(1 - 0.012 * b, 1 + 0.02 * b), head=(0.02 * sin(ph - 0.6), 0.04 * sin(ph - 0.9), 0.0),
             aL=(0.13 + 0.03 * b, 0.02 * b, 0), aR=(0.13 + 0.03 * b, -0.02 * b, 0),
             eL=(0.1, 0), eR=(0.1, 0), tor=(0, -0.02 * b, 0),
             eyes="closed" if i == n - 1 else "open", bob=0.02 * b)


def pose_walk(i, n):
    ph = TAU * i / n
    s, c = sin(ph), cos(ph)
    return P(lL=(0.6 * s, 0.03), lR=(-0.6 * s, 0.03), kL=0.12 + 0.95 * max(0, c), kR=0.12 + 0.95 * max(0, -c),
             aL=(0.12, -0.75 * s, 0), aR=(0.12, 0.75 * s, 0),
             eL=(0.35 + 0.45 * max(0, -s), 0), eR=(0.35 + 0.45 * max(0, s), 0),
             tor=(0.03 * c, 0.08, 0.16 * s), hip=(0.04 * c, 0, -0.1 * s), head=(-0.02 * c, -0.04, -0.07 * s),
             bob=0.04 * cos(2 * ph), mouth="smile")


def pose_wave(i, n):
    ph = TAU * i / n
    s, c = sin(ph), cos(ph)
    return P(aR=(2.15, 0.30, 0.0), eR=(0.55, 0.55 * s), aL=(0.14, 0.02, 0.0), eL=(0.1, 0),
             head=(0.10 + 0.04 * s, 0.0, 0.0), tor=(-0.05 + 0.03 * s, 0, 0),
             hip=(0.03 * s, 0, 0), sq=(1 - 0.012 * c, 1 + 0.02 * c),
             kL=0.08 + 0.05 * max(0, c), kR=0.08 + 0.05 * max(0, -c), lL=(0.04 * max(0, c), 0),
             eyes="happy" if i in (0, 1, 3, 4) else "open", mouth="open" if i in (1, 4) else "smile", bob=0.02 * c)


def pose_dance(i, n):
    ph = TAU * i / n
    s, c = sin(ph), cos(ph)
    k = 0.5 + 0.5 * cos(2 * ph)
    return P(oy=0.05 * s, hip=(0.14 * s, 0, 0.0), tor=(-0.08 * s, 0.05, 0.22 * c), head=(0.14 * sin(ph + 0.6), 0.0, -0.1 * c),
             lL=(0.28 * k, 0.05 + 0.1 * max(0, s)), lR=(0.28 * k, 0.05 + 0.1 * max(0, -s)), kL=0.1 + 0.5 * k + 0.25 * max(0, s),
             kR=0.1 + 0.5 * k + 0.25 * max(0, -s),
             aL=(1.55 + 0.9 * s, 0.25, 0), aR=(1.55 - 0.9 * s, 0.25, 0), eL=(0.5 + 0.2 * c, 0.0), eR=(0.5 - 0.2 * c, 0.0),
             sq=(1 + 0.02 * (1 - k), 1 - 0.04 * (1 - k)), eyes="happy", mouth="open", bob=0.05 * cos(2 * ph))


JUMP = [
    dict(sq=(1.08, 0.86), lL=(0.55, 0.05), lR=(0.55, 0.05), kL=1.1, kR=1.1, aL=(0.35, -0.8, 0), aR=(0.35, -0.8, 0),
         eL=(0.3, 0), eR=(0.3, 0), tor=(0, 0.22, 0), head=(0, 0.1, 0), lift=0.0, eyes="closed", mouth="flat"),
    dict(sq=(0.94, 1.10), lL=(-0.05, 0), lR=(-0.05, 0), kL=0.0, kR=0.0, aL=(0.5, 2.2, 0), aR=(0.5, 2.2, 0),
         eL=(0.2, 0), eR=(0.2, 0), tor=(0, -0.08, 0), head=(0, -0.12, 0), lift=0.07, eyes="open", mouth="open"),
    dict(sq=(0.98, 1.03), lL=(0.35, 0.05), lR=(0.45, 0.05), kL=0.8, kR=0.9, aL=(2.3, 0.35, 0), aR=(2.3, 0.35, 0),
         eL=(0.35, 0), eR=(0.35, 0), tor=(0, -0.05, 0), head=(0, -0.1, 0), lift=0.17, eyes="open", mouth="big"),
    dict(sq=(1.0, 1.0), lL=(0.65, 0.08), lR=(0.7, 0.08), kL=1.2, kR=1.15, aL=(2.1, 0.2, 0), aR=(2.1, 0.2, 0),
         eL=(0.45, 0), eR=(0.45, 0), tor=(0, 0.04, 0), head=(0, -0.05, 0), lift=0.22, eyes="happy", mouth="big"),
    dict(sq=(0.99, 1.02), lL=(0.28, 0.06), lR=(0.22, 0.06), kL=0.5, kR=0.4, aL=(1.3, 0.1, 0), aR=(1.3, 0.1, 0),
         eL=(0.3, 0), eR=(0.3, 0), tor=(0, 0.0, 0), head=(0, 0.0, 0), lift=0.10, eyes="open", mouth="open"),
    dict(sq=(1.08, 0.88), lL=(0.5, 0.05), lR=(0.5, 0.05), kL=1.0, kR=1.0, aL=(0.7, -0.3, 0), aR=(0.7, -0.3, 0),
         eL=(0.3, 0), eR=(0.3, 0), tor=(0, 0.18, 0), head=(0, 0.1, 0), lift=0.0, eyes="happy", mouth="smile"),
]


def pose_jump(i, n):
    return P(**JUMP[i])


def pose_clap(i, n):
    tog = [0.0, 1.0, 0.15, 1.0][i]
    return P(aL=(-0.30 + 0.55 * (1 - tog), 0.95, 0), aR=(-0.30 + 0.55 * (1 - tog), 0.95, 0),
             eL=(1.0, 0.55 * tog), eR=(1.0, 0.55 * tog),
             lift=0.025 * (i % 2), sq=(1 - 0.01 * (i % 2), 1 + 0.02 * (i % 2)), head=(0.05 * (1 if i < 2 else -1), 0.04, 0),
             tor=(0, 0.04, 0), kL=0.1 + 0.1 * (i % 2), kR=0.1 + 0.1 * (i % 2), eyes="happy", mouth="open" if tog > 0.5 else "smile",
             bob=0.03 * (i % 2))


def pose_laugh(i, n):
    a = 1 if i % 2 == 0 else -1
    return P(head=(0.05 * a, -0.28, 0.0), tor=(0.05 * a, -0.10, 0.05 * a), lift=0.03 * (i % 2), sq=(1 + 0.015 * a, 1 - 0.02 * a),
             aL=(0.15, 0.55, 0), aR=(0.15, 0.55, 0), eL=(1.35, 0.1), eR=(1.35, 0.1), kL=0.12, kR=0.12,
             hip=(0.04 * a, 0, 0), eyes="happy", mouth="big", bob=0.05 * a)


def pose_angry(i, n):
    st = [("R", 1.0), ("R", 0.0), ("L", 1.0), ("L", 0.0)][i]
    side, up = st
    kw = dict(brow=(-0.045, 0.55), eyes="open", mouth="shout" if up > 0.5 else "frown", head=(0, 0.14, 0.09 * (1 if i < 2 else -1)),
              tor=(0.0, 0.12, 0.06 * (1 if i < 2 else -1)),
              aL=(0.30, 0.15, 0), aR=(0.30, 0.15, 0), eL=(0.95 + 0.25 * up, 0), eR=(0.95 + 0.25 * (1 - up) * (1 if i else 0), 0),
              sq=(1.0 + 0.04 * (1 - up), 1.0 - 0.05 * (1 - up)), bob=-0.03 * (1 - up))
    if side == "R":
        kw.update(lR=(0.45 * up, 0.0), kR=1.0 * up, hip=(-0.05 * up, 0, 0))
    else:
        kw.update(lL=(0.45 * up, 0.0), kL=1.0 * up, hip=(0.05 * up, 0, 0))
    return P(**kw)


def pose_heart(i, n):
    ph = TAU * i / n
    s, c = sin(ph), cos(ph)
    return P(aL=(0.95, 0.55, 0), aR=(0.95, 0.55, 0), eL=(2.35, 0.2 * s), eR=(2.35, -0.2 * s),
             head=(0.15 * s, 0.04, 0.0), tor=(0.06 * s, 0, 0), hip=(-0.05 * s, 0, 0),
             sq=(1 - 0.02 * c, 1 + 0.035 * c), kL=0.1 + 0.15 * max(0, -c), kR=0.1 + 0.15 * max(0, -c), lift=0.0,
             eyes="happy", mouth="smile" if i % 2 == 0 else "o", heart=0.8 + 0.25 * (0.5 + 0.5 * c) if i != 0 else 0.9, bob=0.03 * c,
             brow=(0.01, -0.15))


def pose_sit(i, n):
    ph = TAU * i / n
    b = sin(ph)
    return P(lL=(1.25, 0), lR=(1.25, 0), kL=1.25, kR=1.25,
             aL=(0.30, 0.08, 0), aR=(0.30, -0.08, 0), eL=(0.45, 0), eR=(0.45, 0),
             tor=(0, 0.04 + 0.015 * b, 0), head=(0.02 * b, -0.03, 0),
             bob=0.012 * b, sq=(1 - 0.01 * b, 1 + 0.015 * b), eyes="open", mouth="smile")


POSES = {"idle": pose_idle, "walk": pose_walk, "wave": pose_wave, "dance": pose_dance, "jump": pose_jump,
         "clap": pose_clap, "laugh": pose_laugh, "angry": pose_angry, "heart": pose_heart, "sit": pose_sit}
ANIM_N = {a[0]: a[1] for a in ANIMS}
ANIM_LOOP = {a[0]: a[3] for a in ANIMS}


def pose_at(anim, i):
    return POSES[anim](i, ANIM_N[anim])


def set_group(g, on):
    STATE[g] = on


def apply_pose(anim, i):
    p = pose_at(anim, i)
    # previous pose for secondary motion (hair / ears bounce)
    n = ANIM_N[anim]
    j = (i - 1) % n if ANIM_LOOP[anim] else max(i - 1, 0)
    q = pose_at(anim, j)
    dlift = p["lift"] - q["lift"]
    dbob = p["bob"] - q["bob"]
    hair_pitch = 0.9 * (q["head"][1] - p["head"][1]) - 1.8 * (dlift + dbob) - 0.6 * (p["tor"][1] - q["tor"][1])
    hair_roll = 1.2 * (q["head"][0] - p["head"][0]) + 0.8 * (q["hip"][0] - p["hip"][0]) + 0.6 * (q["tor"][0] - p["tor"][0])
    hair_yaw = 0.8 * (q["head"][2] - p["head"][2])
    hair_pitch = max(-0.35, min(0.35, hair_pitch))
    hair_roll = max(-0.35, min(0.35, hair_roll))
    hair_yaw = max(-0.25, min(0.25, hair_yaw))

    setp("root", rot=(0, 0, YAW), scale=(CHAR_SCALE,) * 3)
    setp("squash", off=(p["ox"], p["oy"], 0), scale=(p["sq"][0], p["sq"][0], p["sq"][1]))
    setp("hips", rot=p["hip"])
    setp("torso", rot=p["tor"])
    setp("head", rot=(p["head"][0], p["head"][1] + HEAD_PITCH, p["head"][2]))
    setp("hair", rot=(hair_roll, hair_pitch, hair_yaw))
    setp("tail", rot=(hair_roll * 1.4, hair_pitch * 1.5 - 0.0, hair_yaw))
    for n_, s, a, e, l, k in (("L", 1, p["aL"], p["eL"], p["lL"], p["kL"]), ("R", -1, p["aR"], p["eR"], p["lR"], p["kR"])):
        setp("sh" + n_, rot=(s * a[0], -a[1], s * a[2]))
        setp("el" + n_, rot=(s * e[1], -e[0], 0))
        setp("th" + n_, rot=(s * l[1], -l[0], 0))
        setp("kn" + n_, rot=(0, k, 0))
        setp("brow" + n_, rot=(s * p["brow"][1], 0, 0), off=(0, 0, p["brow"][0]))
    # expression groups
    for g in ("eye_open", "eye_happy", "eye_closed"):
        set_group(g, g == "eye_" + p["eyes"])
    for g in ("m_smile", "m_open", "m_big", "m_o", "m_frown", "m_shout", "m_flat"):
        set_group(g, g == "m_" + p["mouth"])
    set_group("heart", p["heart"] > 0)
    if p["heart"] > 0:
        PIV["heartp"]["obj"].scale = (p["heart"],) * 3
        PIV["heartp"]["obj"].location = PIV["heartp"]["base"] + Vector((0.0, 0, 0.04 * sin(TAU * i / 4)))
    # ground contact (feet on z=0), then lift
    PIV["root"]["obj"].location = Vector((0, 0, 0))
    bpy.context.view_layer.update()
    zmin = min(s_.matrix_world.translation.z for s_ in SOLES)
    PIV["root"]["obj"].location = Vector((0, 0, -zmin + p["lift"]))


# ─────────────────────────────────────────────────────────────
# Scene / render
# ─────────────────────────────────────────────────────────────

def setup_scene(view="game"):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = CW * SS
    scene.render.resolution_y = CH * SS
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.filter_size = 1.0
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.color_depth = "8"
    scene.render.dither_intensity = 0.0
    scene.view_settings.view_transform = "Standard"
    try:
        scene.view_settings.look = "None"
    except Exception:
        pass
    scene.view_settings.exposure = 0.0
    scene.view_settings.gamma = 1.0
    scene.display_settings.display_device = "sRGB"
    try:
        scene.eevee.taa_render_samples = 12
        scene.eevee.use_raytracing = False
    except Exception:
        pass
    try:
        scene.use_nodes = False
    except Exception:
        pass

    world = bpy.data.worlds.new("W")
    try:
        world.use_nodes = True
    except Exception:
        pass
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (1.0, 0.98, 0.95, 1)
    bg.inputs[1].default_value = 0.34
    scene.world = world

    def sun(name, frm, energy, color, angle):
        ld = bpy.data.lights.new(name, "SUN")
        ld.energy = energy
        ld.color = color
        ld.angle = angle
        o = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(o)
        d = -Vector(frm).normalized()
        o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        return o

    sun("key", (-0.55, -0.62, 0.80), 2.3, (1.0, 0.97, 0.92), math.radians(25))
    sun("fill", (0.85, -0.25, 0.35), 0.75, (1.0, 0.90, 0.80), math.radians(40))
    sun("top", (0.0, 0.2, 1.0), 0.35, (1, 1, 1), math.radians(40))

    cd = bpy.data.cameras.new("cam")
    cd.type = "ORTHO"
    cd.clip_start = 0.1
    cd.clip_end = 60
    cam = bpy.data.objects.new("cam", cd)
    scene.collection.objects.link(cam)
    scene.camera = cam
    if view == "game":
        cd.ortho_scale = CH / PPU
        up = Vector((0, sin(ELEV), cos(ELEV)))
        d = Vector((0, cos(ELEV), -sin(ELEV)))
        # anchor is (ANCHOR_y - CH/2) px BELOW the frame centre -> centre = anchor + up * that
        center = up * ((ANCHOR[1] - CH / 2) / PPU)
        # horizontal: anchor x == CW/2 -> no shift
        cam.location = center - d * 20
        cam.rotation_euler = (math.radians(90) - ELEV, 0, 0)
    elif view == "front":
        cd.ortho_scale = 2.5
        cam.location = (20, 0, 1.0)
        cam.rotation_euler = (math.radians(90), 0, math.radians(90))
    elif view == "side":
        cd.ortho_scale = 2.5
        cam.location = (0, -20, 1.0)
        cam.rotation_euler = (math.radians(90), 0, 0)
    return scene


def set_visibility(mode, layer=None, hair=None, acc=None):
    """mode: 'layer' | 'alpha' | 'dev'."""
    for p in PARTS:
        o, lay, grp = p["obj"], p["layer"], p["grp"]
        if grp is not None and not STATE.get(grp, False):
            o.hide_render = True
            o.is_holdout = False
            continue
        if mode == "dev":
            vis = lay in BODY or lay == hair or lay == acc
            hold = False
        elif mode == "alpha":
            vis = lay in BODY
            hold = False
        elif layer in BODY:
            vis = lay in BODY
            hold = vis and lay != layer
        else:
            vis = lay == layer or lay in BODY
            hold = lay in BODY
        o.hide_render = not vis
        o.is_holdout = bool(hold and vis)


TMP_PNG = os.path.join(WORK, "_tmp_%d.png" % os.getpid())


def render_cell():
    scene = bpy.context.scene
    scene.render.filepath = TMP_PNG
    bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(TMP_PNG, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    arr = arr.reshape(h, w, 4)[::-1]
    return downsample(arr)


def downsample(arr):
    """premultiplied box downsample by SS, returns float straight RGBA (h/SS, w/SS, 4)."""
    h, w, _ = arr.shape
    a = arr[..., 3:4]
    pm = np.concatenate([arr[..., :3] * a, a], axis=-1)
    pm = pm.reshape(h // SS, SS, w // SS, SS, 4).mean(axis=(1, 3))
    al = pm[..., 3:4]
    rgb = np.where(al > 1e-4, pm[..., :3] / np.maximum(al, 1e-4), 0.0)
    return np.concatenate([np.clip(rgb, 0, 1), al], axis=-1)


def to_u8(a):
    return np.clip(a * 255.0 + 0.5, 0, 255).astype(np.uint8)


def render_layers(layers):
    os.makedirs(WORK, exist_ok=True)
    for layer in layers:
        t0 = time.time()
        out = np.zeros((len(FRAMES), CH, CW, 4), np.uint8)
        for k, (anim, i) in enumerate(FRAMES):
            apply_pose(anim, i)
            if layer == "_full":
                set_visibility("alpha")
            else:
                set_visibility("layer", layer=layer)
            out[k] = to_u8(render_cell())
        np.save(os.path.join(WORK, layer + ".npy"), out)
        print("[miraggio] layer %-16s %5.1fs  nonzero=%d" % (layer, time.time() - t0, int((out[..., 3] > 0).sum())))


# ─────────────────────────────────────────────────────────────
# Image I/O (via bpy images, numpy based)
# ─────────────────────────────────────────────────────────────

def save_rgba(path, arr, fmt="PNG", quality=90):
    """arr uint8 (h, w, 4), top-down, straight alpha, no colour conversion."""
    h, w = arr.shape[:2]
    img = bpy.data.images.new("tmp_save", w, h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    img.pixels.foreach_set((arr[::-1].astype(np.float32) / 255.0).ravel())
    img.file_format = fmt
    img.filepath_raw = path
    img.save(quality=quality)
    bpy.data.images.remove(img)


def load_rgba(path):
    img = bpy.data.images.load(path, check_existing=False)
    img.colorspace_settings.name = "Non-Color"
    img.alpha_mode = "CHANNEL_PACKED"
    w, h = img.size
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    bpy.data.images.remove(img)
    return to_u8(arr.reshape(h, w, 4)[::-1])


# ─────────────────────────────────────────────────────────────
# Pack / contact sheets
# ─────────────────────────────────────────────────────────────

def seam_fix(arrs):
    """Avoid anti-alias seams between the always-present body layers."""
    full = arrs["_full"][..., 3].astype(np.float32) / 255.0
    names = [n for n in BODY]
    al = {n: arrs[n][..., 3].astype(np.float32) / 255.0 for n in names}
    for idx, n in enumerate(names[:-1]):
        later = np.zeros_like(full)
        for m in names[idx + 1:]:
            later = np.maximum(later, al[m])
        boost = (al[n] > 0.08) & (later > 0.02) & (al[n] < full)
        new = np.where(boost, full, al[n])
        arrs[n][..., 3] = to_u8(new)
    return arrs


def sheet_of(arr):
    sheet = np.zeros((len(ANIMS) * CH, COLS * CW, 4), np.uint8)
    for k, (anim, i) in enumerate(FRAMES):
        r, c = ANIM_ROW[anim], i
        sheet[r * CH:(r + 1) * CH, c * CW:(c + 1) * CW] = arr[k]
    return sheet


def pack():
    arrs = {}
    for n in ORDER + ["_full"]:
        pth = os.path.join(WORK, n + ".npy")
        if not os.path.exists(pth):
            raise SystemExit("[miraggio] missing cache for layer %s (run layers=%s)" % (n, n))
        arrs[n] = np.load(pth)
    arrs = seam_fix(arrs)
    os.makedirs(OUT, exist_ok=True)
    total = 0
    edge_issues = []
    for n in ORDER:
        a = arrs[n].copy()
        a[a[..., 3] == 0] = 0
        for k, (anim, i) in enumerate(FRAMES):
            al = a[k][..., 3]
            if al[0].max() > 0 or al[:, 0].max() > 0 or al[:, -1].max() > 0 or al[-1].max() > 0:
                edge_issues.append("%s/%s%d" % (n, anim, i))
        path = os.path.join(OUT, n + ".webp")
        save_rgba(path, sheet_of(a), "WEBP", WEBP_QUALITY)
        sz = os.path.getsize(path)
        total += sz
        print("[miraggio] %-16s %7d bytes" % (path.replace(ROOT + "/", ""), sz))
    meta = {
        "cell": [CW, CH], "anchor": list(ANCHOR), "cols": COLS, "ppu": PPU,
        "anims": {a[0]: {"row": ANIM_ROW[a[0]], "frames": a[1], "fps": a[2], "loop": a[3]} for a in ANIMS},
        "layers": {n: {"file": n + ".webp", "tint": LAYER_TINT[n]} for n in ORDER},
        "order": ORDER,
        "notes": "Generated by tools/blender/miraggio_characters.py. Hair layers and accessories are mutually "
                 "exclusive. Tinted layers are gray shading (0.56..1.0) on white albedo: multiply by the colour.",
    }
    with open(os.path.join(OUT, "meta.json"), "w") as f:
        json.dump(meta, f, indent=2)
    print("[miraggio] total payload %.2f MB; cells touching the border: %s" % (total / 1e6, edge_issues[:20] or "none"))
    shutil.rmtree(WORK, ignore_errors=True)
    contact()


def hex2rgb(h):
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) for i in (0, 2, 4)], np.float32) / 255.0


def compose(sheets, cfg, anim, i):
    r, c = ANIM_ROW[anim], i
    out = np.zeros((CH, CW, 4), np.float32)
    for n in ORDER:
        if n in BODY or n == cfg.get("hair") or n == cfg.get("acc") or n in cfg.get("extra", ()):
            cell = sheets[n][r * CH:(r + 1) * CH, c * CW:(c + 1) * CW].astype(np.float32) / 255.0
            rgb, a = cell[..., :3], cell[..., 3:4]
            t = LAYER_TINT[n]
            if t:
                rgb = rgb * hex2rgb(cfg[t])
            oa = out[..., 3:4]
            na = a + oa * (1 - a)
            nrgb = np.where(na > 1e-5, (rgb * a + out[..., :3] * oa * (1 - a)) / np.maximum(na, 1e-5), 0)
            out = np.concatenate([nrgb, na], -1)
    return out


def over_bg(cell, bg):
    return cell[..., :3] * cell[..., 3:4] + np.array(bg, np.float32) * (1 - cell[..., 3:4])


def contact():
    os.makedirs(PREV, exist_ok=True)
    sheets = {n: load_rgba(os.path.join(OUT, n + ".webp")) for n in ORDER}
    bg = (0.80, 0.88, 0.84)
    chars = [
        dict(skin="#ffe0bd", pants="#3b4a8c", top="#ff5d9e", hair="#d9a441", hair_l="hair_short", acc=None),
        dict(skin="#8d5a2b", pants="#e8e2d0", top="#5b3bd6", hair="#2b1b0e", hair_l="hair_long", acc="acc_glasses"),
        dict(skin="#f1c27d", pants="#222831", top="#2fb36f", hair="#c0392b", hair_l="hair_curly", acc="acc_cap"),
        dict(skin="#c68642", pants="#7a3b2e", top="#ffb020", hair="#ecf0f1", hair_l="hair_puff", acc="acc_crown"),
    ]
    # 1) 4 characters x 9 anims (one representative frame each)
    pick = {"idle": 0, "walk": 2, "wave": 2, "dance": 1, "jump": 3, "clap": 1, "laugh": 0, "angry": 0, "heart": 1, "sit": 0}
    rows = []
    for ch_ in chars:
        cfg = dict(ch_, hair=ch_["hair_l"])
        cfg["hair"] = ch_["hair_l"]
        cfg2 = dict(skin=ch_["skin"], pants=ch_["pants"], top=ch_["top"], hair=ch_["hair"])
        # compose() reads the *colour* from cfg[tint] and the layer name from cfg['hair_layer']
        cfg2["hair_layer"] = ch_["hair_l"]
        rows.append(np.concatenate([over_bg(compose_cfg(sheets, cfg2, ch_, a, pick[a]), bg) for a, *_ in ANIMS], axis=1))
    img = np.concatenate(rows, axis=0)
    save_rgba(os.path.join(PREV, "contact_chars.png"), to_u8(np.concatenate([img, np.ones(img.shape[:2] + (1,))], -1)))
    # 2) all frames of char 0 and char 1
    for ci in (0, 1):
        ch_ = chars[ci]
        cfg2 = dict(skin=ch_["skin"], pants=ch_["pants"], top=ch_["top"], hair=ch_["hair"], hair_layer=ch_["hair_l"])
        grid = np.zeros((len(ANIMS) * CH, COLS * CW, 3), np.float32) + np.array(bg, np.float32)
        for a, nfr, *_ in ANIMS:
            for i in range(nfr):
                cell = over_bg(compose_cfg(sheets, cfg2, ch_, a, i), bg)
                r = ANIM_ROW[a]
                grid[r * CH:(r + 1) * CH, i * CW:(i + 1) * CW] = cell
        save_rgba(os.path.join(PREV, "contact_frames_%d.png" % ci), to_u8(np.concatenate([grid, np.ones(grid.shape[:2] + (1,))], -1)))
    # 3) hair/accessory gallery
    cfg_base = dict(skin="#ffe0bd", pants="#3b4a8c", top="#ff5d9e", hair="#d9a441")
    gal = [(h, None) for h in HAIRS] + [(None, a) for a in ACCS]
    rows, row = [], []
    for k, (h, a) in enumerate(gal):
        cfg2 = dict(cfg_base, hair_layer=h)
        ch_ = dict(acc=a)
        row.append(over_bg(compose_cfg(sheets, cfg2, ch_, "idle", 1), bg))
        if len(row) == 6:
            rows.append(np.concatenate(row, 1))
            row = []
    if row:
        while len(row) < 6:
            row.append(np.zeros_like(row[0]) + np.array(bg, np.float32))
        rows.append(np.concatenate(row, 1))
    img = np.concatenate(rows, 0)
    save_rgba(os.path.join(PREV, "contact_gallery.png"), to_u8(np.concatenate([img, np.ones(img.shape[:2] + (1,))], -1)))
    print("[miraggio] contact sheets ->", PREV)


def compose_cfg(sheets, cfg, ch_, anim, i):
    r, c = ANIM_ROW[anim], i
    out = np.zeros((CH, CW, 4), np.float32)
    for n in ORDER:
        if n in BODY or n == cfg.get("hair_layer") or n == ch_.get("acc"):
            cell = sheets[n][r * CH:(r + 1) * CH, c * CW:(c + 1) * CW].astype(np.float32) / 255.0
            rgb, a = cell[..., :3], cell[..., 3:4]
            t = LAYER_TINT[n]
            if t:
                rgb = rgb * hex2rgb(cfg[t])
            oa = out[..., 3:4]
            na = a + oa * (1 - a)
            nrgb = np.where(na > 1e-5, (rgb * a + out[..., :3] * oa * (1 - a)) / np.maximum(na, 1e-5), 0)
            out = np.concatenate([nrgb, na], -1)
    return out


# ─────────────────────────────────────────────────────────────
# Dev / preview
# ─────────────────────────────────────────────────────────────

def dev(args):
    anim_sel = args.get("anim")
    hair = args.get("hair", "hair_short")
    acc = args.get("acc")
    view = args.get("view", "game")
    cells = {}
    for anim, i in FRAMES:
        if anim_sel and anim != anim_sel:
            continue
        apply_pose(anim, i)
        set_visibility("dev", hair=hair, acc=acc)
        if view != "game":
            PIV["root"]["obj"].rotation_euler = (0, 0, 0)
            bpy.context.view_layer.update()
        cells[(anim, i)] = render_cell()
    os.makedirs(PREV, exist_ok=True)
    bg = (0.80, 0.88, 0.84)
    rows_n = 1 if anim_sel else len(ANIMS)
    grid = np.zeros((rows_n * CH, COLS * CW, 3), np.float32) + np.array(bg, np.float32)
    for (anim, i), cell in cells.items():
        r = 0 if anim_sel else ANIM_ROW[anim]
        grid[r * CH:(r + 1) * CH, i * CW:(i + 1) * CW] = over_bg(cell, bg)
    if args.get("white"):
        al = np.stack([c[..., 3] for c in cells.values()])
        rgb = np.stack([c[..., :3].mean(-1) for c in cells.values()])
        v = rgb[al > 0.98]
        print("[miraggio] white albedo shading percentiles 1/10/50/90/99:", np.percentile(v, [1, 10, 50, 90, 99]).round(3))
    zoom = int(args.get("zoom", 1))
    if zoom > 1:
        grid = grid.repeat(zoom, 0).repeat(zoom, 1)
    name = "dev_%s_%s.png" % (view, anim_sel or "all")
    save_rgba(os.path.join(PREV, name), to_u8(np.concatenate([grid, np.ones(grid.shape[:2] + (1,))], -1)))
    print("[miraggio] wrote", os.path.join(PREV, name))


# ─────────────────────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────────────────────

def main():
    global DEBUG
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    args = {}
    for a in argv:
        if "=" in a:
            k, v = a.split("=", 1)
            args[k] = v
        else:
            args[a] = True
    os.makedirs(WORK, exist_ok=True)
    os.makedirs(PREV, exist_ok=True)
    t0 = time.time()
    if args.get("pack") is True or args.get("contact") is True:
        if args.get("contact"):
            contact()
        else:
            pack()
        return
    DEV = bool(args.get("preview") or args.get("dev"))
    DEBUG = DEV and not args.get("white")
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o)
    setup_scene(args.get("view", "game") if DEV else "game")
    build_character()
    if DEV:
        dev(args)
    else:
        if "layers" in args:
            layers = [x for x in args["layers"].split(",") if x]
        else:
            layers = ["_full"] + ORDER
        render_layers(layers)
        if args.get("all"):
            pack()
    try:
        os.remove(TMP_PNG)
    except OSError:
        pass
    print("[miraggio] done in %.1fs" % (time.time() - t0))


main()

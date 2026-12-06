"""Fabric normal maps (256², tangent space) baked from height fields with numpy and saved by Blender.
Writes assets/textures/{boucle,twill,basket}_n.png. The runtime falls back to its own canvas
normals for any kind not listed in the manifest."""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from common import args  # noqa: E402

data, out = args()
N = 256
y, x = np.mgrid[0:N, 0:N].astype(np.float32)
rng = np.random.default_rng(7)


def boucle():
    h = np.zeros((N, N), np.float32)
    for _ in range(900):        # loops of yarn: small rings at random places
        cx, cy, r = rng.uniform(0, N), rng.uniform(0, N), rng.uniform(2.5, 6)
        dx = (x - cx + N / 2) % N - N / 2
        dy = (y - cy + N / 2) % N - N / 2
        d = np.hypot(dx, dy)
        h += np.exp(-((d - r) ** 2) / 1.6) * rng.uniform(0.5, 1)
    return h + rng.normal(0, 0.08, (N, N))


def twill():
    return 0.5 + 0.5 * np.sin((x + y) * 2 * np.pi / 8) + 0.15 * np.sin(x * 2 * np.pi / 4)


def basket():
    cx, cy = (x // 32).astype(int), (y // 32).astype(int)
    lx, ly = (x % 32) / 32, (y % 32) / 32
    weave = np.where((cx + cy) % 2 == 0, np.sin(ly * np.pi), np.sin(lx * np.pi))
    return weave + 0.1 * np.sin(x * 2 * np.pi / 4) * np.sin(y * 2 * np.pi / 4)


def normal_map(h, strength):
    h = (h - h.min()) / max(1e-6, h.max() - h.min())
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    n = np.dstack((-dx, dy, np.ones_like(h)))
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    return n * 0.5 + 0.5


os.makedirs(os.path.join(out, "textures"), exist_ok=True)
for name, fn, strength in (("boucle", boucle, 3.0), ("twill", twill, 2.0), ("basket", basket, 2.5)):
    rgb = normal_map(fn(), strength)
    rgba = np.dstack((rgb, np.ones((N, N)))).astype(np.float32)
    img = bpy.data.images.new(f"{name}_n", N, N, alpha=False, float_buffer=False)
    img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.flipud(rgba).ravel())
    img.filepath_raw = os.path.join(out, "textures", f"{name}_n.png")
    img.file_format = "PNG"
    img.save()

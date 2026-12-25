"""Packs the tile passes into two atlases (uses Blender's numpy; cwebp makes the WebP files).
blender -b --factory-startup -P pack.py -- <render dir>
maps  : R,G = normal xy, B = thickness, A = coverage
light : R = reflections, G = light under the glass, A = coverage; lead and frost in colour"""
import bpy, sys, numpy as np
src = sys.argv[sys.argv.index('--') + 1]; P = 192
lin = lambda v: np.where(v <= .04045, v / 12.92, ((v + .055) / 1.055) ** 2.4)  # renders are display-encoded
rows = [['g0', 'g1', 'g2', 'g3', 'g4', 'm6'], ['m1', 'm2', 'm3', 'm4', 'm5', 'lead'], ['s0', 's1', 's2', 's3', 's4', 'frost'], ['s5', 's6', 's7']]
def load(n):
    im = bpy.data.images.load(f'{src}/{n}.png'); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'
    a = np.empty(P * P * 4, np.float32); im.pixels.foreach_get(a); return a.reshape(P, P, 4)[::-1]
A = np.zeros((4 * P, 6 * P, 4), np.float32); A[..., :2] = .5; L = np.zeros_like(A)
for j, r in enumerate(rows):
    for i, n in enumerate(r):
        s = np.s_[j * P:(j + 1) * P, i * P:(i + 1) * P]
        if n in ('lead', 'frost'):
            L[s] = load(n); A[s][..., 3] = L[s][..., 3]; continue
        N, T, H, C = (load(f'{n}_{k}') for k in 'nthc'); a = N[..., 3]; N = lin(N); T = lin(T)
        for k in (0, 1): A[s][..., k] = np.where(a > .01, N[..., k], .5)
        A[s][..., 2] = np.clip(T[..., 0], 0, 1); A[s][..., 3] = a
        L[s][..., 0] = np.clip(H[..., 0], 0, 1); L[s][..., 1] = np.clip(C[..., 0] / 1.4, 0, 1); L[s][..., 2] = 0; L[s][..., 3] = a
        print(n, 'normal', N[..., :2].min().round(2), N[..., :2].max().round(2), 'z', T[..., 0].max().round(2), 'hi', H[..., 0].max().round(2), H[..., 0].mean().round(3), 'under', C[..., 0].min().round(2), C[..., 0].max().round(2), C[..., 0].mean().round(2), 'centre n', N[96, 96, :2])
for arr, n in ((A, 'maps'), (L, 'light')):
    im = bpy.data.images.new(n, 6 * P, 4 * P, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'CHANNEL_PACKED'
    im.pixels.foreach_set(np.clip(arr, 0, 1)[::-1].astype(np.float32).ravel()); im.filepath_raw = f'{src}/_{n}.png'; im.file_format = 'PNG'; im.save()

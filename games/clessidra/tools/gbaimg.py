"""Image helpers for the GBA converter. Runs inside Blender's Python (numpy is bundled; no Pillow needed).

Images are numpy float arrays shaped (h, w, 4), sRGB, row 0 at the top.
"""
import numpy as np

try:
    import bpy
except ImportError:  # pragma: no cover
    bpy = None


def load(path):
    img = bpy.data.images.load(path, check_existing=False)
    w, h = img.size
    buf = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(buf)
    bpy.data.images.remove(img)
    return np.flipud(buf.reshape(h, w, 4)).copy()


def save(path, arr, scale=1):
    if scale > 1:
        arr = np.repeat(np.repeat(arr, scale, axis=0), scale, axis=1)
    h, w = arr.shape[:2]
    img = bpy.data.images.new("out", w, h, alpha=True)
    img.pixels.foreach_set(np.flipud(arr).astype(np.float32).ravel())
    img.filepath_raw = path
    img.file_format = "PNG"
    img.save()
    bpy.data.images.remove(img)


def shrink(arr, f, alpha_cut=0.5):
    """Box-filter by integer factor f. Colour = mean of the opaque sub-pixels; alpha is binary."""
    h, w = arr.shape[:2]
    a = arr[..., 3:4]
    rgb = arr[..., :3] * a
    rgb = rgb.reshape(h // f, f, w // f, f, 3).sum(axis=(1, 3))
    cov = a.reshape(h // f, f, w // f, f, 1).sum(axis=(1, 3))
    out = np.zeros((h // f, w // f, 4), dtype=np.float32)
    nz = cov[..., 0] > 0
    out[..., :3][nz] = rgb[nz] / cov[nz]
    out[..., 3] = (cov[..., 0] / (f * f) >= alpha_cut).astype(np.float32)
    return out


def outline(arr, color=(0.10, 0.06, 0.12)):
    """1 px dark outline around the silhouette (outside), the classic sprite look."""
    a = arr[..., 3] > 0.5
    n = np.zeros_like(a)
    n[1:, :] |= a[:-1, :]
    n[:-1, :] |= a[1:, :]
    n[:, 1:] |= a[:, :-1]
    n[:, :-1] |= a[:, 1:]
    edge = n & ~a
    out = arr.copy()
    out[edge, :3] = color
    out[edge, 3] = 1.0
    return out


def inner_edge(arr, k=0.55):
    """Darken opaque pixels that touch transparency: a softer inner outline for big sprites."""
    a = arr[..., 3] > 0.5
    n = np.ones_like(a)
    n[1:, :] &= a[:-1, :]
    n[:-1, :] &= a[1:, :]
    n[:, 1:] &= a[:, :-1]
    n[:, :-1] &= a[:, 1:]
    edge = a & ~n
    out = arr.copy()
    out[edge, :3] *= k
    return out


def to5(arr):
    """sRGB float -> 5-bit integer channels (h, w, 3)."""
    return np.clip(np.round(arr[..., :3] * 31), 0, 31).astype(np.int32)


def kmeans_palette(colors5, weights, k, iters=14, seed=1):
    """Weighted k-means in a lightly perceptual 5-bit RGB space. Returns (k, 3) int palette."""
    colors5 = np.asarray(colors5, dtype=np.float64)
    weights = np.asarray(weights, dtype=np.float64)
    if len(colors5) <= k:
        return np.round(colors5).astype(np.int32)
    wv = np.array([1.0, 1.25, 0.85])
    x = colors5 * wv
    rng = np.random.default_rng(seed)
    # k-means++ seeding on the weighted set
    first = rng.choice(len(x), p=weights / weights.sum())
    cent = [x[first]]
    d2 = ((x - cent[0]) ** 2).sum(1)
    for _ in range(1, k):
        p = d2 * weights
        p /= p.sum()
        i = rng.choice(len(x), p=p)
        cent.append(x[i])
        d2 = np.minimum(d2, ((x - x[i]) ** 2).sum(1))
    cent = np.array(cent)
    for _ in range(iters):
        lab = nearest(x, cent)
        for j in range(k):
            m = lab == j
            if m.any():
                cent[j] = (x[m] * weights[m, None]).sum(0) / weights[m].sum()
    pal = np.clip(np.round(cent / wv), 0, 31).astype(np.int32)
    return np.unique(pal, axis=0)


def nearest(x, cent, chunk=4096):
    out = np.empty(len(x), dtype=np.int32)
    for s in range(0, len(x), chunk):
        d = ((x[s:s + chunk, None, :] - cent[None, :, :]) ** 2).sum(2)
        out[s:s + chunk] = d.argmin(1)
    return out


def index_image(arr, pal5, base):
    """Map an RGBA image to palette indices (base + i); transparent -> 0."""
    wv = np.array([1.0, 1.25, 0.85])
    c = to5(arr).reshape(-1, 3).astype(np.float64) * wv
    idx = nearest(c, pal5.astype(np.float64) * wv) + base
    idx[arr[..., 3].reshape(-1) < 0.5] = 0
    return idx.reshape(arr.shape[:2]).astype(np.uint8)


def unique_colors(arrs):
    allc = []
    for a in arrs:
        m = a[..., 3] > 0.5
        allc.append(to5(a)[m])
    c = np.concatenate(allc)
    keys = c[:, 0] * 1024 + c[:, 1] * 32 + c[:, 2]
    u, cnt = np.unique(keys, return_counts=True)
    cols = np.stack([u // 1024, (u // 32) % 32, u % 32], 1)
    return cols, cnt


def rgb15(p):
    return int(p[0]) | (int(p[1]) << 5) | (int(p[2]) << 10)


def tiles8(idx):
    """(h, w) uint8 index image -> list of 64-byte 8bpp tiles, row-major (1D OBJ mapping)."""
    h, w = idx.shape
    out = []
    for ty in range(0, h, 8):
        for tx in range(0, w, 8):
            out.append(idx[ty:ty + 8, tx:tx + 8].astype(np.uint8).tobytes())
    return out


def preview(idx, pal5_full):
    """Index image + 256-entry 5-bit palette -> RGBA float preview."""
    p = pal5_full[idx].astype(np.float32) / 31
    a = (idx > 0).astype(np.float32)[..., None]
    return np.concatenate([p, a], axis=2)

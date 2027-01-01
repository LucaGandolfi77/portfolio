"""Binary pack writer (gzip). Layout: 'CKP2', header length, JSON header, then 4-byte aligned blocks.

The blocks of a mesh are stored column by column (x of every vertex, then y...), positions and indices as zigzag differences
with low and high bytes apart: neighbouring vertices are alike, so gzip makes them about half as large. `Pack.geometry` undoes it."""
import gzip
import json
import struct
import numpy as np


class Pack:
    def __init__(self):
        self.header = {}
        self.blob = bytearray()

    def add(self, arr, dtype):
        a = np.ascontiguousarray(arr).astype(dtype)
        while len(self.blob) % 4:
            self.blob.append(0)
        off = len(self.blob)
        self.blob += a.tobytes()
        return [off, int(a.size)]

    def columns(self, arr, width):
        """Bytes, one column after the other."""
        a = np.ascontiguousarray(arr).astype(np.int64).reshape(-1, width)
        off, n = self.add((a.T & 255).reshape(-1), 'u1')
        return [off, n]

    def steps(self, arr, width):
        """16-bit values as zigzag differences along each column: all low bytes, then all high bytes."""
        a = np.ascontiguousarray(arr).astype(np.int64).reshape(-1, width).T
        d = np.diff(a, axis=1, prepend=0).astype('<i2').astype(np.int32).reshape(-1)
        z = ((d << 1) ^ (d >> 15)) & 0xffff
        off, _ = self.add(np.concatenate([z & 255, z >> 8]), 'u1')
        return [off, len(z)]

    def write(self, path):
        head = json.dumps(self.header, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        raw = b'CKP2' + struct.pack('<I', len(head)) + head + bytes(self.blob)
        with open(path, 'wb') as f:
            f.write(gzip.compress(raw, 9, mtime=0))
        return len(raw)


def _col(mesh):
    return np.column_stack([mesh['col'], np.round(mesh['ao'] * 255)]).clip(0, 255)


def _nor(mesh):
    """Normal and, in the fourth value, the surface: which detail texture, and along which axis its grain runs."""
    return np.column_stack([np.round(mesh['nor'] * 127), mesh['surf']])


def skinned(pack, mesh, scale):
    b = mesh['bone']
    bones = np.column_stack([b[:, 0], b[:, 1], np.round(b[:, 2] * 255), mesh['part']])
    return dict(n=len(mesh['pos']), tris=len(mesh['idx']) // 3,
                pos=pack.steps(np.column_stack([np.round(mesh['pos'] / scale * 32767), mesh['mat']]), 4),
                nor=pack.columns(_nor(mesh), 4), col=pack.columns(_col(mesh), 4), bone=pack.columns(bones, 4), idx=pack.steps(mesh['idx'], 1))


def animation(pack, frames, bones, scale=4.0):
    """frames: [[(quat, translation, scale)] per bone]. Quaternions keep a continuous sign so frames can be mixed."""
    out = np.zeros((len(frames), bones, 8))
    for f, rows in enumerate(frames):
        for b, (q, t, s) in enumerate(rows):
            if f and np.dot(out[f - 1, b, :4], q) < 0:
                q = -q
            out[f, b, :4] = q
            out[f, b, 4:7] = t / scale
            out[f, b, 7] = s / 2
    # store column by column: neighbouring frames are similar, so this compresses far better
    q16 = np.round(out.clip(-1, 1) * 32767).astype('<i2')
    d = np.diff(q16.astype(np.int32), axis=0, prepend=0).astype('<i2')
    return dict(frames=len(frames), bones=bones, scale=scale, data=pack.add(np.transpose(d, (1, 2, 0)), '<i2'))


def prop(pack, mesh, scale):
    """info: birth, kind, random, age. pivot: xyz of the piece the vertex belongs to."""
    P, piece = mesh['pos'], mesh['piece']
    info = np.zeros((len(P), 4))
    pivot = np.zeros((len(P), 4))
    for i, d in enumerate(mesh['pieces']):
        sel = piece == i
        if not sel.any():
            continue
        q = P[sel]
        c = d['pivot'] if d['pivot'] is not None else ((q[:, 0].min() + q[:, 0].max()) / 2, q[:, 1].min(), (q[:, 2].min() + q[:, 2].max()) / 2)
        info[sel] = (round(d['birth'] * 250), d['kind'], (i * 97 + 31) % 251, d['age'])
        pivot[sel, :3] = np.array(c) / scale * 32767
    return dict(n=len(P), tris=len(mesh['idx']) // 3,
                pos=pack.steps(np.column_stack([np.round(P / scale * 32767), mesh['mat']]), 4),
                nor=pack.columns(_nor(mesh), 4), col=pack.columns(_col(mesh), 4), info=pack.columns(info, 4),
                pivot=pack.steps(np.round(pivot), 4), idx=pack.steps(mesh['idx'], 1))

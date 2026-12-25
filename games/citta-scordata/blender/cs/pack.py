"""Binary pack writer (gzip). Layout: 'CSP1', header length, JSON header, then 4-byte aligned blocks."""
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

    def write(self, path):
        head = json.dumps(self.header, separators=(',', ':')).encode()
        head += b' ' * (-len(head) % 4)
        raw = b'CSP1' + struct.pack('<I', len(head)) + head + bytes(self.blob)
        with open(path, 'wb') as f:
            f.write(gzip.compress(raw, 9, mtime=0))
        return len(raw)


def mesh(pack, m, skinned=False, seed=False):
    scale = float(np.abs(m['pos']).max() * 1.0001)
    nor = np.column_stack([np.round(m['nor'] * 127), (m['piece'] * 7 % 127) if seed else np.zeros(len(m['nor']))])
    col = np.column_stack([m['col'], np.round(np.clip(m['ao'], 0, 1) * 255)]).clip(0, 255)
    out = dict(n=len(m['pos']), tris=len(m['idx']) // 3, scale=round(scale, 5),
               pos=pack.add(np.column_stack([np.round(m['pos'] / scale * 32767), m['mat']]), '<i2'),
               nor=pack.add(nor, 'i1'), col=pack.add(col, 'u1'), idx=pack.add(m['idx'], '<u2' if len(m['pos']) < 65536 else '<u4'))
    assert len(m['pos']) < 65536
    if skinned:
        b = m['bone']
        out['bone'] = pack.add(np.column_stack([b[:, 0], b[:, 1], np.round(b[:, 2] * 255), m['part']]), 'u1')
    return out


def quats(pack, Q):
    """Q: frames x bones x 4, stored column by column as differences: neighbouring frames are alike."""
    q = Q.copy()
    for f in range(1, len(q)):
        s = np.sign((q[f] * q[f - 1]).sum(1, keepdims=True))
        s[s == 0] = 1
        q[f] *= s
    i = np.round(q.clip(-1, 1) * 32767).astype(np.int32)
    d = np.diff(i, axis=0, prepend=0).astype('<i2')
    return pack.add(np.transpose(d, (1, 2, 0)), '<i2')


def moves(pack, T, scale):
    i = np.round((T / scale).clip(-1, 1) * 32767).astype(np.int32)
    d = np.diff(i, axis=0, prepend=0).astype('<i2')
    return pack.add(np.transpose(d, (1, 2, 0)), '<i2')

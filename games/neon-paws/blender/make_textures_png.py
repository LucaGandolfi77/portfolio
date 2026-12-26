"""A tiny RGB PNG writer (numpy only), used by art.py for the baked light maps."""
import numpy as np, zlib, struct
def rgb_png(path, a):
    a = (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8); h, w = a.shape[:2]; raw = b''.join(b'\0' + a[y].tobytes() for y in range(h)); ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 4)) + ch(b'IEND', b''))

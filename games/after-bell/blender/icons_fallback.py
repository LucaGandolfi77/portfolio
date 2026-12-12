"""Pure-Python placeholder icons (no Blender needed): navy field, bus-yellow diagonal band, a cream bell. Run: python3 icons_fallback.py
The Blender key-art script (render_art.py) overwrites these with rendered icons when Blender is available."""
import zlib, struct, math, os
def png(path, w, h, px):
    raw = b''.join(b'\x00' + bytes(sum(([*px(x, y)] for x in range(w)), [])) for y in range(h))
    def ch(t, d): c = struct.pack('>I', len(d)) + t + d; return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw, 9)) + ch(b'IEND', b''))
NAVY, BUS, CREAM, BRICK = (20, 35, 63), (247, 181, 0), (244, 234, 210), (196, 65, 43)
def make(size, pad):
    s = size
    def px(x, y):
        u, v = x / s, y / s
        c = NAVY
        if abs((u + v) - 1.0) < 0.17: c = BUS
        if abs((u + v) - 1.0) < 0.02: c = BRICK
        cx, cy = 0.5, 0.52; k = (0.5 - pad) * 2
        # bell: dome + flared skirt + clapper
        dx, dy = (u - cx) / (0.22 * k), (v - cy) / (0.3 * k)
        dome = (dx * dx + (dy + 0.1) ** 2 < 1.0) and dy < 0.35
        skirt = (0.32 < dy + 0.5 < 0.95) and abs(dx) < (0.9 + (dy - 0.3) * 0.7)
        clap = ((u - cx) ** 2 + (v - (cy + 0.3 * k)) ** 2) < (0.045 * k) ** 2
        if dome or skirt: c = CREAM
        if clap: c = NAVY if (dome or skirt) else BRICK
        if (u - cx) ** 2 + (v - (cy - 0.28 * k)) ** 2 < (0.035 * k) ** 2: c = CREAM
        return c
    return px
d = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons'); os.makedirs(d, exist_ok=True)
png(os.path.join(d, 'icon-192.png'), 192, 192, make(192, 0.18)); png(os.path.join(d, 'icon-512.png'), 512, 512, make(512, 0.18)); png(os.path.join(d, 'icon-maskable-512.png'), 512, 512, make(512, 0.3))

import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const iconsDir = resolve(root, 'public/icons');
mkdirSync(iconsDir, { recursive: true });

function crcTable() {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
}
const CRC = crcTable();
function crc32(buffer) {
  let c = 0xffffffff;
  for (let i = 0; i < buffer.length; i++) c = CRC[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])));
  return Buffer.concat([len, typeBuf, data, crc]);
}
function writePng(path, width, height, rgb) {
  const raw = Buffer.alloc((width * 3 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 3 + 1)] = 0;
    rgb.copy(raw, y * (width * 3 + 1) + 1, y * width * 3, (y + 1) * width * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  writeFileSync(path, png);
}

function canvas(width, height) {
  const data = new Float32Array(width * height * 3);
  return {
    width,
    height,
    data,
    set(x, y, color) {
      if (x < 0 || y < 0 || x >= width || y >= height) return;
      const i = (y * width + x) * 3;
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
    },
    get(x, y) {
      const i = (y * width + x) * 3;
      return [data[i], data[i + 1], data[i + 2]];
    },
  };
}

const hex = (value) => [(value >> 16) & 255, (value >> 8) & 255, value & 255];
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

function renderIcon(size, maskable) {
  const scale = 2;
  const s = size * scale;
  const c = canvas(s, s);
  const pad = maskable ? s * 0.12 : s * 0.05;
  const inner = s - pad * 2;

  // Background with a hand-painted green-black wash and a warm halo.
  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const nx = x / s;
      const ny = y / s;
      const radial = Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.42) / 0.72);
      let color = mix(hex(0x08110c), hex(0x1c2d1f), radial * 0.9);
      const halo = Math.max(0, 1 - Math.hypot(nx - 0.5, ny - 0.36) / 0.35);
      color = mix(color, hex(0x5c4a20), halo * 0.18);
      const grain = ((x * 17 + y * 31) % 13) / 13 * 4;
      c.set(x, y, [color[0] + grain, color[1] + grain, color[2] + grain]);
    }
  }

  const fill = (test, color, alpha = 1) => {
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        if (!test(x, y)) continue;
        c.set(x, y, mix(c.get(x, y), color, alpha));
      }
    }
  };

  const cx = s / 2;
  const baseY = s * 0.78;
  const castleW = inner * 0.55;
  const castleH = inner * 0.33;
  const left = cx - castleW / 2;
  const right = cx + castleW / 2;
  const top = baseY - castleH;

  // Warm halo disk behind the keep.
  fill((x, y) => Math.hypot(x - cx, y - baseY + castleH * 0.55) < inner * 0.36, hex(0xc8a154), 0.08);

  // Ground shadow ellipse.
  fill(
    (x, y) => ((x - cx) / (inner * 0.42)) ** 2 + ((y - baseY + inner * 0.01) / (inner * 0.055)) ** 2 <= 1,
    hex(0x000000),
    0.45,
  );

  // Keep body.
  fill((x, y) => x >= left && x <= right && y >= top && y <= baseY, hex(0x2f3b2d), 1);
  fill((x, y) => x >= left && x <= right && y >= top && y <= baseY, hex(0x9e8651), 0.16);

  // Crenellations and towers.
  const merlonW = castleW / 8;
  for (let i = 0; i < 4; i++) {
    const mx = left + i * merlonW * 2 + merlonW * 0.35;
    fill((x, y) => x >= mx && x <= mx + merlonW && y >= top - inner * 0.06 && y <= top, hex(0x3b4937), 1);
    fill((x, y) => x >= mx && x <= mx + merlonW && y >= top - inner * 0.06 && y <= top, hex(0xc8ab66), 0.16);
  }
  const towerW = castleW * 0.16;
  for (const side of [-1, 1]) {
    const tx = side < 0 ? left - towerW * 0.55 : right - towerW * 0.45;
    const ty = top - inner * 0.06;
    fill((x, y) => x >= tx && x <= tx + towerW && y >= ty && y <= baseY, hex(0x384633), 1);
    fill((x, y) => x >= tx && x <= tx + towerW && y >= ty && y <= baseY, hex(0xd0ae64), 0.15);
    fill(
      (x, y) => x >= tx && x <= tx + towerW && y >= ty && y <= ty + inner * 0.035,
      hex(0xd8b870),
      0.5,
    );
  }

  // Gate and windows.
  const gateW = castleW * 0.16;
  const gateH = castleH * 0.48;
  const gateR = gateW * 0.5;
  fill(
    (x, y) =>
      x >= cx - gateW / 2 &&
      x <= cx + gateW / 2 &&
      y >= baseY - gateH &&
      (y > baseY - gateH + gateR || (x - cx) ** 2 + (y - (baseY - gateH + gateR)) ** 2 <= gateR ** 2 + 1),
    hex(0x151a12),
    1,
  );
  for (const dx of [-castleW * 0.22, castleW * 0.22]) {
    fill(
      (x, y) =>
        ((x - cx - dx) / (castleW * 0.045)) ** 2 + ((y - (top + castleH * 0.35)) / (castleH * 0.16)) ** 2 <= 1,
      hex(0xe0bf72),
      0.8,
    );
  }

  // Crown above the keep.
  const crownY = top - inner * 0.19;
  const crownW = inner * 0.56;
  const crownH = inner * 0.16;
  const crownLeft = cx - crownW / 2;
  const polygon = [
    [crownLeft, crownY + crownH * 0.1],
    [crownLeft + crownW * 0.08, crownY - crownH * 0.22],
    [crownLeft + crownW * 0.28, crownY + crownH * 0.12],
    [cx, crownY - crownH * 0.55],
    [crownLeft + crownW * 0.72, crownY + crownH * 0.12],
    [crownLeft + crownW * 0.92, crownY - crownH * 0.22],
    [crownLeft + crownW, crownY + crownH * 0.1],
    [crownLeft + crownW * 0.92, crownY + crownH * 0.7],
    [crownLeft + crownW * 0.08, crownY + crownH * 0.7],
  ];
  const insidePolygon = (x, y) => {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const [xi, yi] = polygon[i];
      const [xj, yj] = polygon[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  fill(insidePolygon, hex(0xe7c777), 1);
  fill((x, y) => insidePolygon(x, y) && y > crownY + crownH * 0.55, hex(0x9b7832), 0.45);
  // Crown jewels.
  for (const dx of [-crownW * 0.32, 0, crownW * 0.32]) {
    fill(
      (x, y) => Math.hypot(x - (cx + dx), y - (crownY + crownH * 0.96)) < inner * 0.013,
      hex(0xfff0ba),
      0.95,
    );
  }
  // Sword crossing behind the keep.
  const sword = (offset, angle, alpha) => {
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    for (let y = 0; y < s; y++) {
      for (let x = 0; x < s; x++) {
        const px = x - cx - offset;
        const py = y - (baseY - castleH * 0.7);
        const lx = px * cos + py * sin;
        const ly = -px * sin + py * cos;
        if (Math.abs(lx) < inner * 0.011 && ly > -castleH * 0.32 && ly < castleH * 0.55) {
          c.set(x, y, mix(c.get(x, y), hex(0xcfd8cd), alpha));
        }
      }
    }
  };
  sword(0, Math.PI / 4, 0.4);

  // Border.
  const border = maskable ? s * 0.018 : s * 0.008;
  fill(
    (x, y) =>
      x >= pad * 0.55 &&
      y >= pad * 0.55 &&
      x <= s - pad * 0.55 &&
      y <= s - pad * 0.55 &&
      (x < pad * 0.55 + border || x > s - pad * 0.55 - border || y < pad * 0.55 + border || y > s - pad * 0.55 - border),
    hex(0xcfad61),
    0.55,
  );

  // Downsample.
  const out = Buffer.alloc(size * size * 3);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = 0; sy < scale; sy++) {
        for (let sx = 0; sx < scale; sx++) {
          const color = c.get(x * scale + sx, y * scale + sy);
          r += color[0];
          g += color[1];
          b += color[2];
        }
      }
      const n = scale * scale;
      const i = (y * size + x) * 3;
      out[i] = Math.max(0, Math.min(255, Math.round(r / n)));
      out[i + 1] = Math.max(0, Math.min(255, Math.round(g / n)));
      out[i + 2] = Math.max(0, Math.min(255, Math.round(b / n)));
    }
  }
  return out;
}

const icon512 = renderIcon(512, false);
writePng(resolve(iconsDir, 'icon-512.png'), 512, 512, icon512);
writePng(resolve(iconsDir, 'icon-192.png'), 192, 192, renderIcon(192, false));
writePng(resolve(iconsDir, 'maskable-512.png'), 512, 512, renderIcon(512, true));
writePng(resolve(iconsDir, 'maskable-192.png'), 192, 192, renderIcon(192, true));
writePng(resolve(iconsDir, 'apple-touch-icon.png'), 180, 180, renderIcon(180, true));

const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="12" fill="#111b14"/>
  <path d="M12 44h40v6H12z" fill="#c7a85e"/>
  <path d="M18 44V28h5v5h6v-5h6v5h6v-5h5v16z" fill="#33432f" stroke="#c7a85e" stroke-width="1.4"/>
  <path d="M26 44V33h12v11" fill="#0d130e"/>
  <path d="M17 20l4-9 7 6h8l7-6 4 9-6 6H23z" fill="#e2c374"/>
  <circle cx="21" cy="12" r="2" fill="#fff1bb"/><circle cx="32" cy="14" r="2" fill="#fff1bb"/><circle cx="43" cy="12" r="2" fill="#fff1bb"/>
</svg>`;
writeFileSync(resolve(iconsDir, 'favicon.svg'), favicon);

console.log('[icons] wrote PWA icons to public/icons');

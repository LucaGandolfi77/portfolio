// Minimal ZIP writer (STORE) and reader (STORE + DEFLATE via DecompressionStream).
// Our own code, no dependency. Writer builds the archive from Blob parts so file
// bytes are not copied into one big buffer. ZIP64 is not supported (4 GB limit).

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32Update(crc, bytes) {
  let c = crc ^ 0xffffffff;
  for (let i = 0; i < bytes.length; i++) c = TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export async function crc32Blob(blob) {
  let crc = 0;
  if (blob.stream) {
    const reader = blob.stream().getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      crc = crc32Update(crc, value);
    }
    return crc;
  }
  return crc32Update(0, new Uint8Array(await blob.arrayBuffer()));
}

function dosDateTime(ms) {
  const d = new Date(ms || Date.now());
  const year = Math.max(1980, d.getFullYear());
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1);
  const date = ((year - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
  return { time, date };
}

function fromDos(date, time) {
  const y = ((date >> 9) & 0x7f) + 1980, mo = ((date >> 5) & 0xf) - 1, da = date & 0x1f;
  const h = (time >> 11) & 0x1f, mi = (time >> 5) & 0x3f, s = (time & 0x1f) * 2;
  return new Date(y, mo, da || 1, h, mi, s).getTime();
}

const enc = new TextEncoder();
const LIMIT = 0xffffffff;

/**
 * entries: [{ path: 'a/b.txt', blob?: Blob, dir?: boolean, mtime?: number }]
 * onProgress(doneCount, total) is optional.
 */
export async function makeZip(entries, onProgress) {
  const parts = [];
  const central = [];
  let offset = 0;
  let i = 0;
  for (const e of entries) {
    const isDir = !!e.dir;
    const name = isDir ? e.path.replace(/\/?$/, '/') : e.path;
    const nameBytes = enc.encode(name);
    const size = isDir ? 0 : e.blob.size;
    if (size >= LIMIT || offset >= LIMIT) throw Object.assign(new Error('zip-too-large'), { code: 'zip-too-large' });
    const crc = isDir ? 0 : await crc32Blob(e.blob);
    const { time, date } = dosDateTime(e.mtime);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(8, 0, true); // STORE
    local.setUint16(10, time, true);
    local.setUint16(12, date, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, size, true);
    local.setUint32(22, size, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    parts.push(local.buffer, nameBytes);
    if (!isDir) parts.push(e.blob);

    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true);
    cen.setUint16(4, 0x031e, true); // made by unix, v3.0
    cen.setUint16(6, 20, true);
    cen.setUint16(8, 0x0800, true);
    cen.setUint16(10, 0, true);
    cen.setUint16(12, time, true);
    cen.setUint16(14, date, true);
    cen.setUint32(16, crc, true);
    cen.setUint32(20, size, true);
    cen.setUint32(24, size, true);
    cen.setUint16(28, nameBytes.length, true);
    cen.setUint32(38, isDir ? (0o40755 << 16) | 0x10 : (0o100644 << 16) >>> 0, true);
    cen.setUint32(42, offset, true);
    central.push(cen.buffer, nameBytes);
    offset += 30 + nameBytes.length + size;
    i++;
    if (onProgress) onProgress(i, entries.length);
  }
  const cenSize = central.reduce((s, p) => s + p.byteLength, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, entries.length, true);
  end.setUint16(10, entries.length, true);
  end.setUint32(12, cenSize, true);
  end.setUint32(16, offset, true);
  return new Blob([...parts, ...central, end.buffer], { type: 'application/zip' });
}

const dec = new TextDecoder();

/**
 * Reads the central directory. Returns entries with a lazy `read()` that gives a Blob.
 * Throws {code:'zip-invalid'} for anything that is not a ZIP we understand.
 */
export async function readZip(blob) {
  const tailLen = Math.min(blob.size, 22 + 65535);
  const tail = new Uint8Array(await blob.slice(blob.size - tailLen).arrayBuffer());
  let eocd = -1;
  for (let p = tail.length - 22; p >= 0; p--) {
    if (tail[p] === 0x50 && tail[p + 1] === 0x4b && tail[p + 2] === 0x05 && tail[p + 3] === 0x06) { eocd = p; break; }
  }
  if (eocd < 0) throw Object.assign(new Error('zip-invalid'), { code: 'zip-invalid' });
  const ev = new DataView(tail.buffer, eocd);
  const count = ev.getUint16(10, true);
  const cenSize = ev.getUint32(12, true);
  const cenOff = ev.getUint32(16, true);
  if (cenOff + cenSize > blob.size) throw Object.assign(new Error('zip-invalid'), { code: 'zip-invalid' });
  const cen = new DataView(await blob.slice(cenOff, cenOff + cenSize).arrayBuffer());
  const out = [];
  let p = 0;
  for (let n = 0; n < count; n++) {
    if (cen.getUint32(p, true) !== 0x02014b50) throw Object.assign(new Error('zip-invalid'), { code: 'zip-invalid' });
    const flags = cen.getUint16(p + 8, true);
    const method = cen.getUint16(p + 10, true);
    const time = cen.getUint16(p + 12, true);
    const date = cen.getUint16(p + 14, true);
    const crc = cen.getUint32(p + 16, true);
    const csize = cen.getUint32(p + 20, true);
    const usize = cen.getUint32(p + 24, true);
    const nlen = cen.getUint16(p + 28, true);
    const xlen = cen.getUint16(p + 30, true);
    const clen = cen.getUint16(p + 32, true);
    const lho = cen.getUint32(p + 42, true);
    const nameBytes = new Uint8Array(cen.buffer, cen.byteOffset + p + 46, nlen);
    const path = dec.decode(nameBytes); // UTF-8 and plain ASCII decode the same
    p += 46 + nlen + xlen + clen;
    const dir = path.endsWith('/');
    out.push({
      path,
      dir,
      size: usize,
      mtime: fromDos(date, time),
      encrypted: !!(flags & 1),
      supported: !(flags & 1) && (method === 0 || method === 8),
      async read() {
        if (flags & 1) throw Object.assign(new Error('zip-encrypted'), { code: 'zip-encrypted' });
        const lh = new DataView(await blob.slice(lho, lho + 30).arrayBuffer());
        if (lh.getUint32(0, true) !== 0x04034b50) throw Object.assign(new Error('zip-invalid'), { code: 'zip-invalid' });
        const start = lho + 30 + lh.getUint16(26, true) + lh.getUint16(28, true);
        const raw = blob.slice(start, start + csize);
        if (method === 0) return raw;
        if (method === 8) {
          if (typeof DecompressionStream === 'undefined') throw Object.assign(new Error('zip-deflate'), { code: 'zip-deflate' });
          const stream = raw.stream().pipeThrough(new DecompressionStream('deflate-raw'));
          const res = await new Response(stream).blob();
          return res;
        }
        throw Object.assign(new Error('zip-method'), { code: 'zip-method' });
      },
      crc,
    });
  }
  return out;
}

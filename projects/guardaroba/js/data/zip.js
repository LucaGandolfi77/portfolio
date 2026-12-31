/* Store-only ZIP: enough for a backup that any computer can open. Built from Blob parts, so photos are never all in memory. */
const T = new Uint32Array(256).map((_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
export function crc32(b, c = 0) { c = ~c; for (let i = 0; i < b.length; i++) c = T[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; }
const head = (n, f) => { const b = new Uint8Array(n), v = new DataView(b.buffer); f((o, x) => v.setUint16(o, x, true), (o, x) => v.setUint32(o, x, true)); return b; };

/** entries: async iterable of {name, blob}. */
export async function writeZip(entries, onEntry = () => {}) {
  const parts = [], dir = []; let at = 0, n = 0;
  for await (const { name, blob } of entries) {
    const nm = new TextEncoder().encode(name), data = new Uint8Array(await blob.arrayBuffer()), crc = crc32(data), size = data.length;
    if (at + size > 0xfffffff0) throw new Error('backup-too-big');
    parts.push(head(30, (a, b) => { b(0, 0x04034b50); a(4, 20); a(6, 0x800); a(12, 0x21); b(14, crc); b(18, size); b(22, size); a(26, nm.length); }), nm, blob);
    dir.push(head(46, (a, b) => { b(0, 0x02014b50); a(4, 20); a(6, 20); a(8, 0x800); a(14, 0x21); b(16, crc); b(20, size); b(24, size); a(28, nm.length); b(42, at); }), nm);
    at += 30 + nm.length + size; n++; onEntry(n);
  }
  const len = dir.reduce((s, d) => s + d.length, 0); if (n > 65534) throw new Error('backup-too-big');
  return new Blob([...parts, ...dir, head(22, (a, b) => { b(0, 0x06054b50); a(8, n); a(10, n); b(12, len); b(16, at); })], { type: 'application/zip' });
}

/** Map name → Blob slice (nothing is copied until it is read). */
export async function readZip(file) {
  const tail = new Uint8Array(await file.slice(Math.max(0, file.size - 65557)).arrayBuffer()), v = new DataView(tail.buffer); let e = tail.length - 22; while (e >= 0 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0) throw new Error('not-a-backup');
  const n = v.getUint16(e + 10, true), len = v.getUint32(e + 12, true), off = v.getUint32(e + 16, true); if (off + len > file.size) throw new Error('not-a-backup'); const d = new Uint8Array(await file.slice(off, off + len).arrayBuffer()), w = new DataView(d.buffer), out = new Map(); let p = 0;
  for (let i = 0; i < n; i++) {
    if (p + 46 > d.length || w.getUint32(p, true) !== 0x02014b50) throw new Error('not-a-backup'); if (w.getUint16(p + 10, true)) throw new Error('backup-compressed');
    const crc = w.getUint32(p + 16, true), size = w.getUint32(p + 24, true), nl = w.getUint16(p + 28, true), xl = w.getUint16(p + 30, true), cl = w.getUint16(p + 32, true), lo = w.getUint32(p + 42, true), name = new TextDecoder().decode(d.subarray(p + 46, p + 46 + nl));
    const lh = new DataView(await file.slice(lo, lo + 30).arrayBuffer()); if (lh.byteLength < 30 || lh.getUint32(0, true) !== 0x04034b50) throw new Error('not-a-backup'); const from = lo + 30 + lh.getUint16(26, true) + lh.getUint16(28, true); if (from + size > file.size) throw new Error('not-a-backup');
    out.set(name, { blob: file.slice(from, from + size), crc }); p += 46 + nl + xl + cl;
  }
  return out;
}

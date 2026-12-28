/**
 * crypto-core.js — pure, testable algorithms for the Crypto Lab.
 * Runs in browsers (ES module) and Node (node:test) without DOM access.
 */

/* ── bytes / text / number helpers ─────────────────────────────────── */
export function rngBytes(n) {
  const a = new Uint8Array(n);
  globalThis.crypto.getRandomValues(a);
  return a;
}

export function rngBig(bytes) {
  let v = 0n;
  for (const b of rngBytes(bytes)) v = (v << 8n) + BigInt(b);
  return v;
}

export const bitMask = (b) => (1n << BigInt(b)) - 1n;
export const bitLen = (bn) => bn.toString(2).length;
export const fmtN = (v) => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');

export function toHexBytes(u8) {
  let s = '';
  for (const b of u8) s += b.toString(16).padStart(2, '0');
  return s;
}

export function fromHexBytes(hex) {
  hex = String(hex || '').trim().replace(/\s+/g, '');
  if (hex.length % 2) hex = '0' + hex;
  const u = new Uint8Array(hex.length / 2);
  for (let i = 0; i < u.length; i++) u[i] = parseInt(hex.substr(i * 2, 2), 16);
  return u;
}

export function bytesToBigInt(u8) {
  let v = 0n;
  for (const b of u8) v = (v << 8n) + BigInt(b);
  return v;
}

export function bigIntToBytes(bn) {
  const h = bn.toString(16);
  return fromHexBytes(h.length % 2 ? '0' + h : h);
}

export function bigIntToText(bn) {
  try { return new TextDecoder().decode(bigIntToBytes(bn)); } catch (e) { return ''; }
}

export function textToBigInt(str) {
  return bytesToBigInt(new TextEncoder().encode(str));
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/* ── BigInt number theory ──────────────────────────────────────────── */
export function modPow(base, exp, mod) {
  base %= mod;
  if (base < 0n) base += mod;
  let r = 1n;
  while (exp > 0n) {
    if (exp & 1n) r = (r * base) % mod;
    exp >>= 1n;
    base = (base * base) % mod;
  }
  return r;
}

export function gcd(a, b) {
  a = a < 0n ? -a : a;
  b = b < 0n ? -b : b;
  while (b) { const t = a % b; a = b; b = t; }
  return a;
}

export function egcdIter(a, b) {
  let x0 = 1n, y0 = 0n, x1 = 0n, y1 = 1n;
  while (b !== 0n) {
    const q = a / b;
    [a, b] = [b, a - q * b];
    [x0, x1] = [x1, x0 - q * x1];
    [y0, y1] = [y1, y0 - q * y1];
  }
  return { g: a, x: x0, y: y0 };
}

export function modInv(a, m) {
  const r = egcdIter(((a % m) + m) % m, m);
  if (r.g !== 1n) return null;
  return ((r.x % m) + m) % m;
}

const SMALL_PRIMES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];

export function isProbablyPrime(n, k = 18, randomSource = null) {
  if (n < 2n) return false;
  for (const p of SMALL_PRIMES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n, s = 0n;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  outer: for (let i = 0; i < k; i++) {
    const a = 2n + ((randomSource ? randomSource() : rngBig(8)) % (n - 4n));
    let x = modPow(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let r = 1n; r < s; r++) {
      x = (x * x) % n;
      if (x === n - 1n) continue outer;
    }
    return false;
  }
  return true;
}

export async function generatePrime(bits, { onAttempt, isCancelled } = {}) {
  const bytes = Math.ceil(bits / 8);
  let attempts = 0;
  while (true) {
    if (isCancelled && isCancelled()) throw new Error('annullata');
    let p = rngBig(bytes) & bitMask(bits);
    p |= (1n << (BigInt(bits) - 1n));
    p |= 1n;
    attempts++;
    if (isProbablyPrime(p)) return p;
    if (onAttempt) onAttempt(attempts);
    await sleep(0);
  }
}

export async function generateKeypair(bits, { onProgress, isCancelled } = {}) {
  const half = Math.floor(bits / 2);
  let tries = 0;
  const tick = () => { tries++; if (onProgress) onProgress(tries); };
  const p = await generatePrime(half, { onAttempt: tick, isCancelled });
  const q = await generatePrime(bits - half, { onAttempt: tick, isCancelled });
  if (p === q) return generateKeypair(bits, { onProgress, isCancelled });
  const n = p * q;
  const phi = (p - 1n) * (q - 1n);
  let e = 65537n;
  if (gcd(e, phi) !== 1n) {
    e = 3n;
    while (gcd(e, phi) !== 1n) e += 2n;
  }
  const d = modInv(e, phi);
  return { p, q, n, e, d, phi, bits };
}

/* ── RSA textbook + CRT (Garner) ───────────────────────────────────── */
export function rsaEncryptInt(m, e, n) { return modPow(m, e, n); }
export function rsaDecryptInt(c, d, n) { return modPow(c, d, n); }

export function rsaCrtDecrypt(c, { p, q, d }) {
  const dp = d % (p - 1n);
  const dq = d % (q - 1n);
  const qInv = modInv(q, p);
  if (qInv === null) throw new Error('q non invertibile modulo p');
  const m1 = modPow(c, dp, p);
  const m2 = modPow(c, dq, q);
  let h = (qInv * (m1 - m2)) % p;
  if (h < 0n) h += p;
  const m = m2 + h * q;
  return { m, dp, dq, qInv, m1, m2, h };
}

/* ── Factorization lab ─────────────────────────────────────────────── */
export function isqrt(n) {
  if (n < 0n) throw new Error('negativo');
  if (n < 2n) return n;
  let x = 1n << BigInt((bitLen(n) + 1) >> 1);
  while (true) {
    const y = (x + n / x) >> 1n;
    if (y >= x) return x;
    x = y;
  }
}

export function trialDivision(n, limit = 100000) {
  if (n < 2n) return { factor: null, steps: 0 };
  if (n % 2n === 0n) return { factor: 2n, steps: 1 };
  const lim = BigInt(limit);
  let steps = 0;
  for (let d = 3n; d <= lim && d * d <= n; d += 2n) {
    steps++;
    if (n % d === 0n) return { factor: d, steps };
  }
  return { factor: null, steps };
}

export function fermatFactor(n, maxSteps = 100000) {
  let a = isqrt(n);
  if (a * a < n) a += 1n;
  const one = 1n;
  for (let steps = 1; steps <= maxSteps; steps++) {
    const b2 = a * a - n;
    const b = isqrt(b2);
    if (b * b === b2) {
      const p = a - b, q = a + b;
      if (p > one && q > one) return { factor: p, other: q, steps };
    }
    a += one;
  }
  return { factor: null, steps: maxSteps };
}

export function pollardRho(n, { maxSteps = 200000, c = 1n, seed = 2n } = {}) {
  if (n % 2n === 0n) return { factor: 2n, steps: 0 };
  if (n % 3n === 0n) return { factor: 3n, steps: 0 };
  const f = (x, cc) => (x * x + cc) % n;
  let cc = c;
  for (let attempt = 0; attempt < 6; attempt++) {
    let x = seed + BigInt(attempt), y = x, d = 1n, steps = 0;
    while (d === 1n && steps < maxSteps) {
      x = f(x, cc);
      y = f(f(y, cc), cc);
      const diff = x > y ? x - y : y - x;
      d = gcd(diff, n);
      steps++;
    }
    if (d > 1n && d < n) return { factor: d, other: n / d, steps, c: cc };
    cc += 1n;
  }
  return { factor: null, steps: maxSteps };
}

export function factorize(n, method = 'auto', opts = {}) {
  if (n < 4n) return { factor: null, steps: 0, method };
  if (method === 'trial' || method === 'auto') {
    const r = trialDivision(n, opts.limit || 20000);
    if (r.factor) return { factor: r.factor, other: n / r.factor, steps: r.steps, method: 'trial' };
    if (method === 'trial') return { factor: null, steps: r.steps, method };
  }
  if (method === 'fermat' || method === 'auto') {
    const r = fermatFactor(n, opts.fermatSteps || 100000);
    if (r.factor) return { factor: r.factor, other: r.other, steps: r.steps, method: 'fermat' };
    if (method === 'fermat') return { factor: null, steps: r.steps, method };
  }
  if (method === 'rho' || method === 'auto') {
    const r = pollardRho(n, opts);
    if (r.factor) return { factor: r.factor, other: r.other, steps: r.steps, method: 'rho' };
  }
  return { factor: null, steps: opts.maxSteps || 0, method };
}

/* ── Classical ciphers ─────────────────────────────────────────────── */
export function caesarShift(str, n) {
  const ord = ['à', 'è', 'é', 'ì', 'ò', 'ù'];
  return String(str).replace(/[a-zA-ZàèéìòùÀÈÉÌÒÙ]/g, (ch) => {
    const up = ch === ch.toUpperCase();
    const low = ch.toLowerCase();
    const i = ord.indexOf(low);
    if (i >= 0) {
      const r = ord[((i + n) % 6 + 6) % 6];
      return up ? r.toUpperCase() : r;
    }
    const k = ((low.charCodeAt(0) - 97 + n) % 26 + 26) % 26;
    const r = String.fromCharCode(97 + k);
    return up ? r.toUpperCase() : r;
  });
}

export function vigenere(str, key, dec = false) {
  if (!key) return String(str);
  const kk = String(key).toLowerCase().replace(/[^a-z]/g, '');
  if (!kk.length) return String(str);
  let ki = 0;
  return String(str).replace(/[a-z]/gi, (ch) => {
    const up = ch === ch.toUpperCase();
    const c = ch.toLowerCase();
    const k = kk[ki++ % kk.length];
    let sh = k.charCodeAt(0) - 97;
    if (dec) sh = (26 - sh) % 26;
    const r = String.fromCharCode(97 + ((c.charCodeAt(0) - 97 + sh) % 26 + 26) % 26);
    return up ? r.toUpperCase() : r;
  });
}

export function atbash(str) {
  const isUpper = (c) => c >= 'A' && c <= 'Z';
  const isLower = (c) => c >= 'a' && c <= 'z';
  return String(str).replace(/[a-z]/gi, (ch) => {
    const base = isUpper(ch) ? 65 : 97;
    return String.fromCharCode(base + (25 - (ch.charCodeAt(0) - base)));
  });
}

export function railFence(str, rails, decrypt = false) {
  const text = String(str);
  const n = Math.max(2, Math.min(12, Number(rails) || 3));
  if (text.length <= 1 || n >= text.length) return text;
  const cycle = 2 * (n - 1);
  const pattern = Array.from({ length: text.length }, (_, i) => {
    const k = i % cycle;
    return k < n ? k : cycle - k;
  });
  if (!decrypt) {
    const rows = Array.from({ length: n }, () => []);
    for (let i = 0; i < text.length; i++) rows[pattern[i]].push(text[i]);
    return rows.map((r) => r.join('')).join('');
  }
  const counts = Array(n).fill(0);
  pattern.forEach((r) => counts[r]++);
  const rows = [];
  let pos = 0;
  for (let r = 0; r < n; r++) {
    rows.push(text.slice(pos, pos + counts[r]).split(''));
    pos += counts[r];
  }
  let out = '';
  for (let i = 0; i < text.length; i++) out += rows[pattern[i]].shift();
  return out;
}

export function xorText(str, key) {
  if (!key) return String(str);
  const kk = new TextEncoder().encode(key);
  const en = new TextEncoder().encode(str);
  const o = new Uint8Array(en.length);
  for (let i = 0; i < en.length; i++) o[i] = en[i] ^ kk[i % kk.length];
  return toHexBytes(o);
}

export function xorHex(hex, key) {
  if (!key) return String(hex);
  const kk = new TextEncoder().encode(key);
  const u = fromHexBytes(hex);
  const o = new Uint8Array(u.length);
  for (let i = 0; i < u.length; i++) o[i] = u[i] ^ kk[i % kk.length];
  try { return new TextDecoder('utf-8', { fatal: true }).decode(o); }
  catch (e) { return toHexBytes(o); }
}

export const IT_FREQ = 'aeiornstldcumgpfvhbqkjxyzèéìòù';

export function italianScore(text) {
  const letters = String(text).toLowerCase().match(/[a-zàèéìòù]/g) || [];
  let score = 0;
  for (const c of letters) {
    const idx = IT_FREQ.indexOf(c);
    if (idx >= 0) score += 26 - idx;
  }
  return score;
}

export function bruteForceCaesar(text) {
  const rows = [];
  for (let sh = 1; sh <= 25; sh++) {
    const d = caesarShift(text, -sh);
    rows.push({ sh, d, score: italianScore(d) });
  }
  rows.sort((a, b) => b.score - a.score);
  return rows;
}

export function frequencyAnalysis(text) {
  const letters = String(text).toLowerCase().match(/[a-zàèéìòù]/g) || [];
  const counts = new Map();
  for (const c of letters) counts.set(c, (counts.get(c) || 0) + 1);
  const total = letters.length || 1;
  const rows = [...counts.entries()]
    .map(([ch, count]) => ({ ch, count, pct: (count / total) * 100 }))
    .sort((a, b) => b.count - a.count);
  return { total: letters.length, rows };
}

/* ── KDF / PoW / AES helpers ───────────────────────────────────────── */
export async function derivePbkdf2(password, salt, iterations = 120000, hash = 'SHA-256', bits = 256) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const buf = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash, salt, iterations }, base, bits);
  return new Uint8Array(buf);
}

export async function deriveHkdf(ikm, salt, info = '', bits = 256) {
  const enc = new TextEncoder();
  const base = await crypto.subtle.importKey('raw', enc.encode(ikm), 'HKDF', false, ['deriveBits']);
  const buf = await crypto.subtle.deriveBits({ name: 'HKDF', hash: 'SHA-256', salt: enc.encode(salt), info: enc.encode(info) }, base, bits);
  return new Uint8Array(buf);
}

export async function sha256Hex(text) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return toHexBytes(new Uint8Array(buf));
}

export async function findPow(prefix, bits = 8, { onProgress, isCancelled } = {}) {
  const nibbles = Math.max(1, Math.floor(bits / 4));
  const zeros = '0'.repeat(nibbles);
  const started = Date.now();
  let nonce = 0;
  while (true) {
    if (isCancelled && isCancelled()) throw new Error('annullata');
    const hash = await sha256Hex(String(prefix) + nonce);
    if (hash.startsWith(zeros)) {
      return { nonce, hash, attempts: nonce + 1, elapsed: Date.now() - started };
    }
    nonce++;
    if (onProgress && nonce % 64 === 0) onProgress(nonce, Date.now() - started);
  }
}

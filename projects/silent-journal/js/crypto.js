/**
 * Silent Journal 3D — Crypto (Web Crypto SubtleCrypto, zero external deps)
 * AES-256-GCM per entry. Key derived from the passphrase with PBKDF2-SHA256.
 *
 * Storage format is fully compatible with Silent Journal 0.1:
 * - localStorage `sj_meta_v1` = { salt: base64(16 bytes), check: encrypted('silent-journal-ok') }
 * - each ciphertext is base64(12-byte IV || AES-GCM ciphertext)
 * - PBKDF2-SHA256, 100,000 iterations, 16-byte salt, AES-GCM 256-bit key
 */
import { CRYPTO, META_KEY, MIN_PASSPHRASE } from './config.js';

function fail(code, message) {
  const err = new Error(message || code);
  err.code = code;
  return err;
}

export function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  }
  return btoa(s);
}

export function b64ToBytes(b64) {
  const bin = atob(String(b64 || ''));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

function subtle() {
  const api = typeof globalThis !== 'undefined' ? globalThis.crypto : null;
  if (!api || !api.subtle) throw fail('crypto_unavailable', 'Web Crypto API unavailable');
  return api;
}

export class SilentCrypto {
  constructor() {
    this.key = null;
  }

  hasMeta() {
    try { return localStorage.getItem(META_KEY) != null; }
    catch (err) { return false; }
  }

  readMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (err) {
      return null;
    }
  }

  isUnlocked() {
    return Boolean(this.key);
  }

  lock() {
    this.key = null;
  }

  async deriveKey(pw, salt) {
    const api = subtle();
    const base = await api.subtle.importKey('raw', new TextEncoder().encode(String(pw)), { name: 'PBKDF2' }, false, ['deriveKey']);
    return api.subtle.deriveKey(
      { name: 'PBKDF2', salt, iterations: CRYPTO.ITERATIONS, hash: CRYPTO.HASH },
      base,
      { name: CRYPTO.KEY_ALGO, length: CRYPTO.KEY_BITS },
      false,
      ['encrypt', 'decrypt']
    );
  }

  /**
   * Unlock the journal. On first use creates salt + verifier and returns
   * 'created'; otherwise validates the passphrase against the verifier and
   * returns 'unlocked'. Throws an Error with a code on failure.
   */
  async unlock(pw) {
    if (typeof pw !== 'string' || pw.length < MIN_PASSPHRASE) throw fail('weak_passphrase', 'Passphrase too short');
    const api = subtle();
    if (!this.hasMeta()) {
      const salt = api.getRandomValues(new Uint8Array(CRYPTO.SALT_BYTES));
      const key = await this.deriveKey(pw, salt);
      this.key = key;
      let check;
      try { check = await this.encrypt(CRYPTO.CHECK_TEXT); }
      catch (err) { this.key = null; throw err; }
      try {
        localStorage.setItem(META_KEY, JSON.stringify({ salt: bytesToB64(salt), check }));
      } catch (err) {
        this.key = null;
        throw fail('storage_unavailable', 'Could not save vault metadata');
      }
      return 'created';
    }
    const meta = this.readMeta();
    if (!meta || typeof meta.salt !== 'string' || typeof meta.check !== 'string' || !meta.salt || !meta.check) {
      throw fail('corrupt_meta', 'Vault metadata is invalid');
    }
    let salt;
    try { salt = b64ToBytes(meta.salt); }
    catch (err) { throw fail('corrupt_meta', 'Vault salt is invalid'); }
    const key = await this.deriveKey(pw, salt);
    this.key = key;
    try {
      const ok = await this.decrypt(meta.check);
      if (ok !== CRYPTO.CHECK_TEXT) throw new Error('bad check');
    } catch (err) {
      this.key = null;
      throw fail('wrong_passphrase', 'Incorrect passphrase');
    }
    return 'unlocked';
  }

  async encrypt(text) {
    if (!this.key) throw fail('locked', 'Vault is locked');
    const api = subtle();
    const iv = api.getRandomValues(new Uint8Array(CRYPTO.IV_BYTES));
    const buf = await api.subtle.encrypt({ name: CRYPTO.KEY_ALGO, iv }, this.key, new TextEncoder().encode(String(text)));
    const combined = new Uint8Array(iv.length + buf.byteLength);
    combined.set(iv, 0);
    combined.set(new Uint8Array(buf), iv.length);
    return bytesToB64(combined);
  }

  async decrypt(b64) {
    if (!this.key) throw fail('locked', 'Vault is locked');
    const api = subtle();
    let raw;
    try { raw = b64ToBytes(b64); }
    catch (err) { throw fail('bad_ciphertext', 'Ciphertext is not valid base64'); }
    if (raw.length <= CRYPTO.IV_BYTES) throw fail('bad_ciphertext', 'Ciphertext is too short');
    const iv = raw.slice(0, CRYPTO.IV_BYTES);
    const body = raw.slice(CRYPTO.IV_BYTES);
    const dec = await api.subtle.decrypt({ name: CRYPTO.KEY_ALGO, iv }, this.key, body);
    return new TextDecoder().decode(dec);
  }
}

/* Singleton used by the app (and safe to import from tests with WebCrypto). */
export const Crypto = new SilentCrypto();

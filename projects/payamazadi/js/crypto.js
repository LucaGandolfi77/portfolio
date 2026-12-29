/* Payamazadi — Web Crypto identity, signatures and optional passphrase E2EE */

const subtle = () => {
  const api = globalThis.crypto && globalThis.crypto.subtle;
  if (!api) throw new Error('Web Crypto is not available');
  return api;
};

const encoder = new TextEncoder();
const decoder = new TextDecoder();
const keyCache = new Map();
const convKeyCache = new Map();

export function utf8Encode(value) {
  return encoder.encode(String(value));
}

export function utf8Decode(bytes) {
  return decoder.decode(bytes);
}

export function bytesToB64Url(bytes) {
  let binary = '';
  const view = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  const chunk = 0x8000;
  for (let i = 0; i < view.length; i += chunk) {
    binary += String.fromCharCode.apply(null, view.subarray(i, i + chunk));
  }
  const b64 = typeof btoa === 'function' ? btoa(binary) : Buffer.from(binary, 'binary').toString('base64');
  return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function b64UrlToBytes(value) {
  const clean = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
  const pad = clean.length % 4 ? '='.repeat(4 - (clean.length % 4)) : '';
  const b64 = clean + pad;
  let binary;
  if (typeof atob === 'function') {
    binary = atob(b64);
  } else {
    binary = Buffer.from(b64, 'base64').toString('binary');
  }
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function bytesToHex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('');
}

export function randomBytes(length) {
  const bytes = new Uint8Array(length);
  if (globalThis.crypto && globalThis.crypto.getRandomValues) {
    globalThis.crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  return bytes;
}

export function randomId(prefix = 'id', bytes = 9) {
  return `${prefix}_${bytesToB64Url(randomBytes(bytes)).replace(/[^a-zA-Z0-9]/g, '').slice(0, 16) || Date.now().toString(36)}`;
}

export async function sha256Hex(text) {
  const digest = await subtle().digest('SHA-256', typeof text === 'string' ? utf8Encode(text) : text);
  return bytesToHex(new Uint8Array(digest));
}

/* Canonical JSON: sorted object keys, no undefined values. Used for signatures. */
export function canonicalJson(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(item => canonicalJson(item === undefined ? null : item)).join(',')}]`;
  const keys = Object.keys(value).filter(key => value[key] !== undefined).sort();
  return `{${keys.map(key => `${JSON.stringify(key)}:${canonicalJson(value[key])}`).join(',')}}`;
}

async function generateKeyPair() {
  return subtle().generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
}

export async function deriveNodeId(publicJwk) {
  const key = await subtle().importKey('jwk', publicJwk, { name: 'ECDSA', namedCurve: 'P-256' }, true, ['verify']);
  keyCache.set(`pub:${JSON.stringify(publicJwk)}`, key);
  const spki = await subtle().exportKey('spki', key);
  const digest = await subtle().digest('SHA-256', spki);
  return bytesToHex(new Uint8Array(digest)).slice(0, 24);
}

export function shortNodeId(id) {
  const raw = String(id || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  return raw.replace(/(.{4})(?=.)/g, '$1-');
}

export async function generateIdentity() {
  const pair = await generateKeyPair();
  const publicJwk = await subtle().exportKey('jwk', pair.publicKey);
  const privateJwk = await subtle().exportKey('jwk', pair.privateKey);
  delete publicJwk.key_ops;
  delete publicJwk.ext;
  delete privateJwk.key_ops;
  delete privateJwk.ext;
  const id = await deriveNodeId(publicJwk);
  keyCache.set(`priv:${JSON.stringify(privateJwk)}`, pair.privateKey);
  keyCache.set(`pub:${JSON.stringify(publicJwk)}`, pair.publicKey);
  return {
    id,
    shortId: shortNodeId(id),
    publicJwk,
    privateJwk,
    createdAt: Date.now()
  };
}

async function importForSign(privateJwk) {
  const cacheKey = `priv:${JSON.stringify(privateJwk)}`;
  if (keyCache.has(cacheKey)) return keyCache.get(cacheKey);
  const key = await subtle().importKey('jwk', privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  keyCache.set(cacheKey, key);
  return key;
}

async function importForVerify(publicJwk) {
  const cacheKey = `pub:${JSON.stringify(publicJwk)}`;
  if (keyCache.has(cacheKey)) return keyCache.get(cacheKey);
  const key = await subtle().importKey('jwk', publicJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  keyCache.set(cacheKey, key);
  return key;
}

export async function signText(privateJwk, text) {
  const key = await importForSign(privateJwk);
  const signature = await subtle().sign({ name: 'ECDSA', hash: 'SHA-256' }, key, utf8Encode(text));
  return bytesToB64Url(new Uint8Array(signature));
}

export async function verifyText(publicJwk, text, signature) {
  try {
    const key = await importForVerify(publicJwk);
    const sig = b64UrlToBytes(signature);
    return await subtle().verify({ name: 'ECDSA', hash: 'SHA-256' }, key, sig, utf8Encode(text));
  } catch (err) {
    return false;
  }
}

export async function verifyIdentity(identity) {
  if (!identity || typeof identity !== 'object' || !identity.publicJwk || !identity.id) return false;
  try {
    const expected = await deriveNodeId(identity.publicJwk);
    return expected === identity.id;
  } catch (err) {
    return false;
  }
}

/* --- Optional passphrase E2EE (PBKDF2 + AES-GCM) ------------------------ */

async function deriveConversationKey(passphrase, convId, iterations = 150000) {
  const cacheKey = `${convId}|${passphrase}`;
  if (convKeyCache.has(cacheKey)) return convKeyCache.get(cacheKey);
  const salt = new Uint8Array(await subtle().digest('SHA-256', utf8Encode(`payamazadi:${convId}`))).slice(0, 16);
  const base = await subtle().importKey('raw', utf8Encode(passphrase), 'PBKDF2', false, ['deriveKey']);
  const key = await subtle().deriveKey(
    { name: 'PBKDF2', salt, iterations, hash: 'SHA-256' },
    base,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
  convKeyCache.set(cacheKey, key);
  return key;
}

export function clearPassphraseCache() {
  convKeyCache.clear();
}

export async function encryptJson(value, passphrase, convId) {
  const key = await deriveConversationKey(passphrase, convId);
  const iv = randomBytes(12);
  const ciphertext = await subtle().encrypt({ name: 'AES-GCM', iv }, key, utf8Encode(JSON.stringify(value)));
  return { v: 1, alg: 'A256GCM', iv: bytesToB64Url(iv), ct: bytesToB64Url(new Uint8Array(ciphertext)) };
}

export async function decryptJson(payload, passphrase, convId) {
  if (!payload || payload.v !== 1 || payload.alg !== 'A256GCM' || !payload.iv || !payload.ct) {
    throw new Error('Invalid encrypted payload');
  }
  const key = await deriveConversationKey(passphrase, convId);
  const iv = b64UrlToBytes(payload.iv);
  const ct = b64UrlToBytes(payload.ct);
  const plain = await subtle().decrypt({ name: 'AES-GCM', iv }, key, ct);
  return JSON.parse(utf8Decode(new Uint8Array(plain)));
}

export function isEncryptedPayload(payload) {
  return !!(payload && typeof payload === 'object' && payload.v === 1 && payload.alg === 'A256GCM' && payload.iv && payload.ct);
}

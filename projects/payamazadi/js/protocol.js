/* Payamazadi — wire protocol: envelopes, canonical signing payload and message bodies */

import { APP_ID, MAX_ENVELOPE_BYTES, MAX_TEXT_LENGTH, MAX_TTL, PROTOCOL_VERSION } from './config.js';
import { canonicalJson, randomId, utf8Encode } from './crypto.js';

export const ENVELOPE_KINDS = ['hello', 'msg', 'ack', 'sync-req', 'sync-resp', 'bye'];
export const ID_PATTERN = /^[0-9a-f]{24}$/;

export function envelopeSize(envelope) {
  try {
    return utf8Encode(JSON.stringify(envelope)).length;
  } catch (err) {
    return Infinity;
  }
}

export function normalizeText(value) {
  return String(value == null ? '' : value)
    .replace(/\r\n?/g, '\n')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '')
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

export function createEnvelope({ kind, conv, from, to = '*', payload = {}, ts = Date.now(), ttl = MAX_TTL, hops = 0, id }) {
  return {
    v: PROTOCOL_VERSION,
    app: APP_ID,
    kind,
    conv,
    from,
    to,
    ts,
    id: id || randomId('env'),
    ttl,
    hops,
    payload
  };
}

export function signedPart(envelope) {
  return {
    v: envelope.v,
    app: envelope.app,
    kind: envelope.kind,
    conv: envelope.conv,
    from: envelope.from,
    to: envelope.to,
    ts: envelope.ts,
    id: envelope.id,
    payload: envelope.payload
  };
}

export function envelopeSigningText(envelope) {
  return canonicalJson(signedPart(envelope));
}

export function validateEnvelope(envelope) {
  if (!envelope || typeof envelope !== 'object' || Array.isArray(envelope)) return { ok: false, error: 'shape' };
  if (envelope.v !== PROTOCOL_VERSION) return { ok: false, error: 'version' };
  if (envelope.app !== APP_ID) return { ok: false, error: 'app' };
  if (!ENVELOPE_KINDS.includes(envelope.kind)) return { ok: false, error: 'kind' };
  if (typeof envelope.conv !== 'string' || !envelope.conv || envelope.conv.length > 96) return { ok: false, error: 'conv' };
  if (!ID_PATTERN.test(String(envelope.from || ''))) return { ok: false, error: 'from' };
  if (envelope.to !== '*' && !ID_PATTERN.test(String(envelope.to || ''))) return { ok: false, error: 'to' };
  if (!Number.isFinite(Number(envelope.ts)) || Number(envelope.ts) <= 0) return { ok: false, error: 'ts' };
  if (typeof envelope.id !== 'string' || !envelope.id || envelope.id.length > 80) return { ok: false, error: 'id' };
  const ttl = Number(envelope.ttl);
  const hops = Number(envelope.hops);
  if (!Number.isInteger(ttl) || ttl < 0 || ttl > MAX_TTL) return { ok: false, error: 'ttl' };
  if (!Number.isInteger(hops) || hops < 0 || hops > 16) return { ok: false, error: 'hops' };
  if (!envelope.payload || typeof envelope.payload !== 'object' || Array.isArray(envelope.payload)) return { ok: false, error: 'payload' };
  if (typeof envelope.sig !== 'string' || envelope.sig.length < 20) return { ok: false, error: 'sig' };
  if (envelopeSize(envelope) > MAX_ENVELOPE_BYTES) return { ok: false, error: 'size' };
  return { ok: true, error: '' };
}

export function helloPayload(identity, name, proto = PROTOCOL_VERSION) {
  return {
    proto,
    name: String(name || '').trim().slice(0, 40) || identity.shortId,
    publicJwk: identity.publicJwk
  };
}

export function createMessagePayload({ id, fromName, ts, encrypted, body }) {
  return {
    msg: {
      id: String(id || '').slice(0, 80),
      fromName: String(fromName || '').trim().slice(0, 40),
      ts: Number(ts) || Date.now(),
      encrypted: Boolean(encrypted),
      body
    }
  };
}

export function validateMessagePayload(payload) {
  const msg = payload && payload.msg;
  if (!msg || typeof msg !== 'object') return { ok: false, error: 'msg' };
  if (typeof msg.id !== 'string' || !msg.id || msg.id.length > 80) return { ok: false, error: 'id' };
  if (!Number.isFinite(Number(msg.ts))) return { ok: false, error: 'ts' };
  if (msg.encrypted) {
    const body = msg.body;
    if (!body || body.v !== 1 || body.alg !== 'A256GCM' || typeof body.iv !== 'string' || typeof body.ct !== 'string') {
      return { ok: false, error: 'cipher' };
    }
    if (body.ct.length > MAX_TEXT_LENGTH * 2) return { ok: false, error: 'size' };
    return { ok: true, error: '', msg };
  }
  if (typeof msg.body !== 'string') return { ok: false, error: 'body' };
  if (msg.body.length > MAX_TEXT_LENGTH) return { ok: false, error: 'size' };
  return { ok: true, error: '', msg };
}

export function createAckPayload(ids) {
  return { ids: (Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string').slice(0, 200) };
}

export function createSyncRequestPayload(ids) {
  return { ids: (Array.isArray(ids) ? ids : []).filter(id => typeof id === 'string').slice(0, 800) };
}

export function createSyncResponsePayload(envelopes) {
  return { envelopes: (Array.isArray(envelopes) ? envelopes : []).slice(0, 120) };
}

export function createByePayload(peerId) {
  return { peerId: typeof peerId === 'string' ? peerId.slice(0, 64) : '' };
}

/* Payamazadi — configuration, room codes and network setting helpers */

export const APP_ID = 'payamazadi-mesh-p2p';
export const PROTOCOL_VERSION = 1;
export const ROOM_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const ROOM_LENGTH = 4;
export const PEER_ROOM_PREFIX = 'pam-';
export const MAX_TEXT_LENGTH = 4096;
export const MAX_ENVELOPE_BYTES = 16384;
export const MAX_TTL = 4;
export const SEEN_LIMIT = 700;
export const HISTORY_LIMIT = 800;
export const SYNC_LIMIT = 80;
export const STATUS_INTERVAL = 1800;

export const DEFAULT_SETTINGS = Object.freeze({
  mode: 'iranian',
  name: '',
  signaling: Object.freeze({
    enabled: false,
    host: '0.peerjs.com',
    port: 443,
    secure: true,
    path: '/'
  }),
  iceText: '',
  autoReconnect: true
});

export function randomRoomCode(length = ROOM_LENGTH) {
  let out = '';
  const bytes = new Uint8Array(length);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  for (let i = 0; i < length; i += 1) out += ROOM_ALPHABET[bytes[i] % ROOM_ALPHABET.length];
  return out;
}

export function normalizeRoomCode(input) {
  let clean = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.startsWith('PAM')) clean = clean.slice(3);
  if (clean.length < 4 || clean.length > 8) return '';
  if (!/^[A-Z0-9]+$/.test(clean)) return '';
  return clean;
}

export function peerIdForRoom(code) {
  const normalized = normalizeRoomCode(code);
  return normalized ? `${PEER_ROOM_PREFIX}${normalized}` : '';
}

export function normalizeSettings(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const sig = src.signaling && typeof src.signaling === 'object' ? src.signaling : {};
  const port = Number(sig.port);
  return {
    mode: src.mode === 'classic' ? 'classic' : 'iranian',
    name: typeof src.name === 'string' ? src.name.trim().slice(0, 40) : '',
    signaling: {
      enabled: sig.enabled === undefined ? DEFAULT_SETTINGS.signaling.enabled : Boolean(sig.enabled),
      host: typeof sig.host === 'string' && sig.host.trim() ? sig.host.trim() : DEFAULT_SETTINGS.signaling.host,
      port: Number.isFinite(port) && port >= 1 && port <= 65535 ? Math.round(port) : DEFAULT_SETTINGS.signaling.port,
      secure: sig.secure === undefined ? DEFAULT_SETTINGS.signaling.secure : Boolean(sig.secure),
      path: typeof sig.path === 'string' && sig.path.trim() ? (sig.path.startsWith('/') ? sig.path.trim() : `/${sig.path.trim()}`) : DEFAULT_SETTINGS.signaling.path
    },
    iceText: typeof src.iceText === 'string' ? src.iceText.slice(0, 4000) : '',
    autoReconnect: src.autoReconnect === undefined ? DEFAULT_SETTINGS.autoReconnect : Boolean(src.autoReconnect)
  };
}

/* One entry per line: `stun:host:port` or `turn:host:port | user | credential`.
   Lines starting with # are ignored. */
export function parseIceServers(text) {
  const servers = [];
  for (const rawLine of String(text || '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split('|').map(part => part.trim());
    const url = parts[0];
    if (!/^(stun|stuns|turn|turns):[^\s]+$/i.test(url)) continue;
    const entry = { urls: url };
    if (/^turns?:/i.test(url)) {
      if (parts[1]) entry.username = parts[1];
      if (parts[2]) entry.credential = parts[2];
    }
    servers.push(entry);
  }
  return servers;
}

export function formatIceServers(list) {
  return (Array.isArray(list) ? list : []).map(entry => {
    if (!entry) return '';
    const url = Array.isArray(entry.urls) ? entry.urls[0] : entry.urls;
    if (!url) return '';
    if (/^turns?:/i.test(url) && (entry.username || entry.credential)) {
      return `${url} | ${entry.username || ''} | ${entry.credential || ''}`.trim();
    }
    return url;
  }).filter(Boolean).join('\n');
}

export function isLocalOnlyIce(text) {
  return parseIceServers(text).length === 0;
}

export function conversationIdForRoom(code) {
  const normalized = normalizeRoomCode(code);
  return normalized ? `room:${normalized}` : '';
}

export function conversationIdForDirect(linkId) {
  const clean = String(linkId || '').replace(/[^a-zA-Z0-9_-]/g, '');
  return clean ? `direct:${clean}` : '';
}

export function createDirectLinkId() {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
}

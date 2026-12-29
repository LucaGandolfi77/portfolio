/* Payamazadi — optional PeerJS room transport (host star + relay through the host peer) */

import { BaseLink } from './link.js';
import { parseIceServers, peerIdForRoom } from './config.js';

export function peerOptions(settings, extra = {}) {
  const sig = settings && settings.signaling ? settings.signaling : {};
  const iceServers = parseIceServers(settings && settings.iceText);
  const opts = {
    debug: 0,
    config: { iceServers },
    ...extra
  };
  if (sig.host) {
    opts.host = sig.host;
    opts.port = Number(sig.port) || 443;
    opts.secure = sig.secure !== false;
    opts.path = sig.path || '/';
  }
  return opts;
}

function errorCode(err) {
  return String((err && (err.type || err.code || err.message)) || '');
}

export class PeerRoomTransport {
  constructor({ code, mode = 'join', settings, onLink, onStatus, onError, onLog, PeerCtor }) {
    this.code = code;
    this.mode = mode === 'create' ? 'create' : 'join';
    this.settings = settings || {};
    this.onLink = onLink || (() => {});
    this.onStatus = onStatus || (() => {});
    this.onError = onError || (() => {});
    this.onLog = onLog || (() => {});
    this.PeerClass = PeerCtor || globalThis.Peer;
    this.peer = null;
    this.links = new Map();
    this.closed = false;
    this.timer = 0;
    this.hostId = peerIdForRoom(code);
  }

  start() {
    if (this.closed) return;
    if (typeof this.PeerClass !== 'function') {
      this.onStatus('unsupported');
      this.onError(Object.assign(new Error('PeerJS not loaded'), { code: 'unavailable' }));
      return;
    }
    const opts = peerOptions(this.settings);
    this.onStatus('connecting');
    try {
      if (this.mode === 'create') {
        this.peer = new this.PeerClass(this.hostId, opts);
      } else {
        this.peer = new this.PeerClass(opts);
      }
    } catch (err) {
      this.fail(err);
      return;
    }
    this.bindPeer();
  }

  bindPeer() {
    const peer = this.peer;
    let opened = false;
    this.timer = setTimeout(() => {
      if (!opened && !this.closed) {
        this.onStatus('error');
        this.onError(Object.assign(new Error('signaling timeout'), { code: 'timeout' }));
      }
    }, this.settings.signaling && this.settings.signaling.timeoutMs ? this.settings.signaling.timeoutMs : 9000);

    peer.on('open', id => {
      opened = true;
      clearTimeout(this.timer);
      if (this.closed) return;
      this.onLog(`PeerJS open: ${id}`);
      if (this.mode === 'create') {
        this.onStatus('open');
      } else {
        this.connectToHost();
      }
    });
    peer.on('connection', conn => this.wrapConnection(conn));
    peer.on('error', err => this.handleError(err));
    peer.on('disconnected', () => {
      if (this.closed) return;
      this.onLog('PeerJS signaling disconnected; reconnecting');
      try { peer.reconnect(); } catch (e) { /* ignore */ }
      this.onStatus('reconnecting');
    });
    peer.on('close', () => {
      if (this.closed) return;
      this.closed = true;
      this.onStatus('closed');
    });
  }

  connectToHost() {
    try {
      const conn = this.peer.connect(this.hostId, { reliable: true });
      this.wrapConnection(conn);
      this.timer = setTimeout(() => {
        if (!this.links.size && !this.closed) {
          this.onStatus('error');
          this.onError(Object.assign(new Error('host connection timeout'), { code: 'timeout' }));
        }
      }, 10000);
    } catch (err) {
      this.fail(err);
    }
  }

  wrapConnection(conn) {
    if (this.closed) { try { conn.close(); } catch (e) { /* ignore */ } return; }
    if (!conn || typeof conn.on !== 'function') return;
    const id = `peerjs:${conn.connectionId || conn.peer || Math.random().toString(36).slice(2)}`;
    if (this.links.has(id)) return;
    let link = null;
    const emit = () => {
      if (link || this.closed) return;
      link = new BaseLink({
        id,
        transport: 'peerjs',
        remoteId: null,
        meta: { peerjsId: conn.peer || '' },
        sendFn: raw => {
          if (!conn.open) return false;
          try { conn.send(raw); return true; } catch (err) { return false; }
        },
        closeFn: () => {
          try { conn.close(); } catch (err) { /* ignore */ }
          this.links.delete(id);
        }
      });
      this.links.set(id, link);
      this.onStatus('open');
      this.onLink(link);
    };
    conn.on('data', data => {
      if (typeof data !== 'string') return;
      if (!link) emit();
      if (link) link._data(data);
    });
    conn.on('close', () => {
      if (link) link._closed();
      this.links.delete(id);
      if (!this.links.size && !this.closed) this.onStatus(this.mode === 'create' ? 'open' : 'closed');
    });
    conn.on('error', err => {
      if (!this.closed) this.onLog(`PeerJS connection error: ${errorCode(err)}`);
    });
    if (conn.open) emit();
    else conn.on('open', emit);
  }

  handleError(err) {
    if (this.closed) return;
    const code = errorCode(err).toLowerCase();
    if (code.includes('unavailable') || code.includes('is taken')) {
      this.fail(Object.assign(new Error('room code already in use'), { code: 'id-taken' }));
    } else if (code.includes('peer-unavailable') || code.includes('could not connect')) {
      this.fail(Object.assign(new Error('room host not found'), { code: 'no-host' }));
    } else if (code.includes('browser-incompatible')) {
      this.fail(Object.assign(new Error('WebRTC unsupported'), { code: 'unsupported' }));
    } else if (code.includes('network') || code.includes('server') || code.includes('socket') || code.includes('ssl')) {
      this.fail(Object.assign(new Error('signaling unreachable'), { code: 'signaling' }));
    } else {
      this.onLog(`PeerJS error: ${errorCode(err)}`);
      this.onError(Object.assign(new Error('signaling error'), { code: 'error' }));
    }
  }

  fail(err) {
    if (this.closed) return;
    this.onStatus('error');
    this.onError(err);
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    clearTimeout(this.timer);
    for (const link of this.links.values()) link._closed();
    this.links.clear();
    try { if (this.peer) this.peer.destroy(); } catch (err) { /* ignore */ }
    this.peer = null;
    this.onStatus('closed');
  }
}

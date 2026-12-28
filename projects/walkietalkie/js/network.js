/* Walkie Talkie — PeerJS mesh networking with host coordination */

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const PEER_PREFIX = 'wt2-';
export const CHANNEL_LENGTH = 4;
const HISTORY_LENGTH = 8;

export function randomChannel(length = CHANNEL_LENGTH) {
  let out = '';
  for (let i = 0; i < length; i++) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export function normalizeChannel(raw) {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean.length >= 4 && clean.length <= HISTORY_LENGTH ? clean : '';
}

export function peerIdForChannel(code, prefix = PEER_PREFIX) {
  return prefix + normalizeChannel(code);
}

function netError(code, message) {
  const err = new Error(message || code);
  err.code = code;
  return err;
}

function peerErrorCode(err) {
  if (!err) return '';
  return String(err.code || err.type || '');
}

function peerErrorText(err) {
  return String(err?.message || err || '');
}

function sentCodeOf(err) {
  const code = peerErrorCode(err);
  const msg = peerErrorText(err);
  if (code === 'unavailable-id' || /is taken|unavailable-id/i.test(msg)) return 'id-taken';
  if (code === 'peer-unavailable' || /could not connect to peer|not found|unavailable/i.test(msg)) return 'no-peer';
  if (code === 'network' || code === 'server-error' || code === 'socket-error' ||
      code === 'socket-closed' || code === 'ssl-unavailable' || code === 'invalid-key' ||
      /signaling|websocket|lost connection to server/i.test(msg)) return 'signaling';
  if (code === 'invalid-id') return 'invalid';
  return '';
}

export class WalkieNetwork {
  constructor(handlers, settings, options = {}) {
    this.h = handlers || {};
    this.settings = settings || {};
    this.opts = {
      prefix: PEER_PREFIX,
      connectTimeoutMs: 12000,
      signalingTimeoutMs: 10000,
      maxHostAttempts: 5,
      ...options
    };
    this.peer = null;
    this.channel = '';
    this.isHost = false;
    this.selfId = null;
    this.hostId = null;
    this.localStream = null;
    this.records = new Map();
    this.pendingData = new Set();
    this.pendingCall = new Set();
    this.ready = false;
    this.closed = false;
    this._joinWait = null;
    this._joinTimer = null;
  }

  _peerFactory() {
    const P = this.opts.Peer || globalThis.Peer;
    if (!P) throw netError('signaling', 'PeerJS not loaded');
    return P;
  }

  options() {
    const s = this.settings;
    const iceServers = [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ];
    if (s.turnUrl) {
      const turn = { urls: s.turnUrl };
      if (s.turnUser) turn.username = s.turnUser;
      if (s.turnCred) turn.credential = s.turnCred;
      iceServers.push(turn);
    }
    const opts = { debug: 0, config: { iceServers } };
    if (s.signalingHost && s.signalingHost !== '0.peerjs.com') {
      opts.host = s.signalingHost;
      opts.port = Number(s.signalingPort) || 443;
      opts.secure = !!s.signalingSecure;
      opts.path = s.signalingPath || '/';
    }
    return opts;
  }

  /* --- low-level PeerJS wait with a hard timeout ------------------------- */
  _openPeer(id) {
    return new Promise((resolve, reject) => {
      const P = this._peerFactory();
      let peer;
      try { peer = new P(id, this.options()); }
      catch (e) { reject(netError(sentCodeOf(e) || 'signaling', peerErrorText(e))); return; }
      this.peer = peer;
      let settled = false;
      const cleanup = () => {
        clearTimeout(timer);
        try { if (typeof peer.off === 'function') peer.off('open', onOpen); } catch (e) {}
        try { if (typeof peer.off === 'function') peer.off('error', onError); } catch (e) {}
      };
      const timer = setTimeout(() => {
        if (settled) return;
        settled = true; cleanup();
        try { peer.destroy?.(); } catch (e) {}
        reject(netError('signaling', 'signaling timeout'));
      }, this.opts.signalingTimeoutMs);
      const onOpen = pid => {
        if (settled) return;
        settled = true; cleanup();
        resolve(pid || id);
      };
      const onError = err => {
        if (settled) return;
        settled = true; cleanup();
        const kind = sentCodeOf(err);
        try { peer.destroy?.(); } catch (e) {}
        reject(netError(kind || 'signaling', peerErrorText(err)));
      };
      peer.on('open', onOpen);
      peer.on('error', onError);
    });
  }

  _bindCommon(peer) {
    peer.on('connection', conn => this.incomingData(conn));
    peer.on('call', call => this.incomingCall(call));
    peer.on('error', err => this._onPeerError(err));
    peer.on('open', () => {
      if (this.closed || !this.ready) return;
      this.h.onStatus?.(this.isHost ? (this.records.size ? 'connected' : 'listening') : 'connected');
    });
    peer.on('disconnected', () => {
      if (this.closed) return;
      this.h.onStatus?.(this.isHost ? 'listening' : 'connecting');
      try { peer.reconnect?.(); } catch (e) {}
      this.h.onError?.(netError('signaling', 'signaling disconnected'));
    });
    peer.on('close', () => {
      if (this.closed) return;
      this.closed = true;
      this.ready = false;
      this.h.onStatus?.('offline');
    });
  }

  _onPeerError(err) {
    if (this.closed) return;
    const kind = sentCodeOf(err);
    const text = peerErrorText(err);
    if (kind === 'no-peer') {
      if (this._joinWait) { this._failJoin(netError('no-peer', text)); return; }
      const match = text.match(/peer\s+([^\s]+)/i);
      if (this.isHost && match) { this.remove(match[1]); return; }
      this.h.onError?.(netError('no-peer', text));
      return;
    }
    if (kind === 'id-taken') {
      if (this._joinWait) this._failJoin(netError('id-taken', text));
      else this.h.onError?.(netError('id-taken', text));
      return;
    }
    if (kind === 'signaling') {
      if (this._joinWait) this._failJoin(netError('signaling', text));
      else this.h.onError?.(netError('signaling', text));
      return;
    }
    if (kind === 'invalid') {
      if (this._joinWait) this._failJoin(netError('invalid-id', text));
      else this.h.onError?.(netError('invalid-id', text));
      return;
    }
    if (peerErrorCode(err) === 'webrtc' || /webrtc|negotiation/i.test(text)) {
      this.h.onAudioError?.('', 'webrtc');
      return;
    }
    if (this._joinWait) this._failJoin(netError('signaling', text));
    else this.h.onError?.(err);
  }

  async startHost(localStream, options = {}) {
    this.closed = false;
    this.isHost = true;
    this.localStream = localStream;
    this.ready = false;
    const requested = options.code ? normalizeChannel(options.code) : '';
    if (options.code && !requested) throw netError('invalid-id', 'invalid channel');
    const attempts = requested ? 1 : this.opts.maxHostAttempts;
    let lastError = null;
    for (let attempt = 0; attempt < attempts; attempt++) {
      const code = requested || randomChannel(CHANNEL_LENGTH);
      const hostId = peerIdForChannel(code, this.opts.prefix);
      try {
        const pid = await this._openPeer(hostId);
        if (this.closed) { try { this.peer?.destroy?.(); } catch (e) {} throw netError('aborted', 'aborted'); }
        this.channel = code;
        this.hostId = hostId;
        this.selfId = pid || hostId;
        this.ready = true;
        this._bindCommon(this.peer);
        this.h.onSelf?.(this.selfId);
        this.h.onStatus?.('listening');
        return code;
      } catch (e) {
        lastError = e;
        if (e.code === 'id-taken' && !requested) continue;
        break;
      }
    }
    try { this.peer?.destroy?.(); } catch (e) {}
    this.peer = null;
    this.closed = true;
    this.ready = false;
    if (lastError?.code === 'id-taken') throw netError('id-taken', 'channel unavailable');
    throw lastError || netError('signaling', 'signaling failed');
  }

  async join(raw, localStream) {
    const code = normalizeChannel(raw);
    if (!code) throw netError('invalid-id', 'invalid channel');
    this.closed = false;
    this.isHost = false;
    this.localStream = localStream;
    this.channel = code;
    this.hostId = peerIdForChannel(code, this.opts.prefix);
    this.ready = false;
    let pid;
    try {
      pid = await this._openPeer(undefined);
    } catch (e) {
      this.closed = true; this.peer = null; this.ready = false;
      throw e;
    }
    if (this.closed) { try { this.peer?.destroy?.(); } catch (e) {} throw netError('aborted', 'aborted'); }
    this.selfId = pid;
    this.h.onSelf?.(pid);
    this._bindCommon(this.peer);
    this.h.onStatus?.('connecting');
    const wait = new Promise((resolve, reject) => {
      this._joinWait = { resolve, reject };
      this._joinTimer = setTimeout(() => {
        this._failJoin(netError('timeout', 'channel timeout'));
      }, this.opts.connectTimeoutMs);
    });
    this.forceConnect(this.hostId);
    try {
      await wait;
    } catch (e) {
      this.close(true);
      throw e;
    }
    return code;
  }

  _resolveJoin() {
    const wait = this._joinWait;
    if (!wait) return;
    this._joinWait = null;
    if (this._joinTimer) { clearTimeout(this._joinTimer); this._joinTimer = null; }
    wait.resolve();
  }

  _failJoin(err) {
    const wait = this._joinWait;
    if (!wait) return;
    this._joinWait = null;
    if (this._joinTimer) { clearTimeout(this._joinTimer); this._joinTimer = null; }
    wait.reject(err);
  }

  record(id) {
    if (!this.records.has(id)) this.records.set(id, { id, data: null, call: null, stream: null, name: '' });
    return this.records.get(id);
  }

  /* A joiner always opens a data channel and a call to the host. */
  forceConnect(id) {
    if (!id || id === this.selfId || this.closed || !this.peer) return;
    const rec = this.record(id);
    if (!rec.data && !this.pendingData.has(id)) {
      this.pendingData.add(id);
      let conn = null;
      try { conn = this.peer.connect(id, { reliable: true }); }
      catch (e) { this.pendingData.delete(id); this._onDataFailure(id, e); return; }
      this.setupData(conn, id);
    }
    if (!rec.call && !this.pendingCall.has(id) && this.localStream) {
      this.pendingCall.add(id);
      let call = null;
      try { call = this.peer.call(id, this.localStream); }
      catch (e) { this.pendingCall.delete(id); this.h.onAudioError?.(id, 'call'); return; }
      this.setupCall(call, id);
    }
  }

  /* For peer↔peer links only the lexicographically smaller ID initiates. */
  ensure(id) {
    if (!id || id === this.selfId || id === this.hostId || this.closed) return;
    if (this.selfId > id) return;
    this.forceConnect(id);
  }

  setupData(conn, id) {
    const rec = this.record(id);
    rec.data = conn;
    let opened = false;
    const onOpen = () => {
      if (opened || this.closed) return;
      opened = true;
      this.pendingData.delete(id);
      this.send(conn, { type: 'hello', senderId: this.selfId, channel: this.channel });
      if (this.isHost) {
        const others = [...this.records.keys()].filter(x => x !== id && x !== this.selfId);
        this.send(conn, { type: 'peers', ids: others });
        this.broadcast({ type: 'peer_join', peerId: id }, id);
      } else if (id === this.hostId && !this.ready) {
        this.ready = true;
        this._resolveJoin();
      }
      this.h.onPeers?.(this.records.size);
      this._notifyStatus();
    };
    conn.on('open', onOpen);
    conn.on('data', data => this.onData(data, conn));
    conn.on('close', () => this.remove(id));
    conn.on('error', err => {
      this.pendingData.delete(id);
      if (this.records.get(id)?.data === conn) this.records.get(id).data = null;
      if (id === this.hostId && this._joinWait) this._failJoin(netError('no-peer', peerErrorText(err)));
      else this.remove(id);
    });
    if (conn.open) onOpen();
  }

  _onDataFailure(id, err) {
    if (id === this.hostId && this._joinWait) { this._failJoin(netError('no-peer', peerErrorText(err))); return; }
    this.h.onError?.(err);
  }

  incomingData(conn) {
    this.setupData(conn, conn.peer);
  }

  onData(data, conn) {
    if (!data || typeof data !== 'object') return;
    const from = data.senderId || conn.peer;
    switch (data.type) {
      case 'hello':
        this.record(conn.peer).name = data.name || '';
        break;
      case 'peers':
        (data.ids || []).forEach(id => this.ensure(id));
        break;
      case 'peer_join':
        if (data.peerId && data.peerId !== this.selfId) this.ensure(data.peerId);
        break;
      case 'peer_leave':
        if (data.peerId) this.remove(data.peerId, false);
        break;
      case 'talking_start':
        this.h.onTalking?.(from, true);
        break;
      case 'talking_end':
        this.h.onTalking?.(from, false);
        break;
      case 'chat':
        this.h.onChat?.(from, String(data.text || '').slice(0, 300));
        break;
    }
  }

  incomingCall(call) {
    if (!this.localStream) { try { call.close(); } catch (e) {} return; }
    try { call.answer(this.localStream); } catch (e) { this.h.onAudioError?.(call.peer, 'answer'); return; }
    this.setupCall(call, call.peer);
  }

  setupCall(call, id) {
    const rec = this.record(id);
    rec.call = call;
    this.pendingCall.delete(id);
    let closed = false;
    const timer = setTimeout(() => {
      if (closed || rec.stream) return;
      closed = true;
      if (rec.call === call) rec.call = null;
      try { call.close(); } catch (e) {}
      this.h.onAudioError?.(id, 'timeout');
    }, 15000);
    call.on('stream', stream => {
      if (this.closed) return;
      if (rec.call !== call && rec.call) return;
      clearTimeout(timer);
      rec.stream = stream;
      this.h.onStream?.(id, stream);
      this.h.onPeers?.(this.records.size);
    });
    const onEnd = (reason) => {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      if (rec.call === call) {
        rec.call = null;
        rec.stream = null;
        this.h.onCallEnd?.(id);
        if (reason) this.h.onAudioError?.(id, reason);
      }
    };
    call.on('close', () => onEnd(''));
    call.on('error', () => onEnd('call'));
  }

  _notifyStatus() {
    if (this.closed) return;
    if (this.isHost) {
      this.h.onStatus?.(this.records.size ? 'connected' : 'listening');
    } else if (this.ready) {
      this.h.onStatus?.('connected');
    }
  }

  _onHostGone() {
    if (this.closed || this.isHost) return;
    if (this.records.size === 0) this.ready = false;
    this.h.onHostLeft?.();
    this.h.onPeers?.(this.records.size);
    if (this.ready) this.h.onStatus?.('connected');
  }

  remove(id, broadcast = true) {
    const rec = this.records.get(id);
    if (!rec) return;
    if (this.closed) { this.records.delete(id); return; }
    this.records.delete(id);
    this.pendingData.delete(id);
    this.pendingCall.delete(id);
    try { rec.data?.close(); } catch (e) {}
    try { rec.call?.close(); } catch (e) {}
    if (this.isHost && broadcast) this.broadcast({ type: 'peer_leave', peerId: id });
    const wasHost = id === this.hostId && !this.isHost;
    this.h.onLeave?.(id);
    this.h.onPeers?.(this.records.size);
    if (wasHost) this._onHostGone();
    else this._notifyStatus();
  }

  send(conn, msg) {
    if (conn?.open) { try { conn.send(msg); } catch (e) {} }
  }

  broadcast(msg, exclude = null) {
    this.records.forEach((rec, id) => {
      if (id !== exclude) this.send(rec.data, msg);
    });
  }

  sendTalking(active) {
    this.broadcast({ type: active ? 'talking_start' : 'talking_end', senderId: this.selfId });
  }

  sendChat(text) {
    const clean = String(text || '').trim().slice(0, 300);
    if (!clean) return '';
    this.broadcast({ type: 'chat', senderId: this.selfId, text: clean });
    return clean;
  }

  setLocalStream(stream) {
    if (stream) this.localStream = stream;
  }

  replaceTrack(track) {
    if (!track) return 0;
    let count = 0;
    this.records.forEach(rec => {
      const pc = rec.call?.peerConnection;
      const senders = pc?.getSenders?.() || [];
      senders.forEach(sender => {
        if (sender.track?.kind === 'audio' || (sender.track == null && rec.call)) {
          try {
            const p = sender.replaceTrack?.(track);
            if (p?.catch) p.catch(() => {});
            count++;
          } catch (e) {}
        }
      });
    });
    return count;
  }

  hasOpenLink() {
    for (const rec of this.records.values()) {
      if (rec.data?.open || rec.stream || rec.call) return true;
    }
    return false;
  }

  close(silent = false) {
    this.closed = true;
    this.ready = false;
    if (this._joinWait) {
      const err = netError('aborted', 'aborted');
      this._failJoin(err);
    }
    if (this._joinTimer) { clearTimeout(this._joinTimer); this._joinTimer = null; }
    const recs = [...this.records.values()];
    this.records.clear();
    this.pendingData.clear();
    this.pendingCall.clear();
    recs.forEach(rec => {
      try { rec.data?.close(); } catch (e) {}
      try { rec.call?.close(); } catch (e) {}
    });
    try { this.peer?.destroy?.(); } catch (e) {}
    this.peer = null;
    this.selfId = null;
    if (!silent) this.h.onStatus?.('offline');
  }
}

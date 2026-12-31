/* Payamazadi — unified peer network: hello handshake, signed envelopes, relay and sync events */

import { MAX_TTL, PROTOCOL_VERSION } from './config.js';
import {
  createAckPayload,
  createByePayload,
  createEnvelope,
  createSyncRequestPayload,
  createSyncResponsePayload,
  envelopeSigningText,
  helloPayload,
  validateEnvelope
} from './protocol.js';
import { MeshRouter } from './router.js';
import { randomId, shortNodeId, signText, verifyIdentity, verifyText } from './crypto.js';

export class PayamNetwork {
  constructor({ identity, name = '', conv, onEvent }) {
    this.identity = identity;
    this.name = name;
    this.conv = conv;
    this.onEvent = typeof onEvent === 'function' ? onEvent : () => {};
    this.router = new MeshRouter({ selfId: identity.id });
    this.links = new Map();
    this.peers = new Map();
    this.pending = [];
    this.queue = Promise.resolve();
    this.closed = false;
  }

  emit(type, detail = {}) {
    try { this.onEvent({ type, ...detail }); } catch (err) { console.warn('network event handler', err); }
  }

  enqueue(task) {
    this.queue = this.queue.then(task).catch(err => {
      console.warn('network queue error', err);
    });
    return this.queue;
  }

  attachLink(link) {
    if (!link) return;
    if (this.closed) { link.close(); return; }
    const ctx = { id: link.id, link, peerId: null, verified: false, closed: false, helloSent: false };
    this.links.set(link.id, ctx);
    link.onData(raw => this.enqueue(() => this.handleRaw(ctx, raw)));
    link.onClose(() => this.enqueue(() => this.handleLinkClosed(ctx)));
    this.enqueue(() => this.sendHelloToLink(ctx));
    this.emit('links', { count: this.openLinks().length });
  }

  openLinks() {
    return [...this.links.values()].filter(ctx => !ctx.closed);
  }

  async createSignedEnvelope(kind, { to = '*', payload = {}, id, ts, ttl = MAX_TTL, hops = 0 } = {}) {
    const envelope = createEnvelope({
      kind,
      conv: this.conv,
      from: this.identity.id,
      to,
      payload,
      id,
      ts,
      ttl,
      hops
    });
    envelope.sig = await signText(this.identity.privateJwk, envelopeSigningText(envelope));
    return envelope;
  }

  async buildHelloEnvelope() {
    const envelope = await this.createSignedEnvelope('hello', {
      to: '*',
      payload: helloPayload(this.identity, this.name, PROTOCOL_VERSION)
    });
    this.router.remember(envelope.id);
    return envelope;
  }

  async sendHelloToLink(ctx) {
    if (ctx.closed || ctx.helloSent) return;
    ctx.helloSent = true;
    const envelope = await this.buildHelloEnvelope();
    if (!ctx.closed) ctx.link.send(JSON.stringify(envelope));
  }

  async broadcastHello() {
    if (this.closed) return;
    const envelope = await this.buildHelloEnvelope();
    await this.sendEnvelope(envelope);
  }

  async sendEnvelope(envelope, excludeLinkId = null) {
    if (!envelope) return 0;
    if (!this.closed) this.router.remember(envelope.id);
    const raw = JSON.stringify(envelope);
    let count = 0;
    for (const ctx of this.links.values()) {
      if (ctx.closed || ctx.link.id === excludeLinkId) continue;
      if (ctx.link.send(raw)) count += 1;
    }
    return count;
  }

  async forwardEnvelope(envelope, excludeLinkId) {
    return this.sendEnvelope(envelope, excludeLinkId);
  }

  async sendAck(ids) {
    if (!ids || !ids.length) return null;
    const envelope = await this.createSignedEnvelope('ack', { to: '*', payload: createAckPayload(ids) });
    await this.sendEnvelope(envelope);
    return envelope;
  }

  async sendSyncRequest(to, ids) {
    const envelope = await this.createSignedEnvelope('sync-req', { to: to || '*', payload: createSyncRequestPayload(ids) });
    await this.sendEnvelope(envelope);
    return envelope;
  }

  async sendSyncResponse(to, envelopes) {
    const envelope = await this.createSignedEnvelope('sync-resp', { to: to || '*', payload: createSyncResponsePayload(envelopes) });
    await this.sendEnvelope(envelope);
    return envelope;
  }

  bufferPending(ctx, raw, from) {
    if (this.pending.length >= 140) this.pending.shift();
    this.pending.push({ ctx, raw, from, ts: Date.now() });
  }

  async handleRaw(ctx, raw) {
    if (ctx.closed || this.closed) return;
    let envelope;
    try {
      envelope = JSON.parse(raw);
    } catch (err) {
      return;
    }
    const validity = validateEnvelope(envelope);
    if (!validity.ok) {
      this.emit('log', { level: 'warn', text: `Invalid envelope (${validity.error})` });
      return;
    }
    if (envelope.conv !== this.conv) return;
    if (envelope.from === this.identity.id) return;
    if (envelope.kind === 'hello') {
      await this.handleHello(ctx, envelope);
      return;
    }
    const peer = this.peers.get(envelope.from);
    if (!peer || !peer.publicJwk) {
      this.bufferPending(ctx, raw, envelope.from);
      return;
    }
    const valid = await verifyText(peer.publicJwk, envelopeSigningText(envelope), envelope.sig);
    if (!valid) {
      this.emit('log', { level: 'warn', text: `Bad signature from ${shortNodeId(envelope.from)}` });
      return;
    }
    const outcome = this.router.handle(envelope);
    if (outcome.duplicate) return;
    if (outcome.deliver) await this.deliverEnvelope(envelope, ctx);
    if (outcome.forward && outcome.envelope) await this.forwardEnvelope(outcome.envelope, ctx.link.id);
  }

  async handleHello(ctx, envelope) {
    if (ctx.closed) return;
    const payload = envelope.payload || {};
    if (payload.proto !== PROTOCOL_VERSION || !payload.publicJwk) {
      this.emit('log', { level: 'warn', text: 'Hello with unsupported protocol' });
      return;
    }
    const idOk = await verifyIdentity({ id: envelope.from, publicJwk: payload.publicJwk });
    if (!idOk) {
      this.emit('log', { level: 'warn', text: 'Hello identity mismatch' });
      return;
    }
    const sigOk = await verifyText(payload.publicJwk, envelopeSigningText(envelope), envelope.sig);
    if (!sigOk) {
      this.emit('log', { level: 'warn', text: 'Hello bad signature' });
      return;
    }
    const direct = Number(envelope.hops || 0) === 0;
    if (direct) {
      if (ctx.peerId && ctx.peerId !== envelope.from) {
        this.emit('log', { level: 'warn', text: 'Link identity changed' });
        return;
      }
      ctx.peerId = envelope.from;
      ctx.verified = true;
      ctx.link.remoteId = envelope.from;
    }
    const existing = this.peers.get(envelope.from);
    const peer = {
      id: envelope.from,
      shortId: shortNodeId(envelope.from),
      name: String(payload.name || '').slice(0, 40) || shortNodeId(envelope.from),
      publicJwk: payload.publicJwk,
      online: true,
      lastSeen: Date.now(),
      transport: direct ? ctx.link.transport : (existing && existing.transport) || 'relay',
      hops: Number(envelope.hops) || 0,
      directLinkId: direct ? ctx.link.id : (existing && existing.directLinkId) || null
    };
    this.peers.set(envelope.from, peer);

    const outcome = this.router.handle(envelope);
    if (outcome.forward && outcome.envelope) await this.forwardEnvelope(outcome.envelope, ctx.link.id);

    if (!existing || !existing.online || existing.name !== peer.name || existing.directLinkId !== peer.directLinkId) {
      this.emit('peer', { peer: { ...peer } });
    }
    this.emit('links', { count: this.openLinks().length });
    await this.replayPending(peer.id);
  }

  async replayPending(peerId) {
    const matching = this.pending.filter(item => item.from === peerId);
    if (!matching.length) return;
    this.pending = this.pending.filter(item => item.from !== peerId);
    for (const item of matching) {
      if (item.ctx.closed) continue;
      await this.handleRaw(item.ctx, item.raw);
    }
  }

  async deliverEnvelope(envelope, ctx) {
    switch (envelope.kind) {
      case 'msg':
        this.emit('message', { envelope, from: envelope.from, peer: this.publicPeer(envelope.from) });
        break;
      case 'ack':
        this.emit('ack', { ids: Array.isArray(envelope.payload.ids) ? envelope.payload.ids : [], from: envelope.from });
        break;
      case 'sync-req':
        this.emit('sync-request', { ids: Array.isArray(envelope.payload.ids) ? envelope.payload.ids : [], from: envelope.from });
        break;
      case 'sync-resp':
        this.emit('sync-response', { envelopes: Array.isArray(envelope.payload.envelopes) ? envelope.payload.envelopes : [], from: envelope.from });
        break;
      case 'bye': {
        const target = envelope.payload && envelope.payload.peerId ? envelope.payload.peerId : envelope.from;
        this.markOffline(target);
        break;
      }
      default:
        break;
    }
  }

  publicPeer(peerId) {
    const peer = this.peers.get(peerId);
    return peer ? { ...peer } : { id: peerId, shortId: shortNodeId(peerId), name: shortNodeId(peerId), online: false, transport: 'relay', hops: 0 };
  }

  markOffline(peerId) {
    const peer = this.peers.get(peerId);
    if (peer && peer.online) {
      peer.online = false;
      this.emit('peer-offline', { peerId, peer: { ...peer } });
    }
  }

  async handleLinkClosed(ctx) {
    if (ctx.closed) return;
    ctx.closed = true;
    this.links.delete(ctx.id);
    if (ctx.peerId) {
      const stillDirect = [...this.links.values()].some(other => !other.closed && other.peerId === ctx.peerId);
      if (!stillDirect) {
        try {
          if (!this.closed) {
            const bye = await this.createSignedEnvelope('bye', { to: '*', payload: createByePayload(ctx.peerId) });
            await this.sendEnvelope(bye);
          }
        } catch (err) { /* ignore */ }
        this.markOffline(ctx.peerId);
      }
    }
    if (!this.openLinks().length) {
      for (const peer of this.peers.values()) {
        if (peer.online) {
          peer.online = false;
          this.emit('peer-offline', { peerId: peer.id, peer: { ...peer } });
        }
      }
    }
    this.emit('links', { count: this.openLinks().length });
  }

  getPeers() {
    return [...this.peers.values()].map(peer => ({ ...peer })).sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return a.name.localeCompare(b.name);
    });
  }

  onlinePeers() {
    return [...this.peers.values()].filter(peer => peer.online);
  }

  stop() {
    if (this.closed) return;
    this.closed = true;
    for (const ctx of this.links.values()) {
      ctx.closed = true;
      try { ctx.link.close(); } catch (err) { /* ignore */ }
    }
    this.links.clear();
    this.peers.clear();
    this.pending = [];
    this.emit('links', { count: 0 });
  }
}

export function newPeerMessageId() {
  return randomId('msg', 10);
}

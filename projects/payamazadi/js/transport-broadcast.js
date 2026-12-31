/* Payamazadi — same-origin tab transport using BroadcastChannel */

import { BaseLink } from './link.js';

export class BroadcastTransport {
  constructor({ convId, selfId, name, onLink, onLog }) {
    this.convId = convId;
    this.selfId = selfId;
    this.name = name || '';
    this.onLink = onLink || (() => {});
    this.onLog = onLog || (() => {});
    this.channel = null;
    this.links = new Map();
    this.started = false;
    this._onPageHide = () => this.sayBye();
  }

  start() {
    if (this.started) return true;
    if (typeof BroadcastChannel !== 'function') return false;
    this.started = true;
    this.channel = new BroadcastChannel(`payam-v1:${this.convId}`);
    this.channel.onmessage = event => this.handle(event.data);
    if (typeof window !== 'undefined') {
      window.addEventListener('pagehide', this._onPageHide);
      window.addEventListener('beforeunload', this._onPageHide);
    }
    this.announce('hi');
    // Give already-open tabs a moment to reply, then re-announce once for slow tabs.
    this.timer = setTimeout(() => { if (this.started) this.announce('hi'); }, 350);
    return true;
  }

  announce(type) {
    if (!this.channel) return;
    try {
      this.channel.postMessage({ t: type, conv: this.convId, from: this.selfId, name: this.name });
    } catch (err) { /* ignore */ }
  }

  sayBye() {
    if (!this.channel) return;
    try {
      this.channel.postMessage({ t: 'bye', conv: this.convId, from: this.selfId });
    } catch (err) { /* ignore */ }
  }

  handle(msg) {
    if (!msg || typeof msg !== 'object' || msg.conv !== this.convId) return;
    if (msg.from === this.selfId) return;
    if (msg.t === 'hi') {
      this.ensureLink(msg.from, msg.name);
      this.announce('hi-ack');
      return;
    }
    if (msg.t === 'hi-ack' || msg.t === 'presence') {
      this.ensureLink(msg.from, msg.name);
      return;
    }
    if (msg.t === 'bye') {
      const link = this.links.get(msg.from);
      if (link) {
        this.links.delete(msg.from);
        link._closed();
      }
      return;
    }
    if (msg.t === 'data') {
      if (msg.to && msg.to !== this.selfId && msg.to !== '*') return;
      if (typeof msg.from !== 'string') return;
      let link = this.links.get(msg.from);
      if (!link) link = this.ensureLink(msg.from, msg.name || '');
      if (link && typeof msg.data === 'string') link._data(msg.data);
    }
  }

  ensureLink(peerId, name) {
    if (!peerId || peerId === this.selfId) return null;
    if (this.links.has(peerId)) return this.links.get(peerId);
    const convId = this.convId;
    const channel = this.channel;
    const link = new BaseLink({
      id: `local:${peerId}`,
      transport: 'local',
      remoteId: peerId,
      meta: { name: name || '' },
      sendFn: raw => {
        if (!channel) return false;
        try {
          channel.postMessage({ t: 'data', conv: convId, from: this.selfId, to: peerId, data: raw });
          return true;
        } catch (err) {
          return false;
        }
      },
      closeFn: () => {
        if (!this.channel) return;
        // Closing one peer link does not close the shared tab channel.
      }
    });
    this.links.set(peerId, link);
    this.onLink(link);
    return link;
  }

  stop() {
    if (!this.started) return;
    this.started = false;
    clearTimeout(this.timer);
    this.sayBye();
    for (const link of this.links.values()) link._closed();
    this.links.clear();
    if (typeof window !== 'undefined') {
      window.removeEventListener('pagehide', this._onPageHide);
      window.removeEventListener('beforeunload', this._onPageHide);
    }
    if (this.channel) {
      try { this.channel.close(); } catch (err) { /* ignore */ }
      this.channel = null;
    }
  }
}

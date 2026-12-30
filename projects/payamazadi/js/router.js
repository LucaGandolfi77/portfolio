/* Payamazadi — mesh router: dedupe, local delivery and bounded relay */

import { MAX_TTL, SEEN_LIMIT } from './config.js';

export class MeshRouter {
  constructor(options = {}) {
    this.selfId = options.selfId || '';
    this.maxSeen = options.maxSeen || SEEN_LIMIT;
    this.seen = new Set();
    this.order = [];
  }

  hasSeen(id) {
    return this.seen.has(id);
  }

  remember(id) {
    if (!id || this.seen.has(id)) return;
    this.seen.add(id);
    this.order.push(id);
    while (this.order.length > this.maxSeen) {
      const old = this.order.shift();
      this.seen.delete(old);
    }
  }

  /* Returns { duplicate, deliver, forward, envelope }. `envelope` has the
     decremented TTL and incremented hop count when forwarding; ttl/hops are
     outside the signed payload, so relays do not invalidate signatures. */
  handle(envelope, incomingFromSelf = false) {
    if (!envelope || !envelope.id) return { duplicate: false, deliver: false, forward: false, envelope: null };
    if (this.seen.has(envelope.id)) return { duplicate: true, deliver: false, forward: false, envelope: null };
    this.remember(envelope.id);

    const fromSelf = incomingFromSelf || envelope.from === this.selfId;
    const deliver = !fromSelf && (envelope.to === '*' || envelope.to === this.selfId);
    const ttl = Number.isInteger(envelope.ttl) ? envelope.ttl : MAX_TTL;
    const hops = Number.isInteger(envelope.hops) ? envelope.hops : 0;
    const broadcast = envelope.to === '*';
    let forward = false;
    let out = envelope;

    if (!fromSelf && ttl > 1 && (broadcast || envelope.to !== this.selfId)) {
      forward = true;
      out = { ...envelope, ttl: ttl - 1, hops: hops + 1 };
    }
    return { duplicate: false, deliver, forward, envelope: out };
  }

  reset() {
    this.seen.clear();
    this.order = [];
  }
}

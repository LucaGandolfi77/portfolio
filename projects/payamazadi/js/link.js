/* Payamazadi — transport link primitive (one 1:1 channel to a remote transport endpoint) */

export class BaseLink {
  constructor({ id, transport, remoteId = null, meta = {}, sendFn, closeFn }) {
    this.id = id;
    this.transport = transport;
    this.remoteId = remoteId;
    this.meta = meta;
    this._send = sendFn;
    this._closeFn = closeFn;
    this._dataHandlers = [];
    this._closeHandlers = [];
    this.closed = false;
  }

  onData(handler) {
    if (typeof handler === 'function') {
      this._dataHandlers.push(handler);
      if (this._buffered && this._buffered.length) {
        const pending = this._buffered.splice(0);
        for (const item of pending) handler(item);
      }
    }
    return this;
  }

  onClose(handler) {
    if (typeof handler === 'function') {
      this._closeHandlers.push(handler);
      if (this.closed) handler();
    }
    return this;
  }

  send(raw) {
    if (this.closed) return false;
    try {
      return this._send(raw) !== false;
    } catch (err) {
      return false;
    }
  }

  close() {
    if (this.closed) return;
    try { this._closeFn && this._closeFn(); } catch (err) { /* ignore */ }
    this._closed();
  }

  _data(raw) {
    if (this.closed) return;
    if (!this._dataHandlers.length) {
      this._buffered = this._buffered || [];
      if (this._buffered.length < 80) this._buffered.push(raw);
      return;
    }
    for (const handler of [...this._dataHandlers]) {
      try { handler(raw); } catch (err) { console.warn('link data handler', err); }
    }
  }

  _closed() {
    if (this.closed) return;
    this.closed = true;
    for (const handler of [...this._closeHandlers]) {
      try { handler(); } catch (err) { console.warn('link close handler', err); }
    }
  }
}

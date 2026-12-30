/* Payamazadi — IndexedDB persistence with an in-memory fallback */

import { HISTORY_LIMIT, normalizeSettings } from './config.js';
import { sortMessages } from './sync.js';

const DB_NAME = 'payamazadi';
const DB_VERSION = 1;

function createMemoryBackend() {
  const kv = new Map();
  const conversations = new Map();
  const messages = new Map();
  const peers = new Map();
  return {
    async getKV(key) { return kv.get(key) ?? null; },
    async setKV(key, value) { if (value === undefined) kv.delete(key); else kv.set(key, value); },
    async deleteKV(key) { kv.delete(key); },
    async listConversations() { return [...conversations.values()]; },
    async putConversation(conv) { conversations.set(conv.id, conv); },
    async deleteConversation(id) { conversations.delete(id); },
    async listMessages(convId) { return [...messages.values()].filter(m => m.conv === convId); },
    async getAllMessages() { return [...messages.values()]; },
    async putMessage(message) { messages.set(message.id, message); },
    async putMessages(list) { for (const m of list) messages.set(m.id, m); },
    async deleteMessage(id) { messages.delete(id); },
    async clearConversationMessages(convId) {
      for (const [id, m] of [...messages]) if (m.conv === convId) messages.delete(id);
    },
    async listPeers() { return [...peers.values()]; },
    async putPeer(peer) { peers.set(peer.id, peer); },
    async clearAll() { kv.clear(); conversations.clear(); messages.clear(); peers.clear(); }
  };
}

function requestPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
    tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
  });
}

function openIDB() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    let request;
    try {
      request = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err);
      return;
    }
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('conversations')) db.createObjectStore('conversations', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('messages')) {
        const store = db.createObjectStore('messages', { keyPath: 'id' });
        store.createIndex('conv', 'conv', { unique: false });
      }
      if (!db.objectStoreNames.contains('peers')) db.createObjectStore('peers', { keyPath: 'id' });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('IndexedDB open failed'));
    request.onblocked = () => reject(new Error('IndexedDB blocked'));
  });
}

function createIdbBackend(db) {
  const store = name => db.transaction(name, 'readonly').objectStore(name);
  return {
    async getKV(key) {
      const tx = db.transaction('kv', 'readonly');
      const value = await requestPromise(tx.objectStore('kv').get(key));
      return value ?? null;
    },
    async setKV(key, value) {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').put(value, key);
      await txDone(tx);
    },
    async deleteKV(key) {
      const tx = db.transaction('kv', 'readwrite');
      tx.objectStore('kv').delete(key);
      await txDone(tx);
    },
    async listConversations() {
      const tx = db.transaction('conversations', 'readonly');
      return requestPromise(tx.objectStore('conversations').getAll());
    },
    async putConversation(conv) {
      const tx = db.transaction('conversations', 'readwrite');
      tx.objectStore('conversations').put(conv);
      await txDone(tx);
    },
    async deleteConversation(id) {
      const tx = db.transaction('conversations', 'readwrite');
      tx.objectStore('conversations').delete(id);
      await txDone(tx);
    },
    async listMessages(convId) {
      const tx = db.transaction('messages', 'readonly');
      const index = tx.objectStore('messages').index('conv');
      return requestPromise(index.getAll(convId));
    },
    async getAllMessages() {
      const tx = db.transaction('messages', 'readonly');
      return requestPromise(tx.objectStore('messages').getAll());
    },
    async putMessage(message) {
      const tx = db.transaction('messages', 'readwrite');
      tx.objectStore('messages').put(message);
      await txDone(tx);
    },
    async putMessages(list) {
      if (!list.length) return;
      const tx = db.transaction('messages', 'readwrite');
      const os = tx.objectStore('messages');
      for (const message of list) os.put(message);
      await txDone(tx);
    },
    async deleteMessage(id) {
      const tx = db.transaction('messages', 'readwrite');
      tx.objectStore('messages').delete(id);
      await txDone(tx);
    },
    async clearConversationMessages(convId) {
      const tx = db.transaction('messages', 'readwrite');
      const os = tx.objectStore('messages');
      const index = os.index('conv');
      const keys = await requestPromise(index.getAllKeys(convId));
      for (const key of keys) os.delete(key);
      await txDone(tx);
    },
    async listPeers() {
      const tx = db.transaction('peers', 'readonly');
      return requestPromise(tx.objectStore('peers').getAll());
    },
    async putPeer(peer) {
      const tx = db.transaction('peers', 'readwrite');
      tx.objectStore('peers').put(peer);
      await txDone(tx);
    },
    async clearAll() {
      const tx = db.transaction(['kv', 'conversations', 'messages', 'peers'], 'readwrite');
      for (const name of ['kv', 'conversations', 'messages', 'peers']) tx.objectStore(name).clear();
      await txDone(tx);
    }
  };
}

export function validateBackup(raw) {
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'shape', data: null };
  if (raw.app !== 'payamazadi' || raw.version !== 1) return { ok: false, error: 'version', data: null };
  if (!Array.isArray(raw.conversations) || !Array.isArray(raw.messages)) return { ok: false, error: 'arrays', data: null };
  const conversations = [];
  for (const conv of raw.conversations) {
    if (!conv || typeof conv !== 'object' || typeof conv.id !== 'string' || !conv.id) continue;
    conversations.push({
      id: conv.id.slice(0, 120),
      kind: ['room', 'direct', 'local'].includes(conv.kind) ? conv.kind : 'room',
      title: String(conv.title || '').slice(0, 80),
      role: conv.role === 'create' ? 'create' : (conv.role === 'join' ? 'join' : ''),
      createdAt: Number.isFinite(Number(conv.createdAt)) ? Number(conv.createdAt) : Date.now(),
      lastTs: Number.isFinite(Number(conv.lastTs)) ? Number(conv.lastTs) : 0,
      unread: Number.isFinite(Number(conv.unread)) ? Math.max(0, Math.round(Number(conv.unread))) : 0
    });
  }
  const messages = [];
  for (const msg of raw.messages) {
    if (!msg || typeof msg !== 'object' || typeof msg.id !== 'string' || !msg.id || typeof msg.conv !== 'string') continue;
    messages.push({ ...msg, id: msg.id.slice(0, 80), conv: msg.conv.slice(0, 120) });
  }
  const settings = raw.settings ? normalizeSettings(raw.settings) : null;
  const identity = raw.identity && typeof raw.identity === 'object' && raw.identity.id && raw.identity.publicJwk && raw.identity.privateJwk
    ? raw.identity
    : null;
  return { ok: true, error: '', data: { identity, settings, conversations, messages } };
}

export const Store = {
  backend: createMemoryBackend(),
  persistent: false,
  initialized: false,

  async init() {
    if (this.initialized) return { persistent: this.persistent };
    this.initialized = true;
    try {
      const db = await openIDB();
      this.backend = createIdbBackend(db);
      this.persistent = true;
    } catch (err) {
      console.warn('Payamazadi: IndexedDB unavailable, using memory store', err);
      this.backend = createMemoryBackend();
      this.persistent = false;
    }
    return { persistent: this.persistent };
  },

  async loadIdentity() { return this.backend.getKV('identity'); },
  async saveIdentity(identity) { await this.backend.setKV('identity', identity); },
  async loadSettings() { return normalizeSettings(await this.backend.getKV('settings') || {}); },
  async saveSettings(settings) { await this.backend.setKV('settings', normalizeSettings(settings)); },
  async saveE2eeMap(map) { await this.backend.setKV('e2ee-map', map || {}); },
  async loadE2eeMap() { return (await this.backend.getKV('e2ee-map')) || {}; },

  async listConversations() {
    const list = await this.backend.listConversations();
    return list.sort((a, b) => (Number(b.lastTs) || 0) - (Number(a.lastTs) || 0));
  },
  async getConversation(id) {
    const list = await this.backend.listConversations();
    return list.find(conv => conv.id === id) || null;
  },
  async putConversation(conv) { await this.backend.putConversation(conv); },
  async deleteConversation(id) {
    await this.backend.clearConversationMessages(id);
    await this.backend.deleteConversation(id);
  },

  async listMessages(convId, limit = HISTORY_LIMIT) {
    const messages = sortMessages(await this.backend.listMessages(convId));
    return messages.length > limit ? messages.slice(messages.length - limit) : messages;
  },
  async getAllMessages() { return this.backend.getAllMessages(); },
  async putMessage(message) { await this.backend.putMessage(message); },
  async putMessages(list) { await this.backend.putMessages(Array.isArray(list) ? list : []); },
  async deleteMessage(id) { await this.backend.deleteMessage(id); },
  async clearConversationMessages(convId) { await this.backend.clearConversationMessages(convId); },

  async listPeers() { return this.backend.listPeers(); },
  async putPeer(peer) { await this.backend.putPeer(peer); },

  async exportBackup() {
    const [identity, settings, e2eeMap, conversations, messages] = await Promise.all([
      this.loadIdentity(),
      this.loadSettings(),
      this.loadE2eeMap(),
      this.backend.listConversations(),
      this.backend.getAllMessages()
    ]);
    return {
      app: 'payamazadi',
      version: 1,
      exportedAt: new Date().toISOString(),
      identity,
      settings,
      e2eeMap,
      conversations,
      messages
    };
  },

  async importBackup(raw) {
    const result = validateBackup(raw);
    if (!result.ok) throw new Error('Invalid backup');
    await this.backend.clearAll();
    if (result.data.identity) await this.backend.setKV('identity', result.data.identity);
    if (result.data.settings) await this.backend.setKV('settings', result.data.settings);
    if (raw.e2eeMap && typeof raw.e2eeMap === 'object') await this.backend.setKV('e2ee-map', raw.e2eeMap);
    for (const conv of result.data.conversations) await this.backend.putConversation(conv);
    await this.backend.putMessages(result.data.messages);
    return { conversations: result.data.conversations.length, messages: result.data.messages.length };
  },

  async clearAll() {
    await this.backend.clearAll();
  }
};

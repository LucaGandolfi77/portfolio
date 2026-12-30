/* Python Lab — persistent local memory.
   Pure schema helpers are exported for Node tests; MemoryStore uses IndexedDB
   in the browser. Everything stays on the device. */
(function (root, factory) {
  var core = root.PyLabCore;
  if (typeof module === 'object' && module.exports) core = require('./core.js');
  var api = factory(core);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PyLabMemory = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (Core) {
  'use strict';

  var DB_NAME = 'pylab-memory';
  var DB_VERSION = 1;
  var EXPORT_SCHEMA = 'pylab.memory.v1';
  var APP_VERSION = '0.1.0';
  var MAX_FILE_BYTES = 2 * 1024 * 1024;
  var MAX_TOTAL_BYTES = 20 * 1024 * 1024;
  var MAX_SNIPPET_BYTES = 200 * 1024;
  var MAX_SNIPPETS = 500;
  var MAX_HISTORY = 200;
  var MAX_HISTORY_ITEM = 20000;
  var MAX_PACKAGES = 100;
  var LEGACY_KEYS = ['py_hist', 'pkgs_user'];

  var DEFAULT_SETTINGS = {
    selectedFile: 'main.py',
    mobileView: 'editor',
    examplesSeeded: false,
    workspaceSeeded: false
  };

  function utf8Bytes(text) {
    if (typeof TextEncoder !== 'undefined') return new TextEncoder().encode(String(text)).length;
    return unescape(encodeURIComponent(String(text))).length;
  }

  function base64Bytes(b64) {
    var s = String(b64).replace(/\s+/g, '');
    if (!s) return 0;
    var padding = s.endsWith('==') ? 2 : s.endsWith('=') ? 1 : 0;
    return Math.max(0, Math.floor(s.length * 3 / 4) - padding);
  }

  function validateFile(file) {
    if (!file || typeof file !== 'object') return { ok: false, error: 'invalid-file' };
    var p = Core.normalizeWorkspacePath(file.path);
    if (!p) return { ok: false, error: 'invalid-path' };
    var encoding = file.encoding === 'base64' ? 'base64' : 'utf8';
    if (typeof file.data !== 'string') return { ok: false, error: 'invalid-data' };
    if (encoding === 'base64' && !/^[A-Za-z0-9+/=\s]*$/.test(file.data)) return { ok: false, error: 'invalid-base64' };
    var size = encoding === 'base64' ? base64Bytes(file.data) : utf8Bytes(file.data);
    if (size > MAX_FILE_BYTES) return { ok: false, error: 'file-too-large' };
    return {
      ok: true,
      file: {
        path: p,
        encoding: encoding,
        data: file.data,
        size: size,
        updatedAt: Number(file.updatedAt) || Date.now()
      }
    };
  }

  function validateFiles(files) {
    var out = [];
    var errors = [];
    var total = 0;
    var seen = {};
    (Array.isArray(files) ? files : []).forEach(function (raw) {
      var res = validateFile(raw);
      if (!res.ok) { errors.push({ path: raw && raw.path, error: res.error }); return; }
      if (seen[res.file.path]) return;
      seen[res.file.path] = true;
      total += res.file.size;
      out.push(res.file);
    });
    if (total > MAX_TOTAL_BYTES) return { ok: false, errors: errors.concat([{ path: null, error: 'memory-full' }]), files: [], total: total };
    return { ok: true, errors: errors, files: out, total: total };
  }

  function validateSnippet(raw, fallbackId) {
    if (!raw || typeof raw !== 'object') return null;
    var title = String(raw.title == null ? '' : raw.title).trim().slice(0, 120);
    if (!title) title = 'Snippet';
    var code = String(raw.code == null ? '' : raw.code);
    if (utf8Bytes(code) > MAX_SNIPPET_BYTES) return null;
    var note = String(raw.note == null ? '' : raw.note).trim().slice(0, 500);
    var id = String(raw.id || fallbackId || '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, 64);
    if (!id) id = makeId('snip');
    var now = Date.now();
    return {
      id: id,
      title: title,
      note: note,
      code: code,
      createdAt: Number(raw.createdAt) || now,
      updatedAt: Number(raw.updatedAt) || now
    };
  }

  function makeId(prefix) {
    return (prefix || 'id') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function cleanHistory(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    for (var i = 0; i < list.length; i += 1) {
      if (typeof list[i] !== 'string') continue;
      var item = list[i];
      if (!item.trim() || item.length > MAX_HISTORY_ITEM) continue;
      if (out[out.length - 1] === item) continue;
      out.push(item);
    }
    return out.slice(-MAX_HISTORY);
  }

  function cleanPackages(list) {
    if (!Array.isArray(list)) return [];
    var out = [];
    var seen = {};
    for (var i = 0; i < list.length; i += 1) {
      if (typeof list[i] !== 'string') continue;
      var spec = list[i].trim().slice(0, 160);
      if (!spec || !/^[A-Za-z0-9][A-Za-z0-9._-]*(\s*(?:==|>=|<=|~=|!=|>|<)\s*[^\s,;]+)?$/.test(spec)) continue;
      var key = Core.normalizeName(Core.parsePkgSpec(spec).name);
      if (seen[key]) continue;
      seen[key] = true;
      out.push(spec);
      if (out.length >= MAX_PACKAGES) break;
    }
    return out;
  }

  function cleanSettings(raw) {
    var out = Object.assign({}, DEFAULT_SETTINGS);
    if (!raw || typeof raw !== 'object') return out;
    if (typeof raw.selectedFile === 'string') {
      var p = Core.normalizeWorkspacePath(raw.selectedFile);
      if (p) out.selectedFile = p;
    }
    if (raw.mobileView === 'console' || raw.mobileView === 'editor') out.mobileView = raw.mobileView;
    out.examplesSeeded = !!raw.examplesSeeded;
    out.workspaceSeeded = !!raw.workspaceSeeded;
    return out;
  }

  function fileFromText(path, text, updatedAt) {
    var p = Core.normalizeWorkspacePath(path);
    if (!p) throw new Error('Invalid workspace path: ' + path);
    var data = String(text == null ? '' : text);
    return {
      path: p,
      encoding: 'utf8',
      data: data,
      size: utf8Bytes(data),
      updatedAt: Number(updatedAt) || Date.now()
    };
  }

  function fileText(file) {
    if (!file) return '';
    if (file.encoding === 'base64') return '';
    return String(file.data == null ? '' : file.data);
  }

  function createExportPayload(state) {
    var s = state || {};
    var files = (s.files || []).map(function (f) {
      return { path: f.path, encoding: f.encoding === 'base64' ? 'base64' : 'utf8', data: String(f.data || ''), updatedAt: f.updatedAt };
    });
    var snippets = (s.snippets || []).map(function (sn) {
      return { id: sn.id, title: sn.title, note: sn.note || '', code: sn.code || '', createdAt: sn.createdAt, updatedAt: sn.updatedAt };
    });
    return {
      schema: EXPORT_SCHEMA,
      exportedAt: new Date().toISOString(),
      appVersion: APP_VERSION,
      files: files,
      snippets: snippets,
      history: cleanHistory(s.history),
      packages: cleanPackages(s.packages),
      settings: cleanSettings(s.settings)
    };
  }

  function validateImportPayload(raw) {
    var errors = [];
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return { ok: false, errors: ['not-an-object'], data: null };
    }
    if (raw.schema !== EXPORT_SCHEMA) errors.push('unsupported-schema');
    var fileCheck = validateFiles(raw.files || []);
    if (!fileCheck.ok) errors.push('memory-full');
    fileCheck.errors.forEach(function (e) { if (e.error) errors.push(e.error + (e.path ? ':' + e.path : '')); });

    var snippets = [];
    var seenIds = {};
    (Array.isArray(raw.snippets) ? raw.snippets : []).forEach(function (item) {
      var sn = validateSnippet(item);
      if (!sn) { errors.push('invalid-snippet'); return; }
      if (seenIds[sn.id]) sn.id = makeId('snip');
      seenIds[sn.id] = true;
      if (snippets.length < MAX_SNIPPETS) snippets.push(sn);
    });

    var packages = cleanPackages(raw.packages || []);
    var history = cleanHistory(raw.history || []);
    var settings = cleanSettings(raw.settings || {});

    if (errors.length) return { ok: false, errors: errors, data: null };
    return {
      ok: true,
      errors: [],
      data: {
        files: fileCheck.files,
        snippets: snippets,
        history: history,
        packages: packages,
        settings: settings
      }
    };
  }

  function req(request) {
    return new Promise(function (resolve, reject) {
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error || new Error('IndexedDB request failed')); };
    });
  }

  function done(tx) {
    return new Promise(function (resolve, reject) {
      tx.oncomplete = function () { resolve(); };
      tx.onerror = function () { reject(tx.error || new Error('IndexedDB transaction failed')); };
      tx.onabort = function () { reject(tx.error || new Error('IndexedDB transaction aborted')); };
    });
  }

  function MemoryStore() {
    this._db = null;
    this._opening = null;
  }

  MemoryStore.prototype.open = function () {
    if (this._db) return Promise.resolve(this._db);
    if (this._opening) return this._opening;
    var self = this;
    this._opening = new Promise(function (resolve, reject) {
      if (typeof indexedDB === 'undefined') { reject(new Error('IndexedDB unavailable')); return; }
      var request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = function () {
        var db = request.result;
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'path' });
        if (!db.objectStoreNames.contains('snippets')) db.createObjectStore('snippets', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv', { keyPath: 'key' });
      };
      request.onsuccess = function () {
        self._db = request.result;
        self._db.onversionchange = function () { self._db.close(); self._db = null; };
        resolve(self._db);
      };
      request.onerror = function () { reject(request.error || new Error('IndexedDB open failed')); };
      request.onblocked = function () { reject(new Error('IndexedDB blocked')); };
    }).catch(function (err) {
      self._opening = null;
      throw err;
    });
    return this._opening;
  };

  MemoryStore.prototype._getAll = async function (storeName) {
    var db = await this.open();
    var tx = db.transaction(storeName, 'readonly');
    return req(tx.objectStore(storeName).getAll());
  };

  MemoryStore.prototype._getKV = async function (key, fallback) {
    var db = await this.open();
    var tx = db.transaction('kv', 'readonly');
    var row = await req(tx.objectStore('kv').get(key));
    return row && Object.prototype.hasOwnProperty.call(row, 'value') ? row.value : fallback;
  };

  MemoryStore.prototype.getFiles = function () {
    return this._getAll('files').then(function (rows) {
      return rows.sort(function (a, b) { return a.path.localeCompare(b.path); });
    });
  };

  MemoryStore.prototype.getSnippets = function () {
    return this._getAll('snippets').then(function (rows) {
      return rows.sort(function (a, b) { return (b.updatedAt || 0) - (a.updatedAt || 0); });
    });
  };

  MemoryStore.prototype.getKV = function (key, fallback) {
    return this._getKV(key, fallback);
  };

  MemoryStore.prototype.setKV = async function (key, value) {
    var db = await this.open();
    var tx = db.transaction('kv', 'readwrite');
    tx.objectStore('kv').put({ key: key, value: value });
    await done(tx);
  };

  MemoryStore.prototype.putFile = async function (raw) {
    var res = validateFile(raw);
    if (!res.ok) throw new Error(res.error || 'invalid-file');
    var db = await this.open();
    var tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').put(res.file);
    await done(tx);
    return res.file;
  };

  MemoryStore.prototype.replaceFiles = async function (rawFiles) {
    var check = validateFiles(rawFiles);
    if (!check.ok) {
      var err = new Error(check.errors.length && check.errors[check.errors.length - 1].error === 'memory-full' ? 'memory-full' : 'invalid-files');
      err.details = check.errors;
      throw err;
    }
    var db = await this.open();
    var tx = db.transaction('files', 'readwrite');
    var store = tx.objectStore('files');
    store.clear();
    check.files.forEach(function (f) { store.put(f); });
    await done(tx);
    return check.files;
  };

  MemoryStore.prototype.deleteFile = async function (p) {
    var db = await this.open();
    var tx = db.transaction('files', 'readwrite');
    tx.objectStore('files').delete(p);
    await done(tx);
  };

  MemoryStore.prototype.putSnippet = async function (raw) {
    var sn = validateSnippet(raw);
    if (!sn) throw new Error('invalid-snippet');
    var db = await this.open();
    var tx = db.transaction('snippets', 'readwrite');
    tx.objectStore('snippets').put(sn);
    await done(tx);
    return sn;
  };

  MemoryStore.prototype.deleteSnippet = async function (id) {
    var db = await this.open();
    var tx = db.transaction('snippets', 'readwrite');
    tx.objectStore('snippets').delete(id);
    await done(tx);
  };

  MemoryStore.prototype.getAll = async function () {
    var files = await this.getFiles();
    var snippets = await this.getSnippets();
    var history = cleanHistory(await this._getKV('history', []));
    var packages = cleanPackages(await this._getKV('packages', []));
    var settings = cleanSettings(await this._getKV('settings', null));
    var meta = await this._getKV('meta', {});
    return { files: files, snippets: snippets, history: history, packages: packages, settings: settings, meta: meta || {} };
  };

  MemoryStore.prototype.importData = async function (data) {
    var db = await this.open();
    var tx = db.transaction(['files', 'snippets', 'kv'], 'readwrite');
    var filesStore = tx.objectStore('files');
    var snippetsStore = tx.objectStore('snippets');
    var kv = tx.objectStore('kv');
    filesStore.clear();
    snippetsStore.clear();
    (data.files || []).forEach(function (f) { filesStore.put(f); });
    (data.snippets || []).forEach(function (sn) { snippetsStore.put(sn); });
    kv.put({ key: 'history', value: data.history || [] });
    kv.put({ key: 'packages', value: data.packages || [] });
    kv.put({ key: 'settings', value: cleanSettings(data.settings) });
    kv.put({ key: 'meta', value: { migratedFromLegacy: true, importedAt: Date.now() } });
    await done(tx);
  };

  MemoryStore.prototype.clearAll = async function () {
    var db = await this.open();
    var tx = db.transaction(['files', 'snippets', 'kv'], 'readwrite');
    tx.objectStore('files').clear();
    tx.objectStore('snippets').clear();
    tx.objectStore('kv').clear();
    tx.objectStore('kv').put({ key: 'meta', value: { migratedFromLegacy: true, clearedAt: Date.now() } });
    await done(tx);
    try {
      LEGACY_KEYS.forEach(function (k) { localStorage.removeItem(k); });
    } catch (e) { /* storage may be unavailable */ }
  };

  return {
    DB_NAME: DB_NAME,
    DB_VERSION: DB_VERSION,
    EXPORT_SCHEMA: EXPORT_SCHEMA,
    APP_VERSION: APP_VERSION,
    MAX_FILE_BYTES: MAX_FILE_BYTES,
    MAX_TOTAL_BYTES: MAX_TOTAL_BYTES,
    MAX_SNIPPET_BYTES: MAX_SNIPPET_BYTES,
    MAX_SNIPPETS: MAX_SNIPPETS,
    MAX_HISTORY: MAX_HISTORY,
    MAX_PACKAGES: MAX_PACKAGES,
    LEGACY_KEYS: LEGACY_KEYS,
    DEFAULT_SETTINGS: DEFAULT_SETTINGS,
    MemoryStore: MemoryStore,
    utf8Bytes: utf8Bytes,
    base64Bytes: base64Bytes,
    validateFile: validateFile,
    validateFiles: validateFiles,
    validateSnippet: validateSnippet,
    cleanHistory: cleanHistory,
    cleanPackages: cleanPackages,
    cleanSettings: cleanSettings,
    fileFromText: fileFromText,
    fileText: fileText,
    makeId: makeId,
    createExportPayload: createExportPayload,
    validateImportPayload: validateImportPayload
  };
});

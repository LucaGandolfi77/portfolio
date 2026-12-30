/* I Due Lumi — viaggio locale (localStorage, UMD per test Node) */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.LumiSave = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var KEY = 'pf.dueLumi.save.v1';
  var VERSION = 1;

  function clampNum(value, fallback, min, max) {
    var n = Number(value);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }

  function normalize(raw) {
    if (!raw || typeof raw !== 'object' || raw.version !== VERSION) return null;
    var p = raw.player && typeof raw.player === 'object' ? raw.player : {};
    var maxLife = clampNum(p.maxLife, 20, 1, 999);
    var maxNoxia = clampNum(p.maxNoxia, 20, 1, 999);
    var flags = {};
    if (raw.flags && typeof raw.flags === 'object') {
      Object.keys(raw.flags).slice(0, 500).forEach(function (k) {
        if (!/^[a-zA-Z0-9_:-]{1,80}$/.test(k)) return;
        var v = raw.flags[k];
        if (typeof v === 'number' && Number.isFinite(v)) flags[k] = Math.max(-9999, Math.min(9999, Math.floor(v)));
        else if (typeof v === 'string' && v.length <= 40 && /^[a-zA-Z0-9_.:-]*$/.test(v)) flags[k] = v;
        else flags[k] = Boolean(v);
      });
    }
    var inventory = [];
    if (Array.isArray(raw.inventory)) {
      raw.inventory.slice(0, 24).forEach(function (id) {
        if (typeof id === 'string' && /^[a-z0-9_]{1,32}$/i.test(id)) inventory.push(id);
      });
    }
    var memories = [];
    if (Array.isArray(raw.memories)) {
      raw.memories.slice(0, 12).forEach(function (id) {
        var n = Math.floor(Number(id));
        if (n >= 1 && n <= 12 && memories.indexOf(n) < 0) memories.push(n);
      });
      memories.sort(function (a, b) { return a - b; });
    }
    return {
      version: VERSION,
      savedAt: clampNum(raw.savedAt, Date.now(), 0, 9999999999999),
      room: typeof raw.room === 'string' && raw.room.trim() ? raw.room.trim().slice(0, 48) : 'hubA',
      flags: flags,
      inventory: inventory,
      memories: memories,
      player: {
        x: clampNum(p.x, 48, 0, 6000),
        y: clampNum(p.y, 96, 0, 6000),
        char: p.char === 'tito' ? 'tito' : 'milo',
        life: clampNum(p.life, maxLife, 0, maxLife),
        maxLife: maxLife,
        noxia: clampNum(p.noxia, 0, 0, maxNoxia),
        maxNoxia: maxNoxia
      }
    };
  }

  function serialize(data) {
    var snap = {
      version: VERSION,
      savedAt: Date.now(),
      room: data && data.room,
      flags: data && data.flags,
      inventory: data && data.inventory,
      memories: data && data.memories,
      player: data && data.player
    };
    var clean = normalize(snap);
    return clean ? JSON.stringify(clean) : null;
  }

  function parse(text) {
    if (!text) return null;
    try { return normalize(JSON.parse(text)); } catch (e) { return null; }
  }

  function store(storage) {
    if (storage) return storage;
    try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch (e) { return null; }
  }

  function save(data, storage) {
    var s = store(storage);
    if (!s) return false;
    try {
      var text = serialize(data);
      if (!text) return false;
      s.setItem(KEY, text);
      return true;
    } catch (e) { return false; }
  }

  function load(storage) {
    var s = store(storage);
    if (!s) return null;
    try { return parse(s.getItem(KEY)); } catch (e) { return null; }
  }

  function clear(storage) {
    var s = store(storage);
    if (!s) return;
    try { s.removeItem(KEY); } catch (e) {}
  }

  return { KEY: KEY, VERSION: VERSION, normalize: normalize, serialize: serialize, parse: parse, save: save, load: load, clear: clear };
});

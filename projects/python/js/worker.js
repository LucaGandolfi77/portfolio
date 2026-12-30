/* Python Lab — Pyodide worker.
   Runs Python off the main thread so the page stays responsive and "Stop" can
   terminate long loops. The main thread owns IndexedDB; this worker owns the
   live /workspace virtual filesystem and syncs snapshots back after each call. */
/* global importScripts, PyLabCore */
'use strict';

importScripts('./core.js');

var CORE = self.PyLabCore;
var PYODIDE_BASE = CORE.PYODIDE_BASE;
var PYODIDE_VERSION = CORE.PYODIDE_VERSION;
var FALLBACK_MAX_FILE_BYTES = 2 * 1024 * 1024;

var pyodide = null;
var maxFileBytes = FALLBACK_MAX_FILE_BYTES;
var WORKSPACE = '/workspace';

var BOOT_PY = [
  'import codeop, io, base64, sys',
  'def _py_lab_repl_complete(code):',
  '    try:',
  '        return codeop.compile_command(code, "<stdin>", "exec") is not None',
  '    except Exception:',
  '        return True',
  'def _py_lab_flush_figures():',
  '    try:',
  '        import matplotlib.pyplot as plt',
  '        nums = plt.get_fignums()',
  '        if not nums:',
  '            return []',
  '        outs = []',
  '        for num in nums:',
  '            buf = io.BytesIO()',
  '            plt.figure(num).savefig(buf, format="png", dpi=110, bbox_inches="tight")',
  '            outs.append(base64.b64encode(buf.getvalue()).decode())',
  '        plt.close("all")',
  '        return outs',
  '    except Exception:',
  '        return []'
].join('\n');

var PACKAGES_PY = [
  'import json as _json',
  'import importlib.metadata as _md',
  '_rows = []',
  'for _d in _md.distributions():',
  '    try:',
  '        _name = _d.metadata["Name"] or ""',
  '        _ver = _d.version or ""',
  '        if _name: _rows.append([_name, _ver])',
  '    except Exception:',
  '        pass',
  '_rows.sort(key=lambda r: r[0].lower())',
  '_json.dumps(_rows)'
].join('\n');

function post(message) {
  self.postMessage(message);
}

function errorText(err) {
  if (!err) return 'Unknown error';
  if (typeof err === 'string') return err;
  return String(err.message || err);
}

function ensureDir(fullPath) {
  var FS = pyodide.FS;
  var parts = fullPath.split('/').filter(Boolean);
  var current = '';
  for (var i = 0; i < parts.length; i += 1) {
    current += '/' + parts[i];
    try {
      if (!FS.isDir(FS.stat(current).mode)) throw new Error('Not a directory: ' + current);
    } catch (e) {
      FS.mkdir(current);
    }
  }
}

function decodeBase64(b64) {
  var binary = atob(String(b64 || '').replace(/\s+/g, ''));
  var bytes = new Uint8Array(binary.length);
  for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function encodeBase64(bytes) {
  var chunk = 0x8000;
  var parts = [];
  for (var i = 0; i < bytes.length; i += chunk) {
    var sub = bytes.subarray(i, Math.min(bytes.length, i + chunk));
    var s = '';
    for (var j = 0; j < sub.length; j += 1) s += String.fromCharCode(sub[j]);
    parts.push(s);
  }
  return btoa(parts.join(''));
}

function writeOne(file) {
  var FS = pyodide.FS;
  var rel = CORE.normalizeWorkspacePath(file && file.path);
  if (!rel) throw new Error('invalid-path');
  var full = WORKSPACE + '/' + rel;
  var lastSlash = full.lastIndexOf('/');
  ensureDir(full.slice(0, lastSlash));
  if (file.encoding === 'base64') FS.writeFile(full, decodeBase64(file.data));
  else FS.writeFile(full, String(file.data == null ? '' : file.data));
}

function clearDir(dir) {
  var FS = pyodide.FS;
  FS.readdir(dir).forEach(function (name) {
    if (name === '.' || name === '..') return;
    var full = dir + '/' + name;
    var stat;
    try { stat = FS.stat(full); } catch (e) { return; }
    if (FS.isDir(stat.mode)) {
      clearDir(full);
      FS.rmdir(full);
    } else {
      FS.unlink(full);
    }
  });
}

function hydrate(files) {
  var FS = pyodide.FS;
  ensureDir(WORKSPACE);
  clearDir(WORKSPACE);
  (files || []).forEach(function (file) {
    try { writeOne(file); } catch (e) { /* invalid entries are reported by main */ }
  });
  FS.chdir(WORKSPACE);
  pyodide.runPython([
    'import sys, importlib',
    'if "/workspace" not in sys.path: sys.path.insert(0, "/workspace")',
    'for _name, _mod in list(sys.modules.items()):',
    '    _file = getattr(_mod, "__file__", "") or ""',
    '    if _file.startswith("/workspace/"):',
    '        sys.modules.pop(_name, None)',
    'importlib.invalidate_caches()'
  ].join('\n'));
}

function readWorkspace() {
  var FS = pyodide.FS;
  var files = [];
  var skipped = [];

  function walk(dir, prefix) {
    var names;
    try { names = FS.readdir(dir); } catch (e) { return; }
    names.sort();
    names.forEach(function (name) {
      if (name === '.' || name === '..') return;
      var full = dir + '/' + name;
      var rel = prefix ? prefix + '/' + name : name;
      var stat;
      try { stat = FS.stat(full); } catch (e) { return; }
      if (FS.isDir(stat.mode)) {
        walk(full, rel);
        return;
      }
      if (!FS.isFile(stat.mode)) return;
      if (stat.size > maxFileBytes) {
        skipped.push({ path: rel, reason: 'file-too-large', size: stat.size });
        return;
      }
      var bytes;
      try { bytes = FS.readFile(full); } catch (e) { return; }
      var text = null;
      var isText = false;
      if (bytes.indexOf(0) === -1) {
        try {
          text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
          isText = true;
        } catch (e) { isText = false; }
      }
      if (isText) {
        files.push({ path: rel, encoding: 'utf8', data: text, size: bytes.length });
      } else {
        files.push({ path: rel, encoding: 'base64', data: encodeBase64(bytes), size: bytes.length });
      }
    });
  }

  walk(WORKSPACE, '');
  return { files: files, skipped: skipped };
}

function snapshot() {
  var snap = readWorkspace();
  return { files: snap.files, skipped: snap.skipped };
}

async function packages() {
  var json = await pyodide.runPythonAsync(PACKAGES_PY);
  try {
    var rows = JSON.parse(String(json));
    return Array.isArray(rows) ? rows : [];
  } catch (e) {
    return [];
  }
}

async function flushFigures() {
  var proxy = await pyodide.runPythonAsync('_py_lab_flush_figures()');
  var arr = [];
  try {
    if (proxy && typeof proxy.toJs === 'function') arr = proxy.toJs();
    else if (Array.isArray(proxy)) arr = proxy;
  } catch (e) { arr = []; }
  try { if (proxy && typeof proxy.destroy === 'function') proxy.destroy(); } catch (e) {}
  return Array.isArray(arr) ? arr.map(function (s) { return String(s); }) : [];
}

function formatResult(result) {
  if (result === undefined || result === null) return '';
  var text = '';
  try {
    if (typeof result === 'string') text = result;
    else if (typeof result.toString === 'function') text = result.toString();
    else text = String(result);
  } catch (e) { text = String(result); }
  try { if (typeof result.destroy === 'function') result.destroy(); } catch (e) {}
  return text;
}

async function boot(msg) {
  maxFileBytes = Number(msg.maxFileBytes) > 0 ? Number(msg.maxFileBytes) : FALLBACK_MAX_FILE_BYTES;
  post({ type: 'status', phase: 'downloading' });
  importScripts(PYODIDE_BASE + 'pyodide.js');
  pyodide = await self.loadPyodide({ indexURL: PYODIDE_BASE });
  post({ type: 'status', phase: 'micropip' });
  await pyodide.loadPackage('micropip');
  pyodide.setStdout({ batched: function (line) { post({ type: 'stream', channel: 'stdout', text: line + '\n' }); } });
  pyodide.setStderr({ batched: function (line) { post({ type: 'stream', channel: 'stderr', text: line + '\n' }); } });
  pyodide.runPython(BOOT_PY);
  post({ type: 'status', phase: 'workspace' });
  hydrate(msg.files || []);
  await pyodide.runPythonAsync('import micropip');
  var pyVersion = String(await pyodide.runPythonAsync('__import__("sys").version.split()[0]'));
  var pkgs = await packages();
  post({
    type: 'ready',
    pyVersion: pyVersion,
    pyodideVersion: pyodide.version || PYODIDE_VERSION,
    packages: pkgs
  });
}

async function run(msg) {
  try {
    hydrate(msg.files || []);
    var result = await pyodide.runPythonAsync(String(msg.code || ''));
    var resultText = formatResult(result);
    var figures = await flushFigures();
    var snap = snapshot();
    post({
      type: 'result',
      id: msg.id,
      ok: true,
      resultText: resultText,
      figures: figures,
      files: snap.files,
      skipped: snap.skipped
    });
  } catch (err) {
    var snapErr = snapshot();
    post({
      type: 'result',
      id: msg.id,
      ok: false,
      error: errorText(err),
      figures: [],
      files: snapErr.files,
      skipped: snapErr.skipped
    });
  }
}

async function check(msg) {
  try {
    var complete = !!(await pyodide.runPythonAsync(
      '_py_lab_repl_complete(' + JSON.stringify(String(msg.code || '')) + ')'
    ));
    post({ type: 'checkResult', id: msg.id, complete: complete });
  } catch (e) {
    post({ type: 'checkResult', id: msg.id, complete: true });
  }
}

async function pip(msg) {
  var action = msg.action;
  var id = msg.id;
  try {
    if (action === 'install') {
      var specs = Array.isArray(msg.specs) ? msg.specs.map(String) : [];
      if (!specs.length) throw new Error('No packages to install');
      var micropip = pyodide.pyimport('micropip');
      await micropip.install(specs, { keep_going: true });
      post({ type: 'pipResult', id: id, ok: true, packages: await packages() });
      return;
    }
    if (action === 'uninstall') {
      var names = Array.isArray(msg.names) ? msg.names.map(String) : [];
      var mp = pyodide.pyimport('micropip');
      var hasUninstall = typeof mp.uninstall === 'function';
      var removed = [];
      var failed = [];
      for (var i = 0; i < names.length; i += 1) {
        try {
          if (!hasUninstall) throw new Error('uninstall unsupported');
          await mp.uninstall(CORE.normalizeName(names[i]));
          removed.push(names[i]);
        } catch (e) {
          failed.push(names[i]);
        }
      }
      post({ type: 'pipResult', id: id, ok: true, removed: removed, failed: failed, packages: await packages() });
      return;
    }
    if (action === 'installed') {
      post({ type: 'pipResult', id: id, ok: true, packages: await packages() });
      return;
    }
    if (action === 'info') {
      var wanted = CORE.normalizeName(msg.name || '');
      var infoCode = [
        'import json as _json',
        'import importlib.metadata as _md',
        '_target = ' + JSON.stringify(wanted),
        '_out = None',
        'for _d in _md.distributions():',
        '    try:',
        '        if _d.metadata["Name"].lower().replace("_", "-") == _target:',
        '            _out = {"Name": _d.metadata["Name"], "Version": _d.version, "Summary": (_d.metadata["Summary"] or "").strip(), "Home-page": _d.metadata["Home-page"] or "-", "Requires": ", ".join(_d.requires or [])[:300] or "-"}',
        '            break',
        '    except Exception:',
        '        pass',
        '_json.dumps(_out)'
      ].join('\n');
      var infoRaw = await pyodide.runPythonAsync(infoCode);
      var info = null;
      try { info = JSON.parse(String(infoRaw)); } catch (e) { info = null; }
      post({ type: 'pipResult', id: id, ok: true, info: info });
      return;
    }
    throw new Error('Unknown pip action: ' + action);
  } catch (err) {
    post({ type: 'pipResult', id: id, ok: false, error: errorText(err) });
  }
}

async function fileOp(msg) {
  var id = msg.id;
  try {
    var FS = pyodide.FS;
    if (msg.action === 'write') {
      writeOne(msg.file);
    } else if (msg.action === 'delete') {
      var relDelete = CORE.normalizeWorkspacePath(msg.path);
      if (!relDelete) throw new Error('invalid-path');
      var target = WORKSPACE + '/' + relDelete;
      var stat = FS.stat(target);
      if (FS.isDir(stat.mode)) throw new Error('is-directory');
      FS.unlink(target);
    } else if (msg.action === 'rename') {
      var from = CORE.normalizeWorkspacePath(msg.from);
      var to = CORE.normalizeWorkspacePath(msg.to);
      if (!from || !to) throw new Error('invalid-path');
      var dest = WORKSPACE + '/' + to;
      ensureDir(dest.slice(0, dest.lastIndexOf('/')));
      FS.rename(WORKSPACE + '/' + from, dest);
    } else {
      throw new Error('Unknown file action: ' + msg.action);
    }
    var snap = snapshot();
    post({ type: 'fileResult', id: id, ok: true, files: snap.files, skipped: snap.skipped });
  } catch (err) {
    var snapErr = snapshot();
    post({ type: 'fileResult', id: id, ok: false, error: errorText(err), files: snapErr.files, skipped: snapErr.skipped });
  }
}

self.onmessage = function (event) {
  var msg = event.data || {};
  var task;
  if (msg.type === 'init') task = boot(msg);
  else if (msg.type === 'run') task = run(msg);
  else if (msg.type === 'check') task = check(msg);
  else if (msg.type === 'pip') task = pip(msg);
  else if (msg.type === 'file') task = fileOp(msg);
  else return;
  Promise.resolve(task).catch(function (err) {
    if (msg.type === 'init') {
      post({ type: 'initError', error: errorText(err) });
      return;
    }
    post({ type: 'fatal', id: msg.id, error: errorText(err) });
  });
};

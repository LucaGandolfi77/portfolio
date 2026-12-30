/* Python Lab — pure helpers shared by the browser UI, the worker protocol and
   the Node tests. No DOM, no storage, no Pyodide. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.PyLabCore = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var PYODIDE_VERSION = '0.27.7';
  var PYODIDE_BASE = 'https://cdn.jsdelivr.net/pyodide/v' + PYODIDE_VERSION + '/full/';

  var OC_METHODS = {
    curl: { label: 'script', cmd: 'curl -fsSL https://opencode.ai/install | bash' },
    npm: { label: 'npm', cmd: 'npm install -g opencode-ai' },
    brew: { label: 'homebrew', cmd: 'brew install anomalyco/tap/opencode' },
    paru: { label: 'aur · arch', cmd: 'paru -S opencode-bin' },
    pacman: { label: 'pacman · arch', cmd: 'sudo pacman -S opencode' },
    choco: { label: 'choco', cmd: 'choco install opencode' },
    scoop: { label: 'scoop', cmd: 'scoop install opencode' }
  };

  var OC_PLATFORM_ORDER = {
    macos: ['brew', 'curl', 'npm'],
    linux: ['curl', 'npm', 'brew', 'paru'],
    windows: ['npm', 'choco', 'scoop'],
    unknown: ['curl', 'npm']
  };

  function normalizeName(n) {
    return String(n == null ? '' : n).trim().toLowerCase().replace(/_/g, '-');
  }

  function splitArgs(s) {
    var out = [];
    var cur = '';
    var q = null;
    var text = String(s == null ? '' : s);
    for (var i = 0; i < text.length; i += 1) {
      var ch = text[i];
      if (q) {
        if (ch === q) q = null;
        else cur += ch;
      } else if (ch === '"' || ch === "'") {
        q = ch;
      } else if (/\s/.test(ch)) {
        if (cur) { out.push(cur); cur = ''; }
      } else {
        cur += ch;
      }
    }
    if (cur) out.push(cur);
    return out;
  }

  function parsePkgSpec(arg) {
    var raw = String(arg == null ? '' : arg).trim();
    var m = raw.match(/^([A-Za-z0-9][A-Za-z0-9._-]*)(\s*(?:==|>=|<=|~=|!=|>|<)\s*[^\s,;]+)?/);
    if (!m) return { name: raw, spec: raw };
    return { name: m[1], spec: m[1] + (m[2] ? m[2].replace(/\s+/g, '') : '') };
  }

  function planInstall(args) {
    var specs = [];
    var quiet = false;
    (args || []).forEach(function (a) {
      if (/^-(q|-quiet)$/.test(a)) quiet = true;
      else if (/^-(U|-upgrade|--pre|-pre)$/.test(a)) return;
      else if (/^-/.test(a)) return;
      else {
        var p = parsePkgSpec(a);
        if (p.name) specs.push(p);
      }
    });
    return { quiet: quiet, specs: specs };
  }

  function planUninstall(args) {
    var names = [];
    (args || []).forEach(function (a) {
      if (/^-(y|-yes)$/.test(a)) return;
      if (/^-/.test(a)) return;
      names.push(parsePkgSpec(a).name);
    });
    return names;
  }

  function detectPlatform(ua) {
    var text = String(ua == null ? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '') : ua);
    if (/Macintosh|MacIntel/i.test(text)) return 'macos';
    if (/Windows/i.test(text)) return 'windows';
    if (/Linux|X11/i.test(text) && !/Android/i.test(text)) return 'linux';
    return 'unknown';
  }

  function classifyOpenCode(raw) {
    var s = String(raw || '').trim().replace(/\s+/g, ' ');
    if (!s) return null;
    if (/^opencode$/i.test(s)) return { method: 'info', exact: false };
    if (/^(?:install[\s-]?opencode(?:\s+help)?|help[\s-]?opencode)$/i.test(s)) return { method: 'guide', exact: false };
    if (/^(?:curl|wget)\s[^|]*https?:\/\/opencode\.ai\/install[^|]*\|\s*(?:ba)?sh(?:\s.*)?$/i.test(s)
      || /^bash\s*<\(\s*(?:curl|wget)\s[^)]*https?:\/\/opencode\.ai\/install[^)]*\)$/i.test(s)) {
      return { method: 'curl', exact: true };
    }
    var m = s.match(/^(npm|bun|pnpm|yarn)\s+(.+)$/i);
    if (m) {
      var rest = m[2];
      if (/^yarn$/i.test(m[1])) rest = rest.replace(/^global\s+/i, '');
      var toks = rest.split(' ').filter(function (tk) {
        return !/^(?:install|i|add|--global|-g|-G|--silent|-s|--yes|-y)$/.test(tk);
      });
      if (toks.length === 1 && /^opencode-ai(@\S+)?$/i.test(toks[0])) return { method: 'npm', exact: true };
      return null;
    }
    if (/^brew\s+(?:install|upgrade)\s+(?:(?:anomalyco|sst)\/tap\/)?opencode$/i.test(s)) return { method: 'brew', exact: true };
    if (/^(?:sudo\s+)?pacman\s+(?:-S|--sync)\s+opencode(?:-bin)?$/i.test(s)) return { method: 'pacman', exact: true };
    if (/^(?:sudo\s+)?paru\s+(?:-S|--sync|-Sa)\s+opencode(?:-bin)?$/i.test(s)) return { method: 'paru', exact: true };
    if (/^choco\s+(?:install|upgrade)\s+opencode(?:\s+(?:-y|--yes|\/y))?$/i.test(s)) return { method: 'choco', exact: true };
    if (/^scoop\s+(?:install|update)\s+opencode$/i.test(s)) return { method: 'scoop', exact: true };
    if (/^mise\s+use\s+(?:-g\s+)?github:anomalyco\/opencode$/i.test(s)) return { method: 'guide', exact: true };
    if (/^docker\s+run\s+(?:-{1,2}[\w-]+\s+)*ghcr\.io\/anomalyco\/opencode\S*$/i.test(s)) return { method: 'guide', exact: true };
    return null;
  }

  function classifyLine(raw, pending) {
    var t = String(raw == null ? '' : raw).trim();
    if (!t) return { kind: 'empty' };
    if (t === 'pip' || t === 'pip3') return { kind: 'pip', args: [] };
    if (/^(pip3?)\s+/.test(t)) return { kind: 'pip', args: splitArgs(t.replace(/^pip3?\s+/, '')) };
    if (/^%pip\s+/.test(t)) return { kind: 'pip', args: splitArgs(t.replace(/^%pip\s+/, '')) };
    if (t === '%pip') return { kind: 'pip', args: [] };
    if (t === 'help' || t === '?') return { kind: 'help' };
    if (t === 'clear' || t === 'cls') return { kind: 'clear' };
    if (t === 'python') return { kind: 'pythoninfo' };
    if (/^python\s+(?:-V|--version)$/.test(t)) return { kind: 'pythoninfo' };
    if (pending && ['restore', 'skip', 'y', 'yes', 'n', 'no', 'si', 'sì'].indexOf(t.toLowerCase()) >= 0) {
      return { kind: 'answer', word: t.toLowerCase() };
    }
    var oc = classifyOpenCode(t);
    if (oc) return { kind: 'opencode', method: oc.method, exact: !!oc.exact };
    return { kind: 'python' };
  }

  /**
   * Normalize a path inside the persistent /workspace folder.
   * Returns a clean relative POSIX path, or null when the path is unsafe.
   */
  function normalizeWorkspacePath(input) {
    if (typeof input !== 'string') return null;
    var p = input.trim().replace(/\\/g, '/').replace(/\/+/g, '/');
    if (!p) return null;
    if (/[\u0000-\u001f\u007f<>:"|?*]/.test(p)) return null;
    if (p === '/workspace') return null;
    if (p.indexOf('/workspace/') === 0) p = p.slice('/workspace/'.length);
    p = p.replace(/^\.\//, '').replace(/^\/+/, '');
    while (p.indexOf('./') === 0) p = p.slice(2);
    var parts = p.split('/').filter(function (part) { return part !== ''; });
    if (!parts.length) return null;
    if (p.length > 160) return null;
    for (var i = 0; i < parts.length; i += 1) {
      var part = parts[i];
      if (!part || part === '.' || part === '..') return null;
      if (part.length > 80) return null;
      if (/[. ]$/.test(part)) return null;
    }
    return parts.join('/');
  }

  function formatBytes(bytes, lang) {
    var n = Number(bytes) || 0;
    if (n < 1024) return (lang === 'it' ? n + ' B' : n + ' B');
    if (n < 1024 * 1024) return (n / 1024).toFixed(n < 10240 ? 1 : 0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }

  return {
    PYODIDE_VERSION: PYODIDE_VERSION,
    PYODIDE_BASE: PYODIDE_BASE,
    OC_METHODS: OC_METHODS,
    OC_PLATFORM_ORDER: OC_PLATFORM_ORDER,
    normalizeName: normalizeName,
    splitArgs: splitArgs,
    parsePkgSpec: parsePkgSpec,
    planInstall: planInstall,
    planUninstall: planUninstall,
    detectPlatform: detectPlatform,
    classifyOpenCode: classifyOpenCode,
    classifyLine: classifyLine,
    normalizeWorkspacePath: normalizeWorkspacePath,
    formatBytes: formatBytes
  };
});

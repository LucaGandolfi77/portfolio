import fs from 'node:fs';
import path from 'node:path';

const CACHE_VAR_RE = /(^|\n)([ \t]*)(const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*([^;\n]+)(;?)/g;
const CACHE_NAMES = new Set(['CACHE', 'CACHE_NAME', 'CACHE_VERSION', 'SHELL_CACHE', 'TILE_CACHE', 'WORKER_CACHE', 'VERSION']);
export const SW_START = '// versioning:start';
export const SW_END = '// versioning:end';
export const SW_CLEANUP = '// versioning:cleanup';

function stringValue(expr, source) {
  const quoted = /^(['"])(.*?)\1$/.exec(expr.trim());
  if (quoted) return quoted[2];
  const template = /^`([\s\S]*)`$/.exec(expr.trim());
  if (template) return template[1];
  const prefixUse = /^([A-Za-z_$][\w$]*)\s*\+/.exec(expr.trim());
  if (prefixUse) {
    const re = new RegExp(`(?:const|let|var)\\s+${prefixUse[1]}\\s*=\\s*(['"])(.*?)\\1`);
    const m = re.exec(source);
    if (m) return m[2];
  }
  return null;
}

function legacyFromValue(value, source = '') {
  if (!value) return { names: [], prefixes: [] };
  if (value.includes('${')) {
    value = value.replace(/\$\{([A-Za-z_$][\w$]*)\}/g, (all, name) => {
      const re = new RegExp(`(?:const|let|var)\\s+${name}\\s*=\\s*(['"])(.*?)\\1`);
      const m = re.exec(source);
      return m ? m[2] : '';
    });
  }
  if (value === './' || value === '.' || value.startsWith('./') || value.startsWith('/')) {
    return { names: [], prefixes: [] };
  }
  if (value.includes('__BUILD_ID__')) {
    const prefix = value.slice(0, value.indexOf('__BUILD_ID__'));
    return prefix.length >= 3 ? { names: [], prefixes: [prefix] } : { names: [], prefixes: [] };
  }
  if (value.endsWith('-') && value.length >= 3) {
    return { names: [], prefixes: [value] };
  }
  const versioned = /^(.*?)-(?:v|V)?\d+(?:\.\d+)*(?:[-_][\w.]+)?$/.exec(value);
  if (versioned && versioned[1].length >= 3) {
    return { names: [value], prefixes: [`${versioned[1]}-`] };
  }
  return value.length >= 3 ? { names: [value], prefixes: [] } : { names: [], prefixes: [] };
}

function mergeLegacy(target, extra) {
  for (const name of extra.names) if (!target.names.includes(name)) target.names.push(name);
  for (const prefix of extra.prefixes) if (!target.prefixes.includes(prefix)) target.prefixes.push(prefix);
}

function cacheSuffix(name, index, total) {
  if (total === 1) return '';
  if (/SHELL/i.test(name)) return '-shell';
  if (/TILE/i.test(name)) return '-tiles';
  return `-${index + 1}`;
}

export function cacheBlock({ id, version, legacyNames = [], legacyPrefixes = [] }) {
  return `${SW_START}
const __VERSIONED_APP_ID = ${JSON.stringify(id)};
const __VERSIONED_APP_VERSION = ${JSON.stringify(version)};
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = \`\${__VERSIONED_APP_ID}--\${__VERSIONED_APP_VERSION}--\${__VERSIONED_BUILD_ID}\`;
const __VERSIONED_LEGACY_NAMES = ${JSON.stringify(legacyNames)};
const __VERSIONED_LEGACY_PREFIXES = ${JSON.stringify(legacyPrefixes)};
${SW_END}`;
}

export function cleanupBlock() {
  return `${SW_CLEANUP}
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((names) =>
      Promise.all(
        names
          .filter((name) =>
            !name.startsWith(__VERSIONED_CACHE_NAME) &&
            (name.startsWith(\`\${__VERSIONED_APP_ID}--\`) ||
              __VERSIONED_LEGACY_NAMES.includes(name) ||
              __VERSIONED_LEGACY_PREFIXES.some((prefix) => name.startsWith(prefix)))
          )
          .map((name) => caches.delete(name))
      )
    ).then(() => self.clients.claim())
  );
});`;
}

export function isGeneratedServiceWorker(source) {
  return /workbox|precacheAndRoute|__WB_MANIFEST|define\(\["\.\/workbox/.test(source);
}

/**
 * Transform a service worker into the versioned format.
 * Returns { output, changed, legacy, cacheVariables, errors }.
 */
export function transformServiceWorker(source, { id, version }) {
  const errors = [];
  if (!id || !version) throw new Error('transformServiceWorker requires id and version');
  if (isGeneratedServiceWorker(source)) {
    return { output: source, changed: false, generated: true, legacy: { names: [], prefixes: [] }, cacheVariables: [], errors };
  }
  if (source.includes(SW_START)) {
    let next = source.replace(
      /const __VERSIONED_APP_VERSION = "[^"]*";/,
      `const __VERSIONED_APP_VERSION = ${JSON.stringify(version)};`,
    );
    // Upgrade the original single-hyphen namespace to the collision-safe one.
    next = next.replace(
      /const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}-[^`]*`;/,
      'const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;',
    );
    next = next.replaceAll(
      'name.startsWith(`${__VERSIONED_APP_ID}-`)',
      'name.startsWith(`${__VERSIONED_APP_ID}--`)',
    );
    return { output: next, changed: next !== source, legacy: { names: [], prefixes: [] }, cacheVariables: [], errors };
  }

  const declarations = [];
  let m;
  CACHE_VAR_RE.lastIndex = 0;
  while ((m = CACHE_VAR_RE.exec(source))) {
    const name = m[4];
    const expr = m[5].trim();
    if (!CACHE_NAMES.has(name)) continue;
    if (/^\d+$/.test(expr)) continue;
    declarations.push({
      full: m[0].trimStart(),
      keyword: m[3],
      name,
      expr,
      index: m.index + m[1].length,
      length: m[0].length - m[1].length,
      order: declarations.length,
    });
  }

  if (!declarations.length) {
    if (!isGeneratedServiceWorker(source)) errors.push('no cache declaration found; a CACHE constant will be added');
  }

  const legacy = { names: [], prefixes: [] };
  for (const decl of declarations) {
    const value = stringValue(decl.expr, source);
    mergeLegacy(legacy, legacyFromValue(value, source));
  }
  if (!legacy.names.length && !legacy.prefixes.length) {
    legacy.prefixes.push(`${id}-`);
  }

  let output = source;
  // Replace from the end so indices stay valid.
  const replacements = declarations.slice().sort((a, b) => b.index - a.index);
  replacements.forEach((decl) => {
    const suffix = cacheSuffix(decl.name, decl.order, declarations.length);
    const replacement = `${decl.keyword} ${decl.name} = __VERSIONED_CACHE_NAME${suffix ? ` + ${JSON.stringify(suffix)}` : ''};`;
    output = `${output.slice(0, decl.index)}${replacement}${output.slice(decl.index + decl.length)}`;
  });
  if (!declarations.length) {
    const insertAt = source.startsWith('#!') ? source.indexOf('\n') + 1 : 0;
    output = `${output.slice(0, insertAt)}\nconst CACHE = __VERSIONED_CACHE_NAME;\n${output.slice(insertAt)}`;
  }

  const block = cacheBlock({ id, version, legacyNames: legacy.names, legacyPrefixes: legacy.prefixes });
  const strict = /^(['"])use strict\1;/.exec(output);
  if (strict) {
    const at = strict[0].length;
    output = `${output.slice(0, at)}\n${block}\n${output.slice(at)}`;
  } else {
    output = `${block}\n\n${output}`;
  }

  if (!output.includes(SW_CLEANUP)) {
    output = `${output.trimEnd()}\n\n${cleanupBlock()}\n`;
  }

  return { output, changed: output !== source, legacy, cacheVariables: declarations.map((d) => d.name), errors };
}

export function readServiceWorkerVersion(source) {
  const m = /const __VERSIONED_APP_VERSION = "([^"]+)";/.exec(source);
  return m ? m[1] : null;
}

export function readServiceWorkerId(source) {
  const m = /const __VERSIONED_APP_ID = "([^"]+)";/.exec(source);
  return m ? m[1] : null;
}

export function validateServiceWorker(source, { id, version }) {
  const errors = [];
  const parsedId = readServiceWorkerId(source);
  const parsedVersion = readServiceWorkerVersion(source);
  if (!parsedId) errors.push('missing __VERSIONED_APP_ID block');
  else if (parsedId !== id) errors.push(`APP_ID is "${parsedId}", expected "${id}"`);
  if (!parsedVersion) errors.push('missing __VERSIONED_APP_VERSION block');
  else if (parsedVersion !== version) errors.push(`APP_VERSION is "${parsedVersion}", expected "${version}"`);
  if (!outputUsesVersionedCache(source)) errors.push('cache declaration does not use __VERSIONED_CACHE_NAME');
  if (!/const __VERSIONED_CACHE_NAME = `\$\{__VERSIONED_APP_ID\}--/.test(source)) {
    errors.push('cache namespace must use the collision-safe `${APP_ID}--` delimiter');
  }
  if (!source.includes(SW_CLEANUP)) errors.push('missing scoped activate cleanup');
  else if (!source.includes('__VERSIONED_LEGACY_PREFIXES.some')) errors.push('cleanup is not scoped to legacy prefixes');
  const chains = [...source.matchAll(/caches\.keys\(\)[\s\S]{0,900}?caches\.delete\(/g)].map((match) => match[0]);
  for (const chain of chains) {
    if (!/startsWith|indexOf|__VERSIONED_APP_ID|includes\(|replace\(/.test(chain)) {
      errors.push('activate appears to delete caches without an app scoped filter');
      break;
    }
  }
  return errors;
}

function outputUsesVersionedCache(source) {
  const m = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*__VERSIONED_CACHE_NAME/.exec(source);
  return Boolean(m);
}

export function serviceWorkerCandidates(root, item) {
  const dir = path.join(root, item.dir);
  const names = ['sw.js', 'service-worker.js', 'public/sw.js', 'public/service-worker.js', 'site/sw.js', 'site/service-worker.js'];
  return names.map((name) => path.join(dir, name)).filter((file) => fs.existsSync(file));
}

export function listAllServiceWorkers(root) {
  const out = [];
  for (const section of ['games', 'projects']) {
    const base = path.join(root, section);
    if (!fs.existsSync(base)) continue;
    for (const entry of fs.readdirSync(base, { withFileTypes: true })) {
      if (!entry.isDirectory() || entry.name.startsWith('_')) continue;
      for (const name of ['sw.js', 'service-worker.js', 'public/sw.js', 'public/service-worker.js', 'site/sw.js', 'site/service-worker.js']) {
        const file = path.join(base, entry.name, name);
        if (fs.existsSync(file)) out.push(path.relative(root, file));
      }
    }
  }
  return out.sort();
}

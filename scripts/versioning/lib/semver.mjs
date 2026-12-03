/**
 * Minimal SemVer 2.0.0 parser/comparator. No dependencies.
 */
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*)(?:\.(?:0|[1-9]\d*|\d*[A-Za-z-][0-9A-Za-z-]*))*))?(?:\+([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?$/;

export function parse(version) {
  if (typeof version !== 'string') return null;
  const m = SEMVER_RE.exec(version.trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split('.') : [],
    build: m[5] ? m[5].split('.') : [],
    raw: version.trim(),
  };
}

export function isValid(version) {
  return parse(version) !== null;
}

function compareIdentifiers(a, b) {
  const an = /^\d+$/.test(a);
  const bn = /^\d+$/.test(b);
  if (an && bn) return Number(a) - Number(b);
  if (an) return -1;
  if (bn) return 1;
  return a < b ? -1 : a > b ? 1 : 0;
}

export function compare(a, b) {
  const pa = typeof a === 'string' ? parse(a) : a;
  const pb = typeof b === 'string' ? parse(b) : b;
  if (!pa || !pb) throw new Error(`Invalid SemVer comparison: ${a} / ${b}`);
  for (const key of ['major', 'minor', 'patch']) {
    if (pa[key] !== pb[key]) return pa[key] < pb[key] ? -1 : 1;
  }
  if (!pa.prerelease.length && !pb.prerelease.length) return 0;
  if (!pa.prerelease.length) return 1;
  if (!pb.prerelease.length) return -1;
  const max = Math.max(pa.prerelease.length, pb.prerelease.length);
  for (let i = 0; i < max; i++) {
    if (pa.prerelease[i] === undefined) return -1;
    if (pb.prerelease[i] === undefined) return 1;
    const c = compareIdentifiers(pa.prerelease[i], pb.prerelease[i]);
    if (c) return c < 0 ? -1 : 1;
  }
  return 0;
}

export function isPrerelease(version) {
  const p = parse(version);
  return !!p && p.prerelease.length > 0;
}

export function increment(version, kind) {
  const p = parse(version);
  if (!p) throw new Error(`Invalid SemVer: ${version}`);
  switch (kind) {
    case 'major':
      return `${p.major + 1}.0.0`;
    case 'minor':
      return `${p.major}.${p.minor + 1}.0`;
    case 'patch':
      return `${p.major}.${p.minor}.${p.patch + 1}`;
    case 'prerelease': {
      const pre = p.prerelease.join('.');
      const m = /^(.*?)(\d+)$/.exec(pre || '');
      if (m) return `${p.major}.${p.minor}.${p.patch}-${m[1]}${Number(m[2]) + 1}`;
      return `${p.major}.${p.minor}.${p.patch}-rc.1`;
    }
    default:
      throw new Error(`Unknown increment: ${kind}`);
  }
}

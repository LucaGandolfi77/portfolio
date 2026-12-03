import fs from 'node:fs';
import path from 'node:path';

const VERSION_RE = /(export const VERSION = ['"])[^'"]+(['"];)/;

export function displayVersionFile(root, item) {
  if (!item || !item.dir) return null;
  const file = path.join(root, item.dir, 'src', 'config.js');
  return fs.existsSync(file) ? file : null;
}

export function readDisplayVersion(root, item) {
  const file = displayVersionFile(root, item);
  if (!file) return null;
  const source = fs.readFileSync(file, 'utf8');
  const match = VERSION_RE.exec(source);
  return match ? source : null;
}

export function replaceDisplayVersion(source, version) {
  if (!VERSION_RE.test(source)) return null;
  return source.replace(VERSION_RE, `$1${version}$2`);
}

export function displayVersionValue(source) {
  const match = /export const VERSION = ['"]([^'"]+)['"];/.exec(source || '');
  return match ? match[1] : null;
}

import path from 'node:path';
import { fileURLToPath } from 'node:url';

/** Repository root, overridable for tests and fixtures. */
export function resolveRoot(metaUrl) {
  if (process.env.VERSIONING_ROOT) return path.resolve(process.env.VERSIONING_ROOT);
  return path.resolve(path.dirname(fileURLToPath(metaUrl)), '../..');
}

import fs from 'node:fs';
import path from 'node:path';

/** Read JSON with a clear error that includes the file path. */
export function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (error) {
    throw new Error(`Cannot read JSON ${file}: ${error.message}`);
  }
}

/** Detect the indentation used by an existing JSON file. */
export function detectIndent(source, fallback = 2) {
  const m = /\n([ \t]+)"/.exec(source);
  if (!m) return fallback;
  return m[1].includes('\t') ? '\t' : m[1].length;
}

/** Stringify with stable key order (the order of the object) and a final newline. */
export function stringifyJson(value, indent = 2) {
  return `${JSON.stringify(value, null, indent)}\n`;
}

/**
 * Write JSON preserving the existing file indentation and final-newline style.
 * Returns true when the file changed.
 */
export function writeJson(file, value) {
  const previous = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  const indent = detectIndent(previous, 2);
  const next = stringifyJson(value, indent);
  if (previous === next) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, next, 'utf8');
  return true;
}

/** Write a text file only when its content changes. */
export function writeText(file, value) {
  const previous = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : null;
  if (previous === value) return false;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, value, 'utf8');
  return true;
}

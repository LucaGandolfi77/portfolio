import fs from 'node:fs';
import path from 'node:path';
import { writeText } from './json.mjs';

export const VERSION_START = '<!-- versioning:start -->';
export const VERSION_END = '<!-- versioning:end -->';

export const STATUS_LABELS = {
  prototype: 'Prototype',
  alpha: 'Alpha',
  beta: 'Beta',
  'release-candidate': 'Release candidate',
  stable: 'Stable',
  maintenance: 'Maintenance',
  archived: 'Archived',
  'rough-cut': 'Rough cut',
  'final-cut': 'Final cut',
};

export function statusLabel(status) {
  return STATUS_LABELS[status] || status;
}

export function versionBlock(item) {
  const film = item.type === 'film';
  const stateText = film
    ? 'Il contenuto è ancora in fase di montaggio o revisione. Scene, audio, sottotitoli, durata e montaggio possono cambiare prima della versione 1.0.0.'
    : 'Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.';
  return `${VERSION_START}
**Versione:** \`${item.version}\`<br>
**Stato:** ${statusLabel(item.status)}<br>
**Ultimo aggiornamento:** ${item.releaseDate}

## Stato del progetto

${stateText}

## Versione corrente

\`${item.version}\`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
${VERSION_END}`;
}

export function upsertReadmeBlock(content, item) {
  const block = versionBlock(item);
  const start = content.indexOf(VERSION_START);
  const end = content.indexOf(VERSION_END);
  if (start >= 0 && end > start) {
    return `${content.slice(0, start)}${block}${content.slice(end + VERSION_END.length)}`;
  }
  const h1 = /^#\s+.+$/m.exec(content);
  if (h1) {
    const at = h1.index + h1[0].length;
    return `${content.slice(0, at)}\n\n${block}${content.slice(at)}`;
  }
  return `# ${item.title || item.name || item.id}\n\n${block}\n\n${content}`;
}

export function ensureReadme(root, item, { create = true } = {}) {
  const file = path.join(root, item.readme);
  const content = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (!content && !create) return false;
  const next = content ? upsertReadmeBlock(content, item) : `# ${item.title || item.name || item.id}\n\n${versionBlock(item)}\n`;
  return writeText(file, next);
}

export function changelogTemplate(item) {
  return `# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [${item.version}] - ${item.releaseDate}

### Added

- Prima versione pubblica documentata.
`;
}

export function ensureChangelog(root, item) {
  const file = path.join(root, item.changelog);
  if (!fs.existsSync(file)) return writeText(file, changelogTemplate(item));
  const content = fs.readFileSync(file, 'utf8');
  if (content.includes(`## [${item.version}]`)) return false;
  return ensureChangelogVersion(file, item.version, item.releaseDate, { write: true });
}

export function ensureChangelogVersion(file, version, date, { write = false } = {}) {
  const content = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '';
  if (!content) {
    const next = changelogTemplate({ version, releaseDate: date });
    if (write) writeText(file, next);
    return write ? true : next;
  }
  if (content.includes(`## [${version}]`)) return false;
  const section = `## [${version}] - ${date}\n\n### Added\n\n### Changed\n\n### Fixed\n`;
  const firstRelease = /^## \[/m.exec(content);
  const next = firstRelease
    ? `${content.slice(0, firstRelease.index)}${section}\n${content.slice(firstRelease.index)}`
    : `${content.trimEnd()}\n\n${section}`;
  if (write) {
    writeText(file, next);
    return true;
  }
  return next;
}

export function readReadmeVersion(root, item) {
  const file = path.join(root, item.readme);
  if (!fs.existsSync(file)) return null;
  const content = fs.readFileSync(file, 'utf8');
  const start = content.indexOf(VERSION_START);
  const end = content.indexOf(VERSION_END);
  const block = start >= 0 && end > start ? content.slice(start, end) : content;
  const m = /\*\*Versione:\*\*\s*`([^`]+)`/.exec(block);
  return m ? m[1] : null;
}

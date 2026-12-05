/** dialogue.js — localized boss barks for Orlog. */

import { t, pickLine } from './i18n.js';

export function bossLine(bossId, kind) {
  if (!bossId) return '';
  const value = t(`bosses.${bossId}.${kind}`);
  if (Array.isArray(value)) return pickLine(value);
  return value || '';
}

export function bossTitle(bossId) {
  return t(`bosses.${bossId}.title`) || '';
}

export function bossLore(bossId) {
  return t(`bosses.${bossId}.lore`) || '';
}

export function favorFlavor(favorId) {
  const value = t(`favors.${favorId}.flavor`);
  return value === `favors.${favorId}.flavor` ? '' : value;
}

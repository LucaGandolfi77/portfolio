/**
 * stack.js — pure helpers for MIRA's shareable effect links.
 *
 * Since 0.7.0 a recipe is one effect (lens, colour filter or sticker are all
 * effects) plus the filter intensity and the mirror setting, encoded in the
 * URL so a friend can open the same effect without an account or an upload.
 *
 * Links from 0.6.0 and earlier could stack a lens, a look and stickers
 * (`?lens=cat&look=cyber&stickers=crown`). They still open: the lens wins,
 * otherwise the look, otherwise the first sticker.
 */

import { findLens, findSticker } from './lenses.js';
import { findLook } from './looks.js';

export const DEFAULT_RECIPE = {
  lens: 'none',
  intensity: 1,
  mirror: true
};

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
}

function toParams(input) {
  if (input instanceof URLSearchParams) return input;
  if (typeof input === 'string') return new URLSearchParams(input.startsWith('?') ? input.slice(1) : input);
  if (input && typeof input === 'object') return new URLSearchParams(input);
  return new URLSearchParams();
}

/** The single effect id a (possibly legacy) set of values describes. */
export function effectFrom({ lens, look, stickers } = {}) {
  const fromLens = findLens(lens || 'none').id;
  if (fromLens !== 'none') return fromLens;
  const fromLook = findLook(look || 'none').id;
  if (fromLook !== 'none' && findLens(fromLook).id === fromLook) return fromLook;
  const list = Array.isArray(stickers) ? stickers : String(stickers || '').split(',');
  const sticker = list.map((id) => String(id).trim()).find((id) => id && findSticker(id) && findLens(id).id === id);
  return sticker || 'none';
}

export function parseRecipe(input) {
  const params = toParams(input);
  const lens = effectFrom({ lens: params.get('lens'), look: params.get('look'), stickers: params.get('stickers') });
  return {
    lens,
    intensity: clamp01(params.get('intensity') ?? 1),
    mirror: params.get('mirror') !== '0'
  };
}

export function buildRecipe(recipe = {}) {
  const lens = findLens(recipe.lens || 'none');
  const params = new URLSearchParams();
  if (lens.id !== 'none') params.set('lens', lens.id);
  if (lens.kind === 'filter' && Number(recipe.intensity) < 1) params.set('intensity', String(clamp01(recipe.intensity)));
  if (recipe.mirror === false) params.set('mirror', '0');
  return params.toString();
}

export function recipeUrl(base, recipe) {
  const query = buildRecipe(recipe);
  return query ? `${base}?${query}` : base;
}

export function stackTitle(recipe) {
  const lens = findLens(recipe && recipe.lens);
  return lens.id === 'none' ? 'No effect' : lens.name;
}

export function isDefaultRecipe(recipe) {
  if (!recipe) return true;
  const parsed = parseRecipe(buildRecipe(recipe));
  return parsed.lens === 'none' && parsed.mirror;
}

export function sameRecipe(a, b) {
  return buildRecipe(a) === buildRecipe(b);
}

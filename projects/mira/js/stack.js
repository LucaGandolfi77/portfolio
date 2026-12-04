/**
 * stack.js — pure helpers for MIRA's stackable lens recipes.
 *
 * A recipe is a lens + a look + optional stickers, encoded in the URL so a
 * friend can open the same stack without an account or an upload.
 */

import { findLens, findSticker } from './lenses.js';
import { findLook } from './looks.js';

export const DEFAULT_RECIPE = {
  lens: 'none',
  look: 'none',
  intensity: 1,
  stickers: [],
  mirror: true
};

function clamp01(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
}

export function parseRecipe(input) {
  let params;
  if (input instanceof URLSearchParams) params = input;
  else if (typeof input === 'string') params = new URLSearchParams(input.startsWith('?') ? input.slice(1) : input);
  else if (input && typeof input === 'object') params = new URLSearchParams(input);
  else params = new URLSearchParams();

  const lens = findLens(params.get('lens') || 'none').id;
  const look = findLook(params.get('look') || 'none').id;
  const intensity = clamp01(params.get('intensity') ?? 1);
  const stickers = String(params.get('stickers') || '')
    .split(',')
    .map((id) => id.trim())
    .filter((id) => id && findSticker(id));
  const mirror = params.get('mirror') !== '0';

  return {
    lens,
    look,
    intensity,
    stickers: [...new Set(stickers)],
    mirror
  };
}

export function buildRecipe(recipe = {}) {
  const lens = findLens(recipe.lens || 'none').id;
  const look = findLook(recipe.look || 'none').id;
  const params = new URLSearchParams();
  if (lens !== 'none') params.set('lens', lens);
  if (look !== 'none') params.set('look', look);
  if (look !== 'none' && Number(recipe.intensity) < 1) params.set('intensity', String(clamp01(recipe.intensity)));
  const stickers = Array.isArray(recipe.stickers) ? recipe.stickers.filter((id) => findSticker(id)) : [];
  if (stickers.length) params.set('stickers', stickers.join(','));
  if (recipe.mirror === false) params.set('mirror', '0');
  return params.toString();
}

export function recipeUrl(base, recipe) {
  const query = buildRecipe(recipe);
  return query ? `${base}?${query}` : base;
}

export function applyRecipe(base, recipe) {
  return { ...DEFAULT_RECIPE, ...recipe };
}

export function stackTitle(recipe) {
  const lens = findLens(recipe && recipe.lens);
  const look = findLook(recipe && recipe.look);
  const parts = [];
  if (lens.id !== 'none') parts.push(lens.name);
  if (look.id !== 'none') parts.push(look.name);
  return parts.length ? parts.join(' + ') : 'Clean camera';
}

export function isDefaultRecipe(recipe) {
  if (!recipe) return true;
  const parsed = parseRecipe(buildRecipe(recipe));
  return parsed.lens === 'none' && parsed.look === 'none' && parsed.stickers.length === 0 && parsed.mirror;
}

export function sameRecipe(a, b) {
  return buildRecipe(a) === buildRecipe(b);
}

/* ============================================================
   Dietro il Banco — what is on the counter (pure)
   ------------------------------------------------------------
   One drink at a time: a glass, ice or not, a tool, what was
   poured where, how long it was worked, the garnish.
   ============================================================ */
import { BOTTLE, GLASS, TOOL_FOR, WORK } from './data.js';

export const total = (box) => Object.values(box).reduce((s, v) => s + v, 0);

export function newBar() {
  return { glass: null, ice: false, tool: null, inTool: {}, inGlass: {}, worked: 0, strained: false, garnish: null, hand: null, intoTool: [] };
}

/** Where a pour would go now: 'glass', 'tool', or null if nothing is ready. */
export function target(b) {
  if (!b.tool) return null;
  if (b.tool === 'glass' || b.strained) return b.glass ? 'glass' : null;
  return 'tool';
}

export const canPickGlass = (b) => !total(b.inGlass) && !b.strained;
export const canPickTool = (b) => !total(b.inTool) && !total(b.inGlass) && !b.strained;

export function pickGlass(b, id) {
  if (!GLASS[id] || !canPickGlass(b)) return false;
  b.glass = id;
  return true;
}

export function toggleIce(b) {
  if (!b.glass || total(b.inGlass)) return false;
  b.ice = !b.ice;
  return true;
}

export function pickTool(b, id) {
  if (!['glass', 'mixing', 'shaker'].includes(id) || !canPickTool(b)) return false;
  b.tool = id;
  b.worked = 0;
  return true;
}

export function take(b, bottle) {
  if (!BOTTLE[bottle]) return false;
  b.hand = b.hand === bottle ? null : bottle;
  return true;
}

/** Pours `cl` of what is in hand; returns where it went, or null. */
export function pour(b, cl) {
  const where = target(b);
  if (!b.hand || !where || cl <= 0) return null;
  const box = where === 'glass' ? b.inGlass : b.inTool;
  const room = where === 'glass' ? GLASS[b.glass].cap * (b.ice ? 0.75 : 1) - total(b.inGlass) : 60 - total(b.inTool);
  const amount = Math.max(0, Math.min(cl, room));
  if (!amount) return where;
  // no rounding here: a frame pours a few hundredths, and rounding each one would lose a sixth
  box[b.hand] = (box[b.hand] || 0) + amount;
  if (where === 'tool' && !b.intoTool.includes(b.hand)) b.intoTool.push(b.hand);
  return where;
}

export const canWork = (b) => (b.tool === 'mixing' || b.tool === 'shaker') && !b.strained && total(b.inTool) > 0;

/** Shaking or stirring for `seconds`. */
export function work(b, seconds) {
  if (!canWork(b)) return false;
  b.worked += seconds / WORK[b.tool === 'shaker' ? 'shake' : 'stir'].full;
  return true;
}

export const canStrain = (b) => canWork(b) && !!b.glass && b.worked > 0;

export function strain(b) {
  if (!canStrain(b)) return false;
  for (const [k, v] of Object.entries(b.inTool)) b.inGlass[k] = Math.round(((b.inGlass[k] || 0) + v) * 100) / 100;
  b.inTool = {};
  b.strained = true;
  return true;
}

export function garnish(b, id) {
  if (!b.glass) return false;
  b.garnish = b.garnish === id ? null : id;
  return true;
}

export const canServe = (b) => !!b.glass && total(b.inGlass) > 0;

/** The colour of what is in a container, mixed by volume. */
export function colourOf(box) {
  const sum = total(box);
  if (!sum) return null;
  const rgb = [0, 0, 0];
  for (const [id, v] of Object.entries(box)) {
    const hex = BOTTLE[id].liquid;
    [1, 3, 5].forEach((i, k) => { rgb[k] += (parseInt(hex.slice(i, i + 2), 16) * v) / sum; });
  }
  return `rgb(${rgb.map(Math.round).join(',')})`;
}

/** The next thing to do, for the guided first evening. */
export function nextStep(recipe, b) {
  if (!b.glass) return { kind: 'glass', id: recipe.glass };
  if (b.ice !== recipe.ice && !total(b.inGlass)) return { kind: 'ice' };
  const tool = TOOL_FOR[recipe.method];
  if (!b.tool) return { kind: 'tool', id: tool };
  const poured = { ...b.inTool, ...b.inGlass };
  for (const [id, cl] of recipe.parts) if ((poured[id] || 0) < cl * 0.93) return { kind: 'bottle', id, cl };
  if (tool !== 'glass' && !b.strained) {
    if (b.worked < WORK[recipe.method].band[0]) return { kind: 'work' };
    return { kind: 'strain' };
  }
  for (const [id, cl] of recipe.top) if ((b.inGlass[id] || 0) < cl * 0.8) return { kind: 'bottle', id, cl };
  if (recipe.garnish && b.garnish !== recipe.garnish) return { kind: 'garnish', id: recipe.garnish };
  return { kind: 'serve' };
}

/** Makes a recipe exactly right (for tests and the demo). */
export function perfect(recipe) {
  const b = newBar();
  pickGlass(b, recipe.glass);
  if (recipe.ice) toggleIce(b);
  pickTool(b, TOOL_FOR[recipe.method]);
  for (const [id, cl] of recipe.parts) { take(b, id); pour(b, cl); b.hand = null; }
  if (b.tool !== 'glass') { work(b, WORK[recipe.method].full * 0.9); strain(b); }
  for (const [id, cl] of recipe.top) { take(b, id); pour(b, cl); b.hand = null; }
  if (recipe.garnish) garnish(b, recipe.garnish);
  return b;
}

/* Keyboard bindings, pure so they can be tested. Each action owns a list of key codes (the first is the one shown and rebound).
   Swipes are the left / right / up keys held while the tap key is pressed. Shift (a soft shot), Down and Tab are fixed. */
export const ACTIONS = ['tap', 'left', 'right', 'up', 'pause'];
export const DEFAULT = { tap: ['Space', 'Enter'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'], up: ['ArrowUp', 'KeyW'], pause: ['Escape', 'KeyP'] };
const RESERVED = new Set(['ShiftLeft', 'ShiftRight', 'Tab', 'ArrowDown', 'KeyS']);

export const copy = (m) => Object.fromEntries(ACTIONS.map((a) => [a, [...m[a]]]));
/** Turns whatever was stored in the settings into a complete, valid map (bad entries fall back to the defaults). */
export function sanitize(m) {
  const out = copy(DEFAULT);
  if (!m || typeof m !== 'object') return out;
  for (const a of ACTIONS) if (Array.isArray(m[a]) && m[a].length && m[a].every((c) => typeof c === 'string' && c && !RESERVED.has(c))) out[a] = [...new Set(m[a])];
  const seen = new Set();
  for (const a of ACTIONS) { if (out[a].some((c) => seen.has(c))) return copy(DEFAULT); out[a].forEach((c) => seen.add(c)); }
  return out;
}
export const actionOf = (m, code) => ACTIONS.find((a) => m[a].includes(code)) || null;
/** Binds `code` as the main key of `action`. A key already used elsewhere is swapped (the other action gets the old key). null for reserved keys. */
export function rebind(m, action, code) {
  if (!ACTIONS.includes(action) || !code || RESERVED.has(code)) return null;
  const out = copy(m), old = out[action][0], other = actionOf(out, code);
  if (other === action) { out[action] = [code, ...out[action].filter((c) => c !== code)]; return out; }
  if (other) out[other] = [...new Set(out[other].map((c) => (c === code ? old : c)))];
  out[action] = [code, ...out[action].slice(1).filter((c) => c !== code)];
  return out;
}
export const label = (code) => String(code || '').replace(/^Key/, '').replace(/^Digit/, '').replace('Escape', 'Esc').replace('Arrow', '').replace('Space', 'Space');

/* Pocket Tails: tiny taps for the hand. Android and desktop browsers have navigator.vibrate; iOS Safari does not, but 17.4+ gives a light tick
   when a hidden "switch" checkbox is toggled by a real touch. Both are guarded and both are skipped when the player turned haptics off. */
let on = true, sw = null;
export function setHaptics(v) { on = !!v; }
function ios() {
  try {
    if (!sw) {
      const label = document.createElement('label'); label.setAttribute('aria-hidden', 'true'); label.style.cssText = 'position:fixed;left:-99px;top:-99px;opacity:0;pointer-events:none';
      const input = document.createElement('input'); input.type = 'checkbox'; input.setAttribute('switch', ''); label.append(input); document.body.append(label); sw = label;
    }
    sw.click();
  } catch (e) { /* not supported */ }
}
function buzz(pattern) {
  if (!on || document.hidden) return;
  try { if (navigator.vibrate && navigator.vibrate(pattern)) return; } catch (e) { /* ignore */ }
  ios();
}
export const haptic = {
  tap() { buzz(8); },
  good() { buzz([12, 40, 12]); },
  big() { buzz([20, 40, 20, 40, 40]); },
  oops() { buzz(25); },
};

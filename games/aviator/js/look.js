/* Which look the flight is drawn with, remembered on this device */
const KEY = 'aviator.look';
let saved = null;
try { saved = localStorage.getItem(KEY); } catch { /* private window */ }

export const look = { minimal: saved === 'minimal' };

export function toggleLook() {
  look.minimal = !look.minimal;
  try { localStorage.setItem(KEY, look.minimal ? 'minimal' : '3d'); } catch { /* not kept */ }
}

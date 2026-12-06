/* Quality tiers and the automatic scaler. Phones start at medium and may only drop;
 * desktops start at high. The scaler watches the frame time in two-second windows. */

export const TIERS = {
  low: { dpr: 1, shadows: false, shadowSize: 0, physical: false, rain: 500, reflection: false, segments: 16 },
  medium: { dpr: 1.5, shadows: true, shadowSize: 1024, physical: true, rain: 1400, reflection: true, segments: 22 },
  high: { dpr: 2, shadows: true, shadowSize: 2048, physical: true, rain: 2800, reflection: true, segments: 28 }
};
const ORDER = ['low', 'medium', 'high'];

export const isPhone = () => typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820;

export function createScaler({ setting = 'auto', onChange }) {
  const phone = isPhone();
  const ceiling = phone ? 'medium' : 'high';
  let tier = setting === 'auto' ? ceiling : setting;
  let frames = 0, elapsed = 0, good = 0, cooldown = 0;
  const scaler = {
    get tier() { return tier; },
    get settings() { return TIERS[tier]; },
    fps: 60,
    setSetting(next) {
      setting = next;
      const t = next === 'auto' ? ceiling : next;
      if (t !== tier) { tier = t; onChange?.(tier); }
    },
    /* call every frame with the real delta in seconds */
    sample(dt) {
      if (setting !== 'auto' || document.hidden) return;
      frames++;
      elapsed += Math.min(dt, 0.25);
      if (elapsed < 2) return;
      scaler.fps = frames / elapsed;
      frames = 0;
      elapsed = 0;
      if (cooldown > 0) { cooldown--; return; }
      const i = ORDER.indexOf(tier);
      if (scaler.fps < 42 && i > 0) {
        tier = ORDER[i - 1];
        good = 0;
        cooldown = 2;
        onChange?.(tier);
      } else if (scaler.fps > 58 && ORDER[i] !== ceiling) {
        if (++good >= 4) {
          tier = ORDER[i + 1];
          good = 0;
          cooldown = 2;
          onChange?.(tier);
        }
      } else {
        good = 0;
      }
    }
  };
  return scaler;
}

/* Automatic quality scaling: give away looks one step at a time to keep the frame rate up,
   and take them back when there is headroom. Pure logic. */
export const LEVELS = [
  { name: 'high', ratio: 2, shadows: 2048, dust: 900, rays: true, shadowsOn: true, post: 2, msaa: 4, mirror: 0.5 },
  { name: 'high', ratio: 1.5, shadows: 2048, dust: 700, rays: true, shadowsOn: true, post: 2, msaa: 4, mirror: 0.5 },
  { name: 'medium', ratio: 1.25, shadows: 1024, dust: 500, rays: true, shadowsOn: true, post: 2, msaa: 2, mirror: 0.35 },
  { name: 'medium', ratio: 1, shadows: 1024, dust: 350, rays: true, shadowsOn: true, post: 1, msaa: 0, mirror: 0.25 },
  { name: 'low', ratio: 0.85, shadows: 512, dust: 200, rays: false, shadowsOn: true, post: 0, msaa: 0, mirror: 0 },
  { name: 'low', ratio: 0.7, shadows: 512, dust: 120, rays: false, shadowsOn: false, post: 0, msaa: 0, mirror: 0 },
];

export function startLevel(pref, { mobile = false, dpr = 1 } = {}) {
  if (pref === 'high') return 0;
  if (pref === 'medium') return 3;
  if (pref === 'low') return 5;
  return mobile ? 3 : dpr > 1.5 ? 1 : 2;
}

export function createGovernor(level = 2, { auto = true } = {}) {
  let time = 0, frames = 0, good = 0;
  return {
    get level() { return level; },
    get settings() { return LEVELS[level]; },
    set(l) { level = Math.max(0, Math.min(LEVELS.length - 1, l)); },
    /* returns the new settings when they change, otherwise null */
    sample(dt) {
      if (!auto || dt <= 0 || dt >= 0.15) return null;
      time += dt; frames++;
      if (time < 2) return null;
      const avg = time / frames;
      time = 0; frames = 0;
      if (avg > 1 / 42 && level < LEVELS.length - 1) { good = 0; return LEVELS[++level]; }
      good = avg < 1 / 57 ? good + 1 : 0;
      if (good >= 6 && level > 0) { good = 0; return LEVELS[--level]; }
      return null;
    },
  };
}

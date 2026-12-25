/* Automatic quality scaling: give away looks one step at a time to keep the frame rate up,
   and take them back when there is headroom. Pure logic. */
export const LEVELS = [
  { name: 'high', ratio: 2, shadows: 2048, dust: 700, rays: true, shadowsOn: true, post: 2, msaa: 4, bump: true },
  { name: 'high', ratio: 1.6, shadows: 2048, dust: 600, rays: true, shadowsOn: true, post: 2, msaa: 4, bump: true },
  { name: 'medium', ratio: 1.4, shadows: 1024, dust: 450, rays: true, shadowsOn: true, post: 2, msaa: 2, bump: true },
  { name: 'medium', ratio: 1.15, shadows: 1024, dust: 300, rays: true, shadowsOn: true, shadowEvery: 2, post: 1, msaa: 2, bump: true },
  { name: 'low', ratio: 1, shadows: 512, dust: 180, rays: false, shadowsOn: true, shadowEvery: 2, shadowR: 16, post: 0, msaa: 0, bump: false },
  { name: 'low', ratio: 0.75, shadows: 512, dust: 100, rays: false, shadowsOn: false, post: 0, msaa: 0, bump: false },
];

export function startLevel(pref, { mobile = false, dpr = 1 } = {}) {
  if (pref === 'high') return 0;
  if (pref === 'medium') return 3;
  if (pref === 'low') return 5;
  return mobile ? 2 : dpr > 1.5 ? 1 : 2;
}

export function createGovernor(level = 2, { auto = true } = {}) {
  let time = 0, frames = 0, good = 0, best = 0, capped = false, tries = 0, before = 0, wait = 6;
  const start = level;
  return {
    get level() { return level; },
    get capped() { return capped; },
    get settings() { return LEVELS[level]; },
    set(l) { level = Math.max(0, Math.min(LEVELS.length - 1, l)); },
    /* returns the new settings when they change, otherwise null */
    sample(dt) {
      if (!auto || dt <= 0 || dt >= 0.15) return null;
      time += dt; frames++;
      if (time < 2) return null;
      const avg = time / frames;
      time = 0; frames = 0;
      /* a phone saving power draws at a steady 30: giving up looks would gain nothing */
      const thirty = avg > 0.0318 && avg < 0.0348;
      if (!capped && thirty && before && Math.abs(avg - before) < 0.0012) { if (++tries >= 2) { capped = true; best = 0; level = start; good = 0; before = 0; return LEVELS[level]; } } else if (!thirty) tries = 0;
      if (avg > (capped ? 1 / 27 : 1 / 42) && level < LEVELS.length - 1) { if (level < best) wait = Math.min(960, wait * 5); good = 0; best = level + 1; before = avg; return LEVELS[++level]; }
      before = 0;
      if (capped && avg < 1 / 42) capped = false;
      good = avg < 1 / 57 ? good + 1 : 0;
      /* what failed once is tried again later and later */
      if (good >= (level > best ? 6 : wait) && level > 0) { good = 0; return LEVELS[--level]; }
      return null;
    },
  };
}

/* Keeps the frame rate up by giving away looks, one step at a time. Pure logic. */
export function chooseProfile({ coarse = false, width = 1280, height = 720, dpr = 1, memory = 8, cores = 8 } = {}) {
  const side = Math.min(width || 1280, height || 720);
  const ram = Number.isFinite(memory) ? memory : 8;
  const cpu = Number.isFinite(cores) ? cores : 8;
  const lowEnd = coarse && (ram <= 2 || cpu <= 4 || side < 360);
  if (lowEnd) return { tier: 'low', pixelRatio: Math.min(dpr, 1.15), antialias: false, maxEnemies: 240 };
  if (coarse || side < 600) return { tier: 'medium', pixelRatio: Math.min(dpr, 1.5), antialias: false, maxEnemies: 320 };
  return { tier: 'high', pixelRatio: Math.min(dpr, 2), antialias: true, maxEnemies: 400 };
}

export function createGovernor(maxRatio) {
  const steps = [
    { ratio: maxRatio, outlines: true },
    { ratio: Math.min(maxRatio, 1.25), outlines: true },
    { ratio: 1, outlines: true },
    { ratio: 1, outlines: false },
    { ratio: 0.75, outlines: false },
  ];
  let level = 0, time = 0, frames = 0, good = 0;
  return {
    get level() { return level; },
    /* returns the new settings when they should change, otherwise null */
    sample(dt) {
      if (dt <= 0 || dt >= 0.1) return null; /* hidden tab or a loading hitch */
      time += dt; frames++;
      if (time < 2) return null;
      const avg = time / frames;
      time = 0; frames = 0;
      if (avg > 1 / 45 && level < steps.length - 1) { good = 0; return steps[++level]; }
      good = avg < 1 / 57 ? good + 1 : 0;
      if (good >= 5 && level > 0) { good = 0; return steps[--level]; }
      return null;
    },
  };
}

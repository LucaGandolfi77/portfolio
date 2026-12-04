/* Difficulty levels. `wide` scales the timing windows (bigger = more forgiving); the AI scale makes the opponent slower and
   less accurate (easy) or faster and sharper (hard). PURE. */
export const LEVELS = {
  easy: { wide: 1.35, ai: { speed: 0.9, sigma: 1.3, run: 0.88 }, maxStars: 2 },
  normal: { wide: 1, ai: { speed: 1, sigma: 1, run: 1 }, maxStars: 3 },
  hard: { wide: 0.8, ai: { speed: 1.07, sigma: 0.8, run: 1.08 }, maxStars: 3 }
};
export const LEVEL_IDS = Object.keys(LEVELS);
export const levelOf = (id) => LEVELS[id] || LEVELS.normal;

/** Timing-window multiplier: the level, the seated mode (wider) and an optional manual tweak (dev panel). */
export const wideFor = (id, seated = false, tweak = 1) => levelOf(id).wide * (seated ? 1.5 : 1) * tweak;

/** A scaled copy of an opponent personality (the original is never changed). */
export function scaleAI(p, id, tweak = 1) {
  const s = levelOf(id).ai, sg = s.sigma * tweak;
  return { ...p, speed: p.speed.map((v) => v * s.speed), serve: p.serve.map((v) => v * s.speed), sigma: p.sigma * sg, run: p.run * s.run };
}
/** Stars are capped on easy so the Tour cannot be 3-starred on the forgiving level. */
export const capStars = (stars, id) => Math.min(stars, levelOf(id).maxStars);

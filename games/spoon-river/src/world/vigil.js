/* The vigil: which graves carry a flame. Your own candles stay lit for good, and the town answers
 * them: finishing a story thread, or simply reading on, makes others leave a light too.
 * Pure function of the saved progress, so nothing extra is stored.
 */
export const OTHERS_EVERY = 6;

/** @returns {{own:string[], others:string[], total:number, glow:number}} glow is 0..1 */
export function vigilLights({ read, candles, threads, total }) {
  const own = [...candles];
  const has = new Set(own);
  const readSet = new Set(read);
  const others = [];
  const add = id => { if (!has.has(id)) { has.add(id); others.push(id); } };
  for (const t of threads) if (t.members.every(id => readSet.has(id))) t.members.forEach(add);
  read.forEach((id, i) => { if ((i + 1) % OTHERS_EVERY === 0) add(id); });
  const lit = own.length + others.length;
  return { own, others, total: lit, glow: Math.min(1, Math.sqrt(lit / Math.max(1, total * 0.6))) };
}

// Monte Carlo estimate of the return to player. Usage: node sim/rtp.mjs [rounds] [seed]
import { pathToFileURL } from 'node:url';
import { playRound, seeded } from '../js/engine.mjs';

export function simulate(rounds, seed) {
  const rng = seeded(seed);
  let sum = 0, sq = 0, baseSum = 0, hits = 0, triggers = 0, max = 0, big = 0;
  for (let i = 0; i < rounds; i++) {
    const r = playRound(rng);
    const x = r.total / 100;
    sum += x;
    sq += x * x;
    baseSum += Math.min(r.base.win / 100, x);
    if (x > 0) hits++;
    if (x >= 20) big++;
    if (r.freeAwarded) triggers++;
    if (x > max) max = x;
  }
  const rtp = sum / rounds;
  return {
    rounds, seed, rtp, stderr: Math.sqrt((sq / rounds - rtp * rtp) / rounds),
    baseRtp: baseSum / rounds, freeRtp: (sum - baseSum) / rounds,
    hitRate: hits / rounds, freeEvery: rounds / triggers, bigEvery: rounds / big, maxSeen: max,
  };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(simulate(Number(process.argv[2] || 1e6), Number(process.argv[3] || 1)), null, 2));
}

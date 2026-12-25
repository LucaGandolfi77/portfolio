import type { Cost, ResourceType, Vec2 } from './types';

export const TAU = Math.PI * 2;

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function damp(current: number, target: number, smoothing: number, dt: number): number {
  return lerp(current, target, 1 - Math.exp(-smoothing * dt));
}

export function distanceSq(ax: number, az: number, bx: number, bz: number): number {
  const dx = bx - ax;
  const dz = bz - az;
  return dx * dx + dz * dz;
}

export function distance(ax: number, az: number, bx: number, bz: number): number {
  return Math.sqrt(distanceSq(ax, az, bx, bz));
}

export function normalize(x: number, z: number): Vec2 {
  const len = Math.hypot(x, z);
  if (len < 1e-6) return { x: 0, z: 0 };
  return { x: x / len, z: z / len };
}

export function angleTo(fromX: number, fromZ: number, toX: number, toZ: number): number {
  return Math.atan2(toX - fromX, toZ - fromZ);
}

export function shortestAngle(from: number, to: number): number {
  let delta = (to - from) % TAU;
  if (delta > Math.PI) delta -= TAU;
  if (delta < -Math.PI) delta += TAU;
  return delta;
}

/** Turns `from` towards `to` by at most `step` radians. */
export function turnTowards(from: number, to: number, step: number): number {
  const delta = shortestAngle(from, to);
  return Math.abs(delta) <= step ? to : from + Math.sign(delta) * step;
}

/** Small, fast, deterministic 32-bit PRNG. */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x9e3779b9;
  }

  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  pick<T>(items: readonly T[]): T {
    return items[Math.floor(this.next() * items.length)] as T;
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }
}

export function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
}

export function costToText(cost: Cost): string {
  const labels: Record<ResourceType, string> = { food: 'F', wood: 'W', gold: 'G', stone: 'S' };
  return (Object.entries(cost) as [ResourceType, number][])
    .filter(([, amount]) => amount > 0)
    .map(([key, amount]) => `${amount}${labels[key]}`)
    .join(' ');
}

export function canAfford(bank: Record<ResourceType, number>, cost: Cost): boolean {
  return (Object.entries(cost) as [ResourceType, number][]).every(([key, amount]) => bank[key] >= amount);
}

export function payCost(bank: Record<ResourceType, number>, cost: Cost): void {
  for (const [key, amount] of Object.entries(cost) as [ResourceType, number][]) {
    bank[key] -= amount;
  }
}

export function refundCost(bank: Record<ResourceType, number>, cost: Cost, ratio = 1): void {
  for (const [key, amount] of Object.entries(cost) as [ResourceType, number][]) {
    bank[key] += amount * ratio;
  }
}

export function randomPointInCircle(rng: Rng, radius: number): Vec2 {
  const angle = rng.next() * TAU;
  const r = Math.sqrt(rng.next()) * radius;
  return { x: Math.cos(angle) * r, z: Math.sin(angle) * r };
}

export function weightedPick<T extends string>(rng: Rng, weights: Partial<Record<T, number>>): T {
  const entries = Object.entries(weights) as [T, number][];
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  let roll = rng.next() * total;
  for (const [key, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return key;
  }
  return entries[0]![0];
}

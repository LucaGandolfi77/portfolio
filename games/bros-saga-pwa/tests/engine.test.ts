import { describe, expect, it } from 'vitest';
import { FixedStepper, QualityGovernor } from '../src/game/FixedStep';

describe('FixedStepper', () => {
  const simulate = (frameMs: number, totalMs: number) => {
    const s = new FixedStepper(1 / 60);
    let simTime = 0; let steps = 0;
    for (let t = 0; t < totalMs - 1e-6; t += frameMs) s.advance(frameMs / 1000, (dt) => { simTime += dt; steps++; });
    return { simTime, steps };
  };
  it('advances the same simulated time at 20, 60 and 120 fps', () => {
    const a = simulate(50, 3000), b = simulate(1000 / 60, 3000), c = simulate(1000 / 120, 3000);
    expect(Math.abs(a.simTime - b.simTime)).toBeLessThan(1 / 60 + 1e-6);
    expect(Math.abs(c.simTime - b.simTime)).toBeLessThan(1 / 60 + 1e-6);
    expect(a.steps).toBeGreaterThanOrEqual(179);
  });
  it('regression: a slow 10 fps phone no longer loses half the time (old dt clamp was 50 ms)', () => {
    const r = simulate(100, 1000);
    expect(r.simTime).toBeCloseTo(1, 1);
  });
  it('reports only the first step of a frame as first (button edges read once)', () => {
    const s = new FixedStepper(1 / 60); const firsts: boolean[] = [];
    s.advance(0.05, (_dt, first) => firsts.push(first));
    expect(firsts).toEqual([true, false, false]);
  });
  it('caps huge gaps (resume from background) instead of spiralling', () => {
    const s = new FixedStepper(1 / 60); let n = 0;
    s.advance(10, () => n++);
    expect(n).toBe(15);
  });
});

describe('QualityGovernor', () => {
  it('drops to low quality after a sustained slowdown and recovers after a long smooth run', () => {
    const q = new QualityGovernor('auto');
    for (let i = 0; i < 200; i++) q.sample(40, 0.04);
    expect(q.level).toBe(1);
    for (let i = 0; i < 1000; i++) q.sample(16, 0.016);
    expect(q.level).toBe(2);
  });
  it('ignores single resume gaps', () => {
    const q = new QualityGovernor('auto');
    q.sample(5000, 5);
    expect(q.level).toBe(2);
  });
});

describe('InputManager', () => {
  it('a tap released before the next frame still counts for one frame', async () => {
    const listeners: Record<string, (e: unknown) => void> = {};
    (globalThis as unknown as { window: unknown }).window = { addEventListener: (n: string, f: (e: unknown) => void) => { listeners[n] = f; } };
    const { InputManager } = await import('../src/input/InputManager');
    const input = new InputManager();
    input.setTouch('a', true);
    input.setTouch('a', false);
    expect(input.frame().a).toBe(true);
    expect(input.frame().a).toBe(false);
    listeners.keydown({ code: 'KeyK', preventDefault() {} });
    listeners.keyup({ code: 'KeyK' });
    expect(input.frame().b).toBe(true);
    expect(input.frame().b).toBe(false);
  });
});

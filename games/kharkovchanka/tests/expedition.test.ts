import { describe, expect, it } from 'vitest';
import { resolveEnding, SECTORS } from '../src/data/expeditionData';
import { ExpeditionSim } from '../src/sim/ExpeditionSim';

describe('Kharkovchanka: The Long White Silence — Simulation Suite', () => {
  it('progresses across Antarctic sectors, reveals crevasses with Radar, and triggers dilemmas', () => {
    const sim = new ExpeditionSim(1958);
    expect(SECTORS.length).toBe(5);
    expect(sim.getSectorAt(0).id).toBe('mirny');
    expect(sim.getSectorAt(1000).id).toBe('vostok');

    expect(sim.pulseRadar()).toBe(true);
    expect(sim.crevasses.some((c) => c.revealed)).toBe(true);

    // Step forward in low gear until first dilemma triggers (~280 km)
    sim.setGear('low');
    for (let i = 0; i < 600; i++) {
      sim.step(0.1);
      if (sim.viewMode === 'dilemma') break;
    }
    expect(sim.viewMode).toBe('dilemma');
    expect(sim.activeDilemma).not.toBeNull();

    sim.resolveDilemmaChoice(0);
    expect(sim.viewMode).toBe('exterior');
    expect(sim.compassionScore).toBeGreaterThan(0);
  });

  it('supports cozy cabin warmth, borscht brewing, crew dialogues, and 3 philosophical endings', () => {
    const sim = new ExpeditionSim(1958);
    sim.cabinTempC = 8;
    sim.spirit = 60;
    expect(sim.brewMeal('borscht')).toBe(true);
    expect(sim.cabinTempC).toBeGreaterThan(8);
    expect(sim.spirit).toBeGreaterThan(60);

    const dlg = sim.talkToCrew();
    expect(dlg.lines.length).toBeGreaterThan(0);

    expect(resolveEnding(85, 5, 50).id).toBe('eternal_lantern');
    expect(resolveEnding(50, 1, 80).id).toBe('pole_of_memory');
    expect(resolveEnding(40, 1, 30).id).toBe('quiet_return');
  });
});

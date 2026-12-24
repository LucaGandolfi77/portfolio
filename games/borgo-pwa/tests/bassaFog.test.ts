import { afterEach, describe, expect, it } from 'vitest';
import { calendar } from '../src/simulation/TimeSystem';
import { fogDensity, fogReach, setStoryWeather, weatherAt } from '../src/simulation/WeatherSystem';
import { fogDelayNote } from '../src/game/mainline';
import { StreetMobility } from '../src/simulation/StreetMobility';
import { STREET_MISSIONS } from '../src/game/streetStories';

// calendar(): play starts at 17:00 on day 0; a season lasts three days.
const at = (day: number, hour: number) => (day * 1440 + hour * 60) - 17 * 60;

describe('la nebbia della Bassa', () => {
  afterEach(() => setStoryWeather(null));

  it('fills autumn and winter mornings on two days out of three, and leaves winter afternoons to the snow', () => {
    for (const day of [6, 8, 9, 11]) {
      const c = calendar(at(day, 7.5));
      expect(c.season, String(day)).toBeGreaterThanOrEqual(2);
      expect(c.weather, String(day)).toBe('fog');
      expect(c.mist).toBe(1);
      expect(fogReach(c.mist)).toBeLessThanOrEqual(80);
      expect(fogReach(c.mist)).toBeGreaterThanOrEqual(60);
    }
    expect(calendar(at(9, 17)).weather).toBe('snow');
    expect(calendar(at(9, 11)).weather).toBe('snow');
    // The third day of the cycle keeps the ordinary forecast.
    expect(weatherAt(7, 10 * 60, 2)).not.toBe('fog');
    expect(weatherAt(6, 10 * 60, 2)).toBe('fog');
  });

  it('keeps the light fog of spring and summer thin', () => {
    expect(fogDensity('fog', 1, 6 * 60, 0)).toBeCloseTo(0.45);
    expect(fogDensity('clear', 6, 7 * 60, 2)).toBe(0);
    expect(fogReach(0.45)).toBe(215);
  });

  it('lets a story bring the thick fog over any forecast or setting', () => {
    setStoryWeather('fog');
    const c = calendar(at(1, 15), 0, 'clear');
    expect(c.weather).toBe('fog');
    expect(c.mist).toBe(1);
    setStoryWeather(null);
    expect(calendar(at(1, 15), 0, 'clear').weather).toBe('clear');
    const mission = STREET_MISSIONS.find(m => m.id === 'nebbia')!;
    expect(mission.weather).toBe('fog');
    expect(mission.giver).toBe('rita');
    expect(mission.steps.some(s => s.kind === 'reach' && Math.hypot(s.at.x - 184, s.at.z + 86) < 20)).toBe(true);
  });

  it('shows the delay on the board', () => {
    expect(fogDelayNote('it')).toBe("ritardo 10' per nebbia");
    expect(fogDelayNote('en')).toMatch(/fog/);
  });

  it('slows the traffic down in thick fog', () => {
    const run = (pace: number) => {
      const sim = new StreetMobility();
      sim.pace = pace;
      const minute = 11 * 60;
      for (let i = 0; i < 200; i++) sim.update(1 / 10, minute + i / 600, { x: 99999, z: 99999 });
      const cars = sim.actors.filter(a => a.kind === 'car' && a.visible);
      return cars.reduce((n, a) => n + a.speed, 0) / Math.max(1, cars.length);
    };
    const clear = run(1), fog = run(0.55);
    expect(clear).toBeGreaterThan(0);
    expect(fog).toBeLessThan(clear * 0.75);
  });
});

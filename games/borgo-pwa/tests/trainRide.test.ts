import { describe, expect, it } from 'vitest';
import { endDistance, minutesUntilTrain, pointAlongTrack, railwayTime, trainStatus, trainWindow, TRAIN_STOP_DISTANCE } from '../src/game/train';

describe('the passenger service', () => {
  it('can wait for the exact departure service after midnight or on the next day', () => {
    expect(minutesUntilTrain(18 * 60 + 41)).toBe(1);
    expect(minutesUntilTrain(18 * 60 + 42)).toBe(0);
    expect(minutesUntilTrain(18 * 60 + 43)).toBe(1439);
    const offset = minutesUntilTrain(17 * 60);
    expect(trainStatus(railwayTime(0.5, offset)).phase).toBe('dwell');
    expect(trainStatus(railwayTime(30.5, offset)).phase).toBe('departing');
    expect(trainStatus(railwayTime(76.5, offset)).phase).toBe('dwell');
  });

  it('keeps the window beside its carriage during the entire outward and return trip', () => {
    for (let time = 0; time <= 76; time += 0.1) {
      const { distance } = trainStatus(time);
      const car = pointAlongTrack(distance);
      const view = trainWindow(distance, 3.3);
      expect(Math.hypot(view.x - car.x, view.z - car.z)).toBeCloseTo(1.65);
      expect(view.lookX * (view.x - car.x) + view.lookZ * (view.z - car.z)).toBeGreaterThan(0);
    }
    expect(trainWindow(trainStatus(0).distance, 0)).not.toEqual(trainWindow(endDistance(), 0));
    expect(trainWindow(trainStatus(76).distance, 3.3)).toEqual(trainWindow(TRAIN_STOP_DISTANCE, 3.3));
  });
});

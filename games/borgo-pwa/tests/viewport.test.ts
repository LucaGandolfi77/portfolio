import { describe, expect, it } from 'vitest';
import { MIN_VIEW_ASPECT, portraitZoom } from '../src/rendering/viewport';

describe('portraitZoom', () => {
  it('leaves desktop and landscape views alone', () => {
    expect(portraitZoom(16 / 9)).toBe(1);
    expect(portraitZoom(812 / 375)).toBe(1);
    expect(portraitZoom(MIN_VIEW_ASPECT)).toBe(1);
    expect(portraitZoom(0)).toBe(1);
    expect(portraitZoom(Number.NaN)).toBe(1);
  });

  it('widens a tall phone view so it shows as much side-to-side as a 0.72 screen', () => {
    const aspect = 375 / 812;
    const zoom = portraitZoom(aspect);
    expect(zoom).toBeLessThan(1);
    const fov = (55 * Math.PI) / 180;
    // Horizontal half-angle tangent with zoom equals the one at MIN_VIEW_ASPECT without it.
    const wide = (Math.tan(fov / 2) / zoom) * aspect;
    expect(wide).toBeCloseTo(Math.tan(fov / 2) * MIN_VIEW_ASPECT, 6);
  });

  it('never zooms out past 0.55 on very narrow windows', () => {
    expect(portraitZoom(0.2)).toBe(0.55);
  });
});

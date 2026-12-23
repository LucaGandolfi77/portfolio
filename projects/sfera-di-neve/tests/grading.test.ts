import { describe, expect, it } from 'vitest';
import {
  GRADE_IDS,
  GRADE_PRESETS,
  ColorGradeShader,
  gradeUniforms,
  lerpGradeUniforms,
} from '../src/render/colorGrade';
import { QUALITY_PROFILES, qualityFromQuery, resolveAutoQuality, resolveQuality } from '../src/core/quality';

describe('color grading', () => {
  it('definisce quattro preset distinti e validi', () => {
    expect(GRADE_IDS).toHaveLength(4);
    expect(new Set(GRADE_IDS).size).toBe(4);
    for (const id of GRADE_IDS) {
      const p = GRADE_PRESETS[id];
      expect(p.label.length).toBeGreaterThan(2);
      expect(p.description.length).toBeGreaterThan(8);
      expect(p.exposure).toBeGreaterThan(0.5);
      expect(p.contrast).toBeGreaterThan(0.7);
      expect(p.saturation).toBeGreaterThan(0.5);
      expect(p.gamma.every((v) => v > 0.5)).toBe(true);
      for (const key of ['vignette', 'grain', 'aberration'] as const) {
        expect(p[key]).toBeGreaterThanOrEqual(0);
        expect(p[key]).toBeLessThanOrEqual(1);
      }
    }
    expect(GRADE_PRESETS.cinema.lift[2]).toBeGreaterThan(GRADE_PRESETS.naturale.lift[2]);
    expect(GRADE_PRESETS.caldo.temperature).toBeGreaterThan(GRADE_PRESETS.polare.temperature);
    expect(GRADE_PRESETS.cinema.contrast).toBeGreaterThan(GRADE_PRESETS.naturale.contrast);
  });

  it('gradeUniforms copia i valori del preset e lerpGradeUniforms interpola', () => {
    const nat = gradeUniforms('naturale');
    const caldo = gradeUniforms('caldo');
    expect(nat.uExposure).toBe(GRADE_PRESETS.naturale.exposure);
    expect(nat.uGain.x).toBe(GRADE_PRESETS.naturale.gain[0]);
    const cur = gradeUniforms('naturale');
    lerpGradeUniforms(cur, caldo, 0.5);
    expect(cur.uExposure).toBeCloseTo(
      (GRADE_PRESETS.naturale.exposure + GRADE_PRESETS.caldo.exposure) / 2,
      5,
    );
    expect(cur.uLift.x).toBeCloseTo(
      (GRADE_PRESETS.naturale.lift[0] + GRADE_PRESETS.caldo.lift[0]) / 2,
      5,
    );
    expect(cur.uTemperature).toBeCloseTo(
      (GRADE_PRESETS.naturale.temperature + GRADE_PRESETS.caldo.temperature) / 2,
      5,
    );
    // clamp
    lerpGradeUniforms(cur, caldo, 4);
    expect(cur.uExposure).toBeCloseTo(GRADE_PRESETS.caldo.exposure, 5);
  });

  it('lo shader di grading dichiara tutti gli uniform usati', () => {
    for (const key of [
      'tDiffuse',
      'uExposure',
      'uTemperature',
      'uContrast',
      'uSaturation',
      'uLift',
      'uGamma',
      'uGain',
      'uVignette',
      'uGrain',
      'uAberration',
    ]) {
      expect(key in ColorGradeShader.uniforms).toBe(true);
    }
    expect(ColorGradeShader.fragmentShader).toContain('texture2D(tDiffuse');
    expect(ColorGradeShader.fragmentShader).toContain('uSaturation');
  });
});

describe('qualità grafica', () => {
  it('auto sceglie bassa su software renderer, media su hardware modesto, alta altrimenti', () => {
    expect(resolveAutoQuality({ softwareRenderer: true, memory: 16, cores: 16 })).toBe('low');
    expect(resolveAutoQuality({ memory: 4, cores: 8 })).toBe('med');
    expect(resolveAutoQuality({ memory: 8, cores: 4 })).toBe('med');
    expect(resolveAutoQuality({ memory: 8, cores: 8, touch: true, smallScreen: true })).toBe('med');
    expect(resolveAutoQuality({ memory: 8, cores: 8, touch: false, smallScreen: false })).toBe('high');
    expect(resolveAutoQuality({ memory: 16, cores: 16, reducedMotion: true })).toBe('med');
  });

  it('resolveQuality rispetta la scelta esplicita e i profili sono coerenti', () => {
    const high = resolveQuality('high', { softwareRenderer: true });
    expect(high.tier).toBe('high');
    expect(high.snowCount).toBe(2600);
    expect(high.dof).toBe(true);
    const low = resolveQuality('low', { memory: 32, cores: 32 });
    expect(low.tier).toBe('low');
    expect(low.dof).toBe(false);
    expect(low.snowCount).toBeLessThan(high.snowCount);
    expect(QUALITY_PROFILES.low.dpr).toBeLessThanOrEqual(1);
    expect(QUALITY_PROFILES.med.snowCount).toBeGreaterThanOrEqual(1500);
  });

  it('legge ?q=low|med|high|auto e ignora valori non validi', () => {
    expect(qualityFromQuery('?q=low&t=portomarina')).toBe('low');
    expect(qualityFromQuery('?q=med')).toBe('med');
    expect(qualityFromQuery('?q=high')).toBe('high');
    expect(qualityFromQuery('?q=auto')).toBe('auto');
    expect(qualityFromQuery('?q=ultra')).toBeNull();
    expect(qualityFromQuery('')).toBeNull();
  });
});

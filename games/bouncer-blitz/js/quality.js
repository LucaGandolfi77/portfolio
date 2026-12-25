// Adaptive 3-tier Graphics Quality System (BASSO / MEDIO / ALTO) with automatic device & FPS detection.

export const QUALITY_PRESETS = {
  low: {
    id: 'low',
    label: 'BASSO',
    sub: 'Max FPS / Batteria',
    dprCap2d: 1.0,
    dprCap3d: 1.0,
    shadows3d: false,
    shadowMapSize: 512,
    rimLight3d: false,
    muzzleLight3d: false,
    neonAccents3d: false,
    skylineVisible: false,
    fogDensity: 0.0225,
    exposure: 1.02,
    particleScale: 0.42,
    maxParticles3d: 72,
    maxShells3d: 28,
    glowEffects2d: false,
    detailedFloor2d: false,
  },
  medium: {
    id: 'medium',
    label: 'MEDIO',
    sub: 'Bilanciato',
    dprCap2d: 1.5,
    dprCap3d: 1.5,
    shadows3d: false,
    shadowMapSize: 1024,
    rimLight3d: true,
    muzzleLight3d: true,
    neonAccents3d: false,
    skylineVisible: true,
    fogDensity: 0.0175,
    exposure: 1.05,
    particleScale: 0.75,
    maxParticles3d: 120,
    maxShells3d: 52,
    glowEffects2d: true,
    detailedFloor2d: true,
  },
  high: {
    id: 'high',
    label: 'ALTO',
    sub: 'Ombre & Ultra HD',
    dprCap2d: 2.0,
    dprCap3d: 2.0,
    shadows3d: true,
    shadowMapSize: 1024,
    rimLight3d: true,
    muzzleLight3d: true,
    neonAccents3d: true,
    skylineVisible: true,
    fogDensity: 0.0145,
    exposure: 1.09,
    particleScale: 1.0,
    maxParticles3d: 160,
    maxShells3d: 70,
    glowEffects2d: true,
    detailedFloor2d: true,
  },
};

/**
 * Detect recommended graphics tier ('low' | 'medium' | 'high') from device hardware & WebGL GPU info.
 */
export function detectDeviceQuality(glContext = null) {
  let score = 0;

  const cores = navigator.hardwareConcurrency || 4;
  if (cores >= 8) score += 3;
  else if (cores >= 6) score += 2;
  else if (cores >= 4) score += 1;
  else score -= 1;

  const mem = navigator.deviceMemory || 0;
  if (mem >= 8) score += 2;
  else if (mem >= 4) score += 1;
  else if (mem > 0 && mem <= 2) score -= 2;

  const ua = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(ua) || (navigator.maxTouchPoints > 1 && window.innerWidth < 1024);
  if (isMobile) score -= 1;

  // Inspect WebGL GPU renderer if available
  let gpuStr = '';
  try {
    let gl = glContext;
    if (!gl) {
      const c = document.createElement('canvas');
      gl = c.getContext('webgl2') || c.getContext('webgl');
    }
    if (gl) {
      const dbg = gl.getExtension('WEBGL_debug_renderer_info');
      gpuStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
    }
  } catch (_) {}

  const gpuLower = gpuStr.toLowerCase();
  if (/swiftshader|llvmpipe|software|microsoft basic|warp|subzero/i.test(gpuLower)) {
    return { tier: 'low', reason: 'Software GPU', gpu: gpuStr };
  }
  if (/mali-4|mali-t|adreno\s*\(tm\)\s*[345]\d\d|powervr|sgx|intel.*hd\s*(4000|4400|520)/i.test(gpuLower)) {
    score -= 2;
  } else if (/apple\s*m[1-9]|apple\s*gpu|rtx|gtx\s*1[06]|radeon\s*rx|adreno\s*\(tm\)\s*[78]\d\d/i.test(gpuLower)) {
    score += 2;
  }

  let tier = 'medium';
  if (score >= 4) tier = 'high';
  else if (score <= 0) tier = 'low';

  return { tier, reason: isMobile ? 'Mobile' : 'Desktop', gpu: gpuStr };
}

/**
 * Runtime FPS monitor that smoothly steps down graphics quality when in AUTO mode on struggling devices.
 */
export class AdaptiveQualityMonitor {
  constructor() {
    this.accumTime = 0;
    this.frames = 0;
    this.cooldown = 4.0;
    this.lowStrikes = 0;
  }

  reset() {
    this.accumTime = 0;
    this.frames = 0;
    this.cooldown = 4.0;
    this.lowStrikes = 0;
  }

  /**
   * Feed raw frame delta time (seconds). Returns a lower tier ('medium' | 'low') if downgrade is advised, else null.
   */
  sample(rawDt, currentTier) {
    if (currentTier === 'low') return null;
    if (rawDt <= 0 || rawDt > 0.25) return null; // Ignore tab-switch pauses

    if (this.cooldown > 0) {
      this.cooldown -= rawDt;
      return null;
    }

    this.accumTime += rawDt;
    this.frames += 1;

    if (this.accumTime < 3.0) return null;

    const avgFps = this.frames / this.accumTime;
    this.accumTime = 0;
    this.frames = 0;

    const threshold = currentTier === 'high' ? 36 : 28;
    if (avgFps < threshold) {
      this.lowStrikes += 1;
      if (this.lowStrikes >= 2) {
        this.lowStrikes = 0;
        this.cooldown = 8.0;
        return currentTier === 'high' ? 'medium' : 'low';
      }
    } else {
      this.lowStrikes = 0;
    }
    return null;
  }
}

/* Adaptive quality: watches frame times and steps the quality down (never up, so it cannot flap) when the device cannot keep the target. */
export const LEVELS = ['high', 'medium', 'low'];
export function createGovernor({ target = 50, window = 2, strikes = 3 } = {}) {
  let acc = 0, n = 0, bad = 0;
  return {
    /** Feed one frame (seconds). Returns the new quality name when it should drop, else null. */
    frame(dt, level) {
      if (!(dt > 0) || dt > 0.25) return null;                 // a stall (tab switch, load) is not a performance signal
      acc += dt; n++;
      if (acc < window) return null;
      const fps = n / acc; acc = n = 0;
      bad = fps < target ? bad + 1 : 0;
      if (bad < strikes) return null;
      bad = 0; const i = LEVELS.indexOf(level);
      return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1] : null;
    },
  };
}
/** True when the browser draws WebGL with the processor instead of a graphics chip (SwiftShader, llvmpipe, Windows' basic driver). */
export const isSoftware = (name) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name || '');
let soft = null;
export function softwareGL(make = () => document.createElement('canvas').getContext('webgl2')) {
  if (soft !== null) return soft;
  try { const gl = make(), x = gl.getExtension('WEBGL_debug_renderer_info'); soft = isSoftware(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); gl.getExtension('WEBGL_lose_context')?.loseContext(); } catch { soft = false; }
  return soft;
}
/** The first-run value of "reduce motion": the system preference. */
export const defaultReduce = (mm = typeof matchMedia === 'function' ? matchMedia : null) => { try { return !!mm?.('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };

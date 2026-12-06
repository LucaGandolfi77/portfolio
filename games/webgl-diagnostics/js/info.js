/* GPU Lab — capability collection.
 * Everything here is read-only probing: each temporary WebGL context is
 * released (WEBGL_lose_context) as soon as the parameters are collected.
 */

const COMMON_REFRESH = [60, 75, 90, 100, 120, 144, 165, 180, 240, 360];

export const fmtInt = (value) => (typeof value === 'number' && Number.isFinite(value)
  ? value.toLocaleString('it-IT')
  : String(value ?? '—'));

export const fmtBytes = (value) => {
  if (!Number.isFinite(value)) return '—';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let v = value;
  let i = 0;
  while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
  return `${v >= 10 || i === 0 ? Math.round(v) : v.toFixed(1)} ${units[i]}`;
};

function safeGet(gl, key) {
  if (!gl || gl[key] === undefined) return null;
  try {
    const value = gl.getParameter(gl[key]);
    if (value === null || value === undefined) return null;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value;
    if (typeof value === 'string') return value;
    if (value.length !== undefined) return Array.from(value);
    return String(value);
  } catch {
    return null;
  }
}

function formatParam(value, suffix = '') {
  if (value === null || value === undefined) return '—';
  if (Array.isArray(value)) return value.map((v) => fmtInt(Number(v))).join(' × ') + suffix;
  if (typeof value === 'number') return fmtInt(value) + suffix;
  if (typeof value === 'boolean') return value ? 'Sì' : 'No';
  return String(value) + suffix;
}

function detectSoftware(renderer) {
  const r = String(renderer || '').toLowerCase();
  return ['swiftshader', 'llvmpipe', 'lavapipe', 'software rasterizer', 'microsoft basic render', 'softpipe']
    .some((needle) => r.includes(needle));
}

function gpuFamily(renderer) {
  const r = String(renderer || '').toLowerCase();
  if (!r) return 'GPU';
  if (detectSoftware(r)) return 'Software';
  if (r.includes('apple')) return 'Apple';
  if (r.includes('nvidia') || r.includes('geforce') || r.includes('quadro') || r.includes('rtx') || r.includes('gtx')) return 'NVIDIA';
  if (r.includes('amd') || r.includes('radeon') || r.includes('firepro')) return 'AMD';
  if (r.includes('intel') || r.includes('iris') || r.includes('uhd') || r.includes('arc')) return 'Intel';
  if (r.includes('adreno')) return 'Qualcomm';
  if (r.includes('mali')) return 'ARM';
  if (r.includes('powervr')) return 'PowerVR';
  if (r.includes('imagination')) return 'Imagination';
  if (r.includes('vivante')) return 'Vivante';
  return 'GPU';
}

function shortRenderer(renderer) {
  let s = String(renderer || '').trim();
  if (!s) return 'Renderer sconosciuto';
  s = s.replace(/^ANGLE \(/, '').replace(/\)$/, '');
  const comma = s.indexOf(',');
  if (comma > 0) s = s.slice(0, comma);
  return s.replace(/\s+/g, ' ').slice(0, 84);
}

function createGL(kind) {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const attrs = {
    alpha: false,
    antialias: false,
    depth: true,
    stencil: false,
    premultipliedAlpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: false,
  };
  try {
    if (kind === 'webgl2') return { gl: canvas.getContext('webgl2', attrs), kind, canvas };
    return { gl: canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs), kind, canvas };
  } catch {
    return { gl: null, kind, canvas };
  }
}

function release(canvas, gl) {
  try { gl?.getExtension('WEBGL_lose_context')?.loseContext(); } catch { /* noop */ }
  canvas.width = canvas.height = 0;
}

export function collectCapabilities() {
  const webgl1Probe = createGL('webgl1');
  const webgl1 = !!webgl1Probe.gl;
  const webgl2Probe = createGL('webgl2');
  const webgl2 = !!webgl2Probe.gl;
  const chosen = webgl2 ? webgl2Probe : webgl1Probe;
  const gl = chosen.gl;
  const available = !!gl;

  if (!available) {
    release(webgl1Probe.canvas, webgl1Probe.gl);
    release(webgl2Probe.canvas, webgl2Probe.gl);
    return {
      available: false, webgl1: false, webgl2: false, contextType: null,
      version: '—', glsl: '—', vendor: '—', renderer: '—',
      unmaskedVendor: null, unmaskedRenderer: null, bestRenderer: 'WebGL non disponibile',
      software: false, gpuFamily: 'Nessuna GPU', shortRenderer: 'Nessuna GPU',
      attrs: {}, limits: [], features: [], extensions: [], maxAnisotropy: 0,
      generatedAt: new Date().toISOString(),
    };
  }

  const extensions = (gl.getSupportedExtensions() || []).slice().sort((a, b) => a.localeCompare(b));
  const extLower = extensions.map((x) => x.toLowerCase());
  const hasExt = (name) => extLower.includes(name.toLowerCase());

  const dbg = gl.getExtension('WEBGL_debug_renderer_info');
  const unmaskedVendor = dbg ? String(gl.getParameter(dbg.UNMASKED_VENDOR_WEBGL) || '') : null;
  const unmaskedRenderer = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : null;
  const vendor = String(safeGet(gl, 'VENDOR') || '');
  const renderer = String(safeGet(gl, 'RENDERER') || '');
  const bestRenderer = unmaskedRenderer || renderer || 'Renderer sconosciuto';
  const anisot = gl.getExtension('EXT_texture_filter_anisotropic')
    || gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic')
    || gl.getExtension('MOZ_EXT_texture_filter_anisotropic');
  const maxAnisotropy = anisot ? Number(gl.getParameter(anisot.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;

  const raw = (key) => safeGet(gl, key);
  const maxSamples = webgl2 ? raw('MAX_SAMPLES') : null;
  const compressedFormats = webgl2 ? raw('COMPRESSED_TEXTURE_FORMATS') : null;
  const extAttrs = gl.getContextAttributes ? gl.getContextAttributes() : {};

  const compressionNames = [
    'WEBGL_compressed_texture_s3tc',
    'WEBGL_compressed_texture_s3tc_srgb',
    'WEBGL_compressed_texture_etc',
    'WEBGL_compressed_texture_etc1',
    'WEBGL_compressed_texture_astc',
    'EXT_texture_compression_bptc',
    'WEBGL_compressed_texture_pvrtc',
  ].filter(hasExt);

  const feature = (id, label, ok, detail) => ({ id, label, ok: !!ok, detail: detail || (ok ? 'Sì' : 'No') });
  const features = [
    feature('webgl2', 'WebGL 2', webgl2, webgl2 ? 'Core' : 'Non disponibile'),
    feature('floatTex', 'Float textures', webgl2 || hasExt('OES_texture_float'), webgl2 ? 'Core WebGL 2' : 'OES_texture_float'),
    feature('halfFloat', 'Half-float', webgl2 || hasExt('OES_texture_half_float'), webgl2 ? 'Core WebGL 2' : 'OES_texture_half_float'),
    feature('floatLinear', 'Float linear', webgl2 || hasExt('OES_texture_float_linear'), webgl2 ? 'Core WebGL 2' : 'OES_texture_float_linear'),
    feature('depthTex', 'Depth texture', webgl2 || hasExt('WEBGL_depth_texture'), webgl2 ? 'Core WebGL 2' : 'WEBGL_depth_texture'),
    feature('vao', 'Vertex Array Object', webgl2 || hasExt('OES_vertex_array_object'), webgl2 ? 'Core WebGL 2' : 'OES_vertex_array_object'),
    feature('instancing', 'Instancing', webgl2 || hasExt('ANGLE_instanced_arrays'), webgl2 ? 'Core WebGL 2' : 'ANGLE_instanced_arrays'),
    feature('drawBuffers', 'Draw buffers', webgl2 || hasExt('WEBGL_draw_buffers'), webgl2 ? 'Core WebGL 2' : 'WEBGL_draw_buffers'),
    feature('msaa', 'MSAA', Number(maxSamples) > 1, maxSamples ? `${fmtInt(Number(maxSamples))}× samples` : 'Non esposto'),
    feature('compressed', 'Texture compresse', webgl2 ? (compressedFormats?.length > 0 || compressionNames.length > 0) : compressionNames.length > 0,
      compressionNames.length ? `${compressionNames.length} formati` : (compressedFormats?.length ? `${compressedFormats.length} formati core` : 'Nessuna')),
    feature('aniso', 'Anisotropic filtering', maxAnisotropy > 1, maxAnisotropy > 1 ? `${fmtInt(maxAnisotropy)}×` : 'Non disponibile'),
    feature('parallel', 'Parallel shader compile', hasExt('KHR_parallel_shader_compile'), 'KHR_parallel_shader_compile'),
    feature('timer', 'GPU timer query', hasExt('EXT_disjoint_timer_query') || hasExt('EXT_disjoint_timer_query_webgl2'), 'EXT_disjoint_timer_query'),
    feature('debugInfo', 'Debug renderer info', !!unmaskedRenderer, unmaskedRenderer ? 'Non mascherato' : 'Solo renderer mascherato'),
    feature('floatRT', 'Float render target', hasExt('EXT_color_buffer_float') || hasExt('WEBGL_color_buffer_float'), 'EXT_color_buffer_float'),
    feature('srgb', 'sRGB framebuffer', webgl2 || hasExt('EXT_sRGB'), webgl2 ? 'Core WebGL 2' : 'EXT_sRGB'),
    feature('multiDraw', 'Multi draw', hasExt('WEBGL_multi_draw'), 'WEBGL_multi_draw'),
    feature('webgpu', 'WebGPU', false, 'Verifica in corso…'),
  ];

  const limit = (label, value, suffix = '') => ({
    label,
    value: formatParam(value, suffix),
    raw: value,
  });
  const limits = [
    limit('Texture max', raw('MAX_TEXTURE_SIZE')),
    limit('Cube map max', raw('MAX_CUBE_MAP_TEXTURE_SIZE')),
    limit('Renderbuffer max', raw('MAX_RENDERBUFFER_SIZE')),
    limit('Viewport max', raw('MAX_VIEWPORT_DIMS')),
    limit('Vertex attributi', raw('MAX_VERTEX_ATTRIBS')),
    limit('Vertex uniform', raw('MAX_VERTEX_UNIFORM_VECTORS')),
    limit('Fragment uniform', raw('MAX_FRAGMENT_UNIFORM_VECTORS')),
    limit('Varying', raw('MAX_VARYING_VECTORS')),
    limit('Texture unit', raw('MAX_TEXTURE_IMAGE_UNITS')),
    limit('Texture unit combinate', raw('MAX_COMBINED_TEXTURE_IMAGE_UNITS')),
    limit('MSAA samples', maxSamples),
    limit('Draw buffer', webgl2 ? raw('MAX_DRAW_BUFFERS') : null),
    limit('Color attachment', webgl2 ? raw('MAX_COLOR_ATTACHMENTS') : null),
    limit('Uniform buffer', webgl2 ? raw('MAX_UNIFORM_BUFFER_BINDINGS') : null),
    limit('3D texture max', webgl2 ? raw('MAX_3D_TEXTURE_SIZE') : null),
    limit('Array layers', webgl2 ? raw('MAX_ARRAY_TEXTURE_LAYERS') : null),
    limit('Element index max', webgl2 ? raw('MAX_ELEMENT_INDEX') : null),
    limit('Anisotropy max', maxAnisotropy || null, maxAnisotropy > 1 ? '×' : ''),
  ].filter((item) => item.value !== '—');

  const capabilities = {
    available: true,
    webgl1,
    webgl2,
    contextType: webgl2 ? 'webgl2' : 'webgl1',
    version: String(safeGet(gl, 'VERSION') || '—'),
    glsl: String(safeGet(gl, 'SHADING_LANGUAGE_VERSION') || '—'),
    vendor: vendor || '—',
    renderer: renderer || '—',
    unmaskedVendor,
    unmaskedRenderer,
    bestRenderer,
    shortRenderer: shortRenderer(bestRenderer),
    gpuFamily: gpuFamily(bestRenderer),
    software: detectSoftware(bestRenderer),
    attrs: extAttrs,
    maxAnisotropy,
    compressedFormats: Array.isArray(compressedFormats) ? compressedFormats.length : 0,
    limits,
    features,
    extensions,
    generatedAt: new Date().toISOString(),
  };

  release(webgl1Probe.canvas, webgl1Probe.gl);
  if (webgl2Probe !== chosen) release(webgl2Probe.canvas, webgl2Probe.gl);
  release(chosen.canvas, chosen.gl);
  return capabilities;
}

export async function getWebGPUInfo() {
  if (!('gpu' in navigator) || !navigator.gpu) {
    return {
      available: false,
      reason: 'WebGPU non è esposto da questo browser.',
      info: null,
      features: [],
      limits: {},
    };
  }
  try {
    const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
    if (!adapter) {
      return { available: false, reason: 'Nessun adapter WebGPU disponibile (driver bloccato o GPU non compatibile).', info: null, features: [], limits: {} };
    }
    let info = adapter.info || null;
    if (!info && typeof adapter.requestAdapterInfo === 'function') {
      try { info = await adapter.requestAdapterInfo(); } catch { info = null; }
    }
    const features = adapter.features ? Array.from(adapter.features) : [];
    const limits = adapter.limits || {};
    return {
      available: true,
      reason: '',
      info: {
        vendor: info?.vendor || '—',
        architecture: info?.architecture || '—',
        device: info?.device || '—',
        description: info?.description || '',
      },
      features,
      limits: {
        maxTextureDimension2D: limits.maxTextureDimension2D,
        maxBufferSize: limits.maxBufferSize,
        maxStorageBufferBindingSize: limits.maxStorageBufferBindingSize,
        maxComputeWorkgroupSizeX: limits.maxComputeWorkgroupSizeX,
        maxBindGroups: limits.maxBindGroups,
      },
    };
  } catch (error) {
    return {
      available: false,
      reason: error?.message || 'Richiesta adapter WebGPU fallita.',
      info: null,
      features: [],
      limits: {},
    };
  }
}

export function estimateRefreshRate(duration = 500) {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function') {
      resolve(null);
      return;
    }
    const deltas = [];
    let first = 0;
    let last = 0;
    const step = (t) => {
      if (!first) { first = t; last = t; requestAnimationFrame(step); return; }
      const dt = t - last;
      last = t;
      if (dt > 0 && dt < 100) deltas.push(dt);
      if (t - first < duration) {
        requestAnimationFrame(step);
        return;
      }
      if (deltas.length < 4) { resolve(null); return; }
      deltas.sort((a, b) => a - b);
      deltas.shift();
      const median = deltas[Math.floor(deltas.length / 2)];
      const hz = median > 0 ? 1000 / median : null;
      if (!hz) { resolve(null); return; }
      const snapped = COMMON_REFRESH.reduce((best, candidate) => (
        Math.abs(candidate - hz) < Math.abs(best - hz) ? candidate : best
      ), COMMON_REFRESH[0]);
      resolve(Math.abs(snapped - hz) <= 7 ? snapped : Math.round(hz));
    };
    requestAnimationFrame(step);
  });
}

function browserName(ua) {
  const tests = [
    ['Edg/', 'Edge'],
    ['OPR/', 'Opera'],
    ['SamsungBrowser/', 'Samsung Internet'],
    ['Firefox/', 'Firefox'],
    ['Chrome/', 'Chrome'],
    ['Safari/', 'Safari'],
  ];
  for (const [marker, name] of tests) {
    if (ua.includes(marker)) {
      const version = ua.split(marker)[1]?.split(/[.\s]/)[0];
      return version ? `${name} ${version}` : name;
    }
  }
  return 'Browser sconosciuto';
}

function osName(ua) {
  const pairs = [
    [/Windows NT 10/, 'Windows 10/11'],
    [/Windows NT 6\.3/, 'Windows 8.1'],
    [/Windows NT 6\.2/, 'Windows 8'],
    [/Windows NT 6\.1/, 'Windows 7'],
    [/Android ([\d.]+)/, 'Android'],
    [/iPhone|iPad|iPod/, 'iOS / iPadOS'],
    [/Mac OS X ([\d_]+)/, 'macOS'],
    [/CrOS/, 'ChromeOS'],
    [/Linux/, 'Linux'],
  ];
  for (const [regex, name] of pairs) {
    const match = ua.match(regex);
    if (match) {
      if (name === 'Android' && match[1]) return `Android ${match[1]}`;
      if (name === 'macOS' && match[1]) return `macOS ${match[1].replaceAll('_', '.')}`;
      return name;
    }
  }
  return 'Sistema sconosciuto';
}

export async function getDeviceInfo() {
  const ua = navigator.userAgent || '';
  const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
  let refresh = await estimateRefreshRate();
  if (!refresh) {
    // Startup work (GLB decode, shader compilation) can starve rAF for the
    // first measurement; try once more on a quieter frame.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    refresh = await estimateRefreshRate(700);
  }
  const screenW = window.screen?.width || 0;
  const screenH = window.screen?.height || 0;
  return {
    browser: browserName(ua),
    os: osName(ua),
    platform: navigator.userAgentData?.platform || navigator.platform || '—',
    ua,
    cores: navigator.hardwareConcurrency || null,
    memoryGB: navigator.deviceMemory || null,
    dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
    screen: `${screenW} × ${screenH}`,
    viewport: `${window.innerWidth} × ${window.innerHeight}`,
    colorDepth: window.screen?.colorDepth || null,
    refresh,
    touch: navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches,
    reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    colorScheme: matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light',
    language: navigator.language || '—',
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || '—',
    online: navigator.onLine,
    connection: conn.effectiveType ? String(conn.effectiveType).toUpperCase() : '—',
    downlink: Number.isFinite(conn.downlink) ? conn.downlink : null,
    rtt: Number.isFinite(conn.rtt) ? conn.rtt : null,
    standalone: matchMedia('(display-mode: standalone)').matches || navigator.standalone === true,
  };
}

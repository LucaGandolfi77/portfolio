/* GPU Lab — benchmark engine.
 *
 * Three GPU-bound probes plus a shader-compilation probe. Every batch is
 * forced to completion with readPixels, so the wall-clock time is real GPU
 * work instead of JavaScript queueing. The probes use fixed workloads; only
 * the render resolution and the measurement window change with quality, so
 * the raw rates stay comparable between runs.
 */

export const QUALITY = {
  quick: {
    id: 'quick', label: 'Rapido', width: 640, height: 360,
    duration: 900, warmup: 240, description: '640 × 360 · ~5 secondi',
  },
  standard: {
    id: 'standard', label: 'Standard', width: 960, height: 540,
    duration: 1500, warmup: 320, description: '960 × 540 · ~8 secondi',
  },
  deep: {
    id: 'deep', label: 'Profondo', width: 1280, height: 720,
    duration: 2200, warmup: 420, description: '1280 × 720 · ~11 secondi',
  },
};

export const PROBE = {
  fillIterations: 24,
  textureTaps: 8,
  geometryTriangles: 360_000,
  geometryColumns: 600,
  geometryRows: 300,
  compileInstructions: 420,
};

export const REFERENCES = {
  fill: 350e6,     // pixels / second, heavy ALU fragment shader
  texture: 10e9,   // texels / second, 8 taps
  geometry: 500e6, // triangles / second
};

export const TIERS = [
  { id: 'software', min: 0, label: 'Software', note: 'Rasterizzazione software o hardware molto limitato: meglio restare su scene leggere.' },
  { id: 'entry', min: 50, label: 'Entry', note: 'GPU integrata o mobile: UI e 3D semplice, con qualche rinuncia sugli effetti.' },
  { id: 'balanced', min: 130, label: 'Balanced', note: 'Buona accelerazione: giochi 3D, shader e risoluzioni comuni senza problemi.' },
  { id: 'fast', min: 280, label: 'Fast', note: 'GPU veloce: alta risoluzione, post-processing e scene con molti draw call.' },
  { id: 'high', min: 550, label: 'High-end', note: 'Fascia alta: margine ampio per rendering complesso e workload moderni.' },
  { id: 'extreme', min: 900, label: 'Extreme', note: 'Prestazioni estreme: il renderer non suda nemmeno con carichi pesanti.' },
];

export function tierForScore(score) {
  let tier = TIERS[0];
  for (const candidate of TIERS) if (score >= candidate.min) tier = candidate;
  return tier;
}

export function computeScore({ fill, texture, geometry }) {
  const ratio = {
    fill: fill.pps / REFERENCES.fill,
    texture: texture.tps / REFERENCES.texture,
    geometry: geometry.tps / REFERENCES.geometry,
  };
  const weighted = 0.42 * ratio.fill + 0.28 * ratio.texture + 0.30 * ratio.geometry;
  return Math.max(1, Math.round(weighted * 100));
}

function precision(gl) {
  try {
    const high = gl.getShaderPrecisionFormat(gl.FRAGMENT_SHADER, gl.HIGH_FLOAT);
    return high && high.precision > 0 ? 'highp' : 'mediump';
  } catch {
    return 'mediump';
  }
}

function makeProgram(gl, vertexSource, fragmentSource) {
  const compile = (type, source) => {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader) || 'errore sconosciuto';
      gl.deleteShader(shader);
      throw new Error(`Compilazione shader fallita: ${log}`);
    }
    return shader;
  };
  const vs = compile(gl.VERTEX_SHADER, vertexSource);
  const fs = compile(gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) || 'errore sconosciuto';
    gl.deleteProgram(program);
    throw new Error(`Link del programma fallito: ${log}`);
  }
  return program;
}

function createContext(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const attrs = {
    alpha: false,
    antialias: false,
    depth: false,
    stencil: false,
    premultipliedAlpha: false,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
    failIfMajorPerformanceCaveat: false,
  };
  let gl = null;
  try { gl = canvas.getContext('webgl2', attrs); } catch { gl = null; }
  const isGL2 = !!gl;
  if (!gl) {
    try { gl = canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs); } catch { gl = null; }
  }
  if (!gl) throw new Error('Impossibile creare un contesto WebGL per il benchmark.');
  return { canvas, gl, isGL2 };
}

function fillShaderSources(precisionToken) {
  return {
    vertex: `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `,
    fragment: `
      precision ${precisionToken} float;
      varying vec2 vUv;
      uniform vec2 uRes;
      uniform float uTime;
      void main() {
        vec2 p = (vUv - 0.5) * vec2(uRes.x / uRes.y, 1.0);
        float v = 0.0;
        for (int i = 0; i < ${PROBE.fillIterations}; i++) {
          float f = float(i) + 1.0;
          v += sin(p.x * f * 1.73 + uTime * 0.71 + cos(p.y * f * 1.31 - uTime * 0.43));
          v += cos(p.y * f * 2.11 - uTime * 0.53 + sin(p.x * f * 1.13 + uTime * 0.31));
          v *= 0.9993;
        }
        vec3 col = 0.5 + 0.5 * cos(vec3(0.0, 2.0, 4.0) + v * 0.7 + uTime * 0.11);
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

function textureShaderSources(precisionToken) {
  return {
    vertex: `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `,
    fragment: `
      precision ${precisionToken} float;
      varying vec2 vUv;
      uniform sampler2D uTex;
      uniform float uTime;
      void main() {
        vec2 uv = vUv + uTime * 0.0005;
        vec4 c = vec4(0.0);
        for (int i = 0; i < ${PROBE.textureTaps}; i++) {
          float f = float(i);
          vec2 offset = vec2(cos(f * 2.399), sin(f * 2.399)) * 0.071;
          c += texture2D(uTex, uv + offset);
        }
        gl_FragColor = vec4(c.rgb * ${(1 / PROBE.textureTaps).toFixed(6)}, 1.0);
      }
    `,
  };
}

function geometryShaderSources() {
  return {
    vertex: `
      attribute vec3 aPos;
      uniform float uTime;
      varying vec3 vCol;
      void main() {
        vec3 p = aPos;
        p.z = sin(uTime + p.x * 4.0 + p.y * 3.0) * 0.12;
        gl_Position = vec4(p, 1.0);
        vCol = vec3(
          0.45 + 0.4 * sin(p.x * 2.0 + uTime),
          0.5 + 0.4 * sin(p.y * 2.3 - uTime),
          0.8
        );
      }
    `,
    fragment: `
      precision mediump float;
      varying vec3 vCol;
      void main() {
        gl_FragColor = vec4(vCol, 1.0);
      }
    `,
  };
}

function quadBuffer(gl) {
  const buffer = gl.createBuffer();
  const data = new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]);
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  return buffer;
}

function makeTexture(gl, size) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  const data = new Uint8Array(size * size * 4);
  let seed = 0x6d2b79f5;
  for (let i = 0; i < data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    data[i] = seed & 0xff;
    data[i + 1] = (seed >>> 8) & 0xff;
    data[i + 2] = (seed >>> 16) & 0xff;
    data[i + 3] = 255;
  }
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
  return texture;
}

function geometryBuffer(gl, columns, rows) {
  const triangles = columns * rows * 2;
  const values = new Float32Array(triangles * 3 * 3);
  let at = 0;
  for (let y = 0; y < rows; y++) {
    const y0 = -1 + (y / rows) * 2;
    const y1 = -1 + ((y + 1) / rows) * 2;
    for (let x = 0; x < columns; x++) {
      const x0 = -1 + (x / columns) * 2;
      const x1 = -1 + ((x + 1) / columns) * 2;
      // triangle 1
      values[at++] = x0; values[at++] = y0; values[at++] = 0;
      values[at++] = x1; values[at++] = y0; values[at++] = 0;
      values[at++] = x0; values[at++] = y1; values[at++] = 0;
      // triangle 2
      values[at++] = x1; values[at++] = y0; values[at++] = 0;
      values[at++] = x1; values[at++] = y1; values[at++] = 0;
      values[at++] = x0; values[at++] = y1; values[at++] = 0;
    }
  }
  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, values, gl.STATIC_DRAW);
  return { buffer, vertices: triangles * 3, triangles };
}

function heavyShaderSources() {
  let body = 'float v = uv.x * 1.13 + uv.y * 0.79;';
  for (let i = 0; i < PROBE.compileInstructions; i++) {
    body += `\n        v = sin(v * 1.0${i % 10} + ${i}.0) + cos(v * 0.9${i % 7});`;
  }
  return {
    vertex: `
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 vUv;
      void main() {
        vec2 uv = vUv;
        ${body}
        gl_FragColor = vec4(0.5 + 0.5 * sin(v), 0.5 + 0.5 * cos(v * 1.3), 0.7, 1.0);
      }
    `,
  };
}

const now = () => performance.now();

function waitFrame() {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame !== 'function' || document.hidden) {
      setTimeout(resolve, 0);
      return;
    }
    requestAnimationFrame(() => resolve());
  });
}

function nextPasses(passes, elapsed) {
  if (elapsed < 24) return Math.min(1024, Math.max(passes * 2, passes + 1));
  if (elapsed > 120 && passes > 1) return Math.max(1, Math.floor(passes / 2));
  return passes;
}

async function measure(gl, drawPass, unitsPerPass, settings, signal, onProgress) {
  const syncPixel = new Uint8Array(4);
  const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, syncPixel);
  let passes = 1;

  const warmEnd = now() + settings.warmup;
  while (now() < warmEnd) {
    if (signal?.aborted) throw new DOMException('Benchmark annullato', 'AbortError');
    const start = now();
    for (let i = 0; i < passes; i++) drawPass(i);
    sync();
    const elapsed = now() - start;
    passes = nextPasses(passes, elapsed);
    await waitFrame();
  }

  let measuredMs = 0;
  let units = 0;
  const guard = now() + settings.duration * 6 + 4000;
  while (measuredMs < settings.duration && now() < guard) {
    if (signal?.aborted) throw new DOMException('Benchmark annullato', 'AbortError');
    const batch = passes;
    const start = now();
    for (let i = 0; i < batch; i++) drawPass(i);
    sync();
    const elapsed = now() - start;
    if (elapsed <= 0) continue;
    measuredMs += elapsed;
    units += unitsPerPass * batch;
    passes = nextPasses(batch, elapsed);
    onProgress?.(Math.min(1, measuredMs / settings.duration));
    await waitFrame();
  }
  return { rate: units / (measuredMs / 1000), measuredMs, units };
}

export async function runBenchmark(options = {}) {
  const {
    quality = 'standard',
    onProgress = () => {},
    onTest = () => {},
    signal,
  } = options;
  const settings = QUALITY[quality] || QUALITY.standard;
  const weights = { fill: 0.32, texture: 0.28, geometry: 0.34, compile: 0.06 };
  let stageBase = 0;
  const progress = (stage, local, label) => {
    onProgress({ fraction: Math.min(1, stageBase + weights[stage] * local), label, stage });
  };

  const createdAt = now();
  const { canvas, gl, isGL2 } = createContext(settings.width, settings.height);
  const contextMs = now() - createdAt;
  const precisionToken = precision(gl);
  const gl2 = isGL2;

  let quad = null;
  let fillProgram = null;
  let textureProgram = null;
  let geometryProgram = null;
  let texture = null;
  let geometry = null;
  let contextLost = false;
  const onLost = (event) => { event.preventDefault(); contextLost = true; };
  canvas.addEventListener('webglcontextlost', onLost, false);

  const check = () => {
    if (contextLost) throw new Error('Contesto WebGL perso durante il benchmark.');
    if (signal?.aborted) throw new DOMException('Benchmark annullato', 'AbortError');
  };

  try {
    const maxTexture = Number(gl.getParameter(gl.MAX_TEXTURE_SIZE) || 2048);
    const textureSize = Math.min(maxTexture, 2048);
    const maxViewport = gl.getParameter(gl.MAX_VIEWPORT_DIMS);
    if (maxViewport && (settings.width > maxViewport[0] || settings.height > maxViewport[1])) {
      throw new Error(`La GPU supporta al massimo un viewport di ${maxViewport[0]} × ${maxViewport[1]}.`);
    }

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);
    gl.disable(gl.DITHER);
    gl.viewport(0, 0, settings.width, settings.height);
    gl.clearColor(0.01, 0.015, 0.03, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);

    quad = quadBuffer(gl);

    // ── fill rate ─────────────────────────────────────────────
    progress('fill', 0, 'Preparazione fill rate…');
    const fillSources = fillShaderSources(precisionToken);
    fillProgram = makeProgram(gl, fillSources.vertex, fillSources.fragment);
    const fillLoc = gl.getAttribLocation(fillProgram, 'aPos');
    const fillRes = gl.getUniformLocation(fillProgram, 'uRes');
    const fillTime = gl.getUniformLocation(fillProgram, 'uTime');
    gl.useProgram(fillProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(fillLoc);
    gl.vertexAttribPointer(fillLoc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(fillRes, settings.width, settings.height);
    const fillPixelsPerPass = settings.width * settings.height;
    const fillDraw = (i) => {
      gl.uniform1f(fillTime, i * 0.37);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    progress('fill', 0.02, 'Fill rate: warm-up…');
    const fillRate = await measure(gl, fillDraw, fillPixelsPerPass, settings, signal,
      (local) => progress('fill', 0.02 + local * 0.93, 'Fill rate: shader ALU…'));
    check();
    const fill = {
      pps: fillRate.rate,
      mpix: fillRate.rate / 1e6,
      passes: fillRate.units / fillPixelsPerPass,
      measuredMs: fillRate.measuredMs,
      iterations: PROBE.fillIterations,
    };
    stageBase += weights.fill;
    progress('fill', 1, 'Fill rate completato');
    onTest({ id: 'fill', result: fill });
    gl.deleteProgram(fillProgram);
    fillProgram = null;

    // ── texture bandwidth ────────────────────────────────────
    progress('texture', 0, 'Preparazione texture…');
    const textureSources = textureShaderSources(precisionToken);
    textureProgram = makeProgram(gl, textureSources.vertex, textureSources.fragment);
    const texLoc = gl.getAttribLocation(textureProgram, 'aPos');
    const texTime = gl.getUniformLocation(textureProgram, 'uTime');
    const texSampler = gl.getUniformLocation(textureProgram, 'uTex');
    gl.useProgram(textureProgram);
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);
    texture = makeTexture(gl, textureSize);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(texSampler, 0);
    const texelsPerPass = settings.width * settings.height * PROBE.textureTaps;
    const texDraw = (i) => {
      gl.uniform1f(texTime, i * 0.11);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    };
    progress('texture', 0.02, 'Texture: warm-up…');
    const textureRate = await measure(gl, texDraw, texelsPerPass, settings, signal,
      (local) => progress('texture', 0.02 + local * 0.93, 'Texture: 8 tap per pixel…'));
    check();
    const textureResult = {
      tps: textureRate.rate,
      gtexel: textureRate.rate / 1e9,
      size: textureSize,
      taps: PROBE.textureTaps,
      measuredMs: textureRate.measuredMs,
    };
    stageBase += weights.texture;
    progress('texture', 1, 'Banda texture completata');
    onTest({ id: 'texture', result: textureResult });
    gl.deleteTexture(texture);
    texture = null;
    gl.deleteProgram(textureProgram);
    textureProgram = null;

    // ── geometry throughput ──────────────────────────────────
    progress('geometry', 0, 'Preparazione geometria…');
    const geometrySources = geometryShaderSources();
    geometryProgram = makeProgram(gl, geometrySources.vertex, geometrySources.fragment);
    const geoLoc = gl.getAttribLocation(geometryProgram, 'aPos');
    const geoTime = gl.getUniformLocation(geometryProgram, 'uTime');
    gl.useProgram(geometryProgram);
    geometry = geometryBuffer(gl, PROBE.geometryColumns, PROBE.geometryRows);
    gl.bindBuffer(gl.ARRAY_BUFFER, geometry.buffer);
    gl.enableVertexAttribArray(geoLoc);
    gl.vertexAttribPointer(geoLoc, 3, gl.FLOAT, false, 0, 0);
    const geoDraw = (i) => {
      gl.uniform1f(geoTime, i * 0.31);
      gl.drawArrays(gl.TRIANGLES, 0, geometry.vertices);
    };
    progress('geometry', 0.02, 'Geometria: warm-up…');
    const geometryRate = await measure(gl, geoDraw, geometry.triangles, settings, signal,
      (local) => progress('geometry', 0.02 + local * 0.93, 'Geometria: 360k triangoli…'));
    check();
    const geometryResult = {
      tps: geometryRate.rate,
      mtri: geometryRate.rate / 1e6,
      triangles: geometry.triangles,
      measuredMs: geometryRate.measuredMs,
    };
    stageBase += weights.geometry;
    progress('geometry', 1, 'Geometria completata');
    onTest({ id: 'geometry', result: geometryResult });
    gl.deleteBuffer(geometry.buffer);
    geometry = null;
    gl.deleteProgram(geometryProgram);
    geometryProgram = null;
    gl.deleteBuffer(quad);
    quad = null;

    // ── shader compilation ───────────────────────────────────
    progress('compile', 0, 'Compilazione shader…');
    const compileStart = now();
    let compileMs = null;
    let compileProgram = null;
    try {
      const heavy = heavyShaderSources();
      compileProgram = makeProgram(gl, heavy.vertex, heavy.fragment);
      const loc = gl.getAttribLocation(compileProgram, 'aPos');
      // The quad buffer was released; use a tiny client-side buffer for one draw.
      const one = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, one);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
      gl.useProgram(compileProgram);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      compileMs = now() - compileStart;
      gl.deleteBuffer(one);
    } catch (error) {
      compileMs = null;
    } finally {
      if (compileProgram) gl.deleteProgram(compileProgram);
    }
    const compile = {
      ms: compileMs,
      instructions: PROBE.compileInstructions,
    };
    stageBase += weights.compile;
    progress('compile', 1, 'Compilazione completata');
    onTest({ id: 'compile', result: compile });

    const score = computeScore({ fill, texture: textureResult, geometry: geometryResult });
    const tier = tierForScore(score);
    onProgress({ fraction: 1, label: 'Benchmark completato', stage: 'done' });

    return {
      quality: settings.id,
      qualityLabel: settings.label,
      width: settings.width,
      height: settings.height,
      backend: gl2 ? 'WebGL 2' : 'WebGL 1',
      renderer: (() => {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : String(gl.getParameter(gl.RENDERER) || '');
      })(),
      precision: precisionToken,
      contextMs,
      textureSize,
      fill,
      texture: textureResult,
      geometry: geometryResult,
      compile,
      score,
      tier: { id: tier.id, label: tier.label, note: tier.note },
      references: { ...REFERENCES },
      finishedAt: new Date().toISOString(),
    };
  } finally {
    canvas.removeEventListener('webglcontextlost', onLost, false);
    try {
      if (texture) gl.deleteTexture(texture);
      if (quad) gl.deleteBuffer(quad);
      if (geometry?.buffer) gl.deleteBuffer(geometry.buffer);
      if (fillProgram) gl.deleteProgram(fillProgram);
      if (textureProgram) gl.deleteProgram(textureProgram);
      if (geometryProgram) gl.deleteProgram(geometryProgram);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    } catch { /* cleanup best effort */ }
    canvas.width = canvas.height = 0;
  }
}

/**
 * Compositore WebGL: aurora di fondo, alone sfocato e persona ritagliata.
 * La sfocatura è fatta con shader perché ctx.filter non è disponibile su Safari iOS.
 */
import { coverScale } from './mask.js';

const VERT = `
attribute vec2 p;
uniform float flipY;
varying vec2 uv;
void main() {
  uv = vec2(p.x * 0.5 + 0.5, 0.5 + p.y * 0.5 * flipY);
  gl_Position = vec4(p, 0.0, 1.0);
}`;

const BLUR = `
precision mediump float;
uniform sampler2D tex;
uniform vec2 dir;
varying vec2 uv;
void main() {
  float s = texture2D(tex, uv).r * 0.227;
  s += (texture2D(tex, uv + dir * 1.385).r + texture2D(tex, uv - dir * 1.385).r) * 0.316;
  s += (texture2D(tex, uv + dir * 3.231).r + texture2D(tex, uv - dir * 3.231).r) * 0.0705;
  gl_FragColor = vec4(s, s, s, 1.0);
}`;

const COMPOSE = `
precision mediump float;
uniform sampler2D video, mask, nearGlow, farGlow;
uniform vec2 cover, size;
uniform vec3 inner, outer;
uniform float time, intensity, mirror, dots;
varying vec2 uv;

float beam(float x, float c, float w) { float d = (x - c) / w; return exp(-d * d); }

void main() {
  float t = time;
  // Fondo blu notte con fasci verticali in lento movimento.
  vec3 col = mix(vec3(0.008, 0.028, 0.095), vec3(0.012, 0.055, 0.13), uv.y);
  float fade = smoothstep(1.15, 0.05, uv.y);
  col += vec3(0.0, 0.5, 1.0) * beam(uv.x, 0.2 + 0.05 * sin(t * 0.31), 0.09) * 0.34 * fade;
  col += vec3(0.0, 0.9, 1.0) * beam(uv.x, 0.56 + 0.07 * sin(t * 0.23 + 2.0), 0.13) * 0.24 * fade;
  col += vec3(0.06, 0.75, 0.52) * beam(uv.x, 0.84 + 0.04 * sin(t * 0.41 + 4.0), 0.07) * 0.28 * fade;
  col += vec3(0.0, 0.35, 0.8) * beam(uv.x, 0.4 + 0.02 * sin(t * 0.7), 0.018) * 0.22 * fade;

  vec2 q = (uv - 0.5) * cover + 0.5;
  if (mirror > 0.5) q.x = 1.0 - q.x;

  float m = texture2D(mask, q).r;
  float n = texture2D(nearGlow, q).r;
  float f = texture2D(farGlow, q).r;
  float pulse = 1.0 + 0.08 * sin(t * 2.2 + uv.y * 9.0);
  float halo = smoothstep(0.0, 0.55, f);
  float rim = smoothstep(0.02, 0.5, n);
  vec3 glow = outer * halo * 0.85 + mix(outer, inner, 0.7) * rim * 0.9;
  col += glow * (1.0 - m) * intensity * pulse;

  // La persona, con un filo di colore lungo il bordo.
  vec3 person = texture2D(video, q).rgb;
  float edge = clamp((1.0 - n) * 2.0, 0.0, 1.0);
  person += inner * edge * 0.65 * intensity;
  col = mix(col, person, m);

  if (dots > 0.5) {
    vec2 cell = fract(gl_FragCoord.xy / max(5.0, size.x / 130.0)) - 0.5;
    float dot = smoothstep(0.42, 0.18, length(cell));
    col *= mix(1.0, 0.82 + 0.34 * dot, 1.0 - m * 0.65);
  }
  gl_FragColor = vec4(col, 1.0);
}`;

export class AuraRenderer {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('webgl');
    this.canvas = canvas;
    this.gl = gl;
    this.blur = this.program(BLUR);
    this.compose = this.program(COMPOSE);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    this.video = this.texture();
    this.mask = this.texture();
    // La maschera parte vuota, così si vede subito il fondo.
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, 1, 1, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, new Uint8Array(1));
    gl.bindTexture(gl.TEXTURE_2D, this.video);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, 1, 1, 0, gl.RGB, gl.UNSIGNED_BYTE, new Uint8Array(3));
    this.targets = null;
    this.source = [1, 1];
  }

  program(fragment) {
    const gl = this.gl;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'p');
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    const cache = {};
    return { program, at: (name) => (cache[name] ??= gl.getUniformLocation(program, name)) };
  }

  texture() {
    const gl = this.gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  target(w, h) {
    const gl = this.gl;
    const texture = this.texture();
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    const frame = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
    return { texture, frame, w, h };
  }

  /** Carica il frame video e la maschera: vanno aggiornati insieme. */
  upload(source, width, height, alpha, maskW, maskH) {
    const gl = this.gl;
    this.source = [width, height];
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.video);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, source);
    gl.bindTexture(gl.TEXTURE_2D, this.mask);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, maskW, maskH, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, alpha);
    this.glow(maskW / maskH);
  }

  glow(aspect) {
    const gl = this.gl;
    const w = aspect >= 1 ? 128 : Math.round(128 * aspect);
    const h = aspect >= 1 ? Math.round(128 / aspect) : 128;
    if (!this.targets || this.targets[0].w !== w || this.targets[0].h !== h) {
      for (const t of this.targets || []) { gl.deleteTexture(t.texture); gl.deleteFramebuffer(t.frame); }
      this.targets = [this.target(w, h), this.target(w, h), this.target(w, h)];
    }
    const [temp, near, far] = this.targets;
    gl.useProgram(this.blur.program);
    gl.uniform1f(this.blur.at('flipY'), 1);
    gl.uniform1i(this.blur.at('tex'), 0);
    gl.viewport(0, 0, w, h);
    const pass = (input, output, x, y) => {
      gl.bindFramebuffer(gl.FRAMEBUFFER, output.frame);
      gl.bindTexture(gl.TEXTURE_2D, input);
      gl.uniform2f(this.blur.at('dir'), x / w, y / h);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    pass(this.mask, temp, 1, 0);
    pass(temp.texture, near, 0, 1);
    pass(near.texture, temp, 2.5, 0);
    pass(temp.texture, far, 0, 2.5);
    pass(far.texture, temp, 4, 0);
    pass(temp.texture, far, 0, 4);
  }

  draw({ seconds, colors, intensity, mirror, dots }) {
    const gl = this.gl;
    const { width, height } = this.canvas;
    const u = this.compose.at;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.compose.program);
    const near = this.targets ? this.targets[1].texture : this.mask;
    const far = this.targets ? this.targets[2].texture : this.mask;
    [['video', this.video], ['mask', this.mask], ['nearGlow', near], ['farGlow', far]].forEach(([name, texture], unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(u(name), unit);
    });
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1f(u('flipY'), -1);
    gl.uniform2fv(u('cover'), coverScale(this.source[0], this.source[1], width, height));
    gl.uniform2f(u('size'), width, height);
    gl.uniform3fv(u('inner'), colors[0]);
    gl.uniform3fv(u('outer'), colors[1]);
    gl.uniform1f(u('time'), seconds % 1000);
    gl.uniform1f(u('intensity'), intensity);
    gl.uniform1f(u('mirror'), mirror ? 1 : 0);
    gl.uniform1f(u('dots'), dots ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

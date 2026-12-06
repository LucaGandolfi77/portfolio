/**
 * mesh3d.js — a tiny WebGL renderer for MIRA's Blender-built face props.
 *
 * Props live in canonical face space (centimetres, origin at the nose
 * bridge). Each frame the face's rotation comes from MediaPipe's facial
 * transformation matrix, while position and scale come from the landmarks
 * on screen (a weak-perspective projection): robust on any camera, no
 * intrinsics needed. A depth-only head ellipsoid hides what is behind the head.
 */

const VERT = `
attribute vec3 a_pos;
attribute vec3 a_nrm;
uniform mat3 u_R;
uniform mat4 u_local;
uniform vec2 u_anchor;
uniform vec2 u_view;
uniform float u_s;
uniform float u_mirror;
varying vec3 v_n;
varying float v_y;
void main() {
  vec4 lp = u_local * vec4(a_pos, 1.0);
  vec3 q = u_R * lp.xyz;
  vec3 n = u_R * (mat3(u_local) * a_nrm);
  float sx = u_anchor.x + u_mirror * q.x * u_s;
  float sy = u_anchor.y - q.y * u_s;
  gl_Position = vec4(sx / u_view.x * 2.0 - 1.0, 1.0 - sy / u_view.y * 2.0, clamp(-q.z / 60.0, -0.99, 0.99), 1.0);
  v_n = normalize(vec3(n.x * u_mirror, n.y, n.z));
  v_y = a_pos.y;
}`;

const FRAG = `
precision mediump float;
uniform vec3 u_color;
uniform float u_alpha;
uniform float u_emissive;
uniform float u_glass;
uniform float u_gradient;
uniform float u_gradY;
varying vec3 v_n;
varying float v_y;
void main() {
  vec3 n = normalize(v_n);
  vec3 L = normalize(vec3(-0.35, 0.65, 0.7));
  float diff = max(dot(n, L), 0.0);
  float rim = pow(1.0 - abs(n.z), 2.4);
  float spec = pow(max(dot(reflect(-L, n), vec3(0.0, 0.0, 1.0)), 0.0), 28.0);
  vec3 base = u_color;
  if (u_gradient > 0.5) base = mix(vec3(0.32, 0.56, 1.0), base, smoothstep(u_gradY - 2.2, u_gradY + 1.6, v_y));
  vec3 col = base * (0.42 + 0.66 * diff) + vec3(spec) * 0.45 + base * u_emissive;
  float alpha = u_alpha;
  if (u_glass > 0.5) {
    col = mix(col, vec3(0.85, 0.95, 1.0), rim * 0.7) + vec3(spec) * 0.8;
    alpha = clamp(u_alpha + rim * 0.55 + spec * 0.6, 0.0, 0.92);
  } else {
    col += rim * 0.18;
  }
  gl_FragColor = vec4(col * alpha, alpha);
}`;

function decodeInt16(b64) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

const IDENTITY4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

/** Rotation about a pivot: T(p) · R · T(-p), column-major. axis 'x' or 'y'. */
export function pivotMatrix(axis, angle, pivot) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const [px, py, pz] = pivot;
  let m;
  if (axis === 'x') m = [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1];
  else m = [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1];
  // translation column = p - R p
  const rx = m[0] * px + m[4] * py + m[8] * pz;
  const ry = m[1] * px + m[5] * py + m[9] * pz;
  const rz = m[2] * px + m[6] * py + m[10] * pz;
  m[12] = px - rx; m[13] = py - ry; m[14] = pz - rz;
  return new Float32Array(m);
}

/**
 * Rotation (column-major mat3) from MediaPipe's 4×4 column-major matrix,
 * with each column normalised so any scale in the matrix is dropped.
 */
export function rotationFromMatrix(data) {
  if (!data || data.length < 11) return new Float32Array([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  const out = new Float32Array(9);
  for (let c = 0; c < 3; c += 1) {
    const x = data[c * 4], y = data[c * 4 + 1], z = data[c * 4 + 2];
    const len = Math.hypot(x, y, z) || 1;
    out[c * 3] = x / len; out[c * 3 + 1] = y / len; out[c * 3 + 2] = z / len;
  }
  return out;
}

export class PropRenderer {
  constructor() {
    this.canvas = document.createElement('canvas');
    this.gl = this.canvas.getContext('webgl', { alpha: true, premultipliedAlpha: true, antialias: true, depth: true, preserveDrawingBuffer: false });
    this.props = {};
    this.occluder = null;
    this.ready = false;
    this.pose = null;
    if (this.gl) this.init();
  }

  init() {
    const gl = this.gl;
    const compile = (type, src) => {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, src);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
      return shader;
    };
    const program = gl.createProgram();
    gl.attachShader(program, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
    this.program = program;
    this.loc = {};
    for (const name of ['a_pos', 'a_nrm']) this.loc[name] = gl.getAttribLocation(program, name);
    for (const name of ['u_R', 'u_local', 'u_anchor', 'u_view', 'u_s', 'u_mirror', 'u_color', 'u_alpha', 'u_emissive', 'u_glass', 'u_gradient', 'u_gradY']) {
      this.loc[name] = gl.getUniformLocation(program, name);
    }
  }

  /** Upload the props3d.json pack (built by blender/build_props.py). */
  load(pack) {
    const gl = this.gl;
    if (!gl || !pack) return false;
    this.scale = pack.scale || 0.01;
    this.normalScale = pack.normalScale || 1 / 127;
    this.faceWidth = pack.faceWidth || 15;
    const upload = (part) => {
      const raw = new Int16Array(decodeInt16(part.v));
      const verts = new Float32Array(raw.length);
      for (let i = 0; i < raw.length; i += 6) {
        verts[i] = raw[i] * this.scale; verts[i + 1] = raw[i + 1] * this.scale; verts[i + 2] = raw[i + 2] * this.scale;
        verts[i + 3] = raw[i + 3] * this.normalScale; verts[i + 4] = raw[i + 4] * this.normalScale; verts[i + 5] = raw[i + 5] * this.normalScale;
      }
      const indices = new Uint16Array(decodeInt16(part.i));
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, verts, gl.STATIC_DRAW);
      const ibo = gl.createBuffer();
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
      let minY = Infinity, maxY = -Infinity;
      for (let i = 1; i < verts.length; i += 6) { minY = Math.min(minY, verts[i]); maxY = Math.max(maxY, verts[i]); }
      return { ...part, vbo, ibo, count: indices.length, centerY: (minY + maxY) / 2 };
    };
    this.occluder = pack.occluder ? upload(pack.occluder) : null;
    for (const [id, prop] of Object.entries(pack.props || {})) {
      this.props[id] = prop.parts.map(upload);
    }
    this.ready = true;
    return true;
  }

  has(id) { return !!this.props[id]; }

  /**
   * Smooth the pose a little so props do not shimmer with landmark jitter.
   * target: { ax, ay, s, R (Float32Array 9) }
   */
  track(target, smoothing = 0.45) {
    if (!this.pose) { this.pose = { ax: target.ax, ay: target.ay, s: target.s, R: Float32Array.from(target.R) }; return this.pose; }
    const p = this.pose;
    const k = 1 - smoothing;
    p.ax += (target.ax - p.ax) * k;
    p.ay += (target.ay - p.ay) * k;
    p.s += (target.s - p.s) * k;
    for (let i = 0; i < 9; i += 1) p.R[i] += (target.R[i] - p.R[i]) * k;
    return p;
  }

  reset() { this.pose = null; }

  /** Render one prop into the internal canvas (CSS size w×h at dpr). */
  render(id, { w, h, dpr = 1, mirror = true, time = 0, jaw = 0 }) {
    const gl = this.gl;
    const parts = this.props[id];
    if (!gl || !parts || !this.pose) return null;
    const cw = Math.max(1, Math.round(w * dpr));
    const ch = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== cw || this.canvas.height !== ch) { this.canvas.width = cw; this.canvas.height = ch; }
    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0, 0, 0, 0);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(this.program);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.uniformMatrix3fv(this.loc.u_R, false, this.pose.R);
    gl.uniform2f(this.loc.u_anchor, this.pose.ax, this.pose.ay);
    gl.uniform2f(this.loc.u_view, w, h);
    gl.uniform1f(this.loc.u_s, this.pose.s);
    gl.uniform1f(this.loc.u_mirror, mirror ? -1 : 1);

    const draw = (part) => {
      let local = IDENTITY4;
      if (part.hinge) {
        const drive = part.hinge.driver === 'jaw' ? jaw : 0;
        local = pivotMatrix(part.hinge.axis || 'x', drive * (part.hinge.max || 0.5), part.hinge.pivot || [0, 0, 0]);
      } else if (part.spin) {
        local = pivotMatrix('y', time * (part.spin.speed || 1), part.spin.center || [0, 0, 0]);
      }
      gl.uniformMatrix4fv(this.loc.u_local, false, local);
      const blink = part.blink ? 0.5 + 0.5 * Math.sin(time * 5) : 1;
      gl.uniform3f(this.loc.u_color, part.color[0], part.color[1], part.color[2]);
      gl.uniform1f(this.loc.u_alpha, part.alpha == null ? 1 : part.alpha);
      gl.uniform1f(this.loc.u_emissive, (part.emissive || 0) * blink);
      gl.uniform1f(this.loc.u_glass, part.glass ? 1 : 0);
      gl.uniform1f(this.loc.u_gradient, part.tint === 'gradient' ? 1 : 0);
      gl.uniform1f(this.loc.u_gradY, part.centerY || 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, part.vbo);
      gl.enableVertexAttribArray(this.loc.a_pos);
      gl.vertexAttribPointer(this.loc.a_pos, 3, gl.FLOAT, false, 24, 0);
      gl.enableVertexAttribArray(this.loc.a_nrm);
      gl.vertexAttribPointer(this.loc.a_nrm, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.ibo);
      gl.drawElements(gl.TRIANGLES, part.count, gl.UNSIGNED_SHORT, 0);
    };

    // 1. head occluder writes depth only
    if (this.occluder) {
      gl.colorMask(false, false, false, false);
      gl.disable(gl.BLEND);
      draw(this.occluder);
      gl.colorMask(true, true, true, true);
    }
    // 2. opaque parts, 3. translucent parts (no depth writes)
    const opaque = parts.filter((part) => (part.alpha == null || part.alpha >= 0.99) && !part.glass);
    const clear = parts.filter((part) => !opaque.includes(part));
    gl.disable(gl.BLEND);
    gl.depthMask(true);
    opaque.forEach(draw);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.depthMask(false);
    clear.forEach(draw);
    gl.depthMask(true);
    return this.canvas;
  }
}

/**
 * Screen-space pose for the props: anchor at landmark 168, scale from the
 * 3D distance between the face-edge landmarks 234 and 454.
 */
export function propPose(lm, layout, matrix, mirror, faceWidth = 15) {
  if (!lm || !lm[168] || !lm[234] || !lm[454]) return null;
  const x = (p) => layout.offX + (mirror ? 1 - p.x : p.x) * layout.drawW;
  const y = (p) => layout.offY + p.y * layout.drawH;
  const a = lm[234], b = lm[454];
  const width = Math.hypot((a.x - b.x) * layout.drawW, (a.y - b.y) * layout.drawH, ((a.z || 0) - (b.z || 0)) * layout.drawW);
  return { ax: x(lm[168]), ay: y(lm[168]), s: width / faceWidth, R: rotationFromMatrix(matrix) };
}

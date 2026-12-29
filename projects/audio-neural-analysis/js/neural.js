/* Audio Neural Analysis — tiny deterministic neural network 12→16→4 */

export const GENRES = ['rock', 'classical', 'jazz', 'electronic'];
export const NIN = 12;
export const NH = 16;
export const NOUT = 4;

/** Synthetic GTZAN-inspired genre feature profiles (mean + std, 12 features). */
export const PROFILES = {
  rock: {
    m: [0.30, 0.30, 0.21, 0.13, 0.06, 0.41, 0.76, 0.23, 0.32, 0.10, 0.20, 0.025],
    s: [0.03, 0.03, 0.025, 0.02, 0.015, 0.035, 0.035, 0.04, 0.04, 0.02, 0.05, 0.009]
  },
  classical: {
    m: [0.17, 0.22, 0.12, 0.22, 0.27, 0.54, 0.96, 0.08, 0.58, 0.11, 0.98, 0.013],
    s: [0.03, 0.03, 0.025, 0.025, 0.03, 0.035, 0.025, 0.025, 0.045, 0.02, 0.015, 0.007]
  },
  jazz: {
    m: [0.09, 0.23, 0.31, 0.25, 0.12, 0.49, 0.85, 0.24, 0.46, 0.09, 0.98, 0.03],
    s: [0.025, 0.03, 0.03, 0.03, 0.025, 0.035, 0.035, 0.04, 0.045, 0.02, 0.015, 0.01]
  },
  electronic: {
    m: [0.39, 0.29, 0.21, 0.08, 0.02, 0.35, 0.73, 0.14, 0.25, 0.09, 0.05, 0.027],
    s: [0.035, 0.03, 0.025, 0.02, 0.01, 0.035, 0.035, 0.035, 0.035, 0.02, 0.03, 0.009]
  }
};

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** Deterministic PRNG (Mulberry32) so tests and screenshots are reproducible. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Create a fresh model with momentum buffers and seeded weights. */
export function createModel(seed = 20261228) {
  const rng = mulberry32(seed);
  const W1 = new Float32Array(NH * NIN);
  const b1 = new Float32Array(NH);
  const W2 = new Float32Array(NOUT * NH);
  const b2 = new Float32Array(NOUT);
  const s1 = Math.sqrt(2 / NIN);
  const s2 = Math.sqrt(2 / NH);
  for (let i = 0; i < W1.length; i += 1) W1[i] = (rng() * 2 - 1) * s1;
  for (let i = 0; i < W2.length; i += 1) W2[i] = (rng() * 2 - 1) * s2;
  return {
    W1, b1, W2, b2,
    vW1: new Float32Array(NH * NIN), vb1: new Float32Array(NH),
    vW2: new Float32Array(NOUT * NH), vb2: new Float32Array(NOUT)
  };
}

export function modelFromArrays({ W1, b1, W2, b2 }) {
  return {
    W1: Float32Array.from(W1),
    b1: Float32Array.from(b1),
    W2: Float32Array.from(W2),
    b2: Float32Array.from(b2),
    vW1: new Float32Array(NH * NIN), vb1: new Float32Array(NH),
    vW2: new Float32Array(NOUT * NH), vb2: new Float32Array(NOUT)
  };
}

/** Forward pass; writes hidden activations into h and probabilities into out. */
export function forward(model, x, h, out) {
  const { W1, b1, W2, b2 } = model;
  for (let j = 0; j < NH; j += 1) {
    let s = b1[j];
    for (let i = 0; i < NIN; i += 1) s += W1[j * NIN + i] * x[i];
    h[j] = Math.tanh(s);
  }
  const logits = new Float32Array(NOUT);
  let mx = -1e9;
  for (let k = 0; k < NOUT; k += 1) {
    let s = b2[k];
    for (let j = 0; j < NH; j += 1) s += W2[k * NH + j] * h[j];
    logits[k] = s;
    if (s > mx) mx = s;
  }
  let sum = 0;
  for (let k = 0; k < NOUT; k += 1) {
    logits[k] = Math.exp(logits[k] - mx);
    sum += logits[k];
  }
  for (let k = 0; k < NOUT; k += 1) out[k] = logits[k] / sum;
  return out;
}

export function classify(model, x) {
  const h = new Float32Array(NH);
  const o = new Float32Array(NOUT);
  forward(model, x, h, o);
  let best = 0;
  for (let k = 1; k < NOUT; k += 1) if (o[k] > o[best]) best = k;
  return { genre: GENRES[best], conf: o[best], outs: o, h, index: best };
}

export function generateSamples(n, seed = 7) {
  const rng = mulberry32(seed);
  const data = [];
  for (let g = 0; g < GENRES.length; g += 1) {
    const profile = PROFILES[GENRES[g]];
    for (let i = 0; i < n; i += 1) {
      const x = new Float32Array(NIN);
      for (let k = 0; k < NIN; k += 1) {
        x[k] = clamp(profile.m[k] + (rng() * 2 - 1) * profile.s[k], 0.01, 0.99);
      }
      data.push({ x, label: g });
    }
  }
  return data;
}

/** One epoch of cross-entropy + SGD with momentum (updates model in place). */
export function trainEpoch(model, data, lr = 0.05, mom = 0.9) {
  const { W1, b1, W2, b2, vW1, vb1, vW2, vb2 } = model;
  const gW1 = new Float32Array(NH * NIN);
  const gb1 = new Float32Array(NH);
  const gW2 = new Float32Array(NOUT * NH);
  const gb2 = new Float32Array(NOUT);
  const h = new Float32Array(NH);
  const o = new Float32Array(NOUT);
  let loss = 0;
  for (const d of data) {
    forward(model, d.x, h, o);
    loss -= Math.log(o[d.label] + 1e-9);
    for (let k = 0; k < NOUT; k += 1) {
      const e = o[k] - (k === d.label ? 1 : 0);
      gb2[k] += e;
      for (let j = 0; j < NH; j += 1) gW2[k * NH + j] += e * h[j];
    }
    for (let j = 0; j < NH; j += 1) {
      let acc = 0;
      for (let k = 0; k < NOUT; k += 1) acc += (o[k] - (k === d.label ? 1 : 0)) * W2[k * NH + j];
      const dh = acc * (1 - h[j] * h[j]);
      gb1[j] += dh;
      for (let i = 0; i < NIN; i += 1) gW1[j * NIN + i] += dh * d.x[i];
    }
  }
  const m = data.length || 1;
  for (let i = 0; i < W1.length; i += 1) { vW1[i] = mom * vW1[i] - lr / m * gW1[i]; W1[i] += vW1[i]; }
  for (let i = 0; i < b1.length; i += 1) { vb1[i] = mom * vb1[i] - lr / m * gb1[i]; b1[i] += vb1[i]; }
  for (let i = 0; i < W2.length; i += 1) { vW2[i] = mom * vW2[i] - lr / m * gW2[i]; W2[i] += vW2[i]; }
  for (let i = 0; i < b2.length; i += 1) { vb2[i] = mom * vb2[i] - lr / m * gb2[i]; b2[i] += vb2[i]; }
  return loss / m;
}

export function evaluate(model, data) {
  let correct = 0;
  const h = new Float32Array(NH);
  const o = new Float32Array(NOUT);
  for (const d of data) {
    forward(model, d.x, h, o);
    let best = 0;
    for (let k = 1; k < NOUT; k += 1) if (o[k] > o[best]) best = k;
    if (best === d.label) correct += 1;
  }
  return correct / (data.length || 1);
}

export function serializeModel(model) {
  return { W1: model.W1, b1: model.b1, W2: model.W2, b2: model.b2 };
}

/*
 * Cut-out worker. ONNX Runtime and MobileSAM live once in the repository, inside Peel:
 * they are imported by relative path from a worker that belongs to this app's own scope,
 * so this app's service worker can serve them offline.
 */
import * as ort from '../../../peel/vendor/ort/ort.wasm.min.mjs';
import { SAM_MASK_SIZE, rgbaToSamNchw } from '../../../peel/js/sam.js';
import { autoCut } from './auto.js';

ort.env.wasm.wasmPaths = new URL('../../../peel/vendor/ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.logLevel = 'error';

let vision = null, decoder = null, emb = null;
const make = (b) => ort.InferenceSession.create(new Uint8Array(b), { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
const drop = (t) => { try { t?.dispose?.(); } catch { /* already gone */ } };

async function embed({ key, rgba, rw, rh }) {
  if (emb) { drop(emb.a); drop(emb.b); emb = null; }
  const input = new ort.Tensor('float32', rgbaToSamNchw(new Uint8ClampedArray(rgba), rw, rh), [1, 3, 1024, 1024]);
  const out = await vision.run({ [vision.inputNames[0]]: input }); drop(input);
  emb = { key, rw, rh, a: out.image_embeddings, b: out.image_positional_embeddings };
}

/** points in SAM pixels (longest edge 1024). Masks come back cropped to the photo: gw × gh logits. */
async function decode(points, gw, gh) {
  const n = points.length, xy = new Float32Array(n * 2), lab = new BigInt64Array(n);
  points.forEach((p, i) => { xy[i * 2] = p.x; xy[i * 2 + 1] = p.y; lab[i] = BigInt(p.l); });
  const a = new ort.Tensor('float32', xy, [1, 1, n, 2]), b = new ort.Tensor('int64', lab, [1, 1, n]);
  const out = await decoder.run({ input_points: a, input_labels: b, image_embeddings: emb.a, image_positional_embeddings: emb.b });
  const masks = out.pred_masks.data, scores = Array.from(out.iou_scores.data).slice(0, 3), list = [];
  for (let c = 0; c < scores.length; c++) {
    const m = new Float32Array(gw * gh), base = c * SAM_MASK_SIZE * SAM_MASK_SIZE;
    for (let y = 0; y < gh; y++) m.set(masks.subarray(base + y * SAM_MASK_SIZE, base + y * SAM_MASK_SIZE + gw), y * gw);
    list.push(m);
  }
  drop(a); drop(b); drop(out.pred_masks); drop(out.iou_scores);
  return { scores, masks: list };
}

const jobs = {
  async init({ vision: v, decoder: d }) { vision = await make(v); decoder = await make(d); return {}; },
  /** rgba at SAM size + the same photo on the mask grid. */
  async auto(m) {
    const t0 = performance.now(); await embed(m); const t1 = performance.now(), k = 1024 / SAM_MASK_SIZE;
    const r = await autoCut(new Uint8ClampedArray(m.grid), m.gw, m.gh, (pts) => decode(pts.map((p) => ({ x: p.x * k, y: p.y * k, l: p.l })), m.gw, m.gh));
    const t2 = performance.now(), pack = (c) => ({ kind: c.kind, score: c.score, logits: c.logits });
    return { best: pack(r.best), others: r.others.map(pack), confidence: r.confidence, ms: [t1 - t0, t2 - t1], debug: m.debug ? { all: r.all.map((c) => ({ ...pack(c), e: c.e, sam: c.sam })), bgq: r.bg.quality } : undefined };
  },
  async embed(m) { await embed(m); return {}; },
  /** Hand correction: every tap so far, plus "not this" taps. */
  async tap(m) {
    if (!emb || emb.key !== m.key) return { stale: true };
    const r = await decode(m.points.map((p) => ({ x: p.nx * emb.rw, y: p.ny * emb.rh, l: p.l })), m.gw, m.gh);
    return { scores: r.scores, masks: r.masks };
  },
};

let chain = Promise.resolve();
self.onmessage = ({ data }) => {
  chain = chain.then(async () => {
    try { self.postMessage({ id: data.id, ok: await jobs[data.type](data) }); }
    catch (e) { self.postMessage({ id: data.id, error: String(e?.message || e) }); }
  });
};

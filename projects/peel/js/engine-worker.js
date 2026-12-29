/*
 * Peel — inference worker.
 * Hosts up to two ONNX Runtime Web sessions so heavy models stay off the main
 * thread: MODNet (automatic people cutout) and MobileSAM (tap a dog/object).
 */

import * as ort from '../vendor/ort/ort.wasm.min.mjs';
import { SAM_MASK_SIZE, rgbaToSamNchw } from './sam.js';

ort.env.wasm.wasmPaths = new URL('../vendor/ort/', import.meta.url).href;
ort.env.wasm.numThreads = 1;
ort.env.wasm.simd = true;
ort.env.logLevel = 'error';

let modnet = null;
let modnetInput = '';
let modnetOutput = '';

let samVision = null;
let samDecoder = null;
let samEmbeddings = null; // { key, rw, rh, tensors: { inputName: Tensor } }

async function initModnet(buffer) {
  const session = await ort.InferenceSession.create(new Uint8Array(buffer), {
    executionProviders: ['wasm'],
    graphOptimizationLevel: 'all'
  });
  modnet = session;
  modnetInput = session.inputNames[0];
  modnetOutput = session.outputNames[0];
  return { inputs: session.inputNames, outputs: session.outputNames };
}

async function runModnet(message) {
  if (!modnet) throw new Error('engine-not-ready');
  const input = new ort.Tensor('float32', new Float32Array(message.data), [1, 3, message.height, message.width]);
  const outputs = await modnet.run({ [modnetInput]: input });
  const output = outputs[modnetOutput] || outputs[Object.keys(outputs)[0]];
  if (!output || !output.data) throw new Error('empty-output');
  const matte = output.data instanceof Float32Array ? output.data : Float32Array.from(output.data);
  return { matte: matte.buffer, dims: Array.from(output.dims || []) };
}

async function initSam(visionBuffer, decoderBuffer) {
  const options = { executionProviders: ['wasm'], graphOptimizationLevel: 'all' };
  // Build both locally first; only publish them once both sessions exist.
  const vision = await ort.InferenceSession.create(new Uint8Array(visionBuffer), options);
  const decoder = await ort.InferenceSession.create(new Uint8Array(decoderBuffer), options);
  samVision = vision;
  samDecoder = decoder;
  samEmbeddings = null;
  return {
    visionInputs: vision.inputNames,
    visionOutputs: vision.outputNames,
    decoderInputs: decoder.inputNames,
    decoderOutputs: decoder.outputNames
  };
}

async function computeSamEmbeddings(message) {
  if (!samVision || !samDecoder) throw new Error('tap-not-ready');
  const rgba = new Uint8ClampedArray(message.rgba);
  const data = rgbaToSamNchw(rgba, message.rw, message.rh);
  const input = new ort.Tensor('float32', data, [1, 3, 1024, 1024]);
  const outputs = await samVision.run({ [samVision.inputNames[0]]: input });
  const imageEmbeddings = outputs.image_embeddings || outputs[samVision.outputNames[0]];
  const positional = outputs.image_positional_embeddings || outputs[samVision.outputNames[1]];
  if (!imageEmbeddings || !positional) throw new Error('sam-empty-embeddings');
  samEmbeddings = {
    key: message.key,
    rw: message.rw,
    rh: message.rh,
    tensors: {
      image_embeddings: imageEmbeddings,
      image_positional_embeddings: positional
    }
  };
  return { key: message.key };
}

async function decodeSamPoint(message) {
  if (!samDecoder) throw new Error('tap-not-ready');
  if (!samEmbeddings || samEmbeddings.key !== message.key) throw new Error('sam-embeddings-out-of-date');
  const sx = Math.min(samEmbeddings.rw - 0.001, Math.max(0.001, message.nx * samEmbeddings.rw));
  const sy = Math.min(samEmbeddings.rh - 0.001, Math.max(0.001, message.ny * samEmbeddings.rh));

  const inputs = {};
  for (const name of samDecoder.inputNames) {
    if (name === 'input_points') {
      inputs[name] = new ort.Tensor('float32', new Float32Array([sx, sy]), [1, 1, 1, 2]);
    } else if (name === 'input_labels') {
      inputs[name] = new ort.Tensor('int64', new BigInt64Array([1n]), [1, 1, 1]);
    } else if (samEmbeddings.tensors[name]) {
      inputs[name] = samEmbeddings.tensors[name];
    }
  }

  const outputs = await samDecoder.run(inputs);
  const masks = outputs.pred_masks || outputs[samDecoder.outputNames[0]];
  const iou = outputs.iou_scores || outputs[samDecoder.outputNames[1]];
  if (!masks || !iou) throw new Error('sam-empty-output');

  const candidateSize = SAM_MASK_SIZE * SAM_MASK_SIZE;
  const count = Math.min(3, Math.max(1, Math.round(masks.data.length / candidateSize)));
  const buffers = [];
  for (let c = 0; c < count; c++) {
    const candidate = new Float32Array(candidateSize);
    candidate.set(masks.data.subarray(c * candidateSize, (c + 1) * candidateSize));
    buffers.push(candidate.buffer);
  }
  return {
    scores: Array.from(iou.data).slice(0, count),
    masks: buffers,
    count,
    rw: samEmbeddings.rw,
    rh: samEmbeddings.rh
  };
}

self.onmessage = async (event) => {
  const message = event.data || {};
  try {
    if (message.type === 'init') {
      const info = await initModnet(message.model);
      self.postMessage({ type: 'ready', id: message.id, info });
    } else if (message.type === 'run') {
      const result = await runModnet(message);
      self.postMessage({ type: 'result', id: message.id, matte: result.matte, dims: result.dims }, [result.matte]);
    } else if (message.type === 'initSam') {
      const info = await initSam(message.vision, message.decoder);
      self.postMessage({ type: 'ready', id: message.id, info });
    } else if (message.type === 'samEmbed') {
      const info = await computeSamEmbeddings(message);
      self.postMessage({ type: 'samReady', id: message.id, key: info.key });
    } else if (message.type === 'samDecode') {
      const result = await decodeSamPoint(message);
      self.postMessage({ type: 'samResult', id: message.id, ...result }, result.masks);
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      id: message.id,
      scope: message.type,
      message: error && error.message ? error.message : String(error)
    });
  }
};

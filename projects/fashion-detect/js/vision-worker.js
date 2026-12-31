/* Fashion Detect — zero-shot CLIP in a Web Worker (Transformers.js on WASM) */
import { pipeline, env } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.3.1/+esm';

env.allowLocalModels = false;
env.useBrowserCache = true;

const MODEL = 'Xenova/clip-vit-base-patch32';
let classifier = null;
let loading = null;
let lastPct = -1;

async function load() {
  if (classifier) return classifier;
  if (loading) return loading;
  loading = (async () => {
    // WASM only: with Transformers.js 3.3.1 a failed WebGPU attempt poisons the shared promise.
    classifier = await pipeline('zero-shot-image-classification', MODEL, {
      dtype: 'q8',
      device: 'wasm',
      progress_callback: (event) => {
        if (!event) return;
        if (event.status === 'progress' && event.total) {
          const pct = Math.max(0, Math.min(100, Math.round((event.loaded / event.total) * 100)));
          if (pct !== lastPct) {
            lastPct = pct;
            self.postMessage({ type: 'progress', pct });
          }
        } else if (event.status === 'initiate') {
          self.postMessage({ type: 'stage', stage: 'download' });
        } else if (event.status === 'ready') {
          self.postMessage({ type: 'stage', stage: 'init' });
        }
      }
    });
    self.postMessage({ type: 'ready', device: 'wasm', model: MODEL });
    return classifier;
  })();
  try {
    return await loading;
  } catch (error) {
    loading = null;
    classifier = null;
    throw error;
  }
}

self.onmessage = async (event) => {
  const message = event.data || {};
  try {
    if (message.type === 'load') {
      await load();
    } else if (message.type === 'classify') {
      const model = await load();
      const labels = Array.isArray(message.labels) ? message.labels : [];
      if (!labels.length) throw new Error('empty labels');
      let output;
      try {
        output = await model(message.dataUrl, labels);
      } catch (error) {
        // some runtime variants prefer a Blob over a data URL
        const blob = await (await fetch(message.dataUrl)).blob();
        output = await model(blob, labels);
      }
      const rows = Array.isArray(output) ? output : [output];
      self.postMessage({
        type: 'result',
        id: message.id,
        labels: rows.map((row) => ({ label: String(row.label || ''), score: Number(row.score) || 0 }))
      });
    }
  } catch (error) {
    self.postMessage({
      type: 'error',
      id: message.id || null,
      message: String((error && error.message) || error)
    });
  }
};

/* Audio Neural Analysis — Web Worker trainer for the 12→16→4 network */
import { createModel, generateSamples, trainEpoch, serializeModel } from './neural.js';

self.onmessage = (event) => {
  const data = event.data || {};
  if (data.type !== 'train') return;
  const seed = data.seed ?? 20261228;
  const epochs = data.epochs ?? 250;
  const samplesPerGenre = data.samplesPerGenre ?? 250;
  try {
    const model = createModel(seed);
    const samples = generateSamples(samplesPerGenre, (seed ^ 0x9E3779B9) >>> 0);
    let epoch = 0;
    let loss = 0;
    const step = () => {
      const started = performance.now();
      while (epoch < epochs && performance.now() - started < 24) {
        loss = trainEpoch(model, samples, 0.05, 0.9);
        epoch += 1;
      }
      self.postMessage({
        type: 'progress',
        epoch,
        total: epochs,
        progress: epoch / epochs,
        loss
      });
      if (epoch < epochs) {
        setTimeout(step, 0);
      } else {
        self.postMessage({
          type: 'ready',
          model: serializeModel(model),
          epochs,
          loss
        });
      }
    };
    step();
  } catch (error) {
    self.postMessage({ type: 'error', message: error && error.message ? error.message : String(error) });
  }
};

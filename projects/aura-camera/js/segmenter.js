/** MediaPipe ImageSegmenter: bundle e WASM locali (vision-lab), modello da Google. */
import { FilesetResolver, ImageSegmenter } from '../../vision-lab/js/vendor/mediapipe/vision_bundle.js';

export const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite';
const WASM_ROOT = new URL('../../vision-lab/js/vendor/mediapipe/wasm/', import.meta.url).href;

export async function createSegmenter() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
  const create = (delegate) => ImageSegmenter.createFromOptions(fileset, {
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO',
    outputCategoryMask: false,
    outputConfidenceMasks: true
  });
  try { return await create('GPU'); }
  catch { return await create('CPU'); }
}

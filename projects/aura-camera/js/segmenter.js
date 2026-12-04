/**
 * Più persone: un rilevatore le trova, poi il selfie segmenter (pensato per
 * soggetti vicini) lavora su un ritaglio per ciascuna.
 * Bundle e WASM MediaPipe locali (vision-lab), modelli da Google.
 */
import { FilesetResolver, ImageSegmenter, ObjectDetector } from '../../vision-lab/js/vendor/mediapipe/vision_bundle.js';
import { cropFor, largestBoxes, mergeMask, MAX_PEOPLE } from './people.js';

const MODELS = 'https://storage.googleapis.com/mediapipe-models/';
export const SEGMENTER_URL = `${MODELS}image_segmenter/selfie_segmenter/float16/latest/selfie_segmenter.tflite`;
export const DETECTOR_URL = `${MODELS}object_detector/efficientdet_lite0/float16/latest/efficientdet_lite0.tflite`;
const WASM_ROOT = new URL('../../vision-lab/js/vendor/mediapipe/wasm/', import.meta.url).href;

async function create(Task, fileset, modelAssetPath, options) {
  const build = (delegate) => Task.createFromOptions(fileset, { ...options, baseOptions: { modelAssetPath, delegate } });
  try { return await build('GPU'); }
  catch { return await build('CPU'); }
}

export async function createPeopleSegmenter() {
  const fileset = await FilesetResolver.forVisionTasks(WASM_ROOT);
  const detector = await create(ObjectDetector, fileset, DETECTOR_URL, {
    runningMode: 'VIDEO', categoryAllowlist: ['person'], scoreThreshold: 0.35, maxResults: MAX_PEOPLE
  });
  const segmenter = await create(ImageSegmenter, fileset, SEGMENTER_URL, {
    runningMode: 'IMAGE', outputCategoryMask: false, outputConfidenceMasks: true
  });

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  let full = new Float32Array(0);
  let boxes = [];
  let frame = 0;

  function add(video, crop, width, height) {
    const { x, y, side } = crop.square;
    ctx.clearRect(0, 0, 256, 256);
    // La parte del quadrato fuori dal video resta vuota.
    const x0 = Math.max(0, x);
    const y0 = Math.max(0, y);
    const w = Math.min(video.videoWidth, x + side) - x0;
    const h = Math.min(video.videoHeight, y + side) - y0;
    const k = 256 / side;
    ctx.drawImage(video, x0, y0, w, h, (x0 - x) * k, (y0 - y) * k, w * k, h * k);
    segmenter.segment(canvas, (result) => {
      const masks = result.confidenceMasks;
      if (!masks?.length) return;
      const mask = masks[masks.length - 1];
      mergeMask(full, width, height, mask.getAsFloat32Array(), mask.width, mask.height, crop, video.videoWidth, video.videoHeight);
      for (const m of masks) m.close();
    });
  }

  /** Confidenza dell'intero frame (lato lungo 384) e numero di persone trovate. */
  return function segment(video, now) {
    const { videoWidth: vw, videoHeight: vh } = video;
    const scale = 384 / Math.max(vw, vh);
    const width = Math.round(vw * scale);
    const height = Math.round(vh * scale);
    if (full.length !== width * height) full = new Float32Array(width * height);
    else full.fill(0);

    // Le persone si muovono poco in tre frame: il rilevatore non serve ogni volta.
    if (frame++ % 3 === 0) boxes = largestBoxes(detector.detectForVideo(video, now).detections);
    // Nessun riquadro (es. un volto molto vicino): si prova l'intero frame.
    const whole = { originX: 0, originY: 0, width: vw, height: vh };
    for (const box of boxes.length ? boxes : [whole]) add(video, cropFor(box, vw, vh), width, height);
    return { confidence: full, width, height, people: boxes.length };
  };
}

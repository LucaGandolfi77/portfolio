/**
 * vision.js — builds MediaPipe tasks from bytes the ModelManager delivered.
 *
 * The runtime bundle, its WASM loader and binary and every model come from
 * Cache Storage (or a fresh, cancellable download) and are handed to
 * MediaPipe as blob URLs and buffers. So the app never issues a second,
 * untracked request for them, and everything works offline once cached.
 */

const blobs = new Map();

function blobUrl(key, bytes, type) {
  if (!blobs.has(key)) blobs.set(key, URL.createObjectURL(new Blob([bytes], { type })));
  return blobs.get(key);
}

let enginePromise = null;

export async function loadEngine(files) {
  if (enginePromise) return enginePromise;
  enginePromise = (async () => {
    const vision = await import(/* @vite-ignore */ blobUrl('bundle', files.bundle, 'text/javascript'));
    const loaderKey = files.loaderSimd ? 'loaderSimd' : 'loaderPlain';
    const wasmKey = files.wasmSimd ? 'wasmSimd' : 'wasmPlain';
    const fileset = {
      wasmLoaderPath: blobUrl(loaderKey, files[loaderKey], 'text/javascript'),
      wasmBinaryPath: blobUrl(wasmKey, files[wasmKey], 'application/wasm')
    };
    return { vision, fileset };
  })();
  enginePromise.catch(() => { enginePromise = null; });
  return enginePromise;
}

async function create(TaskClass, fileset, bytes, options) {
  const make = (delegate) => TaskClass.createFromOptions(fileset, {
    ...options,
    baseOptions: { modelAssetBuffer: new Uint8Array(bytes), delegate }
  });
  try { return await make('GPU'); } catch (error) { return make('CPU'); }
}

export async function createFace(files) {
  const { vision, fileset } = await loadEngine(files);
  return create(vision.FaceLandmarker, fileset, files.face, {
    outputFaceBlendshapes: true,
    outputFacialTransformationMatrixes: true,
    runningMode: 'VIDEO',
    numFaces: 2
  });
}

export async function createHands(files) {
  const { vision, fileset } = await loadEngine(files);
  return create(vision.HandLandmarker, fileset, files.hands, {
    runningMode: 'VIDEO',
    numHands: 2,
    minHandDetectionConfidence: 0.5,
    minHandPresenceConfidence: 0.5,
    minTrackingConfidence: 0.5
  });
}

export async function createSegmenter(files) {
  const { vision, fileset } = await loadEngine(files);
  return create(vision.ImageSegmenter, fileset, files.segment, {
    runningMode: 'IMAGE',
    outputCategoryMask: false,
    outputConfidenceMasks: true
  });
}

# _vision — shared camera/vision kit

`projects/_vision` is the shared layer for MIRA and future camera apps. It is
not a catalogued project: the leading underscore keeps it out of the portfolio
index.

## `hands/`

| File | Origin | What it does |
|---|---|---|
| `hands.js` | MIRA 0.2 | Hand geometry, pinch, 21-landmark mapping and the Air Draw stroke store |
| `nail-design.js` | Nail Art AR | Nail presets and design state |
| `nail-geometry.js` | Nail Art AR | Cover mapping, smoothing and back-of-hand detection |
| `nail-renderer.js` | Nail Art AR | Canvas nail renderer |
| `puppet-config.js` | Virtual Puppeteer | 12 characters, props, scenes, particles and gestures |
| `puppet-rig.js` | Virtual Puppeteer | Hand metrics, gesture detection and spring-damped rig |
| `puppet-render.js` | Virtual Puppeteer | Canvas puppet renderer |

The modules are deliberately plain ES modules with no app shell dependency.
MIRA imports them from `projects/_vision/hands/`; the original Nails and
Virtual Puppeteer apps keep their own copies until they are archived.

## `mediapipe/`

Vendored `@mediapipe/tasks-vision@0.10.18` bundle, SIMD/no-SIMD WASM, license
and notice. All apps import the runtime from here instead of duplicating it.

## `models/`

| Model | Used by |
|---|---|
| `face_landmarker.task` | MIRA, Vision Lab, Camera Tracker, Smile Detection, Face Compare |
| `hand_landmarker.task` | MIRA, Camera Tracker, Virtual Puppeteer |
| `pose_landmarker_lite.task` | Camera Tracker, Rally Beans |
| `object_detector.tflite` | Camera Tracker, Aura Camera |
| `selfie_segmenter.tflite` | MIRA Portrait |

The directory is the single cache target for shared models. Apps still control
when a model is loaded; MIRA downloads hands/portrait models only when the
matching lens is chosen.

## `neural/`

Optional ONNX style-transfer pack for MIRA Studio, extracted from Neural Style
Studio. Models remain remote and are cached in `CacheStorage` on first render.

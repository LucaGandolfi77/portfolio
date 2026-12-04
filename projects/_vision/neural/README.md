# _vision/neural — optional neural style pack

Lazy ONNX Runtime Web style transfer, extracted from Neural Style Studio.

- `neural.js` — model cache, runtime loader and `stylize()` (WebGPU → WASM).
- `pipeline.js` — DOM-free NCHW/RGBA conversion and cover-crop helpers.
- `styles.js` — the five fast-neural-style ONNX models.

Nothing is downloaded until the user chooses **Neural render** in MIRA Studio.
Each model is ~6.6 MB and is cached in `CacheStorage` after the first use.

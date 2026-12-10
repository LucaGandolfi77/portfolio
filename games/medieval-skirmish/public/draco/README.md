# Draco decoder runtime

These files are the WebAssembly/JS decoder shipped with Three.js
(`three/examples/jsm/libs/draco/gltf/`) and are redistributed here so the PWA can
decode Draco-compressed `.glb` models completely offline.

- `draco_decoder.wasm`, `draco_wasm_wrapper.js`, `draco_decoder.js`
- Source: https://github.com/mrdoob/three.js/tree/dev/examples/jsm/libs/draco/gltf
- Draco: https://github.com/google/draco (Apache License 2.0)

`AssetManager` points `DRACOLoader` at `import.meta.env.BASE_URL + 'draco/'`.
Workbox precaches these files together with the app shell (see `vite.config.ts`).

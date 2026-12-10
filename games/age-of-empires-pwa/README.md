# Chronicles of Empires — Mobile-First 3D Medieval RTS PWA

A playable, offline-capable, mobile-first Progressive Web App inspired by **Age of Empires**, built with **TypeScript (strict mode)**, **Vite**, **Three.js**, **Web Workers**, and **Vite PWA (`vite-plugin-pwa`)**.

## Key Architecture Highlights
- **Decoupled 20 Hz Simulation + 60 FPS Interpolated Renderer:** Fixed-timestep RTS simulation (`src/engine/SimulationEngine.ts`) completely decoupled from the Three.js WebGL renderer (`src/render/SceneRenderer.ts`) with smooth transform interpolation (`alpha`).
- **Off-Thread A* Pathfinding Web Worker:** Binary-heap A* with octile heuristic, corner-cut prevention, and line-of-sight string-pulling runs inside `src/engine/pathfinding.worker.ts`.
- **Sub-60 Draw Call Mobile GPU Pipeline:** Aggressive `THREE.InstancedMesh` rendering for 200+ trees/props, units, buildings, contact blob shadows, arrows, selection rings, and pooled VFX bursts, with `renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))`.
- **Custom Shaders:**
  - **Team-Color Shader Masking** (`src/render/TeamColorShader.ts`): `onBeforeCompile` shader tints banners, roofs, shields, and tunics dynamically for Player Blue & AI Red without duplicating geometries or textures.
  - **GPU Fog of War** (`src/render/TerrainRenderer.ts`): 3-state Fog of War (`Unexplored / Shrouded / Visible`) uploaded via `THREE.DataTexture` and sampled directly in the terrain fragment shader.
- **Blender-to-WebGL Pipeline + Instant Procedural Fallback:** Run `blender/generate_medieval_pack.py` to export Draco-compressed `.glb` assets into `public/models/`. If `.glb` files are missing, `AssetManager` automatically synthesizes matching stylized low-poly 3D meshes so the PWA runs immediately out of the box.

## Running Locally & Mobile HTTPS Testing

Service Workers, fullscreen orientation lock, and iOS/Android "Add to Home Screen" PWA installation require HTTPS on local LAN devices.

```bash
cd games/age-of-empires-pwa
npm install

# 1. Start local HTTPS dev server exposed to your LAN (iOS Safari / Android Chrome)
npm run dev:https

# 2. Or build production PWA bundle & preview over local HTTPS
npm run build
npm run preview:https
```

Then open `https://<YOUR-LAN-IP>:5174` on your phone (accept the self-signed dev cert once) and tap **Add to Home Screen / Install App**.

## Generating Blender `.glb` Assets (Optional)

```bash
blender --background --python blender/generate_medieval_pack.py
```

# ALPINE SHRED — Slopestyle & Freeride 3D PWA

Mobile-first 60 FPS WebGL downhill skiing & snowboarding trick Progressive Web App built with **TypeScript (strict mode)**, **Three.js**, **Vite**, and **Vite PWA (`vite-plugin-pwa`)** — zero third-party physics engines.

## Quick Start

```bash
npm install
npm run dev          # Local HTTP dev server
npm run dev:https    # Local HTTPS dev server for iOS Safari / Android Chrome PWA install
npm run build        # Typecheck + production PWA build (generates dist/sw.js + manifest.webmanifest)
npm run preview:https # Serve production PWA over HTTPS on LAN
```

## Regenerating the Blender 3D Asset Pack

Requires Blender 4.x or 5.x in your `PATH`:

```bash
npm run assets:blender
# equivalent to:
blender --background --python blender/generate_alpine_assets.py
```

Generates:
- Shared 1024×1024 PBR Albedo + packed ORM texture atlas in `public/textures/`
- 9 Draco-compressed `.glb` models in `public/models/` (`rider.glb`, `kicker_big_air.glb`, `tabletop.glb`, `grind_rail.glb`, `funbox.glb`, `finish_arch.glb`, `pine_tree.glb`, `alpine_boulder.glb`, `slalom_gate.glb`)

If `.glb` files are removed or unavailable, `AssetManager` automatically synthesizes stylized low-poly Three.js procedural equivalents at runtime.

## Controls

- **Mobile (Dual-Thumb Multi-Touch):**
  - **Left Thumb:** Floating joystick — Carve Left/Right, Up to Tuck, Down to Brake-Check; automatically context-switches to Spin/Flip in mid-air and Rail Balance while grinding.
  - **Right Thumb:** Hold **OLLIE** to crouch & charge pop (release at kicker lip for Big Air), hold **INDY / METHOD / TAIL** while airborne for continuous grab points, tap **BOOST** when Adrenaline ≥ 30%.
- **Desktop Keyboard:** `WASD` / Arrow Keys (Carve / Tuck / Brake / Spin / Flip / Balance), `Space` (Hold/Release Ollie), `J` / `K` / `L` (Grabs), `Shift` (Adrenaline Boost), `P` / `Esc` (Pause).

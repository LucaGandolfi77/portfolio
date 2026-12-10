# AEROSTRIKE — Mobile-First 3D Aerial Combat PWA

A 60 FPS mobile-first Progressive Web App inspired by *Metalstorm*, built with **TypeScript**, **Vite**, **Three.js**, **Vite PWA Plugin**, and a standardized **Blender `bpy`** asset pipeline.

## Quick Start
```bash
npm install
npm run dev
```

## Test Over HTTPS on Smartphone (Same Wi-Fi)
PWA installability, Service Worker caching, Fullscreen/Orientation Lock, and Mobile Haptics require a secure HTTPS context when accessing from another device on your LAN:

```bash
npm run dev:https
```
Open the `https://<YOUR-LOCAL-IP>:5173` URL printed by Vite on your smartphone (accept the self-signed dev certificate warning, or generate a trusted LAN cert with `mkcert`).

## Production Build & Offline Preview
```bash
npm run build
npm run preview:https
```

## Generate Fighter 3D Asset in Blender
```bash
blender --background --python blender/generate_fighter.py -- --out public/models/fighter.glb
```
See `blender/BLENDER_PIPELINE.md` for full specifications, Draco/WebP/KTX2 compression, and hierarchy details.

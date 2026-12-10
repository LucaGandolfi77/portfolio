# Mobile & PWA Testing

The dev server binds to `0.0.0.0` on port **5178** and `@vitejs/plugin-basic-ssl`
auto-generates a self-signed HTTPS certificate. HTTPS is required for Service
Workers, installation and fullscreen/orientation on a real phone.

Everything below is run from `games/medieval-skirmish/` unless stated otherwise.

---

## 1. Start the HTTPS dev server on the LAN

```bash
cd games/medieval-skirmish
npm install
npm run dev
```

- `npm run dev` and `npm run dev:https` are the same command — `basicSsl()` is always
  enabled in `vite.config.ts`, so the cert is generated automatically on start.
- Vite prints `Local: https://localhost:5178/` and
  `Network: https://<LAN-IP>:5178/`. Use the **Network** URL.
- `strictPort: false`: if 5178 is busy Vite silently picks 5179. Always trust the
  printed URL rather than assuming the port.

### Find the LAN IPv4 address

Windows (PowerShell or CMD):

```powershell
ipconfig
```

Look for `IPv4 Address . . . . . . . . . . . : 192.168.x.y` under the active
Wi-Fi/Ethernet adapter.

macOS / Linux:

```bash
ipconfig getifaddr en0     # Wi-Fi on most Macs
# or, more generally:
ifconfig | grep "inet " | grep -v 127.0.0.1
```

### Open on the phone

1. Connect phone and computer to the **same Wi-Fi network** (guest Wi-Fi with
   client isolation will not work).
2. Open `https://<LAN-IP>:5178` in the phone browser, e.g. `https://192.168.1.42:5178`.
3. Accept the self-signed certificate warning:
   - **iOS Safari**: "This site may be insecure" → **Advanced** → **Visit this site**.
   - **Android Chrome**: "Your connection is not private" → **Advanced** →
     **Proceed to <IP> (unsafe)**.
4. The game boots; use the HUD to confirm touch input and resource gathering.

### Install as a PWA

- **iOS Safari**: Share button → **Add to Home Screen** → **Add**. Launches in
  standalone mode without Safari chrome.
- **Android Chrome**: three-dot menu → **Install app** / **Add to Home screen**,
  or the install prompt banner if shown.

`vite.config.ts` sets `display: 'standalone'` and `orientation: 'landscape'`, so the
installed app locks to landscape. Rotate the device to landscape before installing
if the browser offers to choose an orientation. The three icons are
`public/icons/icon-192.png`, `icon-512.png` and `icon-maskable-512.png`; regenerate
them with `npm run icons` (or `python scripts/generate-icons.py` when Node is absent).

---

## 2. Production build and preview

```bash
npm run build       # tsc --noEmit && vite build  ->  dist/
npm run preview     # vite preview --host 0.0.0.0 (default port 4173)
```

`base: './'` keeps the built game portable inside the portfolio's
`/games/medieval-skirmish/` folder. Open `https://<LAN-IP>:4173` on the phone after
`npm run preview` to test the actual Service Worker build. `vite-plugin-pwa` uses
`registerType: 'autoUpdate'` and precaches JS/CSS/HTML/PNG/WebP/KTX2/BIN/GLB/JSON;
models are additionally cached with a `CacheFirst` strategy named
`medieval-skirmish-models`.

> The dev server has `devOptions.enabled: false`, so the Service Worker is only
> active in `npm run preview` / production. Test offline behaviour there.

---

## 3. Alternative: local HTTPS with mkcert

If you prefer a locally trusted certificate (no warning on the phone):

```bash
# One-time, on the computer
mkcert -install
mkcert -cert-file localhost.pem -key-file localhost-key.pem localhost 192.168.1.42

# Then either:
#   a) temporarily remove basicSsl() from vite.config.ts and add:
#      server: { https: { key: fs.readFileSync('localhost-key.pem'),
#                         cert: fs.readFileSync('localhost.pem') } }
#   b) or put the two files in node_modules/.vite/ and keep basicSsl().
npm run dev
```

Install mkcert from <https://github.com/FiloSottile/mkcert>. For a phone to trust
the cert, install the generated `rootCA.pem` (found via `mkcert -CAROOT`) on the
device, or simply use the self-signed cert and accept the warning as in section 1.

---

## 4. Debugging with Chrome DevTools

### Remote debugging (Android)

1. On the phone: **Settings → Developer options → USB debugging** on.
2. Connect via USB and accept the RSA prompt.
3. On the computer, open `chrome://inspect` → **Devices** → the phone →
   **Inspect** next to the game tab.
4. For Wi-Fi debugging: `chrome://inspect/#devices` → **Port forwarding** or
   `adb tcpip 5557` + `adb connect <phone-IP>:5557`.

iOS: enable **Settings → Safari → Advanced → Web Inspector**, connect via USB, then
use **Safari → Develop → <iPhone> → <page>** on macOS.

### PWA / Service Worker checks

In DevTools → **Application**:

- **Manifest**: verify name, `standalone`, `landscape`, and all three icons.
- **Service Workers**: status *Activated and running*; tick **Update on reload**
  while iterating; use **Unregister** to force a fresh install.
- **Storage → Cache Storage**: `workbox-precache-v2-...` plus
  `medieval-skirmish-models` should contain the GLBs after first load.

### Offline check

1. Load the installed app once while online (wait for the loading spinner to stop).
2. DevTools → **Network** → set **Offline**.
3. Reload the app. It must still boot and play from the Service Worker cache.
4. Turn **Online** back on and reload to confirm the auto-update path.

### Clear storage / reset the PWA

In the DevTools **Console**:

```js
// Delete all Cache Storage entries
caches.keys().then(keys => Promise.all(keys.map(k => caches.delete(k))));

// Unregister Service Workers
navigator.serviceWorker.getRegistrations()
  .then(rs => Promise.all(rs.map(r => r.unregister())));

// Reset local game state
localStorage.clear();
sessionStorage.clear();
```

Then hard reload (Ctrl/Cmd + Shift + R), or on Android Chrome use
**Settings → Privacy → Clear browsing data**; on iOS use
**Settings → Safari → Clear History and Website Data**, then delete the home-screen
app and reinstall.

---

## 5. Performance profiling with 80 units

Use a debug match with **80 units** (below the low-quality cap of 90 in
`QUALITY_SETTINGS`) so the test is representative of a busy late-game skirmish.

1. Open DevTools → **Performance** → **Record**, play for 10–20 seconds, then
   **Stop**.
2. Verify the loop: simulation steps occur at **20 Hz** (50 ms) and render frames
   at **60 Hz** (16.7 ms). The renderer interpolates between `px/pz/pfacing` and
   current `x/z/facing`.
3. Check the budget: a sim tick should stay under ~4 ms and a render frame under
   ~16 ms. Look for long tasks, GC spikes and forced layout.
4. DevTools → **Performance monitor**: watch CPU, JS heap size, DOM nodes and
   layout/sec. Three.js draw calls should stay under 60 (the default match uses about 20).
5. DevTools → **Memory** → **Take heap snapshot** before and after a 5-minute
   session; compare retained objects for leaks (entity views should be disposed
   when entities die).
6. On a real phone, compare **low / medium / high** quality via Settings. In the
   DevTools console, `__skirmish.renderer.getDrawCalls()` reports the current draw
   calls and Chrome's FPS meter shows frame pacing. Expect shadows off and pixel
   ratio 1 on low; the low preset caps at 90 units.
7. Confirm pathfinding stays off the main thread: under **Performance**, the A*
   worker thread should show work when many units are commanded, not the main thread.
   Spatial-hash neighbour queries should not appear as hot spots.

If frames drop, first reduce `pixelRatio`, then switch distant units to the
procedural placeholder meshes described in
[BLENDER_PIPELINE.md](BLENDER_PIPELINE.md#7-runtime-fallback-to-procedural-meshes).

/*
 * mira-fake-camera.js — a controllable fake camera for the MIRA end-to-end
 * tests. Injected with page.addInitScript before the app loads.
 *
 * getUserMedia returns a canvas captureStream. The canvas paints the
 * portrait already in the repository (assets/cv_gandolfi.jpeg, the same face
 * the other vision tests use; nothing is downloaded) as a soft oval "head"
 * on a neutral backdrop, with a pose the test controls:
 *
 *   window.__cam.set({ faces: [{ x, y, s, roll, yaw, pitch }], light, width, height })
 *
 * x, y   centre of the face in the camera frame (0..1)
 * s      face tile height as a fraction of the frame height
 * roll   in-plane rotation, radians, positive = clockwise in the camera image
 * yaw    head turn, radians (cylinder projection of the photo)
 * pitch  head nod, radians (cylinder projection of the photo)
 * light  brightness multiplier (0.35 = dim room, 1.4 = harsh light)
 *
 * window.__cam.facing() returns the facingMode the app last asked for, and
 * window.__cam.toFrame(u, v, face) maps a point of the face tile (u, v in
 * -0.5..0.5) to camera-frame pixels, so a test knows the ground truth.
 */
(() => {
  window.__MIRA_TEST__ = true;
  // Face tile: a square crop of the portrait around the face (source pixels).
  const TILE = { x: 215, y: 395, size: 750 };
  const state = {
    width: 1280,
    height: 720,
    light: 1,
    faces: [{ x: 0.5, y: 0.5, s: 0.62, roll: 0, yaw: 0, pitch: 0 }],
    facing: null,
    frame: 0
  };
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const tile = document.createElement('canvas');
  tile.width = tile.height = 512;
  const tctx = tile.getContext('2d');
  const warped = document.createElement('canvas');
  warped.width = warped.height = 512;
  const wctx = warped.getContext('2d');
  let ready = false;

  const img = new Image();
  img.onload = () => {
    tctx.drawImage(img, TILE.x, TILE.y, TILE.size, TILE.size, 0, 0, 512, 512);
    // Soft oval so the head sits on the backdrop without hard tile edges.
    tctx.globalCompositeOperation = 'destination-in';
    const g = tctx.createRadialGradient(256, 256, 170, 256, 256, 256);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    tctx.save();
    tctx.translate(256, 256);
    tctx.scale(0.86, 1);
    tctx.translate(-256, -256);
    tctx.fillStyle = g;
    tctx.fillRect(0, 0, 512, 512);
    tctx.restore();
    tctx.globalCompositeOperation = 'source-over';
    ready = true;
  };
  img.src = '/assets/cv_gandolfi.jpeg';

  /** Cylinder projection of the tile for yaw (vertical axis) or pitch. */
  function warp(face) {
    const yaw = face.yaw || 0;
    const pitch = face.pitch || 0;
    wctx.clearRect(0, 0, 512, 512);
    if (!yaw && !pitch) { wctx.drawImage(tile, 0, 0); return warped; }
    const strips = 128;
    const step = 512 / strips;
    for (let i = 0; i < strips; i += 1) {
      const u = ((i + 0.5) / strips) * 2 - 1; // -1..1 across the tile
      const phi = Math.asin(Math.max(-1, Math.min(1, u * 0.92)));
      const a = phi + (yaw || pitch);
      if (Math.cos(a) <= 0.05) continue;
      const p0 = Math.sin(Math.asin(Math.max(-1, Math.min(1, (i / strips * 2 - 1) * 0.92))) + (yaw || pitch)) / 0.92;
      const p1 = Math.sin(Math.asin(Math.max(-1, Math.min(1, ((i + 1) / strips * 2 - 1) * 0.92))) + (yaw || pitch)) / 0.92;
      const d0 = (p0 + 1) * 256;
      const d1 = (p1 + 1) * 256;
      const shade = 0.75 + 0.25 * Math.cos(a);
      wctx.globalAlpha = 1;
      wctx.filter = 'brightness(' + shade.toFixed(3) + ')';
      if (yaw) wctx.drawImage(tile, i * step, 0, step, 512, Math.min(d0, d1), 0, Math.abs(d1 - d0) + 0.6, 512);
      else wctx.drawImage(tile, 0, i * step, 512, step, 0, Math.min(d0, d1), 512, Math.abs(d1 - d0) + 0.6);
    }
    wctx.filter = 'none';
    return warped;
  }

  function paint() {
    state.frame += 1;
    const { width: W, height: H } = state;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#c9c2b4');
    bg.addColorStop(1, '#8f8a80');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    if (!ready) return;
    ctx.save();
    ctx.filter = state.light === 1 ? 'none' : 'brightness(' + state.light + ')';
    for (const face of state.faces) {
      const size = face.s * H;
      ctx.save();
      ctx.translate(face.x * W, face.y * H);
      ctx.rotate(face.roll || 0);
      ctx.drawImage(warp(face), -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    ctx.restore();
  }

  const stream = { current: null };
  function getStream() {
    paint();
    if (!stream.current || stream.current.getVideoTracks()[0].readyState === 'ended') {
      stream.current = canvas.captureStream(30);
    }
    return stream.current;
  }
  setInterval(paint, 1000 / 30);

  window.__cam = {
    set(next = {}) {
      Object.assign(state, next);
      if (next.faces) state.faces = next.faces.map((f) => ({ x: 0.5, y: 0.5, s: 0.62, roll: 0, yaw: 0, pitch: 0, ...f }));
      paint();
    },
    get() { return JSON.parse(JSON.stringify(state)); },
    facing() { return state.facing; },
    /** Camera-frame pixels of tile point (u, v) for face i (no yaw/pitch). */
    toFrame(u, v, i = 0) {
      const f = state.faces[i];
      const size = f.s * state.height;
      const c = Math.cos(f.roll || 0), s = Math.sin(f.roll || 0);
      const x = u * size, y = v * size;
      return { x: f.x * state.width + x * c - y * s, y: f.y * state.height + x * s + y * c };
    }
  };

  if (!navigator.mediaDevices) Object.defineProperty(navigator, 'mediaDevices', { value: {} });
  navigator.mediaDevices.getUserMedia = async (constraints) => {
    const video = constraints && constraints.video;
    state.facing = (video && video.facingMode) || 'user';
    const source = getStream();
    // A fresh clone per call, like a real camera: the app stops old tracks.
    return new MediaStream(source.getVideoTracks().map((track) => track.clone()));
  };
  navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'videoinput', deviceId: 'fake', label: 'MIRA fake camera', groupId: 'fake' }];
})();

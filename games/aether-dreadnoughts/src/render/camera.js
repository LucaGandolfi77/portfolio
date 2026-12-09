/* Camera rig: third-person orbit (heavy, smoothed) and the brass spyglass (narrow FOV from the bow). */
import { CLOUD_TOP, CLASSES } from '../sim/data.js';

export class CameraRig {
  constructor(camera) {
    this.cam = camera;
    this.yaw = 0; this.pitch = 0.16; this.zoom = 1; this.spy = false;
    this.fov = 62; this.shake = 0;
    this.px = 0; this.py = 300; this.pz = -300; this.ready = false;
    this.dx = 0; this.dy = 0; this.dz = 1;          // look direction (also the aim ray)
    this.ox = 0; this.oy = 0; this.oz = 0;          // ray origin
    this.chase = null; this.cw = 0;                  // shell-chase camera: target {x,y,z,vx,vy,vz}, blend weight 0..1
    this.cx = 0; this.cy = 0; this.cz = 0;
  }
  look(dx, dy) {
    if (this.chase) return;                          // the view belongs to the shell while it flies
    const k = this.spy ? 0.0009 : 0.0032;
    this.yaw -= dx * k;
    this.pitch = Math.max(this.spy ? -0.25 : -0.3, Math.min(this.spy ? 0.45 : 0.7, this.pitch - dy * k));
  }
  setSpy(on) { this.spy = on; }
  wheel(d) { this.zoom = Math.max(0.55, Math.min(2.2, this.zoom * (1 + d * 0.0012))); }
  snapBehind(h) { this.yaw = h; }
  update(dt, s, free) {
    const cam = this.cam;
    const cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    this.dx = Math.sin(this.yaw) * cp; this.dy = sp; this.dz = Math.cos(this.yaw) * cp;
    const tfov = this.spy ? 11 : 62;
    this.fov += (tfov - this.fov) * (1 - Math.exp(-dt * 9));
    const k = 1 - Math.exp(-dt * (this.spy ? 30 : 7));
    let tx, ty, tz;
    if (this.spy) {
      const off = s.L * 0.3;
      tx = s.x + Math.sin(this.yaw) * off; tz = s.z + Math.cos(this.yaw) * off; ty = s.y + s.H * 0.55;
    } else {
      const dist = (s.L * 1.35 + 60) * this.zoom;
      tx = s.x - this.dx * dist; ty = s.y + s.H * 0.4 - this.dy * dist + s.H * 0.5 + (CLASSES[s.cls].naval ? s.H * 1.1 + 6 : 0); tz = s.z - this.dz * dist;
    }
    if (ty < CLOUD_TOP + 14) ty = CLOUD_TOP + 14;
    if (!this.ready) { this.px = tx; this.py = ty; this.pz = tz; this.ready = true; }
    this.px += (tx - this.px) * k; this.py += (ty - this.py) * k; this.pz += (tz - this.pz) * k;
    if (this.shake > 0.01) this.shake *= Math.max(0, 1 - dt * 5); else this.shake = 0;
    const sh = this.shake;
    cam.position.set(this.px + (Math.random() - 0.5) * sh, this.py + (Math.random() - 0.5) * sh, this.pz + (Math.random() - 0.5) * sh);
    // the aim ray always comes from the normal camera, even while the chase camera is showing the shell
    this.ox = cam.position.x; this.oy = cam.position.y; this.oz = cam.position.z;
    const c = this.chase;
    this.cw += ((c ? 1 : 0) - this.cw) * (1 - Math.exp(-dt * (c ? 9 : 4)));
    if (this.cw < 0.004) this.cw = 0;
    if (this.cw > 0) {
      if (c) {
        // behind and slightly above the shell, looking along its flight; after impact it stays on the explosion
        const sp = Math.hypot(c.vx, c.vy, c.vz) || 1;
        const ux = c.vx / sp, uy = c.vy / sp, uz = c.vz / sp;
        const back = 34, up = 7;
        const tx = c.x - ux * back, ty = c.y - uy * back + up, tz = c.z - uz * back;
        if (!this.chased) { this.cx = tx; this.cy = ty; this.cz = tz; this.chased = true; }
        const kk = 1 - Math.exp(-dt * 14);
        this.cx += (tx - this.cx) * kk; this.cy += (ty - this.cy) * kk; this.cz += (tz - this.cz) * kk;
        this.lx = c.x + ux * 30; this.ly = c.y + uy * 30; this.lz = c.z + uz * 30;
      }
      const w = this.cw * this.cw * (3 - 2 * this.cw);
      const px = cam.position.x + (this.cx - cam.position.x) * w, py = cam.position.y + (Math.max(this.cy, CLOUD_TOP + 6) - cam.position.y) * w, pz = cam.position.z + (this.cz - cam.position.z) * w;
      const lx = cam.position.x + this.dx * 100, ly = cam.position.y + this.dy * 100, lz = cam.position.z + this.dz * 100;
      cam.position.set(px, py, pz);
      cam.lookAt(lx + (this.lx - lx) * w, ly + (this.ly - ly) * w, lz + (this.lz - lz) * w);
      const f = this.fov + (54 - this.fov) * w;
      if (Math.abs(cam.fov - f) > 0.01) { cam.fov = f; cam.updateProjectionMatrix(); }
      return;
    }
    this.chased = false;
    cam.lookAt(cam.position.x + this.dx * 100, cam.position.y + this.dy * 100, cam.position.z + this.dz * 100);
    if (Math.abs(cam.fov - this.fov) > 0.01) { cam.fov = this.fov; cam.updateProjectionMatrix(); }
  }
  /* A fixed showcase camera (menu / drydock): orbit around a point. */
  orbit(dt, cx, cy, cz, dist, yaw, pitch) {
    const cam = this.cam;
    cam.position.set(cx + Math.sin(yaw) * Math.cos(pitch) * dist, cy + Math.sin(pitch) * dist, cz + Math.cos(yaw) * Math.cos(pitch) * dist);
    cam.lookAt(cx, cy, cz);
    if (cam.fov !== 50) { cam.fov = 50; cam.updateProjectionMatrix(); }
  }
}

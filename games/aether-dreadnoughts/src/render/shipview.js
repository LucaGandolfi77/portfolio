/* Visual twin of a simulated ship: model + hardpoint turrets, propellers, chimney glow, team pennant. */
import * as T from '../../vendor/three.js';
import { CLASSES, SKINS, SEA_LIFT } from '../sim/data.js';
import { TURRET_FOR, node, nodes } from './assets.js';
import { MATS as M } from './materials.js';
import { makeFigurehead } from './figureheads.js';

const TEAM_COLOR = [0x4fd0ff, 0xd8343c];
const NAVY_HULL = [0x6a8095, 0x86706a], NAVY_BAND = [0x3f9ee0, 0xd8343c];      // naval paint by team: blue-grey / warm grey hulls, blue / red funnel bands
const _v = new T.Vector3();

export class ShipView {
  constructor(assets, ship, opts = {}) {
    this.assets = assets; this.sim = ship; this.cls = ship.cls; this.opts = opts; this.naval = !!CLASSES[ship.cls].naval;
    this.group = new T.Group();
    this.kick = [0, 0, 0]; this.turrets = []; this.props = []; this.chimneys = []; this.glows = [];
    this.version = -1; this.coil = null; this.gatlings = []; this.pdAng = 0; this.fade = 1; this.swell = 0.4;
    this.rebuild();
  }

  rebuild() {
    const g = this.group;
    for (let i = g.children.length - 1; i >= 0; i--) g.remove(g.children[i]);
    this.turrets.length = 0; this.props.length = 0; this.chimneys.length = 0; this.glows.length = 0; this.gatlings.length = 0; this.coil = null;
    const model = this.assets.ship(this.cls);
    const c = CLASSES[this.cls];
    this.model = model; g.add(model);
    if (c.naval) model.position.y = -SEA_LIFT * c.H;                   // naval models are built with the waterline at y = 0
    const tname = TURRET_FOR[this.cls];
    nodes(model, 'mount_turret_').forEach((m, i) => {
      const t = this.assets.turret(tname); t.scale.setScalar((c.naval ? 1 : 1.3) * (c.turretScale || 1)); m.add(t);
      const tu = c.turrets[i] || { dir: 0, arc: 270 };
      const pivot = node(t, 'barrels');
      this.turrets.push({ root: t, pivot, yaw: tu.dir * Math.PI / 180, dir: tu.dir * Math.PI / 180, arc: tu.arc * Math.PI / 180, kick: 0, restZ: pivot ? pivot.position.z : 0 });
    });
    const mt = node(model, 'mount_tesla_1');
    if (mt) { this.coil = this.assets.turret('tesla_coil'); mt.add(this.coil); this.arcTip = node(this.coil, 'arc_tip'); }
    nodes(model, 'mount_gatling_').forEach(m => { const t = this.assets.turret('gatling'); m.add(t); this.gatlings.push({ root: t, pivot: node(t, 'barrels') }); });
    nodes(model, 'propeller_').forEach(p => this.props.push(p));
    nodes(model, 'chimney_').forEach(ch => {
      const glow = new T.Mesh(new T.SphereGeometry(1, 8, 6), new T.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending }));
      glow.scale.setScalar(c.W * 0.07); ch.add(glow); this.glows.push(glow); this.chimneys.push(ch);
    });
    const fh = node(model, 'figurehead_1');
    this.figHost = c.naval ? null : fh; this.setFigurehead(this.opts.figurehead || this.sim.figurehead);
    // team pennant on a mast at the stern
    const mast = new T.Group(); mast.position.set(0, c.naval ? c.H * (0.22 - SEA_LIFT) : c.H * 0.6, -c.L * (c.naval ? 0.47 : 0.44));
    mast.add(new T.Mesh(new T.CylinderGeometry(0.12, 0.12, 5, 5), M.iron));
    const flag = new T.Mesh(new T.PlaneGeometry(4, 1.8), new T.MeshBasicMaterial({ color: TEAM_COLOR[this.sim.team], side: T.DoubleSide }));
    flag.position.set(0, 1.8, -2.1); flag.rotation.y = Math.PI / 2; mast.add(flag); this.flag = flag;
    g.add(mast);
    this.applySkin();
    this.version = this.assets.version;
  }

  /* Liveries tint the hull wood, the gasbag canvas and the trim; materials are cloned so other ships keep their colours. */
  applySkin() {
    if (CLASSES[this.cls].naval) {                                   // fleets are told apart by hull tone and funnel band
      const cache = new Map(), team = this.sim.team ? 1 : 0;
      this.model.traverse(o => {
        if (!o.isMesh || !o.material) return;
        const nm = o.material.name, col = nm === 'hullgrey' ? NAVY_HULL[team] : nm === 'band' ? NAVY_BAND[team] : null;
        if (col === null) return;
        let m = cache.get(o.material);
        if (!m) { m = o.material.clone(); m.color.setHex(col); cache.set(o.material, m); }
        o.material = m;
      });
      return;
    }
    const k = SKINS.find(s => s.id === this.opts.skin);
    if (!k || (!k.hull && !k.canvas && !k.trim)) return;
    const slot = m => (m === M.mahogany || m.name === 'mahogany') ? 'hull' : (m === M.canvas || m.name === 'canvas') ? 'canvas' : (m === M.verdigris || m.name === 'verdigris') ? 'trim' : null;
    const cache = new Map();
    this.model.traverse(o => {
      if (!o.isMesh || !o.material) return;
      const sl = slot(o.material);
      if (!sl || !k[sl]) return;
      let m = cache.get(o.material);
      if (!m) { m = o.material.clone(); m.color.setHex(k[sl]); cache.set(o.material, m); }
      o.material = m;
    });
  }
  setSkin(id) { if (this.opts.skin === id) return; this.opts = { ...this.opts, skin: id }; this.rebuild(); }

  setFigurehead(id) {
    if (this.fig) { this.fig.parent && this.fig.parent.remove(this.fig); this.fig = null; }
    const f = makeFigurehead(id, 1 + CLASSES[this.cls].L / 200);
    if (f && this.figHost) { this.figHost.add(f); this.fig = f; }
  }

  /* upgrade levels glow: more coil light, brass barrel hue, hot boilers */
  setUpgrades(up) { this.up = up; }

  update(s, t, dt) {
    const g = this.group;
    g.position.set(s.x, s.y, s.z);
    if (this.naval) {                                                // the swell lifts, pitches and rolls the hull
      const sw = this.swell, ph = s.id * 1.7;
      g.position.y += Math.sin(t * 0.8 + ph) * 0.45 * sw * (1 + s.H / 60);
      g.rotation.set(-s.pitch + Math.sin(t * 0.7 + ph) * 0.012 * sw, s.h, s.roll + Math.sin(t * 0.55 + ph * 1.3) * 0.032 * sw, 'YXZ');
    } else g.rotation.set(-s.pitch, s.h, s.roll, 'YXZ');
    if (this.assets.version !== this.version) this.rebuild();
    const spin = (s.stall > 0 ? 0.3 : 4 + 30 * Math.abs(s.speed) / s.st.maxSpeed) * dt;
    for (let i = 0; i < this.props.length; i++) this.props[i].rotation.z += spin * (i ? -1 : 1);
    // turrets track the aim point within their arcs
    const aimOk = s.alive && s.aim.id !== undefined;
    for (let i = 0; i < this.turrets.length; i++) {
      const tu = this.turrets[i];
      let want = tu.dir;
      if (aimOk && (s.want[0] || s.want[1] || s.aim.id || s.isPlayer)) {
        const dx = s.aim.x - s.x, dz = s.aim.z - s.z;
        const ang = Math.atan2(dx * Math.cos(s.h) - dz * Math.sin(s.h), dx * Math.sin(s.h) + dz * Math.cos(s.h));
        let d = ang - tu.dir; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        if (Math.abs(d) <= tu.arc / 2) want = ang;
        else want = tu.dir + Math.sign(d) * tu.arc / 2;
      }
      let dd = want - tu.yaw; while (dd > Math.PI) dd -= 2 * Math.PI; while (dd < -Math.PI) dd += 2 * Math.PI;
      const rate = (CLASSES[this.cls].turretRate || 1.8) * dt; tu.yaw += Math.max(-rate, Math.min(rate, dd));
      tu.root.rotation.y = tu.yaw;
      if (tu.pivot) {
        const dist = Math.hypot(s.aim.x - s.x, s.aim.z - s.z);
        tu.pivot.rotation.x = -Math.min(0.7, Math.atan2(s.aim.y - s.y + dist * dist * 0.00004 * 40, Math.max(200, dist)) + dist * 0.0002);
        tu.kick *= Math.max(0, 1 - dt * 6);
        tu.pivot.position.z = tu.restZ - tu.kick;
      }
      tu.root.visible = s.turretOff[i] <= 0 || (Math.floor(t * 6) & 1) === 0;
    }
    // chimney glow: orange at Redline, white-hot at blowout
    const red = s.redline ? 0.55 + 0.25 * Math.sin(t * 14) : s.stall > 0 ? 0.9 : 0;
    for (const gl of this.glows) { gl.material.opacity += (red - gl.material.opacity) * Math.min(1, dt * 8); gl.material.color.setHex(s.stall > 0 ? 0xfff0c0 : 0xff7a1a); }
    if (this.coil) {
      const e = 0.9 + 0.5 * (s.pressure / 100) + (s.reload[2] > 0 ? 0 : 0.5 * Math.abs(Math.sin(t * 9)));
      M.glow.emissiveIntensity = 2.6 + e;
    }
    for (const gt of this.gatlings) if (gt.pivot) gt.pivot.rotation.z += (s.pdFiring ? 30 : 1.2) * dt;
    if (this.flag) this.flag.rotation.x = Math.sin(t * 5 + s.id) * 0.15;
  }

  recoil(i) { const tu = this.turrets[i]; if (tu) tu.kick = 1.4; }

  worldOf(obj, out) { obj.getWorldPosition(out); return out; }
  dispose() { this.group.parent && this.group.parent.remove(this.group); }
}

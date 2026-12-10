// Battle HUD: bars, radar, crosshair, lead marker, lock box and enemy labels.
import { ARENA_RADIUS, GUN_RANGE, ISLANDS } from '../sim/data.ts';
import type { Point2 } from '../sim/ballistics.ts';
import { wrapAngle } from '../sim/math.ts';
import type { Ship } from '../sim/ship.ts';
import { teamScore } from '../sim/world.ts';
import type { World } from '../sim/world.ts';
import type { Stage } from '../render/stage.ts';
import { t } from '../i18n.ts';
import { $, setHidden, setText } from './dom.ts';

const RADAR_RANGE = 520;

export interface HudView {
  aim: Point2;
  lead: Point2 | null;     // where to shoot, for the enemy under the crosshair
  assisted: boolean;       // the crosshair snapped onto the lead point
  weapon: 'cannon' | 'missile';
  viewYaw: number;
  zoom: boolean;
  incoming: boolean;
}

export class Hud {
  private readonly radar = $<HTMLCanvasElement>('radar');
  private readonly ctx = this.radar.getContext('2d')!;
  private readonly labels: { root: HTMLElement; name: HTMLElement; bar: HTMLElement }[] = [];
  private readonly point = { x: 0, y: 0 };
  private readonly gears = Array.from(document.querySelectorAll<HTMLElement>('[data-gear]'));
  private toastTimer = 0;
  private radarClock = 0;
  private readonly cache = new Map<string, string>();

  constructor() {
    const layer = $('labels');
    for (let i = 0; i < 6; i++) {
      const root = document.createElement('div');
      root.className = 'label';
      const name = document.createElement('span');
      const track = document.createElement('i');
      const bar = document.createElement('b');
      track.append(bar);
      root.append(name, track);
      root.hidden = true;
      layer.append(root);
      this.labels.push({ root, name, bar });
    }
  }

  /** Writes a CSS value only when it changes. */
  private style(el: HTMLElement, prop: string, value: string): void {
    const key = `${el.id}:${prop}`;
    if (this.cache.get(key) === value) return;
    this.cache.set(key, value);
    el.style.setProperty(prop, value);
  }

  toast(message: string, tone: 'good' | 'bad' | '' = ''): void {
    const el = $('toast');
    el.textContent = message;
    el.className = `toast show ${tone}`;
    this.toastTimer = 2.4;
  }

  flash(kind: 'damage' | 'hit'): void {
    const el = $(kind === 'damage' ? 'damage-flash' : 'hitmarker');
    el.classList.remove('on');
    void el.offsetWidth; // restart the animation
    el.classList.add('on');
  }

  reset(): void {
    this.cache.clear();
    this.toastTimer = 0;
    $('toast').className = 'toast';
    for (const l of this.labels) l.root.hidden = true;
  }

  update(w: World, me: Ship, view: HudView, stage: Stage, dt: number): void {
    const hp = Math.max(0, me.hp / me.maxHp);
    this.style($('hp-fill'), 'transform', `scaleX(${hp.toFixed(3)})`);
    this.style($('hp-fill'), 'background-color', hp > 0.5 ? '#46d58b' : hp > 0.25 ? '#ffc23d' : '#ff5340');
    setText($('hp-text'), `${Math.ceil(me.hp)} / ${me.maxHp}`);
    setText($('speed'), `${Math.round(Math.abs(me.speed) * 1.944)} ${t('knots')}`);
    setText($('score-blue'), String(teamScore(w, 0)));
    setText($('score-red'), String(teamScore(w, 1)));
    const s = Math.ceil(w.timeLeft);
    setText($('timer'), `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`);
    this.style($('rudder-needle'), 'transform', `translateX(${(me.rudder * 42).toFixed(1)}px)`);
    for (const b of this.gears) b.classList.toggle('on', Number(b.dataset.gear) === me.gear);

    this.reload('weapon-cannon', me.gunCd / me.cls.gunReload);
    this.reload('weapon-missile', me.missileCd / me.cls.missileReload);
    this.reload('flare', me.flareCd / me.cls.flareReload);
    this.reload('fire', view.weapon === 'cannon' ? me.gunCd / me.cls.gunReload : me.missileCd / me.cls.missileReload);
    $('weapon-cannon').classList.toggle('on', view.weapon === 'cannon');
    $('weapon-missile').classList.toggle('on', view.weapon === 'missile');
    $('zoom').classList.toggle('on', view.zoom);
    setHidden($('binoculars'), !view.zoom);
    setHidden($('warning'), !view.incoming);

    this.crosshair(me, view, stage);
    this.lockBox(w, me, view, stage);
    this.shipLabels(w, me, stage);

    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) $('toast').classList.remove('show');
    }
    this.radarClock -= dt;
    if (this.radarClock <= 0) {
      this.radarClock = 0.1;
      this.drawRadar(w, me, view.viewYaw);
    }
  }

  private reload(id: string, remaining: number): void {
    const el = $(id);
    const done = Math.round((1 - Math.min(1, Math.max(0, remaining))) * 50) * 2;
    this.style(el, '--load', `${done}%`);
    el.classList.toggle('ready', done >= 100);
  }

  private place(el: HTMLElement, stage: Stage, x: number, y: number, z: number): boolean {
    const visible = stage.project(x, y, z, this.point);
    setHidden(el, !visible);
    if (visible) el.style.transform = `translate3d(${this.point.x.toFixed(1)}px, ${this.point.y.toFixed(1)}px, 0)`;
    return visible;
  }

  private crosshair(me: Ship, view: HudView, stage: Stage): void {
    const cross = $('crosshair');
    const lead = $('lead');
    const cannon = view.weapon === 'cannon' && me.alive;
    if (!cannon) {
      setHidden(cross, true);
      setHidden(lead, true);
      return;
    }
    if (this.place(cross, stage, view.aim.x, 1, view.aim.z)) {
      cross.classList.toggle('assisted', view.assisted);
      const d = Math.hypot(view.aim.x - me.x, view.aim.z - me.z);
      setText($('range'), `${Math.round(d / 10) * 10} m`);
    }
    if (view.lead && Math.hypot(view.lead.x - me.x, view.lead.z - me.z) < GUN_RANGE) this.place(lead, stage, view.lead.x, 2.5, view.lead.z);
    else setHidden(lead, true);
  }

  private lockBox(w: World, me: Ship, view: HudView, stage: Stage): void {
    const box = $('lockbox');
    const hint = $('lockhint');
    const target = me.lockTarget >= 0 ? w.ships[me.lockTarget] : null;
    const missile = view.weapon === 'missile' && me.alive;
    setHidden(hint, !missile);
    if (!missile || !target) {
      setHidden(box, true);
      setText(hint, t('noLock'));
      hint.classList.remove('locked');
      return;
    }
    const locked = me.lock >= 1;
    setText(hint, locked ? t('locked') : t('locking'));
    hint.classList.toggle('locked', locked);
    if (this.place(box, stage, target.x, 5, target.z)) {
      box.classList.toggle('locked', locked);
      this.style(box, '--grow', (1 + (1 - me.lock) * 0.9).toFixed(2));
    }
  }

  private shipLabels(w: World, me: Ship, stage: Stage): void {
    for (let i = 0; i < this.labels.length; i++) {
      const s = w.ships[i];
      const label = this.labels[i];
      const d = Math.hypot(s.x - me.x, s.z - me.z);
      if (s === me || !s.alive || !stage.project(s.x, s.cls.deckY + 15, s.z, this.point)) {
        setHidden(label.root, true);
        continue;
      }
      setHidden(label.root, false);
      label.root.className = `label ${s.team === me.team ? 'ally' : 'enemy'}`;
      // staggered heights, so ships that line up do not print over each other
      label.root.style.transform = `translate3d(${this.point.x.toFixed(1)}px, ${(this.point.y - (i % 3) * 15).toFixed(1)}px, 0)`;
      setText(label.name, `${s.name} · ${Math.round(d / 10) * 10} m`);
      label.bar.style.transform = `scaleX(${(s.hp / s.maxHp).toFixed(3)})`;
    }
  }

  /** Round minimap, turned so that the top is where the camera looks. */
  private drawRadar(w: World, me: Ship, viewYaw: number): void {
    const c = this.ctx;
    const size = this.radar.width;
    const half = size / 2;
    const scale = (half - 4) / RADAR_RANGE;
    c.clearRect(0, 0, size, size);
    c.save();
    c.beginPath();
    c.arc(half, half, half - 1, 0, Math.PI * 2);
    c.fillStyle = 'rgba(6, 26, 38, 0.72)';
    c.fill();
    c.clip();
    const sin = Math.sin(viewYaw);
    const cos = Math.cos(viewYaw);
    // screen right is starboard of the view direction
    const px = (x: number, z: number) => half + (-(x - me.x) * cos + (z - me.z) * sin) * scale;
    const py = (x: number, z: number) => half - ((x - me.x) * sin + (z - me.z) * cos) * scale;

    c.strokeStyle = 'rgba(130, 220, 230, 0.25)';
    c.lineWidth = 1;
    for (const r of [0.5, 1]) {
      c.beginPath();
      c.arc(half, half, (half - 3) * r, 0, Math.PI * 2);
      c.stroke();
    }
    // view cone
    c.beginPath();
    c.moveTo(half, half);
    c.arc(half, half, half, -Math.PI / 2 - 0.3, -Math.PI / 2 + 0.3);
    c.fillStyle = 'rgba(150, 235, 240, 0.13)';
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    c.beginPath();
    c.arc(px(0, 0), py(0, 0), ARENA_RADIUS * scale, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#8c8a62';
    for (const i of ISLANDS) {
      c.beginPath();
      c.arc(px(i.x, i.z), py(i.x, i.z), i.r * scale, 0, Math.PI * 2);
      c.fill();
    }
    c.fillStyle = '#ffd34d';
    for (const m of w.missiles) {
      if (m.active) c.fillRect(px(m.x, m.z) - 1.5, py(m.x, m.z) - 1.5, 3, 3);
    }
    for (const s of w.ships) {
      if (!s.alive) continue;
      let x = px(s.x, s.z);
      let y = py(s.x, s.z);
      const off = Math.hypot(x - half, y - half);
      if (off > half - 6) {
        x = half + ((x - half) / off) * (half - 6);
        y = half + ((y - half) / off) * (half - 6);
      }
      const angle = -wrapAngle(s.heading - viewYaw);
      c.save();
      c.translate(x, y);
      c.rotate(angle);
      c.beginPath();
      const k = size / 128;
      c.moveTo(0, -7 * k);
      c.lineTo(4 * k, 5 * k);
      c.lineTo(-4 * k, 5 * k);
      c.closePath();
      c.fillStyle = s === me ? '#ffffff' : s.team === me.team ? '#39b4ff' : '#ff5b45';
      c.fill();
      c.restore();
    }
    c.restore();
  }
}

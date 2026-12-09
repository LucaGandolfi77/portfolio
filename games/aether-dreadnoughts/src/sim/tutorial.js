/* Training Flight coach: a short list of steps, each completed by something the player actually does. Pure logic. */
export const STEPS = [
  { id: 'throttle', key: 'Press W (or push the throttle lever up) to build speed', touch: 'Push the right lever up to build speed', done: c => c.p.speed > c.p.st.maxSpeed * 0.55 },
  { id: 'turn', key: 'Steer with A / D: ships turn slowly and heel over', touch: 'Slide the left slider to steer: ships turn slowly', done: c => Math.abs(c.turned) > 0.7 },
  { id: 'climb', key: 'Press R to climb a tier, F to descend (high = range, low = stealth)', touch: 'Tap ▲ to climb a tier, ▼ to descend', done: c => c.p.tier !== 1 || c.p.tierCmd !== 1 || Math.abs(c.p.y - c.y0) > 120 },
  { id: 'find', key: 'Bring the Target Skiff into your sights (move the mouse)', touch: 'Drag the sky to look: bring the Target Skiff into the reticle', done: c => c.p.aim.id === c.target.id },
  { id: 'fire', key: 'Left-click or Space fires. Salvos build boiler pressure', touch: 'Tap 1 to fire thermite shells', done: c => c.fired > 0 },
  { id: 'hit', key: 'Aim ahead of a moving ship, up for distance. Land a hit on the target', touch: 'Land a hit on the target: lead and raise for distance', done: c => c.target.hp < c.target.maxHp },
  { id: 'ap', key: 'Press 2 for armour-piercing shells (they ignore light armour but ricochet on angles) and fire once', touch: 'Tap 2 for armour-piercing shells and fire once', done: c => c.apFired > 0 },
  { id: 'vent', key: 'Press V to vent steam: keep the boiler between 80 and 99 for Redline', touch: 'Tap VENT to release steam: Redline is 80–99 pressure', done: c => c.vented },
  { id: 'sink', key: 'Sink the target skiff to finish training', touch: 'Sink the target skiff to finish training', done: c => !c.target.alive }
];

export class Tutorial {
  constructor(touch = false) { this.touch = touch; this.i = 0; this.turned = 0; this.fired = 0; this.apFired = 0; this.vented = false; this.started = false; this.lastFire = -99; }
  get step() { return STEPS[this.i] || null; }
  get text() { const s = this.step; return s ? (this.touch ? s.touch : s.key) : 'Training complete'; }
  get finished() { return this.i >= STEPS.length; }
  /* call every frame while training; returns true when the step advanced */
  update(w, p) {
    const target = w.target; if (!p || !target) return false;
    if (!this.started) { this.started = true; this.h0 = p.h; this.y0 = p.y; this.lastFire = p.lastFire; this.pressure = p.pressure; }
    let d = p.h - this.h0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    if (Math.abs(d) > Math.abs(this.turned)) this.turned = d;
    if (p.lastFire > this.lastFire + 1e-6 && this.lastFire !== p.lastFire) { this.fired++; if (p.ord === 'ap') this.apFired++; this.lastFire = p.lastFire; }
    if (p.vent > 0) this.vented = true;
    const s = this.step; if (!s) return false;
    if (s.done({ p, target, turned: this.turned, y0: this.y0, fired: this.fired, apFired: this.apFired, vented: this.vented })) { this.i++; return true; }
    return false;
  }
}

// Touch, mouse, keyboard and gamepad, turned into game actions. Every action is
// applied inside the event handler, so it is on screen at the next frame.
export class Input {
  constructor(app, stage) {
    this.app = app; this.stage = stage; this.keys = new Map(); this.pad = {}; this.g = null;
    stage.addEventListener('pointerdown', (e) => this.down(e)); stage.addEventListener('pointermove', (e) => this.drag(e));
    stage.addEventListener('pointerup', (e) => this.up(e)); stage.addEventListener('pointercancel', (e) => this.up(e, true));
    stage.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => this.key(e, true)); addEventListener('keyup', (e) => this.key(e, false));
    addEventListener('blur', () => this.release());
  }
  release() { this.keys.clear(); this.pad = {}; this.g = null; if (this.app.game) this.app.game.soft = false; }

  // ---- one finger: drag to move, tap to turn, flick down to drop
  down(e) {
    if (this.g || !this.app.active || (e.button || 0) !== 0) return;
    e.preventDefault(); try { this.stage.setPointerCapture(e.pointerId); } catch { /* synthetic event */ }
    const g = this.app.game;
    this.g = { id: e.pointerId, x0: e.clientX, y0: e.clientY, ax: e.clientX, t0: e.timeStamp, placed: g.placed, phase: g.phase, moved: false, soft: false, log: [[e.timeStamp, e.clientY]] };
  }
  drag(e) {
    const s = this.g; if (!s || s.id !== e.pointerId || !this.app.active) return;
    const g = this.app.game, set = this.app.settings, step = Math.max(16, Math.min(46, this.app.view.cellCss)) / set.sens, dx = e.clientX - s.x0, dy = e.clientY - s.y0;
    s.log.push([e.timeStamp, e.clientY]); if (s.log.length > 12) s.log.shift();
    if (!s.moved && Math.abs(dx) > Math.max(9, step * 0.45) && Math.abs(dx) > Math.abs(dy) * 0.9) { s.moved = true; s.ax = s.x0 + Math.sign(dx) * step * 0.1; if (g.phase === 'hot') this.app.act('cool', e); }
    if (s.moved) {
      if (!g.canPlay) { s.ax = e.clientX; return; }
      let n = Math.trunc((e.clientX - s.ax) / (step * 0.8)); if (n) n = Math.trunc((e.clientX - s.ax) / step) || n;
      while (n) { const d = Math.sign(n); if (!this.app.act('move', e, d)) { s.ax = e.clientX; break; } s.ax += d * step; n -= d; }
    }
    // a slow pull down lowers the piece and can never drop it
    const slow = e.timeStamp - s.t0 > 260;
    if (slow && !s.soft && dy > 34 && dy > Math.abs(e.clientX - s.x0) * 1.2) { s.soft = true; }
    if (s.soft) { const [t, y] = s.log[0]; const back = (e.clientY - y) / Math.max(1, e.timeStamp - t) < -0.15; g.soft = !back && g.placed === s.placed && g.canPlay; }
  }
  up(e, cancel = false) {
    const s = this.g; if (!s || s.id !== e.pointerId) return; this.g = null;
    const g = this.app.game; if (!g) return; g.soft = false; if (cancel || !this.app.active) return;
    const dx = e.clientX - s.x0, dy = e.clientY - s.y0, dt = e.timeStamp - s.t0;
    if (Math.hypot(dx, dy) < 14 && !s.moved && !s.soft && dt < 420) { this.app.act(g.phase === 'hot' ? 'melt' : 'rotate', e, 1); return; }
    // a flick: quick, straight down, begun on this very piece and not after a drag
    if (!s.moved && !s.soft && dt < 340 && dy > 42 && dy > Math.abs(dx) * 1.7 && dy / Math.max(1, dt) > 0.28) {
      if (g.phase === 'hot') this.app.act('cool', e); else if (g.placed === s.placed && s.phase === 'fall') this.app.act('drop', e);
    }
  }

  // ---- keyboard, with our own repeat
  key(e, on) {
    const k = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down', ArrowUp: 'turn', KeyX: 'turn', KeyW: 'turn', KeyZ: 'back', KeyQ: 'back', Space: 'drop', KeyU: 'undo', Backspace: 'undo', KeyP: 'pause', Escape: 'pause' }[e.code];
    if (!k || e.metaKey || e.ctrlKey || e.altKey) return;
    if (!on) { this.keys.delete(k); if (k === 'down' && this.app.game) this.app.game.soft = false; return; }
    if (k === 'pause') { if (!e.repeat && this.app.togglePause()) e.preventDefault(); return; }
    if (!this.app.active) return;
    e.preventDefault(); if (e.repeat || this.keys.has(k)) return;
    this.press(k, e); this.keys.set(k, { held: 0, n: 0 });
  }
  press(k, e) {
    const g = this.app.game, hot = g.phase === 'hot';
    if (k === 'left' || k === 'right') { if (hot) this.app.act('cool', e); this.app.act('move', e, k === 'left' ? -1 : 1); }
    else if (k === 'turn') this.app.act(hot ? 'melt' : 'rotate', e, 1);
    else if (k === 'back') this.app.act(hot ? 'melt' : 'rotate', e, -1);
    else if (k === 'drop') this.app.act(hot ? 'cool' : 'drop', e);
    else if (k === 'down') { if (hot) this.app.act('cool', e); g.soft = true; }
    else if (k === 'undo') this.app.act('undo', e);
  }
  // called once per frame: repeats and gamepad
  poll(now) {
    // held time grows by at most two frames at once: after a stall a short press,
    // whose release is still waiting in the queue, must not turn into a repeat
    const dt = Math.min(34, now - (this.last || now)); this.last = now;
    if (!this.app.active) { if (this.keys.size) this.keys.clear(); this.readPad(now, false); return; }
    this.readPad(now, true);
    const { das, arr } = this.app.settings;
    for (const [k, d] of [['left', -1], ['right', 1]]) {
      const s = this.keys.get(k); if (!s) continue;
      s.held += dt; if (!this.app.game.canPlay) { s.held = Math.min(s.held, das); s.n = 0; continue; }
      const due = s.held < das ? 0 : arr < 5 ? 7 : 1 + Math.floor((s.held - das) / arr);
      while (s.n < due) { s.n++; if (!this.app.act('move', null, d)) break; }
      if (arr < 5) s.n = 0;
    }
    if (this.keys.has('down')) this.app.game.soft = this.app.game.canPlay;
  }
  readPad(now, live) {
    const p = [...(navigator.getGamepads?.() || [])].find((q) => q && q.connected); if (!p) return;
    const b = (i) => !!p.buttons[i]?.pressed, x = p.axes[0] || 0, y = p.axes[1] || 0;
    const st = { left: b(14) || x < -0.55, right: b(15) || x > 0.55, down: b(13) || y > 0.65, turn: b(0) || b(5), back: b(1) || b(4), drop: b(12) || b(3), undo: b(2), pause: b(9) };
    for (const k of Object.keys(st)) {
      const was = this.pad[k]; this.pad[k] = st[k]; if (st[k] === !!was) continue;
      if (!st[k]) { this.keys.delete(k); if (k === 'down') this.app.game && (this.app.game.soft = false); continue; }
      if (k === 'pause') { this.app.togglePause(); continue; }
      if (live) { this.press(k, null); this.keys.set(k, { held: 0, n: 0 }); }
      else if (k === 'turn') document.activeElement?.click?.();
      else if (k === 'down' || k === 'right') this.focus(1); else if (k === 'left') this.focus(-1);
    }
  }
  focus(d) { const a = [...document.querySelectorAll('.screen.on button:not([disabled]), .screen.on a, .screen.on input, .screen.on select')].filter((n) => n.offsetParent); if (a.length) a[(a.indexOf(document.activeElement) + d + a.length) % a.length].focus(); }
}

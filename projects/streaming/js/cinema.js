/* Streaming — Cinema Prism turntable (fallback vanilla, no WebGL required) and state stills */
import { TURNTABLE_COUNT, TURNTABLE_PATH, STATE_ART } from './config.js';

function reduceMotion() {
  try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
}

export function frameUrl(index, count = TURNTABLE_COUNT, base = TURNTABLE_PATH) {
  const i = ((Math.round(index) % count) + count) % count;
  return `${base}${String(i).padStart(2, '0')}.webp`;
}

export class Turntable {
  constructor(el, opts = {}) {
    this.el = el;
    this.frameEl = el.querySelector('img');
    this.count = opts.count || TURNTABLE_COUNT;
    this.path = opts.path || TURNTABLE_PATH;
    this.index = 0;
    this.delay = 0;
    this.visible = true;
    this.dragging = false;
    this.pointerId = null;
    this.lastX = 0;
    this.raf = 0;
    this.last = 0;
    this.interactedAt = 0;
    this.paused = false;
    this.manualPaused = false;
    this.onVisibility = this.onVisibility.bind(this);
    this.onKey = this.onKey.bind(this);
    this.onDown = this.onDown.bind(this);
    this.onMove = this.onMove.bind(this);
    this.onUp = this.onUp.bind(this);
    this.onFrame = this.onFrame.bind(this);
  }

  mount() {
    if (!this.el || !this.frameEl) return this;
    this.el.style.setProperty('--frame', `url(${this.path}00.webp)`);
    this.preload();
    this.el.addEventListener('keydown', this.onKey);
    this.el.addEventListener('pointerdown', this.onDown);
    this.el.addEventListener('pointermove', this.onMove);
    this.el.addEventListener('pointerup', this.onUp);
    this.el.addEventListener('pointercancel', this.onUp);
    this.el.addEventListener('lostpointercapture', this.onUp);
    this.el.addEventListener('dragstart', (e) => e.preventDefault());
    if ('IntersectionObserver' in window) {
      this.io = new IntersectionObserver((entries) => {
        this.visible = entries.some((entry) => entry.isIntersecting);
      }, { threshold: 0.1 });
      this.io.observe(this.el);
    }
    document.addEventListener('visibilitychange', this.onVisibility);
    if (!reduceMotion() && !this.io) this.start();
    return this;
  }

  preload() {
    if (this._preloading) return;
    this._preloading = true;
    const first = new Image();
    first.onload = () => { this._firstLoaded = true; };
    first.src = frameUrl(0, this.count, this.path);
    let i = 1;
    const next = () => {
      if (i >= this.count) return;
      const img = new Image();
      img.onload = img.onerror = () => { i++; setTimeout(next, 32); };
      img.src = frameUrl(i, this.count, this.path);
    };
    setTimeout(next, 120);
  }

  show(index) {
    const next = ((Math.round(index) % this.count) + this.count) % this.count;
    if (next === this.index && this.frameEl.dataset.frame === String(next)) return;
    this.index = next;
    const url = frameUrl(next, this.count, this.path);
    this.frameEl.src = url;
    this.frameEl.dataset.frame = String(next);
    this.frameEl.dataset.kind = 'turntable';
    this.el.style.setProperty('--frame', `url(${url})`);
    this.el.dataset.frame = String(next);
  }

  step(delta) {
    if (this.manualPaused) return;
    this.show(this.index + delta);
    this.interactedAt = performance.now();
  }

  pauseAuto() { this.manualPaused = true; }

  resumeAuto() {
    this.manualPaused = false;
    this.interactedAt = performance.now();
    if (!reduceMotion()) this.start();
  }

  start() {
    if (this.raf || reduceMotion()) return;
    this.paused = false;
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.onFrame);
  }

  stop() {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.paused = true;
  }

  onVisibility() {
    if (document.hidden) this.stop();
    else if (!reduceMotion() && !this.paused) this.start();
  }

  onFrame(now) {
    this.raf = 0;
    const dt = Math.min(80, now - this.last);
    this.last = now;
    const paused = this.dragging || !this.visible || document.hidden || this.manualPaused;
    if (!paused && now - this.interactedAt > 3200) {
      this.delay += dt;
      if (this.delay >= 260) {
        this.delay = 0;
        this.show(this.index + 1);
      }
    }
    this.raf = requestAnimationFrame(this.onFrame);
  }

  onKey(event) {
    if (this.manualPaused) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); this.step(-1); }
    else if (event.key === 'ArrowRight') { event.preventDefault(); this.step(1); }
    else if (event.key === 'Home') { event.preventDefault(); this.show(0); this.interactedAt = performance.now(); }
  }

  onDown(event) {
    if (this.manualPaused) return;
    if (event.button != null && event.button !== 0) return;
    this.dragging = true;
    this.pointerId = event.pointerId;
    this.lastX = event.clientX;
    this.interactedAt = performance.now();
    try { this.el.setPointerCapture(event.pointerId); } catch (e) { /* optional */ }
    this.el.classList.add('is-dragging');
  }

  onMove(event) {
    if (!this.dragging || event.pointerId !== this.pointerId) return;
    const dx = event.clientX - this.lastX;
    if (Math.abs(dx) < 11) return;
    this.step(dx > 0 ? 1 : -1);
    this.lastX = event.clientX;
  }

  onUp(event) {
    if (!this.dragging || (this.pointerId != null && event.pointerId !== this.pointerId)) return;
    this.dragging = false;
    this.pointerId = null;
    this.interactedAt = performance.now();
    this.el.classList.remove('is-dragging');
  }

  destroy() {
    this.stop();
    this.io?.disconnect();
    document.removeEventListener('visibilitychange', this.onVisibility);
    this.el.removeEventListener('keydown', this.onKey);
    this.el.removeEventListener('pointerdown', this.onDown);
    this.el.removeEventListener('pointermove', this.onMove);
    this.el.removeEventListener('pointerup', this.onUp);
    this.el.removeEventListener('pointercancel', this.onUp);
    this.el.removeEventListener('lostpointercapture', this.onUp);
  }
}

export function initTurntable(el) {
  if (!el) return null;
  return new Turntable(el).mount();
}

export function setPlayerStateArt(imgEl, state) {
  if (!imgEl) return;
  const src = STATE_ART[state] || STATE_ART.idle;
  if (imgEl.getAttribute('src') !== src) imgEl.src = src;
}

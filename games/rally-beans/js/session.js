/* Session: wires calibration + swing detector for one source of input (camera or pointer fallback).
   PURE (no DOM, no timers). The UI layer calls pushFrame()/pushPointer() and reads the returned info. */
import { SwingDetector, DEFAULTS } from './swing.js';
import { Calibration } from './calibration.js';

export class Session {
  /** @param {{mode?:'camera'|'pointer', seated?:boolean}} o */
  constructor({ mode = 'camera', seated = false } = {}) {
    this.mode = mode;
    this.detector = new SwingDetector();
    this.cal = new Calibration({ seated });
    this.events = [];
    this.lastEvent = null; this.lastSample = null;
    if (mode === 'pointer') { this.cal.forceHand('right'); this.cal.skipPractice(DEFAULTS.sRef); this._applyCal(); }
  }
  get hand() { return this.cal.hand || 'right'; }
  get ready() { return this.cal.done; }
  _applyCal() {
    this.detector.setHandedness(this.cal.hand || 'right');
    if (this.cal.sRef) this.detector.setReference(this.cal.sRef);
  }
  /** Change the racket hand during play (button) without recalibrating the speed. */
  swapHand() {
    const ref = this.detector.o.sRef;
    this.cal.forceHand(this.hand === 'right' ? 'left' : 'right');
    this._applyCal();
    this.detector.setReference(ref); this.cal.sRef = ref;
    if (this.cal.phase === 'practice') this.cal.skipPractice(ref);
  }
  setSeated(v) { this.cal.setSeated(v); }
  restart() { this.cal.restart(); this.detector.reset(); this.lastEvent = null; }

  /** @param frame body frame from body.js toFrame(), or null when no body is visible */
  pushFrame(frame) {
    const before = this.cal.phase;
    const state = this.cal.pushFrame(frame);
    if (before === 'hand' && state.phase === 'practice') this._applyCal();
    let event = null;
    if (frame && (state.phase === 'practice' || state.phase === 'ready')) {
      const w = frame.wrist[this.hand === 'right' ? 'R' : 'L'];
      this.lastSample = { t: frame.t, x: w.x, y: w.y, vis: w.v, noseY: frame.nose.y };
      event = this.detector.push(this.lastSample);
    }
    if (event) this._emit(event);
    return { state: this.cal.state(), speed: this.detector.currentSpeed, event };
  }
  /** Pointer fallback: sample already in body space (see fallback-input.js). */
  pushPointer(sample) {
    if (!sample.flush) this.lastSample = sample;
    const event = sample.flush ? this.detector.flush(sample.t) : this.detector.push(sample);
    if (event) this._emit(event);
    return { state: this.cal.state(), speed: this.detector.currentSpeed, event };
  }
  _emit(ev) {
    this.lastEvent = ev; this.events.push(ev);
    if (this.events.length > 50) this.events.shift();
    if (this.cal.phase === 'practice') { this.cal.onSwing(ev); this._applyCal(); }
  }
}

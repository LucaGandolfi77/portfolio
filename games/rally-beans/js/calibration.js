/* Calibration state machine. PURE. Phases: 'frame' -> 'hand' -> 'practice' -> 'ready'.
   - frame:    get the player's shoulders (and hips in full-body mode) into view
   - hand:     raise the hand you want to play with above your head for 0.6 s -> that is the racket hand
   - practice: one forehand swing; its peak speed becomes the player's reference swing (sRef)
   Feed it body frames (body.js toFrame) and the swing events of a SwingDetector. */

export const CAL = {
  holdMs: 600,          // raise-hand hold time
  frameMs: 500,         // framing must be good this long
  sRefMin: 3, sRefMax: 14,
  full: { swMin: 0.12, swMax: 0.36 },   // shoulder width as a fraction of frame height
  seated: { swMin: 0.22, swMax: 0.7 }
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Calibration {
  constructor({ seated = false } = {}) { this.seated = seated; this.restart(); }
  restart() { this.phase = 'frame'; this.hand = null; this.sRef = null; this.t0 = null; this.hint = 'step_in'; this.progress = 0; this.holdSide = null; }
  setSeated(v) { this.seated = !!v; }
  get done() { return this.phase === 'ready'; }

  /** @returns {{phase, hint, progress, hand, sRef}} */
  pushFrame(f) {
    if (this.phase === 'frame') this._frame(f);
    else if (this.phase === 'hand') this._hand(f);
    return this.state();
  }
  state() { return { phase: this.phase, hint: this.hint, progress: this.progress, hand: this.hand, sRef: this.sRef }; }

  _frame(f) {
    const range = this.seated ? CAL.seated : CAL.full;
    let hint = null;
    if (!f) hint = 'step_in';
    else if (!this.seated && !f.hips) hint = 'show_hips';
    else if (f.sw > range.swMax) hint = 'step_back';
    else if (f.sw < range.swMin) hint = 'step_closer';
    if (hint) { this.hint = hint; this.t0 = null; this.progress = 0; return; }
    if (this.t0 === null) this.t0 = f.t;
    this.progress = clamp((f.t - this.t0) / CAL.frameMs, 0, 1);
    this.hint = 'hold_still';
    if (this.progress >= 1) { this.phase = 'hand'; this.hint = 'raise_hand'; this.t0 = null; this.progress = 0; this.holdSide = null; }
  }

  _hand(f) {
    if (!f) { this.t0 = null; this.progress = 0; this.hint = 'raise_hand'; return; }
    const up = (w) => w.v >= 0.5 && w.y > f.nose.y;
    const L = up(f.wrist.L), R = up(f.wrist.R);
    if (L && R) { this.t0 = null; this.progress = 0; this.hint = 'one_hand'; return; }
    const side = R ? 'R' : L ? 'L' : null;
    if (!side) { this.t0 = null; this.progress = 0; this.hint = 'raise_hand'; this.holdSide = null; return; }
    if (side !== this.holdSide || this.t0 === null) { this.holdSide = side; this.t0 = f.t; }
    this.progress = clamp((f.t - this.t0) / CAL.holdMs, 0, 1);
    this.hint = 'hold_up';
    if (this.progress >= 1) {
      this.hand = side === 'R' ? 'right' : 'left';
      this.phase = 'practice'; this.hint = 'practice_swing'; this.progress = 0;
    }
  }

  /** Call with every swing event; the first one during 'practice' sets the reference speed. */
  onSwing(ev) {
    if (this.phase !== 'practice') return this.state();
    this.sRef = clamp(ev.peakSpeed, CAL.sRefMin, CAL.sRefMax);
    this.phase = 'ready'; this.hint = 'ready'; this.progress = 1;
    return this.state();
  }
  /** Skip the practice swing (keeps the default reference). */
  skipPractice(defaultRef) { if (this.phase === 'practice') { this.sRef = defaultRef; this.phase = 'ready'; this.hint = 'ready'; this.progress = 1; } return this.state(); }
  /** Pick the hand directly (used by the "swap hand" button and the pointer fallback). */
  forceHand(hand) { this.hand = hand === 'left' ? 'left' : 'right'; if (this.phase === 'frame' || this.phase === 'hand') { this.phase = 'practice'; this.hint = 'practice_swing'; } }
}

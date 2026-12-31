/**
 * gesture.js — orientation-invariant Rock / Paper / Scissors classification
 * from MediaPipe hand landmarks, plus a temporal stabilizer.
 */

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 5], [5, 9], [9, 13], [13, 17], [0, 17]
];

const FINGERS = {
  index: [5, 6, 7, 8],
  middle: [9, 10, 11, 12],
  ring: [13, 14, 15, 16],
  pinky: [17, 18, 19, 20]
};

const EXTENSION_THRESHOLD = 1.1;

export function distance3(a, b) {
  if (!a || !b) return Infinity;
  const dx = (a.x || 0) - (b.x || 0);
  const dy = (a.y || 0) - (b.y || 0);
  const dz = (a.z || 0) - (b.z || 0);
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

function fingerState(landmarks, indices) {
  const [mcp, pip, , tip] = indices;
  const wrist = landmarks[0];
  const dPip = distance3(landmarks[pip], wrist);
  const dTip = distance3(landmarks[tip], wrist);
  const ratio = dPip > 1e-8 ? dTip / dPip : 0;
  const tipFromMcp = distance3(landmarks[tip], landmarks[mcp]);
  const pipFromMcp = distance3(landmarks[pip], landmarks[mcp]);
  const straight = pipFromMcp > 1e-8 ? tipFromMcp / pipFromMcp : 0;
  const extended = ratio >= EXTENSION_THRESHOLD && straight >= 1.1;
  return { extended, ratio, straight };
}

/**
 * Analyse 21 3D landmarks (prefer MediaPipe worldLandmarks for scale/orientation
 * invariance). Returns { gesture, extended, ratios, confidence }.
 */
export function analyzeGesture(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return {
      gesture: 'none',
      extended: { index: false, middle: false, ring: false, pinky: false },
      ratios: {},
      confidence: 0
    };
  }
  const states = {};
  const extended = {};
  const ratios = {};
  for (const [name, indices] of Object.entries(FINGERS)) {
    const state = fingerState(landmarks, indices);
    states[name] = state;
    extended[name] = state.extended;
    ratios[name] = Number(state.ratio.toFixed(3));
  }
  const count = Object.values(extended).filter(Boolean).length;
  let gesture = 'unknown';
  if (count === 0) gesture = 'rock';
  else if (count >= 3) gesture = 'paper';
  else if (count === 2 && extended.index && extended.middle && !extended.ring && !extended.pinky) {
    gesture = 'scissors';
  }

  let confidence = 0;
  if (gesture !== 'unknown') {
    const margin = (state, shouldExtend) => {
      const diff = shouldExtend ? state.ratio - EXTENSION_THRESHOLD : EXTENSION_THRESHOLD - state.ratio;
      return Math.max(0, Math.min(1, 0.5 + diff * 1.8));
    };
    const values = [
      margin(states.index, gesture !== 'rock'),
      margin(states.middle, gesture !== 'rock'),
      margin(states.ring, gesture === 'paper'),
      margin(states.pinky, gesture === 'paper')
    ];
    confidence = Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 100) / 100;
  }
  return { gesture, extended, ratios, confidence };
}

export function classifyGesture(landmarks) {
  return analyzeGesture(landmarks).gesture;
}

/** Pick the largest hand by palm span (world landmarks). */
export function primaryHandIndex(worldLandmarks) {
  if (!Array.isArray(worldLandmarks) || !worldLandmarks.length) return -1;
  let best = -1;
  let bestSpan = -1;
  for (let i = 0; i < worldLandmarks.length; i += 1) {
    const hand = worldLandmarks[i];
    if (!hand || hand.length < 21) continue;
    const span = distance3(hand[0], hand[9]);
    if (span > bestSpan) {
      bestSpan = span;
      best = i;
    }
  }
  return best;
}

/**
 * Temporal filter: a gesture must appear consistently for minSamples inside
 * windowMs before becoming stable. Unstable frames keep the previous stable
 * move (hysteresis) until the hand has been lost for lostMs.
 */
export class GestureStabilizer {
  constructor(options = {}) {
    this.windowMs = options.windowMs ?? 240;
    this.minSamples = options.minSamples ?? 4;
    this.minAgreement = options.minAgreement ?? 0.6;
    this.lostMs = options.lostMs ?? 240;
    this.reset();
  }

  reset() {
    this.samples = [];
    this.stable = null;
    this.lastValidAt = 0;
  }

  push(rawGesture, now = Date.now()) {
    const valid = ['rock', 'paper', 'scissors'].includes(rawGesture);
    if (!valid) {
      this.samples = this.samples.filter((sample) => now - sample.t <= this.windowMs);
      const previous = this.stable;
      if (this.stable && now - this.lastValidAt > this.lostMs) this.stable = null;
      return {
        stable: this.stable,
        pending: null,
        changed: previous !== this.stable,
        lost: previous !== null && this.stable === null
      };
    }
    this.lastValidAt = now;
    this.samples.push({ gesture: rawGesture, t: now });
    this.samples = this.samples.filter((sample) => now - sample.t <= this.windowMs);
    const counts = {};
    for (const sample of this.samples) counts[sample.gesture] = (counts[sample.gesture] || 0) + 1;
    let top = null;
    let topCount = 0;
    for (const [gesture, count] of Object.entries(counts)) {
      if (count > topCount) {
        top = gesture;
        topCount = count;
      }
    }
    const previous = this.stable;
    if (this.samples.length >= this.minSamples && topCount >= this.minSamples && topCount / this.samples.length >= this.minAgreement) {
      this.stable = top;
      return { stable: this.stable, pending: top, changed: previous !== this.stable, lost: false };
    }
    return { stable: this.stable, pending: top, changed: false, lost: false };
  }

  current() {
    return this.stable;
  }
}

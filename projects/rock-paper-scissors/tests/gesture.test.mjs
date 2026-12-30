import test from "node:test";
import assert from "node:assert/strict";
import {
  GestureStabilizer,
  analyzeGesture,
  classifyGesture,
  distance3,
  primaryHandIndex
} from "../js/gesture.js";

function makeHand({ index = false, middle = false, ring = false, pinky = false, rotate = null } = {}) {
  const pts = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));
  pts[0] = { x: 0, y: 0, z: 0 };
  const mcp = {
    index: { x: -0.03, y: 0.08, z: 0 },
    middle: { x: 0, y: 0.09, z: 0 },
    ring: { x: 0.03, y: 0.085, z: 0 },
    pinky: { x: 0.055, y: 0.075, z: 0 }
  };
  const ids = { index: [5, 6, 7, 8], middle: [9, 10, 11, 12], ring: [13, 14, 15, 16], pinky: [17, 18, 19, 20] };
  const flags = { index, middle, ring, pinky };
  for (const [name, [m, pip, dip, tip]] of Object.entries(ids)) {
    const base = mcp[name];
    pts[m] = { ...base };
    pts[pip] = { x: base.x, y: base.y + 0.04, z: 0 };
    if (flags[name]) {
      pts[dip] = { x: base.x, y: base.y + 0.062, z: 0 };
      pts[tip] = { x: base.x, y: base.y + 0.085, z: 0 };
    } else {
      pts[dip] = { x: base.x * 0.85, y: base.y * 0.88, z: 0.008 };
      pts[tip] = { x: base.x * 0.7, y: base.y * 0.72, z: 0.012 };
    }
  }
  // Thumb landmarks (unused by classification, included for completeness).
  pts[1] = { x: -0.04, y: 0.025, z: 0 };
  pts[2] = { x: -0.055, y: 0.045, z: 0 };
  pts[3] = { x: -0.065, y: 0.06, z: 0 };
  pts[4] = { x: -0.075, y: 0.075, z: 0 };
  if (!rotate) return pts;
  const [rx, ry, rz] = rotate;
  const cx = Math.cos(rx), sx = Math.sin(rx);
  const cy = Math.cos(ry), sy = Math.sin(ry);
  const cz = Math.cos(rz), sz = Math.sin(rz);
  return pts.map((p) => {
    let { x, y, z } = p;
    let y1 = y * cx - z * sx;
    let z1 = y * sx + z * cx;
    y = y1; z = z1;
    let x1 = x * cy + z * sy;
    z1 = -x * sy + z * cy;
    x = x1; z = z1;
    x1 = x * cz - y * sz;
    y1 = x * sz + y * cz;
    return { x: x1, y: y1, z };
  });
}

test("classifies rock, paper and scissors from 3D landmarks", () => {
  assert.equal(classifyGesture(makeHand()), "rock");
  assert.equal(classifyGesture(makeHand({ index: true, middle: true, ring: true, pinky: true })), "paper");
  assert.equal(classifyGesture(makeHand({ index: true, middle: true })), "scissors");
  assert.equal(classifyGesture(makeHand({ index: true })), "unknown");
  assert.equal(classifyGesture(makeHand({ ring: true, pinky: true })), "unknown");
  assert.equal(classifyGesture(null), "none");
  assert.equal(classifyGesture([]), "none");
});

test("classification is invariant to hand rotation and scale", () => {
  const angles = [
    [0.4, 0.7, -0.2],
    [1.2, -0.5, 0.9],
    [-0.8, 1.1, 0.3]
  ];
  for (const rotate of angles) {
    assert.equal(classifyGesture(makeHand({ rotate })), "rock");
    assert.equal(classifyGesture(makeHand({ index: true, middle: true, ring: true, pinky: true, rotate })), "paper");
    assert.equal(classifyGesture(makeHand({ index: true, middle: true, rotate })), "scissors");
  }
  const scaled = makeHand({ index: true, middle: true, ring: true, pinky: true }).map((p) => ({
    x: p.x * 0.37, y: p.y * 0.37, z: p.z * 0.37
  }));
  assert.equal(classifyGesture(scaled), "paper");
});

test("analysis exposes extended fingers, ratios and confidence", () => {
  const rock = analyzeGesture(makeHand());
  assert.equal(rock.gesture, "rock");
  assert.deepEqual(rock.extended, { index: false, middle: false, ring: false, pinky: false });
  assert.ok(rock.confidence > 0.5);
  const scissors = analyzeGesture(makeHand({ index: true, middle: true }));
  assert.equal(scissors.gesture, "scissors");
  assert.equal(scissors.extended.index, true);
  assert.equal(scissors.extended.middle, true);
  assert.equal(scissors.extended.ring, false);
  assert.ok(scissors.ratios.index > 1.1);
  const unknown = analyzeGesture(makeHand({ index: true }));
  assert.equal(unknown.gesture, "unknown");
  assert.equal(unknown.confidence, 0);
});

test("primaryHandIndex picks the largest palm span", () => {
  const small = makeHand();
  const big = makeHand().map((p) => ({ x: p.x * 1.6, y: p.y * 1.6, z: p.z * 1.6 }));
  assert.equal(primaryHandIndex([small, big]), 1);
  assert.equal(primaryHandIndex([big, small]), 0);
  assert.equal(primaryHandIndex([]), -1);
  assert.ok(distance3({ x: 1, y: 2, z: 3 }, { x: 1, y: 2, z: 3 }) === 0);
});

test("GestureStabilizer debounces noise, switches and handles hand loss", () => {
  const filter = new GestureStabilizer({ windowMs: 240, minSamples: 4, minAgreement: 0.6, lostMs: 240 });
  assert.equal(filter.current(), null);
  let res = null;
  for (let i = 0; i < 4; i++) res = filter.push("rock", i * 50);
  assert.equal(res.stable, "rock");
  assert.equal(filter.current(), "rock");

  // One noisy paper frame must not flip the stable gesture.
  res = filter.push("paper", 220);
  assert.equal(res.stable, "rock");
  assert.equal(res.changed, false);

  // A sustained paper run wins after the window slides over.
  let changed = false;
  for (let i = 0; i < 6; i++) {
    res = filter.push("paper", 260 + i * 50);
    if (res.changed) changed = true;
  }
  assert.equal(res.stable, "paper");
  assert.equal(changed, true);

  // Short missing-hand flicker keeps the previous stable gesture.
  res = filter.push("none", 600);
  assert.equal(res.stable, "paper");
  assert.equal(res.lost, false);
  // Extended hand loss clears it.
  res = filter.push("none", 900);
  assert.equal(res.stable, null);
  assert.equal(res.lost, true);

  filter.reset();
  assert.equal(filter.current(), null);
});

test("GestureStabilizer ignores conflicting frames below agreement", () => {
  const filter = new GestureStabilizer({ windowMs: 200, minSamples: 4, minAgreement: 0.7, lostMs: 200 });
  const seq = ["rock", "rock", "paper", "paper", "paper", "paper", "rock"];
  let res = null;
  seq.forEach((g, i) => { res = filter.push(g, i * 40); });
  // 7 samples in 200ms would be too many; feed consistent window below.
  const filter2 = new GestureStabilizer({ windowMs: 160, minSamples: 4, minAgreement: 0.7, lostMs: 200 });
  let res2 = null;
  ["rock", "rock", "paper", "paper", "paper"].forEach((g, i) => { res2 = filter2.push(g, i * 35); });
  assert.equal(res2.stable, null);
  assert.equal(res2.pending, "paper");
});

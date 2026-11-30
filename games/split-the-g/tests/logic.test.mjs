import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  PINT,
  pintRadiusAt,
  fillToStoutY,
  rimContactAngle,
  createPintState,
  stepPintPhysics,
  evaluateSplit
} from "../src/physics.js";

describe("Split the G — 3D Pint Physics & Scoring", () => {
  it("pintRadiusAt models a classic tulip silhouette (narrow base, upper swell)", () => {
    const rBase = pintRadiusAt(0);
    const rMid = pintRadiusAt(PINT.height * 0.5);
    const rSwell = pintRadiusAt(PINT.height * 0.78);
    const rRim = pintRadiusAt(PINT.height);
    assert.ok(rBase < rMid);
    assert.ok(rSwell > rMid);
    assert.ok(rSwell > rRim);
  });

  it("fresh pint starts above the G and requires tilting to drink", () => {
    const pint = createPintState();
    const initialStoutY = fillToStoutY(pint.fill, pint.foamThickness);
    assert.ok(initialStoutY > PINT.targetGY + 0.25);

    // Upright: no liquid flows
    const upright = stepPintPhysics(pint, 0.1, 0, true);
    assert.equal(upright.isFlowing, false);
    assert.equal(pint.hasDrunk, false);
  });

  it("tilting drains the pint past the G and straightening settles it", () => {
    const pint = createPintState();
    // Tilt for ~2.5 seconds
    for (let i = 0; i < 150; i++) {
      stepPintPhysics(pint, 1 / 60, 0.95, true);
    }
    assert.equal(pint.hasDrunk, true);
    assert.ok(pint.fill < 0.75);
    assert.ok(rimContactAngle(pint.fill, pint.foamThickness) > rimContactAngle(PINT.initialVolume, PINT.defaultFoam));

    // Straighten for 2 seconds -> settles
    for (let i = 0; i < 120; i++) {
      stepPintPhysics(pint, 1 / 60, 0, false);
    }
    assert.ok(Math.abs(pint.tiltAngle) < 0.02);
    assert.ok(pint.settledTimer > 0.3);
  });

  it("evaluateSplit scores exact mm accuracy and tiers properly", () => {
    const perfect = evaluateSplit(PINT.targetGY);
    assert.equal(perfect.tier, "legendary");
    assert.equal(perfect.score, 100);
    assert.equal(perfect.isSplit, true);

    const proper = evaluateSplit(PINT.targetGY + 0.022); // +2.2 mm
    assert.equal(proper.tier, "proper");
    assert.equal(proper.isSplit, true);

    const high = evaluateSplit(PINT.targetGY + 0.18); // +18 mm
    assert.equal(high.tier, "miss");
    assert.equal(high.isSplit, false);
    assert.ok(high.diffMm > 0);

    const low = evaluateSplit(PINT.targetGY - 0.15); // -15 mm
    assert.equal(low.tier, "miss");
    assert.ok(low.diffMm < 0);
  });
});

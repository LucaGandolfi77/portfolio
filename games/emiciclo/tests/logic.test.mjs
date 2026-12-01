import { describe, it } from "node:test";
import assert from "node:assert/strict";

import {
  TOTAL_SEATS,
  createInitialGameState,
  totalSeats,
  createPartySplit,
  mergeGroups,
  runElectionDHondt
} from "../src/engine/model.js";
import { getCoalitionSummary, groupAffinity, setGroupRole, makeCoalitionDeal } from "../src/engine/coalition.js";
import { simulateChamberVote, applyVoteOutcome } from "../src/engine/vote-sim.js";
import { computeHemicycleCoords } from "../src/ui/hemicycle.js";

describe("EMICICLO — 400-Seat Parliament Model", () => {
  it("initializes XIX Legislature snapshot with exactly 400 seats", () => {
    const state = createInitialGameState({ mode: "legislatura" });
    assert.equal(totalSeats(state.groups), TOTAL_SEATS);
    const sum = getCoalitionSummary(state);
    assert.ok(sum.hasAbsoluteMajority);
    assert.ok(sum.govSeats >= 201);
  });

  it("createPartySplit preserves 400 seats invariant", () => {
    const state = createInitialGameState({ mode: "legislatura" });
    const newG = createPartySplit(state, {
      name: "Polo Civico",
      abbr: "PLC",
      seats: 20,
      sourceGroupIds: ["fdi", "pd"],
      role: "gov"
    });
    assert.equal(newG.seats, 20);
    assert.equal(totalSeats(state.groups), 400);
  });

  it("mergeGroups combines two groups preserving 400 seats", () => {
    const state = createInitialGameState();
    const merged = mergeGroups(state, "az", "iv", "Terzo Polo Unito");
    assert.ok(merged);
    assert.equal(merged.seats, 19);
    assert.equal(totalSeats(state.groups), 400);
  });

  it("runElectionDHondt allocates all 400 seats respecting threshold", () => {
    const state = createInitialGameState();
    const shares = {};
    state.groups.forEach((g, i) => { shares[g.id] = i < 4 ? 22 : 2; });
    runElectionDHondt(state, shares, 3);
    assert.equal(totalSeats(state.groups), 400);
    assert.equal(state.groups.length, 4);
  });
});

describe("EMICICLO — Coalitions & Vote Simulation", () => {
  it("computes realistic co-vote affinity and requires deal for low-affinity partners", () => {
    const state = createInitialGameState({ mode: "legislatura" });
    assert.ok(groupAffinity(state, "fdi", "lega") > 80);
    assert.ok(groupAffinity(state, "fdi", "avs") < 25);

    const res = setGroupRole(state, "avs", "gov", false);
    assert.equal(res.ok, false);
    assert.equal(res.needsDeal, true);

    makeCoalitionDeal(state, "avs", "ambiente");
    assert.equal(state.coalition.avs, "gov");
  });

  it("simulateChamberVote counts all 400 seats and triggers crisis on lost confidence vote", () => {
    const state = createInitialGameState({ mode: "sandbox" });
    // All groups in opposition -> confidence vote must fail and trigger govCrisis
    const act = state.acts[0];
    const result = simulateChamberVote(state, act, { confidenceVote: true, seed: 42 });
    assert.equal(result.fav + result.con + result.ast + result.abs, 400);
    assert.equal(result.passed, false);
    assert.equal(result.govCrisis, true);

    applyVoteOutcome(state, result);
    assert.equal(state.govFallen, true);
  });

  it("secret vote increases rebel count compared to confidence vote", () => {
    const state = createInitialGameState({ mode: "legislatura" });
    const act = state.acts[2];
    const conf = simulateChamberVote(state, act, { confidenceVote: true, seed: 100 });
    const sec = simulateChamberVote(state, act, { secretVote: true, seed: 100 });
    assert.ok(sec.rebels >= conf.rebels);
  });

  it("hemicycle computes exactly 400 polar coordinates", () => {
    const coords = computeHemicycleCoords(400);
    assert.equal(coords.length, 400);
  });
});

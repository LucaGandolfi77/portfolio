import test from "node:test";
import assert from "node:assert/strict";
import { AdaptiveAI, EMOJIS, MOVES, counterTo, isValidMove, winnerOf } from "../js/game.js";

test("rules cover every outcome", () => {
  assert.equal(winnerOf("rock", "scissors"), "player");
  assert.equal(winnerOf("paper", "rock"), "player");
  assert.equal(winnerOf("scissors", "paper"), "player");
  assert.equal(winnerOf("rock", "paper"), "ai");
  assert.equal(winnerOf("paper", "scissors"), "ai");
  assert.equal(winnerOf("scissors", "rock"), "ai");
  assert.equal(winnerOf("rock", "rock"), "draw");
  assert.equal(winnerOf(null, "rock"), null);
  assert.equal(winnerOf("unknown", "rock"), null);
  assert.equal(isValidMove("paper"), true);
  assert.equal(isValidMove("lizard"), false);
  assert.equal(counterTo("rock"), "paper");
  assert.equal(counterTo("paper"), "scissors");
  assert.equal(counterTo("scissors"), "rock");
  assert.equal(counterTo("nope"), null);
  assert.deepEqual(MOVES, ["rock", "paper", "scissors"]);
  assert.equal(EMOJIS.rock, "✊");
});

test("AdaptiveAI stays random without history and mixes counters with randomness", () => {
  const ai = new AdaptiveAI();
  assert.equal(ai.choose(() => 0), "rock");
  assert.equal(ai.choose(() => 0.5), "paper");
  assert.equal(ai.choose(() => 0.999), "scissors");

  for (let i = 0; i < 30; i++) {
    const move = ai.choose(() => 0.1);
    assert.ok(MOVES.includes(move));
  }
  for (let i = 0; i < 12; i++) ai.record("rock");
  // random()=0.1 < adaptiveRate => counter the dominant "rock" with paper.
  assert.equal(ai.choose(() => 0.1), "paper");
  // random()=0.9 >= adaptiveRate => uniform fallback.
  assert.equal(ai.choose(() => 0.9), "scissors");
  ai.record("lizard");
  assert.equal(ai.history.length, 12);
  ai.record("paper");
  assert.equal(ai.history.length, 12);
  ai.reset();
  assert.deepEqual(ai.history, []);
});

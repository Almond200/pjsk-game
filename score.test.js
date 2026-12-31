import test from "node:test";
import assert from "node:assert/strict";
import { milestones, scoreRank, scoreLimit } from "./src/game/score.js";
import { options } from "./src/game/options.js";

test("rank changes at each score marker and stays S beyond the bar", () => {
  let previous = "D";
  for (const [rank, points] of milestones) {
    assert.equal(scoreRank(points - 1), previous);
    assert.equal(scoreRank(points), rank);
    previous = rank;
  }
  assert.equal(scoreRank(scoreLimit + 1), "S");
});

test("saved feedback controls are independent of score and skill settings", () => {
  for (const key of ["scoreGain", "combo", "judgmentMotion", "flashes"]) {
    assert.equal(options()[key], true);
    assert.deepEqual(options({ [key]: false }), { ...options(), [key]: false });
  }
});

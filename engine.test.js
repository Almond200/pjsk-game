import test from "node:test";
import assert from "node:assert/strict";
import { Run, judge } from "./src/game/engine.js";
import { testChart } from "./src/game/practice.js";
const run = (...notes) => new Run({ notes, bpm: 120, level: 5, power: 1000 });
const tap = { t: 500, kind: "tap", x: 3 };
const flick = { ...tap, kind: "flick", dir: 1 };
const hold = { ...tap, kind: "hold", end: 1500 };
function touch(r, action, t, x = 3, id = 1, y = 100) {
  r.input(action, id, t, x, x * 50, y);
}
test("symmetric boundaries for tap timing, extended release", () => {
  for (const sign of [-1, 1])
    assert.deepEqual(
      [41.7, 41.8, 83.3, 83.4, 108.3, 108.4, 125, 126].map((t) =>
        judge("tap", sign * t),
      ),
      [0, 1, 1, 2, 2, 3, 3, 4],
    );
  assert.equal(judge("release", 60), 0);
});
test("grade multipliers, combo breaks, life and healing cap", () => {
  const r = run(
    ...[0, 1, 2, 3, 4, 5].map((i) => ({
      ...tap,
      t: i * 500,
      heal: i === 5 ? 1500 : 0,
    })),
  );
  [0, 560, 1100, 1615].forEach((t) => touch(r, "down", t));
  assert.equal(r.best, 2);
  assert.equal(r.combo, 0);
  assert.equal(r.life, 950);
  assert.equal(r.score, 666 + 466 + 333);
  r.advance(2200);
  assert.equal(r.life, 870);
  touch(r, "down", 2500);
  assert.equal(r.life, 2000);
});
test("flick requires motion, supports sparse final event and early contact", () => {
  for (const [action, x, y, g] of [
    ["up", 3, 100, 4],
    ["move", 3, 78, 0],
    ["move", 2, 100, 1],
    ["up", 4, 100, 0],
  ]) {
    const r = run(flick);
    touch(r, "down", 300);
    touch(r, action, 500, x, 1, y);
    r.advance(700);
    assert.equal(r.counts[g], 1);
  }
});
test("separate fingers hit a chord; slides do not trigger taps", () => {
  const r = run(tap, { ...tap, x: 9 });
  touch(r, "down", 500);
  touch(r, "move", 500, 9);
  assert.equal(r.combo, 1);
  touch(r, "down", 500, 9, 2);
  assert.equal(r.combo, 2);
});
test("missed hold checkpoints permit recovery and do not repaint a hold", () => {
  const r = run(hold);
  touch(r, "down", 500);
  touch(r, "cancel", 800);
  touch(r, "down", 1100);
  touch(r, "up", 1510);
  assert.deepEqual(r.counts, [4, 0, 0, 0, 1]);
  assert.equal(r.life, 960);
  assert.equal(r.notes.at(-1).kind, "release");
});
test("hold flick is scored on motion before lift", () => {
  const r = run({ ...hold, flick: true });
  touch(r, "down", 500);
  touch(r, "move", 1505, 3, 1, 60);
  assert.equal(r.combo, 5);
});
test("trace accepts stationary contact; critical flick has triple weight", () => {
  const r = run({ ...tap, kind: "trace" }, { ...flick, t: 1000, gold: true });
  touch(r, "down", 250);
  r.advance(500);
  assert.equal(r.score, Math.floor((4000 * 0.1) / 3.1));
  touch(r, "move", 1000, 4);
  assert.equal(r.score, 3999);
});
test("Test can be completed with all perfects, including double holds", () => {
  const r = new Run(testChart);
  for (const n of r.notes) {
    const id =
      n.x > 6 && n.t !== 14000 && !(n.kind === "tick" && n.t < 14000) ? 2 : 1;
    if (n.kind === "tick") touch(r, "move", n.t - 10, n.x, id);
    else if (n.kind === "release") touch(r, "up", n.t, n.x, id);
    else if (n.kind === "flick") {
      if (!n.tail) touch(r, "down", n.t - 30, n.x, id);
      touch(r, "move", n.t, n.x, id, 70);
      touch(r, "up", n.t + 20, n.x, id, 70);
    } else {
      touch(r, "down", n.t - 10, n.x, id);
      if (n.kind !== "head") touch(r, "up", n.t + 10, n.x, id);
    }
  }
  r.advance(testChart.duration);
  assert.equal(r.best, r.notes.length);
  assert.equal(r.life, 1200);
});
test("practice continues at zero life and all misses resolve once", () => {
  const r = new Run(testChart);
  r.advance(26000);
  r.advance(27000);
  assert.equal(r.life, 0);
  assert.equal(r.counts[4], r.notes.length);
});
test("slow jitter and cancelled touches cannot award a flick", () => {
  const r = run(flick);
  touch(r, "down", 400);
  touch(r, "move", 500, 3, 1, 96);
  touch(r, "cancel", 505);
  touch(r, "up", 520, 4);
  r.advance(650);
  assert.equal(r.counts[4], 1);
});
test("combo bonus starts after 100 hits and caps at 10 percent", () => {
  const notes = Array.from({ length: 1100 }, (_, i) => ({
    ...tap,
    t: i * 500,
  }));
  const r = new Run({ notes, bpm: 120, level: 5, power: 27500 });
  for (let i = 0; i < notes.length; i++) {
    const before = r.score;
    touch(r, "down", notes[i].t);
    assert.equal(r.score - before, 100 + Math.min(10, Math.floor(i / 100)));
  }
});

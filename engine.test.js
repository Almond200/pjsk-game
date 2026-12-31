import test from "node:test";
import assert from "node:assert/strict";
import { Run, judge } from "./src/game/engine.js";
import { timingLabel } from "./src/game/judgment.js";
import { testChart } from "./fixtures/engine-chart.js";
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
test("Fixture chart can be completed with all perfects, including double holds", () => {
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
const trace = { kind: "trace", width: 2, t: 500, x: 6 };
test("trace grace accepts slight early lift and slightly late arrival exactly once", () => {
  for (const t of [430, 470, 500, 530, 570]) {
    const r = run(trace);
    if (t > 500) r.advance(t - 1);
    touch(r, "down", t, 6);
    touch(r, "up", t + 1, 6);
    r.advance(900);
    assert.deepEqual(r.counts, [1, 0, 0, 0, 0]);
  }
});
test("trace bounds exclude expired contact and disconnected touches", () => {
  for (const [start, end] of [
    [380, 429],
    [571, 600],
  ]) {
    const r = run(trace);
    touch(r, "down", start, 6);
    touch(r, "up", end, 6);
    r.advance(700);
    assert.equal(r.life, 960);
  }
  const r = run(trace);
  touch(r, "down", 480, 2);
  touch(r, "down", 515, 10, 2);
  r.advance(600);
  assert.equal(r.counts[4], 1);
});
test("trace catches an in-between swipe even after a frame at the target time", () => {
  const r = run(trace);
  touch(r, "down", 480, 2);
  r.advance(501);
  assert.equal(r.counts[4], 0);
  touch(r, "move", 520, 10);
  assert.equal(r.combo, 1);
});
test("a cancelled path or a long jump cannot sweep across a trace", () => {
  for (const cancel of [true, false]) {
    const r = run(trace);
    touch(r, "down", cancel ? 480 : 300, 2);
    if (cancel) touch(r, "cancel", 485, 2);
    touch(r, "move", 515, 10);
    r.advance(700);
    assert.equal(r.counts[4], 1);
  }
});
test("moving into a hold checkpoint just after the beat preserves the combo", () => {
  const r = run(hold);
  touch(r, "down", 500);
  touch(r, "move", 600, 10);
  r.advance(755);
  touch(r, "move", 780, 3);
  assert.equal(r.combo, 2);
});
test("a flick just before the end of a ribbon counts once", () => {
  const r = run({ ...hold, flick: true });
  touch(r, "down", 500);
  touch(r, "move", 1460, 3, 1, 60);
  touch(r, "up", 1470, 3, 1, 60);
  r.advance(1800);
  assert.deepEqual(r.counts, [5, 0, 0, 0, 0]);
});
test("a stationary lift cannot reuse a previous motion", () => {
  const r = run(flick);
  touch(r, "down", 320);
  touch(r, "move", 355, 3, 1, 60);
  touch(r, "up", 410, 3, 1, 60);
  r.advance(650);
  assert.equal(r.counts[4], 1);
});

test("Great, Good and Bad get signed timing feedback, Perfect and Miss do not", () => {
  for (const sign of [-1, 1]) {
    for (const [i, ms] of [20, 60, 95, 115, 150].entries()) {
      const r = run(tap);
      const t = 500 + ms * sign;
      touch(r, "down", t);
      r.advance(700);
      assert.equal(r.counts[i], 1);
      const timed = i > 0 && i < 4;
      const label = sign < 0 ? "EARLY -" : "LATE +";
      assert.equal(timingLabel(r.timing, 700), timed ? label + ms + " ms" : "");
      assert.equal(r.early, Number(timed && sign < 0));
      assert.equal(r.late, Number(timed && sign > 0));
    }
  }
});

test("a simultaneous hold checkpoint cannot erase an early tap", () => {
  const r = run({ ...tap, t: 560 }, { kind: "tick", t: 500, x: 3 });
  touch(r, "down", 500);
  assert.deepEqual(r.counts, [1, 1, 0, 0, 0]);
  assert.equal(timingLabel(r.timing, 800), "EARLY -60 ms");
  assert.equal(timingLabel(r.timing, 980), "");
});

test("flick penalties are separate and a Perfect lock suppresses corrected penalties", () => {
  for (const lock of [false, true]) {
    const r = new Run(
      { notes: [flick, { ...tap, t: 30000 }], level: 5, bpm: 120 },
      lock ? Array(5).fill("lock") : null,
    );
    touch(r, "down", 300);
    touch(r, "move", 500, 2);
    assert.equal(r.early + r.late, 0);
    assert.equal(r.wrongFlicks, lock ? 0 : 1);
    assert.equal(timingLabel(r.timing, 500), lock ? "" : "WRONG DIRECTION");
  }
});

test("lifting a flick cannot take a neighboring simultaneous release", () => {
  for (const action of ["move", "up"]) {
    const r = run(
      { ...flick, width: 2 },
      { ...tap, x: 5, width: 2, kind: "release" },
    );
    touch(r, "down", 300, 5, 2);
    touch(r, "down", 450, 3, 1);
    touch(r, action, 500, 4, 1, 65);
    if (action === "move") touch(r, "up", 510, 4, 1, 65);
    assert.equal(r.combo, 1);
    touch(r, "up", 520, 5, 2);
    assert.equal(r.combo, 2);
  }
});

test("repeated samples of one swipe do not consume a simultaneous second flick", () => {
  const r = run({ ...flick, width: 2 }, { ...flick, width: 2, x: 5 });
  touch(r, "down", 450, 3);
  touch(r, "move", 500, 4, 1, 80);
  touch(r, "move", 510, 5, 1, 60);
  assert.equal(r.combo, 1);
  touch(r, "down", 515, 5, 2);
  touch(r, "move", 525, 5, 2, 60);
  assert.equal(r.combo, 2);
});

test("sparse trace swipes are clipped at both timing boundaries", () => {
  for (const [start, end, expected] of [
    [530, 590, 1],
    [556, 616, 0],
    [380, 440, 0],
    [390, 450, 1],
  ]) {
    const r = run(trace);
    touch(r, "down", start, 2);
    touch(r, "move", end, 10);
    r.advance(700);
    assert.equal(r.counts[0], expected, String(start));
  }
});
test("a fast crossing just before the hold checkpoint deadline counts once", () => {
  const r = run({ ...hold, x: 6, width: 2 });
  touch(r, "down", 500, 6);
  touch(r, "move", 700, 2);
  touch(r, "move", 750, 2);
  touch(r, "move", 810, 10);
  assert.equal(r.combo, 2);
  assert.equal(r.counts[4], 0);
});

test("a tap cannot take the adjacent flick in the same chord", () => {
  const r = run({ ...tap, width: 2 }, { ...flick, x: 5, width: 2 });
  touch(r, "down", 490);
  touch(r, "up", 500, 3, 1, 70);
  assert.equal(r.combo, 1);
  touch(r, "down", 505, 5, 2);
  touch(r, "up", 520, 5, 2, 70);
  assert.equal(r.combo, 2);
});

test("one lift cannot score both a flick and a later release", () => {
  const r = run(flick, { ...tap, kind: "release", t: 600 });
  touch(r, "down", 440);
  touch(r, "up", 500, 3, 1, 70);
  assert.deepEqual(r.counts, [1, 0, 0, 0, 0]);
  touch(r, "down", 540);
  touch(r, "up", 600);
  assert.equal(r.counts[0], 2);
});

test("a moving release has priority over a flick in the adjacent margin", () => {
  const r = run(
    { ...tap, kind: "release", width: 2 },
    { ...flick, x: 5, width: 2 },
  );
  touch(r, "down", 300);
  touch(r, "up", 500, 3, 1, 75);
  assert.equal(r.notes[0].done, true);
  assert.equal(r.combo, 1);
});

test("countdown fingers resume contact without pre-scoring or banking a swipe", () => {
  const r = run({ ...tap, kind: "tick" }, tap, { ...flick, t: 520 });
  r.regrip(1, 480, 3, 150, 100);
  r.regrip(1, 480, 3, 150, 50);
  assert.equal(r.combo, 0);
  r.advance(500);
  assert.equal(r.combo, 1);
  touch(r, "up", 520, 3, 1, 49);
  assert.equal(r.combo, 1);
});

import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { recording, startMusic } from "./src/game/music.js";
import { parseSus } from "./src/sus.js";
import leadIns from "./src/music.json" with { type: "json" };
import index from "./src/chart-index.json" with { type: "json" };

test("each music entry has a file and a JP chart", () => {
  for (const [id, ms] of Object.entries(leadIns)) {
    assert.ok(index.jp[id]?.some(Boolean) && Number.isFinite(ms));
    assert.ok(fs.statSync("audio/" + id + ".mp3").size > 10000);
  }
});
test("preserve original audio time when trimming different chart intros", () => {
  const chart = parseSus("#00002:4\n#BPM01:120\n#00008:01\n#00312:12", 5);
  const track = recording(1, chart);
  assert.equal(track.offset + chart.notes[0].t, 15000);
  assert.equal(recording(-1, chart), null);
  assert.equal(recording(1, {}), null);
  assert.equal(recording(388, chart).path, "audio/388.mp3");
});
test("schedule audio from the paused position or wait for the count-in", () => {
  const calls = [];
  const ctx = {
    currentTime: 3,
    createBufferSource: () => ({
      connect(g) {
        return g;
      },
      start(...args) {
        calls.push(args);
      },
    }),
    createGain: () => ({ gain: {}, connect() {} }),
  };
  for (const elapsed of [0, 7000, 40000])
    startMusic(ctx, { offset: -1200, buffer: { duration: 30 } }, elapsed, {
      master: 50,
      music: 80,
    });
  assert.deepEqual(calls, [
    [4.2, 0],
    [3, 5.8],
  ]);
});

test("output clock follows speakers and freezes at the resume point during latency", async () => {
  const { musicClock } = await import("./src/game/music.js");
  const ctx = {
    currentTime: 10,
    getOutputTimestamp: () => ({ contextTime: 9.94, performanceTime: 20000 }),
  };
  const clock = musicClock(ctx, 6, 4000);
  assert.equal(clock(20000), 4000);
  assert.ok(Math.abs(clock(20100) - 4040) < 0.01);
  ctx.currentTime = 70;
  ctx.getOutputTimestamp = () => ({
    contextTime: 69.94,
    performanceTime: 80000,
  });
  assert.ok(Math.abs(clock(80000) - 63940) < 0.01);
});

test("recording correction is separate from chart shift and resume time", () => {
  assert.equal(recording(100, { shift: 2500 }).offset, 6524);
  assert.equal(recording(100, { shift: -500 }).offset, 9524);
});

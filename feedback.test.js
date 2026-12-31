import test from "node:test";
import assert from "node:assert/strict";
import { Run } from "./src/game/engine.js";
import {
  options,
  prepareChart,
  travelTime,
  laneIndex,
  touchLane,
  judgmentWidth,
  playBounds,
  reference,
} from "./src/game/options.js";
import { laneDepth } from "./src/game/stage.js";
import { waveform } from "./src/game/sound.js";
const note = { kind: "tap", x: 3, t: 500, width: 2 };
function setup(notes = [note]) {
  const r = new Run({ level: 10, bpm: 120, notes });
  const heard = [];
  r.onHit = (kind) => heard.push(kind);
  return { r, heard };
}
test("all 12 lanes light for empty taps without a judgment", () => {
  const { r, heard } = setup();
  for (let i = 0; i < 12; i++) {
    r.input("down", 1, 10 + i, i + 0.5, 10, 10);
    r.input("up", 1, 40 + i, i + 0.5, 10, 10);
    assert.equal(r.pulses[i], 10 + i);
  }
  assert.deepEqual(heard, Array(12).fill("empty"));
  assert.equal(r.score, 0);
  assert.equal(r.life, 1000);
  assert.equal(r.combo, 0);
  assert.equal(laneIndex(-0.5), 0);
  assert.equal(laneIndex(12.5), 11);
});
test("simultaneous fingers illuminate independent lanes and do not retrigger on drag", () => {
  const { r, heard } = setup();
  r.input("down", 1, 50, 2.5, 10, 10);
  r.input("down", 2, 50, 7.5, 100, 10);
  r.input("move", 2, 75, 8.25, 120, 10);
  assert.deepEqual([r.pulses[2], r.pulses[7], r.pulses[8]], [50, 50, 75]);
  assert.deepEqual(heard, ["empty", "empty"]);
});
test("Perfect and Great keep the combo, empty taps leave it intact and Good breaks it", () => {
  const { r, heard } = setup([
    note,
    { ...note, t: 1000 },
    { ...note, t: 1500 },
  ]);
  r.input("down", 1, 500, 3, 20, 20);
  r.input("down", 2, 1060, 3, 20, 20);
  r.input("down", 3, 1110, 10, 300, 30);
  assert.equal(r.combo, 2);
  assert.equal(r.best, 2);
  r.input("down", 4, 1600, 3, 20, 20);
  assert.equal(r.combo, 0);
  assert.deepEqual(heard, ["tap", "tap", "empty", "tap"]);
});
test("one cue per hold checkpoint, successful release, trace and swipe", () => {
  const { r, heard } = setup([
    { ...note, kind: "hold", end: 1000 },
    { ...note, t: 1500, kind: "trace" },
    { ...note, t: 2000, kind: "flick" },
  ]);
  r.input("down", 1, 500, 3, 20, 100);
  r.advance(810);
  r.advance(845);
  r.input("up", 1, 1000, 3, 20, 100);
  r.input("down", 2, 1200, 3, 20, 100);
  r.advance(1500);
  r.input("move", 2, 2000, 3, 20, 70);
  assert.deepEqual(heard, [
    "head",
    "tick",
    "release",
    "empty",
    "trace",
    "flick",
  ]);
  assert.equal(r.combo, 5);
});
test("mirror maps slide endpoints and flicks without modifying source data", () => {
  const chart = {
    notes: [{ ...note, kind: "hold", to: 10, end: 1500, dir: -1, flick: true }],
  };
  const reversed = prepareChart(chart, { mirror: true });
  assert.deepEqual(reversed.notes[0], {
    ...chart.notes[0],
    x: 9,
    to: 2,
    dir: 1,
  });
  assert.deepEqual(prepareChart(reversed, { mirror: true }), chart);
});
test("speed affects travel time only, invalid saved options use defaults", () => {
  const ms = (speed) => travelTime(options({ speed }));
  assert.equal(ms(1), 4000);
  assert.equal(ms(11), 500);
  assert.ok(Math.abs(ms(11.65) - 413.33) < 0.01);
  for (let step = 101; step <= 1200; step++)
    assert.ok(ms(step / 100) < ms((step - 1) / 100));
  assert.ok(ms(12) < ms(8) && ms(8) < ms(1));
  assert.deepEqual(
    options({ master: -9, skin: "other", speed: "10", ap: 1 }),
    options(),
  );
});
test("all sounds have bounded samples and decay to silence", () => {
  for (const kind of [
    "countdown",
    "skill",
    "critical",
    "empty",
    "beat",
    "accent",
    "click",
    "menu",
    "tap",
    "head",
    "tick",
    "release",
    "trace",
    "flick",
  ]) {
    const a = waveform(kind, 48000);
    assert.ok(a.every((v) => Math.abs(v) < 1));
    assert.ok(a.some((v) => Math.abs(v) > 0.06));
    assert.ok(Math.abs(a.at(-1)) < 0.001);
  }
});

test("screen size keeps all twelve lane centers aligned inside the border", () => {
  assert.equal(options().screenSize, 100);
  assert.equal(options({ screenSize: 0 }).screenSize, 100);
  for (const [w, h] of [
    [1322, 952],
    [960, 540],
    [2400, 1080],
    [390, 844],
  ]) {
    for (const scale of [0.5, 0.75, 1]) {
      const rect = {
        width: w * scale,
        height: h * scale,
        left: (w * (1 - scale)) / 2,
      };
      const span = judgmentWidth(w, h);
      assert.equal(span, w * 0.86);
      for (let lane = 0; lane < 12; lane++) {
        const x = w / 2 + (span * scale * (lane - 5.5)) / 12;
        assert.equal(laneIndex(touchLane(x, rect)), lane);
      }
    }
  }
});

test("dense runs remain separated at the horizon at speed 11.65", () => {
  assert.equal(laneDepth(0), 0);
  assert.equal(laneDepth(1), 1);
  const gap = 38 / travelTime({ speed: 11.65 });
  assert.ok(laneDepth(gap) > 0.045);
  assert.ok(laneDepth(1.2) > laneDepth(1.18));
});

test("screen size and fixed aspect never change approach time", () => {
  for (const speed of [1, 8, 10.37, 12]) {
    const full = travelTime(options({ speed }));
    for (const screenSize of [50, 75, 100]) {
      for (const fixedAspect of [true, false]) {
        const prefs = options({
          speed,
          screenSize,
          fixedAspect,
          keepMotion: true,
        });
        assert.equal(prefs.fixedAspect, fixedAspect);
        assert.equal(travelTime(prefs), full);
        assert.ok(!("keepMotion" in prefs));
      }
    }
  }
});

test("hold bends stay anchored between frames even for rapid reversals", async () => {
  const { ribbonTimes } = await import("./src/game/stage.js");
  const path = [{ t: 0, curve: 1 }, { t: 103 }, { t: 115 }, { t: 315 }];
  const first = ribbonTimes({ path }, 25, 235);
  const next = ribbonTimes({ path }, 41, 251);
  assert.ok(first.includes(103) && first.includes(115));
  const shared = (t) => t > 41 && t < 235;
  assert.deepEqual(first.filter(shared), next.filter(shared));
});

test("fixed frame preserves reference landmarks and touch centers at every scale", () => {
  assert.equal(reference.hitLine, 0.8);
  for (const scale of [1, 0.75, 0.5]) {
    const rect = { width: 1322 * scale, height: 952 * scale, left: 123 };
    const width = judgmentWidth(rect.width, rect.height, true);
    assert.equal(width, 1030 * scale);
    for (let lane = 0; lane < 12; lane++) {
      const x = rect.left + scale * (146 + ((lane + 0.5) * 1030) / 12);
      assert.ok(Math.abs(touchLane(x, rect, true) - lane - 0.5) < 1e-10);
    }
  }
});

test("ribbon rounding keeps both sides aligned through tight turns and changing width", async () => {
  const { ribbonEdge } = await import("./src/game/stage.js");
  const left = [
    [10, 100],
    [65, 50],
    [5, 49],
    [15, 0],
  ];
  const right = [
    [90, 100],
    [68, 50],
    [25, 49],
    [85, 0],
  ];
  function trace(edge, other) {
    const points = [];
    ribbonEdge(
      {
        lineTo: (x, y) => points.push([x, y]),
        quadraticCurveTo: (cx, cy, x, y) => points.push([cx, cy], [x, y]),
      },
      edge,
      other,
      15,
    );
    assert.deepEqual(points[0], edge[0]);
    assert.deepEqual(points.at(-1), edge.at(-1));
    return points;
  }
  const a = trace(left, right),
    b = trace(right, left);
  assert.equal(a.length, 8);
  a.forEach(([x, y], i) => {
    assert.equal(y, b[i][1]);
    assert.ok(x < b[i][0]);
    if (i) assert.ok(y <= a[i - 1][1]);
  });
});

test("full viewport rendering keeps scaled touch lanes centered", () => {
  for (const [width, height] of [
    [1280, 720],
    [390, 844],
    [1322, 952],
  ]) {
    for (const fixedAspect of [true, false]) {
      for (const screenSize of [50, 85, 100]) {
        const rect = playBounds(
          { left: 14, width, height },
          { fixedAspect, screenSize },
        );
        const scale = screenSize / 100;
        const span = judgmentWidth(rect.width, rect.height, fixedAspect);
        assert.ok(
          Math.abs(rect.left + rect.width / 2 - (14 + width / 2)) < 1e-8,
        );
        if (fixedAspect)
          assert.ok(Math.abs(rect.width / rect.height - 1322 / 952) < 1e-8);
        else assert.equal(rect.width, width * scale);
        for (let i = 0; i < 12; i++) {
          const x = 14 + width / 2 + ((i - 5.5) * span) / 12;
          assert.equal(laneIndex(touchLane(x, rect, fixedAspect)), i);
        }
      }
    }
  }
});

test("critical hits expose their accent and lane width without changing the hit kind", () => {
  const { r } = setup([{ ...note, gold: true }]);
  const sounds = [];
  r.onHit = (kind, gold) => sounds.push([kind, gold]);
  r.input("down", 1, 500, 3, 50, 100);
  assert.deepEqual(sounds, [["tap", true]]);
  assert.equal(r.effects[0].width, 2);
  assert.equal(r.effects[0].gold, true);
});

test("direct trace touches do not also play an empty-tap sound", () => {
  for (const t of [450, 500, 540]) {
    const { r, heard } = setup([{ ...note, kind: "trace" }]);
    r.input("down", 1, t, 3, 100, 100);
    r.advance(600);
    assert.deepEqual(heard, ["trace"]);
  }
});

test("60 FPS pacing carries fractional frames across device refresh rates", async () => {
  const { frameDeadline } = await import("./src/game/options.js");
  for (const hz of [60, 90, 120, 144, 165]) {
    let due = -Infinity,
      frames = 0;
    for (let i = 0; i < hz * 3; i++) {
      const next = frameDeadline((i * 1000) / hz, due);
      if (next === null) continue;
      due = next;
      frames++;
    }
    assert.equal(frames, 180, String(hz));
    assert.equal(frameDeadline(5010, frameDeadline(5000, due)), null);
  }
});

test("note height scales with depth and remains readable on small screens", async () => {
  const { noteHeight } = await import("./src/game/stage.js");
  const size = 270 * 0.049;
  const height = (depth) => noteHeight(size, depth, 110);
  assert.ok(height(0) >= 3);
  assert.ok(height(0.5) >= 7 && height(0.5) <= 9);
  assert.ok(height(1) >= 11 && height(1) <= 13);
  assert.equal(height(1.1), height(1));
  assert.ok(noteHeight(size, 1, 160) > height(1));
  assert.equal(noteHeight(6, 0, 70), 2.5);
});

test("large screens limit supersampling without shrinking the touch surface", async () => {
  const { renderScale } = await import("./src/game/options.js");
  assert.equal(renderScale(960, 540, 3, false), 2);
  assert.equal(renderScale(960, 540, 2, true), 1);
  const scale = renderScale(1366, 1024, 2, false);
  assert.ok(scale > 1 && scale < 1.4);
  assert.equal(renderScale(3840, 2160, 2, false), 1);
});

test("lane width keeps every touch center aligned on wide phones and tablets", () => {
  for (const [width, height] of [
    [844, 390],
    [1366, 1024],
    [1920, 1080],
  ]) {
    for (const fixed of [false, true])
      for (const laneWidth of [70, 100, 110]) {
        const rect = playBounds(
          { left: 0, width, height },
          { screenSize: 100, fixedAspect: fixed },
        );
        const span = judgmentWidth(rect.width, rect.height, fixed, laneWidth);
        if (!fixed && laneWidth === 100) assert.equal(span, width * 0.86);
        assert.ok(span * 1.05 < width);
        for (let i = 0; i < 12; i++) {
          const x = width / 2 + ((i - 5.5) * span) / 12;
          assert.equal(laneIndex(touchLane(x, rect, fixed, laneWidth)), i);
        }
      }
  }
});

test("auto-reduce lag responds to sustained dropped frames and ignores pauses", async () => {
  const { frameMonitor, renderScale } = await import("./src/game/options.js");
  for (const gap of [8.33, 16.67, 33.33, 50]) {
    const monitor = frameMonitor();
    const triggered = Array.from({ length: 200 }, (_, i) =>
      monitor(i * gap + (i >= 10 ? 500 : 0)),
    ).some(Boolean);
    assert.equal(triggered, gap > 20);
  }
  assert.equal(options().adaptive, true);
  assert.equal(options({ adaptive: false }).adaptive, false);
  assert.ok(renderScale(1920, 1080, 2, true) < 0.75);
});

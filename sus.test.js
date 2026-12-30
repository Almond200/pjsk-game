import test from "node:test";
import assert from "node:assert/strict";
import songs from "./songs.json" with { type: "json" };
import { library, chartPath } from "./src/library.js";
import { parseSus } from "./src/sus.js";
import { Run } from "./src/game/engine.js";
import { prepareChart } from "./src/game/options.js";

test("regional catalog has unique launch paths and save IDs", () => {
  const entries = library(songs);
  assert.ok(entries.every((s) => ![241, 290].includes(s.id)));
  assert.equal(new Set(entries.map((s) => s.id)).size, entries.length);
  const paths = entries
    .flatMap((s) => s.levels.map((_, i) => chartPath(s, i)))
    .filter(Boolean);
  assert.equal(paths.length, 4063);
  assert.equal(new Set(paths).size, 4063);
  assert(paths.includes("jp/131/expert.sus"));
  assert(paths.includes("cn/76/append.sus"));
});
const tempo = `#00002:4
#BPM01:120
#BPM02:60
#00008:01
#00108:02`;
test("six skill activations follow chart time, heal once and repeat leader", () => {
  const chart = parseSus(
    tempo +
      `
#00012:12
#00010:0041
#00010:0041
#00110:41
#00210:41
#00310:41
#00410:41
#00610:41
#00712:12`,
    20,
  );
  const run = new Run(chart, Array(5).fill("heal"));
  assert.deepEqual(
    run.events.map((e) => e.t),
    [3500, 4500, 8500, 12500, 16500, 24500],
  );
  assert.equal(run.events[5].slot, 0);
  run.advance(3499);
  const before = run.life;
  run.advance(3500);
  run.advance(3501);
  assert.equal(run.life, before + 450);
  run.advance(21500);
  assert.equal(run.skill, null);
});
test("slide width, half-beat checks, mirrored flicks and trace guides", () => {
  const chart = parseSus(
    tempo +
      `
#000320:12
#000340:0034
#001380:22
#00158:32
#00113:52
#001931:12
#002951:22`,
    20,
  );
  const run = new Run(prepareChart(chart, { mirror: true }));
  assert.equal(run.notes.filter((n) => n.kind === "tick").length, 8);
  assert.equal(run.notes.find((n) => n.t === 3500).width, 4);
  const flick = run.notes.find((n) => n.kind === "flick");
  assert.equal(flick.tail, true);
  assert.deepEqual([flick.x, flick.dir], [5, 1]);
  assert.equal(run.notes.length, 11);
  assert.equal(run.notes.at(-1).kind, "trace");
});

test("pulse counts in, accents bar starts and follows tempo changes", () => {
  const chart = parseSus(tempo + "\n#00012:12\n#00212:12", 20);
  const first = chart.beats.indexOf(chart.notes[0].t);
  assert.equal(first, 5);
  assert.deepEqual(
    chart.beats.slice(first, first + 7),
    [2500, 3000, 3500, 4000, 4500, 5500, 6500],
  );
  assert.deepEqual(
    chart.beats.filter((_, i) => chart.accents[i]),
    [2500, 4500, 8500],
  );
});

test("Intense Voice shares one tile while keeping the separate Append release", async () => {
  const { resolvePage } = await import("./src/routes.js");
  const entries = library(songs);
  const s = entries.find((s) => s.id === 131);
  assert.equal(entries.filter((x) => x.title === s.title).length, 1);
  assert.equal(s.levels[5], "36");
  assert.equal(chartPath(s, 5), "jp/388/append.sus");
  assert.equal(chartPath(s, 4), "jp/131/master.sus");
  assert.equal(resolvePage("/songs/388/append", entries).song, s);
});

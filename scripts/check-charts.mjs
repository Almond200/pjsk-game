import fs from "node:fs";
import { library, chartPath } from "../src/library.js";
import { parseSus } from "../src/sus.js";
import { Run } from "../src/game/engine.js";
import { defaultTeam } from "../src/game/team.js";
import songs from "../songs.json" with { type: "json" };
import assert from "node:assert/strict";
const seen = new Set();
for (const song of library(songs))
  for (const [i, level] of song.levels.entries()) {
    const path = chartPath(song, i);
    if (!path) continue;
    assert(!seen.has(path), path);
    seen.add(path);
    const chart = parseSus(
      fs.readFileSync(process.argv[2] + "/all_official_charts/" + path, "utf8"),
      parseFloat(level),
    );
    const run = new Run(chart, defaultTeam);
    assert.equal(chart.skillTimes.length, 6, path);
    assert.deepEqual(
      run.events.map((e) => e.t),
      chart.skillTimes,
    );
    assert(run.events.at(-1).t < chart.duration, path);
    assert(
      run.notes.length &&
        run.notes.every(
          (n) =>
            n.t >= 0 &&
            n.t < chart.duration &&
            n.width > 0 &&
            n.x >= 0 &&
            n.x <= 12,
        ),
      path,
    );
    assert(chart.beats[0] >= 0 && chart.beats[0] < run.notes[0].t, path);
    assert.equal(chart.beats.length, chart.accents.length, path);
    assert(
      chart.beats.every(
        (t, i) => Number.isFinite(t) && (!i || chart.beats[i - 1] < t),
      ),
      path,
    );
    run.advance(chart.duration);
    assert.equal(run.cursor, run.notes.length, path);
    console.log(path, run.notes.length);
  }
console.error(seen.size, "charts validated");

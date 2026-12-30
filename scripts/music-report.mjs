import fs from "node:fs";
import songs from "../songs.json" with { type: "json" };
import tracks from "../src/music.json" with { type: "json" };
import { library, releaseId, chartPath } from "../src/library.js";
import { difficulties } from "../src/catalog.js";
const rows = [["Song", "Original", "Region", ...difficulties]];
let music = 0,
  practice = 0;
for (const song of library(songs)) {
  const cells = difficulties.map((_, i) => {
    if (!chartPath(song, i)) return "";
    if (Object.hasOwn(tracks, releaseId(song, i))) {
      music++;
      return "Music";
    }
    practice++;
    return "Beat";
  });
  rows.push([
    song.english || song.title,
    song.title,
    song.region.toUpperCase(),
    ...cells,
  ]);
}
console.log({
  music,
  practice,
  songs: rows.length - 1,
  withMusic: rows.filter((row) => row.slice(3).includes("Music")).length,
});
function report(name, rows) {
  fs.writeFileSync(
    name,
    "\ufeff" +
      rows
        .map((row) =>
          row.map((s) => '"' + s.replaceAll('"', '""') + '"').join(","),
        )
        .join("\n") +
      "\n",
  );
}
report("music-coverage.csv", rows);
report(
  "missing-music.csv",
  rows.filter((row, i) => !i || row.slice(3).includes("Beat")),
);

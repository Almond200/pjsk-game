import index from "./chart-index.json" with { type: "json" };
import { difficulties } from "./catalog.js";
import { parseSus } from "./sus.js";

export function library(songs) {
  const jp = songs.map((s) =>
    index.jp[s.id]
      ? { ...s, region: "jp", source: s.id, levels: index.jp[s.id] }
      : s,
  );
  // The Intense Voice has a separate JP release ID for Append.
  const main = jp.find((s) => s.id === 131);
  const extra = jp.find((s) => s.id === 388);
  if (
    main &&
    extra &&
    main.title === extra.title &&
    !main.levels[5] &&
    extra.levels[5] &&
    !extra.levels.slice(0, 5).some(Boolean)
  ) {
    main.levels = [...main.levels.slice(0, 5), extra.levels[5]];
    main.appendId = extra.id;
    jp.splice(jp.indexOf(extra), 1);
  }
  return [...jp, ...index.cn.map((s) => ({ ...s, region: "cn" }))];
}
export function releaseId(song, i) {
  return i === 5 && song.appendId ? song.appendId : song.id;
}
export function chartPath(song, i) {
  return song.region && song.levels[i]
    ? song.region +
        "/" +
        (song.region === "jp" ? releaseId(song, i) : song.source) +
        "/" +
        difficulties[i].toLowerCase() +
        ".sus"
    : null;
}
export async function downloadChart(song, i) {
  const path = chartPath(song, i);
  if (!path) throw Error("No chart");
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(
      "https://raw.githubusercontent.com/Almond200/pjsk-charts/" +
        index.revision +
        "/all_official_charts/" +
        path,
      { signal: controller.signal },
    );
    if (!response.ok) throw Error("Chart request failed: " + response.status);
    return parseSus(
      await response.text(),
      parseFloat(song.levels[i].replace("+", ".5")),
    );
  } finally {
    clearTimeout(timeout);
  }
}

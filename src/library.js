import index from "./chart-index.json" with { type: "json" };
import { difficulties } from "./catalog.js";
import { parseSus } from "./sus.js";

export function library(songs) {
  return [
    ...songs.map((s) =>
      index.jp[s.id]
        ? { ...s, region: "jp", source: s.id, levels: index.jp[s.id] }
        : s,
    ),
    ...index.cn.map((s) => ({ ...s, region: "cn" })),
  ];
}
export function chartPath(song, i) {
  return song.region && song.levels[i]
    ? song.region +
        "/" +
        song.source +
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

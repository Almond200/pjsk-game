import { difficulties } from "./catalog.js";
export const chartKey = (id, d) => id + ":" + d;
export function validateChart(record, catalog) {
  const { musicId, difficulty, bpm, duration, notes } = record ?? {};
  const song = catalog.find((s) => s.id === musicId && musicId > 0);
  const d = difficulties.findIndex(
    (name) => name.toLowerCase() === String(difficulty).toLowerCase(),
  );
  if (!song?.levels[d]) throw Error("Unknown song or difficulty");
  const range = (n, a, b) => Number.isFinite(n) && n >= a && n <= b;
  if (
    !range(bpm, 20, 400) ||
    !range(duration, 3500, 900000) ||
    !Array.isArray(notes) ||
    !notes.length ||
    notes.length > 10000
  )
    throw Error("Check bpm, duration and notes");
  let ticks = 0;
  const clean = notes.map(
    (
      {
        kind,
        t,
        x,
        width = 3,
        to = x,
        end,
        dir = 0,
        gold = false,
        flick = false,
      },
      i,
    ) => {
      const validLane = (v) => range(v, width / 2, 12 - width / 2);
      if (
        !["hold", "trace", "tap", "flick"].includes(kind) ||
        !range(t, 2000, duration - 500) ||
        !range(width, 0.5, 12) ||
        !validLane(x) ||
        ![-1, 0, 1].includes(dir) ||
        typeof gold !== "boolean" ||
        typeof flick !== "boolean"
      )
        throw Error("Invalid note " + (i + 1));
      const note = { kind, t, x, width, gold, dir };
      if (kind === "hold") {
        if (!range(end, t + 200, duration - 500) || !validLane(to))
          throw Error("Invalid hold " + (i + 1));
        ticks += Math.ceil(((end - t) * bpm) / 30000);
        if (ticks > 30000) throw Error("Too many hold checkpoints");
        Object.assign(note, { to, end, flick });
      }
      return note;
    },
  );
  return {
    key: chartKey(musicId, d),
    musicId,
    d,
    chart: { bpm, duration, level: parseFloat(song.levels[d]), notes: clean },
  };
}
export async function readCharts(files, catalog) {
  const entries = new Map();
  for (const file of files) {
    try {
      const json = JSON.parse(await file.text());
      for (const record of Array.isArray(json) ? json : [json]) {
        const entry = validateChart(record, catalog);
        if (entries.has(entry.key))
          throw Error("Duplicate song and difficulty");
        entries.set(entry.key, entry);
      }
    } catch (e) {
      throw Error(file.name + ": " + e.message);
    }
  }
  if (!entries.size) throw Error("No charts found");
  return [...entries.values()];
}
// Keep a batch atomic and store it only in the player's browser.
export async function chartStore(entries) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open("local-charts", 1);
    req.onupgradeneeded = () =>
      req.result.createObjectStore("charts", { keyPath: "key" });
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  });
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("charts", entries ? "readwrite" : "readonly");
      const store = tx.objectStore("charts");
      if (entries) for (const e of entries) store.put(e);
      const request = entries ? null : store.getAll();
      tx.oncomplete = () => resolve(request?.result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

import test from "node:test";
import assert from "node:assert/strict";
import songs from "./songs.json" with { type: "json" };
import { browse, difficulties } from "./src/catalog.js";
const state = {
  category: "All",
  favorites: new Set(),
  difficulty: 5,
  query: "",
  sort: 0,
};
test("JP snapshot includes unique IDs and aligned levels", () => {
  assert.equal(new Set(songs.map((s) => s.id)).size, songs.length);
  assert.ok(
    songs.every(
      (s) =>
        s.title &&
        s.artist &&
        s.levels.length === difficulties.length &&
        s.levels.some(Boolean),
    ),
  );
});
test("missing Append levels sort last without hiding titles", () => {
  for (const sort of [3, 4]) {
    const sorted = browse(songs, { ...state, sort });
    assert.equal(sorted.length, songs.length);
    assert.ok(sorted[0].levels[5]);
    assert.equal(sorted.at(-1).levels[5], null);
  }
});
test("artist search within favorites", () => {
  assert.deepEqual(
    browse(songs, {
      ...state,
      category: "Saved",
      favorites: new Set([1]),
      query: "LIVETUNE",
    }).map((s) => s.id),
    [1],
  );
});
test("title lookup works in either language independently of display", () => {
  assert.ok(songs.every((s) => s.english.trim()));
  const english = songs.map((s) => ({
    ...s,
    original: s.title,
    title: s.english,
  }));
  assert.ok(
    browse(english, { ...state, query: "ロキ" }).some((s) => s.id === 2),
  );
  assert.ok(browse(songs, { ...state, query: "ROKI" }).some((s) => s.id === 2));
});

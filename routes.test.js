import test from "node:test";
import assert from "node:assert/strict";
import { navigation, pathFor, resolvePage } from "./src/routes.js";

const song = { id: 131, selectable: true, levels: [null, null, null, "25"] };
test("routes preserve the chart and reject missing levels and locked pages", () => {
  for (const page of ["songs", "team", "play", "results"]) {
    const path = pathFor(page, song, 3);
    assert.deepEqual(resolvePage(path, [song]), { page, song, difficulty: 3 });
  }
  for (const url of [
    "/play/131/append",
    "/team/999/expert",
    "/bad/131/expert",
    "",
  ]) {
    assert.deepEqual(resolvePage(url, [song]), { page: "songs" });
  }
  assert.equal(
    resolvePage("/play/131/expert", [{ ...song, selectable: false }]).page,
    "songs",
  );
  assert.equal(pathFor("team", { id: -1 }, 3), "/team/test/expert");
});
test("Apps Script uses host history for initial links, changes, and Back", () => {
  const calls = [],
    opened = [];
  let change;
  const script = {
    url: { getLocation: (cb) => cb({ hash: "/songs/131/expert" }) },
    history: {
      setChangeHandler: (cb) => (change = cb),
      push: (_state, _params, path) => calls.push(["push", path]),
      replace: (_state, _params, path) => calls.push(["replace", path]),
    },
  };
  const router = navigation({ google: { script } }, (p) => opened.push(p));
  router.start();
  router.write("/team/131/expert");
  router.write("/play/131/expert");
  router.write("/results/131/expert", true);
  change({ location: { hash: "/team/131/expert" } });
  assert.deepEqual(opened, ["/songs/131/expert", "/team/131/expert"]);
  assert.deepEqual(calls, [
    ["push", "/team/131/expert"],
    ["push", "/play/131/expert"],
    ["replace", "/results/131/expert"],
  ]);
});

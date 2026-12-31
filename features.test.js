import test from "node:test";
import assert from "node:assert/strict";
import { Run } from "./src/game/engine.js";
import { defaultTeam, schedule, skillDetails } from "./src/game/team.js";
import { readCharts, validateChart } from "./src/charts.js";
const chart = {
  level: 10,
  bpm: 120,
  notes: [
    { kind: "tap", t: 2500, x: 3 },
    { kind: "tap", t: 3000, x: 3 },
    { kind: "tap", t: 32500, x: 3 },
  ],
};
const playWith = (k) => new Run(chart, Array(5).fill(k));
const hit = (r, t) => r.input("down", 1, t, 3, 100, 100);
test("five slots fire once, leader repeats, windows never overlap", () => {
  const events = schedule(defaultTeam, 2500, 24000);
  assert.equal(new Set(events.slice(0, 5).map((e) => e.slot)).size, 5);
  assert.equal(events[5].slot, 0);
  assert.ok(events.every((e, i) => !i || events[i - 1].end <= e.t + 0.0001));
});
test("perfect lock upgrades bad but never miss", () => {
  const r = playWith("lock");
  hit(r, 2620);
  r.advance(3200);
  assert.deepEqual(r.counts, [1, 0, 0, 0, 1]);
  assert.equal(r.life, 920);
});
test("healing triggers once per activation and does not revive", () => {
  const r = playWith("heal");
  r.advance(2300);
  r.advance(2350);
  assert.equal(r.life, 1450);
  r.life = 0;
  r.advance(8000);
  assert.equal(r.life, 0);
});
test("combo bonus falls after Good and resets on next activation", () => {
  const r = playWith("combo");
  hit(r, 2600);
  assert.equal(r.skill.bonus, 90);
  r.advance(7500);
  assert.equal(r.skill.bonus, 140);
});
test("conditional scoring and life snapshots", () => {
  const r = playWith("perfect");
  hit(r, 2560);
  assert.equal(r.score, Math.floor(0.7 * r.base));
  const life = playWith("life");
  life.life = 840;
  hit(life, 2500);
  assert.equal(life.skill.bonus, 124);
  life.life = 1000;
  hit(life, 3000);
  assert.equal(life.skill.bonus, 124);
});
const catalog = [{ id: 1, levels: [1, 2, 3, "22+", 5, null] }];
const record = { ...chart, musicId: 1, difficulty: "Expert", duration: 35000 };
const file = (payload) => ({
  name: "chart.json",
  text: async () => JSON.stringify(payload),
});
test("multi-file chart import takes level from catalog and strips bonuses", async () => {
  const entries = await readCharts(
    [file(record), file([{ ...record, difficulty: "hard" }])],
    catalog,
  );
  assert.deepEqual(
    entries.map((e) => e.key),
    ["1:3", "1:2"],
  );
  assert.equal(entries[0].chart.level, 22);
  assert.equal(
    validateChart(
      { ...record, notes: [{ ...record.notes[0], heal: 9999 }] },
      catalog,
    ).chart.notes[0].heal,
    undefined,
  );
});
test("reject entire invalid or duplicate batch", async () => {
  for (const changes of [
    {},
    { difficulty: "Append" },
    { musicId: 45 },
    { bpm: 0 },
    { notes: [{ kind: "hold", x: 4, t: 3000, end: 2500 }] },
  ]) {
    await assert.rejects(
      readCharts([file([record, { ...record, ...changes }])], catalog),
    );
  }
});

// Three taps at 1,000 base points each.
const scoreRun = (key) =>
  new Run({ ...chart, level: 5, power: 750 }, Array(5).fill(key));

test("zero life reduces only subsequent points and retry starts fresh", () => {
  const r = scoreRun("off");
  r.life = 80;
  hit(r, 2500);
  r.advance(3200);
  assert.equal(r.life, 0);
  assert.equal(r.score, 1000);
  hit(r, 32500);
  assert.equal(r.score, 1700);
  const retry = scoreRun("off");
  hit(retry, 2500);
  assert.equal(retry.score, 1000);
  assert.equal(retry.life, 1000);
});

for (const [key, perfect, great] of [
  ["heal", 1400, 980],
  ["recovery", 1260, 490],
]) {
  test(key + " keeps score boosts through zero life and encore without revival", () => {
    const r = scoreRun(key);
    r.advance(2300);
    assert.ok(r.life > 1000);
    r.life = 80;
    r.advance(2650);
    assert.equal(r.life, 0);
    hit(r, 3060);
    assert.equal(r.score, great);
    r.advance(r.events.at(-1).t);
    assert.equal(r.next, 6);
    assert.equal(r.skill.encore, true);
    hit(r, 32500);
    assert.equal(r.life, 0);
    assert.equal(r.score, great + perfect);
  });
}

test("skill descriptions distinguish capped recovery, score conditions and Perfect lock", () => {
  const healer = playWith("heal");
  healer.life = 1930;
  healer.advance(2300);
  assert.equal(skillDetails(healer.skill), "+70 life · +100% score");
  healer.life = 0;
  healer.advance(8000);
  assert.equal(skillDetails(healer.skill), "+0 life · +100% score");
  for (const [k, text] of [
    ["perfect", "+130% Perfect score"],
    ["lock", "Bad or better → Perfect · +100% score"],
    ["score", "+120% score"],
  ]) {
    const r = playWith(k);
    r.advance(2300);
    assert.equal(skillDetails(r.skill), text);
  }
});

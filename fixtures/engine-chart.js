const tap = (t, x, extra = {}) => ({ kind: "tap", t, x, ...extra });
const flick = (t, x, dir = 0, gold = false) => ({
  kind: "flick",
  t,
  x,
  dir,
  gold,
});
const hold = (t, x, end, to, extra = {}) => ({
  kind: "hold",
  t,
  x,
  end,
  to,
  width: 3,
  ...extra,
});
export const testChart = {
  level: 10,
  bpm: 120,
  duration: 25000,
  notes: [
    tap(2500, 3),
    tap(3500, 9),
    tap(4500, 3),
    tap(4500, 9),
    flick(5500, 6),
    flick(6500, 9, 1),
    flick(7500, 3, -1),
    hold(8500, 4, 10000, 4),
    tap(9500, 9),
    tap(11000, 6, { gold: true, heal: 200 }),
    hold(12000, 3, 14000, 9),
    ...[3, 4, 5, 6, 7, 8, 9].map((x, i) => ({
      kind: "trace",
      t: 15000 + i * 250,
      x,
      width: 2,
    })),
    hold(17500, 8, 19000, 8, { flick: true, dir: 1 }),
    tap(20000, 3),
    tap(20000, 9),
    tap(20500, 6),
    hold(21000, 3, 22500, 3),
    hold(21000, 9, 22500, 9),
    flick(23500, 6, 0, true),
  ],
};

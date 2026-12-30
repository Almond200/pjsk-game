import { schedule, skillHit, updateSkill } from "./team.js";
// Chart times in milliseconds. x is a center in 12-lane space.
export const windows = {
  tap: [41.7, 83.3, 108.3, 125],
  head: [41.7, 83.3, 108.3, 125],
  release: [65, 100, 130, 160],
  flick: [55, 90, 115, 140],
};
export const grades = ["Perfect", "Great", "Good", "Bad", "Miss"];
export function judge(type, error) {
  const index = windows[type].findIndex((ms) => Math.abs(error) <= ms);
  return index === -1 ? 4 : index;
}
export function position(hold, t) {
  return (
    hold.x +
    ((hold.to ?? hold.x) - hold.x) *
      Math.max(0, Math.min(1, (t - hold.t) / (hold.end - hold.t)))
  );
}
function weight(n) {
  if (n.kind === "tick") return 0.1;
  if (n.kind === "trace") return n.gold ? 0.2 : 0.1;
  return !n.gold ? 1 : n.kind === "flick" ? 3 : 2;
}
function expand(n, step) {
  if (n.kind !== "hold") return [n];
  const parts = [{ ...n, kind: "head" }];
  for (let t = n.t + step; t < n.end; t += step)
    parts.push({ kind: "tick", x: position(n, t), width: n.width, t });
  parts.push({
    kind: n.flick ? "flick" : "release",
    tail: true,
    x: n.to ?? n.x,
    t: n.end,
    width: n.width,
    gold: n.gold,
    dir: n.dir,
  });
  return parts;
}
const contact = (n) => n.kind === "trace" || n.kind === "tick";
const inside = (n, x) =>
  Math.abs(n.x - x) <= n.width / 2 + (n.kind === "tap" ? 0.5 : 1);
export class Run {
  constructor(chart, team) {
    this.chart = chart;
    this.notes = chart.notes
      .flatMap((n) => expand({ width: 3, ...n }, 30000 / chart.bpm))
      .map((n) => ({ ...n, limit: contact(n) ? 0 : windows[n.kind][3] }))
      .sort((a, b) => a.t - b.t);
    this.base =
      ((chart.power ?? 200000) * 4 * (1 + 0.005 * (chart.level - 5))) /
      this.notes.reduce((s, n) => s + weight(n), 0);
    this.hands = new Map();
    this.score = this.combo = this.best = this.cursor = 0;
    this.life = 1000;
    this.counts = grades.map(() => 0);
    this.effects = [];
    this.events = team
      ? schedule(team, this.notes[0].t, this.notes.at(-1).t)
      : [];
    this.next = 0;
    this.early = this.late = 0;
  }
  award(n, g, t, wrong = false) {
    if (n.done) return;
    const hit = skillHit(this, t, g);
    g = hit.grade;
    if (!wrong && g > 0 && g < 4) {
      if (t < n.t) this.early++;
      else this.late++;
    }
    n.done = true;
    this.counts[g]++;
    const bonus = 1 + Math.min(10, Math.floor(this.combo / 100)) * 0.01;
    this.score += Math.floor(
      this.base * hit.multiplier * weight(n) * [1, 0.7, 0.5, 0, 0][g] * bonus +
        1e-8,
    );
    this.combo = g < 2 ? this.combo + 1 : 0;
    this.best = Math.max(this.best, this.combo);
    const damage =
      g === 3 ? 50 : g === 4 ? (contact(n) && !n.gold ? 40 : 80) : 0;
    this.life = Math.max(
      0,
      Math.min(
        2000,
        this.life - damage + (g < 2 && this.life ? n.heal || 0 : 0),
      ),
    );
    this.effects.push({
      x: n.x,
      t,
      g,
      detail: wrong
        ? "Direction"
        : g > 0 && g < 4
          ? t < n.t
            ? "Early"
            : "Late"
          : "",
    });
  }
  advance(t) {
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t > t) break;
      if (n.done) continue;
      if (contact(n)) {
        const held = [...this.hands.values()].some((p) => inside(n, p.x));
        this.award(n, held ? 0 : 4, n.t);
      } else if (t > n.t + n.limit) this.award(n, 4, n.t + n.limit);
    }
    updateSkill(this, t);
    while (this.notes[this.cursor]?.done) this.cursor++;
    this.effects = this.effects.filter((e) => t - e.t < 480);
  }
  candidate(t, x, accept) {
    let best,
      cost = Infinity;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t > t + 160) break;
      if (n.done || !accept(n) || !inside(n, x) || Math.abs(t - n.t) > n.limit)
        continue;
      const c = Math.abs(t - n.t) + Math.abs(n.x - x) * 10;
      if (c < cost) {
        best = n;
        cost = c;
      }
    }
    return best;
  }
  // px and py are CSS pixels. Keep recent motion so a resting finger can flick.
  input(action, id, t, x, px, py, threshold = 12) {
    this.advance(t - 0.001);
    const p = { x, px, py, t };
    if (action === "down") {
      this.hands.set(id, { x, last: p, path: [p], start: t });
      const n = this.candidate(
        t,
        x,
        (n) => n.kind === "tap" || n.kind === "head",
      );
      if (n) this.award(n, judge(n.kind, t - n.t), t);
    } else {
      const hand = this.hands.get(id);
      if (!hand) return;
      if (action === "cancel") {
        this.hands.delete(id);
        return;
      }
      hand.x = x;
      hand.path = hand.path.filter((a) => t - a.t <= 90);
      // A sparse move after resting can still be the first sample of a swipe.
      if (!hand.path.length) hand.path.push(hand.last);
      hand.path.push(p);
      hand.last = p;
      for (const a of hand.path) {
        const dx = px - a.px,
          up = a.py - py;
        if (Math.hypot(dx, up) < threshold) continue;
        const n = this.candidate(
          t,
          a.x,
          (n) => n.kind === "flick" && (!n.tail || t >= n.t),
        );
        if (!n) continue;
        const wrong = !!n.dir && dx * n.dir + up < 0;
        const g = judge("flick", t - n.t);
        this.award(n, wrong && g === 0 ? 1 : g, t, wrong && g === 0);
        hand.path = [p];
        break;
      }
      if (action === "up") {
        const n = this.candidate(
          t,
          x,
          (n) => n.kind === "release" && hand.start < n.t,
        );
        if (n) this.award(n, judge("release", t - n.t), t);
        this.hands.delete(id);
      }
    }
    this.advance(t);
  }
}

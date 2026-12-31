import { timingFor } from "./judgment.js";
import { recordLane } from "./options.js";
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
function interpolate(path, t, key) {
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (hi + lo) >> 1;
    if (path[mid].t <= t) lo = mid;
    else hi = mid;
  }
  const a = path[lo],
    b = path[hi];
  if (t <= a.t) return a[key];
  if (t >= b.t) return b[key];
  const u = (t - a.t) / (b.t - a.t);
  const q = a.curve === 1 ? u * u : a.curve === -1 ? u * (2 - u) : u;
  return a[key] + q * (b[key] - a[key]);
}
export function widthAt(n, t) {
  return n.path ? interpolate(n.path, t, "width") : n.width;
}
export function position(hold, t) {
  if (hold.path) return interpolate(hold.path, t, "x");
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
  if (n.parts)
    return n.parts.map((p) =>
      p.kind === "tick"
        ? { ...p, x: position(n, p.t), width: widthAt(n, p.t) }
        : p,
    );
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
const grace = { trace: 70, tick: 35 };
const contact = (n) => n.kind === "trace" || n.kind === "tick";
const inside = (n, x) =>
  Math.abs(n.x - x) <= n.width / 2 + (n.kind === "tap" ? 0.5 : 1);
export class Run {
  constructor(chart, team) {
    this.chart = chart;
    this.holds = chart.notes
      .filter((n) => n.kind === "hold")
      .sort((a, b) => a.t - b.t);
    this.firstHold = 0;
    this.notes = chart.notes
      .flatMap((n) => expand({ width: 3, ...n }, 30000 / chart.bpm))
      .map((n) => ({ ...n, limit: grace[n.kind] ?? windows[n.kind][3] }))
      .sort((a, b) => a.t - b.t);
    this.base =
      ((chart.power ?? 200000) * 4 * (1 + 0.005 * (chart.level - 5))) /
      this.notes.reduce((s, n) => s + weight(n), 0);
    this.hands = new Map();
    this.pulses = Array(12).fill(-Infinity);
    this.wrongFlicks = 0;
    this.lastComboTime = -Infinity;
    this.score = this.combo = this.best = this.cursor = 0;
    this.life = 1000;
    this.counts = grades.map(() => 0);
    this.effects = [];
    this.events = team
      ? schedule(
          team,
          this.notes[0].t,
          this.notes.at(-1).t,
          Math.random,
          chart.skillTimes,
        )
      : [];
    this.next = 0;
    this.early = this.late = 0;
  }
  award(n, g, t, wrong = false) {
    if (n.done) return;
    const hit = skillHit(this, t, g);
    g = hit.grade;
    const error = t - n.t;
    const kind = timingFor(g, error, wrong);
    if (kind) {
      this.timing = { t, kind, error };
      if (kind === "Flick") this.wrongFlicks++;
      else if (kind === "Early") this.early++;
      else this.late++;
    }
    n.done = true;
    this.counts[g]++;
    const bonus = 1 + Math.min(10, Math.floor(this.combo / 100)) * 0.01;
    const points =
      this.base * hit.multiplier * weight(n) * [1, 0.7, 0.5, 0, 0][g] * bonus;
    this.score += Math.floor(points * (this.life === 0 ? 0.7 : 1) + 1e-8);
    this.combo = g < 2 ? this.combo + 1 : 0;
    this.best = Math.max(this.best, this.combo);
    if (this.combo) this.lastComboTime = t;
    if (g < 3) this.onHit?.(n.kind, n.gold);
    else if (g === 3 && (n.kind === "head" || n.kind === "tap"))
      this.onHit?.("empty");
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
      width: n.width,
      gold: n.gold,
      x: n.x,
      kind: n.kind,
      dir: n.dir,
      t,
      g,
    });
  }
  // Record passes between samples, including a fast swipe that enters and
  // leaves a trace before the next animation frame. Never bridge two fingers.
  contactPath(a, b) {
    let touched = false;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t > b.t + grace.trace) break;
      if (!contact(n) || n.done || b.t < n.t - n.limit) continue;
      const deadline = n.t + n.limit;
      if (b.t <= deadline && inside(n, b.x)) {
        n.hitTime ??= b.t;
        touched = true;
        continue;
      }
      if (!a || a.t > deadline || b.t < a.t) continue;
      // Clip both ends of the swipe to the timing window. The next device
      // sample may arrive after the deadline even for an on-time crossing.
      const dt = b.t - a.t;
      if (dt > 80) continue;
      const start = Math.max(a.t, n.t - n.limit);
      const end = Math.min(b.t, deadline);
      const at = (t) => a.x + ((b.x - a.x) * (t - a.t)) / dt;
      const from = dt ? at(start) : a.x;
      const to = dt ? at(end) : b.x;
      const nearest = Math.max(
        Math.min(from, to),
        Math.min(n.x, Math.max(from, to)),
      );
      if (inside(n, nearest)) {
        n.hitTime ??= end;
        touched = true;
      }
    }
    return touched;
  }
  advance(t) {
    while (this.holds[this.firstHold]?.end < t) this.firstHold++;
    for (let i = this.cursor; i < this.notes.length; i++) {
      const n = this.notes[i];
      if (n.t > t) break;
      if (n.done) continue;
      if (contact(n)) {
        const held =
          n.hitTime !== undefined ||
          [...this.hands.values()].some((p) => inside(n, p.x));
        if (held) this.award(n, 0, Math.max(n.t, n.hitTime ?? n.t));
        else if (t > n.t + n.limit) this.award(n, 4, n.t + n.limit);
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
      // Prefer a note under the finger over the margin of an adjacent lane.
      const distance = Math.abs(n.x - x);
      const c =
        Math.abs(t - n.t) + distance * 10 + (distance > n.width / 2 ? 35 : 0);
      if (c < cost) {
        best = n;
        cost = c;
      }
    }
    return best;
  }
  // Restore resting contact without judging a new tap or carrying motion
  // from the frozen countdown into the first live frame.
  regrip(id, t, x, px, py) {
    const p = { x, px, py, t };
    this.hands.set(id, { x, last: p, path: [p], start: t });
  }
  // px and py are CSS pixels. Keep recent motion so a resting finger can flick.
  input(action, id, t, x, px, py, threshold = 12) {
    const p = { x, px, py, t };
    const previous = this.hands.get(id)?.last;
    if (!previous && action !== "down") return;
    if (action === "down" || (action === "move" && previous))
      recordLane(this, id, x, t);
    const touched =
      action !== "cancel" &&
      this.contactPath(action === "down" ? null : previous, p);
    this.advance(t - 0.001);
    if (action === "down") {
      this.regrip(id, t, x, px, py);
      const n = this.candidate(
        t,
        x,
        (n) => n.kind === "tap" || n.kind === "head",
      );
      if (n) {
        this.hands.get(id).tapAt = n.t;
        this.award(n, judge(n.kind, t - n.t), t);
      } else if (!touched) this.onHit?.("empty");
    } else {
      const hand = this.hands.get(id);
      if (!hand) return;
      if (action === "cancel") {
        this.hands.delete(id);
        return;
      }
      const moved = px !== hand.last.px || py !== hand.last.py;
      hand.x = x;
      hand.path = hand.path.filter((a) => t - a.t <= 90);
      // A sparse move after resting can still be the first sample of a swipe.
      if (!hand.path.length) hand.path.push(hand.last);
      hand.path.push(p);
      hand.last = p;
      const release =
        action === "up" &&
        this.candidate(
          t,
          x,
          (n) =>
            n.kind === "release" &&
            hand.start < n.t &&
            hand.flickAt !== n.t &&
            hand.tapAt !== n.t,
        );
      let flicked = false;
      if (moved)
        for (const a of hand.path) {
          const dx = px - a.px,
            up = a.py - py;
          if (Math.hypot(dx, up) < threshold) continue;
          const n = this.candidate(
            t,
            a.x,
            (n) =>
              n.kind === "flick" &&
              n.t !== hand.flickAt &&
              n.t !== hand.tapAt &&
              (!n.tail || t >= n.t - windows.flick[0]),
          );
          if (!n) continue;
          // A normal lift can move a few pixels into a neighboring flick.
          if (
            release &&
            Math.abs(x - release.x) <= release.width / 2 &&
            Math.abs(a.x - n.x) > n.width / 2
          )
            continue;
          flicked = true;
          const wrong = !!n.dir && dx * n.dir + up < 0;
          const g = judge("flick", t - n.t);
          this.award(n, wrong && g === 0 ? 1 : g, t, wrong && g === 0);
          // Lifting after a flick must not also release the other half
          // of a simultaneous chord when their input margins overlap.
          hand.flickAt = n.t;
          hand.path = [p];
          break;
        }
      if (action === "up") {
        if (release && !flicked)
          this.award(release, judge("release", t - release.t), t);
        this.hands.delete(id);
      }
    }
    this.advance(t);
  }
}

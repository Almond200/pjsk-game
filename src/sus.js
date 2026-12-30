// SUS bar positions are fractions of the active measure, not milliseconds.
const number = (c) => parseInt(c, 36);
const key = (n) => n.beat + ":" + n.x + ":" + n.width;
const round = (v) => Math.round(v * 1e6) / 1e6;
export function parseSus(text, level) {
  const lengths = new Map(),
    bpms = new Map(),
    rows = [];
  let maxBar = 0;
  for (const line of text.split(/\r?\n/)) {
    const m = /^#(\d{3}|BPM)(\w+):\s*([\w.]+)/i.exec(line);
    if (!m) continue;
    const [, measure, channel, data] = m;
    if (measure === "BPM") {
      bpms.set(channel.toLowerCase(), Number(data));
      continue;
    }
    const bar = +measure;
    maxBar = Math.max(maxBar, bar);
    if (channel === "02") lengths.set(bar, Number(data));
    else rows.push({ bar, channel, data: data.toLowerCase() });
  }
  const bars = [0];
  let length = 4;
  for (let i = 0; i <= maxBar; i++) {
    length = lengths.get(i) ?? length;
    bars.push(bars[i] + length);
  }
  const skillBeats = new Set(),
    events = [],
    changes = new Map();
  for (const { bar, channel, data } of rows) {
    const lane = number(channel[1]) - 2;
    if (channel !== "08" && channel !== "10" && (lane < 0 || lane >= 12))
      continue;
    for (let j = 0; j < data.length; j += 2) {
      if (data[j] === "0" && data[j + 1] === "0") continue;
      const beat = round(
        bars[bar] + ((bars[bar + 1] - bars[bar]) * j) / data.length,
      );
      if (channel === "10") {
        if (data.slice(j, j + 2) === "41") skillBeats.add(beat);
        continue;
      }
      if (channel === "08") {
        changes.set(beat, bpms.get(data.slice(j, j + 2)));
        continue;
      }
      const width = number(data[j + 1]);
      if (!width || lane + width > 12) continue;
      events.push({
        beat,
        x: lane + width / 2,
        width,
        ch: channel[0],
        id: channel[2],
        type: number(data[j]),
      });
    }
  }
  const tempos = [...changes].sort((a, b) => a[0] - b[0]);
  if (!tempos.length || tempos.some(([, v]) => !(v > 0)))
    throw Error("Missing tempo");
  const bpm = tempos[0][1];
  const timeline = [];
  let ms = 0,
    prev = 0,
    rate = 60000 / bpm;
  for (const [beat, v] of tempos) {
    ms += (beat - prev) * rate;
    prev = beat;
    rate = 60000 / v;
    timeline.push({ beat, ms, rate });
  }
  function time(b) {
    let lo = 0,
      hi = timeline.length;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (timeline[mid].beat <= b) lo = mid;
      else hi = mid;
    }
    const segment = timeline[lo];
    return segment.ms + (b - segment.beat) * segment.rate;
  }
  const taps = new Map(),
    directions = new Map(),
    chains = new Map(),
    slides = [];
  for (const e of events) {
    if (e.ch === "1") taps.set(key(e), e.type);
    if (e.ch === "5") directions.set(key(e), e.type);
    if (e.ch === "3" || e.ch === "9") {
      const id = e.ch + e.id;
      if (!chains.has(id)) chains.set(id, []);
      chains.get(id).push(e);
    }
  }
  for (const group of chains.values()) {
    let chain = [];
    for (const e of group.sort(
      (a, b) => a.beat - b.beat || Number(b.type === 2) - Number(a.type === 2),
    )) {
      if (e.type === 1) chain = [];
      chain.push(e);
      if (e.type === 2) {
        if (chain[0].type !== 1) throw Error("Orphan slide");
        slides.push(chain);
        chain = [];
      }
    }
    if (chain.length) throw Error("Unclosed slide");
  }
  const seenSlides = new Set(),
    notes = [],
    occupied = new Set();
  function marker(e, kind) {
    const type = kind === "tap" && e.ch === "1" ? e.type : taps.get(key(e)),
      arrow = directions.get(key(e));
    if ((type === 7 || type === 8) && ![1, 3, 4].includes(arrow)) return null;
    if (type === 5 || type === 6) kind = "trace";
    if ([1, 3, 4].includes(arrow)) kind = "flick";
    return {
      kind,
      t: time(e.beat),
      x: e.x,
      width: e.width,
      gold: type === 2 || type === 6,
      dir: arrow === 3 ? -1 : arrow === 4 ? 1 : 0,
    };
  }
  for (const chain of slides) {
    const first = chain[0],
      last = chain.at(-1);
    const signature =
      first.ch + chain.map((e) => key(e) + ":" + e.type).join("|");
    if (seenSlides.has(signature)) continue;
    seenSlides.add(signature);
    const guide = first.ch === "9";
    const path = chain.map((e) => {
      const type = taps.get(key(e)),
        arrow = directions.get(key(e));
      if (!guide || type === 7 || type === 8) occupied.add(key(e));
      return {
        t: time(e.beat),
        x: e.x,
        width: e.width,
        curve: arrow === 5 ? 1 : arrow === 6 ? -1 : 0,
      };
    });
    const parts = [];
    if (!guide) {
      const head = marker(first, "head"),
        tail = marker(last, "release");
      if (head) parts.push(head);
      if (tail) parts.push({ ...tail, tail: true });
      for (const e of chain)
        if (e.type === 3) parts.push({ kind: "tick", t: time(e.beat) });
      for (
        let b = Math.floor(first.beat * 2) / 2 + 0.5;
        b < last.beat - 0.00001;
        b += 0.5
      )
        parts.push({ kind: "tick", t: time(b) });
    }
    notes.push({
      kind: "hold",
      t: path[0].t,
      end: path.at(-1).t,
      x: first.x,
      width: first.width,
      to: last.x,
      path,
      guide,
      parts,
    });
  }
  for (const e of events) {
    if (occupied.has(key(e))) continue;
    const standalone =
      e.ch === "5" && [1, 3, 4].includes(e.type) && !taps.has(key(e));
    if (!standalone && !(e.ch === "1" && [1, 2, 5, 6].includes(e.type)))
      continue;
    occupied.add(key(e));
    notes.push(marker(e, "tap"));
  }
  notes.sort((a, b) => a.t - b.t);
  if (!notes.length) throw Error("Empty chart");
  // Retain the beat phase while trimming long lead-ins in exercise-only playback.
  const firstBeat = events.reduce((min, e) => Math.min(min, e.beat), Infinity);
  const origin = Math.floor(firstBeat);
  const skillTimes = [...skillBeats].sort((a, b) => a - b).map(time);
  const shift = 2500 - Math.min(time(origin), skillTimes[0] ?? Infinity);
  let end = 0;
  for (const n of notes) {
    n.t += shift;
    if (n.path) {
      n.end += shift;
      for (const p of [...n.path, ...n.parts]) p.t += shift;
    }
    end = Math.max(end, n.end ?? n.t);
  }
  // Count in on the same tempo map as the notes, including changes before play.
  const beats = [],
    accents = [];
  const downbeats = new Set(bars.map(round));
  let start = origin;
  while (time(start - 1) + shift >= 0) start--;
  for (let b = start; time(b) + shift <= end + 500; b++) {
    beats.push(time(b) + shift);
    accents.push(downbeats.has(b));
  }
  return {
    level,
    bpm,
    notes,
    beats,
    accents,
    shift,
    skillTimes: skillTimes.map((t) => t + shift),
    duration: end + 1100,
  };
}

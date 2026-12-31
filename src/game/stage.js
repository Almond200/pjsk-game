import {
  gradeColors as colors,
  perfectStops,
  timingColors,
  timingLabel,
} from "./judgment.js";
import {
  playBounds,
  reference,
  judgmentWidth,
  laneIndex,
  travelTime,
} from "./options.js";
import { grades, position, widthAt } from "./engine.js";
const mint = "#6fe0be",
  pink = "#ff90b4",
  ice = "#e2eaff",
  amber = "#ffcf77";
// Anchor samples to the chart so clipping a moving ribbon never shifts
// its vertices. Include every turn, even when two bends are only ms apart.
export function ribbonTimes(n, start, end) {
  if (!n.path && (n.to == null || n.to === n.x)) return [start, end];
  const times = [start];
  const path = n.path ?? [n, { t: n.end }];
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1].t,
      b = path[i].t;
    if (a >= end) break;
    if (b <= start || b <= a) continue;
    const steps = Math.max(path[i - 1].curve ? 20 : 1, Math.ceil((b - a) / 16));
    const step = (b - a) / steps;
    for (
      let j = Math.max(1, Math.floor((start - a) / step) + 1);
      j < steps;
      j++
    ) {
      const t = a + j * step;
      if (t >= end) break;
      times.push(t);
    }
    if (b < end) times.push(b);
  }
  times.push(end);
  return times;
}
// Round each pair of edges by the same fraction so they stay aligned
// through width changes. Never move the head, tail or clipped endpoints.
export function ribbonEdge(ctx, edge, opposite, radius) {
  ctx.lineTo(...edge[0]);
  for (let i = 1; i < edge.length - 1; i++) {
    const [x, y] = edge[i];
    const inset = (j) => {
      const dx = edge[j][0] - x,
        dy = edge[j][1] - y;
      const span = Math.max(
        Math.abs(dx),
        Math.abs(dy),
        Math.abs(opposite[j][0] - opposite[i][0]),
      );
      const fraction = Math.min(0.48, radius / Math.max(1, span));
      return [x + dx * fraction, y + dy * fraction];
    };
    ctx.lineTo(...inset(i - 1));
    ctx.quadraticCurveTo(x, y, ...inset(i + 1));
  }
  ctx.lineTo(...edge.at(-1));
}

// Preserve some motion at the far end so rapid runs stay distinguishable.
// Continue past the pads without pinning overdue notes to the bottom.
export function laneDepth(progress) {
  return progress * (0.48 + 0.52 * progress);
}
// Perspective already narrows the lane. Scaling height by projected width
// a second time made one-lane notes almost disappear near the horizon.
export function noteHeight(size, depth, percent) {
  return Math.max(
    2.5,
    size * (percent / 100) * (0.22 + 0.61 * Math.max(0, Math.min(1, depth))),
  );
}

// One road bitmap per canvas. The WeakMap releases it with the playfield.
const roads = new WeakMap();
export function draw(
  ctx,
  run,
  time,
  settings,
  preview = false,
  resuming = false,
) {
  const travel = travelTime(settings);
  const full = settings.effects === "Standard" && !settings.lightweight;
  const glow = settings.effects !== "Off";
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  const frame = preview
    ? { width: w, height: h }
    : playBounds({ width: w, height: h }, settings);

  const relativeHeight = frame.height / h;
  const { hitLine } = reference;
  // Continue the road through the frame margins. A narrow vanishing point
  // leaves the top corners free for the HUD, even on a wide display.
  const horizon = 0.5 + (0.025 - 0.5) * relativeHeight;
  const farScale = 0.07;
  const unit =
      judgmentWidth(
        frame.width,
        frame.height,
        settings.fixedAspect,
        settings.laneWidth,
      ) / 12,
    size = Math.min(frame.height * 0.049, frame.width * 0.073);
  const point = (lane, ms) => {
    const q = Math.max(0, 1 - ms / travel);
    const z = laneDepth(q);
    return [
      w / 2 + (lane - 6) * unit * (farScale + (1 - farScale) * z),
      h * (horizon + (hitLine - horizon) * z),
    ];
  };
  function shape(points, color, stroke = 0) {
    ctx.beginPath();
    for (const [x, y] of points) ctx.lineTo(x, y);
    if (stroke) {
      ctx.lineWidth = stroke;
      ctx.strokeStyle = color;
      ctx.stroke();
    } else {
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();
    }
  }
  // A local halo replaces a blur pass for every bar and hold particle.
  function halo(width, height, color) {
    const extent = height * 1.15;
    const light = ctx.createLinearGradient(0, -extent, 0, extent);
    light.addColorStop(0, color + "00");
    light.addColorStop(0.5, color + "70");
    light.addColorStop(1, color + "00");
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.roundRect(
      -width / 2 - height * 0.1,
      -extent,
      width + height * 0.2,
      extent * 2,
      extent,
    );
    ctx.fill();
  }
  function label(str, x, y, px, color = ice) {
    ctx.textAlign = "center";
    ctx.font = "800 " + px + 'px "Nunito Variable", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  // The static scene sits behind the transparent gameplay layer. Erase
  // the road independently so approaching notes keep their contrast.
  if (!w || !h) return;
  function fadeTop(top, depth) {
    ctx.save();
    ctx.globalCompositeOperation = "destination-out";
    const mask = ctx.createLinearGradient(0, top, 0, top + depth);
    mask.addColorStop(0, "#000");
    mask.addColorStop(0.25, "rgba(0,0,0,0.86)");
    mask.addColorStop(0.75, "rgba(0,0,0,0.14)");
    mask.addColorStop(1, "transparent");
    ctx.fillStyle = mask;
    ctx.fillRect(0, top - 3, w, depth + 3);
    ctx.restore();
  }
  function strip(a, b, start, end, color) {
    shape(
      [point(a, start), point(b, start), point(b, end), point(a, end)],
      color,
    );
  }
  const target = ctx;
  const { canvas } = target;
  const roadCanvas = canvas.nextElementSibling?.classList.contains("road")
    ? canvas.nextElementSibling
    : null;
  const key = [
    canvas.width,
    canvas.height,
    w,
    h,
    unit,
    size,
    horizon,
    settings.lanes,
    glow,
    settings.cover,
  ].join("/");
  let cache = roads.get(canvas);
  if (cache?.key !== key) {
    const layer = roadCanvas ?? document.createElement("canvas");
    layer.width = canvas.width;
    layer.height = canvas.height;
    ctx = layer.getContext("2d");
    ctx.setTransform(target.getTransform());
    ctx.globalAlpha = settings.lanes / 100;
    // Extrapolate the same straight rails through the bottom of the viewport.
    const lower = (lane) => [
      w / 2 +
        (lane - 6) *
          unit *
          (1 + ((1 - farScale) * (1 - hitLine)) / (hitLine - horizon)),
      h,
    ];
    const road = ctx.createLinearGradient(0, horizon * h, 0, h);
    road.addColorStop(0, "#111528a8");
    road.addColorStop(hitLine, "#10132d94");
    road.addColorStop(1, "#141b3840");
    shape([point(0, travel), point(12, travel), lower(12), lower(0)], road);
    for (let i = 0; i <= 12; i++)
      shape(
        [point(i, travel), lower(i)],
        i % 3 ? "#ffffff14" : "#b4cafa48",
        i === 0 || i === 12 ? 3 : 1,
      );
    ctx.globalAlpha = 1;
    fadeTop(horizon * h, (hitLine - horizon) * h * 0.36);
    // Keep the twelve contact pads centered on the input line at every speed.
    const pad = travel * 0.029;
    if (glow) {
      const shine = ctx.createLinearGradient(
        0,
        h * hitLine - size * 1.15,
        0,
        h * hitLine + size * 1.15,
      );
      shine.addColorStop(0, "#499aff00");
      shine.addColorStop(0.5, "#9375ff64");
      shine.addColorStop(1, "#499aff00");
      strip(0, 12, 2 * pad, -2 * pad, shine);
    }
    strip(0, 12, pad, -pad, "#131930de");
    strip(0, 12, pad, pad * 0.85, "#c2d7ff");
    strip(0, 12, -pad * 0.85, -pad, "#a2b8ff");
    for (let lane = 1; lane < 12; lane++)
      shape(
        [point(lane, pad), point(lane, -pad)],
        "#c7ddffa6",
        Math.max(1, size * 0.075),
      );

    cache = { key, layer };
    roads.set(canvas, cache);
    ctx = target;
  }
  if (roadCanvas) {
    // Let the compositor retain the road. Only the transparent foreground moves.
    ctx.clearRect(0, 0, w, h);
  } else {
    ctx.save();
    ctx.resetTransform();
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(cache.layer, 0, 0);
    ctx.restore();
  }
  ctx.globalAlpha = settings.lanes / 100;
  const beat = 60000 / run.chart.bpm;
  function beatLine(t) {
    const dt = (t - time) / travel;
    if (dt < 0.029) return;
    ctx.globalAlpha = (settings.lanes / 100) * Math.min(1, (1 - dt) * 6);
    strip(0, 12, t - time, t - time - travel * 0.002, "#ffffff35");
  }
  const beats = run.chart.beats;
  if (beats) {
    let lo = 0,
      hi = beats.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (beats[mid] < time) lo = mid + 1;
      else hi = mid;
    }
    for (let i = lo; beats[i] <= time + travel; i++) beatLine(beats[i]);
  } else {
    for (let t = Math.ceil(time / beat) * beat; t < time + travel; t += beat)
      beatLine(t);
  }
  ctx.globalAlpha = 1;
  // Each active finger illuminates one lane, behind all notes.
  if (glow && settings.flashes) {
    const held = new Set([...run.hands.values()].map((p) => laneIndex(p.x)));
    const light = ctx.createLinearGradient(
      0,
      h * 0.24,
      0,
      h * (hitLine + 0.13),
    );
    light.addColorStop(0, "#5fafff00");
    light.addColorStop(0.83, "#72cfff96");
    light.addColorStop(0.87, "#8cffffda");
    light.addColorStop(1, "#63a1ff00");
    for (let i = 0; i < 12; i++) {
      const flash = Math.max(0, 1 - (time - run.pulses[i]) / 210);
      const strength = Math.max(flash, held.has(i) ? 0.56 : 0);
      if (!strength) continue;
      ctx.globalAlpha = Math.min(1, strength) * (full ? 1 : 0.55);
      strip(i, i + 1, travel, -travel * 0.12, light);
      strip(i, i + 1, travel * 0.009, -travel * 0.01, "#b6fffe");
    }
    ctx.globalAlpha = 1;
  }
  ctx.save();
  ctx.beginPath();
  const spawn = h * (horizon + relativeHeight * 0.005 * settings.cover);
  ctx.rect(0, spawn, w, h);
  ctx.clip();
  ctx.globalAlpha = settings.ribbon / 100;
  let fadeRibbon = false;
  for (let i = run.firstHold; i < run.holds.length; i++) {
    const n = run.holds[i];
    if (n.t - time > travel) break;
    if (time > n.end) continue;
    const a = Math.max(time, n.t),
      b = Math.min(time + travel, n.end);
    if (point(6, b - time)[1] < spawn + frame.height * 0.09) fadeRibbon = true;
    const width = widthAt(n, a);
    const critical = n.gold || n.parts?.[0]?.gold;
    const tint = critical ? amber : mint;
    const edge = (t, side) =>
      point(position(n, t) + (side * widthAt(n, t)) / 2, t - time);
    const times = ribbonTimes(n, a, b);
    const side = (sign) => times.map((t) => edge(t, sign));
    const left = side(-1),
      right = side(1);
    const radius = size * 0.38;
    ctx.beginPath();
    ribbonEdge(ctx, left, right, radius);
    right.reverse();
    left.reverse();
    ribbonEdge(ctx, right, left, radius);
    ctx.closePath();
    ctx.fillStyle = n.guide
      ? "#91bcff77"
      : critical
        ? "#ffcf59ac"
        : "#60dabb96";
    if (n.guide) ctx.globalAlpha = settings.guide / 100;
    ctx.fill();
    if (n.guide) {
      ctx.globalAlpha = settings.ribbon / 100;
      continue;
    }
    ctx.save();
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.lineWidth = Math.max(1.25, size * 0.045);
    ctx.strokeStyle = tint;
    for (const [edge, opposite] of [
      [left, right],
      [right, left],
    ]) {
      ctx.beginPath();
      ribbonEdge(ctx, edge, opposite, radius);
      ctx.stroke();
    }
    ctx.restore();
    if (a === time && glow) {
      const center = position(n, a);
      for (const finger of run.hands.values()) {
        if (Math.abs(finger.x - center) > width / 2 + 1) continue;
        const [x, y] = point(center, 0);
        ctx.save();
        ctx.globalAlpha = full ? 0.85 : 0.55;
        if (full) {
          ctx.save();
          ctx.translate(x, y);
          halo(width * unit, size, tint);
          ctx.restore();
        }
        ctx.fillStyle = tint;
        ctx.fillRect(
          x - width * unit * 0.48,
          y - size * 0.1,
          width * unit * 0.96,
          size * 0.2,
        );
        ctx.strokeStyle = tint;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(
          x,
          y,
          width * unit * 0.47,
          size * (0.23 + 0.05 * Math.cos(time / 65)),
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
        if (full)
          for (let j = 0; j < 6; j++) {
            const phase = (time / 420 + j / 6) % 1;
            ctx.globalAlpha = (1 - phase) * 0.9;
            const cx = x + Math.sin(j * 14) * width * unit * 0.4;
            const cy = y - phase * size * 1.7;
            shape(
              [
                [cx, cy],
                [cx, cy - size * 0.18],
              ],
              tint,
              2.5,
            );
          }
        ctx.restore();
        break;
      }
    }
    if (a === time)
      strip(
        position(n, a) - width / 2,
        position(n, a) + width / 2,
        travel * 0.009,
        -travel * 0.009,
        tint,
      );
  }
  ctx.globalAlpha = 1;
  // Ribbons can extend to the horizon for several seconds. Soften their
  // distant ends before drawing the brighter, faster-moving note caps.
  if (fadeRibbon && !settings.cover) fadeTop(spawn, frame.height * 0.09);
  let previous, previousOffset;
  for (let i = run.cursor; i < run.notes.length; i++) {
    const n = run.notes[i],
      dt = n.t - time;
    if (dt > travel) break;
    if (n.done) continue;
    const offset =
      n.kind === "trace" || n.kind === "tick" || n.kind === "head"
        ? Math.max(dt, 0)
        : dt;
    const [x, y] = point(n.x, offset),
      left = point(n.x - n.width / 2, offset)[0],
      width = 2 * (x - left);
    // A late note can still be judged, but should not fly across the
    // lower screen or leave a detached bar below the hit pads.
    const opacity = Math.min(1, 1 - (y - hitLine * h) / (size * 1.55));
    if (opacity <= 0) continue;
    ctx.globalAlpha = opacity;
    if (n.kind !== "tick") {
      if (previous && previous.t === n.t && settings.lines)
        shape([point(previous.x, previousOffset), [x, y]], "#c4d9ffba", 2);
      // SUS guide ribbons already encode the path. Proximity alone can
      // connect independent fingers or draw a shortcut across a bend.
      previous = n;
      previousOffset = offset;
    }
    const height = noteHeight(
      size,
      (y / h - horizon) / (hitLine - horizon),
      settings.size,
    );
    const k = Math.min(height * 1.15, width * 0.65);
    const color = n.gold
      ? amber
      : n.kind === "tap"
        ? ice
        : n.kind === "flick"
          ? pink
          : mint;
    ctx.save();
    ctx.translate(x, y);
    if (full && n.kind !== "tick")
      halo(width, n.kind === "trace" ? k * 0.55 : height, color);
    if (n.kind === "tick" || n.kind === "trace") {
      const r = k * (n.kind === "tick" ? 0.27 : 0.64);
      if (n.kind === "trace") {
        ctx.fillStyle = color;
        ctx.globalAlpha = settings.guide / 100;
        ctx.beginPath();
        ctx.roundRect(-width / 2, -r * 0.24, width, r * 0.48, r * 0.24);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      shape(
        [
          [0, -r],
          [r, 0],
          [0, r],
          [-r, 0],
        ],
        color,
      );
    } else {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(-width / 2, -height / 2, width, height, height * 0.23);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffffb0";
      if (settings.skin === "Glass")
        ctx.fillRect(
          -width * 0.46,
          -height * 0.34,
          width * 0.92,
          height * 0.17,
        );
      else {
        ctx.strokeStyle = "#152539";
        ctx.lineWidth = Math.max(1, k * 0.08);
        ctx.stroke();
        ctx.fillStyle = "#152539";
        ctx.fillRect(-width * 0.12, -k * 0.06, width * 0.24, k * 0.12);
      }
      if (n.kind === "flick") {
        ctx.translate(0, -k * 1.15);
        ctx.rotate(((n.dir || 0) * Math.PI) / 4);
        for (const dy of [0, 0.53])
          shape(
            [
              [-k * 0.62, k * dy],
              [0, k * (dy - 0.47)],
              [k * 0.62, k * dy],
            ],
            color,
            k * 0.22,
          );
      }
    }
    ctx.restore();
  }
  ctx.restore();
  // Only soften the leading edge of notes. A long fade costs reading
  // time at high speeds. Keep the covered part of the road intact.
  if (!settings.cover) fadeTop(spawn, frame.height * 0.018);
  if (glow)
    for (const e of run.effects) {
      if (e.g > 2) continue;
      const q = Math.max(0, (time - e.t) / 480);
      ctx.globalAlpha = Math.max(0, 1 - q);
      const [cx, cy] = point(e.x, 0);
      const tint = e.gold
        ? amber
        : e.kind === "flick"
          ? pink
          : e.kind === "tap"
            ? "#b4a5ff"
            : mint;
      // A short glow across the actual hit width, then an expanding diamond.
      if (full && q < 0.55 && e.kind !== "tick" && e.kind !== "trace") {
        ctx.save();
        ctx.globalAlpha = (1 - q / 0.55) ** 2;
        const half = (e.width * unit) / 2;
        const burst = ctx.createLinearGradient(0, cy - size * 2, 0, cy + size);
        burst.addColorStop(0, tint + "00");
        burst.addColorStop(0.65, tint);
        burst.addColorStop(0.7, "#ffffff");
        burst.addColorStop(1, tint + "00");
        shape(
          [
            [cx - half, cy + size],
            [cx - half * 0.78, cy - size * 2],
            [cx + half * 0.78, cy - size * 2],
            [cx + half, cy + size],
          ],
          burst,
        );
        const r = size * (0.6 + q * 3);
        shape(
          [
            [cx - r, cy],
            [cx, cy - r * 0.6],
            [cx + r, cy],
            [cx, cy + r * 0.6],
            [cx - r, cy],
          ],
          tint,
          2,
        );
        ctx.restore();
      }
      if (e.kind === "flick") {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(((e.dir || 0) * Math.PI) / 4);
        for (let i = 0; i < (full ? 3 : 1); i++) {
          const y = -size * (0.6 + i * 0.55 + 3.4 * Math.sqrt(q));
          shape(
            [
              [-size * 0.67, y],
              [0, y - size * 0.52],
              [size * 0.67, y],
            ],
            tint,
            Math.max(2, size * 0.15),
          );
        }
        ctx.restore();
        continue;
      }
      if (e.kind === "tick" || e.kind === "head" || e.kind === "release") {
        const r = size * (0.2 + q);
        shape(
          [
            [cx - r, cy],
            [cx, cy - r],
            [cx + r, cy],
            [cx, cy + r],
            [cx - r, cy],
          ],
          tint,
          2.5,
        );
        continue;
      }
      if (full && e.kind === "tap") {
        for (let j = -2; j <= 2; j++) {
          const dx = j * size * 0.45,
            dy = size * (1.8 - 0.3 * Math.abs(j));
          shape(
            [
              [cx + dx * q, cy - dy * q],
              [cx + dx * (q + 0.35), cy - dy * (q + 0.35)],
            ],
            ice,
            2,
          );
        }
      }
      if (e.kind === "trace") {
        const [x, y] = point(e.x, 0);
        const r = size * (0.4 + q * 1.25);
        for (const sign of [-1, 1])
          shape(
            [
              [x + sign * r * 0.5, y - r * 0.32],
              [x + sign * r, y],
              [x + sign * r * 0.5, y + r * 0.32],
            ],
            mint,
            3,
          );
        continue;
      }
      ctx.strokeStyle = colors[e.g];
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(...point(e.x, 0), size * (0.3 + q * 1.65), 0, Math.PI * 2);
      ctx.stroke();
    }
  ctx.globalAlpha = 1;
  const e = run.effects.at(-1);
  if (e && (!preview || e.g !== 4)) {
    const text = grades[e.g].toUpperCase();
    const age = Math.max(0, time - e.t);
    const animated = settings.judgmentMotion && full;
    const pop = animated ? 0.13 * Math.max(0, 1 - age / 115) : 0;
    const px = size * (1.2 + pop);
    ctx.save();
    if (animated) ctx.globalAlpha = Math.max(0, Math.min(1, (480 - age) / 120));
    ctx.textAlign = "center";
    ctx.font = "900 " + px + 'px "Nunito Variable", sans-serif';
    ctx.lineJoin = "round";
    ctx.lineWidth = Math.max(2, px * 0.14);
    ctx.strokeStyle = "#161633e0";
    const labelY =
      h * (hitLine - relativeHeight * (settings.fixedAspect ? 0.12 : 0.15));
    ctx.strokeText(text, w / 2, labelY);
    let fill = colors[e.g];
    if (e.g === 0) {
      const half = ctx.measureText(text).width / 2;
      fill = ctx.createLinearGradient(w / 2 - half, 0, w / 2 + half, 0);
      perfectStops.forEach((color, i) =>
        fill.addColorStop(i / (perfectStops.length - 1), color),
      );
    }
    ctx.fillStyle = fill;
    ctx.fillText(text, w / 2, labelY);
    ctx.restore();
  }
  const timing = settings.details && timingLabel(run.timing, time);
  if (timing) {
    const px = Math.min(w * 0.064, Math.max(13, size * 0.78));
    const x = w / 2,
      y = h * (hitLine - relativeHeight * (settings.fixedAspect ? 0.06 : 0.09));
    ctx.save();
    ctx.font = "900 " + px + 'px "Nunito Variable", sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const width = ctx.measureText(timing).width + px * 1.35;
    ctx.globalAlpha = Math.min(1, (480 - (time - run.timing.t)) / 90);
    ctx.fillStyle = "#0e1229ef";
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - px * 0.71, width, px * 1.42, px * 0.7);
    ctx.fill();
    ctx.fillStyle = timingColors[run.timing.kind];
    ctx.fillText(timing, x, y);
    ctx.restore();
  }
  if (!preview && !resuming && time < 2000)
    label(String(Math.ceil((2000 - time) / 500)), w / 2, h * 0.48, size * 2);
  if (run.combo && settings.combo && !preview) {
    const x = w * (settings.fixedAspect ? 0.85 : 0.886),
      y = h * 0.384;
    const pulse = full
      ? 0.18 * Math.max(0, 1 - (time - run.lastComboTime) / 135)
      : 0;
    const ap =
      settings.ap &&
      run.combo === run.counts[0] &&
      run.counts.slice(1).every((v) => v === 0);
    ctx.save();
    ctx.shadowColor = ap ? "#9aeaff" : "#090a18";
    ctx.shadowBlur = full ? size * 0.38 : 0;
    let numberColor = "white";
    if (ap) {
      numberColor = ctx.createLinearGradient(
        x - size * 1.3,
        y - size,
        x + size * 1.3,
        y + size,
      );
      perfectStops.forEach((color, i) =>
        numberColor.addColorStop(i / (perfectStops.length - 1), color),
      );
    }
    label("COMBO", x, y - size * 0.78, size * 0.56, ap ? mint : ice);
    label(
      String(run.combo),
      x,
      y + size * 0.83,
      Math.min(size * (1.78 + pulse), w * 0.075),
      numberColor,
    );
    ctx.restore();
  }
}

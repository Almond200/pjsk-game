import { grades, position } from "./engine.js";
const mint = "#6fe0be",
  pink = "#ff90b4",
  ice = "#e2eaff",
  amber = "#ffcf77";
const colors = [mint, ice, amber, pink, "#aaa9bf"];
export function draw(ctx, run, time) {
  const w = ctx.canvas.clientWidth,
    h = ctx.canvas.clientHeight;
  const unit = (w * 0.92) / 12,
    size = Math.min(h * 0.049, w * 0.073);
  const point = (lane, ms) => {
    const q = Math.max(0, Math.min(1.18, 1 - ms / 1550));
    const z = 0.29 * q + 0.71 * q * q;
    return [
      w / 2 + (lane - 6) * unit * (0.24 + 0.76 * z),
      h * (0.15 + 0.68 * z),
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
  function label(str, x, y, px, color = ice) {
    ctx.textAlign = "center";
    ctx.font = "800 " + px + 'px "Nunito Variable", sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#101420");
  sky.addColorStop(0.55, "#383455");
  sky.addColorStop(1, "#152539");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = "#ffffff55";
    ctx.fillRect(
      (w * ((i * 73) % 101)) / 101,
      (h * ((i * 31) % 103)) / 103,
      i % 3,
      2,
    );
  }
  function strip(a, b, start, end, color) {
    shape(
      [point(a, start), point(b, start), point(b, end), point(a, end)],
      color,
    );
  }
  strip(0, 12, 1550, -225, "#111528df");
  for (let i = 0; i <= 12; i++)
    shape(
      [point(i, 1550), point(i, -225)],
      i % 3 ? "#ffffff19" : "#b4cafa60",
      i === 0 || i === 12 ? 3 : 1,
    );
  const beat = 60000 / run.chart.bpm;
  for (let t = Math.ceil(time / beat) * beat; t < time + 1550; t += beat)
    strip(0, 12, t - time, t - time - 3, "#ffffff35");
  strip(0, 12, 4, -4, "#daedff");
  strip(0, 12, -12, -14, "#a2b8ff");
  for (let i = run.firstHold; i < run.holds.length; i++) {
    const n = run.holds[i];
    if (n.t - time > 1550) break;
    if (time > n.end) continue;
    const a = Math.max(time, n.t),
      b = Math.min(time + 1550, n.end);
    const edge = (t, side) =>
      point(position(n, t) + (side * n.width) / 2, t - time);
    // Project intermediate points too so slide markers stay on the ribbon.
    const segments =
      n.to != null && n.to !== n.x ? Math.max(1, Math.ceil((b - a) / 65)) : 1;
    const side = (sign) =>
      Array.from({ length: segments + 1 }, (_, i) =>
        edge(a + ((b - a) * i) / segments, sign),
      );
    const left = side(-1),
      right = side(1);
    shape([...left, ...right.reverse()], "#60dabb77");
    shape(left, mint, 2);
    shape(right, mint, 2);
    if (a === time)
      strip(
        position(n, a) - n.width / 2,
        position(n, a) + n.width / 2,
        6,
        -6,
        mint,
      );
  }
  for (let i = run.cursor; i < run.notes.length; i++) {
    const n = run.notes[i],
      dt = n.t - time;
    if (dt > 1550) break;
    if (n.done) continue;
    const offset = n.kind === "trace" ? Math.max(dt, 0) : dt;
    const [x, y] = point(n.x, offset),
      left = point(n.x - n.width / 2, offset)[0],
      width = 2 * (x - left);
    const k = Math.min(size, width * 0.26) * (0.42 + 0.58 * (y / h));
    const color = n.gold
      ? amber
      : n.kind === "tap"
        ? ice
        : n.kind === "flick"
          ? pink
          : mint;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = color;
    ctx.shadowBlur = k * 0.5;
    if (n.kind === "tick" || n.kind === "trace") {
      const r = k * (n.kind === "tick" ? 0.27 : 0.64);
      if (n.kind === "trace") {
        ctx.fillStyle = color;
        ctx.globalAlpha = 0.52;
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
      ctx.roundRect(-width / 2, -k * 0.27, width, k * 0.54, k * 0.12);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#ffffffb0";
      ctx.fillRect(-width * 0.46, -k * 0.18, width * 0.92, k * 0.1);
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
  for (const e of run.effects) {
    if (e.g > 2) continue;
    const q = (time - e.t) / 480;
    ctx.globalAlpha = Math.max(0, 1 - q);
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
  if (e) {
    label(grades[e.g].toUpperCase(), w / 2, h * 0.69, size * 1.2, colors[e.g]);
    label(e.detail, w / 2, h * 0.745, size * 0.62);
  }
  if (time < 2000)
    label(String(Math.ceil((2000 - time) / 500)), w / 2, h * 0.48, size * 2);
  if (run.combo) label(run.combo + " ×", w / 2, h * 0.32, size * 1.1);
}

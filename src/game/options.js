// label, initial value, then numeric bounds and step or an option list.
export const groups = {
  Play: {
    speed: ["Note speed", 8, 1, 12, 0.01],
    offset: ["Timing offset", 0, -200, 200, 1, "ms"],
    cover: ["Lane cover", 0, 0, 100, 1, "%"],
    sensitivity: ["Flick sensitivity", 100, 50, 180, 5, "%"],
    mirror: ["Mirror chart", false],
    lines: ["Simultaneous note lines", true],
    check: ["Confirm settings before play", false],
    orientation: ["Lock orientation in fullscreen", false],
  },
  Display: {
    screenSize: ["Screen size", 100, 50, 100, 5, "%"],
    keepMotion: ["Keep scroll speed when resizing", false],
    details: ["Early / Late / Wrong flick direction", true],
    skin: ["Note style", "Glass", ["Glass", "Solid"]],
    effects: ["Hit effects", "Standard", ["Standard", "Subtle", "Off"]],
    brightness: ["Background brightness", 80, 50, 100, 10, "%"],
    lanes: ["Lane opacity", 90, 0, 100, 10, "%"],
    ribbon: ["Hold opacity", 85, 0, 100, 5, "%"],
    guide: ["Trace guide opacity", 60, 10, 100, 5, "%"],
    size: ["Note thickness", 110, 70, 160, 5, "%"],
    refresh: ["Frame rate", "Device", ["Device", "60 FPS"]],
    lightweight: ["Lightweight graphics", false],
    skills: ["Skill display", true],
    ap: ["All Perfect highlight", true],
  },
  Audio: {
    master: ["Master volume", 80, 0, 100, 1, "%"],
    beatSound: ["Beat sound", "Pulse", ["Pulse", "Click"]],
    beat: ["Beat volume", 55, 0, 100, 1, "%"],
    hits: ["Note sounds", 85, 0, 100, 1, "%"],
    empty: ["Empty taps", 55, 0, 100, 1, "%"],
    menu: ["Menu sounds", 25, 0, 100, 1, "%"],
    tapSound: ["Tap sound", "Crisp", ["Crisp", "Soft"]],
    flickSound: ["Flick sound", "Crisp", ["Crisp", "Soft"]],
    holdSound: ["Hold sound", "Soft", ["Crisp", "Soft"]],
    traceSound: ["Trace sound", "Crisp", ["Crisp", "Soft"]],
    haptic: ["Hit vibration", false],
  },
};
export function options(saved = {}) {
  const result = {};
  for (const fields of Object.values(groups))
    for (const [key, [, initial, min, max]] of Object.entries(fields)) {
      const value = saved?.[key];
      const valid = Array.isArray(min)
        ? min.includes(value)
        : typeof initial === "number"
          ? Number.isFinite(value) && value >= min && value <= max
          : typeof value === "boolean";
      result[key] = valid ? value : initial;
    }
  return result;
}
// Resizing scales the projected lane in CSS. Scaling the approach time by the
// same fraction keeps the velocity at each lane position constant in pixels/s.
export function travelTime({ speed, screenSize, keepMotion }) {
  const fullSizeMs = 1550 * Math.pow(0.78, speed - 8);
  return keepMotion ? fullSizeMs * (screenSize / 100) : fullSizeMs;
}
export function prepareChart(chart, settings) {
  if (!settings.mirror) return chart;
  const flip = (p) =>
    p.x == null ? p : { ...p, x: 12 - p.x, ...(p.dir ? { dir: -p.dir } : {}) };
  return {
    ...chart,
    notes: chart.notes.map((n) => ({
      ...flip(n),
      ...(n.path ? { path: n.path.map(flip), parts: n.parts.map(flip) } : {}),
      ...(n.to != null ? { to: 12 - n.to } : {}),
    })),
  };
}
export const laneIndex = (x) => Math.min(11, Math.max(0, Math.floor(x)));
export function recordLane(run, id, x, t) {
  const lane = laneIndex(x);
  const last = run.hands.get(id);
  if (!last || laneIndex(last.x) !== lane) run.pulses[lane] = t;
}

// The judgment line occupies 92% of the visible canvas, centered in its frame.
export function touchLane(clientX, rect) {
  return 6 + (12 * ((clientX - rect.left) / rect.width - 0.5)) / 0.92;
}

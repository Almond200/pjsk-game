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
    fixedAspect: ["Fix aspect ratio", false],
    details: ["Early / Late / Wrong flick direction", true],
    skin: ["Note style", "Glass", ["Glass", "Solid"]],
    effects: ["Hit effects", "Standard", ["Standard", "Subtle", "Off"]],
    scenery: ["Night skyline", true],
    brightness: ["Background brightness", 80, 50, 100, 10, "%"],
    lanes: ["Lane opacity", 90, 0, 100, 10, "%"],
    ribbon: ["Hold opacity", 85, 0, 100, 5, "%"],
    guide: ["Trace guide opacity", 60, 10, 100, 5, "%"],
    size: ["Note thickness", 110, 70, 160, 5, "%"],
    refresh: ["Frame rate", "Device", ["Device", "60 FPS"]],
    lightweight: ["Lightweight graphics", false],
    scoreGain: ["Show score gains", true],
    combo: ["Show combo", true],
    flashes: ["Touch lane lights", true],
    judgmentMotion: ["Judgment animation", true],
    skills: ["Skill display", true],
    ap: ["All Perfect highlight", true],
  },
  Audio: {
    master: ["Master volume", 80, 0, 100, 1, "%"],
    recordings: ["Play available recordings", true],
    music: ["Music volume", 75, 0, 100, 1, "%"],
    background: ["Menu music", 40, 0, 100, 1, "%"],
    previews: ["Loop song previews", true],
    previewVolume: ["Preview volume", 62, 0, 100, 1, "%"],
    beatSound: ["Beat sound", "Pulse", ["Pulse", "Click"]],
    beat: ["Beat volume", 55, 0, 100, 1, "%"],
    cues: ["Countdown and skill cues", 55, 0, 100, 1, "%"],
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
// Approximate visible frames at 60 fps with no cover, speeds 1 through 12.
// Community measurements: https://note.com/nurumayuuu_/n/n0f910506a55b
const frames = [240, 214, 189, 165, 142, 120, 98, 79, 61, 45, 30, 22];
export function travelTime({ speed }) {
  const i = Math.min(Math.floor(speed) - 1, frames.length - 2);
  const fraction = speed - (i + 1);
  return ((frames[i] + fraction * (frames[i + 1] - frames[i])) * 1000) / 60;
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

// Limit horizontal stretch on wide displays. Use the same proportions
// for unscaled canvas drawing and the scaled pointer bounding rectangle.
// Measurements in the supplied 1322 × 952 landscape reference, centered
// to remove the slight tilt of the photographed screen.
export const reference = {
  // Anchor to the viewport even when the playable area shrinks.
  hitLine: 0.8,
  width: 1030 / 1322,
};
// Scale the playable area, never the canvas that draws its surroundings.
export function playBounds(rect, settings) {
  const scale = settings.screenSize / 100;
  const aspect = 1322 / 952;
  const width =
    scale *
    (settings.fixedAspect
      ? Math.min(rect.width, rect.height * aspect)
      : rect.width);
  const height =
    scale *
    (settings.fixedAspect
      ? Math.min(rect.height, rect.width / aspect)
      : rect.height);
  return { width, height, left: (rect.left ?? 0) + (rect.width - width) / 2 };
}
export function judgmentWidth(width, height, fixedAspect = false) {
  if (fixedAspect) return width * reference.width;
  return Math.min(width * 0.82, height * 1.24);
}
export function touchLane(clientX, rect, fixedAspect = false) {
  const dx = clientX - rect.left - rect.width / 2;
  return 6 + (12 * dx) / judgmentWidth(rect.width, rect.height, fixedAspect);
}

export function setBackdrop(element, settings) {
  element.classList.toggle("plain", !settings.scenery);
  element.style.setProperty("--shade", 1 - settings.brightness / 100);
}

// Carry fractional refresh intervals forward, e.g. 90 Hz needs alternating
// one- and two-frame gaps. Drop the backlog after a long stall.
export function frameDeadline(now, due) {
  const interval = 1000 / 60;
  if (now < due - 1) return null;
  return (now - due >= interval ? now : due) + interval;
}

// Bound supersampling on high-density tablets. Keep CSS-space input and HUD
// independent of the backing store and retain at least one pixel per CSS px.
export function renderScale(width, height, dpr, lightweight) {
  if (lightweight) return 1;
  return Math.max(1, Math.min(2, dpr, Math.sqrt(2500000 / (width * height))));
}

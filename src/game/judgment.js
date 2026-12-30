// Brightened for contrast against the dark lane and results backgrounds.
export const gradeColors = [
  "#c6acff",
  "#f18cff",
  "#65caff",
  "#72e6ab",
  "#bcc1d1",
];
export const perfectStops = [
  "#ffe994",
  "#ffb5ea",
  "#c4afff",
  "#8cedff",
  "#afffd6",
];
export const timingColors = {
  Early: "#67bdff",
  Late: "#ff758a",
  Flick: "#ffdf63",
};

export function timingFor(grade, error, wrong) {
  if (grade === 0 || grade === 4) return null;
  if (wrong) return "Flick";
  return error < 0 ? "Early" : "Late";
}

// A simultaneous Perfect or an automatic hold tick must not clear feedback.
export function timingLabel(timing, now) {
  if (!timing || now - timing.t >= 480) return "";
  if (timing.kind === "Flick") return "WRONG DIRECTION";
  const ms = Math.round(timing.error);
  return timing.kind.toUpperCase() + " " + (ms > 0 ? "+" : "") + ms + " ms";
}

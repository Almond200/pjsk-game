import {
  options,
  groups,
  prepareChart,
  touchLane,
  setBackdrop,
  travelTime,
} from "./game/options.js";
import { sound } from "./game/sound.js";
import { Run } from "./game/engine.js";
import { draw } from "./game/stage.js";
import "./settings.css";

export function setupOptions(prefs) {
  let saved;
  try {
    saved = JSON.parse(prefs.gameSettings);
  } catch {}
  const settings = options(saved);
  const panel = document.createElement("dialog");
  panel.id = "options";
  panel.setAttribute("aria-label", "Show settings");
  panel.innerHTML = `<div class="optHead"><h2>Show settings</h2><button id="done">Done</button></div>
 <div class="optTabs">${Object.keys(groups)
   .map((tab) => `<button data-tab="${tab}">${tab}</button>`)
   .join("")}</div>
 <div class="optBody"><div class="audition">
 <div class="previewFrame"><canvas aria-label="Practice tapping notes"></canvas></div>
 <div id="latency" aria-live="polite">Tap at the line to check timing</div>
 <button id="listen">Enable preview clicks</button>
 <p>Positive offset delays notes relative to clicks. If taps read late, increase the offset.</p>
 </div><div id="fields"></div></div>
 <div class="optFoot"><button id="reset">Reset defaults</button><span>Saved on this device</span></div>`;
  document.body.append(panel);
  const get = (s) => panel.querySelector(s);
  const canvas = get("canvas"),
    ctx = canvas.getContext("2d");
  const fields = get("#fields");
  let tab = "Play",
    frame,
    start,
    run,
    tick,
    listen = false;
  const beat = 600;
  const chart = {
    level: 5,
    bpm: 100,
    notes: Array.from({ length: 110 }, (_, i) => ({
      t: (i + 2) * beat,
      kind: "tap",
      x: 3 + (i % 3) * 3,
      width: 3,
    })),
  };
  function sizePreview() {
    setBackdrop(canvas, settings);
    canvas.parentElement.classList.toggle("fixed-aspect", settings.fixedAspect);
    canvas.style.setProperty("--preview-size", settings.screenSize + "%");
  }
  function resetPreview() {
    sizePreview();
    run = new Run(prepareChart(chart, settings));
    run.onHit = (kind) => sound.play(kind, settings);
    start = performance.now();
    tick = beat * 2;
    get("#latency").textContent = "Tap at the line to check timing";
  }
  function preview() {
    if (!panel.open) return;
    if (performance.now() - start > 60000) resetPreview();
    const t = performance.now() - start;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (canvas.width !== w * 2 || canvas.height !== h * 2) {
      canvas.width = w * 2;
      canvas.height = h * 2;
      ctx.setTransform(2, 0, 0, 2, 0, 0);
    }
    if (t >= tick - 90) {
      if (listen && t <= tick + 20)
        sound.play("beat", settings, Math.max(0, tick - t));
      tick += beat;
    }
    run.advance(t - settings.offset);
    draw(ctx, run, t - settings.offset, settings, true);
    frame = requestAnimationFrame(preview);
  }
  for (const action of ["down", "move", "up", "cancel"])
    canvas.addEventListener("pointer" + action, (e) => {
      e.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const t = performance.now() - start - settings.offset;
      if (action === "down") {
        canvas.setPointerCapture(e.pointerId);
        const delta = Math.round(t - Math.max(2, Math.round(t / beat)) * beat);
        get("#latency").textContent =
          t < beat * 1.5
            ? "Wait for the first note"
            : Math.abs(delta) < 5
              ? "On time"
              : Math.abs(delta) + " ms " + (delta > 0 ? "late" : "early");
      }
      run.input(
        action,
        e.pointerId,
        t,
        touchLane(e.clientX, rect, settings.fixedAspect, settings.laneWidth),
        e.clientX,
        e.clientY,
      );
    });
  function save() {
    try {
      prefs.gameSettings = JSON.stringify(settings);
    } catch {
      get(".optFoot span").textContent = "Session only";
    }
  }
  function display(key) {
    const [label, , min, max, step] = groups[tab][key];
    const v = settings[key];
    const id = "opt-" + key;
    if (Array.isArray(min))
      return `<label for="${id}">${label}</label><select id="${id}" data-key="${key}">${min.map((x) => `<option ${v === x ? "selected" : ""}>${x}</option>`).join("")}</select>`;
    if (typeof v === "boolean")
      return `<label for="${id}">${label}</label><input id="${id}" type="checkbox" role="switch" data-key="${key}" ${v ? "checked" : ""}>`;
    const steps = key === "speed" ? 10 : 1;
    const extra =
      key === "speed"
        ? `<div class="speed-presets">${[6, 8, 10, 11, 12].map((v) => `<button data-speed="${v}" aria-label="Set note speed to ${v}">${v}</button>`).join("")}</div>`
        : "";
    const info =
      key === "speed" || key === "screenSize"
        ? '<div id="travel-info"></div>'
        : "";
    return `<label for="${id}">${label}</label><output for="${id}">${format(key)}</output><div class="adjust"><button data-delta="-${steps}" aria-label="Decrease ${label}">−</button><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" data-key="${key}" value="${v}"><button data-delta="${steps}" aria-label="Increase ${label}">+</button></div>${extra}${info}`;
  }
  function updateSpeedInfo() {
    const info = get("#travel-info");
    if (!info) return;
    info.textContent =
      "Lane travel · " +
      Math.round(travelTime(settings)) +
      " ms · " +
      (tab === "Play" ? "±0.10 per tap" : "Speed " + settings.speed.toFixed(2));
    for (const b of fields.querySelectorAll("[data-speed]"))
      b.setAttribute(
        "aria-pressed",
        Number(b.dataset.speed) === settings.speed,
      );
  }
  function format(key) {
    const [, , , , step, unit = ""] = groups[tab][key];
    return settings[key].toFixed(step === 0.01 ? 2 : 0) + unit;
  }
  function showTab(next) {
    tab = next;
    for (const button of panel.querySelectorAll("[data-tab]"))
      button.setAttribute("aria-pressed", button.dataset.tab === tab);
    const keys = Object.keys(groups[tab]).filter(
      (k) =>
        (k !== "haptic" || navigator.vibrate) &&
        (k !== "orientation" || screen.orientation?.lock),
    );
    fields.innerHTML = keys
      .map((key) => '<div class="optRow">' + display(key) + "</div>")
      .join("");
    updateSpeedInfo();
    fields.scrollTop = 0;
  }
  fields.oninput = (e) => {
    const input = e.target,
      key = input.dataset.key;
    if (!key) return;
    settings[key] =
      input.type === "checkbox"
        ? input.checked
        : input.type === "range"
          ? input.valueAsNumber
          : input.value;
    if (input.type === "range")
      input.closest(".optRow").querySelector("output").textContent =
        format(key);
    if (["speed", "screenSize"].includes(key)) updateSpeedInfo();
    if (key === "mirror") resetPreview();
    if (["screenSize", "fixedAspect", "brightness", "scenery"].includes(key))
      sizePreview();
    if (key === "haptic" && settings.haptic) navigator.vibrate?.(8);
    save();
  };
  fields.onchange = (e) => {
    const key = e.target.dataset.key;
    if (tab !== "Audio") return;
    const family = key.replace("Sound", "");
    const kind =
      { hold: "head", hits: "tap", master: "tap", cues: "countdown" }[family] ||
      family;
    if (
      ![
        "haptic",
        "previews",
        "background",
        "previewVolume",
        "recordings",
      ].includes(key)
    )
      sound.play(kind, settings);
  };
  panel.onclick = (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.dataset.tab) showTab(b.dataset.tab);
    if (b.dataset.delta || b.dataset.speed) {
      const range = b.closest(".optRow").querySelector("input");
      if (b.dataset.speed) range.value = b.dataset.speed;
      else range.stepUp(Number(b.dataset.delta));
      range.dispatchEvent(new Event("input", { bubbles: true }));
      range.dispatchEvent(new Event("change", { bubbles: true }));
    }
    if (b.id === "done") panel.close();
    if (b.id === "listen") {
      listen = !listen;
      b.textContent = listen ? "Mute preview clicks" : "Enable preview clicks";
    }
    if (b.id === "reset") {
      Object.assign(settings, options());
      panel.dispatchEvent(new Event("input"));
      save();
      showTab(tab);
      resetPreview();
    }
  };
  panel.onclose = () => {
    cancelAnimationFrame(frame);
    listen = false;
    get("#listen").textContent = "Enable preview clicks";
  };
  document.querySelector("#settings").onclick = () => {
    sound.unlock();
    panel.showModal();
    showTab("Play");
    resetPreview();
    preview();
  };
  document.addEventListener("click", (e) => {
    if (e.target.closest("button") && !e.target.closest("#play,#fields")) {
      sound.unlock();
      sound.play("menu", settings);
    }
  });
  return settings;
}

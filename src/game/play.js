import { Run, grades } from "./engine.js";
import { draw } from "./stage.js";
import "./play.css";

export function play(chart) {
  const root = document.createElement("div");
  root.id = "play";
  root.innerHTML = `<canvas aria-label="Touch rhythm lanes"></canvas>
 <div class="hud"><div>Score <b id="points"></b></div><div>Life <b id="life"></b><meter min="0" max="2000"></meter></div><button aria-label="Pause"><span class="pause-icon"></span></button></div>
 <progress max="${chart.duration}"></progress><div class="sheet"></div>`;
  const library = document.querySelectorAll("body > header,body > main");
  for (const el of library) el.inert = true;
  document.body.append(root);
  const find = (s) => root.querySelector(s);
  const canvas = find("canvas"),
    ctx = canvas.getContext("2d"),
    sheet = find(".sheet");
  const controller = new AbortController();
  const opts = { signal: controller.signal };
  let run,
    frame,
    start,
    elapsed,
    audio,
    active = false;
  function resize() {
    const dpr = Math.min(devicePixelRatio, 2);
    canvas.width = canvas.clientWidth * dpr;
    canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (run) draw(ctx, run, elapsed);
  }
  resize();
  window.addEventListener("resize", resize, opts);
  function stop() {
    active = false;
    cancelAnimationFrame(frame);
    run?.hands.clear();
    audio?.close();
    audio = null;
  }
  function leave() {
    stop();
    controller.abort();
    root.remove();
    for (const el of library) el.inert = false;
  }
  function menu(title, body, resume = false) {
    stop();
    sheet.hidden = false;
    sheet.innerHTML = `<div><h2>${title}</h2>${body}<div class="actions"><button>Exit</button>${resume ? '<button id="resume">Resume</button>' : ""}<button id="restart">${resume ? "Retry" : run ? "Play again" : "Start"}</button></div></div>`;
    find(".actions button").onclick = leave;
    find("#restart").onclick = () => {
      run = new Run(chart);
      elapsed = 0;
      begin();
    };
    if (resume) find("#resume").onclick = begin;
  }
  function pause() {
    if (active)
      menu("Paused", "<p>Touch a held lane again when you resume.</p>", true);
  }
  function finish() {
    const title = !run.life
      ? "Practice complete"
      : run.counts[0] === run.notes.length
        ? "All perfect"
        : run.best === run.notes.length
          ? "Full combo"
          : "Complete";
    menu(
      title,
      "<p>" +
        run.score.toLocaleString() +
        " points · Best combo " +
        run.best +
        "</p>" +
        grades
          .map(
            (g, i) =>
              '<div class="result">' + g + "<b>" + run.counts[i] + "</b></div>",
          )
          .join(""),
    );
  }
  function step() {
    elapsed = performance.now() - start;
    run.advance(elapsed);
    draw(ctx, run, elapsed);
    find("#points").textContent = String(run.score).padStart(7, "0");
    find("#life").textContent = run.life;
    find("meter").value = run.life;
    find("progress").value = elapsed;
    if (elapsed >= chart.duration) finish();
    else frame = requestAnimationFrame(step);
  }
  function begin() {
    active = true;
    sheet.hidden = true;
    // Schedule short unpitched timing clicks independently of frame rate.
    if (window.AudioContext) {
      try {
        audio = new AudioContext();
        audio.resume().catch(() => {});
        const buffer = audio.createBuffer(
          1,
          Math.floor(audio.sampleRate * 0.028),
          audio.sampleRate,
        );
        const samples = buffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++)
          samples[i] =
            (Math.random() * 2 - 1) *
            0.22 *
            Math.exp((-7 * i) / samples.length);
        const beat = 60000 / chart.bpm;
        const base = audio.currentTime;
        for (
          let t = Math.ceil(elapsed / beat) * beat;
          t < chart.duration;
          t += beat
        ) {
          const click = audio.createBufferSource();
          click.buffer = buffer;
          click.connect(audio.destination);
          click.start(base + (t - elapsed) / 1000);
        }
      } catch {
        /* silent play on devices without Web Audio */
      }
    }
    start = performance.now() - elapsed;
    step();
  }
  find(".hud button").onclick = pause;
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) pause();
    },
    opts,
  );
  window.addEventListener("blur", pause, opts);
  window.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") active ? pause() : leave();
    },
    opts,
  );
  for (const action of ["down", "move", "up", "cancel"]) {
    canvas.addEventListener(
      "pointer" + action,
      (e) => {
        if (!active) return;
        e.preventDefault();
        if (action === "down") canvas.setPointerCapture(e.pointerId);
        const w = canvas.clientWidth;
        const samples = action === "move" && e.getCoalescedEvents?.();
        for (const event of samples?.length ? samples : [e]) {
          const t = event.timeStamp - start;
          run.input(
            action,
            e.pointerId,
            Math.abs(t - elapsed) < 250 ? t : performance.now() - start,
            6 + ((event.clientX / w - 0.5) * 12) / 0.92,
            event.clientX,
            event.clientY,
            Math.max(9, Math.min(18, w * 0.018)),
          );
        }
      },
      opts,
    );
  }
  menu(
    "Test · Expert",
    "<p>25 seconds · 120 BPM · Timing clicks</p><p>Tap white bars at the line. Swipe pink arrows without lifting first. Follow mint ribbons and release at the end, or flick an arrow. Keep touching through diamonds. The gold tap restores 200 life.</p>",
  );
}

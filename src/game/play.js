import { skillDetails } from "./team.js";
import { scorePanel, scoreRank, scoreLimit } from "./score.js";
import { gradeColors, perfectStops, timingColors } from "./judgment.js";
import {
  frameDeadline,
  frameMonitor,
  renderScale,
  playBounds,
  prepareChart,
  touchLane,
  setBackdrop,
} from "./options.js";
import { sound } from "./sound.js";
import { Run, grades } from "./engine.js";
import { draw } from "./stage.js";
import "./play.css";

export function play(original, show) {
  // Temporary performance changes are scoped to this play session.
  const settings = { ...show.settings };
  let monitor, bounds;
  const chart = show.saved ? null : prepareChart(original, settings);
  const beat = chart ? 60000 / chart.bpm : 0;
  const scheduled = new Set();
  let beatIndex = 0;
  let nextBeat = 0,
    nextFrame = -Infinity;
  if (
    settings.orientation &&
    document.fullscreenElement &&
    screen.orientation?.lock
  )
    screen.orientation.lock(screen.orientation.type).catch(() => {});

  const endTime = chart ? chart.duration + 1500 : 1;
  const root = document.createElement("div");
  root.id = "play";
  setBackdrop(root, settings);
  root.innerHTML = `<div class="playfield"><canvas aria-label="Touch rhythm lanes"></canvas><canvas class="road" aria-hidden="true"></canvas>
 <div class="hud"><div class="scorePanel">
   <span class="scoreBadge"></span>
   <div class="scoreBar" role="meter" aria-label="Score" aria-valuemin="0" aria-valuemax="${scoreLimit}"><i class="scoreFill"></i></div>
   <div class="scoreValue">Score <b id="points"></b><span class="scoreGain"></span></div>
 </div><div id="skill" hidden><div class="skillTitle"><span class="skillSlot"></span><strong></strong></div><div class="skillDetail"></div></div><div>Life <b id="life"></b><meter aria-label="Life" min="0" max="1000" value="1000"></meter></div><button aria-label="Pause"><span class="pause-icon"></span></button></div>
 <progress max="${endTime}"></progress><div class="outro" hidden></div></div><div class="sheet"></div>`;
  const library = document.querySelectorAll("body > header,body > main");
  for (const el of library) el.inert = true;
  document.body.append(root);
  const find = (s) => root.querySelector(s);
  const canvas = find("canvas"),
    ctx = canvas.getContext("2d"),
    sheet = find(".sheet");
  const updateScore = scorePanel(root, settings),
    life = find("#life"),
    meter = find("meter"),
    skillLabel = find("#skill"),
    progress = find("progress"),
    outro = find(".outro");
  const controller = new AbortController();
  const opts = { signal: controller.signal };
  let currentSkill,
    currentBonus,
    introTimer,
    run,
    frame,
    start,
    elapsed,
    musicTime,
    active = false;
  function resize(redraw = true) {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    bounds = playBounds(canvas.getBoundingClientRect(), settings);
    const dpr = renderScale(w, h, devicePixelRatio, settings.lightweight);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(canvas.width / w, 0, 0, canvas.height / h, 0, 0);
    if (run && redraw)
      draw(
        ctx,
        run,
        elapsed - settings.offset,
        settings,
        false,
        sheet.classList.contains("countdown"),
      );
  }
  resize();
  window.addEventListener("resize", resize, opts);
  function stop() {
    active = false;
    clearTimeout(introTimer);
    cancelAnimationFrame(frame);
    run?.hands.clear();
    for (const source of scheduled) source.stop();
    scheduled.clear();
  }
  function dispose() {
    stop();
    if (settings.orientation) screen.orientation?.unlock?.();
    controller.abort();
    root.remove();
    for (const el of library) el.inert = false;
  }
  function identify() {
    find(".track").textContent = show.title;
    find(".artist").textContent = show.artist;
  }
  function updateLife() {
    if (life.textContent === String(run.life)) return;
    life.textContent = String(run.life);
    life.parentElement.classList.toggle("lowLife", run.life <= 300);
    meter.value = Math.min(meter.max, run.life);
    meter.setAttribute("aria-valuetext", run.life + " life");
  }
  function intro() {
    stop();
    show.onLoading();
    outro.hidden = true;
    run = new Run(chart, show.team);
    updateLife();
    updateScore(0, 0);
    progress.value = 0;
    skillLabel.hidden = true;
    run.onHit = (kind, gold) => {
      if (gold) sound.play("critical", settings);
      sound.play(kind, settings);
      if (settings.haptic && kind !== "empty" && kind !== "tick")
        navigator.vibrate?.(8);
    };
    elapsed = 0;
    sheet.className = "sheet intro";
    sheet.hidden = false;
    sheet.innerHTML = `<div><div class="sleeve">${show.jacket}<strong>${show.difficulty} · ${show.level}</strong></div>
    <div class="credit"><small>NOW PLAYING</small><h2 class="track"></h2><div class="artist"></div><p>${chart.bpm} BPM &nbsp; / &nbsp; ${run.notes.length} notes · ${show.track ? "Music" : "Practice beat"}</p></div></div>`;
    identify();
    // Unlock sound during the initiating tap, before the visual transition.
    sound.prepare(settings);
    introTimer = setTimeout(begin, 2350);
  }
  function pause() {
    if (!active && !sheet.matches(".intro, .countdown")) return;
    stop();
    show.onPlaying();
    sheet.className = "sheet";
    sheet.hidden = false;
    sheet.innerHTML =
      '<div><h2>Paused</h2><p>Place your fingers back on holds during the countdown.</p><div class="actions"><button>Exit</button><button id="restart">Retry</button><button id="resume">Resume</button></div></div>';
    find(".actions button").onclick = show.exit;
    find("#restart").onclick = intro;
    find("#resume").onclick = countdown;
  }
  function countdown() {
    sound.unlock();
    sheet.className = "sheet countdown";
    sheet.innerHTML = '<strong role="status"></strong>';
    const label = sheet.firstElementChild;
    // The chart clock is frozen. Retire old feedback before the count-in.
    run.effects.length = 0;
    run.timing = null;
    run.pulses.fill(-Infinity);
    draw(ctx, run, elapsed - settings.offset, settings, false, true);
    function count(value) {
      if (!value) return begin();
      label.textContent = value;
      sound.play("countdown", settings);
      if (
        settings.effects === "Standard" &&
        !settings.lightweight &&
        !matchMedia("(prefers-reduced-motion: reduce)").matches
      )
        label.animate(
          [
            { transform: "scale(1.14)", opacity: 0.55 },
            { transform: "scale(1)", opacity: 1 },
          ],
          { duration: 180, easing: "ease-out" },
        );
      introTimer = setTimeout(() => count(value - 1), 1000);
    }
    count(3);
  }
  function outcome(data = run, total = run.notes.length) {
    return !data.life
      ? "Practice complete"
      : data.counts[0] === total
        ? "All perfect"
        : data.best === total
          ? "Full combo"
          : "Show clear";
  }
  function finish() {
    stop();
    const key = "best:" + show.key;
    const previous = Number(show.prefs[key]) || 0;
    if (run.score > previous)
      try {
        show.prefs[key] = String(run.score);
      } catch {}
    const { score, life, best, counts, early, late, wrongFlicks } = run;
    const result = {
      score,
      life,
      best,
      counts,
      early,
      late,
      wrongFlicks,
      total: run.notes.length,
      previous,
    };
    show.complete(result);
    summary(result);
  }
  function summary(result) {
    const { previous } = result;
    find(".playfield").hidden = true;
    const status = outcome(result, result.total);
    const accuracy =
      (result.counts[0] + 0.7 * result.counts[1] + 0.5 * result.counts[2]) /
      result.total;
    const rank = scoreRank(result.score);
    sheet.hidden = false;
    const timed = result.early + result.late;
    const split = timed ? (100 * result.early) / timed : 0;
    sheet.className = "sheet summary";
    sheet.innerHTML = `<div>
     <div class="songResult">${show.jacket}<div><small>${show.difficulty} · LV. ${show.level}</small><h2 class="track"></h2><div class="artist"></div></div></div>
     <div class="total"><small>${status}</small><h2>${result.score.toLocaleString()}</h2>
     <div>${result.score > previous ? "New best" : "Best · " + previous.toLocaleString()}</div>
     <div class="rank">${rank}</div></div>
     <div class="details" style="--perfect:linear-gradient(105deg,${perfectStops.join(",")})">
       ${grades.map((g, i) => `<div class="result" style="color:${gradeColors[i]}"><span>${g}</span><b>${result.counts[i]}</b></div>`).join("")}
       <div class="timing"><span style="color:${timingColors.Early}">Early ${result.early}</span> · <span style="color:${timingColors.Late}">Late ${result.late}</span> · <span style="color:${timingColors.Flick}">Wrong flick direction ${result.wrongFlicks}</span></div>
       <div class="balance" aria-hidden="true" style="background:${timed ? `linear-gradient(to right,${timingColors.Early} ${split}%,${timingColors.Late} ${split}%)` : "#41465e"}"></div>
     </div>
     <div class="numbers"><div>Accuracy<b>${(100 * accuracy).toFixed(2)}%</b></div><div>Max combo<b>${result.best} / ${result.total}</b></div><div>Life<b>${result.life}</b></div></div>
     <div class="actions"><button>Team</button><button id="restart">Play again</button></div></div>`;
    identify();
    find(".actions button").onclick = show.exit;
    find("#restart").onclick = show.replay;
  }
  function step() {
    const frameTime = performance.now();
    if (settings.adaptive && !settings.lightweight && monitor(frameTime)) {
      settings.lightweight = true;
      resize(false);
      nextFrame = -Infinity;
    }
    if (musicTime) {
      elapsed = Math.max(elapsed, musicTime(frameTime));
      start = frameTime - elapsed;
    } else elapsed = frameTime - start;
    const now = elapsed - settings.offset;
    run.advance(now);
    // Keep a short audio queue, including on high refresh displays.
    while (nextBeat <= elapsed + 150 && nextBeat < chart.duration) {
      if (nextBeat >= elapsed - 25) {
        const accent = chart.accents?.[beatIndex] ?? beatIndex % 4 === 0;
        const node = sound.play(
          accent ? "accent" : "beat",
          settings,
          Math.max(0, nextBeat - elapsed),
        );
        if (node) {
          scheduled.add(node);
          node.onended = () => scheduled.delete(node);
        }
      }
      beatIndex++;
      nextBeat = chart.beats
        ? (chart.beats[beatIndex] ?? Infinity)
        : nextBeat + beat;
    }
    const deadline =
      settings.refresh === "60 FPS"
        ? frameDeadline(frameTime, nextFrame)
        : frameTime;
    if (deadline === null) {
      frame = requestAnimationFrame(step);
      return;
    }
    nextFrame = deadline;
    draw(ctx, run, elapsed - settings.offset, settings);
    const activated =
      run.skill && run.skill !== currentSkill && run.skill.key !== "off";
    if (activated) sound.play("skill", settings);
    const skill = settings.skills && run.skill;
    const visible = Boolean(skill && skill.key !== "off");
    if (skillLabel.hidden !== !visible) skillLabel.hidden = !visible;
    if (visible) {
      if (skill !== currentSkill || currentBonus !== skill.bonus) {
        currentBonus = skill.bonus;

        skillLabel.style.setProperty("--card", skill.color);
        skillLabel.querySelector(".skillSlot").textContent = skill.encore
          ? "Leader · Encore"
          : skill.slot === 0
            ? "Leader"
            : "Card " + (skill.slot + 1);
        skillLabel.querySelector("strong").textContent = skill.name;
        skillLabel.querySelector(".skillDetail").textContent =
          skillDetails(skill);
      }
      const remaining = (skill.end - now) / (skill.end - skill.t);
      skillLabel.style.setProperty(
        "--remaining",
        Math.min(1, Math.max(0, remaining)),
      );
    }
    currentSkill = run.skill;
    updateScore(run.score, elapsed);
    updateLife();
    // The progress bar moves less than one pixel per frame.
    if (elapsed - progress.value >= 50 || elapsed >= endTime)
      progress.value = elapsed;
    if (elapsed >= chart.duration && outro.hidden) {
      outro.textContent = outcome();
      outro.hidden = false;
    }
    if (elapsed >= endTime) finish();
    else frame = requestAnimationFrame(step);
  }
  function begin() {
    show.onPlaying();
    active = true;
    sheet.className = "sheet";
    sheet.hidden = true;
    sound.unlock();
    if (show.track) {
      const playback = sound.music(show.track, elapsed, settings);
      musicTime = playback?.clock;
      if (playback) scheduled.add(playback.source);
      nextBeat = Infinity;
    } else if (chart.beats) {
      beatIndex = chart.beats.findIndex((t) => t >= elapsed);
      nextBeat = chart.beats[beatIndex] ?? Infinity;
    } else {
      beatIndex = Math.ceil(elapsed / beat);
      nextBeat = beatIndex * beat;
    }
    nextFrame = -Infinity;
    monitor = frameMonitor();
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
      if (e.key === "Escape")
        active || sheet.classList.contains("countdown") ? pause() : show.exit();
    },
    opts,
  );
  for (const action of ["down", "move", "up", "cancel"]) {
    canvas.addEventListener(
      "pointer" + action,
      (e) => {
        const counting = sheet.classList.contains("countdown");
        if ((!active && !counting) || elapsed >= chart.duration) return;
        e.preventDefault();
        if (action === "down") canvas.setPointerCapture(e.pointerId);
        const rect = bounds;
        if (counting) {
          if (action === "up" || action === "cancel")
            run.hands.delete(e.pointerId);
          else if (action === "down" || run.hands.has(e.pointerId))
            run.regrip(
              e.pointerId,
              elapsed - settings.offset,
              touchLane(
                e.clientX,
                rect,
                settings.fixedAspect,
                settings.laneWidth,
              ),
              e.clientX,
              e.clientY,
            );
          return;
        }
        const batch = action === "move" && e.getCoalescedEvents?.();
        const samples = batch?.length ? batch : [e];
        for (const event of samples) {
          const t = event.timeStamp - start;
          run.input(
            action,
            e.pointerId,
            (Math.abs(t - elapsed) < 250 ? t : performance.now() - start) -
              settings.offset,
            touchLane(
              event.clientX,
              rect,
              settings.fixedAspect,
              settings.laneWidth,
            ),
            event.clientX,
            event.clientY,
            (Math.max(9, Math.min(18, rect.width * 0.018)) * 100) /
              settings.sensitivity,
          );
        }
      },
      opts,
    );
  }
  canvas.addEventListener(
    "lostpointercapture",
    (e) => {
      if (run) run.hands.delete(e.pointerId);
    },
    opts,
  );
  if (show.saved) summary(show.saved);
  else if (settings.check || show.direct) {
    sheet.innerHTML =
      "<div><h2>Show settings</h2><p>Speed " +
      settings.speed.toFixed(2) +
      " · Timing " +
      settings.offset +
      " ms · Mirror " +
      (settings.mirror ? "on" : "off") +
      '</p><div class="actions"><button>Back</button><button id="restart">Start</button></div></div>';
    find(".actions button").onclick = show.exit;
    find("#restart").onclick = intro;
  } else intro();
  return dispose;
}

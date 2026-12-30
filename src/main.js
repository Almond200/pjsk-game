import music from "./music.json" with { type: "json" };
import { navigation, pathFor, resolvePage } from "./routes.js";
import { library, chartPath, downloadChart, releaseId } from "./library.js";
import { sound } from "./game/sound.js";
import { setupOptions } from "./settings.js";
import { defaultTeam, skills } from "./game/team.js";
import { chartKey, chartStore } from "./charts.js";
import { play } from "./game/play.js";
const prefs = (() => {
  try {
    return window.localStorage;
  } catch {
    return {};
  }
})();
const settings = setupOptions(prefs);
document.querySelector("#options").addEventListener("close", details);
let language = prefs.titleLanguage === "en" ? "en" : "ja";
import "@fontsource-variable/nunito";
import "./style.css";
import {
  createIcons,
  AudioLines,
  Maximize,
  Languages,
  Search,
  X,
  ArrowDownUp,
  LayoutGrid,
  List,
  Heart,
  Music,
  Guitar,
  Cloud,
  Star,
  LockKeyhole,
  Shuffle,
  ChevronRight,
  Clock3,
  AudioWaveform,
  Settings,
} from "lucide";
import { browse, difficulties } from "./catalog";
const icons = {
  AudioLines,
  Maximize,
  Languages,
  Search,
  X,
  ArrowDownUp,
  LayoutGrid,
  List,
  Heart,
  Music,
  Guitar,
  Cloud,
  Star,
  LockKeyhole,
  Shuffle,
  ChevronRight,
  Clock3,
  AudioWaveform,
  Settings,
};
const icon = (name) => `<i data-lucide="${name}"></i>`;
const $ = (s) => document.querySelector(s);
const grid = $("#songs"),
  phone = $("aside"),
  input = $('input[type="search"]');
const state = {
  category: "All",
  difficulty: 3,
  query: "",
  sort: 0,
  favorites: new Set(JSON.parse(prefs.favorites || "[]")),
};
let catalog = [],
  visible = [],
  song,
  list = false,
  review = false;
const categories = {
  All: "music",
  Saved: "heart",
  VS: "audio-lines",
  Leo: "guitar",
  MMJ: "star",
  VBS: "audio-waveform",
  WxS: "cloud",
  N25: "clock-3",
  Other: "layout-grid",
};
const tags = {
  VS: "vocaloid",
  Leo: "light_music_club",
  MMJ: "idol",
  VBS: "street",
  WxS: "theme_park",
  N25: "school_refusal",
  Other: "other",
};
const palette =
  "506c92 935f76 71618b 427979 986d48 904e5d 535d83 865e87 466e81".split(" ");
const canSelect = (s) => s?.selectable && s.levels[state.difficulty];
const escapeText = (str) =>
  str.replaceAll("&", "&amp;").replaceAll("<", "&lt;");
function jacket(s) {
  const length = Array.from(s.title).reduce(
    (n, c) => n + (c.charCodeAt(0) > 255 ? 1 : 0.53),
    0,
  );
  const size = Math.min(
    24,
    Math.sqrt(2800 / length),
    81 /
      Math.max(
        ...s.title
          .split(/[^a-zA-Z0-9-]/)
          .map((word) => Math.min(10, word.length) * 0.57),
      ),
  );
  return `<div lang="${language}" class="cover" style="background:#${palette[(Math.abs(s.id) - 1) % palette.length]}"><strong style="font-size:${size}cqi">${escapeText(s.title)}</strong></div>`;
}
const charts = new Map();
const currentChart = () => song && playable(song, state.difficulty);
function playable(s, i) {
  return charts.has(chartKey(releaseId(s, i), i)) || !!chartPath(s, i);
}
function syncDifficulty() {
  if (!song) return;
  if (song.region && !currentChart())
    state.difficulty = song.levels.findIndex((_, i) => playable(song, i));
}
function render(reset = false) {
  visible = browse(catalog, {
    ...state,
    category: tags[state.category] || state.category,
  });
  if (!visible.includes(song)) song = visible[0];
  syncDifficulty();
  document.body.dataset.diff = state.difficulty;
  $("nav").innerHTML = Object.entries(categories)
    .map(
      ([name, image]) =>
        `<button aria-pressed="${name === state.category}">${icon(image)}${name}</button>`,
    )
    .join("");
  $("#layout").innerHTML = list
    ? icon("layout-grid") + "Grid"
    : icon("list") + "List";
  grid.classList.toggle("list", list);
  grid.innerHTML =
    visible
      .map(
        (s, i) => `<button data-index="${i}" aria-pressed="${s === song}">
 ${jacket(s)}<b>${s.levels[state.difficulty] || "–"}</b>
 ${list ? "<span>" + escapeText(s.artist) + "</span>" : ""}
 <small>${state.favorites.has(s.id) ? icon("heart") : ""}${!s.selectable ? icon("lock-keyhole") : playable(s, state.difficulty) ? "▶" : ""}</small></button>`,
      )
      .join("") || "<p>No matches. Try another search or filter.</p>";
  if (reset) grid.scrollTop = 0;
  $("section").hidden = review;
  $("#notice").hidden = review;
  $("article").hidden = !review;
  details();
}
let interacted = false,
  audition = false,
  inShow = false,
  resultsOpen = false;
function menuAudio() {
  if (!interacted || inShow || document.hidden) return sound.menu.stop(0);
  const id = song && releaseId(song, state.difficulty);
  sound.menu.update(
    !resultsOpen && (audition || review) && Object.hasOwn(music, id)
      ? id
      : null,
    settings,
  );
}
function activateAudio() {
  if (interacted) return;
  interacted = true;
  sound.unlock();
  menuAudio();
}
document.addEventListener("click", activateAudio, true);
document.addEventListener("keydown", activateAudio, true);
document.addEventListener("visibilitychange", menuAudio);
window.addEventListener("pagehide", () => sound.menu.stop(0));
window.addEventListener("pageshow", menuAudio);
$("#options").addEventListener("input", menuAudio);
function details() {
  menuAudio();
  if (routing && !review)
    router.write(pathFor("songs", song, state.difficulty), true);
  if (!song) phone.innerHTML = "<p>No song selected</p>";
  else {
    const saved = state.favorites.has(song.id);
    const d = state.difficulty;
    phone.innerHTML = `<div class="hero">${jacket(song)}</div>
 <div class="meta"><div><h2>${escapeText(song.title)}</h2>${escapeText(song.artist)}</div>
 <button id="save" aria-pressed="${saved}" aria-label="Favorite">${icon("heart")}</button></div>
 <div class="stats">${icon("music")} ${song.region === "cn" ? "CN" : language === "en" ? (song.unofficial ? "EN · unofficial" : "EN") : "JP"} &nbsp; / &nbsp; ${Object.keys(
   tags,
 )
   .filter((t) => song.tags.includes(tags[t]))
   .join(
     " • ",
   )} · ${settings.recordings && Object.hasOwn(music, releaseId(song, d)) ? "Music" : "Practice beat"}</div>
 <div class="diff">${difficulties.map((name, i) => `<button data-level="${i}" aria-pressed="${i === d}" ${review || !song.levels[i] ? "disabled" : ""}><b>${song.levels[i] || "–"}</b>${name}</button>`).join("")}</div>
 <footer>${review ? (currentChart() ? '<button id="launch">Start show</button>' : "<strong>Chart unavailable</strong>") : `<button id="random" aria-label="Shuffle" ${visible.length < 2 ? "disabled" : ""}>${icon("shuffle")}</button><button id="choose" ${canSelect(song) ? "" : "disabled"}>${canSelect(song) ? "Select " + icon("chevron-right") : icon("lock-keyhole") + " Locked"}</button>`}</footer>`;
  }
  createIcons({ icons });
}
function focusSong(next) {
  if (!next) return;
  song = next;
  if (interacted) audition = true;
  const previous = state.difficulty;
  syncDifficulty();
  if (previous !== state.difficulty) {
    render();
    focusSong(song);
    return;
  }
  grid
    .querySelector("[aria-pressed=true]")
    ?.setAttribute("aria-pressed", false);
  const tile = grid.children[visible.indexOf(song)];
  tile.setAttribute("aria-pressed", true);
  tile.scrollIntoView({ block: "nearest" });
  details();
}
grid.onclick = (e) =>
  focusSong(visible[e.target.closest("button")?.dataset.index]);
$("nav").onclick = (e) => {
  const button = e.target.closest("button");
  if (button) {
    state.category = button.textContent;
    render(true);
  }
};
$("#clear-search").onclick = () => {
  input.value = "";
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.focus();
};
input.oninput = () => {
  state.query = input.value;
  render(true);
};
$("select").onchange = (e) => {
  state.sort = e.target.selectedIndex;
  render(true);
};
$("#layout").onclick = () => {
  list = !list;
  render();
  focusSong(song);
};
function level(i) {
  if (!song?.levels[i]) return;
  state.difficulty = i;
  render();
  focusSong(song);
}
let routing = false,
  dispose,
  generation = 0;
const router = navigation(window, openPage);
const path = (page) => pathFor(page, song, state.difficulty);
const results = new Map();
function lastResult(key) {
  if (results.has(key)) return results.get(key);
  try {
    const r = JSON.parse(sessionStorage.getItem("result:" + key));
    if (
      Array.isArray(r?.counts) &&
      r.counts.length === 5 &&
      [
        r.score,
        r.previous,
        r.life,
        r.best,
        r.total,
        r.early,
        r.late,
        r.wrongFlicks,
        ...r.counts,
      ].every((n) => Number.isSafeInteger(n) && n >= 0) &&
      r.total > 0
    )
      return r;
  } catch {}
}
function openPage(url) {
  generation++;
  resultsOpen = false;
  inShow = false;
  dispose?.();
  dispose = null;
  document.querySelector("dialog[open]")?.close();
  const route = resolvePage(url, catalog);
  if (route.song) {
    song = route.song;
    state.difficulty = route.difficulty;
    if (!visible.includes(song)) {
      state.category = "All";
      input.value = state.query = "";
    }
  }
  review = route.page !== "songs";
  routing = true;
  render();
  if (!review) {
    focusSong(song);
    return;
  }
  const saved =
    route.page === "results" &&
    lastResult(chartKey(releaseId(song, state.difficulty), state.difficulty));
  if (!currentChart() || (route.page === "results" && !saved)) {
    router.write(path("team"), true);
    if (!saved && route.page === "results")
      $("#launch")?.before("No result in this tab. ");
    return;
  }
  if (route.page === "play" || saved) launch(true, saved);
}
async function launch(direct = false, saved = null, replay = false) {
  const b = $("#launch");
  if (!b || b.disabled || $("#play")) return;
  const token = ++generation;
  resultsOpen = !!saved;
  if (!saved) {
    audition = true;
    menuAudio();
  }
  if (!direct) sound.unlock();
  b.disabled = true;
  b.textContent = "Loading…";
  const key = chartKey(releaseId(song, state.difficulty), state.difficulty);
  let chart = charts.get(key);
  let track;
  const id = releaseId(song, state.difficulty);
  try {
    if (!saved) {
      chart ??= await downloadChart(song, state.difficulty);
      if (settings.recordings && token === generation)
        track = await sound.loadMusic(id, chart);
    }
  } catch (error) {
    if (token !== generation) return;
    console.error(error);
    router.write(path("team"), true);
    details();
    $("#launch").textContent = "Load failed · Retry";
    return;
  }
  if (token !== generation || !review) return;
  details();
  if (!direct) router.write(path("play"), replay);
  dispose = play(chart, {
    onLoading() {
      inShow = false;
      menuAudio();
    },
    onPlaying() {
      inShow = true;
      sound.menu.stop(0);
    },
    track,
    title: song.title,
    artist: song.artist,
    jacket: jacket(song),
    difficulty: difficulties[state.difficulty],
    level: song.levels[state.difficulty],
    team: [...team],
    key,
    prefs,
    settings,
    saved,
    direct,
    exit: () => router.back(path("team")),
    replay: () => {
      dispose();
      dispose = null;
      launch(false, null, true);
    },
    complete(result) {
      inShow = false;
      resultsOpen = true;
      menuAudio();
      results.set(key, result);
      try {
        sessionStorage.setItem("result:" + key, JSON.stringify(result));
      } catch {}
      router.write(path("results"), true);
    },
  });
}
phone.onclick = (e) => {
  const b = e.target.closest("button");
  if (b?.id === "launch" && review && currentChart()) return launch();
  if (!b || b.disabled || (review && b.id !== "save")) return;
  if (b.dataset.level) level(+b.dataset.level);
  if (b.id === "random")
    focusSong(
      visible[
        (visible.indexOf(song) +
          1 +
          Math.floor(Math.random() * (visible.length - 1))) %
          visible.length
      ],
    );
  if (b.id === "save") {
    const f = state.favorites;
    if (f.has(song.id)) f.delete(song.id);
    else f.add(song.id);
    prefs.favorites = JSON.stringify([...f]);
    if (review) details();
    else render();
  }
  if (b.id === "choose" && canSelect(song)) {
    review = true;
    router.write(path("team"));
    render();
  }
};
const team = defaultTeam.map((fallback, i) => {
  const key = prefs["effect" + i];
  return Object.hasOwn(skills, key) ? key : fallback;
});
function showTeam() {
  $("#slots").innerHTML = team
    .map(
      (key, i) =>
        `<label style="--tone:${skills[key].color}"><strong>${i === 0 ? "Leader" : "Card 0" + (i + 1)}</strong><select data-slot="${i}" aria-label="Card ${i + 1} effect">${Object.entries(
          skills,
        )
          .map(
            ([name, skill]) =>
              `<option value="${name}" ${key === name ? "selected" : ""}>${skill.name}</option>`,
          )
          .join("")}</select><span>${skills[key].info}</span></label>`,
    )
    .join("");
}
showTeam();
$("#slots").onchange = (e) => {
  const i = e.target.dataset.slot;
  team[i] = e.target.value;
  prefs["effect" + i] = team[i];
  showTeam();
};
$("#back").onclick = () => router.back(path("songs"));
$("#full").hidden = !document.fullscreenEnabled;
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
function translate() {
  for (const s of catalog)
    s.title = language === "en" ? s.english || s.original : s.original;
  render();
}
const dialog = $("dialog");
$("#language").onclick = () => {
  dialog.returnValue = "";
  for (const button of dialog.querySelectorAll("[value]"))
    button.setAttribute("aria-pressed", button.value === language);
  dialog.showModal();
};
dialog.onclose = () => {
  if (!["ja", "en"].includes(dialog.returnValue)) return;
  language = dialog.returnValue;
  prefs.titleLanguage = language;
  translate();
};
window.onkeydown = (e) => {
  if (
    $("#play") ||
    e.target.matches("input,select") ||
    document.querySelector("dialog[open]")
  )
    return;
  if (review) {
    if (e.key === "Escape") $("#back").click();
    return;
  }
  if (/^[1-6]$/.test(e.key)) level(+e.key - 1);
  if (e.key === "ArrowLeft" || e.key === "ArrowRight")
    focusSong(
      visible[visible.indexOf(song) + (e.key === "ArrowLeft" ? -1 : 1)],
    );
};
const request = window.embeddedSongs
  ? Promise.resolve({ songs: window.embeddedSongs, allowPreview: true })
  : import.meta.env.MODE === "pages"
    ? fetch("./songs.json")
        .then((r) => r.json())
        .then((songs) => ({ songs, allowPreview: true }))
    : fetch("/api/songs").then((r) => r.json());
request
  .then(async (data) => {
    catalog = library(data.songs).map((s) => ({
      ...s,
      original: s.title,
      selectable: data.allowPreview,
    }));
    for (const s of catalog) {
      if (s.appendId && state.favorites.delete(s.appendId))
        state.favorites.add(s.id);
    }
    try {
      for (const entry of await chartStore())
        charts.set(entry.key, entry.chart);
    } catch {
      $("#notice").textContent = "Local chart storage unavailable";
    }
    translate();
    router.start();
  })
  .catch((error) => {
    console.error(error);
    grid.textContent = "Could not load songs. Refresh to retry.";
  });

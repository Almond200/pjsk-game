import { play } from "./game/play.js";
import { testChart } from "./game/practice.js";
const prefs = (() => {
  try {
    return window.localStorage;
  } catch {
    return {};
  }
})();
let language = prefs.titleLanguage === "en" ? "en" : "ja";
const practice = {
  id: -1,
  title: "Test",
  english: "Test",
  artist: "Touch practice · 120 BPM",
  tags: ["other"],
  reading: "test",
  levels: [null, null, null, String(testChart.level), null, null],
};
import "@fontsource-variable/nunito";
import "./style.css";
import {
  createIcons,
  AudioLines,
  Maximize,
  Languages,
  Search,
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
  UserRound,
} from "lucide";
import { browse, difficulties } from "./catalog";
const icons = {
  AudioLines,
  Maximize,
  Languages,
  Search,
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
  UserRound,
};
const icon = (name) => `<i data-lucide="${name}"></i>`;
const $ = (s) => document.querySelector(s);
const grid = $("#songs"),
  phone = $("aside"),
  input = $("input");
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
function render(reset = false) {
  visible = browse(catalog, {
    ...state,
    category: tags[state.category] || state.category,
  });
  if (!visible.includes(song)) song = visible[0];
  if (song?.id === practice.id) state.difficulty = 3;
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
 <small>${state.favorites.has(s.id) ? icon("heart") : ""}${s.selectable ? "" : icon("lock-keyhole")}</small></button>`,
      )
      .join("") || "<p>No matches. Try another search or filter.</p>";
  if (reset) grid.scrollTop = 0;
  $("section").hidden = review;
  $("article").hidden = !review;
  details();
}
function details() {
  if (!song) phone.innerHTML = "<p>No song selected</p>";
  else {
    const saved = state.favorites.has(song.id);
    const d = state.difficulty;
    phone.innerHTML = `<div class="hero">${jacket(song)}</div>
 <div class="meta"><div><h2>${escapeText(song.title)}</h2>${escapeText(song.artist)}</div>
 <button id="save" aria-pressed="${saved}" aria-label="Favorite">${icon("heart")}</button></div>
 <div class="stats">${icon("music")} ${song.id === practice.id ? "Practice" : language === "en" ? (song.unofficial ? "EN · unofficial" : "EN") : "JP"} &nbsp; / &nbsp; ${Object.keys(
   tags,
 )
   .filter((t) => song.tags.includes(tags[t]))
   .join(" • ")}</div>
 <div class="diff">${difficulties.map((name, i) => `<button data-level="${i}" aria-pressed="${i === d}" ${review || !song.levels[i] ? "disabled" : ""}><b>${song.levels[i] || "–"}</b>${name}</button>`).join("")}</div>
 <footer>${review ? "<strong>Lineup preview</strong>" : `<button id="random" aria-label="Shuffle" ${visible.length < 2 ? "disabled" : ""}>${icon("shuffle")}</button><button id="choose" ${canSelect(song) ? "" : "disabled"}>${canSelect(song) ? (song.id === practice.id ? "Play " : "Select ") + icon("chevron-right") : icon("lock-keyhole") + " Locked"}</button>`}</footer>`;
  }
  createIcons({ icons });
}
function focusSong(next) {
  if (!next) return;
  song = next;
  if (song.id === practice.id && state.difficulty !== 3) {
    level(3);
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
phone.onclick = (e) => {
  const b = e.target.closest("button");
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
    if (song.id === practice.id) {
      play(testChart);
      return;
    }
    review = true;
    history.pushState(
      { song: song.id, difficulty: state.difficulty },
      "",
      "#team",
    );
    render();
  }
};
$("#slots").innerHTML = Array.from(
  { length: 5 },
  (_, i) => `<div>${icon("user-round")}0${i + 1}</div>`,
).join("");
$("#back").onclick = () => history.back();
window.onpopstate = () => {
  review =
    location.hash === "#team" &&
    canSelect(song) &&
    history.state?.song === song.id;
  render();
  focusSong(song);
};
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
  if ($("#play") || e.target.matches("input,select") || $("dialog").open)
    return;
  if (review) {
    if (e.key === "Escape") history.back();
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
  .then((data) => {
    catalog = [practice, ...data.songs].map((s) => ({
      ...s,
      original: s.title,
      selectable: data.allowPreview,
    }));
    translate();
  })
  .catch((error) => {
    console.error(error);
    grid.textContent = "Could not load songs. Refresh to retry.";
  });

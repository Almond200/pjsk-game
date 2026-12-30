import { difficulties } from "./catalog.js";

export function pathFor(page, song, difficulty) {
  if (!song) return "/songs";
  return `/${page}/${song.id}/${difficulties[difficulty].toLowerCase()}`;
}

export function resolvePage(path, catalog) {
  const match = /^\/(songs|team|play|results)\/([1-9]\d*)\/([a-z]+)$/.exec(
    path,
  );
  if (!match) return { page: "songs" };
  const [, page, id, name] = match;
  const song = catalog.find(
    (s) =>
      s.id === Number(id) || (name === "append" && s.appendId === Number(id)),
  );
  const difficulty = difficulties.findIndex((d) => d.toLowerCase() === name);
  if (!song?.levels[difficulty]) return { page: "songs" };
  return { page: song.selectable ? page : "songs", song, difficulty };
}

// HtmlService runs in an iframe. Its host owns the address bar and Back stack.
export function navigation(win, open) {
  const host = win.google?.script;
  const hosted = host?.history && host?.url;
  let current, parent;
  function restore(location, state) {
    current = (location.hash || "").replace(/^#/, "");
    parent = state?.parent;
    open(current);
  }
  function write(path, replace = false) {
    if (current === path) return;
    if (!replace) parent = current;
    current = path;
    if (hosted)
      host.history[replace ? "replace" : "push"]({ parent }, null, path);
    else
      win.history[replace ? "replaceState" : "pushState"](
        { parent },
        "",
        "#" + path,
      );
  }
  return {
    start() {
      if (hosted) {
        host.history.setChangeHandler((e) => restore(e.location, e.state));
        host.url.getLocation((location) => restore(location, null));
      } else {
        win.addEventListener("popstate", () =>
          restore(win.location, win.history.state),
        );
        restore(win.location, win.history.state);
      }
    },
    write,
    back(path) {
      if (!hosted && parent === path) win.history.back();
      else {
        write(path, true);
        open(path);
      }
    },
  };
}

import { menuPlayer } from "./menu.js";
import { recording, startMusic } from "./music.js";
// Short original transient effects. Pre-render buffers once for instant replay.
const shapes = {
  countdown: [0.105, 930, 720, 0.06, 0.33],
  skill: [0.23, 440, 1880, 0.04, 0.2],
  critical: [0.15, 3100, 1950, 0.12, 0.23],
  beat: [0.19, 285, 152, 0.005, 0.59],
  accent: [0.21, 325, 164, 0.009, 0.74],
  click: [0.032, 740, 420, 0.28, 0.24],
  empty: [0.055, 630, 310, 0.18, 0.24],
  menu: [0.04, 850, 680, 0.13, 0.2],
  tap: [0.115, 1650, 520, 0.22, 0.46],
  head: [0.16, 980, 490, 0.12, 0.42],
  tick: [0.083, 850, 630, 0.15, 0.23],
  release: [0.14, 560, 1260, 0.1, 0.38],
  flick: [0.18, 530, 3550, 0.42, 0.37],
  trace: [0.09, 1450, 970, 0.09, 0.34],
};
export function waveform(kind, rate, soft = false) {
  const [length, from, to, noise, volume] = shapes[kind];
  const data = new Float32Array(Math.ceil(length * rate));
  let phase = 0,
    prev = 0;
  for (let i = 0; i < data.length; i++) {
    const f = i / data.length;
    phase +=
      (2 *
        Math.PI *
        (from + (to - from) * (kind === "flick" ? f : Math.sqrt(f))) *
        (soft ? 0.68 : 1)) /
      rate;
    const white = Math.random() * 2 - 1;
    const env =
      Math.min(1, i / (rate * 0.001)) *
      Math.exp(-f * (kind === "flick" ? 3 : 6)) *
      (1 - f);
    data[i] =
      volume *
      env *
      (Math.sin(phase) + (white - prev) * noise * (soft ? 0.4 : 1));
    prev = white;
  }
  return data;
}
export function createSound() {
  let ctx, bank;
  function unlock() {
    if (!window.AudioContext) return;
    try {
      if (!ctx) {
        ctx = new AudioContext({ latencyHint: "interactive" });
        bank = new Map();
      }
      if (ctx.state !== "running") ctx.resume().catch(() => {});
    } catch {
      ctx = null;
    }
  }
  function effect(kind, s) {
    if ((kind === "beat" || kind === "accent") && s.beatSound === "Click")
      kind = "click";
    const family = ["head", "tick", "release"].includes(kind)
      ? "hold"
      : kind === "empty"
        ? "tap"
        : kind;
    const soft = s[family + "Sound"] === "Soft";
    const key = kind + soft;
    if (!bank.has(key)) {
      const data = waveform(kind, ctx.sampleRate, soft);
      const buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
      buffer.getChannelData(0).set(data);
      bank.set(key, buffer);
    }
    return bank.get(key);
  }
  function prepare(settings) {
    unlock();
    if (ctx && settings.master)
      for (const kind of Object.keys(shapes)) effect(kind, settings);
  }
  function play(kind, s, delay = 0) {
    const channel =
      kind === "countdown" || kind === "skill"
        ? "cues"
        : kind === "accent"
          ? "beat"
          : ["beat", "empty", "menu"].includes(kind)
            ? kind
            : "hits";
    const volume = (s.master * s[channel]) / 10000;
    if (!ctx || !volume) return;
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = effect(kind, s);
    gain.gain.value = volume;
    source.connect(gain).connect(ctx.destination);
    source.start(ctx.currentTime + delay / 1000);
    return source;
  }
  let cached;
  async function loadMusic(id, chart) {
    const track = recording(id, chart);
    if (!track) return null;
    unlock();
    if (!ctx) return null;
    if (cached?.id !== id) {
      cached?.controller.abort();
      const controller = new AbortController();
      const pending = fetchBuffer(track.path, controller);
      cached = { id, controller, pending };
    }
    const entry = cached;
    const buffer = await entry.pending;
    if (!buffer && entry === cached) cached = null;
    return buffer ? { ...track, buffer } : null;
  }
  async function fetchBuffer(path, controller) {
    const base = window.embeddedSongs
      ? "https://raw.githubusercontent.com/Almond200/pjsk-game/main/"
      : "./";
    const timeout = setTimeout(() => controller.abort(), 15000);
    try {
      const response = await fetch(base + path, {
        signal: controller.signal,
      });
      if (!response.ok) throw Error("Music unavailable");
      return await ctx.decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      if (!controller.signal.aborted)
        console.warn("Using practice beat", error);
      return null;
    } finally {
      clearTimeout(timeout);
    }
  }
  function music(track, elapsed, settings) {
    return startMusic(ctx, track, elapsed, settings);
  }
  const menu = menuPlayer(() => ctx, loadMusic);
  return { unlock, prepare, play, loadMusic, music, menu };
}
export const sound = createSound();

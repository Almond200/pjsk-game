import corrections from "../audio-corrections.json" with { type: "json" };
import leadIns from "../music.json" with { type: "json" };

// The recording contains silence before SUS time zero. The parser moves
// time zero to give every difficulty a short and consistent count-in.
export function recording(id, chart) {
  if (!Object.hasOwn(leadIns, id) || !Number.isFinite(chart?.shift))
    return null;
  return {
    path: "audio/" + id + ".mp3",
    offset: leadIns[id] + (corrections[id] ?? 0) - chart.shift,
  };
}

export function startMusic(ctx, track, elapsed, settings) {
  const position = (track.offset + elapsed) / 1000;
  if (position >= track.buffer.duration) return null;
  const source = ctx.createBufferSource();
  const gain = ctx.createGain();
  gain.gain.value = (settings.master * settings.music) / 10000;
  source.buffer = track.buffer;
  source.connect(gain).connect(ctx.destination);
  const anchor = ctx.currentTime;
  source.start(anchor + Math.max(0, -position), Math.max(0, position));
  return { source, clock: musicClock(ctx, anchor - elapsed / 1000, elapsed) };
}

// Map the audio output clock to the high-resolution clock used by pointer
// events. Smooth small timestamp fluctuations without accumulating drift.
export function musicClock(ctx, zero, elapsed) {
  let origin;
  return (now) => {
    if (ctx.state && ctx.state !== "running")
      return now - (origin ??= now - elapsed);
    const stamp = ctx.getOutputTimestamp?.();
    const reliable =
      stamp?.contextTime > 0 && Math.abs(stamp.performanceTime - now) < 250;
    const estimate = reliable
      ? stamp.performanceTime + (zero - stamp.contextTime) * 1000
      : now + (zero - ctx.currentTime + (ctx.outputLatency || 0)) * 1000;
    if (origin == null || Math.abs(estimate - origin) > 80) origin = estimate;
    else origin += (estimate - origin) * 0.04;
    return Math.max(elapsed, now - origin);
  };
}

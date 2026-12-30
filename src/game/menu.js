// Original eight-bar loop at 120 BPM. Render once on the first menu gesture.
export function theme(ctx) {
  const rate = 22050;
  const buffer = ctx.createBuffer(1, rate * 16, rate);
  const data = buffer.getChannelData(0);
  function tone(beat, note, beats, level) {
    const radians = (Math.PI * 2 * 440 * 2 ** ((note - 69) / 12)) / rate;
    const start = Math.round((beat * rate) / 2);
    const length = Math.round((beats * rate) / 2);
    for (let i = 0; i < length; i++) {
      const p = i * radians,
        t = i / length;
      const env = Math.min(1, i / 135) * (1 - t) ** 3;
      data[(start + i) % data.length] +=
        level *
        env *
        (Math.sin(p) + 0.22 * Math.sin(2 * p) + 0.08 * Math.sin(3 * p));
    }
  }
  const chords = [
    [38, 57, 61, 64, 66],
    [41, 57, 60, 64, 67],
    [36, 55, 59, 62, 64],
    [43, 57, 59, 62, 65],
    [38, 57, 60, 64, 65],
    [41, 55, 60, 64, 69],
    [45, 55, 59, 60, 64],
    [43, 54, 59, 62, 69],
  ];
  const motif = [
    [76, 81, 79],
    [72, 76, 74],
    [79, 83, 81],
    [74, 71, 69],
    [77, 81, 84],
    [83, 79, 76],
    [72, 76, 71],
    [74, 69, 73],
  ];
  chords.forEach(([bass, ...keys], bar) => {
    const b = bar * 4;
    tone(b, bass, 2.8, 0.24);
    tone(b + 2.5, bass + 7, 1.4, 0.14);
    keys.forEach((n, i) => {
      tone(b + i * 0.03, n, 4, 0.07);
      tone(b + 1.75 + i * 0.02, n, 1.8, 0.044);
    });
    motif[bar].forEach((n, i) =>
      tone(b + [0.5, 1.5, bar % 2 ? 3 : 2.75][i], n, 1.9, 0.095),
    );
  });
  return buffer;
}

// Pick a sustained, audible portion away from the intro and outro. Only
// sample 100 points/sec for the search. Fade a copy, leaving gameplay intact.
export function previewClip(ctx, buffer, leadMs) {
  const rate = buffer.sampleRate;
  const mono = buffer.getChannelData(0);
  const start = Math.min(
    Math.ceil(leadMs / 1000),
    Math.floor(buffer.duration / 3),
  );
  const seconds = Math.min(15, Math.floor(buffer.duration - start));
  if (seconds < 1) return null;
  let best = start,
    high = -1;
  const first = start + Math.floor((buffer.duration - start - seconds) * 0.25);
  const last = start + Math.floor((buffer.duration - start - seconds) * 0.85);
  for (let s = first; s <= last; s++) {
    let score = 0;
    for (let j = 0; j < seconds; j++) {
      let energy = 0;
      for (let k = 0; k < 100; k++)
        energy += Math.abs(mono[(s + j) * rate + Math.floor((k * rate) / 100)]);
      score += Math.sqrt(energy);
    }
    if (score > high) {
      high = score;
      best = s;
    }
  }
  const clip = ctx.createBuffer(1, seconds * rate, rate);
  const samples = clip.getChannelData(0);
  samples.set(mono.subarray(best * rate, (best + seconds) * rate));
  const fade = Math.min(
    Math.floor(0.32 * rate),
    Math.floor(samples.length / 2),
  );
  for (let i = 0; i < fade; i++) {
    samples[i] *= i / fade;
    samples[samples.length - 1 - i] *= i / fade;
  }
  return clip;
}

export function menuPlayer(context, load) {
  let active,
    background,
    timer,
    volume,
    version = 0,
    desired;
  function stop(fade = 0.09) {
    clearTimeout(timer);
    version++;
    desired = undefined;
    if (!active) return;
    const { source, gain } = active;
    active = null;
    const now = source.context.currentTime;
    gain.gain.cancelScheduledValues(now);
    gain.gain.setTargetAtTime(0, now, 0.018);
    source.stop(now + fade);
  }
  function update(id, settings) {
    const ctx = context();
    if (!ctx) return;
    const preview =
      id != null &&
      settings.previews &&
      settings.recordings &&
      settings.previewVolume;
    const key = preview ? id : "theme";
    volume =
      (settings.master *
        (preview ? settings.previewVolume : settings.background)) /
      10000;
    if (!volume) return stop();
    if (desired === key) {
      if (active)
        active.gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.04);
      return;
    }
    stop();
    desired = key;
    const token = version;
    function loop(buffer) {
      const source = ctx.createBufferSource(),
        gain = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      gain.gain.value = 0;
      gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.06);
      source.connect(gain).connect(ctx.destination);
      source.start();
      active = { source, gain };
    }
    if (!preview) return loop((background ??= theme(ctx)));
    timer = setTimeout(async () => {
      const track = await load(id, { shift: 0 });
      if (version !== token) return;
      const clip = track && previewClip(ctx, track.buffer, track.offset);
      if (clip) loop(clip);
      else update(null, settings);
    }, 120);
  }
  return { update, stop };
}

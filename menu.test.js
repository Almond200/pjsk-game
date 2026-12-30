import test from "node:test";
import assert from "node:assert/strict";
import { theme, previewClip, menuPlayer } from "./src/game/menu.js";
import { options } from "./src/game/options.js";
const ctx = {
  createBuffer(_, length, sampleRate) {
    const data = new Float32Array(length);
    return {
      sampleRate,
      duration: length / sampleRate,
      getChannelData: () => data,
    };
  },
};
test("preview skips silence and fades a separate loop", () => {
  const song = ctx.createBuffer(1, 6000, 100);
  const original = song.getChannelData(0);
  original.fill(0.6, 2300, 3800);
  const clip = previewClip(ctx, song, 9000);
  const data = clip.getChannelData(0);
  assert.equal(clip.duration, 15);
  assert.equal(data[0], 0);
  assert.equal(data.at(-1), 0);
  assert.ok(data[750] > 0.59);
  assert.ok(original[2300] > 0.59);
});
test("menu loop stays within audio bounds", () => {
  const loop = theme(ctx);
  assert.equal(loop.duration, 16);
  assert.ok(loop.getChannelData(0).every((x) => Math.abs(x) < 1));
});
test("stopping while a preview loads prevents late playback", async () => {
  let resolve;
  const ready = new Promise((r) => (resolve = r));
  const menu = menuPlayer(
    () => ctx,
    () => ready,
  );
  menu.update(1, options());
  await new Promise((r) => setTimeout(r, 150));
  menu.stop();
  resolve({ buffer: ctx.createBuffer(1, 5000, 100), offset: 9000 });
  await new Promise((r) => setTimeout(r, 5));
});

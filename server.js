import express from "express";
import songs from "./songs.json" with { type: "json" };
const app = express();
app.use("/audio", express.static("audio"));
app.get("/api/songs", (_, res) =>
  res.json({ songs, allowPreview: process.env.BROWSE_ONLY !== "1" }),
);
if (process.argv.includes("--production")) app.use(express.static("dist"));
else {
  const { createServer } = await import("vite");
  app.use(
    (await createServer({ server: { middlewareMode: true } })).middlewares,
  );
}
app.listen(Number(process.env.PORT || 5173), "0.0.0.0");

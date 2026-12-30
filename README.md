# Pulse

Use Node 22.12+ and run `npm ci`, then `npm run dev` (port 5173).
For production run `npm run build` then `npm start`. Set PORT to change the port.
Set BROWSE_ONLY=1 before starting either server to disable lineup preview
while keeping all titles browsable. No charts, playback or team editing yet.

GET /api/songs returns the snapshot and the preview flag. Song IDs are JP
master IDs. The levels array follows Easy, Normal, Hard, Expert, Master,
Append. Null means no level. Favorites are browser-local.

Run `npm run sync` with Python 3 and restart the server to refresh
songs.json from [Sekai-World JP master data](https://github.com/Sekai-World/sekai-master-db-diff).
The snapshot includes every entry in musics, including special entries,
regardless of live availability. Artist names come from musicArtists,
unit tags from musicTags, and ratings from musicDifficulties.

GitHub Pages serves the repository root. Run `npm run build:pages` after
frontend changes and commit web/app.js and web/app.css with the source.
This build reads songs.json directly. The Node build and development server
use the source entry and /api/songs instead.

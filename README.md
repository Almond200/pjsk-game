# Pulse

Use Node 22.12+ and run `npm ci`, then `npm run dev` (port 5173).
For production run `npm run build` then `npm start`. Set PORT to change the port.
Set BROWSE_ONLY=1 before starting either server to disable lineup preview
while keeping all titles browsable. [Test on Expert](GAMEPLAY.md) is bundled. Use [Import charts](GAMEPLAY.md#importing-your-charts) for your own JSON charts.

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

English titles use the [EN server metadata](https://github.com/Sekai-World/sekai-master-db-en-diff)
by music ID. The fallback file combines [community titles](https://github.com/Sekai-World/sekai-i18n)
and provisional translations. Those entries are marked unofficial.

## Google Apps Script

1. Download [AppsScript.zip](./AppsScript.zip) and unzip it. To regenerate
   from source after changes, run `npm ci` and `npm run build:apps`.
2. Open [Apps Script](https://script.google.com/home), create a new project
   and replace the contents of Code.gs with the supplied Code.gs.
3. Use **+ → HTML**, name the file **Index**, paste the entire Index.html
   from the ZIP and save. The root index.html is for Pages only.
4. Choose **Deploy → New deployment → Web app**. Start with access limited
   to yourself. Deploy and open the resulting /exec URL on a touch device.
5. To update, replace both files, then use **Deploy → Manage deployments →
   Edit → New version → Deploy**.

The export inlines the built CSS, JavaScript and catalog. It runs locally
in the HTML Service iframe. It does not run Express or require Drive or
Sheets access. Fullscreen availability and persistent preferences depend on
the iframe and browser settings. Keep developing in Git and rebuild the ZIP
for each release. See [Google's web app guide](https://developers.google.com/apps-script/guides/web).

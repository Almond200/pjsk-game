# Pulse

Use Node 22.12+ and run `npm ci`, then `npm run dev` (port 5173).
For production run `npm run build` then `npm start`. Set PORT to change the port.
Set BROWSE_ONLY=1 before starting either server to disable lineup preview
while keeping all titles browsable. See the [gameplay guide](GAMEPLAY.md).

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

## Regional chart library

The client merges the JP snapshot with a pinned [chart checkout](https://github.com/Almond200/pjsk-charts/tree/6e7930bdc16b667ae10395bd59014803e0af00cc). Start show downloads one SUS file from raw.githubusercontent.com. Allow network access in Pages and Apps Script. Matching recordings load on demand from audio/ on the web server or from the same repository on raw.githubusercontent.com for the Apps Script client. The ZIP contains the timing index and player. The MP3 files stay on the server. See [music coverage](music-coverage.csv) for each chart. Run `node scripts/music-report.mjs` to regenerate that list. The keys in src/music.json are JP release IDs and the values are fillerSec in milliseconds. The 3,932 JP and 131 CN charts use the original regional IDs for download. CN versions sharing a JP ID use that number plus 100000 for local saves.

To add supplied game-length recordings, run `python3 scripts/recordings.py path/to/mp3s path/to/jpmusics` with FFmpeg installed. The converter matches normalized JP titles and uses the (388) suffix for Intense Voice Append. For the ten unpadded vocal files named with `-full-`, the converter restores the measured lead-in before encoding. It also corrects the small clock drift in SEKAI. Unknown vocal versions are skipped until their timing has been checked. Existing recordings are skipped. Run `node scripts/music-report.mjs` and rebuild both clients afterward. The player adds the per-recording corrections in src/audio-corrections.json to the lead-in and subtracts the difficulty-specific chart shift. A positive correction seeks farther into the recording. Corrections were applied for peaks of at least 12 ms when all five sections agreed to within 6 ms of the overall peak. Device calibration stays separate.

To refresh, place the musics, musicArtists and musicDifficulties JSON files from [JP](https://github.com/Sekai-World/sekai-master-db-diff) and [CN](https://github.com/Sekai-World/sekai-master-db-cn-diff) master data in a metadata folder with names like jpmusics and cnmusicDifficulties (no extension). Run from the app root with a clean chart checkout.

```sh
python3 scripts/chart-index.py ../pjsk-charts ../metadata
node scripts/check-charts.mjs ../pjsk-charts
npm test
npm run build:apps
```

The checker loads every indexed difficulty into the engine and checks lanes, timing and the six skill triggers. In this snapshot 4,007 of 4,063 judgment totals matched regional master data. The remaining 56 can differ in maximum combo. Visual scroll speed changes in SUS are currently ignored.

## Page links

Append one of these fragments to the GitHub Pages root or the deployed Apps Script `/exec` URL. Each page opens from a bookmark without a server rewrite. Apps Script uses the Google history API to update the outer URL.

| Fragment | Opens |
| --- | --- |
| `#/songs/131/expert` | Library with the song and difficulty selected |
| `#/team/131/expert` | Team effects for this chart |
| `#/play/131/expert` | Start confirmation for a fresh run |
| `#/results/131/expert` | Latest result for this chart in the current tab, or team setup if unavailable |

Back leaves a show and stops its audio. Reloading gameplay starts from the beginning after confirmation. Result data is kept in memory and session storage when available. Sharing a results URL does not transmit the score.

# Test on Expert

Choose Test at the start of the library, then Select, choose effects and tap Start show. Use two fingers
for pairs. There is one original 25-second exercise with a 120 BPM pulse.
Choose Ready to browse the playable catalog. Start show loads the selected SUS chart over the network. Playback uses a synthesized pulse with a count-in and a stronger beat at measure starts. Tempo changes follow the chart. In Settings → Audio, choose Pulse or Click under Beat sound, or set Beat volume to zero. The blue language icon changes titles
and title sorting. Search accepts either title or the Japanese reading.

In Settings → Display, adjust Screen size from 50% to 100% in 5% steps. The preview updates as you drag. The border surrounds gameplay only. Menus and results stay full size.

## Input and judgment

The [community guide, illustrated notes and player comments](https://pjsekai.com/?c838d13f6d)
describe the tap windows, weights, contact checks, directional flicks, life
and combo rules. The [ranked play guide](https://pjsekai.com/?70d173acd4#re6d5402)
discusses late flicks and releases. These are player references, not a
verified specification. The engine uses the following absolute thresholds
in milliseconds. Flick and release rows are our tuning choices.

| Action | Perfect | Great | Good | Bad |
| --- | ---: | ---: | ---: | ---: |
| Tap or hold start | 41.7 | 83.3 | 108.3 | 125 |
| Flick | 55 | 90 | 115 | 140 |
| Release | 65 | 100 | 130 | 160 |

Outside the window a touch is ignored. An overdue unresolved note misses.
A free arrow accepts any direction. For diagonal arrows a swipe toward the
indicated side or straight up works. The opposite direction caps a Perfect
at Great. Each pointer keeps 90 ms of motion samples and the previous
position after rest. Travel of 9–18 CSS pixels, scaled by viewport width,
can register on movement or a final lift. A hold-ending flick starts
accepting motion 55 ms before its endpoint. Lifting without moving does
not reuse an earlier swipe. Traces accept contact within ±70 ms and
eighth-beat hold checkpoints within ±35 ms. Early contact scores on the
beat. The engine checks each finger's path between samples up to 80 ms
apart and keeps stationary touches active. Rejoining a ribbon restores
future checks.
Ribbons stay mint. Position is measured across 12 lanes at the judgment line.

The stage shows the outcome for 1.5 seconds after the chart duration,
without extra timing clicks or changes to the score.

## Points and life

The chart uses fixed power 200,000 before applying team skills. Base points equal
power × 4 × (1 + 0.005 × (level − 5)) divided by total note weight.
Normal actions weigh 1, gold actions 2, gold flicks 3, hold checkpoints
and traces 0.1, gold traces 0.2. Multiply by weight, judgment (100%, 70%,
50%, 0%, 0%) and 1% per prior 100 combo up to 10%, then round down.
Only Perfect and Great continue a combo.

Life starts at 1,000 and caps at 2,000. The bar stays full at or above 1,000 while the counter shows all extra life. Bad costs 50. Miss costs 80 or
40 for hold checkpoints and ordinary traces. The exercise explicitly awards
200 life for Perfect or Great on its gold tap in addition to any team heal.
At zero, practice continues without healing. Life and score reset on retry.

## Structure

- src/game/engine.js handles timestamped inputs and scoring without a DOM.
- src/game/practice.js supplies Test. src/sus.js converts regional charts. Times are milliseconds and positions
  are lane centers. A hold interpolates from x to to over t through end.
- src/game/stage.js draws projected lanes, notes and feedback.
- src/game/play.js owns the input listeners, Web Audio clicks and lifecycle.
- Run npm test for deterministic judgment, gesture and chart tests.

## Team effects and results

Pick one effect per slot. Choices and best scores are saved on this device.
Choose No effect in all five slots for raw judgments. Following the
[solo rules](https://pjsekai.com/?c838d13f6d), each slot activates once in
random order and the leader repeats. SUS charts use the six distinct channel 10 skill markers in tempo-adjusted order. Test and local JSON charts space activations evenly. Each lasts up to five seconds, shortened to avoid overlap.
The HUD identifies the active slot, effect and score bonus.

The [skills reference](https://www.sekaipedia.org/wiki/Skills) informs these
fixed presets. The game has no card rarities, levels, units or character ranks.

| Effect | Behavior |
| --- | --- |
| Score up | +120% on scoring judgments |
| Perfect scorer | +130% on Perfect only |
| Perfect lock | Bad or better becomes Perfect, +100% score |
| Healer | +450 life on activation, +100% score |
| Perfect healer | +800 life on activation, +80% on Perfect only |
| Combo scorer | +140%, dropping to +90% from the first Good or worse during activation |
| Life scorer | +90% below 800 life at activation, otherwise +120% plus 1% per 10 life above 800, capped at +140% |

Results use an original accuracy rank independent of score bonuses. Perfect,
Great and Good contribute 100%, 70% and 50% respectively after effects.
S starts at 95%, A at 85%, B at 70%, C at 50% and D below 50%. Early and
late count timing errors, excluding direction penalties and misses.

## Importing your charts

Choose **Import charts** in the library. Select multiple JSON files or one
JSON array of chart objects. Each object identifies an existing song ID from
[songs.json](songs.json) and an available difficulty. The following is a
short invented exercise showing the format, with timing clicks only.

```json
{
  "musicId": 1,
  "difficulty": "Expert",
  "bpm": 120,
  "duration": 7500,
  "notes": [
    {"kind":"tap","t":2500,"x":3},
    {"kind":"flick","t":3500,"x":9,"dir":1},
    {"kind":"hold","t":4500,"x":4,"end":6000,"to":8,"width":3},
    {"kind":"trace","t":6500,"x":8}
  ]
}
```

Times are milliseconds. Use a two-second lead-in and leave at least 500 ms
at the end. Lane centers and widths must fit inside 0–12. Default width
is 3. Direction is -1 for left, 1 for right, or 0 for any direction.
Set flick to true on a hold for a flick ending and gold to true for a
critical note. Only single-tempo charts are supported.

Each batch is checked before writing. Duplicate keys within a batch are
rejected. Replacing a saved chart requires confirmation. **Ready** shows
playable difficulties including the regional catalog and Test. Local imports take priority over the regional version on this device.
Imports use IndexedDB on this browser and site. Keep the files as backups.
They do not sync between GitHub Pages and Apps Script, and clearing site
data erases them. This importer does not read images, links or audio.

## Show settings

Open the gear next to fullscreen and language. Changes save on this browser.
The [options reference](https://pjsekai.com/?4a62ca12fc) informed the controls.
Our speed curve, sounds, skins and timing calibration are specific to this app.

- **Play** adjusts note speed (1.00–12.00), timing offset (±200 ms), lane
  cover, flick sensitivity, mirrored notes and chord lines. Speed changes
  travel time only. Mirror also reverses directional flicks and slide ends.
  You can confirm settings before a show and request orientation lock in
  fullscreen on supported browsers.
- **Display** controls Glass or Solid notes, thickness, effects, background,
  lane and hold opacity, trace guides, skill messages, timing feedback and
  the All Perfect combo highlight. Device mode uses browser refresh.
  The 60 FPS option caps rendering. Lightweight mode reduces pixel density,
  particles and glow.
- **Audio** adjusts master, metronome, note, empty-tap and menu volume.
  Try Crisp or Soft separately for taps, flicks, holds and traces. Vibration
  requires browser support. Audio is synthesized locally.
- **Preview** shows a repeating 100 BPM pattern. Enable preview clicks and
  tap at the line. Increase the offset for consistently late taps and
  decrease it for early taps. Positive offset moves the notes and judgment
  later relative to the clicks. Recheck after changing audio devices.

Each of the 12 lanes responds to contact, even when there is no note. A
press still inside a valid judgment window can hit that note. Empty
presses have no penalty. The right-side combo counts consecutive Perfect
and Great judgments, including hold checkpoints. Good, Bad and Miss reset
the streak. Great keeps the combo but ends the All Perfect highlight.

# Test on Expert

Choose Test at the start of the library, then Play and Start. Use two fingers
for pairs. There is one original 25-second exercise with a 120 BPM click.
The JP entries contain metadata only. The blue language icon changes titles
and title sorting. Search accepts either title or the Japanese reading.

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
accepting motion at the endpoint time. Traces and eighth-beat checkpoints
need contact at their instant. Rejoining a ribbon restores future checks.
Ribbons stay mint. Position is measured across 12 lanes at the judgment line.

## Points and life

The chart uses fixed power 200,000 without team skills. Base points equal
power × 4 × (1 + 0.005 × (level − 5)) divided by total note weight.
Normal actions weigh 1, gold actions 2, gold flicks 3, hold checkpoints
and traces 0.1, gold traces 0.2. Multiply by weight, judgment (100%, 70%,
50%, 0%, 0%) and 1% per prior 100 combo up to 10%, then round down.
Only Perfect and Great continue a combo.

Life starts at 1,000 and caps at 2,000. Bad costs 50. Miss costs 80 or
40 for hold checkpoints and ordinary traces. The exercise explicitly awards
200 life for Perfect or Great on its gold tap in place of a team heal.
At zero, practice continues without healing. Life and score reset on retry.

## Structure

- src/game/engine.js handles timestamped inputs and scoring without a DOM.
- src/game/practice.js is the sole chart. Times are milliseconds and positions
  are lane centers. A hold interpolates from x to to over t through end.
- src/game/stage.js draws projected lanes, notes and feedback.
- src/game/play.js owns the input listeners, Web Audio clicks and lifecycle.
- Run npm test for deterministic judgment, gesture and chart tests.

/** @vitest-environment jsdom */
/** Inline tempo changes ([Q:] fields) in the ABC Player, and the written-note
 * keys that let the score follow playback. */
import assert from "node:assert/strict";
import { test } from "vitest";
import { abcTempoTimeline } from "../../../src/features/abcPlayer/abcTempo";
import { parseAbc } from "../../../src/features/abcPlayer/abcPlayerTools";
import { pauseAbcTransport } from "../../../src/audio/playbackLifecycle";
import { soundingNotationKeys } from "../../../src/notation/writtenNotes";

test("The tempo timeline follows each change, scaled by the chosen tempo", () => {
  const written = abcTempoTimeline(120, 120, [{ beat: 4, qpm: 60 }]);
  assert.equal(written.msAt(4), 2000);
  assert.equal(written.msAt(6), 4000);
  assert.equal(written.beatAt(3000), 5);
  assert.equal(written.quarterMsAt(1), 500);
  assert.equal(written.quarterMsAt(5), 1000);
  // At half speed the slowdown keeps its proportion.
  const half = abcTempoTimeline(120, 60, [{ beat: 4, qpm: 60 }]);
  assert.equal(half.msAt(4), 4000);
  assert.equal(half.msAt(6), 8000);
  // A change at beat 0 sets the opening tempo itself.
  assert.equal(abcTempoTimeline(60, 60, [{ beat: 0, qpm: 120 }]).msAt(2), 1000);
});

const TUNE = `X:1
T:Tempo test
M:4/4
L:1/4
Q:1/4=120
K:F
V:1
|: B c d e :| [Q:1/4=60] f4- | f2 z2 |]
`;

test("The parser reports tempo changes in unfolded beats and each note's written key", () => {
  const result = parseAbc(TUNE);
  assert.equal(result.tempoBpm, 120);
  // The repeat plays bar 1 twice, so the change falls at beat 8.
  assert.deepEqual(
    result.tempoChanges?.filter((change) => change.beat > 0),
    [{ beat: 8, qpm: 60 }],
  );
  const keys = result.events.map((event) => event.notationKeys);
  assert.deepEqual(keys.slice(0, 8), [
    ["0.0.0"],
    ["0.0.1"],
    ["0.0.2"],
    ["0.0.3"],
    ["0.0.0"],
    ["0.0.1"],
    ["0.0.2"],
    ["0.0.3"],
  ]);
  // The tied f4-f2 sounds as one event covering both written notes.
  assert.deepEqual(keys[8], ["0.0.4", "0.0.5"]);
});

test("The score marks each voice's note until it ends", () => {
  const events = [
    { startBeat: 0, durationBeats: 2, voiceId: "1", notationKeys: ["0.0.0"] },
    { startBeat: 2, durationBeats: 1, voiceId: "1", notationKeys: ["0.0.1"] },
    { startBeat: 0, durationBeats: 4, voiceId: "2", notationKeys: ["1.0.0"] },
  ];
  assert.deepEqual(soundingNotationKeys(events, 1), ["0.0.0", "1.0.0"]);
  assert.deepEqual(soundingNotationKeys(events, 2), ["0.0.1", "1.0.0"]);
  assert.deepEqual(soundingNotationKeys(events, 3.5), ["1.0.0"], "a rest marks nothing");
});

test("Pause finds the beat on the tempo timeline", () => {
  let position = -1;
  const timeline = abcTempoTimeline(120, 120, [{ beat: 4, qpm: 60 }]);
  pauseAbcTransport({
    playbackState: "playing",
    startedAt: 0,
    startingBeat: 2,
    tempoBpm: 120,
    totalBeats: 16,
    nowMs: () => 2000,
    setPosition: (beat) => {
      position = beat;
    },
    setState() {},
    setActiveButtons() {},
    clearTimers() {},
    stopBassPattern() {},
    stopSound() {},
    clearProgressionButtons() {},
    beatAfter: (start, elapsedMs) => timeline.beatAt(timeline.msAt(start) + elapsedMs),
  });
  // Beats 2 to 4 take 1 s at 120; the next second is one beat at 60.
  assert.equal(position, 5);
});

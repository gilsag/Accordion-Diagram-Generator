/** Compare this chord, the melody over a progression, and the moving voices
 * shown between neighbouring chords. */
import assert from "node:assert/strict";
import { test } from "vitest";
import { generateStradella } from "../../../instrument/stradella";
import { DEFAULT_STRADELLA_REGISTER_MODEL } from "../../stradellaChordFinder/engine/registerModel";
import { movingVoices } from "./movingVoices";
import {
  beatsPerChord,
  compareWindow,
  melodyAbc,
  melodyMeter,
  melodySegment,
} from "./progressionMelody";
import { optimizeStradellaProgression, progressionRealizationKey } from "./progression";

const layout = generateStradella("96", 28, 2.3, "natural");
const button = (kind: string, root: string) =>
  layout.find(
    (candidate) =>
      candidate.kind === kind &&
      (kind.startsWith("bass-") ? candidate.pitchClass : candidate.chordRoot) === root,
  )!;

test("Moving voices: the line cliché's C♯ moving down to C", () => {
  // Dm(maj9) as D bass + A major + D minor, then Dm9 as D bass + A minor + D minor.
  const minorMajor9 = [
    button("bass-root", "D"),
    button("chord-major", "A"),
    button("chord-minor", "D"),
  ];
  const minor9 = [button("bass-root", "D"), button("chord-minor", "A"), button("chord-minor", "D")];
  const moves = movingVoices(minorMajor9, minor9, DEFAULT_STRADELLA_REGISTER_MODEL);
  assert.deepEqual(
    moves.map(({ from, to }) => `${from.pitchClass}${from.octave}→${to.pitchClass}${to.octave}`),
    ["C#3→C3"],
  );
  assert.deepEqual(movingVoices(minor9, minor9, DEFAULT_STRADELLA_REGISTER_MODEL), []);
});

test("Moving voices pair each note once, nearest first, and ignore leaps", () => {
  // C major to F major: C holds; E→F and G→A move by step.
  const moves = movingVoices(
    [button("chord-major", "C")],
    [button("chord-major", "F")],
    DEFAULT_STRADELLA_REGISTER_MODEL,
  );
  assert.ok(moves.every(({ from, to }) => Math.abs(to.midi - from.midi) <= 2));
  assert.equal(new Set(moves.map(({ from }) => from.midi)).size, moves.length);
});

test("The melody's meter makes one bar last one chord", () => {
  assert.equal(beatsPerChord("oom-pah"), 2);
  assert.equal(melodyMeter("waltz"), "3/4");
  assert.equal(melodyMeter("block"), "1/4");
  assert.match(melodyAbc("F2 A2 | G4 |", "oom-pah"), /^X:1\nM:2\/4\nL:1\/8\nK:C\nF2 A2 \| G4 \|/);
  // A melody with its own key keeps it.
  assert.equal(melodyAbc("K:F\nB2 c2", "march"), "X:1\nK:F\nB2 c2");
});

test("A loop hears the melody that falls under its chords, timed from its start", () => {
  const melody = [0, 2, 4, 6].map((startBeat) => ({
    startBeat,
    durationBeats: 2,
    notes: [{ pitchClass: "C", octave: 5 }],
  }));
  assert.deepEqual(
    melodySegment(melody, 2, 6).map((note) => note.startBeat),
    [0, 2],
  );
  assert.deepEqual(compareWindow(0, 5), { first: 0, last: 2 });
  assert.deepEqual(compareWindow(2, 5), { first: 1, last: 4 });
  assert.deepEqual(compareWindow(4, 5), { first: 3, last: 4 });
});

test("Holding the other chords: fixing every other step leaves only the compared one free", () => {
  // Dm(maj9), Dm9, Dm6: the poster's line cliché.
  const chords = (["minorMajor9", "minor9", "minor6"] as const).map((pattern, index) => ({
    id: `step-${index}`,
    kind: "chord" as const,
    rootPc: 2,
    pattern,
    sectorIndex: 0,
  }));
  const free = optimizeStradellaProgression(layout, chords, {
    allowApproximations: true,
    handMovementWeight: 0.65,
    voiceLeadingWeight: 0.35,
  });
  assert.ok(free.playable);
  // Dm9 and Dm6 held as they are; Dm(maj9) free, with the weights changed.
  const held = {
    "step-1": progressionRealizationKey(free.steps[1].result),
    "step-2": progressionRealizationKey(free.steps[2].result),
  };
  const fixed = optimizeStradellaProgression(layout, chords, {
    allowApproximations: true,
    handMovementWeight: 0,
    voiceLeadingWeight: 1,
    fixedRealizationKeys: held,
  });
  assert.ok(fixed.playable);
  assert.equal(progressionRealizationKey(fixed.steps[1].result), held["step-1"]);
  assert.equal(progressionRealizationKey(fixed.steps[2].result), held["step-2"]);
});

/** When abcjs cannot read a tune, the ABC Player falls back to its own narrower
 * parser and says so. These tests make abcjs fail and check what the fallback
 * still plays: pitches under the key signature and bar accidentals, lengths,
 * ties, rests, chords, chord symbols and voices. */
import { expect, test, vi } from "vitest";
import { parseAbc } from "./abcPlayerTools";

vi.mock("abcjs", async (original) => {
  const actual = (await original()) as { default: Record<string, unknown> };
  return {
    default: {
      ...actual.default,
      parseOnly: () => {
        throw new Error("simulated abcjs failure");
      },
    },
  };
});

const tune = (body: string, headers = "") =>
  `X:1\nT:Fallback test\n${headers}M:4/4\nL:1/8\nK:C\n${body}\n`;
const labels = (abc: string) => parseAbc(abc).events.map((e) => e.notes.map((n) => n.label));
const lengths = (abc: string) => parseAbc(abc).events.map((e) => e.durationBeats);

test("a tune abcjs cannot read is still played, and the failure is reported", () => {
  const result = parseAbc(tune("CDEF GABc|"));
  expect(result.title).toBe("Fallback test");
  expect(result.events.map((e) => e.notes[0].label)).toEqual([
    "C4",
    "D4",
    "E4",
    "F4",
    "G4",
    "A4",
    "B4",
    "C5",
  ]);
  expect(result.events.map((e) => e.startBeat)).toEqual([0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5]);
  expect(result.errors.some((e) => e.includes("legacy parser fallback"))).toBe(true);
  expect(result.errors.some((e) => e.includes("simulated abcjs failure"))).toBe(true);
});

test("the headers set the title, tempo, unit length and key", () => {
  const result = parseAbc("X:1\nT:Waltz\nQ:1/4=96\nL:1/4\nK:Gm\nG A B|\n");
  expect(result.title).toBe("Waltz");
  expect(result.tempoBpm).toBe(96);
  expect(result.key).toBe("Gm");
  expect(result.keyTonicPitchClass).toBe("G");
  // L:1/4 makes each plain note one beat; Gm has B♭ and E♭.
  expect(result.events.map((e) => e.durationBeats)).toEqual([1, 1, 1]);
  expect(result.events.map((e) => e.notes[0].label)).toEqual(["G4", "A4", "A#4"]);
  expect(parseAbc("X:1\nQ:132\nK:C\nC|\n").tempoBpm).toBe(132);
  expect(parseAbc("X:1\nK:C\nC|\n").title).toBe("Untitled ABC tune");
});

test("the key signature applies until an accidental, which lasts to the end of the bar", () => {
  expect(labels(tune("F ^F F =F F | F", "").replace("K:C", "K:G"))).toEqual([
    ["F#4"],
    ["F#4"],
    ["F#4"],
    ["F4"],
    ["F4"],
    ["F#4"],
  ]);
  expect(labels(tune("_B B ^^C __E | B"))).toEqual([["A#4"], ["A#4"], ["D4"], ["D4"], ["B4"]]);
});

test("octave marks and lower-case letters place the note", () => {
  expect(labels(tune("C, C c c' C,, ^B"))).toEqual([
    ["C3"],
    ["C4"],
    ["C5"],
    ["C6"],
    ["C2"],
    ["C5"],
  ]);
});

test("note lengths follow ABC's multipliers and divisions", () => {
  expect(lengths(tune("C2 C/ C/2 C3/2 C// C3/ C4|"))).toEqual([
    1, 0.25, 0.25, 0.75, 0.125, 0.75, 2,
  ]);
});

test("rests take time without sounding", () => {
  const result = parseAbc(tune("C z2 D Z E|"));
  expect(result.events.map((e) => [e.notes[0].label, e.startBeat])).toEqual([
    ["C4", 0],
    ["D4", 1.5],
    ["E4", 2.5],
  ]);
});

test("a tie joins the same note into one longer note, but not across a rest or a new chord symbol", () => {
  const tied = parseAbc(tune("C2-C2 D|"));
  expect(tied.events.map((e) => [e.notes[0].label, e.durationBeats])).toEqual([
    ["C4", 2],
    ["D4", 0.5],
  ]);
  expect(lengths(tune("C2- z C2|"))).toEqual([1, 1]);
  expect(lengths(tune('C2-"G"C2|'))).toEqual([1, 1]);
  // A tie to a different note does not merge.
  expect(lengths(tune("C2-D2|"))).toEqual([1, 1]);
});

test("notes written together sound together for the longest written length", () => {
  const result = parseAbc(tune("[CEG]2 [C2E]|"));
  expect(result.events.map((e) => e.notes.map((n) => n.label))).toEqual([
    ["C4", "E4", "G4"],
    ["C4", "E4"],
  ]);
  expect(result.events.map((e) => e.durationBeats)).toEqual([1, 1]);
  expect(lengths(tune("[CE]2-[CE]2|"))).toEqual([2]);
});

test("chord symbols attach to the next note, and unknown symbols are ignored", () => {
  const result = parseAbc(tune('"Am"A "G7"G "Bbmaj7"B "N.C."c "Dm7b5"d|'));
  expect(result.events.map((e) => e.chordSymbols.map((s) => `${s.root} ${s.pattern}`))).toEqual([
    ["A minor-triad"],
    ["G dominant7"],
    ["A# major7"],
    [],
    ["D minor7b5"],
  ]);
});

test("decorations and comments do not become notes", () => {
  expect(labels(tune("!f!C .D ~E % a comment with G A B"))).toEqual([["C4"], ["D4"], ["E4"]]);
});

test("voices play side by side from the start of the tune", () => {
  const result = parseAbc(
    "X:1\nT:Two voices\nM:2/4\nL:1/4\nV:1\nV:2\nK:C\nV:1\nc d|\nV:2\nC, G,|\n",
  );
  expect(result.voiceIds).toEqual(["1", "2"]);
  expect(result.events.map((e) => [e.voiceId, e.notes[0].label, e.startBeat])).toEqual([
    ["1", "C5", 0],
    ["2", "C3", 0],
    ["1", "D5", 1],
    ["2", "G3", 1],
  ]);
});

test("a tune without notes says there is nothing to play", () => {
  const result = parseAbc("X:1\nT:Empty\nK:C\n% only a comment\n");
  expect(result.events).toEqual([]);
  expect(result.errors).toContain(
    "No playable notes or chord symbols were found in this ABC text.",
  );
});

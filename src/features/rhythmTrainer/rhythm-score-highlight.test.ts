// @vitest-environment jsdom
/** The Rhythm Trainer's score highlight: each engraved note is tied to the
 * same attack key that drives the buttons and the timeline, and only the
 * sounding attacks are lit. The SVG stands in for abcjs output with its
 * `abcjs-note` and `abcjs-vN` classes. */
import { beforeEach, expect, test } from "vitest";
import type { ButtonKind, DiagramButton } from "../../types";
import { rhythmEventKey, type RhythmEvent, type RhythmExercise } from "./rhythmModel";
import { highlightRhythmScoreNotes, mapRhythmScoreNotes } from "./rhythmScoreHighlight";

const button = (kind: ButtonKind, pitchClass = "C"): DiagramButton => ({
  id: `${kind}-${pitchClass}`,
  x: 0,
  y: 0,
  row: 0,
  column: 0,
  kind,
  pitchClass,
});

const attack = (
  hand: "bass" | "treble",
  bar: number,
  startUnit: number,
  kinds: ButtonKind[],
): RhythmEvent => ({
  hand,
  bar,
  startUnit,
  durationUnits: 1,
  buttons: kinds.map((kind) => button(kind)),
  label: `${hand} ${bar}:${startUnit}`,
  gain: 1,
});

function exercise(events: RhythmEvent[], barCount = 2): RhythmExercise {
  return {
    meter: "2/4",
    barUnits: 2,
    barCount,
    harmonicRoots: [],
    harmonicLabels: [],
    harmonicChordNames: [],
    harmonicSymbols: [],
    events,
    missing: [],
    selectedTemplate: undefined,
  };
}

/** An engraved score: per voice, its notes in written order; rests are separate groups. */
function engrave(voices: Record<number, number>, rests = 0) {
  const groups = Object.entries(voices).flatMap(([voice, count]) =>
    Array.from({ length: count }, () => `<g class="abcjs-note abcjs-v${voice}"></g>`),
  );
  const restGroups = Array.from({ length: rests }, () => `<g class="abcjs-rest abcjs-v1"></g>`);
  document.body.innerHTML = `<div id="host"><svg>${restGroups.join("")}${groups.join("")}</svg></div>`;
  return document.getElementById("host") as HTMLElement;
}

const keysOfVoice = (host: HTMLElement, voice: number) =>
  Array.from(host.querySelectorAll(`.abcjs-note.abcjs-v${voice}`)).map((node) =>
    node.getAttribute("data-rhythm-key"),
  );

beforeEach(() => {
  document.body.innerHTML = "";
});

test("nothing is mapped before the score has been engraved", () => {
  document.body.innerHTML = `<div id="host"></div>`;
  const host = document.getElementById("host") as HTMLElement;
  expect(mapRhythmScoreNotes(host, exercise([]))).toBe(false);
});

test("treble and bass notes take their attacks' keys in bar and beat order", () => {
  // Events arrive out of order; the score is in time order.
  const trebleLate = attack("treble", 1, 0, ["treble-note"]);
  const trebleEarly = attack("treble", 0, 0, ["treble-note"]);
  const bassSecond = attack("bass", 0, 1, ["bass-root"]);
  const bassFirst = attack("bass", 0, 0, ["bass-root"]);
  const bassBarTwo = attack("bass", 1, 0, ["bass-root"]);
  const host = engrave({ 0: 2, 1: 3 }, 2);
  expect(
    mapRhythmScoreNotes(
      host,
      exercise([trebleLate, bassSecond, trebleEarly, bassBarTwo, bassFirst]),
    ),
  ).toBe(true);
  expect(keysOfVoice(host, 0)).toEqual([rhythmEventKey(trebleEarly), rhythmEventKey(trebleLate)]);
  expect(keysOfVoice(host, 1)).toEqual([
    rhythmEventKey(bassFirst),
    rhythmEventKey(bassSecond),
    rhythmEventKey(bassBarTwo),
  ]);
  expect(host.querySelector(".abcjs-rest[data-rhythm-key]")).toBeNull();
});

test("with a separate chord voice, bass buttons and chord buttons map to their own voices", () => {
  const bass = attack("bass", 0, 0, ["bass-root"]);
  const chord = attack("bass", 0, 1, ["chord-major"]);
  const counterbass = attack("bass", 1, 0, ["bass-counterbass"]);
  const both = attack("bass", 1, 1, ["bass-root", "chord-dominant7"]);
  const host = engrave({ 0: 0, 1: 3, 2: 2 });
  mapRhythmScoreNotes(host, exercise([bass, chord, counterbass, both]));
  expect(keysOfVoice(host, 1)).toEqual([
    rhythmEventKey(bass),
    rhythmEventKey(counterbass),
    rhythmEventKey(both),
  ]);
  // One attack with bass and chord buttons lights a note in each voice.
  expect(keysOfVoice(host, 2)).toEqual([rhythmEventKey(chord), rhythmEventKey(both)]);
});

test("a voice whose note count differs from its attacks is left unmapped rather than mismatched", () => {
  const host = engrave({ 0: 3, 1: 1 });
  mapRhythmScoreNotes(
    host,
    exercise([attack("treble", 0, 0, ["treble-note"]), attack("bass", 0, 0, ["bass-root"])]),
  );
  expect(keysOfVoice(host, 0)).toEqual([null, null, null]);
  expect(keysOfVoice(host, 1)).toEqual([rhythmEventKey(attack("bass", 0, 0, ["bass-root"]))]);
});

test("mapping again replaces the previous keys and clears the lit notes", () => {
  const first = attack("treble", 0, 0, ["treble-note"]);
  const host = engrave({ 0: 1 });
  mapRhythmScoreNotes(host, exercise([first]));
  highlightRhythmScoreNotes(host, new Set([rhythmEventKey(first)]));
  const note = host.querySelector(".abcjs-note") as Element;
  expect(note.classList.contains("rhythm-score-active")).toBe(true);
  // The next exercise has a different number of treble attacks: the old key must not survive.
  mapRhythmScoreNotes(
    host,
    exercise([attack("treble", 0, 0, ["treble-note"]), attack("treble", 0, 1, ["treble-note"])]),
  );
  expect(note.hasAttribute("data-rhythm-key")).toBe(false);
  expect(note.classList.contains("rhythm-score-active")).toBe(false);
});

test("only the notes of the sounding attacks are lit, and they go out when the attack ends", () => {
  const events = [
    attack("treble", 0, 0, ["treble-note"]),
    attack("treble", 0, 1, ["treble-note"]),
    attack("bass", 0, 0, ["bass-root"]),
    attack("bass", 0, 1, ["bass-root"]),
  ];
  const host = engrave({ 0: 2, 1: 2 });
  mapRhythmScoreNotes(host, exercise(events, 1));
  const lit = () =>
    Array.from(host.querySelectorAll(".rhythm-score-active")).map((node) =>
      node.getAttribute("data-rhythm-key"),
    );
  highlightRhythmScoreNotes(host, new Set([rhythmEventKey(events[0]), rhythmEventKey(events[2])]));
  expect(lit()).toEqual([rhythmEventKey(events[0]), rhythmEventKey(events[2])]);
  highlightRhythmScoreNotes(host, new Set([rhythmEventKey(events[3])]));
  expect(lit()).toEqual([rhythmEventKey(events[3])]);
  highlightRhythmScoreNotes(host, new Set());
  expect(lit()).toEqual([]);
});

test("highlighting without a score host does nothing", () => {
  expect(() => highlightRhythmScoreNotes(null, new Set(["treble:0:0:1"]))).not.toThrow();
});

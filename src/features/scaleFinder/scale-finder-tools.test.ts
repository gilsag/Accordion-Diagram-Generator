/** The treble Scale Finder's path: one octave from the root in octave 4, one
 * button per scale degree, on the rows the player allows, each step close to
 * the one before. Checked on the real C-system, B-system and piano trebles. */
import { expect, test } from "vitest";
import { trebleButtonsFor, type SideButtonSettings } from "../../app/sideButtons";
import { PITCH_INDEX } from "../../music";
import type { DiagramButton, FinderScalePattern, TrebleLayout } from "../../types";
import {
  getScaleFinderTrebleButtons,
  intervalsForScaleFinder,
  SCALE_FINDER_OPTIONS,
} from "./scaleFinderTools";

const settings: SideButtonSettings = {
  basses: "96",
  stradellaAccidental: "natural",
  trebleLayout: "c-system",
  trebleRows: 5,
  trebleSize: "full",
  pianoTrebleRange: "three-octave",
  buttonSize: 28,
  spacing: 2.3,
  diagramVerticalSpacing: 0,
  pianoKeyWidthScale: 1,
  pianoKeyHeightScale: 1,
  pianoBlackKeyWidthScale: 1,
  pianoBlackKeyHeightScale: 1,
  trebleAngle: 30,
  showTrebleOctaves: true,
};
const trebleFor = (trebleLayout: TrebleLayout) => trebleButtonsFor({ ...settings, trebleLayout });
const cSystem = trebleFor("c-system");

/** Absolute semitones above C0, as the path's buttons sound. */
const absolute = (button: DiagramButton) =>
  (button.soundOctave ?? button.octave ?? 0) * 12 + PITCH_INDEX[button.pitchClass ?? ""];

test("every scale in the menu is one octave from the root to the root above", () => {
  expect(SCALE_FINDER_OPTIONS).toHaveLength(10);
  for (const { value } of SCALE_FINDER_OPTIONS) {
    const intervals = intervalsForScaleFinder(value);
    expect(intervals[0], value).toBe(0);
    expect(intervals.at(-1), value).toBe(12);
    expect(
      intervals.every((step, i) => i === 0 || step > intervals[i - 1]),
      value,
    ).toBe(true);
  }
});

test("the scales have their documented degrees", () => {
  expect(intervalsForScaleFinder("major-scale")).toEqual([0, 2, 4, 5, 7, 9, 11, 12]);
  expect(intervalsForScaleFinder("harmonic-minor-scale")).toEqual([0, 2, 3, 5, 7, 8, 11, 12]);
  expect(intervalsForScaleFinder("phrygian-dominant-scale")).toEqual([0, 1, 4, 5, 7, 8, 10, 12]);
  expect(intervalsForScaleFinder("double-harmonic-major-scale")).toEqual([
    0, 1, 4, 5, 7, 8, 11, 12,
  ]);
  expect(intervalsForScaleFinder("minor-pentatonic-scale")).toEqual([0, 3, 5, 7, 10, 12]);
  expect(intervalsForScaleFinder("minor-blues-scale")).toEqual([0, 3, 5, 6, 7, 10, 12]);
  expect(intervalsForScaleFinder("chromatic-scale")).toHaveLength(13);
  expect(intervalsForScaleFinder("unknown" as FinderScalePattern)).toEqual([0]);
});

test("C major on the C-system climbs C4 to C5 with one button per degree", () => {
  const path = getScaleFinderTrebleButtons(cSystem, "C", "major-scale", 5);
  expect(path.map((b) => b.pitchClass)).toEqual(["C", "D", "E", "F", "G", "A", "B", "C"]);
  expect(path.map(absolute)).toEqual([0, 2, 4, 5, 7, 9, 11, 12].map((step) => 48 + step));
  expect(new Set(path.map((b) => b.id)).size).toBe(path.length);
  expect(path.every((b) => b.kind === "treble-note")).toBe(true);
});

test("every scale and root finds a complete path on the full C-system, B-system and piano", () => {
  let checked = 0;
  for (const layout of ["c-system", "b-system", "piano"] as const) {
    const buttons = trebleFor(layout);
    for (const root of Object.keys(PITCH_INDEX).filter((name) => !name.includes("b"))) {
      for (const { value } of SCALE_FINDER_OPTIONS) {
        const path = getScaleFinderTrebleButtons(buttons, root, value, 5);
        const intervals = intervalsForScaleFinder(value);
        expect(path.length, `${layout} ${root} ${value}`).toBe(intervals.length);
        const rootAbsolute = 48 + PITCH_INDEX[root];
        expect(path.map(absolute)).toEqual(intervals.map((step) => rootAbsolute + step));
        checked += 1;
      }
    }
  }
  expect(checked).toBe(3 * 12 * SCALE_FINDER_OPTIONS.length);
});

test("the root is the leftmost button for that note, and each step stays near the last", () => {
  // A root that the five-row keyboard repeats on its outer rows.
  const candidatesFor = (root: string) =>
    cSystem.filter(
      (b) => b.kind === "treble-note" && b.pitchClass === root && (b.soundOctave ?? b.octave) === 4,
    );
  const root = Object.keys(PITCH_INDEX).find((name) => candidatesFor(name).length > 1);
  expect(root).toBeDefined();
  const rootCandidates = candidatesFor(root!);
  const path = getScaleFinderTrebleButtons(cSystem, root!, "natural-minor-scale", 5);
  expect(path[0].column).toBe(Math.min(...rootCandidates.map((b) => b.column)));
  for (let i = 1; i < path.length; i += 1) {
    const previous = path[i - 1];
    const same = cSystem.filter(
      (b) =>
        b.kind === "treble-note" &&
        b.pitchClass === path[i].pitchClass &&
        (b.soundOctave ?? b.octave) === (path[i].soundOctave ?? path[i].octave),
    );
    const distance = (b: DiagramButton) => Math.hypot(b.x - previous.x, b.y - previous.y);
    expect(distance(path[i])).toBeCloseTo(Math.min(...same.map(distance)), 3);
  }
});

test("the row limit keeps the path on the first rows", () => {
  for (const rowLimit of [3, 4, 5] as const) {
    const path = getScaleFinderTrebleButtons(cSystem, "G", "chromatic-scale", rowLimit);
    expect(path).toHaveLength(13);
    expect(path.every((b) => b.row < rowLimit)).toBe(true);
  }
});

test("an unknown root gives an empty path", () => {
  expect(getScaleFinderTrebleButtons(cSystem, "H", "major-scale", 5)).toEqual([]);
});

test("notes outside the keyboard are left out instead of being replaced", () => {
  // Only the notes C4 to G4 exist on this keyboard.
  const short = cSystem.filter((b) => {
    const pitch = absolute(b);
    return pitch >= 48 && pitch <= 55;
  });
  const path = getScaleFinderTrebleButtons(short, "C", "major-scale", 5);
  expect(path.map((b) => b.pitchClass)).toEqual(["C", "D", "E", "F", "G"]);
});

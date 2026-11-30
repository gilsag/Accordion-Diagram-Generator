/** The spacing filter picks other realizations rather than reshaping one, so
 * the Finder names every close pair and says what the filter hid. Example
 * from an accordion forum: Dm(maj9) on the default 96-bass layout. */
import assert from "node:assert/strict";
import { test } from "vitest";
import { getStradellaChordFinderResults } from "../stradellaChordFinderTools";
import { generateStradella } from "../../../instrument/stradella";
import {
  analyzeConfiguredStradellaVoicing,
  DEFAULT_STRADELLA_REGISTER_MODEL,
} from "./registerModel";
import { analyzeVoicingDensity } from "./voicingDensity";

const layout = generateStradella("96", 28, 2.3, "natural");
const search = (gap: 0 | 2) =>
  getStradellaChordFinderResults(
    layout,
    "D",
    "minorMajor9",
    "bass-and-chords",
    true,
    3,
    5.5,
    null,
    DEFAULT_STRADELLA_REGISTER_MODEL,
    gap,
  ).filter((result) => result.playable);
const sounding = (buttons: Parameters<typeof analyzeConfiguredStradellaVoicing>[0]) =>
  analyzeConfiguredStradellaVoicing(buttons, "D", DEFAULT_STRADELLA_REGISTER_MODEL).notes;

test("The filter swaps realizations: F moves into the bass register", () => {
  const all = search(0);
  const filtered = search(2);
  const clustered = all.find(
    (result) => analyzeVoicingDensity(sounding(result.playbackButtons)).semitonePairs.length > 0,
  )!;
  assert.deepEqual(analyzeVoicingDensity(sounding(clustered.playbackButtons)).semitonePairs, [
    ["C#3", "D3"],
    ["E3", "F3"],
  ]);
  assert.equal(
    analyzeVoicingDensity(sounding(clustered.playbackButtons)).note,
    "close C#3–D3, E3–F3 semitones; 4-note close cluster",
  );
  assert.ok(!filtered.includes(clustered));
  assert.ok(
    filtered.some((result) =>
      sounding(result.playbackButtons).some((note) => note.pitchClass === "F" && note.octave === 2),
    ),
    "an option without semitone gaps puts F in the bass register",
  );
  assert.equal(all.length - filtered.length, 2, "the Finder can say two options are hidden");
});

// @vitest-environment jsdom
/** Harmony Explorer playback and the Harmony recording, rendered with React
 * and the real recording state: what a click sounds, what is recorded while
 * recording is on, and how the recording plays back one event per beat on the
 * audio clock. The sound engine is replaced so the test hears what is played. */
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { SoundOptions } from "../../audio/sound";
import { useHarmonyActions } from "./useHarmonyActions";
import { useHarmonyRecordingState } from "./useHarmonyRecording";
import type { HarmonyPlaybackStyle } from "./engine/types";

const sound = vi.hoisted(() => ({
  chords: [] as Array<{
    notes: string[];
    style: string;
    timing?: { at: number; durationMs: number };
  }>,
  relationships: [] as Array<{ from: string[]; to: string[]; style: string }>,
  stopAll: 0,
}));
vi.mock("../../audio/sound", () => ({
  audioClockNow: () => Date.now() / 1000,
  stopAllSound: () => {
    sound.stopAll += 1;
  },
  playHarmonyPitchClassChord: (
    notes: string[],
    _options: unknown,
    style: string,
    timing?: { at: number; durationMs: number },
  ) => sound.chords.push({ notes, style, timing }),
  playHarmonyRelationship: (from: string[], to: string[], _options: unknown, style: string) =>
    sound.relationships.push({ from, to, style }),
}));

const soundOptions = { enabled: true, volume: 0.5, articulation: 0.5 } as SoundOptions;

function renderActions(
  harmonyPlaybackStyle: HarmonyPlaybackStyle = "block",
  soundSequenceTempoBpm = 120,
) {
  return renderHook(() => {
    const recording = useHarmonyRecordingState();
    const actions = useHarmonyActions({
      ...recording,
      harmonyPlaybackStyle,
      soundOptions,
      soundSequenceTempoBpm,
    });
    return { recording, actions };
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  sound.chords.length = 0;
  sound.relationships.length = 0;
  sound.stopAll = 0;
});
afterEach(() => vi.useRealTimers());

test("a chord click plays the chord's notes in the chosen style", () => {
  const { result } = renderActions();
  result.current.actions.playHarmonyChord(9, "minor7", "arpeggio");
  expect(sound.chords).toEqual([{ notes: ["A", "C", "E", "G"], style: "arpeggio" }]);
});

test("a related chord in smooth voicing plays the move from the reference chord", () => {
  const { result } = renderActions();
  result.current.actions.playHarmonyChordRelationship(0, "major", 7, "dominant7", "block");
  expect(sound.relationships).toEqual([
    { from: ["C", "E", "G"], to: ["G", "B", "D", "F"], style: "block" },
  ]);
});

test("each root has its sector on the circle of fifths", () => {
  const { result } = renderActions();
  const { harmonyProgressionSectorIndex } = result.current.actions;
  expect([0, 7, 2, 5, 6].map(harmonyProgressionSectorIndex)).toEqual([0, 1, 2, 11, 6]);
  expect(harmonyProgressionSectorIndex(12)).toBe(0);
});

test("clicks are not recorded until recording is switched on", () => {
  const { result } = renderActions();
  act(() => {
    result.current.actions.handleHarmonyChordActivated(0, "major", 0);
    result.current.actions.playHarmonyNote(4);
  });
  expect(result.current.recording.harmonyRecordedProgression).toEqual([]);
  // The note still sounds.
  expect(sound.chords).toEqual([{ notes: ["E"], style: "block" }]);
});

test("while recording, chords and single notes are added in order with their own ids", () => {
  const { result } = renderActions();
  act(() => result.current.actions.toggleHarmonyProgressionRecording());
  expect(result.current.recording.harmonyProgressionRecording).toBe(true);
  act(() => result.current.actions.handleHarmonyChordActivated(7, "dominant7", 1));
  act(() => result.current.actions.playHarmonyNote(2));
  act(() => result.current.actions.handleHarmonyChordActivated(0, "major", 0));
  expect(result.current.recording.harmonyRecordedProgression).toEqual([
    { id: "harmony-progression-1", rootPc: 7, familyId: "dominant7", sectorIndex: 1 },
    { id: "harmony-note-2", kind: "note", pitchClass: 2, sectorIndex: 2 },
    { id: "harmony-progression-3", rootPc: 0, familyId: "major", sectorIndex: 0 },
  ]);
  act(() => result.current.actions.toggleHarmonyProgressionRecording());
  expect(result.current.recording.harmonyProgressionRecording).toBe(false);
});

test("a new progression chord takes the next id and its root's sector", () => {
  const { result } = renderActions();
  expect(result.current.actions.makeHarmonyProgressionChord(5, "minor")).toEqual({
    id: "harmony-progression-1",
    rootPc: 5,
    familyId: "minor",
    sectorIndex: 11,
  });
  expect(result.current.actions.makeHarmonyProgressionChord(5, "minor", 3).id).toBe(
    "harmony-progression-2",
  );
});

test("the recording plays one event per beat at the sequence tempo, then stops", async () => {
  const { result } = renderActions("arpeggio", 120);
  act(() => result.current.actions.toggleHarmonyProgressionRecording());
  act(() => result.current.actions.handleHarmonyChordActivated(0, "major", 0));
  act(() => result.current.actions.playHarmonyNote(9));
  act(() => result.current.actions.handleHarmonyChordActivated(7, "major", 1));
  sound.chords.length = 0;
  const start = Date.now() / 1000;
  act(() => result.current.actions.playHarmonyRecordedProgression());
  expect(result.current.recording.harmonyRecordedProgressionPlaying).toBe(true);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  // 120 BPM: a beat every half second, each sounding for half of it.
  expect(sound.chords.map(({ notes, style }) => ({ notes, style }))).toEqual([
    { notes: ["C", "E", "G"], style: "arpeggio" },
    { notes: ["A"], style: "block" },
    { notes: ["G", "B", "D"], style: "arpeggio" },
  ]);
  sound.chords.forEach((chord, index) => {
    expect(chord.timing?.at).toBeCloseTo(start + 0.04 + index * 0.5, 6);
    expect(chord.timing?.durationMs).toBe(250);
  });
  expect(result.current.recording.harmonyRecordedProgressionPlaying).toBe(false);
});

test("an empty recording does not start playback", () => {
  const { result } = renderActions();
  act(() => result.current.actions.playHarmonyRecordedProgression());
  expect(result.current.recording.harmonyRecordedProgressionPlaying).toBe(false);
  expect(sound.stopAll).toBe(0);
});

test("stopping the recording's playback cancels the beats still to come", async () => {
  const { result } = renderActions("block", 60);
  act(() => result.current.actions.toggleHarmonyProgressionRecording());
  for (const root of [0, 5, 7, 0]) {
    act(() => result.current.actions.handleHarmonyChordActivated(root, "major", 0));
  }
  sound.chords.length = 0;
  act(() => result.current.actions.playHarmonyRecordedProgression());
  await act(async () => {
    await vi.advanceTimersByTimeAsync(1100);
  });
  const heard = sound.chords.length;
  expect(heard).toBeGreaterThan(0);
  expect(heard).toBeLessThan(4);
  act(() => result.current.actions.stopHarmonyRecordedProgressionPlayback());
  expect(result.current.recording.harmonyRecordedProgressionPlaying).toBe(false);
  expect(sound.stopAll).toBeGreaterThan(0);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10_000);
  });
  expect(sound.chords.length).toBe(heard);
});

test("clearing the recording empties it and hides its score", () => {
  const { result } = renderActions();
  act(() => result.current.actions.toggleHarmonyProgressionRecording());
  act(() => result.current.actions.handleHarmonyChordActivated(0, "major", 0));
  act(() => result.current.recording.setHarmonyRecordedNotationVisible(true));
  act(() => result.current.actions.clearHarmonyRecordedProgression());
  expect(result.current.recording.harmonyRecordedProgression).toEqual([]);
  expect(result.current.recording.harmonyRecordedNotationVisible).toBe(false);
  expect(result.current.recording.harmonyRecordedProgressionPlaying).toBe(false);
});

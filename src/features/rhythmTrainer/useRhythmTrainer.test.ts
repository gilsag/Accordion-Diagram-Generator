// @vitest-environment jsdom
/** The Rhythm Trainer's state and transport, rendered with React: what each
 * control resets, what Play sounds and lights and when, and every way playback
 * stops. The sound engine is replaced so the test hears what the hook plays;
 * the rhythm model, patterns and progressions are the real ones. */
import { readFileSync } from "node:fs";
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { SoundOptions } from "../../audio/sound";
import type { ToolSection } from "../../app/toolRegistry";
import type { SideButtonSettings } from "../../app/sideButtons";
import { DEFAULT_STRADELLA_NOTATION } from "../../notation/stradellaNotation";
import type {
  BassPatternLibrary,
  ChordProgressionDefinition,
} from "../bassPatternPlayer/bassPatternPlayerTools";
import { DEFAULT_TREBLE_TEMPLATE_BY_METER, rhythmEventKey } from "./rhythmModel";
import { useRhythmTrainerState } from "./useRhythmTrainer";

const sound = vi.hoisted(() => {
  const listeners = new Set<() => void>();
  return {
    listeners,
    ready: true,
    generation: 0,
    played: [] as Array<{ id: string; at: number; durationMs: number; volume: number }>,
    clicks: [] as Array<{ at: number; accent: boolean }>,
    stopAll: 0,
    resolvePrepare: undefined as undefined | (() => void),
  };
});
vi.mock("../../audio/sound", () => ({
  audioClockNow: () => Date.now() / 1000,
  currentPlaybackGeneration: () => sound.generation,
  onStopAllSound: (listener: () => void) => {
    sound.listeners.add(listener);
    return () => sound.listeners.delete(listener);
  },
  playButtonSound: (
    button: { id: string },
    options: { volume: number },
    timing: { at: number; durationMs: number },
  ) => sound.played.push({ id: button.id, ...timing, volume: options.volume }),
  playMetronomeClick: (at: number, accent: boolean) => sound.clicks.push({ at, accent }),
  prepareSamplesFor: () =>
    new Promise<void>((resolve) => {
      sound.resolvePrepare = resolve;
    }),
  samplesReadyFor: () => sound.ready,
  stopAllSound: () => {
    sound.stopAll += 1;
    sound.generation += 1;
  },
}));

const sideButtonSettings: SideButtonSettings = {
  basses: "120",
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
const bassPatterns = (
  JSON.parse(readFileSync("public/bass-patterns/bass-patterns.json", "utf8")) as BassPatternLibrary
).patterns;
const chordProgressions = JSON.parse(
  readFileSync("public/chord-progressions/chord-progressions.json", "utf8"),
) as ChordProgressionDefinition[];
const soundOptions: SoundOptions = {
  enabled: true,
  volume: 0.5,
  source: "synth",
  laMelodiosaTrebleRegister: "I",
  laMelodiosaBassRegister: "I",
  waveform: "sine",
  voicePreset: "custom",
  noteDurationMs: 600,
  articulation: 1,
  countIn: false,
  metronome: false,
  sequenceTempoBpm: 100,
  musetteDetuneCents: 0,
  attackMs: 5,
  releaseMs: 50,
  stradellaBassVoicing: "single",
} as unknown as SoundOptions;

type Props = { activeToolSection: ToolSection; soundOptions: SoundOptions };
function renderTrainer(overrides: Partial<Props> = {}) {
  const stopOtherPlayback = vi.fn();
  const hook = renderHook(
    (props: Props) =>
      useRhythmTrainerState({
        sideButtonSettings,
        bassPatterns,
        chordProgressions,
        soundOptions: props.soundOptions,
        activeToolSection: props.activeToolSection,
        stopOtherPlayback,
        notationPreferences: DEFAULT_STRADELLA_NOTATION,
      }),
    { initialProps: { activeToolSection: "rhythmTrainer", soundOptions, ...overrides } },
  );
  return { ...hook, stopOtherPlayback };
}

beforeEach(() => {
  vi.useFakeTimers();
  sound.played.length = 0;
  sound.clicks.length = 0;
  sound.stopAll = 0;
  sound.ready = true;
  sound.listeners.clear();
});
afterEach(() => {
  vi.useRealTimers();
});

test("the trainer starts on an oom-pah-pah waltz over I–IV–V–I in C, ready to play", () => {
  const { result } = renderTrainer();
  const state = result.current;
  expect(state.meter).toBe("3/4");
  expect(state.bassStyleId).toBe("oom-pah-pah");
  expect(state.trebleTemplateId).toBe(DEFAULT_TREBLE_TEMPLATE_BY_METER["3/4"]);
  expect(state.keyRoot).toBe("C");
  expect(state.progression?.id).toBe("i-iv-v-i");
  expect(state.tempo).toBe(80);
  expect(state.repeats).toBe(2);
  expect(state.exercise.harmonicRoots).toEqual(["C", "F", "G", "C"]);
  expect(state.exercise.missing).toEqual([]);
  expect(state.availableStyles.every((s) => s.meter === "3/4")).toBe(true);
  expect(state.availableTemplates.every((t) => t.meter === "3/4")).toBe(true);
  expect(state.canPlay).toBe(true);
  expect(state.playing).toBe(false);
});

test("with sound switched off there is nothing to play", () => {
  const { result } = renderTrainer({ soundOptions: { ...soundOptions, enabled: false } });
  expect(result.current.canPlay).toBe(false);
  act(() => void result.current.play());
  expect(result.current.playing).toBe(false);
});

test("a new meter brings its own first bass style and default treble rhythm", () => {
  const { result } = renderTrainer();
  act(() => result.current.changeMeter("6/8"));
  expect(result.current.meter).toBe("6/8");
  expect(result.current.availableStyles.map((s) => s.id)).toContain(result.current.bassStyleId);
  expect(result.current.availableStyles.every((s) => s.meter === "6/8")).toBe(true);
  expect(result.current.trebleTemplateId).toBe(DEFAULT_TREBLE_TEMPLATE_BY_METER["6/8"]);
  expect(result.current.exercise.meter).toBe("6/8");
  expect(result.current.exercise.missing).toEqual([]);
});

test("the other controls change the exercise they name", () => {
  const { result } = renderTrainer();
  act(() => result.current.changeRoot("G"));
  expect(result.current.exercise.harmonicRoots).toEqual(["G", "C", "D", "G"]);
  act(() => result.current.changeProgression("twelve-bar-blues"));
  expect(result.current.exercise.barCount).toBe(12);
  const template = result.current.availableTemplates.at(-1)!;
  act(() => result.current.changeTrebleTemplate(template.id));
  expect(result.current.exercise.selectedTemplate?.id).toBe(template.id);
  const style = result.current.availableStyles.find((s) => s.id !== "oom-pah-pah")!;
  act(() => result.current.changeBassStyle(style.id));
  expect(result.current.bassStyleId).toBe(style.id);
  act(() => result.current.changeTreblePitchMode("triad-up"));
  expect(result.current.treblePitchMode).toBe("triad-up");
  act(() => result.current.changeTempo(120));
  act(() => result.current.changeRepeats(1));
  expect([result.current.tempo, result.current.repeats]).toEqual([120, 1]);
  act(() => result.current.setNotationVisible(true));
  expect(result.current.notationVisible).toBe(true);
});

test("Play sounds every attack of every repeat on time, lights it, and stops at the end", async () => {
  const { result, stopOtherPlayback } = renderTrainer();
  act(() => result.current.changeRepeats(1));
  const { exercise } = result.current;
  const start = Date.now() / 1000;
  await act(async () => {
    await result.current.play();
  });
  expect(stopOtherPlayback).toHaveBeenCalledTimes(1);
  expect(result.current.playing).toBe(true);

  // 3/4 at 80: a quarter is 750 ms.
  const msUnit = 750;
  // Both hands attack on the first downbeat.
  const downbeat = exercise.events.filter((e) => e.bar === 0 && e.startUnit === 0);
  expect(downbeat.map((e) => e.hand).sort()).toEqual(["bass", "treble"]);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(45);
  });
  expect(result.current.activeButtonIdSet).toEqual(
    new Set(downbeat.flatMap((e) => e.buttons.map((b) => b.id))),
  );
  expect(result.current.activeRhythmKeys).toEqual(new Set(downbeat.map(rhythmEventKey)));

  await act(async () => {
    await vi.advanceTimersByTimeAsync(exercise.barCount * exercise.barUnits * msUnit + 500);
  });
  const expected = exercise.events
    .flatMap((event) =>
      event.buttons.map((button) => ({
        id: button.id,
        at: start + 0.04 + (event.startUnit * msUnit) / 1000,
      })),
    )
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  const heard = sound.played
    .map(({ id, at }) => ({ id, at }))
    .sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  expect(heard.length).toBe(expected.length);
  heard.forEach((note, i) => {
    expect(note.id).toBe(expected[i].id);
    expect(note.at).toBeCloseTo(expected[i].at, 6);
  });
  expect(result.current.playing).toBe(false);
  expect(result.current.activeButtonIdSet.size).toBe(0);
  expect(result.current.activeRhythmKeys.size).toBe(0);
});

test("an accented attack plays louder, never above full volume", async () => {
  const { result } = renderTrainer();
  act(() => result.current.changeRepeats(1));
  const accented = result.current.exercise.events.find((e) => e.gain > 1);
  expect(accented).toBeDefined();
  await act(async () => {
    await result.current.play();
    await vi.advanceTimersByTimeAsync(20_000);
  });
  const volumes = new Set(sound.played.map((n) => n.volume));
  expect(Math.max(...volumes)).toBeGreaterThan(soundOptions.volume);
  expect(Math.max(...volumes)).toBeLessThanOrEqual(1);
});

test("with the metronome and count-in on, a bar of clicks comes before the music", async () => {
  const { result } = renderTrainer({
    soundOptions: { ...soundOptions, countIn: true, metronome: true },
  });
  act(() => result.current.changeRepeats(1));
  const start = Date.now() / 1000;
  await act(async () => {
    await result.current.play();
    await vi.advanceTimersByTimeAsync(20_000);
  });
  const firstNote = Math.min(...sound.played.map((n) => n.at));
  // One 3/4 bar of count-in at 750 ms a beat.
  expect(firstNote).toBeCloseTo(start + 0.04 + 2.25, 6);
  const countIn = sound.clicks.filter((c) => c.at < firstNote - 1e-6);
  expect(countIn.map((c) => c.accent)).toEqual([true, false, false]);
  // Then one click per beat of the four bars.
  expect(sound.clicks.length - countIn.length).toBe(12);
});

test("Stop silences what is still to come and clears the highlights", async () => {
  const { result } = renderTrainer();
  await act(async () => {
    await result.current.play();
    await vi.advanceTimersByTimeAsync(1000);
  });
  const heardBeforeStop = sound.played.length;
  act(() => result.current.stop());
  expect(sound.stopAll).toBeGreaterThan(0);
  expect(result.current.playing).toBe(false);
  expect(result.current.activeButtonIdSet.size).toBe(0);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30_000);
  });
  expect(sound.played.length).toBe(heardBeforeStop);
});

test("changing a control while playing stops the trainer", async () => {
  const { result } = renderTrainer();
  await act(async () => {
    await result.current.play();
  });
  act(() => result.current.changeTempo(100));
  expect(result.current.playing).toBe(false);
  expect(result.current.positionUnit).toBe(0);
});

test("another player taking the sound stops the trainer without a second Stop", async () => {
  const { result } = renderTrainer();
  await act(async () => {
    await result.current.play();
    await vi.advanceTimersByTimeAsync(500);
  });
  const heard = sound.played.length;
  act(() => sound.listeners.forEach((listener) => listener()));
  expect(result.current.playing).toBe(false);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(30_000);
  });
  expect(sound.played.length).toBe(heard);
});

test("opening another tool stops the trainer", async () => {
  const { result, rerender } = renderTrainer();
  await act(async () => {
    await result.current.play();
  });
  rerender({ activeToolSection: "abcPlayer", soundOptions });
  expect(result.current.playing).toBe(false);
  expect(sound.stopAll).toBeGreaterThan(0);
});

test("samples still loading show as loading, and playback starts once they arrive", async () => {
  sound.ready = false;
  const { result } = renderTrainer();
  let playing!: Promise<void>;
  act(() => {
    playing = result.current.play();
  });
  expect(result.current.loading).toBe(true);
  expect(result.current.playing).toBe(false);
  await act(async () => {
    sound.resolvePrepare?.();
    await playing;
  });
  expect(result.current.loading).toBe(false);
  expect(result.current.playing).toBe(true);
});

test("Stop while samples load cancels the start", async () => {
  sound.ready = false;
  const { result } = renderTrainer();
  let playing!: Promise<void>;
  act(() => {
    playing = result.current.play();
  });
  act(() => result.current.stop());
  await act(async () => {
    sound.resolvePrepare?.();
    await playing;
    await vi.advanceTimersByTimeAsync(30_000);
  });
  expect(result.current.playing).toBe(false);
  expect(result.current.loading).toBe(false);
  expect(sound.played).toHaveLength(0);
});

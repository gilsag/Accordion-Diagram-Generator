/** A melody to hear over the progression: ABC notes, one bar per chord in the
 * rhythm's meter. Parsing needs the ABC engine, which loads lazily (see
 * useProgressionMelody); this module only describes and slices the result. */
import type { ProgressionRhythmPattern } from "../../../audio/sound";
import type { DiagramButton } from "../../../types";

/** A melody note in progression beats (beat 0 is the first chord's first beat). */
export type ProgressionMelodyNote = {
  startBeat: number;
  durationBeats: number;
  notes: { pitchClass: string; octave: number }[];
};

export function beatsPerChord(pattern: ProgressionRhythmPattern) {
  return pattern === "march" ? 4 : pattern === "waltz" ? 3 : pattern === "oom-pah" ? 2 : 1;
}

/** The meter in which one bar lasts exactly one chord. */
export function melodyMeter(pattern: ProgressionRhythmPattern) {
  return `${beatsPerChord(pattern)}/4`;
}

/** Notes only ("F2 E2 | D4") get a header in the rhythm's meter with eighth
 * notes as the unit length, in C. A melody with its own K: line is kept as
 * written, so it may set its own key and unit length. */
export function melodyAbc(text: string, pattern: ProgressionRhythmPattern) {
  if (/^\s*K:/m.test(text)) return /^\s*X:/m.test(text) ? text : `X:1\n${text}`;
  return `X:1\nM:${melodyMeter(pattern)}\nL:1/8\nK:C\n${text}\n`;
}

/** The notes heard between two beats, timed from the first. */
export function melodySegment(
  melody: readonly ProgressionMelodyNote[],
  fromBeat: number,
  toBeat: number,
): ProgressionMelodyNote[] {
  return melody
    .filter((note) => note.startBeat >= fromBeat - 1e-6 && note.startBeat < toBeat - 1e-6)
    .map((note) => ({
      ...note,
      startBeat: note.startBeat - fromBeat,
      durationBeats: Math.min(note.durationBeats, toBeat - note.startBeat),
    }));
}

/** The chords a comparison loop plays: the one before, the compared chord,
 * and the two after, as far as the progression goes. */
export function compareWindow(index: number, stepCount: number) {
  return { first: Math.max(0, index - 1), last: Math.min(stepCount - 1, index + 2) };
}

/** Stand-in treble buttons for the melody's pitches, so playback can load
 * their samples before it starts. They are never drawn. */
export function melodySampleButtons(melody: readonly ProgressionMelodyNote[]): DiagramButton[] {
  const seen = new Map<string, DiagramButton>();
  for (const { notes } of melody)
    for (const { pitchClass, octave } of notes) {
      const id = `melody-${pitchClass}${octave}`;
      if (!seen.has(id))
        seen.set(id, {
          id,
          x: 0,
          y: 0,
          row: 0,
          column: 0,
          kind: "treble-note",
          pitchClass,
          octave,
          soundOctave: octave,
        });
    }
  return [...seen.values()];
}

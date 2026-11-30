/** The notes that move by step between two neighbouring chords, in the
 * configured Stradella registers: what an ear follows through a line cliché
 * such as Dm(maj9) → Dm9 → Dm6 (C♯ → C → B). */
import type { DiagramButton } from "../../../types";
import {
  analyzeConfiguredStradellaVoicing,
  type StradellaRegisterModel,
} from "../../stradellaChordFinder/engine/registerModel";

export type MovingVoice = {
  from: { pitchClass: string; octave: number; midi: number };
  to: { pitchClass: string; octave: number; midi: number };
};

type Pitch = MovingVoice["from"];

function soundingPitches(buttons: readonly DiagramButton[], model: StradellaRegisterModel) {
  const byMidi = new Map<number, Pitch>();
  for (const note of analyzeConfiguredStradellaVoicing(buttons, null, model).notes)
    byMidi.set(note.midi, { pitchClass: note.pitchClass, octave: note.octave, midi: note.midi });
  return byMidi;
}

/** Notes of the first chord that the second replaces with a note one or two
 * semitones away, paired nearest first. Notes both chords share hold, and are
 * not listed. */
export function movingVoices(
  before: readonly DiagramButton[],
  after: readonly DiagramButton[],
  model: StradellaRegisterModel,
): MovingVoice[] {
  const a = soundingPitches(before, model);
  const b = soundingPitches(after, model);
  const leaving = [...a.values()].filter((pitch) => !b.has(pitch.midi));
  const arriving = [...b.values()].filter((pitch) => !a.has(pitch.midi));
  const pairs = leaving
    .flatMap((from) =>
      arriving
        .map((to) => ({ from, to, distance: Math.abs(to.midi - from.midi) }))
        .filter(({ distance }) => distance <= 2),
    )
    .sort((x, y) => x.distance - y.distance || x.from.midi - y.from.midi);
  const used = new Set<number>();
  const moves: MovingVoice[] = [];
  for (const { from, to } of pairs) {
    if (used.has(from.midi) || used.has(1000 + to.midi)) continue;
    used.add(from.midi);
    used.add(1000 + to.midi);
    moves.push({ from, to });
  }
  return moves.sort((x, y) => x.from.midi - y.from.midi);
}

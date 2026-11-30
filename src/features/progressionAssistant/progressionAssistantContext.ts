import { createToolContext } from "../../app/tools/createToolContext";
import type { ProgressionSearchSettings } from "./engine/progression";
import type { MovingVoice } from "./engine/movingVoices";
import type {
  useHarmonyProgressionResults,
  useHarmonyProgressionState,
} from "./useProgressionAssistant";
import type { useProgressionNotation } from "./useProgressionNotation";

export type ProgressionAssistantState = ReturnType<typeof useHarmonyProgressionState> & {
  /** Shows or hides the progression's score, hiding the players' scores. */
  toggleHarmonyProgressionNotation(): void;
};
export const [ProgressionAssistantContext, useProgressionAssistant] =
  createToolContext<ProgressionAssistantState>("useProgressionAssistant");

/** What the tool derives from its state and the diagram's buttons. */
export type ProgressionAssistantOutput = ReturnType<typeof useHarmonyProgressionResults> &
  ReturnType<typeof useProgressionNotation> & {
    /** Plays the optimized plan with the chosen rhythm. */
    playOptimizedHarmonyProgression(): void;
    /** Shows a step of the plan on the Stradella side, from its row in the
     * results panel or its notes button. */
    previewHarmonyProgressionStepOnStradella(index: number): void;
    progressionSearch: ProgressionSearchSettings;
    /** Compare this chord: hold the other chords as they are now. */
    startComparing(id: string): void;
    /** Done: the compared chord keeps its option; the others follow the plan. */
    stopComparing(): void;
    /** The compared chord's next or previous option, without stopping the loop. */
    stepComparedRealization(direction: -1 | 1): void;
    /** Why the typed melody could not be read, or null. */
    harmonyProgressionMelodyError: string | null;
    /** Per step, the notes that moved into it by a semitone or a tone. */
    harmonyProgressionMovingVoices: MovingVoice[][];
  };
export const [ProgressionAssistantOutputContext, useProgressionAssistantOutput] =
  createToolContext<ProgressionAssistantOutput>("useProgressionAssistantOutput");

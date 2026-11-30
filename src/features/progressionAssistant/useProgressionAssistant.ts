import { useEffect, useMemo, useRef, useState } from "react";
import type { AccidentalMode, BassCount } from "../../types";
import type { FinderChordPattern } from "../../types";
import type { HarmonyProgressionChord } from "./engine/progression";
import {
  optimizeStradellaProgression,
  progressionRealizationsForChord,
  progressionRealizationKey,
  type ProgressionSearchSettings,
} from "./engine/progression";
import type { ProgressionRhythmPattern } from "../../audio/sound";
import { generateStradella } from "../../instrument/stradella";
import { progressionNoteStep } from "./progressionNoteSelection";

/** Owns the Progression Assistant's progression, optimization preferences,
 * pinned realizations, preview and score state. The recording it may receive
 * belongs to Harmony Explorer (`useHarmonyRecordingState`), which also numbers
 * the chords. Imported settings only change the optimization preferences.
 */
export function useHarmonyProgressionState() {
  const [harmonyProgression, setHarmonyProgression] = useState<HarmonyProgressionChord[]>([]);
  const [harmonyProgressionManualRoot, setHarmonyProgressionManualRoot] = useState("C");
  const [harmonyProgressionManualPattern, setHarmonyProgressionManualPattern] =
    useState<FinderChordPattern>("major-triad");
  const [harmonyProgressionHandMovementWeight, setHarmonyProgressionHandMovementWeight] =
    useState(0.65);
  const [harmonyProgressionVoiceLeadingWeight, setHarmonyProgressionVoiceLeadingWeight] =
    useState(0.35);
  // Root position for every chord (falling back to any bass when impossible),
  // or any bass. Saved setting.
  const [harmonyProgressionRootPosition, setHarmonyProgressionRootPosition] = useState(true);
  const [harmonyProgressionRhythmPattern, setHarmonyProgressionRhythmPattern] =
    useState<ProgressionRhythmPattern>("block");
  const [harmonyProgressionRealizationKeys, setHarmonyProgressionRealizationKeys] = useState<
    Record<string, string>
  >({});
  const [harmonyProgressionPreviewIndex, setHarmonyProgressionPreviewIndex] = useState<
    number | null
  >(null);
  // The eye owns one optional chord identity, independently of transport position.
  const [harmonyProgressionNoteStepId, setHarmonyProgressionNoteStepId] = useState<string | null>(
    null,
  );
  const [harmonyProgressionActiveButtonIds, setHarmonyProgressionActiveButtonIds] = useState<
    string[]
  >([]);
  const [harmonyProgressionPulseSilent, setHarmonyProgressionPulseSilent] = useState(false);
  const [harmonyProgressionNotationVisible, setHarmonyProgressionNotationVisible] = useState(false);
  const harmonyProgressionNotationRef = useRef<HTMLDivElement | null>(null);
  // Session-only: draw the plan's path (numbered steps) on the diagram. Off by default.
  const [progressionPathVisible, setProgressionPathVisible] = useState(false);
  // Compare this chord: the chord whose options are being compared, and the
  // realization every other chord had when the comparison began, so they stay
  // put while its options change. Session-only.
  const [harmonyProgressionCompareId, setHarmonyProgressionCompareId] = useState<string | null>(
    null,
  );
  const [harmonyProgressionCompareFrozenKeys, setHarmonyProgressionCompareFrozenKeys] = useState<
    Record<string, string>
  >({});
  // A melody heard over the progression, in ABC. Session-only, like the chords.
  const [harmonyProgressionMelody, setHarmonyProgressionMelody] = useState("");
  return {
    harmonyProgressionCompareId,
    setHarmonyProgressionCompareId,
    harmonyProgressionCompareFrozenKeys,
    setHarmonyProgressionCompareFrozenKeys,
    harmonyProgressionMelody,
    setHarmonyProgressionMelody,
    progressionPathVisible,
    setProgressionPathVisible,
    harmonyProgression,
    setHarmonyProgression,
    harmonyProgressionManualRoot,
    setHarmonyProgressionManualRoot,
    harmonyProgressionManualPattern,
    setHarmonyProgressionManualPattern,
    harmonyProgressionHandMovementWeight,
    setHarmonyProgressionHandMovementWeight,
    harmonyProgressionVoiceLeadingWeight,
    setHarmonyProgressionVoiceLeadingWeight,
    harmonyProgressionRootPosition,
    setHarmonyProgressionRootPosition,
    harmonyProgressionRhythmPattern,
    setHarmonyProgressionRhythmPattern,
    harmonyProgressionRealizationKeys,
    setHarmonyProgressionRealizationKeys,
    harmonyProgressionPreviewIndex,
    setHarmonyProgressionPreviewIndex,
    harmonyProgressionNoteStepId,
    setHarmonyProgressionNoteStepId,
    harmonyProgressionActiveButtonIds,
    setHarmonyProgressionActiveButtonIds,
    harmonyProgressionPulseSilent,
    setHarmonyProgressionPulseSilent,
    harmonyProgressionNotationVisible,
    setHarmonyProgressionNotationVisible,
    harmonyProgressionNotationRef,
  };
}

const NO_KEYS: Record<string, string> = {};

/** Optimization always uses a generated Stradella manual even if the workspace
 * currently displays treble or Harmony. The original physical button identity,
 * ranked realization and note/playback distinction are not rewritten here.
 */
export function useHarmonyProgressionResults({
  basses,
  buttonSize,
  spacing,
  stradellaAccidental,
  diagramVerticalSpacing,
  harmonyProgression,
  harmonyProgressionHandMovementWeight,
  harmonyProgressionVoiceLeadingWeight,
  harmonyProgressionRealizationKeys,
  harmonyProgressionPreviewIndex,
  harmonyProgressionNoteStepId,
  setHarmonyProgressionRealizationKeys,
  setHarmonyProgressionPreviewIndex,
  setHarmonyProgressionNoteStepId,
  harmonyProgressionActiveButtonIds,
  harmonyProgressionPulseSilent,
  harmonyProgressionCompareId = null,
  harmonyProgressionCompareFrozenKeys = NO_KEYS,
  activeToolSection,
  progressionSearch,
}: Pick<
  ReturnType<typeof useHarmonyProgressionState>,
  | "harmonyProgression"
  | "harmonyProgressionHandMovementWeight"
  | "harmonyProgressionVoiceLeadingWeight"
  | "harmonyProgressionRealizationKeys"
  | "setHarmonyProgressionRealizationKeys"
  | "harmonyProgressionPreviewIndex"
  | "setHarmonyProgressionPreviewIndex"
  | "harmonyProgressionNoteStepId"
  | "setHarmonyProgressionNoteStepId"
  | "harmonyProgressionActiveButtonIds"
  | "harmonyProgressionPulseSilent"
> &
  Partial<
    Pick<
      ReturnType<typeof useHarmonyProgressionState>,
      "harmonyProgressionCompareId" | "harmonyProgressionCompareFrozenKeys"
    >
  > & {
    basses: BassCount;
    buttonSize: number;
    spacing: number;
    stradellaAccidental: AccidentalMode;
    diagramVerticalSpacing: number;
    activeToolSection: string | null;
    /** Chord Finder limits, register model and bass rules shared with each chord's search. */
    progressionSearch: ProgressionSearchSettings;
  }) {
  /* Harmony progression optimization always targets the Stradella manual, even
     while the Harmony workspace is visible or the treble side was last active. */
  const harmonyProgressionStradellaButtons = useMemo(
    () =>
      generateStradella(basses, buttonSize, spacing, stradellaAccidental, diagramVerticalSpacing),
    [basses, buttonSize, spacing, stradellaAccidental, diagramVerticalSpacing],
  );

  const harmonyProgressionRealizationOptions = useMemo(
    () =>
      Object.fromEntries(
        harmonyProgression.map((chord) => [
          chord.id,
          progressionRealizationsForChord(
            harmonyProgressionStradellaButtons,
            chord,
            true,
            progressionSearch,
          ),
        ]),
      ),
    [harmonyProgression, harmonyProgressionStradellaButtons, progressionSearch],
  );

  // Removing a chord or changing physical layouts may
  // invalidate a pinned recipe. Return only that step to Auto, never silently
  // pin an unrelated recipe at the same original rank.
  useEffect(() => {
    const valid = new Set(
      Object.entries(harmonyProgressionRealizationOptions).flatMap(([id, options]) =>
        options.map(({ result }) => `${id}\n${progressionRealizationKey(result)}`),
      ),
    );
    const existing = Object.entries(harmonyProgressionRealizationKeys);
    if (existing.every(([id, key]) => valid.has(`${id}\n${key}`))) return;
    const next = Object.fromEntries(existing.filter(([id, key]) => valid.has(`${id}\n${key}`)));
    setHarmonyProgressionRealizationKeys(next);
  }, [
    harmonyProgressionRealizationKeys,
    harmonyProgressionRealizationOptions,
    setHarmonyProgressionRealizationKeys,
  ]);

  const validPinnedKeys = useMemo(() => {
    const valid = (keys: Record<string, string>) =>
      Object.fromEntries(
        Object.entries(keys).filter(([id, key]) =>
          (harmonyProgressionRealizationOptions[id] ?? []).some(
            ({ result }) => progressionRealizationKey(result) === key,
          ),
        ),
      );
    // While a chord is compared, the others keep the realization they had
    // when the comparison began; one chosen with the arrows since then wins.
    const frozen =
      harmonyProgressionCompareId === null
        ? {}
        : Object.fromEntries(
            Object.entries(harmonyProgressionCompareFrozenKeys).filter(
              ([id]) => id !== harmonyProgressionCompareId,
            ),
          );
    return valid({ ...frozen, ...harmonyProgressionRealizationKeys });
  }, [
    harmonyProgressionRealizationKeys,
    harmonyProgressionRealizationOptions,
    harmonyProgressionCompareId,
    harmonyProgressionCompareFrozenKeys,
  ]);

  const harmonyProgressionPlan = useMemo(
    () =>
      optimizeStradellaProgression(harmonyProgressionStradellaButtons, harmonyProgression, {
        allowApproximations: true,
        handMovementWeight: harmonyProgressionHandMovementWeight,
        voiceLeadingWeight: harmonyProgressionVoiceLeadingWeight,
        maxRealizationsPerChord: 5,
        fixedRealizationKeys: validPinnedKeys,
        search: progressionSearch,
      }),
    [
      harmonyProgressionStradellaButtons,
      harmonyProgression,
      harmonyProgressionHandMovementWeight,
      harmonyProgressionVoiceLeadingWeight,
      validPinnedKeys,
      progressionSearch,
    ],
  );

  useEffect(() => {
    if (!harmonyProgressionPlan.playable) {
      setHarmonyProgressionPreviewIndex(null);
      return;
    }
    setHarmonyProgressionPreviewIndex((current) =>
      current !== null && current >= harmonyProgressionPlan.steps.length ? null : current,
    );
  }, [
    harmonyProgressionPlan.playable,
    harmonyProgressionPlan.steps.length,
    setHarmonyProgressionPreviewIndex,
  ]);
  // Reordering never changes which chord the eye refers to; deleting it clears
  // only that presentation selection. No JSON setting is added.
  useEffect(() => {
    if (
      harmonyProgressionNoteStepId &&
      !harmonyProgression.some((chord) => chord.id === harmonyProgressionNoteStepId)
    ) {
      setHarmonyProgressionNoteStepId(null);
    }
  }, [harmonyProgression, harmonyProgressionNoteStepId, setHarmonyProgressionNoteStepId]);

  const harmonyProgressionNoteStep = progressionNoteStep(
    harmonyProgressionPlan,
    harmonyProgressionNoteStepId,
  );
  const progressionPreviewButtonIds = useMemo(() => {
    if (
      activeToolSection !== "progressionAssistant" ||
      (harmonyProgressionPreviewIndex === null && !harmonyProgressionNoteStep) ||
      harmonyProgressionActiveButtonIds.length > 0 ||
      harmonyProgressionPulseSilent ||
      !harmonyProgressionPlan.playable
    ) {
      return new Set<string>();
    }
    const step =
      harmonyProgressionNoteStep ??
      harmonyProgressionPlan.steps[harmonyProgressionPreviewIndex ?? -1];
    return new Set((step?.result.playbackButtons ?? []).map((button) => button.id));
  }, [
    activeToolSection,
    harmonyProgressionPreviewIndex,
    harmonyProgressionNoteStep,
    harmonyProgressionActiveButtonIds.length,
    harmonyProgressionPulseSilent,
    harmonyProgressionPlan,
  ]);

  const harmonyProgressionActiveButtonIdSet = useMemo(
    () => new Set(harmonyProgressionActiveButtonIds),
    [harmonyProgressionActiveButtonIds],
  );
  return {
    harmonyProgressionStradellaButtons,
    harmonyProgressionPlan,
    harmonyProgressionRealizationOptions,
    harmonyProgressionNoteStep,
    progressionPreviewButtonIds,
    harmonyProgressionActiveButtonIdSet,
  };
}

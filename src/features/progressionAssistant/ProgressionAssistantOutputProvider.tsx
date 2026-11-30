import { ScoreEntryProvider } from "../../app/notation/ScoreEntryProvider";
import type { ScoreEntry, ScoreToggle } from "../../app/notation/scoreEntries";
import { PlaybackTransportEntry } from "../../app/playback/PlaybackTransportEntry";
import type { PlaybackTransport } from "../../app/playback/playbackTransports";
import { usePlatformLanguage, usePlatformTools } from "../../app/platform/platformContexts";
import { lazy, useEffect, useMemo, useRef, type ReactNode } from "react";
import { ResultsEntryProvider } from "../../app/inspector/ResultsEntryProvider";
import { DiagramContributionProvider } from "../../app/diagram/DiagramContributionProvider";
import { useProgressionDiagramContribution } from "./useProgressionDiagramContribution";
import { enterProgressionAssistant } from "../../app/crossToolCommands";
import { useDiagramButtons } from "../../app/diagram/diagramButtonsContext";
import {
  usePlatformAppearance,
  usePlatformInstrument,
  usePlatformNavigation,
  usePlatformNotation,
  usePlatformPlayback,
  usePlatformSound,
  usePlatformSpelling,
} from "../../app/platform/platformContexts";
import { playButtonRhythmProgression } from "../../audio/sound";
import {
  progressionBassPulseButtons,
  progressionRealizationKey,
  type OptimizedProgressionPlan,
} from "./engine/progression";
import { movingVoices } from "./engine/movingVoices";
import {
  beatsPerChord,
  compareWindow,
  melodySampleButtons,
  melodySegment,
} from "./engine/progressionMelody";
import { useProgressionMelody } from "./useProgressionMelody";
import { useProgressionNotation } from "./useProgressionNotation";
import type { ProgressionSearchSettings } from "./engine/progression";
import { useStradellaChordFinder } from "../stradellaChordFinder/stradellaChordFinderContext";
import {
  ProgressionAssistantOutputContext,
  useProgressionAssistant,
} from "./progressionAssistantContext";
import { useHarmonyProgressionResults } from "./useProgressionAssistant";

const ProgressionResultsInspector = lazy(() =>
  import("./ProgressionResultsInspector").then((module) => ({
    default: module.ProgressionResultsInspector,
  })),
);

/** The optimized plan for the progression, its realization options, the
 * previewed step, what is lit, its rhythm pulses and score, and Play. */
export function ProgressionAssistantOutputProvider({ children }: { children: ReactNode }) {
  const { basses, stradellaRegisterModel } = usePlatformInstrument();
  const { buttonSize, spacing, diagramVerticalSpacing } = usePlatformAppearance();
  const { accidental } = usePlatformSpelling();
  const { activeToolSection } = usePlatformNavigation();
  const state = useProgressionAssistant();
  const {
    stradellaRequestedBassOnBassButton,
    finderMaxButtons,
    finderSpanColumns,
    stradellaMinimumNominalGap,
  } = useStradellaChordFinder();
  const { harmonyProgressionRootPosition } = state;

  // The assistant searches each chord with the Chord Finder's own limits,
  // register model and bass rules, so that with both weights at 0 every chord
  // gets the Chord Finder's first realization.
  const progressionSearch = useMemo<ProgressionSearchSettings>(
    () => ({
      rootPosition: harmonyProgressionRootPosition,
      requestedBassOnBassButton: stradellaRequestedBassOnBassButton,
      maxButtons: finderMaxButtons,
      spanColumns: finderSpanColumns,
      registerModel: stradellaRegisterModel,
      minimumNominalGap: stradellaMinimumNominalGap,
    }),
    [
      harmonyProgressionRootPosition,
      stradellaRequestedBassOnBassButton,
      finderMaxButtons,
      finderSpanColumns,
      stradellaRegisterModel,
      stradellaMinimumNominalGap,
    ],
  );
  const results = useHarmonyProgressionResults({
    ...state,
    basses,
    buttonSize,
    spacing,
    // Stradella buttons have no enharmonic spelling mode.
    stradellaAccidental: accidental === "enharmonic" ? "natural" : accidental,
    diagramVerticalSpacing,
    activeToolSection,
    progressionSearch,
  });
  const { buttons } = useDiagramButtons();
  const { coordinator, stopAllPlayback } = usePlatformTools();
  const { soundOptions, soundSequenceTempoBpm } = usePlatformSound();
  const { setSoundEnginePlayer, startWhenSamplesReady, soundEnginePlayer } = usePlatformPlayback();
  const { stradellaNotationMode, stradellaChordQualityLabels, stradellaMarkCounterbass } =
    usePlatformNotation();
  const { harmonyProgressionPlan } = results;
  const {
    harmonyProgressionRhythmPattern,
    setHarmonyProgressionActiveButtonIds,
    setHarmonyProgressionPulseSilent,
    setHarmonyProgressionPreviewIndex,
  } = state;
  const notation = useProgressionNotation({
    buttons,
    harmonyProgressionPlan,
    harmonyProgressionRhythmPattern,
    soundOptions,
    soundSequenceTempoBpm,
    stradellaNotationMode,
    stradellaChordQualityLabels,
    stradellaMarkCounterbass,
  });

  const melody = useProgressionMelody(
    state.harmonyProgressionMelody,
    harmonyProgressionRhythmPattern,
  );
  const compareIndex =
    harmonyProgressionPlan.playable && state.harmonyProgressionCompareId !== null
      ? harmonyProgressionPlan.steps.findIndex(
          (step) => step.chord.id === state.harmonyProgressionCompareId,
        )
      : -1;

  /** Plays steps first..last of a plan (all of it by default), with the
   * melody that falls under them; `onDone` runs when the last beat ends. */
  function playSteps(
    plan: OptimizedProgressionPlan,
    first: number,
    last: number,
    countIn: boolean,
    onDone: () => void,
  ) {
    const steps = plan.steps.slice(first, last + 1);
    const pulses = steps.map(notation.progressionRhythmPulses);
    const perChord = beatsPerChord(harmonyProgressionRhythmPattern);
    const notes = melodySegment(melody.notes, first * perChord, (last + 1) * perChord);
    startWhenSamplesReady([...pulses.flat(2), ...melodySampleButtons(notes)], () => {
      playButtonRhythmProgression(
        steps.map((step) => step.result.playbackButtons),
        soundOptions,
        harmonyProgressionRhythmPattern,
        {
          onActiveButtons: (buttonIds, progressionIndex) => {
            setHarmonyProgressionPulseSilent(buttonIds.length === 0);
            setHarmonyProgressionActiveButtonIds(buttonIds);
            setHarmonyProgressionPreviewIndex(first + progressionIndex);
          },
          onDone,
        },
        steps.map((step) => progressionBassPulseButtons(buttons, step)),
        pulses,
        { melody: notes, countIn },
      );
      // Set after the player's own stopAllSound(), which clears this state.
      if (soundOptions.enabled) setSoundEnginePlayer("progression");
    });
  }

  function finishPlayback() {
    setHarmonyProgressionActiveButtonIds([]);
    setHarmonyProgressionPulseSilent(false);
    setSoundEnginePlayer(null);
  }

  // A comparison loop reads the plan as it is when each pass starts, so a
  // newly chosen option is heard from the next pass on.
  const planRef = useRef(harmonyProgressionPlan);
  const compareIdRef = useRef(state.harmonyProgressionCompareId);
  useEffect(() => {
    planRef.current = harmonyProgressionPlan;
    compareIdRef.current = state.harmonyProgressionCompareId;
  });

  /** One pass of the comparison loop: the chord before the compared one, it,
   * and the two after; then the next pass, until Stop or Done. */
  function playComparePass(countIn: boolean) {
    const plan = planRef.current;
    const index = plan.playable
      ? plan.steps.findIndex((step) => step.chord.id === compareIdRef.current)
      : -1;
    if (index < 0) {
      finishPlayback();
      return;
    }
    const { first, last } = compareWindow(index, plan.steps.length);
    playSteps(plan, first, last, countIn, () => playComparePass(false));
  }

  function playOptimizedHarmonyProgression() {
    if (!harmonyProgressionPlan.playable) return;
    setHarmonyProgressionActiveButtonIds([]);
    setHarmonyProgressionPulseSilent(false);
    if (compareIndex >= 0) {
      playComparePass(true);
      return;
    }
    playSteps(
      harmonyProgressionPlan,
      0,
      harmonyProgressionPlan.steps.length - 1,
      true,
      finishPlayback,
    );
  }

  /** Compare this chord: every other chord keeps its current realization. */
  function startComparing(id: string) {
    if (!harmonyProgressionPlan.playable) return;
    stopAllPlayback();
    state.setHarmonyProgressionCompareFrozenKeys(
      Object.fromEntries(
        harmonyProgressionPlan.steps
          .filter((step) => step.chord.id !== id)
          .map((step) => [step.chord.id, progressionRealizationKey(step.result)]),
      ),
    );
    state.setHarmonyProgressionCompareId(id);
    const index = harmonyProgressionPlan.steps.findIndex((step) => step.chord.id === id);
    state.setHarmonyProgressionPreviewIndex(index >= 0 ? index : null);
  }

  /** Done: the compared chord keeps the option chosen; the others are free
   * to follow the plan again. */
  function stopComparing() {
    if (state.harmonyProgressionCompareId === null) return;
    stopAllPlayback();
    state.setHarmonyProgressionCompareId(null);
    state.setHarmonyProgressionCompareFrozenKeys({});
  }

  /** ← / → on the compared chord: the next option, without stopping the loop. */
  function stepComparedRealization(direction: -1 | 1) {
    const id = state.harmonyProgressionCompareId;
    if (id === null) return;
    const available = results.harmonyProgressionRealizationOptions[id] ?? [];
    if (available.length === 0) return;
    const choices = [null, ...available.map(({ result }) => progressionRealizationKey(result))];
    const position = Math.max(
      0,
      choices.indexOf(state.harmonyProgressionRealizationKeys[id] ?? null),
    );
    const selected = choices[(position + direction + choices.length) % choices.length];
    state.setHarmonyProgressionRealizationKeys((previous) => {
      const next = { ...previous };
      if (selected === null) delete next[id];
      else next[id] = selected;
      return next;
    });
    if (soundEnginePlayer !== "progression" && compareIndex >= 0)
      state.setHarmonyProgressionPreviewIndex(compareIndex);
  }

  // A compared chord that is removed ends the comparison.
  const { setHarmonyProgressionCompareId, setHarmonyProgressionCompareFrozenKeys } = state;
  useEffect(() => {
    if (
      state.harmonyProgressionCompareId !== null &&
      !state.harmonyProgression.some((chord) => chord.id === state.harmonyProgressionCompareId)
    ) {
      setHarmonyProgressionCompareId(null);
      setHarmonyProgressionCompareFrozenKeys({});
    }
  }, [
    state.harmonyProgression,
    state.harmonyProgressionCompareId,
    setHarmonyProgressionCompareId,
    setHarmonyProgressionCompareFrozenKeys,
  ]);

  // The notes that move by a semitone or a tone into each step.
  const harmonyProgressionMovingVoices = useMemo(
    () =>
      harmonyProgressionPlan.playable
        ? harmonyProgressionPlan.steps.map((step, index) =>
            index === 0
              ? []
              : movingVoices(
                  harmonyProgressionPlan.steps[index - 1].result.playbackButtons,
                  step.result.playbackButtons,
                  stradellaRegisterModel,
                ),
          )
        : [],
    [harmonyProgressionPlan, stradellaRegisterModel],
  );

  const { navigateToTool } = usePlatformNavigation();
  function previewHarmonyProgressionStepOnStradella(index: number) {
    const step = harmonyProgressionPlan.steps[index];
    if (!step) return;
    state.setHarmonyProgressionPreviewIndex(index);
    state.setHarmonyProgressionNoteStepId(step.chord.id);
    enterProgressionAssistant(
      {
        navigate: () => navigateToTool("progressionAssistant", { side: "stradella" }),
        clearPreview: () => state.setHarmonyProgressionPreviewIndex(null),
        disableStradellaFinder: () => coordinator.deactivateTool("stradellaChordFinder"),
        disableScaleFinder: () => coordinator.deactivateTool("scaleFinder"),
        disableTrebleChordFinder: () => coordinator.deactivateTool("chordFinder"),
        stopAbc: () => coordinator.stopTool("abcPlayer"),
        stopBassPattern: () => coordinator.stopTool("bassPatternPlayer"),
      },
      "preview",
    );
  }

  const value = {
    ...results,
    ...notation,
    progressionSearch,
    playOptimizedHarmonyProgression,
    previewHarmonyProgressionStepOnStradella,
    startComparing,
    stopComparing,
    stepComparedRealization,
    harmonyProgressionMelodyError: melody.error,
    harmonyProgressionMovingVoices,
  };
  const { t } = usePlatformLanguage();
  const { side } = usePlatformInstrument();
  // The assistant plays the Stradella side only.
  const playbackEntry: PlaybackTransport | null =
    side === "stradella"
      ? {
          label: t("ui.progressionAssistant"),
          state: soundEnginePlayer === "progression" ? "playing" : "stopped",
          canPlay: harmonyProgressionPlan.playable,
          onPlay: playOptimizedHarmonyProgression,
          onStop: stopAllPlayback,
          rhythmic: true,
        }
      : null;
  const scoreToggle: ScoreToggle | null =
    side === "stradella" && harmonyProgressionPlan.playable
      ? {
          visible: state.harmonyProgressionNotationVisible,
          toggle: state.toggleHarmonyProgressionNotation,
        }
      : null;
  const scoreEntry: ScoreEntry | null =
    side === "stradella" &&
    state.harmonyProgressionNotationVisible &&
    harmonyProgressionPlan.playable
      ? {
          title: t("ui.optimizedStradellaProgression"),
          abc: notation.harmonyProgressionRenderedNotationAbc,
          filename: "optimized-stradella-progression-notation",
        }
      : null;
  // The step table beside the diagram, while the assistant is open on the Stradella side.
  const resultsPanel =
    side === "stradella" && activeToolSection === "progressionAssistant" ? (
      <ProgressionResultsInspector
        plan={harmonyProgressionPlan}
        hasProgression={state.harmonyProgression.length > 0}
        previewIndex={state.harmonyProgressionPreviewIndex}
        onPreviewStep={previewHarmonyProgressionStepOnStradella}
        movingVoices={harmonyProgressionMovingVoices}
      />
    ) : null;
  const diagram = useProgressionDiagramContribution(state, value);
  return (
    <ProgressionAssistantOutputContext.Provider value={value}>
      <PlaybackTransportEntry tool="progressionAssistant" transport={playbackEntry}>
        <ScoreEntryProvider tool="progressionAssistant" score={scoreEntry} toggle={scoreToggle}>
          <ResultsEntryProvider tool="progressionAssistant" panel={resultsPanel}>
            <DiagramContributionProvider tool="progressionAssistant" contribution={diagram}>
              {children}
            </DiagramContributionProvider>
          </ResultsEntryProvider>
        </ScoreEntryProvider>
      </PlaybackTransportEntry>
    </ProgressionAssistantOutputContext.Provider>
  );
}

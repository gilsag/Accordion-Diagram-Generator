import { useEffect, useMemo, useState } from "react";
import type {
  DiagramButton,
  FinderChordPattern,
  Side,
  StradellaChordFinderMode,
} from "../../types";
import {
  DEFAULT_STRADELLA_NOTE_LEVELS,
  type StradellaNoteLevels,
} from "./engine/diagramAnnotations";
import type { MinimumNominalGap } from "./engine/voicingDensity";
import type { StradellaRegisterModel } from "./engine/registerModel";
import type { StradellaChordFinderResult } from "./engine/results";
import {
  getStradellaChordFinderResult,
  getStradellaChordFinderResults,
  nextWiderHandSpan,
} from "./stradellaChordFinderTools";
import { ROOT_POSITION_BASS, resolveRequestedBass } from "./engine/harmonicIdentity";

/** Finder-owned request and presentation state. The nominal register model and
 * physical layout belong to the instrument, and sample registers belong to
 * sound. Keep the existing setters for settings import and cross-tool commands.
 */
export function useStradellaChordFinderState() {
  const [stradellaChordFinderActive, setStradellaChordFinderActive] = useState(false);
  const [stradellaChordFinderRoot, setStradellaChordFinderRoot] = useState("C");
  const [stradellaChordFinderPattern, setStradellaChordFinderPattern] =
    useState<FinderChordPattern>("major-triad");
  const [stradellaChordFinderMode, setStradellaChordFinderMode] =
    useState<StradellaChordFinderMode>("bass-and-chords");
  const [stradellaChordFinderRealizationIndex, setStradellaChordFinderRealizationIndex] =
    useState(0);
  // Harmonic intent (slash bass) for this chord, not an instrument preference.
  // The stored choice is ROOT_POSITION_BASS (default: follow the chord's root),
  // null (any bass) or a specific pitch class; consumers read the resolved pitch.
  const [requestedBassChoice, setStradellaChordFinderRequestedBass] = useState<string | null>(
    ROOT_POSITION_BASS,
  );
  const stradellaChordFinderRequestedBass = resolveRequestedBass(
    stradellaChordFinderRoot,
    requestedBassChoice,
  );
  // Root position is a preference: when no root-position realization exists the
  // results fall back to any bass (see useStradellaChordFinderResults).
  const stradellaChordFinderRootPreferred = requestedBassChoice === ROOT_POSITION_BASS;
  const [finderMaxButtons, setFinderMaxButtons] = useState(3);
  const [finderSpanColumns, setFinderSpanColumns] = useState(4.3);
  const [stradellaMinimumNominalGap, setStradellaMinimumNominalGap] =
    useState<MinimumNominalGap>(0);
  const [showFinderRealizationNote, setShowFinderRealizationNote] = useState(true);
  // Interval chart under the voicing line of the diagram note.
  const [showStradellaVoicingIntervals, setShowStradellaVoicingIntervals] = useState(true);
  const [stradellaNoteLevels, setStradellaNoteLevels] = useState<StradellaNoteLevels>({
    ...DEFAULT_STRADELLA_NOTE_LEVELS,
  });
  const [finderExplanationFontSize, setFinderExplanationFontSize] = useState(26);
  // An exact physical button signature selected in another tool.
  const [pendingProgressionRealizationKey, setPendingProgressionRealizationKey] = useState<
    string | null
  >(null);
  const [stradellaChordFinderMarkRootBass, setStradellaChordFinderMarkRootBass] = useState(true);
  // The requested bass (root position by default) must sound on a bass or
  // counterbass button, not only be the lowest modelled note. Saved setting.
  const [stradellaRequestedBassOnBassButton, setStradellaRequestedBassOnBassButton] =
    useState(true);

  return {
    stradellaChordFinderActive,
    setStradellaChordFinderActive,
    stradellaChordFinderRoot,
    setStradellaChordFinderRoot,
    stradellaChordFinderPattern,
    setStradellaChordFinderPattern,
    stradellaChordFinderMode,
    setStradellaChordFinderMode,
    stradellaChordFinderRealizationIndex,
    setStradellaChordFinderRealizationIndex,
    stradellaChordFinderRequestedBass,
    setStradellaChordFinderRequestedBass,
    stradellaChordFinderRootPreferred,
    finderMaxButtons,
    setFinderMaxButtons,
    finderSpanColumns,
    setFinderSpanColumns,
    stradellaMinimumNominalGap,
    setStradellaMinimumNominalGap,
    showFinderRealizationNote,
    setShowFinderRealizationNote,
    showStradellaVoicingIntervals,
    setShowStradellaVoicingIntervals,
    stradellaNoteLevels,
    setStradellaNoteLevels,
    finderExplanationFontSize,
    setFinderExplanationFontSize,
    pendingProgressionRealizationKey,
    setPendingProgressionRealizationKey,
    stradellaChordFinderMarkRootBass,
    setStradellaChordFinderMarkRootBass,
    stradellaRequestedBassOnBassButton,
    setStradellaRequestedBassOnBassButton,
  };
}

type FinderState = ReturnType<typeof useStradellaChordFinderState>;
export type StradellaFinderSelection = Pick<
  FinderState,
  | "stradellaChordFinderActive"
  | "stradellaChordFinderRoot"
  | "stradellaChordFinderPattern"
  | "stradellaChordFinderMode"
  | "stradellaChordFinderRealizationIndex"
  | "stradellaChordFinderRequestedBass"
  | "stradellaChordFinderRootPreferred"
  | "finderMaxButtons"
  | "finderSpanColumns"
  | "stradellaMinimumNominalGap"
  | "stradellaChordFinderMarkRootBass"
  | "stradellaRequestedBassOnBassButton"
  | "pendingProgressionRealizationKey"
  | "setPendingProgressionRealizationKey"
  | "setStradellaChordFinderRealizationIndex"
> & {
  buttons: DiagramButton[];
  side: Side;
  stradellaRegisterModel: StradellaRegisterModel;
};

/** Reuses the unchanged search engines and candidate ordering. In particular,
 * fallback results, selection clamping, and both synchronization effects must
 * retain their old behavior for diagrams, audio, and batch export.
 */
export function useStradellaChordFinderResults({
  buttons,
  side,
  stradellaRegisterModel,
  stradellaChordFinderActive,
  stradellaChordFinderRoot,
  stradellaChordFinderPattern,
  stradellaChordFinderMode,
  stradellaChordFinderRealizationIndex,
  stradellaChordFinderRequestedBass: requestedBass,
  stradellaChordFinderRootPreferred,
  finderMaxButtons,
  finderSpanColumns,
  stradellaMinimumNominalGap,
  stradellaChordFinderMarkRootBass,
  stradellaRequestedBassOnBassButton,
  pendingProgressionRealizationKey,
  setPendingProgressionRealizationKey,
  setStradellaChordFinderRealizationIndex,
}: StradellaFinderSelection) {
  const realizationSearch = useMemo(() => {
    const none = {
      rootFallback: false,
      bassButtonFallback: false,
      reachExtendedTo: null as number | null,
      hiddenBySpacing: 0,
    };
    if (!stradellaChordFinderActive || side !== "stradella") return { results: [], ...none };
    const run = (
      bass: string | null,
      onBassButton: boolean,
      span: number,
      gap: MinimumNominalGap,
    ) =>
      getStradellaChordFinderResults(
        buttons,
        stradellaChordFinderRoot,
        stradellaChordFinderPattern,
        stradellaChordFinderMode,
        stradellaChordFinderMarkRootBass,
        finderMaxButtons,
        span,
        bass,
        stradellaRegisterModel,
        gap,
        onBassButton,
      );
    const playable = (results: StradellaChordFinderResult[]) =>
      results.filter((result) => result.playable).length;
    /** The shown search, plus how many options the spacing filter left out
     * of that same search, so the panel can say so and offer them. */
    const shown = (
      results: StradellaChordFinderResult[],
      bass: string | null,
      onBassButton: boolean,
      span: number,
      notice: Partial<typeof none>,
    ) => ({
      results,
      ...none,
      ...notice,
      hiddenBySpacing:
        stradellaMinimumNominalGap === 0
          ? 0
          : Math.max(0, playable(run(bass, onBassButton, span, 0)) - playable(results)),
    });
    const search = (
      bass: string | null,
      onBassButton = stradellaRequestedBassOnBassButton,
      span = finderSpanColumns,
    ) => run(bass, onBassButton, span, stradellaMinimumNominalGap);
    const preferred = search(requestedBass);
    // Before giving up the bass button, allow one step more reach (Compact to
    // Moderate, Moderate to Extended): a bass note on the bass rows is worth a
    // slightly wider hand, and the panel says the reach was widened.
    const widerSpan = nextWiderHandSpan(finderSpanColumns);
    if (
      stradellaChordFinderMode === "bass-and-chords" &&
      stradellaRequestedBassOnBassButton &&
      requestedBass !== null &&
      widerSpan !== null &&
      !preferred.some((result) => result.playable)
    ) {
      const wider = search(requestedBass, true, widerSpan);
      if (wider.some((result) => result.playable))
        return shown(wider, requestedBass, true, widerSpan, { reachExtendedTo: widerSpan });
    }
    // The bass-button rule is a preference too: when no realization within
    // the limits plays the requested bass on the bass rows, keep the requested
    // bass as the lowest note without a bass button, and say so.
    if (
      stradellaRequestedBassOnBassButton &&
      requestedBass !== null &&
      !preferred.some((result) => result.playable)
    ) {
      const withoutBassButton = search(requestedBass, false);
      if (withoutBassButton.some((result) => result.playable)) {
        return shown(withoutBassButton, requestedBass, false, finderSpanColumns, {
          bassButtonFallback: true,
        });
      }
    }
    // The default root-position choice is a preference: if nothing puts the
    // root lowest, show any-bass results and say so. An explicit non-root slash
    // bass stays a strict requirement.
    if (stradellaChordFinderRootPreferred && !preferred.some((result) => result.playable)) {
      const anyBass = search(null);
      if (anyBass.some((result) => result.playable))
        return shown(anyBass, null, stradellaRequestedBassOnBassButton, finderSpanColumns, {
          rootFallback: true,
        });
    }
    return shown(
      preferred,
      requestedBass,
      stradellaRequestedBassOnBassButton,
      finderSpanColumns,
      {},
    );
  }, [
    buttons,
    side,
    stradellaChordFinderActive,
    stradellaChordFinderRoot,
    stradellaChordFinderPattern,
    stradellaChordFinderMode,
    stradellaChordFinderMarkRootBass,
    finderMaxButtons,
    finderSpanColumns,
    requestedBass,
    stradellaChordFinderRootPreferred,
    stradellaRegisterModel,
    stradellaMinimumNominalGap,
    stradellaRequestedBassOnBassButton,
  ]);
  const stradellaChordFinderRealizations = realizationSearch.results;
  /** True when root position was preferred but unavailable, so any bass is shown. */
  const stradellaChordFinderRootFallback = realizationSearch.rootFallback;
  /** True when no realization plays the requested bass on a bass button, so ones without are shown. */
  const stradellaChordFinderBassButtonFallback = realizationSearch.bassButtonFallback;
  /** The wider hand span the shown results use to keep the bass on a bass button, or null. */
  const stradellaChordFinderReachExtendedTo = realizationSearch.reachExtendedTo;
  /** Options the spacing filter left out of the shown search. */
  const stradellaChordFinderHiddenBySpacing = realizationSearch.hiddenBySpacing;
  /** The requested bass the shown results actually satisfy (null after a fallback). */
  const stradellaChordFinderRequestedBass = stradellaChordFinderRootFallback ? null : requestedBass;

  const stradellaChordFinderResult = useMemo(() => {
    if (stradellaChordFinderRealizations.length === 0) {
      return getStradellaChordFinderResult(
        [],
        stradellaChordFinderRoot,
        stradellaChordFinderPattern,
        stradellaChordFinderMode,
        stradellaChordFinderMarkRootBass,
        stradellaChordFinderRequestedBass,
        stradellaRegisterModel,
      );
    }
    return stradellaChordFinderRealizations[
      Math.min(stradellaChordFinderRealizationIndex, stradellaChordFinderRealizations.length - 1)
    ];
  }, [
    stradellaChordFinderRealizations,
    stradellaChordFinderRealizationIndex,
    stradellaChordFinderRoot,
    stradellaChordFinderPattern,
    stradellaChordFinderMode,
    stradellaChordFinderMarkRootBass,
    stradellaChordFinderRequestedBass,
    stradellaRegisterModel,
  ]);

  useEffect(() => {
    // Preserve the existing reset when search inputs or instrument registers change.
    setStradellaChordFinderRealizationIndex(0);
  }, [
    stradellaChordFinderRoot,
    stradellaChordFinderPattern,
    stradellaChordFinderMode,
    stradellaChordFinderRequestedBass,
    stradellaRegisterModel,
    finderMaxButtons,
    finderSpanColumns,
    stradellaMinimumNominalGap,
    stradellaRequestedBassOnBassButton,
    side,
    setStradellaChordFinderRealizationIndex,
  ]);

  /* A progression handoff identifies actual pressed buttons, not only a
     pitch-class-equivalent realization (bass vs counterbass matters). */
  useEffect(() => {
    if (!pendingProgressionRealizationKey || stradellaChordFinderRealizations.length === 0) return;
    const index = stradellaChordFinderRealizations.findIndex(
      (result) =>
        result.playbackButtons
          .map((button) => button.id)
          .sort()
          .join("|") === pendingProgressionRealizationKey,
    );
    // The matching index refers to the exact playback-button recipe.
    if (index >= 0) setStradellaChordFinderRealizationIndex(index);
    setPendingProgressionRealizationKey(null);
  }, [
    pendingProgressionRealizationKey,
    stradellaChordFinderRealizations,
    setStradellaChordFinderRealizationIndex,
    setPendingProgressionRealizationKey,
  ]);

  // Optional visual root guides can be highlighted but must not be played.
  const stradellaChordFinderButtons = stradellaChordFinderResult.buttons;
  const stradellaChordFinderPlaybackButtons = stradellaChordFinderResult.playbackButtons;
  const stradellaRootBassFinderButtonIds = useMemo(
    () => new Set(stradellaChordFinderResult.rootBassButtonIds),
    [stradellaChordFinderResult.rootBassButtonIds],
  );
  const stradellaPrimaryFinderButtonIds = useMemo(
    () => new Set(stradellaChordFinderResult.primaryButtonIds),
    [stradellaChordFinderResult.primaryButtonIds],
  );
  return {
    stradellaChordFinderRealizations,
    stradellaChordFinderResult,
    stradellaChordFinderButtons,
    stradellaChordFinderPlaybackButtons,
    stradellaRootBassFinderButtonIds,
    stradellaPrimaryFinderButtonIds,
    stradellaChordFinderRootFallback,
    stradellaChordFinderBassButtonFallback,
    stradellaChordFinderReachExtendedTo,
    stradellaChordFinderHiddenBySpacing,
    stradellaChordFinderEffectiveRequestedBass: stradellaChordFinderRequestedBass,
  };
}

import type { Dispatch, RefObject, SetStateAction } from "react";
import type { SoundOptions } from "./sound";
import { audioClockNow, playButtonSound, playMetronomeClick } from "./sound";
import {
  clickGrid,
  countInMs,
  scheduleBeatClicks,
  scheduleClicksAt,
  scheduleCountIn,
} from "./clickTrack";
import {
  AUDIO_LOOKAHEAD_MS,
  audioTimelineOrigin,
  msUntilAudioTime,
  scheduleAtAudioOffset,
} from "./audioClock";
import type { MappedAbcEvent } from "../features/abcPlayer/abcPlayerTools";
import { abcTempoTimeline, type AbcTempoChange } from "../features/abcPlayer/abcTempo";
import type { BassPatternPlaybackEvent } from "../features/bassPatternPlayer/bassPatternPlayerTools";

type AbcScheduleArgs = {
  abcMappedEvents: MappedAbcEvent[];
  /** The tune's meter, for the count-in and metronome. */
  abcMeter?: string;
  startBeat: number;
  /** The tempo chosen with the player's control. */
  abcTempoBpm: number;
  /** The tune's own opening tempo, and its later changes ([Q:] fields). */
  abcWrittenTempoBpm?: number;
  abcTempoChanges?: readonly AbcTempoChange[];
  abcTotalBeats: number;
  abcPlaybackTimeoutsRef: RefObject<number[]>;
  abcPlaybackStartedAtRef: RefObject<number | null>;
  soundOptions: SoundOptions;
  setAbcPositionBeat: Dispatch<SetStateAction<number>>;
  setAbcActiveButtonIds: Dispatch<SetStateAction<string[]>>;
  setAbcPlaybackState: Dispatch<SetStateAction<"stopped" | "paused" | "playing">>;
};
/** Schedules ABC notes on the audio clock: each sounds at its exact beat for
 * its written length (times soundOptions.articulation), and its highlight and
 * position update when it is heard. Times come from the tune's tempo
 * timeline, so inline tempo changes take effect where they are written. App
 * still controls transport exclusivity and stop/seek transitions; the
 * completion timer stays on wall-clock time.
 */
export function scheduleAbcMappedPlayback({
  abcMappedEvents,
  abcMeter = "4/4",
  startBeat,
  abcTempoBpm,
  abcWrittenTempoBpm = abcTempoBpm,
  abcTempoChanges = [],
  abcTotalBeats,
  abcPlaybackTimeoutsRef,
  abcPlaybackStartedAtRef,
  soundOptions,
  setAbcPositionBeat,
  setAbcActiveButtonIds,
  setAbcPlaybackState,
}: AbcScheduleArgs) {
  const timeline = abcTempoTimeline(abcWrittenTempoBpm, abcTempoBpm, abcTempoChanges);
  const startMs = timeline.msAt(startBeat);
  /** Milliseconds from the resume point to a beat, and between two beats. */
  const offsetOf = (beat: number) => timeline.msAt(beat) - startMs;
  const span = (from: number, to: number) => timeline.msAt(to) - timeline.msAt(from);
  // A note that ends exactly at the resume point has nothing left to play.
  const eventsToSchedule = abcMappedEvents.filter(
    (event) => event.startBeat + event.durationBeats > startBeat,
  );
  const ports = {
    now: audioClockNow,
    push: (id: number) => abcPlaybackTimeoutsRef.current.push(id),
  };
  // ABC beats are quarter notes. With a count-in the tune starts one bar later,
  // at the tempo where playback starts, so the pause position counts from then.
  const grid = clickGrid(abcMeter, timeline.quarterMsAt(startBeat));
  const leadInMs = countInMs(grid, soundOptions);
  const origin = audioTimelineOrigin(ports.now) + leadInMs / 1000;
  if (abcPlaybackStartedAtRef.current !== null) abcPlaybackStartedAtRef.current += leadInMs;
  const click = (when: number, accent: boolean) => playMetronomeClick(when, accent, soundOptions);
  scheduleCountIn(ports, origin, grid, soundOptions, click);
  // The metronome clicks on the meter's beats, each at its own tempo.
  const { clickMs: beatsPerClick, clicksPerBar } = clickGrid(abcMeter, 1);
  const clicks: { offsetMs: number; accent: boolean }[] = [];
  for (
    let n = Math.ceil(startBeat / beatsPerClick - 1e-6);
    n * beatsPerClick < abcTotalBeats - 1e-6;
    n += 1
  )
    clicks.push({ offsetMs: offsetOf(n * beatsPerClick), accent: n % clicksPerBar === 0 });
  scheduleClicksAt(ports, origin, soundOptions, click, clicks);

  eventsToSchedule.forEach((event) => {
    const offsetMs = Math.max(0, offsetOf(event.startBeat));
    const endBeat = event.startBeat + event.durationBeats;
    // When resuming mid-note, only the remainder of that note sounds.
    const durationMs =
      span(Math.max(startBeat, event.startBeat), endBeat) * soundOptions.articulation;
    scheduleAtAudioOffset(
      ports,
      origin,
      offsetMs,
      (when) =>
        event.buttons.forEach((button) =>
          playButtonSound(button, soundOptions, { at: when, durationMs }),
        ),
      () => {
        setAbcPositionBeat(event.startBeat);
        // Add rather than replace: with both hands, a melody note and a
        // bass note can sound at once, each cleared when it ends.
        setAbcActiveButtonIds((current) =>
          current.concat(
            event.buttons.map((button) => button.id).filter((id) => !current.includes(id)),
          ),
        );
        const clearTimeoutId = window.setTimeout(
          () => {
            setAbcActiveButtonIds((current) => {
              const eventIds = new Set(event.buttons.map((button) => button.id));
              return current.filter((id) => !eventIds.has(id));
            });
          },
          Math.max(80, span(event.startBeat, endBeat) * soundOptions.articulation),
        );
        abcPlaybackTimeoutsRef.current.push(clearTimeoutId);
      },
    );
  });

  const stopTimeout = window.setTimeout(
    () => {
      setAbcPlaybackState("stopped");
      setAbcPositionBeat(0);
      setAbcActiveButtonIds([]);
      abcPlaybackStartedAtRef.current = null;
    },
    leadInMs + Math.max(0, offsetOf(abcTotalBeats)) + 120,
  );
  abcPlaybackTimeoutsRef.current.push(stopTimeout);
}

type BassPatternScheduleArgs = {
  bassPatternEvents: BassPatternPlaybackEvent[];
  bassPatternTempoBpm: number;
  /** Meter units in one tempo beat: 3 in compound meters such as 6/8, else 1. */
  bassPatternUnitsPerBeat?: number;
  /** The pattern's meter, for the count-in and metronome. */
  bassPatternMeter?: string;
  bassPatternTotalBeats: number;
  bassPatternLoopMode: "once" | "fixed" | "infinite";
  bassPatternLoopCount: number;
  bassPatternTimeoutsRef: RefObject<number[]>;
  bassPatternPlaybackRunRef: RefObject<number>;
  runId: number;
  soundOptions: SoundOptions;
  setBassPatternActiveButtonIds: Dispatch<SetStateAction<string[]>>;
  setBassPatternPlaybackState: Dispatch<SetStateAction<"stopped" | "playing">>;
};
/** Schedules Bass Pattern events on the audio clock, preserving loop cadence,
 * per-event gain, cancellation by run ID and button highlight lifetime. Each
 * note sounds for its written length times soundOptions.articulation.
 */
export function scheduleBassPatternEvents({
  bassPatternEvents,
  bassPatternTempoBpm,
  bassPatternUnitsPerBeat = 1,
  bassPatternMeter = "4/4",
  bassPatternTotalBeats,
  bassPatternLoopMode,
  bassPatternLoopCount,
  bassPatternTimeoutsRef,
  bassPatternPlaybackRunRef,
  runId,
  soundOptions,
  setBassPatternActiveButtonIds,
  setBassPatternPlaybackState,
}: BassPatternScheduleArgs) {
  // Event times are meter units; the tempo counts beats of unitsPerBeat units.
  const beatMs = 60000 / Math.max(30, bassPatternTempoBpm) / Math.max(1, bassPatternUnitsPerBeat);
  const cycleBeats = Math.max(0, bassPatternTotalBeats);
  const repeats =
    bassPatternLoopMode === "fixed"
      ? Math.max(1, Math.min(64, Math.round(bassPatternLoopCount)))
      : 1;
  const ports = {
    now: audioClockNow,
    push: (id: number) => bassPatternTimeoutsRef.current.push(id),
  };
  // A meter unit is the meter's written note (an eighth in 6/8).
  const denominator = Number(bassPatternMeter.split("/")[1]) || 4;
  const grid = clickGrid(bassPatternMeter, (beatMs * denominator) / 4);
  const leadInMs = countInMs(grid, soundOptions);
  const origin = audioTimelineOrigin(ports.now) + leadInMs / 1000;
  const click = (when: number, accent: boolean) => playMetronomeClick(when, accent, soundOptions);
  scheduleCountIn(ports, origin, grid, soundOptions, click);

  const scheduleCycle = (cycleIndex: number) => {
    if (bassPatternPlaybackRunRef.current !== runId) return;
    const cycleOffsetMs = cycleIndex * cycleBeats * beatMs;
    scheduleBeatClicks(ports, origin, grid, soundOptions, click, {
      fromMs: cycleOffsetMs,
      toMs: cycleOffsetMs + cycleBeats * beatMs,
    });

    bassPatternEvents.forEach((event) => {
      const eventSoundOptions = {
        ...soundOptions,
        volume: Math.min(1, soundOptions.volume * event.gain),
      };
      const durationMs = event.durationBeats * beatMs * soundOptions.articulation;
      scheduleAtAudioOffset(
        ports,
        origin,
        Math.max(0, cycleOffsetMs + event.startBeat * beatMs),
        (when) => {
          if (bassPatternPlaybackRunRef.current !== runId) return;
          event.buttons.forEach((button) =>
            playButtonSound(button, eventSoundOptions, { at: when, durationMs }),
          );
        },
        () => {
          if (bassPatternPlaybackRunRef.current !== runId) return;
          setBassPatternActiveButtonIds(event.buttons.map((button) => button.id));
          const clearTimeoutId = window.setTimeout(
            () => {
              if (bassPatternPlaybackRunRef.current !== runId) return;
              setBassPatternActiveButtonIds((current) => {
                const eventIds = new Set(event.buttons.map((button) => button.id));
                return current.filter((id) => !eventIds.has(id));
              });
            },
            Math.max(80, event.durationBeats * beatMs * soundOptions.articulation),
          );
          bassPatternTimeoutsRef.current.push(clearTimeoutId);
        },
      );
    });
  };

  if (bassPatternLoopMode === "infinite") {
    const cycleMs = Math.max(120, cycleBeats * beatMs);
    const scheduleInfiniteCycle = (cycleIndex: number) => {
      if (bassPatternPlaybackRunRef.current !== runId) return;
      scheduleCycle(cycleIndex);
      // Wake early enough to place the next cycle's first notes on time.
      const nextCycleTimeout = window.setTimeout(
        () => {
          scheduleInfiniteCycle(cycleIndex + 1);
        },
        msUntilAudioTime(
          ports,
          origin + ((cycleIndex + 1) * cycleMs) / 1000,
          2 * AUDIO_LOOKAHEAD_MS,
        ),
      );
      bassPatternTimeoutsRef.current.push(nextCycleTimeout);
    };
    scheduleInfiniteCycle(0);
    return;
  }

  for (let cycleIndex = 0; cycleIndex < repeats; cycleIndex += 1) {
    scheduleCycle(cycleIndex);
  }

  const stopTimeout = window.setTimeout(
    () => {
      if (bassPatternPlaybackRunRef.current !== runId) return;
      setBassPatternPlaybackState("stopped");
      setBassPatternActiveButtonIds([]);
    },
    leadInMs + Math.max(0, cycleBeats * repeats * beatMs) + 140,
  );
  bassPatternTimeoutsRef.current.push(stopTimeout);
}

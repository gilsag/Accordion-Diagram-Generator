import { useEffect, useState } from "react";
import type { ProgressionRhythmPattern } from "../../audio/sound";
import { melodyAbc, type ProgressionMelodyNote } from "./engine/progressionMelody";

export type ProgressionMelody = {
  notes: ProgressionMelodyNote[];
  /** The ABC engine's complaint about the text, if any. */
  error: string | null;
};

const EMPTY: ProgressionMelody = { notes: [], error: null };

/** Parses the melody typed for the progression. The ABC engine loads on first
 * use, as it does for the ABC Player, so the assistant stays light until a
 * melody is typed. */
export function useProgressionMelody(
  text: string,
  pattern: ProgressionRhythmPattern,
): ProgressionMelody {
  const key = `${pattern}\n${text}`;
  const [parsed, setParsed] = useState<{ key: string; melody: ProgressionMelody } | null>(null);
  useEffect(() => {
    if (!text.trim()) return;
    let current = true;
    void import("../abcPlayer/abcPlayerTools").then(({ parseAbc }) => {
      if (!current) return;
      const result = parseAbc(melodyAbc(text, pattern));
      // Only the first voice is the melody.
      const firstVoice = result.events[0]?.voiceId;
      setParsed({
        key: `${pattern}\n${text}`,
        melody: {
          notes: result.events
            .filter((event) => event.voiceId === firstVoice && event.notes.length > 0)
            .map((event) => ({
              startBeat: event.startBeat,
              durationBeats: event.durationBeats,
              notes: event.notes.map(({ pitchClass, octave }) => ({ pitchClass, octave })),
            })),
          error: result.errors[0] ?? null,
        },
      });
    });
    return () => {
      current = false;
    };
  }, [text, pattern]);
  // Until the new text is read, nothing stale plays under it.
  return text.trim() && parsed?.key === key ? parsed.melody : EMPTY;
}

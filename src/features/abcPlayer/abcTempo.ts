/** Tempo changes inside an ABC tune ([Q:...] fields), and the time line they
 * give: where each beat falls in milliseconds and back. Beats are quarter
 * notes, as in the ABC Player's events. The player's tempo control sets the
 * speed of the tune's written tempo, and every change keeps its proportion
 * to it: at half speed a written slowdown is twice as long again. Kept apart
 * from abcPlayerTools.ts, which loads lazily with the ABC engine. */

/** A tempo that applies from `beat` on, in quarter notes per minute. */
export type AbcTempoChange = { beat: number; qpm: number };

export type AbcTempoTimeline = {
  /** Milliseconds from the start of the tune to a beat. */
  msAt(beat: number): number;
  /** The beat reached after some milliseconds. */
  beatAt(ms: number): number;
  /** The length of one quarter note at a beat. */
  quarterMsAt(beat: number): number;
};

type Segment = { beat: number; ms: number; quarterMs: number };

/**
 * @param writtenQpm the tune's own tempo (its header Q: field)
 * @param playedQpm the tempo chosen with the player's control
 * @param changes later tempo changes, in any order
 */
export function abcTempoTimeline(
  writtenQpm: number,
  playedQpm: number,
  changes: readonly AbcTempoChange[] = [],
): AbcTempoTimeline {
  const played = Math.max(20, playedQpm);
  const factor = played / Math.max(1, writtenQpm);
  const segments: Segment[] = [{ beat: 0, ms: 0, quarterMs: 60000 / played }];
  for (const change of [...changes].sort((a, b) => a.beat - b.beat)) {
    const quarterMs = 60000 / Math.max(5, change.qpm * factor);
    const last = segments[segments.length - 1];
    if (change.beat <= last.beat + 1e-9) {
      last.quarterMs = quarterMs;
      continue;
    }
    segments.push({
      beat: change.beat,
      ms: last.ms + (change.beat - last.beat) * last.quarterMs,
      quarterMs,
    });
  }
  const segmentAtBeat = (beat: number) => {
    let found = segments[0];
    for (const segment of segments) if (segment.beat <= beat + 1e-9) found = segment;
    return found;
  };
  return {
    msAt(beat) {
      const segment = segmentAtBeat(beat);
      return segment.ms + (beat - segment.beat) * segment.quarterMs;
    },
    beatAt(ms) {
      let found = segments[0];
      for (const segment of segments) if (segment.ms <= ms + 1e-9) found = segment;
      return found.beat + (ms - found.ms) / found.quarterMs;
    },
    quarterMsAt(beat) {
      return segmentAtBeat(beat).quarterMs;
    },
  };
}

/** Time budget for the Stradella Chord Finder search, which runs synchronously
 * during render. Before the candidate pre-filter, 95% of these queries took up
 * to 265 ms and the slowest 438 ms; they now take about 8 ms and 16 ms.
 *
 * Milliseconds depend on the machine, on coverage instrumentation (which
 * roughly doubles them) and on the other test files running at once. So each
 * query is judged against a reference task timed in the same pass: generating
 * the 120-bass layout, which is app code slowed by the same things. On every
 * machine measured, the 95th percentile is about 30 references and the
 * slowest query 50 to 110; before the pre-filter they were about 1000 and
 * 1750. The queries run three times and the fastest run is judged, because a
 * load spike does not repeat in every run and a slower search does. */
import assert from "node:assert/strict";
import { generateStradella } from "../../../instrument/stradella.ts";
import { getStradellaChordFinderResults } from "../stradellaChordFinderTools.ts";
import { CHORD_FINDER_OPTIONS } from "../../../music/chordDefinitions.ts";
import { test } from "vitest";

/** Budgets in reference units, well above today's searches and far below the old ones. */
const P95_BUDGET = 150;
const MAX_BUDGET = 600;
const RUNS = 3;
const roots = ["C", "C#", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"];
const buttons = generateStradella("120", 38, 1.18, "natural");
// Widest user settings: up to 4 buttons, Extended hand span.
const query = (root: string, pattern: (typeof CHORD_FINDER_OPTIONS)[number]["value"]) =>
  getStradellaChordFinderResults(buttons, root, pattern, "bass-and-chords", true, 4, 5.5);

/** Milliseconds for the reference task: generating the 120-bass layout 20 times. */
function referenceMs() {
  const started = performance.now();
  for (let i = 0; i < 20; i += 1) generateStradella("120", 38, 1.18, "natural");
  return performance.now() - started;
}

/** One pass over every chord type and root: the p95 and slowest query time,
 * in milliseconds and in reference units (timed between the chord types). */
function timePass() {
  const times: number[] = [];
  const references: number[] = [];
  for (const option of CHORD_FINDER_OPTIONS) {
    references.push(referenceMs());
    for (const root of roots) {
      const started = performance.now();
      query(root, option.value);
      times.push(performance.now() - started);
    }
  }
  times.sort((a, b) => a - b);
  references.sort((a, b) => a - b);
  const unit = references[Math.floor(references.length / 2)];
  const p95Ms = times[Math.floor(times.length * 0.95)];
  const maxMs = times[times.length - 1];
  return { p95Ms, maxMs, p95: p95Ms / unit, max: maxMs / unit };
}

test(
  "Stradella search budget: queries on 120 bass, relative to the machine's speed",
  {
    timeout: 120_000,
  },
  () => {
    query("C", "major13"); // warm-up (JIT, caches)
    referenceMs();
    const passes = Array.from({ length: RUNS }, timePass);
    const best = (key: "p95" | "max") =>
      passes.reduce((fastest, pass) => (pass[key] < fastest[key] ? pass : fastest));
    const p95 = best("p95");
    const max = best("max");
    assert.ok(
      p95.p95 <= P95_BUDGET,
      `Stradella search p95 ${p95.p95.toFixed(0)} reference units (${p95.p95Ms.toFixed(1)} ms) exceeds ${P95_BUDGET} in every run`,
    );
    assert.ok(
      max.max <= MAX_BUDGET,
      `Slowest Stradella search ${max.max.toFixed(0)} reference units (${max.maxMs.toFixed(1)} ms) exceeds ${MAX_BUDGET} in every run`,
    );
  },
);

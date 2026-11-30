/** Which bass button a written bass note gets: the one nearest the chord it
 * belongs to, so the hand stays by the chord buttons. */
import assert from "node:assert/strict";
import { test } from "vitest";
import {
  abcEventsForStradellaSide,
  mapAbcEventsToStradellaButtons,
  parseAbc,
} from "./abcPlayerTools";
import { generateStradella } from "../../instrument/stradella";

const layout = generateStradella("96", 28, 2.3, "natural");

function stradella(abc: string) {
  const parsed = parseAbc(abc);
  return mapAbcEventsToStradellaButtons(
    layout,
    abcEventsForStradellaSide(parsed.events),
    parsed.keyTonicPitchClass,
  ).map((event) => event.buttons.map((button) => `${button.kind}:${button.column}`));
}

const column = (kind: string, root: string) =>
  layout.find((button) => button.kind === kind && button.pitchClass === root)!.column;

test("A bass under a chord label sits in that chord's column, not by the key's tonic", () => {
  // Peces en el Río: in F, D bass then Dm, A bass then A7. From F the
  // counterbass D and A are nearer, four columns from their chord buttons.
  const mapped = stradella(`X:1
M:2/4
L:1/8
K:F
D,2 "^Dm" .D,2 | A,,2 "^A7" .A,,2 |]
`);
  const d = column("bass-root", "D");
  const a = column("bass-root", "A");
  assert.deepEqual(mapped, [
    [`bass-root:${d}`],
    [`bass-root:${d}`, `chord-minor:${d}`],
    [`bass-root:${a}`],
    [`bass-root:${a}`, `chord-dominant7:${a}`],
  ]);
});

test("A bass just before a chord label belongs to that chord", () => {
  // Katyusha: the A,, after the C chord is the bass of the A7 that follows.
  const mapped = stradella(`X:1
M:2/4
L:1/4
K:Am
C, "C"C | A,, "A7"A, |]
`);
  assert.equal(mapped[2][0], `bass-root:${column("bass-root", "A")}`);
});

test("The third of a major chord is its counterbass, in the chord's own column", () => {
  const mapped = stradella(`X:1
L:1/4
K:C
"D"D, ^F,, |]
`);
  const d = column("bass-root", "D");
  assert.deepEqual(mapped[1], [`bass-counterbass:${d}`]);
});

test("Without chord labels, bass notes stay near the key's tonic as before", () => {
  const mapped = stradella(`X:1
L:1/4
K:F
D, A,, |]
`);
  const f = column("bass-root", "F");
  for (const [button] of mapped) {
    const at = Number(button.split(":")[1]);
    assert.ok(Math.abs(at - f) <= 1, `${button} is next to F (column ${f})`);
  }
});

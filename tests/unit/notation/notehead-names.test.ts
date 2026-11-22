import assert from "node:assert/strict";
import { addNativeNoteNames, noteName } from "../../../src/notation/nativeNoteNames";
import { test } from "vitest";

test("Native note annotations, intact durations and imported-score safeguards", () => {
  assert.equal(noteName("C,,"), "C");

  assert.equal(noteName("^f"), "F♯");

  assert.equal(noteName("_B,"), "B♭");

  assert.equal(noteName("=C"), "C♮");

  assert.equal(noteName("z"), null);

  const original =
    'X:1\n%%score 1 2\nM:3/4\nL:1/4\nK:C\nV:1 clef=treble\nV:2 clef=bass\n[V:1] C D E | F2 G |]\n[V:2] C, "^CM"E "^CM"E | z3 |]';

  const annotated = addNativeNoteNames(original);

  assert.match(annotated, /"_C"C "_D"D "_E"E/);

  assert.match(annotated, /"\^CM""_E"E/);

  assert.match(annotated, /"_C"C,/);

  assert.equal(
    addNativeNoteNames("X:1\nK:HP\nF G |", true),
    "X:1\nK:HP\nF G |",
    "A key that cannot be read leaves the score without names",
  );

  assert.match(addNativeNoteNames("X:1\nK:C\nC D |", true), /"_C"C/);

  assert.match(
    addNativeNoteNames("X:1\nK:C\nCDEF |", true),
    /"_C"C"_D"D"_E"E"_F"F/,
    "Contiguous ABC notes each get one native annotation",
  );
});

test("names follow the key signature and the accidentals of the bar", () => {
  // Tutaina (K:F): B is B-flat, also inside chords; ^F is F-sharp until the bar line.
  const tutaina = addNativeNoteNames(
    "X:1\nM:3/4\nL:1/4\nK:F\n[V:RH] A B2 | z [GBce]2 |\n[V:LH] [A,C] ^F,, F,, | F,, z2 |",
    true,
  );
  assert.match(tutaina, /"_A"A "_B♭"B2/);
  assert.match(tutaina, /"_G–B♭–C–E"\[GBce\]2/);
  assert.match(tutaina, /"_F♯"\^F,, "_F♯"F,, \| "_F"F,,/, "an accidental lasts until the bar line");

  assert.match(addNativeNoteNames("X:1\nK:G\nF G |", true), /"_F♯"F "_G"G/);
  assert.match(addNativeNoteNames("X:1\nK:Dm\nB E |", true), /"_B♭"B "_E"E/);
  assert.match(addNativeNoteNames("X:1\nK:A dorian\nF c |", true), /"_F♯"F "_C"c/);
  assert.match(
    addNativeNoteNames("X:1\nK:Bb\nB =B B | B |", true),
    /"_B♭"B "_B♮"=B "_B"B \| "_B♭"B/,
  );
  assert.match(addNativeNoteNames("X:1\nK:C\nF [K:G] F |", true), /"_F"F \[K:G\] "_F♯"F/);
  assert.match(addNativeNoteNames("X:1\nK:D =c\nc f |", true), /"_C"c "_F♯"f/);
});

test("a voice change clears the accidentals of the bar", () => {
  const annotated = addNativeNoteNames("X:1\nK:C\n[V:1] ^F F\n[V:2] F |", true);
  assert.match(annotated, /\[V:2\] "_F"F/);
});

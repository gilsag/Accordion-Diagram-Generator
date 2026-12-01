/** The Bass Pattern Player's LilyPond and MIDI downloads: every bar is
 * complete, rests, ties and accents survive, chords are named for LilyPond's
 * chord mode, and the MIDI file plays the planned buttons at the planned
 * times. Built from the bundled patterns and progressions on a 120-bass
 * Stradella. */
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { generateStradella } from "../../instrument/stradella";
import { PITCH_INDEX } from "../../music";
import type { DiagramButton } from "../../types";
import {
  bassPatternEventsToLilyPond,
  bassPatternEventsToMidiBytes,
  bassPatternMissingItems,
  makeBassPatternEvents,
  normalizedPatternSteps,
  totalBassPatternBeats,
  type BassPatternDefinition,
  type BassPatternLibrary,
  type BassPatternPlaybackEvent,
  type ChordProgressionDefinition,
} from "./bassPatternPlayerTools";

const library = JSON.parse(
  readFileSync("public/bass-patterns/bass-patterns.json", "utf8"),
) as BassPatternLibrary;
const progressions = JSON.parse(
  readFileSync("public/chord-progressions/chord-progressions.json", "utf8"),
) as ChordProgressionDefinition[];
const buttons = generateStradella("120", 24, 6, "natural", 0);

const pattern = (id: string) => {
  const found = library.patterns.find((p) => p.id === id);
  if (!found) throw new Error(`No bundled pattern ${id}`);
  return found;
};
const progression = (id: string) => {
  const found = progressions.find((p) => p.id === id);
  if (!found) throw new Error(`No bundled progression ${id}`);
  return found;
};

function exportLilyPond(
  patternId: string,
  progressionId: string,
  repeats = 1,
): { text: string; events: BassPatternPlaybackEvent[]; definition: BassPatternDefinition } {
  const definition = pattern(patternId);
  const harmony = progression(progressionId);
  const events = makeBassPatternEvents(buttons, definition, harmony, "C", "simple", repeats);
  return {
    text: bassPatternEventsToLilyPond(definition, harmony, events, "C", repeats, 90),
    events,
    definition,
  };
}

/** The rhythm staff's bars, each as its list of note and rest tokens. */
function rhythmBars(text: string) {
  const body = text.split("patternRhythm = {")[1].split("\n}")[0];
  return body
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.endsWith("|"))
    .map((line) =>
      line
        .slice(0, -1)
        .replace(/\^\\markup \\tiny "[^"]*"/g, "")
        .trim()
        .split(/\s+/),
    );
}

/** Length of one token in meter units: `c4` is one unit in x/4, `c4*3/2` one and a half. */
function tokenUnits(token: string, denominator: number) {
  const match = token.match(/^[cr](\d+)(?:\*(\d+)(?:\/(\d+))?)?/);
  if (!match) throw new Error(`Not a LilyPond duration: ${token}`);
  expect(Number(match[1])).toBe(denominator);
  return Number(match[2] ?? 1) / Number(match[3] ?? 1);
}

test("every bar of every bundled pattern's LilyPond rhythm adds up to its meter", () => {
  const overlaps = new Set(
    library.patterns
      .filter((definition) => {
        const steps = normalizedPatternSteps(definition);
        return steps.some((step, i) => i > 0 && steps[i - 1].t + steps[i - 1].d > step.t + 1e-6);
      })
      .map((definition) => definition.id),
  );
  expect([...overlaps]).toEqual(["tango-habanera"]);
  let barsChecked = 0;
  for (const definition of library.patterns) {
    const { text, events } = exportLilyPond(definition.id, "i-iv-v-i");
    const [numerator, denominator] = definition.meter.split("/").map(Number);
    const bars = rhythmBars(text);
    expect(bars.length, definition.id).toBe(Math.max(...events.map((e) => e.barNumber)));
    for (const tokens of bars) {
      const units = tokens.reduce((sum, token) => sum + tokenUnits(token, denominator), 0);
      const label = `${definition.id}: ${tokens.join(" ")}`;
      // A step that rings past the next attack (the habanera's 0.35 chord
      // from 3/4) is written at its full length, so such a bar runs over.
      if (overlaps.has(definition.id)) expect(units, label).toBeGreaterThanOrEqual(numerator);
      else expect(units, label).toBeCloseTo(numerator, 6);
      barsChecked += 1;
    }
  }
  expect(barsChecked).toBeGreaterThan(library.patterns.length * 4 - 1);
});

test("LilyPond keeps the pattern's accents, ties and rests", () => {
  const waltz = exportLilyPond("waltz-alternate-bass", "i-iv-v-i").text;
  expect(rhythmBars(waltz)[0]).toEqual(["c4->", "c4", "c4"]);
  expect(waltz).toContain('"bass:1 · accent >"');

  const bossa = exportLilyPond("bossa-nova", "ii-v-i").text;
  expect(rhythmBars(bossa)[0]).toEqual(["c4*3/2", "c4*1/2~", "c4", "c4~"]);
  expect(bossa).toContain('"chord · tie start"');
  expect(bossa).toContain('"chord · tie stop"');

  const tango = exportLilyPond("traditional-tango", "i-iv-v-i").text;
  const firstBar = rhythmBars(tango)[0];
  expect(firstBar.filter((token) => token.startsWith("r"))).toEqual(["r4*1/2", "r4"]);
});

test("LilyPond names one chord per bar in chord mode and states the repeats", () => {
  const minor = exportLilyPond("waltz-alternate-bass", "ii-v-i").text;
  expect(minor).toContain("chords = \\chordmode {\n  d:m4*3 g4*3 c4*3\n}");
  expect(minor).toContain("· 1 repeat per chord");

  const twice = exportLilyPond("march-4-4", "i-iv-v-i", 2).text;
  expect(twice).toContain("c4*4 c4*4 f4*4 f4*4 g4*4 g4*4 c4*4 c4*4");
  expect(twice).toContain("· 2 repeats per chord");
  expect(twice).toContain("% Repeats per chord: 2");
  expect(twice).toContain("\\time 4/4");
});

/** A one-event bar on chord label `label`, to check how LilyPond names it. */
function chordNameInLilyPond(label: string) {
  const event: BassPatternPlaybackEvent = {
    index: 0,
    startBeat: 0,
    durationBeats: 4,
    barNumber: 1,
    unitInBar: 0,
    progressionSymbol: "I",
    resolvedChordLabel: label,
    buttons: [],
    label,
    missing: [],
    play: ["chord"],
    gain: 1,
  };
  const text = bassPatternEventsToLilyPond(
    pattern("march-4-4"),
    progression("i-iv-v-i"),
    [event],
    "C",
    1,
    90,
  );
  return text.split("chords = \\chordmode {\n  ")[1].split("4*4")[0];
}

test("chord qualities and accidentals get LilyPond's chord-mode names", () => {
  const expected: Array<[string, string]> = [
    ["C", "c"],
    ["Am", "a:m"],
    ["G7", "g:7"],
    ["F#m7", "fis:m7"],
    ["Bbmaj7", "bes:maj7"],
    ["Ebm7b5", "ees:m7.5-"],
    ["Bdim7", "b:dim7"],
    ["C#dim", "cis:dim"],
    ["Abaug", "aes:aug"],
    ["Dsus4", "d:sus4"],
    ["E6", "e:6"],
    ["Fm6", "f:m6"],
    ["G9", "g:9"],
    ["CmMaj7", "c:m.maj7"],
    ["Dbmaj7add9", "des:maj7.9"],
    ["A7b9", "a:7.9-"],
    ["Cadd2", "c"],
    ["N.C.", "c"],
  ];
  for (const [label, name] of expected) expect(chordNameInLilyPond(label), label).toBe(name);
});

test("an empty export still has one rest bar", () => {
  const text = bassPatternEventsToLilyPond(
    pattern("waltz-alternate-bass"),
    progression("i-iv-v-i"),
    [],
    "C",
    1,
    90,
  );
  expect(text).toContain("\\time 3/4\n  \\tempo 4 = 90\n  r4*3\n}");
});

/** The notes of a one-track MIDI file, with absolute times in ticks. */
function readMidi(bytes: Uint8Array) {
  const text = (start: number, length: number) =>
    String.fromCharCode(...bytes.slice(start, start + length));
  expect(text(0, 4)).toBe("MThd");
  const ppq = (bytes[12] << 8) | bytes[13];
  expect(text(14, 4)).toBe("MTrk");
  const length = (bytes[18] << 24) | (bytes[19] << 16) | (bytes[20] << 8) | bytes[21];
  expect(bytes.length).toBe(22 + length);
  const notes: Array<{ tick: number; on: boolean; pitch: number; velocity: number }> = [];
  let i = 22;
  let tick = 0;
  let ended = false;
  while (i < bytes.length) {
    let delta = 0;
    let byte: number;
    do {
      byte = bytes[i++];
      delta = (delta << 7) | (byte & 0x7f);
    } while (byte & 0x80);
    tick += delta;
    const status = bytes[i++];
    if (status === 0xff) {
      const type = bytes[i++];
      const size = bytes[i++];
      i += size;
      if (type === 0x2f) ended = true;
    } else if (status === 0xc0) {
      i += 1;
    } else {
      notes.push({
        tick,
        on: (status & 0xf0) === 0x90,
        pitch: bytes[i],
        velocity: bytes[i + 1],
      });
      i += 2;
    }
  }
  expect(ended).toBe(true);
  return { ppq, notes };
}

const expectedPitch = (button: DiagramButton) =>
  (button.kind.startsWith("chord-") ? 60 : 48) + PITCH_INDEX[button.pitchClass ?? "C"];

test("MIDI plays each planned button at its planned time and releases it at its end", () => {
  const definition = pattern("waltz-alternate-bass");
  const events = makeBassPatternEvents(buttons, definition, progression("i-iv-v-i"), "C");
  const { ppq, notes } = readMidi(bassPatternEventsToMidiBytes(events, 90, definition.meter));
  expect(ppq).toBe(480);
  const ons = notes.filter((n) => n.on);
  const offs = notes.filter((n) => !n.on);
  const planned = events.flatMap((event) =>
    event.buttons.map((button) => ({
      tick: Math.round(event.startBeat * ppq),
      end: Math.round((event.startBeat + event.durationBeats) * ppq),
      pitch: expectedPitch(button),
    })),
  );
  expect(planned.length).toBeGreaterThan(0);
  expect(ons.map(({ tick, pitch }) => ({ tick, pitch }))).toEqual(
    planned.map(({ tick, pitch }) => ({ tick, pitch })),
  );
  expect(offs).toHaveLength(ons.length);
  expect(offs.map((n) => n.tick).sort((a, b) => a - b)).toEqual(
    planned.map((p) => p.end).sort((a, b) => a - b),
  );
  // An accented first beat is louder than the chord after it.
  expect(ons[0].velocity).toBeGreaterThan(ons[1].velocity);
  expect(totalBassPatternBeats(events) * ppq).toBe(Math.max(...offs.map((n) => n.tick)));
});

test("MIDI releases a note before the same tick's next attack", () => {
  const definition = pattern("march-4-4");
  const events = makeBassPatternEvents(buttons, definition, progression("i-iv-v-i"), "C");
  const { notes } = readMidi(bassPatternEventsToMidiBytes(events, 120, definition.meter));
  for (let i = 1; i < notes.length; i += 1) {
    if (notes[i].tick === notes[i - 1].tick && !notes[i].on) {
      expect(notes[i - 1].on, `note ${i} at tick ${notes[i].tick}`).toBe(false);
    }
  }
  const sounding = new Set<number>();
  for (const note of notes) {
    if (note.on) {
      expect(sounding.has(note.pitch), `pitch ${note.pitch} at ${note.tick}`).toBe(false);
      sounding.add(note.pitch);
    } else {
      sounding.delete(note.pitch);
    }
  }
  expect(sounding.size).toBe(0);
});

test("compound-meter MIDI counts eighths as half a quarter", () => {
  const definition = pattern("tarantella");
  const events = makeBassPatternEvents(buttons, definition, progression("i-iv-v-i"), "C");
  const { ppq, notes } = readMidi(bassPatternEventsToMidiBytes(events, 90, definition.meter));
  const lastOff = Math.max(...notes.filter((n) => !n.on).map((n) => n.tick));
  // Four bars of 6/8 are twelve quarter notes.
  expect(lastOff).toBe(12 * ppq);
});

test("missing buttons are reported once each", () => {
  const sparse = buttons.filter((b) => b.kind === "bass-root");
  const events = makeBassPatternEvents(
    sparse,
    pattern("waltz-alternate-bass"),
    progression("i-iv-v-i"),
    "C",
  );
  const missing = bassPatternMissingItems(events);
  expect(missing.length).toBeGreaterThan(0);
  expect(new Set(missing).size).toBe(missing.length);
  expect(totalBassPatternBeats([])).toBe(0);
});

/** Add native ABC annotations BELOW notes before the engraving step. No SVG
 * surgery: written durations, stems, open/filled noteheads and score identity
 * remain intact. Names follow the key signature (K: fields, inline [K:] too)
 * and accidentals written earlier in the bar, so in F major a written B is
 * named B♭. A key that cannot be read (K:HP, an unusual tonic) leaves the
 * score without names rather than with wrong ones. */
const PITCH = /^([_=^]*)([a-gA-G])([,']*)/;

/** The name an explicit accidental gives a written pitch: ^f is F♯, =C is C♮. */
export function noteName(abcPitch: string): string | null {
  const match = PITCH.exec(abcPitch);
  if (!match) return null;
  const accidental = match[1].includes("^")
    ? "♯"
    : match[1].includes("_")
      ? "♭"
      : match[1].includes("=")
        ? "♮"
        : "";
  return `${match[2].toUpperCase()}${accidental}`;
}

type Accidentals = Record<string, number>;

const SHARP_ORDER = "FCGDAEB";
const FLAT_ORDER = "BEADGCF";
/** Sharps (+) or flats (−) of the major key on each natural tonic. */
const NATURAL_TONIC_FIFTHS: Record<string, number> = {
  F: -1,
  C: 0,
  G: 1,
  D: 2,
  A: 3,
  E: 4,
  B: 5,
};
/** How far each mode's signature sits from the major key on the same tonic. */
const MODE_FIFTHS: Record<string, number> = {
  "": 0,
  maj: 0,
  ion: 0,
  mix: -1,
  dor: -2,
  m: -3,
  min: -3,
  aeo: -3,
  phr: -4,
  loc: -5,
  lyd: 1,
};
const ACCIDENTAL_VALUE: Record<string, number> = { "^^": 2, "^": 1, "=": 0, _: -1, __: -2 };

/** The letters a K: field alters and by how much, or null when it cannot be
 * read. "K:none" and an empty key have no accidentals; extra accidentals
 * after the key ("K:D =c") are applied. */
export function keySignatureAccidentals(field: string): Accidentals | null {
  const tokens = field
    .replace(/%.*$/, "")
    .trim()
    .split(/\s+/)
    .filter((token) => token && !token.includes("="));
  const extra = field
    .replace(/%.*$/, "")
    .trim()
    .split(/\s+/)
    .filter((token) => /^(\^\^|\^|=|__|_)[a-gA-G]$/.test(token));
  const accidentals: Accidentals = {};
  const head = tokens.join(" ");
  if (head === "" || /^none$/i.test(head)) {
    // No signature.
  } else {
    const match = /^([A-G])([#b]?)\s*([A-Za-z]*)/.exec(head);
    if (!match) return null;
    const modeWord = match[3].toLowerCase();
    const mode = modeWord === "m" ? "m" : modeWord.slice(0, 3);
    if (!(mode in MODE_FIFTHS)) return null;
    const fifths =
      NATURAL_TONIC_FIFTHS[match[1]] +
      (match[2] === "#" ? 7 : match[2] === "b" ? -7 : 0) +
      MODE_FIFTHS[mode];
    if (Math.abs(fifths) > 7) return null;
    for (const letter of (fifths > 0 ? SHARP_ORDER : FLAT_ORDER).slice(0, Math.abs(fifths)))
      accidentals[letter] = fifths > 0 ? 1 : -1;
  }
  for (const token of extra) {
    const [, sign, letter] = /^(\^\^|\^|=|__|_)([a-gA-G])$/.exec(token)!;
    accidentals[letter.toUpperCase()] = ACCIDENTAL_VALUE[sign];
  }
  return accidentals;
}

const SYMBOL: Record<number, string> = { 2: "♯♯", 1: "♯", 0: "", [-1]: "♭", [-2]: "♭♭" };

/** A deliberately small ABC lexer, so notes inside quoted chord labels, voice
 * identifiers, decorations or comments cannot be mistaken for pitches. It
 * keeps the key and the accidentals of the current bar as it goes: a bar line
 * or a change of voice clears the bar's accidentals. */
export function addNativeNoteNames(abc: string, imported = false): string {
  const header = /^K:(.*)$/m.exec(abc);
  let key = header ? keySignatureAccidentals(header[1]) : imported ? null : {};
  if (key === null) return abc;
  let bar: Accidentals = {};
  let unreadable = false;

  const setKey = (field: string) => {
    const next = keySignatureAccidentals(field);
    if (next === null) unreadable = true;
    else key = next;
    bar = {};
  };
  /** The name of a written pitch in the current key and bar. */
  const nameOf = (prefix: string, letterWritten: string) => {
    const letter = letterWritten.toUpperCase();
    if (prefix) {
      const value = ACCIDENTAL_VALUE[prefix] ?? 0;
      bar[letter] = value;
      return value === 0 ? `${letter}♮` : `${letter}${SYMBOL[value] ?? ""}`;
    }
    return `${letter}${SYMBOL[bar[letter] ?? key![letter] ?? 0] ?? ""}`;
  };

  let inMusic = false;
  const result = abc
    .split("\n")
    .map((row) => {
      if (/^K:/.test(row)) {
        inMusic = true;
        setKey(row.slice(2));
        return row;
      }
      if (/^V:/.test(row)) bar = {};
      if (!inMusic || /^\s*(?:[A-Za-z]:|%%|%)/.test(row)) return row;
      let output = "";
      let i = 0;
      while (i < row.length) {
        const ch = row[i];
        if (ch === "%") {
          output += row.slice(i);
          break;
        }
        if (ch === '"') {
          const end = row.indexOf('"', i + 1);
          if (end < 0) {
            output += row.slice(i);
            break;
          }
          output += row.slice(i, end + 1);
          i = end + 1;
          continue;
        }
        if (ch === "!") {
          const end = row.indexOf("!", i + 1);
          if (end > i) {
            output += row.slice(i, end + 1);
            i = end + 1;
            continue;
          }
        }
        if (ch === "|") {
          bar = {};
          output += ch;
          i++;
          continue;
        }
        const field = /^\[([KVMLQ]):([^\]]*)\]/.exec(row.slice(i));
        if (field) {
          if (field[1] === "K") setKey(field[2]);
          if (field[1] === "V") bar = {};
          output += field[0];
          i += field[0].length;
          continue;
        }
        if (ch === "[") {
          const end = row.indexOf("]", i + 1);
          if (end > i) {
            const content = row.slice(i + 1, end);
            const pitches = [...content.matchAll(/([_=^]*)([A-Ga-g])[,']*/g)];
            if (
              pitches.length &&
              pitches.length <= 4 &&
              content.replace(/[_=^A-Ga-g,']/g, "") === ""
            ) {
              const names = pitches.map((pitch) => nameOf(pitch[1], pitch[2]));
              output += `"_${names.join("–")}"` + row.slice(i, end + 1);
              i = end + 1;
              continue;
            }
          }
        }
        const found = PITCH.exec(row.slice(i));
        if (found) {
          output += `"_${nameOf(found[1], found[2])}"${found[0]}`;
          i += found[0].length;
          continue;
        }
        output += ch;
        i++;
      }
      return output;
    })
    .join("\n");
  return unreadable ? abc : result;
}

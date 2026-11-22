/** Written notes of an ABC tune, numbered the same way in the player and in
 * the engraved score, so a sounding note can be marked in the score.
 *
 * Both sides get a tune object from abcjs: the player from parseOnly() on the
 * editor's text, the score from renderAbc() on the text it engraves. That
 * text differs (note names added, title removed), so character positions do
 * not match, but the order of notes in each voice does. A note's key is
 * "staff.voice.n": the n-th note or rest of that voice in the order written,
 * counted across all lines. */

type LineElement = {
  el_type?: string;
  startChar?: number;
  abselem?: { elemset?: unknown[] };
};
/** The parts of an abcjs tune object these functions read. */
export type WrittenTune = {
  lines?: { staff?: { voices?: LineElement[][] }[] }[];
};

function eachWrittenNote(tune: WrittenTune, visit: (key: string, element: LineElement) => void) {
  const counts = new Map<string, number>();
  for (const line of tune.lines ?? [])
    (line.staff ?? []).forEach((staff, staffIndex) =>
      (staff.voices ?? []).forEach((voice, voiceIndex) => {
        for (const element of voice) {
          if (element.el_type !== "note") continue;
          const voiceKey = `${staffIndex}.${voiceIndex}`;
          const n = counts.get(voiceKey) ?? 0;
          counts.set(voiceKey, n + 1);
          visit(`${voiceKey}.${n}`, element);
        }
      }),
    );
}

/** Each written note's key, by its position in the parsed text. */
export function writtenNoteKeys(tune: WrittenTune): Map<number, string> {
  const keys = new Map<number, string>();
  eachWrittenNote(tune, (key, element) => {
    if (typeof element.startChar === "number") keys.set(element.startChar, key);
  });
  return keys;
}

const ATTRIBUTE = "data-written-note";
const SOUNDING = "score-note-sounding";

/** Marks each engraved note with its key, after renderAbc(). */
export function tagWrittenNotes(tune: WrittenTune) {
  eachWrittenNote(tune, (key, element) => {
    for (const node of element.abselem?.elemset ?? [])
      if (node instanceof Element) node.setAttribute(ATTRIBUTE, key);
  });
}

/** Marks the notes being heard and clears the rest. With `follow`, a long
 * score scrolls just enough to keep the first of them in view. */
export function highlightWrittenNotes(host: ParentNode, keys: readonly string[], follow = false) {
  const wanted = new Set(keys);
  let first: Element | null = null;
  host.querySelectorAll(`[${ATTRIBUTE}]`).forEach((node) => {
    const sounding = wanted.has(node.getAttribute(ATTRIBUTE) ?? "");
    node.classList.toggle(SOUNDING, sounding);
    if (sounding && !first) first = node;
  });
  if (follow && first) (first as Element).scrollIntoView?.({ block: "nearest", inline: "nearest" });
}

/** The written notes sounding at `beat`: for each voice, the notes of its
 * latest event that has started and not yet ended. */
export function soundingNotationKeys(
  events: ReadonlyArray<{
    startBeat: number;
    durationBeats: number;
    voiceId?: string;
    notationKeys?: readonly string[];
  }>,
  beat: number,
): string[] {
  const latest = new Map<string, number>();
  for (const event of events) {
    if (event.startBeat > beat + 1e-6) continue;
    const voice = event.voiceId ?? "";
    latest.set(voice, Math.max(latest.get(voice) ?? -Infinity, event.startBeat));
  }
  const keys: string[] = [];
  for (const event of events) {
    if (latest.get(event.voiceId ?? "") !== event.startBeat) continue;
    if (event.startBeat + event.durationBeats <= beat + 1e-6) continue;
    for (const key of event.notationKeys ?? []) if (!keys.includes(key)) keys.push(key);
  }
  return keys;
}

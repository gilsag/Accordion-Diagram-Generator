// @vitest-environment jsdom
/** The Harmonic Circle as the player sees it: what each ring shows, what a
 * click plays and selects, the hover tooltip, the legend and the explanation.
 * Rendered with the real component, real translations and real sectors from
 * the harmony engine. */
import { afterEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render } from "@testing-library/react";
import type { ComponentProps } from "react";
import { HarmonicCircle } from "./HarmonicCircle";
import { buildSectorRelationships, relationshipCounts } from "./engine/music";
import { LanguageProvider } from "../../i18n/context";
import "../../i18n/allCatalogs";
import type { InterfaceLanguage } from "../../i18n/catalog";

afterEach(cleanup);

type Props = ComponentProps<typeof HarmonicCircle>;

// C major as the reference family, minor triads around it, in C Ionian.
const majorToMinor = buildSectorRelationships("major", "minor", "ionian", false);
const majorToMinorCounts = relationshipCounts(majorToMinor);

function renderCircle(overrides: Partial<Props> = {}, language: InterfaceLanguage = "en") {
  const props: Props = {
    sectors: majorToMinor,
    chordDisplayStyle: "compact",
    counts: majorToMinorCounts,
    referenceFamilyId: "major",
    relatedFamilyName: "minor",
    allFamiliesMode: false,
    scaleId: "ionian",
    diatonicOnly: false,
    highlightDiatonic: true,
    showEnharmonics: false,
    showSeparators: true,
    showLegend: true,
    showExplanation: true,
    explanation: "Each sector compares one major chord with the minor chords around it.",
    showToneTooltips: true,
    showNoteRing: true,
    colorByFamily: false,
    diameter: 720,
    fontSize: 16,
    playbackStyle: "block",
    voicingStyle: "root",
    onPlayChord: vi.fn(),
    onPlayNote: vi.fn(),
    onChordActivated: vi.fn(),
    onPlayRelationship: vi.fn(),
    onSelectionChange: vi.fn(),
    ...overrides,
  };
  const view = render(
    <LanguageProvider language={language}>
      <HarmonicCircle {...props} />
    </LanguageProvider>,
  );
  const svg = view.container.querySelector("svg.harmonic-diagram") as SVGSVGElement;
  const texts = (selector: string) =>
    Array.from(svg.querySelectorAll(selector)).map((node) => node.textContent);
  const byText = (selector: string, text: string) => {
    const node = Array.from(svg.querySelectorAll(selector)).find((n) => n.textContent === text);
    if (!node) throw new Error(`No ${selector} reads "${text}"`);
    return node;
  };
  return { ...view, svg, props, texts, byText };
}

/** The minor chord in C major's sector that shares `count` notes with it. */
function cSectorMinor(count: number, rootPc: number) {
  const candidate = majorToMinor[0].bySharedCount.get(count)?.find((c) => c.rootPc === rootPc);
  if (!candidate) throw new Error(`No minor chord on ${rootPc} shares ${count} notes with C`);
  return candidate;
}

test("the circle has twelve reference chords in fifths order and a note ring of their roots", () => {
  const { svg, texts } = renderCircle();
  expect(svg.getAttribute("aria-label")).toBe("Harmonic relationship circle");
  expect(texts(".reference-label")).toEqual([
    "C",
    "G",
    "D",
    "A",
    "E",
    "B",
    "F♯",
    "D♭",
    "A♭",
    "E♭",
    "B♭",
    "F",
  ]);
  expect(texts(".note-ring-label")).toHaveLength(12);
  expect(texts(".note-ring-label")[0]).toBe("C");
  expect(svg.querySelectorAll(".circle-geometry line")).toHaveLength(12);
});

test("the note ring and the separators are left out when switched off", () => {
  const { svg } = renderCircle({ showNoteRing: false, showSeparators: false });
  expect(svg.querySelector(".note-ring")).toBeNull();
  expect(svg.querySelectorAll(".circle-geometry line")).toHaveLength(0);
});

test("each outer ring lists the related chords sharing that many notes", () => {
  const { svg } = renderCircle();
  const rings = Array.from(svg.querySelectorAll(".relationship-ring"));
  expect(rings).toHaveLength(majorToMinorCounts.length);
  // In C's sector, Am and Em share two notes with C major.
  const firstRingC = rings[0].querySelector("g");
  const labels = Array.from(firstRingC?.querySelectorAll("text") ?? []).map((n) => n.textContent);
  expect(labels).toEqual(expect.arrayContaining(["Am", "Em"]));
});

test("diatonic related chords are highlighted only when diatonic highlighting is on", () => {
  const on = renderCircle();
  expect(on.byText(".related-label", "Am").classList.contains("diatonic-highlight")).toBe(true);
  cleanup();
  const off = renderCircle({ highlightDiatonic: false });
  expect(off.svg.querySelectorAll(".diatonic-highlight")).toHaveLength(0);
  cleanup();
  const families = renderCircle({ colorByFamily: true });
  const am = families.byText(".related-label", "Am") as SVGTextElement;
  expect(am.classList.contains("diatonic-family-highlight")).toBe(true);
  expect(am.style.fill).not.toBe("");
});

test("clicking a reference chord plays it and clears any selection", () => {
  const { byText, props } = renderCircle({ playbackStyle: "arpeggio" });
  fireEvent.click(byText(".reference-label", "G"));
  expect(props.onChordActivated).toHaveBeenCalledWith(7, "major", 1);
  expect(props.onPlayChord).toHaveBeenCalledWith(7, "major", "arpeggio");
  expect(props.onSelectionChange).toHaveBeenLastCalledWith(null);
});

test("clicking a note in the note ring plays that note only", () => {
  const { svg, props } = renderCircle();
  fireEvent.click(svg.querySelectorAll(".note-ring-label")[1]);
  expect(props.onPlayNote).toHaveBeenCalledWith(7);
  expect(props.onPlayChord).not.toHaveBeenCalled();
});

test("clicking a related chord selects it, plays it and shows the comparison in the centre", () => {
  const { svg, byText, props } = renderCircle();
  const am = byText(".related-label", "Am");
  fireEvent.click(am);
  const candidate = cSectorMinor(2, 9);
  expect(props.onPlayChord).toHaveBeenCalledWith(9, "minor", "block");
  expect(props.onPlayRelationship).not.toHaveBeenCalled();
  expect(props.onSelectionChange).toHaveBeenLastCalledWith({
    sectorIndex: 0,
    sharedCount: 2,
    referenceRootPc: 0,
    referenceFamilyId: "major",
    candidate,
  });
  expect(byText(".related-label", "Am").classList.contains("selected-chord")).toBe(true);
  expect(byText(".reference-label", "C").classList.contains("selected-reference")).toBe(true);
  const comparison = svg.querySelector(".selection-comparison");
  expect(comparison?.textContent).toContain("C → Am");
  expect(svg.querySelector(".comparison-roman")?.textContent).toBe("Roman numeral: vi");
  expect(svg.querySelector(".comparison-shared")?.textContent).toBe("Shared: C · E");
  // C E G to A C E: G moves up two semitones to A.
  expect(svg.querySelector(".comparison-motion")?.textContent).toBe("2 semitones motion");
});

test("clicking the background clears the selection", () => {
  const { svg, byText, props } = renderCircle();
  fireEvent.click(byText(".related-label", "Am"));
  fireEvent.click(svg);
  expect(svg.querySelector(".selection-comparison")).toBeNull();
  expect(props.onSelectionChange).toHaveBeenLastCalledWith(null);
});

test("with smooth voicing a related chord is played as a move from the reference chord", () => {
  const { byText, props } = renderCircle({ voicingStyle: "smooth" });
  fireEvent.click(byText(".related-label", "Em"));
  expect(props.onPlayRelationship).toHaveBeenCalledWith(0, "major", 4, "minor", "block");
  expect(props.onPlayChord).not.toHaveBeenCalled();
});

test("hovering a related chord shows its tones, shared tones, numeral and voice leading", () => {
  const { container, byText } = renderCircle();
  fireEvent.mouseEnter(byText(".related-label", "Em"));
  const tooltip = container.querySelector(".rich-tooltip");
  expect(tooltip?.querySelector(".tooltip-title")?.textContent).toBe("Em");
  expect(tooltip?.querySelector(".tooltip-family")?.textContent).toBe("Minor triad");
  expect(
    Array.from(tooltip?.querySelectorAll(".shared-tone") ?? []).map((n) => n.textContent),
  ).toEqual(expect.arrayContaining(["E", "G", "E · G"]));
  expect(tooltip?.textContent).toContain("Roman numeral: iii");
  expect(tooltip?.textContent).toContain("diatonic");
  expect(tooltip?.textContent).toContain("Voice leading:");
  fireEvent.mouseLeave(byText(".related-label", "Em"));
  expect(container.querySelector(".rich-tooltip")).toBeNull();
});

test("hovering a reference chord shows its tones without a voice-leading row", () => {
  const { container, byText } = renderCircle();
  fireEvent.mouseEnter(byText(".reference-label", "D♭"));
  const tooltip = container.querySelector(".rich-tooltip");
  expect(tooltip?.querySelector(".tooltip-title")?.textContent).toBe("D♭");
  expect(tooltip?.textContent).toContain("Tones: D♭ · F · A♭");
  expect(tooltip?.textContent).not.toContain("Voice leading");
});

test("tooltips are not shown when tone tooltips are off", () => {
  const { container, byText } = renderCircle({ showToneTooltips: false });
  fireEvent.mouseEnter(byText(".related-label", "Em"));
  fireEvent.mouseEnter(byText(".reference-label", "C"));
  expect(container.querySelector(".rich-tooltip")).toBeNull();
});

test("the legend names each ring and the parent scale, and the explanation shows its text", () => {
  const { svg, texts } = renderCircle();
  const headings = texts(".legend-heading");
  expect(headings[0]).toBe("Note ring:");
  expect(headings[1]).toBe("Chord ring:");
  expect(headings.slice(2)).toEqual(
    majorToMinorCounts.map((_c, i) => `${["2nd", "3rd"][i]} ring:`),
  );
  expect(svg.querySelector(".legend")?.textContent).toContain("Ionian");
  expect(svg.querySelector(".legend-note.diatonic-highlight")?.textContent).toContain(
    "Blue labels are diatonic",
  );
  expect(svg.querySelector(".explanation-heading")?.textContent).toBe("Explanation");
  expect(svg.querySelector(".explanation-text")?.textContent?.replace(/\s+/g, " ")).toContain(
    "compares one major chord",
  );
});

test("without legend or explanation the diagram is only as wide as the circle", () => {
  const withColumn = renderCircle();
  const wide = Number(withColumn.svg.getAttribute("viewBox")?.split(" ")[2]);
  cleanup();
  const bare = renderCircle({ showLegend: false, showExplanation: false });
  const narrow = Number(bare.svg.getAttribute("viewBox")?.split(" ")[2]);
  expect(bare.svg.querySelector(".legend")).toBeNull();
  expect(bare.svg.querySelector(".explanation")).toBeNull();
  expect(narrow).toBeLessThan(wide);
  expect(narrow).toBeGreaterThanOrEqual(720);
});

test("the legend is translated with the interface", () => {
  const { svg, texts } = renderCircle({}, "es");
  expect(svg.getAttribute("aria-label")).toBe("Círculo de relaciones armónicas");
  expect(texts(".legend-heading")[0]).toBe("Anillo de notas:");
  expect(texts(".legend-heading")[2]).toBe("Anillo 2:");
  expect(svg.querySelector(".explanation-heading")?.textContent).toBe("Explicación");
});

test("the all-families diagram lays out every related family and still selects by click", () => {
  const sectors = buildSectorRelationships("major", "all", "ionian", true);
  const counts = relationshipCounts(sectors);
  const { svg, props } = renderCircle({
    sectors,
    counts,
    allFamiliesMode: true,
    diatonicOnly: true,
    relatedFamilyName: "all families",
  });
  const related = Array.from(svg.querySelectorAll(".related-label"));
  const expected = sectors.reduce(
    (sum, sector) => sum + [...sector.bySharedCount.values()].reduce((s, b) => s + b.length, 0),
    0,
  );
  expect(related.length).toBe(expected);
  expect(related.length).toBeGreaterThan(12);
  // diatonicOnly hides the highlight: every shown chord is diatonic already.
  expect(svg.querySelectorAll(".diatonic-highlight")).toHaveLength(0);
  fireEvent.click(related[0]);
  expect(props.onChordActivated).toHaveBeenCalledTimes(1);
  expect(svg.querySelectorAll(".selected-chord")).toHaveLength(1);
});

test("the focused reference root is marked", () => {
  const { byText } = renderCircle({ focusedReferenceRootPc: 2 });
  expect(byText(".reference-label", "D").classList.contains("focused-reference")).toBe(true);
  expect(byText(".reference-label", "C").classList.contains("focused-reference")).toBe(false);
});

test("new sectors clear the selection", () => {
  const onSelectionChange = vi.fn();
  const { byText, rerender, svg } = renderCircle({ onSelectionChange });
  fireEvent.click(byText(".related-label", "Am"));
  expect(svg.querySelector(".selection-comparison")).not.toBeNull();
  const sectors = buildSectorRelationships("minor", "major", "aeolian", false);
  rerender(
    <LanguageProvider language="en">
      <HarmonicCircle
        sectors={sectors}
        chordDisplayStyle="compact"
        counts={relationshipCounts(sectors)}
        referenceFamilyId="minor"
        relatedFamilyName="major"
        allFamiliesMode={false}
        scaleId="aeolian"
        diatonicOnly={false}
        highlightDiatonic
        showEnharmonics={false}
        showSeparators
        showLegend={false}
        showExplanation={false}
        explanation=""
        showToneTooltips
        showNoteRing={false}
        colorByFamily={false}
        diameter={720}
        fontSize={16}
        playbackStyle="block"
        voicingStyle="root"
        onSelectionChange={onSelectionChange}
      />
    </LanguageProvider>,
  );
  expect(svg.querySelector(".selection-comparison")).toBeNull();
  expect(onSelectionChange).toHaveBeenLastCalledWith(null);
  expect(byText(".reference-label", "Cm")).toBeTruthy();
});

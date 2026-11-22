import { useCallback, useEffect, useRef } from "react";
import { NotationScore } from "../../notation/NotationScore";
import { highlightWrittenNotes } from "../../notation/writtenNotes";
import type { ScoreEntry } from "../notation/scoreEntries";
import { usePlatformNotation } from "../platform/platformContexts";
import { useScoreRendering } from "../platform/useScoreRendering";

const NO_NOTES: readonly string[] = [];

/** Renders a tool's score entry wherever the view placed it. Views decide
 * placement; tools decide the notes, the title and the download name. */
export function NotationWorkspaceContent({ score }: { score: ScoreEntry }) {
  if ("panel" in score) return <>{score.panel}</>;
  if (!score.abc.trim()) return null;
  return <AbcScore score={score} />;
}

function AbcScore({ score }: { score: Exclude<ScoreEntry, { panel: unknown }> }) {
  const { renderNotationInto } = useScoreRendering();
  const { musicNotationIncludeTitle } = usePlatformNotation();
  const sounding = score.soundingNotes ?? NO_NOTES;
  // A re-engraved score marks whatever is sounding by then.
  const soundingRef = useRef(sounding);
  useEffect(() => {
    soundingRef.current = sounding;
  }, [sounding]);
  const onRendered = useCallback(
    (host: HTMLDivElement) => highlightWrittenNotes(host, soundingRef.current),
    [],
  );
  const onActive = useCallback(
    (host: HTMLDivElement) => highlightWrittenNotes(host, sounding, true),
    [sounding],
  );
  return (
    <NotationScore
      title={score.title}
      abc={score.abc}
      filename={score.filename}
      render={renderNotationInto}
      showTitle={musicNotationIncludeTitle}
      imported={score.imported ?? false}
      onRendered={onRendered}
      onActive={onActive}
      activeKey={sounding}
    />
  );
}

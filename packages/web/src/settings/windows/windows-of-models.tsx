import { TriangleAlert } from "lucide-react";

import { Formats } from "../../figures";
import { Panel } from "../../look";
import { WORDING } from "../wording";
import {
  compactsNearTheEnd,
  daysOfDefaults,
  sentenceOnFile,
  sentencesOnSettings,
  undocumentedModels,
} from "./sentences";
import { TableOfWindows } from "./table-of-windows";
import styles from "./windows-of-models.module.css";
import { AutoCompactOverview, ModelAutoCompact } from "@claude-lens/contract";

/** What this part needs from the page. */
export interface WindowsOfModelsProps {
  /** What the settings file of Claude Code says of auto-compact. */
  overview: AutoCompactOverview;
  /** Writes the figures and the days. */
  formats: Formats;
}

/**
 * Shows for each model its context window and the auto-compact window that applies, says what became of the settings file, and
 * what the page cannot know.
 */
export function WindowsOfModels({ overview, formats }: WindowsOfModelsProps): React.ReactElement {
  const undocumented: string[] = undocumentedModels(overview);
  const days: [string, string] | null = daysOfDefaults(overview.models);

  return (
    <Panel title={WORDING.windows} beside={<span>{WORDING.bySettings}</span>}>
      <StateOfFile overview={overview} formats={formats} />
      {sentencesOnSettings(overview, formats).map((sentence: string): React.ReactElement => (
        <p key={sentence} className={styles.sentence}>
          {sentence}
        </p>
      ))}
      <TableOfWindows models={overview.models} formats={formats} />
      <div className={styles.notes}>
        {overview.models.some(({ hasSuffix }: ModelAutoCompact): boolean => hasSuffix) && <p>{WORDING.suffix}</p>}
        <p>{WORDING.looksOnlyThere}</p>
        {compactsNearTheEnd(overview) && <p>{WORDING.beforeFull}</p>}
        {days !== null && <p>{WORDING.defaultsReadOn(formats.days(...days))}</p>}
        {undocumented.length > 0 && <p>{WORDING.undocumented(undocumented)}</p>}
      </div>
    </Panel>
  );
}

function StateOfFile({ overview, formats }: WindowsOfModelsProps): React.ReactElement | null {
  const sentence: string | null = sentenceOnFile(overview, formats);
  if (sentence === null) {
    return null;
  }
  // No file is how Claude Code begins, and nothing that has gone wrong.
  if (overview.file === "missing") {
    return <p className={styles.sentence}>{sentence}</p>;
  }

  return (
    <p className={`${styles.sentence} ${styles.warning}`}>
      <TriangleAlert aria-hidden="true" />
      <span>{sentence}</span>
    </p>
  );
}
